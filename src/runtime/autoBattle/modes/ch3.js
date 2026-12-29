// Chapter 3 plugin: Fake News / Debunk / Panic Sell, Leverage (`Tab` Lever), Liquidity, Stake, and Alameda K-Line Trading Boss.

import { isDebunkCardId, stripsBlock } from '../../cards/meta.js';

export function decideCh3LeverAction(H, S, helpers, b, alive, ctx, best) {
  const { CARDS } = S;
  if (!b.ch3 || ctx.isLiveBattle || typeof b.canLever !== 'function' || !b.canLever()) return null;
  const freeWhitepaper = Boolean(b.has?.('whitepaper') && !b.flags?.paper);
  const hasPerp = (b.player?.st?.perp || 0) > 0;
  const liquidBasePunish = Boolean(
    alive.some(e => e.id === 'liquid' && e.key === 'call') &&
      !b.flags?.levered &&
      !H.cfg.godMode &&
      ctx.curBlock + ctx.endTurnPassiveBlock < ctx.incomingDmg + 9
  );
  if (!best) {
    if (!hasPerp) return null;
    const safePerpPull = Boolean(
      H.cfg.godMode || ctx.incomingDmg === 0 || freeWhitepaper || (b.player?.st?.margin || 0) > 0
    );
    if (!safePerpPull || liquidBasePunish) return null;
    return { type: 'lever', reason: 'LEVER DRAW' };
  }
  if (best.reason === 'KILL ALL' || best.reason === 'CLEAR WAVE') return null;
  const bd = CARDS[best.card.id];
  if (!bd) return null;
  const bst = helpers.getCardStats(b, best.card, bd);
  const usesLever = Boolean((bd.type === 'attack' || bd.type === 'skill') && (bst.dmg != null || bst.block != null));
  const worthLever = Boolean(
    hasPerp ||
      (usesLever && (bd.whale || bd.id === 'lv_hedge' || bd.id === 'lv_long' || (bst.dmg || 0) >= 12 || (bst.block || 0) >= 10))
  );
  if (!worthLever) return null;
  const bestCost = Number(b.cost(best.card)) || 0;
  const canStopAfter = Boolean(bd.id !== 'lv_stop' && b.energy >= bestCost + (ctx.ch3?.lvStopCost ?? Infinity));

  let leverKillsAll = false;
  if (!ctx.hasMoreWaves && bd.type === 'attack' && bst.dmg && alive.length > 0 && !alive.some(e => e.def?.ultra || helpers.willEnemyRevive(b, e))) {
    const doubledSt = { ...bst, dmg: Math.round(bst.dmg * ((b.lever || 0) + 2) / ((b.lever || 0) + 1)) };
    if (bd.target === 'all') {
      leverKillsAll = alive.every(
        e => helpers.estimateCardDamage(b, best.card, bd, doubledSt, e, ctx.junkCount, b.cost(best.card), ctx.handJunkCount) >= e.hp + (e.block || 0) + (e.st?.shell || 0)
      );
    } else if (alive.length === 1 && best.targetIdx >= 0 && b.enemies[best.targetIdx] === alive[0]) {
      const e = alive[0];
      leverKillsAll =
        !helpers.canMissTarget(bd, e) &&
        helpers.estimateCardDamage(b, best.card, bd, doubledSt, e, ctx.junkCount, b.cost(best.card), ctx.handJunkCount) >= e.hp + (e.block || 0) + (e.st?.shell || 0);
    }
  }
  const leveredHedgeBlock = Math.round((bst.block || 8) * ((b.lever || 0) + 2) / ((b.lever || 0) + 1)) * 2;
  const hedgeFullBlocksLevered = Boolean(
    bd.id === 'lv_hedge' &&
      !b.flags?.levered &&
      ctx.curBlock + ctx.endTurnPassiveBlock + leveredHedgeBlock >= ctx.incomingDmg * 2
  );
  const safeLever = Boolean(
    H.cfg.godMode ||
      ctx.incomingDmg === 0 ||
      freeWhitepaper ||
      bd.whale ||
      canStopAfter ||
      leverKillsAll ||
      hedgeFullBlocksLevered ||
      (b.player?.st?.margin || 0) > 0
  );
  if (!safeLever || (liquidBasePunish && !leverKillsAll)) return null;
  return {
    type: 'lever',
    reason: leverKillsAll ? 'LEVER LETHAL' : (freeWhitepaper || bd.whale ? 'FREE LEVER' : '2X LEVER'),
  };
}

