import { get, control } from './controls';
import { clearTiles, observeTile } from './gallery';
import { animalName } from './geometry/animals';
import { decode } from './links';
import type { Poel } from './model';

import styles from './shelf.css?inline';

const style = document.createElement('style');
style.textContent = styles;
document.head.append(style);

export async function showShelf(
  key: 'saved' | 'recent' | 'plates',
  links: string[],
  savedOnPage: boolean,
  current: Poel,
  open: (p: Poel) => void,
) {
  const dialog = control('library', HTMLDialogElement);
  const list = get('collection');
  clearTiles(list);
  dialog.classList.toggle('printing', key === 'plates');
  list.classList.toggle('empty', links.length === 0 || key === 'plates');
  dialog.scrollTop = 0;
  for (const tab of dialog.querySelectorAll<HTMLButtonElement>('.modes button')) {
    tab.setAttribute('aria-pressed', String(tab.id === key));
  }
  get('shelf-note').textContent =
    key === 'recent'
      ? 'Last 20 designs in this tab.'
      : savedOnPage
        ? 'Only on this page.'
        : 'Designs only, in this browser. Share a link to open one elsewhere.';
  if (key !== 'plates' && links.length === 0) {
    list.textContent =
      key === 'recent'
        ? 'Your last 20 designs will appear here.'
        : 'Tap Save on a poel to keep it here.';
    return;
  }
  if (key === 'plates') {
    get('shelf-note').textContent =
      'Pick poels to print together. Each plate fits up to four colors.';
    const { showPlates } = await import('./plate-studio');
    if (dialog.classList.contains('printing') && dialog.hasAttribute('open')) {
      showPlates(list, links, current);
    }
    return;
  }
  for (const hash of links) {
    const p = decode(hash)!;
    const link = document.createElement('a');
    link.href = hash;
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      dialog.close();
      if (location.hash !== hash) {
        open(p);
      }
    });
    observeTile(link, p);
    link.append(animalName(p.animal));
    list.append(link);
  }
}
