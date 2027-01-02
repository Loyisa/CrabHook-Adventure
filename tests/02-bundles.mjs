import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { resolveSplitEntry, patchGameCode } from '../src/loader/patcher.js';

const bundleDir = process.env.CRABHOOK_BUNDLE_DIR || '';

export async function run() {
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
const v19IndexPath = bundleDir ? path.join(bundleDir, 'index-v19.js') : '';
const v19GamePath = bundleDir ? path.join(bundleDir, 'game-v19.js') : '';
const v18IndexPath = bundleDir ? path.join(bundleDir, 'index-v18.js') : '';
const v18GamePath = bundleDir ? path.join(bundleDir, 'game-v18.js') : '';
const v17IndexPath = bundleDir ? path.join(bundleDir, 'index-v17.js') : '';
const v17GamePath = bundleDir ? path.join(bundleDir, 'game-v17.js') : '';
const v16IndexPath = bundleDir ? path.join(bundleDir, 'index-v16.js') : '';
const v16GamePath = bundleDir ? path.join(bundleDir, 'game-v16.js') : '';
const v15IndexPath = bundleDir ? path.join(bundleDir, 'index-v15.js') : '';
const v15GamePath = bundleDir ? path.join(bundleDir, 'game-v15.js') : '';
const v14IndexPath = bundleDir ? path.join(bundleDir, 'index-v14.js') : '';
const v14GamePath = bundleDir ? path.join(bundleDir, 'game-v14.js') : '';
const v13IndexPath = bundleDir ? path.join(bundleDir, 'index-v13.js') : '';
const v13GamePath = bundleDir ? path.join(bundleDir, 'game-v13.js') : '';
const v12IndexPath = bundleDir ? path.join(bundleDir, 'index-v12.js') : '';
const v12GamePath = bundleDir ? path.join(bundleDir, 'game-v12.js') : '';
const v11IndexPath = bundleDir ? path.join(bundleDir, 'index-v11.js') : '';
const v11GamePath = bundleDir ? path.join(bundleDir, 'game-v11.js') : '';
const CH2_ONLY_SYMS = new Set(['KEY_SAVE2', 'CODEX_LIST2', 'ACH_MAP2', 'CH2', 'RELIC_TEXT2', 'citySky']);
const CH3_ONLY_SYMS = new Set(['KEY_SAVE3', 'CODEX_LIST3', 'ACH_MAP3', 'CH3', 'RELIC_TEXT3']);
const CH4_ONLY_SYMS = new Set(['KEY_SAVE4', 'CODEX_LIST4', 'ACH_MAP4', 'CH4', 'RELIC_TEXT4']);
const OPS_ONLY_SYMS = new Set(['ACH_MAP_OPS', 'KEY_OPS', 'OPS']);
const V12_ONLY_SYMS = new Set(['KEY_DARK_RAW']);
const V13_ONLY_SYMS = new Set(['LOCALE_TR']);
const V15_ONLY_SYMS = new Set(['KEY_RUSH', 'SIDE']);
const V17_ONLY_SYMS = new Set(['ACH_ALL']);
const V19_ONLY_SYMS = new Set([
  'ACH_MAP_TOWER',
  'KEY_TOWER',
  'TOWER',
  'TD_CARD_STATS',
  'TD_RELIC_POOL',
  'TD_BUILDS',
  'TD_ADD_RELIC',
  'TD_HIT_FOE',
  'TD_CALL_WAVE',
  'TD_DECK_ALL',
  'TD_REBUILD',
]);
const DARK_ONLY_SYMS = new Set(['KEY_DARK', 'KEY_DARK_NG', 'KEY_DARK_RAW', 'DARK', 'setSceneDark']);
const ONLINE_ONLY_SYMS = new Set(['ONLINE_STATE']);

if (v19IndexPath && fs.existsSync(v19IndexPath) && fs.existsSync(v19GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-Ac2Rla1Z.js';
  const entryCode = fs.readFileSync(v19IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v19 index-Ac2Rla1Z.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CdltrKLI.js', 'resolved v19 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-Cd4fR0Bu.css'],
    'resolved v19 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-vXqhbeqp.js', exportName: 'v' },
    'resolved v19 async locale pre-init helper'
  );

  const rawV19 = fs.readFileSync(v19GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV19, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([, v]) => !v).map(([k]) => k);
  assert.deepEqual(missing, [], `all 76 symbols extracted cleanly from v19 game-CdltrKLI.js (missing: ${missing})`);
  assert.ok(
    symbols.ACH_ALL && symbols.ACH_MAP && symbols.ACH_MAP2 && symbols.ACH_MAP3 && symbols.ACH_MAP4 && symbols.ACH_MAP_OPS && symbols.ACH_MAP_TOWER,
    'v19 extracted 6-spread ACH_ALL and all 6 achievement maps including ACH_MAP_TOWER'
  );
  assert.ok(
    symbols.KEY_TOWER && symbols.TOWER && symbols.TD_CARD_STATS && symbols.TD_RELIC_POOL && symbols.TD_BUILDS && symbols.TD_ADD_RELIC && symbols.TD_HIT_FOE && symbols.TD_CALL_WAVE && symbols.TD_DECK_ALL && symbols.TD_REBUILD,
    'v19 extracted all Tower Defense runtime symbols including TD_REBUILD'
  );
  assert.ok(patched.includes('window.__CHA__?._tdGod?.('), 'v19 patched TD home/hero God Mode guards');
  assert.ok((patched.match(/window\.__CHA__\?\._tdGod\?\.\(/g) || []).length >= 5, 'v19 patched all 5 TD God Mode guards (home/hero/lift/thief/tax)');
  assert.ok(patched.includes('window.__CHA__?._tdDmg'), 'v19 patched TD damage/OneShot guard');
  assert.ok(/,s:[A-Za-z0-9_$]+,resume\(\)\{\},stop\(\)\{\}\}/.test(patched), 'v19 patched Online Co-op TD read-only STATE.wv.s capture');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v19 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v19 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v19');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v19.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v19 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V19 game-CdltrKLI.js (Tower Defense & 3D Rig): 76/76 symbols extracted, 6 TD guards + Co-op wv.s patched, 0 syntax errors');
}

