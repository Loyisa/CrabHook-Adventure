// Pure combat stats, threat calculation, damage estimation, and single-card offense/lethal simulation.

import {
  isJunkCard,
  enemyKind,
  normCardId,
  stripsBlock,
  cracksShellInstant,
  isSureOrAoe,
  isDeckSelfDmgCard,
} from '../../cards/meta.js';
import { isCheatEnabled } from '../../online.js';

export function createDamageHelpers(H, S) {
  const { CARDS } = S;

  const isCardLocked = (b, c) =>
    Boolean(c && (c.lock === true || (typeof c.lock === 'number' && b.enemies?.[c.lock]?.alive)));

  // Live runtime capability probes so `clone` infinite-loop support auto-disables cleanly if the game ever patches `pickOf` or adds `exhaust`!
  const canCloneSelfLoop = () => {
    const cd = CARDS?.clone;
    if (!cd || !cd.pick || cd.kw?.includes('exhaust') || cd.kw?.includes('move')) return false;
    if (typeof cd.pickOf === 'function') {
      try { if (!cd.pickOf({ id: 'clone', up: true, temp: false })) return false; } catch { return false; }
    }
    return true;
  };
  const canForkClone = () => {
    const fd = CARDS?.fork_fork;
    if (!fd || !fd.pick || fd.kw?.includes('exhaust') || fd.kw?.includes('move') || !canCloneSelfLoop()) return false;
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
    const withDynTimes = out =>
      def.id === 'nt_term' ? { ...out, times: 1 + (b.playedThisTurn || 0) } : out;
    if (typeof b.nums === 'function') {
      try { return withDynTimes(b.nums(card)); } catch {}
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
    return withDynTimes(out);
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
    if (e.id === 'preload') return !e.back;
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
    hasDeckCard(b, (c, d) => isDeckSelfDmgCard(c, d));

  const getCardTotalHits = (b, card, def, stats, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (!def) return 1;
    const id = def.pic || def.id;
    const trig = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
    if (id === 'gc') return Math.max(0, junkCount) * trig;
    if (id === 'x_ship') return Math.max(0, handJunk) * trig;
    if (id === 'bench' || id === 'ub' || def.id === 'op_both' || normCardId(def.id) === 'ad_flash' || def.id === 'st_halving') {
      return trig;
    }
    if (def.cost === 'X') return rawCost === 'X' ? Math.max(0, b.energy) * trig : 0;
    const baseTimes = def.id === 'nt_term' ? 1 + (b.playedThisTurn || 0) : (stats?.times || 1);
    return Math.max(1, baseTimes) * trig;
  };

  // Authentic `bargain.hold` simulation: per-hit check of `cut <= 1 || overkill >= 12`; otherwise holds at 1 HP and decrements `cut`.
  const simBargainKill = (foe, totalDmg, preBlk, preShell, totalHits = 1) => {
    if (!foe) return false;
    const effHp = (foe.hp || 0) + (preBlk || 0) + (preShell || 0);
    if (foe.id !== 'bargain') return totalDmg >= effHp;
    if (totalDmg < effHp) return false;
    const hits = Math.max(1, Math.round(totalHits || 1));
    if (hits === 1) return foe.st?.cut === 1 || totalDmg - effHp >= 12;
    const perHit = Math.floor(totalDmg / hits);
    let remHp = foe.hp || 0;
    let remBlk = preBlk || 0;
    let remShell = preShell || 0;
    let cut = foe.st?.cut ?? 1;
    for (let i = 0; i < hits; i++) {
      let d = i === hits - 1 ? totalDmg - perHit * (hits - 1) : perHit;
      if (d <= 0) continue;
      if (remBlk > 0) {
        const blkAbs = Math.min(remBlk, d);
        remBlk -= blkAbs;
        d -= blkAbs;
      }
      if (d > 0 && remShell > 0) {
        const shAbs = Math.min(remShell, d);
        remShell -= shAbs;
        d -= shAbs;
      }
      if (d <= 0) continue;
      if (d >= remHp) {
        if (cut <= 1 || d - remHp >= 12) return true;
        remHp = 1;
        cut--;
      } else {
        remHp -= d;
      }
    }
    return false;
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
    const normDefId = normCardId(def.id);
    if (def.id === 'ad_uninstall' && target?.def?.minion) {
      // Raw instant kill of any minion (`damage(target, target.hp, { raw: true })`) — bypasses block, shell, dodge, and modify!
      return target.hp || 0;
    }
    if (
      def.id === 'rv_key' &&
      target &&
      !target.def?.boss &&
      target.hp <= (target.maxHp || target.hp) * 0.3 &&
      !(target.st?.shell > 0)
    ) {
      // Raw execute on non-boss `<= 30% HP` without shell (`damage(n, n.hp + 99, { raw: true })`)
      return (target.hp || 0) + 99;
    }
    if (normDefId === 'ad_flash') {
      // `ad_flash` calls `damage(target, outgoing(dmg), { raw: true })` directly — bypasses vuln, dodge, modify (`ceo`/`robotcs`), block, & shell!
      const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return b.outgoing(stats.dmg || 18) * triggers;
    }
    if (target?.id === 'uturn' && (target.st?.flip || 0) > 0) return 0; // Flipped `uturn` heals on hit instead of taking damage!
    if (normDefId === 'dk_highbeam' && !target?.st?.vuln) return 0; // `dk_highbeam`/`dk0_highbeam` hit ONLY vulnerable enemies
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
    const queue4Stacks = target?.id === 'robotcs' ? (target.st?.queue4 || 0) : 0;
    const ceoOaActive = Boolean(target?.id === 'ceo' && (target.st?.oa || 0) > 0);
    const applyTargetMods = (perHit, totalHits, hitCalls = 1) => {
      if (totalHits <= 0 || perHit <= 0) return 0;
      let hit = perHit;
      if (nakedMul !== 1) hit = Math.floor(hit * nakedMul);
      if (painterFanRed > 0) hit = Math.max(0, hit - painterFanRed);
      if (k8sHalf < 1) hit = Math.ceil(hit * k8sHalf);
      if (agentHalf < 1) hit = Math.ceil(hit * agentHalf);
      if (ch3Half < 1) hit = Math.ceil(hit * ch3Half);
      if (hit <= 0) return 0;
      // CEO OA: any single hit `>= 14` via `hit()` is intercepted into `slip` (0 immediate HP dmg!)
      if (ceoOaActive && hit >= 14) return 0;
      let sum = 0;
      if (target?.slim) {
        sum = 1 + hit * (totalHits - 1);
      } else if (pegStacks > 0) {
        const cappedHits = Math.min(pegStacks, totalHits);
        const freeHits = totalHits - cappedHits;
        sum = cappedHits * Math.min(hit, 8) + freeHits * hit;
      } else if (queue4Stacks > 0) {
        // `robotcs.modify` halves EVERY hit inside a single `hit()` call; `attacked` decrements `queue4` ONCE after the whole `hit()`!
        const calls = Math.max(1, hitCalls);
        const halvedCalls = Math.min(queue4Stacks, calls);
        const halvedHits = Math.min(totalHits, Math.round((totalHits * halvedCalls) / calls));
        const fullHits = totalHits - halvedHits;
        sum = halvedHits * Math.ceil(hit / 2) + fullHits * hit;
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
      return applyTargetMods(perHit, totalHits, totalHits);
    }
    if (id === 'x_ship') {
      if (handJunk <= 0) return 0;
      let perHit = b.outgoing(stats.dmg || 8);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = handJunk * (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits, totalHits);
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
      let perHit = b.outgoing(avg);
      if (target?.st?.vuln) perHit = Math.floor(perHit * 1.5);
      const totalHits = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      return applyTargetMods(perHit, totalHits);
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
        : def.id === 'rv_key' && target && target.hp <= (target.maxHp || target.hp) * 0.3 && !(target.st?.shell > 0)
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
      if (id !== 'lv_force' || !target) return false;
      const maxHp = target.maxHp || target.hp || 1;
      if (target.hp * 2 <= maxHp) return true;
      const hit1 = applyTargetMods(perHit, 1);
      const hpAfter1 = target.hp - Math.max(0, hit1 - (target.block || 0));
      return hpAfter1 > 0 && hpAfter1 * 2 <= maxHp;
    })();
    const baseTimes =
      def.id === 'nt_term'
        ? 1 + (b.playedThisTurn || 0)
        : id === 'inj_jail' && target?.st?.confuse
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
    const playTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
    const totalHits = times * playTriggers;
    const hitCalls =
      def.id === 'fork_army' || def.id === 'ds_moe' || def.cost === 'X'
        ? totalHits
        : playTriggers;
    return applyTargetMods(perHit, totalHits, hitCalls);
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
    getCardStats,
    getCardTotalHits,
    simBargainKill,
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
  };
}
