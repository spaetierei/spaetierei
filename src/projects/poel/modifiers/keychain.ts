import { areaD, ramerDouglasPeuckerPathsD, type PathD } from 'clipper2-ts';

import type { Animal } from '../geometry/animals';
import { ellipse, tolerance } from '../geometry/curves';
import { merge, offset, subtract } from '../geometry/polygons';
import { body } from '../geometry/silhouette';

// Zero points up. Use the outermost crossing even at a concavity.
function anchor(outline: PathD, degrees: number) {
  const angle = ((degrees % 360) * Math.PI) / 180;
  const dx = Math.sin(angle),
    dy = -Math.cos(angle);
  let distance = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    const ex = b.x - a.x,
      ey = b.y - a.y;
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-10) {
      continue;
    }
    const u = ((a.x - 100) * dy - (a.y - 86) * dx) / det;
    if (u >= 0 && u <= 1) {
      distance = Math.max(distance, ((a.x - 100) * ey - (a.y - 86) * ex) / det);
    }
  }
  return { x: 100 + dx * distance, y: 86 + dy * distance };
}

let orbit: { animal: Animal; width: number; line: number; path: PathD } | undefined;

export function keychain(
  degrees: number,
  widthMm: number,
  line = Math.max(8, 170 / widthMm),
  animal: Animal = 'frog',
) {
  const outer = (4 * 200) / widthMm;
  // Keep the entire eyelet clear of the colored interior, including at the eye dip.
  if (orbit?.width !== widthMm || orbit.line !== line || orbit.animal !== animal) {
    const distance = outer - Math.min(line * 0.8, outer * 0.45);
    orbit = {
      animal,
      width: widthMm,
      line,
      path: offset(body(widthMm, animal), distance, tolerance(widthMm))[0],
    };
  }
  return { ...anchor(orbit.path, degrees), animal, widthMm, outer, hole: outer / 2 };
}

export function withKeychain(ring: ReturnType<typeof keychain>) {
  const error = tolerance(ring.widthMm);
  const radius = Math.min(12, ring.outer * 0.8);
  const joined = merge([
    ...body(ring.widthMm, ring.animal),
    ellipse(ring, ring.outer, ring.outer, error),
  ]);
  // Closing with a round offset forms tangent fillets at the two re-entrant
  // corners. Cut the bore afterwards so rounding never changes its diameter.
  const rounded = offset(offset(joined, radius, error), -radius, error).filter((p) => areaD(p) > 0);
  // Drop nearly coincident vertices left by the two offsets before meshing.
  return subtract(ramerDouglasPeuckerPathsD(rounded, error / 4), [
    ellipse(ring, ring.hole, ring.hole, error / 4),
  ]);
}
