import { animalName } from './geometry/animals';
import { encode } from './links';
import { designDefaults, gallery, type Poel } from './model';
import { teasers } from './stories';
import { svg } from './svg';

const background = ['#e1e9fa', '#ffe0c9', '#e4efd4', '#f8dce8', '#f8edc2', '#e6def7'];

// Defer off-screen geometry and yield between batches, especially on phones.
const drawings = new WeakMap<Element, () => void>();
const queue = new Set<Element>();
let frame = 0;
function drawVisible() {
  frame = 0;
  const tile = queue.values().next().value;
  if (tile) {
    queue.delete(tile);
    drawings.get(tile)?.();
    drawings.delete(tile);
    observer.unobserve(tile);
  }
  if (queue.size > 0) {
    frame = requestAnimationFrame(drawVisible);
  }
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        queue.add(entry.target);
      } else {
        queue.delete(entry.target);
      }
    }
    if (!frame && queue.size > 0) {
      frame = requestAnimationFrame(drawVisible);
    }
  },
  { rootMargin: '64px' },
);
export function observeTile(tile: HTMLElement, p: Poel) {
  drawings.set(tile, () => {
    tile.insertAdjacentHTML('afterbegin', svg({ ...p, ...designDefaults }, undefined, 10));
  });
  observer.observe(tile);
}
export function clearTiles(grid: HTMLElement) {
  for (const tile of grid.querySelectorAll('a, .plate-thumb')) {
    observer.unobserve(tile);
    queue.delete(tile);
  }
  grid.replaceChildren();
}
export function populate(
  grid: HTMLElement,
  choices: string[][],
  select: (tile: HTMLAnchorElement) => void,
) {
  clearTiles(grid);
  const items = gallery(crypto.getRandomValues(new Uint32Array(1))[0], choices);
  const label = document.querySelector<HTMLTemplateElement>('#card-label')!.content;
  const cards = items.map((p, i) => {
    const tile = document.createElement('a');
    tile.href = encode(p);
    tile.className = 'card';
    tile.style.background = background[(i + Math.floor(i / 6) * 3) % background.length];
    const number = String(i + 1).padStart(2, '0');
    const teaser = teasers[p.animal];
    tile.setAttribute(
      'aria-label',
      `${number} ${teaser} Read the story and customize ${animalName(p.animal)}, ${p.pattern}`,
    );
    tile.append(label.cloneNode(true));
    tile.querySelector('span')!.textContent = number;
    tile.querySelector('b')!.append(teaser);
    observeTile(tile, p);
    tile.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      select(tile);
    });
    return tile;
  });
  grid.replaceChildren(...cards);
}
