import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

import { encode } from '../src/projects/poel/links';
import { defaults } from '../src/projects/poel/model';

test('print saved designs, split colors, keep copies and keychains across reloads', async ({
  page,
}) => {
  const hashes = ['F4EE2A', 'EC008C', '00B1B7', 'FFFFFF'].map((color) =>
    encode({ ...defaults('Solid'), animal: 'panda', colors: ['000000', color] }),
  );
  await page.goto('./poel/');
  await page.evaluate((links) => {
    localStorage.setItem('poel.saved', links.join(','));
  }, hashes);
  await page.reload();
  await page.locator('[data-library="saved"]').click();
  await page.locator('#plates').click();
  const rows = page.locator('.plate-queue .plate-row');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('.plate-saved .plate-row')).toHaveCount(4);
  await page.getByRole('button', { name: 'Add all' }).click();
  await expect(rows).toHaveCount(4);
  const files = page.locator('.plate-results button');
  await expect(files).toHaveCount(2);
  await rows
    .last()
    .getByRole('button', { name: /^Remove /u })
    .click();
  await expect(rows).toHaveCount(3);
  await expect(files).toHaveCount(1);
  await rows
    .first()
    .getByRole('button', { name: /1 copy/u })
    .click();
  await rows.first().getByLabel('Copies').fill('2');
  await rows.first().getByLabel('Keychain').check();
  await rows.first().getByLabel('Width').fill('300');
  await expect(files).toHaveCount(0);
  await rows.first().getByLabel('Width').fill('50');
  await expect(page.locator('.plate-map > svg')).toHaveCount(4);
  const saved = page.waitForEvent('download');
  await files.click();
  const download = await saved;
  expect(download.suggestedFilename()).toBe('poel-plate-1.3mf');
  const data = unzipSync(await readFile(await download.path()));
  expect(strFromU8(data['3D/3dmodel.model']).match(/<item /gu)).toHaveLength(4);
  expect(JSON.parse(strFromU8(data['Metadata/project_settings.config']))).toMatchObject({
    filament_colour: ['#000000', '#00B1B7', '#EC008C', '#F4EE2A'],
  });
  await page.reload();
  await page.locator('[data-library="saved"]').click();
  await page.locator('#plates').click();
  await expect(rows).toHaveCount(3);
  await expect(page.locator('.plate-saved')).not.toBeVisible();
  await rows
    .first()
    .getByRole('button', { name: /2 copies · 50 mm · Keychain/u })
    .click();
  await expect(rows.first().getByLabel('Width')).toHaveValue('50');
  await expect(rows.first().getByLabel('Copies')).toHaveValue('2');
  await expect(rows.first().getByLabel('Keychain')).toBeChecked();
  await expect(page.locator('.plate-map > svg')).toHaveCount(4);
  await rows
    .first()
    .getByRole('button', { name: /^Remove /u })
    .click();
  await expect(rows).toHaveCount(2);
  await expect(page.locator('.plate-map > svg')).toHaveCount(2);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(rows).toHaveCount(0);
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  await undo.click();
  await expect(rows).toHaveCount(2);
  await undo.click();
  await expect(rows.first().getByLabel('Width')).toHaveValue('50');
  await expect(rows.first().getByLabel('Copies')).toHaveValue('2');
  await expect(rows.first().getByLabel('Keychain')).toBeChecked();
  await expect(page.locator('.plate-map > svg')).toHaveCount(4);
  await page.getByText('Add from Saved (1)').click();
  await page.locator('.plate-saved').getByRole('button', { name: /^Add /u }).click();
  await expect(rows).toHaveCount(4);
  await expect(files).toHaveCount(2);
  await page.locator('#saved').click();
  await expect(page.locator('#collection a')).toHaveCount(4);
});

test('Print plate is visible in both modes and can collect unsaved designs', async ({ page }) => {
  await page.goto('./poel/#2DQMAAAAqXAEoHi4iLA');
  const plate = page.getByRole('button', { name: /^Print plate/u });
  await expect(plate).toBeInViewport({ ratio: 1 });
  await plate.click();
  const current = page.locator('.plate-current');
  await expect(current).toContainText('Current');
  const add = current.getByRole('button', { name: /^Add /u });
  await add.click();
  await expect(page.locator('.plate-map > svg')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(plate).toContainText('(1)');
  await expect(page.locator('#favorite')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#next').click();
  await page.locator('#print-mode').click();
  await expect(plate).toBeInViewport({ ratio: 1 });
  await plate.click();
  await expect(add).toBeVisible();
  await expect(page.locator('.plate-map > svg')).toHaveCount(1);
  await add.click();
  await expect(page.locator('.plate-map > svg')).toHaveCount(2);
  await page.reload();
  await expect(plate).toContainText('(2)');
  await page.locator('#favorite').click();
  await plate.click();
  await expect(page.locator('.plate-row')).toHaveCount(2);
  const queued = page.locator('.plate-queue .plate-row');
  await expect(queued).toHaveCount(2);
  await queued
    .last()
    .getByRole('button', { name: /^Remove /u })
    .click();
  await expect(queued).toHaveCount(1);
  await expect(page.locator('.plate-saved .plate-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(queued).toHaveCount(0);
  await expect(add).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(plate).toHaveText('Print plate');
  await expect(page.locator('#favorite')).toHaveAttribute('aria-pressed', 'true');
});
