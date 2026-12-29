// Adapter translating server-authoritative Co-op `RemoteBattle` (`b.far === true`)
// into the read-only BattleEngine interface consumed by Auto Battle and Play Advisor.

import { HARD_BUG_BOOST } from '../cards/meta.js';

const NO_GIFT_BLOCK_CARDS = new Set(['t_cover', 't_keep', 't_check']);
export const V7_MATE_TO_CARDS = new Set(['p_ward', 'p_power', 'p_undo', 'p_canary']);

// Matches V7 `CoopBattle` `O9(id) === 'block'`: personal block skill cards that can be dragged/sent via `b.to = seat`
// to grant their full block directly to any alive teammate (works in both 2p and 3-4p co-op!).
export function isGiftableBlockCard(CARDS, card) {
  if (!card || card.mask || card.urge != null) return false;
  const def = CARDS?.[card.id];
  if (!def) return false;
  return Boolean(
    def.type === 'skill' &&
    def.n?.block &&
    def.rarity !== 'short' &&
    !['enemy', 'all', 'random'].includes(def.target) &&
    !NO_GIFT_BLOCK_CARDS.has(def.pic || def.id)
  );
}

const resolveSeatIncoming = (incomingOrFn, seat) =>
  typeof incomingOrFn === 'function' ? incomingOrFn(seat) : (Number(incomingOrFn) || 0);

export function chooseBestShieldGiftMate(bv, b, incomingDmg = 0) {
  const seats = b?.seats;
  if (!Array.isArray(seats) || seats.length < 2) return -1;
  const me = bv?.me ?? b.meSeat ?? 0;
  const candidates = [];
  for (let i = 0; i < seats.length; i++) {
    if (i === me) continue;
    const s = seats[i];
    if (!s || s.out || s.down) continue;
    const seatInc = resolveSeatIncoming(incomingDmg, s);
    if (seatInc <= 0) continue;
    const blk = s.block || 0;
    const unblocked = Math.max(0, seatInc - blk);
    if (unblocked <= 0) continue;
    const hp = s.hp || 1;
    const lethal = unblocked >= hp;
    const hasCover = Boolean(s.st?.cover || s.st?.coverall);
    const score = lethal
      ? 10000 + unblocked * 10 - hp
      : 5000 + unblocked * 8 + (hasCover ? 500 : 0) - hp * 2;
    candidates.push({ i, score });
  }
  if (!candidates.length) return -1;
  candidates.sort((a, c) => c.score - a.score);
  return candidates[0].i;
}

export function chooseBestCoopMate(bv, b, cardId, incomingDmg = 0) {
  const seats = b?.seats;
  if (!Array.isArray(seats) || seats.length <= 2) return -1;
  const me = bv?.me ?? b.meSeat ?? 0;
  const candidates = [];
  for (let i = 0; i < seats.length; i++) {
    if (i === me) continue;
    const s = seats[i];
    if (!s || s.out || s.down) continue;
    candidates.push({ i, s, cls: bv?.classes?.[i] || '' });
  }
  if (!candidates.length) return -1;

  const shieldNeedScore = x => {
    const seatInc = resolveSeatIncoming(incomingDmg, x.s);
    const blk = x.s.block || 0;
    const hp = x.s.hp || 1;
    const unblocked = Math.max(0, seatInc - blk);
    const lethal = seatInc > 0 && unblocked >= hp;
    const hasCover = Boolean(x.s.st?.cover || x.s.st?.coverall);
    const hasZero = (x.s.st?.zero || 0) > 0;
    const hasKeep = (x.s.st?.keepb || 0) > 0 || (x.s.st?.static_life || 0) > 0;
    const activeTank = x.cls === 'tank' && !x.s.ended;
    if (lethal) return 10000 + unblocked * 10 - hp;
    if (unblocked > 0) return 5000 + unblocked * 8 - hp * 2;
    if (hasCover) return 2000 - blk;
    if (hasZero) return 1400 + x.s.st.zero * 20;
    if (hasKeep) return 1100 - blk;
    if (activeTank) return 800 + blk;
    return -hp - blk;
  };

  if (cardId === 'p_undo') {
    candidates.sort((a, c) => {
      const da = (a.s.st?.weak || 0) + (a.s.st?.vuln || 0);
      const dc = (c.s.st?.weak || 0) + (c.s.st?.vuln || 0);
      if (dc !== da) return dc - da;
      return shieldNeedScore(c) - shieldNeedScore(a);
    });
    return candidates[0].i;
  }
  if (cardId === 'p_ward') {
    candidates.sort((a, c) => shieldNeedScore(c) - shieldNeedScore(a));
    return candidates[0].i;
  }
  if (cardId === 'p_power' || cardId === 'p_review' || cardId === 'p_canary') {
    const scoreOffense = x => {
      // `p_canary` (`macro`) persists across turns, so an already-ended Ferris is still a better target than Priest!
      let sc = x.s.ended ? (cardId === 'p_canary' ? -15 : -100) : 50;
      if (x.cls === 'ferris') sc += 30;
      else if (x.cls === 'tank') sc += 12;
      if (cardId === 'p_canary' && x.s.st?.macro) sc -= 20;
      return sc;
    };
    candidates.sort((a, c) => scoreOffense(c) - scoreOffense(a));
    return candidates[0].i;
  }
  return -1;
}

