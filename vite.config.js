import { defineConfig } from 'vite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Load .env (SITE_URL, WHATSAPP_NUMBER, ADMIN_KEY…) for the dev server and build.
if (existsSync('.env')) process.loadEnvFile('.env');

// Public URL used for canonical links, Open Graph and the sitemap.
// On Vercel it is picked up automatically; otherwise set SITE_URL.
const siteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://noorgrid.vercel.app')
).replace(/\/$/, '');

const whatsapp = process.env.WHATSAPP_NUMBER || '923001234567';

function seoAndApi() {
  return {
    name: 'noorgrid-seo-and-api',
    // In dev, serve the Express API from the same Vite server (one command: npm run dev).
    async configureServer(server) {
      const { default: app } = await import('./server/app.js');
      server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? app(req, res) : next()));
    },
    transformIndexHtml(html) {
      return html.replaceAll('__SITE_URL__', siteUrl).replaceAll('__WHATSAPP__', whatsapp);
    },
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteUrl}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>
`,
      });
    },
  };
}

export default defineConfig({
  plugins: [seoAndApi()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 600, // three.js is lazy-loaded after the page text
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
});
