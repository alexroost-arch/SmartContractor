/**
 * Authentication middleware
 * Provides authentication and authorization guards
 */

const { errorHandler } = require('./errorMiddleware');

/**
 * Basic authentication middleware
 * Requires user to be logged in
 */
function requireAuth(authService) {
  return authService.createRequireAuthMiddleware();
}

/**
 * Admin role middleware
 * Requires admin role
 */
function requireAdmin(authService) {
  return authService.createRequireAdminMiddleware();
}

/**
 * Permission-based middleware
 * Requires specific permission
 */
function requirePermission(authService, permissionKey) {
  return authService.createRequirePermissionMiddleware(permissionKey);
}

/**
 * Authentication exemption middleware
 * Allows certain routes without authentication
 */
function authExempt(exemptRoutes = []) {
  return (req, res, next) => {
    if (exemptRoutes.includes(req.path)) {
      return next();
    }

    // For all other routes, require authentication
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
 * Global route guard middleware
 * Handles authentication for all GET requests
 */
function globalRouteGuard() {
  return (req, res, next) => {
    if (req.method === 'GET' && !req.session?.user) {
      const allowedPaths = [
        '/api/',
        '/login',
        '/logout',
        '/activate',
        '/favicon.ico',
        '/installHook',
        '/devtools'
      ];

      const allowedPatterns = [
        /\.(js|css|png|jpg|jpeg|gif|svg|map)$/,
        /\.ico$/
      ];

      const isAllowed = allowedPaths.some(path =>
        req.path.startsWith(path)
      ) || allowedPatterns.some(pattern =>
        pattern.test(req.path)
      );

      if (isAllowed) {
        return next();
      }

      return res.redirect('/login');
    }

    next();
  };
}

module.exports = {
  requireAuth,
  requireAdmin,
  requirePermission,
  authExempt,
  globalRouteGuard
};