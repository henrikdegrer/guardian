// Builds only the page for trying the lessons. It does not go into the app.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  root: import.meta.dirname, base: './', plugins: [react()], publicDir: resolve(import.meta.dirname, 'public'),
  build: { outDir: process.env.OUT, emptyOutDir: true, target: 'safari17', rolldownOptions: { input: resolve(import.meta.dirname, 'try.html') } },
});
