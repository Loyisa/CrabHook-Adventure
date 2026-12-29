// Card upgrade, shred/remove, and copy bench scoring for the AGI Advisor.

import { isJunkCard, normCardId, NON_STACK_POWERS, BASIC_FILLERS, HARD_BUG_BOOST } from '../cards/meta.js';
import { clamp, compressHigh, createReasonTracker } from './shared.js';
import { scoreCardPick } from './cardPick.js';

export function scoreCardUpgrade(cardInput, profile, S, opts = {}) {
  const { CARDS } = S;
  const id = typeof cardInput === 'string' ? cardInput : cardInput?.id;
  const def = CARDS?.[id];
  if (!def || !def.up) {
    return { id: id || 'unknown', kind: 'upgrade', score: 0, reasons: ['Maxed'], tag: 'Maxed' };
  }
  if (!Object.keys(def.up).length) {
    return { id, kind: 'upgrade', score: 5, affordable: true, price: 0, reasons: ['No Effect'], tag: 'No Effect' };
  }
  const bugs = Array.isArray(cardInput?.bugs) ? cardInput.bugs : (Array.isArray(opts.bugs) ? opts.bugs : []);
  const n0 = def.n || {};
  const n1 = { ...n0, ...def.up };
  const baseCost = typeof def.cost === 'number' ? def.cost : 1;
  const upCost = typeof def.up.cost === 'number' ? def.up.cost : baseCost;
  const reasons = createReasonTracker();

  // Blend base deck value (centered at 50) + marginal upgrade impact
  // Pass `inDeck: true` so cards already in the deck never trigger self-duplicate penalties!
  const baseEval = scoreCardPick({ id, up: false, bugs }, profile, S, { inDeck: true });
  let score = 38 + (baseEval.score - 50) * 0.45;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  if (upCost < baseCost) {
    add((baseCost - upCost) * 30, `-${baseCost - upCost} Cost`);
  }
  if (
    id === 'clone' &&
    profile.cloneLoopLegal &&
    (profile.cloneCount >= 2 || (profile.forkForkCount >= 1 && profile.forkCloneLegal)) &&
    profile.cloneUpCount === 0
  ) {
    add(22, 'Enables Loop');
  }
  if (id === 'fork_fork' && profile.forkCloneLegal && profile.cloneCount >= 1) {
    add(24, 'Super-Loop!');
  }
  const drawGain = ((n1.draw || 0) + (n1.td || 0)) - ((n0.draw || 0) + (n0.td || 0));
  if (drawGain > 0) add(drawGain * 16, `+${drawGain} Draw`);

  const normUpId = normCardId(id);
  const enGain = ((n1.en || 0) + (n1.e || 0) + (n1.me || 0)) - ((n0.en || 0) + (n0.e || 0) + (n0.me || 0));
  if (enGain > 0) {
    const deadBlSkip =
      id === 'bl_skip' && (profile.noJunk || (!profile.hasCh4SoftJunk && !profile.hasJunkMakers && profile.junks === 0));
    if (!deadBlSkip) {
      add(enGain * 20, `+${enGain} Energy`);
      const isNextTurnEn =
        normUpId === 'later' ||
        normUpId === 'dk_shutdown' ||
        normUpId === 'dk_nap' ||
        id === 'ds_upper' ||
        id === 'op_last' ||
        normUpId === 'nt_offline' ||
        id === 'bl_skip';
      if (!isNextTurnEn && (profile.hasXCostFinisher || profile.hasCloneLoopEngine)) {
        add(8, profile.hasXCostFinisher ? 'X-Cost Fuel' : 'Loop Energy');
      }
    }
  }

  const copyGain = ((n1.n || 0) + (n1.copies || 0) + (n1.cards || 0)) - ((n0.n || 0) + (n0.copies || 0) + (n0.cards || 0));
  if (copyGain > 0) add(copyGain * 24, `+${copyGain} Copy`);

  const liqGain = (n1.liq || 0) - (n0.liq || 0);
  if (liqGain > 0) add(liqGain * 20, `+${liqGain} Liq`);

  const growGain = (n1.grow || 0) - (n0.grow || 0);
  if (growGain > 0) add(growGain * 9, `+${growGain}/Turn`);

  if (n0.hp != null && n1.hp != null && n1.hp < n0.hp && !profile.godMode) {
    add((n0.hp - n1.hp) * 7, `-${n0.hp - n1.hp} Self HP`);
  }

  const mulGain = (n1.mul || 0) - (n0.mul || 0);
  if (mulGain > 0) {
    if (id === 'bench') {
      add(profile.riir >= 2 ? mulGain * 28 : -10, profile.riir >= 2 ? `${n0.mul}x->${n1.mul}x RIIR` : 'No RIIR');
    } else {
      add(mulGain * 14, `${n0.mul}x->${n1.mul}x Mul`);
    }
  }
  const vGain = (n1.v || 0) - (n0.v || 0);
  const blockVPowers = new Set(['bl_dns', 'nt_desktop', 'x_scale', 'st_node', 'st_multisig', 'fc_archive', 't_plate', 'p_lts']);
  const dmgVPowers = new Set(['st_mine', 'fc_debunk', 'own_system', 't_spike', 't_zero']);
  if (id === 'op_four' && n1.v != null && n0.v != null && n1.v < n0.v) {
    add(24, `${n0.v}th->${n1.v}rd 3x`);
  } else if (id === 'rv_mitm' && vGain > 0) {
    const mitmMul = profile.isDarkSlay || profile.godMode ? 0.15 : 0.55;
    add(Math.round(vGain * mitmMul), `+${vGain}% MITM`);
  } else if (id === 'op_reap' && vGain > 0) {
    if (!profile.isDarkSlay && !profile.godMode) {
      add(Math.min(18, Math.round(vGain * (profile.hpPct < 0.65 ? 5 : 3.5))), `+${vGain} Heal`);
    }
  } else if (blockVPowers.has(normUpId) && vGain > 0) {
    const blkVMul = profile.isDarkSlay || profile.godMode ? 1.5 : 4.5;
    add(Math.min(18, Math.round(vGain * blkVMul)), `+${vGain} Block/T`);
  } else if (dmgVPowers.has(normUpId) && vGain > 0) {
    add(Math.min(22, Math.round(vGain * 7)), `+${vGain} Dmg/T`);
  } else if (vGain > 0) {
    add(vGain * (id === 'op_pain' && n0.max ? 9 : 14), `+${vGain} Power`);
  }
  const lateGain = (n1.late || 0) - (n0.late || 0);
  if (lateGain > 0) add(lateGain * 10, `+${lateGain} Alarm Delay`);

  const stealGain = (n1.steal || 0) - (n0.steal || 0);
  if (stealGain > 0) add(Math.round(stealGain * 3.5), `+${stealGain} Steal`);

  const shellGain = (n1.shell || 0) - (n0.shell || 0);
  if (shellGain > 0) add(Math.round(shellGain * (profile.hasShell ? 2 : 0.8)), `+${shellGain} Shell`);

  const timesGain = (n1.times || 1) - (n0.times || 1);
  const suiteMul = id === 'p_suite' && (profile.weaks >= 1 || profile.vulns >= 1) ? 2 : 1;
  const termMul = id === 'nt_term' ? 3 : 1;
  const rvKeyMul = id === 'rv_key' && profile.aliveBossCount >= 1 ? 1.8 : 1;
  const xExpectedMul =
    def.cost === 'X' && n0.dmg != null
      ? (profile.hasEnergyCycleEngine || (profile.hasCloneLoopEngine && profile.zeroEnergyCards >= 1) ? 6 : profile.energies >= 2 ? 4 : 3)
      : 1;
  const avgRange0 = n0.lo != null && n0.hi != null ? (n0.lo + n0.hi) / 2 : 0;
  const avgRange1 = n1.lo != null && n1.hi != null ? (n1.lo + n1.hi) / 2 : avgRange0;
  const dmg0 = (n0.dmg || avgRange0) * (n0.times || 1) * suiteMul * termMul * rvKeyMul * xExpectedMul;
  const dmg1 = (n1.dmg || avgRange1) * (n1.times || 1) * suiteMul * termMul * rvKeyMul * xExpectedMul;
  const isAoe = def.target === 'all';
  const effDmgGain = (dmg1 - dmg0) * (isAoe ? 1.55 : 1);
  if (timesGain > 0) add(timesGain * 20, `+${timesGain} Hit`);
  if (effDmgGain > 0) {
    const perHitDelta = Math.round((n1.dmg || 0) - (n0.dmg || 0));
    const dmgLabel =
      def.cost === 'X' && perHitDelta > 0
        ? `+${perHitDelta}/X Dmg`
        : id === 'nt_term' && perHitDelta > 0
          ? `+${perHitDelta}/Hit Dmg`
          : `+${Math.round(dmg1 - dmg0)} Dmg`;
    add(Math.min(def.cost === 'X' ? 32 : 26, effDmgGain * 1.35), dmgLabel);
  }

  const blkGain = ((n1.block || 0) + (n1.tb || 0) + (n1.b2 || 0) + (n1.mb || 0)) - ((n0.block || 0) + (n0.tb || 0) + (n0.b2 || 0) + (n0.mb || 0));
  if (blkGain > 0) {
    const blkMul = profile.isDarkSlay || profile.godMode ? 0.5 : 2.1;
    add(Math.min(20, blkGain * blkMul), `+${blkGain} Block`);
  }
  const boostGain = (n1.boost || 0) - (n0.boost || 0);
  if (boostGain > 0) add(boostGain * 10, `+${boostGain} Ally Atk`);

  const healGain = ((n1.heal || 0) + (n1.th || 0)) - ((n0.heal || 0) + (n0.th || 0));
  if (healGain > 0 && !profile.isDarkSlay && !profile.godMode) {
    add(Math.min(18, healGain * (profile.hpPct < 0.65 ? 2.6 : 1.5)), `+${healGain} Heal`);
  }

  const riirGain = (n1.riir || 0) - (n0.riir || 0);
  if (riirGain > 0) add(riirGain * 5, `+${riirGain} RIIR`);

  const vulnGain = (n1.vuln || 0) - (n0.vuln || 0);
  if (vulnGain > 0) add(vulnGain * (profile.hasZombies ? 12 : 8), `+${vulnGain} Vuln`);

  const weakGain = (n1.weak || 0) - (n0.weak || 0);
  if (weakGain > 0) add(weakGain * 7, `+${weakGain} Weak`);

  const confuseGain = ((n1.confuse || 0) + (n1.conf || 0)) - ((n0.confuse || 0) + (n0.conf || 0));
  if (confuseGain > 0) add(confuseGain * 18, `+${confuseGain} Confuse`);

  const errGain = (n1.err || 0) - (n0.err || 0);
  if (errGain > 0) add(errGain * (profile.hasViberust ? 14 : 7), `+${errGain} Err`);

  const downGain = (n1.down || 0) - (n0.down || 0);
  if (downGain > 0) add(downGain * 8, `-${downGain} Pride`);

  const craftGain = (n1.craft || 0) - (n0.craft || 0);
  if (craftGain > 0) add(craftGain * 12, `+${craftGain} Craft`);

  const perGain = (n1.per || 0) - (n0.per || 0);
  if (perGain > 0) add(perGain * 10, `+${perGain}/Stack`);

  const pctGain = (n1.pct || 0) - (n0.pct || 0);
  if (pctGain > 0) add(profile.hasUltra ? pctGain * 4 : 4, `+${pctGain}% Short`);

  const lightSave = (n0.light || 0) - (n1.light || 0);
  if (lightSave > 0) {
    if (profile.isDark && !profile.infLight) {
      add(lightSave * 7, `-${lightSave} Light`);
    } else if (Object.keys(def.up).length === 1 && def.up.light != null) {
      add(-22, 'No Light Need');
    }
  }

  const chargeGain = (n1.charge || 0) - (n0.charge || 0);
  if (chargeGain > 0) add(profile.isDark && !profile.infLight ? 14 : -14, `+${chargeGain} Light`);

  if (def.up.upRare) add(20, 'Upgraded Pool');

  if (BASIC_FILLERS.has(normUpId)) add(-14, 'Basic Starter');
  if (typeof cardInput === 'object' && cardInput?.wear === 1) add(-18, '1 Wear Left');

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id,
    kind: 'upgrade',
    score: finalScore,
    _raw: rawScore,
    affordable: true,
    price: 0,
    reasons: top,
    tag: top.join(' / ') || 'Good Upgrade',
  };
}

