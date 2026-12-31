// Analyzes current run deck, relics, player state, mode, and remaining map foes/bosses for Pick Advisor.

import { isJunkCard, normCardId, ZOMBIE_BASE, stripsBlock, isSureOrAoe } from '../cards/meta.js';
import { isOnlineMode, isCheatEnabled } from '../online.js';

const MULTI_HIT_FOES = new Set([
  'react', 'cplusplus', 'indie', 'viberust', 'agent', 'painter', 'archlinux',
  'loopagent', 'zb_loop', 'deadlock', 'zb_deadlock', 'wrapper', 'zb_wrapper',
  'cite', 'zb_cite', 'clonecrab', 'zb_clone', 'fan_torch', 'madindie', 'ultraman',
  'marketing', 'sandwich', 'quant', 'bear', 'stable', 'phish', 'nft', 'liquid',
  'dao', 'tsla', 'spcx', 'clawd', 'title', 'melon', 'crop', 'hotlist', 'spin',
  'auntie', 'aigc', 'stale', 'deepfake', 'feed', 'pr', 'mute', 'tinfoil', 'uturn', 'chief',
  'guard', 'k9', 'risk', 'stim', 'captain', 'faith', 'lawyer', 'gun_beam',
  'fragment', 'preload', 'wakeup', 'permit', 'splash', 'bundle', 'gradle',
  'cursorling', 'toolcall', 'burner', 'yolo', 'conductor', 'notch', 'taxman',
  'betacrab', 'wall', 'reviewer', 'webview', 'shaker', 'bargain', 'foldtext',
  'floater', 'redpacket', 'viper', 'pricer', 'realname', 'robotcs', 'overtime',
  'hrcrab', 'kpicrab', 'leader', 'finance', 'ceo',
]);

const SWARM_OR_ADDS_FOES = new Set([
  'kubernetes', 'archlinux', 'docker', 'painter', 'indie', 'agent', 'ultraman', 'deadlock', 'zb_deadlock',
  'tsla', 'spcx', 'troll', 'auntie', 'deepfake', 'chief', 'captain', 'purge',
  'bundle', 'toolcall', 'burner', 'conductor', 'hrcrab', 'ceo', 'fragment',
]);

const JUNK_MAKER_FOES = new Set([
  'viberust', 'madindie', 'javascript', 'nodejs', 'cplusplus',
  'marketing', 'bear', 'tsla', 'clawd', 'title', 'hotlist', 'spin', 'expert', 'auntie', 'stale', 'deepfake', 'feed', 'tinfoil', 'chief',
  'lawyer', 'faith',
  'preload', 'gradle', 'reviewer', 'floater', 'pricer', 'realname', 'ceo',
]);

const BOSS_IDS = new Set([
  'react', 'kubernetes', 'archlinux', 'cplusplus', 'unsafe',
  'indie', 'viberust', 'agent', 'ultraman', 'painter', 'madindie',
  'tsla', 'spcx', 'clawd', 'hotlist', 'deepfake', 'chief',
  'captain', 'faith', 'lawyer', 'purge',
  'gradle', 'conductor', 'reviewer', 'frontend', 'leader', 'ceo',
]);

const CH4_UI_FOES = new Set(['permit', 'splash', 'gradle', 'wall', 'reviewer', 'shaker', 'foldtext', 'realname', 'ceo']);
const CH4_GYRO_FOES = new Set(['splash', 'shaker', 'ceo']);
const CH4_MINION_FOES = new Set(['bundle', 'toolcall', 'burner', 'conductor', 'hrcrab', 'ceo', 'cursorling', 'floater', 'scaffold', 'beacon', 'legal', 'finance']);
const CH4_SOFT_JUNK_FOES = new Set(['preload', 'gradle', 'reviewer', 'floater', 'pricer', 'realname', 'ceo']);
const START_SHELL_FOES = new Set(['wall', 'webview', 'viper', 'wrapper', 'indie', 'spcx', 'riot']);
const CH4_BLOCK_OR_SHELL_FOES = new Set(['gradle', 'wall', 'webview', 'viper', 'leader', 'bundle', 'notch', 'taxman', 'conductor', 'reviewer', 'ceo']);

