// The backgrounds. Each fills a strip against the right edge of a 1200 by 630 image.
// A seed of 0 gives the original arrangement. Any other seed gives a new one that never changes.
import { mix } from './color.js';

const W = 1200;
const H = 630;
const TAU = Math.PI * 2;

/** A small repeatable random number generator (mulberry32). */
function dice(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1 accent, 2 a hint of the text color, 3 second accent, 4 a soft accent. */
export const tonesOf = (c) => ({
  1: c.accent,
  2: mix(c.bg, c.ink, 0.16),
  3: c.extra,
  4: mix(c.bg, c.accent, 0.3),
  a: c.accent,
});

// one square of the quilt is a shape, then a color
const QUILT = ['qa', 'c2', 'r3', 's2', 'h1', 'd3', 'p1', 'a2', 'o1', 't3', 'r1', 'q2', 'h3', 'p2', 'c1'];
const SHAPES = 'qrpachodtse';
const BARS = [0.34, 0.22, 0.47, 0.4, 0.63, 0.56, 0.84];

const draw = {
  quilt({ ctx, w, tones, seed, roll, pick }) {
    const s = H / 5;
    const columns = Math.max(1, Math.round(w / s));
    for (let i = 0; i < columns * 5; i++) {
      const [shape, tone] = seed
        ? [SHAPES[Math.floor(roll() * SHAPES.length)], pick([1, 1, 2, 3, 3, 4])]
        : QUILT[(i * (columns === 1 ? 4 : 1)) % QUILT.length];
      const x = W - columns * s + (i % columns) * s;
      const y = Math.floor(i / columns) * s;
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      const corner = { q: [x, y, 0], r: [x + s, y, 1], p: [x + s, y + s, 2], a: [x, y + s, 3] }[shape];
      if (corner) {
        const [cx, cy, turn] = corner;
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, s, (turn * Math.PI) / 2, ((turn + 1) * Math.PI) / 2);
      }
      if (shape === 'c') ctx.arc(x + s / 2, y + s / 2, s / 2, 0, TAU);
      if (shape === 'o') ctx.arc(x + s / 2, y + s / 2, s / 4, 0, TAU);
      if (shape === 's') ctx.rect(x, y, s, s);
      if (shape === 'h') ctx.arc(x + s / 2, y + s, s / 2, Math.PI, 0);
      if (shape === 'e') {
        ctx.arc(x + s / 2, y, s / 2, 0, Math.PI);
        ctx.arc(x + s / 2, y + s, s / 2, Math.PI, 0);
      }
      const points = {
        d: [[0, 0], [s, s], [0, s]], // prettier-ignore
        t: [[s, 0], [s, s], [0, 0]], // prettier-ignore
      }[shape];
      points?.forEach(([dx, dy]) => ctx.lineTo(x + dx, y + dy));
      ctx.fill();
    }
  },
  arcs({ ctx, w, tones, seed, roll, pick }) {
    const step = Math.min(w / 7, 82);
    const cx = w > 800 ? W / 2 : W;
    const cy = seed ? pick([0, H / 2, H, H * 0.3]) : H / 2;
    ctx.lineWidth = step * (seed ? 0.4 + roll() * 0.4 : 0.52);
    for (let i = 0; i < (w > 800 ? 10 : 7); i++) {
      ctx.strokeStyle = tones[seed ? pick([1, 1, 2, 3, 4]) : [1, 1, 3, 1, 2, 3, 2][i % 7]];
      ctx.beginPath();
      ctx.arc(cx, cy, step * (i + 0.6), 0, TAU);
      ctx.stroke();
    }
  },
  rays({ ctx, x, w, tones, seed, roll, pick }) {
    const wide = w > 800;
    const cx = wide ? W / 2 : W - (seed ? roll() * 120 : 0);
    const cy = wide ? H * 0.5 : seed ? pick([0, H, H / 2]) : H;
    const n = seed ? pick([24, 32, 40]) : 32;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = tones[i % 2 ? [1, 3, 4][i % 3] : 2];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const from = (TAU * i) / n;
      // narrow strips get rays that stop on a curve, so the edge beside the words is clean
      ctx.arc(cx, cy, wide ? 900 : W - x - 10, from, from + TAU / n);
      ctx.fill();
    }
    ctx.fillStyle = tones[1];
    ctx.beginPath();
    ctx.arc(cx, cy, wide ? 190 : w * 0.3, 0, TAU);
    ctx.fill();
  },
  waves({ ctx, x, w, tones, seed, roll }) {
    const shift = seed ? roll() * TAU : 0;
    const length = seed ? 60 + roll() * 90 : 96;
    [2, 3, 1].forEach((tone, i) => {
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      ctx.moveTo(W, 0);
      for (let y = 0; y <= H; y += 6)
        ctx.lineTo(x + w * (0.13 + i * 0.27) + w * 0.12 * Math.sin(y / length + i * 1.3 + shift), y);
      ctx.lineTo(W, H);
      ctx.fill();
    });
  },
  hills({ ctx, x, w, tones, seed, roll }) {
    const shift = seed ? roll() * 9 : 0;
    ctx.fillStyle = tones[1];
    ctx.beginPath();
    ctx.arc(x + w * (seed ? 0.3 + roll() * 0.45 : 0.56), H * 0.34, Math.min(w * 0.22, 120), 0, TAU);
    ctx.fill();
    [2, 4, 3, 1].forEach((tone, i) => {
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      ctx.moveTo(x, H);
      for (let dx = 0; dx <= w; dx += 6) {
        const tall = H * (0.54 - i * 0.14) - (46 - i * 5) * Math.sin(dx / (84 + i * 22) + i * 2.1 + shift);
        // beside words, each hill climbs out of the ground instead of starting at a hard edge
        const near = w > 800 ? 1 : Math.min(1, dx / (130 + i * 45));
        ctx.lineTo(x + dx, H - Math.max(0, tall) * near * near * (3 - 2 * near));
      }
      ctx.lineTo(W, H);
      ctx.fill();
    });
  },
  contours({ ctx, x, w, tones, seed, roll }) {
    // rings around two peaks, like a trail map
    const wide = w > 800;
    const flip = seed ? roll() < 0.5 : false;
    const peaks = [
      [wide ? 0.9 : 0.66, 0.3, 1],
      [wide ? 0.08 : 0.38, 0.84, 0.8],
    ].map(([px, py, size]) => [
      x + w * (px + (seed ? (roll() - 0.5) * (wide ? 0.1 : 0.4) : 0)),
      H * ((flip ? 1 - py : py) + (seed ? (roll() - 0.5) * 0.2 : 0)),
      size,
    ]);
    const bend = seed ? roll() * TAU : 1;
    ctx.lineWidth = 5;
    peaks.forEach(([px, py, size], k) => {
      for (let i = wide ? 16 : 13; i > 0; i--) {
        ctx.beginPath();
        for (let a = 0; a <= 72; a++) {
          const turn = (a / 72) * TAU;
          const r =
            i * 25 * size * (1 + 0.14 * Math.sin(turn * 3 + bend + k) + 0.09 * Math.sin(turn * 2 - bend));
          ctx.lineTo(px + Math.cos(turn) * r, py + Math.sin(turn) * r);
        }
        ctx.closePath();
        ctx.fillStyle = i === 1 ? tones[1] : tones.ground;
        if (k === 1 || i === 1) ctx.fill();
        ctx.strokeStyle = tones[i % 4 === 1 ? 1 : i % 4 === 3 ? 3 : 4];
        ctx.stroke();
      }
    });
  },
  bars({ ctx, x, w, tones, seed, roll }) {
    const n = Math.max(3, Math.round(w / 54));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const tall = seed ? 0.18 + roll() * 0.72 : BARS[(i + 7 - (n % 7)) % 7];
      ctx.fillStyle = tones[i === n - 1 ? 1 : i % 2 ? 3 : 2];
      ctx.fillRect(x + step * i, H * (1 - tall), step * 0.72, H * tall);
    }
  },
  steps({ ctx, x, w, tones, seed, pick }) {
    const n = Math.max(2, Math.round(w / 76));
    const s = w / n;
    for (let i = 0; i < n; i++) {
      const up = Math.ceil(((i + 1) / n) * (H / s));
      for (let j = 0; j < up; j++) {
        ctx.fillStyle = tones[seed ? pick([1, 2, 3, 4]) : j === up - 1 ? 1 : (i + j) % 3 ? 4 : 3];
        ctx.fillRect(x + i * s + 2, H - (j + 1) * s + 2, s - 4, s - 4);
      }
    }
  },
  dots({ ctx, w, tones, seed, roll }) {
    const step = 42;
    const shift = seed ? roll() * TAU : 0;
    for (let dx = step / 2; dx < w; dx += step)
      for (let y = step / 2; y < H; y += step) {
        const near = w > 800 ? Math.abs(dx - w / 2) / (w / 2) + 0.25 : 1 - dx / w;
        const size = 17 * Math.min(1, near) * (0.62 + 0.38 * Math.sin(y / 88 + dx / 120 + shift));
        if (size < 1.5) continue;
        ctx.fillStyle = tones[near > 0.62 ? 1 : 3];
        ctx.beginPath();
        ctx.arc(W - dx, y, size, 0, TAU);
        ctx.fill();
      }
  },
  bubbles({ ctx, x, w, tones, roll, pick }) {
    // circles that never touch, largest first
    const done = [];
    for (let i = 0; i < 1400 && done.length < w / 5; i++) {
      const r = Math.max(6, 84 * (1 - i / 700));
      const [cx, cy] = [x + r + roll() * (w - r), roll() * H];
      if (cx - r < x || done.some(([a, b, q]) => Math.hypot(a - cx, b - cy) < q + r + 7)) continue;
      done.push([cx, cy, r]);
      ctx.fillStyle = tones[pick([1, 1, 3, 3, 2, 4])];
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    }
  },
  confetti({ ctx, x, w, tones, roll, pick }) {
    for (let i = 0; i < w / 3.4; i++) {
      const across = 1 - roll() ** 1.6; // thicker toward the outside edge
      const size = 10 + roll() * 18;
      ctx.save();
      ctx.translate(x + 26 + across * (w - 26), roll() * H);
      ctx.rotate(roll() * TAU);
      ctx.fillStyle = tones[pick([1, 1, 3, 3, 2])];
      ctx.beginPath();
      const shape = pick(['bar', 'bar', 'dot', 'half']);
      if (shape === 'bar') ctx.roundRect(-size, -size / 4, size * 2, size / 2, size / 4);
      if (shape === 'dot') ctx.arc(0, 0, size / 2, 0, TAU);
      if (shape === 'half') ctx.arc(0, 0, size * 0.8, 0, Math.PI);
      ctx.fill();
      ctx.restore();
    }
  },
  petals({ ctx, w, tones, seed, pick }) {
    const s = H / 5;
    const columns = Math.max(1, Math.round(w / s));
    for (let i = 0; i < columns * 5; i++) {
      const cx = W - ((i % columns) + 0.5) * s;
      const cy = (Math.floor(i / columns) + 0.5) * s;
      const tone = seed ? pick([1, 1, 3, 3, 4]) : [1, 3, 4, 3, 1][(i * 2) % 5];
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((k * Math.PI) / 2 + Math.PI / 4);
        ctx.fillStyle = tones[tone];
        ctx.beginPath();
        ctx.ellipse(s * 0.29, 0, s * 0.27, s * 0.155, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = tones[tone === 1 ? 3 : 1];
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.09, 0, TAU);
      ctx.fill();
    }
  },
  scales({ ctx, x, w, tones, seed, pick }) {
    const r = 63;
    for (let row = Math.ceil(H / r) + 1; row >= 0; row--)
      for (let col = -1; col <= w / (r * 2) + 1; col++) {
        const cx = x + col * r * 2 + (row % 2 ? r : 0);
        const tone = seed ? pick([1, 3, 2, 4]) : [1, 4, 3, 2][(row + col + 4) % 4];
        [
          [1, tone],
          [0.66, 'ground'],
          [0.36, tone === 1 ? 3 : 1],
        ].forEach(([size, t]) => {
          // prettier-ignore
          ctx.fillStyle = tones[t];
          ctx.beginPath();
          ctx.arc(cx, H - row * r + r, r * size - 2, 0, TAU);
          ctx.fill();
        });
      }
  },
  weave({ ctx, w, tones, seed, pick }) {
    const s = 63;
    for (let i = 0; i <= w / s; i++)
      for (let j = 0; j < H / s; j++) {
        const [a, b] = [W - (i + 1) * s, j * s];
        const over = (i + j) % 2;
        ctx.fillStyle =
          tones[seed ? pick(over ? [1, 4] : [3, 2]) : over ? (j % 4 < 2 ? 1 : 4) : i % 3 ? 3 : 2];
        ctx.beginPath();
        if (over) ctx.roundRect(a - 7, b + 9, s + 14, s - 18, 4);
        else ctx.roundRect(a + 9, b - 7, s - 18, s + 14, 4);
        ctx.fill();
      }
  },
  stripes({ ctx, x, w, tones, seed, roll, pick }) {
    const wide = seed ? 30 + roll() * 44 : 46;
    const lean = seed ? pick([-1, 1]) : 1;
    let i = 0;
    for (let at = -H; at < w + H; at += wide, i++) {
      ctx.fillStyle = tones[seed ? pick([1, 2, 3, 4, 'ground']) : [1, 'ground', 3, 2, 'ground'][i % 5]];
      ctx.beginPath();
      const [low, high] = lean > 0 ? [0, H * 0.7] : [H * 0.7, 0];
      ctx.moveTo(x + at + low, H);
      ctx.lineTo(x + at + low + wide, H);
      ctx.lineTo(x + at + high + wide, 0);
      ctx.lineTo(x + at + high, 0);
      ctx.fill();
    }
  },
};

/** Draws a background in the last `w` pixels. Mirror the canvas first for the left edge. */
export function pattern(ctx, kind, w, tones, ground, seed = 0) {
  if (!draw[kind]) return;
  const roll = dice(seed || 11);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  ctx.save();
  ctx.beginPath();
  ctx.rect(W - w, 0, w, H);
  ctx.clip();
  draw[kind]({ ctx, x: W - w, w, tones: { ...tones, ground }, seed, roll, pick });
  ctx.restore();
}
