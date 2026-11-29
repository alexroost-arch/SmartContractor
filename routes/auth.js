const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const path = require('path');
const db = require('../db');
const { encrypt, decrypt } = require('../utils/encryption');
const bcrypt = require('bcrypt');
const { sendNotification } = require('../utils/notifications');
const { body, param, validationResult } = require('express-validator');

// Environment variables
const LOGIN_MAX_ATTEMPTS_PER_USER = parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_USER, 10) || 5;
const LOGIN_MAX_ATTEMPTS_PER_IP = parseInt(process.env.LOGIN_MAX_ATTEMPTS_PER_IP, 10) || 20;
const LOGIN_ATTEMPT_WINDOW_MINUTES = parseInt(process.env.LOGIN_ATTEMPT_WINDOW_MINUTES, 10) || 15;
const APP_BASE_URL = process.env.APP_BASE_URL;

/**
 * Validate password strength: min length, uppercase, lowercase, digit, special char
 * @param {string} pwd
 * @returns {string[]} list of error messages if any rules are unmet
 */
function validatePasswordStrength(pwd) {
  const errors = [];
  if ((pwd || '').length < 8) errors.push('Password must be at least 8 characters');
  if (!/[A-Z]/.test(pwd)) errors.push('Password must contain at least one uppercase letter');
  if (!/[a-z]/.test(pwd)) errors.push('Password must contain at least one lowercase letter');
  if (!/[0-9]/.test(pwd)) errors.push('Password must contain at least one digit');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) errors.push('Password must contain at least one special character');
  return errors;
}

/**
 * Hash password using bcrypt
 * @param {string} password
 * @returns {Promise<string>} hashed password
 */
async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

/**
 * Verify password against stored hash
 * @param {string} password
 * @param {string} hash
 * @returns {Promise<boolean>} true if password matches
 */
async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

/**
 * Base64-urlencode (RFC 7636) without padding
 * @param {Buffer} buffer
 * @returns {string}
 */
function base64url(buffer) {
  return buffer.toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// Validation middleware for login
const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email address is required'),
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required')
];

// Login endpoint using accounts table
router.post('/login', validateLogin, async (req, res) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { email, password } = req.body;
  const ip = req.ip;
  const userAgent = req.get('User-Agent') || '';

  try {
    // Use AuthService for authentication
    const user = await req.authService.authenticateUser(email, password, ip);

    // Store user in session
    req.session.user = user;

    return res.json({ success: true });

  } catch (error) {

    if (error.statusCode === 429) {
      return res.status(429).json({ success: false, message: error.message });
    }

    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});

// Logout endpoint
router.post('/logout', (req, res) => {
  if (req.session) {
    delete req.session.csrfToken;
  }

  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ success: false });
    }
    res.clearCookie('connect.sid');
    res.clearCookie('projectbase.sid');
    res.json({ success: true });
  });
});

// Validation middleware for account invite
const validateInvite = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Name is required (max 255 characters)'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email address is required'),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Phone number must be max 50 characters'),
  body('country_code')
    .optional()
    .isAlpha()
    .isLength({ min: 2, max: 2 })
    .withMessage('Country code must be exactly 2 characters'),
  body('role_id')
    .isInt({ min: 1 })
    .withMessage('Valid role ID is required')
];

// Send account activation invitation by email (creates inactive account)
router.post('/api/accounts/invite', validateInvite, async (req, res) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { name, email, phone, country_code, role_id } = req.body;
  try {
    // create inactive account with random password
    const randomPwd = crypto.randomBytes(16).toString('hex');
    const hashedRandomPwd = await hashPassword(randomPwd);
    const result = await db.query(
      'INSERT INTO accounts (password, email, phone, country_code, role_id, name, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [hashedRandomPwd, email, phone, country_code, role_id, name, 'inactive']
    );
    const accountId = result.insertId;
    // generate invitation token valid for 24h
    const token = base64url(crypto.randomBytes(32));
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.query(
      'INSERT INTO invitations (account_id, token, expires_at) VALUES (?, ?, ?)',
      [accountId, token, expiresAt]
    );
    // send invitation via notification
    const baseUrl = APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const activationLink = `${baseUrl}/activate?token=${token}`;
    await sendNotification('Account Invite', {
      account_name: name,
      activation_link: activationLink,
      account_email: email,
    });
    res.status(201).json({ success: true });
  } catch (err) {
    console.error('[invite] error', err);
    res.status(500).json({ message: err.message });
  }
});

