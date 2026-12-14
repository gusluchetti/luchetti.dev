import { S } from './settings';
import { BAYER, oklch, png, to8, type RGB } from './util';

/* Anodized satin metal: one hue in a ramp of values, from the base tone up to the lit tone. */
export function metal(hue: number, chroma: number = S.metalChroma) {
  const cm = chroma * 0.266,   /* 0.28 was a touch too vivid */ amp = S.sheen * 0.3, N = S.tones;
  const Lb = S.metalL + 0.08 * Math.max(0, Math.cos(((hue - 100) * Math.PI) / 180));   // yellows and greens sit a little lighter, or they turn to mud when dark
  const tone = (q: number) => oklch(Math.min(0.98, Lb + amp * q), cm * (1 + 0.25 * q), hue);   // the lit tones carry the most color
  return {
    Lb, amp, N, tone,
    tones: Array.from({ length: N }, (_, i) => to8(tone(i / Math.max(1, N - 1)))),
    text: Lb > 0.58 ? oklch(0.2, 0.03, hue) : oklch(0.96, 0.012, hue),
    rim: oklch(Math.min(0.995, Lb + amp + 0.1), cm * 0.6, hue),
  };
}

/* A satin sheet under a soft, wide lamp: brightest along the top, easing down to the base tone, in a few dithered values. */
export function metalTile(tones: RGB[], H: number) {
  const N = tones.length, px = new Uint8Array(8 * H);
  for (let j = 0; j < H; j++) {
    const v = Math.exp(-Math.pow(((j + 0.5) / H) * 2.3, 2)), t = v * (N - 1), f = Math.floor(t);
    for (let i = 0; i < 8; i++) px[j * 8 + i] = Math.min(N - 1, t - f > BAYER[(j & 7) * 8 + i] ? f + 1 : f);
  }
  return png(8, H, tones.map((t) => [...t, 255]), px);
}

/* An 8x8 one-bit tile at a given density: dots of one color over nothing. */
export function tile(density: number, color: RGB) {
  return png(8, 8, [[0, 0, 0, 0], [...color, 255]], Uint8Array.from(BAYER, (b) => +(density > b)));
}
