/**
 * Conservative standard links: activity → system|subsystem|device.
 * No fuzzy auto-link. Explicit confidence rules + deny lists.
 * Usage: node scripts/seed-standard-links-conservative.js
 *        node scripts/seed-standard-links-conservative.js --dry-run
 */
require('dotenv').config();
const db = require('../db');

const DRY = process.argv.includes('--dry-run');

/** EVS codes where Excel topics are polluted / wrong domain — never link. */
const DENY_EVS = new Set(['279']);

/**
 * Topic name patterns to skip even if EVS matches (wrong scope for our system).
 * key = evs code
 */
const DENY_TOPIC_SUBSTR = {
  215: ['pollar'], // meil on ainult tõkkepuu, mitte pollarid
  272: ['tuulegeneraator', 'tankur', 'surveanum', 'ohtlike vedelike'],
  289: ['röntgen', 'metallidetektor', 'tuletõkke-sektsioon', 'tuletõkke sektsioon', 'autonoomne suitsuandur']
};

/** Prefer subsystem when topic matches these explicit pairs (evs|topicNormContains → subsystem name contains). */
const EXPLICIT_SUBSYSTEM = [
  { evs: '226', topicIncludes: ['välisuks'], subsystemIncludes: ['välisuks'] },
  { evs: '226', topicIncludes: ['tuletõkkekardin', 'tuletõkekardin'], subsystemIncludes: ['tuletõkkekardin'] },
  { evs: '235', topicIncludes: ['siseuks', 'vitriin', 'kattekilbi'], subsystemIncludes: ['siseuks', 'vitriin'] },
  { evs: '235', topicIncludes: ['tuletõkkeuks', 'evakuatsiooniuks'], subsystemIncludes: ['tuletõkkeuks', 'evakuatsiooni'] },
  { evs: '241', topicIncludes: ['soojasõlm'], subsystemIncludes: ['soojasõlm'] },
  { evs: '241', topicIncludes: ['küttekeha', 'radiaator', 'torustikud ja kütte'], subsystemIncludes: ['küttekeha'] },
  { evs: '242', topicIncludes: ['voolikusüsteem', 'vesikud'], subsystemIncludes: ['voolikusüsteem'] },
  { evs: '242', topicIncludes: ['rõhutõste', 'rõhutõstepump'], subsystemIncludes: ['rõhutõste'] },
  { evs: '242', topicIncludes: ['filter', 'veetöötlus', 'pehmendus', 'joogivee'], subsystemIncludes: ['joogivesi', 'veetöötlus'] },
  { evs: '243', topicIncludes: ['reoveepumpla'], subsystemIncludes: ['reoveepumpla'] },
  { evs: '243', topicIncludes: ['õli', 'liivapüüdur', 'mudapüüdur'], subsystemIncludes: ['õli', 'liivapüüdur'] },
  { evs: '244', topicIncludes: ['ventilatsiooni-agregaat', 'ventilatsiooniagregaat', 'agregaa'], subsystemIncludes: ['agregaa'] },
  { evs: '248', topicIncludes: ['suitsueemaldus'], subsystemIncludes: ['suitsueemaldus'] },
  { evs: '248', topicIncludes: ['ülerõhk'], subsystemIncludes: ['ülerõhk'] },
  { evs: '248', topicIncludes: ['tuletõkkeklapp'], subsystemIncludes: ['tuletõkkeklapp'] },
  { evs: '250', topicIncludes: ['peakaitse', 'liitumis'], subsystemIncludes: ['peakaitse', 'liitumine'] },
  { evs: '253', topicIncludes: ['häda', 'turvavalgustus', 'evakuatsiooni-valgustus', 'valgustus'], subsystemIncludes: ['turvavalgustus'] },
  { evs: '260', topicIncludes: ['helindus', 'teadustus', 'nõrkvool'], subsystemIncludes: ['helindus', 'teadustus'] },
  { evs: '271', topicIncludes: ['lift'], subsystemIncludes: ['lift'] },
  { evs: '272', topicIncludes: ['generaator', 'mootor'], subsystemIncludes: ['generaator'] },
  { evs: '279', topicIncludes: ['takistus', 'obstruction', 'lennundus'], subsystemIncludes: ['takistus'] },
  { evs: '281', topicIncludes: ['ats', 'signalisatsioon', 'keskseade'], subsystemIncludes: ['ats'] },
  { evs: '281', topicIncludes: ['andur', 'teatenupp'], subsystemIncludes: ['andur', 'teatenupp'] },
  { evs: '281', topicIncludes: ['infotabloo'], subsystemIncludes: ['infotabloo'] },
  { evs: '281', topicIncludes: ['aspiratsioon'], subsystemIncludes: ['aspiratsioon'] },
  { evs: '282', topicIncludes: ['häire'], subsystemIncludes: ['häire'] },
  { evs: '283', topicIncludes: ['video', 'jälgimis', 'kaamera', 'salvesti'], subsystemIncludes: ['video'] },
  { evs: '284', topicIncludes: ['fono', 'väline'], subsystemIncludes: ['väline fono'] },
  { evs: '284', topicIncludes: ['korter', 'fonomonitor', 'fonomonitoor'], subsystemIncludes: ['korter'] },
  { evs: '289', topicIncludes: ['kustuti'], subsystemIncludes: ['tulekustuti'] },
  { evs: '211', topicIncludes: ['teekat'], subsystemIncludes: ['teekat'] },
  { evs: '211', topicIncludes: ['trepp', 'sild', 'truup'], subsystemIncludes: ['sild', 'trepp'] },
  { evs: '215', topicIncludes: ['tõkkepuu'], subsystemIncludes: ['tõkkepuu'] },
  { evs: '216', topicIncludes: ['varjualune', 'väikehoone', 'kuur'], subsystemIncludes: ['väikehoone', 'varjualune'] },
  { evs: '216', topicIncludes: ['molok', 'jäätme', 'konteiner'], subsystemIncludes: ['jäätme'] },
  { evs: '218', topicIncludes: ['mänguväljak'], subsystemIncludes: ['mänguväljak'] },
  { evs: '218', topicIncludes: ['ping', 'prügi', 'lamamistool', 'välimööbel'], subsystemIncludes: ['välimööbel'] },
  { evs: '221', topicIncludes: ['vundament', 'vai'], subsystemIncludes: ['vai', 'alus'] },
  { evs: '222', topicIncludes: ['kande', 'tarind'], subsystemIncludes: ['kande'] },
  { evs: '223', topicIncludes: ['katus', 'sademeve'], subsystemIncludes: ['katus'] },
  { evs: '225', topicIncludes: ['aken'], subsystemIncludes: ['aken'] },
  { evs: '226', topicIncludes: ['tõstuks', 'tostuks', 'voldikuks', 'välisuste'], subsystemIncludes: ['välisuks'] }
];

