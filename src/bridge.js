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

  H._bind({
    applySpeed,

    async resumeRun(mode) {
      const key = mode === 'loop' ? (KEY_LOOP || 'crab-loop') : (KEY_SAVE || 'crab-save');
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
      } catch {}
      location.reload();
    },

    resetMetaSave() {
      if (META) {
        META.seen.length = 0;
        META.achieved.length = 0;
        META.wins = 0;
        delete META.loop;
      }
      try { localStorage.removeItem(KEY_META || 'crab-meta'); } catch {}
      saveMeta?.();
    },
  });
}
