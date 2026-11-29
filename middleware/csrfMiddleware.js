/**
 * CSRF Protection Middleware
 * Token is stored on the Express session so it survives process restarts
 * (as long as the session store itself persists).
 */

const crypto = require('crypto');

function createToken() {
  return crypto.randomBytes(32).toString('hex');
}

function ensureSessionToken(req) {
  if (!req.session) return null;
  if (!req.session.csrfToken) {
    req.session.csrfToken = createToken();
  }
  return req.session.csrfToken;
}

/**
 * CSRF Protection Middleware
 * Validates mutating requests against the session CSRF token
 */
function csrfProtection(req, res, next) {
  const skipPaths = ['/api/login', '/api/logout', '/api/me', '/api/csrf-token'];
  const skipMethods = ['GET', 'HEAD', 'OPTIONS'];

  if (skipMethods.includes(req.method) || skipPaths.some((path) => req.path.startsWith(path))) {
    return next();
  }

  if (!req.session) {
    return next();
  }

  const token = req.headers['x-csrf-token'] || req.body?._csrf_token;
  const expected = req.session.csrfToken;

  if (!token || !expected || token !== expected) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'CSRF token validation failed',
        code: 'CSRF_FAILED',
        timestamp: new Date().toISOString()
      }
    });
  }

  res.locals.csrfToken = expected;
  next();
}

/**
 * Middleware to add CSRF token to responses
 */
function addCSRFToken(req, res, next) {
  if (!req.session) {
    req.session = {};
  }

  const token = ensureSessionToken(req);
  if (token) {
    res.setHeader('X-CSRF-Token', token);
    res.locals.csrfToken = token;
  }

  next();
}

/**
 * Revoke CSRF tokens on logout
 */
function revokeCSRFTokens(req, res, next) {
  if (req.session) {
    delete req.session.csrfToken;
  }
  next();
}

module.exports = {
  csrfProtection,
  addCSRFToken,
  revokeCSRFTokens
};
