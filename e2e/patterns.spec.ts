import { expect, test } from '@playwright/test';

test('the panda can switch flower counts and restore three daisies from a link', async ({
  page,
}) => {
  await page.goto('./poel/#v=1&animal=panda&pattern=daisies&size=30&seed=42&scale=100');
  const layout = page.locator('#layout');
  const preview = page.locator('#preview svg');
  const count = async () => {
    const centers = await preview.locator('path').last().getAttribute('d');
    return centers?.match(/M/gu)?.length;
  };
  expect(await count()).toBe(3);
  await layout.press('ArrowRight');
  expect(await count()).toBe(4);
  await layout.press('ArrowRight');
  expect(await count()).toBe(2);
  await layout.press('ArrowRight');
  expect(await count()).toBe(3);
  const selected = await preview.innerHTML();
  await page.reload();
  await expect(layout).toHaveValue('4');
  expect(await preview.innerHTML()).toEqual(selected);
});

test('switching patterns preserves custom inks and recoloring keeps the same drawing', async ({
  page,
}) => {
  await page.goto('./poel/#v=1&pattern=daisies&seed=42');
  const preview = page.locator('#preview svg');
  await expect(preview).toBeVisible();
  const original = await preview.elementHandle();
  await page.getByRole('button', { name: 'Palette 2', exact: true }).click();
  async function setCustom(role: string, value: string) {
    await page.locator('[data-role="' + role + '"]').click();
    await page.getByRole('button', { name: 'Custom', exact: true }).click();
    await page.locator('#custom-color').fill(value);
    await page.getByRole('button', { name: 'Done' }).click();
  }
  await setCustom('Pattern', '#194f4c');
  await setCustom('Center', '#ffec5a');
  expect(await original.evaluate((el) => el.isConnected)).toBe(true);
  const colors = () =>
    preview.locator('path').evaluateAll((paths) => paths.map((path) => path.getAttribute('fill')));
  const inks = await colors();
  expect(inks.slice(2)).toEqual(['#194F4C', '#FFEC5A']);
  await page.locator('[data-pattern="Solid"]').click();
  expect(await colors()).toEqual(inks.slice(0, 2));
  await page.locator('[data-pattern="Daisies"]').click();
  expect(await colors()).toEqual(inks);
  await page.reload();
  await expect(preview).toBeVisible();
  expect(await colors()).toEqual(inks);
});
