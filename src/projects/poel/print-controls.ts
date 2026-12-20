import { control, get, input } from './controls';
import { filamentName, hex } from './filaments';
import type { design } from './geometry/design';
import { filamentIds, type Poel } from './model';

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
  get('print-error').hidden = !text;
  get('print-error').textContent = text;
}

export function cancelPrint() {
  download.disabled = true;
  pending = undefined;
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
    spools.innerHTML =
      '<strong>Filaments · ' +
      ids.length +
      '</strong>' +
      ids
        .map(
          (id, i) =>
            `<div><i style="background:#${hex(id)}"></i>${i + 1}. ${filamentName(id)}</div>`,
        )
        .join('');
  }
  get('dimensions').textContent = width + ' mm wide · ' + thickness + ' mm thick';
  get('print-summary').textContent =
    'The design covers the top ' + depth + ' mm. The back and sides use the outline color.';
  message('');
  if (!drawing) {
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
    message(
      'Allow a whole number of layers and at least one backing layer. Try ' +
        next.toFixed(2) +
        ' mm thick.',
    );
    return;
  }
  if (p.pattern !== 'Solid' && drawing.regions[2].length === 0) {
    message('Increase the width to fit the pattern at a printable size.');
    return;
  }

  download.disabled = false;
  pending = { p, drawing };
}
async function save(job: Job) {
  const { p, drawing } = job;
  const { width } = p;
  const options = { orcaQuality: orca.checked, arcFitting: arcs.checked };
  download.disabled = true;
  message('');
  try {
    const [{ printModel }, { threeMF }] = await Promise.all([
      import('./print'),
      import('../../printing/three-mf'),
    ]);
    // A settings change or navigation invalidates the pending download.
    if (pending !== job) {
      return;
    }
    const bytes = threeMF(printModel(p, drawing), options);
    const blob = new Blob([new Uint8Array(bytes)], { type: 'model/3mf' });
    const link = document.createElement('a');
    link.download =
      'poel-' +
      (p.animal === 'frog' ? '' : p.animal + '-') +
      p.pattern.toLowerCase() +
      '-' +
      width +
      'mm.3mf';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
    }, 30000);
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
