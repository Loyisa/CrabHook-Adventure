// Prototype hooks on BattleEngine, 3D Engine FX, BattleView, World, and speed multiplier.
// All balance-affecting cheat hooks are automatically bypassed in Online Co-op mode (`isOnlineMode`).

import { isJunkCard } from './cards/meta.js';
import { isOnlineMode, isCheatEnabled } from './online.js';

export { isJunkCard };

export const trackBattleEvent = (bv, ev, CARDS = null) => {
  if (!bv || !ev) return;
  const isMe = ev.s == null || ev.s === bv.me;
  const seat = ev.s ?? bv.me ?? 0;
  const snapTurn = ev.snap?.turn ?? bv.b?.turn ?? 0;
  const foes = bv.b?.enemies;
  const isLiveBeatReady = Boolean(
    ev.type === 'ready' &&
      (bv.b?.rule?.live || bv.b?.rule?.dash) &&
      snapTurn > (bv._chaLastBeatTurn ?? 0)
  );
  if ((ev.type === 'turn' || isLiveBeatReady) && Array.isArray(foes)) {
    // V12/V15 `BH.beat()` -> `BH.round()` resets `flags.hits = flags.again = 0` on every turn/beat
    // (including realtime `dash`/`rush`/`live` `ready` beats), and resets `flags.usb = flags.keyed = false`
    // on non-ops live/dash beats!
    bv._chaLastBeatTurn = snapTurn;
    bv._chaHitsTurn = 0;
    bv._chaPlaysTurn = 0;
    bv._chaPlaysTurnAt = snapTurn;
    bv._chaOrderAgainTurn = null;
    bv._chaPendingOrderUid = null;
    bv._chaPendingPlayUid = null;
    bv._chaPendingPlayKind = null;
    bv._chaPendingLastAtk = null;
    bv._chaPatchedUids = null;
    if ((bv.b?.rule?.live || bv.b?.rule?.dash) && !bv.run?.ops) {
      bv._chaKeyed = false;
      bv._chaUsbUsed = false;
    }
    for (const foe of foes) {
      if (!foe) continue;
      foe.took = 0;
      foe.high = 0;
      foe.hurt = 0;
      foe.quote = 0;
      foe.hitBp = {};
      foe.last = {};
      foe.no = {};
      if (foe.id === 'svelte' && foe.alive) foe.slim = true;
      if (foe.id === 'mysql') {
        const snapFoe = ev.snap?.enemies?.find?.(x => x.i === foe.i);
        const intentName = snapFoe?.intent?.name;
        if (intentName && intentName === foe.def?.moves?.s1?.name) foe.scan = 0;
        else if (intentName && intentName === foe.def?.moves?.cut?.name) foe.scan = -999;
      }
    }
  } else if (ev.type === 'revive' && foes?.[ev.i]) {
    const foe = foes[ev.i];
    foe.rose = true;
    foe.revived = true;
    foe.again = true;
    foe.back = true;
  } else if (ev.type === 'bp' && foes?.[ev.i]) {
    const foe = foes[ev.i];
    if (!foe.hitBp || typeof foe.hitBp !== 'object') foe.hitBp = {};
    foe.hitBp[seat] = true;
  } else if (ev.type === 'reject' && foes?.[ev.i]) {
    const foe = foes[ev.i];
    if (!foe.no || typeof foe.no !== 'object') foe.no = {};
    foe.no[seat] = (foe.no[seat] || 0) + 1;
  } else if (ev.type === 'landing' && foes?.[ev.i]) {
    foes[ev.i].landed = true;
  } else if (ev.type === 'front') {
    bv._chaFront = ev.key || null;
  } else if (ev.type === 'check') {
    bv._chaFacts = (bv._chaFacts || 0) + 1;
    if (isMe) bv._chaFakeCount = Math.max(0, (bv._chaFakeCount || 0) - 1);
  } else if (ev.type === 'exhaust' && isMe) {
    // `lq_burn` / `toss(..., 'exhaust')` emits `exhaust` (unlike `panicSell` `sold`, which exhausts a non-junk card!)
    const prevHand = bv.b?.base?.hand;
    const exCard = Array.isArray(prevHand) ? prevHand.find(c => c && c.uid === ev.uid) : null;
    const exDef = exCard ? CARDS?.[exCard.id] : null;
    if (exDef?.fake) bv._chaFakeCount = Math.max(0, (bv._chaFakeCount || 0) - 1);
    else if (exDef?.type === 'junk') bv._chaJunkCount = Math.max(0, (bv._chaJunkCount || 0) - 1);
  } else if (ev.type === 'ignored' && isMe) {
    if (CARDS?.[ev.id]?.fake) bv._chaAdblockTurn = snapTurn;
  } else if (ev.type === 'add' && isMe) {
    const aDef = CARDS?.[ev.id];
    if (aDef?.fake) bv._chaFakeCount = (bv._chaFakeCount || 0) + 1;
    else if (aDef?.type === 'junk') bv._chaJunkCount = (bv._chaJunkCount || 0) + 1;
  } else if (ev.type === 'lever' && isMe) {
    bv._chaLeveredTurn = snapTurn;
    bv._chaWhitepaperUsed = true;
  } else if (ev.type === 'guard' && isMe) {
    bv._chaGuarded = true;
  } else if (ev.type === 'crack' && foes?.[ev.i]) {
    const foe = foes[ev.i];
    if (foe.id === 'wrapper' || foe.id === 'zb_wrapper') foe.naked = true;
  } else if (ev.type === 'hit' && foes?.[ev.i]) {
    const foe = foes[ev.i];
    if (foe.id === 'svelte') foe.slim = false;
    if (foe.id === 'loopagent' || foe.id === 'zb_loop' || foe.id === 'sniper') {
      foe.took = (foe.took || 0) + (ev.n || 0);
    }
    if (foe.id === 'stim') {
      foe.high = (foe.high || 0) + 1;
    }
    if (foe.id === 'hotlist' && (ev.n || 0) > 0) {
      foe.hurt = (foe.hurt || 0) + ev.n;
    }
    if (foe.id === 'crop' && (ev.n || 0) > (foe.quote || 0)) {
      foe.quote = ev.n;
    }
    if (foe.id === 'mysql' && (foe.scan ?? 0) >= 0 && (ev.n || 0) > 0) {
      foe.scan = (foe.scan || 0) + ev.n;
      if (foe.scan >= 26) foe.scan = -999;
    }
    if (foe.id === 'redis' && (ev.blocked || 0) > 0) {
      const snapFoe = ev.snap?.enemies?.find?.(x => x.i === ev.i);
      if (snapFoe && (snapFoe.block || 0) === 0) foe.hole = true;
    }
  } else if (ev.type === 'play') {
    if (isMe) {
      const cDef = CARDS?.[ev.id];
      const playKind = ev.kind || cDef?.type || null;
      bv._chaPendingPlayUid = ev.uid;
      bv._chaPendingPlayKind = playKind;
      bv._chaPendingLastAtk =
        playKind === 'attack' && !ev.view?.temp ? { id: ev.id, up: Boolean(ev.view?.up) } : null;
      if (playKind === 'attack') bv._chaPendingAtkUid = ev.uid;
      if (ev.id === 'op_order') bv._chaPendingOrderUid = ev.uid;
      if (ev.id === 'fc_seen') bv._chaSeenTurn = snapTurn;
      if (cDef?.fake) bv._chaFakeCount = Math.max(0, (bv._chaFakeCount || 0) - 1);
      else if (cDef?.type === 'junk' && (cDef.kw?.includes('exhaust') || cDef.kw?.includes('move'))) {
        bv._chaJunkCount = Math.max(0, (bv._chaJunkCount || 0) - 1);
      }
      if (ev.id === 'rv_patch' || ev.id === 'prod_rv_patch') {
        if (ev.pick != null) {
          if (!bv._chaPatchedUids) bv._chaPatchedUids = new Set();
          bv._chaPatchedUids.add(ev.pick);
        }
      }
      if (cDef) {
        const baseC = ev.view?.up && cDef.up?.cost != null ? cDef.up.cost : cDef.cost;
        const isFreeByCh4 = Boolean(ev.view?.temp || bv._chaPatchedUids?.has(ev.uid));
        if (!cDef.late && !isFreeByCh4 && typeof baseC === 'number' && baseC >= 2 && ev.view?.cost === 0) {
          bv._chaPendingUsbUid = ev.uid;
        }
      }
    }
    if (Array.isArray(foes)) {
      for (const foe of foes) {
        if (foe?.id === 'react' && foe.alive && !foe.st?.paused) {
          foe.count = (foe.count || 0) + 1;
        }
      }
    }
  } else if ((ev.type === 'cancel' || ev.type === 'busy') && isMe) {
    // Leader `bp` cancel & Hard Mode `free` busy drop increment `playedThisTurn` and return early without `played`.
    if (bv._chaPlaysTurnAt !== snapTurn) {
      bv._chaPlaysTurn = 0;
      bv._chaPlaysTurnAt = snapTurn;
    }
    bv._chaPlaysTurn = (bv._chaPlaysTurn || 0) + 1;
    if (ev.uid == null || ev.uid === bv._chaPendingPlayUid) {
      bv._chaPendingPlayUid = null;
      bv._chaPendingPlayKind = null;
      bv._chaPendingLastAtk = null;
    }
    if (ev.uid == null || ev.uid === bv._chaPendingAtkUid) bv._chaPendingAtkUid = null;
    if (ev.uid == null || ev.uid === bv._chaPendingOrderUid) bv._chaPendingOrderUid = null;
    if (ev.uid == null || ev.uid === bv._chaPendingUsbUid) bv._chaPendingUsbUid = null;
  } else if (ev.type === 'die') {
    if (bv._chaPendingOrderUid != null) {
      bv._chaOrderAgainTurn = snapTurn;
    }
  } else if (ev.type === 'played' && isMe) {
    if (bv._chaPlaysTurnAt !== snapTurn) {
      bv._chaPlaysTurn = 0;
      bv._chaPlaysTurnAt = snapTurn;
    }
    bv._chaPlaysTurn = (bv._chaPlaysTurn || 0) + 1;
    if (ev.uid == null || ev.uid === bv._chaPendingPlayUid) {
      if (bv._chaPendingLastAtk) bv._chaLastAtk = bv._chaPendingLastAtk;
      if (bv._chaPendingPlayKind && Array.isArray(foes)) {
        for (const foe of foes) {
          if (foe?.id === 'reviewer' && foe.alive) {
            if (!foe.last || typeof foe.last !== 'object') foe.last = {};
            foe.last[seat] = bv._chaPendingPlayKind;
          }
        }
      }
      bv._chaPendingPlayUid = null;
      bv._chaPendingPlayKind = null;
      bv._chaPendingLastAtk = null;
    }
    if (ev.uid != null && ev.uid === bv._chaPendingAtkUid) {
      bv._chaKeyed = true;
      bv._chaHitsTurn = (bv._chaHitsTurn || 0) + 1;
      bv._chaPendingAtkUid = null;
    }
    if (ev.uid != null && ev.uid === bv._chaPendingOrderUid) {
      bv._chaPendingOrderUid = null;
    }
    if (ev.uid != null && ev.uid === bv._chaPendingUsbUid) {
      bv._chaUsbUsed = true;
      bv._chaPendingUsbUid = null;
    }
  } else if ((ev.type === 'tab' || ev.type === 'gen') && isMe) {
    bv._chaTabbedTurn = snapTurn;
  } else if (ev.type === 'halt' && isMe) {
    bv._chaHaltedTurn = snapTurn;
  } else if (ev.type === 'quick') {
    if (Array.isArray(ev.who) && ev.who.includes(bv.me) && !bv.down) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const secs = Number(ev.secs) || 1.7;
      bv._chaQuick = {
        id: ev.id,
        kind: ev.kind,
        secs,
        n: Number(ev.n) || 1,
        openedAt: now,
        due: now + secs * 1000,
        win: bv.b?.rule?.run?.quick?.kinds?.ring?.win ?? 0.2,
        lastTapAt: 0,
      };
    }
  } else if (ev.type === 'quickEnd') {
    if ((ev.team || ev.s === bv.me) && bv._chaQuick?.id === ev.id) {
      bv._chaQuick = null;
    }
  } else if (ev.type === 'down' && isMe) {
    bv._chaQuick = null;
  } else if (ev.type === 'wave' && ev.walk && ev.last) {
    bv._chaWaveLast = true;
  } else if (ev.type === 'rescue') {
    bv._chaRescued = true;
  } else if (ev.type === 'phase2') {
    bv._chaWaveLast = false;
  }
};

