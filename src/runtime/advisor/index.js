// AGI Pick / Upgrade / Remove / Copy / Relic / Event / Forge Advisor entry point.

import { analyzeRunProfile } from './profile.js';
import { scoreCardPick } from './cardPick.js';
import { scoreRelicPick } from './relics.js';
import { scoreCardUpgrade, scoreCardRemove, scoreCardCopy } from './upgradeRemove.js';
import { scoreRouteChoice, scoreEventChoice, scoreShopService, evaluateForgeResult } from './events.js';

export {
  analyzeRunProfile,
  scoreCardPick,
  scoreRelicPick,
  scoreCardUpgrade,
  scoreCardRemove,
  scoreCardCopy,
  scoreRouteChoice,
  scoreEventChoice,
  scoreShopService,
  evaluateForgeResult,
};

export function evaluateChoices(H, S, kind, items, opts = {}) {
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
        ? (bestCard.affordable !== bestCounter.affordable
            ? (bestCard.affordable ? bestCard : bestCounter)
            : (bestCounter.score >= bestCard.score ? bestCounter : bestCard))
        : (bestCard || bestCounter || null);
  } else {
    best = rankGroup(scored)[0] || null;
  }

  const recommendSkip = !!(
    !opts.shop &&
    kind === 'card' &&
    profile.deckSize >= 14 &&
    best &&
    best.score < 42
  );

  return {
    profile,
    results: scored,
    best,
    recommendSkip,
  };
}
