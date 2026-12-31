// Online Co-op detection and fair-play cheat guard shared across hooks, actions, AI, and UI.

export function isOnlineMode(S) {
  return Boolean(S?.STATE?.run?.net || S?.STATE?.bv?.b?.far || S?.ONLINE_STATE?.room);
}

export function isSpectating(S) {
  return Boolean(S?.ONLINE_STATE?.eye);
}

export function isCheatEnabled(H, S, key) {
  return Boolean(H?.cfg?.[key] && !isOnlineMode(S));
}
