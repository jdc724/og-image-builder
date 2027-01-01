// The pages: editor, brand, many pages and saved images.
import { H, W, colorsOf, draw, fontOf, layoutOf, swatch } from './card.js';
import { contrast, mix, readHex } from './color.js';
import {
  BRAND,
  COLUMNS,
  DESIGN,
  EXAMPLES,
  FIELDS,
  FIELD_NAMES,
  FONTS,
  LAYOUTS,
  MARKS,
  PALETTES,
  PATTERNS,
  SCHEMES,
  TONES,
} from './data.js';
import { pattern } from './pattern.js';
import { readPages, toCsv, zip } from './batch.js';
import { check, esc, isUrl, metaTags, pageOf, slug } from './share.js';
import * as store from './store.js';

const $ = (id) => document.getElementById(id);
const say = (text) => {
  $('say').textContent = '';
  setTimeout(() => ($('say').textContent = text), 50);
};
const later = (work, ms) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(work, ms, ...args);
  };
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

let brand = { ...BRAND };
let design = { ...DESIGN };
const art = { logo: null, photo: null, sample: null };

/* ---------- pictures, fonts and files ---------- */
const picture = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This file could not be opened as a picture. Try a PNG or JPEG.'));
    img.src = src;
  });
const asDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('This file could not be read.'));
    reader.readAsDataURL(blob);
  });
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Shrinks big pictures so they save quickly. Redrawing also drops location data from photos. */
async function readPicture(file, { most, type }) {
  if (file.type === 'image/svg+xml') {
    // some browsers can't draw an SVG without a width and height
    const svg = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement;
    const box = svg
      .getAttribute('viewBox')
      ?.split(/[\s,]+/)
      .map(Number);
    if (
      box?.length === 4 &&
      !(parseFloat(svg.getAttribute('width')) > 0 && !/%/.test(svg.getAttribute('width')))
    ) {
      svg.setAttribute('width', box[2]);
      svg.setAttribute('height', box[3]);
    }
    file = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
  }
  const img = await picture(await asDataUrl(file));
  const svg = file.type === 'image/svg+xml';
  const [w, h] = [img.naturalWidth || 300, img.naturalHeight || 150];
  const scale = svg ? Math.min(4, most / Math.max(w, h)) : Math.min(1, most / Math.max(w, h));
  const canvas = canvasOf(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(type, 0.88);
}

let ownFont;
async function useOwnFont(data) {
  if (!data) return;
  const face = new FontFace('Brand font', await (await fetchData(data)).arrayBuffer());
  await face.load();
  if (ownFont) document.fonts.delete(ownFont);
  document.fonts.add((ownFont = face));
}
// fetch() of a data address is blocked by some site policies, so decode it here
const fetchData = async (url) => {
  const [head, body] = url.split(',');
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], {
    type: head.slice(5).split(';')[0],
  });
};
/** Canvas text doesn't wait for fonts, so load the ones these words need. */
async function fontsFor(b, ...texts) {
  const { family } = fontOf(b);
  const text = `${texts.join(' ')} ${b.name}…0123456789`;
  await document.fonts.load(`700 40px "${family}"`, text).catch(() => {});
}
const wordsOf = (d) =>
  [d.label, d.title, d.text, d.figure, d.name, d.role, 'JanuryFebMchApilMyJgstSpemOcobNvDWdhfM'].join(' ');

function save(name, blob) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const toBlob = (canvas, ext) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('This browser could not make the file.'))),
      ext === 'jpg' ? 'image/jpeg' : 'image/png',
      0.9,
    ),
  );
