import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

import { animals } from '../src/projects/poel/geometry/animals';
import { decode } from '../src/projects/poel/links';
import { stories, teasers } from '../src/projects/poel/stories';

test('each animal tells its story without moving the editor', async ({ page }) => {
  await page.goto('./poel/#v=1&pattern=solid');
  const story = page.locator('#anecdote p:visible');
  const picker = page.getByRole('combobox', { name: 'Animal' });
  await expect(story).toContainText(stories.frog.meal);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const snapshots = await picker.evaluate((select: HTMLSelectElement) =>
    Array.from(select.options, (option) => {
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const caption = document.querySelector<HTMLElement>('#anecdote')!;
      return {
        text: caption.innerText,
        preview: document.querySelector('#preview')!.getBoundingClientRect().top,
        controls: document.querySelector('.modes')!.getBoundingClientRect().top,
      };
    }),
  );
  expect(snapshots).toHaveLength(animals.length);
  for (const [i, id] of animals.entries()) {
    const { text, preview, controls } = snapshots[i];
    expect(text).toContain(stories[id].place);
    expect(text).toContain(stories[id].meal);
    expect(preview).toEqual(snapshots[0].preview);
    expect(controls).toBe(snapshots[0].controls);
  }
  await page.reload();
  await expect(story).toContainText(stories[animals.at(-1)!].meal);
});

test('the three illustrated steps and first animal fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const illustration = page.waitForResponse(/\/poel-steps\.[\w-]+\.svg$/u);
  await page.goto('./poel/');
  expect((await illustration).ok()).toBe(true);
  const steps = page.getByRole('list', { name: 'How to make a poel' });
  await expect(steps.locator('strong')).toHaveText(['Design it', '3D print it', 'Gift it']);
  await expect(steps).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#grid a').first()).toBeInViewport({ ratio: 1 });
  await page.locator('#grid a').first().click();
  await expect(steps).toBeHidden();
});

test('gallery preserves the batch on return and refreshes on demand', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: /poel/iu }).click();
  const cards = page.locator('#grid a');
  await expect(cards).toHaveCount(animals.length);
  async function readGallery() {
    const hashes = await cards.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')!),
    );
    const designs = hashes.map((hash) => decode(hash)!);
    expect(hashes.every((hash) => /^#2[\w-]{6,19}$/u.test(hash))).toBe(true);
    expect(designs.map((p) => p.animal)).toEqual(animals);
    await expect(cards.locator('b')).toHaveText(animals.map((id) => teasers[id]));
    return designs;
  }
  const previous = await readGallery();
  const first = cards.first();
  await expect(first.getByRole('img')).toBeVisible();
  await expect(first.locator('b svg[aria-hidden="true"]')).toBeVisible();
  await first.locator('b').click();
  await expect(page.locator('#preview svg')).toBeVisible();
  await expect(page.locator('#anecdote p:visible')).toContainText(stories[previous[0].animal].meal);
  await page.getByRole('button', { name: /All poels/u }).click();
  expect(await readGallery()).toEqual(previous);
  await page.getByRole('button', { name: 'Shuffle' }).click();
  const designs = await readGallery();
  expect(designs.map((p) => p.colors[1])).not.toEqual(previous.map((p) => p.colors[1]));
  expect(designs.map((p) => p.pattern)).not.toEqual(previous.map((p) => p.pattern));
  await expect(first.getByRole('img')).toBeVisible();
});

test('dragging a print width commits the full pattern before sharing and exporting', async ({
  page,
  hasTouch,
}) => {
  await page.goto('./poel/#v=1&pattern=topo&seed=42&size=100&print=1');
  const width = page.locator('#width-slider');
  await width.scrollIntoViewIfNeeded();
  await expect(page.locator('#width')).toHaveValue('100');
  const designUrl = page.url();
  const box = (await width.boundingBox())!;
  const y = box.y + box.height / 2;
  const start = { x: box.x + box.width * 0.6, y };
  const end = { x: box.x + box.width * 0.65, y };
  const touch = hasTouch ? await page.context().newCDPSession(page) : null;
  if (touch) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
  } else {
    await page.mouse.move(start.x, y);
    await page.mouse.down();
    await page.mouse.move(end.x, y);
  }
  const download = page.locator('#download');
  await expect(download).toBeDisabled();
  if (touch) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.up();
  }
  await expect(download).toBeEnabled();
  const size = await page.locator('#width').inputValue();
  expect(Number(size)).toBeGreaterThan(100);
  expect(page.url()).toBe(designUrl);
  expect(decode(new URL(designUrl).hash)?.width).toBe(40);
  const image = await page.locator('#preview svg').innerHTML();
  async function exportedMesh() {
    const saved = page.waitForEvent('download');
    await download.click();
    const file = await saved;
    expect(file.suggestedFilename()).toBe(`poel-topo-${size}mm.3mf`);
    return strFromU8(unzipSync(await readFile(await file.path()))['3D/3dmodel.model']);
  }
  const mesh = await exportedMesh();
  await page.reload();
  await page.locator('#print-mode').click();
  await expect(page.locator('#width')).toHaveValue('40');
  await page.locator('#width').fill(size);
  await expect(download).toBeEnabled();
  expect(await page.locator('#preview svg').innerHTML()).toEqual(image);
  expect(await exportedMesh()).toEqual(mesh);
});

