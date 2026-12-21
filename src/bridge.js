// Parameterized bridge attached from inside the patched game ES module scope.
// Receives dynamically extracted game symbols in `S` so Vite minifier renames never break hooks.
function attachCrabHookBridge(H, S) {
  if (!H || !S) return;

  const {
    BattleEngine,
    BattleView,
    World,
    CARDS,
    RELICS,
    RELIC_TEXT,
    CODEX_LIST,
    ACH_MAP,
    GATES,
    SPEEDS,
    STATE,
    META,
    ENGINE,
    KEY_SAVE,
    KEY_LOOP,
    KEY_HARD,
    KEY_META,
    makeCard,
    addRelic,
    addCard,
    saveMeta,
    codexCheck,
    hud,
    saveRun,
    adopt,
    title,
    openMap,
    arrive,
    audioUnlock,
    fightFoe,
    fightFinalBoss,
  } = S;

  const isJunkCard = id => {
    const def = CARDS?.[id];
    return !!(def && (def.school === 'junk' || def.rarity === 'junk' || def.type === 'junk'));
  };

  const refreshBattleUI = () => {
    if (STATE?.bv?.b) {
      try { STATE.bv.render(STATE.bv.b.snap()); } catch {}
    }
    if (STATE?.run && hud) {
      try { hud(STATE.bv?.b); } catch {}
    }
  };

  // --- Prototype Hooks (Battle Engine) ---
  if (BattleEngine?.prototype) {
    const bp = BattleEngine.prototype;

    if (bp.cost) {
      const origCost = bp.cost;
      bp.cost = function (card) {
        if (H.cfg.infEnergy) {
          const base = origCost.call(this, card);
          return base === 'X' ? 'X' : 0;
        }
        return origCost.call(this, card);
      };
    }

    if (bp.play) {
      const origPlay = bp.play;
      bp.play = function (...args) {
        if (H.cfg.infEnergy) {
          this.energy = Math.max(this.energy, this.maxEnergy || 3);
        }
        const ok = origPlay.apply(this, args);
        if (ok && H.cfg.infEnergy) {
          this.energy = Math.max(this.energy, this.maxEnergy || 3);
        }
        return ok;
      };
    }

    if (bp.outgoing) {
      const origOutgoing = bp.outgoing;
      bp.outgoing = function (dmg) {
        const base = origOutgoing.call(this, dmg);
        if (H.cfg.oneShot) return Math.max(base, 1) * 9999;
        const mul = Number(H.cfg.dmgMult) || 1;
        return mul > 1 ? Math.floor(base * mul) : base;
      };
    }

    if (bp.wound) {
      const origWound = bp.wound;
      bp.wound = function (amt, info) {
        if (H.cfg.godMode) return;
        return origWound.call(this, amt, info);
      };
    }

    if (bp.loseHp) {
      const origLoseHp = bp.loseHp;
      bp.loseHp = function (amt, why) {
        if (H.cfg.godMode) return;
        return origLoseHp.call(this, amt, why);
      };
    }

    if (bp.popups) {
      const origPopups = bp.popups;
      bp.popups = function (n) {
        if (H.cfg.noPopups) return;
        return origPopups.call(this, n);
      };
    }

    if (bp.add) {
      const origAdd = bp.add;
      bp.add = function (id, where, n) {
        if (H.cfg.noJunk && isJunkCard(id)) return;
        return origAdd.call(this, id, where, n);
      };
    }
  }

  // --- Prototype Hooks (Visual FX on 3D Engine & BattleView) ---
  if (ENGINE) {
    if (typeof ENGINE.shake === 'function') {
      const origShake = ENGINE.shake.bind(ENGINE);
      ENGINE.shake = function (v) {
        if (H.cfg.noVisualFx) return;
        return origShake(v);
      };
    }
    if (typeof ENGINE.kick === 'function') {
      const origKick = ENGINE.kick.bind(ENGINE);
      ENGINE.kick = function (x, y, r) {
        if (H.cfg.noVisualFx) return;
        return origKick(x, y, r);
      };
    }
    if (typeof ENGINE.punch === 'function') {
      const origPunch = ENGINE.punch.bind(ENGINE);
      ENGINE.punch = function (v) {
        if (H.cfg.noVisualFx) return;
        return origPunch(v);
      };
    }
  }
  if (BattleView?.prototype?.red) {
    const origRed = BattleView.prototype.red;
    BattleView.prototype.red = function (v) {
      if (H.cfg.noVisualFx) return;
      return origRed.call(this, v);
    };
  }

  // --- Prototype Hook (Overworld Freeze Foes / No Aggro) ---
  if (World?.prototype?.foesMove) {
    const origFoesMove = World.prototype.foesMove;
    World.prototype.foesMove = function (evts) {
      if (H.cfg.freezeFoes) return null;
      return origFoesMove.call(this, evts);
    };
  }

  const applySpeed = mult => {
    if (!SPEEDS) return;
    const sp = Math.max(0.5, Math.min(5, Number(mult) || 1));
    SPEEDS[0] = sp;
    SPEEDS[1] = 1.8 * sp;
  };
  applySpeed(H.cfg.speedMult);

  // --- Smart Auto Battle Engine ---
  let autoLastBattle = null;
  let autoLastTurn = -1;
  let autoPlaysThisTurn = 0;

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
          !isJunkCard(c.id) &&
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
      const candidates = others.filter(c => {
        if (c.id === 'transmute') return false;
        const r = CARDS?.[c.id]?.rarity;
        return r !== 'legendary' && r !== 'epic' && r !== 'dirty' && r !== 'final';
      });
      if (!candidates.length) return null;
      candidates.sort((a, c) => {
        const ja = isJunkCard(a.id) ? 0 : (a.id === 'println' || a.id === 'borrowck' || a.id === 'x_hit' || a.id === 'x_def') ? 1 : 2;
        const jc = isJunkCard(c.id) ? 0 : (c.id === 'println' || c.id === 'borrowck' || c.id === 'x_hit' || c.id === 'x_def') ? 1 : 2;
        return ja - jc;
      });
      return candidates[0].uid;
    }
    return others[0].uid;
  };

  const stepAutoBattle = () => {
    if (!H.cfg.autoBattle || !CARDS) return false;
    const bv = STATE?.bv;
    const b = bv?.b;
    if (!bv || !b || b.over || b.paused || bv.locked || bv.pumping || bv.drag) return false;
    if (typeof document !== 'undefined' && document.querySelector('.modal, #talk')) return false;

    if (b !== autoLastBattle || b.turn !== autoLastTurn) {
      autoLastBattle = b;
      autoLastTurn = b.turn;
      autoPlaysThisTurn = 0;
    }

    // 1. Auto-close Windows error popups before taking end-of-turn popup damage
    if (b.popupCount > 0) {
      if (typeof document !== 'undefined') {
        const pop = document.querySelector('.popup, .w10');
        const closeBtn = pop?.querySelector('button');
        if (closeBtn) {
          closeBtn.click();
          return true;
        }
        if (pop) pop.remove();
      }
      if (typeof b.closePopup === 'function') b.closePopup();
      else b.popupCount = Math.max(0, b.popupCount - 1);
      return true;
    }

    // 2. Handle C++ Cheater boss Inspector mechanic (nullptr -> instant BSOD, or 5 cards -> overflow BSOD)
    if (b.inspector && !b.inspector.locked && typeof bv.doStuff === 'function') {
      const nullInHand = b.hand.find(c => c.id === 'nullptr');
      if (nullInHand) {
        bv.doStuff(nullInHand.uid, 'null');
        return true;
      }
      const nullInTrash = b.trash?.find(c => c.id === 'nullptr');
      if (nullInTrash && typeof b.untrash === 'function') {
        b.untrash(nullInTrash.uid);
        bv.pump();
        return true;
      }
      if (b.hand.length > 0) {
        const sorted = b.hand.slice().sort((a, c) => {
          const sa = a.neg || isJunkCard(a.id) ? 0 : 1;
          const sc = c.neg || isJunkCard(c.id) ? 0 : 1;
          return sa - sc;
        });
        bv.doStuff(sorted[0].uid, 'buf');
        return true;
      }
    }

    const alive = b.alive();
    if (!alive.length) return false;

    // Hard Mode `halt` bug immediately ends remaining plays for this turn
    if (b.flags?.halt) {
      bv.end?.();
      return true;
    }

    // Anti-infinite-loop guard when Infinite Energy (0-Cost) + card draw/clone is active
    const MAX_PLAYS_PER_TURN = 25;
    if (autoPlaysThisTurn >= MAX_PLAYS_PER_TURN) {
      bv.end?.();
      return true;
    }

    // 3. Omega Phase 1 (`flags.compile`): feed any cheapest playable card until phase transition
    if (b.flags?.compile) {
      const playable = b.hand.filter(c => b.canPlay(c));
      if (playable.length) {
        playable.sort((a, c) => (Number(b.cost(a)) || 0) - (Number(b.cost(c)) || 0));
        const pick = playable[0];
        if (b.play(pick.uid, -1, null)) {
          autoPlaysThisTurn++;
          if (bv.run?.stats) bv.run.stats.cards++;
          bv.pump();
          return true;
        }
      }
      bv.end?.();
      return true;
    }

    // Compute total incoming damage, junk counts, self-damage reserve, and combo flags this turn
    let incomingDmg = 0;
    for (const e of alive) incomingDmg += getEnemyThreat(b, e);
    const playerHp = b.player?.hp || 0;
    const playerMaxHp = b.player?.maxHp || 75;
    const playerGold = STATE?.run?.gold ?? b.run?.gold ?? 0;
    const curBlock = b.player?.block || 0;
    // `firewall` relic grants 6 free block at endTurn when player has 0 block — don't waste energy blocking <= 6 dmg!
    const firewallCovers = !!(b.has?.('firewall') && curBlock === 0 && incomingDmg > 0 && incomingDmg <= 6);
    const needBlock = H.cfg.godMode || firewallCovers ? 0 : Math.max(0, incomingDmg - curBlock);
    const totalEnemyHp = alive.reduce((s, e) => s + e.hp + (e.block || 0), 0);
    const junkCount = countAllJunk(b);
    const handJunkCount = countHandShipJunk(b);
    const hasShipInHand = b.hand.some(c => c.id === 'x_ship' && b.canPlay(c));
    const conflictCount = b.hand.filter(c => c.id === 'conflict').length;
    const leakInHand = b.has?.('bucket') ? 0 : b.hand.filter(c => c.id === 'leakmem').length;
    const endTurnSelfDmg = leakInHand * 2 + (b.player?.st?.nightly ? 2 : 0);
    const hpReserve = H.cfg.godMode ? 0 : (endTurnSelfDmg + Math.min(needBlock, 12) + 4);

    // Check whether extra energy from self-damaging `leak` can actually be spent this turn
    let otherPlayableCost = 0;
    let hasOtherDraw = false;
    for (const c of b.hand) {
      const d = CARDS[c.id];
      if (!d || d.id === 'leak' || d.id === 'node_modules' || d.id === 'ai_sorry' || d.id === 'ai_api' || d.kw?.includes('unplayable') || c.neg) continue;
      const cst = b.cost(c);
      if (cst === 'X') otherPlayableCost += Math.max(2, b.energy + 2);
      else otherPlayableCost += Number(cst) || 0;
      if (d.n?.draw) hasOtherDraw = true;
    }
    const needsMoreEnergy = otherPlayableCost > b.energy || hasOtherDraw;

    const hasPlayableAttack = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
      if (d.id === 'gc' && junkCount <= 0) return false;
      if (d.id === 'x_ship' && handJunkCount <= 0) return false;
      if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return false;
      if (d.cost === 'X' && (b.cost(c) !== 'X' || b.energy <= 0)) return false;
      return true;
    });
    const hasPlayableUnsafe =
      !H.cfg.noJunk &&
      b.hand.some(c => {
        const d = CARDS[c.id];
        if (!d || !d.kw?.includes('unsafe') || d.id === 'leak' || c.neg || !b.canPlay(c)) return false;
        const st = getCardStats(b, c, d);
        return H.cfg.godMode || playerHp > (st.hp || 0) + conflictCount + hpReserve;
      });
    const hasPlayableRiir = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.n?.riir != null && !c.neg && b.canPlay(c);
    });
    const hasPlayableMove = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.kw?.includes('move') && !c.neg && b.canPlay(c);
    });
    const hasPlayableExhaust = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && (d.kw?.includes('move') || d.kw?.includes('exhaust')) && d.type !== 'junk' && !c.neg && b.canPlay(c);
    });
    const hasPlayableBorrow = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.kw?.includes('borrow') && !c.neg && b.canPlay(c);
    });
    const keyboardReady = !!(b.has?.('keyboard') && !b.flags?.keyed);
    const hasKeyboardMultiHit = keyboardReady && b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return (st.times || 1) >= 3;
    });
    const usbReady = !!(b.has?.('usb') && !b.flags?.usb);
    const hasUsb3Cost = usbReady && b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || c.neg || !b.canPlay(c)) return false;
      const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
      return typeof baseC === 'number' && baseC >= 3;
    });
    const hasPlayableBlock = needBlock > 0 && b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || c.neg || c.bugs?.includes('json') || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return (st.block || 0) > 0;
    });
    const hasNonHaltPlayable = b.hand.some(c => {
      const d = CARDS[c.id];
      return d && !c.bugs?.includes('halt') && d.type !== 'junk' && !c.neg && b.canPlay(c);
    });
    const playableNonJunkCount = b.hand.filter(c => {
      const d = CARDS[c.id];
      return d && d.type !== 'junk' && !c.neg && b.canPlay(c);
    }).length;
    const hasDodgeFoe = alive.some(e => e.st?.dodge);
    const hasThornsFoe = alive.some(e => (e.st?.thorns || 0) > 0);
    const hasVueFoe = alive.some(e => e.id === 'vuejs');
    const hasNginxFirstCard = b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx');
    const reactTriggerNext = alive.some(e => e.id === 'react' && !e.st?.paused && ((e.count || 0) % 2 === 1));
    const bsodNearCap = alive.some(e => e.id === 'bsod' && (e.st?.progress || 0) >= 96);
    const hasBigAttackInHand = b.hand.some(c => {
      const d = CARDS[c.id];
      if (!d || d.type !== 'attack' || c.neg || !b.canPlay(c)) return false;
      const st = getCardStats(b, c, d);
      return (st.dmg || 0) >= 14;
    });
    const hasCheapProbe = hasNginxFirstCard && b.hand.some(c => {
      const d = CARDS[c.id];
      return d && d.type !== 'power' && !d.kw?.includes('exhaust') && d.rarity !== 'legendary' && d.rarity !== 'epic' && d.id !== 'd_todo' && d.id !== 'd_catch' && !c.neg && b.canPlay(c);
    });

    // 4. Score all playable cards in hand
    let best = null;
    for (const card of b.hand) {
      const def = CARDS[card.id];
      if (!def || !b.canPlay(card)) continue;
      if (card.neg) continue; // Skip C++ negated attacks that heal enemies
      if (def.id === 'node_modules') continue; // Pure junk waste of energy
      if (def.id === 'ai_api') continue; // 1-cost junk exhaust; skip unless user manually wants it
      if (def.id === 'ai_sorry' && (b.hand.length < 7 || hasShipInHand || conflictCount > 0)) continue;
      if (def.id === 'gc' && junkCount <= 0) continue; // GC does literally 0 damage with 0 junk across all piles
      if (def.id === 'x_ship' && handJunkCount <= 0) continue; // x_ship deals 0 damage with 0 junk in hand
      if (def.id === 'x_short' && (b.hand.length > 3 || b.player?.st?.focus)) continue; // x_short requires hand.length - 1 < 3
      if (def.id === 'x_reset' && (b.hand.length <= 2 || b.hand.some(c => c.id === 'd_todo' || c.id === 'd_catch' || c.id === 'nullptr'))) continue;
      if (def.id === 'x_heal' && playerHp >= playerMaxHp) continue; // Don't burn 1-use exhaust heal at full HP!

      const stats = getCardStats(b, card, def);
      // Pure draw cards (zero_cost/baozi/x_dump/d_npm): don't waste draw or pollute deck when hand is already full (10 max)
      const freeHandSlots = Math.max(0, 10 - (b.hand.length - 1));
      if (
        (def.id === 'zero_cost' || def.id === 'baozi' || def.id === 'x_dump' || def.id === 'd_npm') &&
        freeHandSlots < 2
      ) {
        continue;
      }
      const rawCost = b.cost(card);
      // X-cost cards (e.g. `fearless`) deal 0 hits when top-left cost is 0 (`card.free`) or energy is 0!
      if (def.cost === 'X' && (rawCost !== 'X' || b.energy <= 0)) continue;
      if (def.id === 'static_life' && b.player?.st?.static_life) continue;
      if (def.id === 'x_runs' && b.player?.st?.runs) continue;
      if (def.id === 'martyr' && !hasAnyRiirSource(b)) continue; // Zero RIIR/consensus in deck -> martyr does nothing!
      if (def.id === 'own_system' && !hasDeckCard(b, (_c, d) => d.kw?.includes('move'))) continue;
      if (def.id === 'arcmutex' && !hasDeckCard(b, (_c, d) => d.kw?.includes('borrow'))) continue;
      if (def.id === 'pain' && (H.cfg.godMode || !hasAnySelfDmgSource(b))) continue;
      const costNum = rawCost === 'X' ? b.energy : (Number(rawCost) || 0);

      // Total immediate self-HP loss BEFORE/DURING card execution (conflict + unsafe + unwrap + Hard Mode bugs)
      const bugs = card.bugs || [];
      const hasJsonBug = bugs.includes('json');
      const hasHaltBug = bugs.includes('halt');
      const conflictPenalty = def.id === 'conflict' ? 0 : conflictCount;
      const preDamageSelfHp = conflictPenalty + (def.kw?.includes('unsafe') ? (stats.hp || 0) : 0);
      const bugPostSelfHp =
        (bugs.includes('blood') ? 4 : 0) +
        (bugs.includes('token') && playerGold < 3 ? 3 : 0);
      const postDamageSelfHp = (def.id === 'unwrap' ? (stats.self || 0) : 0) + bugPostSelfHp;
      const selfHpCost = preDamageSelfHp + postDamageSelfHp;

      // Absolute no-suicide guard: `conflict` and `unsafe` loseHp execute BEFORE card damage!
      if (!H.cfg.godMode && preDamageSelfHp > 0 && playerHp <= preDamageSelfHp) continue;
      if (!H.cfg.godMode && def.id === 'unwrap' && playerHp <= selfHpCost) continue;

      // Never play pointless or dangerous self-bleed buffs (`leak`, `nightly`, `transmute`) when !godMode
      if (!H.cfg.godMode) {
        if (def.id === 'leak' && (H.cfg.infEnergy || !needsMoreEnergy)) continue;
        if (
          def.id === 'nightly' &&
          (H.cfg.infEnergy ||
            totalEnemyHp <= 30 ||
            playerHp <= Math.max(24, Math.floor(playerMaxHp * 0.4)) ||
            ((b.player?.st?.nightly || 0) >= 1 && playerHp <= Math.floor(playerMaxHp * 0.65)))
        ) {
          continue;
        }
        if (def.id === 'transmute' && playerHp <= Math.max(15, selfHpCost + hpReserve + 4)) continue;
      }

      let pickUid = null;
      if (def.pick) {
        pickUid = pickSecondaryCard(b, card, def);
        if (pickUid == null) continue;
      }

      const targetIdx = pickBestTarget(b, card, def, stats, alive, junkCount, rawCost, handJunkCount);
      const targetObj = targetIdx >= 0 ? b.enemies[targetIdx] : alive[0];

      // Skip conditional cards whose prerequisite is unmet (would deal 0 / waste exhaust)
      if (def.id === 'bench' && !(targetObj?.st?.riir > 0)) continue;
      if (def.id === 'd_quit' && Math.max(...alive.map(e => getEnemyThreat(b, e))) <= 0) continue;

      // Pre-compute offense lethal & exact enemy recoil (`corro`/`lint` thorns, `c` core-dumped death, `redis` cache break, `react` useEffect)
      let totalDmg = 0;
      let killsThreat = false;
      let killsAll = false;
      let killedThreatDmg = 0;
      let benchFinishesTarget = false;
      let recoilRaw = 0;
      let deathBlastRaw = 0;
      const playerBlock = b.player?.block || 0;
      const targetCanMiss = canMissTarget(def, targetObj);
      const cardPlayTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
      // Number of separate `hit()` / `hitAll()` calls that each trigger `e.st.thorns` once!
      const thornsHitsPerFoe =
        def.id === 'gc'
          ? junkCount * cardPlayTriggers
          : def.id === 'x_ship'
            ? handJunkCount * cardPlayTriggers
            : rawCost === 'X'
              ? Math.max(0, b.energy) * cardPlayTriggers
              : cardPlayTriggers;
      if (!hasJsonBug) {
        if (def.target === 'all' && (stats.dmg != null || def.id === 'gc')) {
          let deadCnt = 0;
          for (const e of alive) {
            const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount);
            totalDmg += d;
            if (e.st?.thorns && d > 0) recoilRaw += e.st.thorns * thornsHitsPerFoe;
            if (e.id === 'redis' && !e.hole && e.block > 0 && d >= e.block) recoilRaw += 8;
            if (d >= e.hp + (e.block || 0)) {
              if (!willEnemyRevive(e)) {
                deadCnt++;
                if (e.id === 'c') deathBlastRaw += 10;
                const th = getEnemyThreat(b, e);
                if (th > 0) { killsThreat = true; killedThreatDmg += th; }
              }
            }
          }
          if (deadCnt >= alive.length) killsAll = true;
        } else if (def.type === 'attack' || stats.dmg != null || def.id === 'bench') {
          totalDmg = estimateCardDamage(b, card, def, stats, targetObj, junkCount, rawCost, handJunkCount);
          if (targetObj?.st?.thorns && totalDmg > 0) {
            recoilRaw += targetObj.st.thorns * thornsHitsPerFoe;
          }
          if (targetObj?.id === 'redis' && !targetObj.hole && targetObj.block > 0 && totalDmg >= targetObj.block) {
            recoilRaw += 8;
          }
          const effHp = def.id === 'd_important' ? (targetObj?.hp || 0) : ((targetObj?.hp || 0) + (targetObj?.block || 0));
          if (targetObj && !targetCanMiss && totalDmg >= effHp) {
            if (!willEnemyRevive(targetObj)) {
              if (targetObj.id === 'c') deathBlastRaw += 10;
              const th = getEnemyThreat(b, targetObj);
              if (th > 0) { killsThreat = true; killedThreatDmg += th; }
              if (alive.length === 1 || alive.every(e => e === targetObj || e.def?.minion)) killsAll = true;
            }
          }
          // For `bench`: also check if `bench` dmg + post-halving end-of-turn raw RIIR tick finishes the target this turn!
          if (def.id === 'bench' && targetObj && !willEnemyRevive(targetObj)) {
            let remRiir = targetObj.st?.riir || 0;
            const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
            for (let i = 0; i < triggers; i++) remRiir = Math.floor(remRiir / 2);
            const hpAfterHit = targetObj.hp - Math.max(0, totalDmg - (targetObj.block || 0));
            if (hpAfterHit <= remRiir) {
              benchFinishesTarget = true;
              const th = getEnemyThreat(b, targetObj);
              if (th > 0) killsThreat = true;
            }
          }
        }
      }

      // Preserve RIIR stacks on healthy enemies:
      // 1) Never detonate `bench` early while playable RIIR-stacking cards remain (unless `bench` already finishes the battle now).
      // 2) Never halve low/medium RIIR stacks on a healthy enemy just for spare energy — let RIIR keep ticking & stacking!
      if (def.id === 'bench' && targetObj) {
        const curRiir = targetObj.st?.riir || 0;
        const finishesNow = killsAll || benchFinishesTarget;
        if (!killsAll && hasPlayableRiir) continue;
        if (!finishesNow) {
          const effMul = (stats.mul || 2) * (targetObj.st?.vuln ? 1.5 : 1) * (b.player?.st?.macro ? 1.5 : 1);
          const bigStack = effMul >= 3 ? curRiir >= 12 : curRiir >= 18;
          const bigChunk = totalDmg >= (targetObj.hp + (targetObj.block || 0)) * (effMul >= 3 ? 0.55 : 0.65);
          if (!bigStack && !bigChunk) continue;
        }
      }

      // Compute exact end-of-turn HP survival including thorns eating Block before enemy attacks land!
      const reactRaw = reactTriggerNext && !killsAll ? 2 : 0;
      const flatBlockableRecoil = recoilRaw + deathBlastRaw + reactRaw;
      const passiveCardBlock =
        (def.kw?.includes('move') ? (b.player?.st?.own_system || 0) : 0) +
        (b.has?.('lambda') && costNum >= 2 ? 4 : 0) +
        (b.has?.('dongle') && b.playedThisTurn === 2 ? 5 : 0);
      const cardBlockNow =
        passiveCardBlock +
        (hasJsonBug
          ? 0
          : (stats.block || 0) +
            (def.id === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
            (def.id === 'x_same' ? (targetObj?.block || 0) : 0));
      const cardHealNow = hasJsonBug ? 0 : (stats.heal || 0);
      const totalBlockPool = playerBlock + cardBlockNow;
      const blockAfterRecoil = Math.max(0, totalBlockPool - flatBlockableRecoil);
      const overflowRecoilHp = Math.max(0, flatBlockableRecoil - totalBlockPool);
      const hpAfterCard = Math.min(playerMaxHp, playerHp - preDamageSelfHp - postDamageSelfHp - overflowRecoilHp + cardHealNow);

      // Estimate how much additional block can still be played with remaining energy after this card
      let maxExtraBlockAfter = 0;
      const remEnergyAfter = Math.max(0, b.energy - costNum);
      if (flatBlockableRecoil > 0 || selfHpCost > 0) {
        let energyBudget = remEnergyAfter;
        const otherBlocks = [];
        for (const oc of b.hand) {
          if (oc === card || oc.neg || oc.bugs?.includes('json')) continue;
          const od = CARDS[oc.id];
          if (!od || !b.canPlay(oc)) continue;
          const ost = getCardStats(b, oc, od);
          const ob = (ost.block || 0) + (od.id === 'matching' && b.anyAttack?.() ? (ost.b2 || 0) : 0);
          if (ob <= 0) continue;
          const ocst = b.cost(oc);
          const ocNum = ocst === 'X' ? 0 : (Number(ocst) || 0);
          if (ocNum <= energyBudget) otherBlocks.push({ ob, ocNum });
        }
        otherBlocks.sort((a, c) => c.ob / Math.max(0.5, c.ocNum) - a.ob / Math.max(0.5, a.ocNum));
        for (const { ob, ocNum } of otherBlocks) {
          if (ocNum <= energyBudget) {
            maxExtraBlockAfter += ob;
            energyBudget -= ocNum;
          }
        }
        if (b.has?.('coroutine') && energyBudget > 0) maxExtraBlockAfter += energyBudget * 4;
      }

      const remIncoming = killsAll ? 0 : Math.max(0, incomingDmg - killedThreatDmg);
      const projectedBlockAtEnd = blockAfterRecoil + maxExtraBlockAfter;
      const fwEndBlock = b.has?.('firewall') && projectedBlockAtEnd === 0 ? 6 : 0;
      const projectedEndDmg = killsAll
        ? 0
        : endTurnSelfDmg + Math.max(0, remIncoming - (projectedBlockAtEnd + fwEndBlock));
      const projectedHpAfterTurn = hpAfterCard - projectedEndDmg;
      const baselineFw = b.has?.('firewall') && playerBlock === 0 ? 6 : 0;
      const baselineProjectedHp = playerHp - endTurnSelfDmg - Math.max(0, incomingDmg - (playerBlock + baselineFw));

      // Strict anti-suicide checks (when !godMode):
      // 1) Never die during card execution (e.g. `c` core-dumped blast fires BEFORE `checkWin()`, `thorns` fires on hit!)
      if (!H.cfg.godMode && (flatBlockableRecoil > 0 || selfHpCost > 0) && hpAfterCard <= 0) continue;
      // 2) Never let self-damage OR thorns/redis/react recoil leave projected post-turn HP in lethal/critical range (<= 4),
      //    EXCEPT when this card genuinely saves you from death (`projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp`)!
      if (!H.cfg.godMode && !killsAll && (flatBlockableRecoil > 0 || selfHpCost > 0)) {
        const savesLife = projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp;
        if (projectedHpAfterTurn <= 4 && !savesLife) continue;
        if (selfHpCost > 0 && !(savesLife && baselineProjectedHp <= 0) && playerHp <= selfHpCost + hpReserve) continue;
      }

      let score = 0;

      // Priority specials
      if (def.id === 'd_todo') {
        score = 10000;
      } else if (def.id === 'd_catch') {
        if (b.enemies[0]?.key === 'free' && !b.player?.st?.catcher) score = 9000;
        else if (!H.cfg.godMode && !b.player?.st?.catcher && needBlock >= 15) score = 260 + needBlock * 4;
        else score = -10;
      } else if (def.id === 'conflict') {
        score = H.cfg.godMode ? -10 : 800;
      } else if (def.id === 'ai_sorry') {
        score = 12; // Only reached when hand >= 7 and no x_ship/conflict: clears hand space for 0 energy
      } else {
        // Free / net-positive energy & draw engines (play before spending energy on attacks)
        const immediateEn = def.id === 'later' ? 0 : (stats.en || 0);
        if (immediateEn > costNum) score += 650 + immediateEn * 35;
        if (def.id === 'later') score += costNum === 0 ? 150 : 95;

        const rawDraw =
          (def.id === 'matching' && b.anyAttack?.() ? 0 : (stats.draw || 0)) +
          (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0);
        const effectiveDraw = Math.min(rawDraw, freeHandSlots);
        if (effectiveDraw && costNum === 0) score += 620 + effectiveDraw * 25;
        else if (effectiveDraw) score += effectiveDraw * 22;

        // Synergy powers & setup buffs:
        // - Play `martyr` / `own_system` / `arcmutex` / `x_jit` BEFORE the cards that trigger them!
        // - Play `deprecated` / `x_mock` BEFORE `macro` so `deprecated` doesn't steal `macro`'s 2x from heavy attacks!
        // - If `keyboard` relic (+8 dmg per hit on 1st attack!) is ready AND a 3+-hit attack is in hand, don't let single-hit `deprecated` steal `keyboard`!
        const macroActive = !!b.player?.st?.macro;
        if (def.id === 'deprecated' && hasPlayableAttack && !macroActive && !hasKeyboardMultiHit) score += 660;
        if (def.id === 'x_mock') score += (hasPlayableAttack || needBlock > 0) ? 655 : 120;
        if (def.id === 'martyr') {
          if (hasPlayableRiir) score += 850; // Always play BEFORE `online` / `flyer` / `riir` / `issues` / `sermon` even vs e404!
          else if ((b.player?.st?.consensus || 0) > 0) score += 110; // Buffs every turn's consensus AoE RIIR
        }
        if (def.id === 'own_system' && hasPlayableMove) score += 740;
        if (def.id === 'arcmutex' && hasPlayableBorrow) score += 740;
        if (def.id === 'macro') score += hasPlayableAttack ? 625 : 35;
        if (def.id === 'x_paste') score += 590;
        if (def.id === 'x_jit' && hasPlayableAttack) score += 580;
        if (def.id === 'x_short') score += hasPlayableAttack ? 570 : 40;
        if (def.id === 'd_btw' || def.id === 'x_readme') score += hasPlayableAttack ? 560 : 150;
        if (def.id === 'd_kubectl' || def.id === 'x_scale') score += (needBlock > 0 || totalEnemyHp > 20) ? 190 : 90;
        if (def.id === 'x_reset') {
          score += b.hand.length >= 3 && b.energy <= costNum + 1 ? 140 : 25;
        }

        // Powers (high long-term value, especially early in battle)
        if (def.type === 'power') {
          if (def.id === 'pain' && H.cfg.godMode) {
            score += 10;
          } else {
            score += totalEnemyHp > 25 ? 165 : 70;
            if (def.id === 'static_life' || def.id === 'd_effect' || def.id === 'consensus' || def.id === 'x_jit') score += 45;
          }
        }

        // Defense (prioritized when enemy incoming damage exceeds current block; `json` bug delays block to next turn)
        const baseBlock =
          passiveCardBlock +
          (stats.block || 0) +
          (def.id === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
          (def.id === 'x_same' ? (targetObj?.block || 0) : 0);
        const blockGain = hasJsonBug ? passiveCardBlock : baseBlock;
        // Copy a large enemy shield with `x_same` BEFORE attacks break it!
        if (def.id === 'x_same' && needBlock > 0 && (targetObj?.block || 0) >= 8) {
          score += 120;
        }
        if (def.id === 'd_quit') {
          const maxThreat = Math.max(...alive.map(e => getEnemyThreat(b, e)));
          score += !H.cfg.godMode && maxThreat > 0 ? 150 + maxThreat * 5 : 15;
        }
        if (def.id === 'd_reboot') {
          const maxPride = Math.max(...alive.map(e => e.st?.pride || 0));
          score += maxPride > 0 ? 120 + maxPride * 15 : 25;
        }
        if (blockGain > 0) {
          if (needBlock > 0) {
            // If `coroutine` relic gives 4 block per unspent energy, small block cards (<= 5) that cost energy add little extra block
            const corVal = b.has?.('coroutine') && costNum > 0 ? costNum * 4 : 0;
            const netBlock = Math.max(0, blockGain - corVal);
            if (corVal > 0 && netBlock <= 1 && needBlock <= b.energy * 4) {
              score += 10;
            } else {
              score += 110 + Math.min(blockGain, needBlock + 4) * 5;
              if (hasThornsFoe && !H.cfg.godMode) score += 90; // Block early vs spiky foes so thorns don't chip HP!
            }
          } else if (hasThornsFoe && !H.cfg.godMode && hasPlayableAttack && curBlock < 6) {
            // Put up a shield BEFORE attacking a thorns enemy even when enemy isn't attacking -> absorbs thorns cleanly!
            score += 120 + Math.min(blockGain, 8) * 4;
          } else if (hasVueFoe && totalDmg === 0) {
            score -= 60; // Don't feed free half-block to `vuejs` when we don't need block!
          } else if (firewallCovers && totalDmg === 0) {
            score -= 40; // Don't break `firewall`'s free 6 block with a tiny block card
          } else if (H.cfg.infEnergy && (b.player?.block || 0) >= 200) {
            score -= 50; // Avoid infinite block looping under Infinite Energy
          } else {
            score += blockGain * 1.5;
          }
        } else if (hasJsonBug && baseBlock > 0) {
          score += baseBlock * 1.2; // Delayed block still helps next turn, just not urgent this turn
        }
        if (stats.heal && playerHp < playerMaxHp) {
          const effectiveHeal = Math.min(stats.heal, playerMaxHp - playerHp);
          score += (def.id === 'x_heal' && effectiveHeal < 4 ? 10 : 80) + effectiveHeal * 6;
        }
        if (stats.weak && needBlock > 0) score += 65;
        if (stats.down && incomingDmg > 0) score += 75;

        // Offense & RIIR
        if (killsAll) score += 3000;
        else if (killsThreat) score += 320;
        if (totalDmg > 0) {
          const denom = Math.max(0.5, costNum);
          score += (totalDmg / denom) * 4.5 + totalDmg * 0.6;
        } else if (hasJsonBug && stats.dmg != null) {
          score += (b.outgoing(stats.dmg) / Math.max(0.5, costNum)) * 2.5;
        }
        // When `macro` is active (next attack hits 2x), avoid letting weak attacks steal it from a big nuke!
        if (macroActive && def.type === 'attack' && hasBigAttackInHand && !killsAll && (stats.dmg || 0) <= 10 && (stats.times || 1) === 1) {
          score -= 220;
        }
        // `d_select` scales with hand size: fire while hand is full!
        if (def.id === 'd_select' && b.hand.length >= 4) score += 180;
        // `d_rm` exhausts a random card in hand: prefer playing other good cards first unless `d_rm` finishes the battle!
        if (def.id === 'd_rm' && !killsAll && playableNonJunkCount >= 3) score -= 110;
        // `fearless` drains ALL remaining energy: let urgent block cards play first if enemy is attacking!
        if (rawCost === 'X' && !killsAll && hasPlayableBlock) score -= 160;
        // Against `e404` (dodge): strongly prefer 100%-accurate sure/AoE/RIIR cards, and never waste `macro` on a 50% miss!
        if (hasDodgeFoe) {
          if (isSureOrAoe(def) && totalDmg > 0) {
            score += 160;
            if (b.player?.st?.macro && def.type === 'attack') score += 150;
          } else if (targetCanMiss) {
            score -= b.player?.st?.macro ? 120 : 25;
          }
          if (stats.riir) score += 130;
        }
        // Against `svelte` (slim caps 1st hit to 1): peel slim with a cheap/weak/multi-hit card before throwing a nuke!
        if (targetObj?.slim && def.type === 'attack' && hasBigAttackInHand) {
          if (costNum <= 1 && ((stats.times || 1) > 1 || (stats.dmg || 0) <= 10)) score += 150;
          else if ((stats.dmg || 0) >= 14 && (stats.times || 1) === 1) score -= 120;
        }
        // Against `mysql` charging `s1`/`s2` (interrupts 30-dmg query at 26 dmg): slight burst focus
        if (targetObj?.id === 'mysql' && (targetObj.key === 's1' || targetObj.key === 's2') && totalDmg > 0) {
          score += 45;
        }
        // Against `nginx` 502 (33% cancel on 1st card): probe with a non-precious card before key exhaust/power/legendary cards
        if (hasCheapProbe && (def.type === 'power' || def.kw?.includes('exhaust') || def.rarity === 'legendary' || def.rarity === 'epic') && !killsAll) {
          score -= 140;
        }
        // Against `bsod` at >=96% progress: skip low-value fluff that triggers 36-dmg BSOD when unblocked
        if (bsodNearCap && !killsAll && !H.cfg.godMode && blockGain === 0 && score < 55 && playerBlock < 36) {
          score = -10;
        }
        // Against `react` `useEffect` (heals 3 + pings 2 every 2nd card): skip tiny fluff cards
        if (reactTriggerNext && !killsAll && totalDmg < 6 && blockGain === 0 && !stats.draw && !stats.en && def.type !== 'power' && score < 40) {
          score = -10;
        }
        if (def.id === 'd_important' && (targetObj?.block || 0) >= 10) {
          score += targetObj.block * 2.5;
        }
        if (def.id === 'gc') {
          score += junkCount * 20;
          if (!killsAll && hasPlayableUnsafe && junkCount < 4) score -= 140;
        }
        if (def.id === 'x_ship') {
          score += handJunkCount * 22;
        }
        if (stats.riir) {
          const hits = def.target === 'all' ? alive.length : (stats.times || 1);
          const perHitRiir = stats.riir + (b.player?.st?.martyr || 0);
          score += perHitRiir * hits * 4;
          if (hasThornsFoe && !H.cfg.godMode && def.type !== 'attack') score += 110; // RIIR skills bypass thorns completely!
        }
        // Penalize eating thorns when attacking into thorns enemies without killing them (scales down weak chip hits!)
        if (recoilRaw > 0 && !killsAll && !H.cfg.godMode) {
          score -= recoilRaw * (overflowRecoilHp > 0 ? 18 : 8);
        }
        if (def.id === 'bench') {
          if (benchFinishesTarget) score += 1200;
        }
        if (def.id === 'clone') {
          score += H.cfg.infEnergy && autoPlaysThisTurn >= 10 ? -20 : (costNum === 0 ? 610 : 120);
        }
        if (def.id === 'transmute') {
          score += 55;
        }
        if (rawCost === 'X' && b.energy < 2 && !H.cfg.infEnergy && !killsAll) {
          score -= 40;
        }
        if (selfHpCost > 0 && !H.cfg.godMode) {
          score -= selfHpCost * 4;
        }
        // `usb` relic makes the 1st >=2-cost card free: save it for a 3-cost bomb over a 2-cost card!
        if (hasUsb3Cost && !killsAll) {
          const baseC = card.up && def.up?.cost != null ? def.up.cost : def.cost;
          if (typeof baseC === 'number' && baseC >= 3) score += 130;
          else if (typeof baseC === 'number' && baseC === 2) score -= 90;
        }
        // `drop` / `raii` scale with `exhaust.length`: play `move`/`exhaust` cards first to pump them!
        if ((def.id === 'drop' || def.id === 'raii') && hasPlayableExhaust && !killsAll) {
          score -= 55;
        }
        // Hard Mode AI bug penalties & ordering
        if (bugs.includes('n2') && !hasHaltBug) score += 140; // Play squared-complexity cards BEFORE cost balloons!
        if (bugs.includes('customs') && b.hand.length >= 4 && !killsAll) score -= 45; // Play customs cards AFTER thinning hand!
        if (hasHaltBug && !killsAll && hasNonHaltPlayable) {
          score = Math.max(1, score - 500); // Play halt-bugged cards LAST in the turn!
        }
        if (bugs.includes('rm') && !killsAll) score -= 35;
        if (bugs.includes('forget') && b.hand.length > 5 && needBlock > 0) score -= 30;
        if (costNum === 0) score += 18;
      }

      if (score > 0 && (!best || score > best.score)) {
        best = { card, targetIdx, pickUid, score };
      }
    }

    if (best) {
      if (b.play(best.card.uid, best.targetIdx, best.pickUid)) {
        autoPlaysThisTurn++;
        if (bv.run?.stats) bv.run.stats.cards++;
        bv.pump();
        return true;
      }
    }

    // No beneficial playable card left -> end turn (also handles Vim `quit3` 3-click end)
    bv.end?.();
    return true;
  };

  if (!H._noAutoLoop && typeof setTimeout === 'function') {
    const tickAuto = () => {
      let acted = false;
      try { acted = stepAutoBattle(); } catch {}
      const sp = Math.max(1, Number(H.cfg.speedMult) || 1);
      const delay = H.cfg.autoBattle ? Math.max(70, Math.round((acted ? 220 : 140) / sp)) : 350;
      setTimeout(tickAuto, delay);
    };
    setTimeout(tickAuto, 350);
  }

  H._bind({
    applySpeed,
    stepAutoBattle,

    async resumeRun(mode) {
      const key =
        mode === 'loop'
          ? (KEY_LOOP || 'crab-loop')
          : mode === 'hard'
            ? (KEY_HARD || 'crab-hard')
            : (KEY_SAVE || 'crab-save');
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
      if (!saved?.run || !saved?.world || !adopt || !openMap) {
        return title ? title(true) : undefined;
      }
      try { audioUnlock?.(); } catch {}
      adopt(saved.run, saved.world);
      if (saved.run.flags?.omega && fightFinalBoss) {
        return fightFinalBoss();
      }
      await openMap();
      arrive?.();
    },

    syncCombat() {
      if (STATE?.bv?.b && !STATE.bv.b.over) {
        if (H.cfg.infEnergy) {
          STATE.bv.b.energy = Math.max(STATE.bv.b.energy, STATE.bv.b.maxEnergy || 3);
        }
        refreshBattleUI();
      }
    },

    getState: () => {
      const r = STATE?.run;
      const b = STATE?.bv?.b;
      const inBattle = !!(b && !b.over);
      return {
        inRun: !!r,
        inBattle,
        inWorld: !!(r && STATE?.world && STATE?.wv && !inBattle),
        fps: Math.round(ENGINE?.fps || 60),
        hp: inBattle ? b.player.hp : (r?.hp ?? 0),
        maxHp: inBattle ? b.player.maxHp : (r?.maxHp ?? 0),
        gold: r?.gold ?? 0,
        deckCount: r?.deck?.length ?? 0,
        relicCount: r?.relics?.length ?? 0,
        turn: inBattle ? b.turn : 0,
        energy: inBattle ? b.energy : 0,
        maxEnergy: inBattle ? b.maxEnergy : 0,
        block: inBattle ? b.player.block : 0,
        depth: r?.loop?.depth ?? 0,
        codexCount: META?.seen?.length ?? 0,
        codexTotal: CODEX_LIST?.length ?? 0,
        achCount: META?.achieved?.length ?? 0,
        achTotal: ACH_MAP ? Object.keys(ACH_MAP).length : 0,
      };
    },

    getCards: () =>
      CARDS
        ? Object.entries(CARDS).map(([id, def]) => ({
            id,
            name: def.name || id,
            cost: def.cost,
            rarity: def.rarity || 'common',
            school: def.school || 'neutral',
            canUp: !!def.up,
          }))
        : [],

    getRelics: () =>
      RELICS
        ? Object.keys(RELICS).map(id => ({
            id,
            name: (RELIC_TEXT?.[id] && RELIC_TEXT[id][0]) || id,
            rarity: RELICS[id].rarity || 'common',
          }))
        : [],

    // --- Combat Actions ---
    instantWin() {
      const bv = STATE?.bv;
      if (!bv || !bv.b || bv.b.over) return false;
      const b = bv.b;
      b.paused = null;
      b.flags.compile = null;
      const cheater = b.alive().find(e => e.def.cheater);
      if (cheater) {
        b.crash('overflow');
        bv.pump();
        return true;
      }
      for (const e of b.enemies) {
        e.hp = 0;
        e.alive = false;
      }
      b.win();
      bv.pump();
      return true;
    },

    addBlock(n = 999) {
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.gainBlock(n);
      refreshBattleUI();
      return true;
    },

    drawCards(n = 3) {
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.draw(n);
      STATE.bv.pump();
      refreshBattleUI();
      return true;
    },

    refillEnergy() {
      if (!STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.energy = Math.max(STATE.bv.b.energy, STATE.bv.b.maxEnergy || 3) + 3;
      refreshBattleUI();
      return true;
    },

    clearPopupsAndDebuffs() {
      if (!STATE?.bv?.b) return false;
      const b = STATE.bv.b;
      b.popupCount = 0;
      delete b.player.st.weak;
      delete b.player.st.vuln;
      document.querySelectorAll('.popup').forEach(el => el.remove());
      refreshBattleUI();
      return true;
    },

    // --- Deck & Relics Actions ---
    addCardToHand(id, up = false) {
      if (!CARDS?.[id] || !makeCard || !STATE?.bv?.b || STATE.bv.b.over) return false;
      STATE.bv.b.hand.push(makeCard(id, !!(up && CARDS[id].up)));
      refreshBattleUI();
      return true;
    },

    addCardToDeck(id, up = false) {
      if (!CARDS?.[id] || !addCard || !STATE?.run) return false;
      const upgraded = !!(up && CARDS[id].up);
      addCard(STATE.run, id, upgraded);
      if (STATE.bv?.b && !STATE.bv.b.over && makeCard) {
        STATE.bv.b.draw_.push(makeCard(id, upgraded));
        refreshBattleUI();
      }
      saveRun?.();
      return true;
    },

    upgradeAllDeck() {
      if (!STATE?.run || !CARDS) return 0;
      let cnt = 0;
      for (const c of STATE.run.deck) {
        if (!c.up && CARDS[c.id]?.up) { c.up = true; cnt++; }
      }
      if (STATE.bv?.b) {
        for (const pile of [STATE.bv.b.hand, STATE.bv.b.draw_, STATE.bv.b.discard, STATE.bv.b.exhaust]) {
          for (const c of pile) {
            if (!c.up && CARDS[c.id]?.up) c.up = true;
          }
        }
        refreshBattleUI();
      }
      saveRun?.();
      return cnt;
    },

    purgeJunk() {
      if (!STATE?.run) return 0;
      const before = STATE.run.deck.length;
      STATE.run.deck = STATE.run.deck.filter(c => !isJunkCard(c.id));
      let removed = before - STATE.run.deck.length;
      if (STATE.bv?.b) {
        for (const k of ['hand', 'draw_', 'discard', 'exhaust']) {
          const arr = STATE.bv.b[k];
          const b0 = arr.length;
          STATE.bv.b[k] = arr.filter(c => !isJunkCard(c.id));
          removed += b0 - STATE.bv.b[k].length;
        }
        refreshBattleUI();
      }
      saveRun?.();
      return removed;
    },

    addRelic(id) {
      if (!RELICS?.[id] || !addRelic || !STATE?.run) return false;
      if (!STATE.run.relics.includes(id)) {
        addRelic(STATE.run, id);
      }
      if (STATE.bv?.b) {
        STATE.bv.b.relics.add(id);
        STATE.bv.b.player.maxHp = Math.max(STATE.bv.b.player.maxHp, STATE.run.maxHp);
        STATE.bv.b.player.hp = Math.min(STATE.bv.b.player.maxHp, Math.max(STATE.bv.b.player.hp, STATE.run.hp));
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
      return true;
    },

    unlockAllRelics() {
      if (!STATE?.run || !RELICS || !addRelic) return 0;
      let added = 0;
      for (const id of Object.keys(RELICS)) {
        if (!STATE.run.relics.includes(id)) {
          addRelic(STATE.run, id);
          added++;
        }
        if (STATE.bv?.b) STATE.bv.b.relics.add(id);
      }
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = STATE.run.maxHp;
        STATE.bv.b.player.hp = STATE.run.hp;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
      return added;
    },

    // --- Run & World Actions ---
    setHp(val) {
      if (!STATE?.run) return;
      const v = Math.max(1, Math.floor(Number(val) || 1));
      STATE.run.maxHp = Math.max(STATE.run.maxHp, v);
      STATE.run.hp = v;
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = Math.max(STATE.bv.b.player.maxHp, v);
        STATE.bv.b.player.hp = v;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    setMaxHp(val) {
      if (!STATE?.run) return;
      const v = Math.max(1, Math.floor(Number(val) || 1));
      STATE.run.maxHp = v;
      STATE.run.hp = Math.min(STATE.run.hp, v);
      if (STATE.bv?.b) {
        STATE.bv.b.player.maxHp = v;
        STATE.bv.b.player.hp = Math.min(STATE.bv.b.player.hp, v);
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    fullHeal() {
      if (!STATE?.run) return;
      STATE.run.hp = STATE.run.maxHp;
      if (STATE.bv?.b) {
        STATE.bv.b.player.hp = STATE.bv.b.player.maxHp;
        refreshBattleUI();
      } else {
        hud?.();
      }
      saveRun?.();
    },

    setGold(val) {
      if (!STATE?.run) return;
      STATE.run.gold = Math.max(0, Math.floor(Number(val) || 0));
      refreshBattleUI();
      saveRun?.();
    },

    addGold(delta) {
      if (!STATE?.run) return;
      STATE.run.gold = Math.max(0, (STATE.run.gold || 0) + Math.floor(Number(delta) || 0));
      refreshBattleUI();
      saveRun?.();
    },

    revealMap() {
      if (!STATE?.world) return false;
      STATE.world.seen.fill(1);
      STATE.wv?.sync(true);
      STATE.wv?.minimap?.();
      saveRun?.();
      return true;
    },

    unlockGates() {
      if (!STATE?.world || !GATES) return false;
      for (const g of GATES) STATE.world.s.gates[g.id] = 1;
      STATE.wv?.sync(true);
      saveRun?.();
      return true;
    },

    resetWorldServices() {
      if (!STATE?.world) return false;
      STATE.world.s.used = {};
      STATE.world.s.talked = {};
      saveRun?.();
      return true;
    },

    fightBoss(bossId) {
      if (!STATE?.run || STATE.bv) return false;
      if (STATE.wv) {
        STATE.wv.busy = true;
        STATE.wv.stop?.();
      }
      if (bossId === 'unsafe') {
        if (!fightFinalBoss) return false;
        fightFinalBoss();
        return true;
      }
      if (!fightFoe) return false;
      let foe = STATE.world?.s?.foes?.find(f => f.id === bossId);
      if (foe) {
        foe.dead = false;
      } else {
        foe = { id: bossId, x: STATE.world?.s?.x ?? 20, z: STATE.world?.s?.z ?? 20, dead: false };
      }
      fightFoe(foe, 'normal');
      return true;
    },

    // --- Meta & Progression ---
    unlockCodex() {
      if (!META || !CODEX_LIST) return 0;
      for (const id of CODEX_LIST) {
        if (!META.seen.includes(id)) META.seen.push(id);
      }
      saveMeta?.();
      codexCheck?.();
      return META.seen.length;
    },

    unlockAchievements() {
      if (!META || !ACH_MAP) return 0;
      for (const id of Object.keys(ACH_MAP)) {
        if (!META.achieved.includes(id)) META.achieved.push(id);
      }
      saveMeta?.();
      return META.achieved.length;
    },

    unlockEndless() {
      if (!META) return;
      META.wins = Math.max(1, META.wins || 0);
      if (!META.loop) META.loop = { best: 0, runs: 0 };
      saveMeta?.();
    },

    resetRunSave() {
      try {
        localStorage.removeItem(KEY_SAVE || 'crab-save');
        localStorage.removeItem(KEY_LOOP || 'crab-loop');
        localStorage.removeItem(KEY_HARD || 'crab-hard');
      } catch {}
      location.reload();
    },

    resetMetaSave() {
      if (META) {
        META.seen.length = 0;
        META.achieved.length = 0;
        META.wins = 0;
        delete META.loop;
        delete META.hard;
      }
      try { localStorage.removeItem(KEY_META || 'crab-meta'); } catch {}
      saveMeta?.();
    },
  });
}