const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1e6).toFixed(1)} MB`);

function paint(canvas, d, { b = brand, assets = art, measure = false } = {}) {
  return draw(canvas.getContext('2d', { willReadFrequently: measure }), d, b, assets, {
    scale: canvas.width / W,
    measure,
  });
}
function preview(d, options, w = 600) {
  const canvas = canvasOf(w, (w * H) / W);
  canvas.setAttribute('aria-hidden', 'true');
  paint(canvas, d, options);
  return canvas;
}

/* ---------- editor ---------- */
const radios = (name, items, render) =>
  items
    .map(
      ([id, label]) =>
        `<label><input type="radio" name="${name}" value="${id}">${render?.(id) ?? ''}${label}</label>`,
    )
    .join('');
$('layouts').innerHTML = LAYOUTS.map(
  (l) =>
    `<label><input type="radio" name="layout" value="${l.id}"><canvas width="360" height="189" aria-hidden="true"></canvas><b>${l.name}</b></label>`,
).join('');
$('schemes').innerHTML = radios('scheme', SCHEMES, (id) => `<i data-scheme="${id}"></i>`);
$('patterns').innerHTML = radios(
  'pattern',
  PATTERNS,
  () => '<canvas width="144" height="144" aria-hidden="true"></canvas>',
);
$('marks').innerHTML = radios('markStyle', MARKS);
$('tones').innerHTML = radios('tone', TONES);
const CHOICES = {
  layout: 'layouts',
  scheme: 'schemes',
  pattern: 'patterns',
  markStyle: 'marks',
  tone: 'tones',
};

const inputs = {
  'f-alt': 'alt',
  'f-url': 'url',
  'f-page-title': 'pageTitle',
  'f-page-text': 'pageText',
  'f-image-url': 'imageUrl',
  'f-type': 'type',
  'f-x': 'x',
  'f-y': 'y',
  'f-zoom': 'zoom',
  'f-shade': 'shade',
  'f-mark': 'mark',
};
let extension = 'png';

/** Shows the fields this layout uses. Words typed for another layout are kept. */
function showFields() {
  const layout = layoutOf(design);
  $('fields').innerHTML = layout.fields
    .map((f) => {
      const { label, max, hint, long, type = 'text' } = FIELDS[f];
      const name = FIELD_NAMES[layout.id]?.[f] ?? label;
      const common = `id="f-${f}" data-field="${f}"${max ? ` maxlength="${f === 'title' && layout.id === 'quote' ? 220 : max}"` : ''}${hint ? ` aria-describedby="h-${f}"` : ''}`;
      return `<div class="f"><label for="f-${f}">${name}</label>${
        long
          ? `<textarea ${common} rows="${FIELDS[f].lines ? 4 : 2}">${esc(design[f])}</textarea>`
          : `<input ${common} type="${type}" autocomplete="off" value="${esc(design[f])}">`
      }${hint ? `<p class="hint" id="h-${f}">${hint}</p>` : ''}</div>`;
    })
    .join('');
}
function showControls() {
  const layout = layoutOf(design);
  for (const name of Object.keys(CHOICES))
    for (const r of document.querySelectorAll(`input[name=${name}]`)) r.checked = r.value === design[name];
  $('photo').hidden = !layout.photo && !layout.portrait;
  $('h-photo').textContent = layout.portrait ? 'Portrait (optional)' : 'Photo';
  $('photo-pick').textContent = design.photo ? 'Choose another photo' : 'Choose a photo';
  $('photo-off').hidden = !design.photo;
  $('photo-moves').hidden = !layout.photo && !design.photo;
  $('w-shade').hidden = layout.id !== 'cover';
  $('w-flip').hidden = !['side', 'arch'].includes(layout.id);
  $('w-tone').hidden = !layout.photo && !design.photo;
  $('f-blend').checked = design.blend;
  $('layout-use').textContent = `${layout.name}: ${layout.use.toLowerCase()}.`;
  $('f-flip').checked = design.flip;
  $('w-pattern').hidden = !takesPattern(layout);
  $('remix').hidden = ['none', 'edge'].includes(design.pattern);
  $('undo').hidden = !past.length;
  for (const [id, key] of Object.entries(inputs)) if (!(design[key] === null)) $(id).value = design[key];
  for (const [id] of SCHEMES)
    document.querySelector(`[data-scheme=${id}]`).style.background = colorsOf(brand, id).bg;
  for (const b of document.querySelectorAll('#quick [data-set]')) {
    const set = setOf(b.dataset.set);
    b.setAttribute('aria-pressed', String(Boolean(set) && COLORS.every(([k], i) => set[i] === brand[k])));
  }
  showTheme();
}
const takesPattern = (layout) => layout.room || ['home', 'panel'].includes(layout.id);

/* ---------- the site wears the brand ---------- */
/** Steps a color toward another until it passes a test. */
const until = (color, toward, test) => {
  let now = color;
  for (let share = 0.04; share <= 1 && !test(now); share += 0.04) now = mix(color, toward, share);
  return now;
};
let wearing = '';
function showTheme() {
  const kind = ['none', 'edge'].includes(design.pattern) ? 'quilt' : design.pattern;
  const key = [brand.bg, brand.accent, brand.extra, kind, design.seed].join();
  if (key === wearing) return;
  wearing = key;
  // a pale brand lends the page one of its darker colors instead
  const dark = (least) => (c) => contrast(c, '#ffffff') > least;
  const base = dark(3.5)(brand.bg) ? brand.bg : ([brand.accent, brand.extra].find(dark(3)) ?? brand.ink);
  const stage = until(base, '#000000', (c) => contrast(c, '#ffffff') >= 10);
  const strong = until(base, '#000000', (c) => contrast(c, '#ffffff') >= 6.5);
  const pale = until(base, '#ffffff', (c) => contrast(c, '#131112') >= 9);
  // white words sit on this artwork, so every color in it keeps at least 6 to 1 with white
  const faint = (c, share) => until(mix(stage, c, share), stage, (x) => contrast(x, '#ffffff') >= 6);
  const tones = {
    1: faint(brand.bg, 0.55),
    2: faint('#ffffff', 0.05),
    3: faint(brand.extra, 0.22),
    4: faint(brand.accent, 0.1),
  };
  tones.a = tones[1];
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = stage;
  ctx.fillRect(0, 0, W, H);
  pattern(ctx, kind, W, tones, stage, design.seed);
  const look = {
    '--stage': stage,
    '--pop': until(brand.accent, '#ffffff', (c) => contrast(c, stage) >= 7),
    '--acc': `light-dark(${strong}, ${pale})`,
    '--art': `url(${canvas.toDataURL('image/png')})`,
  };
  for (const [name, value] of Object.entries(look)) document.documentElement.style.setProperty(name, value);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', stage);
  try {
    localStorage.setItem('og-image-builder-theme', JSON.stringify(look));
  } catch {
    // no room or not allowed: the colors are worked out again next time
  }
}

let drawing = 0;
async function refresh() {
  const turn = ++drawing;
  await fontsFor(brand, wordsOf(design));
  if (turn !== drawing) return;
  const report = paint($('card'), design, { measure: true });
  const page = pageOf(design, brand, extension);
  // fields that follow the image until someone types in them
  for (const [id, key, value] of [
    ['f-alt', 'alt', page.alt],
    ['f-page-title', 'pageTitle', page.title],
    ['f-page-text', 'pageText', page.text],
    ['f-image-url', 'imageUrl', page.image],
  ]) {
    if (design[key] === null) $(id).value = value;
    document.querySelector(`[data-auto=${key}]`).hidden = design[key] === null;
  }
  $('card').setAttribute('aria-label', `Your image. ${page.alt}`);
  showTags(page);
  showShared(page);
  showChecks(report);
  finish(report);
  thumbnails();
}
function showTags(page) {
  const scale = Number($('f-size').value);
  $('tags').textContent = metaTags(page, { width: W * scale, height: H * scale });
}
function showShared(page) {
  const card = $('card');
  // X trims large images to 2:1. Small previews cut a square from the middle.
  $('s-large').getContext('2d').drawImage(card, 0, 15, 1200, 600, 0, 0, 1000, 500);
  $('s-small').getContext('2d').drawImage(card, 285, 0, 630, 630, 0, 0, 240, 240);
  const domain = isUrl(page.url) ? new URL(page.url).hostname.replace(/^www\./, '') : 'example.org';
  for (const el of document.querySelectorAll('.shared .domain')) el.textContent = domain;
  for (const el of document.querySelectorAll('.shared .t')) el.textContent = page.title || 'Page title';
}
const JUMP = { brand: '#brand', format: 'f-format', photo: 'f-photo' };
function showChecks(report, bytes = 0) {
  const all = check(design, brand, report, { bytes, hasPhoto: Boolean(design.photo), extension });
  const fixes = all.filter((c) => c.level === 'fix').length;
  const text = fixes
    ? `${plural(fixes, 'thing')} to fix before you use this image.`
    : `Ready to use. The words have at least ${Math.floor(Math.min(report.lowest, 21) * 10) / 10} to 1 contrast.`;
  if ($('check-n').textContent !== text) $('check-n').textContent = text;
  const html = all
    .map(
      (c) =>
        `<li class="${c.level}"><b>${c.level === 'fix' ? 'Fix' : 'Tip'}</b><span>${esc(c.text)}</span>${
          c.field
            ? `<button type="button" class="link" data-jump="${c.field}">${{ brand: 'Open Brand', shade: 'Go to shade', photo: 'Go to photo', format: 'Go to file type' }[c.field] ?? 'Go to field'}<span class="vh">: ${esc(c.text)}</span></button>`
            : ''
        }</li>`,
    )
    .join('');
  if (showChecks.html !== html) $('checks').innerHTML = showChecks.html = html;
}

/** Makes the file in the background, so the size is known before downloading. */
let file = null;
const finish = later(async (report) => {
  const turn = drawing;
  try {
    const next = await render(design, art);
    if (turn !== drawing) return;
    const changed = next.ext !== extension;
    file = next;
    extension = next.ext;
    $('file-info').textContent = `${next.ext === 'jpg' ? 'JPEG' : 'PNG'}, ${size(next.blob.size)}`;
    if (changed) {
      const page = pageOf(design, brand, extension);
      if (design.imageUrl === null) $('f-image-url').value = page.image;
      showTags(page);
    }
    showChecks(report, next.blob.size);
  } catch (error) {
    $('file-info').textContent = error.message;
  }
}, 250);
async function render(d, assets, format = $('f-format').value, scale = Number($('f-size').value)) {
  const canvas = canvasOf(W * scale, H * scale);
  const report = paint(canvas, d, { assets, measure: true });
  let ext = format;
  if (format === 'auto') ext = layoutOf(d).photo ? 'jpg' : 'png';
  return { blob: await toBlob(canvas, ext), ext, report };
}
const thumbnails = later(() => {
  for (const canvas of document.querySelectorAll('#patterns canvas'))
    swatch(canvas, canvas.previousElementSibling.value, brand, design);
  for (const canvas of document.querySelectorAll('.layouts canvas')) {
    const layout = canvas.previousElementSibling.value;
    const d = { ...design, layout };
    // stand-in words, so that every layout shows its shape
    for (const f of layoutOf(d).fields)
      if (!d[f])
        d[f] =
          {
            figure: '1 in 4',
            date: '2027-03-18',
            name: 'Name',
            role: 'Job title',
            points: 'First step\nSecond step\nThird step',
          }[f] ?? '';
    paint(canvas, d);
  }
}, 120);

const keep = later(async () => {
  design.saved = Date.now();
  const ok = await store.set(`image:${design.id}`, design);
  await store.set('current', design.id);
  if (!ok && !keep.warned) {
    keep.warned = true;
    say('This browser is not saving your work. Download your image and a backup before you leave.');
  }
}, 400);
function changed() {
  refresh();
  keep();
}

$('fields').addEventListener('input', (e) => {
  const f = e.target.dataset.field;
  if (!f) return;
  design[f] = e.target.value;
  changed();
});
for (const [id, key] of Object.entries(inputs))
  $(id).addEventListener('input', () => {
    design[key] = typeof DESIGN[key] === 'number' ? Number($(id).value) : $(id).value;
    changed();
  });
$('f-flip').addEventListener('change', () => {
  design.flip = $('f-flip').checked;
  changed();
});
for (const [name, id] of Object.entries(CHOICES))
  $(id).addEventListener('change', (e) => {
    remember();
    design[name] = e.target.value;
    if (name === 'layout') showFields();
    restyle();
  });
$('f-blend').addEventListener('change', () => {
  remember();
  design.blend = $('f-blend').checked;
  restyle();
});

/* ---------- trying looks, and going back ---------- */
const LOOK = ['layout', 'scheme', 'pattern', 'seed', 'blend', 'markStyle', 'tone'];
const past = [];
function remember() {
  past.push([LOOK.map((k) => design[k]), COLORS.map(([k]) => brand[k])]);
  if (past.length > 50) past.shift();
}
/** Shows a new look with a wipe from the old one. */
function restyle() {
  const ghost = $('ghost');
  ghost.getContext('2d').drawImage($('card'), 0, 0);
  showControls();
  refresh().then(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ghost.hidden = false;
    ghost
      .animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], {
        duration: 420,
        easing: 'cubic-bezier(.7, 0, .2, 1)',
      })
      .finished.catch(() => {})
      .then(() => (ghost.hidden = true));
  });
  keep();
}
const any = (list, not) => {
  const rest = list.filter((x) => x !== not);
  return rest[Math.floor(Math.random() * rest.length)];
};
const newSeed = () => 1 + Math.floor(Math.random() * 1e6);
const nameIn = (list, id) => list.find(([x]) => x === id)[1].toLowerCase();
$('shuffle').addEventListener('click', () => {
  remember();
  design.scheme = any(
    SCHEMES.map(([id]) => id),
    design.scheme,
  );
  design.blend = Math.random() < 0.35;
  design.markStyle = any(MARKS.map(([id]) => id));
  const plain = !takesPattern(layoutOf(design));
  if (!plain) {
    design.pattern = any(
      PATTERNS.map(([id]) => id).filter((id) => id !== 'none'),
      design.pattern,
    );
    design.seed = newSeed();
  }
  restyle();
  say(
    `New look: ${nameIn(SCHEMES, design.scheme)} color${plain ? '' : `, ${nameIn(PATTERNS, design.pattern)} background`}.`,
  );
});
$('remix').addEventListener('click', () => {
  remember();
  design.seed = newSeed();
  restyle();
  say('Background rearranged.');
});
$('undo').addEventListener('click', () => {
  const [look, colors] = past.pop();
  LOOK.forEach((k, i) => (design[k] = look[i]));
  COLORS.forEach(([k], i) => (brand[k] = colors[i]));
  keepBrand();
  showFields();
  restyle();
  if (!past.length) $('shuffle').focus();
  say('Went back one look.');
});
document.querySelectorAll('[data-auto]').forEach((b) =>
  b.addEventListener('click', () => {
    design[b.dataset.auto] = null;
    b.parentElement.querySelector('input, textarea').focus();
    changed();
  }),
);
async function setPhoto(data) {
  design.photo = data;
  art.photo = data ? await picture(data) : null;
  Object.assign(design, { x: 50, y: 50, zoom: 100 });
  showControls();
  changed();
}
/** Runs when a file is chosen, and shows any problem beside the button. */
const onFile = (id, errorId, work) =>
  $(id).addEventListener('change', async () => {
    const chosen = $(id).files[0];
    $(id).value = '';
    if (!chosen) return;
    $(errorId).textContent = '';
    try {
      await work(chosen);
    } catch (error) {
      $(errorId).textContent = error.message;
    }
  });
onFile('f-photo', 'photo-err', async (f) => {
  await setPhoto(await readPicture(f, { most: 2400, type: 'image/jpeg' }));
  say('Photo added.');
});
$('photo-off').addEventListener('click', async () => {
  await setPhoto(null);
  $('f-photo').focus();
  say('Photo removed.');
});
$('checks').addEventListener('click', (e) => {
  const to = e.target.closest('[data-jump]')?.dataset.jump;
  if (!to) return;
  if (to === 'brand') return void (location.hash = '#brand');
  const el = $(JUMP[to] ?? `f-${to}`);
  const more = el.closest('details');
  if (more) more.open = true;
  el.focus();
});
for (const id of ['f-format', 'f-size'])
  $(id).addEventListener('change', () => {
    refresh();
  });
$('get').addEventListener('click', async () => {
  await fontsFor(brand, wordsOf(design));
  file = await render(design, art);
  const name = `${slug(pageOf(design, brand).title)}.${file.ext}`;
  save(name, file.blob);
  say(`Downloaded ${name}.`);
});
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('tags').textContent);
    $('copy').textContent = 'Copied';
    say('Meta tags copied.');
    setTimeout(() => ($('copy').textContent = 'Copy meta tags'), 2500);
  } catch {
    getSelection().selectAllChildren($('tags'));
    $('tags').focus();
    say('The meta tags are selected. Press Control or Command and C to copy them.');
  }
});

async function openDesign(d) {
  past.length = 0;
  design = { ...DESIGN, ...d };
  art.photo = design.photo ? await picture(design.photo).catch(() => null) : null;
  if (!art.photo) design.photo = null;
  showFields();
  showControls();
  await refresh();
}
const fresh = (d = {}) => ({
  ...DESIGN,
  ...d,
  id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()),
});

/* ---------- brand ---------- */
const COLORS = [
  ['bg', 'Background'],
  ['ink', 'Text'],
  ['accent', 'Accent'],
  ['extra', 'Second accent'],
];
$('colors').innerHTML = COLORS.map(
  ([k, name]) =>
    `<div class="f"><label for="c-${k}">${name}</label><div class="color"><input type="color" id="p-${k}" aria-label="${name} color picker"><input id="c-${k}" spellcheck="false" autocomplete="off" aria-describedby="color-err"></div></div>`,
).join('');
const setButton = (id, name, c) =>
  `<li><button type="button" data-set="${id}" title="${name}"><i aria-hidden="true">${c.map((x) => `<span style="background:${x}"></span>`).join('')}</i><span>${name}</span></button></li>`;
/** The colors in a set, in the order of COLORS. "mine" is the last set someone made by hand. */
const setOf = (id) => (id === 'mine' ? brand.mine : PALETTES[id]?.slice(1));
function showSets() {
  const html =
    (brand.mine ? setButton('mine', 'Your colors', brand.mine) : '') +
    PALETTES.map(([name, ...c], i) => setButton(i, name, c)).join('');
  if (showSets.html !== html) $('sets').innerHTML = $('quick').innerHTML = showSets.html = html;
}
function useSet(id) {
  const set = setOf(id);
  if (!set) return false;
  remember();
  COLORS.forEach(([k], i) => (brand[k] = set[i]));
  keepBrand();
  say(`${id === 'mine' ? 'Your' : PALETTES[id][0]} colors applied.`);
  return true;
}
/** Keeps colors made by hand, so trying a set never loses them. */
function keepMine() {
  const now = COLORS.map(([k]) => brand[k]);
  if (!PALETTES.some((p) => p.slice(1).every((c, i) => c === now[i]))) brand.mine = now;
  showSets();
}
function showBrand() {
  keepMine();
  $('b-name').value = brand.name;
  $('b-show').checked = brand.showName;
  $('b-tile').checked = brand.tile;
  $('logo-options').hidden = $('logo-off').hidden = !brand.logo;
  $('logo-pick').textContent = brand.logo ? 'Choose another logo' : 'Choose a logo';
  for (const [k] of COLORS) $(`p-${k}`).value = $(`c-${k}`).value = brand[k];
  const fonts = Object.entries(FONTS).map(([id, [name, about]]) => [id, name, about]);
  if (brand.customFont) fonts.push(['custom', 'Brand font', brand.customFontName]);
  $('fonts').innerHTML = fonts
    .map(
      ([id, name, about]) =>
        `<label><input type="radio" name="font" value="${id}"${brand.font === id ? ' checked' : ''}><span><b style="font-family:'${name}'">${id === 'custom' ? 'Your font' : name}</b><small>${esc(about)}</small></span></label>`,
    )
    .join('');
  showSamples();
}
async function showSamples() {
  const words = {
    ...DESIGN,
    label: 'Small line',
    title: 'This is how a title looks',
    text: 'And a supporting line.',
  };
  await fontsFor(brand, wordsOf(words));
  const options = { assets: { logo: art.logo } };
  $('samples').replaceChildren(
    ...[
      ['main', 'quilt'],
      ['light', 'petals'],
      ['accent', 'hills'],
      ['extra', 'contours'],
    ].map(([scheme, pattern]) => preview({ ...words, scheme, pattern }, options, 840)),
  );
  const notes = [];
  const text = contrast(brand.ink, brand.bg);
  const main = colorsOf(brand, 'main');
  if (text < 4.5)
    notes.push(
      `Your text and background colors have ${text.toFixed(1)} to 1 contrast, and WCAG asks for at least 4.5 to 1. Images use ${main.ink === '#ffffff' ? 'white' : ['#14171c', '#000000'].includes(main.ink) ? 'near-black' : main.ink} text on this background instead.`,
    );
  else notes.push(`Your text has ${text.toFixed(1)} to 1 contrast, which meets WCAG AA.`);
  if (contrast(brand.accent, brand.bg) < 4.5)
    notes.push('Your accent is hard to read as text on the background, so it is used only for shapes there.');
  $('color-note').textContent = notes.join(' ');
}
const keepBrand = later(() => store.set('brand', brand), 300);
function brandChanged() {
  showSamples();
  keepBrand();
  showControls();
  refresh();
}
$('b-name').addEventListener('input', () => {
  brand.name = $('b-name').value;
  brandChanged();
});
for (const [id, key] of [
  ['b-show', 'showName'],
  ['b-tile', 'tile'],
])
  $(id).addEventListener('change', () => {
    brand[key] = $(id).checked;
    brandChanged();
  });
for (const [k, name] of COLORS) {
  $(`p-${k}`).addEventListener('input', () => {
    brand[k] = $(`c-${k}`).value = $(`p-${k}`).value;
    keepMine();
    brandChanged();
  });
  $(`c-${k}`).addEventListener('change', () => {
    const color = readHex($(`c-${k}`).value);
    $(`c-${k}`).setAttribute('aria-invalid', String(!color));
    $('color-err').textContent = color ? '' : `${name}: use a color code with 3 or 6 digits, like #0c3a34.`;
    if (!color) return;
    brand[k] = $(`p-${k}`).value = $(`c-${k}`).value = color;
    keepMine();
    brandChanged();
  });
}
$('sets').addEventListener('click', (e) => {
  if (!useSet(e.target.closest('[data-set]')?.dataset.set)) return;
  for (const [k] of COLORS) {
    $(`p-${k}`).value = $(`c-${k}`).value = brand[k];
    $(`c-${k}`).removeAttribute('aria-invalid');
  }
  $('color-err').textContent = '';
  brandChanged();
});
$('quick').addEventListener('click', (e) => {
  if (useSet(e.target.closest('[data-set]')?.dataset.set)) restyle();
});
$('fonts').addEventListener('change', (e) => {
  brand.font = e.target.value;
  brandChanged();
});
onFile('b-logo', 'logo-err', async (f) => {
  brand.logo = await readPicture(f, { most: 1200, type: 'image/png' });
  art.logo = await picture(brand.logo);
  showBrand();
  brandChanged();
  say('Logo added.');
});
$('logo-off').addEventListener('click', () => {
  brand.logo = art.logo = null;
  showBrand();
  brandChanged();
  $('b-logo').focus();
  say('Logo removed.');
});
onFile('b-font', 'font-err', async (f) => {
  if (f.size > 3e6) throw new Error('This font file is over 3 MB. Try a WOFF2 version.');
  const data = await asDataUrl(f);
  await useOwnFont(data).catch(() => {
    throw new Error('This file could not be opened as a font. Use a WOFF2, WOFF, TTF or OTF file.');
  });
  Object.assign(brand, { customFont: data, customFontName: f.name, font: 'custom' });
  showBrand();
  brandChanged();
  say('Your font is in use.');
});
$('brand-save').addEventListener('click', () => {
  save(
    `${slug(brand.name)}-brand.json`,
    new Blob([JSON.stringify({ kind: 'og-image-builder-brand', brand })], { type: 'application/json' }),
  );
  say('Brand file downloaded.');
});

