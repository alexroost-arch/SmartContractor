const express = require('express');
const router = express.Router();
const db = require('../db');

const PACKAGE_KEYS = ['min1', 'min2', 'base'];

function packageLabel(packages) {
  if (!packages) return null;
  const base = packages.base || packages.min2 || packages.min1;
  return base || null;
}

function trimStr(v, max) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!s) return null;
  return max ? s.slice(0, max) : s;
}

function parsePackages(body) {
  const src = body?.packages && typeof body.packages === 'object' ? body.packages : body;
  const out = {};
  for (const key of PACKAGE_KEYS) {
    const raw = src?.[key] ?? src?.[`${key}Frequency`] ?? null;
    if (raw === undefined || raw === null) continue;
    const text = String(raw).trim();
    out[key] = text || null;
  }
  return out;
}

async function upsertPackages(activityId, packages) {
  for (const key of PACKAGE_KEYS) {
    if (!(key in packages)) continue;
    const text = packages[key];
    if (text === null || text === '') {
      await db.query(
        'DELETE FROM standard_catalog_activity_packages WHERE catalog_activity_id = ? AND package_key = ?',
        [activityId, key]
      );
    } else {
      await db.query(
        `
          INSERT INTO standard_catalog_activity_packages (catalog_activity_id, package_key, frequency_text)
          VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE frequency_text = VALUES(frequency_text)
        `,
        [activityId, key, String(text).slice(0, 500)]
      );
    }
  }
}

async function loadActivityResponse(activityId) {
  const rows = await db.query(
    `
      SELECT catalog_activity_id, group_id, topic_id, description, sort_order
      FROM standard_catalog_activities
      WHERE catalog_activity_id = ?
    `,
    [activityId]
  );
  const row = rows[0];
  if (!row) return null;
  const pkgs = await db.query(
    `
      SELECT package_key, frequency_text
      FROM standard_catalog_activity_packages
      WHERE catalog_activity_id = ?
    `,
    [activityId]
  );
  const packages = {};
  for (const p of pkgs) packages[p.package_key] = p.frequency_text;
  return {
    id: row.catalog_activity_id,
    groupId: row.group_id,
    topicId: row.topic_id,
    description: row.description,
    sortOrder: row.sort_order,
    packages,
    frequencyLabel: packageLabel(packages)
  };
}

router.get('/standard-activity-catalog', async (req, res) => {
  try {
    const [groups, topics, activities, packages] = await Promise.all([
      db.query(`
        SELECT group_id, code, name, sort_order
        FROM standard_activity_groups
        ORDER BY sort_order, group_id
      `),
      db.query(`
        SELECT topic_id, group_id, code, name, sort_order
        FROM standard_activity_topics
        ORDER BY group_id, sort_order, topic_id
      `),
      db.query(`
        SELECT
          catalog_activity_id,
          group_id,
          topic_id,
          description,
          source_excel_row,
          split_index,
          sort_order
        FROM standard_catalog_activities
        ORDER BY sort_order, catalog_activity_id
      `),
      db.query(`
        SELECT catalog_activity_id, package_key, frequency_text
        FROM standard_catalog_activity_packages
      `)
    ]);

    const pkgsByAct = new Map();
    for (const row of packages) {
      if (!pkgsByAct.has(row.catalog_activity_id)) {
        pkgsByAct.set(row.catalog_activity_id, {});
      }
      pkgsByAct.get(row.catalog_activity_id)[row.package_key] = row.frequency_text;
    }

    const actsByTopic = new Map();
    const actsByGroup = new Map();
    for (const row of activities) {
      const pkgs = pkgsByAct.get(row.catalog_activity_id) || {};
      const item = {
        id: row.catalog_activity_id,
        description: row.description,
        sourceExcelRow: row.source_excel_row,
        splitIndex: row.split_index,
        packages: pkgs,
        frequencyLabel: packageLabel(pkgs)
      };
      if (row.topic_id) {
        if (!actsByTopic.has(row.topic_id)) actsByTopic.set(row.topic_id, []);
        actsByTopic.get(row.topic_id).push(item);
      } else if (row.group_id) {
        if (!actsByGroup.has(row.group_id)) actsByGroup.set(row.group_id, []);
        actsByGroup.get(row.group_id).push(item);
      }
    }

    const topicsByGroup = new Map();
    for (const row of topics) {
      if (!topicsByGroup.has(row.group_id)) topicsByGroup.set(row.group_id, []);
      topicsByGroup.get(row.group_id).push({
        id: row.topic_id,
        code: row.code,
        name: row.name,
        activities: actsByTopic.get(row.topic_id) || []
      });
    }

    const tree = groups.map((g) => ({
      id: g.group_id,
      code: g.code,
      name: g.name,
      topics: topicsByGroup.get(g.group_id) || [],
      activities: actsByGroup.get(g.group_id) || []
    }));

    let topicCount = 0;
    let activityCount = 0;
    for (const g of tree) {
      topicCount += g.topics.length;
      activityCount += g.activities.length;
      for (const t of g.topics) activityCount += t.activities.length;
    }

    res.json({
      title: 'Standardtegevused',
      hierarchy: 'group → topic → activity',
      counts: {
        groups: tree.length,
        topics: topicCount,
        activities: activityCount
      },
      groups: tree
    });
  } catch (err) {
    console.error('standard-activity-catalog list failed:', err);
    res.status(500).json({ error: 'Standardtegevuste laadimine ebaõnnestus' });
  }
});

