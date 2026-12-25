// Chapter 3 Hard Mode (`ops` / Hitman) plugin: `op_*` cards, FTT `urge`, `sniper`, `turret`, `faith`, `siren`, `lawyer`, `stim`.

function isOpsBossOrElite(e) {
  return Boolean(
    e &&
      (e.def?.boss ||
        e.def?.elite ||
        e.id === 'captain' ||
        e.id === 'faith' ||
        e.id === 'lawyer' ||
        e.id === 'purge' ||
        e.id === 'gun_purge')
  );
}

export const opsMode = {
  id: 'ops',

  isActive(b, core, S) {
    const { CARDS } = S;
    if (b.run?.ops || b.player?.st?.four || b.player?.st?.reap || b.flags?.hits > 0 || b.flags?.again) return true;
    if (core.alive.some(e => (e.st?.siren || 0) > 0 || e.def?.urge || e.def?.hang || e.def?.screen || e.id === 'faith' || e.id === 'lawyer' || e.id === 'sniper' || e.id === 'stim' || e.id === 'purge')) {
      return true;
    }
    return b.hand.some(c => {
      if (c.urge != null) return true;
      const d = CARDS?.[c.id];
      return Boolean(d?.ops || c.id?.startsWith('op_'));
    });
  },

  analyze({ H, S, helpers, b, alive }, core) {
    const { CARDS } = S;
    const { getCardStats, getEnemyThreat } = helpers;

    const isOps = Boolean(b.run?.ops);
    const hitsThisTurn = b.flags?.hits || 0;
    const fourReady = Boolean(b.player?.st?.four && hitsThisTurn + 1 === b.player.st.four);
    const hasSirenFoe = alive.some(e => (e.st?.siren || 0) > 0);
    const urgentSirenFoe = alive.find(e => e.st?.siren === 1) || null;
    const hasFaithFoe = alive.some(e => e.def?.urge || e.id === 'faith');
    const lawyerClauseFoe = alive.find(e => e.id === 'lawyer' && e.key === 'clause') || null;
    const sniperShootingFoe =
      alive.find(e => e.id === 'sniper' && (e.key === 'shot' || (getEnemyThreat(b, e) >= 18 && !e.st?.inject))) || null;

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
        if (!core.isUsefulAttackCard(c) || c.bugs?.includes('json')) continue;
        const d = CARDS[c.id];
        const cst = b.cost(c);
        const eCost = cst === 'X' ? Math.max(1, b.energy) : (Number(cst) || 0);
        const st = getCardStats(b, c, d);
        const rawDmg = helpers.estimateCardDamage(b, c, d, st, sniperShootingFoe, core.junkCount, cst, core.handJunkCount);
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

    const opPainMax = isOps ? (CARDS.op_pain?.n?.max || 0) : 0;
    const opPainCapped = Boolean(opPainMax > 0 && (b.player?.st?.pride || 0) >= opPainMax);
    const hasNonMinionAlive = alive.some(e => !e.def?.minion && !e.def?.hang && !e.copy);
    const opOrderResetAvailable = !b.flags?.again;
    const hasPlayableOpSelfDmg = b.hand.some(c => {
      if (c.urge != null || c.neg || !b.canPlay(c)) return false;
      const d = CARDS[c.id];
      return Boolean(d?.ops && ((d.n?.hp || 0) > 0 || (d.id === 'op_both' && (H.cfg.godMode || core.isLastStand))));
    });
    const hasBigOpsAttackInHand = b.hand.some(c => {
      if (c.urge != null || c.neg || !b.canPlay(c)) return false;
      const d = CARDS[c.id];
      if (!d || d.type !== 'attack') return false;
      if (d.id === 'op_order' || d.id === 'op_leech' || (d.id === 'op_both' && (H.cfg.godMode || core.isLastStand)) || d.id === 'op_heavy' || d.id === 'op_last' || d.id === 'op_vein' || d.id === 'op_breath') return true;
      if (d.id === 'op_exec' && alive.some(e => e.hp <= (e.maxHp || e.hp) / 2)) return true;
      if (d.id === 'op_back' && alive.some(e => e.move?.dmg == null)) return true;
      if (d.id === 'op_pop' && alive.some(e => (e.st?.vuln || 0) > 0)) return true;
      const st = getCardStats(b, c, d);
      return (st.dmg || 0) >= 14;
    });

    return {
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
      hasPlayableOpSelfDmg,
      hasBigOpsAttackInHand,
    };
  },

  gate({ H, helpers, b, alive }, ctx, c) {
    const ops = ctx.ops;
    const { card, def, freeHandSlots, hasFollowUpAttack } = c;
    if (def.id === 'op_nda' && (!ops.lawyerClauseFoe || H.cfg.godMode || ctx.needBlock <= 0 || ctx.ndaInHand > 3)) {
      return 'ops:nda-skip';
    }
    if (def.id === 'op_drink' && ctx.playerHp >= ctx.playerMaxHp) return 'ops:drink-full-hp';
    if (def.id === 'op_wire' && !ops.hasSirenFoe) return 'ops:wire-no-siren';
    if (def.id === 'op_ghost' && (H.cfg.godMode || b.player?.st?.catcher || ctx.incomingDmg < 8)) return 'ops:ghost-skip';
    if (def.id === 'op_four' && (b.player?.st?.four || 9) <= (card.up && def.up?.v != null ? def.up.v : (def.n?.v || 4))) {
      return 'ops:four-dup';
    }
    if (def.id === 'op_pain' && (H.cfg.godMode || ops.opPainCapped || !helpers.hasAnySelfDmgSource(b))) return 'ops:pain-skip';
    if (def.id === 'op_reap' && !ops.hasNonMinionAlive && (!ctx.hasMoreWaves || ctx.isPurgeBoss)) return 'ops:reap-no-target';
    if (def.id === 'op_adren' && def.kw?.includes('exhaust') && (H.cfg.infEnergy || !ctx.needsMoreEnergy)) return 'ops:adren-no-need';
    if (def.id === 'op_focus' && (b.player?.st?.focus || (!ctx.hasMoreWaves && !ctx.isPurgeBoss && ctx.totalEnemyHp <= 12) || !hasFollowUpAttack)) {
      return 'ops:focus-skip';
    }
    if (
      def.id === 'op_twin' &&
      (b.player?.st?.macro ||
        (!ctx.hasMoreWaves && !ctx.isPurgeBoss && ctx.totalEnemyHp <= 12) ||
        (!hasFollowUpAttack && !ctx.hasLiveAttackInHand && !(ctx.isPurgeBoss && !alive.length)))
    ) {
      return 'ops:twin-skip';
    }
    if (def.id === 'op_tempo') {
      const tempoHasDraw = Boolean(card.up && (def.up?.draw || 0) > 0);
      if (ops.hitsThisTurn <= 0 && !tempoHasDraw) return 'ops:tempo-no-hits';
      if (!tempoHasDraw && (H.cfg.infEnergy || !ctx.needsMoreEnergy || ctx.energyAtCap)) return 'ops:tempo-no-energy-need';
      if (tempoHasDraw && ops.hitsThisTurn <= 0 && !ctx.isLiveBattle && b.energy === 0 && !ctx.hasZeroCostInDeck) return 'ops:tempo-dead-draw';
    }
    if ((def.id === 'op_sleeve' || def.id === 'op_scout') && freeHandSlots < 1) return 'ops:hand-full';
    if (def.id === 'op_both' && !H.cfg.godMode && !ctx.isLastStand && ctx.playerHp < 6) return 'ops:both-low-hp';
    return null;
  },

  scoreSpecial(_env, ctx, c) {
    if (c.def.id === 'op_nda') {
      c.score = 195 + Math.min(ctx.needBlock, 10) * 6;
      return true;
    }
    return false;
  },

  score({ H, b }, ctx, c) {
    const ops = ctx.ops;
    const { def, stats, targetObj, freeHandSlots, off, surv } = c;
    const coopAllyCanAttack = Boolean(ctx.coop?.isCoopBattle && ctx.coop?.anyMateNotEnded);

    if (def.id === 'op_mark') {
      const targetNeedsVuln =
        targetObj &&
        !targetObj.def?.ultra &&
        ((targetObj.st?.vuln || 0) < 2 || b.hand.some(x => x.id === 'op_pop' && x.urge == null && !x.neg && b.canPlay(x)));
      if (targetNeedsVuln && (ctx.hasPlayableAttack || coopAllyCanAttack)) c.score += 310;
      else if (targetNeedsVuln && (ctx.hasPlayableFreeDraw || b.energy > 0)) c.score += 85;
      else c.score -= 40;
    }
    if (def.id === 'op_order' && off.killsAny && ops.opOrderResetAvailable) c.score += 340;
    if (def.id === 'op_last' && off.killsAny) c.score += 220;
    if (def.id === 'op_rush' && off.killsAny) c.score += 180;
    if (def.id === 'op_pain' && ops.hasPlayableOpSelfDmg) c.score += 520;
    if (def.id === 'op_reap' && ops.hasNonMinionAlive && (ctx.hasPlayableAttack || ctx.alive.length >= 2)) c.score += 280;
    if (def.id === 'op_four' && (ctx.totalEnemyHp >= 25 || ctx.isPurgeBoss || ctx.hasMoreWaves)) c.score += 260;
    if (def.id === 'op_focus') c.score += ops.hasBigOpsAttackInHand ? 340 : 210;
    if (def.id === 'op_twin') c.score += ops.hasBigOpsAttackInHand ? 310 : 190;
    if (def.id === 'op_ghost') {
      c.score += ctx.needBlock >= 8 ? 270 + ctx.needBlock * 5 + (ctx.isLiveBattle && ctx.minIncomingCd <= 1.8 ? 90 : 0) : 40;
    }
    if (def.id === 'op_sleeve') c.score += 190 + Math.min(freeHandSlots, stats.n || 2) * 28;
    if (def.id === 'op_tempo') c.score += ops.hitsThisTurn * 165 + (stats.draw || 0) * 65;
    if (def.id === 'op_wire') c.score += ops.urgentSirenFoe ? 280 : (ops.hasSirenFoe ? 110 : -10);
    if (def.id === 'op_quiet' && (targetObj?.st?.siren || 0) > 0) {
      c.score += targetObj.st.siren === 1 ? 190 : 75;
    }
    if (def.id === 'op_leech' && surv.opLeechHealNow > 0 && ctx.playerHp < ctx.playerMaxHp) {
      c.score += Math.min(surv.opLeechHealNow, ctx.playerMaxHp - ctx.playerHp) * 6;
    }
    if (def.id === 'op_both') {
      const selfCost = surv.effectiveSelfHpCost || Math.floor(ctx.playerHp / 2);
      const savesLife =
        surv.projectedHpAfterTurn > 0 &&
        surv.baselineProjectedHp <= 4 &&
        surv.projectedHpAfterTurn > surv.baselineProjectedHp;
      const netHpPositive =
        surv.projectedHpAfterTurn > 4 && surv.projectedHpAfterTurn >= surv.baselineProjectedHp;
      const targetEffHp = targetObj
        ? (targetObj.hp || 0) + (targetObj.block || 0) + (targetObj.st?.shell || 0)
        : 0;
      const healthyBossFinisher = Boolean(
        (off.killsAll || (off.breaksTurret && targetObj?.id === 'gun_purge')) &&
          isOpsBossOrElite(targetObj) &&
          surv.hpAfterCard >= Math.max(28, Math.floor(ctx.playerMaxHp * 0.45)) &&
          targetEffHp >= Math.max(50, Math.round(selfCost * 1.7))
      );
      if (!H.cfg.godMode && !ctx.isLastStand) {
        if (!savesLife && !netHpPositive && !healthyBossFinisher) {
          c.abort = 'ops:both-preserve-hp';
          return;
        }
        // Heavily discount half-HP sacrifice so any 0/low-self-HP lethal, flinch, or kill always wins over `op_both`
        c.score -= selfCost * 16;
      }
      if (off.totalDmg > 0) {
        if (H.cfg.godMode || ctx.isLastStand) {
          c.score += off.killsAll ? 600 : (off.killsThreat ? 260 : 80);
        } else if (savesLife) {
          c.score += 420;
        } else if (netHpPositive) {
          c.score += 180;
        }
      }
    }
    if (off.flinchesSniper) c.score += 340;
    else if (off.breaksSniperCombo) c.score += 260;
    if (off.breaksTurret) c.score += targetObj?.id === 'gun_purge' ? 360 : 180;
    else if (off.focusesTurret) c.score += targetObj?.id === 'gun_purge' ? 180 : 85;
    if (ops.hasFaithFoe && ctx.urgeInHand > 0 && (targetObj?.def?.urge || targetObj?.id === 'faith') && off.totalDmg > 0) {
      c.score += Math.min(130, off.totalDmg * 12);
    }
    if (ops.fourReady && def.type === 'attack' && !off.killsAll && ops.hasBigOpsAttackInHand) {
      if (c.condBaseHitDmg >= 14 || def.id === 'op_order' || def.id === 'op_leech') {
        c.score += 220;
      }
    }
  },

  postScore(_env, _ctx, c) {
    if (c.specialHandled) return;
    if (c.off.stimRageStacks > 0 && !c.off.killsAll && c.score > 0) {
      c.score = Math.max(1, c.score - (c.off.stimRageStacks >= 2 ? 75 : 18));
    }
  },

  orderRules: [
    // 1) Play `op_pain` BEFORE self-damage `ops` cards
    {
      id: 'ops:pain-before-selfdmg',
      priority: 90,
      inheritScore: true,
      before: a => a.def.id === 'op_pain',
      after: c => (c.selfCosts?.opsSelfHp || 0) > 0,
    },
    // 2) Play `op_reap` BEFORE killing a non-minion enemy
    {
      id: 'ops:reap-before-kill',
      priority: 86,
      inheritScore: true,
      before: a => a.def.id === 'op_reap',
      after: c => Boolean(c.off?.killsNonMinion),
    },
    // 3) Play `op_four` / `op_focus` / `op_twin` BEFORE attacks
    {
      id: 'ops:four-before-atk',
      priority: 84,
      inheritScore: true,
      before: a => a.def.id === 'op_four',
      after: c => c.def.type === 'attack',
    },
    {
      id: 'ops:focus-before-atk',
      priority: 86,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'op_focus' && !ctx.b.player?.st?.focus,
      after: c => c.def.type === 'attack',
    },
    {
      id: 'ops:twin-before-atk',
      priority: 84,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'op_twin' && !ctx.b.player?.st?.macro,
      after: c => c.def.type === 'attack',
    },
    // 4) When `op_four` 3x burst is ready (`fourReady`), preserve it for heavy attacks over weak 1-hit attacks
    {
      id: 'ops:four-big-before-weak',
      priority: 82,
      before: (a, ctx) =>
        Boolean(
          ctx.ops?.fourReady &&
            a.def.type === 'attack' &&
            (a.condBaseHitDmg >= 14 || a.def.id === 'op_order' || a.def.id === 'op_leech' || a.def.id === 'op_both' || (a.stats.times || 1) >= 2)
        ),
      after: (c, ctx) =>
        Boolean(ctx.ops?.fourReady && c.def.type === 'attack' && c.condBaseHitDmg <= 10 && (c.stats.times || 1) === 1),
      requireAffordBoth: false,
    },
    // 5) Play `op_sleeve` and cheap attacks BEFORE `op_chain` / `op_breath` / `op_tempo`
    {
      id: 'ops:cheap-atk-before-scaler',
      priority: 76,
      before: a =>
        a.def.id === 'op_sleeve' ||
        (a.def.type === 'attack' &&
          a.def.id !== 'op_chain' &&
          a.def.id !== 'op_breath' &&
          a.def.id !== 'op_pop' &&
          a.costNum <= 1),
      after: c => c.def.id === 'op_chain' || c.def.id === 'op_breath' || c.def.id === 'op_tempo',
    },
    // 6) `op_pop` clears `vuln`: apply `op_mark` first, and let heavy attacks use `1.5x vuln` before `op_pop` consumes it!
    {
      id: 'ops:mark-before-op-pop',
      priority: 82,
      inheritScore: true,
      before: a => a.def.id === 'op_mark',
      after: c => c.def.id === 'op_pop' && !(c.targetObj?.st?.vuln > 0),
      when: (_ctx, a, c) => a.targetObj === c.targetObj,
    },
    {
      id: 'ops:heavy-atk-before-op-pop',
      priority: 72,
      before: a => a.def.type === 'attack' && a.def.id !== 'op_pop' && (a.stats.dmg || 0) >= 12,
      after: c => c.def.id === 'op_pop' && (c.targetObj?.st?.vuln || 0) > 0,
      when: (_ctx, a, c) => a.def.target === 'all' || a.targetObj === c.targetObj,
    },
    // 7) Soften target into on-kill reward range for `op_rush` / `op_last` / `op_order`
    {
      id: 'ops:soften-before-on-kill',
      priority: 72,
      before: a => a.def.type === 'attack' && a.off.primaryDmg > 0 && !a.hasJsonBug,
      after: (c, ctx) =>
        Boolean(
          (c.def.id === 'op_rush' || c.def.id === 'op_last' || (c.def.id === 'op_order' && ctx.ops?.opOrderResetAvailable)) &&
            !c.off.killsAny &&
            c.targetObj &&
            c.off.primaryDmg > 0
        ),
      when: (ctx, a, c) => {
        if (a.def.id === c.def.id || a.targetObj !== c.targetObj) return false;
        const effHp = c.targetObj.hp + (c.targetObj.block || 0) + (c.targetObj.st?.shell || 0);
        return a.off.primaryDmg < effHp && effHp - a.off.primaryDmg <= c.off.primaryDmg && !ctx.helpers.willEnemyRevive(ctx.b, c.targetObj);
      },
    },
    // 8) Play real attacks before buying FTT urge cards (11 dmg to `faith` sobers urge for free!)
    {
      id: 'ops:atk-before-urge',
      priority: 50,
      before: a => a.card.urge == null && a.def.type === 'attack' && a.off.totalDmg > 0,
      after: c => c.card.urge != null,
      requireAffordBoth: false,
    },
  ],
};
