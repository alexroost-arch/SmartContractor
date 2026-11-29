#!/usr/bin/env node
/**
 * Ühekordne import: EVS 150 plokk Excelist → standard_* kataloog.
 * Fail: inputs/Tehnohoolduse teenuse paketid (mai 2024)- koos (1).xlsx
 *
 * Käivita: node scripts/import-standard-evs-150.js
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../db');
const { readXlsxSheet } = require('./xlsx-read');

const XLSX = path.join(
  __dirname,
  '..',
  'inputs',
  'Tehnohoolduse teenuse paketid (mai 2024)- koos (1).xlsx'
);

const TARGET_CODES = new Set(['150', '156']);

function cell(row, idx) {
  return String(row[idx] ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Exceli loogika (selles failis):
 * A = EVS kood, B = kirjeldus/nimi, C = täpsustus, D = erisus,
 * E = tegevus, F/G/H = miinimum1 / miinimum2 / baaspakett sagedused.
 *
 * 150 on sektsiooni pealkiri (B:H merge), tegevusi pole.
 * 156 on eraldi EVS sama 1xx plokis — sisuga rida; impordime eraldi süsteemina.
 */
function parseEvs150Block(rows) {
  const systems = new Map();
  let current = null;

  for (const row of rows.slice(2)) {
    const code = cell(row, 0);
    const name = cell(row, 1);
    const clarification = cell(row, 2);
    const specificity = cell(row, 3);
    const activity = cell(row, 4);
    const freqF = cell(row, 5);
    const freqG = cell(row, 6);
    const freqH = cell(row, 7);

    if (/^\d{2,3}$/.test(code)) {
      if (!TARGET_CODES.has(code)) {
        // Järgmine EVS-sektsioon (nt 210) — lõpeta 150 plokk.
        if (systems.size) break;
        current = null;
        continue;
      }

      current = {
        evsCode: code,
        name: name || `EVS ${code}`,
        clarification: clarification || null,
        specificity: specificity || null,
        activities: []
      };
      systems.set(code, current);

      if (activity) {
        current.activities.push({
          description: activity,
          frequencyBase: freqH || freqG || freqF || null,
          frequencyF: freqF || null,
          frequencyG: freqG || null,
          frequencyH: freqH || null,
          ownerHint: clarification || specificity || null
        });
      }
      continue;
    }

    if (!current || !TARGET_CODES.has(current.evsCode)) continue;

    if (clarification) current.clarification = clarification;
    if (specificity) current.specificity = specificity;

    if (activity) {
      current.activities.push({
        description: activity,
        frequencyBase: freqH || freqG || freqF || null,
        frequencyF: freqF || null,
        frequencyG: freqG || null,
        frequencyH: freqH || null,
        ownerHint: clarification || specificity || current.clarification || null
      });
    }
  }

  return [...systems.values()];
}

async function getOrCreateFrequency(conn, rawName, freqMap) {
  const cleaned = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!cleaned || /^eh\s+ei\s+tellita$/i.test(cleaned)) return null;

  const key = normalizeText(cleaned);
  if (freqMap.has(key)) return freqMap.get(key);

  const aliases = [
    [/^24\s*\/\s*7/i, '24/7'],
    [/^pidev/i, 'pidev']
  ];
  for (const [pattern, canonical] of aliases) {
    if (pattern.test(cleaned)) {
      const aliasKey = normalizeText(canonical);
      if (freqMap.has(aliasKey)) return freqMap.get(aliasKey);
      // Canonical puudub baasis — loo "24/7" nimena.
      const maxRow = await conn.query('SELECT MAX(frequency_id) AS maxId FROM frequency');
      const nextId = Number(maxRow[0].maxId || 0) + 1;
      await conn.query('INSERT INTO frequency (frequency_id, frequency_name) VALUES (?, ?)', [
        nextId,
        canonical.slice(0, 50)
      ]);
      freqMap.set(aliasKey, nextId);
      return nextId;
    }
  }

  const maxRow = await conn.query('SELECT MAX(frequency_id) AS maxId FROM frequency');
  const nextId = Number(maxRow[0].maxId || 0) + 1;
  const stored = cleaned.slice(0, 50);
  await conn.query('INSERT INTO frequency (frequency_id, frequency_name) VALUES (?, ?)', [
    nextId,
    stored
  ]);
  freqMap.set(normalizeText(stored), nextId);
  return nextId;
}

