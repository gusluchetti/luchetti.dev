import { S } from '../lib/settings';
import { metal } from '../lib/metal';
import { palette } from '../lib/palette';
import { BAYER, TAU, cyrb128, to8 } from '../lib/util';
import { currentSeed, onReroll } from './seed';

/* The bar: the ground's metal, its hue sliding across the palette. Its colors drift and its dissolving edge rolls. */
const canvas = document.querySelector<HTMLCanvasElement>('#band')!, bar = document.querySelector<HTMLElement>('.bar')!;
const x = canvas.getContext('2d')!;
const K = [[3.1, 4.6, 0.2], [7.3, 3.4, 0.13], [11, 11, 0.08]], SPEED = [1, -0.7, 0.45], FLOW = 0.7, STEPS = 24;
const thin = Float32Array.from({ length: 257 }, (_, i) => Math.pow(1 - i / 256, 1.4));   // how the dots thin out down the dissolve
let w = 0, h = 0, top = 0, inks: number[][], ph: number[], su: Float32Array[], cu: Float32Array[], bv: Float32Array[], edge: Float32Array, img: ImageData;

/* Solid behind the bar, dissolving below it. Three slow waves, each sin(a*u + b*v + phase), split into
   per-column and per-row parts so a frame is only multiplies. */
function layout() {
  const seed = currentSeed(), { base } = palette(seed), n = S.tones - 1;
  inks = Array.from({ length: STEPS }, (_, i) => {
    const u = i / (STEPS - 1), q = Math.pow(Math.sin(Math.PI * u), 1.5);
    return to8(metal(base + (u - 1 / 3) * S.barSpan).tone(Math.round(q * n) / Math.max(1, n)));
  });
  ph = cyrb128(seed + '|flow').slice(0, 3).map((v) => (v / 4294967296) * TAU);
  w = Math.max(1, Math.ceil(document.documentElement.clientWidth / S.dot));
  top = Math.ceil(bar.offsetHeight / S.dot);
  h = top + Math.ceil(parseFloat(getComputedStyle(bar).getPropertyValue('--band')) / S.dot);   // the dissolve is shorter away from the home page
  canvas.width = w; canvas.height = h;
  canvas.style.width = w * S.dot + 'px'; canvas.style.height = h * S.dot + 'px';
  su = K.map(() => new Float32Array(w)); cu = K.map(() => new Float32Array(w)); bv = K.map(() => new Float32Array(h));
  K.forEach(([a, b], k) => {
    for (let i = 0; i < w; i++) { const t = ((i + 0.5) / w) * a; su[k][i] = Math.sin(t); cu[k][i] = Math.cos(t); }
    for (let j = 0; j < h; j++) bv[k][j] = ((j + 0.5) / h) * b;
  });
  edge = new Float32Array(w);
  img = x.createImageData(w, h);
  draw();
}

/* The drift runs on one clock for the whole visit, so the bar carries on from where it was on the next page. */
let origin = Date.now();
try { origin = +sessionStorage.getItem('origin')! || origin; sessionStorage.setItem('origin', String(origin)); } catch {}

function draw() {
  const time = ((Date.now() - origin) / 1000) * S.drift * 1.5;
  const d = img.data, N = inks.length, hb = Math.max(1, h - top), wave = S.wave * 0.45;
  for (let i = 0; i < w; i++) {   // the dissolving edge rolls: lower here, higher there
    const u = (i + 0.5) / w;
    edge[i] = wave * (0.5 * Math.sin(u * 5.2 + time * 1.3 + ph[0]) + 0.3 * Math.sin(u * 11 - time * 0.9 + ph[1]) + 0.2 * Math.sin(u * 2.3 + time * 0.6 + ph[2]));
  }
  for (let j = 0; j < h; j++) {
    const a = K.map((_, k) => bv[k][j] + ph[k] + time * SPEED[k]);
    const s0 = Math.sin(a[0]), c0 = Math.cos(a[0]), s1 = Math.sin(a[1]), c1 = Math.cos(a[1]), s2 = Math.sin(a[2]), c2 = Math.cos(a[2]);
    const y = (j - top + 0.5) / hb;
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      if (j >= top) { const v = y + edge[i]; if (v >= 1 || (v > 0 && thin[(v * 256) | 0] <= BAYER[(j & 7) * 8 + (i & 7)])) { d[o + 3] = 0; continue; } }
      const bend = FLOW * (K[0][2] * (su[0][i] * c0 + cu[0][i] * s0) + K[1][2] * (su[1][i] * c1 + cu[1][i] * s1) + K[2][2] * (su[2][i] * c2 + cu[2][i] * s2));
      let t = (i + 0.5) / w + bend; t = (t < 0 ? 0 : t > 1 ? 1 : t) * (N - 1);
      const f = t | 0, c = inks[Math.min(N - 1, t - f > BAYER[((j + 3) & 7) * 8 + ((i + 5) & 7)] ? f + 1 : f)];
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
}

let resizing = 0;
addEventListener('resize', () => { clearTimeout(resizing); resizing = window.setTimeout(layout, 120); });
onReroll(layout);
layout();

/* Slow and small, so it keeps running even when the device asks for reduced motion. It rests while the tab is hidden or the bar is scrolled away. */
(function tick() {
  requestAnimationFrame(tick);
  if (!document.hidden && scrollY <= h * S.dot + 40) draw();
})();
