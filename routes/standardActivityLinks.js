const express = require('express');
const router = express.Router();
const db = require('../db');

const TARGET_FIELDS = [
  'standard_device_id',
  'standard_subsystem_id',
  'standard_system_id',
  'property_name',
  'land_id',
  'building_id'
];

function pickTarget(body) {
  const present = TARGET_FIELDS.filter((key) => {
    const v = body[key] ?? body[toCamel(key)];
    return v !== undefined && v !== null && v !== '';
  });
  if (present.length !== 1) {
    return {
      error: `Täpselt üks sihtmärk nõutud (${TARGET_FIELDS.join(', ')}). Saadud: ${present.join(', ') || 'mitte ühtegi'}`
    };
  }
  const key = present[0];
  const raw = body[key] ?? body[toCamel(key)];
  const value = key === 'property_name' ? String(raw) : Number(raw);
  if (key !== 'property_name' && !Number.isFinite(value)) {
    return { error: `Vigane väärtus: ${key}` };
  }
  return { key, value };
}

function toCamel(snake) {
  return snake.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function mapLink(row) {
  let targetType = null;
  let targetId = null;
  if (row.standard_device_id) {
    targetType = 'device';
    targetId = row.standard_device_id;
  } else if (row.standard_subsystem_id) {
    targetType = 'subsystem';
    targetId = row.standard_subsystem_id;
  } else if (row.standard_system_id) {
    targetType = 'system';
    targetId = row.standard_system_id;
  } else if (row.property_name) {
    targetType = 'property';
    targetId = row.property_name;
  } else if (row.land_id) {
    targetType = 'land';
    targetId = row.land_id;
  } else if (row.building_id) {
    targetType = row.building_asset_type === 'structure' ? 'structure' : 'building';
    targetId = row.building_id;
  }

  return {
    id: row.link_id,
    catalogActivityId: row.catalog_activity_id,
    activityDescription: row.activity_description || null,
    targetType,
    targetId,
    targetLabel: row.target_label || null,
    systemEvs: row.system_evs || null,
    systemName: row.system_name || null,
    notes: row.notes || null,
    standardSystemId: row.standard_system_id,
    standardSubsystemId: row.standard_subsystem_id,
    standardDeviceId: row.standard_device_id,
    propertyName: row.property_name,
    landId: row.land_id,
    buildingId: row.building_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

router.get('/standard-activity-links', async (req, res) => {
  try {
    const activityId = req.query.catalogActivityId
      ? Number(req.query.catalogActivityId)
      : null;
    const scope = String(req.query.scope || '').toLowerCase();
    const params = [];
    const where = [];

    if (Number.isFinite(activityId)) {
      where.push('l.catalog_activity_id = ?');
      params.push(activityId);
    }
    if (scope === 'standard') {
      where.push(`(
        l.standard_device_id IS NOT NULL
        OR l.standard_subsystem_id IS NOT NULL
        OR l.standard_system_id IS NOT NULL
      )`);
      where.push('l.property_name IS NULL');
      where.push('l.land_id IS NULL');
      where.push('l.building_id IS NULL');
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await db.query(
      `
      SELECT
        l.*,
        a.description AS activity_description,
        b.asset_type AS building_asset_type,
        COALESCE(sys_direct.evs_code, sys_via_sub.evs_code, sys_via_dev.evs_code) AS system_evs,
        COALESCE(sys_direct.name, sys_via_sub.name, sys_via_dev.name) AS system_name,
        COALESCE(
          d.name,
          ss.name,
          sys_direct.name,
          l.property_name,
          CONCAT('Land #', l.land_id),
          b.building_name,
          CONCAT('Building #', l.building_id)
        ) AS target_label
      FROM standard_activity_links l
      JOIN standard_catalog_activities a ON a.catalog_activity_id = l.catalog_activity_id
      LEFT JOIN standard_devices d ON d.standard_device_id = l.standard_device_id
      LEFT JOIN standard_subsystems ss ON ss.standard_subsystem_id = COALESCE(l.standard_subsystem_id, d.standard_subsystem_id)
      LEFT JOIN standard_systems sys_direct ON sys_direct.standard_system_id = l.standard_system_id
      LEFT JOIN standard_systems sys_via_sub ON sys_via_sub.standard_system_id = ss.standard_system_id
      LEFT JOIN standard_subsystems ss_dev ON ss_dev.standard_subsystem_id = d.standard_subsystem_id
      LEFT JOIN standard_systems sys_via_dev ON sys_via_dev.standard_system_id = ss_dev.standard_system_id
      LEFT JOIN Building b ON b.building_id = l.building_id
      ${whereSql}
      ORDER BY CAST(COALESCE(sys_direct.evs_code, sys_via_sub.evs_code, sys_via_dev.evs_code) AS UNSIGNED),
               l.link_id
      `,
      params
    );

    res.json({
      items: rows.map(mapLink),
      total: rows.length,
      scope: scope || 'all',
      targetTypes: scope === 'standard'
        ? ['device', 'subsystem', 'system']
        : ['device', 'subsystem', 'system', 'property', 'land', 'building', 'structure']
    });
  } catch (err) {
    console.error('standard-activity-links list failed:', err);
    res.status(500).json({ error: 'Seoste laadimine ebaõnnestus' });
  }
});

router.post('/standard-activity-links', async (req, res) => {
  try {
    const catalogActivityId = Number(
      req.body.catalogActivityId ?? req.body.catalog_activity_id
    );
    if (!Number.isFinite(catalogActivityId)) {
      return res.status(400).json({ error: 'catalogActivityId on kohustuslik' });
    }

    const target = pickTarget(req.body);
    if (target.error) {
      return res.status(400).json({ error: target.error });
    }

    const notes = req.body.notes ? String(req.body.notes).slice(0, 500) : null;
    const columns = {
      catalog_activity_id: catalogActivityId,
      standard_system_id: null,
      standard_subsystem_id: null,
      standard_device_id: null,
      property_name: null,
      land_id: null,
      building_id: null,
      notes
    };
    columns[target.key] = target.value;

    const result = await db.query(
      `
      INSERT INTO standard_activity_links (
        catalog_activity_id,
        standard_system_id,
        standard_subsystem_id,
        standard_device_id,
        property_name,
        land_id,
        building_id,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        columns.catalog_activity_id,
        columns.standard_system_id,
        columns.standard_subsystem_id,
        columns.standard_device_id,
        columns.property_name,
        columns.land_id,
        columns.building_id,
        columns.notes
      ]
    );

    const rows = await db.query(
      `
      SELECT
        l.*,
        a.description AS activity_description,
        b.asset_type AS building_asset_type,
        COALESCE(
          d.name,
          ss.name,
          sys.name,
          l.property_name,
          CONCAT('Land #', l.land_id),
          b.building_name,
          CONCAT('Building #', l.building_id)
        ) AS target_label
      FROM standard_activity_links l
      JOIN standard_catalog_activities a ON a.catalog_activity_id = l.catalog_activity_id
      LEFT JOIN standard_devices d ON d.standard_device_id = l.standard_device_id
      LEFT JOIN standard_subsystems ss ON ss.standard_subsystem_id = l.standard_subsystem_id
      LEFT JOIN standard_systems sys ON sys.standard_system_id = l.standard_system_id
      LEFT JOIN Building b ON b.building_id = l.building_id
      WHERE l.link_id = ?
      LIMIT 1
      `,
      [Number(result.insertId)]
    );

    res.status(201).json(mapLink(rows[0]));
  } catch (err) {
    console.error('standard-activity-links create failed:', err);
    if (err && (err.errno === 1452 || err.code === 'ER_NO_REFERENCED_ROW_2')) {
      return res.status(400).json({ error: 'Viidatud tegevus või sihtmärk ei leitud' });
    }
    res.status(500).json({ error: 'Seose loomine ebaõnnestus' });
  }
});

router.delete('/standard-activity-links/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: 'Vigane link id' });
    }
    const result = await db.query(
      'DELETE FROM standard_activity_links WHERE link_id = ?',
      [id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: 'Seost ei leitud' });
    }
    res.json({ ok: true, id });
  } catch (err) {
    console.error('standard-activity-links delete failed:', err);
    res.status(500).json({ error: 'Seose kustutamine ebaõnnestus' });
  }
});

module.exports = router;
