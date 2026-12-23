import { lowContrast, outlineSpool, shuffledPalette } from './contrast';
import { control, get, input } from './controls';
import {
  basic,
  matte,
  colorName,
  filamentName,
  combinations,
  distinctSpools,
  hex,
} from './filaments';
import { filamentIds, type Poel } from './model';

const storageKey = 'poel.spools';
function readStock() {
  try {
    return localStorage.getItem(storageKey)?.split(',') ?? [];
  } catch {
    return [];
  }
}
const saved = readStock();
let stock = distinctSpools(saved);
let enabled = stock.length >= 2 && saved[0] !== 'off';
const stockWarning = get('stock-warning');
if (enabled && outlineSpool(stock) === undefined) {
  enabled = false;
  stockWarning.textContent =
    'Using presets. Add a dark outline in My filaments to use your selection.';
  stockWarning.hidden = false;
}
export function activeStock() {
  return enabled ? stock : [];
}
export let choices = combinations(activeStock());

const roles = document.querySelectorAll<HTMLButtonElement>('[data-role]');
const locks = [...document.querySelectorAll<HTMLButtonElement>('[data-lock]')];
function updateShuffle() {
  control('shuffle-palette', HTMLButtonElement).disabled = locks.every(
    (b) => b.hidden === true || b.getAttribute('aria-pressed') === 'true',
  );
}
export function unlock() {
  locks.forEach((button) => {
    button.setAttribute('aria-pressed', 'false');
  });
}
export function rollPalette(count: number) {
  picker.hidden = true;
  return shuffledPalette(
    choices,
    palette,
    locks.map((b) => b.getAttribute('aria-pressed') === 'true'),
    count,
  );
}
const presets = document.querySelector<HTMLElement>('.palettes')!;
const stockButtons = document.querySelectorAll<HTMLButtonElement>('[data-stock]');
const picker = get('picker');
const custom = input('custom-color');
const dialog = control('stock', HTMLDialogElement);
let role = 0;
let palette: string[] = [];
let draft: string[] = [];
let change: (ids: string[]) => void;
let onStock: () => void;

function chips(prefix: string, select: (id: string) => void) {
  const tabs = get(prefix + '-tabs').querySelectorAll('button');
  const grid = get(prefix + '-chips');
  let line = 0;
  function show(index: number) {
    line = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', String(i === index));
    });
    const ids = index === 3 ? stock : [...([basic, matte][index]?.keys() ?? [])];
    grid.hidden = ids.length === 0;
    grid.replaceChildren(
      ...ids.map((id) => {
        const button = document.createElement('button');
        button.title = colorName(id);
        button.setAttribute('aria-label', button.title);
        button.value = id;
        button.style.background = '#' + hex(id);
        button.addEventListener('click', () => {
          select(id);
        });
        return button;
      }),
    );
    if (prefix === 'color') {
      get('custom').hidden = index !== 2;
    }
    mark();
  }
  function mark() {
    for (const button of grid.querySelectorAll('button')) {
      const active =
        prefix === 'stock' ? draft.includes(button.value) : palette[role] === button.value;
      button.setAttribute('aria-pressed', String(active));
    }
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      show(i);
    });
  });
  return {
    show,
    mark,
    open: () => {
      show(line);
    },
  };
}

function updateStock() {
  inventory.mark();
  const ink = outlineSpool(draft);
  const hint = ink === undefined ? 'Add a dark outline color' : colorName(ink) + ' outline';
  const names = draft.filter((id) => id !== ink).map((id) => colorName(id));
  get('stock-info').textContent = [draft.length + ' selected', hint, ...names].join(' · ');
  control('apply-stock', HTMLButtonElement).disabled = draft.length < 2 || ink === undefined;
}
const inventory = chips('stock', (id) => {
  draft = draft.includes(id) ? draft.filter((c) => c !== id) : distinctSpools([...draft, id]);
  updateStock();
});

function saveStock(use: boolean) {
  unlock();
  stock = draft;
  enabled = use;
  choices = combinations(activeStock());
  stockWarning.hidden = true;
  try {
    localStorage.setItem(storageKey, [use ? 'on' : 'off', ...stock].join(','));
  } catch {
    stockWarning.textContent = 'Storage unavailable. Filaments will reset on reload.';
    stockWarning.hidden = false;
  }
  dialog.close();
  picker.hidden = true;
  drawPresets();
  onStock();
}
function chooseColor(id: string) {
  // One spool per distinct RGB, including the backing and any matching centers.
  change(palette.map((c, i) => (i === role || hex(c) === hex(id) ? id : c)));
}
const colors = chips('color', chooseColor);

