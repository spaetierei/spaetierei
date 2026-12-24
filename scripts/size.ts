import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Count the entire generated asset directory, including dynamic imports.
// Social preview PNGs are metadata and aren't fetched during page load.
function bytes(file: string) {
  const content = readFileSync('dist/' + file);
  return file.endsWith('.woff2') ? content.byteLength : gzipSync(content).byteLength;
}
function budget(label: string, size: number, limit: number) {
  process.stdout.write(label + '  ' + (size / 1024).toFixed(1) + ' / ' + limit + ' KiB\n');
  if (size > limit * 1024) {
    throw new Error(label + ' exceeded its size budget');
  }
}

const assets = readdirSync('dist/_astro')
  .filter((name) => !/(?:^|-)share\.[\w-]+\.png$/u.test(name))
  .map((name) => ({ name, size: bytes('_astro/' + name) }));
const total = (files: typeof assets) => files.reduce((sum, file) => sum + file.size, 0);
const js = assets.filter((file) => file.name.endsWith('.js'));
const analytics = js.filter((file) => /^(?:analytics\.|Workshop\.astro_)/u.test(file.name));
const lazy = js.filter((file) => /^(?:three-mf|print)\./u.test(file.name));
const library = js.filter((file) => /^(?:shelf|plate-studio)\./u.test(file.name));
const postcard = js.filter((file) => file.name.startsWith('postcard.'));
const legacy = js.filter((file) => file.name.startsWith('legacy.'));
const artwork = js.filter((file) => file.name.startsWith('animals.'));
const fonts = assets.filter((file) => file.name.endsWith('.woff2'));
if (
  library.length !== 2 ||
  postcard.length !== 1 ||
  legacy.length !== 1 ||
  lazy.length === 0 ||
  artwork.length === 0 ||
  fonts.length === 0
) {
  throw new Error('Review the build manifest before updating size budgets.');
}
const scripts = readFileSync('dist/index.html', 'utf8').match(/<script\b[^>]*>/gu) ?? [];
if (scripts.length !== 1 || !analytics.some((file) => scripts[0].includes('/' + file.name + '"'))) {
  throw new Error('The project list should only load analytics.');
}
budget('Home HTML', bytes('index.html'), 11);
budget('Poel HTML', bytes('poel/index.html'), 11.5);
budget(
  'Gallery guide SVG',
  total(assets.filter((file) => file.name.startsWith('poel-steps.'))),
  1.6,
);
budget('Fonts', total(fonts), 37);
budget('Analytics JS', total(analytics), 1);
budget(
  'Editor JS',
  total(js) -
    total(library) -
    total(lazy) -
    total(artwork) -
    total(legacy) -
    total(analytics) -
    total(postcard),
  47.5,
);
budget('Library and print plates', total(library), 5.75);
budget('Legacy links only', total(legacy), 1);
budget('Animal drawings', total(artwork), 3.875);
budget('Print JS', total(lazy), 12);
budget('Postcard JS including QR', total(postcard), 5);
const full = bytes('poel/index.html') + total(assets);
budget(
  'Poel first load with analytics, font, guide and icon',
  full - total(library) - total(lazy) - total(legacy) - total(postcard),
  102,
);
budget('Poel including print, postcards and v1 links', full - total(library), 118);
budget('Poel with all optional features', full, 123.75);
