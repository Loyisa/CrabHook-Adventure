import assert from 'node:assert/strict';
import { canAffordBothCards, selectBestCandidate } from '../src/runtime/autoBattle/core/ordering.js';
import { createAutoBattleHarness } from './lib/autoFixture.mjs';

export async function run() {
  console.log('\n=== 5d. DAG Ordering Solver & Debug Trace Verification ===');

  let passed = 0;
  const check = (cond, msg) => {
    assert.ok(cond, msg);
    passed++;
  };

  const mkCand = (id, uid, score, { cost = 1, rawCost = cost, en = 0, killsAll = false } = {}) => ({
    card: { id, uid },
    def: { id, type: 'skill' },
    stats: en ? { en } : {},
    rawCost,
    costNum: cost,
    off: { killsAll },
    score,
    reason: killsAll ? 'KILL ALL' : 'PLAY',
  });

  // 1. canAffordBothCards energy math (normal, immediate energy gain, conditional energy exclusion, X-cost)
  {
    const a1 = mkCand('a', 1, 100, { cost: 1 });
    const b1 = mkCand('b', 2, 200, { cost: 1 });
    const enCard = mkCand('coffee', 3, 100, { cost: 0, en: 2 });
    const condEn = mkCand('op_last', 4, 100, { cost: 1, en: 2 });
    const xCard = mkCand('fearless', 5, 100, { cost: 2, rawCost: 'X' });

    check(canAffordBothCards({ energy: 2 }, a1, b1) === true, '2E affords 1E + 1E');
    check(canAffordBothCards({ energy: 1 }, a1, b1) === false, '1E cannot afford 1E + 1E');
    check(canAffordBothCards({ energy: 0 }, enCard, mkCand('big', 6, 200, { cost: 2 })) === true, '0E +2E energy card affords 2E follow-up');
    check(canAffordBothCards({ energy: 1 }, condEn, b1) === false, 'conditional on-kill energy (op_last) does not count toward follow-up affordability');
    check(canAffordBothCards({ energy: 3 }, xCard, b1) === false, 'X-cost card drains all energy so cannot precede another card');
    check(canAffordBothCards({ energy: 2 }, a1, xCard) === true, '1E card leaves 1E for X-cost follow-up');
  }

  // 2. Basic A -> B ordering, zero trace when debug omitted, full trace when debug: true
  {
    const a = mkCand('enabler', 1, 100);
    const b = mkCand('payoff', 2, 300);
    const rules = [{ id: 'test:enabler-first', priority: 80, before: x => x.card.id === 'enabler', after: x => x.card.id === 'payoff' }];

    const rNoDebug = selectBestCandidate({ energy: 2 }, {}, [a, b], rules);
    check(rNoDebug.winner.card.id === 'enabler', 'DAG picks enabler over higher-score payoff when both affordable');
    check(rNoDebug.trace === null, 'DAG returns null trace when debug is omitted');

    const rDebug = selectBestCandidate({ energy: 2 }, {}, [a, b], rules, { debug: true });
    check(rDebug.winner.card.id === 'enabler', 'DAG debug mode picks same winner');
    check(rDebug.trace.orderEdges.length === 1 && rDebug.trace.orderEdges[0].rule === 'test:enabler-first', 'DAG debug trace records active rule edge');
    check(rDebug.trace.droppedCycles.length === 0, 'acyclic graph drops zero edges');

    const rTight = selectBestCandidate({ energy: 1 }, {}, [a, b], rules, { debug: true });
    check(rTight.winner.card.id === 'payoff', 'DAG skips constraint when energy cannot afford both');
    check(rTight.trace.orderEdges.length === 0, 'no edge created when unaffordable');
  }

  // 3. KILL ALL exemption vs overrideKillAll
  {
    const setup = mkCand('setup', 1, 100);
    const lethal = mkCand('nuke', 2, 3000, { killsAll: true });
    const permKill = mkCand('perm_kill', 3, 3000, { killsAll: true });
    const wearKill = mkCand('wear_kill', 4, 3050, { killsAll: true });

    const rExempt = selectBestCandidate(
      { energy: 3 },
      {},
      [setup, lethal],
      [{ id: 'test:setup-before-nuke', before: x => x.card.id === 'setup', after: x => x.card.id === 'nuke' }]
    );
    check(rExempt.winner.card.id === 'nuke', 'KILL ALL candidate is exempt from normal ordering rules');

    const rOverride = selectBestCandidate(
      { energy: 3 },
      {},
      [permKill, wearKill],
      [{
        id: 'test:conserve-wear',
        priority: 74,
        before: x => x.card.id === 'perm_kill',
        after: x => x.card.id === 'wear_kill',
        requireAffordBoth: false,
        overrideKillAll: true,
      }]
    );
    check(rOverride.winner.card.id === 'perm_kill', 'overrideKillAll rule lets permanent lethal beat wear lethal');
  }

  // 4. inheritScore transitive propagation vs pure deferral
  {
    const a = mkCand('step1', 1, 50, { cost: 0 });
    const b = mkCand('step2', 2, 60, { cost: 0 });
    const c = mkCand('bomb', 3, 500, { cost: 1 });
    const mid = mkCand('unrelated', 4, 250, { cost: 1 });

    const chainInherit = [
      { id: 'r1', before: x => x.card.id === 'step1', after: x => x.card.id === 'step2', inheritScore: true },
      { id: 'r2', before: x => x.card.id === 'step2', after: x => x.card.id === 'bomb', inheritScore: true },
    ];
    const resInherit = selectBestCandidate({ energy: 2 }, {}, [a, b, c, mid], chainInherit);
    check(resInherit.winner.card.id === 'step1', 'inheritScore propagates urgency transitively across A -> B -> C to beat unrelated mid card');

    const chainNoInherit = [
      { id: 'r1', before: x => x.card.id === 'step1', after: x => x.card.id === 'step2', inheritScore: false },
      { id: 'r2', before: x => x.card.id === 'step2', after: x => x.card.id === 'bomb', inheritScore: false },
    ];
    const resNoInherit = selectBestCandidate({ energy: 2 }, {}, [a, b, c, mid], chainNoInherit);
    check(resNoInherit.winner.card.id === 'unrelated', 'without inheritScore, unrelated higher-score card still beats low-score unblocked step1');
  }

  // 5. Exact cycle breaking: full cycle, partial cycle with low-score outsider, and cycle with downstream low-priority edge
  {
    const a = mkCand('A', 1, 500, { cost: 0 });
    const b = mkCand('B', 2, 400, { cost: 0 });
    const outsider = mkCand('C', 3, 10, { cost: 0 });
    const downstream = mkCand('D', 4, 600, { cost: 0 });

    const rules = [
      { id: 'strong:A>B', priority: 85, before: x => x.card.id === 'A', after: x => x.card.id === 'B', requireAffordBoth: false },
      { id: 'weak:B>A', priority: 45, before: x => x.card.id === 'B', after: x => x.card.id === 'A', requireAffordBoth: false },
      { id: 'tail:B>D', priority: 10, before: x => x.card.id === 'B', after: x => x.card.id === 'D', requireAffordBoth: false },
    ];
    const res = selectBestCandidate({ energy: 1 }, {}, [a, b, outsider, downstream], rules, { debug: true });
    check(res.winner.card.id === 'A', 'partial cycle A<->B breaks weak cyclic edge instead of starving A/B behind low-score outsider C');
    check(res.trace.droppedCycles.length === 1 && res.trace.droppedCycles[0].rule === 'weak:B>A', 'droppedCycles reports exact lowest-priority cyclic edge');
    check(res.trace.orderEdges.some(e => e.rule === 'tail:B>D'), 'non-cyclic downstream edge tail:B>D (priority 10) is preserved untouched');
    check(res.trace.orderEdges.some(e => e.rule === 'strong:A>B'), 'higher-priority edge strong:A>B survives cycle resolution');
  }

  // 6. End-to-end getBattleHint({ debug: true }) trace & lazy mode activation
  {
    const { ab, autoApi, autoCards } = createAutoBattleHarness();
    autoCards.fc_archive = { id: 'fc_archive', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'check', kw: [], n: { v: 4 } };

    // 6a. Pure Ch1 battle: default hint omits `trace`, debug hint activates ONLY `ch1Hard`
    ab.ch2 = false;
    ab.ch3 = false;
    ab.energy = 2;
    ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
    ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', move: { dmg: 10, times: 1 }, def: {} }];
    ab.hand = [
      { uid: 1, id: 'println' },
      { uid: 2, id: 'node_modules' },
    ];
    const hDefault = autoApi.getBattleHint();
    check(hDefault && hDefault.cardId === 'println', 'default hint picks println');
    check(hDefault.trace === undefined, 'default getBattleHint() has zero trace property');

    const hDebugCh1 = autoApi.getBattleHint({ debug: true });
    check(Array.isArray(hDebugCh1.trace?.activeModes), 'debug hint includes trace.activeModes');
    check(
      hDebugCh1.trace.activeModes.length === 1 && hDebugCh1.trace.activeModes[0] === 'ch1Hard',
      `pure Ch1 battle lazily activates only ch1Hard (got ${hDebugCh1.trace.activeModes.join(',')})`
    );
    check(
      hDebugCh1.trace.gated.some(g => g.id === 'node_modules' && g.reason === 'ch1:junk-node-modules'),
      'debug trace records gated junk card with exact rule ID'
    );
    check(hDebugCh1.trace.winner?.cardId === 'println', 'debug trace records winning action');

    // 6b. Cross-mode Ch3 debunk ordering trace (without setting `ab.ch3 = true`, lazy activation detects Ch3 cards!)
    ab.energy = 2;
    ab.hand = [
      { uid: 10, id: 'fc_chain' },
      { uid: 11, id: 'fc_archive' },
      { uid: 12, id: 'fn_pnp' },
    ];
    const hCh3 = autoApi.getBattleHint({ debug: true });
    check(hCh3.trace.activeModes.includes('ch3'), 'Ch3 cards in hand lazily activate ch3 plugin even when b.ch3 is false');
    check(hCh3.cardId === 'fc_archive', 'fc_archive beats fc_chain via DAG ordering rule');
    check(
      hCh3.trace.orderEdges.some(e => e.rule === 'ch3:archive-debunk-power-before-debunk' && e.before === 'fc_archive' && e.after === 'fc_chain'),
      'debug trace captures exact ch3:archive-debunk-power-before-debunk edge'
    );

    // 6c. Ops + Realtime lazy activation & DAG trace
    autoCards.op_pain = { id: 'op_pain', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'ops', ops: true, kw: [], n: { v: 1, max: 4 } };
    autoCards.op_cut = { id: 'op_cut', type: 'attack', target: 'enemy', cost: 1, rarity: 'common', school: 'ops', ops: true, kw: [], n: { dmg: 14, hp: 3 } };
    ab.run = { ops: true };
    ab.rule = { dash: true };
    ab.energy = 2;
    ab.player = { hp: 50, maxHp: 75, block: 0, st: {} };
    ab.enemies = [{ i: 0, id: 'e0', hp: 50, maxHp: 50, block: 0, alive: true, st: {}, key: 'atk', cd: 6, move: { dmg: 10, times: 1 }, def: {} }];
    ab.hand = [
      { uid: 20, id: 'op_cut' },
      { uid: 21, id: 'op_pain' },
    ];
    const hOps = autoApi.getBattleHint({ debug: true });
    check(hOps.trace.activeModes.includes('ops') && hOps.trace.activeModes.includes('realtime'), 'ops + dash lazily activates ops and realtime plugins');
    check(hOps.cardId === 'op_pain', 'op_pain plays before self-dmg op_cut via DAG ordering');
    check(
      hOps.trace.orderEdges.some(e => e.rule === 'ops:pain-before-selfdmg' && e.before === 'op_pain' && e.after === 'op_cut'),
      'debug trace captures ops:pain-before-selfdmg edge'
    );

    // 6d. Co-op lazy activation & DAG trace (`t_zero` before `borrowck`)
    autoCards.t_zero = { id: 't_zero', type: 'power', target: 'self', cost: 1, rarity: 'rare', school: 'tank', kw: [], n: { v: 4 } };
    ab.run = {};
    ab.rule = {};
    ab.energy = 2;
    ab.hand = [
      { uid: 30, id: 'borrowck' },
      { uid: 31, id: 't_zero' },
    ];
    const hCoop = autoApi.getBattleHint({ debug: true });
    check(hCoop.trace.activeModes.includes('coop'), 't_zero in hand lazily activates coop plugin even in solo/endless');
    check(hCoop.cardId === 't_zero', 't_zero plays before borrowck via coop:zero-before-block');
    check(
      hCoop.trace.orderEdges.some(e => e.rule === 'coop:zero-before-block' && e.before === 't_zero' && e.after === 'borrowck'),
      'debug trace captures coop:zero-before-block edge'
    );
    // 6e. `canAffordBothCards` treats V14 `prod_later` as 0 immediate energy & credits `op_tempo` dynamic `flags.hits`!
    const prodLaterCand = { def: { id: 'prod_later', pic: 'later' }, normId: 'later', rawCost: 0, costNum: 0, stats: { en: 2 } };
    const heavyCand = { def: { id: 'op_heavy' }, normId: 'op_heavy', rawCost: 2, costNum: 2, stats: { dmg: 18 } };
    const opTempoCand = { def: { id: 'op_tempo' }, normId: 'op_tempo', rawCost: 0, costNum: 0, stats: { draw: 1 } };
    check(
      !canAffordBothCards({ energy: 0, flags: {} }, prodLaterCand, heavyCand),
      'canAffordBothCards treats V14 prod_later as next-turn energy (0 immediate energy this turn)'
    );
    check(
      canAffordBothCards({ energy: 0, flags: { hits: 2 } }, opTempoCand, heavyCand),
      'canAffordBothCards credits op_tempo dynamic flags.hits (+2E) at 0 current energy'
    );
  }

  console.log(`  [PASS] all ${passed} DAG ordering solver & debug trace assertions passed!`);
}
