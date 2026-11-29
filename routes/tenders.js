const express = require('express');
const router = express.Router();
const db = require('../db');

function mapTender(row) {
  return {
    id: row.tender_id,
    propertyName: row.property_name,
    title: row.title,
    status: row.status,
    notes: row.notes || null,
    createdBy: row.created_by || null,
    itemCount: Number(row.item_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

router.get('/tenders', async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : null;
    const params = [];
    let where = '';
    if (status && ['draft', 'active', 'closed'].includes(status)) {
      where = 'WHERE t.status = ?';
      params.push(status);
    }

    const rows = await db.query(
      `
      SELECT
        t.*,
        (SELECT COUNT(*) FROM tender_items ti WHERE ti.tender_id = t.tender_id) AS item_count
      FROM tenders t
      ${where}
      ORDER BY t.updated_at DESC, t.tender_id DESC
      `,
      params
    );

    const items = rows.map(mapTender);
    res.json({
      items,
      total: items.length,
      counts: {
        drafts: items.filter((i) => i.status === 'draft').length,
        active: items.filter((i) => i.status === 'active').length,
        closed: items.filter((i) => i.status === 'closed').length
      }
    });
  } catch (error) {
    console.error('[Tenders API] list error:', error);
    res.status(500).json({ message: 'Failed to load tenders' });
  }
});

router.get('/tenders/:id', async (req, res) => {
  try {
    const tenderId = Number(req.params.id);
    if (!Number.isFinite(tenderId)) {
      return res.status(400).json({ message: 'Invalid tender id' });
    }

    const rows = await db.query(
      `
      SELECT
        t.*,
        (SELECT COUNT(*) FROM tender_items ti WHERE ti.tender_id = t.tender_id) AS item_count
      FROM tenders t
      WHERE t.tender_id = ?
      LIMIT 1
      `,
      [tenderId]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const itemRows = await db.query(
      `
      SELECT
        ti.tender_item_id,
        ti.maintenance_frequency_id,
        ti.system_id,
        ti.type_id,
        ti.subtype_id,
        s.evs_code,
        s.category AS system_category,
        dt.device_type,
        ds.subtype_name,
        ma.activity_description,
        f.frequency_name
      FROM tender_items ti
      JOIN maintenance_frequency mf ON mf.id = ti.maintenance_frequency_id
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      JOIN maintenance_activities ma ON ma.activity_id = mf.activity_id
      JOIN frequency f ON f.frequency_id = mf.frequency_id
      LEFT JOIN device_subtypes ds ON ds.subtype_id = COALESCE(ti.subtype_id, mf.subtype_id)
      WHERE ti.tender_id = ?
      ORDER BY CAST(s.evs_code AS UNSIGNED), s.evs_code, dt.device_type, ti.tender_item_id
      `,
      [tenderId]
    );

    res.json({
      ...mapTender(rows[0]),
      items: itemRows.map((row) => ({
        id: row.tender_item_id,
        maintenanceFrequencyId: row.maintenance_frequency_id,
        systemId: row.system_id,
        typeId: row.type_id,
        subtypeId: row.subtype_id,
        evsCode: row.evs_code,
        systemCategory: row.system_category,
        subtypeName: row.subtype_name || null,
        deviceType: row.device_type,
        activityDescription: row.activity_description,
        frequencyName: row.frequency_name
      }))
    });
  } catch (error) {
    console.error('[Tenders API] detail error:', error);
    res.status(500).json({ message: 'Failed to load tender' });
  }
});

router.post('/tenders', async (req, res) => {
  try {
    const propertyName = String(req.body?.propertyName || '').trim();
    const titleInput = String(req.body?.title || '').trim();
    const maintenanceFrequencyIds = Array.isArray(req.body?.maintenanceFrequencyIds)
      ? [...new Set(req.body.maintenanceFrequencyIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))]
      : [];

    if (!propertyName) {
      return res.status(400).json({ message: 'propertyName is required' });
    }
    if (!maintenanceFrequencyIds.length) {
      return res.status(400).json({ message: 'Select at least one activity' });
    }

    const propertyRows = await db.query(
      'SELECT property_name FROM Property WHERE property_name = ? LIMIT 1',
      [propertyName]
    );
    if (!propertyRows.length) {
      return res.status(404).json({ message: 'Property not found' });
    }

    const placeholders = maintenanceFrequencyIds.map(() => '?').join(',');
    const activityRows = await db.query(
      `
      SELECT
        mf.id AS maintenance_frequency_id,
        s.system_id,
        s.property_name,
        dt.type_id,
        mf.subtype_id
      FROM maintenance_frequency mf
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      WHERE mf.id IN (${placeholders})
      `,
      maintenanceFrequencyIds
    );

    if (activityRows.length !== maintenanceFrequencyIds.length) {
      return res.status(400).json({ message: 'Some selected activities were not found' });
    }

    const wrongProperty = activityRows.find((row) => row.property_name !== propertyName);
    if (wrongProperty) {
      return res.status(400).json({ message: 'All activities must belong to the selected property' });
    }

    const createdBy = req.session?.user?.id || null;
    const title = titleInput || `Hange – ${propertyName} – ${new Date().toLocaleDateString('et-EE')}`;

    const insertResult = await db.query(
      `
      INSERT INTO tenders (property_name, title, status, created_by)
      VALUES (?, ?, 'draft', ?)
      `,
      [propertyName, title, createdBy]
    );

    const tenderId = Number(insertResult.insertId);
    for (const row of activityRows) {
      await db.query(
        `
        INSERT INTO tender_items (
          tender_id, maintenance_frequency_id, system_id, type_id, subtype_id
        ) VALUES (?, ?, ?, ?, ?)
        `,
        [
          tenderId,
          row.maintenance_frequency_id,
          row.system_id,
          row.type_id,
          row.subtype_id || null
        ]
      );
    }

    const created = await db.query(
      `
      SELECT
        t.*,
        (SELECT COUNT(*) FROM tender_items ti WHERE ti.tender_id = t.tender_id) AS item_count
      FROM tenders t
      WHERE t.tender_id = ?
      LIMIT 1
      `,
      [tenderId]
    );

    res.status(201).json(mapTender(created[0]));
  } catch (error) {
    console.error('[Tenders API] create error:', error);
    res.status(500).json({ message: 'Failed to create tender' });
  }
});

router.delete('/tenders/:id', async (req, res) => {
  try {
    const tenderId = Number(req.params.id);
    if (!Number.isFinite(tenderId)) {
      return res.status(400).json({ message: 'Invalid tender id' });
    }

    const rows = await db.query(
      'SELECT tender_id, status FROM tenders WHERE tender_id = ? LIMIT 1',
      [tenderId]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Tender not found' });
    }
    if (rows[0].status !== 'draft') {
      return res.status(400).json({ message: 'Only draft tenders can be deleted' });
    }

    await db.query('DELETE FROM tenders WHERE tender_id = ?', [tenderId]);
    res.json({ success: true, id: tenderId });
  } catch (error) {
    console.error('[Tenders API] delete error:', error);
    res.status(500).json({ message: 'Failed to delete tender' });
  }
});

module.exports = router;
