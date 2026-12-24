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
          if (od.id === 'gc' && core.junkCount <= 0) continue;
          if (od.id === 'x_ship' && core.handJunkCount <= 0) continue;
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

    return {
      realtimeEvictCard: core.realtimeEvictCard,
      realtimeWaitingBig,
    };
  },

  postScore({ H }, ctx, c) {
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
      }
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
