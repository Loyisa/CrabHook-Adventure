// Chapter 4 ("掌上未来") mode plugin:
// Handles Ch4 UI debuffs (`cage`, `gyro`, `fold`, `perm`), `dirty_*` soft junk,
// Boss mechanics (`leader` bp cancel, `reviewer` g_same/g_many/g_pay rules, `ceo` oa/slip/auditors, `gradle`, `conductor`),
// and Ch4 card synergies (`ad_*`, `bl_*`, `rv_*`, `nt_*`).

import { isSoftJunkCard, normCardId, peelsShell } from '../../cards/meta.js';

const CH4_ENEMY_IDS = new Set([
  'fragment', 'preload', 'wakeup', 'permit', 'splash', 'bundle', 'gradle',
  'cursorling', 'toolcall', 'burner', 'yolo', 'conductor', 'notch', 'taxman',
  'betacrab', 'wall', 'reviewer', 'webview', 'shaker', 'bargain', 'foldtext',
  'floater', 'redpacket', 'viper', 'pricer', 'realname', 'robotcs', 'overtime',
  'hrcrab', 'kpicrab', 'leader', 'legal', 'finance', 'ceo', 'scaffold', 'beacon',
  'cert', 'frontend',
]);

const CH4_DANGER_NON_DMG_INTENT = e => {
  if (!e) return 0;
  if (e.id === 'hrcrab' && e.key === 'fire') return 42;
  if (e.id === 'ceo' && e.key === 'swarm') return 34;
  if (e.id === 'leader' && e.key === 'memcpy') return 32;
  if (e.id === 'conductor' && (e.key === 'merge' || e.key === 'swarm')) return 30;
  if (e.id === 'reviewer' && (e.key === 'privacy' || e.key === 'meta' || e.key === 'recheck')) return 27;
  if (e.id === 'leader' && (e.key === 'refactor' || e.key === 'assert')) return 26;
  if (e.id === 'ceo' && (e.key === 'fold' || e.key === 'roadshow')) return 24;
  if (e.id === 'gradle' && e.key === 'cage') return 24;
  if (e.id === 'bundle' && e.key === 'ship') return 24;
  if (e.id === 'permit' && e.key === 'ask') return 24;
  if (e.id === 'yolo' && e.key === 'rm') return 24;
  if (e.id === 'gradle' && (e.key === 'fetch' || e.key === 'heap')) return 22;
  if (e.id === 'conductor' && e.key === 'undo') return 22;
  return 0;
};

