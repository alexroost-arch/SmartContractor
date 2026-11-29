#!/usr/bin/env node
/**
 * Impordib inputs/*_Tehnohoolduskava.xlsx süsteemid andmebaasi.
 * Käivita: npm run import:tehnohoolduskava
 */
const fs = require('fs');
const path = require('path');
const { inflateRawSync } = require('zlib');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../db');

const PARAM_NAME = 1;
const PARAM_MODEL = 2;
const PARAM_LOCATION = 3;
const PARAM_QUANTITY = 6;
const PARAM_NOTE = 7;

const PARAM_LABELS = new Set([
  'Seadme nimetus',
  'Seade mudel',
  'Seadme mudel',
  'Seademe mudel ',
  'Seademe mudel',
  'Seademe kogus, tk',
  'Seadme asukoht (ruum, korrus etc)',
  'Turvavalgustid, seadmete kogus, tk',
  'Peakaitse liitumispunktis',
  'Keskseade'
]);

function isParamLabel(label) {
  const trimmed = String(label || '').trim();
  if (PARAM_LABELS.has(label) || PARAM_LABELS.has(trimmed)) return true;
  const lower = trimmed.toLowerCase();
  return lower.includes('mudel')
    || lower.includes('kogus')
    || lower.includes('asukoht')
    || lower.includes('peakaitse')
    || lower === 'keskseade';
}

function readXlsxRows(filePath) {
  const data = fs.readFileSync(filePath);
  const entries = parseZipEntries(data);
  const sharedEntry = entries.find((e) => e.name === 'xl/sharedStrings.xml');
  const sheetEntry = entries.find((e) => e.name === 'xl/worksheets/sheet1.xml');
  if (!sheetEntry) throw new Error('sheet1.xml not found in xlsx');

  const shared = sharedEntry ? parseSharedStrings(sharedEntry.data.toString('utf8')) : [];
  return parseSheetRows(sheetEntry.data.toString('utf8'), shared);
}

function parseZipEntries(buffer) {
  const entries = [];
  let offset = 0;
  while (offset < buffer.length - 4) {
    const sig = buffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compMethod = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const fileSize = buffer.readUInt32LE(offset + 22);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const compData = buffer.subarray(dataStart, dataStart + compSize);
    let data;
    if (compMethod === 0) data = compData;
    else if (compMethod === 8) data = inflateRawSync(compData);
    else throw new Error(`Unsupported zip compression for ${name}`);
    entries.push({ name, data });
    offset = dataStart + compSize;
  }
  return entries;
}

function parseSharedStrings(xml) {
  const strings = [];
  const siRegex = /<si>([\s\S]*?)<\/si>/g;
  let match;
  while ((match = siRegex.exec(xml)) !== null) {
    const tRegex = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let text = '';
    let tMatch;
    while ((tMatch = tRegex.exec(match[1])) !== null) {
      text += decodeXml(tMatch[1]);
    }
    strings.push(text);
  }
  return strings;
}

function decodeXml(value) {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function colIndex(colLetters) {
  let index = 0;
  for (let i = 0; i < colLetters.length; i += 1) {
    index = index * 26 + (colLetters.charCodeAt(i) - 64);
  }
  return index - 1;
}

function parseSheetRows(xml, shared) {
  const rows = [];
  const rowRegex = /<row[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const cells = new Array(4).fill('');
    const cellRegex = /<c\b([^>/]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] || '';
      const ref = attrs.match(/r="([A-Z]+)(\d+)"/);
      if (!ref) continue;
      const col = colIndex(ref[1]);
      if (col < 0 || col > 3) continue;
      const type = attrs.match(/t="([^"]+)"/);
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vMatch) continue;
      const raw = decodeXml(vMatch[1]);
      cells[col] = type && type[1] === 's' ? shared[Number(raw)] || '' : raw;
    }
    rows.push(cells);
  }
  return rows;
}

function applyParam(device, label, value) {
  const text = String(value || '').trim();
  if (!text) return;
  const lower = String(label || '').trim().toLowerCase();
  if (lower.includes('mudel')) device.model = text;
  else if (lower.includes('kogus')) device.quantity = text;
  else if (lower.includes('asukoht')) device.location = text;
  else if (lower === 'peakaitse liitumispunktis') {
    device.name = 'Peakaitse liitumispunktis';
    device.quantity = text;
  } else if (lower === 'keskseade') device.model = text;
}

