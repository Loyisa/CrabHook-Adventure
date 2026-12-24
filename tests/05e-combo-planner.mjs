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

  console.log(`  [PASS] all ${passed} comboPlanner (multi-card lethal & threshold interrupt) assertions passed!`);
}
