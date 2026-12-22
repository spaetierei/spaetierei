import { linkColors } from './filaments';
import type { Animal } from './geometry/animals';
import { colorCount, defaults, filamentIds, inks, type Pattern, type Poel } from './model';

// Wire IDs are append-only. They never depend on gallery, menu or spool order.
const animals: Animal[] = [
  'frog',
  'cat',
  'pigeon',
  'rabbit',
  'seal',
  'octopus',
  'elephant',
  'rat',
  'boar',
  'fox',
  'raccoon',
  'squab',
  'wide',
  'panda',
  'dog',
  'shaggy',
  'scruffy',
  'pig',
];
const patterns: Pattern[] = [
  'Solid',
  'Dots',
  'Hearts',
  'Daisies',
  'Stripes',
  'Lava',
  'Cells',
  'Topo',
];
const rgb = 255;

// Preserve the v2 field order even if the UI rearranges its sliders.
const fields = {
  Solid: [],
  Dots: ['variation'],
  Hearts: ['variation'],
  Daisies: ['variation'],
  Stripes: ['bend', 'breakup', 'angle'],
  Lava: ['merge', 'flow'],
  Cells: ['roundness', 'gap'],
  Topo: ['bands', 'twist'],
} as const satisfies Record<Pattern, readonly (keyof Poel)[]>;

function base64url(binary: string) {
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

// #2 + animal, pattern, [big-endian seed, scale, layout, pattern fields], inks.
export function encode(p: Poel) {
  const bytes = [animals.indexOf(p.animal), patterns.indexOf(p.pattern)];
  if (p.pattern !== 'Solid') {
    const seed = p.seed;
    bytes.push(seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255, p.scale, p.layout);
    for (const key of fields[p.pattern]) {
      bytes.push(p[key]);
    }
  }
  for (const id of filamentIds(p)) {
    const code = linkColors.indexOf(id);
    if (code < 0) {
      bytes.push(rgb, ...[0, 2, 4].map((i) => Number.parseInt(id.slice(i, i + 2), 16)));
    } else {
      bytes.push(code);
    }
  }
  return '#2' + base64url(String.fromCodePoint(...bytes));
}

export function decode(hash: string) {
  const text = hash.slice(2);
  // At most 25 bytes for four custom daisy inks. Unpadded Base64 cannot
  // end in a group of one character.
  if (!/^#2[\w-]{6,34}$/u.test(hash) || text.length % 4 === 1) {
    return null;
  }
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  if (base64url(binary) !== text) {
    return null;
  }
  const bytes = Uint8Array.from(binary, (c) => c.codePointAt(0)!);
  const animal = animals[bytes[0]];
  const pattern = patterns[bytes[1]];
  if (!animal || !pattern) {
    return null;
  }
  const p = defaults(pattern);
  p.animal = animal;
  let i = 2;
  if (pattern !== 'Solid') {
    if (bytes.length < 8) {
      return null;
    }
    p.seed = new DataView(bytes.buffer).getUint32(i);
    i += 4;
    p.scale = bytes[i++];
    p.layout = bytes[i++];
    if (p.scale < 50 || p.scale > 180 || p.layout < 1 || p.layout > 100) {
      return null;
    }
    for (const key of fields[pattern]) {
      const value = bytes[i++];
      if (value > (key === 'angle' ? 180 : 100)) {
        return null;
      }
      p[key] = value;
    }
  }
  const ids: string[] = [];
  for (let slot = 0; slot < colorCount(pattern); slot++) {
    const code = bytes[i++];
    if (code === rgb) {
      ids.push(
        Array.from(bytes.slice(i, i + 3), (b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase(),
      );
      i += 3;
    } else if (linkColors[code]) {
      ids.push(linkColors[code]);
    } else {
      return null;
    }
  }
  return i === bytes.length ? Object.assign(p, inks(ids, pattern)) : null;
}