function parseSystems(rows) {
  const systems = [];
  let current = null;
  let subgroup = null;
  let device = null;

  const flushDevice = () => {
    if (current && device) current.devices.push(device);
    device = null;
  };
  const flushSystem = () => {
    flushDevice();
    if (current) systems.push(current);
    current = null;
    subgroup = null;
  };
  const startDevice = (name, sg = null) => {
    flushDevice();
    device = {
      name,
      model: null,
      quantity: null,
      location: null,
      notes: [],
      subgroup: sg || subgroup || null
    };
  };

  for (const row of rows.slice(26)) {
    const [c0, c1, c2, c3] = row.map((v) => String(v || '').trim());
    if (!c0 && !c1 && !c2 && !c3) continue;

    if (/^\d{3}$/.test(c0)) {
      flushSystem();
      current = { evsCode: c0, category: c1, description: '', devices: [] };
      subgroup = null;
      if (c3 && !isParamLabel(c2) && c2 !== 'Seadme nimetus') current.description = c3;
      if (c2 === 'Seadme nimetus') startDevice(c3, c1);
      continue;
    }
    if (!current) continue;

    if (c2 === 'Seadme nimetus') {
      startDevice(c3, c1 || subgroup);
      continue;
    }
    if (isParamLabel(c2)) {
      if (device) applyParam(device, c2, c3);
      else {
        startDevice(c2 === 'Peakaitse liitumispunktis' ? c2 : (c1 || 'Seade'), c1 || subgroup);
        applyParam(device, c2, c3);
      }
      continue;
    }
    if (c1 && !c2 && !c3) {
      subgroup = c1;
      continue;
    }
    if (c1 && !c2 && c3) {
      current.description = c3;
      continue;
    }
    if (c1 && c2 && c3) {
      current.devices.push({
        name: c2,
        model: null,
        quantity: c3,
        location: null,
        notes: [],
        subgroup: c1
      });
      continue;
    }
    if (device && !c2 && c3) {
      device.notes.push(c3);
      continue;
    }
    if (!device && c2 && c3) {
      current.devices.push({
        name: c2,
        model: null,
        quantity: c3,
        location: null,
        notes: [],
        subgroup: subgroup || c1 || null
      });
    }
  }
  flushSystem();
  return systems;
}

function extractPropertyName(rows) {
  for (const row of rows.slice(0, 25)) {
    if (row[0] === 'Kinnistu aadress' && row[2]) return row[2].trim();
  }
  return null;
}

function deviceTypeName(device) {
  return String(device.name || 'Seade').trim().slice(0, 255);
}

async function insertDeviceParam(typeId, parameterId, value) {
  const text = String(value || '').trim();
  if (!text) return;
  await db.query(
    'INSERT INTO device_parameter_values (type_id, parameter_id, parameter_value) VALUES (?, ?, ?)',
    [typeId, parameterId, text.slice(0, 255)]
  );
}

function resolveBuildingId(system, buildingIds) {
  const code = Number(system.evsCode);
  if (code < 220) return null;
  if (code === 215 || system.category.toLowerCase().includes('tõkkepuu')) {
    return buildingIds.parkla || buildingIds.main;
  }
  const blob = JSON.stringify(system).toLowerCase();
  if (blob.includes('garaaž') || blob.includes('garaazi') || blob.includes('parkla')) {
    return buildingIds.parkla || buildingIds.main;
  }
  return buildingIds.main;
}

function findXlsxFile() {
  const dir = path.join(__dirname, '..', 'inputs');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('_Tehnohoolduskava.xlsx'));
  if (!files.length) throw new Error('inputs/*_Tehnohoolduskava.xlsx faili ei leitud');
  return path.join(dir, files[0]);
}

