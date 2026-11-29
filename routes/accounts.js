const express = require('express');
const router = express.Router();
const db = require('../db');
const { encrypt, decrypt } = require('../utils/encryption');
const bcrypt = require('bcrypt');

/**
 * Validate password strength: min length, uppercase, lowercase, digit, special char
 * @param {string} pwd
 * @returns {string[]} list of error messages if any rules are unmet
 */
function validatePasswordStrength(pwd) {
  const password = pwd || ''; // Convert to string, to avoid issues from NULL or undefined password
  const errors = [];

  if (password.length < 8)
    errors.push('Password must be at least 8 characters');
  if (!/[A-Z]/.test(password))
    errors.push('Password must contain at least one uppercase letter');
  if (!/[a-z]/.test(password))
    errors.push('Password must contain at least one lowercase letter');
  if (!/[0-9]/.test(password))
    errors.push('Password must contain at least one digit');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password))
    errors.push('Password must contain at least one special character');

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

// Accounts CRUD
// List accounts: any authenticated user can view
router.get('/accounts', async (req, res) => {
  try {
    const rows = await db.query(
      `SELECT a.id, a.name, a.email, a.phone, a.country_code, a.status,
              a.role_id, r.name AS role
         FROM accounts AS a
         JOIN roles AS r ON a.role_id = r.id`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get specific account: any authenticated user can view
router.get('/accounts/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const rows = await db.query(
      `SELECT a.id, a.name, a.email, a.phone, a.country_code, a.status,
               a.role_id, r.name AS role
         FROM accounts AS a
         JOIN roles AS r ON a.role_id = r.id
        WHERE a.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Account not found' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/accounts', async (req, res) => {
  const { name, password, role_id, status, email, phone, country_code } = req.body;
  if (password) {
    const pwdErrs = validatePasswordStrength(password);
    if (pwdErrs.length) {
      return res.status(400).json({ message: pwdErrs.join('; ') });
    }
  }
  try {
    const hashedPassword = await hashPassword(password);
    const result = await db.query(
      `INSERT INTO accounts (password, email, phone, country_code, role_id, name, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [hashedPassword, email, phone, country_code, role_id, name, status]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Update account: allow user to edit own profile or admins to edit any account
router.put('/accounts/:id', async (req, res) => {
  const { id } = req.params;
  // only self or admin may update
  if (req.session.user.role !== 'admin' && req.session.user.id !== parseInt(id, 10)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const { name, password, role_id, status, email, phone, country_code } = req.body;
  if (password) {
    const pwdErrs = validatePasswordStrength(password);
    if (pwdErrs.length) {
      return res.status(400).json({ message: pwdErrs.join('; ') });
    }
  }
  try {
    // Safely build update statement using allowed fields
    const allowedFields = ['name', 'email', 'phone', 'country_code', 'role_id', 'status', 'password'];
    const fields = [];
    const params = [];

    // Add non-sensitive fields
    if (name !== undefined) {
      fields.push('name = ?');
      params.push(name);
    }
    if (email !== undefined) {
      fields.push('email = ?');
      params.push(email);
    }
    if (phone !== undefined) {
      fields.push('phone = ?');
      params.push(phone);
    }
    if (country_code !== undefined) {
      fields.push('country_code = ?');
      params.push(country_code);
    }
    if (role_id !== undefined) {
      fields.push('role_id = ?');
      params.push(role_id);
    }
    if (status !== undefined) {
      fields.push('status = ?');
      params.push(status);
    }

    // Handle password separately with additional validation
    if (password !== undefined && password !== null && password !== '') {
      fields.push('password = ?');
      params.push(await hashPassword(password));
    }

    // Add the WHERE clause parameter
    params.push(id);

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    await db.query(`UPDATE accounts SET ${fields.join(', ')} WHERE id = ?`, params);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/accounts/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM accounts WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Account Login Logs API
// Get login logs for a specific account
router.get('/accounts/:id/login-logs', async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 50, success, start_date, end_date, ip_address } = req.query;
  const offset = (page - 1) * limit;

  try {
    // Build WHERE clause
    let whereConditions = ['all_logs.account_id = ?'];
    let params = [id];

    if (success !== undefined) {
      whereConditions.push('all_logs.success = ?');
      params.push(success === 'true' ? 1 : 0);
    }

    if (start_date) {
      whereConditions.push('all_logs.login_time >= ?');
      params.push(start_date);
    }

    if (end_date) {
      whereConditions.push('all_logs.login_time <= ?');
      params.push(end_date);
    }

    if (ip_address) {
      whereConditions.push('all_logs.ip_address LIKE ?');
      params.push(`%${ip_address}%`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM account_login_logs all_logs
      ${whereClause}
    `;
    const countResult = await db.query(countQuery, params);
    const total = countResult[0].total;

    // Get paginated results
    const dataQuery = `
      SELECT all_logs.id, all_logs.account_id, all_logs.email, all_logs.ip_address, all_logs.user_agent,
             all_logs.success, all_logs.failure_reason, all_logs.login_time, all_logs.session_id,
             a.name as account_name
      FROM account_login_logs all_logs
      LEFT JOIN accounts a ON all_logs.account_id = a.id
      ${whereClause}
      ORDER BY all_logs.login_time DESC
      LIMIT ? OFFSET ?
    `;
    params.push(parseInt(limit), offset);
    const rows = await db.query(dataQuery, params);

    res.json({
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('[account-login-logs] error', err);
    res.status(500).json({ error: err.message });
  }
});

// Get all login logs (admin only)
router.get('/account-login-logs', async (req, res) => {
  const { page = 1, limit = 50, success, start_date, end_date, ip_address, email } = req.query;
  const offset = (page - 1) * limit;

  try {
    // Build WHERE clause
    let whereConditions = [];
    let params = [];

    if (success !== undefined) {
      whereConditions.push('all_logs.success = ?');
      params.push(success === 'true' ? 1 : 0);
    }

    if (start_date) {
      whereConditions.push('all_logs.login_time >= ?');
      params.push(start_date);
    }

    if (end_date) {
      whereConditions.push('all_logs.login_time <= ?');
      params.push(end_date);
    }

    if (ip_address) {
      whereConditions.push('all_logs.ip_address LIKE ?');
      params.push(`%${ip_address}%`);
    }

    if (email) {
      whereConditions.push('all_logs.email LIKE ?');
      params.push(`%${email}%`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM account_login_logs all_logs
      ${whereClause}
    `;
    const countResult = await db.query(countQuery, params);
    const total = countResult[0].total;

    // Get paginated results
    const dataQuery = `
      SELECT all_logs.id, all_logs.account_id, all_logs.email, all_logs.ip_address, all_logs.user_agent,
             all_logs.success, all_logs.failure_reason, all_logs.login_time, all_logs.session_id,
             a.name as account_name
      FROM account_login_logs all_logs
      LEFT JOIN accounts a ON all_logs.account_id = a.id
      ${whereClause}
      ORDER BY all_logs.login_time DESC
      LIMIT ? OFFSET ?
    `;
    params.push(parseInt(limit), offset);
    const rows = await db.query(dataQuery, params);

    res.json({
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('[account-login-logs] error', err);
    res.status(500).json({ error: err.message });
  }
});

// Audit Logs API
// Get audit logs with filters (admin only)
router.get('/audit-logs', async (req, res) => {
  const {
    page = 1,
    limit = 50,
    user_id,
    action,
    entity_type,
    entity_id,
    start_date,
    end_date,
    ip_address,
    email
  } = req.query;
  const offset = (page - 1) * limit;

  try {
    // Build WHERE clause
    let whereConditions = [];
    let params = [];

    if (user_id) {
      whereConditions.push('al.user_id = ?');
      params.push(user_id);
    }

    if (action) {
      whereConditions.push('al.action = ?');
      params.push(action);
    }

    if (entity_type) {
      whereConditions.push('al.entity_type = ?');
      params.push(entity_type);
    }

    if (entity_id) {
      whereConditions.push('al.entity_id = ?');
      params.push(entity_id);
    }

    if (start_date) {
      whereConditions.push('al.created_at >= ?');
      params.push(start_date);
    }

    if (end_date) {
      whereConditions.push('al.created_at <= ?');
      params.push(end_date);
    }

    if (ip_address) {
      whereConditions.push('al.ip_address LIKE ?');
      params.push(`%${ip_address}%`);
    }

    if (email) {
      whereConditions.push('a.email LIKE ?');
      params.push(`%${email}%`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM audit_logs al
      LEFT JOIN accounts a ON al.user_id = a.id
      ${whereClause}
    `;
    const countResult = await db.query(countQuery, params);
    const total = countResult[0].total;

    // Get paginated results
    const dataQuery = `
      SELECT al.*, a.email as user_email, a.name as user_name
      FROM audit_logs al
      LEFT JOIN accounts a ON al.user_id = a.id
      ${whereClause}
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const logs = await db.query(dataQuery, [...params, parseInt(limit), parseInt(offset)]);

    res.json({
      logs,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('[audit-logs] error', err);
    res.status(500).json({ error: err.message });
  }
});

// Get audit log detail by ID
router.get('/audit-logs/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const rows = await db.query(`
      SELECT al.*, a.email as user_email, a.name as user_name
      FROM audit_logs al
      LEFT JOIN accounts a ON al.user_id = a.id
      WHERE al.id = ?
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Audit log not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('[audit-log-detail] error', err);
    res.status(500).json({ error: err.message });
  }
});

// Get distinct values for filters
router.get('/audit-logs/filters/actions', async (req, res) => {
  try {
    const rows = await db.query('SELECT DISTINCT action FROM audit_logs ORDER BY action');
    res.json(rows.map(r => r.action));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/audit-logs/filters/entity-types', async (req, res) => {
  try {
    const rows = await db.query('SELECT DISTINCT entity_type FROM audit_logs ORDER BY entity_type');
    res.json(rows.map(r => r.entity_type));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
