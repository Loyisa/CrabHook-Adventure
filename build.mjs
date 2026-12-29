import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build, transform } from 'esbuild';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const styleSrc = fs.readFileSync('./src/style.css', 'utf8');
const { code: minCss } = await transform(styleSrc, { loader: 'css', minify: true });

const distDir = path.resolve('./dist');
fs.mkdirSync(distDir, { recursive: true });

const compactLanguages = {
  name: 'compact-languages',
  setup(b) {
    const read = file => JSON.parse(fs.readFileSync(path.join('src/lang', file), 'utf8'));
    const keys = Object.keys(read('zh_CN.json'));
    b.onLoad({ filter: /[\\/]lang[\\/](?:zh_TW|zh_HK|en_US)\.json$/ }, ({ path: file }) => {
      const name = path.basename(file);
      const dict = read(name);
      const parent = name === 'zh_HK.json' ? 'zh_TW.json' : 'zh_CN.json';
      const base = read(parent);
      if (Object.keys(dict).length !== keys.length || keys.some(k => typeof dict[k] !== 'string')) {
        throw new Error('Mismatched locale keys in ' + name);
      }
      const values = keys.map(k => dict[k] === base[k] ? null : dict[k]);
      return {
        loader: 'js',
        contents: `import base from './${parent}' with { type: 'json' };
          const values = ${JSON.stringify(values)};
          export default Object.fromEntries(Object.keys(base).map((key, i) => [key, values[i] ?? base[key]]));`,
      };
    });
  },
};

const compactTemplatePlugin = {
  name: 'compact-template',
  setup(b) {
    b.onLoad({ filter: /[\\/]ui[\\/]template\.js$/ }, async args => {
      const src = await fs.promises.readFile(args.path, 'utf8');
      const compacted = src.replace(
        /(return\s*`)([\s\S]*?)(`;)/,
        (_, head, html, tail) => head + html.replace(/>\s+</g, '><').replace(/\s*\r?\n\s*/g, '') + tail
      );
      return { contents: compacted, loader: 'js' };
    });
  },
};

const readableBanner = `/*
 * CrabHook Adventure v${pkg.version} - Multilingual trainer for Fishing Crab Adventure (https://cubk.cn/rust-adventure/)
 * Desktop: press INS to toggle menu (macOS: Right Shift) | Mobile: tap the crab button
 */
(function __CHA_ENTRY__() {`;

// 1. Readable single-file bundle: dist/CrabHook-Adventure.js
const readableRes = await build({
  entryPoints: ['./src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: false,
  charset: 'utf8',
  write: false,
  banner: { js: readableBanner },
  footer: { js: '})();' },
  define: {
    __STYLE_CSS__: JSON.stringify(styleSrc.trim()),
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
const readableBundle = readableRes.outputFiles[0].text;
fs.writeFileSync(path.join(distDir, 'CrabHook-Adventure.js'), readableBundle, 'utf8');

// 2. Minified bundle: dist/CrabHook-Adventure.min.js
const minRes = await build({
  entryPoints: ['./src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
  plugins: [compactTemplatePlugin, compactLanguages],
  charset: 'utf8',
  banner: { js: '(function __CHA_ENTRY__(){' },
  footer: { js: '})();' },
  define: {
    __STYLE_CSS__: JSON.stringify(minCss.trim()),
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
const minBundle = minRes.outputFiles[0].text.trim();
fs.writeFileSync(path.join(distDir, 'CrabHook-Adventure.min.js'), minBundle + '\n', 'utf8');

// 3. Userscript (Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts / Via)
// Uses `@run-at document-start` so CrabHook hooks cleanly during the initial loading screen
// with zero restart and zero overlapping background music.
const userscriptHeader = `// ==UserScript==
// @name         CrabHook Adventure
// @name:zh-CN   钓蟹大冒险 · 冒险助手
// @namespace    https://github.com/Loyisa/CrabHook-Adventure
// @version      ${pkg.version}
// @description  Multilingual trainer for Fishing Crab Adventure (https://cubk.cn/rust-adventure/)
// @homepageURL  https://github.com/Loyisa/CrabHook-Adventure
// @downloadURL  https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js
// @updateURL    https://github.com/Loyisa/CrabHook-Adventure/releases/latest/download/CrabHook-Adventure.user.js
// @match        https://cubk.cn/rust-adventure/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
`;
fs.writeFileSync(
  path.join(distDir, 'CrabHook-Adventure.user.js'),
  userscriptHeader + '\n' + minBundle + '\n',
  'utf8'
);

// 4. Bookmarklet (gzip + Base64 self-extracting via native DecompressionStream)
const gzB64 = zlib.gzipSync(Buffer.from(minBundle, 'utf8'), { level: 9 }).toString('base64');
const bookmarkletJs = `void(new Response(new Blob([Uint8Array.from(atob('${gzB64}'),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(s=>Function(s)()))`;
const bookmarkletUrl = 'javascript:' + encodeURI(bookmarkletJs);
if (decodeURIComponent(bookmarkletUrl.slice('javascript:'.length)) !== bookmarkletJs) {
  throw new Error('Bookmarklet URL roundtrip decode mismatch');
}
fs.writeFileSync(path.join(distDir, 'CrabHook-Adventure.bookmarklet.txt'), bookmarkletUrl + '\n', 'utf8');

const files = [
  'CrabHook-Adventure.js',
  'CrabHook-Adventure.min.js',
  'CrabHook-Adventure.user.js',
  'CrabHook-Adventure.bookmarklet.txt',
];
console.log('Build complete:');
for (const name of files) {
  const bytes = fs.statSync(path.join(distDir, name)).size;
  console.log(`  dist/${name.padEnd(36)} ${(bytes / 1024).toFixed(2)} KB (${bytes} B)`);
}
