/**
 * Authentication and Authorization Service
 * Handles user authentication, authorization, and permission checking
 */

const bcrypt = require('bcrypt');
const { AppError } = require('./ErrorService');

class AuthService {
  constructor(db, encryptionService, notificationService = null) {
    this.db = db;
    this.encryption = encryptionService;
    this.notifications = notificationService;

    // Configuration from environment
    this.maxAttemptsPerUser = parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_USER, 10) || 5;
    this.maxAttemptsPerIP = parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_IP, 10) || 20;
    this.attemptWindowMinutes = parseInt(process.env.LOGIN_ATTEMPT_WINDOW_MINUTES, 10) || 15;
  }

  /**
   * Authenticate user with email and password
   */
  async authenticateUser(email, password, clientIP) {
    try {
      // Check rate limits first
      await this.checkRateLimits(email, clientIP);

      // Get user from database
      const users = await this.db.query(
        'SELECT * FROM accounts WHERE email = ?',
        [email]
      );

      if (users.length === 0) {
        await this.recordFailedAttempt(email, clientIP);
        throw AppError.createUnauthorizedError('Invalid email or password');
      }

      const user = users[0];

      // Check if user is activated
      if (user.status !== 'active') {
        throw AppError.createUnauthorizedError('Account not activated');
      }

      // Verify password
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        await this.recordFailedAttempt(email, clientIP);
        throw AppError.createUnauthorizedError('Invalid email or password');
      }

      // Get user permissions and role name
      const permissions = await this.getUserPermissions(user.id);

      // Get user role name
      const roleInfo = await this.db.query(`
        SELECT r.name as role_name
        FROM accounts a
        JOIN roles r ON a.role_id = r.id
        WHERE a.id = ?
      `, [user.id]);

      const roleName = roleInfo.length > 0 ? roleInfo[0].role_name : 'user';

      // Record successful login
      await this.recordSuccessfulLogin(user.id, clientIP, email);

      // Store in audit log if audit logging is enabled
      if (this.notifications?.logLogin) {
        await this.logLoginAudit(user.id, clientIP, true);
      }

      // Return user data (without sensitive information)
      return this.serializeUser(user, permissions, roleName);

    } catch (error) {
      // Log failed authentication attempt
      if (this.notifications?.logLogin) {
        await this.logLoginAudit(null, clientIP, false, email);
      }
      throw error;
    }
  }

  /**
   * Get user permissions from database
   */
  async getUserPermissions(userId) {
    try {
      // Get role permissions using direct accounts.role_id relationship
      const rolePermissions = await this.db.query(`
        SELECT DISTINCT p.key
        FROM accounts a
        JOIN roles r ON a.role_id = r.id
        JOIN role_permissions rp ON r.id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE a.id = ?
      `, [userId]);

      return rolePermissions.map(row => row.key);
    } catch (error) {
      console.error('[AuthService] Failed to get user permissions:', error);
      return [];
    }
  }

  /**
   * Serialize user data for session storage
   */
  serializeUser(user, permissions, roleName = 'user') {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: roleName,
      permissions: permissions,
      country: user.country_code,
      language: user.language,
      last_login: user.last_login
    };
  }

  /**
   * Check if user has specific permission
   */
  async hasPermission(userId, permissionKey) {
    try {
      const permissions = await this.getUserPermissions(userId);

      // Special case: pim-units.view should also accept pim-product-units.view
      let hasPermission = permissions.includes(permissionKey);
      if (permissionKey === 'pim-units.view' && !hasPermission) {
        hasPermission = permissions.includes('pim-product-units.view');
      }

      return hasPermission;
    } catch (error) {
      console.error('[AuthService] Failed to check permission:', error);
      return false;
    }
  }

  /**
   * Check if user is admin
   */
  async isAdmin(userId) {
    try {
      const users = await this.db.query(
        'SELECT role FROM accounts WHERE id = ? AND archived_at IS NULL',
        [userId]
      );

      return users.length > 0 && users[0].role === 'admin';
    } catch (error) {
      console.error('[AuthService] Failed to check admin status:', error);
      return false;
    }
  }

  /**
   * Check rate limits for login attempts
   */
  async checkRateLimits(email, clientIP) {
    const windowStart = new Date(Date.now() - this.attemptWindowMinutes * 60 * 1000);

    try {
      // Check IP-based rate limiting
      const ipAttempts = await this.db.query(`
        SELECT COUNT(*) as count
        FROM account_login_logs
        WHERE ip_address = ? AND login_time > ? AND success = 0
      `, [clientIP, windowStart]);

      if (ipAttempts[0].count >= this.maxAttemptsPerIP) {
        throw AppError.createForbiddenError('Too many login attempts from this IP. Please try again later.');
      }

      // Check user-based rate limiting
      const userAttempts = await this.db.query(`
          SELECT COUNT(*) as count
        FROM account_login_logs
        WHERE account_id IN (SELECT id FROM accounts WHERE email = ?)
        AND login_time > ? AND success = 0
      `, [email, windowStart]);

      if (userAttempts[0].count >= this.maxAttemptsPerUser) {
        throw AppError.createForbiddenError('Too many login attempts for this account. Please try again later.');
      }

    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      console.error('[AuthService] Failed to check rate limits:', error);
      // Don't block on rate limit check failures
    }
  }

  /**
   * Record failed login attempt
   */
  async recordFailedAttempt(email, clientIP) {
    try {
      const users = await this.db.query(
        'SELECT id FROM accounts WHERE email = ?',
        [email]
      );

      if (users.length > 0) {
        await this.db.query(`
          INSERT INTO account_login_logs (account_id, email, ip_address, success, login_time)
          VALUES (?, ?, ?, 0, ?)
        `, [users[0].id, email, clientIP, new Date()]);
      } else {
        // Record attempt with null account_id for non-existent users
        await this.db.query(`
          INSERT INTO account_login_logs (account_id, email, ip_address, success, login_time)
          VALUES (NULL, ?, ?, 0, ?)
        `, [email, clientIP, new Date()]);
      }
    } catch (error) {
      console.error('[AuthService] Failed to record failed attempt:', error);
    }
  }

  /**
   * Record successful login
   */
  async recordSuccessfulLogin(userId, clientIP, email = null) {
    try {
      await this.db.query(`
        INSERT INTO account_login_logs (account_id, email, ip_address, success, login_time)
        VALUES (?, ?, ?, 1, ?)
      `, [userId, email || '', clientIP, new Date()]);

      // Update last_login timestamp
      await this.db.query(
        'UPDATE accounts SET last_login = ? WHERE id = ?',
        [new Date(), userId]
      );
    } catch (error) {
      console.error('[AuthService] Failed to record successful login:', error);
    }
  }

  /**
   * Log login attempt to audit log
   */
  async logLoginAudit(userId, clientIP, success, email = null) {
    try {
      if (!this.notifications?.logLogin) return;

      await this.notifications.logLogin(userId, clientIP, success, email);
    } catch (error) {
      console.error('[AuthService] Failed to log login audit:', error);
    }
  }

  /**
   * Activate user account with token
   */
  async activateAccount(token) {
    try {
      const decodedToken = this.encryption.verifyToken(token);

      const users = await this.db.query(
        'SELECT * FROM accounts WHERE id = ? AND activation_token = ? AND archived_at IS NULL',
        [decodedToken.userId, token]
      );

      if (users.length === 0) {
        throw AppError.createNotFoundError('Invalid activation token');
      }

      const user = users[0];

      if (user.activated_at) {
        throw AppError.createConflictError('Account already activated');
      }

      // Activate the account
      await this.db.query(
        'UPDATE accounts SET activated_at = ?, activation_token = NULL, updated_at = ? WHERE id = ?',
        [new Date(), new Date(), user.id]
      );

      return {
        success: true,
        message: 'Account activated successfully'
      };

    } catch (error) {
      console.error('[AuthService] Failed to activate account:', error);
      throw error;
    }
  }

  /**
   * Create middleware for requiring authentication
   */
  createRequireAuthMiddleware() {
    return (req, res, next) => {
      if (req.session?.user) {
        return next();
      }

      if (req.path.startsWith('/api/')) {
        return res.status(401).json({
          success: false,
          error: {
            message: 'Unauthorized',
            code: 'UNAUTHORIZED',
            timestamp: new Date().toISOString()
          }
        });
      }

      return res.redirect('/login');
    };
  }

  /**
   * Create middleware for requiring admin role
   */
  createRequireAdminMiddleware() {
    return (req, res, next) => {
      if (req.session?.user?.role === 'admin') {
        return next();
      }

      res.status(403).json({
        success: false,
        error: {
          message: 'Forbidden',
          code: 'FORBIDDEN',
          timestamp: new Date().toISOString()
        }
      });
    };
  }

  /**
   * Create middleware for requiring specific permission
   */
  createRequirePermissionMiddleware(permissionKey) {
    return async (req, res, next) => {
      const user = req.session?.user;

      if (!user) {
        return res.status(401).json({
          success: false,
          error: {
            message: 'Unauthorized',
            code: 'UNAUTHORIZED',
            timestamp: new Date().toISOString()
          }
        });
      }

      // Admin has all permissions
      if (user.role === 'admin') {
        return next();
      }

      // Check specific permission
      const hasPermission = await this.hasPermission(user.id, permissionKey);
      if (hasPermission) {
        return next();
      }

      res.status(403).json({
        success: false,
        error: {
          message: 'Forbidden',
          code: 'FORBIDDEN',
          timestamp: new Date().toISOString()
        }
      });
    };
  }
}

module.exports = AuthService;
