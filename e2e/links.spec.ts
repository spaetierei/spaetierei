import { expect, test } from '@playwright/test';

import { decode } from '../src/projects/poel/links';

test('a legacy eyelet works until reload while the selected design survives', async ({ page }) => {
  await page.goto(
    './poel/#v=1&pattern=hearts&seed=42&layout=8&colors=191A16,FF83AC,E53539&keychain=222',
  );
  const picker = page.getByRole('combobox', { name: 'Animal' });
  await expect(picker).toHaveValue('frog');
  const preview = page.locator('#preview svg');
  const frog = await preview.innerHTML();
  await page.getByRole('button', { name: 'Previous animal' }).click();
  await expect(picker).toHaveValue('pig');
  await page.getByRole('button', { name: 'Next animal' }).click();
  expect(await preview.innerHTML()).toEqual(frog);
  await picker.selectOption('rat');
  const rat = await preview.innerHTML();
  expect(rat).not.toEqual(frog);
  await page.locator('#print-mode').click();
  await expect(page.locator('#keychain')).toBeChecked();
  await expect(page.locator('#position')).toHaveValue('222');
  await page.reload();
  await expect(picker).toHaveValue('rat');
  expect(await preview.innerHTML()).toBe(rat);
  expect(decode(new URL(page.url()).hash)).toMatchObject({
    animal: 'rat',
    pattern: 'Hearts',
    layout: 8,
    keychain: false,
    colors: ['191A16', 'FF83AC', 'E53539'],
  });
  await page.getByRole('button', { name: '3D print' }).click();
  await expect(page.locator('#keychain')).not.toBeChecked();
  await expect(page.locator('#position')).toHaveValue('310');
  const saved = page.waitForEvent('download');
  await page.locator('#download').click();
  expect((await saved).suggestedFilename()).toBe('poel-rat-hearts-40mm.3mf');
});

test('Randomize changes the design, keeps the animal and print setup, and shares the result', async ({
  page,
}) => {
  await page.goto('./poel/#2DQMAAAAqXAEoHi4iLA');
  await page.locator('#print-mode').click();
  await page.locator('#width').fill('45');
  await page.locator('#keychain').check();
  await page.locator('#design-mode').click();

  const randomize = page.getByRole('button', { name: 'Randomize' });
  const preview = page.locator('#preview svg');
  const readDesign = () => decode(new URL(page.url()).hash)!;
  async function roll() {
    const previous = readDesign();
    await randomize.click();
    const next = readDesign();
    expect(next.animal).toBe('panda');
    expect(next.pattern).not.toBe(previous.pattern);
    expect(next.colors[1]).not.toBe(previous.colors[1]);
    await expect(page.locator('[data-pattern][aria-pressed=true]')).toHaveText(next.pattern);
  }
  await roll();
  await roll();
  await roll();
  const drawing = await preview.innerHTML();
  await page.locator('#print-mode').click();
  await expect(page.locator('#width')).toHaveValue('45');
  await expect(page.locator('#keychain')).toBeChecked();
  await page.reload();
  await expect(page.locator('#design-mode')).toHaveAttribute('aria-pressed', 'true');
  expect(await preview.innerHTML()).toEqual(drawing);
});

test('print adjustments survive mode changes and reset on reload or sharing', async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  context.on('request', (request) => {
    requests.push(request.url());
  });
  // Exercise the copy fallback without relying on system clipboard permissions.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await page.goto('./poel/#2DQMAAAAqXAEoHi4iLA');
  const preview = page.locator('#preview svg');
  const original = await preview.innerHTML();
  const url = page.url();
  await page.locator('#print-mode').click();
  await page.locator('#width').fill('20');
  await page.locator('#keychain').check();
  await page.locator('#layers').selectOption('3');
  const printed = await preview.innerHTML();
  expect(printed).not.toEqual(original);
  expect(page.url()).toBe(url);
  await page.getByRole('button', { name: 'Copy design link' }).click();
  await expect(page.locator('#manual')).toHaveValue(url);
  await page.locator('#design-mode').click();
  expect(await preview.innerHTML()).toEqual(original);
  await page.locator('#print-mode').click();
  await expect(page.locator('#width')).toHaveValue('20');
  await expect(page.locator('#layers')).toHaveValue('3');
  await expect(page.locator('#keychain')).toBeChecked();
  expect(await preview.innerHTML()).toEqual(printed);
  await page.reload();
  await expect(page.locator('#design-mode')).toHaveAttribute('aria-pressed', 'true');
  expect(await preview.innerHTML()).toEqual(original);
  await page.locator('#print-mode').click();
  await expect(page.locator('#width')).toHaveValue('40');
  await expect(page.locator('#layers')).toHaveValue('2');
  await expect(page.locator('#keychain')).not.toBeChecked();
  const friend = await context.newPage();
  await friend.goto(page.url());
  await expect(friend.locator('#design-mode')).toHaveAttribute('aria-pressed', 'true');
  expect(await friend.locator('#preview svg').innerHTML()).toEqual(original);
  await friend.locator('#print-mode').click();
  await expect(friend.locator('#width')).toHaveValue('40');
  await expect(friend.locator('#keychain')).not.toBeChecked();
  await expect(friend.locator('#layers')).toHaveValue('2');
  expect(requests.join(' ')).not.toMatch(/\/(?:legacy|print|three-mf)\.[^/]+\.js/u);
});

test('the poel logo opens the top of the same gallery and Back restores the design', async ({
  page,
}) => {
  await page.goto('./poel/?utm_source=test');
  const gallery = page.url();
  const logo = page.getByRole('link', { name: 'poel', exact: true });
  await expect(logo).toHaveAttribute('href', new URL(gallery).pathname);
  const last = page.locator('#grid a').last();
  await expect(last).toBeAttached();
  const original = await last.getAttribute('href');
  await last.click();
  await page.locator('#randomize').click();
  const design = page.url();
  await logo.click();
  await expect(page).toHaveURL(gallery);
  await expect(page.locator('#gallery')).toBeVisible();
  await expect(page.locator('header')).toBeInViewport({ ratio: 1 });
  expect(await last.getAttribute('href')).toBe(original);
  await page.goBack();
  await expect(page).toHaveURL(design);
  await expect(page.locator('#preview svg')).toBeVisible();
});

test('the poel logo also works from a direct design link', async ({ page }) => {
  await page.goto('./poel/#2AQIxFOsIVQEoAAsX');
  await page.locator('#print-mode').click();
  await page.getByRole('link', { name: 'poel', exact: true }).press('Enter');
  await expect(page).toHaveURL('./poel/');
  await expect(page.locator('#grid a').first()).toBeVisible();
});
