// Relic reward and shop scoring for the AGI Advisor.

import { clamp, compressHigh, createReasonTracker, isHardBillTight } from './shared.js';

export const RELIC_BASE = {
  // S-tier engines
  ssd: 84,
  psu: 80,
  one_index: 78,
  bodhi: 78,
  rgb: 76,
  usb: 76,
  major: 82,
  deepseek: 84,
  // Strong A-tier
  cooler: 72,
  legacy: 72,
  firewall: 70,
  chair: 72,
  weekly: 70,
  backup: 72,
  badge: 72,
  standing: 70,
  dongle: 70,
  lambda: 68,
  coroutine: 68,
  gitignore: 68,
  keyboard: 68,
  intern: 66,
  monitor: 66,
  bonus: 65,
  // Situational / archetype
  plush: 64,
  headphone: 62,
  thermal: 64,
  coredump: 60,
  manifesto: 60,
  bucket: 46,
  duck: 72,
  offline_doc: 68,
  gpl: 66,
  jailbook: 70,
  copilot: 70,
  ds_harness: 60,
  // Chapter 3 relics
  oracle: 80,
  jvm: 78,
  ledger: 80,
  whitepaper: 78,
  explorer: 82,
  crawler: 76,
  adblock: 74,
  foil: 64,
  stamp: 74,
  seed: 82,
  pizza: 70,
  fish: 62,
  star: 5,
  // Chapter 4 relics
  r4_mirror: 78,
  r4_simcard: 74,
  r4_cable: 74,
  r4_battery: 72,
  r4_keycap: 70,
  r4_badge: 68,
  r4_adblock: 64,
  r4_oldphone: 64,
  r4_jailkey: 54,
  r4_mouse: 40,
};