/** Keeps only the settings this app knows, with the right types, from a file someone opens. */
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const only = (base, given) =>
  Object.fromEntries(
    Object.entries(base).map(([k, v]) => [k, typeof given?.[k] === typeof v && v !== null ? given[k] : v]),
  );
function cleanBrand(given) {
  if (!given || typeof given !== 'object') throw new Error('This isn’t a brand file from OG Image Builder.');
  const b = only(BRAND, given);
  for (const [k] of COLORS) b[k] = readHex(b[k]) ?? BRAND[k];
  // brands saved before the second accent keep the blend that was used in its place
  b.extra = readHex(given.extra ?? '') ?? mix(b.bg, b.accent, 0.5);
  b.logo = PICTURE.test(given.logo) ? given.logo : null;
  if (/^data:[\w/+.-]*;base64,[a-z0-9+/=]+$/i.test(given.customFont)) {
    b.customFont = given.customFont;
    b.customFontName = String(given.customFontName ?? 'Your font').slice(0, 100);
  }
  if (!FONTS[b.font] && !(b.font === 'custom' && b.customFont)) b.font = BRAND.font;
  return b;
}
function cleanDesign(given) {
  const d = { ...only(DESIGN, given), id: fresh().id };
  for (const k of ['alt', 'pageTitle', 'pageText', 'imageUrl'])
    d[k] = typeof given?.[k] === 'string' ? given[k] : null;
  d.photo = PICTURE.test(given?.photo) ? given.photo : null;
  d.layout = layoutOf(d).id;
  if (!PATTERNS.some(([p]) => p === d.pattern)) d.pattern = 'none';
  if (!SCHEMES.some(([s]) => s === d.scheme)) d.scheme = 'main';
  if (!MARKS.some(([m]) => m === d.markStyle)) d.markStyle = 'color';
  if (!TONES.some(([t]) => t === d.tone)) d.tone = 'natural';
  for (const [k, low, high] of [
    ['x', 0, 100],
    ['y', 0, 100],
    ['zoom', 100, 300],
    ['shade', 0, 100],
  ])
    d[k] = Math.min(high, Math.max(low, d[k])) || low;
  return d;
}
const readJson = async (f, message) => {
  try {
    return JSON.parse(await f.text());
  } catch {
    throw new Error(message);
  }
};
async function openBrand(next) {
  const logo = next.logo ? await picture(next.logo) : null;
  await useOwnFont(next.customFont).catch(() => {
    delete next.customFont;
    if (next.font === 'custom') next.font = BRAND.font;
  });
  brand = next;
  art.logo = logo;
  showBrand();
}
onFile('brand-open', 'brand-err', async (f) => {
  const message = 'This isn’t a brand file from OG Image Builder.';
  const data = await readJson(f, message);
  if (data?.kind !== 'og-image-builder-brand') throw new Error(message);
  await openBrand(cleanBrand(data.brand));
  brandChanged();
  say('Brand file opened.');
});

