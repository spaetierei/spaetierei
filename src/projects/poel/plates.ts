import { getBoundsPathsD } from 'clipper2-ts';

import { plate3MF, type ExportOptions } from '../../printing/three-mf';
import { animalName } from './geometry/animals';
import { design } from './geometry/design';
import type { Poel } from './model';
import { printModel } from './print';

export const bed = 256;
const margin = 8;
const gap = 4;
const room = bed - 2 * margin;
// Keep a strip at the rear free for the slicer's prime tower.
const depth = bed - margin - 32;

export function prepare(p: Poel) {
  const drawing = design(p);
  const { left, top, right, bottom } = getBoundsPathsD(drawing.boundary);
  const scale = p.width / 200;
  const width = (right - left) * scale;
  const height = (bottom - top) * scale;
  const name = animalName(p.animal);
  if (width > room || height > depth) {
    throw new Error(name + ' is too large for the plate. Reduce its width.');
  }
  if (p.pattern !== 'Solid' && drawing.regions[2].length === 0) {
    throw new Error('Increase the width of ' + name + ' to fit the pattern.');
  }
  const colors = new Set(p.colors.filter((_, i) => i === 0 || drawing.regions[i].length > 0));
  // The mesh origin is (100, 86) in the drawing. Its Y axis points up.
  return { p, drawing, width, height, colors, dx: (100 - left) * scale, dy: (bottom - 86) * scale };
}

type Piece = ReturnType<typeof prepare>;
type Row = { pieces: Piece[]; width: number; height: number };
type Layout = { rows: Row[]; colors: Set<string>; height: number };

function place(layout: Layout, piece: Piece) {
  const colors = new Set([...layout.colors, ...piece.colors]);
  if (colors.size > 4) {
    return false;
  }
  const row = layout.rows.find(
    (r) => piece.height <= r.height && r.width + gap + piece.width <= room,
  );
  if (row) {
    row.pieces.push(piece);
    row.width += gap + piece.width;
  } else {
    const height = layout.height + (layout.rows.length > 0 ? gap : 0) + piece.height;
    if (height > depth) {
      return false;
    }
    layout.rows.push({ pieces: [piece], width: piece.width, height: piece.height });
    layout.height = height;
  }
  layout.colors = colors;
  return true;
}

function position({ rows, colors, height }: Layout) {
  let y = margin + (depth - height) / 2;
  const items = rows.flatMap((row) => {
    let x = (bed - row.width) / 2;
    const entries = row.pieces.map((piece) => {
      const point = { x: x + piece.dx, y: y + (row.height - piece.height) / 2 + piece.dy };
      x += piece.width + gap;
      return { piece, position: point };
    });
    y += row.height + gap;
    return entries;
  });
  return { items, colors: [...colors].toSorted() };
}

export type Plate = ReturnType<typeof position>;

export function arrange(pieces: Piece[]) {
  // Start with the least flexible palettes, then fill rows with smaller designs.
  const layouts: Layout[] = [];
  for (const piece of pieces.toSorted(
    (a, b) => b.colors.size - a.colors.size || b.height - a.height,
  )) {
    if (!layouts.some((layout) => place(layout, piece))) {
      const layout: Layout = { rows: [], colors: new Set(), height: 0 };
      place(layout, piece);
      layouts.push(layout);
    }
  }
  return layouts.map((layout) => position(layout));
}

export function exportPlate(plate: Plate, options: ExportOptions) {
  const meshes = new Map<Piece, ReturnType<typeof printModel>>();
  const objects = plate.items.map(({ piece, position: point }, i) => {
    const { p, drawing } = piece;
    const parts = meshes.get(piece) ?? printModel(p, drawing);
    meshes.set(piece, parts);
    return { name: `${i + 1} ${animalName(p.animal)} ${p.pattern}`, parts, position: point };
  });
  return plate3MF(objects, options);
}
