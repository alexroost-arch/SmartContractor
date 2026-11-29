const express = require('express');
const router = express.Router();
const db = require('../db');

function mapContractSummary(row) {
  return {
    id: row.contract_id,
    contractNumber: row.contract_number,
    status: row.status,
    signingDate: row.signing_date,
    startDate: row.start_date,
    endDate: row.end_date,
    termsAndConditions: row.terms_and_conditions,
    buyer: {
      id: row.service_buyer_id,
      name: row.buyer_name
    },
    provider: {
      id: row.service_provider_id,
      name: row.provider_name
    },
    serviceCount: Number(row.service_count || 0),
    totalCost: row.total_cost != null ? Number(row.total_cost) : null,
    properties: row.properties
      ? row.properties.split(',').map((item) => item.trim()).filter(Boolean)
      : []
  };
}

const contractSelectSql = `
  SELECT
    c.contract_id,
    c.contract_number,
    c.service_buyer_id,
    c.service_provider_id,
    c.signing_date,
    c.start_date,
    c.end_date,
    c.status,
    c.total_cost,
    c.terms_and_conditions,
    buyer.name AS buyer_name,
    provider.name AS provider_name,
    (
      SELECT COUNT(*)
      FROM Contract_Service cs
      WHERE cs.contract_id = c.contract_id
    ) AS service_count,
    (
      SELECT GROUP_CONCAT(DISTINCT s.property_name ORDER BY s.property_name SEPARATOR ',')
      FROM Contract_Service cs
      JOIN maintenance_frequency mf ON mf.id = cs.maintenance_frequency_id
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      WHERE cs.contract_id = c.contract_id
    ) AS properties
  FROM contracts c
  JOIN Persons buyer ON buyer.person_id = c.service_buyer_id
  JOIN Persons provider ON provider.person_id = c.service_provider_id
`;

router.get('/contracts', async (req, res) => {
  try {
    const rows = await db.query(`${contractSelectSql} ORDER BY c.start_date DESC, c.contract_number`);
    res.json({
      items: rows.map(mapContractSummary),
      total: rows.length
    });
  } catch (error) {
    console.error('[Contracts API] list error:', error);
    res.status(500).json({ message: 'Failed to load contracts' });
  }
});

router.get('/contracts/:contractId', async (req, res) => {
  try {
    const { contractId } = req.params;
    const rows = await db.query(`${contractSelectSql} WHERE c.contract_id = ? LIMIT 1`, [contractId]);

    if (!rows.length) {
      return res.status(404).json({ message: 'Contract not found' });
    }

    const services = await db.query(`
      SELECT
        cs.contract_service_id,
        cs.start_date,
        cs.end_date,
        cs.building_systems_id,
        cs.land_systems_id,
        cs.service_cost,
        mf.id AS maintenance_frequency_id,
        s.evs_code,
        s.category,
        dt.device_type,
        f.frequency_name,
        ma.activity_description,
        b.building_name,
        ds.subtype_name
      FROM Contract_Service cs
      JOIN maintenance_frequency mf ON mf.id = cs.maintenance_frequency_id
      JOIN maintenance_activities ma ON ma.activity_id = mf.activity_id
      JOIN frequency f ON f.frequency_id = mf.frequency_id
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      LEFT JOIN device_subtypes ds ON ds.subtype_id = mf.subtype_id
      LEFT JOIN building_systems bs ON bs.building_systems_id = cs.building_systems_id
      LEFT JOIN Building b ON b.building_id = bs.building_id
      WHERE cs.contract_id = ?
      ORDER BY s.evs_code, dt.device_type, cs.contract_service_id
    `, [contractId]);

    const groupsMap = new Map();
    for (const row of services) {
      const key = row.evs_code;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          evsCode: row.evs_code,
          category: row.category,
          services: []
        });
      }
      groupsMap.get(key).services.push({
        id: row.contract_service_id,
        maintenanceFrequencyId: row.maintenance_frequency_id,
        deviceType: row.device_type,
        subtype: row.subtype_name,
        buildingName: row.building_name,
        frequency: row.frequency_name,
        activity: row.activity_description,
        startDate: row.start_date,
        endDate: row.end_date,
        buildingSystemsId: row.building_systems_id,
        landSystemsId: row.land_systems_id,
        cost: row.service_cost != null ? Number(row.service_cost) : null
      });
    }

    const serviceGroups = [...groupsMap.values()];
    for (const group of serviceGroups) {
      group.totalCost = group.services.reduce((sum, service) => sum + (service.cost || 0), 0);
    }

    res.json({
      ...mapContractSummary(rows[0]),
      serviceGroups
    });
  } catch (error) {
    console.error('[Contracts API] detail error:', error);
    res.status(500).json({ message: 'Failed to load contract' });
  }
});

module.exports = router;
