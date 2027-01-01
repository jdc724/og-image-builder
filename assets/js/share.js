// Words that go with an image: alt text, meta tags, file names and checks. Nothing here touches the page.
import { bareQuote, dateParts, findMark, layoutOf } from './card.js';

const clean = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();
const stop = (s) => (s && !/[.!?…:]["”]?$/.test(s) ? `${s}.` : s);
export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const slug = (s) =>
  clean(s)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '') || 'sharing-image';

/** The words in the image, in reading order. */
export function suggestAlt(d, brand) {
  const has = new Set(layoutOf(d).fields);
  const get = (f) => (has.has(f) ? clean(d[f]) : '');
  const by = [get('name'), get('role')].filter(Boolean).join(', ');
  let parts;
  if (d.layout === 'quote') parts = [bareQuote(get('title')) && `“${bareQuote(get('title'))}”`, stop(by)];
  else if (d.layout === 'number')
    parts = [stop(get('label')), stop(clean(`${get('figure')} ${get('title')}`)), stop(get('text'))];
  else {
    const when = d.layout === 'event' && dateParts(d.date)?.long;
    parts = [
      stop(get('label')),
      stop(get('title')),
      stop([when, get('text')].filter(Boolean).join(', ')),
      stop(
        has.has('points')
          ? String(d.points ?? '')
              .split('\n')
              .map(clean)
              .filter(Boolean)
              .join('; ')
          : '',
      ),
      stop(by && `By ${by}`),
    ];
  }
  if (d.layout !== 'home') parts.push(stop(clean(brand.name)));
  return parts.filter(Boolean).join(' ');
}

const pageTitleFrom = (d) =>
  d.layout === 'quote'
    ? clean(d.name && `${d.name}: “${bareQuote(d.title)}”`) || bareQuote(d.title)
    : d.layout === 'number'
      ? clean(`${d.figure} ${d.title}`)
      : clean(d.title);

/** Everything about the page, with the automatic values filled in. */
export function pageOf(d, brand, extension = 'png') {
  const title = d.pageTitle ?? pageTitleFrom(d);
  const url = clean(d.url);
  let image = d.imageUrl === null ? '' : clean(d.imageUrl);
  if (d.imageUrl === null && isUrl(url))
    image = `${new URL(url).origin}/images/${slug(pageTitleFrom(d))}.${extension}`;
  return {
    title: clean(title),
    text: clean(d.pageText ?? (layoutOf(d).fields.includes('text') ? d.text : '')),
    alt: clean(d.alt ?? suggestAlt(d, brand)),
    url,
    image,
    site: clean(brand.name),
    type: d.type,
  };
}
export const isUrl = (s) => {
  try {
    return /^https?:$/.test(new URL(s).protocol);
  } catch {
    return false;
  }
};

export function metaTags(page, { width = 1200, height = 630 } = {}) {
  const tag = (kind, name, value) => value && `<meta ${kind}="${name}" content="${esc(value)}">`;
  return [
    tag('property', 'og:type', page.type),
    tag('property', 'og:site_name', page.site),
    tag('property', 'og:title', page.title),
    tag('property', 'og:description', page.text),
    tag('property', 'og:url', page.url),
    tag('property', 'og:image', page.image || 'https://example.org/your-image.png'),
    tag('property', 'og:image:width', String(width)),
    tag('property', 'og:image:height', String(height)),
    tag('property', 'og:image:alt', page.alt),
    tag('name', 'twitter:card', 'summary_large_image'),
    tag('name', 'twitter:image:alt', page.alt),
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Things to fix or consider. Each is { level: 'fix' | 'tip', text, field }.
 * report comes from draw(); bytes is the size of the file, when known.
 */
export function check(d, brand, report, { bytes = 0, hasPhoto = false, extension = 'png' } = {}) {
  const out = [];
  const fix = (text, field) => out.push({ level: 'fix', text, field });
  const tip = (text, field) => out.push({ level: 'tip', text, field });
  const layout = layoutOf(d);
  const page = pageOf(d, brand, extension);

  if (!clean(d.title)) fix(d.layout === 'quote' ? 'Add the quote.' : 'Add a title.', 'title');
  if (d.layout === 'number' && !clean(d.figure)) fix('Add the number.', 'figure');
  if (d.layout === 'event' && !dateParts(d.date)) fix('Add the event date.', 'date');
  if (layout.photo && !hasPhoto) fix('Add your own photo. The one shown is only a sample.', 'photo');
  for (const name of report.cut) fix(`Shorten the ${name}. It doesn’t fit, so part of it is cut off.`);
  if (report.lowest < 4.5)
    fix(
      `Make the words easier to read. Their contrast with the photo drops to ${report.lowest.toFixed(1)} to 1, and WCAG asks for at least 4.5 to 1. Add shade or move the photo.`,
      'shade',
    );
  if (d.layout === 'list' && !clean(d.points)) fix('Add at least one item to the list.', 'points');
  if (clean(d.mark) && clean(d.title) && !findMark([clean(d.title)], d.mark).size)
    tip(`The title doesn’t include “${clean(d.mark)}”, so nothing is highlighted.`, 'mark');
  if (!page.alt) fix('Describe the image in the alt text.', 'alt');
  if (page.alt.length > 420)
    fix(`Shorten the alt text. X allows 420 characters, and this has ${page.alt.length}.`, 'alt');
  if (page.url && !isUrl(page.url)) fix('The page address should start with https://', 'url');
  if (page.image && !isUrl(page.image))
    fix('The image address must be a full address that starts with https://', 'image-url');

  if (
    !out.some((o) => o.field === 'title') &&
    report.titleSize &&
    report.titleSize < 48 &&
    d.layout !== 'number'
  )
    tip('A shorter title would be larger, and easier to read on a phone.', 'title');
  if ((layout.photo || layout.portrait) && hasPhoto && d.alt === null)
    tip('Say what the photo shows in the alt text. So far it has only the words.', 'alt');
  if (!page.url) tip('Add the page address to finish the meta tags.', 'url');
  if (page.title.length > 70)
    tip(
      `The page title has ${page.title.length} characters. Some apps cut titles off after about 70.`,
      'page-title',
    );
  if (page.text.length > 200)
    tip(
      `The page description has ${page.text.length} characters. Apps may cut it off after 200.`,
      'page-text',
    );
  if (bytes > 5e6)
    fix('The file is over 5 MB, the limit on LinkedIn and X. Choose JPEG or standard size.', 'format');
  else if (bytes > 6e5)
    tip('The file is over 600 KB, so WhatsApp may not show it. Choose JPEG or standard size.', 'format');
  if (clean(brand.name) === 'Your organization')
    fix('Replace “Your organization” with your own name on the Brand page.', 'brand');
  return out;
}
