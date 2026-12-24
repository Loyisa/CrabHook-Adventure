// Context-aware Card & Relic Pick Advisor scoring engine.
// Scores candidates (0..100) using current deck archetype/curve, relics, HP/light/gold, and alive map foes.

import { isJunkCard } from '../hooks.js';
import { analyzeRunProfile } from './profile.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const compressHigh = v => (v <= 85 ? v : 85 + (v - 85) * 0.45);

const RARITY_BASE = {
  common: 42,
  uncommon: 53,
  rare: 63,
  epic: 70,
  legendary: 76,
  dirty: 66,
  short: 68,
  special: 78,
  token: 40,
  junk: 2,
};

// Intrinsic power adjustments for known standout staples vs low-impact fillers
const CARD_POWER_DELTA = {
  // Neutral / Ch1 staples
  macro: 18,
  zero_cost: 16,
  later: 8,
  static_life: 14,
  consensus: 12,
  martyr: 8,
  deprecated: 10,
  k_deprecated: 10,
  turbofish: 9,
  k_turbofish: 9,
  rfc: 10,
  move_heavy: 9,
  k_move_heavy: 9,
  fearless: 11,
  asm: 12,
  clone: 15,
  baozi: 10,
  coffee: 12,
  k_coffee: 12,
  println: -14,
  borrowck: -14,
  // Hard Mode AI staples
  x_token: 16,
  x_mock: 14,
  x_paste: 13,
  x_dump: 12,
  x_jit: 11,
  x_all: 11,
  x_rewrite: 11,
  x_wall: 10,
  x_free: 10,
  x_leech: 10,
  x_runs: 10,
  x_heal: 9,
  x_loop: 9,
  x_blame: 8,
  x_hit: -12,
  x_def: -12,
  x_reset: -8,
  // Ch2 staples
  hand_offline: 17,
  hand_masterpiece: 14,
  hand_kata: 10,
  hand_artisan: 12,
  hand_comment: 12,
  fork_fork: 17,
  fork_upstream: 15,
  fork_alt: 12,
  fork_army: 11,
  fork_community: 12,
  fork_pr: 9,
  fork_mirror: 9,
  inj_system: 18,
  inj_roleplay: 11,
  inj_ignore: 10,
  inj_dan: 10,
  inj_tokens: 13,
  inj_chain: 11,
  inj_err: 8,
  tab_agent: 14,
  tab_copilot: 14,
  tab_accept: 13,
  tab_prompt: 11,
  tab_vibe: 10,
  s_audit: 16,
  s_plug: 14,
  s_report: 12,
  s_lawsuit: 12,
  // Dark Mode `dk_*`
  dk_bios: 22,
  dk_paper: 16,
  dk_ups: 14,
  dk_manual: 15,
  dk_strobe: 14,
  dk_torch: 14,
  dk_medkit: 13,
  dk_shutdown: 12,
  dk_bandage: 9,
  dk_frisk: 10,
  dk_highbeam: 10,
  dk_crowbar: 10,
  dk_kr: 11,
  dk_unplug: 9,
  dk_extinguisher: 10,
  dk_tape: 8,
  dk_brick: 7,
  dk_soda: 10,
  dk_bun: 7,
  dk_nap: 8,
  dk_baidu: -14,
  dk_water: -14,
  dk_oldpost: -6,
  dk_reboot: -4,
  // Original Dark Mode (`dark0` / `run.dark.raw`) `dk0_*` adjustments
  dk0_torch: 11,
  dk0_strobe: 6,
  dk0_highbeam: 7,
  dk0_generator: 2,
  dk0_reboot: -10,
  // DeepSeek NG+ `ds_*`
  ds_think: 20,
  ds_price: 18,
  ds_r1: 18,
  ds_roar: 16,
  ds_open: 15,
  ds_distill: 14,
  ds_charge: 14,
  ds_moe: 13,
  ds_slam: 12,
  ds_throw: 11,
  ds_combo: 11,
  ds_upper: 10,
  ds_kick: 10,
  ds_flykick: 9,
  ds_chan: 8,
  ds_punch: 4,
  ds_busy: 2,
  // Co-op Tank `t_*` & Priest `p_*` staples
  t_zero: 18,
  t_switch: 16,
  t_double: 15,
  t_anchor: 14,
  t_freeze: 14,
  t_keep: 13,
  t_plate: 13,
  t_share: 12,
  t_check: 12,
  t_full: 11,
  t_breaker: 10,
  t_rock: 10,
  t_spike: 10,
  t_cover: 8,
  t_slam: 10,
  t_punch: 8,
  t_retry: 8,
  p_deploy: 18,
  p_restore: 16,
  p_merge: 15,
  p_lts: 14,
  p_canary: 14,
  p_pair: 14,
  p_power: 13,
  p_limit: 12,
  p_rolling: 12,
  p_shared: 11,
  p_undo: 11,
  p_review: 10,
  p_suite: 10,
  p_light: 9,
  p_degrade: 9,
  p_ward: 8,
  p_patch: 7,
  // Chapter 3 (`fc_*` check, `lv_*` lever, `st_*` stake, `lq_*` pool) staples
  st_genesis: 22,
  fc_debunk: 18,
  fc_retract: 17,
  fc_proof: 16,
  st_diamond: 16,
  st_halving: 15,
  lv_perp: 16,
  lv_whale: 15,
  lv_100x: 13,
  lq_51: 14,
  lq_farm: 14,
  lq_run: 14,
  fc_unplug: 14,
  fc_audit: 14,
  fc_chain: 14,
  fc_note: 13,
  fc_archive: 13,
  fc_live: 12,
  fc_source: 11,
  fc_paper: 11,
  fc_seen: 10,
  fc_report: 11,
  fc_image: 10,
  fc_time: 10,
  fc_bait: 9,
  fc_mute: 9,
  lv_force: 12,
  lv_margin: 12,
  lv_stop: 11,
  lv_hedge: 10,
  lv_long: 10,
  lv_short: 10,
  lv_ape: 10,
  lq_flash: 12,
  lq_add: 12,
  lq_amm: 11,
  lq_drain: 11,
  lq_burn: 11,
  lq_swap: 11,
  lq_arb: 10,
  st_airdrop: 13,
  st_multisig: 12,
  st_node: 12,
  st_mine: 11,
  st_cold: 11,
  st_stake: 10,
  st_hodl: 10,
  st_dip: 8,
  bankrupt: 12,
  // Chapter 3 Hard Mode (`ops`: kill / blood / shade)
  op_order: 17,
  op_four: 18,
  op_reap: 16,
  op_focus: 16,
  op_twin: 16,
  op_pain: 13,
  op_tempo: 15,
  op_adren: 13,
  op_sleeve: 15,
  op_scout: 14,
  op_leech: 12,
  op_ghost: 14,
  op_breath: 13,
  op_chain: 13,
  op_pop: 13,
  op_last: 10,
  op_rush: 12,
  op_exec: 12,
  op_back: 12,
  op_vein: 12,
  op_share: 10,
  op_smoke: 12,
  op_mark: 11,
  op_quiet: 11,
  op_heavy: 11,
  op_wire: 10,
  op_fan: 10,
  op_double: 10,
  op_dip: 10,
  op_both: 10,
  op_drink: 10,
  op_throw: 9,
  op_cut: 8,
  op_stab: -14,
  op_duck: -12,
};

