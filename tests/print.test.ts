import { areaPathsD } from 'clipper2-ts';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';

import type { Part } from '../src/printing/mesh';
import { threeMF } from '../src/printing/three-mf';
import { animals } from '../src/projects/poel/geometry/animals';
import { design } from '../src/projects/poel/geometry/design';
import { encode, decode } from '../src/projects/poel/links';
import { defaults, patterns } from '../src/projects/poel/model';
import { printModel } from '../src/projects/poel/print';

function volume({ vertices, triangles }: Part) {
  const edges = new Set<number>();
  let total = 0;
  for (const [a, b, c] of triangles) {
    for (const [i, j] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = i * vertices.length + j;
      if (edges.has(key)) {
        throw new Error('Duplicate edge');
      }
      edges.add(key);
    }
    const [x, y, z] = vertices[a],
      [u, v, w] = vertices[b],
      [s, t, r] = vertices[c];
    total += x * (v * r - w * t) + y * (w * s - u * r) + z * (u * t - v * s);
  }
  for (const key of edges) {
    if (!edges.has((key % vertices.length) * vertices.length + Math.floor(key / vertices.length))) {
      throw new Error('Open edge');
    }
  }
  return total / 6;
}

test('all animals produce closed printable parts for every pattern', { timeout: 60000 }, () => {
  for (const animal of animals) {
    for (const pattern of patterns) {
      const p = { ...defaults(pattern), animal, keychain: true, seed: 42 };
      const drawing = design(p);
      const parts = printModel(p, drawing);
      const label = animal + ' ' + pattern;
      expect(parts, label).toHaveLength(1 + p.colors.length);
      const total = parts.reduce((sum, part) => sum + volume(part), 0);
      const expected = areaPathsD(drawing.boundary) * (p.width / 200) ** 2 * p.thickness;
      expect(total / expected, label).toBeCloseTo(1, 4);
    }
  }
});

test('watertight volumes match the design, including the eyelet', { timeout: 30000 }, () => {
  for (const pattern of patterns) {
    for (const width of [10, 60, 2000]) {
      const p = { ...defaults(pattern), width, keychain: true, position: 47, seed: 42 };
      const drawing = design(p);
      const parts = printModel(p, drawing);
      const total = parts.reduce((sum, part) => sum + volume(part), 0);
      const expected = areaPathsD(drawing.boundary) * (width / 200) ** 2 * p.thickness;
      expect(total / expected, pattern + width).toBeCloseTo(1, 4);
    }
  }
});

test(
  'stripe intersections stay closed at different scales and wave shapes',
  { timeout: 30000 },
  () => {
    for (const i of [0, 1, 4, 17, 26, 42, 63, 79, 87, 107, 159, 190]) {
      const p = {
        ...defaults('Stripes'),
        width: [10, 23, 60, 150, 2000][i % 5],
        keychain: Boolean(i % 2),
        position: (i * 13) % 360,
        angle: i % 180,
        breakup: (i * 11) % 101,
        seed: i,
        scale: 50 + (i % 131),
      };
      for (const part of printModel(p)) {
        expect(volume(part)).toBeGreaterThan(0);
      }
    }
  },
);

test('default 3MF has four backing layers and three color layers at 0.2 mm', () => {
  const p = defaults('Hearts');
  expect(p).toMatchObject({ thickness: 1.4, layers: 3, layerHeight: 0.2 });
  const [back, ...face] = printModel(p);
  expect(new Set(back.vertices.map((v) => v[2]))).toEqual(new Set([0, 0.8]));
  for (const part of face) {
    expect(new Set(part.vertices.map((v) => v[2]))).toEqual(new Set([0.8, 1.4]));
  }
});

test('one to three flat color layers share a face with the backing', () => {
  for (const layers of [1, 2, 3]) {
    const p = { ...defaults('Hearts'), thickness: 2.4, layerHeight: 0.16, layers };
    expect(decode(encode(p))).toEqual(defaults('Hearts'));
    const [back, ...face] = printModel(p);
    const height = [0, 2.24, 2.08, 1.92][layers];
    expect(back.color).toBe(p.colors[0]);
    expect(new Set(back.vertices.map((v) => v[2]))).toEqual(new Set([0, height]));
    expect(face.map((part) => part.color)).toEqual(p.colors);
    for (const part of face) {
      expect(new Set(part.vertices.map((v) => v[2]))).toEqual(new Set([height, p.thickness]));
    }
  }
});

test('3MF keeps all parts on one build item and uses one filament per distinct color', () => {
  const p = defaults('Daisies');
  p.colors[3] = p.colors[1];
  const archive = unzipSync(threeMF(printModel(p)));
  expect(strFromU8(archive['_rels/.rels'])).toContain('Target="/3D/3dmodel.model"');
  const model = strFromU8(archive['3D/3dmodel.model']);
  expect(model).toContain('unit="millimeter"');
  expect(model.match(/<item /gu)).toHaveLength(1);
  expect(model.match(/<component /gu)).toHaveLength(5);
  expect(model.match(/<base /gu)).toHaveLength(3);
  expect(model).not.toMatch(/NaN|Infinity|undefined/u);
  const settings = strFromU8(archive['Metadata/model_settings.config']);
  const slots = [...settings.matchAll(/key="extruder" value="(\d+)"/gu)].map((m) => Number(m[1]));
  expect(slots).toEqual([1, 1, 3, 2, 3]);
});