router.post('/standard-activity-catalog/groups', async (req, res) => {
  try {
    const name = trimStr(req.body?.name, 255);
    const code = trimStr(req.body?.code, 50);
    if (!name) {
      return res.status(400).json({ error: 'Grupi nimi on kohustuslik' });
    }

    const sortRows = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort FROM standard_activity_groups'
    );
    const sortOrder = sortRows[0]?.next_sort || 1;

    const result = await db.query(
      `INSERT INTO standard_activity_groups (code, name, sort_order) VALUES (?, ?, ?)`,
      [code, name, sortOrder]
    );

    res.status(201).json({
      id: result.insertId,
      code,
      name,
      sortOrder,
      topics: [],
      activities: []
    });
  } catch (err) {
    console.error('standard-activity-catalog create group failed:', err);
    res.status(500).json({ error: 'Grupi lisamine ebaõnnestus' });
  }
});

router.post('/standard-activity-catalog/topics', async (req, res) => {
  try {
    const groupId = Number(req.body?.groupId ?? req.body?.group_id);
    const name = trimStr(req.body?.name, 255);
    const code = trimStr(req.body?.code, 50);
    if (!Number.isFinite(groupId) || groupId <= 0) {
      return res.status(400).json({ error: 'groupId on kohustuslik' });
    }
    if (!name) {
      return res.status(400).json({ error: 'Teema nimi on kohustuslik' });
    }

    const groups = await db.query(
      'SELECT group_id FROM standard_activity_groups WHERE group_id = ?',
      [groupId]
    );
    if (!groups.length) {
      return res.status(404).json({ error: 'Gruppi ei leitud' });
    }

    const sortRows = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort FROM standard_activity_topics WHERE group_id = ?',
      [groupId]
    );
    const sortOrder = sortRows[0]?.next_sort || 1;

    const result = await db.query(
      `INSERT INTO standard_activity_topics (group_id, code, name, sort_order) VALUES (?, ?, ?, ?)`,
      [groupId, code, name, sortOrder]
    );

    res.status(201).json({
      id: result.insertId,
      groupId,
      code,
      name,
      sortOrder,
      activities: []
    });
  } catch (err) {
    console.error('standard-activity-catalog create topic failed:', err);
    res.status(500).json({ error: 'Teema lisamine ebaõnnestus' });
  }
});

router.post('/standard-activity-catalog/activities', async (req, res) => {
  try {
    const topicId = Number(req.body?.topicId ?? req.body?.topic_id);
    const description = trimStr(req.body?.description);
    if (!Number.isFinite(topicId) || topicId <= 0) {
      return res.status(400).json({ error: 'topicId on kohustuslik' });
    }
    if (!description) {
      return res.status(400).json({ error: 'Tegevuse kirjeldus on kohustuslik' });
    }

    const topics = await db.query(
      'SELECT topic_id FROM standard_activity_topics WHERE topic_id = ?',
      [topicId]
    );
    if (!topics.length) {
      return res.status(404).json({ error: 'Teemat ei leitud' });
    }

    const sortRows = await db.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort FROM standard_catalog_activities WHERE topic_id = ?',
      [topicId]
    );
    const sortOrder = sortRows[0]?.next_sort || 1;

    const result = await db.query(
      `
        INSERT INTO standard_catalog_activities
          (group_id, topic_id, description, source_excel_row, split_index, sort_order)
        VALUES (NULL, ?, ?, NULL, NULL, ?)
      `,
      [topicId, description, sortOrder]
    );

    const packages = parsePackages(req.body);
    await upsertPackages(result.insertId, packages);

    const activity = await loadActivityResponse(result.insertId);
    res.status(201).json(activity);
  } catch (err) {
    console.error('standard-activity-catalog create activity failed:', err);
    res.status(500).json({ error: 'Tegevuse lisamine ebaõnnestus' });
  }
});

router.patch('/standard-activity-catalog/activities/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Vigane tegevuse ID' });
    }

    const existing = await db.query(
      'SELECT catalog_activity_id FROM standard_catalog_activities WHERE catalog_activity_id = ?',
      [id]
    );
    if (!existing.length) {
      return res.status(404).json({ error: 'Tegevust ei leitud' });
    }

    const hasDescription = Object.prototype.hasOwnProperty.call(req.body || {}, 'description');
    if (hasDescription) {
      const description = trimStr(req.body.description);
      if (!description) {
        return res.status(400).json({ error: 'Tegevuse kirjeldus ei tohi olla tühi' });
      }
      await db.query(
        'UPDATE standard_catalog_activities SET description = ? WHERE catalog_activity_id = ?',
        [description, id]
      );
    }

    const packages = parsePackages(req.body);
    if (Object.keys(packages).length) {
      await upsertPackages(id, packages);
    }

    if (!hasDescription && !Object.keys(packages).length) {
      return res.status(400).json({ error: 'Muudetavaid välju ei esitatud' });
    }

    const activity = await loadActivityResponse(id);
    res.json(activity);
  } catch (err) {
    console.error('standard-activity-catalog update activity failed:', err);
    res.status(500).json({ error: 'Tegevuse muutmine ebaõnnestus' });
  }
});

module.exports = router;
