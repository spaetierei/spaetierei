import type { PathsD } from 'clipper2-ts';

import { animalName } from './geometry/animals';
import { design } from './geometry/design';
import type { Poel } from './model';

function pathData(paths: PathsD, precision: number) {
  return paths
    .map(
      (path) =>
        'M' +
        path
          .map(
            ({ x, y }) =>
              Math.round(x * precision) / precision + ' ' + Math.round(y * precision) / precision,
          )
          .join(' ') +
        'Z',
    )
    .join('');
}

// Paint the skin over the backing so shared edges only appear once in the SVG.
export function svg(
  p: Poel,
  { boundary, interior, regions, margin: m } = design(p),
  precision = 1000,
) {
  const markup = [boundary, interior, ...regions.slice(2)]
    .map((paths, i) => `<path fill="#${p.colors[i]}" d="${pathData(paths, precision)}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${200 + 2 * m} ${172 + 2 * m}" role="img" aria-label="${p.pattern} ${animalName(p.animal)}${p.keychain ? ' with keychain' : ''}">${markup}</svg>`;
}
