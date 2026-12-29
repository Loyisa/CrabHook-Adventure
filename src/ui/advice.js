import { catalogs, keys, msg } from '../lang/index.js';

// The upstream evaluator returns short English scoring tokens, including numeric deltas.
// Legacy internal tokens (e.g., Energy/Vuln/Weak/Craft/Agent/Vibe/Ultra) stay mapped here
// so localized en_US display strings can use the game's real terminology without breaking lookup.
const reasonAliases = {
  'Agent Counter': 'reason.clawd_counter',
  'Vibe Counter': 'reason.frankenrust_counter',
  'Ultra Counter': 'reason.altman_counter',
  'Ultra Only': 'reason.altman_only',
  'Hits e404': 'reason.hits_404',
  'No Leakmem': 'reason.no_memory_leak',
  'N2 Cost Bug': 'reason.n2_cost_bug',
  RiiR: 'reason.riir',
  'Cleans Soft Junk': 'reason.cleans_bloatware',
  'Bucket Synergy': 'reason.leak_bucket_synergy',
  'Eases Gyro': 'reason.eases_shake',
  'Gyro Only': 'reason.shake_only',
  'EXIT CAGE': 'reason.exit_portrait',
  'TRIGGER OA': 'reason.trigger_approval',
  'CLEAR VERIFY': 'reason.clear_captcha',
  'FEED BP': 'reason.trigger_breakpoint',
  'REWRITE AI': 'reason.rewrite_prompt',
  UNPLUG: 'reason.cut_funding',
  UNEND: 'reason.undo_end_turn',
  'Strips Think': 'reason.strips_thinking',
  'Forget Bug': 'reason.context_amnesia_bug',
  'Halt Bug': 'reason.infinite_loop_bug',
  'Slow Bug': 'reason.stop_the_world_bug',
  'OPEN BIN': 'reason.open_recycle_bin',
  'DELAY ALARM': 'reason.delay_risk_alert',
  'Delays Alarm': 'reason.delays_risk_alert',
  '+1E Engine': 'reason.plus_1c_engine',
  '-1E Bug': 'reason.1c_bug',
  '0E +2E': 'reason.0c_plus_2c',
  '0E 9 Dmg': 'reason.0c_9_dmg',
  '0E Knives': 'reason.0c_knives',
  '0E Reflect+D1': 'reason.0c_reflect_plus_d1',
  '1E +3 Pride': 'reason.1c_plus_3_pride',
  '1E -1E Atk': 'reason.1c_1c_atk',
  '1E 10/30D': 'reason.1c_10_30d',
  '1E 14 AoE': 'reason.1c_14_aoe',
  '1E 14 Blk': 'reason.1c_14_blk',
  '1E 16 Dmg': 'reason.1c_16_dmg',
  '1E 2x Dmg': 'reason.1c_2x_dmg',
  '1E 5x4 Dmg': 'reason.1c_5x4_dmg',
  '1E 9+Foe Blk': 'reason.1c_9_plus_foe_blk',
  '1E AoE Wk+Vu': 'reason.1c_aoe_thr_plus_dep',
  '1E Draw 4': 'reason.1c_draw_4',
  '1E Echo Atk': 'reason.1c_echo_atk',
  '1E Heal 9': 'reason.1c_heal_9',
  '1E Junk Blk': 'reason.1c_junk_blk',
  '1E Reset Hand': 'reason.1c_reset_hand',
  '1E 8xJunk': 'reason.1c_8xjunk',
  '2E +7 Blk/T': 'reason.2c_plus_7_blk_t',
  '2E +Pride/Atk': 'reason.2c_plus_pride_atk',
  '2E 22D+7H': 'reason.2c_22d_plus_7h',
  '2E 28 Blk': 'reason.2c_28_blk',
  '2E 32 Dmg': 'reason.2c_32_dmg',
  '2E+ Block': 'reason.2c_plus_block',
  '2E+ Relic': 'reason.2c_plus_relic',
  '3E 60 Dmg': 'reason.3c_60_dmg',
  'Beat Free 2E+': 'reason.beat_free_2c_plus',
  'Copies 2E': 'reason.copies_2c',
  'Copies 2E Bomb': 'reason.copies_2c_bomb',
  ENERGY: 'reason.compute',
  'Energy Cycle': 'reason.compute_cycle',
  'Energy Engine': 'reason.compute_engine',
  'Energy Payoff': 'reason.compute_payoff',
  'Extra Energy': 'reason.extra_compute',
  'FULL ENERGY': 'reason.full_compute',
  'Free 0E Debunk': 'reason.free_0c_debunk',
  'Free 2E+ Card': 'reason.free_2c_plus_card',
  'GIVE ENERGY': 'reason.give_compute',
  'KILL +1E': 'reason.kill_plus_1c',
  'KILL +2E': 'reason.kill_plus_2c',
  'Long-Fight E': 'reason.long_fight_compute',
  'Loop Energy': 'reason.loop_compute',
  'NEW ENERGY': 'reason.new_compute',
  'No 2E+ Cards': 'reason.no_2c_plus_cards',
  'Spam -> Energy': 'reason.spam_compute',
  'Spare E -> Block': 'reason.spare_compute_block',
  'T1 0E 14 Dmg': 'reason.t1_0c_14_dmg',
  'Turn-1 Energy': 'reason.turn_1_compute',
  'Banked Energy': 'reason.banked_compute',
  'Junk -> Energy': 'reason.junk_compute',
  'No 2E+ Target': 'reason.no_2c_target',
  'PATCH 0E': 'reason.patch_0c',
  'Spare E Carry': 'reason.spare_compute_carry',
  'APPLY VULN': 'reason.apply_deprecated',
  'Needs Vuln': 'reason.needs_deprecated',
  'No Vuln': 'reason.no_deprecated',
  'POP VULN': 'reason.pop_deprecated',
  'Pop Vuln Synergy': 'reason.pop_deprecated_synergy',
  'Self Vuln': 'reason.self_deprecated',
  'T1 1.5x Vuln': 'reason.t1_1_5x_deprecated',
  'Team 1.5x Vuln': 'reason.team_1_5x_deprecated',
  'Vuln AoE': 'reason.deprecated_aoe',
  'Vuln Burst': 'reason.deprecated_burst',
  'Blocks Weak': 'reason.blocks_throttled',
  'Self Weak': 'reason.self_throttled',
  'Weak Immune': 'reason.throttled_immune',
  '+2 Craft Start': 'reason.plus_2_start_flow',
  '+CRAFT': 'reason.plus_flow',
  'Breaks Craft': 'reason.breaks_flow',
  'Craft Synergy': 'reason.flow_synergy',
  'Low Craft': 'reason.low_flow',
};

