import words from './en.json' with { type: 'json' };
import hk from './zh-HK.json' with { type: 'json' };
import tw from './zh-TW.json' with { type: 'json' };

const languages = { 'zh-CN': '简体中文', 'zh-HK': '繁體中文（香港）', 'zh-TW': '繁體中文（台灣）', en: 'English' };
export function initText() {
  const convert = Object.create(null);
  function detect(tags) {
    for (const tag of tags) {
      const [base, ...parts] = String(tag).toLowerCase().split(/[-_]/);
      if (base === 'en') return 'en';
      if (base !== 'zh') continue;
      if (parts.includes('hans')) return 'zh-CN';
      if (parts.includes('hk') || parts.includes('mo')) return 'zh-HK';
      if (parts.includes('tw') || parts.includes('hant')) return 'zh-TW';
      return 'zh-CN';
    }
    return 'zh-CN';
  }
  let stored;
  try {
    stored = localStorage.getItem('crab-lang');
  } catch {}
  const query = new URLSearchParams(location.search).get('lang');
  const lang = Object.hasOwn(languages, query)
      ? query
      : Object.hasOwn(languages, stored)
        ? stored
        : detect(navigator.languages?.length ? navigator.languages : [navigator.language]),
    en = lang === 'en';
  if (!query && stored !== lang)
    try {
      localStorage.setItem('crab-lang', lang);
    } catch {}
  const hasHan = /[\u3400-\u9fff]/;
  const ui = text => {
    if (!text || !hasHan.test(text)) return text;
    if (text.includes('\n')) return text.split('\n').map(ui).join('\n');
    if (text.startsWith('钓蟹大冒险 · 冒险助手 v'))
      return text.replace('钓蟹大冒险 · 冒险助手', words['钓蟹大冒险 · 冒险助手']);
    const raw = text.trim();
    const exported = raw.match(/^已发起下载，共\s*(\d+)\s*项。$/);
    if (exported) return 'Download started · ' + exported[1] + (exported[1] === '1' ? ' item' : ' items');
    const selection = raw.match(/^已选\s*(\d+)\/(\d+)(?:，清空\s*(\d+)\s*项)?$/);
    if (selection)
      return 'Selected ' + selection[1] + '/' + selection[2] + (selection[3] ? ' · Clear ' + selection[3] : '');
    if (raw === '部分写入未能回退，请保留并导出「恢复前」备份。')
      return 'Some changes couldn’t be undone. Keep and export the pre-restore backup.';
    if (/^本机共/.test(raw))
      return raw
        .replace(/^本机共 (\d+).*$/, '$1 local saves. Select which slots to overwrite when importing.')
        .replace(/^1 local saves/, '1 local save');
    if (/^图鉴 \d/.test(raw))
      return raw.replace('图鉴', 'Seen').replace('成就', 'Achievements').replace('通关', 'Clears');
    if (/^第\s*\d+\s*章/.test(raw)) text = text.replace(/第\s*(\d+)\s*章/, 'Chapter $1');
    if (words[raw]) return text.replace(raw, () => words[raw]);
    if (raw.includes(' · '))
      return text
        .split(' · ')
        .map(v => ui(v))
        .join(' · ');
    return text.replace(/第\s*(\d+)\s*章/g, 'Chapter $1').replace(/[\u3400-\u9fff]+/g, s => words[s] || s);
  };
  const translate = (text, code) => (convert[code] ? convert[code](text) : code === 'en' ? ui(text) : text);
  window.crabText = { en, lang, words, ui, convert, tables: { 'zh-HK': hk, 'zh-TW': tw } };

  document.documentElement.lang = lang;
  if (en) {
    document.title = 'Crab Fishing Adventure';

    const el = document.querySelector('#boot')?.lastChild;
    if (el?.nodeType === 3) el.data = 'Compiling crabs…';
  }
  const original = new WeakMap();
  function localize(root, language) {
    function apply(node) {
      if (node.nodeType === 3) {
        if (['SCRIPT', 'STYLE', 'TEXTAREA'].includes(node.parentElement?.tagName)) return;
        let entry = original.get(node);
        if (!entry || entry.last !== node.data) entry = { source: node.data };
        const next = translate(entry.source, language());
        if (next !== node.data) node.data = next;
        entry.last = next;
        original.set(node, entry);
      } else if (node.nodeType === 1) {
        for (const k of ['title', 'placeholder', 'aria-label', 'label', 'alt']) {
          let a = node.getAttributeNode(k);
          if (!a) continue;
          let entry = original.get(a);
          if (!entry || entry.last !== a.value) entry = { source: a.value };
          let v = translate(entry.source, language());
          if (v !== a.value) a.value = v;
          entry.last = v;
          original.set(a, entry);
        }
      }
    }
    function visit(el) {
      if (el.nodeType === 1 && el.closest('[data-languages]')) return;
      if (el.nodeType === 3 && el.parentElement?.closest('[data-languages]')) return;
      apply(el);
      if (el.nodeType !== 3) {
        let w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
          acceptNode: n => (n.nodeType === 1 && n.hasAttribute('data-languages') ? 2 : 1),
        });
        while (w.nextNode()) apply(w.currentNode);
      }
    }
    let obs = new MutationObserver(rows => {
      for (const r of rows)
        if (r.type === 'childList') {
          for (const el of r.addedNodes) visit(el);
        } else apply(r.target);
    });
    obs.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title', 'aria-label', 'placeholder', 'label', 'alt'],
    });
    visit(root);
    return () => visit(root);
  }

  window.crabText.mountHook = root => {
    let lang = 'auto';
    try {
      lang = localStorage.getItem('crab-hook-locale') || 'auto';
    } catch {
      // Storage can be unavailable in private browsing.
    }
    if (!Object.hasOwn(languages, lang)) lang = 'auto';
    const selected = () => (lang === 'auto' ? window.crabText.lang : lang);
    const pane = root.querySelector('[data-p="misc"]');
    const wrap = document.createElement('div');
    wrap.dataset.languages = '';
    wrap.innerHTML =
      '<details class="langPick"><summary></summary><div><button type="button" data-lang="auto"></button>' +
      Object.entries(languages)
        .map(([id, label]) => '<button type="button" data-lang="' + id + '">' + label + '</button>')
        .join('') +
      '</div></details>';
    pane.prepend(wrap);
    const style = document.createElement('style');
    style.textContent =
      '.langPick{margin-bottom:10px;text-align:left}.langPick summary,.langPick button{list-style:none;cursor:pointer;display:block;border:1px solid #b6bdc9;background:#fff;border-radius:7px;color:#283752;width:100%;padding:7px 11px;text-align:left;font:inherit}.langPick summary:after{content:"▾";float:right}.langPick[open] summary:after{content:"▴"}.langPick summary::-webkit-details-marker{display:none}.langPick div{padding:4px;background:#eef2fa;border-radius:7px}.langPick button{border:none;background:none}.langPick button:hover,.langPick button.on{background:#d8e8ff;color:#1b57af}:host([lang=en]) .tab{padding-inline:4px;font-size:14px}:host([lang=en]) .btn{white-space:normal;line-height:1.15;min-height:32px;height:auto;padding:5px}:host([lang=en]) .row{font-size:14px}:host([lang=en]) .tt{font-size:17px}:host([lang=en]) .wm{font-size:13px}';
    root.append(style);
    const sync = localize(root, selected);
    function update() {
      const code = selected(),
        english = code === 'en';
      root.host.lang = code;
      const follow = english ? 'Follow game' : translate('跟随游戏', code);
      wrap.querySelector('[data-lang=auto]').textContent = follow;
      wrap.querySelector('summary').textContent =
        (english ? 'CrabHook language · ' : translate('助手语言 · ', code)) +
        (lang === 'auto' ? follow : languages[lang]);
      wrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', lang === b.dataset.lang));
      sync();
    }
    wrap.addEventListener('click', e => {
      const k = e.target.dataset.lang;
      if (!k) return;
      lang = k;
      try {
        localStorage.setItem('crab-hook-locale', k);
      } catch {
        // The selection still applies to this session.
      }
      wrap.firstChild.open = false;
      update();
    });
    update();
  };
  if (en) {
    const fit = card => {
      if (!card.isConnected || !card.offsetWidth) return;
      let name = card.querySelector('.name'),
        body = card.querySelector('.text');
      if (name) {
        name.style.fontSize = '';
        let n = parseFloat(getComputedStyle(name).fontSize);
        if (name.scrollWidth > name.clientWidth)
          name.style.fontSize = Math.max(9, (n * name.clientWidth) / (name.scrollWidth + 2)) + 'px';
      }
      if (body) {
        const edge = card.querySelector('.kind,.rar')?.offsetTop || card.clientHeight - 6;
        const room = edge - body.offsetTop - 2;
        if (room > 10) {
          let n = parseFloat(getComputedStyle(body).fontSize);
          while (body.scrollHeight > room && n > 8) {
            n -= 0.4;
            body.style.fontSize = n + 'px';
          }
        }
      }
    };
    window.crabText.fit = fit;
    new MutationObserver(rows => {
      let cards = new Set();
      for (let r of rows)
        for (const el of r.addedNodes)
          if (el.nodeType === 1) {
            if (el.matches('.card')) cards.add(el);
            if (el.matches('.text,.name') && el.parentElement?.matches('.card')) cards.add(el.parentElement);
            if (el.childElementCount) el.querySelectorAll('.card').forEach(c => cards.add(c));
          }
      if (cards.size) requestAnimationFrame(() => cards.forEach(fit));
    }).observe(document.body, { childList: true, subtree: true });
    document.fonts.ready.then(() => document.querySelectorAll('.card').forEach(fit));
  }
}
