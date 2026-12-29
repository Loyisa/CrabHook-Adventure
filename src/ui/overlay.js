import { format, msg } from '../lang/index.js';
import { bindTemplate, mountLanguagePicker } from './language.js';
import { bindTouch, panelSize } from './gestures.js';
import { pickers } from './pickers.js';
import { controls } from './controls.js';
const schools = {
  adb: 'ui.debugging',
  filt: 'ui.filtering',
  rev: 'ui.reverse_engineering',
  nat: 'ui.native',
  soft: 'ui.bloatware',
  own: 'ui.ownership',
  riir: 'ui.crusade',
  unsafe: 'ui.corruption',
  neutral: 'ui.neutral',
  junk: 'ui.junk',
  dirty: 'ui.dirty_code',
  ai: 'ui.ai_slop',
  hand: 'ui.handwritten',
  fork: 'ui.open_source',
  inject: 'ui.injection',
  tab: 'ui.autocomplete',
  short: 'ui.short',
  sense: 'ui.common_sense',
  deepseek: 'ui.deepseek',
  lever: 'ui.leverage',
  stake: 'ui.staking',
  pool: 'ui.liquidity',
  check: 'ui.fact_check',
  fake: 'ui.fake_news',
  trade: 'ui.trade',
  blood: 'ui.blood',
  shade: 'ui.stealth',
  kill: 'ui.kill',
  tank: 'ui.tank',
  priest: 'ui.heal',
};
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
  bindTemplate(shadow, key => renderOverlayHtml(styleCss, version, key), getApi());

  const $s = q => shadow.querySelector(q);
  const $$s = q => [...shadow.querySelectorAll(q)];

  const menuWin = $s('#win');
  const wmEl = $s('#wm');
  const mobBtn = $s('#mob-btn');
  const titleEl = $s('#tt');
  const cardFilterEl = $s('#card-filter');
  const cardSelEl = $s('#card-sel');
  const relicSelEl = $s('#relic-sel');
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
    titleEl.textContent = msg('ui.crab_fishing_adventure_assistant') + verTag;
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

  $s('#cls').addEventListener('click', e => {
    e.stopPropagation();
    hack.toggleUI(false);
  });

  // Draggable title bar (desktop + touch)
  let drag = null;
  $s('#tb').addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.target.closest('button')) return;
    const r = menuWin.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    $s('#tb').setPointerCapture?.(e.pointerId);
  });
  $s('#tb').addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = Math.max(4, Math.min(window.innerWidth - menuWin.offsetWidth - 4, e.clientX - drag.dx));
    const y = Math.max(4, Math.min(window.innerHeight - menuWin.offsetHeight - 4, e.clientY - drag.dy));
    menuWin.style.left = x + 'px';
    menuWin.style.top = y + 'px';
  });
  const endDrag = () => {
    drag = null;
  };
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
      container.querySelectorAll('input, select, button').forEach(el => {
        el.disabled = on;
      });
    });
    const api = getApi();
    api?.applySpeed?.(cfg.speedMult);
    api?.syncDarkMode?.();
  };

  // Watermark updater
  let lastBar = '';
  const updateWatermark = () => {
    const st = getApi()?.getState();
    if (st) syncOnlineLock(st.isOnline);
    const hud = document.querySelector('#hud');
    const buttons = hud ? [...hud.querySelectorAll('.hudbtn')].filter(el => el.offsetWidth) : [];
    const anchor = buttons[0];
    const hide = () => {
      wmEl.style.display = 'none';
    };
    if (
      !cfg.watermark ||
      !st ||
      !anchor ||
      host.hidden ||
      document.body.classList.contains('film') ||
      getComputedStyle(anchor).visibility !== 'visible' ||
      getComputedStyle(hud).opacity < 0.1
    )
      return hide();
    const box = anchor.getBoundingClientRect();
    const left = Math.max(
      0,
      ...Array.from(hud.children)
        .filter(
          el =>
            el.offsetWidth &&
            !el.matches('.hudbtn') &&
            el.getBoundingClientRect().right <= box.left &&
            getComputedStyle(el).visibility !== 'hidden' &&
            el.getBoundingClientRect().width < innerWidth * 0.45 &&
            !el.matches('.gap,.spacer,.space') &&
            (el.children.length || el.textContent.trim()),
        )
        .map(el => el.getBoundingClientRect().right),
    );
    const gap = Math.round(box.height * 0.31),
      room = box.left - left - gap * 2;
    if (box.width === 0 || room < 100) return hide();
    const row1 = [],
      row2 = [];
    const stat = (title, val, low = false) =>
      '<span>' + title + ' <b' + (low ? ' class="hp-low"' : '') + '>' + val + '</b></span>';
    if (st.inRun) {
      row1.push(stat(msg('ui.hp'), st.hp + '/' + st.maxHp, st.hp <= st.maxHp * 0.25), stat(msg('ui.gold'), st.gold));
      row2.push(stat(msg('ui.deck'), st.deckCount), stat(msg('ui.relics'), st.relicCount));
      if (st.darkLight != null) row2.push(stat(msg('ui.charge'), st.darkLight + '%', st.darkLight <= 15));
      if (st.round) row2.push(stat(msg('ui.round'), st.round));
      if (st.depth) row2.push(stat(msg('ui.stacks'), st.depth));
      if (st.inBattle) {
        row1.push(stat(msg('ui.compute_label'), st.energy + '/' + st.maxEnergy), stat(msg('ui.block'), st.block));
        row2.push(stat(msg('ui.turn'), st.turn));
        if (cfg.autoBattle || cfg.agiBattle) row2.push('<b>' + (cfg.autoBattle ? msg('ui.auto_battle') : msg('ui.play_hints')) + '</b>');
      }
    } else {
      row1.push(stat(msg('ui.codex'), st.codexCount + '/' + st.codexTotal));
      row2.push(stat(msg('ui.achievements'), st.achCount + '/' + st.achTotal));
    }
    if (st.isOnline) row1.push('<b>' + msg('ui.multiplayer') + '</b>');
    row2.push(stat(msg('ui.fps'), st.fps));
    const html = '<div>' + row1.join('') + '</div><div>' + row2.join('') + '</div>';
    if (lastBar !== html) {
      wmEl.innerHTML = html;
      lastBar = html;
    }
    Object.assign(wmEl.style, {
      display: 'grid',
      right: innerWidth - box.left + gap + 'px',
      top: box.top + 'px',
      height: box.height + 'px',
      fontSize: box.height * 0.36 + 'px',
    });
    const scale = Math.min(1, room / wmEl.offsetWidth);
    wmEl.style.transform = 'scale(' + scale + ')';
    if (scale < 0.62) hide();
  };
  window.addEventListener('resize', updateWatermark);

  // Tabs
  const activateTab = t => {
    cfg.activeTab = t;
    $$s('.tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    $$s('.pane').forEach(p => p.classList.toggle('active', p.dataset.p === t));
    saveCfg();
  };
  $$s('.tab').forEach(b => b.addEventListener('click', () => activateTab(b.dataset.t)));
  const initialTab = cfg.activeTab === 'world' ? 'run' : cfg.activeTab;
  activateTab(
    ['combat', 'effect', 'deck', 'library', 'run', 'agi', 'misc'].includes(initialTab) ? initialTab : 'combat',
  );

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
      if (k === 'agi' || k === 'agiBattle' || k === 'agiPick' || k === 'agiUpgrade' || k === 'agiRemove')
        advisorHud.update();
      if (k === 'autoBattle' && cfg.autoBattle) getApi()?.stepAutoBattle?.();
      if (k === 'watermark' || k === 'autoBattle' || k === 'agiBattle' || k === 'infLight') updateWatermark();
    });
  });

  // Sliders
  const sDmg = $s('#s-dmg');
  const vDmg = $s('#v-dmg');
  sDmg.value = String(cfg.dmgMult);
  vDmg.textContent = format('ui.multiplier', cfg.dmgMult);
  sDmg.addEventListener('input', () => {
    cfg.dmgMult = Number(sDmg.value) || 1;
    vDmg.textContent = format('ui.multiplier', cfg.dmgMult);
    saveCfg();
    getApi()?.syncCombat();
  });

  const sSpd = $s('#s-spd');
  const vSpd = $s('#v-spd');
  sSpd.value = String(cfg.speedMult);
  vSpd.textContent = format('ui.multiplier', Number(cfg.speedMult).toFixed(2));
  sSpd.addEventListener('input', () => {
    cfg.speedMult = Number(sSpd.value) || 1;
    vSpd.textContent = format('ui.multiplier', cfg.speedMult.toFixed(2));
    saveCfg();
    getApi()?.applySpeed(cfg.speedMult);
  });

  // Card & relic dropdowns
  const aux = controls({ root: shadow, host, api: getApi, cfg, win: menuWin, orb: mobBtn, hack });
  let userOrb = false,
    userPanel = false,
    moving,
    raised = false;
  const bound = (x, l, h) => Math.max(l, Math.min(x, h));
  const place = () => {
    if (!userOrb) {
      mobBtn.style.left = '16px';
      mobBtn.style.top = Math.round(innerHeight * 0.43) + 'px';
    }
    mobBtn.style.left = bound(parseFloat(mobBtn.style.left), 6, innerWidth - mobBtn.offsetWidth - 6) + 'px';
    mobBtn.style.top = bound(parseFloat(mobBtn.style.top), 6, innerHeight - mobBtn.offsetHeight - 6) + 'px';
    if (!userPanel) {
      menuWin.style.left =
        bound(mobBtn.offsetLeft + mobBtn.offsetWidth + 10, 10, innerWidth - menuWin.offsetWidth - 10) + 'px';
      menuWin.style.top = Math.max(10, Math.min(70, innerHeight - menuWin.offsetHeight - 10)) + 'px';
    }
    menuWin.style.left = bound(parseFloat(menuWin.style.left), 6, innerWidth - menuWin.offsetWidth - 6) + 'px';
    menuWin.style.top = bound(parseFloat(menuWin.style.top), 6, innerHeight - menuWin.offsetHeight - 6) + 'px';
    menuWin.style.transformOrigin =
      mobBtn.offsetLeft +
      mobBtn.offsetWidth / 2 -
      menuWin.offsetLeft +
      'px ' +
      (mobBtn.offsetTop + mobBtn.offsetHeight / 2 - menuWin.offsetTop) +
      'px';
  };
  const closePicker = pickers(shadow, aux);

  const grip = $s('#resizeGrip');
  function applySize({ menuWidth, menuHeight }) {
    menuWin.style.setProperty('--w', menuWidth ? menuWidth + 'px' : '');
    menuWin.style.setProperty('--panel-height', menuHeight ? menuHeight + 'px' : '');
  }
  if (cfg.menuWidth > 0 && cfg.menuHeight > 0) applySize(panelSize(cfg.menuWidth, cfg.menuHeight));
  function resize(width, height) {
    userPanel = true;
    const size = panelSize(width, height, innerWidth - menuWin.offsetLeft - 6, innerHeight - menuWin.offsetTop - 6);
    Object.assign(cfg, size);
    applySize(size);
  }
  function resetSize() {
    cfg.menuWidth = cfg.menuHeight = 0;
    applySize(cfg);
    saveCfg();
  }
  grip.addEventListener('dblclick', resetSize);
  grip.addEventListener('click', e => {
    if (!e.detail) resetSize(); // Keyboard activation.
  });
  grip.addEventListener('keydown', e => {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (!dx && !dy) return;
    e.preventDefault();
    resize(menuWin.offsetWidth + dx * 10, menuWin.offsetHeight + dy * 10);
    saveCfg();
  });
  const resetTouch = bindTouch({
    root: shadow,
    aux,
    hack,
    win: menuWin,
    orb: mobBtn,
    place,
    resize,
    saveSize: saveCfg,
    move: (node, x, y) => {
      if (node === mobBtn) userOrb = true;
      else userPanel = true;
      node.style.left = x + 'px';
      node.style.top = y + 'px';
    },
  });
  const foldButton = $s('#col'),
    content = $s('.content');
  const foldWrap = document.createElement('div');
  foldWrap.className = 'drawerBody';
  content.before(foldWrap);
  foldWrap.append(content, grip);
  let foldAnim, winAnim, ballAnim;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = 'cubic-bezier(.22,.8,.2,1)';
  function fold(next, animate = true) {
    resetTouch();
    aux.hide();
    closePicker();
    const h = foldWrap.offsetHeight,
      opacity = getComputedStyle(foldWrap).opacity;
    foldAnim?.cancel();
    cfg.menuCollapsed = next;
    menuWin.classList.toggle('collapsed', next);
    foldButton.title = next ? msg('ui.expand') : msg('ui.collapse');
    foldButton.setAttribute('aria-label', foldButton.title);
    foldButton.setAttribute('aria-expanded', String(!next));
    foldWrap.inert = next;
    if (animate) {
      const end = next ? 0 : foldWrap.offsetHeight;
      foldAnim = foldWrap.animate(
        [
          { height: h + 'px', opacity, transform: 'translateY(' + (h ? 0 : -9) + 'px)' },
          { height: end + 'px', opacity: next ? 0 : 1, transform: 'translateY(' + (next ? -9 : 0) + 'px)' },
        ],
        {
          duration: reduce() ? 135 : next ? 295 : 350,
          easing: next ? 'cubic-bezier(.42,0,.24,1)' : 'cubic-bezier(.26,.25,.24,1)',
        },
      );
      foldAnim.onfinish = () => {
        foldAnim = null;
        place();
      };
      saveCfg();
    }
  }
  foldButton.onclick = e => {
    e.stopPropagation();
    fold(!cfg.menuCollapsed);
  };
  fold(cfg.menuCollapsed, false);
  const display = (open, animate = true) => {
    resetTouch();
    aux.hide();
    closePicker();
    const hadAnim = winAnim?.playState === 'running';
    const current = hadAnim
      ? { transform: getComputedStyle(menuWin).transform, opacity: getComputedStyle(menuWin).opacity }
      : null;
    winAnim?.cancel();
    ballAnim?.cancel();
    if (open && animate && cfg.menuCollapsed) fold(false, false);
    menuWin.style.display = 'block';
    menuWin.classList.toggle('shut', !open);
    menuWin.inert = !open;
    mobBtn.classList.toggle('rest', open);
    mobBtn.inert = open;
    if (open) aux.tick();
    place();
    if (!animate) return;
    const reduceMotion = reduce();
    const t = reduceMotion ? 150 : open ? 390 : 340;
    const small = { opacity: 0, transform: reduceMotion ? 'scale(.99)' : 'scale(.075)' };
    const big = { opacity: 1, transform: 'scale(1)' };
    const middle = reduceMotion
      ? []
      : [
          open
            ? { offset: 0.82, transform: 'scale(1.012)', opacity: 1 }
            : { offset: 0.46, transform: 'scale(.73)', opacity: 0.87 },
        ];
    winAnim = menuWin.animate(
      [current || (open ? small : big), ...middle, open ? big : small].map(f => ({ ...f, visibility: 'visible' })),
      { duration: t, easing: open ? 'cubic-bezier(.26,.26,.30,1)' : 'cubic-bezier(.45,.06,.65,.94)' },
    );
    const orbFrames = reduceMotion
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, transform: 'scale(.45) rotate(-17deg)' },
          { opacity: 1, transform: 'scale(1.13) rotate(6deg)', offset: 0.72 },
          { opacity: 1, transform: 'none' },
        ];
    ballAnim = mobBtn.animate(
      orbFrames.map(f => ({ ...f, visibility: 'visible' })),
      {
        duration: reduceMotion ? 145 : open ? 165 : 235,
        delay: open ? 0 : t * 0.37,
        direction: open ? 'reverse' : 'normal',
        easing: 'ease-out',
        fill: 'backwards',
      },
    );
    if (open) mobBtn.inert = true;
  };
  hack.toggleUI = force => {
    const open = typeof force === 'boolean' ? force : !cfg.menuOpen;
    if (open === cfg.menuOpen) return;
    cfg.menuOpen = open;
    display(open);
    saveCfg();
  };
  for (const tab of $$s('.tab'))
    tab.addEventListener('click', () => {
      resetTouch();
      closePicker();
      aux.hide();
      content.scrollTop = 0;
      const pane = $s('.pane.active');
      pane?.animate(
        [
          { opacity: 0.42, transform: reduce() ? 'none' : 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 180, easing: ease },
      );
    });
  const vanish = e => {
    if (e.key !== 'F8' && e.code !== 'F8') return;
    if (e.repeat) return;
    e.preventDefault();
    resetTouch();
    closePicker();
    aux.hide();
    host.hidden = !host.hidden;
    if (!host.hidden) {
      place();
      updateWatermark();
    }
  };
  window.addEventListener('keydown', vanish, true);
  try {
    if (parent !== window && parent.location.origin === location.origin)
      parent.addEventListener('keydown', vanish, true);
  } catch {}
  mobBtn.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    raised = false;
    moving = { x: e.clientX, y: e.clientY, l: mobBtn.offsetLeft, t: mobBtn.offsetTop };
    mobBtn.setPointerCapture(e.pointerId);
  });
  mobBtn.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !moving) return;
    const dx = e.clientX - moving.x,
      dy = e.clientY - moving.y;
    if (!raised && Math.hypot(dx, dy) < 5) return;
    userOrb = raised = true;
    mobBtn.style.left = bound(moving.l + dx, 4, innerWidth - mobBtn.offsetWidth - 4) + 'px';
    mobBtn.style.top = bound(moving.t + dy, 4, innerHeight - mobBtn.offsetHeight - 4) + 'px';
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    mobBtn.addEventListener(name, e => {
      if (e.pointerType === 'mouse') {
        moving = null;
        place();
      }
    });
  mobBtn.addEventListener(
    'click',
    e => {
      if (raised && e.detail && e.pointerType !== 'touch') {
        e.stopImmediatePropagation();
        raised = false;
      }
    },
    true,
  );
  shadow.getElementById('tb').addEventListener('pointermove', () => {
    if (drag) userPanel = true;
  });
  new ResizeObserver(() => {
    if (!host.hidden && !foldAnim) place();
  }).observe(menuWin);
  window.addEventListener('resize', () => {
    if (!host.hidden) place();
  });
  display(cfg.menuOpen, false);
  place();

  let allCards = [];
  const renderCardOptions = () => {
    const q = (cardFilterEl.value || '').trim().toLowerCase();
    const prev = cardSelEl.value;
    cardSelEl.innerHTML = '';
    for (const c of allCards) {
      const name = c.name;
      const lbl = msg('ui.card.option', {
        name: c.id.startsWith('prod_') ? msg('ui.card.production', { name }) : name,
        cost: c.cost ?? '—',
        school: msg(schools[c.school] || 'ui.neutral'),
      });
      if (q && !(lbl + c.id).toLowerCase().includes(q)) continue;
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = lbl;
      cardSelEl.appendChild(opt);
    }
    if (prev && [...cardSelEl.options].some(o => o.value === prev)) cardSelEl.value = prev;
    aux.rebuild();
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
      opt.textContent = r.name;
      opt.dataset.description = r.text || '';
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
  $s('#b-card-hand').addEventListener('click', () => {
    const info = $s('#cardMsg');
    if ('hand' === 'hand' && getApi()?.extended.scene().b?.hand?.length >= 10) {
      info.textContent = msg('ui.hand_full');
      return;
    }
    info.textContent = getApi()?.addCardToHand(cardSelEl.value, cfg.cardUpgraded)
      ? msg('ui.added_to_hand')
      : msg('ui.error.solo_required');
  });
  $s('#b-card-deck').addEventListener('click', () => {
    const info = $s('#cardMsg');
    if ('deck' === 'hand' && getApi()?.extended.scene().b?.hand?.length >= 10) {
      info.textContent = msg('ui.hand_full');
      return;
    }
    info.textContent = getApi()?.addCardToDeck(cardSelEl.value, cfg.cardUpgraded)
      ? msg('ui.added_to_deck')
      : msg('ui.error.solo_required');
  });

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
    shadow.addEventListener('localechange', () => {
      btn.textContent = msg(armed ? 'ui.erase_now' : origLabel);
    });
    let timer = 0;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = msg('ui.erase_now');
        timer = setTimeout(() => {
          armed = false;
          btn.textContent = msg(origLabel);
        }, 3000);
      } else {
        clearTimeout(timer);
        armed = false;
        btn.textContent = msg(origLabel);
        fn();
      }
    });
  };
  bindConfirm($s('#b-reset-run'), 'ui.erase_all_runs', () => getApi()?.resetRunSave());
  bindConfirm($s('#b-reset-meta'), 'ui.erase_permanent_progress', () => getApi()?.resetMetaSave());

  const sync = full => {
    if (full) populateLists();
    updateWatermark();
  };

  shadow.addEventListener('localechange', () => {
    const relic = relicSelEl.value;
    closePicker();
    applyPlatformLayout();
    foldButton.title = msg(cfg.menuCollapsed ? 'ui.expand' : 'ui.collapse');
    foldButton.setAttribute('aria-label', foldButton.title);
    advisorHud.clear();
    sync(true);
    relicSelEl.value = relic;
    vDmg.textContent = format('ui.multiplier', cfg.dmgMult);
    vSpd.textContent = format('ui.multiplier', Number(cfg.speedMult).toFixed(2));
    advisorHud.update();
  });
  mountLanguagePicker(shadow);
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
  window.addEventListener(
    'keydown',
    e => {
      if (isToggleKey(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        hack.toggleUI();
      }
    },
    true,
  );

  return { menuWin, sync };
}
