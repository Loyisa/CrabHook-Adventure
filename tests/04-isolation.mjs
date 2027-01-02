import assert from 'node:assert/strict';

import { installIsolation } from '../src/loader/isolation.js';

export async function run() {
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

  const fakeDoc = { querySelectorAll: () => [] };
  const iso = installIsolation({
    win: fakeWin,
    doc: fakeDoc,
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

  // Verify V16 <video> elements (e.g. Shop Ad-Video discount ad1..6.mp4) are NEVER blocked by HTMLMediaElement.play guard!
  const shopAdVideo = new FakeHTMLMediaElement('assets/video/ad1.mp4');
  shopAdVideo.tagName = 'VIDEO';
  await shopAdVideo.play();
  assert.equal(shopAdVideo.plays, 1, 'V16 <video> element plays normally without __chaGen tag');
  assert.equal(shopAdVideo.muted, false, 'V16 <video> element is NOT muted by audio isolation');
  assert.equal(shopAdVideo.pauses, 0, 'V16 <video> element is NOT paused by audio isolation');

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
  fakeLocalStore.setItem('crab-rush', 'corrupt');
  assert.equal(written.has('crab-rush'), false, 'old module blocked from overwriting V15 Lab Rush crab-rush save key');
  fakeLocalStore.setItem('crab-save-4', 'corrupt');
  assert.equal(written.has('crab-save-4'), false, 'old module blocked from overwriting V16 Chapter 4 crab-save-4 save key');
  fakeLocalStore.setItem('crab-room-pub', 'corrupt');
  assert.equal(written.has('crab-room-pub'), false, 'old module blocked from overwriting V16 crab-room-pub lobby key');
  fakeLocalStore.setItem('crab-tower', 'corrupt');
  assert.equal(written.has('crab-tower'), false, 'old module blocked from overwriting V19 crab-tower save key');
  // V18 language switching (`phone-*.js` outside patched game chunk) writes `crab-lang` directly -> MUST NOT be blocked!
  fakeLocalStore.setItem('crab-lang', 'en');
  assert.equal(written.get('crab-lang'), 'en', 'V18 crab-lang language switch write is NOT blocked by storage isolation');
  iso.safeSetItem('crab-hard', 'clean');
  assert.equal(written.get('crab-hard'), 'clean', 'safeSetItem writes protected save key');
  iso.safeSetItem('crab-room', 'ABCD');
  fakeLocalStore.removeItem('crab-room');
  assert.equal(written.get('crab-room'), 'ABCD', 'old module blocked from deleting protected crab-room key');
  iso.safeRemoveItem('crab-room');
  assert.equal(written.has('crab-room'), false, 'safeRemoveItem removes protected key when called by patched module');

  // Verify cleanupOldDom cleans up V15-V19 DOM nodes (`#quick`..`#blocks`, `#tower`, `.tnote`) and body classes
  let quickRemoved = 0;
  let removedBodyClasses = [];
  const quickNode = { id: 'quick', remove() { quickRemoved++; } };
  const snowNode = { id: 'snow', remove() { quickRemoved++; } };
  const cageNode = { id: 'cage4', remove() { quickRemoved++; } };
  const adNode = { id: 'ad4', remove() { quickRemoved++; } };
  const homeNode = { id: 'home', remove() { quickRemoved++; } };
  const slopNode = { id: '', classList: { contains: c => c === 'slophost' }, remove() { quickRemoved++; } };
  const watchNode = { id: 'watchbar', remove() { quickRemoved++; } };
  const subNode = { id: 'sub', remove() { quickRemoved++; } };
  const veilNode = { id: 'veil', remove() { quickRemoved++; } };
  const blocksNode = { id: 'blocks', remove() { quickRemoved++; } };
  const towerNode = { id: 'tower', remove() { quickRemoved++; } };
  const tnoteNode = { id: '', classList: { contains: c => c === 'tnote' }, remove() { quickRemoved++; } };
  const keepNode = { id: 'crabhook-adv-root', remove() { quickRemoved -= 100; } };
  const origDocBody = fakeDoc.body;
  fakeDoc.body = {
    children: [quickNode, snowNode, cageNode, adNode, homeNode, slopNode, watchNode, subNode, veilNode, blocksNode, towerNode, tnoteNode, keepNode],
    classList: { remove: (...cls) => removedBodyClasses.push(...cls) },
  };
  iso.cleanupOldDom(false);
  assert.equal(quickRemoved, 12, 'cleanupOldDom removes stale V15-V19 DOM nodes including #blocks & #tower without touching overlay root');
  assert.ok(
    removedBodyClasses.includes('rush') && removedBodyClasses.includes('desk') && removedBodyClasses.includes('spectating'),
    'cleanupOldDom clears stale rush, desk, and V18 spectating classes from document.body'
  );
  fakeDoc.body = origDocBody;
  iso.restore();

  console.log('  [PASS] all 40 audio, video, rAF & storage isolation assertions passed!');
}
}
