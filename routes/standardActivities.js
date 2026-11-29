const express = require('express');
const router = express.Router();
const db = require('../db');

function mapActivity(row) {
  return {
    id: row.standard_activity_id,
    activityId: row.activity_id,
    description: row.activity_description,
    frequencyId: row.frequency_id || null,
    frequency: row.frequency_name || null,
    ownerType: row.standard_device_id
      ? 'device'
      : (row.standard_subsystem_id ? 'subsystem' : 'system')
  };
}

async function loadCatalog() {
  const [systems, subsystems, devices, parameters, activities] = await Promise.all([
    db.query(`
      SELECT
        standard_system_id,
        evs_code,
        name,
        is_on_land,
        is_in_building,
        sort_order
      FROM standard_systems
      ORDER BY sort_order, CAST(evs_code AS UNSIGNED), evs_code, standard_system_id
    `),
    db.query(`
      SELECT
        standard_subsystem_id,
        standard_system_id,
        name,
        sort_order
      FROM standard_subsystems
      ORDER BY standard_system_id, sort_order, standard_subsystem_id
    `),
    db.query(`
      SELECT
        standard_device_id,
        standard_subsystem_id,
        name,
        sort_order
      FROM standard_devices
      ORDER BY standard_subsystem_id, sort_order, standard_device_id
    `),
    db.query(`
      SELECT
        sdpv.standard_device_id,
        dp.parameter_id,
        dp.parameter_name,
        sdpv.parameter_value
      FROM standard_device_parameter_values sdpv
      JOIN device_parameters dp ON dp.parameter_id = sdpv.parameter_id
      ORDER BY sdpv.standard_device_id, dp.parameter_id
    `),
    db.query(`
      SELECT
        sa.standard_activity_id,
        sa.standard_system_id,
        sa.standard_subsystem_id,
        sa.standard_device_id,
        sa.activity_id,
        sa.frequency_id,
        sa.sort_order,
        ma.activity_description,
        f.frequency_name
      FROM standard_activities sa
      JOIN maintenance_activities ma ON ma.activity_id = sa.activity_id
      LEFT JOIN frequency f ON f.frequency_id = sa.frequency_id
      ORDER BY sa.sort_order, sa.standard_activity_id
    `)
  ]);

  const paramsByDevice = new Map();
  for (const row of parameters) {
    if (!paramsByDevice.has(row.standard_device_id)) {
      paramsByDevice.set(row.standard_device_id, []);
    }
    paramsByDevice.get(row.standard_device_id).push({
      id: row.parameter_id,
      name: row.parameter_name,
      value: row.parameter_value
    });
  }

  const activitiesBySystem = new Map();
  const activitiesBySubsystem = new Map();
  const activitiesByDevice = new Map();
  for (const row of activities) {
    const item = mapActivity(row);
    if (row.standard_device_id) {
      if (!activitiesByDevice.has(row.standard_device_id)) {
        activitiesByDevice.set(row.standard_device_id, []);
      }
      activitiesByDevice.get(row.standard_device_id).push(item);
    } else if (row.standard_subsystem_id) {
      if (!activitiesBySubsystem.has(row.standard_subsystem_id)) {
        activitiesBySubsystem.set(row.standard_subsystem_id, []);
      }
      activitiesBySubsystem.get(row.standard_subsystem_id).push(item);
    } else if (row.standard_system_id) {
      if (!activitiesBySystem.has(row.standard_system_id)) {
        activitiesBySystem.set(row.standard_system_id, []);
      }
      activitiesBySystem.get(row.standard_system_id).push(item);
    }
  }

  const devicesBySubsystem = new Map();
  for (const row of devices) {
    if (!devicesBySubsystem.has(row.standard_subsystem_id)) {
      devicesBySubsystem.set(row.standard_subsystem_id, []);
    }
    devicesBySubsystem.get(row.standard_subsystem_id).push({
      id: row.standard_device_id,
      name: row.name,
      parameters: paramsByDevice.get(row.standard_device_id) || [],
      activities: activitiesByDevice.get(row.standard_device_id) || []
    });
  }

  const subsystemsBySystem = new Map();
  for (const row of subsystems) {
    if (!subsystemsBySystem.has(row.standard_system_id)) {
      subsystemsBySystem.set(row.standard_system_id, []);
    }
    subsystemsBySystem.get(row.standard_system_id).push({
      id: row.standard_subsystem_id,
      name: row.name,
      devices: devicesBySubsystem.get(row.standard_subsystem_id) || [],
      activities: activitiesBySubsystem.get(row.standard_subsystem_id) || []
    });
  }

  return systems.map((row) => ({
    id: row.standard_system_id,
    evsCode: row.evs_code,
    name: row.name,
    category: row.name,
    isOnLand: !!row.is_on_land,
    isInBuilding: !!row.is_in_building,
    subsystems: subsystemsBySystem.get(row.standard_system_id) || [],
    activities: activitiesBySystem.get(row.standard_system_id) || []
  }));
}

function countTree(systems) {
  let subsystems = 0;
  let devices = 0;
  let activities = 0;

  for (const system of systems) {
    activities += system.activities?.length || 0;
    for (const subsystem of system.subsystems || []) {
      subsystems += 1;
      activities += subsystem.activities?.length || 0;
      for (const device of subsystem.devices || []) {
        devices += 1;
        activities += device.activities?.length || 0;
      }
    }
  }

  return {
    systems: systems.length,
    subsystems,
    devices,
    activities
  };
}

router.get('/standard-activities', async (req, res) => {
  try {
    const systems = await loadCatalog();
    const landSystems = systems.filter((s) => s.isOnLand);
    const buildingSystems = systems.filter((s) => s.isInBuilding && !s.isOnLand);
    const otherSystems = systems.filter((s) => !s.isOnLand && !s.isInBuilding);
    const counts = countTree(systems);

    res.json({
      title: 'Standardtegevused',
      hierarchy: 'system → subsystem → device',
      sourceProperty: null,
      counts: {
        ...counts,
        landSystems: landSystems.length,
        buildingSystems: buildingSystems.length,
        deviceTypes: counts.devices
      },
      landSystems,
      buildingSystems,
      otherSystems,
      systems
    });
  } catch (err) {
    console.error('standard-activities list failed:', err);
    res.status(500).json({ error: 'Standardtegevuste laadimine ebaõnnestus' });
  }
});

module.exports = router;
