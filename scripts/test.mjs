// Browser tests: main features, every layout with hard content, keyboard use, and axe accessibility rules.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { LAYOUTS, PALETTES, PATTERNS } from '../assets/js/data.js';
import { serve } from './serve.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const problems = [];

async function open(options) {
  const page = await (await browser.newContext({ reducedMotion: 'reduce', ...options })).newPage();
  page.on('pageerror', (e) => problems.push(`Script error: ${e.message}`));
  page.on('request', (r) => {
    if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(url))
      problems.push(`Outside request: ${r.url()}`);
  });
  return page;
}
const load = async (page, path = '') => {
  await page.goto('about:blank');
  await page.goto(url + path);
  if (!/html|guide/.test(path)) await page.waitForSelector('html[data-ready]');
  await page.waitForTimeout(500);
};
async function audit(page, label) {
  if (!(await page.evaluate('!!window.axe'))) await page.evaluate(axe);
  const found = await page.evaluate(
    `axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }).then((r) => r.violations.map((v) => v.id + ': ' + v.nodes[0].html.slice(0, 140)))`,
  );
  problems.push(...found.map((f) => `${label}: ${f}`));
  if (await page.evaluate('document.documentElement.scrollWidth > innerWidth'))
    problems.push(`${label}: scrolls sideways`);
}
const download = async (page, button) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: file.suggestedFilename(), data: readFileSync(await file.path()) };
};
/** A plain test photo: a bright left half and a dark right half. */
const photoOf = (page, left, right) =>
  page.evaluate(
    ([a, b]) => {
      const c = Object.assign(document.createElement('canvas'), { width: 900, height: 600 });
      const x = c.getContext('2d');
      x.fillStyle = a;
      x.fillRect(0, 0, 450, 600);
      x.fillStyle = b;
      x.fillRect(450, 0, 450, 600);
      return c.toDataURL('image/png').split(',')[1];
    },
    [left, right],
  );

