// Turn-level battlefield, hand, relic, and special-enemy context snapshot for Auto Battle scoring.

export function analyzeTurnContext(H, S, helpers, b, alive, autoPlaysThisTurn) {
  const { CARDS, STATE } = S;
  const { enemyKind, getCardStats, getEnemyThreat, getSeatIncomingDmg, willEnemyRevive, countAllJunk, countHandShipJunk } = helpers;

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
  // `firewall` (+6 when 0 block) and Ch3 `st_node` (`st.node`) grant guaranteed free block at endTurn -> subtract from `rawNeedBlock`!
  // In real-time `dash`/`live` battles (`TV`/`EV`/`DV`), `BattleEngine.settle()` never runs before an imminent strike!
  const passiveNodeBlock = isLiveBattle ? 0 : (b.player?.st?.node || 0);
  const firewallBlock = !isLiveBattle && b.has?.('firewall') && curBlock === 0 && incomingDmg > 0 ? 6 : 0;
  const endTurnPassiveBlock = passiveNodeBlock + firewallBlock;
  const firewallCovers = !isLiveBattle && !!(firewallBlock > 0 && incomingDmg <= endTurnPassiveBlock);
  const rawNeedBlock = H.cfg.godMode ? 0 : Math.max(0, incomingDmg - curBlock - endTurnPassiveBlock);
  const hasThornsFoeEarly = alive.some(e => (e.st?.thorns || 0) > 0);
  // In Co-op, if a Tank teammate has active `cover`/`coverall` with surplus shield covering both their own hits
  // and all other non-covering mates' unblocked damage, subtract that guaranteed cover surplus from our `needBlock`!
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
  const sunburnDmg = (b.player?.st?.sunburn || 0) > 0 ? 4 : 0;
  const unpaidFlashDmg = Math.max(0, (b.player?.st?.flash || 0) - b.energy) * 8;
  const fakeCardsInHand = b.hand.filter(c => CARDS[c.id]?.fake);
  const fakeInHand = fakeCardsInHand.length;
  const ledgerGuardsOne = Boolean(b.has?.('ledger') && !b.flags?.guarded);
  const panicSellProtected = Boolean(b.flags?.seen || (ledgerGuardsOne && fakeInHand <= 1));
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
  const hasUnrisenNonVulnZombie = alive.some(e => e.def?.zombie && willEnemyRevive(b, e));
  const lungeFoe = alive.find(e => (e.st?.lunge || 0) > 0) || null;
  const hasLungeFoe = !!lungeFoe;
  const darkBiteCount = b.hand.filter(c => c.id === 'dk_bite').length;
  const darkSlopCount = b.hand.filter(c => c.id === 'dk_slop').length;
  const darkLight = b.run?.dark?.light ?? 100;
  const isDarkSlay = !!b.run?.dark?.slay;
  const isOpsEarly = Boolean(b.run?.ops);
  const opPainMaxEarly = isOpsEarly ? (CARDS.op_pain?.n?.max || 0) : 0;
  const opPainCappedEarly = Boolean(opPainMaxEarly > 0 && (b.player?.st?.pride || 0) >= opPainMaxEarly);
  const hasSirenFoeEarly = alive.some(e => (e.st?.siren || 0) > 0);

  // Check whether extra energy from self-damaging `leak`/`lv_margin`/`op_adren` or exhaust `op_tempo`/`lq_flash` can actually be spent this turn.
  // Exclude cards that will definitely be skipped this turn (full-HP exhaust heals, dead conditional cards, fake news, capped `op_pain`, etc.).
  let otherPlayableCost = 0;
  let hasOtherDraw = false;
  for (const c of b.hand) {
    if (c.urge != null) continue;
    const d = CARDS[c.id];
    if (!d || d.id === 'leak' || d.id === 'lv_margin' || d.id === 'op_adren' || d.id === 'op_tempo' || d.id === 'lq_flash' || d.id === 'node_modules' || d.id === 'ai_sorry' || d.id === 'ai_api' || d.id === 'dk_slop' || d.id === 'dk_bite' || d.id === 'op_nda' || d.fake || d.kw?.includes('unplayable') || c.neg) continue;
    if (helpers.isCardLocked(b, c)) continue; // Locked by `deadlock` (local idx or co-op boolean) -> unplayable this turn
    const nid = helpers.normCardId(d.id);
    if ((d.id === 'x_heal' || d.id === 'dk_candle' || d.id === 'op_drink') && playerHp >= playerMaxHp) continue;
    if (d.id === 'op_wire' && !hasSirenFoeEarly) continue;
    if (d.id === 'op_ghost' && (H.cfg.godMode || b.player?.st?.catcher || incomingDmg < 8)) continue;
    if (d.id === 'op_pain' && (H.cfg.godMode || opPainCappedEarly)) continue;
    if (nid === 'dk_highbeam' && !hasVulnEnemy) continue;
    if (nid === 'dk_generator' && (!b.run?.dark || isDarkSlay || darkLight >= 85)) continue;
    const cst = b.cost(c);
    if (cst === 'X') otherPlayableCost += Math.max(2, b.energy + 2);
    else otherPlayableCost += Number(cst) || 0;
    if (d.n?.draw && d.id !== 'lq_arb' && d.id !== 'lv_long' && d.id !== 'op_rush') hasOtherDraw = true;
    else if (d.id === 'lq_arb' && (b.player?.st?.liq || 0) > 0) hasOtherDraw = true;
    else if (d.id === 'lv_long' && b.flags?.levered) hasOtherDraw = true;
  }
  const needsMoreEnergy = (!energyAtCap || otherPlayableCost > b.energy) && (otherPlayableCost > b.energy || hasOtherDraw);
  const hasAttackingZombie =
    !!(b.run?.dark && !isDarkSlay) && alive.some(e => e.def?.zombie && getEnemyThreat(b, e) > 0);
  const latecomerNextTurn = !!(
    b.rule?.late?.length &&
    b.turn >= 3 &&
    (b.turn + 1 - 4) % 2 === 0 &&
    alive.length + (b.rule.late[0]?.list?.length || 1) <= (b.rule.crowd || 4)
  );
  const isLastStand = !!(typeof b.lastStand === 'function' ? b.lastStand() : (b.rule?.rescue && b.wave === b.lastWave));
  const isPurgeBoss = Boolean(b.enemies?.some(e => e?.def?.screen || e?.id === 'purge') || b.rule?.dash && b.rule?.run?.mend);
  const hasMoreWaves = !!((b.waves?.length || 0) > 0 || isPurgeBoss || (isLastStand && (b.rule?.horde || b.far) && !b.flags?.rescued));

  const isUsefulAttackCard = c => {
    if (!alive.length || !c || c.urge != null) return false;
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
    const nid = helpers.normCardId(d.id);
    if (d.id === 'gc' && junkCount <= 0) return false;
    if (d.id === 'x_ship' && handJunkCount <= 0) return false;
    if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
    if (nid === 'dk_highbeam' && !hasVulnEnemy) return false;
    if ((d.id === 't_slam' || d.id === 't_switch') && curBlock <= 0) return false;
    if (d.cost === 'X' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
    return true;
  };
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
  const maxDiscardDsAtkCost = (b.discard || []).reduce((mx, c) => {
    const d = CARDS[c.id];
    if (!d || !d.ds || d.type !== 'attack') return mx;
    return Math.max(mx, typeof d.cost === 'number' ? d.cost : 0);
  }, 0);
  const distillCard = b.hand.find(c => c.id === 'ds_distill' && !c.neg && b.canPlay(c));
  const distillCost = distillCard ? (Number(b.cost(distillCard)) || 0) : 1;
  const hasPlayable2CostDsAttackBeforeDistill =
    maxDiscardDsAtkCost < 2 &&
    !!distillCard &&
    b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || !d.ds || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
      const baseC = typeof d.cost === 'number' ? d.cost : 0;
      if (baseC < 2) return false;
      const curC = Number(b.cost(c)) || 0;
      return b.energy >= curC + distillCost;
    });

  const hasPlayableHighbeam = b.hand.some(c => helpers.normCardId(c.id) === 'dk_highbeam' && !c.neg && b.canPlay(c));
  const highbeamLightCost = (() => {
    const hb = b.hand.find(c => helpers.normCardId(c.id) === 'dk_highbeam' && !c.neg && b.canPlay(c));
    return hb ? (getCardStats(b, hb, CARDS[hb.id]).light || 4) : 4;
  })();
  const isVulnMakerId = id => {
    const nid = helpers.normCardId(id);
    return (
      nid === 'dk_strobe' || nid === 'dk_torch' || nid === 'ds_roar' || nid === 'x_mock' || nid === 'dk_smack' ||
      nid === 'ds_kick' || nid === 'deprecated' || nid === 'k_deprecated' || nid === 'inj_tokens' ||
      nid === 'p_light' || nid === 'fc_report' || nid === 'op_mark'
    );
  };
  const hasPlayablePureVulnMaker = b.hand.some(c => {
    const nid = helpers.normCardId(c.id);
    return (nid === 'dk_strobe' || nid === 'dk_torch' || nid === 'ds_roar' || nid === 'x_mock' || nid === 'op_mark') && c.urge == null && !c.neg && b.canPlay(c);
  });
  const hasPlayableVulnMaker = b.hand.some(c => isVulnMakerId(c.id) && c.urge == null && !c.neg && b.canPlay(c));
  const hasLightSafeVulnMakerForHighbeam = b.hand.some(c => {
    if (!isVulnMakerId(c.id) || c.neg || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    const st = getCardStats(b, c, d);
    const lCost = b.run?.dark && !isDarkSlay ? (st.light || 0) : 0;
    const eCost = Number(b.cost(c)) || 0;
    return darkLight - lCost >= highbeamLightCost && b.energy - eCost >= 1;
  });
  const hasCostlyCardInHand = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.id === 'ds_price' || d.type === 'junk' || c.neg || d.kw?.includes('unplayable')) return false;
    if (c.lock != null && b.enemies?.[c.lock]?.alive) return false;
    const cst = b.cost(c);
    return typeof cst === 'number' && cst > 0;
  });
  const hasPlayableDsPrice = b.hand.some(c => c.id === 'ds_price' && !c.neg && b.canPlay(c));
  const hasPlayableDsThink = b.hand.some(c => (c.id === 'ds_think' || c.id === 'dk_bios') && !c.neg && b.canPlay(c));

  // Simulate whether our playable hand (within current energy) can sum >= `lungeFoe.st.lunge` to interrupt 26-dmg `maul`!
  const canBreakLungeThisTurn = (() => {
    if (!lungeFoe) return false;
    const needed = lungeFoe.st.lunge;
    const alreadyVuln = (lungeFoe.st?.vuln || 0) > 0;
    const atkEntries = [];
    for (const c of b.hand) {
      if (!isUsefulAttackCard(c) || c.bugs?.includes('json')) continue;
      const d = CARDS[c.id];
      const cst = b.cost(c);
      const eCost = cst === 'X' ? Math.max(1, b.energy) : (Number(cst) || 0);
      const st = getCardStats(b, c, d);
      const dmg = helpers.estimateCardDamage(b, c, d, st, lungeFoe, junkCount, cst, handJunkCount);
      if (dmg <= 0) continue;
      atkEntries.push({ c, d, eCost, dmg, givesVuln: (st.vuln || 0) > 0 });
    }
    if (!atkEntries.length) return false;
    const evalBudget = (budget, vulnReady) => {
      const sorted = atkEntries
        .map(x => ({
          ...x,
          effDmg: vulnReady && !alreadyVuln ? Math.floor(x.dmg * 1.5) : x.dmg,
        }))
        .sort((a, c) => c.effDmg / Math.max(0.5, c.eCost) - a.effDmg / Math.max(0.5, a.eCost));
      let rem = budget;
      let sum = 0;
      for (const x of sorted) {
        if (x.eCost <= rem) {
          rem -= x.eCost;
          sum += x.effDmg;
          if (sum >= needed) return true;
        }
      }
      return false;
    };
    // 1) Pure attacks (and if a 0-cost pure vuln maker like dk_torch/dk_strobe/dk0_torch is playable, apply 1.5x!)
    const hasFreePureVuln = b.hand.some(c => {
      const nid = helpers.normCardId(c.id);
      return (nid === 'dk_torch' || nid === 'dk_strobe') && !c.neg && b.canPlay(c) && (Number(b.cost(c)) || 0) === 0;
    });
    if (evalBudget(b.energy, alreadyVuln || hasFreePureVuln)) return true;
    // 2) Vuln attack (`dk_smack`/`ds_kick`/`deprecated`) first -> remaining attacks get 1.5x!
    if (!alreadyVuln) {
      for (const va of atkEntries) {
        if (!va.givesVuln || va.eCost > b.energy) continue;
        let rem = b.energy - va.eCost;
        let sum = va.dmg;
        if (sum >= needed) return true;
        const rest = atkEntries
          .filter(x => x.c !== va.c)
          .map(x => ({ ...x, effDmg: Math.floor(x.dmg * 1.5) }))
          .sort((a, c) => c.effDmg / Math.max(0.5, c.eCost) - a.effDmg / Math.max(0.5, a.eCost));
        for (const x of rest) {
          if (x.eCost <= rem) {
            rem -= x.eCost;
            sum += x.effDmg;
            if (sum >= needed) return true;
          }
        }
      }
    }
    return false;
  })();

  const hasPlayableUnsafe =
    !H.cfg.noJunk &&
    b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || !d.kw?.includes('unsafe') || d.id === 'leak' || c.neg || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return H.cfg.godMode || playerHp > (st.hp || 0) + conflictCount + hpReserve;
    });

  const hasPlayableRiir = b.hand.some(c => {
    const d = CARDS[c.id];
    return d && d.n?.riir != null && !c.neg && b.canPlay(c);
  });
  const hasPlayableMove = b.hand.some(c => {
    const d = CARDS[c.id];
    return d && d.kw?.includes('move') && !c.neg && b.canPlay(c);
  });
  const hasPlayableExhaust = b.hand.some(c => {
    const d = CARDS[c.id];
    return d && (d.kw?.includes('move') || d.kw?.includes('exhaust')) && d.type !== 'junk' && !c.neg && b.canPlay(c);
  });
  const hasPlayableBorrow = b.hand.some(c => {
    const d = CARDS[c.id];
    return d && d.kw?.includes('borrow') && !c.neg && b.canPlay(c);
  });

  const keyboardReady = !!(b.has?.('keyboard') && !b.flags?.keyed);
  const hasKeyboardMultiHit = keyboardReady && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return (st.times || 1) >= 3;
  });

  const usbReady = !!(b.has?.('usb') && !b.flags?.usb);
  const hasUsb3Cost = usbReady && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || !b.canPlay(c)) return false;
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    return typeof baseC === 'number' && baseC >= 3;
  });

  const hasPlayableBlock = needBlock > 0 && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return (st.block || 0) > 0;
  });

  const hasNonHaltPlayable = b.hand.some(c => {
    const d = CARDS[c.id];
    return d && !c.bugs?.includes('halt') && d.type !== 'junk' && !c.neg && b.canPlay(c);
  });
  const playableNonJunkCount = b.hand.filter(c => {
    const d = CARDS[c.id];
    return d && d.type !== 'junk' && !c.neg && b.canPlay(c);
  }).length;

  const hasDodgeFoe = alive.some(e => e.st?.dodge);
  const hasThornsFoe = alive.some(e => (e.st?.thorns || 0) > 0);
  const hasVueFoe = alive.some(e => e.id === 'vuejs');
  const hasNginxFirstCard = b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx');
  const reactTriggerNext = alive.some(e => e.id === 'react' && !e.st?.paused && ((e.count || 0) % 2 === 1));
  const bsodNearCap = alive.some(e => e.id === 'bsod' && (e.st?.progress || 0) >= 96);

  // Chapter 2 context: cite fake rules, Sam Altman (`ultraman`) shorting fight, craft/fork/inject synergies
  const hasRuleAtk = !!b.player?.st?.rule_atk;
  const hasRuleSkill = !!b.player?.st?.rule_skill;
  const hasRuleMany = !!b.player?.st?.rule_many;
  const hasRuleSave = !!b.player?.st?.rule_save;
  const ultraFoe = b.flags?.val ? (alive.find(e => e.def?.ultra) || null) : null;
  const hasUltraFoe = !!ultraFoe;
  const soloUltra = hasUltraFoe && alive.every(e => e.def?.ultra);
  // Ultraman's 1st drop below 15% triggers board coup and bounces valuation back to 20% -> avoid wasting `s_audit` / huge `s_report` on it!
  const valPct = b.flags?.val?.start ? (b.flags.val.v / b.flags.val.start) * 100 : 100;
  const nearUltraCoup = !!(hasUltraFoe && !b.flags.val.coup && valPct > 15 && valPct <= 27);
  const hasSmallShort = nearUltraCoup && b.hand.some(c => (c.id === 's_exodus' || c.id === 's_gpu' || c.id === 's_open') && b.canPlay(c));
  const hasPlayableShort = hasUltraFoe && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.rarity !== 'short' || d.id === 's_audit' || d.id === 's_plug' || d.id === 's_lawsuit' || !b.canPlay(c)) return false;
    if (d.id === 's_report' && !(ultraFoe.st?.hype > 0)) return false;
    if (d.id === 's_prompt' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
    return true;
  });
  const hasPlayableSReport = hasUltraFoe && (ultraFoe.st?.hype || 0) >= 3 && b.hand.some(c => c.id === 's_report' && b.canPlay(c));
  const hasPlayableTabBuff = b.hand.some(c => (c.id === 'tab_prompt' || c.id === 'tab_accept' || c.id === 'tab_agent') && b.canPlay(c));
  const unsplitCloneCrab = alive.filter(e => enemyKind(e) === 'clonecrab').length < 3;
  const hasGradientFoe = alive.some(e => enemyKind(e) === 'gradient');
  const gradientKillableNow = hasGradientFoe && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return alive.some(
      e => enemyKind(e) === 'gradient' && helpers.estimateCardDamage(b, c, d, st, e, junkCount, b.cost(c), handJunkCount) >= e.hp + (e.block || 0)
    );
  });
  const hasPlayableTempMaker = b.hand.some(c => (c.id === 'fork_fork' || c.id === 'fork_star' || c.id === 'fork_upstream' || c.id === 'clone') && b.canPlay(c));
  const tempInHand = b.hand.filter(c => c.temp).length;
  const hasPlayableTempPayoff = b.hand.some(c => (c.id === 'fork_pr' || c.id === 'fork_mirror') && b.canPlay(c));
  const craft = b.player?.st?.craft || 0;
  const hasPlayableFlatCraftMaker = b.hand.some(c =>
    (c.id === 'hand_line' || c.id === 'hand_review' || c.id === 'hand_comment' || c.id === 'hand_offline' || c.id === 'hand_artisan') && b.canPlay(c)
  );
  const hasPlayableCraftMaker = hasPlayableFlatCraftMaker || (craft >= 1 && b.hand.some(c => c.id === 'hand_masterpiece' && b.canPlay(c)));
  const hasPlayableCraftPayoff = b.hand.some(c => (c.id === 'hand_kata' || c.id === 'hand_refactor' || c.id === 'hand_masterpiece') && b.canPlay(c));
  const hasHandDeck = helpers.hasDeckCard(b, (_c, d) => d.school === 'hand');
  const hasPlayableConfuse = b.hand.some(c => (c.id === 'inj_ignore' || c.id === 'inj_dan' || c.id === 'inj_virus') && b.canPlay(c));
  const armyCard = b.hand.find(c => c.id === 'fork_army' && b.canPlay(c));
  const armyCost = armyCard ? (Number(b.cost(armyCard)) || 0) : 1;
  const hasPlayableBeforeArmy = !!armyCard && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.id === 'fork_army' || d.type === 'junk' || c.neg || !b.canPlay(c)) return false;
    const cst = b.cost(c);
    if (cst === 'X') return false;
    const cn = Number(cst) || 0;
    return b.energy - cn >= armyCost;
  });
  const isUpstreamEligible = c => {
    const d = CARDS[c.id];
    if (!d || d.type === 'junk' || d.id === 'fork_fork' || d.id === 'fork_upstream') return false;
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    return typeof baseC === 'number';
  };
  const discardUpstreamEligible = b.far
    ? (b.discardCount || 0) > 0 && (!Array.isArray(b.runDeck) || !b.runDeck.length || b.runDeck.some(isUpstreamEligible))
      ? b.discardCount
      : 0
    : (b.discard || []).filter(isUpstreamEligible).length;

  const hasBigAttackInHand = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return (st.dmg || 0) >= 14 || (c.echo || 1) >= 2 || (d.id === 'hand_masterpiece' && craft >= 2);
  });
  const hasEchoAttackInHand = b.hand.some(
    c => (c.echo || 1) >= 2 && !c.neg && CARDS[c.id]?.type === 'attack' && b.canPlay(c)
  );
  const hasPlayableXPaste = b.hand.some(c => c.id === 'x_paste' && !c.neg && b.canPlay(c));
  const hasN2AttackInHand = b.hand.some(
    c => !c.neg && !helpers.isCardLocked(b, c) && c.bugs?.includes('n2') && CARDS[c.id]?.type === 'attack'
  );
  const isPreciousNginxDef = (c, d) =>
    Boolean(
      d &&
      !c?.temp &&
      (d.type === 'power' ||
        d.kw?.includes('exhaust') ||
        d.rarity === 'legendary' ||
        d.rarity === 'epic' ||
        d.id === 'clone' ||
        d.id === 'fork_fork' ||
        d.id === 'x_paste' ||
        d.id === 'macro' ||
        d.id === 'd_todo' ||
        d.id === 'd_catch')
    );
  const hasPreciousNginxCard = hasNginxFirstCard && b.hand.some(c => !c.neg && b.canPlay(c) && isPreciousNginxDef(c, CARDS[c.id]));
  const hasCheapProbe = hasNginxFirstCard && b.hand.some(c => {
    const d = CARDS[c.id];
    return d && !isPreciousNginxDef(c, d) && d.type !== 'junk' && !c.neg && b.canPlay(c);
  });

  // Co-op multiplayer party context (`b.seats`, `t_*` Tank & `p_*` Priest cards)
  const isCoopBattle = Boolean(b.far || Array.isArray(b.seats));
  const meSeat = b.meSeat ?? 0;
  const seats = Array.isArray(b.seats) ? b.seats : [];
  const mates = seats.filter((s, i) => i !== meSeat && s && !s.out);
  const aliveMates = mates.filter(s => !s.down);
  const fallenMate = mates.some(s => s.down);
  const anyMateNotEnded = aliveMates.some(s => !s.ended);
  const allAliveSeats = seats.length
    ? seats.filter(s => s && !s.out && !s.down)
    : [{ hp: playerHp, maxHp: playerMaxHp, block: curBlock, st: b.player?.st || {} }];
  const weakestAllyMissingHp = Math.max(0, ...allAliveSeats.map(s => Math.max(0, (s.maxHp || 75) - (s.hp || 0))));
  const totalTeamMissingHp = allAliveSeats.reduce((sum, s) => sum + Math.max(0, (s.maxHp || 75) - (s.hp || 0)), 0);
  const seatIncoming = s => getSeatIncomingDmg(b, s, alive, incomingDmg);
  const mateNeedsBlock = aliveMates.some(m => seatIncoming(m) > (m.block || 0));
  const mateInLethalDanger = aliveMates.some(m => {
    const mInc = seatIncoming(m);
    return mInc > 0 && (m.hp || 0) + (m.block || 0) <= mInc;
  });
  const maxMateUnblockedDmg = aliveMates.reduce(
    (mx, m) => Math.max(mx, Math.max(0, seatIncoming(m) - (m.block || 0))),
    0
  );
  const mateHasDebuff = aliveMates.some(m => (m.st?.weak || 0) > 0 || (m.st?.vuln || 0) > 0);
  const teamUnblockedDmg = aliveMates.reduce((sum, m) => sum + Math.max(0, seatIncoming(m) - (m.block || 0)), 0);
  const hasTankCoverActive = Boolean(b.player?.st?.cover || b.player?.st?.coverall);
  const hasPlayableTankCover = b.hand.some(c => (c.id === 't_cover' || c.id === 't_anchor') && !c.neg && b.canPlay(c));
  const tankSoakNeed =
    isCoopBattle && teamUnblockedDmg > 0 && (hasTankCoverActive || hasPlayableTankCover)
      ? Math.max(0, incomingDmg + teamUnblockedDmg - curBlock)
      : 0;
  const activeMateHasCover = aliveMates.some(m => m.st?.cover || m.st?.coverall);
  const mateWantsSpareBlock = seats.some(
    (s, i) =>
      i !== meSeat &&
      s &&
      !s.out &&
      !s.down &&
      ((s.st?.zero || 0) > 0 || (s.st?.keepb || 0) > 0 || (s.st?.static_life || 0) > 0 || (b.seatClasses?.[i] === 'tank' && !s.ended))
  );
  const mateMaxZeroDmg = aliveMates.reduce((mx, m) => Math.max(mx, m.st?.zero || 0), 0);
  const hasPlayableSharedBond = b.hand.some(c => c.id === 'p_shared' && !c.neg && b.canPlay(c));
  const hasPlayableZeroPower = b.hand.some(c => c.id === 't_zero' && !c.neg && b.canPlay(c));
  const hasPlayableBlockForSlam = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || !b.canPlay(c) || d.id === 't_slam' || d.id === 't_switch' || d.id === 't_check') return false;
    const st = getCardStats(b, c, d);
    return (st.block || 0) > 0 || (st.tb || 0) > 0 || (d.id === 't_double' && curBlock > 0);
  });
  const hasPlayableSuiteDebuff = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return (st.weak || 0) > 0 || (st.vuln || 0) > 0;
  });
  const playerFlawCount =
    ['weak', 'vuln', 'forget', 'owe', 'slow'].filter(k => (b.player?.st?.[k] || 0) > 0).length +
    ((b.player?.st?.pride || 0) < 0 ? 1 : 0);
  const hasForgetActive = !H.cfg.godMode && Boolean(b.player?.st?.forget);
  const forgetThreatensBlock = hasForgetActive && (incomingDmg > 0 || curBlock > 0);
  const hasPlayableSelfDmg = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || c.neg || d.id === 'x_blame' || !b.canPlay(c)) return false;
    return Boolean(
      d.kw?.includes('unsafe') ||
      (d.pic || d.id) === 'unwrap' ||
      d.id === 'lv_margin' ||
      (d.ops && ((d.n?.hp || 0) > 0 || d.id === 'op_both')) ||
      c.bugs?.includes('blood') ||
      (c.bugs?.includes('token') && playerGold < 3)
    );
  });

  // Chapter 3 context: fake news / debunk / panic sell, leverage, liquidity, special enemies, and Alameda live battle
  const isCh3 = Boolean(b.ch3);
  const unplayableFakeInHand = fakeCardsInHand.filter(c => CARDS[c.id]?.kw?.includes('unplayable')).length;
  const fakeInAllPiles = b.far
    ? Math.max(fakeInHand, b.fakeCount || 0)
    : fakeInHand +
      (b.draw_ || []).filter(c => CARDS[c.id]?.fake).length +
      (b.discard || []).filter(c => CARDS[c.id]?.fake).length;
  const hasPlayableDebunk = b.hand.some(
    c => !c.neg && b.canPlay(c) && (c.id === 'fc_paper' || c.id === 'fc_chain' || c.id === 'fc_source' || c.id === 'fc_retract')
  );
  const hasPlayableFakeImage = b.hand.some(c => c.id === 'fc_image' && !c.neg && b.canPlay(c));
  const hasShitcoinRug = alive.some(e => e.id === 'shitcoin' && e.key === 'rug');
  const shitcoinRugOnlyAttacker =
    hasShitcoinRug &&
    alive.every(e => e.id === 'shitcoin' || getEnemyThreat(b, e) <= 0);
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
  const totalEnemyPride = alive.reduce((sum, e) => sum + Math.max(0, e.st?.pride || 0), 0);
  const flashLoanDebt = H.cfg.godMode ? 0 : (b.player?.st?.flash || 0);
  const ch3LeverActive = (b.lever || 0) > 0;
  const hasLvStopCard = b.hand.find(c => c.id === 'lv_stop' && !c.neg && b.canPlay(c)) || null;
  const lvStopCost = hasLvStopCard ? (Number(b.cost(hasLvStopCard)) || 0) : Infinity;
  const ch3DebunkUrgent = Boolean(hasCh3Front || hasClawdPages || hasExpertAnon || hasHotlistUrgent);
  const hasPlayableFakeConsumer = Boolean(
    hasPlayableDebunk ||
    b.hand.some(c => !c.neg && b.canPlay(c) && (c.id === 'lq_swap' || c.id === 'lq_burn' || c.id === 'fc_seen'))
  );
  const hasPlayableLiqMaker = b.hand.some(
    c => !c.neg && b.canPlay(c) && (c.id === 'lq_add' || c.id === 'lq_drain' || c.id === 'lq_burn' || (c.id === 'lq_51' && totalEnemyPride > 0))
  );

  // 0-cost `clone` <-> `clone` AND `clone` + `fork_fork+` (2 copies!) infinite loop engines
  // (both gated on live runtime `pickOf` probes so any future game patch auto-disables cleanly!):
  const clonesInHand = helpers.canCloneSelfLoop()
    ? b.hand.filter(c => c.id === 'clone' && !c.neg && !helpers.isCardLocked(b, c))
    : [];
  const playableClones = clonesInHand.filter(c => b.canPlay(c));
  const playableZeroClones = playableClones.filter(c => (Number(b.cost(c)) || 0) === 0);
  const forksUpInHand = helpers.canCloneFork()
    ? b.hand.filter(c => {
        if (c.id !== 'fork_fork' || !c.up || c.neg || helpers.isCardLocked(b, c)) return false;
        const st = getCardStats(b, c, CARDS.fork_fork);
        return (st.copies || 1) >= 2;
      })
    : [];
  const playableForksUp = forksUpInHand.filter(c => b.canPlay(c) && (Number(b.cost(c)) || 0) === 0);
  const cloneLoopReady = playableZeroClones.length >= 1 && clonesInHand.length >= 2;
  // Paying 1E ONCE on an unupgraded `clone` targeting another `clone` spawns a 0-cost `temp clone`, igniting the infinite 0E loop!
  const canPay1IgniteCloneLoop = !cloneLoopReady && clonesInHand.length >= 2 && playableClones.length >= 1;
  const canForkIgniteLoop =
    !cloneLoopReady &&
    !canPay1IgniteCloneLoop &&
    clonesInHand.length >= 1 &&
    helpers.canForkClone() &&
    b.hand.some(c => c.id === 'fork_fork' && !c.neg && b.canPlay(c));
  const cloneLoopAvailable = cloneLoopReady || canPay1IgniteCloneLoop || canForkIgniteLoop;

  const nonUltraAlive = alive.filter(e => !e.def?.ultra);
  const tankiestFoe = nonUltraAlive.length
    ? nonUltraAlive.reduce(
        (best, e) => (e.hp + (e.block || 0) + (e.st?.shell || 0) > best.hp + (best.block || 0) + (best.st?.shell || 0) ? e : best),
        nonUltraAlive[0]
      )
    : null;
  const tankiestEffHp = tankiestFoe ? tankiestFoe.hp + (tankiestFoe.block || 0) + (tankiestFoe.st?.shell || 0) : 0;

  // `clone` + `fork_fork+` Super-Infinite Engine (produces +1 net free copy of ANY useful card `X` in hand every cycle!):
  //   State C (C>=3, F>=1): play 0E `temp clone` -> copy payload `X` -> play free `X` -> State A (C=2, F=1)
  //   State A (C=2,  F>=1): play 0E `clone`      -> copy `fork_fork+`                 -> State B (C=1, F=2)
  //   State B (C>=1, F>=2): play 0E `fork_fork+` -> copy `clone` (spawns 2x 0E clone) -> State C (C=3, F=1)
  const isSuperLoopOffensiveCard = c => {
    if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
    const d = CARDS[c.id];
    if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
    if (d.rarity === 'short') return Boolean(hasUltraFoe && (d.id !== 's_report' || ultraFoe?.st?.hype > 0));
    const st = getCardStats(b, c, d);
    if (!soloUltra && (d.type === 'attack' || st.dmg != null)) {
      if (helpers.normCardId(d.id) === 'dk_highbeam' && !hasVulnEnemy) return false;
      if ((d.id === 't_slam' || d.id === 't_switch') && curBlock <= 0) return false;
      if (d.id === 'gc' && junkCount <= 0) return false;
      if (d.id === 'x_ship' && handJunkCount <= 0) return false;
      if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
      // Each Super-Loop cycle plays 3 skills (+6 block on `gradient`/`zb_gradient`, +12 block on `feed`): require net-positive damage!
      if ((hasGradientFoe || hasFeedFoe) && tankiestFoe && !helpers.stripsBlock(d.id)) {
        const evalFoe = tankiestFoe.slim ? { ...tankiestFoe, slim: false } : tankiestFoe;
        const dmg = helpers.estimateCardDamage(b, c, d, st, evalFoe, junkCount, b.cost(c), handJunkCount);
        const minPerCycle = (hasGradientFoe ? 6 : 0) + (hasFeedFoe ? 12 : 0);
        if (dmg <= minPerCycle) return false;
      }
      return true;
    }
    if (st.riir && !soloUltra) return true;
    return false;
  };
  const hasSuperLoopOffensivePayload = b.hand.some(isSuperLoopOffensiveCard);
  const hasSuperLoopPayload =
    hasSuperLoopOffensivePayload ||
    (!hasGradientFoe &&
      !hasFeedFoe &&
      b.hand.some(c => {
        if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
        const d = CARDS[c.id];
        if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
        const st = getCardStats(b, c, d);
        if (d.id === 't_double' && curBlock >= 10) return true;
        if ((st.block || 0) + (st.tb || 0) + (st.mb || 0) > 0 && (needBlock > 0 || tankSoakNeed > 0 || mateNeedsBlock)) return true;
        if ((st.heal || 0) + (st.th || 0) > 0 && (playerHp < playerMaxHp || totalTeamMissingHp > 0)) return true;
        return false;
      }));
  const hasReadyFreeSuperPayload = b.hand.some(c => {
    if (!c.temp || c.neg || c.id === 'clone' || c.id === 'fork_fork' || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    if (!d || d.type === 'junk' || d.kw?.includes('unplayable') || d.cost === 'X') return false;
    if ((Number(b.cost(c)) || 0) !== 0) return false;
    if (d.rarity === 'short' && d.id !== 's_plug' && !hasUltraFoe) return false;
    if (d.id === 's_report' && !(ultraFoe?.st?.hype > 0)) return false;
    if ((d.id === 'x_heal' || d.id === 'dk_candle') && playerHp >= playerMaxHp) return false;
    if (helpers.normCardId(d.id) === 'dk_highbeam' && !hasVulnEnemy) return false;
    if (helpers.normCardId(d.id) === 'dk_generator' && (!b.run?.dark || isDarkSlay || darkLight >= 85)) return false;
    if (d.id === 'gc' && junkCount <= 0) return false;
    if (d.id === 'x_ship' && handJunkCount <= 0) return false;
    if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
    if ((d.id === 't_slam' || d.id === 't_switch' || d.id === 't_double') && curBlock <= 0) return false;
    if (d.id === 'fork_upstream' && discardUpstreamEligible <= 0) return false;
    return true;
  });
  const superLoopState =
    !hasSuperLoopPayload || forksUpInHand.length === 0 || clonesInHand.length === 0
      ? null
      : clonesInHand.length >= 3 && playableZeroClones.length >= 1
        ? 'C'
        : forksUpInHand.length >= 2 && playableForksUp.length >= 1 && b.hand.length <= 9
          ? 'B'
          : clonesInHand.length >= 2 && (playableZeroClones.length >= 1 || playableClones.length >= 1)
            ? 'A'
            : null;

  const hasReactActive = alive.some(e => e.id === 'react' && !e.st?.paused);
  const bsodFoe = alive.find(e => e.id === 'bsod') || null;
  const hasBsodAlive = Boolean(bsodFoe);
  const bsodEffHp = bsodFoe ? bsodFoe.hp + (bsodFoe.block || 0) + (bsodFoe.st?.shell || 0) : 0;
  const hasEffectPower = (b.player?.st?.effect || 0) > 0;
  const hasGplRelic = Boolean(b.has?.('gpl'));
  const hasThermalRelic = Boolean(b.has?.('thermal'));
  const hasZeroPower = (b.player?.st?.zero || 0) > 0;
  const igniteCost = canPay1IgniteCloneLoop ? Math.min(...playableClones.map(c => Number(b.cost(c)) || 0)) : 0;
  // Never spend our last 1E on a loop-enabler power (`d_effect`/`t_zero`) if doing so bricks `canPay1IgniteCloneLoop`!
  const hasPlayableLoopEnablerPower =
    cloneLoopAvailable &&
    b.hand.some(c => {
      if (c.neg || !b.canPlay(c)) return false;
      const pCost = Number(b.cost(c)) || 0;
      if (b.energy < pCost + igniteCost) return false;
      if (c.id === 'd_effect' && !hasEffectPower) return true;
      if (c.id === 't_zero' && hasGplRelic && !hasZeroPower) return true;
      if (c.id === 'p_shared' && hasGplRelic && isCoopBattle && !b.player?.st?.bond) return true;
      return false;
    });

  const maxPumpPlays = b.far ? 18 : 34;
  const remPumpPlays = Math.max(0, maxPumpPlays - autoPlaysThisTurn);
  const tankiestIsGradient = Boolean(tankiestFoe && enemyKind(tankiestFoe) === 'gradient');
  const tankiestIsFeed = Boolean(tankiestFoe && tankiestFoe.id === 'feed');
  // Note: Even at 0 energy (or 1E with 2x 1E `clone`), after looping `clone` to stack exhaust/plays/GPL block,
  // the FINAL `0E temp clone` copies `drop` / `raii` / `fork_army` / `t_slam` / `t_switch` into a FREE 0E finisher!
  let bsodPumpCanKill = false;
  const hasFinisherCardInHand = Boolean(
    tankiestFoe &&
    b.hand.some(c => {
      if (c.neg || helpers.isCardLocked(b, c)) return false;
      const isBlockFin = hasGplRelic && (c.id === 't_slam' || c.id === 't_switch');
      // Against `gradient`/`zb_gradient` (+2 block/skill) or `feed` (+4 block/consec skill), `gpl` (+2 block) yields <=0 net gain!
      if (isBlockFin && (tankiestIsGradient || tankiestIsFeed)) return false;
      const isFin = c.id === 'drop' || c.id === 'fork_army' || isBlockFin;
      if (!isFin) return false;
      const d = CARDS[c.id];
      const st = d ? getCardStats(b, c, d) : {};
      // Against `feed` (+4 block per consecutive skill), unupgraded `drop` (+4/play) and low-dmg `fork_army` (<=4/hit) yield <=0 net gain!
      if (tankiestIsFeed && c.id === 'drop' && (st.per || 4) <= 4) return false;
      // Against `e404` (`dodge: true`), 50% miss doesn't improve by over-stacking beyond 1x lethal HP ->
      // evaluate real on-hit damage without `dodge` halving so we stop at 1x HP and clone multiple rolls!
      const hitFoe =
        tankiestFoe.st?.dodge && !helpers.isSureOrAoe(d)
          ? { ...tankiestFoe, st: { ...tankiestFoe.st, dodge: 0 } }
          : tankiestFoe;
      const curDmg = d ? helpers.estimateCardDamage(b, c, d, st, hitFoe, junkCount, b.cost(c), handJunkCount) : 0;
      const unslimmedFoe = hitFoe.slim ? { ...hitFoe, slim: false } : hitFoe;
      const unslimmedDmg = d
        ? helpers.estimateCardDamage(b, c, d, st, unslimmedFoe, junkCount, b.cost(c), handJunkCount)
        : 0;
      // Against `painter` fan armor reducing `fork_army` to 0 dmg/hit (or `feed` +4 block/skill >= per-hit dmg), don't stall!
      if (c.id === 'fork_army' && (unslimmedDmg <= 0 || (tankiestIsFeed && unslimmedDmg / Math.max(1, st.times || 1) <= 4))) return false;
      // Check if remaining pumps can actually finish `bsod` before BSOD's 36-dmg nuke kills an unblocked player
      if (bsodFoe && remPumpPlays > 0) {
        const bsodCur = helpers.estimateCardDamage(b, c, d, st, bsodFoe, junkCount, b.cost(c), handJunkCount);
        const perPlayGain =
          c.id === 'drop'
            ? (st.per || 4)
            : c.id === 'fork_army'
              ? (st.times > 0 ? bsodCur / st.times : b.outgoing(st.dmg || 3))
              : 2;
        if (bsodCur + perPlayGain * remPumpPlays >= bsodEffHp) bsodPumpCanKill = true;
      }
      // Against `svelte` (`slim === true`), 1st hit is capped to 1 dmg (peels `slim`), so evaluate un-slimmed 2nd-hit lethal
      // (`>= tankiestEffHp - 1`) instead of looping forever because `curDmg === 1`!
      if (hitFoe.slim && curDmg < tankiestEffHp) {
        return unslimmedDmg < Math.max(1, tankiestEffHp - 1);
      }
      // Stop looping as soon as the finisher already one-shots the tankiest alive enemy
      // (either play it directly if affordable, or let the remaining `0E temp clone` clone it for 0E and fire!).
      return curDmg < tankiestEffHp;
    })
  );
  const blockTargetDemand = Math.max(needBlock, tankSoakNeed);
  const hasRaiiInHandNeedBlock =
    blockTargetDemand > 0 &&
    b.hand.some(c => {
      if (c.id !== 'raii' || c.neg || helpers.isCardLocked(b, c)) return false;
      const st = getCardStats(b, c, CARDS.raii);
      return (st.block || 0) < blockTargetDemand;
    });
  const hasUnaffordableUsefulCard =
    hasThermalRelic &&
    b.hand.some(c => {
      if (c.neg || helpers.isCardLocked(b, c) || c.id === 'clone' || c.id === 'fork_fork') return false;
      const d = CARDS[c.id];
      if (!d || d.type === 'junk' || d.kw?.includes('unplayable')) return false;
      const cst = b.cost(c);
      if (cst === 'X') return b.energy < 4;
      const cn = Number(cst) || 0;
      return cn > b.energy - igniteCost && cn <= 4;
    });

  const cloneLoopDirectKill = Boolean(
    cloneLoopAvailable && !soloUltra && (hasEffectPower || (hasGplRelic && hasZeroPower))
  );
  const cloneLoopDirectHeal = Boolean(cloneLoopAvailable && hasEffectPower && playerHp < playerMaxHp);
  const cloneLoopPumpKill = Boolean(
    cloneLoopAvailable && !soloUltra && hasFinisherCardInHand && autoPlaysThisTurn < maxPumpPlays
  );
  const cloneLoopDefense = Boolean(
    cloneLoopAvailable &&
    autoPlaysThisTurn < maxPumpPlays &&
    ((hasGplRelic &&
      (needBlock > 0 ||
        tankSoakNeed > 0 ||
        (isCoopBattle && (b.player?.st?.bond || 0) > 0 && maxMateUnblockedDmg > 0))) ||
      hasRaiiInHandNeedBlock ||
      (b.has?.('dongle') && (b.playedThisTurn || 0) < 3 && needBlock > 0))
  );
  const cloneLoopEnergy = Boolean(
    cloneLoopAvailable && hasUnaffordableUsefulCard && autoPlaysThisTurn < maxPumpPlays
  );
  const exhaustTotal = b.far ? (b.exhaustCount || 0) : (b.exhaust?.length || 0);
  const cloneLoopPreStackExhaust = Boolean(
    cloneLoopAvailable &&
    !canPay1IgniteCloneLoop &&
    !hasGradientFoe &&
    !hasFeedFoe &&
    !hasReactActive &&
    !hasBsodAlive &&
    !hasQuantHft &&
    exhaustTotal < (b.far ? 6 : 8) &&
    autoPlaysThisTurn < (b.far ? 8 : 10) &&
    !b.hand.some(c => c.id === 'drop' || c.id === 'raii') &&
    helpers.hasDeckCard(b, (_c, d) => d.id === 'drop' || d.id === 'raii')
  );

  // Hazard safety checks for `clone` infinite loop & `clone`+`fork_fork+` super-loop:
  const reactSafeForLoop = !hasReactActive || (b.player?.st?.effect || 0) >= 6 || (hasGplRelic && hasZeroPower);
  const superLoopSafe =
    H.cfg.godMode ||
    (conflictCount === 0 &&
      !hasRuleSkill &&
      !hasRuleMany &&
      reactSafeForLoop &&
      (!hasBsodAlive || curBlock >= 36 || hasGplRelic || hasSuperLoopOffensivePayload));
  const cloneForkSuperActive = Boolean(
    superLoopState && superLoopSafe && (!hasGradientFoe || !soloUltra)
  );
  const bsodSafeForLoop =
    !hasBsodAlive ||
    curBlock >= 36 ||
    cloneLoopDirectKill ||
    (cloneLoopPumpKill && bsodPumpCanKill) ||
    hasRaiiInHandNeedBlock ||
    (hasGplRelic && (playableZeroClones.some(c => c.temp) || cloneLoopReady || canPay1IgniteCloneLoop));
  const cloneLoopBaseSafe =
    H.cfg.godMode ||
    (conflictCount === 0 && !hasRuleSkill && !hasRuleMany && reactSafeForLoop && bsodSafeForLoop);
  const cloneLoopBeatsGradient =
    (!hasGradientFoe && !hasFeedFoe) || cloneLoopDirectKill || cloneLoopPumpKill || (hasGplRelic && cloneLoopDefense);
  const cloneLoopActive = Boolean(
    !cloneForkSuperActive &&
    cloneLoopAvailable &&
    cloneLoopBaseSafe &&
    cloneLoopBeatsGradient &&
    !hasPlayableLoopEnablerPower &&
    (cloneLoopDirectKill ||
      cloneLoopDirectHeal ||
      cloneLoopPumpKill ||
      cloneLoopDefense ||
      cloneLoopEnergy ||
      cloneLoopPreStackExhaust)
  );

  // Chapter 2 DeepSeek (`b.gen`) instant infinite-loop ignition check:
  // Even a SINGLE `clone` (or `clone + fork_fork+`) in hand can ignite an infinite loop right now by generating `clone` / `fork_fork+` from `b.recent`!
  const hasAnyClonePayoff = Boolean(
    hasEffectPower ||
    (hasGplRelic && (hasZeroPower || needBlock > 0 || tankSoakNeed > 0)) ||
    hasFinisherCardInHand ||
    hasRaiiInHandNeedBlock ||
    hasUnaffordableUsefulCard
  );
  const genIgniteCloneIdx = (() => {
    if (!b.ch2 || !b.gen || !Array.isArray(b.recent) || !b.recent.length || b.hand.length >= 9) return -1;
    if (!superLoopSafe || hasPlayableLoopEnablerPower || cloneForkSuperActive || cloneLoopActive) return -1;
    // 1) Super-loop ignition (`C=1, F=1 + payload` -> generating either `clone` or `fork_fork+` enters State A/B!)
    if (helpers.canCloneFork() && hasSuperLoopPayload && clonesInHand.length >= 1 && forksUpInHand.length >= 1) {
      const idx = b.recent.findIndex(rc => rc.id === 'clone' || (rc.id === 'fork_fork' && rc.up));
      if (idx >= 0) return idx;
    }
    // 2) Standard `clone` loop ignition (`C=1 + real payoff` -> generating `0E temp clone` enters `cloneLoopReady`!)
    if (helpers.canCloneSelfLoop() && clonesInHand.length >= 1 && hasAnyClonePayoff && cloneLoopBaseSafe && cloneLoopBeatsGradient) {
      const idx = b.recent.findIndex(rc => rc.id === 'clone');
      if (idx >= 0) return idx;
    }
    return -1;
  })();

  // Chapter 3 Hard Mode (`ops` / Hitman) turn context:
  const isOps = Boolean(b.run?.ops);
  const hitsThisTurn = b.flags?.hits || 0;
  const fourReady = Boolean(b.player?.st?.four && hitsThisTurn + 1 === b.player.st.four);
  const hasSirenFoe = alive.some(e => (e.st?.siren || 0) > 0);
  const urgentSirenFoe = alive.find(e => e.st?.siren === 1) || null;
  const hasFaithFoe = alive.some(e => e.def?.urge || e.id === 'faith');
  const lawyerClauseFoe = alive.find(e => e.id === 'lawyer' && e.key === 'clause') || null;
  const sniperShootingFoe =
    alive.find(e => e.id === 'sniper' && (e.key === 'shot' || (getEnemyThreat(b, e) >= 18 && !e.st?.inject))) || null;
  // `sniper` flinches at `e.heads(12, 0.5)`: 12 in solo, scaled by active seats in Co-op (`12 * (1 + 0.5 * (activeSeats - 1))`)!
  const activeSeatCount = Array.isArray(b.seats) ? Math.max(1, b.seats.filter(s => s && !s.out && !s.down).length) : 1;
  const sniperFlinchThreshold =
    typeof b.heads === 'function' ? b.heads(12, 0.5) : Math.round(12 * (1 + 0.5 * (activeSeatCount - 1)));
  const canFlinchSniperThisTurn = (() => {
    if (!sniperShootingFoe) return false;
    const needed = Math.max(0, sniperFlinchThreshold - (sniperShootingFoe.took || 0));
    if (needed <= 0) return false;
    const alreadyVuln = (sniperShootingFoe.st?.vuln || 0) > 0;
    const atkEntries = [];
    for (const c of b.hand) {
      if (!isUsefulAttackCard(c) || c.bugs?.includes('json')) continue;
      const d = CARDS[c.id];
      const cst = b.cost(c);
      const eCost = cst === 'X' ? Math.max(1, b.energy) : (Number(cst) || 0);
      const st = getCardStats(b, c, d);
      const rawDmg = helpers.estimateCardDamage(b, c, d, st, sniperShootingFoe, junkCount, cst, handJunkCount);
      const hpDmg = Math.max(0, rawDmg - (helpers.stripsBlock(d.id) ? 0 : (sniperShootingFoe.block || 0)));
      if (hpDmg <= 0) continue;
      atkEntries.push({ eCost, hpDmg });
    }
    if (!atkEntries.length) return false;
    const hasFreeVuln = !alreadyVuln && b.hand.some(c => c.id === 'op_mark' && c.urge == null && !c.neg && b.canPlay(c));
    const sorted = atkEntries
      .map(x => ({ ...x, eff: hasFreeVuln ? Math.floor(x.hpDmg * 1.5) : x.hpDmg }))
      .sort((a, c) => c.eff / Math.max(0.5, c.eCost) - a.eff / Math.max(0.5, a.eCost));
    let rem = b.energy;
    let sum = 0;
    for (const x of sorted) {
      if (x.eCost <= rem) {
        rem -= x.eCost;
        sum += x.eff;
        if (sum >= needed) return true;
      }
    }
    return false;
  })();
  // V12 `op_pain` caps pride gain at `max` (4) in `ops` mode; `op_reap` ignores minions/turrets/copies; `op_order` resets once per turn (`!b.flags.again`).
  const opPainMax = isOps ? (CARDS.op_pain?.n?.max || 0) : 0;
  const opPainCapped = Boolean(opPainMax > 0 && (b.player?.st?.pride || 0) >= opPainMax);
  const hasNonMinionAlive = alive.some(e => !e.def?.minion && !e.def?.hang && !e.copy);
  const opOrderResetAvailable = !b.flags?.again;
  const hasPlayableOpPain =
    !opPainCapped && !H.cfg.godMode && b.hand.some(c => c.id === 'op_pain' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpReap =
    (hasNonMinionAlive || (hasMoreWaves && !isPurgeBoss)) &&
    b.hand.some(c => c.id === 'op_reap' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpFour = b.hand.some(c => c.id === 'op_four' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpFocus = b.hand.some(c => c.id === 'op_focus' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpTwin = b.hand.some(c => c.id === 'op_twin' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpSleeve = b.hand.some(c => c.id === 'op_sleeve' && c.urge == null && !c.neg && b.canPlay(c));
  const hasPlayableOpSelfDmg = b.hand.some(c => {
    if (c.urge != null || c.neg || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    return Boolean(d?.ops && ((d.n?.hp || 0) > 0 || d.id === 'op_both'));
  });
  const hasPlayableCheapAtkForOps = b.hand.some(c => {
    if (c.urge != null || c.neg || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || d.id === 'op_chain' || d.id === 'op_breath' || d.id === 'op_pop') return false;
    return (Number(b.cost(c)) || 0) <= 1;
  });
  const hasBigOpsAttackInHand = b.hand.some(c => {
    if (c.urge != null || c.neg || !b.canPlay(c)) return false;
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack') return false;
    if (d.id === 'op_order' || d.id === 'op_leech' || d.id === 'op_both' || d.id === 'op_heavy' || d.id === 'op_last' || d.id === 'op_vein' || d.id === 'op_breath') return true;
    if (d.id === 'op_exec' && alive.some(e => e.hp <= (e.maxHp || e.hp) / 2)) return true;
    if (d.id === 'op_back' && alive.some(e => e.move?.dmg == null)) return true;
    if (d.id === 'op_pop' && alive.some(e => (e.st?.vuln || 0) > 0)) return true;
    const st = getCardStats(b, c, d);
    return (st.dmg || 0) >= 14;
  });

  // In real-time battles (energy regens +1 every ~1.36s up to `maxEnergy + 2`), detect whether waiting 1 energy tick (~1.36s)
  // unlocks a higher-cost power (`op_four`/`d_effect`) or a higher dmg/E / lethal nuke (`op_heavy`/`op_order`/`lv_whale`) so we
  // don't burn scarce 1E on weak filler when not under imminent threat!
  let realtimeWaitingBig = null;
  if (isLiveBattle && !H.cfg.infEnergy && needBlock === 0 && !energyNearCap && b.energy > 0) {
    let waitPower = false;
    let waitCanKill = false;
    let waitBestDmgPerE = 0;
    for (const oc of b.hand) {
      if (oc.urge != null || oc.neg || helpers.isCardLocked(b, oc)) continue;
      const od = CARDS[oc.id];
      if (!od || od.type === 'junk' || od.fake || od.trade || od.kw?.includes('unplayable')) continue;
      const ocst = b.cost(oc);
      if (ocst === 'X') continue;
      const wCost = Number(ocst) || 0;
      const gap = wCost - b.energy;
      if (gap <= 0 || wCost > realtimeEnergyCap) continue;
      if (gap > 2 || (gap === 2 && od.id !== 'op_order' && od.type !== 'power')) continue;
      if (od.type === 'power') {
        if (od.id === 'op_pain' && (H.cfg.godMode || opPainCapped || !hasPlayableOpSelfDmg)) continue;
        if (od.id === 'op_reap' && (!hasNonMinionAlive || isPurgeBoss)) continue;
        if (od.id === 'op_four' && (b.player?.st?.four || 9) <= (oc.up && od.up?.v != null ? od.up.v : (od.n?.v || 4))) continue;
        if (od.id === 'st_diamond' && b.player?.st?.diamond) continue;
        waitPower = true;
      } else if (od.type === 'attack') {
        const nid = helpers.normCardId(od.id);
        if (nid === 'dk_highbeam' && !hasVulnEnemy) continue;
        if (od.id === 'gc' && junkCount <= 0) continue;
        if (od.id === 'x_ship' && handJunkCount <= 0) continue;
        const ost = getCardStats(b, oc, od);
        let bestEst = 0;
        for (const e of alive) {
          if (e.def?.ultra) continue;
          const est = helpers.estimateCardDamage(b, oc, od, ost, e, junkCount, ocst, handJunkCount);
          if (est > bestEst) bestEst = est;
          if (gap === 1 && !willEnemyRevive(b, e) && est >= e.hp + (e.block || 0) + (e.st?.shell || 0)) {
            waitCanKill = true;
          }
        }
        const totalEst = od.target === 'all' ? bestEst * Math.max(1, alive.filter(e => !e.def?.ultra).length) : bestEst;
        const dpe = totalEst / Math.max(1, wCost);
        if (dpe > waitBestDmgPerE) waitBestDmgPerE = dpe;
      }
    }
    if (waitPower || waitCanKill || waitBestDmgPerE >= 8.5) {
      realtimeWaitingBig = { waitPower, waitCanKill, waitBestDmgPerE };
    }
  }

  return {
    autoPlaysThisTurn,
    incomingDmg,
    allLiveIncomingDmg,
    minIncomingCd,
    isImminentFoe,
    realtimeEnergyCap,
    energyNearCap,
    energyAtCap,
    realtimeEvictCard,
    realtimeWaitingBig,
    playerHp,
    playerMaxHp,
    playerGold,
    curBlock,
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
    panicSellEndDmg,
    endTurnSelfDmg,
    hpReserve,
    needsMoreEnergy,
    hasPlayableAttack,
    hasPlayableUnsafe,
    hasPlayableRiir,
    hasPlayableMove,
    hasPlayableExhaust,
    hasPlayableBorrow,
    hasKeyboardMultiHit,
    hasUsb3Cost,
    hasPlayableBlock,
    hasNonHaltPlayable,
    playableNonJunkCount,
    hasDodgeFoe,
    hasThornsFoe,
    hasVueFoe,
    reactTriggerNext,
    bsodNearCap,
    hasBigAttackInHand,
    hasEchoAttackInHand,
    hasPlayableXPaste,
    hasN2AttackInHand,
    hasPreciousNginxCard,
    hasCheapProbe,
    hasRuleAtk,
    hasRuleSkill,
    hasRuleMany,
    hasRuleSave,
    ultraFoe,
    hasUltraFoe,
    soloUltra,
    nearUltraCoup,
    hasSmallShort,
    hasPlayableShort,
    hasPlayableSReport,
    hasPlayableTabBuff,
    unsplitCloneCrab,
    hasGradientFoe,
    gradientKillableNow,
    hasPlayableTempMaker,
    tempInHand,
    hasPlayableTempPayoff,
    craft,
    hasPlayableFlatCraftMaker,
    hasPlayableCraftMaker,
    hasPlayableCraftPayoff,
    hasHandDeck,
    hasPlayableConfuse,
    hasPlayableBeforeArmy,
    discardUpstreamEligible,
    hasVulnEnemy,
    allEnemiesVuln,
    hasUnrisenNonVulnZombie,
    lungeFoe,
    hasLungeFoe,
    canBreakLungeThisTurn,
    darkBiteCount,
    darkSlopCount,
    darkLight,
    isDarkSlay,
    hasAttackingZombie,
    latecomerNextTurn,
    isLastStand,
    isPurgeBoss,
    hasMoreWaves,
    hasFollowUpAttackAfter,
    hasPlayableFreeDraw,
    hasZeroCostInDeck,
    maxDiscardDsAtkCost,
    hasPlayable2CostDsAttackBeforeDistill,
    hasPlayableHighbeam,
    highbeamLightCost,
    hasPlayablePureVulnMaker,
    hasPlayableVulnMaker,
    hasLightSafeVulnMakerForHighbeam,
    hasCostlyCardInHand,
    hasPlayableDsPrice,
    hasPlayableDsThink,
    isCoopBattle,
    seatIncoming,
    aliveMates,
    fallenMate,
    anyMateNotEnded,
    weakestAllyMissingHp,
    totalTeamMissingHp,
    mateNeedsBlock,
    mateInLethalDanger,
    maxMateUnblockedDmg,
    mateHasDebuff,
    teamUnblockedDmg,
    hasTankCoverActive,
    tankSoakNeed,
    activeMateHasCover,
    mateWantsSpareBlock,
    mateMaxZeroDmg,
    hasPlayableSharedBond,
    hasPlayableZeroPower,
    hasPlayableBlockForSlam,
    hasPlayableSuiteDebuff,
    playerFlawCount,
    hasForgetActive,
    forgetThreatensBlock,
    hasPlayableSelfDmg,
    isCh3,
    isLiveBattle,
    fakeInHand,
    unplayableFakeInHand,
    fakeInAllPiles,
    hasPlayableDebunk,
    hasPlayableFakeImage,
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
    totalEnemyPride,
    flashLoanDebt,
    ch3LeverActive,
    lvStopCost,
    ch3DebunkUrgent,
    hasPlayableFakeConsumer,
    hasPlayableLiqMaker,
    cloneLoopAvailable,
    cloneLoopReady,
    canPay1IgniteCloneLoop,
    igniteCost,
    canForkIgniteLoop,
    hasPlayableLoopEnablerPower,
    cloneLoopDirectKill,
    cloneLoopActive,
    superLoopState,
    cloneForkSuperActive,
    hasReadyFreeSuperPayload,
    genIgniteCloneIdx,
    isOps,
    hitsThisTurn,
    fourReady,
    hasSirenFoe,
    urgentSirenFoe,
    hasFaithFoe,
    lawyerClauseFoe,
    sniperShootingFoe,
    sniperFlinchThreshold,
    canFlinchSniperThisTurn,
    opPainCapped,
    hasNonMinionAlive,
    opOrderResetAvailable,
    hasPlayableOpPain,
    hasPlayableOpReap,
    hasPlayableOpFour,
    hasPlayableOpFocus,
    hasPlayableOpTwin,
    hasPlayableOpSleeve,
    hasPlayableOpSelfDmg,
    hasPlayableCheapAtkForOps,
    hasBigOpsAttackInHand,
  };
}
