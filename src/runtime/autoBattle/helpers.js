// Pure combat evaluation helpers for Auto Battle: card stats, enemy threats, damage, targeting, secondary picks.

import { isJunkCard } from '../hooks.js';

export function createAutoHelpers(H, S) {
  const { CARDS } = S;

  const getCardStats = (b, card, def) => {
    if (typeof b.nums === 'function') {
      try { return b.nums(card); } catch {}
    }
    const base = card.up && def.up ? { ...(def.n || {}), ...def.up } : { ...(def.n || {}) };
    return def.dyn ? { ...base, ...def.dyn(b, base) } : base;
  };

  const getEnemyThreat = (b, foe) => {
    const iv = b.intentView?.(foe);
    const hasCooler = !!b.has?.('cooler');
    const adjHit = n => (hasCooler && n > 1 ? n - 1 : n);
    if (iv && iv.dmg != null) return adjHit(iv.dmg) * (iv.times || 1);
    // See through `javascript` (`hidden: true`) & Endless `hide` rule so Auto Battle blocks accurately!
    const mv = foe?.move;
    if (mv && mv.dmg != null) {
      const rawDmg = typeof mv.dmg === 'function' ? mv.dmg(b, foe) : mv.dmg;
      const rawTimes = typeof mv.times === 'function' ? mv.times(b, foe) : (mv.times || 1);
      const perHit = typeof b.incoming === 'function' ? b.incoming(foe, rawDmg) : rawDmg;
      return adjHit(Math.max(0, perHit)) * Math.max(1, rawTimes);
    }
    return 0;
  };

  const willEnemyRevive = e => !!(e?.def?.revive && !e.revived && !e.again);

  const countAllJunk = b => {
    let total = 0;
    for (const pile of ['hand', 'draw_', 'discard']) {
      const arr = b[pile];
      if (!arr) continue;
      for (const c of arr) {
        if (CARDS?.[c.id]?.type === 'junk') total++;
      }
    }
    return total;
  };

  const countHandShipJunk = b =>
    (b.hand || []).filter(c => CARDS?.[c.id]?.type === 'junk' && c.id !== 'nullptr').length;

  const hasDeckCard = (b, pred) => {
    for (const pile of ['hand', 'draw_', 'discard']) {
      const arr = b[pile];
      if (!arr) continue;
      for (const c of arr) {
        const d = CARDS?.[c.id];
        if (d && pred(c, d)) return true;
      }
    }
    return false;
  };

  const hasAnyRiirSource = b =>
    (b.player?.st?.consensus || 0) > 0 ||
    hasDeckCard(b, (_c, d) => d.n?.riir != null || d.id === 'consensus');

  const hasAnySelfDmgSource = b =>
    (b.player?.st?.nightly || 0) > 0 ||
    hasDeckCard(
      b,
      (c, d) =>
        d.kw?.includes('unsafe') ||
        d.id === 'unwrap' ||
        d.id === 'nightly' ||
        c.bugs?.includes('blood') ||
        c.bugs?.includes('token')
    );

  const isSureOrAoe = def =>
    !!(
      def.kw?.includes('sure') ||
      def.target === 'all' ||
      def.id === 'bench' ||
      def.id === 'ub' ||
      def.id === 'turbofish' ||
      def.id === 'd_important' ||
      def.id === 'd_todo'
    );

  const canMissTarget = (def, target) => !!(target?.st?.dodge && !isSureOrAoe(def));

  const estimateCardDamage = (b, card, def, stats, target, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (card?.bugs?.includes('json')) return 0; // Delayed to next turn; deals 0 damage right now
    const k8sHalf =
      target?.id === 'kubernetes' && b.alive().some(e => e.id === 'pod') ? 0.5 : 1;
    const dodgeFactor = canMissTarget(def, target) ? 0.5 : 1;
    const applyTargetMods = (perHit, totalHits) => {
      if (totalHits <= 0 || perHit <= 0) return 0;
      let hit = k8sHalf < 1 ? Math.ceil(perHit * k8sHalf) : perHit;
      let sum = target?.slim ? 1 + hit * (totalHits - 1) : hit * totalHits;
      if (dodgeFactor < 1) sum = Math.floor(sum * dodgeFactor);
      return sum;
    };

    if (def.id === 'gc') {
      if (junkCount <= 0) return 0;
      let perHit = b.outgoing(stats.dmg || 6);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = junkCount * (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits);
    }
    if (def.id === 'x_ship') {
      if (handJunk <= 0) return 0;
      let perHit = b.outgoing(stats.dmg || 8);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = handJunk * (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits);
    }
    if (def.id === 'bench') {
      let r = target?.st?.riir || 0;
      if (r <= 0) return 0;
      const mul = stats.mul || 2;
      const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      let sum = 0;
      let slimLeft = !!target?.slim;
      for (let i = 0; i < triggers && r > 0; i++) {
        let hit = r * mul;
        if (target?.st?.vuln) hit = Math.floor(hit * 1.5);
        if (k8sHalf < 1) hit = Math.ceil(hit * k8sHalf);
        if (slimLeft) { hit = Math.min(hit, 1); slimLeft = false; }
        sum += hit;
        r = Math.floor(r / 2);
      }
      return sum;
    }
    if (def.id === 'ub') {
      const avg = ((stats.lo || 1) + (stats.hi || 34)) / 2;
      return applyTargetMods(b.outgoing(avg), 1);
    }
    if (stats.dmg == null) return 0;
    const baseDmg = def.id === 'x_idle' && target?.move?.dmg == null ? stats.dmg * 3 : stats.dmg;
    let perHit = b.outgoing(baseDmg);
    if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
    const times = def.cost === 'X' ? (rawCost === 'X' ? Math.max(0, b.energy) : 0) : (stats.times || 1);
    if (times <= 0) return 0;
    const totalHits = times * (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
    return applyTargetMods(perHit, totalHits);
  };

  const pickBestTarget = (b, card, def, stats, alive, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (!alive.length) return -1;
    if (def.target !== 'enemy') return -1;

    if (def.id === 'd_quit') {
      return alive.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), alive[0]).i;
    }
    if (def.id === 'd_reboot') {
      return alive.reduce((best, e) => ((e.st?.pride || 0) > (best.st?.pride || 0) ? e : best), alive[0]).i;
    }
    if (def.id === 'bench') {
      return alive.reduce((best, e) => ((e.st?.riir || 0) > (best.st?.riir || 0) ? e : best), alive[0]).i;
    }
    if (def.id === 'x_same') {
      return alive.reduce((best, e) => ((e.block || 0) > (best.block || 0) ? e : best), alive[0]).i;
    }
    if (def.id === 'rfc') {
      // Lowering enemy pride saves `down * times` damage — prefer multi-hit attackers!
      const rfcVal = e => {
        const th = getEnemyThreat(b, e);
        const mv = e.move;
        const hits = mv?.dmg != null ? (typeof mv.times === 'function' ? mv.times(b, e) : (mv.times || 1)) : 0;
        return hits * 100 + th;
      };
      return alive.reduce((best, e) => (rfcVal(e) > rfcVal(best) ? e : best), alive[0]).i;
    }
    if (def.id === 'clippy') {
      return alive.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), alive[0]).i;
    }

    // For attacks: prefer guaranteed killable target with highest threat, avoid wasting missable hits on `e404` dodge
    if (def.type === 'attack' || stats.dmg != null) {
      let bestKill = null;
      let bestKillThreat = -1;
      for (const e of alive) {
        if (canMissTarget(def, e)) continue; // 50% miss is NOT a guaranteed kill
        if (willEnemyRevive(e)) continue; // Unrevived `php` / `old` affix resurrects instead of dying
        const effHp = def.id === 'd_important' ? e.hp : (e.hp + (e.block || 0));
        const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
        if (dmg >= effHp) {
          const th = getEnemyThreat(b, e) + (e.id === 'bash' ? 25 : 0);
          if (!bestKill || th > bestKillThreat || (th === bestKillThreat && e.hp > bestKill.hp)) {
            bestKill = e;
            bestKillThreat = th;
          }
        }
      }
      if (bestKill) return bestKill.i;

      // Focus Pods first so Kubernetes loses its 50% damage reduction
      const pod = alive.find(e => e.id === 'pod');
      if (pod && alive.some(e => e.id === 'kubernetes')) return pod.i;

      // Against mixed groups with `e404` (dodge): send `sure` cards onto `e404`, send normal attacks onto non-dodge foes!
      const sureHit = isSureOrAoe(def);
      const dodgeFoe = alive.find(e => e.st?.dodge);
      const solidFoes = alive.filter(e => !e.st?.dodge);
      if (sureHit && dodgeFoe) return dodgeFoe.i;
      const pool = !sureHit && solidFoes.length ? solidFoes : alive;

      if (def.id === 'x_idle') {
        const idleFoe = pool.find(e => e.move?.dmg == null);
        if (idleFoe) return idleFoe.i;
      }
      return pool.reduce((best, e) => (e.hp < best.hp ? e : best), pool[0]).i;
    }

    // RIIR bypasses `e404` dodge 100% -> prioritize applying RIIR onto `e404` first!
    if (stats.riir) {
      const dodgeFoe = alive.find(e => e.st?.dodge);
      if (dodgeFoe) return dodgeFoe.i;
    }

    // Debuffs: target highest HP alive foe
    return alive.reduce((best, e) => (e.hp > best.hp ? e : best), alive[0]).i;
  };

  const getTransmuteTargetRank = (b, c) => {
    if (!c || c.id === 'transmute') return Infinity;
    const d = CARDS?.[c.id];
    if (!d) return Infinity;
    // Never overwrite `nullptr` during C++ Cheater boss (needed for instant BSOD!)
    if (c.id === 'nullptr' && b.inspector) return Infinity;
    // Tier 0: C++ negated cards (even epic/legendary!), junk cards, or 0-cost bricked X-cost cards
    if (c.neg) return 0;
    if (isJunkCard(CARDS, c.id)) return 0;
    if (d.cost === 'X' && b.cost(c) !== 'X') return 0;
    // Protect epic, legendary, dirty, final, and normal rare engine cards (`bench`, `gc`, `clone`, etc.)
    const r = d.rarity;
    if (r === 'legendary' || r === 'epic' || r === 'dirty' || r === 'final') return Infinity;
    // Tier 1: `halt`-bugged cards or basic starter cards
    if (c.bugs?.includes('halt')) return 1;
    if (r === 'rare') return Infinity;
    if (c.id === 'println' || c.id === 'borrowck' || c.id === 'x_hit' || c.id === 'x_def') return 1;
    // Tier 2: other common/uncommon cards only when unplayable this turn (e.g. out of energy)
    if (!b.canPlay(c)) return 2;
    return Infinity;
  };

  const pickSecondaryCard = (b, card, def) => {
    const others = b.hand.filter(c => c.uid !== card.uid && (!def.pickOf || def.pickOf(c)));
    if (!others.length) return null;
    if (def.id === 'x_paste') {
      // Echo replays the picked attack `cost` times for free — pick the highest-impact non-neg, non-X-cost attack!
      const candidates = others.filter(c => !c.neg && CARDS?.[c.id]?.cost !== 'X' && c.id !== 'gc' && c.id !== 'x_ship');
      if (!candidates.length) return null;
      const alive = b.alive();
      const refFoe = alive[0];
      candidates.sort((a, c) => {
        const da = CARDS[a.id], dc = CARDS[c.id];
        const ea = estimateCardDamage(b, a, da, getCardStats(b, a, da), refFoe) * Math.max(1, Number(b.cost(a)) || 1);
        const ec = estimateCardDamage(b, c, dc, getCardStats(b, c, dc), refFoe) * Math.max(1, Number(b.cost(c)) || 1);
        return ec - ea;
      });
      return candidates[0].uid;
    }
    if (def.id === 'clone') {
      // Never clone clone/transmute, junk, X-cost (`fearless` -> 0 dmg), or self-bleed buffs (`leak`/`nightly`) when !godMode
      const candidates = others.filter(
        c =>
          c.id !== 'clone' &&
          c.id !== 'transmute' &&
          !isJunkCard(CARDS, c.id) &&
          CARDS?.[c.id]?.cost !== 'X' &&
          (H.cfg.godMode || (c.id !== 'leak' && c.id !== 'nightly' && !c.bugs?.includes('halt')))
      );
      if (!candidates.length) return null;
      candidates.sort((a, c) => {
        const da = CARDS?.[a.id], dc = CARDS?.[c.id];
        const ra = da?.rarity === 'legendary' ? 4 : da?.rarity === 'epic' ? 3 : da?.rarity === 'rare' ? 2 : 1;
        const rc = dc?.rarity === 'legendary' ? 4 : dc?.rarity === 'epic' ? 3 : dc?.rarity === 'rare' ? 2 : 1;
        return rc - ra || (Number(c.up) - Number(a.up));
      });
      return candidates[0].uid;
    }
    if (def.id === 'transmute') {
      const candidates = others.filter(c => getTransmuteTargetRank(b, c) < Infinity);
      if (!candidates.length) return null;
      candidates.sort(
        (a, c) =>
          getTransmuteTargetRank(b, a) - getTransmuteTargetRank(b, c) ||
          (Number(!!a.up) - Number(!!c.up))
      );
      return candidates[0].uid;
    }
    return others[0].uid;
  };

  return {
    getCardStats,
    getEnemyThreat,
    willEnemyRevive,
    countAllJunk,
    countHandShipJunk,
    hasDeckCard,
    hasAnyRiirSource,
    hasAnySelfDmgSource,
    isSureOrAoe,
    canMissTarget,
    estimateCardDamage,
    pickBestTarget,
    getTransmuteTargetRank,
    pickSecondaryCard,
  };
}
