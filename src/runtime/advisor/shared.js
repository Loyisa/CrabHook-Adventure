// Shared math, reason tracking, and Hard Mode bug penalty tables for the AGI Advisor.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const compressHigh = v => (v <= 85 ? v : 85 + (v - 85) * 0.45);

export function getCardSkipThreshold(deckSize) {
  if (deckSize < 12) return 38;
  if (deckSize <= 14) return 48;
  if (deckSize <= 17) return 54;
  if (deckSize <= 20) return 60;
  if (deckSize <= 24) return 66;
  return 72;
}

export function isHardBillTight(profile, price, maxLeft = 18) {
  const hard = profile?.run?.hard;
  if (!hard || hard.free || !(price > 0) || hard.left == null) return false;
  const left = Number(hard.left);
  const no = Number(hard.no || 1);
  const nextBill = 35 + Math.max(0, no - 1) * 4;
  return left <= maxLeft && (profile.gold || 0) - price < nextBill;
}

export const RARITY_BASE = {
  common: 42,
  uncommon: 53,
  rare: 63,
  epic: 70,
  legendary: 76,
  dirty: 66,
  short: 68,
  special: 78,
  token: 40,
  junk: 2,
};

export function createReasonTracker() {
  const list = [];
  const add = (delta, label) => {
    if (!delta) return;
    if (label) list.push({ delta, label });
  };
  const topReasons = (max = 2) => {
    const pos = list.filter(x => x.delta > 0).sort((a, b) => b.delta - a.delta);
    const neg = list.filter(x => x.delta < 0).sort((a, b) => a.delta - b.delta);
    const out = [];
    const seen = new Set();
    const pick = arr => {
      for (const x of arr) {
        if (out.length >= max) break;
        if (!seen.has(x.label)) {
          seen.add(x.label);
          out.push(x.label);
        }
      }
    };
    if (pos.length && (!neg.length || pos[0].delta >= Math.abs(neg[0].delta) * 0.75)) {
      pick(pos);
      if (out.length < max && neg.length && Math.abs(neg[0].delta) >= 16) pick(neg);
    } else {
      pick(neg);
      if (out.length < max) pick(pos);
    }
    return out;
  };
  return { add, topReasons };
}

export const BUG_PENALTIES = {
  halt: [-24, 'Halt Bug'],
  rm: [-22, 'Deletes Deck'],
  blood: [-16, 'Blood Bug'],
  forget: [-14, 'Forget Bug'],
  slow: [-14, 'Slow Bug'],
  json: [-12, 'Delayed Bug'],
  owe: [-12, '-1E Bug'],
  bloat: [-10, 'Cost Bloat'],
  n2: [-9, 'N2 Cost Bug'],
  praise: [-9, 'Buffs Foe'],
  patch: [-9, 'Shields Foe'],
  customs: [-8, 'Hand Penalty'],
  vuln: [-8, 'Self Vuln'],
  limit: [-8, 'Self Weak'],
  sorry: [-8, 'Adds Junk'],
  api: [-8, 'Adds Junk'],
  deps: [-8, 'Adds Junk'],
  smoke: [-8, 'Adds Junk'],
  token: [-6, 'Costs Gold'],
  patch2: [-4, 'Minor Bug'],
};
