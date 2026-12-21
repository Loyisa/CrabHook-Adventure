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
  const endTurnSelfDmg = leakInHand * 2 + (b.player?.st?.nightly ? 2 : 0);
  const hpReserve = H.cfg.godMode ? 0 : (endTurnSelfDmg + Math.min(needBlock, 12) + 4);

  // Check whether extra energy from self-damaging `leak` can actually be spent this turn
  let otherPlayableCost = 0;
  let hasOtherDraw = false;
  for (const c of b.hand) {
    const d = CARDS[c.id];
    if (!d || d.id === 'leak' || d.id === 'node_modules' || d.id === 'ai_sorry' || d.id === 'ai_api' || d.kw?.includes('unplayable') || c.neg) continue;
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
  };
}
