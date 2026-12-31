import assert from 'node:assert/strict';

import { attachCrabHookBridge } from '../src/runtime/bridge.js';
import { adaptBattle, isGiftableBlockCard } from '../src/runtime/autoBattle/remote.js';
import { scanActiveChoices } from '../src/ui/advisorHud.js';

export async function run() {
// 7. Online Co-op Safe Mode & Server-Authoritative RemoteBattle AI Verification
console.log('\n=== 7. Online Co-op Safe Mode & RemoteBattle AI ===');
{
  const coopCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 5 }, up: { block: 8 } },
    t_rock: { id: 't_rock', type: 'skill', target: 'self', cost: 2, rarity: 'uncommon', school: 'tank', kw: [], n: { block: 18 }, up: { block: 24 } },
    t_slam: { id: 't_slam', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'tank', kw: [], n: { dmg: 0 }, up: { cost: 0 } },
    t_zero: { id: 't_zero', type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'tank', kw: [], n: { v: 5 }, up: { v: 7 } },
    t_cover: { id: 't_cover', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'tank', kw: [], n: { block: 7 }, up: { block: 10 } },
    t_keep: { id: 't_keep', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'tank', kw: [], n: { block: 8 }, up: { block: 11 } },
    t_check: { id: 't_check', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'tank', kw: [], n: { draw: 2, block: 4 }, up: { draw: 3, block: 6 } },
    t_anchor: { id: 't_anchor', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'tank', kw: [], n: {}, up: { cost: 0 } },
    t_freeze: { id: 't_freeze', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'tank', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    p_patch: { id: 'p_patch', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'priest', kw: ['exhaust'], n: { heal: 5 }, up: { heal: 8 } },
    p_ward: { id: 'p_ward', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'priest', kw: [], n: { mb: 8 }, up: { mb: 11 } },
    p_undo: { id: 'p_undo', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'priest', kw: [], n: { mb: 9 }, up: { mb: 13 } },
    p_power: { id: 'p_power', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'priest', kw: ['exhaust'], n: { me: 1 }, up: { me: 2 } },
    p_review: { id: 'p_review', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'priest', kw: [], n: { dmg: 5, boost: 3 }, up: { dmg: 7, boost: 4 } },
    p_restore: { id: 'p_restore', type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'priest', kw: ['exhaust'], n: { th: 8 }, up: { cost: 1, th: 9 } },
    p_canary: { id: 'p_canary', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'priest', kw: [], n: { v: 1 }, up: { cost: 0 } },
    p_shared: { id: 'p_shared', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'priest', kw: [], n: {}, up: { cost: 0 } },
    p_degrade: { id: 'p_degrade', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'priest', kw: [], n: { down: 2 }, up: { down: 3 } },
    p_suite: { id: 'p_suite', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'priest', kw: [], n: { dmg: 6 }, up: { dmg: 8 } },
    dk_slop: { id: 'dk_slop', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: [], n: {} },
    dk_reboot: { id: 'dk_reboot', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 2 }, up: { cost: 0 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 }, up: { weak: 2 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'sense', kw: [], n: { light: 5, vuln: 3 }, up: { light: 3 } },
    dk_tape: { id: 'dk_tape', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { block: 11, wear: 4 }, up: { block: 15 } },
    s_plug: { id: 's_plug', type: 'skill', target: 'self', cost: 0, rarity: 'short', school: 'short', kw: [], n: { block: 4 } },
    d_catch: { id: 'd_catch', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: {} },
    inj_err: { id: 'inj_err', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { err: 3 }, up: { err: 4 } },
    deprecated: { id: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 4, vuln: 2 }, up: { dmg: 6, vuln: 3 } },
    asm: { id: 'asm', type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'unsafe', kw: [], n: { dmg: 38 }, up: { dmg: 50 } },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 } },
    t_retry: { id: 't_retry', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'tank', kw: [], n: { dmg: 7, per: 3 }, up: { dmg: 9, per: 4 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    x_runs: { id: 'x_runs', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { v: 1 }, up: { cost: 0 } },
    x_fool: { id: 'x_fool', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { block: 5, per: 2 }, up: { block: 7, per: 3 } },
    x_burst: { id: 'x_burst', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'ai', kw: [], n: { dmg: 32 }, up: { dmg: 42 } },
    x_jab: { id: 'x_jab', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { dmg: 16 }, up: { dmg: 21 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: [], n: { draw: 2 }, up: { draw: 3 } },
    gc: { id: 'gc', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'neutral', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    iter: { id: 'iter', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: [], n: { dmg: 3, times: 3 }, up: { times: 4 } },
    tr_take: { id: 'tr_take', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 50 } },
    tr_up: { id: 'tr_up', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, cash: 250, hurt: 10 } },
    tr_down: { id: 'tr_down', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, cash: 250, hurt: 10 } },
  };
  class CoopBattleProto {
    outgoing(d) { return d; }
    wound(n) { this.wounded = (this.wounded || 0) + n; }
    loseHp(n) { this.lost = (this.lost || 0) + n; }
    cost(c) { return c.cost ?? 1; }
    popups() { this.popped = (this.popped || 0) + 1; }
    add(id) { this.added = (this.added || 0) + 1; }
  }
  class CoopBattleViewProto {
    render() {}
    show() {}
  }
  class CoopSubBattleView extends CoopBattleViewProto {
    show(ev) {
      // Simulates V7 `U9.prototype.brief(ev)` returning early on teammate events without calling `super.show`!
      if (ev && ev.s != null && ev.s !== this.me) return;
      return super.show(ev);
    }
  }
  class CoopWorldProto {
    foesMove() { return 'moved'; }
  }
  const coopEngine = { fps: 60, shakes: 0, shake() { this.shakes++; } };
  const coopSpeeds = [1, 1.8];
  const coopMeta = { seen: [], achieved: [], wins: 0 };
  const coopModals = [];
  const onlineState = { in: true, room: { code: 'ABCD' }, me: 0, link: 'on' };
  const sentNet = [];

  // Mock server-authoritative RemoteBattle (`Ux`: `far: true`, NO `alive`/`canPlay`/`cost`/`nums`/`outgoing` methods!)
  const remoteB = {
    far: true,
    over: null,
    enemies: [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }],
    flags: {},
    rule: {},
    base: {
      turn: 1,
      energy: 3,
      maxEnergy: 3,
      player: { hp: 62, maxHp: 62, block: 0, st: {} },
      seats: [
        { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
        { hp: 18, maxHp: 78, block: 0, st: { weak: 2 }, down: false, ended: false, out: false },
        { hp: 0, maxHp: 92, block: 0, st: {}, down: true, ended: false, out: false },
      ],
      mate: 1,
      enemies: [
        { i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } },
      ],
      hand: [
        { uid: 1, id: 'println', cost: 1, playable: true },
        { uid: 2, id: 'p_restore', cost: 2, playable: true },
      ],
      trash: [],
      draw: 5,
      discard: 0,
      exhaust: 0,
      popups: 0,
      inspector: null,
    },
    send(type, data) { sentNet.push({ type, data }); },
    play(uid, at, pick) { sentNet.push({ type: 'play', uid, at, pick, to: this.to }); return true; },
    tab() { sentNet.push({ type: 'tab' }); },
    generate(i) { sentNet.push({ type: 'gen', i }); return true; },
    untrash(u) { sentNet.push({ type: 'untrash', u }); return true; },
    closePopup() { sentNet.push({ type: 'close' }); },
  };
  const remoteBv = {
    b: remoteB,
    run: { hp: 62, maxHp: 62, gold: 40, deck: [{ id: 'p_restore' }], relics: [], net: true, cls: 'priest' },
    live: true,
    down: false,
    ended: false,
    timeup: false,
    locked: false,
    pumping: false,
    drag: null,
    me: 0,
    many: true,
    classes: ['priest', 'ferris', 'tank'],
    endCalls: 0,
    end() { this.endCalls++; this.ended = true; },
    render() {},
  };
  const coopState = {
    run: remoteBv.run,
    world: new CoopWorldProto(),
    bv: remoteBv,
  };
  let coopApi = null;
  const coopH = {
    _noAutoLoop: true,
    cfg: {
      autoBattle: true,
      agiBattle: true,
      agi: true,
      godMode: true,
      oneShot: true,
      infEnergy: true,
      dmgMult: 10,
      noPopups: true,
      noJunk: true,
      freezeFoes: true,
      infLight: true,
      noDarkness: true,
      speedMult: 4,
      noVisualFx: true,
    },
    _bind(api) { coopApi = api; },
  };
  const coopDoc = { querySelector: () => null, querySelectorAll: () => [] };
  attachCrabHookBridge(
    coopH,
    {
      BattleEngine: CoopBattleProto,
      BattleView: CoopBattleViewProto,
      World: CoopWorldProto,
      CARDS: coopCards,
      RELICS: { ssd: { rarity: 'rare' }, bodhi: { rarity: 'uncommon' }, badge: { rarity: 'common' } },
      CODEX_LIST: ['react'],
      ACH_MAP: { react: ['r'] },
      STATE: coopState,
      MODALS: coopModals,
      ONLINE_STATE: onlineState,
      META: coopMeta,
      ENGINE: coopEngine,
      SPEEDS: coopSpeeds,
      makeCard: id => ({ uid: 99, id }),
      addCard: (r, id) => r.deck.push({ id }),
      addRelic: (r, id) => r.relics.push(id),
    },
    { doc: coopDoc, storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, loc: { reload: () => {} } }
  );

  // 7a. Fair-play enforcement: state reports `isOnline: true`, reads live HP/energy from `b.base`, blocks ALL cheats, keeps `noVisualFx`!
  const stOnline = coopApi.getState();
  assert.equal(stOnline.isOnline, true, 'detects online co-op mode');
  assert.equal(stOnline.hp, 62, 'reads live HP from RemoteBattle b.base');
  assert.equal(stOnline.energy, 3, 'reads live energy from RemoteBattle b.base');
  assert.equal(coopSpeeds[0], 1, 'enforces 1.00x game speed in co-op even when cfg.speedMult is 4');
  coopApi.applySpeed(5);
  assert.equal(coopSpeeds[0], 1, 'applySpeed(5) stays locked at 1.00x in co-op');

  const protoTest = new CoopBattleProto();
  assert.equal(protoTest.outgoing(10), 10, 'bypasses oneShot & dmgMult in co-op');
  protoTest.wound(5);
  assert.equal(protoTest.wounded, 5, 'bypasses godMode wound block in co-op');
  assert.equal(protoTest.cost({ cost: 2 }), 2, 'bypasses infEnergy 0-cost in co-op');
  assert.equal(coopState.world.foesMove(), 'moved', 'bypasses freezeFoes in co-op');
  assert.equal(coopApi.instantWin(), false, 'blocks instantWin in co-op');
  assert.equal(coopApi.addBlock(999), false, 'blocks addBlock in co-op');
  assert.equal(coopApi.addCardToHand('println'), false, 'blocks addCardToHand in co-op');
  coopApi.setGold(99999);
  assert.equal(coopState.run.gold, 40, 'blocks setGold in co-op');
  assert.equal(coopApi.unlockCodex(), 0, 'blocks unlockCodex in co-op');
  coopEngine.shake(1);
  assert.equal(coopEngine.shakes, 0, 'preserves local noVisualFx accessibility in co-op');

  // 7b. RemoteBattle Auto Battle + Play Advisor: revives fallen ally (`p_restore`), respects in-flight ack throttle!
  let ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'play', 'getBattleHint works on server-authoritative RemoteBattle');
  assert.equal(ch.cardId, 'p_restore', 'prioritizes reviving downed tank teammate with p_restore');
  assert.equal(ch.reason, 'REVIVE ALLY', 'labels revive play as REVIVE ALLY');

  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle plays p_restore via RemoteBattle.play()');
  assert.equal(sentNet.at(-1).uid, 2, 'sent WebSocket play for p_restore uid=2');
  const sentCountAfterPlay = sentNet.length;
  // Next tick BEFORE server updates `remoteB.base` must NOT double-send!
  assert.equal(coopApi.stepAutoBattle(), false, 'in-flight ack guard prevents double-sending while waiting for server feed()');
  assert.equal(sentNet.length, sentCountAfterPlay, 'no duplicate WebSocket frame sent');

  // 7c. Server updates `base`: teammate 2 revived, teammate 1 (`ferris`) wounded & debuffed; Priest heals wounded ally even at full own HP & switches `pal`!
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    mate: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 20, maxHp: 78, block: 0, st: { weak: 2 }, down: false, ended: false, out: false },
      { hp: 36, maxHp: 92, block: 20, st: {}, down: false, ended: true, out: false },
    ],
    hand: [
      { uid: 3, id: 'p_power', cost: 0, playable: true },
      { uid: 4, id: 'p_patch', cost: 1, playable: true },
    ],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'resumes immediately once server replaces remoteB.base');
  assert.equal(sentNet.at(-2).type, 'pal', 'switches 3p co-op pal target before playing mate buff');
  assert.equal(sentNet.at(-2).data.to, 1, 'targets active non-ended ferris DPS seat 1 for p_power');
  assert.equal(sentNet.at(-1).uid, 3, 'plays p_power (GIVE ENERGY) for active DPS ally');

  // Next server update: only `p_patch` left while player is 62/62 HP and ally is 20/78 HP -> STILL plays `p_patch`!
  remoteB.base = { ...remoteB.base, hand: [{ uid: 4, id: 'p_patch', cost: 1, playable: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_patch', 'heals wounded teammate with p_patch even when own HP is full');
  assert.equal(ch.reason, 'HEAL ALLY', 'labels p_patch as HEAL ALLY');

  // 7d. Co-op godMode bypass in AI: even with `cfg.godMode = true`, AI MUST block lethal incoming damage in co-op!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 10, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 5, id: 'println', cost: 1, playable: true },
      { uid: 6, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'blocks incoming lethal dmg in co-op even when solo cfg.godMode is true');

  // 7e. Tank sequencing: `t_zero` BEFORE `t_rock`, `t_rock` BEFORE `t_slam`!
  remoteB.base = {
    ...remoteB.base,
    energy: 4,
    player: { hp: 92, maxHp: 92, block: 0, st: {} },
    hand: [
      { uid: 7, id: 't_slam', cost: 1, playable: true },
      { uid: 8, id: 't_rock', cost: 2, playable: true },
      { uid: 9, id: 't_zero', cost: 2, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_zero', 'Tank plays t_zero power BEFORE block builders');
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    player: { hp: 92, maxHp: 92, block: 6, st: {} },
    hand: [
      { uid: 7, id: 't_slam', cost: 1, playable: true },
      { uid: 8, id: 't_rock', cost: 2, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_rock', 'Tank builds block with t_rock BEFORE firing t_slam');

  // 7f. Co-op End Turn & Downed guards: NEVER double-end turn (would cancel ready!) and pause when downed!
  remoteB.base = { ...remoteB.base, energy: 0, hand: [{ uid: 10, id: 'println', cost: 1, playable: false }] };
  assert.equal(coopApi.stepAutoBattle(), true, 'ends turn once when no playable cards remain');
  assert.equal(remoteBv.endCalls, 1, 'called bv.end() once');
  remoteB.base = { ...remoteB.base }; // even after server ack, `remoteBv.ended` is true!
  assert.equal(coopApi.stepAutoBattle(), false, 'NEVER calls bv.end() again while ended=true (would undo ready)');
  assert.equal(remoteBv.endCalls, 1, 'endCalls remains 1');
  remoteBv.ended = false;
  remoteBv.down = true;
  assert.equal(coopApi.getBattleHint(), null, 'returns null hint while player is downed');
  remoteBv.down = false;

  // 7g. Co-op Deep Optimizations: boolean `c.lock` + `e.st.holding` UNLOCK, `revive` sets `rose`, Tank `cover` soak, `p_suite` debuff aim, `p_shared` before block, `p_ward` anti-overblock, `t_retry` rendered dmg, 3p `mateRect`, and class-aware AGI!
  // 1) Co-op boolean `c.lock === true` + `holding: 1` triggers `UNLOCK` on killing deadlock holder
  remoteB.enemies = [
    { i: 0, id: 'zb_deadlock', def: { zombie: true }, alive: true, hp: 20, rose: true },
    { i: 1, id: 'zb_deadlock', def: { zombie: true }, alive: true, hp: 50, rose: true },
  ];
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    enemies: [
      { i: 0, id: 'zb_deadlock', hp: 6, maxHp: 48, block: 0, st: { holding: 1 }, alive: true, intent: { kind: 'atk', dmg: 9, times: 1 } },
      { i: 1, id: 'zb_deadlock', hp: 50, maxHp: 48, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 9, times: 1 } },
    ],
    hand: [
      { uid: 11, id: 'println', cost: 1, playable: true, lock: false },
      { uid: 12, id: 't_rock', cost: 2, playable: false, lock: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 0, 'snipes deadlock holder 0 with holding=1 in co-op');
  assert.equal(ch.reason, 'UNLOCK', 'labels killing co-op deadlock holder as UNLOCK despite boolean c.lock');

  // 2) `BattleView.prototype.show` marks `enemies[i].rose = true` on `revive` event!
  remoteB.enemies[1].rose = false;
  CoopBattleViewProto.prototype.show.call({ b: remoteB }, { type: 'revive', i: 1 });
  assert.equal(remoteB.enemies[1].rose, true, 'tracks co-op zombie revive event onto enemies[i].rose');

  // 3) Tank `cover` soak: even when Tank own block (18) >= enemy dmg (14), still plays `t_cover` when ally has 0 block!
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 92, maxHp: 92, block: 18, st: {} },
    seats: [
      { hp: 92, maxHp: 92, block: 18, st: {}, down: false, ended: false, out: false },
      { hp: 40, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 13, id: 'println', cost: 1, playable: true },
      { uid: 14, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'Tank activates t_cover to soak unblocked teammate damage even when own block covers self');

  // 4) `p_suite` targets debuffed enemy 1 (60 HP, weak) over un-debuffed enemy 0 (50 HP) for 2x hits!
  remoteB.enemies = [
    { i: 0, id: 'e0', def: {}, alive: true, hp: 50 },
    { i: 1, id: 'e1', def: {}, alive: true, hp: 60 },
  ];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    enemies: [
      { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } },
      { i: 1, id: 'e1', hp: 60, maxHp: 60, block: 0, st: { weak: 2 }, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } },
    ],
    hand: [{ uid: 15, id: 'p_suite', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 1, 'aims p_suite at debuffed enemy 1 for 2x hits instead of lower-HP un-debuffed enemy 0');

  // 5) `p_shared` plays BEFORE block cards; `p_ward` skips when teammate already has >= incoming block!
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 62, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 60, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 16, id: 'borrowck', cost: 1, playable: true },
      { uid: 17, id: 'p_shared', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_shared', 'plays p_shared (bond) BEFORE borrowck so teammate gets 50% block');

  remoteB.base = { ...remoteB.base, energy: 1, hand: [{ uid: 18, id: 'p_ward', cost: 1, playable: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'skips p_ward when teammate already has 20 block vs 10 incoming dmg');

  // 6) `t_retry` reads live rendered `<b>28</b>` dmg from server `card.text` -> recognizes lethal on 25-HP enemy!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 25, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 19, id: 't_retry', cost: 1, playable: true, text: '造成 <b>28</b> 点伤害。' },
      { uid: 20, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_retry', 'reads server-rendered 28 dmg for t_retry to spot lethal');
  assert.equal(ch.reason, 'KILL ALL', 'labels lethal t_retry as KILL ALL');

  // 7) 3p Co-op Play Advisor exposes `mateRect` & `mateName` when `pal` switch is recommended!
  remoteBv.names = ['Me', 'FerrisDPS', 'TankBro'];
  remoteBv.units = new Map([[-3, { row: { getBoundingClientRect: () => ({ left: 10, top: 200, right: 130, bottom: 240, width: 120, height: 40 }) } }]]);
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 21, id: 'p_power', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 1, 'recommends switching pal to FerrisDPS seat 1');
  assert.equal(ch.mateName, 'FerrisDPS', 'exposes teammate name for Play Advisor ALLY pill');
  assert.equal(ch.mateRect.left, 10, 'exposes party row rect for Play Advisor ALLY pill');

  // 7h. `t_freeze` conserved on tiny 6-dmg chip turn; `t_anchor` still plays on Turn 1 when enemy isn't attacking yet!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 92, maxHp: 92, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } }],
    hand: [{ uid: 22, id: 't_freeze', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'conserves 1-use exhaust t_freeze instead of burning it on 6-dmg chip turn');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff', block: 10 } }],
    hand: [{ uid: 23, id: 't_anchor', cost: 1, playable: true }, { uid: 24, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_anchor', 'plays permanent t_anchor on Turn 1 even when enemy is buffing (incomingDmg=0)');

  // 7i. Hard Mode `x_blame` plays BEFORE `blood`-bugged attacks (`REFLECT DMG`), `x_runs` plays BEFORE attacks when >=2 flaws, and `x_fool` reads live server block!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 8, times: 1 } }],
    hand: [
      { uid: 25, id: 'println', cost: 1, playable: true, bugs: ['blood'] },
      { uid: 26, id: 'x_blame', cost: 0, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_blame', 'plays x_blame BEFORE blood-bugged attack to reflect 2x AoE damage');
  assert.equal(ch.reason, 'REFLECT DMG', 'labels x_blame before self-dmg card as REFLECT DMG');

  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 20, st: { weak: 2, vuln: 2 } },
    hand: [
      { uid: 27, id: 'println', cost: 1, playable: true },
      { uid: 28, id: 'x_runs', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_runs', 'plays x_runs BEFORE attacks when player has >= 2 flaws to discount attacks');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 14, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [
      { uid: 29, id: 'borrowck', cost: 1, playable: true },
      { uid: 30, id: 'x_fool', cost: 1, playable: true, text: '获得 <b>17</b> 点护盾。' },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'x_fool', 'reads live server-rendered 17 block on x_fool over 5-block borrowck');

  // 7j. Co-op Endless `boost` rule (`mine: 1.25`) scales `remote.js` outgoing damage -> spots 1.25x lethal (`floor(6 * 1.25) = 7`)!
  remoteB.rule = { mine: 1.25 };
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 7, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 31, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'applies Endless boost rule mine=1.25 in RemoteBattle outgoing damage estimation');
  remoteB.rule = {};

  // 7k. Ally shielding intelligence: 3p `p_ward` targets unblocked Seat 2 over already-shielded low-HP Seat 1, labels dying ally rescue as `SAVE ALLY`, and active `bond` passes half-block when self block is already full!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 35, maxHp: 78, block: 30, st: {}, down: false, ended: false, out: false },
      { hp: 16, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 18, times: 1 } }],
    hand: [
      { uid: 32, id: 'println', cost: 1, playable: true },
      { uid: 33, id: 'p_ward', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_ward', 'prioritizes p_ward to save dying teammate');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels lethal ally shield rescue as SAVE ALLY');
  assert.equal(ch.mateSeat, 2, 'targets unblocked dying Seat 2 instead of already-shielded low-HP Seat 1');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 8, st: { bond: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 8, st: { bond: 1 }, down: false, ended: false, out: false },
      { hp: 6, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 8, times: 1 } }],
    hand: [
      { uid: 34, id: 'println', cost: 1, playable: true },
      { uid: 35, id: 't_check', cost: 0, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_check', 'uses non-giftable t_check under active bond to pass half-block to dying teammate even when own block is full');
  assert.equal(ch.reason, 'SHARE BLOCK', 'labels bond block sharing as SHARE BLOCK');

  // 7l. Co-op mid-turn ally energy / card draw AFTER ending turn (`bv.ended === true`):
  //     Auto Battle & Play Advisor detect newly playable actions, click "反悔" (`bv.end()` -> `send('end', { on: false })`),
  //     wait safely for server `ended: false` even across intermediate teammate events, and prevent any un-end ping-pong!
  const prevEndFn = remoteBv.end;
  remoteBv.endBtn = {
    disabled: false,
    getBoundingClientRect: () => ({ left: 820, top: 520, right: 940, bottom: 560, width: 120, height: 40 }),
  };
  remoteBv.end = function () {
    this.endCalls++;
    if (this.ended) {
      this.b.send('end', { on: false });
    } else {
      this.b.send('end', { on: true });
      this.ended = true;
      this.locked = true;
    }
  };
  remoteB.turn = 2;
  remoteB.base = {
    ...remoteB.base,
    turn: 2,
    energy: 0,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 10, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 40, id: 'println', cost: 1, playable: false }],
  };
  remoteBv.ended = false;
  remoteBv.locked = false;
  assert.equal(coopApi.stepAutoBattle(), true, 'ends turn when 0 energy remains');
  assert.equal(remoteBv.ended, true, 'remoteBv is now holding ended=true');
  assert.equal(remoteBv.locked, true, 'remoteBv is locked while holding ended=true');
  // Teammate plays `p_power` giving us +2 energy -> `println` becomes playable while `bv.ended === true`!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 40, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'Play Advisor recommends UNEND when ally grants energy after end turn');
  assert.equal(ch.reason, 'NEW ENERGY', 'labels energy-triggered un-end as NEW ENERGY');
  assert.equal(ch.endRect.left, 820, 'exposes #end button rect for UNEND floating pill');

  const unendSentBefore = sentNet.length;
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle clicks bv.end() to cancel ready (反悔) on ally energy');
  assert.equal(sentNet.length, unendSentBefore + 1, 'sent exactly one un-end frame');
  assert.deepEqual(sentNet.at(-1), { type: 'end', data: { on: false } }, 'sends { on: false } to cancel ready');
  // Intermediate teammate card updates `remoteB.base` BEFORE our `ended: false` arrives -> MUST NOT double-send un-end!
  remoteB.base = { ...remoteB.base, enemies: [{ i: 0, id: 'e0', hp: 82, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }] };
  assert.equal(coopApi.stepAutoBattle(), false, 'waits for bv.ended === false even if teammate event updates remoteB.base');
  assert.equal(sentNet.length, unendSentBefore + 1, 'did not double-send un-end while waiting for ended: false');
  // Server acks `{ type: 'ended', on: false }` -> `hold(false)` unlocks us -> plays `println` immediately!
  remoteBv.ended = false;
  remoteBv.locked = false;
  assert.equal(coopApi.stepAutoBattle(), true, 'immediately plays newly affordable card once server unlocks us');
  assert.equal(sentNet.at(-1).uid, 40, 'played println uid=40 using ally-gifted energy');

  // Defensive fallback: even if server masks `playable: false` while `ended === true`, rising `snap.energy` still triggers UNEND!
  remoteB.turn = 3;
  remoteBv.ended = true;
  remoteBv.locked = true;
  remoteB.base = {
    ...remoteB.base,
    turn: 3,
    energy: 1,
    hand: [{ uid: 41, id: 'println', cost: 1, playable: false }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'defensive probe still detects un-end when server masks playable=false while ended');
  assert.equal(ch.reason, 'NEW ENERGY', 'labels masked-playable energy probe as NEW ENERGY');

  // Ally plays `p_pair` drawing a 0-cost card (`x_free` / `zero_cost`) while energy is 0 -> triggers `UNEND` (`NEW PLAY`)!
  remoteB.base = {
    ...remoteB.base,
    turn: 3,
    energy: 0,
    hand: [{ uid: 42, id: 'zero_cost', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'unend', 'detects newly drawn 0-cost card from ally p_pair while ended');
  assert.equal(ch.reason, 'NEW PLAY', 'labels 0-cost new draw un-end as NEW PLAY');

  // Anti-ping-pong & safety guards while `bv.ended === true`:
  // 1) Skipped card (`gc` with 0 junk, even with `playable: true`) MUST NOT trigger un-end!
  remoteB.base = { ...remoteB.base, energy: 2, hand: [{ uid: 43, id: 'gc', cost: 1, playable: true }] };
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when only skipped/useless cards (0-junk gc) are playable');

  // 2) `bv.timeup === true` or `bv.endBtn.disabled === true` blocks un-end!
  remoteB.base = { ...remoteB.base, energy: 2, hand: [{ uid: 44, id: 'println', cost: 1, playable: true }] };
  remoteBv.timeup = true;
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when Dark Mode timeup locked the button');
  remoteBv.timeup = false;
  remoteBv.endBtn.disabled = true;
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when endBtn is disabled');
  remoteBv.endBtn.disabled = false;

  // 3) All other alive teammates already ended -> turn is transitioning -> do not un-end!
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
  };
  assert.equal(coopApi.getBattleHint(), null, 'does not un-end once every other alive teammate has already ended');

  // 4) Halted turn (`BattleView.prototype.show` saw `halt` for our seat) -> never un-end!
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 62, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 78, maxHp: 78, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 10, st: {}, down: false, ended: true, out: false },
    ],
  };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'halt', s: 0, snap: { turn: 3 } });
  assert.equal(coopApi.getBattleHint(), null, 'never un-ends when halted earlier on the same turn');
  remoteBv._chaHaltedTurn = -1;

  // 5) Same-state `lastUnendSig` anti-ping-pong guard: if un-end happened at state S and we return to S, do NOT un-end again!
  assert.equal(coopApi.stepAutoBattle(), true, 'un-ends once on turn 3 state S');
  remoteBv.ended = false;
  remoteBv.locked = false;
  // Simulate returning to ended=true with the EXACT SAME `remoteB.base` (e.g. unexpected re-end without state change)
  remoteBv.ended = true;
  remoteBv.locked = true;
  assert.equal(coopApi.stepAutoBattle(), false, 'lastUnendSig guard prevents ping-ponging un-end on identical state');
  // Once ally gives +1 more energy (state changes), un-end works again!
  remoteB.base = { ...remoteB.base, energy: 3 };
  assert.equal(coopApi.getBattleHint().type, 'unend', 'resumes un-ending once state genuinely changes (more energy arrives)');

  // 6) 3p `p_merge` first-card mate targeting & `p_shared` (`bond`) block-card mate targeting!
  remoteB.turn = 4;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.base = {
    ...remoteB.base,
    turn: 4,
    energy: 2,
    mate: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: { merge: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: { merge: 1 }, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 20, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 45, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 1, 'aims 3p pal at active Ferris Seat 1 before first card triggers p_merge (+1E)');

  remoteB.base = {
    ...remoteB.base,
    mate: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: { bond: 1 } },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: { bond: 1 }, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 30, st: {}, down: false, ended: false, out: false },
      { hp: 12, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [{ uid: 46, id: 't_keep', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.mateSeat, 2, 'aims 3p pal at dying unblocked Seat 2 before non-giftable t_keep passes half-block via p_shared');
  remoteBv.end = prevEndFn;

  // 7m. Co-op Hard Mode bug `boost` & `customs`, Hidden Intents (`nolog` `rule.hide`), and `old`/`php` revive sync!
  // 1) `x_burst` (32 dmg) with `blood` (1.35x -> 43 dmg) spots lethal on 42-HP foe!
  remoteB.turn = 5;
  remoteB.rule = {};
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 42 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 5,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    seats: [{ hp: 50, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'e0', hp: 42, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 50, id: 'x_burst', cost: 2, playable: true, bugs: ['blood'] }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'remote.js applies blood 1.35x boost (32->43 dmg) to spot 42-HP lethal');

  // 2) `x_jab` (16 dmg) with `customs` (1.2x -> 19, minus 5 other cards in hand = 14 dmg) does NOT falsely claim lethal on 16-HP foe!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 16, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 51, id: 'x_jab', cost: 1, playable: true, bugs: ['customs'] },
      { uid: 52, id: 'println', cost: 1, playable: false },
      { uid: 53, id: 'println', cost: 1, playable: false },
      { uid: 54, id: 'println', cost: 1, playable: false },
      { uid: 55, id: 'println', cost: 1, playable: false },
      { uid: 56, id: 'println', cost: 1, playable: false },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'remote.js applies customs hand penalty (19-5=14 < 16 HP) instead of false lethal');

  // 3) Co-op Hidden Intents (`nolog` rule `hide: true`, server omits `intent.dmg`): estimates conservative threat -> plays `t_cover` block at low HP!
  remoteB.rule = { hide: true };
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 12, maxHp: 62, block: 0, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'unknown', name: 'undefined' } }],
    hand: [
      { uid: 57, id: 'println', cost: 1, playable: true },
      { uid: 58, id: 't_cover', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_cover', 'blocks defensively under Co-op nolog hidden intents instead of assuming 0 incoming dmg');
  remoteB.rule = {};

  // 4) Co-op `php` / Endless `old` affix (`def.revive`): `BattleView.prototype.show` `revive` sets `revived=true, again=true` -> spots 2nd-life lethal!
  remoteB.enemies = [{ i: 0, id: 'php', def: { revive: () => 20 }, alive: true, hp: 5, revived: false, again: false }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'php', hp: 5, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 59, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'unrevived php/old-affix enemy is NOT labeled KILL ALL on 1st life');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'revive', i: 0 });
  assert.equal(remoteB.enemies[0].revived, true, 'revive event marks co-op enemy revived=true');
  assert.equal(remoteB.enemies[0].again, true, 'revive event marks co-op enemy again=true');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after revive event, co-op php/old-affix enemy spots true 2nd-life KILL ALL');

  // 5) `rgb` relic already lives in `player.st.pride` via `unpack()` -> `remote.js` must NOT double-count +2 dmg!
  remoteBv.run.relics = ['rgb'];
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 9 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 20, st: { pride: 2 } },
    enemies: [{ i: 0, id: 'e0', hp: 9, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 60, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'does not double-count rgb relic (+2 already in pride:2 -> 6+2=8 < 9 HP)');
  remoteBv.run.relics = [];

  // 7n. V7 Co-op `b.to` shield-gifting (`O9`) & stale `b.to` residue clearing:
  // 1) Stale `remoteB.to = 2` (from a prior manual drag) MUST be cleared to `undefined` on normal attack play!
  remoteB.turn = 6;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.to = 2;
  remoteB.base = {
    ...remoteB.base,
    turn: 6,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 61, id: 'println', cost: 1, playable: true }],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'plays normal attack while stale remoteB.to was set');
  assert.equal(sentNet.at(-1).to, undefined, 'clears stale remoteB.to before normal play so manual drag never leaks');
  assert.equal(remoteB.to, undefined, 'keeps remoteB.to cleared after play');

  // 2) 2p Co-op (`many = false`): gifts `borrowck` directly to dying Seat 1 via `to: 1` (`SAVE ALLY`) + exposes 2p `mateTargetRect`!
  remoteBv.many = false;
  remoteBv.units = new Map([[-3, { rect: { x: 240, y: 420, w: 110, h: 130, top: 290 } }]]);
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 12, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 16, times: 1 } }],
    hand: [
      { uid: 62, id: 'println', cost: 1, playable: true },
      { uid: 63, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', '2p Co-op chooses giftable borrowck to save dying Seat 1');
  assert.equal(ch.giveAlly, true, 'flags borrowck play as V7 direct shield gift (giveAlly=true)');
  assert.equal(ch.toSeat, 1, 'targets Seat 1 via toSeat=1 in 2p co-op');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels lethal shield gift as SAVE ALLY');
  assert.equal(ch.mateTargetRect.cx, 240, 'exposes 2p ally unit target rect for Play Advisor GIVE SHIELD pill');
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle executes 2p shield gift');
  assert.equal(sentNet.at(-1).uid, 63, 'played borrowck uid=63');
  assert.equal(sentNet.at(-1).to, 1, 'sent to: 1 to gift full block directly to Seat 1');
  assert.equal(remoteB.to, undefined, 'cleared remoteB.to immediately after shield gift');

  // 3) 3p Co-op emergency save even when player has non-lethal needBlock (50 HP vs 12 dmg), while Seat 2 is dying (10 HP vs 12 dmg)!
  remoteBv.many = true;
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 10, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 64, id: 't_rock', cost: 2, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, true, 'spares t_rock to save dying Seat 2 when own HP (50) safely tanks 12 dmg');
  assert.equal(ch.toSeat, 2, 'gifts t_rock to dying Seat 2 (not already-shielded Seat 1)');

  // 4) Tank with active `cover` keeps `t_rock` on SELF (`giveAlly: false`) because `cover` already shields everyone!
  remoteB.base = {
    ...remoteB.base,
    player: { hp: 50, maxHp: 92, block: 0, st: { cover: 1 } },
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, false, 'Tank with active cover keeps t_rock on SELF instead of gifting');
  assert.equal(ch.toSeat, -1, 'does not set toSeat when keeping block for Tank cover');

  // 5) V7 `D9` card (`p_ward`) atomically passes `to: mateSeat` in `play` AND keeps mate target highlighted while dragging!
  remoteBv.units = new Map([
    [-4, { row: { getBoundingClientRect: () => ({ left: 14, top: 220, right: 150, bottom: 266, width: 136, height: 46 }) } }],
  ]);
  remoteBv.names = ['Me', 'Ferris', 'Tank'];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    mate: 2,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    hand: [{ uid: 65, id: 'p_ward', cost: 1, playable: true }],
  };
  remoteBv.drag = { uid: 65 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.dragging, true, 'detects active drag on V7 D9 card p_ward');
  assert.equal(ch.toSeat, 2, 'keeps target Seat 2 while manually dragging p_ward even when base.mate is already 2');
  assert.equal(ch.mateRect.left, 14, 'exposes Seat 2 party row rect while dragging p_ward');
  remoteBv.drag = null;
  remoteB.base = { ...remoteB.base, mate: 1 };
  assert.equal(coopApi.stepAutoBattle(), true, 'Auto Battle plays p_ward');
  assert.equal(sentNet.at(-1).uid, 65, 'played p_ward uid=65');
  assert.equal(sentNet.at(-1).to, 2, 'passes atomic to: 2 on V7 D9 card p_ward');

  // 6) `p_shared` sequencing delay does NOT override gifting `borrowck` (`SAVE ALLY`) to save a dying teammate on 1 energy!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 62, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 62, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 8, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 66, id: 'p_shared', cost: 1, playable: true },
      { uid: 67, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', 'gifts borrowck to save dying ally instead of spending last energy on p_shared');
  assert.equal(ch.giveAlly, true, 'borrowck save beats p_shared as a direct shield gift');

  // 7) End-of-turn self-damage (`nightly` + `debt` in hand) safety: never gift away own needed block if `playerHp - endTurnSelfDmg <= needBlock + 10`!
  remoteB.base = {
    ...remoteB.base,
    energy: 2,
    player: { hp: 32, maxHp: 62, block: 0, st: { nightly: 1 } },
    seats: [
      { hp: 32, maxHp: 62, block: 0, st: { nightly: 1 }, down: false, ended: false, out: false },
      { hp: 8, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [
      { uid: 68, id: 't_rock', cost: 2, playable: true },
      { uid: 69, id: 'debt', cost: 1, playable: false },
      { uid: 70, id: 'debt', cost: 1, playable: false },
      { uid: 71, id: 'debt', cost: 1, playable: false },
      { uid: 72, id: 'debt', cost: 1, playable: false },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.giveAlly, false, 'keeps t_rock on SELF when nightly+debt self-dmg + incoming dmg would drop own HP into danger');

  // 7o. Co-op Dark Mode (`madindie` babble / `p_degrade` / `dk_reboot` / `p_ward` / `fork_upstream` on empty server piles):
  // 1) Masked `p_degrade` plays even on non-attacking boss turn (`incomingDmg === 0`), while `dk_slop` stays strictly skipped!
  remoteB.turn = 7;
  remoteB.enemies = [{ i: 0, id: 'madindie', def: {}, alive: true, hp: 180 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 7,
    energy: 1,
    draw: 10,
    discard: 5,
    player: { hp: 60, maxHp: 62, block: 6, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 6, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'madindie', hp: 180, maxHp: 210, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [
      { uid: 73, id: 'dk_slop', cost: 0, playable: true, mask: true },
      { uid: 74, id: 'p_degrade', cost: 1, playable: true, mask: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_degrade', 'plays masked permanent -pride p_degrade even when boss is not attacking this turn');

  remoteB.base = { ...remoteB.base, hand: [{ uid: 73, id: 'dk_slop', cost: 0, playable: true, mask: true }] };
  ch = coopApi.getBattleHint();
  assert.equal(ch.type, 'end', 'strictly skips masked 0-cost dk_slop (would halt entire turn)');

  // 2) Co-op `dk_reboot` at 1E uses `run.deck` for `hasZeroCostInDeck` even though `b.draw_` & `b.discard` are empty arrays!
  remoteBv.run.deck = [{ id: 'println' }, { id: 'dk_torch' }, { id: 'dk_reboot' }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    draw: 12,
    discard: 6,
    hand: [
      { uid: 75, id: 'dk_reboot', cost: 1, playable: true },
      { uid: 76, id: 'p_ward', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_reboot', 'plays dk_reboot at 1E in Co-op by detecting 0-cost dk_torch inside run.deck');

  // 3) Co-op `p_ward` feeds un-ended Tank / `zero` / `keepb` ally even when `incomingDmg === 0`, and targets Tank seat!
  remoteBv.many = true;
  remoteBv.classes = ['priest', 'ferris', 'tank'];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    seats: [
      { hp: 60, maxHp: 62, block: 6, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 10, st: { zero: 5 }, down: false, ended: false, out: false },
    ],
    hand: [{ uid: 77, id: 'p_ward', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_ward', 'plays p_ward on non-attacking turn when Tank teammate has active zero / is un-ended');
  assert.equal(ch.toSeat, 2, 'targets Tank seat 2 with active zero instead of ended Ferris seat 1');

  // 4) Co-op `fork_upstream` checks `snap.discard > 0` instead of empty `b.discard` array!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    discard: 5,
    hand: [{ uid: 78, id: 'fork_upstream', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'fork_upstream', 'plays fork_upstream in Co-op when snap.discard > 0 despite empty b.discard array');

  // 7p. Deep Co-op sync (`enemy.key`, `keyboard`/`usb`/`duck`, `wave.last`, `U9` subclass `crack`/`svelte`,
  //     per-seat `vuln` incoming damage, Tank cover surplus) & card-skip fixes (`dk_reboot` last card, `p_canary`, `dk_torch`/`dk_strobe`, `dk_tape`, `inj_err`):
  // 1) `enemy.key` reverse-lookup restores Co-op Ultraman `s_plug` (`UNPLUG`) & Omega P2 `d_catch` (`DODGE HIT`)!
  remoteB.turn = 8;
  remoteB.rule = {};
  remoteB.enemies = [{ i: 0, id: 'ultraman', def: { ultra: true, moves: { raise: { name: '新一轮融资' } } }, alive: true, hp: 999 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 8,
    energy: 1,
    val: { v: 60, start: 100, coup: false },
    player: { hp: 60, maxHp: 62, block: 0, st: {} },
    seats: [{ hp: 60, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'ultraman', hp: 999, maxHp: 999, block: 0, st: {}, alive: true, intent: { kind: 'buff', name: '新一轮融资' } }],
    hand: [
      { uid: 80, id: 's_plug', cost: 0, playable: true },
      { uid: 81, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 's_plug', 'Co-op enemy.key reverse-lookup triggers s_plug against Ultraman raise');
  assert.equal(ch.reason, 'UNPLUG', 'labels Co-op Ultraman raise counter as UNPLUG');

  remoteB.enemies = [{ i: 0, id: 'omega', def: { omega: true, moves: { free: { name: '释放内存' } } }, alive: true, hp: 500 }];
  remoteB.base = {
    ...remoteB.base,
    val: null,
    enemies: [{ i: 0, id: 'omega', hp: 500, maxHp: 500, block: 0, st: {}, alive: true, intent: { kind: 'atk', name: '释放内存', dmg: 999, times: 1 } }],
    hand: [
      { uid: 82, id: 'd_catch', cost: 1, playable: true },
      { uid: 83, id: 'println', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'd_catch', 'Co-op enemy.key reverse-lookup triggers d_catch against Omega Phase 2 free');
  assert.equal(ch.reason, 'DODGE HIT', 'labels Co-op Omega Phase 2 counter as DODGE HIT');

  // 2) `keyboard` (+8 dmg on 1st attack) & `_chaKeyed` tracking via `play`+`played`; `usb` used from live hand; `duck` per-turn `_chaTabbedTurn`!
  remoteBv.run.relics = ['keyboard'];
  remoteBv.run.cls = 'priest';
  remoteBv._chaKeyed = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 14 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 14, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 84, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'Co-op keyboard relic adds +8 dmg on 1st attack (6+8=14) to spot KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 84, id: 'println', kind: 'attack', s: 0 });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 84, s: 0 });
  assert.equal(remoteBv._chaKeyed, true, 'marks _chaKeyed=true after own attack resolves via play+played');
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'after _chaKeyed=true, println deals 6 < 14 and no longer claims KILL ALL');

  remoteBv.run.relics = ['usb'];
  remoteBv._chaUsbUsed = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [
      { uid: 85, id: 'x_burst', cost: 2, playable: true },
      { uid: 86, id: 'asm', cost: 3, playable: true },
    ],
  };
  const adaptedUsb = adaptBattle(
    { CARDS: coopCards, STATE: coopState },
    remoteBv,
    remoteB,
    0
  );
  assert.equal(adaptedUsb.flags.usb, true, 'derives flags.usb=true from live hand when 2-cost x_burst already costs 2');

  remoteBv.run.relics = ['duck'];
  remoteBv._chaTabbedTurn = -1;
  remoteB.base = {
    ...remoteB.base,
    turn: 8,
    energy: 0,
    tab: { n: 2, last: 'x_burst', ok: true, gen: false },
    hand: [],
  };
  coopCards.x_burst.name = 'x_burst';
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'SAFE REPLAY', '1st Co-op Tab with duck relic is SAFE REPLAY');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'tab', s: 0, snap: { turn: 8 } });
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'TAB REPLAY', '2nd Co-op Tab on same turn clears duck SAFE REPLAY via _chaTabbedTurn');
  remoteB.base = { ...remoteB.base, turn: 9 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'SAFE REPLAY', 'duck SAFE REPLAY resets cleanly on next turn 9');
  remoteBv.run.relics = [];
  remoteB.base.tab = null;

  // 3) Co-op `wave` (`ev.walk && ev.last`) clears dummy `rule.waves: [1]` on NG+ Slay final wave (`KILL ALL`), while normal Dark Evac enters `lastStand()`!
  remoteBv._chaWaveLast = false;
  remoteBv._chaRescued = false;
  remoteBv.run.dark = { ng: true, slay: true, light: 100 };
  remoteB.rule = { waves: [1] };
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 5 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 9,
    energy: 1,
    enemies: [{ i: 0, id: 'e0', hp: 5, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 87, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'CLEAR WAVE', 'before final wave event, Co-op evacuation labels kill as CLEAR WAVE');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'wave', walk: true, last: true, n: 3 });
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after wave(last:true) on Co-op NG+ Slay final wave, spots true KILL ALL');
  remoteBv.run.dark = { ng: false, slay: false, light: 100 };
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'CLEAR WAVE', 'on normal Co-op Dark Evac final wave (lastStand horde), keeps CLEAR WAVE until rescue');
  remoteBv.run.dark = null;
  remoteB.rule = {};
  remoteBv._chaWaveLast = false;

  // 4) 3-4p `U9` subclass `show()` hook intercepts teammate `crack` (`wrapper.naked` 1.5x) & `hit` (`svelte.slim=false`) even when subclass skips `super.show`!
  const subBv = Object.assign(new CoopSubBattleView(), remoteBv);
  subBv.me = 0;
  subBv.b = remoteB;
  CoopBattleViewProto.prototype.render.call(subBv);
  remoteB.enemies = [{ i: 0, id: 'zb_wrapper', def: {}, alive: true, hp: 9 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    enemies: [{ i: 0, id: 'zb_wrapper', hp: 9, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 88, id: 'println', cost: 1, playable: true }],
  };
  coopState.bv = subBv;
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'un-cracked zb_wrapper takes 6 < 9 HP');
  subBv.show({ type: 'crack', i: 0, s: 1 });
  assert.equal(remoteB.enemies[0].naked, true, 'U9 subclass hook catches teammate crack event even when brief() skips super.show');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'cracked zb_wrapper (naked=true -> 6*1.5=9) spots Co-op KILL ALL');

  remoteB.enemies = [{ i: 0, id: 'svelte', def: {}, alive: true, hp: 6 }];
  remoteB.base = {
    ...remoteB.base,
    enemies: [{ i: 0, id: 'svelte', hp: 6, maxHp: 36, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 89, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'fresh svelte (slim=true -> 1 dmg) does NOT falsely claim KILL ALL');
  subBv.show({ type: 'hit', i: 0, s: 1, n: 1 });
  assert.equal(remoteB.enemies[0].slim, false, 'teammate hit clears svelte.slim via U9 subclass hook');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'after teammate peels svelte.slim, println (6 dmg) spots KILL ALL');
  coopState.bv = remoteBv;

  // 5) Per-seat `vuln` incoming damage + `t_freeze` saving vuln ally + Tank cover surplus!
  remoteBv.many = true;
  remoteBv.classes = ['priest', 'ferris', 'tank'];
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 18, maxHp: 78, block: 0, st: { vuln: 2 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 90, id: 'println', cost: 1, playable: true },
      { uid: 91, id: 'dk_tape', cost: 1, playable: true, wear: 3 },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_tape', 'per-seat vuln calc (14*1.5=21 >= 18 HP) lets wear skill dk_tape save dying vuln Ferris');
  assert.equal(ch.giveAlly, true, 'gifts dk_tape directly to dying vuln Ferris Seat 1');
  assert.equal(ch.toSeat, 1, 'targets vuln Ferris Seat 1');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels vuln-ally emergency shield gift as SAVE ALLY');

  // `t_freeze` plays when vuln teammate faces lethal even if own `incomingDmg` is only 10 (< 12) and own `needBlock` is 0!
  remoteB.base = {
    ...remoteB.base,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 14, maxHp: 78, block: 0, st: { vuln: 2 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 92, id: 't_freeze', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 't_freeze', 'plays t_freeze to save vuln teammate (10*1.5=15 >= 14 HP) even when own incoming is 10');

  // Tank Cover Surplus: when Tank Seat 2 has `cover: 1`, `block: 50`, `ended: true` vs 14 dmg, Ferris Seat 0 plays `println` instead of wasting energy on `borrowck`!
  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    player: { hp: 50, maxHp: 78, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 60, maxHp: 62, block: 14, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 50, st: { cover: 1 }, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 14, times: 1 } }],
    hand: [
      { uid: 93, id: 'println', cost: 1, playable: true },
      { uid: 94, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'println', 'attacks instead of over-blocking when covering Tank teammate has 36 surplus shield');

  // 6) Card-skip fixes: sole `dk_reboot+`, `p_canary` when mates ended, `dk_torch`/`dk_strobe` for un-ended teammates, `inj_err` on buff turn, & `seats` in `buildRemoteStateSig`!
  remoteB.base = {
    ...remoteB.base,
    energy: 0,
    draw: 8,
    discard: 4,
    player: { hp: 60, maxHp: 62, block: 10, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'buff' } }],
    hand: [{ uid: 95, id: 'dk_reboot', up: true, cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_reboot', 'plays 0-cost dk_reboot+ even as the sole card in hand (draws 2 cards)');

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    hand: [{ uid: 96, id: 'p_canary', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'p_canary', 'plays p_canary even when all teammates ended turn (macro persists to next turn)');
  assert.equal(ch.toSeat, 1, 'targets Ferris Seat 1 over Tank Seat 2 for persistent p_canary macro');

  remoteBv.run.dark = { slay: false, light: 60 };
  remoteB.base = {
    ...remoteB.base,
    energy: 0,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: false, out: false },
      { hp: 78, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: true, out: false },
    ],
    hand: [{ uid: 97, id: 'dk_torch', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_torch', 'plays 0-cost dk_torch at 0E in Co-op when un-ended teammate can exploit 1.5x vuln');

  remoteB.base = {
    ...remoteB.base,
    hand: [{ uid: 98, id: 'dk_strobe', cost: 0, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'dk_strobe', 'plays 0-cost dk_strobe at 0E in Co-op when un-ended teammate can exploit AoE 1.5x vuln');
  remoteBv.run.dark = null;

  remoteB.base = {
    ...remoteB.base,
    energy: 1,
    hand: [{ uid: 99, id: 'inj_err', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'inj_err', 'plays multi-turn inj_err on healthy boss non-attacking turn');

  // Teammate drops `down: true` AFTER we already un-ended once on same hand/energy/enemies -> `seatSig` triggers new un-end for `p_restore`!
  remoteB.turn = 10;
  remoteBv.ended = true;
  remoteBv.locked = true;
  remoteBv.end = function () { this.endCalls++; this.ended = !this.ended; this.locked = this.ended; };
  remoteB.base = {
    ...remoteB.base,
    turn: 10,
    energy: 2,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 50, maxHp: 78, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    hand: [{ uid: 100, id: 'p_restore', cost: 2, playable: true }],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'un-ends once when teammate has missing HP for p_restore');
  remoteBv.ended = true;
  remoteBv.locked = true;
  assert.equal(coopApi.stepAutoBattle(), false, 'same seat+hand state blocked by lastUnendSig');
  remoteB.base = {
    ...remoteB.base,
    seats: [
      { hp: 60, maxHp: 62, block: 10, st: {}, down: false, ended: true, out: false },
      { hp: 0, maxHp: 78, block: 0, st: {}, down: true, ended: true, out: false },
      { hp: 90, maxHp: 92, block: 0, st: {}, down: false, ended: false, out: false },
    ],
  };
  assert.equal(coopApi.getBattleHint().type, 'unend', 'seatSig change when teammate falls down allows un-ending again to revive');
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteBv.end = prevEndFn;

  // 8) Class-aware Co-op Deck Advisor (`ferris` multi-hit +2/hit, `tank` removes `println` & loves `bodhi`, `badge` team vuln)
  const upCoop = coopApi.evaluatePicks('upgrade', [{ id: 'p_ward' }, { id: 'p_power' }, { id: 'p_review' }]);
  assert.ok(upCoop.results[0].tag.includes('Block'), 'recognizes p_ward +mb block upgrade');
  assert.ok(upCoop.results[1].tag.includes('Energy'), 'recognizes p_power +me energy upgrade');
  assert.ok(upCoop.results[2].tag.includes('Ally Atk') || upCoop.results[2].tag.includes('Dmg'), 'recognizes p_review +boost upgrade');

  coopState.run.cls = 'ferris';
  const ferrisPick = coopApi.evaluatePicks('card', [{ id: 'iter' }, { id: 'println' }]);
  assert.ok(ferrisPick.results[0].reasons.includes('Ferris +2/Hit'), 'boosts multi-hit iter for ferris (+2/hit passive)');

  coopState.run.cls = 'tank';
  coopState.run.deck = [{ id: 'println' }, { id: 'borrowck' }, { id: 't_cover' }, { id: 't_slam' }];
  const tankRelics = coopApi.evaluatePicks('relic', ['bodhi', 'badge']);
  assert.ok(tankRelics.results[0].reasons.includes('Tank Block'), 'boosts passive-block bodhi on Tank class');
  assert.ok(tankRelics.results[1].reasons.includes('Team 1.5x Vuln'), 'boosts badge as Team 1.5x Vuln in co-op');
  const tankRm = coopApi.evaluatePicks('remove', [{ id: 'println' }, { id: 'borrowck' }]);
  assert.equal(tankRm.best.id, 'println', 'recommends Tank removes basic println over borrowck');

  // 7q. Co-op Chapter 3 `RemoteBattle` sync (`liq` outgoing dmg, `landing` spcx revive, `front` claw headline, `check` facts)
  remoteB.turn = 11;
  remoteBv.run.ch = 3;
  remoteBv.run.cls = 'priest';
  remoteBv._chaFront = null;
  remoteBv._chaFacts = 0;
  remoteB.enemies = [{ i: 0, id: 'spcx', def: { revive: () => 20 }, alive: true, hp: 10, landed: false }];
  remoteB.base = {
    ...remoteB.base,
    turn: 11,
    energy: 1,
    lev: { n: 1, on: 0, ok: true },
    player: { hp: 60, maxHp: 62, block: 20, st: { liq: 4 } },
    seats: [{ hp: 60, maxHp: 62, block: 20, st: { liq: 4 }, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'spcx', hp: 10, maxHp: 70, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 101, id: 'println', cost: 1, playable: true }],
  };
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'un-landed Co-op spcx revives via booster so 1st kill is not KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'landing', i: 0 });
  assert.equal(remoteB.enemies[0].landed, true, 'landing event marks Co-op spcx landed=true');
  ch = coopApi.getBattleHint();
  assert.equal(ch.reason, 'KILL ALL', 'Co-op remote.js adds player.st.liq (+4 -> 6+4=10) to spot 10-HP spcx KILL ALL');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'front', key: 'claw' });
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'KILL ALL', 'Co-op front=claw headline halves attack base dmg (6->3, +4 liq = 7 < 10)');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'front', key: null });
  remoteBv.run.ch = 1;
  remoteB.base.lev = null;

  // 7r. Co-op Alameda real-time mirror (`rawB.mirror` / `bv.live` object), seat-owned bets, `mirror.fore`, & Co-op Dash walking guard!
  remoteB.turn = 12;
  remoteBv.run.ch = 3;
  remoteB.rule = { live: true };
  remoteB.enemies = [];
  remoteB.mirror = {
    p: 105,
    her: { side: 1, liq: 95 },
    bets: [
      { side: 1, entry: 100, s: 1 }, // Teammate seat 1's winning bet (NOT ours!)
      { side: -1, entry: 100, s: 0 }, // Our seat 0's losing bet
    ],
    mode: { key: 'make', dir: 1 },
    fx: { news: 5 },
    fore: [[1, 94]],
    ahead(bt) { return (this.p - bt.entry) * bt.side > 0; },
  };
  remoteBv.live = { on: false, walking: false, L: remoteB.mirror };
  remoteB.base = {
    ...remoteB.base,
    turn: 12,
    energy: 2,
    enemies: [],
    hand: [
      { uid: 102, id: 'tr_take', cost: 0, playable: true },
      { uid: 103, id: 'tr_up', cost: 1, playable: true },
      { uid: 104, id: 'tr_down', cost: 1, playable: true },
    ],
  };
  assert.equal(coopApi.getBattleHint(), null, 'Co-op Alameda waits while bv.live.on is false (intro cutscene)');
  remoteBv.live = { on: true, walking: true, L: remoteB.mirror };
  assert.equal(coopApi.getBattleHint(), null, 'Co-op Dash/Live waits while bv.live.walking is true');
  remoteBv.live = { on: true, walking: false, L: remoteB.mirror };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'tr_down', 'Co-op Alameda ignores teammate winning bet for tr_take and follows mirror.fore (105->94) for tr_down');
  remoteB.mirror.bets = [{ side: 1, entry: 100, s: 0 }];
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'tr_take', 'Co-op Alameda fires tr_take immediately when own seat-0 bet is winning with 0 enemies');
  assert.equal(ch.reason, 'TAKE PROFIT', 'labels Co-op Alameda cashout as TAKE PROFIT');
  remoteB.mirror = null;
  remoteB.rule = {};
  remoteBv.live = true;
  remoteBv.run.ch = 1;

  // 7s. Per-seat Ch3 `margin` (2x dmg) incoming calculation + `seatSig` un-end when ally pulls lever!
  remoteB.turn = 13;
  remoteBv.run.ch = 3;
  remoteBv.many = true;
  remoteBv.ended = false;
  remoteBv.locked = false;
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 13,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 20, st: {} },
    seats: [
      { hp: 60, maxHp: 62, block: 20, st: {}, down: false, ended: false, out: false },
      { hp: 18, maxHp: 78, block: 0, st: { margin: 1 }, down: false, ended: false, out: false },
      { hp: 90, maxHp: 92, block: 30, st: {}, down: false, ended: true, out: false },
    ],
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [
      { uid: 105, id: 'println', cost: 1, playable: true },
      { uid: 106, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'borrowck', 'per-seat Ch3 margin (10*2=20 >= 18 HP) triggers shield gift to levered ally');
  assert.equal(ch.giveAlly, true, 'gifts borrowck directly to levered Seat 1');
  assert.equal(ch.toSeat, 1, 'targets levered Seat 1');
  assert.equal(ch.reason, 'SAVE ALLY', 'labels levered-ally emergency save as SAVE ALLY');
  remoteBv.run.ch = 1;

  // 7t. Chapter 3 Hard Mode (`ops`) Co-op adapter: disables Ch3 lever scaling (`adapted.ch3 === false`),
  //     handles `card.urge` FTT card as `BUY FTT` (`targetIdx: -1`), and tracks `bv._chaHitsTurn` for `op_four` 3x & `op_chain`!
  coopCards.op_chain = { id: 'op_chain', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 5 }, up: { dmg: 7 } };
  remoteBv.run.ch = 3;
  remoteBv.run.ops = { deaths: 0 };
  remoteBv._chaHitsTurn = 3;
  remoteB.turn = 14;
  remoteB.base = {
    ...remoteB.base,
    turn: 14,
    energy: 1,
    lev: null,
    player: { hp: 50, maxHp: 62, block: 0, st: { four: 4 } },
    seats: [{ hp: 50, maxHp: 62, block: 0, st: { four: 4 }, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'faith', hp: 80, maxHp: 80, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 107, id: 'op_chain', cost: 1, playable: true }],
  };
  const opsAdapted = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3);
  assert.equal(opsAdapted.ch3, false, 'Co-op ops mode disables Ch3 lever scaling (adapted.ch3 === false)');
  assert.equal(opsAdapted.outgoing(10), 30, 'Co-op ops adapter applies op_four 3x multiplier when _chaHitsTurn + 1 === four');
  assert.equal(opsAdapted.nums(opsAdapted.hand[0]).times, 4, 'Co-op ops adapter scales op_chain times = 1 + _chaHitsTurn');
  remoteB.base.hand = [{ uid: 108, id: 'op_chain', cost: 0, urge: 1, playable: true }];
  remoteB.base.energy = 0;
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'op_chain', 'Co-op ops battle plays remaining 0E FTT urge card before endTurn');
  assert.equal(ch.reason, 'BUY FTT', 'Co-op ops labels FTT urge play as BUY FTT');
  assert.equal(ch.targetIdx, -1, 'Co-op ops FTT urge play targets self (-1)');

  // Co-op 3-player `sniper` flinch threshold scales via `heads(12, 0.5) = 24`: single 18-dmg `op_heavy` does NOT falsely label `FLINCH SNIPER`!
  coopCards.op_heavy = { id: 'op_heavy', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 18 }, up: { dmg: 24 } };
  remoteB.base = {
    ...remoteB.base,
    turn: 15,
    energy: 2,
    lev: null,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
      { hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'sniper', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, key: 'shot', intent: { kind: 'atk', dmg: 24, times: 1 } }],
    hand: [{ uid: 109, id: 'op_heavy', cost: 2, playable: true }],
  };
  remoteB.enemies = [{ i: 0, id: 'sniper', def: { moves: { shot: { name: '狙击' } } }, alive: true, hp: 50, key: 'shot', took: 0 }];
  ch = coopApi.getBattleHint();
  assert.notEqual(ch.reason, 'FLINCH SNIPER', 'Co-op 3-player sniper requires 24 dmg (heads(12, 0.5)), so 18-dmg op_heavy does NOT falsely claim FLINCH SNIPER');

  // V12 `EV.round()` resets `flags.hits = flags.again = 0` on every turn/beat (including realtime `dash`),
  // and Co-op `op_order` kill sets `adapted.flags.again = 1` for the rest of that turn!
  remoteBv._chaHitsTurn = 3;
  remoteB.rule = { dash: true };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 16 } });
  assert.equal(remoteBv._chaHitsTurn, 0, 'V12 realtime dash turn event resets bv._chaHitsTurn to 0');
  remoteB.rule = {};
  remoteB.turn = 17;
  remoteB.base.turn = 17;
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', id: 'op_order', kind: 'attack', uid: 201, snap: { turn: 17 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'die', i: 0, snap: { turn: 17 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 201, snap: { turn: 17 } });
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).flags.again, 1, 'Co-op op_order kill marks flags.again=1 for current turn');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 18 } });
  remoteB.turn = 18;
  remoteB.base.turn = 18;
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).flags.again, 0, 'Next turn resets Co-op flags.again back to 0');

  // Co-op `mysql` `scan` tracking via `hooks.js` (`hit` accumulates, >=26 cuts to -999, `s1` resets to 0)!
  remoteB.enemies = [{ i: 0, id: 'mysql', def: { moves: { s1: { name: '全表扫描' }, cut: { name: '连接中断' } } }, alive: true, hp: 70, scan: 0 }];
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 0, n: 18 });
  assert.equal(remoteB.enemies[0].scan, 18, 'Co-op mysql hit event accumulates foe.scan');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 0, n: 10 });
  assert.equal(remoteB.enemies[0].scan, -999, 'Co-op mysql scan >= 26 marks cut (-999)');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 19, enemies: [{ i: 0, intent: { name: '全表扫描' } }] } });
  assert.equal(remoteB.enemies[0].scan, 0, 'Co-op mysql s1 intent resets foe.scan back to 0');

  // Co-op Ch3 `whitepaper` (`flags.paper`), `fc_seen` (`flags.seen`), `adblock` (`flags.blocked`), and draw/discard fake & junk tracking (`fc_retract`, `gc`)!
  coopCards.fc_seen = { id: 'fc_seen', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'check', kw: [], n: { block: 6 }, up: { block: 10 } };
  coopCards.fc_retract = { id: 'fc_retract', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'check', kw: ['exhaust'], n: {}, up: { cost: 0 } };
  coopCards.fn_zero = { id: 'fn_zero', ch: 3, fake: true, type: 'skill', target: 'self', cost: 1, rarity: 'fake', school: 'fake', kw: ['exhaust'], n: { hurt: 4 } };
  coopCards.leakmem = { id: 'leakmem', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} };
  delete remoteBv.run.ops;
  remoteBv.run.ch = 3;
  remoteBv.run.relics = ['whitepaper', 'adblock'];
  remoteB.turn = 20;
  remoteB.base = {
    ...remoteB.base,
    turn: 20,
    energy: 2,
    draw: 4,
    discard: 2,
    lev: { n: 1, on: 0, ok: true },
    player: { hp: 60, maxHp: 75, block: 0, st: {} },
    seats: [{ hp: 60, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'stale', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [{ uid: 210, id: 'fc_retract', cost: 1, playable: true }],
  };
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'lever', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', id: 'fc_seen', kind: 'skill', uid: 209, snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'ignored', id: 'fn_zero', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'add', id: 'fn_zero', pile: 'draw', snap: { turn: 20 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'add', id: 'leakmem', pile: 'discard', snap: { turn: 20 } });
  const ch3CoopAd = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3);
  assert.equal(ch3CoopAd.flags.paper, true, 'Co-op lever event marks whitepaper flags.paper=true');
  assert.equal(ch3CoopAd.flags.seen, true, 'Co-op fc_seen play marks flags.seen=true for current turn');
  assert.equal(ch3CoopAd.flags.blocked, true, 'Co-op ignored fake event marks adblock flags.blocked=true for current turn');
  assert.equal(ch3CoopAd.fakeCount, 1, 'Co-op tracks mid-battle added fake news in draw/discard for fc_retract');
  assert.equal(ch3CoopAd.trackedJunkCount, 1, 'Co-op tracks mid-battle added junk in draw/discard for gc');
  // `panicSell` `sold` exhausts a non-junk card (does NOT remove fake news!), whereas `lq_burn` `exhaust` on a fake card DOES decrement fakeCount!
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'sold', uid: 999, snap: { turn: 20 } });
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).fakeCount, 1, 'Co-op panicSell sold event does NOT falsely decrement fakeCount');
  remoteB.base.hand = [{ uid: 210, id: 'fc_retract', cost: 1, playable: true }, { uid: 212, id: 'fn_zero', cost: 1, playable: true }];
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'exhaust', uid: 212, snap: { turn: 20 } });
  remoteB.base.hand = [{ uid: 210, id: 'fc_retract', cost: 1, playable: true }];
  assert.equal(adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3).fakeCount, 0, 'Co-op exhaust event on fake card decrements fakeCount accurately');
  // Restore 1 fake in draw for the fc_retract play check below
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'add', id: 'fn_zero', pile: 'draw', snap: { turn: 20 } });

  // Co-op `hotlist.hurt` & `crop.quote` tracking through `hooks.js` + `adaptBattle` + 3-player `heads(30, 0.9)` hotlist threshold!
  remoteB.enemies = [
    { i: 0, id: 'hotlist', def: {}, alive: true, hp: 200, hurt: 0 },
    { i: 1, id: 'crop', def: {}, alive: true, hp: 50, quote: 0 },
  ];
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 0, n: 18 });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'hit', i: 1, n: 14 });
  remoteB.base.enemies = [
    { i: 0, id: 'hotlist', hp: 182, maxHp: 210, block: 0, st: { rank: 1 }, alive: true, intent: { kind: 'atk', dmg: 38, times: 1 } },
    { i: 1, id: 'crop', hp: 36, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 11, times: 1 } },
  ];
  const ch3TrackAd = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 3);
  assert.equal(ch3TrackAd.enemies[0].hurt, 18, 'Co-op tracks & adapts hotlist.hurt on hit');
  assert.equal(ch3TrackAd.enemies[1].quote, 14, 'Co-op tracks & adapts crop.quote on hit');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 20 } });
  assert.equal(remoteB.enemies[0].hurt, 0, 'Co-op turn event resets hotlist.hurt to 0');
  assert.equal(remoteB.enemies[1].quote, 0, 'Co-op turn event resets crop.quote to 0');
  // Co-op 3-player `hotlist` requires `heads(30, 0.9) = 84` HP dmg (NOT 30!), so 2x 18-dmg attacks (36) do NOT falsely claim `interrupt:hotlist`!
  remoteB.base.seats = [
    { hp: 50, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false },
    { hp: 50, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false },
    { hp: 50, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false },
  ];
  remoteB.base.energy = 2;
  remoteB.base.hand = [
    { uid: 213, id: 'borrowck', cost: 1, playable: true },
    { uid: 214, id: 'move_heavy', cost: 1, playable: true },
    { uid: 215, id: 'move_heavy', cost: 1, playable: true },
  ];
  coopCards.move_heavy = { id: 'move_heavy', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: ['move'], n: { dmg: 17 } };
  ch = coopApi.getBattleHint({ debug: true });
  assert.equal(ch.trace?.planner, null, 'Co-op 3-player hotlist scales threshold to 84 (heads(30, 0.9)), so 34 dmg does NOT falsely claim interrupt:hotlist');
  remoteB.base.seats = [{ hp: 60, maxHp: 75, block: 0, st: {}, down: false, ended: false, out: false }];
  remoteB.base.hand = [{ uid: 210, id: 'fc_retract', cost: 1, playable: true }];

  // Restore single stale enemy for fc_retract / gc assertions below
  remoteB.enemies = [{ i: 0, id: 'stale', def: {}, alive: true, hp: 50 }];
  remoteB.base.enemies = [{ i: 0, id: 'stale', hp: 50, maxHp: 50, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }];

  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'fc_retract', 'Co-op plays fc_retract when fake news was added to draw pile even with 0 fakes in hand');
  remoteB.base.hand = [{ uid: 211, id: 'gc', cost: 1, playable: true }];
  ch = coopApi.getBattleHint();
  assert.equal(ch.cardId, 'gc', 'Co-op plays gc when mid-battle leakmem was added to discard even with 0 junk in hand');
  remoteBv.run.relics = [];
  remoteBv._chaWhitepaperUsed = false;
  remoteBv._chaSeenTurn = null;
  remoteBv._chaAdblockTurn = null;
  remoteBv._chaFakeCount = 0;
  remoteBv._chaJunkCount = 0;

  // Co-op real-time dash (`rule.dash` + `jV` enemy `cd` sync): preserves `baseEnemy.cd` through `adaptBattle` and focuses soonest attacker!
  remoteB.rule = { dash: true, run: { hand: 5 } };
  remoteB.enemies = [
    { i: 0, id: 'guard', alive: true, hp: 20, cd: 9.0, cd0: 11.0, def: {} },
    { i: 1, id: 'guard', alive: true, hp: 20, cd: 1.1, cd0: 11.0, def: {} },
  ];
  remoteB.base = {
    ...remoteB.base,
    turn: 21,
    energy: 1,
    player: { hp: 50, maxHp: 62, block: 0, st: {} },
    seats: [{ hp: 50, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [
      { i: 0, id: 'guard', hp: 20, maxHp: 20, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } },
      { i: 1, id: 'guard', hp: 20, maxHp: 20, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } },
    ],
    hand: [{ uid: 215, id: 'println', cost: 1, playable: true }],
  };
  const dashCoopAd = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 0);
  assert.equal(dashCoopAd.enemies[1].cd, 1.1, 'Co-op adaptBattle preserves live jV enemy countdown cd');
  ch = coopApi.getBattleHint();
  assert.equal(ch.targetIdx, 1, 'Co-op real-time dash targets soonest-attacking enemy (cd=1.1s) over slower enemy (cd=9.0s)');
  remoteB.rule = {};

  // V11-V13 Co-op (`kK.start()` sets `bv.begun = true`, `bv.live = undefined` for ALL turn-based Co-op incl. Original Dark Mode `dark0`!):
  coopCards.dk0_water = { id: 'dk0_water', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', dark: true, raw: true, kw: [], n: { block: 5 }, up: { block: 8 } };
  coopCards.dk0_smack = { id: 'dk0_smack', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', dark: true, raw: true, kw: [], n: { dmg: 4, vuln: 1 }, up: { dmg: 6, vuln: 2 } };
  coopCards.dk0_baidu = { id: 'dk0_baidu', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', dark: true, raw: true, kw: [], n: { dmg: 6 }, up: { dmg: 9 } };
  coopCards.cargo_run = { id: 'cargo_run', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 5, draw: 1 }, up: { dmg: 8, draw: 1 } };
  remoteBv.live = undefined;
  remoteBv.begun = false;
  remoteBv.run.dark = { raw: true, light: 80 };
  remoteBv.run.cls = 'ferris';
  remoteB.enemies = [{ i: 0, id: 'zb_cite', alive: true, hp: 77, def: { zombie: true } }];
  remoteB.base = {
    ...remoteB.base,
    turn: 22,
    energy: 3,
    player: { hp: 78, maxHp: 78, block: 0, st: { rule_atk: 1 } },
    seats: [
      { hp: 78, maxHp: 78, block: 0, st: { rule_atk: 1 }, down: false, ended: false, out: false },
      { hp: 92, maxHp: 92, block: 0, st: { rule_atk: 1 }, down: false, ended: false, out: false },
    ],
    enemies: [{ i: 0, id: 'zb_cite', hp: 77, maxHp: 77, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 6, times: 1 } }],
    hand: [
      { uid: 220, id: 'dk0_water', cost: 1, playable: true },
      { uid: 221, id: 'dk0_smack', cost: 1, playable: true },
      { uid: 222, id: 'dk0_baidu', cost: 1, playable: true },
      { uid: 223, id: 'cargo_run', cost: 1, playable: true },
    ],
  };
  assert.equal(coopApi.getBattleHint(), null, 'V11-V13 Co-op waits while bv.begun is false and bv.live is undefined');
  assert.equal(coopApi.stepAutoBattle(), false, 'V11-V13 Co-op Auto Battle waits before bv.begun is true');
  remoteBv.begun = true;
  ch = coopApi.getBattleHint();
  assert.equal(ch?.type, 'play', 'V11-V13 turn-based Co-op (dark0) Play Advisor activates once bv.begun=true even with bv.live=undefined');
  assert.equal(ch?.cardId, 'dk0_smack', 'dark0 Co-op prioritizes dk0_smack to apply anti-revive vuln on zb_cite');
  assert.equal(coopApi.stepAutoBattle(), true, 'V11-V13 turn-based Co-op (dark0) Auto Battle executes card play once bv.begun=true');
  assert.equal(sentNet.at(-1).uid, 221, 'sent WebSocket play for dk0_smack uid=221');

  // V11-V13 real-time Co-op (`bv.live` object with `on` / `walking`): still pauses during `walking` or `!on` even when `bv.begun = true`!
  remoteBv.live = { on: true, walking: true };
  assert.equal(coopApi.getBattleHint(), null, 'real-time Co-op still pauses while bv.live.walking=true even if bv.begun=true');
  remoteBv.live = { on: true, walking: false };
  assert.equal(coopApi.getBattleHint()?.type, 'play', 'real-time Co-op resumes when bv.live.on=true && !bv.live.walking');

  remoteBv.live = true;
  remoteBv.begun = undefined;
  delete remoteBv.run.dark;
  delete remoteBv.run.ops;
  remoteBv.run.ch = 1;
  remoteBv._chaHitsTurn = 0;

  // Co-op Vending Machine (`MODALS` & `STATE.wv.hooks.stock()`): resolves A1-A5 cards + exact B1-B4 prices/poor even when `world.s.stock` is undefined!
  const coopVendStock = {
    rate: 1,
    upgraded: 0,
    removed: 2,
    cards: [
      { id: 't_rock', up: false, price: 68, sold: false },
      { id: 't_keep', up: false, price: 74, sold: false },
      { id: 't_freeze', up: false, price: 123, sold: false },
    ],
    relics: [null, 'ssd'],
  };
  coopState.run.gold = 100;
  coopState.wv = { hooks: { stock: () => coopVendStock } };
  let vendStock = coopApi.getShopStock();
  assert.equal(vendStock?.slots?.A1?.id, 't_rock', 'Co-op getShopStock reads A1 card via wv.hooks.stock() when world.s.stock is absent');
  assert.equal(vendStock?.slots?.A3?.poor, true, 'Co-op getShopStock marks 123G A3 card as poor at 100G');
  assert.equal(vendStock?.slots?.B4?.price, 100, 'Co-op getShopStock calculates exact B4 remove price (50 + 2*25 = 100)');

  // Co-op Ch3 Lab Vending (`STATE.wv === null`): reads live `props.stock` directly from open Vue `MODALS` stack!
  coopState.wv = null;
  coopModals.push({ view: { __name: 'Vending' }, props: { stock: coopVendStock } });
  vendStock = coopApi.getShopStock();
  assert.equal(vendStock?.slots?.A2?.id, 't_keep', 'Co-op Ch3 Lab Vending reads live stock from MODALS even when wv is null');
  const mkVendBtn = lbl => ({ disabled: false, getAttribute: k => (k === 'aria-label' ? lbl : null) });
  const vendModalEl = {
    hidden: false,
    style: {},
    classList: { contains: c => c === 'vend' },
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === 'button.hot:not(.key)'
        ? [mkVendBtn('A1 '), mkVendBtn('A2 '), mkVendBtn('A3 '), mkVendBtn('B2 SSD'), mkVendBtn('B3 Code Review'), mkVendBtn('B4 git rm')]
        : [],
  };
  const vendScan = scanActiveChoices(
    { querySelectorAll: sel => (sel === '.modal' ? [vendModalEl] : []) },
    new Map([['SSD', 'ssd']]),
    vendStock
  );
  assert.deepEqual(
    vendScan?.entries.map(e => `${e.kind}:${e.id}:${e.price}:${e.poor ? 1 : 0}`),
    ['card:t_rock:68:0', 'card:t_keep:74:0', 'card:t_freeze:123:1', 'relic:ssd:0:0', 'service:shop_upgrade:55:0', 'service:shop_remove:100:0'],
    'Co-op Vending scanActiveChoices resolves ALL Row A cards and Row B relics/services with exact prices & poor flags'
  );
  coopModals.length = 0;

  // V14 Co-op HTML `<b class="up">N</b>` parsing on `t_retry`, `x_fool`, `st_hodl` + live beat `keyed`/`usb` reset!
  coopCards.st_hodl = { id: 'st_hodl', ch: 3, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'stake', kw: ['stay'], n: { block: 6, grow: 3 }, up: { block: 8, grow: 4 } };
  remoteB.turn = 26;
  remoteB.rule = {};
  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 26 }];
  remoteB.base = {
    ...remoteB.base,
    turn: 26,
    energy: 1,
    player: { hp: 60, maxHp: 62, block: 0, st: {} },
    seats: [{ hp: 60, maxHp: 62, block: 0, st: {}, down: false, ended: false, out: false }],
    enemies: [{ i: 0, id: 'e0', hp: 26, maxHp: 60, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 18, times: 1 } }],
    hand: [
      { uid: 230, id: 'println', cost: 1, playable: true },
      { uid: 231, id: 't_retry', cost: 1, playable: true, text: '造成 <b class="up">28</b> 点伤害。' },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 't_retry', 'parses V14 <b class="up">28</b> on t_retry in Co-op to spot lethal');
  assert.equal(ch?.reason, 'KILL ALL', 'labels class="up" lethal t_retry as KILL ALL');

  remoteB.enemies = [{ i: 0, id: 'e0', def: {}, alive: true, hp: 90 }];
  remoteB.base = {
    ...remoteB.base,
    enemies: [{ i: 0, id: 'e0', hp: 90, maxHp: 90, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 20, times: 1 } }],
    hand: [
      { uid: 232, id: 'borrowck', cost: 1, playable: true },
      { uid: 233, id: 'x_fool', cost: 1, playable: true, text: '获得 <b class="up">19</b> 点护盾。' },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 'x_fool', 'parses V14 <b class="up">19</b> block on x_fool over 5-block borrowck');

  remoteBv.run.ch = 3;
  remoteB.base = {
    ...remoteB.base,
    lev: { n: 1, on: 0, ok: true },
    hand: [
      { uid: 234, id: 'borrowck', cost: 1, playable: true },
      { uid: 235, id: 'st_hodl', cost: 1, playable: true, text: '获得 <b class="up">24</b> 点护盾。' },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 'st_hodl', 'parses V14 <b class="up">24</b> block on st_hodl over 5-block borrowck');
  remoteB.base.lev = null;
  remoteBv.run.ch = 1;

  // Non-ops live beat (`rule.live`) `turn` event resets `_chaKeyed` and `_chaUsbUsed` (matching `AH.round()`)
  remoteB.rule = { live: true };
  remoteBv._chaKeyed = true;
  remoteBv._chaUsbUsed = true;
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 27, enemies: [] } });
  assert.equal(remoteBv._chaKeyed, false, 'resets _chaKeyed on non-ops live beat turn event');
  assert.equal(remoteBv._chaUsbUsed, false, 'resets _chaUsbUsed on non-ops live beat turn event');

  // V15 Co-op Auto-QTE (`ring`, `dots`, `mash`, `team`) via real `bv.quick` controller hook + mid-QTE fallback!
  remoteB.rule = { dash: true, run: { quick: { kinds: { ring: { secs: 1.7, win: 0.2 } } } } };
  remoteBv.me = 0;
  remoteBv.down = false;
  remoteBv.timeup = false;
  remoteBv.quick = { open() {}, end() {}, down() {}, destroy() {} };
  CoopBattleViewProto.prototype.render.call(remoteBv);
  assert.equal(remoteBv.quick._chaHooked, true, 'hooks live bv.quick controller on render');

  coopH.cfg.autoBattle = true;
  const origDocQuery = coopDoc.querySelector;
  let activeQteMap = {};
  coopDoc.querySelector = sel => activeQteMap[sel] || null;
  const mkQteBtn = (extra = {}) => ({ disabled: false, taps: 0, onpointerdown() { this.taps++; }, ...extra });

  // 1) `ring` QTE via `bv.quick.open`: waits before `due - 30`, fires inside ±0.2s center window, ignores teammate `quickEnd`!
  const ringBtn = mkQteBtn();
  activeQteMap = { '#quick button.qte.ring:not(:disabled)': ringBtn };
  remoteBv.quick.open({ id: 101, kind: 'ring', secs: 1.7, who: [0, 1] });
  assert.equal(remoteBv._chaQuick?.id, 101, 'tracks incoming ring QTE targeting local seat via bv.quick.open');
  remoteBv.quick.end({ id: 101, s: 1, ok: true });
  assert.equal(remoteBv._chaQuick?.id, 101, 'teammate solo quickEnd does NOT cancel our pending QTE');
  const ringDue = remoteBv._chaQuick.due;
  assert.equal(coopApi.stepAutoQte(ringDue - 500), 'wait', 'ring QTE waits until optimal timing window');
  assert.equal(ringBtn.taps, 0, 'ring QTE does not click early outside ±0.2s window');
  assert.equal(coopApi.stepAutoQte(ringDue - 15), true, 'ring QTE fires right inside ±0.2s sweet spot');
  assert.equal(ringBtn.taps, 1, 'dispatched pointerdown on ring QTE button');
  assert.equal(remoteBv._chaQuick, null, 'clears _chaQuick after completing ring QTE');

  // 1b) Mid-QTE `ring` fallback using Web Animations timing (`duration = secs*1000 + 260`)
  let animCurTime = 1200;
  const midRingBtn = mkQteBtn({
    querySelector: sel => (sel === 'u' ? { getAnimations: () => [{ currentTime: animCurTime, effect: { getTiming: () => ({ duration: 1960 }) } }] } : null),
  });
  activeQteMap = { '#quick button.qte.ring:not(:disabled)': midRingBtn };
  assert.equal(coopApi.stepAutoQte(), 'wait', 'mid-QTE ring fallback waits while animation currentTime < target - 25');
  assert.equal(midRingBtn.taps, 0, 'mid-QTE ring fallback does not fire early');
  animCurTime = 1690;
  assert.equal(coopApi.stepAutoQte(), true, 'mid-QTE ring fallback fires at exact animation targetMs');
  assert.equal(midRingBtn.taps, 1, 'mid-QTE ring fallback clicked once');

  // 2) `dots` QTE: clicks active `.dot.on` sequentially with 75ms pacing
  const dot1 = mkQteBtn();
  const dot2 = mkQteBtn();
  activeQteMap = { '#quick button.qte.dot.on:not(:disabled)': dot1 };
  remoteBv.quick.open({ id: 102, kind: 'dots', secs: 3.4, n: 4, who: [0] });
  const dotsStart = remoteBv._chaQuick.openedAt;
  assert.equal(coopApi.stepAutoQte(dotsStart + 80), true, 'dots QTE taps active dot 1');
  assert.equal(dot1.taps, 1, 'dot 1 clicked once');
  assert.equal(coopApi.stepAutoQte(dotsStart + 100), 'wait', 'dots QTE respects 75ms tap throttle');
  activeQteMap = { '#quick button.qte.dot.on:not(:disabled)': dot2 };
  assert.equal(coopApi.stepAutoQte(dotsStart + 160), true, 'dots QTE advances to dot 2 after 75ms');
  assert.equal(dot2.taps, 1, 'dot 2 clicked once');

  // 3) `team` / `mash` QTE: taps continuously until `bv.quick.end` clears `_chaQuick`
  const mashBtn = mkQteBtn();
  activeQteMap = { '#quick button.qte.mash:not(:disabled)': mashBtn };
  remoteBv.quick.open({ id: 103, kind: 'team', secs: 5.0, n: 16, who: [0, 1] });
  const mashStart = remoteBv._chaQuick.openedAt;
  assert.equal(coopApi.stepAutoQte(mashStart + 70), true, 'team mash QTE taps button');
  assert.equal(coopApi.stepAutoQte(mashStart + 140), true, 'team mash QTE taps again after 65ms');
  assert.equal(mashBtn.taps, 2, 'mash button tapped twice');
  remoteBv.quick.end({ id: 103, team: true, ok: true });
  assert.equal(remoteBv._chaQuick, null, 'bv.quick.end clears _chaQuick cleanly');

  // 4) Disabled when Auto Battle is OFF, and `bv.quick.down()` clears `_chaQuick`
  coopH.cfg.autoBattle = false;
  remoteBv.quick.open({ id: 104, kind: 'mash', secs: 3.0, n: 10, who: [0] });
  assert.equal(coopApi.stepAutoQte(remoteBv._chaQuick.openedAt + 100), false, 'does not auto-tap QTE when autoBattle is OFF');
  remoteBv.quick.down();
  assert.equal(remoteBv._chaQuick, null, 'bv.quick.down clears _chaQuick');
  coopDoc.querySelector = origDocQuery;
  remoteBv.quick = null;
  remoteB.rule = {};

  // V15 Co-op real-time `bv.live.feed()` tracking + `ready` beat reset + `prod_t_check` normalization!
  remoteB.rule = { dash: true, rush: true };
  remoteB.log = [
    { type: 'play', s: 0, uid: 901, id: 'println', kind: 'attack', snap: { turn: 30 } },
    { type: 'played', s: 0, uid: 901, snap: { turn: 30 } },
    { type: 'wave', walk: true, last: true, snap: { turn: 30 } },
  ];
  remoteBv._chaHitsTurn = 0;
  remoteBv._chaKeyed = false;
  remoteBv._chaWaveLast = false;
  remoteBv._chaLastBeatTurn = 30;
  let feedSpliced = 0;
  const mockLiveObj = {
    on: true,
    walking: false,
    feed() {
      feedSpliced = remoteB.log.splice(0).length;
    },
  };
  remoteBv.live = mockLiveObj;
  CoopBattleViewProto.prototype.render.call(remoteBv);
  assert.equal(mockLiveObj._chaFeedHooked, true, 'hooks bv.live.feed() for real-time Co-op event tracking');
  mockLiveObj.feed();
  assert.equal(feedSpliced, 3, 'live.feed still executes original feed splice');
  assert.equal(remoteBv._chaHitsTurn, 1, 'tracks played attack hits through bv.live.feed() bypassing bv.show()');
  assert.equal(remoteBv._chaPlaysTurn, 1, 'tracks authoritative _chaPlaysTurn on played events through bv.live.feed()');
  assert.equal(remoteBv._chaKeyed, true, 'tracks keyboard first-attack flag through bv.live.feed()');
  assert.equal(remoteBv._chaWaveLast, true, 'tracks last-wave arrival through bv.live.feed()');

  // Verify `adaptBattle` exposes authoritative `playedThisTurn` (works in real-time Co-op & after manual plays!)
  remoteB.base = { ...remoteB.base, turn: 30 };
  const adaptedAfterLivePlay = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 0);
  assert.equal(adaptedAfterLivePlay.playedThisTurn, 1, 'adaptBattle reflects server-confirmed _chaPlaysTurn even when autoPlaysThisTurn is 0');

  // Same-batch `ev.foes` cast before `trackBattleEvent` so freshly spawned wave enemies sync immediately
  let castedFoes = 0;
  remoteB.cast = list => {
    castedFoes += list.length;
    for (const f of list) remoteB.enemies[f.i] = { ...f, alive: true, slim: true, def: {} };
  };
  remoteB.log = [
    { type: 'wave', foes: [{ i: 4, id: 'svelte' }], snap: { turn: 30 } },
    { type: 'hit', i: 4, n: 1, snap: { turn: 30 } },
  ];
  mockLiveObj.feed();
  assert.equal(castedFoes, 1, 'live.feed hook calls idempotent b.cast(ev.foes) before tracking same-batch events');
  assert.equal(remoteB.enemies[4]?.slim, false, 'same-batch hit clears slim on freshly casted svelte foe');
  remoteB.enemies.length = 1;
  delete remoteB.cast;

  // Same-turn `ready` (e.g. `dk_bite` exhaust / free-hand) does NOT wipe `_chaHitsTurn` / `_chaPlaysTurn`,
  // whereas advancing-turn `ready` (`BH.beat()` turn 31) resets `_chaHitsTurn`, `_chaPlaysTurn` & `_chaKeyed`!
  remoteB.log = [{ type: 'ready', snap: { turn: 30 } }];
  mockLiveObj.feed();
  assert.equal(remoteBv._chaHitsTurn, 1, 'same-turn ready event does NOT falsely clear _chaHitsTurn');
  assert.equal(remoteBv._chaPlaysTurn, 1, 'same-turn ready event does NOT falsely clear _chaPlaysTurn');
  remoteB.log = [{ type: 'ready', snap: { turn: 31 } }];
  mockLiveObj.feed();
  assert.equal(remoteBv._chaHitsTurn, 0, 'real-time beat ready (turn 31) resets _chaHitsTurn');
  assert.equal(remoteBv._chaPlaysTurn, 0, 'real-time beat ready (turn 31) resets _chaPlaysTurn');
  assert.equal(remoteBv._chaKeyed, false, 'non-ops real-time beat ready resets _chaKeyed');
  remoteBv.live = true;
  remoteB.log = [];
  remoteB.rule = {};

  // `prod_t_check` (`pic: 't_check'`) in V15 Co-op mainline `prod`: excluded from shield gifting & orders block-builder before `prod_t_check`!
  coopCards.prod_t_check = { id: 'prod_t_check', pic: 't_check', from: 't_check', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'tank', kw: ['exhaust'], n: { draw: 2, block: 4 }, up: { draw: 3, block: 6 } };
  assert.equal(isGiftableBlockCard(coopCards, { id: 'prod_t_check' }), false, 'prod_t_check is NOT treated as a giftable shield card');
  remoteB.base = {
    ...remoteB.base,
    turn: 32,
    energy: 1,
    player: { hp: 70, maxHp: 92, block: 6, st: {} },
    enemies: [{ i: 0, id: 'e0', hp: 80, maxHp: 80, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 12, times: 1 } }],
    hand: [
      { uid: 910, id: 'prod_t_check', cost: 0, playable: true },
      { uid: 911, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 'borrowck', 'builds block to >=10 with borrowck BEFORE playing prod_t_check so prod_t_check draws instead of wasting block');

  // V17 Chapter 4 Co-op (`four`): `adaptBattle` ch4/nums/locks, `trackBattleEvent` (`bp`/`cancel`/`reject`/`play`+`played`/`revive`/`turn`), & `answer`/`buyOut`!
  Object.assign(coopCards, {
    ad_shell: { id: 'ad_shell', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'adb', kw: [], n: { dmg: 7, draw: 1 } },
    ad_logcat: { id: 'ad_logcat', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'adb', kw: [], n: { draw: 3 } },
    ad_unlock: { id: 'ad_unlock', ch: 4, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'adb', kw: [], n: { v: 1 } },
    ad_flash: { id: 'ad_flash', ch: 4, type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'adb', kw: [], n: { dmg: 18 } },
    bl_wall: { id: 'bl_wall', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'filt', kw: [], n: { block: 9, per: 4 } },
    nt_term: { id: 'nt_term', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'nat', kw: [], n: { dmg: 4 } },
    rv_replay: { id: 'rv_replay', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'rev', kw: ['exhaust'], n: {} },
    dirty_perm: { id: 'dirty_perm', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: {} },
    dirty_verify: { id: 'dirty_verify', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: {} },
    dirty_update: { id: 'dirty_update', ch: 4, soft: true, type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'soft', kw: ['unplayable', 'ethereal'], n: {} },
  });
  const sentUi = [];
  remoteB.answer = yes => { sentUi.push(['perm', yes]); };
  remoteB.buyOut = key => {
    if (!remoteB.base.energy || !remoteB.base.player?.st?.[key]) return false;
    sentUi.push(['buy', key]);
    return true;
  };
  remoteBv.run.ch = 4;
  remoteBv.me = 0;
  remoteBv.ended = false;
  remoteBv._chaLastAtk = null;
  remoteB.enemies = [
    { i: 0, id: 'leader', def: { boss: true }, alive: true, hp: 315 },
    { i: 1, id: 'reviewer', def: { boss: true }, alive: true, hp: 224 },
    { i: 2, id: 'preload', def: {}, alive: true, hp: 30 },
  ];
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 33, enemies: [] } });
  // 1) `bl_wall` + `nt_term` nums + `allowEndedProbe` (`perm` / `dirty_verify` locks)
  remoteB.base = {
    ...remoteB.base,
    turn: 33,
    energy: 2,
    player: { hp: 60, maxHp: 75, block: 0, st: { perm: 1 } },
    enemies: [{ i: 0, id: 'leader', hp: 315, maxHp: 315, block: 20, st: { bp: 2, keep: 1 }, alive: true, intent: { kind: 'atk', dmg: 18, times: 1 } }],
    hand: [
      { uid: 950, id: 'bl_wall', cost: 1, playable: false },
      { uid: 951, id: 'nt_term', cost: 1, playable: false },
      { uid: 952, id: 'dirty_verify', cost: 1, playable: false },
    ],
  };
  const adaptedCh4 = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 2, { allowEndedProbe: true });
  assert.equal(adaptedCh4.ch4, true, 'V17 adaptBattle enables ch4 when run.ch === 4');
  assert.equal(adaptedCh4.who(), 0, 'V17 adaptBattle exposes who() returning local seat index');
  assert.equal(adaptedCh4.nums(adaptedCh4.hand[0]).block, 13, 'V17 adaptBattle nums computes bl_wall block (9 + 4*1 junk = 13)');
  assert.equal(adaptedCh4.nums(adaptedCh4.hand[1]).times, 3, 'V17 adaptBattle nums computes nt_term times (1 + 2 plays = 3)');
  assert.equal(adaptedCh4.canPlay(adaptedCh4.hand[0]), false, 'V17 allowEndedProbe respects Ch4 perm lock on skills');
  assert.equal(adaptedCh4.canPlay(adaptedCh4.hand[1]), false, 'V17 allowEndedProbe respects Ch4 dirty_verify lock on attacks');
  assert.equal(adaptedCh4.canPlay(adaptedCh4.hand[2]), true, 'V17 allowEndedProbe still allows playing dirty_verify junk');

  // 2) Leader `bp` + `cancel` tracking in Co-op: teammate seat 1 `bp` leaves seat 0 active; seat 0 `bp` + `cancel` trips seat 0, increments `_chaPlaysTurn`, and does NOT overwrite `lastAtk`!
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'bp', i: 0, s: 1, snap: { turn: 33 } });
  remoteBv._chaPlaysTurn = 1;
  remoteBv._chaPlaysTurnAt = 33;
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    player: { hp: 60, maxHp: 75, block: 0, st: {} },
    hand: [
      { uid: 953, id: 'ad_unlock', cost: 2, playable: true },
      { uid: 954, id: 'dirty_perm', cost: 1, playable: true },
      { uid: 955, id: 'ad_flash', cost: 2, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 'dirty_perm', 'V17 Ch4 Co-op feeds dirty_perm into leader bp slot even after teammate seat 1 triggered bp');
  assert.equal(ch?.reason, 'FEED BP', 'V17 Ch4 Co-op labels leader breakpoint sacrifice FEED BP');

  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 955, id: 'ad_flash', kind: 'attack', s: 0, view: { up: true, temp: false }, snap: { turn: 33 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'bp', i: 0, s: 0, snap: { turn: 33 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'cancel', uid: 955, s: 0, snap: { turn: 33 } });
  assert.equal(remoteB.enemies[0].hitBp[0], true, 'V17 Co-op tracks seat 0 leader hitBp on bp event');
  assert.equal(remoteBv._chaPlaysTurn, 2, 'V17 Co-op cancel event increments _chaPlaysTurn');
  assert.equal(remoteBv._chaLastAtk, null, 'cancelled attack does NOT pollute _chaLastAtk');

  // 3) `play` + `played` sets `_chaLastAtk` and `reviewer.last[0]`; `reject` increments `reviewer.no[0]`; `revive` sets `preload.back = true`!
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 956, id: 'ad_shell', kind: 'attack', s: 0, view: { up: false, temp: false }, snap: { turn: 33 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 956, s: 0, snap: { turn: 33 } });
  assert.deepEqual(remoteBv._chaLastAtk, { id: 'ad_shell', up: false }, 'V17 Co-op commits _chaLastAtk on resolved non-temp attack');
  assert.equal(remoteB.enemies[1].last[0], 'attack', 'V17 Co-op commits reviewer.last[0] = attack on resolved play');
  remoteB.base = {
    ...remoteB.base,
    energy: 3,
    player: { hp: 60, maxHp: 75, block: 0, st: { g_same: 1 } },
    enemies: [{ i: 1, id: 'reviewer', hp: 224, maxHp: 224, block: 0, st: { pride: 2 }, alive: true, intent: { kind: 'atk', dmg: 15, times: 1 } }],
    hand: [
      { uid: 957, id: 'ad_shell', cost: 1, playable: true },
      { uid: 958, id: 'borrowck', cost: 1, playable: true },
    ],
  };
  ch = coopApi.getBattleHint();
  assert.equal(ch?.cardId, 'borrowck', 'V17 Ch4 Co-op obeys reviewer g_same using tracked reviewer.last[0]');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'reject', i: 1, s: 0, rule: 'same', snap: { turn: 33 } });
  assert.equal(remoteB.enemies[1].no[0], 1, 'V17 Co-op tracks reviewer.no[0] on reject event');
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'revive', i: 2, snap: { turn: 33 } });
  assert.equal(remoteB.enemies[2].back, true, 'V17 Co-op tracks preload.back = true on revive event');

  // 4) V17 Ch4 Co-op `RemoteBattle.answer(false)` and `RemoteBattle.buyOut('cage')` via `stepAutoBattle()`!
  coopH.cfg.autoBattle = true;
  remoteB.base = {
    ...remoteB.base,
    turn: 34,
    energy: 2,
    player: { hp: 25, maxHp: 75, block: 0, st: { perm: 1 } },
    enemies: [{ i: 0, id: 'permit', hp: 48, maxHp: 48, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 20, times: 1 } }],
    hand: [{ uid: 959, id: 'borrowck', cost: 1, playable: false }],
  };
  remoteB.enemies = [{ i: 0, id: 'permit', def: {}, alive: true, hp: 48 }];
  sentUi.length = 0;
  assert.equal(coopApi.stepAutoBattle(), true, 'V17 Ch4 Co-op stepAutoBattle answers perm popup');
  assert.deepEqual(sentUi.at(-1), ['perm', false], 'V17 Ch4 Co-op calls remoteB.answer(false)');

  remoteB.base = {
    ...remoteB.base,
    turn: 35,
    energy: 2,
    player: { hp: 60, maxHp: 75, block: 0, st: { cage: 2 } },
    enemies: [{ i: 0, id: 'wall', hp: 70, maxHp: 70, block: 0, st: { shell: 34 }, alive: true, intent: { kind: 'buff' } }],
    hand: [
      { uid: 960, id: 'ad_logcat', cost: 1, playable: true },
      { uid: 961, id: 'dirty_update', cost: 0, playable: false },
      { uid: 962, id: 'dirty_update', cost: 0, playable: false },
      { uid: 963, id: 'dirty_update', cost: 0, playable: false },
      { uid: 964, id: 'dirty_update', cost: 0, playable: false },
      { uid: 965, id: 'dirty_update', cost: 0, playable: false },
    ],
  };
  assert.equal(coopApi.stepAutoBattle(), true, 'V17 Ch4 Co-op stepAutoBattle executes buyOut(cage)');
  assert.deepEqual(sentUi.at(-1), ['buy', 'cage'], 'V17 Ch4 Co-op calls remoteB.buyOut(cage)');

  // Turn reset clears V17 per-seat hitBp/last/no
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'turn', snap: { turn: 36, enemies: [] } });
  assert.deepEqual(remoteB.enemies[0].hitBp, {}, 'V17 Co-op turn resets hitBp to {}');

  // 5) V17 Co-op `usb` false-positive fix (`late:true` `nt_release` & `temp`/`rv_patch` 0-cost cards do NOT consume `usb`) + `#settings`/`#ad4` pause!
  coopCards.nt_release = { id: 'nt_release', ch: 4, type: 'attack', target: 'enemy', cost: 4, late: true, rarity: 'legendary', school: 'nat', kw: [], n: { dmg: 40 } };
  coopCards.rv_patch = { id: 'rv_patch', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'rev', pick: true, kw: [], n: {} };
  remoteBv.run.relics = ['usb'];
  remoteBv._chaUsbUsed = false;
  remoteB.base = {
    ...remoteB.base,
    turn: 36,
    energy: 3,
    player: { hp: 60, maxHp: 75, block: 0, st: {} },
    enemies: [{ i: 0, id: 'overtime', hp: 70, maxHp: 70, block: 0, st: {}, alive: true, intent: { kind: 'atk', dmg: 10, times: 1 } }],
    hand: [{ uid: 970, id: 'nt_release', cost: 4, playable: false }],
  };
  const adaptedLateUsb = adaptBattle({ CARDS: coopCards, STATE: coopState }, remoteBv, remoteB, 0);
  assert.equal(adaptedLateUsb.flags.usb, false, 'holding late:true nt_release (cost 4) does NOT falsely mark Co-op usb as spent');

  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 971, id: 'rv_patch', pick: 972, kind: 'skill', s: 0, view: { cost: 1, up: false, temp: false }, snap: { turn: 36 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 971, s: 0, snap: { turn: 36 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 972, id: 'ad_flash', kind: 'attack', s: 0, view: { cost: 0, up: false, temp: false }, snap: { turn: 36 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 972, s: 0, snap: { turn: 36 } });
  assert.equal(remoteBv._chaUsbUsed, false, 'playing rv_patch-freed 0-cost ad_flash does NOT falsely mark Co-op usb as spent');

  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'play', uid: 973, id: 'ad_flash', kind: 'attack', s: 0, view: { cost: 0, up: false, temp: true }, snap: { turn: 36 } });
  CoopBattleViewProto.prototype.show.call(remoteBv, { type: 'played', uid: 973, s: 0, snap: { turn: 36 } });
  assert.equal(remoteBv._chaUsbUsed, false, 'playing temp free ad_flash (ad_sideload/rv_replay) does NOT falsely mark Co-op usb as spent');

  // V17 fullscreen `#settings` / `#ad4` overlay pauses Auto Battle & Play Advisor
  remoteB.base = { ...remoteB.base, hand: [{ uid: 974, id: 'ad_shell', cost: 1, playable: true }] };
  const prevCoopQs = coopDoc.querySelector;
  coopDoc.querySelector = sel => (sel.includes('#settings') ? { id: 'settings' } : null);
  assert.equal(coopApi.getBattleHint(), null, 'V17 #settings / #ad4 fullscreen overlay pauses Auto Battle & Play Advisor');
  coopDoc.querySelector = prevCoopQs;

  // V18 Co-op Spectator Mode (`ONLINE_STATE.eye`): disables Auto Battle, Play Advisor, and Auto QTE cleanly!
  onlineState.eye = { i: 1, k: 0, busy: false };
  coopH.cfg.autoBattle = true;
  remoteBv._chaQuick = { kind: 'mash', due: Date.now() + 2000, openedAt: Date.now(), lastTapAt: 0 };
  assert.equal(coopApi.getState().isSpectating, true, 'V18 getState() reports isSpectating=true when ONLINE_STATE.eye is active');
  assert.equal(coopApi.getBattleHint(), null, 'V18 spectator mode suppresses Play Advisor hints');
  assert.equal(coopApi.stepAutoBattle(), false, 'V18 spectator mode disables Auto Battle actions');
  assert.equal(coopApi.stepAutoQte(), false, 'V18 spectator mode disables Auto QTE and clears pending QTE state');
  assert.equal(remoteBv._chaQuick, null, 'V18 spectator mode clears _chaQuick on QTE tick');
  onlineState.eye = null;
  assert.equal(coopApi.getState().isSpectating, false, 'getState() restores isSpectating=false when leaving spectator mode');

  remoteBv.run.relics = [];
  coopH.cfg.autoBattle = false;
  remoteBv.run.ch = 1;
  delete remoteB.answer;
  delete remoteB.buyOut;

  // Leaving co-op restores solo mode cleanly
  onlineState.room = null;
  coopState.run = { hp: 62, maxHp: 62, gold: 40, deck: [], relics: [] };
  coopState.bv = null;
  assert.equal(coopApi.getState().isOnline, false, 'returns to solo mode after leaving co-op room');
  coopApi.applySpeed(3);
  assert.equal(coopSpeeds[0], 3, 'restores custom game speed after leaving co-op');

  console.log('  [PASS] all 291 Online Co-op Safe Mode & RemoteBattle AI assertions passed!');
}
}
