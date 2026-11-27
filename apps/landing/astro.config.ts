import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { defaultLocale, locales } from './src/i18n/config';

export default defineConfig({
  site: 'https://nosebridge.dev',
  // Plain static files, served from Azure like the docs.
  output: 'static',
  // English lives at `/`; every other locale gets a prefix (`/de/`, `/ja/`…).
  // Add a locale in src/i18n/config.ts and a dictionary in src/i18n/locales.
  i18n: {
    defaultLocale,
    locales: [...locales],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    react(),
    sitemap({
      i18n: {
        defaultLocale,
        locales: Object.fromEntries(locales.map((l) => [l, l])),
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
});
