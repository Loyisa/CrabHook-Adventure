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
    // Respects `hand_*` craft stacks & craft payoffs, evaluates true card replay value (not just rarity),
    // waits when a stronger tabbable card is still playable in hand, and preserves persistent `tabsure` over weak filler!
    const evalTabCardValue = c => {
      if (!c || c.neg) return 0;
      const d = CARDS[c.id];
      if (!d || (d.type !== 'attack' && d.type !== 'skill')) return 0;
      if (d.cost === 'X' || d.rarity === 'special' || d.tabless) return 0;
      if (d.id === 'transmute' || d.id === 'x_reset' || d.id === 'dk_slop' || d.id === 'dk_bite' || d.id === 'dk_reboot') return 0;
      if (d.rarity === 'short' && d.id !== 's_plug' && !ctx.hasUltraFoe) return 0;
      if (d.id === 's_report' && !(ctx.ultraFoe?.st?.hype > 0)) return 0;
      if ((d.id === 'x_heal' || d.id === 'dk_candle') && ctx.playerHp >= ctx.playerMaxHp) return 0;
      if (d.id === 'dk_highbeam' && !ctx.hasVulnEnemy) return 0;
      if (d.id === 'dk_generator' && (!b.run?.dark || ctx.isDarkSlay || ctx.darkLight >= 85)) return 0;
      if (d.id === 'gc' && ctx.junkCount <= 0) return 0;
      if (d.id === 'x_ship' && ctx.handJunkCount <= 0) return 0;
      if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return 0;
      if (d.id === 'fork_upstream' && ctx.discardUpstreamEligible <= 0) return 0;
      if (!H.cfg.godMode && (d.kw?.includes('unsafe') || d.id === 'nightly') && ctx.playerHp <= 20) return 0;

      if (d.rarity === 'short') {
        if (d.id === 's_plug') return ctx.ultraFoe?.key === 'raise' ? 100 : (ctx.needBlock > 0 ? 22 : 10);
        if (d.id === 's_report') return 65 + (ctx.ultraFoe?.st?.hype || 0) * 10;
        return 90;
      }

      const st = helpers.getCardStats(b, c, d);
      const dmgVal =
        !ctx.soloUltra && st.dmg != null
          ? st.dmg * (st.times || 1) * (d.target === 'all' ? Math.max(1, alive.length) : 1) * 2.2
          : 0;
      const blkVal = (st.block || 0) * (ctx.needBlock > 0 ? 2.8 : 1.1);
      const drawVal = (st.draw || 0) * 22;
      const enVal = (st.en || st.e || 0) * 30;
      const craftVal = (st.craft || 0) * (b.gen || b.player?.st?.artisan ? 18 : 8);
      const riirVal = (st.riir || 0) * (st.times || 1) * 5;
      const confuseVal = (st.confuse || 0) * (ctx.incomingDmg > 0 ? 28 : 12);
      const specialVal =
        (d.id === 'macro' || d.id === 'fork_fork' || d.id === 'clone' || d.id === 'fork_upstream' || d.id === 'hand_masterpiece' || d.id === 'ds_r1' || d.id === 'ds_open' || d.id === 'ds_distill' ? 75 : 0) +
        (d.id === 'inj_roleplay' && ctx.incomingDmg > 0 ? 65 : 0) +
        ((d.id === 'fork_alt' || d.id === 'dk_crowbar' || d.id === 'ds_charge') && alive.some(e => (e.st?.shell || 0) > 0 || (e.block || 0) >= 10) ? 70 : 0);
      const rarityVal =
        d.rarity === 'legendary' ? 25 :
        d.rarity === 'epic' ? 18 :
        d.rarity === 'rare' ? 10 :
        d.rarity === 'uncommon' ? 5 : 0;
      return dmgVal + blkVal + drawVal + enVal + craftVal + riirVal + confuseVal + specialVal + rarityVal;
    };

    const tryAutoTab = beforeEnd => {
      if (!b.ch2 || typeof b.canTab !== 'function' || !b.canTab()) return false;
      const craft = ctx.craft;
      if (craft > 0 && ctx.hasPlayableCraftPayoff) return false;
      if (!b.player?.st?.artisan && (craft >= 4 || (craft >= 2 && ctx.hasHandDeck))) return false;
      const hasTabsure = !!(b.player?.st?.tabsure && !b.player?.st?.yolo);
      const safeTab = !!(b.player?.st?.tabsure || b.player?.st?.yolo || (b.has?.('duck') && !b.flags?.tabbed));

      let bestHandTabVal = 0;
      if (!beforeEnd) {
        for (const hc of b.hand) {
          if (!b.canPlay(hc)) continue;
          const v = evalTabCardValue(hc);
          if (v > bestHandTabVal) bestHandTabVal = v;
        }
      }

      if (b.gen && typeof b.generate === 'function') {
        if (!b.recent?.length || b.hand.length >= 9) return false;
        if (!beforeEnd && !safeTab) return false;
        let pickIdx = -1;
        let pickVal = 0;
        for (let i = 0; i < b.recent.length; i++) {
          const v = evalTabCardValue(b.recent[i]);
          if (v > pickVal) { pickVal = v; pickIdx = i; }
        }
        if (pickIdx < 0) return false;
        // Wait if a much stronger tabbable card is still playable in hand so it enters `b.recent` first!
        if (!beforeEnd && (pickVal < 36 || bestHandTabVal > pickVal + 12)) return false;
        // Preserve persistent `tabsure` across turns instead of spending it on weak filler (`< 30`)!
        if (beforeEnd && hasTabsure && pickVal < 30) return false;
        if (b.generate(pickIdx)) {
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
      const lastVal = evalTabCardValue(b.last);
      if (!ld || lastVal <= 0) return false;
      // `b.tab()` picks a RANDOM secondary card when `ld.pick` is true -> skip if hand contains junk or negated cards!
      if (ld.pick && b.hand.some(c => c.neg || isJunkCard(CARDS, c.id))) return false;
      const lStats = helpers.getCardStats(b, b.last, ld);
      if (!H.cfg.godMode) {
        const tabSelfHp =
          (ld.kw?.includes('unsafe') ? (lStats.hp || 0) : 0) +
          (ctx.hasRuleAtk && ld.type === 'attack' ? 2 : 0) +
          (ctx.hasRuleSkill && ld.type === 'skill' ? 2 : 0) +
          (ctx.hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
        if (tabSelfHp > 0 && ctx.playerHp <= tabSelfHp + ctx.hpReserve) return false;
        if (ctx.hasThornsFoe && ld.type === 'attack' && ctx.playerHp + ctx.curBlock <= 12) return false;
        if (ctx.bsodNearCap && ctx.curBlock < 36) return false;
      }
      // Mid-turn: fire only when safe, `b.last` is genuinely high-value (>=36, including strong uncommons like `move_heavy`!),
      // and no significantly stronger tabbable card is still waiting in hand (don't waste `tabsure` on a weak old `b.last`!).
      if (!beforeEnd) {
        if (!safeTab || lastVal < 36) return false;
        if (hasTabsure && bestHandTabVal > lastVal + 12) return false;
      } else if (hasTabsure && lastVal < 30) {
        // End-of-turn: preserve persistent `tabsure` for next turn instead of burning it on weak filler (unless block saves life)!
        const lifeSavingBlock = !H.cfg.godMode && ctx.needBlock > 0 && (lStats.block || 0) > 0 && ctx.playerHp <= ctx.needBlock + 6;
        if (!lifeSavingBlock) return false;
      }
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
