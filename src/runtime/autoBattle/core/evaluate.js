// Core single-card evaluation pipeline:
// gates (core + active modes) -> offense & survival sim -> special / baseline / mode scoring -> postScore -> reason label.

import { isGiftableBlockCard } from '../remote.js';
import { simulateOffense } from './offense.js';
import { computeSelfHpCosts, simulateSurvival } from './survival.js';
import { resolveCardReason } from './reasons.js';

export function evaluateCard(H, S, helpers, b, alive, ctx, card, { gatedLog = null } = {}) {
  const { CARDS } = S;
  const {
    normCardId,
    stripsBlock,
    cracksShellInstant,
    getCardStats,
    willEnemyRevive,
    pickBestTarget,
    pickSecondaryCard,
  } = helpers;

  const reject = reason => {
    if (gatedLog && card) gatedLog.push({ id: card.id || 'urge', uid: card.uid, reason });
    return null;
  };

  // Chapter 3 Hard Mode `faith` FTT Urge card (`card.urge != null`)
  if (card?.urge != null) {
    if (!b.canPlay(card)) return null;
    if (!H.cfg.godMode && ctx.playerHp <= 3) return reject('ops:urge-lethal');
    return {
      card,
      def: { id: card.id || 'urge', type: 'urge', n: {} },
      baseId: 'urge',
      normId: 'urge',
      stats: {},
      bugs: [],
      hasJsonBug: false,
      hasHaltBug: false,
      rawCost: 0,
      costNum: 0,
      freeHandSlots: Math.max(0, 10 - (b.hand.length - 1)),
      effectiveDraw: 1,
      blockGain: 0,
      condBaseHitDmg: 0,
      targetIdx: -1,
      targetObj: alive[0],
      pickUid: null,
      isCloneLoopPlay: false,
      off: {},
      surv: {},
      selfCosts: {},
      score: ctx.hasPlayableAttack ? 8 : 22,
      reason: 'BUY FTT',
      giftAllyBlock: false,
    };
  }

  const def = CARDS[card.id];
  if (!def || !b.canPlay(card)) return null;
  if (card.neg) return reject('core:negated');

  const baseId = def.pic || def.id;
  const normId = normCardId(def.id);
  const stats = getCardStats(b, card, def);
  const rawCost = b.cost(card);
  const costNum = rawCost === 'X' ? b.energy : (Number(rawCost) || 0);
  const freeHandSlots = Math.max(0, (ctx.maxHandSize || 10) - (b.hand.length - 1));
  const hasFollowUpAttack = ctx.hasFollowUpAttackAfter(card, costNum);
  const bugs = card.bugs || [];
  const hasJsonBug = bugs.includes('json');
  const hasHaltBug = bugs.includes('halt');

  // Empty battlefield guard (Purge Boss downtime / Alameda K-Line with 0 active enemies)
  if (!alive.length) {
    if (
      def.target === 'enemy' ||
      ((def.target === 'all' || def.target === 'random') &&
        (def.type === 'attack' ||
          stats.dmg != null ||
          (!stats.block && !stats.draw && !stats.heal && !stats.en && !stats.e && def.type !== 'power')))
    ) {
      return reject('core:no-alive-target');
    }
  }

  // X-cost cards deal 0 hits when top-left cost is 0 (`card.free`) or energy is 0
  if (def.cost === 'X' && (rawCost !== 'X' || b.energy <= 0)) return reject('core:xcost-zero');

  // Finite `wear` skill guard
  const co = ctx.coop || {};
  const wearSkillHelpsTeam = Boolean(
    co.isCoopBattle &&
      ((co.tankSoakNeed || 0) > 0 ||
        (co.mateNeedsBlock && ((stats.weak || 0) > 0 || (co.mateInLethalDanger && isGiftableBlockCard(CARDS, card)))))
  );
  if (stats.wear != null && def.type === 'skill' && ctx.needBlock === 0 && !wearSkillHelpsTeam && (ctx.incomingDmg === 0 || !stats.weak)) {
    return reject('dark:wear-skill-skip');
  }

  const targetIdx = pickBestTarget(b, card, def, stats, alive, ctx.junkCount, rawCost, ctx.handJunkCount);
  const targetObj = targetIdx >= 0 ? b.enemies[targetIdx] : alive[0];

  if (def.id === 'bench' && !(targetObj?.st?.riir > 0)) return reject('ch1:bench-no-riir');

  const env = { H, S, helpers, b, alive };
  const c = {
    card,
    def,
    baseId,
    normId,
    stats,
    bugs,
    hasJsonBug,
    hasHaltBug,
    rawCost,
    costNum,
    freeHandSlots,
    hasFollowUpAttack,
    targetIdx,
    targetObj,
    pickUid: null,
    isCloneLoopPlay: false,
    score: 0,
    specialHandled: false,
    giftAllyBlock: false,
    savesForgetBlock: false,
    delayedByForget: false,
    abort: null,
  };

  // 1. Run active mode gates
  const isBpCancelled = Boolean(ctx.ch4?.isNextCardBpCancelled);
  for (const mode of ctx.activeModes) {
    if (mode.gate) {
      const gateReason = mode.gate(env, ctx, c);
      if (gateReason) return reject(gateReason);
    }
  }

  // 2. Pre-damage self-HP costs & anti-suicide / self-bleed guards (bypassed when `leader.bp` cancels execution!)
  const selfCosts = computeSelfHpCosts(b, ctx, { card, def, baseId, stats, bugs });
  const { preDamageSelfHp, selfHpCost, blameCardSelfHp } = selfCosts;
  c.selfCosts = selfCosts;

  if (!H.cfg.godMode && !isBpCancelled && preDamageSelfHp > 0 && ctx.playerHp <= preDamageSelfHp) return reject('core:pre-dmg-suicide');
  if (!H.cfg.godMode && !isBpCancelled && baseId === 'unwrap' && ctx.playerHp <= selfHpCost) return reject('core:unwrap-suicide');

  const blameRawAoeDmg = (b.player?.st?.blame || 0) * blameCardSelfHp;
  const blameKillsAllNow =
    blameRawAoeDmg > 0 &&
    alive.length > 0 &&
    alive.every(e => !e.def?.ultra && !willEnemyRevive(b, e) && blameRawAoeDmg >= e.hp);

  if (!H.cfg.godMode && !isBpCancelled) {
    if ((baseId === 'leak' || baseId === 'lv_margin' || def.id === 'op_adren') && !blameKillsAllNow && (H.cfg.infEnergy || !ctx.needsMoreEnergy)) {
      return reject('core:self-bleed-energy-skip');
    }
    if (
      def.id === 'nightly' &&
      (H.cfg.infEnergy ||
        ctx.totalEnemyHp <= 30 ||
        ctx.playerHp <= Math.max(24, Math.floor(ctx.playerMaxHp * 0.4)) ||
        ((b.player?.st?.nightly || 0) >= 1 && ctx.playerHp <= Math.floor(ctx.playerMaxHp * 0.65)))
    ) {
      return reject('core:nightly-skip');
    }
    if (def.id === 'transmute' && ctx.playerHp <= Math.max(15, selfHpCost + ctx.hpReserve + 4)) {
      return reject('core:transmute-low-hp');
    }
  }

  // 3. Secondary card selection (`clone` / `fork_fork` / `x_paste` / `transmute` / `st_cold` / `lq_swap` / `lq_burn`)
  const cl = ctx.cloneLoop || {};
  const isSuperLoopStep = Boolean(
    cl.cloneForkSuperActive &&
      !cl.hasReadyFreeSuperPayload &&
      ((cl.superLoopState === 'A' && def.id === 'clone' && (costNum === 0 || cl.canPay1IgniteCloneLoop)) ||
        (cl.superLoopState === 'B' && def.id === 'fork_fork' && card.up && costNum === 0) ||
        (cl.superLoopState === 'C' && def.id === 'clone' && costNum === 0))
  );
  const superLoopPick = !isSuperLoopStep
    ? null
    : cl.superLoopState === 'A'
      ? 'fork_fork'
      : cl.superLoopState === 'B'
        ? 'clone'
        : 'payload';
  const isCloneLoopPlay = Boolean(
    isSuperLoopStep ||
      (cl.cloneLoopActive &&
        ((def.id === 'clone' && (cl.cloneLoopReady ? costNum === 0 : cl.canPay1IgniteCloneLoop)) ||
          (def.id === 'fork_fork' && cl.canForkIgniteLoop)))
  );
  c.isCloneLoopPlay = isCloneLoopPlay;

  if (def.pick) {
    const pickUid = pickSecondaryCard(b, card, def, {
      allowCloneLoop: isCloneLoopPlay && !isSuperLoopStep,
      superLoopPick,
      ctx,
    });
    if (pickUid == null) return reject('core:no-secondary-pick');
    c.pickUid = pickUid;
  }

  // 4. Offense & survival simulation
  const evalCtx = {
    card,
    def,
    baseId,
    normId,
    stats,
    bugs,
    hasJsonBug,
    hasHaltBug,
    rawCost,
    costNum,
    targetIdx,
    targetObj,
    pickUid: c.pickUid,
    isCloneLoopPlay,
    blameRawAoeDmg,
    blameKillsAllNow,
  };
  const off = simulateOffense(S, helpers, b, alive, ctx, evalCtx);
  if (off.holdBenchEarly && !isBpCancelled) return reject('ch1:bench-hold');
  c.off = off;

  const surv = simulateSurvival(H, S, helpers, b, alive, ctx, evalCtx, off, selfCosts);
  if (surv.blocked && !isBpCancelled) return reject('core:anti-suicide');
  c.surv = surv;

  // Derived candidate metrics shared across modes & ordering rules
  const baseBlock =
    surv.passiveCardBlock +
    surv.archiveBlockNow +
    (surv.rvHookStolenBlock || 0) +
    surv.tCheckBlock +
    (def.id === 'lv_hedge' && b.flags?.levered ? (stats.block || 0) : 0) +
    (stats.tb || 0) +
    (def.id === 't_double' ? ctx.curBlock : 0) +
    (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
    (def.id === 'x_same' ? (targetObj?.block || 0) : 0);
  const blockGain = hasJsonBug ? surv.passiveCardBlock : baseBlock;
  c.blockGain = blockGain;

  const condCardDraw =
    baseId === 't_check'
      ? (ctx.curBlock >= 10 ? (stats.draw || 0) : 0)
      : baseId === 'lq_arb'
        ? ((b.player?.st?.liq || 0) > 0 ? (stats.draw || 0) : 0)
        : def.id === 'lv_long'
          ? (b.flags?.levered ? (stats.draw || 0) : 0)
          : def.id === 'op_rush'
            ? 0
            : (stats.draw || 0);
  const rawDraw =
    (baseId === 'matching' && b.anyAttack?.() ? 0 : condCardDraw) +
    (def.id === 'bl_hosts' && ctx.ch4?.firstSoftJunk ? 1 : 0) +
    (b.has?.('r4_cable') && (b.playedThisTurn || 0) === 3 ? 1 : 0) +
    (stats.td || 0) +
    (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0);
  const effectiveDraw = Math.min(rawDraw, freeHandSlots);
  c.effectiveDraw = effectiveDraw;

  c.condBaseHitDmg =
    def.id === 'op_both'
      ? Math.floor(ctx.playerHp / 2) * (stats.mul || 2)
      : def.id === 'op_exec' && targetObj && targetObj.hp <= (targetObj.maxHp || targetObj.hp) / 2
        ? (stats.dmg || 9) * 2
        : def.id === 'op_back' && targetObj && targetObj.move?.dmg == null
          ? (stats.dmg || 8) * 2
          : def.id === 'op_pop'
            ? (stats.dmg || 8) + (targetObj?.st?.vuln || 0) * (stats.per || 6)
            : baseId === 'x_idle' && targetObj && targetObj.move?.dmg == null
              ? (stats.dmg || 10) * 3
              : (stats.dmg || 0);

  // 5. Phase A: Special fixed-priority cards (when `leader.bp` cancels the next play, run `ch4` bpFeed FIRST!)
  const specialModes = isBpCancelled
    ? [...ctx.activeModes].sort((a, m) => (a.id === 'ch4' ? -1 : m.id === 'ch4' ? 1 : 0))
    : ctx.activeModes;
  for (const mode of specialModes) {
    if (mode.scoreSpecial && mode.scoreSpecial(env, ctx, c)) {
      c.specialHandled = true;
      break;
    }
  }

  // 6. Phase B + C: Core baseline + active mode scoring
  if (!c.specialHandled) {
    // 6a. Universal energy & draw engines
    const immediateEn =
      baseId === 'later' || def.id === 'dk_shutdown' || def.id === 'dk_nap' || def.id === 'ds_upper' || def.id === 'op_last' || normId === 'nt_offline' || def.id === 'bl_skip'
        ? 0
        : (stats.en || stats.e || 0);
    if (immediateEn > costNum) c.score += 650 + immediateEn * 35;
    if (baseId === 'later' || def.id === 'dk_shutdown' || def.id === 'dk_nap' || normId === 'nt_offline') {
      c.score += costNum === 0 ? 150 : 95;
    }
    if (effectiveDraw && costNum === 0) {
      c.score += 620 + effectiveDraw * 25 + (ctx.dark?.hasPlayableDsPrice && freeHandSlots >= 2 ? 200 : 0);
    } else if (effectiveDraw) {
      c.score += effectiveDraw * 22;
    }

    // 6b. Universal shell-crack / block-strip / powers
    if (cracksShellInstant(def.id) && (targetObj?.st?.shell || 0) > 0) c.score += 380;
    if (stripsBlock(def.id) && (targetObj?.block || 0) > 0) {
      c.score += targetObj.block * 5 + (hasFollowUpAttack ? 55 : 20);
    }
    if (def.type === 'power') {
      if (def.id === 'pain' && H.cfg.godMode) {
        c.score += 10;
      } else {
        c.score += ctx.totalEnemyHp > 25 || ctx.hasMoreWaves ? 165 : 70;
        if (
          def.id === 'static_life' ||
          def.id === 'd_effect' ||
          def.id === 'consensus' ||
          def.id === 'x_jit' ||
          def.id === 'fork_community' ||
          baseId === 'inj_chain' ||
          def.id === 'dk_ups'
        ) {
          c.score += 45;
        }
      }
    }

    // 6c. Universal defense (with Co-op shield-gift / bond & real-time pure-block filter)
    if (blockGain > 0) {
      const blockDemand = Math.max(ctx.needBlock, co.tankSoakNeed || 0);
      const ownCardBlock = Math.max(0, blockGain - surv.passiveCardBlock);
      const canGiftAllyBlock = Boolean(
        co.isCoopBattle &&
          !hasJsonBug &&
          ownCardBlock > 0 &&
          co.mateNeedsBlock &&
          !co.hasTankCoverActive &&
          (co.tankSoakNeed || 0) === 0 &&
          isGiftableBlockCard(CARDS, card)
      );
      const preferGiftAlly = Boolean(
        canGiftAllyBlock &&
          ((co.mateInLethalDanger && (ctx.needBlock === 0 || ctx.playerHp - ctx.endTurnSelfDmg > ctx.needBlock + 10)) ||
            (ctx.needBlock === 0 && (!(b.player?.st?.zero > 0) || (co.maxMateUnblockedDmg || 0) >= 8)))
      );
      const isDarkSlay = Boolean(ctx.dark?.isDarkSlay);
      const tinyNgSlayChip = isDarkSlay && blockDemand > 0 && blockDemand <= 6 && ctx.playerHp > Math.max(40, blockDemand * 4);
      if (preferGiftAlly) {
        const effGift = Math.min(ownCardBlock, co.maxMateUnblockedDmg || 0);
        c.score += co.mateInLethalDanger ? 320 + effGift * 10 : 95 + effGift * 7;
        c.giftAllyBlock = true;
      } else if (blockDemand > 0 && !tinyNgSlayChip) {
        const corVal = b.has?.('coroutine') && costNum > 0 ? costNum * 4 : 0;
        const netBlock = Math.max(0, blockGain - corVal);
        if (corVal > 0 && netBlock <= 1 && blockDemand <= b.energy * 4) {
          c.score += 10;
        } else {
          c.score += 110 + Math.min(blockGain, blockDemand + 4) * 5;
          if (ctx.isLiveBattle && ctx.minIncomingCd <= 1.8) c.score += 65;
          if (ctx.ch1Hard?.hasThornsFoe && !H.cfg.godMode) c.score += 90;
          if (ctx.dark?.hasAttackingZombie && !H.cfg.godMode && !H.cfg.noJunk && !isDarkSlay && !ctx.dark?.canBreakLungeThisTurn) {
            c.score += ctx.curBlock + blockGain >= ctx.incomingDmg ? 95 : 35;
          }
        }
      } else if (tinyNgSlayChip) {
        c.score += blockGain * 2;
      } else if (b.player?.st?.bond > 0 && co.isCoopBattle && co.mateNeedsBlock) {
        c.score += 80 + Math.ceil(blockGain / 2) * 6 + (co.mateInLethalDanger ? 180 : 0);
      } else if (ctx.ch1Hard?.hasThornsFoe && !H.cfg.godMode && ctx.hasPlayableAttack && ctx.curBlock < 6) {
        c.score += 120 + Math.min(blockGain, 8) * 4;
      } else if (ctx.ch1Hard?.hasVueFoe && off.totalDmg === 0) {
        c.score -= 60;
      } else if (ctx.firewallCovers && off.totalDmg === 0) {
        c.score -= 40;
      } else if (H.cfg.infEnergy && (b.player?.block || 0) >= 200) {
        c.score -= 50;
      } else if (
        ctx.isLiveBattle &&
        off.totalDmg === 0 &&
        !stats.heal &&
        !stats.th &&
        !stats.draw &&
        !stats.en &&
        !stats.e &&
        !stats.vuln &&
        !stats.weak &&
        !stats.down &&
        !stats.riir &&
        def.type !== 'power'
      ) {
        if (!ctx.energyAtCap || (ctx.allLiveIncomingDmg === 0 && !ctx.isPurgeBoss) || ctx.curBlock >= 12) {
          return reject('realtime:unneeded-pure-block');
        }
        c.score += blockGain * 2;
      } else {
        c.score += blockGain * 1.5;
      }
    } else if (hasJsonBug && baseBlock > 0) {
      c.score += baseBlock * 1.2;
    }

    // 6d. Direct heals & debuffs
    const isCoopHealCard = def.id === 'p_patch' || def.id === 'p_rolling' || def.id === 'p_restore';
    const directHeal = isCoopHealCard ? 0 : (def.id === 'dk_frisk' ? 0 : (stats.heal || 0)) + (stats.th || 0);
    if (directHeal && ctx.playerHp < ctx.playerMaxHp) {
      const effectiveHeal = Math.min(directHeal, ctx.playerMaxHp - ctx.playerHp);
      c.score += ((def.id === 'x_heal' || def.id === 'dk_candle') && effectiveHeal < 4 ? 10 : 80) + effectiveHeal * 6;
    }
    if (stats.weak && (ctx.needBlock > 0 || co.mateNeedsBlock)) c.score += 65;
    if (stats.down) c.score += ctx.incomingDmg > 0 ? 75 : (ctx.totalEnemyHp > 20 ? 45 : 0);

    // 6e. Universal offense, RIIR, recoil, X-cost, self-HP penalty
    if (off.killsAll) c.score += 3000;
    else if (off.clearsCurrentWave && !b.rule?.pure) c.score += 620;
    else if (off.killsThreat) {
      c.score += 320;
      if (ctx.isLiveBattle && targetObj && ctx.isImminentFoe(targetObj) && Number.isFinite(targetObj.cd) && targetObj.cd <= 3.5) {
        c.score += 90;
      }
    }
    if (off.totalDmg > 0) {
      const denom = Math.max(0.5, costNum);
      c.score += (off.totalDmg / denom) * 4.5 + off.totalDmg * 0.6;
      if (costNum >= 2 && b.energy === costNum && def.type === 'attack' && off.totalDmg >= 14) {
        const cheapPlayables = b.hand.filter(oc => {
          if (oc === card || oc.neg || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type === 'junk') return false;
          const ocst = b.cost(oc);
          return ocst !== 'X' && (Number(ocst) || 0) > 0 && (Number(ocst) || 0) < costNum;
        }).length;
        if (cheapPlayables < 2) c.score += 26;
      }
    } else if (hasJsonBug && stats.dmg != null) {
      c.score += (b.outgoing(stats.dmg) / Math.max(0.5, costNum)) * 2.5;
    }
    if (stats.riir) {
      const hits = def.target === 'all' ? alive.length : (stats.times || 1);
      const perHitRiir = stats.riir + (b.player?.st?.martyr || 0);
      c.score += perHitRiir * hits * 4;
      if (ctx.ch1Hard?.hasThornsFoe && !H.cfg.godMode && def.type !== 'attack') c.score += 110;
    }
    if (off.recoilRaw > 0 && !off.killsAll && !H.cfg.godMode) {
      c.score -= off.recoilRaw * (surv.overflowRecoilHp > 0 ? 18 : 8);
    }
    if (rawCost === 'X' && b.energy < 2 && !H.cfg.infEnergy && !off.killsAll) c.score -= 40;
    if (surv.effectiveSelfHpCost > 0 && !H.cfg.godMode) c.score -= surv.effectiveSelfHpCost * 4;

    // 6f. Active mode scoring bonuses
    for (const mode of ctx.activeModes) {
      if (mode.score) {
        mode.score(env, ctx, c);
        if (c.abort) return reject(c.abort);
      }
    }
  }

  // 7. Phase D: Post-score global modifiers & pacing (bsod/react/nginx/forget/realtime/lever/flash)
  for (const mode of ctx.activeModes) {
    if (mode.postScore) {
      mode.postScore(env, ctx, c);
      if (c.abort) return reject(c.abort);
    }
  }
  if (!c.specialHandled && costNum === 0 && c.score > 0 && !c.delayedByForget) {
    c.score += 18;
  }

  if (c.score <= 0) return reject('core:non-positive-score');

  c.reason = resolveCardReason(b, ctx, evalCtx, off, surv, {
    giftAllyBlock: c.giftAllyBlock,
    savesForgetBlock: c.savesForgetBlock,
    bpFeed: c.bpFeed,
  });
  return c;
}
