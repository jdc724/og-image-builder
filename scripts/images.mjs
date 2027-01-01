// Remakes the pictures of this app: its own sharing image, the touch icon and the README screenshots.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const IMG = fileURLToPath(new URL('../assets/img/', import.meta.url));
const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await context.addInitScript(() => localStorage.setItem('og-image-builder-connect-closed', '1'));
const page = await context.newPage();
await page.goto(url);
await page.waitForSelector('html[data-ready]');

// the app's own sharing image, made with the app
const card = await page.evaluate(async () => {
  const { draw } = await import('./assets/js/card.js');
  const { BRAND, DESIGN } = await import('./assets/js/data.js');
  await document.fonts.load('700 90px "Unbounded"');
  const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 });
  draw(
    canvas.getContext('2d'),
    {
      ...DESIGN,
      title: 'OG Image Builder',
      pattern: 'hills',
      blend: true,
      text: 'Branded sharing images for every page on your website',
    },
    { ...BRAND, name: '', font: 'unbounded' },
  );
  return canvas.toDataURL('image/png').split(',')[1];
});
// the artwork behind the headings, for pages that open before any brand is chosen
const art = await page.evaluate(() => JSON.parse(localStorage.getItem('og-image-builder-theme'))['--art']);
writeFileSync(`${IMG}art.png`, Buffer.from(art.split(',')[1].replace(/\)$/, ''), 'base64'));
writeFileSync(`${IMG}social-card.png`, Buffer.from(card, 'base64'));

await page.click('header a[href="#brand"]');
await page.fill('#b-name', 'Lakeview County Health');
await page.waitForTimeout(600);
await page.screenshot({ path: `${IMG}screenshot-brand.png` });
await page.click('header a[href="#edit"]');
await page.fill('#f-url', 'https://example.org/quit-smoking');
await page.waitForTimeout(900);
await page.evaluate(() => scrollTo(0, 0));
await page.screenshot({ path: `${IMG}screenshot-editor.png` });
await page.click('header a[href="#many"]');
await page.fill(
  '#m-text',
  'label,title\nClinics,Flu and COVID-19 vaccine clinics\nFood,Restaurant inspection scores\nWater,Test your well water\nFamilies,Home visits for new parents\nData,County health profile\nHelp,Free naloxone and training',
);
await page.selectOption('#m-pattern', 'waves');
await page.click('#m-read');
await page.waitForSelector('#m-list li');
await page.waitForTimeout(600);
await page.evaluate(() =>
  scrollTo(0, document.getElementById('h-zip').getBoundingClientRect().top + scrollY - 24),
);
await page.screenshot({ path: `${IMG}screenshot-many.png` });

const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
await icon.setContent(
  `<style>body{margin:0;background:#4f110c}svg{display:block;width:180px}</style>${readFileSync(`${IMG}favicon.svg`, 'utf8')}`,
);
await icon.screenshot({ path: `${IMG}apple-touch-icon.png` });
await browser.close();
server.close();
console.log('Images updated.');
