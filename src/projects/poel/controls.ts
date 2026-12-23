import { track } from '../../analytics';
import { animals, type Animal } from './geometry/animals';
import {
  maxOutlineLines,
  lineCount,
  outlineMm,
  isField,
  fieldControls,
  minDesignScale,
  type Poel,
} from './model';
import { widths } from './widths';
export function get(id: string) {
  const element = document.querySelector<HTMLElement>('#' + id);
  if (!element) {
    throw new Error('Missing editor element #' + id);
  }
  return element;
}

export function control<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = get(id);
  if (!(element instanceof type)) {
    throw new TypeError('Unexpected control #' + id);
  }
  return element;
}

export const input = (id: string) => control(id, HTMLInputElement);

export const sliders = [
  'scale',
  'layout',
  'variation',
  'bend',
  'breakup',
  'angle',
  ...Object.values(fieldControls).flat(),
  'position',
] as const;

function updateRanges(current: Poel) {
  const stripes = current.pattern === 'Stripes';
  const fields: readonly string[] = isField(current.pattern) ? fieldControls[current.pattern] : [];
  // The scale control belongs to Design. Small prints enforce their own minimum.
  input('scale').min = String(minDesignScale(current.pattern));
  for (const key of sliders) {
    const slider = input(key);
    if (key === 'position') {
      slider.parentElement!.hidden = !current.keychain;
    } else if (key === 'scale' || key === 'layout') {
      slider.disabled = current.pattern === 'Solid';
    } else if (key === 'variation') {
      slider.parentElement!.hidden = stripes || fields.length > 0;
      slider.disabled = slider.parentElement!.hidden || current.pattern === 'Solid';
    } else if (key === 'bend' || key === 'breakup' || key === 'angle') {
      slider.disabled = !stripes;
    } else {
      slider.disabled = !fields.includes(key);
      slider.parentElement!.hidden = slider.disabled;
    }
    slider.value = String(current[key]);
    slider.nextElementSibling!.textContent = slider.disabled
      ? ''
      : slider.value + slider.dataset.unit;
  }
}

export const layers = control('layers', HTMLSelectElement);
export const numeric = ['width', 'thickness', 'layerHeight'] as const;
export const widthMarks = document.querySelectorAll<HTMLButtonElement>('[data-width]');
export const widthSlider = input('width-slider');
export const patternButtons = document.querySelectorAll<HTMLButtonElement>('[data-pattern]');
export function updateSliders(current: Poel) {
  const slider = input('outline');
  const lines = lineCount(current);
  const auto = current.outlineLines === null;
  slider.max = String(maxOutlineLines(current.width));
  slider.disabled = slider.min === slider.max;
  slider.valueAsNumber = lines;
  const label = lines + ' lines · ' + outlineMm(current) + ' mm';
  slider.setAttribute('aria-valuetext', label);
  get('line-value').textContent = (auto ? 'Auto · ' : '') + label;
  control('auto', HTMLButtonElement).disabled = auto;
  updateRanges(current);
  input('keychain').checked = current.keychain;
  // Typed widths and saved links can fall between slider stops.
  widthSlider.valueAsNumber = widths.reduce(
    (nearest, width, i) =>
      Math.abs(width - current.width) < Math.abs(widths[nearest] - current.width) ? i : nearest,
    0,
  );
  widthSlider.setAttribute('aria-valuetext', current.width + ' mm');
  widthMarks.forEach((mark) => {
    mark.setAttribute('aria-pressed', String(current.width === Number(mark.dataset.width)));
  });
  for (const key of numeric) {
    if (document.activeElement !== input(key)) {
      input(key).value = String(current[key]);
    }
  }
  layers.value = String(current.layers);
}
export function updatePattern(current: Poel) {
  patternButtons.forEach((b) => {
    b.setAttribute('aria-pressed', String(current.pattern === b.dataset.pattern));
  });
}

const animal = control('animal', HTMLSelectElement);
export function showAnimal(current: Poel, source?: 'library' | 'gallery' | 'picker' | 'link') {
  if (source) {
    track('poel_opened', current, source);
  }
  animal.value = current.animal;
  for (const story of document.querySelectorAll<HTMLElement>('[data-story]')) {
    story.setAttribute('aria-hidden', String(story.dataset.story !== current.animal));
  }
}
export function startAnimals(select: (animal: Animal) => void) {
  function chooseAnimal(index: number) {
    select(animals[(index + animals.length) % animals.length]);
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
}
