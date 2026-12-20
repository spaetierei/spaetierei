// Poel artwork. Excluded from the software license (see NOTICE.md).
import { EndType, type PathsD } from 'clipper2-ts';

import { drawings, type Animal } from './animals';
import { cubic, ellipse, tolerance } from './curves';
import type { AnimalDrawing } from './drawing';
import { offset, subtract } from './polygons';

// Cubic segments, clockwise from the dip between the eyes.
const start = [121, 17];
const curves = [
  [131, 17, 132, 4, 150, 4],
  [170, 4, 181, 18, 183, 41],
  [184, 48, 196, 60, 196, 86],
  [196, 118, 182, 136, 179, 147],
  [176, 171, 152, 173, 141, 160],
  [134, 172, 115, 167, 99, 167],
  [89, 167, 80, 168, 68, 168],
  [27, 168, 4, 156, 4, 123],
  [4, 90, 28, 62, 49, 45],
  [55, 40, 51, 30, 62, 17],
  [69, 8, 80, 5, 90, 5],
  [107, 5, 110, 17, ...start],
];

// The old 8-unit centered stroke established the outside dimensions.
let lastBody: { animal: Animal; width: number; paths: PathsD } | undefined;
export function body(width: number, animal: Animal = 'frog') {
  if (lastBody?.width !== width || lastBody.animal !== animal) {
    const error = tolerance(width);
    const outline =
      animal === 'frog' ? cubic(start, curves, error) : flatten(drawings[animal].body, error);
    lastBody = { animal, width, paths: offset([outline], 4, error) };
  }
  return lastBody.paths;
}

function flatten([origin, ...segments]: AnimalDrawing['body'], error: number) {
  return cubic(origin, segments, error);
}

function animalSkin(
  art: AnimalDrawing,
  outline: PathsD,
  line: number,
  detail: number,
  error: number,
) {
  const oval = ([x, y, rx, ry]: AnimalDrawing['dots'][number]) => ellipse({ x, y }, rx, ry, error);
  const strokes = offset(
    art.lines.map((c) => flatten(c, error)),
    Math.max(detail, line * 0.91) / 2,
    error,
    EndType.Round,
  );
  const fills = [...art.dots.map(oval), ...(art.fills?.map((c) => flatten(c, error)) ?? [])];
  const holes = [
    ...(art.cutouts?.map(oval) ?? []),
    ...(art.cutoutFills?.map((c) => flatten(c, error)) ?? []),
  ];
  if (art.cutoutLines) {
    // Keep facial details inside their ink patches even with a heavy outline.
    holes.push(
      ...offset(
        art.cutoutLines.map((c) => flatten(c, error)),
        3.5,
        error,
        EndType.Round,
      ),
    );
  }
  const markings = holes.length > 0 ? subtract(fills, holes) : fills;
  return subtract(offset(outline, -line, error), [...strokes, ...markings]);
}

// Keep the last shape for color, pattern and keychain adjustments.
let lastSkin:
  | { animal: Animal; width: number; line: number; detail: number; paths: PathsD }
  | undefined;
export function skin(width: number, line: number, detail: number, animal: Animal = 'frog') {
  if (
    lastSkin?.width !== width ||
    lastSkin.animal !== animal ||
    lastSkin.line !== line ||
    lastSkin.detail !== detail
  ) {
    const paths =
      animal === 'frog'
        ? drawSkin(width, line, detail)
        : animalSkin(drawings[animal], body(width, animal), line, detail, tolerance(width));
    lastSkin = { animal, width, line, detail, paths };
  }
  return lastSkin.paths;
}

function drawSkin(width: number, line: number, detail: number) {
  const error = tolerance(width);
  const curve = (origin: number[], segments: number[][]) => cubic(origin, segments, error);

  const eyes = [
    curve(
      [85, 28],
      [
        [100, 27, 101, 49, 85, 51],
        [69, 52, 69, 29, 85, 28],
      ],
    ),
    curve(
      [150, 27],
      [
        [164, 26, 165, 49, 149, 49],
        [135, 50, 135, 28, 150, 27],
      ],
    ),
  ];
  const smile = curve([104, 55], [[111, 63, 125, 64, 133, 55]]);
  const legs = [
    curve(
      [55, 105],
      [
        [74, 99, 92, 120, 80, 142],
        [91, 142, 96, 152, 92, 172],
      ],
    ),
    curve([140, 141], [[138, 149, 140, 156, 146, 169]]),
  ];

  const interior = offset(body(width), -line, error);
  const strokes = offset([...legs, smile], Math.max(detail, line * 0.91) / 2, error, EndType.Round);
  return subtract(interior, [...eyes, ...strokes]);
}