const stock = ['F4EE2A', '000000', 'EC008C', '00B1B7'];
test.each([
  { pattern: 'Solid', colors: ['000000', 'F4EE2A'] },
  { pattern: 'Hearts', colors: ['000000', 'F4EE2A', 'EC008C'] },
  { pattern: 'Hearts', colors: ['000000', 'EC008C', 'F4EE2A'] },
  { pattern: 'Daisies', colors: ['000000', '00B1B7', 'F4EE2A', 'EC008C'] },
] as const)('3MF and Orca agree on each $pattern part color for $colors', ({ pattern, colors }) => {
  const parts = printModel({ ...defaults(pattern), colors: [...colors] });
  const archive = unzipSync(threeMF(parts, { stock }));
  const palette = ['#000000', '#00B1B7', '#EC008C', '#F4EE2A'];
  expect(JSON.parse(strFromU8(archive['Metadata/project_settings.config']))).toEqual({
    filament_colour: palette,
  });
  const xml = strFromU8(archive['3D/3dmodel.model']);
  const materials = xml.match(/<metadata name="orca_published_material_keys">([^<]+)</u)![1];
  expect(JSON.parse(materials)).toEqual(
    palette.map((color, slot) => ({ slot, publish_color: true, color })),
  );
  const bases = [...xml.matchAll(/displaycolor="([^"]+)"/gu)].map((m) => m[1]);
  const settings = strFromU8(archive['Metadata/model_settings.config']);
  const expected = parts.map((part) => '#' + part.color);
  expect([...xml.matchAll(/pindex="(\d+)"/gu)].map((m) => bases[Number(m[1])])).toEqual(expected);
  expect(
    [...settings.matchAll(/key="extruder" value="(\d+)"/gu)].map((m) => palette[Number(m[1]) - 1]),
  ).toEqual(expected);
});

test('a custom color outside the stock keeps the actual design palette', () => {
  const parts = printModel({ ...defaults('Solid'), colors: ['000000', 'ABCDEF'] });
  const archive = unzipSync(threeMF(parts, { stock }));
  expect(JSON.parse(strFromU8(archive['Metadata/project_settings.config']))).toEqual({
    filament_colour: ['#000000', '#ABCDEF'],
  });
});

const qualitySettings = { wall_generator: 'arachne', seam_slope_type: 'all', seam_gap: '0%' };
test.each([
  { arcFitting: true, expected: { ...qualitySettings, enable_arc_fitting: 'enabled' } },
  { arcFitting: false, expected: qualitySettings },
])(
  'Orca GUI and CLI share the same process settings with arc fitting $arcFitting',
  ({ arcFitting, expected }) => {
    const parts = printModel(defaults('Solid'));
    const archive = unzipSync(threeMF(parts, { orcaQuality: true, arcFitting }));
    const plain = unzipSync(threeMF(parts));
    const project = 'Metadata/project_settings.config';
    const config = 'Metadata/model_settings.config';
    const model = '3D/3dmodel.model';
    expect(JSON.parse(strFromU8(archive[project]))).toEqual({
      ...expected,
      filament_colour: ['#000000', '#FFFFFF'],
    });
    expect(strFromU8(archive['[Content_Types].xml'])).toContain('PartName="/' + project + '"');
    const xml = strFromU8(archive[model]);
    expect(xml).toContain('<metadata name="orca_published">1</metadata>');
    const keys = xml.match(/<metadata name="orca_published_keys">([^<]+)<\/metadata>/u)![1];
    expect(JSON.parse(keys)).toEqual(Object.keys(expected));
    const ini = xml.match(/<metadata name="orca_published_config">([^<]+)<\/metadata>/u)![1];
    expect(
      Object.fromEntries(
        ini
          .trim()
          .split('\n')
          .map((line) => line.split(' = ')),
      ),
    ).toEqual(expected);
    // A duplicate object override would silently mask changes made in Global.
    expect(strFromU8(archive[config])).not.toMatch(
      /wall_generator|seam_slope_type|seam_gap|enable_arc_fitting/u,
    );
    const overrides = strFromU8(archive[config]).match(/<part [^>]+>[^]*?<\/part>/gu)!;
    const walls = overrides.filter((part) => part.includes('wall_line_width'));
    expect(walls).toHaveLength(1);
    expect(walls[0]).toContain('value="Outline #000000"');
    expect(walls[0]).toContain('key="wall_loops" value="2"');
    expect(walls[0]).toContain('key="outer_wall_line_width" value="0.4"');
    expect(walls[0]).toContain('key="inner_wall_line_width" value="0.4"');
    expect(strFromU8(plain[config])).not.toMatch(/wall_line_width|wall_loops/u);
    const original = strFromU8(plain[model]);
    expect(xml.slice(xml.indexOf('<resources>'))).toBe(
      original.slice(original.indexOf('<resources>')),
    );
  },
);

test.each([
  [2, 1],
  [3, 2],
  [6, 3],
])('a %i-line rim gets %i wall loops per side', (outlineLines, loops) => {
  const parts = printModel({ ...defaults('Solid'), outlineLines });
  const archive = unzipSync(threeMF(parts, { orcaQuality: true }));
  const settings = strFromU8(archive['Metadata/model_settings.config']);
  expect(settings.match(/key="wall_loops" value="\d+"/gu)).toEqual([
    `key="wall_loops" value="${loops}"`,
  ]);
});

test('turning off Orca settings also omits a previously selected arc option', () => {
  const parts = printModel(defaults('Solid'));
  const plain = unzipSync(threeMF(parts, { orcaQuality: false, arcFitting: true }));
  expect(JSON.parse(strFromU8(plain['Metadata/project_settings.config']))).toEqual({
    filament_colour: ['#000000', '#FFFFFF'],
  });
  expect(strFromU8(plain['3D/3dmodel.model'])).not.toMatch(
    /wall_generator|enable_arc_fitting|seam_gap|seam_slope_type/u,
  );
});
