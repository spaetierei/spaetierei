import { control, get } from './controls';
import { Edits, snapshot, restore, type Snapshot } from './edits';
import { rememberDesign, startLibrary } from './library';
import type { Poel } from './model';

const undo = control('undo', HTMLButtonElement);
const redo = control('redo', HTMLButtonElement);
const reset = control('reset', HTMLButtonElement);
let edits: Edits;
export function beginEdits(p: Poel, ids: string[]) {
  edits = new Edits(snapshot(p, ids));
}
export function remember(p: Poel, ids: string[]) {
  const next = snapshot(p, ids);
  edits.record(next);
  undo.disabled = !edits.canUndo;
  redo.disabled = !edits.canRedo;
  reset.disabled = next.hash === edits.original.hash;
  rememberDesign(next.hash);
  if (next.hash !== location.hash) {
    history.replaceState(history.state, '', next.hash);
  }
}
export function startHistory(
  current: () => Poel,
  open: (p: Poel) => void,
  apply: (p: Poel, ids: string[]) => void,
) {
  startLibrary(current, open);
  function load(entry: Snapshot) {
    apply(restore(current(), entry.design), entry.palette);
  }
  undo.addEventListener('click', () => {
    load(edits.step(-1));
  });
  redo.addEventListener('click', () => {
    load(edits.step(1));
  });
  reset.addEventListener('click', () => {
    load(edits.original);
  });
  document.addEventListener('keydown', (event) => {
    if (
      get('design-controls').hidden === true ||
      get('editor').hidden === true ||
      document.querySelector('dialog[open]') ||
      !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== 'z' ||
      (event.target instanceof HTMLInputElement && event.target.type !== 'range')
    ) {
      return;
    }
    event.preventDefault();
    (event.shiftKey ? redo : undo).click();
  });
}
