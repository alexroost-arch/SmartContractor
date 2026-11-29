#!/usr/bin/env node
/**
 * Genereerib kinnistu tehnohoolduslepingu ja seob kõik hooldustegevused.
 * Käivita: npm run generate:contract -- Päevalille 19
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../db');

const PROPERTY = process.argv[2] || 'Päevalille 19';

async function getBuyerId() {
  const rows = await db.query(`
    SELECT pe.person_id
    FROM PropertyPersons pp
    JOIN PersonRoles pr ON pr.id = pp.person_role_id
    JOIN Persons pe ON pe.person_id = pp.person_id
    WHERE pp.property_name = ?
      AND pr.role_name IN ('Omaniku esindaja', 'Haldur')
    ORDER BY CASE pr.role_name WHEN 'Omaniku esindaja' THEN 0 ELSE 1 END
    LIMIT 1
  `, [PROPERTY]);
  if (!rows.length) throw new Error(`Ostja (omaniku esindaja/haldur) puudub kinnistul ${PROPERTY}`);
  return Number(rows[0].person_id);
}

async function getProviderId() {
  const rows = await db.query(`
    SELECT pe.person_id
    FROM PropertyPersons pp
    JOIN PersonRoles pr ON pr.id = pp.person_role_id
    JOIN Persons pe ON pe.person_id = pp.person_id
    WHERE pp.property_name = ?
      AND pr.role_name = 'Tehniline hooldus'
    LIMIT 1
  `, [PROPERTY]);
  if (rows.length) return Number(rows[0].person_id);

  const fallback = await db.query(`
    SELECT person_id FROM Persons WHERE email = 'lepingud@nordicfacility.ee' LIMIT 1
  `);
  if (!fallback.length) throw new Error('Teenuse osutaja puudub');
  return Number(fallback[0].person_id);
}

function estimateServiceCost(frequencyName, seed = 0) {
  const f = String(frequencyName || '').toLowerCase();
  let base = 165;
  if (f.includes('24/7')) base = 890;
  else if (f.includes('52 x')) base = 45;
  else if (f.includes('12 x')) base = 78;
  else if (f.includes('4 x')) base = 215;
  else if (f.includes('2 x')) base = 185;
  else if (f.includes('1 x kuus')) base = 95;
  else if (f.includes('1 x aastas')) base = 395;
  else if (f.includes('5 aasta')) base = 650;
  else if (f.includes('pidev')) base = 1200;
  return base + ((Number(seed) % 7) * 12.5);
}

async function loadMaintenanceLinks() {
  return db.query(`
    SELECT
      mf.id AS maintenanceFrequencyId,
      f.frequency_name AS frequency_name,
      s.system_id AS systemId,
      s.evs_code AS evsCode,
      s.is_on_land AS isOnLand,
      s.is_in_building AS isInBuilding,
      (
        SELECT bs.building_systems_id
        FROM building_systems bs
        JOIN Building b ON b.building_id = bs.building_id
        WHERE bs.system_id = s.system_id
          AND b.property_name = ?
        ORDER BY CASE WHEN b.asset_type = 'building' THEN 0 ELSE 1 END, b.building_id
        LIMIT 1
      ) AS buildingSystemsId,
      (
        SELECT ls.land_systems_id
        FROM land_systems ls
        JOIN Land l ON l.land_id = ls.land_id
        WHERE ls.system_id = s.system_id
          AND l.property_name = ?
        LIMIT 1
      ) AS landSystemsId
    FROM maintenance_frequency mf
    JOIN device_types dt ON dt.type_id = mf.type_id
    JOIN systems s ON s.system_id = dt.system_id
    JOIN frequency f ON f.frequency_id = mf.frequency_id
    WHERE s.property_name = ?
    ORDER BY mf.id
  `, [PROPERTY, PROPERTY, PROPERTY]);
}

function contractNumber(propertyName) {
  const slug = propertyName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toUpperCase();
  return `TH-${slug}-2026-001`;
}

function buildTerms(propertyName, landlordName, serviceCount) {
  return [
    `Tehnohooldusleping kinnistu ${propertyName} haldamiseks.`,
    `Tellija esindab kinnistu omanikku (${landlordName}).`,
    `Leping hõlmab ${serviceCount} hooldusteenust, mis on seotud kinnistu EVS 807:2024 tehnohoolduskava tegevustega.`,
    'Teenuse osutaja tagab tegevuste teostamise kokkulepitud sagedustega ning esitab aruanded Tellijale.',
    'Lepingu kehtivus vastab lepingu algus- ja lõppkuupäevale. Pikendamine toimub poolte kokkuleppel.'
  ].join('\n\n');
}

async function main() {
  const propertyRows = await db.query(`
    SELECT p.property_name, l.name AS landlord_name
    FROM Property p
    LEFT JOIN Landlord l ON l.landlord_id = p.landlord_id
    WHERE p.property_name = ?
    LIMIT 1
  `, [PROPERTY]);

  if (!propertyRows.length) {
    throw new Error(`Kinnistut "${PROPERTY}" ei leitud`);
  }

  const maintenanceLinks = await loadMaintenanceLinks();
  if (!maintenanceLinks.length) {
    throw new Error(`Kinnistul ${PROPERTY} puuduvad imporditud hooldustegevused`);
  }

  const buyerId = await getBuyerId();
  const providerId = await getProviderId();
  const number = contractNumber(PROPERTY);

  const signingDate = '2026-01-15';
  const startDate = '2026-02-01';
  const endDate = '2029-01-31';
  const terms = buildTerms(PROPERTY, propertyRows[0].landlord_name || 'Omanik', maintenanceLinks.length);

  await db.query(`
    DELETE cs FROM Contract_Service cs
    INNER JOIN contracts c ON c.contract_id = cs.contract_id
    WHERE c.contract_number = ?
  `, [number]);

  await db.query('DELETE FROM contracts WHERE contract_number = ?', [number]);

  const contractResult = await db.query(`
    INSERT INTO contracts (
      contract_number,
      service_buyer_id,
      service_provider_id,
      signing_date,
      start_date,
      end_date,
      status,
      terms_and_conditions,
      total_cost
    ) VALUES (?, ?, ?, ?, ?, ?, 'Active', ?, 0)
  `, [number, buyerId, providerId, signingDate, startDate, endDate, terms]);

  const contractId = Number(contractResult.insertId);
  let linked = 0;
  let totalCost = 0;

  for (const row of maintenanceLinks) {
    let buildingSystemsId = null;
    let landSystemsId = null;

    if (row.isInBuilding && row.buildingSystemsId) {
      buildingSystemsId = Number(row.buildingSystemsId);
    } else if (row.isOnLand && row.landSystemsId) {
      landSystemsId = Number(row.landSystemsId);
    } else if (row.buildingSystemsId) {
      buildingSystemsId = Number(row.buildingSystemsId);
    } else if (row.landSystemsId) {
      landSystemsId = Number(row.landSystemsId);
    }

    const serviceCost = estimateServiceCost(row.frequency_name, row.maintenanceFrequencyId);

    const insertResult = await db.query(`
      INSERT INTO Contract_Service (
        contract_id,
        maintenance_frequency_id,
        building_systems_id,
        land_systems_id,
        start_date,
        end_date,
        service_cost
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      contractId,
      Number(row.maintenanceFrequencyId),
      buildingSystemsId,
      landSystemsId,
      startDate,
      endDate,
      serviceCost
    ]);
    totalCost += serviceCost;
    linked += 1;
  }

  await db.query('UPDATE contracts SET total_cost = ? WHERE contract_id = ?', [totalCost, contractId]);

  const [buyer, provider] = await Promise.all([
    db.query('SELECT name FROM Persons WHERE person_id = ?', [buyerId]),
    db.query('SELECT name FROM Persons WHERE person_id = ?', [providerId])
  ]);

  console.log(`Kinnistu: ${PROPERTY}`);
  console.log(`Leping: ${number} (id ${contractId})`);
  console.log(`Tellija: ${buyer[0].name} (id ${buyerId})`);
  console.log(`Teenuse osutaja: ${provider[0].name} (id ${providerId})`);
  console.log(`Periood: ${startDate} – ${endDate}`);
  console.log(`Staatus: Active`);
  console.log(`Contract_Service kirjeid: ${linked}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Lepingu genereerimine ebaõnnestus:', err.message);
  process.exit(1);
});
