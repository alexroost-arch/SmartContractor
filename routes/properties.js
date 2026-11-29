const express = require('express');
const router = express.Router();
const db = require('../db');

function formatAddress(parts) {
  const line1 = [parts.street, parts.street_2].filter(Boolean).join(' ');
  const line2 = [parts.postal_code, parts.city].filter(Boolean).join(' ');
  return [line1, line2].filter(Boolean).join(', ');
}

function mapAsset(row) {
  return {
    id: row.building_id,
    name: row.building_name,
    assetType: row.asset_type,
    grossArea: row.gross_area,
    netSpace: row.net_space,
    floors: row.number_of_floors,
    parkingSpaces: row.parking_spaces,
    constructionYear: row.construction_year,
    renovationYear: row.renovation_year,
    accountingCode: row.accounting_code,
    functions: row.functions,
    systems: []
  };
}

function mapSystemRow(row, deviceTypesBySystemId) {
  return {
    id: row.system_id,
    evsCode: row.evs_code,
    category: row.category,
    isOnLand: !!row.is_on_land,
    isInBuilding: !!row.is_in_building,
    deviceTypes: deviceTypesBySystemId.get(row.system_id) || []
  };
}

async function loadMaintenanceByType() {
  const rows = await db.query(`
    SELECT
      mf.id,
      mf.type_id,
      ma.activity_id,
      ma.activity_description,
      f.frequency_id,
      f.frequency_name
    FROM maintenance_frequency mf
    JOIN maintenance_activities ma ON ma.activity_id = mf.activity_id
    JOIN frequency f ON f.frequency_id = mf.frequency_id
    ORDER BY mf.type_id, mf.id
  `);

  const byType = new Map();
  for (const row of rows) {
    if (!byType.has(row.type_id)) {
      byType.set(row.type_id, []);
    }
    byType.get(row.type_id).push({
      id: row.id,
      activityId: row.activity_id,
      description: row.activity_description,
      frequencyId: row.frequency_id,
      frequency: row.frequency_name
    });
  }
  return byType;
}

async function loadDeviceTypesBySystem() {
  const maintenanceByType = await loadMaintenanceByType();
  const rows = await db.query(`
    SELECT
      dt.type_id,
      dt.system_id,
      dt.device_type,
      ds.subtype_id,
      ds.subtype_name,
      dp.parameter_id,
      dp.parameter_name,
      dpv.parameter_value
    FROM device_types dt
    LEFT JOIN device_subtypes ds ON ds.type_id = dt.type_id
    LEFT JOIN device_parameter_values dpv ON dpv.type_id = dt.type_id
    LEFT JOIN device_parameters dp ON dp.parameter_id = dpv.parameter_id
    ORDER BY dt.system_id, dt.type_id, ds.subtype_id, dp.parameter_id
  `);

  const bySystem = new Map();
  const typeIndex = new Map();

  for (const row of rows) {
    if (!bySystem.has(row.system_id)) {
      bySystem.set(row.system_id, []);
    }

    let deviceType = typeIndex.get(row.type_id);
    if (!deviceType) {
      deviceType = {
        id: row.type_id,
        name: row.device_type,
        subgroup: null,
        subtypes: [],
        parameters: [],
        maintenance: maintenanceByType.get(row.type_id) || []
      };
      typeIndex.set(row.type_id, deviceType);
      bySystem.get(row.system_id).push(deviceType);
    }

    if (row.subtype_id && !deviceType.subtypes.some((item) => item.id === row.subtype_id)) {
      deviceType.subtypes.push({ id: row.subtype_id, name: row.subtype_name });
      if (!deviceType.subgroup) {
        deviceType.subgroup = row.subtype_name;
      }
    }

    if (row.parameter_id && !deviceType.parameters.some((item) => item.id === row.parameter_id)) {
      deviceType.parameters.push({
        id: row.parameter_id,
        name: row.parameter_name,
        value: row.parameter_value
      });
    }
  }

  return bySystem;
}

