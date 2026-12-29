import assert from 'node:assert/strict';
import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5e. Thin Local Combo Planner (Multi-Card Lethal & Threshold Interrupts) ===');

  let passed = 0;
  const check = (cond, msg) => {
    assert.ok(cond, msg);
    passed++;
  };

  const { ab, autoApi, autoCards } = createAutoBattleHarness();
  autoCards.op_mark = { id: 'op_mark', ops: true, type: 'skill', target: 'enemy', cost: 0, rarity: 'common', school: 'hit', kw: [], n: { vuln: 2 } };
  autoCards.op_stab = { id: 'op_stab', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'hit', kw: [], n: { dmg: 8 } };

  const resetBattle = (overrides = {}) => {
    ab.turn = 1;
    ab.energy = 2;
    ab.maxEnergy = 3;
    ab.over = null;
    ab.paused = null;
    ab.flags = {};
    ab.popupCount = 0;
    ab.inspector = null;
    ab.relics = new Set();
    ab.ch2 = false;
    ab.ch3 = false;
    ab.tabs = 0;
    ab.levers = 0;
    ab.lever = 0;
    ab.live = null;
    ab.rule = {};
    ab.run = { dark: null };
    ab.waves = [];
    ab.playedThisTurn = 0;
    ab.player = { hp: 40, maxHp: 75, block: 0, st: {} };
    ab.hand = [];
    ab.draw_ = [];
    ab.discard = [];
    ab.exhaust = [];
    Object.assign(ab, overrides);
  };

  // 1. Multi-card Lethal beats defensive block:
  // Enemy 28 HP attacking for 25; single cards (`deprecated` 5 dmg, `move_heavy` 17 dmg) aren't lethal alone,
  // but `deprecated (5 + vuln) -> move_heavy (25) = 30 >= 28` wins immediately!
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'e0', hp: 28, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} }],
    hand: [
      { uid: 1, id: 'borrowck' },
      { uid: 2, id: 'deprecated' },
      { uid: 3, id: 'move_heavy' },
    ],
  });
  let hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'deprecated', `multi-card lethal plays deprecated before move_heavy instead of blocking (got ${hint.cardId})`);
  check(hint.reason === 'LETHAL LINE', `labels multi-card lethal step as LETHAL LINE (got ${hint.reason})`);
  check(hint.trace?.planner?.kind === 'lethal', 'debug trace records comboPlanner kind=lethal');
  check(
    hint.trace.planner.steps.map(s => s.cardId).join('>') === 'deprecated>move_heavy',
    `trace records exact lethal plan deprecated>move_heavy (got ${hint.trace.planner.steps.map(s => s.cardId).join('>')})`
  );
  // Zero trace when debug omitted
  const noDebugHint = autoApi.getBattleHint();
  check(noDebugHint.trace === undefined && noDebugHint.cardId === 'deprecated', 'default hint returns zero trace while keeping same lethal pick');

  // 2. Energy-unlocked Lethal (`leak` 0E +2E unlocks currently unaffordable 2E `asm` 38 dmg!)
  resetBattle({
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 35, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 22, times: 1 }, def: {} }],
    hand: [
      { uid: 10, id: 'borrowck' },
      { uid: 11, id: 'leak' },
      { uid: 12, id: 'asm' },
    ],
  });
  // Make asm cost 2 so it's unaffordable at 1E without `leak`
  const origAsmCost = autoCards.asm.cost;
  autoCards.asm.cost = 2;
  hint = autoApi.getBattleHint({ debug: true });
  autoCards.asm.cost = origAsmCost;
  check(hint.cardId === 'leak', `energy-unlocked lethal plays leak (0E +2E) to unlock 2E asm (got ${hint.cardId})`);
  check(hint.trace?.planner?.kind === 'lethal', 'energy-unlocked lethal traced as kind=lethal');
  check(
    hint.trace.planner.steps.map(s => s.cardId).join('>') === 'leak>asm',
    `traces exact energy-unlocked sequence leak>asm (got ${hint.trace.planner.steps.map(s => s.cardId).join('>')})`
  );

  // 3. `ds_price` 0-cost hand Lethal (`energy = 1`, `ds_price -> ds_charge (2E, 70 dmg)`)
  resetBattle({
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 65, maxHp: 70, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 24, times: 1 }, def: {} }],
    hand: [
      { uid: 20, id: 'ds_busy' },
      { uid: 21, id: 'ds_price' },
      { uid: 22, id: 'ds_charge' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'ds_price' && hint.trace?.planner?.steps.map(s => s.cardId).join('>') === 'ds_price>ds_charge', 'ds_price unlocks 2E ds_charge for multi-card lethal');

  // 4. Un-risen Dark Mode zombie anti-revive 2-card lethal (`dk_smack` vuln -> `dk_brick` permanent kill!)
  resetBattle({
    energy: 2,
    run: { dark: { light: 60, slay: false } },
    enemies: [{ i: 0, id: 'zb_basic', hp: 18, maxHp: 30, block: 0, alive: true, rose: false, st: {}, key: 'atk', move: { dmg: 16, times: 1 }, def: { zombie: true } }],
    hand: [
      { uid: 30, id: 'dk_brick' },
      { uid: 31, id: 'dk_smack' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'dk_smack', `zombie lethal plays dk_smack (vuln) BEFORE dk_brick to prevent revive (got ${hint.cardId})`);
  check(hint.trace?.planner?.kind === 'lethal', 'zombie anti-revive lethal solved by comboPlanner');

  // 5. Wear conservation in Multi-card Lethal: prefers permanent `println + println` over `dk_brick (wear) + println`
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'e0', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 15, times: 1 }, def: {} }],
    hand: [
      { uid: 40, id: 'dk_brick', wear: 2 },
      { uid: 41, id: 'println' },
      { uid: 42, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'println', `wear-conserving lethal prefers permanent println+println over wear dk_brick (got ${hint.cardId})`);
  check(!hint.trace.planner.steps.some(s => s.cardId === 'dk_brick'), 'chosen lethal plan spends zero wear cards');

  // 6. Ch3 `pullLever` + `lv_perp` (+1E) Lethal: `energy = 1`, `lv_perp` grants +1E & 2x dmg -> `lv_whale` (44 dmg >= 34)!
  resetBattle({
    energy: 1,
    ch3: true,
    levers: 1,
    player: { hp: 40, maxHp: 75, block: 0, st: { perp: 1 } },
    enemies: [{ i: 0, id: 'e0', hp: 34, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} }],
    hand: [
      { uid: 50, id: 'borrowck' },
      { uid: 51, id: 'lv_whale' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.type === 'lever' && hint.reason === 'LEVER LETHAL', `Ch3 perp+lever lethal pulls lever first (got ${hint.type}/${hint.reason})`);
  check(hint.trace?.planner?.steps.map(s => s.type).join('>') === 'lever>play', 'trace captures lever>play lethal plan');

  // 7. Strict hazard safety guards:
  // 7a. Never suicides on `c` core-dump death blast (10 dmg fires before win!)
  resetBattle({
    energy: 2,
    player: { hp: 8, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'c', hp: 16, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 5, times: 1 }, def: {} }],
    hand: [
      { uid: 60, id: 'borrowck' },
      { uid: 61, id: 'println' },
      { uid: 62, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'borrowck', `blocks BEFORE killing c when core-dump 10 blast would kill 8-HP player (got ${hint.cardId})`);

  // 7b. Never claims lethal on Card #1 vs `nginx` (33% 502 cancel)
  resetBattle({
    energy: 2,
    playedThisTurn: 0,
    enemies: [{ i: 0, id: 'nginx', hp: 18, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 65, id: 'println' },
      { uid: 66, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'comboPlanner skips Card #1 vs nginx (33% cancel hazard)');

  // 7c. Never claims multi-card lethal when more waves remain (`waves.length > 0`)
  resetBattle({
    energy: 2,
    waves: [[{ id: 'e2' }]],
    enemies: [{ i: 0, id: 'e0', hp: 18, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} }],
    hand: [
      { uid: 70, id: 'borrowck' },
      { uid: 71, id: 'println' },
      { uid: 72, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'comboPlanner does not trigger multi-card lethal when more waves remain');

  // 7d. `halt`-bugged card allowed ONLY as final step (plays non-halt card first, then halt finishes!)
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'e0', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} }],
    hand: [
      { uid: 75, id: 'println', bugs: ['halt'] },
      { uid: 76, id: 'println' },
      { uid: 77, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.uid === 76 && hint.trace?.planner?.kind === 'lethal', 'halt-bugged card is placed LAST in 2-card lethal sequence');
  check(hint.trace.planner.steps[1].uid === 75, 'step 2 is the halt-bugged finisher');

  // 7e. `e404` dodge: ignores miss-prone single-target attacks, succeeds with `sure` / AoE attacks
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'e404', hp: 14, maxHp: 40, block: 0, alive: true, st: { dodge: 1 }, key: 'atk', move: { dmg: 20, times: 1 }, def: {} }],
    hand: [
      { uid: 80, id: 'borrowck' },
      { uid: 81, id: 'println' },
      { uid: 82, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null && hint.cardId === 'borrowck', 'does not claim deterministic lethal vs e404 dodge with miss-prone attacks');

  ab.hand = [
    { uid: 83, id: 'borrowck' },
    { uid: 84, id: 'turbofish' }, // sure + all, 7 dmg
    { uid: 85, id: 'turbofish' }, // 7 + 7 = 14 >= 14!
  ];
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'turbofish' && hint.trace?.planner?.kind === 'lethal', 'finds deterministic lethal vs e404 dodge using sure/AoE attacks');

  // 8. Unified Multi-Card Threshold Interrupts:
  // 8a. `mysql` 30-dmg `out` (scan 0 -> needs 26 HP dmg; `deprecated` 5+vuln -> `move_heavy` 25 = 30 >= 26!)
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'mysql', hp: 70, maxHp: 74, block: 0, alive: true, st: {}, scan: 0, key: 'out', move: { dmg: 30, times: 1 }, def: {} }],
    hand: [
      { uid: 90, id: 'borrowck' },
      { uid: 91, id: 'deprecated' },
      { uid: 92, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'deprecated', `2-card mysql interrupt plays deprecated first instead of weak 12-block borrowck (got ${hint.cardId})`);
  check(hint.reason === 'INTERRUPT', `labels 2-card mysql interrupt as INTERRUPT (got ${hint.reason})`);
  check(hint.trace?.planner?.kind === 'interrupt:mysql', `trace records interrupt:mysql (got ${hint.trace?.planner?.kind})`);

  // 8b. `tsla` 30-dmg `brakes` 2-card interrupt
  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'tsla', hp: 90, maxHp: 90, block: 0, alive: true, st: { brakes: 30 }, key: 'ram', move: { dmg: 22, times: 1 }, def: {} }],
    hand: [
      { uid: 100, id: 'borrowck' },
      { uid: 101, id: 'deprecated' },
      { uid: 102, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'deprecated' && hint.trace?.planner?.kind === 'interrupt:tsla', '2-card tsla brakes interrupt finds deprecated>move_heavy');

  // 8c. `sniper` 12-dmg flinch 2-card interrupt (`op_mark` 0E vuln -> `op_stab` 1E 8*1.5=12 >= 12!)
  resetBattle({
    energy: 1,
    run: { ops: true },
    enemies: [{ i: 0, id: 'sniper', hp: 50, maxHp: 50, block: 0, alive: true, took: 0, st: {}, key: 'shot', move: { dmg: 24, times: 1 }, def: {} }],
    hand: [
      { uid: 110, id: 'borrowck' },
      { uid: 111, id: 'op_mark' },
      { uid: 112, id: 'op_stab' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'op_mark' && hint.reason === 'FLINCH SNIPER', `2-card sniper flinch plays op_mark -> op_stab (got ${hint.cardId}/${hint.reason})`);
  check(hint.trace?.planner?.kind === 'interrupt:sniper', 'trace records interrupt:sniper');

  // 8d. `indie` 18-shell crack-stun 2-card interrupt (`println` 10 + `println` 10 = 20 >= 18 shell!)
  resetBattle({
    energy: 2,
    ch2: true,
    enemies: [{ i: 0, id: 'indie', hp: 60, maxHp: 60, block: 0, alive: true, st: { shell: 18 }, key: 'atk', move: { dmg: 22, times: 1 }, def: {} }],
    hand: [
      { uid: 120, id: 'borrowck' },
      { uid: 121, id: 'println' },
      { uid: 122, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'println' && hint.reason === 'CRACK SHELL', `2-card indie shell-crack stuns indie instead of blocking (got ${hint.cardId}/${hint.reason})`);
  check(hint.trace?.planner?.kind === 'interrupt:shell', 'trace records interrupt:shell');

  // 8e. Taunt guard: when another enemy has `taunt`, single-target interrupt planner does NOT pretend to bypass taunt!
  resetBattle({
    energy: 2,
    enemies: [
      { i: 0, id: 'trial', hp: 15, maxHp: 15, block: 0, alive: true, st: {}, key: 'wait', move: null, def: { taunt: true } },
      { i: 1, id: 'mysql', hp: 70, maxHp: 74, block: 0, alive: true, st: {}, scan: 0, key: 'out', move: { dmg: 30, times: 1 }, def: {} },
    ],
    hand: [
      { uid: 130, id: 'borrowck' },
      { uid: 131, id: 'deprecated' },
      { uid: 132, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'interrupt planner respects taunt and does not pretend single-target hits bypass taunt');

  // 9. Turn-based single-target `stats.weak` targets highest-threat attacking non-weak enemy (not idle high-HP foe!)
  autoCards.weak_skill = { id: 'weak_skill', type: 'skill', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { weak: 2 } };
  resetBattle({
    energy: 1,
    enemies: [
      { i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} },
      { i: 1, id: 'e1', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 22, times: 1 }, def: {} },
    ],
    hand: [{ uid: 140, id: 'weak_skill' }],
  });
  hint = autoApi.getBattleHint();
  check(hint.cardId === 'weak_skill' && hint.targetIdx === 1, `turn-based weak targets attacking enemy e1 over idle 90-HP e0 (got target ${hint.targetIdx})`);

  resetBattle({
    energy: 1,
    enemies: [
      { i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} },
      { i: 1, id: 'e1', hp: 40, maxHp: 40, block: 0, alive: true, st: { weak: 2 }, key: 'atk', move: { dmg: 22, times: 1 }, def: {} },
      { i: 2, id: 'e2', hp: 35, maxHp: 35, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} },
    ],
    hand: [{ uid: 141, id: 'weak_skill' }],
  });
  hint = autoApi.getBattleHint();
  check(hint.cardId === 'weak_skill' && hint.targetIdx === 2, `turn-based weak skips already-weak e1 to weaken attacking e2 (got target ${hint.targetIdx})`);

  // 10. V13 `op_order` kill bounce (`card.back -> 0E free` in hand!):
  // 10a. Single `op_order` (3E, 28 dmg) kills e0 (25 HP) -> bounces back at 0E -> kills e1 (26 HP) = exact 2-step 1-card lethal!
  autoCards.op_order = { id: 'op_order', ops: true, type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'kill', kw: [], n: { dmg: 28 } };
  autoCards.big_nuke = { id: 'big_nuke', type: 'attack', target: 'enemy', cost: 3, rarity: 'epic', school: 'neutral', kw: [], n: { dmg: 35 } };
  resetBattle({
    energy: 3,
    maxEnergy: 3,
    run: { ops: true },
    enemies: [
      { i: 0, id: 'e0', hp: 25, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} },
      { i: 1, id: 'e1', hp: 26, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} },
    ],
    hand: [
      { uid: 150, id: 'borrowck' },
      { uid: 151, id: 'op_order' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'op_order' && hint.targetIdx === 0, `op_order 0E bounce kills e0 first (got ${hint.cardId}->${hint.targetIdx})`);
  check(hint.trace?.planner?.kind === 'lethal', 'op_order bounce double-kill solved as lethal by comboPlanner');
  check(
    hint.trace.planner.steps.map(s => `${s.cardId}@${s.targetIdx}`).join('>') === 'op_order@0>op_order@1',
    `traces exact op_order@0>op_order@1 bounce lethal (got ${hint.trace.planner.steps.map(s => `${s.cardId}@${s.targetIdx}`).join('>')})`
  );

  // 10b. `op_order` does NOT refill energy for OTHER 3E cards (e1 = 33 HP > 28 dmg -> big_nuke is unaffordable at 0E!)
  ab.enemies[1].hp = 33;
  ab.hand.push({ uid: 152, id: 'big_nuke' });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'does NOT hallucinate op_order refilling energy to cast 3E big_nuke');

  // 10c. When `flags.again` is already spent, `op_order` does NOT bounce a 2nd time!
  ab.enemies[1].hp = 26;
  ab.flags = { again: true };
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'does not claim op_order bounce lethal when flags.again is already used');

  // 11. Safe Ch3 `pullLever` inside `planThresholdInterrupt` (tsla brakes, perp+mysql, and unsafe-margin refusal!)
  resetBattle({
    energy: 2,
    ch3: true,
    levers: 1,
    enemies: [{ i: 0, id: 'tsla', hp: 90, maxHp: 90, block: 0, alive: true, st: { brakes: 30 }, key: 'ram', move: { dmg: 24, times: 1 }, def: {} }],
    hand: [
      { uid: 160, id: 'borrowck' },
      { uid: 161, id: 'lv_whale' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.type === 'lever' && hint.reason === 'LEVER INTERRUPT', `pulls Ch3 lever to double lv_whale and interrupt tsla brakes (got ${hint.type}/${hint.reason})`);
  check(hint.trace?.planner?.kind === 'interrupt:tsla', 'traces lever interrupt as interrupt:tsla');

  // `lv_perp` (+1E) + lever unlocks 2E `lv_whale` at 1E to interrupt `mysql`
  resetBattle({
    energy: 1,
    ch3: true,
    levers: 1,
    player: { hp: 40, maxHp: 75, block: 0, st: { perp: 1 } },
    enemies: [{ i: 0, id: 'mysql', hp: 70, maxHp: 74, block: 0, alive: true, st: {}, scan: 0, key: 'out', move: { dmg: 30, times: 1 }, def: {} }],
    hand: [
      { uid: 162, id: 'borrowck' },
      { uid: 163, id: 'lv_whale' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.type === 'lever' && hint.reason === 'LEVER INTERRUPT', `lv_perp+lever unlocks 2E lv_whale to interrupt mysql (got ${hint.type}/${hint.reason})`);

  // Refuses unsafe lever interrupt when another attacker's unblocked damage would double into lethal!
  resetBattle({
    energy: 1,
    ch3: true,
    levers: 1,
    player: { hp: 20, maxHp: 75, block: 0, st: {} },
    enemies: [
      { i: 0, id: 'mysql', hp: 70, maxHp: 74, block: 0, alive: true, st: {}, scan: 0, key: 'out', move: { dmg: 30, times: 1 }, def: {} },
      { i: 1, id: 'e1', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} },
    ],
    hand: [
      { uid: 164, id: 'borrowck' },
      { uid: 165, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.type !== 'lever', `refuses unsafe Ch3 lever interrupt when remaining attacker doubles to lethal (got ${hint.type}/${hint.cardId})`);

  // 12. Thin local `planEnergyBudget`: mixed-cost exact energy packing & `flash` loan reserve
  autoCards.atk2e = { id: 'atk2e', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'neutral', kw: [], n: { dmg: 22 } };
  autoCards.atk1e = { id: 'atk1e', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 13 } };
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [
      { uid: 170, id: 'atk2e' },
      { uid: 171, id: 'atk1e' },
      { uid: 172, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'atk2e' && hint.reason === 'FULL ENERGY', `2E energy budget picks 2E 22-dmg atk2e instead of stranding 1E with atk1e (got ${hint.cardId}/${hint.reason})`);
  check(hint.trace?.planner?.kind === 'budget', 'traces exact energy-budget selection as kind=budget');

  // Respects Ch3 `flash` loan debt (`energy = 3, flash = 1 -> budget = 2` picks 2E atk2e, leaving exact 1E for flash!)
  resetBattle({
    energy: 3,
    ch3: true,
    player: { hp: 40, maxHp: 75, block: 0, st: { flash: 1 } },
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [
      { uid: 173, id: 'atk2e' },
      { uid: 174, id: 'atk1e' },
      { uid: 175, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'atk2e' && hint.trace?.planner?.budget === 2 && hint.trace?.planner?.flashReserve === 1, 'packs exact 2E budget while reserving 1E for Ch3 flash loan debt');

  // At `energy = 2, flash = 1 -> budget = 1`, plays 1E atk1e and never breaks flash loan reserve
  ab.energy = 2;
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'atk1e', `respects flash loan debt at 2E by playing 1E atk1e instead of 2E atk2e (got ${hint.cardId})`);

  // 13. Ch2 Copilot free zero-hallucination `Tab` lethal (`checkCh2TabLethal` beats high-score survival block!)
  resetBattle({
    energy: 1,
    ch2: true,
    tabs: 1,
    relics: new Set(['duck']),
    last: { uid: 999, id: 'move_heavy' }, // 17 * 0.7 = 11 dmg >= 10 HP!
    player: { hp: 25, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 10, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 30, times: 1 }, def: {} }],
    hand: [{ uid: 180, id: 'borrowck' }],
  });
  hint = autoApi.getBattleHint();
  check(hint.type === 'tab' && hint.reason === 'TAB LETHAL', `Ch2 safe duck Tab lethal fires even over urgent survival block (got ${hint.type}/${hint.reason})`);

  // Without `duck` / `tabsure` / `yolo` (15% hallucination risk), refuses risky Tab lethal and blocks instead!
  ab.relics = new Set();
  hint = autoApi.getBattleHint();
  check(hint.type === 'play' && hint.cardId === 'borrowck', `refuses unsafe 15%-hallucination Tab lethal and plays borrowck (got ${hint.type}/${hint.cardId})`);

  // 14. Realtime `realtimeWaitingBlock`: waits 1 tick (~1.36s) when `cd > 1.9s` for big shield, plays immediately when `cd <= 1.9s`!
  autoCards.small_blk = { id: 'small_blk', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 6 } };
  autoCards.big_blk = { id: 'big_blk', type: 'skill', target: 'self', cost: 2, rarity: 'rare', school: 'neutral', kw: [], n: { block: 20 } };
  resetBattle({
    energy: 1,
    maxEnergy: 3,
    rule: { dash: true },
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, cd: 2.6, def: {} }],
    hand: [
      { uid: 190, id: 'small_blk' },
      { uid: 191, id: 'big_blk' },
    ],
  });
  hint = autoApi.getBattleHint();
  check(hint === null, `realtime waits 1 energy tick at cd=2.6s for 2E 20-block instead of panic-playing 1E 6-block (got ${hint?.cardId})`);

  ab.enemies[0].cd = 1.4;
  hint = autoApi.getBattleHint();
  check(hint?.cardId === 'small_blk', `realtime plays 1E small_blk immediately when strike is imminent at cd=1.4s (got ${hint?.cardId})`);

  // 15. `op_tempo` (0E +hitsThisTurn energy) + `op_breath` / `lq_51` + `lq_run` dynamic scaling + `lq_flash` safety in comboPlanner!
  autoCards.op_tempo = { id: 'op_tempo', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: { draw: 0 } };
  autoCards.op_breath = { id: 'op_breath', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'kill', kw: [], n: { dmg: 12, per: 6 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * (b.playedThisTurn || 0) }) };
  autoCards.lq_51 = { id: 'lq_51', type: 'skill', target: 'all', cost: 1, rarity: 'legendary', school: 'pool', kw: ['exhaust'], n: { max: 5 } };
  autoCards.lq_run = { id: 'lq_run', type: 'attack', target: 'all', cost: 2, rarity: 'epic', school: 'pool', kw: [], n: { dmg: 12, per: 3 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * Math.max(0, b.player?.st?.liq || 0) }) };

  // `op_stab (1E, 8) -> op_stab (1E, 8) -> op_tempo (0E, +2E!) -> op_breath (2E, 12 + 6*3 = 30)` = 46 >= 44 HP lethal!
  resetBattle({
    energy: 2,
    run: { ops: true },
    enemies: [{ i: 0, id: 'e0', hp: 44, maxHp: 60, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 28, times: 1 }, def: {} }],
    hand: [
      { uid: 200, id: 'borrowck' },
      { uid: 201, id: 'op_stab' },
      { uid: 202, id: 'op_stab' },
      { uid: 203, id: 'op_tempo' },
      { uid: 204, id: 'op_breath' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'op_stab' && hint.trace?.planner?.kind === 'lethal', `op_tempo+op_breath lethal chains op_stab>op_stab>op_tempo>op_breath (got ${hint.cardId}/${hint.trace?.planner?.kind})`);
  check(
    hint.trace.planner.steps.map(s => s.cardId).join('>') === 'op_stab>op_stab>op_tempo>op_breath',
    `traces exact op_tempo+op_breath plan (got ${hint.trace.planner.steps.map(s => s.cardId).join('>')})`
  );

  // `lq_51` steals 4 enemy pride -> `+4 liq` -> `lq_run` scales `12 -> 12 + 3*4 = 24 >= 23` AoE lethal!
  resetBattle({
    energy: 3,
    ch3: true,
    enemies: [
      { i: 0, id: 'e0', hp: 23, maxHp: 40, block: 0, alive: true, st: { pride: 2 }, key: 'atk', move: { dmg: 22, times: 1 }, def: {} },
      { i: 1, id: 'e1', hp: 23, maxHp: 40, block: 0, alive: true, st: { pride: 2 }, key: 'atk', move: { dmg: 22, times: 1 }, def: {} },
    ],
    hand: [
      { uid: 205, id: 'borrowck' },
      { uid: 206, id: 'lq_51' },
      { uid: 207, id: 'lq_run' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'lq_51' && hint.trace?.planner?.kind === 'lethal', `lq_51+lq_run steals pride into liq for AoE lethal (got ${hint.cardId}/${hint.trace?.planner?.kind})`);

  // `lq_flash` unpaid flash-loan safety in `planThresholdInterrupt`: refuses suicidal `lq_flash` interrupt when 10 HP - 8 unpaid flash = 2 <= 4!
  resetBattle({
    energy: 0,
    ch3: true,
    player: { hp: 10, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'tsla', hp: 90, maxHp: 90, block: 0, alive: true, st: { brakes: 30 }, key: 'ram', move: { dmg: 24, times: 1 }, def: {} }],
    hand: [
      { uid: 208, id: 'lq_flash' },
      { uid: 209, id: 'move_heavy' },
      { uid: 210, id: 'move_heavy' },
      { uid: 211, id: 'println' }, // 3 cards = 3E spent -> 0E left -> 8 unpaid flash dmg -> 10-8 = 2 HP!
    ],
  });
  // Keep only 2E of cards (`move_heavy` + `move_heavy` = 34 >= 30) so 1E remains -> SAFE (0 unpaid flash);
  // then make `move_heavy` + `lv_whale` (1+2 = 3E -> 0E left -> 8 unpaid flash -> 2 HP <= 4) -> UNSAFE!
  ab.hand = [
    { uid: 208, id: 'lq_flash' },
    { uid: 209, id: 'move_heavy' },
    { uid: 210, id: 'lv_whale' }, // 1 + 2 = 3E spent -> 0E left -> 8 flash dmg -> 2 HP <= 4 (Wait: baselineProjHp is 10 - 24 = -14! So 2 HP > -14 SAVES LIFE!)
  ];
  // Now test when baseline survives (e.g. `borrowck` 12 blk or enemy hits for 4? No, `tsla` hits for 12 and player has 10 block -> baselineProjHp = 8 > 2 HP!)
  ab.player.block = 10;
  ab.enemies[0].move.dmg = 12; // baseline unblocked = 2 -> baselineProjHp = 8; with lq_flash spending all 3E -> projHp = 10 - 8 = 2 <= 4 and 2 < 8 -> REJECTED!
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, `refuses lq_flash interrupt that leaves 2 HP vs 8 HP baseline due to unpaid flash debt (got ${hint.cardId}/${hint.trace?.planner?.kind})`);

  // 16. `clippy` & `t_breaker` skip already-weakened attacking enemy to weaken non-weak attacking enemy!
  autoCards.clippy = { id: 'clippy', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'riir', kw: [], n: { block: 6, weak: 1 } };
  autoCards.t_breaker = { id: 't_breaker', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'tank', kw: [], n: { block: 7, weak: 2 } };
  resetBattle({
    energy: 1,
    enemies: [
      { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: { weak: 2 }, key: 'atk', move: { dmg: 22, times: 1 }, def: {} },
      { i: 1, id: 'e1', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 16, times: 1 }, def: {} },
    ],
    hand: [{ uid: 220, id: 'clippy' }],
  });
  hint = autoApi.getBattleHint();
  check(hint.cardId === 'clippy' && hint.targetIdx === 1, `clippy skips already-weak e0 to weaken attacking e1 (got target ${hint.targetIdx})`);

  ab.hand = [{ uid: 221, id: 't_breaker' }];
  hint = autoApi.getBattleHint();
  check(hint.cardId === 't_breaker' && hint.targetIdx === 1, `t_breaker skips already-weak e0 to weaken attacking e1 (got target ${hint.targetIdx})`);

  // 17. `st_cold` skips `stay` (`st_hodl`) & `borrow` (`mut_borrow`) to freeze unplayable 2E `lv_whale`,
  //     AND `ch3:preserve-cold` preserves an already-cold card from casual non-urgent play!
  autoCards.st_hodl = { id: 'st_hodl', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'stake', kw: ['stay'], n: { block: 6, grow: 5 } };
  resetBattle({
    energy: 1,
    ch3: true,
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 230, id: 'st_cold' },
      { uid: 231, id: 'st_hodl' },
      { uid: 232, id: 'mut_borrow' },
      { uid: 233, id: 'lv_whale' },
    ],
  });
  hint = autoApi.getBattleHint();
  check(hint.cardId === 'st_cold' && hint.pickUid === 233, `st_cold freezes 2E lv_whale instead of stay st_hodl or borrow mut_borrow (got pick ${hint.pickUid})`);

  // Preserve `cold: true` card when battle is non-urgent (enemy idle, non-lethal)
  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [{ uid: 234, id: 'lv_whale', cold: true }],
  });
  hint = autoApi.getBattleHint();
  check(hint.type === 'end', `preserves cold-marked lv_whale for next-turn -1 cost when non-urgent (got ${hint.type}/${hint.cardId})`);

  // 18. `lv_100x` plays BEFORE `lv_whale` when `levers === 0` and both affordable (unlocks 2x lever immediately!)
  autoCards.lv_100x = { id: 'lv_100x', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'lever', kw: [], n: { v: 1 } };
  resetBattle({
    energy: 3,
    ch3: true,
    levers: 0,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [
      { uid: 240, id: 'lv_whale' },
      { uid: 241, id: 'lv_100x' },
    ],
  });
  hint = autoApi.getBattleHint();
  check(hint.cardId === 'lv_100x', `plays lv_100x (+1 lever) BEFORE lv_whale when levers === 0 (got ${hint.cardId})`);

  // 19. `comboPlanner` post-play enemy block triggers (`go`, `gradient`, `sandwich`) prevent false multi-card lethals!
  resetBattle({
    energy: 2,
    enemies: [{ i: 0, id: 'go', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} }],
    hand: [
      { uid: 250, id: 'borrowck' },
      { uid: 251, id: 'println' },
      { uid: 252, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null && hint.cardId === 'borrowck', `does NOT hallucinate 2-card lethal on 20-HP go (+2 block after 1st attack, got ${hint.cardId})`);

  const origAsmC2 = autoCards.asm.cost;
  autoCards.asm.cost = 2;
  resetBattle({
    energy: 1,
    enemies: [{ i: 0, id: 'gradient', hp: 38, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} }],
    hand: [
      { uid: 253, id: 'borrowck' },
      { uid: 254, id: 'leak' }, // skill -> gradient gains +2 block!
      { uid: 255, id: 'asm' },  // 38 dmg leaves gradient at 2 HP!
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  autoCards.asm.cost = origAsmC2;
  check(hint.trace?.planner === null, 'does NOT hallucinate leak>asm lethal on 38-HP gradient (+2 block after skill leak)');

  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'sandwich', hp: 20, maxHp: 54, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} }],
    hand: [
      { uid: 256, id: 'borrowck' },
      { uid: 257, id: 'println' },
      { uid: 258, id: 'println' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'does NOT hallucinate 2-card lethal on 20-HP sandwich (+5 block after 1st attack)');

  // 20. `stable` `peg` hit-cap decrement unlocks exact 2-card lethal (`println` peels peg 1->0 for 8 dmg -> `move_heavy` lands full 17 dmg = 25 >= 24!)
  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'stable', hp: 24, maxHp: 50, block: 0, alive: true, st: { peg: 1 }, key: 'atk', move: { dmg: 24, times: 1 }, def: {} }],
    hand: [
      { uid: 260, id: 'borrowck' },
      { uid: 261, id: 'println' },
      { uid: 262, id: 'move_heavy' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'println' && hint.trace?.planner?.kind === 'lethal', `stable peg decrement solves println(8)->move_heavy(17)=25 lethal (got ${hint.cardId}/${hint.trace?.planner?.kind})`);

  // 21. `x_runs` (`flaws >= 2` -> attacks -1E) unlocks 3-card lethal at 2E!
  autoCards.x_runs = { id: 'x_runs', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { v: 1 } };
  resetBattle({
    energy: 2,
    player: { hp: 40, maxHp: 75, block: 0, st: { vuln: 1, owe: 1 } }, // 2 flaws (non-weak so full dmg)!
    enemies: [{ i: 0, id: 'e0', hp: 30, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 26, times: 1 }, def: {} }],
    hand: [
      { uid: 265, id: 'borrowck' },
      { uid: 266, id: 'x_runs' },     // 1E -> attacks cost -1E!
      { uid: 267, id: 'mut_borrow' }, // 2E -> 1E (15 dmg)
      { uid: 268, id: 'move_heavy' }, // 1E -> 0E (17 dmg) -> 15 + 17 = 32 >= 30!
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.cardId === 'x_runs' && hint.trace?.planner?.kind === 'lethal', `x_runs (-1E attacks at 2 flaws) unlocks x_runs>mut_borrow>move_heavy lethal (got ${hint.cardId}/${hint.trace?.planner?.kind})`);

  // 22. `hotlist` & `tsla` interrupt threshold respects post-block HP damage (does NOT count blocked damage!)
  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'hotlist', hp: 200, maxHp: 210, block: 15, alive: true, hurt: 0, st: { rank: 1 }, key: 'boom', move: { dmg: 38, times: 1 }, def: {} }],
    hand: [
      { uid: 270, id: 'borrowck' },
      { uid: 271, id: 'move_heavy' },
      { uid: 272, id: 'move_heavy' }, // 34 raw, but only 19 HP dmg after 15 block (< 30)!
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(hint.trace?.planner === null, 'does NOT claim hotlist interrupt when 15 block leaves post-block HP dmg < 30');

  // 23. `crop` `quote` retaliation anti-suicide: refuses non-lethal big hit that boosts `crop` attack into lethal!
  resetBattle({
    energy: 2,
    ch3: true,
    player: { hp: 10, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'crop', hp: 50, maxHp: 50, block: 0, alive: true, quote: 0, st: {}, key: 'quote', move: { dmg: 4, times: 1 }, def: {} }],
    hand: [{ uid: 275, id: 'lv_whale' }], // 22 dmg -> quote jumps to 22 -> +11 incoming -> 15 >= 10 HP lethal!
  });
  hint = autoApi.getBattleHint();
  check(hint.type === 'end', `refuses non-lethal hit on crop quote that would boost incoming damage into lethal (got ${hint.type}/${hint.cardId})`);

  // 24. Solo flipped `uturn` gates AoE attacks (does NOT heal flipped `uturn` with AoE!)
  resetBattle({
    energy: 2,
    ch3: true,
    enemies: [{ i: 0, id: 'uturn', hp: 50, maxHp: 60, block: 0, alive: true, st: { flip: 1 }, key: 'wait', move: null, def: {} }],
    hand: [
      { uid: 280, id: 'turbofish' },
      { uid: 281, id: 'lq_run' },
    ],
  });
  hint = autoApi.getBattleHint();
  check(hint.type === 'end', `gates AoE attacks against solo flipped uturn instead of healing it (got ${hint.type}/${hint.cardId})`);

  // 25. `clearPopupsAndDebuffs` clears Hard Mode `forget`/`owe`/`slow` and Ops `urge` marks!
  resetBattle({
    player: { hp: 40, maxHp: 75, block: 0, st: { weak: 2, forget: 1, owe: 1, slow: 1 } },
    enemies: [{ i: 0, id: 'e0', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [{ uid: 285, id: 'println', urge: 1, lock: 0 }],
  });
  autoApi.clearPopupsAndDebuffs();
  check(
    !ab.player.st.forget && !ab.player.st.owe && !ab.player.st.slow && ab.hand[0].urge === undefined && ab.hand[0].lock === undefined,
    'clearPopupsAndDebuffs clears forget/owe/slow debuffs and hand card urge/lock flags'
  );

  // 26. `comboPlanner` preserves HP with `op_both` (blocks trivial multi-card lethal, allows life-saving lethal) & excludes self-HP cards from `planEnergyBudget`!
  autoCards.op_both = { id: 'op_both', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'blood', kw: ['exhaust'], n: { mul: 2 }, up: { mul: 3 } };
  autoCards.op_cut = { id: 'op_cut', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'blood', kw: [], n: { hp: 2, dmg: 12 }, up: { dmg: 16 } };
  resetBattle({
    energy: 3,
    run: { ops: true },
    player: { hp: 60, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'guard', hp: 66, maxHp: 66, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 290, id: 'op_both' }, // 60 dmg, -30 HP
      { uid: 291, id: 'op_stab' }, // 8 dmg -> 68 >= 66 lethal, but -30 HP on a 12-dmg trash mob!
      { uid: 292, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.cardId !== 'op_both' && hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner refuses half-HP op_both+op_stab lethal on trivial 12-dmg guard (got ${hint.cardId}/${hint.trace?.planner?.kind})`
  );

  // When enemy incoming IS lethal (65 dmg at 60 HP), `comboPlanner` DOES use `op_both + op_stab` to save life!
  ab.enemies[0].move = { dmg: 65, times: 1 };
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind === 'lethal' && hint.trace.planner.steps.some(s => s.cardId === 'op_both'),
    `comboPlanner uses op_both+op_stab lethal to save life against lethal 65-dmg attack (got ${hint.cardId}/${hint.trace?.planner?.kind})`
  );

  // `planEnergyBudget` properly checks `selfCosts.selfHpCost` (does NOT bundle self-damaging `op_cut` as 0-self-HP!)
  resetBattle({
    energy: 2,
    run: { ops: true },
    player: { hp: 50, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'guard', hp: 90, maxHp: 90, block: 0, alive: true, st: {}, key: 'wait', move: null, def: {} }],
    hand: [
      { uid: 293, id: 'op_cut' },  // 1E, 12 dmg, -2 self HP
      { uid: 294, id: 'atk2e' },   // 2E, 22 dmg, 0 self HP
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'budget',
    `planEnergyBudget skips self-HP-cost op_cut via selfCosts.selfHpCost (got planner=${hint.trace?.planner?.kind})`
  );

  // 27. V14 `prod_later` (next-turn energy!) & `prod_ub` (random damage!) do NOT trigger phantom `comboPlanner` lethals!
  autoCards.prod_later = { id: 'prod_later', from: 'later', pic: 'later', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: ['exhaust'], n: { en: 2, draw: 1 } };
  autoCards.prod_ub = { id: 'prod_ub', from: 'ub', pic: 'ub', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], n: { hp: 2, lo: 1, hi: 28 } };
  resetBattle({
    energy: 1,
    run: { ch: 1, mode: 'prod' },
    player: { hp: 50, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 295, id: 'prod_later' },
      { uid: 296, id: 'atk2e' }, // costs 2E -> unaffordable at 1E since prod_later gives energy NEXT turn!
      { uid: 297, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner does NOT treat V14 prod_later as immediate +2E phantom lethal (got planner=${hint.trace?.planner?.kind})`
  );

  resetBattle({
    energy: 2,
    run: { ch: 1, mode: 'prod' },
    player: { hp: 50, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 22, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 298, id: 'prod_ub' },   // random 1..28 dmg (avg 14.5) -> must NOT count as deterministic lethal!
      { uid: 299, id: 'println' },   // 8 dmg
      { uid: 300, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner excludes random-damage V14 prod_ub from deterministic lethal search (got planner=${hint.trace?.planner?.kind})`
  );

  // 28. Realtime `planThresholdInterrupt` ignores non-imminent (`cd > 3.5s`) interrupt targets so it blocks imminent lethal!
  resetBattle({
    energy: 2,
    rule: { dash: true, rush: true },
    player: { hp: 10, maxHp: 75, block: 0, st: {} },
    enemies: [
      { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, cd: 1.5, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} },
      { i: 1, id: 'mysql', hp: 90, maxHp: 90, block: 0, alive: true, cd: 6.0, scan: 0, st: {}, key: 'out', move: { dmg: 30, times: 1 }, def: {} },
    ],
    hand: [
      { uid: 301, id: 'move_heavy' },
      { uid: 302, id: 'move_heavy' }, // 34 dmg would cut 6.0s mysql, NOT imminent 1.5s e0!
      { uid: 303, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.cardId === 'borrowck' && hint.trace?.planner === null,
    `realtime planThresholdInterrupt ignores non-imminent 6.0s mysql and blocks imminent 1.5s lethal (got ${hint.cardId}/${hint.trace?.planner?.kind})`
  );

  // 29. V17 Chapter 4 `comboPlanner` fixes: mid-combo `leader.bp` guard, `fragment` split guard, `nt_release` (`late:true`) + `usb`, `ad_root` lethal, and `gradle.done` interrupt!
  Object.assign(autoCards, {
    ad_root: { id: 'ad_root', ch: 4, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'adb', kw: [], n: {} },
    nt_release: { id: 'nt_release', ch: 4, type: 'attack', target: 'enemy', cost: 4, late: true, rarity: 'legendary', school: 'nat', kw: [], n: { dmg: 40 } },
  });

  // 29a. Mid-combo `leader.bp` cancel: playedThisTurn=2 & bp=4 -> 2nd card lands on #4 and gets cancelled, so NO phantom 2-card lethal!
  resetBattle({
    energy: 3,
    ch4: true,
    playedThisTurn: 2,
    enemies: [{ i: 0, id: 'leader', hp: 20, maxHp: 315, block: 0, alive: true, hitBp: {}, st: { bp: 4 }, key: 'kb', move: { dmg: 20, times: 1 }, def: { boss: true } }],
    hand: [
      { uid: 310, id: 'atk1e' }, // 13 dmg (slot #3)
      { uid: 311, id: 'atk1e' }, // slot #4 -> CANCELLED by leader.bp!
      { uid: 312, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner refuses phantom lethal whose 2nd step collides with leader.bp slot #4 (got ${hint.trace?.planner?.kind})`
  );

  // 29b. `fragment` split guard: non-lethal step 1 leaving `fragment` at >=6 HP splits it -> NO phantom 2-card lethal!
  resetBattle({
    energy: 2,
    ch4: true,
    enemies: [{ i: 0, id: 'fragment', hp: 20, maxHp: 40, block: 0, alive: true, copy: false, st: {}, key: 'cut', move: { dmg: 10, times: 1 }, def: {} }],
    hand: [
      { uid: 313, id: 'atk1e' }, // 13 dmg -> leaves 7 HP >= 6 -> splits fragment!
      { uid: 314, id: 'atk1e' },
      { uid: 315, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner blocks 2-card lethal that splits unsplit fragment at >=6 HP (got ${hint.trace?.planner?.kind})`
  );

  // 29c. `nt_release` (`late:true`) ignores `usb` 0-cost -> NO phantom 1E lethal!
  resetBattle({
    energy: 1,
    ch4: true,
    relics: new Set(['usb']),
    enemies: [{ i: 0, id: 'overtime', hp: 45, maxHp: 70, block: 0, alive: true, st: {}, key: 'nine', move: { dmg: 12, times: 1 }, def: {} }],
    hand: [
      { uid: 316, id: 'nt_release' }, // late:true -> costs 4E on Turn 1 despite usb!
      { uid: 317, id: 'atk1e' },
      { uid: 318, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.trace?.planner?.kind !== 'lethal',
    `comboPlanner does NOT apply usb 0-cost to late:true nt_release (got ${hint.trace?.planner?.kind})`
  );

  // 29d. `ad_root` enabler in `comboPlanner`: `ad_root` + `atk1e` solves 2-card lethal on `webview` (1 HP, 46 shell)!
  resetBattle({
    energy: 2,
    ch4: true,
    enemies: [{ i: 0, id: 'webview', hp: 1, maxHp: 1, block: 0, alive: true, st: { shell: 46 }, key: 'load', move: { dmg: 15, times: 1 }, def: {} }],
    hand: [
      { uid: 319, id: 'ad_root' },
      { uid: 320, id: 'atk1e' },
      { uid: 321, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.cardId === 'ad_root' && hint.trace?.planner?.kind === 'lethal',
    `comboPlanner uses ad_root + atk1e 2-card lethal to pierce 46-shell 1-HP webview (got ${hint.cardId}/${hint.trace?.planner?.kind})`
  );

  // 29e. `gradle` `done` interrupt (`build: 100`, 30 dmg): 2-card 14+ HP combo interrupts `done` via `planThresholdInterrupt`!
  resetBattle({
    energy: 2,
    ch4: true,
    player: { hp: 35, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'gradle', hp: 150, maxHp: 150, block: 0, alive: true, heat: 0, st: { build: 100 }, key: 'done', move: { dmg: 30, times: 1 }, def: { boss: true } }],
    hand: [
      { uid: 322, id: 'println' }, // 8 dmg
      { uid: 323, id: 'println' }, // 8 dmg -> 16 >= 14 rerolls gradle done!
      { uid: 324, id: 'borrowck' },
    ],
  });
  hint = autoApi.getBattleHint({ debug: true });
  check(
    hint.cardId === 'println' && hint.trace?.planner?.kind === 'interrupt:gradle_done',
    `comboPlanner plans 2-card interrupt against gradle.done(build=100) (got ${hint.cardId}/${hint.trace?.planner?.kind})`
  );

  console.log(`  [PASS] all ${passed} comboPlanner & tactical optimization assertions passed!`);
}