export function scoreCardRemove(cardInput, profile, S, opts = {}) {
  const { CARDS } = S;
  const id = typeof cardInput === 'string' ? cardInput : cardInput?.id;
  const up = !!(typeof cardInput === 'object' && cardInput?.up);
  const bugs = Array.isArray(cardInput?.bugs) ? cardInput.bugs : (Array.isArray(opts.bugs) ? opts.bugs : []);
  const def = CARDS?.[id];
  const reasons = createReasonTracker();

  // 1. Junk / permanent curses are ALWAYS top priority to shred
  if (id === 'debt') {
    return { id, kind: 'remove', score: 99, _raw: 120, affordable: true, price: 0, reasons: ['Burns 3HP/Turn'], tag: 'Burns 3HP/Turn' };
  }
  if (isJunkCard(CARDS, id)) {
    return { id, kind: 'remove', score: 95, _raw: 112, affordable: true, price: 0, reasons: ['Junk Card'], tag: 'Junk Card' };
  }
  if (!def) {
    return { id: id || 'unknown', kind: 'remove', score: 50, _raw: 50, affordable: true, price: 0, reasons: ['Unknown'], tag: 'Unknown' };
  }

  // 2. Inverse of card value in current deck/relics/map (bounded to 1..74 so basic starters
  //    don't collide at the 98 ceiling and excess-role adjustments cleanly break println vs borrowck ties!)
  // Pass `inDeck: true` so a single copy of a non-stacking power (`static_life`) is protected while duplicates still get shredded!
  const baseEval = scoreCardPick({ id, up, bugs }, profile, S, { inDeck: true });
  let score = clamp(Math.round(80 - baseEval.score * 0.8), 1, 74);
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  // Duplicate non-stacking power is dead weight
  const normRmId = normCardId(id);
  const owned = profile.idCounts.get(id) || 0;
  if (NON_STACK_POWERS.has(normRmId) && owned >= 2) {
    add(30, 'Duplicate Power');
  }

  // Severe Hard Mode bugs are top removal targets
  for (const bug of bugs) {
    if (bug === 'halt') add(24, 'Halt Bug');
    else if (bug === 'rm') add(22, 'Deletes Deck');
    else if (bug === 'blood' && !profile.godMode) add(16, 'Blood Bug');
    else if (bug === 'forget' || bug === 'slow' || bug === 'json' || bug === 'owe') add(12, 'Bad Bug');
  }

  // Basic starters are classic deck-thinning targets; prioritize excess role!
  if (BASIC_FILLERS.has(normRmId)) {
    const atkRatio = profile.deckSize ? profile.attacks / profile.deckSize : 0.4;
    const blkRatio = profile.deckSize ? profile.blocks / profile.deckSize : 0.4;
    add(up ? 4 : 10, 'Basic Starter');
    if (def.type === 'attack' && (atkRatio > 0.42 || profile.playerClass === 'tank')) {
      add(profile.playerClass === 'tank' ? 10 : 6, profile.playerClass === 'tank' ? 'Tank Low Dmg' : 'Excess Attacks');
    }
    if (
      def.type === 'skill' &&
      (profile.isDarkSlay || profile.godMode || (profile.playerClass !== 'tank' && blkRatio > 0.36))
    ) {
      add(10, 'Excess Block');
    }
  }

  // Dead conditional card in current build (including cross-mode dead cards)
  if (
    (id === 'martyr' && profile.riir === 0) ||
    (id === 'bench' && profile.riir === 0) ||
    (id === 'own_system' && profile.move === 0) ||
    (id === 'arcmutex' && profile.borrow === 0) ||
    (id === 'pain' && (profile.unsafe === 0 || profile.godMode)) ||
    (id === 'op_pain' && (profile.opsSelfDmg === 0 || profile.godMode)) ||
    (id === 'op_pop' && profile.vulns === 0) ||
    (id === 'op_wire' && !profile.isOps) ||
    (!profile.hasCh3FakeMakers &&
      !profile.hasSelfFake &&
      (id === 'fc_retract' ||
        id === 'fc_chain' ||
        (profile.isSideAlameda &&
          (id === 'fc_proof' || id === 'fc_live' || id === 'fc_time' || id === 'fc_archive' || id === 'fc_debunk' || id === 'fc_seen')))) ||
    ((id === 'drop' || id === 'raii') && profile.exhaust === 0) ||
    (id === 'bl_skip' && (profile.noJunk || (!profile.hasCh4SoftJunk && !profile.hasJunkMakers && profile.junks === 0))) ||
    (id === 'bl_dns' && (!profile.isCh4 || profile.noJunk)) ||
    (id === 'rv_replay' && !profile.isCh4) ||
    (normRmId === 'dk_highbeam' && profile.vulns === 0) ||
    (normRmId === 'dk_generator' && (!profile.isDark || profile.infLight))
  ) {
    add(18, 'Dead Card');
  }

  if (up && !BASIC_FILLERS.has(normRmId)) add(-10, 'Upgraded');
  if (typeof cardInput === 'object' && cardInput?.wear === 1) add(-14, 'Breaks Soon');
  if (baseEval.score >= 76 && !bugs.length) add(-12, 'Keep Core');

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 98);
  const top = reasons.topReasons(2);
  return {
    id,
    kind: 'remove',
    score: finalScore,
    _raw: rawScore,
    affordable: true,
    price: 0,
    reasons: top,
    tag: top.join(' / ') || (finalScore >= 65 ? 'Thin Deck' : 'Keep'),
  };
}

