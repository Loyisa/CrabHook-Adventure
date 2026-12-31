// HUD Play Advisor reason label resolver for evaluated combat card candidates.

import { stripsBlock } from '../../cards/meta.js';

export function resolveCardReason(b, ctx, evalCtx, off, surv, flags) {
  const { playerHp, playerMaxHp, needBlock } = ctx;
  const ultraFoe = ctx.ch2?.ultraFoe || null;
  const hasUnrisenNonVulnZombie = Boolean(ctx.dark?.hasUnrisenNonVulnZombie);
  const darkBiteCount = ctx.dark?.darkBiteCount || 0;
  const isCoopBattle = Boolean(ctx.coop?.isCoopBattle);
  const fallenMate = Boolean(ctx.coop?.fallenMate);
  const mateNeedsBlock = Boolean(ctx.coop?.mateNeedsBlock);
  const mateInLethalDanger = Boolean(ctx.coop?.mateInLethalDanger);
  const mateHasDebuff = Boolean(ctx.coop?.mateHasDebuff);
  const hasPlayableSelfDmg = Boolean(ctx.ch1Hard?.hasPlayableSelfDmg);
  const fakeInHand = ctx.ch3?.fakeInHand || 0;
  const fakeInAllPiles = ctx.ch3?.fakeInAllPiles || 0;
  const daoQuorumFoe = ctx.ch3?.daoQuorumFoe || null;
  const opOrderResetAvailable = Boolean(ctx.ops?.opOrderResetAvailable);
  const { def, baseId, normId, stats, costNum, targetObj, isCloneLoopPlay } = evalCtx;
  const {
    totalDmg,
    killsThreat,
    clearsCurrentWave,
    killsAll,
    killsAny,
    unlocksDeadlockCard,
    killsPermFoe,
    cracksIndieShell,
    cracksWrapperShell,
    breaksLeaderBlock,
    triggersCeoOaKill,
    flinchesSniper,
    breaksSniperCombo,
    breaksTurret,
    focusesTurret,
    resetsLoopAgent,
    preventsCloneSplit,
    interruptsLunge,
    breaksLungeCombo,
    interruptsMysql,
    benchFinishesTarget,
  } = off;
  const { cardBlockNow } = surv;
  const { giftAllyBlock, savesForgetBlock, bpFeed } = flags;

  let reason = 'PLAY';

  if (bpFeed) reason = 'FEED BP';
  else if (killsAll) reason = 'KILL ALL';
  else if (clearsCurrentWave) reason = 'CLEAR WAVE';
  else if (def.id === 'd_todo') reason = 'FINISHER';
  else if (def.id === 'd_catch' || def.id === 'op_ghost') reason = 'DODGE HIT';
  else if (def.id === 'op_nda') reason = 'CLEAR NDA';
  else if (def.id === 'dirty_verify' || (def.id === 'bl_skip' && ctx.ch4?.hasLockedAttackByVerify)) reason = 'CLEAR VERIFY';
  else if (def.id === 'dirty_ad') reason = 'CLEAR AD';
  else if (def.id === 'bl_skip') reason = 'SKIP JUNK';
  else if (normId === 'bl_reader' && ctx.ch4?.hasAnyUiDebuff) reason = 'CLEAR UI';
  else if (normId === 'nt_desktop' && (ctx.ch4?.hasCage || ctx.ch4?.hasGyro)) reason = 'CLEAR UI';
  else if (triggersCeoOaKill) reason = 'TRIGGER OA';
  else if (breaksLeaderBlock) reason = 'BREAK BLOCK';
  else if (def.id === 'ad_uninstall' && targetObj?.def?.minion) reason = 'KILL MINION';
  else if (def.id === 'rv_key' && targetObj && targetObj.hp <= (targetObj.maxHp || targetObj.hp) * 0.3 && !(targetObj.st?.shell > 0)) reason = 'EXECUTE';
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
  else if (def.id === 'fc_unplug' || def.id === 'ad_freeze') reason = 'CANCEL FOE';
  else if (def.id === 'rv_unpack' && (targetObj?.st?.shell || 0) > 0) reason = 'PEEL SHELL';
  else if (def.id === 'rv_hook' && ((targetObj?.block || 0) + (targetObj?.st?.shell || 0)) > 0) reason = 'PEEL BLOCK';
  else if (normId === 'rv_patch') reason = 'PATCH 0E';
  else if (def.id === 'rv_replay' && b.lastAtk) reason = 'REPLAY ATK';
  else if (def.id === 'ad_root') reason = 'PIERCE SHELL';
  else if (def.id === 'rv_mitm') reason = 'MITM BLOCK';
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
  else if (killsPermFoe) reason = 'KILL UNLOCK';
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
  else if (baseId === 'inj_roleplay' || (stats.confuse || 0) > 0 || (stats.conf || 0) > 0) reason = 'CONFUSE';
  else if (baseId === 'tab_copilot' || def.id === 'tab_agent' || baseId === 'tab_accept' || def.id === 'tab_prompt') reason = 'BUFF TAB';
  else if (isCloneLoopPlay) reason = 'CLONE LOOP';
  else if (baseId === 'clone' || baseId === 'fork_fork' || baseId === 'fork_upstream' || def.id === 'x_paste') reason = 'COPY CARD';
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

  return reason;
}