export function decideCh4PreAction({ H, S, b, alive, ctx, candidates }) {
  const { CARDS } = S;
  const ch4 = ctx.ch4;
  if (!ch4 || !b.ch4) return null;

  // 1. Permission popup (`perm`): locks ALL skills in hand (`stuck === 'perm'`) and NEVER decays at turn start.
  //    Answer it when we have a needed/high-value locked skill (or no other playable cards),
  //    unless we can already kill `permFoe` this turn with attacks (death clears `perm` for free!).
  if (ch4.hasPermLock && typeof b.answer === 'function') {
    const permFoe = ch4.permFoe;
    const canKillPermFoeNow = Boolean(
      permFoe &&
        candidates.some(c => c.off?.killsAll || c.off?.killsPermFoe || (c.targetObj === permFoe && c.off?.killsAny))
    );
    const lockedSkills = b.hand.filter(c => {
      if (!c || c.neg) return false;
      const d = CARDS[c.id];
      if (!d || d.type !== 'skill') return false;
      const cst = b.cost(c);
      return cst === 'X' ? b.energy > 0 : (Number(cst) || 0) <= b.energy;
    });
    const hasDefensiveLockedSkill = lockedSkills.some(c => {
      const d = CARDS[c.id];
      const st = ctx.helpers.getCardStats(b, c, d);
      return (st.block || 0) > 0 || (st.weak || 0) > 0 || d.id === 'ad_freeze' || d.id === 'rv_inject' || normCardId(d.id) === 'bl_reader';
    });
    const hasFreezeTarget = alive.some(
      e =>
        e.move?.kind !== 'sleep' &&
        e.intent?.kind !== 'sleep' &&
        (ctx.helpers.getEnemyThreat(b, e) >= 10 || CH4_DANGER_NON_DMG_INTENT(e) > 0)
    );
    const hasInjectTarget = alive.some(e => !e.st?.inject && ctx.helpers.getEnemyThreat(b, e) >= 8);
    const hasValidReplayAtk = Boolean(b.lastAtk && CARDS?.[b.lastAtk.id] && CARDS[b.lastAtk.id].cost !== 'X');
    const hasHighValueLockedSkill = lockedSkills.some(c => {
      const d = CARDS[c.id];
      const nid = normCardId(d.id);
      const st = ctx.helpers.getCardStats(b, c, d);
      return Boolean(
        d.id === 'ad_logcat' ||
          d.id === 'ad_sideload' ||
          d.id === 'bl_skip' ||
          nid === 'rv_patch' ||
          nid === 'bl_reader' ||
          nid === 'nt_offline' ||
          (d.id === 'rv_replay' && hasValidReplayAtk) ||
          (d.id === 'ad_freeze' && hasFreezeTarget) ||
          (d.id === 'rv_inject' && hasInjectTarget) ||
          (d.id === 'bl_hosts' && ch4.softJunkCount > 0) ||
          (st.draw || 0) >= 2 ||
          ((st.en || st.e || 0) > (Number(b.cost(c)) || 0) && nid !== 'later')
      );
    });
    const denyIsCheap = Boolean(b.has?.('r4_adblock') || (b.player?.st?.dns || 0) > 0);
    const handRoomForDeny = b.hand.length <= (ctx.maxHandSize || 10) - 2;
    const needUnlock =
      !canKillPermFoeNow &&
      lockedSkills.length > 0 &&
      (!candidates.length ||
        (ctx.needBlock > 0 && hasDefensiveLockedSkill) ||
        (hasHighValueLockedSkill && (denyIsCheap || handRoomForDeny)));

    if (needUnlock) {
      // Estimate whether our playable attacks can actually finish `permFoe` this turn before ever granting it +3 pride!
      let canFinishPermFoeWithAttacks = false;
      if (permFoe?.alive && !ctx.helpers.willEnemyRevive(b, permFoe)) {
        const permEffHp = permFoe.hp + (permFoe.block || 0) + (permFoe.st?.shell || 0);
        const atkCands = candidates
          .filter(c => (c.def.type === 'attack' || c.stats?.dmg != null) && !c.hasJsonBug && c.costNum <= b.energy)
          .map(c => ({
            cost: c.costNum,
            dmg:
              c.def.target === 'all'
                ? ctx.helpers.estimateCardDamage(b, c.card, c.def, c.stats, permFoe, ctx.junkCount, c.rawCost, ctx.handJunkCount)
                : c.targetObj === permFoe
                  ? (c.off?.primaryDmg || 0)
                  : ctx.helpers.estimateCardDamage(b, c.card, c.def, c.stats, permFoe, ctx.junkCount, c.rawCost, ctx.handJunkCount),
          }))
          .filter(x => x.dmg > 0)
          .sort((a, x) => x.dmg / Math.max(0.5, x.cost) - a.dmg / Math.max(0.5, a.cost));
        let eLeft = b.energy;
        let dmgSum = 0;
        for (const a of atkCands) {
          if (a.cost <= eLeft) {
            dmgSum += a.dmg;
            eLeft -= a.cost;
          }
        }
        canFinishPermFoeWithAttacks = dmgSum >= permEffHp;
      }
      // `answer(false)` adds 2 `dirty_perm` (safe; intercepted by `r4_adblock` / `bl_dns`); `answer(true)` gives foe +3 pride!
      // Only allow (`true`) if `permFoe` is dead, guaranteed killable this turn, or hand is nearly full under `cage` and deny isn't mitigated.
      const allowYes = Boolean(
        !permFoe?.alive ||
          (!denyIsCheap && canFinishPermFoeWithAttacks) ||
          (!denyIsCheap && ch4.hasCage && b.hand.length >= 5 && ctx.playerHp > ctx.playerMaxHp * 0.7 && permFoe.move?.dmg == null)
      );
      return {
        type: 'answer',
        yes: allowYes,
        reason: allowYes ? 'ALLOW PERM' : 'DENY PERM',
      };
    }
  }

  // 2. Vertical screen cage (`cage`): caps hand at 6. Pay 1E to `buyOut('cage')` only when hand is
  //    actually capped while holding strong draw with spare energy and no immediate lethal/block emergency.
  if (
    ch4.hasCage &&
    typeof b.buyOut === 'function' &&
    b.energy >= 2 &&
    b.hand.length >= 6 &&
    ctx.needBlock === 0 &&
    !candidates.some(c => c.off?.killsAll || c.score >= 300 || normCardId(c.def.id) === 'bl_reader' || normCardId(c.def.id) === 'nt_desktop')
  ) {
    const hasBlockedDraw = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || !b.canPlay(c)) return false;
      const st = ctx.helpers.getCardStats(b, c, d);
      const cst = Number(b.cost(c)) || 0;
      return (st.draw || 0) >= 2 && cst <= b.energy - 1;
    });
    if (hasBlockedDraw) {
      return { type: 'buyOut', key: 'cage', reason: 'EXIT CAGE' };
    }
  }

  return null;
}