const statAliases = {
  Energy: 'stat.compute',
  Vuln: 'stat.deprecated',
  Weak: 'stat.throttled',
  Err: 'stat.err',
  Craft: 'stat.flow',
};

function tokenIndex(prefix, aliases) {
  return new Map([
    ...keys.filter(k => k.startsWith(prefix)).map(k => [catalogs.en_US[k], k]),
    ...Object.entries(aliases),
  ]);
}
const reasons = tokenIndex('reason.', reasonAliases);
const stats = tokenIndex('stat.', statAliases);
const values = [
  [/^SCORE (.+)$/, 'points'],
  [/^BAD BUGS \(-(\d+)G\)$/, 'bad_bugs'],
  [/^Capped at (.+)$/, 'cap'],
  [/^Boost x(.+)$/, 'boost'],
  [/^Purge (\d+) Debt$/, 'debt'],
  [/^Deck (\d+) \/ Weak$/, 'weak'],
  [/^Deck (\d+) \/ Skip Copy$/, 'skip_copy'],
  [/^(.+)x->(.+)x RIIR$/, 'riir'],
  [/^(.+)x->(.+)x Mul$/, 'mul'],
  [/^(.+)th->(.+)rd 3x$/, 'triple'],
  [/^KILL \+(\d+)E$/, 'kill'],
  [/^CLICK (\d+)X$/, 'click'],
  [/^GEN #(\d+)$/, 'gen'],
];

export function formatAdvice(str) {
  if (!str) return '';
  if (reasons.has(str)) return msg(reasons.get(str));
  if (str.includes(' / ') && !str.startsWith('Deck ')) return str.split(' / ').map(formatAdvice).join(' · ');
  if (str.includes(' · ')) return str.split(' · ').map(formatAdvice).join(' · ');
  const stat = str.match(/^([+-]\d+%?)\s*(.*)$/);
  if (stat && stats.has(stat[2])) return msg(stats.get(stat[2])) + ' ' + stat[1];
  const score = str.match(/^(UP|DEL|COPY|BUY|BEST|NO GOLD) (?:#(\d+) )?(-?[\d.]+)$/);
  if (score) {
    const action = msg('advisor.action.' + score[1].replace(' ', '_'));
    return msg(score[2] ? 'advisor.rank' : 'advisor.score', { action, rank: score[2], score: score[3] });
  }
  if (str.startsWith('Up: ')) return msg('advisor.up', { value: formatAdvice(str.slice(4)) });
  if (str.startsWith('DRAG -> ')) return msg('advisor.drag', { target: str.slice(8) });
  if (str.startsWith('PICK ')) return msg('advisor.pick', { target: str.slice(5) });
  for (const [pattern, key] of values) {
    const match = str.match(pattern);
    if (match) return msg('advisor.' + key, { value: match[1], from: match[1], to: match[2] });
  }
  return str;
}
