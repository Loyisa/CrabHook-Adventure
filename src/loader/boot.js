// Module discovery, mobile `?in` shell forwarding, early (`document-start`) & late hot-reload boot.

import { patchGameCode, resolveSplitEntry } from './patcher.js';
import { prepareLocales } from './locales.js';
import { installIsolation } from './isolation.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function waitBody() {
  if (document.body) return document.body;
  await new Promise(resolve => {
    if (document.body) return resolve();
    const mo = new MutationObserver(() => {
      if (document.body) {
        mo.disconnect();
        resolve();
      }
    });
    mo.observe(document.documentElement || document, { childList: true, subtree: true });
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        mo.disconnect();
        resolve();
      },
      { once: true },
    );
  });
  return document.body;
}

// Some mobile userscript managers only execute at top level. Wait for the
// real game document, and keep the same listener for iframe reloads.
export async function handleMobileOuterShell(getEntrySource) {
  if (window !== top || !matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('in'))
    return false;
  const find = () =>
    [...document.querySelectorAll('iframe[src]')].find(frame => {
      try {
        const u = new URL(frame.src);
        return u.origin === location.origin && u.pathname === location.pathname && u.searchParams.has('in');
      } catch {
        return false;
      }
    });
  let frame = find();
  if (!frame) {
    await waitBody();
    for (let i = 0; i < 45 && !(frame = find()); i++) {
      if (document.getElementById('ui')) break;
      await sleep(50);
    }
  }
  if (!frame) return false;
  const ready = () => {
    if (!frame.isConnected) return true;
    try {
      const doc = frame.contentDocument,
        child = frame.contentWindow;
      if (
        !doc?.documentElement ||
        doc.location.origin !== location.origin ||
        doc.location.pathname !== location.pathname ||
        !new URLSearchParams(doc.location.search).has('in')
      )
        return false;
      if (child.__CHA__?._loading || child.__CHA__?._mounted || doc.getElementById('crabhook-adv-root')) return true;
      const source = getEntrySource?.();
      if (source) child.Function(source)();
      return true;
    } catch {
      return false;
    }
  };
  const mount = () => setTimeout(ready, 0);
  frame.addEventListener('load', mount);
  for (let i = 0; i < 100; i++) {
    await sleep(30);
    if (ready()) break;
  }
  return true;
}

async function waitScript() {
  for (let i = 0; i < 120; i++) {
    const s =
      [...document.scripts].find(el => /\/js\/index-[^/]+\.js/.test(el.src)) ||
      document.querySelector('script[type="module"][src]');
    if (s?.src) return s;
    await sleep(25);
  }
  return null;
}

function ensureStylesheets(urls) {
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
}

function flushActiveRunSave() {
  let mode = null;
  if (document.getElementById('ui') && !document.getElementById('ide') && !document.getElementById('home')) {
    const probeSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage) {
        if (k === 'crab-loop') mode = 'loop';
        else if (k === 'crab-hard') mode = 'hard';
        else if (k === 'crab-dark-ng') mode = 'dark-ng';
        else if (k === 'crab-dark-0') mode = 'dark-raw';
        else if (k === 'crab-dark') mode = 'dark';
        else if (k === 'crab-ops') mode = 'ops';
        else if (k === 'crab-rush') mode = 'rush';
        else if (k === 'crab-save-4') mode = 'ch4';
        else if (k === 'crab-save-3') mode = 'ch3';
        else if (k === 'crab-save-4') mode = 'ch4';
        else if (k === 'crab-save-2') mode = 'ch2';
        else if (k === 'crab-save') mode = 'normal';
      }
      return probeSet.call(this, k, v);
    };
    try {
      window.dispatchEvent(new Event('beforeunload'));
    } catch {}
    Storage.prototype.setItem = probeSet;
  }
  return mode;
}

function watchOriginalBootFinish() {
  let bootHtml = '';
  return (async () => {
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
  })();
}

export async function bootPatchedGame({ hack, getApi }) {
  // Detect Userscript `@run-at document-start` vs Console/Bookmarklet hot-reload
  const origStillBooting =
    document.readyState === 'loading' || !!document.getElementById('boot') || !document.getElementById('ui');

  const flushedSaveMode = origStillBooting ? null : flushActiveRunSave();

  const iso = installIsolation({ silenceImmediately: !origStillBooting });
  hack._raf = iso.taggedRAF;
  hack._rafOn = iso.taggedRAFOn;
  hack._setItem = iso.safeSetItem;
  hack._removeItem = iso.safeRemoveItem;
  hack._AudioCtx = iso.PatchedAudioCtx;
  hack._Audio = iso.PatchedAudio;
  hack._WebSocket = iso.PatchedWebSocket;

  const waitOrigBootPromise = origStillBooting ? watchOriginalBootFinish() : Promise.resolve();

  const scriptEl = await waitScript();
  if (!scriptEl?.src) {
    hack._loading = false;
    iso.restore();
    console.error('[CrabHook-Adv] Game module script not found on this page.');
    return false;
  }

  let gameCode;
  let moduleBaseUrl;
  let extraCssUrls = [];
  let initHelper = null;
  try {
    const entryRes = await fetch(scriptEl.src, { cache: 'default' });
    if (!entryRes.ok) throw new Error('HTTP ' + entryRes.status);
    const entryCode = await entryRes.text();

    const split = resolveSplitEntry(scriptEl.src, entryCode);
    if (split) {
      extraCssUrls = split.cssUrls;
      initHelper = split.initHelper || null;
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
    iso.restore();
    console.error('[CrabHook-Adv] Failed to fetch game bundle:', err);
    return false;
  }

  let { code: patchedCode, symbols } = patchGameCode(gameCode, moduleBaseUrl);
  const missingCritical = ['BattleEngine', 'STATE', 'CARDS'].filter(k => !symbols[k]);
  if (missingCritical.length) {
    console.warn('[CrabHook-Adv] Some game symbols were not matched:', missingCritical.join(', '));
  }

  await waitBody();
  await waitOrigBootPromise;
  ensureStylesheets(extraCssUrls);
  try {
    patchedCode = await prepareLocales(patchedCode, initHelper, moduleBaseUrl);
  } catch (err) {
    console.warn('[CrabHook] Language adapter unavailable', err);
  }
  iso.cleanupOldDom(origStillBooting);

  const blobUrl = URL.createObjectURL(new Blob([patchedCode], { type: 'text/javascript' }));
  try {
    // V13+: ensure async locale/helper pre-init (e.g. zh-HK/zh-TW translator table) runs before top-level game evaluation
    if (initHelper?.url && initHelper.exportName) {
      try {
        const helperMod = await import(initHelper.url);
        await helperMod?.[initHelper.exportName]?.();
      } catch {}
    }
    const mod = await import(blobUrl);
    const api = getApi();
    if (typeof mod?.launch === 'function') {
      if (flushedSaveMode && api?.resumeRun) {
        await mod.launch(() => api.resumeRun(flushedSaveMode));
      } else {
        await mod.launch();
      }
    } else if (flushedSaveMode && api?.resumeRun) {
      await api.resumeRun(flushedSaveMode);
    }
  } catch (err) {
    hack._loading = false;
    iso.restore();
    document.querySelector('#boot[data-cha-cover="1"]')?.remove();
    console.error('[CrabHook-Adv] Failed to boot patched game module:', err);
    return false;
  } finally {
    document.querySelector('#boot[data-cha-cover="1"]')?.remove();
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
      if (initHelper?.url?.startsWith('blob:')) URL.revokeObjectURL(initHelper.url);
    }, 8000);
  }

  return true;
}
