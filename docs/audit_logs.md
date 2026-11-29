# Audit Logs System

## Overview
The audit logs system provides comprehensive tracking of all user actions in the SalesmanAI application. This system is designed to log all modifications and saves at the server level for security and compliance purposes.

## Components

### 1. Database Migration
**File:** `migrations/007-add-audit-logs.sql`

Creates the `audit_logs` table with the following structure:
- `id`: Primary key
- `user_id`: Foreign key to accounts table
- `action`: Type of action (create, update, delete, login, etc.)
- `entity_type`: Type of entity affected (account, document, email, etc.)
- `entity_id`: ID of the specific entity (optional)
- `old_values`: JSON field storing previous values (for updates)
- `new_values`: JSON field storing new values (for creates/updates)
- `ip_address`: Client IP address
- `user_agent`: Browser/client user agent
- `request_method`: HTTP method (GET, POST, PUT, DELETE)
- `request_url`: Full request URL
- `created_at`: Timestamp

### 2. Server-Side Logging Middleware
**File:** `utils/auditLogger.js`

Provides:
- `logAction()`: Core function to log any action
- `createAuditMiddleware()`: Express middleware for automatic logging
- `logManualAction()`: Helper for manual logging in specific endpoints
- `getClientIP()`: Extract client IP from request

#### Configuration
The middleware is configured in `server.js` with:
```javascript
app.use(createAuditMiddleware({
  logReads: false, // Don't log read operations by default
  excludePaths: ['/api/me', '/api/menus', '/api/dashboard'] // Exclude frequent read operations
}))
```

### 3. API Endpoints
**Location:** `server.js` (lines ~2906-3044)

- `GET /api/audit-logs` - List audit logs with filtering and pagination
  - Query params: `page`, `limit`, `user_id`, `action`, `entity_type`, `entity_id`, `start_date`, `end_date`, `ip_address`, `email`

- `GET /api/audit-logs/:id` - Get specific audit log details

- `GET /api/audit-logs/filters/actions` - Get list of distinct actions for filter dropdown

- `GET /api/audit-logs/filters/entity-types` - Get list of distinct entity types for filter dropdown

All endpoints require `accounts.view` permission.

### 4. Frontend View
**File:** `public/js/views/AuditLogsView.js`

Features:
- Comprehensive filtering (date range, user, action, entity type, entity ID, IP address)
- Sortable columns
- Pagination (50 items per page by default)
- Detail modal showing full audit log information including old/new values
- Real-time filter updates with debouncing
- Action badges with color coding

### 5. Navigation Integration
**Files:**
- `public/js/router.template.js` - Route definition
- `utils/permissionsRegistry.js` - Menu item registration

The Audit Logs page is available under the "Admin" menu and requires the `audit-logs.view` permission (automatically generated for all pages).

## Usage

### Automatic Logging
Most actions are logged automatically through the middleware. The middleware captures:
- All POST, PUT, PATCH, DELETE requests to `/api/*` endpoints
- User information from session
- Request details (IP, user agent, method, URL)
- Request body as new values

### Manual Logging
For specific actions that require custom logging:

```javascript
const { logManualAction } = require('./utils/auditLogger');

// In your endpoint
await logManualAction(
  req,
  'custom-action',  // action name
  'entity-type',    // entity type
  entityId,         // entity ID (optional)
  oldValues,        // old values object (optional)
  newValues         // new values object (optional)
);
```

## Security & Privacy

1. **Sensitive Data**: Be cautious about logging sensitive information (passwords, tokens, etc.). The middleware automatically captures request bodies, so ensure sensitive fields are excluded at the application level.

2. **Retention**: Consider implementing a retention policy to automatically archive or delete old audit logs based on your compliance requirements.

3. **Access Control**: Only users with `accounts.view` permission can access audit logs (typically admins only).

## Filter Options

The audit logs view provides comprehensive filtering:

