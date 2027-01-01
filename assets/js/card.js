// Draws a sharing image on a canvas. The editor, the small previews and the batch tool all use this.
import { contrast, luminance, mix, ratio, readable } from './color.js';
import { FONTS, LAYOUTS } from './data.js';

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

/** The colors for one image. Words always get a color that can be read on a flat background. */
export function colorsOf(brand, scheme) {
  const spare = ['#14171c', '#ffffff', '#000000']; // one of these always reaches 4.5 to 1
  let { bg, accent } = brand;
  let inks = [brand.ink, ...spare];
  if (scheme === 'light') {
    bg = mix('#ffffff', brand.bg, 0.05);
    inks = [brand.bg, brand.ink, ...spare];
    if (contrast(accent, bg) < 1.5) accent = contrast(brand.bg, bg) >= 1.5 ? brand.bg : '#14171c';
  } else if (scheme === 'accent') {
    bg = brand.accent;
    accent = brand.bg;
    inks = [brand.bg, brand.ink, ...spare];
  }
  const ink = readable(bg, inks);
  return { bg, ink, accent, label: contrast(accent, bg) >= 4.5 ? accent : ink };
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
  ctx.restore();
}

// each letter is one square of the quilt: shape, then color
const QUILT = ['qa', 'c2', 'r3', 's2', 'h1', 'd3', 'p1', 'a2', 'o1', 't3', 'r1', 'q2', 'h3', 'p2', 'c1'];
const BARS = [0.34, 0.22, 0.47, 0.4, 0.63, 0.56, 0.84];

