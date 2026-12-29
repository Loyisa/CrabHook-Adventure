import { msg, hookLocale, messages, optionalMsg } from '../lang/index.js';
import { createFacePreview } from './face.js';
import { mountSaves } from './saves.js';
export function controls({ root, host, api, cfg, win, orb, hack }) {
  const el = id => root.getElementById(id);
  const tip = el('help');
  const btn = (name, fn) => {
    const a = document.createElement('button');
    a.type = 'button';
    a.textContent = name;
    a.onclick = fn;
    return a;
  };
  const ex = () => api()?.extended;
  const face = createFacePreview(tip, win);
  const icons = new Map();
  const statusName = key => ex()?.statusName?.(key) || key;
  const relicInfo = () => {
    const option = el('relic-sel').selectedOptions[0];
    return option ? [option.textContent, option.dataset.description] : [];
  };
  function iconFor(key) {
    if (!icons.has(key)) {
      const data = ex()?.effectBadge(key);
      const mark = document.createElement('i');
      mark.className = 'fxIcon';
      mark.setAttribute('aria-hidden', 'true');
      if (data?.icon) {
        mark.style.setProperty('--c', data.color);
        mark.innerHTML = data.icon;
      }
      if (!mark.querySelector('svg > *')) mark.textContent = statusName(key)[0];
      icons.set(key, mark);
    }
    return icons.get(key).cloneNode(true);
  }
  el('shield').parentElement.prepend(iconFor(':shield'));
  const enabled = () => !!api() && !api().getState().isOnline;
  const plain = t =>
    String(t || '')
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  const cardInfo = (id, up, live, bugs) => {
    const d = ex()?.info(id);
    if (!d) return [];
    const variant = upgraded => {
      const face = ex().describeCard?.({ id, up: upgraded });
      const values = { ...d.n, ...(upgraded ? d.up : {}) };
      const text = face?.plain || face?.text || d.plain || d.text;
      return [face?.cost ?? values.cost ?? d.cost ?? '—',
        plain(text).replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token)];
    };
    up = !!(up && d.up);
    const [cost, text] = variant(up);
    const [otherCost, otherText] = d.up ? variant(!up) : [];
    return [
      (live?.name || d.name || id) + (up && !live?.name?.endsWith('+') ? ' +' : ''),
      [d.type && (optionalMsg('card_type.' + d.type) || d.type),
        d.kw?.includes('unplayable') ? msg('ui.unplayable') : msg('ui.compute', { cost: live?.cost ?? cost })]
        .filter(Boolean).join(' · '),
      plain(live?.plain || live?.text) || text,
      d.up ? msg('ui.card.variant', { state: up ? msg('ui.base') : msg('ui.upgraded'), cost: otherCost }) +
        '\\n' + otherText : '',
      (bugs || []).map(k => optionalMsg('bug.' + (k?.id || k) + '.description')).filter(Boolean).join('\\n'),
    ];
  };
  let fx = 'pride',
    unit,
    units = [],
    sig = '',
    deckSig = '',
    rows = [],
    armed,
    anchor,
    layerDirty = false,
    shieldDirty = false;
  const effectInfo = k => {
    const n = unit?.st?.[k] || 0,
      [name, desc] = ex()?.statusInfo(k, n) || [statusName(k), ''];
    return [name, n ? msg('ui.effect.stacks', { count: n }) : msg('ui.inactive_1_stack_shown'), plain(desc)];
  };
  const hide = () => {
    tip.hidden = true;
    anchor = null;
  };
  const show = node => {
    if (!node || host.hidden || !node.isConnected) return hide();
    const k = node.dataset.help,
      row = rows[+node.dataset.idx];
    const owned = k === 'owned' && row;
    if (owned || k === 'card') {
      const id = node.dataset.card || el('card-sel').value;
      const card = owned ? row.instances.at(-1) || row.card : { id, up: !!(cfg.cardUpgraded && ex()?.info(id)?.up) };
      try {
        const model = ex()?.previewFace(card, owned ? row.live : null);
        if (model && face(model, node)) {
          anchor = node;
          return;
        }
      } catch {} // Keep the text tooltip available on incompatible game versions.
    }
    tip.classList.remove('faceTip');
    let lines =
      k === 'shield'
        ? [
            msg('ui.block'),
            msg('ui.effect.block', { count: unit?.block || 0 }),
            msg('ui.block.description'),
            msg('ui.block.piercing'),
          ]
        : k === 'fx'
          ? effectInfo(node.dataset.key || fx)
          : k === 'owned' && row
            ? cardInfo(row.card.id, row.card.up, row.live, row.card.bugs)
            : k === 'relic'
              ? relicInfo()
              : cardInfo(node.dataset.card || el('card-sel').value, cfg.cardUpgraded);
    if (!lines?.length) return hide();
    anchor = node;
    tip.replaceChildren(
      ...lines.map((s, i) => {
        let item = document.createElement(i ? 'div' : 'b');
        item.textContent = s || '';
        item.hidden = !s;
        return item;
      }),
    );
    if (k === 'fx' || k === 'shield') {
      const key = k === 'shield' ? ':shield' : node.dataset.key || fx;
      if (key) tip.firstChild.prepend(iconFor(key));
    }
    tip.hidden = false;
    const box = win.getBoundingClientRect(),
      a = node.getBoundingClientRect(),
      pad = 10;
    let x = box.right + pad,
      y = a.top;
    if (x + tip.offsetWidth > innerWidth - pad) x = box.left - tip.offsetWidth - pad;
    if (x < pad) {
      x = Math.min(innerWidth - tip.offsetWidth - pad, Math.max(pad, a.left));
      y = a.top > tip.offsetHeight + pad ? a.top - tip.offsetHeight - pad : a.bottom + pad;
    }
    tip.style.left = Math.max(pad, x) + 'px';
    tip.style.top = Math.max(pad, Math.min(innerHeight - tip.offsetHeight - pad, y)) + 'px';
  };
  root.addEventListener('pointerover', e => {
    const node = e.target.closest?.('[data-help]');
    if (e.pointerType !== 'touch' && node && anchor !== node) show(node);
  });
  root.addEventListener('pointerout', e => {
    if (e.pointerType !== 'touch' && anchor && !anchor.contains(e.relatedTarget)) hide();
  });
  root.addEventListener('click', e => {
    const node = e.target.closest?.('[data-help]');
    if (node && !e.target.closest('.act')) show(node);
    else hide();
  });
  root.addEventListener('change', e => {
    if (e.target.id === 'card-sel') cardPreview();
    if (e.target.dataset.c === 'cardUpgraded') cardPreview();
    if (anchor) show(anchor);
  });
  root.addEventListener(
    'scroll',
    () => {
      if (anchor?.isConnected && anchor.matches(':hover') && matchMedia('(hover:hover)').matches) show(anchor);
      else hide();
    },
    true,
  );
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener(
    'pointerdown',
    e => {
      if (!e.composedPath().includes(host)) hide();
    },
    true,
  );
  const note = (id, fn, success = '') => {
    try {
      if (!enabled()) throw Error(msg('ui.solo_runs_only'));
      fn();
      el(id).textContent = success;
      tick();
    } catch (e) {
      el(id).textContent = e.message || msg('ui.operation_failed');
    }
  };
  const val = (id, n) => {
    const a = el(id);
    if (root.activeElement !== a && a.dataset.edited !== '1' && a.value !== String(n ?? '')) a.value = n ?? '';
  };
  const watch = (id, apply) => {
    const a = el(id);
    a.oninput = () => (a.dataset.edited = '1');
    a.onfocus = () => a.select();
    a.onkeydown = e => {
      if (e.key === 'Enter') {
        apply();
        a.blur();
      }
      if (e.key === 'Escape') {
        a.dataset.edited = '';
        a.blur();
      }
    };
  };
  const clean = id => {
    el(id).dataset.edited = '';
    el(id).blur();
  };
  function cardPreview() {
    const select = el('card-sel'),
      id = select.value;
    el('cardPreview').textContent =
      cardInfo(id, cfg.cardUpgraded).filter(Boolean).slice(0, 3).join(' · ') || msg('ui.no_matching_cards');
    for (const a of el('cardList').children) a.classList.toggle('chosen', a.dataset.card === id);
    el('b-card-hand').disabled = el('b-card-deck').disabled = !id || !enabled();
  }
  function rebuild() {
    const select = el('card-sel');
    el('cardList').replaceChildren(
      ...Array.from(select.options, o => {
        const node = btn(o.textContent, () => {
          select.value = o.value;
          cardPreview();
        });
        Object.assign(node.dataset, { help: 'card', card: o.value });
        return node;
      }),
    );
    cardPreview();
  }
  function renderFx() {
    const q = el('fxQuery').value.trim().toLowerCase();
    const active = Object.keys(unit?.st || {}).filter(k => Number.isFinite(unit.st[k]));
    const available = new Set([...(ex()?.statusKeys?.() || []), ...active]);
    const keys = [...available].filter(k => (statusName(k) + k).toLowerCase().includes(q));
    const selected = keys.includes(fx) ? fx : keys[0];
    el('fxList').replaceChildren(
      ...keys.map(k => {
        const node = btn(statusName(k), () => choose(k));
        const label = document.createElement('span');
        label.textContent = node.textContent;
        node.replaceChildren(iconFor(k), label);
        Object.assign(node.dataset, { help: 'fx', key: k });
        return node;
      }),
    );
    choose(selected);
  }
  function choose(k) {
    if (fx !== k) clean('layers');
    fx = k;
    for (const a of el('fxList').children) a.classList.toggle('chosen', a.dataset.key === fx);
    syncFx();
  }
  function syncFx() {
    const count = unit?.st?.[fx] || 0;
    val('layers', count);
    val('shield', unit?.block || 0);
    el('layers').min = ['pride', 'liq'].includes(fx) ? -999 : 0;
    const info = fx ? effectInfo(fx).join(' · ') : msg('ui.no_matching_effects');
    const preview = el('fxPreview');
    if (preview.dataset.summary !== info || preview.dataset.key !== (fx || '')) {
      preview.dataset.summary = info;
      preview.dataset.key = fx || '';
      preview.textContent = info;
      if (fx) preview.prepend(iconFor(fx));
    }
  }
  function target(u) {
    unit = u;
    sig = '';
    clean('shield');
    clean('layers');
    renderFx();
  }
  el('fxQuery').oninput = renderFx;
  el('target').onchange = () => target(units[el('target').selectedIndex]);
  for (const id of ['less', 'more', 'layerSet', 'clearFx', 'shieldSet']) {
    const edit = () =>
      note(
        'fxMsg',
        () => {
          const block = id === 'shieldSet',
            key = block ? ':shield' : fx,
            input = block ? 'shield' : 'layers';
          const n = unit?.st?.[fx] || 0;
          ex().changeValue(
            unit,
            key,
            id === 'less' ? n - 1 : id === 'more' ? n + 1 : id === 'clearFx' ? 0 : el(input).valueAsNumber,
          );
          clean(input);
          syncFx();
        },
        msg('ui.applied'),
      );
    el(id).onclick = edit;
    if (id.endsWith('Set')) watch(id === 'shieldSet' ? 'shield' : 'layers', edit);
  }
  function owned() {
    const next = ex().deckRows(),
      q = el('ownedQuery').value.trim().toLowerCase();
    const key = next.map(r => r.card.id + !!r.card.up + r.zone).join('|') + ':' + q;
    if (deckSig === key && rows.every((r, i) => r.card === next[i]?.card)) {
      rows = next;
      return;
    }
    if (anchor?.dataset.help === 'owned') hide();
    deckSig = key;
    rows = next;
    armed = null;
    const nodes = [];
    rows.forEach((r, i) => {
      const c = r.card,
        d = ex().info(c.id);
      if (!d || !(d.name + c.id).toLowerCase().includes(q)) return;
      const item = document.createElement('div');
      item.className = 'ownedRow';
      Object.assign(item.dataset, { help: 'owned', idx: i });
      const zone = msg('zone.' + r.zone);
      const prefix = r.permanent ? zone : msg('ui.temp_zone', { zone });
      const title = btn(prefix + '  ' + d.name + (c.up ? ' +' : ''), () => {});
      const up = btn(c.up ? msg('ui.downgrade') : msg('ui.upgrade'), () => note('ownedMsg', () => ex().deckChange(c, !c.up)));
      up.disabled = !d.up;
      up.className = 'act';
      const del = btn(msg('ui.remove'), () => {
        if (armed !== item) {
          if (armed) armed.lastChild.textContent = msg('ui.remove');
          armed = item;
          del.textContent = msg('ui.confirm');
          setTimeout(() => {
            if (armed === item) {
              armed = null;
              del.textContent = msg('ui.remove');
            }
          }, 3000);
          return;
        }
        note('ownedMsg', () => ex().deckChange(c, null), msg('ui.removed'));
      });
      del.className = 'act danger';
      item.append(title, up, del);
      nodes.push(item);
    });
    el('owned').replaceChildren(...(nodes.length ? nodes : [rows.length ? msg('ui.deck.no_matches') : msg('ui.start_a_run_first')]));
  }
  el('ownedQuery').oninput = owned;
  for (const [id, up] of [
    ['b-up-all', true],
    ['b-down-all', false],
  ])
    el(id).onclick = () => note('ownedMsg', () => ex().deckChange(null, up), up ? msg('ui.all_cards_upgraded') : msg('ui.all_upgrades_reverted'));
  el('redeal').onclick = () => note('cardMsg', () => ex().redeal(), msg('ui.hand_redrawn'));
  for (const k of ['energy', 'maxEnergy', 'tabs', 'light', 'tickets', 'levers']) {
    const set = () =>
      note(
        'valueMsg',
        () => {
          ex()[['light', 'tickets'].includes(k) ? 'runValue' : 'combatValue'](k, el('val-' + k).valueAsNumber);
          clean('val-' + k);
        },
        msg('ui.updated'),
      );
    el('set-' + k).onclick = set;
    watch('val-' + k, set);
  }
  const saves = mountSaves({ root, el, hack, enabled, api });
  const saveKeys = {
    'crab-save': 'ui.chapter_1',
    'crab-save-2': 'ui.chapter_2',
    'crab-save-3': 'ui.chapter_3',
    'crab-save-4': 'ui.chapter_4',
    'crab-hard': 'ui.hard',
    'crab-loop': 'ui.loop',
    'crab-dark': 'ui.chapter_2_dark',
    'crab-dark-0': 'ui.dark_0',
    'crab-dark-ng': 'ui.dark_ng_plus',
    'crab-ops': 'ui.ftx_tower',
    'crab-rush': 'ui.boss_rush',
  };
  let stamp = null,
    editing = null;
  const readSlot = () => {
    editing = null;
    el('saveFields').replaceChildren();
    try {
      const k = el('saveKey').value;
      if (!Object.hasOwn(saveKeys, k)) return;
      const raw = localStorage.getItem(k),
        d = JSON.parse(raw),
        r = d.run,
        items = [];
      if (!r || r.net || !Number.isFinite(r.gold)) throw Error(msg('ui.no_local_save_found'));
      for (const [id, title, max] of [
        ['gold', 'ui.gold', 99999999],
        ['maxHp', 'ui.max_hp', 999999],
        ['hp', 'ui.hp', 999999],
        ['light', 'ui.flashlight_charge', 100],
        ['tickets', 'ui.vouchers', 999999],
      ]) {
        const obj = id === 'light' ? r.dark : r;
        if (!Number.isFinite(obj?.[id]) || (id === 'tickets' && r.side !== 'rush')) continue;
        const line = document.createElement('label'),
          n = document.createElement('input');
        n.type = 'number';
        n.min = ['maxHp', 'hp'].includes(id) ? 1 : 0;
        n.max = max;
        n.value = obj[id];
        line.className = 'row';
        line.append(msg(title), n);
        el('saveFields').append(line);
        items.push({ id, title, obj, n });
      }
      editing = { k, raw, d, items };
      el('saveNote').textContent = msg('ui.save.auto_backup');
    } catch (e) {
      el('saveNote').textContent = msg('ui.unable_to_read_save');
    }
  };
  el('saveKey').onchange = readSlot;
  el('saveBackup').onclick = () => {
    if (!editing) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([editing.raw], { type: 'application/json' }));
    a.download = editing.k + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  el('saveApply').onclick = () => {
    if (!editing || !enabled() || !document.querySelector('#ide.layer') || document.querySelector('#map,#battle'))
      return;
    try {
      const { k, raw, d, items } = editing;
      if (localStorage.getItem(k) !== raw || el('saveKey').value !== k) {
        readSlot();
        throw Error(msg('ui.save.stale'));
      }
      for (const { n, title } of items)
        if (!Number.isSafeInteger(n.valueAsNumber) || !n.validity.valid)
          throw Error(msg('ui.range', { name: msg(title), min: n.min, max: n.max }));
      const max = items.find(a => a.id === 'maxHp')?.n.valueAsNumber,
        hp = items.find(a => a.id === 'hp')?.n.valueAsNumber;
      if (hp > max) throw Error(msg('ui.hp_cannot_exceed_max_hp'));
      if (!items.some(({ n, obj, id }) => obj[id] !== n.valueAsNumber)) throw Error(msg('ui.change_a_value_first'));
      localStorage.setItem(k + '-before-panel', raw);
      for (const { n, obj, id } of items) obj[id] = n.valueAsNumber;
      const next = JSON.stringify(d);
      if (hack._setItem) hack._setItem(k, next);
      else localStorage.setItem(k, next);
      if (localStorage.getItem(k) !== next) throw Error(msg('ui.write_failed_please_reload'));
      location.reload();
    } catch (e) {
      el('saveNote').textContent = e.message;
    }
  };
  for (const id of ['renewPass', 'clearMobile']) el(id).onclick = () => note('valueMsg', () => ex()[id](), msg('ui.done'));
  const labels = {
    cage: 'ui.portrait_mode',
    gyro: 'ui.shake',
    fold: 'ui.interference.fold',
    perm: 'ui.permission_request',
    g_same: 'ui.no_consecutive_cards_of_the_same_type',
    g_many: 'ui.play_at_most_4_cards_per_turn',
    g_pay: 'ui.no_cards_costing_2_or_more',
    bp: 'ui.breakpoint_at_card',
    captcha: 'ui.slider_captcha_blocks_attacks',
    build: 'ui.build_progress',
    slip: 'ui.damage_under_review',
    due: 'ui.turns_left',
    order: 'ui.next_approvals',
    manager: 'ui.direct_manager',
    finance: 'ui.finance',
    legal: 'ui.legal',
    groupA: 'ui.access_open_to_group_a',
    groupB: 'ui.access_open_to_group_b',
  };
  let chapterStamp;
  function chapterPanel() {
    const info = ex().chapterInfo(),
      key = hookLocale() + JSON.stringify(info);
    if (key === chapterStamp) return;
    chapterStamp = key;
    const { ch4, hints = [], known, battle, clear, steps } = info;
    el('chapterExtra').hidden = known == null && !battle && steps == null && !hints.length;
    el('chapterName').textContent = ch4 ? msg('ui.chapter_4') : msg('ui.chapter_1_hard');
    el('clearMobile').hidden = !battle;
    el('clearMobile').disabled = !clear;
    el('renewPass').hidden = steps == null;
    el('renewPass').disabled = steps === 30;
    const names = messages(labels);
    const lines = hints.map(v =>
      typeof v === 'string'
        ? [names[v]]
        : [names[v[0]], Array.isArray(v[1]) ? v[1].map(i => names[i]).join(' → ') : v[1]],
    );
    if (known != null) lines.push([msg('ui.terms_learned'), known]);
    if (steps != null) lines.push([msg('ui.steps_left_on_pass'), steps]);
    const target = el('chapterHint');
    target.replaceChildren();
    for (const line of lines) {
      const row = document.createElement('div');
      for (const [i, l] of line.entries()) {
        if (i) row.append(' · ');
        for (const [j, p] of String(l).split(' → ').entries()) {
          if (j) row.append(' → ');
          row.append(document.createTextNode(p));
        }
      }
      target.append(row);
    }
  }
  let prevScene;
  function tick() {
    if (host.hidden || !cfg.menuOpen) return;
    if (cfg.activeTab === 'misc') saves();
    if (!enabled()) return;
    if (cfg.activeTab === 'misc') {
      const title = document.querySelector('#ide.layer') && !document.querySelector('#map,#battle');
      const keys = title ? Object.keys(saveKeys).filter(k => localStorage.getItem(k) !== null) : [];
      el('saveEdit').hidden = !keys.length;
      if (stamp !== keys.join()) {
        stamp = keys.join();
        el('saveKey').replaceChildren(...keys.map(k => new Option(msg(saveKeys[k]), k)));
        readSlot();
      }
    }
    const s = ex().scene(),
      b = s.b;
    if (prevScene !== b) {
      prevScene = b;
      for (const k of ['energy', 'maxEnergy', 'tabs', 'light', 'tickets', 'levers']) clean('val-' + k);
    }
    if (cfg.activeTab === 'library') owned();
    if (cfg.activeTab === 'run') {
      chapterPanel();
      for (const [k, n] of Object.entries({
        energy: b?.energy,
        maxEnergy: b?.maxEnergy,
        levers: b?.ch3 ? b.levers : null,
        tabs: b?.ch2 && !b.run?.dark ? b.tabs : null,
        light: api().getState().darkLight,
        tickets: ex().tickets(),
      })) {
        el('val-' + k).parentElement.hidden = !Number.isFinite(n);
        val('val-' + k, n);
      }
    }
    if (cfg.activeTab !== 'effect') return;
    const next = s.units || [];
    if (next.length !== units.length || next.some((x, i) => x !== units[i])) {
      units = next;
      el('target').replaceChildren(
        ...(units.length
          ? units.map((u, i) => new Option(i ? (u.def?.name || msg('ui.enemy')) + ' · ' + i : msg('ui.self'), i))
          : [new Option(msg('ui.editable_in_combat'), '')]),
      );
      if (!units.includes(unit)) target(units[0]);
      el('target').selectedIndex = Math.max(0, units.indexOf(unit));
    }
    for (const id of ['shieldSet', 'layerSet', 'clearFx', 'less', 'more'])
      el(id).disabled = !unit || s.busy || (!fx && id !== 'shieldSet');
    const stacks = Object.entries(unit?.st || {}).filter(([k, n]) => Number.isFinite(n) && n);
    const key = JSON.stringify(stacks);
    if (key !== sig) {
      sig = key;
      el('current').replaceChildren(
        ...stacks.map(([k, n]) => {
          const a = btn(statusName(k) + ' × ' + n, () => {
            el('fxQuery').value = '';
            fx = k;
            renderFx();
          });
          a.prepend(iconFor(k));
          Object.assign(a.dataset, { help: 'fx', key: k });
          return a;
        }),
      );
    }
    syncFx();
  }
  el('target').add(new Option(msg('ui.editable_in_combat'), ''));
  renderFx();
  root.addEventListener('click', () => queueMicrotask(tick));
  setInterval(tick, 220);
  root.addEventListener('localechange', () => {
    hide();
    sig = deckSig = '';
    icons.clear();
    for (const option of el('saveKey').options) option.textContent = msg(saveKeys[option.value]);
    for (const { title, n } of editing?.items || []) n.previousSibling.data = msg(title);
    if (editing) el('saveNote').textContent = msg('ui.save.auto_backup');
    for (const [i, option] of Array.from(el('target').options).entries()) {
      option.textContent = !units.length ? msg('ui.editable_in_combat')
        : i ? (units[i]?.def?.name || msg('ui.enemy')) + ' · ' + i : msg('ui.self');
    }
    renderFx();
    tick();
  });
  return { rebuild, hide, show, tick };
}