const NON_STACK_POWERS = new Set(['static_life', 'x_runs', 'hand_artisan', 't_anchor', 'p_shared', 'st_diamond', 'op_four']);
const BASIC_FILLERS = new Set(['println', 'borrowck', 'dk_baidu', 'dk_water', 'dk0_baidu', 'dk0_water', 'x_hit', 'x_def', 'op_stab', 'op_duck']);

function createReasonTracker() {
  const list = [];
  const add = (delta, label) => {
    if (!delta) return;
    if (label) list.push({ delta, label });
  };
  const topReasons = (max = 2) => {
    const pos = list.filter(x => x.delta > 0).sort((a, b) => b.delta - a.delta);
    const neg = list.filter(x => x.delta < 0).sort((a, b) => a.delta - b.delta);
    const out = [];
    const seen = new Set();
    const pick = arr => {
      for (const x of arr) {
        if (out.length >= max) break;
        if (!seen.has(x.label)) { seen.add(x.label); out.push(x.label); }
      }
    };
    if (pos.length && (!neg.length || pos[0].delta >= Math.abs(neg[0].delta) * 0.75)) {
      pick(pos);
      if (out.length < max && neg.length && Math.abs(neg[0].delta) >= 16) pick(neg);
    } else {
      pick(neg);
      if (out.length < max) pick(pos);
    }
    return out;
  };
  return { add, topReasons };
}

const BUG_PENALTIES = {
  halt: [-24, 'Halt Bug'],
  rm: [-22, 'Deletes Deck'],
  blood: [-16, 'Blood Bug'],
  forget: [-14, 'Forget Bug'],
  slow: [-14, 'Slow Bug'],
  json: [-12, 'Delayed Bug'],
  owe: [-12, '-1E Bug'],
  bloat: [-10, 'Cost Bloat'],
  n2: [-9, 'N2 Cost Bug'],
  praise: [-9, 'Buffs Foe'],
  patch: [-9, 'Shields Foe'],
  customs: [-8, 'Hand Penalty'],
  vuln: [-8, 'Self Vuln'],
  limit: [-8, 'Self Weak'],
  sorry: [-8, 'Adds Junk'],
  api: [-8, 'Adds Junk'],
  deps: [-8, 'Adds Junk'],
  smoke: [-8, 'Adds Junk'],
  token: [-6, 'Costs Gold'],
  patch2: [-4, 'Minor Bug'],
};

