// Draws a sharing image on a canvas. The editor, the small previews and the batch tool all use this.
import { contrast, luminance, mix, ratio, readable, rgb } from './color.js';
import { FONTS, LAYOUTS } from './data.js';
import { pattern, tonesOf } from './pattern.js';

export const W = 1200;
export const H = 630;
const EDGE = 64; // X trims about 15px from the top and bottom, so keep everything well inside
const LATE = 1e6;

export const layoutOf = (design) => LAYOUTS.find((l) => l.id === design.layout) ?? LAYOUTS[0];
export const fontOf = (brand) =>
  brand.font === 'custom' && brand.customFont
    ? { family: 'Brand font', weight: 700 }
    : {
        family: (FONTS[brand.font] ?? FONTS.public)[0],
        weight: (FONTS[brand.font] ?? FONTS.public)[2],
      };

/** The colors for one image. Words always get a color that can be read on the background. */
export function colorsOf(brand, scheme, blend = false) {
  const spare = ['#14171c', '#ffffff', '#000000']; // one of these always reaches 4.5 to 1
  const second = brand.extra ?? mix(brand.bg, brand.accent, 0.5);
  let { bg, accent } = brand;
  let extra = second;
  let inks = [brand.ink, ...spare];
  if (scheme === 'light') {
    bg = mix('#ffffff', brand.bg, 0.05);
    inks = [brand.bg, brand.ink, ...spare];
    if (contrast(accent, bg) < 1.5) accent = contrast(brand.bg, bg) >= 1.5 ? brand.bg : '#14171c';
  } else if (scheme === 'deep') {
    bg = mix(brand.bg, '#08080c', 0.68);
    if (contrast(accent, bg) < 3) accent = contrast(brand.bg, bg) >= 3 ? brand.bg : '#ffffff';
  } else if (scheme === 'accent' || scheme === 'extra') {
    bg = scheme === 'accent' ? brand.accent : second;
    extra = scheme === 'accent' ? second : brand.accent;
    accent = brand.bg;
    inks = [brand.bg, brand.ink, ...spare];
  }
  if (contrast(accent, bg) < 1.25) accent = readable(bg, inks);
  if (contrast(extra, bg) < 1.25) extra = mix(bg, accent, 0.5);
  const ink = readable(bg, inks);
  const label = contrast(accent, bg) >= 4.5 ? accent : ink;
  // the far end of a blended background, kept to colors that the same words can be read on
  const end =
    blend &&
    [[extra, 0.7], [accent, 0.45], [extra, 0.45], [extra, 0.25], [accent, 0.2], ['#000000', 0.35], ['#ffffff', 0.35]] // prettier-ignore
      .map(([color, share]) => mix(bg, color, share))
      .find((color) => contrast(ink, color) >= 4.6 && contrast(label, color) >= 4.6);
  return { bg, ink, accent, extra, label, end: end || bg };
}

/* ---------- words ---------- */
const rtl = (text) => /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(text);
const graphemes = (s) => [...new Intl.Segmenter().segment(s)].map((x) => x.segment);
const unspaced = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\u0e00-\u0e7f]/;

