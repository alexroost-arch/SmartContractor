/**
 * Import Excel "Tehnohoolduse teenuse paketid" into standard activity catalog.
 * Validates each activity cell and SPLITS combined multi-activity texts.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { inflateRawSync } = require('zlib');
const db = require('../db');

const XLSX = path.join(
  __dirname,
  '../inputs/Tehnohoolduse teenuse paketid (mai 2024)- koos (1).xlsx'
);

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

function colLetters(n) {
  let s = '';
  let x = n + 1;
  while (x > 0) {
    x -= 1;
    s = String.fromCharCode(65 + (x % 26)) + s;
    x = Math.floor(x / 26);
  }
  return s;
}

function parseZipCentral(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('EOCD not found');
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const cdCount = buffer.readUInt16LE(eocd + 10);
  const entries = [];
  let offset = cdOffset;
  for (let n = 0; n < cdCount; n += 1) {
    const compMethod = buffer.readUInt16LE(offset + 10);
    const compSize = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLen);
    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compData = buffer.subarray(dataStart, dataStart + compSize);
    const data =
      compMethod === 0 ? Buffer.from(compData) : inflateRawSync(compData);
    entries.push({ name, data });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function loadSheet(filePath) {
  const buffer = fs.readFileSync(filePath);
  const byName = Object.fromEntries(
    parseZipCentral(buffer).map((e) => [e.name, e.data.toString('utf8')])
  );
  const shared = [];
  const si = /<si>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = si.exec(byName['xl/sharedStrings.xml'] || ''))) {
    let text = '';
    const tr = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let tm;
    while ((tm = tr.exec(m[1]))) text += decodeXml(tm[1]);
    shared.push(text);
  }
  const sheet = byName['xl/worksheets/sheet1.xml'];
  const merges = [...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map((x) => x[1]);
  const grid = {};
  const rowRegex = /<row[^>]* r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  let maxRow = 1;
  let maxCol = 0;
  while ((rowMatch = rowRegex.exec(sheet))) {
    const cellRegex = /<c\b([^>/]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowMatch[2]))) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] || '';
      const ref = attrs.match(/r="([A-Z]+)(\d+)"/);
      if (!ref) continue;
      const addr = ref[1] + ref[2];
      const row = Number(ref[2]);
      const col = colIndex(ref[1]);
      maxRow = Math.max(maxRow, row);
      maxCol = Math.max(maxCol, col);
      const type = (attrs.match(/t="([^"]+)"/) || [])[1];
      const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
      const isMatch = body.match(/<is>([\s\S]*?)<\/is>/);
      let val = '';
      if (type === 'inlineStr' && isMatch) {
        val = [...isMatch[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
          .map((t) => decodeXml(t[1]))
          .join('');
      } else if (vMatch) {
        const raw = decodeXml(vMatch[1]);
        val = type === 's' ? shared[Number(raw)] || '' : raw;
      }
      grid[addr] = val;
    }
  }

  const filled = {};
  for (let r = 1; r <= maxRow; r += 1) {
    for (let c = 0; c <= maxCol; c += 1) {
      filled[`${c},${r}`] = grid[colLetters(c) + r] || '';
    }
  }
  for (const ref of merges) {
    const [a, b] = ref.split(':');
    const m1 = a.match(/([A-Z]+)(\d+)/);
    const m2 = b.match(/([A-Z]+)(\d+)/);
    const c1 = colIndex(m1[1]);
    const r1 = Number(m1[2]);
    const c2 = colIndex(m2[1]);
    const r2 = Number(m2[2]);
    const v = filled[`${c1},${r1}`] || '';
    for (let r = r1; r <= r2; r += 1) {
      for (let c = c1; c <= c2; c += 1) filled[`${c},${r}`] = v;
    }
  }

  function raw(c, r) {
    return String(grid[colLetters(c) + r] || '').replace(/\r/g, '').trim();
  }
  function F(c, r) {
    return String(filled[`${c},${r}`] || '').replace(/\r/g, '').trim();
  }

  return { maxRow, raw, F };
}

function normSpace(s) {
  return String(s || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanActivityText(s) {
  return normSpace(s)
    .replace(/^\*+\s*/, '')
    .replace(/^[-–—]\s+/, '')
    .replace(/^[a-zäöüõšž]\)\s*/i, '')
    .replace(/^\d+[.)]\s*/, '')
    .trim();
}

