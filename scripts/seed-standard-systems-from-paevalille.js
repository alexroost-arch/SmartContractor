/**
 * Copy Päevalille 19 technical tree into standard_* with manual validation.
 * Does NOT copy activities. Does NOT mutate object tables.
 *
 * Mapping rule: system → subsystem → device
 * Every device must hang under a subsystem (schema FK).
 */
require('dotenv').config();
const db = require('../db');

const PROPERTY = 'Päevalille 19';

/**
 * Curated seed plan.
 * Each system lists subsystems; each subsystem lists devices (source type_id).
 * Notes capture validation judgment.
 */
const PLAN = [
  {
    evs: '211',
    name: 'Teekated',
    land: true,
    building: false,
    note: 'OK süsteemina. Välistrepp oli valesti Teekatete all subtype’iga „Sildade…“ (EVS 212) — tõstetud allsüsteemi „Sillad, trepid, truubid“.',
    subsystems: [
      {
        name: 'Teekatted',
        note: 'Asfalt / tänavakivi / kaldtee on kattematerjalid.',
        devices: [
          { typeId: 117, name: 'Tänavakivi', ok: true },
          { typeId: 118, name: 'Asfaltkate', ok: true },
          { typeId: 120, name: 'Metallist kaldtee', ok: true, renameFrom: 'Metellist kaldtee' }
        ]
      },
      {
        name: 'Sillad, trepid, truubid',
        note: 'Välistrepp ei ole teekate; allsüsteem vastab EVS 212 mõistele.',
        devices: [
          { typeId: 119, name: 'Välistrepp', ok: true }
        ]
      }
    ]
  },
  {
    evs: '215',
    name: 'Tõkkepuu',
    land: true,
    building: false,
    note: 'Süsteemi nimi on seadmeklass (mitte täielik EVS „Piirdeaedade…“). Jätame objekti nime, sest andmestik on tõkkepuu-keskne.',
    subsystems: [
      {
        name: 'Tõkkepuud',
        note: 'Allsüsteem seadmeklassile; subtype kordas süsteemi nime.',
        devices: [
          { typeId: 121, name: 'Fagel G6000 (juhitav Gator GSM kontrolleri abil)', ok: true }
        ]
      }
    ]
  },
  {
    evs: '216',
    name: 'Väikehooned (katusealused, jäätmehoidlad, abihooned)',
    land: true,
    building: false,
    note: 'OK. Eemaldasime lõpust „TH“. Molok ei ole hoone — eraldi allsüsteem „Jäätmemahutid“.',
    subsystems: [
      {
        name: 'Väikehooned / varjualused',
        devices: [
          { typeId: 122, name: 'Varjualune', ok: true }
        ]
      },
      {
        name: 'Jäätmemahutid',
        note: 'Molok Classic on mahuti, mitte väikehoone.',
        devices: [
          { typeId: 123, name: 'Molok Classic konteinerid (5 tk)', ok: true, renameFrom: 'Molok Classic konteinerid ( 5 tk)' }
        ]
      }
    ]
  },
  {
    evs: '218',
    name: 'Eritarindid',
    land: true,
    building: false,
    note: 'OK. „TH“ eemaldatud. Pingid/kastid/toolid → Välimööbel; mänguväljak eraldi.',
    subsystems: [
      {
        name: 'Lastemänguväljak',
        devices: [
          { typeId: 124, name: 'Tiptiptap lastemänguväljak, 6 elemendiga', ok: true }
        ]
      },
      {
        name: 'Välimööbel ja väikevormid',
        devices: [
          { typeId: 125, name: 'Istepingid (5 tk)', ok: true },
          { typeId: 126, name: 'Väliprügikastid (3 tk)', ok: true },
          { typeId: 127, name: 'Lamamistoolid (3 tk)', ok: true }
        ]
      }
    ]
  },
  {
    evs: '221',
    name: 'Vundament',
    land: false,
    building: true,
    note: 'OK süsteem. Allsüsteemi „Vundament“ kordus asendatud „Vaiad / alused“.',
    subsystems: [
      {
        name: 'Vaiad / alused',
        devices: [
          { typeId: 128, name: 'Vaivundament', ok: true }
        ]
      }
    ]
  },
  {
    evs: '222',
    name: 'Kandetarindid',
    land: false,
    building: true,
    note: 'OK. Seadme nimi on konstruktsioonikirjeldus (OK seadmena).',
    subsystems: [
      {
        name: 'Kandetarindid',
        devices: [
          {
            typeId: 129,
            name: 'SW paneelid hermetiseeritud vuukidega, monteeritav raudbetoon',
            ok: true,
            renameFrom: 'SW paneelid ja hremeteseeritud vuukidega, monteeritav raudbetoon',
            fix: 'Parandatud kirjaviga hremeteseeritud → hermetiseeritud'
          }
        ]
      }
    ]
  },
  {
    evs: '223',
    name: 'Katused ja katuseräästad',
    land: false,
    building: true,
    note: 'OK.',
    subsystems: [
      {
        name: 'Katusekatted',
        devices: [
          {
            typeId: 130,
            name: 'Lamekatus SBS-kattega; garaaži katus pöördkatus, rajatud haljastusega',
            ok: true,
            renameFrom: 'Lamekatus SBS katega, garaazi katus pöördkatus rajatud haljastusega'
          }
        ]
      }
    ]
  },
  {
    evs: '225',
    name: 'Aknad',
    land: false,
    building: true,
    note: 'OK.',
    subsystems: [
      {
        name: 'Aknad',
        devices: [
          { typeId: 131, name: 'PVC aknad (342 tk)', ok: true }
        ]
      }
    ]
  },
  {
    evs: '226',
    name: 'Välisuksed',
    land: false,
    building: true,
    note: 'Tuletõkkekardin ei ole uks — eraldi allsüsteem.',
    subsystems: [
      {
        name: 'Välisuksed',
        devices: [
          { typeId: 132, name: 'Klaas-alumiiniumuksed', ok: true, renameFrom: 'Klaas alumiinium uksed' }
        ]
      },
      {
        name: 'Tuletõkkekardinad',
        note: 'FibrerollEL garaažis — tarind/avatehnika, mitte välisuks.',
        devices: [
          {
            typeId: 133,
            name: 'Tuletõkkekardin garaažis (FibrerollEL)',
            ok: true,
            renameFrom: 'Tuletõkekardin garaazis (FibrerollEL)',
            fix: 'Parandatud Tuletõkekardin → Tuletõkkekardin; garaazis → garaažis'
          }
        ]
      }
    ]
  },
  {
    evs: '235',
    name: 'Avatäited',
    land: false,
    building: true,
    note: 'OK. Korteriuks ilma subtype’ta paigutatud tuletõkkeuste alla.',
    subsystems: [
      {
        name: 'Siseuksed, vitriinid, kattekilbid',
        devices: [
          { typeId: 134, name: 'Puidust siseuksed SILE', ok: true }
        ]
      },
      {
        name: 'Tuletõkkeuksed ja evakuatsiooniuksed',
        devices: [
          { typeId: 135, name: 'Tuletõkkeuksed (sh fassaadil olevad)', ok: true, renameFrom: 'Tuletõkkeuksed - sh ka fassaadil olevad' },
          { typeId: 136, name: 'Tuletõkkeuks — korteriuks', ok: true, renameFrom: 'Tuletõkkeuks - korteriuks' }
        ]
      }
    ]
  },
  {
    evs: '241',
    name: 'Kütesüsteem',
    land: false,
    building: true,
    note: 'OK. Soojasõlm eraldi allsüsteemina (mitte korduv „Kütesüsteem“).',
    subsystems: [
      {
        name: 'Soojasõlm',
        devices: [
          { typeId: 137, name: 'Kaugküte soojasõlm', ok: true }
        ]
      },
      {
        name: 'Küttekehad',
        devices: [
          { typeId: 138, name: 'Plaatradiaator Termolux (terasplekk)', ok: true, renameFrom: 'Plaatradiaator Termolux - treasplekkist', fix: 'treasplekkist → terasplekk' }
        ]
      }
    ]
  },
  {
    evs: '242',
    name: 'Veevarustus-süsteemid',
    land: false,
    building: true,
    note: 'OK. Jaotatud joogivesi / tuletõrjevesi. Kaks sama nimega pumpa → eraldi seadmed (erinev kogus).',
    subsystems: [
      {
        name: 'Joogivesi / veetöötlus',
        devices: [
          { typeId: 139, name: 'Mehaaniline joogiveefilter', ok: true, renameFrom: 'Mehhaniline joogivee filter', fix: 'Mehhaniline → Mehaaniline' }
        ]
      },
      {
        name: 'Tuletõrje voolikusüsteem',
        devices: [
          { typeId: 140, name: 'Tuletõrjevooliku süsteem', ok: true }
        ]
      },
      {
        name: 'Tuletõrjevee rõhutõste',
        devices: [
          { typeId: 141, name: 'Tuletõrjevee rõhutõstepump (1 tk)', ok: true, renameFrom: 'Tuletõrjevee rõhutõstepump' },
          { typeId: 142, name: 'Tuletõrjevee rõhutõstepump (2 tk)', ok: true, renameFrom: 'Tuletõrjevee rõhutõstepump' }
        ]
      }
    ]
  },
  {
    evs: '243',
    name: 'Kanalisatsiooni- ja drenaaži-süsteemid',
    land: false,
    building: true,
    note: 'OK. Allsüsteemid peegeldavad seadmeid.',
    subsystems: [
      {
        name: 'Õli- ja liivapüüdurid',
        devices: [
          { typeId: 143, name: 'Õli-liivapüüdur', ok: true, renameFrom: 'Õli-Liivapüüdur' }
        ]
      },
      {
        name: 'Reoveepumplad',
        devices: [
          { typeId: 144, name: 'Reoveepumpla', ok: true }
        ]
      }
    ]
  },
  {
    evs: '244',
    name: 'Ventilatsiooni-süsteem',
    land: false,
    building: true,
    note: 'OK.',
    subsystems: [
      {
        name: 'Ventilatsiooniagregaadid',
        devices: [
          { typeId: 145, name: 'DOMEKT-R-300-V soojustagastusega ventilatsioon (rootor)', ok: true, renameFrom: 'DOMEKT-R-300-V soojustagastusega ventilatsioon rotor' }
        ]
      }
    ]
  },
  {
    evs: '248',
    name: 'Suitsutõrje- ja suitsueemaldus-süsteem',
    land: false,
    building: true,
    note: 'OK. Seadmed jaotatud funktsiooni järgi (mitte kõik ühe korduva süsteeminime alla).',
    subsystems: [
      {
        name: 'Suitsueemaldus',
        devices: [
          { typeId: 146, name: 'Suitsueemaldusventilaator', ok: true },
          { typeId: 149, name: 'Suitsueemaldusklapid', ok: true }
        ]
      },
      {
        name: 'Ülerõhk',
        devices: [
          { typeId: 147, name: 'Ülerõhuventilaatorid', ok: true }
        ]
      },
      {
        name: 'Tuletõkkeklapid',
        devices: [
          { typeId: 148, name: 'Tuletõkkeklapid', ok: true }
        ]
      }
    ]
  },
  {
    evs: '250',
    name: 'Elektripaigaldis',
    land: false,
    building: true,
    note: 'OK. Peakaitse on seade allsüsteemis „Liitumine / peakaitse“.',
    subsystems: [
      {
        name: 'Liitumine / peakaitse',
        devices: [
          { typeId: 150, name: 'Peakaitse liitumispunktis', ok: true }
        ]
      }
    ]
  },
  {
    evs: '253',
    name: 'Turvavalgustus-süsteem',
    land: false,
    building: true,
    note: 'Süsteemi nimi lühendatud (eemaldatud „käit“). Seade ei tohi olla „Seade“ — ümber nimetatud mudeli järgi.',
    subsystems: [
      {
        name: 'Turvavalgustus',
        devices: [
          {
            typeId: 151,
            name: 'Turvavalgustus Neptolux-254',
            ok: false,
            renameFrom: 'Seade',
            fix: 'Algne nimi „Seade“ ei ole valideeritud seadmenimi; asendatud mudeliga.'
          }
        ]
      }
    ]
  },
  {
    evs: '260',
    name: 'Nõrkvoolupaigaldis',
    land: false,
    building: true,
    note: 'OK. „TH“ eemaldatud. Allsüsteem helindus/teavitus.',
    subsystems: [
      {
        name: 'Helindus- ja teadustussüsteem',
        devices: [
          { typeId: 152, name: 'Intevio teavitussüsteem', ok: true }
        ]
      }
    ]
  },
  {
    evs: '271',
    name: 'Liftid, eskalaatorid ja tõsteseadmed',
    land: false,
    building: true,
    note: 'OK. Nimi normaliseeritud.',
    subsystems: [
      {
        name: 'Liftid',
        devices: [
          { typeId: 153, name: 'KONE MonoSpace PW13/18-19', ok: true }
        ]
      }
    ]
  },
  {
    evs: '272',
    name: 'Elektrisüsteemi eriseadmed (generaator, kondensaatorseade, RLA, PV-paneelid)',
    land: false,
    building: true,
    note: 'OK. „TH“ eemaldatud. Seade: diisel varugeneraator.',
    subsystems: [
      {
        name: 'Generaatorid',
        devices: [
          { typeId: 154, name: 'Diisel varugeneraator', ok: true, renameFrom: 'Diseel varugeneraator', fix: 'Diseel → Diisel' }
        ]
      }
    ]
  },
  {
    evs: '279',
    name: 'Lennundusohutustuled',
    land: false,
    building: true,
    note: 'Parandatud kirjaviga Lennunudus → Lennundus.',
    subsystems: [
      {
        name: 'Takistustuled',
        devices: [
          { typeId: 155, name: 'Madalate takistuste tuled (Low-Intensity Obstruction Lights)', ok: true }
        ]
      }
    ]
  },
  {
    evs: '281',
    name: 'Automaatne tulekahjusignalisatsiooni-süsteem',
    land: false,
    building: true,
    note: 'OK. Seadmed funktsiooni järgi.',
    subsystems: [
      {
        name: 'ATS keskseade',
        devices: [
          { typeId: 156, name: 'ATS paneel', ok: true }
        ]
      },
      {
        name: 'Andurid ja teatenupud',
        devices: [
          { typeId: 157, name: 'Suitsuandurid ja teatenupud', ok: true, renameFrom: 'Suitsuandur ja teatenuppud', fix: 'teatenuppud → teatenupud' }
        ]
      },
      {
        name: 'Infotabloo',
        devices: [
          { typeId: 158, name: 'Tuleohutuse infotabloo', ok: true }
        ]
      },
      {
        name: 'Aspiratsioon',
        devices: [
          { typeId: 159, name: 'Aspiratsioonisüsteem', ok: true, renameFrom: 'Aspiratsiooni süsteem' }
        ]
      }
    ]
  },
  {
    evs: '282',
    name: 'Häireseadmestik',
    land: false,
    building: true,
    note: 'OK.',
    subsystems: [
      {
        name: 'Häireseadmestik',
        devices: [
          { typeId: 160, name: 'Häireseadmestik', ok: true, renameFrom: 'Häiteseadmestik', fix: 'Häiteseadmestik → Häireseadmestik' }
        ]
      }
    ]
  },
  {
    evs: '283',
    name: 'Jälgimisseadmestik (videovalve)',
    land: false,
    building: true,
    note: 'OK. Salvesti on seade; allsüsteem videovalve.',
    subsystems: [
      {
        name: 'Videovalve',
        devices: [
          { typeId: 161, name: 'Salvesti Hikvision', ok: true, renameFrom: 'Salvesti Hik Vision' }
        ]
      }
    ]
  },
  {
    evs: '284',
    name: 'Läbipääsu kontrollsüsteem',
    land: false,
    building: true,
    note: 'OK. „TH“ eemaldatud. Fonosüsteemid allsüsteemidena.',
    subsystems: [
      {
        name: 'Väline fonosüsteem',
        devices: [
          { typeId: 162, name: 'Fonopaneel', ok: true }
        ]
      },
      {
        name: 'Korterisisene fonosüsteem',
        devices: [
          { typeId: 163, name: 'Fonomonitor', ok: true, renameFrom: 'Fonomonitoor', fix: 'Fonomonitoor → Fonomonitor' }
        ]
      }
    ]
  },
  {
    evs: '289',
    name: 'Muud turvasüsteemid',
    land: false,
    building: true,
    note: 'OK. Tulekustutid allsüsteemina.',
    subsystems: [
      {
        name: 'Tulekustutid',
        devices: [
          { typeId: 164, name: 'Pulberkustuti', ok: true },
          { typeId: 165, name: 'Gaaskustuti', ok: true }
        ]
      }
    ]
  }
];

