// Thin local multi-card combination planner (Phase 2 extension plugged into `PLANNERS`).
// Solves deterministic 2-4 card sequences that single-card scoring + DAG cannot see:
//   1. `planMultiCardLethal`: exact multi-card full-battle kill (energy + amp/vuln/lever + `op_order` 0E bounce + `op_tempo` + dyn scalers)
//   2. `planThresholdInterrupt`: unified multi-card interrupt for `lunge`, `sniper`, `mysql`, `tsla`, `hotlist`, `indie`/`spcx` (incl. safe Ch3 lever & flash debt)
//   3. `planEnergyBudget`: exact mixed-cost pure-attack energy packer (incl. `flash` loan reserve & `rule_save`)
// Reuses core `estimateCardDamage` & `computeSelfHpCosts` directly — zero simulation drift, <0.2ms bounded search.

import { enemyKind, normCardId, stripsBlock, cracksShellInstant } from '../../cards/meta.js';
import { computeSelfHpCosts } from '../core/survival.js';

const CONDITIONAL_ENERGY = new Set(['later', 'dk_shutdown', 'dk_nap', 'ds_upper', 'op_last', 'nt_offline', 'bl_skip']);
const ORDER_SENSITIVE_ATTACKS = new Set(['fork_army', 'op_chain', 'op_breath', 'op_pop', 'op_back', 'op_order', 'op_rush', 'op_last', 'drop', 'raii', 'bench', 'st_halving', 't_slam', 't_switch', 'nt_term', 'rv_hook', 'rv_unpack']);
const MAX_LETHAL_DEPTH = 4;
const MAX_LETHAL_NODES = 120;
const MAX_INT_DEPTH = 3;
const MAX_INT_NODES = 80;
const MAX_POOL_SIZE = 8;

function isLethalSafeEnemy(e) {
  return !(
    e.def?.ultra ||
    e.id === 'deepfake' ||
    e.id === 'deepfake_x' ||
    e.id === 'bargain' ||
    (e.id === 'ceo' && (e.st?.oa || 0) > 0) ||
    (e.id === 'uturn' && (e.st?.flip || 0) > 0)
  );
}

function isOpsBossOrElite(e) {
  return Boolean(
    e &&
      (e.def?.boss ||
        e.def?.elite ||
        e.id === 'captain' ||
        e.id === 'faith' ||
        e.id === 'lawyer' ||
        e.id === 'purge' ||
        e.id === 'gun_purge')
  );
}

function makeSimBattle(b, state, init) {
  const simB = Object.create(b);
  simB.energy = state.energy;
  simB.lever = state.lever;
  simB.playedThisTurn = state.playedThisTurn;
  simB.exhaust = { length: init.exhaustLen + state.exhaustDelta };
  simB.player = {
    ...(b.player || {}),
    hp: state.playerHp,
    block: state.playerBlock,
    st: {
      ...(b.player?.st || {}),
      focus: state.focus,
      macro: state.macro,
      four: state.four,
      pride: state.pride,
      weak: state.weak,
      craft: state.craft,
      liq: state.liq,
      blame: state.blame,
      rooted: state.rooted,
    },
  };
  simB.flags = {
    ...(b.flags || {}),
    hits: state.hitsThisTurn,
    keyed: state.keyed,
    levered: state.levered,
  };
  simB.alive = () => state.enemies.filter(se => se.hp > 0).map(se => se.view);

  const fourReadyNow = Boolean(state.four && state.hitsThisTurn + 1 === state.four);
  const keyActiveNow = Boolean(init.hasKeyboard && !state.keyed);
  const unchanged =
    state.pride === init.pride &&
    state.craft === init.craft &&
    state.liq === init.liq &&
    state.focus === init.focus &&
    state.weak === init.weak &&
    fourReadyNow === init.fourReady &&
    keyActiveNow === init.keyActive;

  if (unchanged) {
    simB.outgoing = dmg => b.outgoing(dmg);
  } else if (b.far) {
    simB.outgoing = dmg => {
      let v =
        (Number(dmg) || 0) +
        state.pride +
        state.craft +
        state.liq +
        (b.player?.st?.boost || 0) +
        (b.run?.cls === 'ferris' ? 2 : 0);
      if (keyActiveNow) v += 8;
      if (b.rule?.mine) v *= b.rule.mine;
      if (state.focus) v *= 2;
      if (state.weak) v *= 0.75;
      if (fourReadyNow) v *= 3;
      return Math.max(0, Math.floor(v));
    };
  } else if (Object.prototype.hasOwnProperty.call(b, 'outgoing')) {
    // Handle closure-bound custom `b.outgoing` overrides safely by applying exact delta
    simB.outgoing = dmg => {
      const flatDelta =
        (state.pride - init.pride) +
        (state.craft - init.craft) +
        (state.liq - init.liq) +
        (keyActiveNow === init.keyActive ? 0 : keyActiveNow ? 8 : -8);
      let v = b.outgoing((Number(dmg) || 0) + flatDelta);
      if (state.focus && !init.focus) v *= 2;
      else if (!state.focus && init.focus) v /= 2;
      if (state.weak && !init.weak) v *= 0.75;
      else if (!state.weak && init.weak) v /= 0.75;
      if (fourReadyNow && !init.fourReady) v *= 3;
      else if (!fourReadyNow && init.fourReady) v /= 3;
      return Math.max(0, Math.floor(v));
    };
  }
  return simB;
}

function getSimStats(b, entry, state, init) {
  const { def, baseStats } = entry;
  let out = baseStats;
  const cloneIfNeeded = () => { if (out === baseStats) out = { ...baseStats }; };

  if (def.id === 'drop' && state.exhaustDelta > 0) {
    cloneIfNeeded();
    out.dmg = (out.dmg || 0) + (out.per || 4) * state.exhaustDelta;
  } else if (def.id === 'raii' && state.exhaustDelta > 0) {
    cloneIfNeeded();
    out.block = (out.block || 0) + (out.per || 3) * state.exhaustDelta;
  } else if (def.id === 'fork_army' && state.playedThisTurn !== init.playedThisTurn) {
    cloneIfNeeded();
    out.times = state.playedThisTurn + 1;
  } else if (def.id === 'nt_term' && state.playedThisTurn !== init.playedThisTurn) {
    cloneIfNeeded();
    out.times = state.playedThisTurn + 1;
  } else if (def.id === 'op_chain' && state.hitsThisTurn !== init.hitsThisTurn) {
    cloneIfNeeded();
    out.times = 1 + state.hitsThisTurn;
  } else if (def.id === 'op_breath' && state.playedThisTurn !== init.playedThisTurn) {
    cloneIfNeeded();
    out.dmg = (out.dmg || 0) + (out.per || 6) * (state.playedThisTurn - init.playedThisTurn);
  } else if (def.id === 'op_dip' && state.playerHp !== init.playerHp) {
    const per = out.per || 4;
    const delta =
      Math.floor(Math.max(0, init.playerMaxHp - state.playerHp) / per) -
      Math.floor(Math.max(0, init.playerMaxHp - init.playerHp) / per);
    if (delta !== 0) {
      cloneIfNeeded();
      out.dmg = Math.max(0, (out.dmg || 0) + delta);
    }
  } else if (def.id === 'st_dip' && state.playerHp !== init.playerHp) {
    const delta =
      Math.floor(Math.max(0, init.playerMaxHp - state.playerHp) / 5) -
      Math.floor(Math.max(0, init.playerMaxHp - init.playerHp) / 5);
    if (delta !== 0) {
      cloneIfNeeded();
      out.dmg = Math.max(0, (out.dmg || 0) + delta);
    }
  } else if (def.id === 'lq_run' && state.liq !== init.liq) {
    const delta = Math.max(0, state.liq) - Math.max(0, init.liq);
    if (delta !== 0) {
      cloneIfNeeded();
      out.dmg = Math.max(0, (out.dmg || 0) + (out.per || 3) * delta);
    }
  } else if (def.id === 'hand_refactor' && state.craft !== init.craft) {
    cloneIfNeeded();
    out.dmg = Math.max(0, (out.dmg || 0) + (out.per || 3) * (state.craft - init.craft));
  } else if (def.id === 'hand_kata' && (state.craft >= 3) !== (init.craft >= 3)) {
    cloneIfNeeded();
    out.times = Math.max(1, (out.times || 2) + (state.craft >= 3 ? 1 : -1));
  } else if (def.id === 'd_select' && state.handLen !== init.handLen) {
    cloneIfNeeded();
    out.times = Math.max(1, state.handLen - 1);
  } else if ((def.id === 't_slam' || def.id === 't_switch') && state.playerBlock !== init.playerBlock) {
    cloneIfNeeded();
    out.dmg = state.playerBlock;
  }
  if (b.ch3 && (def.type === 'attack' || def.type === 'skill')) {
    if (state.lever !== init.lever) {
      cloneIfNeeded();
      const ratio = (1 + state.lever) / (1 + init.lever);
      if (out.dmg != null) out.dmg = Math.round(out.dmg * ratio);
      if (out.block != null) out.block = Math.round(out.block * ratio);
    }
    if (state.liq !== init.liq && out.block != null && out.block > 0) {
      cloneIfNeeded();
      out.block = Math.max(0, out.block + (state.liq - init.liq));
    }
  }
  return out;
}

