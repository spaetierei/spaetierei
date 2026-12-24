import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';

import { defaults } from '../src/projects/poel/model';
import { arrange, exportPlate, prepare } from '../src/projects/poel/plates';

const panda = { ...defaults('Hearts'), animal: 'panda' as const, seed: 42 };
const yellow = prepare({ ...panda, colors: ['000000', 'F4EE2A', 'EC008C'] });
const pink = prepare({ ...panda, colors: ['000000', 'EC008C', 'F4EE2A'], keychain: true });

test('one project keeps swapped colors, copies, transforms and individual print settings', () => {
  const plates = arrange([yellow, pink, yellow]);
  expect(plates).toHaveLength(1);
  const bytes = exportPlate(plates[0], { orcaQuality: true, arcFitting: true });
  const files = unzipSync(bytes);
  const xml = strFromU8(files['3D/3dmodel.model']);
  const settings = strFromU8(files['Metadata/model_settings.config']);
  const palette = ['#000000', '#EC008C', '#F4EE2A'];
  expect(JSON.parse(strFromU8(files['Metadata/project_settings.config']))).toMatchObject({
    filament_colour: palette,
  });
  const ids = [...xml.matchAll(/<object id="(\d+)"/gu)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(15);
  expect(ids).toHaveLength(15);
  const items = [...xml.matchAll(/<item objectid="(\d+)" transform="([^"]+)"/gu)];
  expect(items).toHaveLength(3);
  const objects = [...settings.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/gu)];
  expect(objects.map((m) => m[1])).toEqual(items.map((m) => m[1]));
  for (const [i, { piece, position }] of plates[0].items.entries()) {
    expect(items[i][2].split(' ').slice(-3).map(Number)).toEqual([position.x, position.y, 0]);
    const colors = [...objects[i][2].matchAll(/key="extruder" value="(\d+)"/gu)].map(
      (m) => palette[Number(m[1]) - 1],
    );
    expect(colors).toEqual(['#000000', ...piece.p.colors.map((c) => '#' + c)]);
    expect(objects[i][2]).toContain('key="wall_loops" value="2"');
  }
});

test('four RGB colors can share one bed, a fifth gets its own project', () => {
  const blue = prepare({ ...defaults('Solid'), colors: ['000000', '00B1B7'] });
  const white = prepare({ ...defaults('Solid'), colors: ['000000', 'FFFFFF'] });
  const plates = arrange([yellow, blue, white, pink]);
  expect(plates.map((p) => p.colors)).toEqual([
    ['000000', '00B1B7', 'EC008C', 'F4EE2A'],
    ['000000', 'FFFFFF'],
  ]);
  expect(plates.map((p) => p.items.length)).toEqual([3, 1]);
});

test('a full bed spills onto another without clipping or overlapping keychains', () => {
  const wide = prepare({ ...panda, width: 63, position: 90, keychain: true });
  const pieces = Array.from({ length: 36 }, (_, i) => [pink, yellow, wide][i % 3]);
  const plates = arrange(pieces);
  expect(plates.length).toBeGreaterThan(1);
  expect(plates.flatMap((p) => p.items)).toHaveLength(pieces.length);
  for (const plate of plates) {
    const boxes = plate.items.map(({ piece, position }) => {
      const x = position.x - piece.dx,
        y = position.y - piece.dy;
      return { x, y, right: x + piece.width, top: y + piece.height };
    });
    for (const [i, a] of boxes.entries()) {
      expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(7.999);
      expect(a.right).toBeLessThanOrEqual(248.001);
      expect(a.top).toBeLessThanOrEqual(224.001);
      for (const b of boxes.slice(i + 1)) {
        expect(Math.max(a.x - b.right, b.x - a.right, a.y - b.top, b.y - a.top)).toBeGreaterThan(
          3.999,
        );
      }
    }
  }
  expect(() => prepare({ ...panda, width: 300 })).toThrow('too large');
  expect(arrange([])).toEqual([]);
});
