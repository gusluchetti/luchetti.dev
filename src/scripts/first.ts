import { randomSeed } from '../lib/palette';
import { THEME, themeCss } from '../lib/theme';

/* Runs in the head before anything is painted, so the page never shows the wrong colors first.
   The seed is, in order: one a link carries (?seed=…, then dropped from the address), the one the visitor locked,
   the one this visit already has, or a new random one. Every visit gets its own colors unless they are locked. */
const root = document.documentElement, ok = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9-]{1,48}$/.test(s);
let had: { seed?: string; style?: string; v?: number } = {}, locked: string | null = null;
try { had = JSON.parse(sessionStorage.getItem('theme')!) ?? {}; } catch {}
try { locked = localStorage.getItem('seed'); } catch {}
const url = new URL(location.href), asked = url.searchParams.get('seed');
if (asked !== null) { url.searchParams.delete('seed'); history.replaceState(history.state, '', url); }
const seed = [asked, locked, had.seed].find(ok) ?? randomSeed();
const style = had.seed === seed && had.style && had.v === THEME ? had.style : themeCss(seed);
root.style.cssText = style; root.dataset.seed = seed; root.classList.add('js');
try { sessionStorage.setItem('theme', JSON.stringify({ seed, style, v: THEME })); } catch {}
