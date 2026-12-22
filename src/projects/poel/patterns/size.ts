import type { Poel } from '../model';

// Scatter uses a bounding radius, stripes use the period of the wave.
// Allow for the inset of the shape inside its disk. Straight bands fill
// about 42% of a period. All nominal dimensions are in the 200-unit drawing.
export const minMotifMm = 2;
export const designWidth = 30;

const sizes = {
  Dots: { nominal: 8.25, minMm: minMotifMm * 0.52 },
  Hearts: { nominal: 9.7, minMm: minMotifMm * 0.575 },
  // At the valley between petals the radius is ~72% of the outer
  // radius. 1.7 mm leaves 0.6 mm around a 0.6 mm radius center.
  Daisies: { nominal: 11.65, minMm: 1.7 },
  Lava: { nominal: 48, minMm: minMotifMm * 1.8 },
  Cells: { nominal: 40, minMm: minMotifMm * 2.2 },
  Topo: { nominal: 40, minMm: minMotifMm * 1.9 },
  Stripes: { nominal: 32, minMm: minMotifMm * 2.4 },
};

// Enlarging a design must never reveal a scale hidden by the editor's minimum.
export function patternSize(p: Pick<Poel, 'pattern' | 'scale' | 'width'>) {
  if (p.pattern === 'Solid') {
    return { minScale: 50, minimum: 0, size: 0 };
  }
  const { nominal, minMm } = sizes[p.pattern];
  const minimum = (minMm * 200) / Math.min(designWidth, p.width);
  const minScale = Math.max(50, Math.ceil((100 * minimum) / nominal));
  return { minScale, minimum, size: (nominal * Math.max(p.scale, minScale)) / 100 };
}
