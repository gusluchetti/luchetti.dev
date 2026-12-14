import { S } from '../lib/settings';
import { bandInks, thin as thinAt } from '../lib/band';
import { BAYER, TAU, cyrb128, seeded, to8 } from '../lib/util';
import { currentSeed, onReroll } from './seed';

/* The bar: the ground's metal, its hue sliding across the palette. Its colors drift and its dissolving edge rolls. */
const canvas = document.querySelector<HTMLCanvasElement>('#band')!, bar = document.querySelector<HTMLElement>('.bar')!;
const x = canvas.getContext('2d')!;
const under = document.querySelector<HTMLCanvasElement>('#underband'), ux = under?.getContext('2d');   // the foot of the page: the same band, upside down and still
const K = [[3.1, 4.6, 0.2], [7.3, 3.4, 0.13], [11, 11, 0.08]], SPEED = [1, -0.7, 0.45], FLOW = 0.7, STEPS = 40, FADE = 64, FOOT = [14, 8];   // the foot: dots of solid, dots of dissolve
const thin = Float32Array.from({ length: 257 }, (_, i) => thinAt(i / 256));   // how the dots thin out down the dissolve
let w = 0, full = 0, bar0 = 0, inks: number[][], ph: number[], su: Float32Array[], cu: Float32Array[], edge: Float32Array, side: Float32Array, live: ImageData, view = 0;
let blobs: { px: number; py: number; sx: number; sy: number; rx: number; ry: number; amp: number }[], bx: Float32Array[];

/* Solid behind the bar, dissolving below it. On a screen wider than the page it stops with the content,
   dissolving a little way past it on each side.
   Three slow waves, each sin(a*u + b*v + phase), split into
   per-column and per-row parts so a frame is only multiplies. */
function layout() {
  const seed = currentSeed();
  inks = bandInks(seed, STEPS).map(to8);
  const r = seeded(seed + '|blobs');   // a few soft islands that wander through the band and push its colors along
  blobs = Array.from({ length: 5 }, (_, k) => ({ px: r() * TAU, py: r() * TAU, sx: (0.25 + r() * 0.5) * (k % 2 ? -1 : 1), sy: 0.3 + r() * 0.6, rx: 0.045 + r() * 0.07, ry: 0.3 + r() * 0.25, amp: (0.14 + r() * 0.14) * (r() < 0.5 ? -1 : 1) }));
  ph = cyrb128(seed + '|flow').slice(0, 3).map((v) => (v / 4294967296) * TAU);
  view = document.documentElement.clientWidth;
  const cap = parseFloat(getComputedStyle(bar).maxWidth) || view, total = Math.min(view, cap + 2 * FADE);
  const fade = view > cap ? Math.floor((total - cap) / 2 / S.dot) : 0;
  w = Math.max(1, Math.ceil(total / S.dot));
  bar0 = Math.ceil(bar.offsetHeight / S.dot);
  const h = (full = bar0 + Math.ceil(S.band / S.dot));
  canvas.width = w; canvas.height = h;
  canvas.style.width = w * S.dot + 'px'; canvas.style.height = h * S.dot + 'px';
  canvas.style.left = Math.max(0, Math.round((view - w * S.dot) / 2)) + 'px';
  su = K.map(() => new Float32Array(w)); cu = K.map(() => new Float32Array(w));
  K.forEach(([a], k) => {
    for (let i = 0; i < w; i++) { const t = ((i + 0.5) / w) * a; su[k][i] = Math.sin(t); cu[k][i] = Math.cos(t); }
  });
  edge = new Float32Array(w);
  bx = blobs.map(() => new Float32Array(w));
  side = Float32Array.from({ length: w }, (_, i) => { const d = Math.min(i, w - 1 - i); return d < fade ? 1 - (d + 0.5) / fade : 0; });
  live = x.createImageData(w, h);
  draw();
  if (under && ux) {
    const fh = FOOT[0] + FOOT[1];
    under.width = w; under.height = fh;
    under.style.cssText = `left:${canvas.style.left};width:${canvas.style.width};height:${fh * S.dot}px`;
    draw(ux, 40);
  }
  canvas.style.background = '';   // the last page's picture has done its job
}

/* The drift runs on one clock for the whole visit, so the bar carries on from where it was on the next page. */
let origin = Date.now();
try { origin = +sessionStorage.getItem('origin')! || origin; sessionStorage.setItem('origin', String(origin)); } catch {}

