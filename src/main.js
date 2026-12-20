/*
 * CrabHook Adventure - ImGui trainer for Fishing Crab Adventure (https://cubk.cn/rust-adventure/)
 * Desktop: press INS to toggle menu (macOS: Right Shift) | Mobile: tap "Menu" button
 */
(async function CrabHookAdventure() {
  'use strict';

  const CFG_KEY = 'crabhook-adv-cfg-v1';
  const PROTECT_KEYS = new Set(['crab-save', 'crab-loop', 'crab-hard', 'crab-meta', 'crab-settings', 'crab-tape']);

  if (window.__CHA__?._mounted) {
    window.__CHA__.toggleUI(true);
    console.log('[CrabHook-Adv] Already injected. Menu opened.');
    return;
  }
  if (window.__CHA__?._loading) return;

  /*__PATCHER_FN__*/
  /*__BRIDGE_FN__*/

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitBody = async () => {
    if (document.body) return document.body;
    await new Promise(resolve => {
      if (document.body) return resolve();
      const mo = new MutationObserver(() => {
        if (document.body) { mo.disconnect(); resolve(); }
      });
      mo.observe(document.documentElement || document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { mo.disconnect(); resolve(); }, { once: true });
    });
    return document.body;
  };

  // On mobile, the site wraps the real game in a landscape-rotated same-origin `?in` iframe.
  const isPhoneOuter =
    typeof matchMedia === 'function' &&
    matchMedia('(pointer: coarse)').matches &&
    !new URLSearchParams(location.search).has('in');

  if (isPhoneOuter) {
    const existingFrame = document.querySelector('iframe[src*="?in"], iframe[src*="&in"]');
    if (existingFrame?.contentWindow) {
      // Console / Bookmarklet invoked in outer phone shell -> transparently run inside game iframe
      try {
        existingFrame.contentWindow.Function('(' + CrabHookAdventure.toString() + ')()')();
        return;
      } catch {}
    } else if (document.readyState === 'loading' || !document.getElementById('ui')) {
      // Userscript @run-at document-start in outer phone shell -> let site create the `?in` iframe
      await waitBody();
      for (let i = 0; i < 40; i++) {
        if (document.querySelector('iframe[src*="?in"], iframe[src*="&in"]')) return;
        if (document.getElementById('ui')) break;
        await sleep(50);
      }
      if (document.querySelector('iframe[src*="?in"], iframe[src*="&in"]')) return;
    }
  }

  // Wait for Vite entry script (<script type="module" src=".../js/index-*.js">)
  const waitScript = async () => {
    for (let i = 0; i < 120; i++) {
      const s =
        [...document.scripts].find(el => /\/js\/index-[^/]+\.js/.test(el.src)) ||
        document.querySelector('script[type="module"][src]');
      if (s?.src) return s;
      await sleep(25);
    }
    return null;
  };

  const DEFAULT_CFG = {
    // Combat
    autoBattle: false,
    godMode: false,
    oneShot: false,
    infEnergy: false,
    dmgMult: 1,
    noPopups: false,
    noJunk: false,
    // Deck
    cardUpgraded: false,
    // World
    freezeFoes: false,
    // Misc
    speedMult: 1,
    noVisualFx: false,
    watermark: true,
    // UI state
    menuOpen: true,
    menuCollapsed: false,
    activeTab: 'combat',
  };

  const loadCfg = () => {
    const out = { ...DEFAULT_CFG };
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      if (saved && typeof saved === 'object') {
        for (const k of Object.keys(DEFAULT_CFG)) {
          if (typeof saved[k] === typeof DEFAULT_CFG[k]) out[k] = saved[k];
        }
      }
    } catch {}
    return out;
  };

  const cfg = loadCfg();
  const saveCfg = () => {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
  };

  const detectMobile = () => {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const small = Math.min(window.innerWidth || 9999, window.innerHeight || 9999) <= 700;
    const ua = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(nav?.userAgent || '');
    return !!(coarse || ua || (small && ((nav?.maxTouchPoints || 0) > 0 || 'ontouchstart' in window)));
  };
  const detectMac = () => {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    return /Mac/i.test(nav?.platform || nav?.userAgent || '');
  };

  let isMobile = detectMobile();
  let isMac = !isMobile && detectMac();
  const isToggleKey = e => {
    if (e.repeat) return false;
    if (e.key === 'Insert' || e.code === 'Insert' || e.key === 'Help' || e.code === 'Help') return true;
    return isMac && e.code === 'ShiftRight' && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
  };

  // Detect whether the original unpatched game module is still booting (Userscript @run-at document-start)
  // vs already running interactively (Console / Bookmarklet hot-reload).
  const origStillBooting =
    document.readyState === 'loading' || !!document.getElementById('boot') || !document.getElementById('ui');

  // If hot-reloading while already in a run (not on TitleScreen `#ide`), flush the old module's
  // overworld progress to localStorage via `beforeunload` BEFORE locking Storage.prototype.setItem,
  // and detect whether the user was in a normal run (`crab-save`) or endless loop (`crab-loop`).
  let flushedSaveMode = null;
  if (!origStillBooting && document.getElementById('ui') && !document.getElementById('ide')) {
    const probeSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage) {
        if (k === 'crab-loop') flushedSaveMode = 'loop';
        else if (k === 'crab-hard') flushedSaveMode = 'hard';
        else if (k === 'crab-save') flushedSaveMode = 'normal';
      }
      return probeSet.call(this, k, v);
    };
    try { window.dispatchEvent(new Event('beforeunload')); } catch {}
    Storage.prototype.setItem = probeSet;
  }

  // --- Generation-Tagged Isolation Guards (rAF, localStorage, Web Audio, HTMLAudio) ---
  const GEN = Date.now() ^ Math.floor(Math.random() * 1e9);

  const origRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => {
    if (cb && cb.__chaGen === GEN) return origRAF(cb);
    return 0;
  };
  const taggedRAF = cb => {
    if (typeof cb === 'function') cb.__chaGen = GEN;
    return origRAF(cb);
  };
  const taggedRAFOn = (ctx, cb) => {
    if (ctx === window || ctx == null) return taggedRAF(cb);
    return ctx.requestAnimationFrame(cb);
  };

  const origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && PROTECT_KEYS.has(k)) return;
    return origSetItem.call(this, k, v);
  };
  const safeSetItem = (k, v) => origSetItem.call(localStorage, k, v);

  // Audio isolation: guarantees ZERO overlapping BGM in both Userscript and Console hot-reload
  const OrigAudioCtx = window.AudioContext || window.webkitAudioContext;
  const OrigWebkitAudioCtx = window.webkitAudioContext;
  const OrigAudio = window.Audio;
  const BaseAudioCtxProto = (window.BaseAudioContext || OrigAudioCtx)?.prototype;
  const AudioCtxProto = OrigAudioCtx?.prototype;
  const origClose = AudioCtxProto?.close;
  const origSuspend = AudioCtxProto?.suspend;
  const origResume = AudioCtxProto?.resume;
  const origStateDesc = BaseAudioCtxProto && Object.getOwnPropertyDescriptor(BaseAudioCtxProto, 'state');
  const origTimeDesc = BaseAudioCtxProto && Object.getOwnPropertyDescriptor(BaseAudioCtxProto, 'currentTime');
  const origBufStart = window.AudioBufferSourceNode?.prototype?.start;
  const origOscStart = window.OscillatorNode?.prototype?.start;
  const origMediaPlay = window.HTMLMediaElement?.prototype?.play;

  const killOldAudioCtx = ctx => {
    if (!ctx || ctx.__chaGen === GEN || ctx.__chaKilled) return;
    ctx.__chaKilled = true;
    try { origSuspend?.call(ctx)?.catch?.(() => {}); } catch {}
    try { origClose?.call(ctx)?.catch?.(() => {}); } catch {}
  };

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

  if (OrigAudioCtx) {
    window.AudioContext = SilentAudioCtx;
    if (OrigWebkitAudioCtx) window.webkitAudioContext = SilentAudioCtx;
  }
  if (OrigAudio) {
    window.Audio = SilentAudio;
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
    window.AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context && this.context.__chaGen !== GEN) {
        killOldAudioCtx(this.context);
        return;
      }
      return origBufStart.apply(this, args);
    };
  }
  if (origOscStart) {
    window.OscillatorNode.prototype.start = function (...args) {
      if (this.context && this.context.__chaGen !== GEN) {
        killOldAudioCtx(this.context);
        return;
      }
      return origOscStart.apply(this, args);
    };
  }
  if (origMediaPlay) {
    window.HTMLMediaElement.prototype.play = function (...args) {
      if (this.__chaGen !== GEN) {
        this.muted = true;
        try { this.pause(); } catch {}
        return Promise.resolve();
      }
      return origMediaPlay.apply(this, args);
    };
  }

  const restoreGlobals = () => {
    window.requestAnimationFrame = origRAF;
    Storage.prototype.setItem = origSetItem;
    if (OrigAudioCtx) window.AudioContext = OrigAudioCtx;
    if (OrigWebkitAudioCtx) window.webkitAudioContext = OrigWebkitAudioCtx;
    if (OrigAudio) window.Audio = OrigAudio;
    if (origStateDesc && BaseAudioCtxProto) Object.defineProperty(BaseAudioCtxProto, 'state', origStateDesc);
    if (origTimeDesc && BaseAudioCtxProto) Object.defineProperty(BaseAudioCtxProto, 'currentTime', origTimeDesc);
    if (origResume && AudioCtxProto) AudioCtxProto.resume = origResume;
    if (origBufStart) window.AudioBufferSourceNode.prototype.start = origBufStart;
    if (origOscStart) window.OscillatorNode.prototype.start = origOscStart;
    if (origMediaPlay) window.HTMLMediaElement.prototype.play = origMediaPlay;
  };

  // Trigger old module's window keydown audio handler (`ae`) with a harmless key so any
  // already-running old AudioContext is closed immediately (or locked to SilentAudioCtx).
  const silenceOldAudio = () => {
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', code: '' }));
    } catch {}
    try {
      document.querySelectorAll('audio').forEach(a => {
        if (a.__chaGen !== GEN) { a.muted = true; a.pause(); a.src = ''; }
      });
    } catch {}
  };

  if (!origStillBooting) {
    silenceOldAudio();
  }

  // Stop any DOM/WebGL left by the initial unpatched module
  const cleanupOldDom = (keepBootCover = false) => {
    silenceOldAudio();
    if (!document.body) return;
    for (const child of [...document.body.children]) {
      if (child.id === 'crabhook-adv-root') continue;
      if (keepBootCover && child.id === 'boot' && child.dataset?.chaCover === '1') continue;
      if (
        child.tagName === 'CANVAS' ||
        child.id === 'ui' ||
        child.id === 'flash' ||
        child.id === 'tip' ||
        child.id === 'boot' ||
        child.classList?.contains('world') ||
        child.classList?.contains('battle') ||
        child.classList?.contains('story') ||
        child.classList?.contains('modal') ||
        child.classList?.contains('popup')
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
    document.body.classList.remove('dragging', 'talking', 'stripped');
  };

  const ensureStylesheets = urls => {
    if (!urls?.length || !document.head) return;
    const loaded = new Set([...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href));
    for (const href of urls) {
      if (loaded.has(href)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.crossOrigin = '';
      link.href = href;
      document.head.appendChild(link);
    }
  };

  let rtApi = null;
  let menuWin = null;
  let uiSync = null;

  const hack = {
    _loading: true,
    _mounted: false,
    _raf: taggedRAF,
    _rafOn: taggedRAFOn,
    _setItem: safeSetItem,
    _AudioCtx: PatchedAudioCtx,
    _Audio: PatchedAudio,
    cfg,
    _attach(symbols) {
      attachCrabHookBridge(hack, symbols);
    },
    _bind(api) {
      rtApi = api;
      api.applySpeed(cfg.speedMult);
      uiSync?.(true);
    },
    toggleUI(force) {
      if (!menuWin) return;
      cfg.menuOpen = typeof force === 'boolean' ? force : !cfg.menuOpen;
      menuWin.style.display = cfg.menuOpen ? 'block' : 'none';
      saveCfg();
    },
  };
  window.__CHA__ = hack;

  // In Userscript `@run-at document-start`, watch the original module finish its silent initial boot
  // (no rAF, no AudioContext, no storage writes) and seamlessly keep `#boot` on screen during our swap
  // so there is ZERO flicker, ZERO race condition, ZERO double canvas, and ZERO double BGM.
  let bootHtml = '';
  const waitOrigBootPromise = origStillBooting
    ? (async () => {
        await waitBody();
        const captureBoot = () => {
          const b = document.getElementById('boot');
          if (b && !b.dataset.chaCover && !bootHtml) bootHtml = b.innerHTML;
        };
        captureBoot();
        if (document.getElementById('ui') && !document.getElementById('boot')) return;

        await new Promise(resolve => {
          let done = false;
          const finish = insertCover => {
            if (done) return;
            done = true;
            mo.disconnect();
            clearTimeout(timer);
            if (insertCover && bootHtml && !document.getElementById('boot')) {
              const cover = document.createElement('div');
              cover.id = 'boot';
              cover.dataset.chaCover = '1';
              cover.innerHTML = bootHtml;
              document.body.appendChild(cover);
            }
            resolve();
          };
          const mo = new MutationObserver(() => {
            captureBoot();
            if (document.getElementById('ui') && !document.getElementById('boot')) {
              finish(true);
            }
          });
          mo.observe(document.body, { childList: true });
          const timer = setTimeout(() => finish(false), 15000);
        });
      })()
    : Promise.resolve();

  const scriptEl = await waitScript();
  if (!scriptEl?.src) {
    hack._loading = false;
    restoreGlobals();
    console.error('[CrabHook-Adv] Game module script not found on this page.');
    return;
  }

  // Fetch entry script (and split game chunk if Vite code-split) in parallel with original preload
  let gameCode;
  let moduleBaseUrl;
  let extraCssUrls = [];
  try {
    const entryRes = await fetch(scriptEl.src, { cache: 'default' });
    if (!entryRes.ok) throw new Error('HTTP ' + entryRes.status);
    const entryCode = await entryRes.text();

    const split = resolveSplitEntry(scriptEl.src, entryCode);
    if (split) {
      extraCssUrls = split.cssUrls;
      const gameRes = await fetch(split.gameUrl, { cache: 'default' });
      if (!gameRes.ok) throw new Error('HTTP ' + gameRes.status + ' (' + split.gameUrl + ')');
      gameCode = await gameRes.text();
      moduleBaseUrl = new URL('./', split.gameUrl).href;
    } else {
      gameCode = entryCode;
      moduleBaseUrl = new URL('./', scriptEl.src).href;
    }
  } catch (err) {
    hack._loading = false;
    restoreGlobals();
    console.error('[CrabHook-Adv] Failed to fetch game bundle:', err);
    return;
  }

  const { code: patchedCode, symbols } = patchGameCode(gameCode, moduleBaseUrl);
  const missingCritical = ['BattleEngine', 'STATE', 'CARDS'].filter(k => !symbols[k]);
  if (missingCritical.length) {
    console.warn('[CrabHook-Adv] Some game symbols were not matched:', missingCritical.join(', '));
  }

  await waitBody();
  await waitOrigBootPromise;
  ensureStylesheets(extraCssUrls);
  cleanupOldDom(origStillBooting);

  const blobUrl = URL.createObjectURL(new Blob([patchedCode], { type: 'text/javascript' }));
  try {
    const mod = await import(blobUrl);
    if (typeof mod?.launch === 'function') {
      if (flushedSaveMode && rtApi?.resumeRun) {
        await mod.launch(() => rtApi.resumeRun(flushedSaveMode));
      } else {
        await mod.launch();
      }
    } else if (flushedSaveMode && rtApi?.resumeRun) {
      await rtApi.resumeRun(flushedSaveMode);
    }
  } catch (err) {
    hack._loading = false;
    restoreGlobals();
    document.querySelector('#boot[data-cha-cover="1"]')?.remove();
    console.error('[CrabHook-Adv] Failed to boot patched game module:', err);
    return;
  } finally {
    document.querySelector('#boot[data-cha-cover="1"]')?.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
  }

  // --- Mount Isolated Shadow DOM Dear ImGui Overlay ---
  const oldRoot = document.getElementById('crabhook-adv-root');
  if (oldRoot) oldRoot.remove();

  const host = document.createElement('div');
  host.id = 'crabhook-adv-root';
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `<style>${__STYLE_CSS__}</style>
  <div class="wm" id="wm"></div>
  <button class="mob-btn" id="mob-btn">Menu</button>
  <div class="win" id="win">
    <div class="tb" id="tb">
      <button class="ib" id="col" title="Collapse"><span class="tri"></span></button>
      <span class="tt" id="tt">CrabHook Adventure [INS]</span>
      <button class="ib" id="cls" title="Hide">x</button>
    </div>
    <div class="content">
      <div class="tabs" id="tabs">
        <button class="tab active" data-t="combat">Combat</button>
        <button class="tab" data-t="deck">Deck</button>
        <button class="tab" data-t="world">World</button>
        <button class="tab" data-t="misc">Misc</button>
      </div>

      <div class="pane active" data-p="combat">
        <div class="sep">Survival</div>
        <label class="chk"><input type="checkbox" data-c="godMode"><span>God Mode</span></label>
        <label class="chk"><input type="checkbox" data-c="noPopups"><span>No Popups</span></label>
        <label class="chk"><input type="checkbox" data-c="noJunk"><span>No Junk Cards</span></label>
        <button class="btn" id="b-clear-fx">Clear Popups &amp; Debuffs</button>

        <div class="sep">Offense</div>
        <label class="chk"><input type="checkbox" data-c="oneShot"><span>OneShot</span></label>
        <label class="chk"><input type="checkbox" data-c="infEnergy"><span>Infinite Energy (0-Cost)</span></label>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-dmg" min="1" max="20" step="1"><span class="sval" id="v-dmg">1x</span></div>
          <span>Damage Mult</span>
        </div>

        <div class="sep">Battle Actions</div>
        <label class="chk"><input type="checkbox" data-c="autoBattle"><span>Auto Battle</span></label>
        <div class="grid2">
          <button class="btn" id="b-win">Instant Win</button>
          <button class="btn" id="b-block">+999 Block</button>
        </div>
        <div class="grid2">
          <button class="btn" id="b-draw">Draw +3</button>
          <button class="btn" id="b-en">+3 Energy</button>
        </div>
      </div>

      <div class="pane" data-p="deck">
        <div class="sep">Add Card</div>
        <input type="text" id="card-filter" placeholder="Filter cards...">
        <select id="card-sel"></select>
        <label class="chk"><input type="checkbox" data-c="cardUpgraded"><span>Upgraded (+)</span></label>
        <div class="grid2">
          <button class="btn" id="b-card-hand">Add to Hand</button>
          <button class="btn" id="b-card-deck">Add to Deck</button>
        </div>

        <div class="sep">Deck Tools</div>
        <div class="grid2">
          <button class="btn" id="b-up-all">Upgrade All</button>
          <button class="btn" id="b-purge">Purge Junk</button>
        </div>

        <div class="sep">Relics</div>
        <select id="relic-sel"></select>
        <div class="grid2">
          <button class="btn" id="b-add-relic">Add Relic</button>
          <button class="btn" id="b-all-relics">Unlock All Relics</button>
        </div>
      </div>

      <div class="pane" data-p="world">
        <div class="sep">Run Stats</div>
        <div class="row">
          <input type="number" id="in-hp" placeholder="HP" value="999">
          <button class="btn" id="b-hp">Set HP</button>
          <button class="btn" id="b-maxhp">Set MaxHP</button>
        </div>
        <div class="row">
          <input type="number" id="in-gold" placeholder="Gold" value="9999">
          <button class="btn" id="b-gold">Set Gold</button>
        </div>
        <div class="grid4">
          <button class="btn" id="b-g500">+500G</button>
          <button class="btn" id="b-g10k">+10KG</button>
          <button class="btn" id="b-g99k">99.9K</button>
          <button class="btn" id="b-heal">Heal</button>
        </div>

        <div class="sep">Exploration</div>
        <label class="chk"><input type="checkbox" data-c="freezeFoes"><span>Freeze Foes (No Aggro)</span></label>
        <div class="grid2">
          <button class="btn" id="b-map">Reveal Map</button>
          <button class="btn" id="b-gates">Unlock Gates</button>
        </div>
        <button class="btn" id="b-services">Reset Shops &amp; Events</button>

        <div class="sep">Boss Fight</div>
        <div class="grid5">
          <button class="btn" data-boss="react">React</button>
          <button class="btn" data-boss="kubernetes">K8s</button>
          <button class="btn" data-boss="archlinux">Arch</button>
          <button class="btn" data-boss="cplusplus">C++</button>
          <button class="btn" data-boss="unsafe">Omega</button>
        </div>
      </div>

      <div class="pane" data-p="misc">
        <div class="sep">Engine &amp; Visuals</div>
        <div class="sline">
          <div class="swrap"><input type="range" id="s-spd" min="1" max="5" step="0.25"><span class="sval" id="v-spd">1.00x</span></div>
          <span>Game Speed</span>
        </div>
        <label class="chk"><input type="checkbox" data-c="noVisualFx"><span>No Visual FX</span></label>
        <label class="chk"><input type="checkbox" data-c="watermark"><span>Watermark</span></label>

        <div class="sep">Progression</div>
        <button class="btn" id="b-codex">Unlock All Codex</button>
        <button class="btn" id="b-ach">Unlock All Achievements</button>
        <button class="btn" id="b-endless">Unlock Endless &amp; Hard</button>

        <div class="sep">Save Management</div>
        <div class="grid2">
          <button class="btn warn" id="b-reset-run">Reset Run</button>
          <button class="btn warn" id="b-reset-meta">Reset Meta</button>
        </div>
      </div>
    </div>
  </div>`;

  const $s = q => shadow.querySelector(q);
  const $$s = q => [...shadow.querySelectorAll(q)];

  menuWin = $s('#win');
  const wmEl = $s('#wm');
  const mobBtn = $s('#mob-btn');
  const titleEl = $s('#tt');
  const cardFilterEl = $s('#card-filter');
  const cardSelEl = $s('#card-sel');
  const relicSelEl = $s('#relic-sel');

  const applyPlatformLayout = () => {
    isMobile = detectMobile();
    isMac = !isMobile && detectMac();
    menuWin.classList.toggle('mobile', isMobile);
    wmEl.classList.toggle('mobile', isMobile);
    mobBtn.style.display = isMobile ? 'block' : 'none';
    titleEl.textContent = isMobile
      ? 'CrabHook Adventure'
      : isMac
        ? 'CrabHook Adventure [R-Shift]'
        : 'CrabHook Adventure [INS]';
  };
  applyPlatformLayout();
  window.addEventListener('resize', applyPlatformLayout);

  mobBtn.addEventListener('click', () => hack.toggleUI());

  // Stop clicks/keys inside our menu from leaking to game / Vue listeners
  menuWin.addEventListener('pointerdown', e => e.stopPropagation());
  menuWin.addEventListener('mousedown', e => e.stopPropagation());
  menuWin.addEventListener('keydown', e => {
    if (!isToggleKey(e)) e.stopPropagation();
  });

  // Restore saved window state
  menuWin.style.display = cfg.menuOpen ? 'block' : 'none';
  menuWin.classList.toggle('collapsed', !!cfg.menuCollapsed);

  $s('#col').addEventListener('click', e => {
    e.stopPropagation();
    cfg.menuCollapsed = !cfg.menuCollapsed;
    menuWin.classList.toggle('collapsed', cfg.menuCollapsed);
    saveCfg();
  });
  $s('#cls').addEventListener('click', e => {
    e.stopPropagation();
    hack.toggleUI(false);
  });

  // Draggable title bar (desktop + touch)
  let drag = null;
  $s('#tb').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = menuWin.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    $s('#tb').setPointerCapture?.(e.pointerId);
  });
  $s('#tb').addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = Math.max(4, Math.min(window.innerWidth - 60, e.clientX - drag.dx));
    const y = Math.max(4, Math.min(window.innerHeight - 28, e.clientY - drag.dy));
    menuWin.style.left = x + 'px';
    menuWin.style.top = y + 'px';
  });
  const endDrag = () => { drag = null; };
  $s('#tb').addEventListener('pointerup', endDrag);
  $s('#tb').addEventListener('pointercancel', endDrag);

  // Tabs
  const activateTab = t => {
    cfg.activeTab = t;
    $$s('.tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    $$s('.pane').forEach(p => p.classList.toggle('active', p.dataset.p === t));
    saveCfg();
  };
  $$s('.tab').forEach(b => b.addEventListener('click', () => activateTab(b.dataset.t)));
  activateTab(['combat', 'deck', 'world', 'misc'].includes(cfg.activeTab) ? cfg.activeTab : 'combat');

  // Checkboxes
  $$s('input[type="checkbox"][data-c]').forEach(cb => {
    const k = cb.dataset.c;
    cb.checked = !!cfg[k];
    cb.addEventListener('change', () => {
      cfg[k] = cb.checked;
      saveCfg();
      if (k === 'infEnergy' || k === 'oneShot') rtApi?.syncCombat();
      if (k === 'autoBattle' && cfg.autoBattle) rtApi?.stepAutoBattle?.();
      if (k === 'watermark' || k === 'autoBattle') updateWatermark();
    });
  });

  // Sliders
  const sDmg = $s('#s-dmg'), vDmg = $s('#v-dmg');
  sDmg.value = String(cfg.dmgMult);
  vDmg.textContent = cfg.dmgMult + 'x';
  sDmg.addEventListener('input', () => {
    cfg.dmgMult = Number(sDmg.value) || 1;
    vDmg.textContent = cfg.dmgMult + 'x';
    saveCfg();
    rtApi?.syncCombat();
  });

  const sSpd = $s('#s-spd'), vSpd = $s('#v-spd');
  sSpd.value = String(cfg.speedMult);
  vSpd.textContent = Number(cfg.speedMult).toFixed(2) + 'x';
  sSpd.addEventListener('input', () => {
    cfg.speedMult = Number(sSpd.value) || 1;
    vSpd.textContent = cfg.speedMult.toFixed(2) + 'x';
    saveCfg();
    rtApi?.applySpeed(cfg.speedMult);
  });

  // Populate card & relic dropdowns
  let allCards = [];
  const renderCardOptions = () => {
    const q = (cardFilterEl.value || '').trim().toLowerCase();
    const prev = cardSelEl.value;
    cardSelEl.innerHTML = '';
    for (const c of allCards) {
      const lbl = `${c.name} [${c.id} | ${c.cost}E | ${c.school}]`;
      if (q && !lbl.toLowerCase().includes(q)) continue;
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = lbl;
      cardSelEl.appendChild(opt);
    }
    if (prev && [...cardSelEl.options].some(o => o.value === prev)) cardSelEl.value = prev;
  };
  cardFilterEl.addEventListener('input', renderCardOptions);

  const populateLists = () => {
    if (!rtApi) return;
    allCards = rtApi.getCards();
    renderCardOptions();
    relicSelEl.innerHTML = '';
    for (const r of rtApi.getRelics()) {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.name} [${r.id}]`;
      relicSelEl.appendChild(opt);
    }
  };

  // Combat buttons
  $s('#b-clear-fx').addEventListener('click', () => rtApi?.clearPopupsAndDebuffs());
  $s('#b-win').addEventListener('click', () => rtApi?.instantWin());
  $s('#b-block').addEventListener('click', () => rtApi?.addBlock(999));
  $s('#b-draw').addEventListener('click', () => rtApi?.drawCards(3));
  $s('#b-en').addEventListener('click', () => rtApi?.refillEnergy());

  // Deck & Relic buttons
  $s('#b-card-hand').addEventListener('click', () => rtApi?.addCardToHand(cardSelEl.value, cfg.cardUpgraded));
  $s('#b-card-deck').addEventListener('click', () => rtApi?.addCardToDeck(cardSelEl.value, cfg.cardUpgraded));
  $s('#b-up-all').addEventListener('click', () => rtApi?.upgradeAllDeck());
  $s('#b-purge').addEventListener('click', () => rtApi?.purgeJunk());
  $s('#b-add-relic').addEventListener('click', () => rtApi?.addRelic(relicSelEl.value));
  $s('#b-all-relics').addEventListener('click', () => rtApi?.unlockAllRelics());

  // World & Run buttons
  $s('#b-hp').addEventListener('click', () => rtApi?.setHp($s('#in-hp').value));
  $s('#b-maxhp').addEventListener('click', () => rtApi?.setMaxHp($s('#in-hp').value));
  $s('#b-gold').addEventListener('click', () => rtApi?.setGold($s('#in-gold').value));
  $s('#b-g500').addEventListener('click', () => rtApi?.addGold(500));
  $s('#b-g10k').addEventListener('click', () => rtApi?.addGold(10000));
  $s('#b-g99k').addEventListener('click', () => rtApi?.setGold(99999));
  $s('#b-heal').addEventListener('click', () => rtApi?.fullHeal());
  $s('#b-map').addEventListener('click', () => rtApi?.revealMap());
  $s('#b-gates').addEventListener('click', () => rtApi?.unlockGates());
  $s('#b-services').addEventListener('click', () => rtApi?.resetWorldServices());
  $$s('[data-boss]').forEach(btn =>
    btn.addEventListener('click', () => rtApi?.fightBoss(btn.dataset.boss))
  );

  // Meta & Save buttons (2-click confirm on destructive resets)
  $s('#b-codex').addEventListener('click', () => rtApi?.unlockCodex());
  $s('#b-ach').addEventListener('click', () => rtApi?.unlockAchievements());
  $s('#b-endless').addEventListener('click', () => rtApi?.unlockEndless());

  const bindConfirm = (btn, origLabel, fn) => {
    let armed = false, timer = 0;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = 'Confirm?';
        timer = setTimeout(() => { armed = false; btn.textContent = origLabel; }, 3000);
      } else {
        clearTimeout(timer);
        armed = false;
        btn.textContent = origLabel;
        fn();
      }
    });
  };
  bindConfirm($s('#b-reset-run'), 'Reset Run', () => rtApi?.resetRunSave());
  bindConfirm($s('#b-reset-meta'), 'Reset Meta', () => rtApi?.resetMetaSave());

  // Watermark updater
  const updateWatermark = () => {
    wmEl.style.display = cfg.watermark ? 'block' : 'none';
    if (!cfg.watermark) return;
    if (!rtApi) {
      wmEl.innerHTML = '<b>CrabHook Adv</b><span class="dim">|</span>Loading...';
      return;
    }
    const st = rtApi.getState();
    const parts = [`<b>CrabHook Adv</b>`, `${st.fps} fps`];
    if (st.inRun) {
      const hpCls = st.hp <= Math.max(1, st.maxHp * 0.25) ? ' class="hp-low"' : '';
      parts.push(`HP: <span${hpCls}>${st.hp}/${st.maxHp}</span>`);
      parts.push(`Gold: ${st.gold}`);
      parts.push(`Deck: ${st.deckCount}`);
      parts.push(`Relics: ${st.relicCount}`);
      if (st.inBattle) {
        parts.push(`Turn: ${st.turn} (${st.energy}/${st.maxEnergy}E)`);
        if (cfg.autoBattle) parts.push('AUTO');
      } else if (st.depth) parts.push(`Depth: ${st.depth}`);
    } else {
      parts.push(`Codex: ${st.codexCount}/${st.codexTotal}`);
      parts.push(`Ach: ${st.achCount}/${st.achTotal}`);
    }
    wmEl.innerHTML = parts.join('<span class="dim">|</span>');
  };

  uiSync = full => {
    if (full) populateLists();
    updateWatermark();
  };

  if (rtApi) populateLists();
  updateWatermark();
  setInterval(updateWatermark, 250);

  // Global toggle hotkey (INS / macOS Right Shift)
  window.addEventListener('keydown', e => {
    if (isToggleKey(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      hack.toggleUI();
    }
  }, true);

  hack._loading = false;
  hack._mounted = true;
  console.log('[CrabHook-Adv] Loaded successfully. Press INS to toggle menu.');
})();
