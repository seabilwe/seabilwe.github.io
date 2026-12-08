// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://seabilwe.github.io',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // The site's own CSS and JS live in public/ and are served as they are.
  compressHTML: false,
});