function getSimCardRawCost(entry, state, init) {
  let c = entry.usesUsb ? entry.preUsbCost : entry.baseCostNum;
  if (entry.hasN2) c += state.playedThisTurn - init.playedThisTurn;
  if (entry.def.type === 'attack') {
    const flawsNow = init.flawCount + (state.weak && !init.weak ? 1 : 0);
    const activeRunsNow = flawsNow > 1 ? state.runs : 0;
    const activeRunsInit = init.runsActive ? init.runs : 0;
    if (activeRunsNow !== activeRunsInit) c -= activeRunsNow - activeRunsInit;
  }
  return Math.max(0, c);
}

function getSimCardCost(b, entry, state, init) {
  if (state.allFree || state.freeOrderPoolIdx === entry._poolIdx) return 0;
  if (entry.rawCost === 'X') return state.energy > 0 ? state.energy : Infinity;
  const c = getSimCardRawCost(entry, state, init);
  // `late: true` cards (`nt_release`) return early in `BattleEngine.cost()` BEFORE checking `usb`!
  if (!entry.def.late && init.hasUsb && !state.usbUsed && c >= 2) return 0;
  return c;
}

function buildEnemySnap(b, helpers, e) {
  const snap = {
    ref: e,
    idx: e.i,
    hp: e.hp,
    block: e.block || 0,
    shell: e.st?.shell || 0,
    vuln: e.st?.vuln || 0,
    weak: e.st?.weak || 0,
    confuse: e.st?.confuse || 0,
    riir: e.st?.riir || 0,
    pride: e.st?.pride || 0,
    peg: e.st?.peg || 0,
    queue4: e.st?.queue4 || 0,
    slim: Boolean(e.slim),
    naked: Boolean(e.naked),
    lunge: e.st?.lunge || 0,
    sniperTook: e.took || 0,
    mysqlScan: e.scan ?? 0,
    tslaBrakes: e.st?.brakes || 0,
    hotlistHurt: e.hurt || 0,
    gradleHeat: e.heat || 0,
    gradleBuild: e.st?.build || 0,
    stunned: false,
    revives: helpers.willEnemyRevive(b, e),
    view: null,
  };
  snap.view = {
    ...e,
    hp: snap.hp,
    block: snap.block,
    slim: snap.slim,
    naked: snap.naked,
    alive: snap.hp > 0,
    st: { ...(e.st || {}), vuln: snap.vuln, weak: snap.weak, confuse: snap.confuse, shell: snap.shell, riir: snap.riir, pride: snap.pride, peg: snap.peg, queue4: snap.queue4 },
  };
  return snap;
}

function cloneEnemySnap(se) {
  const c = { ...se, view: null };
  c.view = {
    ...se.ref,
    hp: c.hp,
    block: c.block,
    slim: c.slim,
    naked: c.naked,
    alive: c.hp > 0,
    st: { ...(se.ref.st || {}), vuln: c.vuln, weak: c.weak, confuse: c.confuse, shell: c.shell, riir: c.riir, pride: c.pride, peg: c.peg, queue4: c.queue4 },
  };
  return c;
}

function refreshView(se) {
  se.view.hp = se.hp;
  se.view.block = se.block;
  se.view.slim = se.slim;
  se.view.naked = se.naked;
  se.view.alive = se.hp > 0;
  se.view.st.vuln = se.vuln;
  se.view.st.weak = se.weak;
  se.view.st.confuse = se.confuse;
  se.view.st.shell = se.shell;
  se.view.st.riir = se.riir;
  se.view.st.pride = se.pride;
  se.view.st.peg = se.peg;
  se.view.st.queue4 = se.queue4;
}

function allEnemiesDead(state, isPurgeBoss) {
  const living = state.enemies.filter(se => se.hp > 0);
  if (!living.length) return true;
  if (!isPurgeBoss && state.enemies.some(se => !se.ref.def?.minion) && living.every(se => se.ref.def?.minion)) {
    return true;
  }
  return false;
}

function buildActionPool(H, S, helpers, b, alive, ctx, wantBlockForSlam) {
  const { CARDS } = S;
  const pool = [];
  for (let handIdx = 0; handIdx < b.hand.length; handIdx++) {
    const card = b.hand[handIdx];
    if (!card || card.urge != null || card.neg || helpers.isCardLocked(b, card)) continue;
    const def = CARDS[card.id];
    if (!def || def.pick || def.fake || def.trade || def.type === 'junk' || def.kw?.includes('unplayable')) continue;
    if (card.bugs?.includes('json')) continue;
    const baseId = def.pic || def.id;
    const normId = normCardId(def.id);
    if (baseId === 'ub' || def.id === 'x_reset' || def.id === 'd_rm') continue;
    if (normId === 'dk_reboot') continue;
    if (def.id === 'gc' && ctx.junkCount <= 0) continue;
    if (def.id === 'x_ship' && ctx.handJunkCount <= 0) continue;
    if (def.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) continue;
    if (def.id === 'x_short' && (b.hand.length > 3 || b.player?.st?.focus)) continue;
    if (def.id === 'op_focus' && b.player?.st?.focus) continue;
    if (def.id === 'op_twin' && b.player?.st?.macro) continue;
    if (def.id === 'op_pain' && (H.cfg.godMode || ctx.ops?.opPainCapped)) continue;
    if (def.id === 'op_four' && (b.player?.st?.four || 9) <= (card.up && def.up?.v != null ? def.up.v : (def.n?.v || 4))) continue;
    if (def.id === 'op_both' && !H.cfg.godMode && !ctx.isLastStand && ctx.playerHp < 6) continue;
    if (def.rarity === 'short' && def.id !== 's_plug') continue;
    // Skip non-deterministic multi-target random attacks when >1 enemy alive
    if ((def.target === 'random' || def.id === 'ds_chan') && alive.length > 1) continue;

    const rawCost = b.cost(card);
    if (def.cost === 'X' && rawCost !== 'X') continue;
    const baseStats = helpers.getCardStats(b, card, def);
    const defBaseCost = card.up && def.up?.cost != null ? def.up.cost : def.cost;
    const baseCostNum = rawCost === 'X' ? Math.max(1, b.energy) : (Number(rawCost) || 0);
    const flawsInit = ctx.ch1Hard?.playerFlawCount || 0;
    const runsInit = flawsInit > 1 ? (b.player?.st?.runs || 0) : 0;
    const preUsbCalc =
      typeof defBaseCost === 'number'
        ? Math.max(
            0,
            defBaseCost -
              (card.disc || 0) +
              (card.fat || 0) +
              (card.bugs?.includes('n2') ? (b.playedThisTurn || 0) : 0) -
              (def.type === 'attack' ? runsInit : 0)
          )
        : baseCostNum;
    const usesUsb = Boolean(b.has?.('usb') && !b.flags?.usb && !card.free && !def.late && rawCost !== 'X' && baseCostNum === 0 && preUsbCalc >= 2);
    const preUsbCost = usesUsb ? preUsbCalc : baseCostNum;

    const immediateEn = CONDITIONAL_ENERGY.has(normId) ? 0 : (baseStats.en || baseStats.e || 0);
    const isAttack = def.type === 'attack' || baseStats.dmg != null || baseId === 'bench';
    const isEnergy =
      immediateEn > baseCostNum ||
      def.id === 'ds_price' ||
      def.id === 'op_tempo' ||
      (def.id === 'x_runs' && flawsInit > 1 && !(b.player?.st?.runs > 0)) ||
      normId === 'dk_generator';
    const isAmp = Boolean(
      (baseStats.vuln || 0) > 0 ||
        (baseStats.craft || 0) > 0 ||
        def.id === 'x_mock' ||
        def.id === 'ds_r1' ||
        def.id === 'op_focus' ||
        def.id === 'x_short' ||
        def.id === 'macro' ||
        def.id === 'op_twin' ||
        def.id === 'op_four' ||
        def.id === 'op_pain' ||
        (def.id === 'op_reap' && ctx.playerHp < ctx.playerMaxHp) ||
        def.id === 'd_btw' ||
        def.id === 'x_readme' ||
        def.id === 'lq_add' ||
        (def.id === 'lq_51' && (ctx.ch3?.totalEnemyPride || 0) > 0) ||
        def.id === 'x_blame' ||
        (def.id === 'ad_root' && !b.player?.st?.rooted && alive.some(e => (e.block || 0) > 0 || (e.st?.shell || 0) > 0)) ||
        (((baseStats.confuse || baseStats.conf || 0) > 0) && b.hand.some(x => x.id === 'inj_jail')) ||
        ((baseStats.weak || 0) > 0 && b.hand.some(x => x.id === 'p_suite'))
    );
    const isSlamBlock = Boolean(
      wantBlockForSlam &&
        !isAttack &&
        ((baseStats.block || 0) > 0 || (baseStats.tb || 0) > 0 || def.id === 't_double')
    );

    if (!isAttack && !isEnergy && !isAmp && !isSlamBlock) continue;

    // Static priority for branch ordering (enablers & energy first -> heavy / 0E attacks -> cheap attacks)
    let prio = 0;
    if (def.id === 'ds_price') prio = 120;
    else if (def.id === 'op_tempo') prio = 92;
    else if (isEnergy) prio = 110 + immediateEn * 5;
    else if (isAmp && !isAttack) prio = 95;
    else if (isAmp && isAttack) prio = 85;
    else if (isSlamBlock) prio = 80;
    else prio = 40 + (baseStats.dmg || 0) * (baseStats.times || 1) + (baseCostNum === 0 ? 18 : 0) + (def.id === 'op_order' && !b.flags?.again ? 24 : 0);

    pool.push({
      card,
      def,
      baseId,
      normId,
      baseStats,
      rawCost,
      baseCostNum,
      defBaseCost,
      usesUsb,
      preUsbCost,
      immediateEn,
      isAttack,
      isEnergy,
      isAmp,
      isSlamBlock,
      hasN2: Boolean(card.bugs?.includes('n2')),
      hasHalt: Boolean(card.bugs?.includes('halt')),
      hasLimit: Boolean(card.bugs?.includes('limit')),
      isWear: baseStats.wear != null,
      isExhaust: Boolean(def.kw?.includes('move') || def.kw?.includes('exhaust') || card.temp),
      prio,
    });
  }
  pool.sort((a, c) => c.prio - a.prio);
  return pool.slice(0, MAX_POOL_SIZE);
}

