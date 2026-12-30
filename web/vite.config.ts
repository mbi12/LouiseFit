import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Written into the bundle so the app can say which build it is running. When a
// phone is stuck on an old copy there is otherwise no way to tell from here.
const build = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7) || 'dev';

export default defineConfig({
  define: {
    __BUILD__: JSON.stringify(build),
  },
  // Transpile for a Safari older than the newest: optional chaining, nullish
  // coalescing and class fields are a parse error on iOS 13, and a parse error
  // is a blank page with nothing to tap. The extra bytes are worth it.
  build: {
    target: 'safari13',
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-180.png', 'favicon.png'],
      manifest: {
        // `id` and `lang` are what an installed web app on iOS 16.4+ reads to
        // decide it is its own app rather than a bookmark.
        id: '/',
        lang: 'en',
        name: 'LouiseFit',
        short_name: 'LouiseFit',
        description: 'Study and training tracker for students and young athletes.',
        theme_color: '#fdeef4',
        background_color: '#fdeef4',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
        // A deploy must not leave a phone running an index.html whose scripts
        // have already been replaced: that is a blank screen with no way out.
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: '/index.html',
        // Pages go to the network first and only fall back to the cached copy
        // offline. Serving a cached index.html whose scripts a later deploy has
        // already replaced is a blank screen, and a blank screen on a phone is
        // not something she can fix.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'louisefit-pages',
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true, allowedHosts: true },
});
