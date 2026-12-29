// Chapter 1, Hard Mode AI cards/bugs, Omega boss, RIIR, and universal enemy mechanics plugin.

import { isJunkCard, enemyKind, normCardId, isSureOrAoe, stripsBlock, cracksShellInstant, isPlayableSelfDmgCard } from '../../cards/meta.js';

const isPreciousNginxDef = (card, def) => {
  const bid = def.pic || def.id;
  return (
    !card.temp &&
    (def.type === 'power' ||
      def.kw?.includes('exhaust') ||
      def.rarity === 'legendary' ||
      def.rarity === 'epic' ||
      bid === 'clone' ||
      bid === 'fork_fork' ||
      def.id === 'x_paste' ||
      def.id === 'macro' ||
      def.id === 'd_todo' ||
      def.id === 'd_catch')
  );
};

export const ch1HardMode = {
  id: 'ch1Hard',

  isActive() {
    return true;
  },

  analyze({ H, S, helpers, b, alive }, core) {
    const { CARDS } = S;
    const { getCardStats } = helpers;

    const hasPlayableUnsafe =
      !H.cfg.noJunk &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || !d.kw?.includes('unsafe') || (d.pic || d.id) === 'leak' || c.neg || !b.canPlay(c)) return false;
        const st = getCardStats(b, c, d);
        return H.cfg.godMode || core.playerHp > (st.hp || 0) + core.conflictCount + core.hpReserve;
      });
    const hasPlayableRiir = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.n?.riir != null && !c.neg && b.canPlay(c);
    });
    const hasPlayableMove = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.kw?.includes('move') && !c.neg && b.canPlay(c);
    });
    const hasPlayableBorrow = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.kw?.includes('borrow') && !c.neg && b.canPlay(c);
    });

    const keyboardReady = !!(b.has?.('keyboard') && !b.flags?.keyed);
    const hasKeyboardMultiHit =
      keyboardReady &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
        const st = getCardStats(b, c, d);
        return (st.times || 1) >= 3;
      });

    const usbReady = !!(b.has?.('usb') && !b.flags?.usb);
    const hasUsb3Cost =
      usbReady &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || c.neg || !b.canPlay(c)) return false;
        const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
        return typeof baseC === 'number' && baseC >= 3;
      });

    const hasDodgeFoe = alive.some(e => e.st?.dodge);
    const hasThornsFoe = alive.some(e => (e.st?.thorns || 0) > 0);
    const hasVueFoe = alive.some(e => e.id === 'vuejs');
    const hasNginxFirstCard = b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx');
    const reactTriggerNext = alive.some(e => e.id === 'react' && !e.st?.paused && ((e.count || 0) % 2 === 1));
    const bsodNearCap = alive.some(e => e.id === 'bsod' && (e.st?.progress || 0) >= 96);

    const hasBigAttackInHand = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return (st.dmg || 0) >= 14 || (c.echo || 1) >= 2 || (d.id === 'hand_masterpiece' && (b.player?.st?.craft || 0) >= 2);
    });
    const hasPlayableXPaste = b.hand.some(c => c.id === 'x_paste' && !c.neg && b.canPlay(c));
    const hasN2AttackInHand = b.hand.some(
      c => !c.neg && !helpers.isCardLocked(b, c) && c.bugs?.includes('n2') && CARDS[c.id]?.type === 'attack'
    );

    const hasPreciousNginxCard =
      hasNginxFirstCard &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        return d && !c.neg && b.canPlay(c) && isPreciousNginxDef(c, d);
      });
    const hasCheapProbe =
      hasNginxFirstCard &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || d.type === 'junk' || c.neg || !b.canPlay(c)) return false;
        return !isPreciousNginxDef(c, d);
      });

    const playerFlawCount =
      ['weak', 'vuln', 'forget', 'owe', 'slow'].filter(k => (b.player?.st?.[k] || 0) > 0).length +
      ((b.player?.st?.pride || 0) < 0 ? 1 : 0);
    const hasForgetActive = !H.cfg.godMode && Boolean(b.player?.st?.forget);
    const forgetThreatensBlock = hasForgetActive && (core.incomingDmg > 0 || core.curBlock > 0);
    const hasPlayableSelfDmg = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || c.neg || d.id === 'x_blame' || !b.canPlay(c)) return false;
      return isPlayableSelfDmgCard(c, d, core.playerGold);
    });

    return {
      hasPlayableUnsafe,
      hasPlayableRiir,
      hasPlayableMove,
      hasPlayableBorrow,
      hasKeyboardMultiHit,
      hasUsb3Cost,
      hasDodgeFoe,
      hasThornsFoe,
      hasVueFoe,
      reactTriggerNext,
      bsodNearCap,
      hasBigAttackInHand,
      hasPlayableXPaste,
      hasN2AttackInHand,
      hasPreciousNginxCard,
      hasCheapProbe,
      playerFlawCount,
      forgetThreatensBlock,
      hasPlayableSelfDmg,
    };
  },

  // Early non-card turn actions: Windows error popups, C++ Inspector, Omega Phase 1 compile
  preTurnAction({ S, b, bv, phase, playsThisTurn, maxPlaysLimit, endReason }) {
    const { CARDS } = S;
    if (phase === 'early') {
      if (b.popupCount > 0) {
        return { type: 'popup', reason: 'CLOSE POPUP' };
      }
      if (b.inspector && !b.inspector.locked && typeof bv.doStuff === 'function') {
        const nullInHand = b.hand.find(c => c.id === 'nullptr');
        if (nullInHand) {
          return { type: 'stuff', uid: nullInHand.uid, cardId: nullInHand.id, slot: 'null', reason: 'BSOD KILL' };
        }
        const nullInTrash = b.trash?.find(c => c.id === 'nullptr');
        if (nullInTrash && typeof b.untrash === 'function') {
          return { type: 'untrash', uid: nullInTrash.uid, cardId: nullInTrash.id, reason: 'GET NULLPTR' };
        }
        if (b.hand.length > 0) {
          const sorted = b.hand.slice().sort((a, c) => {
            const sa = a.neg || isJunkCard(CARDS, a.id) ? 0 : 1;
            const sc = c.neg || isJunkCard(CARDS, c.id) ? 0 : 1;
            return sa - sc;
          });
          return { type: 'stuff', uid: sorted[0].uid, cardId: sorted[0].id, slot: 'buf', reason: 'OVERFLOW' };
        }
      }
      return null;
    }
    if (phase === 'compile' && b.flags?.compile) {
      if (playsThisTurn >= maxPlaysLimit) return { type: 'end', reason: endReason() };
      const playable = b.hand.filter(c => b.canPlay(c));
      if (playable.length) {
        playable.sort((a, c) => (Number(b.cost(a)) || 0) - (Number(b.cost(c)) || 0));
        const pick = playable[0];
        return {
          type: 'play',
          uid: pick.uid,
          cardId: pick.id,
          targetIdx: -1,
          pickUid: null,
          score: 100,
          reason: 'COMPILE',
        };
      }
      return { type: 'end', reason: endReason() };
    }
    return null;
  },

  gate({ H, helpers, b, alive }, ctx, c) {
    const { def, baseId, freeHandSlots, hasFollowUpAttack } = c;
    const { hasDeckCard, hasAnyRiirSource, hasAnySelfDmgSource, getEnemyThreat } = helpers;
    const m = ctx.ch1Hard;
    if (def.id === 'node_modules') return 'ch1:junk-node-modules';
    if (def.id === 'ai_api') return 'ch1:junk-ai-api';
    if (def.id === 'ai_sorry' && (b.hand.length < 7 || ctx.hasShipInHand || ctx.conflictCount > 0)) return 'ch1:ai-sorry-skip';
    if (baseId === 'gc' && ctx.junkCount <= 0) return 'ch1:gc-no-junk';
    if (def.id === 'x_ship' && ctx.handJunkCount <= 0) return 'ch1:x-ship-no-junk';
    if (def.id === 'x_short' && (b.hand.length > 3 || b.player?.st?.focus)) return 'ch1:x-short-unmet';
    if (def.id === 'x_reset' && (b.hand.length <= 2 || b.hand.some(x => x.id === 'd_todo' || x.id === 'd_catch' || x.id === 'nullptr'))) {
      return 'ch1:x-reset-skip';
    }
    if (def.id === 'x_heal' && ctx.playerHp >= ctx.playerMaxHp) return 'ch1:full-hp-heal';
    const pileSize = b.far ? ((b.drawCount || 0) + (b.discardCount || 0)) : ((b.draw_?.length || 0) + (b.discard?.length || 0));
    const canDrawAll = freeHandSlots >= 1 && pileSize > 0 && pileSize <= freeHandSlots;
    if (((baseId === 'zero_cost' || def.id === 'x_dump' || def.id === 'd_npm') && freeHandSlots < 2 && !canDrawAll) || (baseId === 'baozi' && freeHandSlots < 1)) {
      return 'ch1:hand-full-draw';
    }
    if (def.id === 'static_life' && b.player?.st?.static_life) return 'ch1:static-life-dup';
    if (def.id === 'x_runs' && b.player?.st?.runs) return 'ch1:x-runs-dup';
    if (def.id === 'martyr' && !hasAnyRiirSource(b)) return 'ch1:martyr-no-riir';
    if (def.id === 'own_system' && !hasDeckCard(b, (_x, d) => d.kw?.includes('move'))) return 'ch1:own-system-no-move';
    if (def.id === 'arcmutex' && !hasDeckCard(b, (_x, d) => d.kw?.includes('borrow'))) return 'ch1:arcmutex-no-borrow';
    if (def.id === 'pain' && (H.cfg.godMode || !hasAnySelfDmgSource(b))) return 'ch1:pain-unmet';
    if (def.id === 'x_short' && !hasFollowUpAttack) return 'ch1:x-short-no-atk';
    if (def.id === 'transmute' && m.bsodNearCap && !H.cfg.godMode && (b.player?.block || 0) < 36) return 'ch1:transmute-bsod';
    if (def.id === 'd_quit' && Math.max(0, ...alive.map(e => getEnemyThreat(b, e))) <= 0) return 'ch1:d-quit-no-atk';
    return null;
  },

  scoreSpecial({ H, b }, ctx, c) {
    const { def } = c;
    if (def.id === 'd_todo') { c.score = 10000; return true; }
    if (def.id === 'd_catch') {
      if (b.enemies[0]?.key === 'free' && !b.player?.st?.catcher) c.score = 9000;
      else if (!H.cfg.godMode && !b.player?.st?.catcher && ctx.needBlock >= 8) c.score = 260 + ctx.needBlock * 4;
      else c.score = -10;
      return true;
    }
    if (def.id === 'conflict') { c.score = H.cfg.godMode ? -10 : 800; return true; }
    if (def.id === 'ai_sorry') { c.score = 12; return true; }
    return false;
  },

  score({ H, S, helpers, b, alive }, ctx, c) {
    const { CARDS } = S;
    const { getCardStats, getEnemyThreat, getTransmuteTargetRank } = helpers;
    const m = ctx.ch1Hard;
    const { card, def, baseId, stats, bugs, costNum, targetObj, pickUid, hasFollowUpAttack, off, surv } = c;
    const macroActive = !!b.player?.st?.macro;
    const coopAllyCanAttack = Boolean(ctx.coop?.isCoopBattle && ctx.coop?.anyMateNotEnded);
    const hasPlayableHighbeam = Boolean(ctx.dark?.hasPlayableHighbeam);
    const mateNeedsBlock = Boolean(ctx.coop?.mateNeedsBlock);

    // Setup powers & synergy cards
    if (baseId === 'deprecated' && hasFollowUpAttack && !macroActive && !m.hasKeyboardMultiHit) c.score += 660;
    if (def.id === 'x_mock') {
      c.score += hasFollowUpAttack || hasPlayableHighbeam || ctx.needBlock > 0 || mateNeedsBlock || coopAllyCanAttack ? 655 : 50;
    }
    if (def.id === 'martyr') {
      if (m.hasPlayableRiir) c.score += 850;
      else if ((b.player?.st?.consensus || 0) > 0) c.score += 110;
    }
    if (def.id === 'own_system' && m.hasPlayableMove) c.score += 740;
    if (def.id === 'arcmutex' && m.hasPlayableBorrow) c.score += 740;
    if (def.id === 'macro') c.score += hasFollowUpAttack || ctx.hasLiveAttackInHand ? 625 : 45;
    if (def.id === 'x_paste') {
      const canInflateN2First =
        m.hasN2AttackInHand &&
        b.hand.some(oc => {
          if (oc === card || oc.neg || oc.bugs?.includes('n2') || oc.id === 'x_paste' || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type === 'junk') return false;
          const ocst = b.cost(oc);
          if (ocst === 'X') return false;
          const oCost = Number(ocst) || 0;
          const ost = getCardStats(b, oc, od);
          const oNid = normCardId(od.id);
          const oEn = oNid === 'later' || od.id === 'dk_shutdown' || od.id === 'dk_nap' || od.id === 'ds_upper' ? 0 : (ost.en || ost.e || 0);
          return oCost <= 1 && b.energy + oEn >= costNum + oCost;
        });
      c.score += canInflateN2First ? 20 : 590;
    }
    if (def.id === 'x_blame') c.score += m.hasPlayableSelfDmg ? 710 : 120;
    if (def.id === 'x_runs') c.score += m.playerFlawCount >= 2 && ctx.hasPlayableAttack ? 670 : 110;
    if (def.id === 'x_jit' && ctx.hasPlayableAttack) c.score += 580;
    if (def.id === 'x_short') c.score += 570;
    if (def.id === 'd_btw' || def.id === 'x_readme') c.score += ctx.hasPlayableAttack ? 560 : 150;
    if (def.id === 'd_kubectl' || def.id === 'x_scale') c.score += ctx.needBlock > 0 || ctx.totalEnemyHp > 20 ? 190 : 90;
    if (def.id === 'x_reset') {
      c.score +=
        b.hand.length >= 5 && b.energy <= costNum + 1
          ? 280 + b.hand.length * 25
          : b.hand.length >= 3 && b.energy <= costNum + 1
            ? 140
            : 25;
    }
    if (def.id === 'x_same' && (targetObj?.block || 0) >= 8 && ctx.needBlock > 0) c.score += 120;
    if (def.id === 'd_quit') {
      const maxThreat = Math.max(0, ...alive.map(e => getEnemyThreat(b, e)));
      c.score += !H.cfg.godMode && maxThreat > 0 ? 150 + maxThreat * 5 : 15;
    }
    if (def.id === 'd_reboot') {
      const maxPride = Math.max(0, ...alive.map(e => e.st?.pride || 0));
      c.score += maxPride > 0 ? 120 + maxPride * 15 : 25;
    }
    if (def.id === 'd_select' && b.hand.length >= 4) c.score += 180;
    if (def.id === 'd_important' && (targetObj?.block || 0) >= 10) c.score += targetObj.block * 2.5;
    if (def.id === 'gc') {
      c.score += ctx.junkCount * 20;
      if (!off.killsAll && m.hasPlayableUnsafe && ctx.junkCount < 4) c.score -= 140;
    }
    if (def.id === 'x_ship') c.score += ctx.handJunkCount * 22;
    if (def.id === 'bench' && off.benchFinishesTarget) c.score += 1200;
    if (def.id === 'transmute') {
      const picked = pickUid != null ? b.hand.find(x => x.uid === pickUid) : null;
      const rank = getTransmuteTargetRank(b, picked);
      if (rank === 0) c.score += 260;
      else if (rank === 1) c.score += 75;
      else c.score += 60;
    }

    // Macro echo bonus
    if (macroActive && def.type === 'attack' && !off.killsAll && (card.echo || 1) >= 2) c.score += 240;

    // Dodge (`e404`), slim (`svelte`), mysql, bsod, react, nginx, usb, Hard Mode bugs
    if (m.hasDodgeFoe) {
      if (isSureOrAoe(def) && off.totalDmg > 0) {
        c.score += 160;
        if (macroActive && def.type === 'attack') c.score += 150;
      }
      if (stats.riir) c.score += 130;
    }
    if ((targetObj?.slim || (targetObj?.def?.taunt && targetObj.hp <= 2)) && def.type === 'attack' && m.hasBigAttackInHand) {
      if (costNum <= 1 && ((stats.times || 1) > 1 || (stats.dmg || 0) <= 10)) c.score += 150;
    }
    if (off.interruptsMysql) c.score += 360;
    if (targetObj?.id === 'mysql' && (targetObj.key === 's1' || targetObj.key === 's2') && off.totalDmg > 0) c.score += 45;
    if (m.hasUsb3Cost && !off.killsAll) {
      const baseC = card.up && def.up?.cost != null ? def.up.cost : def.cost;
      if (typeof baseC === 'number' && baseC >= 3) c.score += 130;
    }
    if (bugs.includes('n2') && !c.hasHaltBug && !(m.hasPlayableXPaste && def.type === 'attack' && !off.killsAll)) {
      c.score += 140;
    }
    if (surv.vulnBugExtraDmg > 0 && !H.cfg.godMode) c.score -= surv.vulnBugExtraDmg * 4;
    if (bugs.includes('rm') && !off.killsAll) c.score -= 35;
    if (bugs.includes('forget') && b.hand.length > 5 && ctx.needBlock > 0) c.score -= 30;
  },

  postScore({ H, b }, ctx, c) {
    const m = ctx.ch1Hard;
    const { card, def, baseId, stats, bugs, costNum, off, surv, blockGain } = c;

    if (!c.specialHandled) {
      if (m.hasCheapProbe && m.hasPreciousNginxCard && !off.killsAll) {
        const isPrec = isPreciousNginxDef(card, def);
        const cl = ctx.cloneLoop;
        if (!isPrec && c.score > 0 && (!cl?.cloneLoopAvailable || b.energy - costNum >= (cl.igniteCost || 0))) {
          c.score += 2000;
        }
      }
      if (m.bsodNearCap && !off.killsAll && !c.isCloneLoopPlay && !H.cfg.godMode && blockGain === 0 && c.score < 55 && off.playerBlock < 36) {
        c.score = -10;
      }
      if (m.reactTriggerNext && !off.killsAll && !c.isCloneLoopPlay && off.totalDmg < 6 && blockGain === 0 && !stats.draw && !stats.en && def.type !== 'power' && c.score < 40) {
        c.score = -10;
      }
    }

    // `forget` active on player: protect block by staying <= 5 cards at end of turn
    if (m.forgetThreatensBlock && !off.killsAll && c.score > 0) {
      const tCheckDraw = baseId === 't_check' ? (ctx.curBlock >= 10 ? (stats.draw || 0) : 0) : (stats.draw || 0);
      const cardDraws =
        (baseId === 'matching' && b.anyAttack?.() ? 0 : tCheckDraw) +
        (def.id === 'bl_hosts' && ctx.ch4?.firstSoftJunk ? 1 : 0) +
        (b.has?.('r4_cable') && (b.playedThisTurn || 0) === 3 ? 1 : 0) +
        (stats.td || 0) +
        (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0) +
        (def.id === 'ds_open' ? (stats.n || 3) : 0) +
        (def.id === 'ds_distill' ? (stats.n || 2) : 0);
      const effDraws = Math.min(cardDraws, c.freeHandSlots);
      const handAfterCard = Math.max(0, b.hand.length - 1) + effDraws;
      if (effDraws > 0 && handAfterCard > 5 && surv.remEnergyAfter < handAfterCard - 5) {
        if (surv.remEnergyAfter === 0 && off.totalDmg === 0 && surv.cardBlockNow === 0) {
          c.abort = 'ch1:forget-overdraw';
          return;
        }
        c.score = Math.max(1, c.score - 420);
        c.delayedByForget = true;
      } else if (b.hand.length > 5 && handAfterCard < b.hand.length) {
        c.score += 180;
        if (handAfterCard <= 5 && (ctx.curBlock > 0 || surv.cardBlockNow > 0)) {
          c.score += 120;
          c.savesForgetBlock = true;
        }
      }
    }
    if (bugs.includes('forget') && !off.killsAll && !H.cfg.godMode && b.hand.length - 1 > 5 && surv.remEnergyAfter === 0 && (ctx.curBlock > 0 || ctx.incomingDmg > 0)) {
      c.score -= 180;
    }
  },

  orderRules: [
    // `nginx` 502 first-card probe: disposable card MUST play before precious powers/exhaust/legendaries
    {
      id: 'ch1:nginx-probe-before-precious',
      priority: 95,
      inheritScore: true,
      before: (a, ctx) =>
        Boolean(
          ctx.ch1Hard.hasCheapProbe &&
            ctx.ch1Hard.hasPreciousNginxCard &&
            !isPreciousNginxDef(a.card, a.def) &&
            (!ctx.cloneLoop?.cloneLoopAvailable || ctx.b.energy - a.costNum >= (ctx.cloneLoop.igniteCost || 0))
        ),
      after: (c, ctx) =>
        Boolean(
          c.def.id !== 'd_todo' &&
            ctx.ch1Hard.hasCheapProbe &&
            ctx.ch1Hard.hasPreciousNginxCard &&
            isPreciousNginxDef(c.card, c.def)
        ),
      requireAffordBoth: false,
    },
    // `halt` bug ends turn immediately -> ALWAYS play non-halt cards first
    {
      id: 'ch1:non-halt-before-halt',
      priority: 92,
      before: a => !a.hasHaltBug && a.def.type !== 'junk',
      after: c => c.hasHaltBug,
      requireAffordBoth: false,
    },
    // `martyr` before RIIR cards; `own_system` before `move`; `arcmutex` before `borrow`; `x_blame` before self-dmg
    {
      id: 'ch1:martyr-before-riir',
      priority: 88,
      inheritScore: true,
      before: a => a.def.id === 'martyr',
      after: c => c.def.n?.riir != null,
    },
    {
      id: 'ch1:own-system-before-move',
      priority: 86,
      inheritScore: true,
      before: a => a.def.id === 'own_system',
      after: c => Boolean(c.def.kw?.includes('move')),
    },
    {
      id: 'ch1:arcmutex-before-borrow',
      priority: 86,
      inheritScore: true,
      before: a => a.def.id === 'arcmutex',
      after: c => Boolean(c.def.kw?.includes('borrow')),
    },
    {
      id: 'ch1:x-blame-before-selfdmg',
      priority: 86,
      inheritScore: true,
      before: a => a.def.id === 'x_blame',
      after: (c, ctx) => isPlayableSelfDmgCard(c.card, c.def, ctx.playerGold),
    },
    // `x_same` copies enemy shield BEFORE an attack breaks it
    {
      id: 'ch1:x-same-before-atk',
      priority: 82,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'x_same' && (a.targetObj?.block || 0) >= 8 && ctx.needBlock > 0,
      after: c => c.def.type === 'attack' && c.off.totalDmg > 0,
      when: (_ctx, a, c) => a.targetObj === c.targetObj,
    },
    // `macro` active: echo attacks before normal attacks, and heavy attacks before weak attacks
    {
      id: 'ch1:macro-echo-before-normal-atk',
      priority: 80,
      before: (a, ctx) => Boolean(ctx.b.player?.st?.macro && a.def.type === 'attack' && (a.card.echo || 1) >= 2),
      after: (c, ctx) => Boolean(ctx.b.player?.st?.macro && c.def.type === 'attack' && (c.card.echo || 1) < 2),
      requireAffordBoth: false,
    },
    {
      id: 'ch1:macro-big-before-weak-atk',
      priority: 76,
      before: (a, ctx) =>
        Boolean(
          ctx.b.player?.st?.macro &&
            a.def.type === 'attack' &&
            (a.condBaseHitDmg >= 14 || (a.stats.times || 1) >= 2 || a.def.cost === 'X' || a.def.id === 'hand_masterpiece')
        ),
      after: (c, ctx) =>
        Boolean(
          ctx.b.player?.st?.macro &&
            c.def.type === 'attack' &&
            c.condBaseHitDmg <= 10 &&
            (c.stats.times || 1) === 1 &&
            !(c.def.id === 'hand_masterpiece' && (ctx.ch2?.craft || 0) >= 2)
        ),
      requireAffordBoth: false,
    },
    // `e404` dodge: sure/AoE attacks before miss-prone attacks under macro or equal value
    {
      id: 'ch1:dodge-sure-before-miss-macro',
      priority: 75,
      before: (a, ctx) => Boolean(ctx.ch1Hard.hasDodgeFoe && ctx.b.player?.st?.macro && a.def.type === 'attack' && isSureOrAoe(a.def) && a.off.totalDmg > 0),
      after: (c, ctx) => Boolean(ctx.ch1Hard.hasDodgeFoe && ctx.b.player?.st?.macro && c.def.type === 'attack' && c.off.targetCanMiss),
      requireAffordBoth: false,
    },
    // `svelte` (slim) / 1-HP `trial` taunt: peel with cheap hit before heavy nuke or strip card
    {
      id: 'ch1:peel-before-strip-on-taunt',
      priority: 78,
      before: a => a.def.type === 'attack' && !stripsBlock(a.def.id) && !cracksShellInstant(a.def.id),
      after: (c, ctx) =>
        Boolean(
          c.targetObj?.def?.taunt &&
            ((cracksShellInstant(c.def.id) && ctx.alive.some(e => (e.st?.shell || 0) >= 8 || (e.block || 0) >= 10)) ||
              (stripsBlock(c.def.id) && ctx.alive.some(e => (e.block || 0) >= 10)))
        ),
      requireAffordBoth: false,
    },
    {
      id: 'ch1:peel-slim-before-big-nuke',
      priority: 74,
      before: a =>
        Boolean(
          (a.targetObj?.slim || (a.targetObj?.def?.taunt && a.targetObj.hp <= 2)) &&
            a.def.type === 'attack' &&
            a.costNum <= 1 &&
            ((a.stats.times || 1) > 1 || (a.stats.dmg || 0) <= 10)
        ),
      after: c =>
        Boolean(
          (c.targetObj?.slim || (c.targetObj?.def?.taunt && c.targetObj.hp <= 2)) &&
            c.def.type === 'attack' &&
            (c.stats.dmg || 0) >= 14 &&
            (c.stats.times || 1) === 1
        ),
      requireAffordBoth: false,
    },
    // `usb` 1st >=2-cost free: prefer 3-cost bomb over 2-cost card
    {
      id: 'ch1:usb-3cost-before-2cost',
      priority: 72,
      before: (a, ctx) => {
        if (!ctx.ch1Hard.hasUsb3Cost) return false;
        const baseC = a.card.up && a.def.up?.cost != null ? a.def.up.cost : a.def.cost;
        return typeof baseC === 'number' && baseC >= 3;
      },
      after: (c, ctx) => {
        if (!ctx.ch1Hard.hasUsb3Cost) return false;
        const baseC = c.card.up && c.def.up?.cost != null ? c.def.up.cost : c.def.cost;
        return typeof baseC === 'number' && baseC === 2;
      },
      requireAffordBoth: false,
    },
    // `x_paste` + `n2` attack: let non-`n2` cheap card inflate `n2` cost first, and hold `n2` attack behind `x_paste`
    {
      id: 'ch1:x-paste-before-n2-atk',
      priority: 74,
      before: a => a.def.id === 'x_paste',
      after: c => Boolean(c.bugs.includes('n2') && !c.hasHaltBug && c.def.type === 'attack'),
    },
    // `drop` / `raii`: exhaust/move cards first to grow stack count
    {
      id: 'ch1:exhaust-before-drop-raii',
      priority: 62,
      before: a => Boolean((a.def.kw?.includes('move') || a.def.kw?.includes('exhaust')) && a.def.id !== 'd_rm' && a.def.id !== 's_audit' && !a.def.fake),
      after: c => c.def.id === 'drop' || c.def.id === 'raii',
    },
    // Wave-clearing `X`-cost (`fearless` / `lv_ape`) fires immediately in multi-wave battles instead of burning energy/clone cards into Wave 1 overkill
    {
      id: 'ch1:xcost-waveclear-first',
      priority: 89,
      inheritScore: true,
      before: a => Boolean(a.rawCost === 'X' && a.off?.clearsCurrentWave && !a.off?.killsAll),
      after: c => !c.off?.killsAll && !c.off?.clearsCurrentWave && c.def.id !== 'd_todo',
      requireAffordBoth: false,
    },
    // Urgent block before `X`-cost energy drain (`fearless`)
    {
      id: 'ch1:block-before-xcost',
      priority: 78,
      before: (a, ctx) => ctx.needBlock > 0 && a.blockGain > 0 && a.rawCost !== 'X',
      after: (c, ctx) => ctx.needBlock > 0 && c.rawCost === 'X',
      requireAffordBoth: false,
    },
    // Net-positive energy generators (`coffee`, `x_token`, `dk_bios`, `ds_think`, `op_tempo`, etc.) play BEFORE non-lethal `X`-cost drainers
    {
      id: 'ch1:energy-before-xcost',
      priority: 84,
      inheritScore: true,
      before: (a, ctx) => {
        if (ctx.autoPlaysThisTurn >= (ctx.xCostHoldLimit ?? 21)) return false;
        if (a.rawCost === 'X' || a.hasHaltBug) return false;
        const id = a.baseId || normCardId(a.def.id);
        const nid = normCardId(a.def.id);
        if (id === 'later' || nid === 'nt_offline' || id === 'dk_shutdown' || id === 'dk_nap' || id === 'ds_upper' || id === 'op_last') return false;
        const en = id === 'op_tempo' ? (ctx.b.flags?.hits || 0) : (a.stats.en || a.stats.e || 0);
        return en > a.costNum;
      },
      after: c => c.rawCost === 'X' && !c.off?.killsAll && !c.off?.clearsCurrentWave,
      requireAffordBoth: false,
    },
    // Attack amplifiers (`macro`, `op_twin`, `ds_r1`, `op_focus`, `deprecated`, `x_mock`, `d_btw`, `x_readme`, `lq_add`) & copies play BEFORE non-lethal `X`-cost
    {
      id: 'ch1:amp-before-xcost',
      priority: 76,
      inheritScore: true,
      before: (a, ctx) => {
        if (ctx.autoPlaysThisTurn >= (ctx.xCostHoldLimit ?? 21)) return false;
        if (a.rawCost === 'X' || a.hasHaltBug || a.score <= 0) return false;
        const id = a.baseId || normCardId(a.def.id);
        if (id === 'macro' || id === 'op_twin' || id === 'ds_r1' || id === 'op_focus') {
          return a.costNum === 0 || ctx.b.energy >= a.costNum + 2;
        }
        if (id === 'clone' || id === 'fork_fork') {
          return a.pickUid != null && (a.costNum === 0 || ctx.b.energy >= a.costNum + 1);
        }
        if (id === 'd_btw' || id === 'x_readme' || id === 'lq_add') {
          return a.costNum === 0 || ctx.b.energy >= a.costNum + 2;
        }
        return false;
      },
      after: c => c.rawCost === 'X' && c.def.type === 'attack' && !c.off?.killsAll && !c.off?.clearsCurrentWave,
      requireAffordBoth: true,
    },
    // Free draw (`zero_cost`, `baozi`, `dk_manual`, `ds_think`, `coffee`, etc.) & net-positive paid cycle draw (`x_dump` -> `x_token`/`coffee+`) play BEFORE non-lethal `X`-cost
    {
      id: 'ch1:draw-before-xcost',
      priority: 72,
      inheritScore: true,
      before: (a, ctx) => {
        if (ctx.autoPlaysThisTurn >= (ctx.xCostHoldLimit ?? 21)) return false;
        if (!ctx.hasDrawableCards || a.rawCost === 'X' || a.hasHaltBug || a.effectiveDraw <= 0) return false;
        if (a.def.id === 'd_npm' && ctx.b.hand.length >= 8) return false;
        const m = ctx.ch1Hard;
        const hasUnsafeLoopFoe =
          ctx.ch2?.hasRuleSkill ||
          ctx.ch2?.hasRuleMany ||
          ctx.ch3?.hasQuantHft ||
          ctx.alive.some(e => (e.id === 'react' && !e.st?.paused) || e.id === 'bsod');
        if (hasUnsafeLoopFoe && !ctx.b.has?.('gpl') && a.costNum > 0) return false;
        if (a.costNum === 0) return !hasUnsafeLoopFoe || a.effectiveDraw >= 2;
        if (a.costNum === 1 && (!ctx.hasPlayableBlock || ctx.b.energy >= 2) && !ctx.isLiveBattle) {
          if (ctx.ch2?.hasGradientFoe || ctx.ch3?.hasFeedFoe) return ctx.pileMaxEnergyGain >= 3;
          return ctx.pileMaxEnergyGain > a.costNum || (ctx.pileHasCloneOrAmp && ctx.b.energy >= 2);
        }
        return false;
      },
      after: c => c.rawCost === 'X' && !c.off?.killsAll && !c.off?.clearsCurrentWave,
      requireAffordBoth: false,
    },
    // Heavy 2+ cost nukes wait for affordable `vuln` maker when target isn't vuln yet
    {
      id: 'ch1:vuln-before-heavy-nuke',
      priority: 72,
      before: a => (a.stats.vuln || 0) > 0 || a.def.id === 'x_mock',
      after: c =>
        Boolean(
          c.costNum >= 2 &&
            c.def.type === 'attack' &&
            !c.off.killsThreat &&
            c.targetObj &&
            !(c.targetObj.st?.vuln > 0)
        ),
      when: (_ctx, a, c) => a.def.target === 'all' || a.targetObj === c.targetObj,
    },
    // Non-`limit` attacks before self-weakening `limit`-bugged card
    {
      id: 'ch1:atk-before-limit-bug',
      priority: 68,
      before: a => a.def.type === 'attack' && !a.bugs.includes('limit'),
      after: (c, ctx) => Boolean(c.bugs.includes('limit') && !ctx.b.player?.st?.weak && !ctx.b.has?.('headphone')),
    },
    // Thin hand before `customs`-bugged card
    {
      id: 'ch1:thin-before-customs',
      priority: 48,
      before: a => !a.bugs.includes('customs') && a.def.type !== 'junk',
      after: (c, ctx) => Boolean(c.bugs.includes('customs') && ctx.b.hand.length >= 4),
    },
    // Play other good cards before `d_rm` (random hand exhaust) or full-hand 0-cost `baozi`
    {
      id: 'ch1:other-before-d-rm',
      priority: 58,
      before: a => a.def.id !== 'd_rm' && a.def.type !== 'junk',
      after: (c, ctx) => c.def.id === 'd_rm' && ctx.playableNonJunkCount >= 3,
      requireAffordBoth: false,
    },
    {
      id: 'ch1:other-before-full-baozi',
      priority: 64,
      before: a => a.baseId !== 'baozi' && a.def.id !== 'dk_manual' && a.def.type !== 'junk',
      after: c => (c.baseId === 'baozi' || c.def.id === 'dk_manual') && c.freeHandSlots === 1,
      when: ctx => ctx.playableNonJunkCount >= 2,
      requireAffordBoth: false,
    },
  ],
};
