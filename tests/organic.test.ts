import { areaPathsD } from 'clipper2-ts';
import { expect, test } from 'vitest';

import { design } from '../src/projects/poel/geometry/design';
import { defaults } from '../src/projects/poel/model';
import { organicField } from '../src/projects/poel/patterns/organic';

function transitions(colors: boolean[]) {
  return colors.slice(1).filter((color, i) => color !== colors[i]).length;
}

test('Lava zoom crosses many more spots at the small end on a 30 mm frog', () => {
  const frog = { ...defaults('Lava'), width: 30, seed: 8781 };
  function crossings(scale: number) {
    const field = organicField({ ...frog, scale }, 'Lava');
    let count = 0;
    for (let y = 40; y <= 140; y += 5) {
      count += transitions(Array.from({ length: 140 }, (_, x) => field(x + 30, y) > 0));
    }
    return count;
  }
  const large = crossings(180);
  expect(crossings(50)).toBeGreaterThan(2.5 * large);
  expect(crossings(100)).toBeGreaterThan(large);
});

test('sweeping Topo bands adds detail without cycling repeatedly through the same colors', () => {
  const fields = Array.from({ length: 51 }, (_, i) =>
    organicField({ ...defaults('Topo'), seed: 42, width: 60, bands: i * 2 }, 'Topo'),
  );
  const changes = [];
  for (let y = 30; y <= 150; y += 10) {
    for (let x = 30; x <= 170; x += 10) {
      changes.push(transitions(fields.map((field) => field(x, y) > 0)));
    }
  }
  expect(Math.max(...changes)).toBeLessThanOrEqual(3);
  expect(changes.filter(Boolean).length).toBeGreaterThan(changes.length / 2);
});

test('thin cell walls and distorted lava still have printable regions at slider limits', () => {
  for (const p of [
    { ...defaults('Cells'), seed: 471260, scale: 180, roundness: 0, gap: 0 },
    { ...defaults('Lava'), seed: 1570862, scale: 50, merge: 0, flow: 100 },
  ]) {
    const { regions, interior } = design(p);
    for (const ink of regions.slice(1)) {
      expect(areaPathsD(ink) / areaPathsD(interior), p.pattern).toBeGreaterThan(0.05);
    }
  }
});

test('bend still warps stripes at full breakup', () => {
  const p = { ...defaults('Stripes'), breakup: 100 };
  expect(design({ ...p, bend: 0 }).regions[2]).not.toEqual(design({ ...p, bend: 100 }).regions[2]);
});