async function loadBuildingSystems(deviceTypesBySystemId) {
  const rows = await db.query(`
    SELECT
      bs.building_id,
      s.system_id,
      s.evs_code,
      s.category,
      s.is_on_land,
      s.is_in_building
    FROM building_systems bs
    JOIN systems s ON s.system_id = bs.system_id
    ORDER BY bs.building_id, s.evs_code
  `);

  const byBuilding = new Map();
  for (const row of rows) {
    if (!byBuilding.has(row.building_id)) {
      byBuilding.set(row.building_id, []);
    }
    byBuilding.get(row.building_id).push(mapSystemRow(row, deviceTypesBySystemId));
  }
  return byBuilding;
}

async function loadLandSystems(deviceTypesBySystemId) {
  const rows = await db.query(`
    SELECT
      ls.land_id,
      s.system_id,
      s.evs_code,
      s.category,
      s.is_on_land,
      s.is_in_building
    FROM land_systems ls
    JOIN systems s ON s.system_id = ls.system_id
    ORDER BY ls.land_id, s.evs_code
  `);

  const byLand = new Map();
  for (const row of rows) {
    if (!byLand.has(row.land_id)) {
      byLand.set(row.land_id, []);
    }
    byLand.get(row.land_id).push(mapSystemRow(row, deviceTypesBySystemId));
  }
  return byLand;
}

function attachSystemsToAssets(assetsByProperty, buildingSystemsById) {
  for (const item of assetsByProperty.values()) {
    for (const asset of [...item.buildings, ...item.structures]) {
      asset.systems = buildingSystemsById.get(asset.id) || [];
    }
  }
}

async function loadContacts() {
  const rows = await db.query(`
    SELECT
      pp.property_name,
      pr.role_name AS role,
      pe.person_id AS id,
      pe.name,
      pe.email,
      pe.phone,
      pe.address
    FROM PropertyPersons pp
    JOIN PersonRoles pr ON pp.person_role_id = pr.id
    JOIN Persons pe ON pp.person_id = pe.person_id
    ORDER BY pp.property_name, pr.role_name
  `);
  const byProperty = new Map();
  for (const row of rows) {
    if (!byProperty.has(row.property_name)) byProperty.set(row.property_name, []);
    byProperty.get(row.property_name).push({
      id: row.id,
      role: row.role,
      name: row.name,
      email: row.email,
      phone: row.phone,
      address: row.address
    });
  }
  return byProperty;
}

async function loadBuildings() {
  const rows = await db.query(`
    SELECT
      b.building_id,
      b.property_name,
      b.building_name,
      b.asset_type,
      b.gross_area,
      b.net_space,
      b.number_of_floors,
      b.parking_spaces,
      b.construction_year,
      b.renovation_year,
      b.accounting_code,
      GROUP_CONCAT(bf.function_name ORDER BY bf.function_name SEPARATOR ', ') AS functions
    FROM Building b
    LEFT JOIN BuildingFunctionAssignment bfa ON bfa.building_id = b.building_id
    LEFT JOIN BuildingFunction bf ON bf.building_function_id = bfa.building_function_id
    GROUP BY b.building_id
    ORDER BY b.property_name, b.asset_type, b.building_name
  `);
  const byProperty = new Map();
  for (const row of rows) {
    if (!byProperty.has(row.property_name)) {
      byProperty.set(row.property_name, { buildings: [], structures: [] });
    }
    const asset = mapAsset(row);
    const bucket = row.asset_type === 'structure' ? 'structures' : 'buildings';
    byProperty.get(row.property_name)[bucket].push(asset);
  }
  return byProperty;
}

