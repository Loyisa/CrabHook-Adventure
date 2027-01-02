// AGI Pick / Upgrade / Remove / Copy / Relic / Event / Forge Advisor entry point.

import { analyzeRunProfile } from './profile.js';
import { getCardSkipThreshold } from './shared.js';
import { scoreCardPick } from './cardPick.js';
import { scoreRelicPick } from './relics.js';
import { scoreCardUpgrade, scoreCardRemove, scoreCardCopy } from './upgradeRemove.js';
import { scoreRouteChoice, scoreEventChoice, scoreShopService, evaluateForgeResult } from './events.js';
import {
  analyzeTowerProfile,
  scoreTowerCardPick,
  scoreTowerRelic,
  scoreTowerDrink,
  scoreTowerUpgrade,
  scoreTowerRemove,
  scoreTowerShopService,
  evaluateTowerChoices,
} from './tower.js';

export {
  analyzeRunProfile,
  analyzeTowerProfile,
  getCardSkipThreshold,
  scoreCardPick,
  scoreRelicPick,
  scoreCardUpgrade,
  scoreCardRemove,
  scoreCardCopy,
  scoreRouteChoice,
  scoreEventChoice,
  scoreShopService,
  evaluateForgeResult,
  scoreTowerCardPick,
  scoreTowerRelic,
  scoreTowerDrink,
  scoreTowerUpgrade,
  scoreTowerRemove,
  scoreTowerShopService,
  evaluateTowerChoices,
};

export function evaluateChoices(H, S, kind, items, opts = {}) {
  if (S?.STATE?.run?.side === 'tower') {
    return evaluateTowerChoices(H, S, kind, items, opts);
  }
  const profile = analyzeRunProfile(H, S);
  const scored = (items || []).map((item, index) => {
    const itemKind = item?.kind || (kind === 'mixed' ? 'card' : kind);
    const itemPrice = item?.price ?? opts.price ?? 0;
    const itemPoor = !!item?.poor;
    const res =
      itemKind === 'relic'
        ? scoreRelicPick(typeof item === 'string' ? item : item.id, profile, S, { price: itemPrice, poor: itemPoor })
        : itemKind === 'upgrade'
          ? scoreCardUpgrade(item, profile, S)
          : itemKind === 'remove'
            ? scoreCardRemove(item, profile, S)
            : itemKind === 'copy'
              ? scoreCardCopy(item, profile, S)
              : itemKind === 'route'
                ? scoreRouteChoice(item, profile, S)
                : itemKind === 'choice'
                  ? scoreEventChoice(item, profile, S)
                  : itemKind === 'service'
                    ? scoreShopService(item, profile, S)
                    : scoreCardPick(item, profile, S, {
                    price: itemPrice,
                    poor: itemPoor,
                    forge: !!opts.forge,
                    degraded: !!opts.degraded,
                  });
    return { ...res, index };
  });

  const skipThreshold = getCardSkipThreshold(profile.deckSize);
  const shopCardThreshold = Math.min(78, skipThreshold + 8);

  // Mark per-item `worthIt` so shops never flash `BUY #1` on deck-bloating filler and rewards know when to SKIP
  for (const x of scored) {
    if (opts.shop) {
      if (!x.affordable) x.worthIt = false;
      else if (x.kind === 'card') x.worthIt = x.tonic ? x.score >= 52 : x.score >= shopCardThreshold;
      else if (x.kind === 'relic') x.worthIt = x.score >= 55;
      else if (x.kind === 'service') x.worthIt = x.score >= 52;
      else x.worthIt = x.score >= 52;
    } else if (kind === 'card') {
      x.worthIt = x.score >= skipThreshold;
    } else if (kind === 'copy') {
      x.worthIt = profile.deckSize < 18 || x.score >= skipThreshold;
    } else if (kind === 'remove') {
      x.worthIt = !(profile.deckSize <= 6 && x.score < 35);
    } else if (kind === 'relic') {
      x.worthIt = x.score >= 20;
    } else {
      x.worthIt = true;
    }
  }

  const rankGroup = group => {
    const sorted = group.slice().sort((a, b) => {
      if ((opts.shop || kind === 'choice') && a.affordable !== b.affordable) return a.affordable ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return (b._raw ?? b.score) - (a._raw ?? a.score);
    });
    sorted.forEach((entry, rankIdx) => {
      entry.rank = rankIdx + 1;
    });
    return sorted;
  };

  // In mixed shops (cards + relics/services shown simultaneously), rank shelf cards and counter items separately
  // so players clearly see BOTH the best card on the shelf AND the best relic/upgrade/remove on the counter!
  const cardGroup = scored.filter(x => x.kind === 'card');
  const counterGroup = scored.filter(x => x.kind === 'relic' || x.kind === 'service');
  let best = null;
  if (opts.shop && cardGroup.length && counterGroup.length) {
    const bestCard = rankGroup(cardGroup)[0];
    const bestCounter = rankGroup(counterGroup)[0];
    best =
      bestCard && bestCounter
        ? (bestCard.worthIt !== bestCounter.worthIt
            ? (bestCard.worthIt ? bestCard : bestCounter)
            : bestCard.affordable !== bestCounter.affordable
              ? (bestCard.affordable ? bestCard : bestCounter)
              : (bestCounter.score >= bestCard.score ? bestCounter : bestCard))
        : (bestCard || bestCounter || null);
  } else {
    best = rankGroup(scored)[0] || null;
  }

  let recommendSkip = false;
  let skipReason = '';
  if (opts.shop) {
    const anyWorth = scored.some(x => x.worthIt);
    if (!anyWorth && scored.length > 0) {
      recommendSkip = true;
      skipReason = scored.some(x => x.affordable) ? 'Save Gold' : 'Low Gold';
    }
  } else if (kind === 'card' && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = profile.deckSize >= 18 ? `Deck ${profile.deckSize} / Weak` : 'Weak vs Deck';
  } else if (kind === 'copy' && profile.deckSize >= 18 && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = `Deck ${profile.deckSize} / Skip Copy`;
  } else if (kind === 'remove' && profile.deckSize <= 6 && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = 'Deck Too Thin';
  } else if (kind === 'relic' && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = 'Skip Relic';
  }

  return {
    profile,
    results: scored,
    best,
    recommendSkip,
    skipReason,
    skipThreshold: opts.shop ? shopCardThreshold : skipThreshold,
  };
}
