/* The design's tuned values. Everything visual is derived from these and the seed. */
export const S = {
  seed: 'sushii',
  hues: [180, 205],     // complementary: where Jamie's hue and the second card's hue sit, in degrees from the ground hue
  barSpan: 40,          // degrees of hue the bar slides across
  groundTint: 0.7,      // how much of the hue the ground carries
  groundL: 0.15,        // ground lightness
  metalL: 0.3,          // metal base lightness
  metalChroma: 1,       // metal color amount
  tones: 2,             // dithered values per metal
  sheen: 0.5,           // lamp strength
  lightSpan: 300,       // px the lamp's falloff covers
  rim: 2,               // px, lit rim line
  unit: 8,              // px, spacing unit
  dot: 2,               // px, dither dot
  corner: 10,           // px, card corner
  band: 56,            // px, the bar's dissolve
  drift: 0.1,           // bar speed
  wave: 0.4,            // how far the bar's edge rolls
  head: 96,             // px, largest headline
  base: 13,             // px, body text
  accent: 1.33,          // strength of the accent color and of Jamie's color
  jamieRim: 0.5,        // Jamie's rim light
  jamieSize: 128,       // px, Jamie's full height at scale
  portrait: 56,         // px, the portrait's side (he lives in the bar)
  frame: 20,            // %, the portrait's corner
  portraitTop: 0.15,    // how far down the frame the top of his head sits
} as const;
