import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// jacket page views (INF-3): the tag only goes into a build with JACKET_URL set, so dev sends nothing.
const jacket = (url?: string): Plugin => ({
  name: 'jacket',
  apply: 'build',
  transformIndexHtml: () =>
    url ? [{ tag: 'script', attrs: { defer: true, src: `${url}/s.js` }, injectTo: 'head' }] : [],
});

export default defineConfig(({ mode }) => ({
  // JACKET_URL from the shell or an untracked apps/web/.env.production.local (DEPLOY.md).
  plugins: [react(), tailwindcss(), jacket(loadEnv(mode, process.cwd(), 'JACKET_').JACKET_URL)],
  server: {
    proxy: { '/ws': { target: 'ws://localhost:3001', ws: true } },
  },
}));
