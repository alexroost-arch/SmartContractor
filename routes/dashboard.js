const express = require('express');
const router = express.Router();

const db = require('../db');

// Menus endpoint
router.get('/menus', async (req, res) => {
  const permRegistry = require('../utils/permissionsRegistry');
  let pages = permRegistry.pages;
  if (req.session.user.is_admin !== 1 && req.session.user.role !== 'admin') {
    const roleRows = await db.query('SELECT id FROM roles WHERE name = ?', [req.session.user.role]);
    if (roleRows.length) {
      const permRows = await db.query(
        'SELECT p.`key` FROM permissions p JOIN role_permissions rp ON p.id = rp.permission_id WHERE rp.role_id = ?',
        [roleRows[0].id]
      );
      const allowed = new Set(permRows.map(p => p.key));
      pages = pages.filter(p =>
        (permRegistry.actions[p.key] || []).some(a => allowed.has(a.key))
      );
    }
  }
  // exclude pages handled via static nav (Account)
  pages = pages.filter(p => p.menu !== 'Account');
  // group pages into menus
  const menus = {};
  pages.forEach(p => {
    menus[p.menu] = menus[p.menu] || [];
    menus[p.menu].push({ key: p.key, name: p.name, route: p.route });
  });
  res.json(Object.entries(menus).map(([label, items]) => ({ label, items })));
});

/**
 * Dashboard: widget types and user layout endpoints
 */
// List available widget types
router.get('/dashboard/widget-types', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const hardcodedWidgets = [
    {
      key: 'smart_menu',
      name: 'Quick Menu',
      description: 'Smart navigation menu with frequently used pages',
      defaultWidth: 1,
      defaultHeight: 2,
      dataEndpoint: '/api/dashboard/widget/smart_menu'
    }
  ];

  // Force hardcoded response for now due to database connectivity issues
  console.log('[Dashboard] Returning hardcoded widget types');
  res.json(hardcodedWidgets);
});

// Get current user's dashboard layout
router.get('/dashboard/widgets', async (req, res) => {
  const rows = await db.query(
    'SELECT widget_key AS `key`, width, order_index AS orderIndex, config FROM dashboard_user_layout WHERE user_id = ? ORDER BY order_index',
    [req.session.user.id]
  );
  res.json(rows);
});

// Update current user's dashboard layout
router.put('/dashboard/widgets', async (req, res) => {
  const userId = req.session.user.id;
  const widgets = req.body;
  if (!Array.isArray(widgets)) {
    return res.status(400).json({ message: 'Invalid payload: expected an array of widgets' });
  }
  const conn = await db.getConnection();
  try {
    await conn.query('START TRANSACTION');
    await conn.query('DELETE FROM dashboard_user_layout WHERE user_id = ?', [userId]);

    for (let i = 0; i < widgets.length; i++) {
      const w = widgets[i];
      await conn.query(
        'INSERT INTO dashboard_user_layout(user_id, widget_key, width, order_index, config) VALUES (?, ?, ?, ?, ?)',
        [userId, w.key, w.width, i, w.config ? JSON.stringify(w.config) : null]
      );
    }

    await conn.query('COMMIT');
    res.json({ success: true });
  } catch (error) {
    await conn.query('ROLLBACK');
    console.error('[Dashboard] Error updating layout:', error);
    res.status(500).json({ error: error.message });
  } finally {
    conn.release();
  }
});

// Widget data endpoint: uniform response { title, summary, data, actions }
router.get('/dashboard/widget/:key', async (req, res) => {
  const widgetKey = req.params.key;
  let title, summary;

  // Handle known widget types directly
  switch (widgetKey) {
    case 'smart_menu':
      title = 'Quick Menu';
      summary = 'Smart navigation menu with frequently used pages';
      break;
    default:
      // Try to get meta from database for other widgets
      try {
        const widgetMetaRows = await db.query(
          'SELECT name, description FROM dashboard_widget_types WHERE `key` = ?',
          [widgetKey]
        );
        if (widgetMetaRows.length === 0) {
          return res.status(404).json({ message: 'Unknown widget type' });
        }
        ({ name: title, description: summary } = widgetMetaRows[0]);
      } catch (error) {
        return res.status(404).json({ message: 'Unknown widget type' });
      }
  }

  let data;
  switch (widgetKey) {
    case 'smart_menu': {
      const permRegistry = require('../utils/permissionsRegistry');
      let pages = permRegistry.pages;
      if (req.session.user.role !== 'admin') {
        const roleRows = await db.query('SELECT id FROM roles WHERE name = ?', [req.session.user.role]);
        if (roleRows.length) {
          const permRows = await db.query(
            'SELECT p.`key` FROM permissions p JOIN role_permissions rp ON p.id = rp.permission_id WHERE rp.role_id = ?',
            [roleRows[0].id]
          );
          const allowed = new Set(permRows.map(p => p.key));
          pages = pages.filter(p =>
            (permRegistry.actions[p.key] || []).some(a => allowed.has(a.key))
          );
        }
      }
      pages = pages.filter(p => p.menu !== 'Account');
      const popRows = await db.query(
        'SELECT page_key AS pageKey, count FROM dashboard_smart_menu_popularity WHERE user_id = ?',
        [req.session.user.id]
      );
      const popMap = new Map(popRows.map(r => [r.pageKey, Number(r.count)]));
      const items = pages.map(p => ({
        key: p.key,
        menu: p.menu,
        name: p.name,
        route: p.route,
        popularity: popMap.get(p.key) || 0
      }));
      items.sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name));
      data = { items };
      break;
    }
    default:
      return res.status(400).json({ message: 'Widget not implemented' });
  }
  res.json({ title, summary, data, actions: [] });
});

router.post('/dashboard/widget/:key/popularity', async (req, res) => {
  const widgetKey = req.params.key;
  const { pageKey } = req.body;

  if (widgetKey === 'smart_menu' && pageKey) {
    await db.query(
      'INSERT INTO dashboard_smart_menu_popularity(user_id, page_key, count) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE count = count + 1',
      [req.session.user.id, pageKey]
    );
  }

  res.json({ success: true });
});

// Current user info
router.get('/me', (req, res) => {
  console.log('[Dashboard /me] User session:', req.session.user);
  if (!req.session.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  res.json(req.session.user);
});

module.exports = router;
