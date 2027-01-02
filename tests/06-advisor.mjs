import assert from 'node:assert/strict';

import { attachCrabHookBridge } from '../src/runtime/bridge.js';
import { scanActiveChoices, syncBenchDoneSlots } from '../src/ui/advisorHud.js';

export async function run() {
// 6. AGI (Card/Relic Pick, Upgrade, Remove & Copy Advisor) Verification
console.log('\n=== 6. AGI (Pick, Upgrade, Remove & Copy Recommendations) ===');
{
  const advCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 5 }, up: { block: 8 } },
    debt: { id: 'debt', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    riir: { id: 'riir', type: 'skill', target: 'enemy', cost: 1, rarity: 'common', school: 'riir', kw: [], n: { riir: 6 }, up: { riir: 9 } },
    flyer: { id: 'flyer', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'riir', kw: [], n: { riir: 4 }, up: { riir: 6 } },
    martyr: { id: 'martyr', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'riir', kw: [], n: { v: 2 }, up: { v: 3 } },
    pain: { id: 'pain', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 }, up: { v: 2 } },
    bench: { id: 'bench', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: ['sure'], n: { mul: 2 }, up: { mul: 3 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 }, up: { draw: 4 } },
    k_zero_cost: { id: 'k_zero_cost', pic: 'zero_cost', ch: 2, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 }, up: { draw: 4 } },
    static_life: { id: 'static_life', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: {}, up: { cost: 0 } },
    fork_alt: { id: 'fork_alt', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 8 }, up: { dmg: 12 } },
    dk_baidu: { id: 'dk_baidu', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    dk_water: { id: 'dk_water', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 6 }, up: { block: 9 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 }, up: { weak: 2 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'all', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 5, vuln: 3 }, up: { light: 3 } },
    dk_highbeam: { id: 'dk_highbeam', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 4, dmg: 14 }, up: { dmg: 20 } },
    dk_generator: { id: 'dk_generator', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
    dk_medkit: { id: 'dk_medkit', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: ['exhaust'], n: { heal: 15 }, up: { heal: 20 } },
    dk_ups: { id: 'dk_ups', type: 'power', target: 'self', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { v: 3 }, up: { cost: 1 } },
    dk_kr: { id: 'dk_kr', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { dmg: 30, wear: 2 }, up: { dmg: 38 } },
    dk_unplug: { id: 'dk_unplug', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    ds_charge: { id: 'ds_charge', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 70 }, up: { dmg: 95 } },
    ds_slam: { id: 'ds_slam', type: 'attack', target: 'all', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 32 }, up: { dmg: 44 } },
    ds_combo: { id: 'ds_combo', type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { dmg: 8, times: 5 }, up: { times: 6 } },
    ds_open: { id: 'ds_open', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 3 }, up: { n: 4 } },
    ds_distill: { id: 'ds_distill', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 2 }, up: { n: 3 } },
    ds_punch: { id: 'ds_punch', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 26 }, up: { dmg: 34 } },
    ds_price: { id: 'ds_price', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: {}, up: {} },
    x_wall: { id: 'x_wall', type: 'skill', target: 'self', cost: 2, rarity: 'rare', school: 'ai', kw: [], n: { block: 28 }, up: { block: 36 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    x_mock: { id: 'x_mock', type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { weak: 2 }, up: { weak: 3 } },
    x_token: { id: 'x_token', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', kw: [], n: { en: 2 }, up: { en: 3 } },
    x_burst: { id: 'x_burst', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'ai', kw: [], n: { dmg: 32 }, up: { dmg: 42 } },
    x_paste: { id: 'x_paste', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', mech: true, kw: [], n: {}, up: { cost: 0 } },
    x_jab: { id: 'x_jab', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', kw: [], n: { dmg: 16 }, up: { dmg: 21 } },
    inj_ignore: { id: 'inj_ignore', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: ['exhaust'], n: { confuse: 1 }, up: { confuse: 2 } },
    ub: { id: 'ub', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], n: { hp: 2, lo: 6, hi: 28 }, up: { lo: 12, hi: 40 } },
    tab_vibe: { id: 'tab_vibe', type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'tab', kw: ['exhaust'], n: { dmg: 20, bugs: 2 }, up: { dmg: 26 } },
    clone: { id: 'clone', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], pick: true, n: {}, up: { cost: 0 } },
    fork_fork: { id: 'fork_fork', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'fork', kw: [], pick: true, n: { copies: 1 }, up: { copies: 2 } },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 }, up: { cost: 0 } },
    drop: { id: 'drop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { dmg: 5, per: 4 }, up: { per: 6 } },
    coffee: { id: 'coffee', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: ['move'], n: { en: 1, draw: 1 }, up: { en: 2, draw: 1 } },
    fc_chain: { id: 'fc_chain', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'check', kw: [], n: { block: 6, debunk: 1 }, up: { block: 9 } },
    fc_paper: { id: 'fc_paper', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'check', kw: [], n: { block: 5 }, up: { block: 9 } },
    fc_proof: { id: 'fc_proof', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'check', kw: [], n: { dmg: 14, per: 5 }, up: { dmg: 18, per: 7 } },
    lv_stop: { id: 'lv_stop', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 4 }, up: { block: 7 } },
    lv_margin: { id: 'lv_margin', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'lever', kw: [], n: { hp: 5, en: 2 }, up: { hp: 3 } },
    st_hodl: { id: 'st_hodl', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'stake', kw: ['stay'], n: { dmg: 8, grow: 4 }, up: { grow: 6 } },
    st_airdrop: { id: 'st_airdrop', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'stake', kw: ['exhaust'], n: { cards: 2 }, up: { cards: 3 } },
    lq_add: { id: 'lq_add', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'pool', kw: [], n: { block: 6, liq: 2 }, up: { liq: 3 } },
    lq_51: { id: 'lq_51', type: 'power', target: 'self', cost: 2, rarity: 'epic', school: 'pool', kw: [], n: { liq: 3 }, up: { cost: 1 } },
    lq_run: { id: 'lq_run', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'pool', kw: [], n: { dmg: 5 }, up: { dmg: 8 } },
    st_node: { id: 'st_node', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'stake', kw: [], n: { v: 6 }, up: { v: 9 } },
    st_multisig: { id: 'st_multisig', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'stake', kw: [], n: { v: 8 }, up: { v: 11 } },
    fc_archive: { id: 'fc_archive', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { v: 4 }, up: { v: 6 } },
    bankrupt: { id: 'bankrupt', type: 'skill', target: 'self', cost: 0, rarity: 'token', tonic: true, school: 'neutral', kw: [], n: {} },
  };
  const advRelics = {
    ssd: { rarity: 'rare' },
    bodhi: { rarity: 'common' },
    cooler: { rarity: 'rare' },
    bucket: { rarity: 'uncommon' },
    star: { rarity: 'secret' },
    bonus: { rarity: 'common' },
    gitignore: { rarity: 'common' },
    manifesto: { rarity: 'uncommon' },
    badge: { rarity: 'common' },
    weekly: { rarity: 'common' },
    gpl: { rarity: 'ch2' },
    thermal: { rarity: 'endless' },
    oracle: { rarity: 'rare' },
    jvm: { rarity: 'rare' },
    ledger: { rarity: 'rare' },
    whitepaper: { rarity: 'epic' },
    explorer: { rarity: 'rare' },
    crawler: { rarity: 'uncommon' },
    adblock: { rarity: 'rare' },
    foil: { rarity: 'uncommon' },
    stamp: { rarity: 'uncommon' },
    seed: { rarity: 'rare' },
    pizza: { rarity: 'common' },
    major: { rarity: 'endless' },
    firewall: { rarity: 'uncommon' },
    coroutine: { rarity: 'rare' },
    monitor: { rarity: 'common' },
    keyboard: { rarity: 'uncommon' },
    standing: { rarity: 'rare' },
    intern: { rarity: 'uncommon' },
  };
  const advState = {
    run: { hp: 70, maxHp: 75, gold: 90, ch: 1, relics: [], deck: [], beaten: [] },
    world: { s: { foes: [] } },
  };
  let advApi = null;
  const advModals = [];
  const advH = {
    _noAutoLoop: true,
    cfg: { godMode: false, noJunk: false, infLight: false, agi: true },
    _bind(api) { advApi = api; },
  };
  attachCrabHookBridge(advH, { CARDS: advCards, RELICS: advRelics, STATE: advState, MODALS: advModals, SPEEDS: [1, 1.8] }, {
    doc: { querySelectorAll: () => [] },
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    loc: { reload: () => {} },
  });

  // 6a. RIIR deck synergy: recommends `martyr` when deck has RIIR cards, rejects `martyr` when deck has 0 RIIR!
  advState.run.deck = [{ id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }];
  let r = advApi.evaluatePicks('card', [{ id: 'martyr' }, { id: 'zero_cost' }]);
  assert.equal(r.best.id, 'zero_cost', 'avoids dead martyr when deck has 0 RIIR cards');
  assert.ok(r.results[0].score < 45, 'penalizes dead martyr heavily');

  advState.run.deck = [{ id: 'riir' }, { id: 'riir' }, { id: 'flyer' }, { id: 'flyer' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'martyr' }, { id: 'println' }]);
  assert.equal(r.best.id, 'martyr', 'recommends martyr strongly in RIIR deck');

  // 6b. Duplicate non-stacking power (`static_life`) penalized heavily
  advState.run.deck = [{ id: 'static_life' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'static_life' }, { id: 'zero_cost' }]);
  assert.equal(r.best.id, 'zero_cost', 'penalizes duplicate non-stacking static_life');
  assert.ok(r.results[0].score < 35, 'duplicate static_life drops below 35');

  // 6c. Skip recommendation when a thick deck is offered only basic filler cards
  advState.run.deck = Array.from({ length: 16 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' }));
  r = advApi.evaluatePicks('card', [{ id: 'println' }, { id: 'borrowck' }, { id: 'dk_baidu' }]);
  assert.equal(r.recommendSkip, true, 'recommends SKIP when thick deck gets only weak basic fillers');

  // 6d. Dark Mode + Zombies + Low Battery / Low HP + Painter map counters
  advState.run = {
    hp: 30, maxHp: 75, gold: 0, ch: 2, dark: { light: 25 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_baidu' }, { id: 'dk_water' }, { id: 'dk_water' }],
  };
  advState.world.s.foes = [
    { id: 'zb_wrapper', ids: ['zb_wrapper', 'zb_gradient'], dead: false },
    { id: 'painter', ids: ['painter'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('card', [{ id: 'dk_torch' }, { id: 'dk_highbeam' }, { id: 'dk_baidu' }]);
  assert.equal(r.best.id, 'dk_torch', 'recommends dk_torch (anti-revive vuln) over unprimed dk_highbeam & filler in Dark Mode');
  assert.ok(r.results[1].score < r.results[0].score, 'penalizes dk_highbeam when deck has 0 vuln cards');

  r = advApi.evaluatePicks('card', [{ id: 'dk_generator' }, { id: 'dk_baidu' }]);
  assert.equal(r.best.id, 'dk_generator', 'recommends dk_generator when Dark Mode flashlight battery is low (25%)');

  advH.cfg.infLight = true;
  r = advApi.evaluatePicks('card', [{ id: 'dk_generator' }, { id: 'dk_medkit' }]);
  assert.equal(r.best.id, 'dk_medkit', 'recommends dk_medkit (low HP + bite cleaner) over dk_generator when Infinite Flashlight is ON');
  advH.cfg.infLight = false;

  // 6e. Open-Weights NG+: `ds_distill` boosted when deck already owns 2-cost `ds` bombs!
  //     Also verify Legendary `ds_open` beats Rare AoE `ds_slam` on multi-enemy maps (bounded attack map counters + no bogus `Feeds Gradient`)!
  advState.run = {
    hp: 150, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: ['ds_harness'], beaten: [],
    deck: [{ id: 'ds_charge' }, { id: 'ds_slam' }, { id: 'ds_punch' }, { id: 'ds_punch' }],
  };
  advState.world.s.foes = [
    { id: 'zb_clone', ids: ['zb_clone', 'zb_gradient', 'zb_wrapper', 'zb_loop'], dead: false },
    { id: 'painter', ids: ['painter'], ai: 'boss', dead: false },
    { id: 'madindie', ids: ['madindie'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('card', [{ id: 'ds_distill' }, { id: 'ds_punch' }]);
  assert.equal(r.best.id, 'ds_distill', 'recommends ds_distill strongly when deck has 2-cost ds bombs to copy');

  r = advApi.evaluatePicks('card', [{ id: 'ds_open' }, { id: 'ds_slam' }, { id: 'ds_combo' }]);
  assert.equal(r.best.id, 'ds_open', 'ranks Legendary ds_open (3 Free Cards) ahead of Rare ds_slam on multi-enemy NG+ map');
  assert.ok(!r.results[0].reasons.includes('Feeds Gradient'), 'does NOT slap bogus Feeds Gradient penalty onto Legendary ds_open');
  assert.ok(r.results[1].score < 92, 'caps generic attack map-counter stacking on ds_slam when deck already owns AoE & big hits');

  // Attack-heavy deck on multi-enemy map prefers Draw/Block engine over yet another pure damage beatstick!
  advState.run = {
    hp: 40, maxHp: 75, gold: 50, ch: 2, relics: [], beaten: [],
    deck: [
      { id: 'x_burst' }, { id: 'x_burst' }, { id: 'x_jab' }, { id: 'x_jab' },
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  r = advApi.evaluatePicks('card', [{ id: 'x_burst' }, { id: 'zero_cost' }, { id: 'x_wall' }]);
  assert.notEqual(r.best.id, 'x_burst', 'attack-heavy low-HP deck prefers zero_cost draw engine or x_wall block over 9th pure attack');
  assert.ok(r.results[0].reasons.includes('Enough Damage'), 'flags pure damage saturation as Enough Damage on attack-heavy deck');

  // Ch2 `k_*` clones inherit base `CARD_POWER_DELTA` (`k_zero_cost` === `zero_cost`), and `dk_strobe` light-only upgrade is penalized under `infLight`!
  const zBase = advApi.evaluatePicks('card', [{ id: 'zero_cost' }]).results[0].score;
  const zCh2 = advApi.evaluatePicks('card', [{ id: 'k_zero_cost' }]).results[0].score;
  assert.equal(zCh2, zBase, 'Ch2 clone k_zero_cost inherits zero_cost intrinsic power delta');

  advH.cfg.infLight = true;
  advState.run = { hp: 55, maxHp: 75, gold: 0, ch: 2, dark: { light: 100 }, relics: [], beaten: [], deck: [{ id: 'dk_strobe' }, { id: 'dk_torch' }] };
  r = advApi.evaluatePicks('upgrade', [{ id: 'dk_strobe' }, { id: 'dk_torch' }]);
  assert.equal(r.best.id, 'dk_torch', 'penalizes light-only dk_strobe upgrade when Infinite Flashlight is ON');
  assert.ok(r.results[0].reasons.includes('No Light Need'), 'labels light-only upgrade under infLight as No Light Need');
  advH.cfg.infLight = false;

  // 6f. Map-aware Relic Picks & Shop Affordability
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }],
  };
  advState.world.s.foes = [
    { id: 'react', ids: ['react'], ai: 'boss', dead: false },
    { id: 'cplusplus', ids: ['cplusplus'], ai: 'boss', dead: false },
  ];
  r = advApi.evaluatePicks('relic', ['cooler', 'bucket', 'star']);
  assert.equal(r.best.id, 'cooler', 'recommends cooler against multi-hit bosses (react/cplusplus) over bucket & star');
  assert.ok(r.results[2].score <= 10, 'scores flavor-only star relic near bottom');

  // Shop mode ranks affordable buys ahead of unaffordable items
  r = advApi.evaluatePicks('relic', [{ id: 'ssd', price: 150 }, { id: 'cooler', price: 75 }], { shop: true });
  assert.equal(r.results[0].affordable, false, 'marks 150G ssd unaffordable at 80G');
  assert.equal(r.best.id, 'cooler', 'ranks affordable 75G cooler as BUY #1 over unaffordable 150G ssd');

  // Dark Mode bonus gold relic penalized heavily (0 gold mode) vs badge (Turn-1 anti-revive!)
  advState.run = {
    hp: 60, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_baidu' }, { id: 'dk_water' }],
  };
  advState.world.s.foes = [{ id: 'zb_wrapper', ids: ['zb_wrapper'], dead: false }];
  r = advApi.evaluatePicks('relic', ['bonus', 'badge']);
  assert.equal(r.best.id, 'badge', 'recommends badge (T1 anti-revive) and heavily penalizes bonus gold relic in Dark Mode');
  assert.ok(r.results[0].score < 30, 'bonus gold relic penalized in 0-gold Dark Mode');

  // 6g. Hard Mode AI bug penalties (`halt` + `blood` heavily downgrade an otherwise strong card!)
  advState.run = { hp: 50, maxHp: 75, gold: 100, ch: 1, hard: { left: 10 }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  advState.world.s.foes = [];
  r = advApi.evaluatePicks('card', [{ id: 'zero_cost', bugs: ['halt', 'blood'] }, { id: 'zero_cost' }]);
  assert.equal(r.results[1].rank, 1, 'prefers clean zero_cost over halt+blood bugged zero_cost');
  assert.ok(r.results[1].score - r.results[0].score >= 25, 'applies strong penalty for halt+blood Hard Mode bugs');

  // 6h. Mixed Shop ranks Cards and Relics independently so BOTH top card and top relic get rank #1!
  advState.run = { hp: 60, maxHp: 75, gold: 200, ch: 1, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  r = advApi.evaluatePicks(
    'mixed',
    [
      { kind: 'card', id: 'println', price: 45 },
      { kind: 'card', id: 'zero_cost', price: 75 },
      { kind: 'relic', id: 'star', price: 80 },
      { kind: 'relic', id: 'ssd', price: 140 },
    ],
    { shop: true }
  );
  assert.equal(r.results[1].rank, 1, 'mixed shop crowns top card (zero_cost) as BUY #1');
  assert.equal(r.results[3].rank, 1, 'mixed shop independently crowns top relic (ssd) as BUY #1');

  // 6i. NG+ Slay full-heal mode penalizes pure heal cards (`dk_medkit`) AND defensive relics (`bodhi`) vs `ssd`!
  advState.run = { hp: 100, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: ['ds_harness'], beaten: [], deck: [{ id: 'ds_punch' }] };
  r = advApi.evaluatePicks('card', [{ id: 'dk_medkit' }, { id: 'ds_charge' }]);
  assert.equal(r.best.id, 'ds_charge', 'penalizes pure heal dk_medkit in NG+ full-heal slay mode');
  r = advApi.evaluatePicks('relic', ['bodhi', 'ssd']);
  assert.equal(r.best.id, 'ssd', 'ranks ssd draw relic ahead of passive block bodhi in NG+ full-heal slay mode');

  // 6j. Card Upgrade (`upgrade`) recommendations: prioritizes -1 Cost (`dk_ups`), 2x->3x `bench` in RIIR deck, and avoids `wear: 1`!
  advState.run = {
    hp: 55, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'dk_baidu' }, { id: 'dk_ups' }, { id: 'dk_kr', wear: 1 }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'dk_baidu' }, { id: 'dk_ups' }, { id: 'dk_kr', wear: 1 }]);
  assert.equal(r.best.id, 'dk_ups', 'recommends upgrading dk_ups (-1 Cost) over basic dk_baidu and 1-wear dk_kr');
  assert.ok(r.results[2].score < r.results[1].score, 'penalizes upgrading 1-wear dk_kr that is about to break');

  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'riir' }, { id: 'riir' }, { id: 'flyer' }, { id: 'bench' }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'println' }, { id: 'bench' }]);
  assert.equal(r.best.id, 'bench', 'recommends upgrading bench (2x->3x RIIR) in RIIR deck over println');

  // 6k. Card Remove (`remove`) recommendations: shreds permanent `debt` #1, `halt`-bugged cards, dead `martyr`, and basic starters over core staples!
  advState.run = {
    hp: 60, maxHp: 75, gold: 80, ch: 2, relics: [], beaten: [],
    deck: [{ id: 'zero_cost' }, { id: 'println' }, { id: 'debt' }, { id: 'martyr' }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'debt', 'recommends deleting permanent debt curse as DEL #1');
  assert.ok(r.results[0].score < r.results[1].score, 'keeps core zero_cost over basic starter println');
  assert.ok(r.results[3].score > r.results[0].score, 'recommends removing dead martyr (0 RIIR) over core zero_cost');
  assert.ok(r.results[3].score >= 65 && r.results[3].reasons.includes('Dead Card'), 'flags dead martyr (0 RIIR) as Dead Card instead of self-counting into profile.riir');

  advState.run.deck = [{ id: 'zero_cost' }, { id: 'pain' }];
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'pain', 'flags dead pain (0 self-dmg) for removal instead of self-counting into profile.unsafe');
  assert.ok(r.results[1].reasons.includes('Dead Card'), 'labels dead pain as Dead Card');

  advState.run = {
    hp: 55, maxHp: 75, gold: 80, ch: 1, hard: { left: 10 }, relics: [], beaten: [],
    deck: [{ id: 'zero_cost' }, { id: 'println', bugs: ['halt'] }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'println', 'recommends removing halt-bugged card over clean zero_cost');

  // 6l. Card Copy (`copy`) recommendations: avoids non-stacking `static_life`, prefers upgraded core staple!
  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'static_life' }, { id: 'zero_cost', up: true }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('copy', advState.run.deck);
  assert.equal(r.best.id, 'zero_cost', 'recommends copying upgraded zero_cost and avoids non-stackable static_life');
  assert.ok(r.results[0].score < 35, 'penalizes copying non-stackable static_life');

  // 6m. Self-duplicate fix: a SINGLE `static_life` in deck is protected from Remove and rewarded for Upgrade (-1 Cost), while a 2nd duplicate IS flagged for Remove!
  advState.run = {
    hp: 65, maxHp: 75, gold: 50, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'static_life' }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'println', 'keeps sole static_life and recommends deleting basic starter println');
  assert.ok(r.results[0].score < 30, 'sole static_life gets low removal score instead of false self-duplicate');

  r = advApi.evaluatePicks('upgrade', advState.run.deck);
  assert.equal(r.best.id, 'static_life', 'recommends upgrading sole static_life (-1 Cost) without self-duplicate penalty');
  assert.ok(r.results[0].score >= 70, 'sole static_life upgrade scores >= 70');

  advState.run.deck = [{ id: 'static_life' }, { id: 'static_life' }, { id: 'zero_cost' }];
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.equal(r.best.id, 'static_life', 'still recommends deleting redundant 2nd copy of static_life');

  // 6n. Empty `up: {}` (`ds_price`) scores No Effect (5); `x_blame`, `inj_ignore` (confuse), `ub` (lo/hi) upgrade accurately; `x_mock` counts as vuln source!
  advState.run = {
    hp: 100, maxHp: 150, gold: 0, ch: 2, dark: { ng: true, slay: true, light: 100 }, relics: [], beaten: [],
    deck: [{ id: 'ds_price' }, { id: 'ds_punch' }, { id: 'x_blame' }, { id: 'inj_ignore' }, { id: 'ub' }],
  };
  r = advApi.evaluatePicks('upgrade', advState.run.deck);
  assert.equal(r.results[0].score, 5, 'flags empty up:{} ds_price as No Effect (score 5)');
  assert.equal(r.results[0].tag, 'No Effect', 'labels ds_price upgrade as No Effect');
  assert.ok(!r.results[2].tag.includes('No RIIR'), 'x_blame upgrade is not misclassified as No RIIR');
  assert.ok(r.results[3].tag.includes('Confuse'), 'inj_ignore upgrade recognizes +1 Confuse');
  assert.ok(r.results[4].tag.includes('Dmg'), 'ub upgrade recognizes lo/hi average damage gain');

  advState.run = {
    hp: 60, maxHp: 75, gold: 0, ch: 2, dark: { light: 60 }, relics: [], beaten: [],
    deck: [{ id: 'x_mock' }, { id: 'x_mock' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'dk_highbeam' }]);
  assert.ok(!r.results[0].tag.includes('No Vuln'), 'counts x_mock as AoE vuln source for dk_highbeam');

  advState.run = { hp: 60, maxHp: 75, gold: 50, ch: 2, relics: [], beaten: [], deck: [{ id: 'println' }] };
  const vibeNoGuard = advApi.evaluatePicks('card', [{ id: 'tab_vibe' }]).results[0].score;
  advState.run.relics = ['gitignore'];
  const vibeWithGuard = advApi.evaluatePicks('card', [{ id: 'tab_vibe' }]).results[0].score;
  assert.ok(vibeWithGuard > vibeNoGuard + 10, 'tab_vibe scores significantly higher when gitignore blocks its 2 halluc junk cards');

  // 6o. Hard Mode AI Forge: prompt scoring (degraded model boosts safer `mech` cards) & Stage 2 Take / Redo / Drop decisions!
  advState.run = { hp: 55, maxHp: 75, gold: 80, ch: 1, hard: { left: 10 }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  advState.world.s.foes = [];
  const forgePrompts = advApi.evaluatePicks('card', [{ id: 'x_jab' }, { id: 'x_paste' }, { id: 'x_token' }], { forge: true, degraded: true });
  assert.equal(forgePrompts.best.id, 'x_token', 'Forge Stage 1 ranks x_token (0E +2E) ahead of x_jab');
  assert.ok(forgePrompts.results[1].reasons.includes('Safer Bugs'), 'Forge Stage 1 gives mech card x_paste Safer Bugs bonus on degraded GPT-4o model');

  const forgeGood = advApi.evaluateForge('x_token', ['patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeGood.action, 'take', 'Forge Stage 2 recommends TAKE for strong x_token with minor bug');

  const forgeBadRedo = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeBadRedo.action, 'redo', 'Forge Stage 2 recommends REDO on 1st attempt when strong x_token rolls halt+rm bugs on non-degraded model');

  const forgeBadDropDegraded = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: true });
  assert.equal(forgeBadDropDegraded.action, 'drop', 'Forge Stage 2 recommends DROP instead of wasting gold on REDO when model is already degraded');

  const forgeBadDropNoGold = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: false, attempts: 1, degraded: false });
  assert.equal(forgeBadDropNoGold.action, 'drop', 'Forge Stage 2 recommends DROP when cursed with halt+rm and cannot afford Redo');

  // Pro bill protection: when `left <= 15` and `gold - 10 < nextBill`, refuses REDO so player doesn't lose Pro plan!
  advState.run = { hp: 55, maxHp: 75, gold: 40, ch: 1, hard: { left: 10, no: 1, heat: 0, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const forgeBillTight = advApi.evaluateForge('x_token', ['halt', 'rm'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeBillTight.action, 'drop', 'Forge Stage 2 refuses REDO when spending 10G would miss upcoming Pro bill');
  assert.equal(forgeBillTight.sub, 'SAVE FOR BILL', 'labels bill-protected decision as SAVE FOR BILL');

  // 52..61 score band + hidden soft-degradation (`1.5 <= heat < 2.5`, no DOM `.limit` yet!):
  // Cool GPT-5 (`heat: 0.5`) recommends REDO on a high-ceiling card hit by heavy non-halt bugs (e.g. forget+patch2 on x_burst);
  // Warm GPT-5 (`heat: 2.0`) takes `OK PICK` instead of burning 10G + pushing heat into full degradation!
  advState.run = { hp: 55, maxHp: 75, gold: 90, ch: 1, hard: { left: 40, no: 1, heat: 0.5, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const forgeMidCool = advApi.evaluateForge('x_burst', ['forget', 'patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeMidCool.action, 'redo', 'Forge Stage 2 recommends REDO in 52..61 band when heat is cool (<1.5) and heavy bugs ruined top card');

  advState.run.hard.heat = 2.0;
  const forgeMidWarm = advApi.evaluateForge('x_burst', ['forget', 'patch2'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeMidWarm.action, 'take', 'Forge Stage 2 avoids risky REDO on moderate bugs during hidden soft degradation (1.5<=heat<2.5)');

  // Double heavy bugs (`forget`+`slow`, -28 pts) on S-tier `x_token` recommends REDO when cool, but TAKE (SAVE FOR BILL) when Pro bill is tight!
  advState.run.hard.heat = 0.5;
  const forgeDoubleHeavy = advApi.evaluateForge('x_token', ['forget', 'slow'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeDoubleHeavy.action, 'redo', 'Forge Stage 2 recommends REDO when S-tier x_token gets hit by -28pt double heavy bugs at cool heat');
  advState.run.gold = 40;
  advState.run.hard.left = 10;
  const forgeDoubleHeavyBill = advApi.evaluateForge('x_token', ['forget', 'slow'], { canRedo: true, attempts: 1, degraded: false });
  assert.equal(forgeDoubleHeavyBill.action, 'take', 'Forge Stage 2 keeps playable x_token instead of risking Pro bill default');
  assert.equal(forgeDoubleHeavyBill.sub, 'SAVE FOR BILL', 'labels bill-protected take as SAVE FOR BILL');
  advState.run.gold = 90;
  advState.run.hard.left = 40;

  // `mech` card (`x_paste`) always rolls 1 mild bug even on degraded GPT-4o (`heat: 2.6`) -> still recommends SAFE REDO on heavy level-1 bug (`forget`)!
  advState.run.hard.heat = 2.6;
  const forgeMechRedo = advApi.evaluateForge('x_paste', ['forget'], { canRedo: true, attempts: 1, degraded: true });
  assert.equal(forgeMechRedo.action, 'redo', 'Forge Stage 2 still recommends SAFE REDO for mech card x_paste with forget bug on degraded tier 2');
  assert.equal(forgeMechRedo.sub, 'SAFE REDO', 'labels mech-card safe redo as SAFE REDO');

  // 6p. Endless Loop Route Advisor: prioritizes Low HP Heal at 30% HP, and Free 2 Chests (`leak` + `bucket`) + Free Relic at full HP!
  advState.run = { hp: 22, maxHp: 75, gold: 50, ch: 1, loop: { depth: 2 }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  let routeRes = advApi.evaluatePicks('route', [
    { rule: 'friday', perk: 'gold' },
    { rule: 'warm', perk: 'heal' },
  ]);
  assert.equal(routeRes.best.id, 'warm:heal', 'recommends warm+heal Endless route when HP is low (22/75)');

  advState.run = { hp: 72, maxHp: 75, gold: 50, ch: 1, loop: { depth: 3 }, relics: ['bucket'], beaten: [], deck: [{ id: 'println' }] };
  routeRes = advApi.evaluatePicks('route', [
    { rule: 'leak', perk: 'relic' },
    { rule: 'gray', perk: 'heal' },
  ]);
  assert.equal(routeRes.best.id, 'leak:relic', 'recommends leak+relic route when bucket relic negates leakmem for 2 free chests');

  // 6q. Hard Mode Bug `boost` credit (`blood` 1.35x on `x_burst` adds Boost x1.35; `godMode` beats clean; `x_token` 0 dmg/blk gets NO fake boost)
  advState.run = { hp: 60, maxHp: 75, gold: 80, ch: 1, hard: { left: 40, no: 1, heat: 0 }, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }] };
  const burstClean = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: [] }]).results[0];
  const burstBlood = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: ['blood'] }]).results[0];
  assert.ok(burstBlood.reasons.includes('Boost x1.35'), 'credits 1.35x dmg boost on blood-bugged x_burst');
  advH.cfg.godMode = true;
  const burstBloodGod = advApi.evaluatePicks('card', [{ id: 'x_burst', bugs: ['blood'] }]).results[0];
  assert.ok(burstBloodGod.score > burstClean.score, 'on godMode, blood-bugged x_burst scores higher than clean x_burst due to free 1.35x boost');
  advH.cfg.godMode = false;
  const tokHalt = advApi.evaluatePicks('card', [{ id: 'x_token', bugs: ['halt'] }]).results[0];
  assert.ok(!tokHalt.reasons.some(r => r.startsWith('Boost ')), 'does not give fake dmg/blk boost credit to 0-dmg utility card x_token');

  // 6r. Gameplay Choices Modal Advisor (Opening Boon, Campfire, Hard Mode ATM, Mystery Events)
  advState.run = { hp: 65, maxHp: 75, gold: 40, ch: 1, relics: [], beaten: [], deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'x_burst' }] };
  let chRes = advApi.evaluatePicks('choice', [{ id: 'boon_book' }, { id: 'boon_pack' }, { id: 'boon_bless' }]);
  assert.equal(chRes.best.id, 'boon_pack', 'Opening Boon prefers Epic+ Card Pack over starter upgrade');

  advState.run.hp = 24;
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_max' }]);
  assert.equal(chRes.best.id, 'camp_heal', 'Campfire recommends Heal at low HP (24/75)');
  advState.run.hp = 72;
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_max' }]);
  assert.equal(chRes.best.id, 'camp_up', 'Campfire recommends Upgrade Core at full HP');
  advState.run.deck = [{ id: 'debt' }, { id: 'debt' }, { id: 'println' }];
  chRes = advApi.evaluatePicks('choice', [{ id: 'camp_heal' }, { id: 'camp_up' }, { id: 'camp_purge' }]);
  assert.equal(chRes.best.id, 'camp_purge', 'Ch2 Campfire prioritizes Purge Debt when deck has hidden debt bugs');

  // Hard Mode ATM: recommends early 20% discount when close to due (`left: 12`), but recommends Leave when far (`left: 44`)!
  advState.run = { hp: 60, maxHp: 75, gold: 80, ch: 1, hard: { left: 12, no: 1, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_early', price: 28 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_early', 'ATM recommends 20% off early renewal when bill is near (left=12)');
  advState.run.hard.left = 44;
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_early', price: 28 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_leave', 'ATM recommends leaving instead of wasting remaining steps (left=44)');
  advState.run.hard.free = true;
  chRes = advApi.evaluatePicks('choice', [{ id: 'atm_pay', price: 35 }, { id: 'atm_leave' }]);
  assert.equal(chRes.best.id, 'atm_pay', 'ATM prioritizes restoring Pro plan when defaulted to Free Plan');

  // Mystery Events: `sudo` Relic beats nop; `crash` heals at low HP; `fund` protects Hard Mode Pro bill!
  advState.run = { hp: 20, maxHp: 75, gold: 65, ch: 1, hard: { left: 10, no: 1, free: false }, relics: [], beaten: [], deck: [{ id: 'println' }] };
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_sudo_yes' }, { id: 'ev_nop' }]);
  assert.equal(chRes.best.id, 'ev_sudo_yes', 'sudo event recommends -7 MaxHP for a Relic');
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_crash_yes' }, { id: 'ev_crash_heal' }]);
  assert.equal(chRes.best.id, 'ev_crash_heal', 'crash event recommends +8 Heal over losing half HP at 20/75 HP');
  chRes = advApi.evaluatePicks('choice', [{ id: 'ev_fund_buy', price: 60 }, { id: 'ev_fund_gold' }]);
  assert.equal(chRes.best.id, 'ev_fund_gold', 'fund event takes +25 Gold instead of spending 60G and missing upcoming Pro bill');

  // 6s. Shop Services (`git rm` remove & `Code Review` upgrade) + Stacked Modal Isolation (`scanActiveChoices` scopes to topmost visible `.modal`)!
  advState.run = {
    hp: 65, maxHp: 75, gold: 120, ch: 1, relics: [], beaten: [],
    deck: [
      { id: 'debt' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'static_life' },
    ],
  };
  const shopMixed = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'println', kind: 'card', price: 45 },
      { id: 'star', kind: 'relic', price: 80 },
      { id: 'shop_upgrade', kind: 'service', price: 55 },
      { id: 'shop_remove', kind: 'service', price: 50 },
    ],
    { shop: true }
  );
  const rmEntry = shopMixed.results.find(x => x.id === 'shop_remove');
  const upEntry = shopMixed.results.find(x => x.id === 'shop_upgrade');
  assert.equal(rmEntry.rank, 1, 'Shop counter ranks 50G git rm #1 over weak star relic when deck has debt junk');
  assert.equal(rmEntry.tag, 'Shred Junk', 'labels junk-shredding git rm service as Shred Junk');
  assert.ok(upEntry.score >= 70, 'Shop counter scores 55G Code Review high when unupgraded -1 Cost static_life is in deck');
  assert.equal(upEntry.tag, 'Up: -1 Cost', 'labels Shop Code Review with best upgrade reason (Up: -1 Cost)');

  // Tight Hard Mode Pro bill penalizes Shop services (`Save For Bill`), and fully upgraded deck scores `Nothing To Up`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 75, ch: 1, hard: { left: 10, no: 1, free: false }, relics: [], beaten: [],
    deck: [{ id: 'debt', up: true }, { id: 'println', up: true }, { id: 'println', up: true }, { id: 'borrowck', up: true }, { id: 'borrowck', up: true }, { id: 'x_burst', up: true }],
  };
  const shopBill = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'shop_remove', kind: 'service', price: 50 },
      { id: 'shop_upgrade', kind: 'service', price: 55 },
    ],
    { shop: true }
  );
  assert.equal(shopBill.results[0].tag, 'Save For Bill', 'flags Shop git rm as Save For Bill when 75G-50G < 35G Pro bill');
  assert.equal(shopBill.results[1].score, 5, 'flags Shop Code Review as 5 when no upgradeable card remains');
  assert.equal(shopBill.results[1].tag, 'Nothing To Up', 'labels fully-upgraded Shop Code Review as Nothing To Up');

  // Stacked modal isolation in `scanActiveChoices`: opening Shredder/Press/Peek/Settings over Shop MUST hide Shop buy pills!
  const mkClassList = cls => {
    const set = new Set(String(cls || '').split(/\s+/).filter(Boolean));
    return { contains: c => set.has(c) };
  };
  const mkShopCard = id => ({
    disabled: false,
    classList: mkClassList('card onshelf'),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => null,
    parentElement: null,
  });
  const mkShopLot = (text, price, relicId = null) => ({
    disabled: false,
    textContent: text,
    classList: mkClassList('lot'),
    querySelector: sel => {
      if (sel.includes('.note')) return { textContent: String(price) };
      if (sel === '.relic' && relicId) return { style: { backgroundImage: `url(/relics/${relicId}.png)` }, getAttribute: () => '' };
      return null;
    },
  });
  const shopModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === 'button.card.onshelf[data-id]') return [mkShopCard('x_burst')];
      if (sel === 'button.lot:not(.sold)') {
        return [
          mkShopLot('bodhi 100', 100, 'bodhi'),
          mkShopLot('Code Review 55 用压印机升级一张牌。', 55),
          mkShopLot('git rm 50 用碎纸机删掉一张牌。', 50),
        ];
      }
      return [];
    },
  };
  const mkBenchCard = id => ({
    disabled: false,
    classList: mkClassList('card'),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => null,
  });
  const mkBenchModal = backdrop => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => backdrop };
      if (sel === '.chalk.slate') return { textContent: backdrop.includes('shredder') ? '删掉一张牌' : '升级一张牌' };
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return [{ querySelector: () => mkBenchCard('debt') }, { querySelector: () => mkBenchCard('println') }];
      return [];
    },
  });
  const shredderModal = mkBenchModal('assets/ui/shredder.webp');
  const pressModal = mkBenchModal('assets/ui/press.webp');
  const peekModal = { hidden: false, style: {}, classList: mkClassList('modal peek'), querySelector: () => null, querySelectorAll: () => [] };
  const settingsModal = { hidden: false, style: {}, classList: mkClassList('modal'), querySelector: () => null, querySelectorAll: () => [] };

  const mkDoc = modals => ({ querySelectorAll: sel => (sel === '.modal' ? modals : []) });
  const scanShopOnly = scanActiveChoices(mkDoc([shopModal]), new Map());
  assert.equal(scanShopOnly.shop, true, 'detects Shop when Shop is the topmost modal');
  assert.deepEqual(
    scanShopOnly.entries.map(e => `${e.kind}:${e.id}`),
    ['card:x_burst', 'relic:bodhi', 'service:shop_upgrade', 'service:shop_remove'],
    'Shop scan includes shelf card, relic, Code Review upgrade service, and git rm remove service'
  );

  const scanShopShred = scanActiveChoices(mkDoc([shopModal, shredderModal]), new Map());
  assert.equal(scanShopShred.kind, 'remove', 'when Shredder opens over Shop, detects ONLY remove (Shredder)');
  assert.equal(scanShopShred.shop, false, 'Shop buy pills are completely suppressed while Shredder is on top');
  assert.deepEqual(scanShopShred.entries.map(e => e.id), ['debt', 'println'], 'exposes Shredder deck cards for DEL #1');

  const scanShopPress = scanActiveChoices(mkDoc([shopModal, pressModal]), new Map());
  assert.equal(scanShopPress.kind, 'upgrade', 'when Press opens over Shop, detects ONLY upgrade (Press)');
  assert.equal(scanShopPress.shop, false, 'Shop buy pills are completely suppressed while Press is on top');

  assert.equal(scanActiveChoices(mkDoc([shopModal, peekModal]), new Map()), null, 'Peek over Shop hides all pills cleanly');
  assert.equal(scanActiveChoices(mkDoc([shopModal, settingsModal]), new Map()), null, 'Settings/Deck over Shop hides all pills cleanly');

  // 6t. Multi-page Bench persistent finished-slot tracking (fixes Upgrade 2x / Remove 2x Page 1 <-> Page 2 ping-pong!):
  //     When slot 11 (`coffee+`) gets `.made` on Page 2 during a multi-pick Press (before `run.deck` is mutated on close),
  //     flipping back to Page 1 MUST remember slot 11 is already upgraded and NOT send the user back to Page 2!
  const benchState = { modalEl: null, doneSlots: new Set() };
  const mkBenchCardOpt = (id, { made = false, up = false } = {}) => ({
    disabled: false,
    classList: mkClassList(['card', made ? 'made' : '', up ? 'up' : ''].filter(Boolean).join(' ')),
    getAttribute: a => (a === 'data-id' ? id : ''),
    querySelector: () => (up ? { textContent: `${id}+` } : null),
  });
  const mkPagedPressModal = (pageIdx, pockets, { hasLoaded = false } = {}) => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'assets/ui/press.webp' };
      if (sel === '.chalk.slate') return { textContent: '升级一张牌' };
      if (sel === 'button.crank, i.roll') return {};
      if (sel === '.card.loaded, .slice:not(.tank)') return hasLoaded ? {} : null;
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return pockets.map(c => ({ querySelector: () => c }));
      if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === pageIdx ? 'on' : '') }));
      return [];
    },
  });
  const sharedPressModal = mkPagedPressModal(1, [
    mkBenchCardOpt('println'),
    mkBenchCardOpt('println'),
    mkBenchCardOpt('println'),
    mkBenchCardOpt('zero_cost', { made: true, up: true }),
    null, null, null, null,
  ]);
  const scanPage2 = scanActiveChoices(mkDoc([sharedPressModal]), new Map());
  assert.ok(scanPage2.madeIndices.has(11), 'marks upgraded .made card at slot 11 on Page 2 in madeIndices');
  assert.equal(scanPage2.entries.some(e => e.slotIndex === 11), false, 'excludes already-upgraded slot 11 from Page 2 active entries');
  let doneMerged = syncBenchDoneSlots(benchState, scanPage2, 12);
  assert.ok(doneMerged.has(11), 'records slot 11 in persistent benchState on Page 2');

  // Now flip SAME press modal back to Page 1 (slots 0..7 are all unupgraded; slot 11 is no longer in DOM!)
  sharedPressModal.querySelectorAll = sel => {
    if (sel === '.leaf .pocket') return Array.from({ length: 8 }, () => ({ querySelector: () => mkBenchCardOpt('println') }));
    if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === 0 ? 'on' : '') }));
    return [];
  };
  const scanPage1 = scanActiveChoices(mkDoc([sharedPressModal]), new Map());
  doneMerged = syncBenchDoneSlots(benchState, scanPage1, 12);
  assert.ok(doneMerged.has(11), 'remembers already-upgraded slot 11 after flipping back to Page 1 (prevents Page 1 <-> Page 2 ping-pong)');

  // Closing the bench modal resets persistent `benchState` cleanly for the next Bench visit!
  doneMerged = syncBenchDoneSlots(benchState, null, 12);
  assert.equal(doneMerged.size, 0, 'clears benchState when Bench modal closes');

  // Shredder multi-pick: empty pocket persists ONLY when `!hasLoaded` (not while a card is temporarily loaded onto machine!)
  // Also verifies V9 encrypted pack `blob:` backdrop URLs still classify Shredder -> `remove`, Press -> `upgrade`, Copy -> `copy`,
  // and Shredder's permanent `.slice.tank` bin never causes `hasLoaded` to stay permanently true!
  const sharedShredModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    _loaded: true,
    getAttribute: a => (a === 'aria-label' ? '删掉一张牌' : ''),
    querySelector(sel) {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'blob:https://cubk.cn/5f4c8b21-1234-4abc-9def-0123456789ab' };
      if (sel === '.chalk.slate') return { textContent: '删掉一张牌 删掉的牌不会再回来。' };
      if (sel === '.slice.tank, button.start, i.pane') return {};
      if (sel === '.card.loaded, .slice:not(.tank)') return this._loaded ? {} : null;
      return null;
    },
    querySelectorAll: sel => {
      if (sel === '.leaf .pocket') return [mkBenchCardOpt('println'), null, null, null, null, null, null, null].map(c => ({ querySelector: () => c }));
      if (sel === 'nav.tabs > button') return [0, 1].map(i => ({ classList: mkClassList(i === 1 ? 'on' : '') }));
      return [];
    },
  };
  const scanShredLoaded = scanActiveChoices(mkDoc([sharedShredModal]), new Map());
  assert.equal(scanShredLoaded.kind, 'remove', 'V9 blob: backdrop URL with Shredder controls detects remove (never upgrade)');
  assert.equal(scanShredLoaded.hasLoaded, true, 'active card loaded into Shredder sets hasLoaded true');
  syncBenchDoneSlots(benchState, scanShredLoaded, 10);
  assert.equal(benchState.doneSlots.has(9), false, 'does NOT permanently commit temporarily loaded shredder slot 9 while hasLoaded is true');
  sharedShredModal._loaded = false;
  const scanShredDone = scanActiveChoices(mkDoc([sharedShredModal]), new Map());
  assert.equal(scanShredDone.hasLoaded, false, 'permanent .slice.tank bin alone does NOT keep hasLoaded true');
  syncBenchDoneSlots(benchState, scanShredDone, 10);
  assert.equal(benchState.doneSlots.has(9), true, 'permanently records shredded slot 9 once !hasLoaded so flipping to Page 1 skips it');
  assert.equal(benchState.doneSlots.has(10), false, 'ignores trailing empty pockets >= eligibleCount');

  // V9 blob: backdrop URL fallbacks: text-only Shredder, Press Upgrade, Press Copy, and blob: RelicShop badge!
  const mkBlobBench = ({ slate, aria = '', pressControls = false, shredControls = false }) => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal scene'),
    getAttribute: a => (a === 'aria-label' ? aria : ''),
    querySelector: sel => {
      if (sel === '.leaf') return {};
      if (sel === 'img.backdrop') return { getAttribute: () => 'blob:https://cubk.cn/99999999-aaaa-bbbb-cccc-dddddddddddd' };
      if (sel === '.chalk.slate') return { textContent: slate };
      if (sel === '.slice.tank, button.start, i.pane') return shredControls ? {} : null;
      if (sel === 'button.crank, i.roll') return pressControls ? {} : null;
      return null;
    },
    querySelectorAll: sel => (sel === '.leaf .pocket' ? [{ querySelector: () => mkBenchCard('println') }] : []),
  });
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '删掉一张牌 删掉的牌不会再回来。', aria: '删掉一张牌' })]), new Map()).kind,
    'remove',
    'V9 blob: Shredder detects remove via slate/aria fallback even without structural controls'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '挑两张牌删掉', shredControls: true })]), new Map()).kind,
    'remove',
    'V9 blob: custom-titled SQLite Shredder detects remove'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '升级一张牌 鼠标停在牌上可以看升级后的效果。', pressControls: true })]), new Map()).kind,
    'upgrade',
    'V9 blob: Press detects upgrade cleanly'
  );
  assert.equal(
    scanActiveChoices(mkDoc([mkBlobBench({ slate: '复制哪一张 多出来的那张跟原来的一样', pressControls: true })]), new Map()).kind,
    'copy',
    'V9 blob: Press Copy detects copy cleanly'
  );
  const blobRelicModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === '.row > button.rcard') {
        return [
          {
            disabled: false,
            querySelector: s =>
              s === '.relic'
                ? {
                    style: { backgroundImage: 'url("blob:https://cubk.cn/rel-1")' },
                    getAttribute: a => (a === 'data-tip-html' ? '<b>R&amp;D 徽章</b>测试' : ''),
                  }
                : s === 'b'
                  ? { firstChild: { textContent: 'R&D 徽章' }, textContent: 'R&D 徽章' }
                  : null,
          },
          {
            disabled: false,
            querySelector: s =>
              s === '.relic'
                ? {
                    style: { backgroundImage: 'url("blob:https://cubk.cn/rel-2")' },
                    getAttribute: a => (a === 'data-tip-html' ? '<b>菩萨护体</b>护盾' : ''),
                  }
                : null,
          },
        ];
      }
      return [];
    },
  };
  const scanBlobRelic = scanActiveChoices(mkDoc([blobRelicModal]), new Map([['R&D 徽章', 'badge'], ['菩萨护体', 'bodhi']]));
  assert.deepEqual(
    scanBlobRelic.entries.map(e => e.id),
    ['badge', 'bodhi'],
    'V9 blob: relic backgroundImage resolves relic IDs cleanly via data-tip-html (with entity decoding) and nameToId'
  );

  // Full 10-card starting deck Remove tie-break: Tank removes `println` over `borrowck` (NOT 98-tie!), NG+/Excess-Block removes `borrowck` over `println`!
  advState.run = {
    hp: 80, maxHp: 92, gold: 50, ch: 1, cls: 'tank', relics: [], beaten: [],
    deck: [
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
    ],
  };
  r = advApi.evaluatePicks('remove', [{ id: 'borrowck' }, { id: 'println' }]);
  assert.equal(r.best.id, 'println', 'Tank removes println strictly ahead of borrowck even with 4x copies of each (no 98 ceiling tie)');
  assert.ok(r.results[1].score > r.results[0].score, 'Tank println removal score visibly exceeds borrowck');

  advState.run = {
    hp: 150, maxHp: 150, gold: 120, ch: 1, dark: { ng: true, slay: true, light: 100 }, relics: [], beaten: [],
    deck: [
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  r = advApi.evaluatePicks('remove', [{ id: 'println' }, { id: 'borrowck' }]);
  assert.equal(r.best.id, 'borrowck', 'NG+ full-heal deck removes borrowck strictly ahead of println even when println appears first');

  // Shop `git rm` with ZERO junk cards does NOT falsely say `Shred Junk` and lets S-tier `ssd` win counter #1!
  advState.run = {
    hp: 65, maxHp: 75, gold: 180, ch: 1, relics: [], beaten: [],
    deck: [
      { id: 'println' }, { id: 'println' }, { id: 'println' }, { id: 'println' },
      { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' }, { id: 'borrowck' },
    ],
  };
  const shopCleanCounter = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'ssd', kind: 'relic', price: 150 },
      { id: 'shop_remove', kind: 'service', price: 50 },
    ],
    { shop: true }
  );
  assert.equal(shopCleanCounter.best.id, 'ssd', 'Shop counter ranks S-tier ssd ahead of basic starter trim when deck has 0 junk');
  assert.notEqual(shopCleanCounter.results[1].tag, 'Shred Junk', 'Shop git rm does not falsely label basic starter trim as Shred Junk');

  // 6u. Future-proof AGI `clone` infinite loop recommendations (Pick, Copy, Upgrade, Relics, and runtime `pickOf` patch guard!)
  advState.run = {
    hp: 70, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'clone', up: true }, { id: 'drop' }, { id: 'println' }, { id: 'borrowck' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'clone' }, { id: 'coffee' }, { id: 'println' }]);
  assert.equal(r.best.id, 'clone', 'AGI ranks 2nd clone #1 ahead of coffee when drop payoff is already in deck');
  assert.ok(r.results[0].reasons.includes('Clone Loop!'), 'AGI boosts picking 2nd clone as Clone Loop! when drop payoff is in deck');
  r = advApi.evaluatePicks('copy', [{ id: 'clone', up: true }, { id: 'drop' }]);
  assert.equal(r.best.id, 'clone', 'AGI recommends copying clone+ #1 to complete Clone Loop!');
  assert.ok(r.results[0].reasons.includes('Clone Loop!'), 'AGI labels copying 2nd clone as Clone Loop!');

  advState.run.deck = [{ id: 'clone' }, { id: 'clone' }, { id: 'drop' }, { id: 'println' }];
  r = advApi.evaluatePicks('card', [{ id: 'clone' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Loop Reliability'), 'AGI credits Loop Reliability for 3rd clone with loop payoff');
  r = advApi.evaluatePicks('upgrade', [{ id: 'clone' }, { id: 'drop' }]);
  assert.equal(r.best.id, 'clone', 'AGI prioritizes upgrading clone -> 0-cost clone+ to enable infinite loop');
  assert.ok(r.results[0].reasons.includes('Enables Loop'), 'AGI labels 1st clone upgrade as Enables Loop');

  r = advApi.evaluatePicks('relic', ['gpl', 'thermal', 'star']);
  assert.ok(r.results[0].reasons.includes('Clone Loop Win'), 'AGI scores gpl as Clone Loop Win with 2x clone engine');
  assert.ok(r.results[1].reasons.includes('Clone Loop Win'), 'AGI scores thermal as Clone Loop Win with 2x clone engine');

  // Runtime future-proof guard: if game patches `clone.pickOf` to block cloning `clone`, AGI immediately drops loop bonuses!
  advCards.clone.pickOf = c => c.id !== 'clone';
  r = advApi.evaluatePicks('relic', ['gpl', 'thermal']);
  assert.ok(!r.results[0].reasons.includes('Clone Loop Win'), 'AGI auto-disables gpl Clone Loop Win if game patches clone.pickOf');
  assert.ok(!r.results[1].reasons.includes('Clone Loop Win'), 'AGI auto-disables thermal Clone Loop Win if game patches clone.pickOf');
  delete advCards.clone.pickOf;

  // AGI `clone` + `fork_fork+` Super-Loop & `fork_upstream` synergy
  advState.run.deck = [{ id: 'clone' }, { id: 'fork_fork' }, { id: 'println' }];
  r = advApi.evaluatePicks('upgrade', [{ id: 'fork_fork' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Super-Loop!'), 'AGI boosts upgrading fork_fork -> 2 copies as Super-Loop! with clone in deck');
  r = advApi.evaluatePicks('card', [{ id: 'fork_upstream' }, { id: 'println' }]);
  assert.ok(r.results[0].reasons.includes('Clone Upstream'), 'AGI credits Clone Upstream synergy when clone is in deck');

  // 6v. Chapter 3 AGI: Ch3 card synergies (Debunk, Liq, Ch3-only Lever), all Ch3 relics, Ch3 upgrades, and Ch3 opening boons / campfires!
  advState.run = {
    hp: 68, maxHp: 75, gold: 80, ch: 3, relics: [], beaten: [],
    deck: [{ id: 'fc_chain' }, { id: 'fc_paper' }, { id: 'println' }, { id: 'borrowck' }],
  };
  advState.world.s.foes = [{ id: 'hotlist', ids: ['hotlist'], dead: false }, { id: 'chief', ids: ['chief'], ai: 'boss', dead: false }];
  r = advApi.evaluatePicks('card', [{ id: 'fc_proof' }, { id: 'lq_run' }]);
  assert.equal(r.best.id, 'fc_proof', 'AGI boosts Debunk engine fc_proof over unprimed lq_run when deck has debunkers');
  assert.ok(r.results[0].reasons.includes('Debunk Payoff'), 'labels fc_proof with Debunk Payoff synergy');

  advState.run.deck = [{ id: 'lq_add' }, { id: 'lq_51' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'lq_run' }, { id: 'fc_proof' }]);
  assert.equal(r.best.id, 'lq_run', 'AGI boosts Liq payoff lq_run when deck has liq generators');
  assert.ok(r.results[0].reasons.includes('Liq Payoff'), 'labels lq_run with Liq Payoff synergy');

  const stopCh3 = advApi.evaluatePicks('card', [{ id: 'lv_stop' }]).results[0].score;
  advState.run.ch = 1;
  const stopCh1 = advApi.evaluatePicks('card', [{ id: 'lv_stop' }]).results[0].score;
  assert.ok(stopCh3 > stopCh1 + 15, 'AGI values Ch3-only lv_stop much higher in Ch3 than outside Ch3');
  advState.run.ch = 3;

  // Ch3 Relics (`whitepaper`, `adblock`, `ledger`, `explorer`, `seed`, `crawler`, `stamp`)
  r = advApi.evaluatePicks('relic', ['whitepaper', 'pizza']);
  assert.equal(r.best.id, 'whitepaper', 'AGI ranks Ch3 whitepaper (Free 2x Lever) ahead of pizza in Ch3');
  assert.ok(r.results[0].reasons.includes('Free Lever'), 'labels whitepaper as Free Lever in Ch3');
  r = advApi.evaluatePicks('relic', ['adblock', 'ledger', 'explorer', 'seed']);
  assert.ok(r.results.every(x => x.score >= 60), 'AGI gives strong Ch3 scores to adblock, ledger, explorer & seed');

  // Ch3 Upgrades (`st_airdrop` +1 Copy, `lq_add` +1 Liq, `st_hodl` +2/Turn, `lv_margin` -2 Self HP)
  r = advApi.evaluatePicks('upgrade', [{ id: 'st_airdrop' }, { id: 'lq_add' }, { id: 'st_hodl' }, { id: 'lv_margin' }]);
  assert.ok(r.results[0].tag.includes('Copy'), 'recognizes st_airdrop +cards upgrade');
  assert.ok(r.results[1].tag.includes('Liq'), 'recognizes lq_add +liq upgrade');
  assert.ok(r.results[2].tag.includes('/Turn'), 'recognizes st_hodl +grow upgrade');
  assert.ok(r.results[3].tag.includes('Self HP'), 'recognizes lv_margin -hp upgrade');

  // Ch3 Opening Boon (`一包没拆的卡`) & Ch3 Campfire (`删一张牌` -> `camp_remove`, `升级一张牌 挑一张牌升级` -> `camp_up`) DOM scanning!
  const mkChoiceModal = texts => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.choices > button'
        ? texts.map(t => ({ textContent: t, disabled: false, classList: mkClassList('') }))
        : [],
  });
  const ch3BoonScan = scanActiveChoices(
    mkDoc([mkChoiceModal(['《形式化验证入门》 升级 2 张初始牌', '一枚没卖的币 获得 90 金币', '一包没拆的卡 从三张史诗或传说牌里挑一张'])]),
    new Map()
  );
  assert.deepEqual(
    ch3BoonScan?.entries.map(x => x.id),
    ['boon_book', 'boon_fund', 'boon_pack'],
    'scanActiveChoices recognizes all Ch3 opening boon choices'
  );
  const ch3CampScan = scanActiveChoices(
    mkDoc([mkChoiceModal(['睡一觉 回复一半生命', '升级一张牌 挑一张牌升级', '删一张牌 从牌库里删掉一张牌', '扩容 最大生命增加 8 点'])]),
    new Map()
  );
  assert.deepEqual(
    ch3CampScan?.entries.map(x => x.id),
    ['camp_heal', 'camp_up', 'camp_remove', 'camp_max'],
    'scanActiveChoices recognizes all 4 Ch3 campfire choices including camp_remove'
  );
  advState.run.deck = [{ id: 'debt' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('choice', [{ id: 'camp_remove' }, { id: 'camp_heal' }]);
  assert.equal(r.best.id, 'camp_remove', 'Ch3 campfire recommends camp_remove to remove junk at high HP');

  // 6w. V8 3D Vending Machine (`U8`, `.modal.vend .hot:not(.key)`), `bankrupt` full-heal tonic, Ch3 profile block powers, & `lv_margin` upgrade dedup!
  advState.run = {
    hp: 22, maxHp: 75, gold: 120, ch: 3, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'st_node' }, { id: 'st_multisig' }, { id: 'fc_archive' }],
    lab: {
      rate: 1, upgraded: 0, removed: 0,
      cards: [{ id: 'bankrupt', up: false, price: 35, sold: false }, { id: 'fc_chain', up: false, price: 45, sold: false }],
      relics: ['whitepaper'],
    },
  };
  advState.wv = null;
  const labStock = advApi.getShopStock();
  assert.equal(labStock.slots.A1.id, 'bankrupt', 'getShopStock reads FTX Lab STATE.run.lab when wv is unmounted');
  assert.equal(labStock.slots.B1.id, 'whitepaper', 'getShopStock resolves B1 relic from FTX Lab stock');
  assert.equal(labStock.slots.B3.id, 'shop_upgrade', 'getShopStock resolves B3 upgrade ticket');
  assert.equal(labStock.slots.B4.id, 'shop_remove', 'getShopStock resolves B4 remove ticket');

  const mkV8VendModal = () => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal vend'),
    querySelector: () => null,
    querySelectorAll: sel => {
      if (sel === 'button.hot:not(.key)') {
        return [
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A1 ' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A2 ' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B1 比特币白皮书' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B3 Code Review' : '') },
          { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B4 git rm' : '') },
        ];
      }
      return [];
    },
  });
  const v8VendScan = scanActiveChoices(mkDoc([mkV8VendModal()]), new Map(), labStock);
  assert.deepEqual(
    v8VendScan?.entries.map(x => `${x.kind}:${x.id}`),
    ['card:bankrupt', 'card:fc_chain', 'relic:whitepaper', 'service:shop_upgrade', 'service:shop_remove'],
    'scanActiveChoices parses V8 3D Vending Machine .hot:not(.key) buttons + live stock (cards, relics, B3/B4 tickets)'
  );

  // `bankrupt` full-heal tonic scores 94+ at low HP (22/75), drops to 16 at full HP, and 15 in God Mode!
  r = advApi.evaluatePicks('mixed', [{ id: 'bankrupt', kind: 'card', price: 35 }, { id: 'println', kind: 'card', price: 45 }], { shop: true });
  assert.equal(r.best.id, 'bankrupt', 'ranks bankrupt full-heal tonic #1 at 22/75 HP');
  assert.equal(r.results[0].tag, 'Full Heal!', 'labels low-HP bankrupt tonic as Full Heal!');
  advState.run.hp = 75;
  r = advApi.evaluatePicks('card', [{ id: 'bankrupt', price: 35 }], { shop: true });
  assert.equal(r.results[0].score, 16, 'scores bankrupt tonic at 16 when already at full HP');
  assert.equal(r.results[0].tag, 'Full HP', 'labels full-HP bankrupt tonic as Full HP');
  advH.cfg.godMode = true;
  r = advApi.evaluatePicks('card', [{ id: 'bankrupt', price: 35 }], { shop: true });
  assert.equal(r.results[0].tag, 'God Mode', 'labels bankrupt tonic as God Mode when godMode is ON');
  advH.cfg.godMode = false;

  // Ch3 defensive powers (`st_node`, `st_multisig`, `fc_archive`) count toward `profile.blocks` (no bogus `Needs Block`!)
  r = advApi.evaluatePicks('card', [{ id: 'borrowck' }]);
  assert.ok(!r.results[0].reasons.includes('Needs Block'), 'counts st_node/st_multisig/fc_archive toward profile.blocks');

  // `lv_margin` `-hp` upgrade no longer double-counts with redundant `Less Self-Dmg` label!
  r = advApi.evaluatePicks('upgrade', [{ id: 'lv_margin' }]);
  assert.ok(!r.results[0].reasons.includes('Less Self-Dmg'), 'does not double-count lv_margin -hp upgrade with redundant Less Self-Dmg');

  // 6u. Chapter 3 Hard Mode (`ops` / Hitman) AGI: `op_four` v 4->3 upgrade, `op_pain`/`op_sleeve` synergies, `op_nda` remove, rest & bluff choices!
  Object.assign(advCards, {
    op_stab: { id: 'op_stab', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    op_cut: { id: 'op_cut', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'blood', kw: [], n: { hp: 2, dmg: 12 }, up: { dmg: 16 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_twin: { id: 'op_twin', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'shade', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    op_vein: { id: 'op_vein', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'blood', kw: [], n: { hp: 3, dmg: 17 }, up: { dmg: 22 } },
    op_pain: { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1 }, up: { v: 2 } },
    op_four: { id: 'op_four', ops: true, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'shade', kw: [], n: { v: 4 }, up: { v: 3 } },
    op_sleeve: { id: 'op_sleeve', ops: true, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { n: 2 }, up: { n: 3 } },
    op_pop: { id: 'op_pop', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'shade', kw: [], n: { dmg: 8, per: 6 }, up: { dmg: 10, per: 9 } },
    op_rush: { id: 'op_rush', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'kill', kw: [], n: { dmg: 8, draw: 2 }, up: { dmg: 11 } },
    op_last: { id: 'op_last', ops: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'kill', kw: [], n: { dmg: 10, en: 2 }, up: { dmg: 14 } },
    op_nda: { id: 'op_nda', ops: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
  });
  Object.assign(advRelics, {
    coredump: { rarity: 'uncommon' },
    backup: { rarity: 'epic' },
    headphone: { rarity: 'uncommon' },
    chair: { rarity: 'common' },
  });
  advState.run = {
    hp: 40, maxHp: 62, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [],
    deck: [{ id: 'op_stab' }, { id: 'op_cut' }, { id: 'op_cut' }, { id: 'op_vein' }, { id: 'op_four' }, { id: 'op_nda' }],
  };
  r = advApi.evaluatePicks('upgrade', [{ id: 'op_four' }, { id: 'op_stab' }]);
  assert.equal(r.best.id, 'op_four', 'ranks op_four (4th->3rd 3x) top upgrade over op_stab');
  assert.ok(r.results[0].reasons.includes('4th->3rd 3x'), 'tags op_four v 4->3 reduction upgrade as 4th->3rd 3x');
  r = advApi.evaluatePicks('card', [{ id: 'op_pain' }, { id: 'op_stab' }]);
  assert.equal(r.best.id, 'op_pain', 'boosts op_pain in blood self-dmg deck');
  assert.ok(r.results[0].reasons.includes('Blood Engine'), 'tags op_pain with Blood Engine when deck has >=3 self-dmg cards');
  r = advApi.evaluatePicks('card', [{ id: 'op_sleeve' }, { id: 'op_stab' }]);
  assert.ok(r.results[0].reasons.includes('Combo Enabler'), 'tags op_sleeve as Combo Enabler with op_four in deck');
  r = advApi.evaluatePicks('remove', [{ id: 'op_nda' }, { id: 'op_stab' }, { id: 'op_four' }]);
  assert.equal(r.best.id, 'op_nda', 'recommends shredding op_nda junk #1');
  assert.ok(r.results[1].reasons.includes('Basic Starter'), 'recognizes op_stab as Basic Starter removal target');

  const mkOpsChoiceModal = labels => ({
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.choices > button'
        ? labels.map(text => ({ disabled: false, textContent: text }))
        : [],
  });
  const opsRestScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['包扎 回复一半生命', '磨刀 升级一张牌', '扔掉累赘 删掉一张牌'])]), new Map());
  assert.deepEqual(
    opsRestScan?.entries.map(e => e.id),
    ['camp_heal', 'camp_up', 'camp_remove'],
    'scanActiveChoices parses ops stairwell rest options cleanly'
  );
  const opsBluffScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['糊弄过去', '动手'])]), new Map());
  assert.deepEqual(
    opsBluffScan?.entries.map(e => e.id),
    ['ops_bluff_pass', 'ops_bluff_fight'],
    'scanActiveChoices parses ops blocker bluff options cleanly'
  );
  const stableEvScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['删掉一张牌，获得 45 金币', '什么都不发生'])]), new Map());
  assert.equal(stableEvScan?.entries[0]?.id, 'ev_stable_rm', 'ops rest matcher does NOT shadow ev_stable_rm event');
  const bluffEval = advApi.evaluatePicks('choice', opsBluffScan.entries);
  assert.equal(bluffEval.best.id, 'ops_bluff_pass', 'recommends bluffing past blocker on Ghost pacifist route');

  // Ops relic & conditional card audit checks: `coredump`, `weekly`, `backup`, `headphone`, `badge` (`op_pop`), and on-kill `op_rush`/`op_last`!
  advState.run = {
    hp: 55, maxHp: 62, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [],
    deck: [{ id: 'op_stab' }, { id: 'op_cut' }, { id: 'op_cut' }, { id: 'op_vein' }, { id: 'op_pop' }],
  };
  advState.world.s.foes = [];
  r = advApi.evaluatePicks('relic', [{ id: 'coredump' }, { id: 'weekly' }, { id: 'backup' }, { id: 'headphone' }, { id: 'badge' }]);
  assert.ok(r.results.find(x => x.id === 'coredump').reasons.includes('Self-Dmg -> Draw'), 'boosts coredump in ops blood self-dmg deck');
  assert.ok(r.results.find(x => x.id === 'weekly').reasons.includes('Run Sustain'), 'boosts weekly sustain in ops mode');
  assert.ok(r.results.find(x => x.id === 'backup').reasons.includes('Cheat Death'), 'boosts backup cheat-death in ops mode');
  assert.ok(r.results.find(x => x.id === 'headphone').reasons.includes('Blocks Weak'), 'boosts headphone vs ops guard/lobbyist weak makers');
  assert.ok(r.results.find(x => x.id === 'badge').reasons.includes('Pop Vuln Synergy'), 'boosts badge when deck owns op_pop');
  r = advApi.evaluatePicks('card', [{ id: 'op_rush' }, { id: 'op_last' }]);
  assert.ok(!r.results.find(x => x.id === 'op_rush').reasons.includes('Draw Engine'), 'does not mislabel on-kill op_rush as unconditional Draw Engine');
  assert.ok(!r.results.find(x => x.id === 'op_last').reasons.includes('Energy Engine'), 'does not mislabel on-kill op_last as unconditional Energy Engine');

  // V12 `op_pain` cap-at-4 duplicate penalty + Original Dark Mode (`dark0`) `dk0_*` AGI recognition!
  advCards.op_pain = { id: 'op_pain', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'blood', kw: [], n: { v: 1, max: 4 }, up: { v: 2 } };
  advState.run.deck.push({ id: 'op_pain' });
  r = advApi.evaluatePicks('card', [{ id: 'op_pain' }, { id: 'op_sleeve' }]);
  assert.ok(r.results.find(x => x.id === 'op_pain').reasons.includes('Capped at 4'), 'penalizes duplicate V12 op_pain with Capped at 4');

  Object.assign(advCards, {
    dk0_baidu: { id: 'dk0_baidu', dark: true, raw: true, type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    dk0_water: { id: 'dk0_water', dark: true, raw: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 5 }, up: { block: 8 } },
    dk0_reboot: { id: 'dk0_reboot', dark: true, raw: true, type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 0 }, up: { cost: 0 } },
    dk0_highbeam: { id: 'dk0_highbeam', dark: true, raw: true, type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 8, dmg: 14 }, up: { dmg: 20 } },
    dk0_generator: { id: 'dk0_generator', dark: true, raw: true, type: 'skill', target: 'self', cost: 2, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 }, up: { charge: 60 } },
  });
  advState.run = {
    hp: 40, maxHp: 75, gold: 0, ch: 2, dark: { light: 60, raw: true }, relics: [], beaten: [],
    deck: [{ id: 'dk0_baidu' }, { id: 'dk0_water' }, { id: 'dk0_reboot' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'dk0_highbeam' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_highbeam').reasons.includes('No Vuln'), 'penalizes unprimed dk0_highbeam with No Vuln');
  r = advApi.evaluatePicks('remove', [{ id: 'dk0_baidu' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_baidu').reasons.includes('Basic Starter'), 'recognizes dk0_baidu as Basic Starter removal target');
  advH.cfg.infLight = true;
  r = advApi.evaluatePicks('card', [{ id: 'dk0_generator' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_generator').reasons.includes('No Light Need'), 'penalizes dk0_generator under infLight');
  advH.cfg.infLight = false;
  advState.run.deck.push({ id: 'dk0_generator' }, { id: 'dk0_generator' });
  r = advApi.evaluatePicks('card', [{ id: 'dk0_generator' }, { id: 'dk_torch' }]);
  assert.ok(r.results.find(x => x.id === 'dk0_generator').reasons.includes('Too Many'), 'applies duplicate Too Many penalty to 3rd dk0_generator via normId');

  // 6v. V13 Traditional Chinese (`zh-TW` / `zh-HK`) DOM localization support via `localeTr`!
  const mockZhTw = s =>
    String(s)
      .replace(/内存/g, '記憶體')
      .replace(/缓存/g, '快取')
      .replace(/预热/g, '預熱')
      .replace(/硬盘/g, '硬碟')
      .replace(/升级/g, '升級')
      .replace(/删掉/g, '刪掉')
      .replace(/张/g, '張')
      .replace(/回复/g, '回復')
      .replace(/复制/g, '複製')
      .replace(/动手/g, '動手')
      .replace(/糊弄过去/g, '糊弄過去')
      .replace(/包扎/g, '包紮')
      .replace(/扔掉累赘/g, '扔掉累贅')
      .replace(/循环/g, '循環');
  const twChoiceScan = scanActiveChoices(
    mkDoc([mkOpsChoiceModal(['包紮 回復一半生命', '磨刀 升級一張牌', '扔掉累贅 刪掉一張牌'])]),
    new Map(),
    null,
    mockZhTw
  );
  assert.deepEqual(
    twChoiceScan?.entries.map(e => e.id),
    ['camp_heal', 'camp_up', 'camp_remove'],
    'scanActiveChoices parses Traditional Chinese (zh-TW/zh-HK) choices via localeTr'
  );
  const twBluffScan = scanActiveChoices(mkDoc([mkOpsChoiceModal(['糊弄過去', '動手'])]), new Map(), null, mockZhTw);
  assert.deepEqual(
    twBluffScan?.entries.map(e => e.id),
    ['ops_bluff_pass', 'ops_bluff_fight'],
    'scanActiveChoices parses Traditional Chinese ops bluff choices'
  );
  const twRouteModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.routes > button.route'
        ? [
            { disabled: false, querySelector: q => (q.includes('.law') ? { textContent: '記憶體不足' } : { textContent: '升級兩張牌' }) },
            { disabled: false, querySelector: q => (q.includes('.law') ? { textContent: '快取預熱' } : { textContent: '回復四成生命' }) },
          ]
        : [],
  };
  const twRouteScan = scanActiveChoices(mkDoc([twRouteModal]), new Map(), null, mockZhTw);
  assert.deepEqual(
    twRouteScan?.entries.map(e => e.rule),
    ['oom', 'warm'],
    'scanActiveChoices parses Traditional Chinese regional terms (記憶體不足 / 快取預熱) on route cards'
  );

  // 6x. Anti-bloat dynamic SKIP thresholds, non-diluting exemption, Shop SAVE GOLD / LEAVE & HUD skipBtn detection!
  advCards.filler_atk = { id: 'filler_atk', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 8 } };
  advCards.filler_blk = { id: 'filler_blk', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 7 } };
  advState.world.s.foes = [];

  // Thin deck (8 cards) takes ordinary attack/block cards (`recommendSkip === false`)
  advState.run = {
    hp: 65, maxHp: 75, gold: 120, ch: 1, relics: [], beaten: [],
    deck: Array.from({ length: 8 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' })),
  };
  r = advApi.evaluatePicks('card', [{ id: 'filler_atk' }, { id: 'filler_blk' }]);
  assert.equal(r.recommendSkip, false, 'thin 8-card deck takes ordinary upgrade over skipping');
  assert.equal(r.best.worthIt, true, 'thin 8-card deck marks best card worthIt=true');

  // Thick deck (22 cards) SKIPS mediocre cycling cards (`recommendSkip === true`, `Deck 22 / Weak`),
  // while STILL taking non-diluting 0-cost Move/Draw engine (`zero_cost`)!
  advState.run.deck = Array.from({ length: 22 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' }));
  r = advApi.evaluatePicks('card', [{ id: 'filler_atk' }, { id: 'filler_blk' }, { id: 'println' }]);
  assert.equal(r.recommendSkip, true, 'thick 22-card deck recommends SKIP when offered only mediocre cycling cards');
  assert.equal(r.skipReason, 'Deck 22 / Weak', 'labels thick-deck skip reason with current deck size');
  assert.equal(r.best.worthIt, false, 'unworthy reward cards have worthIt=false');

  r = advApi.evaluatePicks('card', [{ id: 'filler_atk' }, { id: 'zero_cost' }, { id: 'filler_blk' }]);
  assert.equal(r.recommendSkip, false, 'thick 22-card deck still takes non-diluting 0E Move Draw 3 (zero_cost)');
  assert.equal(r.best.id, 'zero_cost', 'selects non-diluting zero_cost on thick deck');
  assert.equal(r.best.worthIt, true, 'zero_cost stays worthIt=true on thick deck');
  assert.ok(!r.best.reasons.includes('Thick Deck'), 'non-diluting 0E Move/Draw card is exempt from Thick Deck penalty');

  // Mixed Shop on thick 22-card deck: strong `shop_remove` is worthIt=true while mediocre shelf card is worthIt=false (no bogus BUY #1 on shelf!)
  advState.run.deck[0] = { id: 'debt' };
  const thickShopMixed = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'filler_atk', kind: 'card', price: 50 },
      { id: 'filler_blk', kind: 'card', price: 50 },
      { id: 'shop_remove', kind: 'service', price: 50 },
    ],
    { shop: true }
  );
  assert.equal(thickShopMixed.recommendSkip, false, 'shop with high-value git rm does not recommend leaving');
  assert.equal(thickShopMixed.best.id, 'shop_remove', 'shop best prefers worthIt git rm over unworthy shelf card');
  assert.equal(thickShopMixed.results.find(x => x.id === 'filler_atk').worthIt, false, 'mediocre shelf card on 22-card deck has worthIt=false');
  assert.equal(thickShopMixed.results.find(x => x.id === 'shop_remove').worthIt, true, 'junk-shredding git rm has worthIt=true');

  // Shop with ONLY unworthy affordable items recommends `LEAVE` (`Save Gold`); unaffordable shop recommends `Low Gold`!
  const thickShopLeave = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'filler_atk', kind: 'card', price: 55 },
      { id: 'filler_blk', kind: 'card', price: 55 },
      { id: 'star', kind: 'relic', price: 110 },
    ],
    { shop: true }
  );
  assert.equal(thickShopLeave.recommendSkip, true, 'shop with only weak/overpriced items recommends LEAVE');
  assert.equal(thickShopLeave.skipReason, 'Save Gold', 'labels unworthy affordable shop leave reason as Save Gold');

  advState.run.gold = 10;
  const poorShopLeave = advApi.evaluatePicks(
    'mixed',
    [
      { id: 'zero_cost', kind: 'card', price: 85, poor: true },
      { id: 'shop_remove', kind: 'service', price: 50, poor: true },
    ],
    { shop: true }
  );
  assert.equal(poorShopLeave.recommendSkip, true, 'shop with zero affordable items recommends LEAVE');
  assert.equal(poorShopLeave.skipReason, 'Low Gold', 'labels unaffordable shop leave reason as Low Gold');

  // Shop `bankrupt` full-heal tonic at low HP stays worthIt=true even on a bloated 26-card deck (never enters deck!)
  advState.run = {
    hp: 20, maxHp: 75, gold: 100, ch: 3, relics: [], beaten: [],
    deck: Array.from({ length: 26 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' })),
  };
  const tonicShop = advApi.evaluatePicks('mixed', [{ id: 'bankrupt', kind: 'card', price: 40 }, { id: 'filler_atk', kind: 'card', price: 45 }], { shop: true });
  assert.equal(tonicShop.recommendSkip, false, 'low-HP bankrupt full-heal tonic overrides shop leave even on 26-card deck');
  assert.equal(tonicShop.results[0].worthIt, true, 'bankrupt tonic is exempt from thick-deck card threshold');

  // Copy Bench on thick 22-card deck: skips copying weak basic fillers, still copies high-value zero_cost
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: Array.from({ length: 22 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' })),
  };
  const copySkip = advApi.evaluatePicks('copy', [{ id: 'println' }, { id: 'borrowck' }]);
  assert.equal(copySkip.recommendSkip, true, 'Copy Bench recommends SKIP when thick 22-card deck only offers basic fillers');
  assert.equal(copySkip.skipReason, 'Deck 22 / Skip Copy', 'labels thick-deck Copy skip clearly');

  const copyTake = advApi.evaluatePicks('copy', [{ id: 'println' }, { id: 'zero_cost' }]);
  assert.equal(copyTake.recommendSkip, false, 'Copy Bench still recommends copying zero_cost on thick 22-card deck');
  assert.equal(copyTake.best.id, 'zero_cost', 'Copy Bench picks zero_cost #1');

  // DOM `skipBtn` resolution in `scanActiveChoices` for PickCard, Shop, Vending Machine, and AI Forge Stage 1!
  const fakeSkipBtn = { tagName: 'BUTTON', textContent: '都不要' };
  const pickModalWithSkip = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: sel => (sel.includes('.actions > button') ? fakeSkipBtn : null),
    querySelectorAll: sel =>
      sel === '.row > button.card[data-id]'
        ? [mkShopCard('filler_atk'), mkShopCard('filler_blk')]
        : [],
  };
  const pickScanSkip = scanActiveChoices(mkDoc([pickModalWithSkip]), new Map());
  assert.equal(pickScanSkip?.skipBtn, fakeSkipBtn, 'scanActiveChoices captures PickCard .actions > button as skipBtn');

  const fakeLeaveBtn = { tagName: 'BUTTON', textContent: '离开' };
  const vendModalWithLeave = {
    hidden: false,
    style: {},
    classList: mkClassList('modal vend'),
    querySelector: sel => (sel.includes('button.btn.leave') ? fakeLeaveBtn : null),
    querySelectorAll: sel =>
      sel === 'button.hot:not(.key)'
        ? [{ disabled: false, getAttribute: a => (a === 'aria-label' ? 'B4 git rm' : '') }]
        : [],
  };
  const vendScanLeave = scanActiveChoices(mkDoc([vendModalWithLeave]), new Map());
  assert.equal(vendScanLeave?.skipBtn, fakeLeaveBtn, 'scanActiveChoices captures Vending Machine button.btn.leave as skipBtn');

  // 6y. Event real upgrade/remove/copy scoring, Hard Mode shop billTight, Forge thick-deck threshold, & cross-mode Dead Card removal!
  advCards.fc_retract = { id: 'fc_retract', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: ['exhaust'], n: { draw: 2 } };
  advCards.op_wire = { id: 'op_wire', ops: true, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'shade', kw: ['exhaust'], n: { late: 2 } };
  advState.world.s.foes = [];

  // Campfire `camp_up` evaluates real best upgrade (`clone` loop -> -1 Cost) over ordinary starter `camp_remove`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'clone' }, { id: 'clone' }, { id: 'drop' }, { id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }],
  };
  r = advApi.evaluatePicks('choice', [{ id: 'camp_up' }, { id: 'camp_remove' }]);
  assert.equal(r.best.id, 'camp_up', 'camp_up prioritizes high-value clone loop upgrade over ordinary starter camp_remove');
  assert.ok(r.results[0].tag.startsWith('Up:'), `camp_up labels real top upgrade reason (got ${r.results[0].tag})`);

  // Campfire `camp_remove` recognizes `halt`-bugged card (`Shred Bug Card`) and beats ordinary `camp_up`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, hard: { left: 30, no: 1, free: false }, relics: [], beaten: [],
    deck: [{ id: 'x_burst' }, { id: 'println', bugs: ['halt'] }, { id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }],
  };
  r = advApi.evaluatePicks('choice', [{ id: 'camp_up' }, { id: 'camp_remove' }]);
  assert.equal(r.best.id, 'camp_remove', 'camp_remove prioritizes shredding halt-bugged card over ordinary x_burst upgrade');
  assert.equal(r.results[1].tag, 'Shred Bug Card', 'labels halt-bug campfire remove as Shred Bug Card');

  // Thick 24-card deck dilution on events: `ev_any_up` beats `ev_any_copy` (no worthy copy target), `ev_fund_gold` beats `ev_fund_buy`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 100, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'static_life' }, ...Array.from({ length: 23 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' }))],
  };
  r = advApi.evaluatePicks('choice', [{ id: 'ev_any_copy' }, { id: 'ev_any_up' }]);
  assert.equal(r.best.id, 'ev_any_up', 'thick 24-card deck chooses ev_any_up (-1 Cost static_life) over bloating with ev_any_copy');
  assert.equal(r.results[0].tag, 'Thick Deck Copy', 'labels bloated deck weak copy event as Thick Deck Copy');

  r = advApi.evaluatePicks('choice', [{ id: 'ev_fund_buy', price: 60 }, { id: 'ev_fund_gold' }]);
  assert.equal(r.best.id, 'ev_fund_gold', 'thick 24-card deck takes +25 Gold instead of paying 60G to bloat deck');
  assert.equal(r.results[0].tag, 'Thick Deck', 'labels thick-deck ev_fund_buy penalty as Thick Deck');

  // Hard Mode `isHardBillTight` applied consistently to Shop Cards and Shop Relics (`Save For Bill`)!
  advState.run = {
    hp: 65, maxHp: 75, gold: 70, ch: 1, hard: { left: 10, no: 1, free: false }, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }],
  };
  const billShopCard = advApi.evaluatePicks('card', [{ id: 'zero_cost', price: 50 }], { shop: true }).results[0];
  const billShopRelic = advApi.evaluatePicks('relic', [{ id: 'ssd', price: 50 }], { shop: true }).results[0];
  assert.ok(billShopCard.reasons.includes('Save For Bill'), 'Hard Mode billTight flags shop card with Save For Bill');
  assert.ok(billShopRelic.reasons.includes('Save For Bill'), 'Hard Mode billTight flags shop relic with Save For Bill');
  advState.run.gold = 150;
  const safeShopCard = advApi.evaluatePicks('card', [{ id: 'zero_cost', price: 50 }], { shop: true }).results[0];
  const safeShopRelic = advApi.evaluatePicks('relic', [{ id: 'ssd', price: 50 }], { shop: true }).results[0];
  assert.ok(safeShopCard.score > billShopCard.score + 10, 'shop card scores significantly higher once gold safely covers Pro bill');
  assert.ok(safeShopRelic.score > billShopRelic.score + 10, 'shop relic scores significantly higher once gold safely covers Pro bill');

  // Forge Stage 2 uses `getCardSkipThreshold(deckSize)`: thick 24-card deck drops mediocre Forge cards as `THICK DECK`,
  // while still taking S-tier non-diluting engine `x_token`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 90, ch: 1, hard: { left: 40, no: 1, heat: 2.8, free: false }, relics: [], beaten: [],
    deck: Array.from({ length: 24 }, (_, i) => ({ id: i % 2 ? 'println' : 'borrowck' })),
  };
  const thickForgeDrop = advApi.evaluateForge('x_wall', ['patch2'], { canRedo: false, attempts: 1, degraded: true });
  assert.equal(thickForgeDrop.action, 'drop', 'thick 24-card deck drops mediocre forged x_wall instead of diluting deck');
  assert.equal(thickForgeDrop.sub, 'THICK DECK', 'labels thick-deck Forge drop as THICK DECK');
  const thickForgeJabDrop = advApi.evaluateForge('x_jab', ['patch2'], { canRedo: false, attempts: 1, degraded: true });
  assert.equal(thickForgeJabDrop.action, 'drop', 'thick 24-card deck drops forged x_jab');
  assert.equal(thickForgeJabDrop.sub, 'THICK DECK', 'labels lightly-bugged thick-deck Forge drop as THICK DECK instead of AVOID BUGS');
  const thickForgeTake = advApi.evaluateForge('x_token', ['patch2'], { canRedo: false, attempts: 1, degraded: true });
  assert.equal(thickForgeTake.action, 'take', 'thick 24-card deck still takes S-tier 0E +2E x_token from Forge');

  // Expanded `Dead Card` detection in `scoreCardRemove`: cross-mode `fc_retract`, `fc_chain`, `op_wire`, and 0-exhaust `drop`!
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'fc_retract' }, { id: 'fc_chain' }, { id: 'op_wire' }, { id: 'println' }],
  };
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.ok(r.results[0].reasons.includes('Dead Card'), 'flags cross-mode fc_retract outside Ch3 as Dead Card');
  assert.ok(r.results[1].reasons.includes('Dead Card'), 'flags cross-mode fc_chain outside Ch3 as Dead Card');
  assert.ok(r.results[2].reasons.includes('Dead Card'), 'flags cross-mode op_wire outside Ops as Dead Card');

  advState.run.deck = [{ id: 'drop' }, { id: 'println' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('remove', advState.run.deck);
  assert.ok(r.results[0].reasons.includes('Dead Card'), 'flags 0-exhaust drop as Dead Card');

  advState.run.ch = 3;
  r = advApi.evaluatePicks('remove', [{ id: 'fc_retract' }, { id: 'println' }]);
  assert.ok(!r.results[0].reasons.includes('Dead Card'), 'does NOT flag fc_retract as Dead Card inside Ch3');

  // 6y. Energy-Cycle & Clone-Loop -> X-cost (`fearless` / `lv_ape`) pick & upgrade synergies!
  advCards.fearless = { id: 'fearless', type: 'attack', target: 'all', cost: 'X', rarity: 'epic', school: 'own', kw: [], n: { dmg: 8 }, up: { dmg: 11 } };
  advCards.x_dump = { id: 'x_dump', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', kw: [], n: { draw: 4 }, up: { draw: 5 } };
  advState.run = {
    hp: 65, maxHp: 75, gold: 90, ch: 1, relics: [], beaten: [],
    deck: [{ id: 'clone', up: true }, { id: 'fork_fork', up: true }, { id: 'coffee', up: true }, { id: 'zero_cost' }, { id: 'println' }, { id: 'borrowck' }],
  };
  r = advApi.evaluatePicks('card', [{ id: 'fearless' }, { id: 'filler_atk' }]);
  assert.equal(r.best.id, 'fearless', 'Clone Super-Loop + coffee deck prioritizes fearless X-cost finisher');
  assert.ok(r.best.reasons.includes('Loop X-Nuke'), 'labels fearless in Clone+Energy deck as Loop X-Nuke');

  advState.run.deck = [{ id: 'fearless' }, { id: 'coffee' }, { id: 'println' }, { id: 'println' }, { id: 'borrowck' }, { id: 'borrowck' }];
  r = advApi.evaluatePicks('card', [{ id: 'x_token' }, { id: 'zero_cost' }, { id: 'filler_atk' }]);
  assert.ok(r.results[0].reasons.includes('X-Cost Fuel'), 'labels 0E energy card x_token as X-Cost Fuel when deck has fearless');
  assert.ok(r.results[1].reasons.includes('Cycle Engine'), 'labels zero_cost as Cycle Engine when deck has fearless + energy');

  const upRes = advApi.evaluatePicks('upgrade', [{ id: 'fearless' }, { id: 'println' }]);
  assert.equal(upRes.best.id, 'fearless', 'fearless upgrade (+3/X AoE dmg) easily outscores basic println upgrade');
  assert.ok(upRes.best.reasons.includes('+3/X Dmg'), `labels fearless upgrade as +3/X Dmg instead of misleading +3 Dmg (got ${upRes.best.reasons})`);
  assert.ok(upRes.best.score >= 70, `fearless upgrade scores >=70 even in basic 1-energy deck (got ${upRes.best.score})`);
  advState.run.deck.push({ id: 'x_token' }, { id: 'zero_cost' }, { id: 'x_dump' });
  const cycleUpRes = advApi.evaluatePicks('upgrade', [{ id: 'fearless' }, { id: 'println' }]);
  assert.ok(cycleUpRes.best.score >= 82, `fearless upgrade scales to >=82 in full energy-cycle deck (got ${cycleUpRes.best.score})`);

  // 6z. V14 & Ops 3D Vending Machine (`up`/`cut` attached press/shredder + inline `.modal.vend.picking section.bench`),
  //     Ops `op_both` Pick Advisor caution, & V14 Production Mode `prod_clone` non-loopable probe!
  advCards.op_both = { id: 'op_both', ops: true, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'blood', kw: ['exhaust'], n: { mul: 2 }, up: { mul: 3 } };
  advCards.op_reap = { id: 'op_reap', ops: true, type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'kill', kw: [], n: { v: 3 }, up: { v: 5 } };
  advCards.prod_clone = { id: 'prod_clone', from: 'clone', pic: 'clone', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: ['exhaust'], pick: true, pickOf: e => e.id !== 'prod_clone', n: {}, up: { cost: 0 } };

  const opsVendStock = {
    rate: 1,
    upgraded: 1,
    removed: 0,
    cards: [
      { id: 'op_four', up: false, price: 158, sold: false },
      { id: 'op_sleeve', up: false, price: 46, sold: false },
    ],
    relics: ['chair'],
  };
  advState.run = {
    hp: 34, maxHp: 75, gold: 80, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [],
    deck: [{ id: 'op_stab' }, { id: 'op_stab' }, { id: 'op_cut' }, { id: 'op_four' }],
  };
  advState.world.s.stock = null;
  advState.wv = { hooks: { stock: () => opsVendStock } };
  const opsStock = advApi.getShopStock();
  assert.equal(opsStock?.slots?.A1?.id, 'op_four', 'solo Ops getShopStock reads A1 card via wv.hooks.stock() fallback');
  assert.equal(opsStock?.slots?.A1?.poor, true, 'Ops getShopStock marks 158G op_four unaffordable at 80G');
  assert.equal(opsStock?.slots?.up?.price, 75, 'V14 getShopStock populates up slot price (55 + 1*20 = 75)');
  assert.equal(opsStock?.slots?.cut?.price, 50, 'V14 getShopStock populates cut slot price (50 + 0*25 = 50)');

  // V14 Vending main screen hotspots (`A1..A5`, `B1..B2`, `up` = "升级 Code Review", `cut` = "删牌 git rm")
  const mkV14VendModal = (extraCls = '') => ({
    hidden: false,
    style: {},
    classList: mkClassList(`modal vend ${extraCls}`.trim()),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === 'button.hot:not(.key)'
        ? [
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A1 ' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'A2 ' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'B1 人体工学椅' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? '升级 Code Review' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? '删牌 git rm' : '') },
          ]
        : [],
  });
  const v14VendScan = scanActiveChoices(mkDoc([mkV14VendModal()]), new Map(), opsStock);
  assert.deepEqual(
    v14VendScan?.entries.map(e => `${e.kind}:${e.id}:${e.price}:${e.poor ? 1 : 0}`),
    ['card:op_four:158:1', 'card:op_sleeve:46:0', 'relic:chair:0:0', 'service:shop_upgrade:75:0', 'service:shop_remove:50:0'],
    'V14 Vending scanActiveChoices resolves A1..A2 cards, B1 relic, AND V14 up/cut hotspots with exact prices & poor flags'
  );
  // Traditional Chinese V14 labels via localeTr
  const tradTr = s => s.replace(/删/g, '刪').replace(/升/g, '升').replace(/牌/g, '牌');
  const v14VendTradScan = scanActiveChoices(
    mkDoc([{
      hidden: false,
      style: {},
      classList: mkClassList('modal vend'),
      querySelector: () => null,
      querySelectorAll: sel =>
        sel === 'button.hot:not(.key)'
          ? [
              { disabled: false, getAttribute: a => (a === 'aria-label' ? '升級 Code Review' : '') },
              { disabled: false, getAttribute: a => (a === 'aria-label' ? '刪牌 git rm' : '') },
            ]
          : [],
    }]),
    new Map(),
    opsStock,
    tradTr
  );
  assert.deepEqual(
    v14VendTradScan?.entries.map(e => `${e.id}:${e.price}`),
    ['shop_upgrade:75', 'shop_remove:50'],
    'V14 Vending scanActiveChoices resolves Traditional Chinese up/cut hotspots'
  );

  // V14 Inline Vending Bench (`.modal.vend.picking section.bench .deck`): detects remove & upgrade, hides on `.watching`!
  const mkV14VendBench = (mode, watching = false) => {
    const cards = [
      { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'op_stab' : ''), querySelector: () => null },
      { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'op_four' : ''), querySelector: () => null },
    ];
    const deckEl = { querySelectorAll: sel => (sel === 'button.card[data-id]' ? cards : []) };
    const benchEl = {
      querySelector: sel => {
        if (sel === 'h3') return { textContent: mode === 'rm' ? '删掉一张牌' : '升级一张牌' };
        if (sel === 'button.go') return { textContent: mode === 'rm' ? '删牌 50' : '升级 75' };
        if (sel === '.deck') return deckEl;
        if (sel === 'button.ghost') return { textContent: '先不用' };
        return null;
      },
      querySelectorAll: sel => (sel === 'button.card[data-id]' ? cards : []),
    };
    return {
      hidden: false,
      style: {},
      classList: mkClassList(`modal vend ${watching ? 'watching' : 'picking'}`),
      querySelector: sel => (sel === 'section.bench' ? benchEl : null),
      querySelectorAll: () => [],
    };
  };
  const v14RmBench = scanActiveChoices(mkDoc([mkV14VendBench('rm')]), new Map(), opsStock);
  assert.equal(v14RmBench?.kind, 'remove', 'V14 inline vending shredder detected as remove');
  assert.equal(v14RmBench?.vendBench, true, 'marks V14 inline vending bench with vendBench=true');
  assert.deepEqual(v14RmBench?.entries.map(e => e.id), ['op_stab', 'op_four'], 'scans all deck cards in V14 inline vending shredder');
  const v14UpBench = scanActiveChoices(mkDoc([mkV14VendBench('up')]), new Map(), opsStock);
  assert.equal(v14UpBench?.kind, 'upgrade', 'V14 inline vending press detected as upgrade');
  assert.equal(scanActiveChoices(mkDoc([mkV14VendBench('rm', true)]), new Map(), opsStock), null, 'hides pills during V14 vending .watching animation');

  // Ops `op_both` Pick Advisor warns on low HP without sustain, and improves with `op_reap` + healthy HP!
  advState.run = { hp: 28, maxHp: 75, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [], deck: [{ id: 'op_stab' }, { id: 'op_cut' }] };
  const lowHpBoth = advApi.evaluatePicks('card', [{ id: 'op_both' }, { id: 'op_four' }]);
  assert.equal(lowHpBoth.best.id, 'op_four', 'prefers op_four over risky op_both at low 28/75 HP');
  assert.ok(lowHpBoth.results[0].reasons.includes('Costs Half HP'), 'tags op_both with Costs Half HP at low HP');
  advState.run = { hp: 70, maxHp: 75, gold: 50, ch: 3, ops: { deaths: 0 }, relics: [], beaten: [], deck: [{ id: 'op_reap' }, { id: 'op_stab' }] };
  const sustainBoth = advApi.evaluatePicks('card', [{ id: 'op_both' }]).results[0];
  assert.ok(sustainBoth.score > lowHpBoth.results[0].score + 12, 'scores op_both higher with healthy HP + op_reap sustain');

  // V14 Production Mode `prod_*` AGI Advisor parity: `prod_fearless`, `prod_later`, `prod_inj_err`, `prod_st_node`, `prod_hand_artisan`!
  Object.assign(advCards, {
    prod_fearless: { id: 'prod_fearless', from: 'fearless', pic: 'fearless', type: 'attack', target: 'all', cost: 'X', rarity: 'rare', school: 'own', kw: [], n: { dmg: 7 }, up: { dmg: 10 } },
    prod_later: { id: 'prod_later', from: 'later', pic: 'later', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'own', kw: ['exhaust'], n: { en: 2, draw: 1 }, up: { draw: 2 } },
    prod_inj_err: { id: 'prod_inj_err', from: 'inj_err', pic: 'inj_err', ch: 2, type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { err: 2 }, up: { err: 3 } },
    prod_hand_artisan: { id: 'prod_hand_artisan', from: 'hand_artisan', pic: 'hand_artisan', ch: 2, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'hand', kw: [], n: { craft: 2 }, up: { craft: 4 } },
    prod_st_node: { id: 'prod_st_node', from: 'st_node', pic: 'st_node', ch: 3, type: 'power', target: 'self', cost: 1, rarity: 'uncommon', school: 'stake', kw: [], n: { v: 5 }, up: { v: 7 } },
    prod_lq_burn: { id: 'prod_lq_burn', from: 'lq_burn', pic: 'lq_burn', ch: 3, type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'pool', kw: [], pick: true, n: { liq: 1, draw: 1 }, up: { draw: 2 } },
  });
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, mode: 'prod', relics: [], beaten: [],
    deck: [{ id: 'prod_clone', up: true }, { id: 'println' }, { id: 'borrowck' }],
  };
  const prodCloneEval = advApi.evaluatePicks('card', [{ id: 'prod_clone' }]);
  assert.equal(prodCloneEval.profile.cloneLoopLegal, false, 'disables cloneLoopLegal in V14 prod mode where prod_clone has exhaust & non-self pickOf');
  assert.ok(!prodCloneEval.results[0].reasons.includes('Clone Loop!'), 'does NOT give bogus Clone Loop! bonus to V14 prod_clone');

  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, mode: 'prod', relics: [], beaten: [],
    deck: [{ id: 'coffee' }, { id: 'coffee' }, { id: 'zero_cost' }, { id: 'zero_cost' }, { id: 'prod_st_node' }, { id: 'prod_lq_burn' }],
  };
  const prodFearlessEval = advApi.evaluatePicks('card', [{ id: 'prod_fearless' }]);
  assert.ok(prodFearlessEval.profile.blocks >= 1, 'profile counts prod_st_node toward deck blocks');
  assert.ok(prodFearlessEval.profile.liqSources >= 1, 'profile counts prod_lq_burn toward liqSources');
  assert.ok(prodFearlessEval.results[0].reasons.includes('Energy Cycle'), 'credits prod_fearless with Energy Cycle synergy');

  advState.run.deck = [{ id: 'prod_fearless' }, { id: 'println' }];
  const prodLaterEval = advApi.evaluatePicks('card', [{ id: 'prod_later' }]);
  assert.ok(!prodLaterEval.results[0].reasons.includes('X-Cost Fuel'), 'prod_later (next-turn energy) does NOT receive bogus X-Cost Fuel bonus');

  advState.world.s.foes = [{ id: 'viberust', dead: false, ai: 'boss' }];
  const prodInjErrEval = advApi.evaluatePicks('card', [{ id: 'prod_inj_err' }]);
  assert.ok(prodInjErrEval.results[0].reasons.includes('Vibe Counter'), 'credits prod_inj_err with Vibe Counter against viberust');
  advState.world.s.foes = [];

  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 2, mode: 'prod', relics: [], beaten: [],
    deck: [{ id: 'prod_hand_artisan' }, { id: 'prod_hand_artisan' }, { id: 'println' }],
  };
  const prodDupRm = advApi.evaluatePicks('remove', [{ id: 'prod_hand_artisan' }, { id: 'println' }]);
  assert.ok(prodDupRm.results[0].reasons.includes('Duplicate Power'), 'flags duplicate non-stacking prod_hand_artisan for removal');
  const prodCopyRes = advApi.evaluatePicks('copy', [{ id: 'prod_hand_artisan' }, { id: 'println' }]);
  assert.ok(prodCopyRes.results[0].reasons.includes('Non-Stackable'), 'penalizes copying non-stacking prod_hand_artisan');

  // V15 Lab Rush (`side: 'rush'`), Side Alameda (`side: 'alameda'`), Co-op mainline `prod`, & Vending `.swap` exclusion!
  advState.world.s.foes = [{ id: 'chief', dead: false, ai: 'boss' }, { id: 'clawd', dead: false, ai: 'boss' }];
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 3, mode: 'prod', side: 'rush', round: 1, relics: [], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }],
  };
  const rushRelics = advApi.evaluatePicks('relic', ['major', 'firewall', 'coroutine']);
  assert.equal(rushRelics.profile.isRush, true, 'profile detects V15 Lab Rush mode');
  assert.equal(rushRelics.profile.earlyGame, true, 'Lab Rush round 1 is earlyGame');
  assert.equal(rushRelics.best.id, 'major', 'Lab Rush favors endless major scaling over non-triggering firewall/coroutine');
  assert.ok(rushRelics.results[1].reasons.includes('No End-Turn'), 'penalizes firewall in real-time Lab Rush');

  advState.run = {
    hp: 75, maxHp: 75, gold: 260, ch: 3, mode: 'prod', side: 'alameda', relics: ['jvm', 'oracle'], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'fc_paper' }, { id: 'fc_chain' }],
  };
  const alamedaRelics = advApi.evaluatePicks('relic', ['keyboard', 'ssd', 'standing', 'intern', 'explorer', 'stamp', 'whitepaper', 'ledger', 'bonus', 'firewall']);
  assert.equal(alamedaRelics.profile.isSideAlameda, true, 'profile detects V15 Side Alameda mode');
  assert.equal(alamedaRelics.profile.hasCh3FakeMakers, false, 'Side Alameda ignores dummy seed-7 map foes (no fake makers)');
  assert.equal(alamedaRelics.best.id, 'keyboard', 'Side Alameda prefers beat-refreshing keyboard over 0-trigger ssd/standing/intern/explorer/stamp/whitepaper/ledger/bonus/firewall');
  assert.ok(alamedaRelics.results[1].reasons.includes('No Turn-2 Draw'), 'penalizes 0-trigger ssd in real-time Side Alameda');
  assert.ok(alamedaRelics.results[4].reasons.includes('No Fakes'), 'penalizes 0-trigger explorer in Side Alameda despite starter fc_paper/fc_chain');
  assert.ok(alamedaRelics.results[6].reasons.includes('No Auto-Lever'), 'penalizes whitepaper in Side Alameda when deck has no lv_100x/lv_perp');
  assert.ok(alamedaRelics.results[7].reasons.includes('No Panic Sell'), 'penalizes ledger in real-time mode where panicSell never runs');
  assert.ok(alamedaRelics.results[8].reasons.includes('Last Fight Only'), 'penalizes bonus gold relic in single-fight Side Alameda');

  // With `lv_100x` in deck, `whitepaper` becomes Auto-Lever Free in Side Alameda, and `gpl` gets Trade -> Block!
  advState.run.deck.push({ id: 'lv_100x' });
  const alamedaLeverRelics = advApi.evaluatePicks('relic', ['whitepaper', 'gpl', 'ssd']);
  assert.ok(alamedaLeverRelics.results[0].reasons.includes('Auto-Lever Free'), 'credits whitepaper in Side Alameda when lv_100x is in deck');
  assert.ok(alamedaLeverRelics.results[1].reasons.includes('Trade -> Block'), 'credits gpl in Side Alameda for temp trade cards');

  // Side Alameda remove bench flags `fc_proof` as Dead Card when no `fc_bait` is owned!
  advState.run = {
    hp: 75, maxHp: 75, gold: 260, ch: 3, mode: 'prod', side: 'alameda', relics: ['jvm', 'oracle'], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'fc_paper' }, { id: 'fc_chain' }, { id: 'fc_proof' }],
  };
  const alamedaRm = advApi.evaluatePicks('remove', [{ id: 'fc_proof' }, { id: 'borrowck' }]);
  assert.ok(alamedaRm.results[0].reasons.includes('Dead Card'), 'flags fc_proof as Dead Card for removal in Side Alameda without fc_bait');

  // Side Alameda card draft: softly penalizes one-time exhaust/move cards & fake-news debunk cards, favors reusable powers!
  advState.run = {
    hp: 75, maxHp: 75, gold: 260, ch: 3, mode: 'prod', side: 'alameda', relics: ['jvm', 'oracle'], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }, { id: 'fc_paper' }, { id: 'fc_chain' }],
  };
  const alamedaCards = advApi.evaluatePicks('card', [{ id: 'st_airdrop' }, { id: 'fc_proof' }, { id: 'st_node' }]);
  assert.equal(alamedaCards.best.id, 'st_node', 'Side Alameda draft prefers reusable long-fight power st_node over exhaust st_airdrop & debunk fc_proof');
  assert.ok(alamedaCards.results[0].reasons.includes('One-Time'), 'flags exhaust/move card with One-Time in Side Alameda');
  assert.ok(alamedaCards.results[1].reasons.includes('No Fakes'), 'flags debunk payoff fc_proof with No Fakes in Side Alameda');
  assert.ok(alamedaCards.results[2].reasons.includes('Long Fight'), 'credits reusable non-check power with Long Fight in Side Alameda');

  // Self-fake-maker exemption (`fc_bait` in deck): removes `No Fakes` penalty on debunk payoff!
  advState.run.deck.push({ id: 'fc_bait' });
  const alamedaSelfFake = advApi.evaluatePicks('card', [{ id: 'fc_proof' }]);
  assert.ok(!alamedaSelfFake.results[0].reasons.includes('No Fakes'), 'exempts debunk cards from No Fakes when player owns self-fake-maker fc_bait');

  // V15 Co-op mainline `prod` (`cls: 'ferris', main: true`): disables `cloneLoopLegal` cleanly!
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 1, mode: 'prod', cls: 'ferris', main: true, relics: [], beaten: [],
    deck: [{ id: 'prod_clone', up: true }, { id: 'println' }],
  };
  assert.equal(advApi.evaluatePicks('card', [{ id: 'prod_clone' }]).profile.cloneLoopLegal, false, 'V15 Co-op mainline prod mode disables cloneLoopLegal');

  // V15 Vending `.btn.hot.swap` (ticket swap) is excluded cleanly from card/service scan!
  const swapBtn = { disabled: false, classList: mkClassList('btn hot swap'), getAttribute: () => 'A1 swap' };
  const a1Btn = { disabled: false, classList: mkClassList('hot'), getAttribute: () => 'A1 ' };
  const v15VendModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal vend'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === 'button.hot:not(.key)' ? [swapBtn, a1Btn] : []),
  };
  const v15VendScan = scanActiveChoices(mkDoc([v15VendModal]), new Map(), { slots: { A1: { kind: 'card', id: 'bankrupt', price: 38, poor: false } } });
  assert.deepEqual(v15VendScan?.entries.map(e => e.id), ['bankrupt'], 'V15 Vending scan ignores .btn.hot.swap button cleanly');

  // V16 Chapter 4 AGI Advisor: new cards, `r4_*` relics, bug fixes (`rv_mitm` upgrade cap, `rv_inject` n.conf, `bl_skip`, `nt_release` late),
  // Python campfire (`移除一张牌`), and Smart Vending `看广告` hotspot exclusion!
  Object.assign(advCards, {
    ad_root: { id: 'ad_root', ch: 4, type: 'power', target: 'self', cost: 2, rarity: 'rare', school: 'adb', kw: [], n: {}, up: { cost: 1 } },
    ad_unlock: { id: 'ad_unlock', ch: 4, type: 'power', target: 'self', cost: 2, rarity: 'legendary', school: 'adb', kw: [], n: { v: 1 }, up: { cost: 1 } },
    bl_skip: { id: 'bl_skip', ch: 4, type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'filt', pick: true, kw: [], n: { en: 1 }, up: { en: 2 } },
    bl_dns: { id: 'bl_dns', ch: 4, type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'filt', kw: [], n: { v: 3 }, up: { v: 5 } },
    rv_mitm: { id: 'rv_mitm', ch: 4, type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'rev', kw: [], n: { v: 50 }, up: { v: 80 } },
    rv_inject: { id: 'rv_inject', ch: 4, type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'rev', kw: ['exhaust'], n: { conf: 2 }, up: { conf: 3 } },
    rv_replay: { id: 'rv_replay', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'rev', kw: ['exhaust'], n: {}, up: { cost: 0 } },
    nt_term: { id: 'nt_term', ch: 4, type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'nat', kw: [], n: { dmg: 4 }, up: { dmg: 6 } },
    nt_release: { id: 'nt_release', ch: 4, type: 'attack', target: 'enemy', cost: 4, late: true, rarity: 'legendary', school: 'nat', kw: [], n: { dmg: 40 }, up: { dmg: 52 } },
    dirty_verify: { id: 'dirty_verify', ch: 4, soft: true, type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'soft', kw: ['exhaust'], n: {} },
  });
  Object.assign(advRelics, {
    usb: { rarity: 'rare' },
    r4_mirror: { rarity: 'ch4' },
    r4_battery: { rarity: 'ch4' },
    r4_adblock: { rarity: 'ch4' },
    r4_oldphone: { rarity: 'ch4' },
    r4_jailkey: { rarity: 'ch4' },
    r4_mouse: { rarity: 'ch4' },
  });

  // 1) `rv_mitm` upgrade (`v: 50 -> 80`) does NOT overflow to 99 via `vGain * 14 = +420`; `-1 Cost` `ad_unlock` beats it!
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 4, relics: ['usb'], beaten: [],
    deck: [{ id: 'rv_mitm' }, { id: 'ad_unlock' }, { id: 'rv_inject' }, { id: 'nt_term' }, { id: 'bl_skip' }],
  };
  advState.world.s.foes = [{ id: 'wall', ids: ['wall'], ai: 'blocker', dead: false }];
  const ch4Ups = advApi.evaluatePicks('upgrade', [{ id: 'rv_mitm' }, { id: 'ad_unlock' }, { id: 'rv_inject' }, { id: 'nt_term' }]);
  assert.equal(ch4Ups.best.id, 'ad_unlock', 'ranks -1 Cost Legendary ad_unlock ahead of rv_mitm (fixes vGain*14=+420 overflow)');
  assert.ok(ch4Ups.results[0].reasons.includes('+30% MITM'), 'labels rv_mitm upgrade as +30% MITM');
  assert.ok(ch4Ups.results[2].reasons.includes('+1 Confuse'), 'rv_inject upgrade reads V16 n.conf field');
  assert.ok(ch4Ups.results[3].reasons.includes('+2/Hit Dmg'), 'nt_term upgrade accounts for multi-hit scaling');

  // 2) `ad_root` duplicate non-stacking power penalized; `nt_release` (`late: true`) does NOT get `usb` 2E+ relic synergy; `bl_skip` not counted as unconditional zeroEnergyCard
  advState.run.deck = [{ id: 'ad_root' }, { id: 'bl_skip' }, { id: 'println' }];
  const ch4Picks = advApi.evaluatePicks('card', [{ id: 'ad_root' }, { id: 'nt_release' }]);
  assert.equal(ch4Picks.profile.zeroEnergyCards, 0, 'bl_skip (requires junk in hand) is NOT counted as unconditional zeroEnergyCard');
  assert.ok(ch4Picks.results[0].reasons.includes('Duplicate'), 'penalizes duplicate non-stackable ad_root');
  assert.ok(!ch4Picks.results[1].reasons.includes('2E+ Relic'), 'nt_release (late:true) does NOT receive bogus usb 2E+ Relic bonus');

  // 3) Ch4-gated cards & relics penalized outside Ch4 / in realtime mode; `r4_jailkey` boosted vs `wall` starting shell, penalized when `ad_root` is owned!
  advState.run.deck = [{ id: 'bl_skip' }, { id: 'println' }];
  const ch4RelicEval = advApi.evaluatePicks('relic', ['r4_jailkey', 'r4_mouse']);
  assert.equal(ch4RelicEval.best.id, 'r4_jailkey', 'ranks r4_jailkey ahead of r4_mouse when wall has starting shell and no ad_root');
  assert.ok(ch4RelicEval.results[0].reasons.includes('-30% Start Shell'), 'credits r4_jailkey vs starting-shell wall');
  advState.run.deck = [{ id: 'ad_root' }, { id: 'println' }];
  const ch4JailWithRoot = advApi.evaluatePicks('relic', ['r4_jailkey']);
  assert.ok(ch4JailWithRoot.results[0].reasons.includes('Have ad_root'), 'penalizes r4_jailkey when ad_root already pierces all shell');

  // 3b) V17 AGI scoring fixes: `vGain` split (`rv_replay` > `bl_dns`, `godMode` lowers `bl_dns`/`rv_mitm`), no bogus `Eats Thorns` on `nt_term`,
  //     `ad_sideload` cardGen bonus, `rv_patch` high-cost synergy, `ad_flash`/`rv_key` shell tags, 2nd `bl_dns` penalty, discounted `shop_upgrade`!
  Object.assign(advCards, {
    ad_sideload: { id: 'ad_sideload', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'adb', kw: ['exhaust'], n: { cards: 2 }, up: { cards: 3 } },
    ad_flash: { id: 'ad_flash', ch: 4, type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'adb', kw: [], n: { dmg: 18 }, up: { dmg: 24 } },
    rv_patch: { id: 'rv_patch', ch: 4, type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'rev', pick: true, kw: [], n: {}, up: { cost: 0 } },
    rv_key: { id: 'rv_key', ch: 4, type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'rev', kw: [], n: { dmg: 14 }, up: { dmg: 19 } },
  });
  advState.run = {
    hp: 65, maxHp: 75, gold: 80, ch: 4, relics: [], beaten: [],
    deck: [{ id: 'bl_dns' }, { id: 'rv_replay' }, { id: 'nt_release' }, { id: 'println' }],
  };
  advState.world.s.foes = [
    { id: 'wall', ids: ['wall'], ai: 'blocker', dead: false },
    { id: 'leader', ids: ['leader'], ai: 'boss', dead: false },
  ];
  const dnsVsReplayUp = advApi.evaluatePicks('upgrade', [{ id: 'bl_dns' }, { id: 'rv_replay' }]);
  assert.equal(dnsVsReplayUp.best.id, 'rv_replay', 'upgradeRemove ranks -1 Cost rv_replay ahead of +2 Block/T bl_dns');
  assert.ok(dnsVsReplayUp.results[0].reasons.includes('+2 Block/T'), 'labels bl_dns vGain upgrade as +2 Block/T instead of bloated +28 Power');

  const ch4CardChecks = advApi.evaluatePicks('card', [
    { id: 'nt_term' },
    { id: 'ad_sideload' },
    { id: 'rv_patch' },
    { id: 'ad_flash' },
    { id: 'rv_key' },
    { id: 'bl_dns' },
  ]);
  assert.ok(!ch4CardChecks.results[0].reasons.includes('Eats Thorns'), 'nt_term does NOT receive factually wrong Eats Thorns penalty');
  assert.ok(ch4CardChecks.results[1].reasons.includes('Free Ch4 Cards'), 'ad_sideload receives Free Ch4 Cards bonus');
  assert.ok(ch4CardChecks.results[2].reasons.includes('0-Cost Bomb'), 'rv_patch receives 0-Cost Bomb synergy with nt_release in deck');
  assert.ok(!ch4CardChecks.results[3].reasons.includes('Breaks Shell'), 'ad_flash does NOT double-count Breaks Shell on top of Pierces Shell');
  assert.ok(!ch4CardChecks.results[4].reasons.includes('Breaks Shell'), 'rv_key does NOT receive bogus Breaks Shell bonus');
  assert.ok(ch4CardChecks.results[5].reasons.includes('Once/Turn Only'), '2nd bl_dns receives Once/Turn Only duplicate penalty');

  const fullPriceUp = advApi.evaluatePicks('mixed', [{ id: 'shop_upgrade', kind: 'service', price: 55 }], { shop: true }).results[0].score;
  const discPriceUp = advApi.evaluatePicks('mixed', [{ id: 'shop_upgrade', kind: 'service', price: 33 }], { shop: true }).results[0].score;
  assert.ok(discPriceUp > fullPriceUp, 'discounted Ch4 shop_upgrade (33G) scores higher than full-price (55G)');

  advState.run = { hp: 65, maxHp: 75, gold: 80, ch: 3, side: 'alameda', relics: [], beaten: [], deck: [{ id: 'println' }] };
  const rtBattery = advApi.evaluatePicks('relic', ['r4_battery', 'r4_adblock', 'r4_mirror']);
  assert.equal(rtBattery.best.id, 'r4_mirror', 'prefers Turn-1 draw r4_mirror over non-triggering r4_battery & Ch4-only r4_adblock in Side Alameda');
  assert.ok(rtBattery.results[0].reasons.includes('No End-Turn'), 'penalizes r4_battery in real-time mode');
  assert.ok(rtBattery.results[1].reasons.includes('Ch4 Only'), 'penalizes Ch4-only r4_adblock outside Ch4');

  // 4) Ch4 Python Campfire (`删牌 移除一张牌`) matches `camp_remove` in `scanActiveChoices`!
  const pyCampModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.choices > button'
        ? [
            { disabled: false, textContent: '休息 回复一半生命' },
            { disabled: false, textContent: '删牌 移除一张牌' },
          ]
        : [],
  };
  const pyCampScan = scanActiveChoices(mkDoc([pyCampModal]), new Map());
  assert.deepEqual(
    pyCampScan?.entries.map(e => e.id),
    ['camp_heal', 'camp_remove'],
    'V16 Ch4 Python campfire detects both 休息 (camp_heal) and 删牌 移除一张牌 (camp_remove)'
  );

  // 5) V17 Ch4 Smart Vending detects free `看广告` button as `adBtn` (hidden once `stock.off > 0`) and skips `unavailable` dead job slots!
  const adHotBtn = { disabled: false, classList: mkClassList('hot'), getAttribute: a => (a === 'aria-label' ? '看广告' : '') };
  const deadUpHotBtn = { disabled: false, classList: mkClassList('hot'), getAttribute: a => (a === 'aria-label' ? '升级 Code Review' : '') };
  const ch4VendModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal vend'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === 'button.hot:not(.key)' ? [adHotBtn, a1Btn, deadUpHotBtn] : []),
  };
  const ch4VendScan = scanActiveChoices(mkDoc([ch4VendModal]), new Map(), {
    off: 0,
    slots: {
      A1: { kind: 'card', id: 'ad_unlock', price: 72, poor: false },
      up: { kind: 'service', id: 'shop_upgrade', price: 55, poor: false, unavailable: true },
    },
  });
  assert.deepEqual(ch4VendScan?.entries.map(e => e.id), ['ad_unlock'], 'V17 Smart Vending skips unavailable up slot while keeping A1');
  assert.equal(ch4VendScan?.adBtn, adHotBtn, 'V17 Smart Vending surfaces free 看广告 hotspot as adBtn when stock.off is 0');
  const ch4VendUsedAd = scanActiveChoices(mkDoc([ch4VendModal]), new Map(), {
    off: 7,
    slots: { A1: { kind: 'card', id: 'ad_unlock', price: 50, poor: false } },
  });
  assert.equal(ch4VendUsedAd?.adBtn, null, 'V17 Smart Vending hides FREE AD prompt once stock.off discount is already applied');

  // 6) V17 fullscreen `#settings` overlay (without `.modal`) suppresses background modal pills!
  const v17SettingsDoc = {
    querySelector: sel => (sel === '#settings' ? { id: 'settings', hidden: false, style: {} } : null),
    querySelectorAll: sel => (sel === '.modal' ? [pyCampModal] : []),
  };
  assert.equal(scanActiveChoices(v17SettingsDoc, new Map()), null, 'V17 #settings fullscreen dialog suppresses background Advisor pills');

  // 7) V17 inline Vending Bench matches real `button.btn:not(.go)` cancel button!
  const vendCancelBtn = { textContent: '先不用', disabled: false, classList: mkClassList('btn') };
  const vendBenchModal = {
    hidden: false,
    style: {},
    classList: mkClassList('modal vend picking'),
    querySelector: sel =>
      sel === 'section.bench'
        ? {
            querySelector: s =>
              s === 'h3'
                ? { textContent: '升级' }
                : s === 'button.go'
                  ? { textContent: '升级 Code Review' }
                  : s === 'button.btn:not(.go), button.ghost'
                    ? vendCancelBtn
                    : null,
            querySelectorAll: s =>
              s === 'button.card[data-id]'
                ? [{ disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'println' : ''), querySelector: () => null, querySelectorAll: () => [] }]
                : [],
          }
        : null,
    querySelectorAll: () => [],
  };
  const vendBenchScan = scanActiveChoices(mkDoc([vendBenchModal]), new Map());
  assert.equal(vendBenchScan?.skipBtn, vendCancelBtn, 'V17 inline vending bench locates button.btn:not(.go) cancel button');

  // 8) V18 English (`en`) whole-string dictionary support, structured `MODALS` props, `#sub` guard, & Side Alameda `farm: 1`!
  const enExactDict = new Map([
    ['升级一张牌', 'Upgrade a card'],
    ['内存不足', 'Out of Memory'],
    ['删掉一张牌', 'Remove a card'],
    ['复制哪一张', 'Copy which card?'],
    ['看广告', 'Watch an ad'],
    ['升级', 'Upgrade'],
    ['删牌', 'Removing a card'],
    ['离开', 'Leave'],
    ['写一个一下就能打死人的算法，要完美无瑕', 'Write an algorithm that one-shots everything, make it flawless'],
    ['算力不够，想想办法', 'Not enough Compute, figure something out'],
    ['交付完成后立即触发门禁熔断，本次迭代就地终止。', 'Immediately triggers a gating circuit-breaker upon delivery, terminating the current iteration in place.'],
    ['本侧同步承担 4 单位单次代价。', 'The local side concurrently assumes 4 units of single-pass overhead.'],
    ['一件依赖包，三选一', 'A dependency, 1 of 3'],
    ['最大生命增加 8 点', 'Gain 8 max HP'],
    ['失去一半当前生命，从三张史诗或传说牌里挑一张', 'Lose half of your current HP and choose 1 of 3 Epic or Legendary cards'],
    ['再撑一会儿', 'Hold on'],
    ['回复 8 点生命', 'Restore 8 HP'],
    ['删掉一张牌，获得 45 金币', 'Remove a card and gain 45 Gold'],
    ['什么都不发生', 'Nothing happens'],
    ['写清楚类型', 'Type it properly'],
    ['as any', 'as any'],
    ['挑一张牌，复制一份', 'Choose a card and copy it'],
    ['糊弄过去', 'Bluff'],
    ['动手', 'Attack'],
    ['恢复 Pro', 'Restore Pro'],
    ['打八折，从头开始计时', '20% off. The cycle starts over.'],
  ]);
  const enHashTr = s => enExactDict.get(s) ?? s;

  // V18 English Vending: `"Watch an ad"`, `"Upgrade Code Review"`, `"Removing a card git rm"`
  const enAdBtn = { disabled: false, classList: mkClassList('hot'), getAttribute: a => (a === 'aria-label' ? 'Watch an ad' : '') };
  const enUpBtn = { disabled: false, classList: mkClassList('hot'), getAttribute: a => (a === 'aria-label' ? 'Upgrade Code Review' : '') };
  const enCutBtn = { disabled: false, classList: mkClassList('hot'), getAttribute: a => (a === 'aria-label' ? 'Removing a card git rm' : '') };
  const enVendModal = {
    hidden: false, style: {}, classList: mkClassList('modal vend'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === 'button.hot:not(.key)' ? [enAdBtn, enUpBtn, enCutBtn] : []),
  };
  const enVendScan = scanActiveChoices(mkDoc([enVendModal]), new Map(), {
    off: 0,
    slots: {
      up: { kind: 'service', id: 'shop_upgrade', price: 55, poor: false },
      cut: { kind: 'service', id: 'shop_remove', price: 50, poor: false },
    },
  }, enHashTr);
  assert.equal(enVendScan?.adBtn, enAdBtn, 'V18 English Vending matches "Watch an ad" hotspot as adBtn');
  assert.deepEqual(enVendScan?.entries.map(e => e.id), ['shop_upgrade', 'shop_remove'], 'V18 English Vending matches Upgrade & Removing a card');

  // V18 English Copy Bench (`"Copy which card?"`) + structured `Bench.props.job` & `props.list` bugs
  const copyCardEl = { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'println' : ''), querySelector: () => null };
  const copyBenchModal = {
    hidden: false, style: {}, classList: mkClassList('modal scene'),
    getAttribute: a => (a === 'aria-label' ? 'Copy which card?' : ''),
    querySelector: sel => (sel === '.leaf' ? {} : sel === '.chalk.slate' ? { textContent: 'Copy which card?' } : sel.includes('crank') ? {} : null),
    querySelectorAll: sel => (sel === '.leaf .pocket' ? [{ querySelector: s => (s === 'button.card[data-id]' ? copyCardEl : null) }] : []),
  };
  assert.equal(scanActiveChoices(mkDoc([copyBenchModal]), new Map(), null, enHashTr)?.kind, 'copy', 'V18 English Copy Bench ("Copy which card?") detected as copy instead of upgrade');
  const structuredBench = scanActiveChoices(mkDoc([copyBenchModal]), new Map(), null, enHashTr, {
    name: 'Bench',
    props: { job: 'rm', list: [{ i: 0, c: { id: 'println', bugs: ['halt'] } }] },
  });
  assert.equal(structuredBench?.kind, 'remove', 'structured MODALS Bench.props.job overrides DOM text heuristics');
  assert.deepEqual(structuredBench?.entries?.[0]?.bugs, ['halt'], 'structured MODALS Bench.props.list supplies exact card bugs directly');

  // V18 English Forge Stage 1 prompts + Stage 2 bureaucratic slop bugs + structured `Forge.props.asks`
  const enForgeStage1 = {
    hidden: false, style: {}, classList: mkClassList('modal gpt'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === '.hello > button:not(.no)' ? [
      { disabled: false, textContent: 'Write an algorithm that one-shots everything, make it flawless' },
      { disabled: false, textContent: 'Not enough Compute, figure something out' },
    ] : []),
  };
  assert.deepEqual(
    scanActiveChoices(mkDoc([enForgeStage1]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['x_burst', 'x_token'],
    'V18 English Forge Stage 1 matches whole-sentence English prompts via LOCALE_TR'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([enForgeStage1]), new Map(), null, null, { name: 'Forge', props: { asks: ['x_wall', 'x_paste'] } })?.entries.map(e => e.id),
    ['x_wall', 'x_paste'],
    'V18 structured MODALS Forge.props.asks resolves card IDs independently of prompt text'
  );

  const slopTxt = 'Immediately triggers a gating circuit-breaker upon delivery, terminating the current iteration in place. The local side concurrently assumes 4 units of single-pass overhead.';
  const enForgeCard = { getAttribute: a => (a === 'data-id' ? 'x_burst' : a === 'data-tip-html' ? `<p class="ai doc">${slopTxt}</p>` : ''), classList: mkClassList('card') };
  const enTake = { disabled: false }, enDrop = { disabled: false };
  const enAns = {
    textContent: slopTxt,
    querySelector: s => (s === '.code.made .card[data-id]' ? enForgeCard : s === '.pills' ? { querySelector: q => (q === 'button.black' ? enTake : q === 'button.quiet' ? enDrop : null), querySelectorAll: () => [enTake, enDrop] } : null),
    closest: () => null,
  };
  const enForgeStage2 = {
    hidden: false, style: {}, classList: mkClassList('modal gpt'),
    querySelector: s => (s === '.thread .ans:not(.old)' ? enAns : null),
    querySelectorAll: s => (s === '.thread .ans' ? [enAns] : []),
  };
  assert.deepEqual(
    scanActiveChoices(mkDoc([enForgeStage2]), new Map(), null, enHashTr)?.bugs,
    ['halt', 'blood'],
    'V18 English Forge Stage 2 detects translated bureaucratic slop bugs (halt + blood)'
  );

  // V18 English Choices priority fixes (`ev_crash_yes` vs `boon_pack`, `ev_stable_rm` vs `camp_remove`, `ev_any_up` vs `camp_up`, Ops Bluff, ATM)
  const mkEnChoiceModal = texts => ({
    hidden: false, style: {}, classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === '.choices > button' ? texts.map(t => ({ disabled: false, textContent: t })) : []),
  });
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['Crash Lose half of your current HP and choose 1 of 3 Epic or Legendary cards', 'Hold on Restore 8 HP'])]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['ev_crash_yes', 'ev_crash_heal'],
    'V18 ev_crash_yes wins ahead of boon_pack in English'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['崩溃 失去一半当前生命，从三张史诗或传说牌里挑一张', '再撑一会儿 回复 8 点生命'])]), new Map())?.entries.map(e => e.id),
    ['ev_crash_yes', 'ev_crash_heal'],
    'V18 ev_crash_yes also wins ahead of boon_pack in zh-CN'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['Swap it Remove a card and gain 45 Gold', 'Keep the new one Nothing happens'])]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['ev_stable_rm', 'ev_nop'],
    'V18 ev_stable_rm wins ahead of camp_remove in English'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['as any Choose a card and copy it', 'Type it properly Upgrade a card'])]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['ev_any_copy', 'ev_any_up'],
    'V18 ev_any_up wins ahead of camp_up in English'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['Bluff', 'Attack'])]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['ops_bluff_pass', 'ops_bluff_fight'],
    'V18 Ops Bluff matches exact English Bluff / Attack'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['Pay 50 Gold Restore Pro', 'Renew early for 40 Gold 20% off. The cycle starts over.', 'Leave'])]), new Map(), null, enHashTr)?.entries.map(e => e.id),
    ['atm_pay', 'atm_early', 'atm_leave'],
    'V18 ATM matches English Restore Pro, Renew early, and Leave'
  );

  // V18 `api.getTopModal()` reads topmost `MODALS` entry (`view.__name` + `props`)
  assert.equal(advApi.getTopModal(), null, 'getTopModal returns null when MODALS stack is empty');
  advModals.push({ id: 1, view: { __name: 'Bench' }, props: { job: 'copy', list: [] } });
  assert.deepEqual(advApi.getTopModal(), { name: 'Bench', props: { job: 'copy', list: [] } }, 'getTopModal returns topmost modal name & props');
  advModals.length = 0;

  // V18 English Route perks (`A dependency, 1 of 3`, `Gain 8 max HP`) + structured `Route.props.routes`
  const mkEnRouteBtn = (r, p) => ({
    disabled: false,
    querySelector: s => (s.includes('.law') ? { textContent: r } : s === '.perk' ? { textContent: p } : null),
  });
  const enRouteModal = {
    hidden: false, style: {}, classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: s => (s === '.routes > button.route' ? [mkEnRouteBtn('Out of Memory', 'A dependency, 1 of 3'), mkEnRouteBtn('Out of Memory', 'Gain 8 max HP')] : []),
  };
  assert.deepEqual(
    scanActiveChoices(mkDoc([enRouteModal]), new Map(), null, enHashTr)?.entries.map(e => `${e.rule}:${e.perk}`),
    ['oom:relic', 'oom:body'],
    'V18 English Route recognizes full-sentence perks (relic & body)'
  );
  assert.deepEqual(
    scanActiveChoices(mkDoc([enRouteModal]), new Map(), null, null, { name: 'Route', props: { routes: [{ rule: 'warm', perk: 'card' }, { rule: 'gray', perk: 'trim' }] } })?.entries.map(e => `${e.rule}:${e.perk}`),
    ['warm:card', 'gray:trim'],
    'V18 structured MODALS Route.props.routes overrides DOM text parsing'
  );

  // V18 `#sub` drag-substitution overlay blocks Advisor pills
  const v18SubDoc = {
    querySelector: sel => (sel === '#sub' ? { id: 'sub', hidden: false, style: {} } : null),
    querySelectorAll: sel => (sel === '.modal' ? [pyCampModal] : []),
  };
  assert.equal(scanActiveChoices(v18SubDoc, new Map()), null, 'V18 #sub spectator-substitution overlay suppresses Advisor pills');

  // V18 Side Alameda starts with built-in `farm: 1` (+1 passive Liquidity) -> `lq_run` gets `Liq Payoff` instead of `Low Liquidity`!
  advState.run = {
    hp: 75, maxHp: 75, gold: 260, ch: 3, mode: 'prod', side: 'alameda', relics: ['jvm', 'oracle'], beaten: [],
    deck: [{ id: 'println' }, { id: 'borrowck' }],
  };
  const alamedaLiqRun = advApi.evaluatePicks('card', [{ id: 'lq_run' }]);
  assert.ok(alamedaLiqRun.profile.liqSources >= 2, 'V18 Side Alameda credits built-in farm:1 into profile.liqSources');
  assert.ok(alamedaLiqRun.results[0].reasons.includes('Liq Payoff'), 'V18 Side Alameda scores lq_run with Liq Payoff instead of Low Liquidity');

  // 9) V19 regressions: 3D `Rig` Copy modal, 3D `<canvas class="parcel">` relic box, `#inspect`/`#blocks`/`.unbox` blockers, `Drinks` modal scan, & once-per-campfire `upOnce`!
  const rigCopyCard = { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'zero_cost' : ''), querySelector: () => null };
  const rigCopyModal = {
    hidden: false, style: {}, classList: mkClassList('modal vend picking'),
    querySelector: sel =>
      sel === 'section.bench'
        ? {
            querySelector: s => (s === 'h3' ? { textContent: 'Copy which card?' } : s === 'button.go' ? { textContent: 'Copy' } : null),
            querySelectorAll: s => (s === 'button.card[data-id]' ? [rigCopyCard] : []),
          }
        : null,
    querySelectorAll: () => [],
  };
  assert.equal(scanActiveChoices(mkDoc([rigCopyModal]), new Map(), null, enHashTr)?.kind, 'copy', 'V19 3D Rig copy modal detected as copy via text');
  assert.equal(
    scanActiveChoices(mkDoc([rigCopyModal]), new Map(), null, null, { name: 'Rig', props: { job: 'copy' } })?.kind,
    'copy',
    'V19 3D Rig copy modal detected via MODALS Rig.props.job'
  );
  const drinksLeaveBtn = { tagName: 'BUTTON', textContent: '离开' };
  const drinksModal = {
    hidden: false, style: {}, classList: mkClassList('modal vend drinks'),
    querySelector: sel => (sel.includes('button.btn.leave') ? drinksLeaveBtn : null),
    querySelectorAll: sel =>
      sel === 'button.hot'
        ? [
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'volt' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'lemon' : '') },
            { disabled: false, getAttribute: a => (a === 'aria-label' ? 'goji' : '') },
          ]
        : [],
  };
  const drinksScan = scanActiveChoices(mkDoc([drinksModal]), new Map(), null, null, {
    name: 'Drinks',
    props: {
      list: () => ({
        gold: 90,
        items: [
          { id: 'volt', n: 0, price: 60, poor: false },
          { id: 'lemon', n: 0, price: 40, poor: false },
          { id: 'goji', n: 2, price: 98, poor: true },
        ],
      }),
    },
  });
  assert.equal(drinksScan?.kind, 'drink', 'V19 TD Drinks modal detected as kind=drink');
  assert.equal(drinksScan?.skipBtn, drinksLeaveBtn, 'V19 TD Drinks captures leave button as skipBtn');
  assert.deepEqual(
    drinksScan?.entries.map(e => `${e.id}:${e.n}:${e.price}:${e.poor ? 1 : 0}`),
    ['volt:0:60:0', 'lemon:0:40:0', 'goji:2:98:1'],
    'V19 TD Drinks reads exact sips, prices, and poor flags from Drinks.props.list()'
  );

  // 10) V19 Tower Defense AGI Advisor (Cards, Relics, Drinks, Multi-Level Upgrades, Removals, Vending, Roles & Online Co-op!)
  {
    const tdAdvCards = {
      println: { id: 'println', type: 'attack', rarity: 'common', school: 'neutral' },
      borrowck: { id: 'borrowck', type: 'skill', rarity: 'common', school: 'neutral' },
      td_compound: { id: 'td_compound', ch: 'tower', type: 'power', rarity: 'epic', school: 'own' },
      td_fire: { id: 'td_fire', ch: 'tower', type: 'skill', rarity: 'rare', school: 'own' },
      td_wipe: { id: 'td_wipe', ch: 'tower', type: 'attack', rarity: 'epic', school: 'unsafe' },
      td_fund: { id: 'td_fund', ch: 'tower', type: 'power', rarity: 'uncommon', school: 'riir' },
      macro: { id: 'macro', type: 'skill', rarity: 'rare', school: 'own' },
      cr_flow: { id: 'cr_flow', ch: 'tower', type: 'power', rarity: 'rare', school: 'own' },
      pr_holy: { id: 'pr_holy', ch: 'tower', type: 'skill', rarity: 'epic', school: 'own' },
      pr_pair: { id: 'pr_pair', ch: 'tower', type: 'power', rarity: 'rare', school: 'own' },
      bench: { id: 'bench', type: 'attack', rarity: 'rare', school: 'riir' },
      debt: { id: 'debt', type: 'junk', rarity: 'junk', school: 'junk' },
    };
    const tdCardStats = {
      println: { cost: 1, most: 99 },
      borrowck: { cost: 1, most: 99 },
      td_compound: { cost: 2, power: 'compound', most: 99 },
      td_fire: { cost: 1, volley: 2, most: 99 },
      td_wipe: { cost: 1, wreck: 90, most: 99 },
      td_fund: { cost: 1, power: 'fund', most: 99 },
      macro: { cost: 1, twice: 1, up: { cost: 0 }, most: 99 },
      cr_flow: { cost: 2, power: 'flow', v: 4, up: { v: 3 }, lv: { cost: -1 }, most: 2 },
      pr_holy: { cost: 1, holy: 6, most: 99 },
      pr_pair: { cost: 1, power: 'pair', most: 99 },
      bench: { cost: 1, mul: 2, most: 99 },
    };
    const tdSimState = {
      n: 3,
      gold: 90,
      home: { hp: 500, max: 500 },
      p: { role: 'crab', hp: 78, max: 78, packs: [] },
    };
    const tdRun = {
      side: 'tower',
      wave: 3,
      gold: 90,
      hp: 78,
      maxHp: 78,
      relics: [],
      deck: [
        { id: 'println', up: 0 },
        { id: 'println', up: 0 },
        { id: 'borrowck', up: 0 },
        { id: 'macro', up: 0 },
        { id: 'td_compound', up: 2 },
        { id: 'cr_flow', up: 2 },
      ],
    };
    const tdOnline = { room: null, me: 0, eye: null };
    const tdTowerCtrl = { now: { s: tdSimState } };
    const tdH = {
      _noAutoLoop: true,
      cfg: { godMode: false, infEnergy: false, agi: true },
      _bind(api) { tdAdvApi = api; },
    };
    let tdAdvApi = null;
    attachCrabHookBridge(
      tdH,
      {
        CARDS: tdAdvCards,
        RELICS: advRelics,
        STATE: { run: tdRun },
        TOWER: tdTowerCtrl,
        TD_CARD_STATS: tdCardStats,
        ONLINE_STATE: tdOnline,
        SPEEDS: [1],
      },
      {
        doc: { querySelectorAll: () => [] },
        storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        loc: { reload: () => {} },
      }
    );

    // Early wave Crab: `td_compound` beats `td_wipe` (self-demolishing) & dead `bench` (0 RIIR)
    let tr = tdAdvApi.evaluatePicks('card', [{ id: 'td_wipe' }, { id: 'bench' }, { id: 'td_compound' }]);
    assert.equal(tr.profile.inTower, true, 'TD AGI activates automatically when STATE.run.side === tower');
    assert.equal(tr.profile.role, 'crab', 'TD AGI detects solo role crab');
    assert.equal(tr.best.id, 'td_compound', 'TD AGI ranks early-wave endless scaler td_compound #1');
    assert.ok(tr.results[0].reasons.includes('Breaks Building'), 'TD AGI flags td_wipe with Breaks Building');
    assert.ok(tr.results[1].reasons.includes('No RIIR'), 'TD AGI flags dead bench with No RIIR');

    // Early wave Drinks: cheap 40G `lemon` (Gold Snowball) & 60G `volt` beat unaffordable/sipped `goji`
    tr = tdAdvApi.evaluatePicks('drink', [
      { id: 'volt', n: 0, price: 60, poor: false },
      { id: 'lemon', n: 0, price: 40, poor: false },
      { id: 'goji', n: 2, price: 98, poor: true },
    ], { shop: true });
    assert.equal(tr.best.id, 'lemon', 'TD early-wave Drinks recommends 40G lemon Gold Snowball #1');
    assert.equal(tr.results[2].affordable, false, 'TD Drinks marks 98G goji unaffordable at 90G');

    // Late wave (wave 22) + Online Co-op Priest (with `TOWER.now = null`!): detects Priest via `ONLINE_STATE.room.seats`, favors `cooler` (+Team Shared) over `chair`, and prefers `volt` over late `lemon`!
    tdTowerCtrl.now = null;
    tdOnline.room = { mode: 'tower', seats: [{ cls: 'priest' }] };
    tdRun.wave = 22;
    tdRun.gold = 200;
    const coopRelicRes = tdAdvApi.evaluatePicks('relic', ['chair', 'intern', 'cooler']);
    assert.equal(coopRelicRes.profile.role, 'priest', 'Online Co-op TD detects priest role from ONLINE_STATE.room.seats when TOWER.now is null');
    assert.equal(coopRelicRes.best.id, 'cooler', 'Co-op TD ranks Team Shared cooler #1 over chair & intern');
    assert.ok(coopRelicRes.results[2].reasons.includes('Team Shared'), 'Co-op TD credits cooler with Team Shared');

    const lateDrinks = tdAdvApi.evaluatePicks('drink', [
      { id: 'volt', n: 0, price: 60, poor: false },
      { id: 'lemon', n: 0, price: 40, poor: false },
      { id: 'soda', n: 0, price: 60, poor: false },
    ], { shop: true });
    assert.equal(lateDrinks.best.id, 'volt', 'Late-wave Priest TD prefers volt energy regen over late lemon & attack soda');

    // Multi-level TD Upgrades: `macro` (-1 Cost 1->0) outscores basic `println`, and capped `cr_flow` (up=2 >= most=2) scores Max Level (5)!
    const tdUpRes = tdAdvApi.evaluatePicks('upgrade', [
      { id: 'println', up: 0 },
      { id: 'macro', up: 0 },
      { id: 'cr_flow', up: 2 },
    ]);
    assert.equal(tdUpRes.best.id, 'macro', 'TD Upgrade ranks -1 Cost macro #1 over basic println & capped cr_flow');
    assert.ok(tdUpRes.results[1].reasons.includes('-1 Cost!'), 'TD Upgrade labels macro with -1 Cost!');
    assert.equal(tdUpRes.results[2].score, 5, 'TD Upgrade scores max-level cr_flow (2/2) as 5');
    assert.equal(tdUpRes.results[2].tag, 'Max Level', 'TD Upgrade labels capped cr_flow as Max Level');

    // TD Remove: recommends deleting `println` starter over upgraded core `td_compound` (+2)
    const tdRmRes = tdAdvApi.evaluatePicks('remove', [
      { id: 'td_compound', up: 2 },
      { id: 'println', up: 0 },
    ]);
    assert.equal(tdRmRes.best.id, 'println', 'TD Remove deletes basic starter println over +2 td_compound');

    // TD Mixed Vending: ranks cards & cheap 30G upgrade / 15G remove services independently
    const tdShopRes = tdAdvApi.evaluatePicks('mixed', [
      { kind: 'card', id: 'td_fire', price: 70, poor: false },
      { kind: 'card', id: 'td_wipe', price: 60, poor: false },
      { kind: 'service', id: 'shop_upgrade', price: 30, poor: false },
      { kind: 'service', id: 'shop_remove', price: 15, poor: false },
    ], { shop: true });
    assert.equal(tdShopRes.results[0].rank, 1, 'TD Vending crowns td_fire #1 on card shelf');
    assert.ok(tdShopRes.results[2].rank === 1 || tdShopRes.results[3].rank === 1, 'TD Vending crowns best cheap service #1 on counter');

    // All overpriced drinks recommend LEAVE (`Save Gold`)
    tdRun.gold = 300;
    const overpricedDrinks = tdAdvApi.evaluatePicks('drink', [
      { id: 'goji', n: 5, price: 268, poor: false },
      { id: 'herbal', n: 5, price: 242, poor: false },
    ], { shop: true });
    assert.equal(overpricedDrinks.recommendSkip, true, 'TD Drinks recommends LEAVE when all remaining drinks are heavily overpriced (x5)');
    assert.equal(overpricedDrinks.skipReason, 'Save Gold', 'labels overpriced Drinks skip as Save Gold');

    // Live TD board telemetry: 0 ammo turrets penalizes `td_refill` (`No Ammo Guns`), heavy turret (`silo`) boosts `pr_holy` (`3x Heavy Gun`),
    // ruins boost `pr_raise` (`Fix Ruins`), high-stack `td_inc` (`n: 12`) is protected from Remove (`High Stacks +12`),
    // and duplicate Co-op Team-Shared relic (`cooler`) in shop is penalized (`Owned (+60G Loss)`)!
    tdOnline.room = null;
    tdTowerCtrl.now = {
      s: {
        n: 8,
        gold: 180,
        guns: true,
        home: { hp: 500, max: 500 },
        p: { role: 'priest', hp: 66, max: 66, packs: [] },
        all: [{ packs: [] }, { packs: ['cooler'] }],
        builds: [
          { kind: 'silo', hp: 260, max: 260 },
          { kind: 'laser', hp: 80, max: 100 },
          { kind: 'drill', hp: 80, max: 80 },
          { kind: 'drill', hp: 80, max: 80 },
          { kind: 'compiler', hp: 100, max: 100 },
          { kind: 'fab', hp: 100, max: 100 },
        ],
        ruins: [{ kind: 'printer' }, { kind: 'coil' }],
      },
    };
    tdRun.wave = 8;
    tdRun.gold = 180;
    const boardCards = tdAdvApi.evaluatePicks('card', [{ id: 'td_refill' }, { id: 'pr_holy' }, { id: 'pr_raise' }, { id: 'td_crunch' }]);
    assert.ok(boardCards.results[0].reasons.includes('No Ammo Guns'), 'TD board-aware AGI penalizes td_refill when only electric/silo turrets exist');
    assert.ok(boardCards.results[1].reasons.includes('3x Heavy Gun'), 'TD board-aware AGI boosts pr_holy when silo/laser heavy turret exists');
    assert.ok(boardCards.results[2].reasons.includes('Fix Ruins'), 'TD board-aware AGI boosts pr_raise when 2+ ruins exist');
    assert.ok(boardCards.results[3].reasons.includes('Big Factory'), 'TD board-aware AGI boosts td_crunch with 4+ factory buildings');

    const stackedRm = tdAdvApi.evaluatePicks('remove', [
      { id: 'td_inc', up: 0, n: 12 },
      { id: 'println', up: 0, n: 0 },
    ]);
    assert.equal(stackedRm.best.id, 'println', 'TD Remove protects high-stack td_inc (n=12) over starter println');
    assert.ok(stackedRm.results[0].reasons.includes('High Stacks +12'), 'TD Remove labels high-stack td_inc with High Stacks +12');

    const dupSharedShop = tdAdvApi.evaluatePicks('relic', [
      { id: 'cooler', price: 120, poor: false },
      { id: 'ssd', price: 120, poor: false },
    ], { shop: true });
    assert.equal(dupSharedShop.best.id, 'ssd', 'TD Shop avoids buying duplicate teammate-owned shared relic cooler (120G for +60G loss)');
    assert.ok(dupSharedShop.results[0].reasons.includes('Owned (+60G Loss)'), 'TD Shop labels duplicate shared relic as Owned (+60G Loss)');

    // 10b) V19 TD Strategy Audit Fixes (#1-#9):
    // #1 `pr_halo` (fixed from misspelled `pr_zone`), #2 Co-op `STATE.wv.s` read-only state capture when `TOWER.now === null`,
    // #3 live `MODALS` Vending `props.run` sync, #5 non-self-counting `blockCards`/`allySources` + `ci` barracks,
    // #6 exact `PI(e)` upgrade breakpoints & soft caps, #7 multi-hit `td_compound` / `cargo_run` / `td_wipe` / HP-cost / refresh buffs,
    // #8 `ssd`+`espresso`, `J7` relic pricing, `bareRun` relics, `bonus`x`lemon` Co-op, & God Mode free PickRelic!
    const coopTdModals = [];
    const coopTdState = {
      run: {
        side: 'tower',
        wave: 5,
        gold: 180,
        hp: 30,
        maxHp: 66,
        relics: ['keyboard', 'ssd'],
        deck: [
          { id: 'println', up: 0 },
          { id: 't_double', up: 0 },
          { id: 'tk_share', up: 0 },
          { id: 'pr_pair', up: 0 },
          { id: 'td_compound', up: 0 },
          { id: 'pr_smite', up: 0 },
          { id: 'td_scale', up: 0 },
          { id: 'td_scale', up: 0 },
        ],
      },
      wv: {
        s: {
          n: 5,
          gold: 180,
          guns: true,
          home: { hp: 320, max: 500 },
          p: { role: 'priest', hp: 30, max: 66, energy: 4, block: 12, packs: ['keyboard', 'ssd'], sips: { lemon: 1 } },
          all: [{ packs: ['keyboard', 'ssd'] }, { packs: ['cooler'] }],
          builds: [
            { kind: 'ci', hp: 90, max: 100 },
            { kind: 'laser', hp: 60, max: 100 },
            { kind: 'drill', hp: 60, max: 100 },
          ],
          ruins: [{ kind: 'printer' }],
        },
      },
    };
    const coopTdOnline = { room: { mode: 'tower', seats: [{ cls: 'priest' }, { cls: 'crab' }] }, me: 0, eye: null };
    const coopTdCardStats = {
      ...tdCardStats,
      pr_halo: { cost: 2, zone: 10, care: 4, most: 99 },
      tk_share: { cost: 1, cover: 30, most: 99 },
      t_double: { cost: 1, double: 1, up: { cost: 0 }, lv: { block: 5 }, most: 99 },
      p_deploy: { cost: 2, power: 'deploy', v: 5, up: { v: 4 }, lv: { cost: -1 }, most: 2 },
      td_inc: { cost: 1, way: 'arc', hit: 5, grow: 1, up: { hit: 8 }, most: 99 },
      tk_standby: { cost: 2, power: 'standby', v: 50, up: { v: 75 }, most: 99 },
      tk_anchor: { cost: 2, power: 'anchor', v: 25, up: { v: 35 }, most: 99 },
      td_temp: { cost: 2, temp: 20, up: { temp: 30 }, most: 99 },
      tk_wall: { cost: 1, wall: 3, up: { wall: 5 }, most: 99 },
      td_fib: { cost: 2, way: 'arc', hit: 22, half: 1, most: 99 },
      cargo_run: { cost: 1, way: 'arc', hit: 5, calm: 1, most: 99 },
      td_wipe: { cost: 1, way: 'wreck', hit: 90, most: 99 },
      asm: { cost: 2, way: 'boom', hit: 38, hp: 6, most: 99 },
      td_scale: { cost: 1, scale: 8, most: 99 },
      td_rollback: { cost: 1, home: 15, block: 10, most: 99 },
      pr_smite: { cost: 1, power: 'smite', most: 99 },
    };
    const coopTdRelics = {
      ...advRelics,
      cooler: { rarity: 'rare', price: 150 },
      chair: { rarity: 'common', price: 130 },
      intern: { rarity: 'common', price: 120 },
      bonus: { rarity: 'common', price: 80 },
      ssd: { rarity: 'epic', price: 150 },
      coredump: { rarity: 'common', price: 80 },
    };
    let coopTdApi = null;
    const coopTdH = {
      _noAutoLoop: true,
      cfg: { godMode: false, infEnergy: false, agi: true },
      _bind(api) { coopTdApi = api; },
    };
    attachCrabHookBridge(
      coopTdH,
      {
        CARDS: {
          ...tdAdvCards,
          pr_halo: { id: 'pr_halo', ch: 'tower', type: 'skill', rarity: 'rare', school: 'own' },
          tk_share: { id: 'tk_share', ch: 'tower', type: 'skill', rarity: 'rare', school: 'own' },
          t_double: { id: 't_double', type: 'skill', rarity: 'rare', school: 'own' },
          p_deploy: { id: 'p_deploy', ch: 'tower', type: 'power', rarity: 'epic', school: 'own' },
          td_inc: { id: 'td_inc', ch: 'tower', type: 'attack', rarity: 'rare', school: 'own' },
          td_fib: { id: 'td_fib', ch: 'tower', type: 'attack', rarity: 'rare', school: 'own' },
          cargo_run: { id: 'cargo_run', type: 'attack', rarity: 'common', school: 'neutral' },
          asm: { id: 'asm', type: 'attack', rarity: 'rare', school: 'unsafe' },
          td_scale: { id: 'td_scale', ch: 'tower', type: 'skill', rarity: 'rare', school: 'own' },
          td_rollback: { id: 'td_rollback', ch: 'tower', type: 'skill', rarity: 'rare', school: 'own' },
          pr_smite: { id: 'pr_smite', ch: 'tower', type: 'power', rarity: 'epic', school: 'own' },
        },
        RELICS: coopTdRelics,
        STATE: coopTdState,
        MODALS: coopTdModals,
        TOWER: { now: null },
        TD_CARD_STATS: coopTdCardStats,
        ONLINE_STATE: coopTdOnline,
        SPEEDS: [1],
      },
      {
        doc: { querySelectorAll: () => [] },
        storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        loc: { reload: () => {} },
      }
    );

    // #2 Co-op `STATE.wv.s`: watermark gets live `homeHp`, and AGI gets live board + teammate `cooler` dedup even with `TOWER.now === null`!
    const coopSt = coopTdApi.getState();
    assert.equal(coopSt.homeHp, 320, 'Co-op TD getState() reads live homeHp from STATE.wv.s when TOWER.now is null');
    assert.equal(coopSt.homeMaxHp, 500, 'Co-op TD getState() reads live homeMaxHp from STATE.wv.s');
    const coopDup = coopTdApi.evaluatePicks('relic', [
      { id: 'cooler', price: 150, poor: false },
      { id: 'bonus', price: 80, poor: false },
      { id: 'chair', price: 130, poor: false },
    ], { shop: true });
    assert.equal(coopDup.profile.hasBoardState, true, 'Co-op TD AGI reads live board state via STATE.wv.s');
    assert.equal(coopDup.profile.ciCount, 1, 'Co-op TD AGI counts CI/CD barracks on board');
    assert.equal(coopDup.profile.factoryCount, 2, 'Co-op TD AGI includes ci in factoryCount alongside drill');
    assert.equal(coopDup.best.id, 'bonus', 'Co-op TD Shop picks Co-op bonus (+xLemon Mult) over duplicate teammate cooler & overpriced chair');
    assert.ok(coopDup.results[0].reasons.includes('Owned (+60G Loss)'), 'Co-op TD Shop triggers Owned (+60G Loss) on teammate cooler via STATE.wv.s');
    assert.ok(coopDup.results[2].reasons.includes('Overpriced'), 'TD Shop applies Overpriced penalty to 130G chair');

    // #1 `pr_halo`, #5 non-self-counting `blockCards`/`allySources`, #7 synergies (`td_fib` 5x Compound, `cargo_run` 0E Trigger, `td_wipe` Wastes 2x, `asm` Low HP Risk, 3rd `td_scale` No Stack, `td_rollback` Heal Server)
    const coopCards = coopTdApi.evaluatePicks('card', [
      { id: 'pr_halo' },
      { id: 'td_fib' },
      { id: 'cargo_run' },
      { id: 'td_wipe' },
      { id: 'asm' },
      { id: 'td_scale' },
      { id: 'td_rollback' },
      { id: 'pr_pair' },
    ]);
    assert.equal(coopCards.profile.blockCards, 0, 'tk_share (building cover) & t_double do NOT inflate player blockCards');
    assert.equal(coopCards.profile.allyCards, 0, 'pr_pair does NOT self-count in allyCards');
    assert.equal(coopCards.profile.allySources, 1, 'CI barracks contributes to allySources for pr_pair');
    assert.ok(coopCards.results[0].score >= 88 && coopCards.results[0].reasons.includes('Heal Builds'), 'pr_halo (fixed ID) scores high with Priest Support + Heal Builds');
    assert.ok(coopCards.results[1].reasons.includes('5x Compound'), 'td_fib gets 5x Compound synergy with td_compound');
    assert.ok(coopCards.results[2].reasons.includes('0E Trigger'), 'cargo_run gets 0E Trigger synergy instead of Basic Starter penalty');
    assert.ok(coopCards.results[3].reasons.includes('Wastes 2x'), 'td_wipe gets Wastes 2x anti-synergy with keyboard relic');
    assert.ok(coopCards.results[4].reasons.includes('Low HP Risk'), 'asm gets Low HP Risk penalty at 30/66 HP');
    assert.ok(coopCards.results[5].reasons.includes('No Stack'), '3rd td_scale gets refresh-buff No Stack penalty');
    assert.ok(coopCards.results[6].reasons.includes('Heal Server'), 'td_rollback gets Heal Server boost at 320/500 server HP');
    assert.ok(coopCards.results[7].reasons.includes('CI Barracks'), 'pr_pair recognizes board CI barracks as ally source');

    // #5 Unreachable-dead-code fix: `t_double` remove hits `No Block`, and `pr_pair` remove hits `No Allies` once `ci` is gone!
    coopTdState.wv.s.builds = [];
    const rmDead = coopTdApi.evaluatePicks('remove', [
      { id: 't_double', up: 0 },
      { id: 'pr_pair', up: 0 },
      { id: 'cargo_run', up: 0 },
    ]);
    assert.ok(rmDead.results[0].reasons.includes('No Block'), 't_double Remove triggers No Block when player has 0 player-block cards (even with tk_share)');
    assert.ok(rmDead.results[1].reasons.includes('No Allies'), 'pr_pair Remove triggers No Allies when deck/board have 0 actual ally generators');
    assert.ok(!rmDead.results[2].reasons.includes('Basic Starter'), 'cargo_run is NOT misclassified as a Basic Starter in TD Remove');

    // #6 Exact `PI(e)` Upgrade formulas: `td_inc` Lv0 vs Lv1, `tk_standby` Lv4 & `tk_anchor` Lv9 soft caps, `p_deploy`, `macro` Lv1, `td_temp`, `tk_wall`, `t_double` Lv1, `pr_holy` Lv0 vs Lv1
    const upAudit = coopTdApi.evaluatePicks('upgrade', [
      { id: 'td_inc', up: 0, n: 15 },
      { id: 'td_inc', up: 1, n: 0 },
      { id: 'tk_standby', up: 4 },
      { id: 'tk_anchor', up: 9 },
      { id: 'p_deploy', up: 0 },
      { id: 'macro', up: 1 },
      { id: 'td_temp', up: 0 },
      { id: 'tk_wall', up: 0 },
      { id: 't_double', up: 1 },
      { id: 'pr_holy', up: 0 },
      { id: 'pr_holy', up: 1 },
    ]);
    assert.ok(!upAudit.results[0].reasons.includes('+1 Perm Grow'), 'td_inc Lv0->1 does NOT falsely claim +1 Perm Grow');
    assert.ok(upAudit.results[1].reasons.includes('+1 Perm Grow'), 'td_inc Lv1->2 correctly awards +1 Perm Grow');
    assert.ok(upAudit.results[1].score > upAudit.results[0].score, 'td_inc Lv1->2 outscores Lv0->1 even when Lv0 has 15 stacks (stacks are added after 1.3x)');
    assert.equal(upAudit.results[2].score, 5, 'tk_standby at soft cap Lv4 (100%) scores 5');
    assert.equal(upAudit.results[2].tag, 'Cap Reached', 'tk_standby Lv4 labeled Cap Reached');
    assert.equal(upAudit.results[3].score, 5, 'tk_anchor at soft cap Lv9 (75%) scores 5');
    assert.ok(upAudit.results[4].reasons.includes('5 -> 4 Plays'), 'p_deploy Lv0->1 gets 5 -> 4 Plays breakpoint');
    assert.ok(upAudit.results[5].reasons.includes('2x Double Atk'), 'macro Lv1->2 gets 2x Double Atk breakpoint');
    assert.ok(upAudit.results[6].reasons.includes('1.45x Gun Dmg'), 'td_temp gets 1.45x Gun Dmg scaling bonus');
    assert.ok(upAudit.results[7].reasons.includes('1.3x Wall HP'), 'tk_wall gets 1.3x Wall HP bonus');
    assert.ok(upAudit.results[8].reasons.includes('+10 Free Blk'), 't_double Lv1->2 gets +10 Free Blk bonus');
    assert.ok(upAudit.results[9].score > upAudit.results[10].score && upAudit.results[10].reasons.includes('+1s 3x Turret'), 'pr_holy Lv1->2 (+1s) properly diminishes vs Lv0->1 (+3s)');

    // #8 Drinks `ssd`+`espresso` cap, `bareRun` `cooler` penalty, & God Mode free `PickRelic` keeps `worthIt = true`!
    const ssdDrinks = coopTdApi.evaluatePicks('drink', [
      { id: 'espresso', n: 0, price: 50, poor: false },
      { id: 'volt', n: 0, price: 60, poor: false },
    ], { shop: true });
    assert.ok(ssdDrinks.results[0].reasons.includes('SSD Cap') && ssdDrinks.results[0].worthIt === false, 'espresso gets SSD Cap penalty when player already owns ssd');
    coopTdState.wv.s.guns = false;
    const bareRelics = coopTdApi.evaluatePicks('relic', ['cooler', 'psu']);
    assert.ok(bareRelics.results[0].reasons.includes('No Turrets') && bareRelics.best.id === 'psu', 'bareRun (0 turrets) penalizes cooler with No Turrets');
    coopTdOnline.room = null;
    coopTdH.cfg.godMode = true;
    const godFreeRelic = coopTdApi.evaluatePicks('relic', ['chair', 'coredump']);
    assert.equal(godFreeRelic.best.worthIt, true, 'Free PickRelic in God Mode preserves worthIt=true for green BEST highlight');
    coopTdH.cfg.godMode = false;

    // #3 Live `MODALS` Vending `props.run` sync: post-purchase modal `gold`/`deck`/`relics` immediately update `getShopStock()` and `evaluatePicks()`!
    const liveModalRun = {
      ...coopTdState.run,
      gold: 40,
      relics: ['keyboard', 'ssd', 'bonus'],
      deck: [...coopTdState.run.deck, { id: 'cr_flow', up: 1 }, { id: 'cr_flow', up: 0 }],
    };
    const liveModalStock = {
      endless: true,
      upgraded: 0,
      removed: 0,
      fee: { up: [30, 4], cut: [15, 5] },
      cards: [{ id: 'cr_flow', up: 0, price: 60, sold: false }],
      relics: ['bonus', 'cooler'],
    };
    coopTdModals.push({ view: { __name: 'Vending' }, props: { run: liveModalRun, stock: liveModalStock } });
    const liveStock = coopTdApi.getShopStock();
    assert.equal(liveStock.gold, 40, 'getShopStock() reads live post-purchase gold from Vending modal.props.run');
    assert.equal(liveStock.slots.A1.poor, true, 'getShopStock() immediately marks 60G A1 poor after modal gold drops to 40G');
    assert.equal(liveStock.slots.B1, undefined, 'getShopStock() hides newly purchased bonus relic via modal.props.run.relics');
    const liveEval = coopTdApi.evaluatePicks('card', [{ id: 'cr_flow', price: 60, poor: true }], { shop: true });
    assert.ok(liveEval.results[0].reasons.includes('Flow Capped'), 'TD AGI immediately reflects newly bought cr_flow cap from Vending modal.props.run.deck');
    coopTdModals.length = 0;
  }

  // V19 Multi-select Vending inline bench (`.on` already-selected card skipped cleanly so `#1` moves to NEXT best card, preserving modalDeck index!)
  const msCard0 = { disabled: false, classList: mkClassList('card on'), getAttribute: a => (a === 'data-id' ? 'println' : ''), querySelector: () => null };
  const msCard1 = { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'td_inc' : ''), querySelector: () => null };
  const msBenchModal = {
    hidden: false, style: {}, classList: mkClassList('modal vend picking'),
    querySelector: sel =>
      sel === 'section.bench'
        ? {
            querySelector: s => (s === 'h3' ? { textContent: '挑几张牌删掉' } : s === 'button.go' ? { textContent: '删牌' } : null),
            querySelectorAll: s => (s === 'button.card[data-id]' ? [msCard0, msCard1] : []),
          }
        : null,
    querySelectorAll: () => [],
  };
  const msScan = scanActiveChoices(mkDoc([msBenchModal]), new Map(), null, null, {
    name: 'Vending',
    props: { run: { deck: [{ id: 'println', up: 0, n: 0 }, { id: 'td_inc', up: 2, n: 15 }] } },
  });
  assert.equal(msScan?.kind, 'remove', 'V19 multi-select Vending shredder matches 挑几张牌删掉');
  assert.deepEqual(msScan?.entries.map(e => `${e.id}:${e.up}:${e.n}:${e.slotIndex}`), ['td_inc:2:15:1'], 'V19 multi-select Vending skips .on selected card and preserves exact modalDeck index & n stacks');

  // #4 Filtered `Vending` inline upgrade bench: max-level `cr_flow+2` at deck[0] is filtered out by `stock.full`, so DOM[0] `td_inc` aligns cleanly to deck[1] (`n: 14`)!
  const upFilteredCard0 = { disabled: false, classList: mkClassList('card'), getAttribute: a => (a === 'data-id' ? 'td_inc' : ''), querySelector: () => null };
  const upBenchModal = {
    hidden: false, style: {}, classList: mkClassList('modal vend picking'),
    querySelector: sel =>
      sel === 'section.bench'
        ? {
            querySelector: s => (s === 'h3' ? { textContent: '升级一张牌' } : s === 'button.go' ? { textContent: '升级' } : null),
            querySelectorAll: s => (s === 'button.card[data-id]' ? [upFilteredCard0] : []),
          }
        : null,
    querySelectorAll: () => [],
  };
  const upFilteredScan = scanActiveChoices(mkDoc([upBenchModal]), new Map(), null, null, {
    name: 'Vending',
    props: {
      stock: { full: c => c.id === 'cr_flow' && (+c.up || 0) >= 2 },
      run: { deck: [{ id: 'cr_flow', up: 2, n: 0 }, { id: 'td_inc', up: 1, n: 14 }] },
    },
  }, true);
  assert.equal(upFilteredScan?.kind, 'upgrade', 'V19 filtered Vending upgrade bench detected as upgrade');
  assert.deepEqual(upFilteredScan?.entries.map(e => `${e.id}:${e.up}:${e.n}`), ['td_inc:1:14'], 'V19 filtered Vending upgrade bench aligns DOM index with stock.full()-filtered deck preserving n=14');

  // #9 1-relic Gacha `PickRelic` in TD + 2D `Bench` upgrade allowing `+1` cards in TD!
  const gachaRelicModal = {
    hidden: false, style: {}, classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel =>
      sel === '.row > button.rcard'
        ? [{ disabled: false, querySelector: () => ({ style: { backgroundImage: 'url(relics/cooler.png)' }, getAttribute: () => '' }) }]
        : [],
  };
  const gachaScan = scanActiveChoices(mkDoc([gachaRelicModal]), new Map(), null, null, { name: 'PickRelic', props: { ids: ['cooler'] } }, true);
  assert.deepEqual(gachaScan?.entries.map(e => e.id), ['cooler'], 'V19 1-relic TD Gacha PickRelic detected cleanly');

  const td2dCard = { disabled: false, classList: mkClassList('card up'), getAttribute: a => (a === 'data-id' ? 'td_inc' : ''), querySelector: () => ({ textContent: '递增+1' }) };
  const td2dBenchModal = {
    hidden: false, style: {}, classList: mkClassList('modal scene'),
    querySelector: sel => (sel === '.leaf' ? {} : sel === 'button.crank, i.roll' ? {} : null),
    querySelectorAll: sel => (sel === '.leaf .pocket' ? [{ querySelector: () => td2dCard }] : []),
  };
  const td2dScan = scanActiveChoices(mkDoc([td2dBenchModal]), new Map(), null, null, { name: 'Bench', props: { job: 'up', list: [{ c: { id: 'td_inc', up: 1, n: 9 } }] } }, true);
  assert.deepEqual(td2dScan?.entries.map(e => `${e.id}:${e.up}:${e.n}`), ['td_inc:1:9'], 'V19 2D Bench fallback in TD keeps +1 cards upgradeable and preserves numeric up & n stacks');

  const parcelLot = {
    disabled: false,
    classList: mkClassList('lot'),
    querySelector: sel =>
      sel === '.parcel'
        ? { getAttribute: a => (a === 'data-tip-html' ? '<b>Solid State Drive</b>' : '') }
        : sel === '.note b i, .price'
          ? { textContent: '120' }
          : null,
  };
  const parcelShopModal = {
    hidden: false, style: {}, classList: mkClassList('modal'),
    querySelector: () => null,
    querySelectorAll: sel => (sel === 'button.lot:not(.sold)' ? [parcelLot] : []),
  };
  const parcelScan = scanActiveChoices(mkDoc([parcelShopModal]), new Map([['Solid State Drive', 'ssd']]));
  assert.deepEqual(parcelScan?.entries.map(e => `${e.kind}:${e.id}:${e.price}`), ['relic:ssd:120'], 'V19 3D <canvas class="parcel"> relic box extracted cleanly in Shop');

  for (const sel of ['#inspect', '#blocks', '.unbox']) {
    const blockedDoc = {
      querySelector: q => (q === sel ? { hidden: false, style: {} } : null),
      querySelectorAll: q => (q === '.modal' ? [pyCampModal] : []),
    };
    assert.equal(scanActiveChoices(blockedDoc, new Map()), null, `V19 ${sel} overlay suppresses background Advisor pills`);
  }

  assert.deepEqual(
    scanActiveChoices(mkDoc([mkEnChoiceModal(['CREATE INDEX 升级一张牌，只能做一次', 'VACUUM 回复 50% 的最大生命'])]), new Map())?.entries.map(e => e.id),
    ['camp_up', 'camp_heal'],
    'V19 once-per-campfire upOnce choice matches camp_up cleanly'
  );

  advState.world.s.foes = [];
  advState.wv = null;

  console.log('  [PASS] all 420 AGI (Pick / Upgrade / Remove / Copy / Forge / Route / Choices / Shop Services / Ch4 / V17 / V18 / V19 Tower Defense / Anti-Bloat Skip) assertions passed!');
}
}
