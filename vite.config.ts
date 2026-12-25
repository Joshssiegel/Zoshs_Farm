import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** The page background, so the splash screen and system bars match the game. */
const BACKGROUND = '#1d2150';

export default defineConfig({
  // Relative asset paths, so the build works from a GitHub Pages subpath.
  base: './',
  // Shared farms, if `npm run dev:farms` is running beside this.
  server: { proxy: { '/farms': { target: 'http://127.0.0.1:8787', ws: true } } },
  plugins: [
    // Builds only: there is no service worker under `npm run dev`.
    VitePWA({
      // A new version waits until `src/pwa.ts` says a reload would not interrupt anything.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: "Zosh's Farm",
        short_name: "Zosh's Farm",
        description: 'A cozy pixel valley: fish, befriend birds and build a home.',
        display: 'standalone',
        orientation: 'any',
        theme_color: BACKGROUND,
        background_color: BACKGROUND,
        // Relative to the manifest, so any subpath works.
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      includeManifestIcons: false,
      workbox: {
        // The manifest is added by the plugin, and the icons by this list.
        globPatterns: ['**/*.{html,js,css,png}'],
        // Control the page from the first visit, so it works offline without a reload.
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
