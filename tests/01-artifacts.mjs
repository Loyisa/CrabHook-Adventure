import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

import { renderOverlayHtml } from '../src/ui/template.js';

const distDir = path.resolve('./dist');

function testSyntax(name, code) {
  new vm.Script(code, { filename: name });
  console.log(`  [PASS] syntax valid: ${name} (${code.length} chars)`);
}

async function testMobileIframeForwarding(name, code) {
  let forwarded = null;
  const location = new URL('https://cubk.cn/rust-adventure/');
  const child = {
    src: new URL('?in', location).href,
    isConnected: true,
    contentDocument: {
      location: new URL('?in', location),
      documentElement: {},
      getElementById: () => null,
    },
    contentWindow: { Function: src => () => { forwarded = src; } },
    addEventListener() {},
  };
  const win = {};
  const ctx = {
    window: win,
    top: win,
    console: { log() {}, warn() {}, error() {} },
    matchMedia: () => ({ matches: true }),
    location,
    URL,
    URLSearchParams,
    setTimeout,
    document: {
      readyState: 'complete',
      querySelectorAll: sel => sel === 'iframe[src]' ? [child] : [],
      getElementById: () => null,
    },
  };
  await vm.runInNewContext(code, ctx);
  for (let i = 0; i < 20 && !forwarded; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(typeof forwarded === 'string' && forwarded.length > 1000, `${name} forwards full entry into ?in iframe`);
  assert.ok(forwarded.startsWith('(function __CHA_ENTRY__'), `${name} forwarded payload keeps __CHA_ENTRY__ wrapper`);
  new vm.Script(forwarded, { filename: `${name}-forwarded` });
  console.log(`  [PASS] mobile ?in iframe forwarding verified: ${name} (${forwarded.length} chars)`);
}


export async function run() {
// 1. Validate all 4 build artifacts
console.log('=== 1. Build Artifacts & Syntax Verification ===');
const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const readable = fs.readFileSync(path.join(distDir, 'CrabHook-Adventure.js'), 'utf8');
const minified = fs.readFileSync(path.join(distDir, 'CrabHook-Adventure.min.js'), 'utf8');
const userscript = fs.readFileSync(path.join(distDir, 'CrabHook-Adventure.user.js'), 'utf8');
const bookmarklet = fs.readFileSync(path.join(distDir, 'CrabHook-Adventure.bookmarklet.txt'), 'utf8').trim();

testSyntax('CrabHook-Adventure.js', readable);
testSyntax('CrabHook-Adventure.min.js', minified);
testSyntax('CrabHook-Adventure.user.js', userscript);
await testMobileIframeForwarding('CrabHook-Adventure.js', readable);
await testMobileIframeForwarding('CrabHook-Adventure.min.js', minified);

assert.ok(userscript.includes('@match        https://cubk.cn/rust-adventure/*'), 'userscript @match');
assert.ok(userscript.includes('@run-at       document-start'), 'userscript @run-at document-start');
assert.ok(userscript.includes(`@version      ${pkg.version}`), 'userscript @version matches package.json');
assert.ok(readable.includes(`version: "${pkg.version}"`), 'readable bundle injects package.json version');
assert.ok(minified.includes(`version:"${pkg.version}"`), 'minified bundle injects package.json version');
const overlayHtml = renderOverlayHtml('', pkg.version);
assert.ok(
  overlayHtml.includes(`钓蟹大冒险 · 冒险助手 v${pkg.version}`),
  'overlay template header displays version'
);
for (const opsBoss of ['faith', 'captain', 'lawyer', 'purge']) {
  assert.ok(
    overlayHtml.includes(`value="${opsBoss}"`),
    `overlay template includes Ch3 Ops boss option: ${opsBoss}`
  );
}
assert.ok(
  readable.includes('if (document.hidden) return;') && /document\.addEventListener\(["']visibilitychange["']/.test(readable),
  'overlay skips background-tab refresh ticks and refreshes on visibilitychange'
);
assert.ok(
  overlayHtml.includes(`id="wm" title="CrabHook Adventure v${pkg.version}"`),
  'watermark renders version tag from package.json'
);
assert.ok(bookmarklet.startsWith('javascript:void('), 'bookmarklet prefix');
const decodedBm = decodeURIComponent(bookmarklet.slice('javascript:'.length));
const b64Match = decodedBm.match(/atob\('([^']+)'\)/);
assert.ok(b64Match, 'bookmarklet base64 payload');
const inflated = zlib.gunzipSync(Buffer.from(b64Match[1], 'base64')).toString('utf8');
assert.equal(inflated.trim(), minified.trim(), 'bookmarklet gunzip matches min.js');
console.log(`  [PASS] bookmarklet gzip roundtrip (${bookmarklet.length} chars)`);

}