/**
 * Split a cell that may contain multiple activities.
 * Returns { parts: string[], method: string|null, suspicious: boolean }
 */
function splitActivities(text) {
  const original = String(text || '').replace(/\r/g, '');
  const trimmed = original.trim();
  if (!trimmed) return { parts: [], method: null, suspicious: false };

  // 1) Multiple star-bullets (same cell or newlines)
  const starChunks = trimmed
    .split(/(?:\n\s*)?\*(?=\s|\S)/)
    .map((p) => cleanActivityText(p))
    .filter(Boolean);
  // If text started with *, split yields empty first chunk — already cleaned.
  // Count how many * markers exist
  const starCount = (trimmed.match(/(^|\n)\s*\*|^\*/g) || []).length;
  const inlineStars = (trimmed.match(/\*\s+/g) || []).length;
  if (starCount >= 2 || (trimmed.startsWith('*') && inlineStars >= 2 && starChunks.length >= 2)) {
    // Prefer split by newline+* or by standalone *
    let parts = trimmed
      .split(/\n\s*\*\s*/)
      .map(cleanActivityText)
      .filter(Boolean);
    if (parts.length < 2) {
      parts = trimmed
        .split(/\*\s+/)
        .map(cleanActivityText)
        .filter(Boolean);
    }
    if (parts.length >= 2) {
      return { parts, method: 'star-bullets', suspicious: false };
    }
  }

  // 2) Letter list a) b) c) on separate lines or inline
  if (/(?:^|\n)\s*[a-zäöüõ]\)\s+/i.test(trimmed) || /\s[a-zäöüõ]\)\s+/i.test(trimmed)) {
    const parts = trimmed
      .split(/(?:^|\n|\s)(?=[a-zäöüõ]\))\s*/i)
      .map(cleanActivityText)
      .filter((p) => p && !/^[a-zäöüõ]\)$/i.test(p));
    if (parts.length >= 2) {
      return { parts, method: 'letter-list', suspicious: false };
    }
  }

  // 3) Numbered list 1. 2. or 1) 2) on new lines
  if (/(?:^|\n)\s*\d+[.)]\s+\S/.test(trimmed)) {
    const parts = trimmed
      .split(/(?:^|\n)\s*(?=\d+[.)]\s+)/)
      .map(cleanActivityText)
      .filter(Boolean);
    if (parts.length >= 2) {
      return { parts, method: 'numbered-list', suspicious: false };
    }
  }

  // 4) Multiple newline-separated lines each starting with * or -
  const lines = trimmed.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2) {
    const bulletLines = lines.filter((l) => /^(\*|-|–|—)\s+\S/.test(l));
    if (bulletLines.length >= 2 && bulletLines.length === lines.length) {
      return {
        parts: lines.map(cleanActivityText).filter(Boolean),
        method: 'line-bullets',
        suspicious: false
      };
    }
    // Mixed: several *-lines among prose — take each *-line as activity, keep non-bullet attached to previous?
    if (bulletLines.length >= 2) {
      const parts = [];
      let buf = '';
      for (const line of lines) {
        if (/^(\*|-|–|—)\s+\S/.test(line)) {
          if (buf) parts.push(cleanActivityText(buf));
          buf = line;
        } else {
          buf = buf ? `${buf} ${line}` : line;
        }
      }
      if (buf) parts.push(cleanActivityText(buf));
      if (parts.length >= 2) {
        return { parts, method: 'mixed-bullets', suspicious: true };
      }
    }
  }

  // 5) Suspicious: two long sentences both starting with Kontrolli/Kontrollitakse separated by "; " or ". *"
  const ctrlParts = trimmed.split(/\s*;\s*(?=(?:\*)?\s*Kontroll)/i).map(cleanActivityText).filter(Boolean);
  if (ctrlParts.length >= 2 && ctrlParts.every((p) => p.length > 40)) {
    return { parts: ctrlParts, method: 'semicolon-kontrolli', suspicious: true };
  }

  return { parts: [cleanActivityText(trimmed)], method: null, suspicious: false };
}

