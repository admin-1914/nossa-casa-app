import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // GitHub Pages serves the site under /finance-dashboard/
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    // Mantém os módulos internos do Firebase na mesma instância do SDK.
    alias: {
      '@firebase/app': fileURLToPath(
        new URL('./node_modules/@firebase/app/dist/esm/index.esm.js', import.meta.url),
      ),
      '@firebase/auth': fileURLToPath(
        new URL('./node_modules/@firebase/auth/dist/esm/index.js', import.meta.url),
      ),
    },
    dedupe: ['firebase', '@firebase/app', '@firebase/auth'],
  },
  build: { chunkSizeWarningLimit: 800 },
});
