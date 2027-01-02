// Dedicated V19 Tower Defense ("保卫伺服器" / `side: 'tower'`) AGI Advisor.
// Purely read-only and 100% Online Co-op safe: scores TD PickCard, PickRelic, Vending, Drinks, Upgrade, and Remove.

import { isOnlineMode, isCheatEnabled } from '../online.js';
import { clamp, getCardSkipThreshold } from './shared.js';

const formatTag = (reasons, fallback) => (reasons.length ? reasons.join(' · ') : fallback);

// Base power ratings for all 83 Tower Defense cards (`kI`) on an ~25..95 scale before role/wave/deck context.
const TD_CARD_BASE = {
  // Permanent / wave-long snowballs & turret engines (S-tier)
  td_compound: 90, // +1/+2 permanent attack dmg every 10 kills forever
  td_link: 88,     // Every attack fires nearby turrets immediately
  td_fire: 88,     // Global turret 2x/2.5x volley
  pr_holy: 88,     // Nearest turret 3x fire rate + 0 ammo for 6s/9s (+1s/lv after)
  td_fund: 84,     // +25/+35 Gold per wave clear
  td_crawler: 84,  // +6/+9 rust & si every 5s
  td_scale: 84,    // +60% turret fire rate in r=6
  pr_bless: 83,    // +50% turret dmg in r=6
  td_inc: 82,      // Permanently grows +1 dmg every cast forever (+1 grow at Lv2+)
  td_salvo: 82,    // Scales +3/+4 per nearby turret
  p_merge: 83,     // +0.3E/s regen power (cost 2->1 at Lv1, +0.1E/s at Lv2+)
  p_deploy: 82,    // Free card every 5/4 plays (cost 1 at Lv2)
  cr_flow: 83,     // +1 energy every 4/3 attacks (cost 1 at Lv2)
  coffee: 80,      // 0E +2/+3 energy (exhausts for wave)
  td_crunch: 80,   // 2x all factory + CI barracks production for 10s/15s
  td_unplug: 81,   // 2.5s/3.5s AoE stun in r=6 (stops bombcarts & bosses)
  td_kill9: 81,    // 16-range boss/bombcart sniper (64/90 dmg)
  td_zeroday: 82,  // 20-range massive sniper (180/250 dmg, 1/wave)

  // Strong class & utility cards (A-tier)
  macro: 78,       // Next 1/2/3+ attacks trigger twice (0E at Lv1)
  cr_hot: 78,      // Resets dash + 50% attack dmg for 6s/9s
  cr_chain: 76,    // 1E 12/17 dmg, refunds 1E on kill
  td_rollback: 77, // Warp to server + block + repeatable server heal (no exhaust!)
  td_refill: 76,   // Global turret ammo refill (0E at Lv1, +block at Lv2+)
  td_clock: 76,    // +0.6E/s for 8s/12s (-4 HP)
  td_drop: 75,     // Instant +40/+60 rust & +20/+30 si (1/wave)
  td_temp: 75,     // Deploys temporary gatling turret (20s/30s, 1.45^up dmg!)
  td_regex: 75,    // 16-range piercing line (34/48 dmg)
  td_scalper: 75,  // 14-range sniper (26/36 dmg) + 8/11 kill bounty
  td_payday: 73,   // 1E 7/10 dmg + 4/6 kill bounty
  td_outsource: 72,// Summons 2/3 allied crabs
  td_fib: 73,      // 2E 22/32 dmg decaying 5-hit burst (~43/62 total, 5x sharp!)
  pr_halo: 77,     // 10s/13s healing & slow sanctuary (hero + buildings)
  pr_raise: 74,    // Rebuilds 2/3 ruined buildings
  pr_merit: 75,    // Permanently growing AoE building heal (+1 grow at Lv2+)
  pr_smite: 76,    // Every non-attack card (skills & powers) hits 3 nearest foes
  pr_gospel: 75,   // AoE RIIR conversion (8/11 stacks)
  pr_pair: 73,     // +50%/+75% ally dmg & +10s ally duration (incl. CI crabs)
  p_lts: 78,       // All buildings regen 2/4 HP/s
  p_rolling: 73,   // 1E AoE 30/50 building heal
  p_limit: 72,     // 1E r=7 slow + next card -1E
  p_patch: 65,     // 1E 8/13 self heal (1/wave)
  tk_share: 77,    // 1E r=5 gives 30/42 building shield (buildings only)
  tk_anchor: 76,   // Stand still -> 25%/35% DR (soft cap 75% at Lv9) + 2 block/s
  tk_mirror: 77,   // Buildings in r=3 reflect 8/12 dmg
  tk_standby: 74,  // Auto-revive 50%/75% HP once per wave (soft cap 100% at Lv4)
  tk_taunt: 73,    // 1E 10/14 block + r=7 taunt 5s/6s
  tk_slam: 74,     // 2E r=3 AoE + block-scaling nuke (halves current block)
  tk_push: 71,     // 1E fan + 2-tile knockback
  tk_wall: 69,     // 1E temporary 3/5 cabinet walls (1.3^up HP!)
  t_plate: 75,     // 1E +5/+8 block every 5s
  t_zero: 74,      // 2E block gain triggers 6/9 dmg bolt
  t_spike: 72,     // 1E reflect 4/7 dmg when hit
  t_double: 72,    // Double current block (0E at Lv1, +5/12/21 base block before 2x at Lv2+!)
  t_full: 71,      // 2E r=2 blast + 6 block
  t_rock: 68,      // 2E 18/24 block
  t_breaker: 69,   // 1E 7/10 block + r=3 slow
  t_retry: 66,     // 1E 2-hit + 4 block (2x sharp!)
  deprecated: 71,  // 1E vuln 5s/8s (+50% dmg taken — huge on bosses!)
  fearless: 70,    // 2E fan AoE (9/13)
  drop: 70,        // 2E blast (14/20)
  mut_borrow: 70,  // 2E r=2 round AoE (15/21)
  asm: 69,         // 2E 38/50 blast (-6 HP)
  turbofish: 68,   // 1E piercing line (7/10)
  rawptr: 67,      // 0E piercing line (10/14, -2 HP)
  unsafe_block: 66,// 1E 18/25 (-3 HP)
  double_free: 67, // 1E 2x9/12 (-2 HP, 2x sharp!)
  iter: 66,        // 1E 3x3/4x3 burst (3x-4x sharp!)
  ub: 64,          // 1E 1-34 / 12-40 random
  gc: 66,          // 1E r=3 round AoE (7/10)
  op_fan: 65,      // 1E fan AoE (5/7)
  clippy: 66,      // 1E 6/9 block + r=4 slow
  matching: 65,    // 1E 5+5 block near foes
  boxed: 64,       // 2E 14/19 block
  bench: 63,       // RIIR multiplier payoff (overwrites sharp -> 0x td_compound)
  tweet: 62,       // Single-target RIIR conversion (6/9)
  unwrap: 60,      // 0E 8/12 (25% self-dmg risk)
  move_heavy: 61,  // 1E 20/28 (1/wave)
  td_gold: 60,     // 1E 45/62 dmg (costs 12 Gold per cast!)
  cargo_run: 62,   // 1E 5/8 + next card -1E (effective 0E attack trigger; NOT a TD starter!)
  fact: 58,        // 1E 7/10 + 4s weak (NOT a TD starter!)
  println: 42,     // Basic starter attack
  borrowck: 44,    // Basic starter block
  td_wipe: 40,     // Destroys your own nearest building for AoE blast (wastes keyboard!)
};

