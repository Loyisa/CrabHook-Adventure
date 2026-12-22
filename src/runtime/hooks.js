// Prototype hooks on BattleEngine, 3D Engine FX, BattleView, World, and speed multiplier.

export function isJunkCard(CARDS, id) {
  const def = CARDS?.[id];
  return !!(def && (def.school === 'junk' || def.rarity === 'junk' || def.type === 'junk'));
}

export function installHooks(H, S) {
  const { BattleEngine, BattleView, World, CARDS, SPEEDS, ENGINE } = S;

  // --- BattleEngine Prototype Hooks ---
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
      bp.wound = function (...args) {
        if (H.cfg.godMode) return;
        return origWound.apply(this, args);
      };
    }

    if (bp.loseHp) {
      const origLoseHp = bp.loseHp;
      bp.loseHp = function (...args) {
        if (H.cfg.godMode) return;
        return origLoseHp.apply(this, args);
      };
    }

    if (bp.popups) {
      const origPopups = bp.popups;
      bp.popups = function (...args) {
        if (H.cfg.noPopups) return;
        return origPopups.apply(this, args);
      };
    }

    if (bp.add) {
      const origAdd = bp.add;
      bp.add = function (id, ...rest) {
        if (H.cfg.noJunk && isJunkCard(CARDS, id)) return;
        return origAdd.call(this, id, ...rest);
      };
    }

    if (bp.debt) {
      const origDebt = bp.debt;
      bp.debt = function (...args) {
        if (H.cfg.noJunk) return;
        return origDebt.apply(this, args);
      };
    }

    if (bp.babble) {
      const origBabble = bp.babble;
      bp.babble = function (...args) {
        if (H.cfg.noJunk) return;
        return origBabble.apply(this, args);
      };
    }

    if (bp.sink) {
      const origSink = bp.sink;
      bp.sink = function (pct) {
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
  }
  if (BattleView?.prototype?.red) {
    const origRed = BattleView.prototype.red;
    BattleView.prototype.red = function (v) {
      if (H.cfg.noVisualFx) return;
      return origRed.call(this, v);
    };
  }

  // --- Overworld Freeze Foes / No Aggro ---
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

  return { applySpeed };
}
