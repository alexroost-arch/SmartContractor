const express = require('express');
const router = express.Router();
const db = require('../db');

// Notification templates CRUD
router.get('/notification_templates', async (req, res) => {
  try {
    let rows = await db.query('SELECT * FROM notification_templates ORDER BY name');
    // Ensure JSON columns are parsed as arrays
    rows = rows.map(r => ({
      ...r,
      default_channels: typeof r.default_channels === 'string' ? JSON.parse(r.default_channels) : r.default_channels || [],
      default_recipients: typeof r.default_recipients === 'string' ? JSON.parse(r.default_recipients) : r.default_recipients || []
    }));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/notification_templates', async (req, res) => {
  const { name, type, subject, body, default_channels, default_recipients } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO notification_templates (name, type, subject, body, default_channels, default_recipients) VALUES (?, ?, ?, ?, ?, ?)',
      [name, type, subject, body, JSON.stringify(default_channels), JSON.stringify(default_recipients)]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/notification_templates/:id', async (req, res) => {
  const { id } = req.params;
  const { name, type, subject, body, default_channels, default_recipients } = req.body;
  try {
    await db.query(
      'UPDATE notification_templates SET name=?, type=?, subject=?, body=?, default_channels=?, default_recipients=? WHERE id=?',
      [name, type, subject, body, JSON.stringify(default_channels), JSON.stringify(default_recipients), id]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/notification_templates/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM notification_templates WHERE id=?', [id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Notification channels CRUD
router.get('/notification_channels', async (req, res) => {
  try {
    let rows = await db.query('SELECT * FROM notification_channels ORDER BY name');
    rows = rows.map(r => ({
      ...r,
      config: typeof r.config === 'string' ? JSON.parse(r.config) : r.config
    }));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/notification_channels', async (req, res) => {
  const { name, config, is_active } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO notification_channels (name, config, is_active) VALUES (?, ?, ?)',
      [name, JSON.stringify(config), is_active ? 1 : 0]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/notification_channels/:id', async (req, res) => {
  const { id } = req.params;
  const { name, config, is_active } = req.body;
  try {
    await db.query(
      'UPDATE notification_channels SET name=?, config=?, is_active=? WHERE id=?',
      [name, JSON.stringify(config), is_active ? 1 : 0, id]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/notification_channels/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM notification_channels WHERE id=?', [id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Notification log view
router.get('/notification_logs', async (req, res) => {
  const { templateId, channel, status, dateFrom, dateTo } = req.query;
  const conditions = [];
  const params = [];
  if (templateId) { conditions.push('notification_template_id=?'); params.push(templateId); }
  if (channel) { conditions.push('channel=?'); params.push(channel); }
  if (status) { conditions.push('status=?'); params.push(status); }
  if (dateFrom) { conditions.push('sent_at>=?'); params.push(dateFrom); }
  if (dateTo) { conditions.push('sent_at<=?'); params.push(dateTo); }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  try {
    const rows = await db.query(`SELECT * FROM notification_log ${where} ORDER BY sent_at DESC LIMIT 100`, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Notification placeholders
router.get('/notification_placeholders', async (req, res) => {
  // placeholder list can be extended as needed
  res.json(['{quote_id}', '{account_name}', '{order_id}', '{customer_name}', '{activation_link}', '{password_reset_link}']);
});

module.exports = router;
