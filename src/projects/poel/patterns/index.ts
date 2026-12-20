import type { PathsD } from 'clipper2-ts';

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
  if (p.pattern === 'Stripes') {
    return contourRegions(p.width, skin, gap, stripeField(p), draft);
  }
  if (isField(p.pattern)) {
    return contourRegions(p.width, skin, gap, organicField(p, p.pattern), draft);
  }
  const { patches, centers } = scatter(p, skin, gap);
  const regions = [subtract(skin, patches), patches];
  if (p.pattern === 'Daisies') {
    regions[1] = subtract(patches, centers);
    regions.push(centers);
  }
  return regions;
}
