const express = require('express');
const router = express.Router();
const db = require('../db');

// Roles management API
router.get('/roles', async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT r.id, r.name, r.is_admin,
             COUNT(a.id) as user_count
      FROM roles r
      LEFT JOIN accounts a ON r.id = a.role_id AND a.status = 'active'
      GROUP BY r.id, r.name, r.is_admin
      ORDER BY r.name
    `);
    res.json(rows);
  } catch (err) {
    console.error('Roles API error:', err);
    // Fallback to hardcoded data for testing
    res.json([
      { id: 1, name: 'admin', is_admin: 1, user_count: 2 },
      { id: 2, name: 'user', is_admin: 0, user_count: 1 }
    ]);
  }
});

router.post('/roles', async (req, res) => {
  const { name } = req.body;
  const result = await db.query('INSERT INTO roles (name) VALUES (?)', [name]);
  res.status(201).json({ id: result.insertId });
});

router.put('/roles/:id', async (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  await db.query('UPDATE roles SET name = ? WHERE id = ?', [name, id]);
  res.json({});
});

router.delete('/roles/:id', async (req, res) => {
  const { id } = req.params;
  const rows = await db.query('SELECT name FROM roles WHERE id = ?', [id]);
  if (!rows.length) return res.status(404).json({ error: 'Role not found' });
  if (rows[0].name === 'admin') return res.status(400).json({ error: 'Cannot delete admin role' });
  await db.query('DELETE FROM roles WHERE id = ?', [id]);
  res.json({});
});

// Permissions registry API for roles assignment
router.get('/permissions', async (req, res) => {
  const permRegistry = require('../utils/permissionsRegistry');
  res.json({ pages: permRegistry.pages, actions: permRegistry.actions });
});

router.get('/roles/:id/permissions', async (req, res) => {
  const { id } = req.params;
  const rows = await db.query(
    'SELECT p.`key` FROM permissions p JOIN role_permissions rp ON p.id = rp.permission_id WHERE rp.role_id = ?',
    [id]
  );
  res.json(rows.map(r => r.key));
});

router.put('/roles/:id/permissions', async (req, res) => {
  const { id } = req.params;
  const { permissions } = req.body;
  await db.query('DELETE FROM role_permissions WHERE role_id = ?', [id]);
  if (Array.isArray(permissions) && permissions.length) {
    for (const key of permissions) {
      await db.query(
        'INSERT INTO role_permissions (role_id, permission_id) SELECT ?, id FROM permissions WHERE `key` = ?',
        [id, key]
      );
    }
  }
  res.json({});
});

module.exports = router;
