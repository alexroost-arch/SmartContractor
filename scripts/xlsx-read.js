const fs = require('fs');
const { inflateRawSync } = require('zlib');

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

function parseZipEntries(buffer) {
  const entries = [];
  let offset = 0;
  while (offset < buffer.length - 4) {
    const sig = buffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compMethod = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const compData = buffer.subarray(dataStart, dataStart + compSize);
    const data = compMethod === 0 ? compData : inflateRawSync(compData);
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

function parseSheetRows(xml, shared, maxCols = 8) {
  const rows = [];
  const rowRegex = /<row[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const cells = new Array(maxCols).fill('');
    const cellRegex = /<c\b([^>/]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] || '';
      const ref = attrs.match(/r="([A-Z]+)(\d+)"/);
      if (!ref) continue;
      const col = colIndex(ref[1]);
      if (col < 0 || col >= maxCols) continue;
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

function readXlsxSheet(filePath, sheetName = 'xl/worksheets/sheet1.xml', maxCols = 8) {
  const data = fs.readFileSync(filePath);
  const entries = parseZipEntries(data);
  const sharedEntry = entries.find((e) => e.name === 'xl/sharedStrings.xml');
  const sheetEntry = entries.find((e) => e.name === sheetName);
  if (!sheetEntry) throw new Error(`${sheetName} not found in xlsx`);
  const shared = sharedEntry ? parseSharedStrings(sharedEntry.data.toString('utf8')) : [];
  return parseSheetRows(sheetEntry.data.toString('utf8'), shared, maxCols);
}

function extractPropertyNameFromTegevused(rows) {
  for (const row of rows.slice(0, 5)) {
    const label = String(row[0] || '').trim();
    const value = String(row[2] || row[1] || '').trim();
    if (label === 'Kinnistu aadress' && value) return value;
  }
  return null;
}

module.exports = {
  readXlsxSheet,
  extractPropertyNameFromTegevused
};