const SKIPPED_SECTION_HEADERS = [
  { evs: '210', name: 'Krundi rajatised', reason: 'Tühi jaotis / pealkiri, seadmeid pole — ei ole iseseisev tehniline süsteem.' },
  { evs: '220', name: 'Ehitise põhitarindid', reason: 'Tühi jaotis; tegelikud süsteemid on 221–226.' },
  { evs: '224', name: 'Fassaadid ja fassaadielemendid', reason: 'Tühi süsteem objektil — midagi standardisse tuua pole.' },
  { evs: '230', name: 'Hoone siseruumides tehtav tarindid', reason: 'Tühi jaotis; sisu on 235 all.' },
  { evs: '240', name: 'Hoone keskkonnatehnika süsteemid', reason: 'Tühi jaotis; sisu on 241–248.' },
  { evs: '270', name: 'Eriseadmete ja -süsteemid', reason: 'Tühi jaotis; sisu on 271–279.' },
  { evs: '280', name: 'Turvasüsteemid', reason: 'Tühi jaotis; sisu on 281–289.' }
];

async function loadSourceDevices() {
  const rows = await db.query(
    `
    SELECT dt.type_id, dt.device_type, dt.system_id, s.evs_code
    FROM device_types dt
    JOIN systems s ON s.system_id = dt.system_id
    WHERE s.property_name = ?
    `,
    [PROPERTY]
  );
  return new Map(rows.map((r) => [r.type_id, r]));
}

