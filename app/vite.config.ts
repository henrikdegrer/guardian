import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const root = import.meta.dirname;
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string; dependencies: Record<string, string> };
// OUT names another folder, to try a build without publishing it.
const outDir = process.env.OUT ? resolve(process.env.OUT) : resolve(root, '../docs/app');

// The built page may load only its own files and may talk only to Anthropic. The API key is kept
// in this page's storage, so nothing else gets a way in or out.
const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self' https://api.anthropic.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function contentPolicy(): Plugin {
  return {
    name: 'musicai-content-policy',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${POLICY}">`),
  };
}

// The licences of the libraries and fonts that are built into the app go out with it, as their terms ask.
function notices(): Plugin {
  return {
    name: 'musicai-notices',
    apply: 'build',
    generateBundle(_options, bundle) {
      // The fonts come in through the stylesheet, so they are named here; the rest is read from the built code.
      const names = new Set(Object.keys(pkg.dependencies).filter((name) => name.startsWith('@fontsource')));
      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk') continue;
        for (const id of item.moduleIds) {
          const path = id.replaceAll('\\', '/');
          const at = path.lastIndexOf('node_modules/');
          if (at < 0) continue;
          const parts = path.slice(at + 'node_modules/'.length).split('/');
          names.add(parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0]);
        }
      }
      const sections = [...names].sort().map((name) => {
        const folder = resolve(root, 'node_modules', name);
        const info = JSON.parse(readFileSync(resolve(folder, 'package.json'), 'utf8')) as { version: string; license?: string };
        const texts = readdirSync(folder).filter((file) => /^licen[cs]e/i.test(file)).sort().map((file) => readFileSync(resolve(folder, file), 'utf8').trim());
        return `${'='.repeat(40)}\n${name} ${info.version} (${info.license ?? 'see below'})\n${'='.repeat(40)}\n\n${texts.join('\n\n')}\n`;
      });
      // The piano's recordings and the typeface of its words have a text of their own.
      const piano = readFileSync(resolve(root, 'src/piano/NOTICE.txt'), 'utf8');
      const source = `MusicAI is built with these open-source libraries and fonts. Their licences follow.\n\n${sections.join('\n')}\n${piano}`;
      this.emitFile({ type: 'asset', fileName: 'third-party-licenses.txt', source });
    },
  };
}

// Tells the service worker which files make up this build, and names its cache after their contents. The name keeps its
// beginning from the time when the app was called GuitAIr, because that is how the old caches are found and cleared.
// A new build gets a new cache; the same build always gives the same sw.js.
function stampServiceWorker(): Plugin {
  return {
    name: 'musicai-stamp-service-worker',
    apply: 'build',
    writeBundle(_options, bundle) {
      const extras = readdirSync(resolve(root, 'public')).filter((name) => name !== 'sw.js' && !name.endsWith('.png'));
      const files = [...Object.keys(bundle), ...extras].sort();
      const hash = createHash('sha256');
      for (const name of files) hash.update(name).update(readFileSync(resolve(outDir, name)));
      const file = resolve(outDir, 'sw.js');
      const source = readFileSync(file, 'utf8');
      const stamped = source.replace("'guitair-dev'", `'guitair-${hash.digest('hex').slice(0, 10)}'`).replace('const FILES = [];', `const FILES = ${JSON.stringify(files)};`);
      if (stamped === source || !stamped.includes('const FILES = ["')) throw new Error('sw.js could not be stamped');
      writeFileSync(file, stamped);
    },
  };
}

// The built app goes to docs/app, which GitHub Pages serves. Relative paths, so it works in any folder.
export default defineConfig({
  base: './',
  plugins: [react(), contentPolicy(), notices(), stampServiceWorker()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // One file of about 2 MB (530 kB zipped), most of it the Claude SDK, the library that draws notes and the drawings. The service worker stores it after the first visit.
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2200 },
});