function scoreAlamedaTradeCard(H, b, alive, ctx, c) {
  const { card, def, stats } = c;
  const live = b.live;
  const her = live.her;
  const fx = live.fx || {};
  const allBets = Array.isArray(live.bets) ? live.bets : [];
  const bets = b.far ? allBets.filter(bt => bt.s == null || bt.s === b.meSeat) : allBets;
  const isAhead = bt => (typeof live.ahead === 'function' ? live.ahead(bt) : (live.p - bt.entry) * bt.side > 0);
  const hasWinningBet = bets.some(isAhead);
  const hasActiveBet = bets.length > 0;
  const hpLow = ctx.playerHp < ctx.playerMaxHp * 0.7;

  if (def.id === 'tr_take') return hasWinningBet ? 1200 : -10;
  if (def.id === 'tr_stop') return hasActiveBet && !(fx.stop > 0) ? 650 : -10;
  if (def.id === 'tr_iceberg') return !(fx.ice > 0) ? (live.mode?.key === 'hunt' ? 1150 : 750) : -10;
  if (def.id === 'tr_lazy') return !(fx.lazy > 0) && (hpLow || alive.length > 0 || live.mode?.key === 'hunt') ? 700 : -10;
  if (def.id === 'tr_squeeze') return her ? 1100 : -10;
  if (def.id === 'tr_spoof') return her && !(fx.spoof > 0) ? 950 : -10;
  if (def.id === 'tr_pump' || def.id === 'tr_dump') {
    const pushDir = def.id === 'tr_pump' ? 1 : -1;
    const liquidatesHer = Boolean(her && pushDir === -her.side);
    const awayHeal = b.rule?.away || 0;
    const healsHer = Boolean(awayHeal > 0 && her && pushDir === her.side);
    const helpsBet = bets.some(bt => bt.side === pushDir);
    if (liquidatesHer) return 880;
    if (helpsBet) {
      if (healsHer) {
        // V16 Pure Mode (`rule.away: 200`): pushing away from Alameda's liquidation line heals her!
        // Only take this trade if aligned bet cash swing clearly outweighs her heal.
        const backMul = 1 + (b.rule?.back || 0);
        const alignedSwing = bets
          .filter(bt => bt.side === pushDir)
          .reduce((s, bt) => s + (bt.cash || 0) * backMul, 0);
        return alignedSwing > awayHeal * 1.15 ? 420 : -10;
      }
      return 700;
    }
    return -10;
  }
  if (def.id === 'tr_up' || def.id === 'tr_down') {
    const betDir = def.id === 'tr_up' ? 1 : -1;
    let forecastDir = 0;
    if (fx.news > 0 && live.p != null) {
      let pts = null;
      if (typeof live.forecast === 'function') {
        try { pts = live.forecast(5); } catch {}
      } else if (Array.isArray(live.fore) && live.fore.length) {
        pts = live.fore;
      }
      if (Array.isArray(pts) && pts.length) {
        const lastPt = pts[pts.length - 1];
        const endP = typeof lastPt === 'number' ? lastPt : (lastPt?.p ?? lastPt?.[1]);
        if (typeof endP === 'number' && Math.abs(endP - live.p) > 0.2) {
          forecastDir = endP > live.p ? 1 : -1;
        }
      }
    }
    const trendDir = live.mode?.key === 'trend' ? live.mode.dir : (live.mode?.key === 'ramp' ? 1 : 0);
    const refAnchor =
      live.anchor ??
      (Array.isArray(live.candles) && live.candles.length
        ? live.candles.reduce((s, cd) => s + (cd.c ?? live.p), 0) / live.candles.length
        : null);
    const meanRevDir = refAnchor && live.p ? (live.p < refAnchor ? 1 : -1) : 0;
    const snapDir = live.mode?.key === 'snap' ? meanRevDir : 0;
    const hasSqueeze = b.hand.some(h => h.id === 'tr_squeeze' || (her && ((her.side === 1 && h.id === 'tr_dump') || (her.side === -1 && h.id === 'tr_pump'))));
    const goodDir = forecastDir
      ? betDir === forecastDir
      : Boolean(
          (trendDir && betDir === trendDir) ||
            (snapDir && betDir === snapDir) ||
            (her && hasSqueeze && betDir === -her.side) ||
            (!trendDir && !snapDir && betDir === meanRevDir)
        );
    const healsHerOnLoss = Boolean((b.rule?.back || 0) > 0 && !(fx.stop > 0));
    const riskyLethal = !goodDir && !H.cfg.godMode && !(fx.stop > 0) && !(fx.lazy > 0) && ctx.playerHp <= (stats.hurt || 10) + 4;
    return goodDir ? (forecastDir ? 680 : 540) : (riskyLethal || healsHerOnLoss ? -10 : 120);
  }
  if (def.id === 'tr_flash') {
    const hasEnergyTarget = b.hand.some(
      h => h !== card && !h.neg && (Number(b.cost(h)) || 0) >= 1 && h.id !== 'tr_take' && h.id !== 'tr_pure' && h.id !== 'tr_halt'
    );
    const heavyDebt = Boolean(live.debt && (live.debt.n || 0) >= 2);
    return b.energy <= 2 && !heavyDebt && hasEnergyTarget ? 800 : -10;
  }
  if (def.id === 'tr_halt') {
    return !(fx.halt > 0) && !(fx.squeeze > 0) && !hasWinningBet && (live.mode?.key === 'hunt' || hpLow || alive.length >= 2) ? 620 : -10;
  }
  if (def.id === 'tr_npe') return !(fx.npe > 0) ? 660 : -10;
  if (def.id === 'tr_news') return !(fx.news > 0) ? 460 : -10;
  if (def.id === 'tr_pure') {
    const trail = Array.isArray(live.trail) ? live.trail : [];
    if (trail.length > 0 && live.p != null) {
      const backSteps = Math.round((stats.s || 5) / 0.05);
      const prevP = trail[Math.max(0, trail.length - backSteps)];
      const prevLiquidatesHer = Boolean(her && prevP != null && (prevP - her.liq) * her.side <= 0);
      const curWins = bets.filter(isAhead).length;
      const prevWins = prevP != null ? bets.filter(bt => (prevP - bt.entry) * bt.side > 0).length : 0;
      const curDist = her ? (live.p - her.liq) * her.side : 999;
      const prevDist = her && prevP != null ? (prevP - her.liq) * her.side : 999;
      return prevLiquidatesHer
        ? 1250
        : prevWins > curWins
          ? 760
          : (her && prevDist < curDist - 1.5 && prevWins >= curWins ? 560 : -10);
    }
    const losingBet = bets.some(bt => !isAhead(bt));
    return losingBet ? 640 : -10;
  }
  if (def.id === 'tr_gc') {
    if (alive.length <= 0) return -10;
    if (b.rule?.pure) {
      return ctx.needBlock > 0 || ctx.allLiveIncomingDmg >= 12
        ? 480 + alive.length * 110
        : 220 + alive.length * 60;
    }
    return 540 + alive.length * 180;
  }
  return 0;
}

