// Route selection, camp/event choices, shop services, and Hard Mode AI Forge evaluation.

import { isJunkCard, normCardId, BASIC_FILLERS } from '../cards/meta.js';
import { analyzeRunProfile } from './profile.js';
import { clamp, compressHigh, createReasonTracker, getCardSkipThreshold, isHardBillTight } from './shared.js';
import { scoreCardPick } from './cardPick.js';
import { scoreCardUpgrade, scoreCardRemove, scoreCardCopy } from './upgradeRemove.js';

export function scoreRouteChoice(routeInput, profile, S) {
  const { CARDS } = S;
  const rule = routeInput?.rule || 'none';
  const perk = routeInput?.perk || '';
  const reasons = createReasonTracker();
  let score = 50;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  const upgradeableCount = (profile.run?.deck || []).filter(
    c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0 && !BASIC_FILLERS.has(normCardId(c.id))
  ).length;

  // 1. Floor Perk value
  switch (perk) {
    case 'relic':
      add(24, 'Free Relic');
      break;
    case 'up':
      add(upgradeableCount >= 2 ? 20 : 10, 'Upgrade 2x');
      break;
    case 'trim':
      if (profile.junks > 0 || profile.deckSize >= 20) add(26, 'Thin 2 Cards');
      else if (profile.deckSize >= 14) add(22, 'Thin 2 Cards');
      else add(8, 'Thin 2 Cards');
      break;
    case 'card':
      if (profile.deckSize >= 24) add(8, 'Thick Deck');
      else if (profile.deckSize >= 18) add(12, 'Epic+ Card');
      else add(17, 'Epic+ Card');
      break;
    case 'heal':
      if (profile.godMode || profile.isDarkSlay) add(-12, profile.godMode ? 'God Mode' : 'Full Heal Mode');
      else if (profile.hpPct < 0.45) add(36, 'Low HP Heal');
      else if (profile.hpPct < 0.75) add(18, 'Heal 40%');
      else add(-6, 'High HP');
      break;
    case 'body':
      add(!profile.godMode && profile.hpPct < 0.65 ? 18 : 13, '+8 MaxHP');
      break;
    case 'gold':
      add(12, '+110 Gold');
      break;
    default:
      break;
  }

  // 2. Floor Rule value (synergy with relics, deck, and HP)
  switch (rule) {
    case 'dark':
      add(18, '+2 Free Chests');
      break;
    case 'warm':
      add(profile.playerClass === 'tank' ? 18 : 14, '+16 Start Blk');
      break;
    case 'funded':
      add(10, '2x Gold Econ');
      break;
    case 'leak':
      if (profile.relics.has('bucket') || profile.relics.has('gitignore') || profile.noJunk || profile.idCounts.has('gc')) {
        add(20, 'Free 2 Chests');
      } else {
        add(-10, 'Leak Junk');
      }
      break;
    case 'oom':
      if (profile.draws >= 3 || profile.relics.has('ssd') || profile.highCost >= 3) add(12, '+1E Engine');
      else if (profile.draws <= 1) add(-12, 'Low Draw');
      break;
    case 'micro':
      if (profile.aoes >= 2) add(10, 'AoE +40%G');
      else add(-8, 'Extra Pod');
      break;
    case 'boost':
      if (profile.godMode || (profile.attacks >= 6 && profile.hpPct >= 0.65)) add(8, '+25% Burst');
      else if (profile.hpPct < 0.5) add(-14, '+25% Foe Dmg');
      break;
    case 'nolog':
      if (profile.isCoop) add(-12, 'Hidden Intents');
      else add(6, '4-Card Picks');
      break;
    case 'friday':
      if (!profile.godMode && profile.hpPct < 0.55) add(-14, '+20% Foe Dmg');
      else add(4, '+50% Gold');
      break;
    case 'gray':
      if (!profile.godMode && profile.hpPct < 0.55) add(4, '+6 Heal/Fight');
      else add(-12, 'Extra Affix');
      break;
    case 'none':
      add(4, 'Safe Floor');
      break;
    default:
      break;
  }

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id: `${rule}:${perk}`,
    kind: 'route',
    score: finalScore,
    _raw: rawScore,
    affordable: true,
    price: 0,
    reasons: top,
    tag: top.join(' / ') || 'Good Route',
  };
}

