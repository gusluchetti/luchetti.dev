import { S } from './settings';
import { metal, metalTile, tile } from './metal';
import { palette } from './palette';
import { bandCss, dissolveTile } from './band';
import { css, oklch, rgb, to8 } from './util';

/* The fixed tokens: spacing, sizes and corners. */
export const tokens = [
  `--u:${S.unit}px`, `--dot:${S.dot}`, `--cell:${8 * S.dot}px`, `--base:${S.base}px`, `--head:${S.head}px`,
  `--guy:${Math.round(S.portrait / S.dot) * S.dot}px`,   // a whole number of dots, so the portrait stays crisp
  `--frame:${S.frame}%`, `--band:${S.band}px`, `--rimw:${S.rim}px`,
  `--dissolve:url(${dissolveTile(S.band)})`, `--dissolve-foot:url(${dissolveTile(16)})`,   // the still bar's dithered edge, top and foot
  `--pr:${S.corner}px`, `--tr:${Math.round(S.corner * 0.875)}px`, `--rowr:${Math.max(0, S.corner - 12)}px`,
].join(';');

/* Bump when themeCss gains or changes a declaration: colors kept from an earlier visit are then worked out again. */
export const THEME = 3;

/* Every color on the page, from the seed, as CSS declarations for the root element.
   Sheets 0, 1 and 2 are the three metals: Jamie's hue, the second hue, and the ground's own. */
export function themeCss(seed: string) {
  const { base, body, second, chroma, tint } = palette(seed), H = Math.max(8, Math.round(S.lightSpan / S.dot));
  const ground = metal(base, chroma);
  const out = [
    `--ground:${rgb(S.groundL, 0.06 * tint, base)}`,
    `--text:${rgb(0.96, 0.012, base)}`,
    `--muted:${rgb(0.68, 0.03, base)}`,
    `--a:${rgb(0.82, 0.17 * S.accent * (0.5 + 0.5 * chroma), body)}`,
    `--bartext:${css(ground.Lb + ground.amp * 0.5 > 0.58 ? oklch(0.18, 0.03, base) : oklch(0.97, 0.01, base))}`,
    `--code:${css(ground.tone(0))}`,
    `--bar:${bandCss(seed)}`,
  ];
  [body, second, base].forEach((hue, i) => {
    const M = metal(hue, chroma);
    out.push(
      `--metal${i}:url(${metalTile(M.tones, H)}) 0 0/${8 * S.dot}px ${H * S.dot}px repeat-x,${css(M.tone(0))}`,
      `--metaltab${i}:${css(M.tone(0.4))}`, `--metaltop${i}:${css(M.tone(1))}`,
      `--rim${i}:${css(M.rim)}`, `--on${i}:${css(M.text)}`,
      `--rule${i}:url(${tile(0.5, to8(M.text))})`, `--lit${i}:url(${tile(0.5, to8(M.tone(1)))})`,
    );
  });
  return out.join(';');
}
