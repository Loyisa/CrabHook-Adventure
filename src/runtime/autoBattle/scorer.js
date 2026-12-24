// Per-card legality guards, recoil/thorns survival simulation, and priority scoring.

import { isGiftableBlockCard } from './remote.js';

export function evaluateCard(H, S, helpers, b, alive, ctx, card) {
  const { CARDS } = S;
  const {
    enemyKind,
    normCardId,
    stripsBlock,
    cracksShellInstant,
    getCardStats,
    getEnemyThreat,
    willEnemyRevive,
    hasDeckCard,
    hasAnyRiirSource,
    hasAnySelfDmgSource,
    isSureOrAoe,
    canMissTarget,
    estimateCardDamage,
    pickBestTarget,
    getTransmuteTargetRank,
    pickSecondaryCard,
  } = helpers;

  const {
    autoPlaysThisTurn,
    incomingDmg,
    playerHp,
    playerMaxHp,
    playerGold,
    curBlock,
    firewallCovers,
    needBlock,
    totalEnemyHp,
    junkCount,
    handJunkCount,
    hasShipInHand,
    conflictCount,
    endTurnSelfDmg,
    hpReserve,
    needsMoreEnergy,
    hasPlayableAttack,
    hasPlayableUnsafe,
    hasPlayableRiir,
    hasPlayableMove,
    hasPlayableExhaust,
    hasPlayableBorrow,
    hasKeyboardMultiHit,
    hasUsb3Cost,
    hasPlayableBlock,
    hasNonHaltPlayable,
    playableNonJunkCount,
    hasDodgeFoe,
    hasThornsFoe,
    hasVueFoe,
    reactTriggerNext,
    bsodNearCap,
    hasBigAttackInHand,
    hasEchoAttackInHand,
    hasPlayableXPaste,
    hasN2AttackInHand,
    hasPreciousNginxCard,
    hasCheapProbe,
    hasRuleAtk,
    hasRuleSkill,
    hasRuleMany,
    hasRuleSave,
    ultraFoe,
    hasUltraFoe,
    soloUltra,
    nearUltraCoup,
    hasSmallShort,
    hasPlayableShort,
    hasPlayableSReport,
    hasPlayableTabBuff,
    unsplitCloneCrab,
    hasGradientFoe,
    gradientKillableNow,
    hasPlayableTempMaker,
    tempInHand,
    hasPlayableTempPayoff,
    craft,
    hasPlayableFlatCraftMaker,
    hasPlayableCraftMaker,
    hasPlayableConfuse,
    hasPlayableBeforeArmy,
    discardUpstreamEligible,
    hasVulnEnemy,
    allEnemiesVuln,
    hasUnrisenNonVulnZombie,
    lungeFoe,
    canBreakLungeThisTurn,
    darkBiteCount,
    darkSlopCount,
    darkLight,
    isDarkSlay,
    hasAttackingZombie,
    latecomerNextTurn,
    isLastStand,
    isPurgeBoss,
    hasMoreWaves,
    hasFollowUpAttackAfter,
    hasPlayableFreeDraw,
    hasZeroCostInDeck,
    hasPlayable2CostDsAttackBeforeDistill,
    hasPlayableHighbeam,
    highbeamLightCost,
    hasPlayablePureVulnMaker,
    hasPlayableVulnMaker,
    hasLightSafeVulnMakerForHighbeam,
    hasCostlyCardInHand,
    hasPlayableDsPrice,
    hasPlayableDsThink,
    isCoopBattle,
    aliveMates,
    fallenMate,
    anyMateNotEnded,
    weakestAllyMissingHp,
    totalTeamMissingHp,
    mateNeedsBlock,
    mateInLethalDanger,
    maxMateUnblockedDmg,
    mateHasDebuff,
    teamUnblockedDmg,
    hasTankCoverActive,
    tankSoakNeed,
    activeMateHasCover,
    mateWantsSpareBlock,
    mateMaxZeroDmg,
    hasPlayableSharedBond,
    hasPlayableZeroPower,
    hasPlayableBlockForSlam,
    hasPlayableSuiteDebuff,
    playerFlawCount,
    hasForgetActive,
    forgetThreatensBlock,
    hasPlayableSelfDmg,
    isCh3,
    isLiveBattle,
    allLiveIncomingDmg,
    minIncomingCd,
    isImminentFoe,
    energyAtCap,
    realtimeEvictCard,
    realtimeWaitingBig,
    fakeInHand,
    unplayableFakeInHand,
    fakeInAllPiles,
    hasPlayableDebunk,
    hasPlayableFakeImage,
    panicSellProtected,
    hasShitcoinRug,
    shitcoinRugOnlyAttacker,
    daoQuorumFoe,
    feedLastType,
    hasBearFoe,
    sandwichFirstAtk,
    hasQuantHft,
    hasTinfoilFoe,
    hasMelonFoe,
    hasCh3Front,
    hasClawdPages,
    hasExpertAnon,
    hasHotlistUrgent,
    totalEnemyPride,
    flashLoanDebt,
    ch3LeverActive,
    ch3DebunkUrgent,
    hasPlayableFakeConsumer,
    hasPlayableLiqMaker,
    cloneLoopAvailable,
    cloneLoopReady,
    canPay1IgniteCloneLoop,
    igniteCost,
    canForkIgniteLoop,
    hasPlayableLoopEnablerPower,
    cloneLoopDirectKill,
    cloneLoopActive,
    superLoopState,
    cloneForkSuperActive,
    hasReadyFreeSuperPayload,
    isOps,
    hitsThisTurn,
    fourReady,
    urgeInHand,
    ndaInHand,
    panicSellEndDmg,
    hasSirenFoe,
    urgentSirenFoe,
    hasFaithFoe,
    lawyerClauseFoe,
    sniperShootingFoe,
    sniperFlinchThreshold,
    canFlinchSniperThisTurn,
    opPainCapped,
    hasNonMinionAlive,
    opOrderResetAvailable,
    hasPlayableOpPain,
    hasPlayableOpReap,
    hasPlayableOpFour,
    hasPlayableOpFocus,
    hasPlayableOpTwin,
    hasPlayableOpSleeve,
    hasPlayableOpSelfDmg,
    hasPlayableCheapAtkForOps,
    hasBigOpsAttackInHand,
  } = ctx;

  // Chapter 3 Hard Mode `faith` FTT Urge card (`card.urge != null`):
  // Leaving an urge card in hand costs 5 HP AND heals `faith` +4 HP at end of turn;
  // playing it manually (`fomo()`) costs 0E + 3 HP + draws 1 card without healing `faith`!
  // Score at low priority (`8`) while real attacks remain (every 11 dmg to `faith` sobers 1 urge card for FREE),
  // and `22` once no playable attacks remain (so 0E urge draws a fresh card BEFORE wasting energy on useless `needBlock === 0` block cards!).
  if (card?.urge != null) {
    if (!b.canPlay(card)) return null;
    if (!H.cfg.godMode && playerHp <= 3) return null;
    return {
      card,
      targetIdx: -1,
      pickUid: null,
      score: hasPlayableAttack ? 8 : 22,
      reason: 'BUY FTT',
      giftAllyBlock: false,
    };
  }

  const def = CARDS[card.id];
  if (!def || !b.canPlay(card)) return null;
  const baseId = def.pic || def.id;
  const normId = normCardId(def.id);
  if (card.neg) return null; // Skip C++ negated attacks that heal enemies
  if (def.id === 'node_modules') return null; // Pure junk waste of energy
  if (def.id === 'ai_api') return null; // 1-cost junk exhaust; skip unless user manually wants it
  if (def.id === 'dk_slop') return null; // MadIndie fake junk HALTS your entire turn!
  if (def.id === 'dk_bite') return null; // 1-cost junk; let dk_bandage/dk_medkit clean it for free
  if (def.id === 'op_nda') {
    // `lawyer`'s `clause` deals `5 * (1 + min(3, ndaInHand))` -> exhaust `op_nda` ONLY when `lawyer` is casting `clause` with `needBlock > 0`!
    if (!lawyerClauseFoe || H.cfg.godMode || needBlock <= 0 || ndaInHand > 3) return null;
  }
  if (def.id === 'ai_sorry' && (b.hand.length < 7 || hasShipInHand || conflictCount > 0)) return null;
  if (baseId === 'gc' && junkCount <= 0) return null; // GC does literally 0 damage with 0 junk across all piles
  if (def.id === 'x_ship' && handJunkCount <= 0) return null; // x_ship deals 0 damage with 0 junk in hand
  if (def.id === 'x_short' && (b.hand.length > 3 || b.player?.st?.focus)) return null; // x_short requires hand.length - 1 < 3
  if (def.id === 'x_reset' && (b.hand.length <= 2 || b.hand.some(c => c.id === 'd_todo' || c.id === 'd_catch' || c.id === 'nullptr'))) return null;
  if (
    normId === 'dk_reboot' &&
    (((b.far ? (b.drawCount || 0) + (b.discardCount || 0) : (b.draw_?.length || 0) + (b.discard?.length || 0)) <= 0 && b.hand.length <= 1) ||
      (darkSlopCount >= 2 && b.hand.length <= darkSlopCount + 1) ||
      b.hand.some(c => c.id === 'd_todo' || c.id === 'd_catch' || c.id === 'nullptr'))
  ) {
    return null;
  }
  if ((def.id === 'x_heal' || def.id === 'dk_candle' || def.id === 'op_drink') && playerHp >= playerMaxHp) return null; // Don't burn 1-use exhaust heal at full HP!
  if (def.id === 'dk_medkit' && playerHp >= playerMaxHp && darkBiteCount === 0) return null;
  if (def.id === 'dk_bun' && playerHp >= playerMaxHp && needBlock === 0) return null;
  if (def.id === 'dk_nap' && playerHp >= playerMaxHp && !hasMoreWaves && totalEnemyHp <= 25) return null;
  if (normId === 'dk_highbeam' && !hasVulnEnemy) return null; // Hits ONLY vulnerable enemies!
  if (normId === 'dk_generator' && (!b.run?.dark || isDarkSlay || darkLight >= 85)) return null; // Conserve 1-use flashlight recharge
  const coopAllyCanAttack = Boolean(isCoopBattle && anyMateNotEnded);
  if (normId === 'dk_strobe' && (allEnemiesVuln || (!hasPlayableAttack && !hasPlayableHighbeam && !hasPlayableFreeDraw && !coopAllyCanAttack))) return null;
  if (def.id === 'ds_price' && !hasCostlyCardInHand && !hasPlayableDsThink && !hasPlayableFreeDraw) return null;
  if ((def.id === 't_slam' || def.id === 't_switch' || def.id === 't_double') && curBlock <= 0) return null;
  if (def.id === 't_freeze' && (b.player?.st?.half || (incomingDmg < 12 && needBlock < 10 && !mateInLethalDanger && teamUnblockedDmg < 14))) return null;
  if (def.id === 't_anchor' && b.player?.st?.coverall) return null;
  if (def.id === 'p_shared' && b.player?.st?.bond) return null;
  if (def.id === 'p_patch' && weakestAllyMissingHp <= 0) return null;
  if (def.id === 'p_rolling' && totalTeamMissingHp <= 0) return null;
  if (def.id === 'p_restore' && !fallenMate && totalTeamMissingHp < 8) return null;
  if (isCoopBattle && def.id === 'p_power' && !anyMateNotEnded) return null;
  if (isCoopBattle && (def.id === 'p_ward' || def.id === 'p_undo' || def.id === 'p_canary') && !aliveMates.length) return null;
  if (def.id === 'p_ward' && (isCoopBattle ? (!mateNeedsBlock && !activeMateHasCover && !mateWantsSpareBlock) : incomingDmg === 0)) return null;
  if (def.id === 'p_undo' && !mateNeedsBlock && incomingDmg === 0 && !mateHasDebuff && !mateWantsSpareBlock) return null;
  // Chapter 2 conditional skips: shorting cards outside Ultraman fight, s_report with 0 hype, fork_upstream with 0 eligible discard
  if (def.rarity === 'short' && def.id !== 's_plug' && !hasUltraFoe) return null;
  if (def.id === 's_report' && !(ultraFoe?.st?.hype > 0)) return null;
  // Chapter 3 conditional skips:
  if (def.trade && !b.live) return null;
  if (def.id === 'bankrupt' && playerHp >= playerMaxHp * 0.9 && !H.cfg.infEnergy) return null;
  if (def.id === 'st_hodl' && needBlock === 0 && !daoQuorumFoe && !isLiveBattle) return null; // Hold `st_hodl` (`stay`) so its block grows!
  if (def.id === 'st_diamond' && b.player?.st?.diamond) return null;
  if (def.id === 'lq_51' && totalEnemyPride <= 0) return null;
  if (def.id === 'fc_retract' && fakeInAllPiles <= 0) return null;
  if (def.id === 'fc_unplug' && incomingDmg <= 0 && !alive.some(e => e.id === 'auntie' || e.id === 'paperhand' || e.id === 'marketing' || e.id === 'chief')) return null;
  if (def.id === 'fc_mute' && incomingDmg <= 0) return null;
  if (def.id === 'st_airdrop' && Math.max(0, 10 - (b.hand.length - 1)) < 1) return null;
  if (def.id === 'lq_flash' && !H.cfg.godMode && (H.cfg.infEnergy || !needsMoreEnergy)) return null;
  if (def.id === 'fc_bait' && !H.cfg.godMode) {
    const canHandleFake = Boolean(hasPlayableFakeConsumer || (b.has?.('adblock') && !b.flags?.blocked) || H.cfg.noJunk || panicSellProtected);
    if (!canHandleFake && (b.energy <= 0 || hasMelonFoe || b.flags?.front === 'panic')) return null;
  }
  if (def.fake) {
    // Fake news (`fn_*`): ONLY play manually to exhaust it when no debunk/swap/burn is playable AND panic sell is unprotected
    // (or in real-time battles, when it is the leftmost card about to be evicted by `TV.feed()` for direct HP loss)!
    const evictingThisFake = Boolean(isLiveBattle && realtimeEvictCard && card === realtimeEvictCard);
    if (H.cfg.godMode || (!evictingThisFake && (panicSellProtected || hasPlayableFakeConsumer))) return null;
  }
  if (def.id === 'ap_drop') {
    // `ap_drop` gives `phish` +1 hit on `sweep`: skip when `phish` is actively sweeping unless we have godMode or lethal!
    const phishSweeping = alive.some(e => e.id === 'phish' && e.key === 'sweep');
    if (phishSweeping && !H.cfg.godMode && playerHp + curBlock <= incomingDmg + 12) return null;
  }
  // Never attack a flipped `uturn` (`st.flip > 0`) as the sole target (damaging it heals it instead!)
  if (def.type === 'attack' && def.target === 'enemy' && def.id !== 'st_halving' && alive.every(e => e.id === 'uturn' && (e.st?.flip || 0) > 0)) {
    return null;
  }
  if (def.id === 'st_halving') {
    const validTargets = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
    if (!validTargets.length || Math.max(...validTargets.map(e => e.hp || 0)) < 12) return null;
  }
  // Chapter 3 Hard Mode (`ops`) conditional skips:
  if (def.id === 'op_wire' && !hasSirenFoe) return null;
  if (def.id === 'op_ghost' && (H.cfg.godMode || b.player?.st?.catcher || incomingDmg < 8)) return null;
  if (def.id === 'op_four' && (b.player?.st?.four || 9) <= (card.up && def.up?.v != null ? def.up.v : (def.n?.v || 4))) return null;
  if (def.id === 'op_pain' && (H.cfg.godMode || opPainCapped || !hasAnySelfDmgSource(b))) return null;
  if (def.id === 'op_reap' && !hasNonMinionAlive && (!hasMoreWaves || isPurgeBoss)) return null;
  if (def.id === 'op_adren' && def.kw?.includes('exhaust') && (H.cfg.infEnergy || !needsMoreEnergy)) return null;
  if (def.id === 'op_focus' && (b.player?.st?.focus || (!hasMoreWaves && !isPurgeBoss && totalEnemyHp <= 12))) return null;
  if (def.id === 'op_twin' && (b.player?.st?.macro || (!hasMoreWaves && !isPurgeBoss && totalEnemyHp <= 12))) return null;
  if (def.id === 'op_tempo') {
    const tempoHasDraw = Boolean(card.up && (def.up?.draw || 0) > 0);
    if (hitsThisTurn <= 0 && !tempoHasDraw) return null;
    if (!tempoHasDraw && (H.cfg.infEnergy || !needsMoreEnergy || energyAtCap)) return null;
    if (tempoHasDraw && hitsThisTurn <= 0 && !isLiveBattle && b.energy === 0 && !hasZeroCostInDeck) return null;
  }

  const stats = getCardStats(b, card, def);
  // During Purge Boss downtime or Alameda K-Line with 0 active enemies (`alive.length === 0`),
  // skip enemy-targeting cards and pure enemy-facing AoE attacks/debuffs while still allowing self-buffs/powers/heals/trades!
  if (!alive.length) {
    if (
      def.target === 'enemy' ||
      ((def.target === 'all' || def.target === 'random') &&
        (def.type === 'attack' ||
          stats.dmg != null ||
          (!stats.block && !stats.draw && !stats.heal && !stats.en && !stats.e && def.type !== 'power')))
    ) {
      return null;
    }
  }
  const wearSkillHelpsTeam = Boolean(
    isCoopBattle &&
    (tankSoakNeed > 0 || (mateNeedsBlock && ((stats.weak || 0) > 0 || (mateInLethalDanger && isGiftableBlockCard(CARDS, card)))))
  );
  if (stats.wear != null && def.type === 'skill' && needBlock === 0 && !wearSkillHelpsTeam && (incomingDmg === 0 || !stats.weak)) return null;
  if (
    normId === 'dk_strobe' &&
    b.run?.dark &&
    !isDarkSlay &&
    darkLight <= (stats.light || 5) &&
    !hasUnrisenNonVulnZombie &&
    !hasPlayableHighbeam &&
    !hasMoreWaves &&
    totalEnemyHp <= 18
  ) {
    return null;
  }
  // Don't downgrade an already `s_audit`-boosted 12%/turn `s_prompt` burn back down to 6%/turn!
  if (def.id === 's_prompt' && (ultraFoe?.st?.burnv || 0) >= 2 && (b.flags?.burnPct || 0) > (stats.pct || 6) && !b.player?.st?.audit) {
    return null;
  }
  // Against solo HP-immune Ultraman: skip pure attack cards that provide no block/draw/energy
  if (soloUltra && def.type === 'attack' && !(stats.block > 0) && !(stats.draw > 0) && !(stats.en > 0) && !(stats.e > 0)) {
    return null;
  }
  // Pure draw / hand-generator cards: don't waste when hand is already full (10 max)
  const freeHandSlots = Math.max(0, 10 - (b.hand.length - 1));
  if (def.id === 'fork_upstream' && (discardUpstreamEligible <= 0 || freeHandSlots <= 0)) return null;
  if ((def.id === 'ds_open' || def.id === 'ds_distill' || def.id === 'op_sleeve' || def.id === 'op_scout') && freeHandSlots < 1) return null;
  if (
    ((baseId === 'zero_cost' || def.id === 'x_dump' || def.id === 'd_npm') && freeHandSlots < 2) ||
    ((baseId === 'baozi' || def.id === 'dk_manual') && freeHandSlots < 1)
  ) {
    return null;
  }
  const rawCost = b.cost(card);
  // X-cost cards (e.g. `fearless`, `s_prompt`) deal 0 hits when top-left cost is 0 (`card.free`) or energy is 0!
  if (def.cost === 'X' && (rawCost !== 'X' || b.energy <= 0)) return null;
  if (def.id === 'static_life' && b.player?.st?.static_life) return null;
  if (def.id === 'x_runs' && b.player?.st?.runs) return null;
  if (def.id === 'martyr' && !hasAnyRiirSource(b)) return null; // Zero RIIR/consensus in deck -> martyr does nothing!
  if (def.id === 'own_system' && !hasDeckCard(b, (_c, d) => d.kw?.includes('move'))) return null;
  if (def.id === 'arcmutex' && !hasDeckCard(b, (_c, d) => d.kw?.includes('borrow'))) return null;
  if (def.id === 'pain' && (H.cfg.godMode || !hasAnySelfDmgSource(b))) return null;
  const costNum = rawCost === 'X' ? b.energy : (Number(rawCost) || 0);
  if (normId === 'dk_reboot' && costNum > 0 && b.energy <= costNum && !hasZeroCostInDeck) return null;
  if (def.id === 'dk_soda' && playerHp >= playerMaxHp && (freeHandSlots < 1 || (b.energy <= 0 && !hasCostlyCardInHand && !hasPlayableFreeDraw))) return null;
  const hasFollowUpAttack = hasFollowUpAttackAfter(card, costNum);
  // `x_short` / `op_focus` expire on next turn/beat -> never waste energy/HP/exhaust if no follow-up attack is playable!
  // `op_twin` (`macro: 1`) persists across beats/turns -> allow pre-loading during Purge Boss downtime (`isPurgeBoss && !alive.length`)!
  if ((def.id === 'x_short' || def.id === 'op_focus') && !hasFollowUpAttack) return null;
  if (def.id === 'op_twin' && !hasFollowUpAttack && !(isPurgeBoss && !alive.length)) return null;

  // Total immediate self-HP loss BEFORE/DURING card execution (conflict + unsafe + ops self-dmg + unwrap + Hard Mode bugs + Chapter 2 `cite` rules)
  const bugs = card.bugs || [];
  const hasJsonBug = bugs.includes('json');
  const hasHaltBug = bugs.includes('halt');
  const conflictPenalty = def.id === 'conflict' ? 0 : conflictCount;
  const opsCardTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
  const opsSelfHp1 =
    def.id === 'op_both'
      ? Math.floor(playerHp / 2)
      : def.ops && (stats.hp || 0) > 0
        ? stats.hp
        : 0;
  // `op_cut`/`op_vein`/`op_share`/`op_both` call `loseHp` INSIDE `play()`, so under `op_twin` (`macro: 1`)
  // every additional trigger costs HP AGAIN unless trigger 1 already wins/clears all enemies!
  const opsExtraTriggerSelfHp = (() => {
    if (opsSelfHp1 <= 0 || opsCardTriggers <= 1) return 0;
    if (def.id === 'op_both') {
      let hpSim = playerHp - opsSelfHp1;
      let extra = 0;
      for (let k = 1; k < opsCardTriggers; k++) {
        const d = Math.floor(hpSim / 2);
        extra += d;
        hpSim -= d;
      }
      return extra;
    }
    return opsSelfHp1 * (opsCardTriggers - 1);
  })();
  const opsSelfHp = opsSelfHp1;
  const preDamageSelfHp =
    conflictPenalty +
    opsSelfHp1 +
    (def.kw?.includes('unsafe') || def.id === 'lv_margin' ? (stats.hp || 0) : 0);
  const citeRuleSelfHp =
    (hasRuleAtk && def.type === 'attack' ? 2 : 0) +
    (hasRuleSkill && def.type === 'skill' ? 2 : 0) +
    (hasRuleMany && (b.playedThisTurn || 0) >= 3 ? 3 : 0);
  const bugPostSelfHp =
    (bugs.includes('blood') ? 4 : 0) +
    (bugs.includes('token') && playerGold < 3 ? 3 : 0);
  const postDamageSelfHp = (baseId === 'unwrap' ? (stats.self || 0) : 0) + bugPostSelfHp + citeRuleSelfHp;
  const selfHpCost = preDamageSelfHp + postDamageSelfHp;

  // Absolute no-suicide guard: `conflict`, `unsafe`, and `ops` blood cards execute `loseHp` BEFORE card damage!
  if (!H.cfg.godMode && preDamageSelfHp > 0 && playerHp <= preDamageSelfHp) return null;
  if (!H.cfg.godMode && baseId === 'unwrap' && playerHp <= selfHpCost) return null;

  // Guaranteed `x_blame` (`st.blame`) raw AoE reflection damage on `loseHp(..., 'card')`
  const blameCardSelfHp =
    opsSelfHp +
    (def.kw?.includes('unsafe') || def.id === 'lv_margin' ? (stats.hp || 0) : 0) +
    bugPostSelfHp;
  const blameRawAoeDmg = (b.player?.st?.blame || 0) * blameCardSelfHp;
  const blameKillsAllNow =
    blameRawAoeDmg > 0 &&
    alive.length > 0 &&
    alive.every(e => !e.def?.ultra && !willEnemyRevive(b, e) && blameRawAoeDmg >= e.hp);

  // Never play pointless or dangerous self-bleed buffs (`leak`, `lv_margin`, `op_adren`, `nightly`, `transmute`) when !godMode
  if (!H.cfg.godMode) {
    if ((def.id === 'leak' || def.id === 'lv_margin' || def.id === 'op_adren') && !blameKillsAllNow && (H.cfg.infEnergy || !needsMoreEnergy)) return null;
    if (def.id === 'op_both' && playerHp < 10) return null;
    if (
      def.id === 'nightly' &&
      (H.cfg.infEnergy ||
        totalEnemyHp <= 30 ||
        playerHp <= Math.max(24, Math.floor(playerMaxHp * 0.4)) ||
        ((b.player?.st?.nightly || 0) >= 1 && playerHp <= Math.floor(playerMaxHp * 0.65)))
    ) {
      return null;
    }
    if (def.id === 'transmute' && playerHp <= Math.max(15, selfHpCost + hpReserve + 4)) return null;
  }

  const isSuperLoopStep = Boolean(
    cloneForkSuperActive &&
    !hasReadyFreeSuperPayload &&
    ((superLoopState === 'A' && def.id === 'clone' && (costNum === 0 || canPay1IgniteCloneLoop)) ||
      (superLoopState === 'B' && def.id === 'fork_fork' && card.up && costNum === 0) ||
      (superLoopState === 'C' && def.id === 'clone' && costNum === 0))
  );
  const superLoopPick = !isSuperLoopStep
    ? null
    : superLoopState === 'A'
      ? 'fork_fork'
      : superLoopState === 'B'
        ? 'clone'
        : 'payload';
  const isCloneLoopPlay = Boolean(
    isSuperLoopStep ||
    (cloneLoopActive &&
      ((def.id === 'clone' && (cloneLoopReady ? costNum === 0 : canPay1IgniteCloneLoop)) ||
        (def.id === 'fork_fork' && canForkIgniteLoop)))
  );
  let pickUid = null;
  if (def.pick) {
    pickUid = pickSecondaryCard(b, card, def, {
      allowCloneLoop: isCloneLoopPlay && !isSuperLoopStep,
      superLoopPick,
      ctx,
    });
    if (pickUid == null) return null;
  }

  const targetIdx = pickBestTarget(b, card, def, stats, alive, junkCount, rawCost, handJunkCount);
  const targetObj = targetIdx >= 0 ? b.enemies[targetIdx] : alive[0];

  // Skip conditional cards whose prerequisite is unmet (would deal 0 / waste exhaust / waste flashlight)
  if (def.id === 'bench' && !(targetObj?.st?.riir > 0)) return null;
  if (def.id === 'd_quit' && Math.max(...alive.map(e => getEnemyThreat(b, e))) <= 0) return null;
  if (def.id === 'inj_roleplay' && costNum > 0 && Math.max(...alive.map(e => getEnemyThreat(b, e))) <= 0) return null;
  if (
    normId === 'dk_torch' &&
    ((!hasPlayableAttack && !hasPlayableHighbeam && !hasPlayableFreeDraw && needBlock === 0 && !coopAllyCanAttack && !mateNeedsBlock) ||
      (targetObj && (targetObj.st?.vuln || 0) >= 2 && ((needBlock === 0 && !mateNeedsBlock) || (targetObj.st?.weak || 0) >= 1)) ||
      (b.run?.dark && !isDarkSlay && darkLight <= (stats.light || 2) && !hasUnrisenNonVulnZombie && !hasPlayableHighbeam && needBlock === 0 && !mateNeedsBlock && !hasMoreWaves && totalEnemyHp <= 18))
  ) {
    return null;
  }

  // Pre-compute offense lethal, wave clears, lunge interrupts, shell-crack stuns, `loopagent` 15-dmg reset, `deadlock` unlock & `mate` rage, and exact recoil!
  let totalDmg = 0;
  let primaryDmg = 0;
  let killsThreat = false;
  let clearsCurrentWave = false;
  let killsAll = false;
  let killsAny = false;
  let killsNonMinion = false;
  let killedThreatDmg = 0;
  let mateRageExtraDmg = 0;
  let killsLastCite = false;
  let unlocksDeadlockCard = false;
  let cracksIndieShell = false;
  let cracksWrapperShell = false;
  let flinchesSniper = false;
  let breaksSniperCombo = false;
  let breaksTurret = false;
  let focusesTurret = false;
  let resetsLoopAgent = false;
  let preventsCloneSplit = false;
  let interruptsLunge = false;
  let breaksLungeCombo = false;
  let interruptsMysql = false;
  let stimRageStacks = 0;
  let triggersUnrisenZombieRevive = false;
  let revivedZombieTarget = null;
  let benchFinishesTarget = false;
  let recoilRaw = 0;
  let deathBlastRaw = 0;
  const aliveCites = alive.filter(e => enemyKind(e) === 'cite');
  const playerBlock = b.player?.block || 0;
  const targetCanMiss = canMissTarget(def, targetObj);
  const cardPlayTriggers = (def.type === 'attack' && b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
  // Number of separate `hit()` / `hitAll()` calls that each trigger `e.st.thorns` once!
  const thornsHitsPerFoe =
    baseId === 'gc'
      ? junkCount * cardPlayTriggers
      : def.id === 'x_ship'
        ? handJunkCount * cardPlayTriggers
        : def.id === 'fork_army' || def.id === 'ds_moe'
          ? (stats.times || 1) * cardPlayTriggers
          : rawCost === 'X'
            ? Math.max(0, b.energy) * cardPlayTriggers
            : cardPlayTriggers;
  // Number of individual `damage()` calls per enemy (each triggers `stim.damaged` +1 pride up to 2/turn!)
  const stimHitsPerFoe =
    baseId === 'gc' || def.id === 'x_ship' || def.id === 'fork_army' || def.id === 'ds_moe' || rawCost === 'X'
      ? thornsHitsPerFoe
      : Math.max(1, stats.times || 1) * cardPlayTriggers;
  const addStimRage = (foe, dmgToFoe, hitsToFoe) => {
    if (!foe || foe.id !== 'stim' || (foe.high || 0) >= 2 || dmgToFoe <= 0) return;
    const preBlk = stripsBlock(def.id) ? 0 : (foe.block || 0);
    if (dmgToFoe <= preBlk) return;
    const remCap = Math.max(0, 2 - (foe.high || 0));
    const perHitEst = dmgToFoe / Math.max(1, hitsToFoe);
    const blkHits = preBlk > 0 ? Math.min(hitsToFoe - 1, Math.floor(preBlk / Math.max(1, perHitEst))) : 0;
    const gained = Math.min(remCap, Math.max(1, hitsToFoe - blkHits));
    if (gained <= 0) return;
    stimRageStacks += gained;
    if (!foe.st?.inject && foe.move?.dmg != null) {
      const rawTimes = typeof foe.move.times === 'function' ? foe.move.times(b, foe) : (foe.move.times || 1);
      const effTimes = Math.max(0, Math.max(1, rawTimes) - (foe.st?.confuse || 0));
      if (effTimes > 0) mateRageExtraDmg += gained * effTimes;
    }
  };
  const addMateRage = deadEnemy => {
    // Original Dark Mode (`run.dark.raw`): killing `fan_sign`/`fan_torch` gives `painter` +1 pride!
    if (b.run?.dark?.raw && deadEnemy?.def?.fan) {
      const painter = alive.find(m => m !== deadEnemy && m.id === 'painter');
      if (painter && !painter.st?.inject && painter.move?.dmg != null) {
        const rawTimes = typeof painter.move.times === 'function' ? painter.move.times(b, painter) : (painter.move.times || 1);
        const effTimes = Math.max(0, Math.max(1, rawTimes) - (painter.st?.confuse || 0));
        if (effTimes > 0) mateRageExtraDmg += effTimes;
      }
    }
    const mateId = deadEnemy?.def?.mate;
    if (!mateId) return;
    const mate = alive.find(m => m !== deadEnemy && m.id === mateId);
    if (!mate || mate.st?.inject) return;
    const mv = mate.move;
    if (mv?.dmg == null) return;
    const rawTimes = typeof mv.times === 'function' ? mv.times(b, mate) : (mv.times || 1);
    const effTimes = Math.max(0, Math.max(1, rawTimes) - (mate.st?.confuse || 0));
    if (effTimes > 0) mateRageExtraDmg += 3 * effTimes;
  };
  const imminentThreatOf = e => (isImminentFoe(e) ? getEnemyThreat(b, e) : 0);
  if (!hasJsonBug) {
    if (def.id === 'ds_chan') {
      // `ds_chan` has `target: 'all'` in card data, but actually hits `times` (4) RANDOM alive enemies total!
      const avgDmg =
        alive.reduce((s, e) => s + estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount), 0) /
        Math.max(1, alive.length);
      totalDmg = Math.round(avgDmg);
      primaryDmg = totalDmg;
      const maxThorns = Math.max(0, ...alive.map(e => e.st?.thorns || 0));
      if (maxThorns > 0 && totalDmg > 0) recoilRaw += maxThorns * (stats.times || 4) * cardPlayTriggers;
      if (alive.length === 1) {
        const solo = alive[0];
        const effHp = solo.hp + (solo.block || 0) + (solo.st?.shell || 0);
        if (!solo.def?.ultra && totalDmg >= effHp) {
          if (willEnemyRevive(b, solo)) {
            if (solo.def?.zombie) {
              triggersUnrisenZombieRevive = true;
              revivedZombieTarget = solo;
              if (solo.move?.maul) killedThreatDmg += imminentThreatOf(solo);
            }
          } else {
            killsAny = true;
            if (!solo.def?.minion && !solo.def?.hang && !solo.copy) killsNonMinion = true;
            clearsCurrentWave = true;
            if (solo.id === 'c') deathBlastRaw += 10;
            if (enemyKind(solo) === 'cite') killsLastCite = true;
            const th = getEnemyThreat(b, solo);
            if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(solo); }
          }
        } else if (solo.st?.lunge > 0 && totalDmg >= solo.st.lunge) {
          interruptsLunge = true;
          killedThreatDmg += imminentThreatOf(solo);
        }
      }
    } else if (def.target === 'all' && (stats.dmg != null || baseId === 'gc')) {
      let deadCnt = 0;
      let deadCites = 0;
      const deadSet = new Set();
      for (const e of alive) {
        const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount);
        totalDmg += d;
        if (e.st?.thorns && d > 0) recoilRaw += e.st.thorns * thornsHitsPerFoe;
        if (e.id === 'redis' && !e.hole && e.block > 0 && d >= e.block) recoilRaw += 8;
        const kind = enemyKind(e);
        if (!e.def?.ultra && d >= e.hp + (e.block || 0) + (e.st?.shell || 0)) {
          if (willEnemyRevive(b, e)) {
            if (e.def?.zombie) {
              triggersUnrisenZombieRevive = true;
              if (!revivedZombieTarget) revivedZombieTarget = e;
              if (e.move?.maul) killedThreatDmg += imminentThreatOf(e);
            }
          } else {
            deadCnt++;
            killsAny = true;
            if (!e.def?.minion && !e.def?.hang && !e.copy) killsNonMinion = true;
            deadSet.add(e);
            if (kind === 'cite') deadCites++;
            if (e.id === 'c') deathBlastRaw += 10;
            if (e.st?.holding || (b.hand || []).some(c => c.lock === e.i)) unlocksDeadlockCard = true;
            if (e.def?.hang) breaksTurret = true;
            const th = getEnemyThreat(b, e);
            if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(e); }
          }
        } else {
          if (e.st?.lunge > 0 && d >= e.st.lunge) {
            interruptsLunge = true;
            killedThreatDmg += imminentThreatOf(e);
          } else if (e === lungeFoe && canBreakLungeThisTurn && d > 0) {
            breaksLungeCombo = true;
          }
          if (e.id === 'sniper' && (e.key === 'shot' || e === sniperShootingFoe)) {
            const hpDmg = Math.max(0, d - (e.block || 0));
            if ((e.took || 0) + hpDmg >= sniperFlinchThreshold) {
              flinchesSniper = true;
              killedThreatDmg += imminentThreatOf(e);
            } else if (e === sniperShootingFoe && canFlinchSniperThisTurn && hpDmg > 0) {
              breaksSniperCombo = true;
            }
          }
          if (e.def?.hang && d > 0) focusesTurret = true;
          if ((kind === 'indie' || kind === 'spcx') && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksIndieShell = true;
            killedThreatDmg += imminentThreatOf(e);
          }
          if ((kind === 'wrapper' || kind === 'riot') && e.st?.shell > 0 && d >= (e.block || 0) + e.st.shell) {
            cracksWrapperShell = true;
          }
          if (kind === 'loopagent' && (e.st?.loopn || 1) >= 2) {
            const hpDmg = Math.max(0, d - (e.block || 0));
            if ((e.took || 0) + hpDmg >= 15) {
              resetsLoopAgent = true;
              if (e.key === 'sorry' && isImminentFoe(e)) killedThreatDmg += 3 * ((e.st.loopn || 1) - 1);
            }
          }
          if (e.id === 'mysql' && (e.scan ?? 0) >= 0 && (e.key === 'out' || getEnemyThreat(b, e) >= 20)) {
            const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
            if ((e.scan || 0) + hpDmg >= 26) {
              interruptsMysql = true;
              killedThreatDmg += imminentThreatOf(e);
            }
          }
          if (e.id === 'stim' && d > 0) addStimRage(e, d, stimHitsPerFoe);
        }
      }
      for (const e of deadSet) {
        if (e.def?.mate) {
          const mate = alive.find(m => !deadSet.has(m) && m.id === e.def.mate);
          if (mate) addMateRage(e);
        }
      }
      if (aliveCites.length > 0 && deadCites >= aliveCites.length) killsLastCite = true;
      const hasBossNonMinion = !isPurgeBoss && alive.some(e => !e.def?.minion);
      if (deadCnt >= alive.length || (hasBossNonMinion && alive.every(e => deadSet.has(e) || e.def?.minion))) clearsCurrentWave = true;
    } else if (def.type === 'attack' || stats.dmg != null || baseId === 'bench') {
      primaryDmg = estimateCardDamage(b, card, def, stats, targetObj, junkCount, rawCost, handJunkCount);
      totalDmg = primaryDmg;
      if (def.id === 'ds_throw' && alive.length >= 2) {
        // Also hits a random second enemy for full `dmg`!
        const others = alive.filter(e => e !== targetObj);
        const avgOther =
          others.reduce((s, e) => s + estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunkCount), 0) /
          others.length;
        totalDmg += Math.round(avgOther);
      }
      if (targetObj?.st?.thorns && totalDmg > 0) {
        recoilRaw += targetObj.st.thorns * thornsHitsPerFoe;
      }
      if (targetObj?.id === 'redis' && !targetObj.hole && targetObj.block > 0 && !stripsBlock(def.id) && primaryDmg >= targetObj.block) {
        recoilRaw += 8;
      }
      const targetKind = enemyKind(targetObj);
      const effHp =
        cracksShellInstant(def.id)
          ? (targetObj?.hp || 0)
          : stripsBlock(def.id)
            ? (targetObj?.hp || 0) + (targetObj?.st?.shell || 0)
            : (targetObj?.hp || 0) + (targetObj?.block || 0) + (targetObj?.st?.shell || 0);
      if (targetObj && !targetObj.def?.ultra && !targetCanMiss && primaryDmg >= effHp) {
        if (willEnemyRevive(b, targetObj)) {
          if (targetObj.def?.zombie) {
            triggersUnrisenZombieRevive = true;
            revivedZombieTarget = targetObj;
            if (targetObj.move?.maul) killedThreatDmg += imminentThreatOf(targetObj);
          }
        } else {
          killsAny = true;
          if (!targetObj.def?.minion && !targetObj.def?.hang && !targetObj.copy) killsNonMinion = true;
          if (targetObj.id === 'c') deathBlastRaw += 10;
          if (targetKind === 'cite' && aliveCites.length === 1) killsLastCite = true;
          if (targetObj.st?.holding || (b.hand || []).some(c => c.lock === targetObj.i)) unlocksDeadlockCard = true;
          if (targetObj.def?.hang) breaksTurret = true;
          const th = getEnemyThreat(b, targetObj);
          if (th > 0) { killsThreat = true; killedThreatDmg += imminentThreatOf(targetObj); }
          const hasBossNonMinion = !isPurgeBoss && alive.some(e => !e.def?.minion);
          if (alive.length === 1 || (hasBossNonMinion && alive.every(e => e === targetObj || e.def?.minion))) clearsCurrentWave = true;
          else addMateRage(targetObj);
        }
      } else if (targetObj && !targetCanMiss) {
        if (targetObj.st?.lunge > 0 && primaryDmg >= targetObj.st.lunge) {
          interruptsLunge = true;
          killedThreatDmg += imminentThreatOf(targetObj);
        } else if (targetObj === lungeFoe && canBreakLungeThisTurn && primaryDmg > 0) {
          breaksLungeCombo = true;
        }
        if (targetObj.id === 'sniper' && (targetObj.key === 'shot' || targetObj === sniperShootingFoe)) {
          const hpDmg = Math.max(0, primaryDmg - (stripsBlock(def.id) ? 0 : (targetObj.block || 0)));
          if ((targetObj.took || 0) + hpDmg >= sniperFlinchThreshold) {
            flinchesSniper = true;
            killedThreatDmg += imminentThreatOf(targetObj);
          } else if (targetObj === sniperShootingFoe && canFlinchSniperThisTurn && hpDmg > 0) {
            breaksSniperCombo = true;
          }
        }
        if (targetObj.def?.hang && primaryDmg > 0) focusesTurret = true;
        const preShellBlock = stripsBlock(def.id) ? 0 : (targetObj.block || 0);
        if ((targetKind === 'indie' || targetKind === 'spcx') && targetObj.st?.shell > 0 && (cracksShellInstant(def.id) || primaryDmg >= preShellBlock + targetObj.st.shell)) {
          cracksIndieShell = true;
          killedThreatDmg += imminentThreatOf(targetObj);
        }
        if ((targetKind === 'wrapper' || targetKind === 'riot') && targetObj.st?.shell > 0 && (cracksShellInstant(def.id) || primaryDmg >= preShellBlock + targetObj.st.shell)) {
          cracksWrapperShell = true;
        }
        if (targetKind === 'loopagent' && (targetObj.st?.loopn || 1) >= 2) {
          const hpDmg = Math.max(0, primaryDmg - (targetObj.block || 0));
          if ((targetObj.took || 0) + hpDmg >= 15) {
            resetsLoopAgent = true;
            if (targetObj.key === 'sorry' && isImminentFoe(targetObj)) killedThreatDmg += 3 * ((targetObj.st.loopn || 1) - 1);
          }
        }
        if (targetObj.id === 'mysql' && (targetObj.scan ?? 0) >= 0 && (targetObj.key === 'out' || getEnemyThreat(b, targetObj) >= 20)) {
          const hpDmg = Math.max(0, primaryDmg - (stripsBlock(def.id) ? 0 : (targetObj.block || 0)));
          if ((targetObj.scan || 0) + hpDmg >= 26) {
            interruptsMysql = true;
            killedThreatDmg += imminentThreatOf(targetObj);
          }
        }
        if (targetObj.id === 'stim' && primaryDmg > 0) addStimRage(targetObj, primaryDmg, stimHitsPerFoe);
        if (targetKind === 'clonecrab' && unsplitCloneCrab && targetObj.hp >= 6 && (stats.times || 1) === 1) {
          const hpAfter = targetObj.hp - Math.max(0, primaryDmg - (targetObj.block || 0));
          if (hpAfter < 6) preventsCloneSplit = true;
        }
      }
      // For `bench`: also check if `bench` dmg + post-halving end-of-turn raw RIIR tick finishes the target this turn!
      if (def.id === 'bench' && targetObj && !willEnemyRevive(b, targetObj)) {
        let remRiir = targetObj.st?.riir || 0;
        const triggers = (b.player?.st?.macro ? 2 : 1) * (card?.echo || 1);
        for (let i = 0; i < triggers; i++) remRiir = Math.floor(remRiir / 2);
        const hpAfterHit = targetObj.hp - Math.max(0, totalDmg - (targetObj.block || 0));
        if (hpAfterHit <= remRiir) {
          benchFinishesTarget = true;
          const th = getEnemyThreat(b, targetObj);
          if (th > 0) killsThreat = true;
        }
      }
    }
  }
  // `fc_debunk` (`st.joint`) deals `st.joint` AoE damage to all alive enemies on every debunked fake news card!
  const debunkCountNow = !hasJsonBug
    ? def.id === 'fc_retract'
      ? fakeInAllPiles
      : def.id === 'fc_chain'
        ? fakeInHand
        : (def.id === 'fc_paper' || def.id === 'fc_source') && fakeInHand > 0
          ? 1
          : 0
    : 0;
  const jointDebunkDmgPerFoe = debunkCountNow * (b.player?.st?.joint || 0);
  if (jointDebunkDmgPerFoe > 0 && alive.length > 0) {
    const nonUltra = alive.filter(e => !e.def?.ultra);
    totalDmg += jointDebunkDmgPerFoe * nonUltra.length;
    if (nonUltra.length > 0 && alive.every(e => !e.def?.ultra && !willEnemyRevive(b, e) && jointDebunkDmgPerFoe >= e.hp + (e.block || 0) + (e.st?.shell || 0))) {
      killsAny = true;
      if (nonUltra.some(e => !e.def?.minion && !e.def?.hang && !e.copy)) killsNonMinion = true;
      clearsCurrentWave = true;
    }
  }
  if (blameRawAoeDmg > 0 && !hasJsonBug) {
    const nonUltra = alive.filter(e => !e.def?.ultra);
    totalDmg += blameRawAoeDmg * nonUltra.length;
    if (blameKillsAllNow) {
      killsAny = true;
      killsNonMinion = true;
      clearsCurrentWave = true;
    }
  }
  killsAll = clearsCurrentWave && !hasMoreWaves;

  // Preserve RIIR stacks on healthy enemies:
  // 1) Never detonate `bench` early while playable RIIR-stacking cards remain (unless `bench` already finishes the battle now).
  // 2) Never halve low/medium RIIR stacks on a healthy enemy just for spare energy — let RIIR keep ticking & stacking!
  if (def.id === 'bench' && targetObj) {
    const curRiir = targetObj.st?.riir || 0;
    const finishesNow = killsAll || benchFinishesTarget;
    if (!killsAll && hasPlayableRiir) return null;
    if (!finishesNow) {
      const effMul = (stats.mul || 2) * (targetObj.st?.vuln ? 1.5 : 1) * (b.player?.st?.macro ? 1.5 : 1);
      const bigStack = effMul >= 3 ? curRiir >= 12 : curRiir >= 18;
      const bigChunk = totalDmg >= (targetObj.hp + (targetObj.block || 0)) * (effMul >= 3 ? 0.55 : 0.65);
      if (!bigStack && !bigChunk) return null;
    }
  }

  // Compute exact end-of-turn HP survival including thorns & `sandwich` counter-hit eating Block before enemy attacks land!
  const reactRaw = reactTriggerNext && !killsAll ? 2 : 0;
  const sandwichRaw = sandwichFirstAtk && def.type === 'attack' && !killsAll ? 3 : 0;
  const flatBlockableRecoil = recoilRaw + deathBlastRaw + reactRaw + sandwichRaw;
  const passiveCardBlock =
    (def.kw?.includes('move') ? (b.player?.st?.own_system || 0) : 0) +
    (card.temp && b.has?.('gpl') ? 2 : 0) +
    (b.has?.('lambda') && costNum >= 2 ? 4 : 0) +
    (b.has?.('dongle') && b.playedThisTurn === 2 ? 5 : 0) +
    ((b.player?.st?.sig || 0) > 0 && b.playedThisTurn === 2 ? b.player.st.sig : 0);
  const tCheckBlock = def.id === 't_check' ? (curBlock < 10 ? (stats.block || 0) : 0) : (stats.block || 0);
  const archiveBlockNow = debunkCountNow * (b.player?.st?.archive || 0);
  const cardBlockNow =
    passiveCardBlock +
    archiveBlockNow +
    (hasJsonBug
      ? 0
      : tCheckBlock +
        (def.id === 'lv_hedge' && b.flags?.levered ? (stats.block || 0) : 0) +
        (stats.tb || 0) +
        (def.id === 't_double' ? curBlock : 0) +
        (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
        (def.id === 'x_same' ? (targetObj?.block || 0) : 0));
  const opLeechHealNow =
    def.id === 'op_leech' && targetObj && !hasJsonBug
      ? Math.floor(Math.min(targetObj.hp || 0, Math.max(0, primaryDmg - (targetObj.block || 0))) / 3)
      : 0;
  const opReapHealNow =
    killsNonMinion && (b.player?.st?.reap || 0) > 0 ? b.player.st.reap : 0;
  const turretMendHealNow = breaksTurret ? (b.rule?.run?.mend || 6) : 0;
  const cardHealNow = hasJsonBug
    ? 0
    : def.id === 'bankrupt'
      ? Math.max(0, playerMaxHp - playerHp)
      : ((def.id === 'dk_frisk' ? 0 : (stats.heal || 0)) + (stats.th || 0) + opLeechHealNow + opReapHealNow + turretMendHealNow);
  const totalBlockPool = playerBlock + cardBlockNow;
  const blockAfterRecoil = Math.max(0, totalBlockPool - flatBlockableRecoil);
  const overflowRecoilHp = Math.max(0, flatBlockableRecoil - totalBlockPool);
  // `cite.death` calls `uncite()` BEFORE `this.rules(i)` executes! So killing the last `cite` incurs 0 rule HP loss!
  // Under `op_twin`/`macro`, trigger 2 of `op_cut`/`op_vein`/`op_share`/`op_both` runs ONLY if trigger 1 doesn't clear all enemies!
  let singleTriggerClearsAll = false;
  if (opsExtraTriggerSelfHp > 0 && clearsCurrentWave && alive.length === 1 && targetObj && !willEnemyRevive(b, targetObj)) {
    const oneEffHp = stripsBlock(def.id) ? (targetObj.hp || 0) + (targetObj.st?.shell || 0) : (targetObj.hp || 0) + (targetObj.block || 0) + (targetObj.st?.shell || 0);
    const oneDmg = def.id === 'op_both'
      ? Math.floor(b.outgoing(opsSelfHp1 * (stats.mul || 2)) * (targetObj.st?.vuln ? 1.5 : 1))
      : Math.floor(primaryDmg / Math.max(1, opsCardTriggers));
    if (oneDmg >= oneEffHp) singleTriggerClearsAll = true;
  }
  const appliedExtraOpsHp = singleTriggerClearsAll ? 0 : opsExtraTriggerSelfHp;
  const effectiveCiteRuleHp = killsLastCite ? 0 : citeRuleSelfHp;
  const effectivePostSelfHp = postDamageSelfHp - citeRuleSelfHp + effectiveCiteRuleHp + appliedExtraOpsHp;
  const effectiveSelfHpCost = preDamageSelfHp + effectivePostSelfHp;
  const hpAfterCard = Math.min(playerMaxHp, playerHp - preDamageSelfHp - effectivePostSelfHp - overflowRecoilHp + cardHealNow);

  // Estimate how much additional block can still be played with remaining energy after this card
  let maxExtraBlockAfter = 0;
  const remEnergyAfter = Math.max(0, b.energy - costNum);
  if (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0) {
    let energyBudget = remEnergyAfter;
    const otherBlocks = [];
    for (const oc of b.hand) {
      if (oc === card || oc.neg || oc.bugs?.includes('json')) continue;
      const od = CARDS[oc.id];
      if (!od || !b.canPlay(oc)) continue;
      const ost = getCardStats(b, oc, od);
      const ob = (ost.block || 0) + ((od.pic || od.id) === 'matching' && b.anyAttack?.() ? (ost.b2 || 0) : 0);
      if (ob <= 0) continue;
      const ocst = b.cost(oc);
      const ocNum = ocst === 'X' ? 0 : (Number(ocst) || 0);
      if (ocNum <= energyBudget) otherBlocks.push({ ob, ocNum });
    }
    otherBlocks.sort((a, c) => c.ob / Math.max(0.5, c.ocNum) - a.ob / Math.max(0.5, a.ocNum));
    for (const { ob, ocNum } of otherBlocks) {
      if (ocNum <= energyBudget) {
        maxExtraBlockAfter += ob;
        energyBudget -= ocNum;
      }
    }
    if (b.has?.('coroutine') && energyBudget > 0) maxExtraBlockAfter += energyBudget * 4;
  }

  // Newly spawned wave enemies start asleep (`kind: 'sleep'`), so `clearsCurrentWave` zeroes combat damage this turn,
  // while `endTurnSelfDmg` / `rule_save` STILL apply unless `!hasMoreWaves` (`killsAll`)!
  // `d_catch` / `op_ghost` grant `catcher` (+1 attack dodge), neutralizing the soonest imminent attacker's threat!
  const firstDodgedThreat =
    !clearsCurrentWave && (def.id === 'd_catch' || def.id === 'op_ghost') && !b.player?.st?.catcher
      ? (() => {
          const cands = alive
            .filter(e => getEnemyThreat(b, e) > 0 && isImminentFoe(e))
            .sort((a, c) => (Number.isFinite(a.cd) ? a.cd : 0) - (Number.isFinite(c.cd) ? c.cd : 0));
          return cands.length ? getEnemyThreat(b, cands[0]) : 0;
        })()
      : 0;
  const selfVulnBug = Boolean(bugs.includes('vuln') && !b.player?.st?.vuln && !killsAll && !clearsCurrentWave);
  const rawRemIncoming = clearsCurrentWave
    ? 0
    : Math.max(0, incomingDmg - killedThreatDmg - firstDodgedThreat) + mateRageExtraDmg;
  const vulnBugExtraDmg = selfVulnBug && rawRemIncoming > 0 ? Math.floor(rawRemIncoming * 0.5) : 0;
  const remIncoming = rawRemIncoming + vulnBugExtraDmg;
  const baseNodeBlock = isLiveBattle ? 0 : (b.player?.st?.node || 0);
  const nodeEndBlock = isLiveBattle ? 0 : (baseNodeBlock + (def.id === 'st_node' ? (stats.v || 6) : 0));
  const projectedBlockAtEnd = blockAfterRecoil + maxExtraBlockAfter;
  const fwEndBlock = !isLiveBattle && b.has?.('firewall') && projectedBlockAtEnd === 0 ? 6 : 0;
  const panicSellReduced =
    panicSellEndDmg > 0
      ? def.id === 'fc_seen' || def.id === 'fc_chain' || def.id === 'fc_retract'
        ? panicSellEndDmg
        : def.fake || def.id === 'fc_paper' || def.id === 'fc_source'
          ? Math.min(
              panicSellEndDmg,
              Math.ceil((def.fake ? (stats.hurt || 4) : 4) * (b.flags?.front === 'panic' ? 2 : 1) * (b.has?.('foil') ? 0.5 : 1))
            )
          : 0
      : 0;
  const effectiveEndTurnSelfDmg = Math.max(0, endTurnSelfDmg - panicSellReduced);
  const ruleSaveAfter = hasRuleSave && !killsAll && !killsLastCite ? remEnergyAfter * 3 : 0;
  const ruleSaveBase = hasRuleSave ? Math.max(0, b.energy) * 3 : 0;
  const projectedEndDmg = killsAll
    ? 0
    : effectiveEndTurnSelfDmg + ruleSaveAfter + Math.max(0, remIncoming - (projectedBlockAtEnd + fwEndBlock + nodeEndBlock));
  const projectedHpAfterTurn = hpAfterCard - projectedEndDmg;
  const baselineFw = !isLiveBattle && b.has?.('firewall') && playerBlock === 0 ? 6 : 0;
  const baselineProjectedHp =
    playerHp - endTurnSelfDmg - ruleSaveBase - Math.max(0, incomingDmg - (playerBlock + baselineFw + baseNodeBlock));

  // Strict anti-suicide checks (when !godMode):
  // 1) Never die during card execution (e.g. `c` core-dumped blast fires BEFORE `checkWin()`, `thorns` fires on hit!)
  if (!H.cfg.godMode && !isLastStand && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0) && hpAfterCard <= 0) return null;
  // 2) Never let self-damage, self-vuln bug, OR thorns/redis/react recoil leave projected post-turn HP in lethal/critical range (<= 4),
  //    EXCEPT when this card genuinely saves you from death (`projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp`)!
  if (!H.cfg.godMode && !killsAll && !isLastStand && (flatBlockableRecoil > 0 || effectiveSelfHpCost > 0 || vulnBugExtraDmg > 0)) {
    const savesLife = projectedHpAfterTurn > 0 && projectedHpAfterTurn > baselineProjectedHp;
    if (projectedHpAfterTurn <= 4 && !savesLife) return null;
    if (effectiveSelfHpCost > 0 && !(savesLife && baselineProjectedHp <= 0) && playerHp <= effectiveSelfHpCost + hpReserve) return null;
  }

  let score = 0;
  let giftAllyBlock = false;

  // Priority specials
  if (def.id === 'd_todo') {
    score = 10000;
  } else if (def.id === 'd_catch') {
    if (b.enemies[0]?.key === 'free' && !b.player?.st?.catcher) score = 9000;
    else if (!H.cfg.godMode && !b.player?.st?.catcher && needBlock >= 8) score = 260 + needBlock * 4;
    else score = -10;
  } else if (def.id === 's_plug' && ultraFoe?.key === 'raise') {
    score = 1200; // Immediately unplug Ultraman's +15% fundraising!
  } else if (def.id === 'inj_system') {
    if (targetObj && !targetObj.st?.inject && !targetObj.def?.ultra) {
      const th = getEnemyThreat(b, targetObj);
      if (targetObj.id === 'agent') score = 1100;
      else if (th > 0 || targetObj.hp >= 25) score = 240 + th * 10;
      else score = -10;
    } else {
      score = -10;
    }
  } else if (def.id === 'conflict') {
    score = H.cfg.godMode ? -10 : 800;
  } else if (def.id === 'op_nda') {
    score = 195 + Math.min(needBlock, 10) * 6;
  } else if (def.fake) {
    // Unprotected fake news (`fn_*`): exhaust it BEFORE endTurn (or real-time 5-card leftmost eviction!) to avoid losing HP + card + gold!
    const hurt = Math.ceil((stats.hurt || 4) * (b.flags?.front === 'panic' ? 2 : 1) * (b.has?.('foil') ? 0.5 : 1));
    const evictBonus = isLiveBattle && realtimeEvictCard && card === realtimeEvictCard ? 160 : 0;
    score = 320 + hurt * 15 + (stats.gold || 0) * 6 + (def.id === 'fn_viral' ? 80 : 0) + (hasMelonFoe ? 90 : 0) + evictBonus;
  } else if (def.trade && b.live) {
    // Chapter 3 Alameda Real-Time K-Line Trading Boss (`tr_*` cards, both Solo `RS` and Co-op `VS` mirror):
    const live = b.live;
    const her = live.her;
    const fx = live.fx || {};
    const allBets = Array.isArray(live.bets) ? live.bets : [];
    const bets = b.far ? allBets.filter(bt => bt.s == null || bt.s === b.meSeat) : allBets;
    const isAhead = bt => (typeof live.ahead === 'function' ? live.ahead(bt) : (live.p - bt.entry) * bt.side > 0);
    const hasWinningBet = bets.some(isAhead);
    const hasActiveBet = bets.length > 0;
    const hpLow = playerHp < playerMaxHp * 0.7;
    if (def.id === 'tr_take') {
      score = hasWinningBet ? 1200 : -10;
    } else if (def.id === 'tr_stop') {
      score = hasActiveBet && !(fx.stop > 0) ? 650 : -10;
    } else if (def.id === 'tr_iceberg') {
      score = !(fx.ice > 0) ? (live.mode?.key === 'hunt' ? 1150 : 750) : -10;
    } else if (def.id === 'tr_lazy') {
      score = !(fx.lazy > 0) && (hpLow || alive.length > 0 || live.mode?.key === 'hunt') ? 700 : -10;
    } else if (def.id === 'tr_squeeze') {
      score = her ? 1100 : -10;
    } else if (def.id === 'tr_spoof') {
      score = her && !(fx.spoof > 0) ? 950 : -10;
    } else if (def.id === 'tr_pump' || def.id === 'tr_dump') {
      const pushDir = def.id === 'tr_pump' ? 1 : -1;
      const liquidatesHer = Boolean(her && pushDir === -her.side);
      const helpsBet = bets.some(bt => bt.side === pushDir);
      score = liquidatesHer ? 880 : helpsBet ? 700 : -10;
    } else if (def.id === 'tr_up' || def.id === 'tr_down') {
      const betDir = def.id === 'tr_up' ? 1 : -1;
      let forecastDir = 0;
      if (fx.news > 0 && live.p != null) {
        let pts = null;
        if (typeof live.forecast === 'function') {
          try { pts = live.forecast(5); } catch {}
        } else if (Array.isArray(live.fore) && live.fore.length) {
          pts = live.fore;
        }
        if (Array.isArray(pts) && pts.length) {
          const lastPt = pts[pts.length - 1];
          const endP = typeof lastPt === 'number' ? lastPt : (lastPt?.p ?? lastPt?.[1]);
          if (typeof endP === 'number' && Math.abs(endP - live.p) > 0.2) {
            forecastDir = endP > live.p ? 1 : -1;
          }
        }
      }
      const trendDir = live.mode?.key === 'trend' ? live.mode.dir : (live.mode?.key === 'ramp' ? 1 : 0);
      const refAnchor =
        live.anchor ??
        (Array.isArray(live.candles) && live.candles.length
          ? live.candles.reduce((s, cd) => s + (cd.c ?? live.p), 0) / live.candles.length
          : null);
      const meanRevDir = refAnchor && live.p ? (live.p < refAnchor ? 1 : -1) : 0;
      const snapDir = live.mode?.key === 'snap' ? meanRevDir : 0;
      const hasSqueeze = b.hand.some(h => h.id === 'tr_squeeze' || (her && ((her.side === 1 && h.id === 'tr_dump') || (her.side === -1 && h.id === 'tr_pump'))));
      const goodDir = forecastDir
        ? betDir === forecastDir
        : Boolean(
            (trendDir && betDir === trendDir) ||
            (snapDir && betDir === snapDir) ||
            (her && hasSqueeze && betDir === -her.side) ||
            (!trendDir && !snapDir && betDir === meanRevDir)
          );
      const riskyLethal = !goodDir && !H.cfg.godMode && !(fx.stop > 0) && !(fx.lazy > 0) && playerHp <= (stats.hurt || 10) + 4;
      score = goodDir ? (forecastDir ? 680 : 540) : (riskyLethal ? -10 : 120);
    } else if (def.id === 'tr_flash') {
      const hasEnergyTarget = b.hand.some(
        h => h !== card && !h.neg && (Number(b.cost(h)) || 0) >= 1 && h.id !== 'tr_take' && h.id !== 'tr_pure' && h.id !== 'tr_halt'
      );
      const heavyDebt = Boolean(live.debt && (live.debt.n || 0) >= 2);
      score = b.energy <= 2 && !heavyDebt && hasEnergyTarget ? 800 : -10;
    } else if (def.id === 'tr_halt') {
      score = !(fx.halt > 0) && !(fx.squeeze > 0) && !hasWinningBet && (live.mode?.key === 'hunt' || hpLow || alive.length >= 2) ? 620 : -10;
    } else if (def.id === 'tr_npe') {
      score = !(fx.npe > 0) ? 660 : -10;
    } else if (def.id === 'tr_news') {
      score = !(fx.news > 0) ? 460 : -10;
    } else if (def.id === 'tr_pure') {
      const trail = Array.isArray(live.trail) ? live.trail : [];
      if (trail.length > 0 && live.p != null) {
        const backSteps = Math.round((stats.s || 5) / 0.05);
        const prevP = trail[Math.max(0, trail.length - backSteps)];
        const prevLiquidatesHer = Boolean(her && prevP != null && (prevP - her.liq) * her.side <= 0);
        const curWins = bets.filter(isAhead).length;
        const prevWins = prevP != null ? bets.filter(bt => (prevP - bt.entry) * bt.side > 0).length : 0;
        const curDist = her ? (live.p - her.liq) * her.side : 999;
        const prevDist = her && prevP != null ? (prevP - her.liq) * her.side : 999;
        score = prevLiquidatesHer
          ? 1250
          : prevWins > curWins
            ? 760
            : (her && prevDist < curDist - 1.5 && prevWins >= curWins ? 560 : -10);
      } else {
        const losingBet = bets.some(bt => !isAhead(bt));
        score = losingBet ? 640 : -10;
      }
    } else if (def.id === 'tr_gc') {
      score = alive.length > 0 ? 540 + alive.length * 180 : -10;
    }
  } else if (def.id === 'ai_sorry') {
    score = 12; // Only reached when hand >= 7 and no x_ship/conflict: clears hand space for 0 energy
  } else {
    // Free / net-positive energy & draw engines (play before spending energy on attacks)
    const immediateEn =
      def.id === 'later' || def.id === 'dk_shutdown' || def.id === 'dk_nap' || def.id === 'ds_upper' || def.id === 'op_last'
        ? 0
        : (stats.en || stats.e || 0);
    if (immediateEn > costNum) score += 650 + immediateEn * 35;
    if (def.id === 'later' || def.id === 'dk_shutdown' || def.id === 'dk_nap') {
      score += costNum === 0 ? 150 : 95;
    }

    const condCardDraw =
      def.id === 't_check'
        ? (curBlock >= 10 ? (stats.draw || 0) : 0)
        : def.id === 'lq_arb'
          ? ((b.player?.st?.liq || 0) > 0 ? (stats.draw || 0) : 0)
          : def.id === 'lv_long'
            ? (b.flags?.levered ? (stats.draw || 0) : 0)
            : def.id === 'op_rush'
              ? 0
              : (stats.draw || 0);
    const rawDraw =
      (baseId === 'matching' && b.anyAttack?.() ? 0 : condCardDraw) +
      (stats.td || 0) +
      (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0);
    const effectiveDraw = Math.min(rawDraw, freeHandSlots);
    if (effectiveDraw && costNum === 0) {
      score += 620 + effectiveDraw * 25 + (hasPlayableDsPrice && freeHandSlots >= 2 ? 200 : 0);
    } else if (effectiveDraw) {
      score += effectiveDraw * 22;
    }

    // V5 DeepSeek NG+ & Dark Mode setup / utility cards
    if (def.id === 'ds_price') {
      // Wait for 0-cost draws (`ds_think`/`dk_bios`/`dk_manual`) to refill hand first, then make the entire hand 0-cost!
      score += hasCostlyCardInHand ? 780 : 10;
    }
    if (def.id === 'ds_r1') {
      score += !b.player?.st?.focus
        ? (hasFollowUpAttack ? 740 : freeHandSlots >= 1 && b.energy > costNum ? 220 : 15)
        : 15;
    }
    if (def.id === 'ds_open') score += freeHandSlots >= (stats.n || 3) ? 610 : 240;
    if (def.id === 'ds_distill') score += freeHandSlots >= (stats.n || 2) ? 590 : 220;
    if (def.id === 'ds_roar') {
      score += hasUnrisenNonVulnZombie || hasPlayableHighbeam || hasFollowUpAttack || needBlock > 0 ? 680 : 120;
    }
    const starvesHighbeam = !!(
      (normId === 'dk_strobe' || normId === 'dk_torch') &&
      hasPlayableHighbeam &&
      hasVulnEnemy &&
      b.run?.dark &&
      !isDarkSlay &&
      darkLight - (stats.light || 0) < highbeamLightCost
    );
    if (normId === 'dk_strobe') {
      score += starvesHighbeam ? 10 : (hasUnrisenNonVulnZombie || hasPlayableHighbeam || hasPlayableAttack || coopAllyCanAttack ? 670 : 40);
    }
    if (normId === 'dk_torch') {
      score += starvesHighbeam ? 10 : (hasUnrisenNonVulnZombie || hasPlayableHighbeam || hasPlayableAttack || needBlock > 0 || coopAllyCanAttack || mateNeedsBlock ? 660 : 40);
    }
    if (def.id === 'dk_paper') {
      // Permanent +2 damage per hit in Dark Mode (no Tab clears craft) + draw 1/2 -> play BEFORE attacks!
      score += hasFollowUpAttack ? 560 : 180;
    }
    if (def.id === 'dk_bandage' && darkBiteCount > 0) score += 260;
    if (def.id === 'dk_medkit' && darkBiteCount > 0) score += 180 * darkBiteCount;
    if (normId === 'dk_generator') {
      score += darkLight < 35 ? 380 : darkLight < 70 ? 180 : 60;
    }
    if (normId === 'dk_reboot') {
      // Note: `dk_slop` has `temp: true` so leaving it in hand auto-exhausts it at endTurn;
      // only count non-temp junk (`dk_bite`, `conflict`) as positive reboot clog!
      const junkClog = darkBiteCount + conflictCount;
      score += junkClog >= 2 && playableNonJunkCount <= 2 ? 260 : playableNonJunkCount <= 1 ? 140 : 35;
    }
    if (def.id === 't_freeze' && (needBlock >= 10 || (isCoopBattle && (incomingDmg >= 12 || mateInLethalDanger || teamUnblockedDmg >= 14)))) {
      score += 180 + Math.max(incomingDmg, maxMateUnblockedDmg) * 4 + (mateInLethalDanger ? 280 : 0);
    }
    // Co-op Tank (`t_*`) & Priest (`p_*`) party play logic
    if (def.id === 'p_restore') {
      score += fallenMate ? 920 : 120 + Math.min(totalTeamMissingHp, 36) * 5;
    }
    if (def.id === 'p_patch' && weakestAllyMissingHp > 0) {
      score += 110 + Math.min(stats.heal || 5, weakestAllyMissingHp) * 9;
    }
    if (def.id === 'p_rolling' && totalTeamMissingHp > 0) {
      score += 120 + Math.min((stats.th || 5) * Math.max(1, aliveMates.length + 1), totalTeamMissingHp) * 5;
    }
    if (def.id === 'p_power' && (!isCoopBattle || anyMateNotEnded)) {
      score += 620;
    }
    if (def.id === 'p_canary' && (!isCoopBattle || aliveMates.length > 0)) {
      // `macro` persists across turns — still valuable even if teammates already ended turn!
      score += !isCoopBattle || anyMateNotEnded ? 540 : 260;
    }
    if (def.id === 'p_pair' && freeHandSlots >= 1) {
      score += 610;
    }
    if (def.id === 'p_limit') {
      score += (incomingDmg > 0 ? 220 : 90) + (stats.draw || 1) * 40;
    }
    if (def.id === 'p_degrade') {
      // `-pride` is PERMANENT for the entire fight -> still high value on non-attacking boss turns!
      if (incomingDmg > 0) score += 170 + (stats.down || 2) * 35;
      else if (totalEnemyHp > 20) score += 110 + (stats.down || 2) * 25;
      else score += 30;
    }
    if (def.id === 'p_review' && (!isCoopBattle || anyMateNotEnded)) {
      score += 140;
    }
    if (def.id === 'p_ward' && (mateNeedsBlock || incomingDmg > 0 || mateWantsSpareBlock)) {
      score +=
        (mateNeedsBlock || incomingDmg > 0 ? 150 : 95) +
        (stats.mb || 8) * 5 +
        (mateInLethalDanger ? 280 : 0) +
        (mateMaxZeroDmg > 0 && !soloUltra ? mateMaxZeroDmg * 10 : 0);
    }
    if (def.id === 'p_undo') {
      score +=
        (mateHasDebuff ? 260 : 130) +
        (stats.mb || 9) * 5 +
        (mateInLethalDanger ? 280 : 0) +
        (mateMaxZeroDmg > 0 && !soloUltra ? mateMaxZeroDmg * 10 : 0);
    }
    if (def.id === 't_zero') {
      score += hasPlayableBlock ? 700 : 210;
    }
    if (def.id === 't_cover' && isCoopBattle && incomingDmg > 0) {
      score +=
        140 +
        (!hasTankCoverActive && teamUnblockedDmg > 0 ? 120 + Math.min(teamUnblockedDmg, curBlock + (stats.block || 7) + 8) * 3 : 0) +
        (mateInLethalDanger ? 280 : 0);
    }
    if (def.id === 't_anchor' && isCoopBattle) {
      if (incomingDmg > 0) {
        score +=
          240 +
          (!hasTankCoverActive && teamUnblockedDmg > 0 ? 140 + Math.min(teamUnblockedDmg, 24) * 4 : 0) +
          (mateInLethalDanger ? 280 : 0);
      } else {
        score += totalEnemyHp > 25 ? 200 : 90;
      }
    }
    if (def.id === 't_keep' && (curBlock >= 8 || hasPlayableBlock)) {
      score += 130;
    }
    if (def.id === 't_share' && isCoopBattle && (incomingDmg > 0 || mateNeedsBlock)) {
      score += 160 + (stats.tb || 7) * 5 + (mateInLethalDanger ? 280 : 0);
    }
    if (def.id === 't_double' && curBlock >= 8) {
      score += curBlock * 4;
    }
    if (def.id === 'p_lts' || def.id === 'p_merge' || def.id === 'p_deploy' || def.id === 't_plate' || def.id === 't_spike') {
      score += totalEnemyHp > 25 ? 210 : 90;
    }
    if (def.id === 'p_shared' && isCoopBattle) {
      score += hasPlayableBlock ? 660 : 180;
    }

    // Synergy powers & setup buffs
    const macroActive = !!b.player?.st?.macro;
    if (baseId === 'deprecated' && hasFollowUpAttack && !macroActive && !hasKeyboardMultiHit) score += 660;
    if ((normId === 'dk_smack' || def.id === 'ds_kick' || def.id === 'p_light' || def.id === 'fc_report') && !triggersUnrisenZombieRevive) {
      if (targetObj?.def?.zombie && willEnemyRevive(b, targetObj)) {
        score += hasFollowUpAttack ? 360 : 140;
      } else if (!(targetObj?.st?.vuln >= 2)) {
        score += hasFollowUpAttack || hasPlayableHighbeam ? 240 : 45;
      }
    }
    if (def.id === 'inj_tokens') {
      score += hasFollowUpAttack || hasPlayableHighbeam || needBlock > 0 || mateNeedsBlock || coopAllyCanAttack ? 650 : 45;
    }
    if (def.id === 'x_mock') {
      score += hasFollowUpAttack || hasPlayableHighbeam || needBlock > 0 || mateNeedsBlock || coopAllyCanAttack ? 655 : 50;
    }
    if (def.id === 'martyr') {
      if (hasPlayableRiir) score += 850; // Always play BEFORE `online` / `flyer` / `riir` / `issues` / `sermon` even vs e404!
      else if ((b.player?.st?.consensus || 0) > 0) score += 110; // Buffs every turn's consensus AoE RIIR
    }
    if (def.id === 'own_system' && hasPlayableMove) score += 740;
    if (def.id === 'arcmutex' && hasPlayableBorrow) score += 740;
    if (def.id === 'macro') score += hasFollowUpAttack ? 625 : 45;
    if (def.id === 'x_paste') {
      // If an `n2`-bugged attack is in hand AND we can cheaply play another non-`n2` card first, let `n2` inflate its cost so `echo` gains +1 free hit!
      const canInflateN2First =
        hasN2AttackInHand &&
        b.hand.some(oc => {
          if (oc === card || oc.neg || oc.bugs?.includes('n2') || oc.id === 'x_paste' || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type === 'junk') return false;
          const ocst = b.cost(oc);
          if (ocst === 'X') return false;
          const oCost = Number(ocst) || 0;
          const ost = getCardStats(b, oc, od);
          const oEn = od.id === 'later' || od.id === 'dk_shutdown' || od.id === 'dk_nap' || od.id === 'ds_upper' ? 0 : (ost.en || ost.e || 0);
          return oCost <= 1 && b.energy + oEn >= costNum + oCost;
        });
      score += canInflateN2First ? 20 : 590;
    }
    if (def.id === 'x_blame') score += hasPlayableSelfDmg ? 710 : 120;
    if (def.id === 'x_runs') score += playerFlawCount >= 2 && hasPlayableAttack ? 670 : 110;
    if (def.id === 'x_jit' && hasPlayableAttack) score += 580;
    if (def.id === 'x_short') score += 570;
    if (def.id === 'd_btw' || def.id === 'x_readme') score += hasPlayableAttack ? 560 : 150;
    if (def.id === 'd_kubectl' || def.id === 'x_scale') score += (needBlock > 0 || totalEnemyHp > 20) ? 190 : 90;
    if (def.id === 'x_reset') {
      score +=
        b.hand.length >= 5 && b.energy <= costNum + 1
          ? 280 + b.hand.length * 25
          : b.hand.length >= 3 && b.energy <= costNum + 1
            ? 140
            : 25;
    }

    // Chapter 2 Ultraman shorting cards (`s_*`)
    if (def.id === 's_audit') {
      // Save `s_audit` 2x for AFTER the 15% board-coup bounce if a smaller shorting card can pop the coup first!
      score += hasPlayableShort ? (hasSmallShort ? 80 : 750) : 25;
    } else if (def.id === 's_lawsuit') {
      score += 480;
    } else if (def.id === 's_report') {
      const hype = ultraFoe?.st?.hype || 0;
      const saveForPostCoup = hasSmallShort && hype >= 4 && !b.player?.st?.audit;
      score += saveForPostCoup ? 120 : (320 + hype * 55 + (b.player?.st?.audit ? 180 : 0));
    } else if (def.id === 's_open') {
      const wantPopCoup = hasSmallShort && (ultraFoe?.st?.hype || 0) < 4;
      score += 360 + (b.player?.st?.audit ? 140 : 0) + (wantPopCoup ? 120 : 0) - (hasPlayableSReport && !wantPopCoup ? 260 : 0);
    } else if (def.id === 's_gpu') {
      score += 370 + (b.player?.st?.audit ? 140 : 0) + (hasSmallShort ? 130 : 0);
    } else if (def.id === 's_exodus') {
      score += 340 + (b.player?.st?.audit ? 120 : 0) + (hasSmallShort ? 150 : 0);
    } else if (def.id === 's_prompt') {
      score += (hasSmallShort && !b.player?.st?.audit ? 140 : 280) + b.energy * 65 + (b.player?.st?.audit ? 190 : 0);
    }

    // Chapter 2 Tab / Hand / Fork / Inject setup & synergies
    if (def.id === 'tab_copilot') score += 680;
    if (def.id === 'tab_agent') score += 660;
    if (def.id === 'tab_prompt') score += 220;
    if (def.id === 'hand_offline') score += 350;
    else if (def.id === 'hand_artisan' || def.id === 'hand_focus') score += 260;
    if (stats.craft) score += stats.craft * 35;
    if (def.id === 'hand_masterpiece' && craft >= 1 && !hasPlayableFlatCraftMaker) {
      // Doubles craft (e.g. 2 -> 4 unlocks `hand_kata` 3rd hit!)
      score += craft * 45 + (craft < 3 && craft * 2 >= 3 ? 160 : 0);
    }

    // Chapter 3 cards (`fc_*` Fact Check, `lv_*` Leverage, `st_*` Stake, `lq_*` Liquidity, `bankrupt`, `ap_drop`):
    const isDebunkCard = def.id === 'fc_paper' || def.id === 'fc_chain' || def.id === 'fc_source' || def.id === 'fc_retract';
    const debunkUnlocksDmg = Boolean(b.flags?.front === 'claw' || hasExpertAnon);
    if (isDebunkCard) {
      const targetsCount = def.id === 'fc_retract' ? fakeInAllPiles : fakeInHand;
      if (targetsCount > 0) {
        const debunkScale = def.id === 'fc_chain' || def.id === 'fc_retract' ? Math.min(4, targetsCount) : 1;
        // Delay debunking the VERY LAST fake in hand behind `fc_image` (2x hits while fake is in hand!),
        // UNLESS debunking immediately removes `chief` `claw` or `expert` `anon` (which gives a 3x damage swing + free `fact`!).
        const holdForImage = !debunkUnlocksDmg && fakeInHand === 1 && hasPlayableFakeImage && def.id !== 'fc_retract' && b.energy >= costNum + 1;
        if (holdForImage) {
          score = Math.max(1, score - 260);
        } else {
          const tinfoilPen = hasTinfoilFoe && !ch3DebunkUrgent && panicSellProtected ? 120 : 0;
          score += Math.max(80, 290 + debunkScale * 130 + (ch3DebunkUrgent ? 260 : 0) + ((b.player?.st?.joint || 0) + (b.player?.st?.archive || 0)) * 20 - tinfoilPen);
        }
      } else if (def.id === 'fc_paper') {
        score += 45; // Draws 1 card when hand has no fake news
      }
    }
    if (def.id === 'fc_image' && fakeInHand > 0 && !debunkUnlocksDmg) {
      score += hasPlayableDebunk && fakeInHand === 1 ? 260 : 90;
    }
    if (def.id === 'fc_seen') {
      if (fakeInHand > 0 && !panicSellProtected) {
        score += 420 + unplayableFakeInHand * 160 + (b.flags?.front === 'panic' ? 200 : 0) + (hasMelonFoe ? 120 : 0);
      }
    }
    if (def.id === 'fc_bait') {
      // 0E draw 2/3 that adds 1 fake news -> huge value when we can debunk/swap/burn/block it, cautious otherwise!
      const canHandleFake = Boolean(hasPlayableFakeConsumer || (b.has?.('adblock') && !b.flags?.blocked) || H.cfg.noJunk || panicSellProtected);
      if (!canHandleFake && b.energy <= 0 && !H.cfg.godMode) score -= 480;
    }
    if (def.id === 'fc_unplug') {
      const maxTh = Math.max(0, ...alive.map(e => getEnemyThreat(b, e)));
      score += 240 + maxTh * 10 + (hasShitcoinRug ? 260 : 0) + (hasHotlistUrgent ? 240 : 0);
    }
    if (def.id === 'fc_audit') {
      const tgtBlk = targetObj?.block || 0;
      const tgtPride = targetObj?.st?.pride || 0;
      score += tgtBlk * 5 + tgtPride * 45;
    }
    if (def.id === 'fc_mute' && incomingDmg > 0) {
      score += 120 + alive.filter(e => getEnemyThreat(b, e) > 0).length * 45;
    }
    if (def.id === 'lv_stop' && (b.player?.st?.margin || 0) > 0 && incomingDmg > 0 && !H.cfg.godMode) {
      score += 420 + incomingDmg * 6;
    }
    if (def.whale && ch3LeverActive && (b.player?.st?.margin || 0) > 0) {
      score += 320; // `lv_whale` consumes 2x lever AND clears `margin`!
    }
    if (def.id === 'lv_hedge' && b.flags?.levered && needBlock > 0) {
      score += (stats.block || 8) * 5;
    }
    if (def.id === 'lv_long' && b.flags?.levered) {
      score += 45;
    }
    if (def.id === 'lv_100x' || def.id === 'lv_perp' || def.id === 'lq_farm' || def.id === 'st_genesis' || def.id === 'st_diamond' || def.id === 'fc_note' || def.id === 'fc_archive' || def.id === 'fc_debunk' || def.id === 'st_multisig' || def.id === 'st_mine' || def.id === 'st_node') {
      score += totalEnemyHp > 20 || hasMoreWaves ? 210 : 70;
      if ((def.id === 'fc_archive' || def.id === 'fc_debunk') && hasPlayableDebunk && (fakeInHand > 0 || fakeInAllPiles > 0)) {
        score += 380; // Activate archive/joint BEFORE debunking fake news this turn!
      }
      if (def.id === 'st_multisig' && (b.playedThisTurn || 0) < 2 && needBlock > 0 && playableNonJunkCount >= 3 - (b.playedThisTurn || 0)) {
        score += 240; // Activate multisig BEFORE card #3 to gain +8/11 shield immediately!
      }
    }
    if (def.id === 'lq_add') {
      score += (stats.liq || 2) * 55 + (hasPlayableAttack || needBlock > 0 ? 180 : 40);
    }
    if (def.id === 'lq_51' && totalEnemyPride > 0) {
      score += 180 + Math.min(5, totalEnemyPride) * 65 + (incomingDmg > 0 ? totalEnemyPride * 25 : 0);
    }
    if (def.id === 'lq_drain' && (targetObj?.st?.pride || 0) > 0) {
      score += 95;
    }
    if (def.id === 'lq_swap' || def.id === 'lq_burn') {
      const picked = pickUid != null ? b.hand.find(c => c.uid === pickUid) : null;
      const dumpsFake = Boolean(picked && CARDS[picked.id]?.fake);
      score += dumpsFake ? 420 : (def.id === 'lq_burn' ? 190 : 120);
    }
    if (def.id === 'lq_flash') {
      // +3/4E for 0E; repay 1E at endTurn (or lose 8 HP)
      score += needsMoreEnergy ? 540 : 15;
    }
    if (def.id === 'st_airdrop') {
      score += freeHandSlots >= (stats.cards || 2) ? 520 : 210;
    }
    if (def.id === 'st_halving' && targetObj && targetObj.hp >= 24) {
      score += Math.min(stats.max || 50, Math.floor(targetObj.hp / 2)) * 5;
    }
    if (def.id === 'st_stake' && needBlock === 0) {
      score += 65; // Next-turn +2 draw is valuable even on quiet turns
    }
    if (def.id === 'st_cold' && pickUid != null) {
      const picked = b.hand.find(c => c.uid === pickUid);
      const pCost = picked ? Number(b.cost(picked)) || 0 : 0;
      if (picked && (pCost >= 2 || picked.id === 'st_hodl')) {
        score += 75 + Math.min(3, pCost) * 25;
      }
    }
    if (def.id === 'bankrupt' && playerHp < playerMaxHp) {
      const missing = playerMaxHp - playerHp;
      score += (playerHp <= playerMaxHp * 0.55 || playerHp <= needBlock + 8 ? 560 : 140) + missing * 5;
    }
    if (def.id === 'ap_drop') {
      score += 340;
    }
    // Chapter 3 enemy-specific tactical bonuses:
    // 1) `dao` (`quorum > 0`): non-attack cards cast veto votes to cancel `dao`'s 18-dmg attack!
    if (daoQuorumFoe && def.type !== 'attack' && !killsAll) {
      score += daoQuorumFoe.st.quorum === 1 ? 380 : 180;
    }
    // 2) `shitcoin` `rug`: wipes ALL player block before hitting -> don't waste energy on pure block cards when `shitcoin` is the only attacker!
    if (shitcoinRugOnlyAttacker && cardBlockNow > 0 && totalDmg === 0 && !killsAll && def.id !== 'fc_unplug' && def.id !== 'fc_mute' && !(b.player?.st?.zero > 0)) {
      score -= 180;
    }
    // 3) `feed`: playing same card type back-to-back gives `feed` +4 block -> prefer alternating types!
    if (feedLastType && def.type === feedLastType && !killsAll && !isCloneLoopPlay) {
      score -= 35;
    }
    // 4) `tsla` (`brakes > 0`): breaking 30-dmg brakes stuns `tsla` and resets `speed` to 1!
    if (targetObj?.id === 'tsla' && (targetObj.st?.brakes || 0) > 0 && primaryDmg >= targetObj.st.brakes && !killsAll) {
      score += 260;
    }
    // 5) `hotlist` (`rank <= 2`): dealing >= 30 dmg pushes rank back up and prevents 38-dmg `boom`!
    if (targetObj?.id === 'hotlist' && (targetObj.st?.rank || 5) <= 2 && primaryDmg >= Math.max(1, 30 - (targetObj.hurt || 0)) && !killsAll) {
      score += 240;
    }
    // 6) `flash` loan debt (`st.flash > 0`): preserve 1E for end-of-turn repayment instead of spending our last 1E on a weak card and eating 8 HP!
    if (flashLoanDebt > 0 && !killsAll && costNum > 0 && b.energy - costNum < flashLoanDebt && score < 240 && !H.cfg.godMode) {
      score -= 220;
    }
    // 7) Active Chapter 3 `lever` (`b.lever > 0`): feed the 2x multiplier to a high-value attack/block card instead of a tiny filler!
    if (ch3LeverActive && !killsAll && (def.type === 'attack' || def.type === 'skill') && (stats.dmg || stats.block)) {
      const impact = Math.max(totalDmg, cardBlockNow);
      if (impact >= 20) score += 220;
      else if (impact <= 10 && hasBigAttackInHand && score > 0) score = Math.max(1, score - 180);
    }
    // Dynamic value-based scoring for `clone` & `fork_fork`:
    // 1) Infinite loop plays (`CLONE LOOP`) score 1500+ so they beat ordinary draw/energy fillers (while still yielding to `KILL ALL` & loop-enabler powers!).
    // 2) Normal copy plays score dynamically from the ACTUAL picked target (`evalCopyTargetValue`), so copying `coffee`/`x_token`/`zero_cost`/`ds_charge`/`x_rewrite`/`t_double`
    //    ALWAYS happens BEFORE playing the target card itself (preventing the target from leaving hand before it gets copied!).
    const scoreCopyCard = isFork => {
      if (isCloneLoopPlay) {
        return 1500 + (card.temp ? 40 : 0);
      }
      if (H.cfg.infEnergy && autoPlaysThisTurn >= 10) return -20;
      const picked = pickUid != null ? b.hand.find(c => c.uid === pickUid) : null;
      const pDef = picked ? CARDS[picked.id] : null;
      const pVal = picked ? helpers.evalCopyTargetValue(b, picked, ctx) : 0;
      const pStats = picked && pDef ? getCardStats(b, picked, pDef) : {};
      const pBaseC = picked && pDef ? (picked.up && pDef.up?.cost != null ? pDef.up.cost : pDef.cost) : 0;
      const pEn = pDef && pDef.id !== 'later' && pDef.id !== 'dk_shutdown' && pDef.id !== 'dk_nap' && pDef.id !== 'ds_upper'
        ? (pStats.en || pStats.e || pStats.me || 0)
        : 0;
      const pDraw = (pStats.draw || 0) + (pStats.td || 0);
      const isEnergyEngineTarget = pEn > 0;
      const isDrawEngineTarget = pDraw >= 2 && b.hand.length <= 7;
      const isUltraPriorityTarget = Boolean(
        pDef && (pDef.id === 's_plug' || pDef.id === 'inj_system' || pDef.id === 'p_restore' || pDef.id === 'd_catch')
      );
      const isHighSetupTarget = Boolean(
        pDef &&
        (pDef.type === 'power' ||
          pDef.id === 'ds_open' ||
          pDef.id === 'ds_distill' ||
          pDef.id === 'ds_r1' ||
          pDef.id === 'ds_price' ||
          pDef.id === 'ds_roar' ||
          normCardId(pDef.id) === 'dk_strobe' ||
          normCardId(pDef.id) === 'dk_torch' ||
          pDef.id === 'dk_paper' ||
          pDef.id === 'x_mock' ||
          pDef.id === 'inj_tokens' ||
          pDef.id === 'x_short' ||
          pDef.id === 'online' ||
          pDef.id === 'deprecated' ||
          pDef.id === 'macro' ||
          pDef.id === 'tab_accept' ||
          pDef.id === 'x_paste' ||
          pDef.id === 's_audit' ||
          pDef.id === 'p_power' ||
          pDef.id === 'p_pair' ||
          pDef.id === 'p_canary' ||
          pDef.id === 'fork_upstream')
      );
      if (costNum === 0) {
        let sc = Math.max(610, 240 + pVal * 2.2);
        // Copy 0-cost energy/draw/setup/power/special targets BEFORE playing them (so they don't leave hand before getting cloned!)
        if ((isEnergyEngineTarget || isUltraPriorityTarget) && b.hand.length <= 9) sc += 900;
        else if ((isDrawEngineTarget || isHighSetupTarget) && b.hand.length <= 9) sc += 620;
        return sc;
      }
      // Lethal-survival guard for 1-cost unupgraded `clone`: never spend our LAST energy cloning a non-defensive,
      // non-lethal card when blocking saves us from dying this turn!
      const pGivesDefense = Boolean(
        pDef &&
        ((pStats.block || 0) + (pStats.tb || 0) > 0 ||
          (pStats.confuse || 0) > 0 ||
          pDef.id === 'd_catch' ||
          pDef.id === 't_freeze' ||
          (pDef.id === 't_double' && curBlock > 0))
      );
      const pKillsLethal = Boolean(
        picked &&
        pDef &&
        !soloUltra &&
        alive.length === 1 &&
        (pDef.type === 'attack' || pStats.dmg != null) &&
        !willEnemyRevive(b, alive[0]) &&
        estimateCardDamage(b, picked, pDef, pStats, alive[0], junkCount, pBaseC, handJunkCount) >=
          alive[0].hp + (alive[0].block || 0) + (alive[0].st?.shell || 0)
      );
      const wouldDieWithoutBlock = Boolean(
        !H.cfg.godMode &&
        !isLastStand &&
        b.energy === costNum &&
        needBlock > 0 &&
        playerHp - endTurnSelfDmg <= needBlock &&
        hasPlayableBlock &&
        !pGivesDefense &&
        !pKillsLethal
      );
      if (wouldDieWithoutBlock) return 80;

      // 1-cost unupgraded `clone`: score dynamically by the value of the free copy it spawns!
      let sc = Math.min(760, Math.max(120, pVal * 2.4));
      if (isEnergyEngineTarget && pEn >= 2 && b.hand.length <= 9) sc = Math.max(sc, 1520);
      else if (isUltraPriorityTarget && pVal >= 120 && b.hand.length <= 9) sc = Math.max(sc, 1280);
      else if (isHighSetupTarget && pVal >= 100 && b.hand.length <= 9) sc = Math.max(sc, 950);
      else if (typeof pBaseC === 'number' && pBaseC >= 2 && pVal >= 75) sc = Math.max(sc, 380 + pVal);
      else if (isHighSetupTarget && pVal >= 80) sc = Math.max(sc, 360 + pVal);
      else if (isFork) sc = Math.max(sc, 610);
      return sc;
    };
    if (def.id === 'fork_fork') {
      score += scoreCopyCard(true);
    }
    if (def.id === 'fork_upstream') score += 320;
    if (def.id === 'fork_star') score += 110;
    if (def.id === 'fork_pr' && tempInHand > 0 && !hasPlayableTempMaker) score += tempInHand * 95;
    if (def.id === 'fork_mirror' && tempInHand > 0 && !hasPlayableTempMaker && (needBlock > 0 || tempInHand >= 2)) score += tempInHand * 80;
    if (cracksShellInstant(def.id) && (targetObj?.st?.shell || 0) > 0) {
      score += 380;
    }
    if (stripsBlock(def.id) && (targetObj?.block || 0) > 0) {
      score += targetObj.block * 5 + (hasFollowUpAttack ? 55 : 20);
    }
    if (def.id === 'inj_roleplay') {
      const th = getEnemyThreat(b, targetObj);
      if (th > 0) score += 280 + th * 8;
    }
    if (stats.confuse) {
      score += (incomingDmg > 0 ? 180 : 45) * stats.confuse + (incomingDmg > 0 && def.target === 'all' && alive.length >= 2 ? 90 : 0);
    }
    if (stats.err) {
      if (incomingDmg > 0) score += 65 * stats.err;
      else if (totalEnemyHp > 25 && !targetObj?.def?.ultra) score += 30 * stats.err;
      if (targetObj?.id === 'viberust' || targetObj?.def?.dazes) score += 160; // 15% maxHP self-panic + dazed skip!
    }

    // Powers (high long-term value, especially early in battle or multi-wave evacuations)
    if (def.type === 'power') {
      if (def.id === 'pain' && H.cfg.godMode) {
        score += 10;
      } else {
        score += totalEnemyHp > 25 || hasMoreWaves ? 165 : 70;
        if (def.id === 'static_life' || def.id === 'd_effect' || def.id === 'consensus' || def.id === 'x_jit' || def.id === 'fork_community' || def.id === 'inj_chain' || def.id === 'dk_ups') score += 45;
      }
    }

    // Defense (prioritized when enemy incoming damage exceeds current block; `json` bug delays block to next turn)
    const baseBlock =
      passiveCardBlock +
      archiveBlockNow +
      tCheckBlock +
      (def.id === 'lv_hedge' && b.flags?.levered ? (stats.block || 0) : 0) +
      (stats.tb || 0) +
      (def.id === 't_double' ? curBlock : 0) +
      (baseId === 'matching' && b.anyAttack?.() ? (stats.b2 || 0) : 0) +
      (def.id === 'x_same' ? (targetObj?.block || 0) : 0);
    const blockGain = hasJsonBug ? passiveCardBlock : baseBlock;
    // Copy a large enemy shield with `x_same` BEFORE attacks break it!
    if (def.id === 'x_same' && needBlock > 0 && (targetObj?.block || 0) >= 8) {
      score += 120;
    }
    if (def.id === 'd_quit') {
      const maxThreat = Math.max(...alive.map(e => getEnemyThreat(b, e)));
      score += !H.cfg.godMode && maxThreat > 0 ? 150 + maxThreat * 5 : 15;
    }
    if (def.id === 'd_reboot') {
      const maxPride = Math.max(...alive.map(e => e.st?.pride || 0));
      score += maxPride > 0 ? 120 + maxPride * 15 : 25;
    }
    if (blockGain > 0) {
      // In Co-op, Tank with active/playable `cover`/`coverall` also soaks teammates' unblocked damage!
      const blockDemand = Math.max(needBlock, tankSoakNeed);
      // V7 Co-op `O9`: personal block skill cards (`borrowck`, `t_rock`, `x_wall`, etc.) can be sent via `b.to = seat`
      // to grant their FULL block directly to a teammate in danger when we don't need it (or can safely spare it to save a dying ally)!
      const ownCardBlock = Math.max(0, blockGain - passiveCardBlock);
      const canGiftAllyBlock = Boolean(
        isCoopBattle &&
        !hasJsonBug &&
        ownCardBlock > 0 &&
        mateNeedsBlock &&
        !hasTankCoverActive &&
        tankSoakNeed === 0 &&
        isGiftableBlockCard(CARDS, card)
      );
      const preferGiftAlly = Boolean(
        canGiftAllyBlock &&
        (
          (mateInLethalDanger && (needBlock === 0 || playerHp - endTurnSelfDmg > needBlock + 10)) ||
          (needBlock === 0 && (!(b.player?.st?.zero > 0) || maxMateUnblockedDmg >= 8))
        )
      );
      // In Open-Weights NG+ (`isDarkSlay`), victory full-heals to 100% HP and zombies never add `dk_bite` ->
      // don't waste 1E on 24-block `ds_busy` just to stop 1-6 chip damage at high HP!
      const tinyNgSlayChip = isDarkSlay && blockDemand > 0 && blockDemand <= 6 && playerHp > Math.max(40, blockDemand * 4);
      if (preferGiftAlly) {
        const effGift = Math.min(ownCardBlock, maxMateUnblockedDmg);
        score += mateInLethalDanger ? 320 + effGift * 10 : 95 + effGift * 7;
        giftAllyBlock = true;
      } else if (blockDemand > 0 && !tinyNgSlayChip) {
        // If `coroutine` relic gives 4 block per unspent energy, small block cards (<= 5) that cost energy add little extra block
        const corVal = b.has?.('coroutine') && costNum > 0 ? costNum * 4 : 0;
        const netBlock = Math.max(0, blockGain - corVal);
        if (corVal > 0 && netBlock <= 1 && blockDemand <= b.energy * 4) {
          score += 10;
        } else {
          score += 110 + Math.min(blockGain, blockDemand + 4) * 5;
          if (isLiveBattle && minIncomingCd <= 1.8) score += 65; // Imminent real-time strike (<1.8s) -> raise shield now!
          if (hasThornsFoe && !H.cfg.godMode) score += 90; // Block early vs spiky foes so thorns don't chip HP!
          // In Dark Mode, ANY unblocked HP damage from a zombie adds `dk_bite` to discard -> value full-blocking zombies!
          if (hasAttackingZombie && !H.cfg.godMode && !H.cfg.noJunk && !isDarkSlay && !canBreakLungeThisTurn) {
            score += curBlock + blockGain >= incomingDmg ? 95 : 35;
          }
        }
      } else if (tinyNgSlayChip) {
        score += blockGain * 2;
      } else if (b.player?.st?.bond > 0 && isCoopBattle && mateNeedsBlock) {
        // Active `p_shared` (`bond`) passes half (`Math.ceil(e / 2)`) of our gained block to our teammate!
        score += 80 + Math.ceil(blockGain / 2) * 6 + (mateInLethalDanger ? 180 : 0);
      } else if (hasThornsFoe && !H.cfg.godMode && hasPlayableAttack && curBlock < 6) {
        // Put up a shield BEFORE attacking a thorns enemy even when enemy isn't attacking -> absorbs thorns cleanly!
        score += 120 + Math.min(blockGain, 8) * 4;
      } else if (hasVueFoe && totalDmg === 0) {
        score -= 60; // Don't feed free half-block to `vuejs` when we don't need block!
      } else if (firewallCovers && totalDmg === 0) {
        score -= 40; // Don't break `firewall`'s free 6 block with a tiny block card
      } else if (H.cfg.infEnergy && (b.player?.block || 0) >= 200) {
        score -= 50; // Avoid infinite block looping under Infinite Energy
      } else if (
        isLiveBattle &&
        totalDmg === 0 &&
        !stats.heal &&
        !stats.th &&
        !stats.draw &&
        !stats.en &&
        !stats.e &&
        !stats.vuln &&
        !stats.weak &&
        !stats.down &&
        !stats.riir &&
        def.type !== 'power'
      ) {
        // In real-time battles, energy regens continuously and block HALVES every 8s beat -> never waste scarce energy on
        // unneeded pure block cards while no enemy strike is imminent (only dump at full 5/5 energy cap when attacks loom)!
        if (!energyAtCap || (allLiveIncomingDmg === 0 && !isPurgeBoss) || curBlock >= 12) return null;
        score += blockGain * 2;
      } else {
        score += blockGain * 1.5;
      }
    } else if (hasJsonBug && baseBlock > 0) {
      score += baseBlock * 1.2; // Delayed block still helps next turn, just not urgent this turn
    }
    const isCoopHealCard = def.id === 'p_patch' || def.id === 'p_rolling' || def.id === 'p_restore';
    const directHeal = isCoopHealCard ? 0 : (def.id === 'dk_frisk' ? 0 : (stats.heal || 0)) + (stats.th || 0);
    if (directHeal && playerHp < playerMaxHp) {
      const effectiveHeal = Math.min(directHeal, playerMaxHp - playerHp);
      score += ((def.id === 'x_heal' || def.id === 'dk_candle') && effectiveHeal < 4 ? 10 : 80) + effectiveHeal * 6;
    }
    if (def.id === 'dk_frisk' && killsAny && playerHp < playerMaxHp) {
      score += 180;
    }
    if (def.id === 'ds_upper' && killsAny) {
      score += 140;
    }
    // Chapter 3 Hard Mode (`ops` / Hitman) specialized card bonuses:
    if (def.id === 'op_mark') {
      const targetNeedsVuln = targetObj && !targetObj.def?.ultra && ((targetObj.st?.vuln || 0) < 2 || b.hand.some(c => c.id === 'op_pop' && c.urge == null && !c.neg && b.canPlay(c)));
      if (targetNeedsVuln && (hasPlayableAttack || coopAllyCanAttack)) score += 310;
      else if (targetNeedsVuln && (hasPlayableFreeDraw || b.energy > 0)) score += 85;
      else score -= 40;
    }
    if (def.id === 'op_order' && killsAny && opOrderResetAvailable) score += 340;
    if (def.id === 'op_last' && killsAny) score += 220;
    if (def.id === 'op_rush' && killsAny) score += 180;
    if (def.id === 'op_pain' && hasPlayableOpSelfDmg) score += 520;
    if (def.id === 'op_reap' && hasNonMinionAlive && (hasPlayableAttack || alive.length >= 2)) score += 280;
    if (def.id === 'op_four' && (totalEnemyHp >= 25 || isPurgeBoss || hasMoreWaves)) score += 260;
    if (def.id === 'op_focus') score += hasBigOpsAttackInHand ? 340 : 210;
    if (def.id === 'op_twin') score += hasBigOpsAttackInHand ? 310 : 190;
    if (def.id === 'op_ghost') score += needBlock >= 8 ? 270 + needBlock * 5 + (isLiveBattle && minIncomingCd <= 1.8 ? 90 : 0) : 40;
    if (def.id === 'op_sleeve') score += 190 + Math.min(freeHandSlots, stats.n || 2) * 28;
    if (def.id === 'op_tempo') score += hitsThisTurn * 165 + (stats.draw || 0) * 65;
    if (def.id === 'op_wire') score += urgentSirenFoe ? 280 : (hasSirenFoe ? 110 : -10);
    if (def.id === 'op_quiet' && (targetObj?.st?.siren || 0) > 0) {
      score += targetObj.st.siren === 1 ? 190 : 75;
    }
    if (def.id === 'op_leech' && opLeechHealNow > 0 && playerHp < playerMaxHp) {
      score += Math.min(opLeechHealNow, playerMaxHp - playerHp) * 6;
    }
    if (def.id === 'op_both' && totalDmg > 0) {
      score += killsAll ? 600 : (killsThreat ? 260 : 80);
    }
    if (flinchesSniper) score += 340; // Reaching `sniperFlinchThreshold` cancels sniper's 24-dmg shot!
    else if (breaksSniperCombo) score += 260; // Commit multi-card combo to flinch sniper instead of weak blocking!
    if (breaksTurret) score += targetObj?.id === 'gun_purge' ? 360 : 180; // Destroying Alameda turret heals +6 HP & cancels fire!
    else if (focusesTurret) score += targetObj?.id === 'gun_purge' ? 180 : 85; // Focus-fire dropped multi-HP turret (11..42 HP)!
    if (hasFaithFoe && urgeInHand > 0 && (targetObj?.def?.urge || targetObj?.id === 'faith') && totalDmg > 0) {
      score += Math.min(130, totalDmg * 12); // Accumulating 11 dmg to `faith` sobers 1 FTT-urge card for free!
    }
    if (stats.weak && (needBlock > 0 || mateNeedsBlock)) score += 65;
    if (stats.down) score += incomingDmg > 0 ? 75 : (totalEnemyHp > 20 ? 45 : 0);

    // Offense & RIIR
    if (killsAll) score += 3000;
    else if (clearsCurrentWave) score += 620;
    else if (killsThreat) {
      score += 320;
      if (isLiveBattle && targetObj && isImminentFoe(targetObj) && Number.isFinite(targetObj.cd) && targetObj.cd <= 3.5) {
        score += 90; // Eliminate an enemy about to strike in real-time combat!
      }
    }
    if (killsNonMinion && isDarkSlay && !killsAll && (b.flags?.killDraw || 0) < 3 && alive.length >= 2 && freeHandSlots >= 1) {
      score += 45; // NG+ Slay Mode draws +1 free card on non-minion kill!
    }
    if (totalDmg > 0) {
      const denom = Math.max(0.5, costNum);
      score += (totalDmg / denom) * 4.5 + totalDmg * 0.6;
      // Avoid letting a lone 1-cost card strand leftover energy when a 2+ cost nuke cleanly spends all remaining energy!
      if (costNum >= 2 && b.energy === costNum && def.type === 'attack' && totalDmg >= 14) {
        const cheapPlayables = b.hand.filter(oc => {
          if (oc === card || oc.neg || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type === 'junk') return false;
          const ocst = b.cost(oc);
          return ocst !== 'X' && (Number(ocst) || 0) > 0 && (Number(ocst) || 0) < costNum;
        }).length;
        if (cheapPlayables < 2) score += 26;
      }
    } else if (hasJsonBug && stats.dmg != null) {
      score += (b.outgoing(stats.dmg) / Math.max(0.5, costNum)) * 2.5;
    }
    // Pure ordering helper (clamps positive scores to >= 1 so valid cards are NEVER accidentally dropped!)
    const delayScore = pen => { if (score > 0) score = Math.max(1, score - pen); };

    // Effective single-hit base damage accounting for conditional multipliers (`op_exec`/`op_back`/`op_pop`/`x_idle`/`op_both`),
    // so `macro` (2x) and `op_four` (3x) accurately recognize primed conditional nukes and reject unprimed 8-dmg `op_pop`!
    const condBaseHitDmg =
      def.id === 'op_both'
        ? Math.floor(playerHp / 2) * (stats.mul || 2)
        : def.id === 'op_exec' && targetObj && targetObj.hp <= (targetObj.maxHp || targetObj.hp) / 2
          ? (stats.dmg || 9) * 2
          : def.id === 'op_back' && targetObj && targetObj.move?.dmg == null
            ? (stats.dmg || 8) * 2
            : def.id === 'op_pop'
              ? (stats.dmg || 8) + (targetObj?.st?.vuln || 0) * (stats.per || 6)
              : baseId === 'x_idle' && targetObj && targetObj.move?.dmg == null
                ? (stats.dmg || 10) * 3
                : (stats.dmg || 0);

    // When `macro` is active (next attack hits 2x):
    // 1) Multiply `macro` with `x_paste` (`echo >= 2` -> `f = 2 * echo`!) instead of letting a normal attack steal `macro`!
    // 2) Otherwise avoid letting weak attacks steal `macro` from a big nuke or `hand_masterpiece`!
    if (macroActive && def.type === 'attack' && !killsAll) {
      if ((card.echo || 1) >= 2) {
        score += 240;
      } else if (hasEchoAttackInHand) {
        delayScore(240);
      } else if (hasBigAttackInHand && condBaseHitDmg <= 10 && (stats.times || 1) === 1 && !(def.id === 'hand_masterpiece' && craft >= 2)) {
        delayScore(220);
      }
    }
    // When `op_four` (`fourReady`) makes the VERY NEXT attack hit for 3x damage:
    // preserve that 3x burst for a heavy attack instead of a weak 5-dmg `op_throw`/`op_stab` or unprimed 8-dmg `op_pop`!
    if (fourReady && def.type === 'attack' && !killsAll && hasBigOpsAttackInHand) {
      if (condBaseHitDmg <= 10 && (stats.times || 1) === 1) {
        delayScore(260);
      } else if (condBaseHitDmg >= 14 || def.id === 'op_order' || def.id === 'op_leech') {
        score += 220;
      }
    }
    // `d_select` scales with hand size: fire while hand is full!
    if (def.id === 'd_select' && b.hand.length >= 4) score += 180;
    // `d_rm` exhausts a random card in hand: prefer playing other good cards first unless `d_rm` finishes the battle!
    if (def.id === 'd_rm' && !killsAll && playableNonJunkCount >= 3) delayScore(110);
    // `fearless` drains ALL remaining energy: let urgent block cards play first if enemy is attacking!
    if (rawCost === 'X' && !killsAll && hasPlayableBlock) delayScore(160);
    // Against `e404` (dodge): strongly prefer 100%-accurate sure/AoE/RIIR cards, and never waste `macro` on a 50% miss!
    if (hasDodgeFoe) {
      if (isSureOrAoe(def) && totalDmg > 0) {
        score += 160;
        if (b.player?.st?.macro && def.type === 'attack') score += 150;
      } else if (targetCanMiss) {
        delayScore(b.player?.st?.macro ? 120 : 25);
      }
      if (stats.riir) score += 130;
    }
    // Against `svelte` (slim caps 1st hit to 1) or 1-HP `trial` taunt minion: peel with a cheap/weak card before throwing a nuke or wasting strip cards!
    if (
      ((cracksShellInstant(def.id) && alive.some(e => (e.st?.shell || 0) >= 8 || (e.block || 0) >= 10)) ||
        (stripsBlock(def.id) && alive.some(e => (e.block || 0) >= 10))) &&
      targetObj?.def?.taunt &&
      playableNonJunkCount >= 2
    ) {
      delayScore(240);
    }
    if ((targetObj?.slim || (targetObj?.def?.taunt && targetObj.hp <= 2)) && def.type === 'attack' && hasBigAttackInHand) {
      if (costNum <= 1 && ((stats.times || 1) > 1 || (stats.dmg || 0) <= 10)) score += 150;
      else if ((stats.dmg || 0) >= 14 && (stats.times || 1) === 1) delayScore(120);
    }
    // Chapter 2 & V5 Dark Mode special enemy payoffs:
    if (interruptsLunge) score += 380;        // Interrupting zombie `maul` cancels 26 dmg AND applies `vuln 1`!
    else if (breaksLungeCombo) score += 300;  // Commit multi-card combo to flinch 26-dmg `maul` instead of weak blocking!
    if (interruptsMysql) score += 360;        // Reaching 26 cumulative HP dmg cuts `mysql`'s 30-dmg `out`!
    if (stimRageStacks > 0 && !killsAll) {
      // Avoid feeding `stim` +2 permanent pride with weak multi-hits when a big single hit or lethal exists
      delayScore(stimRageStacks >= 2 ? 75 : 18);
    }
    if (unlocksDeadlockCard) score += 160;    // Killing `deadlock` immediately unlocks a card in hand this turn!
    if (cracksIndieShell) score += 420;       // Cracking `indie` shell STUNS him and cancels his entire attack!
    if (cracksWrapperShell) score += 180;     // Cracking `wrapper`/`zb_wrapper` shell gives -3 pride & permanent 1.5x dmg!
    if (resetsLoopAgent) score += 160;        // Dealing >=15 dmg to `loopagent` resets `loopn -> 1` immediately!
    if (preventsCloneSplit) score += 180;     // Dropping `clonecrab`/`zb_clone` below 6 HP prevents `.clone()` split!
    if (killsLastCite && (hasRuleAtk || hasRuleSkill || hasRuleMany || hasRuleSave)) score += 140;

    // Wait for ANY playable non-lethal `vuln` maker (including `dk_smack`/`ds_kick`/`deprecated`, not just `dk_torch`/`dk_strobe`)
    // BEFORE killing an un-risen zombie (prevents 50% HP resurrection!)
    if (triggersUnrisenZombieRevive && !killsAll) {
      const zTarget = revivedZombieTarget || targetObj;
      const zEffHp = zTarget ? zTarget.hp + (zTarget.block || 0) + (zTarget.st?.shell || 0) : Infinity;
      const hasNonLethalVulnMaker =
        hasPlayablePureVulnMaker ||
        b.hand.some(oc => {
          if (oc === card || oc.neg || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od) return false;
          const ost = getCardStats(b, oc, od);
          if (!(ost.vuln > 0) && od.id !== 'x_mock') return false;
          const oDmg = estimateCardDamage(b, oc, od, ost, zTarget, junkCount, b.cost(oc), handJunkCount);
          return oDmg < zEffHp;
        });
      if (hasNonLethalVulnMaker) delayScore(550);
    }
    if (normId === 'dk_highbeam' && hasLightSafeVulnMakerForHighbeam && !allEnemiesVuln && !killsAll) {
      delayScore(300);
    }
    // `ds_distill`: if discard has no 2-cost `ds` attack yet AND a 2-cost `ds` attack is playable alongside `ds_distill`,
    // play the 2-cost bomb FIRST so `ds_distill` copies 2-3 free copies of it instead of weak `ds_punch`!
    if (def.id === 'ds_distill' && hasPlayable2CostDsAttackBeforeDistill && !killsAll) {
      delayScore(560);
    }
    // `ds_open` / `ds_distill` generate 2-4 free cards: play another card first when hand is almost full to avoid overflow!
    if ((def.id === 'ds_open' || def.id === 'ds_distill') && freeHandSlots < (stats.n || 2) && playableNonJunkCount >= 2 && !killsAll) {
      delayScore(240);
    }
    // `dk_frisk` / `ds_upper` / `op_rush` / `op_last` / `op_order` (on-kill rewards):
    // if not lethal yet, let another attack soften the target into our kill range!
    if (
      ((def.id === 'dk_frisk' && playerHp < playerMaxHp) ||
        def.id === 'ds_upper' ||
        def.id === 'op_rush' ||
        def.id === 'op_last' ||
        (def.id === 'op_order' && opOrderResetAvailable)) &&
      !killsAny &&
      targetObj &&
      !willEnemyRevive(b, targetObj) &&
      primaryDmg > 0
    ) {
      const targetEffHp = targetObj.hp + (targetObj.block || 0) + (targetObj.st?.shell || 0);
      const canSoftenForLastHit = b.hand.some(oc => {
        if (oc === card || oc.neg || oc.bugs?.includes('json') || !b.canPlay(oc)) return false;
        const od = CARDS[oc.id];
        if (!od || od.type !== 'attack' || od.id === def.id) return false;
        const ocst = b.cost(oc);
        if (ocst === 'X') return false;
        const oCost = Number(ocst) || 0;
        if (b.energy < oCost + costNum) return false;
        const ost = getCardStats(b, oc, od);
        const oDmg = estimateCardDamage(b, oc, od, ost, targetObj, junkCount, ocst, handJunkCount);
        return oDmg > 0 && oDmg < targetEffHp && targetEffHp - oDmg <= primaryDmg;
      });
      if (canSoftenForLastHit) delayScore(180);
    }
    // `ds_think` / `dk_bios` draw 3-4 cards: if hand is at 9-10 cards (`freeHandSlots <= 1`), play another card first to avoid overdraw!
    if (
      (def.id === 'ds_think' || def.id === 'dk_bios') &&
      freeHandSlots <= 1 &&
      !hasPlayableDsPrice &&
      b.energy >= 2 &&
      playableNonJunkCount >= 2
    ) {
      delayScore(1300);
    }
    // Heavy 2-cost nukes (`dk_crowbar`/`ds_charge`/`dk_kr`/`ds_slam`/`ds_throw`/`ds_moe`): wait for an affordable `vuln` maker so they hit for 1.5x!
    if (
      costNum >= 2 &&
      def.type === 'attack' &&
      !killsAll &&
      !killsThreat &&
      targetObj &&
      !(targetObj.st?.vuln > 0) &&
      hasPlayableVulnMaker
    ) {
      const hasAffordableVulnFirst = b.hand.some(oc => {
        if (oc === card || oc.neg || !b.canPlay(oc)) return false;
        const od = CARDS[oc.id];
        if (!od) return false;
        const ost = getCardStats(b, oc, od);
        if (!(ost.vuln > 0) && od.id !== 'x_mock') return false;
        const oCost = Number(b.cost(oc)) || 0;
        return b.energy >= costNum + oCost;
      });
      if (hasAffordableVulnFirst) delayScore(160);
    }
    // Non-exhausting 0-cost multi-draw cards (`baozi`/`dk_manual`): if hand is full (`freeHandSlots === 1`),
    // delay behind another playable card to avoid overdraw, while still drawing 1 free card if nothing else is playable!
    if ((baseId === 'baozi' || def.id === 'dk_manual') && freeHandSlots === 1 && playableNonJunkCount >= 2) {
      delayScore(650);
    }
    // Conserve finite `wear` durability (`dk_kr`/`dk_crowbar`/`dk_brick`/`dk_tape`/`dk_extinguisher`):
    // 1) Never break a `wear` attack finishing a low-HP target when a permanent non-wear attack also kills it!
    // 2) Never break a `wear` block card when a permanent non-wear block card already covers `needBlock`!
    // 3) Slightly prefer non-wear alternatives on safe cleanup turns (skip if latecomers join next turn).
    if (stats.wear != null) {
      const lastUse = card.wear === 1;
      if (def.type === 'attack' && (killsAll || clearsCurrentWave || killsThreat || killsAny) && targetObj) {
        const zEffHp =
          cracksShellInstant(def.id)
            ? targetObj.hp
            : stripsBlock(def.id)
              ? targetObj.hp + (targetObj.st?.shell || 0)
              : targetObj.hp + (targetObj.block || 0) + (targetObj.st?.shell || 0);
        const nonWearAlsoKills = b.hand.some(oc => {
          if (oc === card || oc.neg || oc.bugs?.includes('json') || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type !== 'attack') return false;
          const ost = getCardStats(b, oc, od);
          if (ost.wear != null) return false;
          const oDmg = estimateCardDamage(b, oc, od, ost, targetObj, junkCount, b.cost(oc), handJunkCount);
          return oDmg >= zEffHp && !canMissTarget(od, targetObj);
        });
        if (nonWearAlsoKills) delayScore(lastUse ? 180 : 100);
      } else if (def.type === 'skill' && needBlock > 0 && blockGain > 0) {
        const nonWearCoversBlock = b.hand.some(oc => {
          if (oc === card || oc.neg || oc.bugs?.includes('json') || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od) return false;
          const ost = getCardStats(b, oc, od);
          if (ost.wear != null) return false;
          return (ost.block || 0) >= needBlock;
        });
        if (nonWearCoversBlock) delayScore(lastUse ? 220 : 140);
      } else if (
        def.type === 'attack' &&
        totalEnemyHp <= 16 &&
        !(stripsBlock(def.id) && (targetObj?.block || 0) > 0) &&
        !killsAll &&
        !clearsCurrentWave &&
        !latecomerNextTurn &&
        !killsThreat &&
        !interruptsLunge &&
        !breaksLungeCombo &&
        !cracksIndieShell &&
        !cracksWrapperShell &&
        needBlock === 0 &&
        b.hand.some(oc => {
          if (oc === card || oc.neg || oc.bugs?.includes('json') || !b.canPlay(oc)) return false;
          const od = CARDS[oc.id];
          if (!od || od.type !== 'attack') return false;
          return getCardStats(b, oc, od).wear == null;
        })
      ) {
        delayScore(lastUse ? 45 : 20);
      }
    }
    // Play other good cards before discarding hand with `dk_reboot`
    if (normId === 'dk_reboot' && playableNonJunkCount >= 2 && darkBiteCount + conflictCount < 2) {
      delayScore(240);
    }

    if (def.id === 'clone') {
      score += scoreCopyCard(false);
    }
    // Against unsplit `clonecrab`/`zb_clone` (splits in half when damaged if hp >= 6): avoid tiny chip hits & multi-hit double-splits!
    if (enemyKind(targetObj) === 'clonecrab' && unsplitCloneCrab && def.type === 'attack' && !killsAll && !killsThreat && !preventsCloneSplit) {
      if ((stats.times || 1) >= 2) delayScore(120);
      else if (hasBigAttackInHand && (stats.dmg || 0) <= 10) delayScore(110);
    }
    // Against `gradient`/`zb_gradient` (gains +2 block on every `skill`): don't break lethal on `gradient` with a non-urgent skill!
    if (hasGradientFoe && def.type === 'skill' && !killsAll && !isCloneLoopPlay) {
      if (gradientKillableNow && needBlock === 0 && !stats.en && !stats.e) delayScore(220);
      else if (blockGain === 0 && !stats.draw && !stats.en && !stats.e && !stats.confuse && !stats.riir && def.id !== 'clone' && def.id !== 'fork_fork') score -= 25;
    }
    // Against `loopagent`/`zb_loop` ramping damage (resets at 15 total dmg taken): focus burst when loopn >= 2
    if (enemyKind(targetObj) === 'loopagent' && (targetObj.st?.loopn || 1) >= 2 && totalDmg > 0) {
      score += 40;
    }
    // Against `cite` `rule_save` (-3 HP per unspent energy at end of turn): favor spending remaining energy safely!
    if (hasRuleSave && !H.cfg.godMode && costNum > 0 && score > 0) {
      score += costNum * 50;
    }
    // Against `mysql` charging `s1`/`s2` (interrupts 30-dmg query at 26 dmg): slight burst focus
    if (targetObj?.id === 'mysql' && (targetObj.key === 's1' || targetObj.key === 's2') && totalDmg > 0) {
      score += 45;
    }
    // Against `nginx` 502 (33% cancel on 1st card): probe with a disposable card BEFORE risking key powers/exhaust/legendaries/clone!
    // Never spend the last 1E needed for `canPay1IgniteCloneLoop` on a probe.
    const isPreciousNginxCard =
      !card.temp &&
      (def.type === 'power' ||
        def.kw?.includes('exhaust') ||
        def.rarity === 'legendary' ||
        def.rarity === 'epic' ||
        def.id === 'clone' ||
        def.id === 'fork_fork' ||
        def.id === 'x_paste' ||
        def.id === 'macro' ||
        def.id === 'd_todo' ||
        def.id === 'd_catch');
    if (hasCheapProbe && hasPreciousNginxCard && !killsAll) {
      if (!isPreciousNginxCard && score > 0 && (!cloneLoopAvailable || b.energy - costNum >= igniteCost)) {
        score += 2000;
      } else if (isPreciousNginxCard) {
        delayScore(140);
      }
    }
    // Against `bsod` at >=96% progress: skip low-value fluff that triggers 36-dmg BSOD when unblocked
    if (bsodNearCap && !killsAll && !isCloneLoopPlay && !H.cfg.godMode && blockGain === 0 && score < 55 && playerBlock < 36) {
      score = -10;
    }
    // Against `react` `useEffect` (heals 3 + pings 2 every 2nd card): skip tiny fluff cards
    if (reactTriggerNext && !killsAll && !isCloneLoopPlay && totalDmg < 6 && blockGain === 0 && !stats.draw && !stats.en && def.type !== 'power' && score < 40) {
      score = -10;
    }
    if (def.id === 'd_important' && (targetObj?.block || 0) >= 10) {
      score += targetObj.block * 2.5;
    }
    if (def.id === 'gc') {
      score += junkCount * 20;
      if (!killsAll && hasPlayableUnsafe && junkCount < 4) score -= 140;
    }
    if (def.id === 'x_ship') {
      score += handJunkCount * 22;
    }
    if (stats.riir) {
      const hits = def.target === 'all' ? alive.length : (stats.times || 1);
      const perHitRiir = stats.riir + (b.player?.st?.martyr || 0);
      score += perHitRiir * hits * 4;
      if (hasThornsFoe && !H.cfg.godMode && def.type !== 'attack') score += 110; // RIIR skills bypass thorns completely!
    }
    // Penalize eating thorns when attacking into thorns enemies without killing them (scales down weak chip hits!)
    if (recoilRaw > 0 && !killsAll && !H.cfg.godMode) {
      score -= recoilRaw * (overflowRecoilHp > 0 ? 18 : 8);
    }
    if (def.id === 'bench') {
      if (benchFinishesTarget) score += 1200;
    }
    // During `clone`+`fork_fork+` super-loop, immediately fire freshly minted 0-cost `temp` payload cards so hand never overflows!
    if (
      cloneForkSuperActive &&
      card.temp &&
      costNum === 0 &&
      def.id !== 'clone' &&
      def.id !== 'fork_fork' &&
      score > 0
    ) {
      score += 1650;
    }
    // Play infinite-loop enabler powers (`d_effect`, `t_zero`+`gpl`, `p_shared`+`gpl`) BEFORE starting the `clone` loop!
    if (
      cloneLoopAvailable &&
      hasPlayableLoopEnablerPower &&
      ((def.id === 'd_effect' && !(b.player?.st?.effect > 0)) ||
        (def.id === 't_zero' && b.has?.('gpl') && !(b.player?.st?.zero > 0)) ||
        (def.id === 'p_shared' && b.has?.('gpl') && isCoopBattle && !b.player?.st?.bond))
    ) {
      score += 1800;
    }
    if (def.id === 'transmute') {
      if (bsodNearCap && !H.cfg.godMode && playerBlock < 36) return null;
      const picked = pickUid != null ? b.hand.find(c => c.uid === pickUid) : null;
      const rank = getTransmuteTargetRank(b, picked);
      if (rank === 0) score += 260;      // Turn junk / C++ neg / bricked X-cost into 0-cost epic/legendary early!
      else if (rank === 1) score += 75;  // Upgrade starter / halt-bugged card after urgent block & combos
      else score += 60;                  // Upgrade leftover unplayable common/uncommon card at 0 energy
    }
    if (rawCost === 'X' && b.energy < 2 && !H.cfg.infEnergy && !killsAll) {
      score -= 40;
    }
    if (effectiveSelfHpCost > 0 && !H.cfg.godMode) {
      score -= effectiveSelfHpCost * 4;
      if (hasBearFoe && !killsAll) score -= 140; // Avoid feeding `bear` permanent +1 pride on player HP loss!
    }
    if (b.live && killsAny && !killsAll) {
      score += 220; // In Alameda live battle, killing any minion drains her pool & shrinks liquidation distance!
    }
    // `usb` relic makes the 1st >=2-cost card free: save it for a 3-cost bomb over a 2-cost card!
    if (hasUsb3Cost && !killsAll) {
      const baseC = card.up && def.up?.cost != null ? def.up.cost : def.cost;
      if (typeof baseC === 'number' && baseC >= 3) score += 130;
      else if (typeof baseC === 'number' && baseC === 2) delayScore(90);
    }
    // Only delay a payoff behind a setup/enabler card when we can ACTUALLY afford to play both this turn!
    const canAffordBefore = pred =>
      b.hand.some(oc => {
        if (oc === card || oc.neg || !b.canPlay(oc)) return false;
        const od = CARDS[oc.id];
        if (!od || !pred(oc, od)) return false;
        const ocst = b.cost(oc);
        if (ocst === 'X') return false;
        const oCost = Number(ocst) || 0;
        const ost = getCardStats(b, oc, od);
        const oEn =
          od.id === 'later' || od.id === 'dk_shutdown' || od.id === 'dk_nap' || od.id === 'ds_upper' || od.id === 'op_last'
            ? 0
            : (ost.en || ost.e || 0);
        return b.energy + oEn >= costNum + oCost;
      });
    // `drop` / `raii` scale with `exhaust.length`: play `move`/`exhaust` cards first when both are affordable!
    if (
      (def.id === 'drop' || def.id === 'raii') &&
      hasPlayableExhaust &&
      !killsAll &&
      canAffordBefore((_oc, od) => od.kw?.includes('move') || od.kw?.includes('exhaust'))
    ) {
      delayScore(55);
    }
    // Hard Mode AI bug penalties & ordering
    if (bugs.includes('n2') && !hasHaltBug) {
      // If `x_paste` is playable in hand, DO NOT rush an `n2` attack early — let its cost inflate for mega `echo` hits!
      if (hasPlayableXPaste && def.type === 'attack' && !killsAll) delayScore(120);
      else score += 140; // Play squared-complexity cards BEFORE cost balloons!
    }
    if (bugs.includes('customs') && b.hand.length >= 4 && !killsAll) delayScore(45); // Play customs cards AFTER thinning hand!
    if (hasHaltBug && !killsAll && hasNonHaltPlayable) {
      delayScore(500); // Play halt-bugged cards LAST in the turn!
    }
    if (bugs.includes('limit') && !b.player?.st?.weak && !b.has?.('headphone') && !killsAll && hasFollowUpAttack) {
      // `limit` applies `weak 2` (-25% atk dmg) -> play non-limit attacks BEFORE triggering self-weak!
      delayScore(150);
    }
    if (vulnBugExtraDmg > 0 && !H.cfg.godMode) {
      score -= vulnBugExtraDmg * 4;
    }
    if (bugs.includes('rm') && !killsAll) score -= 35;
    if (bugs.includes('forget') && b.hand.length > 5 && needBlock > 0) score -= 30;
    // Chapter 2 ordering delays (always clamped to >= 1 via delayScore, and only when enabler + payoff are both affordable!)
    const isFlatCraftMaker = (_oc, od) =>
      od.id === 'hand_line' || od.id === 'hand_review' || od.id === 'hand_comment' || od.id === 'hand_offline' || od.id === 'hand_artisan';
    const isCraftMaker = (oc, od) => isFlatCraftMaker(oc, od) || od.id === 'hand_masterpiece';
    const isTempMaker = (_oc, od) => od.id === 'fork_fork' || od.id === 'fork_star' || od.id === 'fork_upstream' || od.id === 'clone';
    const isConfuseMaker = (oc, od) => (getCardStats(b, oc, od).confuse || 0) > 0;
    const isBeforeArmy = (_oc, od) => od.id !== 'fork_army' && od.type !== 'junk';
    const isBlockForSlam = (oc, od) => {
      if (od.id === 't_slam' || od.id === 't_switch' || od.id === 't_check') return false;
      const ost = getCardStats(b, oc, od);
      return (ost.block || 0) > 0 || (ost.tb || 0) > 0 || (od.id === 't_double' && curBlock > 0);
    };
    const isSuiteDebuff = (oc, od) => {
      const ost = getCardStats(b, oc, od);
      return (ost.weak || 0) > 0 || (ost.vuln || 0) > 0;
    };
    if (def.id === 'hand_kata' && hasPlayableCraftMaker && !killsAll && canAffordBefore(isCraftMaker)) {
      delayScore(craft < 3 ? 220 : 120);
    }
    if (def.id === 'hand_refactor' && hasPlayableCraftMaker && !killsAll && canAffordBefore(isCraftMaker)) {
      delayScore(120);
    }
    if (def.id === 'hand_masterpiece' && hasPlayableFlatCraftMaker && !killsAll && canAffordBefore(isFlatCraftMaker)) {
      delayScore(160);
    }
    if ((def.id === 'fork_pr' || def.id === 'fork_mirror') && hasPlayableTempMaker && !killsAll && canAffordBefore(isTempMaker)) {
      delayScore(140);
    }
    if (card.temp && !isCloneLoopPlay && !cloneForkSuperActive && hasPlayableTempPayoff && !hasPlayableTempMaker && !killsAll && def.id !== 'fork_pr' && def.id !== 'fork_mirror') {
      // Let `fork_pr` / `fork_mirror` fire FIRST while `temp` cards are still sitting in hand!
      delayScore(240);
    }
    if (def.id === 'fork_army' && hasPlayableBeforeArmy && !killsAll && (b.playedThisTurn || 0) < 4 && canAffordBefore(isBeforeArmy)) {
      delayScore(180);
    }
    if (def.id === 'inj_jail' && hasPlayableConfuse && !targetObj?.st?.confuse && !killsAll && canAffordBefore(isConfuseMaker)) {
      delayScore(160);
    }
    if ((def.id === 'hand_offline' || def.id === 'tab_reject') && craft === 0 && b.canTab?.() && b.tabs > 0 && hasPlayableTabBuff) delayScore(120);
    // Co-op sequencing: play `t_zero` BEFORE block cards, build block BEFORE `t_double`/`t_slam`/`t_switch`/`t_check`, and debuff BEFORE `p_suite`!
    if ((def.id === 't_slam' || def.id === 't_switch') && hasPlayableBlockForSlam && !killsAll && canAffordBefore(isBlockForSlam)) {
      delayScore(260);
    }
    if (def.id === 't_double' && hasPlayableBlockForSlam && !killsAll && canAffordBefore(isBlockForSlam)) {
      delayScore(160);
    }
    if (def.id === 't_check' && curBlock < 10 && hasPlayableBlockForSlam && canAffordBefore(isBlockForSlam)) {
      delayScore(240);
    }
    if (hasPlayableZeroPower && def.id !== 't_zero' && blockGain > 0 && !giftAllyBlock && !killsAll && canAffordBefore((_oc, od) => od.id === 't_zero')) {
      delayScore(200);
    }
    if (hasPlayableSharedBond && def.id !== 'p_shared' && blockGain > 0 && !giftAllyBlock && !killsAll && canAffordBefore((_oc, od) => od.id === 'p_shared')) {
      delayScore(200);
    }
    if (def.id === 'p_suite' && !(targetObj?.st?.weak || targetObj?.st?.vuln) && hasPlayableSuiteDebuff && !killsAll && canAffordBefore(isSuiteDebuff)) {
      delayScore(240);
    }
    // Chapter 3 sequencing:
    // 1) When `b.lever > 0`, don't let `lv_stop` eat the 2x lever multiplier ahead of a lever-payoff attack when we can afford both!
    if (
      def.id === 'lv_stop' &&
      ch3LeverActive &&
      !killsAll &&
      needBlock <= (stats.block || 9) * 1.4 &&
      canAffordBefore((oc, od) => {
        if (od.id === 'lv_stop' || od.type !== 'attack') return false;
        const ost = getCardStats(b, oc, od);
        return (ost.dmg || 0) >= 16;
      })
    ) {
      delayScore(560);
    }
    // 2) Play `fc_archive` / `fc_debunk` BEFORE debunking fake news, and `st_multisig` BEFORE card #3 when needing block!
    const isDebunkId = (_oc, od) => od.id === 'fc_paper' || od.id === 'fc_chain' || od.id === 'fc_source' || od.id === 'fc_retract';
    if (isDebunkCard && debunkCountNow > 0 && !killsAll && canAffordBefore((_oc, od) => od.id === 'fc_archive' || od.id === 'fc_debunk')) {
      delayScore(420);
    }
    if (
      def.id !== 'st_multisig' &&
      (b.playedThisTurn || 0) === 1 &&
      needBlock > 0 &&
      !killsAll &&
      canAffordBefore((_oc, od) => od.id === 'st_multisig')
    ) {
      delayScore(240);
    }
    // 2b) Debunk FIRST to clear `chief` `claw`/`shield` or `expert` `anon` (3x damage swing!) and stack `facts()` before `fc_live`/`fc_proof`/`fc_time`!
    if (hasPlayableDebunk && fakeInHand > 0 && !isDebunkCard && def.id !== 'fc_archive' && def.id !== 'fc_debunk' && !killsAll && canAffordBefore(isDebunkId)) {
      if (debunkUnlocksDmg && def.type === 'attack') delayScore(320);
      else if (b.flags?.front === 'shield' && blockGain > 0 && totalDmg === 0) delayScore(260);
      else if (def.id === 'fc_live' || def.id === 'fc_proof' || def.id === 'fc_time') delayScore(180);
    }
    // 3) Play `lq_add`/`lq_drain`/`lq_burn`/`lq_51` BEFORE 0E `lq_arb` when `liq <= 0` so `lq_arb` triggers its free draw!
    if (
      def.id === 'lq_arb' &&
      (b.player?.st?.liq || 0) <= 0 &&
      hasPlayableLiqMaker &&
      !killsAll &&
      canAffordBefore((_oc, od) => od.id === 'lq_add' || od.id === 'lq_drain' || od.id === 'lq_burn' || (od.id === 'lq_51' && totalEnemyPride > 0))
    ) {
      delayScore(240);
    }
    // Chapter 3 Hard Mode (`ops`) sequencing:
    // 1) Play `op_pain` BEFORE self-damage cards (`op_cut`/`op_vein`/`op_adren`/`op_share`/`op_both`/`op_focus`)!
    if (opsSelfHp > 0 && hasPlayableOpPain && !killsAll && canAffordBefore((_oc, od) => od.id === 'op_pain')) {
      delayScore(560);
    }
    // 2) Play `op_reap` BEFORE killing an enemy!
    if (killsNonMinion && hasPlayableOpReap && !killsAll && canAffordBefore((_oc, od) => od.id === 'op_reap')) {
      delayScore(280);
    }
    // 3) Play `op_four` / `op_focus` / `op_twin` BEFORE attacks!
    if (def.type === 'attack' && !killsAll) {
      if (hasPlayableOpFour && canAffordBefore((_oc, od) => od.id === 'op_four')) delayScore(240);
      if (hasPlayableOpFocus && !b.player?.st?.focus && canAffordBefore((_oc, od) => od.id === 'op_focus')) delayScore(260);
      if (hasPlayableOpTwin && !b.player?.st?.macro && canAffordBefore((_oc, od) => od.id === 'op_twin')) delayScore(240);
    }
    // 4) Play `op_sleeve` and cheap attacks BEFORE `op_chain` / `op_breath` / `op_tempo` so `hits` & `playedThisTurn` scale!
    if (
      (def.id === 'op_chain' || def.id === 'op_breath' || def.id === 'op_tempo') &&
      !killsAll &&
      (hasPlayableOpSleeve || hasPlayableCheapAtkForOps) &&
      canAffordBefore((oc, od) => od.id === 'op_sleeve' || (od.type === 'attack' && od.id !== 'op_chain' && od.id !== 'op_breath' && od.id !== 'op_pop' && (Number(b.cost(oc)) || 0) <= 1))
    ) {
      delayScore(def.id === 'op_tempo' ? 300 : 180);
    }
    // 5) `op_pop` clears `vuln`: apply `op_mark` first, and let other heavy attacks hit `1.5x vuln` before `op_pop` consumes it!
    if (def.id === 'op_pop' && !killsAll) {
      if (hasPlayableVulnMaker && !(targetObj?.st?.vuln > 0) && canAffordBefore((_oc, od) => od.id === 'op_mark')) {
        delayScore(320);
      } else if (
        (targetObj?.st?.vuln || 0) > 0 &&
        canAffordBefore((oc, od) => od.type === 'attack' && od.id !== 'op_pop' && (getCardStats(b, oc, od).dmg || 0) >= 12)
      ) {
        delayScore(140);
      }
    }
    if (costNum === 0 && score > 0) score += 18;
    // Real-time 5-card hand eviction (`TV.feed()`): prioritize playing an about-to-be-evicted leftmost high-value card
    // before the feed timer discards/exhausts it, and avoid blindly over-drawing into a full 5-card hand!
    if (isLiveBattle && realtimeEvictCard && score > 0 && !killsAll) {
      if (
        card === realtimeEvictCard &&
        (def.type === 'power' ||
          def.rarity === 'legendary' ||
          def.rarity === 'epic' ||
          def.rarity === 'rare' ||
          card.temp ||
          def.kw?.includes('ethereal') ||
          totalDmg >= 12)
      ) {
        score += 75;
      } else if (card !== realtimeEvictCard && (stats.draw || 0) > 0 && totalDmg === 0 && !(blockGain > 0 && needBlock > 0)) {
        delayScore(110);
      }
    }
  }

  // Real-time energy regen pacing: when a higher-cost power or significantly stronger / lethal nuke is 1 energy tick (~1.36s)
  // away and we aren't under imminent threat or near cap, hold scarce energy instead of burning it on low-efficiency filler!
  if (
    isLiveBattle &&
    realtimeWaitingBig &&
    costNum > 0 &&
    !H.cfg.infEnergy &&
    !killsAny &&
    !killsThreat &&
    !breaksTurret &&
    !flinchesSniper &&
    !interruptsLunge &&
    !interruptsMysql &&
    !cracksIndieShell &&
    !cracksWrapperShell &&
    def.type !== 'power' &&
    !def.trade &&
    !(stats.en || stats.e) &&
    !(stats.vuln || 0) &&
    !(cardBlockNow > 0 && needBlock > 0) &&
    card !== realtimeEvictCard &&
    score > 0
  ) {
    const curDmgPerE = totalDmg / Math.max(0.5, costNum);
    if (
      realtimeWaitingBig.waitPower ||
      realtimeWaitingBig.waitCanKill ||
      realtimeWaitingBig.waitBestDmgPerE > curDmgPerE * 1.15
    ) {
      return null;
    }
  }

  let reason = 'PLAY';
  let savesForgetBlock = false;
  if (forgetThreatensBlock && !killsAll && score > 0) {
    const tCheckDraw = def.id === 't_check' ? (curBlock >= 10 ? (stats.draw || 0) : 0) : (stats.draw || 0);
    const cardDraws =
      (baseId === 'matching' && b.anyAttack?.() ? 0 : tCheckDraw) +
      (stats.td || 0) +
      (def.kw?.includes('borrow') ? (b.player?.st?.arcmutex || 0) : 0) +
      (def.id === 'ds_open' ? (stats.n || 3) : 0) +
      (def.id === 'ds_distill' ? (stats.n || 2) : 0);
    const effDraws = Math.min(cardDraws, freeHandSlots);
    const handAfterCard = Math.max(0, b.hand.length - 1) + effDraws;
    if (effDraws > 0 && handAfterCard > 5 && remEnergyAfter < handAfterCard - 5) {
      if (remEnergyAfter === 0 && totalDmg === 0 && cardBlockNow === 0) return null;
      score = Math.max(1, score - 420);
    } else if (b.hand.length > 5 && handAfterCard < b.hand.length) {
      score += 180;
      if (handAfterCard <= 5 && (curBlock > 0 || cardBlockNow > 0)) {
        score += 120;
        savesForgetBlock = true;
      }
    }
  }
  if (bugs.includes('forget') && !killsAll && !H.cfg.godMode && b.hand.length - 1 > 5 && remEnergyAfter === 0 && (curBlock > 0 || incomingDmg > 0)) {
    score -= 180;
  }

  if (killsAll) reason = 'KILL ALL';
  else if (clearsCurrentWave) reason = 'CLEAR WAVE';
  else if (def.id === 'd_todo') reason = 'FINISHER';
  else if (def.id === 'd_catch' || def.id === 'op_ghost') reason = 'DODGE HIT';
  else if (def.id === 'op_nda') reason = 'CLEAR NDA';
  else if (def.id === 's_plug' && ultraFoe?.key === 'raise') reason = 'UNPLUG';
  else if (def.id === 'inj_system') reason = 'REWRITE AI';
  else if (def.id === 'p_restore' && fallenMate) reason = 'REVIVE ALLY';
  else if (interruptsLunge || breaksLungeCombo || interruptsMysql) reason = 'INTERRUPT';
  else if (flinchesSniper || breaksSniperCombo) reason = 'FLINCH SNIPER';
  else if (breaksTurret || focusesTurret) reason = 'BREAK TURRET';
  else if (cracksIndieShell || cracksWrapperShell) reason = 'CRACK SHELL';
  else if (def.id === 'conflict') reason = 'CLEAR CURSE';
  else if (def.fake) reason = 'CLEAR FAKE';
  else if (def.trade && b.live) {
    if (def.id === 'tr_take') reason = 'TAKE PROFIT';
    else if (def.id === 'tr_squeeze' || def.id === 'tr_spoof') reason = 'LIQUIDATE';
    else if (def.id === 'tr_pump' || def.id === 'tr_dump') reason = b.live.her && ((def.id === 'tr_pump' ? 1 : -1) === -b.live.her.side) ? 'LIQUIDATE' : 'PUSH BET';
    else if (def.id === 'tr_up') reason = 'BET UP';
    else if (def.id === 'tr_down') reason = 'BET DOWN';
    else if (def.id === 'tr_stop') reason = 'STOP LOSS';
    else if (def.id === 'tr_iceberg') reason = 'HIDE';
    else if (def.id === 'tr_lazy') reason = 'NO DMG';
    else if (def.id === 'tr_halt') reason = 'HALT';
    else if (def.id === 'tr_npe') reason = 'GLITCH AI';
    else if (def.id === 'tr_flash') reason = 'ENERGY';
    else if (def.id === 'tr_pure') reason = 'REWIND';
    else if (def.id === 'tr_news') reason = 'FORECAST';
    else reason = 'CLEAR BOTS';
  }
  else if (def.id === 'fc_unplug') reason = 'CANCEL FOE';
  else if ((def.id === 'fc_paper' || def.id === 'fc_chain' || def.id === 'fc_source' || def.id === 'fc_retract') && (fakeInHand > 0 || (def.id === 'fc_retract' && fakeInAllPiles > 0))) reason = 'DEBUNK';
  else if (def.id === 'fc_seen' && fakeInHand > 0) reason = 'NO PANIC';
  else if (def.id === 'lv_stop' && (b.player?.st?.margin || 0) > 0) reason = 'STOP LOSS';
  else if (def.id === 'st_halving') reason = 'HALVE HP';
  else if (def.id === 'lq_51') reason = 'STEAL PRIDE';
  else if (def.id === 'bankrupt') reason = 'FULL HEAL';
  else if (daoQuorumFoe && def.type !== 'attack' && daoQuorumFoe.st?.quorum === 1) reason = 'VETO FOE';
  else if (def.id === 'dk_frisk' && killsAny && playerHp < playerMaxHp) reason = 'KILL +HEAL';
  else if (def.id === 'ds_upper' && killsAny) reason = 'KILL +1E';
  else if (def.id === 'op_order' && killsAny && opOrderResetAvailable) reason = 'KILL +RESET';
  else if (def.id === 'op_last' && killsAny) reason = `KILL +${stats.en || 1}E`;
  else if (def.id === 'op_rush' && killsAny) reason = 'KILL +DRAW';
  else if (unlocksDeadlockCard) reason = 'UNLOCK';
  else if (killsThreat || killsAny || benchFinishesTarget) reason = 'KILL';
  else if (resetsLoopAgent) reason = 'RESET LOOP';
  else if (preventsCloneSplit) reason = 'NO SPLIT';
  else if (stripsBlock(def.id) && (targetObj?.block || 0) >= 6) reason = 'STRIP BLOCK';
  else if (def.id === 'op_wire' || (def.id === 'op_quiet' && (targetObj?.st?.siren || 0) > 0)) reason = 'DELAY ALARM';
  else if (def.id === 'op_pain') reason = 'BLOOD +PRIDE';
  else if (def.id === 'op_reap') reason = 'ON-KILL HEAL';
  else if (def.id === 'op_four') reason = '3X 4TH ATK';
  else if (def.id === 'op_sleeve') reason = 'GEN KNIVES';
  else if (def.id === 'op_pop' && (targetObj?.st?.vuln || 0) > 0) reason = 'POP VULN';
  else if (def.id === 'op_leech') reason = 'LEECH';
  else if (def.id === 'ds_price') reason = '0-COST HAND';
  else if (def.id === 'ds_r1' || def.id === 'op_focus') reason = '2X FOCUS';
  else if (def.id === 'macro' || def.id === 'op_twin') reason = '2X NEXT ATK';
  else if (def.id === 'x_blame' && hasPlayableSelfDmg) reason = 'REFLECT DMG';
  else if (def.id === 's_audit') reason = '2X SHORT';
  else if (normId === 'dk_generator') reason = 'RECHARGE';
  else if (def.id === 'dk_bandage' && darkBiteCount > 0) reason = 'CLEAN BITE';
  else if (hasUnrisenNonVulnZombie && ((stats.vuln || 0) > 0 || def.id === 'x_mock')) reason = 'ANTI-REVIVE';
  else if (def.id === 'p_power') reason = 'GIVE ENERGY';
  else if (def.id === 'p_canary' || def.id === 'p_review') reason = 'BUFF ALLY';
  else if (def.id === 'p_pair') reason = 'TEAM DRAW';
  else if (def.id === 'p_undo' && mateHasDebuff) reason = 'CLEANSE ALLY';
  else if (mateInLethalDanger && (giftAllyBlock || def.id === 'p_ward' || def.id === 'p_undo' || def.id === 't_share' || def.id === 't_cover' || def.id === 't_anchor' || def.id === 't_freeze')) reason = 'SAVE ALLY';
  else if (giftAllyBlock || def.id === 'p_ward' || def.id === 'p_undo') reason = 'SHIELD ALLY';
  else if (def.id === 'p_patch') reason = 'HEAL ALLY';
  else if (def.id === 'p_rolling' || def.id === 'p_restore') reason = 'TEAM HEAL';
  else if (def.id === 'p_degrade' || def.id === 'p_limit') reason = 'WEAKEN FOE';
  else if (def.id === 't_freeze') reason = 'HALF DMG';
  else if (def.id === 't_share') reason = 'TEAM BLOCK';
  else if (def.id === 't_cover' || def.id === 't_anchor') reason = 'TANK COVER';
  else if (def.id === 't_double') reason = '2X BLOCK';
  else if (def.id === 't_keep') reason = 'KEEP BLOCK';
  else if (def.id === 'inj_roleplay' || (stats.confuse || 0) > 0) reason = 'CONFUSE';
  else if (def.id === 'tab_copilot' || def.id === 'tab_agent' || def.id === 'tab_accept' || def.id === 'tab_prompt') reason = 'BUFF TAB';
  else if (isCloneLoopPlay) reason = 'CLONE LOOP';
  else if (def.id === 'clone' || def.id === 'fork_fork' || def.id === 'fork_upstream' || def.id === 'x_paste') reason = 'COPY CARD';
  else if (def.id === 'ds_open' || def.id === 'ds_distill') reason = 'GEN CARDS';
  else if (def.id === 'transmute') reason = 'TRANSMUTE';
  else if (def.id === 'dk_paper' || def.id === 'hand_offline' || def.id === 'hand_masterpiece') reason = '+CRAFT';
  else if ((stats.vuln || 0) > 0 || def.id === 'x_mock') reason = 'APPLY VULN';
  else if (def.type === 'power') reason = 'POWER';
  else if (savesForgetBlock) reason = 'SAVE BLOCK';
  else if (needBlock > 0 && cardBlockNow > 0) reason = 'BLOCK';
  else if (b.player?.st?.bond > 0 && isCoopBattle && mateNeedsBlock && cardBlockNow > 0) reason = 'SHARE BLOCK';
  else if ((stats.en || stats.e || 0) > costNum) reason = 'ENERGY';
  else if ((stats.draw || 0) > 0 && costNum === 0) reason = 'DRAW';
  else if (def.rarity === 'short') reason = 'SHORT';
  else if (totalDmg > 0) reason = 'DAMAGE';
  else if (stats.heal > 0) reason = 'HEAL';
  else if (def.type === 'skill') reason = 'SETUP';

  return score > 0 ? { card, targetIdx, pickUid, score, reason, giftAllyBlock } : null;
}
