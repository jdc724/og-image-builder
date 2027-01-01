// Color math from WCAG 2.1. Colors are "#rrggbb" strings.
export const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);

/** Accepts "abc", "#abc" or "#aabbcc" and returns "#aabbcc", or null. */
export function readHex(text) {
  let c = String(text).trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(c)) c = [...c].map((x) => x + x).join('');
  return /^[0-9a-f]{6}$/.test(c) ? `#${c}` : null;
}
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const luminance = ([r, g, b]) => {
  const [x, y, z] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
};
export const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
export const contrast = (a, b) => ratio(luminance(rgb(a)), luminance(rgb(b)));

/** Mixes b into a. mix('#000000', '#ffffff', 0.25) is a dark gray. */
export const mix = (a, b, share) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x
    .map((v, i) =>
      Math.round(v + (y[i] - v) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};
/** The first color that is readable on the background, or the most readable one if none is. */
export const readable = (background, colors, least = 4.5) =>
  colors.find((c) => contrast(c, background) >= least) ??
  [...colors].sort((a, b) => contrast(b, background) - contrast(a, background))[0];
