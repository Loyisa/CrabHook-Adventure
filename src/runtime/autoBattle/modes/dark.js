// Chapter 2 Dark Mode (`dk_*`), Original Dark Mode (`dark0` / `dk0_*`), and Open-Weights NG+ (`ds_*`) plugin.

import { normCardId, isVulnMakerId, cracksShellInstant, stripsBlock } from '../../cards/meta.js';

export const darkMode = {
  id: 'dark',

  isActive(b, core, S) {
    const { CARDS } = S;
    if (b.run?.dark || b.rule?.late?.length || b.rule?.rescue) return true;
    if (core.alive.some(e => e.def?.zombie || e.id === 'painter' || (e.st?.lunge || 0) > 0)) return true;
    return b.hand.some(c => {
      const d = CARDS?.[c.id];
      return d && (d.dark || d.ds || d.school === 'sense' || d.school === 'deepseek' || c.id?.startsWith('dk') || c.id?.startsWith('ds_') || d.n?.wear != null);
    });
  },

  analyze({ S, helpers, b, alive }, core) {
    const { CARDS } = S;
    const { getCardStats, getEnemyThreat, willEnemyRevive } = helpers;

    const hasUnrisenNonVulnZombie = alive.some(e => e.def?.zombie && willEnemyRevive(b, e));
    const lungeFoe = alive.find(e => (e.st?.lunge || 0) > 0) || null;
    const darkBiteCount = b.hand.filter(c => c.id === 'dk_bite').length;
    const darkSlopCount = b.hand.filter(c => c.id === 'dk_slop').length;
    const darkLight = b.run?.dark?.light ?? 100;
    const isDarkSlay = !!b.run?.dark?.slay;

    const hasAttackingZombie =
      !!(b.run?.dark && !isDarkSlay) && alive.some(e => e.def?.zombie && getEnemyThreat(b, e) > 0);
    const latecomerNextTurn = !!(
      b.rule?.late?.length &&
      b.turn >= 3 &&
      (b.turn + 1 - 4) % 2 === 0 &&
      alive.length + (b.rule.late[0]?.list?.length || 1) <= (b.rule.crowd || 4)
    );

    const maxDiscardDsAtkCost = (b.discard || []).reduce((mx, c) => {
      const d = CARDS[c.id];
      if (!d || !d.ds || d.type !== 'attack') return mx;
      const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
      return typeof baseC === 'number' ? Math.max(mx, baseC) : mx;
    }, 0);
    const hasPlayable2CostDsAttackBeforeDistill =
      maxDiscardDsAtkCost < 2 &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || !d.ds || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
        const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
        if (typeof baseC !== 'number' || baseC < 2) return false;
        const dist = b.hand.find(x => x.id === 'ds_distill' && !x.neg && b.canPlay(x));
        if (!dist) return false;
        return b.energy >= (Number(b.cost(c)) || 0) + (Number(b.cost(dist)) || 0);
      });

    const hasPlayableHighbeam = b.hand.some(c => normCardId(c.id) === 'dk_highbeam' && !c.neg && b.canPlay(c));
    const highbeamLightCost = (() => {
      if (!b.run?.dark || isDarkSlay) return 0;
      const hb = b.hand.find(c => normCardId(c.id) === 'dk_highbeam' && !c.neg && b.canPlay(c));
      return hb ? (getCardStats(b, hb, CARDS[hb.id]).light || 4) : 4;
    })();
    const hasCostlyCardInHand = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || d.id === 'ds_price' || d.type === 'junk' || c.neg || d.kw?.includes('unplayable')) return false;
      if (c.lock != null && b.enemies?.[c.lock]?.alive) return false;
      const cst = b.cost(c);
      return typeof cst === 'number' && cst > 0;
    });
    const hasPlayableDsPrice = b.hand.some(c => c.id === 'ds_price' && !c.neg && b.canPlay(c));
    const hasPlayableDsThink = b.hand.some(c => (c.id === 'ds_think' || c.id === 'dk_bios') && !c.neg && b.canPlay(c));

    // Simulate whether playable hand within current energy sums >= `lungeFoe.st.lunge` to interrupt 26-dmg `maul`!
    const canBreakLungeThisTurn = (() => {
      if (!lungeFoe) return false;
      const needed = lungeFoe.st.lunge;
      const alreadyVuln = (lungeFoe.st?.vuln || 0) > 0;
      const atkEntries = [];
      for (const c of b.hand) {
        if (!core.isUsefulAttackCard(c) || c.bugs?.includes('json')) continue;
        const d = CARDS[c.id];
        const cst = b.cost(c);
        const eCost = cst === 'X' ? Math.max(1, b.energy) : (Number(cst) || 0);
        const st = getCardStats(b, c, d);
        const dmg = helpers.estimateCardDamage(b, c, d, st, lungeFoe, core.junkCount, cst, core.handJunkCount);
        if (dmg <= 0) continue;
        atkEntries.push({ c, d, eCost, dmg, givesVuln: (st.vuln || 0) > 0 });
      }
      if (!atkEntries.length) return false;
      const evalBudget = (budget, vulnReady) => {
        const sorted = atkEntries
          .map(x => ({ ...x, effDmg: vulnReady && !alreadyVuln ? Math.floor(x.dmg * 1.5) : x.dmg }))
          .sort((a, c) => c.effDmg / Math.max(0.5, c.eCost) - a.effDmg / Math.max(0.5, a.eCost));
        let rem = budget;
        let sum = 0;
        for (const x of sorted) {
          if (x.eCost <= rem) {
            rem -= x.eCost;
            sum += x.effDmg;
            if (sum >= needed) return true;
          }
        }
        return false;
      };
      const hasFreePureVuln = b.hand.some(c => {
        const nid = normCardId(c.id);
        return (nid === 'dk_torch' || nid === 'dk_strobe') && !c.neg && b.canPlay(c) && (Number(b.cost(c)) || 0) === 0;
      });
      if (evalBudget(b.energy, alreadyVuln || hasFreePureVuln)) return true;
      if (!alreadyVuln) {
        for (const va of atkEntries) {
          if (!va.givesVuln || va.eCost > b.energy) continue;
          let rem = b.energy - va.eCost;
          let sum = va.dmg;
          if (sum >= needed) return true;
          const rest = atkEntries
            .filter(x => x.c !== va.c)
            .map(x => ({ ...x, effDmg: Math.floor(x.dmg * 1.5) }))
            .sort((a, c) => c.effDmg / Math.max(0.5, c.eCost) - a.effDmg / Math.max(0.5, a.eCost));
          for (const x of rest) {
            if (x.eCost <= rem) {
              rem -= x.eCost;
              sum += x.effDmg;
              if (sum >= needed) return true;
            }
          }
        }
      }
      return false;
    })();

    return {
      hasUnrisenNonVulnZombie,
      lungeFoe,
      canBreakLungeThisTurn,
      darkBiteCount,
      darkSlopCount,
      darkLight,
      isDarkSlay,
      hasAttackingZombie,
      latecomerNextTurn,
      hasPlayable2CostDsAttackBeforeDistill,
      hasPlayableHighbeam,
      highbeamLightCost,
      hasCostlyCardInHand,
      hasPlayableDsPrice,
      hasPlayableDsThink,
    };
  },

  gate({ b }, ctx, c) {
    const dk = ctx.dark;
    const { def, normId, stats, costNum, targetObj, freeHandSlots } = c;
    const coopAllyCanAttack = Boolean(ctx.coop?.isCoopBattle && ctx.coop?.anyMateNotEnded);
    const mateNeedsBlock = Boolean(ctx.coop?.mateNeedsBlock);

    if (def.id === 'dk_slop') return 'dark:dk-slop-halt';
    if (def.id === 'dk_bite') return 'dark:dk-bite-junk';
    if (
      normId === 'dk_reboot' &&
      (((b.far ? (b.drawCount || 0) + (b.discardCount || 0) : (b.draw_?.length || 0) + (b.discard?.length || 0)) <= 0 && b.hand.length <= 1) ||
        (dk.darkSlopCount >= 2 && b.hand.length <= dk.darkSlopCount + 1) ||
        b.hand.some(x => x.id === 'd_todo' || x.id === 'd_catch' || x.id === 'nullptr'))
    ) {
      return 'dark:reboot-skip';
    }
    if (def.id === 'dk_candle' && ctx.playerHp >= ctx.playerMaxHp) return 'dark:candle-full-hp';
    if (def.id === 'dk_medkit' && ctx.playerHp >= ctx.playerMaxHp && dk.darkBiteCount === 0) return 'dark:medkit-full-hp';
    if (def.id === 'dk_bun' && ctx.playerHp >= ctx.playerMaxHp && ctx.needBlock === 0) return 'dark:bun-full-hp';
    if (def.id === 'dk_nap' && ctx.playerHp >= ctx.playerMaxHp && !ctx.hasMoreWaves && ctx.totalEnemyHp <= 25) return 'dark:nap-skip';
    if (normId === 'dk_highbeam' && !ctx.hasVulnEnemy) return 'dark:highbeam-no-vuln';
    if (normId === 'dk_generator' && (!b.run?.dark || dk.isDarkSlay || dk.darkLight >= 85)) return 'dark:generator-high-light';
    if (normId === 'dk_strobe' && (ctx.allEnemiesVuln || (!ctx.hasPlayableAttack && !dk.hasPlayableHighbeam && !ctx.hasPlayableFreeDraw && !coopAllyCanAttack))) {
      return 'dark:strobe-skip';
    }
    if (def.id === 'ds_price' && !dk.hasCostlyCardInHand && !dk.hasPlayableDsThink && !ctx.hasPlayableFreeDraw) return 'dark:ds-price-skip';
    if (
      normId === 'dk_strobe' &&
      b.run?.dark &&
      !dk.isDarkSlay &&
      dk.darkLight <= (stats.light || 5) &&
      !dk.hasUnrisenNonVulnZombie &&
      !dk.hasPlayableHighbeam &&
      !ctx.hasMoreWaves &&
      ctx.totalEnemyHp <= 18
    ) {
      return 'dark:strobe-low-light';
    }
    if ((def.id === 'ds_open' || def.id === 'ds_distill' || def.id === 'dk_manual') && freeHandSlots < 1) return 'dark:hand-full';
    if (normId === 'dk_reboot' && costNum > 0 && b.energy <= costNum && !ctx.hasZeroCostInDeck) return 'dark:reboot-no-zero';
    if (def.id === 'dk_soda' && ctx.playerHp >= ctx.playerMaxHp && (freeHandSlots < 1 || (b.energy <= 0 && !dk.hasCostlyCardInHand && !ctx.hasPlayableFreeDraw))) {
      return 'dark:soda-skip';
    }
    if (
      normId === 'dk_torch' &&
      ((!ctx.hasPlayableAttack && !dk.hasPlayableHighbeam && !ctx.hasPlayableFreeDraw && ctx.needBlock === 0 && !coopAllyCanAttack && !mateNeedsBlock) ||
        (targetObj && (targetObj.st?.vuln || 0) >= 2 && ((ctx.needBlock === 0 && !mateNeedsBlock) || (targetObj.st?.weak || 0) >= 1)) ||
        (b.run?.dark && !dk.isDarkSlay && dk.darkLight <= (stats.light || 2) && !dk.hasUnrisenNonVulnZombie && !dk.hasPlayableHighbeam && ctx.needBlock === 0 && !mateNeedsBlock && !ctx.hasMoreWaves && ctx.totalEnemyHp <= 18))
    ) {
      return 'dark:torch-skip';
    }
    return null;
  },

  score({ helpers, b, alive }, ctx, c) {
    if (c.specialHandled) return;
    const dk = ctx.dark;
    const { def, normId, stats, costNum, targetObj, freeHandSlots, hasFollowUpAttack, off } = c;
    const { willEnemyRevive } = helpers;
    const coopAllyCanAttack = Boolean(ctx.coop?.isCoopBattle && ctx.coop?.anyMateNotEnded);
    const mateNeedsBlock = Boolean(ctx.coop?.mateNeedsBlock);

    if (def.id === 'ds_price') c.score += dk.hasCostlyCardInHand ? 780 : 10;
    if (def.id === 'ds_r1') {
      c.score += !b.player?.st?.focus
        ? (hasFollowUpAttack ? 740 : freeHandSlots >= 1 && b.energy > costNum ? 220 : 15)
        : 15;
    }
    if (def.id === 'ds_open') c.score += freeHandSlots >= (stats.n || 3) ? 610 : 240;
    if (def.id === 'ds_distill') c.score += freeHandSlots >= (stats.n || 2) ? 590 : 220;
    if (def.id === 'ds_roar') {
      c.score += dk.hasUnrisenNonVulnZombie || dk.hasPlayableHighbeam || hasFollowUpAttack || ctx.needBlock > 0 ? 680 : 120;
    }
    const starvesHighbeam = !!(
      (normId === 'dk_strobe' || normId === 'dk_torch') &&
      dk.hasPlayableHighbeam &&
      ctx.hasVulnEnemy &&
      b.run?.dark &&
      !dk.isDarkSlay &&
      dk.darkLight - (stats.light || 0) < dk.highbeamLightCost
    );
    if (normId === 'dk_strobe') {
      c.score += starvesHighbeam ? 10 : (dk.hasUnrisenNonVulnZombie || dk.hasPlayableHighbeam || ctx.hasPlayableAttack || coopAllyCanAttack ? 670 : 40);
    }
    if (normId === 'dk_torch') {
      c.score += starvesHighbeam ? 10 : (dk.hasUnrisenNonVulnZombie || dk.hasPlayableHighbeam || ctx.hasPlayableAttack || ctx.needBlock > 0 || coopAllyCanAttack || mateNeedsBlock ? 660 : 40);
    }
    if (def.id === 'dk_paper') c.score += hasFollowUpAttack ? 560 : 180;
    if (def.id === 'dk_bandage' && dk.darkBiteCount > 0) c.score += 260;
    if (def.id === 'dk_medkit' && dk.darkBiteCount > 0) c.score += 180 * dk.darkBiteCount;
    if (normId === 'dk_generator') c.score += dk.darkLight < 35 ? 380 : dk.darkLight < 70 ? 180 : 60;
    if (normId === 'dk_reboot') {
      const junkClog = dk.darkBiteCount + ctx.conflictCount;
      c.score += junkClog >= 2 && ctx.playableNonJunkCount <= 2 ? 260 : ctx.playableNonJunkCount <= 1 ? 140 : 35;
    }
    if ((normId === 'dk_smack' || def.id === 'ds_kick') && !off.triggersUnrisenZombieRevive) {
      if (targetObj?.def?.zombie && willEnemyRevive(b, targetObj)) {
        c.score += hasFollowUpAttack ? 360 : 140;
      } else if (!(targetObj?.st?.vuln >= 2)) {
        c.score += hasFollowUpAttack || dk.hasPlayableHighbeam ? 240 : 45;
      }
    }
    if (def.id === 'dk_frisk' && off.killsAny && ctx.playerHp < ctx.playerMaxHp) c.score += 180;
    if (def.id === 'ds_upper' && off.killsAny) c.score += 140;
    if (off.killsNonMinion && dk.isDarkSlay && !off.killsAll && (b.flags?.killDraw || 0) < 3 && alive.length >= 2 && freeHandSlots >= 1) {
      c.score += 45;
    }
    if (off.interruptsLunge) c.score += 380;
    else if (off.breaksLungeCombo) c.score += 300;
  },

  orderRules: [
    // Play non-lethal `vuln` maker BEFORE killing an un-risen zombie (prevents 50% revive!)
    {
      id: 'dark:vuln-before-zombie-revive',
      priority: 92,
      inheritScore: true,
      before: a => (a.stats.vuln || 0) > 0 || a.def.id === 'x_mock',
      after: c => Boolean(c.off.triggersUnrisenZombieRevive),
      when: (_ctx, a, c) => {
        const z = c.off.revivedZombieTarget || c.targetObj;
        if (!z) return false;
        if (a.def.target !== 'all' && a.targetObj !== z) return false;
        const zEffHp = z.hp + (z.block || 0) + (z.st?.shell || 0);
        return a.off.primaryDmg < zEffHp;
      },
    },
    // Light-safe `vuln` maker BEFORE `dk_highbeam` when not all enemies are vuln
    {
      id: 'dark:vuln-before-highbeam',
      priority: 86,
      inheritScore: true,
      before: (a, ctx) => {
        if (!isVulnMakerId(a.def.id)) return false;
        const dk = ctx.dark;
        if (ctx.b.run?.dark && !dk.isDarkSlay) {
          return dk.darkLight - (a.stats.light || 0) >= dk.highbeamLightCost;
        }
        return true;
      },
      after: (c, ctx) => c.normId === 'dk_highbeam' && !ctx.allEnemiesVuln,
    },
    // 0-cost draw (`ds_think`/`dk_bios`) BEFORE `ds_price`, and `ds_price` BEFORE costly cards
    {
      id: 'dark:free-draw-before-ds-price',
      priority: 88,
      inheritScore: true,
      before: a => a.costNum === 0 && a.effectiveDraw > 0 && a.def.id !== 'ds_price' && a.def.id !== 'ds_r1',
      after: c => c.def.id === 'ds_price',
      when: (_ctx, a) => a.freeHandSlots >= 2,
    },
    {
      id: 'dark:ds-price-before-costly',
      priority: 84,
      inheritScore: true,
      before: a => a.def.id === 'ds_price',
      after: c => c.costNum > 0 && c.def.id !== 'ds_price',
      requireAffordBoth: false,
    },
    // Play 2-cost `ds_*` attack BEFORE `ds_distill` when discard has no 2-cost `ds` attack yet
    {
      id: 'dark:2cost-ds-atk-before-distill',
      priority: 86,
      inheritScore: true,
      before: a => Boolean(a.def.ds && a.def.type === 'attack' && (a.card.up && a.def.up?.cost != null ? a.def.up.cost : a.def.cost) >= 2),
      after: (c, ctx) => c.def.id === 'ds_distill' && Boolean(ctx.dark?.hasPlayable2CostDsAttackBeforeDistill),
    },
    // Play another card before `ds_open`/`ds_distill`/`ds_think`/`dk_bios` when hand is nearly full
    {
      id: 'dark:play-before-hand-overflow-gen',
      priority: 70,
      before: a => a.def.id !== 'ds_open' && a.def.id !== 'ds_distill' && a.def.type !== 'junk',
      after: c => (c.def.id === 'ds_open' || c.def.id === 'ds_distill') && c.freeHandSlots < (c.stats.n || 2),
      when: ctx => ctx.playableNonJunkCount >= 2,
      requireAffordBoth: false,
    },
    {
      id: 'dark:play-before-full-ds-think',
      priority: 72,
      before: a => a.def.id !== 'ds_think' && a.def.id !== 'dk_bios' && a.def.type !== 'junk',
      after: (c, ctx) =>
        Boolean(
          (c.def.id === 'ds_think' || c.def.id === 'dk_bios') &&
            c.freeHandSlots <= 1 &&
            !ctx.dark?.hasPlayableDsPrice &&
            ctx.b.energy >= 2
        ),
      when: ctx => ctx.playableNonJunkCount >= 2,
      requireAffordBoth: false,
    },
    // Soften target before on-kill reward attacks (`dk_frisk`, `ds_upper`)
    {
      id: 'dark:soften-before-on-kill-reward',
      priority: 72,
      before: a => a.def.type === 'attack' && a.off.primaryDmg > 0 && !a.hasJsonBug,
      after: (c, ctx) =>
        Boolean(
          ((c.def.id === 'dk_frisk' && ctx.playerHp < ctx.playerMaxHp) || c.def.id === 'ds_upper') &&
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
    // Conserve finite `wear` durability behind permanent non-wear lethal / full-block / cleanup alternatives
    {
      id: 'dark:conserve-wear-kill',
      priority: 74,
      before: a => a.def.type === 'attack' && a.stats.wear == null && !a.off.targetCanMiss && (a.off.killsAll || a.off.clearsCurrentWave || a.off.killsThreat || a.off.killsAny),
      after: c => c.def.type === 'attack' && c.stats.wear != null && (c.off.killsAll || c.off.clearsCurrentWave || c.off.killsThreat || c.off.killsAny),
      when: (_ctx, a, c) => a.off.killsAll || a.targetObj === c.targetObj,
      requireAffordBoth: false,
      overrideKillAll: true,
    },
    {
      id: 'dark:conserve-wear-block',
      priority: 74,
      before: (a, ctx) => a.stats.wear == null && ctx.needBlock > 0 && a.blockGain >= ctx.needBlock,
      after: (c, ctx) => c.def.type === 'skill' && c.stats.wear != null && ctx.needBlock > 0 && c.blockGain > 0,
      requireAffordBoth: false,
    },
    {
      id: 'dark:conserve-wear-cleanup',
      priority: 52,
      before: a => a.def.type === 'attack' && a.stats.wear == null,
      after: (c, ctx) =>
        Boolean(
          c.def.type === 'attack' &&
            c.stats.wear != null &&
            ctx.totalEnemyHp <= 16 &&
            !(stripsBlock(c.def.id) && (c.targetObj?.block || 0) > 0) &&
            !c.off.clearsCurrentWave &&
            !ctx.dark?.latecomerNextTurn &&
            !c.off.killsThreat &&
            !c.off.interruptsLunge &&
            !c.off.breaksLungeCombo &&
            !c.off.cracksIndieShell &&
            !c.off.cracksWrapperShell &&
            ctx.needBlock === 0
        ),
      requireAffordBoth: false,
    },
    // Play other good cards before discarding hand with `dk_reboot`
    {
      id: 'dark:good-cards-before-reboot',
      priority: 62,
      before: a => a.normId !== 'dk_reboot' && a.def.type !== 'junk',
      after: (c, ctx) => c.normId === 'dk_reboot' && (ctx.dark?.darkBiteCount || 0) + ctx.conflictCount < 2,
      when: ctx => ctx.playableNonJunkCount >= 2,
      requireAffordBoth: false,
    },
  ],
};
