import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { transform } from 'esbuild';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const mainSrc = fs.readFileSync('./src/main.js', 'utf8');
const patcherSrc = fs.readFileSync('./src/patcher.js', 'utf8');
const bridgeSrc = fs.readFileSync('./src/bridge.js', 'utf8');
const styleSrc = fs.readFileSync('./src/style.css', 'utf8');

const indent = (src, pad = '  ') =>
  src
    .trim()
    .split(/\r?\n/)
    .map(l => (l ? pad + l : ''))
    .join('\n');

const combinedSrc = mainSrc
  .replace('/*__PATCHER_FN__*/', () => indent(patcherSrc).trimStart())
  .replace('/*__BRIDGE_FN__*/', () => indent(bridgeSrc).trimStart());

const distDir = path.resolve('./dist');
fs.mkdirSync(distDir, { recursive: true });

// 1. Readable single-file bundle: dist/CrabHook-Adventure.js
const readable = combinedSrc.replace('${__STYLE_CSS__}', () => styleSrc.trim());
fs.writeFileSync(path.join(distDir, 'CrabHook-Adventure.js'), readable, 'utf8');

// 2. Minified bundle: dist/CrabHook-Adventure.min.js
const { code: minCss } = await transform(styleSrc, { loader: 'css', minify: true });

const combinedForMin = combinedSrc.replace(
  /(shadow\.innerHTML\s*=\s*`)([\s\S]*?)(`;)/,
  (_, head, html, tail) => head + html.replace(/>\s+</g, '><').replace(/\s*\r?\n\s*/g, '') + tail
);

const { code: minBundleRaw } = await transform(combinedForMin, {
  loader: 'js',
  minify: true,
  target: 'es2020',
  define: {
    __STYLE_CSS__: JSON.stringify(minCss.trim()),
  },
});

const minBundle = minBundleRaw.trim();
fs.writeFileSync(path.join(distDir, 'CrabHook-Adventure.min.js'), minBundle + '\n', 'utf8');

// 3. Userscript (Tampermonkey / Violentmonkey / ScriptCat / Safari Userscripts / Via)
// Uses `@run-at document-start` so CrabHook hooks cleanly during the initial loading screen
// with zero restart and zero overlapping background music.
const userscriptHeader = `// ==UserScript==
// @name         CrabHook Adventure
// @namespace    https://github.com/Loyisa/CrabHook-Adventure
// @version      ${pkg.version}
// @description  ImGui trainer for Fishing Crab Adventure (https://cubk.cn/rust-adventure/)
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
