// Coordinates are in the same 200 × 172 frame as the original frog.
// A curve starts at [x, y], followed by cubic control points and endpoints.
// Closed outlines run clockwise, with x extrema at 4 and 196 before rounding.
type Curve = [[number, number], ...[number, number, number, number, number, number][]];
type Oval = [x: number, y: number, rx: number, ry: number];

export interface AnimalDrawing {
  name: string;
  body: Curve;
  face: [left: number, right: number, bottom: number];
  dots: Oval[];
  lines: Curve[];
  fills?: Curve[];
  cutouts?: Oval[];
  cutoutFills?: Curve[];
  cutoutLines?: Curve[];
}
