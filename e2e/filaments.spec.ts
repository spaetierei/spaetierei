import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

import { decode } from '../src/projects/poel/links';

const panda = './poel/#v=1&animal=panda&pattern=daisies&size=30&seed=42&scale=100';

test('the inventory actions fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 550 });
  await page.goto('./poel/');
  await page.locator('#gallery [data-stock]').click();
  await expect(page.locator('#apply-stock')).toBeInViewport({ ratio: 1 });
});

test('catalog choices survive a reload and the spool list matches the 3MF', async ({ page }) => {
  await page.goto(panda);
  await page.getByRole('button', { name: 'Palette 3', exact: true }).click();
  await page.locator('[data-role="Skin"]').click();
  await page.locator('#color-chips').getByRole('button', { name: 'Sakura Pink' }).click();
  await page.locator('#done').click();
  await page.reload();
  await expect(page.locator('[data-role="Skin"]')).toContainText('Sakura Pink');
  await page.locator('#print-mode').click();
  await expect(page.locator('#spools div')).toHaveText([
    '1. Matte · Dark Blue',
    '2. Matte · Sakura Pink',
    '3. Matte · Lemon Yellow',
    '4. Matte · Ivory White',
  ]);
  await page.locator('#design-mode').click();
  await page.locator('[data-role="Center"]').click();
  await page.locator('#color-chips').getByRole('button', { name: 'Dark Blue' }).click();
  await page.locator('#done').click();
  await page.locator('#print-mode').click();
  await expect(page.locator('#spools div')).toHaveCount(3);
  const saved = page.waitForEvent('download');
  await page.locator('#download').click();
  const file = await saved;
  const archive = unzipSync(await readFile(await file.path()));
  const model = strFromU8(archive['3D/3dmodel.model']);
  expect(model.match(/displaycolor="#[A-F0-9]+"/gu)).toEqual([
    'displaycolor="#042F56"',
    'displaycolor="#E8AFCF"',
    'displaycolor="#FFFFFF"',
  ]);
  const settings = strFromU8(archive['Metadata/model_settings.config']);
  expect([...settings.matchAll(/key="extruder" value="(\d+)"/gu)].map((match) => match[1])).toEqual(
    ['1', '1', '2', '3', '1'],
  );
});

test('separate pandas keep their own skin and heart colors in one Orca palette', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('poel.spools', 'on,F4EE2A,000000,00B1B7,EC008C');
  });
  async function exportPanda(colors: string) {
    await page.goto('./poel/#v=1&animal=panda&pattern=hearts&colors=000000,' + colors);
    await page.locator('#print-mode').click();
    await expect(page.locator('#spools div')).toHaveText([
      '1. Basic · Black',
      '3. Basic · Magenta',
      '4. Basic · Yellow',
    ]);
    const saved = page.waitForEvent('download');
    await page.locator('#download').click();
    const files = unzipSync(await readFile(await (await saved).path()));
    expect(JSON.parse(strFromU8(files['Metadata/project_settings.config']))).toMatchObject({
      filament_colour: ['#000000', '#00B1B7', '#EC008C', '#F4EE2A'],
    });
    const settings = strFromU8(files['Metadata/model_settings.config']);
    return [...settings.matchAll(/key="extruder" value="(\d+)"/gu)].map((m) => Number(m[1]));
  }
  expect(await exportPanda('F4EE2A,EC008C')).toEqual([1, 1, 4, 3]);
  expect(await exportPanda('EC008C,F4EE2A')).toEqual([1, 1, 3, 4]);
});

test('the darkest spool stays on the outline when shuffling colors and designs', async ({
  page,
}) => {
  await page.goto(panda + '&colors=FFFFFF,F4EE2A,5E43B7,000000');
  const outline = page.locator('[data-role="Outline"]');
  await expect(outline).toContainText('Jade White');
  await page.locator('#editor [data-stock]').click();
  const stock = page.locator('#stock');
  await stock.getByRole('button', { name: 'Jade White' }).click();
  await stock.getByRole('button', { name: 'Yellow', exact: true }).click();
  await expect(page.locator('#apply-stock')).toBeDisabled();
  await expect(page.locator('#stock-info')).toContainText('Add a dark outline color');
  await stock.getByRole('button', { name: 'Purple', exact: true }).click();
  await expect(page.locator('#stock-info')).toContainText('Purple outline');
  await stock.getByRole('button', { name: 'Black', exact: true }).click();
  await page.locator('#apply-stock').click();
  await expect(outline).toContainText('Black');
  await page.locator('#shuffle-palette').click();
  await expect(outline).toContainText('Black');
  await page.locator('#randomize').click();
  await expect(outline).toContainText('Black');
});

test('personal spools filter the gallery across reloads while shared designs keep their colors', async ({
  page,
}) => {
  await page.goto('./poel/');
  await page.locator('#gallery [data-stock]').click();
  const stock = page.locator('#stock');
  await stock.getByRole('button', { name: 'Black', exact: true }).click();
  await expect(page.locator('#apply-stock')).toBeDisabled();
  await stock.getByRole('button', { name: 'PLA Matte' }).click();
  await stock.getByRole('button', { name: 'Ice Blue' }).click();
  await page.locator('#apply-stock').click();
  await page.reload();
  await page.locator('#regenerate').click();
  const cards = page.locator('#grid a');
  await expect(cards.first()).toBeVisible();
  const hashes = await cards.evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
  for (const hash of hashes) {
    expect(decode(hash)?.colors.slice(0, 2)).toEqual(['000000', 'A3D8E1']);
  }
  await cards.first().click();
  await page.locator('#randomize').click();
  expect(decode(new URL(page.url()).hash)?.colors.slice(0, 2)).toEqual(['000000', 'A3D8E1']);
  await page.goto(panda + '&colors=191A16,FFF6DF,FF779A,FFCE39');
  await expect(page.locator('[data-role="Skin"]')).toContainText('#FFF6DF');
  await page.locator('#editor [data-stock]').click();
  await page.locator('#apply-stock').click();
  await page.locator('[data-role="Skin"]').click();
  await expect(page.locator('#mine')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#color-chips button')).toHaveCount(2);
  await page.locator('#done').click();
  await page.locator('#editor [data-stock]').click();
  await page.locator('#all-colors').click();
  await expect(page.locator('.palettes button')).toHaveCount(12);
  await page.reload();
  await expect(page.locator('.palettes button')).toHaveCount(12);
});
