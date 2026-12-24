// Turns a build of the app into a preview that can stand beside the real app on the same site.
//
//   node tools/preview.mjs <built folder> <folder for the preview>
//
// A browser keeps what a page stores by site, not by folder, so a second copy of the app on the same site would
// read and write the practice record of the real one. The preview therefore gets names of its own for everything
// it stores (settings and practice, the songs someone adds, the files kept for use without a connection), a word
// beside its name so that the two cannot be mistaken, and a name of its own on the Home Screen.
// tools/tests/preview.js checks that the two really leave each other alone.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OLD = 'guitair'; // how the app's storage is named, from the time when it was called GuitAIr
const NEW = 'musicai-preview';
const MARK = 'preview.css'; // the file by which a folder is known to be a preview made here

const [from, to] = process.argv.slice(2).map((folder) => resolve(folder));
if (!from || !to) throw new Error('use: node tools/preview.mjs <built folder> <folder for the preview>');
if (!existsSync(join(from, 'index.html')) || !existsSync(join(from, 'sw.js'))) throw new Error(`${from} is not a build of the app`);
if (existsSync(join(from, MARK))) throw new Error(`${from} is a preview already`);
// Only a folder that this tool made is emptied.
if (existsSync(to) && readdirSync(to).length && !existsSync(join(to, MARK))) throw new Error(`${to} holds something else; it is left alone`);

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });

const read = (name) => readFileSync(join(to, name), 'utf8');
const write = (name, text) => writeFileSync(join(to, name), text);
const change = (name, steps) => {
  let text = read(name);
  for (const [what, by] of steps) {
    const next = text.replaceAll(what, by);
    if (next === text) throw new Error(`${name}: "${what}" was not found`);
    text = next;
  }
  write(name, text);
};
const names = (folder = '') => readdirSync(join(to, folder), { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? names(join(folder, item.name)) : [join(folder, item.name)]));
const isText = (name) => /\.(js|css|html|webmanifest|svg|txt)$/.test(name);

// 1. Names of its own for everything it stores.
const html = read('index.html');
const entry = /<script type="module"[^>]* src="\.\/(assets\/[^"]+\.js)"/.exec(html)?.[1];
if (!entry) throw new Error('index.html names no script');
for (const name of [entry, 'look.js', 'sw.js']) change(name, [[OLD, NEW]]);
const left = names().filter((name) => isText(name) && read(name).includes(OLD));
if (left.length) throw new Error(`still named as the real app in: ${left.join(', ')}`);

// 2. A word beside the name on every page that shows it, and a name of its own in the tab and on the Home Screen.
write(MARK, [
  '/* Only in the preview: a word beside the name, so that it is not mistaken for the real app. */',
  ".wordmark::after { content: 'preview'; margin-left: 0.5em; padding: 0.12em 0.5em 0.16em; border: 1.5px solid currentColor; border-radius: 999px; font: 600 0.5em/1 Inter, system-ui, sans-serif; letter-spacing: 0.06em; text-transform: uppercase; vertical-align: 0.28em; opacity: 0.72; }",
  '',
].join('\n'));
change('index.html', [
  ['<title>MusicAI</title>', '<title>MusicAI preview</title>'],
  ['<meta name="apple-mobile-web-app-title" content="MusicAI">', '<meta name="apple-mobile-web-app-title" content="Preview">'],
  ['</head>', `  <link rel="stylesheet" href="./${MARK}">\n</head>`],
]);
change('manifest.webmanifest', [['"name": "MusicAI"', '"name": "MusicAI preview"'], ['"short_name": "MusicAI"', '"short_name": "Preview"']]);

// 3. The script was changed, so it gets a new name: a stored copy under the old name can then never be taken for it.
const stamp = (text) => createHash('sha256').update(text).digest('base64url').replace(/[-_]/g, '').slice(0, 8);
const renamed = entry.replace(/-[A-Za-z0-9_-]{8}\.js$/, `-${stamp(read(entry))}.js`);
if (renamed === entry) throw new Error(`${entry} has no stamp in its name`);
renameSync(join(to, entry), join(to, renamed));
const [before, after] = [entry, renamed].map((name) => name.split('/').pop());
for (const name of names().filter(isText)) if (read(name).includes(before)) write(name, read(name).replaceAll(before, after));

// 4. The list of files to keep for use without a connection, and a name for that store made from what is in them.
const sw = read('sw.js');
const listed = /const FILES = (\[[^\]]*\]);/.exec(sw);
const cache = new RegExp(`'${NEW}-[0-9a-f]{10}'`).exec(sw);
if (!listed || !cache) throw new Error('sw.js is not stamped as expected');
const files = [...new Set([...JSON.parse(listed[1]), MARK])].sort();
const missing = files.filter((name) => !existsSync(join(to, name)));
if (missing.length) throw new Error(`sw.js lists files that are not there: ${missing.join(', ')}`);
const hash = createHash('sha256');
for (const name of files) hash.update(name).update(readFileSync(join(to, name)));
write('sw.js', sw.replace(listed[0], `const FILES = ${JSON.stringify(files)};`).replace(cache[0], `'${NEW}-${hash.digest('hex').slice(0, 10)}'`));

// 5. What the page loads must be there.
for (const [, path] of read('index.html').matchAll(/(?:src|href)="\.?\/?([^"#:]+)"/g)) if (!existsSync(join(to, path))) throw new Error(`index.html names ${path}, which is not there`);

console.log(`preview in ${to}: ${names().length} files, stored under "${NEW}", script ${after}, ${/'musicai-preview-[0-9a-f]{10}'/.exec(read('sw.js'))[0]}`);
