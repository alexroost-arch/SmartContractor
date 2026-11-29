const express = require('express');
const router = express.Router();
const db = require('../db');

async function loadSystemsTree() {
  const [systems, subsystems, devices, parameters] = await Promise.all([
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

  const devicesBySubsystem = new Map();
  for (const row of devices) {
    if (!devicesBySubsystem.has(row.standard_subsystem_id)) {
      devicesBySubsystem.set(row.standard_subsystem_id, []);
    }
    devicesBySubsystem.get(row.standard_subsystem_id).push({
      id: row.standard_device_id,
      name: row.name,
      parameters: paramsByDevice.get(row.standard_device_id) || [],
      activities: []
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
      activities: []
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
    activities: []
  }));
}

function countTree(systems) {
  let subsystems = 0;
  let devices = 0;
  for (const system of systems) {
    for (const subsystem of system.subsystems || []) {
      subsystems += 1;
      devices += (subsystem.devices || []).length;
    }
  }
  return { systems: systems.length, subsystems, devices };
}

router.get('/standard-systems', async (req, res) => {
  try {
    const systems = await loadSystemsTree();
    const landSystems = systems.filter((s) => s.isOnLand);
    const buildingSystems = systems.filter((s) => s.isInBuilding && !s.isOnLand);
    const otherSystems = systems.filter((s) => !s.isOnLand && !s.isInBuilding);
    const counts = countTree(systems);

    res.json({
      title: 'Standardsüsteemid',
      hierarchy: 'system → subsystem → device',
      counts: {
        ...counts,
        landSystems: landSystems.length,
        buildingSystems: buildingSystems.length
      },
      landSystems,
      buildingSystems,
      otherSystems,
      systems
    });
  } catch (err) {
    console.error('standard-systems list failed:', err);
    res.status(500).json({ error: 'Standardsüsteemide laadimine ebaõnnestus' });
  }
});

module.exports = router;
