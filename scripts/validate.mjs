// Checks the design data, color sets, list reading, meta tags, zip files and internal links. No browser needed.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPages, toCsv, zip } from '../assets/js/batch.js';
import { colorsOf, dateParts, findMark } from '../assets/js/card.js';
import { contrast, readHex } from '../assets/js/color.js';
import { BRAND, DESIGN, EXAMPLES, FIELDS, LAYOUTS, PALETTES, PATTERNS, SCHEMES } from '../assets/js/data.js';
import { metaTags, pageOf, slug, suggestAlt } from '../assets/js/share.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// color sets, and 3,000 made-up brands: flat backgrounds must always get readable words
assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 1e-9);
assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
assert.equal(readHex('ABC'), '#aabbcc');
assert.equal(readHex('#12'), null);
assert.equal(new Set(PALETTES.map((p) => p[0])).size, PALETTES.length);
for (const [name, bg, ink, accent, extra] of PALETTES) {
  assert.equal(readHex(extra), extra, name);
  assert.ok(contrast(bg, ink) >= 4.5 && contrast(bg, accent) >= 4.5, `${name}: words are hard to read`);
}
let seed = 7;
const color = () => `#${((seed = (seed * 48271) % 2147483647) % 0x1000000).toString(16).padStart(6, '0')}`;
for (let i = 0; i < 3000; i++) {
  const brand = { ...BRAND, bg: color(), ink: color(), accent: color(), extra: color() };
  for (const [scheme] of SCHEMES) {
    const c = colorsOf(brand, scheme, true);
    assert.ok(contrast(c.ink, c.end) >= 4.5 && contrast(c.label, c.end) >= 4.5, 'blended background');
    assert.ok(
      contrast(c.ink, c.bg) >= 4.5 && contrast(c.label, c.bg) >= 4.5,
      JSON.stringify({ brand, scheme }),
    );
  }
}

// layouts and examples
for (const l of LAYOUTS) for (const f of l.fields) assert.ok(FIELDS[f], `${l.id}: unknown field ${f}`);
for (const [name, d] of EXAMPLES) {
  assert.ok(LAYOUTS.some((l) => l.id === d.layout) && PATTERNS.some(([p]) => p === d.pattern), name);
  assert.ok(d.title.length <= FIELDS.title.max, `${name}: title is too long`);
}
assert.deepEqual(
  new Set(EXAMPLES.map(([, d]) => d.layout)).size,
  LAYOUTS.length,
  'one example for each layout',
);

// words
assert.deepEqual(
  [...findMark(['Help to quit, on', 'your schedule'], 'On your')],
  [
    [0, [14, 16]],
    [1, [0, 4]],
  ],
);
assert.equal(findMark(['Help'], 'nope').size, 0);
const event = { ...DESIGN, ...EXAMPLES.find(([, d]) => d.layout === 'event')[1] };
assert.equal(dateParts('2027-03-18').weekday, 'Thursday');
assert.equal(dateParts('soon'), null);
assert.match(
  suggestAlt(event, BRAND),
  /^Free class\. Food safety for home bakers\. Thursday, March 18, 2027, 6:00 pm/,
);
assert.equal(slug('¿Qué es la gripe?'), 'que-es-la-gripe');
assert.equal(slug('流感'), 'sharing-image');
const risky = { ...DESIGN, title: 'Salt & "sugar" <b>', url: 'https://example.org/a' };
const tags = metaTags(pageOf(risky, BRAND));
assert.match(tags, /og:title" content="Salt &amp; &quot;sugar&quot; &lt;b&gt;"/);
assert.match(tags, /og:image" content="https:\/\/example\.org\/images\/salt-sugar-b\.png"/);

// lists
assert.equal(readPages('title,list\nCool,One; Two').pages[0].points, 'One\nTwo');
assert.deepEqual(readPages('title,text\n"Flu, and ""you""","Line one\nline two"\n\n').pages, [
  { title: 'Flu, and "you"', text: 'Line one\nline two' },
]);
assert.deepEqual(readPages('Page title\tEvent date\tOwner\nClass\t3/8/2027\tSam'), {
  pages: [{ title: 'Class', date: '2027-03-08' }],
  ignored: ['Owner'],
});
assert.deepEqual(readPages('Flu shots, now open\nWell water').pages, [
  { title: 'Flu shots, now open' },
  { title: 'Well water' },
]);
assert.ok(readPages('a,b\nc,d').noTitle);
assert.match(toCsv([['=1+1']]), /"'=1\+1"/);

// zip: the directory must point at each file
const bytes = Buffer.concat(
  zip([
    ['a.txt', Buffer.from('hello')],
    ['b/é.txt', Buffer.from('there')],
  ]),
);
assert.equal(bytes.readUInt32LE(14), 0x3610a686, 'checksum of "hello"');
const end = bytes.length - 22;
assert.equal(bytes.readUInt16LE(end + 10), 2);
const directory = bytes.readUInt32LE(end + 16);
assert.equal(bytes.readUInt32LE(directory), 0x02014b50);
assert.equal(directory + bytes.readUInt32LE(end + 12), end);

// pages
const files = ['index.html', 'guide/index.html'];
const text = new Map(files.map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]));
for (const [file, html] of text) {
  const description = html.match(/<meta name="description" content="(.*?)"/)[1];
  assert.ok(description.length <= 175, `${file}: description is too long`);
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g))
    JSON.parse(json);
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^https?:/.test(href)) continue;
    const [path, hash] = href.split('#');
    let target = path ? normalize(join(dirname(file), path)) : file;
    if (existsSync(join(ROOT, target)) && statSync(join(ROOT, target)).isDirectory())
      target = join(target, 'index.html');
    assert.ok(existsSync(join(ROOT, target)), `${file}: broken link ${href}`);
    if (hash)
      assert.match(text.get(target), new RegExp(`id="(v-)?${hash}"`), `${file}: no section for ${href}`);
  }
}
console.log('Colors, layouts, lists, tags, zip files and links are valid.');
