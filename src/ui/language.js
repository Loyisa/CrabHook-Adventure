import {
  tags, connectGameLocale, detectLanguage, hookLocale, hookPreference, hookTag, msg, msgAt, setHookLanguage,
} from '../lang/index.js';

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* session only */ }
}

// Bind only explicit template references. Dynamic labels are produced by their
// renderers, so a language switch never rewrites arbitrary text in the document.
export function bindTemplate(root, render, api) {
  // The game finishes locale initialization before mounting the overlay.
  function followGame() {
    const tag = document.documentElement.lang || stored('crab-lang') ||
      detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
    connectGameLocale(tag, api?.getLocaleTranslator?.());
  }
  followGame();
  const observer = new MutationObserver(() => {
    if (!root.host.isConnected) return observer.disconnect();
    const previous = hookLocale();
    followGame();
    if (hookLocale() !== previous) root.dispatchEvent(new Event('localechange'));
  });
  observer.observe(document.documentElement, { attributeFilter: ['lang'] });
  setHookLanguage(stored('crab-hook-locale'));
  root.innerHTML = render(key => '@@' + key + '@@');
  const bindings = [];
  function bind(node) {
    const property = node.nodeType === 3 ? 'data' : 'value';
    const source = node[property];
    if (!source.includes('@@')) return;
    bindings.push(() => {
      node[property] = source.replace(/@@([\w.]+)@@/g, (_, key) => msg(key));
    });
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeType === 3) bind(node);
    else for (const attr of node.attributes) bind(attr);
  }
  function update() {
    root.host.lang = hookTag();
    for (const renderLabel of bindings) renderLabel();
  }
  root.addEventListener('localechange', update);
  update();
}

export function mountLanguagePicker(root) {
  const pane = root.querySelector('[data-p="misc"]');
  const wrap = document.createElement('details');
  wrap.className = 'langPick';
  const summary = document.createElement('summary');
  const list = document.createElement('div');
  wrap.append(summary, list);
  for (const tag of ['auto', ...Object.keys(tags)]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.lang = tag;
    list.append(button);
  }
  function update() {
    const selected = hookPreference();
    for (const button of list.children) {
      const tag = button.dataset.lang;
      const active = selected === tag;
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
      button.textContent = tag === 'auto' ? msg('language.follow_game') : msgAt('language.name', tags[tag]);
      if (active) summary.textContent = msg('language.menu', { language: button.textContent });
    }
  }
  list.addEventListener('click', event => {
    const tag = event.target.dataset.lang;
    if (!tag) return;
    wrap.open = false;
    if (tag === hookPreference()) return;
    setHookLanguage(tag);
    save('crab-hook-locale', tag);
    root.dispatchEvent(new Event('localechange'));
  });
  root.addEventListener('localechange', update);
  update();
  pane.prepend(wrap);
}
