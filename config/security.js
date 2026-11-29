/**
 * Security Configuration
 * Centralizes all security-related settings and middleware
 */

const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');

/**
 * Secure headers configuration using helmet
 */
function createSecurityHeaders() {
  const isDevelopment = process.env.NODE_ENV !== 'production';

  const helmetConfig = {
    // Disable CSP entirely for local development
    contentSecurityPolicy: false,
    // Hide X-Powered-By header
    hidePoweredBy: true,
    // Enable HSTS only in production
    hsts: isDevelopment ? false : {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    },
    // Prevent MIME type sniffing
    noSniff: true,
    // Prevent Clickjacking
    frameguard: { action: 'deny' },
    // Disable DNS prefetching
    dnsPrefetchControl: true,
    // Disable Internet Explorer compatibility mode
    ieNoOpen: true,
    // Remove Referrer header
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  };

  return helmet(helmetConfig);
}

/**
 * Rate limiting for login attempts
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Maximum 5 login attempts per window
  message: {
    success: false,
    error: {
      message: 'Liiga palju sisselogimise katseid. Proovige hiljem uuesti.',
      code: 'RATE_LIMITED',
      timestamp: new Date().toISOString()
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: (req) => {
    // Skip rate limiting for successful logins
    return req.method !== 'POST' || !req.path.includes('/login');
  }
});

/**
 * Rate limiting for API endpoints
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Maximum 1000 API calls per window
  message: {
    success: false,
    error: {
      message: 'Liiga palju API päringuid. Proovige hiljem uuesti.',
      code: 'API_RATE_LIMITED',
      timestamp: new Date().toISOString()
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for static assets
    return req.path.includes('/static/') || req.path.includes('.css') || req.path.includes('.js');
  }
});

/**
 * Slow down middleware for repeated requests
 * Temporarily disabled due to compatibility issue with express-slow-down v3.0.0 and express-rate-limit v8.2.0
 */
// const speedLimiterDisabled = slowDown({
//   windowMs: 1 * 60 * 1000, // 1 minute
//   delayMs: () => 500, // Add 500ms delay per request
//   maxDelayMs: 20000, // Maximum delay of 20 seconds
//   skipSuccessfulRequests: true
// });

// Temporary simple passthrough limiter
const speedLimiter = (req, res, next) => next();

/**
 * IP-based rate limiting for sensitive operations
 */
const sensitiveOperationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Maximum 10 sensitive operations per hour
  message: {
    success: false,
    error: {
      message: 'Liiga palju tundlikke toiminguid. Proovige hiljem uuesti.',
      code: 'SENSITIVE_RATE_LIMITED',
      timestamp: new Date().toISOString()
    }
  },
  skip: (req) => {
    // Only apply to sensitive operations
    const sensitivePaths = ['/api/accounts/invite', '/api/accounts/', '/api/settings', '/api/roles'];
    return !sensitivePaths.some(path => req.path.startsWith(path));
  }
});

/**
 * Get client IP with proxy support
 */
function getClientIP(req) {
  return req.ip ||
         req.connection?.remoteAddress ||
         req.socket?.remoteAddress ||
         (req.headers['x-forwarded-for'] && req.headers['x-forwarded-for'].split(',')[0].trim()) ||
         req.headers['x-real-ip'] ||
         'unknown';
}

/**
 * Sanitize sensitive data for logging
 */
function sanitizeForLogging(data) {
  if (!data || typeof data !== 'object') return data;

  const sensitiveFields = [
    'password', 'password_hash', 'password_reset', 'token',
    'secret', 'key', 'secret_key', 'api_key', 'access_token',
    'refresh_token', 'session_secret', 'encryption_key'
  ];

  const sanitized = { ...data };

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]';
    }
  }

  // Recursively sanitize nested objects
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }

  return sanitized;
}

module.exports = {
  createSecurityHeaders,
  loginLimiter,
  apiLimiter,
  speedLimiter,
  sensitiveOperationLimiter,
  getClientIP,
  sanitizeForLogging
};