function drawPresets() {
  get('mine').hidden = stock.length === 0;
  stockButtons.forEach((b) => {
    b.textContent = 'My filaments' + (enabled ? ' · ' + stock.length : '');
    b.setAttribute('aria-pressed', String(enabled));
  });
  presets.replaceChildren(
    ...choices.slice(0, 12).map((ids, i) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'Palette ' + (i + 1));
      b.addEventListener('click', () => {
        picker.hidden = true;
        change([...ids]);
      });
      return b;
    }),
  );
}
function showRole() {
  const id = palette[role];
  custom.value = '#' + hex(id);
  get('ink-name').textContent = roles[role].dataset.role + ' · ' + filamentName(id);
  colors.mark();
  roles.forEach((b, i) => {
    b.setAttribute('aria-expanded', String(picker.hidden === false && i === role));
  });
}

export function startPalettes(apply: (ids: string[]) => void, refresh: () => void) {
  locks.forEach((button) => {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      updateShuffle();
    });
  });
  change = apply;
  onStock = refresh;
  drawPresets();
  stockButtons.forEach((b) => {
    b.addEventListener('click', () => {
      draft = [...stock];
      inventory.open();
      updateStock();
      dialog.showModal();
    });
  });
  get('apply-stock').addEventListener('click', () => {
    saveStock(true);
  });
  get('all-colors').addEventListener('click', () => {
    saveStock(false);
  });
  roles.forEach((b, i) => {
    b.addEventListener('click', () => {
      picker.hidden = picker.hidden === false && role === i;
      role = i;
      const id = palette[i];
      colors.show(enabled ? 3 : basic.has(id) ? 0 : matte.has(id) ? 1 : 2);
      showRole();
      if (!picker.hidden) {
        get('done').scrollIntoView({ block: 'start' });
      }
    });
  });
  custom.addEventListener('input', () => {
    chooseColor(custom.value.slice(1).toUpperCase());
  });
  get('done').addEventListener('click', () => {
    picker.hidden = true;
    showRole();
    roles[role].focus();
  });
}

export function stockPalette(p: Poel) {
  if (!enabled) {
    return palette;
  }
  const ids = filamentIds(p);
  if (ids[0] === choices[0][0] && ids.every((id) => stock.includes(id))) {
    return restorePalette(p);
  }
  return choices.find((row) => hex(row[1]) === p.colors[1]) ?? choices[0];
}

export function restorePalette(p: Poel) {
  picker.hidden = true;
  const ids = filamentIds(p);
  const preset =
    choices.find((row) => ids.every((id, i) => row[i] === id)) ??
    choices.find((row) => row[1] === ids[1]) ??
    choices[0];
  // A shared link can specify only two of the four roles. Carry its finish
  // over to any matching colors when a pattern adds the remaining roles.
  return preset.map((id, i) => ids[i] ?? ids.find((c) => hex(c) === hex(id)) ?? id);
}

export function showPalette(ids: string[], count: number) {
  palette = ids;
  const clash = lowContrast(ids.slice(0, count));
  const warning = get('contrast');
  warning.hidden = clash < 0;
  if (clash > 0) {
    warning.textContent =
      roles[clash - 1].dataset.role +
      ' and ' +
      roles[clash].dataset.role +
      ' may blend together in print.';
  }
  if (role >= count) {
    picker.hidden = true;
  }
  presets.querySelectorAll('button').forEach((b, i) => {
    const swatches = choices[i].slice(0, count);
    b.setAttribute('aria-pressed', String(swatches.every((id, j) => ids[j] === id)));
    if (b.childElementCount !== count) {
      b.innerHTML = swatches.map((id) => `<i style="background:#${hex(id)}"></i>`).join('');
      b.title = swatches.map((id) => colorName(id)).join(', ');
    }
  });
  roles.forEach((b, i) => {
    locks[i].hidden = i >= count;
    b.hidden = i >= count;
    b.querySelector('i')!.style.background = '#' + hex(ids[i]);
    b.querySelector('small')!.textContent = colorName(ids[i]);
  });
  updateShuffle();
  showRole();
}
