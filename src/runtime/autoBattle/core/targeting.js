// Single-target enemy selection pipeline for Auto Battle & Play Advisor.

export function createTargetingHelper(S, damageHelpers) {
  const { CARDS } = S;
  const {
    enemyKind,
    normCardId,
    stripsBlock,
    cracksShellInstant,
    getCardTotalHits,
    simBargainKill,
    getEnemyThreat,
    willEnemyRevive,
    isSureOrAoe,
    canMissTarget,
    estimateCardDamage,
  } = damageHelpers;

  const pickBestTarget = (b, card, def, stats, alive, junkCount = 0, rawCost = null, handJunk = 0) => {
    if (!alive.length) return -1;
    if (def.target !== 'enemy') return -1;
    const id = def.pic || def.id;

    if (id === 'd_quit' || id === 'inj_roleplay' || id === 'fc_unplug' || id === 'ad_freeze') {
      const pool = alive.filter(e => e.id !== 'deepfake_x');
      const list = pool.length ? pool : alive;
      const cancelScore = e => {
        if (e.move?.kind === 'sleep' || e.intent?.kind === 'sleep') return -1;
        const th = getEnemyThreat(b, e);
        const intentBonus =
          (e.id === 'shitcoin' && e.key === 'rug' ? 40 : 0) +
          (e.id === 'hotlist' && e.key === 'boom' ? 35 : 0) +
          (e.id === 'spcx' && e.key === 'launch' ? 30 : 0) +
          (e.id === 'gradle' && e.key === 'done' ? 35 : 0) +
          (e.id === 'gradle' && e.key === 'cage' ? 24 : 0) +
          (e.id === 'gradle' && (e.key === 'fetch' || e.key === 'heap') ? 22 : 0) +
          (e.id === 'hrcrab' && e.key === 'fire' ? 42 : 0) +
          (e.id === 'leader' && e.key === 'memcpy' ? 32 : 0) +
          (e.id === 'leader' && (e.key === 'refactor' || e.key === 'assert') ? 26 : 0) +
          (e.id === 'conductor' && (e.key === 'merge' || e.key === 'swarm') ? 30 : 0) +
          (e.id === 'conductor' && e.key === 'undo' ? 22 : 0) +
          (e.id === 'ceo' && e.key === 'swarm' ? 34 : 0) +
          (e.id === 'ceo' && (e.key === 'fold' || e.key === 'roadshow') ? 24 : 0) +
          (e.id === 'reviewer' && (e.key === 'privacy' || e.key === 'meta' || e.key === 'recheck') ? 27 : 0) +
          (e.id === 'bundle' && e.key === 'ship' ? 24 : 0) +
          (e.id === 'permit' && e.key === 'ask' ? 24 : 0) +
          (e.id === 'yolo' && e.key === 'rm' ? 24 : 0);
        return th + intentBonus;
      };
      return list.reduce((best, e) => (cancelScore(e) > cancelScore(best) ? e : best), list[0]).i;
    }
    if (id === 'st_halving') {
      const pool = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
      const list = pool.length ? pool : alive;
      return list.reduce((best, e) => (e.hp > best.hp ? e : best), list[0]).i;
    }
    if (id === 'inj_system') {
      const ag = alive.find(e => e.id === 'agent' && !e.st?.inject);
      if (ag) return ag.i;
      const nonInj = alive.filter(e => !e.st?.inject);
      const pool = nonInj.length ? nonInj : alive;
      return pool.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), pool[0]).i;
    }
    if (id === 'inj_ignore' || id === 'inj_err' || id === 'rv_inject') {
      const confAdd = stats.conf || stats.confuse || 1;
      const eligible = alive.filter(e => !e.def?.ultra && !e.st?.inject && getEnemyThreat(b, e) > 0);
      const pool = eligible.length ? eligible : alive.filter(e => !e.def?.ultra);
      const list = pool.length ? pool : alive;
      const confSaved = e => {
        const th = getEnemyThreat(b, e);
        if (th <= 0) return 0;
        const iv = b.intentView?.(e);
        const rawTimes =
          iv && iv.dmg != null
            ? (iv.times || 1)
            : e.move?.dmg != null
              ? (typeof e.move.times === 'function' ? e.move.times(b, e) : (e.move.times || 1))
              : 1;
        const effTimes = Math.max(1, rawTimes - (e.st?.confuse || 0));
        const perHit = th / effTimes;
        return perHit * Math.min(effTimes, confAdd);
      };
      return list.reduce((best, e) => (confSaved(e) > confSaved(best) ? e : best), list[0]).i;
    }
    if (id === 'd_reboot') {
      return alive.reduce((best, e) => ((e.st?.pride || 0) > (best.st?.pride || 0) ? e : best), alive[0]).i;
    }
    if (id === 'bench') {
      return alive.reduce((best, e) => ((e.st?.riir || 0) > (best.st?.riir || 0) ? e : best), alive[0]).i;
    }
    if (id === 'x_same') {
      return alive.reduce((best, e) => ((e.block || 0) > (best.block || 0) ? e : best), alive[0]).i;
    }
    if (normCardId(def.id) === 'dk_torch') {
      // Prioritize applying `vuln` onto un-risen non-vuln zombies (prevents 50% revive!), else highest-threat non-vuln foe
      const zombies = alive.filter(e => e.def?.zombie && willEnemyRevive(b, e));
      if (zombies.length) {
        return zombies.reduce(
          (best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) || (getEnemyThreat(b, e) === getEnemyThreat(b, best) && e.hp < best.hp) ? e : best),
          zombies[0]
        ).i;
      }
      const nonVuln = alive.filter(e => !(e.st?.vuln >= 2));
      const pool = nonVuln.length ? nonVuln : alive;
      return pool.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), pool[0]).i;
    }
    if (def.id === 'op_mark') {
      const nonVuln = alive.filter(e => !(e.st?.vuln >= 2) && !e.def?.ultra);
      const pool = nonVuln.length ? nonVuln : alive;
      const isLiveMark = Boolean(b.live || b.rule?.live || b.rule?.dash);
      const markScore = e =>
        e.hp +
        getEnemyThreat(b, e) * 2 +
        (isLiveMark && Number.isFinite(e.cd) && getEnemyThreat(b, e) > 0 && e.cd <= 3.5 ? 25 - e.cd * 4 : 0);
      return pool.reduce((best, e) => (markScore(e) > markScore(best) ? e : best), pool[0]).i;
    }
    if (id === 'rfc' || id === 'p_degrade') {
      // Lowering enemy pride saves `down * times` damage — prefer multi-hit attackers!
      const rfcVal = e => {
        const th = getEnemyThreat(b, e);
        const mv = e.move;
        const hits = mv?.dmg != null ? (typeof mv.times === 'function' ? mv.times(b, e) : (mv.times || 1)) : 0;
        return hits * 100 + th;
      };
      return alive.reduce((best, e) => (rfcVal(e) > rfcVal(best) ? e : best), alive[0]).i;
    }

    const isLiveTarget = Boolean(b.live || b.rule?.live || b.rule?.dash);
    // For attacks: single-target attacks are forcibly redirected to `taunt` enemies (`trial`, `starlink`) by BattleEngine!
    if (def.type === 'attack' || stats.dmg != null) {
      const taunters = def.type === 'attack' ? alive.filter(e => e.def?.taunt) : [];
      const validFoes = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x' && !(e.id === 'uturn' && (e.st?.flip || 0) > 0));
      const nonFake = alive.filter(e => !e.def?.ultra && e.id !== 'deepfake_x');
      const nonUltra = validFoes.length ? validFoes : nonFake;
      const basePool = taunters.length ? taunters : (nonUltra.length ? nonUltra : alive);

      const hasNonMinionBoss = basePool.some(e => !e.def?.minion && !e.def?.ultra);
      const normDefId = normCardId(def.id);
      let bestKill = null;
      let bestKillThreat = -1;
      for (const e of basePool) {
        const isRawMinion = def.id === 'ad_uninstall' && e.def?.minion;
        const isRawExecute =
          def.id === 'rv_key' && !e.def?.boss && e.hp <= (e.maxHp || e.hp) * 0.3 && !(e.st?.shell > 0);
        const isRawBypass = Boolean(
          isRawMinion || isRawExecute || normDefId === 'ad_flash' || b.player?.st?.rooted
        );
        if (!isRawMinion && !isRawExecute && normDefId !== 'ad_flash' && canMissTarget(def, e)) continue;
        if (willEnemyRevive(b, e)) continue; // Unrevived `php`/`old`/`preload`/non-vuln zombie resurrects instead of dying
        if (e.def?.ultra) continue;
        let preBlk = e.block || 0;
        let preShell = e.st?.shell || 0;
        if (isRawBypass || cracksShellInstant(def.id)) {
          preBlk = 0;
          preShell = 0;
        } else if (def.id === 'rv_hook') {
          const steal = stats.steal || 8;
          preBlk = Math.max(0, preBlk - steal);
          preShell = Math.max(0, preShell - Math.max(0, steal - (e.block || 0)));
        } else if (def.id === 'rv_unpack') {
          preShell = Math.max(0, preShell - (stats.shell || 18));
        } else if (stripsBlock(def.id)) {
          preBlk = 0;
        }
        const effHp = e.hp + preBlk + preShell;
        const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
        const totalHits = getCardTotalHits(b, card, def, stats, junkCount, rawCost, handJunk);
        if (simBargainKill(e, dmg, preBlk, preShell, totalHits)) {
          const rawTh = getEnemyThreat(b, e);
          // Avoid wasting a massive boss nuke overkilling a tiny low-threat minion while a boss is alive!
          if (
            e.def?.minion &&
            !e.def?.taunt &&
            !isRawMinion &&
            e.id !== 'zhufan' &&
            e.id !== 'beacon' &&
            hasNonMinionBoss &&
            rawTh <= 6 &&
            effHp <= 14 &&
            dmg >= Math.max(20, effHp * 2.5)
          ) {
            continue;
          }
          const lockedCard = (b.hand || []).find(c => c.lock === e.i);
          const lockUnlockVal = lockedCard
            ? 35 + (Number(b.cost?.(lockedCard)) || 1) * 20
            : (e.st?.holding ? 30 : 0);
          const citeBonus =
            enemyKind(e) === 'cite' &&
            (b.player?.st?.rule_atk || b.player?.st?.rule_skill || b.player?.st?.rule_many || b.player?.st?.rule_save)
              ? 60
              : 0;
          const fanCoverBonus = e.id === 'fan_sign' && e.key === 'cover' ? 6 : 0;
          const ch4KillBonus =
            (e.id === 'legal' || e.id === 'finance' ? 65 : 0) +
            (e.id === 'beacon' ? 50 : 0) +
            (e.id === 'wakeup' ? 28 : 0) +
            (e.id === 'cursorling' && alive.some(x => x.id === 'conductor') ? 22 : 0) +
            ((b.player?.st?.perm || 0) === e.i + 1 ? 55 : 0);
          const opsKillBonus =
            (e.def?.hang ? (e.id === 'gun_purge' ? 75 : 32) : 0) +
            (e.st?.siren === 1 ? 35 : (e.st?.siren === 2 ? 12 : 0)) +
            (e.id === 'k9' && e.key === 'bark' ? 28 : 0) +
            (e.id === 'sniper' && e.key === 'shot' ? 32 : 0) +
            (e.def?.urge ? 25 : 0);
          const cdKillBonus =
            isLiveTarget && Number.isFinite(e.cd) && rawTh > 0
              ? (e.cd <= 2 ? 45 : e.cd <= 3.5 ? 25 : Math.max(0, Math.round(12 - e.cd)))
              : 0;
          const th =
            rawTh +
            (e.id === 'bash' ? 25 : 0) +
            (e.id === 'zhufan' ? 35 : 0) +
            lockUnlockVal +
            citeBonus +
            fanCoverBonus +
            ch4KillBonus +
            opsKillBonus +
            cdKillBonus;
          if (!bestKill || th > bestKillThreat || (th === bestKillThreat && e.hp > bestKill.hp)) {
            bestKill = e;
            bestKillThreat = th;
          }
        }
      }
      if (bestKill) return bestKill.i;

      // Chapter 4 specialized targeting: `ad_uninstall` (minions), `rv_key` (<=30% boss), `rv_unpack` (shell), `rv_hook` (block+shell)
      if (def.id === 'ad_uninstall') {
        const minions = basePool.filter(e => e.def?.minion);
        if (minions.length) {
          const minScore = e =>
            (e.id === 'legal' || e.id === 'finance' ? 200 : e.id === 'beacon' ? 140 : e.id === 'scaffold' ? 110 : 40) +
            e.hp +
            getEnemyThreat(b, e) * 3;
          return minions.reduce((best, e) => (minScore(e) > minScore(best) ? e : best), minions[0]).i;
        }
      }
      if (def.id === 'rv_key' && !taunters.length) {
        const keyTargets = basePool.filter(e => e.hp <= (e.maxHp || e.hp) * 0.3 && !(e.st?.shell > 0));
        if (keyTargets.length) {
          return keyTargets.reduce((best, e) => (e.hp > best.hp ? e : best), keyTargets[0]).i;
        }
      }
      if (def.id === 'rv_unpack' && !taunters.length) {
        const shelled = basePool.filter(e => (e.st?.shell || 0) > 0);
        if (shelled.length) {
          return shelled.reduce((best, e) => ((e.st?.shell || 0) > (best.st?.shell || 0) ? e : best), shelled[0]).i;
        }
      }
      if (def.id === 'rv_hook' && !taunters.length) {
        const hooked = basePool.filter(e => (e.block || 0) + (e.st?.shell || 0) > 0);
        if (hooked.length) {
          const hookVal = e => (e.id === 'leader' && e.block > 0 ? 100 : 0) + (e.block || 0) + (e.st?.shell || 0);
          return hooked.reduce((best, e) => (hookVal(e) > hookVal(best) ? e : best), hooked[0]).i;
        }
      }

      // Interrupt a zombie charging 26-dmg `maul` (`e.st.lunge`) -> flinches attack AND applies `vuln 1`!
      // Check both immediate single-card break AND focusing the lunger for a multi-card interrupt!
      if (!taunters.length) {
        const lunger = basePool.find(e => {
          if (!(e.st?.lunge > 0) || canMissTarget(def, e)) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          return dmg >= e.st.lunge;
        });
        if (lunger) return lunger.i;
      }

      // Single-target vuln attacks (`dk_smack`, `ds_kick`, `deprecated`, `p_light`): apply `vuln` onto a lunging zombie or un-risen zombie!
      if (stats.vuln > 0 && !taunters.length) {
        const lungingNonVuln = basePool.find(e => (e.st?.lunge || 0) > 0 && !(e.st?.vuln > 0));
        if (lungingNonVuln) return lungingNonVuln.i;
        const nonVulnZombies = basePool.filter(e => e.def?.zombie && willEnemyRevive(b, e));
        if (nonVulnZombies.length) {
          // Prefer one that survives this hit so `status('vuln')` sticks BEFORE lethal!
          const surviving = nonVulnZombies.filter(e => {
            const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
            return dmg < e.hp + (e.block || 0) + (e.st?.shell || 0);
          });
          const zPool = surviving.length ? surviving : nonVulnZombies;
          return zPool.reduce((best, e) => (e.hp < best.hp ? e : best), zPool[0]).i;
        }
      }

      // `fork_alt` strips BOTH shell & block; `dk_crowbar` / `ds_charge` strip `block` only!
      if (cracksShellInstant(def.id) && !taunters.length) {
        const shelled = basePool.filter(e => (e.st?.shell || 0) > 0 || (e.block || 0) > 0);
        if (shelled.length) {
          return shelled.reduce(
            (best, e) => ((e.st?.shell || 0) * 2 + (e.block || 0) > (best.st?.shell || 0) * 2 + (best.block || 0) ? e : best),
            shelled[0]
          ).i;
        }
      } else if (stripsBlock(def.id) && !taunters.length) {
        const blocked = basePool.filter(e => (e.block || 0) >= 8);
        if (blocked.length) {
          return blocked.reduce((best, e) => ((e.block || 0) > (best.block || 0) ? e : best), blocked[0]).i;
        }
      }

      // Next: prefer cracking `indie`/`spcx`/`gradle`/`webview`/`wall`/`wrapper`/`riot` shell right now (unless rooted/raw bypasses shell!)
      if (!taunters.length && !b.player?.st?.rooted && normDefId !== 'ad_flash') {
        const crackable = basePool.find(e => {
          const kind = enemyKind(e);
          if (!(e.st?.shell > 0) || !['indie', 'wrapper', 'spcx', 'riot', 'gradle', 'webview', 'wall'].includes(kind) || canMissTarget(def, e)) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          let preBlk = stripsBlock(def.id) ? 0 : (e.block || 0);
          let preShell = e.st.shell;
          if (def.id === 'rv_hook') {
            const steal = stats.steal || 8;
            preBlk = Math.max(0, (e.block || 0) - steal);
            preShell = Math.max(0, preShell - Math.max(0, steal - (e.block || 0)));
          } else if (def.id === 'rv_unpack') {
            preShell = Math.max(0, preShell - (stats.shell || 18));
          }
          return cracksShellInstant(def.id) || preShell === 0 || dmg >= preBlk + preShell;
        });
        if (crackable) return crackable.i;
      }

      // Chapter 3 Hard Mode (`ops`) & `mysql` high-priority interrupts BEFORE conditional dmg targeters:
      // 1) In `purge` realtime escape battle, dropped Alameda turrets (`gun_purge` 42 HP / 24 dmg, `gun_beam`, `gun_volt`, `gun_pulse`)
      //    must be focus-fired immediately to cancel their shot and collect +6 HP mend!
      // 2) `sniper` charging `shot` (24 dmg): flinch it by reaching `heads(12, 0.5)` HP dmg this turn!
      // 3) `mysql` charging 30-dmg `out` (`scan >= 0`): cut its query at 26 cumulative HP dmg!
      // 4) `op_quiet`: silence lowest active `siren` (preferring repeating `captain` on ties)!
      // 5) `op_pop` / `op_exec` / `op_back` conditional dmg multipliers; `faith` urge sobering; `k9` `bark` alarm accelerator!
      if (!taunters.length) {
        const turrets = basePool.filter(e => e.def?.hang);
        if (turrets.length) {
          const turretPrio = e =>
            (e.id === 'gun_purge' ? 1000 : getEnemyThreat(b, e) * 20) - (Number.isFinite(e.cd) ? e.cd * 10 : 0) - e.hp;
          return turrets.reduce((best, e) => (turretPrio(e) > turretPrio(best) ? e : best), turrets[0]).i;
        }
        const shootingSniper = basePool.find(e => e.id === 'sniper' && (e.key === 'shot' || (getEnemyThreat(b, e) >= 18 && !e.st?.inject)) && !canMissTarget(def, e));
        if (shootingSniper) return shootingSniper.i;
        const cuttableMysql = basePool.find(e => {
          if (e.id !== 'mysql' || (e.scan ?? 0) < 0 || canMissTarget(def, e)) return false;
          if (e.key !== 'out' && getEnemyThreat(b, e) < 20) return false;
          const d = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const hpDmg = Math.max(0, d - (stripsBlock(def.id) ? 0 : (e.block || 0)));
          return (e.scan || 0) + hpDmg >= 26;
        });
        if (cuttableMysql) return cuttableMysql.i;
      }
      if (def.id === 'op_quiet' && !taunters.length) {
        const sirens = basePool.filter(e => (e.st?.siren || 0) > 0);
        if (sirens.length) {
          return sirens.reduce((best, e) => {
            if (e.st.siren !== best.st.siren) return e.st.siren < best.st.siren ? e : best;
            const eCap = e.def?.again ? 1 : 0;
            const bCap = best.def?.again ? 1 : 0;
            if (eCap !== bCap) return eCap > bCap ? e : best;
            return getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best;
          }, sirens[0]).i;
        }
      }
      if (def.id === 'op_pop' && !taunters.length) {
        const vulns = basePool.filter(e => (e.st?.vuln || 0) > 0);
        if (vulns.length) {
          return vulns.reduce((best, e) => (e.st.vuln > best.st.vuln ? e : best), vulns[0]).i;
        }
      }
      if (def.id === 'op_exec' && !taunters.length) {
        const halfHp = basePool.filter(e => e.hp <= (e.maxHp || e.hp) / 2);
        if (halfHp.length) {
          return halfHp.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), halfHp[0]).i;
        }
      }
      if (def.id === 'op_back' && !taunters.length) {
        const nonAtk = basePool.filter(e => e.move?.dmg == null);
        if (nonAtk.length) {
          return nonAtk.reduce((best, e) => (e.hp > best.hp ? e : best), nonAtk[0]).i;
        }
      }
      if (!taunters.length) {
        if ((b.hand || []).some(c => c.urge != null)) {
          const faithFoe = basePool.find(e => e.def?.urge || e.id === 'faith');
          if (faithFoe) return faithFoe.i;
        }
        const urgentSiren = basePool.find(e => e.st?.siren === 1);
        if (urgentSiren) return urgentSiren.i;
        // `k9` casting `bark` reduces EVERY enemy's siren by 1 -> eliminate before it triggers `siren === 2` alarms!
        if (alive.some(e => e.st?.siren === 2)) {
          const barkingK9 = basePool.find(e => e.id === 'k9' && e.key === 'bark');
          if (barkingK9) return barkingK9.i;
        }
      }

      // Chapter 3 priority targets: `fc_audit` (strip block + pride), `lq_drain` (steal pride), `lv_force` (2x on <=50% HP),
      // `lv_short` (weak on attacking foe), `paperhand` (about to flee with stolen gold!), `tsla` (`brakes` stun!), `auntie` (team heal/buff)!
      if (def.id === 'fc_audit' && !taunters.length) {
        const audited = basePool.filter(e => (e.block || 0) >= 6 || (e.st?.pride || 0) >= 2);
        if (audited.length) {
          return audited.reduce((best, e) => ((e.block || 0) + (e.st?.pride || 0) * 5 > (best.block || 0) + (best.st?.pride || 0) * 5 ? e : best), audited[0]).i;
        }
      }
      if (def.id === 'lq_drain' && !taunters.length) {
        const proud = basePool.filter(e => (e.st?.pride || 0) > 0);
        if (proud.length) return proud.reduce((best, e) => ((e.st?.pride || 0) > (best.st?.pride || 0) ? e : best), proud[0]).i;
      }
      if (id === 'lv_force' && !taunters.length) {
        const halfHp = basePool.filter(e => {
          const maxHp = e.maxHp || e.hp || 1;
          if (e.hp * 2 <= maxHp) return true;
          let hit1 = b.outgoing(stats.dmg || 10);
          if (e.st?.vuln) hit1 = Math.floor(hit1 * 1.5);
          const hpAfter1 = e.hp - Math.max(0, hit1 - (e.block || 0));
          return hpAfter1 > 0 && hpAfter1 * 2 <= maxHp;
        });
        if (halfHp.length) return halfHp.reduce((best, e) => (getEnemyThreat(b, e) > getEnemyThreat(b, best) ? e : best), halfHp[0]).i;
      }
      if (def.id === 'lv_short' && !taunters.length) {
        const attackers = basePool.filter(e => e.move?.dmg != null && !(e.st?.weak > 0));
        if (attackers.length) {
          const shortScore = e =>
            getEnemyThreat(b, e) +
            (isLiveTarget && Number.isFinite(e.cd) ? Math.max(0, 30 - e.cd * 6) : 0);
          return attackers.reduce((best, e) => (shortScore(e) > shortScore(best) ? e : best), attackers[0]).i;
        }
      }
      if (!taunters.length) {
        if (b.live) {
          // In Alameda live battle: eliminate `pinbot` (16 dmg + random price spike) > `debtbot` (steals 1E) > `copybot`!
          const pin = basePool.find(e => e.id === 'pinbot');
          if (pin) return pin.i;
          const debtb = basePool.find(e => e.id === 'debtbot');
          if (debtb) return debtb.i;
        }
        const fleeingPaper = basePool.find(e => e.id === 'paperhand' && (e.key === 'run' || (e.st?.loot || 0) > 0));
        if (fleeingPaper) return fleeingPaper.i;
        const braker = basePool.find(e => e.id === 'tsla' && (e.st?.brakes || 0) > 0 && !canMissTarget(def, e));
        if (braker) return braker.i;
        const aunt = basePool.find(e => e.id === 'auntie');
        if (aunt && basePool.length >= 2) return aunt.i;
      }

      // Next: prevent `clonecrab`/`zb_clone`/`fragment` split if a single non-multi hit drops it below 6 HP (`hp - dmg < 6`)!
      const isSingleNonMultiHit =
        def.cost !== 'X' &&
        (stats.times || 1) === 1 &&
        def.id !== 'nt_term' &&
        !b.player?.st?.macro &&
        (card?.echo || 1) === 1;
      if (!taunters.length && isSingleNonMultiHit && alive.filter(e => enemyKind(e) === 'clonecrab' || e.id === 'fragment').length < 3) {
        const noSplitClone = basePool.find(e => {
          if ((enemyKind(e) !== 'clonecrab' && e.id !== 'fragment') || e.copy || e.hp < 6 || canMissTarget(def, e)) return false;
          const dmg = estimateCardDamage(b, card, def, stats, e, junkCount, rawCost, handJunk);
          const preBlk = stripsBlock(def.id) ? 0 : (e.block || 0);
          const hpAfter = e.hp - Math.max(0, dmg - preBlk);
          return hpAfter < 6;
        });
        if (noSplitClone) return noSplitClone.i;
      }

      // Ch4 priority focus: `beacon` (team pride), `cursorling` (scales conductor tutti/merge), `perm` locker!
      if (!taunters.length) {
        const beacon = basePool.find(e => e.id === 'beacon');
        if (beacon) return beacon.i;
        if (alive.some(e => e.id === 'conductor')) {
          const curs = basePool.find(e => e.id === 'cursorling');
          if (curs) return curs.i;
        }
      }

      // Focus a lunging zombie (`e.st.lunge`) ahead of ordinary non-lethal targets so multi-card combos interrupt its 26-dmg `maul`!
      const partialLunger = !taunters.length ? basePool.find(e => (e.st?.lunge || 0) > 0 && !canMissTarget(def, e)) : null;
      if (partialLunger) return partialLunger.i;

      // Focus Pods first so Kubernetes loses its 50% damage reduction
      const pod = basePool.find(e => e.id === 'pod');
      if (pod && alive.some(e => e.id === 'kubernetes')) return pod.i;

      // Against `inj_jail` (2x damage on confused target): pick a confused enemy!
      if (id === 'inj_jail') {
        const confused = basePool.find(e => e.st?.confuse);
        if (confused) return confused.i;
      }

      // Against `p_suite` (2x hits on weak or vuln target): pick a debuffed enemy!
      if (def.id === 'p_suite') {
        const debuffed = basePool.find(e => e.st?.weak || e.st?.vuln);
        if (debuffed) return debuffed.i;
      }

      // Focus `zhufan` in Ultraman fight (his death crashes valuation by 8%!)
      const zhu = basePool.find(e => e.id === 'zhufan');
      if (zhu) return zhu.i;

      // Against `deadlock`/`zb_deadlock` holding cards: focus the holder with the best locked card & lowest HP so we unlock it fastest!
      const holders = basePool.filter(e => e.st?.holding || (b.hand || []).some(c => c.lock === e.i));
      if (holders.length) {
        const holderScore = e => {
          const lc = (b.hand || []).find(c => c.lock === e.i);
          const lCost = lc ? (Number(b.cost?.(lc)) || 1) : 1;
          const lr = lc ? CARDS?.[lc.id]?.rarity : '';
          const rBonus = lr === 'legendary' ? 24 : lr === 'epic' ? 16 : lr === 'rare' ? 10 : 0;
          return lCost * 18 + rBonus - e.hp * 0.8;
        };
        return holders.reduce((best, e) => (holderScore(e) > holderScore(best) ? e : best), holders[0]).i;
      }

      // Focus `loopagent`/`zb_loop` when `loopn >= 2` and `took` is close to the 15-dmg `^C` reset threshold!
      const rampingLoop = basePool.find(e => enemyKind(e) === 'loopagent' && (e.st?.loopn || 1) >= 2);
      if (rampingLoop) return rampingLoop.i;

      // In `painter` fight: aim heavy single-target nukes (>=20 dmg) directly at `painter` rather than overkilling tiny fans
      if (hasNonMinionBoss && !taunters.length && (stats.dmg || 0) >= 20) {
        const boss = basePool.find(e => !e.def?.minion && !e.def?.ultra && !e.st?.dodge);
        if (boss) return boss.i;
      }

      // Against mixed groups with `e404` (dodge): send `sure` cards onto `e404`, send normal attacks onto non-dodge foes!
      const sureHit = isSureOrAoe(def);
      const dodgeFoe = basePool.find(e => e.st?.dodge);
      const solidFoes = basePool.filter(e => !e.st?.dodge);
      if (sureHit && dodgeFoe) return dodgeFoe.i;
      const pool = !sureHit && solidFoes.length ? solidFoes : basePool;

      if (id === 'x_idle') {
        const idleFoe = pool.find(e => e.move?.dmg == null);
        if (idleFoe) return idleFoe.i;
      }
      if (isLiveTarget) {
        const imminentAtk = pool.filter(e => Number.isFinite(e.cd) && e.cd <= 3.5 && getEnemyThreat(b, e) > 0);
        if (imminentAtk.length) {
          return imminentAtk.reduce(
            (best, e) => (e.cd < best.cd - 0.35 || (Math.abs(e.cd - best.cd) <= 0.35 && e.hp < best.hp) ? e : best),
            imminentAtk[0]
          ).i;
        }
        if (pool.some(e => Number.isFinite(e.cd))) {
          const livePrio = e => e.hp + (Number.isFinite(e.cd) ? e.cd * 2.5 : 0);
          return pool.reduce((best, e) => (livePrio(e) < livePrio(best) ? e : best), pool[0]).i;
        }
      }
      return pool.reduce((best, e) => (e.hp < best.hp ? e : best), pool[0]).i;
    }

    // RIIR bypasses `e404` dodge 100% -> prioritize applying RIIR onto `e404` first!
    if (stats.riir) {
      const dodgeFoe = alive.find(e => e.st?.dodge);
      if (dodgeFoe) return dodgeFoe.i;
    }

    // Weak skills: prioritize highest-threat attacking non-weak enemy (with countdown urgency in real-time battles)!
    if (stats.weak) {
      const weakCands = alive.filter(e => getEnemyThreat(b, e) > 0 && !(e.st?.weak > 0));
      const poolWeak = weakCands.length ? weakCands : alive.filter(e => getEnemyThreat(b, e) > 0);
      if (poolWeak.length) {
        const weakScore = e =>
          getEnemyThreat(b, e) * 2 +
          (isLiveTarget && Number.isFinite(e.cd) ? Math.max(0, 40 - e.cd * 8) : 0);
        return poolWeak.reduce((best, e) => (weakScore(e) > weakScore(best) ? e : best), poolWeak[0]).i;
      }
    }

    // Debuffs: target highest HP alive foe
    return alive.reduce((best, e) => (e.hp > best.hp ? e : best), alive[0]).i;
  };


  return { pickBestTarget };
}