export function scoreRelicPick(relicId, profile, S, opts = {}) {
  const { RELICS } = S;
  if (!relicId || (RELICS && !RELICS[relicId])) {
    return { id: relicId || 'unknown', kind: 'relic', score: 0, reasons: ['Unknown'], tag: 'Unknown' };
  }
  if (profile.relics.has(relicId) && relicId !== 'major') {
    return { id: relicId, kind: 'relic', score: 1, affordable: true, price: opts.price || 0, reasons: ['Owned'], tag: 'Owned' };
  }

  const reasons = createReasonTracker();
  let score = RELIC_BASE[relicId] ?? 58;
  const add = (delta, label) => {
    score += delta;
    reasons.add(delta, label);
  };

  const fakeActive = Boolean(profile.hasCh3FakeMakers || profile.hasSelfFake);

  switch (relicId) {
    case 'ssd':
      if (profile.isRealtimeMode) add(-55, 'No Turn-2 Draw');
      else if (profile.deckSize >= 14) add(10, 'Draw Every Turn');
      else add(6, 'Core Draw');
      break;
    case 'psu':
      if (profile.highCost >= 3 || profile.powers >= 2) add(12, 'Turn-1 Setup');
      else add(6, 'Turn-1 Energy');
      break;
    case 'one_index':
      if (profile.deckSize >= 15 || profile.powers >= 2) add(10, 'Fast Opener');
      else add(6, 'Turn-1 Draw');
      break;
    case 'bodhi':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.isSideAlameda) add(-18, 'Turn-1 Only');
      else if (profile.isRush) add(-6, 'Turn-1 Only');
      else {
        add(profile.blocks / Math.max(1, profile.deckSize) < 0.25 ? 12 : 6, 'Free Block');
        if (profile.playerClass === 'tank') add(10, 'Tank Block');
      }
      break;
    case 'legacy':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.isSideAlameda) add(-32, 'Turn-1 Only');
      else if (profile.isRush) add(-18, 'Turn-1 Only');
      else {
        add(profile.blocks / Math.max(1, profile.deckSize) < 0.25 ? 12 : 6, '+4 Block/Turn');
        if (profile.playerClass === 'tank') add(10, 'Tank Block');
      }
      break;
    case 'rgb':
      if (profile.multiHits >= 2) add(16, 'Multi-Hit +2');
      else if (profile.attacks >= 5) add(8, '+2 All Hits');
      else add(2, '+2 All Hits');
      break;
    case 'major':
      if (profile.isSideAlameda) add(-10, 'Single Fight');
      else add(profile.isLoop || profile.isRush ? 14 : 8, 'Perm Scaling');
      break;
    case 'usb':
      if (profile.isRealtimeMode && !profile.isOps && profile.highCost >= 1) {
        add(profile.highCost >= 2 ? 22 : 12, 'Beat Free 2E+');
      } else if (profile.highCost >= 3) add(16, 'Free 2E+ Card');
      else if (profile.highCost === 0) add(-24, 'No 2E+ Cards');
      break;
    case 'lambda':
      if (profile.highCost >= 3) add(16, '2E+ Block');
      else if (profile.highCost === 0) add(-24, 'No 2E+ Cards');
      if (profile.playerClass === 'tank' && profile.highCost >= 2) add(8, 'Tank Block');
      break;
    case 'cooler':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.isDarkSlay) add(-8, 'Full Heal Mode');
      else if (profile.hasMultiHitFoes) add(22, 'Cuts Multi-Hit');
      else add(6, '-1 Per Hit');
      break;
    case 'gitignore':
      if (profile.noJunk) add(-40, 'No Junk On');
      else if (profile.hasJunkMakers || profile.unsafe >= 2) add(22, 'Blocks Junk');
      else add(-6, 'Few Junk Foes');
      break;
    case 'bucket':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.isRealtimeMode) add(-36, 'No End-Turn');
      else if (profile.unsafe >= 3 || profile.loopRule === 'leak') add(32, 'Unsafe Immunity');
      else if (profile.unsafe >= 1) add(14, 'Saves Leak HP');
      else add(-26, 'No Leakmem');
      break;
    case 'headphone':
      if (profile.hasWeakMakers) add(18, 'Blocks Weak');
      else if (profile.attacks >= 6) add(6, 'Protects Dmg');
      else add(2, 'Weak Immune');
      break;
    case 'keyboard':
      if (profile.isRealtimeMode && !profile.isOps) {
        add(profile.multiHits >= 2 ? 22 : 14, 'Beat Refresh');
      } else if (profile.multiHits >= 2) add(18, 'Multi-Hit +8');
      else if (profile.attacks >= 4) add(6, 'Burst Opener');
      else add(2, 'Burst Opener');
      break;
    case 'manifesto':
      if (profile.riir >= 2 || profile.benchCount >= 1) add(24, 'RIIR Core');
      else if (profile.hasDodge) add(14, 'Hits e404');
      else add(4, 'Free DoT');
      break;
    case 'badge':
      if (profile.hasZombies) add(22, 'T1 Anti-Revive');
      else if (profile.isCoop) add(18, 'Team 1.5x Vuln');
      else if (profile.idCounts.has('op_pop')) add(16, 'Pop Vuln Synergy');
      else if (profile.attacks >= 5) add(10, 'T1 1.5x Burst');
      else add(3, 'T1 1.5x Vuln');
      break;
    case 'weekly':
    case 'chair':
      if (profile.godMode || profile.isDarkSlay) add(-30, 'Full Heal Mode');
      else if (profile.isSideAlameda) add(-45, 'Last Fight Only');
      else if (profile.hpPct < 0.65) add(20, 'Low HP Sustain');
      else if (profile.earlyGame || profile.isHard || profile.isDark || profile.isOps || profile.isRush) add(12, 'Run Sustain');
      break;
    case 'plush':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.hpPct < 0.65) add(14, '+10 MaxHP');
      else add(6, '+10 HP');
      break;
    case 'backup':
    case 'fish':
      if (profile.godMode) add(-35, 'God Mode');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.hpPct < 0.5 || profile.isHard || profile.isDark || profile.isOps) add(16, 'Cheat Death');
      else add(6, 'Safety Net');
      break;
    case 'firewall':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isRealtimeMode) add(-45, 'No End-Turn');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.blocks / Math.max(1, profile.deckSize) < 0.25) add(16, 'Free 6 Block');
      else add(6, 'Passive Block');
      if (!profile.godMode && !profile.isDarkSlay && !profile.isRealtimeMode && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'coroutine':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isRealtimeMode) add(-45, 'No End-Turn');
      else if (profile.isDarkSlay) add(-14, 'Full Heal Mode');
      else if (profile.energies >= 2 || profile.zeroCost >= 3) add(14, 'Spare E -> Block');
      else add(6, 'Fallback Block');
      if (!profile.godMode && !profile.isDarkSlay && !profile.isRealtimeMode && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'dongle':
      if (profile.isDarkSlay) add(-10, 'Full Heal Mode');
      else if (!profile.godMode && profile.isRealtimeMode) add(12, 'Beat 3-Card Blk');
      else if (profile.zeroCost >= 3 || profile.draws >= 2) add(14, '3-Card Block');
      else add(5, 'Tempo Block');
      if (!profile.isDarkSlay && profile.playerClass === 'tank') add(8, 'Tank Block');
      break;
    case 'thermal':
      if (profile.hasCloneLoopEngine) add(24, 'Clone Loop Win');
      else if (profile.isSideAlameda) add(16, 'Long-Fight E');
      else if (profile.zeroCost >= 3 || profile.draws >= 3) add(14, 'Spam -> Energy');
      else if (profile.cloneCount >= 1) add(8, 'Clone Setup');
      else add(4, 'Long-Fight E');
      break;
    case 'standing':
      if (profile.isRealtimeMode) add(-50, 'No Turn-3');
      else add(profile.isLoop || profile.aliveBossCount >= 2 ? 8 : 4, 'Extra Energy');
      break;
    case 'coredump':
      if (profile.godMode) add(-30, 'God Mode');
      else if (profile.unsafe >= 2 || profile.opsSelfDmg >= 2) add(18, 'Self-Dmg -> Draw');
      else add(4, 'Hurt Draw');
      break;
    case 'intern':
      if (profile.isRealtimeMode) add(-45, 'No End-Turn');
      else if (profile.hasDodge || profile.hasSwarmOrBossAdds) add(12, 'Free 6 Ping');
      else add(6, 'Free 6 Dmg');
      break;
    case 'bonus':
      if (profile.isDark || profile.isDarkSlay) add(-50, 'No Gold Mode');
      else if (profile.isSideAlameda) add(-50, 'Last Fight Only');
      else if (profile.earlyGame) add(18, 'Early Economy');
      else add(-18, 'Late Run');
      break;
    case 'monitor':
      if (profile.isSideAlameda) add(-45, 'Last Fight Only');
      else if (profile.earlyGame) add(18, 'Better Drafts');
      else add(-14, 'Late Run');
      break;
    case 'gpl':
      if (profile.hasCloneLoopEngine) add(24, 'Clone Loop Win');
      else if (profile.isSideAlameda && !profile.godMode) add(18, 'Trade -> Block');
      else if (profile.fork >= 3 || profile.hasDeepSeek) add(22, 'Temp -> Block');
      else if (profile.cloneCount >= 1) add(8, 'Clone -> Block');
      else if (profile.fork === 0) add(-22, 'No Temp Cards');
      break;
    case 'offline_doc':
      if (profile.hand >= 3 || profile.isDark) add(20, '+2 Craft Start');
      else add(10, '+2 All Hits');
      break;
    case 'jailbook':
      if (profile.inject >= 2 || profile.idCounts.has('inj_jail')) add(20, 'Confuse Synergy');
      else if (profile.isCoop) add(16, 'Team Confuse');
      else add(10, 'T1 Confuse');
      break;
    case 'duck':
      if (profile.hasTab) add(18, 'Safe Tab');
      else add(-30, 'No Tab');
      break;
    case 'deepseek':
      if (profile.isCh2) add(12, 'Generates Cards');
      else add(-25, 'Ch2 Only');
      break;
    case 'copilot':
      add(profile.isCh2 ? 6 : 2, 'Tab Replay');
      break;
    case 'ds_harness':
      add(profile.isDarkSlay ? 8 : 2, 'DeepSeek Core');
      break;
    // Chapter 3 relics
    case 'oracle':
      if (profile.isSideAlameda && !fakeActive) add(-42, 'No Fakes');
      else add(fakeActive ? 12 : 4, 'Free 0E Debunk');
      break;
    case 'jvm':
      if (profile.isSideAlameda && !fakeActive) add(-42, 'No Fakes');
      else add(fakeActive ? 12 : 2, 'Cleanses Fakes');
      break;
    case 'ledger':
      if (profile.isRealtimeMode) add(-48, 'No Panic Sell');
      else add(fakeActive ? 12 : -18, fakeActive ? 'Blocks Panic' : 'Ch3 Only');
      break;
    case 'whitepaper':
      if (profile.isRealtimeMode) {
        add(profile.hasAutoLever ? 14 : -48, profile.hasAutoLever ? 'Auto-Lever Free' : 'No Auto-Lever');
      } else {
        add(profile.isCh3 ? (profile.leverCards >= 2 ? 16 : 10) : -24, profile.isCh3 ? 'Free Lever' : 'Ch3 Only');
      }
      break;
    case 'explorer':
      if (profile.isSideAlameda && !fakeActive) add(-52, 'No Fakes');
      else add(profile.debunks >= 2 ? 16 : (profile.isCh3 ? 10 : -20), profile.debunks >= 2 ? 'Debunk -> Draw' : (profile.isCh3 ? 'Check Draw' : 'Ch3 Only'));
      break;
    case 'crawler':
      add(profile.isCh3 ? (profile.relics.has('stamp') ? 16 : 10) : 6, 'T1 0E 14 Dmg');
      break;
    case 'adblock':
      add(fakeActive && !profile.noJunk ? 12 : -18, fakeActive ? 'Blocks 1st Fake' : 'No Fakes');
      break;
    case 'foil':
      if (profile.isRealtimeMode) add(-42, 'No Panic Sell');
      else add(fakeActive && !profile.godMode ? 8 : -20, fakeActive ? 'Half Panic Dmg' : 'No Panic');
      break;
    case 'stamp':
      if (profile.isSideAlameda && !fakeActive) add(profile.relics.has('crawler') ? -18 : -44, 'No Fakes');
      else add(profile.debunks >= 2 || profile.relics.has('crawler') ? 16 : (profile.isCh3 ? 8 : -22), '+5 Fact Dmg');
      break;
    case 'seed':
      add(profile.multiHits >= 2 || profile.poolCards >= 2 ? 14 : 8, '+1 Start Liq');
      break;
    case 'pizza':
      add(profile.godMode ? -20 : 8, '+10 MaxHP');
      break;
    case 'star':
      add(0, 'Flavor Only');
      break;
    // Chapter 4 relics
    case 'r4_mirror':
      if (profile.deckSize >= 15 || profile.powers >= 2) add(10, 'Fast Opener');
      else add(6, 'Turn-1 Draw');
      break;
    case 'r4_simcard':
      if (profile.highCost >= 3 || profile.powers >= 2) add(10, 'Turn-1 Setup');
      else add(6, 'Turn-1 Energy');
      break;
    case 'r4_cable':
      if (profile.zeroCost >= 3 || profile.draws >= 2 || profile.isRealtimeMode) add(14, '4-Card Draw');
      else add(6, 'Combo Draw');
      break;
    case 'r4_battery':
      if (profile.isRealtimeMode) add(-45, 'No End-Turn');
      else if (profile.energies >= 2 || profile.zeroCost >= 3) add(12, 'Spare E Carry');
      else add(6, 'Banked Energy');
      break;
    case 'r4_keycap':
      if (!profile.isCh4) add(-30, 'Ch4 Only');
      else if (profile.hasCh4Ui) add(12, 'Blocks Ch4 UI');
      else add(4, 'UI Shield');
      break;
    case 'r4_badge':
      if (profile.godMode) add(-25, 'God Mode');
      else if (profile.isSideAlameda) add(-18, 'Turn-1 Only');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.playerClass === 'tank' || profile.blocks / Math.max(1, profile.deckSize) < 0.25) add(8, 'T1 +8 Block');
      else add(4, 'T1 Block');
      break;
    case 'r4_adblock':
      if (!profile.isCh4 || profile.noJunk) add(-45, profile.noJunk ? 'No Junk On' : 'Ch4 Only');
      else if (profile.hasCh4SoftJunk || profile.hasJunkMakers) add(12, 'Blocks 2 Junks');
      else add(4, 'Anti-Junk');
      break;
    case 'r4_oldphone':
      if (!profile.isCh4 || profile.godMode) add(-45, profile.godMode ? 'God Mode' : 'Ch4 Only');
      else if (profile.isDarkSlay) add(-12, 'Full Heal Mode');
      else if (profile.hasMultiHitFoes) add(14, 'Hurt -> +4 Blk');
      else add(6, 'Hurt Block');
      break;
    case 'r4_jailkey':
      if (profile.idCounts.has('ad_root')) add(-14, 'Have ad_root');
      else if (profile.hasCh4StartShell) add(12, '-30% Start Shell');
      else add(-22, 'No Start Shell');
      break;
    case 'r4_mouse':
      if (!profile.isCh4 || !profile.hasCh4Gyro) add(-28, 'Gyro Only');
      else add(10, 'Eases Gyro');
      break;
    default:
      break;
  }

  const price = Number(opts.price) || 0;
  const affordable = opts.poor ? false : (price <= 0 || profile.gold >= price);
  if (price > 0) {
    if (isHardBillTight(profile, price)) add(-24, 'Save For Bill');
    else if (price >= 140 && score < 72) add(-8, 'Expensive');
    else if (price <= 80 && score >= 68) add(6, 'Great Value');
  }

  const rawScore = Math.round(score);
  const finalScore = clamp(Math.round(compressHigh(score)), 1, 99);
  const top = reasons.topReasons(2);
  return {
    id: relicId,
    kind: 'relic',
    score: finalScore,
    _raw: rawScore,
    affordable,
    price,
    reasons: top,
    tag: top.join(' / ') || (relicId === 'star' ? 'Flavor Only' : 'Solid Relic'),
  };
}
