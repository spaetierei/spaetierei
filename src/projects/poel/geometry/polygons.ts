import {
  booleanOpDWithPolyTree,
  ClipType,
  PolyTreeD,
  type PolyPathD,
  differenceD,
  EndType,
  FillRule,
  inflatePathsD,
  intersectD,
  JoinType,
  unionD,
  type PathsD,
} from 'clipper2-ts';

// All geometry uses the same 200-unit-wide drawing. Keep the clipping grid
// consistent across colors so adjacent parts share the same boundaries.
const precision = 5;
export const subtract = (a: PathsD, b: PathsD) => differenceD(a, b, FillRule.NonZero, precision);
export const intersect = (a: PathsD, b: PathsD) => intersectD(a, b, FillRule.NonZero, precision);
export const merge = (a: PathsD) => unionD(a, FillRule.NonZero, precision);

export function offset(paths: PathsD, distance: number, error: number, end = EndType.Polygon) {
  return inflatePathsD(
    paths,
    distance,
    JoinType.Round,
    end,
    2,
    precision,
    Math.min(error, Math.abs(distance) * 0.005),
  );
}

// Round protruding corners and drop features narrower than a diameter.
export function open(paths: PathsD, radius: number, error: number) {
  return intersect(paths, offset(offset(paths, -radius, error), radius, error));
}

// Keep an island only if it can contain a disk of the requested diameter.
// Test with its holes in place and never leave orphaned holes in the color.
export function printableIslands(paths: PathsD, diameter: number, error: number) {
  const tree = new PolyTreeD();
  booleanOpDWithPolyTree(ClipType.Union, paths, null, tree, FillRule.NonZero, precision);
  const kept: PathsD = [];
  function visit(node: PolyPathD) {
    const children = Array.from({ length: node.count }, (_, i) => node.child(i));
    if (node.poly && !node.isHole) {
      const island = [node.poly, ...children.map((hole) => hole.poly!)];
      if (offset(island, -diameter / 2, error).length > 0) {
        kept.push(...island);
      }
    }
    for (const child of children) {
      visit(child);
    }
  }
  visit(tree);
  return kept;
}