function mapPropertyRow(p, assets, contacts) {
  const item = assets || { buildings: [], structures: [] };
  return {
    propertyName: p.property_name,
    tier: p.tier,
    value: p.value,
    acquisitionYear: p.acquisition_year,
    landlord: {
      name: p.landlord_name,
      contactInfo: p.landlord_contact,
      address: p.landlord_address
    },
    land: {
      landId: p.land_id,
      registryNumber: p.registry_number,
      address: formatAddress(p),
      street: p.street,
      street2: p.street_2,
      postalCode: p.postal_code,
      city: p.city,
      county: p.county,
      country: p.country,
      immovableSize: p.immovable_size,
      parkingSpaces: p.parking_spaces,
      zoningType: p.zoning_type,
      ownershipType: p.ownership_type,
      planningStatus: p.planning_status,
      systems: []
    },
    contacts: contacts || [],
    buildings: item.buildings,
    structures: item.structures,
    buildingCount: item.buildings.length,
    structureCount: item.structures.length
  };
}

const propertySelectSql = `
  SELECT
    p.property_name,
    p.value,
    p.acquisition_year,
    p.group_name AS tier,
    l.landlord_id,
    l.name AS landlord_name,
    l.contact_info AS landlord_contact,
    l.address AS landlord_address,
    ld.land_id,
    ld.registry_number,
    ld.immovable_size,
    ld.parking_spaces,
    ld.planning_status,
    ld.street,
    ld.street_2,
    ld.postal_code,
    ld.city,
    ld.county,
    ld.country,
    z.zoning_type,
    o.relation_type AS ownership_type
  FROM Property p
  LEFT JOIN Landlord l ON p.landlord_id = l.landlord_id
  LEFT JOIN Land ld ON ld.property_name = p.property_name AND ld.primary_immovable = 1
  LEFT JOIN Zoning z ON ld.zoning_id = z.zoning_id
  LEFT JOIN OwnershipRelation o ON ld.ownership_relation_id = o.ownership_relation_id
`;

router.get('/properties', async (req, res) => {
  try {
    const deviceTypesBySystemId = await loadDeviceTypesBySystem();
    const [properties, buildingSystemsById, landSystemsById, assetsByProperty, contactsByProperty] = await Promise.all([
      db.query(`${propertySelectSql} ORDER BY p.property_name`),
      loadBuildingSystems(deviceTypesBySystemId),
      loadLandSystems(deviceTypesBySystemId),
      loadBuildings(),
      loadContacts()
    ]);

    attachSystemsToAssets(assetsByProperty, buildingSystemsById);

    const items = properties.map((p) => {
      const mapped = mapPropertyRow(
        p,
        assetsByProperty.get(p.property_name),
        contactsByProperty.get(p.property_name)
      );
      mapped.land.systems = landSystemsById.get(p.land_id) || [];
      return mapped;
    });

    res.json({ items, total: items.length });
  } catch (error) {
    console.error('[Properties API] list error:', error);
    res.status(500).json({ message: 'Failed to load properties' });
  }
});

