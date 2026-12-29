// Card reward / shop / forge candidate scoring for the AGI Advisor.

import { isJunkCard, normCardId, NON_STACK_POWERS, BASIC_FILLERS, HARD_BUG_BOOST } from '../cards/meta.js';
import { clamp, compressHigh, RARITY_BASE, BUG_PENALTIES, createReasonTracker, isHardBillTight } from './shared.js';
import { CARD_POWER_DELTA } from './cardWeights.js';

export function scoreCardPick(cardInput, profile, S, opts = {}) {
  const { CARDS } = S;
  const id = typeof cardInput === 'string' ? cardInput : cardInput?.id;
  const up = !!(typeof cardInput === 'object' && cardInput?.up);
  const bugs = Array.isArray(cardInput?.bugs) ? cardInput.bugs : (Array.isArray(opts.bugs) ? opts.bugs : []);
  const def = CARDS?.[id];
  if (!def) {
    return { id: id || 'unknown', kind: 'card', score: 0, reasons: ['Unknown'], tag: 'Unknown' };
  }
  if (isJunkCard(CARDS, id)) {
    return { id, kind: 'card', score: 0, reasons: ['Junk'], tag: 'Junk' };
  }

  // Shop full-heal tonic (`bankrupt` / `def.tonic`): heals immediately to 100% HP without entering the deck!
  if (def.tonic || id === 'bankrupt') {
    const price = Number(opts.price ?? cardInput?.price ?? 0);
    const affordable = cardInput?.poor ? false : (price <= 0 || profile.gold >= price);
    let score = 32;
    let tag = 'High HP';
    if (profile.godMode || profile.isDarkSlay) {
      score = 15;
      tag = profile.godMode ? 'God Mode' : 'Full Heal Mode';
    } else if (profile.hpPct >= 0.92) {
      score = 16;
      tag = 'Full HP';
    } else if (profile.hpPct < 0.45) {
      score = 94;
      tag = 'Full Heal!';
    } else if (profile.hpPct < 0.65) {
      score = 80;
      tag = 'Full Heal';
    } else if (profile.hpPct < 0.8) {
      score = 58;
      tag = 'Heal Tonic';
    }
    if (price > 0 && score >= 50) {
      if (isHardBillTight(profile, price) && profile.hpPct >= 0.45) {
        score -= 12;
        tag = 'Save For Bill';
      } else if (price <= 40) {
        score += 4;
      } else if (price >= 95) {
        score -= 12;
      }
    }
    const rawScore = Math.round(score);
    return {
      id,
      kind: 'card',
      tonic: true,
      score: clamp(rawScore, 1, 99),
      _raw: rawScore,
      affordable,
      price,
      reasons: [tag],
      tag,
    };
  }

  const baseId = def.pic || def.id;
  const normId = normCardId(id);
  const stats = up && def.up ? { ...(def.n || {}), ...def.up } : (def.n || {});
  const kw = def.kw || [];
  const baseCost = up && def.up?.cost != null ? def.up.cost : def.cost;
  const costNum = baseCost === 'X' ? 2 : (Number(baseCost) || 0);
  const owned = Math.max(0, (profile.idCounts.get(id) || 0) - (opts.inDeck ? 1 : 0));
  const reasons = createReasonTracker();

  const baseDelta = CARD_POWER_DELTA[id] ?? CARD_POWER_DELTA[normId] ?? CARD_POWER_DELTA[baseId] ?? 0;
  let score = (RARITY_BASE[def.rarity] ?? 48) + baseDelta;
  if (up) {
    score += 7;
    reasons.add(7, 'Upgraded');
  }

  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  // --- 1. Archetype & Deck Synergy ---
  if (id === 'martyr') {
    if (profile.riir >= 3) add(22, 'RIIR Core');
    else if (profile.riir >= 1) add(8, 'RIIR Pair');
    else add(-42, 'No RIIR');
  } else if (id === 'bench') {
    if (profile.riir >= 4 && profile.benchCount === 0) add(22, 'RIIR Finisher');
    else if (profile.riir >= 2 && profile.benchCount < 2) add(10, 'RIIR Payoff');
    else if (profile.riir === 0) add(-44, 'No RIIR');
    else if (profile.benchCount >= 2) add(-14, 'Extra Bench');
  } else if (stats.riir != null || id === 'consensus') {
    if (profile.riir >= 2) add(14, 'RIIR Synergy');
  }

  if (id === 'own_system') {
    if (profile.move >= 3) add(22, 'Move Synergy');
    else if (profile.move >= 1) add(4, 'Move Pair');
    else add(-40, 'No Move');
  } else if (id === 'arcmutex') {
    if (profile.borrow >= 3) add(22, 'Borrow Synergy');
    else if (profile.borrow >= 1) add(4, 'Borrow Pair');
    else add(-40, 'No Borrow');
  } else if (id === 'drop' || id === 'raii') {
    if (profile.exhaust >= 4) add(16, 'Exhaust Payoff');
    else if (profile.exhaust <= 1) add(-14, 'Low Exhaust');
  }

  if (id === 'pain') {
    if (profile.godMode) add(-35, 'God Mode');
    else if (profile.unsafe >= 3) add(16, 'Unsafe Payoff');
    else if (profile.unsafe === 0) add(-42, 'No Self-Dmg');
  }
  if (id === 'x_blame') {
    if (profile.godMode) add(-22, 'God Mode');
    else if (profile.unsafe >= 2 || profile.bloodBugs >= 2) add(14, 'Self-Dmg 2x');
    else if (profile.unsafe === 0 && profile.bloodBugs === 0) add(-12, 'No Self-Dmg');
  }
  if (id === 'tab_vibe') {
    if (profile.noJunk || profile.relics.has('gitignore')) add(10, 'No Halluc');
    else add(-14, 'Adds 2 Halluc');
  }
  if (baseId === 'gc') {
    if (profile.unsafe >= 2 || profile.junks >= 2 || profile.hasJunkMakers) add(15, 'Junk Payoff');
    else add(-16, 'No Junk');
  }
  if (id === 'x_ship') {
    if (profile.junks >= 2 || profile.hasJunkMakers) add(12, 'Junk Cleaner');
    else add(-22, 'No Junk');
  }
  if ((kw.includes('unsafe') || id === 'nightly' || baseId === 'unwrap') && !profile.godMode) {
    if (profile.hpPct < 0.45) add(-18, 'Low HP Risk');
    if (profile.relics.has('bucket') && kw.includes('unsafe')) add(12, 'Bucket Synergy');
  }

  // Ch2 Hand / Fork / Inject / Tab / Short synergies
  if (def.school === 'hand' || (stats.craft || 0) > 0) {
    if (profile.hand >= 3) add(14, 'Craft Synergy');
    else if (profile.isDark && id === 'dk_paper') add(16, 'Perm +2 Dmg');
    if (id === 'hand_masterpiece' && profile.hand < 2) add(-10, 'Low Craft');
  }
  if (def.school === 'fork') {
    if (profile.fork >= 3) add(14, 'Fork Synergy');
    if (profile.relics.has('gpl')) add(10, 'GPL Block');
    if ((id === 'fork_pr' || id === 'fork_mirror') && profile.fork < 2) add(-12, 'Few Temp');
  }
  if (def.school === 'inject') {
    if (id === 'inj_jail') {
      if (profile.confuseSources >= 2) add(16, 'Confuse 2x');
      else add(-12, 'No Confuse');
    } else if (profile.inject >= 2) {
      add(10, 'Inject Synergy');
    }
  }
  if (def.school === 'tab') {
    if (profile.hasTab) {
      if (profile.hand >= 4 && !profile.idCounts.has('hand_artisan') && !profile.idCounts.has('prod_hand_artisan') && id !== 'tab_reject') {
        add(-14, 'Breaks Craft');
      } else {
        add(12, 'Tab Synergy');
      }
      if (profile.relics.has('duck') || profile.hasDeepSeek) add(6, 'Safe Tab');
    } else if (!profile.isCh2) {
      add(-28, 'No Tab');
    }
  }
  if (def.rarity === 'short' && id !== 's_plug') {
    if (profile.hasUltra) add(20, 'Ultra Counter');
    else add(-35, 'Ultra Only');
  }

  // Chapter 3 (`check` / `lever` / `stake` / `pool`) synergies
  if (def.school === 'check') {
    const noFakesInAlameda = profile.isSideAlameda && !profile.hasCh3FakeMakers && !profile.hasSelfFake;
    if (id === 'fc_paper' || id === 'fc_chain' || id === 'fc_source' || id === 'fc_retract' || id === 'fc_note') {
      if (noFakesInAlameda) {
        add(id === 'fc_retract' ? -22 : -10, 'No Fakes');
      } else {
        if (profile.hasCh3FakeMakers || profile.hasCh3DebunkBoss) {
          add(profile.debunks < 3 ? 16 : 8, profile.hasCh3DebunkBoss ? 'Counters Boss' : 'Debunks Fake');
        }
        if (profile.relics.has('explorer') || profile.relics.has('stamp')) add(8, 'Debunk Relic');
      }
    } else if (id === 'fc_live' || id === 'fc_proof' || id === 'fc_time' || id === 'fc_archive' || id === 'fc_debunk') {
      if (noFakesInAlameda) add(-22, 'No Fakes');
      else if (profile.debunks >= 2 || profile.checkCards >= 3) add(15, 'Debunk Payoff');
      else if (profile.debunks === 0 && !profile.isCh3) add(-14, 'No Debunk');
    } else if (id === 'fc_seen') {
      if (noFakesInAlameda) add(-22, 'No Fakes');
      else if (profile.hasCh3FakeMakers) add(10, 'Stops Panic');
    }
  }
  // V15 Side Alameda (`side/alameda`): single marathon real-time battle where one-time exhaust/move cards
  // vanish after 1 use across dozens of deck cycles; softly favor reusable cards & long-fight powers.
  if (profile.isSideAlameda) {
    const isOneTime = def.type !== 'power' && (kw.includes('exhaust') || kw.includes('move'));
    if (isOneTime && id !== 'p_restore') {
      add(-16, 'One-Time');
    } else if (def.type === 'power' && def.school !== 'check' && !(owned >= 1 && NON_STACK_POWERS.has(normId))) {
      add(8, 'Long Fight');
    }
  }
  if (def.school === 'lever') {
    if (profile.isCh3) {
      if (id === 'lv_stop' || normId === 'lv_whale' || id === 'lv_perp' || id === 'lv_100x') {
        add(profile.leverCards >= 2 || profile.relics.has('whitepaper') ? 12 : 6, 'Lever Engine');
      } else if (profile.leverCards >= 2 || profile.relics.has('whitepaper')) {
        add(8, 'Lever Synergy');
      }
    } else if (id === 'lv_stop' || id === 'lv_100x' || id === 'lv_perp') {
      add(-28, 'Ch3 Lever Only');
    }
  }
  if (def.school === 'pool') {
    if (id === 'lq_run' || normId === 'lq_arb') {
      if (profile.liqSources >= 2) add(14, 'Liq Payoff');
      else if (profile.liqSources === 0) add(-8, 'Low Liquidity');
    } else if (id === 'lq_add' || id === 'lq_farm' || id === 'lq_drain' || id === 'lq_51' || normId === 'lq_burn') {
      if (profile.poolCards >= 2 || profile.multiHits >= 2) add(12, 'Liq Scaling');
      else add(6, '+Liquidity');
    }
  }
  if (def.school === 'stake') {
    if (id === 'st_diamond' && (profile.idCounts.has('st_hodl') || profile.highCost >= 3)) add(14, 'Retains Hand');
    if (id === 'st_hodl' && profile.idCounts.has('st_diamond')) add(12, 'Diamond HODL');
    if (id === 'st_halving' && profile.aliveBossCount >= 1) add(14, 'Boss Half-HP');
  }

  // Chapter 4 (`adb` / `filt` / `rev` / `nat`) synergies
  if (id === 'bl_skip') {
    if (profile.noJunk || (!profile.hasCh4SoftJunk && !profile.hasJunkMakers && profile.junks === 0)) {
      add(-24, 'No Junk');
    } else {
      add(12, 'Junk -> Energy');
    }
  } else if (id === 'bl_dns') {
    if (!profile.isCh4 || profile.noJunk) add(-38, profile.noJunk ? 'No Junk On' : 'Ch4 Only');
    else if (owned >= 1) add(-16, 'Once/Turn Only');
    else if (profile.hasCh4SoftJunk || profile.hasJunkMakers) add(14, 'Negates Junk');
  } else if (id === 'bl_hosts') {
    if (profile.hasCh4SoftJunk && !profile.noJunk) add(10, 'Cleans Soft Junk');
  } else if (id === 'bl_wall') {
    if (profile.noJunk) add(-10, 'No Junk');
    else if (profile.hasCh4SoftJunk || profile.hasJunkMakers) add(10, 'Junk Block');
  } else if (normId === 'bl_reader' || normId === 'nt_desktop') {
    if (profile.hasCh4Ui) add(12, 'Clears Ch4 UI');
  } else if (id === 'ad_sideload') {
    add(owned < 2 ? 14 : 6, owned < 2 ? 'Free Ch4 Cards' : 'Free Cards');
    if (profile.idCounts.has('nt_term') || profile.relics.has('r4_cable')) add(5, 'Plays Scaling');
  } else if (normId === 'rv_patch') {
    if (profile.highCost >= 2 || profile.idCounts.has('nt_release') || profile.idCounts.has('prod_nt_release')) {
      add(12, '0-Cost Bomb');
    } else if (profile.highCost === 0 && !up) {
      add(-8, 'No 2E+ Target');
    }
  } else if (id === 'rv_replay') {
    if (!profile.isCh4) add(-32, 'Ch4 Only');
    else if (profile.bigSingleHits >= 2 || profile.highCost >= 2 || profile.idCounts.has('nt_term')) add(12, 'Replays Bomb');
  } else if (id === 'rv_repack') {
    if (profile.hasCh4SoftJunk || profile.hasJunkMakers || profile.junks >= 2) add(10, 'Cycles Junk');
    else add(4, 'Hand Reset');
  } else if (id === 'ad_uninstall') {
    if (profile.hasCh4Minions) add(16, 'Kills Minions');
  } else if (id === 'ad_freeze') {
    if (profile.hasMultiHitFoes || profile.hasZombies || profile.aliveBossCount >= 1) add(12, 'Cancels Intent');
  } else if (id === 'ad_root') {
    if (profile.hasShell || profile.hasCh4BlockOrShell) add(16, 'Pierces Shell');
  } else if (normId === 'ad_flash') {
    if (profile.hasShell || profile.hasCh4BlockOrShell || profile.hasDodge) {
      add(12, profile.hasDodge ? 'Raw Hits Dodge' : 'Pierces Shell');
    }
  } else if (id === 'rv_unpack') {
    if (profile.hasShell) add(12, 'Peels Shell');
    else add(-10, 'No Shell Foes');
  } else if (id === 'rv_hook') {
    if (profile.hasShell || profile.hasCh4BlockOrShell) add(14, 'Steals Block');
  } else if (id === 'rv_mitm') {
    if (profile.godMode || profile.isDarkSlay) add(-20, profile.godMode ? 'God Mode' : 'Full Heal Mode');
    else if (profile.hasShell || profile.hasCh4BlockOrShell) add(14, 'Sniffs Block');
  } else if (id === 'nt_term') {
    if (profile.zeroCost >= 3 || profile.draws >= 2 || profile.relics.has('r4_cable')) add(12, 'Plays Scaling');
  } else if (normId === 'nt_release') {
    if (profile.idCounts.has('rv_patch') || profile.idCounts.has('prod_rv_patch') || profile.relics.has('r4_simcard') || profile.idCounts.has('ad_unlock')) {
      add(8, 'Fast Release');
    } else if (profile.energies === 0 && !profile.relics.has('psu')) {
      add(-7, 'Slow T1 Curve');
    }
  }

  // Dark Mode `dk_*` / `dk0_*` & DeepSeek NG+ `ds_*` synergies
  const isUnprimedAttack =
    (normId === 'dk_highbeam' && profile.vulns === 0) ||
    (id === 'bench' && profile.riir === 0) ||
    (baseId === 'gc' && profile.unsafe === 0 && profile.junks === 0 && !profile.hasJunkMakers) ||
    (id === 'x_ship' && profile.junks === 0 && !profile.hasJunkMakers);

  if (normId === 'dk_highbeam') {
    if (profile.vulns >= 2) add(18, 'Vuln AoE');
    else if (profile.vulns === 1) add(-4, 'Needs Vuln');
    else add(-34, 'No Vuln');
  }
  if (normId === 'dk_generator') {
    if (!profile.isDark || profile.infLight) add(-45, 'No Light Need');
    else if (profile.darkLight < 50) add(26, 'Low Battery');
    else if (profile.darkLight < 80) add(12, 'Battery Refill');
    else add(-6, 'Full Battery');
  }
  if (id === 'dk_bandage' || id === 'dk_medkit') {
    if (profile.hasZombies && !profile.noJunk) add(16, 'Cleans Bite');
  }
  if (id === 'ds_open') {
    add(owned < 2 ? 12 : 5, owned < 2 ? '3 Free Cards' : 'Free Cards');
  }
  if (id === 'ds_distill') {
    if (profile.ds2CostAttacks >= 2) add(18, 'Copies 2E Bomb');
    else if (profile.ds2CostAttacks === 1) add(8, 'Copies 2E');
  }
  if (id === 'ds_price') {
    if (profile.highCost >= 2 || profile.draws >= 1) add(14, '0-Cost Burst');
    else add(8, '0-Cost Hand');
  }
  if (id === 'ds_r1' || id === 'macro') {
    if (profile.attacks >= 4) add(12, id === 'ds_r1' ? '2x Focus' : '2x Burst');
  }
  if (normId === 'dk_reboot' && profile.hasMadIndie) {
    add(-16, 'Slop Risk');
  }
  if (id === 'x_short' && (profile.draws >= 3 || profile.relics.has('ssd') || profile.relics.has('one_index'))) {
    add(-12, 'Hand Too Big');
  }
  if (id === 't_slam' || id === 't_switch' || id === 't_double' || id === 't_keep' || id === 't_zero') {
    if (profile.blocks >= 5 || profile.playerClass === 'tank') add(12, 'Block Engine');
  }
  if (id === 'p_deploy' && profile.isCoop) {
    add(14, 'Team Draw/Turn');
  } else if (id === 'p_lts' && profile.isCoop) {
    add(10, 'Team Block/Turn');
  } else if ((id === 'p_ward' || id === 'p_undo' || id === 'p_power' || id === 'p_canary' || id === 'p_review' || id === 'p_shared' || id === 'p_merge' || id === 'p_restore' || id === 'p_pair' || id === 'p_rolling' || id === 't_cover' || id === 't_anchor' || id === 't_share' || id === 't_freeze') && profile.isCoop) {
    add(8, 'Co-op Value');
  }
  if (id === 'p_suite' && (profile.weaks >= 2 || profile.vulns >= 2)) {
    add(12, '2x Debuff Hit');
  }
  if (
    profile.playerClass === 'ferris' &&
    stats.dmg != null &&
    ((stats.times || 1) >= 2 || id === 'hand_kata' || id === 'fork_army' || normId === 'fearless' || id === 'p_suite' || id === 'nt_term')
  ) {
    add(12, 'Ferris +2/Hit');
  }
  if (id === 'd_btw' && profile.multiHits >= 2) {
    add(12, 'Multi-Hit +4');
  }
  if (id === 'd_quit' && (profile.hasMultiHitFoes || profile.hasZombies)) {
    add(12, 'Cancels Intent');
  }
  // Chapter 3 Hard Mode (`ops` / Hitman) synergies
  if (def.ops) {
    const hasPain = profile.idCounts.has('op_pain');
    const hasFourOrChain =
      profile.idCounts.has('op_four') ||
      profile.idCounts.has('op_chain') ||
      profile.idCounts.has('op_tempo') ||
      profile.idCounts.has('op_breath');
    if (id === 'op_pain') {
      if (profile.godMode || profile.opsSelfDmg === 0) add(-14, profile.godMode ? 'God Mode' : 'No Self-Dmg');
      else if (def.n?.max && owned >= 1) add(-22, `Capped at ${def.n.max}`);
      else if (profile.opsSelfDmg >= 3) add(16, 'Blood Engine');
      else add(8, 'Blood Synergy');
    } else if ((stats.hp || 0) > 0 || id === 'op_both') {
      if (hasPain && !profile.godMode) add(12, 'Pain +Pride');
      if (id === 'op_both' && !profile.godMode) {
        if (profile.hpPct < 0.55) add(-14, 'Costs Half HP');
        else if (profile.heals === 0 && !profile.relics.has('chair') && !profile.relics.has('weekly')) add(-8, 'Half-HP Cost');
        if (profile.heals >= 2 || profile.idCounts.has('op_reap') || profile.idCounts.has('op_leech')) add(6, 'Sustain Pair');
      } else if (!profile.godMode && profile.hpPct < 0.48 && profile.heals < 1 && (id === 'op_share' || id === 'op_vein')) {
        add(-10, 'Low HP Risk');
      }
    }
    if (id === 'op_sleeve') {
      if (hasFourOrChain) add(16, 'Combo Enabler');
      else if (profile.opsKill >= 2) add(8, '0E Knives');
    } else if (id === 'op_four' || id === 'op_chain' || id === 'op_tempo' || id === 'op_breath') {
      if (profile.idCounts.has('op_sleeve') || profile.opsCheapAtks >= 5) add(14, 'Attack Chain');
      else if (profile.opsCheapAtks >= 3) add(6, 'Hit Scaling');
    }
    if (id === 'op_pop') {
      if (profile.vulns >= 2) add(14, 'Vuln Burst');
      else if (profile.vulns === 0) add(-10, 'Needs Vuln');
    }
    if ((id === 'op_quiet' || id === 'op_wire') && profile.isOps) {
      add(id === 'op_quiet' ? 8 : 6, 'Delays Alarm');
    }
    if (id === 'op_back' && profile.isOps) add(8, 'Sneak 2x Dmg');
    if (id === 'op_heavy' && (profile.hasShell || profile.isOps)) add(10, 'Strips Block');
    if ((id === 'op_reap' || id === 'op_order' || id === 'op_rush' || id === 'op_last') && (profile.isOps || profile.hasSwarmOrBossAdds)) {
      add(8, 'On-Kill Value');
    }
    if (id === 'op_twin' && profile.attacks >= 4) add(10, '2x Attack');
    if (id === 'op_focus' && profile.attacks >= 4) add(10, '2x Turn Dmg');
  }
  if (stats.wear != null) {
    if (profile.isDark && profile.nonWearAttacks < 3 && def.type === 'attack') add(-6, 'Finite Wear');
    else add(-3, 'Finite Wear');
  }

  // Hard Mode AI Forge: `mech` cards always roll 1 low-level bug (`level < 2`, never `halt`/`rm`/`owe`/`slow`/`json`),
  // so they gain increasing safety advantage once `run.hard.heat` crosses soft (`>= 1.5`) or full (`>= 2.5` / degraded) thresholds!
  if (opts.forge && def.mech) {
    const forgeHeat = Number(profile.run?.hard?.heat ?? 0);
    if (opts.degraded || forgeHeat >= 2.5) add(8, 'Safer Bugs');
    else if (forgeHeat >= 1.5) add(4, 'Safer Bugs');
  }

  // Hard Mode AI card bug penalties + `Du[bug].boost` dmg/block multiplier credit
  if (bugs.length) {
    const boostMul = bugs.reduce((m, bk) => m * (HARD_BUG_BOOST[bk] || 1), 1);
    if (boostMul > 1 && ((stats.dmg || 0) > 0 || (stats.block || 0) > 0)) {
      const extraDmg = stats.dmg
        ? (Math.round(stats.dmg * boostMul) - stats.dmg) * (stats.times || 1) * (def.target === 'all' ? 1.4 : 1)
        : 0;
      const extraBlk = stats.block ? Math.round(stats.block * boostMul) - stats.block : 0;
      const boostBonus = Math.min(18, Math.round((extraDmg + extraBlk) * 0.65));
      if (boostBonus > 0) {
        add(boostBonus, `Boost x${boostMul.toFixed(2).replace(/\.?0+$/, '')}`);
      }
    }
    for (const bug of bugs) {
      if (bug === 'blood' && profile.godMode) continue;
      if ((bug === 'sorry' || bug === 'api' || bug === 'deps' || bug === 'smoke') && profile.noJunk) continue;
      const entry = BUG_PENALTIES[bug];
      if (entry) add(entry[0], entry[1]);
    }
    if (
      bugs.includes('halt') &&
      ((stats.en || 0) > 0 || (stats.e || 0) > 0 || (stats.draw || 0) > 0 || id === 'x_mock' || id === 'x_blame' || id === 'x_short' || id === 'x_paste')
    ) {
      add(-16, 'Halt Bricks Turn');
    }
  }

  // --- 2. Relic Synergies ---
  if (profile.relics.has('keyboard') && (stats.times || 1) >= 3 && stats.dmg != null) add(14, 'Keyboard Hit');
  if (profile.relics.has('rgb') && (((stats.times || 1) >= 3 && stats.dmg != null) || id === 'nt_term')) add(10, 'RGB Multi-Hit');
  if ((profile.relics.has('usb') && !def.late) || profile.relics.has('lambda')) {
    if (costNum >= 2) add(10, '2E+ Relic');
  }
  if ((profile.relics.has('dongle') || profile.relics.has('thermal') || profile.relics.has('r4_cable')) && costNum === 0) {
    add(9, '0-Cost Engine');
  }
  if (profile.relics.has('gpl') && (id === 'ds_open' || id === 'ds_distill' || id === 'ad_sideload' || id === 'rv_replay' || normId === 'clone' || normId === 'fork_fork' || normId === 'fork_upstream' || id === 'fork_star')) {
    add(8, 'GPL Temp');
  }
  // Future-proof `clone` infinite loop & `clone`+`fork_fork+` super-loop synergies (gated on live `pickOf` probes)
  if (!opts.inDeck) {
    if (id === 'clone' && profile.cloneLoopLegal && profile.cloneCount === 1) {
      add(profile.hasCloneLoopPayoff ? 34 : 22, profile.hasCloneLoopPayoff ? 'Clone Loop!' : 'Clone Loop');
    } else if (id === 'clone' && profile.cloneLoopLegal && profile.cloneCount === 2) {
      add(profile.hasCloneLoopPayoff ? 16 : 10, 'Loop Reliability');
    } else if (id === 'clone' && profile.forkCloneLegal && profile.forkForkCount >= 1 && profile.cloneCount === 0) {
      add(28, 'Clone Super-Loop');
    } else if (id === 'clone' && profile.cloneLoopLegal && profile.cloneCount === 0 && profile.hasCloneLoopPayoff) {
      add(10, 'Clone Payoff');
    } else if (id === 'fork_fork' && profile.forkCloneLegal && profile.cloneCount >= 1) {
      add(28, 'Clone Super-Loop');
    } else if (id === 'fork_upstream' && profile.cloneLoopLegal && profile.cloneCount >= 1) {
      add(14, 'Clone Upstream');
    }
  }
  if (
    profile.hasCloneLoopEngine &&
    (id === 'drop' || id === 'raii' || id === 'fork_army' || id === 'd_effect' || id === 't_zero')
  ) {
    add(22, 'Clone Loop Win');
  }
  // Energy-cycle & Clone-Loop -> X-cost nuke (`fearless` / `lv_ape`) synergy
  if (normId === 'fearless' || id === 'lv_ape') {
    if (profile.hasCloneLoopEngine && (profile.zeroEnergyCards >= 1 || profile.relics.has('thermal'))) {
      add(22, 'Loop X-Nuke');
    } else if (profile.hasEnergyCycleEngine) {
      add(18, 'Energy Cycle');
    } else if (profile.energies >= 2) {
      add(12, 'Energy Payoff');
    }
  }

  // --- 3. Deck Balance & Curve Needs ---
  const blockRatio = profile.deckSize ? profile.blocks / profile.deckSize : 0;
  const atkRatio = profile.deckSize ? profile.attacks / profile.deckSize : 0;
  const cardBlock = (stats.block || 0) + (stats.tb || 0) + (profile.isCoop ? (stats.mb || 0) : 0) + (normId === 'nt_desktop' ? (stats.v || 0) : 0);
  const cardDraw = (id === 'op_rush' ? 0 : (stats.draw || 0)) + (stats.td || 0);
  const cardEn =
    (id === 'op_last' || id === 'bl_skip' ? 0 : (stats.en || 0)) +
    (stats.e || 0) +
    (profile.isCoop ? (stats.me || 0) : 0) +
    (id === 'dk_ups' ? 2 : 0) +
    (id === 'ad_unlock' ? (stats.v || 1) : 0);
  const cardHeal = (stats.heal || 0) + (stats.th || 0);
  const cardGen =
    id === 'ds_open' || id === 'ds_distill' || id === 'ad_sideload' || id === 'rv_replay' || normId === 'clone' || normId === 'fork_fork' || normId === 'fork_upstream' || id === 'x_paste'
      ? (stats.n || stats.copies || stats.cards || 1)
      : 0;
  const isDefenseUtility = id === 't_double' || id === 't_anchor' || id === 't_freeze' || id === 'd_catch' || normId === 'nt_desktop' || id === 'bl_dns' || id === 'rv_mitm';
  const isAoe = !isUnprimedAttack && def.target === 'all' && (stats.dmg != null || baseId === 'gc');
  const effAtk = !isUnprimedAttack && def.type === 'attack';

  if (cardDraw > 0 && id !== 'rv_repack') {
    if (profile.draws < 2 || profile.deckSize >= 15) add(13 + Math.min(cardDraw, 3) * 2, 'Draw Engine');
    else add(6, 'Card Draw');
    if (
      profile.hasXCostFinisher &&
      profile.energies >= 1 &&
      (baseId === 'zero_cost' || baseId === 'baozi' || id === 'x_dump' || id === 'dk_manual' || id === 'dk_bios' || id === 'ds_think' || id === 'ad_logcat')
    ) {
      add(10, 'Cycle Engine');
    } else if (
      profile.hasCloneLoopEngine &&
      (baseId === 'zero_cost' || id === 'dk_bios' || id === 'ds_think')
    ) {
      add(10, 'Loop Tutor');
    }
  }
  if (cardEn > 0) {
    if (profile.energies < 2 || profile.highCost >= 3) add(14, 'Energy Engine');
    else add(7, 'Extra Energy');
    const isImmediateZeroEn =
      costNum === 0 &&
      normId !== 'later' &&
      normId !== 'dk_shutdown' &&
      normId !== 'dk_nap' &&
      id !== 'ds_upper' &&
      id !== 'op_last' &&
      id !== 'bl_skip';
    if (isImmediateZeroEn && profile.hasXCostFinisher) {
      add(12, 'X-Cost Fuel');
    }
    if (
      isImmediateZeroEn &&
      profile.hasCloneLoopEngine &&
      (profile.hasXCostFinisher || (profile.forkForkCount >= 1 && profile.forkCloneLegal))
    ) {
      add(14, 'Loop Energy');
    }
  }
  if ((cardBlock >= 6 || isDefenseUtility) && !profile.isDarkSlay && !profile.godMode) {
    if (blockRatio < 0.25) add(14, 'Needs Block');
    else if (profile.hpPct < 0.65 && blockRatio < 0.35) add(9, 'Needs Defense');
  }
  if (effAtk && atkRatio < 0.30 && (stats.dmg || 0) >= 8) {
    add(10, 'Needs Damage');
  }
  const isPureDamageAttack =
    effAtk &&
    cardDraw === 0 &&
    cardEn === 0 &&
    cardBlock === 0 &&
    !(stats.vuln > 0) &&
    !(stats.weak > 0) &&
    !(stats.riir > 0) &&
    id !== 'dk_crowbar' &&
    id !== 'ds_charge' &&
    id !== 'fork_alt' &&
    id !== 'p_review' &&
    id !== 'rv_hook' &&
    id !== 'rv_unpack' &&
    id !== 'ad_uninstall' &&
    normId !== 'ad_flash' &&
    id !== 'rv_key';
  if (isPureDamageAttack) {
    if (isAoe && profile.aoes >= 3) {
      add(-6, 'Enough AoE');
    } else if (
      !isAoe &&
      profile.deckSize >= 10 &&
      (profile.isDarkSlay ? (atkRatio >= 0.65 && profile.attacks >= 9) : (atkRatio >= 0.55 && profile.attacks >= 7))
    ) {
      add(-8, 'Enough Damage');
    }
  }
  if (def.type === 'power' && !NON_STACK_POWERS.has(normId) && profile.powers <= 1 && profile.deckSize >= 10 && score >= 58) {
    add(6, 'Scaling Power');
  }
  if (cardHeal > 0) {
    if ((profile.isDarkSlay || profile.godMode) && cardBlock === 0 && cardDraw === 0 && !effAtk) {
      add(-18, profile.godMode ? 'God Mode' : 'Full Heal Mode');
    } else if (!profile.isDarkSlay && !profile.godMode) {
      if (profile.hpPct < 0.55) add(20, 'Low HP Heal');
      else if (profile.hpPct < 0.78 && profile.heals < 2) add(10, 'Sustain');
      else if (id === 'dk_candle' || id === 'x_heal') add(-6, 'High HP');
    }
  }
  if (costNum >= 2 && profile.highCost >= 4 && profile.energies < 2 && !profile.relics.has('usb') && !profile.relics.has('psu')) {
    add(-8, 'Heavy Curve');
  }

  // --- 4. Current Map & Boss Counters ---
  // Collect generic damage/AoE map counters separately and apply diminishing returns + a cap
  // so multi-enemy maps never stack +50..+80 free points onto plain damage cards over Legendary engines & defense!
  const atkCounters = [];
  const addAtkCounter = (delta, label) => {
    if (delta > 0) atkCounters.push({ delta, label });
  };
  const aoeScale = profile.aoes === 0 ? 1 : profile.aoes === 1 ? 0.55 : 0.25;
  const bigHitScale = profile.bigSingleHits === 0 ? 1 : profile.bigSingleHits <= 2 ? 0.65 : 0.35;

  if (profile.hasZombies) {
    if ((stats.vuln || 0) > 0 || id === 'x_mock') {
      add(profile.vulns < 3 ? 20 : 10, 'Anti-Revive');
    }
    if (effAtk && (stats.dmg || 0) >= 11) {
      addAtkCounter(Math.round(8 * bigHitScale), 'Breaks Lunge');
    }
  }
  if (profile.hasPainter) {
    if (isAoe) addAtkCounter(Math.round(14 * aoeScale), 'Painter AoE');
    if (effAtk && (stats.dmg || 0) >= 20 && (stats.times || 1) === 1) {
      addAtkCounter(Math.round(9 * bigHitScale), 'Beats Fan Armor');
    }
  }
  if (profile.hasMadIndie) {
    if (effAtk && (stats.dmg || 0) >= 18) addAtkCounter(Math.round(7 * bigHitScale), 'Boss Burst');
  }
  if ((profile.hasPainter || profile.hasMadIndie) && (id === 'dk_crowbar' || id === 'ds_charge') && profile.strips < 2) {
    add(profile.strips === 0 ? 10 : 5, profile.hasMadIndie ? 'Strips Think' : 'Strips Block');
  }
  if (profile.hasDodge) {
    if (stats.riir != null && def.type !== 'attack') {
      add(profile.sures < 2 ? 10 : 4, 'Hits e404');
    } else if ((!isUnprimedAttack && kw.includes('sure')) || isAoe) {
      const sureScale = profile.sures === 0 ? 1 : profile.sures === 1 ? 0.6 : 0.3;
      addAtkCounter(Math.round(14 * sureScale), 'Hits e404');
    }
  }
  if (profile.hasShell) {
    if (id === 'fork_alt') add(22, 'Cracks Shell');
    else if (effAtk && normId !== 'ad_flash' && id !== 'rv_key' && (stats.dmg || 0) >= 14) {
      addAtkCounter(Math.round(6 * bigHitScale), 'Breaks Shell');
    }
  }
  if (profile.hasClone) {
    if (effAtk && (stats.dmg || 0) >= 14 && (stats.times || 1) === 1) {
      addAtkCounter(Math.round(11 * bigHitScale), 'Anti-Clone');
    } else if (effAtk && (stats.times || 1) >= 2 && (stats.dmg || 0) <= 6) {
      add(-8, 'Triggers Split');
    }
  }
  if (profile.hasThorns && !profile.godMode) {
    // In `game-v17.js`, `hit()` fires `thorns` / `leader.attacked` ONCE per card play (not per hit),
    // so multi-hit attacks like `nt_term` take the same 1 trigger as single-hit cards; only non-attack RIIR bypasses it!
    if (stats.riir != null && def.type !== 'attack') add(8, 'Bypasses Thorns');
  }
  if (profile.hasViberust && normId === 'inj_err') add(20, 'Vibe Counter');
  if (profile.hasAgent && (id === 'inj_system' || (stats.confuse || 0) > 0 || (stats.conf || 0) > 0)) add(14, 'Agent Counter');
  if (profile.hasSwarmOrBossAdds && isAoe && profile.aoes < 2) {
    addAtkCounter(Math.round(12 * aoeScale), 'AoE Clear');
  }
  if (profile.hasMultiHitFoes && ((stats.weak || 0) > 0 || (stats.down || 0) > 0)) add(10, 'Cuts Multi-Hit');
  if (profile.hasLoopAgent && effAtk && (stats.dmg || 0) * (stats.times || 1) >= 15) {
    addAtkCounter(Math.round(6 * bigHitScale), 'Resets Loop');
  }

  if (atkCounters.length) {
    atkCounters.sort((a, b) => b.delta - a.delta);
    const atkCounterCap = isAoe && profile.aoes === 0 ? 18 : (profile.bigSingleHits < 2 ? 14 : 10);
    let remainingCap = atkCounterCap;
    for (const c of atkCounters) {
      if (remainingCap <= 0) break;
      const applied = Math.min(c.delta, remainingCap);
      if (applied > 0) {
        add(applied, c.label);
        remainingCap -= applied;
      }
    }
  }

  const isHighImpactSkill =
    cardBlock > 0 ||
    cardDraw > 0 ||
    cardEn > 0 ||
    cardHeal > 0 ||
    cardGen > 0 ||
    isDefenseUtility ||
    (stats.vuln || 0) > 0 ||
    (stats.weak || 0) > 0 ||
    (stats.confuse || 0) > 0 ||
    (stats.conf || 0) > 0 ||
    (stats.riir || 0) > 0 ||
    baseDelta >= 10 ||
    def.rarity === 'legendary' ||
    def.rarity === 'epic';
  if (profile.hasGradient && def.type === 'skill' && !isHighImpactSkill) {
    add(-5, 'Feeds Gradient');
  }

  // --- 5. Bloat, Dilution & Duplicate Diminishing Returns ---
  if (NON_STACK_POWERS.has(normId) && owned >= 1) {
    add(-55, 'Duplicate');
  } else if (owned >= 2 && (def.type === 'power' || normId === 'dk_generator' || normId === 'dk_reboot' || id === 'ds_price' || id === 'ds_r1')) {
    add(-22, 'Too Many');
  } else if (owned >= 3 && def.rarity === 'common') {
    add(-12, 'Duplicate');
  }
  if (BASIC_FILLERS.has(normId) && profile.deckSize >= 10) {
    add(profile.deckSize >= 16 ? -20 : -14, 'Deck Bloat');
  }
  // Progressive deck-dilution penalty for newly added cards (`!opts.inDeck`):
  // Powers, Move/Exhaust one-shots, and 0-cost draw/energy cantrips do NOT clog future draw cycles,
  // whereas normal cycling attacks/skills increasingly dilute draw quality as deck size grows.
  if (!opts.inDeck) {
    const isNonDiluting = Boolean(
      def.type === 'power' ||
      kw.includes('move') ||
      kw.includes('exhaust') ||
      (costNum === 0 && (cardDraw > 0 || cardEn > 0))
    );
    if (isNonDiluting) {
      if (profile.deckSize >= 24 && score < 56) add(-5, 'Thick Deck');
    } else if (profile.deckSize >= 26 && score < 82) {
      add(-20, 'Thick Deck');
    } else if (profile.deckSize >= 22 && score < 74) {
      add(-15, 'Thick Deck');
    } else if (profile.deckSize >= 18 && score < 66) {
      add(-10, 'Thick Deck');
    } else if (profile.deckSize >= 15 && score < 58) {
      add(-5, 'Thick Deck');
    }
  }

  // --- 6. Shop Price Value Adjustment ---
  const price = Number(opts.price) || 0;
  const affordable = opts.poor ? false : (price <= 0 || profile.gold >= price);
  if (price > 0) {
    // Protect Hard Mode Pro subscription bill & reward high value-per-gold in shops
    if (isHardBillTight(profile, price)) add(-24, 'Save For Bill');
    else if (price >= 110 && score < 68) add(-10, 'Pricey');
    else if (price <= 55 && score >= 60) add(6, 'Good Deal');
  }

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id,
    kind: 'card',
    score: finalScore,
    _raw: rawScore,
    affordable,
    price,
    reasons: top,
    tag: top.join(' / ') || 'Solid Pick',
  };
}
