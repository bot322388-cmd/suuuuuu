// Parses supported student roster workbooks and maps rows to student records.
const zlib = require('zlib');
const { normalizeClassName } = require('./classSection');

function decodeXml(value) {
  return String(value || '').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key === 'amp') return '&';
    if (key === 'lt') return '<';
    if (key === 'gt') return '>';
    if (key === 'quot') return '"';
    if (key === 'apos') return "'";
    const number = key.startsWith('#x') ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return Number.isFinite(number) ? String.fromCodePoint(number) : match;
  });
}

function zipFiles(buffer) {
  const files = new Map();
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('This is not a supported Excel workbook.');
  const count = buffer.readUInt16LE(end + 10);
  if (count > 2000) throw new Error('The workbook contains too many files to import safely.');
  let offset = buffer.readUInt32LE(end + 16);
  let expandedBytes = 0;
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('The workbook is damaged.');
    const method = buffer.readUInt16LE(offset + 10);
    const packedSize = buffer.readUInt32LE(offset + 20);
    const expandedSize = buffer.readUInt32LE(offset + 24);
    expandedBytes += expandedSize;
    if (expandedBytes > 20 * 1024 * 1024) throw new Error('The expanded workbook exceeds the 20 MB safety limit.');
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const packed = buffer.subarray(start, start + packedSize);
    if (name && !name.endsWith('/')) {
      if (method === 0) files.set(name, packed);
      else if (method === 8) files.set(name, zlib.inflateRawSync(packed));
      else throw new Error('This workbook uses an unsupported compression format.');
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

function xmlTextRuns(xml) {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1]));
}

function parseXlsx(buffer) {
  const files = zipFiles(buffer);
  const sharedXml = files.get('xl/sharedStrings.xml')?.toString('utf8') || '';
  const shared = [...sharedXml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((m) => xmlTextRuns(m[1]).join(''));
  const sheetPath = [...files.keys()].find((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  if (!sheetPath) throw new Error('No worksheet was found in the workbook.');
  const sheet = files.get(sheetPath).toString('utf8');
  const rows = [...sheet.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)].map((rowMatch) => {
    const row = [];
    for (const cell of rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const reference = cell[1].match(/\br="([A-Z]+)\d+"/);
      if (!reference) continue;
      const column = [...reference[1]].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;
      const type = cell[1].match(/\bt="([^"]+)"/); const value = cell[2].match(/<v>([\s\S]*?)<\/v>/);
      const inline = cell[2].match(/<is>([\s\S]*?)<\/is>/);
      row[column] = type?.[1] === 's' ? (shared[Number(value?.[1])] || '') : inline ? xmlTextRuns(inline[1]).join('') : decodeXml(value?.[1] || '');
    }
    return row.map((value) => value ?? '');
  });
  return rows;
}

function parseWorkbook(buffer, originalName) {
  const extension = String(originalName || '').toLowerCase().split('.').pop();
  if (extension === 'xls') {
    const xml = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
    if (/^<\?xml[\s\S]*<Workbook\b/i.test(xml) || /^<Workbook\b/i.test(xml)) {
      const table = xml.match(/<Table\b[^>]*>([\s\S]*?)<\/Table>/i)?.[1];
      if (!table) throw new Error('The .xls workbook does not contain a readable worksheet.');
      return [...table.matchAll(/<Row\b[^>]*>([\s\S]*?)<\/Row>/gi)].map((rowMatch) => {
        const row = [];
        let next = 0;
        for (const cell of rowMatch[1].matchAll(/<Cell\b([^>]*)>([\s\S]*?)<\/Cell>/gi)) {
          const index = cell[1].match(/\bIndex="(\d+)"/i);
          if (index) next = Number(index[1]) - 1;
          const value = cell[2].match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
          row[next] = decodeXml(value?.[1] || '').replace(/<[^>]*>/g, '');
          next += 1;
        }
        return row.map((value) => value ?? '');
      });
    }
    throw new Error('This binary .xls workbook cannot be read by this server build. Open it in Excel and save as .xlsx, or export it as Excel 2003 XML.');
  }
  if (extension !== 'xlsx') throw new Error('Upload an .xlsx or .xls workbook.');
  return parseXlsx(buffer);
}

function normalizeHeader(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function rowsToStudents(rows) {
  if (!rows.length) throw new Error('The workbook has no rows.');
  const headers = rows[0].map(normalizeHeader);
  const findColumn = (aliases) => headers.findIndex((header) => aliases.includes(header));
  const columns = {
    symbolNumber: findColumn(['symbolnumber', 'symbolno', 'symbol']),
    studentName: findColumn(['studentname', 'name', 'fullname']),
    rollNumber: findColumn(['rollnumber', 'rollno', 'roll']),
    class: findColumn(['class', 'classname', 'grade']),
    section: findColumn(['section', 'sectionname']),
  };
  const missing = Object.entries(columns).filter(([key, index]) => !['section', 'rollNumber'].includes(key) && index < 0).map(([key]) => key);
  if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}.`);
  return rows.slice(1).map((row, index) => ({
    rowNumber: index + 2,
    symbolNumber: String(row[columns.symbolNumber] || '').trim().toUpperCase(),
    studentName: String(row[columns.studentName] || '').trim().replace(/\s+/g, ' '),
    rollNumber: String(row[columns.rollNumber] || '').trim(),
    class: normalizeClassName(row[columns.class]),
    section: columns.section < 0 ? '' : String(row[columns.section] || '').trim().toUpperCase().replace(/^SECTION\s*/i, ''),
  })).filter((record) => record.symbolNumber || record.studentName || record.rollNumber || record.class || record.section);
}

module.exports = { parseWorkbook, rowsToStudents };
