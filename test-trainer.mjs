import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

import { resolveSplitEntry, patchGameCode } from './src/loader/patcher.js';
import { installIsolation } from './src/loader/isolation.js';
import { attachCrabHookBridge } from './src/runtime/bridge.js';
import { adaptBattle } from './src/runtime/autoBattle/remote.js';
import { scanActiveChoices, syncBenchDoneSlots } from './src/ui/advisorHud.js';
import { renderOverlayHtml } from './src/ui/template.js';

const distDir = path.resolve('./dist');
const bundleDir = process.env.CRABHOOK_BUNDLE_DIR || '';

function testSyntax(name, code) {
  new vm.Script(code, { filename: name });
  console.log(`  [PASS] syntax valid: ${name} (${code.length} chars)`);
}

function testMobileIframeForwarding(name, code) {
  let forwarded = null;
  const ctx = {
    window: {},
    console: { log() {}, warn() {}, error() {} },
    matchMedia: () => ({ matches: true }),
    location: { search: '' },
    URLSearchParams,
    document: {
      readyState: 'complete',
      querySelector: sel =>
        sel.includes('iframe')
          ? { contentWindow: { Function: src => () => { forwarded = src; } } }
          : null,
      getElementById: () => null,
    },
  };
  vm.runInNewContext(code, ctx);
  assert.ok(typeof forwarded === 'string' && forwarded.length > 1000, `${name} forwards full entry into ?in iframe`);
  assert.ok(forwarded.startsWith('(function __CHA_ENTRY__'), `${name} forwarded payload keeps __CHA_ENTRY__ wrapper`);
  new vm.Script(forwarded, { filename: `${name}-forwarded` });
  console.log(`  [PASS] mobile ?in iframe forwarding verified: ${name} (${forwarded.length} chars)`);
}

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
testMobileIframeForwarding('CrabHook-Adventure.js', readable);
testMobileIframeForwarding('CrabHook-Adventure.min.js', minified);

assert.ok(userscript.includes('@match        https://cubk.cn/rust-adventure/*'), 'userscript @match');
assert.ok(userscript.includes('@run-at       document-start'), 'userscript @run-at document-start');
assert.ok(userscript.includes(`@version      ${pkg.version}`), 'userscript @version matches package.json');
assert.ok(readable.includes(`version: "${pkg.version}"`), 'readable bundle injects package.json version');
assert.ok(minified.includes(`version:"${pkg.version}"`), 'minified bundle injects package.json version');
assert.ok(
  renderOverlayHtml('', pkg.version).includes(`CrabHook Adventure v${pkg.version} [INS]`),
  'overlay template header displays version'
);
assert.ok(
  readable.includes('<b>CrabHook Adv${verTag}</b>'),
  'watermark renders version tag from package.json'
);
assert.ok(bookmarklet.startsWith('javascript:void('), 'bookmarklet prefix');
const decodedBm = decodeURIComponent(bookmarklet.slice('javascript:'.length));
const b64Match = decodedBm.match(/atob\('([^']+)'\)/);
assert.ok(b64Match, 'bookmarklet base64 payload');
const inflated = zlib.gunzipSync(Buffer.from(b64Match[1], 'base64')).toString('utf8');
assert.equal(inflated.trim(), minified.trim(), 'bookmarklet gunzip matches min.js');
console.log(`  [PASS] bookmarklet gzip roundtrip (${bookmarklet.length} chars)`);

// 2. Test patching directly against BOTH old monolithic and new Vite code-split live bundles
console.log('\n=== 2. Live Bundle Patching, Dynamic Symbol Extraction & ES Module Parse ===');
const oldIndexPath = bundleDir ? path.join(bundleDir, 'index.js') : '';
const newIndexPath = bundleDir ? path.join(bundleDir, 'index-new.js') : '';
const newGamePath = bundleDir ? path.join(bundleDir, 'game-new.js') : '';
const v3IndexPath = bundleDir ? path.join(bundleDir, 'index-v3.js') : '';
const v3GamePath = bundleDir ? path.join(bundleDir, 'game-v3.js') : '';
const v4IndexPath = bundleDir ? path.join(bundleDir, 'index-v4.js') : '';
const v4GamePath = bundleDir ? path.join(bundleDir, 'game-v4.js') : '';
const v5IndexPath = bundleDir ? path.join(bundleDir, 'index-v5.js') : '';
const v5GamePath = bundleDir ? path.join(bundleDir, 'game-v5.js') : '';
const v6IndexPath = bundleDir ? path.join(bundleDir, 'index-v6.js') : '';
const v6GamePath = bundleDir ? path.join(bundleDir, 'game-v6.js') : '';
const v8IndexPath = bundleDir ? path.join(bundleDir, 'index-CEbsHY_z.js') : '';
const v8GamePath = bundleDir ? path.join(bundleDir, 'game-v8.js') : '';
const v9IndexPath = bundleDir ? path.join(bundleDir, 'index-v9.js') : '';
const v9GamePath = bundleDir ? path.join(bundleDir, 'game-v9.js') : '';
const v10IndexPath = bundleDir ? path.join(bundleDir, 'index-v10.js') : '';
const v10GamePath = bundleDir ? path.join(bundleDir, 'game-v10.js') : '';
const v13IndexPath = bundleDir ? path.join(bundleDir, 'index-v13.js') : '';
const v13GamePath = bundleDir ? path.join(bundleDir, 'game-v13.js') : '';
const v12IndexPath = bundleDir ? path.join(bundleDir, 'index-v12.js') : '';
const v12GamePath = bundleDir ? path.join(bundleDir, 'game-v12.js') : '';
const v11IndexPath = bundleDir ? path.join(bundleDir, 'index-v11.js') : '';
const v11GamePath = bundleDir ? path.join(bundleDir, 'game-v11.js') : '';
const CH2_ONLY_SYMS = new Set(['KEY_SAVE2', 'CODEX_LIST2', 'ACH_MAP2', 'CH2', 'RELIC_TEXT2', 'citySky']);
const CH3_ONLY_SYMS = new Set(['KEY_SAVE3', 'CODEX_LIST3', 'ACH_MAP3', 'CH3', 'RELIC_TEXT3']);
const OPS_ONLY_SYMS = new Set(['ACH_MAP_OPS', 'KEY_OPS', 'OPS']);
const V12_ONLY_SYMS = new Set(['KEY_DARK_RAW']);
const V13_ONLY_SYMS = new Set(['LOCALE_TR']);
const DARK_ONLY_SYMS = new Set(['KEY_DARK', 'KEY_DARK_NG', 'KEY_DARK_RAW', 'DARK', 'setSceneDark']);
const ONLINE_ONLY_SYMS = new Set(['ONLINE_STATE']);

if (v13IndexPath && fs.existsSync(v13IndexPath) && fs.existsSync(v13GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-B1GK2sDd.js';
  const entryCode = fs.readFileSync(v13IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v13 index-B1GK2sDd.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-BGYJVL81.js', 'resolved v13 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-TIk6BN37.css'],
    'resolved v13 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-aikSLcP9.js', exportName: 'p' },
    'resolved v13 async locale pre-init helper'
  );

  const rawV13 = fs.readFileSync(v13GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV13, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([, v]) => !v).map(([k]) => k);
  assert.deepEqual(missing, [], `all 56 symbols extracted cleanly from v13 game-BGYJVL81.js (missing: ${missing})`);
  assert.ok(symbols.LOCALE_TR && symbols.KEY_DARK_RAW && symbols.OPS, 'v13 extracted LOCALE_TR, KEY_DARK_RAW, and OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v13 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v13 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v13');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v13.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v13 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V13 game-BGYJVL81.js (Traditional Chinese i18n): 56/56 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v12IndexPath && fs.existsSync(v12IndexPath) && fs.existsSync(v12GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-BARDay9I.js';
  const entryCode = fs.readFileSync(v12IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v12 index-BARDay9I.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CWwz1Ecn.js', 'resolved v12 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-Cq2muC-n.css'],
    'resolved v12 split CSS URL'
  );

  const rawV12 = fs.readFileSync(v12GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV12, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 55 symbols extracted cleanly from v12 game-CWwz1Ecn.js (missing: ${missing})`);
  assert.ok(symbols.KEY_DARK_RAW && symbols.OPS && symbols.KEY_OPS && symbols.ACH_MAP_OPS, 'v12 extracted KEY_DARK_RAW, OPS, KEY_OPS, and ACH_MAP_OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v12 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v12 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v12');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v12.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v12 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V12 game-CWwz1Ecn.js (Dark v0 & Ops Balance): 55/55 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v11IndexPath && fs.existsSync(v11IndexPath) && fs.existsSync(v11GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-ADUxiyLB.js';
  const entryCode = fs.readFileSync(v11IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v11 index-ADUxiyLB.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-D-3xyPIy.js', 'resolved v11 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-CxSQAYQH.css'],
    'resolved v11 split CSS URL'
  );

  const rawV11 = fs.readFileSync(v11GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV11, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 54 symbols extracted cleanly from v11 game-D-3xyPIy.js (missing: ${missing})`);
  assert.ok(symbols.OPS && symbols.KEY_OPS && symbols.ACH_MAP_OPS, 'v11 extracted OPS, KEY_OPS, and ACH_MAP_OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v11 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v11 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v11');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v11.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v11 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V11 game-D-3xyPIy.js (Chapter 3 Hard Mode / Ops): 54/54 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v10IndexPath && fs.existsSync(v10IndexPath) && fs.existsSync(v10GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-Bx83djWl.js';
  const entryCode = fs.readFileSync(v10IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v10 index-Bx83djWl.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-BvnkoHh7.js', 'resolved v10 game chunk URL');
  const rawV10 = fs.readFileSync(v10GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV10, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v10 game-BvnkoHh7.js (missing: ${missing})`);
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v10.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v10 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V10 game-BvnkoHh7.js (Cached Packs): 51/51 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v9IndexPath && fs.existsSync(v9IndexPath) && fs.existsSync(v9GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-D4BHq59c.js';
  const entryCode = fs.readFileSync(v9IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v9 index-D4BHq59c.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-B2QFwIE6.js', 'resolved v9 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-Bd7gJuGr.css'],
    'resolved v9 split CSS URL'
  );

  const rawV9 = fs.readFileSync(v9GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV9, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v9 game-B2QFwIE6.js (missing: ${missing})`);
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v9 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v9 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v9');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v9.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v9 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V9 game-B2QFwIE6.js (Encrypted Packs): 51/51 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v8IndexPath && fs.existsSync(v8IndexPath) && fs.existsSync(v8GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-CEbsHY_z.js';
  const entryCode = fs.readFileSync(v8IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v8 index-CEbsHY_z.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-MQie0JhV.js', 'resolved v8 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-D5lS31n8.css'],
    'resolved v8 split CSS URL'
  );

  const rawV8 = fs.readFileSync(v8GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV8, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v8 game-MQie0JhV.js (missing: ${missing})`);
  assert.ok(symbols.CH2 && symbols.CH3, 'v8 extracted both CH2 and CH3 modules');
  assert.ok(symbols.KEY_SAVE3 && symbols.RELIC_TEXT3 && symbols.CODEX_LIST3 && symbols.ACH_MAP3, 'v8 extracted all Ch3 metadata symbols');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v8 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v8 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v8');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v8.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v8 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V8 game-MQie0JhV.js (Chapter 3): 51/51 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v6IndexPath && fs.existsSync(v6IndexPath) && fs.existsSync(v6GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-CjAm8h5p.js';
  const entryCode = fs.readFileSync(v6IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v6 index-CjAm8h5p.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-DVgVeXps.js', 'resolved v6 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-Dww9drtB.css'],
    'resolved v6 split CSS URL'
  );

  const rawV6 = fs.readFileSync(v6GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV6, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 46 symbols extracted cleanly from v6 game-DVgVeXps.js (missing: ${missing})`);
  assert.equal(symbols.ONLINE_STATE, 'Us');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v6 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v6 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v6');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v6.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v6 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V6 game-DVgVeXps.js (Online Co-op): 46/46 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v5IndexPath && fs.existsSync(v5IndexPath) && fs.existsSync(v5GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-CzIyPY-Q.js';
  const entryCode = fs.readFileSync(v5IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v5 index-CzIyPY-Q.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CBVAkQ8b.js', 'resolved v5 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-DI3qj653.css'],
    'resolved v5 split CSS URL'
  );

  const rawV5 = fs.readFileSync(v5GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV5, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !ONLINE_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 45 symbols extracted cleanly from v5 game-CBVAkQ8b.js (missing: ${missing})`);
  assert.equal(symbols.BattleEngine, 'Rl');
  assert.equal(symbols.WorldView, 'nH');
  assert.equal(symbols.WORLD_RIG, 'wV');
  assert.equal(symbols.WORLD_SKY, 'mV');
  assert.equal(symbols.WORLD_ENV, '_V');
  assert.equal(symbols.citySky, 'eH');
  assert.equal(symbols.setSceneDark, 'sH');
  assert.equal(symbols.saveMeta, 'Tt');
  assert.equal(symbols.fightFinalBoss, 'Ow');
  assert.equal(symbols.KEY_DARK, 'yR');
  assert.equal(symbols.KEY_DARK_NG, 'bR');
  assert.equal(symbols.DARK, 'Vw');
  assert.equal(symbols.RELIC_TEXT2, 'at');
  assert.ok(patched.includes('getWorldRig:()=>wV'), 'v5 attaches live getWorldRig getter');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v5');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v5.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v5 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V5 game-CBVAkQ8b.js (Dark Mode & NG+): 45/45 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v4IndexPath && fs.existsSync(v4IndexPath) && fs.existsSync(v4GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-Bre47v-e.js';
  const entryCode = fs.readFileSync(v4IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v4 index-Bre47v-e.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-BR3gGfAo.js', 'resolved v4 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-BdmtqZbz.css'],
    'resolved v4 split CSS URL'
  );

  const rawV4 = fs.readFileSync(v4GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV4, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 41 symbols extracted cleanly from v4 game-BR3gGfAo.js (missing: ${missing})`);
  assert.equal(symbols.BattleEngine, '_W');
  assert.equal(symbols.BattleView, 'V_');
  assert.equal(symbols.World, 'ez');
  assert.equal(symbols.CARDS, '_U');
  assert.equal(symbols.KEY_SAVE2, 'Q6');
  assert.equal(symbols.CODEX_LIST2, 'uI');
  assert.equal(symbols.ACH_MAP2, 'ct');
  assert.equal(symbols.CH2, 'Lx');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v4');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v4.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v4 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V4 game-BR3gGfAo.js (Chapter 2): 41/41 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v3IndexPath && fs.existsSync(v3IndexPath) && fs.existsSync(v3GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-Aoa5eUoL.js';
  const entryCode = fs.readFileSync(v3IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v3 index-Aoa5eUoL.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-BWoYfcxx.js', 'resolved v3 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-C9Dy0gUs.css'],
    'resolved v3 split CSS URL'
  );

  const rawV3 = fs.readFileSync(v3GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV3, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 35 symbols extracted cleanly from v3 game-BWoYfcxx.js (missing: ${missing})`);
  assert.equal(symbols.BattleEngine, 'EI');
  assert.equal(symbols.BattleView, 'Ql');
  assert.equal(symbols.World, '_P');
  assert.equal(symbols.CARDS, 'sI');
  assert.equal(symbols.addCard, 'cR');
  assert.equal(symbols.KEY_HARD, '$h');
  assert.ok(
    patched.startsWith('import{i as e,n as t,o as n,r,s as i,t as a}from"https://cubk.cn/rust-adventure/js/phone-CIwpVJtE.js";'),
    'v3 static phone helper import rewritten to absolute URL'
  );
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v3');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v3.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v3 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V3 game-BWoYfcxx.js (Hard Mode): 35/35 symbols extracted, static imports absolute, 0 syntax errors');
}

if (newIndexPath && fs.existsSync(newIndexPath) && fs.existsSync(newGamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-DIplcjlx.js';
  const entryCode = fs.readFileSync(newIndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for index-DIplcjlx.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-ButFJBCY.js', 'resolved game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-D0w2MBgX.css'],
    'resolved split CSS URL'
  );
  console.log(`  [PASS] split loader resolved -> ${split.gameUrl} (+1 CSS)`);

  const rawGame = fs.readFileSync(newGamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawGame, 'https://cubk.cn/rust-adventure/js/');

  const missing = Object.entries(symbols).filter(([k, v]) => !v && k !== 'KEY_HARD' && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 34 symbols extracted cleanly from new game-ButFJBCY.js (missing: ${missing})`);
  assert.equal(symbols.BattleEngine, 'dI');
  assert.equal(symbols.BattleView, 'Jc');
  assert.equal(symbols.World, 'dP');
  assert.equal(symbols.CARDS, 'EF');
  assert.equal(symbols.RELICS, 'rL');
  assert.equal(symbols.ENGINE, 'K');
  assert.equal(symbols.audioUnlock, 'ae');
  assert.equal(symbols.fightFinalBoss, 'Kp');

  // Verify static & dynamic relative imports rewritten cleanly without touching in-game flavor strings
  assert.ok(
    patched.startsWith('import{a as e,c as t,i as n,n as r,r as i,s as a,t as o}from"https://cubk.cn/rust-adventure/js/preload-helper-CcADQ1eg.js";'),
    'static preload-helper import rewritten to absolute URL'
  );
  assert.ok(
    patched.includes('import("https://cubk.cn/rust-adventure/js/_source-D8kR6Oi3.js")'),
    'dynamic _source import rewritten to absolute URL'
  );
  assert.ok(
    patched.includes('from "../hoc"'),
    'in-game React HOC flavor text string preserved untouched'
  );
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite');
  assert.ok(patched.includes('new window.__CHA__._AudioCtx'), 'AudioContext rewritten to tagged wrapper');
  assert.ok(patched.includes('new window.__CHA__._Audio(`assets/`+e.src)'), 'new Audio rewritten to tagged wrapper');

  // Parse the entire 1.35 MB patched ES module with Node's native vm.SourceTextModule!
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-new.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `all static deps absolute: ${mod.dependencySpecifiers}`);
  console.log(
    '  [PASS] NEW game-ButFJBCY.js: 34/34 symbols extracted, static+dynamic imports absolute, 0 syntax errors'
  );
} else {
  console.log('  [SKIP] set CRABHOOK_BUNDLE_DIR to verify live split bundles');
}

if (oldIndexPath && fs.existsSync(oldIndexPath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-C6bPeMgK.js';
  const rawOld = fs.readFileSync(oldIndexPath, 'utf8');
  assert.equal(resolveSplitEntry(entryUrl, rawOld), null, 'monolithic bundle returns null from resolveSplitEntry');

  const { code: patched, symbols } = patchGameCode(rawOld, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && k !== 'KEY_HARD' && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 34 symbols extracted cleanly from old index-C6bPeMgK.js (missing: ${missing})`);
  assert.equal(symbols.BattleEngine, 'tI');
  assert.equal(symbols.BattleView, 'zc');
  assert.equal(symbols.World, 'tP');
  assert.equal(symbols.CARDS, 'gF');
  assert.equal(symbols.ENGINE, 'q');
  assert.equal(symbols.audioUnlock, 'ee');
  assert.equal(symbols.fightFinalBoss, 'Lp');
  assert.ok(
    patched.includes('import("https://cubk.cn/rust-adventure/js/_source--VcQkyaR.js")'),
    'old dynamic import rewritten'
  );
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in old bundle');

  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-index-old.js' });
  assert.ok(mod, 'old patched ES module parses cleanly');
  console.log('  [PASS] OLD index-C6bPeMgK.js: 34/34 symbols extracted, 0 syntax errors');
}

// 3. Functional unit test of modular attachCrabHookBridge
console.log('\n=== 3. Functional Bridge Hooks & Auto-Resume Verification ===');
{
  const storage = new Map();
  const env = {
    doc: { querySelectorAll: () => [] },
    storage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    loc: { reload: () => {} },
  };

  const CARDS = {
    println: { name: 'println!', cost: 1, rarity: 'common', school: 'neutral', up: { dmg: 9 } },
    leakmem: { name: 'Memory Leak', cost: 0, rarity: 'junk', school: 'junk', type: 'junk', up: null },
    fn_key: { name: 'Fake Key', cost: 1, rarity: 'fake', school: 'fake', type: 'skill', fake: true, up: null },
  };
  const RELICS = {
    bodhi: { rarity: 'gift' },
    plush: { rarity: 'common', gain: r => { r.maxHp += 10; r.hp += 10; } },
    ds_harness: { rarity: 'secret' },
    whitepaper: { rarity: 'rare' },
  };
  const RELIC_TEXT = { bodhi: ['Bodhi'], plush: ['Plush'] };
  const RELIC_TEXT2 = { ds_harness: ['DeepSeek Harness'] };
  const RELIC_TEXT3 = { whitepaper: ['Whitepaper'] };
  const CODEX_LIST = ['ferris', 'react', 'cplusplus', 'unsafe'];
  const CODEX_LIST2 = ['wrapper', 'indie', 'agent', 'ultraman'];
  const CODEX_LIST3 = ['tsla', 'alameda', 'chief'];
  const ACH_MAP = { react: ['a', 'b'], end: ['c', 'd'] };
  const ACH_MAP2 = { ch2: ['e', 'f'], unplug: ['g', 'h'] };
  const ACH_MAP3 = { ch3: ['i', 'j'], nolever: ['k', 'l'] };
  const ACH_MAP_OPS = { ops: ['m', 'n'], silent: ['o', 'p'] };
  const GATES = [{ id: 'g1' }, { id: 'g2' }];
  const SPEEDS = [1, 1.8];
  const META = { seen: ['ferris'], achieved: [], wins: 0 };

  class BattleEngine {
    constructor() {
      this.energy = 3; this.maxEnergy = 3; this.turn = 1; this.over = null; this.paused = null;
      this.flags = {}; this.popupCount = 2; this.relics = new Set(); this.debtsAdded = 0; this.sankPct = 0;
      this.babbled = 0; this.craved = 0; this.unmasked = 0; this.waves = []; this.rule = {}; this.rescuedCalls = 0;
      this.player = { hp: 50, maxHp: 75, block: 0, st: { weak: 1, vuln: 2, rule_atk: 1, notab: 1, margin: 1, sunburn: 1, flash: 1, liq: -3 } };
      this.flags = { front: { who: 'mev' } };
      this.enemies = [{ id: 'react', hp: 100, maxHp: 100, alive: true, def: {} }];
      this.hand = [{ uid: 1, id: 'println', up: false, lock: 0 }];
      this.draw_ = [{ uid: 2, id: 'leakmem', up: false }];
      this.discard = []; this.exhaust = [];
    }
    alive() { return this.enemies.filter(e => e.alive && !e.def?.screen); }
    cost(c) { return CARDS[c.id].cost; }
    canPlay() { return !this.run?.dark || this.run.dark.light >= 2; }
    intentView() { return this.run?.dark && this.run.dark.light <= 0 ? { kind: 'unknown' } : { kind: 'atk', dmg: 10 }; }
    play() { this.energy -= 1; if (this.run?.dark) this.run.dark.light = Math.max(0, this.run.dark.light - 5); return true; }
    outgoing(n) { return n; }
    wound(n) { this.player.hp -= n; }
    loseHp(n) { this.player.hp -= n; }
    popups(n) { this.popupCount += n; }
    add(id, _where, _n, extra) { this.hand.push({ uid: 9, id, up: false, ...(extra || {}) }); }
    debt(n = 1) { this.debtsAdded += n; }
    babble(n = 2) { this.babbled += n; }
    crave(n = 1) { this.craved += n; }
    unmask() { this.unmasked++; }
    rescue() { this.rescuedCalls++; this.flags.rescued = true; this.over = 'win'; }
    sink(pct) { this.sankPct += pct; }
    valCheck() { if (this.flags.val && this.flags.val.v <= 0) { this.over = 'win'; } }
    gainBlock(n) { this.player.block += n; }
    draw(n) { for (let i = 0; i < n; i++) this.hand.push({ uid: 10 + i, id: 'println', up: false }); }
    win() { this.over = 'win'; }
    crash() { this.over = 'win'; }
    snap() { return { turn: this.turn }; }
  }
  class BattleView {
    constructor(b) {
      this.b = b; this.redCount = 0; this.renders = 0; this.pumps = 0;
      this.run = null; this.hero = { id: 'hero' }; this.foes = [{ id: 'f0' }];
      this.stg = { scene: { userData: { dark: true } } };
    }
    red() { this.redCount++; }
    render() { this.renders++; }
    pump() { this.pumps++; }
  }
  class World {
    constructor() { this.seen = new Uint8Array(1600); this.lit = false; this.reach = 2; this.s = { x: 1, z: 1, gates: {}, used: { a: 1 }, talked: { b: 1 }, foes: [] }; }
    foesMove() { return { moved: true }; }
    look() {}
  }
  class WorldView {
    constructor(run, w) {
      this.run = run; this.w = w; this.dark = true; this.slay = false; this.zone = 4;
      this.loop = { ch: 2, dark: true }; this.touches = 0; this.shocks = 0;
      this.stage = { scene: { environmentIntensity: 0.05, background: null } };
    }
    sync() {}
    minimap() {}
    stop() {}
    touch() { this.touches++; }
    shock() { this.shocks++; return true; }
    lightAt() { return 0; }
    nightEnv() { return 0.05; }
    async mount() {}
    torchTick() {
      mockRig.torch.intensity = 150;
      mockRig.lamp.intensity = 4;
    }
  }
  const makeColor = hex => ({
    hex,
    scale: 1,
    setHex(v) { this.hex = v; return this; },
    copy(other) { this.hex = other.hex; this.scale = other.scale; return this; },
    multiplyScalar(s) { this.scale *= s; return this; },
  });
  const mockRig = {
    sun: { intensity: 0 }, sun0: 2.7,
    hemi: { intensity: 0.06 }, hemi0: 0.9,
    lamp: { distance: 3, intensity: 4, position: { y: 1.3 } },
    torch: { intensity: 150 },
    sky: makeColor(0x030405),
    pools: [{ material: { emissive: true, emissiveIntensity: 0, userData: { e0: 1.2 } } }],
    caps: [{ color: makeColor(0xffffff), userData: { c0: makeColor(0xffffff) } }],
  };
  const sceneDarkCalls = [];
  const mockSetSceneDark = (stg, dark) => {
    stg.scene.userData.dark = !!dark;
    sceneDarkCalls.push(!!dark);
  };
  const mockCityTex = { cityTex: true };

  const runObj = { hp: 50, maxHp: 75, gold: 60, relics: [], deck: [{ id: 'println', up: false }, { id: 'leakmem', up: false }] };
  const battle = new BattleEngine();
  battle.run = runObj;
  const bv = new BattleView(battle);
  bv.run = runObj;
  const world = new World();
  const wv = new WorldView(runObj, world);
  const STATE = { run: runObj, bv, world, wv };
  const ENGINE = { fps: 120, shakes: 0, shake() { this.shakes++; }, kick() {}, punch() {} };

  let resumedSteps = [];
  let darkStepDrains = 0;
  const mockSymbols = {
    BattleEngine,
    BattleView,
    World,
    WorldView,
    getWorldRig: () => mockRig,
    WORLD_SKY: [0x3a4350, 0x1c293d, 0x23223a, 0x2e1535, 0x3b2a46],
    WORLD_ENV: [0.62, 1.15, 0.85, 1.3, 0.95],
    citySky: () => mockCityTex,
    setSceneDark: mockSetSceneDark,
    CARDS,
    RELICS,
    RELIC_TEXT,
    RELIC_TEXT2,
    RELIC_TEXT3,
    CODEX_LIST,
    CODEX_LIST2,
    CODEX_LIST3,
    ACH_MAP,
    ACH_MAP2,
    ACH_MAP3,
    ACH_MAP_OPS,
    GATES,
    SPEEDS,
    STATE,
    META,
    ENGINE,
    KEY_SAVE: 'crab-save',
    KEY_SAVE2: 'crab-save-2',
    KEY_SAVE3: 'crab-save-3',
    KEY_LOOP: 'crab-loop',
    KEY_HARD: 'crab-hard',
    KEY_DARK: 'crab-dark',
    KEY_DARK_NG: 'crab-dark-ng',
    KEY_OPS: 'crab-ops',
    KEY_META: 'crab-meta',
    makeCard: (id, up) => ({ uid: Math.random(), id, up: !!up }),
    addRelic: (run, id) => { if (!run.relics.includes(id)) { run.relics.push(id); RELICS[id].gain?.(run); } },
    addCard: (run, id, up) => run.deck.push({ id, up: !!up }),
    saveMeta: () => {},
    codexCheck: () => {},
    hud: () => {},
    saveRun: () => {},
    adopt: (r, w) => resumedSteps.push(['adopt', r.hp, w.x]),
    title: () => resumedSteps.push(['title']),
    openMap: async () => resumedSteps.push(['openMap']),
    arrive: () => resumedSteps.push(['arrive']),
    audioUnlock: () => resumedSteps.push(['audioUnlock']),
    fightFoe: () => {},
    fightFinalBoss: () => {},
    CH2: {
      resume: async s => resumedSteps.push(['ch2.resume', s.run.hp, s.world.x]),
      hooks: () => ({ battle: ({ foe }) => resumedSteps.push(['ch2.battle', foe.id]) }),
    },
    CH3: {
      resume: async s => resumedSteps.push(['ch3.resume', s.run.hp, s.world.x]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['ch3.battle', foe.id, foe.ids]),
        gate: ({ gate }) => resumedSteps.push(['ch3.gate', gate.id]),
      }),
    },
    OPS: {
      resume: async s => resumedSteps.push(['ops.resume', s.run.hp, s.world.x]),
    },
    DARK: {
      resume: async s => resumedSteps.push(['dark.resume', s.run.hp, s.world.x]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['dark.battle', foe.id]),
        step: () => { darkStepDrains++; if (runObj.dark) runObj.dark.light = Math.max(0, runObj.dark.light - 1); return false; },
        dig: () => { darkStepDrains++; if (runObj.dark) runObj.dark.light = Math.max(0, runObj.dark.light - 2); },
      }),
    },
  };

  let boundApi = null;
  const mockH = {
    _noAutoLoop: true,
    cfg: { godMode: true, oneShot: false, infEnergy: true, dmgMult: 5, noPopups: true, noJunk: true, freezeFoes: true, infLight: false, noDarkness: false, speedMult: 2.5, noVisualFx: true, autoBattle: false },
    _bind(api) { boundApi = api; },
  };

  attachCrabHookBridge(mockH, mockSymbols, env);
  assert.ok(boundApi, 'bridge bound cleanly');

  // Check battle hooks
  assert.equal(battle.cost({ id: 'println' }), 0, 'infEnergy makes card cost 0');
  assert.equal(battle.outgoing(10), 50, 'dmgMult 5x');
  mockH.cfg.oneShot = true;
  assert.equal(battle.outgoing(10), 99990, 'oneShot 9999x');
  battle.wound(40);
  battle.loseHp(40);
  assert.equal(battle.player.hp, 50, 'godMode blocks wound & loseHp');
  battle.popups(3);
  assert.equal(battle.popupCount, 2, 'noPopups blocks new popups');
  battle.add('leakmem');
  assert.equal(battle.hand.length, 1, 'noJunk blocks adding junk');
  battle.add('fn_key');
  assert.equal(battle.hand.length, 1, 'noJunk blocks adding Ch3 fake news cards');
  assert.equal(wv.shock(), undefined, 'godMode blocks Ch3 map Tesla Coil shock');
  assert.equal(wv.shocks, 0, 'original WorldView.prototype.shock suppressed under godMode');
  battle.add('println', 'hand', 1, { temp: true });
  assert.equal(battle.hand.at(-1).temp, true, 'bp.add hook forwards 4th argument { temp: true } for Chapter 2 star_tok/contrib');
  battle.hand.pop();
  battle.debt(2);
  assert.equal(battle.debtsAdded, 0, 'noJunk blocks permanent Chapter 2 debt');
  battle.babble(3);
  assert.equal(battle.babbled, 0, 'noJunk blocks MadIndie babble dk_slop injection');
  battle.crave(2);
  assert.equal(battle.craved, 0, 'noJunk blocks Ch3 Hard Mode faith FTT urge crave');
  battle.sink(10);
  assert.equal(battle.sankPct, 1000, 'oneShot amplifies Chapter 2 ultraman sink to instant bankruptcy');
  ENGINE.shake(1);
  assert.equal(ENGINE.shakes, 0, 'noVisualFx blocks shake');
  bv.red(1);
  assert.equal(bv.redCount, 0, 'noVisualFx blocks red flash');
  assert.equal(world.foesMove([]), null, 'freezeFoes suppresses foesMove');
  assert.equal(SPEEDS[0], 2.5, 'speedMult applied');

  // Check actions
  boundApi.clearPopupsAndDebuffs();
  assert.equal(battle.popupCount, 0, 'clearPopups');
  assert.equal(battle.player.st.weak, undefined, 'clearDebuffs');
  assert.equal(battle.player.st.rule_atk, undefined, 'clearDebuffs clears Chapter 2 cite rules');
  assert.equal(battle.player.st.margin, undefined, 'clearDebuffs clears Ch3 margin');
  assert.equal(battle.player.st.sunburn, undefined, 'clearDebuffs clears Ch3 sunburn');
  assert.equal(battle.player.st.flash, undefined, 'clearDebuffs clears Ch3 flash loan');
  assert.equal(battle.player.st.liq, 0, 'clearDebuffs resets negative Ch3 liq to 0');
  assert.equal(battle.flags.front, null, 'clearDebuffs clears Ch3 MEV front-run lock');
  assert.equal(battle.hand[0].lock, undefined, 'clearDebuffs unlocks deadlock-locked cards');
  assert.equal(battle.unmasked, 1, 'clearDebuffs calls b.unmask() for MadIndie masks & dk_slop');
  assert.equal(boundApi.upgradeAllDeck(), 1, 'upgradeAllDeck');
  assert.equal(boundApi.purgeJunk(), 2, 'purgeJunk removes deck + draw pile junk');
  assert.equal(boundApi.getRelics().find(r => r.id === 'ds_harness')?.name, 'DeepSeek Harness', 'getRelics resolves RELIC_TEXT2 names');
  assert.equal(boundApi.getRelics().find(r => r.id === 'whitepaper')?.name, 'Whitepaper', 'getRelics resolves RELIC_TEXT3 names');
  assert.equal(boundApi.unlockAllRelics(), 4, 'unlockAllRelics');
  assert.equal(runObj.maxHp, 85, 'plush relic gain applied');
  runObj.dark = { light: 12 };
  boundApi.fullHeal();
  assert.equal(runObj.dark.light, 100, 'fullHeal refills Dark Mode flashlight to 100%');
  runObj.dark.light = 20;
  boundApi.revealMap();
  assert.equal(world.seen[1599], 1, 'revealMap');
  assert.equal(runObj.dark.light, 100, 'revealMap illuminates Dark Mode flashlight to 100%');
  delete runObj.dark;
  boundApi.unlockGates();
  assert.equal(world.s.gates.g2, 1, 'unlockGates');
  runObj.ch = 3;
  boundApi.unlockGates();
  assert.equal(world.s.gates.chief, 1, 'unlockGates unlocks Ch3 chief gate');
  assert.equal(world.s.gates.tsla, 1, 'unlockGates unlocks Ch3 tsla gate');
  runObj.ch = 1;
  boundApi.unlockCodex();
  assert.equal(META.seen.length, 11, 'unlockCodex unlocks Chapter 1, Chapter 2 and Chapter 3 codex');
  boundApi.unlockAchievements();
  assert.equal(META.achieved.length, 8, 'unlockAchievements unlocks Ch1, Ch2, Ch3 & Ch3 Hard Mode (ops) achievements');
  boundApi.unlockEndless();
  assert.ok(META.wins >= 1 && META.loop && META.ch2?.wins >= 1 && META.ch3?.wins >= 1 && META.ops?.wins >= 1 && META.dark?.harness, 'unlockEndless unlocks Ch2, Ch3, Ops, Endless, Hard, Dark & NG+');
  // Test Chapter 3 Alameda live battle instantWin
  let liveWon = 0;
  battle.live = { win() { liveWon++; battle.over = 'win'; } };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Chapter 3 Alameda live battle');
  assert.equal(liveWon, 1, 'Alameda b.live.win() triggered cleanly');
  assert.equal(battle.over, 'win', 'Alameda live battle marked win');
  battle.live = null;
  battle.over = null;
  // Test Dark Mode multi-wave evacuation rescue instantWin
  battle.waves = [['zb_wrapper'], ['zb_cite']];
  battle.rule = { rescue: 0.25, horde: true };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Dark Mode multi-wave evacuation');
  assert.equal(battle.waves.length, 0, 'evacuation waves cleared');
  assert.equal(battle.rescuedCalls, 1, 'evacuation rescue() triggered cleanly');
  assert.equal(battle.over, 'win', 'evacuation marked win');
  // Test Chapter 2 ultraman bankruptcy instantWin
  battle.over = null;
  battle.rule = {};
  battle.flags = { val: { v: 500, start: 500, top: 500 } };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Chapter 2 ultraman valuation bankruptcy');
  assert.equal(battle.flags.val.v, 0, 'ultraman valuation crashed to 0');
  assert.equal(battle.over, 'win', 'battle marked win');
  assert.equal(bv.pumps, 3, 'bv.pump() triggered');

  // Check Dark Mode Infinite Flashlight (`infLight`) & Fullbright (`noDarkness`) live toggle + hooks
  runObj.dark = { light: 0 };
  mockH.cfg.infLight = true;
  assert.equal(battle.canPlay({ id: 'println' }), true, 'infLight tops up light before canPlay check');
  assert.equal(runObj.dark.light, 100, 'infLight restored battery to 100%');
  battle.play();
  assert.equal(runObj.dark.light, 100, 'infLight prevents battle card light drain');
  const dHooks = mockSymbols.DARK.hooks({});
  dHooks.step();
  dHooks.dig();
  assert.equal(darkStepDrains, 0, 'infLight prevents overworld step & dig flashlight drain');
  runObj.dark.light = 15;
  wv.torchTick(1, 0.016);
  assert.equal(runObj.dark.light, 100, 'infLight torchTick keeps battery at 100%');
  assert.equal(world.lit, true, 'infLight keeps world.lit true');
  assert.equal(world.reach, 5, 'infLight keeps world.reach >= 5');

  // Toggle Fullbright (`noDarkness`) ON -> brightens overworld rig, enemies, and battle stage immediately!
  assert.equal(wv.lightAt(5, 5), 0, 'normal Dark Mode hides enemies outside flashlight cone');
  mockH.cfg.noDarkness = true;
  boundApi.syncDarkMode();
  assert.equal(wv.lightAt(5, 5), 1, 'noDarkness illuminates all enemies on overworld (lightAt === 1)');
  assert.equal(wv.nightEnv(), 0.95, 'noDarkness uses daylight WORLD_ENV');
  assert.equal(mockRig.sun.intensity, 2.7, 'noDarkness restores full daylight sun intensity');
  assert.equal(mockRig.hemi.intensity, 0.9, 'noDarkness restores full daylight hemi intensity');
  assert.equal(mockRig.lamp.distance, 9, 'noDarkness restores full player lamp distance');
  assert.equal(mockRig.torch.intensity, 0, 'noDarkness disables narrow yellow torch spotlight glare');
  assert.equal(mockRig.pools[0].material.emissiveIntensity, 1.2, 'noDarkness restores pool emissives');
  assert.equal(wv.stage.scene.background, mockCityTex, 'noDarkness restores Chapter 2 bright city skyline backdrop');
  assert.equal(bv.stg.scene.userData.dark, false, 'noDarkness disables Dark Mode battle scene dimming via setSceneDark');
  wv.torchTick(1, 0.016);
  assert.equal(mockRig.torch.intensity, 0, 'noDarkness keeps torch glare off every frame in torchTick');

  // Toggle Fullbright (`noDarkness`) OFF -> cleanly restores authentic Dark Mode lighting on overworld & battle!
  mockH.cfg.noDarkness = false;
  boundApi.syncDarkMode();
  assert.equal(mockRig.sun.intensity, 0, 'turning noDarkness OFF restores dark sun = 0');
  assert.equal(mockRig.hemi.intensity, 0.06, 'turning noDarkness OFF restores dark hemi = 0.06');
  assert.equal(mockRig.lamp.distance, 3, 'turning noDarkness OFF restores dark lamp distance = 3');
  assert.equal(mockRig.sky.hex, 0x030405, 'turning noDarkness OFF restores dark sky');
  assert.equal(bv.stg.scene.userData.dark, true, 'turning noDarkness OFF restores battle scene darkness via setSceneDark');
  mockH.cfg.infLight = false;
  delete runObj.dark;

  // Check Dark Mode & Chapter 3 boss trigger routing
  STATE.bv = null;
  runObj.dark = { light: 80 };
  assert.equal(boundApi.fightBoss('madindie'), true, 'fightBoss launches Dark Mode boss via DARK.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['dark.battle', 'madindie'], 'DARK.hooks.battle invoked for madindie');
  delete runObj.dark;
  assert.equal(boundApi.fightBoss('tsla'), true, 'fightBoss launches Chapter 3 boss via CH3.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ch3.battle', 'tsla', ['tsla', 'spcx']], 'CH3.hooks.battle invoked for tsla+spcx');
  assert.equal(boundApi.fightBoss('alameda'), true, 'fightBoss launches Alameda FTX Lab via CH3.hooks.gate');
  assert.deepEqual(resumedSteps.at(-1), ['ch3.gate', 'hall'], 'CH3.hooks.gate(hall) invoked for alameda');
  runObj.lab = { cards: [] };
  assert.equal(boundApi.resetWorldServices(), true, 'resetWorldServices resets services');
  assert.equal(runObj.lab, undefined, 'resetWorldServices clears FTX Lab vending cache');
  STATE.bv = bv;
  resumedSteps = [];

  // Check seamless auto-resume for Console/Bookmarklet mode (normal + hard + Chapter 2)
  env.storage.setItem('crab-save', JSON.stringify({ run: { hp: 66, flags: {} }, world: { x: 12 } }));
  await boundApi.resumeRun('normal');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['adopt', 66, 12], ['openMap'], ['arrive']],
    'resumeRun unlocks audio, adopts saved run, opens map, and arrives seamlessly'
  );
  resumedSteps = [];
  env.storage.setItem('crab-hard', JSON.stringify({ run: { hp: 55, hard: { left: 10 }, flags: {} }, world: { x: 7 } }));
  await boundApi.resumeRun('hard');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['adopt', 55, 7], ['openMap'], ['arrive']],
    'resumeRun supports Hard Mode crab-hard save seamlessly'
  );
  resumedSteps = [];
  env.storage.setItem('crab-save-2', JSON.stringify({ run: { ch: 2, hp: 70, flags: {} }, world: { x: 9 } }));
  await boundApi.resumeRun('ch2');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ch2.resume', 70, 9]],
    'resumeRun supports Chapter 2 crab-save-2 seamlessly via CH2.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-save-3', JSON.stringify({ run: { ch: 3, hp: 74, flags: {} }, world: { x: 11 } }));
  await boundApi.resumeRun('ch3');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ch3.resume', 74, 11]],
    'resumeRun supports Chapter 3 crab-save-3 seamlessly via CH3.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-dark', JSON.stringify({ run: { dark: { light: 65 }, hp: 58, flags: {} }, world: { x: 4 } }));
  await boundApi.resumeRun('dark');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 58, 4]],
    'resumeRun supports Dark Mode crab-dark seamlessly via DARK.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-dark-ng', JSON.stringify({ run: { dark: { ng: true, slay: true }, hp: 180, flags: {} }, world: { x: 3 } }));
  await boundApi.resumeRun('dark-ng');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 180, 3]],
    'resumeRun supports Dark Mode NG+ crab-dark-ng seamlessly via DARK.resume'
  );

  resumedSteps = [];
  env.storage.setItem('crab-dark-0', JSON.stringify({ run: { dark: { raw: true, light: 70 }, hp: 54, flags: {} }, world: { x: 5 } }));
  await boundApi.resumeRun('dark-raw');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 54, 5]],
    'resumeRun supports Original Dark Mode (dark0) crab-dark-0 seamlessly via DARK.resume'
  );

  resumedSteps = [];
  env.storage.setItem('crab-ops', JSON.stringify({ run: { ch: 3, ops: { deaths: 0 }, hp: 62, flags: { breached: 1 } }, world: { x: 8 } }));
  await boundApi.resumeRun('ops');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ops.resume', 62, 8]],
    'resumeRun supports Chapter 3 Hard Mode crab-ops seamlessly via OPS.resume'
  );

  console.log('  [PASS] all 94 functional bridge, Dark Mode lighting, Ch3/Ops & auto-resume assertions passed!');
}

// 4. Direct unit test of installIsolation (rAF, localStorage, Web Audio, HTMLAudio -> zero double BGM!)
console.log('\n=== 4. Audio, rAF & Storage Isolation Verification ===');
{
  class FakeBaseAudioContext {
    constructor() { this._state = 'running'; this._time = 12.5; this.suspended = 0; this.closed = 0; }
    get state() { return this._state; }
    get currentTime() { return this._time; }
  }
  class FakeAudioContext extends FakeBaseAudioContext {
    suspend() { this.suspended++; this._state = 'suspended'; return Promise.resolve(); }
    close() { this.closed++; this._state = 'closed'; return Promise.resolve(); }
    resume() { this._state = 'running'; return Promise.resolve(); }
  }
  class FakeAudioBufferSourceNode {
    constructor(ctx) { this.context = ctx; this.started = 0; }
    start() { this.started++; }
  }
  class FakeOscillatorNode {
    constructor(ctx) { this.context = ctx; this.started = 0; }
    start() { this.started++; }
  }
  class FakeHTMLMediaElement {
    constructor(src = '') { this.src = src; this.muted = false; this.volume = 1; this.plays = 0; this.pauses = 0; }
    play() { this.plays++; return Promise.resolve(); }
    pause() { this.pauses++; }
  }

  // Simulate an ALREADY-RUNNING old game's AudioContext & Audio BEFORE CrabHook is injected
  const oldCtx = new FakeAudioContext();
  const oldAudio = new FakeHTMLMediaElement('assets/bgm/title.mp3');
  let oldAeCalled = 0;
  let rafCalls = 0;

  const listeners = new Map();
  const fakeWin = {
    AudioContext: FakeAudioContext,
    BaseAudioContext: FakeBaseAudioContext,
    AudioBufferSourceNode: FakeAudioBufferSourceNode,
    OscillatorNode: FakeOscillatorNode,
    HTMLMediaElement: FakeHTMLMediaElement,
    Audio: FakeHTMLMediaElement,
    requestAnimationFrame: () => ++rafCalls,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
    },
  };
  // Register old game's `ae` keydown listener (exact behavior of game-new.js `ae()`)
  fakeWin.addEventListener('keydown', () => {
    oldAeCalled++;
    if (oldCtx.state !== 'running') oldCtx.resume();
  });

  const written = new Map();
  const fakeStorageProto = {
    setItem(k, v) { written.set(k, v); },
    removeItem(k) { written.delete(k); },
  };
  const fakeLocalStore = Object.create(fakeStorageProto);

  const iso = installIsolation({
    win: fakeWin,
    doc: { querySelectorAll: () => [] },
    storageProto: fakeStorageProto,
    localStore: fakeLocalStore,
    KeyboardEventCtor: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    silenceImmediately: true,
  });

  // Verify old already-running AudioContext was immediately killed by silenceOldAudio()!
  assert.equal(oldAeCalled, 1, 'old ae() listener triggered via synthetic keydown');
  assert.equal(oldCtx.suspended, 1, 'old AudioContext suspended immediately');
  assert.equal(oldCtx.closed, 1, 'old AudioContext closed immediately');
  assert.equal(oldCtx.currentTime, -1e9, 'old AudioContext currentTime frozen to -1e9');

  // Verify old module calling new AudioContext() gets SilentAudioCtx
  const lateOldCtx = new fakeWin.AudioContext();
  assert.equal(lateOldCtx.__chaKilled, true, 'late unpatched new AudioContext returns SilentAudioCtx');
  assert.equal(lateOldCtx.state, 'running', 'SilentAudioCtx state is running');
  assert.equal(lateOldCtx.currentTime, -1e9, 'SilentAudioCtx currentTime is -1e9');

  // Verify old AudioBufferSourceNode / OscillatorNode / HTMLAudioElement are silenced
  const oldSrcNode = new FakeAudioBufferSourceNode(oldCtx);
  oldSrcNode.start();
  assert.equal(oldSrcNode.started, 0, 'old AudioBufferSourceNode.start blocked');
  const oldOscNode = new FakeOscillatorNode(oldCtx);
  oldOscNode.start();
  assert.equal(oldOscNode.started, 0, 'old OscillatorNode.start blocked');
  await oldAudio.play();
  assert.equal(oldAudio.plays, 0, 'old HTMLAudioElement.play blocked');
  assert.equal(oldAudio.muted, true, 'old HTMLAudioElement muted');
  assert.equal(oldAudio.pauses, 1, 'old HTMLAudioElement paused');

  // Verify patched module's tagged AudioContext & Audio work normally!
  const newCtx = new iso.PatchedAudioCtx();
  assert.equal(newCtx.state, 'running', 'patched AudioContext state works normally');
  assert.equal(newCtx.currentTime, 12.5, 'patched AudioContext currentTime works normally');
  assert.equal(newCtx.closed, 0, 'patched AudioContext NOT closed');
  const newSrcNode = new FakeAudioBufferSourceNode(newCtx);
  newSrcNode.start();
  assert.equal(newSrcNode.started, 1, 'patched AudioBufferSourceNode.start works normally');
  const newAudio = new iso.PatchedAudio('assets/bgm/map.mp3');
  await newAudio.play();
  assert.equal(newAudio.plays, 1, 'patched HTMLAudioElement.play works normally');

  // Verify rAF & localStorage isolation
  assert.equal(fakeWin.requestAnimationFrame(() => {}), 0, 'untagged old rAF blocked');
  assert.equal(iso.taggedRAF(() => {}), 1, 'generation-tagged rAF allowed');
  fakeLocalStore.setItem('crab-hard', 'corrupt');
  assert.equal(written.has('crab-hard'), false, 'old module blocked from overwriting protected save key');
  fakeLocalStore.setItem('crab-save-2', 'corrupt');
  assert.equal(written.has('crab-save-2'), false, 'old module blocked from overwriting Chapter 2 save key');
  fakeLocalStore.setItem('crab-save-3', 'corrupt');
  assert.equal(written.has('crab-save-3'), false, 'old module blocked from overwriting Chapter 3 save key');
  fakeLocalStore.setItem('crab-cloud', 'corrupt');
  assert.equal(written.has('crab-cloud'), false, 'old module blocked from overwriting cloud save key');
  fakeLocalStore.setItem('fishing-crab-master-v1', 'corrupt');
  assert.equal(written.has('fishing-crab-master-v1'), false, 'old module blocked from overwriting fishing minigame key');
  fakeLocalStore.setItem('crab-dark', 'corrupt');
  assert.equal(written.has('crab-dark'), false, 'old module blocked from overwriting Dark Mode save key');
  fakeLocalStore.setItem('crab-dark-ng', 'corrupt');
  assert.equal(written.has('crab-dark-ng'), false, 'old module blocked from overwriting Dark Mode NG+ save key');
  iso.safeSetItem('crab-hard', 'clean');
  assert.equal(written.get('crab-hard'), 'clean', 'safeSetItem writes protected save key');
  iso.safeSetItem('crab-room', 'ABCD');
  fakeLocalStore.removeItem('crab-room');
  assert.equal(written.get('crab-room'), 'ABCD', 'old module blocked from deleting protected crab-room key');
  iso.safeRemoveItem('crab-room');
  assert.equal(written.has('crab-room'), false, 'safeRemoveItem removes protected key when called by patched module');
  iso.restore();

  console.log('  [PASS] all 29 audio, rAF & storage isolation assertions passed!');
}

// 5. Smart Auto Battle AI Verification
console.log('\n=== 5. Smart Auto Battle AI Verification ===');
{
  const autoCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 10 }, up: { dmg: 15 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 12 }, up: { block: 16 } },
    macro: { id: 'macro', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'neutral', kw: [], n: {} },
    conflict: { id: 'conflict', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    node_modules: { id: 'node_modules', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    nullptr: { id: 'nullptr', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    clone: { id: 'clone', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: [], pick: true, n: {} },
    drop: { id: 'drop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { dmg: 5, per: 4 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * (b.exhaust?.length || 0) }) },
    d_effect: { id: 'd_effect', type: 'power', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: { v: 14 } },
    d_catch: { id: 'd_catch', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: {} },
    d_todo: { id: 'd_todo', type: 'attack', target: 'enemy', cost: 0, rarity: 'final', school: 'dirty', kw: ['sure'], n: {} },
    d_btw: { id: 'd_btw', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: { v: 4 } },
    d_quit: { id: 'd_quit', type: 'skill', target: 'enemy', cost: 1, rarity: 'dirty', school: 'dirty', kw: ['exhaust'], n: {} },
    asm: { id: 'asm', type: 'attack', target: 'enemy', cost: 1, rarity: 'legendary', school: 'unsafe', kw: ['unsafe'], n: { hp: 6, dmg: 38 } },
    gc: { id: 'gc', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'unsafe', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    bench: { id: 'bench', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: ['sure'], n: { mul: 2 }, up: { mul: 3 } },
    flyer: { id: 'flyer', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'riir', kw: [], n: { riir: 4 }, up: { riir: 6 } },
    deprecated: { id: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'riir', kw: [], n: { dmg: 5, vuln: 2 } },
    martyr: { id: 'martyr', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'riir', kw: [], n: { v: 2 } },
    online: { id: 'online', type: 'skill', target: 'all', cost: 0, rarity: 'rare', school: 'riir', kw: [], n: { draw: 1, riir: 2 } },
    issues: { id: 'issues', type: 'skill', target: 'random', cost: 1, rarity: 'rare', school: 'riir', kw: [], n: { riir: 4, times: 3 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 } },
    x_heal: { id: 'x_heal', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', ai: true, kw: ['exhaust'], n: { heal: 9 } },
    x_loop: { id: 'x_loop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { dmg: 5, times: 4 } },
    x_rewrite: { id: 'x_rewrite', type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'ai', ai: true, kw: [], n: { dmg: 60 } },
    x_same: { id: 'x_same', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { block: 9 } },
    mut_borrow: { id: 'mut_borrow', type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'own', kw: ['borrow'], n: { dmg: 15 } },
    own_system: { id: 'own_system', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { v: 4 } },
    arcmutex: { id: 'arcmutex', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { v: 1 } },
    pain: { id: 'pain', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 } },
    rfc: { id: 'rfc', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: [], n: { block: 7, down: 2 } },
    turbofish: { id: 'turbofish', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'neutral', kw: ['sure'], n: { dmg: 7 }, up: { dmg: 10 } },
    riir: { id: 'riir', type: 'skill', target: 'enemy', cost: 1, rarity: 'common', school: 'riir', kw: [], n: { riir: 6 }, up: { riir: 9 } },
    move_heavy: { id: 'move_heavy', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: ['move'], n: { dmg: 17 } },
    fearless: { id: 'fearless', type: 'attack', target: 'all', cost: 'X', rarity: 'epic', school: 'own', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    leak: { id: 'leak', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], n: { hp: 3, en: 2 } },
    transmute: { id: 'transmute', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], pick: true, n: { hp: 2 }, up: { upRare: 1 } },
    nightly: { id: 'nightly', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 } },
    x_hit: { id: 'x_hit', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'ai', ai: true, kw: [], n: { dmg: 8 } },
    x_ship: { id: 'x_ship', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { dmg: 8, times: 0 } },
    x_short: { id: 'x_short', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: {} },
    x_idle: { id: 'x_idle', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { dmg: 10 } },
    x_paste: { id: 'x_paste', type: 'skill', target: 'self', cost: 1, up: { cost: 0 }, rarity: 'rare', school: 'ai', ai: true, kw: [], pick: true, pickOf: c => autoCards[c.id].type === 'attack', n: {} },
    x_free: { id: 'x_free', type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { dmg: 9 } },
    x_mock: { id: 'x_mock', type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { weak: 2 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    inj_tokens: { id: 'inj_tokens', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { weak: 2, vuln: 2 } },
    d_important: { id: 'd_important', type: 'attack', target: 'enemy', cost: 1, rarity: 'dirty', school: 'dirty', kw: ['sure'], n: { dmg: 40 } },
    ai_sorry: { id: 'ai_sorry', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', ai: true, kw: ['stay'], n: {} },
    leakmem: { id: 'leakmem', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    debt: { id: 'debt', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    k_deprecated: { id: 'k_deprecated', pic: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'riir', kw: [], n: { dmg: 5, vuln: 2 } },
    fork_alt: { id: 'fork_alt', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 8 }, up: { dmg: 12 } },
    fork_pr: { id: 'fork_pr', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 7, per: 4 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * b.hand.filter(c => c.temp).length }) },
    contrib: { id: 'contrib', type: 'attack', target: 'random', cost: 0, rarity: 'token', school: 'fork', kw: [], n: { dmg: 3, block: 2 } },
    fork_fork: { id: 'fork_fork', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'fork', pick: true, kw: [], n: { copies: 1 }, up: { copies: 2 } },
    t_double: { id: 't_double', type: 'skill', target: 'self', cost: 2, rarity: 'epic', school: 'tank', kw: ['exhaust'], n: {}, up: { cost: 1 } },
    t_switch: { id: 't_switch', type: 'attack', target: 'all', cost: 2, rarity: 'legendary', school: 'tank', kw: [], n: { dmg: 0 }, dyn: b => ({ dmg: b.player?.block || 0 }) },
    fork_army: { id: 'fork_army', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'fork', kw: [], n: { dmg: 3, times: 1 }, dyn: b => ({ times: (b.playedThisTurn || 0) + 1 }) },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 } },
    inj_ignore: { id: 'inj_ignore', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: ['exhaust'], n: { confuse: 1 } },
    inj_roleplay: { id: 'inj_roleplay', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'inject', kw: [], n: { draw: 1 } },
    inj_err: { id: 'inj_err', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { err: 3 } },
    inj_jail: { id: 'inj_jail', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { dmg: 8 } },
    inj_system: { id: 'inj_system', type: 'skill', target: 'enemy', cost: 1, rarity: 'special', school: 'inject', kw: ['exhaust'], n: { turns: 2 } },
    hand_line: { id: 'hand_line', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'hand', kw: [], n: { dmg: 5, craft: 1 } },
    hand_comment: { id: 'hand_comment', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'hand', kw: [], n: { draw: 1, craft: 1 } },
    hand_offline: { id: 'hand_offline', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'hand', kw: [], n: { craft: 3, draw: 2 } },
    hand_masterpiece: { id: 'hand_masterpiece', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'hand', kw: [], n: { dmg: 16 } },
    hand_kata: { id: 'hand_kata', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'hand', kw: [], n: { dmg: 5, times: 2 }, dyn: (b, t) => ({ times: t.times + +((b.player?.st?.craft || 0) >= 3) }) },
    tab_prompt: { id: 'tab_prompt', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'tab', tabless: true, kw: [], n: { block: 7 } },
    tab_vibe: { id: 'tab_vibe', type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'tab', kw: ['exhaust'], n: { dmg: 20, bugs: 2 } },
    s_open: { id: 's_open', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 12 } },
    s_prompt: { id: 's_prompt', type: 'skill', target: 'self', cost: 'X', rarity: 'short', school: 'short', kw: [], n: { pct: 6 } },
    s_report: { id: 's_report', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 4 } },
    s_exodus: { id: 's_exodus', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 7, draw: 1 } },
    s_plug: { id: 's_plug', type: 'skill', target: 'self', cost: 0, rarity: 'short', school: 'short', kw: [], n: { block: 6 } },
    s_audit: { id: 's_audit', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { draw: 1 } },
    dk_slop: { id: 'dk_slop', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: [], n: {} },
    dk_bite: { id: 'dk_bite', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    dk_baidu: { id: 'dk_baidu', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 7 } },
    dk_water: { id: 'dk_water', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 6 } },
    dk_tape: { id: 'dk_tape', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { block: 11, wear: 4 } },
    dk_extinguisher: { id: 'dk_extinguisher', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { block: 8, weak: 1, wear: 3 } },
    dk_crowbar: { id: 'dk_crowbar', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'sense', kw: [], n: { dmg: 20, wear: 3 } },
    dk_smack: { id: 'dk_smack', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 5, vuln: 2 } },
    dk_brick: { id: 'dk_brick', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 14, wear: 3 } },
    dk_bandage: { id: 'dk_bandage', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'sense', kw: [], n: { block: 3 } },
    dk_manual: { id: 'dk_manual', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { draw: 2 } },
    dk_reboot: { id: 'dk_reboot', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 2 } },
    dk_frisk: { id: 'dk_frisk', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { dmg: 8, heal: 6 } },
    dk_paper: { id: 'dk_paper', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { craft: 2, draw: 1 } },
    dk_ups: { id: 'dk_ups', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { v: 3 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 } },
    dk_candle: { id: 'dk_candle', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: ['exhaust'], n: { heal: 6 } },
    dk_medkit: { id: 'dk_medkit', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: ['exhaust'], n: { heal: 15 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'sense', kw: [], n: { light: 5, vuln: 3 } },
    dk_kr: { id: 'dk_kr', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { dmg: 30, wear: 2 } },
    dk_highbeam: { id: 'dk_highbeam', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 4, dmg: 14 } },
    dk_bios: { id: 'dk_bios', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { e: 2, draw: 3 } },
    dk_generator: { id: 'dk_generator', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 } },
    ds_punch: { id: 'ds_punch', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 26 } },
    ds_busy: { id: 'ds_busy', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { block: 24 } },
    ds_kick: { id: 'ds_kick', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 18, vuln: 2 } },
    ds_upper: { id: 'ds_upper', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 30, e: 1 } },
    ds_think: { id: 'ds_think', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { draw: 3, e: 1 } },
    ds_price: { id: 'ds_price', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: {} },
    ds_r1: { id: 'ds_r1', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { draw: 1 } },
    ds_distill: { id: 'ds_distill', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 2 } },
    ds_chan: { id: 'ds_chan', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { dmg: 13, times: 4 } },
    ds_charge: { id: 'ds_charge', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 70 } },
    ds_slam: { id: 'ds_slam', type: 'attack', target: 'all', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 32 } },
    t_check: { id: 't_check', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'tank', kw: [], n: { draw: 2, block: 4 } },
    coffee: { id: 'coffee', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: ['move'], n: { en: 1, draw: 1 }, up: { en: 2, draw: 1 } },
    fc_chain: { id: 'fc_chain', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'check', kw: [], n: { block: 6, debunk: 1 } },
    fc_image: { id: 'fc_image', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'check', kw: [], n: { dmg: 10 } },
    fc_report: { id: 'fc_report', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { dmg: 7, vuln: 2 } },
    fc_bait: { id: 'fc_bait', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'check', kw: [], n: { draw: 2 } },
    fc_unplug: { id: 'fc_unplug', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { dmg: 6 } },
    lv_whale: { id: 'lv_whale', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'lever', whale: true, kw: [], n: { dmg: 22 } },
    lv_long: { id: 'lv_long', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'lever', kw: [], n: { dmg: 14, draw: 1 } },
    lv_stop: { id: 'lv_stop', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 9 } },
    lv_margin: { id: 'lv_margin', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'lever', kw: [], n: { hp: 3, en: 2 } },
    st_cold: { id: 'st_cold', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'stake', pick: true, kw: [], n: { block: 8 } },
    st_halving: { id: 'st_halving', type: 'skill', target: 'enemy', cost: 2, rarity: 'epic', school: 'stake', kw: ['exhaust'], n: { max: 50 } },
    lq_add: { id: 'lq_add', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'pool', kw: ['exhaust'], n: { liq: 2 } },
    lq_arb: { id: 'lq_arb', type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'pool', kw: [], n: { dmg: 4, draw: 1 } },
    lq_flash: { id: 'lq_flash', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'pool', kw: ['exhaust'], n: { en: 3, hurt: 8 } },
    lq_swap: { id: 'lq_swap', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'pool', pick: true, kw: [], n: { draw: 1 } },
    lq_burn: { id: 'lq_burn', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'pool', pick: true, kw: [], n: { liq: 2 } },
    fn_key: { id: 'fn_key', type: 'skill', target: 'self', cost: 1, rarity: 'fake', school: 'fake', fake: true, kw: ['exhaust'], n: {} },
    fn_pnp: { id: 'fn_pnp', type: 'skill', target: 'self', cost: 0, rarity: 'fake', school: 'fake', fake: true, kw: ['unplayable'], n: {} },
    tr_up: { id: 'tr_up', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 8, cash: 40, hurt: 12 } },
    tr_down: { id: 'tr_down', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 8, cash: 40, hurt: 12 } },
    tr_pump: { id: 'tr_pump', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 6 } },
    tr_dump: { id: 'tr_dump', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 6 } },
    tr_squeeze: { id: 'tr_squeeze', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, pct: 7 } },
    tr_take: { id: 'tr_take', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 30 } },
    tr_iceberg: { id: 'tr_iceberg', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 9 } },
    tr_pure: { id: 'tr_pure', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5 } },
    tr_halt: { id: 'tr_halt', type: 'skill', target: 'self', cost: 2, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 4 } },
  };

  class AutoBattleEngine {
    constructor() {
      this.turn = 1; this.energy = 2; this.maxEnergy = 3; this.over = null; this.paused = null;
      this.flags = {}; this.popupCount = 0; this.inspector = null; this.relics = new Set();
      this.ch2 = false; this.tabs = 0; this.last = null; this.gen = false; this.recent = []; this.playedThisTurn = 0;
      this.ch3 = false; this.levers = 0; this.lever = 0; this.live = null; this.rule = {};
      this.run = { dark: null };
      this.player = { hp: 40, maxHp: 75, block: 0, st: {} };
      this.enemies = [
        { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 5, times: 1 }, def: {} },
        { i: 1, id: 'e1', hp: 8, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} },
      ];
      this.hand = [];
      this.draw_ = [];
      this.discard = [];
      this.exhaust = [];
      this.trash = [];
      this.played = [];
      this.tabbed = [];
      this.generated = [];
      this.pulledLevers = 0;
    }
    canTab() { return !!(this.ch2 && this.tabs > 0 && !this.player.st.notab && (this.gen ? this.recent.length : this.last)); }
    tab() { if (!this.canTab()) return false; this.tabs--; this.tabbed.push(this.last.id); return true; }
    generate(idx = 0) { if (!this.canTab() || !this.recent[idx]) return false; this.tabs--; this.generated.push(this.recent[idx].id); return true; }
    canLever() { return !!(this.ch3 && !this.over && !this.paused && this.levers > 0); }
    pullLever() { if (!this.canLever()) return false; this.levers--; this.lever++; this.pulledLevers++; this.flags.levered = true; return true; }
    has(id) { return this.relics.has(id); }
    alive() { return this.enemies.filter(e => e.alive && !e.def?.screen); }
    anyAttack() { return this.alive().some(e => e.move?.dmg != null); }
    intentView(e) {
      if (e.def?.hidden) return { kind: 'unknown', name: 'undefined', note: '' };
      return e.move ? { dmg: e.move.dmg, times: e.move.times || 1 } : null;
    }
    incoming(e, n) { return n; }
    outgoing(n) {
      let v = n + (this.has('keyboard') && !this.flags.keyed ? 8 : 0);
      if (this.player?.st?.focus) v *= 2;
      if (this.player?.st?.four && (this.flags?.hits || 0) + 1 === this.player.st.four) v *= 3;
      return Math.max(0, Math.floor(v));
    }
    cost(c) {
      if (c.urge != null) return 0;
      const def = autoCards[c.id];
      const base = c.up && def.up?.cost != null ? def.up.cost : def.cost;
      if (base === 'X') return c.free ? 0 : 'X';
      if (c.free) return 0;
      const n2Extra = c.bugs?.includes('n2') ? (this.playedThisTurn || 0) : 0;
      const eff = Math.max(0, base + n2Extra);
      if (typeof base === 'number' && eff >= 2 && this.has('usb') && !this.flags.usb) return 0;
      return eff;
    }
    canPlay(c) {
      if (c.urge != null) return !this.flags.halt;
      const d = autoCards[c.id];
      if (!d || this.flags.halt || d.kw.includes('unplayable')) return false;
      if (c.lock != null && this.enemies[c.lock]?.alive) return false;
      if (d.pick && !this.hand.some(x => x !== c && (!d.pickOf || d.pickOf(x)))) return false;
      if (d.n?.light && (this.run?.dark?.light ?? 100) < d.n.light) return false;
      const cst = this.cost(c);
      return cst === 'X' ? this.energy > 0 : this.energy >= cst;
    }
    closePopup() { if (this.popupCount > 0) this.popupCount--; }
    play(uid, target, pick) {
      const idx = this.hand.findIndex(c => c.uid === uid);
      if (idx < 0) return false;
      const c = this.hand.splice(idx, 1)[0];
      const cst = this.cost(c);
      this.energy -= cst === 'X' ? this.energy : cst;
      this.played.push({ id: c.id, uid, target, pick });
      return true;
    }
  }

  const ab = new AutoBattleEngine();
  const abv = {
    b: ab, locked: false, pumping: false, drag: null, run: { stats: { cards: 0 } },
    stuffed: [], ended: 0, pumped: 0,
    doStuff(uid, slot) { this.stuffed.push({ uid, slot }); ab.hand = ab.hand.filter(c => c.uid !== uid); },
    pump() { this.pumped++; },
    end() { this.ended++; },
  };
  const autoState = { run: { hp: 40, maxHp: 75, gold: 0, deck: [], relics: [] }, bv: abv };
  const autoEnv = {
    doc: { querySelector: () => null, querySelectorAll: () => [] },
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    loc: { reload: () => {} },
  };
  let autoApi = null;
  const autoH = {
    _noAutoLoop: true,
    cfg: { autoBattle: true, godMode: false, oneShot: false, infEnergy: false, dmgMult: 1, noPopups: false, noJunk: false, freezeFoes: false, speedMult: 1, noVisualFx: false },
    _bind(api) { autoApi = api; },
  };
  attachCrabHookBridge(autoH, { BattleEngine: AutoBattleEngine, CARDS: autoCards, STATE: autoState, SPEEDS: [1, 1.8] }, autoEnv);

  // 5a. Auto-closes popups first
  ab.popupCount = 2;
  assert.equal(autoApi.stepAutoBattle(), true);
  assert.equal(ab.popupCount, 1, 'auto closes popup before playing cards');
  ab.popupCount = 0;

  // 5b. C++ Inspector stuffs nullptr into null slot immediately
  ab.inspector = { locked: false, buf: [] };
  ab.hand = [{ uid: 1, id: 'println' }, { uid: 2, id: 'nullptr' }];
  assert.equal(autoApi.stepAutoBattle(), true);
  assert.deepEqual(abv.stuffed[0], { uid: 2, slot: 'null' }, 'stuffs nullptr into null slot for instant BSOD');
  ab.inspector = null;

  // 5c. Omega d_todo / d_catch priority
  ab.enemies[0].key = 'free';
  ab.hand = [{ uid: 10, id: 'println' }, { uid: 11, id: 'd_catch' }];
  ab.energy = 2;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'prioritizes d_catch against Omega free()');
  ab.enemies[0].key = 'atk';
  ab.hand = [{ uid: 12, id: 'println' }, { uid: 13, id: 'd_todo' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_todo', 'prioritizes d_todo finisher');

  // 5d. Lethal targeting picks killable high-threat enemy (e1, hp=8, dmg=20) & skips neg/node_modules
  ab.energy = 2;
  ab.hand = [
    { uid: 20, id: 'node_modules' },
    { uid: 21, id: 'println', neg: true },
    { uid: 22, id: 'println' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 22, 'skips node_modules & negated card, plays real println');
  assert.equal(ab.played.at(-1).target, 1, 'targets killable high-threat enemy e1');

  // 5e. Clone picks best non-clone card directly without hanging on modal
  ab.energy = 1;
  ab.hand = [{ uid: 30, id: 'clone' }, { uid: 31, id: 'clone' }, { uid: 32, id: 'asm' }];
  ab.player.hp = 40;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'clone', 'plays 0-cost clone');
  assert.equal(ab.played.at(-1).pick, 32, 'clone picks asm and never clones another clone');

  // 5f. Never suicides via unsafe self-damage when HP is critically low & God Mode is off
  ab.energy = 1;
  ab.player.hp = 8;
  ab.hand = [{ uid: 40, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 1, 'refuses suicidal unsafe card and ends turn instead');

  // 5g. GC skips when 0 junk across all piles, and plays when junk exists in draw/discard/hand
  ab.energy = 1;
  ab.player.hp = 40;
  ab.draw_ = [];
  ab.discard = [];
  ab.hand = [{ uid: 45, id: 'gc' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 2, 'skips gc when 0 junk exists across hand/draw/discard');

  ab.energy = 1;
  ab.discard = [{ uid: 46, id: 'leakmem' }, { uid: 47, id: 'leakmem' }];
  ab.hand = [{ uid: 48, id: 'gc' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'gc', 'plays gc when junk exists in discard pile');
  ab.discard = [];

  // 5h. Bench preserves RIIR stacks on healthy enemies, plays RIIR cards first, and fires on lethal / end-of-turn finish / big stacks
  ab.energy = 1;
  ab.enemies[0].hp = 120; ab.enemies[0].block = 0; ab.enemies[0].st = {};
  ab.enemies[1].st = {};
  ab.hand = [{ uid: 49, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 3, 'skips bench when no enemy has riir stacks');

  // Healthy enemy (120 HP) with only 8 RIIR: holds bench instead of halving stacks to 4!
  ab.energy = 1;
  ab.enemies[0].st = { riir: 8 };
  ab.hand = [{ uid: 51, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 4, 'holds bench on healthy enemy with low/medium RIIR (8) so stacks keep ticking');

  // Even with high RIIR (20), plays playable RIIR-stacking flyer FIRST before detonating bench!
  ab.energy = 2;
  ab.enemies[0].st = { riir: 20 };
  ab.hand = [{ uid: 510, id: 'bench' }, { uid: 511, id: 'flyer' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'flyer', 'stacks flyer BEFORE detonating bench even at high RIIR (20)');

  // Fires bench when dmg + end-of-turn halved RIIR tick finishes enemy (24 HP <= 10*2 + 5)
  ab.energy = 1;
  ab.enemies[0].hp = 24;
  ab.enemies[0].st = { riir: 10 };
  ab.hand = [{ uid: 512, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'bench', 'fires bench as finisher when bench dmg + remaining RIIR tick kills target');
  assert.equal(ab.played.at(-1).target, 0, 'bench targets enemy with riir');

  // Fires bench+ with vuln (1.5x) exact lethal: 10 * 3 * 1.5 = 45 >= 45
  ab.energy = 1;
  ab.enemies[0].hp = 45;
  ab.enemies[0].st = { riir: 10, vuln: 2 };
  ab.hand = [{ uid: 513, id: 'bench', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'bench', 'accounts for vuln 1.5x on bench+ lethal');
  ab.enemies[0].hp = 50;
  ab.enemies[0].st = {};

  // 5i. d_quit skips when no enemy is attacking; d_btw plays before attacks
  ab.energy = 2;
  ab.enemies.forEach(e => { e.move = { block: 5 }; });
  ab.hand = [{ uid: 52, id: 'd_quit' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 5, 'skips d_quit when no enemy intends to attack');

  ab.energy = 2;
  ab.enemies[0].move = { dmg: 10, times: 1 };
  ab.enemies[1].hp = 50;
  ab.hand = [{ uid: 53, id: 'println' }, { uid: 54, id: 'd_btw' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_btw', 'plays d_btw (+pride) before attacks');

  // 5j. fearless (cost 'X'): skips when free (top-left 0 -> x=0), clone never clones fearless, plays when real X & energy > 0
  ab.energy = 3;
  ab.hand = [{ uid: 55, id: 'fearless', free: true }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 6, 'skips 0-cost/free fearless because x=0 deals 0 damage');

  ab.energy = 2;
  ab.hand = [{ uid: 56, id: 'clone' }, { uid: 57, id: 'fearless' }, { uid: 58, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'clone', 'plays clone');
  assert.equal(ab.played.at(-1).pick, 58, 'clone skips fearless and picks println instead');

  ab.energy = 3;
  ab.hand = [{ uid: 59, id: 'fearless' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fearless', 'plays real X-cost fearless when energy > 0');

  // 5k. Anti-suicide buff & conflict protection
  ab.energy = 3;
  ab.player.hp = 50;
  ab.hand = [{ uid: 61, id: 'leak' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 7, 'skips self-damaging leak when extra energy is not needed');

  autoH.cfg.infEnergy = true;
  ab.energy = 3;
  ab.player.hp = 60;
  ab.hand = [{ uid: 62, id: 'leak' }, { uid: 63, id: 'nightly' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 8, 'skips leak & nightly when infEnergy is on and godMode is off');
  autoH.cfg.infEnergy = false;

  ab.energy = 2;
  ab.player.hp = 20;
  ab.hand = [{ uid: 64, id: 'nightly' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 9, 'skips nightly bleed buff when HP is low');

  ab.energy = 0;
  ab.player.hp = 2;
  ab.hand = [{ uid: 65, id: 'conflict' }, { uid: 66, id: 'conflict' }, { uid: 67, id: 'macro' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 10, 'skips 0-cost card when conflict recoil would kill player');

  ab.energy = 2;
  ab.player.hp = 6;
  ab.enemies[0].hp = 10;
  ab.enemies[1].alive = false;
  ab.hand = [{ uid: 68, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 11, 'blocks unsafe card when hp <= unsafe hp cost even if attack would kill enemy');
  ab.enemies[1].alive = true;

  // 5l. Hard Mode new cards & AI bugs (`x_ship`, `x_short`, `x_idle`, `x_paste`, `blood`, `halt`, `ai_sorry`)
  ab.energy = 2;
  ab.player.hp = 40;
  ab.enemies[0].hp = 50; ab.enemies[0].move = { dmg: 10, times: 1 };
  ab.enemies[1].hp = 50; ab.enemies[1].alive = true; ab.enemies[1].move = { block: 8 };
  ab.hand = [{ uid: 70, id: 'x_ship' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 12, 'skips x_ship when 0 junk cards in hand');
  ab.hand = [{ uid: 71, id: 'x_ship' }, { uid: 72, id: 'ai_sorry' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_ship', 'plays x_ship when ai_sorry junk is in hand (does not waste ai_sorry first)');

  ab.energy = 2;
  ab.hand = [
    { uid: 73, id: 'x_short' },
    { uid: 74, id: 'ai_sorry' },
    { uid: 75, id: 'ai_sorry' },
    { uid: 76, id: 'ai_sorry' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 13, 'skips x_short when hand has > 3 cards (would do nothing)');
  ab.hand = [{ uid: 77, id: 'x_short' }, { uid: 78, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_short', 'plays x_short before attack when hand.length <= 3');

  ab.energy = 2;
  ab.hand = [{ uid: 79, id: 'x_idle' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'x_idle targets non-attacking enemy for 3x damage');

  ab.energy = 2;
  ab.hand = [{ uid: 80, id: 'x_paste' }, { uid: 81, id: 'borrowck' }, { uid: 82, id: 'mut_borrow' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_paste', 'plays x_paste setup card');
  assert.equal(ab.played.at(-1).pick, 82, 'x_paste pickOf selects 2-cost attack mut_borrow, not skill borrowck');

  ab.energy = 2;
  ab.player.hp = 40;
  ab.hand = [{ uid: 83, id: 'x_hit', bugs: ['halt'] }, { uid: 84, id: 'x_hit' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 84, 'plays non-halt card before halt-bugged card');

  ab.energy = 2;
  ab.player.hp = 4;
  ab.hand = [{ uid: 85, id: 'x_hit', bugs: ['blood'] }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 14, 'blocks blood-bugged card when HP would drop to 0');

  // 5m. e404 (找不到蟹 / dodge), svelte (slim), and corro (thorns) adaptation
  ab.energy = 2;
  ab.player.hp = 40;
  ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'e404', hp: 50, maxHp: 70, block: 0, alive: true, st: { dodge: 1 }, key: 'none', move: { dmg: 14, times: 1 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'git', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} };
  ab.hand = [{ uid: 86, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'normal attack targets non-dodge enemy over e404');

  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 87, id: 'move_heavy' }, { uid: 88, id: 'turbofish' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'turbofish', 'prefers sure/AoE turbofish over missable move_heavy vs e404');

  ab.energy = 2;
  ab.hand = [{ uid: 89, id: 'println' }, { uid: 90, id: 'riir' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'riir', 'prefers guaranteed RIIR over missable println vs e404');

  ab.energy = 1;
  ab.hand = [{ uid: 91, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'still plays normal attack vs e404 when no sure/AoE/RIIR in hand');

  ab.enemies[0] = { i: 0, id: 'svelte', hp: 35, maxHp: 35, block: 0, alive: true, slim: true, st: {}, key: 'atk', move: { dmg: 9, times: 1 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 92, id: 'move_heavy' }, { uid: 93, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels svelte slim shield with cheap println before nuke');

  ab.enemies[0] = { i: 0, id: 'corro', hp: 80, maxHp: 105, block: 0, alive: true, st: { thorns: 5 }, key: 'poke', move: { dmg: 13, times: 1 }, def: {} };
  ab.player.hp = 5;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 94, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 15, 'refuses to suicide into corro thorns recoil when HP <= thorns');

  ab.enemies[0] = { i: 0, id: 'javascript', hp: 44, maxHp: 44, block: 0, alive: true, st: {}, key: 'plus', move: { dmg: 15, times: 1 }, def: { hidden: true } };
  ab.player.hp = 30;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 95, id: 'println' }, { uid: 96, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'sees through javascript hidden intent and blocks incoming 15 dmg');

  ab.enemies[0] = { i: 0, id: 'c', hp: 6, maxHp: 64, block: 0, alive: true, st: {}, key: 'cpy', move: { block: 5 }, def: {} };
  ab.player.hp = 8;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 97, id: 'println' }, { uid: 98, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'blocks before killing C so core-dumped 10 dmg does not kill player');

  ab.enemies[0] = { i: 0, id: 'redis', hp: 46, maxHp: 46, block: 8, hole: false, alive: true, st: { keep: 1 }, key: 'set', move: { block: 5 }, def: {} };
  ab.player.hp = 6;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 99, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 16, 'refuses to break redis shield when cache-break 8 dmg would kill player');

  ab.enemies[0] = { i: 0, id: 'php', hp: 20, maxHp: 60, block: 0, alive: true, revived: false, st: {}, key: 'query', move: { dmg: 10, times: 1 }, def: { revive: () => 20 } };
  ab.player.hp = 10;
  ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 100, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 17, 'does not treat unrevived PHP as killsAll for risky unsafe self-damage');

  ab.enemies[0] = { i: 0, id: 'vuejs', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'comp', move: { block: 5 }, def: {} };
  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 101, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 18, 'skips pure block card vs non-attacking vuejs to avoid feeding it free block');

  // 5n. Card synergy & anti-waste checks
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 75;
  ab.player.maxHp = 75;
  ab.player.block = 0;
  ab.player.st = {};
  ab.energy = 1;
  ab.hand = [{ uid: 103, id: 'x_heal' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 19, 'skips exhaustable x_heal at full HP even at 0 cost');

  ab.player.hp = 50;
  ab.energy = 3;
  ab.hand = [{ uid: 104, id: 'macro' }, { uid: 105, id: 'deprecated' }, { uid: 106, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'deprecated', 'plays deprecated (vuln) BEFORE macro so deprecated does not steal macro 2x');
  ab.player.st = { macro: 1 };
  ab.hand = [{ uid: 107, id: 'deprecated' }, { uid: 108, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'when macro is active, fires heavy attack instead of letting deprecated steal 2x');
  ab.player.st = {};

  ab.energy = 2;
  ab.hand = [{ uid: 109, id: 'flyer' }, { uid: 110, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'martyr', 'plays martyr power BEFORE flyer so flyer gains bonus RIIR');

  ab.energy = 0;
  ab.hand = [
    { uid: 111, id: 'zero_cost' },
    { uid: 112, id: 'nullptr' }, { uid: 113, id: 'nullptr' }, { uid: 114, id: 'nullptr' },
    { uid: 115, id: 'nullptr' }, { uid: 116, id: 'nullptr' }, { uid: 117, id: 'nullptr' },
    { uid: 118, id: 'nullptr' }, { uid: 119, id: 'nullptr' }, { uid: 120, id: 'nullptr' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 20, 'skips pure draw card when hand is already full (10 cards)');

  ab.enemies[0].move = { dmg: 36, times: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 121, id: 'd_catch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'uses d_catch to nullify massive 36-dmg incoming hit');

  // 5o. Relic & Hard Mode bug ordering
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 5, times: 1 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.player.st = {};
  ab.relics = new Set(['firewall']);
  ab.energy = 1;
  ab.hand = [{ uid: 123, id: 'borrowck' }, { uid: 124, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'attacks instead of blocking <=6 dmg already covered by firewall relic');

  ab.relics = new Set(['keyboard']);
  ab.flags = {};
  ab.energy = 2;
  ab.hand = [{ uid: 125, id: 'deprecated' }, { uid: 126, id: 'x_loop' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_loop', 'uses 4-hit x_loop to maximize keyboard +8/hit before deprecated');

  ab.relics = new Set(['usb']);
  ab.flags = {};
  ab.energy = 1;
  ab.hand = [{ uid: 127, id: 'mut_borrow' }, { uid: 128, id: 'x_rewrite' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_rewrite', 'uses usb free-cast on 3-cost x_rewrite over 2-cost mut_borrow');
  ab.relics = new Set();

  ab.energy = 2;
  ab.hand = [{ uid: 129, id: 'x_hit' }, { uid: 130, id: 'x_hit', bugs: ['n2'] }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 130, 'plays n2-bugged card early before its cost escalates');

  // 5p. Thorns survival (`corro` / `lint`)
  ab.turn++;
  ab.relics = new Set();
  ab.flags = {};
  ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'corro', hp: 80, maxHp: 105, block: 0, alive: true, st: { thorns: 2 }, key: 'poke', move: { dmg: 16, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 18;
  ab.player.block = 2;
  ab.energy = 1;
  ab.hand = [{ uid: 131, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 21, 'refuses to attack corro when thorns eating block would leave player dying to enemy attack');

  ab.enemies[0] = { i: 0, id: 'corro', hp: 90, maxHp: 105, block: 0, alive: true, st: { thorns: 4 }, key: 'ball', move: { block: 16 }, def: {} };
  ab.player.hp = 10;
  ab.player.block = 0;
  ab.energy = 3;
  ab.hand = [{ uid: 132, id: 'fearless' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 22, 'counts 3x fearless hitAll thorns (12 dmg) and blocks suicide');

  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 133, id: 'println' }, { uid: 134, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'puts up block BEFORE attacking thorns enemy so block absorbs thorns');

  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 135, id: 'println' }, { uid: 136, id: 'riir' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'riir', 'prefers thorn-free RIIR skill over eating thorns with println');

  // 5q. Martyr (殉道者光环)
  ab.turn++;
  ab.draw_ = []; ab.discard = [];
  ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'e404', hp: 20, maxHp: 70, block: 0, alive: true, st: { dodge: 1 }, key: 'none', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 137, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 23, 'skips martyr when deck has zero RIIR cards and no consensus');

  ab.energy = 1;
  ab.hand = [{ uid: 138, id: 'online' }, { uid: 139, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'martyr', 'plays martyr strictly BEFORE 0-cost online even vs e404');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { block: 5 }, def: {} };
  ab.player.st = { martyr: 3 };
  ab.energy = 1;
  ab.hand = [{ uid: 140, id: 'println' }, { uid: 141, id: 'issues' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'issues', 'counts active st.martyr bonus on multi-hit issues over println');
  ab.player.st = {};

  // 5r. Dead-power skipping, `x_same` before breaking shield, `rfc` multi-hit target, life-saving block
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'e1', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'multi', move: { dmg: 4, times: 4 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 142, id: 'own_system' }, { uid: 143, id: 'arcmutex' }, { uid: 144, id: 'pain' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 24, 'skips own_system, arcmutex, and pain when deck has zero matching trigger cards');

  ab.energy = 1;
  ab.hand = [{ uid: 145, id: 'rfc' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'rfc targets multi-hit attacker to maximize pride-reduction value');

  ab.enemies[1].alive = false;
  ab.enemies[0] = { i: 0, id: 'redis', hp: 50, maxHp: 50, block: 20, hole: false, alive: true, st: { keep: 1 }, key: 'set', move: { dmg: 18, times: 1 }, def: {} };
  ab.player.hp = 40; ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 146, id: 'move_heavy' }, { uid: 147, id: 'x_same' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_same', 'plays x_same to copy big enemy block BEFORE attack breaks it');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 148, id: 'zero_cost' }, { uid: 149, id: 'own_system' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'own_system', 'plays own_system BEFORE 0-cost move draw card zero_cost');

  ab.enemies[0] = { i: 0, id: 'react', hp: 80, maxHp: 124, block: 0, alive: true, count: 1, st: {}, key: 'strict', move: { dmg: 22, times: 1 }, def: {} };
  ab.player.hp = 14; ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 150, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'still plays life-saving block against react useEffect when it strictly improves survival');

  // 5s. Transmute optimization (protects rare/nullptr, washes C++ neg & junk early, converts unplayable uncommon at 0E, respects urgent block)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.inspector = null;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: { riir: 8 }, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 50; ab.player.block = 0;

  // Protects held rare `bench` from being overwritten by transmute
  ab.energy = 1;
  ab.hand = [{ uid: 151, id: 'transmute' }, { uid: 152, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 25, 'transmute skips rather than overwriting held rare card bench');

  // Protects `nullptr` when C++ Boss Inspector is present (even if locked)
  ab.inspector = { locked: true, buf: [] };
  ab.energy = 1;
  ab.hand = [{ uid: 153, id: 'transmute' }, { uid: 154, id: 'nullptr' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 26, 'transmute protects nullptr during C++ boss fight');
  ab.inspector = null;

  // Washes C++ negated legendary (`asm`, neg: true) into a fresh 0-cost epic/legendary BEFORE ordinary attacks!
  ab.energy = 1;
  ab.hand = [{ uid: 155, id: 'transmute' }, { uid: 156, id: 'asm', neg: true }, { uid: 157, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'plays transmute early when washing a negated card');
  assert.equal(ab.played.at(-1).pick, 156, 'transmute washes C++ negated legendary asm instead of println');

  // Turns bricked 0-cost `fearless` (`free: true`) into a fresh 0-cost epic/legendary!
  ab.energy = 1;
  ab.hand = [{ uid: 158, id: 'transmute' }, { uid: 159, id: 'fearless', free: true }, { uid: 160, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'plays transmute early on bricked 0-cost fearless');
  assert.equal(ab.played.at(-1).pick, 159, 'transmute picks bricked 0-cost fearless over println');

  // Urgent block (`borrowck`) plays BEFORE transmuting `borrowck` when enemy attacks!
  ab.energy = 1;
  ab.hand = [{ uid: 161, id: 'transmute' }, { uid: 162, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'plays needed borrowck block BEFORE transmuting it');

  // Unplayable uncommon (`move_heavy`, 1E) IS transmuted when out of energy (0E -> free epic/legendary), but NOT destroyed when playable!
  ab.energy = 1;
  ab.hand = [{ uid: 163, id: 'transmute' }, { uid: 164, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'plays playable uncommon move_heavy instead of transmuting it');
  ab.energy = 0;
  ab.hand = [{ uid: 165, id: 'transmute' }, { uid: 166, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'transmutes unplayable uncommon move_heavy when at 0 energy');
  assert.equal(ab.played.at(-1).pick, 166, 'picks unplayable uncommon move_heavy at 0 energy');

  // Skips transmute when BSOD is at >=96% progress and unblocked (< 36 block)
  ab.enemies[0] = { i: 0, id: 'bsod', hp: 80, maxHp: 80, block: 0, alive: true, st: { progress: 98 }, key: 'upd', move: { block: 5 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 167, id: 'transmute' }, { uid: 168, id: 'leakmem' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 27, 'skips transmute when BSOD progress >= 96% and unblocked');

  // 5t. Chapter 2 Auto Battle AI (ultraman shorting, agent inj_system, indie shell/trial taunt, cite rules, fork/inject/k_*, Tab completion)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.playedThisTurn = 0; ab.ch2 = false; ab.tabs = 0; ab.gen = false;

  // Ultraman fight: s_plug interrupts `raise` first, s_audit precedes s_report, s_report cashes out hype BEFORE s_open wipes hype!
  ab.flags = { val: { v: 500, start: 500, top: 500 } };
  ab.enemies[0] = { i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, alive: true, st: { hype: 4 }, key: 'raise', move: { block: 0 }, def: { ultra: true } };
  ab.enemies[1] = { i: 1, id: 'zhufan', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'paste', move: { dmg: 9, times: 1 }, def: { minion: true, leech: true } };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 3;
  ab.hand = [{ uid: 170, id: 's_open' }, { uid: 171, id: 's_report' }, { uid: 172, id: 's_plug' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_plug', 's_plug immediately interrupts Ultraman fundraising');

  ab.enemies[0].key = 'sora';
  ab.hand = [{ uid: 173, id: 's_open' }, { uid: 174, id: 's_report' }, { uid: 175, id: 's_audit' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_audit', 's_audit plays BEFORE shorting cards to double valuation crash');

  ab.hand = [{ uid: 176, id: 's_open' }, { uid: 177, id: 's_report' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_report', 's_report cashes out hype BEFORE s_open wipes hype to 0');

  // Normal attack in Ultraman fight targets `zhufan` minion (immune ultraman takes 0)
  ab.hand = [{ uid: 178, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'normal attack targets zhufan minion instead of HP-immune ultraman');
  ab.flags = {};

  // Agent boss: prioritizes `inj_system` immediately when Agent is not yet injected
  ab.enemies[0] = { i: 0, id: 'agent', hp: 300, maxHp: 300, block: 0, alive: true, st: {}, key: 'plan', move: { dmg: 15, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 179, id: 'move_heavy' }, { uid: 180, id: 'inj_system' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_system', 'prioritizes inj_system against Agent boss');

  // Indie boss: `fork_alt` prioritizes cracking 40 shell; with `trial` taunt minion, peels 1-HP trial with cheap println before nuke!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 160, maxHp: 160, block: 0, alive: true, st: { shell: 40 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'trial', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'pop', move: { dmg: 2, times: 1 }, def: { minion: true, taunt: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 181, id: 'move_heavy' }, { uid: 182, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels 1-HP trial taunt minion with cheap println before throwing move_heavy');
  assert.equal(ab.played.at(-1).target, 1, 'targets trial taunt minion');

  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 183, id: 'move_heavy' }, { uid: 184, id: 'fork_alt' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_alt', 'prioritizes fork_alt to crack indie 40 shell');

  // Cite fake rules: refuses suicidal attack under `rule_atk` when HP <= 2
  ab.enemies[0] = { i: 0, id: 'cite', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'peer', move: { block: 8 }, def: {} };
  ab.player.hp = 2; ab.player.block = 0; ab.player.st = { rule_atk: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 185, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 28, 'refuses suicidal attack under cite rule_atk when HP <= 2');
  ab.player.st = {}; ab.player.hp = 50;

  // Chapter 2 `k_deprecated` (pic: deprecated) plays BEFORE `macro`; `fork_army` waits for cheaper cards; `fork_upstream` skips on empty discard
  ab.energy = 2;
  ab.hand = [{ uid: 186, id: 'macro' }, { uid: 187, id: 'k_deprecated' }, { uid: 188, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'k_deprecated', 'Chapter 2 k_deprecated plays BEFORE macro');

  ab.energy = 2; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 189, id: 'fork_army' }, { uid: 190, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'plays cheaper card before fork_army to scale hit count');

  ab.discard = []; ab.energy = 1;
  ab.hand = [{ uid: 191, id: 'fork_upstream' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 29, 'skips fork_upstream when discard has no eligible cards');

  // Chapter 2 Tab completion: preserves craft >= 4 when !artisan; replays strong `b.last` when craft is low!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 192, id: 'move_heavy' }; ab.hand = []; ab.energy = 0;
  ab.player.st = { craft: 5 };
  autoApi.stepAutoBattle();
  assert.equal(ab.tabbed.length, 0, 'preserves high craft stacks (>=4) instead of wiping them with Tab');
  assert.equal(abv.ended, 30, 'ends turn cleanly to keep craft stacks');

  ab.player.st = {}; ab.tabs = 1; ab.hand = []; ab.energy = 0;
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.tabbed, ['move_heavy'], 'uses Chapter 2 Copilot Tab to replay b.last when safe');

  // DeepSeek generate (`b.gen`): picks highest rarity card from `b.recent`
  ab.gen = true; ab.tabs = 1; ab.recent = [{ uid: 193, id: 'println' }, { uid: 194, id: 'fork_army' }]; ab.hand = []; ab.energy = 0;
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.generated, ['fork_army'], 'uses Chapter 2 DeepSeek generate to copy highest value recent card');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0;

  // 5u. Chapter 2 deep mechanics (confuse/inject 0-threat, Ultraman 15% coup bounce & s_prompt burn guard, solo ultraman skip, tab_prompt before Tab, hand_kata craft>=3, inj_err vs viberust)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.playedThisTurn = 0; ab.ch2 = false; ab.tabs = 0; ab.gen = false; ab.tabbed = [];

  // Injected Agent hits itself (0 threat to player) -> attacks with move_heavy instead of wasting energy blocking with borrowck!
  ab.enemies[0] = { i: 0, id: 'agent', hp: 200, maxHp: 300, block: 0, alive: true, st: { inject: 2 }, key: 'retry', move: { dmg: 22, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 30; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 200, id: 'borrowck' }, { uid: 201, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'attacks injected Agent instead of wasting energy blocking 0 real threat');

  // Ultraman near 15% board-coup bounce (20% = 100/500, !coup): plays small `s_exodus` to pop coup instead of wasting `s_audit` + `s_report`!
  ab.flags = { val: { v: 100, start: 500, top: 500, coup: false } };
  ab.enemies[0] = { i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, alive: true, st: { hype: 5 }, key: 'sora', move: { dmg: 20, times: 1 }, def: { ultra: true } };
  ab.player.hp = 50; ab.energy = 2;
  ab.hand = [{ uid: 202, id: 's_audit' }, { uid: 203, id: 's_report' }, { uid: 204, id: 's_exodus' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_exodus', 'pops Ultraman 15% board-coup bounce with small s_exodus instead of wasting s_audit/s_report');

  // Doesn't overwrite an audited 12%/turn `s_prompt` burn with a weaker 6%/turn un-audited `s_prompt`, and skips pure attacks vs solo immune Ultraman
  ab.flags = { val: { v: 200, start: 500, top: 500, coup: true }, burnPct: 12 };
  ab.enemies[0].st = { burnv: 3 };
  ab.energy = 2;
  ab.hand = [{ uid: 205, id: 's_prompt' }, { uid: 206, id: 'hand_line' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 31, 'refuses to downgrade audited 12% s_prompt burn and skips pure attack vs solo immune Ultraman');
  ab.flags = {};

  // `tab_prompt` (`tabless` + `tabsure`) plays BEFORE Copilot `b.tab()` fires so Tab gets 0% hallucination + full power!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 207, id: 'move_heavy' }; ab.relics = new Set(['duck']); ab.flags = {};
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1; ab.hand = [{ uid: 208, id: 'tab_prompt' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_prompt', 'plays tabless tab_prompt BEFORE firing Copilot Tab');
  assert.equal(ab.tabbed.length, 0, 'did not prematurely fire Tab before tab_prompt');
  ab.ch2 = false; ab.tabs = 0; ab.relics = new Set();

  // `hand_kata` waits for `hand_comment` when craft === 2 so `hand_kata` hits 3 times at craft >= 3!
  ab.player.st = { craft: 2 }; ab.energy = 1;
  ab.hand = [{ uid: 209, id: 'hand_kata' }, { uid: 210, id: 'hand_comment' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_comment', 'stacks craft to 3 with hand_comment BEFORE firing hand_kata for 3rd hit');
  ab.player.st = {};

  // `inj_err` beats `println` against `viberust` (15% self-panic + dazed skip!)
  ab.enemies[0] = { i: 0, id: 'viberust', hp: 260, maxHp: 260, block: 0, alive: true, st: {}, key: 'big', move: { dmg: 24, times: 1 }, def: { panic: 0.2, dazes: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 211, id: 'println' }, { uid: 212, id: 'inj_err' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_err', 'prioritizes inj_err against viberust for massive panic/daze value');

  // `hand_offline` (拔网线写代码): plays BEFORE `hand_kata` (肌肉记忆) and does NOT fire Tab to wipe existing craft!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 213, id: 'move_heavy' }; ab.tabbed = [];
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.st = { craft: 2 }; ab.energy = 2;
  ab.hand = [{ uid: 214, id: 'hand_kata' }, { uid: 215, id: 'hand_offline' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_offline', 'plays hand_offline BEFORE hand_kata to unlock 3rd hit and boost all hits');
  assert.equal(ab.tabbed.length, 0, 'does not trigger Tab to wipe existing craft before hand_offline');
  ab.ch2 = false; ab.tabs = 0;

  // `hand_masterpiece` (编译理解) doubles craft 2 -> 4 BEFORE `hand_kata` to unlock 3rd hit!
  ab.player.st = { craft: 2 }; ab.energy = 3;
  ab.hand = [{ uid: 216, id: 'hand_kata' }, { uid: 217, id: 'hand_masterpiece' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_masterpiece', 'plays hand_masterpiece (doubles craft 2->4) BEFORE hand_kata');
  ab.player.st = {};

  // `fork_pr` (提 PR) fires BEFORE spending `temp` `contrib` cards so `fork_pr` gets full `+per * tempInHand`!
  ab.energy = 1;
  ab.hand = [{ uid: 218, id: 'contrib', temp: true }, { uid: 219, id: 'contrib', temp: true }, { uid: 220, id: 'fork_pr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_pr', 'plays fork_pr BEFORE spending temp contrib cards to keep temp bonus');

  // Unupgraded 1-cost `inj_roleplay` skips when no enemy intends to attack
  ab.enemies[0].move = { block: 8 };
  ab.energy = 1;
  ab.hand = [{ uid: 221, id: 'inj_roleplay' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 32, 'skips 1-cost inj_roleplay when no enemy intends to attack');

  // 5v. `tabsure` (提示词工程) smart priority:
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.ch2 = true; ab.gen = false; ab.tabbed = []; ab.generated = [];

  // 1) Waits for stronger `tab_vibe` in hand instead of burning `tabsure` early on old `move_heavy`!
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 222, id: 'move_heavy' }; ab.energy = 1;
  ab.hand = [{ uid: 223, id: 'tab_vibe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_vibe', 'plays stronger tab_vibe FIRST before consuming tabsure');
  assert.equal(ab.tabbed.length, 0, 'did not waste tabsure on weaker old b.last while tab_vibe was in hand');

  // 2) Fires `tabsure` immediately on strong uncommon `move_heavy` BEFORE weaker `println` overwrites `b.last`!
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 224, id: 'move_heavy' }; ab.energy = 1;
  ab.hand = [{ uid: 225, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.tabbed, ['move_heavy'], 'fires tabsure immediately on strong uncommon move_heavy before println overwrites b.last');

  // 3) Preserves persistent `tabsure` across turns instead of burning it on weak `println` at end of turn!
  ab.tabbed = [];
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 226, id: 'println' }; ab.energy = 0; ab.hand = [];
  autoApi.stepAutoBattle();
  assert.equal(ab.tabbed.length, 0, 'preserves persistent tabsure instead of wasting it on weak println at end of turn');
  assert.equal(abv.ended, 33, 'ends turn cleanly carrying tabsure to next turn');

  // 4) DeepSeek (`b.gen`) with `tabsure` waits for `tab_vibe` in hand instead of immediately generating weak `println` from `b.recent`!
  ab.gen = true; ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.recent = [{ uid: 227, id: 'println' }]; ab.energy = 1;
  ab.hand = [{ uid: 228, id: 'tab_vibe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_vibe', 'DeepSeek waits to play tab_vibe before spending tabsure on weak recent println');
  assert.equal(ab.generated.length, 0, 'did not prematurely generate println');
  // 5) Standard Copilot (`!safeTab`, no tabsure/duck) STILL fires/hints Tab on strong `move_heavy` BEFORE weaker `println` overwrites `b.last`!
  ab.gen = false; ab.tabbed = []; ab.generated = []; ab.player.st = {}; ab.relics = new Set();
  ab.tabs = 1; ab.last = { uid: 229, id: 'move_heavy' }; ab.energy = 1; ab.hand = [{ uid: 230, id: 'println' }];
  let tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'tab', 'hints USE TAB on strong move_heavy before weaker println overwrites b.last even without tabsure');
  assert.equal(tabHint.reason, 'TAB REPLAY', 'labels standard mid-turn overwrite protection as TAB REPLAY');

  // 6) `tab_accept` (`tabfull: 1`) hints FULL REPLAY immediately on strong `move_heavy` before `println` overwrites `b.last`!
  ab.player.st = { tabfull: 1 };
  tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'tab', 'hints USE TAB under tabfull before println overwrites b.last');
  assert.equal(tabHint.reason, 'FULL REPLAY', 'labels tabfull replay as FULL REPLAY');

  // 7) DeepSeek (`b.gen`, `!safeTab`) hints `GEN #3` BEFORE `println` evicts `move_heavy` from slot 2 of a full 3-slot `b.recent`!
  ab.gen = true; ab.player.st = {}; ab.tabs = 1;
  ab.recent = [{ uid: 231, id: 'borrowck' }, { uid: 232, id: 'cargo_run' }, { uid: 233, id: 'move_heavy' }];
  ab.energy = 1; ab.hand = [{ uid: 234, id: 'println' }];
  tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'generate', 'hints DeepSeek generate before println evicts move_heavy from slot 2 of b.recent');
  assert.equal(tabHint.pickIdx, 2, 'targets slot 2 (move_heavy) before eviction');
  assert.equal(tabHint.reason, 'GEN #3', 'labels slot-2 eviction save as GEN #3');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.player.st = {};

  // 5w. Chapter 2 enemy mechanics (`deadlock` pair + `x_paste` lock skip + `indie` shell stun + `clonecrab` <6 HP no-split + `loopagent` 15-dmg reset + `cite` lethal uncite + `gradient` skill guard)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.ch2 = false; ab.tabs = 0; ab.gen = false;

  // Dual `deadlock`: focuses the holder locking the high-cost bomb (`e1` locking `hand_masterpiece` 2E, lower HP) over `e0` locking `println` 1E!
  ab.enemies[0] = { i: 0, id: 'deadlock', hp: 46, maxHp: 46, block: 0, alive: true, st: { holding: 1 }, key: 'lock', move: { dmg: 9, times: 1 }, def: { mate: 'deadlock' } };
  ab.enemies[1] = { i: 1, id: 'deadlock', hp: 30, maxHp: 46, block: 0, alive: true, st: { holding: 1 }, key: 'lock', move: { dmg: 9, times: 1 }, def: { mate: 'deadlock' } };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 2;
  ab.hand = [
    { uid: 230, id: 'println', lock: 0 },
    { uid: 231, id: 'hand_masterpiece', lock: 1 },
    { uid: 232, id: 'move_heavy' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'focuses deadlock holding higher-value locked card / lower HP to unlock it fastest');

  // `x_paste` skips deadlock-locked card and picks unlocked 2E attack instead!
  ab.energy = 2;
  ab.hand = [
    { uid: 233, id: 'x_paste' },
    { uid: 234, id: 'hand_masterpiece', lock: 1 },
    { uid: 235, id: 'mut_borrow' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_paste', 'plays x_paste');
  assert.equal(ab.played.at(-1).pick, 235, 'x_paste skips deadlock-locked hand_masterpiece and picks unlocked mut_borrow');

  // `indie` with 8 shell left and attacking for 18 dmg: cracks shell with `println` (stuns & cancels 18 dmg!) instead of blocking with `borrowck`!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 100, maxHp: 160, block: 0, alive: true, st: { shell: 8 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1].alive = false;
  ab.energy = 1;
  ab.hand = [{ uid: 236, id: 'borrowck' }, { uid: 237, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'cracks indie remaining 8 shell to stun and cancel all 18 incoming damage');

  // `clonecrab` at 20 HP: plays single-hit `move_heavy` (17 dmg -> 3 HP < 6, NO SPLIT!) instead of multi-hit `hand_kata` (splits twice!)
  ab.enemies[0] = { i: 0, id: 'clonecrab', hp: 20, maxHp: 48, block: 0, alive: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 238, id: 'hand_kata' }, { uid: 239, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'drops clonecrab below 6 HP with single hit to prevent .clone() split');

  // `loopagent` (`loopn: 4`, `took: 8`, attacking 3x4=12): pushes `took >= 15` with `println` (10 dmg -> resets loopn to 1!) over `borrowck`
  ab.enemies[0] = { i: 0, id: 'loopagent', hp: 50, maxHp: 60, block: 0, alive: true, took: 8, st: { loopn: 4 }, key: 'sorry', move: { dmg: 3, times: 4 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 240, id: 'borrowck' }, { uid: 241, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'pushes loopagent past 15 dmg to trigger ^C reset and cut incoming hits');

  // `cite` lethal at 2 HP under `rule_atk`: killing the last `cite` triggers `uncite()` BEFORE `rules()` -> 0 rule dmg, allowed to win!
  ab.enemies[0] = { i: 0, id: 'cite', hp: 8, maxHp: 50, block: 0, alive: true, st: {}, key: 'cite', move: { dmg: 8, times: 1 }, def: {} };
  ab.player.hp = 2; ab.player.block = 0; ab.player.st = { rule_atk: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 242, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'kills last cite at 2 HP under rule_atk because death uncite() runs before rules()');
  ab.player.st = {}; ab.player.hp = 50;

  // `clonecrab` at 48 HP with ONLY `hand_kata` in hand: STILL attacks (clamped delayScore >= 1, never stalls!)
  ab.enemies[0] = { i: 0, id: 'clonecrab', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 243, id: 'hand_kata' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_kata', 'still plays hand_kata vs clonecrab when it is the only attack (delayScore never stalls)');

  // `fork_alt+` (12 dmg) lets `println` (10 dmg) clear 1-HP `trial` taunt FIRST so `fork_alt+` cracks `indie`'s 40 shell!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 160, maxHp: 160, block: 0, alive: true, st: { shell: 40 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'trial', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'pop', move: { dmg: 2, times: 1 }, def: { minion: true, taunt: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 244, id: 'fork_alt', up: true }, { uid: 245, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels 1-HP trial taunt with println so fork_alt+ is saved to crack indie 40 shell');
  ab.enemies[1].alive = false;

  // 5x. V5 Dark Mode & NG+ Auto Battle AI (`dk_slop`, zombie anti-revive `vuln`, `lunge` interrupt, `dk_highbeam`, `dk_generator`, `dk_bandage`, `ds_think`/`ds_price`/`ds_r1`, `painter` fans, `zb_*` zombies)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.ch2 = false; ab.tabs = 0; ab.gen = false;
  ab.run = { dark: { light: 60 } };

  // 1) Always skips `dk_slop` (halts entire turn!) and 1-cost `dk_bite`
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 5, times: 2 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0; ab.energy = 2;
  ab.hand = [{ uid: 250, id: 'dk_slop' }, { uid: 251, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 34, 'always skips MadIndie dk_slop (halt trap) and 1-cost dk_bite');

  // 2) `dk_bandage` gets prioritized when `dk_bite` is in hand (purges bite + free block)
  ab.hand = [{ uid: 252, id: 'dk_bite' }, { uid: 253, id: 'dk_baidu' }, { uid: 254, id: 'dk_bandage' }];
  ab.energy = 1;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_bandage', 'plays 0-cost dk_bandage to purge dk_bite and gain block');

  // 3) Zombie anti-revive: applies `dk_torch` (`vuln`) BEFORE killing un-risen `zb_wrapper` with `dk_kr` so it NEVER revives at 50% HP!
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 24, maxHp: 60, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 255, id: 'dk_kr' }, { uid: 256, id: 'dk_torch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_torch', 'applies vuln via dk_torch BEFORE lethal dk_kr on un-risen zombie to prevent 50% revive');

  // 4) Interrupts zombie charging 26-dmg `maul` (`e.st.lunge = 14`) with `dk_brick` (14 dmg -> flinches attack + vuln 1!) instead of blocking
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: false, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 257, id: 'borrowck' }, { uid: 258, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_brick', 'interrupts zombie 26-dmg maul lunge with dk_brick instead of just blocking');

  // 5) `dk_highbeam` skips with 0 vuln foes, waits for `dk_strobe` before firing, and `dk_strobe` skips when all foes already have vuln >= 2
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 259, id: 'dk_highbeam' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 35, 'skips dk_highbeam when 0 enemies have vuln');

  ab.energy = 1;
  ab.hand = [{ uid: 260, id: 'dk_highbeam' }, { uid: 261, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_strobe', 'plays dk_strobe BEFORE dk_highbeam so enemies become vulnerable');

  ab.enemies[0].st = { vuln: 3 };
  ab.energy = 1;
  ab.hand = [{ uid: 262, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 36, 'skips dk_strobe when all enemies already have vuln >= 2 to conserve battery');
  ab.enemies[0].st = {};

  // 6) `dk_generator` skips when flashlight >= 85%, plays when low (< 35%)
  ab.run.dark.light = 92;
  ab.energy = 0;
  ab.hand = [{ uid: 263, id: 'dk_generator' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 37, 'skips dk_generator when flashlight battery >= 85%');

  ab.run.dark.light = 20;
  ab.hand = [{ uid: 264, id: 'dk_generator' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_generator', 'uses dk_generator to recharge low flashlight battery');

  // 7) `dk_candle` skips at full HP; `dk_medkit` skips at full HP with 0 bites, plays at full HP when `dk_bite` is in hand
  ab.player.hp = 75; ab.player.maxHp = 75; ab.energy = 2;
  ab.hand = [{ uid: 265, id: 'dk_candle' }, { uid: 266, id: 'dk_medkit' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 38, 'skips dk_candle & dk_medkit at full HP with 0 dk_bite');

  ab.hand = [{ uid: 267, id: 'dk_medkit' }, { uid: 268, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_medkit', 'plays dk_medkit at full HP when dk_bite is clogging hand');

  // 8) DeepSeek NG+ sequencing: `ds_think` -> `ds_price` -> `ds_r1` (focus 2x) -> `ds_charge` on high-HP boss; skips `ds_price` when all cards cost 0
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 120; ab.player.maxHp = 180; ab.energy = 3;
  ab.hand = [
    { uid: 269, id: 'ds_charge' },
    { uid: 270, id: 'ds_r1' },
    { uid: 271, id: 'ds_price' },
    { uid: 272, id: 'ds_think' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_think', 'plays ds_think (+1E + draw) FIRST so drawn cards also get discounted by ds_price');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_price', 'plays ds_price SECOND to make entire hand 0-cost');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_r1', 'plays ds_r1 (focus 2x) THIRD before firing attacks');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_charge', 'fires ds_charge attack AFTER focus is active');

  ab.energy = 0;
  ab.hand = [{ uid: 273, id: 'ds_price' }, { uid: 274, id: 'ds_punch', free: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'plays free ds_punch instead of wasting ds_price when all cards already cost 0');

  // 9) `painter` boss with fans (`-fanCount` per hit): prefers killing 10-HP `fan_torch` over chipping 150-HP `painter`
  ab.enemies[0] = { i: 0, id: 'painter', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: { boss: true } };
  ab.enemies[1] = { i: 1, id: 'fan_torch', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 4, times: 1 }, def: { minion: true, fan: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 275, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'snipes killable fan_torch minion in painter fight to strip painter fan armor & incoming dmg');
  ab.enemies[1].alive = false;

  // 10) `zb_clone` inherits Chapter 2 `clonecrab` `<6 HP` anti-split logic via `enemyKind`
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'zb_clone', hp: 20, maxHp: 48, block: 0, alive: true, rose: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { zombie: true, splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 276, id: 'hand_kata' }, { uid: 277, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'zb_clone inherits clonecrab <6 HP single-hit anti-split targeting');

  // 11) V5 Deep Optimization Suite:
  // 11a) `ds_distill` waits for 2-cost `ds_charge` / `ds_slam` to enter discard FIRST so it copies 2-cost bombs instead of `ds_punch`!
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.discard = [];
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 3;
  ab.hand = [{ uid: 278, id: 'ds_distill' }, { uid: 279, id: 'ds_slam' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_slam', 'plays 2-cost ds_slam BEFORE ds_distill when discard lacks a 2-cost ds attack');

  // 11b) 0-cost draw (`dk_manual`) plays BEFORE `ds_price`, which plays BEFORE `ds_r1` so drawn cards + `ds_r1` all become 0-cost!
  ab.energy = 2;
  ab.hand = [{ uid: 280, id: 'ds_r1' }, { uid: 281, id: 'ds_price' }, { uid: 282, id: 'dk_manual' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_manual', 'plays 0-cost draw dk_manual BEFORE ds_price so newly drawn cards also become 0-cost');

  // 11c) `ds_charge` (70 dmg) does NOT overkill 10-HP 4-dmg `fan_torch` when `painter` boss is alive -> hits `painter` directly!
  ab.enemies[0] = { i: 0, id: 'painter', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: { boss: true } };
  ab.enemies[1] = { i: 1, id: 'fan_torch', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 4, times: 1 }, def: { minion: true, fan: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 283, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 0, 'aims 70-dmg ds_charge at painter boss instead of overkilling 10-HP fan_torch');
  ab.enemies[1].alive = false;

  // 11d) `dk_paper` (permanent +2 craft + draw) plays BEFORE attacks; `ds_kick` doesn't strand `ds_charge` at 2E, plays FIRST at 3E!
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 284, id: 'dk_baidu' }, { uid: 285, id: 'dk_paper' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_paper', 'plays dk_paper (+2 permanent craft + draw) BEFORE attacks');

  ab.energy = 2;
  ab.hand = [{ uid: 286, id: 'ds_kick' }, { uid: 287, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_charge', 'plays 70-dmg ds_charge at 2E instead of stranding it behind 1E ds_kick');

  ab.energy = 3;
  ab.hand = [{ uid: 288, id: 'ds_kick' }, { uid: 289, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_kick', 'plays 1E ds_kick (vuln) FIRST at 3E so 2E ds_charge hits for 1.5x');

  // 11e) `dk_frisk` & `ds_upper` let another attack soften target into kill range to snag free heal / +1E refund!
  ab.player.hp = 40; ab.player.maxHp = 75;
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 14, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 290, id: 'dk_frisk' }, { uid: 291, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'softens 14-HP enemy with dk_baidu FIRST so dk_frisk gets killing blow & +6 heal');

  ab.enemies[0].hp = 50;
  ab.energy = 2;
  ab.hand = [{ uid: 292, id: 'ds_upper' }, { uid: 293, id: 'ds_punch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'softens 50-HP enemy with ds_punch FIRST so ds_upper gets killing blow & +1E refund');

  // 11f) Flashlight conservation: skips `dk_strobe` with 0 follow-up attacks, and fires `dk_highbeam` first when `dk_strobe` would starve its light!
  ab.run.dark = { light: 5 };
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 40, maxHp: 50, block: 0, alive: true, rose: true, st: { vuln: 2 }, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.enemies[1] = { i: 1, id: 'zb_wrapper', hp: 40, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'call', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 294, id: 'dk_strobe' }, { uid: 295, id: 'dk_highbeam' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_highbeam', 'does not wait for dk_strobe when light=5 would starve dk_highbeam (needs 4)');

  ab.enemies[1].alive = false;
  ab.enemies[0].st = {};
  ab.run.dark.light = 50;
  ab.energy = 0;
  ab.hand = [{ uid: 296, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 39, 'skips dk_strobe when 0 attacks/draws are playable (saves 5 flashlight battery)');

  // 11g) `dk_reboot` skips spending last 1E when deck has 0 free cards; multi-wave evacuation does NOT mistake Wave 1 clear for `killsAll`!
  ab.draw_ = [{ uid: 297, id: 'dk_baidu' }]; ab.discard = [];
  ab.energy = 1;
  ab.hand = [{ uid: 298, id: 'dk_reboot' }, { uid: 299, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 40, 'skips 1-cost dk_reboot at 1E when deck has no 0-cost cards to play afterward');

  ab.waves = [['zb_cite', 'zb_deadlock']];
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 8, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.player.hp = 2; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 300, id: 'asm' }, { uid: 301, id: 'leakmem' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 41, 'does not treat Wave 1 clear as killsAll in multi-wave evacuation (blocks suicidal unsafe/leakmem play)');
  ab.waves = [];

  // 12) V5 Deep Enemy Mechanics Suite:
  ab.turn++;
  // 12a) Multi-card zombie `lunge` interrupt: commits 2x `dk_baidu` (7+7=14 >= lunge 14) instead of weak `dk_water` (6 block)!
  ab.run.dark = { light: 60 };
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 50, maxHp: 60, block: 0, alive: true, rose: true, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 302, id: 'dk_water' }, { uid: 303, id: 'dk_baidu' }, { uid: 304, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'commits multi-card dk_baidu combo to break zombie lunge=14 instead of blocking 6 of 26');

  // When hand CANNOT break `lunge: 15` (only 1 `dk_baidu` 7 dmg), blocks with `dk_water` instead of futile poke!
  ab.enemies[0].st = { lunge: 15 };
  ab.energy = 2;
  ab.hand = [{ uid: 305, id: 'dk_water' }, { uid: 306, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'blocks with dk_water when hand cannot reach zombie lunge=15 threshold');

  // `dk_smack` (5 + vuln) + `dk_baidu` (10) = 15 >= lunge 14 -> plays `dk_smack` FIRST to enable 1.5x lunge break!
  ab.enemies[0].st = { lunge: 14 };
  ab.energy = 2;
  ab.hand = [{ uid: 307, id: 'dk_water' }, { uid: 308, id: 'dk_smack' }, { uid: 309, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'starts with dk_smack (vuln) to break lunge=14 with dk_baidu follow-up');

  // 12b) Non-lethal `dk_smack` plays BEFORE `dk_crowbar` (despite +380 strip bonus!) against un-risen `zb_wrapper` so it does NOT revive!
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 10, maxHp: 50, block: 0, alive: true, rose: false, st: { shell: 2 }, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 310, id: 'dk_crowbar' }, { uid: 311, id: 'dk_smack' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'plays non-lethal dk_smack BEFORE dk_crowbar on un-risen zb_wrapper so vuln blocks 50% revive');

  // 12c) Zombie full-block anti-`dk_bite`: blocks 6-dmg zombie with `dk_water` (0 unblocked dmg -> 0 `dk_bite`!) over `dk_baidu`
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 1; ab.player.block = 0;
  ab.hand = [{ uid: 312, id: 'dk_baidu' }, { uid: 313, id: 'dk_water' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'full-blocks 6-dmg zombie attack to prevent dk_bite junk pollution');

  // 12d) `madindie` + `dk_reboot`: skips `dk_reboot` when hand only holds `dk_reboot` + 2 `dk_slop` so `temp` `dk_slop` auto-exhausts!
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 5, times: 2 }, def: {} };
  ab.draw_ = [{ uid: 314, id: 'dk_bandage' }];
  ab.energy = 2;
  ab.hand = [{ uid: 315, id: 'dk_reboot' }, { uid: 316, id: 'dk_slop' }, { uid: 317, id: 'dk_slop' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 42, 'skips dk_reboot on slop-only hand so temp dk_slop auto-exhausts instead of polluting discard');

  // 12e) `painter` fight: prefers killing `fan_sign` casting `cover` (+6 block) over non-covering 0-threat `fan_sign`
  ab.enemies[0] = { i: 0, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: { minion: true, fan: true } };
  ab.enemies[1] = { i: 1, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'cover', move: { block: 0 }, def: { minion: true, fan: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 318, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'prioritizes killing fan_sign casting cover (+6 block to painter)');
  ab.enemies[1].alive = false;

  // 13) Exact strip vs crackShell, wear conservation on lethal/block, NG+ chip-block aggression, and overdraw guard:
  ab.turn++;
  // 13a) `dk_crowbar` strips ONLY `block` (NOT `shell`!): against `zb_wrapper` with 14 shell + 18 HP, `dk_smack` plays FIRST at 3E!
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 18, maxHp: 50, block: 0, alive: true, rose: false, st: { shell: 14 }, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 319, id: 'dk_crowbar' }, { uid: 320, id: 'dk_smack' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'dk_crowbar does not strip shell -> plays dk_smack first at 3E instead of false lethal/shell-strip');

  // 13b) Wear attack protection: permanent `dk_baidu` finishes 6-HP enemy instead of breaking `dk_kr` (wear: 1)!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 6, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 321, id: 'dk_kr', wear: 1 }, { uid: 322, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'finishes 6-HP enemy with permanent dk_baidu instead of breaking last-use dk_kr');

  // 13c) Wear block protection: permanent `dk_water` (6 block) blocks 6-dmg zombie instead of breaking `dk_tape` (wear: 1) / `dk_extinguisher`!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 323, id: 'dk_tape', wear: 1 }, { uid: 324, id: 'dk_extinguisher' }, { uid: 325, id: 'dk_water' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'blocks 6-dmg zombie with permanent dk_water instead of burning wear on dk_tape/dk_extinguisher');

  // 13c2) `dk_crowbar` (2E, 20 dmg, wear: 3, strips block):
  //   - Swings cleanly at healthy enemies at 2E (even on `wear: 1`!) instead of letting a lone 1-cost card strand 1 energy!
  //   - Strips moderate 6..9 enemy block BEFORE follow-up attacks slam into the shield!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { block: 0 }, def: { zombie: true } };
  ab.player.block = 0; ab.energy = 2;
  ab.hand = [{ uid: 3251, id: 'dk_crowbar', wear: 1 }, { uid: 3252, id: 'dk_baidu', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_crowbar', 'plays 2-cost dk_crowbar (20 dmg) on 2E vs healthy 60-HP enemy even at wear:1 instead of stranding 1E with dk_baidu+');

  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 60, maxHp: 60, block: 8, alive: true, rose: true, st: {}, key: 'hero', move: { block: 0 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 3253, id: 'dk_crowbar', wear: 3 }, { uid: 3254, id: 'dk_baidu', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_crowbar', 'plays dk_crowbar FIRST to strip 8 enemy block before dk_baidu+ hits bare HP');

  // 13c3) `inj_system` works on non-`agent` enemies too; `d_catch` blocks 12-dmg hits; `canAffordBefore` prevents delaying `fork_army`/`t_slam` when last energy can't afford both!
  ab.run.dark = null;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 3255, id: 'inj_system' }, { uid: 3256, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_system', 'plays inj_system against non-agent attacking enemy to reflect its attacks for 2 turns');

  ab.player.block = 0; ab.player.st = {}; ab.energy = 1;
  ab.hand = [{ uid: 3257, id: 'd_catch' }, { uid: 3258, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'plays d_catch to swallow a 12-dmg incoming hit instead of skipping below 15 dmg');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.playedThisTurn = 3; ab.energy = 1;
  ab.hand = [{ uid: 3259, id: 'fork_army' }, { uid: 3260, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_army', 'fires fork_army (4x3=12 dmg) on last 1E instead of delaying behind unaffordable println');

  ab.playedThisTurn = 0; ab.energy = 2;
  ab.hand = [{ uid: 3261, id: 'mut_borrow' }, { uid: 3262, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'mut_borrow', 'plays 2E mut_borrow (15 dmg) on 2E instead of stranding 1E with lone 10-dmg println');

  // 13d) NG+ Slay Mode (`isDarkSlay`): attacks with `ds_punch` (26 dmg) instead of wasting 1E on `ds_busy` (24 block) for 2 chip dmg at 140/150 HP!
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.player.hp = 140; ab.player.maxHp = 150; ab.player.block = 10; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 180, maxHp: 210, block: 0, alive: true, st: {}, key: 'course', move: { dmg: 12, times: 1 }, def: {} };
  ab.hand = [{ uid: 326, id: 'ds_busy' }, { uid: 327, id: 'ds_punch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'in NG+ slay mode, attacks with ds_punch instead of wasting 1E blocking 2 chip dmg at 140 HP');

  // 13e) `ds_think` overdraw guard: at 9 cards (`freeHandSlots === 1`) and 2E with no `ds_price`, plays `ds_punch` first to free hand space!
  ab.energy = 2; ab.player.block = 20;
  ab.hand = [
    { uid: 328, id: 'ds_think' }, { uid: 329, id: 'ds_punch' },
    { uid: 330, id: 'nullptr' }, { uid: 331, id: 'nullptr' }, { uid: 332, id: 'nullptr' },
    { uid: 333, id: 'nullptr' }, { uid: 334, id: 'nullptr' }, { uid: 335, id: 'nullptr' },
    { uid: 336, id: 'nullptr' }, { uid: 337, id: 'nullptr' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'plays ds_punch first at 10-card hand to free space before drawing 3 with ds_think');

  // 13f) Active `forget` (上下文遗忘) shield protection:
  //      1) With `st.forget = 1`, 5 cards in hand, 0E, and 15 block, refuses to play 0-cost `zero_cost` (would draw to 6 cards & wipe 15 block to 0!).
  //      2) With `st.forget = 1`, 6 cards in hand, 1E, and 15 block vs 14 incoming dmg, sheds a card to drop hand <= 5 (`SAVE BLOCK`) instead of drawing!
  ab.run = { dark: null };
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} };
  ab.player.hp = 40; ab.player.block = 15; ab.player.st = { forget: 1 }; ab.energy = 0;
  ab.hand = [
    { uid: 340, id: 'zero_cost' },
    { uid: 341, id: 'println' }, { uid: 342, id: 'println' }, { uid: 343, id: 'println' }, { uid: 344, id: 'println' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 43, 'refuses to draw past 5 cards with 0-cost zero_cost when forget would wipe 15 block');

  ab.energy = 1;
  ab.hand = [
    { uid: 345, id: 'zero_cost' },
    { uid: 346, id: 'println' },
    { uid: 347, id: 'nullptr' }, { uid: 348, id: 'nullptr' }, { uid: 349, id: 'nullptr' }, { uid: 350, id: 'nullptr' },
  ];
  const fHint = autoApi.getBattleHint();
  assert.equal(fHint.cardId, 'println', 'plays println instead of zero_cost draw to drop hand from 6 -> 5 and save 15 block under forget');
  assert.equal(fHint.reason, 'SAVE BLOCK', 'labels forget hand-thinning play as SAVE BLOCK');
  ab.player.st = {};

  // 5y. Ends turn cleanly when out of energy
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0;
  ab.player.hp = 40;
  ab.hand = [{ uid: 249, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 44, 'ends turn when no playable cards remain');

  // 5z. Play Advisor (`getBattleHint`): works with `autoBattle: false` and ZERO side effects!
  autoH.cfg.autoBattle = false;
  const playedBeforeHint = ab.played.length;
  const endedBeforeHint = abv.ended;

  // 5z1) Interrupt hint + targetIdx + zero side effects
  ab.run = { dark: { light: 60 } };
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.hand = [{ uid: 340, id: 'borrowck' }, { uid: 341, id: 'dk_brick' }];
  let hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'getBattleHint returns play action when autoBattle is OFF');
  assert.equal(hint.uid, 341, 'recommends dk_brick uid to interrupt zombie lunge');
  assert.equal(hint.targetIdx, 0, 'points TARGET at lunging enemy 0');
  assert.equal(hint.reason, 'INTERRUPT', 'labels lunge break with INTERRUPT reason');
  assert.equal(ab.played.length, playedBeforeHint, 'getBattleHint has zero play side effects');
  assert.equal(ab.energy, 1, 'getBattleHint does not spend energy');
  assert.equal(ab.hand.length, 2, 'getBattleHint does not mutate hand');
  assert.equal(autoApi.stepAutoBattle(), false, 'stepAutoBattle stays disabled while autoBattle is OFF');

  // 5z2) Anti-revive & Kill All reasons
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 16, maxHp: 50, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 342, id: 'dk_kr' }, { uid: 343, id: 'dk_torch' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk_torch', 'hints dk_torch first before lethal on un-risen zombie');
  assert.equal(hint.reason, 'ANTI-REVIVE', 'labels un-risen zombie vuln primer as ANTI-REVIVE');

  ab.enemies[0].rose = true;
  ab.hand = [{ uid: 344, id: 'dk_kr' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'hints lethal play');
  assert.equal(hint.reason, 'KILL ALL', 'labels battle-winning card as KILL ALL');

  // 5z3) Popup, C++ inspector stuff, Chapter 2 tab/generate, and End Turn hints
  ab.popupCount = 1;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'popup', 'hints CLOSE POPUP when Windows popups exist');
  assert.equal(ab.popupCount, 1, 'popup hint does not close popup automatically');
  ab.popupCount = 0;

  ab.inspector = { locked: false, buf: [] };
  ab.hand = [{ uid: 345, id: 'nullptr' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'stuff', 'hints stuffing nullptr into C++ inspector');
  assert.equal(hint.slot, 'null', 'targets null slot for BSOD kill');
  assert.equal(hint.reason, 'BSOD KILL', 'labels nullptr stuff as BSOD KILL');
  ab.inspector = null;

  ab.run = { dark: null };
  ab.ch2 = true; ab.tabs = 1; ab.gen = true;
  ab.recent = [{ uid: 346, id: 'println' }, { uid: 347, id: 'move_heavy' }];
  ab.player.st = { tabsure: 1 };
  ab.energy = 0; ab.hand = [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'hints DeepSeek generate pick');
  assert.equal(hint.pickIdx, 1, 'selects stronger move_heavy at index 1');
  ab.ch2 = false; ab.gen = false; ab.recent = []; ab.player.st = {};

  ab.energy = 0;
  ab.hand = [{ uid: 348, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'hints END TURN when no beneficial plays remain');
  assert.equal(abv.ended, endedBeforeHint, 'end hint does not call bv.end()');

  // 5z4) Dragging a self card hides TARGET; dragging a single-target card aims TARGET even during END TURN; Vim quit3 shows CLICK 3X
  ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.hand = [{ uid: 349, id: 'borrowck' }, { uid: 350, id: 'dk_brick' }];
  abv.drag = { uid: 349 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.dragging, true, 'marks hint as dragging');
  assert.equal(hint.targetIdx, -1, 'hides enemy TARGET when player drags a self-block card');
  abv.drag = { uid: 350 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 0, 'aims TARGET at enemy 0 when player drags a single-target attack');
  abv.drag = null;

  ab.energy = 0; abv.q3 = true; abv.quitLeft = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'hints END TURN under Vim quit3');
  assert.equal(hint.reason, 'CLICK 3X', 'shows CLICK 3X reason for Vim quit3 end button');
  abv.q3 = false; abv.quitLeft = 0;

  // 5z5) Rich battle reason tags (`2X NEXT ATK`, `STRIP BLOCK`)
  ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 20, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} };
  ab.hand = [{ uid: 351, id: 'dk_crowbar' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'STRIP BLOCK', 'labels dk_crowbar into high enemy shield as STRIP BLOCK');

  ab.enemies[0].block = 0;
  ab.hand = [{ uid: 352, id: 'macro' }, { uid: 353, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'macro', 'hints macro before move_heavy');
  assert.equal(hint.reason, '2X NEXT ATK', 'labels macro as 2X NEXT ATK');

  // 5z6) Deep Auto Battle correctness checks:
  //   1) Active `player.st.catcher = 1` (from `d_catch`) negates Omega P2 999-dmg attack -> attacks instead of panic-blocking!
  ab.player.hp = 40; ab.player.block = 0; ab.player.st = { catcher: 1 }; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'omega', hp: 200, maxHp: 500, block: 0, alive: true, st: {}, key: 'free', move: { dmg: 999, times: 1 }, def: { omega: true } };
  ab.hand = [{ uid: 354, id: 'borrowck' }, { uid: 355, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'active catcher=1 zeroes caught 999-dmg incoming attack so AI attacks instead of panic-blocking');
  ab.player.st = {};

  //   2) `x_short` (1E, 1-turn `focus`) skips when 2E hand only has `mut_borrow (2E)` (cannot afford attack after `x_short`!)
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 356, id: 'x_short' }, { uid: 357, id: 'mut_borrow' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'mut_borrow', 'skips 1E x_short at 2E so it never strands 2E mut_borrow unplayable');
  ab.energy = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_short', 'plays 1E x_short at 3E when 2E mut_borrow is affordable afterward');

  //   3) `inj_tokens` (1E) does NOT steal last 1E from an attack on non-attacking turn, but plays FIRST at 2E!
  ab.energy = 1;
  ab.hand = [{ uid: 358, id: 'inj_tokens' }, { uid: 359, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'move_heavy', 'attacks with move_heavy on last 1E instead of letting inj_tokens strand it');
  ab.energy = 2;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'inj_tokens', 'plays inj_tokens FIRST at 2E before move_heavy hits for 1.5x');

  //   4) `x_paste`: 1E skips when only 0E/1E attacks exist; 0E `x_paste+` picks 1E `println` over 0E `x_free` (never 0-value 0E target)!
  ab.energy = 2;
  ab.hand = [{ uid: 360, id: 'x_paste' }, { uid: 361, id: 'x_free' }, { uid: 362, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.cardId, 'x_paste', '1E x_paste skips when only 0E/1E attacks exist (0 extra hits, 0 net energy)');
  ab.hand = [{ uid: 363, id: 'x_paste', up: true }, { uid: 364, id: 'x_free' }, { uid: 365, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_paste', '0E x_paste+ plays to discount a 1E attack');
  assert.equal(hint.pickUid, 365, '0E x_paste+ picks 1E println over 0E x_free (never wastes echo on 0-cost attack)');

  //   5) `x_mock` recognized as AoE `vuln` maker: plays BEFORE 2E `mut_borrow` AND prevents un-risen zombie revive!
  ab.energy = 3;
  ab.hand = [{ uid: 366, id: 'mut_borrow' }, { uid: 367, id: 'x_mock' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_mock', 'plays x_mock BEFORE 2E mut_borrow for 1.5x vuln damage');
  ab.run = { dark: { light: 60 } };
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 14, maxHp: 50, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.hand = [{ uid: 368, id: 'mut_borrow' }, { uid: 369, id: 'x_mock' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_mock', 'plays x_mock BEFORE lethal mut_borrow on un-risen zombie to prevent 50% revive');
  assert.equal(hint.reason, 'ANTI-REVIVE', 'labels x_mock against un-risen zombie as ANTI-REVIVE');
  ab.run = { dark: null };

  //   6) `d_important` strips `block` ONLY (NOT `st.shell`!): does NOT falsely claim KILL ALL on 35-HP + 14-shell wrapper!
  ab.enemies[0] = { i: 0, id: 'wrapper', hp: 35, maxHp: 50, block: 20, alive: true, st: { shell: 14 }, key: 'call', move: { dmg: 8, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 370, id: 'd_important' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL ALL', 'd_important strips block but NOT shell (35+14=49 > 40 dmg)');

  //   7) Hard Mode `vuln` bug anti-suicide & `limit` bug ordering (`headphone` immune to weak)!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} };
  ab.player.hp = 18; ab.player.block = 0; ab.player.st = {}; ab.energy = 1;
  ab.hand = [{ uid: 371, id: 'println', bugs: ['vuln'] }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks self-vuln bugged attack when 14*1.5=21 incoming would kill 18-HP player');

  ab.player.hp = 60; ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.hand = [{ uid: 372, id: 'println', bugs: ['limit'] }, { uid: 373, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 373, 'plays clean attack BEFORE limit-bugged attack so remaining attacks avoid -25% weak');
  ab.relics.add('headphone');
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 372, 'with headphone (weak-immune), limit-bugged 1.35x attack is no longer delayed');
  ab.relics.delete('headphone');

  //   8) Full 10-card hand (`freeHandSlots === 1`): plays non-exhausting 0-cost `dk_manual` when it is the ONLY playable card, delays when another playable card exists!
  ab.energy = 0;
  ab.hand = [
    { uid: 374, id: 'dk_manual' },
    { uid: 375, id: 'nullptr' }, { uid: 376, id: 'nullptr' }, { uid: 377, id: 'nullptr' },
    { uid: 378, id: 'nullptr' }, { uid: 379, id: 'nullptr' }, { uid: 380, id: 'nullptr' },
    { uid: 381, id: 'nullptr' }, { uid: 382, id: 'nullptr' }, { uid: 383, id: 'nullptr' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk_manual', 'plays non-exhausting 0-cost dk_manual at 10-card hand when no other card is playable');
  ab.energy = 1;
  ab.hand[1] = { uid: 384, id: 'println' };
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'plays println first at 10-card hand before drawing with dk_manual');

  // 5z7) Future-proof 0-cost `clone+` <-> `clone+` & `fork_fork` -> `clone` infinite loop engine:
  //   1) 2x `clone+` with NO payoff does NOT loop (ends turn cleanly!)
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.relics = new Set(); ab.exhaust = []; ab.draw_ = []; ab.discard = [];
  ab.energy = 1;
  ab.hand = [{ uid: 390, id: 'clone' }, { uid: 391, id: 'clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'never loops 2x clone+ when no loop payoff exists');

  //   2) With `d_effect` in hand, plays `d_effect` FIRST, then loops `temp clone+` targeting permanent `clone+` (`CLONE LOOP`)!
  ab.hand = [{ uid: 392, id: 'clone' }, { uid: 393, id: 'clone', temp: true }, { uid: 394, id: 'd_effect' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'd_effect', 'plays d_effect enabler power BEFORE starting clone loop');
  ab.player.st = { effect: 14 };
  ab.hand = [{ uid: 392, id: 'clone' }, { uid: 393, id: 'clone', temp: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 393, 'plays temp clone+ first so it exhausts and preserves permanent clone+');
  assert.equal(hint.pickUid, 392, 'targets permanent clone+ as template for CLONE LOOP');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels clone infinite combo as CLONE LOOP');

  //   3) Hazard guardrail: `cite` `rule_skill` active blocks suicide clone loop when !godMode!
  ab.player.st = { effect: 14, rule_skill: 1 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses to clone-loop into cite rule_skill self-damage hazard');
  ab.player.st = {};

  //   4) `drop` exhaust pumping: loops while `drop` is below lethal (`5 < 25`), then stops immediately & fires `drop` (`KILL ALL`) once lethal (`5+4*5=25`)!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.exhaust = [];
  ab.energy = 1;
  ab.hand = [{ uid: 395, id: 'clone' }, { uid: 396, id: 'clone', temp: true }, { uid: 397, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 396, 'pumps temp clone+ into exhaust while drop (5 dmg) is below 25-HP lethal');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels exhaust pump as CLONE LOOP');
  ab.exhaust = [{}, {}, {}, {}, {}];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'drop', 'stops clone loop immediately once drop reaches exact 25-HP lethal');
  assert.equal(hint.reason, 'KILL ALL', 'fires pumped drop as KILL ALL');
  ab.exhaust = [];

  //   5) `fork_fork` ignites loop with a single `clone` when `fork_army` payoff is in hand!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.hand = [{ uid: 398, id: 'fork_fork' }, { uid: 399, id: 'clone' }, { uid: 400, id: 'fork_army' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fork_fork', 'uses fork_fork to ignite clone loop for fork_army');
  assert.equal(hint.pickUid, 399, 'fork_fork targets clone to spawn 0-cost temp clone');

  //   6) `gpl` defense loop: loops while `needBlock > 0`, stops immediately once `curBlock >= incomingDmg`!
  ab.relics = new Set(['gpl']);
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.block = 0;
  ab.hand = [{ uid: 401, id: 'clone' }, { uid: 402, id: 'clone', temp: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'loops temp clone+ with gpl relic to build free defensive block');
  ab.player.block = 12;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'stops gpl defense loop immediately once incoming 12 dmg is fully blocked');

  //   7) Future-proof runtime `pickOf` probe: if game ever patches `CARDS.clone.pickOf` to ban `clone`, auto-disables cleanly!
  ab.player.block = 0;
  autoCards.clone.pickOf = c => c.id !== 'clone';
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'auto-disables clone loop immediately if game ever patches clone.pickOf');
  delete autoCards.clone.pickOf;
  ab.relics = new Set();

  // 5z8) `clone` + `fork_fork+` Super-Infinite Engine (0E infinite copies of ANY card in hand!),
  //      value-based `clone`/`fork_fork` targeting (`d_important`, `t_double`, `fork_upstream`), and `x_blame` raw AoE lethal!
  //   1) State A -> State B -> State C -> Fire Free Payload -> back to State A at 0 energy with NO relics/powers!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.energy = 0;
  ab.hand = [
    { uid: 410, id: 'clone' },
    { uid: 411, id: 'clone' },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'Super-Loop State A (C=2, F=1): plays 0E clone');
  assert.equal(hint.pickUid, 412, 'Super-Loop State A copies fork_fork+ to enter State B');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 414, id: 'fork_fork', up: true, temp: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 414, 'Super-Loop State B (C=1, F=2): plays temp fork_fork+ first');
  assert.equal(hint.pickUid, 411, 'Super-Loop State B copies clone to spawn 2x 0E temp clones (State C)');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 415, id: 'clone', temp: true },
    { uid: 416, id: 'clone', temp: true },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'Super-Loop State C (C=3, F=1): plays temp clone');
  assert.equal(hint.pickUid, 413, 'Super-Loop State C copies payload println for free');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 416, id: 'clone', temp: true },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
    { uid: 417, id: 'println', temp: true, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 417, 'Super-Loop immediately fires freshly minted free temp println before starting next cycle');

  //   2) Value-based `clone` / `fork_fork` target selection:
  //      - `clone` chooses 40-dmg `d_important` (dirty) over 7-block `tab_prompt` (rare)!
  ab.energy = 1;
  ab.hand = [
    { uid: 418, id: 'clone' },
    { uid: 419, id: 'tab_prompt' },
    { uid: 420, id: 'd_important' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'plays 0E clone');
  assert.equal(hint.pickUid, 420, 'value-based clone picks 40-dmg dirty d_important over rare 7-block tab_prompt');

  //      - `fork_fork` chooses exponential `t_double` over `t_switch` when Tank has 20 block!
  ab.player.block = 20;
  ab.hand = [
    { uid: 421, id: 'fork_fork' },
    { uid: 422, id: 't_double' },
    { uid: 423, id: 't_switch' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fork_fork', 'plays 0E fork_fork');
  assert.equal(hint.pickUid, 422, 'value-based fork_fork copies exponential t_double (20->40->80) over t_switch (20 dmg)');
  ab.player.block = 0;

  //      - `clone` can copy `fork_upstream` when discard has >= 2 eligible cards!
  ab.discard = [{ id: 'x_rewrite' }, { id: 'mut_borrow' }];
  ab.hand = [{ uid: 424, id: 'clone' }, { uid: 425, id: 'fork_upstream' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'plays 0E clone to double fork_upstream');
  assert.equal(hint.pickUid, 425, 'clone targets fork_upstream when discard has >= 2 eligible cards');
  ab.discard = [];

  //   3) `x_blame` (`st.blame = 3`): `leak` (3 self-HP -> 9 raw AoE!) kills 9-HP + 50-block enemy even with 0 other cards!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 9, maxHp: 50, block: 50, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 40; ab.player.st = { blame: 3 }; ab.energy = 0;
  ab.hand = [{ uid: 426, id: 'leak' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'leak', 'fires leak even without energy need when blame reflection kills all enemies');
  assert.equal(hint.reason, 'KILL ALL', 'spots raw AoE blame lethal through 50 enemy block');
  ab.player.st = {};

  // 5z9) DeepSeek `GEN LOOP` ignition, `macro * echo` stacking, `x_paste + n2` cost-inflation combo, & `hand_masterpiece` exponential craft!
  //   1) DeepSeek `generate(clone)` immediately ignites `clone + fork_fork+` Super-Loop from just 1 `clone` + 1 `fork_fork+` in hand!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.ch2 = true; ab.gen = true; ab.tabs = 1; ab.energy = 0;
  ab.recent = [{ uid: 901, id: 'println' }, { uid: 902, id: 'clone' }];
  ab.hand = [
    { uid: 430, id: 'clone' },
    { uid: 431, id: 'fork_fork', up: true },
    { uid: 432, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'DeepSeek generates clone mid-turn to ignite Super-Loop');
  assert.equal(hint.pickIdx, 1, 'picks clone at recent index 1 over println');
  assert.equal(hint.reason, 'GEN LOOP', 'labels loop-igniting DeepSeek generation as GEN LOOP');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.recent = [];

  //   2) `macro` active multiplies `echo >= 2` attack (`f = 2 * echo`) instead of letting normal `move_heavy` steal `macro`!
  ab.player.st = { macro: 1 }; ab.energy = 1;
  ab.hand = [
    { uid: 433, id: 'move_heavy' },
    { uid: 434, id: 'x_rewrite', echo: 3, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 434, 'feeds active macro to echo=3 x_rewrite (6x hits!) instead of letting move_heavy steal macro');
  ab.player.st = {};

  //   3) `x_paste` + `n2` attack: plays cheap `println` FIRST to inflate `n2` attack cost (1->2E) before `x_paste` echoes it!
  ab.playedThisTurn = 0; ab.energy = 2;
  ab.hand = [
    { uid: 435, id: 'x_paste' },
    { uid: 436, id: 'x_hit', bugs: ['n2'] },
    { uid: 437, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 437, 'plays cheap println FIRST to inflate n2-bugged x_hit cost (1->2E) for x_paste echo');
  ab.playedThisTurn = 1; ab.energy = 1;
  ab.hand = [
    { uid: 435, id: 'x_paste' },
    { uid: 436, id: 'x_hit', bugs: ['n2'] },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 435, 'now fires x_paste on cost-inflated 2E n2-bugged x_hit for free 2x echo');
  assert.equal(hint.pickUid, 436, 'targets inflated n2-bugged x_hit with x_paste');
  ab.playedThisTurn = 0;

  //   4) `hand_masterpiece` exponential `craft` doubling (`craft = 4`): `x_paste` picks `hand_masterpiece` (quadruples craft 4->16!) over 15-dmg `mut_borrow`!
  ab.player.st = { craft: 4 }; ab.energy = 2;
  ab.hand = [
    { uid: 438, id: 'x_paste' },
    { uid: 439, id: 'mut_borrow' },
    { uid: 440, id: 'hand_masterpiece' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.pickUid, 440, 'x_paste chooses hand_masterpiece at craft=4 for exponential craft*4 doubling over mut_borrow');
  ab.player.st = {};

  // 5z10) Dynamic `clone` / `fork_fork` copy prioritization, 1E/0E loop ignition, power-card cloning, lethal-survival guard, manual pick-modal fallback, & `GEN LOOP` priority!
  autoCards.clone.cost = 1;
  autoCards.clone.up = { cost: 0 };
  ab.enemies[0] = { i: 0, id: 'e0', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.hp = 60; ab.player.maxHp = 75; ab.player.block = 0; ab.player.st = {}; ab.exhaust = []; ab.relics = new Set();

  //   1) 1-cost unupgraded `clone` copies 2E `ds_charge` BEFORE playing `ds_charge` directly!
  ab.energy = 3;
  ab.hand = [{ uid: 441, id: 'clone' }, { uid: 442, id: 'ds_charge' }, { uid: 443, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 441, '1E unupgraded clone plays BEFORE 2E ds_charge so ds_charge is cloned first');
  assert.equal(hint.pickUid, 442, '1E clone selects high-value ds_charge over println');

  //   2) 0-cost `clone+` copies 0E `coffee` BEFORE playing `coffee` out of hand!
  ab.energy = 3;
  ab.hand = [{ uid: 444, id: 'clone', up: true }, { uid: 445, id: 'coffee' }, { uid: 446, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 444, '0E clone+ plays BEFORE 0E coffee so coffee is cloned before exhausting');
  assert.equal(hint.pickUid, 445, '0E clone+ selects coffee as copy target');

  //   3) `clone` values stackable powers (`d_effect`, `martyr`) above `println` and clones them BEFORE playing them!
  ab.energy = 3;
  ab.hand = [{ uid: 447, id: 'clone' }, { uid: 448, id: 'd_effect' }, { uid: 449, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 447, '1E clone copies d_effect power BEFORE playing d_effect');
  assert.equal(hint.pickUid, 448, 'evalCopyTargetValue ranks d_effect power well above println');

  //   4) 1E `clone` lethal-survival guard: blocks with `borrowck` when 1E left + lethal incoming dmg + non-lethal target; STILL clones `x_rewrite` when it kills!
  ab.energy = 1; ab.player.hp = 18; ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} };
  ab.hand = [{ uid: 450, id: 'clone' }, { uid: 451, id: 'x_rewrite' }, { uid: 452, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 452, '1E clone yields to survival block when spending last 1E on non-lethal x_rewrite would die');
  ab.enemies[0].hp = 55;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 450, '1E clone STILL copies x_rewrite at 1E when 60-dmg x_rewrite kills lethal enemy');
  ab.player.hp = 60;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };

  //   5) 2x unupgraded 1E `clone` + 1E `drop` at 1E (NO `thermal`!) ignites `CLONE LOOP` by paying 1E once -> loops 0E temp clone -> finishes via 0E temp drop!
  ab.energy = 1; ab.exhaust = [];
  ab.hand = [{ uid: 453, id: 'clone' }, { uid: 454, id: 'clone' }, { uid: 455, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 453, '2x 1E clone + drop at 1E ignites clone loop instead of weak single drop copy');
  assert.equal(hint.pickUid, 454, '2x 1E clone targets second clone to spawn 0E temp clone');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels 1E clone ignition as CLONE LOOP');

  //   6) 2x 0E `clone+` + 1E `drop` at 0E loops until lethal, then clones `drop` into free 0E finisher!
  ab.energy = 0; ab.exhaust = [];
  ab.hand = [{ uid: 456, id: 'clone', up: true }, { uid: 457, id: 'clone', up: true }, { uid: 458, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', '2x 0E clone+ + 1E drop loops even at 0 energy');
  assert.equal(hint.pickUid, 457, 'loops clone+ -> clone+ while drop is non-lethal');
  ab.exhaust = Array.from({ length: 20 }, (_, i) => ({ uid: 800 + i, id: 'println' }));
  hint = autoApi.getBattleHint();
  assert.equal(hint.pickUid, 458, 'stops looping once drop reaches lethal and clones drop for 0E at 0 energy');
  ab.exhaust = [];

  //   7) Super-loop (`2x clone+` + `fork_fork+` + `x_rewrite`) does NOT stall on a dead 0E `temp t_double` (0 block)!
  ab.energy = 0; ab.player.block = 0;
  ab.hand = [
    { uid: 459, id: 'clone', up: true },
    { uid: 460, id: 'clone', up: true },
    { uid: 461, id: 'fork_fork', up: true },
    { uid: 462, id: 'x_rewrite' },
    { uid: 463, id: 't_double', temp: true, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'super-loop ignores dead 0E temp t_double with 0 block instead of stalling');
  assert.equal(hint.pickUid, 461, 'super-loop State A clones fork_fork+');

  //   8) Play Advisor manual pick-modal fallback (`bv.locked`) recommends `CLONE LOOP` target even without matching `lastPickHint`!
  ab.energy = 0; ab.exhaust = [];
  ab.hand = [{ uid: 464, id: 'clone', up: true }, { uid: 465, id: 'clone', up: true }, { uid: 466, id: 'drop' }];
  abv.locked = true;
  autoEnv.doc.querySelectorAll = sel =>
    sel === '.modal .row > button.card[data-uid]'
      ? [{ getAttribute: () => '465' }, { getAttribute: () => '466' }]
      : [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'pick', 'bv.locked manual pick modal returns pick hint');
  assert.equal(hint.pickUid, 465, 'manual pick modal fallback highlights second clone for CLONE LOOP');
  assert.equal(hint.reason, 'CLONE LOOP', 'manual pick modal fallback labels target as CLONE LOOP');
  abv.locked = false;
  autoEnv.doc.querySelectorAll = () => [];

  //   9) DeepSeek `GEN LOOP` still fires even when a high-scoring card (`coffee` > 800) is playable in hand!
  ab.ch2 = true; ab.gen = true; ab.tabs = 1; ab.energy = 3;
  ab.recent = [{ uid: 910, id: 'println' }, { uid: 911, id: 'clone', up: true }];
  ab.hand = [{ uid: 467, id: 'clone', up: true }, { uid: 468, id: 'coffee' }, { uid: 469, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'DeepSeek GEN LOOP fires even when coffee/clone+ scores > 800');
  assert.equal(hint.reason, 'GEN LOOP', 'labels high-priority DeepSeek loop ignition as GEN LOOP');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.recent = [];
  autoCards.clone.cost = 0;
  delete autoCards.clone.up;

  // 5z11) Slim Crab (`svelte`, `slim: true`) + `clone` loop & post-loop `maxPlaysLimit` headroom!
  //   1) `svelte` (`slim: true`, 36 HP): once un-slimmed `drop` >= 35 (exhaust = 8 -> 37 dmg), `clone` STOPS looping
  //      and copies `drop` (even over `borrowck`!) instead of misreading `drop` as 1 dmg and looping to 34 plays!
  ab.enemies[0] = { i: 0, id: 'svelte', hp: 36, maxHp: 36, block: 0, alive: true, slim: true, st: {}, key: 'vanish', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0; ab.playedThisTurn = 8;
  ab.exhaust = Array.from({ length: 8 }, (_, i) => ({ uid: 850 + i, id: 'println' }));
  ab.hand = [{ uid: 470, id: 'clone' }, { uid: 471, id: 'clone' }, { uid: 472, id: 'drop' }, { uid: 473, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'COPY CARD', 'stops clone loop vs slim svelte once un-slimmed drop reaches lethal (37 >= 35)');
  assert.equal(hint.pickUid, 472, 'copies lethal drop over borrowck even while svelte slim shield is still active');

  //   2) After 35 plays in a clone loop, spending `clone` to copy `drop` (leaving only 1 clone -> `cloneLoopAvailable = false`)
  //      MUST NOT collapse `maxPlaysLimit` back to 25 and prematurely END TURN before firing the freshly cloned `drop(t)`!
  ab.enemies[0] = { i: 0, id: 'boss', hp: 130, maxHp: 130, block: 0, alive: true, slim: false, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0; ab.playedThisTurn = 35;
  ab.exhaust = Array.from({ length: 33 }, (_, i) => ({ uid: 860 + i, id: 'println' }));
  ab.hand = [{ uid: 474, id: 'drop' }, { uid: 475, id: 'drop', temp: true, free: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'does not prematurely END TURN after 35 clone-loop plays when temp finisher drop is ready');
  assert.equal(hint.uid, 475, 'fires freshly cloned 0E temp drop immediately on the same turn');
  assert.equal(hint.reason, 'KILL ALL', 'recognizes 137-dmg cloned drop as KILL ALL on 130HP boss');
  ab.playedThisTurn = 0; ab.exhaust = [];

  // 5z12) Special enemy mechanic guards for `clone` loops (`e404` dodge, `painter` fan armor, `gradient` +2 block, `bsod` unkillable cap, `nginx` 502 probe, `thermal`+`d_effect` 1E ordering, & `react`+`t_zero`+`gpl`)!
  ab.turn++;
  //   1) `e404` (`dodge: 1`, 40 HP): stops pumping `drop` at 41 on-hit dmg (`exhaust = 9`) instead of over-stacking to 80 dmg!
  ab.enemies[0] = { i: 0, id: 'e404', hp: 40, maxHp: 40, block: 0, alive: true, st: { dodge: 1 }, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 3; ab.exhaust = Array.from({ length: 9 }, (_, i) => ({ uid: 920 + i, id: 'println' }));
  ab.hand = [{ uid: 476, id: 'clone' }, { uid: 477, id: 'clone' }, { uid: 478, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'COPY CARD', 'stops clone loop vs dodge e404 at 1x lethal on-hit dmg instead of 2x over-stacking');
  assert.equal(hint.pickUid, 478, 'clones drop vs e404 to maximize independent 50% hit rolls');
  ab.exhaust = [];

  //   2) `painter` with 3 fans (`fork_army` 3 - 3 = 0 dmg/hit): does NOT stall-loop `clone` for 0 dmg!
  ab.enemies = [
    { i: 0, id: 'painter', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'fan_torch', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
    { i: 2, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 3, times: 1 }, def: { fan: true, minion: true } },
    { i: 3, id: 'fan_torch', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
  ];
  ab.hand = [{ uid: 479, id: 'clone' }, { uid: 480, id: 'clone' }, { uid: 481, id: 'fork_army' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'does not loop clone for 0-dmg/hit fork_army against 3-fan painter');

  //   3) `gradient` (+2 block per skill): skips 0-net `gpl`+`t_switch` loop and <=6-dmg `println` super-loop!
  ab.enemies = [{ i: 0, id: 'gradient', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'glow', move: { block: 8 }, def: {} }];
  ab.relics = new Set(['gpl']);
  ab.hand = [{ uid: 482, id: 'clone' }, { uid: 483, id: 'clone' }, { uid: 484, id: 't_switch' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'skips 0-net gpl+t_switch loop against gradient');
  ab.relics = new Set();
  ab.hand = [{ uid: 485, id: 'clone' }, { uid: 486, id: 'clone' }, { uid: 487, id: 'fork_fork', up: true }, { uid: 488, id: 'hand_line' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'skips 0-net 5-dmg hand_line super-loop against gradient (+6 block/cycle)');

  //   4) `bsod` (high HP unkillable in remaining pumps, 0 block): refuses to trigger 36-dmg BSOD nuke!
  ab.enemies = [{ i: 0, id: 'bsod', hp: 220, maxHp: 220, block: 0, alive: true, st: { progress: 60 }, key: 'drv', move: { dmg: 10, times: 1 }, def: {} }];
  ab.player.block = 0; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 489, id: 'clone' }, { uid: 490, id: 'clone' }, { uid: 491, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'refuses to pump bsod into 36-dmg blue screen when maxPumpPlays cannot kill 220HP bsod');
  ab.enemies[0].hp = 100; ab.enemies[0].maxHp = 100;
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'still loops and kills 100HP bsod cleanly within solo maxPumpPlays');

  //   5) `nginx` Turn 1 (`playedThisTurn === 0`): probes with disposable `println` FIRST before risking 502 discard on `clone` (while protecting last 1E when 1E ignite needed)!
  ab.enemies = [{ i: 0, id: 'nginx', hp: 56, maxHp: 56, block: 0, alive: true, st: {}, key: 'up', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 3; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 492, id: 'clone' }, { uid: 493, id: 'clone' }, { uid: 494, id: 'drop' }, { uid: 495, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 495, 'probes nginx Turn-1 502 check with disposable println before risking permanent clone');
  autoCards.clone.cost = 1; autoCards.clone.up = { cost: 0 };
  ab.energy = 1;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 492, 'does NOT burn last 1E on nginx probe when 1E is needed to ignite 2x 1E clone loop');

  //   6) `2x 1E clone` + `1E d_effect` + `thermal` at `1E`: ignites `clone` loop FIRST instead of bricking at 0E on `d_effect`!
  ab.enemies = [{ i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.relics = new Set(['thermal']); ab.energy = 1;
  ab.hand = [{ uid: 496, id: 'clone' }, { uid: 497, id: 'clone' }, { uid: 498, id: 'd_effect' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 496, 'at 1E with thermal, ignites 1E clone loop FIRST instead of spending last 1E on d_effect and bricking clones');
  ab.energy = 2;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 498, 'at 2E, plays 1E d_effect FIRST while keeping 1E to ignite clone loop');
  autoCards.clone.cost = 0; delete autoCards.clone.up;

  //   7) `react` (`useEffect`): active `t_zero` + `gpl` (+4 block & +10 dmg per 2 plays) safely crushes `react`!
  ab.enemies = [{ i: 0, id: 'react', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'state', move: { dmg: 10, times: 1 }, def: {} }];
  ab.relics = new Set(['gpl']); ab.player.st = { zero: 5 }; ab.energy = 0;
  ab.hand = [{ uid: 499, id: 'clone' }, { uid: 500, id: 'clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'allows t_zero + gpl clone loop against react since +4 block & +10 dmg outscales useEffect');
  ab.player.st = {}; ab.relics = new Set();

  // 5z13) Chapter 3 Auto Battle & Play Advisor: Fake News/Debunk, Ch3 Bosses (`deepfake`, `uturn`, `dao`, `shitcoin`), Leverage (`Tab`), Secondary Pickers, Alameda Live & Dash!
  ab.turn++;
  ab.ch3 = true; ab.levers = 0; ab.lever = 0; ab.flags = {}; ab.player.hp = 60; ab.player.block = 0; ab.player.st = {};
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];

  //   1) `fc_image` fires BEFORE `fc_chain` debunks the sole fake card in hand (2x dmg while fake still in hand)!
  ab.energy = 2;
  ab.hand = [{ uid: 501, id: 'fc_chain' }, { uid: 502, id: 'fc_image' }, { uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_image', 'plays fc_image BEFORE fc_chain so 2x fake-in-hand bonus triggers before debunking');

  //   2) Debunk prioritizes `fc_chain` (`DEBUNK FAKE`); without debunk, exhausts unprotected `fn_key` (`CLEAR FAKE`); skips `fn_key` when `flags.seen` or `ledger` protects!
  ab.hand = [{ uid: 501, id: 'fc_chain' }, { uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks fn_key with fc_chain instead of spending energy on fake directly');
  assert.equal(hint.reason, 'DEBUNK', 'labels debunking fake news as DEBUNK');

  ab.hand = [{ uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fn_key', 'exhausts unprotected fn_key to avoid end-of-turn Panic Sell');
  assert.equal(hint.reason, 'CLEAR FAKE', 'labels exhausting unprotected fake news as CLEAR FAKE');

  ab.flags = { seen: true };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips fn_key when fc_seen (flags.seen) already protects from Panic Sell');
  ab.flags = {};
  ab.relics = new Set(['ledger']);
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips fn_key when ledger relic protects from Panic Sell');
  ab.relics = new Set();

  //   3) `deepfake` vs `deepfake_x`: ALWAYS aims at real `deepfake`, NEVER wastes attack on decoy `deepfake_x`!
  ab.enemies = [
    { i: 0, id: 'deepfake_x', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} },
    { i: 1, id: 'deepfake', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 504, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'targets real deepfake instead of 10-HP decoy deepfake_x');

  //   4) Flipped `uturn` (`st.flip: 1`): skips attacking sole flipped `uturn` (would heal it), while `st_halving` still cuts raw HP!
  ab.enemies = [{ i: 0, id: 'uturn', hp: 60, maxHp: 60, block: 0, alive: true, st: { flip: 1 }, key: 'atk', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 505, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses to attack sole flipped uturn (would heal it)');
  ab.hand = [{ uid: 506, id: 'st_halving' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_halving', 'still plays raw-HP-halving st_halving against flipped uturn');

  //   5) `dao` (`st.quorum: 1`): plays non-attack skill to `VETO FOE`!
  ab.enemies = [{ i: 0, id: 'dao', hp: 80, maxHp: 80, block: 0, alive: true, st: { quorum: 1 }, key: 'vote', move: { dmg: 20, times: 1 }, def: {} }];
  ab.player.block = 30; ab.energy = 1;
  ab.hand = [{ uid: 507, id: 'println' }, { uid: 508, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'borrowck', 'plays non-attack skill to veto dao quorum instead of attacking');
  assert.equal(hint.reason, 'VETO FOE', 'labels dao quorum skill veto as VETO FOE');

  //   6) `shitcoin` (`key: 'rug'`): skips pure block when `shitcoin` is sole attacker, prioritizes `fc_unplug` (`CANCEL FOE`)!
  ab.enemies = [{ i: 0, id: 'shitcoin', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'rug', move: { dmg: 16, times: 1 }, def: {} }];
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 509, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips pure block card when shitcoin rug would strip all block');
  ab.hand = [{ uid: 509, id: 'borrowck' }, { uid: 510, id: 'fc_unplug' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_unplug', 'uses fc_unplug to cancel shitcoin rug');
  assert.equal(hint.reason, 'CANCEL FOE', 'labels fc_unplug interrupt as CANCEL FOE');

  //   7) Chapter 3 Leverage (`Tab` -> `b.pullLever()`): `FREE LEVER` with `whitepaper` or `lv_whale`, `LEVER LETHAL` on 2x kill, refuses unsafe lever!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} }];
  ab.levers = 1; ab.lever = 0; ab.energy = 2; ab.flags = {};
  ab.hand = [{ uid: 511, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'refuses unsafe lever pull when incomingDmg > 0 without protection');

  ab.enemies[0].hp = 26;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever when 2x lv_long (28 >= 26) kills sole enemy');
  assert.equal(hint.reason, 'LEVER LETHAL', 'labels killing lever pull as LEVER LETHAL');

  ab.enemies[0].hp = 80;
  ab.relics = new Set(['whitepaper']);
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever freely with whitepaper relic active');
  assert.equal(hint.reason, 'FREE LEVER', 'labels whitepaper lever pull as FREE LEVER');
  autoH.cfg.autoBattle = true;
  assert.equal(autoApi.stepAutoBattle(), true, 'Auto Battle executes pullLever() action');
  assert.equal(ab.pulledLevers, 1, 'pullLever() called cleanly by Auto Battle');
  autoH.cfg.autoBattle = false;
  ab.relics = new Set(); ab.levers = 0; ab.lever = 0;

  //   8) Ch3 Secondary Pickers: `st_cold` picks expensive `lv_whale`; `lq_swap`/`lq_burn` dump `fn_pnp` first; `lq_burn` skips when only rare+ non-junk cards remain!
  ab.energy = 1; ab.player.block = 0;
  ab.hand = [{ uid: 512, id: 'st_cold' }, { uid: 513, id: 'println' }, { uid: 514, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_cold', 'plays st_cold to block and freeze expensive card');
  assert.equal(hint.pickUid, 514, 'st_cold selects 2E lv_whale over 1E println');

  ab.hand = [{ uid: 515, id: 'lq_swap' }, { uid: 516, id: 'lv_whale' }, { uid: 517, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_swap', 'plays 0E lq_swap to cycle junk');
  assert.equal(hint.pickUid, 517, 'lq_swap discards unplayable fn_pnp over lv_whale');

  ab.hand = [{ uid: 518, id: 'lq_burn' }, { uid: 519, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'lq_burn skips rather than exhausting legendary lv_whale');
  ab.hand = [{ uid: 518, id: 'lq_burn' }, { uid: 519, id: 'lv_whale' }, { uid: 520, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_burn', 'lq_burn plays when fn_pnp junk is available to burn');
  assert.equal(hint.pickUid, 520, 'lq_burn exhausts fn_pnp over lv_whale');

  //   9) Alameda Real-Time Battle (`b.live`): `tr_take` takes profit, `tr_squeeze`/`tr_dump` liquidate `her.side === 1`, works with `alive.length === 0`, returns `null` (NOT `end`), ignores 25-play turn cap!
  ab.enemies = [];
  ab.playedThisTurn = 40;
  ab.energy = 2;
  ab.live = {
    p: 105,
    her: { side: 1, liq: 98, left: 10 },
    bets: [{ side: 1, entry: 100, left: 4, cash: 40, hurt: 12 }],
    mode: { key: 'make', dir: 1 },
    fx: { ice: 0, stop: 0, squeeze: 0, spoof: 0 },
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  ab.hand = [{ uid: 521, id: 'tr_dump' }, { uid: 522, id: 'tr_take' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_take', 'Alameda live AI fires tr_take immediately when a bet is ahead (ignores 40 playsThisTurn & 0 enemies)');
  assert.equal(hint.reason, 'TAKE PROFIT', 'labels winning Alameda bet cashout as TAKE PROFIT');

  ab.live.bets = [];
  ab.hand = [{ uid: 521, id: 'tr_dump' }, { uid: 523, id: 'tr_squeeze' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_squeeze', 'Alameda live AI prioritizes tr_squeeze against Alameda long position');
  assert.equal(hint.reason, 'LIQUIDATE', 'labels Alameda squeeze attack as LIQUIDATE');

  ab.energy = 0;
  ab.hand = [{ uid: 521, id: 'tr_dump' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'Alameda real-time battle returns null (waits for energy) instead of non-existent End Turn');
  ab.live = null;

  //  10) Dash Real-Time Battle (`b.rule.dash`): returns `null` (NOT `end`) when out of energy and pauses while `bv.live.walking`!
  ab.rule = { dash: true };
  ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 0;
  ab.hand = [{ uid: 524, id: 'println' }];
  assert.equal(autoApi.getBattleHint(), null, 'Dash real-time battle returns null instead of End Turn when out of energy');
  ab.energy = 2;
  abv.live = { on: true, walking: true };
  assert.equal(autoApi.getBattleHint(), null, 'Dash real-time battle waits cleanly while bv.live.walking is true');
  abv.live = null; ab.rule = {}; ab.ch3 = false; ab.playedThisTurn = 0;

  // 5z14) Deep Chapter 3 Auto Battle & Alameda hardening:
  ab.turn++;
  ab.ch3 = true; ab.levers = 0; ab.lever = 0; ab.flags = {}; ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.relics = new Set();

  //   1) Active `lever = 1` + `margin = 1`: plays 1E `lv_long` FIRST to consume 2x lever instead of `lv_stop` eating the 2x multiplier!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.lever = 1; ab.player.st = { margin: 1 }; ab.energy = 2;
  ab.hand = [{ uid: 530, id: 'lv_stop' }, { uid: 531, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_long', 'consumes 2x lever with lv_long FIRST instead of letting lv_stop waste 2x on block');
  ab.lever = 0; ab.player.st = {};

  //   2) `liquid` (`call`): refuses lever even with `whitepaper` when unblocked (`flags.levered` still doubles `liquid` hits!);
  //      `st.perp = 1` at `0E` (no playable cards) still pulls lever (`LEVER DRAW`) when safe!
  ab.enemies = [{ i: 0, id: 'liquid', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'call', move: { dmg: 9, times: 1 }, def: {} }];
  ab.relics = new Set(['whitepaper']); ab.levers = 1; ab.energy = 2;
  ab.hand = [{ uid: 532, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'refuses lever vs liquid call even with whitepaper because flags.levered still doubles hits');
  ab.relics = new Set();

  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 5 }, def: {} }];
  ab.player.st = { perp: 1 }; ab.energy = 0; ab.levers = 1;
  ab.hand = [{ uid: 533, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever at 0E when st.perp > 0 for free +1E +1 draw');
  assert.equal(hint.reason, 'LEVER DRAW', 'labels 0E perp lever pull as LEVER DRAW');
  ab.player.st = {}; ab.levers = 0;

  //   3) `lq_flash` skips when extra energy isn't needed; plays when hand needs energy (`lv_whale` 2E at 1E)!
  ab.energy = 2;
  ab.hand = [{ uid: 534, id: 'lq_flash' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips lq_flash when hand has no cards needing extra energy');
  ab.energy = 1;
  ab.hand = [{ uid: 534, id: 'lq_flash' }, { uid: 535, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_flash', 'plays lq_flash when needed to afford 2E lv_whale');

  //   4) `expert` (`anon: 1`) & `chief` (`flags.front = 'claw'`): debunks with `fc_chain` FIRST instead of holding for `fc_image`!
  ab.enemies = [{ i: 0, id: 'expert', hp: 60, maxHp: 60, block: 0, alive: true, st: { anon: 1 }, key: 'talk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 536, id: 'fc_chain' }, { uid: 537, id: 'fc_image' }, { uid: 538, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks FIRST against anon expert (3x dmg swing) instead of hitting 50% fc_image');

  ab.enemies = [{ i: 0, id: 'chief', hp: 200, maxHp: 200, block: 0, alive: true, st: { front: 1 }, key: 'column', move: { dmg: 10, times: 1 }, def: {} }];
  ab.flags = { front: 'claw' };
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks FIRST to clear chief claw headline before playing fc_image');
  ab.flags = {};

  //   5) `fc_report` plays BEFORE heavy `lv_whale` to apply Vuln 2 first!
  ab.enemies = [{ i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.energy = 3;
  ab.hand = [{ uid: 539, id: 'lv_whale' }, { uid: 540, id: 'fc_report' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_report', 'plays fc_report FIRST before 2E lv_whale to apply 1.5x vuln');

  //   6) `feed` (`+4 block` per consecutive skill): skips 0-net unupgraded `drop` (`per: 4`) clone loop, STILL loops with `drop+` (`per: 6`)!
  ab.enemies = [{ i: 0, id: 'feed', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'swipe', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1; ab.exhaust = [];
  autoCards.drop.up = { per: 6 };
  ab.hand = [{ uid: 541, id: 'clone' }, { uid: 542, id: 'clone' }, { uid: 543, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'refuses 0-net unupgraded drop (+4/play vs feed +4 block/skill) clone loop');
  ab.hand = [{ uid: 541, id: 'clone' }, { uid: 542, id: 'clone' }, { uid: 543, id: 'drop', up: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'allows upgraded drop+ (+6/play > feed +4 block/skill) clone loop');
  delete autoCards.drop.up;

  //   7) `lq_add` plays BEFORE 0E `lq_arb` when `liq === 0` so `lq_arb` triggers its free draw!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.player.st = {}; ab.energy = 2;
  ab.hand = [{ uid: 544, id: 'lq_arb' }, { uid: 545, id: 'lq_add' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_add', 'plays lq_add BEFORE 0E lq_arb at liq=0 so lq_arb draws a card');

  //   8) `st_node` passive end-of-turn block (`node: 10`) covers 10 incoming dmg -> attacks instead of over-blocking!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.player.block = 0; ab.player.st = { node: 10 }; ab.energy = 1;
  ab.hand = [{ uid: 546, id: 'borrowck' }, { uid: 547, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'attacks with println when st_node (10 passive end-of-turn block) already covers 10 dmg');
  ab.player.st = {};

  //   9) `lv_margin` + `x_blame` (`st.blame = 3`): spots 9-dmg raw AoE lethal through 40 block! And `fc_bait` skips vs `melon` when unprotected!
  ab.enemies = [{ i: 0, id: 'e0', hp: 9, maxHp: 50, block: 40, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.player.hp = 40; ab.player.st = { blame: 3 }; ab.energy = 0;
  ab.hand = [{ uid: 548, id: 'lv_margin' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_margin', 'fires lv_margin at 0E when x_blame reflection (3*3=9 raw AoE) kills enemy');
  assert.equal(hint.reason, 'KILL ALL', 'spots lv_margin + x_blame raw AoE KILL ALL');
  ab.player.st = {};

  ab.enemies = [{ i: 0, id: 'melon', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'watch', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 549, id: 'fc_bait' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips unprotected fc_bait when melon foe would heal + gain pride on panic sell');

  //  10) Alameda `tr_pure` exact `trail` check, `tr_halt` squeeze guard, `tr_iceberg` hunt priority, & `pinbot` targeting!
  ab.energy = 2;
  ab.enemies = [
    { i: 0, id: 'copybot', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'copy', move: { dmg: 7, times: 1 }, def: { minion: true } },
    { i: 1, id: 'pinbot', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'pin', move: { dmg: 16, times: 1 }, def: { minion: true } },
  ];
  ab.live = {
    p: 99,
    her: { side: -1, liq: 106, left: 10 },
    bets: [{ side: 1, entry: 100, left: 4, cash: 40, hurt: 12 }],
    trail: Array(120).fill(97), // 5s ago price (97) is WORSE for our UP bet AND further from Alameda short liq (106)!
    mode: { key: 'make', dir: 1 },
    fx: { ice: 0, stop: 0, squeeze: 3, spoof: 0, halt: 0 },
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  ab.hand = [{ uid: 550, id: 'tr_pure' }, { uid: 551, id: 'tr_halt' }, { uid: 552, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'skips harmful tr_pure (trail=97 worse for bet & liq) and tr_halt (during active squeeze)');
  assert.equal(hint.targetIdx, 1, 'focuses disruptive pinbot ahead of copybot in Alameda live battle');

  ab.live.trail = Array(120).fill(107); // 5s ago price (107 >= her.liq 106) IMMEDIATELY liquidates Alameda short!
  ab.hand = [{ uid: 550, id: 'tr_pure' }, { uid: 552, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_pure', 'fires tr_pure immediately when 5s-ago trail price liquidates Alameda');

  //  11) Alameda `tr_news` exact `forecast(5)` overrides `mode`/`anchor` to pick exact winning bet direction (`tr_down`)!
  ab.live = {
    p: 100,
    anchor: 110,
    her: null,
    bets: [],
    mode: { key: 'trend', dir: 1 },
    fx: { news: 6 },
    forecast: () => [99, 97, 94, 91],
  };
  ab.enemies = [];
  ab.hand = [{ uid: 553, id: 'tr_up' }, { uid: 554, id: 'tr_down' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_down', 'Alameda tr_news forecast(5) drops 100->91 -> picks tr_down over trend/anchor tr_up');
  ab.live = null; ab.ch3 = false;

  // 5z. Chapter 3 Hard Mode (`ops` / Hitman): FTT Urge (`faith`), `op_nda` vs `lawyer`, `op_pain` + self-dmg guard,
  //     `op_order` kill-reset, `op_four` 3x protection, `op_sleeve`/`op_tempo`/`op_chain`, `op_mark` -> `op_pop`,
  //     `sniper` 12-dmg flinch, `siren` alarm delay (`op_wire`/`op_quiet`), `purge` 1-HP turret break, `op_back` 2x!
  Object.assign(autoCards, {
    op_stab: { id: 'op_stab', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    op_duck: { id: 'op_duck', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 6 }, up: { block: 9 } },
    op_cut: { id: 'op_cut', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'blood', kw: [], n: { hp: 2, dmg: 12 }, up: { dmg: 16 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_twin: { id: 'op_twin', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_mark: { id: 'op_mark', ops: true, type: 'skill', target: 'enemy', cost: 0, rarity: 'common', school: 'shade', kw: [], n: { vuln: 1 }, up: { vuln: 2 } },
    op_exec: { id: 'op_exec', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 9 }, up: { dmg: 13 } },
    op_throw: { id: 'op_throw', ops: true, type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 8 } },
    op_heavy: { id: 'op_heavy', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 18 }, up: { dmg: 24 } },
    op_order: { id: 'op_order', ops: true, type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'kill', kw: [], n: { dmg: 34 }, up: { dmg: 44 } },
    op_pain: { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1 }, up: { v: 2 } },
    op_adren: { id: 'op_adren', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, en: 2 }, up: { hp: 1 } },
    op_both: { id: 'op_both', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'blood', kw: ['exhaust'], n: { mul: 2 }, up: { mul: 3 } },
    op_quiet: { id: 'op_quiet', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 9, late: 1 }, up: { dmg: 12, late: 2 } },
    op_wire: { id: 'op_wire', ops: true, type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: { late: 2 }, up: { cost: 0 } },
    op_back: { id: 'op_back', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    op_ghost: { id: 'op_ghost', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_four: { id: 'op_four', ops: true, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'shade', kw: [], n: { v: 4 }, up: { v: 3 } },
    op_chain: { id: 'op_chain', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 7 }, dyn: e => ({ times: 1 + (e.flags?.hits || 0) }) },
    op_pop: { id: 'op_pop', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8, per: 6 }, up: { dmg: 10, per: 9 } },
    op_sleeve: { id: 'op_sleeve', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { n: 2 }, up: { n: 3 } },
    op_tempo: { id: 'op_tempo', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: { draw: 0 }, up: { draw: 1 } },
    op_nda: { id: 'op_nda', ops: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
  });
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [{ id: 'op_cut' }] };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.flags = { hits: 0 };
  ab.energy = 3;

  // 1) `faith` FTT Urge (`card.urge != null`): attacks `faith` FIRST to sober for free, then plays remaining urge (`BUY FTT`), refuses suicide at HP <= 3!
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'staff', move: { dmg: 12, times: 1 }, def: { urge: true } }];
  ab.hand = [{ uid: 601, id: 'op_heavy', urge: 0 }, { uid: 602, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'attacks faith FIRST with real op_cut (12 dmg >= 11 sobers urge for free!) before playing FTT urge');
  ab.hand = [{ uid: 601, id: 'op_heavy', urge: 0 }];
  ab.energy = 0;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'plays 0E FTT urge card manually before endTurn (-3 HP + draw 1 beats -5 HP auto-buy & +4 boss heal)');
  assert.equal(hint.reason, 'BUY FTT', 'labels manual FTT urge play as BUY FTT');
  assert.equal(hint.targetIdx, -1, 'FTT urge play uses self targetIdx -1');
  ab.player.hp = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses fatal FTT urge play when playerHp <= 3');
  ab.player.hp = 50;

  // 2) `op_nda`: exhausts ONLY when `lawyer` is casting `clause` with `needBlock > 0`; skips otherwise!
  ab.enemies = [{ i: 0, id: 'lawyer', hp: 66, maxHp: 66, block: 0, alive: true, st: {}, key: 'clause', move: { dmg: 5, times: 2 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 603, id: 'op_nda' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_nda', 'exhausts op_nda when lawyer casts clause and needBlock > 0');
  assert.equal(hint.reason, 'CLEAR NDA', 'labels lawyer NDA exhaust as CLEAR NDA');
  ab.enemies[0].key = 'sue'; ab.enemies[0].move = { block: 0 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips op_nda when lawyer is not casting clause');

  // 3) `op_pain` plays BEFORE self-damage `op_cut`; `op_cut` refuses suicide at HP <= 2!
  ab.enemies = [{ i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 604, id: 'op_cut' }, { uid: 605, id: 'op_pain' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_pain', 'plays op_pain BEFORE op_cut to earn +1 pride from self-damage');
  ab.player.hp = 2;
  ab.hand = [{ uid: 604, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal op_cut at 2 HP (loseHp executes before damage)');
  ab.player.hp = 50;

  // 4) `op_order` kill-reset (`KILL +RESET`) + delays behind softener when not lethal yet!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.energy = 3;
  ab.hand = [{ uid: 606, id: 'op_order' }, { uid: 607, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_order', 'fires op_order for lethal on 30-HP guard to refund itself as 0E in hand');
  assert.equal(hint.targetIdx, 0, 'targets killable guard for op_order kill-reset');
  assert.equal(hint.reason, 'KILL +RESET', 'labels op_order kill as KILL +RESET');

  // 5) `op_four` (`fourReady` = 4th attack 3x): protects 3x hit for heavy `op_heavy` over 0E `op_throw`!
  ab.enemies = [{ i: 0, id: 'captain', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.player.st = { four: 4 }; ab.flags = { hits: 3 }; ab.energy = 2;
  ab.hand = [{ uid: 608, id: 'op_throw' }, { uid: 609, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'protects 3x 4th-attack multiplier for heavy op_heavy over weak 0E op_throw');
  ab.player.st = {}; ab.flags = { hits: 0 };

  // 6) `op_sleeve` plays BEFORE `op_tempo` & `op_chain`, and `op_mark` plays BEFORE `op_pop`!
  ab.energy = 2;
  ab.hand = [{ uid: 610, id: 'op_chain' }, { uid: 611, id: 'op_sleeve' }, { uid: 612, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_sleeve', 'plays op_sleeve BEFORE op_chain/op_tempo to generate 0E knives for hit scaling');

  ab.hand = [{ uid: 613, id: 'op_pop' }, { uid: 614, id: 'op_mark' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_mark', 'plays 0E op_mark BEFORE op_pop so op_pop exploits vuln');

  // 7) `sniper` charging 24-dmg `shot`: flinches sniper with >= 12 dmg (`FLINCH SNIPER`)!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 0, key: 'shot', move: { dmg: 24, times: 1 }, def: {} },
  ];
  ab.energy = 2;
  ab.hand = [{ uid: 615, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'targets charging sniper over lower-HP guard to cancel 24-dmg shot');
  assert.equal(hint.reason, 'FLINCH SNIPER', 'labels >=12 dmg sniper cancel as FLINCH SNIPER');

  // 8) Urgent `siren === 1` alarm: `op_wire` delays alarm (`DELAY ALARM`), skips when no enemy has `siren`!
  ab.enemies = [{ i: 0, id: 'captain', hp: 74, maxHp: 74, block: 0, alive: true, st: { siren: 1 }, key: 'order', move: { block: 8 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 616, id: 'op_wire' }, { uid: 617, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_wire', 'prioritizes op_wire to delay imminent siren=1 alarm');
  assert.equal(hint.reason, 'DELAY ALARM', 'labels op_wire as DELAY ALARM');
  ab.enemies[0].st = {};
  ab.hand = [{ uid: 616, id: 'op_wire' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips op_wire when no enemy has an active siren');

  // 9) `purge` escape battle: prioritizes breaking 1-HP `gun_purge` turret (`BREAK TURRET`) for +6 HP mend & -24 dmg!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 618, id: 'op_throw' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'breaks 1-HP gun_purge turret ahead of guard_x');
  assert.equal(hint.reason, 'BREAK TURRET', 'labels 1-HP Alameda turret kill as BREAK TURRET');
  ab.rule = {};

  // 10) `op_back` targets non-attacking enemy for 2x damage!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'lobbyist', hp: 38, maxHp: 38, block: 0, alive: true, st: {}, key: 'bribe', move: { block: 0 }, def: {} },
  ];
  ab.hand = [{ uid: 619, id: 'op_back' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_back targets non-attacking lobbyist for 2x damage');

  // 11) `op_twin`/`macro` double-self-damage anti-suicide guard (`op_vein` & `op_both`)!
  ab.enemies = [{ i: 0, id: 'captain', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 12, times: 1 }, def: {} }];
  ab.player = { hp: 5, maxHp: 62, block: 0, st: { macro: 1 } };
  ab.energy = 2;
  ab.hand = [{ uid: 620, id: 'op_vein' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal macro-doubled op_vein (3x2=6 HP loss) at 5 HP vs surviving 50-HP enemy');
  ab.enemies[0].hp = 15;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_vein', 'allows macro op_vein at 5 HP when trigger #1 alone kills the sole 15-HP enemy');
  ab.enemies = [{ i: 0, id: 'captain', hp: 35, maxHp: 35, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 12, times: 1 }, def: {} }];
  ab.player = { hp: 20, maxHp: 62, block: 0, st: { macro: 1 } };
  ab.energy = 2;
  ab.hand = [{ uid: 621, id: 'op_both' }, { uid: 633, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'macro op_both deals diminishing 20+10=30 (<35 HP), so prefers true-lethal macro op_heavy (18x2=36)');
  ab.hand = [{ uid: 621, id: 'op_both' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'LETHAL', 'macro op_both at 20 HP does NOT falsely claim LETHAL against 35-HP enemy');
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };

  // 12) `purge` multi-HP dropped turret (`gun_purge` 42 HP, `def.hang: 'purge'`): non-lethal attack focuses turret (`BREAK TURRET`) over `guard_x`!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, cd: 3.0, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, cd: 1.2, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 2;
  ab.hand = [{ uid: 622, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'focus-fires dropped multi-HP gun_purge turret (42 HP) instead of guard_x even when non-lethal');
  assert.equal(hint.reason, 'BREAK TURRET', 'labels multi-HP Alameda turret focus-fire as BREAK TURRET');
  ab.rule = {};

  // 13) `sniper` multi-card combo flinch: two 7-dmg `op_stab` (14 >= 12) commit to flinch `sniper` instead of weak 6-block `op_duck`!
  ab.enemies = [{ i: 0, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 0, key: 'shot', move: { dmg: 24, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 623, id: 'op_stab' }, { uid: 624, id: 'op_stab' }, { uid: 625, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'commits 2-card op_stab combo (7+7=14 >= 12) to flinch shooting sniper instead of weak op_duck');
  assert.equal(hint.reason, 'FLINCH SNIPER', 'labels multi-card sniper flinch starter as FLINCH SNIPER');

  // 14) `op_pain` plays BEFORE 0E `op_adren` (delay 560 overcomes op_adren +720 urgency)!
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 626, id: 'op_adren' }, { uid: 627, id: 'op_pain' }, { uid: 628, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_pain', 'plays op_pain BEFORE 0E op_adren so op_adren self-damage grants +1 pride');

  // 15) Unupgraded `op_tempo` (`draw: 0`) skipped when energy is not needed; upgraded `op_tempo+` (`draw: 1`) played cleanly!
  ab.energy = 2;
  ab.hand = [{ uid: 629, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips unupgraded op_tempo (draw: 0) when no remaining cards need extra energy');
  ab.hand = [{ uid: 630, id: 'op_tempo', up: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_tempo', 'plays upgraded op_tempo+ (draw: 1) for free card draw');

  // 16) `faith` multi-card sobering: 7-dmg `op_stab` (below 11) still plays BEFORE 0E `card.urge` to accumulate toward 11-dmg free sober!
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'staff', move: { dmg: 12, times: 1 }, def: { urge: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 631, id: 'op_heavy', urge: 0 }, { uid: 632, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'plays 7-dmg op_stab against faith BEFORE 0E FTT urge to accumulate toward 11-dmg free sober');

  // 17) V12 `ops` balance nerfs: `op_pain` cap 4, `op_order` 1/turn (`flags.again`), `op_reap` ignores minions/turrets, `op_adren` exhaust, `op_last` +1E!
  autoCards.op_pain = { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1, max: 4 }, up: { v: 2 } };
  autoCards.op_adren = { id: 'op_adren', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'blood', kw: ['exhaust'], n: { hp: 3, en: 2 }, up: { hp: 1 } };
  autoCards.op_reap = { id: 'op_reap', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'kill', kw: [], n: { v: 3 }, up: { v: 5 } };
  autoCards.op_last = { id: 'op_last', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'kill', kw: [], n: { dmg: 22, en: 1 }, up: { dmg: 28 } };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: { pride: 4 } };
  ab.energy = 2;
  ab.hand = [{ uid: 634, id: 'op_pain' }, { uid: 635, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'skips capped op_pain when pride >= 4 and plays op_cut directly');
  ab.hand = [{ uid: 634, id: 'op_pain' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'does not waste 1E on capped op_pain when pride is already at max (4)');
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };

  ab.enemies = [
    { i: 0, id: 'guard', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.flags = { again: 1 };
  ab.energy = 3;
  ab.hand = [{ uid: 636, id: 'op_order' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL +RESET', 'does not claim KILL +RESET on op_order once flags.again is already used this turn');
  ab.flags = {};

  ab.enemies = [{ i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 637, id: 'op_last' }, { uid: 638, id: 'op_heavy' }];
  ab.enemies.push({ i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} });
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_last', 'uses op_last to kill guard for +1E');
  assert.equal(hint.reason, 'KILL +1E', 'labels V12 op_last (en: 1) kill dynamically as KILL +1E');

  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 639, id: 'op_reap' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'skips op_reap in realtime purge battle where only minions/turrets exist');
  ab.rule = {};

  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 640, id: 'op_adren' }, { uid: 641, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'conserves exhaust op_adren when current energy already plays the hand');
  ab.energy = 1;
  ab.hand = [{ uid: 640, id: 'op_adren' }, { uid: 642, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_adren', 'plays exhaust op_adren when extra energy unlocks 2E op_heavy');

  // 18) V12 Original Dark Mode (`dark0` / `run.dark.raw`): `dk0_*` cards + tougher Painter (`-2 * fans` armor)!
  Object.assign(autoCards, {
    dk0_torch: { id: 'dk0_torch', dark: true, raw: true, type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 4, weak: 1, vuln: 2 }, up: { light: 2 } },
    dk0_highbeam: { id: 'dk0_highbeam', dark: true, raw: true, type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 8, dmg: 14 }, up: { dmg: 20 } },
    dk0_generator: { id: 'dk0_generator', dark: true, raw: true, type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
  });
  ab.run = { ch: 2, dark: { light: 30, raw: true }, gold: 0, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'zb_wrapper', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'hit', move: { dmg: 8, times: 1 }, def: { zombie: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 643, id: 'dk0_highbeam' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips dk0_highbeam when no enemy is vulnerable');
  ab.hand = [{ uid: 643, id: 'dk0_highbeam' }, { uid: 644, id: 'dk0_torch' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk0_torch', 'plays dk0_torch BEFORE dk0_highbeam so dk0_highbeam hits vulnerable enemy');
  ab.energy = 2;
  ab.hand = [{ uid: 645, id: 'dk0_generator' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk0_generator', 'plays dk0_generator at low 30% flashlight battery');
  assert.equal(hint.reason, 'RECHARGE', 'labels dk0_generator play as RECHARGE');
  // Original Dark Mode Painter (`run.dark.raw`): 2 fans reduce hit dmg by 2*2=4 (so 10-dmg println deals 6 < 7 HP; vs normal Dark Mode 10-2=8 >= 7!)
  ab.enemies = [
    { i: 0, id: 'painter', hp: 7, maxHp: 190, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 11, times: 1 }, def: { boss: true } },
    { i: 1, id: 'fan_sign', hp: 18, maxHp: 18, block: 0, alive: true, st: {}, key: 'chant', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
    { i: 2, id: 'fan_torch', hp: 18, maxHp: 18, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 6, times: 1 }, def: { fan: true, minion: true } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 646, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL ALL', 'dark0 Painter -2*fans armor (10-4=6 < 7 HP) prevents false KILL ALL on println');
  ab.run.dark.raw = false;
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'KILL ALL', 'normal Dark Mode Painter -1*fans armor (10-2=8 >= 7 HP) detects lethal KILL ALL');

  // 19) Combat AI deep-audit fixes: `fourReady` conditional nukes, `stim` rage, `sniper`/`turret` vs `op_exec`/`op_back`,
  //     `mysql` 26-dmg `cut` interrupt, `needsMoreEnergy` dead-card filter, `faith` urge > empty block, `k9` `bark`, and `lv_hedge` 4x lever!
  Object.assign(autoCards, {
    op_double: { id: 'op_double', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5, times: 2 }, up: { dmg: 7 } },
    op_drink: { id: 'op_drink', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'blood', kw: ['exhaust'], n: { heal: 6 }, up: { heal: 9 } },
    lv_hedge: { id: 'lv_hedge', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 8 }, up: { block: 11 } },
  });
  // 19a) `fourReady`: primed `op_exec` (9x2=18) beats `op_throw`, while unprimed 0-vuln `op_pop` (8) does NOT steal 3x from `op_heavy`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'captain', hp: 40, maxHp: 80, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: { four: 4 } }; ab.flags = { hits: 3 }; ab.energy = 2;
  ab.hand = [{ uid: 650, id: 'op_exec' }, { uid: 651, id: 'op_throw' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_exec', 'fourReady recognizes primed 2x op_exec (18 base) over weak op_throw');
  ab.hand = [{ uid: 652, id: 'op_pop' }, { uid: 653, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'fourReady prevents unprimed 0-vuln op_pop (8 base) from stealing 3x from op_heavy');
  ab.player.st = {}; ab.flags = {};

  // 19b) `stim` rage (`high: 0`, `jab` 6x2): avoids feeding +2 permanent pride with weak 5x2 `op_double` when 1-hit `op_cut` exists!
  ab.enemies = [{ i: 0, id: 'stim', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, high: 0, key: 'jab', move: { dmg: 6, times: 2 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} }; ab.energy = 1;
  ab.hand = [{ uid: 654, id: 'op_double' }, { uid: 655, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'avoids feeding stim +2 permanent pride with 2-hit op_double over 1-hit op_stab');

  // 19c) `gun_purge` turret & charging `sniper` take targeting priority over `op_back` / `op_exec`!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'lobbyist', hp: 38, maxHp: 38, block: 0, alive: true, st: {}, key: 'bribe', move: { block: 0 }, def: {} },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, cd: 1.5, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 656, id: 'op_back' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_back focuses dropped gun_purge turret over non-attacking lobbyist');
  ab.rule = {};
  ab.enemies = [
    { i: 0, id: 'riot', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 4, key: 'shot', move: { dmg: 24, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 657, id: 'op_exec' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_exec flinches charging 24-dmg sniper over non-lethal half-HP riot');

  // 19d) `mysql` 26-dmg `cut` interrupt: deals 10 dmg (`scan: 18 + 10 >= 26`) to cancel 30-dmg `out` instead of blocking 5!
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'mysql', hp: 50, maxHp: 74, block: 0, alive: true, st: {}, scan: 18, key: 'out', move: { dmg: 30, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 658, id: 'println' }, { uid: 659, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'interrupts mysql 30-dmg out (scan 18+10>=26) instead of playing 5-block borrowck');
  assert.equal(hint.reason, 'INTERRUPT', 'labels mysql 26-dmg cut as INTERRUPT');

  // 19e) `needsMoreEnergy` excludes skipped dead cards (`op_drink` at full HP, `op_wire` with 0 sirens): conserves exhaust `op_adren`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 62, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 660, id: 'op_adren' }, { uid: 661, id: 'op_drink' }, { uid: 662, id: 'op_wire' }, { uid: 663, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'conserves exhaust op_adren when other cards in hand are skipped (full-HP op_drink, 0-siren op_wire)');

  // 19f) `faith` 0E `urge` plays BEFORE useless `needBlock === 0` `op_duck` when no attacks remain (draws card before spending energy)!
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'hold', move: { block: 8 }, def: { urge: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 664, id: 'op_heavy', urge: 0 }, { uid: 665, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'plays 0E FTT urge to draw a fresh card BEFORE wasting 1E on useless op_duck when needBlock=0');
  assert.equal(hint.reason, 'BUY FTT', 'labels pre-empty-block urge draw as BUY FTT');

  // 19g) `k9` casting `bark` prioritized when another enemy has `siren: 2`!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 28, maxHp: 28, block: 0, alive: true, st: { siren: 2 }, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'k9', hp: 22, maxHp: 22, block: 0, alive: true, st: { siren: 2 }, key: 'bark', move: { block: 0 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 666, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'focuses barking k9 when guard has siren=2 to prevent accelerating alarm');

  // 19h) Ch3 `lv_hedge` pulls lever (`2X LEVER`) without `lv_stop` when 4x levered block (32) fully blocks doubled incoming (28)!
  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true; ab.levers = 1; ab.lever = 0; ab.flags = {};
  ab.enemies = [{ i: 0, id: 'bear', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 14, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 667, id: 'lv_hedge' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever before lv_hedge when 4x block (32) fully blocks doubled incoming dmg (28)');
  ab.ch3 = false; ab.levers = 0; ab.lever = 0;

  // 20) Survival simulation & cross-mode edge cases: `st.node` end-of-turn block, fake-news panic-sell survival, `op_ghost` dodge w/ `conflict`, `x_blame` + `op_cut`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 10, maxHp: 62, block: 0, st: { node: 9 } };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 668, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'accounts for st.node passive 9 block in survival check so safe op_cut at 10 HP is not blocked');

  ab.player = { hp: 5, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'captain', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 669, id: 'op_ghost' }, { uid: 670, id: 'conflict' }];
  hint = autoApi.getBattleHint();
  assert.ok(hint.cardId === 'op_ghost' || hint.cardId === 'conflict', 'plays life-saving op_ghost or conflict instead of dying');
  ab.hand = [{ uid: 669, id: 'op_ghost' }, { uid: 671, id: 'conflict', lock: 0 }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_ghost', 'subtracts op_ghost catcher dodge from incoming dmg so it plays even with locked conflict (-1 HP) in hand');

  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 672, id: 'x_blame' }, { uid: 673, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_blame', 'hasPlayableSelfDmg recognizes ops self-dmg op_cut and plays x_blame BEFORE op_cut');

  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true;
  ab.player = { hp: 6, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'stale', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'post', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 674, id: 'lv_margin' }, { uid: 675, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal lv_margin (-3 HP) at 6 HP when unplayable fn_pnp panic-sell deals 4 HP at endTurn');
  ab.ch3 = false;
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  // 21) Real-time countdown & energy-regen battles (`b.rule.dash` — Breach / Retreat / Purge / Alameda Escape):
  //     imminent `e.cd` threat filtering, skip unneeded pure block (block halves every 8s beat), energy regen pacing for
  //     higher-cost bombs, energy-cap dump, `e.cd`-prioritized targeting, and 5-card leftmost eviction (`TV.feed()`)!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.rule = { dash: true, run: { hand: 5, every: 5.5 } };
  ab.player = { hp: 12, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, cd: 10.0, cd0: 11.0, key: 'baton', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1; ab.maxEnergy = 3;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'real-time dash skips unneeded pure block op_duck when enemy cd=10s is far away');

  ab.hand = [{ uid: 681, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'real-time dash allows safe op_cut at 12 HP when enemy cd=10s is not imminent');

  ab.enemies[0].cd = 1.5;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'real-time dash immediately blocks with op_duck once enemy cd drops to 1.5s');

  // Energy regen pacing: at 1E with cd=9s, hold 1E op_stab (7 dmg/E) to wait ~1.36s for 2E op_heavy (9 dmg/E),
  // while still firing higher-efficiency op_cut (12 dmg/E) or 0E op_throw immediately!
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, cd: 9.0, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 682, id: 'op_stab' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'real-time dash holds weak 1E op_stab at 1E to wait 1.36s for 2E op_heavy when not in danger');
  ab.hand = [{ uid: 684, id: 'op_cut' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'real-time dash still fires higher-efficiency 1E op_cut (12 dmg/E) ahead of 2E op_heavy');
  ab.hand = [{ uid: 685, id: 'op_throw' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_throw', 'real-time dash fires free 0E op_throw while saving energy for 2E op_heavy');

  // Energy cap dump: at capped 5/5 energy (`maxEnergy + 2`), dump excess energy on op_duck instead of wasting regen!
  ab.energy = 5;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'real-time dash dumps capped 5/5 energy on op_duck when attacks loom instead of overflowing');

  // Countdown-aware targeting: focus & kill the soonest-striking guard (cd=1.2s) ahead of the slower guard (cd=9.5s)!
  ab.energy = 1;
  ab.enemies = [
    { i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, cd: 9.5, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, cd: 1.2, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 684, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'real-time dash focuses soonest-attacking enemy (cd=1.2s) over slower enemy (cd=9.5s)');

  // 5-card leftmost eviction (`TV.feed()`): prioritize playing about-to-be-evicted leftmost fake news or high-value card!
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, cd: 9.0, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [
    { uid: 690, id: 'fn_key' },
    { uid: 691, id: 'op_stab' },
    { uid: 692, id: 'op_duck' },
    { uid: 693, id: 'op_duck' },
    { uid: 694, id: 'op_duck' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 690, 'real-time dash exhausts leftmost fake news fn_key at 5 cards before TV.feed() evicts it for HP loss');
  ab.hand = [
    { uid: 695, id: 'op_cut' },
    { uid: 691, id: 'op_stab' },
    { uid: 692, id: 'op_duck' },
    { uid: 693, id: 'op_duck' },
    { uid: 696, id: 'op_cut' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 695, 'real-time dash prioritizes playing leftmost op_cut (uid 695) at 5 cards before TV.feed() discards it');

  ab.rule = {};
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  // 22) Purge Boss downtime (`e.def.screen`, `alive() === []`), `op_focus`/`op_twin`/`op_tempo` edge guards,
  //     `lv_force` post-hit-1 half-HP double strike, and Ch3 `fc_archive`/`fc_debunk`/`st_multisig` synergies!
  Object.assign(autoCards, {
    lv_force: { id: 'lv_force', ch: 3, type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'lever', kw: [], n: { dmg: 10 }, up: { dmg: 14 } },
    fc_archive: { id: 'fc_archive', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { v: 4 }, up: { v: 6 } },
    fc_debunk: { id: 'fc_debunk', ch: 3, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'check', kw: [], n: { v: 7 }, up: { v: 10 } },
    st_multisig: { id: 'st_multisig', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'stake', kw: [], n: { v: 8 }, up: { v: 11 } },
    op_focus: { id: 'op_focus', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'shade', kw: ['exhaust'], n: { hp: 4 }, up: { cost: 0 } },
  });

  // 22a) Purge Boss downtime (`purge` has `def.screen: true`, so `alive()` is empty between turret drops!):
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.rule = { dash: true, run: { hand: 5, mend: 6 } };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'purge', hp: 420, maxHp: 420, block: 0, alive: true, st: {}, key: 'off', move: {}, def: { screen: true, boss: true } }];
  ab.energy = 2; ab.maxEnergy = 3;
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 701, id: 'op_four' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_four', 'Purge Boss downtime (alive=[]) casts op_four instead of freezing');
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 702, id: 'op_twin' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_twin', 'Purge Boss downtime pre-loads persistent macro via op_twin');
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 703, id: 'op_focus' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'Purge Boss downtime skips enemy-target op_stab and beat-expiring op_focus when no target is on screen');
  ab.energy = 5;
  ab.hand = [{ uid: 704, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'Purge Boss downtime dumps capped 5/5 energy on op_duck to pre-shield next turret');
  ab.flags = { hits: 2 };
  ab.hand = [{ uid: 705, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'skips unupgraded exhaust op_tempo at capped 5/5 real-time energy');

  // 22b) Trivial last-wave enemy (`hp = 10`, `!hasMoreWaves`): skips burning exhaust `op_focus` / `op_twin`!
  ab.rule = {};
  ab.flags = {};
  ab.enemies = [{ i: 0, id: 'guard', hp: 10, maxHp: 28, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 706, id: 'op_focus' }, { uid: 707, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'skips burning 4-HP exhaust op_focus when 10-HP last enemy dies directly to op_cut');

  // 22c) `lv_force` post-hit-1 half-HP double strike: `18/30 HP` (60%) drops to `8/30` (<=50%) after hit 1 -> hit 2 kills!
  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true;
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'bear', hp: 18, maxHp: 30, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 708, id: 'lv_force' }, { uid: 709, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_force', 'lv_force spots post-hit-1 half-HP double strike lethal on 18/30 HP enemy');
  assert.equal(hint.reason, 'KILL ALL', 'labels lv_force post-hit-1 double-strike kill as KILL ALL');
  ab.enemies = [
    { i: 0, id: 'bear', hp: 35, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'bear', hp: 22, maxHp: 36, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 708, id: 'lv_force' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'lv_force targets 22/36 HP enemy that hit 1 pushes under 50% HP for bonus 2nd hit');

  // 22d) Ch3 `fc_archive` / `fc_debunk` play BEFORE `fc_chain`, `st.joint` debunk AoE spots KILL ALL, and `st_multisig` plays BEFORE card #3!
  ab.enemies = [{ i: 0, id: 'bear', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 710, id: 'fc_chain' }, { uid: 711, id: 'fc_archive' }, { uid: 712, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_archive', 'plays fc_archive BEFORE fc_chain to gain +4 block on debunk');
  ab.player = { hp: 50, maxHp: 75, block: 0, st: { joint: 7 } };
  ab.enemies = [{ i: 0, id: 'bear', hp: 14, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 710, id: 'fc_chain' }, { uid: 712, id: 'fn_key' }, { uid: 713, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'plays fc_chain to trigger 2x7=14 AoE joint debunk damage');
  assert.equal(hint.reason, 'KILL ALL', 'spots KILL ALL via st.joint debunk AoE damage');
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'bear', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 14, times: 1 }, def: {} }];
  ab.playedThisTurn = 1;
  ab.energy = 2;
  ab.hand = [{ uid: 714, id: 'println' }, { uid: 715, id: 'st_multisig' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_multisig', 'plays st_multisig BEFORE card #3 when needing block to trigger +8 shield immediately');
  ab.playedThisTurn = 0;
  ab.ch3 = false;
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  console.log('  [PASS] all 454 smart Auto Battle + Play Advisor assertions passed!');
}

// 6. AGI (Card/Relic Pick, Upgrade, Remove & Copy Advisor) Verification
console.log('\n=== 6. AGI (Pick, Upgrade, Remove & Copy Recommendations) ===');
{
  const advCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 5 }, up: { block: 8 } },
    debt: { id: 'debt', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    riir: { id: 'riir', type: 'skill', target: 'enemy', cost: 1, rarity: 'common', school: 'riir', kw: [], n: { riir: 6 }, up: { riir: 9 } },
    flyer: { id: 'flyer', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'riir', kw: [], n: { riir: 4 }, up: { riir: 6 } },
    martyr: { id: 'martyr', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'riir', kw: [], n: { v: 2 }, up: { v: 3 } },
    pain: { id: 'pain', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 }, up: { v: 2 } },
    bench: { id: 'bench', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: ['sure'], n: { mul: 2 }, up: { mul: 3 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 }, up: { draw: 4 } },
    k_zero_cost: { id: 'k_zero_cost', pic: 'zero_cost', ch: 2, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 }, up: { draw: 4 } },
    static_life: { id: 'static_life', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: {}, up: { cost: 0 } },
    fork_alt: { id: 'fork_alt', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 8 }, up: { dmg: 12 } },
    dk_baidu: { id: 'dk_baidu', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    dk_water: { id: 'dk_water', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 6 }, up: { block: 9 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 }, up: { weak: 2 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'all', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 5, vuln: 3 }, up: { light: 3 } },
    dk_highbeam: { id: 'dk_highbeam', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 4, dmg: 14 }, up: { dmg: 20 } },
    dk_generator: { id: 'dk_generator', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
    dk_medkit: { id: 'dk_medkit', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: ['exhaust'], n: { heal: 15 }, up: { heal: 20 } },
    dk_ups: { id: 'dk_ups', type: 'power', target: 'self', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { v: 3 }, up: { cost: 1 } },
    dk_kr: { id: 'dk_kr', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { dmg: 30, wear: 2 }, up: { dmg: 38 } },
    dk_unplug: { id: 'dk_unplug', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    ds_charge: { id: 'ds_charge', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 70 }, up: { dmg: 95 } },
    ds_slam: { id: 'ds_slam', type: 'attack', target: 'all', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 32 }, up: { dmg: 44 } },
    ds_combo: { id: 'ds_combo', type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { dmg: 8, times: 5 }, up: { times: 6 } },
    ds_open: { id: 'ds_open', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 3 }, up: { n: 4 } },
    ds_distill: { id: 'ds_distill', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 2 }, up: { n: 3 } },
    ds_punch: { id: 'ds_punch', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 26 }, up: { dmg: 34 } },
    ds_price: { id: 'ds_price', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: {}, up: {} },
    x_wall: { id: 'x_wall', type: 'skill', target: 'self', cost: 2, rarity: 'rare', school: 'ai', kw: [], n: { block: 28 }, up: { block: 36 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    x_mock: { id: 'x_mock', type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { weak: 2 }, up: { weak: 3 } },
    x_token: { id: 'x_token', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { en: 2 }, up: { en: 3 } },
    x_burst: { id: 'x_burst', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'ai', kw: [], n: { dmg: 32 }, up: { dmg: 42 } },
    x_paste: { id: 'x_paste', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', mech: true, kw: [], n: {}, up: { cost: 0 } },
    x_jab: { id: 'x_jab', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { dmg: 16 }, up: { dmg: 21 } },
    inj_ignore: { id: 'inj_ignore', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: ['exhaust'], n: { confuse: 1 }, up: { confuse: 2 } },
    ub: { id: 'ub', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], n: { hp: 2, lo: 6, hi: 28 }, up: { lo: 12, hi: 40 } },
    tab_vibe: { id: 'tab_vibe', type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'tab', kw: ['exhaust'], n: { dmg: 20, bugs: 2 }, up: { dmg: 26 } },
    clone: { id: 'clone', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], pick: true, n: {}, up: { cost: 0 } },
    fork_fork: { id: 'fork_fork', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'fork', kw: [], pick: true, n: { copies: 1 }, up: { copies: 2 } },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 }, up: { cost: 0 } },
    drop: { id: 'drop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { dmg: 5, per: 4 }, up: { per: 6 } },
    coffee: { id: 'coffee', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: ['move'], n: { en: 1, draw: 1 }, up: { en: 2, draw: 1 } },
    fc_chain: { id: 'fc_chain', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'check', kw: [], n: { block: 6, debunk: 1 }, up: { block: 9 } },
    fc_paper: { id: 'fc_paper', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'check', kw: [], n: { block: 5 }, up: { block: 9 } },
    fc_proof: { id: 'fc_proof', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'check', kw: [], n: { dmg: 14, per: 5 }, up: { dmg: 18, per: 7 } },
    lv_stop: { id: 'lv_stop', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 4 }, up: { block: 7 } },
    lv_margin: { id: 'lv_margin', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'lever', kw: [], n: { hp: 5, en: 2 }, up: { hp: 3 } },
    st_hodl: { id: 'st_hodl', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'stake', kw: ['stay'], n: { dmg: 8, grow: 4 }, up: { grow: 6 } },
    st_airdrop: { id: 'st_airdrop', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'stake', kw: ['exhaust'], n: { cards: 2 }, up: { cards: 3 } },
    lq_add: { id: 'lq_add', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'pool', kw: [], n: { block: 6, liq: 2 }, up: { liq: 3 } },
    lq_51: { id: 'lq_51', type: 'power', target: 'self', cost: 2, rarity: 'epic', school: 'pool', kw: [], n: { liq: 3 }, up: { cost: 1 } },
    lq_run: { id: 'lq_run', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'pool', kw: [], n: { dmg: 5 }, up: { dmg: 8 } },
    st_node: { id: 'st_node', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'stake', kw: [], n: { v: 6 }, up: { v: 9 } },
    st_multisig: { id: 'st_multisig', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'stake', kw: [], n: { v: 8 }, up: { v: 11 } },
    fc_archive: { id: 'fc_archive', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { v: 4 }, up: { v: 6 } },
    bankrupt: { id: 'bankrupt', type: 'skill', target: 'self', cost: 0, rarity: 'token', tonic: true, school: 'neutral', kw: [], n: {} },
  };
  const advRelics = {
    ssd: { rarity: 'rare' },
    bodhi: { rarity: 'common' },
    cooler: { rarity: 'rare' },
    bucket: { rarity: 'uncommon' },
    star: { rarity: 'secret' },
    bonus: { rarity: 'common' },
    gitignore: { rarity: 'common' },
    manifesto: { rarity: 'uncommon' },
    badge: { rarity: 'common' },
    weekly: { rarity: 'common' },
    gpl: { rarity: 'ch2' },
    thermal: { rarity: 'endless' },
    oracle: { rarity: 'rare' },
    jvm: { rarity: 'rare' },
    ledger: { rarity: 'rare' },
    whitepaper: { rarity: 'epic' },
    explorer: { rarity: 'rare' },
    crawler: { rarity: 'uncommon' },
    adblock: { rarity: 'rare' },
    foil: { rarity: 'uncommon' },
    stamp: { rarity: 'uncommon' },
    seed: { rarity: 'rare' },
    pizza: { rarity: 'common' },
  };
  const advState = {
    run: { hp: 70, maxHp: 75, gold: 90, ch: 1, relics: [], deck: [], beaten: [] },
    world: { s: { foes: [] } },
  };
  let advApi = null;
  const advH = {
    _noAutoLoop: true,
    cfg: { godMode: false, noJunk: false, infLight: false, agi: true },
    _bind(api) { advApi = api; },
  };
  attachCrabHookBridge(advH, { CARDS: advCards, RELICS: advRelics, STATE: advState, SPEEDS: [1, 1.8] }, {
    doc: { querySelectorAll: () => [] },
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    loc: { reload: () => {} },
  });

  // 6a. RIIR deck synergy: recommends `martyr` when deck has RIIR cards, rejects `martyr` when deck has 0 RIIR!
  advState.run.deck = [{ id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }];
  let r = advApi.evaluatePicks('card', [{ id: 'martyr' }, { id: 'zero_cost' }]);
  assert.equal(r.best.id, 'zero_cost', 'avoids dead martyr when deck has 0 RIIR cards');
  assert.ok(r.results[0].score < 45, 'penalizes dead martyr heavily');

  advState.run.deck = [{ id: 'riir' }, { id: 'riir' }, { id: 'flyer' }, { id: 'flyer' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'martyr' }, { id: 'println' }]);
  assert.equal(r.best.id, 'martyr', 'recommends martyr strongly in RIIR deck');

  // 6b. Duplicate non-stacking power (`static_life`) penalized heavily
  advState.run.deck = [{ id: 'static_life' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'static_life' }, { id: 'zero_cost' }]);
  assert.equal(r.best.id, 'zero_cost', 'penalizes duplicate non-stacking static_life');
  assert.ok(r.results[0].score < 35, 'duplicate static_life drops below 35');

  // 6c. Skip recommendation when a thick deck is offered only basic filler cards
  advState.run.deck = Array.from({ length: 16 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' }));
  r = advApi.evaluatePicks('card', [{ id: 'println' }, { id: 'borrowck' }, { id: 'dk_baidu' }]);
  assert.equal(r.recommendSkip, true, 'recommends SKIP when thick deck gets only weak basic fillers');

  // 6d. Dark Mode + Zombies + Low Battery / Low HP + Painter map counters
  advState.run = {
    hp: 30, maxHp: 75, gold: 0, ch: 2, dark: { light: 25 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_baidu' }, { id: 'dk_water' }, { id: 'dk_water' }],
  };
  advState.world.s.foes = [
    { id: 'zb_wrapper', ids: ['zb_wrapper', 'zb_gradient'], dead: false },
    { id: 'painter', ids: ['painter'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('card', [{ id: 'dk_torch' }, { id: 'dk_highbeam' }, { id: 'dk_baidu' }]);
  assert.equal(r.best.id, 'dk_torch', 'recommends dk_torch (anti-revive vuln) over unprimed dk_highbeam & filler in Dark Mode');
  assert.ok(r.results[1].score < r.results[0].score, 'penalizes dk_highbeam when deck has 0 vuln cards');

  r = advApi.evaluatePicks('card', [{ id: 'dk_generator' }, { id: 'dk_baidu' }]);
  assert.equal(r.best.id, 'dk_generator', 'recommends dk_generator when Dark Mode flashlight battery is low (25%)');

  advH.cfg.infLight = true;
  r = advApi.evaluatePicks('card', [{ id: 'dk_generator' }, { id: 'dk_medkit' }]);
  assert.equal(r.best.id, 'dk_medkit', 'recommends dk_medkit (low HP + bite cleaner) over dk_generator when Infinite Flashlight is ON');
  advH.cfg.infLight = false;

  // 6e. Open-Weights NG+: `ds_distill` boosted when deck already owns 2-cost `ds` bombs!
  //     Also verify Legendary `ds_open` beats Rare AoE `ds_slam` on multi-enemy maps (bounded attack map counters + no bogus `Feeds Gradient`)!
  advState.run = {
    hp: 150, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: ['ds_harness'], beaten: [],
    deck: [{ id: 'ds_charge' }, { id: 'ds_slam' }, { id: 'ds_punch' }, { id: 'ds_punch' }],
  };
  advState.world.s.foes = [
    { id: 'zb_clone', ids: ['zb_clone', 'zb_gradient', 'zb_wrapper', 'zb_loop'], dead: false },
    { id: 'painter', ids: ['painter'], ai: 'boss', dead: false },
    { id: 'madindie', ids: ['madindie'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('card', [{ id: 'ds_distill' }, { id: 'ds_punch' }]);
  assert.equal(r.best.id, 'ds_distill', 'recommends ds_distill strongly when deck has 2-cost ds bombs to copy');

  r = advApi.evaluatePicks('card', [{ id: 'ds_open' }, { id: 'ds_slam' }, { id: 'ds_combo' }]);
  assert.equal(r.best.id, 'ds_open', 'ranks Legendary ds_open (3 Free Cards) ahead of Rare ds_slam on multi-enemy NG+ map');
  assert.ok(!r.results[0].reasons.includes('Feeds Gradient'), 'does NOT slap bogus Feeds Gradient penalty onto Legendary ds_open');
  assert.ok(r.results[1].score < 92, 'caps generic attack map-counter stacking on ds_slam when deck already owns AoE & big hits');

  // Attack-heavy deck on multi-enemy map prefers Draw/Block engine over yet another pure damage beatstick!
  advState.run = {
    hp: 40, maxHp: 75, gold: 50, ch: 2, relics: [], beaten: [],
    deck: [
      { id: 'x_burst' }, { id: 'x_burst' }, { id: 'x_jab' }, { id: 'x_jab' },
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  r = advApi.evaluatePicks('card', [{ id: 'x_burst' }, { id: 'zero_cost' }, { id: 'x_wall' }]);
  assert.notEqual(r.best.id, 'x_burst', 'attack-heavy low-HP deck prefers zero_cost draw engine or x_wall block over 9th pure attack');
  assert.ok(r.results[0].reasons.includes('Enough Damage'), 'flags pure damage saturation as Enough Damage on attack-heavy deck');

  // Ch2 `k_*` clones inherit base `CARD_POWER_DELTA` (`k_zero_cost` === `zero_cost`), and `dk_strobe` light-only upgrade is penalized under `infLight`!
  const zBase = advApi.evaluatePicks('card', [{ id: 'zero_cost' }]).results[0].score;
  const zCh2 = advApi.evaluatePicks('card', [{ id: 'k_zero_cost' }]).results[0].score;
  assert.equal(zCh2, zBase, 'Ch2 clone k_zero_cost inherits zero_cost intrinsic power delta');

  advH.cfg.infLight = true;
  advState.run = { hp: 55, maxHp: 75, gold: 0, ch: 2, dark: { light: 100 }, relics: [], beaten: [], deck: [{ id: 'dk_strobe' }, { id: 'dk_torch' }] };
  r = advApi.evaluatePicks('upgrade', [{ id: 'dk_strobe' }, { id: 'dk_torch' }]);
  assert.equal(r.best.id, 'dk_torch', 'penalizes light-only dk_strobe upgrade when Infinite Flashlight is ON');
  assert.ok(r.results[0].reasons.includes('No Light Need'), 'labels light-only upgrade under infLight as No Light Need');
  advH.cfg.infLight = false;

  // 6f. Map-aware Relic Picks & Shop Affordability
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }],
  };
  advState.world.s.foes = [
    { id: 'react', ids: ['react'], ai: 'boss', dead: false },
    { id: 'cplusplus', ids: ['cplusplus'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('relic', ['cooler', 'bucket', 'star']);
  assert.equal(r.best.id, 'cooler', 'recommends cooler against multi-hit bosses (react/cplusplus) over bucket & star');
  assert.ok(r.results[2].score <= 10, 'scores flavor-only star relic near bottom');

  // Shop mode ranks affordable buys ahead of unaffordable items
  r = advApi.evaluatePicks('relic', [{ id: 'ssd', price: 150 }, { id: 'cooler', price: 75 }], { shop: true });
  assert.equal(r.results[0].affordable, false, 'marks 150G ssd unaffordable at 80G');
  assert.equal(r.best.id, 'cooler', 'ranks affordable 75G cooler as BUY #1 over unaffordable 150G ssd');

  // Dark Mode bonus gold relic penalized heavily (0 gold mode) vs badge (Turn-1 anti-revive!)
  advState.run = {
    hp: 60, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_baidu' }, { id: 'dk_water' }],
  };
  advState.world.s.foes = [{ id: 'zb_wrapper', ids: ['zb_wrapper'], dead: false }];
  r = advApi.evaluatePicks('relic', ['bonus', 'badge']);
  assert.equal(r.best.id, 'badge', 'recommends badge (T1 anti-revive) and heavily penalizes bonus gold relic in Dark Mode');
  assert.ok(r.results[0].score < 30, 'bonus gold relic penalized in 0-gold Dark Mode');

  // 6g. Hard Mode AI bug penalties (`halt` + `blood` heavily downgrade an otherwise strong card!)
  advState.run = { hp: 50, maxHp: 75, gold: 100, ch: 1, hard: { left: 10 }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  advState.world.s.foes = [];
  r = advApi.evaluatePicks('card', [{ id: 'zero_cost', bugs: ['halt', 'blood'] }, { id: 'zero_cost' }]);
  assert.equal(r.results[1].rank, 1, 'prefers clean zero_cost over halt+blood bugged zero_cost');
  assert.ok(r.results[1].score - r.results[0].score >= 25, 'applies strong penalty for halt+blood Hard Mode bugs');

  // 6h. Mixed Shop ranks Cards and Relics independently so BOTH top card and top relic get rank #1!
  advState.run = { hp: 60, maxHp: 75, gold: 200, ch: 1, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  r = advApi.evaluatePicks(
    'mixed',
    [
      { kind: 'card', id: 'println', price: 45 },
      { kind: 'card', id: 'zero_cost', price: 75 },
      { kind: 'relic', id: 'star', price: 80 },
      { kind: 'relic', id: 'ssd', price: 140 },
    ],
    { shop: true }
  );
  assert.equal(r.results[1].rank, 1, 'mixed shop crowns top card (zero_cost) as BUY #1');
  assert.equal(r.results[3].rank, 1, 'mixed shop independently crowns top relic (ssd) as BUY #1');

  // 6i. NG+ Slay full-heal mode penalizes pure heal cards (`dk_medkit`) AND defensive relics (`bodhi`) vs `ssd`!
  advState.run = { hp: 100, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: ['ds_harness'], beaten: [], deck: [{ id: 'ds_punch' }] };
  r = advApi.evaluatePicks('card', [{ id: 'dk_medkit' }, { id: 'ds_charge' }]);
  assert.equal(r.best.id, 'ds_charge', 'penalizes pure heal dk_medkit in NG+ full-heal slay mode');
  r = advApi.evaluatePicks('relic', ['bodhi', 'ssd']);
  assert.equal(r.best.id, 'ssd', 'ranks ssd draw relic ahead of passive block bodhi in NG+ full-heal slay mode');

  // 6j. Card Upgrade (`upgrade`) recommendations: prioritizes -1 Cost (`dk_ups`), 2x->3x `bench` in RIIR deck, and avoids `wear: 1`!
  advState.run = {
    hp: 55, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_ups' }, { id: 'dk_kr', wear: 1 }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'dk_baidu' }, { id: 'dk_ups' }, { id: 'dk_kr', wear: 1 }]);
  assert.equal(r.best.id, 'dk_ups', 'recommends upgrading dk_ups (-1 Cost) over basic dk_baidu and 1-wear dk_kr');
  assert.ok(r.results[2].score < r.results[1].score, 'penalizes upgrading 1-wear dk_kr that is about to break');

  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'riir' }, { id: 'riir' }, { id: 'flyer' }, { id: 'bench' }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'println' }, { id: 'bench' }]);
  assert.equal(r.best.id, 'bench', 'recommends upgrading bench (2x->3x RIIR) in RIIR deck over println');

  // 6k. Card Remove (`remove`) recommendations: shreds permanent `debt` #1, `halt`-bugged cards, dead `martyr`, and basic starters over core staples!
  advState.run = {
    hp: 60, maxHp: 75, gold: 80, ch: 2, relics: [], beaten: [],
    deck: [{ id: 'zero_cost' }, { id: 'println' }, { id: 'debt' }, { id: 'martyr' }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'debt', 'recommends deleting permanent debt curse as DEL #1');
  assert.ok(r.results[0].score < r.results[1].score, 'keeps core zero_cost over basic starter println');
  assert.ok(r.results[3].score > r.results[0].score, 'recommends removing dead martyr (0 RIIR) over core zero_cost');
  assert.ok(r.results[3].score >= 65 && r.results[3].reasons.includes('Dead Card'), 'flags dead martyr (0 RIIR) as Dead Card instead of self-counting into profile.riir');

  advState.run.deck = [{ id: 'zero_cost' }, { id: 'pain' }];
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'pain', 'flags dead pain (0 self-dmg) for removal instead of self-counting into profile.unsafe');
  assert.ok(r.results[1].reasons.includes('Dead Card'), 'labels dead pain as Dead Card');

  advState.run = {
    hp: 55, maxHp: 75, gold: 80, ch: 1, hard: { left: 10 }, relics: [], beaten: [],
    deck: [{ id: 'zero_cost' }, { id: 'println', bugs: ['halt'] }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'println', 'recommends removing halt-bugged card over clean zero_cost');

  // 6l. Card Copy (`copy`) recommendations: avoids non-stacking `static_life`, prefers upgraded core staple!
  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'static_life' }, { id: 'zero_cost', up: true }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('copy', advState.run.deck);
  assert.equal(r.best.id, 'zero_cost', 'recommends copying upgraded zero_cost and avoids non-stackable static_life');
  assert.ok(r.results[0].score < 35, 'penalizes copying non-stackable static_life');

  // 6m. Self-duplicate fix: a SINGLE `static_life` in deck is protected from Remove and rewarded for Upgrade (-1 Cost), while a 2nd duplicate IS flagged for Remove!
  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'static_life' }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'println', 'keeps sole static_life and recommends deleting basic starter println');
  assert.ok(r.results[0].score < 30, 'sole static_life gets low removal score instead of false self-duplicate');

  r = advApi.evaluatePicks('upgrade', advState.run.deck);
  assert.equal(r.best.id, 'static_life', 'recommends upgrading sole static_life (-1 Cost) without self-duplicate penalty');
  assert.ok(r.results[0].score >= 70, 'sole static_life upgrade scores >= 70');

  advState.run.deck = [{ id: 'static_life' }, { id: 'static_life' }, { id: 'zero_cost' }];
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'static_life', 'still recommends deleting redundant 2nd copy of static_life');

  // 6n. Empty `up: {}` (`ds_price`) scores No Effect (5); `x_blame`, `inj_ignore` (confuse), `ub` (lo/hi) upgrade accurately; `x_mock` counts as vuln source!
  advState.run = {
    hp: 100, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: [], beaten: [],
    deck: [{ id: 'ds_price' }, { id: 'ds_punch' }, { id: 'x_blame' }, { id: 'inj_ignore' }, { id: 'ub' }],
  };
  r = advApi.evaluatePicks('upgrade', advState.run.deck);
  assert.equal(r.results[0].score, 5, 'flags empty up:{} ds_price as No Effect (score 5)');
  assert.equal(r.results[0].tag, 'No Effect', 'labels ds_price upgrade as No Effect');
  assert.ok(!r.results[2].tag.includes('No RIIR'), 'x_blame upgrade is not misclassified as No RIIR');
  assert.ok(r.results[3].tag.includes('Confuse'), 'inj_ignore upgrade recognizes +1 Confuse');
  assert.ok(r.results[4].tag.includes('Dmg'), 'ub upgrade recognizes lo/hi average damage gain');

  advState.run = {
    hp: 60, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'x_mock' }, { id: 'x_mock' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'dk_highbeam' }]);
  assert.ok(!r.results[0].tag.includes('No Vuln'), 'counts x_mock as AoE vuln source for dk_highbeam');

  advState.run = { hp: 60, maxHp: 75, gold: 50, ch: 2, relics: [], beaten: [], deck: [{ id: 'println' }] };
  const vibeNoGuard = advApi.evaluatePicks('card', [{ id: 'tab_vibe' }]).results[0].score;
  advState.run.relics = ['gitignore'];
  const vibeWithGuard = advApi.evaluatePicks('card', [{ id: 'tab_vibe' }]).results[0].score;
  assert.ok(vibeWithGuard > vibeNoGuard + 10, 'tab_vibe scores significantly higher when gitignore blocks its 2 halluc junk cards');

  // 6o. Hard Mode AI Forge: prompt scoring (degraded model boosts safer `mech` cards) & Stage 2 Take / Redo / Drop decisions!
  advState.run = { hp: 55, maxHp: 75, gold: 80, ch: 1, hard: { left: 10 }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  advState.world.s.foes = [];
  const forgePrompts = advApi.evaluatePicks('card', [{ id: 'x_jab' }, { id: 'x_paste' }, { id: 'x_token' }], { forge: true, degraded: true });
  assert.equal(forgePrompts.best.id, 'x_token', 'Forge Stage 1 ranks x_token (0E +2E) ahead of x_jab');
  assert.ok(forgePrompts.results[1].reasons.includes('Safer Bugs'), 'Forge Stage 1 gives mech card x_paste Safer Bugs bonus on degraded GPT-4o model');

  const forgeGood = advApi.evaluateForge('x_token', ['patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeGood.action, 'take', 'Forge Stage 2 recommends TAKE for strong x_token with minor bug');

  const forgeBadRedo = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeBadRedo.action, 'redo', 'Forge Stage 2 recommends REDO on 1st attempt when strong x_token rolls halt+rm bugs on non-degraded model');

  const forgeBadDropDegraded = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: true });
  assert.equal(forgeBadDropDegraded.action, 'drop', 'Forge Stage 2 recommends DROP instead of wasting gold on REDO when model is already degraded');

  const forgeBadDropNoGold = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: false, attempts: 1, degraded: false });
  assert.equal(forgeBadDropNoGold.action, 'drop', 'Forge Stage 2 recommends DROP when cursed with halt+rm and cannot afford Redo');

  // Pro bill protection: when `left <= 15` and `gold - 10 < nextBill`, refuses REDO so player doesn't lose Pro plan!
  advState.run = { hp: 55, maxHp: 75, gold: 40, ch: 1, hard: { left: 10, no: 1, heat: 0, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const forgeBillTight = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeBillTight.action, 'drop', 'Forge Stage 2 refuses REDO when spending 10G would miss upcoming Pro bill');
  assert.equal(forgeBillTight.sub, 'SAVE FOR BILL', 'labels bill-protected decision as SAVE FOR BILL');

  // 52..61 score band + hidden soft-degradation (`1.5 <= heat < 2.5`, no DOM `.limit` yet!):
  // Cool GPT-5 (`heat: 0.5`) recommends REDO on a high-ceiling card hit by heavy non-halt bugs (e.g. forget+patch2 on x_burst);
  // Warm GPT-5 (`heat: 2.0`) takes `OK PICK` instead of burning 10G + pushing heat into full degradation!
  advState.run = { hp: 55, maxHp: 75, gold: 90, ch: 1, hard: { left: 40, no: 1, heat: 0.5, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const forgeMidCool = advApi.evaluateForge('x_burst', ['forget', 'patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeMidCool.action, 'redo', 'Forge Stage 2 recommends REDO in 52..61 band when heat is cool (<1.5) and heavy bugs ruined top card');

  advState.run.hard.heat = 2.0;
  const forgeMidWarm = advApi.evaluateForge('x_burst', ['forget', 'patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeMidWarm.action, 'take', 'Forge Stage 2 avoids risky REDO on moderate bugs during hidden soft degradation (1.5<=heat<2.5)');

  // Double heavy bugs (`forget`+`slow`, -28 pts) on S-tier `x_token` recommends REDO when cool, but TAKE (SAVE FOR BILL) when Pro bill is tight!
  advState.run.hard.heat = 0.5;
  const forgeDoubleHeavy = advApi.evaluateForge('x_token', ['forget', 'slow'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeDoubleHeavy.action, 'redo', 'Forge Stage 2 recommends REDO when S-tier x_token gets hit by -28pt double heavy bugs at cool heat');
  advState.run.gold = 40;
  advState.run.hard.left = 10;
  const forgeDoubleHeavyBill = advApi.evaluateForge('x_token', ['forget', 'slow'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeDoubleHeavyBill.action, 'take', 'Forge Stage 2 keeps playable x_token instead of risking Pro bill default');
  assert.equal(forgeDoubleHeavyBill.sub, 'SAVE FOR BILL', 'labels bill-protected take as SAVE FOR BILL');
  advState.run.gold = 90;
  advState.run.hard.left = 40;

  // `mech` card (`x_paste`) always rolls 1 mild bug even on degraded GPT-4o (`heat: 2.6`) -> still recommends SAFE REDO on heavy level-1 bug (`forget`)!
  advState.run.hard.heat = 2.6;
  const forgeMechRedo = advApi.evaluateForge('x_paste', ['forget'], { canRedo: true, attempts: 1, degraded: true });
  assert.equal(forgeMechRedo.action, 'redo', 'Forge Stage 2 still recommends SAFE REDO for mech card x_paste with forget bug on degraded tier 2');
  assert.equal(forgeMechRedo.sub, 'SAFE REDO', 'labels mech-card safe redo as SAFE REDO');

  // 6p. Endless Loop Route Advisor: prioritizes Low HP Heal at 30% HP, and Free 2 Chests (`leak` + `bucket`) + Free Relic at full HP!
  advState.run = { hp: 22, maxHp: 75, gold: 50, ch: 1, loop: { depth: 2 }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  let routeRes = advApi.evaluatePicks('route', [
    { rule: 'friday', perk: 'gold' },
    { rule: 'warm', perk: 'heal' },
  ]);
  assert.equal(routeRes.best.id, 'warm:heal', 'recommends warm+heal Endless route when HP is low (22/75)');

  advState.run = { hp: 72, maxHp: 75, gold: 50, ch: 1, loop: { depth: 3 }, relics: ['bucket'], beaten: [], deck: [{ id: 'println' }] };
  routeRes = advApi.evaluatePicks('route', [
    { rule: 'leak', perk: 'relic' },
    { rule: 'gray', perk: 'heal' },
  ]);
  assert.equal(routeRes.best.id, 'leak:relic', 'recommends leak+relic route when bucket relic negates leakmem for 2 free chests');

  // 6q. Hard Mode Bug `boost` credit (`blood` 1.35x on `x_burst` adds Boost x1.35; `godMode` beats clean; `x_token` 0 dmg/blk gets NO fake boost)
  advState.run = { hp: 60, maxHp: 75, gold: 80, ch: 1, hard: { left: 40, no: 1, heat: 0 }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const burstClean = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: [] }]).results[0];
  const burstBlood = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: ['blood'] }]).results[0];
  assert.ok(burstBlood.reasons.includes('Boost x1.35'), 'credits 1.35x dmg boost on blood-bugged x_burst');
  advH.cfg.godMode = true;
  const burstBloodGod = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: ['blood'] }]).results[0];
  assert.ok(burstBloodGod.score > burstClean.score, 'on godMode, blood-bugged x_burst scores higher than clean x_burst due to free 1.35x boost');
  advH.cfg.godMode = false;
  const tokHalt = advApi.evaluatePicks('card', [{ id: 'x_token', bugs: ['halt'] }]).results[0];
  assert.ok(!tokHalt.reasons.some(r => r.startsWith('Boost ')), 'does not give fake dmg/blk boost credit to 0-dmg utility card x_token');

  // 6r. Gameplay Choices Modal Advisor (Opening Boon, Campfire, Hard Mode ATM, Mystery Events)
  advState.run = { hp: 65, maxHp: 75, gold: 40, ch: 1, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'x_burst' }] };
  let chRes = advApi.evaluatePicks('choice', [{ id: 'boon_book' }, { id: 'boon_pack' }, { id: 'boon_bless' }]);
  assert.equal(chRes.best.id, 'boon_pack', 'Opening Boon prefers Epic+ Card Pack over starter upgrade');

  advState.run.hp = 24;
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_max' }]);
  assert.equal(chRes.best.id, 'camp_heal', 'Campfire recommends Heal at low HP (24/75)');
  advState.run.hp = 72;
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_max' }]);
  assert.equal(chRes.best.id, 'camp_up', 'Campfire recommends Upgrade Core at full HP');
  advState.run.deck = [{ id: 'debt' }, { id: 'debt' }, { id: 'println' }];
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_purge' }]);
  assert.equal(chRes.best.id, 'camp_purge', 'Ch2 Campfire prioritizes Purge Debt when deck has hidden debt bugs');

  // Hard Mode ATM: recommends early 20% discount when close to due (`left: 12`), but recommends Leave when far (`left: 44`)!
  advState.run = { hp: 60, maxHp: 75, gold: 80, ch: 1, hard: { left: 12, no: 1, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_early', price: 28 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_early', 'ATM recommends 20% off early renewal when bill is near (left=12)');
  advState.run.hard.left = 44;
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_early', price: 28 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_leave', 'ATM recommends leaving instead of wasting remaining steps (left=44)');
  advState.run.hard.free = true;
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_pay', price: 35 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_pay', 'ATM prioritizes restoring Pro plan when defaulted to Free Plan');

  // Mystery Events: `sudo` Relic beats nop; `crash` heals at low HP; `fund` protects Hard Mode Pro bill!
  advState.run = { hp: 20, maxHp: 75, gold: 65, ch: 1, hard: { left: 10, no: 1, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_sudo_yes' }, { id: 'ev_nop' }]);
  assert.equal(chRes.best.id, 'ev_sudo_yes', 'sudo event recommends -7 MaxHP for a Relic');
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_crash_yes' }, { id: 'ev_crash_heal' }]);
  assert.equal(chRes.best.id, 'ev_crash_heal', 'crash event recommends +8 Heal over losing half HP at 20/75 HP');
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_fund_buy', price: 60 }, { id: 'ev_fund_gold' }]);
  assert.equal(chRes.best.id, 'ev_fund_gold', 'fund event takes +25 Gold instead of spending 60G and missing upcoming Pro bill');

  // 6s. Shop Services (`git rm` remove & `Code Review` upgrade) + Stacked Modal Isolation (`scanActiveChoices` scopes to topmost visible `.modal`)!
  advState.run = {
    hp: 65, maxHp: 75, gold: 120, ch: 1, relics: [], beaten: [],
    deck: [
      { id: 'debt' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'static_life' },
    ],
  };
  const shopMixed = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'println', kind: 'card', price: 45 },
      { id: 'star', kind: 'relic', price: 80 },
      { id: 'shop_upgrade', kind: 'service', price: 55 },
      { id: 'shop_remove', kind: 'service', price: 50 },
    ],
    { shop: true }
  );
  const rmEntry = shopMixed.results.find(x => x.id === 'shop_remove');
  const upEntry = shopMixed.results.find(x => x.id === 'shop_upgrade');
  assert.equal(rmEntry.rank, 1, 'Shop counter ranks 50G git rm #1 over weak star relic when deck has debt junk');
  assert.equal(rmEntry.tag, 'Shred Junk', 'labels junk-shredding git rm service as Shred Junk');
  assert.ok(upEntry.score >= 70, 'Shop counter scores 55G Code Review high when unupgraded -1 Cost static_life is in deck');
  assert.equal(upEntry.tag, 'Up: -1 Cost', 'labels Shop Code Review with best upgrade reason (Up: -1 Cost)');

  // Tight Hard Mode Pro bill penalizes Shop services (`Save For Bill`), and fully upgraded deck scores `Nothing To Up`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 75, ch: 1, hard: { left: 10, no: 1, free: false }, relics: [], beaten: [],
    deck: [{ id: 'debt', up: true }, { id: 'println', up: true }, { id: 'println', up: true }, { id: 'borrowck', up: true }, { id: 'borrowck', up: true }, { id: 'x_burst', up: true }],
  };
  const shopBill = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'shop_remove', kind: 'service', price: 50 },
      { id: 'shop_upgrade', kind: 'service', price: 55 },
    ],
    { shop: true }
  );
  assert.equal(shopBill.results[0].tag, 'Save For Bill', 'flags Shop git rm as Save For Bill when 75G-50G < 35G Pro bill');
  assert.equal(shopBill.results[1].score, 5, 'flags Shop Code Review as 5 when no upgradeable card remains');
  assert.equal(shopBill.results[1].tag, 'Nothing To Up', 'labels fully-upgraded Shop Code Review as Nothing To Up');

  // Stacked modal isolation in `scanActiveChoices`: opening Shredder/Press/Peek/Settings over Shop MUST hide Shop buy pills!
  const mkClassList = cls => {
    const set = new Set(String(cls || '').split(/\s+/).filter(Boolean));
    return { contains: c => set.has(c) };
  };
  const mkShopCard = id => ({
    disabled: false,
    classList: mkClassList('card onshelf'),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => null,
    parentElement: null,
  });
  const mkShopLot = (text, price, relicId = null) => ({
    disabled: false,
    textContent: text,
    classList: mkClassList('lot'),
    querySelector: sel => {
      if (sel.includes('.note')) return { textContent: String(price) };
      if (sel === '.relic' && relicId) return { style: { backgroundImage: `url(/relics/${relicId}.png)` }, getAttribute: () => '' };
      return null;
    },
  });
  const shopModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === 'button.card.onshelf[data-id]') return [mkShopCard('x_burst')];
      if (sel === 'button.lot:not(.sold)') {
        return [
          mkShopLot('bodhi 100', 100, 'bodhi'),
          mkShopLot('Code Review 55 用压印机升级一张牌。', 55),
          mkShopLot('git rm 50 用碎纸机删掉一张牌。', 50),
        ];
      }
      return [];
    },
  };
  const mkBenchCard = id => ({
    disabled: false,
    classList: mkClassList('card'),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => null,
  });
  const mkBenchModal = backdrop => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => backdrop };
      if (sel === '.chalk.slate') return { textContent: backdrop.includes('shredder') ? '删掉一张牌' : '升级一张牌' };
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return [{ querySelector: () => mkBenchCard('debt') }, { querySelector: () => mkBenchCard('println') }];
      return [];
    },
  });
  const shredderModal = mkBenchModal('assets/ui/shredder.webp');
  const pressModal = mkBenchModal('assets/ui/press.webp');
  const peekModal = { hidden: false, style: {}, classList: mkClassList('modal peek'), querySelector: () => null, querySelectorAll: () => [] };
  const settingsModal = { hidden: false, style: {}, classList: mkClassList('modal'), querySelector: () => null, querySelectorAll: () => [] };

  const mkDoc = modals => ({ querySelectorAll: sel => (sel === '.modal' ? modals : []) });
  const scanShopOnly = scanActiveChoices(mkDoc([shopModal]), new Map());
  assert.equal(scanShopOnly.shop, true, 'detects Shop when Shop is the topmost modal');
  assert.deepEqual(
    scanShopOnly.entries.map(e => `${e.kind}:${e.id}`),
    ['card:x_burst', 'relic:bodhi', 'service:shop_upgrade', 'service:shop_remove'],
    'Shop scan includes shelf card, relic, Code Review upgrade service, and git rm remove service'
  );

  const scanShopShred = scanActiveChoices(mkDoc([shopModal, shredderModal]), new Map());
  assert.equal(scanShopShred.kind, 'remove', 'when Shredder opens over Shop, detects ONLY remove (Shredder)');
  assert.equal(scanShopShred.shop, false, 'Shop buy pills are completely suppressed while Shredder is on top');
  assert.deepEqual(scanShopShred.entries.map(e => e.id), ['debt', 'println'], 'exposes Shredder deck cards for DEL #1');

  const scanShopPress = scanActiveChoices(mkDoc([shopModal, pressModal]), new Map());
  assert.equal(scanShopPress.kind, 'upgrade', 'when Press opens over Shop, detects ONLY upgrade (Press)');
  assert.equal(scanShopPress.shop, false, 'Shop buy pills are completely suppressed while Press is on top');

  assert.equal(scanActiveChoices(mkDoc([shopModal, peekModal]), new Map()), null, 'Peek over Shop hides all pills cleanly');
  assert.equal(scanActiveChoices(mkDoc([shopModal, settingsModal]), new Map()), null, 'Settings/Deck over Shop hides all pills cleanly');

  // 6t. Multi-page Bench persistent finished-slot tracking (fixes Upgrade 2x / Remove 2x Page 1 <-> Page 2 ping-pong!):
  //     When slot 11 (`coffee+`) gets `.made` on Page 2 during a multi-pick Press (before `run.deck` is mutated on close),
  //     flipping back to Page 1 MUST remember slot 11 is already upgraded and NOT send the user back to Page 2!
  const benchState = { modalEl: null, doneSlots: new Set() };
  const mkBenchCardOpt = (id, { made = false, up = false } = {}) => ({
    disabled: false,
    classList: mkClassList(['card', made ? 'made' : '', up ? 'up' : ''].filter(Boolean).join(' ')),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => (up ? { textContent: `${id}+` } : null),
  });
  const mkPagedPressModal = (pageIdx, pockets, { hasLoaded = false } = {}) => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'assets/ui/press.webp' };
      if (sel === '.chalk.slate') return { textContent: '升级一张牌' };
      if (sel === 'button.crank, i.roll') return {};
      if (sel === '.card.loaded, .slice:not(.tank)') return hasLoaded ? {} : null;
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return pockets.map(c => ({ querySelector: () => c }));
      if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === pageIdx ? 'on' : '') }));
      return [];
    },
  });
  const sharedPressModal = mkPagedPressModal(1, [
    mkBenchCardOpt('println'),
    mkBenchCardOpt('println'),
    mkBenchCardOpt('println'),
    mkBenchCardOpt('zero_cost', { made: true, up: true }),
    null, null, null, null,
  ]);
  const scanPage2 = scanActiveChoices(mkDoc([sharedPressModal]), new Map());
  assert.ok(scanPage2.madeIndices.has(11), 'marks upgraded .made card at slot 11 on Page 2 in madeIndices');
  assert.equal(scanPage2.entries.some(e => e.slotIndex === 11), false, 'excludes already-upgraded slot 11 from Page 2 active entries');
  let doneMerged = syncBenchDoneSlots(benchState, scanPage2, 12);
  assert.ok(doneMerged.has(11), 'records slot 11 in persistent benchState on Page 2');

  // Now flip SAME press modal back to Page 1 (slots 0..7 are all unupgraded; slot 11 is no longer in DOM!)
  sharedPressModal.querySelectorAll = sel => {
    if (sel === '.leaf .pocket') return Array.from({ length: 8 }, () => ({ querySelector: () => mkBenchCardOpt('println') }));
    if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === 0 ? 'on' : '') }));
    return [];
  };
  const scanPage1 = scanActiveChoices(mkDoc([sharedPressModal]), new Map());
  doneMerged = syncBenchDoneSlots(benchState, scanPage1, 12);
  assert.ok(doneMerged.has(11), 'remembers already-upgraded slot 11 after flipping back to Page 1 (prevents Page 1 <-> Page 2 ping-pong)');

  // Closing the bench modal resets persistent `benchState` cleanly for the next Bench visit!
  doneMerged = syncBenchDoneSlots(benchState, null, 12);
  assert.equal(doneMerged.size, 0, 'clears benchState when Bench modal closes');

  // Shredder multi-pick: empty pocket persists ONLY when `!hasLoaded` (not while a card is temporarily loaded onto machine!)
  // Also verifies V9 encrypted pack `blob:` backdrop URLs still classify Shredder -> `remove`, Press -> `upgrade`, Copy -> `copy`,
  // and Shredder's permanent `.slice.tank` bin never causes `hasLoaded` to stay permanently true!
  const sharedShredModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    _loaded: true,
    getAttribute: a => (a === 'aria-label' ? '删掉一张牌' : ''),
    querySelector(sel) {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'blob:https://cubk.cn/5f4c8b21-1234-4abc-9def-0123456789ab' };
      if (sel === '.chalk.slate') return { textContent: '删掉一张牌 删掉的牌不会再回来。' };
      if (sel === '.slice.tank, button.start, i.pane') return {};
      if (sel === '.card.loaded, .slice:not(.tank)') return this._loaded ? {} : null;
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return [mkBenchCardOpt('println'), null, null, null, null, null, null, null].map(c => ({ querySelector: () => c }));
      if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === 1 ? 'on' : '') }));
      return [];
    },
  };
  const scanShredLoaded = scanActiveChoices(mkDoc([sharedShredModal]), new Map());
  assert.equal(scanShredLoaded.kind, 'remove', 'V9 blob: backdrop URL with Shredder controls detects remove (never upgrade)');
  assert.equal(scanShredLoaded.hasLoaded, true, 'active card loaded into Shredder sets hasLoaded true');
  syncBenchDoneSlots(benchState, scanShredLoaded, 10);
  assert.equal(benchState.doneSlots.has(9), false, 'does NOT permanently commit temporarily loaded shredder slot 9 while hasLoaded is true');
  sharedShredModal._loaded = false;
  const scanShredDone = scanActiveChoices(mkDoc([sharedShredModal]), new Map());
  assert.equal(scanShredDone.hasLoaded, false, 'permanent .slice.tank bin alone does NOT keep hasLoaded true');
  syncBenchDoneSlots(benchState, scanShredDone, 10);
  assert.equal(benchState.doneSlots.has(9), true, 'permanently records shredded slot 9 once !hasLoaded so flipping to Page 1 skips it');
  assert.equal(benchState.doneSlots.has(10), false, 'ignores trailing empty pockets >= eligibleCount');

  // V9 blob: backdrop URL fallbacks: text-only Shredder, Press Upgrade, Press Copy, and blob: RelicShop badge!
  const mkBlobBench = ({ slate, aria = '', pressControls = false, shredControls = false }) => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    getAttribute: a => (a === 'aria-label' ? aria : ''),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'blob:https://cubk.cn/99999999-aaaa-bbbb-cccc-dddddddddddd' };
      if (sel === '.chalk.slate') return { textContent: slate };
      if (sel === '.slice.tank, button.start, i.pane') return shredControls ? {} : null;
      if (sel === 'button.crank, i.roll') return pressControls ? {} : null;
      return null;
    },
    querySelectorAll: sel => (sel === '.leaf .pocket' ? [{ querySelector: () => mkBenchCard('println') }] : []),
  });
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '删掉一张牌 删掉的牌不会再回来。', aria: '删掉一张牌' })]), new Map()).kind,
    'remove',
    'V9 blob: Shredder detects remove via slate/aria fallback even without structural controls'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '挑两张牌删掉', shredControls: true })]), new Map()).kind,
    'remove',
    'V9 blob: custom-titled SQLite Shredder detects remove'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '升级一张牌 鼠标停在牌上可以看升级后的效果。', pressControls: true })]), new Map()).kind,
    'upgrade',
    'V9 blob: Press detects upgrade cleanly'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '复制哪一张 多出来的那张跟原来的一样', pressControls: true })]), new Map()).kind,
    'copy',
    'V9 blob: Press Copy detects copy cleanly'
  );
  const blobRelicModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === '.row > button.rcard') {
        return [
          {
            disabled: false,
            querySelector: s =>
              s === '.relic'
                ? {
                    style: { backgroundImage: 'url("blob:https://cubk.cn/rel-1")' },
                    getAttribute: a => (a === 'data-tip-html' ? '<b>R&amp;D 徽章</b>测试' : ''),
                  }
                : s === 'b'
                  ? { firstChild: { textContent: 'R&D 徽章' }, textContent: 'R&D 徽章' }
                  : null,
          },
          {
            disabled: false,
            querySelector: s =>
              s === '.relic'
                ? {
                    style: { backgroundImage: 'url("blob:https://cubk.cn/rel-2")' },
                    getAttribute: a => (a === 'data-tip-html' ? '<b>菩萨护体</b>护盾' : ''),
                  }
                : null,
          },
        ];
      }
      return [];
    },
  };
  const scanBlobRelic = scanActiveChoices(mkDoc([blobRelicModal]), new Map([['R&D 徽章', 'badge'], ['菩萨护体', 'bodhi']]));
  assert.deepEqual(
    scanBlobRelic.entries.map(e => e.id),
    ['badge', 'bodhi'],
    'V9 blob: relic backgroundImage resolves relic IDs cleanly via data-tip-html (with entity decoding) and nameToId'
  );

  // Full 10-card starting deck Remove tie-break: Tank removes `println` over `borrowck` (NOT 98-tie!), NG+/Excess-Block removes `borrowck` over `println`!
  advState.run = {
    hp: 80, maxHp: 92, gold: 50, ch: 1, cls: 'tank', relics: [], beaten: [],
    deck: [
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
    ],
  };
  r = advApi.evaluatePicks('remove', [{ id: 'borrowck' }, { id: 'println' }]);
  assert.equal(r.best.id, 'println', 'Tank removes println strictly ahead of borrowck even with 4x copies of each (no 98 ceiling tie)');
  assert.ok(r.results[1].score > r.results[0].score, 'Tank println removal score visibly exceeds borrowck');

  advState.run = {
    hp: 150, maxHp: 150, gold: 120, ch: 1, dark: { ng: true, slay: true, light: 100 }, relics: [], beaten: [],
    deck: [
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  r = advApi.evaluatePicks('remove', [{ id: 'println' }, { id: 'borrowck' }]);
  assert.equal(r.best.id, 'borrowck', 'NG+ full-heal deck removes borrowck strictly ahead of println even when println appears first');

  // Shop `git rm` with ZERO junk cards does NOT falsely say `Shred Junk` and lets S-tier `ssd` win counter #1!
  advState.run = {
    hp: 65, maxHp: 75, gold: 180, ch: 1, relics: [], beaten: [],
    deck: [
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  const shopCleanCounter = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'ssd', kind: 'relic', price: 150 },
      { id: 'shop_remove', kind: 'service', price: 50 },
    ],
    { shop: true }
  );
  assert.equal(shopCleanCounter.best.id, 'ssd', 'Shop counter ranks S-tier ssd ahead of basic starter trim when deck has 0 junk');
  assert.notEqual(shopCleanCounter.results[1].tag, 'Shred Junk', 'Shop git rm does not falsely label basic starter trim as Shred Junk');

  // 6u. Future-proof AGI `clone` infinite loop recommendations (Pick, Copy, Upgrade, Relics, and runtime `pickOf` patch guard!)
  advState.run = {
    hp: 70, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'clone', up: true }, { id: 'drop' }, { id: 'println' }, { id: 'borrowck' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'clone' }, { id: 'coffee' }, { id: 'println' }]);
  assert.equal(r.best.id, 'clone', 'AGI ranks 2nd clone #1 ahead of coffee when drop payoff is already in deck');
  assert.ok(r.results[0].reasons.includes('Clone Loop!'), 'AGI boosts picking 2nd clone as Clone Loop! when drop payoff is in deck');
  r = advApi.evaluatePicks('copy', [{ id: 'clone', up: true }, { id: 'drop' }]);
  assert.equal(r.best.id, 'clone', 'AGI recommends copying clone+ #1 to complete Clone Loop!');
  assert.ok(r.results[0].reasons.includes('Clone Loop!'), 'AGI labels copying 2nd clone as Clone Loop!');

  advState.run.deck = [{ id: 'clone' }, { id: 'clone' }, { id: 'drop' }, { id: 'println' }];
  r = advApi.evaluatePicks('card', [{ id: 'clone' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Loop Reliability'), 'AGI credits Loop Reliability for 3rd clone with loop payoff');
  r = advApi.evaluatePicks('upgrade', [{ id: 'clone' }, { id: 'drop' }]);
  assert.equal(r.best.id, 'clone', 'AGI prioritizes upgrading clone -> 0-cost clone+ to enable infinite loop');
  assert.ok(r.results[0].reasons.includes('Enables Loop'), 'AGI labels 1st clone upgrade as Enables Loop');

  r = advApi.evaluatePicks('relic', ['gpl', 'thermal', 'star']);
  assert.ok(r.results[0].reasons.includes('Clone Loop Win'), 'AGI scores gpl as Clone Loop Win with 2x clone engine');
  assert.ok(r.results[1].reasons.includes('Clone Loop Win'), 'AGI scores thermal as Clone Loop Win with 2x clone engine');

  // Runtime future-proof guard: if game patches `clone.pickOf` to block cloning `clone`, AGI immediately drops loop bonuses!
  advCards.clone.pickOf = c => c.id !== 'clone';
  r = advApi.evaluatePicks('relic', ['gpl', 'thermal']);
  assert.ok(!r.results[0].reasons.includes('Clone Loop Win'), 'AGI auto-disables gpl Clone Loop Win if game patches clone.pickOf');
  assert.ok(!r.results[1].reasons.includes('Clone Loop Win'), 'AGI auto-disables thermal Clone Loop Win if game patches clone.pickOf');
  delete advCards.clone.pickOf;

  // AGI `clone` + `fork_fork+` Super-Loop & `fork_upstream` synergy
  advState.run.deck = [{ id: 'clone' }, { id: 'fork_fork' }, { id: 'println' }];
  r = advApi.evaluatePicks('upgrade', [{ id: 'fork_fork' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Super-Loop!'), 'AGI boosts upgrading fork_fork -> 2 copies as Super-Loop! with clone in deck');
  r = advApi.evaluatePicks('card', [{ id: 'fork_upstream' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Clone Upstream'), 'AGI credits Clone Upstream synergy when clone is in deck');

  // 6v. Chapter 3 AGI: Ch3 card synergies (Debunk, Liq, Ch3-only Lever), all Ch3 relics, Ch3 upgrades, and Ch3 opening boons / campfires!
  advState.run = {
    hp: 68, maxHp: 75, gold: 80, ch: 3, relics: [], beaten: [],
    deck: [{ id: 'fc_chain' }, { id: 'fc_paper' }, { id: 'println' }, { id: 'borrowck' }],
  };
  advState.world.s.foes = [{ id: 'hotlist', ids: ['hotlist'], dead: false }, { id: 'chief', ids: ['chief'], ai: 'boss', dead: false }];
  r = advApi.evaluatePicks('card', [{ id: 'fc_proof' }, { id: 'lq_run' }]);
  assert.equal(r.best.id, 'fc_proof', 'AGI boosts Debunk engine fc_proof over unprimed lq_run when deck has debunkers');
  assert.ok(r.results[0].reasons.includes('Debunk Payoff'), 'labels fc_proof with Debunk Payoff synergy');

  advState.run.deck = [{ id: 'lq_add' }, { id: 'lq_51' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'lq_run' }, { id: 'fc_proof' }]);
  assert.equal(r.best.id, 'lq_run', 'AGI boosts Liq payoff lq_run when deck has liq generators');
  assert.ok(r.results[0].reasons.includes('Liq Payoff'), 'labels lq_run with Liq Payoff synergy');

  const stopCh3 = advApi.evaluatePicks('card', [{ id: 'lv_stop' }]).results[0].score;
  advState.run.ch = 1;
  const stopCh1 = advApi.evaluatePicks('card', [{ id: 'lv_stop' }]).results[0].score;
  assert.ok(stopCh3 > stopCh1 + 15, 'AGI values Ch3-only lv_stop much higher in Ch3 than outside Ch3');
  advState.run.ch = 3;

  // Ch3 Relics (`whitepaper`, `adblock`, `ledger`, `explorer`, `seed`, `crawler`, `stamp`)
  r = advApi.evaluatePicks('relic', ['whitepaper', 'pizza']);
  assert.equal(r.best.id, 'whitepaper', 'AGI ranks Ch3 whitepaper (Free 2x Lever) ahead of pizza in Ch3');
  assert.ok(r.results[0].reasons.includes('Free Lever'), 'labels whitepaper as Free Lever in Ch3');
  r = advApi.evaluatePicks('relic', ['adblock', 'ledger', 'explorer', 'seed']);
  assert.ok(r.results.every(x => x.score >= 60), 'AGI gives strong Ch3 scores to adblock, ledger, explorer & seed');

  // Ch3 Upgrades (`st_airdrop` +1 Copy, `lq_add` +1 Liq, `st_hodl` +2/Turn, `lv_margin` -2 Self HP)
  r = advApi.evaluatePicks('upgrade', [{ id: 'st_airdrop' }, { id: 'lq_add' }, { id: 'st_hodl' }, { id: 'lv_margin' }]);
  assert.ok(r.results[0].tag.includes('Copy'), 'recognizes st_airdrop +cards upgrade');
  assert.ok(r.results[1].tag.includes('Liq'), 'recognizes lq_add +liq upgrade');
  assert.ok(r.results[2].tag.includes('/Turn'), 'recognizes st_hodl +grow upgrade');
  assert.ok(r.results[3].tag.includes('Self HP'), 'recognizes lv_margin -hp upgrade');

  // Ch3 Opening Boon (`一包没拆的卡`) & Ch3 Campfire (`删一张牌` -> `camp_remove`, `升级一张牌 挑一张牌升级` -> `camp_up`) DOM scanning!
  const mkChoiceModal = texts => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.choices > button'
        ? texts.map(t => ({ textContent: t, disabled: false, classList: mkClassList('') }))
        : [],
  });
  const ch3BoonScan = scanActiveChoices(
    mkDoc([mkChoiceModal(['《形式化验证入门》 升级 2 张初始牌', '一枚没卖的币 获得 90 金币', '一包没拆的卡 从三张史诗或传说牌里挑一张'])]),
    new Map()
  );
  assert.deepEqual(
    ch3BoonScan?.entries.map(x => x.id),
    ['boon_book', 'boon_fund', 'boon_pack'],
    'scanActiveChoices recognizes all Ch3 opening boon choices'
  );
  const ch3CampScan = scanActiveChoices(
    mkDoc([mkChoiceModal(['睡一觉 回复一半生命', '升级一张牌 挑一张牌升级', '删一张牌 从牌库里删掉一张牌', '扩容 最大生命增加 8 点'])]),
    new Map()
  );
  assert.deepEqual(
    ch3CampScan?.entries.map(x => x.id),
    ['camp_heal', 'camp_up', 'camp_remove', 'camp_max'],
    'scanActiveChoices recognizes all 4 Ch3 campfire choices including camp_remove'
  );
  advState.run.deck = [{ id: 'debt' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('choice', [{ id: 'camp_remove' }, { id: 'camp_heal' }]);
  assert.equal(r.best.id, 'camp_remove', 'Ch3 campfire recommends camp_remove to remove junk at high HP');

  // 6w. V8 3D Vending Machine (`U8`, `.modal.vend .hot:not(.key)`), `bankrupt` full-heal tonic, Ch3 profile block powers, & `lv_margin` upgrade dedup!
  advState.run = {
    hp: 22, maxHp: 75, gold: 120, ch: 3, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'st_node' }, { id: 'st_multisig' }, { id: 'fc_archive' }],
    lab: {
      rate: 1, upgraded: 0, removed: 0,
      cards: [{ id: 'bankrupt', up: false, price: 35, sold: false }, { id: 'fc_chain', up: false, price: 45, sold: false }],
      relics: ['whitepaper'],
    },
  };
  advState.wv = null;
  const labStock = advApi.getShopStock();
  assert.equal(labStock.slots.A1.id, 'bankrupt', 'getShopStock reads FTX Lab STATE.run.lab when wv is unmounted');
  assert.equal(labStock.slots.B1.id, 'whitepaper', 'getShopStock resolves B1 relic from FTX Lab stock');
  assert.equal(labStock.slots.B3.id, 'shop_upgrade', 'getShopStock resolves B3 upgrade ticket');
  assert.equal(labStock.slots.B4.id, 'shop_remove', 'getShopStock resolves B4 remove ticket');

  const mkV8VendModal = () => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal vend'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === 'button.hot:not(.key)') {
        return [
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A1 ' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A2 ' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B1 比特币白皮书' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B3 Code Review' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B4 git rm' : '') },
        ];
      }
      return [];
    },
  });
  const v8VendScan = scanActiveChoices(mkDoc([mkV8VendModal()]), new Map(), labStock);
  assert.deepEqual(
    v8VendScan?.entries.map(x => `${x.kind}:${x.id}`),
    ['card:bankrupt', 'card:fc_chain', 'relic:whitepaper', 'service:shop_upgrade', 'service:shop_remove'],
    'scanActiveChoices parses V8 3D Vending Machine .hot:not(.key) buttons + live stock (cards, relics, B3/B4 tickets)'
  );

  // `bankrupt` full-heal tonic scores 94+ at low HP (22/75), drops to 16 at full HP, and 15 in God Mode!
  r = advApi.evaluatePicks('mixed', [{ id: 'bankrupt', kind: 'card', price: 35 }, { id: 'println', kind: 'card', price: 45 }], { shop: true });
  assert.equal(r.best.id, 'bankrupt', 'ranks bankrupt full-heal tonic #1 at 22/75 HP');
  assert.equal(r.results[0].tag, 'Full Heal!', 'labels low-HP bankrupt tonic as Full Heal!');
  advState.run.hp = 75;
  r = advApi.evaluatePicks('card', [{ id: 'bankrupt', price: 35 }], { shop: true });
  assert.equal(r.results[0].score, 16, 'scores bankrupt tonic at 16 when already at full HP');
  assert.equal(r.results[0].tag, 'Full HP', 'labels full-HP bankrupt tonic as Full HP');
  advH.cfg.godMode = true;
  r = advApi.evaluatePicks('card', [{ id: 'bankrupt', price: 35 }], { shop: true });
  assert.equal(r.results[0].tag, 'God Mode', 'labels bankrupt tonic as God Mode when godMode is ON');
  advH.cfg.godMode = false;

  // Ch3 defensive powers (`st_node`, `st_multisig`, `fc_archive`) count toward `profile.blocks` (no bogus `Needs Block`!)
  r = advApi.evaluatePicks('card', [{ id: 'borrowck' }]);
  assert.ok(!r.results[0].reasons.includes('Needs Block'), 'counts st_node/st_multisig/fc_archive toward profile.blocks');

  // `lv_margin` `-hp` upgrade no longer double-counts with redundant `Less Self-Dmg` label!
  r = advApi.evaluatePicks('upgrade', [{ id: 'lv_margin' }]);
  assert.ok(!r.results[0].reasons.includes('Less Self-Dmg'), 'does not double-count lv_margin -hp upgrade with redundant Less Self-Dmg');

  // 6u. Chapter 3 Hard Mode (`ops` / Hitman) AGI: `op_four` v 4->3 upgrade, `op_pain`/`op_sleeve` synergies, `op_nda` remove, rest & bluff choices!
  Object.assign(advCards, {
    op_stab: { id: 'op_stab', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    op_cut: { id: 'op_cut', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'blood', kw: [], n: { hp: 2, dmg: 12 }, up: { dmg: 16 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_twin: { id: 'op_twin', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_pain: { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1 }, up: { v: 2 } },
    op_four: { id: 'op_four', ops: true, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'shade', kw: [], n: { v: 4 }, up: { v: 3 } },
    op_sleeve: { id: 'op_sleeve', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { n: 2 }, up: { n: 3 } },
    op_pop: { id: 'op_pop', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8, per: 6 }, up: { dmg: 10, per: 9 } },
    op_rush: { id: 'op_rush', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 8, draw: 2 }, up: { dmg: 11 } },
    op_last: { id: 'op_last', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'kill', kw: [], n: { dmg: 10, en: 2 }, up: { dmg: 14 } },
    op_nda: { id: 'op_nda', ops: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
  });
  Object.assign(advRelics, {
    coredump: { rarity: 'uncommon' },
    backup: { rarity: 'epic' },
    headphone: { rarity: 'uncommon' },
    chair: { rarity: 'common' },
  });
  advState.run = {
    hp: 40, maxHp: 62, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [],
    deck: [{ id: 'op_stab' }, { id: 'op_cut' }, { id: 'op_cut' }, { id: 'op_vein' }, { id: 'op_four' }, { id: 'op_nda' }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'op_four' }, { id: 'op_stab' }]);
  assert.equal(r.best.id, 'op_four', 'ranks op_four (4th->3rd 3x) top upgrade over op_stab');
  assert.ok(r.results[0].reasons.includes('4th->3rd 3x'), 'tags op_four v 4->3 reduction upgrade as 4th->3rd 3x');
  r = advApi.evaluatePicks('card', [{ id: 'op_pain' }, { id: 'op_stab' }]);
  assert.equal(r.best.id, 'op_pain', 'boosts op_pain in blood self-dmg deck');
  assert.ok(r.results[0].reasons.includes('Blood Engine'), 'tags op_pain with Blood Engine when deck has >=3 self-dmg cards');
  r = advApi.evaluatePicks('card', [{ id: 'op_sleeve' }, { id: 'op_stab' }]);
  assert.ok(r.results[0].reasons.includes('Combo Enabler'), 'tags op_sleeve as Combo Enabler with op_four in deck');
  r = advApi.evaluatePicks('remove', [{ id: 'op_nda' }, { id: 'op_stab' }, { id: 'op_four' }]);
  assert.equal(r.best.id, 'op_nda', 'recommends shredding op_nda junk #1');
  assert.ok(r.results[1].reasons.includes('Basic Starter'), 'recognizes op_stab as Basic Starter removal target');

  const mkOpsChoiceModal = labels => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.choices > button'
        ? labels.map(text => ({ disabled: false, textContent: text }))
        : [],
  });
  const opsRestScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['包扎 回复一半生命', '磨刀 升级一张牌', '扔掉累赘 删掉一张牌'])]), new Map());
  assert.deepEqual(
    opsRestScan?.entries.map(e => e.id),
    ['camp_heal', 'camp_up', 'camp_remove'],
    'scanActiveChoices parses ops stairwell rest options cleanly'
  );
  const opsBluffScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['糊弄过去', '动手'])]), new Map());
  assert.deepEqual(
    opsBluffScan?.entries.map(e => e.id),
    ['ops_bluff_pass', 'ops_bluff_fight'],
    'scanActiveChoices parses ops blocker bluff options cleanly'
  );
  const stableEvScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['删掉一张牌，获得 45 金币', '什么都不发生'])]), new Map());
  assert.equal(stableEvScan?.entries[0]?.id, 'ev_stable_rm', 'ops rest matcher does NOT shadow ev_stable_rm event');
  const bluffEval = advApi.evaluatePicks('choice', opsBluffScan.entries);
  assert.equal(bluffEval.best.id, 'ops_bluff_pass', 'recommends bluffing past blocker on Ghost pacifist route');

  // Ops relic & conditional card audit checks: `coredump`, `weekly`, `backup`, `headphone`, `badge` (`op_pop`), and on-kill `op_rush`/`op_last`!
  advState.run = {
    hp: 55, maxHp: 62, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [],
    deck: [{ id: 'op_stab' }, { id: 'op_cut' }, { id: 'op_cut' }, { id: 'op_vein' }, { id: 'op_pop' }],
  };
  advState.world.s.foes = [];
  r = advApi.evaluatePicks('relic', [{ id: 'coredump' }, { id: 'weekly' }, { id: 'backup' }, { id: 'headphone' }, { id: 'badge' }]);
  assert.ok(r.results.find(x => x.id === 'coredump').reasons.includes('Self-Dmg -> Draw'), 'boosts coredump in ops blood self-dmg deck');
  assert.ok(r.results.find(x => x.id === 'weekly').reasons.includes('Run Sustain'), 'boosts weekly sustain in ops mode');
  assert.ok(r.results.find(x => x.id === 'backup').reasons.includes('Cheat Death'), 'boosts backup cheat-death in ops mode');
  assert.ok(r.results.find(x => x.id === 'headphone').reasons.includes('Blocks Weak'), 'boosts headphone vs ops guard/lobbyist weak makers');
  assert.ok(r.results.find(x => x.id === 'badge').reasons.includes('Pop Vuln Synergy'), 'boosts badge when deck owns op_pop');
  r = advApi.evaluatePicks('card', [{ id: 'op_rush' }, { id: 'op_last' }]);
  assert.ok(!r.results.find(x => x.id === 'op_rush').reasons.includes('Draw Engine'), 'does not mislabel on-kill op_rush as unconditional Draw Engine');
  assert.ok(!r.results.find(x => x.id === 'op_last').reasons.includes('Energy Engine'), 'does not mislabel on-kill op_last as unconditional Energy Engine');

  // V12 `op_pain` cap-at-4 duplicate penalty + Original Dark Mode (`dark0`) `dk0_*` AGI recognition!
  advCards.op_pain = { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1, max: 4 }, up: { v: 2 } };
  advState.run.deck.push({ id: 'op_pain' });
  r = advApi.evaluatePicks('card', [{ id: 'op_pain' }, { id: 'op_sleeve' }]);
  assert.ok(r.results.find(x => x.id === 'op_pain').reasons.includes('Capped at 4'), 'penalizes duplicate V12 op_pain with Capped at 4');

  Object.assign(advCards, {
    dk0_baidu: { id: 'dk0_baidu', dark: true, raw: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    dk0_water: { id: 'dk0_water', dark: true, raw: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 5 }, up: { block: 8 } },
    dk0_reboot: { id: 'dk0_reboot', dark: true, raw: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 0 }, up: { cost: 0 } },
    dk0_highbeam: { id: 'dk0_highbeam', dark: true, raw: true, type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 8, dmg: 14 }, up: { dmg: 20 } },
    dk0_generator: { id: 'dk0_generator', dark: true, raw: true, type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
  });
  advState.run = {
    hp: 40, maxHp: 75, gold: 0, ch: 2, dark: { light: 60, raw: true }, relics: [], beaten: [],
    deck: [{ id: 'dk0_baidu' }, { id: 'dk0_water' }, { id: 'dk0_reboot' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'dk0_highbeam' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_highbeam').reasons.includes('No Vuln'), 'penalizes unprimed dk0_highbeam with No Vuln');
  r = advApi.evaluatePicks('remove', [{ id: 'dk0_baidu' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_baidu').reasons.includes('Basic Starter'), 'recognizes dk0_baidu as Basic Starter removal target');
  advH.cfg.infLight = true;
  r = advApi.evaluatePicks('card', [{ id: 'dk0_generator' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_generator').reasons.includes('No Light Need'), 'penalizes dk0_generator under infLight');
  advH.cfg.infLight = false;
  advState.run.deck.push({ id: 'dk0_generator' }, { id: 'dk0_generator' });
  r = advApi.evaluatePicks('card', [{ id: 'dk0_generator' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_generator').reasons.includes('Too Many'), 'applies duplicate Too Many penalty to 3rd dk0_generator via normId');

  // 6v. V13 Traditional Chinese (`zh-TW` / `zh-HK`) DOM localization support via `localeTr`!
  const mockZhTw = s =>
    String(s)
      .replace(/内存/g, '記憶體')
      .replace(/缓存/g, '快取')
      .replace(/预热/g, '預熱')
      .replace(/硬盘/g, '硬碟')
      .replace(/升级/g, '升級')
      .replace(/删掉/g, '刪掉')
      .replace(/张/g, '張')
      .replace(/回复/g, '回復')
      .replace(/复制/g, '複製')
      .replace(/动手/g, '動手')
      .replace(/糊弄过去/g, '糊弄過去')
      .replace(/包扎/g, '包紮')
      .replace(/扔掉累赘/g, '扔掉累贅')
      .replace(/循环/g, '循環');
  const twChoiceScan = scanActiveChoices(
    mkDoc([mkOpsChoiceModal(['包紮 回復一半生命', '磨刀 升級一張牌', '扔掉累贅 刪掉一張牌'])]),
    new Map(),
    null,
    mockZhTw
  );
  assert.deepEqual(
    twChoiceScan?.entries.map(e => e.id),
    ['camp_heal', 'camp_up', 'camp_remove'],
    'scanActiveChoices parses Traditional Chinese (zh-TW/zh-HK) choices via localeTr'
  );
  const twBluffScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['糊弄過去', '動手'])]), new Map(), null, mockZhTw);
  assert.deepEqual(
    twBluffScan?.entries.map(e => e.id),
    ['ops_bluff_pass', 'ops_bluff_fight'],
    'scanActiveChoices parses Traditional Chinese ops bluff choices'
  );
  const twRouteModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.routes > button.route'
        ? [
            { disabled: false, querySelector: q => (q.includes('.law') ? { textContent: '記憶體不足' } : { textContent: '升級兩張牌' }) },
            { disabled: false, querySelector: q => (q.includes('.law') ? { textContent: '快取預熱' } : { textContent: '回復四成生命' }) },
          ]
        : [],
  };
  const twRouteScan = scanActiveChoices(mkDoc([twRouteModal]), new Map(), null, mockZhTw);
  assert.deepEqual(
    twRouteScan?.entries.map(e => e.rule),
    ['oom', 'warm'],
    'scanActiveChoices parses Traditional Chinese regional terms (記憶體不足 / 快取預熱) on route cards'
  );

  console.log('  [PASS] all 188 AGI (Pick / Upgrade / Remove / Copy / Forge / Route / Choices / Shop Services) assertions passed!');
}

// 7. Online Co-op Safe Mode & Server-Authoritative RemoteBattle AI Verification
console.log('\n=== 7. Online Co-op Safe Mode & RemoteBattle AI ===');
{
  const coopCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 5 }, up: { block: 8 } },
    t_rock: { id: 't_rock', type: 'skill', target: 'self', cost: 2, rarity: 'uncommon', school: 'tank', kw: [], n: { block: 18 }, up: { block: 24 } },
    t_slam: { id: 't_slam', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'tank', kw: [], n: { dmg: 0 }, up: { cost: 0 } },
    t_zero: { id: 't_zero', type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'tank', kw: [], n: { v: 5 }, up: { v: 7 } },
    t_cover: { id: 't_cover', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'tank', kw: [], n: { block: 7 }, up: { block: 10 } },
    t_keep: { id: 't_keep', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'tank', kw: [], n: { block: 8 }, up: { block: 11 } },
    t_check: { id: 't_check', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'tank', kw: [], n: { draw: 2, block: 4 }, up: { draw: 3, block: 6 } },
    t_anchor: { id: 't_anchor', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'tank', kw: [], n: {}, up: { cost: 0 } },
    t_freeze: { id: 't_freeze', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'tank', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    p_patch: { id: 'p_patch', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'priest', kw: ['exhaust'], n: { heal: 5 }, up: { heal: 8 } },
    p_ward: { id: 'p_ward', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'priest', kw: [], n: { mb: 8 }, up: { mb: 11 } },
    p_undo: { id: 'p_undo', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'priest', kw: [], n: { mb: 9 }, up: { mb: 13 } },
    p_power: { id: 'p_power', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'priest', kw: ['exhaust'], n: { me: 1 }, up: { me: 2 } },
    p_review: { id: 'p_review', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'priest', kw: [], n: { dmg: 5, boost: 3 }, up: { dmg: 7, boost: 4 } },
    p_restore: { id: 'p_restore', type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'priest', kw: ['exhaust'], n: { th: 8 }, up: { cost: 1, th: 9 } },
    p_canary: { id: 'p_canary', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'priest', kw: [], n: { v: 1 }, up: { cost: 0 } },
    p_shared: { id: 'p_shared', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'priest', kw: [], n: {}, up: { cost: 0 } },
    p_degrade: { id: 'p_degrade', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'priest', kw: [], n: { down: 2 }, up: { down: 3 } },
    p_suite: { id: 'p_suite', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'priest', kw: [], n: { dmg: 6 }, up: { dmg: 8 } },
    dk_slop: { id: 'dk_slop', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: [], n: {} },
    dk_reboot: { id: 'dk_reboot', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 2 }, up: { cost: 0 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 }, up: { weak: 2 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'sense', kw: [], n: { light: 5, vuln: 3 }, up: { light: 3 } },
    dk_tape: { id: 'dk_tape', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { block: 11, wear: 4 }, up: { block: 15 } },
    s_plug: { id: 's_plug', type: 'skill', target: 'self', cost: 0, rarity: 'short', school: 'short', kw: [], n: { block: 4 } },
    d_catch: { id: 'd_catch', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: {} },
    inj_err: { id: 'inj_err', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { err: 3 }, up: { err: 4 } },
    deprecated: { id: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 4, vuln: 2 }, up: { dmg: 6, vuln: 3 } },
    asm: { id: 'asm', type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'unsafe', kw: [], n: { dmg: 38 }, up: { dmg: 50 } },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 } },
    t_retry: { id: 't_retry', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'tank', kw: [], n: { dmg: 7, per: 3 }, up: { dmg: 9, per: 4 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    x_runs: { id: 'x_runs', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { v: 1 }, up: { cost: 0 } },
    x_fool: { id: 'x_fool', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { block: 5, per: 2 }, up: { block: 7, per: 3 } },
    x_burst: { id: 'x_burst', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'ai', kw: [], n: { dmg: 32 }, up: { dmg: 42 } },
    x_jab: { id: 'x_jab', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { dmg: 16 }, up: { dmg: 21 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: [], n: { draw: 2 }, up: { draw: 3 } },
    gc: { id: 'gc', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'neutral', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    iter: { id: 'iter', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: [], n: { dmg: 3, times: 3 }, up: { times: 4 } },
    tr_take: { id: 'tr_take', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 50 } },
    tr_up: { id: 'tr_up', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, cash: 250, hurt: 10 } },
    tr_down: { id: 'tr_down', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, cash: 250, hurt: 10 } },
  };
  class CoopBattleProto {
    outgoing(d) { return d; }
    wound(n) { this.wounded = (this.wounded || 0) + n; }
    loseHp(n) { this.lost = (this.lost || 0) + n; }
    cost(c) { return c.cost ?? 1; }
    popups() { this.popped = (this.popped || 0) + 1; }
    add(id) { this.added = (this.added || 0) + 1; }
  }
  class CoopBattleViewProto {
    render() {}
    show() {}
  }
  class CoopSubBattleView extends CoopBattleViewProto {
    show(ev) {
      // Simulates V7 `U9.prototype.brief(ev)` returning early on teammate events without calling `super.show`!
      if (ev && ev.s != null && ev.s !== this.me) return;
      return super.show(ev);
    }
  }
  class CoopWorldProto {
    foesMove() { return 'moved'; }
  }
  const coopEngine = { fps: 60, shakes: 0, shake() { this.shakes++; } };
  const coopSpeeds = [1, 1.8];
  const coopMeta = { seen: [], achieved: [], wins: 0 };
  const onlineState = { in: true, room: { code: 'ABCD' }, me: 0, link: 'on' };
  const sentNet = [];

  // Mock server-authoritative RemoteBattle (`Ux`: `far: true`, NO `alive`/`canPlay`/`cost`/`nums`/`outgoing` methods!)
  const remoteB = {
    far: true,
    over: null,
    enemies: [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }],
    flags: {},
    rule: {},
    base: {
      turn: 1,
      energy: 3,
      maxEnergy: 3,
      player: { hp: 62, maxHp: 62, block: 0, st: {} },
      seats: [
        { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
        { hp: 18, maxHp: 78, block: 0, st: { weak: 2 }, down: false, ended: false, out: false },
        { hp: 0, maxHp: 92, block: 0, st: {}, down: true, ended: false, out: false },
      ],
      mate: 1,
      enemies: [
        { i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } },
      ],
      hand: [
        { uid: 1, id: 'println', cost: 1, playable: true },
        { uid: 2, id: 'p_restore', cost: 2, playable: true },
      ],
      trash: [],
      draw: 5,
      discard: 0,
      exhaust: 0,
      popups: 0,
      inspector: null,
    },
    send(type, data) { sentNet.push({ type, data }); },
    play(uid, at, pick) { sentNet.push({ type: 'play', uid, at, pick, to: this.to }); return true; },
    tab() { sentNet.push({ type: 'tab' }); },
    generate(i) { sentNet.push({ type: 'gen', i }); return true; },
    untrash(u) { sentNet.push({ type: 'untrash', u }); return true; },
    closePopup() { sentNet.push({ type: 'close' }); },
  };
  const remoteBv = {
    b: remoteB,
    run: { hp: 62, maxHp: 62, gold: 40, deck: [{ id: 'p_restore' }], relics: [], net: true, cls: 'priest' },
    live: true,
    down: false,
    ended: false,
    timeup: false,
    locked: false,
    pumping: false,
    drag: null,
    me: 0,
    many: true,
    classes: ['priest', 'ferris', 'tank'],
    endCalls: 0,
    end() { this.endCalls++; this.ended = true; },
    render() {},
  };
  const coopState = {
    run: remoteBv.run,
    world: new CoopWorldProto(),
    bv: remoteBv,
  };
  let coopApi = null;
  const coopH = {
    _noAutoLoop: true,
    cfg: {
      autoBattle: true,
      agiBattle: true,
      agi: true,
      godMode: true,
      oneShot: true,
      infEnergy: true,
      dmgMult: 10,
      noPopups: true,
      noJunk: true,
      freezeFoes: true,
      infLight: true,
      noDarkness: true,
      speedMult: 4,
      noVisualFx: true,
    },
    _bind(api) { coopApi = api; },
  };
  attachCrabHookBridge(
    coopH,
    {
      BattleEngine: CoopBattleProto,
      BattleView: CoopBattleViewProto,
      World: CoopWorldProto,
      CARDS: coopCards,
      RELICS: { ssd: { rarity: 'rare' }, bodhi: { rarity: 'uncommon' }, badge: { rarity: 'common' } },
      CODEX_LIST: ['react'],
      ACH_MAP: { react: ['r'] },
      STATE: coopState,
      ONLINE_STATE: onlineState,
      META: coopMeta,
      ENGINE: coopEngine,
      SPEEDS: coopSpeeds,
      makeCard: id => ({ uid: 99, id }),
      addCard: (r, id) => r.deck.push({ id }),
      addRelic: (r, id) => r.relics.push(id),
    },
    { doc: { querySelector: () => null, querySelectorAll: () => [] }, storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, loc: { reload: () => {} } }
  );

  // 7a. Fair-play enforcement: state reports `isOnline: true`, reads live HP/energy from `b.base`, blocks ALL cheats, keeps `noVisualFx`!
  const stOnline = coopApi.getState();
  assert.equal(stOnline.isOnline, true, 'detects online co-op mode');
  assert.equal(stOnline.hp, 62, 'reads live HP from RemoteBattle b.base');
  assert.equal(stOnline.energy, 3, 'reads live energy from RemoteBattle b.base');
  assert.equal(coopSpeeds[0], 1, 'enforces 1.00x game speed in co-op even when cfg.speedMult is 4');
  coopApi.applySpeed(5);
  assert.equal(coopSpeeds[0], 1, 'applySpeed(5) stays locked at 1.00x in co-op');

  const protoTest = new CoopBattleProto();
  assert.equal(protoTest.outgoing(10), 10, 'bypasses oneShot & dmgMult in co-op');
  protoTest.wound(5);
  assert.equal(protoTest.wounded, 5, 'bypasses godMode wound block in co-op');
  assert.equal(protoTest.cost({ cost: 2 }), 2, 'bypasses infEnergy 0-cost in co-op');
  assert.equal(coopState.world.foesMove(), 'moved', 'bypasses freezeFoes in co-op');
  assert.equal(coopApi.instantWin(), false, 'blocks instantWin in co-op');
  assert.equal(coopApi.addBlock(999), false, 'blocks addBlock in co-op');
  assert.equal(coopApi.addCardToHand('println'), false, 'blocks addCardToHand in co-op');
  coopApi.setGold(99999);
  assert.equal(coopState.run.gold, 40, 'blocks setGold in co-op');
  assert.equal(coopApi.unlockCodex(), 0, 'blocks unlockCodex in co-op');
  coopEngine.shake(1);
  assert.equal(coopEngine.shakes, 0, 'preserves local noVisualFx accessibility in co-op');

  // 7b. RemoteBattle Auto Battle + Play Advisor: revives fallen ally (`p_restore`), respects in-flight ack throttle!
  let ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'play', 'getBattleHint works on server-authoritative RemoteBattle');
  assert.equal(ch.cardId, 'p_restore', 'prioritizes reviving downed tank teammate with p_restore');
  assert.equal(ch.reason, 'REVIVE ALLY', 'labels revive play as REVIVE ALLY');

  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle plays p_restore via RemoteBattle.play()');
  assert.equal(sentNet.at(-1).uid, 2, 'sent WebSocket play for p_restore uid=2');
  const sentCountAfterPlay = sentNet.length;
  // Next tick BEFORE server updates `remoteB.base` must NOT double-send!
  assert.equal(coopApi.stepAutoBattle(), false, 'in-flight ack guard prevents double-sending while waiting for server feed()');
  assert.equal(sentNet.length, sentCountAfterPlay, 'no duplicate WebSocket frame sent');

  // 7c. Server updates `base`: teammate 2 revived, teammate 1 (`ferris`) wounded & debuffed; Priest heals wounded ally even at full own HP & switches `pal`!
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    mate: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 20, maxHp: 78, block: 0, st: { weak: 2 }, down: false, ended: false, out: false },
      { hp: 36, maxHp: 92, block: 20, st: {}, down: false, ended: true, out: false },
    ],
    hand: [
      { uid: 3, id: 'p_power', cost: 0, playable: true },
      { uid: 4, id: 'p_patch', cost: 1, playable: true },
    ],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'resumes immediately once server replaces remoteB.base');
  assert.equal(sentNet.at(-2).type, 'pal', 'switches 3p co-op pal target before playing mate buff');
  assert.equal(sentNet.at(-2).data.to, 1, 'targets active non-ended ferris DPS seat 1 for p_power');
  assert.equal(sentNet.at(-1).uid, 3, 'plays p_power (GIVE ENERGY) for active DPS ally');

  // Next server update: only `p_patch` left while player is 62/62 HP and ally is 20/78 HP -> STILL plays `p_patch`!
  remoteB.base = { ...remoteB.base, hand: [{ uid: 4, id: 'p_patch', cost: 1, playable: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_patch', 'heals wounded teammate with p_patch even when own HP is full');
  assert.equal(ch.reason, 'HEAL ALLY', 'labels p_patch as HEAL ALLY');

  // 7d. Co-op godMode bypass in AI: even with `cfg.godMode = true`, AI MUST block lethal incoming damage in co-op!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 10, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 5, id: 'println', cost: 1, playable: true },
      { uid: 6, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'blocks incoming lethal dmg in co-op even when solo cfg.godMode is true');

  // 7e. Tank sequencing: `t_zero` BEFORE `t_rock`, `t_rock` BEFORE `t_slam`!
  remoteB.base = {
    ...remoteB.base,
    energy: 4,
    player: { hp: 92, maxHp: 92, block: 0, st: {} },
    hand: [
      { uid: 7, id: 't_slam', cost: 1, playable: true },
      { uid: 8, id: 't_rock', cost: 2, playable: true },
      { uid: 9, id: 't_zero', cost: 2, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_zero', 'Tank plays t_zero power BEFORE block builders');
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    player: { hp: 92, maxHp: 92, block: 6, st: {} },
    hand: [
      { uid: 7, id: 't_slam', cost: 1, playable: true },
      { uid: 8, id: 't_rock', cost: 2, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_rock', 'Tank builds block with t_rock BEFORE firing t_slam');

  // 7f. Co-op End Turn & Downed guards: NEVER double-end turn (would cancel ready!) and pause when downed!
  remoteB.base = { ...remoteB.base, energy: 0, hand: [{ uid: 10, id: 'println', cost: 1, playable: false }] };
  assert.equal(coopApi.stepAutoBattle(), true, 'ends turn once when no playable cards remain');
  assert.equal(remoteBv.endCalls, 1, 'called bv.end() once');
  remoteB.base = { ...remoteB.base }; // even after server ack, `remoteBv.ended` is true!
  assert.equal(coopApi.stepAutoBattle(), false, 'NEVER calls bv.end() again while ended=true (would undo ready)');
  assert.equal(remoteBv.endCalls, 1, 'endCalls remains 1');
  remoteBv.ended = false;
  remoteBv.down = true;
  assert.equal(coopApi.getBattleHint(), null, 'returns null hint while player is downed');
  remoteBv.down = false;

  // 7g. Co-op Deep Optimizations: boolean `c.lock` + `e.st.holding` UNLOCK, `revive` sets `rose`, Tank `cover` soak, `p_suite` debuff aim, `p_shared` before block, `p_ward` anti-overblock, `t_retry` rendered dmg, 3p `mateRect`, and class-aware AGI!
  // 1) Co-op boolean `c.lock === true` + `holding: 1` triggers `UNLOCK` on killing deadlock holder
  remoteB.enemies = [
    { i: 0, id: 'zb_deadlock', def: { zombie: true }, alive: true, hp: 20, rose: true },
    { i: 1, id: 'zb_deadlock', def: { zombie: true }, alive: true, hp: 50, rose: true },
  ];
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    enemies: [
      { i: 0, id: 'zb_deadlock', hp: 6, maxHp: 48, block: 0, st: { holding: 1 }, alive: true, intent: { kind: 'atk', dmg: 9, times: 1 } },
      { i: 1, id: 'zb_deadlock', hp: 50, maxHp: 48, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 9, times: 1 } },
    ],
    hand: [
      { uid: 11, id: 'println', cost: 1, playable: true, lock: false },
      { uid: 12, id: 't_rock', cost: 2, playable: false, lock: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 0, 'snipes deadlock holder 0 with holding=1 in co-op');
  assert.equal(ch.reason, 'UNLOCK', 'labels killing co-op deadlock holder as UNLOCK despite boolean c.lock');

  // 2) `BattleView.prototype.show` marks `enemies[i].rose = true` on `revive` event!
  remoteB.enemies[1].rose = false;
  CoopBattleViewProto.prototype.show.call({ b: remoteB }, { type: 'revive', i: 1 });
  assert.equal(remoteB.enemies[1].rose, true, 'tracks co-op zombie revive event onto enemies[i].rose');

  // 3) Tank `cover` soak: even when Tank own block (18) >= enemy dmg (14), still plays `t_cover` when ally has 0 block!
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 92, maxHp: 92, block: 18, st: {} },
    seats: [
      { hp: 92, maxHp: 92, block: 18, st: {}, down: false, ended: false, out: false },
      { hp: 40, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 13, id: 'println', cost: 1, playable: true },
      { uid: 14, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'Tank activates t_cover to soak unblocked teammate damage even when own block covers self');

  // 4) `p_suite` targets debuffed enemy 1 (60 HP, weak) over un-debuffed enemy 0 (50 HP) for 2x hits!
  remoteB.enemies = [
    { i: 0, id: 'e0', def: {}, alive: true, hp: 50 },
    { i: 1, id: 'e1', def: {}, alive: true, hp: 60 },
  ];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    enemies: [
      { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } },
      { i: 1, id: 'e1', hp: 60, maxHp: 60, block: 0, st: { weak: 2 }, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } },
    ],
    hand: [{ uid: 15, id: 'p_suite', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 1, 'aims p_suite at debuffed enemy 1 for 2x hits instead of lower-HP un-debuffed enemy 0');

  // 5) `p_shared` plays BEFORE block cards; `p_ward` skips when teammate already has >= incoming block!
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 62, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 60, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 16, id: 'borrowck', cost: 1, playable: true },
      { uid: 17, id: 'p_shared', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_shared', 'plays p_shared (bond) BEFORE borrowck so teammate gets 50% block');

  remoteB.base = { ...remoteB.base, energy: 1, hand: [{ uid: 18, id: 'p_ward', cost: 1, playable: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'skips p_ward when teammate already has 20 block vs 10 incoming dmg');

  // 6) `t_retry` reads live rendered `<b>28</b>` dmg from server `card.text` -> recognizes lethal on 25-HP enemy!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 25, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 19, id: 't_retry', cost: 1, playable: true, text: '造成 <b>28</b> 点伤害。' },
      { uid: 20, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_retry', 'reads server-rendered 28 dmg for t_retry to spot lethal');
  assert.equal(ch.reason, 'KILL ALL', 'labels lethal t_retry as KILL ALL');

  // 7) 3p Co-op Play Advisor exposes `mateRect` & `mateName` when `pal` switch is recommended!
  remoteBv.names = ['Me', 'FerrisDPS', 'TankBro'];
  remoteBv.units = new Map([[-3, { row: { getBoundingClientRect: () => ({ left: 10, top: 200, right: 130, bottom: 240, width: 120, height: 40 }) } }]]);
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 21, id: 'p_power', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 1, 'recommends switching pal to FerrisDPS seat 1');
  assert.equal(ch.mateName, 'FerrisDPS', 'exposes teammate name for Play Advisor ALLY pill');
  assert.equal(ch.mateRect.left, 10, 'exposes party row rect for Play Advisor ALLY pill');

  // 7h. `t_freeze` conserved on tiny 6-dmg chip turn; `t_anchor` still plays on Turn 1 when enemy isn't attacking yet!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 92, maxHp: 92, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } }],
    hand: [{ uid: 22, id: 't_freeze', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'conserves 1-use exhaust t_freeze instead of burning it on 6-dmg chip turn');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff', block: 10 } }],
    hand: [{ uid: 23, id: 't_anchor', cost: 1, playable: true }, { uid: 24, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_anchor', 'plays permanent t_anchor on Turn 1 even when enemy is buffing (incomingDmg=0)');

  // 7i. Hard Mode `x_blame` plays BEFORE `blood`-bugged attacks (`REFLECT DMG`), `x_runs` plays BEFORE attacks when >=2 flaws, and `x_fool` reads live server block!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 8, times: 1 } }],
    hand: [
      { uid: 25, id: 'println', cost: 1, playable: true, bugs: ['blood'] },
      { uid: 26, id: 'x_blame', cost: 0, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_blame', 'plays x_blame BEFORE blood-bugged attack to reflect 2x AoE damage');
  assert.equal(ch.reason, 'REFLECT DMG', 'labels x_blame before self-dmg card as REFLECT DMG');

  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 20, st: { weak: 2, vuln: 2 } },
    hand: [
      { uid: 27, id: 'println', cost: 1, playable: true },
      { uid: 28, id: 'x_runs', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_runs', 'plays x_runs BEFORE attacks when player has >= 2 flaws to discount attacks');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 14, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [
      { uid: 29, id: 'borrowck', cost: 1, playable: true },
      { uid: 30, id: 'x_fool', cost: 1, playable: true, text: '获得 <b>17</b> 点护盾。' },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_fool', 'reads live server-rendered 17 block on x_fool over 5-block borrowck');

  // 7j. Co-op Endless `boost` rule (`mine: 1.25`) scales `remote.js` outgoing damage -> spots 1.25x lethal (`floor(6 * 1.25) = 7`)!
  remoteB.rule = { mine: 1.25 };
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 7, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 31, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'applies Endless boost rule mine=1.25 in RemoteBattle outgoing damage estimation');
  remoteB.rule = {};

  // 7k. Ally shielding intelligence: 3p `p_ward` targets unblocked Seat 2 over already-shielded low-HP Seat 1, labels dying ally rescue as `SAVE ALLY`, and active `bond` passes half-block when self block is already full!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 35, maxHp: 78, block: 30, st: {}, down: false, ended: false, out: false },
      { hp: 16, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 18, times: 1 } }],
    hand: [
      { uid: 32, id: 'println', cost: 1, playable: true },
      { uid: 33, id: 'p_ward', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_ward', 'prioritizes p_ward to save dying teammate');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels lethal ally shield rescue as SAVE ALLY');
  assert.equal(ch.mateSeat, 2, 'targets unblocked dying Seat 2 instead of already-shielded low-HP Seat 1');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 8, st: { bond: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 8, st: { bond: 1 }, down: false, ended: false, out: false },
      { hp: 6, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 8, times: 1 } }],
    hand: [
      { uid: 34, id: 'println', cost: 1, playable: true },
      { uid: 35, id: 't_check', cost: 0, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_check', 'uses non-giftable t_check under active bond to pass half-block to dying teammate even when own block is full');
  assert.equal(ch.reason, 'SHARE BLOCK', 'labels bond block sharing as SHARE BLOCK');

  // 7l. Co-op mid-turn ally energy / card draw AFTER ending turn (`bv.ended === true`):
  //     Auto Battle & Play Advisor detect newly playable actions, click "反悔" (`bv.end()` -> `send('end', { on: false })`),
  //     wait safely for server `ended: false` even across intermediate teammate events, and prevent any un-end ping-pong!
  const prevEndFn = remoteBv.end;
  remoteBv.endBtn = {
    disabled: false,
    getBoundingClientRect: () => ({ left: 820, top: 520, right: 940, bottom: 560, width: 120, height: 40 }),
  };
  remoteBv.end = function () {
    this.endCalls++;
    if (this.ended) {
      this.b.send('end', { on: false });
    } else {
      this.b.send('end', { on: true });
      this.ended = true;
      this.locked = true;
    }
  };
  remoteB.turn = 2;
  remoteB.base = {
    ...remoteB.base,
    turn: 2,
    energy: 0,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 10, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 40, id: 'println', cost: 1, playable: false }],
  };
  remoteBv.ended = false;
  remoteBv.locked = false;
  assert.equal(coopApi.stepAutoBattle(), true, 'ends turn when 0 energy remains');
  assert.equal(remoteBv.ended, true, 'remoteBv is now holding ended=true');
  assert.equal(remoteBv.locked, true, 'remoteBv is locked while holding ended=true');
  // Teammate plays `p_power` giving us +2 energy -> `println` becomes playable while `bv.ended === true`!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 40, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'Play Advisor recommends UNEND when ally grants energy after end turn');
  assert.equal(ch.reason, 'NEW ENERGY', 'labels energy-triggered un-end as NEW ENERGY');
  assert.equal(ch.endRect.left, 820, 'exposes #end button rect for UNEND floating pill');

  const unendSentBefore = sentNet.length;
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle clicks bv.end() to cancel ready (反悔) on ally energy');
  assert.equal(sentNet.length, unendSentBefore + 1, 'sent exactly one un-end frame');
  assert.deepEqual(sentNet.at(-1), { type: 'end', data: { on: false } }, 'sends { on: false } to cancel ready');
  // Intermediate teammate card updates `remoteB.base` BEFORE our `ended: false` arrives -> MUST NOT double-send un-end!
  remoteB.base = { ...remoteB.base, enemies: [{ i: 0, id: 'e0', hp: 82, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }] };
  assert.equal(coopApi.stepAutoBattle(), false, 'waits for bv.ended === false even if teammate event updates remoteB.base');
  assert.equal(sentNet.length, unendSentBefore + 1, 'did not double-send un-end while waiting for ended: false');
  // Server acks `{ type: 'ended', on: false }` -> `hold(false)` unlocks us -> plays `println` immediately!
  remoteBv.ended = false;
  remoteBv.locked = false;
  assert.equal(coopApi.stepAutoBattle(), true, 'immediately plays newly affordable card once server unlocks us');
  assert.equal(sentNet.at(-1).uid, 40, 'played println uid=40 using ally-gifted energy');

  // Defensive fallback: even if server masks `playable: false` while `ended === true`, rising `snap.energy` still triggers UNEND!
  remoteB.turn = 3;
  remoteBv.ended = true;
  remoteBv.locked = true;
  remoteB.base = {
    ...remoteB.base,
    turn: 3,
    energy: 1,
    hand: [{ uid: 41, id: 'println', cost: 1, playable: false }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'defensive probe still detects un-end when server masks playable=false while ended');
  assert.equal(ch.reason, 'NEW ENERGY', 'labels masked-playable energy probe as NEW ENERGY');

  // Ally plays `p_pair` drawing a 0-cost card (`x_free` / `zero_cost`) while energy is 0 -> triggers `UNEND` (`NEW PLAY`)!
  remoteB.base = {
    ...remoteB.base,
    turn: 3,
    energy: 0,
    hand: [{ uid: 42, id: 'zero_cost', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'detects newly drawn 0-cost card from ally p_pair while ended');
  assert.equal(ch.reason, 'NEW PLAY', 'labels 0-cost new draw un-end as NEW PLAY');

  // Anti-ping-pong & safety guards while `bv.ended === true`:
  // 1) Skipped card (`gc` with 0 junk, even with `playable: true`) MUST NOT trigger un-end!
  remoteB.base = { ...remoteB.base, energy: 2, hand: [{ uid: 43, id: 'gc', cost: 1, playable: true }] };
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when only skipped/useless cards (0-junk gc) are playable');

  // 2) `bv.timeup === true` or `bv.endBtn.disabled === true` blocks un-end!
  remoteB.base = { ...remoteB.base, energy: 2, hand: [{ uid: 44, id: 'println', cost: 1, playable: true }] };
  remoteBv.timeup = true;
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when Dark Mode timeup locked the button');
  remoteBv.timeup = false;
  remoteBv.endBtn.disabled = true;
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when endBtn is disabled');
  remoteBv.endBtn.disabled = false;

  // 3) All other alive teammates already ended -> turn is transitioning -> do not un-end!
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
  };
  assert.equal(coopApi.getBattleHint(), null, 'does not un-end once every other alive teammate has already ended');

  // 4) Halted turn (`BattleView.prototype.show` saw `halt` for our seat) -> never un-end!
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
  };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'halt', s: 0, snap: { turn: 3 } });
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when halted earlier on the same turn');
  remoteBv._chaHaltedTurn = -1;

  // 5) Same-state `lastUnendSig` anti-ping-pong guard: if un-end happened at state S and we return to S, do NOT un-end again!
  assert.equal(coopApi.stepAutoBattle(), true, 'un-ends once on turn 3 state S');
  remoteBv.ended = false;
  remoteBv.locked = false;
  // Simulate returning to ended=true with the EXACT SAME `remoteB.base` (e.g. unexpected re-end without state change)
  remoteBv.ended = true;
  remoteBv.locked = true;
  assert.equal(coopApi.stepAutoBattle(), false, 'lastUnendSig guard prevents ping-ponging un-end on identical state');
  // Once ally gives +1 more energy (state changes), un-end works again!
  remoteB.base = { ...remoteB.base, energy: 3 };
  assert.equal(coopApi.getBattleHint().type, 'unend', 'resumes un-ending once state genuinely changes (more energy arrives)');

  // 6) 3p `p_merge` first-card mate targeting & `p_shared` (`bond`) block-card mate targeting!
  remoteB.turn = 4;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.base = {
    ...remoteB.base,
    turn: 4,
    energy: 2,
    mate: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: { merge: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: { merge: 1 }, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 20, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 45, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 1, 'aims 3p pal at active Ferris Seat 1 before first card triggers p_merge (+1E)');

  remoteB.base = {
    ...remoteB.base,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: { bond: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: { bond: 1 }, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 30, st: {}, down: false, ended: false, out: false },
      { hp: 12, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [{ uid: 46, id: 't_keep', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 2, 'aims 3p pal at dying unblocked Seat 2 before non-giftable t_keep passes half-block via p_shared');
  remoteBv.end = prevEndFn;

  // 7m. Co-op Hard Mode bug `boost` & `customs`, Hidden Intents (`nolog` `rule.hide`), and `old`/`php` revive sync!
  // 1) `x_burst` (32 dmg) with `blood` (1.35x -> 43 dmg) spots lethal on 42-HP foe!
  remoteB.turn = 5;
  remoteB.rule = {};
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 42 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 5,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    seats: [{ hp: 50, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'e0', hp: 42, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 50, id: 'x_burst', cost: 2, playable: true, bugs: ['blood'] }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'remote.js applies blood 1.35x boost (32->43 dmg) to spot 42-HP lethal');

  // 2) `x_jab` (16 dmg) with `customs` (1.2x -> 19, minus 5 other cards in hand = 14 dmg) does NOT falsely claim lethal on 16-HP foe!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 16, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 51, id: 'x_jab', cost: 1, playable: true, bugs: ['customs'] },
      { uid: 52, id: 'println', cost: 1, playable: false },
      { uid: 53, id: 'println', cost: 1, playable: false },
      { uid: 54, id: 'println', cost: 1, playable: false },
      { uid: 55, id: 'println', cost: 1, playable: false },
      { uid: 56, id: 'println', cost: 1, playable: false },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'remote.js applies customs hand penalty (19-5=14 < 16 HP) instead of false lethal');

  // 3) Co-op Hidden Intents (`nolog` rule `hide: true`, server omits `intent.dmg`): estimates conservative threat -> plays `t_cover` block at low HP!
  remoteB.rule = { hide: true };
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 12, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'unknown', name: 'undefined' } }],
    hand: [
      { uid: 57, id: 'println', cost: 1, playable: true },
      { uid: 58, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'blocks defensively under Co-op nolog hidden intents instead of assuming 0 incoming dmg');
  remoteB.rule = {};

  // 4) Co-op `php` / Endless `old` affix (`def.revive`): `BattleView.prototype.show` `revive` sets `revived=true, again=true` -> spots 2nd-life lethal!
  remoteB.enemies = [{ i: 0, id: 'php', def: { revive: () => 20 }, alive: true, hp: 5, revived: false, again: false }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'php', hp: 5, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 59, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'unrevived php/old-affix enemy is NOT labeled KILL ALL on 1st life');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'revive', i: 0 });
  assert.equal(remoteB.enemies[0].revived, true, 'revive event marks co-op enemy revived=true');
  assert.equal(remoteB.enemies[0].again, true, 'revive event marks co-op enemy again=true');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after revive event, co-op php/old-affix enemy spots true 2nd-life KILL ALL');

  // 5) `rgb` relic already lives in `player.st.pride` via `unpack()` -> `remote.js` must NOT double-count +2 dmg!
  remoteBv.run.relics = ['rgb'];
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 9 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: { pride: 2 } },
    enemies: [{ i: 0, id: 'e0', hp: 9, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 60, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'does not double-count rgb relic (+2 already in pride:2 -> 6+2=8 < 9 HP)');
  remoteBv.run.relics = [];

  // 7n. V7 Co-op `b.to` shield-gifting (`O9`) & stale `b.to` residue clearing:
  // 1) Stale `remoteB.to = 2` (from a prior manual drag) MUST be cleared to `undefined` on normal attack play!
  remoteB.turn = 6;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.to = 2;
  remoteB.base = {
    ...remoteB.base,
    turn: 6,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 61, id: 'println', cost: 1, playable: true }],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'plays normal attack while stale remoteB.to was set');
  assert.equal(sentNet.at(-1).to, undefined, 'clears stale remoteB.to before normal play so manual drag never leaks');
  assert.equal(remoteB.to, undefined, 'keeps remoteB.to cleared after play');

  // 2) 2p Co-op (`many = false`): gifts `borrowck` directly to dying Seat 1 via `to: 1` (`SAVE ALLY`) + exposes 2p `mateTargetRect`!
  remoteBv.many = false;
  remoteBv.units = new Map([[-3, { rect: { x: 240, y: 420, w: 110, h: 130, top: 290 } }]]);
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 12, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [
      { uid: 62, id: 'println', cost: 1, playable: true },
      { uid: 63, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', '2p Co-op chooses giftable borrowck to save dying Seat 1');
  assert.equal(ch.giveAlly, true, 'flags borrowck play as V7 direct shield gift (giveAlly=true)');
  assert.equal(ch.toSeat, 1, 'targets Seat 1 via toSeat=1 in 2p co-op');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels lethal shield gift as SAVE ALLY');
  assert.equal(ch.mateTargetRect.cx, 240, 'exposes 2p ally unit target rect for Play Advisor GIVE SHIELD pill');
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle executes 2p shield gift');
  assert.equal(sentNet.at(-1).uid, 63, 'played borrowck uid=63');
  assert.equal(sentNet.at(-1).to, 1, 'sent to: 1 to gift full block directly to Seat 1');
  assert.equal(remoteB.to, undefined, 'cleared remoteB.to immediately after shield gift');

  // 3) 3p Co-op emergency save even when player has non-lethal needBlock (50 HP vs 12 dmg), while Seat 2 is dying (10 HP vs 12 dmg)!
  remoteBv.many = true;
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 10, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 64, id: 't_rock', cost: 2, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, true, 'spares t_rock to save dying Seat 2 when own HP (50) safely tanks 12 dmg');
  assert.equal(ch.toSeat, 2, 'gifts t_rock to dying Seat 2 (not already-shielded Seat 1)');

  // 4) Tank with active `cover` keeps `t_rock` on SELF (`giveAlly: false`) because `cover` already shields everyone!
  remoteB.base = {
    ...remoteB.base,
    player: { hp: 50, maxHp: 92, block: 0, st: { cover: 1 } },
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, false, 'Tank with active cover keeps t_rock on SELF instead of gifting');
  assert.equal(ch.toSeat, -1, 'does not set toSeat when keeping block for Tank cover');

  // 5) V7 `D9` card (`p_ward`) atomically passes `to: mateSeat` in `play` AND keeps mate target highlighted while dragging!
  remoteBv.units = new Map([
    [-4, { row: { getBoundingClientRect: () => ({ left: 14, top: 220, right: 150, bottom: 266, width: 136, height: 46 }) } }],
  ]);
  remoteBv.names = ['Me', 'Ferris', 'Tank'];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    hand: [{ uid: 65, id: 'p_ward', cost: 1, playable: true }],
  };
  remoteBv.drag = { uid: 65 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.dragging, true, 'detects active drag on V7 D9 card p_ward');
  assert.equal(ch.toSeat, 2, 'keeps target Seat 2 while manually dragging p_ward even when base.mate is already 2');
  assert.equal(ch.mateRect.left, 14, 'exposes Seat 2 party row rect while dragging p_ward');
  remoteBv.drag = null;
  remoteB.base = { ...remoteB.base, mate: 1 };
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle plays p_ward');
  assert.equal(sentNet.at(-1).uid, 65, 'played p_ward uid=65');
  assert.equal(sentNet.at(-1).to, 2, 'passes atomic to: 2 on V7 D9 card p_ward');

  // 6) `p_shared` sequencing delay does NOT override gifting `borrowck` (`SAVE ALLY`) to save a dying teammate on 1 energy!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 8, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 66, id: 'p_shared', cost: 1, playable: true },
      { uid: 67, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', 'gifts borrowck to save dying ally instead of spending last energy on p_shared');
  assert.equal(ch.giveAlly, true, 'borrowck save beats p_shared as a direct shield gift');

  // 7) End-of-turn self-damage (`nightly` + `debt` in hand) safety: never gift away own needed block if `playerHp - endTurnSelfDmg <= needBlock + 10`!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 32, maxHp: 62, block: 0, st: { nightly: 1 } },
    seats: [
      { hp: 32, maxHp: 62, block: 0, st: { nightly: 1 }, down: false, ended: false, out: false },
      { hp: 8, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [
      { uid: 68, id: 't_rock', cost: 2, playable: true },
      { uid: 69, id: 'debt', cost: 1, playable: false },
      { uid: 70, id: 'debt', cost: 1, playable: false },
      { uid: 71, id: 'debt', cost: 1, playable: false },
      { uid: 72, id: 'debt', cost: 1, playable: false },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, false, 'keeps t_rock on SELF when nightly+debt self-dmg + incoming dmg would drop own HP into danger');

  // 7o. Co-op Dark Mode (`madindie` babble / `p_degrade` / `dk_reboot` / `p_ward` / `fork_upstream` on empty server piles):
  // 1) Masked `p_degrade` plays even on non-attacking boss turn (`incomingDmg === 0`), while `dk_slop` stays strictly skipped!
  remoteB.turn = 7;
  remoteB.enemies = [{ i: 0, id: 'madindie', def: {}, alive: true, hp: 180 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 7,
    energy: 1,
    draw: 10,
    discard: 5,
    player: { hp: 60, maxHp: 62, block: 6, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 6, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'madindie', hp: 180, maxHp: 210, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [
      { uid: 73, id: 'dk_slop', cost: 0, playable: true, mask: true },
      { uid: 74, id: 'p_degrade', cost: 1, playable: true, mask: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_degrade', 'plays masked permanent -pride p_degrade even when boss is not attacking this turn');

  remoteB.base = { ...remoteB.base, hand: [{ uid: 73, id: 'dk_slop', cost: 0, playable: true, mask: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'strictly skips masked 0-cost dk_slop (would halt entire turn)');

  // 2) Co-op `dk_reboot` at 1E uses `run.deck` for `hasZeroCostInDeck` even though `b.draw_` & `b.discard` are empty arrays!
  remoteBv.run.deck = [{ id: 'println' }, { id: 'dk_torch' }, { id: 'dk_reboot' }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    draw: 12,
    discard: 6,
    hand: [
      { uid: 75, id: 'dk_reboot', cost: 1, playable: true },
      { uid: 76, id: 'p_ward', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_reboot', 'plays dk_reboot at 1E in Co-op by detecting 0-cost dk_torch inside run.deck');

  // 3) Co-op `p_ward` feeds un-ended Tank / `zero` / `keepb` ally even when `incomingDmg === 0`, and targets Tank seat!
  remoteBv.many = true;
  remoteBv.classes = ['priest', 'ferris', 'tank'];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    seats: [
      { hp: 60, maxHp: 62, block: 6, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 10, st: { zero: 5 }, down: false, ended: false, out: false },
    ],
    hand: [{ uid: 77, id: 'p_ward', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_ward', 'plays p_ward on non-attacking turn when Tank teammate has active zero / is un-ended');
  assert.equal(ch.toSeat, 2, 'targets Tank seat 2 with active zero instead of ended Ferris seat 1');

  // 4) Co-op `fork_upstream` checks `snap.discard > 0` instead of empty `b.discard` array!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    discard: 5,
    hand: [{ uid: 78, id: 'fork_upstream', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'fork_upstream', 'plays fork_upstream in Co-op when snap.discard > 0 despite empty b.discard array');

  // 7p. Deep Co-op sync (`enemy.key`, `keyboard`/`usb`/`duck`, `wave.last`, `U9` subclass `crack`/`svelte`,
  //     per-seat `vuln` incoming damage, Tank cover surplus) & card-skip fixes (`dk_reboot` last card, `p_canary`, `dk_torch`/`dk_strobe`, `dk_tape`, `inj_err`):
  // 1) `enemy.key` reverse-lookup restores Co-op Ultraman `s_plug` (`UNPLUG`) & Omega P2 `d_catch` (`DODGE HIT`)!
  remoteB.turn = 8;
  remoteB.rule = {};
  remoteB.enemies = [{ i: 0, id: 'ultraman', def: { ultra: true, moves: { raise: { name: '新一轮融资' } } }, alive: true, hp: 999 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 8,
    energy: 1,
    val: { v: 60, start: 100, coup: false },
    player: { hp: 60, maxHp: 62, block: 0, st: {} },
    seats: [{ hp: 60, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, st: {}, alive: true, intent: { kind: 'buff', name: '新一轮融资' } }],
    hand: [
      { uid: 80, id: 's_plug', cost: 0, playable: true },
      { uid: 81, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 's_plug', 'Co-op enemy.key reverse-lookup triggers s_plug against Ultraman raise');
  assert.equal(ch.reason, 'UNPLUG', 'labels Co-op Ultraman raise counter as UNPLUG');

  remoteB.enemies = [{ i: 0, id: 'omega', def: { omega: true, moves: { free: { name: '释放内存' } } }, alive: true, hp: 500 }];
  remoteB.base = {
    ...remoteB.base,
    val: null,
    enemies: [{ i: 0, id: 'omega', hp: 500, maxHp: 500, block: 0, st: {}, alive: true, intent: { kind: 'atk', name: '释放内存', dmg: 999, times: 1 } }],
    hand: [
      { uid: 82, id: 'd_catch', cost: 1, playable: true },
      { uid: 83, id: 'println', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'd_catch', 'Co-op enemy.key reverse-lookup triggers d_catch against Omega Phase 2 free');
  assert.equal(ch.reason, 'DODGE HIT', 'labels Co-op Omega Phase 2 counter as DODGE HIT');

  // 2) `keyboard` (+8 dmg on 1st attack) & `_chaKeyed` tracking via `play`+`played`; `usb` used from live hand; `duck` per-turn `_chaTabbedTurn`!
  remoteBv.run.relics = ['keyboard'];
  remoteBv.run.cls = 'priest';
  remoteBv._chaKeyed = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 14 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 14, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 84, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'Co-op keyboard relic adds +8 dmg on 1st attack (6+8=14) to spot KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 84, id: 'println', kind: 'attack', s: 0 });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 84, s: 0 });
  assert.equal(remoteBv._chaKeyed, true, 'marks _chaKeyed=true after own attack resolves via play+played');
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'after _chaKeyed=true, println deals 6 < 14 and no longer claims KILL ALL');

  remoteBv.run.relics = ['usb'];
  remoteBv._chaUsbUsed = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [
      { uid: 85, id: 'x_burst', cost: 2, playable: true },
      { uid: 86, id: 'asm', cost: 3, playable: true },
    ],
  };
  const adaptedUsb = adaptBattle(
    { CARDS: coopCards, STATE: coopState },
    remoteBv,
    remoteB,
    0
  );
  assert.equal(adaptedUsb.flags.usb, true, 'derives flags.usb=true from live hand when 2-cost x_burst already costs 2');

  remoteBv.run.relics = ['duck'];
  remoteBv._chaTabbedTurn = -1;
  remoteB.base = {
    ...remoteB.base,
    turn: 8,
    energy: 0,
    tab: { n: 2, last: 'x_burst', ok: true, gen: false },
    hand: [],
  };
  coopCards.x_burst.name = 'x_burst';
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'SAFE REPLAY', '1st Co-op Tab with duck relic is SAFE REPLAY');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'tab', s: 0, snap: { turn: 8 } });
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'TAB REPLAY', '2nd Co-op Tab on same turn clears duck SAFE REPLAY via _chaTabbedTurn');
  remoteB.base = { ...remoteB.base, turn: 9 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'SAFE REPLAY', 'duck SAFE REPLAY resets cleanly on next turn 9');
  remoteBv.run.relics = [];
  remoteB.base.tab = null;

  // 3) Co-op `wave` (`ev.walk && ev.last`) clears dummy `rule.waves: [1]` on NG+ Slay final wave (`KILL ALL`), while normal Dark Evac enters `lastStand()`!
  remoteBv._chaWaveLast = false;
  remoteBv._chaRescued = false;
  remoteBv.run.dark = { ng: true, slay: true, light: 100 };
  remoteB.rule = { waves: [1] };
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 5 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 9,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 5, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 87, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'CLEAR WAVE', 'before final wave event, Co-op evacuation labels kill as CLEAR WAVE');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'wave', walk: true, last: true, n: 3 });
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after wave(last:true) on Co-op NG+ Slay final wave, spots true KILL ALL');
  remoteBv.run.dark = { ng: false, slay: false, light: 100 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'CLEAR WAVE', 'on normal Co-op Dark Evac final wave (lastStand horde), keeps CLEAR WAVE until rescue');
  remoteBv.run.dark = null;
  remoteB.rule = {};
  remoteBv._chaWaveLast = false;

  // 4) 3-4p `U9` subclass `show()` hook intercepts teammate `crack` (`wrapper.naked` 1.5x) & `hit` (`svelte.slim=false`) even when subclass skips `super.show`!
  const subBv = Object.assign(new CoopSubBattleView(), remoteBv);
  subBv.me = 0;
  subBv.b = remoteB;
  CoopBattleViewProto.prototype.render.call(subBv);
  remoteB.enemies = [{ i: 0, id: 'zb_wrapper', def: {}, alive: true, hp: 9 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'zb_wrapper', hp: 9, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 88, id: 'println', cost: 1, playable: true }],
  };
  coopState.bv = subBv;
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'un-cracked zb_wrapper takes 6 < 9 HP');
  subBv.show({ type: 'crack', i: 0, s: 1 });
  assert.equal(remoteB.enemies[0].naked, true, 'U9 subclass hook catches teammate crack event even when brief() skips super.show');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'cracked zb_wrapper (naked=true -> 6*1.5=9) spots Co-op KILL ALL');

  remoteB.enemies = [{ i: 0, id: 'svelte', def: {}, alive: true, hp: 6 }];
  remoteB.base = {
    ...remoteB.base,
    enemies: [{ i: 0, id: 'svelte', hp: 6, maxHp: 36, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 89, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'fresh svelte (slim=true -> 1 dmg) does NOT falsely claim KILL ALL');
  subBv.show({ type: 'hit', i: 0, s: 1, n: 1 });
  assert.equal(remoteB.enemies[0].slim, false, 'teammate hit clears svelte.slim via U9 subclass hook');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after teammate peels svelte.slim, println (6 dmg) spots KILL ALL');
  coopState.bv = remoteBv;

  // 5) Per-seat `vuln` incoming damage + `t_freeze` saving vuln ally + Tank cover surplus!
  remoteBv.many = true;
  remoteBv.classes = ['priest', 'ferris', 'tank'];
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 18, maxHp: 78, block: 0, st: { vuln: 2 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 90, id: 'println', cost: 1, playable: true },
      { uid: 91, id: 'dk_tape', cost: 1, playable: true, wear: 3 },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_tape', 'per-seat vuln calc (14*1.5=21 >= 18 HP) lets wear skill dk_tape save dying vuln Ferris');
  assert.equal(ch.giveAlly, true, 'gifts dk_tape directly to dying vuln Ferris Seat 1');
  assert.equal(ch.toSeat, 1, 'targets vuln Ferris Seat 1');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels vuln-ally emergency shield gift as SAVE ALLY');

  // `t_freeze` plays when vuln teammate faces lethal even if own `incomingDmg` is only 10 (< 12) and own `needBlock` is 0!
  remoteB.base = {
    ...remoteB.base,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 14, maxHp: 78, block: 0, st: { vuln: 2 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 92, id: 't_freeze', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_freeze', 'plays t_freeze to save vuln teammate (10*1.5=15 >= 14 HP) even when own incoming is 10');

  // Tank Cover Surplus: when Tank Seat 2 has `cover: 1`, `block: 50`, `ended: true` vs 14 dmg, Ferris Seat 0 plays `println` instead of wasting energy on `borrowck`!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 78, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 60, maxHp: 62, block: 14, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 50, st: { cover: 1 }, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 93, id: 'println', cost: 1, playable: true },
      { uid: 94, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'println', 'attacks instead of over-blocking when covering Tank teammate has 36 surplus shield');

  // 6) Card-skip fixes: sole `dk_reboot+`, `p_canary` when mates ended, `dk_torch`/`dk_strobe` for un-ended teammates, `inj_err` on buff turn, & `seats` in `buildRemoteStateSig`!
  remoteB.base = {
    ...remoteB.base,
    energy: 0,
    draw: 8,
    discard: 4,
    player: { hp: 60, maxHp: 62, block: 10, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [{ uid: 95, id: 'dk_reboot', up: true, cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_reboot', 'plays 0-cost dk_reboot+ even as the sole card in hand (draws 2 cards)');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    hand: [{ uid: 96, id: 'p_canary', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_canary', 'plays p_canary even when all teammates ended turn (macro persists to next turn)');
  assert.equal(ch.toSeat, 1, 'targets Ferris Seat 1 over Tank Seat 2 for persistent p_canary macro');

  remoteBv.run.dark = { slay: false, light: 60 };
  remoteB.base = {
    ...remoteB.base,
    energy: 0,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 97, id: 'dk_torch', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_torch', 'plays 0-cost dk_torch at 0E in Co-op when un-ended teammate can exploit 1.5x vuln');

  remoteB.base = {
    ...remoteB.base,
    hand: [{ uid: 98, id: 'dk_strobe', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_strobe', 'plays 0-cost dk_strobe at 0E in Co-op when un-ended teammate can exploit AoE 1.5x vuln');
  remoteBv.run.dark = null;

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    hand: [{ uid: 99, id: 'inj_err', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'inj_err', 'plays multi-turn inj_err on healthy boss non-attacking turn');

  // Teammate drops `down: true` AFTER we already un-ended once on same hand/energy/enemies -> `seatSig` triggers new un-end for `p_restore`!
  remoteB.turn = 10;
  remoteBv.ended = true;
  remoteBv.locked = true;
  remoteBv.end = function () { this.endCalls++; this.ended = !this.ended; this.locked = this.ended; };
  remoteB.base = {
    ...remoteB.base,
    turn: 10,
    energy: 2,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 50, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    hand: [{ uid: 100, id: 'p_restore', cost: 2, playable: true }],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'un-ends once when teammate has missing HP for p_restore');
  remoteBv.ended = true;
  remoteBv.locked = true;
  assert.equal(coopApi.stepAutoBattle(), false, 'same seat+hand state blocked by lastUnendSig');
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 0, maxHp: 78, block: 0, st: {}, down: true, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
  };
  assert.equal(coopApi.getBattleHint().type, 'unend', 'seatSig change when teammate falls down allows un-ending again to revive');
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteBv.end = prevEndFn;

  // 8) Class-aware Co-op Deck Advisor (`ferris` multi-hit +2/hit, `tank` removes `println` & loves `bodhi`, `badge` team vuln)
  const upCoop = coopApi.evaluatePicks('upgrade', [{ id: 'p_ward' }, { id: 'p_power' }, { id: 'p_review' }]);
  assert.ok(upCoop.results[0].tag.includes('Block'), 'recognizes p_ward +mb block upgrade');
  assert.ok(upCoop.results[1].tag.includes('Energy'), 'recognizes p_power +me energy upgrade');
  assert.ok(upCoop.results[2].tag.includes('Ally Atk') || upCoop.results[2].tag.includes('Dmg'), 'recognizes p_review +boost upgrade');

  coopState.run.cls = 'ferris';
  const ferrisPick = coopApi.evaluatePicks('card', [{ id: 'iter' }, { id: 'println' }]);
  assert.ok(ferrisPick.results[0].reasons.includes('Ferris +2/Hit'), 'boosts multi-hit iter for ferris (+2/hit passive)');

  coopState.run.cls = 'tank';
  coopState.run.deck = [{ id: 'println' }, { id: 'borrowck' }, { id: 't_cover' }, { id: 't_slam' }];
  const tankRelics = coopApi.evaluatePicks('relic', ['bodhi', 'badge']);
  assert.ok(tankRelics.results[0].reasons.includes('Tank Block'), 'boosts passive-block bodhi on Tank class');
  assert.ok(tankRelics.results[1].reasons.includes('Team 1.5x Vuln'), 'boosts badge as Team 1.5x Vuln in co-op');
  const tankRm = coopApi.evaluatePicks('remove', [{ id: 'println' }, { id: 'borrowck' }]);
  assert.equal(tankRm.best.id, 'println', 'recommends Tank removes basic println over borrowck');

  // 7q. Co-op Chapter 3 `RemoteBattle` sync (`liq` outgoing dmg, `landing` spcx revive, `front` claw headline, `check` facts)
  remoteB.turn = 11;
  remoteBv.run.ch = 3;
  remoteBv.run.cls = 'priest';
  remoteBv._chaFront = null;
  remoteBv._chaFacts = 0;
  remoteB.enemies = [{ i: 0, id: 'spcx', def: { revive: () => 20 }, alive: true, hp: 10, landed: false }];
  remoteB.base = {
    ...remoteB.base,
    turn: 11,
    energy: 1,
    lev: { n: 1, on: 0, ok: true },
    player: { hp: 60, maxHp: 62, block: 20, st: { liq: 4 } },
    seats: [{ hp: 60, maxHp: 62, block: 20, st: { liq: 4 }, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'spcx', hp: 10, maxHp: 70, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 101, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'un-landed Co-op spcx revives via booster so 1st kill is not KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'landing', i: 0 });
  assert.equal(remoteB.enemies[0].landed, true, 'landing event marks Co-op spcx landed=true');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'Co-op remote.js adds player.st.liq (+4 -> 6+4=10) to spot 10-HP spcx KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'front', key: 'claw' });
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'Co-op front=claw headline halves attack base dmg (6->3, +4 liq = 7 < 10)');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'front', key: null });
  remoteBv.run.ch = 1;
  remoteB.base.lev = null;

  // 7r. Co-op Alameda real-time mirror (`rawB.mirror` / `bv.live` object), seat-owned bets, `mirror.fore`, & Co-op Dash walking guard!
  remoteB.turn = 12;
  remoteBv.run.ch = 3;
  remoteB.rule = { live: true };
  remoteB.enemies = [];
  remoteB.mirror = {
    p: 105,
    her: { side: 1, liq: 95 },
    bets: [
      { side: 1, entry: 100, s: 1 }, // Teammate seat 1's winning bet (NOT ours!)
      { side: -1, entry: 100, s: 0 }, // Our seat 0's losing bet
    ],
    mode: { key: 'make', dir: 1 },
    fx: { news: 5 },
    fore: [[1, 94]],
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  remoteBv.live = { on: false, walking: false, L: remoteB.mirror };
  remoteB.base = {
    ...remoteB.base,
    turn: 12,
    energy: 2,
    enemies: [],
    hand: [
      { uid: 102, id: 'tr_take', cost: 0, playable: true },
      { uid: 103, id: 'tr_up', cost: 1, playable: true },
      { uid: 104, id: 'tr_down', cost: 1, playable: true },
    ],
  };
  assert.equal(coopApi.getBattleHint(), null, 'Co-op Alameda waits while bv.live.on is false (intro cutscene)');
  remoteBv.live = { on: true, walking: true, L: remoteB.mirror };
  assert.equal(coopApi.getBattleHint(), null, 'Co-op Dash/Live waits while bv.live.walking is true');
  remoteBv.live = { on: true, walking: false, L: remoteB.mirror };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'tr_down', 'Co-op Alameda ignores teammate winning bet for tr_take and follows mirror.fore (105->94) for tr_down');
  remoteB.mirror.bets = [{ side: 1, entry: 100, s: 0 }];
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'tr_take', 'Co-op Alameda fires tr_take immediately when own seat-0 bet is winning with 0 enemies');
  assert.equal(ch.reason, 'TAKE PROFIT', 'labels Co-op Alameda cashout as TAKE PROFIT');
  remoteB.mirror = null;
  remoteB.rule = {};
  remoteBv.live = true;
  remoteBv.run.ch = 1;

  // 7s. Per-seat Ch3 `margin` (2x dmg) incoming calculation + `seatSig` un-end when ally pulls lever!
  remoteB.turn = 13;
  remoteBv.run.ch = 3;
  remoteBv.many = true;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 13,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 18, maxHp: 78, block: 0, st: { margin: 1 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 105, id: 'println', cost: 1, playable: true },
      { uid: 106, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', 'per-seat Ch3 margin (10*2=20 >= 18 HP) triggers shield gift to levered ally');
  assert.equal(ch.giveAlly, true, 'gifts borrowck directly to levered Seat 1');
  assert.equal(ch.toSeat, 1, 'targets levered Seat 1');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels levered-ally emergency save as SAVE ALLY');
  remoteBv.run.ch = 1;

  // 7t. Chapter 3 Hard Mode (`ops`) Co-op adapter: disables Ch3 lever scaling (`adapted.ch3 === false`),
  //     handles `card.urge` FTT card as `BUY FTT` (`targetIdx: -1`), and tracks `bv._chaHitsTurn` for `op_four` 3x & `op_chain`!
  coopCards.op_chain = { id: 'op_chain', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 7 } };
  remoteBv.run.ch = 3;
  remoteBv.run.ops = { deaths: 0 };
  remoteBv._chaHitsTurn = 3;
  remoteB.turn = 14;
  remoteB.base = {
    ...remoteB.base,
    turn: 14,
    energy: 1,
    lev: null,
    player: { hp: 50, maxHp: 62, block: 0, st: { four: 4 } },
    seats: [{ hp: 50, maxHp: 62, block: 0, st: { four: 4 }, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 107, id: 'op_chain', cost: 1, playable: true }],
  };
  const opsAdapted = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3);
  assert.equal(opsAdapted.ch3, false, 'Co-op ops mode disables Ch3 lever scaling (adapted.ch3 === false)');
  assert.equal(opsAdapted.outgoing(10), 30, 'Co-op ops adapter applies op_four 3x multiplier when _chaHitsTurn + 1 === four');
  assert.equal(opsAdapted.nums(opsAdapted.hand[0]).times, 4, 'Co-op ops adapter scales op_chain times = 1 + _chaHitsTurn');
  remoteB.base.hand = [{ uid: 108, id: 'op_chain', cost: 0, urge: 1, playable: true }];
  remoteB.base.energy = 0;
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'op_chain', 'Co-op ops battle plays remaining 0E FTT urge card before endTurn');
  assert.equal(ch.reason, 'BUY FTT', 'Co-op ops labels FTT urge play as BUY FTT');
  assert.equal(ch.targetIdx, -1, 'Co-op ops FTT urge play targets self (-1)');

  // Co-op 3-player `sniper` flinch threshold scales via `heads(12, 0.5) = 24`: single 18-dmg `op_heavy` does NOT falsely label `FLINCH SNIPER`!
  coopCards.op_heavy = { id: 'op_heavy', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 18 }, up: { dmg: 24 } };
  remoteB.base = {
    ...remoteB.base,
    turn: 15,
    energy: 2,
    lev: null,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'sniper', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, key: 'shot', intent: { kind: 'atk', dmg: 24, times: 1 } }],
    hand: [{ uid: 109, id: 'op_heavy', cost: 2, playable: true }],
  };
  remoteB.enemies = [{ i: 0, id: 'sniper', def: { moves: { shot: { name: '狙击' } } }, alive: true, hp: 50, key: 'shot', took: 0 }];
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'FLINCH SNIPER', 'Co-op 3-player sniper requires 24 dmg (heads(12, 0.5)), so 18-dmg op_heavy does NOT falsely claim FLINCH SNIPER');

  // V12 `EV.round()` resets `flags.hits = flags.again = 0` on every turn/beat (including realtime `dash`),
  // and Co-op `op_order` kill sets `adapted.flags.again = 1` for the rest of that turn!
  remoteBv._chaHitsTurn = 3;
  remoteB.rule = { dash: true };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 16 } });
  assert.equal(remoteBv._chaHitsTurn, 0, 'V12 realtime dash turn event resets bv._chaHitsTurn to 0');
  remoteB.rule = {};
  remoteB.turn = 17;
  remoteB.base.turn = 17;
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', id: 'op_order', kind: 'attack', uid: 201, snap: { turn: 17 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'die', i: 0, snap: { turn: 17 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 201, snap: { turn: 17 } });
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).flags.again, 1, 'Co-op op_order kill marks flags.again=1 for current turn');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 18 } });
  remoteB.turn = 18;
  remoteB.base.turn = 18;
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).flags.again, 0, 'Next turn resets Co-op flags.again back to 0');

  // Co-op `mysql` `scan` tracking via `hooks.js` (`hit` accumulates, >=26 cuts to -999, `s1` resets to 0)!
  remoteB.enemies = [{ i: 0, id: 'mysql', def: { moves: { s1: { name: '全表扫描' }, cut: { name: '连接中断' } } }, alive: true, hp: 70, scan: 0 }];
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 0, n: 18 });
  assert.equal(remoteB.enemies[0].scan, 18, 'Co-op mysql hit event accumulates foe.scan');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 0, n: 10 });
  assert.equal(remoteB.enemies[0].scan, -999, 'Co-op mysql scan >= 26 marks cut (-999)');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 19, enemies: [{ i: 0, intent: { name: '全表扫描' } }] } });
  assert.equal(remoteB.enemies[0].scan, 0, 'Co-op mysql s1 intent resets foe.scan back to 0');

  // Co-op Ch3 `whitepaper` (`flags.paper`), `fc_seen` (`flags.seen`), `adblock` (`flags.blocked`), and draw/discard fake & junk tracking (`fc_retract`, `gc`)!
  coopCards.fc_seen = { id: 'fc_seen', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'check', kw: [], n: { block: 6 }, up: { block: 10 } };
  coopCards.fc_retract = { id: 'fc_retract', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'check', kw: ['exhaust'], n: {}, up: { cost: 0 } };
  coopCards.fn_zero = { id: 'fn_zero', ch: 3, fake: true, type: 'skill', target: 'self', cost: 1, rarity: 'fake', school: 'fake', kw: ['exhaust'], n: { hurt: 4 } };
  coopCards.leakmem = { id: 'leakmem', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} };
  delete remoteBv.run.ops;
  remoteBv.run.ch = 3;
  remoteBv.run.relics = ['whitepaper', 'adblock'];
  remoteB.turn = 20;
  remoteB.base = {
    ...remoteB.base,
    turn: 20,
    energy: 2,
    draw: 4,
    discard: 2,
    lev: { n: 1, on: 0, ok: true },
    player: { hp: 60, maxHp: 75, block: 0, st: {} },
    seats: [{ hp: 60, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'stale', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 210, id: 'fc_retract', cost: 1, playable: true }],
  };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'lever', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', id: 'fc_seen', kind: 'skill', uid: 209, snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'ignored', id: 'fn_zero', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'add', id: 'fn_zero', pile: 'draw', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'add', id: 'leakmem', pile: 'discard', snap: { turn: 20 } });
  const ch3CoopAd = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3);
  assert.equal(ch3CoopAd.flags.paper, true, 'Co-op lever event marks whitepaper flags.paper=true');
  assert.equal(ch3CoopAd.flags.seen, true, 'Co-op fc_seen play marks flags.seen=true for current turn');
  assert.equal(ch3CoopAd.flags.blocked, true, 'Co-op ignored fake event marks adblock flags.blocked=true for current turn');
  assert.equal(ch3CoopAd.fakeCount, 1, 'Co-op tracks mid-battle added fake news in draw/discard for fc_retract');
  assert.equal(ch3CoopAd.trackedJunkCount, 1, 'Co-op tracks mid-battle added junk in draw/discard for gc');
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'fc_retract', 'Co-op plays fc_retract when fake news was added to draw pile even with 0 fakes in hand');
  remoteB.base.hand = [{ uid: 211, id: 'gc', cost: 1, playable: true }];
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'gc', 'Co-op plays gc when mid-battle leakmem was added to discard even with 0 junk in hand');
  remoteBv.run.relics = [];
  remoteBv._chaWhitepaperUsed = false;
  remoteBv._chaSeenTurn = null;
  remoteBv._chaAdblockTurn = null;
  remoteBv._chaFakeCount = 0;
  remoteBv._chaJunkCount = 0;

  // Co-op real-time dash (`rule.dash` + `jV` enemy `cd` sync): preserves `baseEnemy.cd` through `adaptBattle` and focuses soonest attacker!
  remoteB.rule = { dash: true, run: { hand: 5 } };
  remoteB.enemies = [
    { i: 0, id: 'guard', alive: true, hp: 20, cd: 9.0, cd0: 11.0, def: {} },
    { i: 1, id: 'guard', alive: true, hp: 20, cd: 1.1, cd0: 11.0, def: {} },
  ];
  remoteB.base = {
    ...remoteB.base,
    turn: 21,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [{ hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [
      { i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } },
      { i: 1, id: 'guard', hp: 20, maxHp: 20, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } },
    ],
    hand: [{ uid: 215, id: 'println', cost: 1, playable: true }],
  };
  const dashCoopAd = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 0);
  assert.equal(dashCoopAd.enemies[1].cd, 1.1, 'Co-op adaptBattle preserves live jV enemy countdown cd');
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 1, 'Co-op real-time dash targets soonest-attacking enemy (cd=1.1s) over slower enemy (cd=9.0s)');
  remoteB.rule = {};

  delete remoteBv.run.ops;
  remoteBv.run.ch = 1;
  remoteBv._chaHitsTurn = 0;

  // Leaving co-op restores solo mode cleanly
  onlineState.room = null;
  coopState.run = { hp: 62, maxHp: 62, gold: 40, deck: [], relics: [] };
  coopState.bv = null;
  assert.equal(coopApi.getState().isOnline, false, 'returns to solo mode after leaving co-op room');
  coopApi.applySpeed(3);
  assert.equal(coopSpeeds[0], 3, 'restores custom game speed after leaving co-op');

  console.log('  [PASS] all 205 Online Co-op Safe Mode & RemoteBattle AI assertions passed!');
}

console.log('\nALL TESTS PASSED.');
