import { S } from './settings';
import { seeded } from './util';
import { WORDS } from './words';

/* How the two other hues sit around the wheel from the ground's hue, in degrees. The first is the design's own. */
export const HARMONIES = [
  { name: 'complementary', at: S.hues as readonly number[] },
  { name: 'split', at: [150, 210] },
  { name: 'triadic', at: [120, 240] },
  { name: 'analogous', at: [35, -35] },
  { name: 'square', at: [180, 90] },
];

/* A seed is up to three words, each with a job:
   the first picks the ground hue, the second the harmony (where the other two hues sit), the third the mood
   (how much color the metals and the ground carry, and how far the bar's hue slides).
   A word that is missing leaves its part as the design has it, so a one-word seed only turns the wheel. */
export function palette(seed: string) {
  const [hueWord, harmonyWord, moodWord] = seed.split('-');
  const r = seeded(hueWord), base = r() * 360, flip = r() < 0.5 ? -1 : 1;
  let harmony = HARMONIES[0], at = [...harmony.at], chroma: number = S.metalChroma, tint: number = S.groundTint, span: number = S.barSpan;
  if (harmonyWord) {
    const q = seeded(harmonyWord + '|harmony');
    harmony = HARMONIES[Math.floor(q() * HARMONIES.length)];
    at = harmony.at.map((a) => a + (q() - 0.5) * 20);   // a little off the exact angles, so no two are plain rotations of each other
  }
  if (moodWord) {
    const q = seeded(moodWord + '|mood');
    chroma = 0.3 + q() * 0.85;          // dusty to vivid
    tint = 0.3 + q() * 1.3;             // a nearly neutral ground, or one soaked in the hue
    span = 15 + Math.pow(q(), 1.5) * 135;   // a bar of one color, or one that sweeps the wheel
  }
  const turn = (a: number) => (((base + a) % 360) + 360) % 360;
  return { base, body: turn(at[0]), second: turn(at[1]), flip, chroma, tint, span, harmony: harmony.name };
}

/* Three different words. */
const pick = () => WORDS[Math.floor(Math.random() * WORDS.length)];
export function randomSeed() {
  for (;;) { const words = [pick(), pick(), pick()]; if (new Set(words).size === 3) return words.join('-'); }
}

/* A new three-word seed whose ground hue is at least a quarter turn from the current one, so a reroll always looks different. */
export function rerollSeed(from: string) {
  const was = palette(from).base, away = (h: number) => Math.abs(((h - was + 540) % 360) - 180);
  let seed = from;
  for (let i = 0; i < 60; i++) {
    seed = randomSeed();
    if (seed !== from && away(palette(seed).base) >= 90) break;
  }
  return seed;
}
