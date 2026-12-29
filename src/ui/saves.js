import tips from './tips.json' with { type: 'json' };
export function mountSaves({ root, el, hack, enabled, api }) {
  const definitions = new Set(Object.keys(tips.cards));
  const localRun = r =>
    r &&
    [1, 2, 3, 4].includes(r.ch) &&
    Number.isInteger(r.seed) &&
    Array.isArray(r.deck) &&
    Number.isFinite(r.hp) &&
    Number.isFinite(r.maxHp);

  function mode(r) {
    // 与游戏的自动存档优先级一致，避免把困难或支线进度备份到主线。
    if (r.net) {
      const label = r.side
        ? r.side === 'rush'
          ? '挑战'
          : '支线'
        : r.loop
          ? '循环'
          : r.hard
            ? '困难'
            : r.dark
              ? r.dark.ng
                ? '黑暗 NG'
                : r.dark.raw
                  ? '黑暗 0'
                  : '黑暗'
              : r.ops
                ? '行动'
                : '第 ' + r.ch + ' 章';
      return ['联机 · ' + label, null];
    }
    if (r.side) return r.side === 'rush' ? ['挑战', 'crab-rush'] : ['支线', null];
    if (r.loop) return ['循环', 'crab-loop'];
    if (r.hard) return ['困难', 'crab-hard'];
    if (r.dark)
      return r.dark.ng ? ['黑暗 NG', 'crab-dark-ng'] : r.dark.raw ? ['黑暗 0', 'crab-dark-0'] : ['黑暗', 'crab-dark'];
    if (r.ops) return ['行动', 'crab-ops'];
    return ['第 ' + r.ch + ' 章', 'crab-save' + (r.ch === 1 ? '' : '-' + r.ch)];
  }
  const slots = new Map([
    ['crab-save', '第一章'],
    ['crab-save-2', '第二章'],
    ['crab-save-3', '第三章'],
    ['crab-save-4', '第四章'],
    ['crab-hard', '困难'],
    ['crab-loop', '循环'],
    ['crab-dark', '第二章 · 黑暗'],
    ['crab-dark-ng', '黑暗 NG'],
    ['crab-dark-0', '黑暗 0'],
    ['crab-ops', 'FTX 大厦'],
    ['crab-rush', '挑战'],
    ['crab-meta', '图鉴与成就'],
    ['fishing-crab-master-v1', '钓蟹小游戏'],
  ]);
  const format = 'crab-adventure-saves',
    copiesKey = 'crab-panel-copies-v1';
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const read = k => localStorage.getItem(k);
  const dateText = at => (Number.isFinite(at) ? new Date(at).toLocaleString('zh-CN', { hour12: false }) : '未记录时间');
  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
  const onTitle = () =>
    enabled() && !!document.querySelector('#ide.layer') && !document.querySelector('#battle,#map') && root.isConnected;
  const snapshot = keys => Object.fromEntries(Array.from(keys, k => [k, read(k)]));
  const present = () => [...slots.keys()].filter(k => read(k) !== null);
  let review = null,
    saving = false;
  const message = (text, error = false) => {
    el('saveMsg').textContent = text;
    el('saveMsg').dataset.error = String(error);
  };
  function guard(fn) {
    return async () => {
      if (saving) return;
      saving = true;
      message('');
      try {
        await fn();
      } catch (e) {
        message(
          e.name === 'SyntaxError'
            ? 'JSON 格式无效，请检查存档文件。'
            : e.name === 'QuotaExceededError'
              ? '本机空间不足，未能保存备份。请先导出文件。'
              : e.message || '操作失败',
          true,
        );
      } finally {
        saving = false;
        syncSaves(true);
      }
    };
  }
  function safeParse(raw) {
    return JSON.parse(raw, (key, v) => {
      if (
        ['__proto__', 'prototype', 'constructor'].includes(key) ||
        (typeof v === 'number' && !Number.isFinite(v)) ||
        (typeof v === 'string' && /<\s*\/?[a-z][^>]*>/i.test(v))
      )
        throw Error('文件含不支持的数据');
      return v;
    });
  }
  function checkSlot(k, d) {
    const bad = () => {
      throw Error((slots.get(k) || '未知存档') + ' 的格式或版本不匹配');
    };
    if (!slots.has(k) || !isObj(d)) bad();
    if (k === 'crab-meta') {
      if (!Array.isArray(d.seen) || !Array.isArray(d.achieved) || !Number.isFinite(d.wins)) bad();
      return;
    }
    if (k === 'fishing-crab-master-v1') {
      if (!Number.isFinite(d.coins) || !Number.isFinite(d.caught) || !isObj(d.dex)) bad();
      return;
    }
    const r = d.run,
      w = d.world;
    if (
      !isObj(r) ||
      !localRun(r) ||
      mode(r)[1] !== k ||
      r.v !== 1 ||
      !Number.isInteger(r.s) ||
      !Number.isFinite(r.gold) ||
      r.maxHp < 1 ||
      !isObj(r.flags) ||
      !isObj(r.stats) ||
      !Array.isArray(r.beaten) ||
      !Array.isArray(r.relics) ||
      !Number.isFinite(d.at) ||
      !r.deck.every(
        c =>
          isObj(c) &&
          typeof c.id === 'string' &&
          /^[a-zA-Z0-9_-]+$/.test(c.id) &&
          (definitions.has(c.id) || typeof api()?.extended?.info(c.id)?.name === 'string') &&
          (c.up == null || typeof c.up === 'boolean'),
      )
    )
      bad();
    if (r.side === 'rush') {
      if (!Number.isInteger(r.round) || r.round < 1) bad();
      return;
    }
    if (
      !isObj(w) ||
      !Number.isInteger(w.x) ||
      !Number.isInteger(w.z) ||
      !Array.isArray(w.foes) ||
      !Array.isArray(w.camp) ||
      typeof w.seen !== 'string' ||
      !Array.isArray(w.chests) ||
      !Array.isArray(w.coins) ||
      !isObj(w.gates) ||
      !isObj(w.talked)
    )
      bad();
    if ((r.ch > 1 || r.loop) && (!isObj(w.map) || !Array.isArray(w.map.grid) || !isObj(w.map.spots))) bad();
    if (r.dark && (!Number.isFinite(r.dark.light) || r.ch !== 2)) bad();
    if (r.ch === 4 && (k !== 'crab-save-4' || !Array.isArray(w.map?.lists?.FOUNTS) || !Number.isInteger(w.map?.seed)))
      bad();
    if (k === 'crab-save-3' && r.flags.map3 !== 2) bad();
    if (r.ops && !w.map?.tower) bad();
    if (r.hard && !isObj(r.hard.known)) bad();
  }
  function summary(raw) {
    if (raw === null) return '空槽';
    try {
      const d = JSON.parse(raw);
      if (d.run) {
        const r = d.run;
        return (
          '生命 ' + r.hp + '/' + r.maxHp + ' · 金币 ' + r.gold + ' · ' + r.deck.length + ' 张牌\n' + dateText(d.at)
        );
      }
      if (Array.isArray(d.seen)) return '图鉴 ' + d.seen.length + ' · 成就 ' + d.achieved.length + ' · 通关 ' + d.wins;
      return '已钓 ' + d.caught + ' · 金币 ' + d.coins;
    } catch {
      return '无法读取此存档';
    }
  }
  function getCopies() {
    const entries = JSON.parse(read(copiesKey) || '[]');
    if (!Array.isArray(entries)) throw Error('本地备份列表无法读取');
    return entries;
  }
  function archive(data, label) {
    const next = [{ at: Date.now(), label, data }, ...getCopies()].slice(0, 3);
    localStorage.setItem(copiesKey, JSON.stringify(next));
  }
  function exportData(data, name) {
    if (!Object.keys(data).length) throw Error('没有可导出的存档');
    const entries = {};
    for (const [k, v] of Object.entries(data)) {
      if (!slots.has(k)) throw Error('未知存档项');
      entries[k] = v === null ? null : JSON.parse(v);
    }
    const contents = JSON.stringify({ format, version: 1, createdAt: Date.now(), entries }, null, 2);
    const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name + '-' + stamp() + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    message('已发起下载，共 ' + Object.keys(entries).length + ' 项。');
  }
  function cancelReview() {
    review = null;
    el('saveHome').hidden = false;
    el('review').hidden = true;
    el('saveItems').replaceChildren();
  }
  function preview(data, name) {
    cancelReview();
    const items = Object.entries(data);
    if (!items.length) throw Error('文件内没有存档');
    const rows = items.map(([k, raw]) => {
      if (!slots.has(k) || (raw !== null && typeof raw !== 'string')) throw Error('含未知存档项');
      if (raw !== null) checkSlot(k, safeParse(raw));
      const old = read(k);
      const label = document.createElement('label'),
        box = document.createElement('input'),
        desc = document.createElement('span');
      label.className = 'chk';
      box.dataset.slot = k;
      box.type = 'checkbox';
      box.checked = raw !== old && raw !== null;
      box.disabled = raw === old;
      const change = raw === old ? '相同' : raw === null ? '清空' : old === null ? '新增' : '覆盖';
      desc.textContent =
        slots.get(k) +
        ' · ' +
        change +
        '\n' +
        summary(raw) +
        (raw !== old && old !== null ? '\n本机 ' + summary(old) : '');
      label.append(box, desc);
      return { k, raw, old, box, label };
    });
    review = rows;
    el('reviewName').textContent = name;
    el('selectActions').hidden = rows.filter(r => !r.box.disabled).length < 2;
    countSelected();
    el('saveItems').replaceChildren(...rows.map(r => r.label));
    el('saveHome').hidden = true;
    el('review').hidden = false;
    root.querySelector('.content').scrollTop = 0;
    message(rows.every(r => r.raw === r.old) ? '与本机一致，无需导入。' : '仅覆盖勾选项，自动备份后刷新游戏。');
  }
  function countSelected() {
    if (!review) return;
    const selected = review.filter(r => r.box.checked && !r.box.disabled);
    const cleared = selected.filter(r => r.raw === null).length;
    el('saveCount').textContent =
      '已选 ' + selected.length + '/' + review.length + (cleared ? '，清空 ' + cleared + ' 项' : '');
  }
  function parseFile(text) {
    const file = safeParse(text.replace(/^\uFEFF/, ''));
    if (!isObj(file)) throw Error('请选择有效的 JSON 存档');
    let entries = file;
    if (Object.hasOwn(file, 'format')) {
      if (file.format !== format || file.version !== 1 || !isObj(file.entries)) throw Error('不支持此备份版本');
      entries = file.entries;
    } else if (isObj(file.run)) {
      const key = mode(file.run)[1];
      entries = { [key]: file };
    }
    const data = Object.create(null);
    for (const [k, item] of Object.entries(entries)) {
      if (!slots.has(k)) throw Error('文件含未知项目，已取消导入');
      data[k] = item === null && file.format === format ? null : typeof item === 'string' ? item : JSON.stringify(item);
    }
    return data;
  }
  function applyReview() {
    if (!onTitle()) throw Error('请回到游戏标题页再导入');
    const selected = review?.filter(r => r.box.checked && !r.box.disabled) || [];
    if (!selected.length) throw Error('请勾选要覆盖的存档');
    if (selected.some(r => read(r.k) !== r.old)) throw Error('本机进度已变化，请取消后重新选择文件');
    const previous = read(copiesKey);
    archive(Object.fromEntries(selected.map(r => [r.k, r.old])), '导入覆盖前');
    const write = (k, raw) =>
      raw === null
        ? hack._removeItem
          ? hack._removeItem(k)
          : localStorage.removeItem(k)
        : hack._setItem
          ? hack._setItem(k, raw)
          : localStorage.setItem(k, raw);
    try {
      for (const r of selected) write(r.k, r.raw);
      if (selected.some(r => read(r.k) !== r.raw)) throw Error('写入结果不一致');
    } catch (err) {
      try {
        // 先回退使占用增加的项目，确保其余项目也有空间恢复。
        const delta = r => (r.raw?.length ?? 0) - (r.old?.length ?? 0);
        for (const r of selected.sort((a, b) => delta(b) - delta(a))) {
          if (read(r.k) === r.raw) write(r.k, r.old);
        }
        if (selected.some(r => read(r.k) !== r.old)) throw Error();
        write(copiesKey, previous);
      } catch {
        throw Error('部分写入未能回退，请下载覆盖前的备份。');
      }
      throw Error('写入失败，已回退 · ' + err.message);
    }
    cancelReview();
    message('已导入，正在刷新游戏…');
    location.reload();
  }
  let last = -Infinity;
  function syncSaves(force = false) {
    const here = onTitle(),
      available = enabled();
    const canImport = here && available && !saving;
    el('openSave').disabled = !canImport;
    el('importSave').disabled = !canImport || !review?.some(r => r.box.checked && !r.box.disabled);
    if (!force && performance.now() - last < 600) return;
    last = performance.now();
    try {
      const count = present().length;
      el('exportAll').disabled = saving || !count;
      const text = !available
        ? '联机中仅可导出本机存档。'
        : !here
          ? '可导出最近存档点。回到游戏标题页后可导入。'
          : count
            ? '本机共 ' + count + ' 项。导入时可选择要覆盖的项目。'
            : '本机还没有存档，可直接选择 JSON 文件导入。';
      if (el('saveContext').textContent !== text) el('saveContext').textContent = text;
      el('priorCopy').hidden = !getCopies().some(c => c?.label === '导入覆盖前' && isObj(c.data));
    } catch (e) {
      message('无法读取本机存档或备份列表。', true);
    }
  }
  el('exportAll').onclick = guard(() => exportData(snapshot(present()), 'crab-all'));
  el('priorCopy').onclick = guard(() => {
    const copy = getCopies().find(c => c?.label === '导入覆盖前' && isObj(c.data));
    if (!copy) throw Error('未找到上次覆盖前的备份');
    exportData(copy.data, 'crab-before-import');
  });
  el('openSave').onclick = () => {
    if (!onTitle() || saving) return;
    const input = el('saveFile');
    input.value = '';
    message('');
    input.click();
  };
  el('saveFile').onchange = guard(async () => {
    const file = el('saveFile').files?.[0];
    if (!file) return;
    cancelReview();
    if (file.size > 16 * 1024 * 1024) throw Error('文件超过 16 MB');
    const data = parseFile(await file.text());
    if (!onTitle()) throw Error('请返回游戏标题页重新选择存档。');
    preview(data, '导入预览 · ' + file.name);
  });
  el('saveItems').onchange = () => {
    countSelected();
    syncSaves(true);
  };
  const checkAll = on => {
    for (const r of review || []) r.box.checked = on && !r.box.disabled && r.raw !== null;
    countSelected();
    syncSaves(true);
  };
  el('pickAll').onclick = () => checkAll(true);
  el('pickNone').onclick = () => checkAll(false);
  el('cancelSave').onclick = () => {
    cancelReview();
    message('已取消，本机进度未变。');
    root.querySelector('.content').scrollTop = 0;
  };
  el('importSave').onclick = guard(applyReview);
  return syncSaves;
}
