// Chapter 2 plugin: Copilot/DeepSeek Tab completion, Hand craft, Fork temp, Inject confuse, Ultraman shorting, and Ch2 enemies.

import { isJunkCard, enemyKind, normCardId } from '../../cards/meta.js';

const isFlatCraftDef = od => {
  const id = od?.pic || od?.id;
  return (
    id === 'hand_line' ||
    id === 'hand_review' ||
    id === 'hand_comment' ||
    id === 'hand_offline' ||
    id === 'hand_artisan'
  );
};

const isTempMakerDef = od => {
  const id = od?.pic || od?.id;
  return id === 'fork_fork' || id === 'fork_star' || id === 'fork_upstream' || id === 'clone';
};

const isTabbableCard = (CARDS, c) => {
  const d = c && CARDS[c.id];
  return Boolean(d && (d.type === 'attack' || d.type === 'skill') && d.cost !== 'X' && d.rarity !== 'special' && !d.tabless);
};

export function evalTabCardValue(H, S, helpers, b, alive, ctx, c) {
  const { CARDS } = S;
  if (!c || c.neg) return 0;
  const d = CARDS[c.id];
  if (!d || (d.type !== 'attack' && d.type !== 'skill')) return 0;
  if (d.cost === 'X' || d.rarity === 'special' || d.tabless) return 0;
  const nid = normCardId(d.id);
  const bid = d.pic || d.id;
  if (d.id === 'transmute' || d.id === 'x_reset' || d.id === 'dk_slop' || d.id === 'dk_bite' || nid === 'dk_reboot') return 0;
  if (!H.cfg.godMode && d.id === 'op_both') return 0;
  const ch2 = ctx.ch2 || {};
  const dk = ctx.dark || {};
  if (d.rarity === 'short' && d.id !== 's_plug' && !ch2.hasUltraFoe) return 0;
  if (d.id === 's_report' && !(ch2.ultraFoe?.st?.hype > 0)) return 0;
  if ((d.id === 'x_heal' || d.id === 'dk_candle') && ctx.playerHp >= ctx.playerMaxHp) return 0;
  if (nid === 'dk_highbeam' && !ctx.hasVulnEnemy) return 0;
  if (nid === 'dk_generator' && (!b.run?.dark || dk.isDarkSlay || (dk.darkLight ?? 100) >= 85)) return 0;
  if (d.id === 'gc' && ctx.junkCount <= 0) return 0;
  if (d.id === 'x_ship' && ctx.handJunkCount <= 0) return 0;
  if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return 0;
  if (bid === 'fork_upstream' && (ch2.discardUpstreamEligible || 0) <= 0) return 0;
  if (!H.cfg.godMode && (d.kw?.includes('unsafe') || d.id === 'nightly' || bid === 'unwrap' || bid === 'lv_margin' || (d.ops && (d.n?.hp || 0) > 0)) && ctx.playerHp <= 20) return 0;

  if (d.rarity === 'short') {
    if (d.id === 's_plug') return ch2.ultraFoe?.key === 'raise' ? 100 : (ctx.needBlock > 0 ? 22 : 10);
    if (d.id === 's_report') return 65 + (ch2.ultraFoe?.st?.hype || 0) * 10;
    return 90;
  }

  const st = helpers.getCardStats(b, c, d);
  const dmgVal =
    !ch2.soloUltra && st.dmg != null
      ? st.dmg * (st.times || 1) * (d.target === 'all' ? Math.max(1, alive.length) : 1) * 2.2
      : 0;
  const effBlk = (st.block || 0) + ((d.pic || d.id) === 'matching' && b.anyAttack?.() ? (st.b2 || 0) : 0);
  const blkVal = effBlk * (ctx.needBlock > 0 ? 2.8 : 1.1);
  const drawVal = (st.draw || 0) * 22;
  const enVal = (st.en || st.e || 0) * 30;
  const craftVal = (st.craft || 0) * (b.gen || b.player?.st?.artisan ? 18 : 8);
  const riirVal = (st.riir || 0) * (st.times || 1) * 5;
  const confuseVal = (st.confuse || 0) * (ctx.incomingDmg > 0 ? 28 : 12);
  const specialVal =
    (d.id === 'macro' || bid === 'fork_fork' || bid === 'clone' || bid === 'fork_upstream' || d.id === 'hand_masterpiece' || d.id === 'ds_r1' || d.id === 'ds_open' || d.id === 'ds_distill' ? 75 : 0) +
    (bid === 'inj_roleplay' && ctx.incomingDmg > 0 ? 65 : 0) +
    ((d.id === 'fork_alt' || d.id === 'dk_crowbar' || d.id === 'ds_charge') && alive.some(e => (e.st?.shell || 0) > 0 || (e.block || 0) >= 10) ? 70 : 0);
  const rarityVal =
    d.rarity === 'legendary' ? 25 :
    d.rarity === 'epic' ? 18 :
    d.rarity === 'rare' ? 10 :
    d.rarity === 'uncommon' ? 5 : 0;
  return dmgVal + blkVal + drawVal + enVal + craftVal + riirVal + confuseVal + specialVal + rarityVal;
}

