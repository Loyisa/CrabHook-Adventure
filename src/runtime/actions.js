import { msg } from '../lang/index.js';
// Runtime actions exposed to the ImGui overlay: Combat, Deck, Relics, World/Run, Bosses, Meta, Saves.
// All balance-affecting actions are blocked in Online Co-op mode (`isOnlineMode`).

import { isJunkCard } from './cards/meta.js';
import { isOnlineMode } from './online.js';
import { evaluateChoices, evaluateForgeResult } from './advisor/index.js';

export function createActions(
  H,
  S,
  { applySpeed, syncDarkMode, stepAutoBattle, stepAutoQte, getBattleHint },
  env = {},
) {
  const {
    CARDS,
    RELICS,
    RELIC_TEXT,
    RELIC_TEXT2,
    RELIC_TEXT3,
    RELIC_TEXT4,
    CODEX_LIST,
    CODEX_LIST2,
    CODEX_LIST3,
    CODEX_LIST4,
    ACH_ALL,
    ACH_MAP,
    ACH_MAP2,
    ACH_MAP3,
    ACH_MAP4,
    ACH_MAP_OPS,
    GATES,
    STATE,
    MODALS,
    META,
    ENGINE,
    KEY_SAVE,
    KEY_SAVE2,
    KEY_SAVE3,
    KEY_SAVE4,
    KEY_LOOP,
    KEY_HARD,
    KEY_DARK,
    KEY_DARK_NG,
    KEY_DARK_RAW,
    KEY_OPS,
    KEY_RUSH,
    KEY_META,
    makeCard,
    addRelic,
    addCard,
    saveMeta,
    codexCheck,
    hud,
    saveRun,
    adopt,
    title,
    openMap,
    arrive,
    audioUnlock,
    fightFoe,
    fightFinalBoss,
    CH2,
    CH3,
    CH4,
    OPS,
    SIDE,
    DARK,
    LOCALE_TR,
  } = S;

  const doc = env.doc !== undefined ? env.doc : typeof document !== 'undefined' ? document : null;
  const store = env.storage !== undefined ? env.storage : typeof localStorage !== 'undefined' ? localStorage : null;
  const loc = env.loc !== undefined ? env.loc : typeof location !== 'undefined' ? location : null;
  const removeProtectedKey = k => {
    if (typeof H._removeItem === 'function') H._removeItem(k);
    else store?.removeItem?.(k);
  };

  const refreshBattleUI = () => {
    if (STATE?.bv?.b) {
      try {
        STATE.bv.render(STATE.bv.b.snap());
      } catch {}
    }
    if (STATE?.run && hud) {
      try {
        hud(STATE.bv?.b);
      } catch {}
    }
  };

  // 仅处理本机单人冒险。临时效果随战斗结束。
  const local = () => !isOnlineMode(S);
  function scene() {
    const view = STATE?.bv,
      b = view?.b;
    if (!local() || !b || b.over || b.far) return {};
    const units = [b.player, ...(b.enemies || []).filter(e => e.alive && !e.def?.screen && e.st)];
    return {
      view,
      b,
      units,
      busy:
        view.locked ||
        view.pumping ||
        view.drag ||
        b.paused ||
        b.inspector ||
        b.flags?.compile ||
        b.log?.length ||
        b.player.hp <= 0,
    };
  }
  function repaint() {
    const { view, b } = scene();
    if (b) {
      const snap = b.snap();
      if (view.live?.on) view.fresh = snap;
      view.render(snap);
    }
    if (STATE?.run) hud?.(b);
  }
  function checkedBattle() {
    const state = scene();
    if (!state.b || state.busy) throw Error(msg('ui.error.not_playable'));
    return state;
  }
  function statusInfo(key, n) {
    const def = S.statusDefs?.[key];
    if (def?.name && typeof def.text === 'function') {
      try { return [def.name, def.text(n || 1)]; } catch { /* fall back to the battle view */ }
    }
    const { view } = scene();
    if (!view?.statuses) return;
    const tmp = { sts: document.createElement('div') };
    try {
      view.statuses(tmp, { [key]: n || 1 });
      const tip = tmp.sts.firstElementChild?.dataset.tipHtml;
      if (!tip) return;
      const doc = new DOMParser().parseFromString(tip, 'text/html'),
        title = doc.querySelector('b');
      const name = title?.textContent;
      title?.remove();
      return [name, doc.body.textContent.trim()];
    } catch {}
  }
  function changeValue(unit, key, n) {
    const { units, b } = checkedBattle();
    if (!units.includes(unit)) throw Error(msg('ui.error.stale_target'));
    const shield = key === ':shield',
      target = shield ? unit : unit.st,
      k = shield ? 'block' : key;
    if (
      !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k) ||
      k in Object.prototype ||
      (!shield && !statusInfo(k, 1) && !Object.hasOwn(target, k))
    )
      throw Error(msg('ui.this_effect_cannot_be_changed'));
    const had = Object.hasOwn(target, k),
      before = target[k],
      fresh = unit.fresh?.[k];
    if (had && !Number.isFinite(before)) throw Error(msg('ui.this_effect_does_not_use_stacks'));
    if (!Number.isSafeInteger(n) || n < (['pride', 'liq'].includes(k) ? -999 : 0) || n > (shield ? 999999 : 999))
      throw Error(msg('ui.enter_a_value_within_the_allowed_range'));
    try {
      if (!shield && n === 0) {
        delete target[k];
        if (unit.fresh) delete unit.fresh[k];
      } else target[k] = n;
      repaint();
    } catch (e) {
      if (had) target[k] = before;
      else delete target[k];
      if (fresh !== undefined) unit.fresh[k] = fresh;
      throw e;
    }
  }
  function deckRows() {
    const run = STATE?.run;
    if (!local() || !run) return [];
    const { b } = scene();
    const rows = run.deck.map(c => ({ card: c, instances: [], permanent: true, zone: 'deck' }));
    const map = new Map(rows.map(x => [x.card, x])),
      seen = new Set();
    if (b)
      for (const [zone, pile] of [
        ['hand', b.hand],
        ['draw', b.draw_],
        ['discard', b.discard],
        ['exhaust', b.exhaust],
        ['trash', b.trash],
        ['later', b.later?.map(t => t.card)],
      ]) {
        for (const c of pile || []) {
          if (!c?.id || seen.has(c)) continue;
          seen.add(c);
          let row = map.get(b.home?.get(c.uid));
          if (!row || row.card.id !== c.id) {
            row = { card: c, instances: [], zone, permanent: false };
            rows.push(row);
          }
          row.instances.push(c);
          row.zone = zone;
          if (zone === 'hand') row.live = STATE.bv.snap?.hand?.find(h => h.uid === c.uid);
        }
      }
    return rows.sort((a, b) => Number(b.zone === 'hand') - Number(a.zone === 'hand'));
  }
  function deckChange(card, up) {
    const { b, busy } = scene(),
      run = STATE.run;
    if (!local() || !run || busy) throw Error(msg('ui.error.busy'));
    const rows = deckRows().filter(x => !card || x.card === card);
    if (!rows.length) throw Error(msg('ui.error.stale_deck'));
    if (up === null && (!card || (rows[0].permanent && run.deck.length < 2))) throw Error(msg('ui.keep_at_least_one_card'));
    const undo = [];
    function cut(a, fn) {
      if (!Array.isArray(a)) return;
      for (let i = a.length - 1; i >= 0; i--)
        if (fn(a[i])) {
          const [item] = a.splice(i, 1);
          undo.push(() => a.splice(i, 0, item));
        }
    }
    try {
      for (const r of rows) {
        if (up === null) {
          if (r.permanent) cut(run.deck, c => c === card);
          if (b) {
            const match = c => r.instances.includes(c) || (r.permanent && c && b.home?.get(c.uid) === card);
            for (const pile of [b.hand, b.draw_, b.discard, b.exhaust, b.trash]) cut(pile, match);
            cut(b.later, t => match(t.card));
            if (r.permanent && b.home)
              for (const [uid, source] of b.home)
                if (source === card) {
                  b.home.delete(uid);
                  undo.push(() => b.home.set(uid, source));
                }
          }
        } else if (CARDS[r.card.id]?.up)
          for (const c of new Set([r.card, ...r.instances])) {
            const prev = c.up;
            undo.push(() => (c.up = prev));
            c.up = up;
          }
      }
      repaint();
      if (rows.some(r => r.permanent)) saveRun?.();
    } catch (err) {
      for (const restore of undo.reverse()) restore();
      repaint();
      throw err;
    }
  }
  function redeal() {
    const { b } = checkedBattle(),
      n = Math.min(b.hand.length || 5, 10, b.draw_.length + b.discard.length);
    if (!n) throw Error(msg('ui.no_cards_left_to_draw'));
    const silent = b.silent,
      old = [b.hand, b.draw_, b.discard].map(p => p.slice());
    try {
      b.silent = true;
      const out = b.hand.splice(0, n);
      b.draw(n);
      if (b.hand.length !== Math.max(n, old[0].length)) throw Error(msg('ui.could_not_redraw_your_hand'));
      b.discard.push(...out);
      repaint();
    } catch (e) {
      [b.hand, b.draw_, b.discard].forEach((a, i) => a.splice(0, a.length, ...old[i]));
      throw e;
    } finally {
      b.silent = silent;
    }
  }
  function combatValue(key, n) {
    const { b } = checkedBattle();
    if (
      (key === 'tabs' && !b.ch2) ||
      (key === 'levers' && !b.ch3) ||
      !['energy', 'maxEnergy', 'tabs', 'levers'].includes(key) ||
      !Number.isInteger(n) ||
      n < (key === 'maxEnergy' ? 1 : 0) ||
      n > 999 ||
      !Number.isFinite(b[key])
    )
      throw Error(msg('ui.error.invalid_mode'));
    b[key] = n;
    repaint();
  }
  function runValue(key, n) {
    if (!local() || !STATE.run || !Number.isSafeInteger(n) || n < 0) throw Error(msg('ui.error.invalid_run'));
    const r = STATE.run;
    if (key === 'tickets' && r.side === 'rush' && n <= 999999) r.tickets = n;
    else if (key === 'light' && r.dark && n <= 100) {
      r.dark.light = n;
      const v = STATE.wv;
      if (v?.w && !r.dark.slay) {
        v.w.lit = n > 0;
        v.w.reach = n ? 5 : 2;
        v.w.look?.();
        v.sync?.();
      }
    } else throw Error(msg('ui.error.read_only'));
    repaint();
    saveRun?.();
  }
  function effectBadge(key) {
    const color = key === ':shield' ? '#2f7fd6' : S.statusDefs?.[key]?.color;
    const icon = S.iconSvg?.(key === ':shield' ? 'defend' : key);
    if (color && icon) return { color, icon };
    const tmp = { sts: document.createElement('div') };
    try {
      S.BattleView?.prototype.statuses?.(tmp, { [key]: 1 });
      const st = tmp.sts.firstElementChild;
      if (st) return { color: st.style.getPropertyValue('--c'), icon: st.querySelector('svg')?.outerHTML };
    } catch {}
  }
  function describeCard(card) {
    if (!CARDS?.[card.id] || typeof S.describeCard !== 'function') return;
    try {
      return S.describeCard({ ...card, mask: null, slop: 0 });
    } catch {
      return undefined;
    }
  }

  function previewFace(card, live) {
    if (!CARDS?.[card.id] || !S.renderFace) return;
    // Never change the game's card, battle snapshot or the hard mode glossary.
    const src = live?.id === card.id && !live.mask ? live : describeCard(card);
    if (!src) return;
    return S.renderFace({ ...src, playable: true, slop: 0, pad: [], text: src.plain || src.text });
  }
  function chapterInfo() {
    const r = STATE?.run;
    if (!r || !local()) return {};
    const { b, busy } = scene();
    if (r.ch === 1 && r.hard) return { known: Object.keys(r.hard.known || {}).filter(k => r.hard.known[k]).length };
    if (r.ch !== 4) return {};
    const w = STATE.world?.s,
      s = b?.player?.st || {},
      hints = [];
    const ui = ['cage', 'gyro', 'fold', 'perm'].filter(k => s[k]);
    for (const k of [...ui, 'g_same', 'g_many', 'g_pay']) if (s[k]) hints.push(k);
    if (b?.hand?.some(c => c.id === 'dirty_verify')) hints.push('captcha');
    for (const e of b?.enemies || []) {
      if (!e.alive) continue;
      if (e.st?.bp && !e.hitBp) hints.push(['bp', e.st.bp]);
      if (e.st?.build) hints.push(['build', e.st.build + '%']);
      if (e.st?.slip) hints.push(['slip', e.pend ?? e.st.slip], ['due', Math.max(0, e.due - b.turn)]);
    }
    const map = !STATE.bv && STATE.wv && w?.map?.ch === 4;
    if (map && r.area === 4 && !w.oaDone && Array.isArray(w.map.order)) {
      const order = w.map.order.map(i => ['manager', 'finance', 'legal'][i]);
      hints.push(['order', order.slice(w.oa?.length || 0)]);
    }
    if (map && r.area === 5) hints.push(w.gray ? 'groupB' : 'groupA');
    const pass = map && r.area === 3 && !w.gates?.qr && Number.isInteger(w.code) && Number.isInteger(w.turn);
    return {
      ch4: true,
      hints,
      battle: !!b,
      clear: !!(b?.ch4 && ui.length && !busy && !b.acting && b.freeUi && STATE.bv.pump),
      steps: pass ? Math.max(0, 30 - w.turn + w.code) : null,
    };
  }
  function clearMobile() {
    const { view, b } = checkedBattle();
    if (!chapterInfo().clear) throw Error(msg('ui.error.interference'));
    b.freeUi();
    view.pump();
  }
  function renewPass() {
    if (chapterInfo().steps == null) throw Error(msg('ui.pick_up_a_visitor_pass_first'));
    const w = STATE.world.s,
      old = w.code;
    try {
      w.code = w.turn;
      STATE.wv.sync?.();
      hud?.();
      saveRun?.();
    } catch (e) {
      w.code = old;
      throw e;
    }
  }
  const extended = {
    chapterInfo,
    clearMobile,
    renewPass,
    scene,
    statusInfo,
    statusKeys: () => Object.keys(S.statusDefs || {}),
    statusName: key => S.statusDefs?.[key]?.name,
    describeCard,
    effectBadge,
    previewFace,
    changeValue,
    deckRows,
    deckChange,
    redeal,
    combatValue,
    runValue,
    info: id => CARDS?.[id],
    tickets: () => (STATE.run?.side === 'rush' ? STATE.run.tickets : null),
  };

  return {
    extended,
    applySpeed,
    syncDarkMode,
    stepAutoBattle,
    stepAutoQte,
    getBattleHint,
    evaluatePicks: (kind, items, opts) => evaluateChoices(H, S, kind, items, opts),
    evaluateForge: (cardId, bugs, opts) => evaluateForgeResult(H, S, cardId, bugs, opts),
    getLocaleTranslator: () => (typeof LOCALE_TR === 'function' ? LOCALE_TR : null),
    getDeckSnapshot: () =>
      (STATE?.run?.deck || []).map(c => ({
        id: c.id,
        up: !!c.up,
        bugs: Array.isArray(c.bugs) ? c.bugs : [],
        wear: c.wear,
        canUp: !!(CARDS?.[c.id]?.up && !c.up),
      })),

    async resumeRun(mode) {
      const key =
        mode === 'loop'
          ? KEY_LOOP || 'crab-loop'
          : mode === 'hard'
            ? KEY_HARD || 'crab-hard'
            : mode === 'dark-ng'
              ? KEY_DARK_NG || 'crab-dark-ng'
              : mode === 'dark-raw'
                ? KEY_DARK_RAW || 'crab-dark-0'
                : mode === 'dark'
                  ? KEY_DARK || 'crab-dark'
                  : mode === 'ops'
                    ? KEY_OPS || 'crab-ops'
                    : mode === 'rush'
                      ? (KEY_RUSH || 'crab-rush')
                      : mode === 'ch4'
                        ? (KEY_SAVE4 || 'crab-save-4')
                        : mode === 'ch3'
                          ? (KEY_SAVE3 || 'crab-save-3')
                          : mode === 'ch2'
                            ? (KEY_SAVE2 || 'crab-save-2')
                            : (KEY_SAVE || 'crab-save');
      let saved = null;
      try {
        saved = JSON.parse(store?.getItem(key) || 'null');
      } catch {}
      if (mode === 'rush' && saved?.run && SIDE?.rush?.resume) {
        try {
          audioUnlock?.();
        } catch {}
        return SIDE.rush.resume(saved);
      }
      if (!saved?.run || !saved?.world || !adopt || !openMap) {
        return title ? title(true) : undefined;
      }
      try {
        audioUnlock?.();
      } catch {}
      if ((mode === 'dark' || mode === 'dark-ng' || mode === 'dark-raw') && DARK?.resume) {
        return DARK.resume(saved);
      }
      if (mode === 'ops' && OPS?.resume) {
        return OPS.resume(saved);
      }
      if (mode === 'ch4' && CH4?.resume) {
        return CH4.resume(saved);
      }
      if (mode === 'ch3' && CH3?.resume) {
        return CH3.resume(saved);
      }
      if (mode === 'ch2' && CH2?.resume) {
        return CH2.resume(saved);
      }
      adopt(saved.run, saved.world);
      if (saved.run.flags?.omega && fightFinalBoss) {
        return fightFinalBoss();
      }
      await openMap();
      arrive?.();
    },

    syncCombat() {
      if (isOnlineMode(S)) return;
      if (STATE?.bv?.b && !STATE.bv.b.over) {
        if (H.cfg.infEnergy) {
          STATE.bv.b.energy = Math.max(STATE.bv.b.energy, STATE.bv.b.maxEnergy || 3);
        }
        refreshBattleUI();
      }
    },

    getState: () => {
      const r = STATE?.run;
      const b = STATE?.bv?.b;
      const inBattle = !!(b && !b.over);
      const isOnline = isOnlineMode(S);
      const snap = inBattle && b.far ? (b.base && b.base.player ? b.base : STATE?.bv?.snap || {}) : null;
      const bPlayer = snap ? snap.player : b?.player;
      return {
        inRun: !!r,
        inBattle,
        inWorld: !!(r && STATE?.world && STATE?.wv && !inBattle),
        isOnline,
        fps: Math.round(ENGINE?.fps || 60),
        hp: inBattle ? (bPlayer?.hp ?? r?.hp ?? 0) : (r?.hp ?? 0),
        maxHp: inBattle ? (bPlayer?.maxHp ?? r?.maxHp ?? 0) : (r?.maxHp ?? 0),
        gold: r?.gold ?? 0,
        deckCount: r?.deck?.length ?? 0,
        relicCount: r?.relics?.length ?? 0,
        turn: inBattle ? (snap ? (snap.turn ?? b.turn ?? 0) : b.turn) : 0,
        energy: inBattle ? (snap ? (snap.energy ?? 0) : b.energy) : 0,
        maxEnergy: inBattle ? (snap ? (snap.maxEnergy ?? 3) : b.maxEnergy) + (STATE.bv?.live?.spare || 0) : 0,
        block: inBattle ? (bPlayer?.block ?? 0) : 0,
        depth: r?.loop?.depth ?? 0,
        round: r?.side === 'rush' ? r.round || 0 : 0,
        darkLight: r?.dark && !r.dark.slay ? Math.round(r.dark.light ?? 0) : null,
        codexCount: META?.seen?.length ?? 0,
        codexTotal:
          (CODEX_LIST?.length ?? 0) +
          (CODEX_LIST2?.length ?? 0) +
          (CODEX_LIST3?.length ?? 0) +
          (CODEX_LIST4?.length ?? 0),
        achCount: META?.achieved?.length ?? 0,
        achTotal: ACH_ALL
          ? Object.keys(ACH_ALL).length
          : (ACH_MAP ? Object.keys(ACH_MAP).length : 0) +
            (ACH_MAP2 ? Object.keys(ACH_MAP2).length : 0) +
            (ACH_MAP3 ? Object.keys(ACH_MAP3).length : 0) +
            (ACH_MAP4 ? Object.keys(ACH_MAP4).length : 0) +
            (ACH_MAP_OPS ? Object.keys(ACH_MAP_OPS).length : 0),
      };
    },

    getCards: () =>
      CARDS
        ? // Include non-enumerable production variants. Older definitions may not carry an id.
          Object.getOwnPropertyNames(CARDS)
            .filter(id => {
              const def = CARDS[id];
              return def && typeof def === 'object' && (def.id === id || (def.id == null && def.name));
            })
            .map(id => {
              const def = CARDS[id];
              return {
                id,
                name: def.name || id,
                cost: def.cost,
                rarity: def.rarity || 'common',
                school: def.school || 'neutral',
                canUp: !!def.up,
              };
            })
        : [],

    getRelics: () =>
      RELICS
        ? Object.keys(RELICS).map(id => {
            const def = RELICS[id];
            const entry = RELIC_TEXT?.[id] || RELIC_TEXT2?.[id] || RELIC_TEXT3?.[id] || RELIC_TEXT4?.[id];
            return {
              id,
              name: def.name || entry?.[0] || id,
              text: typeof def.text === 'string' ? def.text : entry?.[1] || '',
              rarity: def.rarity || 'common',
            };
          })
        : [],

    getShopStock() {
      const r = STATE?.run;
      const modalStock = Array.isArray(MODALS)
        ? [...MODALS].reverse().find(m => m?.props?.stock)?.props?.stock || null
        : null;
      const hookStock = typeof STATE?.wv?.hooks?.stock === 'function' ? STATE.wv.hooks.stock() : null;
      const stock =
        modalStock ||
        (!STATE?.wv && (r?.lab || r?.stock)
          ? r.lab || r.stock
          : STATE?.world?.s?.stock || hookStock || r?.lab || r?.stock || null);
      if (!stock) return null;
      const rate = stock.rate || 1;
      const off = stock.off || 10;
      const priceOf = base => {
        const b0 = base || 0;
        return b0 > 0 ? Math.max(1, Math.round(b0 * rate * off / 10)) : 0;
      };
      const gold = r?.gold ?? 0;
      const ownedRelics = new Set(r?.relics || []);
      const slots = {};
      if (Array.isArray(stock.cards)) {
        stock.cards.forEach((c, idx) => {
          if (!c || c.sold) return;
          const price = priceOf(c.price);
          slots[`A${idx + 1}`] = {
            kind: 'card',
            id: c.id,
            up: !!c.up,
            bugs: Array.isArray(c.bugs) ? c.bugs : [],
            price,
            poor: gold < price,
          };
        });
      }
      if (Array.isArray(stock.relics)) {
        stock.relics.forEach((rid, idx) => {
          if (!rid || ownedRelics.has(rid)) return;
          const price = priceOf(RELICS?.[rid]?.price);
          slots[`B${idx + 1}`] = {
            kind: 'relic',
            id: rid,
            price,
            poor: gold < price,
          };
        });
      }
      const upPrice = priceOf(55 + (stock.upgraded || 0) * 20);
      const rmPrice = priceOf(50 + (stock.removed || 0) * 25);
      const canUp = Array.isArray(r?.deck) && r.deck.some(c => !c.up && CARDS?.[c.id]?.up);
      const canRm = (r?.deck?.length || 0) >= 2;
      const upSlot = { kind: 'service', id: 'shop_upgrade', price: upPrice, poor: gold < upPrice, unavailable: !canUp };
      const rmSlot = { kind: 'service', id: 'shop_remove', price: rmPrice, poor: gold < rmPrice, unavailable: !canRm };
      slots.B3 = upSlot;
      slots.B4 = rmSlot;
      slots.up = upSlot;
      slots.cut = rmSlot;
      return { gold, rate, off: stock.off || 0, slots };
    },

    // --- Combat Actions ---
    instantWin() {
      if (isOnlineMode(S)) return false;
      const bv = STATE?.bv;
      if (!bv || !bv.b || bv.b.over) return false;
      const b = bv.b;
      b.paused = null;
      b.flags.compile = null;
      const cheater = b.alive().find(e => e.def.cheater);
      if (cheater) {
        b.crash('overflow');
        bv.pump();
        return true;
      }
      if (b.live && typeof b.live.win === 'function') {
        b.live.win();
        bv.pump?.();
        return true;
      }
      if (b.flags?.val) {
        b.flags.val.coup = true;
        b.flags.val.v = 0;
        if (typeof b.valCheck === 'function') b.valCheck();
        if (!b.over) {
          for (const e of b.enemies) {
            e.hp = 0;
            e.alive = false;
          }
          b.win();
        }
        bv.pump();
        return true;
      }
      if (Array.isArray(b.waves)) b.waves.length = 0;
      if (b.rule?.rescue && typeof b.rescue === 'function') {
        b.rescue();
        bv.pump();
        return true;
      }
      if (b.rule?.horde) b.flags.rescued = true;
      for (const e of b.enemies) {
        e.hp = 0;
        e.alive = false;
      }
      b.win();
      bv.pump();
      return true;
    },

    addBlock(n = 999) {
      if (isOnlineMode(S)) return false;
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.gainBlock(n);
      refreshBattleUI();
      return true;
    },

    drawCards(n = 3) {
      if (isOnlineMode(S)) return false;
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.draw(n);
      STATE.bv.pump();
      refreshBattleUI();
      return true;
    },

    refillEnergy() {
      if (isOnlineMode(S)) return false;
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.energy = Math.max(STATE.bv.b.energy, STATE.bv.b.maxEnergy || 3) + 3;
      refreshBattleUI();
      return true;
    },

    clearPopupsAndDebuffs() {
      if (isOnlineMode(S)) return false;
      if (!STATE?.bv?.b) return false;
      const b = STATE.bv.b;
      if (b.ch4 && chapterInfo().clear) clearMobile();
      b.popupCount = 0;
      for (const k of [
        'weak', 'vuln', 'forget', 'owe', 'slow',
        'rule_atk', 'rule_skill', 'rule_many', 'rule_save',
        'notab', 'margin', 'sunburn', 'flash',
        'cage', 'gyro', 'fold', 'perm', 'g_same', 'g_many', 'g_pay',
      ]) {
        delete b.player.st[k];
      }
      b.freeUi?.();
      if ((b.player.st.liq || 0) < 0) b.player.st.liq = 0;
      if ((b.player.st.pride || 0) < 0) b.player.st.pride = 0;
      if (b.flags?.front) b.flags.front = null;
      if (b.flags?.halt) b.flags.halt = false;
      if (b.live?.debt) b.live.debt = null;
      for (const pile of [b.hand, b.draw_, b.discard, b.exhaust]) {
        if (!pile) continue;
        for (const c of pile) {
          delete c.lock;
          delete c.urge;
        }
      }
      for (const e of b.enemies || []) {
        if (e?.st?.holding) delete e.st.holding;
      }
      b.unmask?.();
      doc?.querySelectorAll('.popup, #ad4').forEach(el => el.remove());
      refreshBattleUI();
      return true;
    },

    // --- Deck & Relics Actions ---
    addCardToHand(id, up = false) {
      if (isOnlineMode(S)) return false;
      if (!CARDS?.[id] || !makeCard || !STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.hand.push(makeCard(id, !!(up && CARDS[id].up)));
      refreshBattleUI();
      return true;
    },

    addCardToDeck(id, up = false) {
      if (isOnlineMode(S)) return false;
      if (!CARDS?.[id] || !addCard || !STATE?.run) return false;
      const upgraded = !!(up && CARDS[id].up);
      addCard(STATE.run, id, upgraded);
      if (STATE.bv?.b && !STATE.bv.b.over && makeCard) {
        STATE.bv.b.draw_.push(makeCard(id, upgraded));
        refreshBattleUI();
      }
      saveRun?.();
      return true;
    },

    upgradeAllDeck() {
      if (isOnlineMode(S)) return 0;
      if (!STATE?.run || !CARDS) return 0;
      let cnt = 0;
      for (const c of STATE.run.deck) {
        if (!c.up && CARDS[c.id]?.up) {
          c.up = true;
          cnt++;
        }
      }
      if (STATE.bv?.b) {
        for (const pile of [STATE.bv.b.hand, STATE.bv.b.draw_, STATE.bv.b.discard, STATE.bv.b.exhaust]) {
          for (const c of pile) {
            if (!c.up && CARDS[c.id]?.up) c.up = true;
          }
        }
        refreshBattleUI();
      }
      saveRun?.();
      return cnt;
    },

    purgeJunk() {
      if (isOnlineMode(S)) return 0;
      if (!STATE?.run) return 0;
      const before = STATE.run.deck.length;
      STATE.run.deck = STATE.run.deck.filter(c => !isJunkCard(CARDS, c.id));
      let removed = before - STATE.run.deck.length;
      if (STATE.bv?.b) {
        for (const k of ['hand', 'draw_', 'discard', 'exhaust']) {
          const arr = STATE.bv.b[k];
          const b0 = arr.length;
          STATE.bv.b[k] = arr.filter(c => !isJunkCard(CARDS, c.id));
          removed += b0 - STATE.bv.b[k].length;
        }
        refreshBattleUI();
      }
      saveRun?.();
      return removed;
    },

    addRelic(id) {
      if (isOnlineMode(S)) return false;
      if (!RELICS?.[id] || !addRelic || !STATE?.run) return false;
      if (!STATE.run.relics.includes(id)) {
        addRelic(STATE.run, id);
      }
      if (STATE.bv?.b) {
        STATE.bv.b.relics.add(id);
        STATE.bv.b.player.maxHp = Math.max(STATE.bv.b.player.maxHp, STATE.run.maxHp);
        STATE.bv.b.player.hp = Math.min(STATE.bv.b.player.maxHp, Math.max(STATE.bv.b.player.hp, STATE.run.hp));
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
      return true;
    },

    unlockAllRelics() {
      if (isOnlineMode(S)) return 0;
      if (!STATE?.run || !RELICS || !addRelic) return 0;
      let added = 0;
      for (const id of Object.keys(RELICS)) {
        if (!STATE.run.relics.includes(id)) {
          addRelic(STATE.run, id);
          added++;
        }
        if (STATE.bv?.b) STATE.bv.b.relics.add(id);
      }
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = STATE.run.maxHp;
        STATE.bv.b.player.hp = STATE.run.hp;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
      return added;
    },

    // --- Run & World Actions ---
    setHp(val) {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      const v = Math.max(1, Math.floor(Number(val) || 1));
      STATE.run.maxHp = Math.max(STATE.run.maxHp, v);
      STATE.run.hp = v;
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = Math.max(STATE.bv.b.player.maxHp, v);
        STATE.bv.b.player.hp = v;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    setMaxHp(val) {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      const v = Math.max(1, Math.floor(Number(val) || 1));
      STATE.run.maxHp = v;
      STATE.run.hp = Math.min(STATE.run.hp, v);
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = v;
        STATE.bv.b.player.hp = Math.min(STATE.bv.b.player.hp, v);
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    fullHeal() {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      STATE.run.hp = STATE.run.maxHp;
      if (STATE.run.dark) STATE.run.dark.light = 100;
      if (STATE.bv?.b) {
        STATE.bv.b.player.hp = STATE.bv.b.player.maxHp;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    setGold(val) {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      STATE.run.gold = Math.max(0, Math.floor(Number(val) || 0));
      refreshBattleUI();
      saveRun?.();
    },

    addGold(delta) {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      STATE.run.gold = Math.max(0, (STATE.run.gold || 0) + Math.floor(Number(delta) || 0));
      refreshBattleUI();
      saveRun?.();
    },

    revealMap() {
      if (isOnlineMode(S)) return false;
      if (!STATE?.world) return false;
      STATE.world.seen.fill(1);
      if (STATE.run?.dark) {
        STATE.run.dark.light = 100;
        STATE.world.lit = true;
        STATE.world.look?.();
      }
      STATE.wv?.sync(true);
      STATE.wv?.minimap?.();
      hud?.();
      saveRun?.();
      return true;
    },

    unlockGates() {
      if (isOnlineMode(S)) return false;
      if (!STATE?.world) return false;
      if (GATES) {
        for (const g of GATES) STATE.world.s.gates[g.id] = 1;
      }
      const mapGates = STATE.world.s?.map?.lists?.GATES;
      if (Array.isArray(mapGates)) {
        for (const g of mapGates) STATE.world.s.gates[g.id] = 1;
      }
      if (STATE.run?.ch === 3 || STATE.world?.map?.ch === 3) {
        for (const id of ['tsla', 'clawd', 'hall', 'hotlist', 'deepfake', 'chief', 'office']) {
          STATE.world.s.gates[id] = 1;
        }
      }
      if (STATE.run?.ch === 4 || STATE.world?.map?.ch === 4 || STATE.world?.s?.map?.ch === 4) {
        for (const id of ['gradle', 'conductor', 'reviewer', 'leader', 'qr']) {
          STATE.world.s.gates[id] = 1;
        }
        STATE.world.s.oaDone = true;
      }
      STATE.wv?.sync(true);
      saveRun?.();
      return true;
    },

    resetWorldServices() {
      if (isOnlineMode(S)) return false;
      if (!STATE?.world) return false;
      STATE.world.s.used = {};
      STATE.world.s.talked = {};
      STATE.world.s.stock = null;
      if (STATE.run?.lab) delete STATE.run.lab;
      saveRun?.();
      return true;
    },

    fightBoss(bossId) {
      if (isOnlineMode(S)) return false;
      if (!STATE?.run || STATE.bv) return false;
      if (STATE.wv) {
        STATE.wv.busy = true;
        STATE.wv.stop?.();
      }
      if (bossId === 'unsafe') {
        if (!fightFinalBoss) return false;
        fightFinalBoss();
        return true;
      }
      if (bossId === 'ultraman') {
        if (!CH2?.resume || !STATE.world) return false;
        STATE.run.flags = STATE.run.flags || {};
        STATE.run.flags.ultra = 1;
        CH2.resume({ run: STATE.run, world: STATE.world.save() });
        return true;
      }
      if (['painter', 'madindie'].includes(bossId)) {
        const useDark = !!(STATE.run?.dark && DARK?.hooks);
        const controller = useDark ? DARK : CH2;
        if (!controller?.hooks) return false;
        const defaultIds =
          !useDark && bossId === 'painter' ? ['painter', 'fan_sign', 'fan_torch', 'fan_sign', 'fan_torch'] : [bossId];
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = defaultIds;
          foe.ai = 'boss';
        } else {
          foe = {
            id: bossId,
            ids: defaultIds,
            ai: 'boss',
            x: STATE.world?.s?.x ?? 20,
            z: STATE.world?.s?.z ?? 20,
            dead: false,
          };
        }
        controller.hooks({}).battle({ foe, opening: 'normal' });
        return true;
      }
      if (bossId === 'alameda') {
        if (!CH3?.hooks) return false;
        CH3.hooks({}).gate({ gate: { id: 'hall' } });
        return true;
      }
      if (bossId === 'purge') {
        if (!OPS?.resume || !STATE.world) return false;
        STATE.run.ops = STATE.run.ops || { deaths: 0 };
        STATE.run.stats = STATE.run.stats || { deaths: 0 };
        STATE.run.flags = STATE.run.flags || {};
        STATE.run.flags.breached = 1;
        STATE.run.flags.blood = 1;
        STATE.run.flags.out = 1;
        STATE.run.flags.purge = 1;
        delete STATE.run.flags.ghost;
        OPS.resume({ run: STATE.run, world: STATE.world.save() });
        return true;
      }
      if (['captain', 'faith', 'lawyer'].includes(bossId)) {
        const useOps = !!(STATE.run?.ops && OPS?.hooks);
        const controller = useOps ? OPS : CH3;
        if (!controller?.hooks) return false;
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = [bossId];
          foe.elite = true;
          foe.ai = useOps ? 'boss' : 'blocker';
        } else {
          foe = {
            id: bossId,
            ids: [bossId],
            ai: useOps ? 'boss' : 'blocker',
            elite: true,
            x: STATE.world?.s?.x ?? 20,
            z: STATE.world?.s?.z ?? 20,
            dead: false,
          };
        }
        controller.hooks({}).battle({ foe, opening: 'normal' });
        return true;
      }
      if (bossId === 'mech') {
        if (!CH4?.resume || !STATE.world) return false;
        STATE.run.flags = STATE.run.flags || {};
        STATE.run.flags.out = 1;
        delete STATE.run.flags.bus;
        delete STATE.run.flags.done;
        delete STATE.run.flags.mech;
        let savedWorld = STATE.world.save();
        if (!savedWorld?.map?.lists?.FOUNTS) {
          savedWorld = { ...savedWorld, map: { seed: savedWorld?.map?.seed || 1, lists: { FOUNTS: [] } } };
        }
        CH4.resume({ run: STATE.run, world: savedWorld });
        return true;
      }
      if (['gradle', 'conductor', 'reviewer', 'frontend', 'leader', 'ceo'].includes(bossId)) {
        if (!CH4?.hooks) return false;
        const isFrontend = bossId === 'frontend';
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = [bossId];
          foe.ai = isFrontend ? 'blocker' : 'boss';
          if (isFrontend) foe.elite = true;
        } else {
          foe = {
            id: bossId,
            ids: [bossId],
            ai: isFrontend ? 'blocker' : 'boss',
            elite: isFrontend,
            x: STATE.world?.s?.x ?? 20,
            z: STATE.world?.s?.z ?? 20,
            dead: false,
          };
        }
        CH4.hooks({}).battle({ foe, opening: 'normal' });
        return true;
      }
      if (['tsla', 'clawd', 'hotlist', 'deepfake', 'chief'].includes(bossId)) {
        if (!CH3?.hooks) return false;
        const defaultIds = bossId === 'tsla' ? ['tsla', 'spcx'] : [bossId];
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = defaultIds;
          foe.ai = 'boss';
        } else {
          foe = {
            id: bossId,
            ids: defaultIds,
            ai: 'boss',
            x: STATE.world?.s?.x ?? 20,
            z: STATE.world?.s?.z ?? 20,
            dead: false,
          };
        }
        CH3.hooks({}).battle({ foe, opening: 'normal' });
        return true;
      }
      if (['indie', 'viberust', 'agent'].includes(bossId)) {
        if (!CH2?.hooks) return false;
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = [bossId];
          foe.ai = 'boss';
        } else {
          foe = {
            id: bossId,
            ids: [bossId],
            ai: 'boss',
            x: STATE.world?.s?.x ?? 20,
            z: STATE.world?.s?.z ?? 20,
            dead: false,
          };
        }
        CH2.hooks({}).battle({ foe, opening: 'normal' });
        return true;
      }
      if (!fightFoe) return false;
      let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
      if (foe) {
        foe.dead = false;
      } else {
        foe = { id: bossId, x: STATE.world?.s?.x ?? 20, z: STATE.world?.s?.z ?? 20, dead: false };
      }
      fightFoe(foe, 'normal');
      return true;
    },

    // --- Meta & Progression ---
    unlockCodex() {
      if (isOnlineMode(S)) return 0;
      if (!META || !CODEX_LIST) return 0;
      for (const id of [...CODEX_LIST, ...(CODEX_LIST2 || []), ...(CODEX_LIST3 || []), ...(CODEX_LIST4 || [])]) {
        if (!META.seen.includes(id)) META.seen.push(id);
      }
      saveMeta?.();
      codexCheck?.();
      return META.seen.length;
    },

    unlockAchievements() {
      if (isOnlineMode(S)) return 0;
      if (!META || (!ACH_ALL && !ACH_MAP)) return 0;
      const ids = ACH_ALL
        ? Object.keys(ACH_ALL)
        : [
            ...Object.keys(ACH_MAP),
            ...(ACH_MAP2 ? Object.keys(ACH_MAP2) : []),
            ...(ACH_MAP3 ? Object.keys(ACH_MAP3) : []),
            ...(ACH_MAP4 ? Object.keys(ACH_MAP4) : []),
            ...(ACH_MAP_OPS ? Object.keys(ACH_MAP_OPS) : []),
          ];
      for (const id of ids) {
        if (!META.achieved.includes(id)) META.achieved.push(id);
      }
      saveMeta?.();
      return META.achieved.length;
    },

    unlockEndless() {
      if (isOnlineMode(S)) return;
      if (!META) return;
      META.wins = Math.max(1, META.wins || 0);
      if (!META.loop) META.loop = { best: 0, runs: 0 };
      META.ch2 = { ...(META.ch2 || {}), wins: Math.max(1, META.ch2?.wins || 0) };
      META.ch3 = { ...(META.ch3 || {}), wins: Math.max(1, META.ch3?.wins || 0) };
      META.ch4 = { ...(META.ch4 || {}), wins: Math.max(1, META.ch4?.wins || 0) };
      META.ops = { ...(META.ops || {}), wins: Math.max(1, META.ops?.wins || 0) };
      META.dark = {
        ...(META.dark || {}),
        wins: Math.max(1, META.dark?.wins || 0),
        raw: Math.max(1, META.dark?.raw || 0),
        harness: true,
      };
      saveMeta?.();
    },

    resetRunSave() {
      if (isOnlineMode(S)) return;
      try {
        removeProtectedKey(KEY_SAVE || 'crab-save');
        removeProtectedKey(KEY_SAVE2 || 'crab-save-2');
        removeProtectedKey(KEY_SAVE3 || 'crab-save-3');
        removeProtectedKey(KEY_SAVE4 || 'crab-save-4');
        removeProtectedKey(KEY_LOOP || 'crab-loop');
        removeProtectedKey(KEY_HARD || 'crab-hard');
        removeProtectedKey(KEY_DARK || 'crab-dark');
        removeProtectedKey(KEY_DARK_NG || 'crab-dark-ng');
        removeProtectedKey(KEY_DARK_RAW || 'crab-dark-0');
        removeProtectedKey(KEY_OPS || 'crab-ops');
        removeProtectedKey(KEY_RUSH || 'crab-rush');
      } catch {}
      loc?.reload();
    },

    resetMetaSave() {
      if (isOnlineMode(S)) return;
      if (META) {
        META.seen.length = 0;
        META.achieved.length = 0;
        META.wins = 0;
        delete META.loop;
        delete META.hard;
        delete META.ch2;
        delete META.ch3;
        delete META.ch4;
        delete META.ads;
        delete META.ops;
        delete META.rush;
        delete META.alameda;
        delete META.dark;
      }
      try {
        removeProtectedKey(KEY_META || 'crab-meta');
      } catch {}
      saveMeta?.();
    },
  };
}
