import { S } from '../lib/settings';
import { rerollSeed } from '../lib/palette';
import { themeCss } from '../lib/theme';

/* The colors in use. A reroll lasts for the visit: the layout's head script puts the stored colors back
   before first paint on every page, and this keeps the seed they came from for the canvases. */
let seed: string = S.seed;
try { seed = JSON.parse(sessionStorage.getItem('theme')!).seed; } catch {}

const listeners: (() => void)[] = [];
export const currentSeed = () => seed;
export const onReroll = (f: () => void) => listeners.push(f);
export function reroll() {
  seed = rerollSeed(seed);
  const style = themeCss(seed);
  document.documentElement.style.cssText = style;
  try { sessionStorage.setItem('theme', JSON.stringify({ seed, style })); } catch {}
  for (const f of listeners) f();
}
