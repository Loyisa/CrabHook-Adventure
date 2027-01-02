// Smart Auto Battle & Battle Play Advisor controller:
// Pure side-effect-free `decideBattleAction` shared by `getBattleHint()` (Play Advisor) and `stepAutoBattle()` (Auto Battle).

import { isOnlineMode, isSpectating } from '../online.js';
import { ensureLiveFeedHooked, ensureQuickHooked } from '../hooks.js';
import { createAutoHelpers } from './helpers.js';
import { analyzeTurnContext } from './core/context.js';
import { evaluateCard } from './core/evaluate.js';
import { selectBestCandidate } from './core/ordering.js';
import { PLANNERS } from './modes/index.js';
import { ch1HardMode } from './modes/ch1Hard.js';
import { evalTabCardValue, checkCh2TabLethal, decideCh2TabAction } from './modes/ch2.js';
import { decideCh3LeverAction } from './modes/ch3.js';
import { decideCh4PreAction } from './modes/ch4.js';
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
  let turnUsedEnergyCycle = false;
  let lastUnendSig = '';
  let lastPickHint = null;
  let pendingRemote = null;
  let lastFallbackQteTap = 0;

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
      .map(e => `${e.i}:${e.hp}:${e.block || 0}:${e.st?.vuln || 0}:${e.st?.shell || 0}:${e.st?.siren || 0}:${e.st?.bp || 0}`)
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

  const decideBattleAction = ({ ignoreAutoFlag = false, allowDrag = false, debug = false } = {}) => {
    if ((!ignoreAutoFlag && !H.cfg.autoBattle) || !CARDS) return null;
    if (isSpectating(S)) return null;
    const bv = STATE?.bv;
    const rawB = bv?.b;
    if (!bv || !rawB || rawB.over || rawB.paused || bv.pumping) return null;
    ensureLiveFeedHooked(bv, CARDS);
    ensureQuickHooked(bv);
    if (!allowDrag && bv.drag) return null;

    const liveObj = bv.live && typeof bv.live === 'object' ? bv.live : null;
    const coopReady = liveObj ? (liveObj.on && !liveObj.walking) : Boolean(bv.begun || bv.live);
    if (rawB.far && (!coopReady || bv.down || bv.timeup)) return null;
    if (!rawB.far && liveObj && (!liveObj.on || liveObj.walking)) return null;
    const isEndedHolding = Boolean(rawB.far && bv.ended);
    if (isEndedHolding && bv.endBtn?.disabled) return null;

    const effH = getEffH();

    // In-battle manual `pick` modal (`.modal .row > button.card[data-uid]`) hint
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
          const sourceCard = (bCheck.hand || []).find(c => !modalUids.has(c.uid) && CARDS[c.id]?.pick);
          if (sourceCard) {
            const aliveCheck = bCheck.alive();
            const ctxCheck = aliveCheck.length ? analyzeTurnContext(effH, S, helpers, bCheck, aliveCheck, autoPlaysThisTurn) : null;
            const clCheck = ctxCheck?.cloneLoop || {};
            const sDef = CARDS[sourceCard.id];
            const sCost = Number(bCheck.cost(sourceCard)) || 0;
            const isSuper = Boolean(
              clCheck.cloneForkSuperActive &&
                !clCheck.hasReadyFreeSuperPayload &&
                ((clCheck.superLoopState === 'A' && sDef.id === 'clone' && (sCost === 0 || clCheck.canPay1IgniteCloneLoop)) ||
                  (clCheck.superLoopState === 'B' && sDef.id === 'fork_fork' && sourceCard.up && sCost === 0) ||
                  (clCheck.superLoopState === 'C' && sDef.id === 'clone' && sCost === 0))
            );
            const superPick = !isSuper ? null : clCheck.superLoopState === 'A' ? 'fork_fork' : clCheck.superLoopState === 'B' ? 'clone' : 'payload';
            const allowLoop = Boolean(
              !isSuper &&
                clCheck.cloneLoopActive &&
                ((sDef.id === 'clone' && (clCheck.cloneLoopReady ? sCost === 0 : clCheck.canPay1IgniteCloneLoop)) ||
                  (sDef.id === 'fork_fork' && clCheck.canForkIgniteLoop))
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

    if (doc && doc.querySelector('.modal, #talk, #settings:not([hidden]), #ad4:not([hidden]), #dead:not([hidden]), #board:not([hidden]), #home:not([hidden]), #inspect:not([hidden])')) return null;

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

    const finalizeAction = (chosen, trace = null) => {
      if (!isEndedHolding) {
        return trace && chosen ? { ...chosen, trace } : chosen;
      }
      if (!chosen || chosen.type === 'end') return null;
      let reason = 'NEW PLAY';
      if (chosen.type === 'popup') reason = 'CLOSE POPUP';
      else if (chosen.type === 'answer') reason = chosen.reason || 'ANSWER PERM';
      else if (chosen.type === 'buyOut') reason = chosen.reason || 'EXIT CAGE';
      else if (chosen.type === 'tab' || chosen.type === 'generate') reason = 'USE TAB';
      else if (chosen.type === 'play' && b.energy > 0) {
        const cardObj = (b.hand || []).find(c => c.uid === chosen.uid);
        const cst = cardObj ? b.cost(cardObj) : 0;
        if (cst === 'X' || (Number(cst) || 0) > 0) reason = 'NEW ENERGY';
      }
      const unendAct = {
        type: 'unend',
        reason,
        stateSig: endedStateSig,
        nextType: chosen.type,
        nextCardId: chosen.cardId || '',
      };
      return trace ? { ...unendAct, trace } : unendAct;
    };

    const endReason = () => (bv.q3 && bv.quitLeft > 1 ? `CLICK ${bv.quitLeft}X` : 'END TURN');

    // 1. Pre-turn early actions (Windows popups, C++ Cheater Inspector)
    const earlyAct = ch1HardMode.preTurnAction({ S, b, bv, phase: 'early', playsThisTurn, maxPlaysLimit: MAX_PLAYS_PER_TURN, endReason });
    if (earlyAct) return finalizeAction(earlyAct);

    const alive = b.alive();
    const hasPurgeScreen = Boolean(b.enemies?.some(e => e?.alive && e?.def?.screen));
    const isRealtimeBattle = Boolean(b.live || b.rule?.live || b.rule?.dash || bv.dash);
    if (!alive.length && !b.live && !hasPurgeScreen) return null;

    // 2. Hard Mode `halt` bug immediately ends remaining plays for this turn
    if (b.flags?.halt) {
      return isRealtimeBattle
        ? null
        : finalizeAction({ type: 'end', reason: bv.q3 && bv.quitLeft > 1 ? `CLICK ${bv.quitLeft}X` : 'HALTED' });
    }

    // 3. Omega Phase 1 (`flags.compile`)
    const compileAct = ch1HardMode.preTurnAction({ S, b, bv, phase: 'compile', playsThisTurn, maxPlaysLimit: MAX_PLAYS_PER_TURN, endReason });
    if (compileAct) return finalizeAction(compileAct);

    // 4. Analyze turn context & lazily activate mode plugins
    const ctx = analyzeTurnContext(effH, S, helpers, b, alive, playsThisTurn);
    const cl = ctx.cloneLoop || {};
    const ch2 = ctx.ch2 || {};
    const seatIncoming = ctx.coop?.seatIncoming || (s => helpers.getSeatIncomingDmg(b, s, alive, ctx.incomingDmg));

    // Anti-infinite-loop guard (expanded cleanly for finite `clone` loop & `clone`+`fork_fork+` super-loop payoffs)
    const exhaustSoFar = b.far ? (b.exhaustCount || 0) : (b.exhaust?.length || 0);
    const hadCloneLoopThisTurn = Boolean(
      (sameTurn && turnUsedCloneLoop) ||
        cl.cloneLoopAvailable ||
        cl.cloneForkSuperActive ||
        (exhaustSoFar >= 6 && b.hand.some(c => c.temp))
    );
    const hadEnergyCycleThisTurn = Boolean(
      (sameTurn && turnUsedEnergyCycle) || ctx.hasSafeEnergyCycleInDeck
    );
    const maxPlaysLimit =
      cl.cloneLoopDirectKill || cl.cloneForkSuperActive || cl.cloneLoopThermalXCost
        ? (b.far ? 60 : 140)
        : hadEnergyCycleThisTurn
          ? (b.far ? 36 : 72)
          : hadCloneLoopThisTurn
            ? (b.far ? 36 : 56)
            : MAX_PLAYS_PER_TURN;
    ctx.xCostHoldLimit = Math.max(4, maxPlaysLimit - 4);
    if (!isRealtimeBattle && playsThisTurn >= maxPlaysLimit) {
      return finalizeAction({ type: 'end', reason: endReason() });
    }

    // 5. Evaluate all playable cards in hand & solve explicit DAG ordering constraints
    const gatedLog = debug ? [] : null;
    const candidates = [];
    for (const card of b.hand) {
      const candidate = evaluateCard(effH, S, helpers, b, alive, ctx, card, { gatedLog });
      if (candidate) candidates.push(candidate);
    }

    const buildTrace = (winnerAction, orderTrace = null, plannerTrace = null) =>
      debug
        ? {
            activeModes: ctx.activeModes.map(m => m.id),
            gated: gatedLog,
            candidates: candidates.map(c => ({
              id: c.card.id || 'urge',
              uid: c.card.uid,
              score: c.score,
              reason: c.reason,
              targetIdx: c.targetIdx,
              pickUid: c.pickUid,
            })),
            planner: plannerTrace,
            orderEdges: orderTrace?.orderEdges || [],
            droppedCycles: orderTrace?.droppedCycles || [],
            winner: winnerAction
              ? {
                  type: winnerAction.type,
                  cardId: winnerAction.cardId || '',
                  uid: winnerAction.uid ?? null,
                  score: winnerAction.score ?? null,
                  reason: winnerAction.reason || '',
                }
              : null,
          }
        : null;

    // DeepSeek `#genpick` panel open manually -> highlight best card inside it
    if (ignoreAutoFlag && b.gen && b.recent?.length && doc?.querySelector('#genpick .row > button')) {
      const genIdx = cl.genIgniteCloneIdx ?? -1;
      if (genIdx >= 0 && b.recent[genIdx]) {
        const act = { type: 'generate', pickIdx: genIdx, cardId: b.recent[genIdx]?.id || '', reason: 'GEN LOOP' };
        return finalizeAction(act, buildTrace(act));
      }
      let pickIdx = 0;
      let pickVal = -1;
      for (let i = 0; i < b.recent.length; i++) {
        const v = evalTabCardValue(effH, S, helpers, b, alive, ctx, b.recent[i]);
        if (v > pickVal) { pickVal = v; pickIdx = i; }
      }
      const act = { type: 'generate', pickIdx, cardId: b.recent[pickIdx]?.id || '', reason: `GEN #${pickIdx + 1}` };
      return finalizeAction(act, buildTrace(act));
    }

    // Dynamic drag-target highlight in Hint mode
    if (allowDrag && bv.drag && bv.drag.uid != null) {
      const dragCard = b.hand.find(c => c.uid === bv.drag.uid);
      const dragDef = dragCard ? CARDS[dragCard.id] : null;
      if (dragCard && dragDef) {
        const dragEval =
          candidates.find(c => c.card.uid === dragCard.uid) ||
          evaluateCard(effH, S, helpers, b, alive, ctx, dragCard);
        if (dragCard.urge == null && dragDef.target === 'enemy') {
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
        const dragGiftSeat =
          rawB.far && dragEval?.giftAllyBlock
            ? chooseBestShieldGiftMate(bv, b, seatIncoming)
            : -1;
        const dragMateSeat =
          rawB.far && bv.many && dragGiftSeat < 0 && V7_MATE_TO_CARDS.has(dragCard.id)
            ? chooseBestCoopMate(bv, b, dragCard.id, seatIncoming)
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

    // 5a. Chapter 4 interactive UI actions (`perm` permission answer / `cage` buyout)
    const ch4PreAct = decideCh4PreAction({ H: effH, S, helpers, b, alive, ctx, candidates });
    if (ch4PreAct) return finalizeAction(ch4PreAct, buildTrace(ch4PreAct));

    // 5b. Thin local combination planners (exact multi-card lethal & unified threshold interrupts)
    let plannerResult = null;
    for (const planner of PLANNERS) {
      if (typeof planner?.plan === 'function') {
        plannerResult = planner.plan({ H: effH, S, helpers, b, alive, ctx, candidates, debug });
        if (plannerResult?.action) break;
      }
    }

    let best = null;
    let orderTrace = null;
    const plannerTrace = plannerResult?.plannerTrace || null;

    if (plannerResult?.action?.type === 'lever') {
      return finalizeAction(plannerResult.action, buildTrace(plannerResult.action, null, plannerTrace));
    }
    if (plannerResult?.action?.type === 'play') {
      best = plannerResult.action;
    } else {
      const orderRules = [];
      // When `leader` breakpoint (`bp`) will cancel the very next card, NEVER let enabler orderRules
      // push precious powers/buffs (`ad_root`/`rv_patch`/`vuln`/etc.) ahead of the junk/filler sacrifice!
      if (!ctx.ch4?.isNextCardBpCancelled) {
        for (const mode of ctx.activeModes) {
          if (mode.orderRules?.length) orderRules.push(...mode.orderRules);
        }
      }
      const dagRes = selectBestCandidate(b, ctx, candidates, orderRules, { debug });
      best = dagRes.winner;
      orderTrace = dagRes.trace;
    }

    // 6. Chapter 2 Tab completion (`copilot` replay / `deepseek` generate)
    // Free zero-hallucination Copilot `Tab` lethal takes priority over non-lethal plays even when `best.score >= 800`!
    if (best?.reason !== 'KILL ALL' && best?.reason !== 'LETHAL LINE') {
      const tabLethal = checkCh2TabLethal(effH, S, helpers, b, alive, ctx);
      if (tabLethal) return finalizeAction(tabLethal, buildTrace(tabLethal, orderTrace, plannerTrace));
    }
    if (!plannerResult || plannerResult.plannerKind === 'budget') {
      const locksOutTab = (ch2.craft || 0) === 0 && (best?.card?.id === 'hand_offline' || best?.card?.id === 'tab_reject');
      const canGenIgniteLoopNow = Boolean(
        (cl.genIgniteCloneIdx ?? -1) >= 0 && best?.reason !== 'KILL ALL' && best?.reason !== 'CLEAR WAVE'
      );
      if (!best || locksOutTab || canGenIgniteLoopNow || best.score < 800) {
        const tabAct = decideCh2TabAction(effH, S, helpers, b, alive, ctx, best, !best || locksOutTab);
        if (tabAct) return finalizeAction(tabAct, buildTrace(tabAct, orderTrace, plannerTrace));
      }

      // 7. Chapter 3 Leverage (`Tab` -> `b.pullLever()`)
      const leverAct = decideCh3LeverAction(effH, S, helpers, b, alive, ctx, best);
      if (leverAct) return finalizeAction(leverAct, buildTrace(leverAct, orderTrace, plannerTrace));
    }

    // 8. Play winning candidate card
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
        const gSeat = chooseBestShieldGiftMate(bv, b, seatIncoming);
        if (gSeat >= 0) {
          toSeat = gSeat;
          giveAlly = true;
        }
      } else if (rawB.far && bv.many) {
        if (MATE_TARGET_CARDS.has(best.card.id)) {
          mateSeat = chooseBestCoopMate(bv, b, best.card.id, seatIncoming);
          if (V7_MATE_TO_CARDS.has(best.card.id) && mateSeat >= 0) toSeat = mateSeat;
        } else if ((b.player?.st?.merge || 0) > 0 && (b.playedThisTurn || 0) === 0) {
          mateSeat = chooseBestCoopMate(bv, b, 'p_power', seatIncoming);
        } else if ((b.player?.st?.bond || 0) > 0) {
          const bDef = CARDS[best.card.id];
          const bSt = bDef ? helpers.getCardStats(b, best.card, bDef) : {};
          if ((bSt.block || 0) > 0 || (bSt.tb || 0) > 0 || (best.card.id === 't_double' && ctx.curBlock > 0)) {
            mateSeat = chooseBestCoopMate(bv, b, 'p_ward', seatIncoming);
          }
        }
      }
      const playAct = {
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
      };
      return finalizeAction(playAct, buildTrace(playAct, orderTrace, plannerTrace));
    }

    // Real-time Alameda / Dash battles have no End Turn button
    if (isRealtimeBattle) return null;

    const endAct = { type: 'end', reason: endReason() };
    return finalizeAction(endAct, buildTrace(endAct, orderTrace, plannerTrace));
  };

  const getBattleHint = ({ debug = false } = {}) => {
    const action = decideBattleAction({ ignoreAutoFlag: true, allowDrag: true, debug });
    if (!action) return null;
    const bv = STATE?.bv;
    const out = { ...action };
    if (out.uid != null) out.cardRect = readElRect(bv?.cards?.get?.(out.uid));
    if (out.pickUid != null) out.pickRect = readElRect(bv?.cards?.get?.(out.pickUid));
    if (out.targetIdx != null && out.targetIdx >= 0) out.targetRect = readUnitTargetRect(bv, out.targetIdx);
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
    if (out.type === 'end' || out.type === 'unend') out.endRect = readElRect(bv?.endBtn);
    return out;
  };

  const stepAutoBattle = () => {
    const bv = STATE?.bv;
    const rawB = bv?.b;
    if (!bv || !rawB) return false;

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
      if (sameBattle && !timedOut && (waitingEndedFlip || waitingBaseChange)) return false;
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
      turnUsedEnergyCycle = false;
      lastUnendSig = '';
    }
    if (action.reason === 'CLONE LOOP' || action.reason === 'GEN LOOP') {
      turnUsedCloneLoop = true;
    }
    if (action.reason === 'ENERGY' || action.reason === 'DRAW' || (rawB.energy || 0) >= 6) {
      turnUsedEnergyCycle = true;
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

    if (action.type === 'answer') {
      if (typeof rawB.answer === 'function') {
        rawB.answer(Boolean(action.yes));
        if (!rawB.far) bv.pump?.();
        markRemoteSent();
        return true;
      }
      return false;
    }

    if (action.type === 'buyOut') {
      if (typeof rawB.buyOut === 'function' && rawB.buyOut(action.key)) {
        if (!rawB.far) bv.pump?.();
        markRemoteSent();
        return true;
      }
      return false;
    }

    if (action.type === 'play') {
      if (rawB.far) {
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

  const fireQtePointerDown = btn => {
    if (!btn || btn.disabled) return false;
    if (typeof btn.dispatchEvent === 'function') {
      const EvtCtor = typeof PointerEvent === 'function' ? PointerEvent : (typeof Event === 'function' ? Event : null);
      if (EvtCtor) {
        btn.dispatchEvent(new EvtCtor('pointerdown', { bubbles: true, cancelable: true }));
        return true;
      }
    }
    if (typeof btn.onpointerdown === 'function') {
      btn.onpointerdown({ preventDefault() {}, stopPropagation() {} });
      return true;
    }
    if (typeof btn.click === 'function') {
      btn.click();
      return true;
    }
    return false;
  };

  // V15 Co-op real-time QTE auto-solver (`ring`, `dots`, `mash`, `team`) when Auto Battle is enabled.
  const stepAutoQte = nowMs => {
    const bv = STATE?.bv;
    if (bv) ensureQuickHooked(bv);
    if (!H.cfg.autoBattle || !doc || isSpectating(S)) {
      if (bv && isSpectating(S)) bv._chaQuick = null;
      return false;
    }
    const rawB = bv?.b;
    if (!bv || !rawB || rawB.over || bv.down || bv.timeup) {
      if (bv) bv._chaQuick = null;
      return false;
    }
    const now = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const q = bv._chaQuick;
    if (q) {
      if (now > q.due + (q.kind === 'team' ? 600 : 450)) {
        bv._chaQuick = null;
        return false;
      }
      if (q.kind === 'ring') {
        const ringBtn = doc.querySelector('#quick button.qte.ring:not(:disabled)');
        if (!ringBtn) {
          if (now - q.openedAt > 300) bv._chaQuick = null;
          return false;
        }
        const leadMs = Math.min(30, Math.max(10, Math.round((q.win || 0.2) * 150)));
        if (now < q.due - leadMs) return 'wait';
        const hit = fireQtePointerDown(ringBtn);
        bv._chaQuick = null;
        return hit;
      }
      if (q.kind === 'dots') {
        const dotBtn = doc.querySelector('#quick button.qte.dot.on:not(:disabled)');
        if (!dotBtn) {
          if (now - q.openedAt > 300) bv._chaQuick = null;
          return false;
        }
        if (now - (q.lastTapAt || 0) < 75) return 'wait';
        q.lastTapAt = now;
        return fireQtePointerDown(dotBtn);
      }
      if (q.kind === 'mash' || q.kind === 'team') {
        const mashBtn = doc.querySelector('#quick button.qte.mash:not(:disabled)');
        if (!mashBtn) {
          if (now - q.openedAt > 300) bv._chaQuick = null;
          return false;
        }
        if (now > q.due) return false;
        if (now - (q.lastTapAt || 0) < 65) return 'wait';
        q.lastTapAt = now;
        return fireQtePointerDown(mashBtn);
      }
      return false;
    }
    // Fallback when Auto Battle is toggled ON mid-QTE:
    // - `ring`: read exact remaining ms from Web Animations timing (`duration = secs*1000 + 260`)
    // - `dots` / `mash` / `team`: tap active button at safe cadence
    const ringBtn = doc.querySelector('#quick button.qte.ring:not(:disabled)');
    if (ringBtn) {
      const anim = ringBtn.querySelector?.('u')?.getAnimations?.()?.[0];
      const dur = Number(anim?.effect?.getTiming?.()?.duration);
      const cur = Number(anim?.currentTime);
      if (dur > 260 && Number.isFinite(cur)) {
        const targetMs = dur - 260;
        if (cur < targetMs - 25) return 'wait';
        if (cur <= targetMs + 190) return fireQtePointerDown(ringBtn);
      }
      return false;
    }
    const fallbackBtn =
      doc.querySelector('#quick button.qte.dot.on:not(:disabled)') ||
      doc.querySelector('#quick button.qte.mash:not(:disabled)');
    if (!fallbackBtn) return false;
    if (now - lastFallbackQteTap < 70) return 'wait';
    lastFallbackQteTap = now;
    return fireQtePointerDown(fallbackBtn);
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

    const tickQte = () => {
      let res = false;
      try { res = stepAutoQte(); } catch {}
      const active = Boolean(res || STATE?.bv?._chaQuick);
      const delay = H.cfg.autoBattle
        ? (active ? 25 : (STATE?.bv?.b?.far && !STATE.bv.b.over ? 120 : 350))
        : 350;
      setTimeout(tickQte, delay);
    };
    setTimeout(tickQte, 200);
  }

  return { stepAutoBattle, stepAutoQte, getBattleHint };
}
