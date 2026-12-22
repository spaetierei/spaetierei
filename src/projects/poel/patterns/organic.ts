import { createNoise2D } from 'simplex-noise';

import { patternRandom, type Poel, type fieldControls } from '../model';
import { designWidth, minMotifMm, patternSize } from './size';

function topo(p: Poel, size: number) {
  const noise = createNoise2D(patternRandom(p));
  // The zero contour stays put as bands grow towards the peaks and valleys.
  // Limit how many levels a small print can resolve.
  const extent = 58 / size;
  const levels = 0.53 + ((Math.min(designWidth, p.width) / 28) * p.bands) / 100;
  const twist = p.twist * 0.035;
  return (x: number, y: number) => {
    const u = (x - 100) / 200;
    const v = (y - 86) / 200;
    const angle = twist / (1 + 16 * (u * u + v * v));
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const height = noise((u * c - v * s) * extent, (u * s + v * c) * extent);
    return Math.cos(2 * Math.PI * height * levels) - 0.16;
  };
}

// A padded grid covers even the smallest scale and the largest flow.
// Every zoom sees the same sites. No tiled copies enter at the edges.
// At 50% the smallest spacing is 20 units. Reserve one extra site
// for the flow displacement and one for the nearest neighbours.
const side = 15;
const center = (side - 1) / 2;
export function organicField(p: Poel, pattern: keyof typeof fieldControls) {
  const { size } = patternSize(p);
  if (pattern === 'Topo') {
    return topo(p, size);
  }
  const random = patternRandom(p);
  const points = Array.from({ length: side * side }, (_, i) => ({
    x: (i % side) + (random() - 0.5) * 0.68,
    y: Math.floor(i / side) + (random() - 0.5) * 0.68,
    weight: 0.7 + 0.65 * random(),
  }));
  const cellMm = (size * p.width) / 200;
  const lava = pattern === 'Lava';
  // At low zoom, widen isolated blobs before the 2 mm island filter.
  const isolated = Math.min(0.81, (1 - 0.7 * (minMotifMm / cellMm) ** 2) ** 2);
  const threshold = isolated + ((0.26 - isolated) * p.merge) / 100;
  const gap = Math.max(0.09, 1.45 / cellMm) + p.gap * 0.002;
  const flow = p.flow / 100;
  return (x: number, y: number) => {
    const u = (x - 100) / size;
    const v = (y - 86) / size;
    const a = center + u + (lava ? flow * 0.9 * Math.sin(v * 2.35 + Math.sin(1.6 * u)) : 0);
    const b = center + v + (lava ? flow * 0.7 * Math.cos(u * 2.6 + 0.4 * v) : 0);
    let first = 4;
    let second = 4;
    let sum = 0;
    const start = (Math.round(b) - 1) * side + Math.round(a) - 1;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const point = points[start + row * side + col];
        const d = (a - point.x) ** 2 + (b - point.y) ** 2;
        if (lava) {
          const influence = 1 - (1.92 * d) / point.weight;
          if (influence > 0) {
            sum += influence ** 2;
          }
        } else if (d < first) {
          second = first;
          first = d;
        } else if (d < second) {
          second = d;
        }
      }
    }
    if (lava) {
      return sum - threshold;
    }
    // Voronoi edges occur where the two closest sites are equidistant.
    return gap + p.roundness * 0.056 * first ** 2 - (Math.sqrt(second) - Math.sqrt(first));
  };
}
