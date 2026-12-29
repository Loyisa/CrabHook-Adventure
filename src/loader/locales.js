import { initText } from '../locales/runtime.js';
import { adaptCardText } from './english.js';
import { rewriteModuleImports } from './patcher.js';

// Only use the adapter on a matching language module. Other builds retain native startup.
export async function prepareLocales(code, helper, base) {
  if (!helper?.url || !code.includes(helper.url) || !/\/phone-[\w-]+\.js$/.test(helper.url)) return code;
  const res = await fetch(helper.url, { cache: 'default' });
  if (!res.ok) return code;
  let src = rewriteModuleImports(await res.text(), base);
  if (
    !src.includes('g=null,_=new Map') ||
    !src.includes('function t({own:') ||
    !src.includes('l={"zh-CN":') ||
    !src.includes(',m=p(new URLSearchParams(')
  )
    return code;
  const style = document.createElement('style');
  style.textContent = __LANG_CSS__;
  document.head.append(style);
  initText();
  src = src
    .replace('l={"zh-CN":', 'l={en:"English","zh-CN":')
    .replace(/,m=p\(new URLSearchParams\(location.search\).*?,h=e=>/, ',m=window.crabText.lang,h=e=>')
    .replace('g=null,_=new Map', 'g=m==="en"?(s=>window.crabText.words[s]??s):null,_=new Map');
  src += '\nfor(const [id,table] of Object.entries(window.crabText.tables)) window.crabText.convert[id]=t(table);';
  const blob = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  let next = code.replaceAll(helper.url, blob);
  if (window.crabText.en) next = adaptCardText(next);
  helper.url = blob;
  return next;
}