export const ch4Mode = {
  id: 'ch4',

  isActive(b, core, S) {
    const { CARDS } = S;
    const st = b.player?.st || {};
    if (
      b.ch4 ||
      st.cage || st.gyro || st.fold || st.perm ||
      st.rooted || st.easy || st.dns || st.mitm || st.desk ||
      st.g_same || st.g_many || st.g_pay
    ) {
      return true;
    }
    if (core.alive.some(e => CH4_ENEMY_IDS.has(e.id))) return true;
    return b.hand.some(c => {
      const d = CARDS?.[c.id];
      return d && (d.ch === 4 || d.soft);
    });
  },

  analyze({ S, b, alive }) {
    const { CARDS } = S;
    const st = b.player?.st || {};
    const hasCage = (st.cage || 0) > 0;
    const hasGyro = (st.gyro || 0) > 0;
    const hasFold = (st.fold || 0) > 0;
    const hasPermLock = Boolean(b.ch4 && (st.perm || 0) > 0);
    const permFoe = hasPermLock ? (b.enemies?.[(st.perm || 0) - 1] || null) : null;
    const hasAnyUiDebuff = Boolean(hasCage || hasGyro || hasFold || hasPermLock);

    const hasVerifyInHand = Boolean(b.ch4 && b.hand.some(c => c.id === 'dirty_verify'));
    const hasLockedAttackByVerify = Boolean(
      hasVerifyInHand &&
        b.hand.some(c => {
          const d = CARDS?.[c.id];
          return d && d.type === 'attack' && !c.neg;
        })
    );
    const softJunkCards = b.hand.filter(c => isSoftJunkCard(CARDS, c.id));
    const firstSoftJunk = softJunkCards[0] || null;
    const dirtyAdCount = b.hand.filter(c => c.id === 'dirty_ad').length;

    const seatKey = typeof b.who === 'function' ? b.who() : (b.meSeat ?? 0);
    const leaderFoe = alive.find(e => e.id === 'leader') || null;
    const leaderHitBp = Boolean(
      leaderFoe &&
        (typeof leaderFoe.hitBp === 'object' && leaderFoe.hitBp !== null
          ? leaderFoe.hitBp[seatKey]
          : leaderFoe.hitBp)
    );
    const bpActive = Boolean(leaderFoe && (leaderFoe.st?.bp || 0) > 0 && !leaderHitBp);
    const isNextCardBpCancelled = Boolean(bpActive && (b.playedThisTurn || 0) + 1 === leaderFoe.st.bp);

    const reviewerFoe = alive.find(e => e.id === 'reviewer') || null;
    const ruleSame = Boolean(st.g_same || reviewerFoe?.rules?.includes('same'));
    const ruleMany = Boolean(st.g_many || reviewerFoe?.rules?.includes('many'));
    const rulePay = Boolean(st.g_pay || reviewerFoe?.rules?.includes('pay'));
    const reviewerLast =
      reviewerFoe?.last && typeof reviewerFoe.last === 'object'
        ? (reviewerFoe.last[seatKey] || null)
        : (reviewerFoe?.last || null);
    const reviewerViolations =
      reviewerFoe?.no && typeof reviewerFoe.no === 'object'
        ? (reviewerFoe.no[seatKey] || 0)
        : (reviewerFoe?.no || 0);

    const ceoFoe = alive.find(e => e.id === 'ceo') || null;
    const ceoSlip = ceoFoe?.st?.slip || 0;
    const ceoAuditors = alive.filter(e => e.id === 'legal' || e.id === 'finance');
    const ceoAcquireIncoming = Boolean(ceoFoe && ceoFoe.key === 'acquire' && !ceoFoe.st?.inject);

    const hasTaxman = alive.some(e => e.id === 'taxman');
    const hasLeaderMemcpy = Boolean(leaderFoe && leaderFoe.key === 'memcpy' && !leaderFoe.st?.inject);
    const hasRobotcsQueue = alive.some(e => e.id === 'robotcs' && (e.st?.queue4 || 0) > 0);
    const hasBetaDodge = alive.some(e => e.id === 'betacrab' && (e.st?.dodge || 0) > 0);
    const unsplitFragment = Boolean(
      alive.some(e => e.id === 'fragment' && !e.copy && e.hp >= 6) &&
        alive.filter(e => e.id === 'fragment').length < 3
    );
    const kpiFoe = alive.find(e => e.id === 'kpicrab' && (e.st?.kpi || 0) > 0 && (e.st?.pride || 0) > 0) || null;
    const hasBlockedOrShelledFoe = alive.some(e => (e.block || 0) > 0 || (e.st?.shell || 0) > 0);
    const hasSoftJunkMaker = alive.some(e =>
      ['preload', 'permit', 'bundle', 'gradle', 'reviewer', 'floater', 'pricer', 'realname', 'ceo'].includes(e.id)
    );
    const hasPlayableBlSkip = b.hand.some(c => c.id === 'bl_skip' && !c.neg && b.canPlay(c));
    const hasPlayableBlHostsVerify = Boolean(
      firstSoftJunk?.id === 'dirty_verify' && b.hand.some(c => c.id === 'bl_hosts' && !c.neg && b.canPlay(c))
    );

    const checkReviewerViolation = (def, costNum, rawCost = null) => {
      if (!reviewerFoe || !def) return null;
      if (ruleSame && reviewerLast && reviewerLast === def.type && def.type !== 'junk') return 'same';
      if (ruleMany && (b.playedThisTurn || 0) >= 4) return 'many';
      // In `game-v17.js`, `pay` checks `typeof e.paid == 'number' && e.paid >= 2`; X-cost cards have `paid === 'X'`!
      if (rulePay && rawCost !== 'X' && typeof costNum === 'number' && costNum >= 2) return 'pay';
      return null;
    };

    return {
      hasCage,
      hasGyro,
      hasFold,
      hasPermLock,
      permFoe,
      hasAnyUiDebuff,
      hasVerifyInHand,
      hasLockedAttackByVerify,
      softJunkCount: softJunkCards.length,
      firstSoftJunk,
      dirtyAdCount,
      leaderFoe,
      bpActive,
      isNextCardBpCancelled,
      hasLeaderMemcpy,
      hasRobotcsQueue,
      hasBetaDodge,
      unsplitFragment,
      reviewerFoe,
      ruleSame,
      ruleMany,
      rulePay,
      reviewerLast,
      reviewerViolations,
      ceoFoe,
      ceoSlip,
      ceoAuditors,
      ceoAcquireIncoming,
      hasTaxman,
      kpiFoe,
      hasBlockedOrShelledFoe,
      hasSoftJunkMaker,
      hasPlayableBlSkip,
      hasPlayableBlHostsVerify,
      checkReviewerViolation,
    };
  },

  gate({ H, S, helpers, b, alive }, ctx, c) {
    const { CARDS } = S;
    const ch4 = ctx.ch4;
    const { def, normId, freeHandSlots, targetObj, costNum } = c;
    if (ch4.isNextCardBpCancelled) {
      // Cancelled plays execute nothing; allow junk/fillers to reach bpFeed scoring!
      if (def.id === 'dirty_perm' || def.id === 'dirty_ad') return null;
    }
    if (def.id === 'ad_root' && b.player?.st?.rooted) return 'ch4:rooted-dup';
    if (def.id === 'rv_replay') {
      if (b.lastAtk && CARDS?.[b.lastAtk.id]?.cost === 'X') return 'ch4:replay-xcost';
      if (!b.lastAtk && freeHandSlots < 1) return 'ch4:replay-no-atk';
    }
    if (def.id === 'ad_freeze') {
      const tAsleep = Boolean(targetObj && (targetObj.move?.kind === 'sleep' || targetObj.intent?.kind === 'sleep'));
      const tThreat = targetObj ? helpers.getEnemyThreat(b, targetObj) : 0;
      const tDanger = CH4_DANGER_NON_DMG_INTENT(targetObj);
      if (tAsleep || (tThreat <= 0 && tDanger <= 0)) return 'ch4:freeze-idle';
    }
    if (def.id === 'bl_airplane') {
      if (ctx.incomingDmg <= 0 && !ctx.coop?.mateNeedsBlock && !(b.player?.st?.zero > 0) && !ctx.ch1Hard?.hasThornsFoe) {
        return 'ch4:airplane-idle';
      }
    }
    if (def.id === 'rv_repack') {
      if (b.hand.length <= 1 && !ctx.hasDrawableCards) return 'ch4:repack-empty';
      if (b.energy === costNum && !ctx.hasZeroCostInDeck && !ctx.hasPlayableFreeDraw && !ch4.hasPlayableBlSkip) {
        return 'ch4:repack-last-energy';
      }
      const preciousOther = b.hand.some(oc => {
        if (oc === c.card || oc.neg) return false;
        const od = CARDS?.[oc.id];
        if (!od || od.type === 'junk') return false;
        if (oc.free || od.id === 'd_todo' || od.id === 'd_catch') return true;
        if (od.type === 'power' && b.canPlay(oc)) return true;
        return false;
      });
      if (preciousOther && (ctx.hasPlayableAttack || ctx.needBlock > 0)) return 'ch4:repack-protect-hand';
    }
    if (def.id === 'dirty_perm') {
      const handCap = ch4.hasCage ? 6 : 10;
      const handTight = b.hand.length >= handCap - 1;
      if (!handTight && (ctx.hasPlayableAttack || ctx.needBlock > 0 || b.energy <= 1)) return 'ch4:dirty-perm-hold';
    }
    if (def.id === 'dirty_ad') {
      if (H.cfg.godMode) return 'ch4:dirty-ad-god';
    }
    if (normId === 'bl_dns' && !b.ch4) return 'ch4:dns-non-ch4';
    return null;
  },

  scoreSpecial({ H, S, b }, ctx, c) {
    const { CARDS } = S;
    const ch4 = ctx.ch4;
    const { card, def, costNum } = c;

    // 1. Leader Breakpoint (`bp`): the very next card played is CANCELLED, DISCARDED, and ENERGY REFUNDED!
    //    Feed junk or lowest-value filler into the breakpoint so key powers/bombs are never lost.
    if (ch4.isNextCardBpCancelled) {
      if (def.type === 'junk') {
        c.score = def.id === 'dirty_verify' ? 1950 : def.id === 'dirty_ad' ? 1850 : 1800;
        c.bpFeed = true;
        return true;
      }
      const isKeyLoss = Boolean(
        def.type === 'power' ||
          def.rarity === 'legendary' ||
          def.rarity === 'epic' ||
          def.kw?.includes('exhaust') ||
          def.kw?.includes('move') ||
          c.off?.killsAll
      );
      const isBasic =
        def.id === 'println' || def.id === 'borrowck' || def.rarity === 'common' || card.temp;
      // Lower intrinsic value = HIGHER breakpoint bait score!
      const baitBase = isBasic ? 1400 : isKeyLoss ? 60 : 900;
      c.score = Math.max(5, baitBase - Math.round((c.off?.totalDmg || 0) * 6 + (c.blockGain || 0) * 5 + (c.effectiveDraw || 0) * 20));
      c.bpFeed = true;
      return true;
    }

    // 2. `dirty_verify` locks ALL attacks in hand until removed!
    if (def.id === 'dirty_verify') {
      if (ch4.hasLockedAttackByVerify && !ch4.hasPlayableBlSkip && !ch4.hasPlayableBlHostsVerify) {
        c.score = 960;
        return true;
      }
      c.score = ch4.hasLockedAttackByVerify ? 120 : (b.energy >= 2 && ctx.needBlock === 0 ? 25 : -10);
      return true;
    }

    // 3. `dirty_ad` deals 2 HP burn at end of turn if left in hand.
    if (def.id === 'dirty_ad') {
      if (ch4.hasPlayableBlSkip) {
        c.score = -10;
        return true;
      }
      const urgent = !H.cfg.godMode && ctx.playerHp <= ctx.hpReserve + 6;
      c.score = urgent ? 340 : (!ctx.hasPlayableAttack && ctx.needBlock === 0 ? 110 : 35);
      return true;
    }

    // 4. `dirty_perm` only clogs hand; clear only with spare energy when hand is crowded.
    if (def.id === 'dirty_perm') {
      const handCap = ch4.hasCage ? 6 : 10;
      c.score = b.hand.length >= handCap - 1 && costNum <= b.energy && ctx.needBlock === 0 ? 40 : -10;
      return true;
    }

    // 5. `bl_skip`: 0-cost exhaust junk -> +1/2E (also unlocks `dirty_verify` for free!)
    if (def.id === 'bl_skip') {
      const picked = c.pickUid != null ? b.hand.find(x => x.uid === c.pickUid) : null;
      const pId = picked?.id || '';
      if (pId === 'dirty_verify' && ch4.hasLockedAttackByVerify) c.score = 1120;
      else if (pId === 'dirty_ad' || pId === 'debt' || pId === 'leakmem') c.score = 780;
      else if (picked && CARDS[pId]?.type === 'junk') c.score = 680;
      else c.score = -10;
      return true;
    }

    return false;
  },

  score({ S, helpers, b, alive }, ctx, c) {
    const { CARDS } = S;
    const { getEnemyThreat } = helpers;
    const ch4 = ctx.ch4;
    const { def, normId, stats, targetObj, pickUid, freeHandSlots, off } = c;

    if (def.id === 'bl_hosts' && ch4.firstSoftJunk) {
      if (ch4.firstSoftJunk.id === 'dirty_verify' && ch4.hasLockedAttackByVerify) c.score += 820;
      else if (ch4.firstSoftJunk.id === 'dirty_ad') c.score += 240;
      else c.score += 140;
    }
    if (normId === 'bl_reader') {
      c.score += ch4.hasAnyUiDebuff ? 280 : 65;
    }
    if (normId === 'nt_desktop') {
      c.score += (ch4.hasCage || ch4.hasGyro) ? 240 : 90;
    }
    if (def.id === 'ad_unlock') {
      c.score += ctx.totalEnemyHp > 20 || ctx.hasMoreWaves ? 240 : 60;
    }
    if (def.id === 'ad_root') {
      c.score += ch4.hasBlockedOrShelledFoe ? 280 : 110;
    }
    if (def.id === 'rv_mitm') {
      c.score += ch4.hasBlockedOrShelledFoe || alive.some(e => e.id === 'leader' || e.id === 'gradle' || e.id === 'wall' || e.id === 'ceo') ? 210 : 70;
    }
    if (def.id === 'bl_dns' && ch4.hasSoftJunkMaker) {
      c.score += 160;
    }
    if (def.id === 'ad_uninstall' && targetObj?.def?.minion) {
      c.score += 360 + (targetObj.id === 'legal' || targetObj.id === 'finance' ? 220 : targetObj.id === 'beacon' ? 140 : 60);
    }
    if (def.id === 'rv_key' && targetObj && targetObj.hp <= (targetObj.maxHp || targetObj.hp) * 0.3 && !(targetObj.st?.shell > 0)) {
      c.score += targetObj.def?.boss ? 210 : 340;
    }
    if (normId === 'ad_flash' && targetObj && (targetObj.id === 'ceo' || (targetObj.st?.shell || 0) > 0 || (targetObj.block || 0) >= 12 || targetObj.st?.dodge)) {
      c.score += targetObj.id === 'ceo' ? 180 : 110;
    }
    if (def.id === 'rv_unpack' && (targetObj?.st?.shell || 0) > 0) {
      c.score += Math.min(targetObj.st.shell, stats.shell || 18) * 10 + (off.cracksIndieShell || off.cracksWrapperShell ? 240 : 60);
    }
    if (def.id === 'rv_hook' && targetObj) {
      const stolen = Math.min(stats.steal || 8, (targetObj.block || 0) + (targetObj.st?.shell || 0));
      if (stolen > 0) c.score += stolen * 10 + (off.breaksLeaderBlock || off.cracksIndieShell ? 260 : 40);
    }
    if (def.id === 'bl_mute' || def.id === 'bl_airplane') {
      const freshAtkFoes = alive.filter(e => getEnemyThreat(b, e) > 0 && !(e.st?.weak > 0)).length;
      if (freshAtkFoes > 0) c.score += freshAtkFoes * 42;
    }
    if (def.id === 'ad_freeze' && targetObj) {
      const th = getEnemyThreat(b, targetObj);
      const danger = CH4_DANGER_NON_DMG_INTENT(targetObj);
      c.score += 180 + Math.max(th, danger) * 10;
    }
    if (def.id === 'rv_inject' && targetObj) {
      const th = getEnemyThreat(b, targetObj);
      if (th > 0 && !targetObj.st?.inject) {
        const iv = b.intentView?.(targetObj);
        const rawTimes =
          iv && iv.dmg != null
            ? (iv.times || 1)
            : targetObj.move?.dmg != null
              ? (typeof targetObj.move.times === 'function' ? targetObj.move.times(b, targetObj) : (targetObj.move.times || 1))
              : 1;
        const effTimes = Math.max(1, rawTimes - (targetObj.st?.confuse || 0));
        const saved = Math.round((th / effTimes) * Math.min(effTimes, stats.conf || 2));
        c.score += 150 + saved * 10;
      } else {
        c.score -= 40;
      }
    }
    if (normId === 'rv_patch' && pickUid != null) {
      const picked = b.hand.find(x => x.uid === pickUid);
      const pCost = picked ? Number(b.cost(picked)) || 0 : 0;
      if (pCost >= 2) c.score += 260 + pCost * 70 + (ch4.rulePay ? 140 : 0);
      else if (pCost === 1 && c.costNum === 0) c.score += 180;
      else c.score -= 80;
    }
    if (def.id === 'rv_replay') {
      if (b.lastAtk && CARDS[b.lastAtk.id] && CARDS[b.lastAtk.id].cost !== 'X') {
        const ld = CARDS[b.lastAtk.id];
        const lCost = typeof ld.cost === 'number' ? ld.cost : 1;
        c.score += freeHandSlots >= 1 ? 210 + lCost * 65 : 20;
      } else {
        c.score += freeHandSlots >= 1 ? 15 : -50;
      }
    }
    if (def.id === 'rv_repack') {
      const otherCards = b.hand.filter(x => x !== c.card);
      const junkOthers = otherCards.filter(x => CARDS[x.id]?.type === 'junk').length;
      const playableGoodOthers = otherCards.filter(x => !x.neg && CARDS[x.id]?.type !== 'junk' && b.canPlay(x)).length;
      if (playableGoodOthers === 0 && (junkOthers >= 1 || otherCards.length >= 2)) {
        c.score += 160 + junkOthers * 85;
      } else if (playableGoodOthers >= 2) {
        c.score -= 140;
      } else if (junkOthers >= 2 && playableGoodOthers === 1) {
        c.score += 80;
      } else {
        c.score -= 40;
      }
    }
    if (def.id === 'ad_sideload') {
      c.score += freeHandSlots >= (stats.cards || 2) ? 340 : 120;
    }
    if (normId === 'nt_offline') {
      c.score += ctx.needBlock > 0 ? 90 : 55;
    }
    if (def.id === 'nt_term' && (b.playedThisTurn || 0) >= 2) {
      c.score += (b.playedThisTurn || 0) * 28;
    }

    // Ch4 enemy tactical modifiers
    if (ch4.hasPermLock && off.killsPermFoe && !off.killsAll) {
      c.score += 340;
    }
    if (off.breaksLeaderBlock && !off.killsAll) {
      c.score += 320;
    }
    if (off.triggersCeoOaKill && !off.killsAll) {
      c.score += 480;
    }
    if (ch4.kpiFoe && targetObj === ch4.kpiFoe && !off.killsAll) {
      const hpDmg = Math.max(0, off.primaryDmg - (targetObj.block || 0));
      if (hpDmg >= (ch4.kpiFoe.st?.kpi || 999)) c.score += 190;
    }
    if (ch4.hasLeaderMemcpy && c.blockGain >= 4 && ctx.needBlock === 0 && off.totalDmg === 0 && !off.killsAll) {
      c.score -= 90;
    }
    if (ch4.hasTaxman && c.blockGain >= 4 && ctx.needBlock === 0 && off.totalDmg === 0 && !off.killsAll) {
      c.score -= 65;
    }
    if (targetObj?.id === 'conductor' && targetObj.key === 'undo' && off.totalDmg > 0 && !off.killsAny && alive.length > 1) {
      c.score -= 40;
    }
    if (targetObj?.id === 'ceo' && (targetObj.st?.oa || 0) > 0 && normId !== 'ad_flash' && def.type === 'attack' && !off.killsAll) {
      // Single hits >=14 on CEO store delayed `slip` damage (good if auditors can be killed, slightly lower immediate priority than raw `ad_flash`)
      if (off.primaryDmg === 0 && (stats.dmg || 0) > 0 && ch4.ceoAuditors.length === 0) {
        c.score += 65;
      }
    }
    // `r4_battery`: leaving >=1E at end of turn grants +1 nextEnergy -> don't waste last 1E on low-value excess filler!
    if (
      b.has?.('r4_battery') &&
      b.energy === c.costNum &&
      c.costNum === 1 &&
      ctx.needBlock === 0 &&
      !off.killsAll &&
      off.totalDmg === 0 &&
      c.effectiveDraw === 0 &&
      def.type !== 'power' &&
      c.score > 0 &&
      c.score < 35
    ) {
      c.score -= 30;
    }
  },

  postScore({ H, b }, ctx, c) {
    if (c.bpFeed || c.off?.killsAll) return;
    const ch4 = ctx.ch4;
    if (!ch4.reviewerFoe) return;
    const viol = ch4.checkReviewerViolation(c.def, c.costNum, c.rawCost);
    if (!viol) return;
    if (ch4.reviewerViolations === 0) {
      // Keeping 0 violations grants `reviewer` clearPride + vuln 2 at turn end!
      const lifeSavingBlock = ctx.needBlock > 0 && c.blockGain > 0 && !H.cfg.godMode && ctx.playerHp <= ctx.needBlock + 8;
      if (!lifeSavingBlock) {
        if (viol === 'many' && c.score < 320) {
          c.abort = 'ch4:reviewer-many';
          return;
        }
        c.score -= viol === 'pay' ? 260 : 240;
      }
    } else if (ch4.reviewerViolations < 3) {
      c.score -= 65;
    }
  },

  orderRules: [
    // Play `rv_patch` BEFORE the card it makes 0-cost (does not require affording `c`'s pre-patch cost!)
    {
      id: 'ch4:rv-patch-before-target',
      priority: 92,
      inheritScore: true,
      requireAffordBoth: false,
      before: a => normCardId(a.def.id) === 'rv_patch' && a.pickUid != null,
      after: () => true,
      when: (_ctx, a, c) => c.card.uid === a.pickUid,
    },
    // When `#perm4` locks skills and we can kill `permFoe` directly, kill it FIRST to close the popup for free!
    {
      id: 'ch4:kill-perm-foe-first',
      priority: 91,
      inheritScore: true,
      requireAffordBoth: false,
      before: (a, ctx) => Boolean(ctx.ch4?.hasPermLock && a.off?.killsPermFoe && !a.off?.killsAll),
      after: (c, ctx) =>
        Boolean(
          ctx.ch4?.hasPermLock &&
            !c.off?.killsPermFoe &&
            !c.off?.killsAll &&
            !c.off?.clearsCurrentWave &&
            c.def.id !== 'd_todo'
        ),
    },
    // Play other valuable playable cards BEFORE `rv_repack` so `rv_repack` doesn't discard them!
    {
      id: 'ch4:good-cards-before-rv-repack',
      priority: 88,
      before: a => a.def.id !== 'rv_repack' && a.def.type !== 'junk' && a.score > 25 && !a.hasHaltBug,
      after: c => c.def.id === 'rv_repack',
      requireAffordBoth: false,
    },
    // Under `reviewer` `g_same` (0 violations), interleave a non-violating card BEFORE a card matching `reviewerLast`!
    {
      id: 'ch4:reviewer-break-same',
      priority: 87,
      before: (a, ctx) =>
        Boolean(
          ctx.ch4?.reviewerFoe &&
            ctx.ch4.ruleSame &&
            ctx.ch4.reviewerLast &&
            ctx.ch4.reviewerViolations === 0 &&
            a.def.type !== 'junk' &&
            a.def.type !== ctx.ch4.reviewerLast &&
            !ctx.ch4.checkReviewerViolation(a.def, a.costNum, a.rawCost) &&
            a.score > 10
        ),
      after: (c, ctx) =>
        Boolean(
          ctx.ch4?.reviewerFoe &&
            ctx.ch4.ruleSame &&
            ctx.ch4.reviewerLast &&
            ctx.ch4.reviewerViolations === 0 &&
            c.def.type === ctx.ch4.reviewerLast &&
            !c.off?.killsAll
        ),
    },
    // Play `ad_root` BEFORE attacks against blocked/shelled foes
    {
      id: 'ch4:ad-root-before-attacks',
      priority: 86,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'ad_root' && ctx.ch4?.hasBlockedOrShelledFoe,
      after: c => c.def.type === 'attack' && normCardId(c.def.id) !== 'ad_flash' && !c.off?.killsAll,
    },
    // Play `rv_unpack` / `rv_hook` BEFORE follow-up attacks on shelled/blocked targets
    {
      id: 'ch4:peel-before-attacks',
      priority: 82,
      inheritScore: true,
      before: a =>
        peelsShell(a.def.id) &&
        ((a.targetObj?.st?.shell || 0) > 0 || (a.def.id === 'rv_hook' && (a.targetObj?.block || 0) > 0)),
      after: c => c.def.type === 'attack' && !peelsShell(c.def.id) && !c.off?.killsAll,
      when: (_ctx, a, c) => Boolean(a.targetObj && c.targetObj === a.targetObj),
    },
    // Play strong non-temp non-X attack BEFORE `rv_replay` when `lastAtk` is null or basic starter (`println`)
    {
      id: 'ch4:atk-before-rv-replay',
      priority: 80,
      inheritScore: true,
      before: (a, ctx) =>
        Boolean(
          a.def.type === 'attack' &&
            !a.card.temp &&
            a.def.cost !== 'X' &&
            a.def.id !== 'println' &&
            a.off?.totalDmg >= 10 &&
            (!ctx.b.lastAtk || ctx.b.lastAtk.id === 'println')
        ),
      after: c => c.def.id === 'rv_replay',
    },
    // Prevent unsplit `fragment` from splitting by playing big single-hit `preventsCloneSplit` first
    {
      id: 'ch4:big-single-before-fragment-split',
      priority: 79,
      before: (a, ctx) => Boolean(ctx.ch4?.unsplitFragment && a.off?.preventsCloneSplit && a.targetObj?.id === 'fragment'),
      after: (c, ctx) => Boolean(ctx.ch4?.unsplitFragment && c.def.type === 'attack' && !c.off?.preventsCloneSplit && c.targetObj?.id === 'fragment'),
      requireAffordBoth: false,
    },
    // Peel `robotcs` `queue4` with cheap attacks before heavy single-hit nukes
    {
      id: 'ch4:peel-robotcs-queue4',
      priority: 77,
      before: a =>
        Boolean(a.targetObj?.id === 'robotcs' && (a.targetObj.st?.queue4 || 0) > 0 && a.def.type === 'attack' && a.costNum <= 1 && (a.stats.dmg || 0) <= 10),
      after: c =>
        Boolean(c.targetObj?.id === 'robotcs' && (c.targetObj.st?.queue4 || 0) > 0 && c.def.type === 'attack' && normCardId(c.def.id) !== 'ad_flash' && (c.stats.dmg || 0) >= 14 && !c.off?.killsAll),
    },
    // Peel `betacrab` one-time `dodge` with cheap/multi-hit attacks before heavy 2E+ single-hit nukes
    {
      id: 'ch4:peel-betacrab-dodge',
      priority: 77,
      before: a =>
        Boolean(a.targetObj?.id === 'betacrab' && (a.targetObj.st?.dodge || 0) > 0 && a.def.type === 'attack' && a.costNum <= 1 && ((a.stats.times || 1) >= 2 || (a.stats.dmg || 0) <= 10)),
      after: c =>
        Boolean(c.targetObj?.id === 'betacrab' && (c.targetObj.st?.dodge || 0) > 0 && c.def.type === 'attack' && c.off?.targetCanMiss && c.costNum >= 2 && (c.stats.times || 1) === 1 && !c.off?.killsAll),
    },
    // Play cheap/setup cards BEFORE `nt_term` (scales with `1 + playedThisTurn`; `requireAffordBoth` handles energy!)
    {
      id: 'ch4:play-before-nt-term',
      priority: 72,
      before: a => a.def.id !== 'nt_term' && a.costNum <= 1 && a.score > 20 && !a.hasHaltBug,
      after: c => c.def.id === 'nt_term' && !c.off?.killsAll,
    },
    // Play `bl_wall` BEFORE exhausting junks via `bl_hosts` when needing block and no `dirty_verify` lock
    {
      id: 'ch4:bl-wall-before-junk-exhaust',
      priority: 76,
      inheritScore: true,
      before: (a, ctx) => a.def.id === 'bl_wall' && ctx.needBlock > 0 && !ctx.ch4?.hasLockedAttackByVerify,
      after: c => c.def.id === 'bl_hosts' || c.def.id === 'bl_skip',
    },
  ],
};