const TD_BASIC_STARTERS = new Set(['println', 'borrowck']);
const TD_TURRET_CARDS = new Set(['td_link', 'td_fire', 'td_scale', 'td_salvo', 'td_refill', 'pr_bless', 'pr_holy']);
const TD_REFRESH_BUFFS = new Set(['td_clock', 'td_crunch', 'td_scale', 'pr_bless', 'pr_holy', 'cr_hot', 'tk_share', 'tk_taunt', 'td_refill']);
const TD_ECON_CARDS = new Set(['td_fund', 'td_crawler', 'td_crunch', 'td_drop', 'td_payday', 'td_scalper']);
const TD_SNIPER_CARDS = new Set(['td_kill9', 'td_zeroday', 'td_scalper', 'td_regex']);
const TD_ALLY_CARDS = new Set(['td_outsource', 'pr_gospel', 'tweet']);
const TD_PERM_SCALERS = new Set(['td_compound', 'td_inc', 'pr_merit', 'td_fund', 'td_crawler', 'td_link']);
const TD_TEAM_RELICS = new Set(['rgb', 'thermal', 'firewall', 'backup', 'cooler', 'bucket']);
const TD_HEAVY_TURRETS = new Set(['silo', 'railgun', 'laser', 'crane']);
const TD_FACTORY_KINDS = new Set(['drill', 'bigdrill', 'rig', 'saw', 'compiler', 'fab', 'cluster', 'euv', 'mint', 'train', 'ci']);
const TD_BUILD_SUPPORT_CARDS = new Set(['p_lts', 'p_rolling', 'pr_merit', 'pr_halo', 'tk_share', 'tk_mirror']);
const TD_HP_COST_CARDS = { asm: 6, td_clock: 4, unsafe_block: 3, double_free: 2, rawptr: 2, unwrap: 1 };
const TD_EXP_SCALE_IDS = new Set([
  'td_zeroday', 'td_kill9', 'td_salvo', 'td_regex', 'td_scalper', 'td_fib', 'td_rollback', 'td_drop',
  'cr_chain', 'p_rolling', 'tk_share', 'tk_slam', 't_rock', 't_full', 'asm', 'drop', 'mut_borrow',
  'fearless', 'unsafe_block', 'double_free', 'rawptr', 'turbofish', 'pr_gospel', 'td_gold',
]);

// Base ratings for all 20 Tower Defense relics (`BI` / `aL.packs`)
const TD_RELIC_BASE = {
  cooler: 91,    // +15% turret fire rate
  bucket: 89,    // +1 turret / fan / camera range
  thermal: 87,   // +20% factory + CI barracks production speed
  psu: 87,       // +1 max energy & +0.2E/s regen
  bonus: 85,     // +30% kill gold gain (multiplicative with lemon!)
  ssd: 84,       // 2x card draw speed (0.35s -> 0.175s, near 0.16s GCD floor)
  dongle: 83,    // +1 hand size
  rgb: 81,       // +30% building HP
  monitor: 80,   // +1 card pick per wave
  firewall: 79,  // -20% server damage
  backup: 78,    // Server cheat-death (30% HP once)
  keyboard: 76,  // Every 6th attack 2x dmg
  lambda: 75,    // Every 3rd non-attack (skill/power) +1E
  plush: 67,     // +20 max HP
  gitignore: 66, // Negate 1st hit each wave
  headphone: 64, // +12 wave-start block (also shields Tank's nearby buildings)
  weekly: 60,    // Wave-start full energy + 2 (only +2 overflow once per wave)
  intern: 48,    // 12 dmg / 5s (falls off hard)
  chair: 40,     // -3s respawn timer
  coredump: 34,  // 60 dmg on death
};

// Base ratings for all 6 Tower Defense drinks (`ZI` / `aL.perks`)
const TD_DRINK_BASE = {
  volt: 86,     // +10% energy regen (universal #1 engine)
  lemon: 81,    // +10% kill gold (multiplicative with bonus; huge early & Co-op)
  espresso: 76, // +15% draw speed (strong early, near-useless with ssd)
  soda: 76,     // +12% attack card dmg (S-tier on crab)
  goji: 66,     // +15 max HP & heal
  herbal: 64,   // +0.5 HP/s regen
};

function getLiveTdState(S) {
  if (S?.TOWER?.now?.s) return S.TOWER.now.s;
  if (S?.STATE?.run?.side === 'tower' && S?.STATE?.wv?.s) return S.STATE.wv.s;
  return null;
}

function getActiveModalTowerRun(S) {
  if (!Array.isArray(S?.MODALS)) return null;
  for (let i = S.MODALS.length - 1; i >= 0; i--) {
    const p = S.MODALS[i]?.props;
    if (p?.run && (p.stock || p.run.side === 'tower')) return p.run;
  }
  return null;
}

function getEffectiveCardCost(stat, def, up = 0) {
  if (!stat) return def?.cost ?? 1;
  let c = up > 0 && stat.up?.cost != null ? stat.up.cost : (stat.cost ?? 1);
  if (up >= 2 && stat.lv?.cost) c = Math.max(0, c + stat.lv.cost * (up - 1));
  return c;
}

