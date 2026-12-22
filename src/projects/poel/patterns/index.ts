import type { PathsD } from 'clipper2-ts';

import { faceBounds } from '../geometry/animals';
import { subtract } from '../geometry/polygons';
import { isField, type Poel } from '../model';
import { contourRegions } from './contours';
import { organicField } from './organic';
import { scatter } from './scatter';
import { stripeField } from './stripes';

// The result contains one set of closed polygons per non-ink palette entry.
export function pattern(p: Poel, skin: PathsD, gap: number, draft = false): PathsD[] {
  if (p.pattern === 'Solid') {
    return [skin];
  }
  if (p.pattern === 'Stripes' || isField(p.pattern)) {
    const field = p.pattern === 'Stripes' ? stripeField(p) : organicField(p, p.pattern);
    // Blend a rounded face mask into the field before clipping, so the same
    // printable-island and clearance rules apply at the mask edge.
    const [left, right, bottom] = faceBounds(p.animal);
    const cx = (left + right) / 2;
    const rx = (right - left) * 0.51;
    const ry = bottom * 0.42;
    return contourRegions(
      p.width,
      skin,
      gap,
      (x, y) => {
        const face = ((x - cx) / rx) ** 2 + ((y - bottom * 0.61) / ry) ** 2 - 1;
        return Math.min(field(x, y), face);
      },
      draft,
    );
  }
  const { patches, centers } = scatter(p, skin, gap);
  const regions = [subtract(skin, patches), patches];
  if (p.pattern === 'Daisies') {
    regions[1] = subtract(patches, centers);
    regions.push(centers);
  }
  return regions;
}