const BUG_BOOST = {
  blood: 1.35,
  vuln: 1.35,
  limit: 1.35,
  json: 1.3,
  customs: 1.2,
  n2: 1.2,
  halt: 1.5,
  rm: 1.25,
};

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
      if (price <= 40) score += 4;
      else if (price >= 95) score -= 12;
    }
    const rawScore = Math.round(score);
    return {
      id,
      kind: 'card',
      score: clamp(rawScore, 1, 99),
      _raw: rawScore,
      affordable,
      price,
      reasons: [tag],
      tag,
    };
  }

  const baseId = def.pic || def.id;
  const normId = id.startsWith('dk0_') ? 'dk_' + id.slice(4) : id;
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
      if (profile.hand >= 4 && !profile.idCounts.has('hand_artisan') && id !== 'tab_reject') {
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
    if (id === 'fc_paper' || id === 'fc_chain' || id === 'fc_source' || id === 'fc_retract' || id === 'fc_note') {
      if (profile.hasCh3FakeMakers || profile.hasCh3DebunkBoss) {
        add(profile.debunks < 3 ? 16 : 8, profile.hasCh3DebunkBoss ? 'Counters Boss' : 'Debunks Fake');
      }
      if (profile.relics.has('explorer') || profile.relics.has('stamp')) add(8, 'Debunk Relic');
    } else if (id === 'fc_live' || id === 'fc_proof' || id === 'fc_time' || id === 'fc_archive' || id === 'fc_debunk') {
      if (profile.debunks >= 2 || profile.checkCards >= 3) add(15, 'Debunk Payoff');
      else if (profile.debunks === 0 && !profile.isCh3) add(-14, 'No Debunk');
    } else if (id === 'fc_seen' && profile.hasCh3FakeMakers) {
      add(10, 'Stops Panic');
    }
  }
  if (def.school === 'lever') {
    if (profile.isCh3) {
      if (id === 'lv_stop' || id === 'lv_whale' || id === 'lv_perp' || id === 'lv_100x') {
        add(profile.leverCards >= 2 || profile.relics.has('whitepaper') ? 12 : 6, 'Lever Engine');
      } else if (profile.leverCards >= 2 || profile.relics.has('whitepaper')) {
        add(8, 'Lever Synergy');
      }
    } else if (id === 'lv_stop' || id === 'lv_100x' || id === 'lv_perp') {
      add(-28, 'Ch3 Lever Only');
    }
  }
  if (def.school === 'pool') {
    if (id === 'lq_run' || id === 'lq_arb') {
      if (profile.liqSources >= 2) add(14, 'Liq Payoff');
      else if (profile.liqSources === 0) add(-8, 'Low Liquidity');
    } else if (id === 'lq_add' || id === 'lq_farm' || id === 'lq_drain' || id === 'lq_51' || id === 'lq_burn') {
      if (profile.poolCards >= 2 || profile.multiHits >= 2) add(12, 'Liq Scaling');
      else add(6, '+Liquidity');
    }
  }
  if (def.school === 'stake') {
    if (id === 'st_diamond' && (profile.idCounts.has('st_hodl') || profile.highCost >= 3)) add(14, 'Retains Hand');
    if (id === 'st_hodl' && profile.idCounts.has('st_diamond')) add(12, 'Diamond HODL');
    if (id === 'st_halving' && profile.aliveBossCount >= 1) add(14, 'Boss Half-HP');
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
    ((stats.times || 1) >= 2 || id === 'hand_kata' || id === 'fork_army' || id === 'fearless' || id === 'p_suite')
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
      if (!profile.godMode && profile.hpPct < 0.48 && profile.heals < 1 && (id === 'op_both' || id === 'op_share' || id === 'op_vein')) {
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
    const boostMul = bugs.reduce((m, bk) => m * (BUG_BOOST[bk] || 1), 1);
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
  if (profile.relics.has('rgb') && (stats.times || 1) >= 3 && stats.dmg != null) add(10, 'RGB Multi-Hit');
  if ((profile.relics.has('usb') || profile.relics.has('lambda')) && costNum >= 2) add(10, '2E+ Relic');
  if ((profile.relics.has('dongle') || profile.relics.has('thermal')) && costNum === 0) add(9, '0-Cost Engine');
  if (profile.relics.has('gpl') && (id === 'ds_open' || id === 'ds_distill' || id === 'clone' || id === 'fork_fork' || id === 'fork_upstream' || id === 'fork_star')) {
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

  // --- 3. Deck Balance & Curve Needs ---
  const blockRatio = profile.deckSize ? profile.blocks / profile.deckSize : 0;
  const atkRatio = profile.deckSize ? profile.attacks / profile.deckSize : 0;
  const cardBlock = (stats.block || 0) + (stats.tb || 0) + (profile.isCoop ? (stats.mb || 0) : 0);
  const cardDraw = (id === 'op_rush' ? 0 : (stats.draw || 0)) + (stats.td || 0);
  const cardEn = (id === 'op_last' ? 0 : (stats.en || 0)) + (stats.e || 0) + (profile.isCoop ? (stats.me || 0) : 0) + (id === 'dk_ups' ? 2 : 0);
  const cardHeal = (stats.heal || 0) + (stats.th || 0);
  const cardGen =
    id === 'ds_open' || id === 'ds_distill' || id === 'clone' || id === 'fork_fork' || id === 'fork_upstream' || id === 'x_paste'
      ? (stats.n || stats.copies || 1)
      : 0;
  const isDefenseUtility = id === 't_double' || id === 't_anchor' || id === 't_freeze' || id === 'd_catch';
  const isAoe = !isUnprimedAttack && def.target === 'all' && (stats.dmg != null || baseId === 'gc');
  const effAtk = !isUnprimedAttack && def.type === 'attack';

  if (cardDraw > 0) {
    if (profile.draws < 2 || profile.deckSize >= 15) add(13 + Math.min(cardDraw, 3) * 2, 'Draw Engine');
    else add(6, 'Card Draw');
  }
  if (cardEn > 0) {
    if (profile.energies < 2 || profile.highCost >= 3) add(14, 'Energy Engine');
    else add(7, 'Extra Energy');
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
    id !== 'p_review';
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
  if (def.type === 'power' && !NON_STACK_POWERS.has(id) && profile.powers <= 1 && profile.deckSize >= 10 && score >= 58) {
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
    else if (effAtk && (stats.dmg || 0) >= 14) addAtkCounter(Math.round(6 * bigHitScale), 'Breaks Shell');
  }
  if (profile.hasClone) {
    if (effAtk && (stats.dmg || 0) >= 14 && (stats.times || 1) === 1) {
      addAtkCounter(Math.round(11 * bigHitScale), 'Anti-Clone');
    } else if (effAtk && (stats.times || 1) >= 2 && (stats.dmg || 0) <= 6) {
      add(-8, 'Triggers Split');
    }
  }
  if (profile.hasThorns && !profile.godMode) {
    if (effAtk && (stats.times || 1) >= 3 && (stats.dmg || 0) <= 6) add(-12, 'Eats Thorns');
    if (stats.riir != null && def.type !== 'attack') add(8, 'Bypasses Thorns');
  }
  if (profile.hasViberust && id === 'inj_err') add(20, 'Vibe Counter');
  if (profile.hasAgent && (id === 'inj_system' || (stats.confuse || 0) > 0)) add(14, 'Agent Counter');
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
    (stats.riir || 0) > 0 ||
    baseDelta >= 10 ||
    def.rarity === 'legendary' ||
    def.rarity === 'epic';
  if (profile.hasGradient && def.type === 'skill' && !isHighImpactSkill) {
    add(-5, 'Feeds Gradient');
  }

  // --- 5. Bloat & Duplicate Diminishing Returns ---
  if (NON_STACK_POWERS.has(id) && owned >= 1) {
    add(-55, 'Duplicate');
  } else if (owned >= 2 && (def.type === 'power' || normId === 'dk_generator' || normId === 'dk_reboot' || id === 'ds_price' || id === 'ds_r1')) {
    add(-22, 'Too Many');
  } else if (owned >= 3 && def.rarity === 'common') {
    add(-12, 'Duplicate');
  }
  if (BASIC_FILLERS.has(id) && profile.deckSize >= 12) {
    add(-14, 'Deck Bloat');
  }
  if (profile.deckSize >= 22 && score < 62) {
    add(-8, 'Thick Deck');
  }

  // --- 6. Shop Price Value Adjustment ---
  const price = Number(opts.price) || 0;
  const affordable = opts.poor ? false : (price <= 0 || profile.gold >= price);
  if (price > 0) {
    // Reward high value-per-gold in shops
    if (price >= 110 && score < 68) add(-10, 'Pricey');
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

const RELIC_BASE = {
  // S-tier engines
  ssd: 84,
  psu: 80,
  one_index: 78,
  bodhi: 78,
  rgb: 76,
  usb: 76,
  major: 82,
  deepseek: 84,
  // Strong A-tier
  cooler: 72,
  legacy: 72,
  firewall: 70,
  chair: 72,
  weekly: 70,
  backup: 72,
  badge: 72,
  standing: 70,
  dongle: 70,
  lambda: 68,
  coroutine: 68,
  gitignore: 68,
  keyboard: 68,
  intern: 66,
  monitor: 66,
  bonus: 65,
  // Situational / archetype
  plush: 64,
  headphone: 62,
  thermal: 64,
  coredump: 60,
  manifesto: 60,
  bucket: 46,
  duck: 72,
  offline_doc: 68,
  gpl: 66,
  jailbook: 70,
  copilot: 70,
  ds_harness: 60,
  // Chapter 3 relics
  oracle: 80,
  jvm: 78,
  ledger: 80,
  whitepaper: 78,
  explorer: 82,
  crawler: 76,
  adblock: 74,
  foil: 64,
  stamp: 74,
  seed: 82,
  pizza: 70,
  fish: 62,
  star: 5,
};

export function scoreRelicPick(relicId, profile, S, opts = {}) {
  const { RELICS } = S;
  if (!relicId || (RELICS && !RELICS[relicId])) {
    return { id: relicId || 'unknown', kind: 'relic', score: 0, reasons: ['Unknown'], tag: 'Unknown' };
  }
  if (profile.relics.has(relicId) && relicId !== 'major') {
    return { id: relicId, kind: 'relic', score: 1, affordable: true, price: opts.price || 0, reasons: ['Owned'], tag: 'Owned' };
  }

  const reasons = createReasonTracker();
  let score = RELIC_BASE[relicId] ?? 58;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  switch (relicId) {
    case 'ssd':
      if (profile.deckSize >= 14) add(10, 'Draw Every Turn');
      else add(6, 'Core Draw');
      break;
    case 'psu':
      if (profile.highCost >= 3 || profile.powers >= 2) add(12, 'Turn-1 Setup');
      else add(6, 'Turn-1 Energy');
      break;
    case 'one_index':
      if (profile.deckSize >= 15 || profile.powers >= 2) add(10, 'Fast Opener');
      else add(6, 'Turn-1 Draw');
      break;
    case 'bodhi':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else {
        add(profile.blocks / Math.max(1, profile.deckSize) < 0.25 ? 12 : 6, 'Free Block');
        if (profile.playerClass === 'tank') add(10, 'Tank Block');
      }
      break;
    case 'legacy':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else {
        add(profile.blocks / Math.max(1, profile.deckSize) < 0.25 ? 12 : 6, '+4 Block/Turn');
        if (profile.playerClass === 'tank') add(10, 'Tank Block');
      }
      break;
    case 'rgb':
      if (profile.multiHits >= 2) add(16, 'Multi-Hit +2');
      else if (profile.attacks >= 5) add(8, '+2 All Hits');
      else add(2, '+2 All Hits');
      break;
    case 'major':
      add(profile.isLoop ? 14 : 8, 'Perm Scaling');
      break;
    case 'usb':
      if (profile.highCost >= 3) add(16, 'Free 2E+ Card');
      else if (profile.highCost === 0) add(-24, 'No 2E+ Cards');
      break;
    case 'lambda':
      if (profile.highCost >= 3) add(16, '2E+ Block');
      else if (profile.highCost === 0) add(-24, 'No 2E+ Cards');
      if (profile.playerClass === 'tank' && profile.highCost >= 2) add(8, 'Tank Block');
      break;
    case 'cooler':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.isDarkSlay) add(-8, 'Full Heal Mode');
      else if (profile.hasMultiHitFoes) add(22, 'Cuts Multi-Hit');
      else add(6, '-1 Per Hit');
      break;
    case 'gitignore':
      if (profile.noJunk) add(-40, 'No Junk On');
      else if (profile.hasJunkMakers || profile.unsafe >= 2) add(22, 'Blocks Junk');
      else add(-6, 'Few Junk Foes');
      break;
    case 'bucket':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.unsafe >= 3 || profile.loopRule === 'leak') add(32, 'Unsafe Immunity');
      else if (profile.unsafe >= 1) add(14, 'Saves Leak HP');
      else add(-26, 'No Leakmem');
      break;
    case 'headphone':
      if (profile.hasWeakMakers) add(18, 'Blocks Weak');
      else if (profile.attacks >= 6) add(6, 'Protects Dmg');
      else add(2, 'Weak Immune');
      break;
    case 'keyboard':
      if (profile.multiHits >= 2) add(18, 'Multi-Hit +8');
      else if (profile.attacks >= 4) add(6, 'Burst Opener');
      else add(2, 'Burst Opener');
      break;
    case 'manifesto':
      if (profile.riir >= 2 || profile.benchCount >= 1) add(24, 'RIIR Core');
      else if (profile.hasDodge) add(14, 'Hits e404');
      else add(4, 'Free DoT');
      break;
    case 'badge':
      if (profile.hasZombies) add(22, 'T1 Anti-Revive');
      else if (profile.isCoop) add(18, 'Team 1.5x Vuln');
      else if (profile.idCounts.has('op_pop')) add(16, 'Pop Vuln Synergy');
      else if (profile.attacks >= 5) add(10, 'T1 1.5x Burst');
      else add(3, 'T1 1.5x Vuln');
      break;
    case 'weekly':
    case 'chair':
      if (profile.godMode || profile.isDarkSlay) add(-30, 'Full Heal Mode');
      else if (profile.hpPct < 0.65) add(20, 'Low HP Sustain');
      else if (profile.earlyGame || profile.isHard || profile.isDark || profile.isOps) add(12, 'Run Sustain');
      break;
    case 'plush':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.hpPct < 0.65) add(14, '+10 MaxHP');
      else add(6, '+10 HP');
      break;
    case 'backup':
    case 'fish':
      if (profile.godMode) add(-35, 'God Mode');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.hpPct < 0.5 || profile.isHard || profile.isDark || profile.isOps) add(16, 'Cheat Death');
      else add(6, 'Safety Net');
      break;
    case 'firewall':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.blocks / Math.max(1, profile.deckSize) < 0.25) add(16, 'Free 6 Block');
      else add(6, 'Passive Block');
      if (!profile.godMode && !profile.isDarkSlay && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'coroutine':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.energies >= 2 || profile.zeroCost >= 3) add(14, 'Spare E -> Block');
      else add(6, 'Fallback Block');
      if (!profile.godMode && !profile.isDarkSlay && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'dongle':
      if (profile.isDarkSlay) add(-10, 'Full Heal Mode');
      else if (profile.zeroCost >= 3 || profile.draws >= 2) add(14, '3-Card Block');
      else add(5, 'Tempo Block');
      if (!profile.isDarkSlay && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'thermal':
      if (profile.hasCloneLoopEngine) add(24, 'Clone Loop Win');
      else if (profile.zeroCost >= 3 || profile.draws >= 3) add(14, 'Spam -> Energy');
      else if (profile.cloneCount >= 1) add(8, 'Clone Setup');
      else add(4, 'Long-Fight E');
      break;
    case 'standing':
      add(profile.isLoop || profile.aliveBossCount >= 2 ? 8 : 4, 'Extra Energy');
      break;
    case 'coredump':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.unsafe >= 2 || profile.opsSelfDmg >= 2) add(18, 'Self-Dmg -> Draw');
      else add(4, 'Hurt Draw');
      break;
    case 'intern':
      if (profile.hasDodge || profile.hasSwarmOrBossAdds) add(12, 'Free 6 Ping');
      else add(6, 'Free 6 Dmg');
      break;
    case 'bonus':
      if (profile.isDark || profile.isDarkSlay) add(-50, 'No Gold Mode');
      else if (profile.earlyGame) add(18, 'Early Economy');
      else add(-18, 'Late Run');
      break;
    case 'monitor':
      if (profile.earlyGame) add(18, 'Better Drafts');
      else add(-14, 'Late Run');
      break;
    case 'gpl':
      if (profile.hasCloneLoopEngine) add(24, 'Clone Loop Win');
      else if (profile.fork >= 3 || profile.hasDeepSeek) add(22, 'Temp -> Block');
      else if (profile.cloneCount >= 1) add(8, 'Clone -> Block');
      else if (profile.fork === 0) add(-22, 'No Temp Cards');
      break;
    case 'offline_doc':
      if (profile.hand >= 3 || profile.isDark) add(20, '+2 Craft Start');
      else add(10, '+2 All Hits');
      break;
    case 'jailbook':
      if (profile.inject >= 2 || profile.idCounts.has('inj_jail')) add(20, 'Confuse Synergy');
      else if (profile.isCoop) add(16, 'Team Confuse');
      else add(10, 'T1 Confuse');
      break;
    case 'duck':
      if (profile.hasTab) add(18, 'Safe Tab');
      else add(-30, 'No Tab');
      break;
    case 'deepseek':
      if (profile.isCh2) add(12, 'Generates Cards');
      else add(-25, 'Ch2 Only');
      break;
    case 'copilot':
      add(profile.isCh2 ? 6 : 2, 'Tab Replay');
      break;
    case 'ds_harness':
      add(profile.isDarkSlay ? 8 : 2, 'DeepSeek Core');
      break;
    // Chapter 3 relics
    case 'oracle':
      add(profile.isCh3 ? 12 : 4, 'Free 0E Debunk');
      break;
    case 'jvm':
      add(profile.hasCh3FakeMakers ? 12 : 2, 'Cleanses Fakes');
      break;
    case 'ledger':
      add(profile.hasCh3FakeMakers ? 12 : -18, profile.hasCh3FakeMakers ? 'Blocks Panic' : 'Ch3 Only');
      break;
    case 'whitepaper':
      add(profile.isCh3 ? (profile.leverCards >= 2 ? 16 : 10) : -24, profile.isCh3 ? 'Free Lever' : 'Ch3 Only');
      break;
    case 'explorer':
      add(profile.debunks >= 2 ? 16 : (profile.isCh3 ? 10 : -20), profile.debunks >= 2 ? 'Debunk -> Draw' : (profile.isCh3 ? 'Check Draw' : 'Ch3 Only'));
      break;
    case 'crawler':
      add(profile.isCh3 ? (profile.relics.has('stamp') ? 16 : 10) : 6, 'T1 0E 14 Dmg');
      break;
    case 'adblock':
      add(profile.hasCh3FakeMakers && !profile.noJunk ? 12 : -18, profile.hasCh3FakeMakers ? 'Blocks 1st Fake' : 'No Fakes');
      break;
    case 'foil':
      add(profile.hasCh3FakeMakers && !profile.godMode ? 8 : -20, profile.hasCh3FakeMakers ? 'Half Panic Dmg' : 'No Panic');
      break;
    case 'stamp':
      add(profile.debunks >= 2 || profile.relics.has('crawler') ? 16 : (profile.isCh3 ? 8 : -22), '+5 Fact Dmg');
      break;
    case 'seed':
      add(profile.multiHits >= 2 || profile.poolCards >= 2 ? 14 : 8, '+1 Start Liq');
      break;
    case 'pizza':
      add(profile.godMode ? -20 : 8, '+10 MaxHP');
      break;
    case 'star':
      add(0, 'Flavor Only');
      break;
    default:
      break;
  }

  const price = Number(opts.price) || 0;
  const affordable = opts.poor ? false : (price <= 0 || profile.gold >= price);
  if (price > 0) {
    if (price >= 140 && score < 72) add(-8, 'Expensive');
    else if (price <= 80 && score >= 68) add(6, 'Great Value');
  }

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id: relicId,
    kind: 'relic',
    score: finalScore,
    _raw: rawScore,
    affordable,
    price,
    reasons: top,
    tag: top.join(' / ') || (relicId === 'star' ? 'Flavor Only' : 'Solid Relic'),
  };
}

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

  const enGain = ((n1.en || 0) + (n1.e || 0) + (n1.me || 0)) - ((n0.en || 0) + (n0.e || 0) + (n0.me || 0));
  if (enGain > 0) add(enGain * 20, `+${enGain} Energy`);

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
  if (id === 'op_four' && n1.v != null && n0.v != null && n1.v < n0.v) {
    add(24, `${n0.v}th->${n1.v}rd 3x`);
  } else if (vGain > 0) {
    add(vGain * (id === 'op_pain' && n0.max ? 9 : 14), `+${vGain} Power`);
  }
  const lateGain = (n1.late || 0) - (n0.late || 0);
  if (lateGain > 0) add(lateGain * 10, `+${lateGain} Alarm Delay`);

  const timesGain = (n1.times || 1) - (n0.times || 1);
  const suiteMul = id === 'p_suite' && (profile.weaks >= 1 || profile.vulns >= 1) ? 2 : 1;
  const avgRange0 = n0.lo != null && n0.hi != null ? (n0.lo + n0.hi) / 2 : 0;
  const avgRange1 = n1.lo != null && n1.hi != null ? (n1.lo + n1.hi) / 2 : avgRange0;
  const dmg0 = (n0.dmg || avgRange0) * (n0.times || 1) * suiteMul;
  const dmg1 = (n1.dmg || avgRange1) * (n1.times || 1) * suiteMul;
  const isAoe = def.target === 'all';
  const effDmgGain = (dmg1 - dmg0) * (isAoe ? 1.55 : 1);
  if (timesGain > 0) add(timesGain * 20, `+${timesGain} Hit`);
  if (effDmgGain > 0) add(Math.min(26, effDmgGain * 1.35), `+${Math.round(dmg1 - dmg0)} Dmg`);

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

  const confuseGain = (n1.confuse || 0) - (n0.confuse || 0);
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

  const normUpId = id.startsWith('dk0_') ? 'dk_' + id.slice(4) : id;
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
  const owned = profile.idCounts.get(id) || 0;
  if (NON_STACK_POWERS.has(id) && owned >= 2) {
    add(30, 'Duplicate Power');
  }

  // Severe Hard Mode bugs are top removal targets
  for (const bug of bugs) {
    if (bug === 'halt') add(24, 'Halt Bug');
    else if (bug === 'rm') add(22, 'Deletes Deck');
    else if (bug === 'blood' && !profile.godMode) add(16, 'Blood Bug');
    else if (bug === 'forget' || bug === 'slow' || bug === 'json' || bug === 'owe') add(12, 'Bad Bug');
  }

  const normRmId = id.startsWith('dk0_') ? 'dk_' + id.slice(4) : id;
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

  // Dead conditional card in current build
  if (
    (id === 'martyr' && profile.riir === 0) ||
    (id === 'bench' && profile.riir === 0) ||
    (id === 'own_system' && profile.move === 0) ||
    (id === 'arcmutex' && profile.borrow === 0) ||
    (id === 'pain' && (profile.unsafe === 0 || profile.godMode)) ||
    (id === 'op_pain' && (profile.opsSelfDmg === 0 || profile.godMode)) ||
    (id === 'op_pop' && profile.vulns === 0) ||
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
  if (NON_STACK_POWERS.has(id)) add(-55, 'Non-Stackable');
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

export function evaluateChoices(H, S, kind, items, opts = {}) {
  const profile = analyzeRunProfile(H, S);
  const scored = (items || []).map((item, index) => {
    const itemKind = item?.kind || (kind === 'mixed' ? 'card' : kind);
    const itemPrice = item?.price ?? opts.price ?? 0;
    const itemPoor = !!item?.poor;
    const res =
      itemKind === 'relic'
        ? scoreRelicPick(typeof item === 'string' ? item : item.id, profile, S, { price: itemPrice, poor: itemPoor })
        : itemKind === 'upgrade'
          ? scoreCardUpgrade(item, profile, S)
          : itemKind === 'remove'
            ? scoreCardRemove(item, profile, S)
            : itemKind === 'copy'
              ? scoreCardCopy(item, profile, S)
              : itemKind === 'route'
                ? scoreRouteChoice(item, profile, S)
                : itemKind === 'choice'
                  ? scoreEventChoice(item, profile, S)
                  : itemKind === 'service'
                    ? scoreShopService(item, profile, S)
                    : scoreCardPick(item, profile, S, {
                    price: itemPrice,
                    poor: itemPoor,
                    forge: !!opts.forge,
                    degraded: !!opts.degraded,
                  });
    return { ...res, index };
  });

  const rankGroup = group => {
    const sorted = group.slice().sort((a, b) => {
      if ((opts.shop || kind === 'choice') && a.affordable !== b.affordable) return a.affordable ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return (b._raw ?? b.score) - (a._raw ?? a.score);
    });
    sorted.forEach((entry, rankIdx) => {
      entry.rank = rankIdx + 1;
    });
    return sorted;
  };

  // In mixed shops (cards + relics/services shown simultaneously), rank shelf cards and counter items separately
  // so players clearly see BOTH the best card on the shelf AND the best relic/upgrade/remove on the counter!
  const cardGroup = scored.filter(x => x.kind === 'card');
  const counterGroup = scored.filter(x => x.kind === 'relic' || x.kind === 'service');
  let best = null;
  if (opts.shop && cardGroup.length && counterGroup.length) {
    const bestCard = rankGroup(cardGroup)[0];
    const bestCounter = rankGroup(counterGroup)[0];
    best =
      bestCard && bestCounter
        ? (bestCard.affordable !== bestCounter.affordable
            ? (bestCard.affordable ? bestCard : bestCounter)
            : (bestCounter.score >= bestCard.score ? bestCounter : bestCard))
        : (bestCard || bestCounter || null);
  } else {
    best = rankGroup(scored)[0] || null;
  }

  const recommendSkip = !!(
    !opts.shop &&
    kind === 'card' &&
    profile.deckSize >= 14 &&
    best &&
    best.score < 42
  );

  return {
    profile,
    results: scored,
    best,
    recommendSkip,
  };
}

export function scoreRouteChoice(routeInput, profile, S) {
  const { CARDS } = S;
  const rule = routeInput?.rule || 'none';
  const perk = routeInput?.perk || '';
  const reasons = createReasonTracker();
  let score = 50;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  const upgradeableCount = (profile.run?.deck || []).filter(
    c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0 && !BASIC_FILLERS.has(c.id)
  ).length;

  // 1. Floor Perk value
  switch (perk) {
    case 'relic':
      add(24, 'Free Relic');
      break;
    case 'up':
      add(upgradeableCount >= 2 ? 20 : 10, 'Upgrade 2x');
      break;
    case 'trim':
      add(profile.junks > 0 || profile.deckSize >= 14 ? 22 : 8, 'Thin 2 Cards');
      break;
    case 'card':
      add(17, 'Epic+ Card');
      break;
    case 'heal':
      if (profile.godMode || profile.isDarkSlay) add(-12, profile.godMode ? 'God Mode' : 'Full Heal Mode');
      else if (profile.hpPct < 0.45) add(36, 'Low HP Heal');
      else if (profile.hpPct < 0.75) add(18, 'Heal 40%');
      else add(-6, 'High HP');
      break;
    case 'body':
      add(!profile.godMode && profile.hpPct < 0.65 ? 18 : 13, '+8 MaxHP');
      break;
    case 'gold':
      add(12, '+110 Gold');
      break;
    default:
      break;
  }

  // 2. Floor Rule value (synergy with relics, deck, and HP)
  switch (rule) {
    case 'dark':
      add(18, '+2 Free Chests');
      break;
    case 'warm':
      add(profile.playerClass === 'tank' ? 18 : 14, '+16 Start Blk');
      break;
    case 'funded':
      add(10, '2x Gold Econ');
      break;
    case 'leak':
      if (profile.relics.has('bucket') || profile.relics.has('gitignore') || profile.noJunk || profile.idCounts.has('gc')) {
        add(20, 'Free 2 Chests');
      } else {
        add(-10, 'Leak Junk');
      }
      break;
    case 'oom':
      if (profile.draws >= 3 || profile.relics.has('ssd') || profile.highCost >= 3) add(12, '+1E Engine');
      else if (profile.draws <= 1) add(-12, 'Low Draw');
      break;
    case 'micro':
      if (profile.aoes >= 2) add(10, 'AoE +40%G');
      else add(-8, 'Extra Pod');
      break;
    case 'boost':
      if (profile.godMode || (profile.attacks >= 6 && profile.hpPct >= 0.65)) add(8, '+25% Burst');
      else if (profile.hpPct < 0.5) add(-14, '+25% Foe Dmg');
      break;
    case 'nolog':
      if (profile.isCoop) add(-12, 'Hidden Intents');
      else add(6, '4-Card Picks');
      break;
    case 'friday':
      if (!profile.godMode && profile.hpPct < 0.55) add(-14, '+20% Foe Dmg');
      else add(4, '+50% Gold');
      break;
    case 'gray':
      if (!profile.godMode && profile.hpPct < 0.55) add(4, '+6 Heal/Fight');
      else add(-12, 'Extra Affix');
      break;
    case 'none':
      add(4, 'Safe Floor');
      break;
    default:
      break;
  }

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id: `${rule}:${perk}`,
    kind: 'route',
    score: finalScore,
    _raw: rawScore,
    affordable: true,
    price: 0,
    reasons: top,
    tag: top.join(' / ') || 'Good Route',
  };
}