function setFont(ctx, font, size, weight = font.weight) {
  ctx.font = `${weight} ${size}px "${font.family}", system-ui, sans-serif`;
  ctx.letterSpacing = `${size >= 44 ? -0.02 * size : 0}px`;
}
function greedy(ctx, tokens, width) {
  const lines = [];
  let line = '';
  for (const t of tokens) {
    if (line && ctx.measureText((line + t).trimEnd()).width > width) {
      lines.push(line.trim());
      line = t.trimStart();
    } else line += t;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
/** Breaks text into lines. `broken` is true when a single word is wider than the space. */
function wrap(ctx, text, width) {
  const tokens = [];
  let broken = false;
  for (const word of text.trim().split(/(?<=\s)/)) {
    if (ctx.measureText(word.trimEnd()).width <= width && !unspaced.test(word)) tokens.push(word);
    else {
      if (!unspaced.test(word)) broken = true;
      tokens.push(...graphemes(word));
    }
  }
  let lines = greedy(ctx, tokens, width);
  // even out the line lengths without adding a line
  if (lines.length > 1 && lines.length < 6) {
    let [low, high] = [width * 0.5, width];
    for (let i = 0; i < 7; i++) {
      const mid = (low + high) / 2;
      const next = greedy(ctx, tokens, mid);
      if (next.length <= lines.length && next.every((l) => ctx.measureText(l).width <= mid)) {
        high = mid;
        lines = next;
      } else low = mid;
    }
  }
  return { lines, broken };
}

/** Finds the largest size at which the text fits, and cuts the text only when the smallest doesn't. */
function fit(ctx, font, text, { w, h = LATE, max, min, rows = 9, weight, leading = 1.1 }) {
  text = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  for (let size = max; ; size -= 2) {
    setFont(ctx, font, size, weight);
    const { lines, broken } = wrap(ctx, text, w);
    const fits = lines.length <= rows && lines.length * size * leading <= h && !broken;
    if (fits || size <= min) {
      const room = Math.max(1, Math.min(rows, Math.floor(h / (size * leading))));
      const cut = lines.length > room;
      if (cut) {
        lines.length = room;
        let last = lines[room - 1];
        while (last && ctx.measureText(`${last}…`).width > w) last = graphemes(last).slice(0, -1).join('');
        lines[room - 1] = `${last.trimEnd()}…`;
      }
      return {
        lines,
        size,
        weight,
        leading,
        cut: cut || broken,
        h: lines.length * size * leading,
        w: Math.max(0, ...lines.map((l) => ctx.measureText(l).width)),
      };
    }
  }
}

/* ---------- backgrounds ---------- */
function cover(ctx, img, x, y, w, h, d) {
  const [iw, ih] = [img.naturalWidth || img.width || 1600, img.naturalHeight || img.height || 1000];
  const s = Math.max(w / iw, h / ih) * (d.zoom / 100);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + ((w - iw * s) * d.x) / 100, y + ((h - ih * s) * d.y) / 100, iw * s, ih * s);
  if (d.tone !== 'natural' && d.duo) {
    const wash = (how, color) => {
      ctx.globalCompositeOperation = how;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    wash('saturation', '#808080');
    if (d.tone === 'duo') {
      wash('multiply', d.duo[1]);
      wash('screen', d.duo[0]);
    }
  }
  ctx.restore();
}

/* ---------- the image ---------- */
export const dateParts = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') || Number.isNaN(+d)) return null;
  const part = (o) => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
  return {
    day: String(d.getUTCDate()),
    month: part({ month: 'long' }),
    weekday: part({ weekday: 'long' }),
    long: part({ dateStyle: 'full' }),
  };
};
export const bareQuote = (s) =>
  String(s ?? '')
    .trim()
    .replace(/^["“”]+|["“”]+$/g, '');

const duotone = ({ bg, accent, ink }) => {
  const [dark] = [bg, ink, accent].sort((a, b) => luminance(rgb(a)) - luminance(rgb(b)));
  const light = [accent, bg].find((c) => luminance(rgb(c)) > 0.25) ?? '#ffffff';
  return [mix(dark, '#000000', 0.25), mix('#ffffff', light, 0.55)];
};

/** Finds the words to highlight, even across lines. Returns line number => [from, to]. */
export function findMark(lines, mark) {
  const found = new Map();
  const want = String(mark ?? '')
    .replace(/\s+/g, '')
    .toLowerCase();
  if (!want) return found;
  const letters = [];
  lines.forEach((l, i) => {
    let at = 0;
    for (const ch of l) {
      if (ch.trim()) letters.push([ch.toLowerCase(), i, at, at + ch.length]);
      at += ch.length;
    }
  });
  const from = letters
    .map(([ch]) => ch)
    .join('')
    .indexOf(want);
  if (from < 0) return found;
  for (const [, i, a, b] of letters.slice(from, from + want.length))
    found.set(i, [found.get(i)?.[0] ?? a, b]);
  return found;
}
/** How highlighted words look. Falls back to an underline where no accent could be read as text. */
function markStyle(c, style) {
  const shape = contrast(c.accent, c.bg) >= contrast(c.extra, c.bg) ? c.accent : c.extra;
  if (style === 'block')
    return { block: true, fill: shape, ink: readable(shape, [c.bg, c.ink, '#14171c', '#ffffff', '#000000']) };
  const ink = [c.accent, c.extra].find(
    (x) => x !== c.ink && contrast(x, c.bg) >= 4.5 && contrast(x, c.end) >= 4.5,
  );
  return style === 'color' && ink ? { ink } : { fill: shape, ink: c.ink };
}

/**
 * Draws one image and reports what happened.
 * assets: { logo, photo, sample } as loaded pictures, or null.
 * Returns { boxes, cut, titleSize, colors, lowest }, where lowest is the weakest text contrast.
 */
export function draw(ctx, design, brand, assets = {}, { scale = 1, measure = true } = {}) {
  const layout = layoutOf(design);
  const font = fontOf(brand);
  const c = colorsOf(brand, design.scheme, design.blend);
  const photo = assets.photo ?? null;
  const panel = design.layout === 'panel';
  const center = panel || design.layout === 'home';
  const d = { ...design, duo: duotone(c) };
  const kind = layout.room || center ? d.pattern : 'none';
  const strip = !['none', 'edge'].includes(kind);
  const boxes = [];
  const cut = [];
  const jobs = []; // words, drawn after the background
  let titleSize = 0;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.imageSmoothingQuality = 'high';

  /* where the words go */
  const area = { x: EDGE, y: EDGE, w: W - EDGE * 2, h: H - EDGE * 2 };
  if (strip && layout.room) area.w = W - 378 - EDGE - 48;
  if (strip && center && !panel) ((area.x = 174), (area.w = W - 348));
  if (panel) Object.assign(area, { x: 220, y: 122, w: 760, h: 386 });
  else if (kind === 'edge') ((area.x += 28), (area.w -= 28));
  if (d.layout === 'side' || d.layout === 'arch') {
    area.w = 588;
    if (d.flip) area.x = W - EDGE - area.w;
  }

  /* logo and name along the bottom */
  const logo = assets.logo;
  const logoBox = (w, h) => {
    const [iw, ih] = [logo.naturalWidth || 300, logo.naturalHeight || 150];
    const s = Math.min(w / iw, h / ih);
    return { w: iw * s, h: ih * s };
  };
  const placeLogo = (x, y, size) => {
    jobs.push(() => {
      if (brand.tile) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x - 12, y - 12, size.w + 24, size.h + 24, 12);
        ctx.fill();
      }
      ctx.drawImage(logo, x, y, size.w, size.h);
    });
  };
  const write = (name, t, x, y, w, color, align = 'start') => {
    if (!t.lines.length) return;
    if (t.cut) cut.push(name);
    const right = align === 'start' && rtl(t.lines.join(' '));
    boxes.push({ name, color, x: center ? x + (w - t.w) / 2 : right ? x + w - t.w : x, y, w: t.w, h: t.h });
    const marks = name === 'title' && !rtl(t.lines.join(' ')) ? findMark(t.lines, d.mark) : new Map();
    const style = markStyle(c, d.markStyle);
    if (marks.size && style.ink !== color && !style.block)
      boxes.push({ ...boxes.at(-1), name: 'highlight', color: style.ink });
    jobs.push(() => {
      setFont(ctx, font, t.size, t.weight);
      ctx.direction = rtl(t.lines.join(' ')) ? 'rtl' : 'ltr';
      const at = (i) => y + t.size * t.leading * i + t.size * (t.leading / 2 + 0.35);
      const start = (l) => (align === 'center' ? x + (w - ctx.measureText(l).width) / 2 : x);
      const wide = (l) => ctx.measureText(l).width;
      ctx.textAlign = 'left';
      // blocks and underlines first, so they never cover a letter on the next line
      for (const [i, [from, to]] of marks) {
        const l = t.lines[i];
        const left = start(l) + wide(l.slice(0, from));
        const size = wide(l.slice(from, to)) + 0.02 * t.size;
        ctx.fillStyle = style.fill;
        ctx.beginPath();
        if (style.block)
          ctx.roundRect(
            left - t.size * 0.1,
            at(i) - t.size * 0.8,
            size + t.size * 0.2,
            t.size * 1.01,
            t.size * 0.08,
          );
        else if (style.fill) ctx.roundRect(left, at(i) + t.size * 0.1, size, t.size * 0.09, t.size * 0.045);
        if (style.fill) ctx.fill();
      }
      t.lines.forEach((l, i) => {
        ctx.fillStyle = color;
        if (right) {
          ctx.textAlign = 'right';
          return ctx.fillText(l, x + w, at(i));
        }
        const mark = marks.get(i);
        if (!mark) return ctx.fillText(l, start(l), at(i));
        const left = start(l);
        ctx.fillText(l.slice(0, mark[0]), left, at(i));
        ctx.fillText(l.slice(mark[1]), left + wide(l.slice(0, mark[1])), at(i));
        ctx.fillStyle = style.ink;
        ctx.fillText(l.slice(...mark), left + wide(l.slice(0, mark[0])), at(i));
      });
    });
  };

  if (!center) {
    const name = brand.showName || !logo ? brand.name.trim() : '';
    const size = logo && logoBox(260, brand.tile ? 48 : 60);
    if (logo || name) {
      const pad = logo && brand.tile ? 12 : 0;
      const mid = area.y + area.h - 30;
      if (logo) placeLogo(area.x + pad, mid - size.h / 2, size);
      const from = logo ? size.w + pad * 2 + 20 : 0;
      if (name) {
        const t = fit(ctx, font, name, {
          w: area.w - from,
          max: 28,
          min: 22,
          rows: 1,
          weight: 600,
          leading: 1.2,
        });
        write('organization name', t, area.x + from, mid - t.h / 2, area.w - from, c.ink);
      }
      area.h -= 60 + 30;
    }
  }

  /* build the stack of words, then place it */
  const stack = [];
  let used = 0;
  const add = (gap, h, place) => {
    if (stack.length) used += gap;
    stack.push({ gap: stack.length ? gap : 0, h, place });
    used += h;
  };
  const words = (name, text, gap, color, options) => {
    if (!String(text ?? '').trim()) return null;
    const t = fit(ctx, font, text, { w: area.w, ...options });
    return [gap, t.h, (y) => write(name, t, area.x, y, area.w, color, center ? 'center' : 'start'), t];
  };
  const title = (text, gap, after, max, min, options = {}) => {
    const t = words('title', text, gap, c.ink, {
      h: Math.max(60, area.h - used - (stack.length ? gap : 0) - after),
      max,
      min,
      leading: 1.07,
      ...options,
    });
    if (t) {
      titleSize = t[3].size;
      add(...t);
    }
  };
  const label = () => {
    const t = words('small line', d.label, 0, c.label, {
      max: 30,
      min: 26,
      rows: 1,
      weight: 700,
      leading: 1.2,
    });
    if (t) add(...t);
  };
  const support = (text, name = 'supporting line') =>
    words(name, text, 22, c.ink, {
      max: 34,
      min: 28,
      rows: ['number', 'event', 'home'].includes(d.layout) ? 2 : 3,
      weight: 500,
      leading: 1.3,
    });
  const takes = (t) => (t ? t[0] + t[1] : 0);

  if (panel) {
    if (logo) {
      const size = logoBox(260, 64);
      add(0, size.h, (y) => placeLogo((W - size.w) / 2, y, size));
    }
    const small = words('small line', d.label, 22, c.label, {
      max: 30,
      min: 26,
      rows: 1,
      weight: 700,
      leading: 1.2,
    });
    if (small) add(...small);
    const by =
      (brand.showName || !logo) &&
      words('organization name', brand.name, 30, c.ink, {
        max: 28,
        min: 22,
        rows: 1,
        weight: 600,
        leading: 1.2,
      });
    const line = support(d.text);
    title(d.title, 16, takes(line) + takes(by), 84, 40);
    if (line) add(...line);
    if (by) add(...by);
  } else if (center) {
    if (logo) {
      const size = logoBox(560, d.title.trim() ? 190 : 300);
      add(0, size.h, (y) => placeLogo((W - size.w) / 2, y, size));
    }
    const line = support(d.text);
    title(d.title, 40, takes(line), logo ? 68 : 96, 44);
    if (line) add(...line);
  } else if (d.layout === 'poster') {
    label();
    title(d.title, 14, 0, 210, 56, { leading: 1.02 });
  } else if (d.layout === 'list') {
    label();
    const gap = 14;
    const lines = d.points
      .split('\n')
      .map((l) => l.replace(/^[\s•*-]+/, '').trim())
      .filter(Boolean);
    const measure = (rows) =>
      lines
        .slice(0, 4)
        .map((l) =>
          fit(ctx, font, l, { w: area.w - 52, max: 34, min: 28, rows, weight: 500, leading: 1.25 }),
        );
    const tall = (list) => list.reduce((n, t) => n + t.h + gap, 0);
    let points = measure(2);
    if (tall(points) > area.h * 0.56) points = measure(1);
    if (lines.length > 4) cut.push('list');
    title(d.title, 16, tall(points) + 12, 72, 40);
    points.forEach((t, i) =>
      add(i ? gap : 26, t.h, (y) => {
        jobs.push(() => {
          ctx.strokeStyle = c.label;
          ctx.lineWidth = 6;
          ctx.lineCap = ctx.lineJoin = 'round';
          ctx.beginPath();
          const mid = y + (t.size * t.leading) / 2;
          ctx.moveTo(area.x + 4, mid + 1);
          ctx.lineTo(area.x + 13, mid + 10);
          ctx.lineTo(area.x + 31, mid - 11);
          ctx.stroke();
        });
        write('list', t, area.x + 52, y, area.w - 52, c.ink);
      }),
    );
  } else if (d.layout === 'number') {
    label();
    const line = support(d.text);
    if (d.figure.trim()) {
      const t = words('number', d.figure, 4, c.label, {
        max: d.title.length + d.text.length > 90 ? 150 : 230,
        min: 90,
        rows: 1,
        leading: 1,
      });
      add(...t);
    }
    title(d.title, 14, takes(line), 52, 38, { weight: 600, leading: 1.14 });
    if (line) add(...line);
  } else if (d.layout === 'quote' || d.layout === 'article') {
    const quote = d.layout === 'quote';
    const face = photo ? 96 : 0;
    const from = face ? face + 22 : 0;
    const w = area.w - from;
    const who =
      d.name.trim() && fit(ctx, font, d.name, { w, max: 32, min: 26, rows: 1, weight: 700, leading: 1.25 });
    const what =
      d.role.trim() && fit(ctx, font, d.role, { w, max: 28, min: 24, rows: 1, weight: 500, leading: 1.3 });
    const text = (who?.h ?? 0) + (what?.h ?? 0);
    const tall = Math.max(face, text);
    if (quote) {
      add(0, 62, (y) =>
        jobs.push(() => {
          ctx.fillStyle = c.label;
          for (const dx of [0, 58]) {
            ctx.beginPath();
            [
              [0, 58],
              [0, 30],
              [18, 0],
              [40, 0],
              [28, 28],
              [46, 28],
              [46, 58],
            ].forEach(([px, py]) => ctx.lineTo(area.x + dx + px, y + py));
            ctx.fill();
          }
        }),
      );
    } else label();
    title(
      quote ? bareQuote(d.title) : d.title,
      20,
      tall ? tall + 32 : 0,
      quote ? 66 : 80,
      40,
      quote ? { leading: 1.14 } : {},
    );
    if (tall)
      add(32, tall, (y) => {
        if (photo)
          jobs.push(() => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(area.x + face / 2, y + face / 2, face / 2, 0, 7);
            ctx.clip();
            cover(ctx, photo, area.x, y, face, face, d);
            ctx.restore();
          });
        const top = y + (tall - text) / 2;
        if (who) write('name', who, area.x + from, top, w, c.ink);
        if (what) write('job title', what, area.x + from, top + (who?.h ?? 0), w, c.ink);
      });
  } else {
    label();
    const when = d.layout === 'event' && dateParts(d.date);
    const line = support(d.text);
    if (when) {
      const daySize = d.title.length + d.text.length > 90 ? 112 : 148;
      const day = fit(ctx, font, when.day, { w: 260, max: daySize, min: daySize, rows: 1, leading: 0.86 });
      const left = area.x + day.w + 24;
      const w = area.w - day.w - 24;
      const month = fit(ctx, font, when.month, { w, max: 50, min: 30, rows: 1, leading: 1.15 });
      const week = fit(ctx, font, when.weekday, { w, max: 32, min: 24, rows: 1, weight: 600, leading: 1.25 });
      add(16, day.h, (y) => {
        write('date', day, area.x, y, day.w, c.label);
        const top = y + (day.h - month.h - week.h) / 2;
        write('date', month, left, top, w, c.label);
        write('date', week, left, top + month.h, w, c.ink);
      });
    }
    title(d.title, 18, takes(line), { event: 72, side: 76, arch: 76, cover: 72 }[d.layout] ?? 96, 42);
    if (line) add(...line);
  }

  const slack = Math.max(0, area.h - used);
  const top = area.y + (d.layout === 'cover' ? slack : slack / 2);
  let y = top;
  for (const s of stack) {
    y += s.gap;
    s.place(y);
    y += s.h;
  }

  /* paint */
  const ground = () => {
    if (c.end === c.bg) return c.bg;
    const fade = ctx.createLinearGradient(0, H, W, 0);
    fade.addColorStop(0.1, c.bg);
    fade.addColorStop(0.95, c.end);
    return fade;
  };
  ctx.fillStyle = ground();
  ctx.fillRect(0, 0, W, H);
  const picture = photo ?? assets.sample;
  if (d.layout === 'side' && picture) cover(ctx, picture, d.flip ? 0 : 700, 0, 500, H, d);
  if (d.layout === 'cover' && picture) {
    cover(ctx, picture, 0, 0, W, H, d);
    // the shade sits behind the words and clears toward the far side, so the photo still shows
    const layer = Object.assign(document.createElement('canvas'), {
      width: ctx.canvas.width,
      height: ctx.canvas.height,
    });
    const veil = layer.getContext('2d');
    veil.setTransform(scale, 0, 0, scale, 0, 0);
    const shade = veil.createLinearGradient(0, 0, 0, H);
    // a little further from the words than the background is, for bright and busy photos
    const veilColor = mix(c.bg, luminance(rgb(c.ink)) > 0.3 ? '#000000' : '#ffffff', 0.3);
    const tint = (a) =>
      `${veilColor}${Math.round(a * 255)
        .toString(16)
        .padStart(2, '0')}`;
    const full = d.shade / 100;
    const start = Math.max(0, (top - 24) / H);
    shade.addColorStop(0, tint(start ? 0 : full));
    shade.addColorStop(Math.max(0, start - 0.22), tint(start > 0.22 ? 0 : full * 0.5));
    shade.addColorStop(start, tint(full));
    shade.addColorStop(1, tint(Math.min(1, full * 1.1)));
    veil.fillStyle = shade;
    veil.fillRect(0, 0, W, H);
    const right = Math.max(EDGE, ...boxes.map((b) => b.x + b.w)) + 30;
    const left = Math.min(W - EDGE, ...boxes.map((b) => b.x)) - 30;
    const mirrored = boxes.some((b) => b.x > W / 2);
    if (left > 0 && (mirrored ? left > 200 : right < W - 200)) {
      const clear = veil.createLinearGradient(0, 0, W, 0);
      const solid = mirrored ? left / W : right / W;
      clear.addColorStop(0, mirrored ? '#0003' : '#000');
      clear.addColorStop(solid, '#000');
      clear.addColorStop(1, mirrored ? '#000' : '#0003');
      veil.globalCompositeOperation = 'destination-in';
      veil.fillStyle = clear;
      veil.fillRect(0, 0, W, H);
    }
    ctx.drawImage(layer, 0, 0, W, H);
  }
  if (d.layout === 'arch' && picture) {
    const x = d.flip ? 84 : 744;
    const disc = (cx, cy, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 7);
      ctx.fill();
    };
    disc(x + 372, 190, 132, c.extra);
    disc(x, 520, 84, c.accent);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.arc(x + 186, 64 + 186, 186, Math.PI, 0);
    ctx.lineTo(x + 372, H);
    ctx.clip();
    cover(ctx, picture, x, 64, 372, H - 64, d);
    ctx.restore();
  }
  const tones = tonesOf(c);
  if (panel) {
    if (strip) {
      // the surround is a step away from the panel, so the panel stands out on every background
      const around = mix(c.bg, c.ink, 0.1);
      ctx.fillStyle = around;
      ctx.fillRect(0, 0, W, H);
      pattern(ctx, kind, W, tones, around, d.seed);
    } else {
      ctx.fillStyle = c.accent;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = ground();
    ctx.fillRect(150, 80, 900, 470);
  }
  if (strip && layout.room) pattern(ctx, kind, 378, tones, c.bg, d.seed);
  if (strip && center && !panel) {
    pattern(ctx, kind, 126, tones, c.bg, d.seed);
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    pattern(ctx, kind, 126, tones, c.bg, d.seed);
    ctx.restore();
  }
  if (kind === 'edge' && !panel) {
    ctx.fillStyle = c.accent;
    ctx.fillRect(0, 0, 32, H);
  }

  /* contrast: known on a flat background, measured from the pixels on a photo */
  let lowest = Math.min(...boxes.flatMap((b) => [contrast(b.color, c.bg), contrast(b.color, c.end)]));
  if (d.layout === 'cover' && picture && measure && boxes.length)
    lowest = Math.min(...boxes.map((b) => measured(ctx, b, scale)));
  for (const job of jobs) job();
  return { boxes, cut: [...new Set(cut)], titleSize, colors: c, lowest: boxes.length ? lowest : 21 };
}

