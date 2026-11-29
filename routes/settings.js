const express = require('express');
const router = express.Router();
const db = require('../db');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const contentDisposition = require('content-disposition');

// Ensure Buffer type handling for JSON columns
const { Buffer } = require('buffer');

// Simple in-memory cache for settings
const settingsCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const getCacheKey = (params) => {
  return JSON.stringify(params);
};

const getCachedSettings = (cacheKey) => {
  const cached = settingsCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
};

const setCachedSettings = (cacheKey, data) => {
  settingsCache.set(cacheKey, {
    data,
    timestamp: Date.now()
  });
};

const clearSettingsCache = () => {
  settingsCache.clear();
};

// Admin Settings CRUD API
router.get('/settings', async (req, res) => {
  const { key, scope, user_id, page = 1, limit = 50, include_value = 'false' } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;
  const includeValue = include_value === 'true';

  // Check cache first (only for list without values)
  if (!includeValue) {
    const cacheKey = getCacheKey({ key, scope, user_id, page: pageNum, limit: limitNum });
    const cached = getCachedSettings(cacheKey);
    if (cached) {
      return res.json(cached);
    }
  }

  // Build base query
  let baseSql = 'SELECT id, `key`, scope, user_id, value_type, description';
  if (includeValue) {
    baseSql += ', value, value_filename, value_mimetype';
  }
  baseSql += ' FROM settings';

  // Build count query for pagination
  let countSql = 'SELECT COUNT(*) as total FROM settings';

  const conds = [];
  const params = [];
  if (key) { conds.push('`key` LIKE ?'); params.push(`%${key}%`); }
  if (scope) { conds.push('scope = ?'); params.push(scope); }
  // Admin interface can see all settings including user-specific ones
  if (user_id !== undefined) {
    if (String(user_id).toLowerCase() === 'null') conds.push('user_id IS NULL');
    else { conds.push('user_id = ?'); params.push(user_id); }
  }

  const whereClause = conds.length ? ' WHERE ' + conds.join(' AND ') : '';

  // Get total count - using parameterized query
  const countResult = await db.query(countSql + whereClause, params);
  const total = countResult[0].total;

  // Get paginated results
  let sql = baseSql + whereClause + ' ORDER BY `key`, scope, user_id LIMIT ? OFFSET ?';
  const queryParams = [...params, limitNum, offset];
  const rows = await db.query(sql, queryParams);

  const out = rows.map(r => {
    const obj = {
      id: r.id,
      key: r.key,
      scope: r.scope,
      user_id: r.user_id,
      value_type: r.value_type,
      description: r.description
    };

    if (includeValue) {
      if (r.value_type === 'file') {
        obj.value_filename = r.value_filename;
        obj.value_mimetype = r.value_mimetype;
        obj.download_url = `/settings/${r.id}/download`;
      } else {
        const text = Buffer.isBuffer(r.value) ? r.value.toString('utf-8') : String(r.value);
        if (r.value_type === 'json') {
          try { obj.value = JSON.stringify(JSON.parse(text), null, 2); } catch { obj.value = text; }
        } else {
          obj.value = text;
        }
      }
    }
    return obj;
  });

  const result = {
    data: out,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum)
    }
  };

  // Cache the result (only for list without values)
  if (!includeValue) {
    const cacheKey = getCacheKey({ key, scope, user_id, page: pageNum, limit: limitNum });
    setCachedSettings(cacheKey, result);
  }

  return res.json(result);
});

// Get setting value by ID (for lazy loading)
router.get('/settings/:id/value', async (req, res) => {
  const { id } = req.params;
  try {
    const rows = await db.query(
      'SELECT value, value_type, value_filename, value_mimetype FROM settings WHERE id = ?',
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Setting not found' });
    }
    const r = rows[0];
    const obj = {};
    if (r.value_type === 'file') {
      obj.value_filename = r.value_filename;
      obj.value_mimetype = r.value_mimetype;
      obj.download_url = `/settings/${id}/download`;
    } else {
      const text = Buffer.isBuffer(r.value) ? r.value.toString('utf-8') : String(r.value);
      if (r.value_type === 'json') {
        try { obj.value = JSON.stringify(JSON.parse(text), null, 2); } catch { obj.value = text; }
      } else {
        obj.value = text;
      }
    }
    return res.json(obj);
  } catch (err) {
    console.error('Error fetching setting value:', err);
    res.status(500).json({ error: err.message });
  }
});

