// Writes guide/index.html, 404.html, sitemap.xml and the marked blocks in index.html.
// Run "npm run build" after editing. "npm run build -- --check" fails if the output is out of date.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc } from '../assets/js/share.js';
import { GUIDE, SOURCES } from './guide.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const site = JSON.parse(readFileSync(join(ROOT, 'site.json'), 'utf8'));
const { site: SITE, updated: UPDATED, connect: CONNECT, repository: REPO } = site;
const NAME = 'OG Image Builder';
const longDate = new Date(`${UPDATED}T12:00:00Z`).toLocaleDateString('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const seo = ({ title, description, path, base, data }) => `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta name="theme-color" content="#4f110c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}assets/img/social-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="OG Image Builder. Branded sharing images for every page on your website.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}assets/img/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>${
  !path && site.googleSiteVerification
    ? `\n<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">`
    : ''
}`;

// Floating invitation. It stays hidden unless connect.js runs, so it can always be closed.
const connect = (base) =>
  CONNECT
    ? `
<aside class="connect" id="connect" aria-label="Connect with ${esc(CONNECT.name)}" hidden>
<img src="${base}${CONNECT.photo}" alt="${esc(CONNECT.name)}" width="72" height="72">
<div><p><strong>${esc(CONNECT.message)}</strong></p>
<p>${esc(CONNECT.invitation)}</p>
<a href="${esc(CONNECT.url)}" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6"/></svg>${esc(CONNECT.button)}<span class="vh"> with ${esc(CONNECT.name)} on LinkedIn (opens in a new tab)</span></a></div>
<button type="button" id="connect-close"><span class="vh">Close this message</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button>
</aside>
<script src="${base}assets/js/connect.js" defer></script>`
    : '';
const footer = (base) => `<footer>
<p>Your images, logo and brand stay in this browser. Nothing is sent anywhere.</p>
<p>The images you make are yours, with no credit needed. The people, places and numbers in the examples are invented.</p>
<p>Updated <time datetime="${UPDATED}">${longDate}</time>.</p>
<nav aria-label="Footer"><ul><li><a href="${base || './'}">Editor</a></li><li><a href="${base}guide/">Guide</a></li><li><a href="${REPO}">Source code on GitHub</a></li><li><a href="${REPO}/issues/new/choose">Report a problem</a></li></ul></nav>
</footer>${connect(base)}`;

const out = new Map();

/* ---------- home page ---------- */
const HOME = {
  title: 'OG Image Builder: Free Branded Open Graph Images',
  description:
    'Make branded Open Graph sharing images for one page or hundreds. Get the meta tags and alt text too. Free, private and accessible.',
};
let index = readFileSync(join(ROOT, 'index.html'), 'utf8');
const fill = (name, html) => {
  const marks = new RegExp(`(<!-- ${name}:start -->\\n)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!marks.test(index)) throw new Error(`index.html is missing the ${name} marks`);
  index = index.replace(marks, (_, a, b) => `${a}${html}\n${b}`);
};
fill(
  'seo',
  seo({
    ...HOME,
    path: '',
    base: '',
    data: {
      '@graph': [
        { '@type': 'WebSite', name: NAME, url: SITE, inLanguage: 'en' },
        {
          '@type': 'WebApplication',
          name: NAME,
          url: SITE,
          description: HOME.description,
          applicationCategory: 'DesignApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          image: `${SITE}assets/img/social-card.png`,
          dateModified: UPDATED,
        },
      ],
    },
  }),
);
fill('footer', footer(''));
out.set('index.html', index);

/* ---------- guide ---------- */
const guide = {
  title: 'Guide to Open Graph Images: Size, Tags and Alt Text',
  description:
    'How to make a sharing image that fits every app, write its alt text, add the Open Graph meta tags and fix an old preview.',
};
out.set(
  'guide/index.html',
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${seo({
  ...guide,
  path: 'guide/',
  base: '../',
  data: {
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: 'Guide to Open Graph images',
        description: guide.description,
        url: `${SITE}guide/`,
        inLanguage: 'en',
        dateModified: UPDATED,
        isPartOf: { '@type': 'WebSite', name: NAME, url: SITE },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          ['Editor', SITE],
          ['Guide', `${SITE}guide/`],
        ].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
      },
    ],
  },
})}
<link rel="stylesheet" href="../assets/css/fonts.css">
<link rel="stylesheet" href="../assets/css/app.css">
<link rel="stylesheet" href="../assets/css/pages.css">
<script src="../assets/js/theme.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header>
<a class="brand" href="../">${NAME}</a>
<nav aria-label="Main"><ul><li><a href="../#edit">Editor</a></li><li><a href="../#brand">Brand</a></li><li><a href="../#many">Many pages</a></li><li><a href="../#saved">My images</a></li><li><a href="./" aria-current="page">Guide</a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
<div class="hero">
<h1>Guide to Open Graph images</h1>
<p>An Open Graph image is the picture people see when someone shares a link to your page.</p>
<a class="cta" href="../">Make an image</a>
</div>
<div class="doc">${GUIDE}
<h2 id="sources">Sources</h2>
<ul class="sources">
${SOURCES.map(([title, by, url]) => `<li><a href="${esc(url)}">${esc(title)}</a>, ${esc(by)}</li>`).join('\n')}
</ul>
</div>
</main>
${footer('../')}
</body>
</html>
`,
);

/* ---------- the rest ---------- */
out.set(
  '404.html',
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found | ${NAME}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="${SITE}assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${SITE}assets/css/fonts.css">
<link rel="stylesheet" href="${SITE}assets/css/app.css">
<link rel="stylesheet" href="${SITE}assets/css/pages.css">
</head>
<body>
<main>
<div class="hero"><h1>Page not found</h1><p>The page may have moved.</p><a class="cta" href="${SITE}">Open the image builder</a></div>
</main>
</body>
</html>
`,
);
out.set(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'guide/'].map((p) => `<url><loc>${SITE}${p}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}
</urlset>
`,
);

let stale = 0;
for (const [file, text] of out) {
  const path = join(ROOT, file);
  if (existsSync(path) && readFileSync(path, 'utf8') === text) continue;
  stale++;
  if (process.argv.includes('--check')) console.error(`Out of date: ${file}`);
  else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    console.log(`Wrote ${file}`);
  }
}
if (stale && process.argv.includes('--check')) {
  console.error('Run "npm run build" and commit the result.');
  process.exit(1);
}
