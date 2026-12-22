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
  // `strip(e)` removes ONLY `e.block`; ONLY `fork_alt` also calls `crackShell(e)` to remove `e.st.shell`!
  const stripsBlock = id => id === 'fork_alt' || id === 'dk_crowbar' || id === 'ds_charge' || id === 'd_important';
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

  const getCardStats = (b, card, def) => {
    if (typeof b.nums === 'function') {
      try { return b.nums(card); } catch {}
    }
    const base = card.up && def.up ? { ...(def.n || {}), ...def.up } : { ...(def.n || {}) };
    return def.dyn ? { ...base, ...def.dyn(b, base) } : base;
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
      const perHit = typeof b.incoming === 'function' ? b.incoming(foe, rawDmg) : rawDmg;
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
      let hit = Math.max(0, Math.floor(est));
      if (b.player?.st?.half) hit = Math.ceil(hit / 2);
      return adjHit(hit);
    }
    return 0;
  };

  const getSeatIncomingDmg = (b, seat, aliveList = null, baseIncoming = null) => {
    const alive = aliveList || b.alive?.() || [];
    const meVuln = Boolean(b.player?.st?.vuln);
    const meHalf = Boolean(b.player?.st?.half);
    const meCatcher = b.player?.st?.catcher || 0;
    const seatVuln = Boolean(seat?.st?.vuln);
    const seatHalf = Boolean(seat?.st?.half);
    let catcherLeft = seat?.st?.catcher || 0;
    if (seatVuln === meVuln && seatHalf === meHalf && catcherLeft === meCatcher) {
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
      if (seatVuln) h = Math.floor(h * 1.5);
      h = Math.max(0, h);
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
    if (b.far && (b.drawCount || 0) + (b.discardCount || 0) > 0 && Array.isArray(b.runDeck)) {
      const deckJunks = b.runDeck.filter(c => CARDS?.[c.id]?.type === 'junk').length;
      if (deckJunks > total) total = deckJunks;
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
    if (def.id === 'dk_highbeam' && !target?.st?.vuln) return 0; // `dk_highbeam` hits ONLY vulnerable enemies
    const id = def.pic || def.id;
    const k8sHalf =
      target?.id === 'kubernetes' && b.alive().some(e => e.id === 'pod') ? 0.5 : 1;
    const agentHalf = target?.id === 'agent' && !target?.st?.inject ? 0.5 : 1;
    const painterFanRed = target?.id === 'painter' ? b.alive().filter(e => e.def?.fan).length : 0;
    const nakedMul = target?.naked ? 1.5 : 1;
    const dodgeFactor = canMissTarget(def, target) ? 0.5 : 1;
    const applyTargetMods = (perHit, totalHits) => {
      if (totalHits <= 0 || perHit <= 0) return 0;
      let hit = perHit;
      if (nakedMul !== 1) hit = Math.floor(hit * nakedMul);
      if (painterFanRed > 0) hit = Math.max(0, hit - painterFanRed);
      if (k8sHalf < 1) hit = Math.ceil(hit * k8sHalf);
      if (agentHalf < 1) hit = Math.ceil(hit * agentHalf);
      if (hit <= 0) return 0;
      let sum = target?.slim ? 1 + hit * (totalHits - 1) : hit * totalHits;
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
    if (stats.dmg == null) return 0;
    const baseDmg = id === 'x_idle' && target?.move?.dmg == null ? stats.dmg * 3 : stats.dmg;
    let perHit = b.outgoing(baseDmg);
    if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
    const baseTimes =
      id === 'inj_jail' && target?.st?.confuse
        ? 2
        : def.id === 'p_suite' && (target?.st?.weak || target?.st?.vuln)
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

    if (id === 'd_quit' || id === 'inj_roleplay' || id === 'clippy' || id === 't_breaker') {
      return alive.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), alive[0]).i;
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
    if (def.id === 'dk_torch') {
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

    // For attacks: single-target attacks are forcibly redirected to `taunt` enemies (`trial`) by BattleEngine!
    if (def.type === 'attack' || stats.dmg != null) {
      const taunters = def.type === 'attack' ? alive.filter(e => e.def?.taunt) : [];
      const nonUltra = alive.filter(e => !e.def?.ultra);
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
          const th =
            rawTh +
            (e.id === 'bash' ? 25 : 0) +
            (e.id === 'zhufan' ? 35 : 0) +
            lockUnlockVal +
            citeBonus +
            fanCoverBonus;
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

      // Next: prefer cracking `indie` (stuns & cancels attack!) or `wrapper`/`zb_wrapper` (1.5x vuln & -3 pride!) shell right now!
      if (!taunters.length && !canMissTarget(def, basePool[0])) {
        const crackable = basePool.find(e => {
          const kind = enemyKind(e);
          if (!(e.st?.shell > 0) || (kind !== 'indie' && kind !== 'wrapper')) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const preShellBlock = stripsBlock(def.id) ? 0 : (e.block || 0);
          return dmg >= preShellBlock + e.st.shell;
        });
        if (crackable) return crackable.i;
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

  const pickSecondaryCard = (b, card, def, { allowCloneLoop = false } = {}) => {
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
        return baseDmg * Math.max(0, curC - 1) + curC * 10;
      };
      candidates.sort((a, c) => pasteVal(c) - pasteVal(a));
      return candidates[0].uid;
    }
    if (def.id === 'clone' || def.id === 'fork_fork') {
      if (allowCloneLoop) {
        const cloneTargets = others.filter(c => c.id === 'clone' && !c.neg && !isCardLocked(b, c));
        if (cloneTargets.length) {
          // Prefer keeping a permanent (`!c.temp`) upgraded `clone+` as the template target!
          cloneTargets.sort((a, c) => (Number(!!a.temp) - Number(!!c.temp)) || (Number(!!c.up) - Number(!!a.up)));
          return cloneTargets[0].uid;
        }
      }
      // Never clone clone/fork_fork/fork_upstream/transmute, junk, X-cost (`fearless`/`s_prompt`), dead conditional cards, or self-bleed buffs when !godMode
      const ultra = b.flags?.val ? b.alive().find(e => e.def?.ultra) : null;
      const candidates = others.filter(c => {
        const d = CARDS?.[c.id];
        if (!d || c.neg || isJunkCard(CARDS, c.id)) return false;
        if (c.id === 'clone' || c.id === 'fork_fork' || c.id === 'fork_upstream' || c.id === 'transmute') return false;
        if (d.cost === 'X') return false;
        if (d.rarity === 'short' && d.id !== 's_plug' && !ultra) return false;
        if (d.id === 's_report' && !(ultra?.st?.hype > 0)) return false;
        if (d.id === 'bench' && !b.alive().some(e => (e.st?.riir || 0) > 0)) return false;
        if (d.id === 'gc' && countAllJunk(b) <= 0) return false;
        if (d.id === 'x_ship' && countHandShipJunk(b) <= 0) return false;
        if (d.id === 'x_heal' && (b.player?.hp || 0) >= (b.player?.maxHp || 75)) return false;
        if (d.id === 'dk_candle' && (b.player?.hp || 0) >= (b.player?.maxHp || 75)) return false;
        if (d.id === 'dk_highbeam' && !b.alive().some(e => e.st?.vuln)) return false;
        if (d.id === 'dk_generator' && (!b.run?.dark || b.run.dark.slay || (b.run.dark.light ?? 100) >= 85)) return false;
        if (!isCheatEnabled(H, S, 'godMode') && (c.id === 'leak' || c.id === 'nightly' || c.bugs?.includes('halt'))) return false;
        return true;
      });
      if (!candidates.length) return null;
      candidates.sort((a, c) => {
        const da = CARDS?.[a.id], dc = CARDS?.[c.id];
        const rank = d =>
          d?.rarity === 'short' ? 5 :
          d?.rarity === 'special' ? 5 :
          d?.rarity === 'legendary' ? 4 :
          d?.rarity === 'epic' ? 3 :
          d?.rarity === 'rare' ? 2 : 1;
        return rank(dc) - rank(da) || (Number(c.up) - Number(a.up));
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
    enemyKind,
    stripsBlock,
    cracksShellInstant,
    isCardLocked,
    canCloneSelfLoop,
    canForkClone,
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
