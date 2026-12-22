import { encode } from 'uqr';

import { animalName, type Animal } from './geometry/animals';
import { stories } from './stories';

const ink = '#191a16';
const paper = '#faf8ef';
const accent = '#ff643a';
type Pen = CanvasRenderingContext2D;

function lettering(ctx: Pen, weight: number, px: number) {
  ctx.fillStyle = ink;
  ctx.font = weight + ' ' + px + 'px "Bricolage Grotesque Variable", sans-serif';
}
function words(ctx: Pen, text: string, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line + ' ' + word;
    if (ctx.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else {
      line = next.trim();
    }
  }
  return [...lines, line];
}
function sticker(ctx: Pen, preview: SVGSVGElement, y: number, width: number) {
  ctx.save();
  ctx.translate(540, y);
  ctx.rotate(-0.055);
  ctx.scale(width / 200, width / 200);
  ctx.translate(-100, -86);
  const paths = preview.querySelectorAll('path');
  paths.forEach((element, i) => {
    const path = new Path2D(element.getAttribute('d')!);
    if (i === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.shadowOffsetY = 12;
      ctx.shadowColor = '#191a162d';
      ctx.stroke(path);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = element.getAttribute('fill')!;
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- Canvas path fill.
    ctx.fill(path);
  });
  ctx.restore();
}
function stamp(ctx: Pen, url: string, bottom: number) {
  const qr = encode(url, { ecc: 'M', border: 4 });
  const scale = Math.floor(212 / qr.size);
  const size = scale * qr.size;
  const x = 1018 - size;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, bottom - size, size, size);
  ctx.fillStyle = '#000';
  qr.data.forEach((row, j) => {
    row.forEach((dark, i) => {
      if (dark) {
        ctx.fillRect(x + i * scale, bottom - size + j * scale, scale, scale);
      }
    });
  });
}
function scene(ctx: Pen, animal: Animal, tall: boolean, preview: SVGSVGElement) {
  const height = tall ? 1920 : 1080;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1080, height);
  const top = tall ? 190 : 54;
  const panel = tall ? 970 : 539;
  ctx.fillStyle = '#dfead4';
  ctx.beginPath();
  ctx.roundRect(50, top, 980, panel, 55);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fillStyle = '#191a1615';
  for (let y = top + 40; y < top + panel - 25; y += 36) {
    for (let x = 86; x < 1010; x += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  lettering(ctx, 800, 58);
  ctx.fillText('poel', 92, top + 86);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(222, top + 47, 10, 0, Math.PI * 2);
  ctx.fill();
  lettering(ctx, 700, 34);
  ctx.textAlign = 'right';
  ctx.fillText(animalName(animal), 985, top + 74);
  ctx.textAlign = 'left';
  sticker(ctx, preview, top + panel / 2 + 13, tall ? 810 : 500);
}
export async function makeCard(
  canvas: HTMLCanvasElement,
  animal: Animal,
  url: string,
  tall: boolean,
  preview: SVGSVGElement,
) {
  await document.fonts.load('800 42px "Bricolage Grotesque Variable"');
  canvas.width = 1080;
  canvas.height = tall ? 1920 : 1080;
  const ctx = canvas.getContext('2d')!;
  scene(ctx, animal, tall, preview);
  const { place, meal } = stories[animal];
  const y = tall ? 1260 : 670;
  const bottom = tall ? 1700 : 1020;
  lettering(ctx, 800, 42);
  ctx.fillText(place, 68, y, 704);
  lettering(ctx, 550, tall ? 50 : 43);
  const lines = words(ctx, '“' + meal + '”', 707);
  lines.forEach((line, i) => {
    ctx.fillText(line, 68, y + 72 + i * (tall ? 61 : 51));
  });
  stamp(ctx, url, bottom);
  const logo = document.querySelector<HTMLImageElement>('.brand img')!;
  if (logo.naturalWidth > 0) {
    ctx.drawImage(logo, 68, bottom - 48, 50, 46);
  }
  lettering(ctx, 800, 40);
  ctx.fillText('spaetierei', 130, bottom - 12);
  lettering(ctx, 550, 31);
  ctx.textAlign = 'right';
  ctx.fillText('Make your own →', 775, bottom - 14);
  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG unavailable'));
        return;
      }
      resolve(
        new File([blob], 'poel-' + animal + (tall ? '-story' : '') + '.png', { type: 'image/png' }),
      );
    });
  });
}
