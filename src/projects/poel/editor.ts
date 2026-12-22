import {
  control,
  get,
  patternButtons,
  startAnimals,
  showAnimal,
  updateSliders,
  updatePattern,
} from './controls';
import { clearTiles, populate } from './gallery';
import { decoration, design } from './geometry/design';
import { beginEdits, remember, startHistory } from './history';
import { decode, encode } from './links';
import {
  type Poel,
  inks,
  outlineMm,
  defaults,
  designDefaults,
  minDesignScale,
  isField,
  patterns,
  randomPattern,
  colorCount,
} from './model';
import {
  stockPalette,
  rollPalette,
  unlock,
  choices,
  startPalettes,
  showPalette,
  restorePalette,
} from './palette-controls';
import { startInputs, updatePrint, cancelPrint } from './print-controls';
import { startSharing } from './share';
import { svg } from './svg';

const grid = get('grid');
const regenerate = control('regenerate', HTMLButtonElement);
let current = defaults('Solid');
let palette: string[] = [];
let scroll = 0;
let selected: HTMLAnchorElement | undefined;
let printing = false;

function generateGallery() {
  selected = undefined;
  populate(grid, choices, (tile) => {
    scroll = window.scrollY;
    selected = tile;
    history.pushState('gallery', '', tile.href);
    route();
  });
}

regenerate.addEventListener('click', generateGallery);
function roll(patternOnly: boolean) {
  Object.assign(current, randomPattern(Math.random, [current]));
  applyPalette(patternOnly ? palette : rollPalette(colorCount(current.pattern)), 'pattern');
}
get('randomize').addEventListener('click', () => {
  roll(false);
});
get('shuffle-pattern').addEventListener('click', () => {
  roll(true);
});
get('shuffle-palette').addEventListener('click', () => {
  applyPalette(rollPalette(current.colors.length));
});
startAnimals((animal) => {
  current.animal = animal;
  showAnimal(current, 'picker');
  refresh();
});

const preview = get('preview');
let surface: ReturnType<typeof decoration>;
let model: ReturnType<typeof design>;
let drafting = false;
let pressed: EventTarget | null = null;

// Touch sliders can lose :active while the thumb is still moving.
get('editor').addEventListener('pointerdown', (event) => {
  pressed = event.target;
});

// Only drag previews use a coarser contour grid. Never give one to the exporter.
let settle: ReturnType<typeof setTimeout>;
function slide(slider: HTMLInputElement) {
  if (slider.id === 'width' && current.width >= 100) {
    refresh('draft');
    settle = setTimeout(finishDrag, 250);
    return;
  }
  const draft =
    current.width > 40 &&
    (current.pattern === 'Stripes' || isField(current.pattern)) &&
    slider === pressed;
  refresh(draft ? 'draft' : 'pattern');
}

function finishDrag() {
  const slider = pressed instanceof HTMLInputElement && pressed.type === 'range';
  pressed = null;
  if (drafting) {
    refresh();
  } else if (slider) {
    remember(current, palette);
  }
}
get('editor').addEventListener('change', finishDrag);
window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);
window.addEventListener('blur', finishDrag);

function refresh(request: 'pattern' | 'draft' | 'eyelet' | 'color' | 'settings' = 'pattern') {
  clearTimeout(settle);
  const change = drafting && request !== 'draft' ? 'pattern' : request;
  drafting = change === 'draft';
  const view = printing ? current : { ...current, ...designDefaults };
  if (change === 'pattern' || drafting) {
    surface = decoration(view, drafting);
  }
  if (change === 'color') {
    preview.querySelectorAll('path').forEach((path, i) => {
      path.setAttribute('fill', '#' + current.colors[i]);
    });
  } else if (change !== 'settings') {
    model = design(view, surface);
    preview.innerHTML = svg(view, model);
    get('no-room').hidden = current.pattern === 'Solid' || model.regions[2].length > 0;
  }
  const line = outlineMm(view);
  if (printing && current.outline !== null) {
    current.outline = line;
  }
  get('dimensions').hidden = !printing;
  get('print-contrast').hidden = get('contrast').hidden;
  get('print-contrast').textContent = get('contrast').textContent;
  get('print-controls').hidden = !printing;
  get('print-actions').hidden = !printing;
  get('design-toolbar').hidden = printing;
  get('design-controls').hidden = printing;
  get('print-mode').setAttribute('aria-pressed', String(printing));
  get('design-mode').setAttribute('aria-pressed', String(!printing));
  get('manual').hidden = true;
  get('copy').textContent = 'Copy design link';
  if (!drafting && !(pressed instanceof HTMLInputElement && pressed.type === 'range')) {
    remember(current, palette);
  }
  updateSliders(view, line);
  if (printing) {
    updatePrint(current, drafting ? undefined : model);
  } else {
    cancelPrint();
  }
}

patternButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const chosen = patterns.find((name) => name === button.dataset.pattern);
    if (!chosen || chosen === current.pattern) {
      return;
    }
    current.pattern = chosen;
    current.scale = Math.max(current.scale, minDesignScale(chosen));
    applyPalette(palette, 'pattern');
  });
});
function applyPalette(ids: string[], change: 'color' | 'pattern' = 'color') {
  palette = ids;
  Object.assign(current, inks(ids, current.pattern));
  updatePattern(current);
  showPalette(palette, current.colors.length);
  refresh(change);
}
function stockChanged() {
  clearTiles(grid);
  selected = undefined;
  if (get('gallery').hidden === true) {
    applyPalette(stockPalette(current));
  } else {
    generateGallery();
  }
}
get('design-mode').addEventListener('click', () => {
  printing = false;
  refresh();
});
get('print-mode').addEventListener('click', () => {
  printing = true;
  refresh();
});
get('poel-home').addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  // Keep the gallery batch and let browser Back reopen the edited design.
  selected = undefined;
  scroll = 0;
  if (location.hash) {
    history.pushState(null, '', location.pathname + location.search);
  }
  route();
});
get('back').addEventListener('click', () => {
  if (history.state === 'gallery' || history.state === 'library') {
    history.back();
    return;
  }
  history.replaceState(null, '', location.pathname + location.search);
  route();
});

function route() {
  clearTimeout(settle);
  pressed = null;
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((dialog) => {
    dialog.close();
  });
  void openEntry();
}

async function openEntry() {
  const hash = location.hash;
  const legacy = hash.includes('=') ? (await import('./legacy')).legacyEntry(hash) : null;
  if (hash !== location.hash) {
    return;
  }
  const config = legacy?.current ?? decode(hash);
  get('broken-link').hidden = !hash || Boolean(config);
  get('prompt').hidden = Boolean(config);
  get('link-tip').hidden = true;
  get('gallery').hidden = Boolean(config);
  get('editor').hidden = !config;
  if (config) {
    current = config;
    printing = legacy?.printing ?? false;
    const origin: unknown = history.state;
    get('link-tip').hidden = origin === 'gallery' || origin === 'library';
    showAnimal(current, origin === 'gallery' || origin === 'library' ? origin : 'link');
    const ids = restorePalette(current);
    unlock();
    beginEdits(current, ids);
    applyPalette(ids, 'pattern');
    window.scrollTo(0, 0);
    if (origin === 'gallery' || origin === 'library') {
      get('back').focus({ preventScroll: true });
    }
  } else {
    drafting = false;
    cancelPrint();
    if (!grid.hasChildNodes()) {
      generateGallery();
    }
    selected?.focus({ preventScroll: true });
    window.scrollTo(0, scroll);
  }
}
function revisit(p: Poel) {
  if (get('gallery').hidden !== true) {
    scroll = window.scrollY;
    history.pushState('library', '', encode(p));
    route();
    return;
  }
  // In the editor, opening a favorite is a reversible design change.
  current = p;
  showAnimal(current, 'library');
  get('picker').hidden = true;
  applyPalette(restorePalette(current), 'pattern');
}

history.scrollRestoration = 'manual';
export function startEditor() {
  startSharing(() => current);
  startInputs(() => current, refresh, slide);
  startHistory(
    () => current,
    revisit,
    (designState, ids) => {
      current = designState;
      showAnimal(current);
      get('picker').hidden = true;
      applyPalette(ids, 'pattern');
    },
  );
  startPalettes(applyPalette, stockChanged);
  window.addEventListener('popstate', route);
  route();
}