/** Draws a pattern in a strip against the right edge. Mirror the canvas first for the left edge. */
function pattern(ctx, kind, w, c) {
  const x = W - w;
  const tones = {
    1: c.accent,
    2: mix(c.bg, c.ink, 0.16),
    3: mix(c.bg, c.accent, 0.5),
    a: c.accent,
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, 0, w, H);
  ctx.clip();
  if (kind === 'quilt') {
    const s = H / 5;
    const columns = Math.max(1, Math.round(w / s));
    for (let i = 0; i < columns * 5; i++) {
      const [shape, tone] = QUILT[(i * (columns === 1 ? 4 : 1)) % QUILT.length];
      const cx = W - columns * s + (i % columns) * s;
      const cy = Math.floor(i / columns) * s;
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      if (shape === 'q') (ctx.moveTo(cx, cy), ctx.arc(cx, cy, s, 0, Math.PI / 2));
      if (shape === 'r') (ctx.moveTo(cx + s, cy), ctx.arc(cx + s, cy, s, Math.PI / 2, Math.PI));
      if (shape === 'p') (ctx.moveTo(cx + s, cy + s), ctx.arc(cx + s, cy + s, s, Math.PI, Math.PI * 1.5));
      if (shape === 'a') (ctx.moveTo(cx, cy + s), ctx.arc(cx, cy + s, s, Math.PI * 1.5, Math.PI * 2));
      if (shape === 'c') ctx.arc(cx + s / 2, cy + s / 2, s / 2, 0, 7);
      if (shape === 'o') ctx.arc(cx + s / 2, cy + s / 2, s / 4, 0, 7);
      if (shape === 's') ctx.rect(cx, cy, s, s);
      if (shape === 'h') ctx.arc(cx + s / 2, cy + s, s / 2, Math.PI, 0);
      if (shape === 'd') (ctx.moveTo(cx, cy), ctx.lineTo(cx + s, cy + s), ctx.lineTo(cx, cy + s));
      if (shape === 't') (ctx.moveTo(cx + s, cy), ctx.lineTo(cx + s, cy + s), ctx.lineTo(cx, cy));
      ctx.fill();
    }
  }
  if (kind === 'arcs') {
    const step = w / 7;
    ctx.lineWidth = step * 0.52;
    for (let i = 0; i < 7; i++) {
      ctx.strokeStyle = tones[[1, 1, 3, 1, 2, 3, 2][i]];
      ctx.beginPath();
      ctx.arc(W, H / 2, step * (i + 0.6), 0, 7);
      ctx.stroke();
    }
  }
  if (kind === 'bars') {
    const n = w < 200 ? 3 : 7;
    const step = w / n;
    BARS.slice(-n).forEach((tall, i) => {
      ctx.fillStyle = tones[i === n - 1 ? 1 : i % 2 ? 3 : 2];
      ctx.fillRect(x + step * i, H * (1 - tall), step * 0.72, H * tall);
    });
  }
  if (kind === 'dots') {
    const step = 42;
    for (let dx = step / 2; dx < w; dx += step)
      for (let y = step / 2; y < H; y += step) {
        const near = 1 - dx / w;
        const size = 17 * near * (0.62 + 0.38 * Math.sin(y / 88 + dx / 120));
        if (size < 1.5) continue;
        ctx.fillStyle = tones[near > 0.62 ? 1 : 3];
        ctx.beginPath();
        ctx.arc(W - dx, y, size, 0, 7);
        ctx.fill();
      }
  }
  if (kind === 'waves') {
    [2, 3, 1].forEach((tone, i) => {
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      ctx.moveTo(W, 0);
      for (let y = 0; y <= H; y += 6)
        ctx.lineTo(x + w * (0.13 + i * 0.27) + w * 0.12 * Math.sin(y / 96 + i * 1.3), y);
      ctx.lineTo(W, H);
      ctx.fill();
    });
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

/**
 * Draws one image and reports what happened.
 * assets: { logo, photo, sample } as loaded pictures, or null.
 * Returns { boxes, cut, titleSize, colors, lowest }, where lowest is the weakest text contrast.
 */
export function draw(ctx, design, brand, assets = {}, { scale = 1, measure = true } = {}) {
  const layout = layoutOf(design);
  const font = fontOf(brand);
  const c = colorsOf(brand, design.scheme);
  const photo = assets.photo ?? null;
  const d = { ...design };
  const kind = layout.room || d.layout === 'home' ? d.pattern : 'none';
  const strip = !['none', 'edge'].includes(kind);
  const boxes = [];
  const cut = [];
  const jobs = []; // words, drawn after the background
  let titleSize = 0;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.imageSmoothingQuality = 'high';

  /* where the words go */
  const center = d.layout === 'home';
  const area = { x: EDGE, y: EDGE, w: W - EDGE * 2, h: H - EDGE * 2 };
  if (strip && layout.room) area.w = W - 378 - EDGE - 48;
  if (strip && center) ((area.x = 174), (area.w = W - 348));
  if (kind === 'edge') ((area.x += 28), (area.w -= 28));
  if (d.layout === 'side') {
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
    jobs.push(() => {
      setFont(ctx, font, t.size, t.weight);
      ctx.fillStyle = color;
      ctx.direction = rtl(t.lines.join(' ')) ? 'rtl' : 'ltr';
      ctx.textAlign = align === 'center' ? 'center' : right ? 'right' : 'left';
      const at = align === 'center' ? x + w / 2 : right ? x + w : x;
      t.lines.forEach((l, i) =>
        ctx.fillText(l, at, y + t.size * t.leading * i + t.size * (t.leading / 2 + 0.35)),
      );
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

  if (center) {
    if (logo) {
      const size = logoBox(560, d.title.trim() ? 190 : 300);
      add(0, size.h, (y) => placeLogo((W - size.w) / 2, y, size));
    }
    const line = support(d.text);
    title(d.title, 40, takes(line), logo ? 68 : 96, 44);
    if (line) add(...line);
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
    title(d.title, 18, takes(line), { event: 72, side: 76, cover: 72 }[d.layout] ?? 96, 42);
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
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  const picture = photo ?? assets.sample;
  if (d.layout === 'side' && picture) cover(ctx, picture, d.flip ? 0 : 700, 0, 500, H, d);
  if (d.layout === 'cover' && picture) {
    cover(ctx, picture, 0, 0, W, H, d);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    const tint = (a) =>
      `${c.bg}${Math.round(a * 255)
        .toString(16)
        .padStart(2, '0')}`;
    const full = d.shade / 100;
    const start = Math.max(0, (top - 24) / H);
    shade.addColorStop(0, tint(start ? 0 : full));
    shade.addColorStop(Math.max(0, start - 0.22), tint(start > 0.22 ? 0 : full * 0.5));
    shade.addColorStop(start, tint(full));
    shade.addColorStop(1, tint(Math.min(1, full * 1.1)));
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
  }
  if (strip && layout.room) pattern(ctx, kind, 378, c);
  if (strip && center) {
    pattern(ctx, kind, 126, c);
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    pattern(ctx, kind, 126, c);
    ctx.restore();
  }
  if (kind === 'edge') {
    ctx.fillStyle = c.accent;
    ctx.fillRect(0, 0, 32, H);
  }

  /* contrast: known on a flat background, measured from the pixels on a photo */
  let lowest = Math.min(...boxes.map((b) => contrast(b.color, c.bg)));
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