function simulateStep(H, helpers, b, ctx, state, init, entry, targetLocalIdx, { forbidReviveKill = false } = {}) {
  const { card, def, baseId, normId } = entry;
  if (state.halted) return null;

  // Guard mid-combo `leader.bp` cancel: if this play lands on the active breakpoint slot, it would be cancelled for 0 effect!
  const activeLeader = state.enemies.find(se => se.hp > 0 && se.ref.id === 'leader' && (se.ref.st?.bp || 0) > 0);
  if (activeLeader) {
    const bpSeat = init.seatKey;
    const hitBpObj = activeLeader.ref.hitBp;
    const alreadyTripped = Boolean(
      typeof hitBpObj === 'object' && hitBpObj !== null ? hitBpObj[bpSeat] : hitBpObj
    );
    if (!alreadyTripped && state.playedThisTurn + 1 === activeLeader.ref.st.bp) return null;
  }

  const cost = getSimCardCost(b, entry, state, init);
  if (cost > state.energy) return null;
  if (entry.rawCost === 'X' && state.energy <= 0) return null;
  if (def.id === 'op_tempo' && state.hitsThisTurn <= 0) return null;
  if (def.id === 'x_short' && (state.handLen > 3 || state.focus)) return null;
  if ((def.id === 't_slam' || def.id === 't_switch' || def.id === 't_double') && state.playerBlock <= 0) return null;

  const stats = getSimStats(b, entry, state, init);
  const darkActive = Boolean(b.run?.dark && !b.run.dark.slay);
  const lightCost = darkActive ? (stats.light || 0) : 0;
  if (lightCost > state.light) return null;

  const targetSe = targetLocalIdx >= 0 ? state.enemies[targetLocalIdx] : null;
  if (def.target === 'enemy') {
    if (!targetSe || targetSe.hp <= 0) return null;
    const directRawTarget = Boolean(
      normId === 'ad_flash' ||
        def.id === 'st_halving' ||
        (def.id === 'ad_uninstall' && targetSe.ref.def?.minion) ||
        (def.id === 'rv_key' && !targetSe.ref.def?.boss && targetSe.hp <= (targetSe.ref.maxHp || targetSe.hp) * 0.3 && targetSe.shell <= 0)
    );
    if (!directRawTarget && helpers.canMissTarget(def, targetSe.view)) return null;
    if (def.id === 'bench' && targetSe.riir <= 0) return null;
  }
  if (normId === 'dk_highbeam' && !state.enemies.some(se => se.hp > 0 && se.vuln > 0)) return null;

  const simB = makeSimBattle(b, state, init);
  const nextEnemies = state.enemies.map(cloneEnemySnap);
  const nextTarget = targetLocalIdx >= 0 ? nextEnemies[targetLocalIdx] : null;

  // Self-HP costs (reuse core `computeSelfHpCosts` verbatim!)
  const simCtxForSelf = {
    playerHp: state.playerHp,
    playerGold: ctx.playerGold,
    conflictCount: ctx.conflictCount,
    ch2: ctx.ch2,
  };
  const selfCosts = computeSelfHpCosts(simB, simCtxForSelf, {
    card,
    def,
    baseId,
    stats,
    bugs: card.bugs || [],
  });
  if (!H.cfg.godMode && !ctx.isLastStand && selfCosts.preDamageSelfHp > 0 && state.playerHp <= selfCosts.preDamageSelfHp) {
    return null;
  }
  if (!H.cfg.godMode && !ctx.isLastStand && baseId === 'unwrap' && state.playerHp <= selfCosts.selfHpCost) {
    return null;
  }

  let nextHp = state.playerHp - selfCosts.preDamageSelfHp;
  let nextBlock = state.playerBlock;
  let nextEnergy = state.energy - cost + entry.immediateEn + (def.id === 'op_tempo' ? state.hitsThisTurn : 0);
  let nextLight = state.light - lightCost + (normId === 'dk_generator' ? 40 : 0);
  let nextPlayed = state.playedThisTurn + 1;
  let nextHits = state.hitsThisTurn + (def.type === 'attack' ? 1 : 0);
  let nextFocus = state.focus;
  let nextMacro = state.macro;
  let nextFour = state.four;
  let nextPride = state.pride;
  let nextWeak = state.weak;
  let nextCraft = state.craft;
  let nextLiq = state.liq;
  let nextBlame = state.blame;
  let nextRooted = state.rooted;
  let nextOpPain = state.opPain;
  let nextReap = state.reap;
  let nextLever = state.lever;
  let nextLevered = state.levered;
  let nextOrderBounceAvail = state.orderBounceAvail;
  let nextFreeOrderPoolIdx = state.freeOrderPoolIdx === entry._poolIdx ? -1 : state.freeOrderPoolIdx;
  let nextFlash = state.flash + (def.id === 'lq_flash' ? 1 : 0);
  let nextKeyed = state.keyed;
  const rawBeforeUsb = entry.rawCost === 'X' ? 0 : getSimCardRawCost(entry, state, init);
  let nextUsbUsed = state.usbUsed || Boolean(!def.late && init.hasUsb && !state.usbUsed && !state.allFree && state.freeOrderPoolIdx !== entry._poolIdx && entry.rawCost !== 'X' && rawBeforeUsb >= 2);
  let nextRuns = state.runs + (def.id === 'x_runs' ? 1 : 0);
  let nextFeedLastType = state.feedLastType;
  let nextSandwichFed = state.sandwichFed;
  let nextAllFree = state.allFree || def.id === 'ds_price';
  let nextExhaustDelta = state.exhaustDelta + (entry.isExhaust ? 1 : 0);
  let nextUsedMask = state.usedMask | (1 << entry._poolIdx);
  let bouncedOrder = false;

  // `op_pain` pride gain from self-damage ops card
  if (nextOpPain > 0 && selfCosts.opsSelfHp > 0) {
    const cap = b.run?.ops ? (init.opPainMax || 99) : 99;
    nextPride = Math.min(cap, nextPride + nextOpPain);
  }

  // Passive + card block
  const passiveBlk =
    (def.kw?.includes('move') ? (b.player?.st?.own_system || 0) : 0) +
    (card.temp && b.has?.('gpl') ? 2 : 0) +
    (b.has?.('lambda') && cost >= 2 ? 4 : 0) +
    (b.has?.('dongle') && state.playedThisTurn === 2 ? 5 : 0) +
    ((b.player?.st?.sig || 0) > 0 && state.playedThisTurn === 2 ? b.player.st.sig : 0);
  const directBlk =
    (stats.block || 0) +
    (stats.tb || 0) +
    (def.id === 'lv_hedge' && nextLevered ? (stats.block || 0) : 0) +
    (def.id === 't_double' ? nextBlock : 0) +
    (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0);
  nextBlock += passiveBlk + directBlk;
  if (directBlk >= 4 && nextEnemies.some(se => se.hp > 0 && se.ref.id === 'taxman')) {
    const tax = Math.floor(directBlk / 2);
    nextBlock = Math.max(0, nextBlock - tax);
    for (const se of nextEnemies) {
      if (se.hp > 0 && se.ref.id === 'taxman') {
        se.block += tax;
        refreshView(se);
      }
    }
  }

  // Compute damage & recoil
  let recoil = 0;
  let anyKill = false;
  let nonMinionKill = false;
  let brokeTurret = false;
  let killedCiteNow = false;
  let totalHpDmg = 0;
  const cardPlayTriggers = (def.type === 'attack' && state.macro ? 2 : 1) * (card.echo || 1);
  const thornsHitsPerFoe =
    baseId === 'gc'
      ? ctx.junkCount * cardPlayTriggers
      : def.id === 'x_ship'
        ? ctx.handJunkCount * cardPlayTriggers
        : def.id === 'fork_army' || def.id === 'ds_moe'
          ? (stats.times || 1) * cardPlayTriggers
          : entry.rawCost === 'X'
            ? Math.max(0, state.energy) * cardPlayTriggers
            : cardPlayTriggers;
  const hitsPerFoe =
    baseId === 'gc' || def.id === 'x_ship' || def.id === 'fork_army' || def.id === 'ds_moe' || entry.rawCost === 'X'
      ? thornsHitsPerFoe
      : Math.max(1, stats.times || 1) * cardPlayTriggers;

  const applyDamage = (se, dmg) => {
    if (!se || se.hp <= 0 || dmg <= 0) return;

    if (def.id === 'st_halving') {
      se.hp = Math.max(1, se.hp - dmg);
      refreshView(se);
      return;
    }

    const hadBlock = se.block > 0;
    const hadShell = se.shell > 0;
    const isDirectRaw = Boolean(
      normId === 'ad_flash' ||
        (def.id === 'ad_uninstall' && se.ref.def?.minion) ||
        (def.id === 'rv_key' && !se.ref.def?.boss && se.hp <= (se.ref.maxHp || se.hp) * 0.3 && se.shell <= 0)
    );
    const isRawNow = Boolean(isDirectRaw || state.rooted);
    if (se.ref.st?.thorns && !isDirectRaw) recoil += se.ref.st.thorns * thornsHitsPerFoe;
    if (se.ref.id === 'redis' && !se.ref.hole && se.block > 0 && !isRawNow && !stripsBlock(def.id) && dmg >= se.block) recoil += 8;
    if (isRawNow) {
      // Raw attack bypasses block and shell directly
    } else if (cracksShellInstant(def.id)) {
      se.block = 0;
      se.shell = 0;
    } else if (def.id === 'rv_hook') {
      const steal = stats.steal || 8;
      const bPeel = Math.min(se.block, steal);
      se.block -= bPeel;
      const sPeel = Math.min(se.shell, steal - bPeel);
      se.shell -= sPeel;
      nextBlock += bPeel + sPeel;
    } else if (def.id === 'rv_unpack') {
      se.shell = Math.max(0, se.shell - (stats.shell || 18));
    } else if (stripsBlock(def.id)) {
      se.block = 0;
    }

    let rem = dmg;
    if (!isRawNow) {
      const bAbs = Math.min(se.block, rem);
      se.block -= bAbs;
      rem -= bAbs;
      const sAbs = Math.min(se.shell, rem);
      se.shell -= sAbs;
      rem -= sAbs;
    }

    const kind = enemyKind(se.ref);
    if (hadBlock && se.block === 0 && se.ref.id === 'leader') {
      se.stunned = true;
      se.vuln = Math.max(se.vuln, 1);
    }
    if (hadShell && se.shell === 0) {
      if (kind === 'wrapper' || kind === 'riot') se.naked = true;
      if (kind === 'indie' || kind === 'spcx' || kind === 'gradle' || kind === 'webview') se.stunned = true;
      if (kind === 'gradle' || kind === 'wall') se.vuln = Math.max(se.vuln, kind === 'wall' ? 2 : 1);
    }

    const hpDmg = Math.min(se.hp, rem);
    se.hp -= hpDmg;
    totalHpDmg += hpDmg;
    // `leader.attacked` runs AFTER `damage()` deducts block (stays >0 under `rooted`, 0 when block broke to 0!)
    if (se.ref.id === 'leader' && se.hp > 0 && se.block > 0 && !isDirectRaw) {
      recoil += 3 * thornsHitsPerFoe;
    }
    if (se.slim) se.slim = false;
    if (se.ref.id === 'stable' && se.peg > 0) se.peg = Math.max(0, se.peg - hitsPerFoe);
    if (se.ref.id === 'robotcs' && se.queue4 > 0 && !isDirectRaw) se.queue4 = Math.max(0, se.queue4 - thornsHitsPerFoe);
    if (se.lunge > 0) {
      se.lunge = Math.max(0, se.lunge - dmg);
      if (se.lunge === 0) {
        se.vuln = Math.max(se.vuln, 1);
        if (se.ref.def?.zombie && !se.ref.rose) se.revives = false;
      }
    }
    if (se.ref.id === 'sniper' && hpDmg > 0) se.sniperTook += hpDmg;
    if (se.ref.id === 'mysql' && hpDmg > 0) se.mysqlScan += hpDmg;
    if (se.ref.id === 'tsla' && se.tslaBrakes > 0 && hpDmg > 0) se.tslaBrakes = Math.max(0, se.tslaBrakes - hpDmg);
    if (se.ref.id === 'hotlist' && hpDmg > 0) se.hotlistHurt += hpDmg;
    if (se.ref.id === 'gradle' && hpDmg > 0 && se.gradleBuild > 0) {
      se.gradleHeat += hpDmg;
      const gStep = Math.floor(se.gradleHeat / init.gradleHeatThr);
      if (gStep > 0) {
        se.gradleHeat -= gStep * init.gradleHeatThr;
        if (se.gradleBuild >= 100 && se.ref.key === 'done') se.stunned = true;
        se.gradleBuild = Math.max(1, se.gradleBuild - 9 * gStep);
      }
    }

    if (se.hp <= 0) {
      if (se.revives) {
        // Enemy revives instead of dying!
        se.hp = Math.max(1, Math.floor((se.ref.maxHp || 30) * 0.5));
        se.revives = false;
        se.block = 0;
        se.shell = 0;
        if (forbidReviveKill) se._revivedFail = true;
      } else {
        anyKill = true;
        if (!se.ref.def?.minion && !se.ref.def?.hang && !se.ref.copy) nonMinionKill = true;
        if (se.ref.def?.hang) brokeTurret = true;
        if (se.ref.id === 'c' && (!b.rule?.dash || b.rule?.rush)) recoil += 10;
        if (kind === 'cite') killedCiteNow = true;
      }
    } else if (kind === 'clonecrab' && se.hp >= 6 && init.unsplitCloneCrab) {
      se._splitFail = true;
    } else if (kind === 'fragment' && !se.ref.copy && se.hp >= 6 && nextEnemies.filter(x => x.hp > 0 && x.ref.id === 'fragment').length < 3) {
      se._splitFail = true;
    }
    refreshView(se);
  };

  if (entry.isAttack) {
    if (def.target === 'all' || def.target === 'random') {
      for (const se of nextEnemies) {
        if (se.hp <= 0) continue;
        if (helpers.canMissTarget(def, se.view)) continue;
        const d = helpers.estimateCardDamage(simB, card, def, stats, se.view, ctx.junkCount, entry.rawCost, ctx.handJunkCount);
        applyDamage(se, d);
      }
    } else if (nextTarget) {
      const d = helpers.estimateCardDamage(simB, card, def, stats, nextTarget.view, ctx.junkCount, entry.rawCost, ctx.handJunkCount);
      applyDamage(nextTarget, d);
    }
    if (def.id === 'bench' && nextTarget && nextTarget.hp > 0) {
      for (let t = 0; t < cardPlayTriggers; t++) nextTarget.riir = Math.floor(nextTarget.riir / 2);
      refreshView(nextTarget);
    }
    if (def.id === 'op_pop' && nextTarget && nextTarget.hp > 0) {
      nextTarget.vuln = 0;
      refreshView(nextTarget);
    }
    if (def.type === 'attack') {
      if (nextMacro > 0) nextMacro = 0;
      if (init.hasKeyboard && !nextKeyed) nextKeyed = true;
    }
  }

  // `x_blame` AoE reflection on card self-HP loss
  if (nextBlame > 0 && selfCosts.blameCardSelfHp > 0) {
    const rawBlame = nextBlame * selfCosts.blameCardSelfHp;
    for (const se of nextEnemies) {
      if (se.hp <= 0) continue;
      se.hp = Math.max(0, se.hp - rawBlame);
      if (se.hp <= 0) {
        if (se.revives) {
          se.hp = Math.max(1, Math.floor((se.ref.maxHp || 30) * 0.5));
          se.revives = false;
          if (forbidReviveKill) se._revivedFail = true;
        } else {
          anyKill = true;
          if (se.ref.id === 'c' && (!b.rule?.dash || b.rule?.rush)) recoil += 10;
        }
      }
      refreshView(se);
    }
  }

  // Reject branches that accidentally triggered an un-risen zombie revive or clonecrab split
  if (forbidReviveKill && nextEnemies.some(se => se._revivedFail || se._splitFail)) return null;

  // Apply debuffs (`vuln`, `weak`, `confuse`) AFTER damage (same as real engine!)
  const vulnAdd = (stats.vuln || 0) + (def.id === 'x_mock' ? 2 : 0);
  const weakAdd = stats.weak || 0;
  const confuseAdd = stats.confuse || stats.conf || 0;
  if (vulnAdd || weakAdd || confuseAdd) {
    const targets = def.target === 'enemy' && nextTarget ? [nextTarget] : nextEnemies;
    for (const se of targets) {
      if (se.hp <= 0) continue;
      if (vulnAdd) {
        se.vuln += vulnAdd;
        if (se.ref.def?.zombie && !se.ref.rose) se.revives = false;
      }
      if (weakAdd) se.weak += weakAdd;
      if (confuseAdd) se.confuse += confuseAdd;
      refreshView(se);
    }
  }

  // On-kill rewards: `ds_upper` (+1E), `op_last` (+en), and `op_order` (returns ITSELF to hand as 0-cost `free`, once per turn!)
  if (anyKill) {
    if (def.id === 'ds_upper') nextEnergy += 1;
    else if (def.id === 'op_last') nextEnergy += stats.en || 1;
    else if (def.id === 'op_order' && nextOrderBounceAvail) {
      nextOrderBounceAvail = false;
      nextFreeOrderPoolIdx = entry._poolIdx;
      nextUsedMask = state.usedMask & ~(1 << entry._poolIdx);
      bouncedOrder = true;
    }
  }

  // Consume Ch3 `lever` on dmg/block card
  if (b.ch3 && nextLever > 0 && (def.type === 'attack' || def.type === 'skill') && (stats.dmg != null || stats.block != null)) {
    nextLever = 0;
  }

  // Buff / Amp state transitions
  if (def.id === 'ds_r1' || def.id === 'op_focus' || def.id === 'x_short') nextFocus = 1;
  if (def.id === 'macro' || def.id === 'op_twin') nextMacro = 1;
  if (def.id === 'op_four') {
    const v = card.up && def.up?.v != null ? def.up.v : (def.n?.v || 4);
    nextFour = nextFour ? Math.min(nextFour, v) : v;
  }
  if (def.id === 'op_pain') nextOpPain += stats.v || 1;
  if (def.id === 'op_reap') nextReap += stats.v || 6;
  if (def.id === 'd_btw' || def.id === 'x_readme') nextPride += stats.v || 4;
  if (stats.craft) nextCraft += stats.craft;
  if (def.id === 'hand_masterpiece') nextCraft *= 2;
  if (def.id === 'lq_add') nextLiq += stats.liq || 2;
  if (def.id === 'lq_drain') {
    nextLiq += stats.liq || 1;
    if (nextTarget && nextTarget.hp > 0 && nextTarget.pride > 0) {
      nextTarget.pride = Math.max(0, nextTarget.pride - (stats.liq || 1));
      refreshView(nextTarget);
    }
  }
  if (def.id === 'lq_51') {
    let stolen = 0;
    for (const se of nextEnemies) {
      if (se.hp > 0 && se.pride > 0) {
        stolen += se.pride;
        se.pride = 0;
        refreshView(se);
      }
    }
    if (stolen > 0) nextLiq += Math.min(stats.max || 5, stolen);
  }
  if (def.id === 'x_blame') nextBlame += stats.mul || 2;
  if (def.id === 'ad_root') nextRooted = 1;
  if (entry.hasLimit && !b.has?.('headphone')) nextWeak = 1;

  // React / sandwich / bsod recoil & post-play enemy block triggers (`go`, `gradient`, `feed`, `sandwich`)
  const playStepsSoFar = state.steps.filter(s => s.type === 'play').length;
  const clearsNow = allEnemiesDead({ enemies: nextEnemies }, ctx.isPurgeBoss);
  if (!clearsNow) {
    const reactFoe = nextEnemies.find(se => se.hp > 0 && se.ref.id === 'react' && !se.ref.st?.paused);
    if (reactFoe && (((reactFoe.ref.count || 0) + playStepsSoFar) % 2 === 1)) recoil += 2;
    const bsodFoe = nextEnemies.find(se => se.hp > 0 && se.ref.id === 'bsod');
    if (bsodFoe && (bsodFoe.ref.st?.progress || 0) + (playStepsSoFar + 1) * 4 >= 100) recoil += 36;
    for (const se of nextEnemies) {
      if (se.hp <= 0) continue;
      if (se.ref.id === 'go' && def.type === 'attack') {
        se.block += 2;
        refreshView(se);
      } else if (enemyKind(se.ref) === 'gradient' && def.type === 'skill') {
        se.block += 2;
        refreshView(se);
      } else if (se.ref.id === 'feed' && nextFeedLastType && nextFeedLastType === def.type) {
        se.block += 4;
        refreshView(se);
      } else if (se.ref.id === 'sandwich' && def.type === 'attack' && !nextSandwichFed) {
        se.block += 5;
        recoil += 3;
        refreshView(se);
      }
    }
  }
  nextFeedLastType = def.type;
  if (def.type === 'attack') nextSandwichFed = true;

  const blkAfterRecoil = Math.max(0, nextBlock - recoil);
  const overflowRecoil = Math.max(0, recoil - nextBlock);
  const lastCiteDead = killedCiteNow && !nextEnemies.some(se => se.hp > 0 && enemyKind(se.ref) === 'cite');
  const effPostHp =
    selfCosts.postDamageSelfHp -
    (lastCiteDead ? selfCosts.citeRuleSelfHp : 0) +
    (clearsNow ? 0 : selfCosts.opsExtraTriggerSelfHp);
  const stepHeal =
    (def.id === 'dk_frisk' ? (anyKill ? (stats.heal || 6) : 0) : (stats.heal || 0)) +
    (stats.th || 0) +
    (def.id === 'op_leech' ? Math.floor(totalHpDmg / 3) : 0) +
    (nonMinionKill && nextReap > 0 ? nextReap : 0) +
    (brokeTurret ? (b.rule?.run?.mend || 6) : 0);
  nextHp = nextHp - effPostHp - overflowRecoil + stepHeal;
  nextBlock = blkAfterRecoil;

  if (!H.cfg.godMode && !ctx.isLastStand && nextHp <= 0) return null;

  return {
    energy: nextEnergy,
    playerHp: Math.min(ctx.playerMaxHp, nextHp),
    playerBlock: nextBlock,
    light: nextLight,
    playedThisTurn: nextPlayed,
    hitsThisTurn: nextHits,
    focus: nextFocus,
    macro: nextMacro,
    four: nextFour,
    pride: nextPride,
    weak: nextWeak,
    craft: nextCraft,
    liq: nextLiq,
    blame: nextBlame,
    rooted: nextRooted,
    opPain: nextOpPain,
    reap: nextReap,
    lever: nextLever,
    levered: nextLevered,
    orderBounceAvail: nextOrderBounceAvail,
    freeOrderPoolIdx: nextFreeOrderPoolIdx,
    flash: nextFlash,
    handLen: Math.max(0, state.handLen - (bouncedOrder ? 0 : 1)),
    keyed: nextKeyed,
    usbUsed: nextUsbUsed,
    runs: nextRuns,
    feedLastType: nextFeedLastType,
    sandwichFed: nextSandwichFed,
    allFree: nextAllFree,
    exhaustDelta: nextExhaustDelta,
    halted: entry.hasHalt,
    enemies: nextEnemies,
    usedMask: nextUsedMask,
    steps: [
      ...state.steps,
      {
        type: 'play',
        card,
        cardId: card.id,
        uid: card.uid,
        defType: def.type,
        targetIdx: targetLocalIdx >= 0 ? nextEnemies[targetLocalIdx].idx : -1,
      },
    ],
    wearUsed: state.wearUsed + (entry.isWear ? 1 : 0),
    exhaustUsed: state.exhaustUsed + (entry.isExhaust ? 1 : 0),
  };
}

