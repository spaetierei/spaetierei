import { expect, test } from 'vitest';

import { Edits, restore, snapshot } from '../src/projects/poel/edits';
import { defaults, filamentIds } from '../src/projects/poel/model';

test('undo retains 20 edits, remembers the original and truncates redo on a branch', () => {
  const p = defaults('Dots');
  const ids = filamentIds(p);
  const initial = snapshot(p, ids);
  const history = new Edits(initial);
  for (let scale = 101; scale <= 125; scale++) {
    p.scale = scale;
    history.record(snapshot(p, ids));
  }
  expect(history.original.design.scale).toBe(100);
  expect(history.step(-20).design.scale).toBe(105);
  expect(history.canUndo).toBe(false);
  const entry = history.step(1);
  history.record(entry);
  expect(history.canRedo).toBe(true);
  history.record(initial);
  expect(history.canRedo).toBe(false);
  expect(history.step(-1)).toEqual(entry);
});

test('applying an old design preserves the current print settings', () => {
  const print = {
    width: 80,
    thickness: 4,
    layerHeight: 0.16,
    layers: 3,
    outlineLines: 4,
    keychain: true,
    position: 240,
  };
  const old = defaults('Daisies');
  expect(restore({ ...defaults('Solid'), ...print }, old)).toEqual({ ...old, ...print });
});
