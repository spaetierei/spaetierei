import { expect, test } from 'vitest';

import { decodeLegacy } from '../src/projects/poel/legacy';
import { encode, decode } from '../src/projects/poel/links';
import {
  colorCount,
  defaults,
  designDefaults,
  gallery,
  patterns,
} from '../src/projects/poel/model';
import { keychain } from '../src/projects/poel/modifiers/keychain';
import { svg } from '../src/projects/poel/svg';

test('a gallery contains all eight patterns and no repeated neighboring colors', () => {
  for (let seed = 0; seed < 100; seed++) {
    const items = gallery(seed);
    for (const item of items) {
      expect(item).toMatchObject({ width: 30, position: 310, keychain: false });
    }
    expect(new Set(items.map((p) => p.pattern))).toEqual(new Set(patterns));
    expect(items.every((p, i) => p.colors[1] !== items[i - 1]?.colors[1])).toBe(true);
    expect(items.every((p) => p.colors.length === colorCount(p.pattern))).toBe(true);
  }
});

test.each(gallery(123))(
  'a link reproduces $animal with $pattern and custom ink, independently of print settings',
  (p) => {
    p.colors[0] = 'AA00FF';
    const link = encode(p);
    expect(
      encode({
        ...p,
        keychain: true,
        position: 0,
        width: 60,
        outlineLines: 5,
        thickness: 5,
        layerHeight: 0.1,
        layers: 3,
      }),
    ).toBe(link);
    const saved = decode(link)!;
    expect(saved).toMatchObject({ width: 40, keychain: false, outlineLines: null });
    const restoredSvg = svg({ ...saved, ...designDefaults });
    expect(restoredSvg).toEqual(svg(p));
    expect(restoredSvg).not.toMatch(/undefined|NaN|Infinity/u);
    expect(encode(saved)).toEqual(link);
  },
);

test('only known versions, bounded dimensions and hex colors can enter the SVG', () => {
  expect(decodeLegacy('#v=2&pattern=solid')).toBeNull();
  expect(decodeLegacy('#v=1&pattern=bogus')).toBeNull();
  const p = decodeLegacy(
    '#v=1&pattern=dots&colors=112233,445566,<script>&size=-1&scale=0&keychain=442',
  )!;
  expect(p.colors).toEqual(defaults('Dots').colors);
  expect([p.width, p.scale, p.position]).toEqual([10, 50, 360]);
  expect(svg(p)).not.toContain('script');
});

test('layout and size variation are reproducible and bounded in shared links', () => {
  for (const pattern of ['Dots', 'Hearts', 'Daisies', 'Stripes'] as const) {
    const p = {
      ...defaults(pattern),
      seed: 0xffffffff,
      layout: 100,
      variation: { Dots: 0, Hearts: 0, Daisies: 0, Stripes: 40 }[pattern],
    };
    const saved = decode(encode(p))!;
    expect(saved).toEqual(p);
    expect(svg(saved)).toEqual(svg(p));
    expect(svg({ ...p, layout: 1 })).not.toEqual(svg(p));
  }
  expect(decodeLegacy('#v=1&pattern=hearts')).toMatchObject({ layout: 1, variation: 40 });
  expect(decodeLegacy('#v=1&pattern=dots&layout=999&variation=-1')).toMatchObject({
    layout: 100,
    variation: 0,
  });
});

test('the 4 mm hole travels clockwise along a continuous closed path at every size', () => {
  for (const width of [10, 60, 2000]) {
    const start = keychain(0, width);
    expect(start.y).toBeLessThan(20);
    expect(keychain(90, width).x).toBeGreaterThan(190);
    expect(keychain(180, width).y).toBeGreaterThan(160);
    expect(keychain(270, width).x).toBeLessThan(25);
    let last = start;
    for (let degrees = 1; degrees <= 360; degrees++) {
      const ring = keychain(degrees, width);
      expect((ring.hole * 2 * width) / 200).toBeCloseTo(4);
      expect(Math.hypot(last.x - ring.x, last.y - ring.y)).toBeLessThan(6);
      last = ring;
    }
    expect(last.x).toBeCloseTo(start.x);
    expect(last.y).toBeCloseTo(start.y);
  }
});
