import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { decode } from '../src/projects/poel/links';
import { filamentIds } from '../src/projects/poel/model';

const hash = '#2DQMAAAAqXAEoHi4iLA';
const panda = './poel/' + hash;

test('outline steps by one line and Auto uses pairs without moving the default design', async ({
  page,
}) => {
  await page.goto(panda);
  await page.locator('#print-mode').click();
  await page.locator('#outline-settings summary').click();
  const slider = page.locator('#outline');
  const label = page.locator('#line-value');
  const preview = page.locator('#preview svg path').nth(1);
  const original = await preview.getAttribute('d');
  await expect(label).toHaveText('Auto · 4 lines · 1.6 mm');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('3');
  await expect(label).toHaveText('3 lines · 1.2 mm');
  await expect(preview).not.toHaveAttribute('d', original!);
  await page.locator('#auto').click();
  await expect(preview).toHaveAttribute('d', original!);
  await page.locator('#width').fill('55');
  await expect(slider).toHaveValue('4');
  await page.locator('#width').fill('12');
  await expect(slider).toBeDisabled();
  await expect(label).toHaveText('Auto · 2 lines · 0.8 mm');
});

test('undo, redo and reset preserve the print setup and account for the keychain', async ({
  page,
}) => {
  await page.goto(panda);
  const original = page.url();
  await page.locator('#print-mode').click();
  await expect(page.locator('#width')).toHaveValue('40');
  await expect(page.locator('#width-slider')).toHaveAttribute('aria-valuetext', '40 mm');
  await expect(page.locator('#dimensions')).toHaveText('40 × 33.7 × 1.4 mm');
  const centers = await page.locator('#preview svg path').last().getAttribute('d');
  expect(centers?.match(/M/gu)).toHaveLength(3);
  await page.locator('#keychain').check();
  await expect(page.locator('#dimensions')).toHaveText('42.7 × 36.5 × 1.4 mm');
  await page.locator('#advanced summary').click();
  await expect(page.locator('#advanced input').first()).toBeVisible();
  await page.locator('#design-mode').click();
  await page.locator('#randomize').click();
  const next = page.url();
  expect(next).not.toBe(original);
  await page.locator('#undo').click();
  await expect(page).toHaveURL(original);
  await page.locator('#redo').click();
  await expect(page).toHaveURL(next);
  await page.locator('#reset').click();
  await expect(page).toHaveURL(original);
  await page.keyboard.press('Control+z');
  await expect(page).toHaveURL(next);
  await page.keyboard.press('Control+Shift+z');
  await expect(page).toHaveURL(original);
  await page.locator('#print-mode').click();
  await expect(page.locator('#keychain')).toBeChecked();
});

test('shuffles respect color locks and a low contrast warning allows manual overrides', async ({
  page,
}) => {
  await page.goto(panda);
  const design = () => decode(new URL(page.url()).hash)!;
  const initial = filamentIds(design());
  await page.locator('[data-lock="Outline"]').click();
  await page.locator('#shuffle-palette').click();
  const colors = filamentIds(design());
  expect(colors[0]).toBe(initial[0]);
  expect(colors[1]).not.toBe(initial[1]);
  expect(design().pattern).toBe('Daisies');
  await page.locator('#shuffle-pattern').click();
  expect(design().pattern).not.toBe('Daisies');
  expect(filamentIds(design())).toEqual(colors.slice(0, design().colors.length));
  await page.locator('[data-pattern="Solid"]').click();
  await page.locator('[data-lock="Skin"]').click();
  await expect(page.locator('#shuffle-palette')).toBeDisabled();
  await page.locator('#reset').click();
  await expect(page.locator('#shuffle-palette')).toBeEnabled();
  await page.locator('[data-role="Skin"]').click();
  await page.locator('#color-chips').getByRole('button', { name: 'Charcoal' }).click();
  await page.locator('#done').click();
  await expect(page.locator('#contrast')).toBeVisible();
  await page.locator('#print-mode').click();
  await expect(page.locator('#print-contrast')).toBeVisible();
  await expect(page.locator('#download')).toBeEnabled();
});

test('favorites survive a reload and recent picks are reversible', async ({ page }) => {
  await page.goto(panda);
  const original = page.url();
  await page.locator('#favorite').click();
  await page.locator('#randomize').click();
  const other = page.url();
  await expect(page.locator('#favorite')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-library="recent"]').click();
  await expect(page.locator('#collection a')).toHaveCount(2);
  await page.locator('#collection a').last().click();
  await expect(page).toHaveURL(original);
  await page.locator('#undo').click();
  await expect(page).toHaveURL(other);
  await page.locator('#back').click();
  await page.reload();
  await page.locator('[data-library="saved"]').click();
  await expect(page.locator('#collection a svg')).toBeVisible();
  await page.locator('#collection a').click();
  await expect(page).toHaveURL(original);
  await expect(page.locator('#favorite')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#favorite').click();
  await page.locator('#back').click();
  await page.locator('[data-library="saved"]').click();
  await expect(page.locator('#recent')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#saved').click();
  await expect(page.locator('#collection')).toContainText('Tap Save');
});

test('a malformed link explains why the gallery is shown', async ({ page }) => {
  await page.goto('./poel/#2broken');
  await expect(page.locator('#broken-link')).toBeVisible();
  await page.locator('#grid a').first().click();
  await expect(page.locator('#broken-link')).toBeHidden();
});

test('postcard downloads and system share use the current design without campaign tags', async ({
  page,
  baseURL,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/postcard.')) {
      requests.push(request.url());
    }
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: ({ url, files }: ShareData) => {
        document.title = [url, files?.[0].name, files?.[0].type].join(' ');
        return Promise.resolve();
      },
    });
  });
  await page.goto('./poel/?utm_source=test' + hash);
  await expect(page.locator('#preview svg')).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.locator('#share').click();
  const save = page.locator('#save-card[href]');
  await expect(save).toBeVisible();
  expect(requests).toHaveLength(1);
  await page.locator('#send-card').click();
  await expect(page).toHaveTitle(new URL(panda, baseURL).href + ' poel-panda.png image/png');
  await page.locator('#story-format').click();
  const download = page.waitForEvent('download');
  await save.click();
  const png = await readFile(await (await download).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  expect(requests).toHaveLength(1);
});

test('one slider drag is one undo step', async ({ page }) => {
  await page.goto(panda);
  const original = page.url();
  const slider = page.locator('#layout');
  await slider.evaluate((node) => {
    node.scrollIntoView({ block: 'center' });
  });
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, y, { steps: 8 });
  await page.mouse.up();
  expect(page.url()).not.toBe(original);
  await page.locator('#undo').click();
  await expect(page).toHaveURL(original);
  await expect(page.locator('#undo')).toBeDisabled();
});

test('blocked storage keeps saved designs available for this page', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'setItem', {
      value: () => {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    });
  });
  await page.goto(panda);
  await page.locator('#favorite').click();
  await expect(page.locator('#library-warning')).toBeVisible();
  await page.locator('#back').click();
  await page.locator('[data-library="saved"]').click();
  await expect(page.locator('#collection a')).toHaveAttribute('href', hash);
});
