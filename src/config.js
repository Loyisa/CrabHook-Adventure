export const CFG_KEY = 'crabhook-adv-cfg-v1';

export const PROTECT_KEYS = new Set([
  'crab-save',
  'crab-save-2',
  'crab-save-3',
  'crab-save-4',
  'crab-loop',
  'crab-hard',
  'crab-dark',
  'crab-dark-ng',
  'crab-dark-0',
  'crab-ops',
  'crab-rush',
  'crab-meta',
  'crab-cloud',
  'crab-settings',
  'crab-lang',
  'crab-tape',
  'crab-room',
  'crab-room-on',
  'crab-room-pub',
  'fishing-crab-master-v1',
]);

export const DEFAULT_CFG = {
  // Combat
  godMode: false,
  oneShot: false,
  infEnergy: false,
  dmgMult: 1,
  noAds: false,
  noPopups: false,
  noJunk: false,
  // Deck
  cardUpgraded: false,
  // AGI
  agiBattle: false,
  autoBattle: false,
  agi: false,
  agiPick: true,
  agiUpgrade: true,
  agiRemove: true,
  // World
  freezeFoes: false,
  infLight: false,
  noDarkness: false,
  // Misc
  speedMult: 1,
  noVisualFx: false,
  watermark: true,
  // UI state
  menuOpen: true,
  menuCollapsed: false,
  menuWidth: 0,
  menuHeight: 0,
  activeTab: 'combat',
};

export function loadCfg() {
  const out = { ...DEFAULT_CFG };
  try {
    const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
    if (saved && typeof saved === 'object') {
      // Keep the preference from the earlier shake-only control.
      if (typeof saved.noAds !== 'boolean' && typeof saved.noShake === 'boolean') {
        out.noAds = saved.noShake;
      }
      for (const k of Object.keys(DEFAULT_CFG)) {
        if (typeof saved[k] === typeof DEFAULT_CFG[k]) out[k] = saved[k];
      }
    }
  } catch {}
  return out;
}

export function saveCfg(cfg) {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {}
}

export function detectMobile() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth || 9999, window.innerHeight || 9999) <= 700;
  const ua = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(nav?.userAgent || '');
  return !!(coarse || ua || (small && ((nav?.maxTouchPoints || 0) > 0 || 'ontouchstart' in window)));
}

export function detectMac() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  return /Mac/i.test(nav?.platform || nav?.userAgent || '');
}
