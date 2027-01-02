import assert from 'node:assert/strict';

import { attachCrabHookBridge } from '../src/runtime/bridge.js';

export async function run() {
// 3. Functional unit test of modular attachCrabHookBridge
console.log('\n=== 3. Functional Bridge Hooks & Auto-Resume Verification ===');
{
  const storage = new Map();
  const env = {
    doc: { querySelectorAll: () => [] },
    storage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    loc: { reload: () => {} },
  };

  const CARDS = {
    println: { name: 'println!', cost: 1, rarity: 'common', school: 'neutral', up: { dmg: 9 } },
    leakmem: { name: 'Memory Leak', cost: 0, rarity: 'junk', school: 'junk', type: 'junk', up: null },
    fn_key: { name: 'Fake Key', cost: 1, rarity: 'fake', school: 'fake', type: 'skill', fake: true, up: null },
  };
  const RELICS = {
    bodhi: { rarity: 'gift' },
    plush: { rarity: 'common', gain: r => { r.maxHp += 10; r.hp += 10; } },
    ds_harness: { rarity: 'secret' },
    whitepaper: { rarity: 'rare' },
    r4_keycap: { rarity: 'gift', price: 0 },
  };
  const RELIC_TEXT = { bodhi: ['Bodhi'], plush: ['Plush'] };
  const RELIC_TEXT2 = { ds_harness: ['DeepSeek Harness'] };
  const RELIC_TEXT3 = { whitepaper: ['Whitepaper'] };
  const RELIC_TEXT4 = { r4_keycap: ['Esc Keycap'] };
  const CODEX_LIST = ['ferris', 'react', 'cplusplus', 'unsafe'];
  const CODEX_LIST2 = ['wrapper', 'indie', 'agent', 'ultraman'];
  const CODEX_LIST3 = ['tsla', 'alameda', 'chief'];
  const CODEX_LIST4 = ['gradle', 'conductor', 'reviewer', 'leader', 'ceo'];
  const ACH_MAP = { react: ['a', 'b'], end: ['c', 'd'] };
  const ACH_MAP2 = { ch2: ['e', 'f'], unplug: ['g', 'h'] };
  const ACH_MAP3 = { ch3: ['i', 'j'], nolever: ['k', 'l'] };
  const ACH_MAP4 = { ch4: ['q', 'r'], mech: ['s', 't'] };
  const ACH_MAP_OPS = { ops: ['m', 'n'], silent: ['o', 'p'] };
  const GATES = [{ id: 'g1' }, { id: 'g2' }];
  const SPEEDS = [1, 1.8];
  const META = { seen: ['ferris'], achieved: [], wins: 0 };

  class BattleEngine {
    constructor() {
      this.energy = 3; this.maxEnergy = 3; this.turn = 1; this.over = null; this.paused = null;
      this.flags = {}; this.popupCount = 2; this.relics = new Set(); this.debtsAdded = 0; this.sankPct = 0;
      this.babbled = 0; this.craved = 0; this.unmasked = 0; this.waves = []; this.rule = {}; this.rescuedCalls = 0;
      this.shakenCalls = 0; this.freedUi = 0;
      this.player = { hp: 50, maxHp: 75, block: 0, st: { weak: 1, vuln: 2, rule_atk: 1, notab: 1, margin: 1, sunburn: 1, flash: 1, liq: -3 } };
      this.flags = { front: { who: 'mev' } };
      this.enemies = [{ id: 'react', hp: 100, maxHp: 100, alive: true, def: {} }];
      this.hand = [{ uid: 1, id: 'println', up: false, lock: 0 }];
      this.draw_ = [{ uid: 2, id: 'leakmem', up: false }];
      this.discard = []; this.exhaust = [];
    }
    alive() { return this.enemies.filter(e => e.alive && !e.def?.screen); }
    cost(c) { return CARDS[c.id].cost; }
    canPlay() { return !this.run?.dark || this.run.dark.light >= 2; }
    intentView() { return this.run?.dark && this.run.dark.light <= 0 ? { kind: 'unknown' } : { kind: 'atk', dmg: 10 }; }
    play() { this.energy -= 1; if (this.run?.dark) this.run.dark.light = Math.max(0, this.run.dark.light - 5); return true; }
    outgoing(n) { return n; }
    wound(n) { this.player.hp -= n; }
    loseHp(n) { this.player.hp -= n; }
    popups(n) { this.popupCount += n; }
    shake() { this.shakenCalls++; }
    freeUi() { this.freedUi++; for (const k of ['cage', 'gyro', 'fold', 'perm']) delete this.player.st[k]; }
    add(id, _where, _n, extra) { this.hand.push({ uid: 9, id, up: false, ...(extra || {}) }); }
    debt(n = 1) { this.debtsAdded += n; }
    babble(n = 2) { this.babbled += n; }
    crave(n = 1) { this.craved += n; }
    unmask() { this.unmasked++; }
    rescue() { this.rescuedCalls++; this.flags.rescued = true; this.over = 'win'; }
    sink(pct) { this.sankPct += pct; }
    valCheck() { if (this.flags.val && this.flags.val.v <= 0) { this.over = 'win'; } }
    gainBlock(n) { this.player.block += n; }
    draw(n) { for (let i = 0; i < n; i++) this.hand.push({ uid: 10 + i, id: 'println', up: false }); }
    win() { this.over = 'win'; }
    crash() { this.over = 'win'; }
    snap() { return { turn: this.turn }; }
  }
  class BattleView {
    constructor(b) {
      this.b = b; this.redCount = 0; this.renders = 0; this.pumps = 0;
      this.run = null; this.hero = { id: 'hero' }; this.foes = [{ id: 'f0' }];
      this.stg = { scene: { userData: { dark: true } } };
    }
    red() { this.redCount++; }
    render() { this.renders++; }
    pump() { this.pumps++; }
  }
  class World {
    constructor() { this.seen = new Uint8Array(1600); this.lit = false; this.reach = 2; this.s = { x: 1, z: 1, gates: {}, used: { a: 1 }, talked: { b: 1 }, foes: [] }; }
    foesMove() { return { moved: true }; }
    look() {}
    save() { return { x: this.s.x, z: this.s.z }; }
  }
  class WorldView {
    constructor(run, w) {
      this.run = run; this.w = w; this.dark = true; this.slay = false; this.zone = 4;
      this.loop = { ch: 2, dark: true }; this.touches = 0; this.shocks = 0;
      this.stage = { scene: { environmentIntensity: 0.05, background: null } };
    }
    sync() {}
    minimap() {}
    stop() {}
    touch() { this.touches++; }
    shock() { this.shocks++; return true; }
    tick() {
      if (this.mech && this.run) {
        this.run.hp = Math.max(0, this.run.hp - Math.ceil((this.run.maxHp || 60) / 6));
      }
    }
    lightAt() { return 0; }
    nightEnv() { return 0.05; }
    async mount() {}
    torchTick() {
      mockRig.torch.intensity = 150;
      mockRig.lamp.intensity = 4;
    }
  }
  const makeColor = hex => ({
    hex,
    scale: 1,
    setHex(v) { this.hex = v; return this; },
    copy(other) { this.hex = other.hex; this.scale = other.scale; return this; },
    multiplyScalar(s) { this.scale *= s; return this; },
  });
  const mockRig = {
    sun: { intensity: 0 }, sun0: 2.7,
    hemi: { intensity: 0.06 }, hemi0: 0.9,
    lamp: { distance: 3, intensity: 4, position: { y: 1.3 } },
    torch: { intensity: 150 },
    sky: makeColor(0x030405),
    pools: [{ material: { emissive: true, emissiveIntensity: 0, userData: { e0: 1.2 } } }],
    caps: [{ color: makeColor(0xffffff), userData: { c0: makeColor(0xffffff) } }],
  };
  const sceneDarkCalls = [];
  const mockSetSceneDark = (stg, dark) => {
    stg.scene.userData.dark = !!dark;
    sceneDarkCalls.push(!!dark);
  };
  const mockCityTex = { cityTex: true };

  const runObj = { hp: 50, maxHp: 75, gold: 60, relics: [], deck: [{ id: 'println', up: false }, { id: 'leakmem', up: false }] };
  const battle = new BattleEngine();
  battle.run = runObj;
  const bv = new BattleView(battle);
  bv.run = runObj;
  const world = new World();
  const wv = new WorldView(runObj, world);
  const STATE = { run: runObj, bv, world, wv };
  const ENGINE = { fps: 120, shakes: 0, shake() { this.shakes++; }, kick() {}, punch() {} };

  let resumedSteps = [];
  let darkStepDrains = 0;
  const mockSymbols = {
    BattleEngine,
    BattleView,
    World,
    WorldView,
    getWorldRig: () => mockRig,
    WORLD_SKY: [0x3a4350, 0x1c293d, 0x23223a, 0x2e1535, 0x3b2a46],
    WORLD_ENV: [0.62, 1.15, 0.85, 1.3, 0.95],
    citySky: () => mockCityTex,
    setSceneDark: mockSetSceneDark,
    CARDS,
    RELICS,
    RELIC_TEXT,
    RELIC_TEXT2,
    RELIC_TEXT3,
    RELIC_TEXT4,
    CODEX_LIST,
    CODEX_LIST2,
    CODEX_LIST3,
    CODEX_LIST4,
    ACH_MAP,
    ACH_MAP2,
    ACH_MAP3,
    ACH_MAP4,
    ACH_MAP_OPS,
    GATES,
    SPEEDS,
    STATE,
    META,
    ENGINE,
    KEY_SAVE: 'crab-save',
    KEY_SAVE2: 'crab-save-2',
    KEY_SAVE3: 'crab-save-3',
    KEY_SAVE4: 'crab-save-4',
    KEY_LOOP: 'crab-loop',
    KEY_HARD: 'crab-hard',
    KEY_DARK: 'crab-dark',
    KEY_DARK_NG: 'crab-dark-ng',
    KEY_OPS: 'crab-ops',
    KEY_RUSH: 'crab-rush',
    KEY_META: 'crab-meta',
    makeCard: (id, up) => ({ uid: Math.random(), id, up: !!up }),
    addRelic: (run, id) => { if (!run.relics.includes(id)) { run.relics.push(id); RELICS[id].gain?.(run); } },
    addCard: (run, id, up) => run.deck.push({ id, up: !!up }),
    saveMeta: () => {},
    codexCheck: () => {},
    hud: () => {},
    saveRun: () => {},
    adopt: (r, w) => resumedSteps.push(['adopt', r.hp, w.x]),
    title: () => resumedSteps.push(['title']),
    openMap: async () => resumedSteps.push(['openMap']),
    arrive: () => resumedSteps.push(['arrive']),
    audioUnlock: () => resumedSteps.push(['audioUnlock']),
    fightFoe: () => {},
    fightFinalBoss: () => {},
    CH2: {
      resume: async s => resumedSteps.push(['ch2.resume', s.run.hp, s.world.x]),
      hooks: () => ({ battle: ({ foe }) => resumedSteps.push(['ch2.battle', foe.id]) }),
    },
    CH3: {
      resume: async s => resumedSteps.push(['ch3.resume', s.run.hp, s.world.x]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['ch3.battle', foe.id, foe.ids, foe.ai, !!foe.elite]),
        gate: ({ gate }) => resumedSteps.push(['ch3.gate', gate.id]),
      }),
    },
    CH4: {
      resume: async s => resumedSteps.push(['ch4.resume', s.run.hp, s.run.flags?.out, Boolean(s.world?.map?.lists?.FOUNTS)]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['ch4.battle', foe.id, foe.ids, foe.ai, !!foe.elite]),
      }),
    },
    SIDE: {
      rush: {
        resume: async s => resumedSteps.push(['side.rush.resume', s.run.hp, s.run.round]),
      },
    },
    OPS: {
      resume: async s => resumedSteps.push(['ops.resume', s.run.hp, s.world.x, s.run.flags?.purge, s.run.flags?.out]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['ops.battle', foe.id, foe.ids, foe.ai, !!foe.elite]),
      }),
    },
    DARK: {
      resume: async s => resumedSteps.push(['dark.resume', s.run.hp, s.world.x]),
      hooks: () => ({
        battle: ({ foe }) => resumedSteps.push(['dark.battle', foe.id]),
        step: () => { darkStepDrains++; if (runObj.dark) runObj.dark.light = Math.max(0, runObj.dark.light - 1); return false; },
        dig: () => { darkStepDrains++; if (runObj.dark) runObj.dark.light = Math.max(0, runObj.dark.light - 2); },
      }),
    },
  };

  let boundApi = null;
  const mockH = {
    _noAutoLoop: true,
    cfg: { godMode: true, oneShot: false, infEnergy: true, dmgMult: 5, noPopups: true, noJunk: true, freezeFoes: true, infLight: false, noDarkness: false, speedMult: 2.5, noVisualFx: true, autoBattle: false },
    _bind(api) { boundApi = api; },
  };

  attachCrabHookBridge(mockH, mockSymbols, env);
  assert.ok(boundApi, 'bridge bound cleanly');

  // Check battle hooks
  assert.equal(battle.cost({ id: 'println' }), 0, 'infEnergy makes card cost 0');
  assert.equal(battle.outgoing(10), 50, 'dmgMult 5x');
  mockH.cfg.oneShot = true;
  assert.equal(battle.outgoing(10), 99990, 'oneShot 9999x');
  battle.wound(40);
  battle.loseHp(40);
  assert.equal(battle.player.hp, 50, 'godMode blocks wound & loseHp');
  battle.popups(3);
  assert.equal(battle.popupCount, 2, 'noPopups blocks new popups');
  battle.shake();
  assert.equal(battle.shakenCalls, 0, 'noPopups blocks V16 Ch4 gyro shake popup & energy/HP loss');
  // God Mode protects run.hp during Ch4 Mecha real-time boss (`wv.mech` + `wv.tick`)!
  wv.mech = { tick() {} };
  runObj.hp = 10;
  wv.tick();
  assert.equal(runObj.hp, 10, 'godMode protects run.hp from fatal Ch4 Mecha tick damage');
  runObj.hp = 50;
  wv.mech = null;
  battle.add('leakmem');
  assert.equal(battle.hand.length, 1, 'noJunk blocks adding junk');
  battle.add('fn_key');
  assert.equal(battle.hand.length, 1, 'noJunk blocks adding Ch3 fake news cards');
  assert.equal(wv.shock(), undefined, 'godMode blocks Ch3 map Tesla Coil shock');
  assert.equal(wv.shocks, 0, 'original WorldView.prototype.shock suppressed under godMode');
  battle.add('println', 'hand', 1, { temp: true });
  assert.equal(battle.hand.at(-1).temp, true, 'bp.add hook forwards 4th argument { temp: true } for Chapter 2 star_tok/contrib');
  battle.hand.pop();
  battle.debt(2);
  assert.equal(battle.debtsAdded, 0, 'noJunk blocks permanent Chapter 2 debt');
  battle.babble(3);
  assert.equal(battle.babbled, 0, 'noJunk blocks MadIndie babble dk_slop injection');
  battle.crave(2);
  assert.equal(battle.craved, 0, 'noJunk blocks Ch3 Hard Mode faith FTT urge crave');
  battle.sink(10);
  assert.equal(battle.sankPct, 1000, 'oneShot amplifies Chapter 2 ultraman sink to instant bankruptcy');
  ENGINE.shake(1);
  assert.equal(ENGINE.shakes, 0, 'noVisualFx blocks shake');
  bv.red(1);
  assert.equal(bv.redCount, 0, 'noVisualFx blocks red flash');
  assert.equal(world.foesMove([]), null, 'freezeFoes suppresses foesMove');
  assert.equal(SPEEDS[0], 2.5, 'speedMult applied');

  // Check actions
  boundApi.clearPopupsAndDebuffs();
  assert.equal(battle.popupCount, 0, 'clearPopups');
  assert.equal(battle.player.st.weak, undefined, 'clearDebuffs');
  assert.equal(battle.player.st.rule_atk, undefined, 'clearDebuffs clears Chapter 2 cite rules');
  assert.equal(battle.player.st.margin, undefined, 'clearDebuffs clears Ch3 margin');
  assert.equal(battle.player.st.sunburn, undefined, 'clearDebuffs clears Ch3 sunburn');
  assert.equal(battle.player.st.flash, undefined, 'clearDebuffs clears Ch3 flash loan');
  assert.equal(battle.player.st.liq, 0, 'clearDebuffs resets negative Ch3 liq to 0');
  assert.equal(battle.flags.front, null, 'clearDebuffs clears Ch3 MEV front-run lock');
  assert.equal(battle.hand[0].lock, undefined, 'clearDebuffs unlocks deadlock-locked cards');
  assert.equal(battle.unmasked, 1, 'clearDebuffs calls b.unmask() for MadIndie masks & dk_slop');
  assert.equal(boundApi.upgradeAllDeck(), 1, 'upgradeAllDeck');
  assert.equal(boundApi.purgeJunk(), 2, 'purgeJunk removes deck + draw pile junk');
  assert.equal(boundApi.getRelics().find(r => r.id === 'ds_harness')?.name, 'DeepSeek Harness', 'getRelics resolves RELIC_TEXT2 names');
  assert.equal(boundApi.getRelics().find(r => r.id === 'whitepaper')?.name, 'Whitepaper', 'getRelics resolves RELIC_TEXT3 names');
  assert.equal(boundApi.getRelics().find(r => r.id === 'r4_keycap')?.name, 'Esc Keycap', 'getRelics resolves V16 RELIC_TEXT4 names');
  assert.equal(boundApi.unlockAllRelics(), 5, 'unlockAllRelics');
  assert.equal(runObj.maxHp, 85, 'plush relic gain applied');
  runObj.dark = { light: 12 };
  boundApi.fullHeal();
  assert.equal(runObj.dark.light, 100, 'fullHeal refills Dark Mode flashlight to 100%');
  runObj.dark.light = 20;
  boundApi.revealMap();
  assert.equal(world.seen[1599], 1, 'revealMap');
  assert.equal(runObj.dark.light, 100, 'revealMap illuminates Dark Mode flashlight to 100%');
  delete runObj.dark;
  boundApi.unlockGates();
  assert.equal(world.s.gates.g2, 1, 'unlockGates');
  runObj.ch = 3;
  boundApi.unlockGates();
  assert.equal(world.s.gates.chief, 1, 'unlockGates unlocks Ch3 chief gate');
  assert.equal(world.s.gates.tsla, 1, 'unlockGates unlocks Ch3 tsla gate');
  runObj.ch = 4;
  boundApi.unlockGates();
  assert.equal(world.s.gates.gradle, 1, 'unlockGates unlocks Ch4 gradle gate');
  assert.equal(world.s.gates.qr, 1, 'unlockGates unlocks Ch4 qr gate');
  assert.equal(world.s.oaDone, true, 'unlockGates unlocks Ch4 floor-4 elevator via oaDone');
  runObj.ch = 1;
  boundApi.unlockCodex();
  assert.equal(META.seen.length, 16, 'unlockCodex unlocks Ch1, Ch2, Ch3 and V16 Ch4 codex');
  boundApi.unlockAchievements();
  assert.equal(META.achieved.length, 10, 'unlockAchievements unlocks Ch1, Ch2, Ch3, Ch4 & Ops achievements');
  boundApi.unlockEndless();
  assert.ok(META.wins >= 1 && META.loop && META.ch2?.wins >= 1 && META.ch3?.wins >= 1 && META.ch4?.wins >= 1 && META.ops?.wins >= 1 && META.dark?.harness, 'unlockEndless unlocks Ch2, Ch3, Ch4, Ops, Endless, Hard, Dark & NG+');
  // Test Chapter 3 Alameda live battle instantWin
  let liveWon = 0;
  battle.live = { win() { liveWon++; battle.over = 'win'; } };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Chapter 3 Alameda live battle');
  assert.equal(liveWon, 1, 'Alameda b.live.win() triggered cleanly');
  assert.equal(battle.over, 'win', 'Alameda live battle marked win');
  battle.live = null;
  battle.over = null;
  // Test Dark Mode multi-wave evacuation rescue instantWin
  battle.waves = [['zb_wrapper'], ['zb_cite']];
  battle.rule = { rescue: 0.25, horde: true };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Dark Mode multi-wave evacuation');
  assert.equal(battle.waves.length, 0, 'evacuation waves cleared');
  assert.equal(battle.rescuedCalls, 1, 'evacuation rescue() triggered cleanly');
  assert.equal(battle.over, 'win', 'evacuation marked win');
  // Test Chapter 2 ultraman bankruptcy instantWin
  battle.over = null;
  battle.rule = {};
  battle.flags = { val: { v: 500, start: 500, top: 500 } };
  assert.equal(boundApi.instantWin(), true, 'instantWin handles Chapter 2 ultraman valuation bankruptcy');
  assert.equal(battle.flags.val.v, 0, 'ultraman valuation crashed to 0');
  assert.equal(battle.over, 'win', 'battle marked win');
  assert.equal(bv.pumps, 3, 'bv.pump() triggered');

  // Check Dark Mode Infinite Flashlight (`infLight`) & Fullbright (`noDarkness`) live toggle + hooks
  runObj.dark = { light: 0 };
  mockH.cfg.infLight = true;
  assert.equal(battle.canPlay({ id: 'println' }), true, 'infLight tops up light before canPlay check');
  assert.equal(runObj.dark.light, 100, 'infLight restored battery to 100%');
  battle.play();
  assert.equal(runObj.dark.light, 100, 'infLight prevents battle card light drain');
  const dHooks = mockSymbols.DARK.hooks({});
  dHooks.step();
  dHooks.dig();
  assert.equal(darkStepDrains, 0, 'infLight prevents overworld step & dig flashlight drain');
  runObj.dark.light = 15;
  wv.torchTick(1, 0.016);
  assert.equal(runObj.dark.light, 100, 'infLight torchTick keeps battery at 100%');
  assert.equal(world.lit, true, 'infLight keeps world.lit true');
  assert.equal(world.reach, 5, 'infLight keeps world.reach >= 5');

  // Toggle Fullbright (`noDarkness`) ON -> brightens overworld rig, enemies, and battle stage immediately!
  assert.equal(wv.lightAt(5, 5), 0, 'normal Dark Mode hides enemies outside flashlight cone');
  mockH.cfg.noDarkness = true;
  boundApi.syncDarkMode();
  assert.equal(wv.lightAt(5, 5), 1, 'noDarkness illuminates all enemies on overworld (lightAt === 1)');
  assert.equal(wv.nightEnv(), 0.95, 'noDarkness uses daylight WORLD_ENV');
  assert.equal(mockRig.sun.intensity, 2.7, 'noDarkness restores full daylight sun intensity');
  assert.equal(mockRig.hemi.intensity, 0.9, 'noDarkness restores full daylight hemi intensity');
  assert.equal(mockRig.lamp.distance, 9, 'noDarkness restores full player lamp distance');
  assert.equal(mockRig.torch.intensity, 0, 'noDarkness disables narrow yellow torch spotlight glare');
  assert.equal(mockRig.pools[0].material.emissiveIntensity, 1.2, 'noDarkness restores pool emissives');
  assert.equal(wv.stage.scene.background, mockCityTex, 'noDarkness restores Chapter 2 bright city skyline backdrop');
  assert.equal(bv.stg.scene.userData.dark, false, 'noDarkness disables Dark Mode battle scene dimming via setSceneDark');
  wv.torchTick(1, 0.016);
  assert.equal(mockRig.torch.intensity, 0, 'noDarkness keeps torch glare off every frame in torchTick');

  // Toggle Fullbright (`noDarkness`) OFF -> cleanly restores authentic Dark Mode lighting on overworld & battle!
  mockH.cfg.noDarkness = false;
  boundApi.syncDarkMode();
  assert.equal(mockRig.sun.intensity, 0, 'turning noDarkness OFF restores dark sun = 0');
  assert.equal(mockRig.hemi.intensity, 0.06, 'turning noDarkness OFF restores dark hemi = 0.06');
  assert.equal(mockRig.lamp.distance, 3, 'turning noDarkness OFF restores dark lamp distance = 3');
  assert.equal(mockRig.sky.hex, 0x030405, 'turning noDarkness OFF restores dark sky');
  assert.equal(bv.stg.scene.userData.dark, true, 'turning noDarkness OFF restores battle scene darkness via setSceneDark');
  mockH.cfg.infLight = false;
  delete runObj.dark;

  // Check Dark Mode & Chapter 3 boss trigger routing
  STATE.bv = null;
  runObj.dark = { light: 80 };
  assert.equal(boundApi.fightBoss('madindie'), true, 'fightBoss launches Dark Mode boss via DARK.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['dark.battle', 'madindie'], 'DARK.hooks.battle invoked for madindie');
  delete runObj.dark;
  assert.equal(boundApi.fightBoss('tsla'), true, 'fightBoss launches Chapter 3 boss via CH3.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ch3.battle', 'tsla', ['tsla', 'spcx'], 'boss', false], 'CH3.hooks.battle invoked for tsla+spcx');
  assert.equal(boundApi.fightBoss('alameda'), true, 'fightBoss launches Alameda FTX Lab via CH3.hooks.gate');
  assert.deepEqual(resumedSteps.at(-1), ['ch3.gate', 'hall'], 'CH3.hooks.gate(hall) invoked for alameda');
  // Chapter 4 bosses (`gradle`, `frontend`, `mech`)
  assert.equal(boundApi.fightBoss('gradle'), true, 'fightBoss launches Ch4 gradle via CH4.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ch4.battle', 'gradle', ['gradle'], 'boss', false], 'CH4.hooks.battle invoked for gradle');
  assert.equal(boundApi.fightBoss('frontend'), true, 'fightBoss launches Ch4 Senior Frontend minigame via CH4.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ch4.battle', 'frontend', ['frontend'], 'blocker', true], 'CH4.hooks.battle invoked for frontend elite');
  assert.equal(boundApi.fightBoss('mech'), true, 'fightBoss launches Ch4 Mecha Ultra Max via CH4.resume');
  assert.deepEqual(resumedSteps.at(-1), ['ch4.resume', runObj.hp, 1, true], 'CH4.resume invoked for mech with out=1 and FOUNTS map fallback');
  delete runObj.flags;
  // Ops bosses: outside Ops run, elites safely route via CH3.hooks with ai=blocker; inside Ops run, via OPS.hooks with ai=boss
  assert.equal(boundApi.fightBoss('captain'), true, 'fightBoss launches Ops captain outside Ops via safe CH3.hooks fallback');
  assert.deepEqual(resumedSteps.at(-1), ['ch3.battle', 'captain', ['captain'], 'blocker', true], 'non-Ops captain uses blocker ai so missing boss cutscene is not triggered');
  runObj.ops = { deaths: 0 };
  assert.equal(boundApi.fightBoss('faith'), true, 'fightBoss launches Ops faith inside Ops via OPS.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ops.battle', 'faith', ['faith'], 'boss', true], 'Ops faith uses boss ai to skip bluff dialog and start battle');
  assert.equal(boundApi.fightBoss('lawyer'), true, 'fightBoss launches Ops lawyer inside Ops via OPS.hooks');
  assert.deepEqual(resumedSteps.at(-1), ['ops.battle', 'lawyer', ['lawyer'], 'boss', true], 'Ops lawyer uses OPS.hooks.battle');
  runObj.flags = { ghost: 1 };
  assert.equal(boundApi.fightBoss('purge'), true, 'fightBoss launches Ops Purge System via OPS.resume');
  assert.deepEqual(resumedSteps.at(-1), ['ops.resume', runObj.hp, world.s.x, 1, 1], 'OPS.resume invoked with purge=1 & out=1');
  assert.equal(runObj.flags.ghost, undefined, 'fightBoss purge clears ghost flag so Purge battle starts instead of ghost ending');
  delete runObj.ops;
  delete runObj.flags;
  runObj.lab = { cards: [] };
  assert.equal(boundApi.resetWorldServices(), true, 'resetWorldServices resets services');
  assert.equal(runObj.lab, undefined, 'resetWorldServices clears FTX Lab vending cache');
  STATE.bv = bv;
  resumedSteps = [];

  // Check seamless auto-resume for Console/Bookmarklet mode (normal + hard + Chapter 2)
  env.storage.setItem('crab-save', JSON.stringify({ run: { hp: 66, flags: {} }, world: { x: 12 } }));
  await boundApi.resumeRun('normal');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['adopt', 66, 12], ['openMap'], ['arrive']],
    'resumeRun unlocks audio, adopts saved run, opens map, and arrives seamlessly'
  );
  resumedSteps = [];
  env.storage.setItem('crab-hard', JSON.stringify({ run: { hp: 55, hard: { left: 10 }, flags: {} }, world: { x: 7 } }));
  await boundApi.resumeRun('hard');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['adopt', 55, 7], ['openMap'], ['arrive']],
    'resumeRun supports Hard Mode crab-hard save seamlessly'
  );
  resumedSteps = [];
  env.storage.setItem('crab-save-2', JSON.stringify({ run: { ch: 2, hp: 70, flags: {} }, world: { x: 9 } }));
  await boundApi.resumeRun('ch2');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ch2.resume', 70, 9]],
    'resumeRun supports Chapter 2 crab-save-2 seamlessly via CH2.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-save-3', JSON.stringify({ run: { ch: 3, hp: 74, flags: {} }, world: { x: 11 } }));
  await boundApi.resumeRun('ch3');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ch3.resume', 74, 11]],
    'resumeRun supports Chapter 3 crab-save-3 seamlessly via CH3.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-save-4', JSON.stringify({ run: { ch: 4, hp: 68, flags: {} }, world: { x: 14, map: { lists: { FOUNTS: [] } } } }));
  await boundApi.resumeRun('ch4');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ch4.resume', 68, undefined, true]],
    'resumeRun supports V16 Chapter 4 crab-save-4 seamlessly via CH4.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-dark', JSON.stringify({ run: { dark: { light: 65 }, hp: 58, flags: {} }, world: { x: 4 } }));
  await boundApi.resumeRun('dark');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 58, 4]],
    'resumeRun supports Dark Mode crab-dark seamlessly via DARK.resume'
  );
  resumedSteps = [];
  env.storage.setItem('crab-dark-ng', JSON.stringify({ run: { dark: { ng: true, slay: true }, hp: 180, flags: {} }, world: { x: 3 } }));
  await boundApi.resumeRun('dark-ng');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 180, 3]],
    'resumeRun supports Dark Mode NG+ crab-dark-ng seamlessly via DARK.resume'
  );

  resumedSteps = [];
  env.storage.setItem('crab-dark-0', JSON.stringify({ run: { dark: { raw: true, light: 70 }, hp: 54, flags: {} }, world: { x: 5 } }));
  await boundApi.resumeRun('dark-raw');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['dark.resume', 54, 5]],
    'resumeRun supports Original Dark Mode (dark0) crab-dark-0 seamlessly via DARK.resume'
  );

  resumedSteps = [];
  env.storage.setItem('crab-ops', JSON.stringify({ run: { ch: 3, ops: { deaths: 0 }, hp: 62, flags: { breached: 1 } }, world: { x: 8 } }));
  await boundApi.resumeRun('ops');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['ops.resume', 62, 8, undefined, undefined]],
    'resumeRun supports Chapter 3 Hard Mode crab-ops seamlessly via OPS.resume'
  );

  // V15 Lab Rush (`crab-rush`): saves `{ run, at }` WITHOUT `world`, exposes `round` in getState, & reads `run.stock`!
  resumedSteps = [];
  env.storage.setItem('crab-rush', JSON.stringify({ run: { ch: 3, side: 'rush', round: 4, hp: 58 }, at: 12345 }));
  await boundApi.resumeRun('rush');
  assert.deepEqual(
    resumedSteps,
    [['audioUnlock'], ['side.rush.resume', 58, 4]],
    'resumeRun supports V15 Lab Rush crab-rush save (without world) via SIDE.rush.resume'
  );
  runObj.side = 'rush';
  runObj.round = 4;
  runObj.stock = { rate: 1, upgraded: 0, removed: 0, cards: [{ id: 'bankrupt', price: 62, sold: false }], relics: ['ssd'] };
  STATE.wv = null;
  assert.equal(boundApi.getState().round, 4, 'getState exposes Lab Rush round number');
  assert.equal(boundApi.getShopStock()?.slots?.A1?.id, 'bankrupt', 'getShopStock reads Lab Rush run.stock fallback');
  delete runObj.side;
  delete runObj.round;
  delete runObj.stock;
  STATE.wv = wv;

  // V16 Chapter 4 Smart Vending `stock.off` ad-discount price formula (`Math.max(1, Math.round(base * rate * off / 10))`)!
  runObj.gold = 40;
  world.s.stock = { rate: 1, off: 6, upgraded: 0, removed: 0, cards: [{ id: 'println', price: 60, sold: false }], relics: [] };
  const offStock = boundApi.getShopStock();
  assert.equal(offStock?.off, 6, 'getShopStock exposes V16 stock.off ad discount');
  assert.equal(offStock?.slots?.A1?.price, 36, 'getShopStock applies 60% ad discount (60 * 6 / 10 = 36)');
  assert.equal(offStock?.slots?.A1?.poor, false, '36G discounted card is affordable with 40G gold');
  assert.equal(offStock?.slots?.up?.price, 33, 'getShopStock applies ad discount to Code Review upgrade (55 * 6 / 10 = 33)');
  assert.equal(offStock?.slots?.cut?.price, 30, 'getShopStock applies ad discount to git rm remove (50 * 6 / 10 = 30)');
  world.s.stock = null;

  // `resetRunSave()` & `resetMetaSave()` route through `H._removeItem` so `PROTECT_KEYS` isolation never blocks them!
  const removedProtected = [];
  mockH._removeItem = k => removedProtected.push(k);
  boundApi.resetRunSave();
  assert.ok(removedProtected.includes('crab-save') && removedProtected.includes('crab-save-4') && removedProtected.includes('crab-rush'), 'resetRunSave removes protected save keys including crab-save-4 via H._removeItem');
  removedProtected.length = 0;
  META.ads = [1, 2];
  boundApi.resetMetaSave();
  assert.ok(removedProtected.includes('crab-meta'), 'resetMetaSave removes protected crab-meta via H._removeItem');
  assert.equal(META.ch4, undefined, 'resetMetaSave clears META.ch4');
  assert.equal(META.ads, undefined, 'resetMetaSave clears V16 META.ads');
  delete mockH._removeItem;

  // `clearPopupsAndDebuffs()` also clears Ch4 UI debuffs (`freeUi`, `cage`/`gyro`/`fold`/`perm`/`g_same`) & Alameda `b.live.debt`!
  const prevBv = STATE.bv;
  let freeUiCalled = 0;
  const mockLiveBattle = {
    popupCount: 1,
    player: { st: { pride: -3, weak: 1, cage: 2, gyro: 2, fold: 1, perm: 1, g_same: 1 } },
    flags: { halt: true, front: 'panic' },
    live: { debt: { n: 2, t: 3 } },
    freeUi() { freeUiCalled++; },
    enemies: [],
    hand: [],
    draw_: [],
    discard: [],
    exhaust: [],
    snap: () => ({}),
  };
  STATE.bv = { b: mockLiveBattle, render() {} };
  boundApi.clearPopupsAndDebuffs();
  assert.equal(mockLiveBattle.live.debt, null, 'clearPopupsAndDebuffs clears Alameda live.debt');
  assert.equal(mockLiveBattle.flags.halt, false, 'clearPopupsAndDebuffs clears flags.halt');
  assert.equal(mockLiveBattle.player.st.pride, 0, 'clearPopupsAndDebuffs resets negative pride to 0');
  assert.equal(freeUiCalled, 1, 'clearPopupsAndDebuffs invokes V16 b.freeUi()');
  assert.equal(mockLiveBattle.player.st.cage, undefined, 'clearPopupsAndDebuffs clears Ch4 cage');
  assert.equal(mockLiveBattle.player.st.g_same, undefined, 'clearPopupsAndDebuffs clears Ch4 reviewer g_same');
  STATE.bv = prevBv;

  // V17: 1-element SPEEDS ([1]) preserves length 1 on applySpeed(), and merged ACH_ALL drives achTotal & unlockAchievements()
  {
    const v17Speeds = [1];
    const v17Meta = { seen: [], achieved: [], wins: 0 };
    const v17AchAll = { react: ['a', 'b'], ch2: ['c', 'd'], ch3: ['e', 'f'], ops: ['g', 'h'], ch4: ['i', 'j'] };
    let v17Api = null;
    attachCrabHookBridge(
      { _noAutoLoop: true, cfg: { speedMult: 2.25 }, _bind(api) { v17Api = api; } },
      { SPEEDS: v17Speeds, META: v17Meta, ACH_ALL: v17AchAll, STATE: {}, saveMeta: () => {} },
      env
    );
    assert.equal(v17Speeds.length, 1, 'V17 applySpeed keeps 1-element SPEEDS array length 1');
    assert.equal(v17Speeds[0], 2.25, 'V17 applySpeed updates SPEEDS[0] cleanly');
    assert.equal(v17Api.getState().achTotal, 5, 'V17 getState().achTotal reads merged ACH_ALL cleanly');
    assert.equal(v17Api.unlockAchievements(), 5, 'V17 unlockAchievements unlocks all keys from ACH_ALL');
    assert.deepEqual(v17Meta.achieved, ['react', 'ch2', 'ch3', 'ops', 'ch4'], 'V17 unlockAchievements populates all ACH_ALL entries');
  }

  // V19 Tower Defense (`side: 'tower'`, getter-only `STATE.run`, `ENGINE.onframe`, `_tdGod`/`_tdDmg`, TD actions & Co-op lock!)
  {
    let tdSavedCount = 0;
    let tdDealtCount = 0;
    let tdResumed = null;
    let tdCalledWave = 0;
    const tdRemoved = [];
    const tdMeta = { seen: [], achieved: [], wins: 0, tower: { best: 18, runs: 3 } };
    const tdOnline = { room: null, eye: null };
    const tdBuildsDef = {
      printer: { ammo: { rust: 5, bin: 5 } },
      genset: { burn: 4 },
      reactor: { burn: 20, fuel: 'chip' },
      cart: { fast: 11 },
    };
    const tdCardsAll = {
      println: { id: 'println', name: 'println', cost: 1, rarity: 'common', school: 'neutral', up: { dmg: 9 } },
      td_salvo: { id: 'td_salvo', ch: 'tower', name: 'Salvo', cost: 2, rarity: 'rare', school: 'tower' },
      debt: { id: 'debt', type: 'junk', rarity: 'junk', cost: 0 },
    };
    const tdCardStats = {
      println: { cost: 1, most: 99 },
      td_salvo: { cost: 2, most: 5 },
    };
    const tdRelics = {
      keyboard: { name: 'Keyboard', rarity: 'common' },
      plush: { name: 'Plush', rarity: 'common' },
      psu: { name: 'PSU', rarity: 'rare' },
      bodhi: { name: 'Bodhi', rarity: 'common' },
    };
    const tdRelicPool = ['keyboard', 'plush', 'psu'];
    const tdSim = {
      n: 7,
      next: 30,
      over: false,
      serial: 10,
      gold: 120,
      queue: [{ id: 'html5' }],
      home: { hp: 320.4, max: 500 },
      stock: { rust: 100, si: 50, log: 20, bin: 10, chip: 5 },
      p: {
        i: 0,
        hp: 42.3,
        max: 78,
        down: 2,
        safe: 0,
        block: 0,
        blockT: 0,
        energy: 2,
        ult: 35,
        dashCd: 1.8,
        st: { free: 0 },
        packs: [],
        hand: [{ id: 'println', up: 0, uid: 1 }, { id: 'debt', up: 0, uid: 2 }],
        draw: [{ id: 'td_salvo', up: 4 }],
        done: [{ id: 'td_salvo', up: 5 }],
        gone: [],
      },
      builds: [
        { k: 1, kind: 'printer', hp: 30, max: 70, stun: 3, held: 1, inv: { rust: 2 } },
        { k: 2, kind: 'genset', hp: 50, max: 100, stun: 0, inv: {} },
        { k: 3, kind: 'reactor', hp: 200, max: 360, stun: 0, inv: {} },
        { k: 4, kind: 'cart', hp: 40, max: 80, stun: 0, inv: {} },
      ],
      ruins: [{ kind: 'printer', x: 20, z: 20 }],
      foes: [
        { k: 1, id: 'bombcart', hp: 100, iron: 15, revive: true, dead: false, stop: 0, ally: 0 },
        { k: 2, id: 'mate', hp: 50, iron: 0, dead: false, stop: 0, ally: 20 },
      ],
    };
    const tdRunProxy = {
      side: 'tower',
      get wave() { return tdSim.n; },
      get gold() { return tdSim.gold; },
      get hp() { return tdSim.p.hp; },
      get maxHp() { return tdSim.p.max; },
      get relics() { return tdSim.p.packs; },
      get deck() { return [...tdSim.p.hand, ...tdSim.p.draw, ...tdSim.p.done, ...tdSim.p.gone]; },
    };
    const tdState = { run: tdRunProxy, world: { s: {} }, wv: { unmount() {} }, bv: null };
    const tdEngine = { fps: 60, onframe: null };
    const tdCtrl = {
      now: { s: tdSim, deal() { tdDealtCount++; } },
      save() { tdSavedCount++; },
      resume(saved) { tdResumed = saved; },
    };
    const tdH = {
      _noAutoLoop: true,
      _removeItem: k => tdRemoved.push(k),
      cfg: { godMode: false, oneShot: false, infEnergy: false, dmgMult: 1, freezeFoes: false, speedMult: 1 },
      _bind(api) { tdApi = api; },
    };
    let tdApi = null;
    attachCrabHookBridge(
      tdH,
      {
        CARDS: tdCardsAll,
        RELICS: tdRelics,
        STATE: tdState,
        META: tdMeta,
        ENGINE: tdEngine,
        ONLINE_STATE: tdOnline,
        ACH_MAP: { react: [] },
        ACH_MAP_TOWER: { td_ten: [], td_bare: [] },
        KEY_TOWER: 'crab-tower',
        TOWER: tdCtrl,
        TD_CARD_STATS: tdCardStats,
        TD_RELIC_POOL: tdRelicPool,
        TD_BUILDS: tdBuildsDef,
        TD_ADD_RELIC: (s, id) => { s.p.packs.push(id); if (id === 'plush') { s.p.max += 20; s.p.hp += 20; } },
        TD_HIT_FOE: (_s, f, dmg) => { f.hp = Math.max(0, f.hp - dmg); if (f.hp <= 0) f.dead = true; },
        TD_CALL_WAVE: s => { tdCalledWave++; s.next = 0; return true; },
        TD_DECK_ALL: s => [...s.p.hand, ...s.p.draw, ...s.p.done, ...s.p.gone],
        TD_REBUILD: (s, pay) => {
          if (pay || !s.ruins.length) return false;
          const r = s.ruins.pop();
          s.builds.push({ k: 99, kind: r.kind, hp: 70, max: 70, stun: 0, inv: {} });
          return true;
        },
        SPEEDS: [1],
        saveMeta: () => {},
        hud: () => {},
      },
      env
    );

    // 1) State, stale `STATE.world` isolation, card/relic filtering
    const stTd = tdApi.getState();
    assert.equal(stTd.inTower, true, 'V19 getState reports inTower=true');
    assert.equal(stTd.inWorld, false, 'V19 getState prevents stale STATE.world leak in Solo TD');
    assert.equal(stTd.wave, 7, 'V19 getState exposes TD wave');
    assert.equal(stTd.hp, 43, 'V19 getState rounds fractional TD hero HP cleanly');
    assert.equal(stTd.homeHp, 321, 'V19 getState exposes rounded TD server HP');
    assert.equal(stTd.achTotal, 3, 'V19 achTotal includes ACH_MAP_TOWER');
    assert.deepEqual(tdApi.getCards().map(c => c.id), ['println', 'td_salvo'], 'V19 getCards filters to TD_CARD_STATS in TD');
    assert.deepEqual(tdApi.getRelics().map(r => r.id), ['keyboard', 'plush', 'psu'], 'V19 getRelics filters to TD_RELIC_POOL in TD');
    assert.equal(tdApi.revealMap(), false, 'V19 revealMap is disabled in TD despite stale STATE.world');

    // Outside TD, `getCards()` excludes `ch: 'tower'` cards!
    tdState.run = { hp: 70, maxHp: 75, gold: 50, deck: [], relics: [] };
    assert.ok(!tdApi.getCards().some(c => c.id === 'td_salvo'), 'V19 getCards excludes ch:tower cards outside TD');
    tdState.run = tdRunProxy;

    // 2) Getter-only `STATE.run` actions work safely via `TOWER.now.s` without TypeError
    tdApi.setHp(99);
    assert.equal(tdSim.p.hp, 99, 'TD setHp mutates td.p.hp directly');
    assert.equal(tdSim.p.max, 99, 'TD setHp raises td.p.max when needed');
    tdApi.setMaxHp(120);
    assert.equal(tdSim.p.max, 120, 'TD setMaxHp mutates td.p.max');
    tdApi.setGold(500);
    tdApi.addGold(250);
    assert.equal(tdSim.gold, 750, 'TD setGold/addGold mutate td.gold directly');
    assert.equal(tdApi.addCardToHand('td_salvo', true), true, 'TD addCardToHand pushes upgraded card to td.p.hand');
    assert.equal(tdApi.addCardToDeck('println', false), true, 'TD addCardToDeck pushes card to td.p.done');
    assert.equal(tdApi.purgeJunk(), 1, 'TD purgeJunk removes debt without mutating getter-only run.deck');
    const upCnt = tdApi.upgradeAllDeck();
    assert.ok(upCnt >= 2, 'TD upgradeAllDeck increments numeric card levels');
    assert.equal(tdSim.p.draw[0].up, 5, 'TD upgradeAllDeck upgrades td_salvo 4 -> 5');
    assert.equal(tdSim.p.done[0].up, 5, 'TD upgradeAllDeck respects TD_CARD_STATS most cap (5)');
    assert.equal(tdApi.addRelic('bodhi'), false, 'TD addRelic rejects non-TD relic bodhi');
    assert.equal(tdApi.addRelic('plush'), true, 'TD addRelic adds plush via TD_ADD_RELIC');
    assert.equal(tdSim.p.max, 140, 'TD_ADD_RELIC applied plush +20 max HP side effect');
    assert.equal(tdApi.unlockAllRelics(), 2, 'TD unlockAllRelics unlocks remaining TD_RELIC_POOL relics');
    assert.equal(tdApi.addBlock(500), true, 'TD addBlock adds hero block');
    assert.equal(tdApi.drawCards(1), true, 'TD drawCards draws from draw pile into hand');
    assert.equal(tdApi.refillEnergy(), true, 'TD refillEnergy refills energy & resets ult/dash CDs');
    assert.equal(tdSim.p.ult, 0, 'TD refillEnergy resets ult CD');
    assert.equal(tdApi.tdAddMats(5000), true, 'TD tdAddMats adds all 5 factory materials');
    assert.equal(tdSim.stock.chip, 5005, 'TD tdAddMats incremented chip stock');
    assert.equal(tdApi.tdRepairAndRefill(), true, 'TD tdRepairAndRefill repairs home/buildings, rebuilds ruins, and refills optimal ammo/fuel');
    assert.equal(tdSim.ruins.length, 0, 'TD tdRepairAndRefill rebuilt ruined printer for free via TD_REBUILD');
    assert.equal(tdSim.builds.at(-1).inv.bin, 24, 'TD tdRepairAndRefill immediately refilled ammo on rebuilt printer');
    assert.equal(tdSim.home.hp, 500, 'TD tdRepairAndRefill restored server HP');
    assert.equal(tdSim.builds[0].inv.bin, 24, 'TD tdRepairAndRefill prioritizes bin (2x dmg) for printer');
    assert.equal(tdSim.builds[1].inv.log, 24, 'TD tdRepairAndRefill refills log for genset');
    assert.equal(tdSim.builds[2].inv.chip, 24, 'TD tdRepairAndRefill refills chip for reactor');
    assert.equal(tdSim.builds[3].inv.chip, 24, 'TD tdRepairAndRefill refills chip for repair cart');
    assert.equal(tdApi.tdCallWave(), true, 'TD tdCallWave triggers next wave early');
    assert.equal(tdCalledWave, 1, 'TD_CALL_WAVE invoked once');

    // 3) TD `ENGINE.onframe` wrapper & `_tdGod` / `_tdDmg` callbacks + Online Co-op lock!
    let seenDt = 0;
    tdEngine.onframe = (_t, dt) => { seenDt = dt; };
    tdH.cfg.speedMult = 3;
    tdH.cfg.godMode = true;
    tdH.cfg.infEnergy = true;
    tdH.cfg.freezeFoes = true;
    tdH.cfg.oneShot = true;
    tdSim.p.energy = 1;
    tdSim.p.st.free = 0;
    tdSim.builds[0].stun = 4;
    tdEngine.onframe(10, 0.02);
    assert.ok(Math.abs(seenDt - 0.06) < 1e-6, 'TD ENGINE.onframe scales dt by speedMult (0.02 * 3 = 0.06)');
    assert.equal(tdSim.p.st.free, 1, 'TD infEnergy keeps td.p.st.free = 1');
    assert.equal(tdSim.p.energy, 7, 'TD infEnergy refills max energy (6 + psu = 7)');
    assert.equal(tdSim.builds[0].stun, 0, 'TD godMode clears building stun');
    assert.ok(tdSim.foes[0].stop >= 0.25, 'TD freezeFoes stops hostile bombcart');
    assert.equal(tdSim.foes[1].stop, 0, 'TD freezeFoes does NOT freeze allied mate crab');
    assert.equal(tdH._tdGod(tdSim), true, 'TD _tdGod returns true when godMode enabled in solo');
    assert.equal(tdH._tdDmg(tdSim, tdSim.foes[1], 10), -1, 'TD _tdDmg protects allied mate crab under godMode');
    assert.ok(tdH._tdDmg(tdSim, tdSim.foes[0], 5) >= 10000, 'TD _tdDmg applies OneShot lethal damage to hostile foe');
    assert.equal(tdSim.foes[0].iron, 0, 'TD _tdDmg strips bombcart invulnerability shield under OneShot');

    // Instant Win clears queue and kills hostile foes while sparing allies
    assert.equal(tdApi.instantWin(), true, 'TD instantWin clears wave');
    assert.equal(tdSim.queue.length, 0, 'TD instantWin empties spawn queue');
    assert.equal(tdSim.foes[0].dead, true, 'TD instantWin kills hostile bombcart');
    assert.equal(tdSim.foes[1].dead, false, 'TD instantWin spares allied mate crab');

    // Online Co-op TD locks ALL TD cheats & frame scaling cleanly!
    tdOnline.room = { code: 'TOWER1' };
    tdEngine.onframe(10, 0.02);
    assert.ok(Math.abs(seenDt - 0.02) < 1e-6, 'Online Co-op TD bypasses ENGINE.onframe speedMult');
    assert.equal(tdH._tdGod(tdSim), false, 'Online Co-op TD disables _tdGod');
    assert.equal(tdH._tdDmg(tdSim, tdSim.foes[0], 10), 10, 'Online Co-op TD disables _tdDmg');
    assert.equal(tdApi.tdAddMats(9999), false, 'Online Co-op TD blocks tdAddMats');
    assert.equal(tdApi.tdRepairAndRefill(), false, 'Online Co-op TD blocks tdRepairAndRefill');
    assert.equal(tdApi.tdCallWave(), false, 'Online Co-op TD blocks tdCallWave');
    tdOnline.room = null;

    // Save/Resume/Reset for `crab-tower` & `META.tower`
    env.storage.setItem('crab-tower', JSON.stringify({ s: { v: 2, n: 12 }, ms: 5000 }));
    await tdApi.resumeRun('tower');
    assert.equal(tdResumed?.s?.n, 12, 'resumeRun(tower) restores crab-tower via TOWER.resume');
    tdApi.resetRunSave();
    assert.ok(tdRemoved.includes('crab-tower'), 'resetRunSave removes crab-tower via H._removeItem');
    tdApi.resetMetaSave();
    assert.equal(tdMeta.tower, undefined, 'resetMetaSave deletes META.tower');
  }

  console.log('  [PASS] all 187 functional bridge, Dark Mode lighting, Ch3/Ops/Ch4/V16/V17/V19 Tower Defense & auto-resume assertions passed!');
}
}
