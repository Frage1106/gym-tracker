import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative Pfade: die App läuft auf jeder Adresse, auch in einem Unterordner.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['symbol-64.png', 'symbol-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Gym Tracker',
        short_name: 'Gym Tracker',
        description: 'Trainingsplan, Sätze und Fortschritt',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1f2123',
        theme_color: '#1f2123',
        icons: [
          { src: 'symbol-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'symbol-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'symbol-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
