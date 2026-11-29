#!/usr/bin/env node
/**
 * Impordib inputs/*_Tehnohoolduskava_tegevused.xlsx hooldustegevused.
 * Käivita: npm run import:tehnohoolduskava-tegevused
 */
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../db');
const { readXlsxSheet } = require('./xlsx-read');

const DEFAULT_FREQUENCY_ID = 19;

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function activityText(description, notes) {
  const desc = String(description || '').trim();
  const note = String(notes || '').trim();
  if (!note) return desc;
  return desc ? `${desc}\n\nMärkused: ${note}` : `Märkused: ${note}`;
}

function parseMaintenanceRows(rows) {
  const activities = [];
  let evsCode = null;
  let category = null;
  let groupC = null;
  let targetD = null;
  let lastFrequency = null;

  for (const row of rows.slice(3)) {
    const cell = (idx) => String(row[idx] ?? '').trim().replace(/\s+/g, ' ');
    const a = cell(0);
    const b = cell(1);
    const c = cell(2);
    const d = cell(3);
    const f = cell(5);
    const g = cell(6);
    const h = cell(7);

    if (/^\d{2,3}$/.test(a)) {
      evsCode = a;
      category = b || category;
      groupC = c || null;
      targetD = d || null;
      if (g) lastFrequency = g;
      if (f) {
        activities.push({
          evsCode,
          category,
          groupC,
          targetD,
          description: f,
          frequency: g || lastFrequency,
          notes: h
        });
      }
      continue;
    }

    if (!evsCode) continue;
    if (c) groupC = c;
    if (d) targetD = d;
    if (g) lastFrequency = g;
    if (!f) continue;

    activities.push({
      evsCode,
      category,
      groupC: groupC || null,
      targetD: targetD || null,
      description: f,
      frequency: g || lastFrequency,
      notes: h
    });
  }

  return activities;
}

function scoreDevice(device, activity) {
  const target = normalizeText(activity.targetD);
  const group = normalizeText(activity.groupC);
  const name = normalizeText(device.name);
  const subtype = normalizeText(device.subtype);
  const context = `${group} ${target}`;
  let score = 0;

  if (target) {
    if (subtype && (subtype === target || subtype.includes(target) || target.includes(subtype))) score += 100;
    if (name && (name === target || name.includes(target) || target.includes(name))) score += 90;
    const targetParts = target.split(/[,/]+/).map((part) => part.trim()).filter((part) => part.length > 3);
    for (const part of targetParts) {
      if (name.includes(part) || subtype.includes(part)) score += 40;
      if (part.includes('tokkepuu') && (name.includes('fagel') || subtype.includes('tokkepuu'))) score += 80;
      if (part.includes('tuletõrje') || part.includes('tuletorje')) {
        if (name.includes('tuletõrje') || name.includes('tuletorje') || subtype.includes('tuletõrje') || subtype.includes('tuletorje')) score += 70;
      }
      if (part.includes('filter') && name.includes('filter')) score += 70;
      if (part.includes('pump') && name.includes('pump')) score += 70;
      if (part.includes('lift') && name.includes('lift')) score += 70;
      if (part.includes('generaator') && name.includes('generaator')) score += 70;
      if ((part.includes('veesõlm') || part.includes('torustik') || part.includes('sansead')) && name.includes('filter')) score += 75;
    }
  }

  if (group) {
    if (subtype && (subtype === group || subtype.includes(group) || group.includes(subtype))) score += 80;
    if (name && (name.includes(group) || group.includes(name))) score += 50;
    if (group.includes('tuletõrje') || group.includes('tuletorje')) {
      if (name.includes('tuletõrje') || name.includes('tuletorje') || subtype.includes('tuletõrje') || subtype.includes('tuletorje')) score += 60;
    }
    if (group.includes('veevarustus') && !group.includes('tulet')) {
      if (name.includes('filter') || name.includes('joogivee')) score += 85;
    }
    if (group.includes('hoone sisene veevarustus') && name.includes('filter')) score += 90;
  }

  if (context.includes('rohutoste') && name.includes('pump')) score += 80;
  if (context.includes('veesolm') || context.includes('torustik') || context.includes('sanseadme')) {
    if (name.includes('filter')) score += 70;
  }

  if (context.includes('veevarustus') && !context.includes('tulet')) {
    if (name.includes('tulet') || subtype.includes('tulet')) score -= 500;
  }

  return score;
}

