import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

for (const path of ['./', './poel/']) {
  test('static metadata and navigation on ' + path, async ({ page }) => {
    const pageResponse = await page.goto(path);
    expect(pageResponse?.headers()['x-robots-tag']).toBeUndefined();
    await expect(page.locator('head meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('h1 svg[aria-hidden="true"]')).toBeVisible();
    const action = path === './' ? '.open' : '#regenerate';
    await expect(page.locator(action + ' svg[aria-hidden="true"]')).toBeVisible();
    const url = new URL(new URL(page.url()).pathname, 'https://spaetierei.github.io');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url.href);
    const base = process.env.SITE_BASE ?? '/';
    await expect(page.locator('.brand')).toHaveAttribute('href', base);
    const assets = new URL(base + '_astro/', url);
    const logo = (await page.locator('.brand img').getAttribute('src'))!;
    expect(logo).toMatch(/\/shop\.[\w-]+\.svg$/u);
    expect(new URL('.', new URL(logo, url)).href).toBe(assets.href);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', logo);
    const width = await page
      .locator('.brand img')
      .evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(width).toBeGreaterThan(0);
    const image = new URL(
      (await page.locator('meta[property="og:image"]').getAttribute('content'))!,
    );
    expect(new URL('.', image).href).toBe(assets.href);
    expect(image.pathname).toMatch(
      path === './' ? /\/share\.[\w-]+\.png$/u : /\/poel-share\.[\w-]+\.png$/u,
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image.href);
    const response = await page.request.get(image.pathname);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/png');
    expect(response.headers()['x-robots-tag']).toBeUndefined();
  });
}

test('Poel credits the artist once in the visible introduction', async ({ page }) => {
  await page.goto('./poel/');
  const credit = page.getByRole('link', { name: '@frog.ur' });
  await expect(credit).toHaveCount(1);
  await expect(credit).toHaveAttribute('href', 'https://www.instagram.com/frog.ur/');
  await expect(page.locator('.origin')).toContainText('he just ate');
  await expect(page.locator('.origin a')).toBeVisible();
  await expect(credit).toHaveCSS('font-weight', '500');
  await expect(page.locator('header')).not.toContainText('About');
});