try {
  const page = await open({ viewport: { width: 1300, height: 900 } });
  await load(page);

  /* the invitation */
  assert.ok(await page.isVisible('#connect'), 'the invitation shows on a first visit');
  for (const width of [1300, 360]) {
    await page.setViewportSize({ width, height: 900 });
    const [card, close] = [
      await page.locator('#connect').boundingBox(),
      await page.locator('#connect-close').boundingBox(),
    ];
    assert.ok(card.y > 0 && card.y + card.height <= 900, `the invitation floats in view at ${width}px`);
    assert.ok(
      close.x >= card.x &&
        close.y >= card.y &&
        close.x + close.width <= card.x + card.width &&
        close.y + close.height <= card.y + card.height,
      `the close button is inside the invitation at ${width}px`,
    );
  }
  await page.setViewportSize({ width: 1300, height: 900 });
  await page.focus('#connect-close');
  await page.keyboard.press('Enter');
  assert.ok(await page.isHidden('#connect'), 'the invitation closes from the keyboard');

  assert.match(await page.innerText('#checks'), /Replace “Your organization”/);

  /* words, alt text and tags */
  await page.fill('#f-title', 'Flu shots & "more"');
  await page.fill('#f-url', 'https://www.example.org/flu');
  await page.waitForFunction(() =>
    document.querySelector('#tags').textContent.includes('Flu shots &amp; &quot;more&quot;'),
  );
  assert.match(await page.inputValue('#f-alt'), /Flu shots & "more"/, 'alt text follows the words');
  await page.fill('#f-alt', 'My own words');
  await page.fill('#f-title', 'Flu shots');
  await page.waitForFunction(() =>
    document.querySelector('#tags').textContent.includes('og:title" content="Flu shots"'),
  );
  assert.equal(await page.inputValue('#f-alt'), 'My own words', 'typed alt text is kept');
  await page.click('[data-auto=alt]');
  await page.waitForFunction(() => document.querySelector('#f-alt').value.includes('Flu shots'));

  /* download */
  const png = await download(page, '#get');
  assert.equal(png.name, 'flu-shots.png');
  assert.deepEqual([png.data.readUInt32BE(16), png.data.readUInt32BE(20)], [1200, 630]);
  await page.selectOption('#f-size', '2');
  await page.selectOption('#f-format', 'jpg');
  const jpg = await download(page, '#get');
  assert.equal(jpg.name, 'flu-shots.jpg');
  assert.equal(jpg.data.readUInt16BE(0), 0xffd8);
  await page.waitForFunction(() =>
    /width" content="2400"[\s\S]*flu-shots\.jpg|flu-shots\.jpg[\s\S]*width" content="2400"/.test(
      document.querySelector('#tags').textContent,
    ),
  );
  await page.selectOption('#f-size', '1');
  await page.selectOption('#f-format', 'auto');

  /* trying looks: every change can be undone, and the site takes on the brand's colors */
  const card = () => page.evaluate(() => document.querySelector('#card').toDataURL());
  const stage = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--stage'));
  const settled = () => page.waitForTimeout(250);
  await settled();
  const [first, firstStage] = [await card(), await stage()];
  await page.click('#shuffle');
  await settled();
  assert.notEqual(await card(), first, 'shuffle changes the image');
  await page.click('#quick [data-set="2"]');
  await settled();
  assert.notEqual(await stage(), firstStage, 'the site changes color with the brand');
  assert.equal(await page.getAttribute('#quick [data-set="2"]', 'aria-pressed'), 'true');
  await page.click('#undo');
  await page.click('#undo');
  await settled();
  assert.equal(await card(), first, 'undo brings back the first look');
  assert.equal(await stage(), firstStage, 'undo brings back the colors');
  assert.ok(await page.isHidden('#undo'));
  await page.fill('#f-mark', 'shots');
  for (const style of ['block', 'line', 'color']) {
    const before = await card();
    await page.evaluate((v) => document.querySelector(`input[name=markStyle][value=${v}]`).click(), style);
    await settled();
    assert.notEqual(await card(), before, `${style} highlight shows`);
  }
  await page.fill('#f-mark', 'missing');
  await page.waitForFunction(() =>
    /nothing is highlighted/.test(document.querySelector('#checks').textContent),
  );
  await page.fill('#f-mark', '');

  /* layouts by keyboard, and work that survives a reload */
  await page.focus('input[name=layout]:checked');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('input[name=layout]:checked'), 'poster');
  await page.waitForTimeout(700);
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  assert.equal(await page.inputValue('input[name=layout]:checked'), 'poster', 'the layout is saved');
  assert.equal(await page.inputValue('#f-title'), 'Flu shots', 'the words are saved');

  /* photos: contrast is measured from the picture */
  await page.check('input[name=layout][value=cover]');
  assert.match(await page.innerText('#checks'), /Add your own photo/);
  await page.setInputFiles('#f-photo', {
    name: 'a.png',
    mimeType: 'image/png',
    buffer: Buffer.from(await photoOf(page, '#ffffff', '#111111'), 'base64'),
  });
  await page.waitForFunction(() => !/Add your own photo/.test(document.querySelector('#checks').textContent));
  await page.fill('#f-shade', '0');
  await page.waitForFunction(() =>
    /contrast with the photo drops/.test(document.querySelector('#checks').textContent),
  );
  await page.fill('#f-shade', '85');
  await page.waitForFunction(
    () => !/contrast with the photo/.test(document.querySelector('#checks').textContent),
  );
  await page.setInputFiles('#f-photo', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('no') });
  await page.waitForFunction(() =>
    /could not be opened/.test(document.querySelector('#photo-err').textContent),
  );

  /* brand, with a logo that has no size */
  await page.click('header a[href="#brand"]');
  await page.fill('#b-name', 'Test Health');
  const logo =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><rect width="400" height="100" fill="#e00"/></svg>';
  await page.setInputFiles('#b-logo', {
    name: 'l.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(logo),
  });
  await page.waitForSelector('#logo-options:not([hidden])');
  await page.fill('#c-bg', 'nope');
  await page.keyboard.press('Tab');
  assert.match(await page.innerText('#color-err'), /color code/);
  await page.fill('#c-bg', '#fc0');
  await page.keyboard.press('Tab');
  assert.equal(await page.inputValue('#c-bg'), '#ffcc00');
  await page.waitForFunction(() => /near-black/.test(document.querySelector('#color-note').textContent));
  await page.click('header a[href="#edit"]');
  await page.waitForFunction(() => /Ready to use/.test(document.querySelector('#check-n').textContent));
  await page.click('header a[href="#brand"]');
  await page.setInputFiles('#b-font', {
    name: 'mine.woff2',
    mimeType: 'font/woff2',
    buffer: readFileSync(new URL('../assets/fonts/bitter-latin.woff2', import.meta.url)),
  });
  await page.waitForSelector('input[name=font][value=custom]:checked');
  const file = await download(page, '#brand-save');
  await page.click('#sets [data-set="1"]');
  await page.click('#sets [data-set="mine"]');
  assert.equal(await page.inputValue('#c-bg'), '#ffcc00', 'colors made by hand can be brought back');
  await page.click('#sets [data-set="1"]');
  await page.click('#logo-off');
  await page.setInputFiles('#brand-open', {
    name: file.name,
    mimeType: 'application/json',
    buffer: file.data,
  });
  await page.waitForFunction(() => document.querySelector('#c-bg').value === '#ffcc00');
  assert.ok(await page.isVisible('#logo-options'), 'the brand file brings back the logo');
  await page.setInputFiles('#brand-open', {
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await page.waitForFunction(() =>
    /isn’t a brand file/.test(document.querySelector('#brand-err').textContent),
  );

  /* many pages */
  await page.click('header a[href="#many"]');
  await page.selectOption('#m-layout', 'headline');
  await page.click('#m-read');
  assert.match(await page.innerText('#m-err'), /at least one page/);
  await page.fill(
    '#m-text',
    'title,url\nFlu shots,https://example.org/flu\nFlu shots,https://example.org/flu-2\n"Well water, tested",https://example.org/well',
  );
  await page.click('#m-read');
  await page.waitForFunction(() => document.activeElement.id === 'h-zip');
  assert.equal(await page.locator('#m-list li').count(), 3);
  const zip = await download(page, '#m-zip');
  const names = zip.data.toString('latin1');
  for (const n of [
    'images/flu-shots.png',
    'images/flu-shots-2.png',
    'images/well-water-tested.png',
    'meta-tags.csv',
    'https://example.org/images/flu-shots-2.png',
  ])
    assert.ok(names.includes(n), `the zip holds ${n}`);
  await page.setInputFiles('#m-file', {
    name: 's.csv',
    mimeType: 'text/csv',
    buffer: (await download(page, '#m-sample')).data,
  });
  await page.waitForFunction(() => document.querySelectorAll('#m-list li').length === 2);

  /* saved images, backup and delete */
  await page.click('header a[href="#saved"]');
  await page.waitForSelector('#saved li');
  const before = await page.locator('#saved li').count();
  await page.click('[data-example="3"]');
  await page.waitForFunction(() => document.activeElement.id === 'h-edit');
  assert.equal(await page.inputValue('#f-date'), '2027-03-18');
  await page.click('header a[href="#saved"]');
  await page.waitForFunction((n) => document.querySelectorAll('#saved li').length === n + 1, before);
  const backup = await download(page, '#backup');
  await page.click('#saved [data-do=delete]');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#saved li').count(), before + 1, 'Escape keeps the image');
  await page.click('#saved [data-do=delete]');
  await page.click('#ask-yes');
  await page.waitForFunction((n) => document.querySelectorAll('#saved li').length === n, before);
  await page.click('#wipe');
  await page.click('#ask-yes');
  await page.waitForFunction(() => document.activeElement.id === 'h-saved');
  await page.setInputFiles('#restore', { name: 'b.json', mimeType: 'application/json', buffer: backup.data });
  await page.click('#ask-yes');
  await page.waitForFunction((n) => document.querySelectorAll('#saved li').length >= n + 1, before);
  await page.click('header a[href="#brand"]');
  assert.equal(await page.inputValue('#b-name'), 'Test Health', 'the backup brings back the brand');

  /* every layout and background, with short, long, accented, right-to-left and unspaced words */
  const bad = await page.evaluate(
    async ([layouts, patterns]) => {
      const { draw, W, H } = await import('./assets/js/card.js');
      const { BRAND, DESIGN } = await import('./assets/js/data.js');
      const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 315 });
      const ctx = canvas.getContext('2d');
      const logo = Object.assign(document.createElement('canvas'), { width: 400, height: 300 });
      logo.getContext('2d').fillRect(0, 0, 400, 300);
      logo.naturalWidth = 400;
      logo.naturalHeight = 300;
      const long = 'Comprehensive community health improvement planning for every neighborhood '.repeat(3);
      const out = [];
      for (const layout of layouts)
        for (const pattern of patterns)
          for (const words of [
            'Flu',
            'Food safety for home bakers',
            long,
            'Ünïted hëalth för äll',
            'صحة المجتمع للجميع',
            '社区健康对每个人都很重要',
            'W'.repeat(90),
            '',
          ])
            for (const assets of [{}, { logo, photo: logo }]) {
              const d = {
                ...DESIGN,
                layout,
                pattern,
                title: words,
                label: words,
                text: words,
                figure: words.slice(0, 12),
                name: words,
                role: words,
                date: '2027-09-29',
                points: `${words}
${words}
${words}
${words}`,
                mark: words.slice(0, 9),
                markStyle: ['color', 'block', 'line'][words.length % 3],
                blend: words.length % 2 > 0,
                seed: assets.logo ? words.length + 5 : 0,
              };
              const { boxes: all } = draw(ctx, d, { ...BRAND, name: words, tile: true }, assets, {
                scale: 0.5,
              });
              const boxes = all.filter((b) => b.name !== 'highlight');
              const at = `${layout}, ${pattern}, ${words.slice(0, 12)}, ${assets.logo ? 'pictures' : 'plain'}`;
              for (const b of boxes)
                if (b.x < 30 || b.y < 30 || b.x + b.w > W - 30 || b.y + b.h > H - 30)
                  out.push(`${at}: ${b.name} leaves the image`);
              for (const [i, a] of boxes.entries())
                for (const b of boxes.slice(i + 1))
                  if (
                    a.x < b.x + b.w - 1 &&
                    b.x < a.x + a.w - 1 &&
                    a.y < b.y + b.h - 1 &&
                    b.y < a.y + a.h - 1
                  )
                    out.push(`${at}: ${a.name} covers ${b.name}`);
            }
      return out;
    },
    [LAYOUTS.map((l) => l.id), PATTERNS.map(([p]) => p)],
  );
  problems.push(...bad.slice(0, 12));

  /* accessibility */
  const paths = ['', '#brand', '#many', '#saved', 'guide/', '404.html'];
  for (const [width, colorScheme] of [
    [1300, 'light'],
    [360, 'dark'],
    [320, 'light'],
  ]) {
    const view = await open({ viewport: { width, height: 800 }, colorScheme });
    for (const path of paths) {
      if (path === '404.html') await view.route(/jdc724\.github\.io/, (r) => r.abort());
      await load(view, path);
      if (path === '#many') {
        await view.fill('#m-text', 'title\nOne\nTwo');
        await view.click('#m-read');
        await view.waitForSelector('#m-list li');
      }
      await audit(view, `${path || 'editor'} at ${width}px`);
    }
    await load(view);
    for (const { id } of LAYOUTS) {
      await view.evaluate((v) => document.querySelector(`input[name=layout][value=${v}]`).click(), id);
      await view.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await view.waitForTimeout(400);
      await audit(view, `${id} layout at ${width}px`);
    }
    // the site takes on each color set, so each one has to be readable
    for (const i of PALETTES.keys()) {
      await view.evaluate((n) => document.querySelector(`#quick [data-set="${n}"]`).click(), i);
      await view.waitForTimeout(150);
      await audit(view, `${PALETTES[i][0]} colors at ${width}px`);
    }
    await view.goto(`${url}#saved`);
    await view.click('#saved [data-do=delete]');
    await audit(view, `delete dialog at ${width}px`);
  }
  assert.deepEqual(
    problems.filter((p) => !p.includes('Outside request: https://jdc724.github.io/')),
    [],
  );
  console.log(
    `Features work, ${LAYOUTS.length} layouts hold up with hard content, and no view or color set has automated accessibility violations at three widths.`,
  );
} finally {
  await browser.close();
  server.close();
}
