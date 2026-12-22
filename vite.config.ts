import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const base = process.env.VITE_BASE_PATH ?? (command === 'build' ? './' : '/');

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icons/icon.svg'],
        manifest: {
          name: 'Kneipe — Offline Skat',
          short_name: 'Kneipe',
          description: 'Open-Source Offline-Skat nach ISkO mit Deutschem Blatt und lokaler KI.',
          lang: 'de',
          theme_color: '#143326',
          background_color: '#0e241b',
          display: 'standalone',
          orientation: 'any',
          icons: [
            {
              src: 'icons/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          navigateFallback: 'index.html',
        },
      }),
    ],
    worker: {
      format: 'es',
    },
  };
});
