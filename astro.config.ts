import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://spaetierei.github.io',
  base: process.env.SITE_BASE ?? '/',
  output: 'static',
  build: { inlineStylesheets: 'always' },
  // Keep the animal drawings cacheable across editor changes.
  vite: {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'animals', test: /poel\/geometry\/(animals|friends|berlin)\.ts$/u }],
          },
        },
      },
    },
  },
  devToolbar: { enabled: false },
});