/** Weakest contrast between a text color and what is behind it, ignoring the odd 1% of stray pixels. */
function measured(ctx, box, scale) {
  const [x, y] = [Math.max(0, Math.floor(box.x * scale)), Math.max(0, Math.floor(box.y * scale))];
  const w = Math.max(1, Math.min(ctx.canvas.width - x, Math.ceil(box.w * scale)));
  const h = Math.max(1, Math.min(ctx.canvas.height - y, Math.ceil(box.h * scale)));
  const { data } = ctx.getImageData(x, y, w, h);
  const all = [];
  for (let i = 0; i < data.length; i += 4 * 7) all.push(luminance([data[i], data[i + 1], data[i + 2]]));
  all.sort((a, b) => a - b);
  const ink = luminance([1, 3, 5].map((i) => parseInt(box.color.slice(i, i + 2), 16)));
  const at = (share) => ratio(ink, all[Math.floor((all.length - 1) * share)]);
  // a background that runs from darker to lighter than the text must cross it somewhere
  const [dark, light] = [all[Math.floor((all.length - 1) * 0.01)], all[Math.floor((all.length - 1) * 0.99)]];
  return dark < ink && light > ink ? 1 : Math.min(at(0.01), at(0.99));
}

/** A small square sample of a background, for the buttons that choose one. */
export function swatch(canvas, kind, brand, design) {
  const ctx = canvas.getContext('2d');
  const c = colorsOf(brand, design.scheme, design.blend);
  const s = canvas.width / 378;
  ctx.setTransform(s, 0, 0, s, -(W - 378) * s, -126 * s);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  pattern(ctx, kind, 378, tonesOf(c), c.bg, design.seed);
  if (kind === 'edge') {
    ctx.fillStyle = c.accent;
    ctx.fillRect(W - 378, 0, 70, H);
  }
}
