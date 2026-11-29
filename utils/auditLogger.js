const db = require('../db');

/**
 * Audit Logger utility for tracking user actions
 * Provides a centralized way to log all user activities
 */

/**
 * Log a user action to the audit logs
 * @param {Object} params - Log parameters
 * @param {number} params.userId - ID of the user performing the action
 * @param {string} params.action - Action being performed (create, update, delete, login, etc.)
 * @param {string} params.entityType - Type of entity being affected (account, document, email, etc.)
 * @param {string|number} [params.entityId] - ID of the specific entity being affected
 * @param {Object} [params.oldValues] - Previous values (for updates)
 * @param {Object} [params.newValues] - New values (for creates/updates)
 * @param {string} [params.ipAddress] - IP address of the request
 * @param {string} [params.userAgent] - User agent string
 * @param {string} [params.requestMethod] - HTTP method (GET, POST, PUT, DELETE)
 * @param {string} [params.requestUrl] - Request URL
 * @returns {Promise<void>}
 */
async function logAction({
  userId,
  action,
  entityType,
  entityId = null,
  oldValues = null,
  newValues = null,
  ipAddress = null,
  userAgent = null,
  requestMethod = null,
  requestUrl = null
}) {
  try {
    // Skip logging for certain actions or if no user ID
    if (!userId || !action || !entityType) {
      return;
    }

    // Skip logging for read-only operations unless explicitly requested
    if (action === 'view' && !requestUrl?.includes('/api/')) {
      return;
    }

    await db.query(`
      INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id,
        old_values, new_values, ip_address, user_agent,
        request_method, request_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      userId,
      action,
      entityType,
      entityId,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      ipAddress,
      userAgent,
      requestMethod,
      requestUrl
    ]);
  } catch (error) {
    console.error('Failed to log audit action:', error);
    // Don't throw - audit logging should not break the main functionality
  }
}

/**
 * Extract IP address from request
 * @param {Object} req - Express request object
 * @returns {string} IP address
 */
function getClientIP(req) {
  return req.ip ||
         req.connection?.remoteAddress ||
         req.socket?.remoteAddress ||
         req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
         req.headers['x-real-ip'] ||
         'unknown';
}

/**
 * Sanitize sensitive data for logging
 * @param {Object} data - Data to sanitize
 * @returns {Object} Sanitized data
 */
function sanitizeForLogging(data) {
  if (!data || typeof data !== 'object') return data;

  const sensitiveFields = [
    'password', 'password_hash', 'token', 'secret', 'key',
    'secret_key', 'api_key', 'access_token', 'refresh_token',
    'session_secret', 'encryption_key', 'private_key'
  ];

  const sanitized = { ...data };

  // Remove sensitive fields recursively
  for (const key in sanitized) {
    if (sensitiveFields.some(field => key.toLowerCase().includes(field.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }

  return sanitized;
}

/**
 * Create audit logging middleware
 * @param {Object} options - Middleware options
 * @param {boolean} [options.logReads=false] - Whether to log read operations
 * @param {Array} [options.excludePaths=[]] - Paths to exclude from logging
 * @returns {Function} Express middleware function
 */
function createAuditMiddleware(options = {}) {
  const { logReads = false, excludePaths = [] } = options;

  return async (req, res, next) => {
    console.log(`[AUDIT DEBUG] ${req.method} ${req.path} - Session: ${req.session?.user?.id ? 'YES' : 'NO'}`);

    // Skip if user is not authenticated
    if (!req.session?.user?.id) {
      console.log(`[AUDIT DEBUG] Skipping - No user session`);
      return next();
    }

    // Skip excluded paths
    if (excludePaths.some(path => req.path.startsWith(path))) {
      return next();
    }

    // Skip static files and non-API routes
    if (!req.path.startsWith('/api/') || req.path.includes('/static/')) {
      return next();
    }

    const originalSend = res.send;
    const originalJson = res.json;

    // Capture response data for logging
    let responseData = null;

    res.send = function(data) {
      responseData = data;
      return originalSend.call(this, data);
    };

    res.json = function(data) {
      responseData = data;
      return originalJson.call(this, data);
    };

    // For DELETE operations, capture old values BEFORE the request is processed
    let oldValues = null;
    if (req.method === 'DELETE') {
      const { entityType, entityId } = extractEntityInfo(req.path, req.method);
      if (entityId) {
        oldValues = await fetchOldValues(entityType, entityId);
      }
    }

    // Log the action after response is sent
    res.on('finish', async () => {
      try {
        // Only log successful requests (2xx status codes)
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return;
        }

        const method = req.method;
        const action = getActionFromMethod(method, req.path);

        // Skip read operations unless explicitly enabled
        if (!logReads && ['GET', 'HEAD', 'OPTIONS'].includes(method)) {
          return;
        }

        // Determine entity type and ID from path
        const { entityType, entityId } = extractEntityInfo(req.path, method);

        // Extract new values for updates
        let newValues = null;

        if (['POST', 'PUT', 'PATCH'].includes(method)) {
          newValues = sanitizeForLogging(req.body);
        }

        // For PUT/PATCH operations, capture the old values
        if (['PUT', 'PATCH'].includes(method) && entityId) {
          oldValues = await fetchOldValues(entityType, entityId);
        }

        console.log(`[AUDIT DEBUG] Logging action: ${action} on ${entityType} (ID: ${entityId})`);
        await logAction({
          userId: req.session.user.id,
          action,
          entityType,
          entityId,
          oldValues,
          newValues,
          ipAddress: getClientIP(req),
          userAgent: req.get('User-Agent'),
          requestMethod: method,
          requestUrl: req.originalUrl
        });
        console.log(`[AUDIT DEBUG] Successfully logged action`);
      } catch (error) {
        console.error('Error in audit middleware:', error);
      }
    });

    next();
  };
}

/**
 * Determine action from HTTP method and path
 * @param {string} method - HTTP method
 * @param {string} path - Request path
 * @returns {string} Action name
 */
function getActionFromMethod(method, path) {
  switch (method) {
    case 'GET':
      return 'view';
    case 'POST':
      if (path.includes('/login')) return 'login';
      if (path.includes('/logout')) return 'logout';
      if (path.includes('/import')) return 'import';
      if (path.includes('/export')) return 'export';
      return 'create';
    case 'PUT':
    case 'PATCH':
      return 'update';
    case 'DELETE':
      return 'delete';
    default:
      return 'unknown';
  }
}

/**
 * Extract entity type and ID from request path
 * @param {string} path - Request path
 * @param {string} method - HTTP method
 * @returns {Object} Entity info
 */
function extractEntityInfo(path, method) {
  const pathParts = path.split('/').filter(part => part && part !== 'api');

  if (pathParts.length === 0) {
    return { entityType: 'unknown', entityId: null };
  }

  const entityType = pathParts[0];
  let entityId = null;

  // Try to extract ID from path
  if (pathParts.length > 1) {
    const potentialId = pathParts[1];
    if (/^\d+$/.test(potentialId)) {
      entityId = potentialId;
    }
  }

  // Special cases
  if (path.includes('/me') || path.includes('/profile')) {
    return { entityType: 'profile', entityId: null };
  }

  // Handle settings endpoints specifically
  if (path.includes('/settings')) {
    // For /api/settings/:id endpoints, extract the ID
    if (pathParts.length > 1 && pathParts[0] === 'settings' && /^\d+$/.test(pathParts[1])) {
      return { entityType: 'settings', entityId: pathParts[1] };
    }
    // For /api/settings/my/:key endpoints, use the key as entity ID
    if (path.includes('/settings/my/') && pathParts.length > 2) {
      return { entityType: 'settings', entityId: pathParts[2] };
    }
    return { entityType: 'settings', entityId: null };
  }

  return { entityType, entityId };
}

/**
 * Entity type to table name mapping
 * This can be extended for custom entity types
 */
const ENTITY_TABLE_MAP = {
  'settings': 'settings',
  'accounts': 'accounts',
  'roles': 'roles',
  'documents': 'sale_documents',
  'customers': 'customers',
  'emails': 'emails',
  'mailboxes': 'mailboxes',
  'notification-templates': 'notification_templates',
  'notification-channels': 'notification_channels',
  'cron-jobs': 'cron_jobs',
  'pim': 'pim_products',
  'pim-settings': 'pim_settings',
  'pim-units': 'pim_units',
  'pim-product-units': 'pim_product_units',
};

/**
 * Custom field selections for specific entity types
 * If not specified, will use automatic schema detection
 */
const ENTITY_FIELD_SELECTIONS = {
  'settings': 'id, `key`, scope, user_id, value, value_type, value_filename, value_mimetype, description',
  'accounts': 'id, email, name, status, phone, role_id, country_code',
  'roles': 'id, name, is_admin',
  'documents': 'id, customer_id, status, total_amount, currency, created_at, updated_at',
  'customers': 'id, customer_type, company_name, contact_name, email, phone, country_code',
  'emails': 'id, from_address, to_address, subject, status, category, language, customer_id, mailbox',
  'mailboxes': 'id, type, name, email_address, status, mark_as_read, country_code, account_id',
  'notification-templates': 'id, name, subject, body, channel',
  'notification-channels': 'id, name, type, config',
  'cron-jobs': 'id, name, schedule, command, enabled'
};

/**
 * Get table name for entity type
 * @param {string} entityType - Entity type
 * @returns {string} Table name
 */
function getTableName(entityType) {
  return ENTITY_TABLE_MAP[entityType] || entityType.replace(/-/g, '_');
}

/**
 * Get field selection for entity type
 * @param {string} entityType - Entity type
 * @param {Object} db - Database connection
 * @returns {Promise<string>} Field selection string
 */
async function getFieldSelection(entityType, db) {
  // Use predefined field selection if available
  if (ENTITY_FIELD_SELECTIONS[entityType]) {
    return ENTITY_FIELD_SELECTIONS[entityType];
  }

  // Auto-detect fields from table schema
  try {
    const tableName = getTableName(entityType);
    const columns = await db.query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = ?
      AND COLUMN_NAME NOT IN ('password', 'token', 'secret', 'key')
      ORDER BY ORDINAL_POSITION
    `, [tableName]);

    if (columns.length === 0) {
      console.warn(`Table ${tableName} not found for entity type ${entityType}`);
      return 'id';
    }

    return columns.map(col => col.COLUMN_NAME).join(', ');
  } catch (error) {
    console.error(`Error detecting fields for ${entityType}:`, error);
    return 'id';
  }
}

