import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The bundle is served by Express (and Vercel) from /app/, next to the static
// marketing site, so the base path and output directory are both fixed.
export default defineConfig({
  base: '/app/',
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: '../public/app',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/assets': 'http://localhost:3000',
    },
  },
});
