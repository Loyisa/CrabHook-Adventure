// Turn-level battlefield, hand, relic, and special-enemy context snapshot for Auto Battle scoring.

export function analyzeTurnContext(H, S, helpers, b, alive, autoPlaysThisTurn) {
  const { CARDS, STATE } = S;
  const { getCardStats, getEnemyThreat, countAllJunk, countHandShipJunk } = helpers;

  let incomingDmg = 0;
  for (const e of alive) incomingDmg += getEnemyThreat(b, e);

  const playerHp = b.player?.hp || 0;
  const playerMaxHp = b.player?.maxHp || 75;
  const playerGold = STATE?.run?.gold ?? b.run?.gold ?? 0;
  const curBlock = b.player?.block || 0;
  // `firewall` relic grants 6 free block at endTurn when player has 0 block — don't waste energy blocking <= 6 dmg!
  const firewallCovers = !!(b.has?.('firewall') && curBlock === 0 && incomingDmg > 0 && incomingDmg <= 6);
  const needBlock = H.cfg.godMode || firewallCovers ? 0 : Math.max(0, incomingDmg - curBlock);
  const totalEnemyHp = alive.reduce((s, e) => s + e.hp + (e.block || 0), 0);
  const junkCount = countAllJunk(b);
  const handJunkCount = countHandShipJunk(b);
  const hasShipInHand = b.hand.some(c => c.id === 'x_ship' && b.canPlay(c));
  const conflictCount = b.hand.filter(c => c.id === 'conflict').length;
  const leakInHand = b.has?.('bucket') ? 0 : b.hand.filter(c => c.id === 'leakmem').length;
  const debtInHand = b.hand.filter(c => c.id === 'debt').length;
  const endTurnSelfDmg = leakInHand * 2 + debtInHand * 3 + (b.player?.st?.nightly ? 2 : 0);
  const hpReserve = H.cfg.godMode ? 0 : (endTurnSelfDmg + Math.min(needBlock, 12) + 4);

  // Check whether extra energy from self-damaging `leak` can actually be spent this turn
  let otherPlayableCost = 0;
  let hasOtherDraw = false;
  for (const c of b.hand) {
    const d = CARDS[c.id];
    if (!d || d.id === 'leak' || d.id === 'node_modules' || d.id === 'ai_sorry' || d.id === 'ai_api' || d.kw?.includes('unplayable') || c.neg) continue;
    if (c.lock != null && b.enemies?.[c.lock]?.alive) continue; // Locked by `deadlock` -> unplayable this turn
    const cst = b.cost(c);
    if (cst === 'X') otherPlayableCost += Math.max(2, b.energy + 2);
    else otherPlayableCost += Number(cst) || 0;
    if (d.n?.draw) hasOtherDraw = true;
  }
  const needsMoreEnergy = otherPlayableCost > b.energy || hasOtherDraw;

  const hasPlayableAttack = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
    if (d.id === 'gc' && junkCount <= 0) return false;
    if (d.id === 'x_ship' && handJunkCount <= 0) return false;
    if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
    if (d.cost === 'X' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
    return true;
  });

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
  const unsplitCloneCrab = alive.filter(e => e.id === 'clonecrab').length < 3;
  const hasGradientFoe = alive.some(e => e.id === 'gradient');
  const gradientKillableNow = hasGradientFoe && b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return alive.some(
      e => e.id === 'gradient' && helpers.estimateCardDamage(b, c, d, st, e, junkCount, b.cost(c), handJunkCount) >= e.hp + (e.block || 0)
    );
  });
  const hasPlayableTempMaker = b.hand.some(c => (c.id === 'fork_fork' || c.id === 'fork_star' || c.id === 'fork_upstream') && b.canPlay(c));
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
  const discardUpstreamEligible = (b.discard || []).filter(c => {
    const d = CARDS[c.id];
    if (!d || d.type === 'junk' || d.id === 'fork_fork' || d.id === 'fork_upstream') return false;
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    return typeof baseC === 'number';
  }).length;

  const hasBigAttackInHand = b.hand.some(c => {
    const d = CARDS[c.id];
    if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
    const st = getCardStats(b, c, d);
    return (st.dmg || 0) >= 14;
  });
  const hasCheapProbe = hasNginxFirstCard && b.hand.some(c => {
    const d = CARDS[c.id];
    return d && d.type !== 'power' && !d.kw?.includes('exhaust') && d.rarity !== 'legendary' && d.rarity !== 'epic' && d.id !== 'd_todo' && d.id !== 'd_catch' && !c.neg && b.canPlay(c);
  });

  return {
    autoPlaysThisTurn,
    incomingDmg,
    playerHp,
    playerMaxHp,
    playerGold,
    curBlock,
    firewallCovers,
    needBlock,
    totalEnemyHp,
    junkCount,
    handJunkCount,
    hasShipInHand,
    conflictCount,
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
  };
}