/** Device-level only when topic clearly names the device. */
const EXPLICIT_DEVICE = [
  { evs: '215', topicIncludes: ['tõkkepuu', 'fagel'], deviceIncludes: ['fagel'] },
  { evs: '225', topicIncludes: ['pvc'], deviceIncludes: ['pvc'] },
  { evs: '271', topicIncludes: ['kone', 'monospace'], deviceIncludes: ['kone'] },
  { evs: '272', topicIncludes: ['kohler', 'diisel', 'diseel'], deviceIncludes: ['diisel', 'diseel', 'varugeneraator'] }
];

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/õ/g, 'o')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/\bth\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesAny(hay, needles) {
  const h = norm(hay);
  return needles.some((n) => h.includes(norm(n)));
}

function systemNameRelated(topicName, systemName) {
  const t = norm(topicName);
  const s = norm(systemName);
  if (!t || !s) return false;
  if (t.includes(s) || s.includes(t)) return true;
  const stop = new Set([
    'susteem', 'susteemid', 'seade', 'seadme', 'seadmed', 'hooldus', 'kontroll',
    'tegevus', 'objekt', 'hoone', 'korter', 'tehniline', 'uldiselt'
  ]);
  const tTokens = new Set(t.split(' ').filter((x) => x.length >= 6 && !stop.has(x)));
  const sTokens = s.split(' ').filter((x) => x.length >= 6 && !stop.has(x));
  const shared = sTokens.filter((x) => tTokens.has(x));
  if (shared.length >= 1) return true;
  const stem = (x) => x.replace(/(tte|te|de|sse|deks|ks|d|e)$/g, '');
  for (const st of sTokens) {
    for (const tt of tTokens) {
      if (stem(st).length >= 5 && stem(st) === stem(tt)) return true;
      if (st.length >= 6 && tt.startsWith(st.slice(0, st.length - 1))) return true;
      if (tt.length >= 6 && st.startsWith(tt.slice(0, tt.length - 1))) return true;
    }
  }
  return false;
}