export const ensureLiveFeedHooked = (bv, CARDS = null) => {
  const live = bv?.live;
  if (!bv?.b?.far || !live || typeof live.feed !== 'function' || live._chaFeedHooked) return;
  live._chaFeedHooked = true;
  const origFeed = live.feed;
  live.feed = function (...args) {
    const log = bv.b?.log;
    if (Array.isArray(log) && log.length) {
      for (const ev of log) {
        if (ev?.foes && typeof bv.b.cast === 'function') {
          try { bv.b.cast(ev.foes); } catch {}
        }
        if (ev && !ev._chaTracked) {
          trackBattleEvent(bv, ev, CARDS);
          try { ev._chaTracked = true; } catch {}
        }
      }
    }
    return origFeed.apply(this, args);
  };
};

export const ensureQuickHooked = bv => {
  const q = bv?.quick;
  if (!q || q._chaHooked || typeof q.open !== 'function') return;
  q._chaHooked = true;
  const origOpen = q.open;
  q.open = function (ev, ...rest) {
    if (ev && Array.isArray(ev.who) && ev.who.includes(bv.me) && !bv.down) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const secs = Number(ev.secs) || 1.7;
      bv._chaQuick = {
        id: ev.id,
        kind: ev.kind,
        secs,
        n: Number(ev.n) || 1,
        openedAt: now,
        due: now + secs * 1000,
        win: bv.b?.rule?.run?.quick?.kinds?.ring?.win ?? 0.2,
        lastTapAt: 0,
      };
    }
    return origOpen.call(this, ev, ...rest);
  };
  if (typeof q.end === 'function') {
    const origEnd = q.end;
    q.end = function (ev, ...rest) {
      if (ev && (ev.team || ev.s === bv.me) && bv._chaQuick?.id === ev.id) {
        bv._chaQuick = null;
      }
      return origEnd.call(this, ev, ...rest);
    };
  }
  if (typeof q.down === 'function') {
    const origDown = q.down;
    q.down = function (...rest) {
      bv._chaQuick = null;
      return origDown.call(this, ...rest);
    };
  }
  if (typeof q.destroy === 'function') {
    const origDestroy = q.destroy;
    q.destroy = function (...rest) {
      bv._chaQuick = null;
      return origDestroy.call(this, ...rest);
    };
  }
};