// User Settings API (effective settings for current user)
router.get('/settings/my', async (req, res) => {
  const uid = req.session.user.id;
  const rows = await db.query(
    'SELECT id, `key`, scope, user_id, value, value_type, value_filename, value_mimetype, description FROM settings'
      + ' WHERE (scope = ? AND (user_id = ? OR user_id IS NULL)) OR scope = ?',
    ['USER', uid, 'SYSTEM']
  );
  const map = {};
  for (const r of rows) {
    if (!map[r.key] ||
        (r.scope === 'USER' && r.user_id === uid) ||
        (r.scope === 'USER' && map[r.key].scope === 'SYSTEM')) {
      map[r.key] = r;
    }
  }
  const out = Object.values(map).map(r => {
    const obj = { key: r.key, value_type: r.value_type, description: r.description };
    if (r.value_type === 'file') {
      obj.value_filename = r.value_filename;
      obj.value_mimetype = r.value_mimetype;
      obj.download_url = `/settings/${r.id}/download`;
    } else {
      const text = Buffer.isBuffer(r.value) ? r.value.toString('utf-8') : String(r.value);
      if (r.value_type === 'json') {
        try { obj.value = JSON.stringify(JSON.parse(text), null, 2); } catch { obj.value = text; }
      } else {
        obj.value = text;
      }
    }
    if (r.scope === 'USER' && r.user_id === uid) obj.source = 'user';
    else if (r.scope === 'USER' && r.user_id === null) obj.source = 'default';
    else obj.source = 'system';
    return obj;
  });
  return res.json(out);
})

router.get('/settings/my/:key', async (req, res) => {
  const uid = req.session.user.id;
  const key = req.params.key;
  const rows = await db.query(
    'SELECT id, `key`, scope, user_id, value, value_type, value_filename, value_mimetype, description FROM settings'
      + ' WHERE `key` = ? AND ((scope = ? AND user_id = ?) OR (scope = ? AND user_id IS NULL) OR scope = ?)',
    [key, 'USER', uid, 'USER', 'SYSTEM']
  );
  if (!rows.length) return res.status(404).json({ message: 'Setting not found' });
  let r = rows.find(rw => rw.scope === 'USER' && rw.user_id === uid)
        || rows.find(rw => rw.scope === 'USER' && rw.user_id === null)
        || rows.find(rw => rw.scope === 'SYSTEM');
  const obj = { key: r.key, value_type: r.value_type, description: r.description };
  if (r.value_type === 'file') {
    obj.value_filename = r.value_filename;
    obj.value_mimetype = r.value_mimetype;
    obj.download_url = `/settings/${r.id}/download`;
  } else {
    const text = Buffer.isBuffer(r.value) ? r.value.toString('utf-8') : String(r.value);
    if (r.value_type === 'json') {
      try { obj.value = JSON.stringify(JSON.parse(text), null, 2); } catch { obj.value = text; }
    } else {
      obj.value = text;
    }
  }
  obj.source = (r.scope === 'USER' && r.user_id === uid) ? 'user'
               : (r.scope === 'USER' && r.user_id === null) ? 'default'
               : 'system';
  return res.json(obj);
});

router.post('/settings/my/:key', async (req, res) => {
  const uid = req.session.user.id;
  const key = req.params.key;
  const { value, value_type, description } = req.body;
  let val = value;
  if (value_type === 'json') {
    try { JSON.parse(val); } catch (e) { return res.status(400).json({ message: 'Invalid JSON' }); }
  }
  await db.query(
    'INSERT INTO settings (`key`, scope, user_id, value, value_type, description)'
    + ' VALUES (?, ?, ?, ?, ?, ?)'
    + ' ON DUPLICATE KEY UPDATE value = VALUES(value), value_type = VALUES(value_type), description = VALUES(description)',
    [key, 'USER', uid, val, value_type, description || null]
  );
  clearSettingsCache(); // Clear cache when settings are modified
  return res.json({});
});

router.delete('/settings/my/:key', async (req, res) => {
  const uid = req.session.user.id;
  await db.query('DELETE FROM settings WHERE `key` = ? AND scope = ? AND user_id = ?', [req.params.key, 'USER', uid]);
  clearSettingsCache(); // Clear cache when settings are modified
  return res.json({});
});

