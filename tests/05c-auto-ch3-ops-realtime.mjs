import assert from 'node:assert/strict';

import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5c. Smart Auto Battle AI (Play Advisor / CloneLoop / Ch3 / Ops / Realtime) ===');
  const { autoCards, ab, abv, autoState, autoEnv, autoH, autoApi } = createAutoBattleHarness();
  ab.enemies[1].alive = false;

  // 5z. Play Advisor (`getBattleHint`): works with `autoBattle: false` and ZERO side effects!
  autoH.cfg.autoBattle = false;
  const playedBeforeHint = ab.played.length;
  const endedBeforeHint = abv.ended;

  // 5z1) Interrupt hint + targetIdx + zero side effects
  ab.run = { dark: { light: 60 } };
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.hand = [{ uid: 340, id: 'borrowck' }, { uid: 341, id: 'dk_brick' }];
  let hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'getBattleHint returns play action when autoBattle is OFF');
  assert.equal(hint.uid, 341, 'recommends dk_brick uid to interrupt zombie lunge');
  assert.equal(hint.targetIdx, 0, 'points TARGET at lunging enemy 0');
  assert.equal(hint.reason, 'INTERRUPT', 'labels lunge break with INTERRUPT reason');
  assert.equal(ab.played.length, playedBeforeHint, 'getBattleHint has zero play side effects');
  assert.equal(ab.energy, 1, 'getBattleHint does not spend energy');
  assert.equal(ab.hand.length, 2, 'getBattleHint does not mutate hand');
  assert.equal(autoApi.stepAutoBattle(), false, 'stepAutoBattle stays disabled while autoBattle is OFF');

  // 5z2) Anti-revive & Kill All reasons
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 16, maxHp: 50, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 342, id: 'dk_kr' }, { uid: 343, id: 'dk_torch' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk_torch', 'hints dk_torch first before lethal on un-risen zombie');
  assert.equal(hint.reason, 'ANTI-REVIVE', 'labels un-risen zombie vuln primer as ANTI-REVIVE');

  ab.enemies[0].rose = true;
  ab.hand = [{ uid: 344, id: 'dk_kr' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'hints lethal play');
  assert.equal(hint.reason, 'KILL ALL', 'labels battle-winning card as KILL ALL');

  // 5z3) Popup, C++ inspector stuff, Chapter 2 tab/generate, and End Turn hints
  ab.popupCount = 1;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'popup', 'hints CLOSE POPUP when Windows popups exist');
  assert.equal(ab.popupCount, 1, 'popup hint does not close popup automatically');
  ab.popupCount = 0;

  ab.inspector = { locked: false, buf: [] };
  ab.hand = [{ uid: 345, id: 'nullptr' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'stuff', 'hints stuffing nullptr into C++ inspector');
  assert.equal(hint.slot, 'null', 'targets null slot for BSOD kill');
  assert.equal(hint.reason, 'BSOD KILL', 'labels nullptr stuff as BSOD KILL');
  ab.inspector = null;

  ab.run = { dark: null };
  ab.ch2 = true; ab.tabs = 1; ab.gen = true;
  ab.recent = [{ uid: 346, id: 'println' }, { uid: 347, id: 'move_heavy' }];
  ab.player.st = { tabsure: 1 };
  ab.energy = 0; ab.hand = [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'hints DeepSeek generate pick');
  assert.equal(hint.pickIdx, 1, 'selects stronger move_heavy at index 1');
  ab.ch2 = false; ab.gen = false; ab.recent = []; ab.player.st = {};

  ab.energy = 0;
  ab.hand = [{ uid: 348, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'hints END TURN when no beneficial plays remain');
  assert.equal(abv.ended, endedBeforeHint, 'end hint does not call bv.end()');

  // 5z4) Dragging a self card hides TARGET; dragging a single-target card aims TARGET even during END TURN; Vim quit3 shows CLICK 3X
  ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.hand = [{ uid: 349, id: 'borrowck' }, { uid: 350, id: 'dk_brick' }];
  abv.drag = { uid: 349 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.dragging, true, 'marks hint as dragging');
  assert.equal(hint.targetIdx, -1, 'hides enemy TARGET when player drags a self-block card');
  abv.drag = { uid: 350 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 0, 'aims TARGET at enemy 0 when player drags a single-target attack');
  abv.drag = null;

  ab.energy = 0; abv.q3 = true; abv.quitLeft = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'hints END TURN under Vim quit3');
  assert.equal(hint.reason, 'CLICK 3X', 'shows CLICK 3X reason for Vim quit3 end button');
  abv.q3 = false; abv.quitLeft = 0;

  // 5z5) Rich battle reason tags (`2X NEXT ATK`, `STRIP BLOCK`)
  ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 20, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} };
  ab.hand = [{ uid: 351, id: 'dk_crowbar' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'STRIP BLOCK', 'labels dk_crowbar into high enemy shield as STRIP BLOCK');

  ab.enemies[0].block = 0;
  ab.hand = [{ uid: 352, id: 'macro' }, { uid: 353, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'macro', 'hints macro before move_heavy');
  assert.equal(hint.reason, '2X NEXT ATK', 'labels macro as 2X NEXT ATK');

  // 5z6) Deep Auto Battle correctness checks:
  //   1) Active `player.st.catcher = 1` (from `d_catch`) negates Omega P2 999-dmg attack -> attacks instead of panic-blocking!
  ab.player.hp = 40; ab.player.block = 0; ab.player.st = { catcher: 1 }; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'omega', hp: 200, maxHp: 500, block: 0, alive: true, st: {}, key: 'free', move: { dmg: 999, times: 1 }, def: { omega: true } };
  ab.hand = [{ uid: 354, id: 'borrowck' }, { uid: 355, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'active catcher=1 zeroes caught 999-dmg incoming attack so AI attacks instead of panic-blocking');
  ab.player.st = {};

  //   2) `x_short` (1E, 1-turn `focus`) skips when 2E hand only has `mut_borrow (2E)` (cannot afford attack after `x_short`!)
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 356, id: 'x_short' }, { uid: 357, id: 'mut_borrow' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'mut_borrow', 'skips 1E x_short at 2E so it never strands 2E mut_borrow unplayable');
  ab.energy = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_short', 'plays 1E x_short at 3E when 2E mut_borrow is affordable afterward');

  //   3) `inj_tokens` (1E) does NOT steal last 1E from an attack on non-attacking turn, but plays FIRST at 2E!
  ab.energy = 1;
  ab.hand = [{ uid: 358, id: 'inj_tokens' }, { uid: 359, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'move_heavy', 'attacks with move_heavy on last 1E instead of letting inj_tokens strand it');
  ab.energy = 2;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'inj_tokens', 'plays inj_tokens FIRST at 2E before move_heavy hits for 1.5x');

  //   4) `x_paste`: 1E skips when only 0E/1E attacks exist; 0E `x_paste+` picks 1E `println` over 0E `x_free` (never 0-value 0E target)!
  ab.energy = 2;
  ab.hand = [{ uid: 360, id: 'x_paste' }, { uid: 361, id: 'x_free' }, { uid: 362, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.cardId, 'x_paste', '1E x_paste skips when only 0E/1E attacks exist (0 extra hits, 0 net energy)');
  ab.hand = [{ uid: 363, id: 'x_paste', up: true }, { uid: 364, id: 'x_free' }, { uid: 365, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_paste', '0E x_paste+ plays to discount a 1E attack');
  assert.equal(hint.pickUid, 365, '0E x_paste+ picks 1E println over 0E x_free (never wastes echo on 0-cost attack)');

  //   5) `x_mock` recognized as AoE `vuln` maker: plays BEFORE 2E `mut_borrow` AND prevents un-risen zombie revive!
  ab.energy = 3;
  ab.hand = [{ uid: 366, id: 'mut_borrow' }, { uid: 367, id: 'x_mock' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_mock', 'plays x_mock BEFORE 2E mut_borrow for 1.5x vuln damage');
  ab.run = { dark: { light: 60 } };
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 14, maxHp: 50, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.hand = [{ uid: 368, id: 'mut_borrow' }, { uid: 369, id: 'x_mock' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_mock', 'plays x_mock BEFORE lethal mut_borrow on un-risen zombie to prevent 50% revive');
  assert.equal(hint.reason, 'ANTI-REVIVE', 'labels x_mock against un-risen zombie as ANTI-REVIVE');
  ab.run = { dark: null };

  //   6) `d_important` strips `block` ONLY (NOT `st.shell`!): does NOT falsely claim KILL ALL on 35-HP + 14-shell wrapper!
  ab.enemies[0] = { i: 0, id: 'wrapper', hp: 35, maxHp: 50, block: 20, alive: true, st: { shell: 14 }, key: 'call', move: { dmg: 8, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 370, id: 'd_important' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL ALL', 'd_important strips block but NOT shell (35+14=49 > 40 dmg)');

  //   7) Hard Mode `vuln` bug anti-suicide & `limit` bug ordering (`headphone` immune to weak)!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} };
  ab.player.hp = 18; ab.player.block = 0; ab.player.st = {}; ab.energy = 1;
  ab.hand = [{ uid: 371, id: 'println', bugs: ['vuln'] }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks self-vuln bugged attack when 14*1.5=21 incoming would kill 18-HP player');

  ab.player.hp = 60; ab.energy = 2;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.hand = [{ uid: 372, id: 'println', bugs: ['limit'] }, { uid: 373, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 373, 'plays clean attack BEFORE limit-bugged attack so remaining attacks avoid -25% weak');
  ab.relics.add('headphone');
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 372, 'with headphone (weak-immune), limit-bugged 1.35x attack is no longer delayed');
  ab.relics.delete('headphone');

  //   8) Full 10-card hand (`freeHandSlots === 1`): plays non-exhausting 0-cost `dk_manual` when it is the ONLY playable card, delays when another playable card exists!
  ab.energy = 0;
  ab.hand = [
    { uid: 374, id: 'dk_manual' },
    { uid: 375, id: 'nullptr' }, { uid: 376, id: 'nullptr' }, { uid: 377, id: 'nullptr' },
    { uid: 378, id: 'nullptr' }, { uid: 379, id: 'nullptr' }, { uid: 380, id: 'nullptr' },
    { uid: 381, id: 'nullptr' }, { uid: 382, id: 'nullptr' }, { uid: 383, id: 'nullptr' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk_manual', 'plays non-exhausting 0-cost dk_manual at 10-card hand when no other card is playable');
  ab.energy = 1;
  ab.hand[1] = { uid: 384, id: 'println' };
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'plays println first at 10-card hand before drawing with dk_manual');

  // 5z7) Future-proof 0-cost `clone+` <-> `clone+` & `fork_fork` -> `clone` infinite loop engine:
  //   1) 2x `clone+` with NO payoff does NOT loop (ends turn cleanly!)
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.relics = new Set(); ab.exhaust = []; ab.draw_ = []; ab.discard = [];
  ab.energy = 1;
  ab.hand = [{ uid: 390, id: 'clone' }, { uid: 391, id: 'clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'never loops 2x clone+ when no loop payoff exists');

  //   2) With `d_effect` in hand, plays `d_effect` FIRST, then loops `temp clone+` targeting permanent `clone+` (`CLONE LOOP`)!
  ab.hand = [{ uid: 392, id: 'clone' }, { uid: 393, id: 'clone', temp: true }, { uid: 394, id: 'd_effect' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'd_effect', 'plays d_effect enabler power BEFORE starting clone loop');
  ab.player.st = { effect: 14 };
  ab.hand = [{ uid: 392, id: 'clone' }, { uid: 393, id: 'clone', temp: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 393, 'plays temp clone+ first so it exhausts and preserves permanent clone+');
  assert.equal(hint.pickUid, 392, 'targets permanent clone+ as template for CLONE LOOP');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels clone infinite combo as CLONE LOOP');

  //   3) Hazard guardrail: `cite` `rule_skill` active blocks suicide clone loop when !godMode!
  ab.player.st = { effect: 14, rule_skill: 1 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses to clone-loop into cite rule_skill self-damage hazard');
  ab.player.st = {};

  //   4) `drop` exhaust pumping: loops while `drop` is below lethal (`5 < 25`), then stops immediately & fires `drop` (`KILL ALL`) once lethal (`5+4*5=25`)!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.exhaust = [];
  ab.energy = 1;
  ab.hand = [{ uid: 395, id: 'clone' }, { uid: 396, id: 'clone', temp: true }, { uid: 397, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 396, 'pumps temp clone+ into exhaust while drop (5 dmg) is below 25-HP lethal');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels exhaust pump as CLONE LOOP');
  ab.exhaust = [{}, {}, {}, {}, {}];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'drop', 'stops clone loop immediately once drop reaches exact 25-HP lethal');
  assert.equal(hint.reason, 'KILL ALL', 'fires pumped drop as KILL ALL');
  ab.exhaust = [];

  //   5) `fork_fork` ignites loop with a single `clone` when `fork_army` payoff is in hand!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.hand = [{ uid: 398, id: 'fork_fork' }, { uid: 399, id: 'clone' }, { uid: 400, id: 'fork_army' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fork_fork', 'uses fork_fork to ignite clone loop for fork_army');
  assert.equal(hint.pickUid, 399, 'fork_fork targets clone to spawn 0-cost temp clone');

  //   6) `gpl` defense loop: loops while `needBlock > 0`, stops immediately once `curBlock >= incomingDmg`!
  ab.relics = new Set(['gpl']);
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.block = 0;
  ab.hand = [{ uid: 401, id: 'clone' }, { uid: 402, id: 'clone', temp: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'loops temp clone+ with gpl relic to build free defensive block');
  ab.player.block = 12;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'stops gpl defense loop immediately once incoming 12 dmg is fully blocked');

  //   7) Future-proof runtime `pickOf` probe: if game ever patches `CARDS.clone.pickOf` to ban `clone`, auto-disables cleanly!
  ab.player.block = 0;
  autoCards.clone.pickOf = c => c.id !== 'clone';
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'auto-disables clone loop immediately if game ever patches clone.pickOf');
  delete autoCards.clone.pickOf;
  ab.relics = new Set();

  // 5z8) `clone` + `fork_fork+` Super-Infinite Engine (0E infinite copies of ANY card in hand!),
  //      value-based `clone`/`fork_fork` targeting (`d_important`, `t_double`, `fork_upstream`), and `x_blame` raw AoE lethal!
  //   1) State A -> State B -> State C -> Fire Free Payload -> back to State A at 0 energy with NO relics/powers!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.energy = 0;
  ab.hand = [
    { uid: 410, id: 'clone' },
    { uid: 411, id: 'clone' },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'Super-Loop State A (C=2, F=1): plays 0E clone');
  assert.equal(hint.pickUid, 412, 'Super-Loop State A copies fork_fork+ to enter State B');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 414, id: 'fork_fork', up: true, temp: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 414, 'Super-Loop State B (C=1, F=2): plays temp fork_fork+ first');
  assert.equal(hint.pickUid, 411, 'Super-Loop State B copies clone to spawn 2x 0E temp clones (State C)');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 415, id: 'clone', temp: true },
    { uid: 416, id: 'clone', temp: true },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'Super-Loop State C (C=3, F=1): plays temp clone');
  assert.equal(hint.pickUid, 413, 'Super-Loop State C copies payload println for free');

  ab.hand = [
    { uid: 411, id: 'clone' },
    { uid: 416, id: 'clone', temp: true },
    { uid: 412, id: 'fork_fork', up: true },
    { uid: 413, id: 'println' },
    { uid: 417, id: 'println', temp: true, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 417, 'Super-Loop immediately fires freshly minted free temp println before starting next cycle');

  //   2) Value-based `clone` / `fork_fork` target selection:
  //      - `clone` chooses 40-dmg `d_important` (dirty) over 7-block `tab_prompt` (rare)!
  ab.energy = 1;
  ab.hand = [
    { uid: 418, id: 'clone' },
    { uid: 419, id: 'tab_prompt' },
    { uid: 420, id: 'd_important' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'plays 0E clone');
  assert.equal(hint.pickUid, 420, 'value-based clone picks 40-dmg dirty d_important over rare 7-block tab_prompt');

  //      - `fork_fork` chooses exponential `t_double` over `t_switch` when Tank has 20 block!
  ab.player.block = 20;
  ab.hand = [
    { uid: 421, id: 'fork_fork' },
    { uid: 422, id: 't_double' },
    { uid: 423, id: 't_switch' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fork_fork', 'plays 0E fork_fork');
  assert.equal(hint.pickUid, 422, 'value-based fork_fork copies exponential t_double (20->40->80) over t_switch (20 dmg)');
  ab.player.block = 0;

  //      - `clone` can copy `fork_upstream` when discard has >= 2 eligible cards!
  ab.discard = [{ id: 'x_rewrite' }, { id: 'mut_borrow' }];
  ab.hand = [{ uid: 424, id: 'clone' }, { uid: 425, id: 'fork_upstream' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'plays 0E clone to double fork_upstream');
  assert.equal(hint.pickUid, 425, 'clone targets fork_upstream when discard has >= 2 eligible cards');
  ab.discard = [];

  //   3) `x_blame` (`st.blame = 3`): `leak` (3 self-HP -> 9 raw AoE!) kills 9-HP + 50-block enemy even with 0 other cards!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 9, maxHp: 50, block: 50, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.player.hp = 40; ab.player.st = { blame: 3 }; ab.energy = 0;
  ab.hand = [{ uid: 426, id: 'leak' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'leak', 'fires leak even without energy need when blame reflection kills all enemies');
  assert.equal(hint.reason, 'KILL ALL', 'spots raw AoE blame lethal through 50 enemy block');
  ab.player.st = {};

  // 5z9) DeepSeek `GEN LOOP` ignition, `macro * echo` stacking, `x_paste + n2` cost-inflation combo, & `hand_masterpiece` exponential craft!
  //   1) DeepSeek `generate(clone)` immediately ignites `clone + fork_fork+` Super-Loop from just 1 `clone` + 1 `fork_fork+` in hand!
  ab.enemies[0] = { i: 0, id: 'e0', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.ch2 = true; ab.gen = true; ab.tabs = 1; ab.energy = 0;
  ab.recent = [{ uid: 901, id: 'println' }, { uid: 902, id: 'clone' }];
  ab.hand = [
    { uid: 430, id: 'clone' },
    { uid: 431, id: 'fork_fork', up: true },
    { uid: 432, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'DeepSeek generates clone mid-turn to ignite Super-Loop');
  assert.equal(hint.pickIdx, 1, 'picks clone at recent index 1 over println');
  assert.equal(hint.reason, 'GEN LOOP', 'labels loop-igniting DeepSeek generation as GEN LOOP');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.recent = [];

  //   2) `macro` active multiplies `echo >= 2` attack (`f = 2 * echo`) instead of letting normal `move_heavy` steal `macro`!
  ab.player.st = { macro: 1 }; ab.energy = 1;
  ab.hand = [
    { uid: 433, id: 'move_heavy' },
    { uid: 434, id: 'x_rewrite', echo: 3, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 434, 'feeds active macro to echo=3 x_rewrite (6x hits!) instead of letting move_heavy steal macro');
  ab.player.st = {};

  //   3) `x_paste` + `n2` attack: plays cheap `println` FIRST to inflate `n2` attack cost (1->2E) before `x_paste` echoes it!
  ab.playedThisTurn = 0; ab.energy = 2;
  ab.hand = [
    { uid: 435, id: 'x_paste' },
    { uid: 436, id: 'x_hit', bugs: ['n2'] },
    { uid: 437, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 437, 'plays cheap println FIRST to inflate n2-bugged x_hit cost (1->2E) for x_paste echo');
  ab.playedThisTurn = 1; ab.energy = 1;
  ab.hand = [
    { uid: 435, id: 'x_paste' },
    { uid: 436, id: 'x_hit', bugs: ['n2'] },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 435, 'now fires x_paste on cost-inflated 2E n2-bugged x_hit for free 2x echo');
  assert.equal(hint.pickUid, 436, 'targets inflated n2-bugged x_hit with x_paste');
  ab.playedThisTurn = 0;

  //   4) `hand_masterpiece` exponential `craft` doubling (`craft = 4`): `x_paste` picks `hand_masterpiece` (quadruples craft 4->16!) over 15-dmg `mut_borrow`!
  ab.player.st = { craft: 4 }; ab.energy = 2;
  ab.hand = [
    { uid: 438, id: 'x_paste' },
    { uid: 439, id: 'mut_borrow' },
    { uid: 440, id: 'hand_masterpiece' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.pickUid, 440, 'x_paste chooses hand_masterpiece at craft=4 for exponential craft*4 doubling over mut_borrow');
  ab.player.st = {};

  // 5z10) Dynamic `clone` / `fork_fork` copy prioritization, 1E/0E loop ignition, power-card cloning, lethal-survival guard, manual pick-modal fallback, & `GEN LOOP` priority!
  autoCards.clone.cost = 1;
  autoCards.clone.up = { cost: 0 };
  ab.enemies[0] = { i: 0, id: 'e0', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.hp = 60; ab.player.maxHp = 75; ab.player.block = 0; ab.player.st = {}; ab.exhaust = []; ab.relics = new Set();

  //   1) 1-cost unupgraded `clone` copies 2E `ds_charge` BEFORE playing `ds_charge` directly!
  ab.energy = 3;
  ab.hand = [{ uid: 441, id: 'clone' }, { uid: 442, id: 'ds_charge' }, { uid: 443, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 441, '1E unupgraded clone plays BEFORE 2E ds_charge so ds_charge is cloned first');
  assert.equal(hint.pickUid, 442, '1E clone selects high-value ds_charge over println');

  //   2) 0-cost `clone+` copies 0E `coffee` BEFORE playing `coffee` out of hand!
  ab.energy = 3;
  ab.hand = [{ uid: 444, id: 'clone', up: true }, { uid: 445, id: 'coffee' }, { uid: 446, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 444, '0E clone+ plays BEFORE 0E coffee so coffee is cloned before exhausting');
  assert.equal(hint.pickUid, 445, '0E clone+ selects coffee as copy target');

  //   3) `clone` values stackable powers (`d_effect`, `martyr`) above `println` and clones them BEFORE playing them!
  ab.energy = 3;
  ab.hand = [{ uid: 447, id: 'clone' }, { uid: 448, id: 'd_effect' }, { uid: 449, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 447, '1E clone copies d_effect power BEFORE playing d_effect');
  assert.equal(hint.pickUid, 448, 'evalCopyTargetValue ranks d_effect power well above println');

  //   4) 1E `clone` lethal-survival guard: blocks with `borrowck` when 1E left + lethal incoming dmg + non-lethal target; STILL clones `x_rewrite` when it kills!
  ab.energy = 1; ab.player.hp = 18; ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 25, times: 1 }, def: {} };
  ab.hand = [{ uid: 450, id: 'clone' }, { uid: 451, id: 'x_rewrite' }, { uid: 452, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 452, '1E clone yields to survival block when spending last 1E on non-lethal x_rewrite would die');
  ab.enemies[0].hp = 55;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 450, '1E clone STILL copies x_rewrite at 1E when 60-dmg x_rewrite kills lethal enemy');
  ab.player.hp = 60;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };

  //   5) 2x unupgraded 1E `clone` + 1E `drop` at 1E (NO `thermal`!) ignites `CLONE LOOP` by paying 1E once -> loops 0E temp clone -> finishes via 0E temp drop!
  ab.energy = 1; ab.exhaust = [];
  ab.hand = [{ uid: 453, id: 'clone' }, { uid: 454, id: 'clone' }, { uid: 455, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 453, '2x 1E clone + drop at 1E ignites clone loop instead of weak single drop copy');
  assert.equal(hint.pickUid, 454, '2x 1E clone targets second clone to spawn 0E temp clone');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels 1E clone ignition as CLONE LOOP');

  //   6) 2x 0E `clone+` + 1E `drop` at 0E loops until lethal, then clones `drop` into free 0E finisher!
  ab.energy = 0; ab.exhaust = [];
  ab.hand = [{ uid: 456, id: 'clone', up: true }, { uid: 457, id: 'clone', up: true }, { uid: 458, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', '2x 0E clone+ + 1E drop loops even at 0 energy');
  assert.equal(hint.pickUid, 457, 'loops clone+ -> clone+ while drop is non-lethal');
  ab.exhaust = Array.from({ length: 20 }, (_, i) => ({ uid: 800 + i, id: 'println' }));
  hint = autoApi.getBattleHint();
  assert.equal(hint.pickUid, 458, 'stops looping once drop reaches lethal and clones drop for 0E at 0 energy');
  ab.exhaust = [];

  //   7) Super-loop (`2x clone+` + `fork_fork+` + `x_rewrite`) does NOT stall on a dead 0E `temp t_double` (0 block)!
  ab.energy = 0; ab.player.block = 0;
  ab.hand = [
    { uid: 459, id: 'clone', up: true },
    { uid: 460, id: 'clone', up: true },
    { uid: 461, id: 'fork_fork', up: true },
    { uid: 462, id: 'x_rewrite' },
    { uid: 463, id: 't_double', temp: true, free: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'super-loop ignores dead 0E temp t_double with 0 block instead of stalling');
  assert.equal(hint.pickUid, 461, 'super-loop State A clones fork_fork+');

  //   8) Play Advisor manual pick-modal fallback (`bv.locked`) recommends `CLONE LOOP` target even without matching `lastPickHint`!
  ab.energy = 0; ab.exhaust = [];
  ab.hand = [{ uid: 464, id: 'clone', up: true }, { uid: 465, id: 'clone', up: true }, { uid: 466, id: 'drop' }];
  abv.locked = true;
  autoEnv.doc.querySelectorAll = sel =>
    sel === '.modal .row > button.card[data-uid]'
      ? [{ getAttribute: () => '465' }, { getAttribute: () => '466' }]
      : [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'pick', 'bv.locked manual pick modal returns pick hint');
  assert.equal(hint.pickUid, 465, 'manual pick modal fallback highlights second clone for CLONE LOOP');
  assert.equal(hint.reason, 'CLONE LOOP', 'manual pick modal fallback labels target as CLONE LOOP');
  abv.locked = false;
  autoEnv.doc.querySelectorAll = () => [];

  //   9) DeepSeek `GEN LOOP` still fires even when a high-scoring card (`coffee` > 800) is playable in hand!
  ab.ch2 = true; ab.gen = true; ab.tabs = 1; ab.energy = 3;
  ab.recent = [{ uid: 910, id: 'println' }, { uid: 911, id: 'clone', up: true }];
  ab.hand = [{ uid: 467, id: 'clone', up: true }, { uid: 468, id: 'coffee' }, { uid: 469, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'generate', 'DeepSeek GEN LOOP fires even when coffee/clone+ scores > 800');
  assert.equal(hint.reason, 'GEN LOOP', 'labels high-priority DeepSeek loop ignition as GEN LOOP');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.recent = [];
  autoCards.clone.cost = 0;
  delete autoCards.clone.up;

  // 5z11) Slim Crab (`svelte`, `slim: true`) + `clone` loop & post-loop `maxPlaysLimit` headroom!
  //   1) `svelte` (`slim: true`, 36 HP): once un-slimmed `drop` >= 35 (exhaust = 8 -> 37 dmg), `clone` STOPS looping
  //      and copies `drop` (even over `borrowck`!) instead of misreading `drop` as 1 dmg and looping to 34 plays!
  ab.enemies[0] = { i: 0, id: 'svelte', hp: 36, maxHp: 36, block: 0, alive: true, slim: true, st: {}, key: 'vanish', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0; ab.playedThisTurn = 8;
  ab.exhaust = Array.from({ length: 8 }, (_, i) => ({ uid: 850 + i, id: 'println' }));
  ab.hand = [{ uid: 470, id: 'clone' }, { uid: 471, id: 'clone' }, { uid: 472, id: 'drop' }, { uid: 473, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'COPY CARD', 'stops clone loop vs slim svelte once un-slimmed drop reaches lethal (37 >= 35)');
  assert.equal(hint.pickUid, 472, 'copies lethal drop over borrowck even while svelte slim shield is still active');

  //   2) After 35 plays in a clone loop, spending `clone` to copy `drop` (leaving only 1 clone -> `cloneLoopAvailable = false`)
  //      MUST NOT collapse `maxPlaysLimit` back to 25 and prematurely END TURN before firing the freshly cloned `drop(t)`!
  ab.enemies[0] = { i: 0, id: 'boss', hp: 130, maxHp: 130, block: 0, alive: true, slim: false, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0; ab.playedThisTurn = 35;
  ab.exhaust = Array.from({ length: 33 }, (_, i) => ({ uid: 860 + i, id: 'println' }));
  ab.hand = [{ uid: 474, id: 'drop' }, { uid: 475, id: 'drop', temp: true, free: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'does not prematurely END TURN after 35 clone-loop plays when temp finisher drop is ready');
  assert.equal(hint.uid, 475, 'fires freshly cloned 0E temp drop immediately on the same turn');
  assert.equal(hint.reason, 'KILL ALL', 'recognizes 137-dmg cloned drop as KILL ALL on 130HP boss');
  ab.playedThisTurn = 0; ab.exhaust = [];

  // 5z12) Special enemy mechanic guards for `clone` loops (`e404` dodge, `painter` fan armor, `gradient` +2 block, `bsod` unkillable cap, `nginx` 502 probe, `thermal`+`d_effect` 1E ordering, & `react`+`t_zero`+`gpl`)!
  ab.turn++;
  //   1) `e404` (`dodge: 1`, 40 HP): stops pumping `drop` at 41 on-hit dmg (`exhaust = 9`) instead of over-stacking to 80 dmg!
  ab.enemies[0] = { i: 0, id: 'e404', hp: 40, maxHp: 40, block: 0, alive: true, st: { dodge: 1 }, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 3; ab.exhaust = Array.from({ length: 9 }, (_, i) => ({ uid: 920 + i, id: 'println' }));
  ab.hand = [{ uid: 476, id: 'clone' }, { uid: 477, id: 'clone' }, { uid: 478, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'COPY CARD', 'stops clone loop vs dodge e404 at 1x lethal on-hit dmg instead of 2x over-stacking');
  assert.equal(hint.pickUid, 478, 'clones drop vs e404 to maximize independent 50% hit rolls');
  ab.exhaust = [];

  //   2) `painter` with 3 fans (`fork_army` 3 - 3 = 0 dmg/hit): does NOT stall-loop `clone` for 0 dmg!
  ab.enemies = [
    { i: 0, id: 'painter', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'fan_torch', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
    { i: 2, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 3, times: 1 }, def: { fan: true, minion: true } },
    { i: 3, id: 'fan_torch', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
  ];
  ab.hand = [{ uid: 479, id: 'clone' }, { uid: 480, id: 'clone' }, { uid: 481, id: 'fork_army' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'does not loop clone for 0-dmg/hit fork_army against 3-fan painter');

  //   3) `gradient` (+2 block per skill): skips 0-net `gpl`+`t_switch` loop and <=6-dmg `println` super-loop!
  ab.enemies = [{ i: 0, id: 'gradient', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'glow', move: { block: 8 }, def: {} }];
  ab.relics = new Set(['gpl']);
  ab.hand = [{ uid: 482, id: 'clone' }, { uid: 483, id: 'clone' }, { uid: 484, id: 't_switch' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'skips 0-net gpl+t_switch loop against gradient');
  ab.relics = new Set();
  ab.hand = [{ uid: 485, id: 'clone' }, { uid: 486, id: 'clone' }, { uid: 487, id: 'fork_fork', up: true }, { uid: 488, id: 'hand_line' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'skips 0-net 5-dmg hand_line super-loop against gradient (+6 block/cycle)');

  //   4) `bsod` (high HP unkillable in remaining pumps, 0 block): refuses to trigger 36-dmg BSOD nuke!
  ab.enemies = [{ i: 0, id: 'bsod', hp: 220, maxHp: 220, block: 0, alive: true, st: { progress: 60 }, key: 'drv', move: { dmg: 10, times: 1 }, def: {} }];
  ab.player.block = 0; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 489, id: 'clone' }, { uid: 490, id: 'clone' }, { uid: 491, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'refuses to pump bsod into 36-dmg blue screen when maxPumpPlays cannot kill 220HP bsod');
  ab.enemies[0].hp = 100; ab.enemies[0].maxHp = 100;
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'still loops and kills 100HP bsod cleanly within solo maxPumpPlays');

  //   5) `nginx` Turn 1 (`playedThisTurn === 0`): probes with disposable `println` FIRST before risking 502 discard on `clone` (while protecting last 1E when 1E ignite needed)!
  ab.enemies = [{ i: 0, id: 'nginx', hp: 56, maxHp: 56, block: 0, alive: true, st: {}, key: 'up', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 3; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 492, id: 'clone' }, { uid: 493, id: 'clone' }, { uid: 494, id: 'drop' }, { uid: 495, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 495, 'probes nginx Turn-1 502 check with disposable println before risking permanent clone');
  autoCards.clone.cost = 1; autoCards.clone.up = { cost: 0 };
  ab.energy = 1;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 492, 'does NOT burn last 1E on nginx probe when 1E is needed to ignite 2x 1E clone loop');

  //   6) `2x 1E clone` + `1E d_effect` + `thermal` at `1E`: ignites `clone` loop FIRST instead of bricking at 0E on `d_effect`!
  ab.enemies = [{ i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.relics = new Set(['thermal']); ab.energy = 1;
  ab.hand = [{ uid: 496, id: 'clone' }, { uid: 497, id: 'clone' }, { uid: 498, id: 'd_effect' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 496, 'at 1E with thermal, ignites 1E clone loop FIRST instead of spending last 1E on d_effect and bricking clones');
  ab.energy = 2;
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 498, 'at 2E, plays 1E d_effect FIRST while keeping 1E to ignite clone loop');
  autoCards.clone.cost = 0; delete autoCards.clone.up;

  //   7) `react` (`useEffect`): active `t_zero` + `gpl` (+4 block & +10 dmg per 2 plays) safely crushes `react`!
  ab.enemies = [{ i: 0, id: 'react', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'state', move: { dmg: 10, times: 1 }, def: {} }];
  ab.relics = new Set(['gpl']); ab.player.st = { zero: 5 }; ab.energy = 0;
  ab.hand = [{ uid: 499, id: 'clone' }, { uid: 500, id: 'clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'allows t_zero + gpl clone loop against react since +4 block & +10 dmg outscales useEffect');
  ab.player.st = {}; ab.relics = new Set();

  // 5z13) Chapter 3 Auto Battle & Play Advisor: Fake News/Debunk, Ch3 Bosses (`deepfake`, `uturn`, `dao`, `shitcoin`), Leverage (`Tab`), Secondary Pickers, Alameda Live & Dash!
  ab.turn++;
  ab.ch3 = true; ab.levers = 0; ab.lever = 0; ab.flags = {}; ab.player.hp = 60; ab.player.block = 0; ab.player.st = {};
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];

  //   1) `fc_image` fires BEFORE `fc_chain` debunks the sole fake card in hand (2x dmg while fake still in hand)!
  ab.energy = 2;
  ab.hand = [{ uid: 501, id: 'fc_chain' }, { uid: 502, id: 'fc_image' }, { uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_image', 'plays fc_image BEFORE fc_chain so 2x fake-in-hand bonus triggers before debunking');

  //   2) Debunk prioritizes `fc_chain` (`DEBUNK FAKE`); without debunk, exhausts unprotected `fn_key` (`CLEAR FAKE`); skips `fn_key` when `flags.seen` or `ledger` protects!
  ab.hand = [{ uid: 501, id: 'fc_chain' }, { uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks fn_key with fc_chain instead of spending energy on fake directly');
  assert.equal(hint.reason, 'DEBUNK', 'labels debunking fake news as DEBUNK');

  ab.hand = [{ uid: 503, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fn_key', 'exhausts unprotected fn_key to avoid end-of-turn Panic Sell');
  assert.equal(hint.reason, 'CLEAR FAKE', 'labels exhausting unprotected fake news as CLEAR FAKE');

  ab.flags = { seen: true };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips fn_key when fc_seen (flags.seen) already protects from Panic Sell');
  ab.flags = {};
  ab.relics = new Set(['ledger']);
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips fn_key when ledger relic protects from Panic Sell');
  ab.relics = new Set();

  //   3) `deepfake` vs `deepfake_x`: ALWAYS aims at real `deepfake`, NEVER wastes attack on decoy `deepfake_x`!
  ab.enemies = [
    { i: 0, id: 'deepfake_x', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} },
    { i: 1, id: 'deepfake', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 504, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'targets real deepfake instead of 10-HP decoy deepfake_x');

  //   4) Flipped `uturn` (`st.flip: 1`): skips attacking sole flipped `uturn` (would heal it), while `st_halving` still cuts raw HP!
  ab.enemies = [{ i: 0, id: 'uturn', hp: 60, maxHp: 60, block: 0, alive: true, st: { flip: 1 }, key: 'atk', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 505, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses to attack sole flipped uturn (would heal it)');
  ab.hand = [{ uid: 506, id: 'st_halving' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_halving', 'still plays raw-HP-halving st_halving against flipped uturn');

  //   5) `dao` (`st.quorum: 1`): plays non-attack skill to `VETO FOE`!
  ab.enemies = [{ i: 0, id: 'dao', hp: 80, maxHp: 80, block: 0, alive: true, st: { quorum: 1 }, key: 'vote', move: { dmg: 20, times: 1 }, def: {} }];
  ab.player.block = 30; ab.energy = 1;
  ab.hand = [{ uid: 507, id: 'println' }, { uid: 508, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'borrowck', 'plays non-attack skill to veto dao quorum instead of attacking');
  assert.equal(hint.reason, 'VETO FOE', 'labels dao quorum skill veto as VETO FOE');

  //   6) `shitcoin` (`key: 'rug'`): skips pure block when `shitcoin` is sole attacker, prioritizes `fc_unplug` (`CANCEL FOE`)!
  ab.enemies = [{ i: 0, id: 'shitcoin', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'rug', move: { dmg: 16, times: 1 }, def: {} }];
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 509, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips pure block card when shitcoin rug would strip all block');
  ab.hand = [{ uid: 509, id: 'borrowck' }, { uid: 510, id: 'fc_unplug' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_unplug', 'uses fc_unplug to cancel shitcoin rug');
  assert.equal(hint.reason, 'CANCEL FOE', 'labels fc_unplug interrupt as CANCEL FOE');

  //   7) Chapter 3 Leverage (`Tab` -> `b.pullLever()`): `FREE LEVER` with `whitepaper` or `lv_whale`, `LEVER LETHAL` on 2x kill, refuses unsafe lever!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} }];
  ab.levers = 1; ab.lever = 0; ab.energy = 2; ab.flags = {};
  ab.hand = [{ uid: 511, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'refuses unsafe lever pull when incomingDmg > 0 without protection');

  ab.enemies[0].hp = 26;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever when 2x lv_long (28 >= 26) kills sole enemy');
  assert.equal(hint.reason, 'LEVER LETHAL', 'labels killing lever pull as LEVER LETHAL');

  ab.enemies[0].hp = 80;
  ab.relics = new Set(['whitepaper']);
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever freely with whitepaper relic active');
  assert.equal(hint.reason, 'FREE LEVER', 'labels whitepaper lever pull as FREE LEVER');
  autoH.cfg.autoBattle = true;
  assert.equal(autoApi.stepAutoBattle(), true, 'Auto Battle executes pullLever() action');
  assert.equal(ab.pulledLevers, 1, 'pullLever() called cleanly by Auto Battle');
  autoH.cfg.autoBattle = false;
  ab.relics = new Set(); ab.levers = 0; ab.lever = 0;

  //   8) Ch3 Secondary Pickers: `st_cold` picks expensive `lv_whale`; `lq_swap`/`lq_burn` dump `fn_pnp` first; `lq_burn` skips when only rare+ non-junk cards remain!
  ab.energy = 1; ab.player.block = 0;
  ab.hand = [{ uid: 512, id: 'st_cold' }, { uid: 513, id: 'println' }, { uid: 514, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_cold', 'plays st_cold to block and freeze expensive card');
  assert.equal(hint.pickUid, 514, 'st_cold selects 2E lv_whale over 1E println');

  ab.hand = [{ uid: 515, id: 'lq_swap' }, { uid: 516, id: 'lv_whale' }, { uid: 517, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_swap', 'plays 0E lq_swap to cycle junk');
  assert.equal(hint.pickUid, 517, 'lq_swap discards unplayable fn_pnp over lv_whale');

  ab.hand = [{ uid: 518, id: 'lq_burn' }, { uid: 519, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'lq_burn skips rather than exhausting legendary lv_whale');
  ab.hand = [{ uid: 518, id: 'lq_burn' }, { uid: 519, id: 'lv_whale' }, { uid: 520, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_burn', 'lq_burn plays when fn_pnp junk is available to burn');
  assert.equal(hint.pickUid, 520, 'lq_burn exhausts fn_pnp over lv_whale');

  //   9) Alameda Real-Time Battle (`b.live`): `tr_take` takes profit, `tr_squeeze`/`tr_dump` liquidate `her.side === 1`, works with `alive.length === 0`, returns `null` (NOT `end`), ignores 25-play turn cap!
  ab.enemies = [];
  ab.playedThisTurn = 40;
  ab.energy = 2;
  ab.live = {
    p: 105,
    her: { side: 1, liq: 98, left: 10 },
    bets: [{ side: 1, entry: 100, left: 4, cash: 40, hurt: 12 }],
    mode: { key: 'make', dir: 1 },
    fx: { ice: 0, stop: 0, squeeze: 0, spoof: 0 },
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  ab.hand = [{ uid: 521, id: 'tr_dump' }, { uid: 522, id: 'tr_take' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_take', 'Alameda live AI fires tr_take immediately when a bet is ahead (ignores 40 playsThisTurn & 0 enemies)');
  assert.equal(hint.reason, 'TAKE PROFIT', 'labels winning Alameda bet cashout as TAKE PROFIT');

  ab.live.bets = [];
  ab.hand = [{ uid: 521, id: 'tr_dump' }, { uid: 523, id: 'tr_squeeze' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_squeeze', 'Alameda live AI prioritizes tr_squeeze against Alameda long position');
  assert.equal(hint.reason, 'LIQUIDATE', 'labels Alameda squeeze attack as LIQUIDATE');

  ab.energy = 0;
  ab.hand = [{ uid: 521, id: 'tr_dump' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'Alameda real-time battle returns null (waits for energy) instead of non-existent End Turn');
  ab.live = null;

  //  10) Dash Real-Time Battle (`b.rule.dash`): returns `null` (NOT `end`) when out of energy and pauses while `bv.live.walking`!
  ab.rule = { dash: true };
  ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 0;
  ab.hand = [{ uid: 524, id: 'println' }];
  assert.equal(autoApi.getBattleHint(), null, 'Dash real-time battle returns null instead of End Turn when out of energy');
  ab.energy = 2;
  abv.live = { on: true, walking: true };
  assert.equal(autoApi.getBattleHint(), null, 'Dash real-time battle waits cleanly while bv.live.walking is true');
  abv.live = null; ab.rule = {}; ab.ch3 = false; ab.playedThisTurn = 0;

  // 5z14) Deep Chapter 3 Auto Battle & Alameda hardening:
  ab.turn++;
  ab.ch3 = true; ab.levers = 0; ab.lever = 0; ab.flags = {}; ab.player.hp = 60; ab.player.block = 0; ab.player.st = {}; ab.relics = new Set();

  //   1) Active `lever = 1` + `margin = 1`: plays 1E `lv_long` FIRST to consume 2x lever instead of `lv_stop` eating the 2x multiplier!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.lever = 1; ab.player.st = { margin: 1 }; ab.energy = 2;
  ab.hand = [{ uid: 530, id: 'lv_stop' }, { uid: 531, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_long', 'consumes 2x lever with lv_long FIRST instead of letting lv_stop waste 2x on block');
  ab.lever = 0; ab.player.st = {};

  //   2) `liquid` (`call`): refuses lever even with `whitepaper` when unblocked (`flags.levered` still doubles `liquid` hits!);
  //      `st.perp = 1` at `0E` (no playable cards) still pulls lever (`LEVER DRAW`) when safe!
  ab.enemies = [{ i: 0, id: 'liquid', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'call', move: { dmg: 9, times: 1 }, def: {} }];
  ab.relics = new Set(['whitepaper']); ab.levers = 1; ab.energy = 2;
  ab.hand = [{ uid: 532, id: 'lv_long' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'refuses lever vs liquid call even with whitepaper because flags.levered still doubles hits');
  ab.relics = new Set();

  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 5 }, def: {} }];
  ab.player.st = { perp: 1 }; ab.energy = 0; ab.levers = 1;
  ab.hand = [{ uid: 533, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever at 0E when st.perp > 0 for free +1E +1 draw');
  assert.equal(hint.reason, 'LEVER DRAW', 'labels 0E perp lever pull as LEVER DRAW');
  ab.player.st = {}; ab.levers = 0;

  //   3) `lq_flash` skips when extra energy isn't needed; plays when hand needs energy (`lv_whale` 2E at 1E)!
  ab.energy = 2;
  ab.hand = [{ uid: 534, id: 'lq_flash' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips lq_flash when hand has no cards needing extra energy');
  ab.energy = 1;
  ab.hand = [{ uid: 534, id: 'lq_flash' }, { uid: 535, id: 'lv_whale' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_flash', 'plays lq_flash when needed to afford 2E lv_whale');

  //   4) `expert` (`anon: 1`) & `chief` (`flags.front = 'claw'`): debunks with `fc_chain` FIRST instead of holding for `fc_image`!
  ab.enemies = [{ i: 0, id: 'expert', hp: 60, maxHp: 60, block: 0, alive: true, st: { anon: 1 }, key: 'talk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 536, id: 'fc_chain' }, { uid: 537, id: 'fc_image' }, { uid: 538, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks FIRST against anon expert (3x dmg swing) instead of hitting 50% fc_image');

  ab.enemies = [{ i: 0, id: 'chief', hp: 200, maxHp: 200, block: 0, alive: true, st: { front: 1 }, key: 'column', move: { dmg: 10, times: 1 }, def: {} }];
  ab.flags = { front: 'claw' };
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'debunks FIRST to clear chief claw headline before playing fc_image');
  ab.flags = {};

  //   5) `fc_report` plays BEFORE heavy `lv_whale` to apply Vuln 2 first!
  ab.enemies = [{ i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.energy = 3;
  ab.hand = [{ uid: 539, id: 'lv_whale' }, { uid: 540, id: 'fc_report' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_report', 'plays fc_report FIRST before 2E lv_whale to apply 1.5x vuln');

  //   6) `feed` (`+4 block` per consecutive skill): skips 0-net unupgraded `drop` (`per: 4`) clone loop, STILL loops with `drop+` (`per: 6`)!
  ab.enemies = [{ i: 0, id: 'feed', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'swipe', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1; ab.exhaust = [];
  autoCards.drop.up = { per: 6 };
  ab.hand = [{ uid: 541, id: 'clone' }, { uid: 542, id: 'clone' }, { uid: 543, id: 'drop' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'CLONE LOOP', 'refuses 0-net unupgraded drop (+4/play vs feed +4 block/skill) clone loop');
  ab.hand = [{ uid: 541, id: 'clone' }, { uid: 542, id: 'clone' }, { uid: 543, id: 'drop', up: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'CLONE LOOP', 'allows upgraded drop+ (+6/play > feed +4 block/skill) clone loop');
  delete autoCards.drop.up;

  //   7) `lq_add` plays BEFORE 0E `lq_arb` when `liq === 0` so `lq_arb` triggers its free draw!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.player.st = {}; ab.energy = 2;
  ab.hand = [{ uid: 544, id: 'lq_arb' }, { uid: 545, id: 'lq_add' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lq_add', 'plays lq_add BEFORE 0E lq_arb at liq=0 so lq_arb draws a card');

  //   8) `st_node` passive end-of-turn block (`node: 10`) covers 10 incoming dmg -> attacks instead of over-blocking!
  ab.enemies = [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.player.block = 0; ab.player.st = { node: 10 }; ab.energy = 1;
  ab.hand = [{ uid: 546, id: 'borrowck' }, { uid: 547, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'attacks with println when st_node (10 passive end-of-turn block) already covers 10 dmg');
  ab.player.st = {};

  //   9) `lv_margin` + `x_blame` (`st.blame = 3`): spots 9-dmg raw AoE lethal through 40 block! And `fc_bait` skips vs `melon` when unprotected!
  ab.enemies = [{ i: 0, id: 'e0', hp: 9, maxHp: 50, block: 40, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.player.hp = 40; ab.player.st = { blame: 3 }; ab.energy = 0;
  ab.hand = [{ uid: 548, id: 'lv_margin' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_margin', 'fires lv_margin at 0E when x_blame reflection (3*3=9 raw AoE) kills enemy');
  assert.equal(hint.reason, 'KILL ALL', 'spots lv_margin + x_blame raw AoE KILL ALL');
  ab.player.st = {};

  ab.enemies = [{ i: 0, id: 'melon', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'watch', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 549, id: 'fc_bait' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips unprotected fc_bait when melon foe would heal + gain pride on panic sell');

  //  10) Alameda `tr_pure` exact `trail` check, `tr_halt` squeeze guard, `tr_iceberg` hunt priority, & `pinbot` targeting!
  ab.energy = 2;
  ab.enemies = [
    { i: 0, id: 'copybot', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'copy', move: { dmg: 7, times: 1 }, def: { minion: true } },
    { i: 1, id: 'pinbot', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'pin', move: { dmg: 16, times: 1 }, def: { minion: true } },
  ];
  ab.live = {
    p: 99,
    her: { side: -1, liq: 106, left: 10 },
    bets: [{ side: 1, entry: 100, left: 4, cash: 40, hurt: 12 }],
    trail: Array(120).fill(97), // 5s ago price (97) is WORSE for our UP bet AND further from Alameda short liq (106)!
    mode: { key: 'make', dir: 1 },
    fx: { ice: 0, stop: 0, squeeze: 3, spoof: 0, halt: 0 },
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  ab.hand = [{ uid: 550, id: 'tr_pure' }, { uid: 551, id: 'tr_halt' }, { uid: 552, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'skips harmful tr_pure (trail=97 worse for bet & liq) and tr_halt (during active squeeze)');
  assert.equal(hint.targetIdx, 1, 'focuses disruptive pinbot ahead of copybot in Alameda live battle');

  ab.live.trail = Array(120).fill(107); // 5s ago price (107 >= her.liq 106) IMMEDIATELY liquidates Alameda short!
  ab.hand = [{ uid: 550, id: 'tr_pure' }, { uid: 552, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_pure', 'fires tr_pure immediately when 5s-ago trail price liquidates Alameda');

  //  11) Alameda `tr_news` exact `forecast(5)` overrides `mode`/`anchor` to pick exact winning bet direction (`tr_down`)!
  ab.live = {
    p: 100,
    anchor: 110,
    her: null,
    bets: [],
    mode: { key: 'trend', dir: 1 },
    fx: { news: 6 },
    forecast: () => [99, 97, 94, 91],
  };
  ab.enemies = [];
  ab.hand = [{ uid: 553, id: 'tr_up' }, { uid: 554, id: 'tr_down' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'tr_down', 'Alameda tr_news forecast(5) drops 100->91 -> picks tr_down over trend/anchor tr_up');
  ab.live = null; ab.ch3 = false;

  // 5z. Chapter 3 Hard Mode (`ops` / Hitman): FTT Urge (`faith`), `op_nda` vs `lawyer`, `op_pain` + self-dmg guard,
  //     `op_order` kill-reset, `op_four` 3x protection, `op_sleeve`/`op_tempo`/`op_chain`, `op_mark` -> `op_pop`,
  //     `sniper` 12-dmg flinch, `siren` alarm delay (`op_wire`/`op_quiet`), `purge` 1-HP turret break, `op_back` 2x!
  Object.assign(autoCards, {
    op_stab: { id: 'op_stab', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    op_duck: { id: 'op_duck', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 6 }, up: { block: 9 } },
    op_cut: { id: 'op_cut', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'blood', kw: [], n: { hp: 2, dmg: 12 }, up: { dmg: 16 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_twin: { id: 'op_twin', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_mark: { id: 'op_mark', ops: true, type: 'skill', target: 'enemy', cost: 0, rarity: 'common', school: 'shade', kw: [], n: { vuln: 1 }, up: { vuln: 2 } },
    op_exec: { id: 'op_exec', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 9 }, up: { dmg: 13 } },
    op_throw: { id: 'op_throw', ops: true, type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 8 } },
    op_heavy: { id: 'op_heavy', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 18 }, up: { dmg: 24 } },
    op_order: { id: 'op_order', ops: true, type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'kill', kw: [], n: { dmg: 34 }, up: { dmg: 44 } },
    op_pain: { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1 }, up: { v: 2 } },
    op_adren: { id: 'op_adren', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, en: 2 }, up: { hp: 1 } },
    op_both: { id: 'op_both', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'blood', kw: ['exhaust'], n: { mul: 2 }, up: { mul: 3 } },
    op_quiet: { id: 'op_quiet', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 9, late: 1 }, up: { dmg: 12, late: 2 } },
    op_wire: { id: 'op_wire', ops: true, type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: { late: 2 }, up: { cost: 0 } },
    op_back: { id: 'op_back', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    op_ghost: { id: 'op_ghost', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_four: { id: 'op_four', ops: true, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'shade', kw: [], n: { v: 4 }, up: { v: 3 } },
    op_chain: { id: 'op_chain', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 7 }, dyn: e => ({ times: 1 + (e.flags?.hits || 0) }) },
    op_pop: { id: 'op_pop', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8, per: 6 }, up: { dmg: 10, per: 9 } },
    op_sleeve: { id: 'op_sleeve', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { n: 2 }, up: { n: 3 } },
    op_tempo: { id: 'op_tempo', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: { draw: 0 }, up: { draw: 1 } },
    op_nda: { id: 'op_nda', ops: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
  });
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [{ id: 'op_cut' }] };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.flags = { hits: 0 };
  ab.energy = 3;

  // 1) `faith` FTT Urge (`card.urge != null`): attacks `faith` FIRST to sober for free, then plays remaining urge (`BUY FTT`), refuses suicide at HP <= 3!
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'staff', move: { dmg: 12, times: 1 }, def: { urge: true } }];
  ab.hand = [{ uid: 601, id: 'op_heavy', urge: 0 }, { uid: 602, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'attacks faith FIRST with real op_cut (12 dmg >= 11 sobers urge for free!) before playing FTT urge');
  ab.hand = [{ uid: 601, id: 'op_heavy', urge: 0 }];
  ab.energy = 0;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'plays 0E FTT urge card manually before endTurn (-3 HP + draw 1 beats -5 HP auto-buy & +4 boss heal)');
  assert.equal(hint.reason, 'BUY FTT', 'labels manual FTT urge play as BUY FTT');
  assert.equal(hint.targetIdx, -1, 'FTT urge play uses self targetIdx -1');
  ab.player.hp = 3;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses fatal FTT urge play when playerHp <= 3');
  ab.player.hp = 50;

  // 2) `op_nda`: exhausts ONLY when `lawyer` is casting `clause` with `needBlock > 0`; skips otherwise!
  ab.enemies = [{ i: 0, id: 'lawyer', hp: 66, maxHp: 66, block: 0, alive: true, st: {}, key: 'clause', move: { dmg: 5, times: 2 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 603, id: 'op_nda' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_nda', 'exhausts op_nda when lawyer casts clause and needBlock > 0');
  assert.equal(hint.reason, 'CLEAR NDA', 'labels lawyer NDA exhaust as CLEAR NDA');
  ab.enemies[0].key = 'sue'; ab.enemies[0].move = { block: 0 };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips op_nda when lawyer is not casting clause');

  // 3) `op_pain` plays BEFORE self-damage `op_cut`; `op_cut` refuses suicide at HP <= 2!
  ab.enemies = [{ i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 604, id: 'op_cut' }, { uid: 605, id: 'op_pain' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_pain', 'plays op_pain BEFORE op_cut to earn +1 pride from self-damage');
  ab.player.hp = 2;
  ab.hand = [{ uid: 604, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal op_cut at 2 HP (loseHp executes before damage)');
  ab.player.hp = 50;

  // 4) `op_order` kill-reset (`KILL +RESET`) + delays behind softener when not lethal yet!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.energy = 3;
  ab.hand = [{ uid: 606, id: 'op_order' }, { uid: 607, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_order', 'fires op_order for lethal on 30-HP guard to refund itself as 0E in hand');
  assert.equal(hint.targetIdx, 0, 'targets killable guard for op_order kill-reset');
  assert.equal(hint.reason, 'KILL +RESET', 'labels op_order kill as KILL +RESET');

  // 5) `op_four` (`fourReady` = 4th attack 3x): protects 3x hit for heavy `op_heavy` over 0E `op_throw`!
  ab.enemies = [{ i: 0, id: 'captain', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.player.st = { four: 4 }; ab.flags = { hits: 3 }; ab.energy = 2;
  ab.hand = [{ uid: 608, id: 'op_throw' }, { uid: 609, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'protects 3x 4th-attack multiplier for heavy op_heavy over weak 0E op_throw');
  ab.player.st = {}; ab.flags = { hits: 0 };

  // 6) `op_sleeve` plays BEFORE `op_tempo` & `op_chain`, and `op_mark` plays BEFORE `op_pop`!
  ab.energy = 2;
  ab.hand = [{ uid: 610, id: 'op_chain' }, { uid: 611, id: 'op_sleeve' }, { uid: 612, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_sleeve', 'plays op_sleeve BEFORE op_chain/op_tempo to generate 0E knives for hit scaling');

  ab.hand = [{ uid: 613, id: 'op_pop' }, { uid: 614, id: 'op_mark' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_mark', 'plays 0E op_mark BEFORE op_pop so op_pop exploits vuln');

  // 7) `sniper` charging 24-dmg `shot`: flinches sniper with >= 12 dmg (`FLINCH SNIPER`)!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 28, maxHp: 28, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 0, key: 'shot', move: { dmg: 24, times: 1 }, def: {} },
  ];
  ab.energy = 2;
  ab.hand = [{ uid: 615, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'targets charging sniper over lower-HP guard to cancel 24-dmg shot');
  assert.equal(hint.reason, 'FLINCH SNIPER', 'labels >=12 dmg sniper cancel as FLINCH SNIPER');

  // 8) Urgent `siren === 1` alarm: `op_wire` delays alarm (`DELAY ALARM`), skips when no enemy has `siren`!
  ab.enemies = [{ i: 0, id: 'captain', hp: 74, maxHp: 74, block: 0, alive: true, st: { siren: 1 }, key: 'order', move: { block: 8 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 616, id: 'op_wire' }, { uid: 617, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_wire', 'prioritizes op_wire to delay imminent siren=1 alarm');
  assert.equal(hint.reason, 'DELAY ALARM', 'labels op_wire as DELAY ALARM');
  ab.enemies[0].st = {};
  ab.hand = [{ uid: 616, id: 'op_wire' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips op_wire when no enemy has an active siren');

  // 9) `purge` escape battle: prioritizes breaking 1-HP `gun_purge` turret (`BREAK TURRET`) for +6 HP mend & -24 dmg!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 618, id: 'op_throw' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'breaks 1-HP gun_purge turret ahead of guard_x');
  assert.equal(hint.reason, 'BREAK TURRET', 'labels 1-HP Alameda turret kill as BREAK TURRET');
  ab.rule = {};

  // 10) `op_back` targets non-attacking enemy for 2x damage!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'lobbyist', hp: 38, maxHp: 38, block: 0, alive: true, st: {}, key: 'bribe', move: { block: 0 }, def: {} },
  ];
  ab.hand = [{ uid: 619, id: 'op_back' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_back targets non-attacking lobbyist for 2x damage');

  // 11) `op_twin`/`macro` double-self-damage anti-suicide guard (`op_vein` & `op_both`)!
  ab.enemies = [{ i: 0, id: 'captain', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 12, times: 1 }, def: {} }];
  ab.player = { hp: 5, maxHp: 62, block: 0, st: { macro: 1 } };
  ab.energy = 2;
  ab.hand = [{ uid: 620, id: 'op_vein' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal macro-doubled op_vein (3x2=6 HP loss) at 5 HP vs surviving 50-HP enemy');
  ab.enemies[0].hp = 15;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_vein', 'allows macro op_vein at 5 HP when trigger #1 alone kills the sole 15-HP enemy');
  ab.enemies = [{ i: 0, id: 'captain', hp: 35, maxHp: 35, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 12, times: 1 }, def: {} }];
  ab.player = { hp: 20, maxHp: 62, block: 0, st: { macro: 1 } };
  ab.energy = 2;
  ab.hand = [{ uid: 621, id: 'op_both' }, { uid: 633, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'macro op_both deals diminishing 20+10=30 (<35 HP), so prefers true-lethal macro op_heavy (18x2=36)');
  ab.hand = [{ uid: 621, id: 'op_both' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'LETHAL', 'macro op_both at 20 HP does NOT falsely claim LETHAL against 35-HP enemy');
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };

  // 12) `purge` multi-HP dropped turret (`gun_purge` 42 HP, `def.hang: 'purge'`): non-lethal attack focuses turret (`BREAK TURRET`) over `guard_x`!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, cd: 3.0, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, cd: 1.2, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 2;
  ab.hand = [{ uid: 622, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'focus-fires dropped multi-HP gun_purge turret (42 HP) instead of guard_x even when non-lethal');
  assert.equal(hint.reason, 'BREAK TURRET', 'labels multi-HP Alameda turret focus-fire as BREAK TURRET');
  ab.rule = {};

  // 13) `sniper` multi-card combo flinch: two 7-dmg `op_stab` (14 >= 12) commit to flinch `sniper` instead of weak 6-block `op_duck`!
  ab.enemies = [{ i: 0, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 0, key: 'shot', move: { dmg: 24, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 623, id: 'op_stab' }, { uid: 624, id: 'op_stab' }, { uid: 625, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'commits 2-card op_stab combo (7+7=14 >= 12) to flinch shooting sniper instead of weak op_duck');
  assert.equal(hint.reason, 'FLINCH SNIPER', 'labels multi-card sniper flinch starter as FLINCH SNIPER');

  // 14) `op_pain` plays BEFORE 0E `op_adren` (delay 560 overcomes op_adren +720 urgency)!
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 626, id: 'op_adren' }, { uid: 627, id: 'op_pain' }, { uid: 628, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_pain', 'plays op_pain BEFORE 0E op_adren so op_adren self-damage grants +1 pride');

  // 15) Unupgraded `op_tempo` (`draw: 0`) skipped when energy is not needed; upgraded `op_tempo+` (`draw: 1`) played cleanly!
  ab.energy = 2;
  ab.hand = [{ uid: 629, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips unupgraded op_tempo (draw: 0) when no remaining cards need extra energy');
  ab.hand = [{ uid: 630, id: 'op_tempo', up: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_tempo', 'plays upgraded op_tempo+ (draw: 1) for free card draw');

  // 16) `faith` multi-card sobering: 7-dmg `op_stab` (below 11) still plays BEFORE 0E `card.urge` to accumulate toward 11-dmg free sober!
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'staff', move: { dmg: 12, times: 1 }, def: { urge: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 631, id: 'op_heavy', urge: 0 }, { uid: 632, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'plays 7-dmg op_stab against faith BEFORE 0E FTT urge to accumulate toward 11-dmg free sober');

  // 17) V12 `ops` balance nerfs: `op_pain` cap 4, `op_order` 1/turn (`flags.again`), `op_reap` ignores minions/turrets, `op_adren` exhaust, `op_last` +1E!
  autoCards.op_pain = { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1, max: 4 }, up: { v: 2 } };
  autoCards.op_adren = { id: 'op_adren', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'blood', kw: ['exhaust'], n: { hp: 3, en: 2 }, up: { hp: 1 } };
  autoCards.op_reap = { id: 'op_reap', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'kill', kw: [], n: { v: 3 }, up: { v: 5 } };
  autoCards.op_last = { id: 'op_last', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'kill', kw: [], n: { dmg: 22, en: 1 }, up: { dmg: 28 } };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: { pride: 4 } };
  ab.energy = 2;
  ab.hand = [{ uid: 634, id: 'op_pain' }, { uid: 635, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'skips capped op_pain when pride >= 4 and plays op_cut directly');
  ab.hand = [{ uid: 634, id: 'op_pain' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'does not waste 1E on capped op_pain when pride is already at max (4)');
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };

  ab.enemies = [
    { i: 0, id: 'guard', hp: 25, maxHp: 25, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.flags = { again: 1 };
  ab.energy = 3;
  ab.hand = [{ uid: 636, id: 'op_order' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL +RESET', 'does not claim KILL +RESET on op_order once flags.again is already used this turn');
  ab.flags = {};

  ab.enemies = [{ i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 637, id: 'op_last' }, { uid: 638, id: 'op_heavy' }];
  ab.enemies.push({ i: 1, id: 'riot', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} });
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_last', 'uses op_last to kill guard for +1E');
  assert.equal(hint.reason, 'KILL +1E', 'labels V12 op_last (en: 1) kill dynamically as KILL +1E');

  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'guard_x', hp: 24, maxHp: 24, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: { minion: true } },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 639, id: 'op_reap' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'skips op_reap in realtime purge battle where only minions/turrets exist');
  ab.rule = {};

  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 640, id: 'op_adren' }, { uid: 641, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'conserves exhaust op_adren when current energy already plays the hand');
  ab.energy = 1;
  ab.hand = [{ uid: 640, id: 'op_adren' }, { uid: 642, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_adren', 'plays exhaust op_adren when extra energy unlocks 2E op_heavy');

  // 18) V12 Original Dark Mode (`dark0` / `run.dark.raw`): `dk0_*` cards + tougher Painter (`-2 * fans` armor)!
  Object.assign(autoCards, {
    dk0_torch: { id: 'dk0_torch', dark: true, raw: true, type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 4, weak: 1, vuln: 2 }, up: { light: 2 } },
    dk0_highbeam: { id: 'dk0_highbeam', dark: true, raw: true, type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 8, dmg: 14 }, up: { dmg: 20 } },
    dk0_generator: { id: 'dk0_generator', dark: true, raw: true, type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
  });
  ab.run = { ch: 2, dark: { light: 30, raw: true }, gold: 0, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'zb_wrapper', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'hit', move: { dmg: 8, times: 1 }, def: { zombie: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 643, id: 'dk0_highbeam' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'skips dk0_highbeam when no enemy is vulnerable');
  ab.hand = [{ uid: 643, id: 'dk0_highbeam' }, { uid: 644, id: 'dk0_torch' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk0_torch', 'plays dk0_torch BEFORE dk0_highbeam so dk0_highbeam hits vulnerable enemy');
  ab.energy = 2;
  ab.hand = [{ uid: 645, id: 'dk0_generator' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk0_generator', 'plays dk0_generator at low 30% flashlight battery');
  assert.equal(hint.reason, 'RECHARGE', 'labels dk0_generator play as RECHARGE');
  // Original Dark Mode Painter (`run.dark.raw`): 2 fans reduce hit dmg by 2*2=4 (so 10-dmg println deals 6 < 7 HP; vs normal Dark Mode 10-2=8 >= 7!)
  ab.enemies = [
    { i: 0, id: 'painter', hp: 7, maxHp: 190, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 11, times: 1 }, def: { boss: true } },
    { i: 1, id: 'fan_sign', hp: 18, maxHp: 18, block: 0, alive: true, st: {}, key: 'chant', move: { dmg: 4, times: 1 }, def: { fan: true, minion: true } },
    { i: 2, id: 'fan_torch', hp: 18, maxHp: 18, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 6, times: 1 }, def: { fan: true, minion: true } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 646, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'KILL ALL', 'dark0 Painter -2*fans armor (10-4=6 < 7 HP) prevents false KILL ALL on println');
  ab.run.dark.raw = false;
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'KILL ALL', 'normal Dark Mode Painter -1*fans armor (10-2=8 >= 7 HP) detects lethal KILL ALL');

  // 19) Combat AI deep-audit fixes: `fourReady` conditional nukes, `stim` rage, `sniper`/`turret` vs `op_exec`/`op_back`,
  //     `mysql` 26-dmg `cut` interrupt, `needsMoreEnergy` dead-card filter, `faith` urge > empty block, `k9` `bark`, and `lv_hedge` 4x lever!
  Object.assign(autoCards, {
    op_double: { id: 'op_double', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5, times: 2 }, up: { dmg: 7 } },
    op_drink: { id: 'op_drink', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'blood', kw: ['exhaust'], n: { heal: 6 }, up: { heal: 9 } },
    lv_hedge: { id: 'lv_hedge', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 8 }, up: { block: 11 } },
  });
  // 19a) `fourReady`: primed `op_exec` (9x2=18) beats `op_throw`, while unprimed 0-vuln `op_pop` (8) does NOT steal 3x from `op_heavy`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'captain', hp: 40, maxHp: 80, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: { four: 4 } }; ab.flags = { hits: 3 }; ab.energy = 2;
  ab.hand = [{ uid: 650, id: 'op_exec' }, { uid: 651, id: 'op_throw' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_exec', 'fourReady recognizes primed 2x op_exec (18 base) over weak op_throw');
  ab.hand = [{ uid: 652, id: 'op_pop' }, { uid: 653, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'fourReady prevents unprimed 0-vuln op_pop (8 base) from stealing 3x from op_heavy');
  ab.player.st = {}; ab.flags = {};

  // 19b) `stim` rage (`high: 0`, `jab` 6x2): avoids feeding +2 permanent pride with weak 5x2 `op_double` when 1-hit `op_cut` exists!
  ab.enemies = [{ i: 0, id: 'stim', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, high: 0, key: 'jab', move: { dmg: 6, times: 2 }, def: {} }];
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} }; ab.energy = 1;
  ab.hand = [{ uid: 654, id: 'op_double' }, { uid: 655, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'avoids feeding stim +2 permanent pride with 2-hit op_double over 1-hit op_stab');

  // 19c) `gun_purge` turret & charging `sniper` take targeting priority over `op_back` / `op_exec`!
  ab.rule = { dash: true, run: { mend: 6 } };
  ab.enemies = [
    { i: 0, id: 'lobbyist', hp: 38, maxHp: 38, block: 0, alive: true, st: {}, key: 'bribe', move: { block: 0 }, def: {} },
    { i: 1, id: 'gun_purge', hp: 42, maxHp: 42, block: 0, alive: true, st: {}, cd: 1.5, key: 'fire', move: { dmg: 24, times: 1 }, def: { minion: true, hang: 'purge' } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 656, id: 'op_back' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_back focuses dropped gun_purge turret over non-attacking lobbyist');
  ab.rule = {};
  ab.enemies = [
    { i: 0, id: 'riot', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'bash', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'sniper', hp: 32, maxHp: 32, block: 0, alive: true, st: {}, took: 4, key: 'shot', move: { dmg: 24, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 657, id: 'op_exec' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'op_exec flinches charging 24-dmg sniper over non-lethal half-HP riot');

  // 19d) `mysql` 26-dmg `cut` interrupt: deals 10 dmg (`scan: 18 + 10 >= 26`) to cancel 30-dmg `out` instead of blocking 5!
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };
  ab.enemies = [{ i: 0, id: 'mysql', hp: 50, maxHp: 74, block: 0, alive: true, st: {}, scan: 18, key: 'out', move: { dmg: 30, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 658, id: 'println' }, { uid: 659, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'interrupts mysql 30-dmg out (scan 18+10>=26) instead of playing 5-block borrowck');
  assert.equal(hint.reason, 'INTERRUPT', 'labels mysql 26-dmg cut as INTERRUPT');

  // 19e) `needsMoreEnergy` excludes skipped dead cards (`op_drink` at full HP, `op_wire` with 0 sirens): conserves exhaust `op_adren`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 62, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 660, id: 'op_adren' }, { uid: 661, id: 'op_drink' }, { uid: 662, id: 'op_wire' }, { uid: 663, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_stab', 'conserves exhaust op_adren when other cards in hand are skipped (full-HP op_drink, 0-siren op_wire)');

  // 19f) `faith` 0E `urge` plays BEFORE useless `needBlock === 0` `op_duck` when no attacks remain (draws card before spending energy)!
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'hold', move: { block: 8 }, def: { urge: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 664, id: 'op_heavy', urge: 0 }, { uid: 665, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'plays 0E FTT urge to draw a fresh card BEFORE wasting 1E on useless op_duck when needBlock=0');
  assert.equal(hint.reason, 'BUY FTT', 'labels pre-empty-block urge draw as BUY FTT');

  // 19g) `k9` casting `bark` prioritized when another enemy has `siren: 2`!
  ab.enemies = [
    { i: 0, id: 'guard', hp: 28, maxHp: 28, block: 0, alive: true, st: { siren: 2 }, key: 'baton', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'k9', hp: 22, maxHp: 22, block: 0, alive: true, st: { siren: 2 }, key: 'bark', move: { block: 0 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 666, id: 'op_stab' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'focuses barking k9 when guard has siren=2 to prevent accelerating alarm');

  // 19h) Ch3 `lv_hedge` pulls lever (`2X LEVER`) without `lv_stop` when 4x levered block (32) fully blocks doubled incoming (28)!
  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true; ab.levers = 1; ab.lever = 0; ab.flags = {};
  ab.enemies = [{ i: 0, id: 'bear', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 14, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 667, id: 'lv_hedge' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'lever', 'pulls lever before lv_hedge when 4x block (32) fully blocks doubled incoming dmg (28)');
  ab.ch3 = false; ab.levers = 0; ab.lever = 0;

  // 20) Survival simulation & cross-mode edge cases: `st.node` end-of-turn block, fake-news panic-sell survival, `op_ghost` dodge w/ `conflict`, `x_blame` + `op_cut`!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 10, maxHp: 62, block: 0, st: { node: 9 } };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 668, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'accounts for st.node passive 9 block in survival check so safe op_cut at 10 HP is not blocked');

  ab.player = { hp: 5, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'captain', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 669, id: 'op_ghost' }, { uid: 670, id: 'conflict' }];
  hint = autoApi.getBattleHint();
  assert.ok(hint.cardId === 'op_ghost' || hint.cardId === 'conflict', 'plays life-saving op_ghost or conflict instead of dying');
  ab.hand = [{ uid: 669, id: 'op_ghost' }, { uid: 671, id: 'conflict', lock: 0 }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_ghost', 'subtracts op_ghost catcher dodge from incoming dmg so it plays even with locked conflict (-1 HP) in hand');

  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 672, id: 'x_blame' }, { uid: 673, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_blame', 'hasPlayableSelfDmg recognizes ops self-dmg op_cut and plays x_blame BEFORE op_cut');

  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true;
  ab.player = { hp: 6, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'stale', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'post', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 674, id: 'lv_margin' }, { uid: 675, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'blocks suicidal lv_margin (-3 HP) at 6 HP when unplayable fn_pnp panic-sell deals 4 HP at endTurn');
  ab.ch3 = false;
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  // 21) Real-time countdown & energy-regen battles (`b.rule.dash` — Breach / Retreat / Purge / Alameda Escape):
  //     imminent `e.cd` threat filtering, skip unneeded pure block (block halves every 8s beat), energy regen pacing for
  //     higher-cost bombs, energy-cap dump, `e.cd`-prioritized targeting, and 5-card leftmost eviction (`TV.feed()`)!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.rule = { dash: true, run: { hand: 5, every: 5.5 } };
  ab.player = { hp: 12, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, cd: 10.0, cd0: 11.0, key: 'baton', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1; ab.maxEnergy = 3;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'real-time dash skips unneeded pure block op_duck when enemy cd=10s is far away');

  ab.hand = [{ uid: 681, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'real-time dash allows safe op_cut at 12 HP when enemy cd=10s is not imminent');

  ab.enemies[0].cd = 1.5;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'real-time dash immediately blocks with op_duck once enemy cd drops to 1.5s');

  // Energy regen pacing: at 1E with cd=9s, hold 1E op_stab (7 dmg/E) to wait ~1.36s for 2E op_heavy (9 dmg/E),
  // while still firing higher-efficiency op_cut (12 dmg/E) or 0E op_throw immediately!
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, cd: 9.0, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 682, id: 'op_stab' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'real-time dash holds weak 1E op_stab at 1E to wait 1.36s for 2E op_heavy when not in danger');
  ab.hand = [{ uid: 684, id: 'op_cut' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'real-time dash still fires higher-efficiency 1E op_cut (12 dmg/E) ahead of 2E op_heavy');
  ab.hand = [{ uid: 685, id: 'op_throw' }, { uid: 683, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_throw', 'real-time dash fires free 0E op_throw while saving energy for 2E op_heavy');

  // Energy cap dump: at capped 5/5 energy (`maxEnergy + 2`), dump excess energy on op_duck instead of wasting regen!
  ab.energy = 5;
  ab.hand = [{ uid: 680, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'real-time dash dumps capped 5/5 energy on op_duck when attacks loom instead of overflowing');

  // Countdown-aware targeting: focus & kill the soonest-striking guard (cd=1.2s) ahead of the slower guard (cd=9.5s)!
  ab.energy = 1;
  ab.enemies = [
    { i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, cd: 9.5, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'guard', hp: 20, maxHp: 20, block: 0, alive: true, st: {}, cd: 1.2, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 684, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'real-time dash focuses soonest-attacking enemy (cd=1.2s) over slower enemy (cd=9.5s)');

  // 5-card leftmost eviction (`TV.feed()`): prioritize playing about-to-be-evicted leftmost fake news or high-value card!
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, cd: 9.0, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [
    { uid: 690, id: 'fn_key' },
    { uid: 691, id: 'op_stab' },
    { uid: 692, id: 'op_duck' },
    { uid: 693, id: 'op_duck' },
    { uid: 694, id: 'op_duck' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 690, 'real-time dash exhausts leftmost fake news fn_key at 5 cards before TV.feed() evicts it for HP loss');
  ab.hand = [
    { uid: 695, id: 'op_cut' },
    { uid: 691, id: 'op_stab' },
    { uid: 692, id: 'op_duck' },
    { uid: 693, id: 'op_duck' },
    { uid: 696, id: 'op_cut' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.uid, 695, 'real-time dash prioritizes playing leftmost op_cut (uid 695) at 5 cards before TV.feed() discards it');

  ab.rule = {};
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  // 22) Purge Boss downtime (`e.def.screen`, `alive() === []`), `op_focus`/`op_twin`/`op_tempo` edge guards,
  //     `lv_force` post-hit-1 half-HP double strike, and Ch3 `fc_archive`/`fc_debunk`/`st_multisig` synergies!
  Object.assign(autoCards, {
    lv_force: { id: 'lv_force', ch: 3, type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'lever', kw: [], n: { dmg: 10 }, up: { dmg: 14 } },
    fc_archive: { id: 'fc_archive', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { v: 4 }, up: { v: 6 } },
    fc_debunk: { id: 'fc_debunk', ch: 3, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'check', kw: [], n: { v: 7 }, up: { v: 10 } },
    st_multisig: { id: 'st_multisig', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'stake', kw: [], n: { v: 8 }, up: { v: 11 } },
    op_focus: { id: 'op_focus', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'shade', kw: ['exhaust'], n: { hp: 4 }, up: { cost: 0 } },
  });

  // 22a) Purge Boss downtime (`purge` has `def.screen: true`, so `alive()` is empty between turret drops!):
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.rule = { dash: true, run: { hand: 5, mend: 6 } };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'purge', hp: 420, maxHp: 420, block: 0, alive: true, st: {}, key: 'off', move: {}, def: { screen: true, boss: true } }];
  ab.energy = 2; ab.maxEnergy = 3;
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 701, id: 'op_four' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_four', 'Purge Boss downtime (alive=[]) casts op_four instead of freezing');
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 702, id: 'op_twin' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_twin', 'Purge Boss downtime pre-loads persistent macro via op_twin');
  ab.hand = [{ uid: 700, id: 'op_stab' }, { uid: 703, id: 'op_focus' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'Purge Boss downtime skips enemy-target op_stab and beat-expiring op_focus when no target is on screen');
  ab.energy = 5;
  ab.hand = [{ uid: 704, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_duck', 'Purge Boss downtime dumps capped 5/5 energy on op_duck to pre-shield next turret');
  ab.flags = { hits: 2 };
  ab.hand = [{ uid: 705, id: 'op_tempo' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'skips unupgraded exhaust op_tempo at capped 5/5 real-time energy');

  // 22b) Trivial last-wave enemy (`hp = 10`, `!hasMoreWaves`): skips burning exhaust `op_focus` / `op_twin`!
  ab.rule = {};
  ab.flags = {};
  ab.enemies = [{ i: 0, id: 'guard', hp: 10, maxHp: 28, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 706, id: 'op_focus' }, { uid: 707, id: 'op_cut' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_cut', 'skips burning 4-HP exhaust op_focus when 10-HP last enemy dies directly to op_cut');

  // 22c) `lv_force` post-hit-1 half-HP double strike: `18/30 HP` (60%) drops to `8/30` (<=50%) after hit 1 -> hit 2 kills!
  ab.run = { ch: 3, gold: 60, relics: [], deck: [] };
  ab.ch3 = true;
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'bear', hp: 18, maxHp: 30, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 708, id: 'lv_force' }, { uid: 709, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'lv_force', 'lv_force spots post-hit-1 half-HP double strike lethal on 18/30 HP enemy');
  assert.equal(hint.reason, 'KILL ALL', 'labels lv_force post-hit-1 double-strike kill as KILL ALL');
  ab.enemies = [
    { i: 0, id: 'bear', hp: 35, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'bear', hp: 22, maxHp: 36, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 708, id: 'lv_force' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'lv_force targets 22/36 HP enemy that hit 1 pushes under 50% HP for bonus 2nd hit');

  // 22d) Ch3 `fc_archive` / `fc_debunk` play BEFORE `fc_chain`, `st.joint` debunk AoE spots KILL ALL, and `st_multisig` plays BEFORE card #3!
  ab.enemies = [{ i: 0, id: 'bear', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 710, id: 'fc_chain' }, { uid: 711, id: 'fc_archive' }, { uid: 712, id: 'fn_key' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_archive', 'plays fc_archive BEFORE fc_chain to gain +4 block on debunk');
  ab.player = { hp: 50, maxHp: 75, block: 0, st: { joint: 7 } };
  ab.enemies = [{ i: 0, id: 'bear', hp: 14, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 710, id: 'fc_chain' }, { uid: 712, id: 'fn_key' }, { uid: 713, id: 'fn_pnp' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fc_chain', 'plays fc_chain to trigger 2x7=14 AoE joint debunk damage');
  assert.equal(hint.reason, 'KILL ALL', 'spots KILL ALL via st.joint debunk AoE damage');
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'bear', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 14, times: 1 }, def: {} }];
  ab.playedThisTurn = 1;
  ab.energy = 2;
  ab.hand = [{ uid: 714, id: 'println' }, { uid: 715, id: 'st_multisig' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'st_multisig', 'plays st_multisig BEFORE card #3 when needing block to trigger +8 shield immediately');
  ab.playedThisTurn = 0;
  ab.ch3 = false;
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };

  // 23) Energy-Stack Cycle & Clone Super-Loop -> `fearless` (`无畏并发`) / `lv_ape` One-Shot!
  autoCards.x_token = { id: 'x_token', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { en: 2 }, up: { en: 3 } };
  autoCards.x_dump = { id: 'x_dump', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { draw: 4 }, up: { draw: 5 } };
  autoCards.baozi = { id: 'baozi', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: [], n: { draw: 2 }, up: { draw: 3 } };
  autoCards.lv_ape = { id: 'lv_ape', type: 'attack', target: 'enemy', cost: 'X', rarity: 'rare', school: 'lever', kw: [], n: { dmg: 9 }, up: { dmg: 12 } };
  autoCards.clone.cost = 1;
  autoCards.clone.up = { cost: 0 };
  autoCards.zero_cost.up = { draw: 4 };
  autoCards.macro.cost = 1;
  autoCards.macro.up = { cost: 0 };

  const origPlay = ab.play.bind(ab);
  let simUid = 9000;
  const runEnergySim = ({ bossHp, hand, draw = [], relics = [], waves = [], maxSteps = 150 }) => {
    ab.turn += 1;
    ab.energy = 3;
    ab.maxEnergy = 3;
    ab.over = null;
    ab.flags = {};
    ab.playedThisTurn = 0;
    ab.relics = new Set(relics);
    ab.waves = waves.slice();
    ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
    ab.enemies = [{ i: 0, id: 'boss', hp: bossHp, maxHp: bossHp, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
    ab.hand = hand.map(c => ({ ...c }));
    ab.draw_ = draw.map(c => ({ ...c }));
    ab.discard = [];
    ab.exhaust = [];
    ab.played = [];
    abv.ended = 0;
    let maxEnergySeen = ab.energy;
    let fearlessFireEnergy = 0;
    let steps = 0;
    const drawN = n => {
      for (let i = 0; i < n; i++) {
        if (ab.hand.length >= 10) return;
        if (!ab.draw_.length) {
          if (!ab.discard.length) return;
          ab.draw_ = ab.discard.splice(0).reverse();
        }
        ab.hand.push(ab.draw_.pop());
      }
    };
    ab.play = (uid, target, pickUid) => {
      const idx = ab.hand.findIndex(c => c.uid === uid);
      if (idx < 0) return false;
      const c = ab.hand.splice(idx, 1)[0];
      const d = autoCards[c.id];
      const st = c.up && d.up ? { ...d.n, ...d.up } : { ...d.n };
      const cst = ab.cost(c);
      const xVal = cst === 'X' ? ab.energy : 0;
      const spent = cst === 'X' ? ab.energy : (Number(cst) || 0);
      ab.energy -= spent;
      ab.playedThisTurn++;
      if (ab.has('thermal') && ab.playedThisTurn % 10 === 0) ab.energy += 1;
      const timesMul = d.type === 'attack' && ab.player.st.macro ? 2 : 1;
      if (d.type === 'attack' && ab.player.st.macro) ab.player.st.macro--;
      if (d.id === 'clone') {
        const tgt = ab.hand.find(x => x.uid === pickUid);
        if (tgt && ab.hand.length < 10) ab.hand.push({ ...tgt, uid: ++simUid, free: true, temp: true });
      } else if (d.id === 'fork_fork') {
        const tgt = ab.hand.find(x => x.uid === pickUid);
        for (let k = 0; k < (st.copies || 1); k++) {
          if (tgt && ab.hand.length < 10) ab.hand.push({ ...tgt, uid: ++simUid, free: true, temp: true });
        }
      } else if (d.id === 'fearless') {
        fearlessFireEnergy = xVal;
        const dmg = st.dmg * xVal * timesMul;
        for (const e of ab.alive()) {
          e.hp = Math.max(0, e.hp - dmg);
          if (e.hp <= 0) e.alive = false;
        }
        if (!ab.alive().length) ab.over = 'win';
      } else if (d.id === 'macro') {
        ab.player.st.macro = (ab.player.st.macro || 0) + 1;
      } else {
        if (st.en) ab.energy += st.en;
        if (st.e) ab.energy += st.e;
        if (st.block) ab.player.block += st.block;
        if (st.draw) drawN(st.draw);
        if (st.dmg && ab.enemies[target]?.alive) {
          ab.enemies[target].hp = Math.max(0, ab.enemies[target].hp - st.dmg * timesMul);
          if (ab.enemies[target].hp <= 0) {
            ab.enemies[target].alive = false;
            if (!ab.alive().length) ab.over = 'win';
          }
        }
      }
      if (c.temp || d.kw?.includes('move') || d.kw?.includes('exhaust')) ab.exhaust.push(c);
      else ab.discard.push(c);
      maxEnergySeen = Math.max(maxEnergySeen, ab.energy);
      ab.played.push({ id: c.id, uid, target, pickUid, energyAfter: ab.energy });
      return true;
    };
    const prevAuto = autoH.cfg.autoBattle;
    autoH.cfg.autoBattle = true;
    while (!ab.over && abv.ended === 0 && steps < maxSteps) {
      if (!autoApi.stepAutoBattle()) break;
      steps++;
    }
    autoH.cfg.autoBattle = prevAuto;
    ab.play = origPlay;
    ab.playedThisTurn = 0;
    return { over: ab.over, ended: abv.ended, maxEnergySeen, fearlessFireEnergy, steps, bossHpLeft: ab.enemies[0].hp, played: ab.played };
  };

  //   23a) Super-Loop (`2x clone+` + `fork_fork+` + `coffee+` + `fearless+`, NO non-X attacks!) stacks 23+ energy & one-shots 250 HP boss!
  let sim = runEnergySim({
    bossHp: 250,
    hand: [
      { uid: 720, id: 'clone', up: true },
      { uid: 721, id: 'clone', up: true },
      { uid: 722, id: 'fork_fork', up: true },
      { uid: 723, id: 'coffee', up: true },
      { uid: 724, id: 'fearless', up: true },
    ],
  });
  assert.equal(sim.over, 'win', 'Super-Loop + coffee+ + fearless+ one-shots 250 HP boss without any non-X attack in hand');
  assert.ok(sim.fearlessFireEnergy >= 23, `stacked >=23E before firing fearless+ (got ${sim.fearlessFireEnergy}E)`);

  //   23b) Super-Loop `zero_cost+` Tutor -> draws `coffee+` + `fearless+` -> switches to energy stacking -> one-shots 200 HP boss!
  sim = runEnergySim({
    bossHp: 200,
    hand: [
      { uid: 730, id: 'clone', up: true },
      { uid: 731, id: 'clone', up: true },
      { uid: 732, id: 'fork_fork', up: true },
      { uid: 733, id: 'zero_cost', up: true },
    ],
    draw: [
      { uid: 734, id: 'println' },
      { uid: 735, id: 'borrowck' },
      { uid: 736, id: 'coffee', up: true },
      { uid: 737, id: 'fearless', up: true },
    ],
  });
  assert.equal(sim.over, 'win', 'Super-Loop tutors combo pieces with temp zero_cost+, then stacks energy & kills 200 HP boss with fearless+');
  assert.ok(sim.fearlessFireEnergy >= 19, `zero_cost tutor -> energy stack fired fearless+ at >=19E (got ${sim.fearlessFireEnergy}E)`);

  //   23c) Thin-deck Cycle Loop (`zero_cost+` thins deck -> `x_dump` + `baozi` + `x_token+` + `coffee+` -> `fearless+`, NO `fork_fork+`!) stacks 20+ energy & kills 220 HP boss!
  sim = runEnergySim({
    bossHp: 220,
    hand: [
      { uid: 740, id: 'zero_cost', up: true },
      { uid: 741, id: 'x_dump' },
      { uid: 742, id: 'fearless', up: true },
    ],
    draw: [
      { uid: 743, id: 'baozi' },
      { uid: 744, id: 'borrowck' },
      { uid: 745, id: 'coffee', up: true },
      { uid: 746, id: 'x_token', up: true },
    ],
  });
  assert.equal(sim.over, 'win', 'thin-deck zero_cost+ + x_dump + baozi + x_token+ cycle stacks 20+ energy and one-shots 220 HP boss with fearless+');
  assert.ok(sim.fearlessFireEnergy >= 20, `thin-deck cycle fired fearless+ at >=20E (got ${sim.fearlessFireEnergy}E)`);

  //   23d) Unreachable 9999 HP boss: cycle stops cleanly before maxPlaysLimit and STILL fires stacked `fearless+` (never wastes 30+ energy!)
  sim = runEnergySim({
    bossHp: 9999,
    hand: [
      { uid: 750, id: 'x_token', up: true },
      { uid: 751, id: 'x_dump' },
      { uid: 752, id: 'fearless', up: true },
    ],
    draw: [{ uid: 753, id: 'baozi', up: true }],
  });
  assert.ok(sim.fearlessFireEnergy >= 30, `unreachable-HP headroom cutoff fires fearless+ with >=30E instead of ending turn (got ${sim.fearlessFireEnergy}E)`);
  assert.ok(sim.bossHpLeft <= 9999 - 330, 'dealt massive stacked AoE damage before ending turn');

  //   23e) Multi-wave (`hasMoreWaves = true`): Super-Loop stops once `fearless+` clears the current wave instead of looping forever!
  ab.turn += 1;
  ab.over = null;
  ab.waves = [['next_wave']];
  ab.energy = 10;
  ab.enemies = [{ i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [
    { uid: 760, id: 'clone', up: true },
    { uid: 761, id: 'clone', up: true },
    { uid: 762, id: 'fork_fork', up: true },
    { uid: 763, id: 'coffee', up: true },
    { uid: 764, id: 'fearless', up: true },
  ];
  ab.draw_ = [];
  ab.discard = [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fearless', 'Super-Loop stops pumping energy once fearless+ already clears current wave in multi-wave battle');
  assert.equal(hint.reason, 'CLEAR WAVE', 'labels wave-clearing fearless+ as CLEAR WAVE');
  ab.waves = [];

  //   23f) Hand-10 unjam during Super-Loop energy stack: plays non-draw filler (`println`) BEFORE firing non-lethal `fearless+`!
  ab.turn += 1;
  ab.energy = 9;
  ab.enemies = [{ i: 0, id: 'boss', hp: 250, maxHp: 250, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [
    { uid: 770, id: 'clone', up: true },
    { uid: 771, id: 'fork_fork', up: true },
    { uid: 772, id: 'fork_fork', up: true },
    { uid: 773, id: 'coffee', up: true },
    { uid: 774, id: 'fearless', up: true },
    { uid: 775, id: 'println' },
    { uid: 776, id: 'println' },
    { uid: 777, id: 'println' },
    { uid: 778, id: 'println' },
    { uid: 779, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'println', 'plays non-draw filler to drop 10-card hand to 9 and unjam Super-Loop instead of firing premature fearless+');

  //   23g) `clone+` <-> `clone+` + `thermal` relic pumps PAST 4E for `fearless+`!
  ab.turn += 1;
  ab.relics = new Set(['thermal']);
  ab.energy = 5;
  ab.enemies = [{ i: 0, id: 'boss', hp: 140, maxHp: 140, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [
    { uid: 780, id: 'clone', up: true },
    { uid: 781, id: 'clone', up: true },
    { uid: 782, id: 'fearless', up: true },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'thermal + 2x clone+ keeps pumping energy past 4E for fearless+');
  assert.equal(hint.reason, 'CLONE LOOP', 'labels thermal + X-cost clone pump as CLONE LOOP');
  ab.relics = new Set();

  //   23h) DAG Ordering: 1E `clone` BEFORE 0E `coffee` (Move!), 1E `macro` BEFORE 5E `fearless` (but NOT at 2E!), non-draw `x_token+` preferred over `coffee+` at hand>=7!
  ab.turn += 1;
  ab.energy = 1;
  ab.enemies = [{ i: 0, id: 'e0', hp: 120, maxHp: 120, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [{ uid: 785, id: 'clone' }, { uid: 786, id: 'coffee' }, { uid: 787, id: 'fearless' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', '1E clone plays BEFORE 0E Move coffee so coffee is cloned instead of exhausted first');
  assert.equal(hint.pickUid, 786, '1E clone picks coffee');

  ab.energy = 5;
  ab.hand = [{ uid: 788, id: 'macro' }, { uid: 789, id: 'fearless' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'macro', '1E macro plays BEFORE 5E fearless (4E x 2 = 64 dmg > 5E = 40 dmg)');

  ab.energy = 1;
  ab.enemies[0].hp = 8;
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'fearless', 'plays lethal 1E fearless directly instead of stalling on macro');
  ab.enemies[0].hp = 120;

  ab.energy = 3;
  ab.draw_ = [{ uid: 799, id: 'println' }];
  ab.hand = [
    { uid: 790, id: 'clone', up: true },
    { uid: 791, id: 'coffee', up: true },
    { uid: 792, id: 'x_token', up: true },
    { uid: 793, id: 'fearless', up: true },
    { uid: 794, id: 'println' },
    { uid: 795, id: 'println' },
    { uid: 796, id: 'println' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', '0E clone+ copies energy engine before playing it');
  assert.equal(hint.pickUid, 792, 'prefers non-drawing +3E x_token+ over +2E draw coffee+ at 7-card hand with fearless+');

  // 24) Ops `op_both` HP preservation: never slices half HP on trivial normal fights or low-HP bosses;
  //     still triggers on lethal emergencies (`savesLife`), net-HP-positive kills, healthy high-HP boss finishers, and God Mode!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 45, maxHp: 45, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 3;
  ab.hand = [{ uid: 800, id: 'op_both' }, { uid: 801, id: 'op_stab' }, { uid: 802, id: 'op_duck' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.cardId, 'op_both', 'refuses to play op_both (-30 HP) on normal 45-HP guard dealing only 12 dmg');
  ab.hand = [{ uid: 800, id: 'op_both' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'ends turn instead of burning 30 HP via op_both on normal 45-HP guard dealing 12 dmg');

  // Zero-HP-loss lethal (`op_heavy`) ALWAYS beats `op_both` even on a boss at full HP!
  ab.player = { hp: 70, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'captain', hp: 18, maxHp: 90, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 14, times: 1 }, def: { elite: true } }];
  ab.energy = 2;
  ab.hand = [{ uid: 800, id: 'op_both' }, { uid: 803, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_heavy', 'always prefers 0-self-HP lethal op_heavy over half-HP op_both');

  // Lethal emergency (`savesLife`): at 16 HP facing 24-dmg sniper, `op_both+` (24 dmg, -8 HP) saves player at 8 HP instead of dying!
  ab.player = { hp: 16, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'sniper', hp: 22, maxHp: 32, block: 0, alive: true, st: {}, took: 0, key: 'shot', move: { dmg: 24, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 804, id: 'op_both', up: true }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_both', 'plays op_both+ in lethal emergency (16 HP vs 24 incoming) to save player life at 8 HP');

  // Net-HP-positive kill: at 50 HP facing 35-dmg enemy (50 HP), killing with `op_both` (-25 HP) saves +10 net HP vs taking 35 dmg!
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'captain', hp: 50, maxHp: 90, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 35, times: 1 }, def: { elite: true } }];
  ab.hand = [{ uid: 800, id: 'op_both' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_both', 'plays op_both when killing a 35-dmg attacker (-25 HP) is net HP-positive vs tanking 35 dmg');

  // Healthy high-HP elite boss finisher: at 70/75 HP vs 65-HP `captain` (hpAfter=35 >= 45% maxHp), one-shots cleanly;
  // at 48/75 HP (hpAfter=24 < 33), preserves HP instead of draining to low HP!
  ab.player = { hp: 70, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'captain', hp: 65, maxHp: 90, block: 0, alive: true, st: {}, key: 'shotgun', move: { dmg: 12, times: 1 }, def: { elite: true } }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_both', 'uses op_both as healthy high-HP finisher on 65-HP elite captain (stays at 35+ HP before elite heal)');
  ab.player = { hp: 48, maxHp: 75, block: 0, st: {} };
  ab.enemies[0].hp = 45;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'refuses op_both boss kill at 48/75 HP (would drop to 24 HP < 45% safe floor)');

  // God Mode plays `op_both` freely!
  autoH.cfg.godMode = true;
  ab.player = { hp: 48, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'op_both', 'godMode still allows op_both to nuke freely');
  autoH.cfg.godMode = false;

  // 25) V14 `prod_*` cards (`prod_lq_burn`, `prod_clone`, `prod_fork_upstream`, `prod_inj_roleplay`, `prod_fc_bait`, `prod_st_multisig`, `prod_lv_force`),
  //     Realtime `op_both`/`op_twin`/`realtimeWaitingBlock` fixes, & Ch2 Tab safety (`op_both`, `thorns`, `unwrap`, `deepfake_x`, flipped `uturn`)!
  Object.assign(autoCards, {
    prod_clone: { id: 'prod_clone', from: 'clone', pic: 'clone', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['exhaust'], pick: true, pickOf: e => e.id !== 'prod_clone', n: {} },
    prod_fork_upstream: { id: 'prod_fork_upstream', from: 'fork_upstream', pic: 'fork_upstream', ch: 2, type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: ['exhaust'], n: { copies: 3 } },
    prod_inj_roleplay: { id: 'prod_inj_roleplay', from: 'inj_roleplay', pic: 'inj_roleplay', ch: 2, type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: ['exhaust'], n: { confuse: 1 } },
    prod_fc_bait: { id: 'prod_fc_bait', from: 'fc_bait', pic: 'fc_bait', ch: 3, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'check', kw: ['exhaust'], n: { draw: 2 } },
    prod_lq_burn: { id: 'prod_lq_burn', from: 'lq_burn', pic: 'lq_burn', ch: 3, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'pool', kw: [], pick: true, n: { liq: 1, draw: 1 } },
    prod_st_multisig: { id: 'prod_st_multisig', from: 'st_multisig', pic: 'st_multisig', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'stake', kw: [], n: { v: 7 } },
    prod_lv_force: { id: 'prod_lv_force', from: 'lv_force', pic: 'lv_force', ch: 3, type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'lever', kw: [], n: { dmg: 9 } },
    big_blk_rt: { id: 'big_blk_rt', type: 'skill', target: 'self', cost: 2, rarity: 'rare', school: 'neutral', kw: [], n: { block: 20 } },
  });

  // 25a) `prod_lq_burn` burns fake news (`fn_pnp`) instead of Legendary index-0 card, and aborts when only core cards remain!
  ab.run = { ch: 3, mode: 'prod', gold: 60, relics: [], deck: [] };
  ab.ch3 = true; ab.player = { hp: 50, maxHp: 75, block: 0, st: {} }; ab.energy = 1;
  ab.enemies = [{ i: 0, id: 'bear', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} }];
  ab.hand = [{ uid: 810, id: 'fc_debunk' }, { uid: 811, id: 'fn_pnp' }, { uid: 812, id: 'prod_lq_burn' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'prod_lq_burn', 'plays prod_lq_burn to exhaust unplayable fn_pnp');
  assert.equal(hint.pickUid, 811, 'prod_lq_burn picks fn_pnp (uid 811) instead of Legendary fc_debunk at slot 0');
  ab.hand = [{ uid: 810, id: 'fc_debunk' }, { uid: 812, id: 'prod_lq_burn' }];
  ab.energy = 0;
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'prod_lq_burn refuses to burn Legendary fc_debunk when no disposable card is in hand');

  // 25b) `prod_clone` picks high-value card (`move_heavy`) instead of slot-0 `borrowck` and gets `COPY CARD` reason!
  ab.ch3 = false; ab.run = { ch: 1, mode: 'prod', gold: 60, relics: [], deck: [] };
  ab.energy = 1;
  ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.hand = [{ uid: 813, id: 'borrowck' }, { uid: 814, id: 'move_heavy' }, { uid: 815, id: 'prod_clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'prod_clone', 'plays 0E prod_clone');
  assert.equal(hint.pickUid, 814, 'prod_clone picks 17-dmg move_heavy over slot-0 borrowck');
  assert.equal(hint.reason, 'COPY CARD', 'labels prod_clone with COPY CARD reason');

  // 25c) `prod_fork_upstream`, `prod_inj_roleplay`, `prod_fc_bait`, `prod_st_multisig`, & `prod_lv_force`!
  ab.discard = []; ab.energy = 1;
  ab.hand = [{ uid: 816, id: 'prod_fork_upstream' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'gates prod_fork_upstream when discard pile is empty');

  ab.hand = [{ uid: 817, id: 'prod_inj_roleplay' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'gates 1E prod_inj_roleplay when enemy is not attacking');

  ab.ch3 = true; ab.energy = 0;
  ab.hand = [{ uid: 818, id: 'prod_fc_bait' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'gates prod_fc_bait at 0E when player cannot handle generated fake news');

  ab.enemies = [{ i: 0, id: 'bear', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 14, times: 1 }, def: {} }];
  ab.playedThisTurn = 1; ab.energy = 2;
  ab.hand = [{ uid: 819, id: 'println' }, { uid: 820, id: 'prod_st_multisig' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'prod_st_multisig', 'plays prod_st_multisig BEFORE card #3 when needing block');
  ab.playedThisTurn = 0;

  ab.enemies = [
    { i: 0, id: 'bear', hp: 35, maxHp: 40, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'bear', hp: 22, maxHp: 36, block: 0, alive: true, st: {}, key: 'maul', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 821, id: 'prod_lv_force' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'prod_lv_force targets 22/36 HP enemy pushed under 50% HP by hit 1');
  ab.ch3 = false;

  // 25d) Realtime fixes: never stall for gated `op_both`, play persistent `op_twin` before 2E `op_heavy`, & hold paid attacks when waiting for 2E shield!
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.rule = { dash: true, run: { hand: 5, every: 5.5 } };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, cd: 9.0, cd0: 11.0, key: 'baton', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1; ab.maxEnergy = 3;
  ab.hand = [{ uid: 822, id: 'op_stab' }, { uid: 823, id: 'op_both' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'op_stab', 'realtime dash does NOT stall 1E op_stab waiting for HP-gated 2E op_both');

  ab.hand = [{ uid: 824, id: 'op_twin' }, { uid: 825, id: 'op_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'op_twin', 'realtime dash plays persistent 1E op_twin BEFORE waiting for 2E op_heavy');

  ab.enemies[0].cd = 2.6;
  ab.enemies[0].move = { dmg: 20, times: 1 };
  ab.hand = [{ uid: 822, id: 'op_stab' }, { uid: 826, id: 'big_blk_rt' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'realtimeWaitingBlock holds paid 1E attack op_stab at cd=2.6s so 2E 20-block unlocks before strike');
  ab.hand = [{ uid: 822, id: 'op_stab' }, { uid: 826, id: 'big_blk_rt' }, { uid: 827, id: 'op_throw' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'op_throw', 'realtimeWaitingBlock still fires free 0E op_throw while saving 1E for 2E shield');
  ab.rule = {};

  // 25e) Ch2 Tab safety: never Tab-replay `op_both`, and block suicidal Tab lethal against `thorns`!
  ab.run = { ch: 2, gold: 60, relics: [], deck: [] };
  ab.ch2 = true; ab.tabs = 1; ab.gen = false; ab.relics = new Set(['duck']);
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.last = { uid: 828, id: 'op_both' };
  ab.energy = 0; ab.hand = [];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'Ch2 Tab refuses to replay op_both and halve player HP');

  ab.player = { hp: 2, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'corro', hp: 8, maxHp: 80, block: 0, alive: true, st: { thorns: 2 }, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.last = { uid: 829, id: 'move_heavy' };
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'end', 'checkCh2TabLethal blocks suicidal Tab lethal against thorns when player has 2 HP & 0 block');

  // 25f) Tab lethal rejects random-damage `ub` and multi-target random `ds_chan`; `dk_frisk` credits kill-heal in survival; AoE `d_important` flinches shielded `sniper`!
  autoCards.ub = { id: 'ub', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'unsafe', kw: ['sure'], n: { lo: 1, hi: 34 } };
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'guard', hp: 10, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.last = { uid: 830, id: 'ub' };
  ab.energy = 1;
  ab.hand = [{ uid: 831, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.type, 'play', 'checkCh2TabLethal does NOT fire random-damage ub as guaranteed TAB LETHAL over deterministic move_heavy');

  ab.enemies = [
    { i: 0, id: 'guard', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} },
    { i: 1, id: 'guard', hp: 20, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} },
  ];
  ab.last = { uid: 832, id: 'ds_chan' };
  ab.hand = [{ uid: 833, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.notEqual(hint.reason, 'TAB LETHAL', 'checkCh2TabLethal does NOT treat multi-target random ds_chan as guaranteed TAB LETHAL');
  ab.ch2 = false; ab.tabs = 0; ab.last = null; ab.relics = new Set();

  // `dk_frisk` credits its +6 on-kill heal in survival so player at 6 HP vs 10 dmg + 8-HP minion survives (`6+6-10=2` > baseline `-4`) instead of aborting!
  ab.run = { ch: 2, dark: { light: 60, slay: false }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 6, maxHp: 75, block: 0, st: {} };
  ab.enemies = [
    { i: 0, id: 'e0', hp: 8, maxHp: 20, block: 0, alive: true, st: { thorns: 3 }, key: 'idle', move: { block: 0 }, def: {} },
    { i: 1, id: 'e1', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 834, id: 'dk_frisk' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'dk_frisk', 'dk_frisk credits +6 kill heal in survival so 6 HP - 3 thorns + 6 heal - 8 dmg = 1 HP saves life vs -2 baseline');

  // AoE block-stripping `d_important` strips sniper block to recognize `FLINCH SNIPER`!
  const origImpTarget = autoCards.d_important.target;
  const origImpDmg = autoCards.d_important.n.dmg;
  autoCards.d_important.target = 'all';
  autoCards.d_important.n.dmg = 14;
  ab.run = { ch: 3, ops: { deaths: 0 }, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 50, maxHp: 62, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'sniper', hp: 40, maxHp: 40, block: 12, took: 0, alive: true, st: {}, key: 'shot', move: { dmg: 22, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 835, id: 'd_important' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.reason, 'FLINCH SNIPER', 'AoE block-stripping d_important ignores sniper block and spots FLINCH SNIPER');
  autoCards.d_important.target = origImpTarget;
  autoCards.d_important.n.dmg = origImpDmg;

  // 25g) Targeting & CopyPicker edge fixes: shell-crack when slot-0 has dodge, single-hit-only clonecrab anti-split, `x_paste` vs slot-0 immune/fake foe, & `clone` skipping active `hand_artisan` / `op_four`!
  ab.run = { ch: 2, gold: 60, relics: [], deck: [] };
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [
    { i: 0, id: 'e404', hp: 30, maxHp: 30, block: 0, alive: true, st: { dodge: 1 }, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'indie', hp: 50, maxHp: 50, block: 0, alive: true, st: { shell: 12 }, key: 'atk', move: { dmg: 18, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 836, id: 'move_heavy' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'cracks slot-1 indie shell even when slot-0 e404 has dodge');

  // Multi-hit `iter` (4x3=12) must NOT treat 15-HP `clonecrab` as a single-hit split-preventer over another non-clone target!
  autoCards.iter = { id: 'iter', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: [], n: { dmg: 3, times: 4 } };
  ab.enemies = [
    { i: 0, id: 'clonecrab', hp: 15, maxHp: 24, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'e1', hp: 14, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 837, id: 'iter' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.targetIdx, 1, 'multi-hit iter does NOT falsely aim at 15-HP clonecrab thinking it prevents split');

  // `x_paste` skips slot-0 `deepfake_x` (0 dmg) and compares real attack dmg against slot-1 `deepfake` (`move_heavy` 17 dmg > `println` 6 dmg at equal 2E)!
  autoCards.big_atk_2e = { id: 'big_atk_2e', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'neutral', kw: [], n: { dmg: 22 } };
  autoCards.weak_atk_2e = { id: 'weak_atk_2e', type: 'attack', target: 'enemy', cost: 2, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 8 } };
  ab.enemies = [
    { i: 0, id: 'deepfake_x', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'deepfake', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} },
  ];
  ab.energy = 3;
  ab.hand = [{ uid: 838, id: 'weak_atk_2e' }, { uid: 839, id: 'big_atk_2e' }, { uid: 840, id: 'x_paste' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'x_paste', 'plays x_paste when 2E attacks are in hand');
  assert.equal(hint.pickUid, 839, 'x_paste ignores slot-0 deepfake_x and picks 22-dmg big_atk_2e over 8-dmg weak_atk_2e');

  // `clone` skips already-active non-stacking `hand_artisan` (`st.artisan: 1`) & already-active `op_four` (`st.four: 3`)!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: { artisan: 1, four: 3 } };
  ab.enemies = [{ i: 0, id: 'e0', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 841, id: 'hand_artisan' }, { uid: 842, id: 'op_four' }, { uid: 843, id: 'move_heavy' }, { uid: 844, id: 'clone' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint.cardId, 'clone', 'plays 0E clone');
  assert.equal(hint.pickUid, 843, 'clone skips active hand_artisan & active op_four and copies move_heavy');

  // 25h) V15 Realtime & Prod Auto Battle fixes:
  // (1) `realtimeWaitingBig` does NOT stall on already-active non-stacking `static_life` or gated `lq_51`!
  ab.rule = { dash: true, rush: true, run: { hand: 5 } };
  ab.live = null;
  ab.player = { hp: 60, maxHp: 75, block: 0, st: { static_life: 1 } };
  ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, cd: 4.5, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.maxEnergy = 3;
  ab.hand = [{ uid: 845, id: 'println' }, { uid: 846, id: 'static_life' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'println', 'realtimeWaitingBig does NOT stall on duplicate already-active static_life');

  // (2) `realtimeWaitingBlock` does NOT abort high-value Alameda `tr_squeeze` trade card!
  ab.rule = { live: true };
  ab.live = { p: 100, her: { side: 1, liq: 94 }, fx: {}, bets: [], mode: { key: 'make', dir: 1 }, candles: [] };
  ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, cd: 2.8, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.maxEnergy = 3;
  autoCards.big_blk_2e = { id: 'big_blk_2e', type: 'skill', target: 'self', cost: 2, rarity: 'rare', school: 'neutral', kw: [], n: { block: 18 } };
  autoCards.tr_squeeze = { id: 'tr_squeeze', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: {} };
  ab.hand = [{ uid: 847, id: 'tr_squeeze' }, { uid: 848, id: 'borrowck' }, { uid: 849, id: 'big_blk_2e' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'tr_squeeze', 'realtimeWaitingBlock does NOT block Alameda tr_squeeze trade card');
  ab.live = null;

  // (3) C enemy death blast (`(!rule.dash || rule.rush)`): safe kill in non-rush `dash`, blocked suicide in `rush`!
  ab.player = { hp: 6, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'c', hp: 5, maxHp: 30, block: 0, alive: true, cd: 4.5, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 850, id: 'println' }];
  ab.rule = { dash: true };
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'println', 'non-rush rule.dash does NOT apply C death blast (safe kill at 6 HP)');
  ab.rule = { dash: true, rush: true };
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'Lab Rush (rule.dash + rule.rush) still applies 10-dmg C death blast and blocks 6-HP suicide');
  ab.rule = {};

  // (4) Nginx `isPreciousNginxDef` protects `prod_clone` (`pic: 'clone'`) when a cheap probe exists!
  autoCards.prod_clone = { id: 'prod_clone', pic: 'clone', from: 'clone', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', pick: true, kw: ['exhaust'], n: {} };
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.playedThisTurn = 0;
  ab.enemies = [{ i: 0, id: 'nginx', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 851, id: 'prod_clone' }, { uid: 852, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'println', 'Nginx probe protects prod_clone (pic: clone) and probes with println first');

  // (5) `clone` (`scoreCopyTarget`) skips slot-0 `deepfake_x` (0 dmg) and copies high-dmg attack over weak filler!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.playedThisTurn = 1;
  ab.enemies = [
    { i: 0, id: 'deepfake_x', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'deepfake', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} },
  ];
  ab.energy = 1;
  ab.hand = [
    { uid: 853, id: 'clone' },
    { uid: 854, id: 'weak_atk_2e' },
    { uid: 855, id: 'big_atk_2e' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'clone', 'plays 0E clone');
  assert.equal(hint?.pickUid, 855, 'clone ignores slot-0 deepfake_x and picks 22-dmg big_atk_2e over 8-dmg weak_atk_2e');

  // (6) Alameda (`b.live`) NEVER marks mob kills as `killsAll` (+3000 beating `tr_take`/`tr_squeeze`),
  //     and V15 Side Alameda (`rule.pure: true`) prioritizes K-Line trade cards (`tr_up`) over 0-pool-dmg mob clears & safe `tr_gc`!
  ab.rule = { live: true };
  ab.live = {
    p: 100,
    her: { side: 1, liq: 94 },
    fx: {},
    bets: [{ side: 1, entry: 96, left: 3, secs: 5 }],
    mode: { key: 'trend', dir: 1 },
    candles: [],
  };
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'e0', hp: 4, maxHp: 30, block: 0, alive: true, cd: 4.5, st: {}, key: 'idle', move: { block: 0 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 856, id: 'println' }, { uid: 857, id: 'tr_take' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'tr_take', 'Alameda live does NOT mark last mob kill as KILL ALL (+3000) over tr_take');

  ab.rule = { live: true, pure: true };
  ab.live.bets = [];
  ab.live.her = null;
  autoCards.tr_gc = { id: 'tr_gc', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: {} };
  ab.hand = [{ uid: 858, id: 'println' }, { uid: 859, id: 'tr_gc' }, { uid: 860, id: 'tr_up' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'tr_up', 'V15 Side Alameda (rule.pure) prioritizes tr_up K-Line trade over 0-pool-dmg mob clear & non-urgent tr_gc');

  // (7) V16 Alameda Pure Mode buffs (`rule.away: 200`, `rule.back: 1`):
  //     - `tr_pump` pushing AWAY from her liquidation (`her.side === 1`, `pushDir === 1`) heals Alameda +200 -> skipped for a small 40G bet!
  //     - `tr_down` counter-trend bet (`trend.dir === 1`) when `rule.back === 1` -> skipped so losing doesn't heal Alameda!
  ab.rule = { live: true, pure: true, away: 200, back: 1 };
  ab.live = {
    p: 100,
    her: { side: 1, liq: 94 },
    fx: {},
    bets: [{ side: 1, entry: 99, cash: 40, left: 4, secs: 8 }],
    mode: { key: 'trend', dir: 1 },
    candles: [],
  };
  ab.enemies = [];
  ab.energy = 2;
  ab.hand = [{ uid: 861, id: 'tr_pump' }, { uid: 862, id: 'tr_down' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint, null, 'V16 Alameda Pure blocks tr_pump (heals her +200 > 80 bet swing) and counter-trend tr_down (back=1 heals her on loss)');
  // Pushing TOWARD her liquidation (`tr_dump` vs `her.side === 1`) still fires immediately!
  ab.hand = [{ uid: 861, id: 'tr_pump' }, { uid: 863, id: 'tr_dump' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'tr_dump', 'V16 Alameda Pure still fires tr_dump toward her liquidation line');
  ab.live = null;
  ab.rule = {};

  // Restore shared fixture mutations
  autoCards.clone.cost = 0;
  delete autoCards.clone.up;
  autoCards.macro.cost = 0;
  delete autoCards.macro.up;
  ab.draw_ = [];
  ab.discard = [];
  ab.relics = new Set();
  ab.run = { ch: 1, gold: 60, relics: [], deck: [] };


  console.log('  [PASS] all 328 Play Advisor, CloneLoop, Ch3, Ops & Realtime assertions passed!');
}