function detectTowerRole(S, deck, td) {
  const liveRole = td?.p?.role;
  if (liveRole === 'crab' || liveRole === 'tank' || liveRole === 'priest') return liveRole;
  const seatCls = S?.ONLINE_STATE?.room?.seats?.[S?.ONLINE_STATE?.me]?.cls;
  if (seatCls === 'tank' || seatCls === 'priest') return seatCls;
  if (seatCls === 'ferris' || seatCls === 'crab') return 'crab';
  let cr = 0;
  let tk = 0;
  let pr = 0;
  for (const c of deck || []) {
    if (!c?.id) continue;
    if (c.id.startsWith('cr_')) cr++;
    else if (c.id.startsWith('tk_') || c.id.startsWith('t_')) tk++;
    else if (c.id.startsWith('pr_') || c.id.startsWith('p_')) pr++;
  }
  if (tk > cr && tk >= pr && tk > 0) return 'tank';
  if (pr > cr && pr > tk && pr > 0) return 'priest';
  return 'crab';
}

export function analyzeTowerProfile(H, S) {
  const { CARDS, STATE, TD_CARD_STATS, TD_BUILDS } = S || {};
  const td = getLiveTdState(S);
  const run = getActiveModalTowerRun(S) || STATE?.run || {};
  const deck = Array.isArray(run.deck) ? run.deck : [];
  const relics = new Set(run.relics || []);
  const teamSharedRelics = new Set();
  for (const r of relics) {
    if (TD_TEAM_RELICS.has(r)) teamSharedRelics.add(r);
  }
  if (Array.isArray(td?.all)) {
    for (const mate of td.all) {
      for (const r of mate?.packs || []) {
        if (TD_TEAM_RELICS.has(r)) teamSharedRelics.add(r);
      }
    }
  }
  const role = detectTowerRole(S, deck, td);
  const wave = Math.max(1, Number(run.wave ?? td?.n ?? 1) || 1);
  const gold = Math.max(0, Number(run.gold ?? td?.gold ?? 0) || 0);
  const hp = Math.max(0, Number(run.hp ?? td?.p?.hp ?? 78) || 0);
  const maxHp = Math.max(1, Number(run.maxHp ?? td?.p?.max ?? 78) || 1);
  const hpPct = hp / maxHp;
  const homeHpPct = td?.home?.max ? (td.home.hp ?? td.home.max) / td.home.max : 1;
  const lemonSips = Math.max(0, Number(td?.p?.sips?.lemon ?? 0) || 0);

  // Live board telemetry (works in BOTH Solo TD via `TOWER.now.s` AND Online Co-op TD via `STATE.wv.s`!)
  const hasBoardState = Boolean(td && Array.isArray(td.builds));
  let turretCount = 0;
  let ammoTurretCount = 0;
  let heavyTurretCount = 0;
  let factoryCount = 0;
  let ciCount = 0;
  let buildCount = 0;
  let damagedBuilds = 0;
  let hasDock = false;
  let hasFanOrCam = false;
  if (hasBoardState) {
    for (const b of td.builds) {
      if (!b || b.life) continue;
      buildCount++;
      if (b.max > 0 && b.hp < b.max * 0.85) damagedBuilds++;
      if (b.kind === 'dock') hasDock = true;
      if (b.kind === 'ci') ciCount++;
      if (b.kind === 'fan' || b.kind === 'camera') hasFanOrCam = true;
      if (TD_FACTORY_KINDS.has(b.kind)) factoryCount++;
      if (TD_HEAVY_TURRETS.has(b.kind)) heavyTurretCount++;
      const bDef = TD_BUILDS?.[b.kind];
      const isTurret = bDef
        ? Boolean(bDef.hit && !bDef.trap)
        : ['printer', 'gatling', 'torch', 'coil', 'rocket', 'crane', 'laser', 'water', 'railgun', 'silo'].includes(b.kind);
      const usesAmmo = bDef
        ? Boolean(bDef.ammo)
        : ['printer', 'gatling', 'torch', 'rocket', 'crane'].includes(b.kind);
      if (isTurret) turretCount++;
      if (usesAmmo) ammoTurretCount++;
    }
  }
  const ruinsCount = Array.isArray(td?.ruins) ? td.ruins.length : 0;
  const bareRun = Boolean(hasBoardState && td.guns === false && turretCount === 0 && wave >= 3);

  const idCounts = new Map();
  let attacks = 0;
  let skills = 0;
  let powers = 0;
  let blockCards = 0;
  let riirCards = 0;
  let allyCards = 0;
  let turretCards = 0;
  let econCards = 0;
  let energyCards = 0;
  let snipers = 0;
  let basicCount = 0;
  let flowLv1Plus = false;

  for (const c of deck) {
    if (!c?.id) continue;
    idCounts.set(c.id, (idCounts.get(c.id) || 0) + 1);
    const stat = TD_CARD_STATS?.[c.id];
    const def = CARDS?.[c.id];
    if (c.id === 'cr_flow' && (+c.up || 0) >= 1) flowLv1Plus = true;
    if (TD_BASIC_STARTERS.has(c.id)) basicCount++;
    if (stat?.power || def?.type === 'power') powers++;
    else if (def?.type === 'attack' || stat?.way || stat?.hit) attacks++;
    else skills++;
    // Player-only block sources (`tk_share` `cover` shields buildings only; `t_double` never self-counts!)
    if (stat?.block || c.id === 't_plate' || c.id === 'tk_anchor') blockCards++;
    if (stat?.riir || c.id === 'pr_gospel' || c.id === 'tweet') riirCards++;
    if (TD_ALLY_CARDS.has(c.id)) allyCards++;
    if (TD_TURRET_CARDS.has(c.id)) turretCards++;
    if (TD_ECON_CARDS.has(c.id)) econCards++;
    if (stat?.en || stat?.over || c.id === 'p_merge' || c.id === 'p_deploy' || c.id === 'cr_flow' || c.id === 'cr_chain') energyCards++;
    if (TD_SNIPER_CARDS.has(c.id)) snipers++;
  }

  return {
    inTower: true,
    role,
    wave,
    earlyWave: wave <= 6,
    midWave: wave > 6 && wave <= 18,
    lateWave: wave > 18,
    gold,
    hp,
    maxHp,
    hpPct,
    homeHpPct,
    lemonSips,
    deckSize: deck.length,
    deck,
    idCounts,
    relics,
    teamSharedRelics,
    hasBoardState,
    turretCount,
    ammoTurretCount,
    heavyTurretCount,
    factoryCount,
    ciCount,
    buildCount,
    damagedBuilds,
    ruinsCount,
    hasDock,
    hasFanOrCam,
    bareRun,
    attacks,
    skills,
    powers,
    nonAttackCount: skills + powers,
    blockCards,
    riirCards,
    allyCards,
    allySources: allyCards + ciCount,
    turretCards,
    econCards,
    energyCards,
    snipers,
    basicCount,
    flowLv1Plus,
    hasCompound: (idCounts.get('td_compound') || 0) > 0,
    hasSmite: (idCounts.get('pr_smite') || 0) > 0,
    hasTZero: (idCounts.get('t_zero') || 0) > 0,
    hasTdLink: (idCounts.get('td_link') || 0) > 0,
    isCoop: isOnlineMode(S),
    godMode: isCheatEnabled(H, S, 'godMode'),
    infEnergy: isCheatEnabled(H, S, 'infEnergy'),
  };
}