function createInitialState(b, helpers, alive, ctx) {
  const init = {
    exhaustLen: b.far ? (b.exhaustCount || 0) : (b.exhaust?.length || 0),
    playedThisTurn: b.playedThisTurn || 0,
    hitsThisTurn: b.flags?.hits || 0,
    handLen: b.hand?.length || 0,
    playerHp: ctx.playerHp,
    playerMaxHp: ctx.playerMaxHp,
    playerBlock: ctx.curBlock,
    lever: b.lever || 0,
    pride: b.player?.st?.pride || 0,
    craft: b.player?.st?.craft || 0,
    liq: b.player?.st?.liq || 0,
    focus: b.player?.st?.focus || 0,
    weak: b.player?.st?.weak || 0,
    fourReady: Boolean(b.player?.st?.four && (b.flags?.hits || 0) + 1 === b.player.st.four),
    hasKeyboard: Boolean(b.has?.('keyboard')),
    keyActive: Boolean(b.has?.('keyboard') && !b.flags?.keyed),
    hasUsb: Boolean(b.has?.('usb')),
    usbUsed: Boolean(b.flags?.usb),
    runs: b.player?.st?.runs || 0,
    flawCount: ctx.ch1Hard?.playerFlawCount || 0,
    runsActive: Boolean((b.player?.st?.runs || 0) > 0 && (ctx.ch1Hard?.playerFlawCount || 0) > 1),
    opPainMax: b.run?.ops ? (b.cards?.op_pain?.n?.max || 4) : 99,
    unsplitCloneCrab: Boolean(ctx.ch2?.unsplitCloneCrab),
    seatKey: typeof b.who === 'function' ? b.who() : (b.meSeat ?? 0),
    gradleHeatThr: b.far
      ? Math.round(14 * (1 + 0.8 * Math.max(0, (b.seats?.filter(s => s && !s.out).length || 1) - 1)))
      : 14,
  };
  const state = {
    energy: b.energy,
    playerHp: ctx.playerHp,
    playerBlock: ctx.curBlock,
    light: b.run?.dark?.light ?? 100,
    playedThisTurn: b.playedThisTurn || 0,
    hitsThisTurn: b.flags?.hits || 0,
    handLen: b.hand?.length || 0,
    focus: b.player?.st?.focus || 0,
    macro: b.player?.st?.macro || 0,
    four: b.player?.st?.four || 0,
    pride: b.player?.st?.pride || 0,
    weak: b.player?.st?.weak || 0,
    craft: b.player?.st?.craft || 0,
    liq: b.player?.st?.liq || 0,
    blame: b.player?.st?.blame || 0,
    rooted: b.player?.st?.rooted || 0,
    opPain: b.player?.st?.pain || 0,
    reap: b.player?.st?.reap || 0,
    lever: b.lever || 0,
    levered: Boolean(b.flags?.levered),
    orderBounceAvail: Boolean(!b.flags?.again),
    freeOrderPoolIdx: -1,
    flash: b.player?.st?.flash || 0,
    keyed: Boolean(b.flags?.keyed),
    usbUsed: Boolean(b.flags?.usb),
    runs: b.player?.st?.runs || 0,
    feedLastType: ctx.ch3?.feedLastType || '',
    sandwichFed: !ctx.ch3?.sandwichFirstAtk,
    allFree: false,
    exhaustDelta: 0,
    halted: false,
    enemies: alive.map(e => buildEnemySnap(b, helpers, e)),
    usedMask: 0,
    steps: [],
    wearUsed: 0,
    exhaustUsed: 0,
  };
  return { init, state };
}