function findDevicesForActivity(activity, devicesByEvs) {
  const pool = devicesByEvs.get(activity.evsCode) || [];
  if (!pool.length) return [];

  const scored = pool
    .map((device) => ({ device, score: scoreDevice(device, activity) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length) {
    const topScore = scored[0].score;
    return scored.filter((item) => item.score >= Math.max(topScore - 10, 60)).map((item) => item.device);
  }

  if (!activity.targetD && !activity.groupC) {
    return pool;
  }

  return [];
}

async function loadFrequencyMap() {
  const rows = await db.query('SELECT frequency_id, frequency_name FROM frequency');
  const map = new Map();
  for (const row of rows) {
    map.set(normalizeText(row.frequency_name), row.frequency_id);
  }
  return map;
}

async function getOrCreateFrequency(rawName, cache, freqMap) {
  const cleaned = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_FREQUENCY_ID;

  const key = normalizeText(cleaned);
  if (freqMap.has(key)) return freqMap.get(key);
  if (cache.has(key)) return cache.get(key);

  const aliases = [
    [/^4\s*x\s*aastas/i, '4 x aastas'],
    [/^52\s*x\s*aastas/i, '52 x aastas'],
    [/^12\s*x\s*aastas/i, '12 x aastas'],
    [/^3\s*x\s*aastas/i, '3 x aastas'],
    [/^24\s*\/\s*7/i, '24/7'],
    [/^pidev/i, 'pidev'],
    [/^1\s*x\s*5\s*aasta/i, '1 x 5 aasta tagant'],
    [/^2\s*x\s*aastas/i, '2 x aastas'],
    [/^1\s*x\s*aastas/i, '1 x aastas'],
    [/^1\s*x\s*kuus/i, '1 x kuus']
  ];
  for (const [pattern, canonical] of aliases) {
    if (pattern.test(cleaned)) {
      const aliasKey = normalizeText(canonical);
      if (freqMap.has(aliasKey)) {
        cache.set(key, freqMap.get(aliasKey));
        return freqMap.get(aliasKey);
      }
    }
  }

  const maxRow = await db.query('SELECT MAX(frequency_id) AS maxId FROM frequency');
  const nextId = Number(maxRow[0].maxId) + 1;
  await db.query('INSERT INTO frequency (frequency_id, frequency_name) VALUES (?, ?)', [nextId, cleaned.slice(0, 50)]);
  freqMap.set(key, nextId);
  cache.set(key, nextId);
  return nextId;
}

function findTegevusedFile() {
  const dir = path.join(__dirname, '..', 'inputs');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('_Tehnohoolduskava_tegevused.xlsx'));
  if (!files.length) throw new Error('inputs/*_Tehnohoolduskava_tegevused.xlsx faili ei leitud');
  return path.join(dir, files[0]);
}

async function loadDevices(propertyName) {
  const rows = await db.query(`
    SELECT
      s.evs_code AS evsCode,
      dt.type_id AS typeId,
      dt.device_type AS name,
      ds.subtype_id AS subtypeId,
      ds.subtype_name AS subtype
    FROM systems s
    JOIN device_types dt ON dt.system_id = s.system_id
    LEFT JOIN device_subtypes ds ON ds.type_id = dt.type_id
    WHERE s.property_name = ?
    ORDER BY s.evs_code, dt.type_id, ds.subtype_id
  `, [propertyName]);

  const byEvs = new Map();

  for (const row of rows) {
    const device = {
      typeId: Number(row.typeId),
      subtypeId: row.subtypeId ? Number(row.subtypeId) : null,
      name: row.name,
      subtype: row.subtype || null
    };
    if (!byEvs.has(row.evsCode)) byEvs.set(row.evsCode, []);
    const pool = byEvs.get(row.evsCode);
    if (!pool.some((item) => item.typeId === device.typeId && item.subtypeId === device.subtypeId)) {
      pool.push(device);
    }
  }

  return { byEvs };
}

async function main() {
  const filePath = findTegevusedFile();
  const rows = readXlsxSheet(filePath, 'xl/worksheets/sheet1.xml', 8);
  const propertyName = 'Päevalille 19';
  const parsed = parseMaintenanceRows(rows);

  console.log(`Fail: ${path.basename(filePath)}`);
  console.log(`Kinnistu: ${propertyName}`);
  console.log(`Tegevusi failis: ${parsed.length}`);

  const { byEvs } = await loadDevices(propertyName);
  const freqMap = await loadFrequencyMap();
  const freqCache = new Map();

  await db.query(`
    DELETE mf FROM maintenance_frequency mf
    INNER JOIN device_types dt ON dt.type_id = mf.type_id
    INNER JOIN systems s ON s.system_id = dt.system_id
    WHERE s.property_name = ?
  `, [propertyName]);

  let linked = 0;
  let skipped = 0;

  for (const activity of parsed) {
    const devices = findDevicesForActivity(activity, byEvs);
    if (!devices.length) {
      skipped += 1;
      continue;
    }

    const text = activityText(activity.description, activity.notes);
    const frequencyId = await getOrCreateFrequency(activity.frequency, freqCache, freqMap);
    const activityResult = await db.query(
      'INSERT INTO maintenance_activities (activity_description) VALUES (?)',
      [text]
    );
    const activityId = Number(activityResult.insertId);

    for (const device of devices) {
      await db.query(
        `INSERT INTO maintenance_frequency (type_id, subtype_id, activity_id, frequency_id)
         VALUES (?, ?, ?, ?)`,
        [device.typeId, device.subtypeId, activityId, frequencyId]
      );
      linked += 1;
    }
  }

  const [mfCount, actCount] = await Promise.all([
    db.query(`
      SELECT COUNT(*) AS c FROM maintenance_frequency mf
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      WHERE s.property_name = ?
    `, [propertyName]),
    db.query(`
      SELECT COUNT(DISTINCT mf.activity_id) AS c FROM maintenance_frequency mf
      JOIN device_types dt ON dt.type_id = mf.type_id
      JOIN systems s ON s.system_id = dt.system_id
      WHERE s.property_name = ?
    `, [propertyName])
  ]);

  console.log(`Seotud kirjeid: ${linked}`);
  console.log(`Vahele jäetud (seadet ei leitud): ${skipped}`);
  console.log(`Andmebaasis: ${mfCount[0].c} hooldussagedust, ${actCount[0].c} unikaalset tegevust`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Import ebaõnnestus:', err.message);
  process.exit(1);
});