export function installHooks(H, S) {
  const {
    BattleEngine,
    BattleView,
    World,
    WorldView,
    CARDS,
    SPEEDS,
    ENGINE,
    STATE,
    DARK,
    TOWER,
    hud,
    getWorldRig,
    WORLD_SKY,
    WORLD_ENV,
    citySky,
    setSceneDark,
  } = S;

  const ensureFullLight = (run, world) => {
    if (!isCheatEnabled(H, S, 'infLight') || !run?.dark) return false;
    const changed = run.dark.light !== 100;
    if (changed) run.dark.light = 100;
    if (world) {
      world.lit = true;
      if (!run.dark.slay && (world.reach || 0) < 5) world.reach = 5;
    }
    return changed;
  };

  const applyWorldDarkVisuals = wv => {
    if (!wv?.dark) return;
    const rig = getWorldRig?.();
    if (!rig) return;
    const bright = isCheatEnabled(H, S, 'noDarkness');
    const zone = wv.zone ?? 0;
    if (bright) {
      if (rig.sun && rig.sun0 != null) rig.sun.intensity = rig.sun0;
      if (rig.hemi && rig.hemi0 != null) rig.hemi.intensity = rig.hemi0;
      if (rig.lamp) {
        rig.lamp.distance = 9;
        rig.lamp.intensity = [14, 26, 20, 26, 18, 22, 26][zone] || 22;
      }
      if (rig.torch) rig.torch.intensity = 0;
      for (const p of rig.pools || []) {
        const m = p?.material;
        if (m?.emissive && m.userData?.e0 != null) m.emissiveIntensity = m.userData.e0;
      }
      for (const c of rig.caps || []) {
        if (c?.userData?.c0 && c.color?.copy) c.color.copy(c.userData.c0);
      }
      const scene = wv.stage?.scene;
      if (scene) {
        scene.environmentIntensity = WORLD_ENV?.[zone] ?? 0.9;
        if (wv.loop?.ch && citySky) {
          scene.background = citySky(wv.stage);
        } else if (rig.sky?.setHex) {
          rig.sky.setHex(WORLD_SKY?.[zone] ?? 0x3a4350);
          scene.background = rig.sky;
        }
      }
      wv._chaBright = true;
      wv.touch?.();
    } else if (wv._chaBright) {
      if (rig.sun) rig.sun.intensity = 0;
      if (rig.hemi) rig.hemi.intensity = wv.slay ? 0.22 : 0.06;
      if (rig.lamp) rig.lamp.distance = wv.slay ? 7 : 3;
      for (const p of rig.pools || []) {
        const m = p?.material;
        if (m?.emissive) m.emissiveIntensity = 0;
      }
      for (const c of rig.caps || []) {
        if (c?.userData?.c0 && c.color?.copy) c.color.copy(c.userData.c0).multiplyScalar?.(0.3);
      }
      const scene = wv.stage?.scene;
      if (scene) {
        scene.environmentIntensity = wv.slay ? 0.2 : 0.05;
        if (rig.sky?.setHex) rig.sky.setHex(0x030405);
        if (rig.sky) scene.background = rig.sky;
      }
      wv._chaBright = false;
      wv.touch?.();
    }
  };

  const syncBattleDarkVisuals = bv => {
    if (!setSceneDark || !bv?.stg?.scene) return;
    const ud = bv.stg.scene.userData;
    const bright = isCheatEnabled(H, S, 'noDarkness');
    if (bright && ud?.dark) {
      setSceneDark(bv.stg, false);
    } else if (!bright && bv.run?.dark && !ud?.dark) {
      const aliveFoes =
        typeof bv.b?.alive === 'function'
          ? bv.b.alive()
          : (bv.b?.enemies || []).filter(e => e?.alive);
      const foes = aliveFoes.map(e => bv.foes?.[e.i]).filter(Boolean);
      setSceneDark(bv.stg, true, bv.hero, foes);
    }
  };

  // --- BattleEngine Prototype Hooks ---
  if (BattleEngine?.prototype) {
    const bp = BattleEngine.prototype;

    if (bp.canPlay) {
      const origCanPlay = bp.canPlay;
      bp.canPlay = function (...args) {
        ensureFullLight(this.run);
        return origCanPlay.apply(this, args);
      };
    }

    if (bp.intentView) {
      const origIntentView = bp.intentView;
      bp.intentView = function (...args) {
        ensureFullLight(this.run);
        return origIntentView.apply(this, args);
      };
    }

    if (bp.cost) {
      const origCost = bp.cost;
      bp.cost = function (card) {
        if (isCheatEnabled(H, S, 'infEnergy')) {
          const base = origCost.call(this, card);
          return base === 'X' ? 'X' : 0;
        }
        return origCost.call(this, card);
      };
    }

    if (bp.play) {
      const origPlay = bp.play;
      bp.play = function (...args) {
        ensureFullLight(this.run);
        if (isCheatEnabled(H, S, 'infEnergy')) {
          this.energy = Math.max(this.energy, this.maxEnergy || 3);
        }
        const ok = origPlay.apply(this, args);
        if (ok) {
          ensureFullLight(this.run);
          if (isCheatEnabled(H, S, 'infEnergy')) {
            this.energy = Math.max(this.energy, this.maxEnergy || 3);
          }
        }
        return ok;
      };
    }

    if (bp.outgoing) {
      const origOutgoing = bp.outgoing;
      bp.outgoing = function (dmg) {
        const base = origOutgoing.call(this, dmg);
        if (isOnlineMode(S)) return base;
        if (H.cfg.oneShot) return Math.max(base, 1) * 9999;
        const mul = Number(H.cfg.dmgMult) || 1;
        return mul > 1 ? Math.floor(base * mul) : base;
      };
    }

    if (bp.wound) {
      const origWound = bp.wound;
      bp.wound = function (...args) {
        if (isCheatEnabled(H, S, 'godMode')) return;
        return origWound.apply(this, args);
      };
    }

    if (bp.loseHp) {
      const origLoseHp = bp.loseHp;
      bp.loseHp = function (...args) {
        if (isCheatEnabled(H, S, 'godMode')) return;
        return origLoseHp.apply(this, args);
      };
    }

    if (bp.popups) {
      const origPopups = bp.popups;
      bp.popups = function (...args) {
        if (isCheatEnabled(H, S, 'noPopups')) return;
        return origPopups.apply(this, args);
      };
    }

    if (bp.shake) {
      const origShake = bp.shake;
      bp.shake = function (...args) {
        if (isCheatEnabled(H, S, 'noPopups')) return;
        return origShake.apply(this, args);
      };
    }

    if (bp.add) {
      const origAdd = bp.add;
      bp.add = function (id, ...rest) {
        if (isCheatEnabled(H, S, 'noJunk') && isJunkCard(CARDS, id)) return;
        return origAdd.call(this, id, ...rest);
      };
    }

    if (bp.debt) {
      const origDebt = bp.debt;
      bp.debt = function (...args) {
        if (isCheatEnabled(H, S, 'noJunk')) return;
        return origDebt.apply(this, args);
      };
    }

    if (bp.babble) {
      const origBabble = bp.babble;
      bp.babble = function (...args) {
        if (isCheatEnabled(H, S, 'noJunk')) return;
        return origBabble.apply(this, args);
      };
    }

    if (bp.crave) {
      const origCrave = bp.crave;
      bp.crave = function (...args) {
        if (isCheatEnabled(H, S, 'noJunk')) return;
        return origCrave.apply(this, args);
      };
    }

    if (bp.sink) {
      const origSink = bp.sink;
      bp.sink = function (pct) {
        if (isOnlineMode(S)) return origSink.call(this, pct);
        if (H.cfg.oneShot) {
          if (this.flags?.val) this.flags.val.coup = true;
          return origSink.call(this, Math.max(pct || 0, 1000));
        }
        const mul = Number(H.cfg.dmgMult) || 1;
        return origSink.call(this, mul > 1 ? Math.floor((pct || 0) * mul) : pct);
      };
    }
  }

  // --- Visual FX Hooks (3D Engine & BattleView) ---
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

    // --- V19 Tower Defense Solo Simulation Frame Hook (`godMode`, `infEnergy`, `freezeFoes`, `speedMult`) ---
    if (!ENGINE._chaOnFrameHooked) {
      const desc = Object.getOwnPropertyDescriptor(ENGINE, 'onframe');
      if (!desc || desc.configurable) {
        ENGINE._chaOnFrameHooked = true;
        let rawOnFrame = ENGINE.onframe ?? null;
        const applyTdPre = td => {
          if (!td || td.over) return;
          if (H.cfg.godMode) {
            if (td.p) {
              td.p.down = 0;
              if (td.p.max > 0) td.p.hp = Math.max(td.p.hp, td.p.max);
            }
            if (td.home && td.home.max > 0) td.home.hp = Math.max(td.home.hp, td.home.max);
            if (Array.isArray(td.builds)) {
              for (const b of td.builds) {
                if (!b) continue;
                if (b.stun > 0) b.stun = 0;
                if (b.held) b.held = 0;
                if (b.max > 0 && b.hp < b.max) b.hp = b.max;
              }
            }
          }
          if (H.cfg.infEnergy && td.p) {
            if (td.p.st) td.p.st.free = 1;
            const maxE = 6 + (td.p.packs?.includes('psu') ? 1 : 0);
            td.p.energy = Math.max(td.p.energy || 0, maxE);
          }
          if (H.cfg.freezeFoes && Array.isArray(td.foes)) {
            for (const f of td.foes) {
              if (f && !f.dead && !(f.ally > 0) && f.id !== 'mate') {
                f.stop = Math.max(f.stop || 0, 0.25);
              }
            }
          }
        };
        const wrapOnFrame = fn => {
          if (typeof fn !== 'function') return fn;
          return function (t, dt, ...rest) {
            if (STATE?.run?.side === 'tower' && !isOnlineMode(S)) {
              const td = TOWER?.now?.s;
              applyTdPre(td);
              const sp = Math.max(0.5, Math.min(5, Number(H.cfg.speedMult) || 1));
              const effDt = sp !== 1 ? Math.min(0.26, dt * sp) : dt;
              const res = fn.call(this, t, effDt, ...rest);
              if (td && !td.over) {
                if (H.cfg.infEnergy && td.p) {
                  if (td.p.st) td.p.st.free = 1;
                  const maxE = 6 + (td.p.packs?.includes('psu') ? 1 : 0);
                  td.p.energy = Math.max(td.p.energy || 0, maxE);
                }
                if (H.cfg.godMode && td.home && td.home.max > 0) {
                  td.home.hp = Math.max(td.home.hp, td.home.max);
                }
              }
              return res;
            }
            return fn.call(this, t, dt, ...rest);
          };
        };
        let wrappedOnFrame = wrapOnFrame(rawOnFrame);
        Object.defineProperty(ENGINE, 'onframe', {
          configurable: true,
          enumerable: true,
          get() { return wrappedOnFrame; },
          set(fn) {
            rawOnFrame = fn;
            wrappedOnFrame = wrapOnFrame(fn);
          },
        });
      }
    }
  }

  // V19 Tower Defense patched damage callbacks (`BX`/`zX` God Mode, `FX` OneShot / Damage Mult / ally protection)
  H._tdGod = () => isCheatEnabled(H, S, 'godMode');
  H._tdDmg = (_td, foe, dmg) => {
    if (isOnlineMode(S) || !foe) return dmg;
    if (foe.ally > 0 || foe.id === 'mate') return H.cfg.godMode ? -1 : dmg;
    if (H.cfg.oneShot) {
      foe.iron = 0;
      return Math.max(dmg || 1, (foe.hp || 1) * 10 + 9999);
    }
    const mul = Number(H.cfg.dmgMult) || 1;
    return mul > 1 ? dmg * mul : dmg;
  };
  if (BattleView?.prototype?.red) {
    const origRed = BattleView.prototype.red;
    BattleView.prototype.red = function (v) {
      if (H.cfg.noVisualFx) return;
      return origRed.call(this, v);
    };
  }
  const ensureSubShowHooked = bv => {
    if (!bv?.b?.far) return;
    const proto = Object.getPrototypeOf(bv);
    if (!proto || proto === BattleView?.prototype || proto._chaShowHooked || typeof proto.show !== 'function') return;
    const origSubShow = proto.show;
    proto._chaShowHooked = true;
    proto.show = function (ev, ...rest) {
      if (ev && !ev._chaTracked) {
        trackBattleEvent(this, ev, CARDS);
        try { ev._chaTracked = true; } catch {}
      }
      return origSubShow.call(this, ev, ...rest);
    };
  };

  if (BattleView?.prototype?.render) {
    const origRender = BattleView.prototype.render;
    BattleView.prototype.render = function (...args) {
      ensureSubShowHooked(this);
      ensureLiveFeedHooked(this, CARDS);
      ensureQuickHooked(this);
      const res = origRender.apply(this, args);
      syncBattleDarkVisuals(this);
      return res;
    };
  }
  if (BattleView?.prototype?.pump) {
    const origPump = BattleView.prototype.pump;
    BattleView.prototype.pump = function (...args) {
      ensureSubShowHooked(this);
      ensureLiveFeedHooked(this, CARDS);
      ensureQuickHooked(this);
      return origPump.apply(this, args);
    };
  }
  if (BattleView?.prototype?.show) {
    const origShow = BattleView.prototype.show;
    BattleView.prototype.show = function (ev, ...rest) {
      if (ev && !ev._chaTracked) {
        trackBattleEvent(this, ev, CARDS);
      }
      return origShow.call(this, ev, ...rest);
    };
  }

  // --- Dark Mode Infinite Flashlight & Fullbright Hooks ---
  if (DARK && typeof DARK.hooks === 'function') {
    const origDarkHooks = DARK.hooks;
    DARK.hooks = function (...args) {
      const out = origDarkHooks.apply(this, args);
      if (out && typeof out.step === 'function') {
        const origStep = out.step;
        out.step = function (...sArgs) {
          if (isCheatEnabled(H, S, 'infLight') && STATE?.run?.dark) {
            ensureFullLight(STATE.run, STATE.world);
            return false;
          }
          return origStep.apply(this, sArgs);
        };
      }
      if (out && typeof out.dig === 'function') {
        const origDig = out.dig;
        out.dig = function (...dArgs) {
          if (isCheatEnabled(H, S, 'infLight') && STATE?.run?.dark) {
            ensureFullLight(STATE.run, STATE.world);
            return;
          }
          return origDig.apply(this, dArgs);
        };
      }
      return out;
    };
  }

  if (WorldView?.prototype) {
    const wvp = WorldView.prototype;
    if (wvp.shock) {
      const origShock = wvp.shock;
      wvp.shock = function (...args) {
        if (isCheatEnabled(H, S, 'godMode')) return;
        return origShock.apply(this, args);
      };
    }
    if (wvp.tick) {
      const origTick = wvp.tick;
      wvp.tick = function (...args) {
        // Protect run.hp during Ch4 Mecha real-time boss (`this.mech.tick` directly deducts `ceil(maxHp/6)`)
        if (this.mech && this.run && isCheatEnabled(H, S, 'godMode')) {
          const origHp = this.run.hp;
          const safeFloor = Math.ceil((this.run.maxHp || 60) / 6) + 1;
          if (origHp > 0 && this.run.hp <= safeFloor) this.run.hp = safeFloor + 1;
          const res = origTick.apply(this, args);
          if (this.run.hp !== origHp) {
            this.run.hp = Math.max(origHp, this.run.hp);
            try { hud?.(); } catch {}
          }
          return res;
        }
        return origTick.apply(this, args);
      };
    }
    if (wvp.lightAt) {
      const origLightAt = wvp.lightAt;
      wvp.lightAt = function (...args) {
        if (isCheatEnabled(H, S, 'noDarkness')) return 1;
        return origLightAt.apply(this, args);
      };
    }
    if (wvp.nightEnv) {
      const origNightEnv = wvp.nightEnv;
      wvp.nightEnv = function (...args) {
        if (isCheatEnabled(H, S, 'noDarkness')) return WORLD_ENV?.[this.zone] ?? 0.9;
        return origNightEnv.apply(this, args);
      };
    }
    if (wvp.mount) {
      const origMount = wvp.mount;
      wvp.mount = async function (...args) {
        const res = await origMount.apply(this, args);
        this._chaBright = false;
        if (ensureFullLight(this.run, this.w)) hud?.();
        if (isCheatEnabled(H, S, 'noDarkness') && this.dark) applyWorldDarkVisuals(this);
        return res;
      };
    }
    if (wvp.torchTick) {
      const origTorchTick = wvp.torchTick;
      wvp.torchTick = function (e, t) {
        if (ensureFullLight(this.run, this.w)) hud?.();
        const res = origTorchTick.call(this, e, t);
        if (isCheatEnabled(H, S, 'noDarkness')) {
          if (!this._chaBright) applyWorldDarkVisuals(this);
          const rig = getWorldRig?.();
          if (rig) {
            if (rig.torch) rig.torch.intensity = 0;
            if (rig.lamp) {
              rig.lamp.distance = 9;
              rig.lamp.intensity = [14, 26, 20, 26, 18, 22, 26][this.zone] || 22;
              if (rig.lamp.position) rig.lamp.position.y = 3.2;
            }
            if (!this.loop?.ch && rig.sky?.setHex) {
              rig.sky.setHex(WORLD_SKY?.[this.zone] ?? 0x3a4350);
            }
          }
        } else if (this._chaBright) {
          applyWorldDarkVisuals(this);
        }
        return res;
      };
    }
  }

  // --- Overworld Freeze Foes / No Aggro ---
  if (World?.prototype?.foesMove) {
    const origFoesMove = World.prototype.foesMove;
    World.prototype.foesMove = function (evts) {
      if (isCheatEnabled(H, S, 'freezeFoes')) return null;
      return origFoesMove.call(this, evts);
    };
  }

  const syncDarkMode = () => {
    if (ensureFullLight(STATE?.run, STATE?.world)) {
      STATE?.world?.look?.();
      hud?.(STATE?.bv?.b);
    }
    if (STATE?.wv) {
      applyWorldDarkVisuals(STATE.wv);
    }
    if (STATE?.bv) {
      syncBattleDarkVisuals(STATE.bv);
      if (STATE.bv.b && !STATE.bv.b.over) {
        try { STATE.bv.render(STATE.bv.b.snap()); } catch {}
      }
    }
  };

  const applySpeed = mult => {
    if (!SPEEDS) return;
    const sp = isOnlineMode(S) ? 1 : Math.max(0.5, Math.min(5, Number(mult) || 1));
    SPEEDS[0] = sp;
    if (SPEEDS.length > 1) SPEEDS[1] = 1.8 * sp;
  };
  applySpeed(H.cfg.speedMult);

  return { applySpeed, syncDarkMode };
}
