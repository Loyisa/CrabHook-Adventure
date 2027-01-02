// Shadow DOM ImGui overlay controller: platform layout, drag, tabs, controls, watermark, hotkey.

import { detectMac, detectMobile } from '../config.js';
import { renderOverlayHtml } from './template.js';
import { createAdvisorHud } from './advisorHud.js';

export function mountOverlay({ hack, cfg, saveCfg, getApi, styleCss, version = '' }) {
  let isMobile = detectMobile();
  let isMac = !isMobile && detectMac();
  const verTag = version ? ` v${version}` : '';

  const isToggleKey = e => {
    if (e.repeat) return false;
    if (e.key === 'Insert' || e.code === 'Insert' || e.key === 'Help' || e.code === 'Help') return true;
    return isMac && e.code === 'ShiftRight' && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
  };

  const oldRoot = document.getElementById('crabhook-adv-root');
  if (oldRoot) oldRoot.remove();

  const host = document.createElement('div');
  host.id = 'crabhook-adv-root';
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = renderOverlayHtml(styleCss, version);

  const $s = q => shadow.querySelector(q);
  const $$s = q => [...shadow.querySelectorAll(q)];

  const menuWin = $s('#win');
  const wmEl = $s('#wm');
  const mobBtn = $s('#mob-btn');
  const titleEl = $s('#tt');
  const cardFilterEl = $s('#card-filter');
  const cardSelEl = $s('#card-sel');
  const relicSelEl = $s('#relic-sel');
  const tdSecEl = $s('#td-sec');
  let lastInTower = null;
  const advisorHud = createAdvisorHud({
    layerEl: $s('#adv-layer'),
    cfg,
    getApi,
    isMobileRef: () => isMobile,
  });

  const applyPlatformLayout = () => {
    isMobile = detectMobile();
    isMac = !isMobile && detectMac();
    menuWin.classList.toggle('mobile', isMobile);
    wmEl.classList.toggle('mobile', isMobile);
    mobBtn.style.display = isMobile ? 'block' : 'none';
    titleEl.textContent = isMobile
      ? `CrabHook Adventure${verTag}`
      : isMac
        ? `CrabHook Adventure${verTag} [R-Shift]`
        : `CrabHook Adventure${verTag} [INS]`;
  };
  applyPlatformLayout();
  window.addEventListener('resize', applyPlatformLayout);

  mobBtn.addEventListener('click', () => hack.toggleUI());

  // Stop clicks/keys inside our menu from leaking to game / Vue listeners
  menuWin.addEventListener('pointerdown', e => e.stopPropagation());
  menuWin.addEventListener('mousedown', e => e.stopPropagation());
  menuWin.addEventListener('keydown', e => {
    if (!isToggleKey(e)) e.stopPropagation();
  });

  // Restore saved window state
  menuWin.style.display = cfg.menuOpen ? 'block' : 'none';
  menuWin.classList.toggle('collapsed', !!cfg.menuCollapsed);

  $s('#col').addEventListener('click', e => {
    e.stopPropagation();
    cfg.menuCollapsed = !cfg.menuCollapsed;
    menuWin.classList.toggle('collapsed', cfg.menuCollapsed);
    saveCfg();
  });
  $s('#cls').addEventListener('click', e => {
    e.stopPropagation();
    hack.toggleUI(false);
  });

  // Draggable title bar (desktop + touch)
  let drag = null;
  $s('#tb').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = menuWin.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    $s('#tb').setPointerCapture?.(e.pointerId);
  });
  $s('#tb').addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = Math.max(4, Math.min(window.innerWidth - 60, e.clientX - drag.dx));
    const y = Math.max(4, Math.min(window.innerHeight - 28, e.clientY - drag.dy));
    menuWin.style.left = x + 'px';
    menuWin.style.top = y + 'px';
  });
  const endDrag = () => { drag = null; };
  $s('#tb').addEventListener('pointerup', endDrag);
  $s('#tb').addEventListener('pointercancel', endDrag);

  let lastOnline = null;
  const syncOnlineLock = isOnline => {
    const on = !!isOnline;
    if (on === lastOnline) return;
    lastOnline = on;
    menuWin.classList.toggle('online', on);
    $$s('[data-solo]').forEach(container => {
      if (container.matches('input, select, button')) container.disabled = on;
      container.querySelectorAll('input, select, button').forEach(el => { el.disabled = on; });
    });
    const api = getApi();
    api?.applySpeed?.(cfg.speedMult);
    api?.syncDarkMode?.();
  };

  // Watermark updater
  const updateWatermark = () => {
    const api = getApi();
    const st = api ? api.getState() : null;
    if (st) {
      syncOnlineLock(st.isOnline);
      const inTd = !!st.inTower;
      if (inTd !== lastInTower) {
        lastInTower = inTd;
        tdSecEl?.classList.toggle('hidden', !inTd);
        populateLists();
      }
    }
    wmEl.style.display = cfg.watermark ? 'block' : 'none';
    if (!cfg.watermark) return;
    if (!st) {
      wmEl.innerHTML = `<b>CrabHook Adv${verTag}</b><span class="dim">|</span>Loading...`;
      return;
    }
    const parts = [`<b>CrabHook Adv${verTag}</b>`];
    if (st.isOnline) parts.push('<span class="coop-tag">CO-OP</span>');
    parts.push(`${st.fps} fps`);
    if (st.inRun) {
      if (st.inTower) {
        parts.push(`Wave: ${st.wave}`);
        if (st.homeHp != null) {
          const srvCls = st.homeHp <= Math.max(1, (st.homeMaxHp || 1) * 0.25) ? ' class="hp-low"' : '';
          parts.push(`Srv: <span${srvCls}>${st.homeHp}/${st.homeMaxHp}</span>`);
        }
      }
      const hpCls = st.hp <= Math.max(1, st.maxHp * 0.25) ? ' class="hp-low"' : '';
      parts.push(`HP: <span${hpCls}>${st.hp}/${st.maxHp}</span>`);
      parts.push(`Gold: ${st.gold}`);
      parts.push(`Deck: ${st.deckCount}`);
      parts.push(`Relics: ${st.relicCount}`);
      if (st.darkLight != null) parts.push(`Light: ${st.darkLight}%`);
      if (st.inBattle) {
        if (st.round) parts.push(`Round: ${st.round}`);
        parts.push(`Turn: ${st.turn} (${st.energy}/${st.maxEnergy}E)`);
        if (cfg.autoBattle) parts.push('AUTO');
        else if (cfg.agiBattle) parts.push('HINTS');
      } else if (st.round) {
        parts.push(`Round: ${st.round}`);
      } else if (st.depth) {
        parts.push(`Depth: ${st.depth}`);
      }
    } else {
      parts.push(`Codex: ${st.codexCount}/${st.codexTotal}`);
      parts.push(`Ach: ${st.achCount}/${st.achTotal}`);
    }
    wmEl.innerHTML = parts.join('<span class="dim">|</span>');
  };

  // Tabs
  const activateTab = t => {
    cfg.activeTab = t;
    $$s('.tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    $$s('.pane').forEach(p => p.classList.toggle('active', p.dataset.p === t));
    saveCfg();
  };
  $$s('.tab').forEach(b => b.addEventListener('click', () => activateTab(b.dataset.t)));
  const initialTab = cfg.activeTab === 'world' ? 'run' : cfg.activeTab;
  activateTab(['combat', 'deck', 'run', 'agi', 'misc'].includes(initialTab) ? initialTab : 'combat');

  const agiSubEl = $s('#agi-sub');
  const syncSubGroups = () => {
    agiSubEl?.classList.toggle('hidden', !cfg.agi);
  };
  syncSubGroups();

  // Checkboxes
  $$s('input[type="checkbox"][data-c]').forEach(cb => {
    const k = cb.dataset.c;
    cb.checked = !!cfg[k];
    cb.addEventListener('change', () => {
      cfg[k] = cb.checked;
      saveCfg();
      if (k === 'infEnergy' || k === 'oneShot') getApi()?.syncCombat();
      if (k === 'infLight' || k === 'noDarkness') getApi()?.syncDarkMode?.();
      if (k === 'agi') syncSubGroups();
      if (k === 'agi' || k === 'agiBattle' || k === 'agiPick' || k === 'agiUpgrade' || k === 'agiRemove') advisorHud.update();
      if (k === 'autoBattle' && cfg.autoBattle) getApi()?.stepAutoBattle?.();
      if (k === 'watermark' || k === 'autoBattle' || k === 'agiBattle' || k === 'infLight') updateWatermark();
    });
  });

  // Sliders
  const sDmg = $s('#s-dmg');
  const vDmg = $s('#v-dmg');
  sDmg.value = String(cfg.dmgMult);
  vDmg.textContent = cfg.dmgMult + 'x';
  sDmg.addEventListener('input', () => {
    cfg.dmgMult = Number(sDmg.value) || 1;
    vDmg.textContent = cfg.dmgMult + 'x';
    saveCfg();
    getApi()?.syncCombat();
  });

  const sSpd = $s('#s-spd');
  const vSpd = $s('#v-spd');
  sSpd.value = String(cfg.speedMult);
  vSpd.textContent = Number(cfg.speedMult).toFixed(2) + 'x';
  sSpd.addEventListener('input', () => {
    cfg.speedMult = Number(sSpd.value) || 1;
    vSpd.textContent = cfg.speedMult.toFixed(2) + 'x';
    saveCfg();
    getApi()?.applySpeed(cfg.speedMult);
  });

  // Card & relic dropdowns
  let allCards = [];
  const renderCardOptions = () => {
    const q = (cardFilterEl.value || '').trim().toLowerCase();
    const prev = cardSelEl.value;
    cardSelEl.innerHTML = '';
    for (const c of allCards) {
      const lbl = `${c.name} [${c.id} | ${c.cost}E | ${c.school}]`;
      if (q && !lbl.toLowerCase().includes(q)) continue;
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = lbl;
      cardSelEl.appendChild(opt);
    }
    if (prev && [...cardSelEl.options].some(o => o.value === prev)) cardSelEl.value = prev;
  };
  cardFilterEl.addEventListener('input', renderCardOptions);

  const populateLists = () => {
    const api = getApi();
    if (!api) return;
    allCards = api.getCards();
    renderCardOptions();
    relicSelEl.innerHTML = '';
    for (const r of api.getRelics()) {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.name} [${r.id}]`;
      relicSelEl.appendChild(opt);
    }
  };

  // Combat buttons
  $s('#b-clear-fx').addEventListener('click', () => getApi()?.clearPopupsAndDebuffs());
  $s('#b-win').addEventListener('click', () => getApi()?.instantWin());
  $s('#b-block').addEventListener('click', () => getApi()?.addBlock(999));
  $s('#b-draw').addEventListener('click', () => getApi()?.drawCards(3));
  $s('#b-en').addEventListener('click', () => getApi()?.refillEnergy());

  // Deck & Relic buttons
  $s('#b-card-hand').addEventListener('click', () => getApi()?.addCardToHand(cardSelEl.value, cfg.cardUpgraded));
  $s('#b-card-deck').addEventListener('click', () => getApi()?.addCardToDeck(cardSelEl.value, cfg.cardUpgraded));
  $s('#b-up-all').addEventListener('click', () => getApi()?.upgradeAllDeck());
  $s('#b-purge').addEventListener('click', () => getApi()?.purgeJunk());
  $s('#b-add-relic').addEventListener('click', () => getApi()?.addRelic(relicSelEl.value));
  $s('#b-all-relics').addEventListener('click', () => getApi()?.unlockAllRelics());

  // Run & Exploration buttons
  $s('#b-hp').addEventListener('click', () => getApi()?.setHp($s('#in-hp').value));
  $s('#b-maxhp').addEventListener('click', () => getApi()?.setMaxHp($s('#in-hp').value));
  $s('#b-gold').addEventListener('click', () => getApi()?.setGold($s('#in-gold').value));
  $s('#b-g10k').addEventListener('click', () => getApi()?.addGold(10000));
  $s('#b-g99k').addEventListener('click', () => getApi()?.setGold(99999));
  $s('#b-heal').addEventListener('click', () => getApi()?.fullHeal());
  $s('#b-td-mats').addEventListener('click', () => getApi()?.tdAddMats(9999));
  $s('#b-td-repair').addEventListener('click', () => getApi()?.tdRepairAndRefill());
  $s('#b-td-wave').addEventListener('click', () => getApi()?.tdCallWave());
  $s('#b-map').addEventListener('click', () => getApi()?.revealMap());
  $s('#b-gates').addEventListener('click', () => getApi()?.unlockGates());
  $s('#b-services').addEventListener('click', () => getApi()?.resetWorldServices());
  $s('#b-boss').addEventListener('click', () => getApi()?.fightBoss($s('#boss-sel').value));

  // Meta & Save buttons (2-click confirm on destructive resets)
  $s('#b-codex').addEventListener('click', () => getApi()?.unlockCodex());
  $s('#b-ach').addEventListener('click', () => getApi()?.unlockAchievements());
  $s('#b-endless').addEventListener('click', () => getApi()?.unlockEndless());

  const bindConfirm = (btn, origLabel, fn) => {
    let armed = false;
    let timer = 0;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = 'Confirm?';
        timer = setTimeout(() => { armed = false; btn.textContent = origLabel; }, 3000);
      } else {
        clearTimeout(timer);
        armed = false;
        btn.textContent = origLabel;
        fn();
      }
    });
  };
  bindConfirm($s('#b-reset-run'), 'Reset Run', () => getApi()?.resetRunSave());
  bindConfirm($s('#b-reset-meta'), 'Reset Meta', () => getApi()?.resetMetaSave());

  const sync = full => {
    if (full) populateLists();
    updateWatermark();
  };

  if (getApi()) populateLists();
  updateWatermark();
  advisorHud.update();
  setInterval(() => {
    if (document.hidden) return;
    updateWatermark();
    advisorHud.update();
  }, 150);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      updateWatermark();
      advisorHud.update();
    }
  });
  window.addEventListener('resize', () => {
    if (!document.hidden) advisorHud.update();
  });
  const scheduleAdvisorRefresh = delay => {
    if (cfg.agi || cfg.agiBattle) {
      setTimeout(() => {
        if (!document.hidden) advisorHud.update();
      }, delay);
    }
  };
  window.addEventListener('click', () => scheduleAdvisorRefresh(60), true);
  window.addEventListener('pointerdown', () => scheduleAdvisorRefresh(20), true);
  window.addEventListener('pointerup', () => scheduleAdvisorRefresh(60), true);
  window.addEventListener('keyup', () => scheduleAdvisorRefresh(60), true);

  // Global toggle hotkey (INS / macOS Right Shift)
  window.addEventListener('keydown', e => {
    if (isToggleKey(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      hack.toggleUI();
    }
  }, true);

  return { menuWin, sync };
}
