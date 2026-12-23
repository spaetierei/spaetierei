import { expect, test } from 'vitest';

import { basic, matte, linkColors } from '../src/projects/poel/filaments';
import { decodeLegacy } from '../src/projects/poel/legacy';
import { decode, encode } from '../src/projects/poel/links';
import { defaults, filamentIds, gallery, inks, minDesignScale } from '../src/projects/poel/model';

test('published codes keep their meaning as the menus and renderer evolve', () => {
  expect(encode(defaults('Solid'))).toBe('#2AAAABQ');
  const panda = decode('#2DQMAAAAqXAEoHi4iLA')!;
  expect(panda).toMatchObject({
    animal: 'panda',
    pattern: 'Daisies',
    seed: 42,
    scale: 92,
    layout: 1,
    variation: 40,
  });
  expect(filamentIds(panda)).toEqual(['000000m', '61C680', 'FFFFFFm', 'F7D959']);
  const stripes = decode('#2AQT_____tGRkALQZEA0')!;
  expect(stripes).toMatchObject({
    animal: 'cat',
    pattern: 'Stripes',
    seed: 0xffffffff,
    scale: 180,
    layout: 100,
    bend: 100,
    breakup: 0,
    angle: 180,
  });
  expect(filamentIds(stripes)).toEqual(['482960', 'FEC600', 'C12E1F']);
  const legacy = decodeLegacy(
    '#v=1&animal=panda&pattern=daisies&colors=000000,61C680,FFFFFF,F7D959&matte=000000,FFFFFF&seed=42&scale=92&keychain=0&size=60&print=1',
  )!;
  expect(legacy).toMatchObject({ keychain: true, position: 0, width: 60 });
  expect(encode(legacy)).toBe('#2DQMAAAAqXAEoHi4iLA');
});

test('catalog codes are distinct and fit in a byte with room for the RGB marker', () => {
  const catalog = [...basic.keys(), ...matte.keys()];
  expect(linkColors.length).toBeLessThanOrEqual(255);
  expect(new Set(linkColors)).toEqual(new Set(catalog));
  for (const id of catalog) {
    const p = { ...defaults('Solid'), ...inks([id, id], 'Solid') };
    const hash = encode(p);
    expect(hash).toHaveLength(8);
    expect(decode(hash)).toEqual(p);
  }
});

test('even four custom inks with leading zeroes fit in 35 characters after the hash', () => {
  const p = { ...defaults('Daisies'), seed: 0, colors: ['010203', '002244', 'FF0099', '00DEAD'] };
  const link = encode(p);
  expect(link).toHaveLength(36);
  expect(decode(link)).toEqual(p);
  for (let n = 0; n < link.length; n++) {
    expect(decode(link.slice(0, n))).toBeNull();
  }
});

test('gallery links stay short and canonical', () => {
  for (let i = 0; i < 100; i++) {
    for (const item of gallery(i)) {
      expect(item.scale).toBeGreaterThanOrEqual(minDesignScale(item.pattern));
      const hash = encode(item);
      expect(hash).toMatch(/^#2[\w-]{6,19}$/u);
      expect(encode(decode(hash)!)).toBe(hash);
    }
  }
});

test('reject unknown versions, noncanonical base64, extra bytes and invalid values', () => {
  for (const hash of [
    '#3AAAABQ',
    '#2AAAABR',
    '#2AAAABQ==',
    '#2AAAABQAA',
    '#2AAAABQ!',
    '#2AAAAAAAAA',
    '#2' + 'A'.repeat(35),
  ]) {
    expect(decode(hash)).toBeNull();
  }
  for (const [index, value] of [
    [0, 255],
    [1, 255],
    [6, 49],
    [6, 181],
    [7, 0],
    [7, 101],
    [8, 101],
    [9, 254],
    [12, 255],
  ]) {
    const bytes = Buffer.from('DQMAAAAqXAEoHi4iLA', 'base64url');
    bytes[index] = value;
    expect(decode('#2' + bytes.toString('base64url'))).toBeNull();
  }
});

test('v1 links keep the original animal fallback and bounded print settings', () => {
  expect(decodeLegacy('#v=1&pattern=solid')?.animal).toBe('frog');
  expect(decodeLegacy('#v=1&pattern=solid&animal=constructor')?.animal).toBe('frog');
  expect(decodeLegacy('#v=1&pattern=solid')).toMatchObject({
    thickness: 1.4,
    layerHeight: 0.2,
    layers: 3,
  });
  expect(decodeLegacy('#v=1&pattern=solid&thickness=2.4&layer=0.16&layers=1')).toMatchObject({
    thickness: 2.4,
    layerHeight: 0.16,
    layers: 1,
  });
  expect(decodeLegacy('#v=1&pattern=solid&thickness=NaN&layer=-1&layers=25')).toMatchObject({
    thickness: 1.4,
    layerHeight: 0.2,
    layers: 3,
  });
});