/**
 * Fetch old values for an entity before update/delete
 * @param {string} entityType - Type of entity
 * @param {string|number} entityId - Entity ID
 * @returns {Promise<Object|null>} Old values or null
 */
async function fetchOldValues(entityType, entityId) {
  try {
    const db = require('../db');
    const tableName = getTableName(entityType);
    const fieldSelection = await getFieldSelection(entityType, db);

    // Check if table exists
    const tableExists = await db.query(`
      SELECT COUNT(*) as count
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = ?
    `, [tableName]);

    if (tableExists[0].count === 0) {
      console.warn(`Table ${tableName} does not exist for entity type ${entityType}`);
      return null;
    }

    // Fetch the record
    const rows = await db.query(
      `SELECT ${fieldSelection} FROM ${tableName} WHERE id = ?`,
      [entityId]
    );

    return rows.length > 0 ? rows[0] : null;
  } catch (error) {
    console.error(`Error fetching old values for ${entityType}:${entityId}:`, error);
    return null;
  }
}

/**
 * Log specific actions manually
 * @param {Object} req - Express request object
 * @param {string} action - Action name
 * @param {string} entityType - Entity type
 * @param {string|number} [entityId] - Entity ID
 * @param {Object} [oldValues] - Old values
 * @param {Object} [newValues] - New values
 */
