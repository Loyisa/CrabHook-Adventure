// Secondary hand-card picker for clone, fork_fork, fork_upstream, x_paste, transmute, st_cold, lq_swap, lq_burn.

import { isJunkCard, BASIC_FILLERS } from '../../cards/meta.js';
import { isCheatEnabled } from '../../online.js';

export function createCopyPickerHelpers(H, S, damageHelpers) {
  const { CARDS } = S;
  const {
    normCardId,
    isCardLocked,
    getCardStats,
    countAllJunk,
    countHandShipJunk,
    hasDeckCard,
    hasAnyRiirSource,
    hasAnySelfDmgSource,
    estimateCardDamage,
  } = damageHelpers;

  const getTransmuteTargetRank = (b, c) => {
    if (!c || c.id === 'transmute') return Infinity;
    const d = CARDS?.[c.id];
    if (!d) return Infinity;
    // Never overwrite `nullptr` during C++ Cheater boss (needed for instant BSOD!)
    if (c.id === 'nullptr' && b.inspector) return Infinity;
    // Tier 0: C++ negated cards (even epic/legendary!), junk cards, or 0-cost bricked X-cost cards
    if (c.neg) return 0;
    if (isJunkCard(CARDS, c.id)) return 0;
    if (d.cost === 'X' && b.cost(c) !== 'X') return 0;
    // Protect epic, legendary, dirty, final, short (`s_*`), special (`inj_system`), token (`star_tok`/`contrib`), and rare cards
    const r = d.rarity;
    if (r === 'legendary' || r === 'epic' || r === 'dirty' || r === 'final' || r === 'short' || r === 'special' || r === 'token') return Infinity;
    // Tier 1: `halt`-bugged cards or basic starter cards
    if (c.bugs?.includes('halt')) return 1;
    if (r === 'rare') return Infinity;
    if (BASIC_FILLERS.has(normCardId(c.id))) return 1;
    // Tier 2: other common/uncommon cards only when unplayable this turn (e.g. out of energy)
    if (!b.canPlay(c)) return 2;
    return Infinity;
  };

  const evalCopyTargetValue = (b, c, ctx = null) => {
    const d = CARDS?.[c?.id];
    if (!d || c.neg || isJunkCard(CARDS, c.id)) return -1;
    const alive = b.alive?.() || [];
    const ultra = b.flags?.val ? alive.find(e => e.def?.ultra) : null;
    const soloUltra = Boolean(ultra && alive.every(e => e.def?.ultra));
    const playerHp = b.player?.hp || 0;
    const playerMaxHp = b.player?.maxHp || 75;
    const curBlock = b.player?.block || 0;
    const needBlock = ctx ? ctx.needBlock : 0;
    const co = ctx?.coop || {};
    const ch1 = ctx?.ch1Hard || {};
    const ch2 = ctx?.ch2 || {};
    const ch3 = ctx?.ch3 || {};
    const dk = ctx?.dark || {};
    const mateNeedsBlock = Boolean(co.mateNeedsBlock);
    const fallenMate = Boolean(co.fallenMate);
    const freeHandSlots = Math.max(0, (b.player?.st?.cage ? 6 : 10) - (b.hand.length - 1));
    const junkCount = ctx ? ctx.junkCount : countAllJunk(b);
    const handJunkCount = ctx ? ctx.handJunkCount : countHandShipJunk(b);

    // Filter dead conditional / non-stackable cards already active
    if (d.cost === 'X') return -1;
    if (d.id === 'ad_root' && b.player?.st?.rooted) return -1;
    if (d.id === 'bl_skip' && handJunkCount <= 0) return -1;
    if (d.id === 'bl_dns' && !b.ch4) return -1;
    if (d.id === 'rv_replay' && (!b.ch4 || !b.lastAtk)) return -1;
    if (d.rarity === 'short' && d.id !== 's_plug' && !ultra) return -1;
    if (d.id === 's_report' && !(ultra?.st?.hype > 0)) return -1;
    if (d.id === 'bench' && !alive.some(e => (e.st?.riir || 0) > 0)) return -1;
    if (d.id === 'gc' && junkCount <= 0) return -1;
    if (d.id === 'x_ship' && handJunkCount <= 0) return -1;
    if ((d.id === 'x_heal' || d.id === 'dk_candle') && playerHp >= playerMaxHp) return -1;
    if (normCardId(d.id) === 'dk_highbeam' && !alive.some(e => e.st?.vuln)) return -1;
    if (normCardId(d.id) === 'dk_generator' && (!b.run?.dark || b.run.dark.slay || (b.run.dark.light ?? 100) >= 85)) return -1;
    if (d.id === 'x_blame' && b.player?.st?.blame) return -1;
    if (d.id === 'x_runs' && b.player?.st?.runs) return -1;
    if (d.id === 'static_life' && b.player?.st?.static_life) return -1;
    if (d.id === 't_anchor' && b.player?.st?.coverall) return -1;
    if (d.id === 't_freeze' && (b.player?.st?.half || (needBlock === 0 && !mateNeedsBlock))) return -1;
    if (d.id === 'p_shared' && b.player?.st?.bond) return -1;
    if (d.id === 'st_diamond' && b.player?.st?.diamond) return -1;
    if (d.id === 'fc_retract' && ctx && (ch3.fakeInAllPiles || 0) <= 0) return -1;
    if (d.id === 'lq_51' && ctx && (ch3.totalEnemyPride || 0) <= 0) return -1;
    if (d.id === 'martyr' && !hasAnyRiirSource(b)) return -1;
    if (d.id === 'own_system' && !hasDeckCard(b, (_hc, hd) => hd.kw?.includes('move'))) return -1;
    if (d.id === 'arcmutex' && !hasDeckCard(b, (_hc, hd) => hd.kw?.includes('borrow'))) return -1;
    if (d.id === 'pain' && (isCheatEnabled(H, S, 'godMode') || !hasAnySelfDmgSource(b))) return -1;
    if (d.id === 'p_power' && co.isCoopBattle && !co.anyMateNotEnded) return -1;
    if (d.id === 'x_short' && (b.hand.length > 4 || b.player?.st?.focus || !ctx?.hasPlayableAttack)) return -1;
    if (d.id === 'inj_system' && !alive.some(e => !e.st?.inject && !e.def?.ultra)) return -1;
    if (d.id === 'ds_r1' && b.player?.st?.focus) return -1;
    if (d.id === 'ds_price' && !dk.hasCostlyCardInHand) return -1;
    if (d.id === 'op_ghost' && (b.player?.st?.catcher || (ctx?.incomingDmg || 0) < 8)) return -1;
    if (d.id === 'op_focus' && b.player?.st?.focus) return -1;
    if (d.id === 'op_twin' && b.player?.st?.macro) return -1;
    if (d.id === 'op_four' && (b.player?.st?.four || 9) <= (c.up && d.up?.v != null ? d.up.v : (d.n?.v || 4))) return -1;
    if (d.id === 'op_drink' && playerHp >= playerMaxHp) return -1;
    if (d.id === 'op_wire' && ctx?.ops && !ctx.ops.hasSirenFoe) return -1;
    if (d.id === 'op_pain' && (isCheatEnabled(H, S, 'godMode') || ctx?.ops?.opPainCapped || !hasAnySelfDmgSource(b))) return -1;
    if (d.id === 'x_reset') return -1;
    if ((d.id === 't_slam' || d.id === 't_switch' || d.id === 't_double') && curBlock <= 0) return -1;
    const baseId = d.pic || d.id;
    const normId = normCardId(d.id);
    if (baseId === 'hand_artisan' && b.player?.st?.artisan) return -1;
    if (!isCheatEnabled(H, S, 'godMode') && (baseId === 'leak' || baseId === 'lv_margin' || d.id === 'op_adren' || d.id === 'op_both' || d.id === 'nightly' || c.bugs?.includes('halt'))) return -1;
    if (!isCheatEnabled(H, S, 'godMode') && c.id === 'lq_flash' && ctx && !ctx.needsMoreEnergy) return -1;

    // `fork_upstream` (only reachable when `clone` copies it, since `fork_fork.pickOf` excludes `fork_upstream`):
    if (baseId === 'fork_upstream') {
      const elig = ctx ? (ch2.discardUpstreamEligible || 0) : (b.discard || []).length;
      return elig >= 2 && freeHandSlots >= 2 ? 130 + elig * 15 : -1;
    }

    const st = getCardStats(b, c, d);
    const baseC = c.up && d.up?.cost != null ? d.up.cost : d.cost;
    const costSaved = typeof baseC === 'number' ? baseC * 12 : 0;

    if (d.rarity === 'short') {
      if (d.id === 's_plug') return ultra?.key === 'raise' ? 240 : (needBlock > 0 ? 45 : 15);
      if (d.id === 's_audit') return !b.player?.st?.audit ? 260 : 40;
      if (d.id === 's_report') return 140 + (ultra?.st?.hype || 0) * 35;
      return 185 + costSaved;
    }

    let val = costSaved + (c.up ? 4 : 0);
    // Power cards (only reachable via `clone`, since `fork_fork.pickOf` excludes `power`):
    // Stackable powers (`d_effect`, `t_zero`, `p_deploy`, `p_merge`, `martyr`, `own_system`, `arcmutex`, etc.) scale enormously when cloned for 0E!
    if (d.type === 'power') {
      if (d.id === 'd_effect') val += 175;
      else if (d.id === 't_zero') val += 160;
      else if (d.id === 'p_deploy') val += 155;
      else if (d.id === 'p_merge') val += 140;
      else if (d.id === 'martyr') val += ch1.hasPlayableRiir ? 145 : 120;
      else if (d.id === 'own_system') val += ch1.hasPlayableMove ? 125 : 90;
      else if (d.id === 'arcmutex') val += ch1.hasPlayableBorrow ? 125 : 90;
      else if (d.id === 'consensus') val += 115;
      else if (d.id === 'p_shared') val += co.isCoopBattle ? 115 : 25;
      else if (d.id === 't_anchor') val += co.isCoopBattle ? 110 : 25;
      else if (d.id === 'static_life') val += 95;
      else if (d.id === 'x_runs') val += (ch1.playerFlawCount || 0) >= 2 ? 120 : 40;
      else if (d.id === 'x_blame') val += hasAnySelfDmgSource(b) ? 115 : 25;
      else val += 80 + Math.min(40, (st.v || 1) * 8);
    }
    if (d.id === 't_double' && curBlock >= 10) {
      const hasBlockFin = b.hand.some(h => h.id === 't_slam' || h.id === 't_switch');
      val += curBlock * 3.5 + (hasBlockFin ? 140 : 0) + (needBlock > 0 ? 60 : 0);
    }
    if (d.id === 'hand_masterpiece' && (b.player?.st?.craft || 0) >= 2) {
      // Exponential `craft *= 2` scaling on every `hand_masterpiece` play!
      val += (b.player.st.craft || 0) * 18;
    }
    if (d.id === 'p_restore' && fallenMate) val += 300;
    if ((d.id === 'p_ward' || d.id === 'p_undo') && co.mateInLethalDanger) val += 220;

    // Real combat damage value (handles `d_important`, `d_select`, `ds_charge`, `x_rewrite`, `drop`, `fork_army`, `t_slam`, `t_switch`!)
    if (!soloUltra && (d.type === 'attack' || st.dmg != null || d.id === 'bench')) {
      const realTargets = alive.filter(
        e => !e.def?.ultra && e.id !== 'deepfake_x' && !(e.id === 'uturn' && (e.st?.flip || 0) > 0)
      );
      const nonUltra = realTargets.length ? realTargets : alive.filter(e => !e.def?.ultra);
      const refFoe = nonUltra[0] || alive[0];
      if (refFoe) {
        // Copying an attack produces a 2nd hit that lands AFTER `svelte`'s 1-dmg `slim` shield is peeled —
        // evaluate un-slimmed damage so cloning `drop`/`x_rewrite` vs `svelte` isn't undervalued as 1 dmg!
        const evalFoe = refFoe.slim ? { ...refFoe, slim: false } : refFoe;
        const oneDmg = estimateCardDamage(b, c, d, st, evalFoe, junkCount, baseC, handJunkCount);
        const totalDmg = d.target === 'all' ? oneDmg * Math.max(1, nonUltra.length) : oneDmg;
        val += totalDmg * 2.2;
        if (oneDmg >= refFoe.hp + (refFoe.block || 0) + (refFoe.st?.shell || 0)) val += 65;
      }
    }

    const blk =
      (st.block || 0) +
      (st.tb || 0) +
      (st.mb || 0) +
      ((d.pic || d.id) === 'matching' && b.anyAttack?.() ? (st.b2 || 0) : 0);
    if (blk > 0) {
      const urgentBlk = needBlock >= 10 || (co.tankSoakNeed || 0) >= 10 || co.mateInLethalDanger;
      val += blk * (urgentBlk ? 3.2 : (needBlock > 0 || (co.tankSoakNeed || 0) > 0 || mateNeedsBlock ? 2.8 : 0.7));
    }
    const en =
      normId === 'later' || d.id === 'dk_shutdown' || d.id === 'dk_nap' || d.id === 'ds_upper' || d.id === 'op_last' || normId === 'nt_offline' || d.id === 'bl_skip'
        ? 0
        : d.id === 'op_tempo'
          ? (b.flags?.hits || 0)
          : (st.en || st.e || st.me || 0);
    const draw = Math.min((st.draw || 0) + (st.td || 0), Math.max(1, freeHandSlots));
    val += en * 34 + draw * 26;
    if (ctx?.hasUnlethalXCostInHand && en > 0 && !(st.me && !st.en && !st.e)) {
      const aoeFoes = b.hand.some(h => normCardId(h.id) === 'fearless' && !h.neg) ? Math.min(3, Math.max(1, alive.filter(e => !e.def?.ultra).length)) : 1;
      val += en * (48 + (aoeFoes - 1) * 16);
      if (draw === 0 && b.hand.length >= 7 && ctx.hasDrawableCards) val += 35;
    }
    if (st.craft) val += st.craft * (b.run?.dark ? 28 : 18);
    if (st.down) val += st.down * (needBlock > 0 || (ctx?.incomingDmg || 0) > 0 ? 22 : 12);
    if (st.riir) val += st.riir * (d.target === 'all' ? Math.max(1, alive.length) : (st.times || 1)) * 7;
    if (st.confuse || st.conf) val += (st.confuse || st.conf) * (needBlock > 0 || (ctx?.incomingDmg || 0) > 0 ? 45 : 18);
    if (st.vuln || d.id === 'x_mock') val += (ctx?.allEnemiesVuln ? 6 : 32);
    if (st.weak && (needBlock > 0 || mateNeedsBlock)) val += st.weak * 18;
    if ((st.heal || 0) + (st.th || 0) > 0 && playerHp < playerMaxHp) val += ((st.heal || 0) + (st.th || 0)) * 5;
    if (d.id === 'ad_unlock') val += 145;
    if (d.id === 'ad_freeze' && (ctx?.incomingDmg || 0) > 0) val += 140;
    if (d.id === 'rv_mitm' || normId === 'nt_desktop') val += 110;
    if (normId === 'bl_reader') val += 95;
    if (d.id === 'ad_sideload' && freeHandSlots >= 2) val += (st.cards || 2) * 40;
    if (d.id === 'rv_unpack' && alive.some(e => (e.st?.shell || 0) > 0)) val += 95;
    if (d.id === 'rv_hook' && alive.some(e => (e.block || 0) + (e.st?.shell || 0) > 0)) val += 95;
    if (d.id === 'd_catch') val += !b.player?.st?.catcher && (b.enemies?.[0]?.key === 'free' || needBlock >= 8) ? 145 : 15;
    if (d.id === 'inj_system') val += alive.some(e => e.id === 'agent' && !e.st?.inject) ? 180 : 110;
    if (d.id === 'p_canary' && (!co.isCoopBattle || co.aliveMates?.length > 0)) val += 125;
    if (d.id === 'p_power') val += 135;
    if (d.id === 'p_pair' && freeHandSlots >= 1) val += 115;
    if (d.id === 'x_short') val += 105;
    if (d.id === 'ds_price') val += 140;
    if (d.id === 'ds_roar' && (dk.hasUnrisenNonVulnZombie || dk.hasPlayableHighbeam)) val += 45;
    if (d.id === 'ds_open') val += freeHandSlots >= 2 ? 145 : 40;
    if (d.id === 'ds_distill') val += freeHandSlots >= 2 ? 135 : 40;
    if (d.id === 'macro' && ctx?.hasPlayableAttack) val += 110;
    if (d.id === 'ds_r1' && !b.player?.st?.focus) val += 120;
    if (baseId === 'tab_accept') val += 85;
    if (d.id === 'x_paste' && b.hand.some(h => CARDS?.[h.id]?.type === 'attack' && (Number(b.cost(h)) || 0) >= 2)) val += 115;
    // Chapter 3 high-value copy targets
    if (d.id === 'st_halving') {
      const maxHpFoe = Math.max(0, ...alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x').map(e => e.hp || 0));
      val += Math.min(st.max || 50, Math.floor(maxHpFoe / 2)) * 2.4;
    }
    if (d.id === 'fc_unplug' && (ctx?.incomingDmg || 0) > 0) val += 140;
    if (d.id === 'fc_retract' && (ch3.fakeInAllPiles || 0) > 0) val += 100 + Math.min(4, ch3.fakeInAllPiles) * 30;
    if (d.id === 'lq_add') val += (st.liq || 2) * 35;
    if (d.id === 'lq_51' && (ch3.totalEnemyPride || 0) >= 2) val += Math.min(5, ch3.totalEnemyPride) * 35;
    if (d.id === 'st_airdrop' && freeHandSlots >= 2) val += (st.cards || 2) * 45;
    if (d.id === 'bankrupt' && playerHp < playerMaxHp * 0.7) val += (playerMaxHp - playerHp) * 4;
    if (d.id === 'st_genesis' || d.id === 'st_diamond' || d.id === 'fc_debunk' || d.id === 'fc_archive' || d.id === 'lq_farm' || d.id === 'lv_perp' || d.id === 'lv_100x') val += 55;

    const rarityTie =
      d.rarity === 'legendary' ? 12 :
      d.rarity === 'epic' ? 9 :
      d.rarity === 'dirty' ? 10 :
      d.rarity === 'rare' ? 6 : 2;
    return val + rarityTie;
  };

  const pickSecondaryCard = (b, card, def, { allowCloneLoop = false, superLoopPick = null, ctx = null } = {}) => {
    const others = b.hand.filter(c => c.uid !== card.uid && (!def.pickOf || def.pickOf(c)));
    if (!others.length) return null;
    if (def.id === 'bl_skip') {
      // Exhaust highest-harm junk in hand -> +1/2E: `dirty_verify` (locks attacks!) > `dirty_ad` (2 HP burn) > `debt` > `leakmem` > `dirty_perm` > other junk
      const junkRank = c => {
        if (c.id === 'dirty_verify') return 0;
        if (c.id === 'dirty_ad') return 1;
        if (c.id === 'debt') return 2;
        if (c.id === 'leakmem') return 3;
        if (c.id === 'fn_pnp' || CARDS?.[c.id]?.fake) return 4;
        if (c.id === 'dirty_perm') return 5;
        if (c.id === 'dirty_update') return 7;
        return 6;
      };
      const sorted = others.slice().sort((a, c) => junkRank(a) - junkRank(c));
      return sorted[0].uid;
    }
    if (normCardId(def.id) === 'rv_patch') {
      // Makes chosen non-junk card 0-cost (`free = true`) for its next play this turn -> pick highest-cost impactful card!
      const patchCost = Number(b.cost(card)) || 0;
      const minTargetCost = patchCost >= 1 ? 2 : 1;
      const candidates = others
        .map(c => {
          if (c.neg || c.free || isCardLocked(b, c)) return null;
          const d = CARDS?.[c.id];
          if (!d || d.type === 'junk' || d.cost === 'X') return null;
          const curC = Number(b.cost(c)) || 0;
          if (curC < minTargetCost) return null;
          const v = evalCopyTargetValue(b, c, ctx);
          if (v <= 0) return null;
          return { c, score: curC * 100 + v * 0.6 };
        })
        .filter(Boolean);
      if (!candidates.length) return null;
      candidates.sort((a, c) => c.score - a.score);
      return candidates[0].c.uid;
    }
    if (def.id === 'x_paste') {
      // Echo replays the picked attack `cost` times for free (`echo = max(1, +cost)`):
      // skip 0-cost (0 extra hits, 0E saved), already-echoed attacks, and 1-cost attacks when `x_paste` costs >=1
      // unless a free extra card play still triggers `dongle` / `d_effect` / `fork_army`!
      const pasteCost = Number(b.cost(card)) || 0;
      const freePlayPaysOff = Boolean(
        b.has?.('dongle') || b.player?.st?.effect || b.hand.some(h => h.id === 'fork_army')
      );
      const minTargetCost = pasteCost >= 1 && !freePlayPaysOff ? 2 : 1;
      const candidates = others.filter(c => {
        if (c.neg || isCardLocked(b, c) || (c.echo || 1) >= 2) return false;
        const d = CARDS?.[c.id];
        if (!d || d.cost === 'X' || c.id === 'gc' || c.id === 'x_ship') return false;
        const curC = Number(b.cost(c)) || 0;
        return curC >= minTargetCost;
      });
      if (!candidates.length) return null;
      const alive = b.alive();
      const rawRefFoe =
        alive.find(e => !e.def?.ultra && e.id !== 'deepfake_x' && !(e.id === 'uturn' && (e.st?.flip || 0) > 0)) ||
        alive[0];
      const refFoe = rawRefFoe?.slim ? { ...rawRefFoe, slim: false } : rawRefFoe;
      const pasteVal = c => {
        const d = CARDS[c.id];
        const curC = Number(b.cost(c)) || 0;
        const baseDmg = estimateCardDamage(b, c, d, getCardStats(b, c, d), refFoe);
        const craftBonus = d.id === 'hand_masterpiece' && (b.player?.st?.craft || 0) >= 2 && curC >= 2
          ? (b.player.st.craft || 0) * 25
          : 0;
        return baseDmg * Math.max(0, curC - 1) + curC * 10 + craftBonus;
      };
      candidates.sort((a, c) => pasteVal(c) - pasteVal(a));
      return candidates[0].uid;
    }
    const defBaseId = def.pic || def.id;
    if (defBaseId === 'clone' || defBaseId === 'fork_fork') {
      const isLiveLoopCard = def.id === 'clone' || def.id === 'fork_fork';
      if (isLiveLoopCard && superLoopPick === 'fork_fork') {
        const forkTargets = others.filter(
          c => c.id === 'fork_fork' && c.up && !c.neg && !isCardLocked(b, c)
        );
        if (forkTargets.length) {
          forkTargets.sort((a, c) => Number(!!a.temp) - Number(!!c.temp));
          return forkTargets[0].uid;
        }
      }
      if (isLiveLoopCard && (allowCloneLoop || superLoopPick === 'clone')) {
        const cloneTargets = others.filter(c => c.id === 'clone' && !c.neg && !isCardLocked(b, c));
        if (cloneTargets.length) {
          // Prefer keeping a permanent (`!c.temp`) upgraded `clone+` as the template target!
          cloneTargets.sort((a, c) => (Number(!!a.temp) - Number(!!c.temp)) || (Number(!!c.up) - Number(!!a.up)));
          return cloneTargets[0].uid;
        }
      }
      // Value-based selection across non-loop targets (allows `clone`/`prod_clone` -> `fork_upstream`, blocks `clone`/`fork_fork`/`transmute`)
      const scored = [];
      const xPumpOnly = Boolean(isLiveLoopCard && superLoopPick === 'payload' && ctx?.cloneLoop?.xCostSuperPumpActive);
      const drawTutorOnly = Boolean(isLiveLoopCard && superLoopPick === 'payload' && ctx?.cloneLoop?.hasSuperLoopDrawTutor);
      for (const c of others) {
        const cd = CARDS?.[c.id];
        const cBase = cd?.pic || normCardId(c.id);
        if (cBase === 'clone' || cBase === 'fork_fork' || cBase === 'transmute') continue;
        if (cBase === 'fork_upstream' && defBaseId !== 'clone') continue;
        if (superLoopPick === 'payload' && (cBase === 'fork_upstream' || cd?.type === 'power')) continue;
        if (xPumpOnly) {
          const cst = cd ? getCardStats(b, c, cd) : {};
          const cEn =
            !cd || cBase === 'later' || cBase === 'nt_offline' || cd.id === 'bl_skip' || cd.id === 'dk_shutdown' || cd.id === 'dk_nap' || cd.id === 'ds_upper' || cd.id === 'op_last'
              ? 0
              : cd.id === 'op_tempo'
                ? (b.flags?.hits || 0)
                : (cst.en || cst.e || 0);
          if (cEn <= 0) continue;
        } else if (drawTutorOnly) {
          const cst = cd ? getCardStats(b, c, cd) : {};
          if (!cd || cd.id === 'd_npm' || (cst.draw || 0) < 2) continue;
        }
        const v = evalCopyTargetValue(b, c, ctx);
        if (v > 0) scored.push({ c, v });
      }
      if (!scored.length) return null;
      scored.sort((a, c) => c.v - a.v || (Number(!!c.c.up) - Number(!!a.c.up)));
      return scored[0].c.uid;
    }
    if (def.id === 'transmute') {
      const candidates = others.filter(c => getTransmuteTargetRank(b, c) < Infinity);
      if (!candidates.length) return null;
      candidates.sort(
        (a, c) =>
          getTransmuteTargetRank(b, a) - getTransmuteTargetRank(b, c) ||
          (Number(!!a.up) - Number(!!c.up))
      );
      return candidates[0].uid;
    }
    if (def.id === 'st_cold') {
      // Cold-wallet retain with -1 cost next turn: prefer expensive unplayable cards!
      // In V13 endTurn, `kw: ['stay']` (e.g. `st_hodl`) & `diamond` short-circuit before `c.cold` (0 discount!),
      // and `kw: ['borrow']` already retains & discounts -1 cost for free.
      const coldCost = Number(b.cost(card)) || 0;
      const remAfterCold = Math.max(0, (b.energy || 0) - coldCost);
      const coldVal = c => {
        const d = CARDS?.[c.id];
        if (!d || d.type === 'junk' || c.neg || c.temp) return -100;
        const curC = Number(b.cost(c)) || 0;
        const wastedCold = Boolean(
          c.cold ||
            d.kw?.includes('stay') ||
            d.kw?.includes('borrow') ||
            b.player?.st?.diamond
        );
        const unplayableBonus = !b.canPlay(c) || curC > remAfterCold ? 70 : 0;
        const val = Math.max(0, evalCopyTargetValue(b, c, ctx));
        return curC * 45 + unplayableBonus + val * 0.5 - (wastedCold ? 120 : 0);
      };
      const sorted = others.slice().sort((a, c) => coldVal(c) - coldVal(a));
      return sorted[0].uid;
    }
    if (defBaseId === 'lq_swap' || defBaseId === 'lq_burn') {
      // Discard (`lq_swap`) or permanently exhaust (`lq_burn`) worst card in hand:
      // Fake news (`fn_pnp` first!) > junk / `ap_drop` > negated cards > full-HP `bankrupt` > weak starters!
      const dumpRank = c => {
        const d = CARDS?.[c.id];
        if (!d) return 50;
        if (c.id === 'fn_pnp') return 0; // Unplayable fake news -> top dump/burn target!
        if (d.fake) return 1;            // Avoids panic sell AND burns fake news for +1 liq + draw!
        if (c.neg) return 2;
        if (c.id === 'ap_drop') return 3;
        if (isJunkCard(CARDS, c.id)) return 4;
        if (c.id === 'bankrupt' && (b.player?.hp || 0) >= (b.player?.maxHp || 75) * 0.85) return 5;
        if (BASIC_FILLERS.has(normCardId(c.id))) return 10;
        if (d.rarity === 'common') return 20;
        if (d.rarity === 'uncommon') return 30;
        return 60 + Math.max(0, evalCopyTargetValue(b, c, ctx));
      };
      const sorted = others.slice().sort((a, c) => dumpRank(a) - dumpRank(c) || (Number(!!a.up) - Number(!!c.up)));
      // Never burn (`lq_burn`) an epic/legendary/rare core card just for +1 liq when hand has nothing disposable!
      if (defBaseId === 'lq_burn' && dumpRank(sorted[0]) >= 60) return null;
      return sorted[0].uid;
    }
    return others[0].uid;
  };


  return {
    getTransmuteTargetRank,
    evalCopyTargetValue,
    pickSecondaryCard,
  };
}
