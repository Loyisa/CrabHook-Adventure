import assert from 'node:assert/strict';

import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5f. Auto Battle V16 Chapter 4 ("Handheld Future") Verification ===');
  const { autoCards, ab, abv, autoApi } = createAutoBattleHarness();

  // Register Chapter 4 cards in test harness
  Object.assign(autoCards, {
    ad_shell: { id: 'ad_shell', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'adb', kw: [], n: { dmg: 7, draw: 1 } },
    ad_logcat: { id: 'ad_logcat', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'adb', kw: [], n: { draw: 3 } },
    ad_uninstall: { id: 'ad_uninstall', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'adb', kw: [], n: { dmg: 9 } },
    ad_freeze: { id: 'ad_freeze', ch: 4, type: 'skill', target: 'enemy', cost: 2, rarity: 'rare', school: 'adb', kw: ['exhaust'], n: {} },
    ad_root: { id: 'ad_root', ch: 4, type: 'power', target: 'self', cost: 2, rarity: 'rare', school: 'adb', kw: [], n: {} },
    ad_flash: { id: 'ad_flash', ch: 4, type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'adb', kw: [], n: { dmg: 18 } },
    ad_unlock: { id: 'ad_unlock', ch: 4, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'adb', kw: [], n: { v: 1 } },
    bl_hosts: { id: 'bl_hosts', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'filt', kw: [], n: { block: 6 } },
    bl_wall: { id: 'bl_wall', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'filt', kw: [], n: { block: 9, per: 4 }, dyn: (b, t) => ({ block: t.block + t.per * b.hand.filter(c => autoCards[c.id]?.type === 'junk').length }) },
    bl_skip: { id: 'bl_skip', ch: 4, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'filt', pick: true, pickOf: c => autoCards[c.id]?.type === 'junk', kw: [], n: { en: 1 } },
    bl_reader: { id: 'bl_reader', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'filt', kw: [], n: { draw: 2 } },
    rv_hook: { id: 'rv_hook', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'rev', kw: [], n: { dmg: 7, steal: 8 } },
    rv_unpack: { id: 'rv_unpack', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'rev', kw: [], n: { dmg: 8, shell: 18 } },
    rv_patch: { id: 'rv_patch', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'rev', pick: true, pickOf: c => autoCards[c.id]?.type !== 'junk', kw: [], n: {}, up: { cost: 0 } },
    rv_replay: { id: 'rv_replay', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'rev', kw: ['exhaust'], n: {} },
    rv_inject: { id: 'rv_inject', ch: 4, type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'rev', kw: ['exhaust'], n: { conf: 2 } },
    rv_mitm: { id: 'rv_mitm', ch: 4, type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'rev', kw: [], n: { v: 50 } },
    rv_key: { id: 'rv_key', ch: 4, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'rev', kw: [], n: { dmg: 14 } },
    nt_desktop: { id: 'nt_desktop', ch: 4, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'nat', kw: [], n: { v: 4 } },
    nt_term: { id: 'nt_term', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'nat', kw: [], n: { dmg: 4 } },
    nt_release: { id: 'nt_release', ch: 4, type: 'attack', target: 'enemy', cost: 4, late: true, rarity: 'legendary', school: 'nat', kw: [], n: { dmg: 40 } },
    dirty_perm: { id: 'dirty_perm', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: {} },
    dirty_ad: { id: 'dirty_ad', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: { hurt: 2 } },
    dirty_verify: { id: 'dirty_verify', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: {} },
    dirty_update: { id: 'dirty_update', ch: 4, soft: true, type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'soft', kw: ['unplayable', 'ethereal'], n: {} },
  });

  // Wire authentic V16 Ch4 `canPlay` locks (`perm` locks skills, `dirty_verify` locks attacks) + `answer` & `buyOut`
  const origCanPlay = ab.canPlay.bind(ab);
  ab.canPlay = function (c) {
    if (!origCanPlay(c)) return false;
    const d = autoCards[c.id];
    if (this.ch4 && d?.type === 'skill' && (this.player?.st?.perm || 0) > 0) return false;
    if (this.ch4 && d?.type === 'attack' && this.hand.some(x => x.id === 'dirty_verify')) return false;
    return true;
  };
  let answeredLog = [];
  let boughtOutLog = [];
  ab.answer = function (yes) {
    answeredLog.push(yes);
    delete this.player.st.perm;
  };
  ab.buyOut = function (key) {
    if (this.energy < 1 || !this.player.st[key]) return false;
    this.energy -= 1;
    delete this.player.st[key];
    boughtOutLog.push(key);
    return true;
  };

  ab.ch4 = true;
  ab.run = { ch: 4, hp: 60, maxHp: 75, gold: 80, relics: [], deck: [] };

  // 1. `dirty_verify` in hand locks ALL attacks -> top priority to clear via `bl_skip` (0E) > `bl_hosts` > playing `dirty_verify`!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'splash', hp: 26, maxHp: 26, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} }];
  ab.energy = 3;
  ab.playedThisTurn = 0;
  ab.hand = [
    { uid: 901, id: 'dirty_verify' },
    { uid: 902, id: 'ad_shell' },
    { uid: 903, id: 'bl_skip' },
    { uid: 904, id: 'borrowck' },
  ];
  let hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'bl_skip', 'uses 0E bl_skip to exhaust dirty_verify and gain +1E');
  assert.equal(hint?.pickUid, 901, 'bl_skip picks dirty_verify first');

  ab.hand = [
    { uid: 901, id: 'dirty_verify' },
    { uid: 902, id: 'ad_shell' },
    { uid: 904, id: 'borrowck' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'dirty_verify', 'plays dirty_verify directly when no bl_skip/bl_hosts to unlock attacks');
  assert.equal(hint?.reason, 'CLEAR VERIFY', 'labels dirty_verify clear as CLEAR VERIFY');

  // 2. `perm` popup locks skills -> `decideCh4PreAction` returns `answer(false)` (Deny) and `stepAutoBattle` executes `b.answer(false)`!
  ab.player = { hp: 25, maxHp: 75, block: 0, st: { perm: 1 } };
  ab.enemies = [{ i: 0, id: 'permit', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 905, id: 'borrowck' }, { uid: 906, id: 'bl_reader' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'answer', 'recommends answering perm popup when defensive skills are locked');
  assert.equal(hint?.yes, false, 'prefers Deny (false) to avoid giving +3 pride to healthy permit crab');
  answeredLog = [];
  assert.equal(autoApi.stepAutoBattle(), true, 'stepAutoBattle executes b.answer(false)');
  assert.deepEqual(answeredLog, [false], 'b.answer(false) called cleanly');

  // 3. `cage` vertical screen cap -> `buyOut('cage')` fires when hand is capped at 6 with blocked draw & spare energy
  ab.player = { hp: 60, maxHp: 75, block: 0, st: { cage: 2 } };
  ab.enemies = [{ i: 0, id: 'wall', hp: 70, maxHp: 70, block: 0, alive: true, st: { shell: 34 }, key: 'idle', move: { block: 0 }, def: {} }];
  ab.energy = 2;
  ab.hand = [
    { uid: 907, id: 'ad_logcat' },
    { uid: 908, id: 'dirty_update' },
    { uid: 909, id: 'dirty_update' },
    { uid: 910, id: 'dirty_update' },
    { uid: 911, id: 'dirty_update' },
    { uid: 912, id: 'dirty_update' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'buyOut', 'recommends buyOut(cage) when hand is capped at 6 with draw in hand');
  assert.equal(hint?.key, 'cage', 'targets cage buyout');
  boughtOutLog = [];
  assert.equal(autoApi.stepAutoBattle(), true, 'stepAutoBattle executes b.buyOut(cage)');
  assert.deepEqual(boughtOutLog, ['cage'], 'b.buyOut(cage) executed cleanly');

  // 4. `leader` Breakpoint (`bp`): feeds junk / weakest filler into the `bp`-th cancelled slot instead of wasting Legendary `ad_unlock`!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'leader', hp: 315, maxHp: 315, block: 20, alive: true, hitBp: false, st: { bp: 2, keep: 1 }, key: 'kb', move: { dmg: 20, times: 1 }, def: { boss: true } }];
  ab.playedThisTurn = 1; // Next card is #2 === leader.st.bp -> CANCELLED!
  ab.energy = 3;
  ab.hand = [
    { uid: 913, id: 'ad_unlock' },
    { uid: 914, id: 'dirty_perm' },
    { uid: 915, id: 'ad_flash' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'dirty_perm', 'feeds dirty_perm junk into leader breakpoint slot instead of losing ad_unlock/ad_flash');
  assert.equal(hint?.reason, 'FEED BP', 'labels breakpoint sacrifice as FEED BP');

  // 5. `reviewer` rules (`g_same` + `g_pay`): avoids violating rules on 0 violations so turnEnd clears pride + applies vuln 2!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: { g_same: 1, g_pay: 1 } };
  ab.enemies = [{ i: 0, id: 'reviewer', hp: 224, maxHp: 224, block: 0, alive: true, rules: ['same', 'pay'], last: 'attack', no: 0, st: { pride: 2 }, key: 'stamp', move: { dmg: 15, times: 1 }, def: { boss: true } }];
  ab.playedThisTurn = 1;
  ab.energy = 3;
  ab.hand = [
    { uid: 916, id: 'ad_flash' }, // attack (violates g_same) AND cost 2 (violates g_pay)!
    { uid: 917, id: 'ad_shell' }, // attack (violates g_same)
    { uid: 918, id: 'borrowck' }, // skill cost 1 (COMPLIANT!)
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'obeys reviewer g_same & g_pay rules by playing 1E skill instead of violating with attack/2E card');

  // 6. `ceo` OA (`st.oa: 1`):
  //    (a) `ad_flash` (`raw: true`) bypasses `oa` and kills CEO directly, whereas normal 20-dmg `ad_shell`/`nt_release` is intercepted!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.playedThisTurn = 0;
  ab.enemies = [{ i: 0, id: 'ceo', hp: 16, maxHp: 255, block: 10, alive: true, st: { oa: 1 }, key: 'layoff', move: { dmg: 18, times: 1 }, def: { boss: true } }];
  ab.energy = 4;
  ab.hand = [
    { uid: 919, id: 'nt_release' }, // 40 dmg >= 14 -> intercepted by CEO OA!
    { uid: 920, id: 'ad_flash' },   // 18 raw dmg -> bypasses CEO OA + block and KILLS CEO!
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_flash', 'recognizes ad_flash raw damage bypasses CEO OA & block for KILL ALL while nt_release is intercepted');
  assert.equal(hint?.reason, 'KILL ALL', 'marks ad_flash on 16-HP CEO as KILL ALL');

  //    (b) Killing the last `legal` auditor when `ceo.st.slip >= ceo.hp` triggers `mateDown` OA kill (`KILL ALL`)!
  ab.enemies = [
    { i: 0, id: 'ceo', hp: 30, maxHp: 255, block: 0, alive: true, st: { oa: 1, slip: 35 }, key: 'layoff', move: { dmg: 18, times: 1 }, def: { boss: true } },
    { i: 1, id: 'legal', hp: 28, maxHp: 30, block: 8, alive: true, st: {}, key: 'letter', move: { dmg: 9, times: 1 }, def: { minion: true, taunt: true } },
  ];
  ab.energy = 2;
  ab.hand = [
    { uid: 921, id: 'ad_uninstall' }, // raw kills minion legal -> triggers CEO mateDown 35 raw dmg -> KILL ALL!
    { uid: 922, id: 'borrowck' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_uninstall', 'uses ad_uninstall to execute last CEO auditor legal');
  assert.equal(hint?.targetIdx, 1, 'targets minion legal');
  assert.equal(hint?.reason, 'KILL ALL', 'recognizes killing last auditor triggers CEO slip lethal -> KILL ALL');

  // 7. `bargain` (`hold` mechanic): survives at 1 HP unless overkill >= 12 OR `st.cut === 1`!
  ab.enemies = [{ i: 0, id: 'bargain', hp: 10, maxHp: 60, block: 0, alive: true, st: { cut: 4 }, key: 'cut', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [
    { uid: 923, id: 'println' },  // 10 dmg -> 0 overkill (< 12) -> bargain holds at 1 HP!
    { uid: 924, id: 'ad_flash' }, // 18 dmg -> 8 overkill (< 12) -> still holds!
    { uid: 925, id: 'borrowck' }, // 12 block -> prevents incoming 12 dmg!
  ];
  ab.player = { hp: 10, maxHp: 75, block: 0, st: {} };
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'does NOT mispredict 10-dmg println as KILL ALL against bargain(cut=4); blocks lethal 12 dmg instead');

  // When `st.cut === 1`, exact 10-dmg `println` DOES kill `bargain`!
  ab.enemies[0].st.cut = 1;
  ab.hand = [{ uid: 923, id: 'println' }, { uid: 925, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'println', 'recognizes bargain with cut===1 dies to exact 10 dmg');
  assert.equal(hint?.reason, 'KILL ALL', 'marks bargain(cut=1) lethal as KILL ALL');

  // Even at `st.cut === 4`, overkill >= 12 (`nt_release` 40 dmg vs 10 HP -> overkill 30 >= 12) kills `bargain` directly!
  ab.enemies[0].st.cut = 4;
  ab.energy = 4;
  ab.hand = [{ uid: 924, id: 'nt_release' }, { uid: 925, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'nt_release', 'recognizes overkill >= 12 kills bargain directly despite cut=4');
  assert.equal(hint?.reason, 'KILL ALL', 'marks bargain overkill>=12 as KILL ALL');

  // 8. `robotcs` (`queue4: 3` halves first 3 hits) & `preload` (`.back` revive)
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'robotcs', hp: 8, maxHp: 66, block: 0, alive: true, st: { queue4: 3 }, key: 'press', move: { dmg: 12, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 926, id: 'println' }, { uid: 927, id: 'ad_flash' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_flash', 'knows 10-dmg println halves to 5 vs robotcs(queue4=3), while raw ad_flash kills it');
  assert.equal(hint?.reason, 'KILL ALL', 'marks raw ad_flash on 8-HP robotcs as KILL ALL');

  ab.enemies = [
    { i: 0, id: 'preload', hp: 8, maxHp: 30, block: 0, alive: true, back: false, st: {}, key: 'atk', move: { dmg: 8, times: 1 }, def: {} },
    { i: 1, id: 'floater', hp: 8, maxHp: 10, block: 0, alive: true, st: {}, key: 'flash', move: { dmg: 4, times: 2 }, def: { minion: true } },
  ];
  ab.energy = 1;
  ab.hand = [{ uid: 928, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.targetIdx, 1, 'knows unrevived preload(.back=false) revives instead of dying, so kills floater cleanly');

  // 9. `rv_patch` ordering (plays `rv_patch` -> makes 4E `nt_release` 0-cost EVEN at 1 energy!)
  ab.enemies = [{ i: 0, id: 'overtime', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'nine', move: { dmg: 5, times: 1 }, def: {} }];
  ab.energy = 1;
  ab.hand = [
    { uid: 929, id: 'nt_release' }, // 4E (unplayable at 1E!)
    { uid: 930, id: 'rv_patch' },   // 1E -> makes nt_release 0E!
    { uid: 931, id: 'ad_shell' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'rv_patch', 'plays rv_patch to make 4E nt_release 0-cost');
  assert.equal(hint?.pickUid, 929, 'rv_patch targets 4E nt_release over 1E ad_shell');

  // 10. `rv_key` executes <=30% HP unshelled non-boss (`KILL ALL`) & `rv_unpack` cracks `gradle` shell!
  ab.enemies = [{ i: 0, id: 'overtime', hp: 20, maxHp: 70, block: 15, alive: true, st: {}, key: 'nine', move: { dmg: 10, times: 2 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 932, id: 'rv_key' }, { uid: 933, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'rv_key', 'uses rv_key raw execute on <=30% HP unshelled non-boss bypassing 15 block');
  assert.equal(hint?.reason, 'KILL ALL', 'marks rv_key execute on last enemy as KILL ALL');

  ab.enemies = [{ i: 0, id: 'gradle', hp: 140, maxHp: 150, block: 0, alive: true, st: { shell: 14, build: 80 }, key: 'done', move: { dmg: 30, times: 1 }, def: { boss: true } }];
  ab.energy = 2;
  ab.hand = [{ uid: 934, id: 'rv_unpack' }, { uid: 935, id: 'ad_shell' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'rv_unpack', 'prioritizes rv_unpack to crack gradle 14-shell (cancels 30-dmg done + resets build + vuln 1)');
  assert.equal(hint?.reason, 'CRACK SHELL', 'labels gradle shell break as CRACK SHELL');

  // 11. `nt_term` ordering: plays cheap setup card before `nt_term` (`times = 1 + playedThisTurn`)!
  ab.enemies = [{ i: 0, id: 'overtime', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'sleep', move: { block: 0 }, def: {} }];
  ab.playedThisTurn = 0;
  ab.energy = 2;
  ab.hand = [{ uid: 936, id: 'nt_term' }, { uid: 937, id: 'ad_shell' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_shell', 'plays 1E ad_shell before nt_term so nt_term hits twice');

  // 12. V17 per-seat Boss state maps (`leader.hitBp = {}` / `reviewer.last = {}` / `reviewer.no = {}`)!
  ab.who = () => 0;
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'leader', hp: 315, maxHp: 315, block: 20, alive: true, hitBp: {}, st: { bp: 2, keep: 1 }, key: 'kb', move: { dmg: 20, times: 1 }, def: { boss: true } }];
  ab.playedThisTurn = 1;
  ab.energy = 3;
  ab.hand = [
    { uid: 938, id: 'ad_unlock' },
    { uid: 939, id: 'dirty_perm' },
    { uid: 940, id: 'ad_flash' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'dirty_perm', 'V17 leader.hitBp = {} (truthy empty object) still feeds dirty_perm into breakpoint');
  assert.equal(hint?.reason, 'FEED BP', 'V17 empty leader.hitBp {} labels FEED BP');

  ab.enemies[0].hitBp = { 1: true }; // Teammate seat 1 tripped BP, seat 0 has NOT!
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'dirty_perm', 'V17 leader.hitBp = { 1: true } still treats seat 0 breakpoint as active');

  ab.enemies[0].hitBp = { 0: true }; // Seat 0 already tripped BP!
  hint = autoApi.getBattleHint();
  assert.notEqual(hint?.reason, 'FEED BP', 'V17 leader.hitBp = { 0: true } clears FEED BP and plays real cards');

  ab.player = { hp: 60, maxHp: 75, block: 0, st: { g_same: 1 } };
  ab.enemies = [{ i: 0, id: 'reviewer', hp: 224, maxHp: 224, block: 0, alive: true, rules: ['same'], last: { 0: 'attack', 1: 'skill' }, no: { 0: 0, 1: 2 }, st: { pride: 2 }, key: 'stamp', move: { dmg: 15, times: 1 }, def: { boss: true } }];
  ab.playedThisTurn = 1;
  ab.energy = 3;
  ab.hand = [
    { uid: 941, id: 'ad_shell' }, // attack (violates seat 0 g_same!)
    { uid: 942, id: 'borrowck' }, // skill (compliant!)
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'V17 per-seat reviewer.last/no objects obey seat 0 g_same rule');
  delete ab.who;

  // 13. P0 fixes: `leader.bp` bypasses DAG orderRules (doesn't push `ad_root` into cancel), `rv_hook` partial peel,
  //     `leader.kb` recoil under `rooted` vs block-break, direct-raw `ad_flash` 0 recoil, `bargain.hold` multi-hit, `robotcs.queue4` multi-hit!
  Object.assign(autoCards, {
    bl_airplane: { id: 'bl_airplane', ch: 4, type: 'skill', target: 'self', cost: 2, rarity: 'epic', school: 'filt', kw: ['exhaust'], n: { block: 16, weak: 2 } },
    rv_repack: { id: 'rv_repack', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'rev', kw: [], n: { draw: 1 } },
    nt_offline: { id: 'nt_offline', ch: 4, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'nat', kw: [], n: { block: 8, en: 1 } },
    fearless: { id: 'fearless', type: 'attack', target: 'all', cost: 'X', rarity: 'legendary', school: 'neutral', kw: [], n: { dmg: 8 } },
  });

  // 13a. `leader.bp`: `ch4:ad-root-before-attacks` MUST NOT push `ad_root` into breakpoint cancel ahead of `dirty_perm`!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'leader', hp: 315, maxHp: 315, block: 20, alive: true, hitBp: {}, st: { bp: 2, keep: 1 }, key: 'kb', move: { dmg: 20, times: 1 }, def: { boss: true } }];
  ab.playedThisTurn = 1;
  ab.energy = 3;
  ab.hand = [
    { uid: 943, id: 'ad_root' },
    { uid: 944, id: 'ad_shell' },
    { uid: 945, id: 'dirty_perm' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'dirty_perm', 'leader.bp bypasses DAG orderRules so ad_root is NOT sacrificed into breakpoint');
  assert.equal(hint?.reason, 'FEED BP', 'leader.bp with ad_root in hand still labels dirty_perm as FEED BP');

  // 13b. `leader.kb` recoil: under `rooted`, `println` STILL takes 3 flat recoil (blocked at 3 HP); without `rooted`, breaking 20 block with `nt_release` takes 0 recoil; raw `ad_flash` takes 0 recoil!
  ab.playedThisTurn = 0;
  ab.enemies[0].hitBp = { 0: true };
  ab.enemies[0].move = { block: 0 };
  ab.player = { hp: 3, maxHp: 75, block: 0, st: { rooted: 1 } };
  ab.energy = 2;
  ab.hand = [{ uid: 946, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'end', 'under rooted, println against blocked leader still takes 3 flat recoil -> anti-suicide skips at 3 HP');

  ab.hand = [{ uid: 946, id: 'println' }, { uid: 947, id: 'ad_flash' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_flash', 'direct-raw ad_flash bypasses hit() and takes 0 leader recoil -> safe at 3 HP');

  ab.player = { hp: 3, maxHp: 75, block: 0, st: {} };
  ab.energy = 4;
  ab.hand = [{ uid: 948, id: 'nt_release' }]; // 40 dmg breaks 20 block to 0 -> 0 leader recoil!
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'nt_release', 'breaking leader block to 0 takes 0 leader recoil -> safe at 3 HP');

  // 13c. `bargain.hold` multi-hit: `nt_term` (4x4=16) does NOT kill 1-HP `bargain (cut: 5)`, whereas `4x2=8` kills `bargain (cut: 2)`!
  ab.player = { hp: 10, maxHp: 75, block: 0, st: {} };
  ab.enemies = [{ i: 0, id: 'bargain', hp: 1, maxHp: 60, block: 0, alive: true, st: { cut: 5 }, key: 'cut', move: { dmg: 12, times: 1 }, def: {} }];
  ab.playedThisTurn = 3; // nt_term = 4 x 4 = 16
  ab.energy = 1;
  ab.hand = [{ uid: 949, id: 'nt_term' }, { uid: 950, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'multi-hit nt_term (4x4) does NOT mispredict KILL ALL on bargain(cut=5); blocks lethal 12 dmg instead');

  ab.enemies[0].st.cut = 2;
  ab.playedThisTurn = 1; // nt_term = 4 x 2 = 8 -> hit 1 drops cut 2->1, hit 2 kills!
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'nt_term', 'multi-hit nt_term (4x2) accurately kills 1-HP bargain(cut=2)');
  assert.equal(hint?.reason, 'KILL ALL', 'marks bargain(cut=2) 2-hit kill as KILL ALL');

  // 13d. `robotcs.queue4` multi-hit: ALL 4 hits of `nt_term` inside 1 `hit()` call halve (4->2 x 4 = 8 < 10)!
  ab.enemies = [{ i: 0, id: 'robotcs', hp: 10, maxHp: 66, block: 0, alive: true, st: { queue4: 1 }, key: 'press', move: { dmg: 12, times: 1 }, def: {} }];
  ab.playedThisTurn = 3; // nt_term = 4 hits, ALL halved to 2 = 8 < 10!
  ab.energy = 1;
  ab.hand = [{ uid: 951, id: 'nt_term' }, { uid: 952, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'knows all 4 hits of nt_term are halved by robotcs(queue4=1) to 8 < 10 and blocks lethal 12 dmg');

  // 14. P1 Ch4 card guards: `ad_freeze` idle/sleep & `hrcrab.fire`, `bl_airplane` idle, `rv_replay` X-cost, `rv_repack` protect, `perm` high-value unlock, `ceo.acquire` block halving!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: {} };
  ab.playedThisTurn = 0;
  ab.enemies = [{ i: 0, id: 'leader', hp: 100, maxHp: 315, block: 0, alive: true, st: {}, key: 'breathe', move: { kind: 'sleep' }, def: { boss: true } }];
  ab.energy = 2;
  ab.hand = [{ uid: 953, id: 'ad_freeze' }, { uid: 954, id: 'bl_airplane' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'end', 'does NOT waste exhaust ad_freeze or bl_airplane on sleeping/idle turn');

  ab.enemies = [
    { i: 0, id: 'hrcrab', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'fire', move: { kind: 'debuff' }, def: {} },
    { i: 1, id: 'splash', hp: 30, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 6, times: 1 }, def: {} },
  ];
  ab.hand = [{ uid: 953, id: 'ad_freeze' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'ad_freeze', 'plays ad_freeze to cancel dangerous hrcrab.fire non-damage hand burn');
  assert.equal(hint?.targetIdx, 0, 'targets hrcrab.fire ahead of 6-dmg splash');

  ab.lastAtk = { id: 'fearless', up: false };
  ab.enemies = [{ i: 0, id: 'overtime', hp: 70, maxHp: 70, block: 0, alive: true, st: {}, key: 'sleep', move: { kind: 'sleep' }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 955, id: 'rv_replay' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'end', 'gates rv_replay when lastAtk is X-cost fearless (cloned free X-cost deals 0 hits)');
  ab.lastAtk = null;

  ab.energy = 1;
  ab.draw_ = [{ uid: 990, id: 'ad_shell' }];
  ab.discard = [];
  ab.hand = [{ uid: 956, id: 'rv_repack' }, { uid: 957, id: 'dirty_perm' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'end', 'gates rv_repack on last energy when deck has no 0-cost cards to play after redraw');

  // `perm` unlocks high-value `ad_logcat` even when `println` is playable!
  ab.player = { hp: 60, maxHp: 75, block: 0, st: { perm: 1 } };
  ab.enemies = [{ i: 0, id: 'permit', hp: 48, maxHp: 48, block: 0, alive: true, st: {}, key: 'read', move: { dmg: 9, times: 1 }, def: {} }];
  ab.energy = 2;
  ab.hand = [{ uid: 958, id: 'println' }, { uid: 959, id: 'ad_logcat' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'answer', 'unlocks perm popup when high-value ad_logcat is locked even though println is playable');
  assert.equal(hint?.yes, false, 'chooses DENY PERM');

  // `perm` free-unlock kill: non-attacking 3-HP `permit` + `rv_hook` + `rv_mitm` + locked `borrowck` -> kills `permit` FIRST (`KILL UNLOCK`)!
  ab.player = { hp: 57, maxHp: 75, block: 0, st: { perm: 2 } };
  ab.enemies = [
    { i: 0, id: 'yolo', hp: 43, maxHp: 55, block: 0, alive: true, st: {}, key: 'rm', move: { kind: 'debuff' }, def: {} },
    { i: 1, id: 'permit', hp: 3, maxHp: 41, block: 0, alive: true, st: {}, key: 'ask', move: { kind: 'debuff' }, def: {} },
  ];
  ab.energy = 3;
  ab.hand = [
    { uid: 962, id: 'rv_mitm' },
    { uid: 963, id: 'rv_hook' },
    { uid: 964, id: 'borrowck' },
  ];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'rv_hook', 'kills non-attacking 3-HP permit FIRST instead of playing rv_mitm to close #perm4 for free');
  assert.equal(hint?.targetIdx, 1, 'targets permit foe');
  assert.equal(hint?.reason, 'KILL UNLOCK', 'labels free popup-closing kill as KILL UNLOCK');

  // `perm` unlocks `ad_freeze` vs dangerous `yolo.rm` (`rm -rf`) & `rv_replay` with valid `lastAtk` when `permit` is healthy (40 HP)!
  ab.enemies[1].hp = 40;
  ab.hand = [{ uid: 965, id: 'println' }, { uid: 966, id: 'ad_freeze' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'answer', 'unlocks perm popup when locked ad_freeze can cancel yolo.rm');
  assert.equal(hint?.yes, false, 'prefers DENY PERM against healthy 40-HP permit');

  ab.enemies = [{ i: 0, id: 'permit', hp: 40, maxHp: 41, block: 0, alive: true, st: {}, key: 'ask', move: { kind: 'debuff' }, def: {} }];
  ab.player.st = { perm: 1 };
  ab.lastAtk = { id: 'ad_flash', up: false };
  ab.hand = [{ uid: 967, id: 'println' }, { uid: 968, id: 'rv_replay' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'answer', 'unlocks perm popup when locked rv_replay has valid non-X lastAtk');
  ab.lastAtk = null;

  // `allowYes` safety: 12-HP `permit` when our single playable attack only deals 7 dmg (`rv_hook` at 1E) -> DENY instead of giving +3 pride!
  ab.enemies = [{ i: 0, id: 'permit', hp: 12, maxHp: 41, block: 0, alive: true, st: {}, key: 'sell', move: { dmg: 4, times: 3 }, def: {} }];
  ab.energy = 1;
  ab.hand = [{ uid: 969, id: 'rv_hook' }, { uid: 970, id: 'borrowck' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.type, 'answer', 'answers perm when defensive borrowck is needed against 12-HP permit');
  assert.equal(hint?.yes, false, 'does NOT recklessly ALLOW (+3 pride) when playable attacks (7 dmg) cannot finish 12-HP permit');

  // `ceo.acquire`: steals floor(totalBlock/2) before 13 dmg -> needs 25 total block, so 13 current block is NOT enough!
  ab.player = { hp: 10, maxHp: 75, block: 13, st: {} };
  ab.enemies = [{ i: 0, id: 'ceo', hp: 200, maxHp: 255, block: 0, alive: true, st: {}, key: 'acquire', move: { dmg: 13, times: 1 }, def: { boss: true } }];
  ab.energy = 1;
  ab.hand = [{ uid: 960, id: 'borrowck' }, { uid: 961, id: 'println' }];
  hint = autoApi.getBattleHint();
  assert.equal(hint?.cardId, 'borrowck', 'knows ceo.acquire halves 13 block to 7 (<13 dmg) and plays borrowck to survive');

  console.log('  [PASS] all 52 V16/V17 Chapter 4 Auto Battle assertions passed!');
}