/* ---------- many pages ---------- */
const MOST = 300;
const options = (items) => items.map(([id, name]) => `<option value="${id}">${name}</option>`).join('');
$('m-layout').innerHTML = options(LAYOUTS.map((l) => [l.id, l.name]));
$('m-scheme').innerHTML = options(SCHEMES);
$('m-pattern').innerHTML = options(PATTERNS);
let pages = [];

const manyHint = () => {
  const layout = layoutOf({ layout: $('m-layout').value });
  $('m-hint').textContent =
    `Columns for this layout: ${[...layout.fields, 'mark', 'url', 'file', 'alt'].join(', ')}.`;
};
function showMany() {
  for (const k of ['layout', 'scheme', 'pattern']) $(`m-${k}`).value = design[k];
  manyHint();
  if (pages.length) listPages();
}
const fromRow = (row) => {
  const look = Object.fromEntries(['layout', 'scheme', 'pattern'].map((k) => [k, $(`m-${k}`).value]));
  const { photo, x, y, zoom, shade, flip, type, tone, blend, seed, markStyle } = design;
  return {
    ...DESIGN,
    photo,
    x,
    y,
    zoom,
    shade,
    flip,
    type,
    tone,
    blend,
    seed,
    markStyle,
    ...look,
    ...row,
    alt: row.alt || null,
  };
};
/** Gives every page a file name that no other page has. */
function fileNames(ext) {
  const taken = new Set();
  return pages.map((row) => {
    const base = slug(
      row.file ? row.file.replace(/\.(png|jpe?g|webp)$/i, '') : pageOf(fromRow(row), brand).title,
    );
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
    taken.add(name);
    return `${name}.${ext}`;
  });
}
let listing = 0;
async function listPages() {
  const turn = ++listing;
  const designs = pages.map(fromRow);
  await fontsFor(brand, ...designs.map(wordsOf));
  if (turn !== listing) return;
  const names = fileNames(layoutOf({ layout: $('m-layout').value }).photo ? 'jpg' : 'png');
  let bad = 0;
  const items = [];
  for (const [i, d] of designs.entries()) {
    const canvas = canvasOf(480, 252);
    canvas.setAttribute('aria-hidden', 'true');
    const report = paint(canvas, d, { measure: true });
    const fixes = check(d, brand, report, { hasPhoto: Boolean(d.photo) }).filter(
      (c) => c.level === 'fix' && c.field !== 'brand',
    );
    if (fixes.length) bad++;
    const li = document.createElement('li');
    li.innerHTML = `<div><b>${esc(pageOf(d, brand).title || 'No title')}</b><small class="mut">${esc(names[i])}</small>${fixes.map((c) => `<small class="err">Fix: ${esc(c.text)}</small>`).join('')}</div>`;
    li.prepend(canvas);
    items.push(li);
    if (i % 20 === 19) await new Promise((r) => setTimeout(r));
    if (turn !== listing) return;
  }
  $('m-list').replaceChildren(...items);
  $('m-out').hidden = false;
  $('m-n').textContent =
    `${plural(pages.length, 'image')}. ${bad ? `${bad} ${bad === 1 ? 'has' : 'have'} something to fix. Change your list, then choose Show the images again.` : 'Everything fits and is readable.'}`;
  if (brand.name.trim() === BRAND.name)
    $('m-n').textContent += ' Before you download, add your organization’s name on the Brand page.';
}
async function readMany() {
  const { pages: found, ignored, noTitle } = readPages($('m-text').value);
  const problem = noTitle
    ? 'Add column names in the first row. One of them must be “title”.'
    : !found.length
      ? 'Add at least one page.'
      : found.length > MOST
        ? `This list has ${found.length} pages. Split it into lists of ${MOST} or fewer.`
        : '';
  $('m-err').textContent = problem;
  if (problem) return void $('m-text').focus();
  pages = found;
  await listPages();
  if (ignored.length) $('m-n').textContent += ` Columns not used: ${ignored.join(', ')}.`;
  $('h-zip').focus();
}
$('m-read').addEventListener('click', readMany);
onFile('m-file', 'm-err', async (f) => {
  if (/\.xlsx?$/i.test(f.name)) throw new Error('In your spreadsheet app, save the file as CSV first.');
  $('m-text').value = await f.text();
  await readMany();
});
for (const k of ['layout', 'scheme', 'pattern'])
  $(`m-${k}`).addEventListener('change', () => {
    manyHint();
    if (pages.length) listPages();
  });
