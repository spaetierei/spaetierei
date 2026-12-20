import { hex, palettes } from './filaments';
import { animals, type Animal } from './geometry/animals';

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

export function defaults(pattern: Pattern): Poel {
  return {
    animal: 'frog',
    pattern,
    ...inks(palettes[0], pattern),
    seed: 1,
    width: 30,
    thickness: 3,
    layerHeight: 0.2,
    layers: 2,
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
    outline: null,
    angle: 0,
    keychain: false,
    position: 310,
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

export function gallery(seed: number, choices = palettes): Poel[] {
  const random = randomFrom(seed);
  const items: Poel[] = [];
  for (const [i, animal] of animals.entries()) {
    // Deal a shuffled set of patterns per group.
    const available = patterns.filter(
      (p) => !items.slice(i - (i % patterns.length)).some((f) => f.pattern === p),
    );
    const pattern = available[Math.floor(random() * available.length)];
    const recent = items.slice(-Math.min(4, choices.length - 1));
    const fresh = choices.filter((p) => !recent.some((f) => f.colors[1] === hex(p[1])));
    const pool = fresh.length > 0 ? fresh : choices;
    const palette = pool[Math.floor(random() * pool.length)];
    items.push({
      ...defaults(pattern),
      animal,
      ...inks(palette, pattern),
      seed: Math.floor(random() * 2 ** 32),
      scale: 84 + Math.floor(random() * 38),
      bend: Math.floor(random() * 101),
      angle: Math.floor(random() * 7) * 15,
      breakup: random() < 0.4 ? 90 : 0,
    });
  }
  return items;
}

export function encode(p: Poel) {
  const params = new URLSearchParams({
    v: '1',
    pattern: p.pattern.toLowerCase(),
    colors: p.colors.join(','),
    size: String(p.width),
    seed: String(p.seed),
  });
  const matte = p.matte.filter((color) => p.colors.includes(color));
  if (matte.length > 0) {
    params.set('matte', matte.join(','));
  }
  if (p.animal !== 'frog') {
    params.set('animal', p.animal);
  }
  if (p.pattern !== 'Solid') {
    params.set('scale', String(p.scale));
    if (p.layout !== 1) {
      params.set('layout', String(p.layout));
    }
    if (isField(p.pattern)) {
      for (const key of fieldControls[p.pattern]) {
        params.set(key, String(p[key]));
      }
    } else if (p.pattern !== 'Stripes' && p.variation !== 40) {
      params.set('variation', String(p.variation));
    }
  }
  if (p.pattern === 'Stripes') {
    params.set('bend', String(p.bend));
    params.set('breakup', String(p.breakup));
    params.set('angle', String(p.angle));
  }
  if (p.outline !== null) {
    params.set('outline', String(outlineMm(p)));
  }
  if (p.keychain) {
    params.set('keychain', String(p.position));
  }
  if (p.thickness !== 3) {
    params.set('thickness', String(p.thickness));
  }
  if (p.layerHeight !== 0.2) {
    params.set('layer', String(p.layerHeight));
  }
  params.set('layers', String(p.layers));
  return '#' + params.toString().replaceAll('%2C', ',');
}

export function decode(hash: string): Poel | null {
  const params = new URLSearchParams(hash.replace(/^#/u, ''));
  const pattern = patterns.find((p) => p.toLowerCase() === params.get('pattern'));
  if (!pattern || params.get('v') !== '1') {
    return null;
  }
  const p = defaults(pattern);
  p.animal = animals.find((id) => id === params.get('animal')) ?? 'frog';
  const colors = params.get('colors')?.toUpperCase().split(',');
  if (colors?.length === colorCount(pattern) && colors.every((c) => /^[0-9A-F]{6}$/u.test(c))) {
    p.colors = colors;
    const finishes = params.get('matte')?.split(',');
    p.matte = [...new Set(colors)].filter(
      (c) => (c === '000000' || c === 'FFFFFF') && finishes?.includes(c) === true,
    );
  }
  function number(key: string, fallback: number, min: number, max: number) {
    const raw = params.get(key);
    const value = Number(raw);
    return raw !== null && raw !== '' && Number.isInteger(value)
      ? Math.min(max, Math.max(min, value))
      : fallback;
  }
  p.seed = number('seed', p.seed, 0, 0xffffffff);
  p.width = number('size', p.width, 10, 2000);
  for (const [key, property, min, max] of [
    ['thickness', 'thickness', 1, 100],
    ['layer', 'layerHeight', 0.05, 0.4],
  ] as const) {
    const value = Number(params.get(key));
    if (value >= min && value <= max) {
      p[property] = Number(value.toFixed(2));
    }
  }
  p.layers = number('layers', p.layers, 1, 3);
  p.scale = number('scale', p.scale, 50, 180);
  p.layout = number('layout', p.layout, 1, 100);
  if (isField(pattern)) {
    for (const key of fieldControls[pattern]) {
      p[key] = number(key, p[key], 0, 100);
    }
  } else {
    p.variation = number('variation', p.variation, 0, 100);
  }
  const outline = Number(params.get('outline'));
  if (Number.isFinite(outline) && outline > 0) {
    p.outline = outlineMm({ ...p, outline });
  }
  p.breakup = number('breakup', 0, 0, 100);
  p.bend = number('bend', p.bend, 0, 100);
  p.angle = number('angle', p.angle, 0, 180);
  p.keychain = params.has('keychain');
  p.position = number('keychain', p.position, 0, 360);
  return p;
}

// Limit the inward offset so it does not swallow the facial features.
export const maxOutlineMm = (width: number) => Math.round(width * 8.5) / 100;

export function outlineMm(p: Poel) {
  return (
    Math.round(100 * Math.max(0.85, Math.min(maxOutlineMm(p.width), p.outline ?? p.width * 0.04))) /
    100
  );
}
