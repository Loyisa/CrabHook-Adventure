// Facade assembling Auto Battle core helpers (damage, targeting, copyPicker).

import { createDamageHelpers } from './core/damage.js';
import { createTargetingHelper } from './core/targeting.js';
import { createCopyPickerHelpers } from './core/copyPicker.js';

export function createAutoHelpers(H, S) {
  const damage = createDamageHelpers(H, S);
  const targeting = createTargetingHelper(S, damage);
  const copyPicker = createCopyPickerHelpers(H, S, damage);
  return {
    ...damage,
    ...targeting,
    ...copyPicker,
  };
}