function draw(to: CanvasRenderingContext2D = x, at?: number) {   // `at`: a fixed moment, drawn bottom up
  const flip = at !== undefined, time = at ?? ((Date.now() - origin) / 1000) * S.drift * 1.5;
  const h = flip ? FOOT[0] + FOOT[1] : full, top = flip ? FOOT[0] : bar0, img = flip ? to.createImageData(w, h) : live;
  const d = img.data, N = inks.length, hb = Math.max(1, h - top), wave = S.wave * 0.45;
  for (let i = 0; i < w; i++) {   // the dissolving edge rolls: lower here, higher there
    const u = (i + 0.5) / w;
    edge[i] = wave * (0.5 * Math.sin(u * 5.2 + time * 1.3 + ph[0]) + 0.3 * Math.sin(u * 11 - time * 0.9 + ph[1]) + 0.2 * Math.sin(u * 2.3 + time * 0.6 + ph[2]));
  }
  blobs.forEach((b, k) => {   // each island is a column part times a row part
    const cx = 0.5 + 0.48 * Math.sin(time * b.sx + b.px);
    for (let i = 0; i < w; i++) { const dx = ((i + 0.5) / w - cx) / b.rx; bx[k][i] = b.amp * Math.exp(-dx * dx); }
  });
  const by = new Float32Array(blobs.length);
  for (let j = 0; j < h; j++) {
    blobs.forEach((b, k) => { const dy = ((j + 0.5) / h - (0.45 + 0.35 * Math.sin(time * b.sy + b.py))) / b.ry; by[k] = Math.exp(-dy * dy); });
    const a = K.map(([, b], k) => ((j + 0.5) / h) * b + ph[k] + time * SPEED[k]);
    const s0 = Math.sin(a[0]), c0 = Math.cos(a[0]), s1 = Math.sin(a[1]), c1 = Math.cos(a[1]), s2 = Math.sin(a[2]), c2 = Math.cos(a[2]);
    const y = (j - top + 0.5) / hb;
    for (let i = 0; i < w; i++) {
      const o = ((flip ? h - 1 - j : j) * w + i) * 4;
      let v = j >= top ? Math.max(0, Math.min(1, y + edge[i])) : 0; if (side[i]) v = 1 - (1 - v) * (1 - side[i]);
      if (v >= 1 || (v > 0 && thin[(v * 256) | 0] <= BAYER[(j & 7) * 8 + (i & 7)])) { d[o + 3] = 0; continue; }
      const bend = FLOW * (K[0][2] * (su[0][i] * c0 + cu[0][i] * s0) + K[1][2] * (su[1][i] * c1 + cu[1][i] * s1) + K[2][2] * (su[2][i] * c2 + cu[2][i] * s2));
      let blob = 0; for (let k = 0; k < by.length; k++) blob += bx[k][i] * by[k];
      let t = (i + 0.5) / w + bend + blob; t = (t < 0 ? 0 : t > 1 ? 1 : t) * (N - 1);
      const f = t | 0, c = inks[Math.min(N - 1, t - f > BAYER[((j + 3) & 7) * 8 + ((i + 5) & 7)] ? f + 1 : f)];
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  to.putImageData(img, 0, 0);
}

/* While the window is dragged to a new size the bars are laid out again on each frame, so they keep up with it. */
let resizing = 0;
addEventListener('resize', () => { resizing ||= requestAnimationFrame(() => { resizing = 0; if (document.documentElement.clientWidth !== view || Math.ceil(bar.offsetHeight / S.dot) !== bar0) layout(); }); });
onReroll(layout);
layout();
/* The drawn band is up: the still ones behind it can go. Marked on the bar and the foot themselves, which outlive page swaps. */
canvas.parentElement!.classList.add('live'); under?.parentElement!.classList.add('live');

/* Leaving for another page: keep a picture of the bar as it is now. The next page shows it at once (the layout's
   inline script), so the bar never blinks while this script loads again. */
addEventListener('pagehide', () => {
  try { sessionStorage.setItem('band', JSON.stringify({ view, src: canvas.toDataURL(), css: `left:${canvas.style.left};width:${canvas.style.width};height:${canvas.style.height}` })); } catch {}
});

/* It rests while the tab is hidden or the bar is scrolled away. */
/* The drift is slow enough that every other frame is plenty, which halves the work. */
/* Where the device asks for reduced motion it does not drift at all: one still frame, drawn by layout(). */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let odd = false;
(function tick() {
  requestAnimationFrame(tick);
  if ((odd = !odd) && !calm.matches && !document.hidden && scrollY <= full * S.dot + 40) draw();
})();