function isBroadSystemTopic(topicName, systemName) {
  // EVS already matched the system. TH / tehnohooldus headings = whole system section.
  const raw = String(topicName || '');
  if (/\bth\b/i.test(raw) || /tehnohoold/i.test(raw)) return true;
  if (!systemNameRelated(topicName, systemName)) return false;
  const t = norm(topicName);
  const s = norm(systemName);
  if (t.includes('susteemide') || t.includes('eriseadmete')) return true;
  if (t.length >= 24 && s.length >= 12 && (t.includes(s.slice(0, 18)) || s.includes(t.slice(0, 18)))) {
    return true;
  }
  return false;
}


async function main() {
  const systems = await db.query(`
    SELECT standard_system_id, evs_code, name FROM standard_systems
  `);
  const subsystems = await db.query(`
    SELECT ss.standard_subsystem_id, ss.standard_system_id, ss.name, s.evs_code
    FROM standard_subsystems ss
    JOIN standard_systems s ON s.standard_system_id = ss.standard_system_id
  `);
  const devices = await db.query(`
    SELECT d.standard_device_id, d.standard_subsystem_id, d.name, s.evs_code, s.standard_system_id
    FROM standard_devices d
    JOIN standard_subsystems ss ON ss.standard_subsystem_id = d.standard_subsystem_id
    JOIN standard_systems s ON s.standard_system_id = ss.standard_system_id
  `);
  const topics = await db.query(`
    SELECT topic_id, code, name FROM standard_activity_topics WHERE code IS NOT NULL AND code <> ''
  `);
  const activities = await db.query(`
    SELECT catalog_activity_id, topic_id, description
    FROM standard_catalog_activities
    WHERE topic_id IS NOT NULL
  `);

  const systemByEvs = new Map(systems.map((s) => [String(s.evs_code), s]));
  const subsByEvs = new Map();
  for (const row of subsystems) {
    const key = String(row.evs_code);
    if (!subsByEvs.has(key)) subsByEvs.set(key, []);
    subsByEvs.get(key).push(row);
  }
  const devsByEvs = new Map();
  for (const row of devices) {
    const key = String(row.evs_code);
    if (!devsByEvs.has(key)) devsByEvs.set(key, []);
    devsByEvs.get(key).push(row);
  }
  const actsByTopic = new Map();
  for (const row of activities) {
    if (!actsByTopic.has(row.topic_id)) actsByTopic.set(row.topic_id, []);
    actsByTopic.get(row.topic_id).push(row);
  }

  const report = {
    dryRun: DRY,
    linked: 0,
    byTarget: { system: 0, subsystem: 0, device: 0 },
    skippedTopics: [],
    linkedTopics: [],
    decisions: []
  };

  const planned = []; // { activityId, targetField, targetId, reason }

  for (const topic of topics) {
    const evs = String(topic.code);
    const system = systemByEvs.get(evs);
    if (!system) {
      report.skippedTopics.push({ topicId: topic.topic_id, evs, name: topic.name, reason: 'no-matching-standard-system' });
      continue;
    }
    if (DENY_EVS.has(evs)) {
      report.skippedTopics.push({ topicId: topic.topic_id, evs, name: topic.name, reason: 'deny-evs-polluted' });
      continue;
    }
    const denySubs = DENY_TOPIC_SUBSTR[evs] || [];
    if (denySubs.length && includesAny(topic.name, denySubs)) {
      report.skippedTopics.push({ topicId: topic.topic_id, evs, name: topic.name, reason: 'deny-topic-substr' });
      continue;
    }

    const topicActs = actsByTopic.get(topic.topic_id) || [];
    if (!topicActs.length) {
      report.skippedTopics.push({ topicId: topic.topic_id, evs, name: topic.name, reason: 'no-activities' });
      continue;
    }

    // Prefer: device → subsystem (only if NOT a broad system-title topic) → system
    let target = null;
    for (const rule of EXPLICIT_DEVICE) {
      if (rule.evs !== evs) continue;
      if (!includesAny(topic.name, rule.topicIncludes)) continue;
      const match = (devsByEvs.get(evs) || []).find((d) => includesAny(d.name, rule.deviceIncludes));
      if (match) {
        target = {
          field: 'standard_device_id',
          id: match.standard_device_id,
          label: match.name,
          level: 'device',
          reason: `explicit-device: ${rule.topicIncludes.join('|')} → ${match.name}`
        };
        break;
      }
    }

    const relatedToSystem = systemNameRelated(topic.name, system.name);
    const broadSystem = isBroadSystemTopic(topic.name, system.name);

    // Broad system titles (… TH) always stay on system level — never pin to one subsystem
    if (!target && broadSystem) {
      target = {
        field: 'standard_system_id',
        id: system.standard_system_id,
        label: system.name,
        level: 'system',
        reason: `broad-system-topic: "${topic.name}" → ${system.name}`
      };
    }

    if (!target && !relatedToSystem) {
      for (const rule of EXPLICIT_SUBSYSTEM) {
        if (rule.evs !== evs) continue;
        if (!includesAny(topic.name, rule.topicIncludes)) continue;
        const match = (subsByEvs.get(evs) || []).find((s) => includesAny(s.name, rule.subsystemIncludes));
        if (match) {
          target = {
            field: 'standard_subsystem_id',
            id: match.standard_subsystem_id,
            label: match.name,
            level: 'subsystem',
            reason: `explicit-subsystem: ${rule.topicIncludes.join('|')} → ${match.name}`
          };
          break;
        }
      }
    }

    // Specific subsystem when topic is clearly that subsystem (and not a broad system title)
    if (!target && relatedToSystem && !broadSystem) {
      for (const rule of EXPLICIT_SUBSYSTEM) {
        if (rule.evs !== evs) continue;
        if (!includesAny(topic.name, rule.topicIncludes)) continue;
        const match = (subsByEvs.get(evs) || []).find((s) => includesAny(s.name, rule.subsystemIncludes));
        if (match && (norm(topic.name).includes(norm(match.name).slice(0, 8)) || norm(match.name).includes(norm(topic.name).slice(0, 8)))) {
          target = {
            field: 'standard_subsystem_id',
            id: match.standard_subsystem_id,
            label: match.name,
            level: 'subsystem',
            reason: `explicit-subsystem-over-system: ${match.name}`
          };
          break;
        }
      }
    }

    if (!target && relatedToSystem) {
      target = {
        field: 'standard_system_id',
        id: system.standard_system_id,
        label: system.name,
        level: 'system',
        reason: `system-name-related: "${topic.name}" ~ "${system.name}"`
      };
    }

    if (!target) {
      for (const rule of EXPLICIT_SUBSYSTEM) {
        if (rule.evs !== evs) continue;
        if (!includesAny(topic.name, rule.topicIncludes)) continue;
        const match = (subsByEvs.get(evs) || []).find((s) => includesAny(s.name, rule.subsystemIncludes));
        if (match) {
          target = {
            field: 'standard_subsystem_id',
            id: match.standard_subsystem_id,
            label: match.name,
            level: 'subsystem',
            reason: `explicit-subsystem: ${rule.topicIncludes.join('|')} → ${match.name}`
          };
          break;
        }
      }
    }

    if (!target) {
      report.skippedTopics.push({
        topicId: topic.topic_id,
        evs,
        name: topic.name,
        reason: 'evs-match-but-not-confident'
      });
      continue;
    }

    report.linkedTopics.push({
      topicId: topic.topic_id,
      evs,
      name: topic.name,
      target: `${target.level}:${target.label}`,
      activities: topicActs.length,
      reason: target.reason
    });
    report.decisions.push({
      topic: topic.name,
      evs,
      level: target.level,
      target: target.label,
      reason: target.reason,
      activityCount: topicActs.length
    });

    for (const act of topicActs) {
      planned.push({
        activityId: act.catalog_activity_id,
        field: target.field,
        targetId: target.id,
        level: target.level,
        notes: target.reason
      });
    }
  }

  // Clear existing standard-scope links before insert (etalon rebuild)
  if (!DRY) {
    await db.query(`
      DELETE FROM standard_activity_links
      WHERE property_name IS NULL AND land_id IS NULL AND building_id IS NULL
        AND (standard_system_id IS NOT NULL OR standard_subsystem_id IS NOT NULL OR standard_device_id IS NOT NULL)
    `);
  }

  for (const row of planned) {
    report.linked += 1;
    report.byTarget[row.level] += 1;
    if (DRY) continue;
    await db.query(
      `
      INSERT INTO standard_activity_links (
        catalog_activity_id,
        standard_system_id,
        standard_subsystem_id,
        standard_device_id,
        notes
      ) VALUES (?, ?, ?, ?, ?)
      `,
      [
        row.activityId,
        row.field === 'standard_system_id' ? row.targetId : null,
        row.field === 'standard_subsystem_id' ? row.targetId : null,
        row.field === 'standard_device_id' ? row.targetId : null,
        row.notes.slice(0, 500)
      ]
    );
  }

  // Validation snapshot
  const validation = {
    systems: systems.length,
    topicsConsidered: topics.length,
    activitiesInTopics: activities.length,
    plannedLinks: planned.length,
    skippedTopics: report.skippedTopics.length,
    linkedTopics: report.linkedTopics.length
  };

  console.log(JSON.stringify({ validation, byTarget: report.byTarget, dryRun: DRY, decisions: report.decisions, skippedTopics: report.skippedTopics }, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
