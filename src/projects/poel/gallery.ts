import { animalName } from './geometry/animals';
import { design } from './geometry/design';
import { gallery, encode } from './model';
import { teasers } from './stories';
import { svg } from './svg';

const background = ['#e1e9fa', '#ffe0c9', '#e4efd4', '#f8dce8', '#f8edc2', '#e6def7'];

// Defer off-screen geometry and yield between batches, especially on phones.
const drawings = new WeakMap<Element, () => void>();
const queue = new Set<Element>();
let frame = 0;
function drawVisible() {
  frame = 0;
  const start = performance.now();
  for (const tile of queue) {
    queue.delete(tile);
    drawings.get(tile)?.();
    drawings.delete(tile);
    observer.unobserve(tile);
    if (performance.now() - start > 6) {
      break;
    }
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
  { rootMargin: '160px' },
);
export function populate(
  grid: HTMLElement,
  choices: string[][],
  select: (tile: HTMLAnchorElement) => void,
) {
  observer.disconnect();
  queue.clear();
  const items = gallery(crypto.getRandomValues(new Uint32Array(1))[0], choices);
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
    tile.innerHTML = `<span>${number}</span>
    <b><svg viewBox="0 0 20 20" fill="var(--paper)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 2C-.2 2-1 12 5 14L4 18L9 15Q19 15 19 8.5Q19 2 10 2Z"/>
      <path stroke-width="2.3" stroke-linecap="round" d="M6 9h.1M10 9h.1M14 9h.1"/>
    </svg>${teaser}</b>`;
    drawings.set(tile, () => {
      tile.insertAdjacentHTML('afterbegin', svg(p, design(p), 10));
    });
    observer.observe(tile);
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