export function scoreTowerCardPick(item, profile, S, opts = {}) {
  const id = typeof item === 'string' ? item : item?.id;
  const up = typeof item === 'object' ? (+item.up || 0) : 0;
  const price = opts.price ?? item?.price ?? 0;
  const poor = Boolean(opts.poor ?? item?.poor ?? (price > 0 && profile.gold < price));
  const affordable = !poor && (price <= 0 || profile.gold >= price);
  const owned = profile.idCounts.get(id) || 0;
  const stat = S?.TD_CARD_STATS?.[id];
  const def = S?.CARDS?.[id];
  const effCost = getEffectiveCardCost(stat, def, up);
  const isNonWay = stat ? !stat.way : def?.type !== 'attack';

  let score = TD_CARD_BASE[id] ?? (def?.rarity === 'legendary' ? 80 : def?.rarity === 'epic' ? 74 : def?.rarity === 'rare' ? 68 : 56);
  const reasons = [];
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  if (up > 0) add(Math.min(18, up * 7), `Lv+${up}`);

  // Wave phase & live board scaling
  if (id === 'td_compound') {
    if (profile.earlyWave) add(12, 'Endless Scale');
    else if (profile.midWave) add(6, 'Perm Attack');
    else add(-4, 'Late Ramp');
  } else if (id === 'td_fund' || id === 'td_crawler' || id === 'td_crunch' || id === 'td_drop') {
    if (profile.earlyWave) add(10, 'Early Econ');
    else if (profile.lateWave && id === 'td_drop') add(-12, 'Falls Off');
    else if (profile.lateWave) add(-4, 'Late Econ');
  } else if (id === 'td_inc' || id === 'pr_merit') {
    if (profile.earlyWave) add(10, 'Perm Growth');
    else if (profile.lateWave) add(-6, 'Late Ramp');
  } else if (id === 'td_fire' || id === 'pr_holy' || id === 'td_scale' || id === 'pr_bless' || id === 'td_salvo' || id === 'td_link') {
    if (profile.hasBoardState && profile.turretCount === 0 && (profile.bareRun || profile.wave >= 3)) {
      add(-20, 'No Turrets');
    } else if (id === 'pr_holy' && profile.heavyTurretCount >= 1) {
      add(12, '3x Heavy Gun');
    } else if (profile.turretCount >= 5) {
      add(10, 'Turret Army');
    } else if (profile.lateWave) {
      add(10, 'Turret Carry');
    } else if (profile.midWave) {
      add(6, 'Turret Scale');
    }
  } else if (id === 'td_refill') {
    if (profile.hasBoardState && profile.ammoTurretCount === 0) add(-26, 'No Ammo Guns');
    else if (profile.ammoTurretCount >= 4) add(10, 'Ammo Refill');
  } else if (id === 'pr_raise') {
    if (profile.ruinsCount >= 2) add(14, 'Fix Ruins');
    else if (profile.hasBoardState && profile.ruinsCount === 0 && (profile.godMode || profile.hasDock)) add(-16, 'No Ruins');
  } else if (id === 'td_unplug' || id === 'td_kill9' || id === 'td_zeroday') {
    if (profile.wave >= 10) add(8, 'Boss/Bomb Counter');
    else if (profile.snipers === 0) add(4, 'Long Range');
  } else if (id === 'td_rollback') {
    if (profile.godMode) add(-10, 'God Mode');
    else if (profile.homeHpPct < 0.75) add(16, 'Heal Server');
    else if (profile.homeHpPct < 0.92) add(8, 'Server Heal');
  } else if (id === 'td_wipe') {
    add(-18, 'Breaks Building');
  } else if (id === 'td_gold') {
    if (profile.gold < 80) add(-16, 'Costs Gold');
  }

  // Role synergies
  if (profile.role === 'crab') {
    if (id === 'cr_flow' || id === 'cr_hot' || id === 'cr_chain' || id === 'macro' || id === 'td_compound') {
      add(8, 'Crab DPS');
    } else if (id === 'td_link' && profile.attacks >= 3) {
      add(10, 'Attack -> Turrets');
    }
  } else if (profile.role === 'tank') {
    // Tank passive shields all buildings in r=3 with 50% slower decay!
    if (id === 'tk_share' || id === 'tk_mirror' || id === 'tk_anchor' || id === 't_plate' || id === 't_zero' || id === 't_double' || id === 'tk_slam') {
      add(8, 'Tank Synergy');
    } else if (!profile.godMode && (id === 't_rock' || id === 't_breaker' || id === 'tk_taunt')) {
      add(5, 'Build Shield');
    }
    if (id === 't_double' && up < 2 && profile.blockCards === 0) add(-18, 'No Block');
    if (id === 'tk_slam' && profile.blockCards < 2) add(-10, 'Low Block');
  } else if (profile.role === 'priest') {
    if (id === 'pr_holy' || id === 'pr_bless' || id === 'pr_halo' || id === 'pr_smite' || id === 'p_lts' || id === 'p_merge' || id === 'p_deploy' || id === 'td_scale' || id === 'td_fire') {
      add(8, 'Priest Support');
    }
    if (id === 'pr_pair' && profile.allySources === 0) add(-16, 'No Allies');
  }

  if (id === 'td_crunch' && profile.hasBoardState) {
    if (profile.factoryCount >= 4) add(10, 'Big Factory');
    else if (profile.factoryCount === 0 && profile.wave >= 3) add(-14, 'No Factory');
  }
  if (TD_BUILD_SUPPORT_CARDS.has(id) && profile.hasBoardState && !profile.godMode) {
    if (profile.damagedBuilds >= 2) add(10, 'Heal Builds');
  }

  // Cross-card & relic synergies
  if (id === 'bench') {
    if (profile.riirCards >= 2) add(14, 'RIIR Payoff');
    else if (profile.riirCards === 0) add(-28, 'No RIIR');
  }
  if (id === 'pr_pair') {
    if (profile.allySources >= 2) add(10, profile.ciCount >= 1 ? 'CI + Allies' : 'Ally Boost');
    else if (profile.ciCount >= 1) add(8, 'CI Barracks');
    else if (profile.role !== 'priest' && profile.allySources === 0) add(-16, 'No Allies');
  }
  if (id === 't_double' && up < 2 && profile.role !== 'tank' && profile.blockCards === 0) {
    add(-18, 'No Block');
  }
  if (id === 'td_link' && profile.attacks >= 4) add(6, 'Fast Triggers');

  // `td_compound` (`sharp`) adds after halving on EVERY hit of multi-hit attacks (5x on `td_fib`, 3-4x on `iter`, 2x on `double_free`/`t_retry`)!
  if (profile.hasCompound) {
    if (id === 'td_fib') add(12, '5x Compound');
    else if (id === 'iter') add(10, 'Multi Compound');
    else if (id === 'double_free' || id === 't_retry') add(6, '2x Compound');
  }
  if (id === 'cargo_run' && (profile.hasTdLink || profile.relics.has('keyboard') || profile.idCounts.has('cr_flow') || profile.idCounts.has('p_deploy'))) {
    add(7, '0E Trigger');
  }

  // `keyboard`: `td_wipe` (`way: 'wreck'`) increments `n.atk++` WITHOUT applying 2x multiplier -> wastes proc!
  if (profile.relics.has('keyboard')) {
    if (id === 'td_wipe') add(-6, 'Wastes 2x');
    else if ((def?.type === 'attack' || (stat?.way && stat.way !== 'wreck') || stat?.hit) && effCost <= 1) {
      add(5, 'Keyboard Fuel');
    }
  }
  // `lambda` & `pr_smite` trigger on ALL non-`way` cards (skills AND powers!)
  if (profile.relics.has('lambda') && isNonWay) {
    add(5, 'Lambda Fuel');
  }
  if (profile.hasSmite && isNonWay && effCost <= 1 && id !== 'pr_smite') {
    add(5, 'Smite Fuel');
  }
  if (profile.hasTZero && (stat?.block || id === 't_plate' || id === 'tk_anchor') && id !== 't_zero') {
    add(5, 'Zero-Cost Bolt');
  }

  // Self-damage HP-cost awareness (especially Priest 66 max HP or low current HP)
  const hpCost = TD_HP_COST_CARDS[id] || 0;
  if (hpCost > 0) {
    if (profile.godMode) {
      if (hpCost >= 3 && !(profile.infEnergy && id === 'td_clock')) add(6, 'No HP Cost');
    } else if (profile.hpPct < 0.55) {
      add(-Math.min(16, hpCost * 3), 'Low HP Risk');
    } else if (profile.maxHp <= 68 && hpCost >= 3) {
      add(-6, 'Low Max HP');
    }
  }

  // Power stacking caps & refresh-only (`Math.max`) duplicate diminishing returns
  const flowCapped = (profile.flowLv1Plus && owned >= 2) || owned >= 3;
  if (id === 'cr_flow' && flowCapped) add(-28, 'Flow Capped');
  else if (id === 'cr_flow' && owned === 1 && !profile.flowLv1Plus) add(-6, '2nd Flow');
  else if (id === 'p_deploy' && owned >= 2) add(-28, 'Deploy Capped');
  else if (id === 'tk_anchor' && owned >= 3) add(-22, 'DR Capped');
  else if (id === 'tk_standby' && owned >= 1) add(-26, 'Once/Wave');
  else if (TD_REFRESH_BUFFS.has(id) && owned >= 2) add(-12 * Math.min(3, owned - 1), 'No Stack');
  else if (owned >= 2 && !TD_PERM_SCALERS.has(id) && !TD_TURRET_CARDS.has(id) && id !== 'coffee') {
    add(-8 * Math.min(3, owned - 1), 'Duplicate');
  }

  // Cheat awareness
  if (profile.godMode && (id === 'p_patch' || id === 'tk_standby' || id === 'tk_anchor' || id === 'borrowck' || id === 'boxed' || id === 't_rock')) {
    add(-18, 'God Mode');
  }
  if (profile.infEnergy && (id === 'coffee' || id === 'p_merge' || id === 'p_deploy' || id === 'cr_flow' || id === 'td_clock')) {
    add(-20, 'Inf Energy');
  }

  // Deck bloat discipline (real-time 5-card hand cycles faster with lean 10-16 card decks)
  if (profile.deckSize >= 18 && !stat?.power && !stat?.ex && score < 72) {
    add(-Math.min(14, (profile.deckSize - 16) * 2), 'Thick Deck');
  }

  // Shop price efficiency
  if (price > 0) {
    if (!affordable) add(-25, 'No Gold');
    else if (price <= 45) add(5, 'Good Value');
    else if (price >= 110 && score < 78) add(-8, 'Pricey');
  }

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'card',
    score: finalScore,
    _raw: raw,
    affordable,
    reasons: topReasons,
    tag: formatTag(topReasons, finalScore >= 82 ? 'TD Carry' : finalScore >= 68 ? 'Solid' : 'Skip'),
  };
}

