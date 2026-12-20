import { expect, test } from 'vitest';

import {
  basic,
  matte,
  palettes,
  combinations,
  distinctSpools,
  hex,
} from '../src/projects/poel/filaments';
import { decode, encode, defaults, filamentIds, inks, gallery } from '../src/projects/poel/model';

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
  expect(decode('#v=1&pattern=solid&colors=000000,123456&matte=123456')?.matte).toEqual([]);
});

test('even a two-spool gallery has visible petals and centers', () => {
  for (const count of [2, 3, 4, 13]) {
    const stock = [...matte.keys()].slice(0, count);
    const choices = combinations(stock);
    expect(choices).toHaveLength(count);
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