$('m-sample').addEventListener('click', () => {
  const rows = EXAMPLES.filter(([, d]) => ['headline', 'event'].includes(d.layout)).map(([, d]) => ({
    ...d,
    url: `https://example.org/${slug(d.title)}`,
  }));
  save(
    'sample-pages.csv',
    new Blob([toCsv([COLUMNS, ...rows.map((r) => COLUMNS.map((c) => r[c] ?? ''))])], { type: 'text/csv' }),
  );
  say('Sample CSV downloaded.');
});
$('m-zip').addEventListener('click', async () => {
  const folder = $('m-folder').value.trim();
  if (folder && !isUrl(folder)) {
    $('m-err').textContent = 'The image folder should be a full address that starts with https://';
    return void $('m-folder').focus();
  }
  $('m-err').textContent = '';
  const button = $('m-zip');
  const bar = $('m-bar');
  button.disabled = true;
  bar.hidden = false;
  say('Making images.');
  try {
    const designs = pages.map(fromRow);
    await fontsFor(brand, ...designs.map(wordsOf));
    const ext = layoutOf({ layout: $('m-layout').value }).photo ? 'jpg' : 'png';
    const names = fileNames(ext);
    const files = [];
    const table = [['file', 'title', 'page address', 'image address', 'alt text', 'meta tags']];
    for (const [i, d] of designs.entries()) {
      const { blob } = await render(d, art, ext, 1);
      files.push([`images/${names[i]}`, new Uint8Array(await blob.arrayBuffer())]);
      const page = pageOf(d, brand, ext);
      const base =
        folder || (isUrl(page.url) ? `${new URL(page.url).origin}/images/` : 'https://example.org/images/');
      page.image = `${base.replace(/\/*$/, '/')}${names[i]}`;
      table.push([names[i], page.title, page.url, page.image, page.alt, metaTags(page)]);
      bar.value = (i + 1) / designs.length;
    }
    files.push(['meta-tags.csv', new TextEncoder().encode(toCsv(table))]);
    save('sharing-images.zip', new Blob(zip(files), { type: 'application/zip' }));
    say(`Downloaded ${plural(designs.length, 'image')} and their meta tags.`);
  } catch (error) {
    $('m-err').textContent = error.message;
  } finally {
    button.disabled = false;
    bar.hidden = true;
    bar.value = 0;
    button.focus();
  }
});