// Validation middleware for account ID parameters
const validateAccountId = [
  param('id').isInt({ min: 1 }).withMessage('Valid account ID is required')
];

// Resend invitation for existing account (generates new token, emails link)
router.post('/api/accounts/:id/invite', validateAccountId, async (req, res) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { id } = req.params;
  try {
    const rows = await db.query('SELECT name, email FROM accounts WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Account not found' });
    const { name, email } = rows[0];
    const token = base64url(crypto.randomBytes(32));
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.query('INSERT INTO invitations (account_id, token, expires_at) VALUES (?, ?, ?)', [id, token, expiresAt]);
    const baseUrl = APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const activationLink = `${baseUrl}/activate?token=${token}`;
    await sendNotification('Account Invite', {
      account_name: name,
      activation_link: activationLink,
      account_email: email,
    });
    res.json({ success: true });
  } catch (err) {
    console.error('[invite-resend] error', err);
    res.status(500).json({ message: err.message });
  }
});

// Send password reset link to existing account (generates new token, emails link)
router.post('/api/accounts/:id/password-reset', validateAccountId, async (req, res) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { id } = req.params;
  try {
    const rows = await db.query('SELECT name, email, status FROM accounts WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Account not found' });
    const { name, email, status } = rows[0];
    if (status !== 'active') {
      return res.status(400).json({ message: 'Cannot reset password for inactive account' });
    }
    const token = base64url(crypto.randomBytes(32));
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.query('INSERT INTO invitations (account_id, token, expires_at) VALUES (?, ?, ?)', [id, token, expiresAt]);
    const baseUrl = APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const passwordResetLink = `${baseUrl}/activate?token=${token}`;
    await sendNotification('Password Reset', {
      account_name: name,
      password_reset_link: passwordResetLink,
      account_email: email,
    });
    res.json({ success: true });
  } catch (err) {
    console.error('[password-reset] error', err);
    res.status(500).json({ message: err.message });
  }
});

// Validation middleware for account activation
const validateActivation = [
  body('token')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Activation token is required'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, digit and special character')
];

// Activate account: set password and login user
router.post('/api/invitations/activate', validateActivation, async (req, res) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { token, password } = req.body;
  try {
    const rows = await db.query('SELECT id, account_id, expires_at, used_at FROM invitations WHERE token = ?', [token]);
    if (!rows.length) return res.status(400).json({ message: 'Invalid token' });
    const invite = rows[0];
    if (invite.used_at) return res.status(400).json({ message: 'Token already used' });
    if (new Date(invite.expires_at) < new Date()) return res.status(400).json({ message: 'Token expired' });
    // Verify password strength
    const pwdErrs = validatePasswordStrength(password);
    if (pwdErrs.length) {
      return res.status(400).json({ message: pwdErrs.join('; ') });
    }

    // Hash and update password, activate account
    const hashedPassword = await hashPassword(password);
    await db.query('UPDATE accounts SET password = ?, status = ? WHERE id = ?', [hashedPassword, 'active', invite.account_id]);

    // Mark invitation used
    await db.query('UPDATE invitations SET used_at = ? WHERE id = ?', [new Date(), invite.id]);

    // Get user data and permissions using AuthService logic
    const userRows = await db.query(
      `SELECT a.id, a.name, a.email, a.role_id, r.name AS role
         FROM accounts a
         JOIN roles r ON a.role_id = r.id
        WHERE a.id = ?`,
      [invite.account_id]
    );

    if (!userRows.length) {
      return res.status(400).json({ message: 'Account not found' });
    }

    const user = userRows[0];

    // Get user permissions
    const permissions = await req.authService.getUserPermissions(user.id);

    req.session.user = {
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      role: user.role,
      role_id: user.role_id,
      permissions: permissions
    };
    res.json({ success: true });
  } catch (err) {
    console.error('[activate] error', err);
    res.status(500).json({ message: err.message });
  }
});

// Login page (no auth required)
router.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// Activation page (no auth required)
router.get('/activate', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// Full-page logout route: destroys session and redirects to login
router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error('[logout GET] destroy error', err)
    }
    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
});

// Get current user info (for auth check and CSRF token)
router.get('/api/me', (req, res) => {
  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Unauthorized',
        code: 'UNAUTHORIZED',
        timestamp: new Date().toISOString()
      }
    });
  }

  // Add CSRF token to response headers
  if (req.session.csrfToken) {
    res.setHeader('X-CSRF-Token', req.session.csrfToken);
  }

  res.json({
    success: true,
    user: req.session.user
  });
});

module.exports = router;
