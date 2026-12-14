import { S } from './settings';
import { seeded } from './util';

/* The seed picks the ground hue; the other two sit across the wheel from it. */
export function palette(seed: string) {
  const r = seeded(seed), base = r() * 360;
  return { base, body: (base + S.hues[0]) % 360, second: (base + S.hues[1]) % 360, flip: r() < 0.5 ? -1 : 1 };
}

/* A new seed whose ground hue is at least a quarter turn from the current one, so a reroll always looks different. */
export function rerollSeed(from: string) {
  const was = palette(from).base, away = (h: number) => Math.abs(((h - was + 540) % 360) - 180);
  let seed = from;
  for (let i = 0; i < 40; i++) {
    seed = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
    if (away(palette(seed).base) >= 90) break;
  }
  return seed;
}