/* ---------- saved images ---------- */
async function allImages() {
  const ids = (await store.keys()).filter((k) => String(k).startsWith('image:'));
  return (await Promise.all(ids.map(store.get)))
    .filter(Boolean)
    .sort((a, b) => (b.saved ?? 0) - (a.saved ?? 0));
}
const nameOf = (d) => pageOf(d, brand).title || 'Untitled image';
async function showSaved() {
  const images = await allImages();
  await fontsFor(brand, ...images.map(wordsOf), ...EXAMPLES.map(([, d]) => wordsOf(d)));
  const items = await Promise.all(
    images.map(async (d) => {
      const li = document.createElement('li');
      const name = esc(nameOf(d));
      li.innerHTML = `<b>${name}</b><div class="row">${[
        ['open', 'Edit'],
        ['copy', 'Copy'],
        ['delete', 'Delete'],
      ]
        .map(
          ([a, t]) =>
            `<button type="button" data-do="${a}" data-id="${esc(d.id)}">${t}<span class="vh"> ${name}</span></button>`,
        )
        .join('')}</div>`;
      const photo = d.photo ? await picture(d.photo).catch(() => null) : null;
      li.prepend(preview({ ...DESIGN, ...d }, { assets: { ...art, photo } }));
      return li;
    }),
  );
  $('saved').replaceChildren(...items);
  $('examples').replaceChildren(
    ...EXAMPLES.map(([name, d], i) => {
      const li = document.createElement('li');
      li.innerHTML = `<b>${name}</b><button type="button" data-example="${i}">Use<span class="vh"> the ${name.toLowerCase()} example</span></button>`;
      li.prepend(preview({ ...DESIGN, ...d }, { assets: { ...art, photo: null } }));
      return li;
    }),
  );
}
/** Saves now, so that an edit made a moment ago isn't lost when another image opens. */
const settle = () => (design.id ? store.set(`image:${design.id}`, design) : null);
async function edit(d) {
  await settle();
  await openDesign(d);
  await store.set(`image:${design.id}`, design);
  await store.set('current', design.id);
  location.hash = '#edit';
}
$('new').addEventListener('click', () =>
  edit(fresh({ scheme: design.scheme, pattern: design.pattern, saved: Date.now() })),
);
$('examples').addEventListener('click', (e) => {
  const i = e.target.closest('[data-example]')?.dataset.example;
  if (i) edit(fresh({ ...EXAMPLES[i][1], saved: Date.now() }));
});
const ask = (title, text, yes, no = 'Keep it') =>
  new Promise((resolve) => {
    $('ask-h').textContent = title;
    $('ask-p').textContent = text;
    $('ask-yes').textContent = yes;
    $('ask-no').textContent = no;
    const box = $('ask');
    let answer = false;
    $('ask-yes').onclick = () => ((answer = true), box.close());
    $('ask-no').onclick = () => box.close();
    box.onclose = () => resolve(answer);
    box.showModal();
  });
