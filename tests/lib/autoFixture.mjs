import { attachCrabHookBridge } from '../../src/runtime/bridge.js';

export function createAutoBattleHarness() {
  const autoCards = {
    println: { id: 'println', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { dmg: 10 }, up: { dmg: 15 } },
    borrowck: { id: 'borrowck', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'neutral', kw: [], n: { block: 12 }, up: { block: 16 } },
    macro: { id: 'macro', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'neutral', kw: [], n: {} },
    conflict: { id: 'conflict', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    node_modules: { id: 'node_modules', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    nullptr: { id: 'nullptr', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    clone: { id: 'clone', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: [], pick: true, n: {} },
    drop: { id: 'drop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { dmg: 5, per: 4 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * (b.exhaust?.length || 0) }) },
    d_effect: { id: 'd_effect', type: 'power', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: { v: 14 } },
    d_catch: { id: 'd_catch', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: {} },
    d_todo: { id: 'd_todo', type: 'attack', target: 'enemy', cost: 0, rarity: 'final', school: 'dirty', kw: ['sure'], n: {} },
    d_btw: { id: 'd_btw', type: 'skill', target: 'self', cost: 1, rarity: 'dirty', school: 'dirty', kw: [], n: { v: 4 } },
    d_quit: { id: 'd_quit', type: 'skill', target: 'enemy', cost: 1, rarity: 'dirty', school: 'dirty', kw: ['exhaust'], n: {} },
    asm: { id: 'asm', type: 'attack', target: 'enemy', cost: 1, rarity: 'legendary', school: 'unsafe', kw: ['unsafe'], n: { hp: 6, dmg: 38 } },
    gc: { id: 'gc', type: 'attack', target: 'all', cost: 1, rarity: 'rare', school: 'unsafe', kw: [], n: { dmg: 6 }, up: { dmg: 9 } },
    bench: { id: 'bench', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: ['sure'], n: { mul: 2 }, up: { mul: 3 } },
    flyer: { id: 'flyer', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'riir', kw: [], n: { riir: 4 }, up: { riir: 6 } },
    deprecated: { id: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'riir', kw: [], n: { dmg: 5, vuln: 2 } },
    martyr: { id: 'martyr', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'riir', kw: [], n: { v: 2 } },
    online: { id: 'online', type: 'skill', target: 'all', cost: 0, rarity: 'rare', school: 'riir', kw: [], n: { draw: 1, riir: 2 } },
    issues: { id: 'issues', type: 'skill', target: 'random', cost: 1, rarity: 'rare', school: 'riir', kw: [], n: { riir: 4, times: 3 } },
    zero_cost: { id: 'zero_cost', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'own', kw: ['move'], n: { draw: 3 } },
    x_heal: { id: 'x_heal', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', ai: true, kw: ['exhaust'], n: { heal: 9 } },
    x_loop: { id: 'x_loop', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { dmg: 5, times: 4 } },
    x_rewrite: { id: 'x_rewrite', type: 'attack', target: 'enemy', cost: 3, rarity: 'legendary', school: 'ai', ai: true, kw: [], n: { dmg: 60 } },
    x_same: { id: 'x_same', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { block: 9 } },
    mut_borrow: { id: 'mut_borrow', type: 'attack', target: 'enemy', cost: 2, rarity: 'uncommon', school: 'own', kw: ['borrow'], n: { dmg: 15 } },
    own_system: { id: 'own_system', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { v: 4 } },
    arcmutex: { id: 'arcmutex', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'own', kw: [], n: { v: 1 } },
    pain: { id: 'pain', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 } },
    rfc: { id: 'rfc', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'riir', kw: [], n: { block: 7, down: 2 } },
    turbofish: { id: 'turbofish', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'neutral', kw: ['sure'], n: { dmg: 7 }, up: { dmg: 10 } },
    riir: { id: 'riir', type: 'skill', target: 'enemy', cost: 1, rarity: 'common', school: 'riir', kw: [], n: { riir: 6 }, up: { riir: 9 } },
    move_heavy: { id: 'move_heavy', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'own', kw: ['move'], n: { dmg: 17 } },
    fearless: { id: 'fearless', type: 'attack', target: 'all', cost: 'X', rarity: 'epic', school: 'own', kw: [], n: { dmg: 8 }, up: { dmg: 11 } },
    leak: { id: 'leak', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], n: { hp: 3, en: 2 } },
    transmute: { id: 'transmute', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'unsafe', kw: ['unsafe'], pick: true, n: { hp: 2 }, up: { upRare: 1 } },
    nightly: { id: 'nightly', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'unsafe', kw: [], n: { v: 1 } },
    x_hit: { id: 'x_hit', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'ai', ai: true, kw: [], n: { dmg: 8 } },
    x_ship: { id: 'x_ship', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { dmg: 8, times: 0 } },
    x_short: { id: 'x_short', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: {} },
    x_idle: { id: 'x_idle', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { dmg: 10 } },
    x_paste: { id: 'x_paste', type: 'skill', target: 'self', cost: 1, up: { cost: 0 }, rarity: 'rare', school: 'ai', ai: true, kw: [], pick: true, pickOf: c => autoCards[c.id].type === 'attack', n: {} },
    x_free: { id: 'x_free', type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'ai', ai: true, kw: [], n: { dmg: 9 } },
    x_mock: { id: 'x_mock', type: 'skill', target: 'all', cost: 1, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { weak: 2 } },
    x_blame: { id: 'x_blame', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'ai', ai: true, kw: [], n: { mul: 2, draw: 1 }, up: { mul: 3 } },
    inj_tokens: { id: 'inj_tokens', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { weak: 2, vuln: 2 } },
    d_important: { id: 'd_important', type: 'attack', target: 'enemy', cost: 1, rarity: 'dirty', school: 'dirty', kw: ['sure'], n: { dmg: 40 } },
    ai_sorry: { id: 'ai_sorry', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', ai: true, kw: ['stay'], n: {} },
    leakmem: { id: 'leakmem', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    debt: { id: 'debt', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: ['unplayable'], n: {} },
    k_deprecated: { id: 'k_deprecated', pic: 'deprecated', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'riir', kw: [], n: { dmg: 5, vuln: 2 } },
    fork_alt: { id: 'fork_alt', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 8 }, up: { dmg: 12 } },
    fork_pr: { id: 'fork_pr', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'fork', kw: [], n: { dmg: 7, per: 4 }, dyn: (b, t) => ({ dmg: t.dmg + t.per * b.hand.filter(c => c.temp).length }) },
    contrib: { id: 'contrib', type: 'attack', target: 'random', cost: 0, rarity: 'token', school: 'fork', kw: [], n: { dmg: 3, block: 2 } },
    fork_fork: { id: 'fork_fork', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'fork', pick: true, kw: [], n: { copies: 1 }, up: { copies: 2 } },
    t_double: { id: 't_double', type: 'skill', target: 'self', cost: 2, rarity: 'epic', school: 'tank', kw: ['exhaust'], n: {}, up: { cost: 1 } },
    t_switch: { id: 't_switch', type: 'attack', target: 'all', cost: 2, rarity: 'legendary', school: 'tank', kw: [], n: { dmg: 0 }, dyn: b => ({ dmg: b.player?.block || 0 }) },
    fork_army: { id: 'fork_army', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'fork', kw: [], n: { dmg: 3, times: 1 }, dyn: b => ({ times: (b.playedThisTurn || 0) + 1 }) },
    fork_upstream: { id: 'fork_upstream', type: 'skill', target: 'self', cost: 1, rarity: 'legendary', school: 'fork', kw: [], n: { copies: 3 } },
    inj_ignore: { id: 'inj_ignore', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: ['exhaust'], n: { confuse: 1 } },
    inj_roleplay: { id: 'inj_roleplay', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'inject', kw: [], n: { draw: 1 } },
    inj_err: { id: 'inj_err', type: 'skill', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { err: 3 } },
    inj_jail: { id: 'inj_jail', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'inject', kw: [], n: { dmg: 8 } },
    inj_system: { id: 'inj_system', type: 'skill', target: 'enemy', cost: 1, rarity: 'special', school: 'inject', kw: ['exhaust'], n: { turns: 2 } },
    hand_line: { id: 'hand_line', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'hand', kw: [], n: { dmg: 5, craft: 1 } },
    hand_comment: { id: 'hand_comment', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'hand', kw: [], n: { draw: 1, craft: 1 } },
    hand_offline: { id: 'hand_offline', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'hand', kw: [], n: { craft: 3, draw: 2 } },
    hand_masterpiece: { id: 'hand_masterpiece', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'hand', kw: [], n: { dmg: 16 } },
    hand_kata: { id: 'hand_kata', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'hand', kw: [], n: { dmg: 5, times: 2 }, dyn: (b, t) => ({ times: t.times + +((b.player?.st?.craft || 0) >= 3) }) },
    tab_prompt: { id: 'tab_prompt', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'tab', tabless: true, kw: [], n: { block: 7 } },
    tab_vibe: { id: 'tab_vibe', type: 'attack', target: 'enemy', cost: 1, rarity: 'epic', school: 'tab', kw: ['exhaust'], n: { dmg: 20, bugs: 2 } },
    s_open: { id: 's_open', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 12 } },
    s_prompt: { id: 's_prompt', type: 'skill', target: 'self', cost: 'X', rarity: 'short', school: 'short', kw: [], n: { pct: 6 } },
    s_report: { id: 's_report', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 4 } },
    s_exodus: { id: 's_exodus', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { pct: 7, draw: 1 } },
    s_plug: { id: 's_plug', type: 'skill', target: 'self', cost: 0, rarity: 'short', school: 'short', kw: [], n: { block: 6 } },
    s_audit: { id: 's_audit', type: 'skill', target: 'self', cost: 1, rarity: 'short', school: 'short', kw: [], n: { draw: 1 } },
    dk_slop: { id: 'dk_slop', type: 'junk', target: 'self', cost: 0, rarity: 'junk', school: 'junk', kw: [], n: {} },
    dk_bite: { id: 'dk_bite', type: 'junk', target: 'self', cost: 1, rarity: 'junk', school: 'junk', kw: ['exhaust'], n: {} },
    dk_baidu: { id: 'dk_baidu', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 7 } },
    dk_water: { id: 'dk_water', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { block: 6 } },
    dk_tape: { id: 'dk_tape', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { block: 11, wear: 4 } },
    dk_extinguisher: { id: 'dk_extinguisher', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { block: 8, weak: 1, wear: 3 } },
    dk_crowbar: { id: 'dk_crowbar', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'sense', kw: [], n: { dmg: 20, wear: 3 } },
    dk_smack: { id: 'dk_smack', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 5, vuln: 2 } },
    dk_brick: { id: 'dk_brick', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { dmg: 14, wear: 3 } },
    dk_bandage: { id: 'dk_bandage', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'sense', kw: [], n: { block: 3 } },
    dk_manual: { id: 'dk_manual', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { draw: 2 } },
    dk_reboot: { id: 'dk_reboot', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'sense', kw: [], n: { draw: 2 } },
    dk_frisk: { id: 'dk_frisk', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'sense', kw: [], n: { dmg: 8, heal: 6 } },
    dk_paper: { id: 'dk_paper', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: [], n: { craft: 2, draw: 1 } },
    dk_ups: { id: 'dk_ups', type: 'power', target: 'self', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { v: 3 } },
    dk_torch: { id: 'dk_torch', type: 'skill', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'sense', kw: [], n: { light: 2, weak: 1, vuln: 3 } },
    dk_candle: { id: 'dk_candle', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'sense', kw: ['exhaust'], n: { heal: 6 } },
    dk_medkit: { id: 'dk_medkit', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'sense', kw: ['exhaust'], n: { heal: 15 } },
    dk_strobe: { id: 'dk_strobe', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'sense', kw: [], n: { light: 5, vuln: 3 } },
    dk_kr: { id: 'dk_kr', type: 'attack', target: 'enemy', cost: 2, rarity: 'epic', school: 'sense', kw: [], n: { dmg: 30, wear: 2 } },
    dk_highbeam: { id: 'dk_highbeam', type: 'attack', target: 'all', cost: 1, rarity: 'epic', school: 'sense', kw: [], n: { light: 4, dmg: 14 } },
    dk_bios: { id: 'dk_bios', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { e: 2, draw: 3 } },
    dk_generator: { id: 'dk_generator', type: 'skill', target: 'self', cost: 0, rarity: 'legendary', school: 'sense', kw: ['exhaust'], n: { charge: 40 } },
    ds_punch: { id: 'ds_punch', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 26 } },
    ds_busy: { id: 'ds_busy', type: 'skill', target: 'self', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { block: 24 } },
    ds_kick: { id: 'ds_kick', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 18, vuln: 2 } },
    ds_upper: { id: 'ds_upper', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'deepseek', ds: true, kw: [], n: { dmg: 30, e: 1 } },
    ds_think: { id: 'ds_think', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { draw: 3, e: 1 } },
    ds_price: { id: 'ds_price', type: 'skill', target: 'self', cost: 0, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: {} },
    ds_r1: { id: 'ds_r1', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { draw: 1 } },
    ds_distill: { id: 'ds_distill', type: 'skill', target: 'self', cost: 1, rarity: 'epic', school: 'deepseek', ds: true, kw: ['exhaust'], n: { n: 2 } },
    ds_chan: { id: 'ds_chan', type: 'attack', target: 'all', cost: 1, rarity: 'uncommon', school: 'deepseek', ds: true, kw: [], n: { dmg: 13, times: 4 } },
    ds_charge: { id: 'ds_charge', type: 'attack', target: 'enemy', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 70 } },
    ds_slam: { id: 'ds_slam', type: 'attack', target: 'all', cost: 2, rarity: 'rare', school: 'deepseek', ds: true, kw: [], n: { dmg: 32 } },
    t_check: { id: 't_check', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'tank', kw: [], n: { draw: 2, block: 4 } },
    coffee: { id: 'coffee', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'neutral', kw: ['move'], n: { en: 1, draw: 1 }, up: { en: 2, draw: 1 } },
    fc_chain: { id: 'fc_chain', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'check', kw: [], n: { block: 6, debunk: 1 } },
    fc_image: { id: 'fc_image', type: 'attack', target: 'enemy', cost: 1, rarity: 'uncommon', school: 'check', kw: [], n: { dmg: 10 } },
    fc_report: { id: 'fc_report', type: 'attack', target: 'enemy', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { dmg: 7, vuln: 2 } },
    fc_bait: { id: 'fc_bait', type: 'skill', target: 'self', cost: 0, rarity: 'uncommon', school: 'check', kw: [], n: { draw: 2 } },
    fc_unplug: { id: 'fc_unplug', type: 'skill', target: 'enemy', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { dmg: 6 } },
    lv_whale: { id: 'lv_whale', type: 'attack', target: 'enemy', cost: 2, rarity: 'legendary', school: 'lever', whale: true, kw: [], n: { dmg: 22 } },
    lv_long: { id: 'lv_long', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'lever', kw: [], n: { dmg: 14, draw: 1 } },
    lv_stop: { id: 'lv_stop', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'lever', kw: [], n: { block: 9 } },
    lv_margin: { id: 'lv_margin', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'lever', kw: [], n: { hp: 3, en: 2 } },
    st_cold: { id: 'st_cold', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'stake', pick: true, kw: [], n: { block: 8 } },
    st_halving: { id: 'st_halving', type: 'skill', target: 'enemy', cost: 2, rarity: 'epic', school: 'stake', kw: ['exhaust'], n: { max: 50 } },
    lq_add: { id: 'lq_add', type: 'skill', target: 'self', cost: 1, rarity: 'rare', school: 'pool', kw: ['exhaust'], n: { liq: 2 } },
    lq_arb: { id: 'lq_arb', type: 'attack', target: 'enemy', cost: 0, rarity: 'uncommon', school: 'pool', kw: [], n: { dmg: 4, draw: 1 } },
    lq_flash: { id: 'lq_flash', type: 'skill', target: 'self', cost: 0, rarity: 'rare', school: 'pool', kw: ['exhaust'], n: { en: 3, hurt: 8 } },
    lq_swap: { id: 'lq_swap', type: 'skill', target: 'self', cost: 0, rarity: 'common', school: 'pool', pick: true, kw: [], n: { draw: 1 } },
    lq_burn: { id: 'lq_burn', type: 'skill', target: 'self', cost: 1, rarity: 'uncommon', school: 'pool', pick: true, kw: [], n: { liq: 2 } },
    fn_key: { id: 'fn_key', type: 'skill', target: 'self', cost: 1, rarity: 'fake', school: 'fake', fake: true, kw: ['exhaust'], n: {} },
    fn_pnp: { id: 'fn_pnp', type: 'skill', target: 'self', cost: 0, rarity: 'fake', school: 'fake', fake: true, kw: ['unplayable'], n: {} },
    tr_up: { id: 'tr_up', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 8, cash: 40, hurt: 12 } },
    tr_down: { id: 'tr_down', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 8, cash: 40, hurt: 12 } },
    tr_pump: { id: 'tr_pump', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 6 } },
    tr_dump: { id: 'tr_dump', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 6 } },
    tr_squeeze: { id: 'tr_squeeze', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5, pct: 7 } },
    tr_take: { id: 'tr_take', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { pct: 30 } },
    tr_iceberg: { id: 'tr_iceberg', type: 'skill', target: 'self', cost: 0, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 9 } },
    tr_pure: { id: 'tr_pure', type: 'skill', target: 'self', cost: 1, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 5 } },
    tr_halt: { id: 'tr_halt', type: 'skill', target: 'self', cost: 2, rarity: 'token', school: 'trade', trade: true, kw: ['exhaust'], n: { s: 4 } },
  };

  class AutoBattleEngine {
    constructor() {
      this.turn = 1; this.energy = 2; this.maxEnergy = 3; this.over = null; this.paused = null;
      this.flags = {}; this.popupCount = 0; this.inspector = null; this.relics = new Set();
      this.ch2 = false; this.tabs = 0; this.last = null; this.gen = false; this.recent = []; this.playedThisTurn = 0;
      this.ch3 = false; this.levers = 0; this.lever = 0; this.live = null; this.rule = {};
      this.run = { dark: null };
      this.player = { hp: 40, maxHp: 75, block: 0, st: {} };
      this.enemies = [
        { i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 5, times: 1 }, def: {} },
        { i: 1, id: 'e1', hp: 8, maxHp: 30, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 20, times: 1 }, def: {} },
      ];
      this.hand = [];
      this.draw_ = [];
      this.discard = [];
      this.exhaust = [];
      this.trash = [];
      this.played = [];
      this.tabbed = [];
      this.generated = [];
      this.pulledLevers = 0;
    }
    canTab() { return !!(this.ch2 && this.tabs > 0 && !this.player.st.notab && (this.gen ? this.recent.length : this.last)); }
    tab() { if (!this.canTab()) return false; this.tabs--; this.tabbed.push(this.last.id); return true; }
    generate(idx = 0) { if (!this.canTab() || !this.recent[idx]) return false; this.tabs--; this.generated.push(this.recent[idx].id); return true; }
    canLever() { return !!(this.ch3 && !this.over && !this.paused && this.levers > 0); }
    pullLever() { if (!this.canLever()) return false; this.levers--; this.lever++; this.pulledLevers++; this.flags.levered = true; return true; }
    has(id) { return this.relics.has(id); }
    alive() { return this.enemies.filter(e => e.alive && !e.def?.screen); }
    anyAttack() { return this.alive().some(e => e.move?.dmg != null); }
    intentView(e) {
      if (e.def?.hidden) return { kind: 'unknown', name: 'undefined', note: '' };
      return e.move ? { dmg: e.move.dmg, times: e.move.times || 1 } : null;
    }
    incoming(e, n) { return n; }
    outgoing(n) {
      let v = n + (this.has('keyboard') && !this.flags.keyed ? 8 : 0);
      if (this.player?.st?.focus) v *= 2;
      if (this.player?.st?.four && (this.flags?.hits || 0) + 1 === this.player.st.four) v *= 3;
      return Math.max(0, Math.floor(v));
    }
    cost(c) {
      if (c.urge != null) return 0;
      const def = autoCards[c.id];
      const base = c.up && def.up?.cost != null ? def.up.cost : def.cost;
      if (base === 'X') return c.free ? 0 : 'X';
      if (c.free) return 0;
      if (def.late) return Math.max(1, base - (c.disc || 0) - Math.max(0, (this.turn || 1) - 1));
      const n2Extra = c.bugs?.includes('n2') ? (this.playedThisTurn || 0) : 0;
      const eff = Math.max(0, base + n2Extra);
      if (typeof base === 'number' && eff >= 2 && this.has('usb') && !this.flags.usb) return 0;
      return eff;
    }
    canPlay(c) {
      if (c.urge != null) return !this.flags.halt;
      const d = autoCards[c.id];
      if (!d || this.flags.halt || d.kw.includes('unplayable')) return false;
      if (c.lock != null && this.enemies[c.lock]?.alive) return false;
      if (d.pick && !this.hand.some(x => x !== c && (!d.pickOf || d.pickOf(x)))) return false;
      if (d.n?.light && (this.run?.dark?.light ?? 100) < d.n.light) return false;
      const cst = this.cost(c);
      return cst === 'X' ? this.energy > 0 : this.energy >= cst;
    }
    closePopup() { if (this.popupCount > 0) this.popupCount--; }
    play(uid, target, pick) {
      const idx = this.hand.findIndex(c => c.uid === uid);
      if (idx < 0) return false;
      const c = this.hand.splice(idx, 1)[0];
      const cst = this.cost(c);
      this.energy -= cst === 'X' ? this.energy : cst;
      this.played.push({ id: c.id, uid, target, pick });
      return true;
    }
  }

  const ab = new AutoBattleEngine();
  const abv = {
    b: ab, locked: false, pumping: false, drag: null, run: { stats: { cards: 0 } },
    stuffed: [], ended: 0, pumped: 0,
    doStuff(uid, slot) { this.stuffed.push({ uid, slot }); ab.hand = ab.hand.filter(c => c.uid !== uid); },
    pump() { this.pumped++; },
    end() { this.ended++; },
  };
  const autoState = { run: { hp: 40, maxHp: 75, gold: 0, deck: [], relics: [] }, bv: abv };
  const autoEnv = {
    doc: { querySelector: () => null, querySelectorAll: () => [] },
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    loc: { reload: () => {} },
  };
  let autoApi = null;
  const autoH = {
    _noAutoLoop: true,
    cfg: { autoBattle: true, godMode: false, oneShot: false, infEnergy: false, dmgMult: 1, noPopups: false, noJunk: false, freezeFoes: false, speedMult: 1, noVisualFx: false },
    _bind(api) { autoApi = api; },
  };
  attachCrabHookBridge(autoH, { BattleEngine: AutoBattleEngine, CARDS: autoCards, STATE: autoState, SPEEDS: [1, 1.8] }, autoEnv);
  return { autoCards, AutoBattleEngine, ab, abv, autoState, autoEnv, autoH, autoApi };
}
