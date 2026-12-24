import { simplifyPathsD, type PathsD } from 'clipper2-ts';

import { extrude } from '../../printing/mesh';
import { threeMF, type ExportOptions } from '../../printing/three-mf';
import { design } from './geometry/design';
import { offset } from './geometry/polygons';
import { isField, lineCount, lineWidth, type Poel } from './model';

export function printModel(p: Poel, drawing = design(p)) {
  const scale = p.width / 200;
  // SVG has Y pointing down. Flip it so the face reads correctly from above.
  const mm = (paths: PathsD) =>
    paths.map((path) => path.map(({ x, y }) => ({ x: (x - 100) * scale, y: (86 - y) * scale })));
  const baseHeight = Number((p.thickness - p.layers * p.layerHeight).toFixed(2));
  if (baseHeight < p.layerHeight) {
    throw new Error('The backing needs at least one layer.');
  }
  const parts = [extrude('Backing', p.colors[0], mm(drawing.boundary), 0, baseHeight)];
  const names = ['Outline', 'Skin', p.pattern, 'Centers'];
  drawing.regions.forEach((paths, i) => {
    if (paths.length === 0) {
      return;
    }
    let region = mm(paths);
    if ((p.pattern === 'Stripes' || isField(p.pattern)) && i > 0) {
      // Tiny spurs where a wave touches the edge can fold back on themselves
      // when rounded to the mesh grid. Open with a 10 micron radius first.
      region = simplifyPathsD(offset(offset(region, -0.01, 0.00005), 0.01, 0.00005), 0.0002);
    }
    const part = extrude(names[i], p.colors[i], region, baseHeight, p.thickness);
    if (i === 0) {
      // Orca grows perimeters inward from both edges of the outline.
      part.walls = { width: lineWidth, loops: Math.ceil(lineCount(p) / 2) };
    }
    parts.push(part);
  });
  return parts;
}

export function downloadModel(p: Poel, drawing: ReturnType<typeof design>, options: ExportOptions) {
  const bytes = threeMF(printModel(p, drawing), options);
  const filename =
    'poel-' +
    (p.animal === 'frog' ? '' : p.animal + '-') +
    p.pattern.toLowerCase() +
    '-' +
    p.width +
    'mm.3mf';
  download3MF(bytes, filename);
}

export function download3MF(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'model/3mf' });
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, 30000);
}
