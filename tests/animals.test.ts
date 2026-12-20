import { areaD, areaPathsD, getBoundsPathsD } from 'clipper2-ts';
import { expect, test } from 'vitest';

import { animals } from '../src/projects/poel/geometry/animals';
import { design } from '../src/projects/poel/geometry/design';
import { intersect, offset, subtract } from '../src/projects/poel/geometry/polygons';
import { body } from '../src/projects/poel/geometry/silhouette';
import { decode, defaults, encode, gallery } from '../src/projects/poel/model';
import { keychain, withKeychain } from '../src/projects/poel/modifiers/keychain';
import { patternSize } from '../src/projects/poel/patterns/size';

test('each silhouette has one fixed spot in the gallery and its links restore the animal', () => {
  for (const seed of [0, 42, 8781]) {
    const items = gallery(seed);
    expect(items.map((p) => p.animal)).toEqual(animals);
    for (const item of items) {
      expect(decode(encode(item))?.animal).toBe(item.animal);
    }
  }
  expect(decode('#v=1&pattern=solid')?.animal).toBe('frog');
  expect(decode('#v=1&pattern=solid&animal=constructor')?.animal).toBe('frog');
});

test('each outline spans the same width and fits the pattern frame', () => {
  for (const animal of animals) {
    const paths = body(30, animal);
    expect(paths, animal).toHaveLength(1);
    const box = getBoundsPathsD(paths);
    expect(box.left, animal).toBeCloseTo(0, 1);
    expect(box.right, animal).toBeCloseTo(200, 1);
    expect(box.top, animal).toBeGreaterThanOrEqual(0);
    expect(box.bottom, animal).toBeLessThanOrEqual(172.05);
  }
});

test('daisies fill narrow bodies and stay clear of markings and other flowers', () => {
  for (const animal of animals) {
    for (const scale of [84, 100, 121]) {
      const p = { ...defaults('Daisies'), animal, scale, seed: 42 };
      const { interior, regions } = design(p);
      const flowers = regions[2].filter((path) => areaD(path) > 0);
      const label = animal + ' at ' + scale + '%';
      expect(flowers.length, label).toBeGreaterThanOrEqual(2);
      expect(regions[3], label).toHaveLength(flowers.length);
      for (const [i, flower] of flowers.entries()) {
        const padded = offset([flower], (0.8 * 200) / p.width, 0.001);
        expect(subtract(padded, interior), label).toHaveLength(0);
        expect(intersect(padded, flowers.slice(i + 1)), label).toHaveLength(0);
      }
    }
  }
});

test('panda layouts offer a mix of flower counts without reverting to lone flowers', () => {
  const p = { ...defaults('Daisies'), animal: 'panda' as const, seed: 42 };
  const counts = Array.from(
    { length: 100 },
    (_, i) => design({ ...p, layout: i + 1 }).regions[3].length,
  );
  expect(Math.min(...counts)).toBeGreaterThanOrEqual(2);
  for (const count of [2, 3, 4]) {
    expect(counts.filter((n) => n === count).length).toBeGreaterThanOrEqual(10);
  }
});

test('size variation keeps working at the smallest printable scale', () => {
  for (const pattern of ['Daisies', 'Dots', 'Hearts'] as const) {
    const p = { ...defaults(pattern), animal: 'panda' as const, seed: 42 };
    const scale = patternSize(p).minScale;
    const samples = Array.from({ length: 11 }, (_, i) =>
      design({ ...p, scale, variation: i * 10 })
        .regions[2].map(areaD)
        .join(),
    );
    expect(new Set(samples).size, pattern).toBe(samples.length);
  }
});

test(
  'changing animals moves the eyelet to the new contour and preserves its bore',
  { timeout: 30000 },
  () => {
    for (const animal of animals) {
      for (const angle of [0, 45, 90, 135, 180, 225, 270, 310]) {
        const boundary = withKeychain(keychain(angle, 30, 8, animal));
        expect(boundary, animal).toHaveLength(2);
        const hole = boundary.find((path) => areaD(path) < 0)!;
        expect(Math.abs(areaD(hole)) * (30 / 200) ** 2, animal).toBeCloseTo(Math.PI * 4, 1);
      }
    }
  },
);

test('scatter follows the selected animal even when the reference size is cached', () => {
  for (const animal of animals) {
    const { boundary, regions } = design({ ...defaults('Hearts'), animal, width: 60 });
    expect(regions[2].length, animal).toBeGreaterThan(0);
    expect(
      regions.reduce((n, r) => n + areaPathsD(r), 0),
      animal,
    ).toBeCloseTo(areaPathsD(boundary), 1);
  }
});