function getTargetLocalIndices(state, def) {
  if (def.target !== 'enemy') return [-1];
  const living = [];
  const taunts = [];
  for (let i = 0; i < state.enemies.length; i++) {
    if (state.enemies[i].hp <= 0) continue;
    living.push(i);
    if (state.enemies[i].ref.def?.taunt) taunts.push(i);
  }
  const cand = taunts.length ? taunts : living;
  if (cand.length <= 3) return cand;
  // Cap branching to 3 distinct targets: lowest HP, highest HP, highest threat
  cand.sort((a, c) => state.enemies[a].hp - state.enemies[c].hp);
  const picks = [cand[0], cand[cand.length - 1]];
  if (cand.length > 2) picks.push(cand[1]);
  return picks;
}

function isBetterLethal(a, c) {
  if (!c) return true;
  if (a.wearUsed !== c.wearUsed) return a.wearUsed < c.wearUsed;
  if (a.playerHp !== c.playerHp) return a.playerHp > c.playerHp;
  if (a.steps.length !== c.steps.length) return a.steps.length < c.steps.length;
  if (a.energy !== c.energy) return a.energy > c.energy;
  return a.exhaustUsed < c.exhaustUsed;
}

function planMultiCardLethal({ H, S, helpers, b, alive, ctx, candidates, debug }) {
  if (!alive.length || alive.length > 5 || ctx.hasMoreWaves || b.live) return null;
  if (candidates.some(c => c.off?.killsAll || c.def.id === 'd_todo')) return null;
  if (!alive.every(isLethalSafeEnemy)) return null;
  if (b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx')) return null;
  if (b.flags?.front === 'claw' || ctx.ch3?.hasExpertAnon) return null;
  if (ctx.ch4?.isNextCardBpCancelled || ctx.ch4?.hasLockedAttackByVerify || ctx.ch4?.reviewerFoe) return null;

  const wantBlockForSlam = b.hand.some(c => (c.id === 't_slam' || c.id === 't_switch') && !c.neg);
  const canPullLever = Boolean(b.ch3 && !ctx.isLiveBattle && typeof b.canLever === 'function' && b.canLever());
  const pool = buildActionPool(H, S, helpers, b, alive, ctx, wantBlockForSlam);
  const hasOrderBounce = Boolean(!b.flags?.again && pool.some(p => p.def.id === 'op_order'));
  if (pool.length < (canPullLever || hasOrderBounce ? 1 : 2)) return null;
  if (!pool.some(p => p.isAttack || p.def.id === 'x_blame')) return null;
  for (let i = 0; i < pool.length; i++) pool[i]._poolIdx = i;
  const { init, state: root } = createInitialState(b, helpers, alive, ctx);
  init.opPainMax = b.run?.ops ? (S.CARDS?.op_pain?.n?.max || 0) : 0;

  let bestSolution = null;
  let nodesExplored = 0;
  const seenBestHp = new Map();
  const baselineProjHp =
    ctx.playerHp - ctx.endTurnSelfDmg - Math.max(0, ctx.incomingDmg - ctx.curBlock - ctx.endTurnPassiveBlock);
  const hasBossOrElite = alive.some(isOpsBossOrElite);

  const isAcceptableLethal = st => {
    if (H.cfg.godMode || ctx.isLastStand) return true;
    if (!st.steps.some(s => s.cardId === 'op_both')) return true;
    const hpLost = Math.max(0, ctx.playerHp - st.playerHp);
    const savesLifeOrHp =
      (baselineProjHp <= 4 && st.playerHp > baselineProjHp) ||
      (st.playerHp > 4 && st.playerHp >= baselineProjHp);
    const healthyBossLethal =
      hasBossOrElite &&
      st.playerHp >= Math.max(28, Math.floor(ctx.playerMaxHp * 0.45)) &&
      ctx.totalEnemyHp >= Math.max(50, Math.round(hpLost * 1.7));
    return savesLifeOrHp || healthyBossLethal;
  };

  const stateKey = (cur, lev) =>
    `${cur.usedMask}|${lev ? 1 : 0}|${cur.orderBounceAvail ? 1 : 0}|${cur.freeOrderPoolIdx}|${cur.energy}|${cur.hitsThisTurn}|${cur.runs}|${cur.feedLastType}|${cur.focus}|${cur.macro}|${cur.rooted}|${cur.lever}|${cur.pride}|${cur.craft}|${cur.liq}|${cur.reap}|${cur.enemies.map(e => `${e.hp},${e.block},${e.shell},${e.vuln},${e.peg}`).join(';')}`;

  const dfs = (cur, depth, leverPulled) => {
    if (nodesExplored >= MAX_LETHAL_NODES) return;
    if (depth > 0) {
      const k = stateKey(cur, leverPulled);
      const prev = seenBestHp.get(k);
      if (prev != null && prev >= cur.playerHp) return;
      seenBestHp.set(k, cur.playerHp);
    }
    nodesExplored++;

    // Upper-bound cutoff: skip branches that cannot beat an already-found zero-wear full-HP lethal
    if (
      bestSolution &&
      bestSolution.wearUsed === 0 &&
      bestSolution.playerHp >= ctx.playerMaxHp &&
      depth >= bestSolution.steps.length
    ) {
      return;
    }

    // Optional Ch3 `pullLever` virtual step (1x per search, only if lethal finishes battle safely!)
    if (canPullLever && !leverPulled && depth < MAX_LETHAL_DEPTH - 1 && !cur.halted) {
      const levState = {
        ...cur,
        energy: cur.energy + (b.player?.st?.perp || 0),
        lever: cur.lever + 1,
        levered: true,
        steps: [...cur.steps, { type: 'lever', cardId: '', uid: null, targetIdx: -1 }],
      };
      dfs(levState, depth + 1, true);
    }

    if (depth >= MAX_LETHAL_DEPTH || cur.halted) return;

    for (let i = 0; i < pool.length; i++) {
      if (nodesExplored >= MAX_LETHAL_NODES) return;
      if (cur.usedMask & (1 << i)) continue;
      const entry = pool[i];
      // Step 0 MUST be legal right now on real `b`
      if (depth === 0 && !b.canPlay(entry.card)) continue;
      // Avoid wasting the final depth on a non-damaging amp/energy card
      if (depth === MAX_LETHAL_DEPTH - 1 && !entry.isAttack && !(cur.blame > 0 && entry.def.ops)) continue;

      const targets = getTargetLocalIndices(cur, entry.def);
      for (const tLocal of targets) {
        if (nodesExplored >= MAX_LETHAL_NODES) return;
        const next = simulateStep(H, helpers, b, ctx, cur, init, entry, tLocal, { forbidReviveKill: true });
        if (!next) continue;
        if (allEnemiesDead(next, ctx.isPurgeBoss)) {
          if (isAcceptableLethal(next) && isBetterLethal(next, bestSolution)) bestSolution = next;
          continue;
        }
        dfs(next, depth + 1, leverPulled);
      }
    }
  };

  dfs(root, 0, false);
  if (!bestSolution || bestSolution.steps.length < 2) return null;

  const first = bestSolution.steps[0];
  const matchedCand = first.type === 'play' ? candidates.find(c => c.card.uid === first.uid) : null;
  const preserveLabel = matchedCand && (matchedCand.reason === 'ANTI-REVIVE' || matchedCand.reason === 'KILL +HEAL' || matchedCand.reason === 'KILL +1E' || matchedCand.reason === 'KILL +RESET');
  const action =
    first.type === 'lever'
      ? { type: 'lever', reason: 'LEVER LETHAL' }
      : {
          type: 'play',
          card: first.card,
          targetIdx: first.targetIdx,
          pickUid: null,
          score: 3500,
          reason: preserveLabel ? matchedCand.reason : 'LETHAL LINE',
          giftAllyBlock: false,
        };

  return {
    action,
    plannerTrace: debug
      ? {
          id: 'comboPlanner',
          kind: 'lethal',
          nodesExplored,
          steps: bestSolution.steps.map(s => ({ type: s.type, cardId: s.cardId, uid: s.uid, targetIdx: s.targetIdx })),
        }
      : null,
  };
}

function getInterruptObjective(b, helpers, ctx, e) {
  if (ctx.isLiveBattle && !ctx.isImminentFoe(e)) return null;
  const th = helpers.getEnemyThreat(b, e);
  const kind = enemyKind(e);
  if (e.st?.lunge > 0 && th >= 12) {
    return { kind: 'lunge', threat: th, reason: 'INTERRUPT', check: se => se.hp <= 0 || se.lunge <= 0 };
  }
  if (e.id === 'sniper' && (e.key === 'shot' || th >= 18) && !e.st?.inject) {
    const thr = ctx.ops?.sniperFlinchThreshold || 12;
    if ((e.took || 0) < thr) {
      return { kind: 'sniper', threat: th, reason: 'FLINCH SNIPER', check: se => se.hp <= 0 || se.sniperTook >= thr };
    }
  }
  if (e.id === 'mysql' && (e.scan ?? 0) >= 0 && (e.key === 'out' || th >= 20) && (e.scan || 0) < 26) {
    return { kind: 'mysql', threat: th, reason: 'INTERRUPT', check: se => se.hp <= 0 || se.mysqlScan >= 26 };
  }
  if (e.id === 'tsla' && (e.st?.brakes || 0) > 0 && th >= 12) {
    return { kind: 'tsla', threat: th, reason: 'INTERRUPT', check: se => se.hp <= 0 || se.tslaBrakes <= 0 };
  }
  if (e.id === 'hotlist' && (e.st?.rank || 5) <= 2 && th >= 12) {
    const thr = ctx.ch3?.hotlistThreshold || 30;
    if ((e.hurt || 0) < thr) {
      return { kind: 'hotlist', threat: th, reason: 'INTERRUPT', check: se => se.hp <= 0 || se.hotlistHurt >= thr };
    }
  }
  if ((kind === 'indie' || kind === 'spcx' || kind === 'gradle' || kind === 'webview') && (e.st?.shell || 0) > 0 && th >= 12 && !b.player?.st?.rooted) {
    return { kind: 'shell', threat: th, reason: 'CRACK SHELL', check: se => se.hp <= 0 || se.stunned || se.shell <= 0 };
  }
  if (e.id === 'gradle' && e.key === 'done' && (e.st?.build || 0) >= 100 && th >= 12) {
    return { kind: 'gradle_done', threat: th, reason: 'INTERRUPT', check: se => se.hp <= 0 || se.stunned || se.gradleBuild < 100 };
  }
  if (e.id === 'leader' && (e.block || 0) > 0 && th >= 12 && !b.player?.st?.rooted) {
    return { kind: 'leader_block', threat: th, reason: 'BREAK BLOCK', check: se => se.hp <= 0 || se.stunned || se.block <= 0 };
  }
  return null;
}

function planThresholdInterrupt({ H, S, helpers, b, alive, ctx, candidates, debug }) {
  if (!alive.length || b.live || ctx.needBlock <= 0) return null;
  if (b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx')) return null;
  if (b.flags?.front === 'claw' || ctx.ch3?.hasExpertAnon) return null;
  if (ctx.ch4?.isNextCardBpCancelled || ctx.ch4?.hasLockedAttackByVerify || ctx.ch4?.reviewerFoe) return null;
  // Never preempt critical special plays (`d_todo`, `d_catch` vs `free`, `conflict`, `p_restore` downed mate, `s_plug` raise)
  if (
    candidates.some(
      c =>
        c.def.id === 'd_todo' ||
        (c.def.id === 'd_catch' && b.enemies[0]?.key === 'free') ||
        c.def.id === 'conflict' ||
        (c.def.id === 'p_restore' && ctx.coop?.fallenMate) ||
        (c.def.id === 's_plug' && ctx.ch2?.ultraFoe?.key === 'raise')
    )
  ) {
    return null;
  }

  // Pick the highest-threat interruptible enemy not already handled by a single card
  let targetLocal = -1;
  let obj = null;
  for (let i = 0; i < alive.length; i++) {
    const e = alive[i];
    const o = getInterruptObjective(b, helpers, ctx, e);
    if (!o) continue;
    if (!obj || o.threat > obj.threat) {
      obj = o;
      targetLocal = i;
    }
  }
  if (!obj || targetLocal < 0) return null;

  // If a single candidate already interrupts/kills this enemy, let normal DAG handle it
  const targetEnemy = alive[targetLocal];
  const singleHandles = candidates.some(c => {
    const o = c.off;
    if (!o) return false;
    if (o.killsAll || o.clearsCurrentWave) return true;
    if (c.targetIdx === targetEnemy.i && (o.killsThreat || o.killsAny)) return true;
    if (obj.kind === 'lunge' && o.interruptsLunge) return true;
    if (obj.kind === 'sniper' && o.flinchesSniper) return true;
    if (obj.kind === 'mysql' && o.interruptsMysql) return true;
    if (obj.kind === 'shell' && o.cracksIndieShell) return true;
    if (obj.kind === 'leader_block' && o.breaksLeaderBlock) return true;
    const targetHpDmg = Math.max(0, o.primaryDmg - (stripsBlock(c.def.id) ? 0 : (targetEnemy.block || 0)));
    if (obj.kind === 'tsla' && c.targetObj?.id === 'tsla' && targetHpDmg >= (targetEnemy.st?.brakes || 999)) return true;
    if (obj.kind === 'hotlist' && c.targetObj?.id === 'hotlist' && targetHpDmg >= Math.max(1, (ctx.ch3?.hotlistThreshold || 30) - (targetEnemy.hurt || 0))) return true;
    return false;
  });
  if (singleHandles) return null;

  // Taunt check: if another alive enemy has taunt, single-target attacks can't hit `targetEnemy` directly
  const otherTaunt = alive.some((e, i) => i !== targetLocal && e.def?.taunt);
  const wantBlockForSlam = b.hand.some(c => (c.id === 't_slam' || c.id === 't_switch') && !c.neg);
  const canPullLever = Boolean(b.ch3 && !ctx.isLiveBattle && typeof b.canLever === 'function' && b.canLever());
  const pool = buildActionPool(H, S, helpers, b, alive, ctx, wantBlockForSlam);
  const hasOrderBounce = Boolean(!b.flags?.again && pool.some(p => p.def.id === 'op_order'));
  if (pool.length < (canPullLever || hasOrderBounce ? 1 : 2)) return null;
  for (let i = 0; i < pool.length; i++) pool[i]._poolIdx = i;

  const { init, state: root } = createInitialState(b, helpers, alive, ctx);
  init.opPainMax = b.run?.ops ? (S.CARDS?.op_pain?.n?.max || 0) : 0;

  let bestSolution = null;
  let nodesExplored = 0;
  const seenBestHp = new Map();
  const baselineUnblocked = Math.max(0, ctx.incomingDmg - ctx.curBlock - ctx.endTurnPassiveBlock);
  const baselineProjHp = ctx.playerHp - ctx.endTurnSelfDmg - baselineUnblocked;
  const baseFlashEndDmg = H.cfg.godMode ? 0 : Math.max(0, (b.player?.st?.flash || 0) - b.energy) * 8;
  const nonFlashEndSelfDmg = Math.max(0, ctx.endTurnSelfDmg - baseFlashEndDmg);
  const freeWhitepaper = Boolean(b.has?.('whitepaper') && !b.flags?.paper);
  const hasMarginAlready = Boolean((b.player?.st?.margin || 0) > 0);

  const isSafeInterrupt = (st, leverPulled) => {
    if (H.cfg.godMode || ctx.isLastStand) return true;
    let stoppedThreat = obj.threat;
    for (let i = 0; i < st.enemies.length; i++) {
      if (i !== targetLocal && st.enemies[i].hp <= 0 && ctx.isImminentFoe(st.enemies[i].ref)) {
        stoppedThreat += helpers.getEnemyThreat(b, st.enemies[i].ref);
      }
    }
    const remInc = Math.max(0, ctx.incomingDmg - stoppedThreat);
    let effRemInc = remInc;
    if (leverPulled) {
      if (!b.flags?.levered && st.enemies.some(se => se.hp > 0 && se.ref.id === 'liquid' && se.ref.key === 'call')) {
        return false;
      }
      const usedMarginClear = st.steps.some(
        s => s.type === 'play' && (s.cardId === 'lv_stop' || S.CARDS?.[s.cardId]?.whale)
      );
      const canPlayLvStopAfter = Boolean(
        !st.halted &&
          b.hand.some(
            c =>
              c.id === 'lv_stop' &&
              !c.neg &&
              !c.bugs?.includes('json') &&
              (Number(b.cost(c)) || 0) <= st.energy &&
              !st.steps.some(s => s.uid === c.uid)
          )
      );
      const addsMargin = !freeWhitepaper && !hasMarginAlready && !usedMarginClear && !canPlayLvStopAfter;
      if (addsMargin && remInc > 0) {
        effRemInc = remInc * 2;
        if (st.playerBlock + ctx.endTurnPassiveBlock < effRemInc) return false;
      }
    }
    const simFlashEndDmg = Math.max(0, st.flash - st.energy) * 8;
    const simEndTurnSelfDmg = nonFlashEndSelfDmg + simFlashEndDmg;
    const projHp = st.playerHp - simEndTurnSelfDmg - Math.max(0, effRemInc - st.playerBlock - ctx.endTurnPassiveBlock);
    if (st.steps.some(s => s.cardId === 'op_both')) {
      return projHp > 0 && ((baselineProjHp <= 4 && projHp > baselineProjHp) || (projHp > 4 && projHp >= baselineProjHp));
    }
    return projHp > 4 || (projHp > 0 && projHp > baselineProjHp);
  };

  const intStateKey = (cur, lev) => {
    const t = cur.enemies[targetLocal];
    return `${cur.usedMask}|${lev ? 1 : 0}|${cur.orderBounceAvail ? 1 : 0}|${cur.freeOrderPoolIdx}|${cur.energy}|${cur.hitsThisTurn}|${cur.flash}|${cur.focus}|${cur.macro}|${cur.rooted}|${cur.lever}|${cur.craft}|${cur.liq}|${t.hp},${t.block},${t.shell},${t.vuln},${t.lunge},${t.sniperTook},${t.mysqlScan},${t.tslaBrakes},${t.hotlistHurt},${t.gradleBuild}`;
  };

  const dfs = (cur, depth, leverPulled) => {
    if (nodesExplored >= MAX_INT_NODES || cur.halted) return;
    if (depth > 0) {
      const k = intStateKey(cur, leverPulled);
      const prev = seenBestHp.get(k);
      if (prev != null && prev >= cur.playerHp) return;
      seenBestHp.set(k, cur.playerHp);
    }
    nodesExplored++;

    if (canPullLever && !leverPulled && depth < MAX_INT_DEPTH - 1) {
      const levState = {
        ...cur,
        energy: cur.energy + (b.player?.st?.perp || 0),
        lever: cur.lever + 1,
        levered: true,
        steps: [...cur.steps, { type: 'lever', cardId: '', uid: null, targetIdx: -1 }],
      };
      dfs(levState, depth + 1, true);
    }

    if (depth >= MAX_INT_DEPTH) return;

    for (let i = 0; i < pool.length; i++) {
      if (nodesExplored >= MAX_INT_NODES) return;
      if (cur.usedMask & (1 << i)) continue;
      const entry = pool[i];
      if (depth === 0 && !b.canPlay(entry.card)) continue;
      if (entry.def.target === 'enemy' && otherTaunt) continue;
      if (depth === MAX_INT_DEPTH - 1 && !entry.isAttack) continue;

      const tChoices = [];
      if (entry.def.target !== 'enemy') {
        tChoices.push(-1);
      } else {
        tChoices.push(targetLocal);
        // Allow `op_order` to kill the lowest-HP non-reviving add first -> bounce back at 0E to smash `targetLocal`!
        if (entry.def.id === 'op_order' && cur.orderBounceAvail && depth < MAX_INT_DEPTH - 1) {
          let bestAdd = -1;
          let bestAddHp = Infinity;
          for (let j = 0; j < cur.enemies.length; j++) {
            const se = cur.enemies[j];
            if (j === targetLocal || se.hp <= 0 || se.revives) continue;
            const eff = se.hp + se.block + se.shell;
            if (eff < bestAddHp) {
              bestAddHp = eff;
              bestAdd = j;
            }
          }
          if (bestAdd >= 0) tChoices.push(bestAdd);
        }
      }
      for (const tLocal of tChoices) {
        if (nodesExplored >= MAX_INT_NODES) return;
        const next = simulateStep(H, helpers, b, ctx, cur, init, entry, tLocal, { forbidReviveKill: false });
        if (!next) continue;

        if (obj.check(next.enemies[targetLocal]) && isSafeInterrupt(next, leverPulled)) {
          if (isBetterLethal(next, bestSolution)) bestSolution = next;
          continue;
        }
        dfs(next, depth + 1, leverPulled);
      }
    }
  };

  dfs(root, 0, false);
  if (!bestSolution || bestSolution.steps.length < 2) return null;

  const first = bestSolution.steps[0];
  const action =
    first.type === 'lever'
      ? { type: 'lever', reason: 'LEVER INTERRUPT' }
      : {
          type: 'play',
          card: first.card,
          targetIdx: first.targetIdx,
          pickUid: null,
          score: 1200,
          reason: obj.reason,
          giftAllyBlock: false,
        };
  return {
    action,
    plannerTrace: debug
      ? {
          id: 'comboPlanner',
          kind: `interrupt:${obj.kind}`,
          nodesExplored,
          steps: bestSolution.steps.map(s => ({ type: s.type, cardId: s.cardId, uid: s.uid, targetIdx: s.targetIdx })),
        }
      : null,
  };
}

function planEnergyBudget({ H, b, alive, ctx, candidates, debug }) {
  if (!alive.length || ctx.isLiveBattle || ctx.needBlock > 0) return null;
  if (b.energy < 2 || b.energy > 5 || H.cfg.infEnergy) return null;
  if (b.player?.st?.macro || ctx.ops?.fourReady || ctx.ch3?.ch3LeverActive) return null;
  if (b.playedThisTurn === 0 && alive.some(e => e.id === 'nginx')) return null;
  if ((b.has?.('usb') && !b.flags?.usb) || (b.has?.('keyboard') && !b.flags?.keyed)) return null;
  if (b.flags?.front === 'claw' || ctx.ch3?.hasExpertAnon) return null;
  if (ctx.ch4?.isNextCardBpCancelled || ctx.ch4?.hasLockedAttackByVerify || ctx.ch4?.reviewerFoe) return null;
  if (
    alive.some(
      e =>
        enemyKind(e) === 'clonecrab' ||
        e.id === 'fragment' ||
        e.id === 'bargain' ||
        e.id === 'ceo' ||
        e.id === 'leader' ||
        e.id === 'robotcs' ||
        e.slim ||
        e.id === 'stim' ||
        e.id === 'react' ||
        e.id === 'bsod' ||
        e.id === 'sandwich' ||
        e.id === 'feed' ||
        e.id === 'uturn' ||
        e.def?.ultra ||
        e.def?.zombie
    )
  ) {
    return null;
  }

  for (const c of candidates) {
    if (c.score <= 0) continue;
    if (c.score >= 260 || c.specialHandled) return null;
    if (
      c.off?.killsAll ||
      c.off?.killsThreat ||
      c.off?.killsAny ||
      c.off?.clearsCurrentWave ||
      c.off?.interruptsLunge ||
      c.off?.flinchesSniper ||
      c.off?.interruptsMysql ||
      c.off?.cracksIndieShell ||
      c.off?.cracksWrapperShell ||
      c.off?.unlocksDeadlockCard ||
      c.off?.breaksTurret
    ) {
      return null;
    }
    if (c.def.type === 'power' || c.def.pick || ORDER_SENSITIVE_ATTACKS.has(c.def.id)) return null;
    if (
      (c.stats.draw || 0) > 0 ||
      (c.stats.td || 0) > 0 ||
      (c.stats.en || 0) > 0 ||
      (c.stats.e || 0) > 0 ||
      (c.stats.vuln || 0) > 0 ||
      (c.stats.weak || 0) > 0 ||
      (c.stats.confuse || 0) > 0 ||
      (c.stats.craft || 0) > 0 ||
      (c.stats.liq || 0) > 0 ||
      (c.stats.riir || 0) > 0
    ) {
      return null;
    }
    if (
      c.bugs?.includes('halt') ||
      c.bugs?.includes('n2') ||
      c.bugs?.includes('limit') ||
      c.bugs?.includes('json') ||
      c.card.temp ||
      c.stats.wear != null
    ) {
      return null;
    }
  }

  const flashReserve =
    !H.cfg.godMode && (ctx.ch3?.flashLoanDebt || 0) > 0 ? Math.min(b.energy, ctx.ch3.flashLoanDebt) : 0;
  const budget = b.energy - flashReserve;
  if (budget < 1) return null;

  const pureAttacks = candidates.filter(
    c =>
      c.score > 0 &&
      c.def.type === 'attack' &&
      c.costNum >= 1 &&
      c.rawCost !== 'X' &&
      c.off?.totalDmg > 0 &&
      (H.cfg.godMode || (c.selfCosts?.selfHpCost || 0) === 0)
  );
  if (pureAttacks.length < 2) return null;
  const distinctCosts = new Set(pureAttacks.map(c => c.costNum));
  if (distinctCosts.size < 2) return null;

  // Never override when a non-attack candidate (e.g., low-HP heal or utility) already outscores every attack
  let topCand = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].score > topCand.score) topCand = candidates[i];
  }
  if (!pureAttacks.includes(topCand)) return null;

  const items = pureAttacks.slice().sort((a, c) => c.off.totalDmg - a.off.totalDmg).slice(0, 8);
  const savePen = ctx.ch2?.hasRuleSave && !H.cfg.godMode ? 12 : 0;

  let bestSub = null;
  const totalMasks = 1 << items.length;
  for (let mask = 1; mask < totalMasks; mask++) {
    let costSum = 0;
    let dmgSum = 0;
    let count = 0;
    for (let i = 0; i < items.length; i++) {
      if (!(mask & (1 << i))) continue;
      costSum += items[i].costNum;
      if (costSum > budget) break;
      dmgSum += items[i].off.totalDmg;
      count++;
    }
    if (costSum > budget || count === 0) continue;
    const unspent = budget - costSum;
    const val = dmgSum - unspent * savePen;
    if (
      !bestSub ||
      val > bestSub.val ||
      (val === bestSub.val && (dmgSum > bestSub.dmg || (dmgSum === bestSub.dmg && count < bestSub.count)))
    ) {
      bestSub = { mask, val, dmg: dmgSum, cost: costSum, count };
    }
  }
  if (!bestSub) return null;

  // Compare against default greedy follow-up starting from `topCand`
  let greedyVal = -Infinity;
  let greedyDmg = 0;
  if (topCand.costNum <= budget) {
    let rem = budget - topCand.costNum;
    greedyDmg = topCand.off.totalDmg;
    const byScore = items.filter(c => c !== topCand).sort((a, c) => c.score - a.score);
    for (const c of byScore) {
      if (c.costNum <= rem) {
        rem -= c.costNum;
        greedyDmg += c.off.totalDmg;
      }
    }
    greedyVal = greedyDmg - rem * savePen;
  }

  if (bestSub.val < greedyVal + 4) return null;

  const chosen = [];
  for (let i = 0; i < items.length; i++) {
    if (bestSub.mask & (1 << i)) chosen.push(items[i]);
  }
  chosen.sort((a, c) => c.costNum - a.costNum || c.off.totalDmg - a.off.totalDmg);
  const pick = chosen[0];

  return {
    plannerKind: 'budget',
    action: {
      type: 'play',
      card: pick.card,
      targetIdx: pick.targetIdx,
      pickUid: null,
      score: pick.score,
      reason: 'FULL ENERGY',
      giftAllyBlock: false,
    },
    plannerTrace: debug
      ? {
          id: 'comboPlanner',
          kind: 'budget',
          budget,
          flashReserve,
          bestDmg: bestSub.dmg,
          greedyDmg,
          steps: chosen.map(c => ({ type: 'play', cardId: c.card.id, uid: c.card.uid, targetIdx: c.targetIdx })),
        }
      : null,
  };
}

export const comboPlanner = {
  id: 'comboPlanner',
  plan(env) {
    return planMultiCardLethal(env) || planThresholdInterrupt(env) || planEnergyBudget(env) || null;
  },
};