export function scoreEventChoice(choiceInput, profile, S) {
  const { CARDS } = S;
  const id = typeof choiceInput === 'string' ? choiceInput : (choiceInput?.id || '');
  const price = Number(choiceInput?.price) || 0;
  const affordable = choiceInput?.poor ? false : (price <= 0 || profile.gold >= price);
  const deck = profile.run?.deck || [];
  const hard = profile.run?.hard || null;
  const hp = profile.hp || 0;
  const maxHp = profile.maxHp || 75;
  const hpPct = profile.hpPct ?? (maxHp > 0 ? hp / maxHp : 1);
  const god = Boolean(profile.godMode);

  const upgradeableAll = deck.filter(
    c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0
  );
  const upgradeableGood = upgradeableAll.filter(c => !BASIC_FILLERS.has(normCardId(c.id)));
  const basicCount = deck.filter(c => c.id === 'println' || c.id === 'borrowck').length;
  const debtCount = deck.filter(c => c.id === 'debt').length;

  const hardBillLeft = hard?.left != null ? Number(hard.left) : null;
  const hardBillNo = Number(hard?.no || 1);
  const hardNextBill = 35 + Math.max(0, hardBillNo - 1) * 4;
  const billRiskAfterSpend = spend => isHardBillTight(profile, spend);

  const bestUpgradeInDeck = () => {
    let best = null;
    for (const c of upgradeableAll) {
      const r = scoreCardUpgrade(c, profile, S);
      if (!best || r.score > best.score) best = r;
    }
    return best;
  };
  const bestRemoveInDeck = () => {
    let best = null;
    for (const c of deck) {
      const r = scoreCardRemove(c, profile, S);
      if (!best || r.score > best.score) best = r;
    }
    return best;
  };
  const bestCopyInDeck = () => {
    let best = null;
    for (const c of deck) {
      const r = scoreCardCopy(c, profile, S);
      if (!best || r.score > best.score) best = r;
    }
    return best;
  };

  let score = 50;
  let tag = 'Balanced';
  const set = (sc, label) => {
    score = sc;
    tag = label;
  };

  switch (id) {
    // --- Opening Boon (`boon`) ---
    case 'boon_pack':
      set(84, 'Epic+ Pick');
      break;
    case 'boon_random':
      set(79, 'Free Relic');
      break;
    case 'boon_fund':
      set(hard ? 81 : 72, '+90 Gold');
      break;
    case 'boon_bless':
      set(god ? 42 : (profile.playerClass === 'tank' ? 74 : 64), '+12 MaxHP');
      break;
    case 'boon_book':
      set(46, 'Starters Only');
      break;

    // --- Campfire (`camp`: Ch1 / Endless / Ch2 / Co-op) ---
    case 'camp_purge':
      if (debtCount >= 2) set(94, `Purge ${debtCount} Debt`);
      else if (debtCount === 1) set(86, 'Purge Debt+1');
      else if (profile.junks >= 1 || profile.deckSize >= 14) set(76, 'Thin Deck');
      else set(60, 'Remove Card');
      break;
    case 'camp_remove': {
      const bestRm = bestRemoveInDeck();
      if (profile.junks >= 1 || (bestRm && (bestRm.id === 'debt' || isJunkCard(CARDS, bestRm.id)))) {
        set(Math.min(92, 86 + (profile.junks >= 2 ? 4 : 0)), 'Remove Junk');
      } else if (deck.length <= 5) {
        set(20, 'Deck Too Thin');
      } else {
        const deckBonus = profile.deckSize >= 20 ? 12 : profile.deckSize >= 14 ? 6 : 0;
        if (
          bestRm?.reasons?.some(r => r === 'Halt Bug' || r === 'Deletes Deck' || r === 'Blood Bug' || r === 'Bad Bug')
        ) {
          set(clamp(Math.round(bestRm.score + 2), 82, 91), 'Shred Bug Card');
        } else if (bestRm?.reasons?.includes('Dead Card') || bestRm?.reasons?.includes('Duplicate Power')) {
          set(clamp(Math.round(bestRm.score + 4), 76, 86), bestRm.reasons[0]);
        } else {
          const baseRm = bestRm ? Math.max(66, bestRm.score) : 66;
          set(clamp(Math.round(baseRm + deckBonus), 58, 86), profile.deckSize >= 14 ? 'Thin Deck' : 'Remove Starter');
        }
      }
      break;
    }
    case 'camp_heal':
      if (god || profile.isDarkSlay) set(18, god ? 'God Mode' : 'Full Heal Mode');
      else if (hpPct < 0.45) set(92, 'Critical Heal');
      else if (hpPct < 0.65) set(80, 'Heal 50%');
      else if (hpPct < 0.8) set(56, 'Top Off HP');
      else set(26, 'High HP');
      break;
    case 'camp_up': {
      const bestUp = bestUpgradeInDeck();
      if (!bestUp || bestUp.score <= 5) {
        set(15, 'Nothing To Up');
      } else if (bestUp.score >= 82) {
        set(clamp(Math.round(bestUp.score + 4), 84, 91), bestUp.reasons?.[0] ? `Up: ${bestUp.reasons[0]}` : 'Upgrade Core');
      } else if (bestUp.score >= 68) {
        set(clamp(Math.round(bestUp.score + 10), 78, 86), bestUp.reasons?.[0] ? `Up: ${bestUp.reasons[0]}` : 'Upgrade Core');
      } else if (upgradeableGood.length >= 1) {
        set(Math.max(74, Math.round(bestUp.score + 12)), 'Upgrade Card');
      } else {
        set(clamp(Math.round(bestUp.score + 4), 48, 62), 'Starter Up');
      }
      break;
    }
    case 'camp_max':
      set(god ? 36 : (hpPct >= 0.72 ? 73 : 62), '+MaxHP & Heal');
      break;
    case 'camp_skip':
      set(20, 'Save Rest');
      break;
    case 'ops_bluff_pass':
      if (hpPct < 0.65 || profile.deckSize >= 13) set(86, 'Skip / Ghost Route');
      else set(80, 'Safe / Ghost Route');
      break;
    case 'ops_bluff_fight':
      if (!god && hpPct < 0.45) set(34, 'Low HP Risk');
      else if (profile.deckSize < 12 && hpPct >= 0.75) set(76, 'Fight For Loot');
      else set(62, 'Fight / Breaks Ghost');
      break;

    // --- Hard Mode ATM (`atm`) ---
    case 'atm_pay':
      set(affordable ? 95 : 10, affordable ? 'Restore Pro' : 'Need Gold');
      break;
    case 'atm_early': {
      const left = hardBillLeft ?? 25;
      if (!affordable) set(10, 'Need Gold');
      else if (left <= 18) set(86, 'Save 20%');
      else if (left <= 30) set(58, 'Early 20% Off');
      else set(28, 'Wastes Steps');
      break;
    }
    case 'atm_leave': {
      const left = hardBillLeft ?? 25;
      if (hard?.free) set(40, 'Stay Free Plan');
      else if (left > 30) set(72, 'Wait Closer');
      else if (left <= 18 && profile.gold >= Math.round(hardNextBill * 0.8)) set(34, 'Misses 20% Off');
      else set(54, 'Keep Gold');
      break;
    }

    // --- 12 Mystery Events (`ae` / `sV`) ---
    case 'ev_script_risk':
      if (!god && hp <= 22) set(18, 'Lethal Risk');
      else if ((god || hp >= 42) && upgradeableAll.length >= 3) set(80, '50% +3 Up');
      else set(48, 'Risk -14 HP');
      break;
    case 'ev_script_safe':
      set(upgradeableAll.length >= 1 ? 72 : 30, 'Safe +1 Up');
      break;
    case 'ev_sudo_yes':
      set(god || maxHp >= 45 ? 86 : 42, '-7 MaxHP Relic');
      break;
    case 'ev_stable_rm': {
      const bestRm = bestRemoveInDeck();
      const extra = profile.deckSize >= 18 || (bestRm && bestRm.score >= 82) ? 5 : 0;
      set(profile.deckSize >= 8 ? Math.min(94, 88 + extra) : 68, 'Thin +45G');
      break;
    }
    case 'ev_crash_yes':
      if (god) set(profile.deckSize >= 24 ? 68 : 88, 'Free Epic+');
      else if (hp >= 36 && hpPct >= 0.55) {
        set(
          profile.deckSize >= 24 ? 54 : profile.deckSize >= 18 ? 64 : 74,
          profile.deckSize >= 24 ? 'Thick Deck' : 'Epic+ Pick'
        );
      } else {
        set(32, 'Costs Half HP');
      }
      break;
    case 'ev_crash_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.55 ? 78 : 54), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +8 HP');
      break;
    case 'ev_any_copy': {
      const bestCp = bestCopyInDeck();
      const skipThresh = getCardSkipThreshold(profile.deckSize);
      if (!bestCp) {
        set(40, 'Copy Card');
      } else if (profile.deckSize >= 18 && bestCp.score < skipThresh) {
        set(clamp(bestCp.score - 12, 28, 52), 'Thick Deck Copy');
      } else {
        const copyDilute = profile.deckSize >= 22 ? -6 : profile.deckSize >= 18 ? -3 : 0;
        set(clamp(Math.round(bestCp.score + copyDilute), 45, 92), bestCp.score >= 75 ? 'Copy Core' : 'Copy Card');
      }
      break;
    }
    case 'ev_any_up': {
      const bestUp = bestUpgradeInDeck();
      if (!bestUp || bestUp.score <= 5) {
        set(15, 'Nothing To Up');
      } else if (bestUp.score >= 76) {
        set(clamp(Math.round(bestUp.score + 4), 80, 90), bestUp.reasons?.[0] ? `Up: ${bestUp.reasons[0]}` : 'Upgrade Core');
      } else if (upgradeableGood.length >= 1) {
        set(clamp(Math.round(bestUp.score + 12), 72, 82), 'Upgrade Card');
      } else {
        set(50, 'Starter Up');
      }
      break;
    }
    case 'ev_oneline_mut':
      set(basicCount >= 2 ? 84 : (basicCount === 1 ? 70 : 20), 'Transform 2');
      break;
    case 'ev_oneline_gold':
      set(56, '+30 Gold');
      break;
    case 'ev_wait_max':
      if (!god && hp <= 18) set(16, 'HP Too Low');
      else set(god || hpPct >= 0.7 ? 74 : 46, '+9 MaxHP');
      break;
    case 'ev_wait_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.7 ? 80 : 48), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +12 HP');
      break;
    case 'ev_compile_up':
      if (!god && hp <= 24) set(16, 'HP Too Low');
      else if ((god || hp >= 38) && upgradeableGood.length >= 2) set(82, 'Pick 2 Ups');
      else set(46, 'Costs 16 HP');
      break;
    case 'ev_compile_gold':
      set(64, '+40 Gold');
      break;
    case 'ev_fund_buy':
      if (!affordable || profile.gold < 60) set(12, 'Need 60G');
      else if (billRiskAfterSpend(60)) set(28, 'Save For Bill');
      else if (profile.deckSize >= 24) set(54, 'Thick Deck');
      else if (profile.deckSize >= 18) set(68, 'Epic+ Pick');
      else set(78, 'Epic+ Pick');
      break;
    case 'ev_fund_gold':
      set(billRiskAfterSpend(60) || profile.gold < 60 ? 74 : 58, '+25 Gold');
      break;
    case 'ev_backup_risk':
      set(upgradeableAll.length === 0 && profile.gold >= 40 ? 64 : 46, '40% Epic Gamble');
      break;
    case 'ev_backup_safe':
      set(upgradeableAll.length >= 1 ? 76 : 36, 'Safe +1 Up');
      break;
    case 'ev_clone_gold':
      if (!god && hp <= 20) set(16, 'HP Too Low');
      else set(god || hpPct >= 0.65 ? 80 : 48, '+80 Gold');
      break;
    case 'ev_clone_heal':
      set(god || profile.isDarkSlay ? 20 : (hpPct < 0.65 ? 78 : 50), god ? 'God Mode' : profile.isDarkSlay ? 'Full Heal Mode' : 'Heal +10 HP');
      break;
    case 'ev_paper_max':
      set(god ? 32 : (profile.playerClass === 'tank' || hpPct < 0.7 ? 70 : 58), '+5 MaxHP');
      break;
    case 'ev_paper_gold':
      set(hard ? 74 : 66, '+35 Gold');
      break;
    case 'ev_nop':
      set(34, 'Skip Event');
      break;
    default:
      break;
  }

  return {
    id,
    kind: 'choice',
    score: clamp(Math.round(score), 1, 99),
    _raw: Math.round(score),
    affordable,
    price,
    reasons: [tag],
    tag,
  };
}

