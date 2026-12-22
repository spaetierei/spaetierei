import { hex, palettes } from './filaments';
import { animals, type Animal } from './geometry/animals';
import { designWidth, patternSize } from './patterns/size';

export const patterns = [
  'Solid',
  'Dots',
  'Hearts',
  'Daisies',
  'Stripes',
  'Lava',
  'Cells',
  'Topo',
] as const;
export type Pattern = (typeof patterns)[number];

export const fieldControls = {
  Lava: ['merge', 'flow'],
  Cells: ['roundness', 'gap'],
  Topo: ['bands', 'twist'],
} as const;

export function isField(pattern: Pattern): pattern is keyof typeof fieldControls {
  return pattern in fieldControls;
}

type FieldControl = (typeof fieldControls)[keyof typeof fieldControls][number];
export interface Poel extends Record<FieldControl, number> {
  animal: Animal;
  pattern: Pattern;
  colors: string[];
  matte: string[];
  seed: number;
  width: number;
  thickness: number;
  layerHeight: number;
  layers: number;
  scale: number;
  layout: number;
  variation: number;
  bend: number;
  breakup: number;
  outline: number | null;
  angle: number;
  keychain: boolean;
  position: number;
}

export function inks(ids: string[], pattern: Pattern) {
  const active = ids.slice(0, colorCount(pattern));
  return {
    colors: active.map((id) => hex(id)),
    matte: [...new Set(active.filter((id) => id.endsWith('m')).map((id) => hex(id)))],
  };
}

export function filamentIds(p: Poel) {
  return p.colors.map((color) => (p.matte.includes(color) ? color + 'm' : color));
}

export function colorCount(pattern: Pattern) {
  return pattern === 'Solid' ? 2 : pattern === 'Daisies' ? 4 : 3;
}

const printDefaults = {
  width: 40,
  thickness: 3,
  layerHeight: 0.2,
  layers: 2,
  outline: null,
  keychain: false,
  position: 310,
};

// Keep gallery thumbnails and shared designs at the same reference scale.
export const designDefaults = { ...printDefaults, width: designWidth };

const patternDefaults = {
  scale: 100,
  layout: 1,
  variation: 40,
  merge: 46,
  flow: 26,
  roundness: 23,
  gap: 18,
  bands: 50,
  twist: 33,
  bend: 45,
  breakup: 0,
  angle: 0,
};

export function defaults(pattern: Pattern): Poel {
  return {
    animal: 'frog',
    pattern,
    ...inks(palettes[0], pattern),
    seed: 1,
    ...printDefaults,
    ...patternDefaults,
  };
}

function randomFrom(initial: number) {
  let seed = initial;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Keep the gallery seed intact so returning to layout 1 restores the original.
export function patternRandom(p: Poel) {
  return randomFrom(p.seed + Math.imul(p.layout - 1, 0x9e3779b9));
}

export function minDesignScale(pattern: Pattern) {
  return patternSize({ ...patternDefaults, ...designDefaults, pattern }).minScale;
}

export function randomPattern(random: () => number, used: Poel[]) {
  const available = patterns.filter((p) => !used.some((f) => f.pattern === p));
  const pattern = available[Math.floor(random() * available.length)];
  const min = Math.max(84, minDesignScale(pattern));
  return {
    ...patternDefaults,
    pattern,
    seed: Math.floor(random() * 2 ** 32),
    scale: min + Math.floor(random() * (122 - min)),
    bend: Math.floor(random() * 101),
    angle: Math.floor(random() * 7) * 15,
    breakup: random() < 0.4 ? 90 : 0,
  };
}

export function gallery(seed: number, choices = palettes): Poel[] {
  const random = randomFrom(seed);
  const items: Poel[] = [];
  const skinCount = new Set(choices.map((row) => hex(row[1]))).size;
  for (const [i, animal] of animals.entries()) {
    // Deal a shuffled set of patterns per group.
    const group = items.slice(i - (i % patterns.length));
    const art = randomPattern(random, group);
    const recent = items.slice(-Math.min(4, skinCount - 1));
    const fresh = choices.filter((p) => !recent.some((f) => f.colors[1] === hex(p[1])));
    const pool = fresh.length > 0 ? fresh : choices;
    const palette = pool[Math.floor(random() * pool.length)];
    items.push({ ...designDefaults, animal, ...art, ...inks(palette, art.pattern) });
  }
  return items;
}

// Limit the inward offset so it does not swallow the facial features.
export const maxOutlineMm = (width: number) => Math.round(width * 8.5) / 100;

export function outlineMm(p: Poel) {
  return (
    Math.round(100 * Math.max(0.85, Math.min(maxOutlineMm(p.width), p.outline ?? p.width * 0.04))) /
    100
  );
}
