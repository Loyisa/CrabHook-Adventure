// Smart Auto Battle controller: boss mechanics, turn stepping, and speed-scaled scheduler loop.

import { isJunkCard } from '../hooks.js';
import { createAutoHelpers } from './helpers.js';
import { analyzeTurnContext } from './context.js';
import { evaluateCard } from './scorer.js';

export function createAutoBattle(H, S, env = {}) {
  const { CARDS, STATE } = S;
  const doc = env.doc !== undefined ? env.doc : (typeof document !== 'undefined' ? document : null);
  const helpers = createAutoHelpers(H, S);

  let autoLastBattle = null;
  let autoLastTurn = -1;
  let autoPlaysThisTurn = 0;

  const stepAutoBattle = () => {
    if (!H.cfg.autoBattle || !CARDS) return false;
    const bv = STATE?.bv;
    const b = bv?.b;
    if (!bv || !b || b.over || b.paused || bv.locked || bv.pumping || bv.drag) return false;
    if (doc && doc.querySelector('.modal, #talk')) return false;

    if (b !== autoLastBattle || b.turn !== autoLastTurn) {
      autoLastBattle = b;
      autoLastTurn = b.turn;
      autoPlaysThisTurn = 0;
    }

    // 1. Auto-close Windows error popups before taking end-of-turn popup damage
    if (b.popupCount > 0) {
      if (doc) {
        const pop = doc.querySelector('.popup, .w10');
        const closeBtn = pop?.querySelector('button');
        if (closeBtn) {
          closeBtn.click();
          return true;
        }
        if (pop) pop.remove();
      }
      if (typeof b.closePopup === 'function') b.closePopup();
      else b.popupCount = Math.max(0, b.popupCount - 1);
      return true;
    }

    // 2. Handle C++ Cheater boss Inspector mechanic (nullptr -> instant BSOD, or 5 cards -> overflow BSOD)
    if (b.inspector && !b.inspector.locked && typeof bv.doStuff === 'function') {
      const nullInHand = b.hand.find(c => c.id === 'nullptr');
      if (nullInHand) {
        bv.doStuff(nullInHand.uid, 'null');
        return true;
      }
      const nullInTrash = b.trash?.find(c => c.id === 'nullptr');
      if (nullInTrash && typeof b.untrash === 'function') {
        b.untrash(nullInTrash.uid);
        bv.pump();
        return true;
      }
      if (b.hand.length > 0) {
        const sorted = b.hand.slice().sort((a, c) => {
          const sa = a.neg || isJunkCard(CARDS, a.id) ? 0 : 1;
          const sc = c.neg || isJunkCard(CARDS, c.id) ? 0 : 1;
          return sa - sc;
        });
        bv.doStuff(sorted[0].uid, 'buf');
        return true;
      }
    }

    const alive = b.alive();
    if (!alive.length) return false;

    // Hard Mode `halt` bug immediately ends remaining plays for this turn
    if (b.flags?.halt) {
      bv.end?.();
      return true;
    }

    // Anti-infinite-loop guard when Infinite Energy (0-Cost) + card draw/clone is active
    const MAX_PLAYS_PER_TURN = 25;
    if (autoPlaysThisTurn >= MAX_PLAYS_PER_TURN) {
      bv.end?.();
      return true;
    }

    // 3. Omega Phase 1 (`flags.compile`): feed any cheapest playable card until phase transition
    if (b.flags?.compile) {
      const playable = b.hand.filter(c => b.canPlay(c));
      if (playable.length) {
        playable.sort((a, c) => (Number(b.cost(a)) || 0) - (Number(b.cost(c)) || 0));
        const pick = playable[0];
        if (b.play(pick.uid, -1, null)) {
          autoPlaysThisTurn++;
          if (bv.run?.stats) bv.run.stats.cards++;
          bv.pump();
          return true;
        }
      }
      bv.end?.();
      return true;
    }

    // 4. Analyze turn context & score all playable cards in hand
    const ctx = analyzeTurnContext(H, S, helpers, b, alive, autoPlaysThisTurn);
    let best = null;
    for (const card of b.hand) {
      const candidate = evaluateCard(H, S, helpers, b, alive, ctx, card);
      if (candidate && (!best || candidate.score > best.score)) {
        best = candidate;
      }
    }

    // 4b. Chapter 2 Tab completion (`copilot` replay / `deepseek` generate):
    // Respects `hand_*` craft stacks & craft payoffs so Tab never wipes craft before `hand_kata`/`hand_refactor`/`hand_masterpiece`!
    const tryAutoTab = beforeEnd => {
      if (!b.ch2 || typeof b.canTab !== 'function' || !b.canTab()) return false;
      const craft = ctx.craft;
      if (craft > 0 && ctx.hasPlayableCraftPayoff) return false;
      if (!b.player?.st?.artisan && (craft >= 4 || (craft >= 2 && ctx.hasHandDeck))) return false;
      const safeTab = !!(b.player?.st?.tabsure || b.player?.st?.yolo || (b.has?.('duck') && !b.flags?.tabbed));

      if (b.gen && typeof b.generate === 'function') {
        if (!b.recent?.length || b.hand.length >= 9) return false;
        if (!beforeEnd && !safeTab) return false;
        let pickIdx = -1;
        let pickScore = -1;
        for (let i = 0; i < b.recent.length; i++) {
          const rc = b.recent[i];
          const rd = CARDS[rc?.id];
          if (!rd || rd.type === 'junk' || rd.cost === 'X' || rc.neg) continue;
          if (!H.cfg.godMode && (rd.kw?.includes('unsafe') || rd.id === 'nightly') && ctx.playerHp <= 20) continue;
          if (rd.rarity === 'short' && rd.id !== 's_plug' && !ctx.hasUltraFoe) continue;
          if (rd.id === 's_report' && !(ctx.ultraFoe?.st?.hype > 0)) continue;
          const sc =
            rd.rarity === 'short' ? 60 :
            rd.rarity === 'special' ? 55 :
            rd.rarity === 'legendary' ? 50 :
            rd.rarity === 'epic' ? 40 :
            rd.rarity === 'rare' ? 30 : 15;
          if (sc > pickScore) { pickScore = sc; pickIdx = i; }
        }
        if (pickIdx >= 0 && b.generate(pickIdx)) {
          autoPlaysThisTurn++;
          bv.pump();
          return true;
        }
        return false;
      }

      // Standard Copilot replay (`b.tab()`): replays `b.last` immediately
      if (!b.last || typeof b.tab !== 'function') return false;
      // Play `tab_prompt` / `tab_accept` / `tab_agent` FIRST (they are `tabless` and buff the upcoming Tab without overwriting `b.last`!)
      if (!beforeEnd && ctx.hasPlayableTabBuff) return false;
      const ld = CARDS[b.last.id];
      if (!ld || ld.type === 'junk' || ld.cost === 'X' || ld.id === 'transmute' || ld.id === 'x_reset') return false;
      // `b.tab()` picks a RANDOM secondary card when `ld.pick` is true -> skip if hand contains junk or negated cards!
      if (ld.pick && b.hand.some(c => c.neg || isJunkCard(CARDS, c.id))) return false;
      if (ld.rarity === 'short' && ld.id !== 's_plug' && !ctx.hasUltraFoe) return false;
      if (ld.id === 's_report' && !(ctx.ultraFoe?.st?.hype > 0)) return false;
      if (ld.id === 'x_heal' && ctx.playerHp >= ctx.playerMaxHp) return false;
      if (!H.cfg.godMode) {
        const lStats = helpers.getCardStats(b, b.last, ld);
        const tabSelfHp =
          (ld.kw?.includes('unsafe') ? (lStats.hp || 0) : 0) +
          (ctx.hasRuleAtk && ld.type === 'attack' ? 2 : 0) +
          (ctx.hasRuleSkill && ld.type === 'skill' ? 2 : 0) +
          (ctx.hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
        if (tabSelfHp > 0 && ctx.playerHp <= tabSelfHp + ctx.hpReserve) return false;
        if (ctx.hasThornsFoe && ld.type === 'attack' && ctx.playerHp + ctx.curBlock <= 12) return false;
        if (ctx.bsodNearCap && ctx.curBlock < 36) return false;
      }
      const highVal = ld.rarity === 'short' || ld.rarity === 'legendary' || ld.rarity === 'epic' || ld.rarity === 'rare' || ld.type === 'power';
      if (!beforeEnd && !(safeTab && highVal)) return false;
      if (b.tab()) {
        autoPlaysThisTurn++;
        bv.pump();
        return true;
      }
      return false;
    };

    const locksOutTab = ctx.craft === 0 && (best?.card?.id === 'hand_offline' || best?.card?.id === 'tab_reject');
    if ((!best || locksOutTab || best.score < 800) && tryAutoTab(!best || locksOutTab)) return true;

    if (best) {
      if (b.play(best.card.uid, best.targetIdx, best.pickUid)) {
        autoPlaysThisTurn++;
        if (bv.run?.stats) bv.run.stats.cards++;
        bv.pump();
        return true;
      }
    }

    // No beneficial playable card left -> end turn (also handles Vim `quit3` 3-click end)
    bv.end?.();
    return true;
  };

  if (!H._noAutoLoop && typeof setTimeout === 'function') {
    const tickAuto = () => {
      let acted = false;
      try { acted = stepAutoBattle(); } catch {}
      const sp = Math.max(1, Number(H.cfg.speedMult) || 1);
      const delay = H.cfg.autoBattle ? Math.max(70, Math.round((acted ? 220 : 140) / sp)) : 350;
      setTimeout(tickAuto, delay);
    };
    setTimeout(tickAuto, 350);
  }

  return { stepAutoBattle };
}
