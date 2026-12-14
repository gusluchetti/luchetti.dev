/* The archive's tabs: pointing at one, or pressing it, opens its card. Arrow keys move between them.
   On a wide screen every card lies open under its own tab, so there is nothing to switch and the tabs are only labels. */
const wide = matchMedia('(min-width:62rem)');
let live: AbortController | undefined;

/* Pages are swapped in place, so this runs each time a page is shown and sets up the tabs if it has them. */
function setup() {
  const found = document.querySelector<HTMLElement>('.tabs');
  if (!found) return;
  const list = found;
  live?.abort();
  const signal = (live = new AbortController()).signal;
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('.tab')], cards = [...document.querySelectorAll<HTMLElement>('.archive .card')];
  let shown = 0, lockUntil = 0;
  
  function openCard(i: number) {
    shown = i; lockUntil = performance.now() + 450;
    cards.forEach((c, k) => { c.classList.toggle('open', k === i); c.inert = k !== i; });
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  }
  function arrange() {
    const role = (e: HTMLElement, name: string) => (wide.matches ? e.removeAttribute('role') : e.setAttribute('role', name));
    role(list, 'tablist');
    tabs.forEach((t) => { role(t, 'tab'); t.disabled = wide.matches; });
    cards.forEach((c) => { role(c, 'tabpanel'); c.inert = false; });
    if (!wide.matches) openCard(shown);
  }
  
  tabs.forEach((tab, i) => {
    let timer = 0;
    tab.addEventListener('click', () => openCard(i));
    tab.addEventListener('pointerenter', (e) => {   // after a beat, and not while cards are still moving
      if (wide.matches || e.pointerType !== 'mouse' || performance.now() < lockUntil) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => { if (shown !== i) openCard(i); }, 110);
    });
    tab.addEventListener('pointerleave', () => clearTimeout(timer));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const k = (to + tabs.length) % tabs.length;
      openCard(k); tabs[k].focus();
    });
  });
  wide.addEventListener('change', arrange, { signal });
  arrange();
}
document.addEventListener('astro:page-load', setup);
export {};
