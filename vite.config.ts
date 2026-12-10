import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      // External /registerSW.js, so the CSP needs no inline-script allowance.
      injectRegister: 'script',
      // injectRegister 'script' skips the autoUpdate skipWaiting/clientsClaim defaults; without them an
      // iOS home-screen PWA (suspended, rarely closed) would keep serving the old build.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Launch images are only read by iOS at install time; ~360 KB not worth caching for offline.
        globIgnores: ['**/node_modules/**/*', 'splash/**'],
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        id: '/',
        name: 'Travocket',
        short_name: 'Travocket',
        display: 'standalone',
        start_url: '/',
        background_color: '#f2f9fe', // --color-bg (light)
        theme_color: '#f2f9fe', // matches the light theme-color meta in index.html
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
