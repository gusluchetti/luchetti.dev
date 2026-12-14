import { S } from './settings';
import { metal } from './metal';
import { palette } from './palette';
import { BAYER, css, png, type RGB } from './util';

/* The bar's colors, left to right: the ground's metal with its hue sliding across the palette, dark at both ends
   and lit through the middle. Many small steps, so it reads as a gradient once dithered. */
export function bandInks(seed: string, steps: number): RGB[] {
  const { base, span, chroma } = palette(seed);
  return Array.from({ length: steps }, (_, i) => {
    const u = i / (steps - 1);
    return metal(base + (u - 1 / 3) * span, chroma).tone(Math.pow(Math.sin(Math.PI * u), 1.5));
  });
}

/* The same bar for when nothing can be drawn (no script, or the script not there yet): a plain CSS gradient. */
export const bandCss = (seed: string) => `linear-gradient(90deg,${bandInks(seed, 12).map(css).join(',')})`;

/* How the dots thin out down the dissolve. */
export const thin = (v: number) => Math.pow(1 - v, 1.4);

/* A mask for that still bar's lower edge: dots thinning out over `height` px, the way the drawn one dissolves. */
export function dissolveTile(height: number) {
  const W = 8 * S.dot, px = new Uint8Array(W * height), rows = height / S.dot;
  for (let y = 0; y < height; y++) for (let x = 0; x < W; x++) {
    const j = Math.floor(y / S.dot), i = Math.floor(x / S.dot);
    px[y * W + x] = +(thin((j + 0.5) / rows) > BAYER[(j & 7) * 8 + (i & 7)]);
  }
  return png(W, height, [[0, 0, 0, 0], [0, 0, 0, 255]], px);
}
