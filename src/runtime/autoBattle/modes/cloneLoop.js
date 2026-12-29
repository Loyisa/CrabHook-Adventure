// Infinite `clone` <-> `clone` and `clone` + `fork_fork+` Super-Infinite Engine plugin.
// Must run LAST in `MODES` so its `analyze()` sees `ch1Hard`, `ch2`, `ch3`, `coop`, and `dark`.

import { enemyKind, normCardId, stripsBlock } from '../../cards/meta.js';

export const cloneLoopMode = {
  id: 'cloneLoop',

  isActive(b) {
    if (b.hand.some(c => c.id === 'clone' || c.id === 'fork_fork' || c.id === 'prod_clone' || c.id === 'prod_fork_fork' || c.temp)) return true;
    return Boolean(b.ch2 && b.gen && Array.isArray(b.recent) && b.recent.some(rc => rc.id === 'clone' || (rc.id === 'fork_fork' && rc.up)));
  },

  analyze({ H, S, helpers, b, alive }, core, ctx) {
    const { CARDS } = S;
    const { getCardStats } = helpers;
    const ch2 = ctx.ch2 || {};
    const ch3 = ctx.ch3 || {};
    const co = ctx.coop || {};
    const dk = ctx.dark || {};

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

    const hasUltraFoe = Boolean(ch2.hasUltraFoe);
    const ultraFoe = ch2.ultraFoe || null;
    const soloUltra = Boolean(ch2.soloUltra);
    const hasGradientFoe = Boolean(ch2.hasGradientFoe);
    const hasFeedFoe = Boolean(ch3.hasFeedFoe);
    const hasQuantHft = Boolean(ch3.hasQuantHft);
    const hasRuleSkill = Boolean(ch2.hasRuleSkill);
    const hasRuleMany = Boolean(ch2.hasRuleMany);
    const isCoopBattle = Boolean(co.isCoopBattle);
    const tankSoakNeed = co.tankSoakNeed || 0;
    const mateNeedsBlock = Boolean(co.mateNeedsBlock);
    const maxMateUnblockedDmg = co.maxMateUnblockedDmg || 0;
    const totalTeamMissingHp = co.totalTeamMissingHp || 0;
    const discardUpstreamEligible = ch2.discardUpstreamEligible || 0;

    const isSuperLoopOffensiveCard = c => {
      if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
      const d = CARDS[c.id];
      if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
      if (d.rarity === 'short') return Boolean(hasUltraFoe && (d.id !== 's_report' || ultraFoe?.st?.hype > 0));
      const st = getCardStats(b, c, d);
      if (!soloUltra && (d.type === 'attack' || st.dmg != null)) {
        if (normCardId(d.id) === 'dk_highbeam' && !core.hasVulnEnemy) return false;
        if ((d.id === 't_slam' || d.id === 't_switch') && core.curBlock <= 0) return false;
        if (d.id === 'gc' && core.junkCount <= 0) return false;
        if (d.id === 'x_ship' && core.handJunkCount <= 0) return false;
        if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
        if ((hasGradientFoe || hasFeedFoe) && tankiestFoe && !stripsBlock(d.id)) {
          const evalFoe = tankiestFoe.slim ? { ...tankiestFoe, slim: false } : tankiestFoe;
          const dmg = helpers.estimateCardDamage(b, c, d, st, evalFoe, core.junkCount, b.cost(c), core.handJunkCount);
          const minPerCycle = (hasGradientFoe ? 6 : 0) + (hasFeedFoe ? 12 : 0);
          if (dmg <= minPerCycle) return false;
        }
        return true;
      }
      if (st.riir && !soloUltra) return true;
      return false;
    };
    const hasSuperLoopOffensivePayload = b.hand.some(isSuperLoopOffensiveCard);
    const superLoopMaxPlays = b.far ? 60 : 140;
    const xCostPerEnergyDmg = (() => {
      if (!core.hasUnlethalXCostInHand) return 0;
      let best = 0;
      for (const c of b.hand) {
        if (!c || c.neg || helpers.isCardLocked(b, c)) continue;
        const d = CARDS[c.id];
        if (!d || d.cost !== 'X' || b.cost(c) !== 'X') continue;
        const st = getCardStats(b, c, d);
        if (d.id === 's_prompt') {
          if (hasUltraFoe) best = Math.max(best, (st.pct || 6) * (b.player?.st?.audit ? 2 : 1) * 4);
        } else if (tankiestFoe) {
          const evalFoe = tankiestFoe.slim ? { ...tankiestFoe, slim: false } : tankiestFoe;
          const basePerHit = b.outgoing(st.dmg || 8) * (evalFoe.st?.vuln ? 1.5 : 1) * (b.player?.st?.macro ? 2 : 1);
          best = Math.max(best, basePerHit);
        }
      }
      return best;
    })();
    const isSuperLoopSafeEnergyCard = c => {
      if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
      const d = CARDS[c.id];
      if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
      const dn = helpers.normCardId(d.id);
      if (dn === 'later' || dn === 'nt_offline' || d.id === 'bl_skip' || d.id === 'dk_shutdown' || d.id === 'dk_nap' || d.id === 'ds_upper' || d.id === 'op_last') return false;
      if (!H.cfg.godMode && (dn === 'leak' || dn === 'lv_margin' || d.id === 'op_adren' || d.id === 'lq_flash')) return false;
      const st = getCardStats(b, c, d);
      const en = d.id === 'op_tempo' ? (b.flags?.hits || 0) : (st.en || st.e || 0);
      if (en <= 0) return false;
      if ((hasGradientFoe || hasFeedFoe) && !soloUltra) {
        const enemyBlockPerCycle = (hasGradientFoe ? 24 : 0) + (hasFeedFoe ? 16 : 0);
        if (xCostPerEnergyDmg * en <= enemyBlockPerCycle) return false;
      }
      return true;
    };
    const hasSuperLoopSafeEnergyCard = b.hand.some(isSuperLoopSafeEnergyCard);
    const xCostSuperPumpActive = Boolean(
      core.hasUnlethalXCostInHand &&
        hasSuperLoopSafeEnergyCard &&
        core.autoPlaysThisTurn < superLoopMaxPlays - 4
    );
    const isSuperLoopDrawTutorCard = c => {
      if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute' || c.id === 'd_npm') return false;
      const d = CARDS[c.id];
      if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
      const dn = helpers.normCardId(d.id);
      if (!H.cfg.godMode && (dn === 'leak' || dn === 'lv_margin' || d.id === 'op_adren' || d.id === 'lq_flash')) return false;
      const st = getCardStats(b, c, d);
      return (st.draw || 0) >= 2;
    };
    const hasSuperLoopDrawTutor = Boolean(
      !hasSuperLoopOffensivePayload &&
        !xCostSuperPumpActive &&
        !hasGradientFoe &&
        !hasFeedFoe &&
        core.hasDrawableCards &&
        b.hand.length <= 7 &&
        core.autoPlaysThisTurn < (b.far ? 28 : 48) &&
        b.hand.some(isSuperLoopDrawTutorCard)
    );
    const hasSuperLoopPayload =
      hasSuperLoopOffensivePayload ||
      xCostSuperPumpActive ||
      hasSuperLoopDrawTutor ||
      (!hasGradientFoe &&
        !hasFeedFoe &&
        b.hand.some(c => {
          if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
          const d = CARDS[c.id];
          if (!d || d.type === 'power' || d.type === 'junk' || d.cost === 'X' || c.neg) return false;
          const st = getCardStats(b, c, d);
          if (d.id === 't_double' && core.curBlock >= 10) return true;
          if ((st.block || 0) + (st.tb || 0) + (st.mb || 0) > 0 && (core.needBlock > 0 || tankSoakNeed > 0 || mateNeedsBlock)) return true;
          if ((st.heal || 0) + (st.th || 0) > 0 && (core.playerHp < core.playerMaxHp || totalTeamMissingHp > 0)) return true;
          return false;
        }));
    const superLoopHandJammedForX = Boolean(
      xCostSuperPumpActive &&
        forksUpInHand.length >= 2 &&
        clonesInHand.length >= 1 &&
        b.hand.length >= 10
    );
    const hasReadyFreeSuperPayload = b.hand.some(c => {
      if (!c.temp || c.neg || c.id === 'clone' || c.id === 'fork_fork' || !b.canPlay(c)) return false;
      const d = CARDS[c.id];
      if (!d || d.type === 'junk' || d.kw?.includes('unplayable') || d.cost === 'X') return false;
      if ((Number(b.cost(c)) || 0) !== 0) return false;
      if (d.rarity === 'short' && d.id !== 's_plug' && !hasUltraFoe) return false;
      if (d.id === 's_report' && !(ultraFoe?.st?.hype > 0)) return false;
      if ((d.id === 'x_heal' || d.id === 'dk_candle') && core.playerHp >= core.playerMaxHp) return false;
      if (normCardId(d.id) === 'dk_highbeam' && !core.hasVulnEnemy) return false;
      if (normCardId(d.id) === 'dk_generator' && (!b.run?.dark || dk.isDarkSlay || (dk.darkLight ?? 100) >= 85)) return false;
      if (d.id === 'gc' && core.junkCount <= 0) return false;
      if (d.id === 'x_ship' && core.handJunkCount <= 0) return false;
      if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
      if ((d.id === 't_slam' || d.id === 't_switch' || d.id === 't_double') && core.curBlock <= 0) return false;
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
    const remPumpPlays = Math.max(0, maxPumpPlays - core.autoPlaysThisTurn);
    const tankiestIsGradient = Boolean(tankiestFoe && enemyKind(tankiestFoe) === 'gradient');
    const tankiestIsFeed = Boolean(tankiestFoe && tankiestFoe.id === 'feed');
    let bsodPumpCanKill = false;
    const hasFinisherCardInHand = Boolean(
      tankiestFoe &&
        b.hand.some(c => {
          if (c.neg || helpers.isCardLocked(b, c)) return false;
          const isBlockFin = hasGplRelic && (c.id === 't_slam' || c.id === 't_switch');
          if (isBlockFin && (tankiestIsGradient || tankiestIsFeed)) return false;
          const isFin = c.id === 'drop' || c.id === 'fork_army' || isBlockFin;
          if (!isFin) return false;
          const d = CARDS[c.id];
          const st = d ? getCardStats(b, c, d) : {};
          if (tankiestIsFeed && c.id === 'drop' && (st.per || 4) <= 4) return false;
          const hitFoe =
            tankiestFoe.st?.dodge && !helpers.isSureOrAoe(d)
              ? { ...tankiestFoe, st: { ...tankiestFoe.st, dodge: 0 } }
              : tankiestFoe;
          const curDmg = d ? helpers.estimateCardDamage(b, c, d, st, hitFoe, core.junkCount, b.cost(c), core.handJunkCount) : 0;
          const unslimmedFoe = hitFoe.slim ? { ...hitFoe, slim: false } : hitFoe;
          const unslimmedDmg = d
            ? helpers.estimateCardDamage(b, c, d, st, unslimmedFoe, core.junkCount, b.cost(c), core.handJunkCount)
            : 0;
          if (c.id === 'fork_army' && (unslimmedDmg <= 0 || (tankiestIsFeed && unslimmedDmg / Math.max(1, st.times || 1) <= 4))) return false;
          if (bsodFoe && remPumpPlays > 0) {
            const bsodCur = helpers.estimateCardDamage(b, c, d, st, bsodFoe, core.junkCount, b.cost(c), core.handJunkCount);
            const perPlayGain =
              c.id === 'drop'
                ? (st.per || 4)
                : c.id === 'fork_army'
                  ? (st.times > 0 ? bsodCur / st.times : b.outgoing(st.dmg || 3))
                  : 2;
            if (bsodCur + perPlayGain * remPumpPlays >= bsodEffHp) bsodPumpCanKill = true;
          }
          if (hitFoe.slim && curDmg < tankiestEffHp) {
            return unslimmedDmg < Math.max(1, tankiestEffHp - 1);
          }
          return curDmg < tankiestEffHp;
        })
    );
    const blockTargetDemand = Math.max(core.needBlock, tankSoakNeed);
    const hasRaiiInHandNeedBlock =
      blockTargetDemand > 0 &&
      b.hand.some(c => {
        if (c.id !== 'raii' || c.neg || helpers.isCardLocked(b, c)) return false;
        const st = getCardStats(b, c, CARDS.raii);
        return (st.block || 0) < blockTargetDemand;
      });
    const thermalPumpLimit = b.far ? 50 : 120;
    const cloneLoopThermalXCost = Boolean(
      cloneLoopAvailable &&
        hasThermalRelic &&
        core.hasUnlethalXCostInHand &&
        core.autoPlaysThisTurn < thermalPumpLimit &&
        (!hasGradientFoe || xCostPerEnergyDmg > 60) &&
        (!hasFeedFoe || xCostPerEnergyDmg > 40)
    );
    const hasUnaffordableUsefulCard =
      hasThermalRelic &&
      (cloneLoopThermalXCost ||
        b.hand.some(c => {
          if (c.neg || helpers.isCardLocked(b, c) || c.id === 'clone' || c.id === 'fork_fork') return false;
          const d = CARDS[c.id];
          if (!d || d.type === 'junk' || d.kw?.includes('unplayable')) return false;
          const cst = b.cost(c);
          if (cst === 'X') return core.hasUnlethalXCostInHand && b.energy < 4;
          const cn = Number(cst) || 0;
          return cn > b.energy - igniteCost && cn <= 4;
        }));

    const cloneLoopDirectKill = Boolean(cloneLoopAvailable && !soloUltra && (hasEffectPower || (hasGplRelic && hasZeroPower)));
    const cloneLoopDirectHeal = Boolean(cloneLoopAvailable && hasEffectPower && core.playerHp < core.playerMaxHp);
    const cloneLoopPumpKill = Boolean(cloneLoopAvailable && !soloUltra && hasFinisherCardInHand && core.autoPlaysThisTurn < maxPumpPlays);
    const cloneLoopDefense = Boolean(
      cloneLoopAvailable &&
        core.autoPlaysThisTurn < maxPumpPlays &&
        ((hasGplRelic &&
          (core.needBlock > 0 ||
            tankSoakNeed > 0 ||
            (isCoopBattle && (b.player?.st?.bond || 0) > 0 && maxMateUnblockedDmg > 0))) ||
          hasRaiiInHandNeedBlock ||
          (b.has?.('dongle') && (b.playedThisTurn || 0) < 3 && core.needBlock > 0))
    );
    const cloneLoopEnergy = Boolean(
      cloneLoopAvailable &&
        hasUnaffordableUsefulCard &&
        (cloneLoopThermalXCost || core.autoPlaysThisTurn < maxPumpPlays)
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
        core.autoPlaysThisTurn < (b.far ? 8 : 10) &&
        !b.hand.some(c => c.id === 'drop' || c.id === 'raii') &&
        helpers.hasDeckCard(b, (_c, d) => d.id === 'drop' || d.id === 'raii')
    );

    const reactSafeForLoop = !hasReactActive || (b.player?.st?.effect || 0) >= 6 || (hasGplRelic && hasZeroPower);
    const superLoopSafe =
      H.cfg.godMode ||
      (core.conflictCount === 0 &&
        !hasRuleSkill &&
        !hasRuleMany &&
        reactSafeForLoop &&
        (!hasBsodAlive || core.curBlock >= 36 || hasGplRelic || hasSuperLoopOffensivePayload));
    const cloneForkSuperActive = Boolean(superLoopState && superLoopSafe && (!hasGradientFoe || !soloUltra || xCostSuperPumpActive));
    const bsodSafeForLoop =
      !hasBsodAlive ||
      core.curBlock >= 36 ||
      cloneLoopDirectKill ||
      (cloneLoopPumpKill && bsodPumpCanKill) ||
      hasRaiiInHandNeedBlock ||
      (hasGplRelic && (playableZeroClones.some(c => c.temp) || cloneLoopReady || canPay1IgniteCloneLoop));
    const cloneLoopBaseSafe =
      H.cfg.godMode || (core.conflictCount === 0 && !hasRuleSkill && !hasRuleMany && reactSafeForLoop && bsodSafeForLoop);
    const cloneLoopBeatsGradient =
      (!hasGradientFoe && !hasFeedFoe) ||
      cloneLoopDirectKill ||
      cloneLoopPumpKill ||
      cloneLoopThermalXCost ||
      (hasGplRelic && cloneLoopDefense);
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

    const hasAnyClonePayoff = Boolean(
      hasEffectPower ||
        (hasGplRelic && (hasZeroPower || core.needBlock > 0 || tankSoakNeed > 0)) ||
        hasFinisherCardInHand ||
        hasRaiiInHandNeedBlock ||
        hasUnaffordableUsefulCard
    );
    const genIgniteCloneIdx = (() => {
      if (!b.ch2 || !b.gen || !Array.isArray(b.recent) || !b.recent.length || b.hand.length >= 9) return -1;
      if (!superLoopSafe || hasPlayableLoopEnablerPower || cloneForkSuperActive || cloneLoopActive) return -1;
      if (helpers.canCloneFork() && hasSuperLoopPayload && clonesInHand.length >= 1 && forksUpInHand.length >= 1) {
        const idx = b.recent.findIndex(rc => rc.id === 'clone' || (rc.id === 'fork_fork' && rc.up));
        if (idx >= 0) return idx;
      }
      if (helpers.canCloneSelfLoop() && clonesInHand.length >= 1 && hasAnyClonePayoff && cloneLoopBaseSafe && cloneLoopBeatsGradient) {
        const idx = b.recent.findIndex(rc => rc.id === 'clone');
        if (idx >= 0) return idx;
      }
      return -1;
    })();

    return {
      cloneLoopAvailable,
      cloneLoopReady,
      canPay1IgniteCloneLoop,
      igniteCost,
      canForkIgniteLoop,
      hasPlayableLoopEnablerPower,
      cloneLoopDirectKill,
      cloneLoopThermalXCost,
      cloneLoopActive,
      superLoopState,
      cloneForkSuperActive,
      xCostSuperPumpActive,
      hasSuperLoopDrawTutor,
      superLoopHandJammedForX,
      hasReadyFreeSuperPayload,
      genIgniteCloneIdx,
    };
  },

  score({ H, S, helpers, b, alive }, ctx, c) {
    if (c.specialHandled) return;
    const { CARDS } = S;
    const { getCardStats, willEnemyRevive, estimateCardDamage } = helpers;
    const cl = ctx.cloneLoop;
    const { card, def, baseId, costNum, pickUid, isCloneLoopPlay } = c;
    const soloUltra = Boolean(ctx.ch2?.soloUltra);
    const isCoopBattle = Boolean(ctx.coop?.isCoopBattle);

    if (baseId === 'clone' || baseId === 'fork_fork') {
      const isFork = baseId === 'fork_fork';
      if (isCloneLoopPlay) {
        c.score += 2000 + (card.temp ? 40 : 0);
      } else if ((def.id === 'clone' || def.id === 'fork_fork') && (cl.cloneForkSuperActive || cl.superLoopHandJammedForX)) {
        // Preserve the non-active template piece (`fork_fork+` in State A/C, `clone+` in State B, or while unjamming a 10-card hand)
        c.abort = 'cloneLoop:preserve-super-template';
        return;
      } else if (H.cfg.infEnergy && ctx.autoPlaysThisTurn >= 10) {
        c.score += -20;
      } else {
        const picked = pickUid != null ? b.hand.find(x => x.uid === pickUid) : null;
        const pDef = picked ? CARDS[picked.id] : null;
        const pBase = pDef ? normCardId(pDef.id) : '';
        const pVal = picked ? helpers.evalCopyTargetValue(b, picked, ctx) : 0;
        const pStats = picked && pDef ? getCardStats(b, picked, pDef) : {};
        const pBaseC = picked && pDef ? (picked.up && pDef.up?.cost != null ? pDef.up.cost : pDef.cost) : 0;
        const pEn =
          pDef && pBase !== 'later' && pBase !== 'nt_offline' && pDef.id !== 'bl_skip' && pDef.id !== 'dk_shutdown' && pDef.id !== 'dk_nap' && pDef.id !== 'ds_upper' && pDef.id !== 'op_last'
            ? (pDef.id === 'op_tempo' ? (b.flags?.hits || 0) : (pStats.en || pStats.e || pStats.me || 0))
            : 0;
        const pDraw = (pStats.draw || 0) + (pStats.td || 0);
        const isEnergyEngineTarget = pEn > 0;
        const isDrawEngineTarget = pDraw >= 2 && b.hand.length <= 8;
        const isUltraPriorityTarget = Boolean(
          pDef && (pDef.id === 's_plug' || pDef.id === 'inj_system' || pDef.id === 'p_restore' || pDef.id === 'd_catch')
        );
        const isHighSetupTarget = Boolean(
          pDef &&
            (pDef.type === 'power' ||
              pDef.id === 'ds_open' ||
              pDef.id === 'ds_distill' ||
              pDef.id === 'ds_r1' ||
              pDef.id === 'ds_price' ||
              pDef.id === 'ds_roar' ||
              pBase === 'dk_strobe' ||
              pBase === 'dk_torch' ||
              pDef.id === 'dk_paper' ||
              pDef.id === 'x_mock' ||
              pDef.id === 'inj_tokens' ||
              pDef.id === 'x_short' ||
              pBase === 'online' ||
              pBase === 'deprecated' ||
              pDef.id === 'macro' ||
              pBase === 'tab_accept' ||
              pDef.id === 'x_paste' ||
              pDef.id === 's_audit' ||
              pDef.id === 'p_power' ||
              pDef.id === 'p_pair' ||
              pDef.id === 'p_canary' ||
              pBase === 'fork_upstream')
        );
        if (costNum === 0) {
          let sc = Math.max(610, 240 + pVal * 2.2);
          if ((isEnergyEngineTarget || isUltraPriorityTarget) && b.hand.length <= 9) sc += 900;
          else if ((isDrawEngineTarget || isHighSetupTarget) && b.hand.length <= 9) sc += 620;
          c.score += sc;
        } else {
          const pGivesDefense = Boolean(
            pDef &&
              ((pStats.block || 0) + (pStats.tb || 0) > 0 ||
                (pStats.confuse || 0) > 0 ||
                pDef.id === 'd_catch' ||
                pDef.id === 't_freeze' ||
                (pDef.id === 't_double' && ctx.curBlock > 0))
          );
          const pKillsLethal = Boolean(
            picked &&
              pDef &&
              !soloUltra &&
              alive.length === 1 &&
              (pDef.type === 'attack' || pStats.dmg != null) &&
              !willEnemyRevive(b, alive[0]) &&
              estimateCardDamage(b, picked, pDef, pStats, alive[0], ctx.junkCount, pBaseC, ctx.handJunkCount) >=
                alive[0].hp + (alive[0].block || 0) + (alive[0].st?.shell || 0)
          );
          const wouldDieWithoutBlock = Boolean(
            !H.cfg.godMode &&
              !ctx.isLastStand &&
              b.energy === costNum &&
              ctx.needBlock > 0 &&
              ctx.playerHp - ctx.endTurnSelfDmg <= ctx.needBlock &&
              ctx.hasPlayableBlock &&
              !pGivesDefense &&
              !pKillsLethal
          );
          if (wouldDieWithoutBlock) {
            c.score += 80;
          } else {
            let sc = Math.min(760, Math.max(120, pVal * 2.4));
            if (isEnergyEngineTarget && pEn >= 2 && b.hand.length <= 9) sc = Math.max(sc, 1520);
            else if (isEnergyEngineTarget && pEn >= 1 && pDraw >= 1 && b.hand.length <= 9) sc = Math.max(sc, 1450);
            else if (isUltraPriorityTarget && pVal >= 120 && b.hand.length <= 9) sc = Math.max(sc, 1280);
            else if (isHighSetupTarget && pVal >= 100 && b.hand.length <= 9) sc = Math.max(sc, 950);
            else if (typeof pBaseC === 'number' && pBaseC >= 2 && pVal >= 75) sc = Math.max(sc, 380 + pVal);
            else if (isHighSetupTarget && pVal >= 80) sc = Math.max(sc, 360 + pVal);
            else if (isFork) sc = Math.max(sc, 610);
            c.score += sc;
          }
        }
      }
    }

    // During `clone`+`fork_fork+` super-loop, immediately fire freshly minted 0-cost `temp` payload cards
    if (cl.cloneForkSuperActive && card.temp && costNum === 0 && def.id !== 'clone' && def.id !== 'fork_fork' && c.score > 0) {
      c.score += 2200;
    }

    // Play infinite-loop enabler powers (`d_effect`, `t_zero`+`gpl`, `p_shared`+`gpl`) BEFORE starting the `clone` loop!
    if (
      cl.cloneLoopAvailable &&
      cl.hasPlayableLoopEnablerPower &&
      ((def.id === 'd_effect' && !(b.player?.st?.effect > 0)) ||
        (def.id === 't_zero' && b.has?.('gpl') && !(b.player?.st?.zero > 0)) ||
        (def.id === 'p_shared' && b.has?.('gpl') && isCoopBattle && !b.player?.st?.bond))
    ) {
      c.score += 1800;
    }
  },

  orderRules: [
    // Activate loop-enabler powers (`d_effect` / `t_zero`+`gpl` / `p_shared`+`gpl`) BEFORE starting or spending `clone`/`fork_fork`
    {
      id: 'cloneLoop:enabler-before-loop',
      priority: 94,
      inheritScore: true,
      before: (a, ctx) =>
        Boolean(
          ctx.cloneLoop?.cloneLoopAvailable &&
            ctx.cloneLoop?.hasPlayableLoopEnablerPower &&
            ((a.def.id === 'd_effect' && !(ctx.b.player?.st?.effect > 0)) ||
              (a.def.id === 't_zero' && ctx.b.has?.('gpl') && !(ctx.b.player?.st?.zero > 0)) ||
              (a.def.id === 'p_shared' && ctx.b.has?.('gpl') && ctx.coop?.isCoopBattle && !ctx.b.player?.st?.bond))
        ),
      after: c => Boolean(c.isCloneLoopPlay || c.def.id === 'clone' || c.def.id === 'fork_fork'),
      requireAffordBoth: false,
    },
    // During active Super-Loop, run loop steps & freshly minted `temp` payloads BEFORE spending original non-`temp` cards (keeps `coffee+`/`zero_cost+` templates alive!)
    {
      id: 'cloneLoop:super-before-originals',
      priority: 92,
      inheritScore: true,
      before: (a, ctx) =>
        Boolean(
          ctx.cloneLoop?.cloneForkSuperActive &&
            (a.isCloneLoopPlay || (a.card.temp && a.costNum === 0 && a.def.id !== 'clone' && a.def.id !== 'fork_fork'))
        ),
      after: (c, ctx) =>
        Boolean(
          ctx.cloneLoop?.cloneForkSuperActive &&
            !c.isCloneLoopPlay &&
            !c.card.temp &&
            !c.off?.killsAll &&
            !c.off?.clearsCurrentWave
        ),
      requireAffordBoth: false,
    },
    // Play `clone`/`fork_fork` BEFORE its chosen target (`coffee`, `zero_cost`, `x_token`, 2E+ bomb) so move/exhaust targets aren't consumed first
    {
      id: 'cloneLoop:copy-before-target',
      priority: 90,
      inheritScore: true,
      before: (a, ctx) =>
        !a.isCloneLoopPlay &&
        (a.baseId === 'clone' || a.baseId === 'fork_fork') &&
        a.pickUid != null &&
        a.score > 0 &&
        !(ctx.cloneLoop?.cloneLoopAvailable && ctx.cloneLoop?.hasPlayableLoopEnablerPower),
      after: c => c.baseId !== 'clone' && c.baseId !== 'fork_fork',
      when: (ctx, a, c) => {
        if (a.pickUid !== c.card.uid) return false;
        if (a.costNum === 0) return true;
        const en =
          c.baseId === 'later' || normCardId(c.def.id) === 'nt_offline' || c.def.id === 'bl_skip' || c.def.id === 'dk_shutdown' || c.def.id === 'dk_nap' || c.def.id === 'ds_upper' || c.def.id === 'op_last'
            ? 0
            : c.def.id === 'op_tempo'
              ? (ctx.b.flags?.hits || 0)
              : (c.stats.en || c.stats.e || 0);
        if (en >= a.costNum) return true;
        if (c.costNum === 0 && (c.def.kw?.includes('move') || c.def.kw?.includes('exhaust'))) return true;
        return c.costNum >= 2;
      },
      requireAffordBoth: true,
    },
    // Unjam a 10-card hand during `clone`+`fork_fork+` energy-stack super-loop by playing a non-drawing filler BEFORE firing X-cost or burning templates
    {
      id: 'cloneLoop:unjam-hand-before-xcost',
      priority: 91,
      inheritScore: true,
      before: (a, ctx) =>
        Boolean(
          ctx.cloneLoop?.superLoopHandJammedForX &&
            a.rawCost !== 'X' &&
            a.def.id !== 'clone' &&
            a.def.id !== 'fork_fork' &&
            a.effectiveDraw === 0 &&
            !(a.stats.en || a.stats.e) &&
            !a.hasHaltBug
        ),
      after: (c, ctx) =>
        Boolean(
          ctx.cloneLoop?.superLoopHandJammedForX &&
            !c.off?.killsAll &&
            !c.off?.clearsCurrentWave &&
            (c.rawCost === 'X' || c.effectiveDraw > 0 || (c.stats.en || c.stats.e))
        ),
      requireAffordBoth: false,
    },
  ],
};