async function logManualAction(req, action, entityType, entityId = null, oldValues = null, newValues = null) {
  if (!req.session?.user?.id) {
    return;
  }

  // If oldValues not provided but we have entityId, try to fetch them
  if (!oldValues && entityId && ['update', 'delete'].includes(action)) {
    oldValues = await fetchOldValues(entityType, entityId);
  }

  await logAction({
    userId: req.session.user.id,
    action,
    entityType,
    entityId,
    oldValues,
    newValues,
    ipAddress: getClientIP(req),
    userAgent: req.get('User-Agent'),
    requestMethod: req.method,
    requestUrl: req.originalUrl
  });
}

/**
 * Register a new entity type for audit logging
 * @param {string} entityType - Entity type name
 * @param {string} tableName - Database table name
 * @param {string} [fieldSelection] - Custom field selection (optional)
 */
function registerEntityType(entityType, tableName, fieldSelection = null) {
  ENTITY_TABLE_MAP[entityType] = tableName;
  if (fieldSelection) {
    ENTITY_FIELD_SELECTIONS[entityType] = fieldSelection;
  }
}

/**
 * Get all registered entity types
 * @returns {Object} Entity type mappings
 */
function getRegisteredEntityTypes() {
  return {
    tableMap: { ...ENTITY_TABLE_MAP },
    fieldSelections: { ...ENTITY_FIELD_SELECTIONS }
  };
}

module.exports = {
  logAction,
  createAuditMiddleware,
  logManualAction,
  getClientIP,
  sanitizeForLogging,
  fetchOldValues,
  registerEntityType,
  getRegisteredEntityTypes,
  getTableName,
  getFieldSelection
};