export function checkCh2TabLethal(H, S, helpers, b, alive, ctx) {
  const { CARDS } = S;
  if (!b.ch2 || b.gen || !b.last || typeof b.canTab !== 'function' || !b.canTab() || typeof b.tab !== 'function') return null;
  if (
    !alive.length ||
    ctx.hasMoreWaves ||
    alive.some(e => e.def?.ultra || e.id === 'deepfake_x' || (e.id === 'uturn' && (e.st?.flip || 0) > 0) || helpers.willEnemyRevive(b, e))
  ) {
    return null;
  }
  const st = b.player?.st || {};
  const safeTab = Boolean(st.tabsure || st.yolo || (b.has?.('duck') && !b.flags?.tabbed));
  if (!safeTab) return null;
  const ld = CARDS[b.last.id];
  if (!ld || ld.type !== 'attack' || ld.cost === 'X' || ld.tabless || ld.pick || b.last.neg || b.last.bugs?.includes('json')) return null;
  const lBaseId = ld.pic || ld.id;
  if (lBaseId === 'ub' || ((ld.id === 'ds_chan' || ld.target === 'random') && alive.length > 1)) return null;
  if (!H.cfg.godMode && !ctx.isLastStand && ld.id === 'op_both') return null;
  if (ld.target !== 'all' && alive.length > 1) return null;
  const fullPower = Boolean(st.tabfull || st.tabsure || st.yolo);
  const rawStats = helpers.getCardStats(b, b.last, ld);
  const tabStats = fullPower
    ? rawStats
    : { ...rawStats, dmg: rawStats.dmg != null ? Math.max(1, Math.floor(rawStats.dmg * 0.7)) : rawStats.dmg };
  if (!H.cfg.godMode && !ctx.isLastStand) {
    const tabSelfHp =
      (ld.kw?.includes('unsafe') || lBaseId === 'lv_margin' ? (tabStats.hp || 0) : 0) +
      (ld.ops && (tabStats.hp || 0) > 0 ? tabStats.hp : 0) +
      (lBaseId === 'unwrap' ? (tabStats.self || 0) : 0) +
      (ctx.ch2?.hasRuleAtk ? 2 : 0) +
      (ctx.ch2?.hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
    const triggers = (b.player?.st?.macro ? 2 : 1);
    const thornsHits =
      lBaseId === 'gc'
        ? ctx.junkCount * triggers
        : ld.id === 'x_ship'
          ? ctx.handJunkCount * triggers
          : ld.id === 'fork_army' || ld.id === 'ds_moe'
            ? (tabStats.times || 1) * triggers
            : triggers;
    const thornsRecoil = alive.reduce((sum, e) => sum + (e.st?.thorns || 0) * thornsHits, 0);
    const cBlast = !b.rule?.dash || b.rule?.rush ? alive.filter(e => e.id === 'c').length * 10 : 0;
    const overflowRecoil = Math.max(0, thornsRecoil + cBlast - ctx.curBlock);
    if (tabSelfHp + overflowRecoil >= ctx.playerHp) return null;
  }
  const killsAll = alive.every(e => {
    if (helpers.canMissTarget(ld, e)) return false;
    const effHp = helpers.cracksShellInstant(ld.id)
      ? e.hp
      : helpers.stripsBlock(ld.id)
        ? e.hp + (e.st?.shell || 0)
        : e.hp + (e.block || 0) + (e.st?.shell || 0);
    const dmg = helpers.estimateCardDamage(b, b.last, ld, tabStats, e, ctx.junkCount, b.cost(b.last), ctx.handJunkCount);
    return dmg >= effHp;
  });
  return killsAll ? { type: 'tab', cardId: b.last.id, reason: 'TAB LETHAL' } : null;
}

export function decideCh2TabAction(H, S, helpers, b, alive, ctx, best, beforeEnd) {
  const { CARDS } = S;
  const ch2 = ctx.ch2;
  if (!ch2 || !b.ch2 || typeof b.canTab !== 'function' || !b.canTab()) return null;
  const genIgniteCloneIdx = ctx.cloneLoop?.genIgniteCloneIdx ?? -1;
  if (genIgniteCloneIdx < 0) {
    if (ch2.craft > 0 && ch2.hasPlayableCraftPayoff) return null;
    if (!b.player?.st?.artisan && (ch2.craft >= 4 || (ch2.craft >= 2 && ch2.hasHandDeck))) return null;
  }
  const hasTabsure = !!(b.player?.st?.tabsure && !b.player?.st?.yolo);
  const hasTabfull = !!(b.player?.st?.tabfull > 0);
  const safeTab = !!(b.player?.st?.tabsure || b.player?.st?.yolo || (b.has?.('duck') && !b.flags?.tabbed));

  let bestHandTabVal = 0;
  if (!beforeEnd) {
    for (const hc of b.hand) {
      if (!b.canPlay(hc)) continue;
      const v = evalTabCardValue(H, S, helpers, b, alive, ctx, hc);
      if (v > bestHandTabVal) bestHandTabVal = v;
    }
  }

  if (b.gen && typeof b.generate === 'function') {
    if (!b.recent?.length || b.hand.length >= 9) return null;
    if (!beforeEnd && ch2.hasPlayableTabBuff) return null;
    if (genIgniteCloneIdx >= 0 && b.recent[genIgniteCloneIdx]) {
      return {
        type: 'generate',
        pickIdx: genIgniteCloneIdx,
        cardId: b.recent[genIgniteCloneIdx]?.id || '',
        reason: 'GEN LOOP',
      };
    }
    let pickIdx = -1;
    let pickVal = 0;
    for (let i = 0; i < b.recent.length; i++) {
      const v = evalTabCardValue(H, S, helpers, b, alive, ctx, b.recent[i]);
      if (v > pickVal) { pickVal = v; pickIdx = i; }
    }
    if (pickIdx < 0) return null;
    const bestEvictsPick = Boolean(
      best &&
        isTabbableCard(CARDS, best.card) &&
        b.recent.length >= 3 &&
        pickIdx === b.recent.length - 1 &&
        !b.recent.some(rc => rc.id === best.card.id && !!rc.up === !!best.card.up)
    );
    if (!beforeEnd && !safeTab && !bestEvictsPick) return null;
    if (!beforeEnd && (pickVal < 36 || bestHandTabVal > pickVal + 12)) return null;
    if (beforeEnd && hasTabsure && pickVal < 30) return null;
    return {
      type: 'generate',
      pickIdx,
      cardId: b.recent[pickIdx]?.id || '',
      reason: `GEN #${pickIdx + 1}`,
    };
  }

  if (!b.last || typeof b.tab !== 'function') return null;
  if (!beforeEnd && ch2.hasPlayableTabBuff) return null;
  const ld = CARDS[b.last.id];
  const lastVal = evalTabCardValue(H, S, helpers, b, alive, ctx, b.last);
  if (!ld || lastVal <= 0) return null;
  if (ld.pick && b.hand.some(c => c.neg || isJunkCard(CARDS, c.id))) return null;
  const lStats = helpers.getCardStats(b, b.last, ld);
  if (!H.cfg.godMode) {
    if (ld.id === 'op_both') return null;
    const lBaseId = ld.pic || ld.id;
    const tabSelfHp =
      (ld.kw?.includes('unsafe') || lBaseId === 'lv_margin' ? (lStats.hp || 0) : 0) +
      (ld.ops && (lStats.hp || 0) > 0 ? lStats.hp : 0) +
      (lBaseId === 'unwrap' ? (lStats.self || 0) : 0) +
      (ch2.hasRuleAtk && ld.type === 'attack' ? 2 : 0) +
      (ch2.hasRuleSkill && ld.type === 'skill' ? 2 : 0) +
      (ch2.hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
    if (tabSelfHp > 0 && ctx.playerHp <= tabSelfHp + ctx.hpReserve) return null;
    if (ctx.ch1Hard?.hasThornsFoe && ld.type === 'attack' && ctx.playerHp + ctx.curBlock <= 12) return null;
    if (ctx.ch1Hard?.bsodNearCap && ctx.curBlock < 36) return null;
  }
  if (!beforeEnd) {
    const bestOverwritesLast = Boolean(
      best &&
        isTabbableCard(CARDS, best.card) &&
        evalTabCardValue(H, S, helpers, b, alive, ctx, best.card) < lastVal - 10 &&
        bestHandTabVal <= lastVal + 8
    );
    if (lastVal < 36 || (!safeTab && !hasTabfull && !bestOverwritesLast)) return null;
    if (bestHandTabVal > lastVal + 12) return null;
  } else if (hasTabsure && lastVal < 30) {
    const lifeSavingBlock = !H.cfg.godMode && ctx.needBlock > 0 && (lStats.block || 0) > 0 && ctx.playerHp <= ctx.needBlock + 6;
    if (!lifeSavingBlock) return null;
  }
  return {
    type: 'tab',
    cardId: b.last.id,
    reason: safeTab ? 'SAFE REPLAY' : hasTabfull ? 'FULL REPLAY' : 'TAB REPLAY',
  };
}

export const ch2Mode = {
  id: 'ch2',

  isActive(b, core, S) {
    const { CARDS } = S;
    if (b.ch2 || b.flags?.val || b.player?.st?.craft || b.player?.st?.rule_atk || b.player?.st?.rule_skill || b.player?.st?.rule_many || b.player?.st?.rule_save) return true;
    if (core.alive.some(e => {
      const k = enemyKind(e);
      return e.def?.ultra || k === 'clonecrab' || k === 'gradient' || k === 'loopagent' || k === 'indie' || k === 'wrapper' || k === 'cite' || k === 'deadlock' || k === 'agent' || k === 'viberust';
    })) return true;
    return b.hand.some(c => {
      const d = CARDS?.[c.id];
      return d && (d.school === 'hand' || d.school === 'fork' || d.school === 'inject' || d.school === 'tab' || d.rarity === 'short' || d.id === 'clone' || c.temp);
    });
  },

  analyze({ S, helpers, b, alive }, core) {
    const { CARDS } = S;
    const { enemyKind: eKind, getCardStats } = helpers;

    const hasRuleAtk = !!b.player?.st?.rule_atk;
    const hasRuleSkill = !!b.player?.st?.rule_skill;
    const hasRuleMany = !!b.player?.st?.rule_many;
    const hasRuleSave = !!b.player?.st?.rule_save;
    const ultraFoe = b.flags?.val ? (alive.find(e => e.def?.ultra) || null) : null;
    const hasUltraFoe = !!ultraFoe;
    const soloUltra = hasUltraFoe && alive.every(e => e.def?.ultra);
    const valPct = b.flags?.val?.start ? (b.flags.val.v / b.flags.val.start) * 100 : 100;
    const nearUltraCoup = !!(hasUltraFoe && !b.flags.val.coup && valPct > 15 && valPct <= 27);
    const hasSmallShort = nearUltraCoup && b.hand.some(c => (c.id === 's_exodus' || c.id === 's_gpu' || c.id === 's_open') && b.canPlay(c));
    const hasPlayableShort =
      hasUltraFoe &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || d.rarity !== 'short' || d.id === 's_audit' || d.id === 's_plug' || d.id === 's_lawsuit' || !b.canPlay(c)) return false;
        if (d.id === 's_report' && !(ultraFoe.st?.hype > 0)) return false;
        if (d.id === 's_prompt' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
        return true;
      });
    const hasPlayableSReport = hasUltraFoe && (ultraFoe.st?.hype || 0) >= 3 && b.hand.some(c => c.id === 's_report' && b.canPlay(c));
    const hasPlayableTabBuff = b.hand.some(c => {
      const bid = CARDS[c.id]?.pic || c.id;
      return (bid === 'tab_prompt' || bid === 'tab_accept' || bid === 'tab_agent') && b.canPlay(c);
    });
    const unsplitCloneCrab = alive.filter(e => eKind(e) === 'clonecrab').length < 3;
    const hasGradientFoe = alive.some(e => eKind(e) === 'gradient');
    const gradientKillableNow =
      hasGradientFoe &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || d.type !== 'attack' || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
        const st = getCardStats(b, c, d);
        return alive.some(
          e => eKind(e) === 'gradient' && helpers.estimateCardDamage(b, c, d, st, e, core.junkCount, b.cost(c), core.handJunkCount) >= e.hp + (e.block || 0)
        );
      });
    const hasPlayableTempMaker = b.hand.some(c => isTempMakerDef(CARDS[c.id]) && b.canPlay(c));
    const tempInHand = b.hand.filter(c => c.temp).length;
    const craft = b.player?.st?.craft || 0;
    const hasPlayableFlatCraftMaker = b.hand.some(c => isFlatCraftDef(CARDS[c.id] || {}) && b.canPlay(c));
    const hasPlayableCraftPayoff = b.hand.some(c => (c.id === 'hand_kata' || c.id === 'hand_refactor' || c.id === 'hand_masterpiece') && b.canPlay(c));
    const hasHandDeck = helpers.hasDeckCard(b, (_c, d) => d.school === 'hand');
    const isUpstreamEligible = c => {
      const d = CARDS[c.id];
      const bid = d?.pic || d?.id;
      if (!d || d.type === 'junk' || bid === 'fork_fork' || bid === 'fork_upstream') return false;
      const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
      return typeof baseC === 'number';
    };
    const discardUpstreamEligible = b.far
      ? (b.discardCount || 0) > 0 && (!Array.isArray(b.runDeck) || !b.runDeck.length || b.runDeck.some(isUpstreamEligible))
        ? b.discardCount
        : 0
      : (b.discard || []).filter(isUpstreamEligible).length;

    return {
      hasRuleAtk,
      hasRuleSkill,
      hasRuleMany,
      hasRuleSave,
      ultraFoe,
      hasUltraFoe,
      soloUltra,
      nearUltraCoup,
      hasSmallShort,
      hasPlayableShort,
      hasPlayableSReport,
      hasPlayableTabBuff,
      unsplitCloneCrab,
      hasGradientFoe,
      gradientKillableNow,
      hasPlayableTempMaker,
      tempInHand,
      craft,
      hasPlayableFlatCraftMaker,
      hasPlayableCraftPayoff,
      hasHandDeck,
      discardUpstreamEligible,
    };
  },

  gate({ helpers, b, alive }, ctx, c) {
    const ch2 = ctx.ch2;
    const { def, baseId, stats, costNum, freeHandSlots } = c;
    const { getEnemyThreat } = helpers;
    if (def.rarity === 'short' && def.id !== 's_plug' && !ch2.hasUltraFoe) return 'ch2:short-no-ultra';
    if (def.id === 's_report' && !(ch2.ultraFoe?.st?.hype > 0)) return 'ch2:s-report-no-hype';
    if (def.id === 's_prompt' && (ch2.ultraFoe?.st?.burnv || 0) >= 2 && (b.flags?.burnPct || 0) > (stats.pct || 6) && !b.player?.st?.audit) {
      return 'ch2:s-prompt-downgrade';
    }
    if (ch2.soloUltra && def.type === 'attack' && !(stats.block > 0) && !(stats.draw > 0) && !(stats.en > 0) && !(stats.e > 0)) {
      return 'ch2:atk-vs-solo-ultra';
    }
    if (baseId === 'fork_upstream' && (ch2.discardUpstreamEligible <= 0 || freeHandSlots <= 0)) return 'ch2:upstream-empty';
    if (baseId === 'inj_roleplay' && costNum > 0 && Math.max(0, ...alive.map(e => getEnemyThreat(b, e))) <= 0) return 'ch2:roleplay-no-atk';
    return null;
  },

  scoreSpecial({ helpers, b }, ctx, c) {
    const ch2 = ctx.ch2;
    const { def, targetObj } = c;
    const { getEnemyThreat } = helpers;
    if (def.id === 's_plug' && ch2.ultraFoe?.key === 'raise') { c.score = 1200; return true; }
    if (def.id === 'inj_system') {
      if (targetObj && !targetObj.st?.inject && !targetObj.def?.ultra) {
        const th = getEnemyThreat(b, targetObj);
        if (targetObj.id === 'agent') c.score = 1100;
        else if (th > 0 || targetObj.hp >= 25) c.score = 240 + th * 10;
        else c.score = -10;
      } else {
        c.score = -10;
      }
      return true;
    }
    return false;
  },

  score({ helpers, b, alive }, ctx, c) {
    const ch2 = ctx.ch2;
    const { def, baseId, stats, targetObj, hasFollowUpAttack, off, blockGain } = c;
    const { getEnemyThreat } = helpers;
    const coopAllyCanAttack = Boolean(ctx.coop?.isCoopBattle && ctx.coop?.anyMateNotEnded);
    const mateNeedsBlock = Boolean(ctx.coop?.mateNeedsBlock);
    const hasPlayableHighbeam = Boolean(ctx.dark?.hasPlayableHighbeam);

    if (def.id === 'inj_tokens') {
      c.score += hasFollowUpAttack || hasPlayableHighbeam || ctx.needBlock > 0 || mateNeedsBlock || coopAllyCanAttack ? 650 : 45;
    }

    // Ultraman shorting cards (`s_*`)
    if (def.id === 's_audit') {
      c.score += ch2.hasPlayableShort ? (ch2.hasSmallShort ? 80 : 750) : 25;
    } else if (def.id === 's_lawsuit') {
      c.score += 480;
    } else if (def.id === 's_report') {
      const hype = ch2.ultraFoe?.st?.hype || 0;
      const saveForPostCoup = ch2.hasSmallShort && hype >= 4 && !b.player?.st?.audit;
      c.score += saveForPostCoup ? 120 : 320 + hype * 55 + (b.player?.st?.audit ? 180 : 0);
    } else if (def.id === 's_open') {
      const wantPopCoup = ch2.hasSmallShort && (ch2.ultraFoe?.st?.hype || 0) < 4;
      c.score += 360 + (b.player?.st?.audit ? 140 : 0) + (wantPopCoup ? 120 : 0) - (ch2.hasPlayableSReport && !wantPopCoup ? 260 : 0);
    } else if (def.id === 's_gpu') {
      c.score += 370 + (b.player?.st?.audit ? 140 : 0) + (ch2.hasSmallShort ? 130 : 0);
    } else if (def.id === 's_exodus') {
      c.score += 340 + (b.player?.st?.audit ? 120 : 0) + (ch2.hasSmallShort ? 150 : 0);
    } else if (def.id === 's_prompt') {
      c.score += (ch2.hasSmallShort && !b.player?.st?.audit ? 140 : 280) + b.energy * 65 + (b.player?.st?.audit ? 190 : 0);
    }

    // Tab / Hand / Fork / Inject
    if (baseId === 'tab_copilot') c.score += 680;
    if (def.id === 'tab_agent') c.score += 660;
    if (def.id === 'tab_prompt') c.score += 220;
    if (def.id === 'hand_offline') c.score += 350;
    else if (baseId === 'hand_artisan' || def.id === 'hand_focus') c.score += 260;
    if (stats.craft) c.score += stats.craft * 35;
    if (def.id === 'hand_masterpiece' && ch2.craft >= 1 && !ch2.hasPlayableFlatCraftMaker) {
      c.score += ch2.craft * 45 + (ch2.craft < 3 && ch2.craft * 2 >= 3 ? 160 : 0);
    }
    if (baseId === 'fork_upstream') c.score += 320;
    if (def.id === 'fork_star') c.score += 110;
    if (def.id === 'fork_pr' && ch2.tempInHand > 0 && !ch2.hasPlayableTempMaker) c.score += ch2.tempInHand * 95;
    if (def.id === 'fork_mirror' && ch2.tempInHand > 0 && !ch2.hasPlayableTempMaker && (ctx.needBlock > 0 || ch2.tempInHand >= 2)) {
      c.score += ch2.tempInHand * 80;
    }
    if (baseId === 'inj_roleplay') {
      const th = getEnemyThreat(b, targetObj);
      if (th > 0) c.score += 280 + th * 8;
    }
    if (stats.confuse) {
      c.score += (ctx.incomingDmg > 0 ? 180 : 45) * stats.confuse + (ctx.incomingDmg > 0 && def.target === 'all' && alive.length >= 2 ? 90 : 0);
    }
    if (stats.err) {
      if (ctx.incomingDmg > 0) c.score += 65 * stats.err;
      else if (ctx.totalEnemyHp > 25 && !targetObj?.def?.ultra) c.score += 30 * stats.err;
      if (targetObj?.id === 'viberust' || targetObj?.def?.dazes) c.score += 160;
    }

    // Ch2 enemy payoffs
    if (off.unlocksDeadlockCard) c.score += 160;
    if (off.cracksIndieShell) c.score += 420;
    if (off.cracksWrapperShell) c.score += 180;
    if (off.resetsLoopAgent) c.score += 160;
    if (off.preventsCloneSplit) c.score += 180;
    if (off.killsLastCite && (ch2.hasRuleAtk || ch2.hasRuleSkill || ch2.hasRuleMany || ch2.hasRuleSave)) c.score += 140;
    if (enemyKind(targetObj) === 'loopagent' && (targetObj.st?.loopn || 1) >= 2 && off.totalDmg > 0) c.score += 40;
    if (ch2.hasGradientFoe && def.type === 'skill' && !off.killsAll && !c.isCloneLoopPlay) {
      if (blockGain === 0 && !stats.draw && !stats.en && !stats.e && !stats.confuse && !stats.riir && baseId !== 'clone' && baseId !== 'fork_fork') {
        c.score -= 25;
      }
    }
  },

  postScore({ H }, ctx, c) {
    if (c.specialHandled) return;
    const ch2 = ctx.ch2;
    const { def, stats, costNum, targetObj, off } = c;
    if (ch2.hasRuleSave && !H.cfg.godMode && costNum > 0 && c.score > 0) c.score += costNum * 50;
    if (enemyKind(targetObj) === 'clonecrab' && ch2.unsplitCloneCrab && def.type === 'attack' && !off.killsAll && !off.killsThreat && !off.preventsCloneSplit && (stats.times || 1) >= 2 && c.score > 0) {
      c.score = Math.max(1, c.score - 120);
    }
  },

  orderRules: [
    // Craft makers before craft payoffs (`hand_kata`, `hand_refactor`, `hand_masterpiece`)
    {
      id: 'ch2:craft-before-kata-refactor',
      priority: 76,
      inheritScore: true,
      before: a => isFlatCraftDef(a.def) || a.def.id === 'hand_masterpiece',
      after: c => c.def.id === 'hand_kata' || c.def.id === 'hand_refactor',
    },
    {
      id: 'ch2:flat-craft-before-masterpiece',
      priority: 78,
      inheritScore: true,
      before: a => isFlatCraftDef(a.def),
      after: c => c.def.id === 'hand_masterpiece',
    },
    // Temp makers before `fork_pr` / `fork_mirror`, and `fork_pr`/`fork_mirror` before consuming existing `temp` cards!
    {
      id: 'ch2:temp-maker-before-fork-payoff',
      priority: 74,
      inheritScore: true,
      before: a => isTempMakerDef(a.def),
      after: c => c.def.id === 'fork_pr' || c.def.id === 'fork_mirror',
    },
    {
      id: 'ch2:fork-payoff-before-temp-cards',
      priority: 72,
      before: a => a.def.id === 'fork_pr' || a.def.id === 'fork_mirror',
      after: (c, ctx) =>
        Boolean(
          c.card.temp &&
            !c.isCloneLoopPlay &&
            !ctx.cloneLoop?.cloneForkSuperActive &&
            !ctx.ch2?.hasPlayableTempMaker &&
            c.def.id !== 'fork_pr' &&
            c.def.id !== 'fork_mirror'
        ),
    },
    // Play other cards before `fork_army` (scales with `playedThisTurn`)
    {
      id: 'ch2:plays-before-fork-army',
      priority: 64,
      before: a => a.def.id !== 'fork_army' && a.def.type !== 'junk',
      after: (c, ctx) =>
        c.def.id === 'fork_army' &&
        (ctx.b.playedThisTurn || 0) < 4 &&
        !(c.card.temp && ctx.cloneLoop?.cloneForkSuperActive),
    },
    // Apply `confuse` before `inj_jail` (2x hits on confused enemy)
    {
      id: 'ch2:confuse-before-inj-jail',
      priority: 76,
      inheritScore: true,
      before: a => (a.stats.confuse || a.stats.conf || 0) > 0,
      after: c => c.def.id === 'inj_jail' && !c.targetObj?.st?.confuse,
    },
    // Play `tab_prompt`/`tab_accept`/`tab_agent` BEFORE `hand_offline`/`tab_reject` when Tab is ready & craft === 0
    {
      id: 'ch2:tab-buff-before-notab',
      priority: 70,
      before: a => a.def.id === 'tab_prompt' || a.baseId === 'tab_accept' || a.def.id === 'tab_agent',
      after: (c, ctx) =>
        Boolean(
          (c.def.id === 'hand_offline' || c.def.id === 'tab_reject') &&
            (ctx.ch2?.craft || 0) === 0 &&
            ctx.b.canTab?.() &&
            ctx.b.tabs > 0
        ),
    },
    // Against unsplit `clonecrab`: avoid multi-hits or weak chip hits before heavy single hit
    {
      id: 'ch2:big-single-before-clone-split',
      priority: 68,
      before: a => a.def.type === 'attack' && (a.stats.times || 1) === 1 && (a.stats.dmg || 0) > 10,
      after: (c, ctx) =>
        Boolean(
          ctx.ch2?.unsplitCloneCrab &&
            enemyKind(c.targetObj) === 'clonecrab' &&
            c.def.type === 'attack' &&
            !c.off.killsThreat &&
            !c.off.preventsCloneSplit &&
            ((c.stats.times || 1) >= 2 || (c.stats.dmg || 0) <= 10)
        ),
      requireAffordBoth: false,
    },
    // Against `gradient` when killable now: fire lethal attack before non-urgent skills that give +2 block
    {
      id: 'ch2:kill-gradient-before-skill',
      priority: 82,
      before: a => a.def.type === 'attack' && (a.off.killsAny || a.off.killsAll),
      after: (c, ctx) =>
        Boolean(
          ctx.ch2?.gradientKillableNow &&
            c.def.type === 'skill' &&
            !c.isCloneLoopPlay &&
            ctx.needBlock === 0 &&
            !c.stats.en &&
            !c.stats.e
        ),
      requireAffordBoth: false,
    },
  ],
};