async function loadParams(typeId) {
  return db.query(
    `
    SELECT parameter_id, parameter_value
    FROM device_parameter_values
    WHERE type_id = ?
    `,
    [typeId]
  );
}

async function main() {
  const source = await loadSourceDevices();
  const plannedTypeIds = new Set();
  for (const sys of PLAN) {
    for (const sub of sys.subsystems) {
      for (const dev of sub.devices) plannedTypeIds.add(dev.typeId);
    }
  }

  const missing = [];
  for (const id of plannedTypeIds) {
    if (!source.has(id)) missing.push(id);
  }
  const unplanned = [...source.keys()].filter((id) => !plannedTypeIds.has(id));

  if (missing.length) {
    throw new Error(`Planeeritud type_id puudub objektist: ${missing.join(', ')}`);
  }

  // Clear standard technical catalog (not activity catalog tables beyond standard_activities if any)
  await db.query('DELETE FROM standard_activities');
  await db.query('DELETE FROM standard_device_parameter_values');
  await db.query('DELETE FROM standard_devices');
  await db.query('DELETE FROM standard_subsystems');
  await db.query('DELETE FROM standard_systems');

  const report = {
    property: PROPERTY,
    systemsInserted: 0,
    subsystemsInserted: 0,
    devicesInserted: 0,
    paramsCopied: 0,
    skippedHeaders: SKIPPED_SECTION_HEADERS,
    renames: [],
    fixes: [],
    warnings: [],
    unplannedSourceDevices: unplanned.map((id) => {
      const row = source.get(id);
      return { typeId: id, evs: row.evs_code, name: row.device_type };
    })
  };

  let sortSystem = 0;
  for (const sys of PLAN) {
    sortSystem += 10;
    const sysRes = await db.query(
      `
      INSERT INTO standard_systems (evs_code, name, is_on_land, is_in_building, sort_order)
      VALUES (?, ?, ?, ?, ?)
      `,
      [sys.evs, sys.name, sys.land ? 1 : 0, sys.building ? 1 : 0, sortSystem]
    );
    const systemId = sysRes.insertId;
    report.systemsInserted += 1;
    if (sys.note) report.warnings.push({ evs: sys.evs, note: sys.note });

    let sortSub = 0;
    for (const sub of sys.subsystems) {
      sortSub += 10;
      const subRes = await db.query(
        `
        INSERT INTO standard_subsystems (standard_system_id, name, sort_order)
        VALUES (?, ?, ?)
        `,
        [systemId, sub.name, sortSub]
      );
      const subsystemId = subRes.insertId;
      report.subsystemsInserted += 1;
      if (sub.note) report.warnings.push({ evs: sys.evs, subsystem: sub.name, note: sub.note });

      let sortDev = 0;
      for (const dev of sub.devices) {
        sortDev += 10;
        const src = source.get(dev.typeId);
        if (dev.renameFrom || (src && src.device_type !== dev.name)) {
          report.renames.push({
            typeId: dev.typeId,
            from: dev.renameFrom || src.device_type,
            to: dev.name
          });
        }
        if (dev.fix) report.fixes.push({ typeId: dev.typeId, fix: dev.fix });
        if (dev.ok === false) {
          report.warnings.push({
            evs: sys.evs,
            device: dev.name,
            note: 'Valideerimine: algne nimi ei sobinud seadmeks.'
          });
        }

        const devRes = await db.query(
          `
          INSERT INTO standard_devices (standard_subsystem_id, name, sort_order)
          VALUES (?, ?, ?)
          `,
          [subsystemId, dev.name, sortDev]
        );
        const deviceId = devRes.insertId;
        report.devicesInserted += 1;

        const params = await loadParams(dev.typeId);
        for (const p of params) {
          // Skip copying "Seadme nimetus" when we renamed — update value to new name
          let value = p.parameter_value;
          if (p.parameter_id === 1 && value && value !== dev.name) {
            value = dev.name;
          }
          await db.query(
            `
            INSERT INTO standard_device_parameter_values (standard_device_id, parameter_id, parameter_value)
            VALUES (?, ?, ?)
            `,
            [deviceId, p.parameter_id, value]
          );
          report.paramsCopied += 1;
        }
      }
    }
  }

  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