export function scoreTowerRelic(item, profile, opts = {}) {
  const id = typeof item === 'string' ? item : item?.id;
  const price = opts.price ?? item?.price ?? 0;
  const poor = Boolean(opts.poor ?? item?.poor ?? (price > 0 && profile.gold < price));
  const affordable = !poor && (price <= 0 || profile.gold >= price);

  let score = TD_RELIC_BASE[id] ?? 60;
  const reasons = [];
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  if (id === 'cooler') {
    if (profile.hasBoardState && profile.turretCount === 0 && (profile.bareRun || profile.wave >= 3)) {
      add(-26, 'No Turrets');
    } else {
      add(6, 'Turret DPS');
    }
  }
  if (id === 'bucket') {
    if (profile.hasBoardState && profile.turretCount === 0 && (profile.bareRun || profile.wave >= 3)) {
      add(profile.hasFanOrCam ? -12 : -24, 'No Turrets');
    } else {
      add(5, 'Turret Range');
    }
  }
  if (id === 'thermal') add(profile.earlyWave ? 8 : 3, 'Factory Speed');
  if (id === 'ssd') add(5, '2x Draw Speed');
  if (id === 'psu') add(profile.infEnergy ? -28 : 5, profile.infEnergy ? 'Inf Energy' : '+1E & Regen');
  if (id === 'bonus') {
    if (profile.earlyWave) add(10, '+30% Kill Gold');
    else if (profile.midWave) add(5, '+30% Kill Gold');
    else add(-4, 'Late Gold');
    if (profile.isCoop && !profile.lateWave) add(6, 'Co-op Gold');
    if (profile.lemonSips > 0 && !profile.lateWave) add(5, 'xLemon Mult');
  }
  if (id === 'monitor') {
    if (profile.earlyWave) add(8, '+1 Card Pick');
    else if (profile.lateWave) add(-8, 'Late Draft');
  }
  if (id === 'keyboard') {
    if (profile.role === 'crab' || profile.attacks >= 5) add(10, '2x Attack');
    else if (profile.role === 'priest' && profile.attacks <= 2) add(-12, 'Low Attacks');
  }
  if (id === 'lambda') {
    if (profile.infEnergy) add(-25, 'Inf Energy');
    else if (profile.role === 'priest' || profile.role === 'tank' || profile.nonAttackCount >= 5) add(10, 'Skill -> Energy');
    else if (profile.nonAttackCount <= 2) add(-8, 'Few Skills');
  }
  if (id === 'weekly' && profile.infEnergy) add(-24, 'Inf Energy');
  if (id === 'firewall' || id === 'backup' || id === 'rgb') {
    if (profile.godMode) add(-24, 'God Mode');
    else if (profile.lateWave) add(6, 'Server Safety');
  }
  if (id === 'headphone' || id === 'gitignore' || id === 'plush' || id === 'chair' || id === 'coredump') {
    if (profile.godMode) add(-26, 'God Mode');
    else if (id === 'headphone' && profile.role === 'tank') add(8, 'Tank Block');
    else if ((id === 'chair' || id === 'coredump') && profile.hpPct > 0.7) add(-8, 'Death-Only');
  }
  if (id === 'intern' && profile.wave >= 8) add(-14, 'Low Flat Dmg');

  // Co-op shared relics buff the ENTIRE team's turrets/factory/server — unless ALREADY owned by self/teammate (+60G only!)
  if (profile.teamSharedRelics?.has(id)) {
    if (price > 60) add(-44, 'Owned (+60G Loss)');
    else if (price > 0) add(-26, 'Owned (+60G)');
    else {
      score = Math.min(score, 42);
      reasons.push({ delta: -30, label: 'Owned (+60G)' });
    }
  } else if (profile.isCoop && TD_TEAM_RELICS.has(id) && !profile.godMode) {
    add(6, 'Team Shared');
  }

  // Calibrated to real `J7` TD relic prices (80G-160G)
  if (price > 0) {
    if (!affordable) add(-25, 'No Gold');
    else if (price <= 80 && score >= 62) add(5, 'Good Value');
    else if (price >= 100 && score < 68) add(-Math.min(18, Math.round((price - 80) / 5)), 'Overpriced');
    else if (price >= 130 && score < 78) add(-8, 'Pricey');
  }

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'relic',
    score: finalScore,
    _raw: raw,
    affordable,
    reasons: topReasons,
    tag: formatTag(topReasons, finalScore >= 82 ? 'S-Tier Relic' : finalScore >= 68 ? 'Good Relic' : 'Low Impact'),
  };
}