export function scoreEventChoice(choiceInput, profile, S) {
  const { CARDS } = S;
  const id = typeof choiceInput === 'string' ? choiceInput : (choiceInput?.id || '');
  const price = Number(choiceInput?.price) || 0;
  const affordable = choiceInput?.poor ? false : (price <= 0 || profile.gold >= price);
  const deck = profile.run?.deck || [];
  const hard = profile.run?.hard || null;
  const hp = profile.hp || 0;
  const maxHp = profile.maxHp || 75;
  const hpPct = profile.hpPct ?? (maxHp > 0 ? hp / maxHp : 1);
  const god = Boolean(profile.godMode);

  const upgradeableAll = deck.filter(
    c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0
  );
  const upgradeableGood = upgradeableAll.filter(c => !BASIC_FILLERS.has(c.id));
  const basicCount = deck.filter(c => c.id === 'println' || c.id === 'borrowck').length;
  const debtCount = deck.filter(c => c.id === 'debt').length;
  const copyableGems = deck.filter(c => {
    const d = CARDS?.[c.id];
    return d && !NON_STACK_POWERS.has(c.id) && !BASIC_FILLERS.has(c.id) && (d.rarity === 'epic' || d.rarity === 'legendary' || d.rarity === 'rare');
  }).length;

  const hardBillLeft = hard?.left != null ? Number(hard.left) : null;
  const hardBillNo = Number(hard?.no || 1);
  const hardNextBill = 35 + Math.max(0, hardBillNo - 1) * 4;
  const billRiskAfterSpend = spend =>
    Boolean(hard && !hard.free && hardBillLeft != null && hardBillLeft <= 18 && profile.gold - spend < hardNextBill);

  let score = 50;
  let tag = 'Balanced';
  const set = (sc, label) => {
    score = sc;
    tag = label;
  };

  switch (id) {
    // --- Opening Boon (`boon`) ---
    case 'boon_pack':
      set(84, 'Epic+ Pick');
      break;
    case 'boon_random':
      set(79, 'Free Relic');
      break;
    case 'boon_fund':
      set(hard ? 81 : 72, '+90 Gold');
      break;
    case 'boon_bless':
      set(god ? 42 : (profile.playerClass === 'tank' ? 74 : 64), '+12 MaxHP');
      break;
    case 'boon_book':
      set(46, 'Starters Only');
      break;

    // --- Campfire (`camp`: Ch1 / Endless / Ch2 / Co-op) ---
    case 'camp_purge':
      if (debtCount >= 2) set(94, `Purge ${debtCount} Debt`);
      else if (debtCount === 1) set(86, 'Purge Debt+1');
      else if (profile.junks >= 1 || profile.deckSize >= 14) set(76, 'Thin Deck');
      else set(60, 'Remove Card');
      break;
    case 'camp_remove':
      if (profile.junks >= 1) set(86, 'Remove Junk');
      else if (profile.deckSize >= 14) set(78, 'Thin Deck');
      else set(66, 'Remove Starter');
      break;
    case 'camp_heal':
      if (god || profile.isDarkSlay) set(18, god ? 'God Mode' : 'Full Heal Mode');
      else if (hpPct < 0.45) set(92, 'Critical Heal');
      else if (hpPct < 0.65) set(80, 'Heal 50%');
      else if (hpPct < 0.8) set(56, 'Top Off HP');
      else set(26, 'High HP');
      break;
    case 'camp_up':
      if (upgradeableGood.length >= 2) set(82, 'Upgrade Core');
      else if (upgradeableGood.length === 1) set(74, 'Upgrade Card');
      else if (upgradeableAll.length >= 1) set(52, 'Starter Up');
      else set(15, 'Nothing To Up');
      break;
    case 'camp_max':
      set(god ? 36 : (hpPct >= 0.72 ? 73 : 62), '+MaxHP & Heal');
      break;
    case 'camp_skip':
      set(20, 'Save Rest');
      break;
    case 'ops_bluff_pass':
      if (hpPct < 0.65 || profile.deckSize >= 13) set(86, 'Skip / Ghost Route');
      else set(80, 'Safe / Ghost Route');
      break;
    case 'ops_bluff_fight':
      if (!god && hpPct < 0.45) set(34, 'Low HP Risk');
      else if (profile.deckSize < 12 && hpPct >= 0.75) set(76, 'Fight For Loot');
      else set(62, 'Fight / Breaks Ghost');
      break;

    // --- Hard Mode ATM (`atm`) ---
    case 'atm_pay':
      set(affordable ? 95 : 10, affordable ? 'Restore Pro' : 'Need Gold');
      break;
    case 'atm_early': {
      const left = hardBillLeft ?? 25;
      if (!affordable) set(10, 'Need Gold');
      else if (left <= 18) set(86, 'Save 20%');
      else if (left <= 30) set(58, 'Early 20% Off');
      else set(28, 'Wastes Steps');
      break;
    }
    case 'atm_leave': {
      const left = hardBillLeft ?? 25;
      if (hard?.free) set(40, 'Stay Free Plan');
      else if (left > 30) set(72, 'Wait Closer');
      else if (left <= 18 && profile.gold >= Math.round(hardNextBill * 0.8)) set(34, 'Misses 20% Off');
      else set(54, 'Keep Gold');
      break;
    }

    // --- 12 Mystery Events (`ae` / `sV`) ---
    case 'ev_script_risk':
      if (!god && hp <= 22) set(18, 'Lethal Risk');
      else if ((god || hp >= 42) && upgradeableAll.length >= 3) set(80, '50% +3 Up');
      else set(48, 'Risk -14 HP');
      break;
    case 'ev_script_safe':
      set(upgradeableAll.length >= 1 ? 72 : 30, 'Safe +1 Up');
      break;
    case 'ev_sudo_yes':
      set(god || maxHp >= 45 ? 86 : 42, '-7 MaxHP Relic');
      break;
    case 'ev_stable_rm':
      set(profile.deckSize >= 8 ? 88 : 68, 'Thin +45G');
      break;
    case 'ev_crash_yes':
      if (god) set(88, 'Free Epic+');
      else if (hp >= 36 && hpPct >= 0.55) set(74, 'Epic+ Pick');
      else set(32, 'Costs Half HP');
      break;
    case 'ev_crash_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.55 ? 78 : 54), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +8 HP');
      break;
    case 'ev_any_copy':
      set(copyableGems >= 1 ? 82 : 58, copyableGems >= 1 ? 'Copy Core' : 'Copy Card');
      break;
    case 'ev_any_up':
      set(upgradeableGood.length >= 1 ? 76 : 50, 'Upgrade Card');
      break;
    case 'ev_oneline_mut':
      set(basicCount >= 2 ? 84 : (basicCount === 1 ? 70 : 20), 'Transform 2');
      break;
    case 'ev_oneline_gold':
      set(56, '+30 Gold');
      break;
    case 'ev_wait_max':
      if (!god && hp <= 18) set(16, 'HP Too Low');
      else set(god || hpPct >= 0.7 ? 74 : 46, '+9 MaxHP');
      break;
    case 'ev_wait_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.7 ? 80 : 48), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +12 HP');
      break;
    case 'ev_compile_up':
      if (!god && hp <= 24) set(16, 'HP Too Low');
      else if ((god || hp >= 38) && upgradeableGood.length >= 2) set(82, 'Pick 2 Ups');
      else set(46, 'Costs 16 HP');
      break;
    case 'ev_compile_gold':
      set(64, '+40 Gold');
      break;
    case 'ev_fund_buy':
      if (!affordable || profile.gold < 60) set(12, 'Need 60G');
      else if (billRiskAfterSpend(60)) set(28, 'Save For Bill');
      else set(78, 'Epic+ Pick');
      break;
    case 'ev_fund_gold':
      set(billRiskAfterSpend(60) || profile.gold < 60 ? 74 : 58, '+25 Gold');
      break;
    case 'ev_backup_risk':
      set(upgradeableAll.length === 0 && profile.gold >= 40 ? 64 : 46, '40% Epic Gamble');
      break;
    case 'ev_backup_safe':
      set(upgradeableAll.length >= 1 ? 76 : 36, 'Safe +1 Up');
      break;
    case 'ev_clone_gold':
      if (!god && hp <= 20) set(16, 'HP Too Low');
      else set(god || hpPct >= 0.65 ? 80 : 48, '+80 Gold');
      break;
    case 'ev_clone_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.65 ? 78 : 50), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +10 HP');
      break;
    case 'ev_paper_max':
      set(god ? 32 : (profile.playerClass === 'tank' || hpPct < 0.7 ? 70 : 58), '+5 MaxHP');
      break;
    case 'ev_paper_gold':
      set(hard ? 74 : 66, '+35 Gold');
      break;
    case 'ev_nop':
      set(34, 'Skip Event');
      break;
    default:
      break;
  }

  return {
    id,
    kind: 'choice',
    score: clamp(Math.round(score), 1, 99),
    _raw: Math.round(score),
    affordable,
    price,
    reasons: [tag],
    tag,
  };
}

