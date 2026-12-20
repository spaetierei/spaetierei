import {
  control,
  get,
  input,
  sliders,
  layers,
  numeric,
  widthMarks,
  widthSlider,
  patternButtons,
  updateSliders,
  updatePattern,
} from './controls';
import { populate } from './gallery';
import { animals } from './geometry/animals';
import { decoration, design } from './geometry/design';
import { inks, outlineMm, decode, defaults, encode, isField, patterns } from './model';
import {
  stockPalette,
  choices,
  startPalettes,
  showPalette,
  restorePalette,
} from './palette-controls';
import { updatePrint, cancelPrint } from './print-controls';
import { svg } from './svg';
import { widths } from './widths';

const animal = control('animal', HTMLSelectElement);
const grid = get('grid');
const regenerate = control('regenerate', HTMLButtonElement);
let current = defaults('Solid');
let palette: string[] = [];
let scroll = 0;
let selected: HTMLAnchorElement | undefined;
let copied: ReturnType<typeof setTimeout>;
let printing = false;
widthSlider.addEventListener('input', () => {
  current.width = widths[widthSlider.valueAsNumber];
  slide(widthSlider);
});
widthMarks.forEach((mark) => {
  mark.addEventListener('click', () => {
    current.width = Number(mark.dataset.width);
    refresh();
  });
});

get('about').addEventListener('click', () => {
  control('about-dialog', HTMLDialogElement).showModal();
});

function generateGallery() {
  selected = undefined;
  populate(grid, choices, (tile) => {
    scroll = window.scrollY;
    selected = tile;
    history.pushState({ fromGallery: true }, '', tile.href);
    route();
  });
}

regenerate.addEventListener('click', generateGallery);
function showAnimal() {
  animal.value = current.animal;
  for (const story of document.querySelectorAll<HTMLElement>('[data-story]')) {
    story.setAttribute('aria-hidden', String(story.dataset.story !== current.animal));
  }
}
function chooseAnimal(index: number) {
  current.animal = animals[(index + animals.length) % animals.length];
  showAnimal();
  refresh();
}
animal.addEventListener('change', () => {
  chooseAnimal(animal.selectedIndex);
});
get('previous').addEventListener('click', () => {
  chooseAnimal(animal.selectedIndex - 1);
});
get('next').addEventListener('click', () => {
  chooseAnimal(animal.selectedIndex + 1);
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
function slide(slider: HTMLInputElement) {
  const draft =
    current.width > 40 &&
    (current.pattern === 'Stripes' || isField(current.pattern)) &&
    slider === pressed;
  refresh(draft ? 'draft' : 'pattern');
}

function finishDrag() {
  pressed = null;
  if (drafting) {
    refresh();
  }
}
get('editor').addEventListener('change', finishDrag);
window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);
window.addEventListener('blur', finishDrag);

function refresh(request: 'pattern' | 'draft' | 'eyelet' | 'color' | 'settings' = 'pattern') {
  const change = drafting && request !== 'draft' ? 'pattern' : request;
  drafting = change === 'draft';
  if (change === 'pattern' || drafting) {
    surface = decoration(current, drafting);
  }
  if (change === 'color') {
    preview.querySelectorAll('path').forEach((path, i) => {
      path.setAttribute('fill', '#' + current.colors[i]);
    });
  } else if (change !== 'settings') {
    model = design(current, surface);
    preview.innerHTML = svg(current, model);
    get('no-room').hidden = current.pattern === 'Solid' || model.regions[2].length > 0;
  }
  const line = outlineMm(current);
  if (current.outline !== null) {
    current.outline = line;
  }
  get('dimensions').hidden = !printing;
  get('print-controls').hidden = !printing;
  get('design-controls').hidden = printing;
  get('print-mode').setAttribute('aria-pressed', String(printing));
  get('design-mode').setAttribute('aria-pressed', String(!printing));
  get('manual').hidden = true;
  get('copy').textContent = 'Copy link';
  if (!drafting) {
    history.replaceState(history.state, '', encode(current) + (printing ? '&print=1' : ''));
  }
  updateSliders(current, line);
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
  grid.replaceChildren();
  selected = undefined;
  if (get('gallery').hidden === true) {
    applyPalette(stockPalette(current));
  } else {
    generateGallery();
  }
}
sliders.forEach((key) => {
  const slider = input(key);
  slider.addEventListener('input', () => {
    current[key] = slider.valueAsNumber;
    if (key === 'position') {
      refresh('eyelet');
    } else {
      slide(slider);
    }
  });
});
input('outline').addEventListener('input', () => {
  current.outline = input('outline').valueAsNumber;
  slide(input('outline'));
});
get('auto').addEventListener('click', () => {
  current.outline = null;
  refresh();
});
numeric.forEach((key) => {
  const field = input(key);
  field.addEventListener('input', () => {
    if (field.validity.valid) {
      current[key] = field.valueAsNumber;
    }
    refresh(key === 'width' && field.validity.valid ? 'pattern' : 'settings');
  });
  field.addEventListener('blur', () => {
    if (!field.validity.valid) {
      field.value = String(current[key]);
      refresh('settings');
    }
  });
});
layers.addEventListener('change', () => {
  current.layers = Number(layers.value);
  refresh('settings');
});
get('design-mode').addEventListener('click', () => {
  printing = false;
  refresh('settings');
});
get('print-mode').addEventListener('click', () => {
  printing = true;
  refresh('settings');
});
input('keychain').addEventListener('change', () => {
  current.keychain = input('keychain').checked;
  refresh('eyelet');
});
get('copy').addEventListener('click', () => {
  void copyLink();
});
async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    get('copy').textContent = 'Link copied!';
    clearTimeout(copied);
    copied = setTimeout(() => {
      get('copy').textContent = 'Copy link';
    }, 1800);
  } catch {
    const field = input('manual');
    field.hidden = false;
    field.value = location.href;
    field.select();
  }
}
get('back').addEventListener('click', () => {
  const state: unknown = history.state;
  if (
    state !== null &&
    typeof state === 'object' &&
    'fromGallery' in state &&
    state.fromGallery === true
  ) {
    history.back();
    return;
  }
  history.replaceState(null, '', location.pathname + location.search);
  route();
});

function route() {
  printing = new URLSearchParams(location.hash.slice(1)).get('print') === '1';
  const config = decode(location.hash);
  get('prompt').hidden = Boolean(config);
  get('gallery').hidden = Boolean(config);
  get('editor').hidden = !config;
  if (config) {
    current = config;
    showAnimal();
    applyPalette(restorePalette(current), 'pattern');
    window.scrollTo(0, 0);
    get('back').focus({ preventScroll: true });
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
history.scrollRestoration = 'manual';
export function startEditor() {
  startPalettes(applyPalette, stockChanged);
  window.addEventListener('popstate', route);
  route();
}
