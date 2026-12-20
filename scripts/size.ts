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

const assets = readdirSync('dist/_astro').map((name) => ({ name, size: bytes('_astro/' + name) }));
const total = (files: typeof assets) => files.reduce((sum, file) => sum + file.size, 0);
const js = assets.filter((file) => file.name.endsWith('.js'));
const lazy = js.filter((file) => /^(?:three-mf|print)\./u.test(file.name));
const artwork = js.filter((file) => file.name.startsWith('animals.'));
const fonts = assets.filter((file) => file.name.endsWith('.woff2'));
if (js.length === 0 || lazy.length === 0 || artwork.length === 0 || fonts.length === 0) {
  throw new Error('Review the build manifest before updating size budgets.');
}
if (readFileSync('dist/index.html', 'utf8').includes('<script')) {
  throw new Error('The project list should ship zero JavaScript.');
}
budget('Home HTML', bytes('index.html'), 11);
budget('Poel HTML', bytes('poel/index.html'), 8.75);
budget('Fonts', total(fonts), 42);
budget('Editor JS', total(js) - total(lazy) - total(artwork), 42.75);
budget('Animal drawings', total(artwork), 3.5);
budget('Print JS', total(lazy), 12);
budget(
  'Poel including print, font and icon',
  bytes('poel/index.html') + total(assets) + bytes('shop.svg'),
  106,
);