export function scoreShopService(serviceInput, profile, S) {
  const { CARDS } = S;
  const id = typeof serviceInput === 'string' ? serviceInput : (serviceInput?.id || '');
  const price = Number(serviceInput?.price) || 0;
  const affordable = serviceInput?.poor ? false : (price <= 0 || profile.gold >= price);
  const deck = profile.run?.deck || [];
  const hard = profile.run?.hard || null;
  const hardBillLeft = hard?.left != null ? Number(hard.left) : null;
  const hardBillNo = Number(hard?.no || 1);
  const hardNextBill = 35 + Math.max(0, hardBillNo - 1) * 4;
  const billTight = Boolean(
    hard && !hard.free && hardBillLeft != null && hardBillLeft <= 18 && price > 0 && profile.gold - price < hardNextBill
  );

  let score = 40;
  let tag = 'Service';

  if (id === 'shop_remove') {
    if (deck.length <= 5) {
      score = 15;
      tag = 'Deck Too Thin';
    } else {
      let bestRm = null;
      for (const c of deck) {
        const r = scoreCardRemove(c, profile, S);
        if (!bestRm || r.score > bestRm.score) bestRm = r;
      }
      score = bestRm ? bestRm.score - 4 : 45;
      if (price > 0) {
        if (price <= 55) score += 4;
        else if (price >= 115) score -= 22;
        else if (price >= 90) score -= 14;
        else if (price >= 70) score -= 6;
      }
      if (billTight) {
        score -= 22;
        tag = 'Save For Bill';
      } else if (bestRm && (bestRm.id === 'debt' || isJunkCard(CARDS, bestRm.id))) {
        tag = 'Shred Junk';
      } else if (bestRm && bestRm.score >= 88 && !BASIC_FILLERS.has(bestRm.id)) {
        tag = 'Shred Bad Card';
      } else if (bestRm && bestRm.score >= 68) {
        tag = profile.deckSize >= 13 ? 'Thin Deck' : 'Shred Weak';
      } else {
        tag = price >= 90 ? 'Pricey Trim' : 'Trim Card';
      }
    }
  } else if (id === 'shop_upgrade') {
    const eligible = deck.filter(
      c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0
    );
    if (!eligible.length) {
      score = 5;
      tag = 'Nothing To Up';
    } else {
      let bestUp = null;
      for (const c of eligible) {
        const r = scoreCardUpgrade(c, profile, S);
        if (!bestUp || r.score > bestUp.score) bestUp = r;
      }
      score = bestUp ? bestUp.score - 6 : 50;
      if (price > 0) {
        if (price >= 105) score -= 20;
        else if (price >= 85) score -= 12;
        else if (price >= 70) score -= 6;
      }
      if (billTight) {
        score -= 22;
        tag = 'Save For Bill';
      } else if (bestUp?.reasons?.length && bestUp.score >= 68) {
        tag = `Up: ${bestUp.reasons[0]}`;
      } else {
        tag = price >= 85 ? 'Pricey Up' : 'Upgrade Card';
      }
    }
  }

  const rawScore = Math.round(score);
  return {
    id,
    kind: 'service',
    score: clamp(Math.round(compressHigh(score)), 1, 99),
    _raw: rawScore,
    affordable,
    price,
    reasons: [tag],
    tag,
  };
}

