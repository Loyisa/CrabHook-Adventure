// Runtime actions exposed to the ImGui overlay: Combat, Deck, Relics, World/Run, Bosses, Meta, Saves.
// All balance-affecting actions are blocked in Online Co-op mode (`isOnlineMode`).

import { isJunkCard } from './cards/meta.js';
import { isOnlineMode, isSpectating } from './online.js';
import { evaluateChoices, evaluateForgeResult } from './advisor/index.js';

export function createActions(H, S, { applySpeed, syncDarkMode, stepAutoBattle, stepAutoQte, getBattleHint }, env = {}) {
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
    ACH_MAP_TOWER,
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
    KEY_TOWER,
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
    TOWER,
    TD_CARD_STATS,
    TD_RELIC_POOL,
    TD_BUILDS,
    TD_ADD_RELIC,
    TD_HIT_FOE,
    TD_CALL_WAVE,
    TD_DECK_ALL,
    TD_REBUILD,
    DARK,
    LOCALE_TR,
  } = S;

  const doc = env.doc !== undefined ? env.doc : (typeof document !== 'undefined' ? document : null);
  const store = env.storage !== undefined ? env.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  const loc = env.loc !== undefined ? env.loc : (typeof location !== 'undefined' ? location : null);
  const removeProtectedKey = k => {
    if (typeof H._removeItem === 'function') H._removeItem(k);
    else store?.removeItem?.(k);
  };

  const refreshBattleUI = () => {
    if (STATE?.bv?.b) {
      try { STATE.bv.render(STATE.bv.b.snap()); } catch {}
    }
    if (STATE?.run && hud) {
      try { hud(STATE.bv?.b); } catch {}
    }
  };
  const isTowerRun = () => STATE?.run?.side === 'tower';
  const getTd = () => (isTowerRun() ? (TOWER?.now?.s || null) : null);
  const getReadOnlyTd = () => (isTowerRun() ? (TOWER?.now?.s || STATE?.wv?.s || null) : null);
  const getActiveModalRun = () => {
    if (!Array.isArray(MODALS)) return null;
    for (let i = MODALS.length - 1; i >= 0; i--) {
      const p = MODALS[i]?.props;
      if (p?.run && (p.stock || p.run.side === 'tower')) return p.run;
    }
    return null;
  };
  const saveTd = () => {
    try { TOWER?.save?.(); } catch {}
  };
  const refreshTdHand = () => {
    try { TOWER?.now?.deal?.(); } catch {}
  };

  return {
    applySpeed,
    syncDarkMode,
    stepAutoBattle,
    stepAutoQte,
    getBattleHint,
    evaluatePicks: (kind, items, opts) => evaluateChoices(H, S, kind, items, opts),
    evaluateForge: (cardId, bugs, opts) => evaluateForgeResult(H, S, cardId, bugs, opts),
    getLocaleTranslator: () => (typeof LOCALE_TR === 'function' ? LOCALE_TR : null),
    getTopModal: () => {
      if (!Array.isArray(MODALS) || !MODALS.length) return null;
      const top = MODALS[MODALS.length - 1];
      if (!top) return null;
      return { name: top.view?.__name || '', props: top.props || null };
    },
    getDeckSnapshot: () => {
      const r = getActiveModalRun() || STATE?.run;
      const inTower = isTowerRun() || r?.side === 'tower';
      return (r?.deck || []).map(c => ({
        id: c.id,
        up: typeof c.up === 'number' ? c.up : !!c.up,
        n: c.n || 0,
        bugs: Array.isArray(c.bugs) ? c.bugs : [],
        wear: c.wear,
        canUp: inTower
          ? (+c.up || 0) < (TD_CARD_STATS?.[c.id]?.most ?? 99)
          : !!(CARDS?.[c.id]?.up && !c.up),
      }));
    },

    async resumeRun(mode) {
      const key =
        mode === 'loop'
          ? (KEY_LOOP || 'crab-loop')
          : mode === 'hard'
            ? (KEY_HARD || 'crab-hard')
            : mode === 'dark-ng'
              ? (KEY_DARK_NG || 'crab-dark-ng')
              : mode === 'dark-raw'
                ? (KEY_DARK_RAW || 'crab-dark-0')
                : mode === 'dark'
                  ? (KEY_DARK || 'crab-dark')
                  : mode === 'ops'
                    ? (KEY_OPS || 'crab-ops')
                    : mode === 'rush'
                      ? (KEY_RUSH || 'crab-rush')
                      : mode === 'tower'
                        ? (KEY_TOWER || 'crab-tower')
                        : mode === 'ch4'
                          ? (KEY_SAVE4 || 'crab-save-4')
                          : mode === 'ch3'
                            ? (KEY_SAVE3 || 'crab-save-3')
                            : mode === 'ch2'
                              ? (KEY_SAVE2 || 'crab-save-2')
                              : (KEY_SAVE || 'crab-save');
      let saved = null;
      try { saved = JSON.parse(store?.getItem(key) || 'null'); } catch {}
      if (mode === 'tower' && saved?.s && TOWER?.resume) {
        try { audioUnlock?.(); } catch {}
        return TOWER.resume(saved);
      }
      if (mode === 'rush' && saved?.run && SIDE?.rush?.resume) {
        try { audioUnlock?.(); } catch {}
        return SIDE.rush.resume(saved);
      }
      if (!saved?.run || !saved?.world || !adopt || !openMap) {
        return title ? title(true) : undefined;
      }
      try { audioUnlock?.(); } catch {}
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
      const td = getTd();
      if (td && !td.over) {
        if (H.cfg.infEnergy && td.p) {
          if (td.p.st) td.p.st.free = 1;
          const maxE = 6 + (td.p.packs?.includes('psu') ? 1 : 0);
          td.p.energy = Math.max(td.p.energy || 0, maxE);
        }
        refreshTdHand();
        return;
      }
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
      const inTower = r?.side === 'tower';
      const td = getReadOnlyTd();
      const inBattle = !!(b && !b.over);
      const isOnline = isOnlineMode(S);
      const spectating = isSpectating(S);
      const snap = inBattle && b.far ? (b.base && b.base.player ? b.base : STATE?.bv?.snap || {}) : null;
      const bPlayer = snap ? snap.player : b?.player;
      const rawHp = inBattle ? (bPlayer?.hp ?? r?.hp ?? 0) : (r?.hp ?? 0);
      const rawMaxHp = inBattle ? (bPlayer?.maxHp ?? r?.maxHp ?? 0) : (r?.maxHp ?? 0);
      return {
        inRun: !!r,
        inBattle,
        inWorld: !!(r && !inTower && STATE?.world && STATE?.wv && !inBattle),
        inTower,
        isOnline,
        isSpectating: spectating,
        fps: Math.round(ENGINE?.fps || 60),
        hp: inTower ? Math.ceil(rawHp) : rawHp,
        maxHp: inTower ? Math.ceil(rawMaxHp) : rawMaxHp,
        homeHp: td?.home ? Math.ceil(td.home.hp ?? 0) : null,
        homeMaxHp: td?.home ? Math.ceil(td.home.max ?? 0) : null,
        gold: r?.gold ?? 0,
        deckCount: r?.deck?.length ?? 0,
        relicCount: r?.relics?.length ?? 0,
        turn: inBattle ? (snap ? (snap.turn ?? b.turn ?? 0) : b.turn) : 0,
        energy: inBattle ? (snap ? (snap.energy ?? 0) : b.energy) : (td?.p ? Math.floor(td.p.energy ?? 0) : 0),
        maxEnergy: inBattle ? (snap ? (snap.maxEnergy ?? 3) : b.maxEnergy) : (td?.p ? 6 + (td.p.packs?.includes('psu') ? 1 : 0) : 0),
        block: inBattle ? (bPlayer?.block ?? 0) : (td?.p ? Math.round(td.p.block ?? 0) : 0),
        depth: r?.loop?.depth ?? 0,
        round: r?.side === 'rush' ? (r.round || 0) : 0,
        wave: inTower ? (r.wave ?? td?.n ?? 0) : 0,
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
            (ACH_MAP_OPS ? Object.keys(ACH_MAP_OPS).length : 0) +
            (ACH_MAP_TOWER ? Object.keys(ACH_MAP_TOWER).length : 0),
      };
    },

    getCards: () => {
      if (!CARDS) return [];
      const inTower = isTowerRun();
      return Object.entries(CARDS)
        .filter(([id, def]) => (inTower && TD_CARD_STATS ? Boolean(TD_CARD_STATS[id]) : def.ch !== 'tower'))
        .map(([id, def]) => ({
          id,
          name: def.name || id,
          cost: inTower && TD_CARD_STATS?.[id]?.cost != null ? TD_CARD_STATS[id].cost : def.cost,
          rarity: def.rarity || 'common',
          school: def.school || 'neutral',
          canUp: inTower ? true : !!def.up,
        }));
    },

    getRelics: () => {
      if (!RELICS) return [];
      const ids =
        isTowerRun() && Array.isArray(TD_RELIC_POOL)
          ? TD_RELIC_POOL.filter(id => Boolean(RELICS[id]))
          : Object.keys(RELICS);
      return ids.map(id => ({
        id,
        name:
          RELICS[id]?.name ||
          (RELIC_TEXT?.[id] && RELIC_TEXT[id][0]) ||
          (RELIC_TEXT2?.[id] && RELIC_TEXT2[id][0]) ||
          (RELIC_TEXT3?.[id] && RELIC_TEXT3[id][0]) ||
          (RELIC_TEXT4?.[id] && RELIC_TEXT4[id][0]) ||
          id,
        rarity: RELICS[id].rarity || 'common',
      }));
    },

    getShopStock() {
      const modalWithStock = Array.isArray(MODALS)
        ? [...MODALS].reverse().find(m => m?.props?.stock) || null
        : null;
      const modalStock = modalWithStock?.props?.stock || null;
      const r = modalWithStock?.props?.run || STATE?.run;
      const hookStock =
        typeof STATE?.wv?.hooks?.stock === 'function' ? STATE.wv.hooks.stock() : null;
      const stock =
        modalStock ||
        (!STATE?.wv && (r?.lab || r?.stock)
          ? (r.lab || r.stock)
          : (STATE?.world?.s?.stock || hookStock || r?.lab || r?.stock || null));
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
            up: typeof c.up === 'number' ? c.up : !!c.up,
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
      const upFee = stock.fee?.up;
      const cutFee = stock.fee?.cut;
      const upPrice = priceOf(upFee ? upFee[0] + upFee[1] * (stock.upgraded || 0) : 55 + (stock.upgraded || 0) * 20);
      const rmPrice = priceOf(cutFee ? cutFee[0] + cutFee[1] * (stock.removed || 0) : 50 + (stock.removed || 0) * 25);
      const canUp = Array.isArray(r?.deck) && r.deck.some(c => (stock.full ? !stock.full(c) : !c.up && CARDS?.[c.id]?.up));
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
      const td = getTd();
      if (td && !td.over) {
        if (Array.isArray(td.queue)) td.queue.length = 0;
        for (const f of [...(td.foes || [])]) {
          if (!f || f.dead || f.ally > 0 || f.id === 'mate') continue;
          f.iron = 0;
          f.revive = false;
          if (typeof TD_HIT_FOE === 'function') {
            TD_HIT_FOE(td, f, (f.hp || 1) * 10 + 9999, { area: true });
          } else {
            f.hp = 0;
            f.dead = true;
          }
        }
        return true;
      }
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
          for (const e of b.enemies) { e.hp = 0; e.alive = false; }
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
      const td = getTd();
      if (td && !td.over && td.p) {
        td.p.block = (td.p.block || 0) + n;
        td.p.blockT = 12;
        return true;
      }
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.gainBlock(n);
      refreshBattleUI();
      return true;
    },

    drawCards(n = 3) {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (td && !td.over && td.p) {
        let drawn = 0;
        for (let i = 0; i < n; i++) {
          if (!td.p.draw.length && td.p.done.length) {
            td.p.draw.push(...td.p.done.splice(0));
          }
          if (!td.p.draw.length) break;
          const card = td.p.draw.pop();
          td.p.hand.push({ ...card, uid: ++td.serial });
          drawn++;
        }
        if (drawn) refreshTdHand();
        return drawn > 0;
      }
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.draw(n);
      STATE.bv.pump();
      refreshBattleUI();
      return true;
    },

    refillEnergy() {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (td && !td.over && td.p) {
        const maxE = 6 + (td.p.packs?.includes('psu') ? 1 : 0);
        td.p.energy = Math.max(td.p.energy || 0, maxE);
        td.p.ult = 0;
        td.p.dashCd = 0;
        return true;
      }
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.energy = Math.max(STATE.bv.b.energy, STATE.bv.b.maxEnergy || 3) + 3;
      refreshBattleUI();
      return true;
    },

    clearPopupsAndDebuffs() {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (td && !td.over) {
        if (td.p) {
          td.p.down = 0;
          td.p.safe = Math.max(td.p.safe || 0, 1.5);
        }
        for (const b of td.builds || []) {
          if (!b) continue;
          b.stun = 0;
          b.held = 0;
        }
        return true;
      }
      if (!STATE?.bv?.b) return false;
      const b = STATE.bv.b;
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p || !(TD_CARD_STATS?.[id] || CARDS?.[id])) return false;
        td.p.hand.push({ id, up: up ? 1 : 0, uid: ++td.serial });
        refreshTdHand();
        saveTd();
        return true;
      }
      if (!CARDS?.[id] || !makeCard || !STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.hand.push(makeCard(id, !!(up && CARDS[id].up)));
      refreshBattleUI();
      return true;
    },

    addCardToDeck(id, up = false) {
      if (isOnlineMode(S)) return false;
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p || !(TD_CARD_STATS?.[id] || CARDS?.[id])) return false;
        td.p.done.push({ id, up: up ? 1 : 0 });
        saveTd();
        return true;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p) return 0;
        const all = typeof TD_DECK_ALL === 'function'
          ? TD_DECK_ALL(td)
          : [...(td.p.hand || []), ...(td.p.draw || []), ...(td.p.done || []), ...(td.p.gone || [])];
        let cnt = 0;
        for (const c of all) {
          if (!c) continue;
          const cap = TD_CARD_STATS?.[c.id]?.most ?? 99;
          const cur = +c.up || 0;
          if (cur < cap) {
            c.up = cur + 1;
            cnt++;
          }
        }
        refreshTdHand();
        saveTd();
        return cnt;
      }
      if (!STATE?.run || !CARDS) return 0;
      let cnt = 0;
      for (const c of STATE.run.deck) {
        if (!c.up && CARDS[c.id]?.up) { c.up = true; cnt++; }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p) return 0;
        let removed = 0;
        for (const k of ['hand', 'draw', 'done', 'gone']) {
          const arr = td.p[k];
          if (!Array.isArray(arr)) continue;
          const before = arr.length;
          td.p[k] = arr.filter(c => !isJunkCard(CARDS, c.id));
          removed += before - td.p[k].length;
        }
        if (removed) {
          refreshTdHand();
          saveTd();
        }
        return removed;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p) return false;
        if (Array.isArray(TD_RELIC_POOL) && !TD_RELIC_POOL.includes(id)) return false;
        if (td.p.packs.includes(id)) return true;
        if (typeof TD_ADD_RELIC === 'function') TD_ADD_RELIC(td, id);
        else td.p.packs.push(id);
        hud?.();
        saveTd();
        return true;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || td.over || !td.p) return 0;
        const pool = Array.isArray(TD_RELIC_POOL) ? TD_RELIC_POOL : Object.keys(RELICS || {});
        let added = 0;
        for (const id of pool) {
          if (!td.p.packs.includes(id)) {
            if (typeof TD_ADD_RELIC === 'function') TD_ADD_RELIC(td, id);
            else td.p.packs.push(id);
            added++;
          }
        }
        if (added) {
          hud?.();
          saveTd();
        }
        return added;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || !td.p) return;
        td.p.max = Math.max(td.p.max, v);
        td.p.hp = v;
        td.p.down = 0;
        hud?.();
        saveTd();
        return;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td || !td.p) return;
        td.p.max = v;
        td.p.hp = Math.min(td.p.hp, v);
        hud?.();
        saveTd();
        return;
      }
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
      if (isTowerRun()) {
        const td = getTd();
        if (!td) return;
        if (td.p) {
          td.p.hp = td.p.max;
          td.p.down = 0;
        }
        if (td.home) td.home.hp = td.home.max;
        for (const b of td.builds || []) {
          if (b && b.max > 0) b.hp = b.max;
        }
        hud?.();
        saveTd();
        return;
      }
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
      const v = Math.max(0, Math.floor(Number(val) || 0));
      if (isTowerRun()) {
        const td = getTd();
        if (!td) return;
        td.gold = v;
        hud?.();
        saveTd();
        return;
      }
      STATE.run.gold = v;
      refreshBattleUI();
      saveRun?.();
    },

    addGold(delta) {
      if (isOnlineMode(S)) return;
      if (!STATE?.run) return;
      const d = Math.floor(Number(delta) || 0);
      if (isTowerRun()) {
        const td = getTd();
        if (!td) return;
        td.gold = Math.max(0, (td.gold || 0) + d);
        hud?.();
        saveTd();
        return;
      }
      STATE.run.gold = Math.max(0, (STATE.run.gold || 0) + d);
      refreshBattleUI();
      saveRun?.();
    },

    // --- V19 Tower Defense Solo Actions ---
    tdAddMats(amount = 9999) {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (!td || td.over || !td.stock) return false;
      const n = Math.max(1, Math.floor(Number(amount) || 9999));
      for (const k of ['rust', 'si', 'log', 'bin', 'chip']) {
        td.stock[k] = (td.stock[k] || 0) + n;
      }
      saveTd();
      return true;
    },

    tdRepairAndRefill() {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (!td || td.over) return false;
      if (typeof TD_REBUILD === 'function' && Array.isArray(td.ruins)) {
        for (let i = 0; i < 40 && td.ruins.length; i++) {
          if (!TD_REBUILD(td, false)) break;
        }
      }
      if (td.p) {
        td.p.hp = td.p.max;
        td.p.down = 0;
        td.p.ult = 0;
        td.p.dashCd = 0;
      }
      if (td.home) td.home.hp = td.home.max;
      for (const b of td.builds || []) {
        if (!b) continue;
        if (b.max > 0) b.hp = b.max;
        b.stun = 0;
        b.held = 0;
        const bDef = TD_BUILDS?.[b.kind];
        if (!bDef || !b.inv) continue;
        if (bDef.ammo) {
          const k = bDef.ammo.bin ? 'bin' : Object.keys(bDef.ammo)[0];
          if (k) b.inv[k] = Math.max(b.inv[k] || 0, 24);
        } else if (bDef.burn) {
          const k = bDef.fuel || 'log';
          b.inv[k] = Math.max(b.inv[k] || 0, 24);
        } else if (bDef.fast) {
          b.inv.chip = Math.max(b.inv.chip || 0, 24);
        }
      }
      hud?.();
      saveTd();
      return true;
    },

    tdCallWave() {
      if (isOnlineMode(S)) return false;
      const td = getTd();
      if (!td || td.over || typeof TD_CALL_WAVE !== 'function') return false;
      return Boolean(TD_CALL_WAVE(td));
    },

    revealMap() {
      if (isOnlineMode(S) || isTowerRun()) return false;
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
      if (isOnlineMode(S) || isTowerRun()) return false;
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
      if (isOnlineMode(S) || isTowerRun()) return false;
      if (!STATE?.world) return false;
      STATE.world.s.used = {};
      STATE.world.s.talked = {};
      STATE.world.s.stock = null;
      if (STATE.run?.lab) delete STATE.run.lab;
      saveRun?.();
      return true;
    },

    fightBoss(bossId) {
      if (isOnlineMode(S) || isTowerRun()) return false;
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
          !useDark && bossId === 'painter'
            ? ['painter', 'fan_sign', 'fan_torch', 'fan_sign', 'fan_torch']
            : [bossId];
        let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
        if (foe) {
          foe.dead = false;
          if (!foe.ids) foe.ids = defaultIds;
          foe.ai = 'boss';
        } else {
          foe = { id: bossId, ids: defaultIds, ai: 'boss', x: STATE.world?.s?.x ?? 20, z: STATE.world?.s?.z ?? 20, dead: false };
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
          foe = { id: bossId, ids: defaultIds, ai: 'boss', x: STATE.world?.s?.x ?? 20, z: STATE.world?.s?.z ?? 20, dead: false };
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
          foe = { id: bossId, ids: [bossId], ai: 'boss', x: STATE.world?.s?.x ?? 20, z: STATE.world?.s?.z ?? 20, dead: false };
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
            ...(ACH_MAP_TOWER ? Object.keys(ACH_MAP_TOWER) : []),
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
      META.dark = { ...(META.dark || {}), wins: Math.max(1, META.dark?.wins || 0), raw: Math.max(1, META.dark?.raw || 0), harness: true };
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
        removeProtectedKey(KEY_TOWER || 'crab-tower');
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
        delete META.tower;
        delete META.alameda;
        delete META.dark;
      }
      try { removeProtectedKey(KEY_META || 'crab-meta'); } catch {}
      saveMeta?.();
    },
  };
}
