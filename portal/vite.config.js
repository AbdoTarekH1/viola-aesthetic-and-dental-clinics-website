import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const portalRoot = fileURLToPath(new URL('.', import.meta.url));

// The bundle is served by Express (and Vercel) from /app/, next to the static
// marketing site, so the base path and output directory are both fixed.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, portalRoot, '');
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3000';

  return {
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
        '/api': proxyTarget,
        '/assets': proxyTarget,
      },
    },
  };
});
