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
  };
  const RELIC_TEXT = { bodhi: ['Bodhi'], plush: ['Plush'] };
  const RELIC_TEXT2 = { ds_harness: ['DeepSeek Harness'] };
  const RELIC_TEXT3 = { whitepaper: ['Whitepaper'] };
  const CODEX_LIST = ['ferris', 'react', 'cplusplus', 'unsafe'];
  const CODEX_LIST2 = ['wrapper', 'indie', 'agent', 'ultraman'];
  const CODEX_LIST3 = ['tsla', 'alameda', 'chief'];
  const ACH_MAP = { react: ['a', 'b'], end: ['c', 'd'] };
  const ACH_MAP2 = { ch2: ['e', 'f'], unplug: ['g', 'h'] };
  const ACH_MAP3 = { ch3: ['i', 'j'], nolever: ['k', 'l'] };
  const ACH_MAP_OPS = { ops: ['m', 'n'], silent: ['o', 'p'] };
  const GATES = [{ id: 'g1' }, { id: 'g2' }];
  const SPEEDS = [1, 1.8];
  const META = { seen: ['ferris'], achieved: [], wins: 0 };

  class BattleEngine {
    constructor() {
      this.energy = 3; this.maxEnergy = 3; this.turn = 1; this.over = null; this.paused = null;
      this.flags = {}; this.popupCount = 2; this.relics = new Set(); this.debtsAdded = 0; this.sankPct = 0;
      this.babbled = 0; this.craved = 0; this.unmasked = 0; this.waves = []; this.rule = {}; this.rescuedCalls = 0;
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
    CODEX_LIST,
    CODEX_LIST2,
    CODEX_LIST3,
    ACH_MAP,
    ACH_MAP2,
    ACH_MAP3,
    ACH_MAP_OPS,
    GATES,
    SPEEDS,
    STATE,
    META,
    ENGINE,
    KEY_SAVE: 'crab-save',
    KEY_SAVE2: 'crab-save-2',
    KEY_SAVE3: 'crab-save-3',
    KEY_LOOP: 'crab-loop',
    KEY_HARD: 'crab-hard',
    KEY_DARK: 'crab-dark',
    KEY_DARK_NG: 'crab-dark-ng',
    KEY_OPS: 'crab-ops',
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
  assert.equal(boundApi.unlockAllRelics(), 4, 'unlockAllRelics');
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
  runObj.ch = 1;
  boundApi.unlockCodex();
  assert.equal(META.seen.length, 11, 'unlockCodex unlocks Chapter 1, Chapter 2 and Chapter 3 codex');
  boundApi.unlockAchievements();
  assert.equal(META.achieved.length, 8, 'unlockAchievements unlocks Ch1, Ch2, Ch3 & Ch3 Hard Mode (ops) achievements');
  boundApi.unlockEndless();
  assert.ok(META.wins >= 1 && META.loop && META.ch2?.wins >= 1 && META.ch3?.wins >= 1 && META.ops?.wins >= 1 && META.dark?.harness, 'unlockEndless unlocks Ch2, Ch3, Ops, Endless, Hard, Dark & NG+');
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

  console.log('  [PASS] all 103 functional bridge, Dark Mode lighting, Ch3/Ops & auto-resume assertions passed!');
}
}
