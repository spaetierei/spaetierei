import { control, get } from './controls';
import { restore } from './edits';
import { clearTiles, observeTile } from './gallery';
import { animalName } from './geometry/animals';
import { decode } from './links';
import type { Poel } from './model';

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
function showShelf(key: Shelf) {
  for (const tab of dialog.querySelectorAll<HTMLButtonElement>('button[data-shelf]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.shelf === key));
  }
  get('shelf-note').textContent =
    key === 'recent'
      ? 'Last 20 designs in this tab.'
      : savedOnPage
        ? 'Only on this page.'
        : 'Designs only, in this browser. Share a link to open one elsewhere.';
  const list = get('collection');
  clearTiles(list);
  list.classList.toggle('empty', shelves[key].length === 0);
  if (shelves[key].length === 0) {
    list.textContent =
      key === 'saved'
        ? 'Tap Save on a poel to keep it here.'
        : 'Your last 20 designs will appear here.';
  }
  for (const hash of shelves[key]) {
    const p = decode(hash)!;
    const link = document.createElement('a');
    link.href = hash;
    observeTile(link, p);
    link.append(animalName(p.animal));
    list.append(link);
  }
}
const libraryLink = document.querySelector<HTMLButtonElement>('[data-library="saved"]')!;
const warning = get('library-warning');
const feedback = get('save-status');
let savedOnPage = false;
let feedbackTimer: ReturnType<typeof setTimeout>;
function syncFavorite(hash: string) {
  const active = shelves.saved.includes(hash);
  favorite.setAttribute('aria-pressed', String(active));
  get('favorite-label').textContent = active ? 'Saved' : 'Save';
  libraryLink.hidden = shelves.saved.length === 0 && shelves.recent.length === 0;
}

export function rememberDesign(hash: string) {
  if (hash !== shelves.recent[0]) {
    feedback.textContent = '';
    store('recent', [hash, ...shelves.recent.filter((item) => item !== hash)].slice(0, 20));
  }
  syncFavorite(hash);
}

export function startLibrary(current: () => Poel, open: (p: Poel) => void) {
  syncFavorite(location.hash);
  window.addEventListener('storage', (event) => {
    if (!savedOnPage && (event.key === 'poel.saved' || event.key === null)) {
      shelves.saved = read('saved');
      syncFavorite(location.hash);
      if (dialog.open && get('saved').getAttribute('aria-pressed') === 'true') {
        showShelf('saved');
      }
    }
  });
  get('collection').addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    dialog.close();
    if (location.hash !== link.hash) {
      const design = decode(link.hash)!;
      open(get('gallery').hidden === true ? restore(current(), design) : design);
    }
  });
  dialog.addEventListener('close', () => {
    clearTiles(get('collection'));
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-library]')) {
    button.addEventListener('click', () => {
      dialog.showModal();
      showShelf(
        button.dataset.library === 'recent' || shelves.saved.length === 0 ? 'recent' : 'saved',
      );
    });
  }
  get('saved').addEventListener('click', () => {
    showShelf('saved');
  });
  get('recent').addEventListener('click', () => {
    showShelf('recent');
  });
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
