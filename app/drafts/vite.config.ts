// Builds the three layout drafts into docs/drafts, where GitHub Pages shows them.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const root = import.meta.dirname;
// The test page of the kit is not published. PAGES=a builds one draft only, OUT chooses another folder.
const pages = process.env.PAGES?.split(',') ?? ['index', 'a', 'b', 'c'];
export default defineConfig({
  root,
  base: './',
  plugins: [react()],
  build: {
    outDir: resolve(root, process.env.OUT ?? '../../docs/drafts'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: Object.fromEntries(pages.map((name) => [name, resolve(root, `${name}.html`)])) },
  },
});
