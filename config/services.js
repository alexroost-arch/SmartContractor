/**
 * Service configuration and initialization
 * Central place for configuring all services
 */

const path = require('path');

module.exports = {
  // Cron service configuration
  cron: {
    flagsDir: process.env.CRON_FLAGS_DIR || path.join(__dirname, '..', 'cron_enabled')
  },

  // Authentication service configuration
  auth: {
    maxAttemptsPerUser: parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_USER, 10) || 5,
    maxAttemptsPerIP: parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_IP, 10) || 20,
    attemptWindowMinutes: parseInt(process.env.LOGIN_ATTEMPT_WINDOW_MINUTES, 10) || 15,
    sessionSecret: process.env.SESSION_SECRET || 'a9f5e8d2c7b1m4n6'
  },

  // Error service configuration
  error: {
    enableDetailedErrors: process.env.NODE_ENV === 'development',
    logErrors: process.env.DISABLE_ERROR_LOGGING !== 'true'
  },

  // Server configuration
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost'
  }
};
