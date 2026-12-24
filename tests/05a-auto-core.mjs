import assert from 'node:assert/strict';

import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5a. Smart Auto Battle AI (Core / Hard / Omega / Bugs / Transmute) ===');
  const { autoCards, ab, abv, autoH, autoApi } = createAutoBattleHarness();

  // 5a. Auto-closes popups first
  ab.popupCount = 2;
  assert.equal(autoApi.stepAutoBattle(), true);
  assert.equal(ab.popupCount, 1, 'auto closes popup before playing cards');
  ab.popupCount = 0;

  // 5b. C++ Inspector stuffs nullptr into null slot immediately
  ab.inspector = { locked: false, buf: [] };
  ab.hand = [{ uid: 1, id: 'println' }, { uid: 2, id: 'nullptr' }];
  assert.equal(autoApi.stepAutoBattle(), true);
  assert.deepEqual(abv.stuffed[0], { uid: 2, slot: 'null' }, 'stuffs nullptr into null slot for instant BSOD');
  ab.inspector = null;

  // 5c. Omega d_todo / d_catch priority
  ab.enemies[0].key = 'free';
  ab.hand = [{ uid: 10, id: 'println' }, { uid: 11, id: 'd_catch' }];
  ab.energy = 2;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'prioritizes d_catch against Omega free()');
  ab.enemies[0].key = 'atk';
  ab.hand = [{ uid: 12, id: 'println' }, { uid: 13, id: 'd_todo' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_todo', 'prioritizes d_todo finisher');

  // 5d. Lethal targeting picks killable high-threat enemy (e1, hp=8, dmg=20) & skips neg/node_modules
  ab.energy = 2;
  ab.hand = [
    { uid: 20, id: 'node_modules' },
    { uid: 21, id: 'println', neg: true },
    { uid: 22, id: 'println' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 22, 'skips node_modules & negated card, plays real println');
  assert.equal(ab.played.at(-1).target, 1, 'targets killable high-threat enemy e1');

  // 5e. Clone picks best non-clone card directly without hanging on modal
  ab.energy = 1;
  ab.hand = [{ uid: 30, id: 'clone' }, { uid: 31, id: 'clone' }, { uid: 32, id: 'asm' }];
  ab.player.hp = 40;
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'clone', 'plays 0-cost clone');
  assert.equal(ab.played.at(-1).pick, 32, 'clone picks asm and never clones another clone');

  // 5f. Never suicides via unsafe self-damage when HP is critically low & God Mode is off
  ab.energy = 1;
  ab.player.hp = 8;
  ab.hand = [{ uid: 40, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 1, 'refuses suicidal unsafe card and ends turn instead');

  // 5g. GC skips when 0 junk across all piles, and plays when junk exists in draw/discard/hand
  ab.energy = 1;
  ab.player.hp = 40;
  ab.draw_ = [];
  ab.discard = [];
  ab.hand = [{ uid: 45, id: 'gc' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 2, 'skips gc when 0 junk exists across hand/draw/discard');

  ab.energy = 1;
  ab.discard = [{ uid: 46, id: 'leakmem' }, { uid: 47, id: 'leakmem' }];
  ab.hand = [{ uid: 48, id: 'gc' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'gc', 'plays gc when junk exists in discard pile');
  ab.discard = [];

  // 5h. Bench preserves RIIR stacks on healthy enemies, plays RIIR cards first, and fires on lethal / end-of-turn finish / big stacks
  ab.energy = 1;
  ab.enemies[0].hp = 120; ab.enemies[0].block = 0; ab.enemies[0].st = {};
  ab.enemies[1].st = {};
  ab.hand = [{ uid: 49, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 3, 'skips bench when no enemy has riir stacks');

  // Healthy enemy (120 HP) with only 8 RIIR: holds bench instead of halving stacks to 4!
  ab.energy = 1;
  ab.enemies[0].st = { riir: 8 };
  ab.hand = [{ uid: 51, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 4, 'holds bench on healthy enemy with low/medium RIIR (8) so stacks keep ticking');

  // Even with high RIIR (20), plays playable RIIR-stacking flyer FIRST before detonating bench!
  ab.energy = 2;
  ab.enemies[0].st = { riir: 20 };
  ab.hand = [{ uid: 510, id: 'bench' }, { uid: 511, id: 'flyer' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'flyer', 'stacks flyer BEFORE detonating bench even at high RIIR (20)');

  // Fires bench when dmg + end-of-turn halved RIIR tick finishes enemy (24 HP <= 10*2 + 5)
  ab.energy = 1;
  ab.enemies[0].hp = 24;
  ab.enemies[0].st = { riir: 10 };
  ab.hand = [{ uid: 512, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'bench', 'fires bench as finisher when bench dmg + remaining RIIR tick kills target');
  assert.equal(ab.played.at(-1).target, 0, 'bench targets enemy with riir');

  // Fires bench+ with vuln (1.5x) exact lethal: 10 * 3 * 1.5 = 45 >= 45
  ab.energy = 1;
  ab.enemies[0].hp = 45;
  ab.enemies[0].st = { riir: 10, vuln: 2 };
  ab.hand = [{ uid: 513, id: 'bench', up: true }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'bench', 'accounts for vuln 1.5x on bench+ lethal');
  ab.enemies[0].hp = 50;
  ab.enemies[0].st = {};

  // 5i. d_quit skips when no enemy is attacking; d_btw plays before attacks
  ab.energy = 2;
  ab.enemies.forEach(e => { e.move = { block: 5 }; });
  ab.hand = [{ uid: 52, id: 'd_quit' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 5, 'skips d_quit when no enemy intends to attack');

  ab.energy = 2;
  ab.enemies[0].move = { dmg: 10, times: 1 };
  ab.enemies[1].hp = 50;
  ab.hand = [{ uid: 53, id: 'println' }, { uid: 54, id: 'd_btw' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_btw', 'plays d_btw (+pride) before attacks');

  // 5j. fearless (cost 'X'): skips when free (top-left 0 -> x=0), clone never clones fearless, plays when real X & energy > 0
  ab.energy = 3;
  ab.hand = [{ uid: 55, id: 'fearless', free: true }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 6, 'skips 0-cost/free fearless because x=0 deals 0 damage');

  ab.energy = 2;
  ab.hand = [{ uid: 56, id: 'clone' }, { uid: 57, id: 'fearless' }, { uid: 58, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'clone', 'plays clone');
  assert.equal(ab.played.at(-1).pick, 58, 'clone skips fearless and picks println instead');

  ab.energy = 3;
  ab.hand = [{ uid: 59, id: 'fearless' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'fearless', 'plays real X-cost fearless when energy > 0');

  // 5k. Anti-suicide buff & conflict protection
  ab.energy = 3;
  ab.player.hp = 50;
  ab.hand = [{ uid: 61, id: 'leak' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 7, 'skips self-damaging leak when extra energy is not needed');

  autoH.cfg.infEnergy = true;
  ab.energy = 3;
  ab.player.hp = 60;
  ab.hand = [{ uid: 62, id: 'leak' }, { uid: 63, id: 'nightly' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 8, 'skips leak & nightly when infEnergy is on and godMode is off');
  autoH.cfg.infEnergy = false;

  ab.energy = 2;
  ab.player.hp = 20;
  ab.hand = [{ uid: 64, id: 'nightly' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 9, 'skips nightly bleed buff when HP is low');

  ab.energy = 0;
  ab.player.hp = 2;
  ab.hand = [{ uid: 65, id: 'conflict' }, { uid: 66, id: 'conflict' }, { uid: 67, id: 'macro' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 10, 'skips 0-cost card when conflict recoil would kill player');

  ab.energy = 2;
  ab.player.hp = 6;
  ab.enemies[0].hp = 10;
  ab.enemies[1].alive = false;
  ab.hand = [{ uid: 68, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 11, 'blocks unsafe card when hp <= unsafe hp cost even if attack would kill enemy');
  ab.enemies[1].alive = true;

  // 5l. Hard Mode new cards & AI bugs (`x_ship`, `x_short`, `x_idle`, `x_paste`, `blood`, `halt`, `ai_sorry`)
  ab.energy = 2;
  ab.player.hp = 40;
  ab.enemies[0].hp = 50; ab.enemies[0].move = { dmg: 10, times: 1 };
  ab.enemies[1].hp = 50; ab.enemies[1].alive = true; ab.enemies[1].move = { block: 8 };
  ab.hand = [{ uid: 70, id: 'x_ship' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 12, 'skips x_ship when 0 junk cards in hand');
  ab.hand = [{ uid: 71, id: 'x_ship' }, { uid: 72, id: 'ai_sorry' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_ship', 'plays x_ship when ai_sorry junk is in hand (does not waste ai_sorry first)');

  ab.energy = 2;
  ab.hand = [
    { uid: 73, id: 'x_short' },
    { uid: 74, id: 'ai_sorry' },
    { uid: 75, id: 'ai_sorry' },
    { uid: 76, id: 'ai_sorry' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 13, 'skips x_short when hand has > 3 cards (would do nothing)');
  ab.hand = [{ uid: 77, id: 'x_short' }, { uid: 78, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_short', 'plays x_short before attack when hand.length <= 3');

  ab.energy = 2;
  ab.hand = [{ uid: 79, id: 'x_idle' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'x_idle targets non-attacking enemy for 3x damage');

  ab.energy = 2;
  ab.hand = [{ uid: 80, id: 'x_paste' }, { uid: 81, id: 'borrowck' }, { uid: 82, id: 'mut_borrow' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_paste', 'plays x_paste setup card');
  assert.equal(ab.played.at(-1).pick, 82, 'x_paste pickOf selects 2-cost attack mut_borrow, not skill borrowck');

  ab.energy = 2;
  ab.player.hp = 40;
  ab.hand = [{ uid: 83, id: 'x_hit', bugs: ['halt'] }, { uid: 84, id: 'x_hit' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 84, 'plays non-halt card before halt-bugged card');

  ab.energy = 2;
  ab.player.hp = 4;
  ab.hand = [{ uid: 85, id: 'x_hit', bugs: ['blood'] }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 14, 'blocks blood-bugged card when HP would drop to 0');

  // 5m. e404 (找不到蟹 / dodge), svelte (slim), and corro (thorns) adaptation
  ab.energy = 2;
  ab.player.hp = 40;
  ab.player.block = 0;
  ab.enemies[0] = { i: 0, id: 'e404', hp: 50, maxHp: 70, block: 0, alive: true, st: { dodge: 1 }, key: 'none', move: { dmg: 14, times: 1 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'git', hp: 40, maxHp: 40, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} };
  ab.hand = [{ uid: 86, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'normal attack targets non-dodge enemy over e404');

  ab.enemies[1].alive = false;
  ab.energy = 2;
  ab.hand = [{ uid: 87, id: 'move_heavy' }, { uid: 88, id: 'turbofish' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'turbofish', 'prefers sure/AoE turbofish over missable move_heavy vs e404');

  ab.energy = 2;
  ab.hand = [{ uid: 89, id: 'println' }, { uid: 90, id: 'riir' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'riir', 'prefers guaranteed RIIR over missable println vs e404');

  ab.energy = 1;
  ab.hand = [{ uid: 91, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'still plays normal attack vs e404 when no sure/AoE/RIIR in hand');

  ab.enemies[0] = { i: 0, id: 'svelte', hp: 35, maxHp: 35, block: 0, alive: true, slim: true, st: {}, key: 'atk', move: { dmg: 9, times: 1 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 92, id: 'move_heavy' }, { uid: 93, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'peels svelte slim shield with cheap println before nuke');

  ab.enemies[0] = { i: 0, id: 'corro', hp: 80, maxHp: 105, block: 0, alive: true, st: { thorns: 5 }, key: 'poke', move: { dmg: 13, times: 1 }, def: {} };
  ab.player.hp = 5;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 94, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 15, 'refuses to suicide into corro thorns recoil when HP <= thorns');

  ab.enemies[0] = { i: 0, id: 'javascript', hp: 44, maxHp: 44, block: 0, alive: true, st: {}, key: 'plus', move: { dmg: 15, times: 1 }, def: { hidden: true } };
  ab.player.hp = 30;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 95, id: 'println' }, { uid: 96, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'sees through javascript hidden intent and blocks incoming 15 dmg');

  ab.enemies[0] = { i: 0, id: 'c', hp: 6, maxHp: 64, block: 0, alive: true, st: {}, key: 'cpy', move: { block: 5 }, def: {} };
  ab.player.hp = 8;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 97, id: 'println' }, { uid: 98, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'blocks before killing C so core-dumped 10 dmg does not kill player');

  ab.enemies[0] = { i: 0, id: 'redis', hp: 46, maxHp: 46, block: 8, hole: false, alive: true, st: { keep: 1 }, key: 'set', move: { block: 5 }, def: {} };
  ab.player.hp = 6;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 99, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 16, 'refuses to break redis shield when cache-break 8 dmg would kill player');

  ab.enemies[0] = { i: 0, id: 'php', hp: 20, maxHp: 60, block: 0, alive: true, revived: false, st: {}, key: 'query', move: { dmg: 10, times: 1 }, def: { revive: () => 20 } };
  ab.player.hp = 10;
  ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 100, id: 'asm' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 17, 'does not treat unrevived PHP as killsAll for risky unsafe self-damage');

  ab.enemies[0] = { i: 0, id: 'vuejs', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'comp', move: { block: 5 }, def: {} };
  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 101, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 18, 'skips pure block card vs non-attacking vuejs to avoid feeding it free block');

  // 5n. Card synergy & anti-waste checks
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.player.hp = 75;
  ab.player.maxHp = 75;
  ab.player.block = 0;
  ab.player.st = {};
  ab.energy = 1;
  ab.hand = [{ uid: 103, id: 'x_heal' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 19, 'skips exhaustable x_heal at full HP even at 0 cost');

  ab.player.hp = 50;
  ab.energy = 3;
  ab.hand = [{ uid: 104, id: 'macro' }, { uid: 105, id: 'deprecated' }, { uid: 106, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'deprecated', 'plays deprecated (vuln) BEFORE macro so deprecated does not steal macro 2x');
  ab.player.st = { macro: 1 };
  ab.hand = [{ uid: 107, id: 'deprecated' }, { uid: 108, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'when macro is active, fires heavy attack instead of letting deprecated steal 2x');
  ab.player.st = {};

  ab.energy = 2;
  ab.hand = [{ uid: 109, id: 'flyer' }, { uid: 110, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'martyr', 'plays martyr power BEFORE flyer so flyer gains bonus RIIR');

  ab.energy = 0;
  ab.hand = [
    { uid: 111, id: 'zero_cost' },
    { uid: 112, id: 'nullptr' }, { uid: 113, id: 'nullptr' }, { uid: 114, id: 'nullptr' },
    { uid: 115, id: 'nullptr' }, { uid: 116, id: 'nullptr' }, { uid: 117, id: 'nullptr' },
    { uid: 118, id: 'nullptr' }, { uid: 119, id: 'nullptr' }, { uid: 120, id: 'nullptr' },
  ];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 20, 'skips pure draw card when hand is already full (10 cards)');

  ab.enemies[0].move = { dmg: 36, times: 1 };
  ab.energy = 1;
  ab.hand = [{ uid: 121, id: 'd_catch' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'd_catch', 'uses d_catch to nullify massive 36-dmg incoming hit');

  // 5o. Relic & Hard Mode bug ordering
  ab.turn++;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 5, times: 1 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.player.st = {};
  ab.relics = new Set(['firewall']);
  ab.energy = 1;
  ab.hand = [{ uid: 123, id: 'borrowck' }, { uid: 124, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'println', 'attacks instead of blocking <=6 dmg already covered by firewall relic');

  ab.relics = new Set(['keyboard']);
  ab.flags = {};
  ab.energy = 2;
  ab.hand = [{ uid: 125, id: 'deprecated' }, { uid: 126, id: 'x_loop' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_loop', 'uses 4-hit x_loop to maximize keyboard +8/hit before deprecated');

  ab.relics = new Set(['usb']);
  ab.flags = {};
  ab.energy = 1;
  ab.hand = [{ uid: 127, id: 'mut_borrow' }, { uid: 128, id: 'x_rewrite' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_rewrite', 'uses usb free-cast on 3-cost x_rewrite over 2-cost mut_borrow');
  ab.relics = new Set();

  ab.energy = 2;
  ab.hand = [{ uid: 129, id: 'x_hit' }, { uid: 130, id: 'x_hit', bugs: ['n2'] }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).uid, 130, 'plays n2-bugged card early before its cost escalates');

  // 5p. Thorns survival (`corro` / `lint`)
  ab.turn++;
  ab.relics = new Set();
  ab.flags = {};
  ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'corro', hp: 80, maxHp: 105, block: 0, alive: true, st: { thorns: 2 }, key: 'poke', move: { dmg: 16, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 18;
  ab.player.block = 2;
  ab.energy = 1;
  ab.hand = [{ uid: 131, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 21, 'refuses to attack corro when thorns eating block would leave player dying to enemy attack');

  ab.enemies[0] = { i: 0, id: 'corro', hp: 90, maxHp: 105, block: 0, alive: true, st: { thorns: 4 }, key: 'ball', move: { block: 16 }, def: {} };
  ab.player.hp = 10;
  ab.player.block = 0;
  ab.energy = 3;
  ab.hand = [{ uid: 132, id: 'fearless' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 22, 'counts 3x fearless hitAll thorns (12 dmg) and blocks suicide');

  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 133, id: 'println' }, { uid: 134, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'puts up block BEFORE attacking thorns enemy so block absorbs thorns');

  ab.player.hp = 40;
  ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 135, id: 'println' }, { uid: 136, id: 'riir' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'riir', 'prefers thorn-free RIIR skill over eating thorns with println');

  // 5q. Martyr (殉道者光环)
  ab.turn++;
  ab.draw_ = []; ab.discard = [];
  ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'e404', hp: 20, maxHp: 70, block: 0, alive: true, st: { dodge: 1 }, key: 'none', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 137, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 23, 'skips martyr when deck has zero RIIR cards and no consensus');

  ab.energy = 1;
  ab.hand = [{ uid: 138, id: 'online' }, { uid: 139, id: 'martyr' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'martyr', 'plays martyr strictly BEFORE 0-cost online even vs e404');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { block: 5 }, def: {} };
  ab.player.st = { martyr: 3 };
  ab.energy = 1;
  ab.hand = [{ uid: 140, id: 'println' }, { uid: 141, id: 'issues' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'issues', 'counts active st.martyr bonus on multi-hit issues over println');
  ab.player.st = {};

  // 5r. Dead-power skipping, `x_same` before breaking shield, `rfc` multi-hit target, life-saving block
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {};
  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.enemies[1] = { i: 1, id: 'e1', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'multi', move: { dmg: 4, times: 4 }, def: {} };
  ab.energy = 2;
  ab.hand = [{ uid: 142, id: 'own_system' }, { uid: 143, id: 'arcmutex' }, { uid: 144, id: 'pain' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 24, 'skips own_system, arcmutex, and pain when deck has zero matching trigger cards');

  ab.energy = 1;
  ab.hand = [{ uid: 145, id: 'rfc' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).target, 1, 'rfc targets multi-hit attacker to maximize pride-reduction value');

  ab.enemies[1].alive = false;
  ab.enemies[0] = { i: 0, id: 'redis', hp: 50, maxHp: 50, block: 20, hole: false, alive: true, st: { keep: 1 }, key: 'set', move: { dmg: 18, times: 1 }, def: {} };
  ab.player.hp = 40; ab.player.block = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 146, id: 'move_heavy' }, { uid: 147, id: 'x_same' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'x_same', 'plays x_same to copy big enemy block BEFORE attack breaks it');

  ab.enemies[0] = { i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} };
  ab.energy = 1;
  ab.hand = [{ uid: 148, id: 'zero_cost' }, { uid: 149, id: 'own_system' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'own_system', 'plays own_system BEFORE 0-cost move draw card zero_cost');

  ab.enemies[0] = { i: 0, id: 'react', hp: 80, maxHp: 124, block: 0, alive: true, count: 1, st: {}, key: 'strict', move: { dmg: 22, times: 1 }, def: {} };
  ab.player.hp = 14; ab.player.block = 0;
  ab.energy = 1;
  ab.hand = [{ uid: 150, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'still plays life-saving block against react useEffect when it strictly improves survival');

  // 5s. Transmute optimization (protects rare/nullptr, washes C++ neg & junk early, converts unplayable uncommon at 0E, respects urgent block)
  ab.turn++;
  ab.draw_ = []; ab.discard = []; ab.player.st = {}; ab.inspector = null;
  ab.enemies[0] = { i: 0, id: 'e0', hp: 100, maxHp: 100, block: 0, alive: true, st: { riir: 8 }, key: 'atk', move: { dmg: 12, times: 1 }, def: {} };
  ab.enemies[1].alive = false;
  ab.player.hp = 50; ab.player.block = 0;

  // Protects held rare `bench` from being overwritten by transmute
  ab.energy = 1;
  ab.hand = [{ uid: 151, id: 'transmute' }, { uid: 152, id: 'bench' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 25, 'transmute skips rather than overwriting held rare card bench');

  // Protects `nullptr` when C++ Boss Inspector is present (even if locked)
  ab.inspector = { locked: true, buf: [] };
  ab.energy = 1;
  ab.hand = [{ uid: 153, id: 'transmute' }, { uid: 154, id: 'nullptr' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 26, 'transmute protects nullptr during C++ boss fight');
  ab.inspector = null;

  // Washes C++ negated legendary (`asm`, neg: true) into a fresh 0-cost epic/legendary BEFORE ordinary attacks!
  ab.energy = 1;
  ab.hand = [{ uid: 155, id: 'transmute' }, { uid: 156, id: 'asm', neg: true }, { uid: 157, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'plays transmute early when washing a negated card');
  assert.equal(ab.played.at(-1).pick, 156, 'transmute washes C++ negated legendary asm instead of println');

  // Turns bricked 0-cost `fearless` (`free: true`) into a fresh 0-cost epic/legendary!
  ab.energy = 1;
  ab.hand = [{ uid: 158, id: 'transmute' }, { uid: 159, id: 'fearless', free: true }, { uid: 160, id: 'println' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'plays transmute early on bricked 0-cost fearless');
  assert.equal(ab.played.at(-1).pick, 159, 'transmute picks bricked 0-cost fearless over println');

  // Urgent block (`borrowck`) plays BEFORE transmuting `borrowck` when enemy attacks!
  ab.energy = 1;
  ab.hand = [{ uid: 161, id: 'transmute' }, { uid: 162, id: 'borrowck' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'borrowck', 'plays needed borrowck block BEFORE transmuting it');

  // Unplayable uncommon (`move_heavy`, 1E) IS transmuted when out of energy (0E -> free epic/legendary), but NOT destroyed when playable!
  ab.energy = 1;
  ab.hand = [{ uid: 163, id: 'transmute' }, { uid: 164, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'move_heavy', 'plays playable uncommon move_heavy instead of transmuting it');
  ab.energy = 0;
  ab.hand = [{ uid: 165, id: 'transmute' }, { uid: 166, id: 'move_heavy' }];
  autoApi.stepAutoBattle();
  assert.equal(ab.played.at(-1).id, 'transmute', 'transmutes unplayable uncommon move_heavy when at 0 energy');
  assert.equal(ab.played.at(-1).pick, 166, 'picks unplayable uncommon move_heavy at 0 energy');

  // Skips transmute when BSOD is at >=96% progress and unblocked (< 36 block)
  ab.enemies[0] = { i: 0, id: 'bsod', hp: 80, maxHp: 80, block: 0, alive: true, st: { progress: 98 }, key: 'upd', move: { block: 5 }, def: {} };
  ab.player.hp = 50; ab.player.block = 0; ab.energy = 1;
  ab.hand = [{ uid: 167, id: 'transmute' }, { uid: 168, id: 'leakmem' }];
  autoApi.stepAutoBattle();
  assert.equal(abv.ended, 27, 'skips transmute when BSOD progress >= 96% and unblocked');


  console.log('  [PASS] all 83 core Auto Battle AI assertions passed!');
}
