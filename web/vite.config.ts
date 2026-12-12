import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The SPA talks to /api; both dev and preview proxy it to the Express server. */
const proxy = {
  '/api': {
    target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:4000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
