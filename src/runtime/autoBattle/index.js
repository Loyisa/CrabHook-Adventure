// Smart Auto Battle & Battle Play Advisor controller:
// Pure side-effect-free `decideBattleAction` shared by `getBattleHint()` (Play Advisor) and `stepAutoBattle()` (Auto Battle).

import { isJunkCard } from '../hooks.js';
import { isOnlineMode } from '../online.js';
import { createAutoHelpers } from './helpers.js';
import { analyzeTurnContext } from './context.js';
import { evaluateCard } from './scorer.js';
import { adaptBattle, chooseBestCoopMate, chooseBestShieldGiftMate, V7_MATE_TO_CARDS } from './remote.js';

const MATE_TARGET_CARDS = new Set(['p_ward', 'p_undo', 'p_power', 'p_review', 'p_canary']);

export function createAutoBattle(H, S, env = {}) {
  const { CARDS, STATE } = S;
  const doc = env.doc !== undefined ? env.doc : (typeof document !== 'undefined' ? document : null);
  const helpers = createAutoHelpers(H, S);

  let autoLastBattle = null;
  let autoLastTurn = -1;
  let autoPlaysThisTurn = 0;
  let autoUnendsThisTurn = 0;
  let turnUsedCloneLoop = false;
  let lastUnendSig = '';
  let lastPickHint = null;
  let pendingRemote = null;

  const MAX_PLAYS_PER_TURN = 25;
  const MAX_UNENDS_PER_TURN = 6;

  const buildRemoteStateSig = b => {
    const handSig = (b.hand || [])
      .map(c => `${c.uid}:${c.id}:${c.cost}:${c.playable ? 1 : 0}:${c.lock ? 1 : 0}:${c.neg ? 1 : 0}:${c.urge != null ? 1 : 0}`)
      .join(',');
    const st = b.player?.st || {};
    const stSig = Object.keys(st)
      .sort()
      .map(k => `${k}=${st[k]}`)
      .join(',');
    const foeSig = (b.alive?.() || [])
      .map(e => `${e.i}:${e.hp}:${e.block || 0}:${e.st?.vuln || 0}:${e.st?.shell || 0}:${e.st?.siren || 0}`)
      .join(',');
    const meIdx = b.meSeat ?? 0;
    const seatSig = Array.isArray(b.seats)
      ? b.seats
          .map((s, i) =>
            i === meIdx || !s || s.out
              ? ''
              : `${i}:${s.hp}:${s.block || 0}:${s.down ? 1 : 0}:${s.st?.vuln || 0}:${s.st?.weak || 0}:${s.st?.margin ? 1 : 0}:${s.st?.cover ? 1 : 0}:${s.st?.coverall ? 1 : 0}`
          )
          .filter(Boolean)
          .join(',')
      : '';
    return `${b.turn}|${b.energy}|${b.popupCount || 0}|${b.canTab?.() ? 1 : 0}|${b.canLever?.() ? 1 : 0}:${b.lever || 0}|${handSig}|${stSig}|${foeSig}|${seatSig}`;
  };

  const getEffH = () =>
    isOnlineMode(S)
      ? {
          ...H,
          cfg: {
            ...H.cfg,
            godMode: false,
            oneShot: false,
            infEnergy: false,
            dmgMult: 1,
            noPopups: false,
            noJunk: false,
            infLight: false,
            noDarkness: false,
          },
        }
      : H;

  const readElRect = el => {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    const r = el.getBoundingClientRect();
    if (!r || (r.width <= 0 && r.height <= 0)) return null;
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  };

  const readUnitTargetRect = (bv, idx) => {
    if (idx == null) return null;
    const unit = bv?.units?.get?.(idx);
    if (!unit) return null;
    const topRect = readElRect(unit.top);
    const ur = unit.rect;
    if (topRect && topRect.height > 0) {
      const cx = ur && Number.isFinite(ur.x) ? ur.x : topRect.left + topRect.width / 2;
      return { cx, top: Math.max(30, topRect.top - 5), width: Math.max(topRect.width, 96) };
    }
    if (ur && Number.isFinite(ur.x) && Number.isFinite(ur.y)) {
      const topY = Number.isFinite(ur.top) ? ur.top - 16 : ur.y - (ur.h || 120) - 18;
      return { cx: ur.x, top: Math.max(30, topY), width: Math.max(ur.w || 100, 96) };
    }
    const elRect = readElRect(unit.el);
    if (elRect) {
      return { cx: elRect.left + elRect.width / 2, top: Math.max(30, elRect.top - 8), width: Math.max(elRect.width, 96) };
    }
    return null;
  };

  const decideBattleAction = ({ ignoreAutoFlag = false, allowDrag = false } = {}) => {
    if ((!ignoreAutoFlag && !H.cfg.autoBattle) || !CARDS) return null;
    const bv = STATE?.bv;
    const rawB = bv?.b;
    if (!bv || !rawB || rawB.over || rawB.paused || bv.pumping) return null;
    if (!allowDrag && bv.drag) return null;

    // Co-op server-authoritative readiness guards:
    // - Wait while intro/cutscene plays, downed, or Dark Mode turn timer expired (`timeup`).
    // - While `bv.ended === true` (waiting on teammates), still probe for newly beneficial actions
    //   (e.g. teammate granted energy via `p_power`/`p_merge`, drew cards via `p_pair`, buffed via
    //   `p_review`/`p_canary`, cleansed via `p_undo`, or unlocked a `deadlock` card) so we can
    //   un-end ("反悔") and spend the newly available resources!
    const liveObj = bv.live && typeof bv.live === 'object' ? bv.live : null;
    if (rawB.far && ((liveObj ? !liveObj.on || liveObj.walking : !bv.live) || bv.down || bv.timeup)) return null;
    if (!rawB.far && liveObj && (!liveObj.on || liveObj.walking)) return null;
    const isEndedHolding = Boolean(rawB.far && bv.ended);
    if (isEndedHolding && bv.endBtn?.disabled) return null;

    const effH = getEffH();

    // When the player manually triggers a `pick` card (`clone`/`transmute`/`x_paste`), `bv.locked` is true
    // while the in-battle pick modal (`.modal .row > button.card[data-uid]`) waits for a secondary card click.
    // Note: in Co-op `Kx.hold(true)` also sets `bv.locked = true` while `bv.ended = true`, so skip when probing ended state.
    if (!isEndedHolding && bv.locked) {
      if (ignoreAutoFlag && doc) {
        const modalBtns = [...doc.querySelectorAll('.modal .row > button.card[data-uid]')];
        if (modalBtns.length) {
          const modalUids = new Set(modalBtns.map(el => Number(el.getAttribute('data-uid'))));
          const bCheck = rawB.far ? adaptBattle(S, bv, rawB, autoPlaysThisTurn) : rawB;
          if (!bCheck) return null;
          if (
            lastPickHint &&
            lastPickHint.battle === rawB &&
            lastPickHint.turn === bCheck.turn &&
            modalUids.has(lastPickHint.pickUid) &&
            (lastPickHint.sourceUid == null || !modalUids.has(lastPickHint.sourceUid))
          ) {
            return {
              type: 'pick',
              pickUid: lastPickHint.pickUid,
              cardId: lastPickHint.cardId,
              reason: lastPickHint.reason === 'CLONE LOOP' ? 'CLONE LOOP' : 'BEST PICK',
            };
          }
          // Fallback if the user manually played a different `pick` card than our top hint:
          const sourceCard = (bCheck.hand || []).find(c => !modalUids.has(c.uid) && CARDS[c.id]?.pick);
          if (sourceCard) {
            const aliveCheck = bCheck.alive();
            const ctxCheck = aliveCheck.length ? analyzeTurnContext(effH, S, helpers, bCheck, aliveCheck, autoPlaysThisTurn) : null;
            const sDef = CARDS[sourceCard.id];
            const sCost = Number(bCheck.cost(sourceCard)) || 0;
            const isSuper = Boolean(
              ctxCheck?.cloneForkSuperActive &&
              !ctxCheck.hasReadyFreeSuperPayload &&
              ((ctxCheck.superLoopState === 'A' && sDef.id === 'clone' && (sCost === 0 || ctxCheck.canPay1IgniteCloneLoop)) ||
                (ctxCheck.superLoopState === 'B' && sDef.id === 'fork_fork' && sourceCard.up && sCost === 0) ||
                (ctxCheck.superLoopState === 'C' && sDef.id === 'clone' && sCost === 0))
            );
            const superPick = !isSuper ? null : ctxCheck.superLoopState === 'A' ? 'fork_fork' : ctxCheck.superLoopState === 'B' ? 'clone' : 'payload';
            const allowLoop = Boolean(
              !isSuper &&
              ctxCheck?.cloneLoopActive &&
              ((sDef.id === 'clone' && (ctxCheck.cloneLoopReady ? sCost === 0 : ctxCheck.canPay1IgniteCloneLoop)) ||
                (sDef.id === 'fork_fork' && ctxCheck.canForkIgniteLoop))
            );
            const uid = helpers.pickSecondaryCard(bCheck, sourceCard, sDef, { allowCloneLoop: allowLoop, superLoopPick: superPick, ctx: ctxCheck });
            if (uid != null && modalUids.has(uid)) {
              return { type: 'pick', pickUid: uid, cardId: sourceCard.id, reason: isSuper || allowLoop ? 'CLONE LOOP' : 'BEST PICK' };
            }
          }
        }
      }
      return null;
    }

    if (doc && doc.querySelector('.modal, #talk')) return null;

    const currentTurn = rawB.far ? (rawB.base?.turn ?? rawB.turn ?? 0) : rawB.turn;
    const sameTurn = rawB === autoLastBattle && currentTurn === autoLastTurn;
    const playsThisTurn = sameTurn ? autoPlaysThisTurn : (rawB.playedThisTurn || 0);
    const unendsThisTurn = sameTurn ? autoUnendsThisTurn : 0;
    const activeLastUnendSig = sameTurn ? lastUnendSig : '';

    const b = rawB.far
      ? adaptBattle(S, bv, rawB, playsThisTurn, { allowEndedProbe: isEndedHolding })
      : rawB;
    if (!b || b.over) return null;

    let endedStateSig = '';
    if (isEndedHolding) {
      const seats = b.seats;
      const me = bv.me ?? b.meSeat ?? 0;
      if (Array.isArray(seats) && seats.length > 1) {
        const otherActive = seats.some((s, i) => i !== me && s && !s.out && !s.down && !s.ended);
        if (!otherActive) return null;
      }
      if (unendsThisTurn >= MAX_UNENDS_PER_TURN) return null;
      endedStateSig = buildRemoteStateSig(b);
      if (activeLastUnendSig && endedStateSig === activeLastUnendSig) return null;
    }

    const finalizeAction = chosen => {
      if (!isEndedHolding) return chosen;
      if (!chosen || chosen.type === 'end') return null;
      let reason = 'NEW PLAY';
      if (chosen.type === 'popup') reason = 'CLOSE POPUP';
      else if (chosen.type === 'tab' || chosen.type === 'generate') reason = 'USE TAB';
      else if (chosen.type === 'play' && b.energy > 0) {
        const cardObj = (b.hand || []).find(c => c.uid === chosen.uid);
        const cst = cardObj ? b.cost(cardObj) : 0;
        if (cst === 'X' || (Number(cst) || 0) > 0) reason = 'NEW ENERGY';
      }
      return {
        type: 'unend',
        reason,
        stateSig: endedStateSig,
        nextType: chosen.type,
        nextCardId: chosen.cardId || '',
      };
    };

    // 1. Close Windows error popups before taking end-of-turn popup damage
    if (b.popupCount > 0) {
      return finalizeAction({ type: 'popup', reason: 'CLOSE POPUP' });
    }

    // 2. C++ Cheater boss Inspector mechanic (nullptr -> instant BSOD, or 5 cards -> overflow BSOD)
    if (b.inspector && !b.inspector.locked && typeof bv.doStuff === 'function') {
      const nullInHand = b.hand.find(c => c.id === 'nullptr');
      if (nullInHand) {
        return finalizeAction({ type: 'stuff', uid: nullInHand.uid, cardId: nullInHand.id, slot: 'null', reason: 'BSOD KILL' });
      }
      const nullInTrash = b.trash?.find(c => c.id === 'nullptr');
      if (nullInTrash && typeof b.untrash === 'function') {
        return finalizeAction({ type: 'untrash', uid: nullInTrash.uid, cardId: nullInTrash.id, reason: 'GET NULLPTR' });
      }
      if (b.hand.length > 0) {
        const sorted = b.hand.slice().sort((a, c) => {
          const sa = a.neg || isJunkCard(CARDS, a.id) ? 0 : 1;
          const sc = c.neg || isJunkCard(CARDS, c.id) ? 0 : 1;
          return sa - sc;
        });
        return finalizeAction({ type: 'stuff', uid: sorted[0].uid, cardId: sorted[0].id, slot: 'buf', reason: 'OVERFLOW' });
      }
    }

    const alive = b.alive();
    const hasPurgeScreen = Boolean(b.enemies?.some(e => e?.alive && e?.def?.screen));
    const isRealtimeBattle = Boolean(b.live || b.rule?.live || b.rule?.dash || bv.dash);
    if (!alive.length && !b.live && !hasPurgeScreen) return null;

    const endReason = () => (bv.q3 && bv.quitLeft > 1 ? `CLICK ${bv.quitLeft}X` : 'END TURN');

    // Hard Mode `halt` bug immediately ends remaining plays for this turn
    if (b.flags?.halt) {
      return isRealtimeBattle
        ? null
        : finalizeAction({ type: 'end', reason: bv.q3 && bv.quitLeft > 1 ? `CLICK ${bv.quitLeft}X` : 'HALTED' });
    }

    // 3. Omega Phase 1 (`flags.compile`): feed any cheapest playable card until phase transition
    if (b.flags?.compile) {
      if (playsThisTurn >= MAX_PLAYS_PER_TURN) {
        return finalizeAction({ type: 'end', reason: endReason() });
      }
      const playable = b.hand.filter(c => b.canPlay(c));
      if (playable.length) {
        playable.sort((a, c) => (Number(b.cost(a)) || 0) - (Number(b.cost(c)) || 0));
        const pick = playable[0];
        return finalizeAction({
          type: 'play',
          uid: pick.uid,
          cardId: pick.id,
          targetIdx: -1,
          pickUid: null,
          score: 100,
          reason: 'COMPILE',
        });
      }
      return finalizeAction({ type: 'end', reason: endReason() });
    }

    // 4. Analyze turn context & score all playable cards in hand
    const ctx = analyzeTurnContext(effH, S, helpers, b, alive, playsThisTurn);

    // Anti-infinite-loop guard (expanded cleanly for finite `clone` loop & `clone`+`fork_fork+` super-loop payoffs!)
    // Preserve loop play headroom even AFTER spending `clone` to copy a lethal finisher (`cloneLoopAvailable` turns false),
    // so the freshly cloned `drop(t)` / `raii(t)` / `t_switch(t)` ALWAYS fires on the SAME turn instead of hitting the 25-play cap!
    const exhaustSoFar = b.far ? (b.exhaustCount || 0) : (b.exhaust?.length || 0);
    const hadCloneLoopThisTurn = Boolean(
      (sameTurn && turnUsedCloneLoop) ||
      ctx.cloneLoopAvailable ||
      ctx.cloneForkSuperActive ||
      (exhaustSoFar >= 6 && b.hand.some(c => c.temp))
    );
    const maxPlaysLimit = ctx.cloneLoopDirectKill || ctx.cloneForkSuperActive
      ? (b.far ? 60 : 140)
      : hadCloneLoopThisTurn
        ? (b.far ? 36 : 56)
        : MAX_PLAYS_PER_TURN;
    if (!isRealtimeBattle && playsThisTurn >= maxPlaysLimit) {
      return finalizeAction({ type: 'end', reason: endReason() });
    }

    let best = null;
    for (const card of b.hand) {
      const candidate = evaluateCard(effH, S, helpers, b, alive, ctx, card);
      if (candidate && (!best || candidate.score > best.score)) {
        best = candidate;
      }
    }

    // 4b. Chapter 2 Tab completion (`copilot` replay / `deepseek` generate):
    // Respects `hand_*` craft stacks & craft payoffs, evaluates true card replay value (not just rarity),
    // waits when a stronger tabbable card is still playable in hand, and preserves persistent `tabsure` over weak filler!
    const evalTabCardValue = c => {
      if (!c || c.neg) return 0;
      const d = CARDS[c.id];
      if (!d || (d.type !== 'attack' && d.type !== 'skill')) return 0;
      if (d.cost === 'X' || d.rarity === 'special' || d.tabless) return 0;
      const nid = helpers.normCardId(d.id);
      if (d.id === 'transmute' || d.id === 'x_reset' || d.id === 'dk_slop' || d.id === 'dk_bite' || nid === 'dk_reboot') return 0;
      if (d.rarity === 'short' && d.id !== 's_plug' && !ctx.hasUltraFoe) return 0;
      if (d.id === 's_report' && !(ctx.ultraFoe?.st?.hype > 0)) return 0;
      if ((d.id === 'x_heal' || d.id === 'dk_candle') && ctx.playerHp >= ctx.playerMaxHp) return 0;
      if (nid === 'dk_highbeam' && !ctx.hasVulnEnemy) return 0;
      if (nid === 'dk_generator' && (!b.run?.dark || ctx.isDarkSlay || ctx.darkLight >= 85)) return 0;
      if (d.id === 'gc' && ctx.junkCount <= 0) return 0;
      if (d.id === 'x_ship' && ctx.handJunkCount <= 0) return 0;
      if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return 0;
      if (d.id === 'fork_upstream' && ctx.discardUpstreamEligible <= 0) return 0;
      if (!effH.cfg.godMode && (d.kw?.includes('unsafe') || d.id === 'nightly' || (d.pic || d.id) === 'unwrap') && ctx.playerHp <= 20) return 0;

      if (d.rarity === 'short') {
        if (d.id === 's_plug') return ctx.ultraFoe?.key === 'raise' ? 100 : (ctx.needBlock > 0 ? 22 : 10);
        if (d.id === 's_report') return 65 + (ctx.ultraFoe?.st?.hype || 0) * 10;
        return 90;
      }

      const st = helpers.getCardStats(b, c, d);
      const dmgVal =
        !ctx.soloUltra && st.dmg != null
          ? st.dmg * (st.times || 1) * (d.target === 'all' ? Math.max(1, alive.length) : 1) * 2.2
          : 0;
      const effBlk = (st.block || 0) + ((d.pic || d.id) === 'matching' && b.anyAttack?.() ? (st.b2 || 0) : 0);
      const blkVal = effBlk * (ctx.needBlock > 0 ? 2.8 : 1.1);
      const drawVal = (st.draw || 0) * 22;
      const enVal = (st.en || st.e || 0) * 30;
      const craftVal = (st.craft || 0) * (b.gen || b.player?.st?.artisan ? 18 : 8);
      const riirVal = (st.riir || 0) * (st.times || 1) * 5;
      const confuseVal = (st.confuse || 0) * (ctx.incomingDmg > 0 ? 28 : 12);
      const specialVal =
        (d.id === 'macro' || d.id === 'fork_fork' || d.id === 'clone' || d.id === 'fork_upstream' || d.id === 'hand_masterpiece' || d.id === 'ds_r1' || d.id === 'ds_open' || d.id === 'ds_distill' ? 75 : 0) +
        (d.id === 'inj_roleplay' && ctx.incomingDmg > 0 ? 65 : 0) +
        ((d.id === 'fork_alt' || d.id === 'dk_crowbar' || d.id === 'ds_charge') && alive.some(e => (e.st?.shell || 0) > 0 || (e.block || 0) >= 10) ? 70 : 0);
      const rarityVal =
        d.rarity === 'legendary' ? 25 :
        d.rarity === 'epic' ? 18 :
        d.rarity === 'rare' ? 10 :
        d.rarity === 'uncommon' ? 5 : 0;
      return dmgVal + blkVal + drawVal + enVal + craftVal + riirVal + confuseVal + specialVal + rarityVal;
    };

    const isTabbableCard = c => {
      const d = c && CARDS[c.id];
      return Boolean(d && (d.type === 'attack' || d.type === 'skill') && d.cost !== 'X' && d.rarity !== 'special' && !d.tabless);
    };

    const decideTabAction = beforeEnd => {
      if (!b.ch2 || typeof b.canTab !== 'function' || !b.canTab()) return null;
      const craft = ctx.craft;
      if (ctx.genIgniteCloneIdx < 0) {
        if (craft > 0 && ctx.hasPlayableCraftPayoff) return null;
        if (!b.player?.st?.artisan && (craft >= 4 || (craft >= 2 && ctx.hasHandDeck))) return null;
      }
      const hasTabsure = !!(b.player?.st?.tabsure && !b.player?.st?.yolo);
      const hasTabfull = !!(b.player?.st?.tabfull > 0);
      const safeTab = !!(b.player?.st?.tabsure || b.player?.st?.yolo || (b.has?.('duck') && !b.flags?.tabbed));

      let bestHandTabVal = 0;
      if (!beforeEnd) {
        for (const hc of b.hand) {
          if (!b.canPlay(hc)) continue;
          const v = evalTabCardValue(hc);
          if (v > bestHandTabVal) bestHandTabVal = v;
        }
      }

      if (b.gen && typeof b.generate === 'function') {
        if (!b.recent?.length || b.hand.length >= 9) return null;
        if (!beforeEnd && ctx.hasPlayableTabBuff) return null;
        // Instant infinite-loop ignition via DeepSeek `generate`: generating `clone` / `fork_fork+` immediately completes a loop!
        if (ctx.genIgniteCloneIdx >= 0 && b.recent[ctx.genIgniteCloneIdx]) {
          return {
            type: 'generate',
            pickIdx: ctx.genIgniteCloneIdx,
            cardId: b.recent[ctx.genIgniteCloneIdx]?.id || '',
            reason: 'GEN LOOP',
          };
        }
        let pickIdx = -1;
        let pickVal = 0;
        for (let i = 0; i < b.recent.length; i++) {
          const v = evalTabCardValue(b.recent[i]);
          if (v > pickVal) { pickVal = v; pickIdx = i; }
        }
        if (pickIdx < 0) return null;
        const bestEvictsPick = Boolean(
          best &&
          isTabbableCard(best.card) &&
          b.recent.length >= 3 &&
          pickIdx === b.recent.length - 1 &&
          !b.recent.some(rc => rc.id === best.card.id && !!rc.up === !!best.card.up)
        );
        if (!beforeEnd && !safeTab && !bestEvictsPick) return null;
        // Wait if a much stronger tabbable card is still playable in hand so it enters `b.recent` first!
        if (!beforeEnd && (pickVal < 36 || bestHandTabVal > pickVal + 12)) return null;
        // Preserve persistent `tabsure` across turns instead of spending it on weak filler (`< 30`)!
        if (beforeEnd && hasTabsure && pickVal < 30) return null;
        return {
          type: 'generate',
          pickIdx,
          cardId: b.recent[pickIdx]?.id || '',
          reason: `GEN #${pickIdx + 1}`,
        };
      }

      // Standard Copilot replay (`b.tab()`): replays `b.last` immediately
      if (!b.last || typeof b.tab !== 'function') return null;
      // Play `tab_prompt` / `tab_accept` / `tab_agent` FIRST (they are `tabless` and buff the upcoming Tab without overwriting `b.last`!)
      if (!beforeEnd && ctx.hasPlayableTabBuff) return null;
      const ld = CARDS[b.last.id];
      const lastVal = evalTabCardValue(b.last);
      if (!ld || lastVal <= 0) return null;
      // `b.tab()` picks a RANDOM secondary card when `ld.pick` is true -> skip if hand contains junk or negated cards!
      if (ld.pick && b.hand.some(c => c.neg || isJunkCard(CARDS, c.id))) return null;
      const lStats = helpers.getCardStats(b, b.last, ld);
      if (!effH.cfg.godMode) {
        const tabSelfHp =
          (ld.kw?.includes('unsafe') ? (lStats.hp || 0) : 0) +
          (ctx.hasRuleAtk && ld.type === 'attack' ? 2 : 0) +
          (ctx.hasRuleSkill && ld.type === 'skill' ? 2 : 0) +
          (ctx.hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
        if (tabSelfHp > 0 && ctx.playerHp <= tabSelfHp + ctx.hpReserve) return null;
        if (ctx.hasThornsFoe && ld.type === 'attack' && ctx.playerHp + ctx.curBlock <= 12) return null;
        if (ctx.bsodNearCap && ctx.curBlock < 36) return null;
      }
      // Mid-turn: fire when `b.last` is genuinely high-value (>=36) AND either Tab is safe/full-power OR the next
      // playable card (`best`) would overwrite `b.last` with a clearly weaker card (never overwrite a bomb with println!).
      if (!beforeEnd) {
        const bestOverwritesLast = Boolean(
          best &&
          isTabbableCard(best.card) &&
          evalTabCardValue(best.card) < lastVal - 10 &&
          bestHandTabVal <= lastVal + 8
        );
        if (lastVal < 36 || (!safeTab && !hasTabfull && !bestOverwritesLast)) return null;
        if (bestHandTabVal > lastVal + 12) return null;
      } else if (hasTabsure && lastVal < 30) {
        // End-of-turn: preserve persistent `tabsure` for next turn instead of burning it on weak filler (unless block saves life)!
        const lifeSavingBlock = !effH.cfg.godMode && ctx.needBlock > 0 && (lStats.block || 0) > 0 && ctx.playerHp <= ctx.needBlock + 6;
        if (!lifeSavingBlock) return null;
      }
      return {
        type: 'tab',
        cardId: b.last.id,
        reason: safeTab ? 'SAFE REPLAY' : hasTabfull ? 'FULL REPLAY' : 'TAB REPLAY',
      };
    };

    // If the player already opened the DeepSeek `#genpick` panel manually, always highlight the best card inside it!
    if (ignoreAutoFlag && b.gen && b.recent?.length && doc?.querySelector('#genpick .row > button')) {
      if (ctx.genIgniteCloneIdx >= 0 && b.recent[ctx.genIgniteCloneIdx]) {
        return finalizeAction({
          type: 'generate',
          pickIdx: ctx.genIgniteCloneIdx,
          cardId: b.recent[ctx.genIgniteCloneIdx]?.id || '',
          reason: 'GEN LOOP',
        });
      }
      let pickIdx = 0;
      let pickVal = -1;
      for (let i = 0; i < b.recent.length; i++) {
        const v = evalTabCardValue(b.recent[i]);
        if (v > pickVal) { pickVal = v; pickIdx = i; }
      }
      return finalizeAction({
        type: 'generate',
        pickIdx,
        cardId: b.recent[pickIdx]?.id || '',
        reason: `GEN #${pickIdx + 1}`,
      });
    }

    // While the player manually drags a card in Hint mode, dynamically aim TARGET at the best enemy for THAT dragged card
    // (or hide TARGET cleanly if they picked up a self / AoE card!).
    if (allowDrag && bv.drag && bv.drag.uid != null) {
      const dragCard = b.hand.find(c => c.uid === bv.drag.uid);
      const dragDef = dragCard ? CARDS[dragCard.id] : null;
      if (dragCard && dragDef) {
        if (dragCard.urge == null && dragDef.target === 'enemy') {
          const dragEval =
            best && best.card.uid === dragCard.uid
              ? best
              : evaluateCard(effH, S, helpers, b, alive, ctx, dragCard);
          const targetIdx =
            dragEval && dragEval.targetIdx >= 0
              ? dragEval.targetIdx
              : helpers.pickBestTarget(
                  b,
                  dragCard,
                  dragDef,
                  helpers.getCardStats(b, dragCard, dragDef),
                  alive,
                  ctx.junkCount,
                  b.cost(dragCard),
                  ctx.handJunkCount
                );
          return {
            type: 'play',
            uid: dragCard.uid,
            cardId: dragCard.id,
            targetIdx,
            pickUid: null,
            score: dragEval?.score || 0,
            reason: dragEval?.reason || 'TARGET',
            dragging: true,
          };
        }
        const dragEval =
          best && best.card.uid === dragCard.uid
            ? best
            : evaluateCard(effH, S, helpers, b, alive, ctx, dragCard);
        const dragGiftSeat =
          rawB.far && dragEval?.giftAllyBlock
            ? chooseBestShieldGiftMate(bv, b, ctx.seatIncoming)
            : -1;
        const dragMateSeat =
          rawB.far && bv.many && dragGiftSeat < 0 && V7_MATE_TO_CARDS.has(dragCard.id)
            ? chooseBestCoopMate(bv, b, dragCard.id, ctx.seatIncoming)
            : -1;
        return {
          type: 'play',
          uid: dragCard.uid,
          cardId: dragCard.id,
          targetIdx: -1,
          pickUid: null,
          mateSeat: dragMateSeat,
          toSeat: dragGiftSeat >= 0 ? dragGiftSeat : dragMateSeat,
          giveAlly: dragGiftSeat >= 0,
          score: dragEval?.score || 0,
          reason: dragGiftSeat >= 0 ? (dragEval?.reason || 'SHIELD ALLY') : (dragMateSeat >= 0 ? (dragEval?.reason || '') : ''),
          dragging: true,
        };
      }
    }

    // 4c. Chapter 3 Leverage (`Tab` -> `b.pullLever()`):
    // Pulls 2x damage/block lever BEFORE high-impact cards whenever safe (no incoming dmg, `whitepaper`, `lv_whale`,
    // affordable `lv_stop`, already `margin`, `godMode`, or levered attack immediately kills all enemies!),
    // AND pulls with `st.perp > 0` even at 0 energy (`!best`) for free +1E +1 draw!
    const decideLeverAction = () => {
      if (!b.ch3 || isRealtimeBattle || typeof b.canLever !== 'function' || !b.canLever()) return null;
      const freeWhitepaper = Boolean(b.has?.('whitepaper') && !b.flags?.paper);
      const hasPerp = (b.player?.st?.perp || 0) > 0;
      const liquidBasePunish = Boolean(
        alive.some(e => e.id === 'liquid' && e.key === 'call') &&
        !b.flags?.levered &&
        !effH.cfg.godMode &&
        ctx.curBlock + ctx.endTurnPassiveBlock < ctx.incomingDmg + 9
      );
      if (!best) {
        if (!hasPerp) return null;
        const safePerpPull = Boolean(
          effH.cfg.godMode || ctx.incomingDmg === 0 || freeWhitepaper || (b.player?.st?.margin || 0) > 0
        );
        if (!safePerpPull || liquidBasePunish) return null;
        return { type: 'lever', reason: 'LEVER DRAW' };
      }
      if (best.reason === 'KILL ALL' || best.reason === 'CLEAR WAVE') return null;
      const bd = CARDS[best.card.id];
      if (!bd) return null;
      const bst = helpers.getCardStats(b, best.card, bd);
      const usesLever = Boolean((bd.type === 'attack' || bd.type === 'skill') && (bst.dmg != null || bst.block != null));
      const worthLever = Boolean(
        hasPerp ||
        (usesLever && (bd.whale || bd.id === 'lv_hedge' || bd.id === 'lv_long' || (bst.dmg || 0) >= 12 || (bst.block || 0) >= 10))
      );
      if (!worthLever) return null;
      const bestCost = Number(b.cost(best.card)) || 0;
      const canStopAfter = Boolean(bd.id !== 'lv_stop' && b.energy >= bestCost + ctx.lvStopCost);
      // Estimate whether doubling `best`'s attack damage clears all remaining enemies right now!
      let leverKillsAll = false;
      if (!ctx.hasMoreWaves && bd.type === 'attack' && bst.dmg && alive.length > 0 && !alive.some(e => e.def?.ultra || helpers.willEnemyRevive(b, e))) {
        const doubledSt = { ...bst, dmg: Math.round(bst.dmg * ((b.lever || 0) + 2) / ((b.lever || 0) + 1)) };
        if (bd.target === 'all') {
          leverKillsAll = alive.every(
            e => helpers.estimateCardDamage(b, best.card, bd, doubledSt, e, ctx.junkCount, b.cost(best.card), ctx.handJunkCount) >= e.hp + (e.block || 0) + (e.st?.shell || 0)
          );
        } else if (alive.length === 1 && best.targetIdx >= 0 && b.enemies[best.targetIdx] === alive[0]) {
          const e = alive[0];
          leverKillsAll =
            !helpers.canMissTarget(bd, e) &&
            helpers.estimateCardDamage(b, best.card, bd, doubledSt, e, ctx.junkCount, b.cost(best.card), ctx.handJunkCount) >= e.hp + (e.block || 0) + (e.st?.shell || 0);
        }
      }
      // `lv_hedge` gets 2x from `flags.levered` AND 2x from active `lever` (4x total = 32+ block!):
      // if pulling lever lets `lv_hedge` fully cover doubled incoming damage, pulling lever is strictly safer than not pulling!
      const leveredHedgeBlock = Math.round((bst.block || 8) * ((b.lever || 0) + 2) / ((b.lever || 0) + 1)) * 2;
      const hedgeFullBlocksLevered = Boolean(
        bd.id === 'lv_hedge' &&
        !b.flags?.levered &&
        ctx.curBlock + ctx.endTurnPassiveBlock + leveredHedgeBlock >= ctx.incomingDmg * 2
      );
      // Note: `whitepaper` & `lv_whale` prevent `margin`, NOT `flags.levered` -> `liquid` `call` STILL doubles hits unless lethal/blocked!
      const liquidPunish = liquidBasePunish && !leverKillsAll;
      const leverSafe = Boolean(
        effH.cfg.godMode ||
        ctx.incomingDmg === 0 ||
        freeWhitepaper ||
        bd.whale ||
        canStopAfter ||
        leverKillsAll ||
        hedgeFullBlocksLevered ||
        (b.player?.st?.margin || 0) > 0
      );
      if (!leverSafe || liquidPunish) return null;
      return {
        type: 'lever',
        reason: leverKillsAll ? 'LEVER LETHAL' : (freeWhitepaper || bd.whale ? 'FREE LEVER' : '2X LEVER'),
      };
    };

    const locksOutTab = ctx.craft === 0 && (best?.card?.id === 'hand_offline' || best?.card?.id === 'tab_reject');
    const canGenIgniteLoopNow = Boolean(
      ctx.genIgniteCloneIdx >= 0 && best?.reason !== 'KILL ALL' && best?.reason !== 'CLEAR WAVE'
    );
    if (!best || locksOutTab || canGenIgniteLoopNow || best.score < 800) {
      const tabAct = decideTabAction(!best || locksOutTab);
      if (tabAct) return finalizeAction(tabAct);
    }

    const leverAct = decideLeverAction();
    if (leverAct) return finalizeAction(leverAct);

    if (best) {
      if (!isEndedHolding && best.pickUid != null) {
        lastPickHint = {
          battle: rawB,
          turn: b.turn,
          sourceUid: best.card.uid,
          pickUid: best.pickUid,
          cardId: best.card.id,
          reason: best.reason || 'BEST PICK',
        };
      }
      let mateSeat = -1;
      let toSeat = -1;
      let giveAlly = false;
      if (rawB.far && best.giftAllyBlock) {
        const gSeat = chooseBestShieldGiftMate(bv, b, ctx.seatIncoming);
        if (gSeat >= 0) {
          toSeat = gSeat;
          giveAlly = true;
        }
      } else if (rawB.far && bv.many) {
        if (MATE_TARGET_CARDS.has(best.card.id)) {
          mateSeat = chooseBestCoopMate(bv, b, best.card.id, ctx.seatIncoming);
          if (V7_MATE_TO_CARDS.has(best.card.id) && mateSeat >= 0) toSeat = mateSeat;
        } else if ((b.player?.st?.merge || 0) > 0 && playsThisTurn === 0) {
          mateSeat = chooseBestCoopMate(bv, b, 'p_power', ctx.seatIncoming);
        } else if ((b.player?.st?.bond || 0) > 0) {
          const bDef = CARDS[best.card.id];
          const bSt = bDef ? helpers.getCardStats(b, best.card, bDef) : {};
          if ((bSt.block || 0) > 0 || (bSt.tb || 0) > 0 || (best.card.id === 't_double' && ctx.curBlock > 0)) {
            mateSeat = chooseBestCoopMate(bv, b, 'p_ward', ctx.seatIncoming);
          }
        }
      }
      return finalizeAction({
        type: 'play',
        uid: best.card.uid,
        cardId: best.card.id,
        targetIdx: best.targetIdx,
        pickUid: best.pickUid,
        mateSeat,
        toSeat,
        giveAlly,
        score: best.score,
        reason: best.reason || 'PLAY',
        dragging: false,
      });
    }

    // In real-time Alameda / Dash battles (`b.live` / `b.rule.dash`), there is no End Turn button -> wait cleanly for energy/cards!
    if (isRealtimeBattle) return null;

    // No beneficial playable card left -> end turn (also handles Vim `quit3` 3-click end)
    return finalizeAction({ type: 'end', reason: endReason() });
  };

  const getBattleHint = () => {
    const action = decideBattleAction({ ignoreAutoFlag: true, allowDrag: true });
    if (!action) return null;
    const bv = STATE?.bv;
    const out = { ...action };
    if (out.uid != null) {
      out.cardRect = readElRect(bv?.cards?.get?.(out.uid));
    }
    if (out.pickUid != null) {
      out.pickRect = readElRect(bv?.cards?.get?.(out.pickUid));
    }
    if (out.targetIdx != null && out.targetIdx >= 0) {
      out.targetRect = readUnitTargetRect(bv, out.targetIdx);
    }
    if (out.giveAlly && out.toSeat != null && out.toSeat >= 0) {
      const mateUnit = bv?.units?.get?.(-(out.toSeat + 2));
      out.mateRect = readElRect(mateUnit?.row);
      if (!out.mateRect) out.mateTargetRect = readUnitTargetRect(bv, -(out.toSeat + 2));
      out.mateName = bv?.names?.[out.toSeat] || '';
    } else if (
      out.mateSeat != null &&
      out.mateSeat >= 0 &&
      bv?.many &&
      (out.dragging || out.mateSeat !== bv?.b?.base?.mate)
    ) {
      const mateUnit = bv?.units?.get?.(-(out.mateSeat + 2));
      out.mateRect = readElRect(mateUnit?.row || mateUnit?.el);
      if (!out.mateRect) out.mateTargetRect = readUnitTargetRect(bv, -(out.mateSeat + 2));
      out.mateName = bv?.names?.[out.mateSeat] || '';
    }
    if (out.type === 'end' || out.type === 'unend') {
      out.endRect = readElRect(bv?.endBtn);
    }
    return out;
  };

  const stepAutoBattle = () => {
    const bv = STATE?.bv;
    const rawB = bv?.b;
    if (!bv || !rawB) return false;

    // Co-op WebSocket in-flight guard: wait for server `feed()` to update `rawB.base` (or `bv.ended` flip on un-end,
    // up to 1.8s timeout) so we never double-send the same card or toggle End Turn back off unexpectedly!
    if (rawB.far && pendingRemote) {
      const timedOut = Date.now() - pendingRemote.sentAt >= 1800;
      const sameBattle = pendingRemote.battle === rawB;
      const curTurn = rawB.base?.turn ?? rawB.turn ?? 0;
      const waitingEndedFlip =
        pendingRemote.expectEnded !== undefined &&
        curTurn === pendingRemote.turn &&
        bv.ended !== pendingRemote.expectEnded;
      const waitingBaseChange =
        pendingRemote.expectEnded === undefined && rawB.base === pendingRemote.baseRef;
      if (sameBattle && !timedOut && (waitingEndedFlip || waitingBaseChange)) {
        return false;
      }
      pendingRemote = null;
    }

    const action = decideBattleAction({ ignoreAutoFlag: false, allowDrag: false });
    if (!action) return false;

    const currentTurn = rawB.far ? (rawB.base?.turn ?? rawB.turn ?? 0) : rawB.turn;
    if (rawB !== autoLastBattle || currentTurn !== autoLastTurn) {
      autoLastBattle = rawB;
      autoLastTurn = currentTurn;
      autoPlaysThisTurn = 0;
      autoUnendsThisTurn = 0;
      turnUsedCloneLoop = false;
      lastUnendSig = '';
    }
    if (action.reason === 'CLONE LOOP' || action.reason === 'GEN LOOP') {
      turnUsedCloneLoop = true;
    }

    const markRemoteSent = (extra = {}) => {
      if (rawB.far) {
        pendingRemote = {
          battle: rawB,
          baseRef: rawB.base,
          turn: currentTurn,
          sentAt: Date.now(),
          ...extra,
        };
      }
    };

    if (action.type === 'unend') {
      if (!rawB.far || !bv.ended || bv.timeup || bv.endBtn?.disabled) return false;
      autoUnendsThisTurn++;
      lastUnendSig = action.stateSig || '';
      bv.end?.();
      markRemoteSent({ expectEnded: false });
      return true;
    }

    if (action.type === 'popup') {
      if (doc) {
        const pop = doc.querySelector('.popup, .w10');
        const closeBtn = pop?.querySelector('button');
        if (closeBtn) {
          closeBtn.click();
          markRemoteSent();
          return true;
        }
        if (pop && !rawB.far) pop.remove();
      }
      if (typeof rawB.closePopup === 'function') rawB.closePopup();
      else rawB.popupCount = Math.max(0, (rawB.popupCount || 0) - 1);
      markRemoteSent();
      return true;
    }

    if (action.type === 'stuff') {
      bv.doStuff(action.uid, action.slot);
      markRemoteSent();
      return true;
    }

    if (action.type === 'untrash') {
      rawB.untrash(action.uid);
      if (!rawB.far) bv.pump();
      markRemoteSent();
      return true;
    }

    if (action.type === 'generate') {
      if (rawB.generate(action.pickIdx)) {
        autoPlaysThisTurn++;
        if (!rawB.far) bv.pump();
        markRemoteSent();
        return true;
      }
      return false;
    }

    if (action.type === 'tab') {
      if (rawB.far) {
        rawB.tab();
        autoPlaysThisTurn++;
        markRemoteSent();
        return true;
      }
      if (rawB.tab()) {
        autoPlaysThisTurn++;
        bv.pump();
        return true;
      }
      return false;
    }

    if (action.type === 'lever') {
      if (rawB.far) {
        rawB.pullLever?.();
        markRemoteSent();
        return true;
      }
      if (rawB.pullLever?.()) {
        bv.pump();
        return true;
      }
      return false;
    }

    if (action.type === 'play') {
      if (rawB.far) {
        // Always set or clear `rawB.to` so manual V7 drag-to-ally state never leaks into Auto Battle plays!
        rawB.to = action.toSeat != null && action.toSeat >= 0 ? action.toSeat : undefined;
        if (bv.many && action.mateSeat != null && action.mateSeat >= 0 && action.mateSeat !== rawB.base?.mate) {
          rawB.send?.('pal', { to: action.mateSeat });
        }
      }
      const playedOk = rawB.play(action.uid, action.targetIdx, action.pickUid);
      if (rawB.far) rawB.to = undefined;
      const isRealtimePlay = Boolean(rawB.live || rawB.rule?.live || rawB.rule?.dash || bv.dash);
      if (playedOk) {
        if (!isRealtimePlay) autoPlaysThisTurn++;
        if (!rawB.far) {
          if (bv.run?.stats) bv.run.stats.cards++;
          bv.pump();
        }
        markRemoteSent();
        return true;
      }
      // Fallback: if play failed unexpectedly, still try ending turn if no other card works
      if (!isRealtimePlay && (!rawB.far || !bv.ended)) {
        bv.end?.();
        markRemoteSent();
      }
      return true;
    }

    if (action.type === 'end') {
      if (rawB.far && bv.ended) return false;
      const vimPending = !!(bv.q3 && bv.quitLeft > 1);
      bv.end?.();
      if (!vimPending) markRemoteSent();
      return true;
    }

    return false;
  };

  if (!H._noAutoLoop && typeof setTimeout === 'function') {
    const tickAuto = () => {
      let acted = false;
      try { acted = stepAutoBattle(); } catch {}
      const sp = isOnlineMode(S) ? 1 : Math.max(1, Number(H.cfg.speedMult) || 1);
      const delay = H.cfg.autoBattle
        ? Math.max(70, Math.round((acted ? (isOnlineMode(S) ? 260 : 220) : 140) / sp))
        : 350;
      setTimeout(tickAuto, delay);
    };
    setTimeout(tickAuto, 350);
  }

  return { stepAutoBattle, getBattleHint };
}