export function scoreTowerDrink(item, profile) {
  const id = typeof item === 'string' ? item : item?.id;
  const sips = Math.max(0, Number(item?.n ?? 0) || 0);
  const price = Math.max(0, Number(item?.price ?? 0) || 0);
  const poor = Boolean(item?.poor ?? (price > 0 && profile.gold < price));
  const affordable = !poor && (price <= 0 || profile.gold >= price);

  let score = TD_DRINK_BASE[id] ?? 60;
  const reasons = [];
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  if (id === 'volt') {
    if (profile.infEnergy) add(-36, 'Inf Energy');
    else add(6, '+10% E Regen');
  } else if (id === 'espresso') {
    // `ssd` already halves 0.35s refill to 0.175s (near 0.16s cast GCD floor!)
    if (profile.relics.has('ssd')) add(-26, 'SSD Cap');
    else add(6, '+15% Draw');
  } else if (id === 'lemon') {
    if (profile.earlyWave && sips <= 2) add(14, 'Gold Snowball');
    else if (profile.midWave && sips <= 2) add(6, '+10% Kill Gold');
    else if (profile.lateWave) add(-12, 'Late Econ');
    if (profile.relics.has('bonus') && !profile.lateWave) add(6, 'xBonus Mult');
    if (profile.isCoop && !profile.lateWave) add(6, 'Co-op Gold');
  } else if (id === 'soda') {
    if (profile.role === 'crab') add(12, 'Crab DPS');
    else if (profile.attacks >= 5) add(6, '+12% Atk Dmg');
    else if (profile.role === 'priest' && profile.attacks <= 2) add(-14, 'Low Attacks');
    if (profile.hasCompound && profile.attacks >= 4) add(6, 'Compound DPS');
    if (profile.lateWave && profile.role !== 'crab') add(-8, 'Turrets Carry');
  } else if (id === 'goji') {
    if (profile.godMode) add(-32, 'God Mode');
    else if (profile.hpPct < 0.65) add(12, 'Heal +MaxHP');
    else if (profile.role === 'tank') add(6, 'Tank HP');
  } else if (id === 'herbal') {
    if (profile.godMode) add(-32, 'God Mode');
    else if (profile.role === 'priest') add(-10, 'Has Heal');
    else if (profile.hpPct < 0.7) add(8, 'HP Sustain');
  }

  // Escalating 1.4^n price ROI decay calibrated against 30+4nG Vending upgrades & 120G `psu`
  if (sips >= 2) add(-Math.min(28, (sips - 1) * 8), `Bought x${sips}`);
  if (price >= 95) add(-Math.min(22, Math.floor((price - 80) / 15) * 4), 'High Cost');
  if (!affordable) add(-25, 'No Gold');

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'drink',
    score: finalScore,
    _raw: raw,
    affordable,
    reasons: topReasons,
    tag: formatTag(topReasons, finalScore >= 76 ? 'Great Drink' : finalScore >= 58 ? 'Solid' : 'Skip'),
  };
}

