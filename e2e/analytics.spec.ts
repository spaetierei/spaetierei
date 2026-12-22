import { expect, test, type Page } from '@playwright/test';

const site = 'https://spaetierei.github.io/spaetierei/';
const endpoint = 'https://eu.i.posthog.com/i/v0/e/';

// Load the local build under the production origin. Never contact Pages or PostHog.
async function intercept(page: Page, baseURL: string) {
  const events: unknown[] = [];
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = request.url();
    if (url === endpoint) {
      if (request.method() === 'POST') {
        expect(request.headers().referer).toBeUndefined();
        const event: unknown = request.postDataJSON();
        // A 200 from capture does not guarantee cookieless ingestion.
        expect(request.headers()['user-agent']).toBeTruthy();
        expect(event).toMatchObject({
          distinct_id: '$posthog_cookieless',
          properties: {
            $host: new URL(site).hostname,
            $raw_user_agent: request.headers()['user-agent'],
            $cookieless_mode: true,
            $process_person_profile: false,
          },
        });
        events.push(event);
      }
      await route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': 'content-type',
        },
        body: '1',
      });
    } else if (new URL(url).origin === new URL(site).origin) {
      const local = new URL(baseURL);
      local.pathname += new URL(url).pathname.replace(/^\/(?:spaetierei\/)?/u, '');
      const response = await page.request.get(local.href);
      await route.fulfill({ response });
    } else if (url.startsWith(baseURL)) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  return events;
}

// Pageviews and design opens may arrive in either order.
async function expectEvents(
  events: unknown[],
  expected: { event: string; properties: Record<string, string> }[],
) {
  await expect.poll(() => events.length).toBe(expected.length);
  for (const { event, properties } of expected) {
    expect(events).toContainEqual(
      expect.objectContaining({ event, properties: expect.objectContaining(properties) }),
    );
  }
}

test('preview and privacy opt-outs send no analytics', async ({ page, baseURL }) => {
  const events = await intercept(page, baseURL!);
  await page.goto('./poel/#2DQMAAAAqXAEoHi4iLA');
  await page.locator('#next').click();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
  });
  await page.goto(site + 'poel/#2DQMAAAAqXAEoHi4iLA');
  await page.locator('#next').click();
  expect(events).toEqual([]);
});

test('one pageview per page, social attribution and no events for slider or palette changes', async ({
  page,
  baseURL,
}) => {
  const events = await intercept(page, baseURL!);
  await page.goto(
    site + '?utm_source=instagram&utm_medium=social&utm_campaign=launch&email=PRIVATE',
    { referer: 'https://example.com/PRIVATE' },
  );
  if (new URL(baseURL!).pathname === '/') {
    // The local root build links to /poel/ outside the production mount.
    await page.goto(site + 'poel/', { referer: page.url() });
  } else {
    await page.locator('.project').click();
  }
  await page.locator('#grid a').first().click();
  await page.locator('#randomize').click();
  await page.locator('[data-pattern="Hearts"]').click();
  await page.locator('#layout').press('ArrowRight');
  await page.getByRole('button', { name: 'Palette 3', exact: true }).click();
  await page.locator('#next').click();
  await page.locator('#previous').click();
  await page.locator('#print-mode').click();
  await page.locator('#keychain').check();
  await expectEvents(events, [
    { event: '$pageview', properties: { entry: 'workshop', $referring_domain: 'example.com' } },
    { event: '$pageview', properties: { entry: 'gallery', $pathname: '/spaetierei/poel/' } },
    { event: 'poel_opened', properties: { animal: 'frog', source: 'gallery' } },
    { event: 'poel_opened', properties: { animal: 'cat', source: 'picker' } },
  ]);
  for (const event of events) {
    expect(event).toMatchObject({
      properties: {
        utm_source: 'instagram',
        utm_medium: 'social',
        utm_campaign: 'launch',
      },
    });
  }
  expect(JSON.stringify(events)).not.toContain('PRIVATE');
});

test('a shared design, repeated copies and a 3MF cost four events in total', async ({
  page,
  baseURL,
}) => {
  const events = await intercept(page, baseURL!);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (url: string) => {
          document.title = url;
        },
      },
    });
  });
  const hash = '#2DQMAAAAqXAEoHi4iLA';
  await page.goto(site + 'poel/?utm_source=reddit&utm_content=post_2&fbclid=PRIVATE' + hash);
  await page.locator('#copy').click();
  await expect(page).toHaveTitle(site + 'poel/' + hash);
  await page.locator('#copy').click();
  await page.locator('#print-mode').click();
  const download = page.waitForEvent('download');
  await page.locator('#download').click();
  await download;
  await expectEvents(events, [
    {
      event: '$pageview',
      properties: { entry: 'design', $current_url: site + 'poel/', utm_content: 'post_2' },
    },
    { event: 'poel_opened', properties: { animal: 'panda', source: 'link' } },
    { event: 'poel_link_copied', properties: { animal: 'panda', pattern: 'Daisies' } },
    { event: 'poel_3mf_downloaded', properties: { animal: 'panda', pattern: 'Daisies' } },
  ]);
  expect(JSON.stringify(events)).not.toMatch(/PRIVATE|DQMA|seed|width|keychain/u);
});

test('opening a saved design is attributed to the library', async ({ page, baseURL }) => {
  const events = await intercept(page, baseURL!);
  await page.addInitScript(() => {
    localStorage.setItem('poel.saved', '#2DQMAAAAqXAEoHi4iLA');
  });
  await page.goto(site + 'poel/');
  await page.locator('[data-library="saved"]').click();
  await page.locator('#collection a').click();
  await expectEvents(events, [
    { event: '$pageview', properties: {} },
    { event: 'poel_opened', properties: { animal: 'panda', source: 'library' } },
  ]);
});

test('postcard analytics count successful methods once and ignore cancellations', async ({
  page,
  baseURL,
}) => {
  const events = await intercept(page, baseURL!);
  await page.addInitScript(() => {
    let count = 0;
    Object.defineProperty(navigator, 'canShare', { value: () => count < 2 });
    Object.defineProperty(navigator, 'share', {
      value: ({ files, url }: ShareData) => {
        count++;
        if (count === 1) {
          return Promise.reject(new DOMException('Canceled', 'AbortError'));
        }
        document.title = files ? 'sent file' : String(url);
        return Promise.resolve();
      },
    });
  });
  const url = site + 'poel/#2DQMAAAAqXAEoHi4iLA';
  await page.goto(url);
  await page.locator('#share').click();
  const send = page.locator('#send-card');
  await expect(send).toHaveText('Share PNG');
  await send.click();
  await expect(page.locator('#share-status')).toContainText('1080');
  await send.click();
  await expect(page).toHaveTitle('sent file');
  await page.locator('#story-format').click();
  await expect(send).toHaveText('Share link');
  await send.click();
  await expect(page).toHaveTitle(url);
  await send.click();
  const download = page.waitForEvent('download');
  await page.locator('#save-card').click();
  await download;
  await expectEvents(events, [
    { event: '$pageview', properties: {} },
    { event: 'poel_opened', properties: { animal: 'panda' } },
    { event: 'poel_postcard_action', properties: { method: 'share_file', format: 'square' } },
    { event: 'poel_postcard_action', properties: { method: 'share_link', format: 'story' } },
    { event: 'poel_postcard_action', properties: { method: 'download_png', format: 'story' } },
  ]);
  expect(JSON.stringify(events)).not.toContain('DQMA');
});