export function scoreShopService(serviceInput, profile, S) {
  const { CARDS } = S;
  const id = typeof serviceInput === 'string' ? serviceInput : (serviceInput?.id || '');
  const price = Number(serviceInput?.price) || 0;
  const affordable = serviceInput?.poor ? false : (price <= 0 || profile.gold >= price);
  const deck = profile.run?.deck || [];
  const billTight = isHardBillTight(profile, price);

  let score = 40;
  let tag = 'Service';

  if (id === 'shop_remove') {
    if (deck.length <= 5) {
      score = 15;
      tag = 'Deck Too Thin';
    } else {
      let bestRm = null;
      for (const c of deck) {
        const r = scoreCardRemove(c, profile, S);
        if (!bestRm || r.score > bestRm.score) bestRm = r;
      }
      score = bestRm ? bestRm.score - 4 : 45;
      if (price > 0) {
        if (price <= 55) score += 4;
        else if (price >= 115) score -= 22;
        else if (price >= 90) score -= 14;
        else if (price >= 70) score -= 6;
      }
      if (billTight) {
        score -= 22;
        tag = 'Save For Bill';
      } else if (bestRm && (bestRm.id === 'debt' || isJunkCard(CARDS, bestRm.id))) {
        tag = 'Shred Junk';
      } else if (bestRm && bestRm.score >= 88 && !BASIC_FILLERS.has(normCardId(bestRm.id))) {
        tag = 'Shred Bad Card';
      } else if (bestRm && bestRm.score >= 68) {
        tag = profile.deckSize >= 13 ? 'Thin Deck' : 'Shred Weak';
      } else {
        tag = price >= 90 ? 'Pricey Trim' : 'Trim Card';
      }
    }
  } else if (id === 'shop_upgrade') {
    const eligible = deck.filter(
      c => !c.up && CARDS?.[c.id]?.up && Object.keys(CARDS[c.id].up).length > 0
    );
    if (!eligible.length) {
      score = 5;
      tag = 'Nothing To Up';
    } else {
      let bestUp = null;
      for (const c of eligible) {
        const r = scoreCardUpgrade(c, profile, S);
        if (!bestUp || r.score > bestUp.score) bestUp = r;
      }
      score = bestUp ? bestUp.score - 6 : 50;
      if (price > 0) {
        if (price >= 105) score -= 20;
        else if (price >= 85) score -= 12;
        else if (price >= 70) score -= 6;
        else if (price <= 40) score += 8;
        else if (price <= 50) score += 5;
      }
      if (billTight) {
        score -= 22;
        tag = 'Save For Bill';
      } else if (bestUp?.reasons?.length && bestUp.score >= 68) {
        tag = `Up: ${bestUp.reasons[0]}`;
      } else {
        tag = price >= 85 ? 'Pricey Up' : 'Upgrade Card';
      }
    }
  }

  const rawScore = Math.round(score);
  return {
    id,
    kind: 'service',
    score: clamp(Math.round(compressHigh(score)), 1, 99),
    _raw: rawScore,
    affordable,
    price,
    reasons: [tag],
    tag,
  };
}