export function scoreTowerUpgrade(item, profile, S) {
  const id = typeof item === 'string' ? item : item?.id;
  const up = Math.max(0, Number(item?.up ?? 0) || 0);
  const stat = S?.TD_CARD_STATS?.[id];
  const def = S?.CARDS?.[id];
  const hardCap = stat?.most ?? 99;
  // `PI(e)` clamps `tk_standby` at 100% (Lv4) and `tk_anchor` at 75% (Lv9) -> 0 gain past soft cap!
  const softCap = id === 'tk_standby' ? 4 : id === 'tk_anchor' ? 9 : 99;
  const cap = Math.min(hardCap, softCap);
  if (up >= cap) {
    const lbl = up >= hardCap ? 'Max Level' : 'Cap Reached';
    return { id, kind: 'upgrade', score: 5, _raw: 5, affordable: true, reasons: [lbl], tag: lbl };
  }

  const effCost = getEffectiveCardCost(stat, def, up);
  const baseCard = TD_CARD_BASE[id] ?? 55;
  let score = Math.round(baseCard * 0.78) + 10;
  const reasons = [];
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  // -1 Cost breakpoints (`macro`, `t_double`, `p_merge`, `td_refill` at Lv0->1; `cr_flow`/`p_deploy` at Lv1->2)
  const lv0CostDrop = up === 0 && stat?.up?.cost != null && stat.up.cost < stat.cost;
  const lvNextCostDrop = up >= 1 && (stat?.lv?.cost || 0) < 0 && effCost > 0;
  if (lv0CostDrop || lvNextCostDrop) {
    add(22, '-1 Cost!');
  }

  if (id === 'td_compound') add(16, '+1 Perm/10K');
  else if (id === 'td_fire') add(15, '+0.5x Volley');
  else if (id === 'pr_holy') add(up === 0 ? 15 : 6, up === 0 ? '+3s 3x Turret' : '+1s 3x Turret');
  else if (id === 'td_link') add(up === 0 ? 14 : 7, up === 0 ? '+2 Turret Range' : '+1 Turret Range');
  else if (id === 'td_unplug') add(up === 0 ? 11 : 5, up === 0 ? '+1s Stun' : '+0.5s Stun');
  else if (id === 'td_scale' || id === 'pr_bless') add(up === 0 ? 12 : 7, up === 0 ? 'Turret Buff+' : '+2s Buff');
  else if (id === 'td_fund' || id === 'td_crawler') add(profile.lateWave ? 4 : 13, 'Econ Scale+');
  else if (id === 'td_inc' || id === 'pr_merit') {
    // `PI` does NOT increase `grow` at Lv0->1; `+1 Perm Grow` (`MI.grow = 1`) begins at Lv1->2+!
    // Existing stacks `e.n` are added AFTER `1.3x` scaling, so stacks are NOT multiplied by upgrading.
    if (up === 0) add(7, 'Base Scale+');
    else add(14, '+1 Perm Grow');
  } else if (id === 'p_deploy' && up === 0) {
    add((profile.idCounts.get('p_deploy') || 0) >= 2 ? 4 : 14, '5 -> 4 Plays');
  } else if (id === 'cr_flow' && up === 0) {
    add(14, '4 -> 3 Atks');
  } else if (id === 'macro' && up >= 1) {
    // `MI.twice = 1` scales next 2/3/4 attacks firing twice for 0E!
    add(16, `${up + 1}x Double Atk`);
  } else if (id === 'td_temp') {
    // Temporary gatling scales `1.45^up` dmg + `1.3^up` HP + duration!
    add(14, '1.45x Gun Dmg');
  } else if (id === 'tk_wall') {
    add(up === 0 ? 11 : 8, '1.3x Wall HP');
  } else if (id === 't_double' && up >= 1) {
    // `lv.block = 5` applies BEFORE doubling -> 10 / 24 / 42 free block for 0E even from 0 block!
    const freeBlk = up === 1 ? 10 : up === 2 ? 24 : 42;
    add(12, `+${freeBlk} Free Blk`);
  } else if (id === 'p_merge' && up >= 1 && !profile.infEnergy) {
    add(10, '+0.1E/s Regen');
  } else if (id === 'td_rollback') {
    if (!profile.godMode && profile.homeHpPct < 0.85) add(12, 'Server Heal+');
    else add(5, '1.3x Srv Heal');
  } else if (id === 'td_zeroday' || id === 'td_kill9' || id === 'td_salvo') {
    add(12, 'High Scaling');
  }

  // Exponential 1.3x (`jI`) scaling bonus applies only to cards with meaningful `jI` fields
  const hasExpScale = Boolean(
    TD_EXP_SCALE_IDS.has(id) ||
    (stat && (stat.hit || stat.hi || stat.block || stat.heal || stat.fix || stat.extra || stat.riir || stat.home || stat.rust || stat.si || stat.cover))
  );
  if (up >= 1 && hasExpScale && baseCard >= 72) {
    add(Math.min(10, up * 3), `1.3x Lv${up + 1}`);
  }
  if (TD_BASIC_STARTERS.has(id)) add(-22, 'Basic Starter');
  if (id === 'td_wipe') add(-25, 'Low Priority');

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'upgrade',
    score: finalScore,
    _raw: raw,
    affordable: true,
    reasons: topReasons,
    tag: formatTag(topReasons, finalScore >= 78 ? 'Top Upgrade' : 'Upgrade'),
  };
}

