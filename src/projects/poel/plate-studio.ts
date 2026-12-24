import { get, input } from './controls';
import { observeTile } from './gallery';
import { animalName } from './geometry/animals';
import { decode, encode } from './links';
import { defaults, type Poel } from './model';
import { selection, storeSelection } from './plate-selection';
import { arrange, bed, exportPlate, prepare, type Plate } from './plates';
import { download3MF } from './print';
import { svg } from './svg';

import styles from './plate-studio.css?inline';

function choice(hash: string, queue: URLSearchParams, setup: Poel, active: boolean) {
  const p = decode(hash)!;
  const title = animalName(p.animal) + ' · ' + p.pattern;
  const row = document.createElement('div');
  row.className = 'plate-row';
  row.innerHTML = `<div class="plate-pick">
    <span class="plate-thumb" aria-hidden="true"></span>
    <span>${title}${active ? '<small>Current design</small>' : ''}<button aria-expanded="false"></button></span><button></button></div>
    <div class="plate-options" hidden>
      <label>Copies <input type="number" min="1" max="25" required></label>
      <label>Width <input type="number" min="10" max="240" required> mm</label>
      <label><input type="checkbox"> Keychain</label>
      <label>Position <input type="range" min="0" max="360"><output></output></label>
    </div>`;
  observeTile(row.querySelector('.plate-thumb')!, p);
  const [caption, action] = row.querySelectorAll('button');
  const settings = row.querySelector<HTMLElement>('.plate-options')!;
  caption.addEventListener('click', () => {
    settings.hidden = settings.hidden !== true;
    caption.setAttribute('aria-expanded', String(!settings.hidden));
  });
  const [copies, width, ring, angle] = row.querySelectorAll('input');
  const [count, size, keychain, position] =
    queue
      .get(hash)
      ?.split(',')
      .map((field) => (Number.isInteger(Number(field)) ? Number(field) : undefined)) ?? [];
  copies.valueAsNumber = count ?? 1;
  width.valueAsNumber = size ?? setup.width;
  ring.checked = keychain === undefined ? setup.keychain : keychain === 1;
  angle.valueAsNumber = position ?? setup.position;
  function describe() {
    caption.textContent = `${copies.value} ${copies.value === '1' ? 'copy' : 'copies'} · ${width.value} mm${ring.checked ? ' · Keychain' : ''}`;
    angle.parentElement!.hidden = !ring.checked;
    row.querySelector('output')!.textContent = angle.value + '°';
  }
  settings.addEventListener('input', describe);
  describe();
  let cache: ReturnType<typeof prepare> | undefined;
  function collect(state: URLSearchParams) {
    if (!width.validity.valid || !copies.validity.valid) {
      throw new Error('Use 1–25 copies and a width of 10–240 mm for ' + title + '.');
    }
    state.set(hash, [copies.value, width.value, Number(ring.checked), angle.value].join(','));
    if (
      !cache ||
      cache.p.width !== width.valueAsNumber ||
      cache.p.keychain !== ring.checked ||
      cache.p.position !== angle.valueAsNumber
    ) {
      cache = prepare({
        ...p,
        width: width.valueAsNumber,
        keychain: ring.checked,
        position: angle.valueAsNumber,
        thickness: setup.thickness,
        layers: setup.layers,
        layerHeight: setup.layerHeight,
        outlineLines: setup.outlineLines,
      });
    }
    return Array.from({ length: copies.valueAsNumber }, () => cache!);
  }
  return { hash, title, row, action, collect, active, picked: queue.has(hash) };
}

function diagram(plate: Plate) {
  const art = plate.items.map(({ piece: { p, drawing }, position: { x, y } }) => {
    const k = p.width / 200;
    const m = drawing.margin;
    const w = (200 + m * 2) * k;
    const h = (172 + m * 2) * k;
    return svg(p, drawing, 10).replace(
      '<svg ',
      `<svg x="${x - w / 2}" y="${bed - y - h / 2}" width="${w}" height="${h}" `,
    );
  });
  return `<svg class="plate-map" viewBox="0 0 ${bed} ${bed}" aria-hidden="true">${art.join('')}</svg>`;
}

function card(plate: Plate, index: number) {
  const section = document.createElement('section');
  const number = index + 1;
  const count = plate.items.length;
  const inks = plate.colors.map(
    (c, i) => `<i style="background:#${c}" title="${i + 1}. #${c}"></i>`,
  );
  section.innerHTML = `<div class="plate-heading"><strong>Plate ${number}</strong>
    <span>${count} ${count === 1 ? 'poel' : 'poels'}</span>
    <span class="plate-inks" aria-label="${inks.length} colors">${inks.join('')}</span></div>
    ${diagram(plate)}
    <button aria-label="Download 3MF for plate ${number}">Download 3MF</button>
    <div role="alert"></div>`;
  section.querySelector('button')!.addEventListener('click', () => {
    try {
      const file = exportPlate(plate, {
        orcaQuality: input('orca-quality').checked,
        arcFitting: input('arc-fitting').checked,
      });
      download3MF(file, 'poel-plate-' + number + '.3mf');
    } catch (error) {
      console.error(error);
      section.querySelector('[role=alert]')!.textContent =
        'Could not build this plate. Try fewer copies or a different size.';
    }
  });
  return section;
}

type Choice = ReturnType<typeof choice>;