router.get('/properties/:propertyName/activities', async (req, res) => {
  try {
    const propertyName = decodeURIComponent(req.params.propertyName);
    const exists = await db.query(
      'SELECT property_name FROM Property WHERE property_name = ? LIMIT 1',
      [propertyName]
    );
    if (!exists.length) {
      return res.status(404).json({ message: 'Property not found' });
    }

    const rows = await db.query(
      `
      SELECT
        mf.id AS maintenance_frequency_id,
        s.system_id,
        s.evs_code,
        s.category AS system_category,
        s.is_on_land,
        s.is_in_building,
        dt.type_id,
        dt.device_type,
        ds.subtype_id,
        ds.subtype_name,
        ma.activity_id,
        ma.activity_description,
        f.frequency_id,
        f.frequency_name,
        c.contract_id,
        c.contract_number,
        c.status AS contract_status,
        c.start_date AS contract_start_date,
        c.end_date AS contract_end_date,
        cs.start_date AS service_start_date,
        cs.end_date AS service_end_date,
        (
          SELECT GROUP_CONCAT(DISTINCT b.building_name ORDER BY b.building_name SEPARATOR ', ')
          FROM building_systems bs
          JOIN Building b ON b.building_id = bs.building_id
          WHERE bs.system_id = s.system_id
        ) AS building_names
      FROM systems s
      JOIN device_types dt ON dt.system_id = s.system_id
      JOIN maintenance_frequency mf ON mf.type_id = dt.type_id
      JOIN maintenance_activities ma ON ma.activity_id = mf.activity_id
      JOIN frequency f ON f.frequency_id = mf.frequency_id
      LEFT JOIN device_subtypes ds ON ds.subtype_id = mf.subtype_id
      LEFT JOIN Contract_Service cs ON cs.maintenance_frequency_id = mf.id
      LEFT JOIN contracts c ON c.contract_id = cs.contract_id
      WHERE s.property_name = ?
      ORDER BY
        CAST(s.evs_code AS UNSIGNED),
        s.evs_code,
        dt.device_type,
        ds.subtype_name,
        mf.id,
        CASE c.status WHEN 'Active' THEN 0 ELSE 1 END,
        c.end_date DESC
      `,
      [propertyName]
    );

    const byMf = new Map();
    for (const row of rows) {
      const existing = byMf.get(row.maintenance_frequency_id);
      if (existing) continue;

      const locationParts = [];
      if (row.is_on_land) locationParts.push('Krunt');
      if (row.is_in_building) {
        locationParts.push(row.building_names || 'Hoone');
      }
      const location = locationParts.join(' / ') || '–';

      const treeParts = [
        location,
        `EVS ${row.evs_code} ${row.system_category || ''}`.trim(),
        row.subtype_name || null,
        row.device_type || null,
        row.activity_description || null
      ].filter(Boolean);

      const validFrom = row.service_start_date || row.contract_start_date || null;
      const validTo = row.service_end_date || row.contract_end_date || null;

      byMf.set(row.maintenance_frequency_id, {
        maintenanceFrequencyId: row.maintenance_frequency_id,
        systemId: row.system_id,
        typeId: row.type_id,
        subtypeId: row.subtype_id || null,
        location,
        evsCode: row.evs_code,
        systemCategory: row.system_category,
        subtypeName: row.subtype_name || null,
        deviceType: row.device_type,
        activityDescription: row.activity_description,
        frequencyName: row.frequency_name,
        treePath: treeParts.join(' › '),
        treeLevels: treeParts,
        coveredByContract: row.contract_id != null,
        contractId: row.contract_id || null,
        contractNumber: row.contract_number || null,
        contractStatus: row.contract_status || null,
        contractStartDate: row.contract_start_date || null,
        contractEndDate: row.contract_end_date || null,
        validFrom,
        validTo
      });
    }

    const items = Array.from(byMf.values());
    const coveredCount = items.filter((i) => i.coveredByContract).length;

    res.json({
      propertyName,
      items,
      total: items.length,
      coveredCount,
      uncoveredCount: items.length - coveredCount
    });
  } catch (error) {
    console.error('[Properties API] activities error:', error);
    res.status(500).json({ message: 'Failed to load property activities' });
  }
});

router.get('/properties/:propertyName', async (req, res) => {
  try {
    const { propertyName } = req.params;
    const rows = await db.query(`${propertySelectSql} WHERE p.property_name = ? LIMIT 1`, [propertyName]);

    if (!rows.length) {
      return res.status(404).json({ message: 'Property not found' });
    }

    const deviceTypesBySystemId = await loadDeviceTypesBySystem();
    const [buildingSystemsById, landSystemsById, assetsByProperty, contactsByProperty] = await Promise.all([
      loadBuildingSystems(deviceTypesBySystemId),
      loadLandSystems(deviceTypesBySystemId),
      loadBuildings(),
      loadContacts()
    ]);

    attachSystemsToAssets(assetsByProperty, buildingSystemsById);

    const mapped = mapPropertyRow(
      rows[0],
      assetsByProperty.get(propertyName),
      contactsByProperty.get(propertyName)
    );
    mapped.land.systems = landSystemsById.get(rows[0].land_id) || [];

    res.json(mapped);
  } catch (error) {
    console.error('[Properties API] detail error:', error);
    res.status(500).json({ message: 'Failed to load property' });
  }
});

module.exports = router;
