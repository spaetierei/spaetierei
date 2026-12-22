import { track, trackPostcard } from '../../analytics';
import { control, get, input } from './controls';
import type { Poel } from './model';

const dialog = control('postcard', HTMLDialogElement);
const save = control('save-card', HTMLAnchorElement);
const send = get('send-card');
const status = get('share-status');
const url = () => location.origin + location.pathname + location.hash;
let card: { design: Poel; link: string; preview: SVGSVGElement } | undefined;
let copied: ReturnType<typeof setTimeout>;
async function copyLink({ animal, pattern }: Poel, link: string) {
  const button = dialog.open ? get('share-copy') : get('copy');
  try {
    await navigator.clipboard.writeText(link);
    track('poel_link_copied', { animal, pattern });
    button.textContent = 'Link copied!';
    clearTimeout(copied);
    copied = setTimeout(resetCopy, 1800);
  } catch {
    if (link !== url()) {
      return;
    }
    const field = input(dialog.open ? 'card-link' : 'manual');
    field.hidden = false;
    field.value = link;
    field.select();
  }
}
function resetCopy() {
  get('copy').textContent = 'Copy design link';
  get('share-copy').textContent = 'Copy link';
}
let revision = 0;
let payload: ShareData | undefined;
function release() {
  revision++;
  payload = undefined;
  send.hidden = true;
  if (save.href) {
    URL.revokeObjectURL(save.href);
    save.removeAttribute('href');
  }
}
async function render(tall: boolean) {
  if (!card || !dialog.open) {
    return;
  }
  const { design, link, preview } = card;
  release();
  const id = revision;
  get('square').setAttribute('aria-pressed', String(!tall));
  get('story-format').setAttribute('aria-pressed', String(tall));
  const canvas = control('postcard-preview', HTMLCanvasElement);
  status.textContent = 'Making your postcard…';
  try {
    const { makeCard } = await import('./postcard');
    if (!dialog.open || id !== revision) {
      return;
    }
    const file = await makeCard(canvas, design.animal, link, tall, preview);
    if (!dialog.open || id !== revision) {
      return;
    }
    save.href = URL.createObjectURL(file);
    save.download = file.name;
    status.textContent = canvas.width + ' × ' + canvas.height + ' PNG';
    if (typeof navigator.share === 'function') {
      const both = { files: [file], url: link };
      payload = navigator.canShare?.(both) ? both : { url: link };
      send.textContent = payload.files ? 'Share PNG' : 'Share link';
      send.hidden = false;
    }
  } catch {
    if (id === revision) {
      status.textContent = 'Couldn’t create a postcard. Copy the design link instead.';
    }
  }
}
const format = () => (get('square').getAttribute('aria-pressed') === 'true' ? 'square' : 'story');
export function startSharing(current: () => Poel) {
  get('copy').addEventListener('click', () => {
    void copyLink(current(), url());
  });
  get('share-copy').addEventListener('click', () => {
    if (card) {
      void copyLink(card.design, card.link);
    }
  });
  get('share').addEventListener('click', () => {
    resetCopy();
    get('card-link').hidden = true;
    card = {
      design: { ...current() },
      link: url(),
      preview: document.querySelector<SVGSVGElement>('#preview svg')!,
    };
    dialog.showModal();
    void render(false);
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      card = undefined;
      release();
    }
  });
  save.addEventListener('click', () => {
    if (card && save.href) {
      trackPostcard(card.design, 'download_png', format());
    }
  });
  for (const id of ['square', 'story-format']) {
    get(id).addEventListener('click', () => {
      void render(id === 'story-format');
    });
  }
  send.addEventListener('click', () => {
    void sendCard();
  });
}
async function sendCard() {
  if (!payload || !card) {
    return;
  }
  const { design } = card;
  const method = payload.files ? 'share_file' : 'share_link';
  const size = format();
  const id = revision;
  try {
    await navigator.share(payload);
    trackPostcard(design, method, size);
  } catch (error) {
    if (id === revision && !(error instanceof DOMException && error.name === 'AbortError')) {
      status.textContent = 'Sharing unavailable. Save the PNG or copy the link.';
    }
  }
}
