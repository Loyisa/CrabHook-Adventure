// Generation-tagged isolation guards for rAF, localStorage, Web Audio, HTMLAudio, and DOM/WebGL cleanup.
// Guarantees ZERO overlapping BGM, ZERO duplicate render loops, and ZERO corrupted saves on hot-reload.

import { PROTECT_KEYS } from '../config.js';

const makeSilentParam = () => ({
  value: 0,
  setValueAtTime() { return this; },
  setTargetAtTime() { return this; },
  linearRampToValueAtTime() { return this; },
  exponentialRampToValueAtTime() { return this; },
  cancelScheduledValues() { return this; },
});

const makeSilentNode = () => ({
  connect() { return this; },
  disconnect() {},
  start() {},
  stop() {},
  buffer: null,
  loop: false,
  type: 'sine',
  gain: makeSilentParam(),
  frequency: makeSilentParam(),
  detune: makeSilentParam(),
  Q: makeSilentParam(),
  playbackRate: makeSilentParam(),
});

export function installIsolation({
  win = window,
  doc = document,
  storageProto = Storage.prototype,
  localStore = localStorage,
  KeyboardEventCtor = typeof KeyboardEvent !== 'undefined' ? KeyboardEvent : null,
  silenceImmediately = false,
} = {}) {
  const GEN = Date.now() ^ Math.floor(Math.random() * 1e9);

  // 1. requestAnimationFrame isolation
  const origRAF = win.requestAnimationFrame.bind(win);
  win.requestAnimationFrame = cb => {
    if (cb && cb.__chaGen === GEN) return origRAF(cb);
    return 0;
  };
  const taggedRAF = cb => {
    if (typeof cb === 'function') cb.__chaGen = GEN;
    return origRAF(cb);
  };
  const taggedRAFOn = (ctx, cb) => {
    if (ctx === win || ctx == null) return taggedRAF(cb);
    return ctx.requestAnimationFrame(cb);
  };

  // 2. localStorage.setItem & removeItem protection against old module writes/wipes
  const origSetItem = storageProto.setItem;
  const origRemoveItem = storageProto.removeItem;
  storageProto.setItem = function (k, v) {
    if (this === localStore && PROTECT_KEYS.has(k)) return;
    return origSetItem.call(this, k, v);
  };
  if (origRemoveItem) {
    storageProto.removeItem = function (k) {
      if (this === localStore && PROTECT_KEYS.has(k)) return;
      return origRemoveItem.call(this, k);
    };
  }
  const safeSetItem = (k, v) => origSetItem.call(localStore, k, v);
  const safeRemoveItem = k => origRemoveItem?.call(localStore, k);

  // 3. Web Audio, HTMLAudio, and WebSocket isolation (prevents overlapping BGM & duplicate room sockets)
  const OrigAudioCtx = win.AudioContext || win.webkitAudioContext;
  const OrigWebkitAudioCtx = win.webkitAudioContext;
  const OrigAudio = win.Audio;
  const OrigWebSocket = win.WebSocket;
  const BaseAudioCtxProto = (win.BaseAudioContext || OrigAudioCtx)?.prototype;
  const AudioCtxProto = OrigAudioCtx?.prototype;
  const origClose = AudioCtxProto?.close;
  const origSuspend = AudioCtxProto?.suspend;
  const origResume = AudioCtxProto?.resume;
  const origStateDesc = BaseAudioCtxProto && Object.getOwnPropertyDescriptor(BaseAudioCtxProto, 'state');
  const origTimeDesc = BaseAudioCtxProto && Object.getOwnPropertyDescriptor(BaseAudioCtxProto, 'currentTime');
  const origBufStart = win.AudioBufferSourceNode?.prototype?.start;
  const origOscStart = win.OscillatorNode?.prototype?.start;
  const origMediaPlay = win.HTMLMediaElement?.prototype?.play;

  const killOldAudioCtx = ctx => {
    if (!ctx || ctx.__chaGen === GEN || ctx.__chaKilled) return;
    ctx.__chaKilled = true;
    try { origSuspend?.call(ctx)?.catch?.(() => {}); } catch {}
    try { origClose?.call(ctx)?.catch?.(() => {}); } catch {}
  };

  function SilentAudioCtx() {
    return {
      __chaKilled: true,
      state: 'running',
      currentTime: -1e9,
      sampleRate: 44100,
      destination: makeSilentNode(),
      resume: () => Promise.resolve(),
      suspend: () => Promise.resolve(),
      close: () => Promise.resolve(),
      createGain: makeSilentNode,
      createDynamicsCompressor: makeSilentNode,
      createBiquadFilter: makeSilentNode,
      createBufferSource: makeSilentNode,
      createOscillator: makeSilentNode,
      createMediaElementSource: makeSilentNode,
      createAnalyser: makeSilentNode,
      createStereoPanner: makeSilentNode,
      createBuffer: (_ch, len) => ({ getChannelData: () => new Float32Array(Math.min(len || 1, 16)) }),
      decodeAudioData: () => new Promise(() => {}),
    };
  }
  function PatchedAudioCtx(...args) {
    const ctx = new OrigAudioCtx(...args);
    ctx.__chaGen = GEN;
    return ctx;
  }
  function SilentAudio() {
    const el = new OrigAudio();
    el.muted = true;
    el.volume = 0;
    el.play = () => Promise.resolve();
    return el;
  }
  function PatchedAudio(...args) {
    const el = new OrigAudio(...args);
    el.__chaGen = GEN;
    return el;
  }
  function SilentWebSocket() {
    return {
      __chaKilled: true,
      readyState: 3,
      bufferedAmount: 0,
      send() {},
      close() {},
      addEventListener() {},
      removeEventListener() {},
    };
  }
  function PatchedWebSocket(...args) {
    const ws = new OrigWebSocket(...args);
    ws.__chaGen = GEN;
    return ws;
  }

  if (OrigAudioCtx) {
    win.AudioContext = SilentAudioCtx;
    if (OrigWebkitAudioCtx) win.webkitAudioContext = SilentAudioCtx;
  }
  if (OrigAudio) {
    win.Audio = SilentAudio;
  }
  if (OrigWebSocket) {
    win.WebSocket = SilentWebSocket;
  }
  if (origStateDesc?.get) {
    Object.defineProperty(BaseAudioCtxProto, 'state', {
      configurable: true,
      enumerable: origStateDesc.enumerable,
      get() {
        if (this.__chaGen !== GEN) {
          killOldAudioCtx(this);
          return 'running';
        }
        return origStateDesc.get.call(this);
      },
    });
  }
  if (origTimeDesc?.get) {
    Object.defineProperty(BaseAudioCtxProto, 'currentTime', {
      configurable: true,
      enumerable: origTimeDesc.enumerable,
      get() {
        if (this.__chaGen !== GEN) {
          killOldAudioCtx(this);
          return -1e9;
        }
        return origTimeDesc.get.call(this);
      },
    });
  }
  if (origResume) {
    AudioCtxProto.resume = function () {
      if (this.__chaGen !== GEN) {
        killOldAudioCtx(this);
        return Promise.resolve();
      }
      return origResume.call(this);
    };
  }
  if (origBufStart) {
    win.AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context && this.context.__chaGen !== GEN) {
        killOldAudioCtx(this.context);
        return;
      }
      return origBufStart.apply(this, args);
    };
  }
  if (origOscStart) {
    win.OscillatorNode.prototype.start = function (...args) {
      if (this.context && this.context.__chaGen !== GEN) {
        killOldAudioCtx(this.context);
        return;
      }
      return origOscStart.apply(this, args);
    };
  }
  if (origMediaPlay) {
    win.HTMLMediaElement.prototype.play = function (...args) {
      // Only guard audio playback; <video> elements (e.g. Ch4 vending ad-discount videos & Alameda TV)
      // are created by Vue/DOM rather than `new Audio()` and must never be muted/paused here.
      if (this.tagName !== 'VIDEO' && this.__chaGen !== GEN) {
        this.muted = true;
        try { this.pause(); } catch {}
        return Promise.resolve();
      }
      return origMediaPlay.apply(this, args);
    };
  }

  const restore = () => {
    win.requestAnimationFrame = origRAF;
    storageProto.setItem = origSetItem;
    if (origRemoveItem) storageProto.removeItem = origRemoveItem;
    if (OrigAudioCtx) win.AudioContext = OrigAudioCtx;
    if (OrigWebkitAudioCtx) win.webkitAudioContext = OrigWebkitAudioCtx;
    if (OrigAudio) win.Audio = OrigAudio;
    if (OrigWebSocket) win.WebSocket = OrigWebSocket;
    if (origStateDesc && BaseAudioCtxProto) Object.defineProperty(BaseAudioCtxProto, 'state', origStateDesc);
    if (origTimeDesc && BaseAudioCtxProto) Object.defineProperty(BaseAudioCtxProto, 'currentTime', origTimeDesc);
    if (origResume && AudioCtxProto) AudioCtxProto.resume = origResume;
    if (origBufStart) win.AudioBufferSourceNode.prototype.start = origBufStart;
    if (origOscStart) win.OscillatorNode.prototype.start = origOscStart;
    if (origMediaPlay) win.HTMLMediaElement.prototype.play = origMediaPlay;
  };

  // Trigger old module's window keydown audio handler (`ae`) with a harmless key so any
  // already-running old AudioContext is closed immediately (or locked to SilentAudioCtx).
  const silenceOldAudio = () => {
    try {
      if (KeyboardEventCtor) {
        win.dispatchEvent(new KeyboardEventCtor('keydown', { key: 'Unidentified', code: '' }));
      }
    } catch {}
    try {
      doc.querySelectorAll('audio').forEach(a => {
        if (a.__chaGen !== GEN) { a.muted = true; a.pause(); a.src = ''; }
      });
    } catch {}
  };

  if (silenceImmediately) silenceOldAudio();

  // Dispose old WebGL canvas & DOM nodes left by the unpatched initial module
  const cleanupOldDom = (keepBootCover = false) => {
    silenceOldAudio();
    try {
      doc.querySelectorAll('video').forEach(v => {
        try { v.muted = true; v.pause(); } catch {}
      });
    } catch {}
    if (!doc.body) return;
    for (const child of [...doc.body.children]) {
      if (child.id === 'crabhook-adv-root') continue;
      if (keepBootCover && child.id === 'boot' && child.dataset?.chaCover === '1') continue;
      if (
        child.tagName === 'CANVAS' ||
        child.id === 'ui' ||
        child.id === 'home' ||
        child.id === 'flash' ||
        child.id === 'tip' ||
        child.id === 'boot' ||
        child.id === 'quick' ||
        child.id === 'snow' ||
        child.id === 'blast' ||
        child.id === 'cage4' ||
        child.id === 'ad4' ||
        child.id === 'irq' ||
        child.id === 'perm4' ||
        child.id === 'fold4' ||
        child.id === 'gyro4' ||
        child.id === 'talk' ||
        child.id === 'wipe' ||
        child.id === 'tbc' ||
        child.id === 'epilogue' ||
        child.id === 'watchbar' ||
        child.id === 'sub' ||
        child.id === 'veil' ||
        child.id === 'blocks' ||
        child.id === 'tower' ||
        child.classList?.contains('world') ||
        child.classList?.contains('battle') ||
        child.classList?.contains('story') ||
        child.classList?.contains('modal') ||
        child.classList?.contains('popup') ||
        child.classList?.contains('layer') ||
        child.classList?.contains('slophost') ||
        child.classList?.contains('tnote')
      ) {
        if (child.tagName === 'CANVAS') {
          try {
            const gl = child.getContext('webgl2') || child.getContext('webgl');
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
          } catch {}
        }
        child.remove();
      }
    }
    doc.body.classList.remove(
      'dragging', 'talking', 'stripped', 'rush', 'fight', 'crowded',
      'desk', 'desk3', 'omega', 'flesh', 'cine', 'closeup', 'film', 'spectating'
    );
  };

  return {
    GEN,
    taggedRAF,
    taggedRAFOn,
    safeSetItem,
    safeRemoveItem,
    PatchedAudioCtx,
    PatchedAudio,
    PatchedWebSocket,
    SilentAudioCtx,
    silenceOldAudio,
    cleanupOldDom,
    restore,
  };
}