export function scoreCardCopy(cardInput, profile, S, opts = {}) {
  const id = typeof cardInput === 'string' ? cardInput : cardInput?.id;
  const up = !!(typeof cardInput === 'object' && cardInput?.up);
  const bugs = Array.isArray(cardInput?.bugs) ? cardInput.bugs : (Array.isArray(opts.bugs) ? opts.bugs : []);
  const base = scoreCardPick({ id, up, bugs }, profile, S);
  const reasons = createReasonTracker();
  let score = base._raw ?? base.score;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };
  if (NON_STACK_POWERS.has(normCardId(id))) add(-55, 'Non-Stackable');
  if (id === 'clone' && profile.cloneLoopLegal && profile.cloneCount === 1) {
    add(profile.hasCloneLoopPayoff ? 26 : 16, profile.hasCloneLoopPayoff ? 'Clone Loop!' : 'Clone Loop');
  }
  if (up) add(8, 'Copies +');
  if (typeof cardInput === 'object' && cardInput?.wear === 1) add(-12, '1 Wear Left');
  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = [...reasons.topReasons(1), ...(base.reasons || [])].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 2);
  return {
    ...base,
    kind: 'copy',
    score: finalScore,
    _raw: rawScore,
    reasons: top,
    tag: top.join(' / ') || 'Best Copy',
  };
}