router.get('/settings/:id', async (req, res) => {
  const rows = await db.query(
    'SELECT id, `key`, scope, user_id, value, value_type, value_filename, value_mimetype, description FROM settings WHERE id = ?',
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ message: 'Setting not found' });
  const r = rows[0];
  const obj = { id: r.id, key: r.key, scope: r.scope, user_id: r.user_id, value_type: r.value_type, description: r.description };
  if (r.value_type === 'file') {
    obj.value_filename = r.value_filename;
    obj.value_mimetype = r.value_mimetype;
    obj.download_url = `/settings/${r.id}/download`;
  } else {
    const text = Buffer.isBuffer(r.value) ? r.value.toString('utf-8') : String(r.value);
    if (r.value_type === 'json') {
      try {
        const parsed = JSON.parse(text);
        obj.value = JSON.stringify(parsed, null, 2);
      } catch {
        obj.value = text;
      }
    } else {
      obj.value = text;
    }
  }
  res.json(obj);
});

router.get('/settings/:id/download', async (req, res) => {
  const rows = await db.query(
    'SELECT value, value_filename, value_mimetype FROM settings WHERE id = ? AND value_type = ?',
    [req.params.id, 'file']
  );
  if (!rows.length) return res.status(404).send('File not found');
  const { value, value_filename, value_mimetype } = rows[0];
  const buf = Buffer.isBuffer(value) ? value : Buffer.from(value);
  res.setHeader('Content-Type', value_mimetype || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    contentDisposition(value_filename || 'file')
  );
  res.send(buf);
});

router.post('/settings', upload.single('value'), async (req, res) => {
  const { key, scope, value_type, description } = req.body;
  let userId = null;
  if (scope !== 'SYSTEM') userId = null; // USER scope always uses null for default settings
  let sql, params;
  if (value_type === 'file') {
    if (!req.file) return res.status(400).json({ message: 'File is required' });
    sql = 'INSERT INTO settings (`key`, scope, user_id, value, value_type, value_filename, value_mimetype, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    params = [key, scope, userId, req.file.buffer, 'file', req.file.originalname, req.file.mimetype, description || null];
  } else {
    let val = req.body.value || '';
    if (value_type === 'json') {
      try { JSON.parse(val); } catch (e) { return res.status(400).json({ message: 'Invalid JSON' }); }
    }
    sql = 'INSERT INTO settings (`key`, scope, user_id, value, value_type, description) VALUES (?, ?, ?, ?, ?, ?)';
    params = [key, scope, userId, val, value_type, description || null];
  }
  const result = await db.query(sql, params);
  clearSettingsCache(); // Clear cache when settings are modified
  res.status(201).json({ id: result.insertId });
});

router.put('/settings/:id', upload.single('value'), async (req, res) => {
  const { key, scope, value_type, description } = req.body;
  let userId = null;
  if (scope !== 'SYSTEM') userId = null; // USER scope always uses null for default settings
  let sql, params;
  if (value_type === 'file') {
    if (!req.file) return res.status(400).json({ message: 'File is required' });
    sql = 'UPDATE settings SET `key` = ?, scope = ?, user_id = ?, value = ?, value_type = ?, value_filename = ?, value_mimetype = ?, description = ? WHERE id = ?';
    params = [key, scope, userId, req.file.buffer, 'file', req.file.originalname, req.file.mimetype, description || null, req.params.id];
  } else {
    let val = req.body.value || '';
    if (value_type === 'json') {
      try { JSON.parse(val); } catch (e) { return res.status(400).json({ message: 'Invalid JSON' }); }
    }
    sql = 'UPDATE settings SET `key` = ?, scope = ?, user_id = ?, value = ?, value_type = ?, value_filename = NULL, value_mimetype = NULL, description = ? WHERE id = ?';
    params = [key, scope, userId, val, value_type, description || null, req.params.id];
  }
  await db.query(sql, params);
  clearSettingsCache(); // Clear cache when settings are modified
  res.json({});
});

router.delete('/settings/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query('DELETE FROM settings WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Setting not found' });
    }
    clearSettingsCache(); // Clear cache when settings are modified
    res.json({});
  } catch (err) {
    console.error('[settings-delete] error', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