test('a small print warning fits inside the preview on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 550 });
  await page.goto('./poel/#v=1&pattern=daisies&size=10&print=1');
  const warning = page.locator('#no-room');
  await expect(warning).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const text = (await warning.boundingBox())!;
  const frame = (await page.locator('.stage').boundingBox())!;
  const preview = (await page.locator('#preview').boundingBox())!;
  expect(text.y).toBeGreaterThan(frame.y);
  expect(text.y + text.height).toBeLessThanOrEqual(preview.y);
  await expect(page.locator('#download')).toBeDisabled();
});

test('direct links reproduce the pattern without building hidden cards or fetching print code', async ({
  page,
}) => {
  const errors: string[] = [];
  const resources: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  page.on('request', (request) => {
    resources.push(request.url());
  });
  await page.goto('./poel/#v=1&pattern=hearts&seed=42&size=30');
  const preview = page.locator('#preview svg');
  await expect(preview).toBeVisible();
  await expect(page.locator('#grid a')).toHaveCount(0);
  const frame = await preview.boundingBox();
  async function switchPattern(name: string) {
    await page.getByRole('button', { name, exact: true }).click();
    expect(await preview.boundingBox()).toEqual(frame);
  }
  await switchPattern('Stripes');
  await switchPattern('Dots');
  await switchPattern('Solid');
  await switchPattern('Hearts');
  await page.locator('#variation').press('Home');
  await page.locator('#layout').press('ArrowRight');
  const image = await preview.innerHTML();
  await page.reload();
  await expect(preview).toBeVisible();
  expect(await preview.innerHTML()).toBe(image);
  await page.getByRole('button', { name: '3D print' }).click();
  await page.getByRole('button', { name: /Palm/u }).click();
  await expect(page.locator('#width')).toHaveValue('85');
  await page.locator('#width-slider').press('Home');
  await expect(page.locator('#download')).toBeDisabled();
  await page.getByRole('button', { name: /Coin/u }).click();
  await page.locator('#keychain').check();
  await expect(page.locator('#download')).toBeEnabled();
  expect(resources.join(' ')).not.toMatch(/\/(?:print|three-mf)\.[^/]+\.js/u);
  const saved = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await saved;
  expect(download.suggestedFilename()).toBe('poel-hearts-25mm.3mf');
  const archive = unzipSync(await readFile(await download.path()));
  expect(strFromU8(archive['3D/3dmodel.model'])).toContain('name="Hearts"');
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

for (const [name, first, second] of [
  ['Lava', 'merge', 'flow'],
  ['Cells', 'roundness', 'gap'],
  ['Topo', 'bands', 'twist'],
]) {
  test(
    name + ' updates the preview, survives reload and exports its own color',
    async ({ page }) => {
      await page.goto('./poel/#v=1&pattern=hearts&seed=8781&size=30');
      const preview = page.locator('#preview svg');
      await expect(preview).toBeVisible();
      const frame = await preview.boundingBox();
      await page.getByRole('button', { name, exact: true }).click();
      expect(await preview.boundingBox()).toEqual(frame);
      await expect(page.locator('.pattern-controls input:visible')).toHaveCount(4);
      const start = await preview.innerHTML();
      await page.locator('#' + first).press('Home');
      const changed = await preview.innerHTML();
      expect(changed).not.toEqual(start);
      await page.locator('#' + second).press('End');
      const final = await preview.innerHTML();
      expect(final).not.toEqual(changed);
      await page.reload();
      await expect(preview).toBeVisible();
      expect(await preview.innerHTML()).toEqual(final);
      await expect(page.locator('#' + first)).toHaveValue('0');
      await expect(page.locator('#' + second)).toHaveValue('100');
      await page.getByRole('button', { name: '3D print' }).click();
      await expect(page.locator('#download')).toBeEnabled();
      const saved = page.waitForEvent('download');
      await page.locator('#download').click();
      const file = await saved;
      const archive = unzipSync(await readFile(await file.path()));
      expect(strFromU8(archive['3D/3dmodel.model'])).toContain('name="' + name + '"');
    },
  );
}

test('the 3MF carries the selected Orca process settings even without arc fitting', async ({
  page,
}) => {
  await page.goto('./poel/#2DQMAAAAqXAEoHi4iLA');
  await page.locator('#print-mode').click();
  await page.locator('#keychain').check();
  await page.locator('#advanced summary').click();
  async function download() {
    const saved = page.waitForEvent('download');
    await page.locator('#download').click();
    return unzipSync(await readFile(await (await saved).path()));
  }
  const project = 'Metadata/project_settings.config';
  const palette = { filament_colour: ['#000000', '#61C680', '#F7D959', '#FFFFFF'] };
  const quality = { ...palette, wall_generator: 'arachne', seam_slope_type: 'all', seam_gap: '0%' };
  const first = await download();
  expect(JSON.parse(strFromU8(first[project]))).toEqual({
    ...quality,
    enable_arc_fitting: 'enabled',
  });
  await page.locator('#arc-fitting').uncheck();
  const second = await download();
  expect(JSON.parse(strFromU8(second[project]))).toEqual(quality);
  await page.locator('#orca-quality').uncheck();
  await expect(page.locator('#arc-fitting')).toBeHidden();
  const plain = await download();
  expect(JSON.parse(strFromU8(plain[project]))).toEqual(palette);
});
