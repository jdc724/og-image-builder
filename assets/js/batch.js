// Reads a pasted or saved spreadsheet, and packs files into a zip. Nothing here touches the page.
import { COLUMNS } from './data.js';

/** Reads comma or tab separated text, with quoted cells. Returns rows of cells. */
export function readTable(text) {
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const first = text.split('\n', 1)[0];
  const mark = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') ((cell += '"'), i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark || c === '\n') {
      rows.at(-1).push(cell.trim());
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows.filter((r) => r.some(Boolean));
}

const ALSO = {
  title: ['page title', 'headline', 'quote', 'name of page'],
  label: ['small line', 'category', 'eyebrow', 'section'],
  text: ['description', 'supporting line', 'subtitle', 'summary', 'time and place'],
  mark: ['highlight', 'words to highlight'],
  points: ['list', 'items'],
  figure: ['number', 'statistic'],
  name: ['author', 'speaker'],
  role: ['job title'],
  date: ['event date'],
  url: ['page address', 'link', 'page', 'web address'],
  file: ['file name', 'filename', 'slug'],
  alt: ['alt text', 'image description'],
};
/** "3/18/2027" and "2027-03-18" both work. Anything else comes back unchanged. */
export const readDate = (s) => {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : s;
};

/** Turns pasted text into pages. A list with no header row is read as one title on each line. */
export function readPages(text) {
  const rows = readTable(text);
  if (!rows.length) return { pages: [], ignored: [] };
  const known = (h) => {
    const k = h.toLowerCase().replace(/[_-]+/g, ' ').trim();
    return COLUMNS.find((c) => c === k || ALSO[c].includes(k));
  };
  const heads = rows[0].map(known);
  if (!heads.includes('title')) {
    const titles = text
      .split(/\r\n?|\n/)
      .map((t) => t.trim())
      .filter(Boolean);
    const table = rows[0].length > 1 && rows.every((r) => r.length === rows[0].length) && rows.length > 1;
    return table
      ? { pages: [], ignored: [], noTitle: true }
      : { pages: titles.map((title) => ({ title })), ignored: [] };
  }
  const pages = rows.slice(1).map((r) => {
    const page = {};
    heads.forEach((h, i) => {
      if (h && r[i])
        page[h] = h === 'date' ? readDate(r[i]) : h === 'points' ? r[i].replace(/\s*[;|]\s*/g, '\n') : r[i];
    });
    return page;
  });
  return { pages, ignored: rows[0].filter((h, i) => h && !heads[i]) };
}

export const toCsv = (rows) =>
  // a leading = + - or @ would run as a formula when the file is opened in a spreadsheet
  `\ufeff${rows
    .map((r) =>
      r
        .map(
          (c) =>
            `"${String(c ?? '')
              .replace(/^(?=[=+\-@\t])/, "'")
              .replace(/"/g, '""')}"`,
        )
        .join(','),
    )
    .join('\r\n')}\r\n`;

/* ---------- zip, without compression because images are already compressed ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (bytes) => {
  let c = ~0;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};
/** files: [[name, Uint8Array]]. Returns the pieces of a zip file, ready for a Blob. */
export function zip(files, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const index = [];
  let at = 0;
  for (const [name, data] of files) {
    const label = new TextEncoder().encode(name);
    const shared = new DataView(new ArrayBuffer(26));
    [
      [0, 20],
      [2, 0x800],
      [4, 0],
      [6, time],
      [8, day],
    ].forEach(([o, v]) => shared.setUint16(o, v, true));
    [
      [10, crc32(data)],
      [14, data.length],
      [18, data.length],
    ].forEach(([o, v]) => shared.setUint32(o, v, true));
    shared.setUint16(22, label.length, true);
    const common = new Uint8Array(shared.buffer);
    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), common, label, data);
    const rest = new DataView(new ArrayBuffer(14));
    rest.setUint32(10, at, true);
    index.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), common, new Uint8Array(rest.buffer), label);
    at += 30 + label.length + data.length;
  }
  const size = index.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return [...parts, ...index, new Uint8Array(end.buffer)];
}
