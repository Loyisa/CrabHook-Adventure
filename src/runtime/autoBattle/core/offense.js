// Single-card offense, lethal, wave-clear, interrupt, and recoil simulation.

export function simulateOffense(S, helpers, b, alive, ctx, evalCtx) {
  const {
    enemyKind,
    stripsBlock,
    cracksShellInstant,
    getEnemyThreat,
    willEnemyRevive,
    canMissTarget,
    estimateCardDamage,
  } = helpers;
  const {
    junkCount,
    handJunkCount,
    isPurgeBoss,
    hasMoreWaves,
    isImminentFoe,
  } = ctx;
  const hasPlayableRiir = Boolean(ctx.ch1Hard?.hasPlayableRiir);
  const unsplitCloneCrab = Boolean(ctx.ch2?.unsplitCloneCrab);
  const lungeFoe = ctx.dark?.lungeFoe || null;
  const canBreakLungeThisTurn = Boolean(ctx.dark?.canBreakLungeThisTurn);
  const fakeInHand = ctx.ch3?.fakeInHand || 0;
  const fakeInAllPiles = ctx.ch3?.fakeInAllPiles || 0;
  const sniperShootingFoe = ctx.ops?.sniperShootingFoe || null;
  const sniperFlinchThreshold = ctx.ops?.sniperFlinchThreshold || 12;
  const canFlinchSniperThisTurn = Boolean(ctx.ops?.canFlinchSniperThisTurn);
  const { card, def, baseId, stats, rawCost, targetObj, hasJsonBug, blameRawAoeDmg, blameKillsAllNow } = evalCtx;

  // Pre-compute offense lethal, wave clears, lunge interrupts, shell-crack stuns, `loopagent` 15-dmg reset, `deadlock` unlock & `mate` rage, and exact recoil!
  let totalDmg = 0;
  let primaryDmg = 0;
  let killsThreat = false;
  let clearsCurrentWave = false;
  let killsAll = false;
  let killsAny = false;
  let killsNonMinion = false;
  let killedThreatDmg = 0;
  let mateRageExtraDmg = 0;
  let killsLastCite = false;
  let unlocksDeadlockCard = false;
  let cracksIndieShell = false;
  let cracksWrapperShell = false;
  let flinchesSniper = false;
  let breaksSniperCombo = false;
  let breaksTurret = false;
  let focusesTurret = false;
  let resetsLoopAgent = false;
  let preventsCloneSplit = false;
  let interruptsLunge = false;
  let breaksLungeCombo = false;
  let interruptsMysql = false;
  let stimRageStacks = 0;
  let triggersUnrisenZombieRevive = false;
  let revivedZombieTarget = null;
  let benchFinishesTarget = false;
  let recoilRaw = 0;
  let deathBlastRaw = 0;
  const aliveCites = alive.filter(e => enemyKind(e) === 'cite');
  const playerBlock = b.player?.block || 0;
  const targetCanMiss = canMissTarget(def, targetObj);
  const cardPlayTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
  // Number of separate `hit()` / `hitAll()` calls that each trigger `e.st.thorns` once!
  const thornsHitsPerFoe =
    baseId === 'gc'
      ? junkCount * cardPlayTriggers
      : def.id === 'x_ship'
        ? handJunkCount * cardPlayTriggers
        : def.id === 'fork_army' || def.id === 'ds_moe'
          ? (stats.times || 1) * cardPlayTriggers
          : rawCost === 'X'
            ? Math.max(0, b.energy) * cardPlayTriggers
            : cardPlayTriggers;
  // Number of individual `damage()` calls per enemy (each triggers `stim.damaged` +1 pride up to 2/turn!)
  const stimHitsPerFoe =
    baseId === 'gc' || def.id === 'x_ship' || def.id === 'fork_army' || def.id === 'ds_moe' || rawCost === 'X'
      ? thornsHitsPerFoe
      : Math.max(1, stats.times || 1) * cardPlayTriggers;
  const addStimRage = (foe, dmgToFoe, hitsToFoe) => {
    if (!foe || foe.id !== 'stim' || (foe.high || 0) >= 2 || dmgToFoe <= 0) return;
    const preBlk = stripsBlock(def.id) ? 0 : (foe.block || 0);
    if (dmgToFoe <= preBlk) return;
    const remCap = Math.max(0, 2 - (foe.high || 0));
    const perHitEst = dmgToFoe / Math.max(1, hitsToFoe);
    const blkHits = preBlk > 0 ? Math.min(hitsToFoe - 1, Math.floor(preBlk / Math.max(1, perHitEst))) : 0;
    const gained = Math.min(remCap, Math.max(1, hitsToFoe - blkHits));
    if (gained <= 0) return;
    stimRageStacks += gained;
    if (!foe.st?.inject && foe.move?.dmg != null) {
      const rawTimes = typeof foe.move.times === 'function' ? foe.move.times(b, foe) : (foe.move.times || 1);
      const effTimes = Math.max(0, Math.max(1, rawTimes) - (foe.st?.confuse || 0));
      if (effTimes > 0) mateRageExtraDmg += gained * effTimes;
    }
  };
  const addCropQuoteRage = (foe, dmgToFoe, hitsToFoe) => {
    if (!foe || foe.id !== 'crop' || foe.key !== 'quote' || foe.st?.inject || dmgToFoe <= 0) return;
    const preBlk = stripsBlock(def.id) ? 0 : (foe.block || 0);
    const totalHpDmg = Math.max(0, dmgToFoe - preBlk);
    if (totalHpDmg <= 0) return;
    const singleHitHpEst = Math.min(foe.hp || totalHpDmg, Math.ceil(totalHpDmg / Math.max(1, hitsToFoe)));
    const oldBonus = Math.floor(Math.min(28, foe.quote || 0) / 2);
    const newBonus = Math.floor(Math.min(28, Math.max(foe.quote || 0, singleHitHpEst)) / 2);
    const delta = newBonus - oldBonus;
    if (delta <= 0) return;
    let extra = delta;
    if (foe.st?.weak) extra = Math.floor(extra * 0.75);
    if (b.player?.st?.vuln) extra = Math.floor(extra * 1.5);
    if (b.player?.st?.margin) extra *= 2;
    if (b.player?.st?.half) extra = Math.ceil(extra / 2);
    mateRageExtraDmg += Math.max(1, extra);
  };
  const addMateRage = deadEnemy => {
    // Original Dark Mode (`run.dark.raw`): killing `fan_sign`/`fan_torch` gives `painter` +1 pride!
    if (b.run?.dark?.raw && deadEnemy?.def?.fan) {
      const painter = alive.find(m => m !== deadEnemy && m.id === 'painter');
      if (painter && !painter.st?.inject && painter.move?.dmg != null) {
        const rawTimes = typeof painter.move.times === 'function' ? painter.move.times(b, painter) : (painter.move.times || 1);
        const effTimes = Math.max(0, Math.max(1, rawTimes) - (painter.st?.confuse || 0));
        if (effTimes > 0) mateRageExtraDmg += effTimes;
      }
    }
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
  const imminentThreatOf = e => (isImminentFoe(e) ? getEnemyThreat(b, e) : 0);
  if (!hasJsonBug) {
    if (def.id === 'ds_chan') {
      // `ds_chan` has `target: 'all'` in card data, but actually hits `times` (4) RANDOM alive enemies total!
      const avgDmg =
        alive.reduce((s, e) => s + estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount), 0) /
        Math.max(1, alive.length);
      totalDmg = Math.round(avgDmg);
      primaryDmg = totalDmg;
      const maxThorns = Math.max(0, ...alive.map(e => e.st?.thorns || 0));
      if (maxThorns > 0 && totalDmg > 0) recoilRaw += maxThorns * (stats.times || 4) * cardPlayTriggers;
      if (alive.length === 1) {
        const solo = alive[0];
        const effHp = solo.hp + (solo.block || 0) + (solo.st?.shell || 0);
        if (!solo.def?.ultra && totalDmg >= effHp) {
          if (willEnemyRevive(b, solo)) {
            if (solo.def?.zombie) {
              triggersUnrisenZombieRevive = true;
              revivedZombieTarget = solo;
              if (solo.move?.maul) killedThreatDmg += imminentThreatOf(solo);
            }
          } else {
            killsAny = true;
            if (!solo.def?.minion && !solo.def?.hang && !solo.copy) killsNonMinion = true;
            clearsCurrentWave = true;
            if (solo.id === 'c') deathBlastRaw += 10;
            if (enemyKind(solo) === 'cite') killsLastCite = true;
            const th = getEnemyThreat(b, solo);
            if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(solo); }
          }
        } else if (solo.st?.lunge > 0 && totalDmg >= solo.st.lunge) {
          interruptsLunge = true;
          killedThreatDmg += imminentThreatOf(solo);
        }
      }
    } else if (def.target === 'all' && (stats.dmg != null || baseId === 'gc')) {
      let deadCnt = 0;
      let deadCites = 0;
      const deadSet = new Set();
      for (const e of alive) {
        const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount);
        totalDmg += d;
        if (e.st?.thorns && d > 0) recoilRaw += e.st.thorns * thornsHitsPerFoe;
        if (e.id === 'redis' && !e.hole && e.block > 0 && d >= e.block) recoilRaw += 8;
        const kind = enemyKind(e);
        if (!e.def?.ultra && d >= e.hp + (e.block || 0) + (e.st?.shell || 0)) {
          if (willEnemyRevive(b, e)) {
            if (e.def?.zombie) {
              triggersUnrisenZombieRevive = true;
              if (!revivedZombieTarget) revivedZombieTarget = e;
              if (e.move?.maul) killedThreatDmg += imminentThreatOf(e);
            }
          } else {
            deadCnt++;
            killsAny = true;
            if (!e.def?.minion && !e.def?.hang && !e.copy) killsNonMinion = true;
            deadSet.add(e);
            if (kind === 'cite') deadCites++;
            if (e.id === 'c') deathBlastRaw += 10;
            if (e.st?.holding || (b.hand || []).some(c => c.lock === e.i)) unlocksDeadlockCard = true;
            if (e.def?.hang) breaksTurret = true;
            const th = getEnemyThreat(b, e);
            if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(e); }
          }
        } else {
          if (e.st?.lunge > 0 && d >= e.st.lunge) {
            interruptsLunge = true;
            killedThreatDmg += imminentThreatOf(e);
          } else if (e === lungeFoe && canBreakLungeThisTurn && d > 0) {
            breaksLungeCombo = true;
          }
          if (e.id === 'sniper' && (e.key === 'shot' || e === sniperShootingFoe)) {
            const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
            if ((e.took || 0) + hpDmg >= sniperFlinchThreshold) {
              flinchesSniper = true;
              killedThreatDmg += imminentThreatOf(e);
            } else if (e === sniperShootingFoe && canFlinchSniperThisTurn && hpDmg > 0) {
              breaksSniperCombo = true;
            }
          }
          if (e.def?.hang && d > 0) focusesTurret = true;
          if ((kind === 'indie' || kind === 'spcx') && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksIndieShell = true;
            killedThreatDmg += imminentThreatOf(e);
          }
          if ((kind === 'wrapper' || kind === 'riot') && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksWrapperShell = true;
          }
          if (kind === 'loopagent' && (e.st?.loopn || 1) >= 2) {
            const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
            if ((e.took || 0) + hpDmg >= 15) {
              resetsLoopAgent = true;
              if (e.key === 'sorry' && isImminentFoe(e)) killedThreatDmg += 3 * ((e.st.loopn || 1) - 1);
            }
          }
          if (e.id === 'mysql' && (e.scan ?? 0) >= 0 && (e.key === 'out' || getEnemyThreat(b, e) >= 20)) {
            const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
            if ((e.scan || 0) + hpDmg >= 26) {
              interruptsMysql = true;
              killedThreatDmg += imminentThreatOf(e);
            }
          }
          if (e.id === 'stim' && d > 0) addStimRage(e, d, stimHitsPerFoe);
          if (e.id === 'crop' && d > 0) addCropQuoteRage(e, d, stimHitsPerFoe);
        }
      }
      for (const e of deadSet) {
        if (e.def?.mate) {
          const mate = alive.find(m => !deadSet.has(m) && m.id === e.def.mate);
          if (mate) addMateRage(e);
        }
      }
      if (aliveCites.length > 0 && deadCites >= aliveCites.length) killsLastCite = true;
      const hasBossNonMinion = !isPurgeBoss && alive.some(e => !e.def?.minion);
      if (deadCnt >= alive.length || (hasBossNonMinion && alive.every(e => deadSet.has(e) || e.def?.minion))) clearsCurrentWave = true;
    } else if (def.type === 'attack' || stats.dmg != null || baseId === 'bench') {
      primaryDmg = estimateCardDamage(b, card, def, stats, targetObj, junkCount, rawCost, handJunkCount);
      totalDmg = primaryDmg;
      if (def.id === 'ds_throw' && alive.length >= 2) {
        // Also hits a random second enemy for full `dmg`!
        const others = alive.filter(e => e !== targetObj);
        const avgOther =
          others.reduce((s, e) => s + estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount), 0) /
          others.length;
        totalDmg += Math.round(avgOther);
      }
      if (targetObj?.st?.thorns && totalDmg > 0) {
        recoilRaw += targetObj.st.thorns * thornsHitsPerFoe;
      }
      if (targetObj?.id === 'redis' && !targetObj.hole && targetObj.block > 0 && !stripsBlock(def.id) && primaryDmg >= targetObj.block) {
        recoilRaw += 8;
      }
      const targetKind = enemyKind(targetObj);
      const effHp =
        cracksShellInstant(def.id)
          ? (targetObj?.hp || 0)
          : stripsBlock(def.id)
            ? (targetObj?.hp || 0) + (targetObj?.st?.shell || 0)
            : (targetObj?.hp || 0) + (targetObj?.block || 0) + (targetObj?.st?.shell || 0);
      if (targetObj && !targetObj.def?.ultra && !targetCanMiss && primaryDmg >= effHp) {
        if (willEnemyRevive(b, targetObj)) {
          if (targetObj.def?.zombie) {
            triggersUnrisenZombieRevive = true;
            revivedZombieTarget = targetObj;
            if (targetObj.move?.maul) killedThreatDmg += imminentThreatOf(targetObj);
          }
        } else {
          killsAny = true;
          if (!targetObj.def?.minion && !targetObj.def?.hang && !targetObj.copy) killsNonMinion = true;
          if (targetObj.id === 'c') deathBlastRaw += 10;
          if (targetKind === 'cite' && aliveCites.length === 1) killsLastCite = true;
          if (targetObj.st?.holding || (b.hand || []).some(c => c.lock === targetObj.i)) unlocksDeadlockCard = true;
          if (targetObj.def?.hang) breaksTurret = true;
          const th = getEnemyThreat(b, targetObj);
          if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(targetObj); }
          const hasBossNonMinion = !isPurgeBoss && alive.some(e => !e.def?.minion);
          if (alive.length === 1 || (hasBossNonMinion && alive.every(e => e === targetObj || e.def?.minion))) clearsCurrentWave = true;
          else addMateRage(targetObj);
        }
      } else if (targetObj && !targetCanMiss) {
        if (targetObj.st?.lunge > 0 && primaryDmg >= targetObj.st.lunge) {
          interruptsLunge = true;
          killedThreatDmg += imminentThreatOf(targetObj);
        } else if (targetObj === lungeFoe && canBreakLungeThisTurn && primaryDmg > 0) {
          breaksLungeCombo = true;
        }
        if (targetObj.id === 'sniper' && (targetObj.key === 'shot' || targetObj === sniperShootingFoe)) {
          const hpDmg = Math.max(0, primaryDmg - (stripsBlock(def.id) ? 0 : (targetObj.block || 0)));
          if ((targetObj.took || 0) + hpDmg >= sniperFlinchThreshold) {
            flinchesSniper = true;
            killedThreatDmg += imminentThreatOf(targetObj);
          } else if (targetObj === sniperShootingFoe && canFlinchSniperThisTurn && hpDmg > 0) {
            breaksSniperCombo = true;
          }
        }
        if (targetObj.def?.hang && primaryDmg > 0) focusesTurret = true;
        const preShellBlock = stripsBlock(def.id) ? 0 : (targetObj.block || 0);
        if ((targetKind === 'indie' || targetKind === 'spcx') && targetObj.st?.shell > 0 && (cracksShellInstant(def.id) || primaryDmg >= preShellBlock + targetObj.st.shell)) {
          cracksIndieShell = true;
          killedThreatDmg += imminentThreatOf(targetObj);
        }
        if ((targetKind === 'wrapper' || targetKind === 'riot') && targetObj.st?.shell > 0 && (cracksShellInstant(def.id) || primaryDmg >= preShellBlock + targetObj.st.shell)) {
          cracksWrapperShell = true;
        }
        if (targetKind === 'loopagent' && (targetObj.st?.loopn || 1) >= 2) {
          const hpDmg = Math.max(0, primaryDmg - (targetObj.block || 0));
          if ((targetObj.took || 0) + hpDmg >= 15) {
            resetsLoopAgent = true;
            if (targetObj.key === 'sorry' && isImminentFoe(targetObj)) killedThreatDmg += 3 * ((targetObj.st.loopn || 1) - 1);
          }
        }
        if (targetObj.id === 'mysql' && (targetObj.scan ?? 0) >= 0 && (targetObj.key === 'out' || getEnemyThreat(b, targetObj) >= 20)) {
          const hpDmg = Math.max(0, primaryDmg - (stripsBlock(def.id) ? 0 : (targetObj.block || 0)));
          if ((targetObj.scan || 0) + hpDmg >= 26) {
            interruptsMysql = true;
            killedThreatDmg += imminentThreatOf(targetObj);
          }
        }
        if (targetObj.id === 'stim' && primaryDmg > 0) addStimRage(targetObj, primaryDmg, stimHitsPerFoe);
        if (targetObj.id === 'crop' && primaryDmg > 0) addCropQuoteRage(targetObj, primaryDmg, stimHitsPerFoe);
        if (targetKind === 'clonecrab' && unsplitCloneCrab && targetObj.hp >= 6 && (stats.times || 1) === 1) {
          const hpAfter = targetObj.hp - Math.max(0, primaryDmg - (targetObj.block || 0));
          if (hpAfter < 6) preventsCloneSplit = true;
        }
      }
      // For `bench`: also check if `bench` dmg + post-halving end-of-turn raw RIIR tick finishes the target this turn!
      if (def.id === 'bench' && targetObj && !willEnemyRevive(b, targetObj)) {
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
  // `fc_debunk` (`st.joint`) deals `st.joint` AoE damage to all alive enemies on every debunked fake news card!
  const debunkCountNow = !hasJsonBug
    ? def.id === 'fc_retract'
      ? fakeInAllPiles
      : def.id === 'fc_chain'
        ? fakeInHand
        : (def.id === 'fc_paper' || def.id === 'fc_source') && fakeInHand > 0
          ? 1
          : 0
    : 0;
  const jointDebunkDmgPerFoe = debunkCountNow * (b.player?.st?.joint || 0);
  if (jointDebunkDmgPerFoe > 0 && alive.length > 0) {
    const nonUltra = alive.filter(e => !e.def?.ultra);
    totalDmg += jointDebunkDmgPerFoe * nonUltra.length;
    if (nonUltra.length > 0 && alive.every(e => !e.def?.ultra && !willEnemyRevive(b, e) && jointDebunkDmgPerFoe >= e.hp + (e.block || 0) + (e.st?.shell || 0))) {
      killsAny = true;
      if (nonUltra.some(e => !e.def?.minion && !e.def?.hang && !e.copy)) killsNonMinion = true;
      clearsCurrentWave = true;
    }
  }
  if (blameRawAoeDmg > 0 && !hasJsonBug) {
    const nonUltra = alive.filter(e => !e.def?.ultra);
    totalDmg += blameRawAoeDmg * nonUltra.length;
    if (blameKillsAllNow) {
      killsAny = true;
      killsNonMinion = true;
      clearsCurrentWave = true;
    }
  }
  killsAll = clearsCurrentWave && !hasMoreWaves;

  // Preserve RIIR stacks on healthy enemies:
  // 1) Never detonate `bench` early while playable RIIR-stacking cards remain (unless `bench` already finishes the battle now).
  // 2) Never halve low/medium RIIR stacks on a healthy enemy just for spare energy — let RIIR keep ticking & stacking!
  if (def.id === 'bench' && targetObj) {
    const curRiir = targetObj.st?.riir || 0;
    const finishesNow = killsAll || benchFinishesTarget;
    if (!killsAll && hasPlayableRiir) return { holdBenchEarly: true };
    if (!finishesNow) {
      const effMul = (stats.mul || 2) * (targetObj.st?.vuln ? 1.5 : 1) * (b.player?.st?.macro ? 1.5 : 1);
      const bigStack = effMul >= 3 ? curRiir >= 12 : curRiir >= 18;
      const bigChunk = totalDmg >= (targetObj.hp + (targetObj.block || 0)) * (effMul >= 3 ? 0.55 : 0.65);
      if (!bigStack && !bigChunk) return { holdBenchEarly: true };
    }
  }

  return {
    holdBenchEarly: false,
    totalDmg,
    primaryDmg,
    killsThreat,
    clearsCurrentWave,
    killsAll,
    killsAny,
    killsNonMinion,
    killedThreatDmg,
    mateRageExtraDmg,
    killsLastCite,
    unlocksDeadlockCard,
    cracksIndieShell,
    cracksWrapperShell,
    flinchesSniper,
    breaksSniperCombo,
    breaksTurret,
    focusesTurret,
    resetsLoopAgent,
    preventsCloneSplit,
    interruptsLunge,
    breaksLungeCombo,
    interruptsMysql,
    stimRageStacks,
    triggersUnrisenZombieRevive,
    revivedZombieTarget,
    benchFinishesTarget,
    recoilRaw,
    deathBlastRaw,
    debunkCountNow,
    jointDebunkDmgPerFoe,
    targetCanMiss,
    playerBlock,
  };
}