if (v18IndexPath && fs.existsSync(v18IndexPath) && fs.existsSync(v18GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-p7RWjRVZ.js';
  const entryCode = fs.readFileSync(v18IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v18 index-p7RWjRVZ.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CifpxLBC.js', 'resolved v18 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-mr5X9eKE.css'],
    'resolved v18 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-CIKCddRv.js', exportName: 'v' },
    'resolved v18 async locale pre-init helper'
  );

  const rawV18 = fs.readFileSync(v18GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV18, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 65 symbols extracted cleanly from v18 game-CifpxLBC.js (missing: ${missing})`);
  assert.ok(symbols.MODALS && symbols.LOCALE_TR && symbols.ONLINE_STATE, 'v18 extracted MODALS, LOCALE_TR, and ONLINE_STATE');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v18 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v18 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v18');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v18.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v18 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V18 game-CifpxLBC.js (English i18n & Spectator Co-op): 65/65 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v17IndexPath && fs.existsSync(v17IndexPath) && fs.existsSync(v17GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-BPwLYSAr.js';
  const entryCode = fs.readFileSync(v17IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v17 index-BPwLYSAr.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-B6rpRbZB.js', 'resolved v17 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-ypWZgfZ-.css'],
    'resolved v17 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-BZJ-mKXs.js', exportName: 'h' },
    'resolved v17 async locale pre-init helper'
  );

  const rawV17 = fs.readFileSync(v17GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV17, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 65 symbols extracted cleanly from v17 game-B6rpRbZB.js (missing: ${missing})`);
  assert.ok(
    symbols.RELICS && symbols.RELIC_TEXT && symbols.RELIC_TEXT2 && symbols.RELIC_TEXT3 && symbols.RELIC_TEXT4,
    'v17 extracted RELICS and all 4 encrypted RELIC_TEXT tables via fallback'
  );
  assert.ok(
    symbols.ACH_ALL && symbols.ACH_MAP && symbols.ACH_MAP2 && symbols.ACH_MAP3 && symbols.ACH_MAP4 && symbols.ACH_MAP_OPS,
    'v17 extracted merged ACH_ALL (TR) and all 5 spread achievement maps'
  );
  assert.ok(symbols.SPEEDS && symbols.LOCALE_TR, 'v17 extracted 1-element SPEEDS (Or) and encrypted LOCALE_TR (u)');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v17 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v17 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v17');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v17.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v17 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V17 game-B6rpRbZB.js (Home Redesign & Ch4 Co-op): 65/65 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v16IndexPath && fs.existsSync(v16IndexPath) && fs.existsSync(v16GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-BOCqlzRh.js';
  const entryCode = fs.readFileSync(v16IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v16 index-BOCqlzRh.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CawJtTLp.js', 'resolved v16 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-n_SmeeFe.css'],
    'resolved v16 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-BuZRgDTJ.js', exportName: 'h' },
    'resolved v16 async locale pre-init helper'
  );

  const rawV16 = fs.readFileSync(v16GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV16, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 64 symbols extracted cleanly from v16 game-CawJtTLp.js (missing: ${missing})`);
  assert.ok(
    symbols.CH4 && symbols.KEY_SAVE4 && symbols.RELIC_TEXT4 && symbols.CODEX_LIST4 && symbols.ACH_MAP4,
    'v16 extracted all 5 Chapter 4 metadata & controller symbols'
  );
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v16 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v16 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v16');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v16.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v16 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V16 game-CawJtTLp.js (Chapter 4 Handheld Future): 64/64 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v15IndexPath && fs.existsSync(v15IndexPath) && fs.existsSync(v15GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-BNHdKDr4.js';
  const entryCode = fs.readFileSync(v15IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v15 index-BNHdKDr4.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-CczOL0Xu.js', 'resolved v15 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-LyEQQ7CP.css'],
    'resolved v15 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-Bp0tlSnI.js', exportName: 'p' },
    'resolved v15 async locale pre-init helper'
  );

  const rawV15 = fs.readFileSync(v15GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV15, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 59 symbols extracted cleanly from v15 game-CczOL0Xu.js (missing: ${missing})`);
  assert.ok(symbols.KEY_RUSH && symbols.SIDE && symbols.MODALS && symbols.OPS, 'v15 extracted KEY_RUSH, SIDE, MODALS, and OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v15 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v15 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v15');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v15.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v15 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V15 game-CczOL0Xu.js (Lab Rush, Side Alameda & Co-op QTE): 59/59 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v14IndexPath && fs.existsSync(v14IndexPath) && fs.existsSync(v14GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-B5V2ucIR.js';
  const entryCode = fs.readFileSync(v14IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v14 index-B5V2ucIR.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-B7X6Q6iw.js', 'resolved v14 game chunk URL');
  assert.deepEqual(
    split.cssUrls,
    ['https://cubk.cn/rust-adventure/js/game-CXETQ-So.css'],
    'resolved v14 split CSS URL'
  );
  assert.deepEqual(
    split.initHelper,
    { url: 'https://cubk.cn/rust-adventure/js/phone-BCi5thcR.js', exportName: 'p' },
    'resolved v14 async locale pre-init helper'
  );

  const rawV14 = fs.readFileSync(v14GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV14, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 57 symbols extracted cleanly from v14 game-B7X6Q6iw.js (missing: ${missing})`);
  assert.ok(symbols.addCard && symbols.audioUnlock && symbols.MODALS && symbols.OPS, 'v14 extracted addCard, audioUnlock, MODALS, and OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v14 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v14 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v14');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v14.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v14 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V14 game-B7X6Q6iw.js (3D Vending Bench & Prod Balance): 57/57 symbols extracted, static imports absolute, 0 syntax errors');
}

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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 57 symbols extracted cleanly from v13 game-BGYJVL81.js (missing: ${missing})`);
  assert.ok(symbols.LOCALE_TR && symbols.KEY_DARK_RAW && symbols.OPS && symbols.MODALS, 'v13 extracted LOCALE_TR, KEY_DARK_RAW, OPS, and MODALS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v13 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v13 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v13');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v13.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v13 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V13 game-BGYJVL81.js (Traditional Chinese i18n): 57/57 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 55 symbols extracted cleanly from v12 game-CWwz1Ecn.js (missing: ${missing})`);
  assert.ok(symbols.KEY_DARK_RAW && symbols.OPS && symbols.KEY_OPS && symbols.ACH_MAP_OPS, 'v12 extracted KEY_DARK_RAW, OPS, KEY_OPS, and ACH_MAP_OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v12 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v12 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v12');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v12.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v12 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V12 game-CWwz1Ecn.js (Dark v0 & Ops Balance): 56/56 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 54 symbols extracted cleanly from v11 game-D-3xyPIy.js (missing: ${missing})`);
  assert.ok(symbols.OPS && symbols.KEY_OPS && symbols.ACH_MAP_OPS, 'v11 extracted OPS, KEY_OPS, and ACH_MAP_OPS');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v11 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v11 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v11');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v11.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v11 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V11 game-D-3xyPIy.js (Chapter 3 Hard Mode / Ops): 55/55 symbols extracted, static imports absolute, 0 syntax errors');
}

