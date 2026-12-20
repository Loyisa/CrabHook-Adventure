import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const distDir = path.resolve('./dist');
const bundleDir = process.env.CRABHOOK_BUNDLE_DIR || '';

function testSyntax(name, code) {
  new vm.Script(code, { filename: name });
  console.log(`  [PASS] syntax valid: ${name} (${code.length} chars)`);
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

assert.ok(userscript.includes('@match        https://cubk.cn/rust-adventure/*'), 'userscript @match');
assert.ok(userscript.includes('@run-at       document-start'), 'userscript @run-at document-start');
assert.ok(userscript.includes(`@version      ${pkg.version}`), 'userscript @version matches package.json');
assert.ok(bookmarklet.startsWith('javascript:void('), 'bookmarklet prefix');
const decodedBm = decodeURIComponent(bookmarklet.slice('javascript:'.length));
const b64Match = decodedBm.match(/atob\('([^']+)'\)/);
assert.ok(b64Match, 'bookmarklet base64 payload');
const inflated = zlib.gunzipSync(Buffer.from(b64Match[1], 'base64')).toString('utf8');
assert.equal(inflated.trim(), minified.trim(), 'bookmarklet gunzip matches min.js');
console.log(`  [PASS] bookmarklet gzip roundtrip (${bookmarklet.length} chars)`);

// Load pure patcher functions directly from src/patcher.js
const patcherCtx = { URL, Set, RegExp, Object, JSON };
vm.runInNewContext(
  fs.readFileSync('./src/patcher.js', 'utf8') +
    '\n;this.api = { resolveSplitEntry, rewriteModuleImports, extractGameSymbols, patchGameCode };',
  patcherCtx
);
const { resolveSplitEntry, patchGameCode } = patcherCtx.api;

// 2. Test patching directly against BOTH old monolithic and new Vite code-split live bundles
console.log('\n=== 2. Live Bundle Patching, Dynamic Symbol Extraction & ES Module Parse ===');
const oldIndexPath = bundleDir ? path.join(bundleDir, 'index.js') : '';
const newIndexPath = bundleDir ? path.join(bundleDir, 'index-new.js') : '';
const newGamePath = bundleDir ? path.join(bundleDir, 'game-new.js') : '';

if (newIndexPath && fs.existsSync(newIndexPath) && fs.existsSync(newGamePath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-DIplcjlx.js';
  const entryCode = fs.readFileSync(newIndexPath, 'utf8');
  const split = resolveSplitEntry(entryUrl, entryCode);
  assert.ok(split, 'split entry detected for index-DIplcjlx.js');
  assert.equal(split.gameUrl, 'https://cubk.cn/rust-adventure/js/game-ButFJBCY.js', 'resolved game chunk URL');
  assert.deepEqual(
    [...split.cssUrls],
    ['https://cubk.cn/rust-adventure/js/game-D0w2MBgX.css'],
    'resolved split CSS URL'
  );
  console.log(`  [PASS] split loader resolved -> ${split.gameUrl} (+1 CSS)`);

  const rawGame = fs.readFileSync(newGamePath, 'utf8');
  const { code: patched, symbols } = patchGameCode(rawGame, 'https://cubk.cn/rust-adventure/js/');

  const missing = Object.entries(symbols).filter(([, v]) => !v).map(([k]) => k);
  assert.deepEqual(missing, [], `all 30 symbols extracted cleanly from new game-ButFJBCY.js (missing: ${missing})`);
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
    `  [PASS] NEW game-ButFJBCY.js: 30/30 symbols extracted, static+dynamic imports absolute, 0 syntax errors`
  );
} else {
  console.log('  [SKIP] set CRABHOOK_BUNDLE_DIR to verify live split bundles');
}

if (oldIndexPath && fs.existsSync(oldIndexPath)) {
  const entryUrl = 'https://cubk.cn/rust-adventure/js/index-C6bPeMgK.js';
  const rawOld = fs.readFileSync(oldIndexPath, 'utf8');
  assert.equal(resolveSplitEntry(entryUrl, rawOld), null, 'monolithic bundle returns null from resolveSplitEntry');

  const { code: patched, symbols } = patchGameCode(rawOld, 'https://cubk.cn/rust-adventure/js/');
  const missing = Object.entries(symbols).filter(([, v]) => !v).map(([k]) => k);
  assert.deepEqual(missing, [], `all 30 symbols extracted cleanly from old index-C6bPeMgK.js (missing: ${missing})`);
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
  console.log(`  [PASS] OLD index-C6bPeMgK.js: 30/30 symbols extracted, 0 syntax errors`);
}

// 3. Functional unit test of parameterized attachCrabHookBridge
console.log('\n=== 3. Functional Bridge Hooks & Auto-Resume Verification ===');
const bridgeCode = fs.readFileSync('./src/bridge.js', 'utf8');

const storage = new Map();
const sandbox = {
  document: { querySelectorAll: () => [] },
  localStorage: {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
  },
  location: { reload: () => {} },
};

const CARDS = {
  println: { name: 'println!', cost: 1, rarity: 'common', school: 'neutral', up: { dmg: 9 } },
  leakmem: { name: 'Memory Leak', cost: 0, rarity: 'junk', school: 'junk', type: 'junk', up: null },
};
const RELICS = {
  bodhi: { rarity: 'gift' },
  plush: { rarity: 'common', gain: r => { r.maxHp += 10; r.hp += 10; } },
};
const RELIC_TEXT = { bodhi: ['Bodhi'], plush: ['Plush'] };
const CODEX_LIST = ['ferris', 'react', 'cplusplus', 'unsafe'];
const ACH_MAP = { react: ['a', 'b'], end: ['c', 'd'] };
const GATES = [{ id: 'g1' }, { id: 'g2' }];
const SPEEDS = [1, 1.8];
const META = { seen: ['ferris'], achieved: [], wins: 0 };

class BattleEngine {
  constructor() {
    this.energy = 3; this.maxEnergy = 3; this.turn = 1; this.over = null; this.paused = null;
    this.flags = {}; this.popupCount = 2; this.relics = new Set();
    this.player = { hp: 50, maxHp: 75, block: 0, st: { weak: 1, vuln: 2 } };
    this.enemies = [{ id: 'react', hp: 100, maxHp: 100, alive: true, def: {} }];
    this.hand = [{ uid: 1, id: 'println', up: false }];
    this.draw_ = [{ uid: 2, id: 'leakmem', up: false }];
    this.discard = []; this.exhaust = [];
  }
  alive() { return this.enemies.filter(e => e.alive); }
  cost(c) { return CARDS[c.id].cost; }
  play() { this.energy -= 1; return true; }
  outgoing(n) { return n; }
  wound(n) { this.player.hp -= n; }
  loseHp(n) { this.player.hp -= n; }
  popups(n) { this.popupCount += n; }
  add(id) { this.hand.push({ uid: 9, id, up: false }); }
  gainBlock(n) { this.player.block += n; }
  draw(n) { for (let i = 0; i < n; i++) this.hand.push({ uid: 10 + i, id: 'println', up: false }); }
  win() { this.over = 'win'; }
  crash() { this.over = 'win'; }
  snap() { return { turn: this.turn }; }
}
class BattleView {
  constructor(b) { this.b = b; this.redCount = 0; this.renders = 0; this.pumps = 0; }
  red() { this.redCount++; }
  render() { this.renders++; }
  pump() { this.pumps++; }
}
class World {
  constructor() { this.seen = new Uint8Array(1600); this.s = { x: 1, z: 1, gates: {}, used: { a: 1 }, talked: { b: 1 }, foes: [] }; }
  foesMove() { return { moved: true }; }
}

const runObj = { hp: 50, maxHp: 75, gold: 60, relics: [], deck: [{ id: 'println', up: false }, { id: 'leakmem', up: false }] };
const battle = new BattleEngine();
const bv = new BattleView(battle);
const world = new World();
const STATE = { run: runObj, bv, world, wv: { sync() {}, minimap() {}, stop() {} } };
const ENGINE = { fps: 120, shakes: 0, shake() { this.shakes++; }, kick() {}, punch() {} };

let resumedSteps = [];
const mockSymbols = {
  BattleEngine,
  BattleView,
  World,
  CARDS,
  RELICS,
  RELIC_TEXT,
  CODEX_LIST,
  ACH_MAP,
  GATES,
  SPEEDS,
  STATE,
  META,
  ENGINE,
  KEY_SAVE: 'crab-save',
  KEY_LOOP: 'crab-loop',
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
};

let boundApi = null;
const mockH = {
  cfg: { godMode: true, oneShot: false, infEnergy: true, dmgMult: 5, noPopups: true, noJunk: true, freezeFoes: true, speedMult: 2.5, noVisualFx: true },
  _bind(api) { boundApi = api; },
};

vm.runInNewContext(bridgeCode + '\n;this.attach = attachCrabHookBridge;', sandbox);
sandbox.attach(mockH, mockSymbols);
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
assert.equal(boundApi.upgradeAllDeck(), 1, 'upgradeAllDeck');
assert.equal(boundApi.purgeJunk(), 2, 'purgeJunk removes deck + draw pile junk');
assert.equal(boundApi.unlockAllRelics(), 2, 'unlockAllRelics');
assert.equal(runObj.maxHp, 85, 'plush relic gain applied');
boundApi.revealMap();
assert.equal(world.seen[1599], 1, 'revealMap');
boundApi.unlockGates();
assert.equal(world.s.gates.g2, 1, 'unlockGates');
boundApi.unlockCodex();
assert.equal(META.seen.length, 4, 'unlockCodex');
boundApi.unlockAchievements();
assert.equal(META.achieved.length, 2, 'unlockAchievements');
boundApi.unlockEndless();
assert.ok(META.wins >= 1 && META.loop, 'unlockEndless');
assert.equal(boundApi.instantWin(), true, 'instantWin');
assert.equal(battle.over, 'win', 'battle marked win');
assert.equal(bv.pumps, 1, 'bv.pump() triggered');

// Check seamless auto-resume for Console/Bookmarklet mode
sandbox.localStorage.setItem('crab-save', JSON.stringify({ run: { hp: 66, flags: {} }, world: { x: 12 } }));
await boundApi.resumeRun('normal');
assert.deepEqual(
  resumedSteps,
  [['audioUnlock'], ['adopt', 66, 12], ['openMap'], ['arrive']],
  'resumeRun unlocks audio, adopts saved run, opens map, and arrives seamlessly'
);

console.log('  [PASS] all 26 functional bridge & auto-resume assertions passed!');

// 4. End-to-end simulation of AudioContext / HTMLAudio isolation (prevents double BGM!)
console.log('\n=== 4. Audio Isolation & Double-BGM Prevention Verification ===');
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

  const listeners = new Map();
  const fakeWin = {
    AudioContext: FakeAudioContext,
    BaseAudioContext: FakeBaseAudioContext,
    AudioBufferSourceNode: FakeAudioBufferSourceNode,
    OscillatorNode: FakeOscillatorNode,
    HTMLMediaElement: FakeHTMLMediaElement,
    Audio: FakeHTMLMediaElement,
    requestAnimationFrame: cb => 1,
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

  // Run just the audio-isolation portion against fakeWin
  const mainSrc = fs.readFileSync('./src/main.js', 'utf8');
  const startIdx = mainSrc.indexOf('// Audio isolation:');
  const endIdx = mainSrc.indexOf('const cleanupOldDom');
  assert.ok(startIdx > 0 && endIdx > startIdx, 'audio isolation block located');
  const isoSnippet = mainSrc.slice(startIdx, endIdx);

  const isoEnv = {
    GEN: 424242,
    origRAF: () => 0,
    origSetItem: () => {},
    origStillBooting: false,
    Storage: { prototype: { setItem: () => {} } },
    KeyboardEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    window: fakeWin,
    document: { querySelectorAll: () => [] },
    Float32Array,
    Object,
    Math,
    Promise,
  };
  vm.runInNewContext(
    isoSnippet + '\n;this.exported = { PatchedAudioCtx, PatchedAudio, SilentAudioCtx };',
    isoEnv
  );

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
  const newCtx = new isoEnv.exported.PatchedAudioCtx();
  assert.equal(newCtx.state, 'running', 'patched AudioContext state works normally');
  assert.equal(newCtx.currentTime, 12.5, 'patched AudioContext currentTime works normally');
  assert.equal(newCtx.closed, 0, 'patched AudioContext NOT closed');
  const newSrcNode = new FakeAudioBufferSourceNode(newCtx);
  newSrcNode.start();
  assert.equal(newSrcNode.started, 1, 'patched AudioBufferSourceNode.start works normally');
  const newAudio = new isoEnv.exported.PatchedAudio('assets/bgm/map.mp3');
  await newAudio.play();
  assert.equal(newAudio.plays, 1, 'patched HTMLAudioElement.play works normally');

  console.log('  [PASS] all 15 audio isolation & double-BGM prevention assertions passed!');
}

console.log('\nALL TESTS PASSED.');
