import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The shared .env lives at the repository root, one level above `frontend/`.
const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:4000';
  const wsTarget = env.VITE_PROXY_TARGET || 'ws://localhost:4000';

  const proxy = {
    '/api': {
      target: proxyTarget,
      changeOrigin: true,
    },
    '/ws': {
      target: wsTarget,
      ws: true,
    },
  };

  return {
    plugins: [react()],
    envDir,
    server: {
      port: 5173,
      host: '0.0.0.0',
      proxy,
    },
    preview: {
      port: 4173,
      host: '0.0.0.0',
      proxy,
    },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            charts: ['lightweight-charts'],
            vendor: ['react', 'react-dom', 'react-router-dom', 'framer-motion'],
          },
        },
      },
    },
  };
});
