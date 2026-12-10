// Builds ../mfj-talent-roles into one self-contained index.html.
// Usage: node build.mjs [path-to-react-project]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { updateStandalone } from './ob-monitoring/integrate.mjs';
import { updateCounsellingStandalone } from './counselling/integrate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const indexPath = join(here, 'index.html');

function writeStandalone(html) {
  // Keep the desktop menu aligned with the page heading without a gap above its background.
  const standalone = updateCounsellingStandalone(updateStandalone(html)).replace(/\.sidebar\{[^}]+\}/g, (rule) =>
    rule.replace('border-start-end-radius:4px;', '')
      .replace('margin-block-start:.75rem;padding:1.25rem .85rem;', 'padding:2rem .85rem 1.25rem;'));
  writeFileSync(indexPath, standalone);
  console.log(`index.html written (${(Buffer.byteLength(standalone) / 1024).toFixed(0)} KB)`);
}

if (process.argv[2] === '--standalone') {
  writeStandalone(readFileSync(indexPath, 'utf8'));
  process.exit(0);
}
const source = resolve(process.argv[2] ?? join(here, '../mfj-talent-roles'));
if (!existsSync(join(source, 'node_modules/vite'))) {
  throw new Error(`React project not found or not installed: ${source}\nRun "npm install" in it first.`);
}

// Vite and the React plugin come from the React project, so this folder needs no packages.
const load = (name) => import(pathToFileURL(createRequire(join(source, 'package.json')).resolve(name)).href);
const { build } = await load('vite');
const { default: react } = await load('@vitejs/plugin-react');

// A page opened from disk has no server to answer /app/... URLs, so routes move behind "#".
let routerSwapped = false;
const useHashRouter = {
  name: 'use-hash-router',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/main.tsx') || !code.includes('BrowserRouter')) return;
    routerSwapped = true;
    return code.replaceAll('BrowserRouter', 'HashRouter');
  },
};

const result = await build({
  root: source,
  configFile: false,
  logLevel: 'warn',
  plugins: [useHashRouter, react()],
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: () => true, // fonts become data URIs inside the CSS
  },
});

const output = [result].flat().flatMap((r) => r.output);
const chunks = output.filter((o) => o.type === 'chunk');
const styles = output.filter((o) => o.fileName.endsWith('.css'));
const extra = output.filter((o) => o.type === 'asset' && !o.fileName.endsWith('.css') && !o.fileName.endsWith('.html'));
if (!routerSwapped) throw new Error('BrowserRouter was not found in src/main.tsx.');
if (chunks.length !== 1 || extra.length) {
  throw new Error(`Expected one script and no loose files, got: ${output.map((o) => o.fileName).join(', ')}`);
}

const js = chunks[0].code.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\!--');
const css = styles.map((s) => s.source).join('\n').replace(/<\/(style)/gi, '<\\/$1');
const title = readFileSync(join(source, 'index.html'), 'utf8').match(/<title>(.*?)<\/title>/)[1];

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="favicon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript>This demo needs JavaScript.</noscript>
    <script type="module">${js}</script>
  </body>
</html>
`;
writeStandalone(html);
