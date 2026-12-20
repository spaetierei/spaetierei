import { areaD, ramerDouglasPeuckerD, type PathsD } from 'clipper2-ts';
import { contours } from 'd3-contour';

import { tolerance } from '../geometry/curves';
import { intersect, open, subtract, printableIslands } from '../geometry/polygons';
import { minMotifMm } from './size';

// Positive field values are pattern ink. All continuous patterns share the
// same sampling, clipping and small-island removal for preview and printing.
export function contourRegions(
  width: number,
  skin: PathsD,
  gap: number,
  fieldAt: (x: number, y: number) => number,
  draft = false,
) {
  const error = tolerance(draft ? 40 : width);
  // Linear interpolation error scales with the square of the sample spacing.
  const samples = Math.max(1, Math.ceil(Math.sqrt(0.02 / error)));
  const values: number[] = [];
  values.length = 200 * 172 * samples ** 2;
  let index = 0;

  for (let row = 0; row < 172 * samples; row++) {
    const y = (row + 0.5) / samples;
    for (let col = 0; col < 200 * samples; col++) {
      const x = (col + 0.5) / samples;
      values[index++] = fieldAt(x, y);
    }
  }
  const rings = contours()
    .size([200 * samples, 172 * samples])
    .contour(values, 0)
    .coordinates.flat();
  const field = rings.map((path) =>
    ramerDouglasPeuckerD(
      path.map(([x, y]) => ({ x: x / samples, y: y / samples })),
      error,
    ),
  );
  // The live SVG paints ink over the skin. On large pieces, wait until release
  // to resolve tiny islands and compute disjoint regions for the slicer.
  const clipped = intersect(skin, field);
  if (draft && width >= 100) {
    return [skin, clipped];
  }
  // Discard narrow tips on both sides of the boundary, including slivers
  // created where a wave meets the edge of a foot.
  const patches = open(clipped, gap / 2, error);
  // Coincident edges from offsetting can leave extremely thin islands.
  // Assign them to the adjacent color before producing either surface.
  const substantial = (paths: PathsD) =>
    paths.filter((path) => Math.abs(areaD(path)) >= gap * gap * 0.2);
  if (patches.length === 0) {
    return [skin, []];
  }
  const base = substantial(open(subtract(skin, patches), gap / 2, error));
  // A curved stripe can taper, but each isolated piece must fit a 2 mm disk.
  const color = printableIslands(
    substantial(subtract(skin, base)),
    (minMotifMm * 200) / width,
    error,
  );
  return [substantial(subtract(skin, color)), color];
}