export const ch3Mode = {
  id: 'ch3',

  isActive(b, core, S) {
    const { CARDS } = S;
    if (b.ch3 || b.live || b.flags?.front || b.flags?.levered || b.lever > 0 || b.levers > 0 || b.player?.st?.liq || b.player?.st?.flash || b.player?.st?.archive || b.player?.st?.joint || b.player?.st?.node || b.player?.st?.sig || b.player?.st?.margin || b.player?.st?.perp || b.player?.st?.diamond) {
      return true;
    }
    if (core.alive.some(e => ['shitcoin', 'dao', 'feed', 'bear', 'sandwich', 'quant', 'tinfoil', 'melon', 'clawd', 'expert', 'hotlist', 'tsla', 'phish', 'uturn', 'liquid', 'stable', 'paperhand', 'auntie', 'chief', 'deepfake'].includes(e.id))) {
      return true;
    }
    return b.hand.some(c => {
      const d = CARDS?.[c.id];
      return d && (d.fake || d.trade || d.ch === 3 || d.school === 'check' || d.school === 'lever' || d.school === 'stake' || d.school === 'pool' || d.id === 'bankrupt' || d.id === 'ap_drop');
    });
  },

  analyze({ H, S, helpers, b, alive }, core) {
    const { CARDS } = S;
    const { getEnemyThreat } = helpers;

    const fakeCardsInHand = b.hand.filter(c => CARDS[c.id]?.fake);
    const fakeInHand = fakeCardsInHand.length;
    const ledgerGuardsOne = Boolean(b.has?.('ledger') && !b.flags?.guarded);
    const panicSellProtected = Boolean(b.flags?.seen || (ledgerGuardsOne && fakeInHand <= 1));
    const unplayableFakeInHand = fakeCardsInHand.filter(c => CARDS[c.id]?.kw?.includes('unplayable')).length;
    const fakeInAllPiles = b.far
      ? Math.max(fakeInHand, b.fakeCount || 0)
      : fakeInHand +
        (b.draw_ || []).filter(c => CARDS[c.id]?.fake).length +
        (b.discard || []).filter(c => CARDS[c.id]?.fake).length;
    const hasPlayableDebunk = b.hand.some(c => !c.neg && b.canPlay(c) && isDebunkCardId(c.id));
    const hasShitcoinRug = alive.some(e => e.id === 'shitcoin' && e.key === 'rug');
    const shitcoinRugOnlyAttacker = hasShitcoinRug && alive.every(e => e.id === 'shitcoin' || getEnemyThreat(b, e) <= 0);
    const daoQuorumFoe = alive.find(e => e.id === 'dao' && (e.st?.quorum || 0) > 0 && getEnemyThreat(b, e) > 0) || null;
    const feedFoe = alive.find(e => e.id === 'feed') || null;
    const hasFeedFoe = Boolean(feedFoe);
    const feedLastType = feedFoe?.like ? (Object.values(feedFoe.like)[0] || '') : '';
    const hasBearFoe = alive.some(e => e.id === 'bear');
    const sandwichFirstAtk = alive.some(e => e.id === 'sandwich' && (!e.fed || !Object.values(e.fed).some(Boolean)));
    const hasQuantHft = alive.some(e => e.id === 'quant' && e.key === 'hft');
    const hasTinfoilFoe = alive.some(e => e.id === 'tinfoil');
    const hasMelonFoe = alive.some(e => e.id === 'melon');
    const hasCh3Front = Boolean(b.flags?.front);
    const hasClawdPages = alive.some(e => e.id === 'clawd' && (e.st?.pages || 0) > 0);
    const hasExpertAnon = alive.some(e => e.id === 'expert' && (e.st?.anon || 0) > 0);
    const hasHotlistUrgent = alive.some(e => e.id === 'hotlist' && (e.st?.rank || 5) <= 2);
    const activeSeatCount = Array.isArray(b.seats) ? Math.max(1, b.seats.filter(s => s && !s.out && !s.down).length) : 1;
    const hotlistThreshold =
      typeof b.heads === 'function' ? b.heads(30, 0.9) : Math.round(30 * (1 + 0.9 * (activeSeatCount - 1)));
    const totalEnemyPride = alive.reduce((sum, e) => sum + Math.max(0, e.st?.pride || 0), 0);
    const flashLoanDebt = H.cfg.godMode ? 0 : (b.player?.st?.flash || 0);
    const ch3LeverActive = (b.lever || 0) > 0;
    const hasLvStopCard = b.hand.find(c => c.id === 'lv_stop' && !c.neg && b.canPlay(c)) || null;
    const lvStopCost = hasLvStopCard ? (Number(b.cost(hasLvStopCard)) || 0) : Infinity;
    const ch3DebunkUrgent = Boolean(hasCh3Front || hasClawdPages || hasExpertAnon || hasHotlistUrgent);
    const hasPlayableFakeConsumer = Boolean(
      hasPlayableDebunk ||
        b.hand.some(c => {
          if (c.neg || !b.canPlay(c)) return false;
          const bid = CARDS[c.id]?.pic || c.id;
          return bid === 'lq_swap' || bid === 'lq_burn' || bid === 'fc_seen';
        })
    );

    return {
      fakeInHand,
      unplayableFakeInHand,
      fakeInAllPiles,
      hasPlayableDebunk,
      panicSellProtected,
      hasShitcoinRug,
      shitcoinRugOnlyAttacker,
      daoQuorumFoe,
      hasFeedFoe,
      feedLastType,
      hasBearFoe,
      sandwichFirstAtk,
      hasQuantHft,
      hasTinfoilFoe,
      hasMelonFoe,
      hasCh3Front,
      hasClawdPages,
      hasExpertAnon,
      hasHotlistUrgent,
      hotlistThreshold,
      totalEnemyPride,
      flashLoanDebt,
      ch3LeverActive,
      lvStopCost,
      ch3DebunkUrgent,
      hasPlayableFakeConsumer,
    };
  },

  gate({ H, b, alive }, ctx, c) {
    const ch3 = ctx.ch3;
    const { card, def, baseId } = c;
    if (def.trade && !b.live) return 'ch3:trade-no-live';
    if (def.id === 'bankrupt' && ctx.playerHp >= ctx.playerMaxHp * 0.9 && !H.cfg.infEnergy) return 'ch3:bankrupt-high-hp';
    if (def.id === 'st_hodl' && ctx.needBlock === 0 && !ch3.daoQuorumFoe && !ctx.isLiveBattle) return 'ch3:hodl-grow';
    if (def.id === 'st_diamond' && b.player?.st?.diamond) return 'ch3:diamond-dup';
    if (def.id === 'lq_51' && ch3.totalEnemyPride <= 0) return 'ch3:lq51-no-pride';
    if (def.id === 'fc_retract' && ch3.fakeInAllPiles <= 0) return 'ch3:retract-no-fake';
    if (def.id === 'fc_unplug' && ctx.incomingDmg <= 0 && !alive.some(e => e.id === 'auntie' || e.id === 'paperhand' || e.id === 'marketing' || e.id === 'chief')) {
      return 'ch3:unplug-idle';
    }
    if (def.id === 'fc_mute' && ctx.incomingDmg <= 0) return 'ch3:mute-no-atk';
    if (def.id === 'st_airdrop' && Math.max(0, 10 - (b.hand.length - 1)) < 1) return 'ch3:airdrop-full';
    if (def.id === 'lq_flash' && !H.cfg.godMode && (H.cfg.infEnergy || !ctx.needsMoreEnergy)) return 'ch3:flash-no-need';
    if (baseId === 'fc_bait' && !H.cfg.godMode) {
      const canHandleFake = Boolean(ch3.hasPlayableFakeConsumer || (b.has?.('adblock') && !b.flags?.blocked) || H.cfg.noJunk || ch3.panicSellProtected);
      if (!canHandleFake && (b.energy <= 0 || ch3.hasMelonFoe || b.flags?.front === 'panic')) return 'ch3:bait-risk';
    }
    if (def.fake) {
      const evictingThisFake = Boolean(ctx.isLiveBattle && ctx.realtime?.realtimeEvictCard === card);
      if (H.cfg.godMode || (!evictingThisFake && (ch3.panicSellProtected || ch3.hasPlayableFakeConsumer))) return 'ch3:fake-protected';
    }
    if (def.id === 'ap_drop') {
      const phishSweeping = alive.some(e => e.id === 'phish' && e.key === 'sweep');
      if (phishSweeping && !H.cfg.godMode && ctx.playerHp + ctx.curBlock <= ctx.incomingDmg + 12) return 'ch3:ap-drop-phish';
    }
    if (
      def.type === 'attack' &&
      def.id !== 'st_halving' &&
      !(ctx.needBlock > 0 && ((c.stats.block || 0) > 0 || (c.stats.tb || 0) > 0)) &&
      alive.length > 0 &&
      alive.every(e => e.id === 'uturn' && (e.st?.flip || 0) > 0)
    ) {
      return 'ch3:uturn-flipped';
    }
    if (def.id === 'st_halving') {
      const validTargets = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
      if (!validTargets.length || Math.max(...validTargets.map(e => e.hp || 0)) < 12) return 'ch3:halving-low-hp';
    }
    return null;
  },

  scoreSpecial({ H, b, alive }, ctx, c) {
    const ch3 = ctx.ch3;
    const { card, def, stats } = c;
    if (def.fake) {
      const hurt = Math.ceil((stats.hurt || 4) * (b.flags?.front === 'panic' ? 2 : 1) * (b.has?.('foil') ? 0.5 : 1));
      const evictBonus = ctx.isLiveBattle && ctx.realtime?.realtimeEvictCard === card ? 160 : 0;
      c.score = 320 + hurt * 15 + (stats.gold || 0) * 6 + (def.id === 'fn_viral' ? 80 : 0) + (ch3.hasMelonFoe ? 90 : 0) + evictBonus;
      return true;
    }
    if (def.trade && b.live) {
      c.score = scoreAlamedaTradeCard(H, b, alive, ctx, c);
      return true;
    }
    return false;
  },

  score({ H, S, helpers, b, alive }, ctx, c) {
    const { CARDS } = S;
    const { getEnemyThreat } = helpers;
    const ch3 = ctx.ch3;
    const { def, baseId, stats, targetObj, pickUid, freeHandSlots, hasFollowUpAttack, off, surv } = c;

    if (def.id === 'fc_report' && !off.triggersUnrisenZombieRevive && !(targetObj?.st?.vuln >= 2)) {
      c.score += hasFollowUpAttack || ctx.dark?.hasPlayableHighbeam ? 240 : 45;
    }

    const isDebunk = isDebunkCardId(def.id);
    const debunkUnlocksDmg = Boolean(b.flags?.front === 'claw' || ch3.hasExpertAnon);
    if (isDebunk) {
      const targetsCount = def.id === 'fc_retract' ? ch3.fakeInAllPiles : ch3.fakeInHand;
      if (targetsCount > 0) {
        const debunkScale = def.id === 'fc_chain' || def.id === 'fc_retract' ? Math.min(4, targetsCount) : 1;
        const tinfoilPen = ch3.hasTinfoilFoe && !ch3.ch3DebunkUrgent && ch3.panicSellProtected ? 120 : 0;
        c.score += Math.max(80, 290 + debunkScale * 130 + (ch3.ch3DebunkUrgent ? 260 : 0) + ((b.player?.st?.joint || 0) + (b.player?.st?.archive || 0)) * 20 - tinfoilPen);
      } else if (def.id === 'fc_paper') {
        c.score += 45;
      }
    }
    if (def.id === 'fc_image' && ch3.fakeInHand > 0 && !debunkUnlocksDmg) {
      c.score += ch3.hasPlayableDebunk && ch3.fakeInHand === 1 ? 260 : 90;
    }
    if (def.id === 'fc_seen' && ch3.fakeInHand > 0 && !ch3.panicSellProtected) {
      c.score += 420 + ch3.unplayableFakeInHand * 160 + (b.flags?.front === 'panic' ? 200 : 0) + (ch3.hasMelonFoe ? 120 : 0);
    }
    if (baseId === 'fc_bait') {
      const canHandleFake = Boolean(ch3.hasPlayableFakeConsumer || (b.has?.('adblock') && !b.flags?.blocked) || H.cfg.noJunk || ch3.panicSellProtected);
      if (!canHandleFake && b.energy <= 0 && !H.cfg.godMode) c.score -= 480;
    }
    if (def.id === 'fc_unplug') {
      const maxTh = Math.max(0, ...alive.map(e => getEnemyThreat(b, e)));
      c.score += 240 + maxTh * 10 + (ch3.hasShitcoinRug ? 260 : 0) + (ch3.hasHotlistUrgent ? 240 : 0);
    }
    if (def.id === 'fc_audit') {
      c.score += (targetObj?.block || 0) * 5 + (targetObj?.st?.pride || 0) * 45;
    }
    if (def.id === 'fc_mute' && ctx.incomingDmg > 0) {
      c.score += 120 + alive.filter(e => getEnemyThreat(b, e) > 0).length * 45;
    }
    if (def.id === 'lv_stop' && (b.player?.st?.margin || 0) > 0 && ctx.incomingDmg > 0 && !H.cfg.godMode) {
      c.score += 420 + ctx.incomingDmg * 6;
    }
    if (def.whale && ch3.ch3LeverActive && (b.player?.st?.margin || 0) > 0) c.score += 320;
    if (def.id === 'lv_hedge' && b.flags?.levered && ctx.needBlock > 0) c.score += (stats.block || 8) * 5;
    if (def.id === 'lv_long' && b.flags?.levered) c.score += 45;
    if (
      def.id === 'lv_100x' || def.id === 'lv_perp' || def.id === 'lq_farm' ||
      def.id === 'st_genesis' || def.id === 'st_diamond' || def.id === 'fc_note' ||
      def.id === 'fc_archive' || def.id === 'fc_debunk' || baseId === 'st_multisig' ||
      def.id === 'st_mine' || baseId === 'st_node'
    ) {
      c.score += ctx.totalEnemyHp > 20 || ctx.hasMoreWaves ? 210 : 70;
      if ((def.id === 'fc_archive' || def.id === 'fc_debunk') && ch3.hasPlayableDebunk && (ch3.fakeInHand > 0 || ch3.fakeInAllPiles > 0)) {
        c.score += 380;
      }
      if (baseId === 'st_multisig' && (b.playedThisTurn || 0) < 2 && ctx.needBlock > 0 && ctx.playableNonJunkCount >= 3 - (b.playedThisTurn || 0)) {
        c.score += 240;
      }
    }
    if (def.id === 'lq_add') c.score += (stats.liq || 2) * 55 + (ctx.hasPlayableAttack || ctx.needBlock > 0 ? 180 : 40);
    if (def.id === 'lq_51' && ch3.totalEnemyPride > 0) {
      c.score += 180 + Math.min(5, ch3.totalEnemyPride) * 65 + (ctx.incomingDmg > 0 ? ch3.totalEnemyPride * 25 : 0);
    }
    if (def.id === 'lq_drain' && (targetObj?.st?.pride || 0) > 0) c.score += 95;
    if (baseId === 'lq_swap' || baseId === 'lq_burn') {
      const picked = pickUid != null ? b.hand.find(x => x.uid === pickUid) : null;
      const dumpsFake = Boolean(picked && CARDS[picked.id]?.fake);
      c.score += dumpsFake ? 420 : (baseId === 'lq_burn' ? 190 : 120);
    }
    if (def.id === 'lq_flash') c.score += ctx.needsMoreEnergy ? 540 : 15;
    if (def.id === 'st_airdrop') c.score += freeHandSlots >= (stats.cards || 2) ? 520 : 210;
    if (def.id === 'st_halving' && targetObj && targetObj.hp >= 24) {
      c.score += Math.min(stats.max || 50, Math.floor(targetObj.hp / 2)) * 5;
    }
    if (def.id === 'st_stake' && ctx.needBlock === 0) c.score += 65;
    if (def.id === 'st_cold' && pickUid != null) {
      const picked = b.hand.find(x => x.uid === pickUid);
      const pDef = picked ? CARDS[picked.id] : null;
      const pCost = picked ? Number(b.cost(picked)) || 0 : 0;
      const coldWorks = Boolean(
        picked &&
          pDef &&
          !picked.cold &&
          !pDef.kw?.includes('stay') &&
          !pDef.kw?.includes('borrow') &&
          !b.player?.st?.diamond
      );
      if (coldWorks && pCost >= 2) c.score += 75 + Math.min(3, pCost) * 25;
    }
    if (def.id === 'bankrupt' && ctx.playerHp < ctx.playerMaxHp) {
      const missing = ctx.playerMaxHp - ctx.playerHp;
      c.score += (ctx.playerHp <= ctx.playerMaxHp * 0.55 || ctx.playerHp <= ctx.needBlock + 8 ? 560 : 140) + missing * 5;
    }
    if (def.id === 'ap_drop') c.score += 340;

    // Ch3 enemy tactical modifiers
    if (ch3.daoQuorumFoe && def.type !== 'attack' && !off.killsAll) {
      c.score += ch3.daoQuorumFoe.st.quorum === 1 ? 380 : 180;
    }
    if (ch3.shitcoinRugOnlyAttacker && surv.cardBlockNow > 0 && off.totalDmg === 0 && !off.killsAll && def.id !== 'fc_unplug' && def.id !== 'fc_mute' && !(b.player?.st?.zero > 0)) {
      c.score -= 180;
    }
    if (ch3.feedLastType && def.type === ch3.feedLastType && !off.killsAll && !c.isCloneLoopPlay) c.score -= 35;
    const targetHpDmg = targetObj ? Math.max(0, off.primaryDmg - (stripsBlock(def.id) ? 0 : (targetObj.block || 0))) : 0;
    if (targetObj?.id === 'tsla' && (targetObj.st?.brakes || 0) > 0 && targetHpDmg >= targetObj.st.brakes && !off.killsAll) c.score += 260;
    if (targetObj?.id === 'hotlist' && (targetObj.st?.rank || 5) <= 2 && targetHpDmg >= Math.max(1, (ch3.hotlistThreshold || 30) - (targetObj.hurt || 0)) && !off.killsAll) c.score += 240;
    if (surv.effectiveSelfHpCost > 0 && !H.cfg.godMode && ch3.hasBearFoe && !off.killsAll) c.score -= 140;
    if (b.live && off.killsAny && !off.killsAll) c.score += 220;
  },

  postScore({ H, b }, ctx, c) {
    if (c.specialHandled) return;
    const ch3 = ctx.ch3;
    const { card, def, stats, costNum, off, surv } = c;
    if (
      card.cold &&
      !ctx.isLiveBattle &&
      !off.killsAll &&
      !off.clearsCurrentWave &&
      !off.killsThreat &&
      !off.interruptsLunge &&
      !off.interruptsMysql &&
      !off.flinchesSniper &&
      !off.cracksIndieShell &&
      !(ctx.needBlock > 0 && surv.cardBlockNow > 0) &&
      c.score > 0 &&
      c.score < 260
    ) {
      c.abort = 'ch3:preserve-cold';
      return;
    }
    if (ch3.flashLoanDebt > 0 && !off.killsAll && costNum > 0 && b.energy - costNum < ch3.flashLoanDebt && c.score < 240 && !H.cfg.godMode) {
      c.score -= 220;
    }
    if (ch3.ch3LeverActive && !off.killsAll && (def.type === 'attack' || def.type === 'skill') && (stats.dmg || stats.block)) {
      const impact = Math.max(off.totalDmg, surv.cardBlockNow);
      if (impact >= 20) c.score += 220;
      else if (impact <= 10 && ctx.ch1Hard?.hasBigAttackInHand && c.score > 0) c.score = Math.max(1, c.score - 180);
    }
  },

  orderRules: [
    // Play `lv_100x` (+1 lever immediately) BEFORE heavy lever payoffs when `levers === 0` and both affordable
    {
      id: 'ch3:lv-100x-before-lever-payoff',
      priority: 85,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'lv_100x' && (ctx.b.levers || 0) === 0 && (ctx.b.lever || 0) === 0,
      after: c =>
        Boolean(
          c.def.id !== 'lv_100x' &&
            (c.def.whale ||
              c.def.id === 'lv_hedge' ||
              c.def.id === 'lv_long' ||
              (c.def.type === 'attack' && (c.stats.dmg || 0) >= 14))
        ),
    },
    // Active lever: let heavy attack consume 2x lever BEFORE `lv_stop` when safe & both affordable
    {
      id: 'ch3:heavy-atk-before-lv-stop',
      priority: 82,
      inheritScore: true,
      before: a => a.def.type === 'attack' && a.def.id !== 'lv_stop' && (a.stats.dmg || 0) >= 16,
      after: (c, ctx) =>
        Boolean(c.def.id === 'lv_stop' && ctx.ch3?.ch3LeverActive && ctx.needBlock <= (c.stats.block || 9) * 1.4),
    },
    // Play `fc_archive` / `fc_debunk` BEFORE debunking fake news
    {
      id: 'ch3:archive-debunk-power-before-debunk',
      priority: 88,
      inheritScore: true,
      before: a => a.def.id === 'fc_archive' || a.def.id === 'fc_debunk',
      after: c => isDebunkCardId(c.def.id) && c.off.debunkCountNow > 0,
    },
    // Play `st_multisig` BEFORE card #3 when needing block
    {
      id: 'ch3:multisig-before-card3',
      priority: 80,
      inheritScore: true,
      before: a => a.baseId === 'st_multisig',
      after: (c, ctx) => c.baseId !== 'st_multisig' && (ctx.b.playedThisTurn || 0) === 1 && ctx.needBlock > 0,
    },
    // Play `fc_image` (2x hits while fake in hand) BEFORE debunking the VERY LAST fake (unless `claw` or `anon`!)
    {
      id: 'ch3:fc-image-before-last-debunk',
      priority: 84,
      before: a => a.def.id === 'fc_image',
      after: (c, ctx) =>
        Boolean(
          isDebunkCardId(c.def.id) &&
            c.def.id !== 'fc_retract' &&
            ctx.ch3?.fakeInHand === 1 &&
            !(ctx.b.flags?.front === 'claw' || ctx.ch3?.hasExpertAnon)
        ),
    },
    // Debunk BEFORE attacks under `claw`/`anon`, blocks under `shield`, or `facts`-scaling payoffs (`fc_live`/`fc_proof`/`fc_time`)
    {
      id: 'ch3:debunk-before-claw-shield-payoff',
      priority: 80,
      inheritScore: true,
      before: a => isDebunkCardId(a.def.id),
      after: (c, ctx) => {
        if (!ctx.ch3?.fakeInHand || isDebunkCardId(c.def.id) || c.def.id === 'fc_archive' || c.def.id === 'fc_debunk') return false;
        const unlocksDmg = Boolean(ctx.b.flags?.front === 'claw' || ctx.ch3?.hasExpertAnon);
        if (unlocksDmg && c.def.type === 'attack') return true;
        if (ctx.b.flags?.front === 'shield' && c.blockGain > 0 && c.off.totalDmg === 0) return true;
        return c.def.id === 'fc_live' || c.def.id === 'fc_proof' || c.def.id === 'fc_time';
      },
    },
    // Liquidity makers BEFORE `lq_arb` when `liq <= 0` so `lq_arb` draws 1 card
    {
      id: 'ch3:liq-maker-before-arb',
      priority: 76,
      inheritScore: true,
      before: (a, ctx) =>
        a.def.id === 'lq_add' ||
        a.def.id === 'lq_drain' ||
        a.baseId === 'lq_burn' ||
        (a.def.id === 'lq_51' && (ctx.ch3?.totalEnemyPride || 0) > 0),
      after: (c, ctx) => c.baseId === 'lq_arb' && (ctx.b.player?.st?.liq || 0) <= 0,
    },
  ],
};