function manageQueue(
  workspace: HTMLElement,
  choices: Choice[],
  saved: Set<string>,
  update: () => void,
) {
  const removals: Choice[][] = [];
  const [addAll, undo, clear] = workspace.querySelectorAll('button');
  const heading = workspace.querySelector('strong')!;
  const currentRow = workspace.querySelector('.plate-current')!;
  const queued = workspace.querySelector('.plate-queue')!;
  const available = workspace.querySelector('.plate-saved')!;
  const hidden = workspace.querySelector('div[hidden]')!;
  const drawer = workspace.querySelector<HTMLDetailsElement>('.plate-drawer')!;
  const label = drawer.querySelector('summary')!;
  const pickedEntries = () => choices.filter((entry) => entry.picked);
  drawer.open = pickedEntries().length === 0 && !choices.some((entry) => entry.active);

  function group() {
    const items = pickedEntries();
    heading.textContent = 'Print queue (' + items.length + ')';
    clear.hidden = items.length === 0;
    undo.hidden = removals.length === 0;
    for (const entry of choices) {
      const { action, row, picked } = entry;
      action.textContent = picked ? 'Remove' : 'Add';
      action.setAttribute('aria-label', action.textContent + ' ' + entry.title);
      if (!picked) {
        const target = entry.active ? currentRow : saved.has(entry.hash) ? available : hidden;
        if (row.parentElement !== target) {
          target.append(row);
        }
      }
    }
    queued.replaceChildren(...items.map((entry) => entry.row));
    const count = available.childElementCount;
    drawer.hidden = count === 0;
    if (count === 0) {
      drawer.open = false;
    }
    label.textContent = 'Add from Saved (' + count + ')';
    addAll.hidden = count < 2;
  }
  function change(entries: Choice[], mode: 'add' | 'remove' | 'undo') {
    if (mode === 'remove') {
      removals.push(entries);
    } else if (mode === 'add') {
      removals.length = 0;
    }
    for (const entry of entries) {
      entry.picked = mode !== 'remove';
    }
    group();
    update();
  }
  for (const entry of choices) {
    entry.action.addEventListener('click', () => {
      const remove = entry.picked;
      change([entry], remove ? 'remove' : 'add');
      (remove ? undo : entry.action).focus({ preventScroll: remove });
    });
  }
  clear.addEventListener('click', () => {
    change(pickedEntries(), 'remove');
    undo.focus();
  });
  undo.addEventListener('click', () => {
    change(removals.pop()!, 'undo');
  });
  addAll.addEventListener('click', () => {
    change(
      choices.filter(({ row }) => row.parentElement === available),
      'add',
    );
  });
  group();
}

export function showPlates(list: HTMLElement, links: string[], current: Poel) {
  const editing = get('editor').hidden !== true;
  const setup = editing ? current : defaults('Solid');
  const hash = editing ? encode(current) : '';
  const queue = selection();
  const saved = new Set(links);
  const hashes = new Set([hash, ...queue.keys(), ...saved].filter((key) => decode(key) !== null));
  if (hashes.size === 0) {
    get('shelf-note').textContent = 'Open a poel and choose Print plate to add it here.';
    return;
  }
  const choices = [...hashes].map((key) => choice(key, queue, setup, key === hash));
  const workspace = document.createElement('div');
  workspace.className = 'plate-work';
  workspace.innerHTML = `<style>${styles}</style><div>
    <div class="plate-current"></div>
    <details class="plate-drawer"><summary></summary><button>Add all</button><div class="plate-list plate-saved"></div></details>
    <div class="plate-heading"><strong></strong><button>Undo</button><button>Clear</button></div>
    <div class="plate-list plate-queue"></div>
    <div hidden></div></div>
    <div><div class="plate-heading"><strong role="status"></strong> ${bed} × ${bed} mm</div>
    <div class="plate-results"></div>
    <p>${setup.thickness} mm thick · ${setup.layers} color ${setup.layers === 1 ? 'layer' : 'layers'} · ${setup.layerHeight} mm per layer</p>
    <p>Open each file as a project in OrcaSlicer. Check filament mapping and prime tower clearance.</p></div>`;
  list.replaceChildren(workspace);
  const results = workspace.querySelector('.plate-results')!;
  const summary = workspace.querySelector('[role=status]')!;
  function update(persist = true) {
    const state = new URLSearchParams();
    try {
      const layers = Math.round(setup.thickness * 100) / Math.round(setup.layerHeight * 100);
      if (!Number.isInteger(layers) || layers <= setup.layers) {
        throw new Error('Adjust thickness in 3D print to fit whole layers and a backing.');
      }
      const pieces = choices
        .filter((entry) => entry.picked)
        .flatMap((entry) => entry.collect(state));
      const plates = arrange(pieces);
      summary.textContent = plates.length === 1 ? '1 plate' : plates.length + ' plates';
      results.replaceChildren(...plates.map((plate, index) => card(plate, index)));
      if (plates.length === 0) {
        results.textContent = 'Add a poel to preview your first plate.';
      }
    } catch (error) {
      summary.textContent = 'Check settings';
      results.textContent = error instanceof Error ? error.message : 'Try a different size.';
      return;
    }
    if (persist && !storeSelection(state)) {
      get('shelf-note').textContent = 'Storage unavailable. This plate lasts until reload.';
    }
  }
  workspace.addEventListener('input', () => {
    update();
  });
  manageQueue(workspace, choices, saved, update);
  update(false);
}
