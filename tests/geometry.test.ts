import { areaD, areaPathsD, getBoundsPathsD } from 'clipper2-ts';
import { expect, test } from 'vitest';

import { design } from '../src/projects/poel/geometry/design';
import {
  intersect,
  offset,
  subtract,
  printableIslands,
} from '../src/projects/poel/geometry/polygons';
import { body, skin } from '../src/projects/poel/geometry/silhouette';
import { decodeLegacy } from '../src/projects/poel/legacy';
import { encode, decode } from '../src/projects/poel/links';
import { defaults, designDefaults, outlineMm, patterns } from '../src/projects/poel/model';
import { keychain, withKeychain } from '../src/projects/poel/modifiers/keychain';
import { patternSize } from '../src/projects/poel/patterns/size';

test('links preserve stripe breakup and leave physical line weight to the printer', () => {
  const p = defaults('Stripes');
  expect(outlineMm(p)).toBe(1.6);
  expect(outlineMm({ ...p, width: 60 })).toBe(2.4);
  expect(outlineMm({ ...p, width: 10 })).toBe(0.8);
  expect(outlineMm({ ...p, width: 10, outlineLines: 10 })).toBe(0.8);
  p.outlineLines = 5;
  p.breakup = 82;
  expect(decode(encode(p))).toEqual({ ...p, outlineLines: null });
  expect(decodeLegacy('#v=1&pattern=stripes&outline=1.55')?.outlineLines).toBe(4);
  expect(decodeLegacy('#v=1&pattern=stripes')?.breakup).toBe(0);
});

test('automatic outlines use pairs of 0.4 mm lines and manual widths stay inside the face limit', () => {
  for (let width = 10; width <= 2000; width++) {
    const auto = outlineMm({ width, outlineLines: null });
    expect(auto / 0.8).toBeCloseTo(Math.round(auto / 0.8));
    expect(auto).toBeGreaterThanOrEqual(0.8);
    const max = outlineMm({ width, outlineLines: 500 });
    expect(max).toBeLessThanOrEqual((width * 85) / 1000);
    expect(auto).toBeLessThanOrEqual(max);
  }
  for (const lines of [2, 3, 4, 5, 6]) {
    const p = { ...defaults('Solid'), outlineLines: lines };
    const { boundary, interior } = design(p);
    const rim = getBoundsPathsD(interior).left - getBoundsPathsD(boundary).left;
    expect((rim * p.width) / 200).toBeCloseTo(lines * 0.4, 2);
  }
});

test('each palette partitions the frog into disjoint regions', { timeout: 30000 }, () => {
  for (const pattern of patterns) {
    for (const width of [10, 23, 60, 2000]) {
      const p = {
        ...defaults(pattern),
        width,
        keychain: true,
        position: 172,
        seed: 42,
        breakup: 87,
      };
      const { boundary, regions } = design(p);
      const label = pattern + ' ' + width;
      expect(regions.length).toBe(p.colors.length);
      expect(
        Math.abs(regions.reduce((a, r) => a + areaPathsD(r), 0) - areaPathsD(boundary)),
        label,
      ).toBeLessThan(0.2);
      for (let i = 0; i < regions.length; i++) {
        for (const other of regions.slice(i + 1)) {
          expect(areaPathsD(intersect(regions[i], other)), label).toBeLessThan(0.1);
        }
      }
    }
  }
});

test('motifs fit in the skin with clearance to markings and to each other', () => {
  for (const pattern of ['Dots', 'Hearts', 'Daisies'] as const) {
    const p = { ...defaults(pattern), seed: 52 };
    const safe = offset(skin(p.width, 8, 160 / p.width), -159 / p.width, 0.004);
    const motifs = design(p).regions[2].filter((path) => areaD(path) > 0);
    expect(motifs.length).toBeGreaterThan(3);
    expect(subtract(motifs, safe)).toHaveLength(0);
    for (const [i, m] of motifs.entries()) {
      expect(intersect(offset([m], 159 / p.width, 0.004), motifs.slice(i + 1))).toHaveLength(0);
    }
    expect(design({ ...p, width: 10 }).regions[2].length).toBeLessThan(motifs.length);
  }
});

test('default prints retain the design layout even at minimum motif size', () => {
  for (const pattern of ['Hearts', 'Dots', 'Daisies'] as const) {
    const p = { ...defaults(pattern), seed: 42, scale: 50, variation: 100 };
    const bounds = (width: number) =>
      design({ ...p, width })
        .regions.slice(2)
        .map((region) =>
          region.map((path) => getBoundsPathsD([path])).toSorted((a, b) => a.left - b.left),
        );
    const original = bounds(designDefaults.width);
    for (const [layer, paths] of bounds(p.width).entries()) {
      expect(paths.length).toBeGreaterThan(0);
      expect(paths).toHaveLength(original[layer].length);
      for (const [i, box] of paths.entries()) {
        for (const side of ['left', 'top', 'right', 'bottom'] as const) {
          expect(Math.abs(box[side] - original[layer][i][side])).toBeLessThan(0.03);
        }
      }
    }
  }
});

test('enlarging a design scales each motif in place once above the print minimum', () => {
  for (const pattern of ['Dots', 'Hearts', 'Daisies'] as const) {
    const p = { ...defaults(pattern), seed: 42, layout: 17, variation: 100 };
    const shapes = (width: number) =>
      design({ ...p, width })
        .regions[2].filter((path) => areaD(path) > 0)
        .map((path) => getBoundsPathsD([path]))
        .toSorted((a, b) => a.left - b.left);
    const small = shapes(90);
    const large = shapes(180);
    expect(small.length).toBeGreaterThan(3);
    expect(large).toHaveLength(small.length);
    // Both drawings span 200 units. The same bounds mean double the size in mm.
    for (const [i, bounds] of small.entries()) {
      for (const side of ['left', 'top', 'right', 'bottom'] as const) {
        expect(Math.abs(bounds[side] - large[i][side])).toBeLessThan(0.03);
      }
    }
  }
});