async function importSystems(propertyName, systems, buildingIds, landId) {
  let importedSystems = 0;
  let importedDevices = 0;

  for (const system of systems) {
    const code = Number(system.evsCode);
    const isOnLand = code < 220;
    const isInBuilding = code >= 220;

    const result = await db.query(
      `INSERT INTO systems (evs_code, category, property_name, is_on_land, is_in_building)
       VALUES (?, ?, ?, ?, ?)`,
      [system.evsCode, system.category, propertyName, isOnLand ? 1 : 0, isInBuilding ? 1 : 0]
    );
    const systemId = Number(result.insertId);
    importedSystems += 1;

    if (isOnLand && landId) {
      await db.query(
        'INSERT INTO land_systems (land_id, system_id) VALUES (?, ?)',
        [landId, systemId]
      );
    }

    const buildingId = resolveBuildingId(system, buildingIds);
    if (isInBuilding && buildingId) {
      await db.query(
        'INSERT INTO building_systems (building_id, system_id) VALUES (?, ?)',
        [buildingId, systemId]
      );
    }

    for (const device of system.devices) {
      const typeResult = await db.query(
        'INSERT INTO device_types (system_id, device_type) VALUES (?, ?)',
        [systemId, deviceTypeName(device)]
      );
      const typeId = Number(typeResult.insertId);
      importedDevices += 1;

      if (device.subgroup) {
        await db.query(
          'INSERT INTO device_subtypes (type_id, subtype_name) VALUES (?, ?)',
          [typeId, device.subgroup.slice(0, 255)]
        );
      }

      await insertDeviceParam(typeId, PARAM_NAME, device.name);
      await insertDeviceParam(typeId, PARAM_MODEL, device.model);
      await insertDeviceParam(typeId, PARAM_LOCATION, device.location);
      await insertDeviceParam(typeId, PARAM_QUANTITY, device.quantity);
      if (device.notes?.length) {
        await insertDeviceParam(typeId, PARAM_NOTE, device.notes.join(' | '));
      }
    }
  }

  return { importedSystems, importedDevices };
}

async function main() {
  const filePath = findXlsxFile();
  const rows = readXlsxRows(filePath);
  const propertyName = extractPropertyName(rows);
  if (!propertyName) throw new Error('Kinnistu nime ei leitud xlsx failist');

  const systems = parseSystems(rows);
  console.log(`Fail: ${path.basename(filePath)}`);
  console.log(`Kinnistu: ${propertyName}`);
  console.log(`Süsteeme: ${systems.length}, seadmeid: ${systems.reduce((n, s) => n + s.devices.length, 0)}`);

  const [propertyRows, landRows, buildingRows] = await Promise.all([
    db.query('SELECT property_name FROM Property WHERE property_name = ? LIMIT 1', [propertyName]),
    db.query(
      'SELECT land_id FROM Land WHERE property_name = ? AND primary_immovable = 1 LIMIT 1',
      [propertyName]
    ),
    db.query(
      'SELECT building_id, building_name FROM Building WHERE property_name = ?',
      [propertyName]
    )
  ]);

  if (!propertyRows.length) {
    throw new Error(`Kinnistut "${propertyName}" andmebaasis ei leitud`);
  }

  const landId = landRows[0]?.land_id ? Number(landRows[0].land_id) : null;
  const buildingIds = { main: null, parkla: null };
  for (const row of buildingRows) {
    const id = Number(row.building_id);
    const name = String(row.building_name).toLowerCase();
    if (name.includes('parkla') || name.includes('garaaž') || name.includes('garaaz')) {
      buildingIds.parkla = id;
    } else if (!buildingIds.main || name.includes('eluhoone') || name.includes('peahoone')) {
      buildingIds.main = id;
    }
  }
  if (!buildingIds.main && buildingRows.length) {
    buildingIds.main = Number(buildingRows[0].building_id);
  }

  await db.query('DELETE dpv FROM device_parameter_values dpv JOIN device_types dt ON dt.type_id = dpv.type_id JOIN systems s ON s.system_id = dt.system_id WHERE s.property_name = ?', [propertyName]);
  await db.query('DELETE ds FROM device_subtypes ds JOIN device_types dt ON dt.type_id = ds.type_id JOIN systems s ON s.system_id = dt.system_id WHERE s.property_name = ?', [propertyName]);
  await db.query('DELETE dt FROM device_types dt JOIN systems s ON s.system_id = dt.system_id WHERE s.property_name = ?', [propertyName]);
  await db.query('DELETE bs FROM building_systems bs JOIN systems s ON s.system_id = bs.system_id WHERE s.property_name = ?', [propertyName]);
  await db.query('DELETE ls FROM land_systems ls JOIN systems s ON s.system_id = ls.system_id WHERE s.property_name = ?', [propertyName]);
  await db.query('DELETE FROM systems WHERE property_name = ?', [propertyName]);

  const stats = await importSystems(propertyName, systems, buildingIds, landId);
  console.log(`Imporditud: ${stats.importedSystems} süsteemi, ${stats.importedDevices} seadetüüpi`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Import ebaõnnestus:', err.message);
  process.exit(1);
});
