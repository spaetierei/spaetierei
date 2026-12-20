import { outlineMm, type Poel } from '../model';
import { keychain, withKeychain } from '../modifiers/keychain';
import { pattern } from '../patterns';
import { subtract } from './polygons';
import { body, skin } from './silhouette';

export function decoration(p: Poel, draft = false) {
  const unit = 200 / p.width;
  const line = outlineMm(p) * unit;
  const detail = 0.8 * unit;
  const interior = skin(p.width, line, detail, p.animal);
  return { line, interior, colors: pattern(p, interior, detail, draft) };
}

export function design(p: Poel, { line, interior, colors } = decoration(p)) {
  const ring = p.keychain ? keychain(p.position, p.width, line, p.animal) : null;
  const boundary = ring ? withKeychain(ring) : body(p.width, p.animal);
  const regions = [subtract(boundary, interior), ...colors];
  // Reserve the entire sweep in advance. The center stays at (100,86).
  const margin = 2 + (ring ? ring.outer * 2 : 0);
  return { boundary, interior, regions, margin };
}
