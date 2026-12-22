import { expect, test } from 'vitest';

import { lowContrast, shuffledPalette } from '../src/projects/poel/contrast';
import {
  basic,
  matte,
  palettes,
  combinations,
  distinctSpools,
  hex,
} from '../src/projects/poel/filaments';
import { decodeLegacy } from '../src/projects/poel/legacy';
import { encode, decode } from '../src/projects/poel/links';
import { defaults, filamentIds, inks, gallery } from '../src/projects/poel/model';

test('the presets use catalog colors and preserve black and white finishes across links', () => {
  expect(basic.size).toBe(30);
  expect(matte.size).toBe(25);
  const catalog = new Set([...basic.keys(), ...matte.keys()]);
  for (const row of palettes) {
    expect(row.every((id) => catalog.has(id))).toBe(true);
    const p = { ...defaults('Daisies'), ...inks(row, 'Daisies') };
    expect(p.colors.every((c) => /^[0-9A-F]{6}$/u.test(c))).toBe(true);
    expect(filamentIds(decode(encode(p))!)).toEqual(row);
  }
  expect(distinctSpools(['bad', 'FFFFFF', 'FFFFFFm', '000000m', '000000', '__proto__'])).toEqual([
    'FFFFFFm',
    '000000',
  ]);
  expect(decodeLegacy('#v=1&pattern=solid&colors=000000,123456&matte=123456')?.matte).toEqual([]);
});

test('even a two-spool gallery has visible petals and centers', () => {
  for (const count of [2, 3, 4, 13]) {
    const stock = [...matte.keys()].slice(0, count);
    const choices = combinations(stock);
    expect(new Set(choices.map((row) => row[1])).size).toBe(count);
    for (const row of choices) {
      const [ink, skin, petals, center] = row.map((id) => hex(id));
      expect(ink).not.toBe(skin);
      expect(petals).not.toBe(skin);
      expect(center).not.toBe(petals);
      expect(new Set(row).size).toBe(Math.min(count, 4));
    }
    for (const p of gallery(42, choices)) {
      expect(filamentIds(decode(encode(p))!).every((id) => stock.includes(id))).toBe(true);
    }
  }
});

test('stock suggestions vary the outline, preserve locked finishes and flag weak contrast', () => {
  const stock = ['000000', 'FFFFFF', '5E43B7', 'F4EE2A', '0A2989', 'F55A74'];
  const rows = combinations(stock);
  expect(rows.length).toBeGreaterThan(stock.length);
  expect(rows.slice(0, stock.length).map((row) => row[1])).toEqual(stock);
  const ids = ['000000m', 'FFFFFF', 'F55A74', 'F4EE2A'];
  const result = shuffledPalette(rows, ids, [true, false, false, false], 4);
  expect(result[0]).toBe('000000m');
  expect(result[1]).not.toBe('FFFFFF');
  expect(lowContrast(result)).toBe(-1);
  expect(lowContrast(['000000m', '111111'])).toBe(1);
  expect(lowContrast(['000000', 'FFFFFF', 'FFFFFFm'])).toBe(2);
  expect(lowContrast(['000000', 'FFFFFF', '000000', 'FFFFFF'])).toBe(-1);
});
