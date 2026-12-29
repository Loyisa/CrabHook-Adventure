import { createFacePreview } from './face.js';
import { mountSaves } from './saves.js';
import tips from './tips.json' with { type: 'json' };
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
      if (!mark.querySelector('svg > *')) mark.textContent = (tips.fx[key]?.[0] || key)[0];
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
    const d = ex()?.info(id),
      v = tips.cards[id] || tips.cards[id?.replace(/^prod_/, '')];
    if (!d) return [];
    const variant = u => {
      const n = { ...d.n, ...(u ? d.up : {}) };
      return (
        v?.[+!!u] || [n.cost ?? d.cost ?? '—', plain(d.plain || d.text).replace(/\{(\w+)\}/g, (m, k) => n[k] ?? m)]
      );
    };
    up = !!(up && d.up);
    let [cost, text, keys] = variant(up),
      [cost2, text2] = variant(!up);
    return [
      (live?.name || d.name || id) + (up && !live?.name?.endsWith('+') ? ' +' : ''),
      [tips.types[d.type], d.kw?.includes('unplayable') ? '不能打出' : '算力 ' + (live?.cost ?? cost)]
        .filter(Boolean)
        .join(' · '),
      plain(live?.plain || live?.text) || text,
      d.up ? (up ? '未升级' : '升级后') + ' · 算力 ' + cost2 + '\n' + text2 : '',
      keys,
      (bugs || [])
        .map(k => tips.bugs[k?.id || k])
        .filter(Boolean)
        .join('\n'),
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
      [name, desc] = ex()?.statusInfo(k, n) || tips.fx[k] || [k, ''];
    return [name, n ? '当前 ' + n + ' 层' : '未生效 · 预览 1 层', desc];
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
            '护盾',
            '当前 ' + (unit?.block || 0) + ' 点',
            '受到攻击时先消耗护盾，再扣除生命。通常会在自己的回合开始时清零。',
            '无视护盾的伤害会直接扣血。',
          ]
        : k === 'fx'
          ? effectInfo(node.dataset.key || fx)
          : k === 'owned' && row
            ? cardInfo(row.card.id, row.card.up, row.live, row.card.bugs)
            : k === 'relic'
              ? tips.relics[el('relic-sel').value]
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
  const note = (id, fn, msg = '') => {
    try {
      if (!enabled()) throw Error('仅限单人冒险');
      fn();
      el(id).textContent = msg;
      tick();
    } catch (e) {
      el(id).textContent = e.message || '操作失败';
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
      cardInfo(id, cfg.cardUpgraded).filter(Boolean).slice(0, 3).join(' · ') || '没有匹配的卡牌';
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
    const keys = [
      ...new Set([...Object.keys(tips.fx), ...Object.keys(unit?.st || {}).filter(k => Number.isFinite(unit.st[k]))]),
    ].filter(k =>
      ((tips.fx[k]?.[0] || '') + (window.crabText?.ui(tips.fx[k]?.[0] || '') || '') + k).toLowerCase().includes(q),
    );
    if (!keys.includes(fx)) fx = keys[0];
    el('fxList').replaceChildren(
      ...keys.map(k => {
        const node = btn(tips.fx[k]?.[0] || k, () => choose(k));
        const label = document.createElement('span');
        label.textContent = node.textContent;
        node.replaceChildren(iconFor(k), label);
        Object.assign(node.dataset, { help: 'fx', key: k });
        return node;
      }),
    );
    choose(fx);
  }
  function choose(k) {
    fx = k;
    clean('layers');
    for (const a of el('fxList').children) a.classList.toggle('chosen', a.dataset.key === fx);
    syncFx();
  }
  function syncFx() {
    const count = unit?.st?.[fx] || 0;
    val('layers', count);
    val('shield', unit?.block || 0);
    el('layers').min = ['pride', 'liq'].includes(fx) ? -999 : 0;
    const info = fx ? effectInfo(fx).join(' · ') : '没有匹配的效果';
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
        '已生效',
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
      if (!d || !(d.name + (window.crabText?.ui(d.name) || '') + c.id).toLowerCase().includes(q)) return;
      const item = document.createElement('div');
      item.className = 'ownedRow';
      Object.assign(item.dataset, { help: 'owned', idx: i });
      const title = btn((r.permanent ? '' : '临时 · ') + r.zone + '  ' + d.name + (c.up ? ' +' : ''), () => {});
      const up = btn(c.up ? '还原' : '升级', () => note('ownedMsg', () => ex().deckChange(c, !c.up)));
      up.disabled = !d.up;
      up.className = 'act';
      const del = btn('删除', () => {
        if (armed !== item) {
          if (armed) armed.lastChild.textContent = '删除';
          armed = item;
          del.textContent = '确认';
          setTimeout(() => {
            if (armed === item) {
              armed = null;
              del.textContent = '删除';
            }
          }, 3000);
          return;
        }
        note('ownedMsg', () => ex().deckChange(c, null), '已删除');
      });
      del.className = 'act danger';
      item.append(title, up, del);
      nodes.push(item);
    });
    el('owned').replaceChildren(...(nodes.length ? nodes : [rows.length ? '无匹配卡牌' : '请先进入冒险']));
  }
  el('ownedQuery').oninput = owned;
  for (const [id, up] of [
    ['b-up-all', true],
    ['b-down-all', false],
  ])
    el(id).onclick = () => note('ownedMsg', () => ex().deckChange(null, up), up ? '已全部升级' : '已全部还原');
  el('redeal').onclick = () => note('cardMsg', () => ex().redeal(), '已换牌');
  for (const k of ['energy', 'maxEnergy', 'tabs', 'light', 'tickets', 'levers']) {
    const set = () =>
      note(
        'valueMsg',
        () => {
          ex()[['light', 'tickets'].includes(k) ? 'runValue' : 'combatValue'](k, el('val-' + k).valueAsNumber);
          clean('val-' + k);
        },
        '已设定',
      );
    el('set-' + k).onclick = set;
    watch('val-' + k, set);
  }
  const saves = mountSaves({ root, el, hack, enabled, api });
  const saveKeys = {
    'crab-save': '第一章',
    'crab-save-2': '第二章',
    'crab-save-3': '第三章',
    'crab-save-4': '第四章',
    'crab-hard': '困难',
    'crab-loop': '循环',
    'crab-dark': '第二章 · 黑暗',
    'crab-dark-0': '黑暗 0',
    'crab-dark-ng': '黑暗二周目',
    'crab-ops': 'FTX 大厦',
    'crab-rush': '挑战',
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
      if (!r || r.net || !Number.isFinite(r.gold)) throw Error('无可用的本地存档');
      for (const [id, title, max] of [
        ['gold', '金币', 99999999],
        ['maxHp', '生命上限', 999999],
        ['hp', '生命', 999999],
        ['light', '手电筒电量', 100],
        ['tickets', '兑换券', 999999],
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
        line.append(title, n);
        el('saveFields').append(line);
        items.push({ id, title, obj, n });
      }
      editing = { k, raw, d, items };
      el('saveNote').textContent = '仅修改所选存档，写入前自动备份。';
    } catch (e) {
      el('saveNote').textContent = '存档无法读取';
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
        throw Error('进度已变化，请重新核对数值');
      }
      for (const { n, title } of items)
        if (!Number.isSafeInteger(n.valueAsNumber) || !n.validity.valid)
          throw Error(title + '须为 ' + n.min + ' 至 ' + n.max + ' 的整数');
      const max = items.find(a => a.id === 'maxHp')?.n.valueAsNumber,
        hp = items.find(a => a.id === 'hp')?.n.valueAsNumber;
      if (hp > max) throw Error('生命不能超过生命上限');
      if (!items.some(({ n, obj, id }) => obj[id] !== n.valueAsNumber)) throw Error('请先修改数值');
      localStorage.setItem(k + '-before-panel', raw);
      for (const { n, obj, id } of items) obj[id] = n.valueAsNumber;
      const next = JSON.stringify(d);
      if (hack._setItem) hack._setItem(k, next);
      else localStorage.setItem(k, next);
      if (localStorage.getItem(k) !== next) throw Error('写入未成功，请重新读取');
      location.reload();
    } catch (e) {
      el('saveNote').textContent = e.message;
    }
  };
  for (const id of ['renewPass', 'clearMobile']) el(id).onclick = () => note('valueMsg', () => ex()[id](), '已完成');
  const labels = {
    cage: '竖屏',
    gyro: '摇一摇',
    fold: '折叠',
    perm: '权限申请',
    g_same: '不可连打同类牌',
    g_many: '每回合最多打出 4 张牌',
    g_pay: '禁止打出 2 费以上的牌',
    bp: '本回合断点牌序',
    captcha: '滑块验证阻止攻击',
    build: '构建进度',
    slip: '待审批伤害',
    due: '剩余回合',
    order: '接下来依次审批',
    manager: '直属上级',
    finance: '财务',
    legal: '法务',
    groupA: '当前开放 A 组',
    groupB: '当前开放 B 组',
  };
  let chapterStamp;
  function chapterPanel() {
    const info = ex().chapterInfo(),
      key = JSON.stringify(info);
    el('b-gates').hidden = !!info.ch4;
    if (key === chapterStamp) return;
    chapterStamp = key;
    const { ch4, hints = [], known, battle, clear, steps } = info;
    el('chapterExtra').hidden = known == null && !battle && steps == null && !hints.length;
    el('chapterName').textContent = ch4 ? '第四章' : '第一章 · 困难';
    el('clearMobile').hidden = !battle;
    el('clearMobile').disabled = !clear;
    el('renewPass').hidden = steps == null;
    el('renewPass').disabled = steps === 30;
    const lines = hints.map(v =>
      typeof v === 'string'
        ? [labels[v]]
        : [labels[v[0]], Array.isArray(v[1]) ? v[1].map(i => labels[i]).join(' → ') : v[1]],
    );
    if (known != null) lines.push(['已识别词条', known]);
    if (steps != null) lines.push(['访客码剩余步数', steps]);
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
        el('saveKey').replaceChildren(...keys.map(k => new Option(saveKeys[k], k)));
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
          ? units.map((u, i) => new Option(i ? (u.def?.name || '敌人') + ' · ' + i : '自己', i))
          : [new Option('战斗中可修改', '')]),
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
          const a = btn((tips.fx[k]?.[0] || k) + ' × ' + n, () => {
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
  el('target').add(new Option('战斗中可修改', ''));
  renderFx();
  root.addEventListener('click', () => queueMicrotask(tick));
  setInterval(tick, 220);
  return { rebuild, hide, show, tick };
}
