import { defineConfig } from '@playwright/test';

import config from './playwright.config';

export default defineConfig({
  ...config,
  testMatch: ['**/release.spec.ts', '**/studio.spec.ts', '**/links.spec.ts'],
  use: { baseURL: config.use?.baseURL, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
