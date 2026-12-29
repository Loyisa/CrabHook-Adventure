// Single source of truth for card & enemy classification metadata shared across
// runtime hooks, Auto Battle decision engine, and AGI Pick/Upgrade/Remove Advisor.

export const ZOMBIE_BASE = {
  zb_wrapper: 'wrapper',
  zb_gradient: 'gradient',
  zb_clone: 'clonecrab',
  zb_deadlock: 'deadlock',
  zb_cite: 'cite',
  zb_loop: 'loopagent',
};

export const enemyKind = e => ZOMBIE_BASE[e?.id] || e?.id;

// Normalize Chapter 2 Dark Mode original-version (`dark0`) and V14 Production Mode (`prod_*`) card IDs for rule matching.
export const normCardId = id => {
  if (typeof id !== 'string') return id;
  if (id.startsWith('prod_')) id = id.slice(5);
  return id.startsWith('dk0_') ? 'dk_' + id.slice(4) : id;
};

export const baseCardId = def => def?.pic || def?.id || '';

export function isJunkCard(CARDS, id) {
  const def = CARDS?.[id];
  return !!(def && (def.fake || def.school === 'junk' || def.rarity === 'junk' || def.type === 'junk'));
}

export const isFakeCard = (CARDS, id) => Boolean(CARDS?.[id]?.fake);

export const isSoftJunkCard = (CARDS, id) => Boolean(CARDS?.[id]?.soft);

export const NON_STACK_POWERS = new Set([
  'static_life',
  'x_runs',
  'hand_artisan',
  't_anchor',
  'p_shared',
  'st_diamond',
  'op_four',
  'ad_root',
]);

export const BASIC_FILLERS = new Set([
  'println',
  'borrowck',
  'dk_baidu',
  'dk_water',
  'dk0_baidu',
  'dk0_water',
  'x_hit',
  'x_def',
  'op_stab',
  'op_duck',
]);

export const HARD_BUG_BOOST = {
  blood: 1.35,
  vuln: 1.35,
  limit: 1.35,
  json: 1.3,
  customs: 1.2,
  n2: 1.2,
  halt: 1.5,
  rm: 1.25,
};

// `strip(e)` removes ONLY `e.block`; `rv_hook` peels up to `steal` block+shell via `peel()` (NOT full strip);
// ONLY `fork_alt` calls `crackShell(e)` to instantly zero arbitrary `e.st.shell`!
export const stripsBlock = id =>
  id === 'fork_alt' ||
  id === 'dk_crowbar' ||
  id === 'ds_charge' ||
  id === 'd_important' ||
  id === 'fc_audit' ||
  id === 'op_heavy';

export const peelsShell = id => id === 'rv_unpack' || id === 'rv_hook';

export const cracksShellInstant = id => id === 'fork_alt';

export const isSureOrAoe = def => {
  if (!def) return false;
  const id = def.pic || def.id;
  return !!(
    def.kw?.includes('sure') ||
    def.target === 'all' ||
    id === 'bench' ||
    id === 'ub' ||
    id === 'turbofish' ||
    id === 'd_important' ||
    id === 'd_todo' ||
    id === 'ad_flash'
  );
};

export const isDebunkCardId = id =>
  id === 'fc_paper' || id === 'fc_chain' || id === 'fc_source' || id === 'fc_retract';

export const isPureVulnMakerId = id => {
  const nid = normCardId(id);
  return nid === 'dk_strobe' || nid === 'dk_torch' || nid === 'ds_roar' || nid === 'x_mock' || nid === 'op_mark';
};

export const isVulnMakerId = id => {
  const nid = normCardId(id);
  return (
    isPureVulnMakerId(nid) ||
    nid === 'dk_smack' ||
    nid === 'ds_kick' ||
    nid === 'deprecated' ||
    nid === 'k_deprecated' ||
    nid === 'inj_tokens' ||
    nid === 'p_light' ||
    nid === 'fc_report'
  );
};

// Whether playing `card` triggers self-HP loss (`loseHp(..., 'card')`) in combat (e.g. `x_blame` / `op_pain` synergy).
export const isPlayableSelfDmgCard = (card, def, playerGold = 99) => {
  if (!def) return false;
  const bid = baseCardId(def);
  return Boolean(
    def.kw?.includes('unsafe') ||
    bid === 'unwrap' ||
    bid === 'lv_margin' ||
    (def.ops && ((def.n?.hp || 0) > 0 || def.id === 'op_both')) ||
    card?.bugs?.includes('blood') ||
    (card?.bugs?.includes('token') && playerGold < 3)
  );
};

// Deck-level check for whether a card in the deck can trigger self-damage (`pain` / `op_pain` activation).
export const isDeckSelfDmgCard = (card, def) => {
  if (!def) return false;
  const bid = baseCardId(def);
  return Boolean(
    def.kw?.includes('unsafe') ||
    bid === 'unwrap' ||
    def.id === 'nightly' ||
    bid === 'lv_margin' ||
    (def.ops && ((def.n?.hp || 0) > 0 || def.id === 'op_both')) ||
    card?.bugs?.includes('blood') ||
    card?.bugs?.includes('token')
  );
};
