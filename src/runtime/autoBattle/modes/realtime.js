// Real-time `dash` / `live` battle plugin (energy regen pacing & 5-card leftmost eviction awareness).

export const realtimeMode = {
  id: 'realtime',

  isActive(b) {
    return Boolean(b.live || b.rule?.live || b.rule?.dash);
  },

  analyze({ H, S, helpers, b, alive }, core, ctx) {
    const { CARDS } = S;
    const { getCardStats, willEnemyRevive } = helpers;

    let realtimeWaitingBig = null;
    if (core.isLiveBattle && !H.cfg.infEnergy && core.needBlock === 0 && !core.energyNearCap && b.energy > 0) {
      let waitPower = false;
      let waitCanKill = false;
      let waitBestDmgPerE = 0;
      const opPainCapped = Boolean(ctx.ops?.opPainCapped);
      const hasPlayableOpSelfDmg = Boolean(ctx.ops?.hasPlayableOpSelfDmg);
      const hasNonMinionAlive = Boolean(ctx.ops?.hasNonMinionAlive);
      for (const oc of b.hand) {
        if (oc.urge != null || oc.neg || helpers.isCardLocked(b, oc)) continue;
        const od = CARDS[oc.id];
        if (!od || od.type === 'junk' || od.fake || od.trade || od.kw?.includes('unplayable')) continue;
        const ocst = b.cost(oc);
        if (ocst === 'X') continue;
        const wCost = Number(ocst) || 0;
        const gap = wCost - b.energy;
        if (gap <= 0 || wCost > core.realtimeEnergyCap) continue;
        if (gap > 2 || (gap === 2 && od.id !== 'op_order' && od.type !== 'power')) continue;
        if (od.type === 'power') {
          if (od.id === 'op_pain' && (H.cfg.godMode || opPainCapped || !hasPlayableOpSelfDmg)) continue;
          if (od.id === 'op_reap' && (!hasNonMinionAlive || core.isPurgeBoss)) continue;
          if (od.id === 'op_four' && (b.player?.st?.four || 9) <= (oc.up && od.up?.v != null ? od.up.v : (od.n?.v || 4))) continue;
          if (od.id === 'st_diamond' && b.player?.st?.diamond) continue;
          waitPower = true;
        } else if (od.type === 'attack') {
          const nid = helpers.normCardId(od.id);
          if (nid === 'dk_highbeam' && !core.hasVulnEnemy) continue;
          if (od.id === 'op_both' && !H.cfg.godMode && !core.isLastStand) continue;
          if (od.id === 'gc' && core.junkCount <= 0) continue;
          if (od.id === 'x_ship' && core.handJunkCount <= 0) continue;
          if (od.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) continue;
          if ((od.id === 't_slam' || od.id === 't_switch') && core.curBlock <= 0) continue;
          const ost = getCardStats(b, oc, od);
          let bestEst = 0;
          for (const e of alive) {
            if (e.def?.ultra) continue;
            const est = helpers.estimateCardDamage(b, oc, od, ost, e, core.junkCount, ocst, core.handJunkCount);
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

    // Also check whether we have >1.9s before the soonest imminent enemy strike and waiting 1 energy tick (~1.364s)
    // unlocks a much stronger block card or hit-dodge (`op_ghost` / `d_catch`) instead of panic-playing a weak 1E block!
    let realtimeWaitingBlock = false;
    if (core.isLiveBattle && !H.cfg.infEnergy && core.needBlock > 0 && core.minIncomingCd > 1.9 && !core.energyNearCap && b.energy > 0) {
      let bestPlayableBlock = 0;
      let hasPlayableDodge = false;
      for (const pc of b.hand) {
        if (pc.urge != null || pc.neg || !b.canPlay(pc)) continue;
        const pd = CARDS[pc.id];
        if (!pd || pd.type === 'junk') continue;
        if ((pd.id === 'op_ghost' || pd.id === 'd_catch') && !b.player?.st?.catcher) hasPlayableDodge = true;
        const pst = getCardStats(b, pc, pd);
        const pb = (pst.block || 0) + (pst.tb || 0);
        if (pb > bestPlayableBlock) bestPlayableBlock = pb;
      }
      if (!hasPlayableDodge && bestPlayableBlock < core.needBlock) {
        for (const oc of b.hand) {
          if (oc.urge != null || oc.neg || helpers.isCardLocked(b, oc)) continue;
          const od = CARDS[oc.id];
          if (!od || od.type === 'junk' || od.fake || od.trade || od.kw?.includes('unplayable')) continue;
          const ocst = b.cost(oc);
          if (ocst === 'X') continue;
          const wCost = Number(ocst) || 0;
          if (wCost !== b.energy + 1 || wCost > core.realtimeEnergyCap) continue;
          if ((od.id === 'op_ghost' || od.id === 'd_catch') && !b.player?.st?.catcher && core.needBlock >= 8) {
            realtimeWaitingBlock = true;
            break;
          }
          const ost = getCardStats(b, oc, od);
          const ob = (ost.block || 0) + (ost.tb || 0);
          if (ob >= bestPlayableBlock + 6 && ob > bestPlayableBlock * 1.4) {
            realtimeWaitingBlock = true;
            break;
          }
        }
      }
    }

    return {
      realtimeEvictCard: core.realtimeEvictCard,
      realtimeWaitingBig,
      realtimeWaitingBlock,
    };
  },

  postScore({ H, b }, ctx, c) {
    const rt = ctx.realtime;
    const { card, def, stats, costNum, off, surv } = c;
    if (!ctx.isLiveBattle) return;

    // 5-card leftmost eviction (`TV.feed()`): boost high-value leftmost card before feed discards/exhausts it
    if (!c.specialHandled && rt.realtimeEvictCard && c.score > 0 && !off.killsAll && card === rt.realtimeEvictCard) {
      if (
        def.type === 'power' ||
        def.rarity === 'legendary' ||
        def.rarity === 'epic' ||
        def.rarity === 'rare' ||
        card.temp ||
        def.kw?.includes('ethereal') ||
        off.totalDmg >= 12
      ) {
        c.score += 75;
      }
    }

    // Energy regen pacing: hold scarce energy 1 tick (~1.36s) when a higher-cost power or stronger/lethal nuke is waiting
    if (
      rt.realtimeWaitingBig &&
      costNum > 0 &&
      !H.cfg.infEnergy &&
      !off.killsAny &&
      !off.killsThreat &&
      !off.breaksTurret &&
      !off.flinchesSniper &&
      !off.interruptsLunge &&
      !off.interruptsMysql &&
      !off.cracksIndieShell &&
      !off.cracksWrapperShell &&
      def.type !== 'power' &&
      !def.trade &&
      !((def.id === 'op_twin' || def.id === 'macro') && !b.player?.st?.macro) &&
      !(stats.en || stats.e) &&
      !(stats.vuln || 0) &&
      !(surv.cardBlockNow > 0 && ctx.needBlock > 0) &&
      card !== rt.realtimeEvictCard &&
      c.score > 0
    ) {
      const curDmgPerE = off.totalDmg / Math.max(0.5, costNum);
      if (
        rt.realtimeWaitingBig.waitPower ||
        rt.realtimeWaitingBig.waitCanKill ||
        rt.realtimeWaitingBig.waitBestDmgPerE > curDmgPerE * 1.15
      ) {
        c.abort = 'realtime:wait-big';
        return;
      }
    }

    // Hold scarce energy 1 tick (~1.36s) when >1.9s remain before enemy strike and a bigger shield / dodge unlocks at +1E
    // (holds BOTH weak blocks AND non-lethal paid attacks so we don't spend our last energy before the shield unlocks!)
    if (
      rt.realtimeWaitingBlock &&
      costNum > 0 &&
      !H.cfg.infEnergy &&
      !off.killsAny &&
      !off.killsThreat &&
      !off.breaksTurret &&
      !off.flinchesSniper &&
      !off.interruptsLunge &&
      !off.interruptsMysql &&
      !off.cracksIndieShell &&
      !off.cracksWrapperShell &&
      def.id !== 'op_ghost' &&
      def.id !== 'd_catch' &&
      !(stats.en || stats.e) &&
      card !== rt.realtimeEvictCard &&
      surv.cardBlockNow < ctx.needBlock &&
      c.score > 0
    ) {
      c.abort = 'realtime:wait-big-block';
    }
  },

  orderRules: [
    // Play about-to-be-evicted leftmost card before non-urgent draws that would trigger eviction early
    {
      id: 'realtime:evict-card-before-draw',
      priority: 72,
      before: (a, ctx) => Boolean(ctx.realtime?.realtimeEvictCard && a.card === ctx.realtime.realtimeEvictCard),
      after: (c, ctx) =>
        Boolean(
          ctx.realtime?.realtimeEvictCard &&
            c.card !== ctx.realtime.realtimeEvictCard &&
            (c.stats.draw || 0) > 0 &&
            c.off.totalDmg === 0 &&
            !(c.blockGain > 0 && ctx.needBlock > 0)
        ),
      requireAffordBoth: false,
    },
  ],
};
