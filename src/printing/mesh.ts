import {
  booleanOpDWithPolyTree,
  ClipType,
  FillRule,
  type PathsD,
  type PolyPathD,
  PolyTreeD,
  trimCollinearD,
} from 'clipper2-ts';
import earcut, { refine } from 'earcut';

export interface Part {
  name: string;
  color: string;
  walls?: { width: number; loops: number };
  vertices: [number, number, number][];
  triangles: [number, number, number][];
}

// Millimeters, Z up. Each island is capped together with its immediate holes.
// Islands inside those holes (e.g. eyes) start a new closed shell.
export function extrude(
  name: string,
  color: string,
  paths: PathsD,
  bottom: number,
  top: number,
): Part {
  const part: Part = { name, color, vertices: [], triangles: [] };
  const tree = new PolyTreeD();
  booleanOpDWithPolyTree(ClipType.Union, paths, null, tree, FillRule.NonZero, 4);

  function visit(node: PolyPathD) {
    const children = Array.from({ length: node.count }, (_, i) => node.child(i));
    if (node.poly && !node.isHole) {
      const rings = [node, ...children].map((ring) => trimCollinearD(ring.poly!, 4));
      const points = rings.flat();
      const start = part.vertices.length;
      const end = start + points.length;
      const holes: number[] = [];
      let cursor = 0;
      for (const ring of rings) {
        if (cursor) {
          holes.push(cursor);
        }
        // Clipper returns counterclockwise outlines and clockwise holes.
        for (let i = 0; i < ring.length; i++) {
          const a = start + cursor + i;
          const b = start + cursor + ((i + 1) % ring.length);
          part.triangles.push([a, b, b + points.length], [a, b + points.length, a + points.length]);
        }
        cursor += ring.length;
      }
      for (const z of [bottom, top]) {
        for (const { x, y } of points) {
          part.vertices.push([Number(x.toFixed(4)), Number(y.toFixed(4)), z]);
        }
      }
      const coords = points.flatMap(({ x, y }) => [x, y]);
      const cap = earcut(coords, holes);
      if (cap.length !== 3 * (points.length + 2 * holes.length - 2)) {
        throw new Error('Incomplete triangulation of ' + name);
      }
      refine(cap, coords);
      for (let i = 0; i < cap.length; i += 3) {
        const a = cap[i],
          b = cap[i + 1],
          c = cap[i + 2];
        part.triangles.push([start + c, start + b, start + a], [end + a, end + b, end + c]);
      }
    }
    for (const child of children) {
      visit(child);
    }
  }
  visit(tree);
  return part;
}
