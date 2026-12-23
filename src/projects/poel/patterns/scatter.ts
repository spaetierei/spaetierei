import type { PathsD } from 'clipper2-ts';

import { faceBounds } from '../geometry/animals';
import { cubic, daisy, ellipse, tolerance } from '../geometry/curves';
import { skin as makeSkin } from '../geometry/silhouette';
import { designDefaults, outlineMm, patternRandom, type Poel } from '../model';
import { patternSize } from './size';

// Reject the whole bounding disk if it touches a boundary, including the
// interior boundaries around the eyes, smile and legs.
function fits(paths: PathsD, x: number, y: number, r: number) {
  let inside = false;
  for (const path of paths) {
    let a = path.at(-1);
    if (!a) {
      continue;
    }
    for (const b of path) {
      const dx = b.x - a.x,
        dy = b.y - a.y;
      if (a.y > y !== b.y > y && x < a.x + (dx * (y - a.y)) / dy) {
        inside = !inside;
      }
      const t = Math.max(
        0,
        Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
      if ((x - a.x - t * dx) ** 2 + (y - a.y - t * dy) ** 2 < r * r) {
        return false;
      }
      a = b;
    }
  }
  return inside;
}

const heart = (error: number) =>
  cubic(
    [0, 0.97],
    [
      [-0.1, 0.97, -0.92, 0.17, -0.92, -0.33],
      [-0.92, -0.85, -0.37, -1, 0, -0.58],
      [0.37, -1, 0.92, -0.85, 0.92, -0.33],
      [0.92, 0.17, 0.1, 0.97, 0, 0.97],
    ],
    error,
  );

interface Disk {
  x: number;
  y: number;
  r: number;
  angle: number;
}

function place(p: Poel, mask: PathsD, gap: number) {
  const random = patternRandom(p);
  const [left, right, bottom] = faceBounds(p.animal);
  const { minimum, size } = patternSize(p);
  // Sample within the printable range. Clamping after sampling would pile
  // the smaller sizes up at the minimum and hide changes to the slider.
  const spread = size * (p.variation / 100) * 0.46;
  const small = Math.max(minimum, size - spread);
  const large = size + spread;

  let best: Disk[] = [];
  // Alternate medium, dense and loose layouts. This threshold only decides
  // when to stop retrying a sparse belly. Never cap a naturally full body.
  const retryBelow = 2 + (p.layout % 3);
  const attempts = p.pattern === 'Daisies' ? 5 : 1;
  const columns = 32;
  const rows = 25;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const disks: Disk[] = [];
    // Retry on a jittered grid. Reserve the last passes for tighter spaces.
    const fullRange = attempt < 2;
    const range = (large - small) * (fullRange ? 1 : 0.4);
    for (let i = 0; i < columns * rows; i++) {
      const x =
        attempt === 0 ? random() * 200 : (Math.floor(i / rows) + random()) * (200 / columns);
      const y = attempt === 0 ? random() * 172 : ((i % rows) + random()) * (172 / rows);
      // Try both size extremes first, then relax if they don't fit. Consume
      // the same random draws regardless of which candidates were accepted.
      const draw = random();
      const pair = fullRange && i < (columns * rows) / 2 && disks.length < 2;
      const r = small + range * (pair ? 1 - disks.length : draw);
      const angle = (random() - 0.5) * 1.02;
      if (y < bottom && x > left && x < right) {
        continue;
      }
      if (disks.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < (r + d.r + gap) ** 2)) {
        continue;
      }
      if (!fits(mask, x, y, r + gap + 0.01)) {
        continue;
      }
      disks.push({ x, y, r, angle });
    }
    if (disks.length > best.length) {
      best = disks;
    }
    if (best.length >= retryBelow) {
      break;
    }
  }
  return best;
}

export function scatter(p: Poel, skin: PathsD, clearance: number) {
  // Scale up the layout from Design, including its minimum motif size.
  // Only smaller prints need tighter physical limits. Sample the final curves
  // at the actual print width regardless of the placement scale.
  const layout = p.width > designDefaults.width ? { ...p, width: designDefaults.width } : p;
  const unit = 200 / layout.width;
  const gap = Math.max(clearance, 0.8 * unit);
  const mask =
    p.outlineLines === null && p.width >= designDefaults.width
      ? makeSkin(layout.width, outlineMm(designDefaults) * unit, gap, p.animal)
      : skin;
  const error = tolerance(p.width);
  const patches: PathsD = [];
  const centers: PathsD = [];
  const flower = p.pattern === 'Daisies';
  for (const { x, y, r, angle } of place(layout, mask, gap)) {
    if (p.pattern === 'Dots') {
      patches.push(ellipse({ x, y }, r, r * 0.97, error));
    } else {
      const c = r * Math.cos(angle),
        s = r * Math.sin(angle);
      patches.push(
        (flower ? daisy(error / r) : heart(error / r)).map((a) => ({
          x: x + a.x * c - a.y * s,
          y: y + a.x * s + a.y * c,
        })),
      );
      if (flower) {
        // Leave at least 0.6 mm of petal around the 1.2 mm center.
        const radius = Math.max(r * 0.34, 0.6 * unit);
        centers.push(ellipse({ x, y }, radius, radius, error));
      }
    }
  }
  return { patches, centers };
}
