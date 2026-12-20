import { areaPathsD } from 'clipper2-ts';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';

import type { Part } from '../src/printing/mesh';
import { threeMF } from '../src/printing/three-mf';
import { animals } from '../src/projects/poel/geometry/animals';
import { design } from '../src/projects/poel/geometry/design';
import { defaults, patterns, decode, encode } from '../src/projects/poel/model';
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

test('one to three flat color layers share a face with the backing', () => {
  for (const layers of [1, 2, 3]) {
    const p = { ...defaults('Hearts'), thickness: 2.4, layerHeight: 0.16, layers };
    expect(decode(encode(p))).toEqual(p);
    const [back, ...face] = printModel(p);
    const height = [0, 2.24, 2.08, 1.92][layers];
    expect(back.color).toBe(p.colors[0]);
    expect(new Set(back.vertices.map((v) => v[2]))).toEqual(new Set([0, height]));
    expect(face.map((part) => part.color)).toEqual(p.colors);
    for (const part of face) {
      expect(new Set(part.vertices.map((v) => v[2]))).toEqual(new Set([height, p.thickness]));
    }
  }
  expect(decode('#v=1&pattern=solid')).toMatchObject({ thickness: 3, layerHeight: 0.2, layers: 2 });
  expect(encode(defaults('Solid'))).toContain('layers=2');
  expect(decode('#v=1&pattern=solid&thickness=NaN&layer=-1&layers=25')).toMatchObject({
    thickness: 3,
    layerHeight: 0.2,
    layers: 3,
  });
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
  expect(slots).toEqual([1, 1, 2, 3, 2]);
});

test('Orca quality overrides apply to the assembly and leave the model and slots intact', () => {
  const parts = printModel(defaults('Solid'));
  const plain = unzipSync(threeMF(parts, { orcaQuality: false }));
  const orca = unzipSync(threeMF(parts, { orcaQuality: true }));
  const config = 'Metadata/model_settings.config';
  const [object, ...partsConfig] = strFromU8(orca[config]).split('<part ');
  expect(object).toContain('<metadata key="wall_generator" value="arachne"/>');
  expect(object).toContain('<metadata key="seam_slope_type" value="external"/>');
  expect(object).toContain('<metadata key="seam_gap" value="0"/>');
  expect(strFromU8(plain[config])).not.toMatch(/wall_generator|seam_slope_type|seam_gap/u);
  expect(partsConfig).toEqual(strFromU8(plain[config]).split('<part ').slice(1));
  expect(strFromU8(orca['3D/3dmodel.model'])).toBe(strFromU8(plain['3D/3dmodel.model']));
  expect(orca['Metadata/project_settings.config']).toBeUndefined();
});

test('arc fitting is the only project setting and can be omitted without disabling scarf seams', () => {
  const parts = printModel(defaults('Solid'));
  const archive = (orcaQuality: boolean, arcFitting: boolean) =>
    unzipSync(threeMF(parts, { orcaQuality, arcFitting }));
  const project = 'Metadata/project_settings.config';
  const config = 'Metadata/model_settings.config';
  const enabled = archive(true, true);
  const disabled = archive(true, false);
  const plain = archive(false, true);
  expect(JSON.parse(strFromU8(enabled[project]))).toEqual({ enable_arc_fitting: '1' });
  expect(strFromU8(enabled['[Content_Types].xml'])).toContain('PartName="/' + project + '"');
  expect(strFromU8(enabled['3D/3dmodel.model'])).toContain('enable_arc_fitting = enabled');
  expect(strFromU8(enabled[config])).toBe(strFromU8(disabled[config]));
  expect(strFromU8(enabled[config])).not.toContain('enable_arc_fitting');
  for (const other of [disabled, plain]) {
    expect(other[project]).toBeUndefined();
    expect(strFromU8(other['3D/3dmodel.model'])).not.toContain('orca_published');
  }
});