export function analyzeRunProfile(H, S) {
  const { CARDS, STATE, ONLINE_STATE } = S;
  const run = STATE?.run;
  const world = STATE?.world;
  const deck = run?.deck || [];
  const relics = new Set(run?.relics || []);
  const idCounts = new Map();

  let attacks = 0;
  let blocks = 0;
  let draws = 0;
  let energies = 0;
  let aoes = 0;
  let vulns = 0;
  let weaks = 0;
  let heals = 0;
  let strips = 0;
  let sures = 0;
  let powers = 0;
  let junks = 0;
  let wearCards = 0;
  let nonWearAttacks = 0;
  let nonWearBlocks = 0;
  let zeroCost = 0;
  let highCost = 0;
  let multiHits = 0;
  let bigSingleHits = 0;

  let riir = 0;
  let benchCount = 0;
  let unsafe = 0;
  let move = 0;
  let borrow = 0;
  let exhaust = 0;
  let hand = 0;
  let fork = 0;
  let inject = 0;
  let confuseSources = 0;
  let tab = 0;
  let short = 0;
  let ds2CostAttacks = 0;
  let bloodBugs = 0;
  let cloneCount = 0;
  let cloneUpCount = 0;
  let forkForkCount = 0;
  let xCostFinishers = 0;
  let zeroEnergyCards = 0;
  let strongDrawEngines = 0;
  let checkCards = 0;
  let debunks = 0;
  let leverCards = 0;
  let stakeCards = 0;
  let poolCards = 0;
  let liqSources = 0;
  let opsKill = 0;
  let opsBlood = 0;
  let opsShade = 0;
  let opsSelfDmg = 0;
  let opsCheapAtks = 0;

  for (const c of deck) {
    idCounts.set(c.id, (idCounts.get(c.id) || 0) + 1);
    const d = CARDS?.[c.id];
    if (!d) continue;
    const n = c.up && d.up ? { ...(d.n || {}), ...d.up } : (d.n || {});
    const kw = d.kw || [];
    const baseId = d.pic || d.id;
    const normId = normCardId(c.id);
    const baseCost = c.up && d.up?.cost != null ? d.up.cost : d.cost;

    if (isJunkCard(CARDS, c.id)) {
      junks++;
      continue;
    }

    if (c.id === 'clone') {
      cloneCount++;
      if (c.up) cloneUpCount++;
    }
    if (c.id === 'fork_fork') forkForkCount++;
    if (d.cost === 'X' && (normId === 'fearless' || normId === 'lv_ape')) xCostFinishers++;
    if (
      baseCost === 0 &&
      normId !== 'later' &&
      normId !== 'dk_shutdown' &&
      normId !== 'dk_nap' &&
      normId !== 'ds_upper' &&
      normId !== 'op_last' &&
      normId !== 'bl_skip' &&
      ((n.en || 0) > 0 || (n.e || 0) > 0 || normId === 'op_tempo')
    ) {
      zeroEnergyCards++;
    }
    if (
      baseId === 'zero_cost' ||
      baseId === 'coffee' ||
      baseId === 'baozi' ||
      d.id === 'x_dump' ||
      d.id === 'dk_manual' ||
      d.id === 'dk_bios' ||
      d.id === 'ds_think' ||
      d.id === 'ad_logcat'
    ) {
      strongDrawEngines++;
    }
    if (d.type === 'attack') {
      attacks++;
      if (n.wear == null) nonWearAttacks++;
      if (d.ds && typeof baseCost === 'number' && baseCost >= 2) ds2CostAttacks++;
    }
    if (d.type === 'power') powers++;
    if (
      (n.block || 0) > 0 ||
      (n.tb || 0) > 0 ||
      (n.mb || 0) > 0 ||
      d.id === 't_double' ||
      d.id === 't_anchor' ||
      d.id === 't_freeze' ||
      normId === 'st_node' ||
      normId === 'st_multisig' ||
      d.id === 'fc_archive' ||
      d.id === 'op_ghost' ||
      normId === 'nt_desktop' ||
      d.id === 'bl_dns' ||
      d.id === 'rv_mitm' ||
      d.id === 'rv_hook'
    ) {
      blocks++;
      if (n.wear == null) nonWearBlocks++;
    }
    if ((n.draw || 0) > 0 || (n.td || 0) > 0 || d.id === 'p_deploy' || d.id === 'ds_open' || d.id === 'ds_distill' || d.id === 'st_genesis' || d.id === 'st_stake' || d.id === 'st_airdrop' || d.id === 'op_reap' || d.id === 'op_sleeve') draws++;
    if (((n.en || 0) > 0 && d.id !== 'bl_skip') || (n.e || 0) > 0 || (n.me || 0) > 0 || d.id === 'dk_ups' || d.id === 'nightly' || d.id === 'p_merge' || d.id === 'ds_price' || d.id === 'st_genesis' || d.id === 'lv_perp' || d.id === 'op_tempo' || d.id === 'ad_unlock') energies++;
    if ((d.target === 'all' && (n.dmg != null || baseId === 'gc')) || d.id === 'ds_throw' || d.id === 'fc_debunk') aoes++;
    if ((n.vuln || 0) > 0 || d.id === 'x_mock') vulns++;
    if (Array.isArray(c.bugs) && c.bugs.includes('blood')) bloodBugs++;
    if ((n.weak || 0) > 0) weaks++;
    if ((n.heal || 0) > 0 || (n.th || 0) > 0 || d.id === 'bankrupt' || d.id === 'op_leech' || d.id === 'op_reap') heals++;
    if (stripsBlock(d.id) && d.id !== 'd_important') strips++;
    if (isSureOrAoe(d)) sures++;
    if (n.wear != null) wearCards++;

    if (baseCost === 0) zeroCost++;
    if (baseCost === 'X' || (typeof baseCost === 'number' && baseCost >= 2)) highCost++;
    if (((n.times || 1) >= 2 && n.dmg != null) || d.id === 'op_chain' || d.id === 'nt_term') multiHits++;
    if (d.type === 'attack' && (n.dmg || 0) >= 14 && (n.times || 1) === 1) bigSingleHits++;
    if (d.type === 'attack' && typeof baseCost === 'number' && baseCost <= 1) opsCheapAtks++;

    if (n.riir != null || d.id === 'consensus') riir++;
    if (d.id === 'bench') benchCount++;
    if (kw.includes('unsafe') || d.id === 'nightly' || baseId === 'unwrap') unsafe++;
    if (kw.includes('move')) move++;
    if (kw.includes('borrow')) borrow++;
    if (kw.includes('move') || kw.includes('exhaust')) exhaust++;
    if (d.school === 'hand' || (n.craft || 0) > 0) hand++;
    if (d.school === 'fork' || d.id === 'ds_open' || d.id === 'ds_distill' || d.id === 'ad_sideload' || d.id === 'rv_replay') fork++;
    if (d.school === 'inject') inject++;
    if ((n.confuse || 0) > 0 || (n.conf || 0) > 0 || normId === 'inj_chain') confuseSources++;
    if (d.school === 'tab') tab++;
    if (d.school === 'short' || d.rarity === 'short') short++;
    if (d.school === 'check') {
      checkCards++;
      if (d.id === 'fc_paper' || d.id === 'fc_chain' || d.id === 'fc_source' || d.id === 'fc_retract' || d.id === 'fc_note') debunks++;
    }
    if (d.school === 'lever') leverCards++;
    if (d.school === 'stake') stakeCards++;
    if (d.school === 'pool') {
      poolCards++;
      if (d.id === 'lq_add' || d.id === 'lq_drain' || d.id === 'lq_farm' || d.id === 'lq_51' || normId === 'lq_burn') liqSources++;
    }
    if (d.ops) {
      if (d.school === 'kill') opsKill++;
      else if (d.school === 'blood') opsBlood++;
      else if (d.school === 'shade') opsShade++;
      if ((n.hp || 0) > 0 || d.id === 'op_both') opsSelfDmg++;
    }
  }

  if (relics.has('manifesto')) riir += 2;
  if (relics.has('offline_doc')) hand += 2;
  if (relics.has('jailbook')) { inject += 2; confuseSources += 2; }
  if (relics.has('oracle')) { checkCards++; debunks++; }
  if (relics.has('seed')) liqSources++;
  if (relics.has('crawler')) checkCards++;

  const isDark = !!(run?.dark && !run.dark.slay);
  const isDarkSlay = !!run?.dark?.slay;
  const isOps = Boolean(run?.ops);
  const roomMode = ONLINE_STATE?.in ? (ONLINE_STATE.room?.mode || '') : '';
  const isRush = run?.side === 'rush' || roomMode === 'rush';
  const isSideAlameda = run?.side === 'alameda' || roomMode === 'alameda';
  // V18 Side Alameda starts every fight with `farm: 1` (+1 passive Liquidity each beat/turn)
  if (isSideAlameda) liqSources += 2;
  const isRealtimeMode = isRush || isSideAlameda;
  const hasAutoLever = idCounts.has('lv_100x') || idCounts.has('lv_perp');
  const hasSelfFake = idCounts.has('fc_bait') || idCounts.has('prod_fc_bait');
  const rushRound = isRush ? (run.round || 1) : 0;
  const isCh2 = run?.ch === 2 && !run?.dark;
  const isCh3 = run?.ch === 3 && !run?.dark && !isOps;
  const isCh4 = run?.ch === 4 && !run?.dark && !isOps && !isRush && !isSideAlameda;
  const isHard = !!run?.hard;
  const isLoop = !!run?.loop;
  const loopDepth = run?.loop?.depth || 0;
  const loopRule = run?.loop?.rule || '';
  const hp = run?.hp ?? 75;
  const maxHp = Math.max(1, run?.maxHp ?? 75);
  const hpPct = hp / maxHp;
  const gold = run?.gold ?? 0;
  const darkLight = run?.dark?.light ?? 100;
  const beatenCount = run?.beaten?.length || 0;

  // Analyze alive enemies & bosses on the current map
  // V15 side modes (`rush` & `alameda`) mount a dummy Ch3 seed-7 map that is never fought; ignore its foes!
  const aliveFoes = isRush || isSideAlameda ? [] : (world?.s?.foes || []).filter(f => !f.dead);
  const mapEnemyKinds = new Set();
  let aliveBossCount = 0;
  let aliveFoePacks = aliveFoes.length;
  let hasDodge = false;
  let hasThorns = false;
  let hasShell = false;
  let hasClone = false;
  let hasGradient = false;
  let hasDeadlock = false;
  let hasCite = false;
  let hasLoopAgent = false;
  let hasMultiHitFoes = false;
  let hasJunkMakers = loopRule === 'leak' || isDark;
  let hasWeakMakers = false;
  let hasSwarmOrBossAdds = loopRule === 'micro';
  let hasZombies = isDark;
  let hasPainter = false;
  let hasMadIndie = false;
  let hasViberust = false;
  let hasAgent = false;
  let hasUltra = false;
  let hasIndie = false;
  let hasCh3FakeMakers = isCh3 && !isSideAlameda;
  let hasCh3DebunkBoss = false;
  let hasCh3Spcx = false;
  let hasCh4Ui = false;
  let hasCh4Gyro = false;
  let hasCh4Minions = false;
  let hasCh4SoftJunk = false;
  let hasCh4StartShell = false;
  let hasCh4BlockOrShell = false;

  for (const f of aliveFoes) {
    const ids = Array.isArray(f.ids) && f.ids.length ? f.ids : [f.id];
    if (ids.length >= 2) hasSwarmOrBossAdds = true;
    if (f.affix === 'lint') hasThorns = true;
    if (f.affix === 'leaky' || f.affix === 'noisy') hasJunkMakers = true;
    if (f.ai === 'boss' || ids.some(id => BOSS_IDS.has(id))) aliveBossCount++;

    for (const rawId of ids) {
      const base = ZOMBIE_BASE[rawId] || rawId;
      mapEnemyKinds.add(rawId);
      mapEnemyKinds.add(base);
      if (rawId.startsWith('zb_')) hasZombies = true;
      if (base === 'e404' || base === 'betacrab') hasDodge = true;
      if (base === 'corro' || base === 'leader') hasThorns = true;
      if (base === 'wrapper' || base === 'indie' || base === 'spcx' || base === 'riot' || base === 'gradle' || base === 'wall' || base === 'webview' || base === 'viper') hasShell = true;
      if (base === 'clonecrab' || base === 'fragment') hasClone = true;
      if (base === 'gradient' || base === 'guard' || base === 'lobbyist' || base === 'betacrab' || base === 'leader') {
        if (base === 'gradient') hasGradient = true;
        hasWeakMakers = true;
      }
      if (base === 'deadlock' || base === 'pr') hasDeadlock = true;
      if (base === 'cite') hasCite = true;
      if (base === 'loopagent') hasLoopAgent = true;
      if (MULTI_HIT_FOES.has(rawId) || MULTI_HIT_FOES.has(base)) hasMultiHitFoes = true;
      if (JUNK_MAKER_FOES.has(rawId) || JUNK_MAKER_FOES.has(base)) hasJunkMakers = true;
      if (SWARM_OR_ADDS_FOES.has(rawId) || SWARM_OR_ADDS_FOES.has(base)) hasSwarmOrBossAdds = true;
      if (rawId === 'painter') hasPainter = true;
      if (rawId === 'madindie') hasMadIndie = true;
      if (rawId === 'viberust') hasViberust = true;
      if (rawId === 'agent') hasAgent = true;
      if (rawId === 'ultraman') hasUltra = true;
      if (rawId === 'indie') hasIndie = true;
      if (rawId === 'clawd' || rawId === 'chief' || rawId === 'hotlist' || rawId === 'expert') hasCh3DebunkBoss = true;
      if (rawId === 'spcx') hasCh3Spcx = true;
      if (CH4_UI_FOES.has(rawId)) hasCh4Ui = true;
      if (CH4_GYRO_FOES.has(rawId)) hasCh4Gyro = true;
      if (CH4_MINION_FOES.has(rawId)) hasCh4Minions = true;
      if (CH4_SOFT_JUNK_FOES.has(rawId)) hasCh4SoftJunk = true;
      if (START_SHELL_FOES.has(base)) hasCh4StartShell = true;
      if (CH4_BLOCK_OR_SHELL_FOES.has(rawId)) hasCh4BlockOrShell = true;
    }
  }

  // Fallback expectations when map foes array isn't populated (e.g., V15 side modes, unit tests, or mode transitions)
  if (isRush) {
    aliveBossCount = 1;
    hasDodge = true;
    hasThorns = true;
    hasShell = true;
    hasClone = true;
    hasGradient = true;
    hasDeadlock = true;
    hasCite = true;
    hasLoopAgent = true;
    hasMultiHitFoes = true;
    hasJunkMakers = true;
    hasWeakMakers = true;
    hasSwarmOrBossAdds = true;
    hasCh3FakeMakers = true;
    hasCh3DebunkBoss = true;
    hasCh3Spcx = true;
  } else if (isSideAlameda) {
    aliveBossCount = 1;
    hasSwarmOrBossAdds = true;
    hasCh3FakeMakers = false;
  } else if (!aliveFoes.length) {
    if (isDark) {
      hasZombies = true;
      hasShell = true;
      hasMultiHitFoes = true;
      hasSwarmOrBossAdds = true;
    } else if (isDarkSlay) {
      hasMultiHitFoes = true;
      hasSwarmOrBossAdds = true;
    } else if (isCh3) {
      hasCh3FakeMakers = true;
      hasCh3DebunkBoss = true;
      hasMultiHitFoes = true;
      hasSwarmOrBossAdds = true;
      hasJunkMakers = true;
    } else if (isCh4) {
      hasShell = true;
      hasMultiHitFoes = true;
      hasSwarmOrBossAdds = true;
      hasJunkMakers = true;
      hasCh4Ui = true;
      hasCh4Gyro = true;
      hasCh4Minions = true;
      hasCh4SoftJunk = true;
      hasCh4StartShell = true;
      hasCh4BlockOrShell = true;
    } else if (isOps) {
      hasShell = true;
      hasMultiHitFoes = true;
      hasWeakMakers = true;
      hasSwarmOrBossAdds = true;
    }
  }

  const deckSize = deck.length;
  const earlyGame = isSideAlameda
    ? false
    : isRush
      ? rushRound <= 2
      : isLoop || (aliveBossCount >= 2 && beatenCount <= 4) || (!aliveFoes.length && beatenCount <= 3);
  const hasTab = isCh2 && (relics.has('copilot') || relics.has('deepseek'));
  const hasDeepSeek = isCh2 && relics.has('deepseek');

  // Live runtime probe for `clone` <-> `clone` (and `fork_fork` -> `clone`) infinite loop legality:
  // auto-disables cleanly if a future game update (or V14/V15 Production Mode `prod_clone`) patches `pickOf`, adds `exhaust`, or removes 0-cost `clone+`!
  const isProdBalanceMode = Boolean(
    run?.mode === 'prod' && !run.old && !run.hard && !run.dark && !run.ops && !run.loop && (!run.cls || !!run.main) && CARDS?.prod_clone
  );
  const cloneDef = isProdBalanceMode ? CARDS.prod_clone : CARDS?.clone;
  const cloneIdProbe = cloneDef?.id || 'clone';
  const cloneLoopLegal = Boolean(
    cloneDef &&
    cloneDef.pick &&
    !cloneDef.kw?.includes('exhaust') &&
    !cloneDef.kw?.includes('move') &&
    (cloneDef.cost === 0 || cloneDef.up?.cost === 0) &&
    (typeof cloneDef.pickOf !== 'function' || (() => {
      try { return Boolean(cloneDef.pickOf({ id: cloneIdProbe, up: true, temp: false })); } catch { return false; }
    })())
  );
  const forkDef = isProdBalanceMode && CARDS?.prod_fork_fork ? CARDS.prod_fork_fork : CARDS?.fork_fork;
  const forkIdProbe = forkDef?.id || 'fork_fork';
  const forkCloneLegal = Boolean(
    cloneLoopLegal &&
    forkDef &&
    forkDef.pick &&
    !forkDef.kw?.includes('exhaust') &&
    !forkDef.kw?.includes('move') &&
    (typeof forkDef.pickOf !== 'function' || (() => {
      try { return Boolean(forkDef.pickOf({ id: cloneIdProbe, up: false, temp: false })); } catch { return false; }
    })()) &&
    (typeof cloneDef.pickOf !== 'function' || (() => {
      try { return Boolean(cloneDef.pickOf({ id: forkIdProbe, up: true, temp: false })); } catch { return false; }
    })())
  );
  const hasCloneLoopEngine = Boolean(
    cloneLoopLegal && (cloneCount >= 2 || (cloneCount >= 1 && forkForkCount >= 1 && forkCloneLegal))
  );
  const hasXCostFinisher = xCostFinishers > 0;
  const hasCloneLoopPayoff = Boolean(
    relics.has('gpl') ||
    relics.has('thermal') ||
    idCounts.has('d_effect') ||
    idCounts.has('drop') ||
    idCounts.has('raii') ||
    idCounts.has('fork_army') ||
    idCounts.has('t_zero') ||
    (hasXCostFinisher && zeroEnergyCards >= 1)
  );
  const hasEnergyCycleEngine = Boolean(
    (energies >= 2 && draws >= 2) ||
    (zeroEnergyCards >= 1 && strongDrawEngines >= 2) ||
    (hasCloneLoopEngine && (zeroEnergyCards >= 1 || relics.has('thermal')))
  );

  return {
    run,
    deckSize,
    idCounts,
    relics,
    hp,
    maxHp,
    hpPct,
    gold,
    darkLight,
    beatenCount,
    earlyGame,
    isCh2,
    isCh3,
    isCh4,
    isOps,
    isRush,
    isSideAlameda,
    isRealtimeMode,
    hasAutoLever,
    hasSelfFake,
    rushRound,
    isDark,
    isDarkRaw: Boolean(run?.dark?.raw),
    isDarkSlay,
    isHard,
    isLoop,
    loopDepth,
    loopRule,
    hasTab,
    hasDeepSeek,
    isCoop: isOnlineMode(S),
    playerClass: run?.cls || '',
    infLight: isCheatEnabled(H, S, 'infLight'),
    noJunk: isCheatEnabled(H, S, 'noJunk'),
    godMode: isCheatEnabled(H, S, 'godMode'),
    // Deck counts
    attacks,
    blocks,
    draws,
    energies,
    aoes,
    vulns,
    weaks,
    heals,
    strips,
    sures,
    powers,
    junks,
    wearCards,
    nonWearAttacks,
    nonWearBlocks,
    zeroCost,
    highCost,
    multiHits,
    bigSingleHits,
    riir,
    benchCount,
    unsafe,
    move,
    borrow,
    exhaust,
    hand,
    fork,
    inject,
    confuseSources,
    tab,
    short,
    ds2CostAttacks,
    bloodBugs,
    cloneCount,
    cloneUpCount,
    forkForkCount,
    xCostFinishers,
    hasXCostFinisher,
    zeroEnergyCards,
    strongDrawEngines,
    hasEnergyCycleEngine,
    cloneLoopLegal,
    forkCloneLegal,
    hasCloneLoopEngine,
    hasCloneLoopPayoff,
    checkCards,
    debunks,
    leverCards,
    stakeCards,
    poolCards,
    liqSources,
    opsKill,
    opsBlood,
    opsShade,
    opsSelfDmg,
    opsCheapAtks,
    hasCh3FakeMakers,
    hasCh3DebunkBoss,
    hasCh3Spcx,
    hasCh4Ui,
    hasCh4Gyro,
    hasCh4Minions,
    hasCh4SoftJunk,
    hasCh4StartShell,
    hasCh4BlockOrShell,
    // Map threats
    aliveFoePacks,
    aliveBossCount,
    mapEnemyKinds,
    hasDodge,
    hasThorns,
    hasShell,
    hasClone,
    hasGradient,
    hasDeadlock,
    hasCite,
    hasLoopAgent,
    hasMultiHitFoes,
    hasJunkMakers,
    hasWeakMakers,
    hasSwarmOrBossAdds,
    hasZombies,
    hasPainter,
    hasMadIndie,
    hasViberust,
    hasAgent,
    hasUltra,
    hasIndie,
  };
}
