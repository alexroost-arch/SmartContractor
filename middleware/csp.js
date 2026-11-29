/**
 * CSP Override Middleware
 * Explicitly removes CSP headers set by helmet
 */

function disableCSP(req, res, next) {
  // Remove any CSP headers that might have been set by helmet
  res.removeHeader('Content-Security-Policy');
  res.removeHeader('Content-Security-Policy-Report-Only');
  next();
}

module.exports = { disableCSP };
