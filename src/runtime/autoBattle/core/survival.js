// Self-damage accounting, block/heal projection, and strict anti-suicide simulation.

export function computeSelfHpCosts(b, ctx, { card, def, baseId, stats, bugs }) {
  const { playerHp, playerGold, conflictCount } = ctx;
  const hasRuleAtk = Boolean(ctx.ch2?.hasRuleAtk);
  const hasRuleSkill = Boolean(ctx.ch2?.hasRuleSkill);
  const hasRuleMany = Boolean(ctx.ch2?.hasRuleMany);
  const conflictPenalty = def.id === 'conflict' ? 0 : conflictCount;
  const opsCardTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
  const opsSelfHp1 =
    def.id === 'op_both'
      ? Math.floor(playerHp / 2)
      : def.ops && (stats.hp || 0) > 0
        ? stats.hp
        : 0;
  // `op_cut`/`op_vein`/`op_share`/`op_both` call `loseHp` INSIDE `play()`, so under `op_twin` (`macro: 1`)
  // every additional trigger costs HP AGAIN unless trigger 1 already wins/clears all enemies!
  const opsExtraTriggerSelfHp = (() => {
    if (opsSelfHp1 <= 0 || opsCardTriggers <= 1) return 0;
    if (def.id === 'op_both') {
      let hpSim = playerHp - opsSelfHp1;
      let extra = 0;
      for (let k = 1; k < opsCardTriggers; k++) {
        const d = Math.floor(hpSim / 2);
        extra += d;
        hpSim -= d;
      }
      return extra;
    }
    return opsSelfHp1 * (opsCardTriggers - 1);
  })();
  const opsSelfHp = opsSelfHp1;
  const preDamageSelfHp =
    conflictPenalty +
    opsSelfHp1 +
    (def.kw?.includes('unsafe') || baseId === 'lv_margin' ? (stats.hp || 0) : 0);
  const citeRuleSelfHp =
    (hasRuleAtk && def.type === 'attack' ? 2 : 0) +
    (hasRuleSkill && def.type === 'skill' ? 2 : 0) +
    (hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
  const bugPostSelfHp =
    (bugs.includes('blood') ? 4 : 0) +
    (bugs.includes('token') && playerGold < 3 ? 3 : 0);
  const postDamageSelfHp = (baseId === 'unwrap' ? (stats.self || 0) : 0) + bugPostSelfHp + citeRuleSelfHp;
  const selfHpCost = preDamageSelfHp + postDamageSelfHp;

  const blameCardSelfHp =
    opsSelfHp +
    (def.kw?.includes('unsafe') || baseId === 'lv_margin' ? (stats.hp || 0) : 0) +
    bugPostSelfHp;

  return {
    opsCardTriggers,
    opsSelfHp1,
    opsExtraTriggerSelfHp,
    opsSelfHp,
    preDamageSelfHp,
    citeRuleSelfHp,
    bugPostSelfHp,
    postDamageSelfHp,
    selfHpCost,
    blameCardSelfHp,
  };
}

export function simulateSurvival(H, S, helpers, b, alive, ctx, evalCtx, off, selfCosts) {
  const { CARDS } = S;
  const { stripsBlock, getCardStats, getEnemyThreat, willEnemyRevive } = helpers;
  const {
    incomingDmg,
    playerHp,
    playerMaxHp,
    curBlock,
    panicSellEndDmg,
    endTurnSelfDmg,
    hpReserve,
    isLastStand,
    isLiveBattle,
    isImminentFoe,
  } = ctx;
  const reactTriggerNext = Boolean(ctx.ch1Hard?.reactTriggerNext);
  const hasRuleSave = Boolean(ctx.ch2?.hasRuleSave);
  const sandwichFirstAtk = Boolean(ctx.ch3?.sandwichFirstAtk);
  const { card, def, baseId, stats, bugs, hasJsonBug, costNum, targetObj } = evalCtx;
  const {
    primaryDmg,
    clearsCurrentWave,
    killsAll,
    killsNonMinion,
    killedThreatDmg,
    mateRageExtraDmg,
    killsLastCite,
    breaksTurret,
    recoilRaw,
    deathBlastRaw,
    debunkCountNow,
    playerBlock,
  } = off;
  const {
    opsCardTriggers,
    opsSelfHp1,
    opsExtraTriggerSelfHp,
    preDamageSelfHp,
    citeRuleSelfHp,
    postDamageSelfHp,
  } = selfCosts;

  // Compute exact end-of-turn HP survival including thorns, `sandwich`, & `reviewer` counter-hits eating Block!
  const reactRaw = reactTriggerNext && !killsAll ? 2 : 0;
  const sandwichRaw = sandwichFirstAtk && def.type === 'attack' && !killsAll ? 3 : 0;
  const reviewerRaw =
    ctx.ch4?.reviewerFoe &&
    !killsAll &&
    (ctx.ch4.reviewerViolations || 0) < 3 &&
    ctx.ch4.checkReviewerViolation?.(def, costNum)
      ? 3
      : 0;
  const flatBlockableRecoil = recoilRaw + deathBlastRaw + reactRaw + sandwichRaw + reviewerRaw;
  const passiveCardBlock =
    (def.kw?.includes('move') ? (b.player?.st?.own_system || 0) : 0) +
    (card.temp && b.has?.('gpl') ? 2 : 0) +
    (b.has?.('lambda') && costNum >= 2 ? 4 : 0) +
    (b.has?.('dongle') && b.playedThisTurn === 2 ? 5 : 0) +
    ((b.player?.st?.sig || 0) > 0 && b.playedThisTurn === 2 ? b.player.st.sig : 0);
  const tCheckBlock = baseId === 't_check' ? (curBlock < 10 ? (stats.block || 0) : 0) : (stats.block || 0);
  const archiveBlockNow = debunkCountNow * (b.player?.st?.archive || 0);
  const rvHookStolenBlock =
    def.id === 'rv_hook' && targetObj && !hasJsonBug
      ? Math.min(stats.steal || 8, (targetObj.block || 0) + (targetObj.st?.shell || 0))
      : 0;
  const cardBlockNow =
    passiveCardBlock +
    archiveBlockNow +
    rvHookStolenBlock +
    (hasJsonBug
      ? 0
      : tCheckBlock +
        (def.id === 'lv_hedge' && b.flags?.levered ? (stats.block || 0) : 0) +
        (stats.tb || 0) +
        (def.id === 't_double' ? curBlock : 0) +
        (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
        (def.id === 'x_same' ? (targetObj?.block || 0) : 0));
  const opLeechHealNow =
    def.id === 'op_leech' && targetObj && !hasJsonBug
      ? Math.floor(Math.min(targetObj.hp || 0, Math.max(0, primaryDmg - (targetObj.block || 0))) / 3)
      : 0;
  const opReapHealNow =
    killsNonMinion && (b.player?.st?.reap || 0) > 0 ? b.player.st.reap : 0;
  const turretMendHealNow = breaksTurret ? (b.rule?.run?.mend || 6) : 0;
  const cardHealNow = hasJsonBug
    ? 0
    : def.id === 'bankrupt'
      ? Math.max(0, playerMaxHp - playerHp)
      : ((def.id === 'dk_frisk' ? (off.killsAny ? (stats.heal || 0) : 0) : (stats.heal || 0)) + (stats.th || 0) + opLeechHealNow + opReapHealNow + turretMendHealNow);
  const totalBlockPool = playerBlock + cardBlockNow;
  const blockAfterRecoil = Math.max(0, totalBlockPool - flatBlockableRecoil);
  const overflowRecoilHp = Math.max(0, flatBlockableRecoil - totalBlockPool);
  // `cite.death` calls `uncite()` BEFORE `this.rules(i)` executes! So killing the last `cite` incurs 0 rule HP loss!
  // Under `op_twin`/`macro`, trigger 2 of `op_cut`/`op_vein`/`op_share`/`op_both` runs ONLY if trigger 1 doesn't clear all enemies!
  let singleTriggerClearsAll = false;
  if (opsExtraTriggerSelfHp > 0 && clearsCurrentWave && alive.length === 1 && targetObj && !willEnemyRevive(b, targetObj)) {
    const oneEffHp = stripsBlock(def.id) ? (targetObj.hp || 0) + (targetObj.st?.shell || 0) : (targetObj.hp || 0) + (targetObj.block || 0) + (targetObj.st?.shell || 0);
    const oneDmg = def.id === 'op_both'
      ? Math.floor(b.outgoing(opsSelfHp1 * (stats.mul || 2)) * (targetObj.st?.vuln ? 1.5 : 1))
      : Math.floor(primaryDmg / Math.max(1, opsCardTriggers));
    if (oneDmg >= oneEffHp) singleTriggerClearsAll = true;
  }
  const appliedExtraOpsHp = singleTriggerClearsAll ? 0 : opsExtraTriggerSelfHp;
  const effectiveCiteRuleHp = killsLastCite ? 0 : citeRuleSelfHp;
  const effectivePostSelfHp = postDamageSelfHp - citeRuleSelfHp + effectiveCiteRuleHp + appliedExtraOpsHp;
  const effectiveSelfHpCost = preDamageSelfHp + effectivePostSelfHp;
  const hpAfterCard = Math.min(playerMaxHp, playerHp - preDamageSelfHp - effectivePostSelfHp - overflowRecoilHp + cardHealNow);

  // Estimate how much additional block can still be played with remaining energy after this card
  let maxExtraBlockAfter = 0;
  const remEnergyAfter = Math.max(0, b.energy - costNum);
  if (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0 || mateRageExtraDmg > 0) {
    let energyBudget = remEnergyAfter;
    const otherBlocks = [];
    for (const oc of b.hand) {
      if (oc === card || oc.neg || oc.bugs?.includes('json')) continue;
      const od = CARDS[oc.id];
      if (!od || !b.canPlay(oc)) continue;
      const ost = getCardStats(b, oc, od);
      const ob = (ost.block || 0) + ((od.pic || od.id) === 'matching' && b.anyAttack?.() ? (ost.b2 || 0) : 0);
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

  // Newly spawned wave enemies start asleep (`kind: 'sleep'`), so `clearsCurrentWave` zeroes combat damage this turn,
  // while `endTurnSelfDmg` / `rule_save` STILL apply unless `!hasMoreWaves` (`killsAll`)!
  // `d_catch` / `op_ghost` grant `catcher` (+1 attack dodge), neutralizing the soonest imminent attacker's threat!
  const firstDodgedThreat =
    !clearsCurrentWave && (def.id === 'd_catch' || def.id === 'op_ghost') && !b.player?.st?.catcher
      ? (() => {
          const cands = alive
            .filter(e => getEnemyThreat(b, e) > 0 && isImminentFoe(e))
            .sort((a, c) => (Number.isFinite(a.cd) ? a.cd : 0) - (Number.isFinite(c.cd) ? c.cd : 0));
          return cands.length ? getEnemyThreat(b, cands[0]) : 0;
        })()
      : 0;
  const selfVulnBug = Boolean(bugs.includes('vuln') && !b.player?.st?.vuln && !killsAll && !clearsCurrentWave);
  const rawRemIncoming = clearsCurrentWave
    ? 0
    : Math.max(0, incomingDmg - killedThreatDmg - firstDodgedThreat) + mateRageExtraDmg;
  const vulnBugExtraDmg = selfVulnBug && rawRemIncoming > 0 ? Math.floor(rawRemIncoming * 0.5) : 0;
  const remIncoming = rawRemIncoming + vulnBugExtraDmg;
  const baseNodeBlock = isLiveBattle ? 0 : (b.player?.st?.node || 0);
  const nodeEndBlock = isLiveBattle ? 0 : (baseNodeBlock + (baseId === 'st_node' ? (stats.v || 6) : 0));
  const projectedBlockAtEnd = blockAfterRecoil + maxExtraBlockAfter;
  const fwEndBlock = !isLiveBattle && b.has?.('firewall') && projectedBlockAtEnd === 0 ? 6 : 0;
  const panicSellReduced =
    panicSellEndDmg > 0
      ? def.id === 'fc_seen' || def.id === 'fc_chain' || def.id === 'fc_retract'
        ? panicSellEndDmg
        : def.fake || def.id === 'fc_paper' || def.id === 'fc_source'
          ? Math.min(
              panicSellEndDmg,
              Math.ceil((def.fake ? (stats.hurt || 4) : 4) * (b.flags?.front === 'panic' ? 2 : 1) * (b.has?.('foil') ? 0.5 : 1))
            )
          : 0
      : 0;
  const dirtyAdReduced =
    (ctx.dirtyAdInHand || 0) > 0 &&
    (def.id === 'dirty_ad' ||
      (def.id === 'bl_hosts' && ctx.ch4?.firstSoftJunk?.id === 'dirty_ad') ||
      (def.id === 'bl_skip' && evalCtx.pickUid != null && b.hand?.find(h => h.uid === evalCtx.pickUid)?.id === 'dirty_ad'))
      ? 2
      : 0;
  const effectiveEndTurnSelfDmg = Math.max(0, endTurnSelfDmg - panicSellReduced - dirtyAdReduced);
  const ruleSaveAfter = hasRuleSave && !killsAll && !killsLastCite ? remEnergyAfter * 3 : 0;
  const ruleSaveBase = hasRuleSave ? Math.max(0, b.energy) * 3 : 0;
  const ceoSurvives = Boolean(ctx.ceoAcquiring && !clearsCurrentWave && !(off.killsAny && targetObj?.id === 'ceo'));
  const totalEndBlock = projectedBlockAtEnd + fwEndBlock + nodeEndBlock;
  const effEndBlock = ceoSurvives ? totalEndBlock - Math.floor(totalEndBlock / 2) : totalEndBlock;
  const projectedEndDmg = killsAll
    ? 0
    : effectiveEndTurnSelfDmg + ruleSaveAfter + Math.max(0, remIncoming - effEndBlock);
  const projectedHpAfterTurn = hpAfterCard - projectedEndDmg;
  const baselineFw = !isLiveBattle && b.has?.('firewall') && playerBlock === 0 ? 6 : 0;
  const baseTotalBlock = playerBlock + baselineFw + baseNodeBlock;
  const baseEffBlock = ctx.ceoAcquiring ? baseTotalBlock - Math.floor(baseTotalBlock / 2) : baseTotalBlock;
  const baselineProjectedHp =
    playerHp - endTurnSelfDmg - ruleSaveBase - Math.max(0, incomingDmg - baseEffBlock);

  // Strict anti-suicide checks (when !godMode):
  // 1) Never die during card execution (e.g. `c` core-dumped blast fires BEFORE `checkWin()`, `thorns` fires on hit!)
  if (!H.cfg.godMode && !isLastStand && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0) && hpAfterCard <= 0) return { blocked: true };
  // 2) Never let self-damage, self-vuln bug, OR thorns/redis/react recoil leave projected post-turn HP in lethal/critical range (<= 4),
  //    EXCEPT when this card genuinely saves you from death (`projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp`)!
  if (!H.cfg.godMode && !killsAll && !isLastStand && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0 || vulnBugExtraDmg > 0 || mateRageExtraDmg > 0)) {
    const savesLife = projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp;
    if (projectedHpAfterTurn <= 4 && !savesLife) return { blocked: true };
    if (effectiveSelfHpCost > 0 && !(savesLife && baselineProjectedHp <= 0) && playerHp <= effectiveSelfHpCost + hpReserve) return { blocked: true };
  }

  return {
    blocked: false,
    passiveCardBlock,
    tCheckBlock,
    archiveBlockNow,
    rvHookStolenBlock,
    cardBlockNow,
    opLeechHealNow,
    opReapHealNow,
    turretMendHealNow,
    cardHealNow,
    flatBlockableRecoil,
    overflowRecoilHp,
    effectiveSelfHpCost,
    hpAfterCard,
    remEnergyAfter,
    vulnBugExtraDmg,
    projectedHpAfterTurn,
    baselineProjectedHp,
  };
}
