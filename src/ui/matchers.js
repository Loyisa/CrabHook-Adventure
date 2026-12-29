import { catalogs, keys, translateGame } from '../lang/index.js';

// The game renders plain DOM, sometimes with a name and effect in adjacent nodes.
// Compare literal localized strings. No translation may introduce a regular expression.
function normalize(text) {
  return String(text || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, '')
    .replace(/&(?:#39|apos);|[’‘]/gi, "'").replace(/[\s\u200b\u2060]/g, '')
    .replace(/[。.!！]$/, '').toLowerCase();
}

const groups = new Set(['choice', 'bug', 'rule', 'perk', 'forge', 'service']);
const matcherKeys = keys.filter(key => groups.has(key.split('.')[0]));
const cache = new WeakMap();
let defaults;
export function getMatchers(translator) {
  const tr = typeof translator === 'function' ? translator : null;
  if (!tr && defaults) return defaults;
  if (tr && cache.has(tr)) return cache.get(tr);

  const lists = Object.fromEntries([...groups].map(group => [group, new Map()]));
  for (const key of matcherKeys) {
    const [group, id] = key.split('.');
    const list = lists[group];
    if (!list.has(id)) list.set(id, new Set());
    const values = list.get(id);
    // The native translator is authoritative. Catalog aliases cover older builds
    // and mixed-language dialogs without modifying the game's language module.
    if (tr) values.add(normalize(translateGame(catalogs.zh_CN[key], tr)));
    for (const catalog of Object.values(catalogs)) values.add(normalize(catalog[key]));
    values.delete('');
  }
  const matchers = {};
  for (const [group, list] of Object.entries(lists)) {
    const rows = [...list].map(([id, values]) => [id, [...values]]);
    if (group === 'service') {
      for (const [id, values] of rows) {
        matchers[id] = { test(text) {
          const s = normalize(text);
          return values.some(v => id === 'atmLeave' ? s.startsWith(v) : s.includes(v));
        } };
      }
    } else matchers[group] = rows;
  }
  if (tr) cache.set(tr, matchers);
  else defaults = matchers;
  return matchers;
}

export function matchByPrefix(text, list) {
  const s = normalize(text);
  return list.find(([, variants]) => variants.some(v => s.includes(v)))?.[0] || '';
}

export function matchChoiceId(text, m = getMatchers()) {
  const s = normalize(text);
  // Prefer a full event description over a short, shared camp action.
  let best = null;
  let length = 0;
  for (const [id, variants] of m.choice) {
    for (const v of variants) {
      if (s === v) return id;
      if (id.startsWith('ops_bluff_')) continue;
      if (v.length > length && s.includes(v)) {
        best = id;
        length = v.length;
      }
    }
  }
  return best;
}

export const matchForgePromptId = (text, m) => matchByPrefix(text, m.forge) || null;

export function extractBugsFromText(text, m) {
  const s = normalize(text);
  return m.bug.filter(([, variants]) => variants.some(v => s.includes(v))).map(([id]) => id);
}

export function extractCardBugs(el, m) {
  const tip = el.getAttribute?.('data-tip-html') || '';
  return tip.includes('class="ai') ? extractBugsFromText(tip, m) : [];
}
