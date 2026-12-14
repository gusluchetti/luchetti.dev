import { S } from '../lib/settings';
import { rerollSeed } from '../lib/palette';
import { THEME, themeCss } from '../lib/theme';

/* The colors in use. The head script (first.ts) has already picked the visit's seed and set its colors before
   first paint; this keeps that seed for the canvases, changes it on a reroll, and works the lock in the footer.
   A seed is up to three words. Every visit gets a random one unless the visitor has locked theirs.
   The seed in use is on the root element as data-seed, and a link can carry one (?seed=temaki-soba-wasabi). */
let seed: string = S.seed, style = '';
try { ({ seed, style } = JSON.parse(sessionStorage.getItem('theme')!)); } catch {}

const listeners: (() => void)[] = [];
export const currentSeed = () => seed;
export const onReroll = (f: () => void) => listeners.push(f);
export const reroll = () => { if (locked()) return false; setSeed(rerollSeed(seed)); return true; };   // locked colors stay put

const dress = () => {   // a page swapped in brings its own bare root element, so everything set on it is put back
  const root = document.documentElement;
  if (style) root.style.cssText = style;
  root.dataset.seed = seed; root.classList.add('js');
};
export function setSeed(next: string) {
  seed = next; style = themeCss(seed);
  try { sessionStorage.setItem('theme', JSON.stringify({ seed, style, v: THEME })); } catch {}
  dress();
  for (const f of listeners) f();
}
document.addEventListener('astro:after-swap', dress);   // a page swapped in arrives with the default colors

/* The lock: random means the next visit rolls new colors, locked means it gets these again. */
function locked() { try { return localStorage.getItem('seed') !== null; } catch { return false; } }
const lock = (on: boolean) => { try { if (on) localStorage.setItem('seed', seed); else localStorage.removeItem('seed'); } catch {} };

/* The footer's theme menu: the seed in use (press it to copy a link to these colors), then random or locked.
   Pressing random when it already is random rolls again. It opens on hover or focus, and on a press for touch. */
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q);
function show() {
  const on = locked();
  $('#theme b')!.textContent = on ? 'locked' : 'random';
  $('#random')!.setAttribute('aria-pressed', String(!on)); $('#locked')!.setAttribute('aria-pressed', String(on));
  $('#share span')!.textContent = seed;
}
function foot() {
  const box = $('.theme'), open = $<HTMLButtonElement>('#theme');
  if (!box || !open || !box.hidden) return;   // the footer stays from page to page, so once is enough
  const shut = () => { box.classList.remove('open'); open.setAttribute('aria-expanded', 'false'); };
  open.onclick = () => open.setAttribute('aria-expanded', String(box.classList.toggle('open')));
  $('#random')!.onclick = () => { if (locked()) lock(false); else reroll(); show(); };
  $('#locked')!.onclick = () => { lock(true); show(); };
  let told = 0;
  $('#share')!.onclick = async () => {
    const label = $('#share span')!;
    try { await navigator.clipboard.writeText(location.origin + location.pathname + '?seed=' + seed); label.textContent = 'link copied'; } catch { label.textContent = 'could not copy'; }
    clearTimeout(told); told = window.setTimeout(show, 1400);
  };
  document.addEventListener('click', (e) => { if (!box.contains(e.target as Node)) shut(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { shut(); (document.activeElement as HTMLElement | null)?.blur?.(); } });
  onReroll(show);
  show(); box.hidden = false;
}
document.addEventListener('astro:page-load', foot);
