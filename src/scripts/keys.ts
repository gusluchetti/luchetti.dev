import { navigate } from 'astro:transitions/client';

/* Keyboard shortcuts: g, then a letter, goes to a page (g g is home). A small list of them shows if the second
   key takes a while, and ? (or the ? in the footer) keeps it up. */
const GO: Record<string, string> = { g: '/', b: '/blog', n: '/now', c: '/cv', r: '/recs' };
const panel = document.querySelector<HTMLElement>('#keys'), help = document.querySelector<HTMLButtonElement>('#keyhelp');
let armed = 0, hint = 0, pinned = false;

/* Single keys can clash with voice control and other tools, so the shortcuts can be switched off, and stay off. */
const toggle = document.querySelector<HTMLButtonElement>('#keyswitch');
let on = true;
try { on = localStorage.getItem('keys') !== 'off'; } catch {}
const tell = () => { if (toggle) { toggle.textContent = on ? 'on' : 'off'; toggle.setAttribute('aria-pressed', String(on)); } };
if (toggle) toggle.onclick = () => { on = !on; try { if (on) localStorage.removeItem('keys'); else localStorage.setItem('keys', 'off'); } catch {} tell(); };
tell();
const show = (on: boolean) => { if (panel) panel.hidden = !on; help?.setAttribute('aria-expanded', String(on)); };
const disarm = () => { clearTimeout(armed); clearTimeout(hint); armed = 0; if (!pinned) show(false); };

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
  if ((e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]')) return;
  if (e.key === 'Escape') { pinned = false; disarm(); return; }
  if (!on) return;
  if (e.key === '?') { pinned = !pinned; show(pinned); return; }
  const key = e.key.toLowerCase();
  if (armed) {
    const to = GO[key];
    pinned = false; disarm();
    if (to) { e.preventDefault(); if (location.pathname === to) scrollTo({ top: 0 }); else navigate(to); }
    return;
  }
  if (key === 'g' && !e.repeat) {
    armed = window.setTimeout(disarm, 1500);
    hint = window.setTimeout(() => show(true), 400);
  }
});
if (help) { help.hidden = false; help.onclick = () => { pinned = !pinned; show(pinned); }; }
