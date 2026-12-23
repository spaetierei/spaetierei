import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import type jsQR from 'jsqr';

declare global {
  interface Window {
    jsQR: typeof jsQR;
  }
}

const panda = './poel/#2DQMAAAAqXAEoHi4iLA';
const cat = './poel/#2AQIxFOsIVQEoAAsX';

test('saving from another tab merges designs and updates open shelves', async ({
  page,
  context,
}) => {
  await page.goto('./poel/');
  const library = page.getByRole('button', { name: 'My poels' });
  await expect(library).toBeHidden();
  const other = await context.newPage();
  await Promise.all([page.goto(panda), other.goto(cat)]);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#save-status')).toContainText('this browser');
  await page.locator('#back').click();
  await library.click();
  const items = page.locator('#collection a');
  await expect(items).toHaveCount(1);
  await other.locator('#favorite').click();
  await expect(items).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.reload();
  await library.click();
  await expect(items).toHaveCount(2);
  await items.first().click();
  await expect(page).toHaveURL(other.url());
  await expect(page.locator('#favorite')).toHaveText('Saved');
  await other.locator('#favorite').click();
  await expect(page.locator('#favorite')).toHaveText('Save');
});

test('Back and Forward invalidate open share dialogs and stale links', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await page.goto('./poel/');
  const gallery = page.url();
  await page.locator('#grid a').nth(1).click();
  const original = page.url();
  await page.locator('#share').click();
  await expect(page.locator('#save-card[href]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(gallery);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#save-card[href]')).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(original);
  await page.locator('#next').click();
  const target = page.url();
  expect(target).not.toBe(original);
  await page.locator('#share').click();
  await page.locator('#share-copy').click();
  await expect(page.locator('#card-link')).toHaveValue(target);
});

test('both postcard PNGs encode the design without the campaign', async ({ page, baseURL }) => {
  await page.goto('./poel/?utm_source=test#2DQMAAAAqXAEoHi4iLA');
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('jsqr')) });
  await page.locator('#share').click();
  async function checkCard(height: number) {
    if (height === 1920) {
      await page.locator('#story-format').click();
    }
    await expect(page.locator('#share-status')).toHaveText('1080 × ' + height + ' PNG');
    const decoded = await page.locator('#save-card').evaluate(async (link: HTMLAnchorElement) => {
      const png = new Image();
      png.src = link.href;
      await png.decode();
      const canvas = document.createElement('canvas');
      // Read the stamp from the actual downloadable PNG, including its quiet zone.
      canvas.width = 320;
      canvas.height = 320;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(png, -760, png.height === 1080 ? -760 : -1440);
      const pixels = ctx.getImageData(0, 0, 320, 320);
      return window.jsQR(pixels.data, 320, 320)?.data;
    });
    expect(decoded).toBe(new URL(panda, baseURL).href);
  }
  await checkCard(1080);
  await checkCard(1920);
});

test('print errors are visible beside the download and a suggested thickness works', async ({
  page,
}) => {
  await page.goto(panda);
  await page.locator('#print-mode').click();
  await expect(page.locator('#print-spec')).toHaveText(
    '40 mm · 1.4 mm thick · 4 colors · 3 top layers',
  );
  await expect(page.locator('#print-summary')).toContainText('4 backing layers');
  await page.locator('#thickness').fill('3.1');
  await expect(page.locator('#download')).toBeDisabled();
  const error = page.locator('#print-error');
  await expect(error).toContainText('3.20 mm');
  await page.locator('#download').scrollIntoViewIfNeeded();
  await expect(error).toBeInViewport();
  await page.locator('#fix-thickness').click();
  await expect(page.locator('#thickness')).toHaveValue('3.2');
  await expect(page.locator('#download')).toBeEnabled();
  await page.locator('#layerHeight').fill('0.16');
  await page.getByText('How to print').click();
  await expect(page.locator('#layer-hint')).toHaveText('0.16 mm');
  await page.locator('#width').fill('900');
  await expect(page.locator('#download')).toBeEnabled();
  await expect(page.locator('#dimensions')).toContainText('900 ×');
});

test('legacy scales below the displayed minimum stay identical at print size', async ({ page }) => {
  async function printAt(code: string) {
    await page.goto('./poel/#2' + code);
    await expect(page.locator('#design-mode')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#scale')).toHaveValue('100');
    await page.locator('#print-mode').click();
    return page.locator('#preview').innerHTML();
  }
  const first = await printAt('DQQAAAABVAEtAAAABR0');
  expect(await printAt('DQQAAAABZAEtAAAABR0')).toBe(first);
  await page.locator('#design-mode').click();
  await page.locator('[data-pattern=Dots]').click();
  await page.locator('#scale').press('Home');
  await page.locator('[data-pattern=Stripes]').click();
  await expect(page.locator('#scale')).toHaveValue('100');
});

test('the direct link tip, Solid controls and color picker fit small screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(panda);
  await expect(page.locator('#link-tip')).toBeInViewport({ ratio: 1 });
  await page.locator('[data-pattern=Solid]').click();
  await expect(page.locator('.pattern-controls input:visible')).toHaveCount(0);
  await expect(page.locator('.solid-tip')).toBeVisible();
  await page.locator('[data-role=Skin]').click();
  await expect(page.locator('#done')).toBeInViewport({ ratio: 1 });
  await page.locator('#done').click();
  await expect(page.locator('#picker')).toBeHidden();
});
