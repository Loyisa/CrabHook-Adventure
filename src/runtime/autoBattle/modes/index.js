// Auto Battle mode plugin registry + pluggable planner extension slot.
// Order matters: `realtime` reads `ops`, and `cloneLoop` runs LAST so it sees `ch1Hard`, `ch2`, `ch3`, `coop`, `dark`.

import { ch1HardMode } from './ch1Hard.js';
import { ch2Mode } from './ch2.js';
import { darkMode } from './dark.js';
import { ch3Mode } from './ch3.js';
import { opsMode } from './ops.js';
import { coopMode } from './coop.js';
import { realtimeMode } from './realtime.js';
import { cloneLoopMode } from './cloneLoop.js';

export const MODES = [
  ch1HardMode,
  ch2Mode,
  darkMode,
  ch3Mode,
  opsMode,
  coopMode,
  realtimeMode,
  cloneLoopMode,
];

// Reserved extension slot for future multi-card planners (e.g., Phase 2 exact lethal / energy-budget planner).
export const PLANNERS = [];

export function getActiveModes(b, core, S) {
  const active = [];
  for (const mode of MODES) {
    if (mode.isActive(b, core, S)) active.push(mode);
  }
  return active;
}
