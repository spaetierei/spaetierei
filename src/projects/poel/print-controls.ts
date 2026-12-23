import { getBoundsPathsD } from 'clipper2-ts';

import { track } from '../../analytics';
import { printColors } from '../../printing/colors';
import {
  control,
  get,
  input,
  sliders,
  layers as layerSelect,
  numeric,
  widthMarks,
  widthSlider,
} from './controls';
import { filamentName, hex } from './filaments';
import type { design } from './geometry/design';
import { designDefaults, filamentIds, type Poel } from './model';
import { activeStock } from './palette-controls';
import { widths } from './widths';

const download = control('download', HTMLButtonElement);
const orca = input('orca-quality');
const arcs = input('arc-fitting');
orca.addEventListener('change', () => {
  arcs.disabled = !orca.checked;
  arcs.parentElement!.hidden = arcs.disabled;
});

type Job = { p: Poel; drawing: ReturnType<typeof design> };
let pending: Job | undefined;
download.addEventListener('click', () => {
  if (pending) {
    void save(pending);
  }
});

function message(text: string) {
  get('print-spec').hidden = Boolean(text);
  get('print-error').hidden = !text;
  get('print-error').textContent = text;
}

export function cancelPrint() {
  download.disabled = true;
  pending = undefined;
}

function printStock() {
  return activeStock().map((id) => hex(id));
}

export function updatePrint(p: Poel, drawing: ReturnType<typeof design> | undefined) {
  cancelPrint();
  const { width, thickness, layerHeight, layers } = p;
  const depth = Number((layerHeight * layers).toFixed(2));
  const spools = get('spools');
  if (drawing) {
    const ids = [
      ...new Set(filamentIds(p).filter((_, i) => i === 0 || (drawing.regions[i]?.length ?? 0) > 0)),
    ];
    const colors = printColors(
      ids.map((id) => hex(id)),
      printStock(),
    );
    get('print-spec').textContent = [
      width + ' mm',
      thickness + ' mm thick',
      ids.length + (ids.length === 1 ? ' color' : ' colors'),
      layers + (layers === 1 ? ' top layer' : ' top layers'),
    ].join(' · ');
    spools.innerHTML =
      '<strong>Filaments · ' +
      ids.length +
      '</strong>' +
      ids
        .toSorted()
        .map((id) => {
          const color = hex(id);
          return `<div><i style="background:#${color}"></i>${colors.indexOf(color) + 1}. ${filamentName(id)}</div>`;
        })
        .join('');
    const box = getBoundsPathsD(drawing.boundary);
    const mm = (size: number) => Number(((size * width) / 200).toFixed(1));
    get('dimensions').textContent =
      [mm(box.right - box.left), mm(box.bottom - box.top), thickness].join(' × ') + ' mm';
  }
  get('layer-hint').textContent = layerHeight + ' mm';
  get('adjusted').hidden =
    p.pattern === 'Solid' || (width >= designDefaults.width && p.outlineLines === null);
  get('layer-fix').hidden = true;
  get('print-summary').textContent = 'The back and sides use the outline color.';
  message('');
  if (!drawing) {
    get('print-spec').hidden = true;
    return;
  }
  if (get('print-controls').querySelector(':invalid')) {
    message('Enter a valid size to update the preview.');
    return;
  }
  // Inputs are in hundredths of a millimeter. Avoid fractional layer counts.
  const count = Math.round(thickness * 100) / Math.round(layerHeight * 100);
  if (!Number.isInteger(count) || count <= layers) {
    const minCount = Math.max(layers + 1, Math.ceil(1 / layerHeight));
    const maxCount = Math.floor(100 / layerHeight);
    const next = Math.min(maxCount, Math.max(minCount, Math.round(count))) * layerHeight;
    const fix = control('fix-thickness', HTMLButtonElement);
    fix.value = next.toFixed(2);
    fix.textContent = 'Use ' + fix.value + ' mm';
    get('layer-fix').hidden = false;
    message('Try ' + fix.value + ' mm for whole layers.');
    return;
  }
  get('print-summary').textContent =
    count -
    layers +
    ' backing ' +
    (count - layers === 1 ? 'layer' : 'layers') +
    ' in the outline color. The design covers the top ' +
    depth +
    ' mm.';
  if (p.pattern !== 'Solid' && drawing.regions[2].length === 0) {
    message('Increase the width to fit the pattern at a printable size.');
    return;
  }

  download.disabled = false;
  pending = { p, drawing };
}
async function save(job: Job) {
  const options = { orcaQuality: orca.checked, arcFitting: arcs.checked, stock: printStock() };
  download.disabled = true;
  message('');
  try {
    const { downloadModel } = await import('./print');
    // A settings change or navigation invalidates the pending download.
    if (pending !== job) {
      return;
    }
    downloadModel(job.p, job.drawing, options);
    track('poel_3mf_downloaded', job.p);
  } catch (error) {
    console.error(error);
    if (pending === job) {
      message('Could not generate the 3MF. Try another width or scale.');
    }
  } finally {
    if (pending === job) {
      download.disabled = false;
    }
  }
}

export function startInputs(
  value: () => Poel,
  refresh: (change?: 'settings' | 'eyelet' | 'pattern') => void,
  slide: (slider: HTMLInputElement) => void,
) {
  const fix = control('fix-thickness', HTMLButtonElement);
  fix.addEventListener('click', () => {
    value().thickness = Number(fix.value);
    refresh('settings');
    input('thickness').focus();
  });
  widthSlider.addEventListener('input', () => {
    value().width = widths[widthSlider.valueAsNumber];
    slide(widthSlider);
  });
  widthMarks.forEach((mark) => {
    mark.addEventListener('click', () => {
      value().width = Number(mark.dataset.width);
      refresh();
    });
  });

  sliders.forEach((key) => {
    const slider = input(key);
    slider.addEventListener('input', () => {
      value()[key] = slider.valueAsNumber;
      if (key === 'position') {
        refresh('eyelet');
      } else {
        slide(slider);
      }
    });
  });
  input('outline').addEventListener('input', () => {
    value().outlineLines = input('outline').valueAsNumber;
    slide(input('outline'));
  });
  get('auto').addEventListener('click', () => {
    value().outlineLines = null;
    refresh();
  });
  numeric.forEach((key) => {
    const field = input(key);
    field.addEventListener('input', () => {
      if (field.validity.valid) {
        value()[key] = field.valueAsNumber;
      }
      if (key === 'width' && field.validity.valid) {
        slide(field);
      } else {
        refresh('settings');
      }
    });
    field.addEventListener('blur', () => {
      if (!field.validity.valid) {
        field.value = String(value()[key]);
        refresh('settings');
      }
    });
  });
  layerSelect.addEventListener('change', () => {
    value().layers = Number(layerSelect.value);
    refresh('settings');
  });
  input('keychain').addEventListener('change', () => {
    value().keychain = input('keychain').checked;
    refresh('eyelet');
  });
}
