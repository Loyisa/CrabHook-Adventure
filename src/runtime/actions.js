// Runtime actions exposed to the ImGui overlay: Combat, Deck, Relics, World/Run, Bosses, Meta, Saves.
// All balance-affecting actions are blocked in Online Co-op mode (`isOnlineMode`).

import { isJunkCard } from './cards/meta.js';
import { isOnlineMode } from './online.js';
import { evaluateChoices, evaluateForgeResult } from './advisor/index.js';

export function createActions(H, S, { applySpeed, syncDarkMode, stepAutoBattle, getBattleHint }, env = {}) {
  const {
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
    STATE,
    MODALS,
    META,
    ENGINE,
    KEY_SAVE,
    KEY_SAVE2,
    KEY_SAVE3,
    KEY_LOOP,
    KEY_HARD,
    KEY_DARK,
    KEY_DARK_NG,
    KEY_DARK_RAW,
    KEY_OPS,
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
    OPS,
    DARK,
    LOCALE_TR,
  } = S;

  const doc = env.doc !== undefined ? env.doc : (typeof document !== 'undefined' ? document : null);
  const store = env.storage !== undefined ? env.storage : (typeof localStorage !== 'undefined' ? localStorage : null);
  const loc = env.loc !== undefined ? env.loc : (typeof location !== 'undefined' ? location : null);

  const refreshBattleUI = () => {
    if (STATE?.bv?.b) {
      try { STATE.bv.render(STATE.bv.b.snap()); } catch {}
    }
    if (STATE?.run && hud) {
      try { hud(STATE.bv?.b); } catch {}
    }
  };

  return {
    applySpeed,
    syncDarkMode,
    stepAutoBattle,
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
                    : mode === 'ch3'
                      ? (KEY_SAVE3 || 'crab-save-3')
                      : mode === 'ch2'
                        ? (KEY_SAVE2 || 'crab-save-2')
                        : (KEY_SAVE || 'crab-save');
      let saved = null;
      try { saved = JSON.parse(store?.getItem(key) || 'null'); } catch {}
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
        maxEnergy: inBattle ? (snap ? (snap.maxEnergy ?? 3) : b.maxEnergy) : 0,
        block: inBattle ? (bPlayer?.block ?? 0) : 0,
        depth: r?.loop?.depth ?? 0,
        darkLight: r?.dark && !r.dark.slay ? Math.round(r.dark.light ?? 0) : null,
        codexCount: META?.seen?.length ?? 0,
        codexTotal: (CODEX_LIST?.length ?? 0) + (CODEX_LIST2?.length ?? 0) + (CODEX_LIST3?.length ?? 0),
        achCount: META?.achieved?.length ?? 0,
        achTotal:
          (ACH_MAP ? Object.keys(ACH_MAP).length : 0) +
          (ACH_MAP2 ? Object.keys(ACH_MAP2).length : 0) +
          (ACH_MAP3 ? Object.keys(ACH_MAP3).length : 0) +
          (ACH_MAP_OPS ? Object.keys(ACH_MAP_OPS).length : 0),
      };
    },

    getCards: () =>
      CARDS
        ? Object.entries(CARDS).map(([id, def]) => ({
            id,
            name: def.name || id,
            cost: def.cost,
            rarity: def.rarity || 'common',
            school: def.school || 'neutral',
            canUp: !!def.up,
          }))
        : [],

    getRelics: () =>
      RELICS
        ? Object.keys(RELICS).map(id => ({
            id,
            name:
              RELICS[id]?.name ||
              (RELIC_TEXT?.[id] && RELIC_TEXT[id][0]) ||
              (RELIC_TEXT2?.[id] && RELIC_TEXT2[id][0]) ||
              (RELIC_TEXT3?.[id] && RELIC_TEXT3[id][0]) ||
              id,
            rarity: RELICS[id].rarity || 'common',
          }))
        : [],

    getShopStock() {
      const r = STATE?.run;
      const modalStock = Array.isArray(MODALS)
        ? [...MODALS].reverse().find(m => m?.props?.stock)?.props?.stock || null
        : null;
      const hookStock =
        typeof STATE?.wv?.hooks?.stock === 'function' ? STATE.wv.hooks.stock() : null;
      const stock =
        modalStock ||
        (!STATE?.wv && r?.lab ? r.lab : (STATE?.world?.s?.stock || hookStock || r?.lab || null));
      if (!stock) return null;
      const rate = stock.rate || 1;
      const gold = r?.gold ?? 0;
      const ownedRelics = new Set(r?.relics || []);
      const slots = {};
      if (Array.isArray(stock.cards)) {
        stock.cards.forEach((c, idx) => {
          if (!c || c.sold) return;
          const price = Math.round((c.price || 0) * rate);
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
          const price = Math.round((RELICS?.[rid]?.price || 0) * rate);
          slots[`B${idx + 1}`] = {
            kind: 'relic',
            id: rid,
            price,
            poor: gold < price,
          };
        });
      }
      const upPrice = Math.round((55 + (stock.upgraded || 0) * 20) * rate);
      const rmPrice = Math.round((50 + (stock.removed || 0) * 25) * rate);
      const upSlot = { kind: 'service', id: 'shop_upgrade', price: upPrice, poor: gold < upPrice };
      const rmSlot = { kind: 'service', id: 'shop_remove', price: rmPrice, poor: gold < rmPrice };
      slots.B3 = upSlot;
      slots.B4 = rmSlot;
      slots.up = upSlot;
      slots.cut = rmSlot;
      return { gold, rate, slots };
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
      b.popupCount = 0;
      for (const k of ['weak', 'vuln', 'forget', 'owe', 'slow', 'rule_atk', 'rule_skill', 'rule_many', 'rule_save', 'notab', 'margin', 'sunburn', 'flash']) {
        delete b.player.st[k];
      }
      if ((b.player.st.liq || 0) < 0) b.player.st.liq = 0;
      if (b.flags?.front) b.flags.front = null;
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
      doc?.querySelectorAll('.popup').forEach(el => el.remove());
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
      if (STATE.run?.ch === 3 || STATE.world?.map?.ch === 3) {
        for (const id of ['tsla', 'clawd', 'hall', 'hotlist', 'deepfake', 'chief', 'office']) {
          STATE.world.s.gates[id] = 1;
        }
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
      for (const id of [...CODEX_LIST, ...(CODEX_LIST2 || []), ...(CODEX_LIST3 || [])]) {
        if (!META.seen.includes(id)) META.seen.push(id);
      }
      saveMeta?.();
      codexCheck?.();
      return META.seen.length;
    },

    unlockAchievements() {
      if (isOnlineMode(S)) return 0;
      if (!META || !ACH_MAP) return 0;
      for (const id of [
        ...Object.keys(ACH_MAP),
        ...(ACH_MAP2 ? Object.keys(ACH_MAP2) : []),
        ...(ACH_MAP3 ? Object.keys(ACH_MAP3) : []),
        ...(ACH_MAP_OPS ? Object.keys(ACH_MAP_OPS) : []),
      ]) {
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
      META.ops = { ...(META.ops || {}), wins: Math.max(1, META.ops?.wins || 0) };
      META.dark = { ...(META.dark || {}), wins: Math.max(1, META.dark?.wins || 0), raw: Math.max(1, META.dark?.raw || 0), harness: true };
      saveMeta?.();
    },

    resetRunSave() {
      if (isOnlineMode(S)) return;
      try {
        store?.removeItem(KEY_SAVE || 'crab-save');
        store?.removeItem(KEY_SAVE2 || 'crab-save-2');
        store?.removeItem(KEY_SAVE3 || 'crab-save-3');
        store?.removeItem(KEY_LOOP || 'crab-loop');
        store?.removeItem(KEY_HARD || 'crab-hard');
        store?.removeItem(KEY_DARK || 'crab-dark');
        store?.removeItem(KEY_DARK_NG || 'crab-dark-ng');
        store?.removeItem(KEY_DARK_RAW || 'crab-dark-0');
        store?.removeItem(KEY_OPS || 'crab-ops');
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
        delete META.ops;
        delete META.dark;
      }
      try { store?.removeItem(KEY_META || 'crab-meta'); } catch {}
      saveMeta?.();
    },
  };
}
