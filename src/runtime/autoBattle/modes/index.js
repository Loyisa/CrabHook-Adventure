// Auto Battle mode plugin registry + pluggable planner extension slot.
// Order matters: `realtime` reads `ops`, and `cloneLoop` runs LAST so it sees `ch1Hard`, `ch2`, `ch3`, `coop`, `dark`.

import { ch1HardMode } from './ch1Hard.js';
import { ch2Mode } from './ch2.js';
import { darkMode } from './dark.js';
import { ch3Mode } from './ch3.js';
import { opsMode } from './ops.js';
import { ch4Mode } from './ch4.js';
import { coopMode } from './coop.js';
import { realtimeMode } from './realtime.js';
import { cloneLoopMode } from './cloneLoop.js';
import { comboPlanner } from '../planners/comboPlanner.js';

export const MODES = [
  ch1HardMode,
  ch2Mode,
  darkMode,
  ch3Mode,
  opsMode,
  ch4Mode,
  coopMode,
  realtimeMode,
  cloneLoopMode,
];

// Thin local multi-card combination planners (exact lethal + unified threshold interrupts).
export const PLANNERS = [comboPlanner];

export function getActiveModes(b, core, S) {
  const active = [];
  for (const mode of MODES) {
    if (mode.isActive(b, core, S)) active.push(mode);
  }
  return active;
}
