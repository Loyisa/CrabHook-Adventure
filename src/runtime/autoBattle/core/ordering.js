// Candidate-level explicit DAG ordering constraint solver for Auto Battle.
// Replaces scattered `delayScore(magic)` heuristics with declarative `A before B` rules,
// automatic `KILL ALL` exemption, exact cyclic-edge breaking, and optional debug tracing.

import { normCardId } from '../../cards/meta.js';

const CONDITIONAL_ENERGY_CARDS = new Set(['later', 'dk_shutdown', 'dk_nap', 'ds_upper', 'op_last', 'nt_offline']);

export function canAffordBothCards(b, first, second) {
  if (!first || !second || first === second) return false;
  if (first.rawCost === 'X') return false;
  const firstCost = Number(first.costNum) || 0;
  const secondCost = second.rawCost === 'X' ? 1 : (Number(second.costNum) || 0);
  const firstNid = first.normId || normCardId(first.def?.id);
  const firstEn = CONDITIONAL_ENERGY_CARDS.has(firstNid)
    ? 0
    : firstNid === 'op_tempo'
      ? (b.flags?.hits || 0)
      : (first.stats.en || first.stats.e || 0);
  return b.energy - firstCost + firstEn >= secondCost;
}

// Returns true iff `target` is reachable from `start` along `edges` (used to identify edges strictly on a directed cycle).
function isReachable(edges, start, target) {
  const visited = new Set([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head];
    for (const e of edges) {
      if (e.from !== u) continue;
      if (e.to === target) return true;
      if (!visited.has(e.to)) {
        visited.add(e.to);
        queue.push(e.to);
      }
    }
  }
  return false;
}

/**
 * Resolve the winning candidate among all evaluated playable cards using declarative DAG rules.
 *
 * Each rule has:
 *   - id: string (for debug trace)
 *   - priority?: number (higher = stronger when breaking cycles; default 50)
 *   - before(a, ctx): boolean
 *   - after(b, ctx): boolean
 *   - when?(ctx, a, b): boolean
 *   - requireAffordBoth?: boolean (default true)
 *   - overrideKillAll?: boolean (default false)
 *   - inheritScore?: boolean (default false; when true, enabler A inherits at least B's score)
 */
export function selectBestCandidate(b, ctx, candidates, orderRules, { debug = false } = {}) {
  if (!candidates || !candidates.length) {
    return { winner: null, trace: debug ? { orderEdges: [], droppedCycles: [] } : null };
  }
  if (candidates.length === 1) {
    return { winner: candidates[0], trace: debug ? { orderEdges: [], droppedCycles: [] } : null };
  }

  const n = candidates.length;
  // Build directed constraint edges (fromIdx -> toIdx meaning `candidates[fromIdx]` MUST play before `candidates[toIdx]`)
  const edges = [];
  const seenPair = new Set();

  for (const rule of orderRules) {
    if (!rule) continue;
    const reqAfford = rule.requireAffordBoth !== false;
    const priority = rule.priority ?? 50;
    for (let i = 0; i < n; i++) {
      const a = candidates[i];
      if (!rule.before(a, ctx)) continue;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const c = candidates[j];
        if (c.off?.killsAll && !rule.overrideKillAll) continue;
        if (!rule.after(c, ctx)) continue;
        if (reqAfford && !canAffordBothCards(b, a, c)) continue;
        if (rule.when && !rule.when(ctx, a, c)) continue;
        const pairKey = `${i}>${j}`;
        if (seenPair.has(pairKey)) continue;
        seenPair.add(pairKey);
        edges.push({
          from: i,
          to: j,
          priority,
          inheritScore: Boolean(rule.inheritScore),
          rule: rule.id,
        });
      }
    }
  }

  // Eliminate EVERY directed cycle deterministically by dropping the lowest-priority cyclic edge first
  // (never drops non-cyclic edges, and guarantees high-value cyclic pairs are never starved by an unrelated low-score node!)
  const activeEdges = edges.slice();
  const droppedCycles = [];
  while (activeEdges.length > 0) {
    let dropIdx = -1;
    for (let k = 0; k < activeEdges.length; k++) {
      const e = activeEdges[k];
      if (!isReachable(activeEdges, e.to, e.from)) continue;
      if (dropIdx < 0 || e.priority < activeEdges[dropIdx].priority) {
        dropIdx = k;
      }
    }
    if (dropIdx < 0) break; // Valid DAG — zero cycles remain!
    const [dropped] = activeEdges.splice(dropIdx, 1);
    if (debug) {
      droppedCycles.push({
        rule: dropped.rule,
        before: candidates[dropped.from].card.id,
        after: candidates[dropped.to].card.id,
      });
    }
  }

  const inDeg = new Int32Array(n);
  for (const e of activeEdges) inDeg[e.to]++;

  // Propagate effective urgency across `inheritScore: true` enabler edges (bounded relaxation across DAG chains)
  const effScore = candidates.map(c => c.score);
  for (let pass = 0; pass < n; pass++) {
    let changed = false;
    for (const e of activeEdges) {
      if (e.inheritScore && effScore[e.to] > effScore[e.from]) {
        effScore[e.from] = effScore[e.to];
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Pick highest effective-score unblocked candidate (break ties by raw score, then hand order)
  let bestIdx = -1;
  for (let i = 0; i < n; i++) {
    if (inDeg[i] !== 0) continue;
    if (
      bestIdx < 0 ||
      effScore[i] > effScore[bestIdx] ||
      (effScore[i] === effScore[bestIdx] && candidates[i].score > candidates[bestIdx].score)
    ) {
      bestIdx = i;
    }
  }
  const winner = bestIdx >= 0 ? candidates[bestIdx] : candidates[0];

  const trace = debug
    ? {
        orderEdges: activeEdges.map(e => ({
          rule: e.rule,
          before: candidates[e.from].card.id,
          beforeUid: candidates[e.from].card.uid,
          after: candidates[e.to].card.id,
          afterUid: candidates[e.to].card.uid,
        })),
        droppedCycles,
      }
    : null;

  return { winner, trace };
}
