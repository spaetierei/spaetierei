import { ellipseD, type PathD, type PointD } from 'clipper2-ts';

// Split the 0.01 mm target between curve flattening and rounded offsets.
// Coordinates in the artwork span 200 units per body width.
export const tolerance = (widthMm: number) => (0.004 * 200) / widthMm;

function midpoint(a: PointD, b: PointD) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distanceToChord(p: PointD, a: PointD, b: PointD) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export function cubic(start: number[], curves: number[][], error: number): PathD {
  const path = [{ x: start[0], y: start[1] }];
  function split(a: PointD, b: PointD, c: PointD, d: PointD) {
    // The entire Bézier lies inside the convex hull of its control points.
    if (distanceToChord(b, a, d) <= error && distanceToChord(c, a, d) <= error) {
      path.push(d);
      return;
    }
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      cd = midpoint(c, d);
    const left = midpoint(ab, bc),
      right = midpoint(bc, cd);
    const center = midpoint(left, right);
    split(a, ab, left, center);
    split(center, right, cd, d);
  }
  for (const [x1, y1, x2, y2, x3, y3] of curves) {
    split(path.at(-1)!, { x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 });
  }
  return path;
}

export function ellipse(center: PointD, rx: number, ry: number, error: number) {
  // Bound the sagitta using the larger radius. Include all four extrema.
  const angle = Math.acos(1 - Math.min(1, error / Math.max(rx, ry)));
  const count = 4 * Math.max(3, Math.ceil(Math.PI / (4 * angle)));
  return ellipseD(center, rx, ry, count);
}

// Start at the peaks and valleys of the seven petals, then refine curved spans.
function petalPoint(t: number) {
  const r = 0.63 + 0.37 * Math.sqrt(0.53 + 0.47 * Math.cos(7 * t));
  return { x: r * Math.cos(t), y: r * Math.sin(t) };
}
export function daisy(error: number): PathD {
  const path: PathD = [];
  function split(t: number, dt: number, a: PointD, b: PointD) {
    const m = petalPoint(t + dt / 2);
    if (
      distanceToChord(m, a, b) <= error &&
      distanceToChord(petalPoint(t + dt / 4), a, b) <= error &&
      distanceToChord(petalPoint(t + dt * 0.75), a, b) <= error
    ) {
      path.push(a);
      return;
    }
    split(t, dt / 2, a, m);
    split(t + dt / 2, dt / 2, m, b);
  }
  const step = Math.PI / 7;
  for (let i = 0; i < 14; i++) {
    split(i * step, step, petalPoint(i * step), petalPoint((i + 1) * step));
  }
  return path;
}