export function adaptBattle(S, bv, rawB, playsThisTurn = 0, { allowEndedProbe = false } = {}) {
  if (!rawB || !rawB.far) return rawB;

  const { CARDS, STATE } = S;
  const snap = rawB.base && rawB.base.player ? rawB.base : (bv?.snap || {});
  if (!snap || !snap.player || !Array.isArray(snap.hand) || !Array.isArray(snap.enemies)) {
    return null;
  }

  const run = bv?.run || STATE?.run || {};
  const relicSet = new Set(run.relics || []);
  const player = {
    hp: snap.player.hp ?? 0,
    maxHp: snap.player.maxHp ?? 75,
    block: snap.player.block ?? 0,
    st: snap.player.st || {},
  };

  const hand = snap.hand.map(c => ({
    ...c,
    bugs: Array.isArray(c.bugs) ? c.bugs : [],
  }));
  const trash = Array.isArray(snap.trash) ? snap.trash : [];

  const enemies = [];
  for (const se of snap.enemies) {
    const baseEnemy = rawB.enemies?.[se.i] || {};
    const st = se.st || {};
    const iv = se.intent || null;
    const moves = baseEnemy.def?.moves;
    let moveKey = baseEnemy.key;
    if (iv?.name && moves && typeof moves === 'object') {
      const matched = Object.keys(moves).find(k => moves[k]?.name === iv.name);
      if (matched) moveKey = matched;
    }
    const move = iv
      ? {
          kind: iv.kind,
          name: iv.name,
          note: iv.note || '',
          dmg: iv.dmg,
          times: iv.times || 1,
          block: iv.block || 0,
          after: !!iv.after,
          maul: (st.lunge || 0) > 0,
        }
      : null;
    enemies[se.i] = {
      ...baseEnemy,
      ...se,
      st,
      key: moveKey,
      intent: iv,
      move,
      def: baseEnemy.def || {},
      // Server tracks zombie `rose`, `php`/`old` `revived`/`again`, `wrapper` `naked`, `svelte` `slim`,
      // `redis` `hole`, `loopagent` `took`, and `react` `count` internally; synced via `hooks.js` event listeners.
      rose: baseEnemy.rose ?? false,
      revived: baseEnemy.revived ?? false,
      again: baseEnemy.again ?? false,
      back: baseEnemy.back ?? false,
      landed: baseEnemy.landed ?? false,
      naked: baseEnemy.naked ?? false,
      slim: baseEnemy.slim ?? (se.id === 'svelte' && se.alive !== false),
      hole: baseEnemy.hole ?? false,
      took: baseEnemy.took ?? 0,
      high: baseEnemy.high ?? 0,
      hurt: baseEnemy.hurt ?? 0,
      quote: baseEnemy.quote ?? 0,
      scan: baseEnemy.scan ?? 0,
      count: baseEnemy.count ?? 0,
      hitBp: baseEnemy.hitBp ?? {},
      last: baseEnemy.last ?? {},
      no: baseEnemy.no ?? {},
      cd: se.cd ?? baseEnemy.cd,
      cd0: se.cd0 ?? baseEnemy.cd0,
    };
  }
  const enemyList = enemies.filter(Boolean);
  const aliveList = enemyList.filter(e => e.alive);

  // Reverse-lookup Copilot last card ID from localized card name (or Hard Mode custom card title) in `snap.tab.last`
  let lastCard = null;
  if (snap.tab?.last && CARDS) {
    const isProdRun = Boolean(run.mode === 'prod' && !run.old && !run.hard && !run.dark && !run.ops && !run.loop && (!run.cls || !!run.main));
    const foundId = Object.keys(CARDS).find(id => CARDS[id]?.name === snap.tab.last);
    if (foundId) {
      const prodId = `prod_${foundId}`;
      lastCard = { id: isProdRun && Object.hasOwn(CARDS, prodId) ? prodId : foundId };
    } else {
      const titled = (Array.isArray(run.deck) ? run.deck : []).find(c => c?.title === snap.tab.last)
        || hand.find(c => c?.title === snap.tab.last);
      if (titled?.id) lastCard = { id: titled.id, up: !!titled.up };
    }
  }

  const snapTurn = snap.turn || rawB.turn || 0;
  const trackedPlaysThisTurn = bv?._chaPlaysTurnAt === snapTurn ? (bv._chaPlaysTurn || 0) : 0;
  const effPlaysThisTurn = Math.max(playsThisTurn, trackedPlaysThisTurn);
  const has = relicId => relicSet.has(relicId);
  const keyedFlag = Boolean(bv?._chaKeyed);
  const usbUsedFromHand =
    has('usb') &&
    hand.some(c => {
      const d = CARDS?.[c.id];
      if (!d || d.late || c.bugs?.includes('n2')) return false;
      const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
      return typeof baseC === 'number' && baseC >= 2 && typeof c.cost === 'number' && c.cost >= 2;
    });
  const usbFlag = Boolean(bv?._chaUsbUsed || usbUsedFromHand);
  const tabbedFlag = Boolean(bv?._chaTabbedTurn != null && bv._chaTabbedTurn === snapTurn);
  const haltedThisTurn = Boolean(bv?._chaHaltedTurn != null && bv._chaHaltedTurn === snapTurn);
  const waveLastFlag = Boolean(bv?._chaWaveLast);
  const rescuedFlag = Boolean(bv?._chaRescued);
  const hitsThisTurn = bv?._chaHitsTurn || 0;
  const orderAgainThisTurn = Boolean(bv?._chaOrderAgainTurn != null && bv._chaOrderAgainTurn === snapTurn);
  const ch3Mode = Boolean(snap.lev || (run.ch === 3 && !run.ops));
  const ch4Mode = Boolean(rawB.ch4 || run.ch === 4);
  const ch3Lever = snap.lev?.on || 0;
  const ch3Front = bv?._chaFront || null;
  const ch3Levered = Boolean(ch3Lever > 0 || (bv?._chaLeveredTurn != null && bv._chaLeveredTurn === snapTurn));
  const ch3Facts = bv?._chaFacts || 0;
  const ch3Guarded = Boolean(bv?._chaGuarded);
  const ch3WhitepaperUsed = Boolean(bv?._chaWhitepaperUsed);
  const ch3SeenThisTurn = Boolean(bv?._chaSeenTurn != null && bv._chaSeenTurn === snapTurn);
  const ch3AdblockThisTurn = Boolean(bv?._chaAdblockTurn != null && bv._chaAdblockTurn === snapTurn);
  const handFakeCount = hand.filter(c => CARDS?.[c.id]?.fake).length;
  const trackedFakeCount = Math.max(handFakeCount, bv?._chaFakeCount || 0);
  const trackedJunkCount = bv?._chaJunkCount || 0;

  const outgoing = dmg => {
    // Matches `CoopBattle.outgoing` -> `BattleEngine.outgoing`:
    // `rgb` (+2) and `major` are already included in `player.st.pride` by `unpack()`;
    // `boost`, `liq`, `ferris` (+2), and 1st-attack `keyboard` (+8) are added before `mine`/`focus`/`weak`/`four`.
    let v =
      (Number(dmg) || 0) +
      (player.st.pride || 0) +
      (player.st.craft || 0) +
      (player.st.liq || 0) +
      (player.st.boost || 0) +
      (run.cls === 'ferris' ? 2 : 0);
    if (has('keyboard') && !keyedFlag) v += 8;
    if (rawB.rule?.mine) v *= rawB.rule.mine;
    if (player.st.focus) v *= 2;
    if (player.st.weak) v *= 0.75;
    if (player.st.four && hitsThisTurn + 1 === player.st.four) v *= 3;
    return Math.max(0, Math.floor(v));
  };

  const nums = card => {
    const def = CARDS?.[card?.id];
    if (!def) return {};
    const base = card.up && def.up ? { ...(def.n || {}), ...def.up } : { ...(def.n || {}) };
    const bugs = Array.isArray(card.bugs) ? card.bugs : [];
    const boostMul = bugs.reduce((m, bk) => m * (HARD_BUG_BOOST[bk] || 1), 1);
    if (boostMul !== 1) {
      if (base.dmg) base.dmg = Math.round(base.dmg * boostMul);
      if (base.block) base.block = Math.round(base.block * boostMul);
    }
    if (base.wear != null && card.wear != null) base.wear = card.wear;

    let hodlRendered = false;
    let out = base;
    if (def.id === 't_slam' || def.id === 't_switch') {
      out = { ...base, dmg: player.block };
    } else if (def.id === 't_retry') {
      // Server renders live `t_retry` damage (scales with hits taken) inside `<b class="...">N</b>` of `card.text`
      const m = String(card.text || '').match(/<b(?:\s+class="[^"]*")?>(\d+)<\/b>/);
      if (m) {
        const rendered = Number(m[1]);
        const flatAdd =
          (player.st.pride || 0) +
          (player.st.craft || 0) +
          (player.st.liq || 0) +
          (player.st.boost || 0) +
          (run.cls === 'ferris' ? 2 : 0) +
          (has('keyboard') && !keyedFlag ? 8 : 0);
        const unfour = player.st.four && hitsThisTurn + 1 === player.st.four ? rendered / 3 : rendered;
        const unscaled = player.st.focus ? unfour / 2 : unfour;
        const unboosted = rawB.rule?.mine ? unscaled / rawB.rule.mine : unscaled;
        const raw = player.st.weak ? Math.round(unboosted / 0.75) : Math.round(unboosted);
        out = { ...base, dmg: Math.max(base.dmg || 7, raw - flatAdd) };
      }
    } else if (def.id === 'd_select') {
      out = { ...base, times: Math.max(1, hand.length - 1) };
    } else if (def.id === 'hand_refactor') {
      out = { ...base, dmg: (base.dmg || 6) + (base.per || 3) * (player.st.craft || 0) };
    } else if (def.id === 'hand_kata') {
      out = { ...base, times: (base.times || 2) + ((player.st.craft || 0) >= 3 ? 1 : 0) };
    } else if (def.id === 'fork_pr' || def.id === 'fork_mirror') {
      const temps = hand.filter(c => c.temp).length;
      out = def.id === 'fork_pr'
        ? { ...base, dmg: (base.dmg || 7) + (base.per || 4) * temps }
        : { ...base, block: (base.block || 8) + (base.per || 3) * temps };
    } else if (def.id === 'fork_army') {
      out = { ...base, times: effPlaysThisTurn + 1 };
    } else if (def.id === 'x_fool') {
      const m = String(card.text || '').match(/<b(?:\s+class="[^"]*")?>(\d+)<\/b>/);
      if (m) out = { ...base, block: Math.max(base.block || 5, Number(m[1])) };
    } else if (def.id === 'x_ship') {
      const hj = hand.filter(c => CARDS?.[c.id]?.type === 'junk' && c.id !== 'nullptr').length;
      out = { ...base, times: hj };
    } else if (def.id === 'drop') {
      out = { ...base, dmg: (base.dmg || 6) + (base.per || 4) * (snap.exhaust || 0) };
    } else if (def.id === 'raii') {
      out = { ...base, block: (base.block || 5) + (base.per || 3) * (snap.exhaust || 0) };
    } else if (def.id === 'fact') {
      out = { ...base, dmg: (base.dmg || 14) + (has('stamp') ? 5 : 0) };
    } else if (def.id === 'st_dip') {
      out = { ...base, dmg: (base.dmg || 8) + Math.floor(Math.max(0, player.maxHp - player.hp) / 5) };
    } else if (def.id === 'op_dip') {
      out = { ...base, dmg: (base.dmg || 7) + Math.floor(Math.max(0, player.maxHp - player.hp) / (base.per || 4)) };
    } else if (def.id === 'op_chain') {
      out = { ...base, times: 1 + hitsThisTurn };
    } else if (def.id === 'op_breath') {
      out = { ...base, dmg: (base.dmg || 12) + (base.per || 6) * effPlaysThisTurn };
    } else if (def.id === 'lq_run') {
      out = { ...base, dmg: (base.dmg || 12) + (base.per || 3) * Math.max(0, player.st.liq || 0) };
    } else if (def.id === 'fc_live' || def.id === 'fc_proof') {
      out = { ...base, dmg: (base.dmg || 6) + (base.per || 2) * ch3Facts };
    } else if (def.id === 'fc_time') {
      out = { ...base, block: (base.block || 7) + (base.per || 1) * ch3Facts };
    } else if (def.id === 'st_hodl') {
      const m = String(card.text || '').match(/<b(?:\s+class="[^"]*")?>(\d+)<\/b>/);
      if (m) {
        out = { ...base, block: Math.max(base.block || 6, Number(m[1])) };
        hodlRendered = true;
      }
    } else if (def.id === 'bl_wall') {
      const hj = hand.filter(c => CARDS?.[c.id]?.type === 'junk').length;
      out = { ...base, block: (base.block || 9) + (base.per || 4) * hj };
    } else if (def.id === 'nt_term') {
      out = { ...base, times: 1 + effPlaysThisTurn };
    }

    if (bugs.includes('customs')) {
      const others = Math.max(0, hand.length - 1);
      if (out.dmg) out = { ...out, dmg: Math.max(1, out.dmg - others) };
      if (out.block) out = { ...out, block: Math.max(1, out.block - others) };
    }
    if (ch3Mode && !hodlRendered && (def.type === 'attack' || def.type === 'skill')) {
      if (ch3Lever > 0) {
        if (out.dmg != null) out = { ...out, dmg: out.dmg * (1 + ch3Lever) };
        if (out.block != null) out = { ...out, block: out.block * (1 + ch3Lever) };
      }
      if (out.block && player.st.liq) {
        out = { ...out, block: Math.max(0, out.block + player.st.liq) };
      }
      if (ch3Front === 'shield' && out.block) out = { ...out, block: Math.ceil(out.block / 2) };
      if (ch3Front === 'claw' && out.dmg && def.type === 'attack') out = { ...out, dmg: Math.ceil(out.dmg / 2) };
    }
    return out;
  };

  const anyServerPlayable = hand.some(c => c && c.playable);
  const canPlayCard = c => {
    if (!c) return false;
    if (c.urge != null) return !haltedThisTurn && !rawB.over && !snap.over;
    if (c.playable) return true;
    // Defensive probe when `bv.ended === true`: if the server masks `c.playable = false` across
    // the entire hand while waiting on teammates, evaluate exact `BattleEngine.canPlay` rules
    // against live `snap.energy` / `c.lock` / `pick` / `light` so teammate energy or card draw still triggers un-end.
    if (!allowEndedProbe || anyServerPlayable || haltedThisTurn || rawB.over || snap.over) return false;
    const def = CARDS?.[c.id];
    if (!def || def.kw?.includes('unplayable') || c.lock) return false;
    if (ch4Mode && def.type === 'skill' && player.st.perm) return false;
    if (ch4Mode && def.type === 'attack' && hand.some(h => h.id === 'dirty_verify')) return false;
    if (def.pick && !hand.some(o => o !== c && (!def.pickOf || def.pickOf(o)))) return false;
    const st = nums(c);
    if (def.n?.light && (run.dark?.light ?? 0) < (st.light || 0)) return false;
    const cst = c.cost !== undefined ? c.cost : (c.up && def.up?.cost != null ? def.up.cost : def.cost);
    const en = snap.energy ?? 0;
    return cst === 'X' ? en > 0 : en >= (Number(cst) || 0);
  };

  const adapted = {
    far: true,
    raw: rawB,
    run,
    over: rawB.over || snap.over || null,
    paused: null,
    turn: snapTurn,
    energy: snap.energy ?? 0,
    maxEnergy: snap.maxEnergy ?? 3,
    player,
    seats: Array.isArray(snap.seats) ? snap.seats : null,
    seatClasses: Array.isArray(bv?.classes) ? bv.classes : [],
    meSeat: bv?.me ?? 0,
    mateSeat: snap.mate ?? -1,
    hand,
    trash,
    draw_: [],
    discard: [],
    exhaust: [],
    drawCount: snap.draw || 0,
    discardCount: snap.discard || 0,
    exhaustCount: snap.exhaust || 0,
    fakeCount: trackedFakeCount,
    trackedJunkCount,
    runDeck: Array.isArray(run.deck) ? run.deck : [],
    enemies,
    relics: relicSet,
    popupCount: snap.popups || 0,
    inspector: snap.inspector || null,
    playedThisTurn: effPlaysThisTurn,
    rule: rawB.rule || {},
    live: rawB.live || (rawB.rule?.live ? (rawB.mirror || bv?.live?.L || null) : null),
    waves: waveLastFlag ? [] : (rawB.rule?.waves || []),
    lastStand: () => Boolean(waveLastFlag && run.dark && !run.dark.slay),
    flags: {
      compile: snap.compiling || null,
      val: snap.val || rawB.flags?.val || null,
      halt: haltedThisTurn,
      phase: snap.phase || 0,
      keyed: keyedFlag,
      usb: usbFlag,
      tabbed: tabbedFlag,
      rescued: rescuedFlag,
      hits: hitsThisTurn,
      again: orderAgainThisTurn ? 1 : 0,
      front: ch3Front,
      levered: ch3Levered,
      guarded: ch3Guarded,
      paper: ch3WhitepaperUsed,
      seen: ch3SeenThisTurn,
      blocked: ch3AdblockThisTurn,
    },
    stats: { facts: ch3Facts },
    ch2: Boolean(snap.tab),
    ch3: ch3Mode,
    ch4: ch4Mode,
    tabs: snap.tab?.n || 0,
    levers: snap.lev?.n || 0,
    lever: ch3Lever,
    gen: Boolean(snap.tab?.gen || rawB.gen),
    last: lastCard,
    lastAtk: bv?._chaLastAtk || null,
    recent: Array.isArray(rawB.recent) ? rawB.recent : (Array.isArray(snap.recent) ? snap.recent : []),
    who: () => bv?.me ?? 0,
    alive: () => aliveList,
    canPlay: canPlayCard,
    cost: c => (c?.cost !== undefined ? c.cost : 0),
    has,
    anyAttack: () => {
      const darkUnseen = Boolean(run.dark && !run.dark.slay && (run.dark.light ?? 100) <= 0);
      return aliveList.some(
        e =>
          e.intent?.dmg != null ||
          (e.intent?.kind === 'unknown' && !e.def?.ultra && (rawB.rule?.hide || e.def?.hidden || darkUnseen))
      );
    },
    intentView: e => e?.intent || null,
    outgoing,
    nums,
    canTab: () => Boolean(snap.tab?.ok),
    canLever: () => Boolean(snap.lev?.ok),
    play: (uid, targetIdx, pickUid) => rawB.play(uid, targetIdx, pickUid),
    tab: () => (rawB.tab(), true),
    pullLever: () => (rawB.pullLever?.(), true),
    generate: idx => rawB.generate(idx),
    untrash: uid => rawB.untrash(uid),
    closePopup: () => rawB.closePopup(),
    answer: typeof rawB.answer === 'function' ? yes => rawB.answer(yes) : undefined,
    buyOut: typeof rawB.buyOut === 'function' ? key => Boolean(rawB.buyOut(key)) : undefined,
    send: (type, data) => rawB.send?.(type, data),
  };

  return adapted;
}
