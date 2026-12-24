// Co-op multiplayer party (`b.seats`, Tank `t_*` & Priest `p_*`) plugin.

export const coopMode = {
  id: 'coop',

  isActive(b, _core, S) {
    const { CARDS } = S;
    if (b.far || Array.isArray(b.seats)) return true;
    if (b.player?.st?.cover || b.player?.st?.coverall || b.player?.st?.bond || b.player?.st?.zero || b.player?.st?.half) return true;
    return b.hand.some(c => {
      const id = c.id || '';
      const d = CARDS?.[id];
      return id.startsWith('t_') || id.startsWith('p_') || d?.school === 'tank' || d?.school === 'priest';
    });
  },

  analyze({ helpers, b, alive }, core) {
    const { getSeatIncomingDmg } = helpers;

    const isCoopBattle = Boolean(b.far || Array.isArray(b.seats));
    const meSeat = b.meSeat ?? 0;
    const seats = Array.isArray(b.seats) ? b.seats : [];
    const mates = seats.filter((s, i) => i !== meSeat && s && !s.out);
    const aliveMates = mates.filter(s => !s.down);
    const fallenMate = mates.some(s => s.down);
    const anyMateNotEnded = aliveMates.some(s => !s.ended);
    const allAliveSeats = seats.length
      ? seats.filter(s => s && !s.out && !s.down)
      : [{ hp: core.playerHp, maxHp: core.playerMaxHp, block: core.curBlock, st: b.player?.st || {} }];
    const weakestAllyMissingHp = Math.max(0, ...allAliveSeats.map(s => Math.max(0, (s.maxHp || 75) - (s.hp || 0))));
    const totalTeamMissingHp = allAliveSeats.reduce((sum, s) => sum + Math.max(0, (s.maxHp || 75) - (s.hp || 0)), 0);
    const seatIncoming = s => getSeatIncomingDmg(b, s, alive, core.incomingDmg);
    const mateNeedsBlock = aliveMates.some(m => seatIncoming(m) > (m.block || 0));
    const mateInLethalDanger = aliveMates.some(m => {
      const mInc = seatIncoming(m);
      return mInc > 0 && (m.hp || 0) + (m.block || 0) <= mInc;
    });
    const maxMateUnblockedDmg = aliveMates.reduce(
      (mx, m) => Math.max(mx, Math.max(0, seatIncoming(m) - (m.block || 0))),
      0
    );
    const mateHasDebuff = aliveMates.some(m => (m.st?.weak || 0) > 0 || (m.st?.vuln || 0) > 0);
    const teamUnblockedDmg = aliveMates.reduce((sum, m) => sum + Math.max(0, seatIncoming(m) - (m.block || 0)), 0);
    const hasTankCoverActive = Boolean(b.player?.st?.cover || b.player?.st?.coverall);
    const hasPlayableTankCover = b.hand.some(c => (c.id === 't_cover' || c.id === 't_anchor') && !c.neg && b.canPlay(c));
    const tankSoakNeed =
      isCoopBattle && teamUnblockedDmg > 0 && (hasTankCoverActive || hasPlayableTankCover)
        ? Math.max(0, core.incomingDmg + teamUnblockedDmg - core.curBlock)
        : 0;
    const activeMateHasCover = aliveMates.some(m => m.st?.cover || m.st?.coverall);
    const mateWantsSpareBlock = seats.some(
      (s, i) =>
        i !== meSeat &&
        s &&
        !s.out &&
        !s.down &&
        ((s.st?.zero || 0) > 0 || (s.st?.keepb || 0) > 0 || (s.st?.static_life || 0) > 0 || (b.seatClasses?.[i] === 'tank' && !s.ended))
    );
    const mateMaxZeroDmg = aliveMates.reduce((mx, m) => Math.max(mx, m.st?.zero || 0), 0);

    return {
      isCoopBattle,
      seatIncoming,
      aliveMates,
      fallenMate,
      anyMateNotEnded,
      weakestAllyMissingHp,
      totalTeamMissingHp,
      mateNeedsBlock,
      mateInLethalDanger,
      maxMateUnblockedDmg,
      mateHasDebuff,
      teamUnblockedDmg,
      hasTankCoverActive,
      tankSoakNeed,
      activeMateHasCover,
      mateWantsSpareBlock,
      mateMaxZeroDmg,
    };
  },

  gate({ b }, ctx, c) {
    const co = ctx.coop;
    const { def } = c;
    if ((def.id === 't_slam' || def.id === 't_switch' || def.id === 't_double') && ctx.curBlock <= 0) return 'coop:no-block';
    if (
      def.id === 't_freeze' &&
      (b.player?.st?.half || (ctx.incomingDmg < 12 && ctx.needBlock < 10 && !co.mateInLethalDanger && co.teamUnblockedDmg < 14))
    ) {
      return 'coop:freeze-skip';
    }
    if (def.id === 't_anchor' && b.player?.st?.coverall) return 'coop:anchor-dup';
    if (def.id === 'p_shared' && b.player?.st?.bond) return 'coop:shared-dup';
    if (def.id === 'p_patch' && co.weakestAllyMissingHp <= 0) return 'coop:patch-full';
    if (def.id === 'p_rolling' && co.totalTeamMissingHp <= 0) return 'coop:rolling-full';
    if (def.id === 'p_restore' && !co.fallenMate && co.totalTeamMissingHp < 8) return 'coop:restore-full';
    if (co.isCoopBattle && def.id === 'p_power' && !co.anyMateNotEnded) return 'coop:power-ended';
    if (co.isCoopBattle && (def.id === 'p_ward' || def.id === 'p_undo' || def.id === 'p_canary') && !co.aliveMates.length) {
      return 'coop:no-mates';
    }
    if (def.id === 'p_ward' && (co.isCoopBattle ? (!co.mateNeedsBlock && !co.activeMateHasCover && !co.mateWantsSpareBlock) : ctx.incomingDmg === 0)) {
      return 'coop:ward-unneeded';
    }
    if (def.id === 'p_undo' && !co.mateNeedsBlock && ctx.incomingDmg === 0 && !co.mateHasDebuff && !co.mateWantsSpareBlock) {
      return 'coop:undo-unneeded';
    }
    return null;
  },

  score({ helpers, b }, ctx, c) {
    if (c.specialHandled) return;
    const co = ctx.coop;
    const { def, stats, targetObj, freeHandSlots, hasFollowUpAttack, off } = c;
    const { willEnemyRevive } = helpers;
    const soloUltra = Boolean(ctx.ch2?.soloUltra);

    if (def.id === 't_freeze' && (ctx.needBlock >= 10 || (co.isCoopBattle && (ctx.incomingDmg >= 12 || co.mateInLethalDanger || co.teamUnblockedDmg >= 14)))) {
      c.score += 180 + Math.max(ctx.incomingDmg, co.maxMateUnblockedDmg) * 4 + (co.mateInLethalDanger ? 280 : 0);
    }
    if (def.id === 'p_restore') {
      c.score += co.fallenMate ? 920 : 120 + Math.min(co.totalTeamMissingHp, 36) * 5;
    }
    if (def.id === 'p_patch' && co.weakestAllyMissingHp > 0) {
      c.score += 110 + Math.min(stats.heal || 5, co.weakestAllyMissingHp) * 9;
    }
    if (def.id === 'p_rolling' && co.totalTeamMissingHp > 0) {
      c.score += 120 + Math.min((stats.th || 5) * Math.max(1, co.aliveMates.length + 1), co.totalTeamMissingHp) * 5;
    }
    if (def.id === 'p_power' && (!co.isCoopBattle || co.anyMateNotEnded)) c.score += 620;
    if (def.id === 'p_canary' && (!co.isCoopBattle || co.aliveMates.length > 0)) {
      c.score += !co.isCoopBattle || co.anyMateNotEnded ? 540 : 260;
    }
    if (def.id === 'p_pair' && freeHandSlots >= 1) c.score += 610;
    if (def.id === 'p_limit') c.score += (ctx.incomingDmg > 0 ? 220 : 90) + (stats.draw || 1) * 40;
    if (def.id === 'p_degrade') {
      if (ctx.incomingDmg > 0) c.score += 170 + (stats.down || 2) * 35;
      else if (ctx.totalEnemyHp > 20) c.score += 110 + (stats.down || 2) * 25;
      else c.score += 30;
    }
    if (def.id === 'p_review' && (!co.isCoopBattle || co.anyMateNotEnded)) c.score += 140;
    if (def.id === 'p_ward' && (co.mateNeedsBlock || ctx.incomingDmg > 0 || co.mateWantsSpareBlock)) {
      c.score +=
        (co.mateNeedsBlock || ctx.incomingDmg > 0 ? 150 : 95) +
        (stats.mb || 8) * 5 +
        (co.mateInLethalDanger ? 280 : 0) +
        (co.mateMaxZeroDmg > 0 && !soloUltra ? co.mateMaxZeroDmg * 10 : 0);
    }
    if (def.id === 'p_undo') {
      c.score +=
        (co.mateHasDebuff ? 260 : 130) +
        (stats.mb || 9) * 5 +
        (co.mateInLethalDanger ? 280 : 0) +
        (co.mateMaxZeroDmg > 0 && !soloUltra ? co.mateMaxZeroDmg * 10 : 0);
    }
    if (def.id === 't_zero') c.score += ctx.hasPlayableBlock ? 700 : 210;
    if (def.id === 't_cover' && co.isCoopBattle && ctx.incomingDmg > 0) {
      c.score +=
        140 +
        (!co.hasTankCoverActive && co.teamUnblockedDmg > 0 ? 120 + Math.min(co.teamUnblockedDmg, ctx.curBlock + (stats.block || 7) + 8) * 3 : 0) +
        (co.mateInLethalDanger ? 280 : 0);
    }
    if (def.id === 't_anchor' && co.isCoopBattle) {
      if (ctx.incomingDmg > 0) {
        c.score +=
          240 +
          (!co.hasTankCoverActive && co.teamUnblockedDmg > 0 ? 140 + Math.min(co.teamUnblockedDmg, 24) * 4 : 0) +
          (co.mateInLethalDanger ? 280 : 0);
      } else {
        c.score += ctx.totalEnemyHp > 25 ? 200 : 90;
      }
    }
    if (def.id === 't_keep' && (ctx.curBlock >= 8 || ctx.hasPlayableBlock)) c.score += 130;
    if (def.id === 't_share' && co.isCoopBattle && (ctx.incomingDmg > 0 || co.mateNeedsBlock)) {
      c.score += 160 + (stats.tb || 7) * 5 + (co.mateInLethalDanger ? 280 : 0);
    }
    if (def.id === 't_double' && ctx.curBlock >= 8) c.score += ctx.curBlock * 4;
    if (def.id === 'p_lts' || def.id === 'p_merge' || def.id === 'p_deploy' || def.id === 't_plate' || def.id === 't_spike') {
      c.score += ctx.totalEnemyHp > 25 ? 210 : 90;
    }
    if (def.id === 'p_shared' && co.isCoopBattle) c.score += ctx.hasPlayableBlock ? 660 : 180;
    if (def.id === 'p_light' && !off.triggersUnrisenZombieRevive) {
      if (targetObj?.def?.zombie && willEnemyRevive(b, targetObj)) {
        c.score += hasFollowUpAttack ? 360 : 140;
      } else if (!(targetObj?.st?.vuln >= 2)) {
        c.score += hasFollowUpAttack || ctx.dark?.hasPlayableHighbeam ? 240 : 45;
      }
    }
  },

  orderRules: [
    // Play `t_zero` / `p_shared` BEFORE personal block cards
    {
      id: 'coop:zero-before-block',
      priority: 84,
      inheritScore: true,
      before: a => a.def.id === 't_zero',
      after: c => c.def.id !== 't_zero' && c.blockGain > 0 && !c.giftAllyBlock,
    },
    {
      id: 'coop:shared-before-block',
      priority: 84,
      inheritScore: true,
      before: a => a.def.id === 'p_shared',
      after: c => c.def.id !== 'p_shared' && c.blockGain > 0 && !c.giftAllyBlock,
    },
    // Build block BEFORE `t_double` / `t_slam` / `t_switch` / `t_check` (when block < 10)
    {
      id: 'coop:block-before-slam-double-check',
      priority: 80,
      inheritScore: true,
      before: (a, ctx) =>
        a.def.id !== 't_slam' &&
        a.def.id !== 't_switch' &&
        a.def.id !== 't_check' &&
        ((a.stats.block || 0) > 0 || (a.stats.tb || 0) > 0 || (a.def.id === 't_double' && ctx.curBlock > 0)),
      after: (c, ctx) =>
        c.def.id === 't_slam' ||
        c.def.id === 't_switch' ||
        c.def.id === 't_double' ||
        (c.def.id === 't_check' && ctx.curBlock < 10),
      when: (_ctx, a, c) => !(a.def.id === 't_double' && c.def.id === 't_double'),
    },
    // Apply weak/vuln BEFORE `p_suite`
    {
      id: 'coop:debuff-before-p-suite',
      priority: 78,
      inheritScore: true,
      before: a => (a.stats.weak || 0) > 0 || (a.stats.vuln || 0) > 0,
      after: c => c.def.id === 'p_suite' && !(c.targetObj?.st?.weak || c.targetObj?.st?.vuln),
      when: (_ctx, a, c) => a.def.target === 'all' || a.targetObj === c.targetObj,
    },
  ],
};