function isSectionCode(code) {
  return /^\d{3}$/.test(code) && code.endsWith('0');
}

function isEvsCode(code) {
  return /^\d{2,4}$/.test(code);
}

function topicLabel(evsName, c, d) {
  const bits = [c, d].map(normSpace).filter(Boolean);
  if (!bits.length) return normSpace(evsName) || 'Üldine';
  return bits.join(' — ');
}

async function main() {
  if (!fs.existsSync(XLSX)) throw new Error(`Missing ${XLSX}`);
  const { maxRow, raw, F } = loadSheet(XLSX);

  // Clear catalog
  await db.query('DELETE FROM standard_catalog_activity_packages');
  await db.query('DELETE FROM standard_catalog_activities');
  await db.query('DELETE FROM standard_activity_topics');
  await db.query('DELETE FROM standard_activity_groups');

  const report = {
    source: path.basename(XLSX),
    rowsScanned: 0,
    groups: 0,
    topics: 0,
    activities: 0,
    splitCells: 0,
    splitInto: 0,
    skippedHeaders: 0,
    skippedEmpty: 0,
    suspiciousSplits: [],
    splitExamples: [],
    unsplitSuspicious: []
  };

  const groupIds = new Map(); // code -> id
  const topicIds = new Map(); // key -> id
  let currentGroupCode = null;
  let currentGroupId = null;
  let currentEvs = null;
  let currentEvsName = null;
  let sortGroup = 0;
  let sortTopic = 0;
  let sortAct = 0;

  async function ensureGroup(code, name) {
    const key = code || `name:${name}`;
    if (groupIds.has(key)) {
      currentGroupCode = code;
      currentGroupId = groupIds.get(key);
      return currentGroupId;
    }
    sortGroup += 10;
    const res = await db.query(
      `INSERT INTO standard_activity_groups (code, name, sort_order) VALUES (?, ?, ?)`,
      [code, name, sortGroup]
    );
    const id = Number(res.insertId);
    groupIds.set(key, id);
    report.groups += 1;
    currentGroupCode = code;
    currentGroupId = id;
    return id;
  }

  async function ensureTopic(groupId, code, name) {
    const key = `${groupId}|${code || ''}|${name}`;
    if (topicIds.has(key)) return topicIds.get(key);
    sortTopic += 10;
    const res = await db.query(
      `INSERT INTO standard_activity_topics (group_id, code, name, sort_order) VALUES (?, ?, ?, ?)`,
      [groupId, code, name, sortTopic]
    );
    const id = Number(res.insertId);
    topicIds.set(key, id);
    report.topics += 1;
    return id;
  }

  async function insertActivity({ groupId, topicId, description, excelRow, splitIndex, freq }) {
    sortAct += 10;
    const res = await db.query(
      `
      INSERT INTO standard_catalog_activities
        (group_id, topic_id, description, source_excel_row, split_index, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        topicId ? null : groupId,
        topicId || null,
        description,
        excelRow,
        splitIndex,
        sortAct
      ]
    );
    const id = Number(res.insertId);
    report.activities += 1;
    for (const [packageKey, frequencyText] of Object.entries(freq)) {
      if (!frequencyText) continue;
      await db.query(
        `
        INSERT INTO standard_catalog_activity_packages
          (catalog_activity_id, package_key, frequency_text)
        VALUES (?, ?, ?)
        `,
        [id, packageKey, frequencyText.slice(0, 500)]
      );
    }
  }

  for (let r = 3; r <= maxRow; r += 1) {
    const Araw = raw(0, r);
    const Braw = raw(1, r);
    const Craw = raw(2, r);
    const Draw = raw(3, r);
    const Eraw = raw(4, r);
    const A = F(0, r);
    const B = F(1, r);
    const C = F(2, r);
    const D = F(3, r);
    let E = Eraw || ''; // prefer raw E to avoid section-title merge pollution
    // If E only exists via fill from horizontal section merge, raw is empty — skip
    const Ff = F(5, r);
    const G = F(6, r);
    let H = F(7, r);
    const I = F(8, r);
    if (I && (!H || H === I)) H = I;
    else if (I && H && I !== H && H.length < 5) H = `${H} ${I}`.trim();

    report.rowsScanned += 1;

    // New EVS code on this row
    if (Araw && isEvsCode(Araw)) {
      currentEvs = Araw;
      currentEvsName = Braw || B || Araw;

      if (isSectionCode(Araw)) {
        // Section / group header
        const title = Braw || B || Araw;
        // If no real activity (E raw empty OR E equals title), only create group
        const eClean = cleanActivityText(Eraw);
        const isHeaderOnly =
          !Eraw ||
          eClean === cleanActivityText(title) ||
          eClean === cleanActivityText(B);
        await ensureGroup(Araw, title);
        currentEvs = Araw;
        currentEvsName = title;
        if (isHeaderOnly) {
          report.skippedHeaders += 1;
          continue;
        }
      } else {
        // Leaf EVS — ensure parent group (xx0)
        const parent = `${Araw.slice(0, -1)}0`;
        if (!groupIds.has(parent) && !groupIds.has(currentGroupCode || '')) {
          // create synthetic group from parent code if missing
          if (isEvsCode(parent)) {
            await ensureGroup(parent, `EVS ${parent}`);
          } else if (!currentGroupId) {
            await ensureGroup(null, 'Määramata');
          }
        } else if (groupIds.has(parent)) {
          currentGroupId = groupIds.get(parent);
          currentGroupCode = parent;
        } else if (!currentGroupId) {
          await ensureGroup(parent, `EVS ${parent}`);
        }
      }
    }

    if (!currentGroupId) {
      // bootstrap if file starts with non-section
      if (Araw && isEvsCode(Araw) && !isSectionCode(Araw)) {
        const parent = `${Araw.slice(0, -1)}0`;
        await ensureGroup(parent, `EVS ${parent}`);
      }
    }

    if (!Eraw) {
      report.skippedEmpty += 1;
      continue;
    }

    // Skip if E is just the section title repeated
    if (
      currentEvsName &&
      cleanActivityText(Eraw) === cleanActivityText(currentEvsName) &&
      isSectionCode(currentEvs || '')
    ) {
      report.skippedHeaders += 1;
      continue;
    }

    if (!currentGroupId) {
      await ensureGroup('000', 'Määramata');
    }

    const tName = topicLabel(currentEvsName || B || 'Teema', C, D);
    const topicId = await ensureTopic(currentGroupId, currentEvs, tName);

    const split = splitActivities(Eraw);
    if (split.parts.length > 1) {
      report.splitCells += 1;
      report.splitInto += split.parts.length;
      if (report.splitExamples.length < 25) {
        report.splitExamples.push({
          row: r,
          evs: currentEvs,
          method: split.method,
          count: split.parts.length,
          preview: split.parts.map((p) => p.slice(0, 80))
        });
      }
      if (split.suspicious) {
        report.suspiciousSplits.push({
          row: r,
          evs: currentEvs,
          method: split.method,
          count: split.parts.length,
          original: Eraw.slice(0, 160)
        });
      }
    } else {
      // Flag cells that look dense but weren't split
      const starCount = (Eraw.match(/\*/g) || []).length;
      if (starCount >= 2 && Eraw.length > 120) {
        report.unsplitSuspicious.push({
          row: r,
          evs: currentEvs,
          reason: 'multiple-stars-unsplit',
          preview: Eraw.slice(0, 160)
        });
      }
    }

    const freq = {
      min1: normSpace(Ff) || null,
      min2: normSpace(G) || null,
      base: normSpace(H) || null
    };

    for (let i = 0; i < split.parts.length; i += 1) {
      const description = split.parts[i];
      if (!description) continue;
      await insertActivity({
        groupId: currentGroupId,
        topicId,
        description,
        excelRow: r,
        splitIndex: split.parts.length > 1 ? i + 1 : null,
        freq
      });
    }
  }

  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