$('saved').addEventListener('click', async (e) => {
  const { do: action, id } = e.target.closest('[data-do]')?.dataset ?? {};
  if (!action) return;
  const d = id === design.id ? design : await store.get(`image:${id}`);
  if (action === 'open') return edit(d);
  if (action === 'copy') {
    const copy = fresh({ ...d, saved: Date.now() });
    await store.set(`image:${copy.id}`, copy);
    await showSaved();
    $('saved').querySelector(`[data-id="${copy.id}"]`).focus();
    return say('Copy made.');
  }
  if (
    !(await ask(
      'Delete this image?',
      `“${nameOf(d)}” will be removed from this browser. This can’t be undone.`,
      'Delete',
    ))
  )
    return;
  await store.remove(`image:${id}`);
  if (id === design.id) {
    design.id = null;
    const next = (await allImages())[0];
    await openDesign(next ?? fresh(EXAMPLES[0][1]));
    await store.set('current', design.id);
  }
  await showSaved();
  $('h-saved').focus();
  say('Image deleted.');
});
$('backup').addEventListener('click', async () => {
  await settle();
  const data = { kind: 'og-image-builder-backup', brand, images: await allImages() };
  save('og-image-builder-backup.json', new Blob([JSON.stringify(data)], { type: 'application/json' }));
  say('Backup downloaded.');
});
onFile('restore', 'saved-err', async (f) => {
  const message = 'This isn’t a backup from OG Image Builder.';
  const data = await readJson(f, message);
  if (data?.kind !== 'og-image-builder-backup' || !Array.isArray(data.images)) throw new Error(message);
  const next = cleanBrand(data.brand);
  const same =
    JSON.stringify(only(BRAND, next)) === JSON.stringify(only(BRAND, brand)) && next.logo === brand.logo;
  if (
    !same &&
    (await ask(
      'Use the brand from this backup?',
      'It will replace the name, logo, colors and font you have now.',
      'Use the backup’s brand',
      'Keep my brand',
    ))
  ) {
    await openBrand(next);
    brandChanged();
  }
  for (const given of data.images) {
    const d = { ...cleanDesign(given), saved: Number(given.saved) || Date.now() };
    await store.set(`image:${d.id}`, d);
  }
  await showSaved();
  say(`${plural(data.images.length, 'image')} added from the backup.`);
});
$('wipe').addEventListener('click', async () => {
  if (
    !(await ask(
      'Delete everything?',
      'This removes your brand and every image from this browser. It can’t be undone.',
      'Delete everything',
      'Keep my work',
    ))
  )
    return;
  for (const k of await store.keys()) await store.remove(k);
  brand = { ...BRAND };
  art.logo = null;
  showBrand();
  await openDesign(fresh(EXAMPLES[0][1]));
  await showSaved();
  $('h-saved').focus();
  say('Everything was deleted.');
});

