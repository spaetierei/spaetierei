import { control, get } from './controls';
import { restore } from './edits';
import { clearTiles } from './gallery';
import { decode } from './links';
import type { Poel } from './model';
import { plateKey, selection } from './plate-selection';

type Shelf = 'saved' | 'recent';
function read(key: Shelf) {
  try {
    const storage = key === 'saved' ? localStorage : sessionStorage;
    return (storage.getItem('poel.' + key) ?? '')
      .split(',')
      .filter((hash) => decode(hash) !== null);
  } catch {
    return [];
  }
}
const shelves = { saved: read('saved'), recent: read('recent') };
function store(key: Shelf, links: string[]) {
  shelves[key] = links;
  try {
    const storage = key === 'saved' ? localStorage : sessionStorage;
    storage.setItem('poel.' + key, links.join(','));
  } catch {
    if (key === 'saved') {
      savedOnPage = true;
      warning.hidden = false;
    }
  }
}

const dialog = control('library', HTMLDialogElement);
const favorite = get('favorite');
const libraryLink = document.querySelector<HTMLButtonElement>('[data-library="saved"]')!;
const warning = get('library-warning');
const feedback = get('save-status');
let savedOnPage = false;
let feedbackTimer: ReturnType<typeof setTimeout>;
function syncCount() {
  const size = selection().size;
  get('plate-count').textContent = size > 0 ? ' (' + size + ')' : '';
  libraryLink.hidden = size === 0 && shelves.saved.length === 0 && shelves.recent.length === 0;
}
function syncFavorite(hash: string) {
  const active = shelves.saved.includes(hash);
  favorite.setAttribute('aria-pressed', String(active));
  get('favorite-label').textContent = active ? 'Saved' : 'Save';
  libraryLink.hidden = false;
}

export function rememberDesign(hash: string) {
  if (hash !== shelves.recent[0]) {
    feedback.textContent = '';
    store('recent', [hash, ...shelves.recent.filter((item) => item !== hash)].slice(0, 20));
  }
  syncFavorite(hash);
}

export function startLibrary(current: () => Poel, open: (p: Poel) => void) {
  function pick(p: Poel) {
    open(get('gallery').hidden === true ? restore(current(), p) : p);
  }
  function show(key: Shelf | 'plates') {
    void import('./shelf')
      .then(({ showShelf }) =>
        dialog.open
          ? showShelf(
              key,
              shelves[key === 'recent' ? 'recent' : 'saved'],
              savedOnPage,
              current(),
              pick,
            )
          : undefined,
      )
      .catch(() => {
        get('shelf-note').textContent = 'Could not load designs. Try again.';
      });
  }
  syncCount();
  window.addEventListener('storage', (event) => {
    if (!savedOnPage && (event.key === 'poel.saved' || event.key === null)) {
      shelves.saved = read('saved');
      syncFavorite(location.hash);
    }
    if (event.key === plateKey || event.key === null || event.key === 'poel.saved') {
      syncCount();
      if (dialog.open && get('recent').getAttribute('aria-pressed') !== 'true') {
        show(dialog.classList.contains('printing') ? 'plates' : 'saved');
      }
    }
  });
  dialog.addEventListener('close', () => {
    syncCount();
    clearTiles(get('collection'));
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-library]')) {
    button.addEventListener('click', () => {
      dialog.showModal();
      if (button === libraryLink) {
        show(shelves.saved.length > 0 ? 'saved' : selection().size > 0 ? 'plates' : 'recent');
      } else {
        show(button.dataset.library === 'print' ? 'plates' : 'recent');
      }
    });
  }
  for (const key of ['saved', 'recent', 'plates'] as const) {
    get(key).addEventListener('click', () => {
      show(key);
    });
  }
  favorite.addEventListener('click', () => {
    const hash = location.hash;
    if (!savedOnPage) {
      shelves.saved = read('saved');
    }
    const active = shelves.saved.includes(hash);
    store('saved', active ? shelves.saved.filter((s) => s !== hash) : [hash, ...shelves.saved]);
    syncFavorite(hash);
    feedback.textContent = active
      ? 'Removed from Saved'
      : savedOnPage
        ? 'Saved on this page only'
        : 'Saved in this browser';
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      feedback.textContent = '';
    }, 2000);
  });
}
