require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path = require('path');

// Import services
const { ErrorService } = require('./services/ErrorService');
const CronService = require('./services/CronService');
const AuthService = require('./services/AuthService');
const { encrypt, decrypt } = require('./utils/encryption');

// Import security middleware
const {
  createSecurityHeaders,
  loginLimiter,
  apiLimiter,
  speedLimiter,
  sensitiveOperationLimiter
} = require('./config/security');
const { csrfProtection, addCSRFToken, revokeCSRFTokens } = require('./middleware/csrfMiddleware');
const { disableCSP } = require('./middleware/csp');

// Import middleware
const { errorHandler, notFoundHandler, catchAsync } = require('./middleware/errorMiddleware');
const { requireAuth, requireAdmin, requirePermission, authExempt, globalRouteGuard } = require('./middleware/authMiddleware');

// Database connection
const db = require('./db');
const { getSettingValue } = require('./utils/settings');
const { sendNotification } = require('./utils/notifications');

// Configuration
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  console.error('❌ SESSION_SECRET environment variable is required');
  process.exit(1);
}

const app = express();

// Trust proxy for accurate IP addresses (for rate limiting)
app.set('trust proxy', 1);

// Apply security headers
app.use(createSecurityHeaders());

// Override CSP settings for local development
if (process.env.NODE_ENV !== 'production') {
  app.use(disableCSP);
}

// Apply rate limiters
app.use(speedLimiter);
app.use('/api/login', loginLimiter);
app.use('/api', apiLimiter);

// Initialize services
const authService = new AuthService(db, { encrypt, decrypt }, { logLogin: true });
const cronService = new CronService(db, {
  flagsDir: process.env.CRON_FLAGS_DIR || path.join(__dirname, 'cron_enabled')
});

// Session configuration with security hardening
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  name: 'projectbase.sid', // Custom session name for security
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'strict' // CSRF protection
  }
}));

// Body parsers
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false }));

// Import route modules
const authRoutes = require('./routes/auth');
const accountsRoutes = require('./routes/accounts');
const settingsRoutes = require('./routes/settings');
const dashboardRoutes = require('./routes/dashboard');
const cronRoutes = require('./routes/cron');
const rolesRoutes = require('./routes/roles');
const notificationRoutes = require('./routes/notifications');
const propertiesRoutes = require('./routes/properties');
const contractsRoutes = require('./routes/contracts');
const tendersRoutes = require('./routes/tenders');
const standardActivitiesRoutes = require('./routes/standardActivities');
const standardSystemsRoutes = require('./routes/standardSystems');
const standardActivityCatalogRoutes = require('./routes/standardActivityCatalog');
const standardActivityLinksRoutes = require('./routes/standardActivityLinks');


// Mount auth routes first (no auth required)
app.use('/', authRoutes); // For /login, /activate, /logout

// Apply CSRF protection to all routes except auth
app.use(csrfProtection);
app.use(addCSRFToken);

// Mount API routes with authentication exemption middleware
const exemptRoutes = ['/login', '/activate', '/me'];
app.use('/api', authExempt(exemptRoutes));

// Apply sensitive operation rate limiting
app.use('/api/accounts', sensitiveOperationLimiter);
app.use('/api/settings', sensitiveOperationLimiter);
app.use('/api/roles', sensitiveOperationLimiter);

// Add services to request object for use in routes
app.use('/api', (req, res, next) => {
  req.authService = authService;
  req.cronService = cronService;
  next();
});

// Audit logging middleware - MUST be registered after auth but before individual routes
const { createAuditMiddleware } = require('./utils/auditLogger');
app.use(createAuditMiddleware({
  logReads: false,
  excludePaths: ['/api/me', '/api/menus', '/api/dashboard']
}));

app.use('/api/', authRoutes);
app.use('/api/', accountsRoutes);
app.use('/api/', settingsRoutes);
app.use('/api/', dashboardRoutes);
app.use('/api/', cronRoutes);
app.use('/api/', rolesRoutes);
app.use('/api/', notificationRoutes);
app.use('/api/', propertiesRoutes);
app.use('/api/', contractsRoutes);
app.use('/api/', tendersRoutes);
app.use('/api/', standardActivitiesRoutes);
app.use('/api/', standardSystemsRoutes);
app.use('/api/', standardActivityCatalogRoutes);
app.use('/api/', standardActivityLinksRoutes);

// Serve static assets with redirect handling
app.use((req, res, next) => {
  if (req.method === 'GET' && req.path.startsWith('/public/')) {
    const newPath = req.path.replace(/^\/public/, '') || '/';
    return res.redirect(newPath);
  }
  next();
});

// Serve static assets from 'public' directory
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// Apply global route guard
app.use(globalRouteGuard());

// Add utility function for SPA fallback
function formatDateLocal(d) {
  if (!d) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

// Fallback to SPA for non-API GET requests
app.get('*', (req, res) => {
  // Skip API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).end();
  }

  // Skip static files
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|map|ico)$/) || req.path.startsWith('/installHook')) {
    return res.status(404).end();
  }

  // Check authentication
  if (!req.session.user) {
    return res.redirect('/login');
  }

  const indexPath = path.join(__dirname, 'public', 'index.html');

  if (!require('fs').existsSync(indexPath)) {
    console.error('[SPA Fallback] index.html not found at:', indexPath);
    return res.status(500).send('Application not properly built. Please run build process.');
  }

  res.sendFile(indexPath, (err) => {
    if (err) {
      console.error('[SPA Fallback] Error serving index.html:', err);
      if (!res.headersSent) {
        res.status(500).send('Error loading application');
      }
    }
  });
});

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize cron service
async function initializeServices() {
  try {
    // Load active cron jobs
    await cronService.loadActiveJobs();
    console.log('[Server] Services initialized successfully');
  } catch (error) {
    console.error('[Server] Failed to initialize services:', error);
    process.exit(1);
  }
}

// Graceful shutdown handler
function gracefulShutdown(signal) {
  console.log(`[Server] Received ${signal}. Starting graceful shutdown...`);

  return new Promise((resolve) => {
    cronService.stopAllJobs().then(() => {
      console.log('[Server] Graceful shutdown completed');
      resolve();
    }).catch((error) => {
      console.error('[Server] Error during graceful shutdown:', error);
      resolve();
    });
  });
}

// Register shutdown handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
async function startServer() {
  try {
    await initializeServices();

    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
      console.log(`CronService status:`, cronService.getStatus());
    });
  } catch (error) {
    console.error('[Server] Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();

// Export for testing purposes
module.exports = { app, authService, cronService };
