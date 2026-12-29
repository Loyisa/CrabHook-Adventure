import zhCN from './zh_CN.json' with { type: 'json' };
import zhTW from './zh_TW.json' with { type: 'json' };
import zhHK from './zh_HK.json' with { type: 'json' };
import enUS from './en_US.json' with { type: 'json' };

// Keep the game's storage and HTML language tags separate from resource IDs.
export const catalogs = { zh_CN: zhCN, zh_TW: zhTW, zh_HK: zhHK, en_US: enUS };
export const tags = { 'zh-CN': 'zh_CN', 'zh-TW': 'zh_TW', 'zh-HK': 'zh_HK', en: 'en_US' };
export const keys = Object.keys(zhCN);
let game = 'zh_CN';
let preference = 'auto';

export function detectLanguage(list) {
  for (const tag of list) {
    const [base, ...parts] = String(tag).toLowerCase().split(/[-_]/);
    if (base === 'en') return 'en';
    if (base !== 'zh') continue;
    if (parts.includes('hans')) return 'zh-CN';
    if (parts.includes('hk') || parts.includes('mo')) return 'zh-HK';
    if (parts.includes('hant') || parts.includes('tw')) return 'zh-TW';
    return 'zh-CN';
  }
  return 'zh-CN';
}

export function setGameLanguage(tag) {
  game = tags[detectLanguage([tag])];
}

export function setHookLanguage(tag) {
  preference = Object.hasOwn(tags, tag) ? tag :
    Object.keys(tags).find(key => tags[key] === tag) || 'auto';
}

export const hookLocale = () => preference === 'auto' ? game : tags[preference];
export const hookPreference = () => preference;
export const hookTag = () => Object.keys(tags).find(tag => tags[tag] === hookLocale());

// The native helper takes source text and uses the active game language.
// Keep its input separate from Hook keys, even when the panel follows the game.
let nativeTranslator;
export function connectGameLocale(tag, translator) {
  setGameLanguage(tag);
  nativeTranslator = typeof translator === 'function' ? translator : null;
}

export function translateGame(source, translator = nativeTranslator) {
  if (!source || !translator) return source;
  try {
    const text = translator(source);
    return typeof text === 'string' && text ? text : source;
  } catch {
    return source;
  }
}

export function msgAt(key, locale, params) {
  if (!Object.hasOwn(zhCN, key)) return key;
  const translated = catalogs[locale]?.[key];
  const pattern = translated ?? (locale === game ? translateGame(zhCN[key]) : zhCN[key]);
  if (!params) return pattern;
  return pattern.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : match);
}

// Hook equivalents of the game's plain text and positional formatting calls.
// Named parameters are supported as well, so translations can reorder values.
export const msg = (key, params) => msgAt(key, hookLocale(), params);
export const optionalMsg = key => Object.hasOwn(zhCN, key) ? msg(key) : '';
export const format = (key, ...args) => msg(key, args);

// Resolve a tree of message IDs just like the game's locale helper resolves
// nested arrays and objects. Keep non-string values and field names intact.
export function messages(input) {
  if (typeof input === 'string') return msg(input);
  if (Array.isArray(input)) return input.map(messages);
  if (!input || typeof input !== 'object') return input;
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, messages(value)]));
}

export const plural = (key, count) => msg(count === 1 ? key + '_one' : key, { count });
