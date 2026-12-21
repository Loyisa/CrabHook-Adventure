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
