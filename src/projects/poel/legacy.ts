import { animals } from './geometry/animals';
import {
  colorCount,
  defaults,
  lineCount,
  lineWidth,
  isField,
  fieldControls,
  patterns,
  type Poel,
} from './model';

// v1 could share print settings. Keep reading them but always write design-only links.
export function legacyEntry(hash: string) {
  const current = decodeLegacy(hash);
  return current && { current, printing: new URLSearchParams(hash.slice(1)).get('print') === '1' };
}

export function decodeLegacy(hash: string): Poel | null {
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
    p.outlineLines = lineCount({ width: p.width, outlineLines: Math.round(outline / lineWidth) });
  }
  p.breakup = number('breakup', 0, 0, 100);
  p.bend = number('bend', p.bend, 0, 100);
  p.angle = number('angle', p.angle, 0, 180);
  p.keychain = params.has('keychain');
  p.position = number('keychain', p.position, 0, 360);
  return p;
}
