import assert from 'node:assert/strict';

import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5b. Smart Auto Battle AI (Ch2 / Tab / Dark / NG+ Slay) ===');
  const { autoCards, ab, abv, autoH, autoApi } = createAutoBattleHarness();
  ab.enemies[1].alive = false;
  abv.ended = 27;

  // 5t. Chapter 2 Auto Battle AI (ultraman shorting, agent inj_system, indie shell/trial taunt, cite rules, fork/inject/k_*, Tab completion)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.playedThisTurn = 0; ab.ch2 = false; ab.tabs = 0; ab.gen = false;

  // Ultraman fight: s_plug interrupts `raise` first, s_audit precedes s_report, s_report cashes out hype BEFORE s_open wipes hype!
  ab.flags = { val: { v: 500, start: 500, top: 500 } };
  ab.enemies[0] = { i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, alive: true, st: { hype: 4 }, key: 'raise', move: { block: 0 }, def: { ultra: true } };
  ab.enemies[1] = { i: 1, id: 'zhufan', hp: 60, maxHp: 60, block: 0, alive: true, st: {}, key: 'paste', move: { dmg: 9, times: 1 }, def: { minion: true, leech: true } };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 3;
  ab.hand = [{ uid: 170, id: 's_open' }, { uid: 171, id: 's_report' }, { uid: 172, id: 's_plug' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_plug', 's_plug immediately interrupts Ultraman fundraising');

  ab.enemies[0].key = 'sora';
  ab.hand = [{ uid: 173, id: 's_open' }, { uid: 174, id: 's_report' }, { uid: 175, id: 's_audit' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_audit', 's_audit plays BEFORE shorting cards to double valuation crash');

  ab.hand = [{ uid: 176, id: 's_open' }, { uid: 177, id: 's_report' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_report', 's_report cashes out hype BEFORE s_open wipes hype to 0');

  // Normal attack in Ultraman fight targets `zhufan` minion (immune ultraman takes 0)
  ab.hand = [{ uid: 178, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'normal attack targets zhufan minion instead of HP-immune ultraman');
  ab.flags = {};

  // Agent boss: prioritizes `inj_system` immediately when Agent is not yet injected
  ab.enemies[0] = { i: 0, id: 'agent', hp: 300, maxHp: 300, block: 0, alive: true, st: {}, key: 'plan', move: { dmg: 15, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 179, id: 'move_heavy' }, { uid: 180, id: 'inj_system' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_system', 'prioritizes inj_system against Agent boss');

  // Indie boss: `fork_alt` prioritizes cracking 40 shell; with `trial` taunt minion, peels 1-HP trial with cheap println before nuke!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 160, maxHp: 160, block: 0, alive: true, st: { shell: 40 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'trial', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'pop', move: { dmg: 2, times: 1 }, def: { minion: true, taunt: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 181, id: 'move_heavy' }, { uid: 182, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels 1-HP trial taunt minion with cheap println before throwing move_heavy');
  assert.equal(ab.played.at(-1).target, 1, 'targets trial taunt minion');

  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 183, id: 'move_heavy' }, { uid: 184, id: 'fork_alt' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_alt', 'prioritizes fork_alt to crack indie 40 shell');

  // Cite fake rules: refuses suicidal attack under `rule_atk` when HP <= 2
  ab.enemies[0] = { i: 0, id: 'cite', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'peer', move: { block: 8 }, def: {} };
  ab.player.hp = 2; ab.player.block = 0; ab.player.st = { rule_atk: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 185, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 28, 'refuses suicidal attack under cite rule_atk when HP <= 2');
  ab.player.st = {}; ab.player.hp = 50;

  // Chapter 2 `k_deprecated` (pic: deprecated) plays BEFORE `macro`; `fork_army` waits for cheaper cards; `fork_upstream` skips on empty discard
  ab.energy = 2;
  ab.hand = [{ uid: 186, id: 'macro' }, { uid: 187, id: 'k_deprecated' }, { uid: 188, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'k_deprecated', 'Chapter 2 k_deprecated plays BEFORE macro');

  ab.energy = 2; ab.playedThisTurn = 0;
  ab.hand = [{ uid: 189, id: 'fork_army' }, { uid: 190, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'plays cheaper card before fork_army to scale hit count');

  ab.discard = []; ab.energy = 1;
  ab.hand = [{ uid: 191, id: 'fork_upstream' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 29, 'skips fork_upstream when discard has no eligible cards');

  // Chapter 2 Tab completion: preserves craft >= 4 when !artisan; replays strong `b.last` when craft is low!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 192, id: 'move_heavy' }; ab.hand = []; ab.energy = 0;
  ab.player.st = { craft: 5 };
  autoApi.stepAutoBattle();
  assert.equal(ab.tabbed.length, 0, 'preserves high craft stacks (>=4) instead of wiping them with Tab');
  assert.equal(abv.ended, 30, 'ends turn cleanly to keep craft stacks');

  ab.player.st = {}; ab.tabs = 1; ab.hand = []; ab.energy = 0;
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.tabbed, ['move_heavy'], 'uses Chapter 2 Copilot Tab to replay b.last when safe');

  // DeepSeek generate (`b.gen`): picks highest rarity card from `b.recent`
  ab.gen = true; ab.tabs = 1; ab.recent = [{ uid: 193, id: 'println' }, { uid: 194, id: 'fork_army' }]; ab.hand = []; ab.energy = 0;
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.generated, ['fork_army'], 'uses Chapter 2 DeepSeek generate to copy highest value recent card');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0;

  // 5u. Chapter 2 deep mechanics (confuse/inject 0-threat, Ultraman 15% coup bounce & s_prompt burn guard, solo ultraman skip, tab_prompt before Tab, hand_kata craft>=3, inj_err vs viberust)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.playedThisTurn = 0; ab.ch2 = false; ab.tabs = 0; ab.gen = false; ab.tabbed = [];

  // Injected Agent hits itself (0 threat to player) -> attacks with move_heavy instead of wasting energy blocking with borrowck!
  ab.enemies[0] = { i: 0, id: 'agent', hp: 200, maxHp: 300, block: 0, alive: true, st: { inject: 2 }, key: 'retry', move: { dmg: 22, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 30; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 200, id: 'borrowck' }, { uid: 201, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'attacks injected Agent instead of wasting energy blocking 0 real threat');

  // Ultraman near 15% board-coup bounce (20% = 100/500, !coup): plays small `s_exodus` to pop coup instead of wasting `s_audit` + `s_report`!
  ab.flags = { val: { v: 100, start: 500, top: 500, coup: false } };
  ab.enemies[0] = { i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, alive: true, st: { hype: 5 }, key: 'sora', move: { dmg: 20, times: 1 }, def: { ultra: true } };
  ab.player.hp = 50; ab.energy = 2;
  ab.hand = [{ uid: 202, id: 's_audit' }, { uid: 203, id: 's_report' }, { uid: 204, id: 's_exodus' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 's_exodus', 'pops Ultraman 15% board-coup bounce with small s_exodus instead of wasting s_audit/s_report');

  // Doesn't overwrite an audited 12%/turn `s_prompt` burn with a weaker 6%/turn un-audited `s_prompt`, and skips pure attacks vs solo immune Ultraman
  ab.flags = { val: { v: 200, start: 500, top: 500, coup: true }, burnPct: 12 };
  ab.enemies[0].st = { burnv: 3 };
  ab.energy = 2;
  ab.hand = [{ uid: 205, id: 's_prompt' }, { uid: 206, id: 'hand_line' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 31, 'refuses to downgrade audited 12% s_prompt burn and skips pure attack vs solo immune Ultraman');
  ab.flags = {};

  // `tab_prompt` (`tabless` + `tabsure`) plays BEFORE Copilot `b.tab()` fires so Tab gets 0% hallucination + full power!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 207, id: 'move_heavy' }; ab.relics = new Set(['duck']); ab.flags = {};
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1; ab.hand = [{ uid: 208, id: 'tab_prompt' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_prompt', 'plays tabless tab_prompt BEFORE firing Copilot Tab');
  assert.equal(ab.tabbed.length, 0, 'did not prematurely fire Tab before tab_prompt');
  ab.ch2 = false; ab.tabs = 0; ab.relics = new Set();

  // `hand_kata` waits for `hand_comment` when craft === 2 so `hand_kata` hits 3 times at craft >= 3!
  ab.player.st = { craft: 2 }; ab.energy = 1;
  ab.hand = [{ uid: 209, id: 'hand_kata' }, { uid: 210, id: 'hand_comment' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_comment', 'stacks craft to 3 with hand_comment BEFORE firing hand_kata for 3rd hit');
  ab.player.st = {};

  // `inj_err` beats `println` against `viberust` (15% self-panic + dazed skip!)
  ab.enemies[0] = { i: 0, id: 'viberust', hp: 260, maxHp: 260, block: 0, alive: true, st: {}, key: 'big', move: { dmg: 24, times: 1 }, def: { panic: 0.2, dazes: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 211, id: 'println' }, { uid: 212, id: 'inj_err' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_err', 'prioritizes inj_err against viberust for massive panic/daze value');

  // `hand_offline` (拔网线写代码): plays BEFORE `hand_kata` (肌肉记忆) and does NOT fire Tab to wipe existing craft!
  ab.ch2 = true; ab.tabs = 1; ab.last = { uid: 213, id: 'move_heavy' }; ab.tabbed = [];
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.st = { craft: 2 }; ab.energy = 2;
  ab.hand = [{ uid: 214, id: 'hand_kata' }, { uid: 215, id: 'hand_offline' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_offline', 'plays hand_offline BEFORE hand_kata to unlock 3rd hit and boost all hits');
  assert.equal(ab.tabbed.length, 0, 'does not trigger Tab to wipe existing craft before hand_offline');
  ab.ch2 = false; ab.tabs = 0;

  // `hand_masterpiece` (编译理解) doubles craft 2 -> 4 BEFORE `hand_kata` to unlock 3rd hit!
  ab.player.st = { craft: 2 }; ab.energy = 3;
  ab.hand = [{ uid: 216, id: 'hand_kata' }, { uid: 217, id: 'hand_masterpiece' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_masterpiece', 'plays hand_masterpiece (doubles craft 2->4) BEFORE hand_kata');
  ab.player.st = {};

  // `fork_pr` (提 PR) fires BEFORE spending `temp` `contrib` cards so `fork_pr` gets full `+per * tempInHand`!
  ab.energy = 1;
  ab.hand = [{ uid: 218, id: 'contrib', temp: true }, { uid: 219, id: 'contrib', temp: true }, { uid: 220, id: 'fork_pr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_pr', 'plays fork_pr BEFORE spending temp contrib cards to keep temp bonus');

  // Unupgraded 1-cost `inj_roleplay` skips when no enemy intends to attack
  ab.enemies[0].move = { block: 8 };
  ab.energy = 1;
  ab.hand = [{ uid: 221, id: 'inj_roleplay' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 32, 'skips 1-cost inj_roleplay when no enemy intends to attack');

  // 5v. `tabsure` (提示词工程) smart priority:
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.ch2 = true; ab.gen = false; ab.tabbed = []; ab.generated = [];

  // 1) Waits for stronger `tab_vibe` in hand instead of burning `tabsure` early on old `move_heavy`!
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 222, id: 'move_heavy' }; ab.energy = 1;
  ab.hand = [{ uid: 223, id: 'tab_vibe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_vibe', 'plays stronger tab_vibe FIRST before consuming tabsure');
  assert.equal(ab.tabbed.length, 0, 'did not waste tabsure on weaker old b.last while tab_vibe was in hand');

  // 2) Fires `tabsure` immediately on strong uncommon `move_heavy` BEFORE weaker `println` overwrites `b.last`!
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 224, id: 'move_heavy' }; ab.energy = 1;
  ab.hand = [{ uid: 225, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.deepEqual(ab.tabbed, ['move_heavy'], 'fires tabsure immediately on strong uncommon move_heavy before println overwrites b.last');

  // 3) Preserves persistent `tabsure` across turns instead of burning it on weak `println` at end of turn!
  ab.tabbed = [];
  ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.last = { uid: 226, id: 'println' }; ab.energy = 0; ab.hand = [];
  autoApi.stepAutoBattle();
  assert.equal(ab.tabbed.length, 0, 'preserves persistent tabsure instead of wasting it on weak println at end of turn');
  assert.equal(abv.ended, 33, 'ends turn cleanly carrying tabsure to next turn');

  // 4) DeepSeek (`b.gen`) with `tabsure` waits for `tab_vibe` in hand instead of immediately generating weak `println` from `b.recent`!
  ab.gen = true; ab.player.st = { tabsure: 1 }; ab.tabs = 1; ab.recent = [{ uid: 227, id: 'println' }]; ab.energy = 1;
  ab.hand = [{ uid: 228, id: 'tab_vibe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'tab_vibe', 'DeepSeek waits to play tab_vibe before spending tabsure on weak recent println');
  assert.equal(ab.generated.length, 0, 'did not prematurely generate println');
  // 5) Standard Copilot (`!safeTab`, no tabsure/duck) STILL fires/hints Tab on strong `move_heavy` BEFORE weaker `println` overwrites `b.last`!
  ab.gen = false; ab.tabbed = []; ab.generated = []; ab.player.st = {}; ab.relics = new Set();
  ab.tabs = 1; ab.last = { uid: 229, id: 'move_heavy' }; ab.energy = 1; ab.hand = [{ uid: 230, id: 'println' }];
  let tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'tab', 'hints USE TAB on strong move_heavy before weaker println overwrites b.last even without tabsure');
  assert.equal(tabHint.reason, 'TAB REPLAY', 'labels standard mid-turn overwrite protection as TAB REPLAY');

  // 6) `tab_accept` (`tabfull: 1`) hints FULL REPLAY immediately on strong `move_heavy` before `println` overwrites `b.last`!
  ab.player.st = { tabfull: 1 };
  tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'tab', 'hints USE TAB under tabfull before println overwrites b.last');
  assert.equal(tabHint.reason, 'FULL REPLAY', 'labels tabfull replay as FULL REPLAY');

  // 7) DeepSeek (`b.gen`, `!safeTab`) hints `GEN #3` BEFORE `println` evicts `move_heavy` from slot 2 of a full 3-slot `b.recent`!
  ab.gen = true; ab.player.st = {}; ab.tabs = 1;
  ab.recent = [{ uid: 231, id: 'borrowck' }, { uid: 232, id: 'cargo_run' }, { uid: 233, id: 'move_heavy' }];
  ab.energy = 1; ab.hand = [{ uid: 234, id: 'println' }];
  tabHint = autoApi.getBattleHint();
  assert.equal(tabHint.type, 'generate', 'hints DeepSeek generate before println evicts move_heavy from slot 2 of b.recent');
  assert.equal(tabHint.pickIdx, 2, 'targets slot 2 (move_heavy) before eviction');
  assert.equal(tabHint.reason, 'GEN #3', 'labels slot-2 eviction save as GEN #3');
  ab.ch2 = false; ab.gen = false; ab.tabs = 0; ab.player.st = {};

  // 5w. Chapter 2 enemy mechanics (`deadlock` pair + `x_paste` lock skip + `indie` shell stun + `clonecrab` <6 HP no-split + `loopagent` 15-dmg reset + `cite` lethal uncite + `gradient` skill guard)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.ch2 = false; ab.tabs = 0; ab.gen = false;

  // Dual `deadlock`: focuses the holder locking the high-cost bomb (`e1` locking `hand_masterpiece` 2E, lower HP) over `e0` locking `println` 1E!
  ab.enemies[0] = { i: 0, id: 'deadlock', hp: 46, maxHp: 46, block: 0, alive: true, st: { holding: 1 }, key: 'lock', move: { dmg: 9, times: 1 }, def: { mate: 'deadlock' } };
  ab.enemies[1] = { i: 1, id: 'deadlock', hp: 30, maxHp: 46, block: 0, alive: true, st: { holding: 1 }, key: 'lock', move: { dmg: 9, times: 1 }, def: { mate: 'deadlock' } };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 2;
  ab.hand = [
    { uid: 230, id: 'println', lock: 0 },
    { uid: 231, id: 'hand_masterpiece', lock: 1 },
    { uid: 232, id: 'move_heavy' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'focuses deadlock holding higher-value locked card / lower HP to unlock it fastest');

  // `x_paste` skips deadlock-locked card and picks unlocked 2E attack instead!
  ab.energy = 2;
  ab.hand = [
    { uid: 233, id: 'x_paste' },
    { uid: 234, id: 'hand_masterpiece', lock: 1 },
    { uid: 235, id: 'mut_borrow' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_paste', 'plays x_paste');
  assert.equal(ab.played.at(-1).pick, 235, 'x_paste skips deadlock-locked hand_masterpiece and picks unlocked mut_borrow');

  // `indie` with 8 shell left and attacking for 18 dmg: cracks shell with `println` (stuns & cancels 18 dmg!) instead of blocking with `borrowck`!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 100, maxHp: 160, block: 0, alive: true, st: { shell: 8 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1].alive = false;
  ab.energy = 1;
  ab.hand = [{ uid: 236, id: 'borrowck' }, { uid: 237, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'cracks indie remaining 8 shell to stun and cancel all 18 incoming damage');

  // `clonecrab` at 20 HP: plays single-hit `move_heavy` (17 dmg -> 3 HP < 6, NO SPLIT!) instead of multi-hit `hand_kata` (splits twice!)
  ab.enemies[0] = { i: 0, id: 'clonecrab', hp: 20, maxHp: 48, block: 0, alive: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 238, id: 'hand_kata' }, { uid: 239, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'drops clonecrab below 6 HP with single hit to prevent .clone() split');

  // `loopagent` (`loopn: 4`, `took: 8`, attacking 3x4=12): pushes `took >= 15` with `println` (10 dmg -> resets loopn to 1!) over `borrowck`
  ab.enemies[0] = { i: 0, id: 'loopagent', hp: 50, maxHp: 60, block: 0, alive: true, took: 8, st: { loopn: 4 }, key: 'sorry', move: { dmg: 3, times: 4 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 240, id: 'borrowck' }, { uid: 241, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'pushes loopagent past 15 dmg to trigger ^C reset and cut incoming hits');

  // `cite` lethal at 2 HP under `rule_atk`: killing the last `cite` triggers `uncite()` BEFORE `rules()` -> 0 rule dmg, allowed to win!
  ab.enemies[0] = { i: 0, id: 'cite', hp: 8, maxHp: 50, block: 0, alive: true, st: {}, key: 'cite', move: { dmg: 8, times: 1 }, def: {} };
  ab.player.hp = 2; ab.player.block = 0; ab.player.st = { rule_atk: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 242, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'kills last cite at 2 HP under rule_atk because death uncite() runs before rules()');
  ab.player.st = {}; ab.player.hp = 50;

  // `clonecrab` at 48 HP with ONLY `hand_kata` in hand: STILL attacks (clamped delayScore >= 1, never stalls!)
  ab.enemies[0] = { i: 0, id: 'clonecrab', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 243, id: 'hand_kata' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'hand_kata', 'still plays hand_kata vs clonecrab when it is the only attack (delayScore never stalls)');

  // `fork_alt+` (12 dmg) lets `println` (10 dmg) clear 1-HP `trial` taunt FIRST so `fork_alt+` cracks `indie`'s 40 shell!
  ab.enemies[0] = { i: 0, id: 'indie', hp: 160, maxHp: 160, block: 0, alive: true, st: { shell: 40 }, key: 'live', move: { dmg: 6, times: 3 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'trial', hp: 1, maxHp: 1, block: 0, alive: true, st: {}, key: 'pop', move: { dmg: 2, times: 1 }, def: { minion: true, taunt: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 244, id: 'fork_alt', up: true }, { uid: 245, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels 1-HP trial taunt with println so fork_alt+ is saved to crack indie 40 shell');
  ab.enemies[1].alive = false;

  // 5x. V5 Dark Mode & NG+ Auto Battle AI (`dk_slop`, zombie anti-revive `vuln`, `lunge` interrupt, `dk_highbeam`, `dk_generator`, `dk_bandage`, `ds_think`/`ds_price`/`ds_r1`, `painter` fans, `zb_*` zombies)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.flags = {}; ab.ch2 = false; ab.tabs = 0; ab.gen = false;
  ab.run = { dark: { light: 60 } };

  // 1) Always skips `dk_slop` (halts entire turn!) and 1-cost `dk_bite`
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 5, times: 2 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0; ab.energy = 2;
  ab.hand = [{ uid: 250, id: 'dk_slop' }, { uid: 251, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 34, 'always skips MadIndie dk_slop (halt trap) and 1-cost dk_bite');

  // 2) `dk_bandage` gets prioritized when `dk_bite` is in hand (purges bite + free block)
  ab.hand = [{ uid: 252, id: 'dk_bite' }, { uid: 253, id: 'dk_baidu' }, { uid: 254, id: 'dk_bandage' }];
  ab.energy = 1;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_bandage', 'plays 0-cost dk_bandage to purge dk_bite and gain block');

  // 3) Zombie anti-revive: applies `dk_torch` (`vuln`) BEFORE killing un-risen `zb_wrapper` with `dk_kr` so it NEVER revives at 50% HP!
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 24, maxHp: 60, block: 0, alive: true, rose: false, st: {}, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 255, id: 'dk_kr' }, { uid: 256, id: 'dk_torch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_torch', 'applies vuln via dk_torch BEFORE lethal dk_kr on un-risen zombie to prevent 50% revive');

  // 4) Interrupts zombie charging 26-dmg `maul` (`e.st.lunge = 14`) with `dk_brick` (14 dmg -> flinches attack + vuln 1!) instead of blocking
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 60, maxHp: 60, block: 0, alive: true, rose: false, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 257, id: 'borrowck' }, { uid: 258, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_brick', 'interrupts zombie 26-dmg maul lunge with dk_brick instead of just blocking');

  // 5) `dk_highbeam` skips with 0 vuln foes, waits for `dk_strobe` before firing, and `dk_strobe` skips when all foes already have vuln >= 2
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 259, id: 'dk_highbeam' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 35, 'skips dk_highbeam when 0 enemies have vuln');

  ab.energy = 1;
  ab.hand = [{ uid: 260, id: 'dk_highbeam' }, { uid: 261, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_strobe', 'plays dk_strobe BEFORE dk_highbeam so enemies become vulnerable');

  ab.enemies[0].st = { vuln: 3 };
  ab.energy = 1;
  ab.hand = [{ uid: 262, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 36, 'skips dk_strobe when all enemies already have vuln >= 2 to conserve battery');
  ab.enemies[0].st = {};

  // 6) `dk_generator` skips when flashlight >= 85%, plays when low (< 35%)
  ab.run.dark.light = 92;
  ab.energy = 0;
  ab.hand = [{ uid: 263, id: 'dk_generator' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 37, 'skips dk_generator when flashlight battery >= 85%');

  ab.run.dark.light = 20;
  ab.hand = [{ uid: 264, id: 'dk_generator' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_generator', 'uses dk_generator to recharge low flashlight battery');

  // 7) `dk_candle` skips at full HP; `dk_medkit` skips at full HP with 0 bites, plays at full HP when `dk_bite` is in hand
  ab.player.hp = 75; ab.player.maxHp = 75; ab.energy = 2;
  ab.hand = [{ uid: 265, id: 'dk_candle' }, { uid: 266, id: 'dk_medkit' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 38, 'skips dk_candle & dk_medkit at full HP with 0 dk_bite');

  ab.hand = [{ uid: 267, id: 'dk_medkit' }, { uid: 268, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_medkit', 'plays dk_medkit at full HP when dk_bite is clogging hand');

  // 8) DeepSeek NG+ sequencing: `ds_think` -> `ds_price` -> `ds_r1` (focus 2x) -> `ds_charge` on high-HP boss; skips `ds_price` when all cards cost 0
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 120; ab.player.maxHp = 180; ab.energy = 3;
  ab.hand = [
    { uid: 269, id: 'ds_charge' },
    { uid: 270, id: 'ds_r1' },
    { uid: 271, id: 'ds_price' },
    { uid: 272, id: 'ds_think' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_think', 'plays ds_think (+1E + draw) FIRST so drawn cards also get discounted by ds_price');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_price', 'plays ds_price SECOND to make entire hand 0-cost');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_r1', 'plays ds_r1 (focus 2x) THIRD before firing attacks');
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_charge', 'fires ds_charge attack AFTER focus is active');

  ab.energy = 0;
  ab.hand = [{ uid: 273, id: 'ds_price' }, { uid: 274, id: 'ds_punch', free: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'plays free ds_punch instead of wasting ds_price when all cards already cost 0');

  // 9) `painter` boss with fans (`-fanCount` per hit): prefers killing 10-HP `fan_torch` over chipping 150-HP `painter`
  ab.enemies[0] = { i: 0, id: 'painter', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: { boss: true } };
  ab.enemies[1] = { i: 1, id: 'fan_torch', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 4, times: 1 }, def: { minion: true, fan: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 275, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'snipes killable fan_torch minion in painter fight to strip painter fan armor & incoming dmg');
  ab.enemies[1].alive = false;

  // 10) `zb_clone` inherits Chapter 2 `clonecrab` `<6 HP` anti-split logic via `enemyKind`
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'zb_clone', hp: 20, maxHp: 48, block: 0, alive: true, rose: true, st: {}, key: 'clone', move: { dmg: 7, times: 1 }, def: { zombie: true, splits: 3 } };
  ab.energy = 1;
  ab.hand = [{ uid: 276, id: 'hand_kata' }, { uid: 277, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'zb_clone inherits clonecrab <6 HP single-hit anti-split targeting');

  // 11) V5 Deep Optimization Suite:
  // 11a) `ds_distill` waits for 2-cost `ds_charge` / `ds_slam` to enter discard FIRST so it copies 2-cost bombs instead of `ds_punch`!
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.discard = [];
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 3;
  ab.hand = [{ uid: 278, id: 'ds_distill' }, { uid: 279, id: 'ds_slam' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_slam', 'plays 2-cost ds_slam BEFORE ds_distill when discard lacks a 2-cost ds attack');

  // 11b) 0-cost draw (`dk_manual`) plays BEFORE `ds_price`, which plays BEFORE `ds_r1` so drawn cards + `ds_r1` all become 0-cost!
  ab.energy = 2;
  ab.hand = [{ uid: 280, id: 'ds_r1' }, { uid: 281, id: 'ds_price' }, { uid: 282, id: 'dk_manual' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_manual', 'plays 0-cost draw dk_manual BEFORE ds_price so newly drawn cards also become 0-cost');

  // 11c) `ds_charge` (70 dmg) does NOT overkill 10-HP 4-dmg `fan_torch` when `painter` boss is alive -> hits `painter` directly!
  ab.enemies[0] = { i: 0, id: 'painter', hp: 150, maxHp: 150, block: 0, alive: true, st: {}, key: 'brush', move: { dmg: 10, times: 1 }, def: { boss: true } };
  ab.enemies[1] = { i: 1, id: 'fan_torch', hp: 10, maxHp: 10, block: 0, alive: true, st: {}, key: 'burn', move: { dmg: 4, times: 1 }, def: { minion: true, fan: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 283, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 0, 'aims 70-dmg ds_charge at painter boss instead of overkilling 10-HP fan_torch');
  ab.enemies[1].alive = false;

  // 11d) `dk_paper` (permanent +2 craft + draw) plays BEFORE attacks; `ds_kick` doesn't strand `ds_charge` at 2E, plays FIRST at 3E!
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 284, id: 'dk_baidu' }, { uid: 285, id: 'dk_paper' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_paper', 'plays dk_paper (+2 permanent craft + draw) BEFORE attacks');

  ab.energy = 2;
  ab.hand = [{ uid: 286, id: 'ds_kick' }, { uid: 287, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_charge', 'plays 70-dmg ds_charge at 2E instead of stranding it behind 1E ds_kick');

  ab.energy = 3;
  ab.hand = [{ uid: 288, id: 'ds_kick' }, { uid: 289, id: 'ds_charge' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_kick', 'plays 1E ds_kick (vuln) FIRST at 3E so 2E ds_charge hits for 1.5x');

  // 11e) `dk_frisk` & `ds_upper` let another attack soften target into kill range to snag free heal / +1E refund!
  ab.player.hp = 40; ab.player.maxHp = 75;
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 14, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 290, id: 'dk_frisk' }, { uid: 291, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'softens 14-HP enemy with dk_baidu FIRST so dk_frisk gets killing blow & +6 heal');

  ab.enemies[0].hp = 50;
  ab.energy = 2;
  ab.hand = [{ uid: 292, id: 'ds_upper' }, { uid: 293, id: 'ds_punch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'softens 50-HP enemy with ds_punch FIRST so ds_upper gets killing blow & +1E refund');

  // 11f) Flashlight conservation: skips `dk_strobe` with 0 follow-up attacks, and fires `dk_highbeam` first when `dk_strobe` would starve its light!
  ab.run.dark = { light: 5 };
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 40, maxHp: 50, block: 0, alive: true, rose: true, st: { vuln: 2 }, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.enemies[1] = { i: 1, id: 'zb_wrapper', hp: 40, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'call', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 294, id: 'dk_strobe' }, { uid: 295, id: 'dk_highbeam' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_highbeam', 'does not wait for dk_strobe when light=5 would starve dk_highbeam (needs 4)');

  ab.enemies[1].alive = false;
  ab.enemies[0].st = {};
  ab.run.dark.light = 50;
  ab.energy = 0;
  ab.hand = [{ uid: 296, id: 'dk_strobe' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 39, 'skips dk_strobe when 0 attacks/draws are playable (saves 5 flashlight battery)');

  // 11g) `dk_reboot` skips spending last 1E when deck has 0 free cards; multi-wave evacuation does NOT mistake Wave 1 clear for `killsAll`!
  ab.draw_ = [{ uid: 297, id: 'dk_baidu' }]; ab.discard = [];
  ab.energy = 1;
  ab.hand = [{ uid: 298, id: 'dk_reboot' }, { uid: 299, id: 'dk_bite' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 40, 'skips 1-cost dk_reboot at 1E when deck has no 0-cost cards to play afterward');

  ab.waves = [['zb_cite', 'zb_deadlock']];
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 8, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.player.hp = 2; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 300, id: 'asm' }, { uid: 301, id: 'leakmem' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 41, 'does not treat Wave 1 clear as killsAll in multi-wave evacuation (blocks suicidal unsafe/leakmem play)');
  ab.waves = [];

  // 12) V5 Deep Enemy Mechanics Suite:
  ab.turn++;
  // 12a) Multi-card zombie `lunge` interrupt: commits 2x `dk_baidu` (7+7=14 >= lunge 14) instead of weak `dk_water` (6 block)!
  ab.run.dark = { light: 60 };
  ab.player.hp = 50; ab.player.maxHp = 75; ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 50, maxHp: 60, block: 0, alive: true, rose: true, st: { lunge: 14 }, key: 'maul', move: { dmg: 26, times: 1, maul: true }, def: { zombie: true } };
  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 302, id: 'dk_water' }, { uid: 303, id: 'dk_baidu' }, { uid: 304, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'commits multi-card dk_baidu combo to break zombie lunge=14 instead of blocking 6 of 26');

  // When hand CANNOT break `lunge: 15` (only 1 `dk_baidu` 7 dmg), blocks with `dk_water` instead of futile poke!
  ab.enemies[0].st = { lunge: 15 };
  ab.energy = 2;
  ab.hand = [{ uid: 305, id: 'dk_water' }, { uid: 306, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'blocks with dk_water when hand cannot reach zombie lunge=15 threshold');

  // `dk_smack` (5 + vuln) + `dk_baidu` (10) = 15 >= lunge 14 -> plays `dk_smack` FIRST to enable 1.5x lunge break!
  ab.enemies[0].st = { lunge: 14 };
  ab.energy = 2;
  ab.hand = [{ uid: 307, id: 'dk_water' }, { uid: 308, id: 'dk_smack' }, { uid: 309, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'starts with dk_smack (vuln) to break lunge=14 with dk_baidu follow-up');

  // 12b) Non-lethal `dk_smack` plays BEFORE `dk_crowbar` (despite +380 strip bonus!) against un-risen `zb_wrapper` so it does NOT revive!
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 10, maxHp: 50, block: 0, alive: true, rose: false, st: { shell: 2 }, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 310, id: 'dk_crowbar' }, { uid: 311, id: 'dk_smack' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'plays non-lethal dk_smack BEFORE dk_crowbar on un-risen zb_wrapper so vuln blocks 50% revive');

  // 12c) Zombie full-block anti-`dk_bite`: blocks 6-dmg zombie with `dk_water` (0 unblocked dmg -> 0 `dk_bite`!) over `dk_baidu`
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.energy = 1; ab.player.block = 0;
  ab.hand = [{ uid: 312, id: 'dk_baidu' }, { uid: 313, id: 'dk_water' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'full-blocks 6-dmg zombie attack to prevent dk_bite junk pollution');

  // 12d) `madindie` + `dk_reboot`: skips `dk_reboot` when hand only holds `dk_reboot` + 2 `dk_slop` so `temp` `dk_slop` auto-exhausts!
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 210, maxHp: 210, block: 0, alive: true, st: {}, key: 'rant', move: { dmg: 5, times: 2 }, def: {} };
  ab.draw_ = [{ uid: 314, id: 'dk_bandage' }];
  ab.energy = 2;
  ab.hand = [{ uid: 315, id: 'dk_reboot' }, { uid: 316, id: 'dk_slop' }, { uid: 317, id: 'dk_slop' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 42, 'skips dk_reboot on slop-only hand so temp dk_slop auto-exhausts instead of polluting discard');

  // 12e) `painter` fight: prefers killing `fan_sign` casting `cover` (+6 block) over non-covering 0-threat `fan_sign`
  ab.enemies[0] = { i: 0, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: { minion: true, fan: true } };
  ab.enemies[1] = { i: 1, id: 'fan_sign', hp: 12, maxHp: 12, block: 0, alive: true, st: {}, key: 'cover', move: { block: 0 }, def: { minion: true, fan: true } };
  ab.energy = 1;
  ab.hand = [{ uid: 318, id: 'dk_brick' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'prioritizes killing fan_sign casting cover (+6 block to painter)');
  ab.enemies[1].alive = false;

  // 13) Exact strip vs crackShell, wear conservation on lethal/block, NG+ chip-block aggression, and overdraw guard:
  ab.turn++;
  // 13a) `dk_crowbar` strips ONLY `block` (NOT `shell`!): against `zb_wrapper` with 14 shell + 18 HP, `dk_smack` plays FIRST at 3E!
  ab.run.dark = { light: 60 };
  ab.enemies[0] = { i: 0, id: 'zb_wrapper', hp: 18, maxHp: 50, block: 0, alive: true, rose: false, st: { shell: 14 }, key: 'call', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 319, id: 'dk_crowbar' }, { uid: 320, id: 'dk_smack' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_smack', 'dk_crowbar does not strip shell -> plays dk_smack first at 3E instead of false lethal/shell-strip');

  // 13b) Wear attack protection: permanent `dk_baidu` finishes 6-HP enemy instead of breaking `dk_kr` (wear: 1)!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 6, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 8, times: 1 }, def: { zombie: true } };
  ab.energy = 2;
  ab.hand = [{ uid: 321, id: 'dk_kr', wear: 1 }, { uid: 322, id: 'dk_baidu' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_baidu', 'finishes 6-HP enemy with permanent dk_baidu instead of breaking last-use dk_kr');

  // 13c) Wear block protection: permanent `dk_water` (6 block) blocks 6-dmg zombie instead of breaking `dk_tape` (wear: 1) / `dk_extinguisher`!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 50, maxHp: 50, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { dmg: 6, times: 1 }, def: { zombie: true } };
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 323, id: 'dk_tape', wear: 1 }, { uid: 324, id: 'dk_extinguisher' }, { uid: 325, id: 'dk_water' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_water', 'blocks 6-dmg zombie with permanent dk_water instead of burning wear on dk_tape/dk_extinguisher');

  // 13c2) `dk_crowbar` (2E, 20 dmg, wear: 3, strips block):
  //   - Swings cleanly at healthy enemies at 2E (even on `wear: 1`!) instead of letting a lone 1-cost card strand 1 energy!
  //   - Strips moderate 6..9 enemy block BEFORE follow-up attacks slam into the shield!
  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 60, maxHp: 60, block: 0, alive: true, rose: true, st: {}, key: 'hero', move: { block: 0 }, def: { zombie: true } };
  ab.player.block = 0; ab.energy = 2;
  ab.hand = [{ uid: 3251, id: 'dk_crowbar', wear: 1 }, { uid: 3252, id: 'dk_baidu', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_crowbar', 'plays 2-cost dk_crowbar (20 dmg) on 2E vs healthy 60-HP enemy even at wear:1 instead of stranding 1E with dk_baidu+');

  ab.enemies[0] = { i: 0, id: 'zb_gradient', hp: 60, maxHp: 60, block: 8, alive: true, rose: true, st: {}, key: 'hero', move: { block: 0 }, def: { zombie: true } };
  ab.energy = 3;
  ab.hand = [{ uid: 3253, id: 'dk_crowbar', wear: 3 }, { uid: 3254, id: 'dk_baidu', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'dk_crowbar', 'plays dk_crowbar FIRST to strip 8 enemy block before dk_baidu+ hits bare HP');

  // 13c3) `inj_system` works on non-`agent` enemies too; `d_catch` blocks 12-dmg hits; `canAffordBefore` prevents delaying `fork_army`/`t_slam` when last energy can't afford both!
  ab.run.dark = null;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 3255, id: 'inj_system' }, { uid: 3256, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'inj_system', 'plays inj_system against non-agent attacking enemy to reflect its attacks for 2 turns');

  ab.player.block = 0; ab.player.st = {}; ab.energy = 1;
  ab.hand = [{ uid: 3257, id: 'd_catch' }, { uid: 3258, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'plays d_catch to swallow a 12-dmg incoming hit instead of skipping below 15 dmg');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'idle', move: { block: 0 }, def: {} };
  ab.playedThisTurn = 3; ab.energy = 1;
  ab.hand = [{ uid: 3259, id: 'fork_army' }, { uid: 3260, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fork_army', 'fires fork_army (4x3=12 dmg) on last 1E instead of delaying behind unaffordable println');

  ab.playedThisTurn = 0; ab.energy = 2;
  ab.hand = [{ uid: 3261, id: 'mut_borrow' }, { uid: 3262, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'mut_borrow', 'plays 2E mut_borrow (15 dmg) on 2E instead of stranding 1E with lone 10-dmg println');

  // 13d) NG+ Slay Mode (`isDarkSlay`): attacks with `ds_punch` (26 dmg) instead of wasting 1E on `ds_busy` (24 block) for 2 chip dmg at 140/150 HP!
  ab.run.dark = { ng: true, slay: true, light: 100 };
  ab.player.hp = 140; ab.player.maxHp = 150; ab.player.block = 10; ab.energy = 1;
  ab.enemies[0] = { i: 0, id: 'madindie', hp: 180, maxHp: 210, block: 0, alive: true, st: {}, key: 'course', move: { dmg: 12, times: 1 }, def: {} };
  ab.hand = [{ uid: 326, id: 'ds_busy' }, { uid: 327, id: 'ds_punch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'in NG+ slay mode, attacks with ds_punch instead of wasting 1E blocking 2 chip dmg at 140 HP');

  // 13e) `ds_think` overdraw guard: at 9 cards (`freeHandSlots === 1`) and 2E with no `ds_price`, plays `ds_punch` first to free hand space!
  ab.energy = 2; ab.player.block = 20;
  ab.hand = [
    { uid: 328, id: 'ds_think' }, { uid: 329, id: 'ds_punch' },
    { uid: 330, id: 'nullptr' }, { uid: 331, id: 'nullptr' }, { uid: 332, id: 'nullptr' },
    { uid: 333, id: 'nullptr' }, { uid: 334, id: 'nullptr' }, { uid: 335, id: 'nullptr' },
    { uid: 336, id: 'nullptr' }, { uid: 337, id: 'nullptr' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'ds_punch', 'plays ds_punch first at 10-card hand to free space before drawing 3 with ds_think');

  // 13f) Active `forget` (上下文遗忘) shield protection:
  //      1) With `st.forget = 1`, 5 cards in hand, 0E, and 15 block, refuses to play 0-cost `zero_cost` (would draw to 6 cards & wipe 15 block to 0!).
  //      2) With `st.forget = 1`, 6 cards in hand, 1E, and 15 block vs 14 incoming dmg, sheds a card to drop hand <= 5 (`SAVE BLOCK`) instead of drawing!
  ab.run = { dark: null };
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 14, times: 1 }, def: {} };
  ab.player.hp = 40; ab.player.block = 15; ab.player.st = { forget: 1 }; ab.energy = 0;
  ab.hand = [
    { uid: 340, id: 'zero_cost' },
    { uid: 341, id: 'println' }, { uid: 342, id: 'println' }, { uid: 343, id: 'println' }, { uid: 344, id: 'println' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 43, 'refuses to draw past 5 cards with 0-cost zero_cost when forget would wipe 15 block');

  ab.energy = 1;
  ab.hand = [
    { uid: 345, id: 'zero_cost' },
    { uid: 346, id: 'println' },
    { uid: 347, id: 'nullptr' }, { uid: 348, id: 'nullptr' }, { uid: 349, id: 'nullptr' }, { uid: 350, id: 'nullptr' },
  ];
  const fHint = autoApi.getBattleHint();
  assert.equal(fHint.cardId, 'println', 'plays println instead of zero_cost draw to drop hand from 6 -> 5 and save 15 block under forget');
  assert.equal(fHint.reason, 'SAVE BLOCK', 'labels forget hand-thinning play as SAVE BLOCK');
  ab.player.st = {};

  // 5y. Ends turn cleanly when out of energy
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 0;
  ab.player.hp = 40;
  ab.hand = [{ uid: 249, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 44, 'ends turn when no playable cards remain');


  console.log('  [PASS] all 103 Ch2 & Dark Mode Auto Battle AI assertions passed!');
}
