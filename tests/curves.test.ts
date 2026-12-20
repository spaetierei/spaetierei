import type { PathD, PointD } from 'clipper2-ts';
import { expect, test } from 'vitest';

import { cubic, daisy, ellipse, tolerance } from '../src/projects/poel/geometry/curves';
import { body } from '../src/projects/poel/geometry/silhouette';

function deviation(path: PathD, point: (t: number) => PointD) {
  let maximum = 0;
  for (let i = 0; i <= 800; i++) {
    const { x, y } = point(i / 800);
    let distance = Infinity;
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j];
      const u = b.x - a.x,
        v = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * u + (y - a.y) * v) / (u * u + v * v)));
      distance = Math.min(distance, Math.hypot(x - a.x - t * u, y - a.y - t * v));
    }
    maximum = Math.max(maximum, distance);
  }
  return maximum;
}

test('Bézier subdivision follows curvature and maintains physical precision across sizes', () => {
  let count = 0;
  for (const width of [10, 30, 200, 2000]) {
    const error = tolerance(width);
    const line = cubic([0, 0], [[10, 0, 20, 0, 30, 0]], error);
    expect(line).toHaveLength(2);
    const bend = cubic([0, 0], [[0, 30, 30, -30, 30, 0]], error);
    expect(bend.length).toBeGreaterThan(count);
    count = bend.length;
    const distance = deviation(bend, (t) => ({
      x: 30 * t * t * (3 - 2 * t),
      y: 90 * (1 - t) * t * (1 - 2 * t),
    }));
    expect((distance * width) / 200).toBeLessThan(0.01);
  }
  expect(body(2000)[0].length).toBeGreaterThan(body(30)[0].length);
});

test('round motifs and petals stay within 0.01 mm of the mathematical curves', () => {
  for (const width of [10, 30, 120, 2000]) {
    const radius = 12;
    const error = tolerance(width);
    const circle = ellipse({ x: 0, y: 0 }, radius, radius, error);
    const sagitta = radius * (1 - Math.cos(Math.PI / circle.length));
    expect((sagitta * width) / 200).toBeLessThan(0.01);
    const flower = daisy(error / radius);
    const distance = deviation([...flower, flower[0]], (t) => {
      const a = 2 * Math.PI * t;
      const r = 0.63 + 0.37 * Math.sqrt(0.53 + 0.47 * Math.cos(7 * a));
      return { x: r * Math.cos(a), y: r * Math.sin(a) };
    });
    expect((distance * radius * width) / 200).toBeLessThan(0.01);
  }
});
