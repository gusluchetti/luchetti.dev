import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://luchetti.dev',
  integrations: [mdx()],
  // Pages build to /blog.html rather than /blog/index.html, so /cv, /cv.pdf and /cv.docx sit side by side
  // and no URL needs a trailing-slash redirect. The server maps /blog to blog.html (deploy/luchetti.caddy).
  build: { format: 'file' },
  trailingSlash: 'never',
  prefetch: { prefetchAll: true },
});