test('even the smallest scattered shapes respect their physical size floor', () => {
  for (const pattern of ['Dots', 'Hearts', 'Daisies'] as const) {
    const width = 25;
    const p = { ...defaults(pattern), width, scale: 50, variation: 100 };
    const motifs = design(p).regions[2].filter((path) => areaD(path) > 0);
    expect(motifs.length).toBeGreaterThan(0);
    for (const path of motifs) {
      const { left, top, right, bottom } = getBoundsPathsD([path]);
      const mm = (Math.min(right - left, bottom - top) * width) / 200;
      // The seven petal tips do not form diametrically opposed pairs.
      expect(mm, pattern).toBeGreaterThanOrEqual({ Dots: 2, Hearts: 2, Daisies: 3.2 }[pattern]);
    }
  }
});

test('zero variation gives equal areas regardless of rotation, full variation mixes sizes', () => {
  for (const pattern of ['Dots', 'Hearts', 'Daisies'] as const) {
    const spread = (variation: number) => {
      const p = { ...defaults(pattern), width: 60, variation };
      const areas = design(p)
        .regions[2].map(areaD)
        .filter((area) => area > 0);
      return Math.max(...areas) / Math.min(...areas);
    };
    expect(spread(0)).toBeCloseTo(1, 4);
    expect(spread(100)).toBeGreaterThan(1.5);
  }
});

test(
  'one continuous body and one round bore stay in the same frame throughout rotation',
  { timeout: 60000 },
  () => {
    for (const width of [10, 60, 2000]) {
      const p = { ...defaults('Solid'), width, keychain: true };
      const margin = design(p).margin;
      for (let position = 0; position < 360; position++) {
        const ring = keychain(position, width);
        const boundary = withKeychain(ring);
        expect(boundary, width + 'mm at ' + position).toHaveLength(2);
        const hole = boundary.find((path) => areaD(path) < 0)!;
        expect(Math.abs(areaD(hole)) * (width / 200) ** 2).toBeCloseTo(Math.PI * 4, 1);
        const bounds = getBoundsPathsD(boundary);
        expect(
          Math.min(bounds.left, bounds.top, 200 - bounds.right, 172 - bounds.bottom),
        ).toBeGreaterThan(-margin);
      }
      expect(design({ ...p, position: 210 }).margin).toBe(margin);
    }
  },
);

test('eyelet joins add rounded shoulders beyond the bare disk', () => {
  const ring = keychain(90, 60);
  const added = areaPathsD(withKeychain(ring)) - areaPathsD(body(60));
  expect(added).toBeGreaterThan(Math.PI * (ring.outer ** 2 - ring.hole ** 2) * 0.75);
});

test('the smallest daisies keep a 1.2 mm center and 0.6 mm of petal around it', () => {
  for (const width of [25, 30, 55, 85]) {
    const { regions } = design({ ...defaults('Daisies'), width, scale: 50, variation: 100 });
    const centers = regions[3];
    expect(centers.length).toBeGreaterThan(0);
    for (const center of centers) {
      const bounds = getBoundsPathsD([center]);
      expect(((bounds.right - bounds.left) * width) / 200).toBeGreaterThanOrEqual(1.19999);
      expect(((bounds.bottom - bounds.top) * width) / 200).toBeGreaterThanOrEqual(1.19999);
    }
    const flowers = regions[2].filter((path) => areaD(path) > 0);
    expect(subtract(offset(centers, (0.6 * 200) / width, 0.001), flowers)).toHaveLength(0);
  }
});

test('isolated waves and spots can fit a 2 mm disk, including cutoffs at the outline', () => {
  for (const width of [10, 23, 30, 85, 200]) {
    for (const breakup of [0, 50, 100]) {
      const { regions } = design({
        ...defaults('Stripes'),
        width,
        breakup,
        bend: 93,
        angle: 37,
        seed: 42,
      });
      for (const path of regions.slice(1).flat()) {
        expect(Math.abs(areaD(path))).toBeGreaterThanOrEqual(0.2 * (160 / width) ** 2);
      }
      const patches = regions[2].filter((path) => areaD(path) > 0);
      for (const patch of patches) {
        expect(offset([patch], (-0.99 * 200) / width, 0.001).length).toBeGreaterThan(0);
      }
    }
  }
});

const square = (r: number) => [
  { x: -r, y: -r },
  { x: r, y: -r },
  { x: r, y: r },
  { x: -r, y: r },
];

test('discarding a narrow ring removes its hole but preserves printable islands inside', () => {
  const thinRing = [square(5), square(4).toReversed()];
  expect(printableIslands(thinRing, 2, 0.001)).toHaveLength(0);
  const island = square(1.5);
  const kept = printableIslands([...thinRing, island], 2, 0.001);
  expect(kept).toHaveLength(1);
  expect(areaPathsD(kept)).toBeCloseTo(areaD(island));
});

test('the design minimum holds at print width and tighter limits only apply below 30 mm', () => {
  const stripe = { ...defaults('Stripes'), scale: 84 };
  expect(patternSize({ ...stripe, width: 29 }).minScale).toBeGreaterThan(100);
  expect(patternSize({ ...stripe, width: 30 }).minScale).toBe(100);
  expect(patternSize({ ...stripe, width: 40 }).size).toBe(
    patternSize({ ...stripe, width: 30 }).size,
  );
});
