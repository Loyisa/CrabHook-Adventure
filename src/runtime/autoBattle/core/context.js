// Core turn-level context snapshot + lazy activation of chapter/mode plugins.

import { getActiveModes } from '../modes/index.js';

export function analyzeTurnContext(H, S, helpers, b, alive, autoPlaysThisTurn) {
  const { CARDS, STATE } = S;
  const { getCardStats, getEnemyThreat, getSeatIncomingDmg, countAllJunk, countHandShipJunk } = helpers;

  const isLiveBattle = Boolean(b.live || b.rule?.live || b.rule?.dash);
  const REALTIME_IMMINENT_CD = 3.5;
  const isImminentFoe = e => !isLiveBattle || !Number.isFinite(e?.cd) || e.cd <= REALTIME_IMMINENT_CD;
  const imminentAttackers = alive
    .filter(e => getEnemyThreat(b, e) > 0 && isImminentFoe(e))
    .sort((a, c) => (Number.isFinite(a.cd) ? a.cd : 0) - (Number.isFinite(c.cd) ? c.cd : 0));
  let incomingDmg = 0;
  let catcherLeft = b.player?.st?.catcher || 0;
  let minIncomingCd = Infinity;
  for (const e of imminentAttackers) {
    const th = getEnemyThreat(b, e);
    if (catcherLeft > 0) {
      catcherLeft--;
      continue;
    }
    incomingDmg += th;
    if (Number.isFinite(e.cd) && e.cd < minIncomingCd) minIncomingCd = e.cd;
  }
  const allLiveIncomingDmg = isLiveBattle
    ? alive.reduce((sum, e) => sum + getEnemyThreat(b, e), 0)
    : incomingDmg;

  const playerHp = b.player?.hp || 0;
  const playerMaxHp = b.player?.maxHp || 75;
  const playerGold = STATE?.run?.gold ?? b.run?.gold ?? 0;
  const curBlock = b.player?.block || 0;
  // CEO `acquire` steals `floor(totalBlock / 2)` before attacking -> need `2 * incoming - 1` total block so `ceil(B/2) >= incoming`!
  const ceoAcquiring = alive.some(e => e.id === 'ceo' && e.key === 'acquire' && !e.st?.inject && isImminentFoe(e));
  const passiveNodeBlock = isLiveBattle ? 0 : (b.player?.st?.node || 0);
  const firewallBlock = !isLiveBattle && b.has?.('firewall') && curBlock === 0 && incomingDmg > 0 ? 6 : 0;
  const endTurnPassiveBlock = passiveNodeBlock + firewallBlock;
  const totalStartBlock = curBlock + endTurnPassiveBlock;
  const effStartBlock = ceoAcquiring ? totalStartBlock - Math.floor(totalStartBlock / 2) : totalStartBlock;
  const firewallCovers = !isLiveBattle && !!(firewallBlock > 0 && incomingDmg <= effStartBlock);
  const neededTotalBlock = ceoAcquiring && incomingDmg > 0 ? Math.max(0, incomingDmg * 2 - 1) : incomingDmg;
  const rawNeedBlock = H.cfg.godMode ? 0 : Math.max(0, neededTotalBlock - totalStartBlock);
  const hasThornsFoeEarly = alive.some(e => (e.st?.thorns || 0) > 0);

  let mateCoverSurplus = 0;
  if ((b.far || Array.isArray(b.seats)) && Array.isArray(b.seats) && rawNeedBlock > 0 && !b.player?.st?.cover && !b.player?.st?.coverall) {
    const meIdx = b.meSeat ?? 0;
    let totalCoverSpare = 0;
    let otherNonCoverUnblocked = 0;
    for (let i = 0; i < b.seats.length; i++) {
      if (i === meIdx) continue;
      const s = b.seats[i];
      if (!s || s.out || s.down) continue;
      const sInc = getSeatIncomingDmg(b, s, alive, incomingDmg);
      if (s.st?.cover || s.st?.coverall) {
        if (s.ended || !hasThornsFoeEarly) {
          totalCoverSpare += Math.max(0, (s.block || 0) - sInc - (hasThornsFoeEarly ? 6 : 0));
        }
      } else {
        otherNonCoverUnblocked += Math.max(0, sInc - (s.block || 0));
      }
    }
    mateCoverSurplus = Math.max(0, totalCoverSpare - otherNonCoverUnblocked);
  }
  const needBlock = Math.max(0, rawNeedBlock - mateCoverSurplus);

  const totalEnemyHp = alive.reduce((s, e) => s + e.hp + (e.block || 0), 0);
  const junkCount = countAllJunk(b);
  const handJunkCount = countHandShipJunk(b);
  const hasShipInHand = b.hand.some(c => c.id === 'x_ship' && b.canPlay(c));
  const conflictCount = b.hand.filter(c => c.id === 'conflict').length;
  const leakInHand = b.has?.('bucket') ? 0 : b.hand.filter(c => c.id === 'leakmem').length;
  const debtInHand = b.hand.filter(c => c.id === 'debt').length;
  const urgeInHand = b.hand.filter(c => c.urge != null).length;
  const ndaInHand = b.hand.filter(c => c.id === 'op_nda').length;
  const dirtyAdInHand = b.hand.filter(c => c.id === 'dirty_ad').length;
  const maxHandSize = b.player?.st?.cage ? 6 : 10;
  const sunburnDmg = (b.player?.st?.sunburn || 0) > 0 ? 4 : 0;
  const unpaidFlashDmg = Math.max(0, (b.player?.st?.flash || 0) - b.energy) * 8;
  const fakeCardsInHand = b.hand.filter(c => CARDS[c.id]?.fake);
  const fakeInHand = fakeCardsInHand.length;
  const ledgerGuardsOne = Boolean(b.has?.('ledger') && !b.flags?.guarded);
  const foilMul = b.has?.('foil') ? 0.5 : 1;
  const panicMul = b.flags?.front === 'panic' ? 2 : 1;
  const realtimeHandLimit = isLiveBattle ? (b.rule?.run?.hand || 5) : 10;
  const nonTradeHand = isLiveBattle ? b.hand.filter(c => !CARDS[c.id]?.trade) : b.hand;
  const realtimeEvictCard = isLiveBattle && nonTradeHand.length >= realtimeHandLimit ? nonTradeHand[0] : null;
  const realtimeEvictFakeDmg =
    !H.cfg.godMode && realtimeEvictCard && CARDS[realtimeEvictCard.id]?.fake
      ? (CARDS[realtimeEvictCard.id]?.n?.hurt || 3)
      : 0;
  const panicSellEndDmg =
    H.cfg.godMode || b.flags?.seen || fakeInHand === 0
      ? 0
      : isLiveBattle
        ? realtimeEvictFakeDmg
        : fakeCardsInHand
            .slice(ledgerGuardsOne ? 1 : 0)
            .reduce((sum, c) => sum + Math.ceil((CARDS[c.id]?.n?.hurt || 4) * panicMul * foilMul), 0);
  const endTurnSelfDmg = isLiveBattle
    ? realtimeEvictFakeDmg
    : (leakInHand * 2 +
      debtInHand * 3 +
      urgeInHand * 5 +
      dirtyAdInHand * 2 +
      panicSellEndDmg +
      (b.player?.st?.nightly ? 2 : 0) +
      sunburnDmg +
      unpaidFlashDmg);
  const hpReserve = H.cfg.godMode ? 0 : (endTurnSelfDmg + Math.min(needBlock, 12) + 4);
  const realtimeEnergyCap = (b.maxEnergy || 3) + 2;
  const energyNearCap = isLiveBattle && b.energy >= realtimeEnergyCap - 1;
  const energyAtCap = isLiveBattle && b.energy >= realtimeEnergyCap;

  const hasVulnEnemy = alive.some(e => (e.st?.vuln || 0) > 0);
  const allEnemiesVuln = alive.every(e => (e.st?.vuln || 0) >= 2);
  const darkLight = b.run?.dark?.light ?? 100;
  const isDarkSlay = !!b.run?.dark?.slay;
  const isOpsEarly = Boolean(b.run?.ops);
  const opPainMaxEarly = isOpsEarly ? (CARDS.op_pain?.n?.max || 0) : 0;
  const opPainCappedEarly = Boolean(opPainMaxEarly > 0 && (b.player?.st?.pride || 0) >= opPainMaxEarly);
  const hasSirenFoeEarly = alive.some(e => (e.st?.siren || 0) > 0);

  let otherPlayableCost = 0;
  let hasOtherDraw = false;
  for (const c of b.hand) {
    if (c.urge != null) continue;
    const d = CARDS[c.id];
    if (!d) continue;
    const nid = helpers.normCardId(d.id);
    if (nid === 'leak' || nid === 'lv_margin' || d.id === 'op_adren' || d.id === 'op_tempo' || d.id === 'lq_flash' || d.id === 'node_modules' || d.id === 'ai_sorry' || d.id === 'ai_api' || d.id === 'dk_slop' || d.id === 'dk_bite' || d.id === 'op_nda' || d.soft || d.fake || d.kw?.includes('unplayable') || c.neg) continue;
    if (helpers.isCardLocked(b, c)) continue;
    if ((d.id === 'x_heal' || d.id === 'dk_candle' || d.id === 'op_drink') && playerHp >= playerMaxHp) continue;
    if (d.id === 'op_wire' && !hasSirenFoeEarly) continue;
    if (d.id === 'op_ghost' && (H.cfg.godMode || b.player?.st?.catcher || incomingDmg < 8)) continue;
    if (d.id === 'op_pain' && (H.cfg.godMode || opPainCappedEarly)) continue;
    if (nid === 'dk_highbeam' && !hasVulnEnemy) continue;
    if (nid === 'dk_generator' && (!b.run?.dark || isDarkSlay || darkLight >= 85)) continue;
    const cst = b.cost(c);
    if (cst === 'X') otherPlayableCost += Math.max(2, b.energy + 2);
    else otherPlayableCost += Number(cst) || 0;
    if (d.n?.draw && nid !== 'lq_arb' && d.id !== 'lv_long' && d.id !== 'op_rush') hasOtherDraw = true;
    else if (nid === 'lq_arb' && (b.player?.st?.liq || 0) > 0) hasOtherDraw = true;
    else if (d.id === 'lv_long' && b.flags?.levered) hasOtherDraw = true;
  }
  const needsMoreEnergy = (!energyAtCap || otherPlayableCost > b.energy) && (otherPlayableCost > b.energy || hasOtherDraw);

  const isLastStand = !!(typeof b.lastStand === 'function' ? b.lastStand() : (b.rule?.rescue && b.wave === b.lastWave));
  const isPurgeBoss = Boolean(b.enemies?.some(e => e?.def?.screen || e?.id === 'purge') || (b.rule?.dash && b.rule?.run?.mend));
  const isAlamedaLive = Boolean(b.live || b.rule?.live);
  const hasMoreWaves = !!((b.waves?.length || 0) > 0 || isPurgeBoss || isAlamedaLive || (isLastStand && (b.rule?.horde || b.far) && !b.flags?.rescued));

  const isUsefulAttackDef = (c, d) => {
    if (!alive.length || !c || c.urge != null || !d || d.type !== 'attack' || c.neg) return false;
    const nid = helpers.normCardId(d.id);
    if (nid === 'gc' && junkCount <= 0) return false;
    if (d.id === 'x_ship' && handJunkCount <= 0) return false;
    if (nid === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
    if (nid === 'dk_highbeam' && !hasVulnEnemy) return false;
    if ((d.id === 't_slam' || d.id === 't_switch') && curBlock <= 0) return false;
    return true;
  };
  const isUsefulAttackCard = c => {
    if (!c || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    if (!isUsefulAttackDef(c, d)) return false;
    if (d.cost === 'X' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
    return true;
  };
  const hasLiveAttackInHand =
    isLiveBattle &&
    b.hand.some(c => {
      if (!c || helpers.isCardLocked(b, c)) return false;
      const d = CARDS[c.id];
      if (!isUsefulAttackDef(c, d)) return false;
      if (d.id === 'op_both' && !H.cfg.godMode && !isLastStand) return false;
      const cst = b.cost(c);
      return cst === 'X' || (Number(cst) || 0) <= realtimeEnergyCap;
    });
  const hasPlayableAttack = b.hand.some(isUsefulAttackCard);
  const hasFollowUpAttackAfter = (skipCard, spendEnergy) => {
    const remE = Math.max(0, b.energy - spendEnergy);
    return b.hand.some(c => {
      if (c === skipCard || !isUsefulAttackCard(c)) return false;
      const cst = b.cost(c);
      return cst === 'X' ? remE > 0 : remE >= (Number(cst) || 0);
    });
  };
  const hasPlayableFreeDraw = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || d.id === 'ds_price' || d.id === 'ds_r1' || !b.canPlay(c)) return false;
    const cst = b.cost(c);
    if ((Number(cst) || 0) > 0 || cst === 'X') return false;
    const st = getCardStats(b, c, d);
    return (st.draw || 0) > 0;
  });
  const isZeroCostPlayable = c => {
    const d = CARDS[c.id];
    if (!d || d.type === 'junk' || d.kw?.includes('unplayable')) return false;
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    return baseC === 0 || !!c.free;
  };
  const hasZeroCostInDeck =
    ['draw_', 'discard'].some(pile => (b[pile] || []).some(isZeroCostPlayable)) ||
    Boolean(
      b.far &&
        (b.drawCount || 0) + (b.discardCount || 0) > 0 &&
        Array.isArray(b.runDeck) &&
        b.runDeck.some(isZeroCostPlayable)
    );
  const hasPlayableBlock =
    needBlock > 0 &&
    b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return (st.block || 0) > 0;
    });
  const hasDrawableCards =
    (b.far ? ((b.drawCount || 0) + (b.discardCount || 0)) : ((b.draw_?.length || 0) + (b.discard?.length || 0))) > 0;
  const getImmediateEnergyGain = (card, def, st) => {
    const nid = def ? helpers.normCardId(def.id) : '';
    if (!def || nid === 'later' || def.id === 'dk_shutdown' || def.id === 'dk_nap' || def.id === 'ds_upper' || def.id === 'op_last' || nid === 'nt_offline') return 0;
    if (def.id === 'bl_skip') return handJunkCount > 0 ? (st?.en || 1) : 0;
    if (def.id === 'op_tempo') return b.flags?.hits || 0;
    return (st?.en || st?.e || 0);
  };
  const xCostFinishersInHand = b.hand.filter(c => {
    if (!c || c.neg || helpers.isCardLocked(b, c)) return false;
    const d = CARDS[c.id];
    if (!d || d.cost !== 'X' || b.cost(c) !== 'X') return false;
    if (d.id === 's_prompt') return alive.some(e => e.def?.ultra);
    return alive.some(e => !e.def?.ultra);
  });
  const hasXCostInHand = xCostFinishersInHand.length > 0;
  const hasUnlethalXCostInHand = xCostFinishersInHand.some(c => {
    const d = CARDS[c.id];
    const st = getCardStats(b, c, d);
    if (d.id === 's_prompt') {
      const ultra = alive.find(e => e.def?.ultra);
      if (!ultra) return false;
      const curVal = b.flags?.val?.v ?? 100;
      const mul = b.player?.st?.audit ? 2 : 1;
      return b.energy * (st.pct || 6) * mul < curVal;
    }
    const nonUltra = alive.filter(e => !e.def?.ultra);
    if (!nonUltra.length) return false;
    if (b.energy <= 0) return true;
    if (d.target === 'all') {
      return nonUltra.some(
        e =>
          helpers.estimateCardDamage(b, c, d, st, e, junkCount, 'X', handJunkCount) <
          e.hp + (e.block || 0) + (e.st?.shell || 0)
      );
    }
    const target = nonUltra.reduce(
      (best, e) => (e.hp + (e.block || 0) + (e.st?.shell || 0) > best.hp + (best.block || 0) + (best.st?.shell || 0) ? e : best),
      nonUltra[0]
    );
    return (
      nonUltra.length > 1 ||
      helpers.estimateCardDamage(b, c, d, st, target, junkCount, 'X', handJunkCount) <
        target.hp + (target.block || 0) + (target.st?.shell || 0)
    );
  });
  let pileMaxEnergyGain = 0;
  let pileHasCloneOrAmp = false;
  const inspectCycleCard = c => {
    if (!c || c.neg) return;
    const d = CARDS[c.id];
    if (!d || d.type === 'junk' || d.kw?.includes('unplayable')) return;
    if (d.id === 'clone' || d.id === 'fork_fork' || d.id === 'macro' || d.id === 'op_twin' || d.id === 'ds_r1' || d.id === 'op_focus') {
      pileHasCloneOrAmp = true;
    }
    const st = getCardStats(b, c, d);
    const en = getImmediateEnergyGain(c, d, st);
    if (en <= 0) return;
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    const cNum = typeof baseC === 'number' ? baseC : 0;
    const nid = helpers.normCardId(d.id);
    const isSelfBleed = nid === 'leak' || nid === 'lv_margin' || d.id === 'op_adren';
    if (isSelfBleed && !H.cfg.godMode && playerHp <= hpReserve + (st.hp || 3) + 4) return;
    if (d.id === 'lq_flash' && !H.cfg.godMode && !hasXCostInHand) return;
    const net = en - cNum;
    if (net > pileMaxEnergyGain) pileMaxEnergyGain = net;
  };
  if (b.far) {
    if (hasDrawableCards && Array.isArray(b.runDeck)) {
      for (const c of b.runDeck) inspectCycleCard(c);
    }
  } else {
    for (const c of b.draw_ || []) inspectCycleCard(c);
    for (const c of b.discard || []) inspectCycleCard(c);
  }
  const hasNetEnergyInHand = b.hand.some(c => {
    if (!c || c.neg || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    if (!d) return false;
    const cst = b.cost(c);
    if (cst === 'X') return false;
    const st = getCardStats(b, c, d);
    return getImmediateEnergyGain(c, d, st) > (Number(cst) || 0);
  });
  const hasSafeEnergyCycleInDeck = Boolean(
    !isLiveBattle &&
      hasXCostInHand &&
      (pileMaxEnergyGain >= 1 || hasNetEnergyInHand || (hasDrawableCards && pileHasCloneOrAmp))
  );
  const playableNonJunkCount = b.hand.filter(c => {
    const d = CARDS[c.id];
    return d && d.type !== 'junk' && !c.neg && b.canPlay(c);
  }).length;

  const ctx = {
    b,
    alive,
    helpers,
    autoPlaysThisTurn,
    isLiveBattle,
    isImminentFoe,
    incomingDmg,
    allLiveIncomingDmg,
    minIncomingCd,
    realtimeEnergyCap,
    energyNearCap,
    energyAtCap,
    realtimeEvictCard,
    playerHp,
    playerMaxHp,
    playerGold,
    curBlock,
    ceoAcquiring,
    endTurnPassiveBlock,
    firewallCovers,
    needBlock,
    totalEnemyHp,
    junkCount,
    handJunkCount,
    hasShipInHand,
    conflictCount,
    urgeInHand,
    ndaInHand,
    dirtyAdInHand,
    maxHandSize,
    panicSellEndDmg,
    endTurnSelfDmg,
    hpReserve,
    needsMoreEnergy,
    hasVulnEnemy,
    allEnemiesVuln,
    isLastStand,
    isPurgeBoss,
    hasMoreWaves,
    isUsefulAttackCard,
    hasLiveAttackInHand,
    hasPlayableAttack,
    hasFollowUpAttackAfter,
    hasPlayableFreeDraw,
    hasZeroCostInDeck,
    hasPlayableBlock,
    hasDrawableCards,
    hasXCostInHand,
    hasUnlethalXCostInHand,
    pileMaxEnergyGain,
    pileHasCloneOrAmp,
    hasSafeEnergyCycleInDeck,
    xCostHoldLimit: b.far ? 32 : 68,
    playableNonJunkCount,
    activeModes: [],
  };

  const env = { H, S, helpers, b, alive };
  const activeModes = getActiveModes(b, ctx, S);
  ctx.activeModes = activeModes;
  for (const mode of activeModes) {
    ctx[mode.id] = mode.analyze ? mode.analyze(env, ctx, ctx) : {};
  }

  return ctx;
}
