// Pure combat evaluation helpers for Auto Battle: card stats, enemy threats, damage, targeting, secondary picks.

import { isJunkCard } from '../hooks.js';
import { isCheatEnabled } from '../online.js';

export function createAutoHelpers(H, S) {
  const { CARDS } = S;

  const ZOMBIE_BASE = {
    zb_wrapper: 'wrapper',
    zb_gradient: 'gradient',
    zb_clone: 'clonecrab',
    zb_deadlock: 'deadlock',
    zb_cite: 'cite',
    zb_loop: 'loopagent',
  };
  const enemyKind = e => ZOMBIE_BASE[e?.id] || e?.id;
  // Normalize Chapter 2 Dark Mode original-version (`dark0`) card IDs (`dk0_*` -> `dk_*`) for rule matching.
  const normCardId = id => (typeof id === 'string' && id.startsWith('dk0_') ? 'dk_' + id.slice(4) : id);
  // `strip(e)` removes ONLY `e.block`; ONLY `fork_alt` also calls `crackShell(e)` to remove `e.st.shell`!
  const stripsBlock = id => id === 'fork_alt' || id === 'dk_crowbar' || id === 'ds_charge' || id === 'd_important' || id === 'fc_audit' || id === 'op_heavy';
  const cracksShellInstant = id => id === 'fork_alt';

  const isCardLocked = (b, c) =>
    Boolean(c && (c.lock === true || (typeof c.lock === 'number' && b.enemies?.[c.lock]?.alive)));

  // Live runtime capability probes so `clone` infinite-loop support auto-disables cleanly if the game ever patches `pickOf`!
  const canCloneSelfLoop = () => {
    const cd = CARDS?.clone;
    if (!cd || !cd.pick) return false;
    if (typeof cd.pickOf === 'function') {
      try { if (!cd.pickOf({ id: 'clone', up: true, temp: false })) return false; } catch { return false; }
    }
    return true;
  };
  const canForkClone = () => {
    const fd = CARDS?.fork_fork;
    if (!fd || !fd.pick || !canCloneSelfLoop()) return false;
    if (typeof fd.pickOf === 'function') {
      try { if (!fd.pickOf({ id: 'clone', up: false, temp: false })) return false; } catch { return false; }
    }
    return true;
  };
  const canCloneFork = () => {
    const cd = CARDS?.clone;
    if (!cd || !cd.pick || !canForkClone()) return false;
    if (typeof cd.pickOf === 'function') {
      try { if (!cd.pickOf({ id: 'fork_fork', up: true, temp: false })) return false; } catch { return false; }
    }
    return true;
  };

  const getCardStats = (b, card, def) => {
    if (typeof b.nums === 'function') {
      try { return b.nums(card); } catch {}
    }
    const base = card.up && def.up ? { ...(def.n || {}), ...def.up } : { ...(def.n || {}) };
    const out = def.dyn ? { ...base, ...def.dyn(b, base, card) } : base;
    if (b.ch3 && (def.type === 'attack' || def.type === 'skill')) {
      if (b.lever > 0) {
        if (out.dmg != null) out.dmg *= 1 + b.lever;
        if (out.block != null) out.block *= 1 + b.lever;
      }
      if (out.block && b.player?.st?.liq) {
        out.block = Math.max(0, out.block + b.player.st.liq);
      }
      if (b.flags?.front === 'shield' && out.block) out.block = Math.ceil(out.block / 2);
      if (b.flags?.front === 'claw' && out.dmg && def.type === 'attack') out.dmg = Math.ceil(out.dmg / 2);
    }
    return out;
  };

  const getEnemyThreat = (b, foe) => {
    if (!foe?.alive) return 0;
    // Injected enemies (`agent` under `inj_system`) misfire ALL attacks onto themselves -> 0 damage to player!
    if (foe.st?.inject) return 0;
    const iv = b.intentView?.(foe);
    const hasCooler = !!b.has?.('cooler');
    const adjHit = n => (hasCooler && n > 1 ? n - 1 : n);
    const confuse = foe.st?.confuse || 0;
    if (iv && iv.dmg != null) {
      const effTimes = Math.max(0, (iv.times || 1) - confuse);
      return adjHit(iv.dmg) * effTimes;
    }
    // See through `javascript` (`hidden: true`) & Endless `hide` rule so Auto Battle blocks accurately!
    const mv = foe?.move;
    if (mv && mv.dmg != null) {
      const rawDmg = typeof mv.dmg === 'function' ? mv.dmg(b, foe) : mv.dmg;
      const rawTimes = typeof mv.times === 'function' ? mv.times(b, foe) : (mv.times || 1);
      const effTimes = Math.max(0, Math.max(1, rawTimes) - confuse);
      const perHit = (typeof b.incoming === 'function' ? b.incoming(foe, rawDmg) : rawDmg) * (foe.def?.hype || 1);
      return adjHit(Math.max(0, perHit)) * effTimes;
    }
    // Co-op server-authoritative hidden intents (`nolog` Endless rule, `javascript`, or Dark Mode `light <= 0`):
    // server deletes `intent.dmg`, so estimate conservative incoming damage to keep defensive blocking alive!
    const darkUnseen = Boolean(b.run?.dark && !b.run.dark.slay && (b.run.dark.light ?? 100) <= 0);
    if (
      b.far &&
      iv?.kind === 'unknown' &&
      !foe.def?.ultra &&
      (b.rule?.hide || foe.def?.hidden || darkUnseen)
    ) {
      if (confuse >= 1) return 0;
      const depth = Number(b.run?.loop?.depth || 1);
      const depthMul = depth > 1 ? 1 + Math.min(8, depth - 1) * 0.12 : 1;
      let est = (foe.def?.boss ? 18 : foe.def?.elite ? 14 : foe.def?.minion ? 6 : 10) * depthMul;
      est += foe.st?.pride || 0;
      if (b.rule?.dmg) est *= b.rule.dmg;
      if (foe.st?.weak) est *= 0.75;
      if (b.player?.st?.vuln) est *= 1.5;
      if (b.player?.st?.margin) est *= 2;
      let hit = Math.max(0, Math.floor(est));
      if (b.player?.st?.half) hit = Math.ceil(hit / 2);
      return adjHit(hit);
    }
    return 0;
  };

  const getSeatIncomingDmg = (b, seat, aliveList = null, baseIncoming = null) => {
    const alive = aliveList || b.alive?.() || [];
    const meVuln = Boolean(b.player?.st?.vuln);
    const meMargin = Boolean(b.player?.st?.margin);
    const meHalf = Boolean(b.player?.st?.half);
    const meCatcher = b.player?.st?.catcher || 0;
    const seatVuln = Boolean(seat?.st?.vuln);
    const seatMargin = Boolean(seat?.st?.margin);
    const seatHalf = Boolean(seat?.st?.half);
    let catcherLeft = seat?.st?.catcher || 0;
    if (seatVuln === meVuln && seatMargin === meMargin && seatHalf === meHalf && catcherLeft === meCatcher) {
      if (baseIncoming != null) return baseIncoming;
      let sum = 0;
      for (const e of alive) {
        const th = getEnemyThreat(b, e);
        if (th > 0 && catcherLeft > 0) {
          catcherLeft--;
          continue;
        }
        sum += th;
      }
      return sum;
    }
    const darkUnseen = Boolean(b.run?.dark && !b.run.dark.slay && (b.run.dark.light ?? 100) <= 0);
    let total = 0;
    for (const foe of alive) {
      if (!foe?.alive || foe.st?.inject) continue;
      const confuse = foe.st?.confuse || 0;
      const iv = b.intentView?.(foe);
      let perHit = null;
      let effTimes = 0;
      if (iv && iv.dmg != null) {
        effTimes = Math.max(0, (iv.times || 1) - confuse);
        let base = iv.dmg;
        if (meHalf) base *= 2;
        if (meMargin) base = Math.round(base / 2);
        if (meVuln) base = Math.round(base / 1.5);
        perHit = base;
      } else {
        const mv = foe?.move;
        if (mv && mv.dmg != null) {
          const rawDmg = typeof mv.dmg === 'function' ? mv.dmg(b, foe) : mv.dmg;
          const rawTimes = typeof mv.times === 'function' ? mv.times(b, foe) : (mv.times || 1);
          effTimes = Math.max(0, Math.max(1, rawTimes) - confuse);
          let base = typeof b.incoming === 'function' ? b.incoming(foe, rawDmg) : rawDmg;
          if (meHalf) base *= 2;
          if (meMargin) base = Math.round(base / 2);
          if (meVuln) base = Math.round(base / 1.5);
          perHit = base;
        } else if (
          b.far &&
          iv?.kind === 'unknown' &&
          !foe.def?.ultra &&
          (b.rule?.hide || foe.def?.hidden || darkUnseen)
        ) {
          if (confuse >= 1) continue;
          const depth = Number(b.run?.loop?.depth || 1);
          const depthMul = depth > 1 ? 1 + Math.min(8, depth - 1) * 0.12 : 1;
          let est = (foe.def?.boss ? 18 : foe.def?.elite ? 14 : foe.def?.minion ? 6 : 10) * depthMul;
          est += foe.st?.pride || 0;
          if (b.rule?.dmg) est *= b.rule.dmg;
          if (foe.st?.weak) est *= 0.75;
          perHit = Math.max(0, Math.floor(est));
          effTimes = 1;
        }
      }
      if (perHit == null || effTimes <= 0) continue;
      let h = perHit;
      if (seatVuln) h *= 1.5;
      if (seatMargin) h *= 2;
      h = Math.max(0, Math.floor(h));
      if (seatHalf) h = Math.ceil(h / 2);
      const dmg = h * effTimes;
      if (dmg > 0 && catcherLeft > 0) {
        catcherLeft--;
        continue;
      }
      total += dmg;
    }
    return total;
  };

  const willEnemyRevive = (b, e) => {
    if (!e) return false;
    if (e.def?.zombie) {
      return !!(b?.run?.dark && !b.run.dark.slay && !e.rose && !e.st?.vuln);
    }
    if (e.id === 'spcx') return !e.landed;
    if (e.id === 'stale') return !e.revived;
    return !!(e.def?.revive && !e.revived && !e.again);
  };

  const countAllJunk = b => {
    let total = 0;
    for (const pile of ['hand', 'draw_', 'discard']) {
      const arr = b[pile];
      if (!arr) continue;
      for (const c of arr) {
        if (CARDS?.[c.id]?.type === 'junk') total++;
      }
    }
    if (b.far && (b.drawCount || 0) + (b.discardCount || 0) > 0) {
      const deckJunks = Array.isArray(b.runDeck) ? b.runDeck.filter(c => CARDS?.[c.id]?.type === 'junk').length : 0;
      const est = Math.max(deckJunks, b.trackedJunkCount || 0);
      if (est > total) total = est;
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
    if (b.far && Array.isArray(b.runDeck)) {
      for (const c of b.runDeck) {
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
        (d.pic || d.id) === 'unwrap' ||
        d.id === 'nightly' ||
        d.id === 'lv_margin' ||
        (d.ops && ((d.n?.hp || 0) > 0 || d.id === 'op_both')) ||
        c.bugs?.includes('blood') ||
        c.bugs?.includes('token')
    );

  const isSureOrAoe = def => {
    const id = def.pic || def.id;
    return !!(
      def.kw?.includes('sure') ||
      def.target === 'all' ||
      id === 'bench' ||
      id === 'ub' ||
      id === 'turbofish' ||
      id === 'd_important' ||
      id === 'd_todo'
    );
  };

  const canMissTarget = (def, target) => !!(target?.st?.dodge && !isSureOrAoe(def));

  const estimateCardDamage = (b, card, def, stats, target, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (card?.bugs?.includes('json')) return 0; // Delayed to next turn; deals 0 damage right now
    if (target?.def?.ultra) return 0; // Sam Altman (`ultraman`) is immune to normal HP attacks
    if (target?.id === 'deepfake_x') return 0; // Fake Deepfake twin takes 0 real boss HP dmg and spawns `fn_face` on death!
    if (def.id === 'st_halving') {
      // Raw HP halving (`min(max, floor(hp / 2))`) bypasses block & damage modifiers (works through `pages`/`anon`/`peg`/`flip`!)
      return target ? Math.min(stats.max || 50, Math.floor((target.hp || 0) / 2)) : 0;
    }
    if (target?.id === 'uturn' && (target.st?.flip || 0) > 0) return 0; // Flipped `uturn` heals on hit instead of taking damage!
    if (normCardId(def.id) === 'dk_highbeam' && !target?.st?.vuln) return 0; // `dk_highbeam`/`dk0_highbeam` hit ONLY vulnerable enemies
    const id = def.pic || def.id;
    const k8sHalf =
      target?.id === 'kubernetes' && b.alive().some(e => e.id === 'pod') ? 0.5 : 1;
    const agentHalf = target?.id === 'agent' && !target?.st?.inject ? 0.5 : 1;
    const ch3Half = (target?.id === 'clawd' && (target.st?.pages || 0) > 0) || (target?.id === 'expert' && (target.st?.anon || 0) > 0) ? 0.5 : 1;
    // Original Dark Mode (`run.dark.raw`) Painter (`sE.painter`) reduces incoming hit damage by `2 * fans` instead of `1 * fans`!
    const painterFanRed =
      target?.id === 'painter' ? b.alive().filter(e => e.def?.fan).length * (b.run?.dark?.raw ? 2 : 1) : 0;
    const nakedMul = target?.naked ? 1.5 : 1;
    const dodgeFactor = canMissTarget(def, target) ? 0.5 : 1;
    const pegStacks = target?.id === 'stable' ? (target.st?.peg || 0) : 0;
    const applyTargetMods = (perHit, totalHits) => {
      if (totalHits <= 0 || perHit <= 0) return 0;
      let hit = perHit;
      if (nakedMul !== 1) hit = Math.floor(hit * nakedMul);
      if (painterFanRed > 0) hit = Math.max(0, hit - painterFanRed);
      if (k8sHalf < 1) hit = Math.ceil(hit * k8sHalf);
      if (agentHalf < 1) hit = Math.ceil(hit * agentHalf);
      if (ch3Half < 1) hit = Math.ceil(hit * ch3Half);
      if (hit <= 0) return 0;
      let sum = 0;
      if (target?.slim) {
        sum = 1 + hit * (totalHits - 1);
      } else if (pegStacks > 0) {
        const cappedHits = Math.min(pegStacks, totalHits);
        const freeHits = totalHits - cappedHits;
        sum = cappedHits * Math.min(hit, 8) + freeHits * hit;
      } else {
        sum = hit * totalHits;
      }
      if (dodgeFactor < 1) sum = Math.floor(sum * dodgeFactor);
      return sum;
    };

    if (id === 'gc') {
      if (junkCount <= 0) return 0;
      let perHit = b.outgoing(stats.dmg || 6);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = junkCount * (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits);
    }
    if (id === 'x_ship') {
      if (handJunk <= 0) return 0;
      let perHit = b.outgoing(stats.dmg || 8);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = handJunk * (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits);
    }
    if (id === 'bench') {
      let r = target?.st?.riir || 0;
      if (r <= 0) return 0;
      const mul = stats.mul || 2;
      const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      let sum = 0;
      let slimLeft = !!target?.slim;
      for (let i = 0; i < triggers && r > 0; i++) {
        let hit = r * mul;
        if (target?.st?.vuln) hit = Math.floor(hit * 1.5);
        if (nakedMul !== 1) hit = Math.floor(hit * nakedMul);
        if (painterFanRed > 0) hit = Math.max(0, hit - painterFanRed);
        if (k8sHalf < 1) hit = Math.ceil(hit * k8sHalf);
        if (agentHalf < 1) hit = Math.ceil(hit * agentHalf);
        if (ch3Half < 1) hit = Math.ceil(hit * ch3Half);
        if (slimLeft) { hit = Math.min(hit, 1); slimLeft = false; }
        sum += hit;
        r = Math.floor(r / 2);
      }
      return sum;
    }
    if (id === 'ub') {
      const avg = ((stats.lo || 1) + (stats.hi || 34)) / 2;
      return applyTargetMods(b.outgoing(avg), 1);
    }
    if (def.id === 'op_both') {
      const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      let hpSim = b.player?.hp || 0;
      let sum = 0;
      let slimLeft = !!target?.slim;
      for (let k = 0; k < triggers && hpSim >= 2; k++) {
        const halfHp = Math.floor(hpSim / 2);
        hpSim -= halfHp;
        let perHit = b.outgoing(halfHp * (stats.mul || 2));
        if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
        const evalFoe = slimLeft ? target : (target?.slim ? { ...target, slim: false } : target);
        const hitDmg = applyTargetMods(perHit, 1);
        sum += slimLeft && evalFoe?.slim ? Math.min(hitDmg, 1) : hitDmg;
        slimLeft = false;
      }
      return sum;
    }
    if (stats.dmg == null) return 0;
    const baseDmg =
      id === 'x_idle' && target?.move?.dmg == null
        ? stats.dmg * 3
        : def.id === 'op_exec' && target && target.hp <= (target.maxHp || target.hp) / 2
          ? stats.dmg * 2
          : def.id === 'op_back' && target && target.move?.dmg == null
            ? stats.dmg * 2
            : def.id === 'op_pop'
              ? stats.dmg + (target?.st?.vuln || 0) * (stats.per || 6)
              : stats.dmg;
    let perHit = b.outgoing(baseDmg);
    if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
    const hasFakeInHand = (b.hand || []).some(h => CARDS?.[h.id]?.fake);
    const lvForceTriggersSecond = (() => {
      if (def.id !== 'lv_force' || !target) return false;
      const maxHp = target.maxHp || target.hp || 1;
      if (target.hp * 2 <= maxHp) return true;
      const hit1 = applyTargetMods(perHit, 1);
      const hpAfter1 = target.hp - Math.max(0, hit1 - (target.block || 0));
      return hpAfter1 > 0 && hpAfter1 * 2 <= maxHp;
    })();
    const baseTimes =
      id === 'inj_jail' && target?.st?.confuse
        ? 2
        : def.id === 'p_suite' && (target?.st?.weak || target?.st?.vuln)
          ? 2
          : (def.id === 'fc_source' || def.id === 'fc_image') && hasFakeInHand
            ? 2
            : lvForceTriggersSecond
              ? 2
              : (stats.times || 1);
    const times = def.cost === 'X' ? (rawCost === 'X' ? Math.max(0, b.energy) : 0) : baseTimes;
    if (times <= 0) return 0;
    const totalHits = times * (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
    return applyTargetMods(perHit, totalHits);
  };

  const pickBestTarget = (b, card, def, stats, alive, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (!alive.length) return -1;
    if (def.target !== 'enemy') return -1;
    const id = def.pic || def.id;

    if (id === 'd_quit' || id === 'inj_roleplay' || id === 'clippy' || id === 't_breaker' || id === 'fc_unplug') {
      const pool = alive.filter(e => e.id !== 'deepfake_x');
      const list = pool.length ? pool : alive;
      const cancelScore = e => {
        const th = getEnemyThreat(b, e);
        const rugBonus = e.id === 'shitcoin' && e.key === 'rug' ? 40 : 0;
        const boomBonus = e.id === 'hotlist' && e.key === 'boom' ? 35 : 0;
        const launchBonus = e.id === 'spcx' && e.key === 'launch' ? 30 : 0;
        return th + rugBonus + boomBonus + launchBonus;
      };
      return list.reduce((best, e) => (cancelScore(e) > cancelScore(best) ? e : best), list[0]).i;
    }
    if (id === 'st_halving') {
      const pool = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
      const list = pool.length ? pool : alive;
      return list.reduce((best, e) => (e.hp > best.hp ? e : best), list[0]).i;
    }
    if (id === 'inj_system') {
      const ag = alive.find(e => e.id === 'agent' && !e.st?.inject);
      if (ag) return ag.i;
      const nonInj = alive.filter(e => !e.st?.inject);
      const pool = nonInj.length ? nonInj : alive;
      return pool.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), pool[0]).i;
    }
    if (id === 'inj_ignore' || id === 'inj_err') {
      const pool = alive.filter(e => !e.def?.ultra);
      const list = pool.length ? pool : alive;
      return list.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), list[0]).i;
    }
    if (id === 'd_reboot') {
      return alive.reduce((best, e) => ((e.st?.pride || 0) > (best.st?.pride || 0) ? e : best), alive[0]).i;
    }
    if (id === 'bench') {
      return alive.reduce((best, e) => ((e.st?.riir || 0) > (best.st?.riir || 0) ? e : best), alive[0]).i;
    }
    if (id === 'x_same') {
      return alive.reduce((best, e) => ((e.block || 0) > (best.block || 0) ? e : best), alive[0]).i;
    }
    if (normCardId(def.id) === 'dk_torch') {
      // Prioritize applying `vuln` onto un-risen non-vuln zombies (prevents 50% revive!), else highest-threat non-vuln foe
      const zombies = alive.filter(e => e.def?.zombie && willEnemyRevive(b, e));
      if (zombies.length) {
        return zombies.reduce(
          (best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) || (getEnemyThreat(b, e) === getEnemyThreat(b, best) && e.hp < best.hp) ? e : best),
          zombies[0]
        ).i;
      }
      const nonVuln = alive.filter(e => !(e.st?.vuln >= 2));
      const pool = nonVuln.length ? nonVuln : alive;
      return pool.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), pool[0]).i;
    }
    if (def.id === 'op_mark') {
      const nonVuln = alive.filter(e => !(e.st?.vuln >= 2) && !e.def?.ultra);
      const pool = nonVuln.length ? nonVuln : alive;
      const isLiveMark = Boolean(b.live || b.rule?.live || b.rule?.dash);
      const markScore = e =>
        e.hp +
        getEnemyThreat(b, e) * 2 +
        (isLiveMark && Number.isFinite(e.cd) && getEnemyThreat(b, e) > 0 && e.cd <= 3.5 ? 25 - e.cd * 4 : 0);
      return pool.reduce((best, e) => (markScore(e) > markScore(best) ? e : best), pool[0]).i;
    }
    if (id === 'rfc' || id === 'p_degrade') {
      // Lowering enemy pride saves `down * times` damage — prefer multi-hit attackers!
      const rfcVal = e => {
        const th = getEnemyThreat(b, e);
        const mv = e.move;
        const hits = mv?.dmg != null ? (typeof mv.times === 'function' ? mv.times(b, e) : (mv.times || 1)) : 0;
        return hits * 100 + th;
      };
      return alive.reduce((best, e) => (rfcVal(e) > rfcVal(best) ? e : best), alive[0]).i;
    }

    const isLiveTarget = Boolean(b.live || b.rule?.live || b.rule?.dash);
    // For attacks: single-target attacks are forcibly redirected to `taunt` enemies (`trial`, `starlink`) by BattleEngine!
    if (def.type === 'attack' || stats.dmg != null) {
      const taunters = def.type === 'attack' ? alive.filter(e => e.def?.taunt) : [];
      const validFoes = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x' && !(e.id === 'uturn' && (e.st?.flip || 0) > 0));
      const nonFake = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
      const nonUltra = validFoes.length ? validFoes : nonFake;
      const basePool = taunters.length ? taunters : (nonUltra.length ? nonUltra : alive);

      const hasNonMinionBoss = basePool.some(e => !e.def?.minion && !e.def?.ultra);
      let bestKill = null;
      let bestKillThreat = -1;
      for (const e of basePool) {
        if (canMissTarget(def, e)) continue; // 50% miss is NOT a guaranteed kill
        if (willEnemyRevive(b, e)) continue; // Unrevived `php` / `old` affix / non-vuln zombie resurrects instead of dying
        if (e.def?.ultra) continue;
        const effHp =
          cracksShellInstant(def.id)
            ? e.hp
            : stripsBlock(def.id)
              ? e.hp + (e.st?.shell || 0)
              : e.hp + (e.block || 0) + (e.st?.shell || 0);
        const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
        if (dmg >= effHp) {
          const rawTh = getEnemyThreat(b, e);
          // Avoid wasting a massive boss nuke (e.g. 70-dmg `ds_charge`, 30-dmg `dk_kr` wear:2, 45-dmg `ds_throw`)
          // overkilling a tiny low-threat minion (`fan_torch`/`fan_sign`) while a boss is alive!
          if (
            e.def?.minion &&
            !e.def?.taunt &&
            e.id !== 'zhufan' &&
            hasNonMinionBoss &&
            rawTh <= 6 &&
            effHp <= 14 &&
            dmg >= Math.max(20, effHp * 2.5)
          ) {
            continue;
          }
          const lockedCard = (b.hand || []).find(c => c.lock === e.i);
          const lockUnlockVal = lockedCard
            ? 35 + (Number(b.cost?.(lockedCard)) || 1) * 20
            : (e.st?.holding ? 30 : 0);
          const citeBonus =
            enemyKind(e) === 'cite' &&
            (b.player?.st?.rule_atk || b.player?.st?.rule_skill || b.player?.st?.rule_many || b.player?.st?.rule_save)
              ? 60
              : 0;
          const fanCoverBonus = e.id === 'fan_sign' && e.key === 'cover' ? 6 : 0;
          const opsKillBonus =
            (e.def?.hang ? (e.id === 'gun_purge' ? 75 : 32) : 0) +
            (e.st?.siren === 1 ? 35 : (e.st?.siren === 2 ? 12 : 0)) +
            (e.id === 'k9' && e.key === 'bark' ? 28 : 0) +
            (e.id === 'sniper' && e.key === 'shot' ? 32 : 0) +
            (e.def?.urge ? 25 : 0);
          const cdKillBonus =
            isLiveTarget && Number.isFinite(e.cd) && rawTh > 0
              ? (e.cd <= 2 ? 45 : e.cd <= 3.5 ? 25 : Math.max(0, Math.round(12 - e.cd)))
              : 0;
          const th =
            rawTh +
            (e.id === 'bash' ? 25 : 0) +
            (e.id === 'zhufan' ? 35 : 0) +
            lockUnlockVal +
            citeBonus +
            fanCoverBonus +
            opsKillBonus +
            cdKillBonus;
          if (!bestKill || th > bestKillThreat || (th === bestKillThreat && e.hp > bestKill.hp)) {
            bestKill = e;
            bestKillThreat = th;
          }
        }
      }
      if (bestKill) return bestKill.i;

      // Interrupt a zombie charging 26-dmg `maul` (`e.st.lunge`) -> flinches attack AND applies `vuln 1`!
      // Check both immediate single-card break AND focusing the lunger for a multi-card interrupt!
      if (!taunters.length) {
        const lunger = basePool.find(e => {
          if (!(e.st?.lunge > 0) || canMissTarget(def, e)) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          return dmg >= e.st.lunge;
        });
        if (lunger) return lunger.i;
      }

      // Single-target vuln attacks (`dk_smack`, `ds_kick`, `deprecated`, `p_light`): apply `vuln` onto a lunging zombie or un-risen zombie!
      if (stats.vuln > 0 && !taunters.length) {
        const lungingNonVuln = basePool.find(e => (e.st?.lunge || 0) > 0 && !(e.st?.vuln > 0));
        if (lungingNonVuln) return lungingNonVuln.i;
        const nonVulnZombies = basePool.filter(e => e.def?.zombie && willEnemyRevive(b, e));
        if (nonVulnZombies.length) {
          // Prefer one that survives this hit so `status('vuln')` sticks BEFORE lethal!
          const surviving = nonVulnZombies.filter(e => {
            const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
            return dmg < e.hp + (e.block || 0) + (e.st?.shell || 0);
          });
          const zPool = surviving.length ? surviving : nonVulnZombies;
          return zPool.reduce((best, e) => (e.hp < best.hp ? e : best), zPool[0]).i;
        }
      }

      // `fork_alt` strips BOTH shell & block; `dk_crowbar` / `ds_charge` strip `block` only!
      if (cracksShellInstant(def.id) && !taunters.length) {
        const shelled = basePool.filter(e => (e.st?.shell || 0) > 0 || (e.block || 0) > 0);
        if (shelled.length) {
          return shelled.reduce(
            (best, e) => ((e.st?.shell || 0) * 2 + (e.block || 0) > (best.st?.shell || 0) * 2 + (best.block || 0) ? e : best),
            shelled[0]
          ).i;
        }
      } else if (stripsBlock(def.id) && !taunters.length) {
        const blocked = basePool.filter(e => (e.block || 0) >= 8);
        if (blocked.length) {
          return blocked.reduce((best, e) => ((e.block || 0) > (best.block || 0) ? e : best), blocked[0]).i;
        }
      }

      // Next: prefer cracking `indie` (stuns & cancels attack!), `spcx` (aborts launch + vuln 2!), or `wrapper`/`zb_wrapper` shell right now!
      if (!taunters.length && !canMissTarget(def, basePool[0])) {
        const crackable = basePool.find(e => {
          const kind = enemyKind(e);
          if (!(e.st?.shell > 0) || (kind !== 'indie' && kind !== 'wrapper' && kind !== 'spcx' && kind !== 'riot')) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const preShellBlock = stripsBlock(def.id) ? 0 : (e.block || 0);
          return dmg >= preShellBlock + e.st.shell;
        });
        if (crackable) return crackable.i;
      }

      // Chapter 3 Hard Mode (`ops`) & `mysql` high-priority interrupts BEFORE conditional dmg targeters:
      // 1) In `purge` realtime escape battle, dropped Alameda turrets (`gun_purge` 42 HP / 24 dmg, `gun_beam`, `gun_volt`, `gun_pulse`)
      //    must be focus-fired immediately to cancel their shot and collect +6 HP mend!
      // 2) `sniper` charging `shot` (24 dmg): flinch it by reaching `heads(12, 0.5)` HP dmg this turn!
      // 3) `mysql` charging 30-dmg `out` (`scan >= 0`): cut its query at 26 cumulative HP dmg!
      // 4) `op_quiet`: silence lowest active `siren` (preferring repeating `captain` on ties)!
      // 5) `op_pop` / `op_exec` / `op_back` conditional dmg multipliers; `faith` urge sobering; `k9` `bark` alarm accelerator!
      if (!taunters.length) {
        const turrets = basePool.filter(e => e.def?.hang);
        if (turrets.length) {
          const turretPrio = e =>
            (e.id === 'gun_purge' ? 1000 : getEnemyThreat(b, e) * 20) - (Number.isFinite(e.cd) ? e.cd * 10 : 0) - e.hp;
          return turrets.reduce((best, e) => (turretPrio(e) > turretPrio(best) ? e : best), turrets[0]).i;
        }
        const shootingSniper = basePool.find(e => e.id === 'sniper' && (e.key === 'shot' || (getEnemyThreat(b, e) >= 18 && !e.st?.inject)) && !canMissTarget(def, e));
        if (shootingSniper) return shootingSniper.i;
        const cuttableMysql = basePool.find(e => {
          if (e.id !== 'mysql' || (e.scan ?? 0) < 0 || canMissTarget(def, e)) return false;
          if (e.key !== 'out' && getEnemyThreat(b, e) < 20) return false;
          const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
          return (e.scan || 0) + hpDmg >= 26;
        });
        if (cuttableMysql) return cuttableMysql.i;
      }
      if (def.id === 'op_quiet' && !taunters.length) {
        const sirens = basePool.filter(e => (e.st?.siren || 0) > 0);
        if (sirens.length) {
          return sirens.reduce((best, e) => {
            if (e.st.siren !== best.st.siren) return e.st.siren < best.st.siren ? e : best;
            const eCap = e.def?.again ? 1 : 0;
            const bCap = best.def?.again ? 1 : 0;
            if (eCap !== bCap) return eCap > bCap ? e : best;
            return getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best;
          }, sirens[0]).i;
        }
      }
      if (def.id === 'op_pop' && !taunters.length) {
        const vulns = basePool.filter(e => (e.st?.vuln || 0) > 0);
        if (vulns.length) {
          return vulns.reduce((best, e) => (e.st.vuln > best.st.vuln ? e : best), vulns[0]).i;
        }
      }
      if (def.id === 'op_exec' && !taunters.length) {
        const halfHp = basePool.filter(e => e.hp <= (e.maxHp || e.hp) / 2);
        if (halfHp.length) {
          return halfHp.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), halfHp[0]).i;
        }
      }
      if (def.id === 'op_back' && !taunters.length) {
        const nonAtk = basePool.filter(e => e.move?.dmg == null);
        if (nonAtk.length) {
          return nonAtk.reduce((best, e) => (e.hp > best.hp ? e : best), nonAtk[0]).i;
        }
      }
      if (!taunters.length) {
        if ((b.hand || []).some(c => c.urge != null)) {
          const faithFoe = basePool.find(e => e.def?.urge || e.id === 'faith');
          if (faithFoe) return faithFoe.i;
        }
        const urgentSiren = basePool.find(e => e.st?.siren === 1);
        if (urgentSiren) return urgentSiren.i;
        // `k9` casting `bark` reduces EVERY enemy's siren by 1 -> eliminate before it triggers `siren === 2` alarms!
        if (alive.some(e => e.st?.siren === 2)) {
          const barkingK9 = basePool.find(e => e.id === 'k9' && e.key === 'bark');
          if (barkingK9) return barkingK9.i;
        }
      }

      // Chapter 3 priority targets: `fc_audit` (strip block + pride), `lq_drain` (steal pride), `lv_force` (2x on <=50% HP),
      // `lv_short` (weak on attacking foe), `paperhand` (about to flee with stolen gold!), `tsla` (`brakes` stun!), `auntie` (team heal/buff)!
      if (def.id === 'fc_audit' && !taunters.length) {
        const audited = basePool.filter(e => (e.block || 0) >= 6 || (e.st?.pride || 0) >= 2);
        if (audited.length) {
          return audited.reduce((best, e) => ((e.block || 0) + (e.st?.pride || 0) * 5 > (best.block || 0) + (best.st?.pride || 0) * 5 ? e : best), audited[0]).i;
        }
      }
      if (def.id === 'lq_drain' && !taunters.length) {
        const proud = basePool.filter(e => (e.st?.pride || 0) > 0);
        if (proud.length) return proud.reduce((best, e) => ((e.st?.pride || 0) > (best.st?.pride || 0) ? e : best), proud[0]).i;
      }
      if (def.id === 'lv_force' && !taunters.length) {
        const halfHp = basePool.filter(e => {
          const maxHp = e.maxHp || e.hp || 1;
          if (e.hp * 2 <= maxHp) return true;
          let hit1 = b.outgoing(stats.dmg || 10);
          if (e.st?.vuln) hit1 = Math.floor(hit1 * 1.5);
          const hpAfter1 = e.hp - Math.max(0, hit1 - (e.block || 0));
          return hpAfter1 > 0 && hpAfter1 * 2 <= maxHp;
        });
        if (halfHp.length) return halfHp.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), halfHp[0]).i;
      }
      if (def.id === 'lv_short' && !taunters.length) {
        const attackers = basePool.filter(e => e.move?.dmg != null && !(e.st?.weak > 0));
        if (attackers.length) {
          const shortScore = e =>
            getEnemyThreat(b, e) +
            (isLiveTarget && Number.isFinite(e.cd) ? Math.max(0, 30 - e.cd * 6) : 0);
          return attackers.reduce((best, e) => (shortScore(e) > shortScore(best) ? e : best), attackers[0]).i;
        }
      }
      if (!taunters.length) {
        if (b.live) {
          // In Alameda live battle: eliminate `pinbot` (16 dmg + random price spike) > `debtbot` (steals 1E) > `copybot`!
          const pin = basePool.find(e => e.id === 'pinbot');
          if (pin) return pin.i;
          const debtb = basePool.find(e => e.id === 'debtbot');
          if (debtb) return debtb.i;
        }
        const fleeingPaper = basePool.find(e => e.id === 'paperhand' && (e.key === 'run' || (e.st?.loot || 0) > 0));
        if (fleeingPaper) return fleeingPaper.i;
        const braker = basePool.find(e => e.id === 'tsla' && (e.st?.brakes || 0) > 0 && !canMissTarget(def, e));
        if (braker) return braker.i;
        const aunt = basePool.find(e => e.id === 'auntie');
        if (aunt && basePool.length >= 2) return aunt.i;
      }

      // Next: prevent `clonecrab`/`zb_clone` split if a single hit drops it below 6 HP (`hp - dmg < 6`)!
      if (!taunters.length && alive.filter(e => enemyKind(e) === 'clonecrab').length < 3) {
        const noSplitClone = basePool.find(e => {
          if (enemyKind(e) !== 'clonecrab' || e.hp < 6) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const hpAfter = e.hp - Math.max(0, dmg - (e.block || 0));
          return hpAfter < 6;
        });
        if (noSplitClone) return noSplitClone.i;
      }

      // Focus a lunging zombie (`e.st.lunge`) ahead of ordinary non-lethal targets so multi-card combos interrupt its 26-dmg `maul`!
      const partialLunger = !taunters.length ? basePool.find(e => (e.st?.lunge || 0) > 0 && !canMissTarget(def, e)) : null;
      if (partialLunger) return partialLunger.i;

      // Focus Pods first so Kubernetes loses its 50% damage reduction
      const pod = basePool.find(e => e.id === 'pod');
      if (pod && alive.some(e => e.id === 'kubernetes')) return pod.i;

      // Against `inj_jail` (2x damage on confused target): pick a confused enemy!
      if (id === 'inj_jail') {
        const confused = basePool.find(e => e.st?.confuse);
        if (confused) return confused.i;
      }

      // Against `p_suite` (2x hits on weak or vuln target): pick a debuffed enemy!
      if (def.id === 'p_suite') {
        const debuffed = basePool.find(e => e.st?.weak || e.st?.vuln);
        if (debuffed) return debuffed.i;
      }

      // Focus `zhufan` in Ultraman fight (his death crashes valuation by 8%!)
      const zhu = basePool.find(e => e.id === 'zhufan');
      if (zhu) return zhu.i;

      // Against `deadlock`/`zb_deadlock` holding cards: focus the holder with the best locked card & lowest HP so we unlock it fastest!
      const holders = basePool.filter(e => e.st?.holding || (b.hand || []).some(c => c.lock === e.i));
      if (holders.length) {
        const holderScore = e => {
          const lc = (b.hand || []).find(c => c.lock === e.i);
          const lCost = lc ? (Number(b.cost?.(lc)) || 1) : 1;
          const lr = lc ? CARDS?.[lc.id]?.rarity : '';
          const rBonus = lr === 'legendary' ? 24 : lr === 'epic' ? 16 : lr === 'rare' ? 10 : 0;
          return lCost * 18 + rBonus - e.hp * 0.8;
        };
        return holders.reduce((best, e) => (holderScore(e) > holderScore(best) ? e : best), holders[0]).i;
      }

      // Focus `loopagent`/`zb_loop` when `loopn >= 2` and `took` is close to the 15-dmg `^C` reset threshold!
      const rampingLoop = basePool.find(e => enemyKind(e) === 'loopagent' && (e.st?.loopn || 1) >= 2);
      if (rampingLoop) return rampingLoop.i;

      // In `painter` fight: aim heavy single-target nukes (>=20 dmg) directly at `painter` rather than overkilling tiny fans
      if (hasNonMinionBoss && !taunters.length && (stats.dmg || 0) >= 20) {
        const boss = basePool.find(e => !e.def?.minion && !e.def?.ultra && !e.st?.dodge);
        if (boss) return boss.i;
      }

      // Against mixed groups with `e404` (dodge): send `sure` cards onto `e404`, send normal attacks onto non-dodge foes!
      const sureHit = isSureOrAoe(def);
      const dodgeFoe = basePool.find(e => e.st?.dodge);
      const solidFoes = basePool.filter(e => !e.st?.dodge);
      if (sureHit && dodgeFoe) return dodgeFoe.i;
      const pool = !sureHit && solidFoes.length ? solidFoes : basePool;

      if (id === 'x_idle') {
        const idleFoe = pool.find(e => e.move?.dmg == null);
        if (idleFoe) return idleFoe.i;
      }
      if (isLiveTarget) {
        const imminentAtk = pool.filter(e => Number.isFinite(e.cd) && e.cd <= 3.5 && getEnemyThreat(b, e) > 0);
        if (imminentAtk.length) {
          return imminentAtk.reduce(
            (best, e) => (e.cd < best.cd - 0.35 || (Math.abs(e.cd - best.cd) <= 0.35 && e.hp < best.hp) ? e : best),
            imminentAtk[0]
          ).i;
        }
        if (pool.some(e => Number.isFinite(e.cd))) {
          const livePrio = e => e.hp + (Number.isFinite(e.cd) ? e.cd * 2.5 : 0);
          return pool.reduce((best, e) => (livePrio(e) < livePrio(best) ? e : best), pool[0]).i;
        }
      }
      return pool.reduce((best, e) => (e.hp < best.hp ? e : best), pool[0]).i;
    }

    // RIIR bypasses `e404` dodge 100% -> prioritize applying RIIR onto `e404` first!
    if (stats.riir) {
      const dodgeFoe = alive.find(e => e.st?.dodge);
      if (dodgeFoe) return dodgeFoe.i;
    }

    // Weak skills in real-time battles: prioritize the soonest-attacking non-weak enemy!
    if (stats.weak && isLiveTarget) {
      const weakCands = alive.filter(e => getEnemyThreat(b, e) > 0 && !(e.st?.weak > 0));
      if (weakCands.length) {
        const weakScore = e =>
          getEnemyThreat(b, e) * 2 + (Number.isFinite(e.cd) ? Math.max(0, 40 - e.cd * 8) : 0);
        return weakCands.reduce((best, e) => (weakScore(e) > weakScore(best) ? e : best), weakCands[0]).i;
      }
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
    // Protect epic, legendary, dirty, final, short (`s_*`), special (`inj_system`), token (`star_tok`/`contrib`), and rare cards
    const r = d.rarity;
    if (r === 'legendary' || r === 'epic' || r === 'dirty' || r === 'final' || r === 'short' || r === 'special' || r === 'token') return Infinity;
    // Tier 1: `halt`-bugged cards or basic starter cards
    if (c.bugs?.includes('halt')) return 1;
    if (r === 'rare') return Infinity;
    if (c.id === 'println' || c.id === 'borrowck' || c.id === 'x_hit' || c.id === 'x_def') return 1;
    // Tier 2: other common/uncommon cards only when unplayable this turn (e.g. out of energy)
    if (!b.canPlay(c)) return 2;
    return Infinity;
  };

  const evalCopyTargetValue = (b, c, ctx = null) => {
    const d = CARDS?.[c?.id];
    if (!d || c.neg || isJunkCard(CARDS, c.id)) return -1;
    const alive = b.alive?.() || [];
    const ultra = b.flags?.val ? alive.find(e => e.def?.ultra) : null;
    const soloUltra = Boolean(ultra && alive.every(e => e.def?.ultra));
    const playerHp = b.player?.hp || 0;
    const playerMaxHp = b.player?.maxHp || 75;
    const curBlock = b.player?.block || 0;
    const needBlock = ctx ? ctx.needBlock : 0;
    const mateNeedsBlock = ctx ? ctx.mateNeedsBlock : false;
    const fallenMate = ctx ? ctx.fallenMate : false;
    const freeHandSlots = Math.max(0, 10 - (b.hand.length - 1));
    const junkCount = ctx ? ctx.junkCount : countAllJunk(b);
    const handJunkCount = ctx ? ctx.handJunkCount : countHandShipJunk(b);

    // Filter dead conditional / non-stackable cards already active
    if (d.cost === 'X') return -1;
    if (d.rarity === 'short' && d.id !== 's_plug' && !ultra) return -1;
    if (d.id === 's_report' && !(ultra?.st?.hype > 0)) return -1;
    if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return -1;
    if (d.id === 'gc' && junkCount <= 0) return -1;
    if (d.id === 'x_ship' && handJunkCount <= 0) return -1;
    if ((d.id === 'x_heal' || d.id === 'dk_candle') && playerHp >= playerMaxHp) return -1;
    if (normCardId(d.id) === 'dk_highbeam' && !alive.some(e => e.st?.vuln)) return -1;
    if (normCardId(d.id) === 'dk_generator' && (!b.run?.dark || b.run.dark.slay || (b.run.dark.light ?? 100) >= 85)) return -1;
    if (d.id === 'x_blame' && b.player?.st?.blame) return -1;
    if (d.id === 'x_runs' && b.player?.st?.runs) return -1;
    if (d.id === 'static_life' && b.player?.st?.static_life) return -1;
    if (d.id === 't_anchor' && b.player?.st?.coverall) return -1;
    if (d.id === 't_freeze' && (b.player?.st?.half || (needBlock === 0 && !mateNeedsBlock))) return -1;
    if (d.id === 'p_shared' && b.player?.st?.bond) return -1;
    if (d.id === 'st_diamond' && b.player?.st?.diamond) return -1;
    if (d.id === 'fc_retract' && ctx && ctx.fakeInAllPiles <= 0) return -1;
    if (d.id === 'lq_51' && ctx && ctx.totalEnemyPride <= 0) return -1;
    if (d.id === 'martyr' && !hasAnyRiirSource(b)) return -1;
    if (d.id === 'own_system' && !hasDeckCard(b, (_hc, hd) => hd.kw?.includes('move'))) return -1;
    if (d.id === 'arcmutex' && !hasDeckCard(b, (_hc, hd) => hd.kw?.includes('borrow'))) return -1;
    if (d.id === 'pain' && (isCheatEnabled(H, S, 'godMode') || !hasAnySelfDmgSource(b))) return -1;
    if (d.id === 'p_power' && ctx?.isCoopBattle && !ctx?.anyMateNotEnded) return -1;
    if (d.id === 'x_short' && (b.hand.length > 4 || b.player?.st?.focus || !ctx?.hasPlayableAttack)) return -1;
    if (d.id === 'inj_system' && !alive.some(e => !e.st?.inject && !e.def?.ultra)) return -1;
    if (d.id === 'ds_r1' && b.player?.st?.focus) return -1;
    if (d.id === 'ds_price' && !(ctx?.hasCostlyCardInHand)) return -1;
    if (d.id === 'op_ghost' && (b.player?.st?.catcher || (ctx?.incomingDmg || 0) < 8)) return -1;
    if (d.id === 'op_focus' && b.player?.st?.focus) return -1;
    if (d.id === 'op_twin' && b.player?.st?.macro) return -1;
    if (d.id === 'x_reset') return -1;
    if ((d.id === 't_slam' || d.id === 't_switch' || d.id === 't_double') && curBlock <= 0) return -1;
    if (!isCheatEnabled(H, S, 'godMode') && (c.id === 'leak' || c.id === 'lv_margin' || c.id === 'op_adren' || c.id === 'op_both' || c.id === 'nightly' || c.bugs?.includes('halt'))) return -1;
    if (!isCheatEnabled(H, S, 'godMode') && c.id === 'lq_flash' && ctx && !ctx.needsMoreEnergy) return -1;

    // `fork_upstream` (only reachable when `clone` copies it, since `fork_fork.pickOf` excludes `fork_upstream`):
    if (d.id === 'fork_upstream') {
      const elig = ctx ? ctx.discardUpstreamEligible : (b.discard || []).length;
      return elig >= 2 && freeHandSlots >= 2 ? 130 + elig * 15 : -1;
    }

    const st = getCardStats(b, c, d);
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    const costSaved = typeof baseC === 'number' ? baseC * 12 : 0;

    if (d.rarity === 'short') {
      if (d.id === 's_plug') return ultra?.key === 'raise' ? 240 : (needBlock > 0 ? 45 : 15);
      if (d.id === 's_audit') return !b.player?.st?.audit ? 260 : 40;
      if (d.id === 's_report') return 140 + (ultra?.st?.hype || 0) * 35;
      return 185 + costSaved;
    }

    let val = costSaved + (c.up ? 4 : 0);
    // Power cards (only reachable via `clone`, since `fork_fork.pickOf` excludes `power`):
    // Stackable powers (`d_effect`, `t_zero`, `p_deploy`, `p_merge`, `martyr`, `own_system`, `arcmutex`, etc.) scale enormously when cloned for 0E!
    if (d.type === 'power') {
      if (d.id === 'd_effect') val += 175;
      else if (d.id === 't_zero') val += 160;
      else if (d.id === 'p_deploy') val += 155;
      else if (d.id === 'p_merge') val += 140;
      else if (d.id === 'martyr') val += ctx?.hasPlayableRiir ? 145 : 120;
      else if (d.id === 'own_system') val += ctx?.hasPlayableMove ? 125 : 90;
      else if (d.id === 'arcmutex') val += ctx?.hasPlayableBorrow ? 125 : 90;
      else if (d.id === 'consensus') val += 115;
      else if (d.id === 'p_shared') val += ctx?.isCoopBattle ? 115 : 25;
      else if (d.id === 't_anchor') val += ctx?.isCoopBattle ? 110 : 25;
      else if (d.id === 'static_life') val += 95;
      else if (d.id === 'x_runs') val += (ctx?.playerFlawCount || 0) >= 2 ? 120 : 40;
      else if (d.id === 'x_blame') val += hasAnySelfDmgSource(b) ? 115 : 25;
      else val += 80 + Math.min(40, (st.v || 1) * 8);
    }
    if (d.id === 't_double' && curBlock >= 10) {
      const hasBlockFin = b.hand.some(h => h.id === 't_slam' || h.id === 't_switch');
      val += curBlock * 3.5 + (hasBlockFin ? 140 : 0) + (needBlock > 0 ? 60 : 0);
    }
    if (d.id === 'hand_masterpiece' && (b.player?.st?.craft || 0) >= 2) {
      // Exponential `craft *= 2` scaling on every `hand_masterpiece` play!
      val += (b.player.st.craft || 0) * 18;
    }
    if (d.id === 'p_restore' && fallenMate) val += 300;
    if ((d.id === 'p_ward' || d.id === 'p_undo') && ctx?.mateInLethalDanger) val += 220;

    // Real combat damage value (handles `d_important`, `d_select`, `ds_charge`, `x_rewrite`, `drop`, `fork_army`, `t_slam`, `t_switch`!)
    if (!soloUltra && (d.type === 'attack' || st.dmg != null || d.id === 'bench')) {
      const nonUltra = alive.filter(e => !e.def?.ultra);
      const refFoe = nonUltra[0] || alive[0];
      if (refFoe) {
        // Copying an attack produces a 2nd hit that lands AFTER `svelte`'s 1-dmg `slim` shield is peeled —
        // evaluate un-slimmed damage so cloning `drop`/`x_rewrite` vs `svelte` isn't undervalued as 1 dmg!
        const evalFoe = refFoe.slim ? { ...refFoe, slim: false } : refFoe;
        const oneDmg = estimateCardDamage(b, c, d, st, evalFoe, junkCount, baseC, handJunkCount);
        const totalDmg = d.target === 'all' ? oneDmg * Math.max(1, nonUltra.length) : oneDmg;
        val += totalDmg * 2.2;
        if (oneDmg >= refFoe.hp + (refFoe.block || 0) + (refFoe.st?.shell || 0)) val += 65;
      }
    }

    const blk =
      (st.block || 0) +
      (st.tb || 0) +
      (st.mb || 0) +
      ((d.pic || d.id) === 'matching' && b.anyAttack?.() ? (st.b2 || 0) : 0);
    if (blk > 0) {
      const urgentBlk = needBlock >= 10 || (ctx?.tankSoakNeed || 0) >= 10 || ctx?.mateInLethalDanger;
      val += blk * (urgentBlk ? 3.2 : (needBlock > 0 || (ctx?.tankSoakNeed || 0) > 0 || mateNeedsBlock ? 2.8 : 0.7));
    }
    const en = d.id === 'later' || d.id === 'dk_shutdown' || d.id === 'dk_nap' || d.id === 'ds_upper' || d.id === 'op_last' ? 0 : (st.en || st.e || st.me || 0);
    const draw = Math.min((st.draw || 0) + (st.td || 0), Math.max(1, freeHandSlots));
    val += en * 34 + draw * 26;
    if (st.craft) val += st.craft * (b.run?.dark ? 28 : 18);
    if (st.down) val += st.down * (needBlock > 0 || (ctx?.incomingDmg || 0) > 0 ? 22 : 12);
    if (st.riir) val += st.riir * (d.target === 'all' ? Math.max(1, alive.length) : (st.times || 1)) * 7;
    if (st.confuse) val += st.confuse * (needBlock > 0 || (ctx?.incomingDmg || 0) > 0 ? 45 : 18);
    if (st.vuln || d.id === 'x_mock') val += (ctx?.allEnemiesVuln ? 6 : 32);
    if (st.weak && (needBlock > 0 || mateNeedsBlock)) val += st.weak * 18;
    if ((st.heal || 0) + (st.th || 0) > 0 && playerHp < playerMaxHp) val += ((st.heal || 0) + (st.th || 0)) * 5;
    if (d.id === 'd_catch') val += !b.player?.st?.catcher && (b.enemies?.[0]?.key === 'free' || needBlock >= 8) ? 145 : 15;
    if (d.id === 'inj_system') val += alive.some(e => e.id === 'agent' && !e.st?.inject) ? 180 : 110;
    if (d.id === 'p_canary' && (!ctx?.isCoopBattle || ctx?.aliveMates?.length > 0)) val += 125;
    if (d.id === 'p_power') val += 135;
    if (d.id === 'p_pair' && freeHandSlots >= 1) val += 115;
    if (d.id === 'x_short') val += 105;
    if (d.id === 'ds_price') val += 140;
    if (d.id === 'ds_roar' && (ctx?.hasUnrisenNonVulnZombie || ctx?.hasPlayableHighbeam)) val += 45;
    if (d.id === 'ds_open') val += freeHandSlots >= 2 ? 145 : 40;
    if (d.id === 'ds_distill') val += freeHandSlots >= 2 ? 135 : 40;
    if (d.id === 'macro' && ctx?.hasPlayableAttack) val += 110;
    if (d.id === 'ds_r1' && !b.player?.st?.focus) val += 120;
    if (d.id === 'tab_accept') val += 85;
    if (d.id === 'x_paste' && b.hand.some(h => CARDS?.[h.id]?.type === 'attack' && (Number(b.cost(h)) || 0) >= 2)) val += 115;
    // Chapter 3 high-value copy targets
    if (d.id === 'st_halving') {
      const maxHpFoe = Math.max(0, ...alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x').map(e => e.hp || 0));
      val += Math.min(st.max || 50, Math.floor(maxHpFoe / 2)) * 2.4;
    }
    if (d.id === 'fc_unplug' && (ctx?.incomingDmg || 0) > 0) val += 140;
    if (d.id === 'fc_retract' && (ctx?.fakeInAllPiles || 0) > 0) val += 100 + Math.min(4, ctx.fakeInAllPiles) * 30;
    if (d.id === 'lq_add') val += (st.liq || 2) * 35;
    if (d.id === 'lq_51' && (ctx?.totalEnemyPride || 0) >= 2) val += Math.min(5, ctx.totalEnemyPride) * 35;
    if (d.id === 'st_airdrop' && freeHandSlots >= 2) val += (st.cards || 2) * 45;
    if (d.id === 'bankrupt' && playerHp < playerMaxHp * 0.7) val += (playerMaxHp - playerHp) * 4;
    if (d.id === 'st_genesis' || d.id === 'st_diamond' || d.id === 'fc_debunk' || d.id === 'fc_archive' || d.id === 'lq_farm' || d.id === 'lv_perp' || d.id === 'lv_100x') val += 55;

    const rarityTie =
      d.rarity === 'legendary' ? 12 :
      d.rarity === 'epic' ? 9 :
      d.rarity === 'dirty' ? 10 :
      d.rarity === 'rare' ? 6 : 2;
    return val + rarityTie;
  };

  const pickSecondaryCard = (b, card, def, { allowCloneLoop = false, superLoopPick = null, ctx = null } = {}) => {
    const others = b.hand.filter(c => c.uid !== card.uid && (!def.pickOf || def.pickOf(c)));
    if (!others.length) return null;
    if (def.id === 'x_paste') {
      // Echo replays the picked attack `cost` times for free (`echo = max(1, +cost)`):
      // skip 0-cost (0 extra hits, 0E saved), already-echoed attacks, and 1-cost attacks when `x_paste` costs >=1
      // unless a free extra card play still triggers `dongle` / `d_effect` / `fork_army`!
      const pasteCost = Number(b.cost(card)) || 0;
      const freePlayPaysOff = Boolean(
        b.has?.('dongle') || b.player?.st?.effect || b.hand.some(h => h.id === 'fork_army')
      );
      const minTargetCost = pasteCost >= 1 && !freePlayPaysOff ? 2 : 1;
      const candidates = others.filter(c => {
        if (c.neg || isCardLocked(b, c) || (c.echo || 1) >= 2) return false;
        const d = CARDS?.[c.id];
        if (!d || d.cost === 'X' || c.id === 'gc' || c.id === 'x_ship') return false;
        const curC = Number(b.cost(c)) || 0;
        return curC >= minTargetCost;
      });
      if (!candidates.length) return null;
      const alive = b.alive();
      const refFoe = alive[0];
      const pasteVal = c => {
        const d = CARDS[c.id];
        const curC = Number(b.cost(c)) || 0;
        const baseDmg = estimateCardDamage(b, c, d, getCardStats(b, c, d), refFoe);
        const craftBonus = d.id === 'hand_masterpiece' && (b.player?.st?.craft || 0) >= 2 && curC >= 2
          ? (b.player.st.craft || 0) * 25
          : 0;
        return baseDmg * Math.max(0, curC - 1) + curC * 10 + craftBonus;
      };
      candidates.sort((a, c) => pasteVal(c) - pasteVal(a));
      return candidates[0].uid;
    }
    if (def.id === 'clone' || def.id === 'fork_fork') {
      if (superLoopPick === 'fork_fork') {
        const forkTargets = others.filter(
          c => c.id === 'fork_fork' && c.up && !c.neg && !isCardLocked(b, c)
        );
        if (forkTargets.length) {
          forkTargets.sort((a, c) => Number(!!a.temp) - Number(!!c.temp));
          return forkTargets[0].uid;
        }
      }
      if (allowCloneLoop || superLoopPick === 'clone') {
        const cloneTargets = others.filter(c => c.id === 'clone' && !c.neg && !isCardLocked(b, c));
        if (cloneTargets.length) {
          // Prefer keeping a permanent (`!c.temp`) upgraded `clone+` as the template target!
          cloneTargets.sort((a, c) => (Number(!!a.temp) - Number(!!c.temp)) || (Number(!!c.up) - Number(!!a.up)));
          return cloneTargets[0].uid;
        }
      }
      // Value-based selection across non-loop targets (allows `clone` -> `fork_upstream`, blocks `clone`/`fork_fork`/`transmute`)
      const scored = [];
      for (const c of others) {
        if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'transmute') continue;
        if (c.id === 'fork_upstream' && def.id !== 'clone') continue;
        if (superLoopPick === 'payload' && (c.id === 'fork_upstream' || CARDS?.[c.id]?.type === 'power')) continue;
        const v = evalCopyTargetValue(b, c, ctx);
        if (v > 0) scored.push({ c, v });
      }
      if (!scored.length) return null;
      scored.sort((a, c) => c.v - a.v || (Number(!!c.c.up) - Number(!!a.c.up)));
      return scored[0].c.uid;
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
    if (def.id === 'st_cold') {
      // Cold-wallet retain with -1 cost next turn: prefer expensive bombs, unplayable cards, or growing `st_hodl`!
      const coldVal = c => {
        const d = CARDS?.[c.id];
        if (!d || d.type === 'junk' || c.neg || c.temp) return -100;
        const curC = Number(b.cost(c)) || 0;
        const unplayableBonus = !b.canPlay(c) ? 60 : 0;
        const val = Math.max(0, evalCopyTargetValue(b, c, ctx));
        return curC * 45 + unplayableBonus + val * 0.5 + (d.id === 'st_hodl' ? 40 : 0);
      };
      const sorted = others.slice().sort((a, c) => coldVal(c) - coldVal(a));
      return sorted[0].uid;
    }
    if (def.id === 'lq_swap' || def.id === 'lq_burn') {
      // Discard (`lq_swap`) or permanently exhaust (`lq_burn`) worst card in hand:
      // Fake news (`fn_pnp` first!) > junk / `ap_drop` > negated cards > full-HP `bankrupt` > weak starters!
      const dumpRank = c => {
        const d = CARDS?.[c.id];
        if (!d) return 50;
        if (c.id === 'fn_pnp') return 0; // Unplayable fake news -> top dump/burn target!
        if (d.fake) return 1;            // Avoids panic sell AND burns fake news for +1 liq + draw!
        if (c.neg) return 2;
        if (c.id === 'ap_drop') return 3;
        if (isJunkCard(CARDS, c.id)) return 4;
        if (c.id === 'bankrupt' && (b.player?.hp || 0) >= (b.player?.maxHp || 75) * 0.85) return 5;
        if (c.id === 'println' || c.id === 'borrowck' || c.id === 'x_hit' || c.id === 'x_def') return 10;
        if (d.rarity === 'common') return 20;
        if (d.rarity === 'uncommon') return 30;
        return 60 + Math.max(0, evalCopyTargetValue(b, c, ctx));
      };
      const sorted = others.slice().sort((a, c) => dumpRank(a) - dumpRank(c) || (Number(!!a.up) - Number(!!c.up)));
      // Never burn (`lq_burn`) an epic/legendary/rare core card just for +1 liq when hand has nothing disposable!
      if (def.id === 'lq_burn' && dumpRank(sorted[0]) >= 60) return null;
      return sorted[0].uid;
    }
    return others[0].uid;
  };

  return {
    enemyKind,
    normCardId,
    stripsBlock,
    cracksShellInstant,
    isCardLocked,
    canCloneSelfLoop,
    canForkClone,
    canCloneFork,
    evalCopyTargetValue,
    getCardStats,
    getEnemyThreat,
    getSeatIncomingDmg,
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