export function scoreTowerRemove(item, profile, S) {
  const id = typeof item === 'string' ? item : item?.id;
  const up = Math.max(0, Number(item?.up ?? 0) || 0);
  const def = S?.CARDS?.[id];
  const baseCard = TD_CARD_BASE[id] ?? 58;

  // Higher score = stronger recommendation to DELETE
  let score = clamp(108 - baseCard, 12, 85);
  const reasons = [];
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  if (def?.type === 'junk' || def?.rarity === 'junk') add(40, 'Junk Card');
  if (id === 'td_wipe') add(20, 'Breaks Building');
  if (TD_BASIC_STARTERS.has(id)) add(16, 'Basic Starter');
  if (id === 'bench' && profile.riirCards === 0) add(28, 'Dead Card');
  if (id === 'pr_pair' && profile.allySources === 0) add(24, 'No Allies');
  if (id === 't_double' && up < 2 && profile.blockCards === 0) add(22, 'No Block');
  const stacks = Math.max(0, Number(item?.n ?? 0) || 0);
  if (stacks >= 5) add(-24, `High Stacks +${stacks}`);
  else if (stacks >= 2) add(-12, `Has Stacks +${stacks}`);
  if (TD_PERM_SCALERS.has(id) || TD_TURRET_CARDS.has(id)) add(-26, 'Core Engine');
  if (up >= 1) add(-Math.min(36, up * 12), `Upgraded +${up}`);

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'remove',
    score: finalScore,
    _raw: raw,
    affordable: true,
    reasons: topReasons,
    tag: formatTag(topReasons, finalScore >= 70 ? 'Thin Deck' : 'Keep'),
  };
}

export function scoreTowerShopService(item, profile, S) {
  const id = item?.id;
  const price = Math.max(0, Number(item?.price ?? 0) || 0);
  const poor = Boolean(item?.poor ?? (price > 0 && profile.gold < price));
  const affordable = !poor && (price <= 0 || profile.gold >= price);
  const reasons = [];
  let score = 55;
  const add = (delta, label) => {
    score += delta;
    if (label && Math.abs(delta) >= 4) reasons.push({ delta, label });
  };

  if (id === 'shop_upgrade') {
    let bestUp = null;
    for (const c of profile.deck) {
      const r = scoreTowerUpgrade(c, profile, S);
      if (!bestUp || r.score > bestUp.score) bestUp = r;
    }
    score = bestUp ? Math.round(bestUp.score * 0.92) : 30;
    if (bestUp && bestUp.score >= 76) add(8, `Up: ${bestUp.tag}`);
    // TD upgrades start at 30G (+4/use) — very cheap early/mid!
    if (price > 0 && price <= 45) add(10, 'Cheap Upgrade');
    else if (price >= 95) add(-10, 'Pricey Up');
  } else if (id === 'shop_remove') {
    let bestRm = null;
    for (const c of profile.deck) {
      const r = scoreTowerRemove(c, profile, S);
      if (!bestRm || r.score > bestRm.score) bestRm = r;
    }
    score = bestRm ? Math.round(bestRm.score * 0.9) : 30;
    if (profile.basicCount >= 2 && profile.deckSize >= 10) add(10, 'Thin Starters');
    if (profile.deckSize <= 6) add(-25, 'Deck Thin');
    // TD removals start at 15G (+5/use) — huge value!
    if (price > 0 && price <= 35) add(12, 'Cheap Thin');
    else if (price >= 85) add(-10, 'Pricey Thin');
  }
  if (!affordable) add(-25, 'No Gold');

  const raw = score;
  const finalScore = clamp(Math.round(score), 1, 99);
  const topReasons = reasons
    .slice()
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 2)
    .map(r => r.label);
  return {
    id,
    kind: 'service',
    score: finalScore,
    _raw: raw,
    affordable,
    reasons: topReasons,
    tag: formatTag(topReasons, id === 'shop_remove' ? 'Thin Deck' : 'Upgrade'),
  };
}

export function evaluateTowerChoices(H, S, kind, items, opts = {}) {
  const profile = analyzeTowerProfile(H, S);
  const scored = (items || []).map((item, index) => {
    const itemKind = item?.kind || (kind === 'mixed' ? 'card' : kind);
    const itemPrice = item?.price ?? opts.price ?? 0;
    const itemPoor = !!item?.poor;
    const res =
      itemKind === 'relic'
        ? scoreTowerRelic(item, profile, { price: itemPrice, poor: itemPoor })
        : itemKind === 'drink'
          ? scoreTowerDrink(item, profile)
          : itemKind === 'upgrade'
            ? scoreTowerUpgrade(item, profile, S)
            : itemKind === 'remove'
              ? scoreTowerRemove(item, profile, S)
              : itemKind === 'service'
                ? scoreTowerShopService(item, profile, S)
                : scoreTowerCardPick(item, profile, S, { price: itemPrice, poor: itemPoor });
    return { ...res, index };
  });

  const skipThreshold = Math.max(54, getCardSkipThreshold(profile.deckSize) - 2);
  const shopCardThreshold = Math.min(76, skipThreshold + 6);

  for (const x of scored) {
    if (opts.shop || x.kind === 'drink') {
      if (!x.affordable) x.worthIt = false;
      else if (x.kind === 'card') x.worthIt = x.score >= shopCardThreshold;
      else if (x.kind === 'relic') x.worthIt = x.score >= 56;
      else if (x.kind === 'drink') x.worthIt = x.score >= 56;
      else if (x.kind === 'service') x.worthIt = x.score >= 54;
      else x.worthIt = x.score >= 54;
    } else if (kind === 'card') {
      x.worthIt = x.score >= skipThreshold;
    } else if (kind === 'remove') {
      x.worthIt = !(profile.deckSize <= 6 && x.score < 40);
    } else if (kind === 'relic') {
      // Free TD relics have zero downside (even low-impact relics in God Mode keep the green BEST highlight)
      x.worthIt = true;
    } else {
      x.worthIt = true;
    }
  }

  const rankGroup = group => {
    const sorted = group.slice().sort((a, b) => {
      if ((opts.shop || kind === 'drink') && a.affordable !== b.affordable) return a.affordable ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return (b._raw ?? b.score) - (a._raw ?? a.score);
    });
    sorted.forEach((entry, rankIdx) => {
      entry.rank = rankIdx + 1;
    });
    return sorted;
  };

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
  if (opts.shop || kind === 'drink') {
    const anyWorth = scored.some(x => x.worthIt);
    if (!anyWorth && scored.length > 0) {
      recommendSkip = true;
      skipReason = scored.some(x => x.affordable) ? 'Save Gold' : 'Low Gold';
    }
  } else if (kind === 'card' && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = profile.deckSize >= 18 ? `Deck ${profile.deckSize} / Weak` : 'Weak vs Deck';
  } else if (kind === 'remove' && profile.deckSize <= 6 && best && !best.worthIt) {
    recommendSkip = true;
    skipReason = 'Deck Too Thin';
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