if (v10IndexPath && fs.existsSync(v10IndexPath) && fs.existsSync(v10GamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-Bx83djWl.js';
  const entryCode = fs.readFileSync(v10IndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for v10 index-Bx83djWl.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-BvnkoHh7.js', 'resolved v10 game chunk URL');
  const rawV10 = fs.readFileSync(v10GamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawV10, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v10 game-BvnkoHh7.js (missing: ${missing})`);
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v10.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v10 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V10 game-BvnkoHh7.js (Cached Packs): 52/52 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v9 game-B2QFwIE6.js (missing: ${missing})`);
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v9 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v9 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v9');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v9.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v9 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V9 game-B2QFwIE6.js (Encrypted Packs): 52/52 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 51 symbols extracted cleanly from v8 game-MQie0JhV.js (missing: ${missing})`);
  assert.ok(symbols.CH2 && symbols.CH3, 'v8 extracted both CH2 and CH3 modules');
  assert.ok(symbols.KEY_SAVE3 && symbols.RELIC_TEXT3 && symbols.CODEX_LIST3 && symbols.ACH_MAP3, 'v8 extracted all Ch3 metadata symbols');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v8 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v8 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v8');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v8.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v8 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V8 game-MQie0JhV.js (Chapter 3): 52/52 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
  assert.deepEqual(missing, [], `all 46 symbols extracted cleanly from v6 game-DVgVeXps.js (missing: ${missing})`);
  assert.equal(symbols.ONLINE_STATE, 'Us');
  assert.ok(patched.includes('new window.__CHA__._WebSocket('), 'v6 WebSocket routed through tagged isolation wrapper');
  assert.ok(patched.includes('window.__CHA__._removeItem('), 'v6 localStorage.removeItem routed through tagged isolation wrapper');
  assert.ok(!patched.includes('.window.__CHA__'), 'no malformed member rewrite in v6');
  const mod = new vm.SourceTextModule(patched, { identifier: 'patched-game-v6.js' });
  assert.ok(mod.dependencySpecifiers.every(s => s.startsWith('https://')), `v6 static deps absolute: ${mod.dependencySpecifiers}`);
  console.log('  [PASS] V6 game-DVgVeXps.js (Online Co-op): 47/47 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !ONLINE_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V12_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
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
  console.log('  [PASS] V5 game-CBVAkQ8b.js (Dark Mode & NG+): 46/46 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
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
  console.log('  [PASS] V4 game-BR3gGfAo.js (Chapter 2): 42/42 symbols extracted, static imports absolute, 0 syntax errors');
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
  const missing = Object.entries(symbols).filter(([k, v]) => !v && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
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
  console.log('  [PASS] V3 game-BWoYfcxx.js (Hard Mode): 36/36 symbols extracted, static imports absolute, 0 syntax errors');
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

  const missing = Object.entries(symbols).filter(([k, v]) => !v && k !== 'KEY_HARD' && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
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
    '  [PASS] NEW game-ButFJBCY.js: 35/35 symbols extracted, static+dynamic imports absolute, 0 syntax errors'
  );
} else {
  console.log('  [SKIP] set CRABHOOK_BUNDLE_DIR to verify live split bundles');
}

if (oldIndexPath && fs.existsSync(oldIndexPath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-C6bPeMgK.js';
  const rawOld = fs.readFileSync(oldIndexPath, 'utf8');
  assert.equal(resolveSplitEntry(entryUrl, rawOld), null, 'monolithic bundle returns null from resolveSplitEntry');

  const { code: patched, symbols } = patchGameCode(rawOld, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([k, v]) => !v && k !== 'KEY_HARD' && !CH2_ONLY_SYMS.has(k) && !CH3_ONLY_SYMS.has(k) && !OPS_ONLY_SYMS.has(k) && !DARK_ONLY_SYMS.has(k) && !ONLINE_ONLY_SYMS.has(k) && !V13_ONLY_SYMS.has(k) && !V15_ONLY_SYMS.has(k) && !CH4_ONLY_SYMS.has(k) && !V17_ONLY_SYMS.has(k) && !V19_ONLY_SYMS.has(k)).map(([k]) => k);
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
  console.log('  [PASS] OLD index-C6bPeMgK.js: 35/35 symbols extracted, 0 syntax errors');
}
}