async function main() {
  const rows = readXlsxSheet(XLSX, 'xl/worksheets/sheet1.xml', 8);
  const parsed = parseEvs150Block(rows);

  if (!parsed.length) {
    throw new Error('EVS 150/156 ridu ei leitud');
  }

  console.log('Leitud süsteemid:');
  for (const sys of parsed) {
    console.log(
      `  ${sys.evsCode} · ${sys.name} · tegevusi: ${sys.activities.length}`
    );
    for (const act of sys.activities) {
      console.log(
        `    - [${act.frequencyBase || '—'}] ${act.description.slice(0, 100)}…`
      );
    }
  }

  const freqRows = await db.query('SELECT frequency_id, frequency_name FROM frequency');
  const freqMap = new Map(
    freqRows.map((r) => [normalizeText(r.frequency_name), Number(r.frequency_id)])
  );

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Idempotentne: eemalda ainult 150/156 (tegevused CASCADE-ivad süsteemiga).
    const existing = await conn.query(
      `SELECT standard_system_id, evs_code FROM standard_systems WHERE evs_code IN (?, ?)`,
      ['150', '156']
    );
    for (const row of existing) {
      // Tegevuste activity_id-d, mis kuuluvad ainult nendele standard_activities ridadele
      const linked = await conn.query(
        `SELECT activity_id FROM standard_activities WHERE standard_system_id = ?`,
        [row.standard_system_id]
      );
      await conn.query('DELETE FROM standard_systems WHERE standard_system_id = ?', [
        row.standard_system_id
      ]);
      for (const a of linked) {
        const stillUsed = await conn.query(
          `SELECT 1 AS ok FROM standard_activities WHERE activity_id = ? LIMIT 1
           UNION ALL
           SELECT 1 FROM maintenance_frequency WHERE activity_id = ? LIMIT 1`,
          [a.activity_id, a.activity_id]
        );
        if (!stillUsed.length) {
          await conn.query('DELETE FROM maintenance_activities WHERE activity_id = ?', [
            a.activity_id
          ]);
        }
      }
      console.log(`Eemaldatud vana EVS ${row.evs_code}`);
    }

    for (const sys of parsed) {
      const sysRes = await conn.query(
        `INSERT INTO standard_systems
           (evs_code, name, is_on_land, is_in_building, sort_order)
         VALUES (?, ?, 0, 0, ?)`,
        [sys.evsCode, sys.name, Number(sys.evsCode)]
      );
      const systemId = Number(sysRes.insertId);

      // 150 plokis pole allsüsteemi/seadet — tegevus ripub süsteemi küljes.
      let sort = 0;
      for (const act of sys.activities) {
        const actRes = await conn.query(
          'INSERT INTO maintenance_activities (activity_description) VALUES (?)',
          [act.description]
        );
        const activityId = Number(actRes.insertId);
        const frequencyId = await getOrCreateFrequency(conn, act.frequencyBase, freqMap);

        await conn.query(
          `INSERT INTO standard_activities
             (standard_system_id, standard_subsystem_id, standard_device_id,
              activity_id, frequency_id, sort_order)
           VALUES (?, NULL, NULL, ?, ?, ?)`,
          [systemId, activityId, frequencyId, sort]
        );
        sort += 1;
      }

      console.log(
        `Sisestatud EVS ${sys.evsCode} → standard_system_id=${systemId}, tegevusi=${sys.activities.length}`
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const counts = await db.query(`
    SELECT 'systems' t, COUNT(*) c FROM standard_systems WHERE evs_code IN ('150','156')
    UNION ALL SELECT 'subsystems', COUNT(*) FROM standard_subsystems ss
      JOIN standard_systems s ON s.standard_system_id = ss.standard_system_id
      WHERE s.evs_code IN ('150','156')
    UNION ALL SELECT 'devices', COUNT(*) FROM standard_devices sd
      JOIN standard_subsystems ss ON ss.standard_subsystem_id = sd.standard_subsystem_id
      JOIN standard_systems s ON s.standard_system_id = ss.standard_system_id
      WHERE s.evs_code IN ('150','156')
    UNION ALL SELECT 'activities', COUNT(*) FROM standard_activities sa
      JOIN standard_systems s ON s.standard_system_id = sa.standard_system_id
      WHERE s.evs_code IN ('150','156')
  `);
  console.log('COUNT (150/156):', Object.fromEntries(counts.map((r) => [r.t, String(r.c)])));

  process.exit(0);
}

main().catch((err) => {
  console.error('Import ebaõnnestus:', err);
  process.exit(1);
});