export function evaluateForgeResult(H, S, cardId, bugs = [], opts = {}) {
  const { CARDS, STATE } = S;
  const profile = analyzeRunProfile(H, S);
  const actual = scoreCardPick({ id: cardId, up: false, bugs }, profile, S);
  const clean = scoreCardPick({ id: cardId, up: false, bugs: [] }, profile, S);
  const def = CARDS?.[cardId];
  const isMech = Boolean(def?.mech);
  const hard = STATE?.run?.hard || profile.run?.hard || null;
  const canRedo = !!opts.canRedo;
  const attempts = Number(opts.attempts) || 1;
  const degraded = !!opts.degraded;
  const redoCost = opts.redoCost != null ? Number(opts.redoCost) : 10;
  const gold = opts.gold != null ? Number(opts.gold) : Number(profile.gold ?? STATE?.run?.gold ?? 0);

  // Mirror game `K4` / `F4` heat tiers (`[1.5, 2.5, 4]`):
  // - tier 0 (`heat < 1.5`): GPT-5 cool (30% 2 bugs, low severity) -> great REDO odds
  // - tier 1 (`1.5 <= heat < 2.5`): hidden soft degradation (50% 2 bugs, NO `.limit` banner yet!) -> strict REDO
  // - tier 2+ (`heat >= 2.5` or DOM `.limit`): degraded (75-100% 2 bugs, severe spike) -> avoid REDO except `mech`
  const heat = opts.heat != null ? Number(opts.heat) : Number(hard?.heat ?? (degraded ? 2.5 : 0));
  const rawTier = heat >= 4 ? 3 : heat >= 2.5 ? 2 : heat >= 1.5 ? 1 : 0;
  const tier = Math.max(rawTier, degraded ? 2 : 0);

  // Pro subscription bill risk (`P4 = 35 + (no - 1) * 4`): don't spend 10G on REDO if it risks defaulting to Free Plan!
  const billFree = Boolean(hard?.free);
  const billLeft = opts.billLeft != null ? Number(opts.billLeft) : (hard?.left != null ? Number(hard.left) : null);
  const billNo = opts.billNo != null ? Number(opts.billNo) : Number(hard?.no || 1);
  const nextBill = 35 + Math.max(0, billNo - 1) * 4;
  const billTight = Boolean(!billFree && billLeft != null && billLeft <= 15 && gold - redoCost < nextBill);
  const canAffordRedo = canRedo && gold >= redoCost && !billTight;

  const gap = (clean._raw ?? clean.score) - (actual._raw ?? actual.score);
  const hasSevereBug = bugs.includes('halt') || bugs.includes('rm');
  const hasHeavyBug =
    hasSevereBug ||
    bugs.includes('forget') ||
    bugs.includes('slow') ||
    bugs.includes('json') ||
    bugs.includes('owe');

  let worthRedo = false;
  if (attempts < 2) {
    if (isMech) {
      // `mech` cards ALWAYS roll 1 bug of level < 2, even on degraded models!
      worthRedo = tier <= 2 && clean.score >= 70 && gap >= 14 && actual.score <= 62;
    } else if (tier === 0) {
      worthRedo =
        clean.score >= 68 &&
        gap >= 16 &&
        (actual.score < 58 || (hasHeavyBug && actual.score < 62) || (gap >= 26 && actual.score < 68));
    } else if (tier === 1) {
      worthRedo = clean.score >= 72 && gap >= 20 && (actual.score < 50 || (hasSevereBug && actual.score < 62));
    }
  }

  let action = 'take';
  let sub = 'GOOD CARD';
  if (actual.score >= 68 && !hasSevereBug) {
    action = 'take';
    sub = 'GOOD CARD';
  } else if (worthRedo) {
    if (canAffordRedo) {
      action = 'redo';
      sub = hasSevereBug ? 'FIX FATAL BUG' : isMech ? 'SAFE REDO' : `BAD BUGS (-${redoCost}G)`;
    } else if (billTight) {
      action = actual.score >= 54 && !hasSevereBug ? 'take' : 'drop';
      sub = 'SAVE FOR BILL';
    } else if (actual.score >= 62 && !hasSevereBug) {
      action = 'take';
      sub = 'GOOD CARD';
    } else if (actual.score >= 52 && !hasSevereBug && profile.deckSize < 16) {
      action = 'take';
      sub = 'OK PICK';
    } else {
      action = 'drop';
      sub = bugs.length ? 'AVOID BUGS' : 'WEAK CARD';
    }
  } else if (actual.score >= 62 && !hasSevereBug) {
    action = 'take';
    sub = 'GOOD CARD';
  } else if (actual.score < 52 || (hasSevereBug && actual.score < 62)) {
    action = 'drop';
    sub = tier >= 2 && canRedo ? 'HEAT TOO HIGH' : (bugs.length ? 'AVOID BUGS' : 'WEAK CARD');
  } else if (profile.deckSize >= 16) {
    action = 'drop';
    sub = 'THICK DECK';
  } else {
    action = 'take';
    sub = 'OK PICK';
  }

  return {
    actual,
    clean,
    action,
    sub,
    tier,
    billTight,
  };
}