export function evaluateForgeResult(H, S, cardId, bugs = [], opts = {}) {
  const { CARDS, STATE } = S;
  const profile = analyzeRunProfile(H, S);
  const actual = scoreCardPick({ id: cardId, up: false, bugs }, profile, S);
  const clean = scoreCardPick({ id: cardId, up: false, bugs: [] }, profile, S);
  const def = CARDS?.[cardId];
  const isMech = Boolean(def?.mech);
  const hard = STATE?.run?.hard || profile.run?.hard || null;
  const canRedo = !!opts.canRedo;
  const attempts = Number(opts.attempts) || 1;
  const degraded = !!opts.degraded;
  const redoCost = opts.redoCost != null ? Number(opts.redoCost) : 10;
  const gold = opts.gold != null ? Number(opts.gold) : Number(profile.gold ?? STATE?.run?.gold ?? 0);

  // Mirror game `K4` / `F4` heat tiers (`[1.5, 2.5, 4]`):
  // - tier 0 (`heat < 1.5`): GPT-5 cool (30% 2 bugs, low severity) -> great REDO odds
  // - tier 1 (`1.5 <= heat < 2.5`): hidden soft degradation (50% 2 bugs, NO `.limit` banner yet!) -> strict REDO
  // - tier 2+ (`heat >= 2.5` or DOM `.limit`): degraded (75-100% 2 bugs, severe spike) -> avoid REDO except `mech`
  const heat = opts.heat != null ? Number(opts.heat) : Number(hard?.heat ?? (degraded ? 2.5 : 0));
  const rawTier = heat >= 4 ? 3 : heat >= 2.5 ? 2 : heat >= 1.5 ? 1 : 0;
  const tier = Math.max(rawTier, degraded ? 2 : 0);

  // Pro subscription bill risk (`P4 = 35 + (no - 1) * 4`): don't spend 10G on REDO if it risks defaulting to Free Plan!
  const billFree = Boolean(hard?.free);
  const billLeft = opts.billLeft != null ? Number(opts.billLeft) : (hard?.left != null ? Number(hard.left) : null);
  const billNo = opts.billNo != null ? Number(opts.billNo) : Number(hard?.no || 1);
  const nextBill = 35 + Math.max(0, billNo - 1) * 4;
  const billTight = Boolean(!billFree && billLeft != null && billLeft <= 15 && gold - redoCost < nextBill);
  const canAffordRedo = canRedo && gold >= redoCost && !billTight;

  const gap = (clean._raw ?? clean.score) - (actual._raw ?? actual.score);
  const hasSevereBug = bugs.includes('halt') || bugs.includes('rm');
  const hasHeavyBug =
    hasSevereBug ||
    bugs.includes('forget') ||
    bugs.includes('slow') ||
    bugs.includes('json') ||
    bugs.includes('owe');

  let worthRedo = false;
  if (attempts < 2) {
    if (isMech) {
      // `mech` cards ALWAYS roll 1 bug of level < 2, even on degraded models!
      worthRedo = tier <= 2 && clean.score >= 70 && gap >= 14 && actual.score <= 62;
    } else if (tier === 0) {
      worthRedo =
        clean.score >= 68 &&
        gap >= 16 &&
        (actual.score < 58 || (hasHeavyBug && actual.score < 62) || (gap >= 26 && actual.score < 68));
    } else if (tier === 1) {
      worthRedo = clean.score >= 72 && gap >= 20 && (actual.score < 50 || (hasSevereBug && actual.score < 62));
    }
  }

  const skipThresh = getCardSkipThreshold(profile.deckSize);
  const takeFloor = Math.max(52, skipThresh);
  const solidTake = Math.max(62, skipThresh);
  const strongTake = Math.max(68, skipThresh + 4);

  let action = 'take';
  let sub = 'GOOD CARD';
  if (actual.score >= strongTake && !hasSevereBug) {
    action = 'take';
    sub = 'GOOD CARD';
  } else if (worthRedo) {
    if (canAffordRedo) {
      action = 'redo';
      sub = hasSevereBug ? 'FIX FATAL BUG' : isMech ? 'SAFE REDO' : `BAD BUGS (-${redoCost}G)`;
    } else if (billTight) {
      action = actual.score >= Math.max(54, skipThresh - 4) && !hasSevereBug ? 'take' : 'drop';
      sub = 'SAVE FOR BILL';
    } else if (actual.score >= solidTake && !hasSevereBug) {
      action = 'take';
      sub = 'GOOD CARD';
    } else if (actual.score >= takeFloor && !hasSevereBug && profile.deckSize < 16) {
      action = 'take';
      sub = 'OK PICK';
    } else {
      action = 'drop';
      sub = profile.deckSize >= 16 && actual.score >= 52 && !hasSevereBug ? 'THICK DECK' : (bugs.length ? 'AVOID BUGS' : 'WEAK CARD');
    }
  } else if (actual.score >= solidTake && !hasSevereBug) {
    action = 'take';
    sub = 'GOOD CARD';
  } else if (actual.score < 52 || (hasSevereBug && actual.score < solidTake)) {
    action = 'drop';
    sub =
      tier >= 2 && canRedo
        ? 'HEAT TOO HIGH'
        : !hasHeavyBug && actual.reasons?.includes('Thick Deck')
          ? 'THICK DECK'
          : bugs.length
            ? 'AVOID BUGS'
            : 'WEAK CARD';
  } else if (profile.deckSize >= 16 || actual.score < takeFloor) {
    action = 'drop';
    sub = 'THICK DECK';
  } else {
    action = 'take';
    sub = 'OK PICK';
  }

  return {
    actual,
    clean,
    action,
    sub,
    tier,
    billTight,
  };
}
