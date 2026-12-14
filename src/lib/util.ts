export const TAU = Math.PI * 2;
export type RGB = [number, number, number];

/* ---------- seeded random ---------- */
export function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
function sfc32(a: number, b: number, c: number, d: number) {
  return () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0;
    a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}
export function seeded(key: string) {
  const r = sfc32(...cyrb128(key));
  for (let i = 0; i < 15; i++) r();
  return r;
}

/* ---------- color ---------- */
/* OKLCH -> sRGB (0..1), pulling chroma in until the color fits the gamut. */
export function oklch(L: number, C: number, h: number): RGB {
  const hr = (h * Math.PI) / 180;
  let rgb = [L, L, L];
  for (let c = C; c > -0.005; c -= 0.01) {
    const cc = Math.max(0, c), a = cc * Math.cos(hr), b = cc * Math.sin(hr);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (rgb.every((v) => v >= -0.002 && v <= 1.002)) break;
  }
  return rgb.map((v) => {
    v = Math.min(1, Math.max(0, v));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  }) as RGB;
}
export const to8 = (a: RGB) => a.map((v) => Math.round(v * 255)) as RGB;
export const css = (a: RGB) => `rgb(${to8(a).join(',')})`;
export const rgb = (L: number, C: number, h: number) => css(oklch(L, C, h));

/* ---------- dither ---------- */
/* 8x8 Bayer thresholds for ordered dithering. */
export const BAYER = (() => {
  let m = [[0]];
  for (let s = 1; s < 8; s *= 2) {
    const n: number[][] = [];
    for (let y = 0; y < s * 2; y++) {
      n.push([]);
      for (let x = 0; x < s * 2; x++) n[y].push(m[y % s][x % s] * 4 + [[0, 2], [3, 1]][y < s ? 0 : 1][x < s ? 0 : 1]);
    }
    m = n;
  }
  return m.flat().map((v) => (v + 0.5) / 64);
})();

/* ---------- png ---------- */
/* A palette PNG as a data URL, written by hand so the same tiles come out of the build and the browser.
   Uncompressed: the tiles are a kilobyte or two. `palette` is [r,g,b,a] per index, `pixels` one index per dot. */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
function chunk(type: string, data: number[]) {
  const body = [...type].map((c) => c.charCodeAt(0)).concat(data);
  let c = ~0;
  for (const b of body) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return [...be32(data.length), ...body, ...be32(~c >>> 0)];
}
export function png(w: number, h: number, palette: number[][], pixels: Uint8Array) {
  const raw: number[] = [];
  for (let j = 0; j < h; j++) raw.push(0, ...pixels.subarray(j * w, (j + 1) * w));
  let a = 1, b = 0;
  for (const v of raw) { a = (a + v) % 65521; b = (b + a) % 65521; }
  const n = raw.length;   // one stored deflate block holds up to 65535 bytes
  const bytes = [
    137, 80, 78, 71, 13, 10, 26, 10,
    ...chunk('IHDR', [...be32(w), ...be32(h), 8, 3, 0, 0, 0]),
    ...chunk('PLTE', palette.flatMap((p) => p.slice(0, 3))),
    ...chunk('tRNS', palette.map((p) => p[3])),
    ...chunk('IDAT', [0x78, 0x01, 1, n & 255, n >>> 8, ~n & 255, (~n >>> 8) & 255, ...raw, ...be32(((b << 16) | a) >>> 0)]),
    ...chunk('IEND', []),
  ];
  return `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`;
}
