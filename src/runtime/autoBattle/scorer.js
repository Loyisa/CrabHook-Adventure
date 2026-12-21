// Per-card legality guards, recoil/thorns survival simulation, and priority scoring.

export function evaluateCard(H, S, helpers, b, alive, ctx, card) {
  const { CARDS } = S;
  const {
    getCardStats,
    getEnemyThreat,
    willEnemyRevive,
    hasDeckCard,
    hasAnyRiirSource,
    hasAnySelfDmgSource,
    isSureOrAoe,
    canMissTarget,
    estimateCardDamage,
    pickBestTarget,
    getTransmuteTargetRank,
    pickSecondaryCard,
  } = helpers;

  const {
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
    hasPlayableConfuse,
    hasPlayableBeforeArmy,
    discardUpstreamEligible,
  } = ctx;

  const def = CARDS[card.id];
  if (!def || !b.canPlay(card)) return null;
  const baseId = def.pic || def.id;
  if (card.neg) return null; // Skip C++ negated attacks that heal enemies
  if (def.id === 'node_modules') return null; // Pure junk waste of energy
  if (def.id === 'ai_api') return null; // 1-cost junk exhaust; skip unless user manually wants it
  if (def.id === 'ai_sorry' && (b.hand.length < 7 || hasShipInHand || conflictCount > 0)) return null;
  if (baseId === 'gc' && junkCount <= 0) return null; // GC does literally 0 damage with 0 junk across all piles
  if (def.id === 'x_ship' && handJunkCount <= 0) return null; // x_ship deals 0 damage with 0 junk in hand
  if (def.id === 'x_short' && (b.hand.length > 3 || b.player?.st?.focus)) return null; // x_short requires hand.length - 1 < 3
  if (def.id === 'x_reset' && (b.hand.length <= 2 || b.hand.some(c => c.id === 'd_todo' || c.id === 'd_catch' || c.id === 'nullptr'))) return null;
  if (def.id === 'x_heal' && playerHp >= playerMaxHp) return null; // Don't burn 1-use exhaust heal at full HP!
  // Chapter 2 conditional skips: shorting cards outside Ultraman fight, s_report with 0 hype, fork_upstream with 0 eligible discard
  if (def.rarity === 'short' && def.id !== 's_plug' && !hasUltraFoe) return null;
  if (def.id === 's_report' && !(ultraFoe?.st?.hype > 0)) return null;

  const stats = getCardStats(b, card, def);
  // Don't downgrade an already `s_audit`-boosted 12%/turn `s_prompt` burn back down to 6%/turn!
  if (def.id === 's_prompt' && (ultraFoe?.st?.burnv || 0) >= 2 && (b.flags?.burnPct || 0) > (stats.pct || 6) && !b.player?.st?.audit) {
    return null;
  }
  // Against solo HP-immune Ultraman: skip pure attack cards that provide no block/draw/energy
  if (soloUltra && def.type === 'attack' && !(stats.block > 0) && !(stats.draw > 0) && !(stats.en > 0)) {
    return null;
  }
  // Pure draw cards (zero_cost/baozi/x_dump/d_npm/star_tok/fork_upstream): don't waste when hand is already full (10 max)
  const freeHandSlots = Math.max(0, 10 - (b.hand.length - 1));
  if (def.id === 'fork_upstream' && (discardUpstreamEligible <= 0 || freeHandSlots <= 0)) return null;
  if (
    (baseId === 'zero_cost' || baseId === 'baozi' || def.id === 'x_dump' || def.id === 'd_npm') &&
    freeHandSlots < 2
  ) {
    return null;
  }
  const rawCost = b.cost(card);
  // X-cost cards (e.g. `fearless`, `s_prompt`) deal 0 hits when top-left cost is 0 (`card.free`) or energy is 0!
  if (def.cost === 'X' && (rawCost !== 'X' || b.energy <= 0)) return null;
  if (def.id === 'static_life' && b.player?.st?.static_life) return null;
  if (def.id === 'x_runs' && b.player?.st?.runs) return null;
  if (def.id === 'martyr' && !hasAnyRiirSource(b)) return null; // Zero RIIR/consensus in deck -> martyr does nothing!
  if (def.id === 'own_system' && !hasDeckCard(b, (_c, d) => d.kw?.includes('move'))) return null;
  if (def.id === 'arcmutex' && !hasDeckCard(b, (_c, d) => d.kw?.includes('borrow'))) return null;
  if (def.id === 'pain' && (H.cfg.godMode || !hasAnySelfDmgSource(b))) return null;
  const costNum = rawCost === 'X' ? b.energy : (Number(rawCost) || 0);

  // Total immediate self-HP loss BEFORE/DURING card execution (conflict + unsafe + unwrap + Hard Mode bugs + Chapter 2 `cite` rules)
  const bugs = card.bugs || [];
  const hasJsonBug = bugs.includes('json');
  const hasHaltBug = bugs.includes('halt');
  const conflictPenalty = def.id === 'conflict' ? 0 : conflictCount;
  const preDamageSelfHp = conflictPenalty + (def.kw?.includes('unsafe') ? (stats.hp || 0) : 0);
  const citeRuleSelfHp =
    (hasRuleAtk && def.type === 'attack' ? 2 : 0) +
    (hasRuleSkill && def.type === 'skill' ? 2 : 0) +
    (hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
  const bugPostSelfHp =
    (bugs.includes('blood') ? 4 : 0) +
    (bugs.includes('token') && playerGold < 3 ? 3 : 0);
  const postDamageSelfHp = (baseId === 'unwrap' ? (stats.self || 0) : 0) + bugPostSelfHp + citeRuleSelfHp;
  const selfHpCost = preDamageSelfHp + postDamageSelfHp;

  // Absolute no-suicide guard: `conflict` and `unsafe` loseHp execute BEFORE card damage!
  if (!H.cfg.godMode && preDamageSelfHp > 0 && playerHp <= preDamageSelfHp) return null;
  if (!H.cfg.godMode && baseId === 'unwrap' && playerHp <= selfHpCost) return null;

  // Never play pointless or dangerous self-bleed buffs (`leak`, `nightly`, `transmute`) when !godMode
  if (!H.cfg.godMode) {
    if (def.id === 'leak' && (H.cfg.infEnergy || !needsMoreEnergy)) return null;
    if (
      def.id === 'nightly' &&
      (H.cfg.infEnergy ||
        totalEnemyHp <= 30 ||
        playerHp <= Math.max(24, Math.floor(playerMaxHp * 0.4)) ||
        ((b.player?.st?.nightly || 0) >= 1 && playerHp <= Math.floor(playerMaxHp * 0.65)))
    ) {
      return null;
    }
    if (def.id === 'transmute' && playerHp <= Math.max(15, selfHpCost + hpReserve + 4)) return null;
  }

  let pickUid = null;
  if (def.pick) {
    pickUid = pickSecondaryCard(b, card, def);
    if (pickUid == null) return null;
  }

  const targetIdx = pickBestTarget(b, card, def, stats, alive, junkCount, rawCost, handJunkCount);
  const targetObj = targetIdx >= 0 ? b.enemies[targetIdx] : alive[0];

  // Skip conditional cards whose prerequisite is unmet (would deal 0 / waste exhaust)
  if (def.id === 'bench' && !(targetObj?.st?.riir > 0)) return null;
  if (def.id === 'd_quit' && Math.max(...alive.map(e => getEnemyThreat(b, e))) <= 0) return null;
  if (def.id === 'inj_roleplay' && costNum > 0 && Math.max(...alive.map(e => getEnemyThreat(b, e))) <= 0) return null;

  // Pre-compute offense lethal, shell-crack stuns (`indie`/`wrapper`), `loopagent` 15-dmg reset, `deadlock` unlock & `mate` rage, and exact recoil!
  let totalDmg = 0;
  let killsThreat = false;
  let killsAll = false;
  let killedThreatDmg = 0;
  let mateRageExtraDmg = 0;
  let killsLastCite = false;
  let unlocksDeadlockCard = false;
  let cracksIndieShell = false;
  let cracksWrapperShell = false;
  let resetsLoopAgent = false;
  let preventsCloneSplit = false;
  let benchFinishesTarget = false;
  let recoilRaw = 0;
  let deathBlastRaw = 0;
  const aliveCites = alive.filter(e => e.id === 'cite');
  const playerBlock = b.player?.block || 0;
  const targetCanMiss = canMissTarget(def, targetObj);
  const cardPlayTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
  // Number of separate `hit()` / `hitAll()` calls that each trigger `e.st.thorns` once!
  const thornsHitsPerFoe =
    baseId === 'gc'
      ? junkCount * cardPlayTriggers
      : def.id === 'x_ship'
        ? handJunkCount * cardPlayTriggers
        : def.id === 'fork_army'
          ? (stats.times || 1) * cardPlayTriggers
          : rawCost === 'X'
            ? Math.max(0, b.energy) * cardPlayTriggers
            : cardPlayTriggers;
  const addMateRage = deadEnemy => {
    const mateId = deadEnemy?.def?.mate;
    if (!mateId) return;
    const mate = alive.find(m => m !== deadEnemy && m.id === mateId);
    if (!mate || mate.st?.inject) return;
    const mv = mate.move;
    if (mv?.dmg == null) return;
    const rawTimes = typeof mv.times === 'function' ? mv.times(b, mate) : (mv.times || 1);
    const effTimes = Math.max(0, Math.max(1, rawTimes) - (mate.st?.confuse || 0));
    if (effTimes > 0) mateRageExtraDmg += 3 * effTimes;
  };
  if (!hasJsonBug) {
    if (def.target === 'all' && (stats.dmg != null || baseId === 'gc')) {
      let deadCnt = 0;
      let deadCites = 0;
      const deadSet = new Set();
      for (const e of alive) {
        const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount);
        totalDmg += d;
        if (e.st?.thorns && d > 0) recoilRaw += e.st.thorns * thornsHitsPerFoe;
        if (e.id === 'redis' && !e.hole && e.block > 0 && d >= e.block) recoilRaw += 8;
        if (!e.def?.ultra && d >= e.hp + (e.block || 0) + (e.st?.shell || 0)) {
          if (!willEnemyRevive(e)) {
            deadCnt++;
            deadSet.add(e);
            if (e.id === 'cite') deadCites++;
            if (e.id === 'c') deathBlastRaw += 10;
            if ((b.hand || []).some(c => c.lock === e.i)) unlocksDeadlockCard = true;
            const th = getEnemyThreat(b, e);
            if (th > 0) { killsThreat = true; killedThreatDmg += th; }
          }
        } else {
          if (e.id === 'indie' && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksIndieShell = true;
            killedThreatDmg += getEnemyThreat(b, e);
          }
          if (e.id === 'wrapper' && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksWrapperShell = true;
          }
          if (e.id === 'loopagent' && (e.st?.loopn || 1) >= 2) {
            const hpDmg = Math.max(0, d - (e.block || 0));
            if ((e.took || 0) + hpDmg >= 15) {
              resetsLoopAgent = true;
              if (e.key === 'sorry') killedThreatDmg += 3 * ((e.st.loopn || 1) - 1);
            }
          }
        }
      }
      for (const e of deadSet) {
        if (e.def?.mate) {
          const mate = alive.find(m => !deadSet.has(m) && m.id === e.def.mate);
          if (mate) addMateRage(e);
        }
      }
      if (aliveCites.length > 0 && deadCites >= aliveCites.length) killsLastCite = true;
      if (deadCnt >= alive.length) killsAll = true;
    } else if (def.type === 'attack' || stats.dmg != null || baseId === 'bench') {
      totalDmg = estimateCardDamage(b, card, def, stats, targetObj, junkCount, rawCost, handJunkCount);
      if (targetObj?.st?.thorns && totalDmg > 0) {
        recoilRaw += targetObj.st.thorns * thornsHitsPerFoe;
      }
      if (targetObj?.id === 'redis' && !targetObj.hole && targetObj.block > 0 && def.id !== 'fork_alt' && totalDmg >= targetObj.block) {
        recoilRaw += 8;
      }
      const effHp = baseId === 'd_important' ? (targetObj?.hp || 0) : ((targetObj?.hp || 0) + (targetObj?.block || 0) + (targetObj?.st?.shell || 0));
      if (targetObj && !targetObj.def?.ultra && !targetCanMiss && totalDmg >= effHp) {
        if (!willEnemyRevive(targetObj)) {
          if (targetObj.id === 'c') deathBlastRaw += 10;
          if (targetObj.id === 'cite' && aliveCites.length === 1) killsLastCite = true;
          if ((b.hand || []).some(c => c.lock === targetObj.i)) unlocksDeadlockCard = true;
          const th = getEnemyThreat(b, targetObj);
          if (th > 0) { killsThreat = true; killedThreatDmg += th; }
          if (alive.length === 1 || alive.every(e => e === targetObj || e.def?.minion)) killsAll = true;
          else addMateRage(targetObj);
        }
      } else if (targetObj && !targetCanMiss) {
        if (targetObj.id === 'indie' && targetObj.st?.shell > 0 && (def.id === 'fork_alt' || totalDmg >= (targetObj.block || 0) + targetObj.st.shell)) {
          cracksIndieShell = true;
          killedThreatDmg += getEnemyThreat(b, targetObj);
        }
        if (targetObj.id === 'wrapper' && targetObj.st?.shell > 0 && (def.id === 'fork_alt' || totalDmg >= (targetObj.block || 0) + targetObj.st.shell)) {
          cracksWrapperShell = true;
        }
        if (targetObj.id === 'loopagent' && (targetObj.st?.loopn || 1) >= 2) {
          const hpDmg = Math.max(0, totalDmg - (targetObj.block || 0));
          if ((targetObj.took || 0) + hpDmg >= 15) {
            resetsLoopAgent = true;
            if (targetObj.key === 'sorry') killedThreatDmg += 3 * ((targetObj.st.loopn || 1) - 1);
          }
        }
        if (targetObj.id === 'clonecrab' && unsplitCloneCrab && targetObj.hp >= 6 && (stats.times || 1) === 1) {
          const hpAfter = targetObj.hp - Math.max(0, totalDmg - (targetObj.block || 0));
          if (hpAfter < 6) preventsCloneSplit = true;
        }
      }
      // For `bench`: also check if `bench` dmg + post-halving end-of-turn raw RIIR tick finishes the target this turn!
      if (def.id === 'bench' && targetObj && !willEnemyRevive(targetObj)) {
        let remRiir = targetObj.st?.riir || 0;
        const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
        for (let i = 0; i < triggers; i++) remRiir = Math.floor(remRiir / 2);
        const hpAfterHit = targetObj.hp - Math.max(0, totalDmg - (targetObj.block || 0));
        if (hpAfterHit <= remRiir) {
          benchFinishesTarget = true;
          const th = getEnemyThreat(b, targetObj);
          if (th > 0) killsThreat = true;
        }
      }
    }
  }

  // Preserve RIIR stacks on healthy enemies:
  // 1) Never detonate `bench` early while playable RIIR-stacking cards remain (unless `bench` already finishes the battle now).
  // 2) Never halve low/medium RIIR stacks on a healthy enemy just for spare energy — let RIIR keep ticking & stacking!
  if (def.id === 'bench' && targetObj) {
    const curRiir = targetObj.st?.riir || 0;
    const finishesNow = killsAll || benchFinishesTarget;
    if (!killsAll && hasPlayableRiir) return null;
    if (!finishesNow) {
      const effMul = (stats.mul || 2) * (targetObj.st?.vuln ? 1.5 : 1) * (b.player?.st?.macro ? 1.5 : 1);
      const bigStack = effMul >= 3 ? curRiir >= 12 : curRiir >= 18;
      const bigChunk = totalDmg >= (targetObj.hp + (targetObj.block || 0)) * (effMul >= 3 ? 0.55 : 0.65);
      if (!bigStack && !bigChunk) return null;
    }
  }

  // Compute exact end-of-turn HP survival including thorns eating Block before enemy attacks land!
  const reactRaw = reactTriggerNext && !killsAll ? 2 : 0;
  const flatBlockableRecoil = recoilRaw + deathBlastRaw + reactRaw;
  const passiveCardBlock =
    (def.kw?.includes('move') ? (b.player?.st?.own_system || 0) : 0) +
    (card.temp && b.has?.('gpl') ? 2 : 0) +
    (b.has?.('lambda') && costNum >= 2 ? 4 : 0) +
    (b.has?.('dongle') && b.playedThisTurn === 2 ? 5 : 0);
  const cardBlockNow =
    passiveCardBlock +
    (hasJsonBug
      ? 0
      : (stats.block || 0) +
        (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
        (def.id === 'x_same' ? (targetObj?.block || 0) : 0));
  const cardHealNow = hasJsonBug ? 0 : (stats.heal || 0);
  const totalBlockPool = playerBlock + cardBlockNow;
  const blockAfterRecoil = Math.max(0, totalBlockPool - flatBlockableRecoil);
  const overflowRecoilHp = Math.max(0, flatBlockableRecoil - totalBlockPool);
  // `cite.death` calls `uncite()` BEFORE `this.rules(i)` executes! So killing the last `cite` incurs 0 rule HP loss!
  const effectiveCiteRuleHp = killsLastCite ? 0 : citeRuleSelfHp;
  const effectivePostSelfHp = postDamageSelfHp - citeRuleSelfHp + effectiveCiteRuleHp;
  const effectiveSelfHpCost = preDamageSelfHp + effectivePostSelfHp;
  const hpAfterCard = Math.min(playerMaxHp, playerHp - preDamageSelfHp - effectivePostSelfHp - overflowRecoilHp + cardHealNow);

  // Estimate how much additional block can still be played with remaining energy after this card
  let maxExtraBlockAfter = 0;
  const remEnergyAfter = Math.max(0, b.energy - costNum);
  if (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0) {
    let energyBudget = remEnergyAfter;
    const otherBlocks = [];
    for (const oc of b.hand) {
      if (oc === card || oc.neg || oc.bugs?.includes('json')) continue;
      const od = CARDS[oc.id];
      if (!od || !b.canPlay(oc)) continue;
      const ost = getCardStats(b, oc, od);
      const ob = (ost.block || 0) + (od.id === 'matching' && b.anyAttack?.() ? (ost.b2 || 0) : 0);
      if (ob <= 0) continue;
      const ocst = b.cost(oc);
      const ocNum = ocst === 'X' ? 0 : (Number(ocst) || 0);
      if (ocNum <= energyBudget) otherBlocks.push({ ob, ocNum });
    }
    otherBlocks.sort((a, c) => c.ob / Math.max(0.5, c.ocNum) - a.ob / Math.max(0.5, a.ocNum));
    for (const { ob, ocNum } of otherBlocks) {
      if (ocNum <= energyBudget) {
        maxExtraBlockAfter += ob;
        energyBudget -= ocNum;
      }
    }
    if (b.has?.('coroutine') && energyBudget > 0) maxExtraBlockAfter += energyBudget * 4;
  }

  const remIncoming = killsAll ? 0 : Math.max(0, incomingDmg - killedThreatDmg) + mateRageExtraDmg;
  const projectedBlockAtEnd = blockAfterRecoil + maxExtraBlockAfter;
  const fwEndBlock = b.has?.('firewall') && projectedBlockAtEnd === 0 ? 6 : 0;
  const ruleSaveAfter = hasRuleSave && !killsAll && !killsLastCite ? remEnergyAfter * 3 : 0;
  const ruleSaveBase = hasRuleSave ? Math.max(0, b.energy) * 3 : 0;
  const projectedEndDmg = killsAll
    ? 0
    : endTurnSelfDmg + ruleSaveAfter + Math.max(0, remIncoming - (projectedBlockAtEnd + fwEndBlock));
  const projectedHpAfterTurn = hpAfterCard - projectedEndDmg;
  const baselineFw = b.has?.('firewall') && playerBlock === 0 ? 6 : 0;
  const baselineProjectedHp = playerHp - endTurnSelfDmg - ruleSaveBase - Math.max(0, incomingDmg - (playerBlock + baselineFw));

  // Strict anti-suicide checks (when !godMode):
  // 1) Never die during card execution (e.g. `c` core-dumped blast fires BEFORE `checkWin()`, `thorns` fires on hit!)
  if (!H.cfg.godMode && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0) && hpAfterCard <= 0) return null;
  // 2) Never let self-damage OR thorns/redis/react recoil leave projected post-turn HP in lethal/critical range (<= 4),
  //    EXCEPT when this card genuinely saves you from death (`projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp`)!
  if (!H.cfg.godMode && !killsAll && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0)) {
    const savesLife = projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp;
    if (projectedHpAfterTurn <= 4 && !savesLife) return null;
    if (effectiveSelfHpCost > 0 && !(savesLife && baselineProjectedHp <= 0) && playerHp <= effectiveSelfHpCost + hpReserve) return null;
  }

  let score = 0;

  // Priority specials
  if (def.id === 'd_todo') {
    score = 10000;
  } else if (def.id === 'd_catch') {
    if (b.enemies[0]?.key === 'free' && !b.player?.st?.catcher) score = 9000;
    else if (!H.cfg.godMode && !b.player?.st?.catcher && needBlock >= 15) score = 260 + needBlock * 4;
    else score = -10;
  } else if (def.id === 's_plug' && ultraFoe?.key === 'raise') {
    score = 1200; // Immediately unplug Ultraman's +15% fundraising!
  } else if (def.id === 'inj_system' && targetObj?.id === 'agent' && !targetObj.st?.inject) {
    score = 1100; // Rewrite Agent's CLAUDE.md: removes 50% dmg reduction & turns Agent's attacks/tools on itself!
  } else if (def.id === 'conflict') {
    score = H.cfg.godMode ? -10 : 800;
  } else if (def.id === 'ai_sorry') {
    score = 12; // Only reached when hand >= 7 and no x_ship/conflict: clears hand space for 0 energy
  } else {
    // Free / net-positive energy & draw engines (play before spending energy on attacks)
    const immediateEn = def.id === 'later' ? 0 : (stats.en || 0);
    if (immediateEn > costNum) score += 650 + immediateEn * 35;
    if (def.id === 'later') score += costNum === 0 ? 150 : 95;

    const rawDraw =
      (baseId === 'matching' && b.anyAttack?.() ? 0 : (stats.draw || 0)) +
      (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0);
    const effectiveDraw = Math.min(rawDraw, freeHandSlots);
    if (effectiveDraw && costNum === 0) score += 620 + effectiveDraw * 25;
    else if (effectiveDraw) score += effectiveDraw * 22;

    // Synergy powers & setup buffs
    const macroActive = !!b.player?.st?.macro;
    if (baseId === 'deprecated' && hasPlayableAttack && !macroActive && !hasKeyboardMultiHit) score += 660;
    if (def.id === 'inj_tokens' && (hasPlayableAttack || needBlock > 0)) score += 650;
    if (def.id === 'x_mock') score += (hasPlayableAttack || needBlock > 0) ? 655 : 120;
    if (def.id === 'martyr') {
      if (hasPlayableRiir) score += 850; // Always play BEFORE `online` / `flyer` / `riir` / `issues` / `sermon` even vs e404!
      else if ((b.player?.st?.consensus || 0) > 0) score += 110; // Buffs every turn's consensus AoE RIIR
    }
    if (def.id === 'own_system' && hasPlayableMove) score += 740;
    if (def.id === 'arcmutex' && hasPlayableBorrow) score += 740;
    if (def.id === 'macro') score += hasPlayableAttack ? 625 : 35;
    if (def.id === 'x_paste') score += 590;
    if (def.id === 'x_jit' && hasPlayableAttack) score += 580;
    if (def.id === 'x_short') score += hasPlayableAttack ? 570 : 40;
    if (def.id === 'd_btw' || def.id === 'x_readme') score += hasPlayableAttack ? 560 : 150;
    if (def.id === 'd_kubectl' || def.id === 'x_scale') score += (needBlock > 0 || totalEnemyHp > 20) ? 190 : 90;
    if (def.id === 'x_reset') {
      score += b.hand.length >= 3 && b.energy <= costNum + 1 ? 140 : 25;
    }

    // Chapter 2 Ultraman shorting cards (`s_*`)
    if (def.id === 's_audit') {
      // Save `s_audit` 2x for AFTER the 15% board-coup bounce if a smaller shorting card can pop the coup first!
      score += hasPlayableShort ? (hasSmallShort ? 80 : 750) : 25;
    } else if (def.id === 's_lawsuit') {
      score += 480;
    } else if (def.id === 's_report') {
      const hype = ultraFoe?.st?.hype || 0;
      const saveForPostCoup = hasSmallShort && hype >= 4 && !b.player?.st?.audit;
      score += saveForPostCoup ? 120 : (320 + hype * 55 + (b.player?.st?.audit ? 180 : 0));
    } else if (def.id === 's_open') {
      const wantPopCoup = hasSmallShort && (ultraFoe?.st?.hype || 0) < 4;
      score += 360 + (b.player?.st?.audit ? 140 : 0) + (wantPopCoup ? 120 : 0) - (hasPlayableSReport && !wantPopCoup ? 260 : 0);
    } else if (def.id === 's_gpu') {
      score += 370 + (b.player?.st?.audit ? 140 : 0) + (hasSmallShort ? 130 : 0);
    } else if (def.id === 's_exodus') {
      score += 340 + (b.player?.st?.audit ? 120 : 0) + (hasSmallShort ? 150 : 0);
    } else if (def.id === 's_prompt') {
      score += (hasSmallShort && !b.player?.st?.audit ? 140 : 280) + b.energy * 65 + (b.player?.st?.audit ? 190 : 0);
    }

    // Chapter 2 Tab / Hand / Fork / Inject setup & synergies
    if (def.id === 'tab_copilot') score += 680;
    if (def.id === 'tab_agent') score += 660;
    if (def.id === 'tab_prompt') score += 220;
    if (def.id === 'hand_offline') score += 350;
    else if (def.id === 'hand_artisan' || def.id === 'hand_focus') score += 260;
    if (stats.craft) score += stats.craft * 35;
    if (def.id === 'hand_masterpiece' && craft >= 1 && !hasPlayableFlatCraftMaker) {
      // Doubles craft (e.g. 2 -> 4 unlocks `hand_kata` 3rd hit!)
      score += craft * 45 + (craft < 3 && craft * 2 >= 3 ? 160 : 0);
    }
    if (def.id === 'fork_fork') score += H.cfg.infEnergy && autoPlaysThisTurn >= 10 ? -20 : 610;
    if (def.id === 'fork_upstream') score += 320;
    if (def.id === 'fork_star') score += 110;
    if (def.id === 'fork_pr' && tempInHand > 0 && !hasPlayableTempMaker) score += tempInHand * 95;
    if (def.id === 'fork_mirror' && tempInHand > 0 && !hasPlayableTempMaker && (needBlock > 0 || tempInHand >= 2)) score += tempInHand * 80;
    if (def.id === 'fork_alt') {
      if ((targetObj?.st?.shell || 0) > 0) score += 380;
      if ((targetObj?.block || 0) >= 10) score += targetObj.block * 4;
    }
    if (def.id === 'inj_roleplay') {
      const th = getEnemyThreat(b, targetObj);
      if (th > 0) score += 280 + th * 8;
    }
    if (stats.confuse) {
      score += (incomingDmg > 0 ? 180 : 45) * stats.confuse + (incomingDmg > 0 && def.target === 'all' && alive.length >= 2 ? 90 : 0);
    }
    if (stats.err) {
      if (incomingDmg > 0) score += 65 * stats.err;
      if (targetObj?.id === 'viberust' || targetObj?.def?.dazes) score += 160; // 15% maxHP self-panic + dazed skip!
    }

    // Powers (high long-term value, especially early in battle)
    if (def.type === 'power') {
      if (def.id === 'pain' && H.cfg.godMode) {
        score += 10;
      } else {
        score += totalEnemyHp > 25 ? 165 : 70;
        if (def.id === 'static_life' || def.id === 'd_effect' || def.id === 'consensus' || def.id === 'x_jit' || def.id === 'fork_community' || def.id === 'inj_chain') score += 45;
      }
    }

    // Defense (prioritized when enemy incoming damage exceeds current block; `json` bug delays block to next turn)
    const baseBlock =
      passiveCardBlock +
      (stats.block || 0) +
      (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
      (def.id === 'x_same' ? (targetObj?.block || 0) : 0);
    const blockGain = hasJsonBug ? passiveCardBlock : baseBlock;
    // Copy a large enemy shield with `x_same` BEFORE attacks break it!
    if (def.id === 'x_same' && needBlock > 0 && (targetObj?.block || 0) >= 8) {
      score += 120;
    }
    if (def.id === 'd_quit') {
      const maxThreat = Math.max(...alive.map(e => getEnemyThreat(b, e)));
      score += !H.cfg.godMode && maxThreat > 0 ? 150 + maxThreat * 5 : 15;
    }
    if (def.id === 'd_reboot') {
      const maxPride = Math.max(...alive.map(e => e.st?.pride || 0));
      score += maxPride > 0 ? 120 + maxPride * 15 : 25;
    }
    if (blockGain > 0) {
      if (needBlock > 0) {
        // If `coroutine` relic gives 4 block per unspent energy, small block cards (<= 5) that cost energy add little extra block
        const corVal = b.has?.('coroutine') && costNum > 0 ? costNum * 4 : 0;
        const netBlock = Math.max(0, blockGain - corVal);
        if (corVal > 0 && netBlock <= 1 && needBlock <= b.energy * 4) {
          score += 10;
        } else {
          score += 110 + Math.min(blockGain, needBlock + 4) * 5;
          if (hasThornsFoe && !H.cfg.godMode) score += 90; // Block early vs spiky foes so thorns don't chip HP!
        }
      } else if (hasThornsFoe && !H.cfg.godMode && hasPlayableAttack && curBlock < 6) {
        // Put up a shield BEFORE attacking a thorns enemy even when enemy isn't attacking -> absorbs thorns cleanly!
        score += 120 + Math.min(blockGain, 8) * 4;
      } else if (hasVueFoe && totalDmg === 0) {
        score -= 60; // Don't feed free half-block to `vuejs` when we don't need block!
      } else if (firewallCovers && totalDmg === 0) {
        score -= 40; // Don't break `firewall`'s free 6 block with a tiny block card
      } else if (H.cfg.infEnergy && (b.player?.block || 0) >= 200) {
        score -= 50; // Avoid infinite block looping under Infinite Energy
      } else {
        score += blockGain * 1.5;
      }
    } else if (hasJsonBug && baseBlock > 0) {
      score += baseBlock * 1.2; // Delayed block still helps next turn, just not urgent this turn
    }
    if (stats.heal && playerHp < playerMaxHp) {
      const effectiveHeal = Math.min(stats.heal, playerMaxHp - playerHp);
      score += (def.id === 'x_heal' && effectiveHeal < 4 ? 10 : 80) + effectiveHeal * 6;
    }
    if (stats.weak && needBlock > 0) score += 65;
    if (stats.down && incomingDmg > 0) score += 75;

    // Offense & RIIR
    if (killsAll) score += 3000;
    else if (killsThreat) score += 320;
    if (totalDmg > 0) {
      const denom = Math.max(0.5, costNum);
      score += (totalDmg / denom) * 4.5 + totalDmg * 0.6;
    } else if (hasJsonBug && stats.dmg != null) {
      score += (b.outgoing(stats.dmg) / Math.max(0.5, costNum)) * 2.5;
    }
    // Pure ordering helper (clamps positive scores to >= 1 so valid cards are NEVER accidentally dropped!)
    const delayScore = pen => { if (score > 0) score = Math.max(1, score - pen); };

    // When `macro` is active (next attack hits 2x), avoid letting weak attacks steal it from a big nuke!
    if (macroActive && def.type === 'attack' && hasBigAttackInHand && !killsAll && (stats.dmg || 0) <= 10 && (stats.times || 1) === 1) {
      delayScore(220);
    }
    // `d_select` scales with hand size: fire while hand is full!
    if (def.id === 'd_select' && b.hand.length >= 4) score += 180;
    // `d_rm` exhausts a random card in hand: prefer playing other good cards first unless `d_rm` finishes the battle!
    if (def.id === 'd_rm' && !killsAll && playableNonJunkCount >= 3) delayScore(110);
    // `fearless` drains ALL remaining energy: let urgent block cards play first if enemy is attacking!
    if (rawCost === 'X' && !killsAll && hasPlayableBlock) delayScore(160);
    // Against `e404` (dodge): strongly prefer 100%-accurate sure/AoE/RIIR cards, and never waste `macro` on a 50% miss!
    if (hasDodgeFoe) {
      if (isSureOrAoe(def) && totalDmg > 0) {
        score += 160;
        if (b.player?.st?.macro && def.type === 'attack') score += 150;
      } else if (targetCanMiss) {
        delayScore(b.player?.st?.macro ? 120 : 25);
      }
      if (stats.riir) score += 130;
    }
    // Against `svelte` (slim caps 1st hit to 1) or 1-HP `trial` taunt minion: peel with a cheap/weak card before throwing a nuke or wasting `fork_alt`!
    if (def.id === 'fork_alt' && targetObj?.def?.taunt && alive.some(e => (e.st?.shell || 0) >= 8 || (e.block || 0) >= 10) && playableNonJunkCount >= 2) {
      delayScore(240);
    }
    if ((targetObj?.slim || (targetObj?.def?.taunt && targetObj.hp <= 2)) && def.type === 'attack' && hasBigAttackInHand) {
      if (costNum <= 1 && ((stats.times || 1) > 1 || (stats.dmg || 0) <= 10)) score += 150;
      else if ((stats.dmg || 0) >= 14 && (stats.times || 1) === 1) delayScore(120);
    }
    // Chapter 2 special enemy payoffs:
    if (unlocksDeadlockCard) score += 160;    // Killing `deadlock` immediately unlocks a card in hand this turn!
    if (cracksIndieShell) score += 420;       // Cracking `indie` shell STUNS him and cancels his entire attack!
    if (cracksWrapperShell) score += 180;     // Cracking `wrapper` shell gives -3 pride & permanent 1.5x dmg!
    if (resetsLoopAgent) score += 160;        // Dealing >=15 dmg to `loopagent` resets `loopn -> 1` immediately!
    if (preventsCloneSplit) score += 180;     // Dropping `clonecrab` below 6 HP prevents `.clone()` split!
    if (killsLastCite && (hasRuleAtk || hasRuleSkill || hasRuleMany || hasRuleSave)) score += 140;

    // Against unsplit `clonecrab` (splits in half when damaged if hp >= 6): avoid tiny chip hits & multi-hit double-splits!
    if (targetObj?.id === 'clonecrab' && unsplitCloneCrab && def.type === 'attack' && !killsAll && !killsThreat && !preventsCloneSplit) {
      if ((stats.times || 1) >= 2) delayScore(120);
      else if (hasBigAttackInHand && (stats.dmg || 0) <= 10) delayScore(110);
    }
    // Against `gradient` (gains +2 block on every `skill`): don't break lethal on `gradient` with a non-urgent skill!
    if (hasGradientFoe && def.type === 'skill' && !killsAll) {
      if (gradientKillableNow && needBlock === 0 && !stats.en) delayScore(220);
      else if (blockGain === 0 && !stats.draw && !stats.en && !stats.confuse && !stats.riir) score -= 25;
    }
    // Against `loopagent` ramping damage (resets at 15 total dmg taken): focus burst when loopn >= 2
    if (targetObj?.id === 'loopagent' && (targetObj.st?.loopn || 1) >= 2 && totalDmg > 0) {
      score += 40;
    }
    // Against `cite` `rule_save` (-3 HP per unspent energy at end of turn): favor spending remaining energy safely!
    if (hasRuleSave && !H.cfg.godMode && costNum > 0 && score > 0) {
      score += costNum * 50;
    }
    // Against `mysql` charging `s1`/`s2` (interrupts 30-dmg query at 26 dmg): slight burst focus
    if (targetObj?.id === 'mysql' && (targetObj.key === 's1' || targetObj.key === 's2') && totalDmg > 0) {
      score += 45;
    }
    // Against `nginx` 502 (33% cancel on 1st card): probe with a non-precious card before key exhaust/power/legendary cards
    if (hasCheapProbe && (def.type === 'power' || def.kw?.includes('exhaust') || def.rarity === 'legendary' || def.rarity === 'epic') && !killsAll) {
      delayScore(140);
    }
    // Against `bsod` at >=96% progress: skip low-value fluff that triggers 36-dmg BSOD when unblocked
    if (bsodNearCap && !killsAll && !H.cfg.godMode && blockGain === 0 && score < 55 && playerBlock < 36) {
      score = -10;
    }
    // Against `react` `useEffect` (heals 3 + pings 2 every 2nd card): skip tiny fluff cards
    if (reactTriggerNext && !killsAll && totalDmg < 6 && blockGain === 0 && !stats.draw && !stats.en && def.type !== 'power' && score < 40) {
      score = -10;
    }
    if (def.id === 'd_important' && (targetObj?.block || 0) >= 10) {
      score += targetObj.block * 2.5;
    }
    if (def.id === 'gc') {
      score += junkCount * 20;
      if (!killsAll && hasPlayableUnsafe && junkCount < 4) score -= 140;
    }
    if (def.id === 'x_ship') {
      score += handJunkCount * 22;
    }
    if (stats.riir) {
      const hits = def.target === 'all' ? alive.length : (stats.times || 1);
      const perHitRiir = stats.riir + (b.player?.st?.martyr || 0);
      score += perHitRiir * hits * 4;
      if (hasThornsFoe && !H.cfg.godMode && def.type !== 'attack') score += 110; // RIIR skills bypass thorns completely!
    }
    // Penalize eating thorns when attacking into thorns enemies without killing them (scales down weak chip hits!)
    if (recoilRaw > 0 && !killsAll && !H.cfg.godMode) {
      score -= recoilRaw * (overflowRecoilHp > 0 ? 18 : 8);
    }
    if (def.id === 'bench') {
      if (benchFinishesTarget) score += 1200;
    }
    if (def.id === 'clone') {
      score += H.cfg.infEnergy && autoPlaysThisTurn >= 10 ? -20 : (costNum === 0 ? 610 : 120);
    }
    if (def.id === 'transmute') {
      if (bsodNearCap && !H.cfg.godMode && playerBlock < 36) return null;
      const picked = pickUid != null ? b.hand.find(c => c.uid === pickUid) : null;
      const rank = getTransmuteTargetRank(b, picked);
      if (rank === 0) score += 260;      // Turn junk / C++ neg / bricked X-cost into 0-cost epic/legendary early!
      else if (rank === 1) score += 75;  // Upgrade starter / halt-bugged card after urgent block & combos
      else score += 60;                  // Upgrade leftover unplayable common/uncommon card at 0 energy
    }
    if (rawCost === 'X' && b.energy < 2 && !H.cfg.infEnergy && !killsAll) {
      score -= 40;
    }
    if (effectiveSelfHpCost > 0 && !H.cfg.godMode) {
      score -= effectiveSelfHpCost * 4;
    }
    // `usb` relic makes the 1st >=2-cost card free: save it for a 3-cost bomb over a 2-cost card!
    if (hasUsb3Cost && !killsAll) {
      const baseC = card.up && def.up?.cost != null ? def.up.cost : def.cost;
      if (typeof baseC === 'number' && baseC >= 3) score += 130;
      else if (typeof baseC === 'number' && baseC === 2) delayScore(90);
    }
    // `drop` / `raii` scale with `exhaust.length`: play `move`/`exhaust` cards first to pump them!
    if ((def.id === 'drop' || def.id === 'raii') && hasPlayableExhaust && !killsAll) {
      delayScore(55);
    }
    // Hard Mode AI bug penalties & ordering
    if (bugs.includes('n2') && !hasHaltBug) score += 140; // Play squared-complexity cards BEFORE cost balloons!
    if (bugs.includes('customs') && b.hand.length >= 4 && !killsAll) delayScore(45); // Play customs cards AFTER thinning hand!
    if (hasHaltBug && !killsAll && hasNonHaltPlayable) {
      delayScore(500); // Play halt-bugged cards LAST in the turn!
    }
    if (bugs.includes('rm') && !killsAll) score -= 35;
    if (bugs.includes('forget') && b.hand.length > 5 && needBlock > 0) score -= 30;
    // Chapter 2 ordering delays (always clamped to >= 1 via delayScore!)
    if (def.id === 'hand_kata' && hasPlayableCraftMaker && !killsAll) delayScore(craft < 3 ? 220 : 120);
    if (def.id === 'hand_refactor' && hasPlayableCraftMaker && !killsAll) delayScore(120);
    if (def.id === 'hand_masterpiece' && hasPlayableFlatCraftMaker && !killsAll) delayScore(160);
    if ((def.id === 'fork_pr' || def.id === 'fork_mirror') && hasPlayableTempMaker && !killsAll) delayScore(140);
    if (card.temp && hasPlayableTempPayoff && !hasPlayableTempMaker && !killsAll && def.id !== 'fork_pr' && def.id !== 'fork_mirror') {
      // Let `fork_pr` / `fork_mirror` fire FIRST while `temp` cards are still sitting in hand!
      delayScore(240);
    }
    if (def.id === 'fork_army' && hasPlayableBeforeArmy && !killsAll && (b.playedThisTurn || 0) < 4) delayScore(180);
    if (def.id === 'inj_jail' && hasPlayableConfuse && !targetObj?.st?.confuse && !killsAll) delayScore(160);
    if ((def.id === 'hand_offline' || def.id === 'tab_reject') && craft === 0 && b.canTab?.() && b.tabs > 0 && hasPlayableTabBuff) delayScore(120);
    if (costNum === 0 && score > 0) score += 18;
  }

  return score > 0 ? { card, targetIdx, pickUid, score } : null;
}