- **Date Range**: Filter by timestamp (from/to with datetime-local inputs)
- **User Email**: Search by user email address
- **Action**: Filter by specific action type (create, update, delete, login, logout, etc.)
- **Entity Type**: Filter by entity type (account, document, email, customer, etc.)
- **Entity ID**: Filter by specific entity ID
- **IP Address**: Search by IP address

Filters support debounced auto-reload (500ms delay) for better UX.

## Best Practices

1. **Don't log everything**: The middleware excludes read operations by default. Adjust `excludePaths` to exclude other high-frequency endpoints.

2. **Meaningful actions**: Use descriptive action names that make sense in an audit context.

3. **Entity context**: Always provide `entity_type` and `entity_id` when possible for better traceability.

4. **Old/New values**: For updates, capture both old and new values to understand what changed.

5. **Regular review**: Periodically review audit logs to detect unusual patterns or security issues.

## Troubleshooting

### Logs not appearing
1. Check if the middleware is running: look for errors in server logs
2. Verify the endpoint is not in `excludePaths`
3. Check if user is authenticated (`req.session.user.id` must exist)
4. Verify database connection and table structure

### Performance issues
1. Add indexes on frequently filtered columns
2. Implement data archival for old logs
3. Adjust `excludePaths` to reduce logging volume
4. Consider async logging for high-traffic applications

## Adding New Entity Types

The audit logging system now supports automatic entity type detection. When adding new entity types, you have several options:

### 1. Automatic Detection (Recommended)
For most cases, the system will automatically:
- Map entity type to table name (e.g., `user-profiles` → `user_profiles`)
- Detect all table columns (excluding sensitive fields like `password`, `token`, `secret`, `key`)
- Fetch old values before updates/deletes

**No code changes needed** - just use the entity type in your API endpoints.

### 2. Manual Registration
For custom entity types or when you need specific field selection:

```javascript
const { registerEntityType } = require('./utils/auditLogger');

// Register a new entity type
registerEntityType('user-profiles', 'user_profiles', 'id, name, email, role, created_at');

// Or just register the table mapping (uses auto-detection for fields)
registerEntityType('custom-entities', 'custom_entities_table');
```

### 3. Custom Field Selection
If you need to exclude certain fields or specify exactly which fields to audit:

```javascript
// Exclude sensitive or large fields
registerEntityType('documents', 'sale_documents', 'id, customer_id, status, total_amount, currency, created_at');
```

### 4. Entity Type Naming Convention
- Use kebab-case for entity types: `user-profiles`, `notification-templates`
- Table names are automatically converted to snake_case: `user_profiles`, `notification_templates`
- The system maps common patterns automatically

### 5. Sensitive Field Protection
The system automatically excludes these field names from audit logs:
- `password`
- `token`
- `secret`
- `key`

To exclude additional fields, use custom field selection.

### 6. Testing New Entity Types
After adding a new entity type:

1. Test the API endpoint (POST/PUT/DELETE)
2. Check audit logs to ensure old values are captured
3. Verify the entity type appears in filter dropdowns
4. Test the detail view shows old/new values correctly

### Example: Adding a New Entity Type

```javascript
// 1. Create your API endpoint
app.put('/api/user-profiles/:id', requireAuth, async (req, res) => {
  // Your update logic
});

// 2. Register the entity type (optional - auto-detection will work)
const { registerEntityType } = require('./utils/auditLogger');
registerEntityType('user-profiles', 'user_profiles');

// 3. That's it! The audit system will automatically:
//    - Log all PUT/DELETE operations
//    - Capture old values before changes
//    - Show in audit logs with proper entity type
```

## Future Enhancements

Potential improvements:
- Export logs to CSV/Excel
- Advanced analytics dashboard
- Real-time log streaming
- Integration with external SIEM systems
- Automated alerts for suspicious activities
- Log retention policies with automatic archival
- Automatic entity type discovery from database schema