/* ---------- moving between pages ---------- */
const VIEWS = {
  edit: ['Make links worth opening', () => {}],
  brand: ['Your brand', showBrand],
  many: ['Make images for many pages', showMany],
  saved: ['My images', async () => (await settle(), await showSaved())],
};
const home = document.title;
async function go(focus = true) {
  const id = location.hash.slice(1);
  if (id === 'main') return;
  const view = VIEWS[id] ? id : 'edit';
  for (const v of Object.keys(VIEWS)) {
    $(`v-${v}`).hidden = v !== view;
    const link = document.querySelector(`header a[href="#${v}"]`);
    if (v === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = view === 'edit' ? home : `${VIEWS[view][0]} | OG Image Builder`;
  if (focus) {
    scrollTo(0, 0);
    $(`h-${view}`).focus({ preventScroll: true });
  }
  await VIEWS[view][1]();
}
addEventListener('hashchange', () => go());
$('skip').addEventListener('click', (e) => {
  e.preventDefault();
  $('main').focus();
});

/* ---------- start ---------- */
art.sample = await picture(new URL('../img/sample-photo.svg', import.meta.url).href).catch(() => null);
const savedBrand = await store.get('brand').catch(() => null);
if (savedBrand)
  await openBrand({
    ...BRAND,
    ...savedBrand,
    extra: savedBrand.extra ?? mix(savedBrand.bg, savedBrand.accent, 0.5),
  }).catch(() => {});
const current = await store.get('current').catch(() => null);
const last = current && (await store.get(`image:${current}`).catch(() => null));
await openDesign(last || fresh(EXAMPLES[0][1]));
keepMine();
showControls();
await go(false);
document.documentElement.dataset.ready = '';
