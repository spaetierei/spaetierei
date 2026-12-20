import { defineConfig } from '@playwright/test';

const baseURL = new URL(process.env.SITE_BASE ?? '/', 'http://127.0.0.1:4397').href;
export default defineConfig({
  testDir: './e2e',
  use: { baseURL, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm exec astro preview --host 127.0.0.1 --port 4397 --ignore-lock',
    url: baseURL,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
    },
  ],
});
