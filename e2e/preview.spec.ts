import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

for (const path of ['./', './poel/']) {
  test('static metadata and navigation on ' + path, async ({ page }) => {
    await page.goto(path);
    const url = new URL(new URL(page.url()).pathname, 'https://spaetierei.github.io');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url.href);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      new URL('share.png', url).href,
    );
    await expect(page.locator('.brand')).toHaveAttribute('href', process.env.SITE_BASE ?? '/');
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow, noimageindex',
    );
  });
}
