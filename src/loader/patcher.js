// Pure module-patching helpers shared by runtime loader and automated tests.

export function resolveSplitEntry(entryUrl, entryCode) {
  const gameM = entryCode.match(
    /\bimport\(\s*(['"`])(\.\.?\/[^'"`]*game[^'"`]*\.m?js(?:\?[^'"`]*)?)\1\s*\)/
  );
  if (!gameM) return null;

  const entryDir = new URL('./', entryUrl).href;
  const siteBase = new URL('../', entryDir).href;
  const gameUrl = new URL(gameM[2], entryDir).href;

  const cssUrls = [];
  const seen = new Set();
  for (const m of entryCode.matchAll(/['"`]([^'"`\s]+\.css(?:\?[^'"`]*)?)['"`]/g)) {
    const rel = m[1];
    const abs =
      rel.startsWith('/') || /^https?:/.test(rel)
        ? new URL(rel, entryUrl).href
        : rel.startsWith('./') || rel.startsWith('../')
          ? new URL(rel, entryDir).href
          : new URL(rel, siteBase).href;
    if (!seen.has(abs)) {
      seen.add(abs);
      cssUrls.push(abs);
    }
  }
  let initHelper = null;
  const preCallM = entryCode.match(/\bawait\s+([A-Za-z0-9_$]+)\(\)\.then\s*\(/);
  if (preCallM) {
    const localFn = preCallM[1];
    for (const impM of entryCode.matchAll(/import\s*\{([^}]+)\}\s*from\s*(['"])(\.\.?\/[^'"]+)\2/g)) {
      const bindings = impM[1].split(',').map(x => x.trim());
      for (const b of bindings) {
        const asM = b.match(/^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/);
        const orig = asM ? asM[1] : b;
        const local = asM ? asM[2] : b;
        if (local === localFn) {
          initHelper = { url: new URL(impM[3], entryDir).href, exportName: orig };
          break;
        }
      }
      if (initHelper) break;
    }
  }
  return initHelper ? { gameUrl, cssUrls, initHelper } : { gameUrl, cssUrls };
}

export function rewriteModuleImports(code, baseUrl) {
  const abs = rel => JSON.stringify(new URL(rel, baseUrl).href);

  // 1. Rewrite ONLY leading top-level static ES imports (never touches in-game flavor strings like "../hoc")
  const wsRe = /(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)+/y;
  const mapDepsRe = /const\s+__vite__mapDeps\s*=[^;\n]+;?/y;
  const relImpRe = /(import\s*(?:[^;'"]+?\bfrom\s*)?)(['"])(\.\.?\/[^'"]+)\2(\s*;?)/y;
  const otherImpRe = /import\s*(?:[^;'"]+?\bfrom\s*)?['"][^'"]+['"]\s*;?/y;

  let pos = 0;
  let head = '';
  const len = code.length;
  while (pos < len) {
    wsRe.lastIndex = pos;
    const ws = wsRe.exec(code);
    if (ws) {
      head += ws[0];
      pos = wsRe.lastIndex;
    }

    mapDepsRe.lastIndex = pos;
    const md = mapDepsRe.exec(code);
    if (md) {
      head += md[0];
      pos = mapDepsRe.lastIndex;
      continue;
    }

    relImpRe.lastIndex = pos;
    const ri = relImpRe.exec(code);
    if (ri) {
      head += ri[1] + abs(ri[3]) + ri[4];
      pos = relImpRe.lastIndex;
      continue;
    }

    otherImpRe.lastIndex = pos;
    const oi = otherImpRe.exec(code);
    if (oi) {
      head += oi[0];
      pos = otherImpRe.lastIndex;
      continue;
    }

    break;
  }

  let out = head + code.slice(pos);

  // 2. Rewrite relative dynamic JS chunk imports (e.g. import(`./_source-D8kR6Oi3.js`))
  out = out.replace(
    /\bimport\(\s*(['"`])(\.\.?\/[^'"`]+?\.m?js(?:\?[^'"`]*)?)\1\s*\)/g,
    (_, _q, rel) => `import(${abs(rel)})`
  );

  return out;
}

export function extractGameSymbols(code) {
  const pick = (re, idx = 1) => {
    const m = code.match(re);
    return m ? m[idx] : null;
  };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const codexM = code.match(
    /function ([A-Za-z0-9_$]+)\(\)\{([A-Za-z0-9_$]+)\.every\(\w+=>([A-Za-z0-9_$]+)\.seen\.includes\(\w+\)\)&&[A-Za-z0-9_$]+\(`codex`\)/
  );
  const bagM = code.match(
    /\{save:([A-Za-z0-9_$]+),adopt:([A-Za-z0-9_$]+),title:([A-Za-z0-9_$]+),openMap:([A-Za-z0-9_$]+),backToMap:[A-Za-z0-9_$]+,arrive:([A-Za-z0-9_$]+),hud:([A-Za-z0-9_$]+),/
  );
  const keyMeta = pick(/([A-Za-z0-9_$]+)=`crab-meta`/);
  const meta = codexM?.[3] || pick(/([A-Za-z0-9_$]+)=\{seen:\[\],achieved:\[\],wins:0/);
  const saveMeta =
    keyMeta && meta
      ? pick(
          new RegExp(
            `([A-Za-z0-9_$]+)=\\(\\)\\s*=>\\s*(?:\\{[^}]*?)?localStorage\\.setItem\\(${esc(keyMeta)},JSON\\.stringify\\(${esc(meta)}\\)\\)`
          )
        )
      : null;

  const codexList = codexM?.[2] || null;
  const codexList2 = codexList
    ? pick(new RegExp(`\\b${esc(codexList)}=Object\\.keys\\([A-Za-z0-9_$]+\\),([A-Za-z0-9_$]+)=Object\\.keys\\(`))
    : null;
  const codexList3 = codexList2
    ? pick(new RegExp(`\\b${esc(codexList2)}=Object\\.keys\\([A-Za-z0-9_$]+\\),([A-Za-z0-9_$]+)=Object\\.keys\\(`))
    : null;
  const codexList4 = codexList3
    ? pick(new RegExp(`\\b${esc(codexList3)}=Object\\.keys\\([A-Za-z0-9_$]+\\),([A-Za-z0-9_$]+)=Object\\.keys\\(`))
    : null;

  const relics =
    pick(/([A-Za-z0-9_$]+)=\{bodhi:\{/) ||
    pick(/relics\.includes\(\w+\)\|\|\w+\.relics\.push\(\w+\),([A-Za-z0-9_$]+)\[\w+\]\.gain\?\./);
  const relicTextsM = relics
    ? code.match(
        new RegExp(
          `for\\(let\\[\\w+,\\w+\\]of Object\\.entries\\(${esc(relics)}\\)\\)\\[\\w+\\.name,\\w+\\.text\\]=([A-Za-z0-9_$]+)\\[\\w+\\]\\|\\|([A-Za-z0-9_$]+)\\[\\w+\\]\\|\\|([A-Za-z0-9_$]+)\\[\\w+\\]\\|\\|([A-Za-z0-9_$]+)\\[\\w+\\]`
        )
      )
    : null;
  const achMergeM = code.match(
    /([A-Za-z0-9_$]+)=\{(\.\.\.[A-Za-z0-9_$]+(?:,\.\.\.[A-Za-z0-9_$]+){4,})\}/
  );
  const achSpreads = achMergeM ? achMergeM[2].split(',').map(s => s.slice(3)) : [];

  return {
    BattleEngine: pick(/([A-Za-z0-9_$]+)=class\{constructor\(\{run:\w+,ids:\w+/),
    BattleView: pick(/\.bv=new ([A-Za-z0-9_$]+)\(/),
    World: pick(/\.world=new ([A-Za-z0-9_$]+)\(/),
    WorldView: pick(/\.wv=new ([A-Za-z0-9_$]+)\(/),
    WORLD_RIG: pick(/([A-Za-z0-9_$]+)=\{S:\w+,sun:\w+,cells:\w+,setCell:/),
    WORLD_SKY: pick(/([A-Za-z0-9_$]+)=\[3818848,1845821/),
    WORLD_ENV: pick(/([A-Za-z0-9_$]+)=\[\.62,1\.15,\.85/),
    citySky: pick(/function ([A-Za-z0-9_$]+)\(\w+\)\{if\([A-Za-z0-9_$]+\.city\)return/),
    setSceneDark: pick(
      /function ([A-Za-z0-9_$]+)\(\w+,\w+,\w+,\w+=\[\]\)\{let \w+=\w+\.scene,\w+=\w+\.userData;if\(!\w+&&!\w+\.dark\)return/
    ),
    CARDS: pick(/\.filter\(\(\{c:\w+\}\)=>!\w+\.up&&([A-Za-z0-9_$]+)\[\w+\.id\]\.up\)/),
    RELICS: relics,
    RELIC_TEXT: pick(/([A-Za-z0-9_$]+)=\{bodhi:\[/) || relicTextsM?.[1] || null,
    RELIC_TEXT2: pick(/([A-Za-z0-9_$]+)=\{legacy:\[/) || relicTextsM?.[2] || null,
    RELIC_TEXT3: pick(/([A-Za-z0-9_$]+)=\{oracle:\[/) || relicTextsM?.[3] || null,
    RELIC_TEXT4: pick(/([A-Za-z0-9_$]+)=\{r4_keycap:\[/) || relicTextsM?.[4] || null,
    CODEX_LIST: codexList,
    CODEX_LIST2: codexList2,
    CODEX_LIST3: codexList3,
    CODEX_LIST4: codexList4,
    codexCheck: codexM?.[1] || null,
    META: meta,
    ACH_ALL: achMergeM?.[1] || null,
    ACH_MAP: pick(/([A-Za-z0-9_$]+)=\{react:\[/) || achSpreads[0] || null,
    ACH_MAP2: pick(/([A-Za-z0-9_$]+)=\{ch2:\[/) || achSpreads[1] || null,
    ACH_MAP3: pick(/([A-Za-z0-9_$]+)=\{ch3:\[/) || achSpreads[2] || null,
    ACH_MAP4: pick(/([A-Za-z0-9_$]+)=\{ch4:\[/) || achSpreads[4] || null,
    ACH_MAP_OPS: pick(/([A-Za-z0-9_$]+)=\{ops:\[/) || achSpreads[3] || null,
    ACH_MAP_TOWER: achSpreads[5] || null,
    GATES:
      pick(/\bGATES:\(\)=>([A-Za-z0-9_$]+)\b/) ||
      pick(/([A-Za-z0-9_$]+)\.forEach\(\w+=>\{\w+\.name=[A-Za-z0-9_$]+\.gates\[\w+\.id\]/),
    SPEEDS:
      pick(/([A-Za-z0-9_$]+)=\[1,1\.8\]/) ||
      pick(/([A-Za-z0-9_$]+)=\[1\],[A-Za-z0-9_$]+=\(\)=>\1\[0\]\*/),
    STATE: pick(/([A-Za-z0-9_$]+)=\{run:null,world:null,rng:null,wv:null,bv:null\}/),
    MODALS: pick(/([A-Za-z0-9_$]+)=[A-Za-z0-9_$]+\(\[\]\),[A-Za-z0-9_$]+=0;function [A-Za-z0-9_$]+\(\w+,\w+=\{\},\{esc:\w+=!1\}=\{\}\)/),
    ONLINE_STATE: pick(/([A-Za-z0-9_$]+)=[A-Za-z0-9_$]+\(\{in:!1,(?:[A-Za-z0-9_$]+:[^,]+,)*?room:null,me:0,link:`off`/),
    ENGINE: pick(/([A-Za-z0-9_$]+)\.loop\(\),await/),
    KEY_SAVE: pick(/([A-Za-z0-9_$]+)=`crab-save`/),
    KEY_SAVE2: pick(/([A-Za-z0-9_$]+)=`crab-save-2`/),
    KEY_SAVE3: pick(/([A-Za-z0-9_$]+)=`crab-save-3`/),
    KEY_SAVE4: pick(/([A-Za-z0-9_$]+)=`crab-save-4`/),
    KEY_LOOP: pick(/([A-Za-z0-9_$]+)=`crab-loop`/),
    KEY_HARD: pick(/([A-Za-z0-9_$]+)=`crab-hard`/),
    KEY_DARK: pick(/([A-Za-z0-9_$]+)=`crab-dark`/),
    KEY_DARK_NG: pick(/([A-Za-z0-9_$]+)=`crab-dark-ng`/),
    KEY_DARK_RAW: pick(/([A-Za-z0-9_$]+)=`crab-dark-0`/),
    KEY_OPS: pick(/([A-Za-z0-9_$]+)=`crab-ops`/),
    KEY_RUSH: pick(/([A-Za-z0-9_$]+)=`crab-rush`/),
    KEY_TOWER: pick(/([A-Za-z0-9_$]+)=`crab-tower`/),
    KEY_META: keyMeta,
    makeCard: pick(/this\.hand\.push\(([A-Za-z0-9_$]+)\(`d_todo`\)\)/),
    addRelic: pick(/([A-Za-z0-9_$]+)=\(\w+,\w+\)=>\{\w+\.relics\.includes\(\w+\)\|\|\w+\.relics\.push\(\w+\)/),
    addCard: pick(/([A-Za-z0-9_$]+)=\(\w+,\w+,\w+=!1(?:,\w+=\{\})?\)=>\w+\.deck\.push\(\{id:(?:\w+|[A-Za-z0-9_$]+\(\w+,\w+\)),up:\w+/),
    saveMeta,
    saveRun: bagM?.[1] || null,
    adopt: bagM?.[2] || null,
    title: bagM?.[3] || null,
    openMap: bagM?.[4] || null,
    arrive: bagM?.[5] || null,
    hud: bagM?.[6] || null,
    audioUnlock: pick(/addEventListener\(`pointerdown`,([A-Za-z0-9_$]+)\),(?:addEventListener\(`click`,\1\),)?addEventListener\(`keydown`,\1\)/),
    fightFoe: pick(/battle:\w+=>([A-Za-z0-9_$]+)\(\w+\.foe,\w+\.opening\)/),
    fightFinalBoss:
      pick(/\.omega_before[\s\S]{0,220}?\}\),([A-Za-z0-9_$]+)\(\w+\)\}async function \1\b/) ||
      pick(/async function ([A-Za-z0-9_$]+)\(\w+\)\{let \w+=\w+;for\(;;\)\{let \w+=[A-Za-z0-9_$]+\.run\.flags\.omega===2/),
    CH2: pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{(?:let \w+=\(\)=>[^;]+;)?async function \w+\(\w+\)\{let \w+=[A-Za-z0-9_$]+\(\w+,void 0,2\)/),
    CH3: pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{(?:(?!function\(\w+,\w+\)\{).){0,300}?async function \w+\(\w+\)\{let \w+=[A-Za-z0-9_$]+\(\w+,void 0,3\)/),
    CH4: pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{(?:(?!function\(\w+,\w+\)\{).){0,400}?async function \w+\(\w+\)\{let \w+=[A-Za-z0-9_$]+\(\w+,void 0,4\)/),
    OPS: pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{(?:(?!function\(\w+,\w+\)\{).){0,600}?ops:\{deaths:0\}/),
    SIDE:
      pick(/\b([A-Za-z0-9_$]+)\s+as\s+side\b/) ||
      pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{(?:(?!function\(\w+,\w+\)\{).){0,300}?`prod`,void 0,3/),
    TOWER: pick(/\b([A-Za-z0-9_$]+)\s+as\s+tower\b/),
    TD_CARD_STATS: pick(/function [A-Za-z0-9_$]+\(\w+\)\{let \w+=([A-Za-z0-9_$]+)\[\w+\.id\],\w+=\+\w+\.up\|\|0/),
    TD_RELIC_POOL: pick(/([A-Za-z0-9_$]+)=\[`keyboard`,`headphone`,`gitignore`,`bonus`,`weekly`,`coredump`/),
    TD_BUILDS: pick(/([A-Za-z0-9_$]+)\.saw\.rate\*/),
    TD_ADD_RELIC: pick(/function ([A-Za-z0-9_$]+)\(\w+,\w+\)\{let \w+=\w+\.p;if\([A-Za-z0-9_$]+\.has\(\w+\)&&[A-Za-z0-9_$]+\(\w+,\w+\)\)\w+\.gold\+=60/),
    TD_HIT_FOE: pick(/function ([A-Za-z0-9_$]+)\(\w+,\w+,\w+,\{x:\w+,z:\w+,area:\w+,gun:\w+\}=\{\}\)/),
    TD_CALL_WAVE: pick(/function ([A-Za-z0-9_$]+)\(\w+\)\{if\(\w+\.over\|\|\w+\.next<1\)return!1/),
    TD_DECK_ALL: pick(/([A-Za-z0-9_$]+)=\w+=>\[\.\.\.\w+\.p\.hand,\.\.\.\w+\.p\.draw,\.\.\.\w+\.p\.done,\.\.\.\w+\.p\.gone\]/),
    TD_REBUILD: pick(/function ([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),[A-Za-z0-9_$]+\)\{\2\.ruins=\2\.ruins\.filter\(/),
    DARK: pick(/([A-Za-z0-9_$]+)=function\(\w+,\w+\)\{let \w+=\w+=>[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\.saved,\{where:[A-Za-z0-9_$]+\.region\[/),
    LOCALE_TR:
      pick(/\{title:([A-Za-z0-9_$]+)\([A-Za-z0-9_$]+\(`[^`]+`,\d+\)\),boot:\1\(/) ||
      pick(/=[A-Za-z0-9_$]+\("[^"]+",\d{3,},([A-Za-z0-9_$]+),\[\]\)/),
  };
}

export function patchGameCode(rawCode, baseUrl) {
  // Extract symbols BEFORE rewriting localStorage.setItem
  const symbols = extractGameSymbols(rawCode);

  let code = rewriteModuleImports(rawCode, baseUrl);

  // Route rAF, localStorage.setItem, AudioContext, and Audio through generation-tagged wrappers
  code = code.replace(/([A-Za-z0-9_$]+)\.requestAnimationFrame\s*\(/g, 'window.__CHA__._rafOn($1,');
  code = code.replace(/(?<![.\w$])requestAnimationFrame\b/g, 'window.__CHA__._raf');
  code = code.replace(/\blocalStorage\.setItem\s*\(/g, 'window.__CHA__._setItem(');
  code = code.replace(/\blocalStorage\.removeItem\s*\(/g, 'window.__CHA__._removeItem(');
  code = code.replace(
    /new\s*\(\s*window\.AudioContext\s*\|\|\s*window\.webkitAudioContext\s*\)/g,
    'new window.__CHA__._AudioCtx'
  );
  code = code.replace(/new\s+(?:window\.)?(?:webkit)?AudioContext\b/g, 'new window.__CHA__._AudioCtx');
  code = code.replace(/new\s+(?:window\.)?Audio\s*\(/g, 'new window.__CHA__._Audio(');
  code = code.replace(/new\s+(?:window\.)?WebSocket\s*\(/g, 'new window.__CHA__._WebSocket(');

  // V19 Tower Defense solo damage guards (zero-overhead no-ops on V1..V18 & Online Co-op)
  code = code.replace(
    /function ([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),([A-Za-z0-9_$]+),([A-Za-z0-9_$]+),([A-Za-z0-9_$]+)\)\{if\(\3===`home`\)\{/,
    'function $1($2,$3,$4,$5){if(window.__CHA__?._tdGod?.($2))return null;if($3===`home`){'
  );
  code = code.replace(
    /function ([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),([A-Za-z0-9_$]+),([A-Za-z0-9_$]+)\)\{let ([A-Za-z0-9_$]+)=\2\.p;if\(\5\.st\.anchor&&\5\.still>=1/,
    'function $1($2,$3,$4){if(window.__CHA__?._tdGod?.($2))return{who:`you`,i:$2.p.i,n:0,blocked:Math.round($3)};let $5=$2.p;if($5.st.anchor&&$5.still>=1'
  );
  code = code.replace(
    /function ([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),([A-Za-z0-9_$]+),([A-Za-z0-9_$]+),(\{x:[A-Za-z0-9_$]+,z:[A-Za-z0-9_$]+,area:[A-Za-z0-9_$]+,gun:[A-Za-z0-9_$]+\}=\{\})\)\{/,
    'function $1($2,$3,$4,$5){if(window.__CHA__?._tdDmg){$4=window.__CHA__._tdDmg($2,$3,$4);if($4<0)return{k:$3.k,n:0,kill:!1}}'
  );
  // V19 Tower Defense God Mode anti-theft guards (forklift wall-lift, phish stock-steal, taxman gold-tax)
  code = code.replace(
    /if\(([A-Za-z0-9_$]+)\.lift&&!([A-Za-z0-9_$]+)\.loot\)\{(let [A-Za-z0-9_$]+=([A-Za-z0-9_$]+)\.builds\.filter\()/,
    'if($1.lift&&!$2.loot&&!window.__CHA__?._tdGod?.($4)){$3'
  );
  code = code.replace(
    /if\(([A-Za-z0-9_$]+)\.thief\)\{(let [A-Za-z0-9_$]+=[A-Za-z0-9_$]+\.reduce\(\([A-Za-z0-9_$]+,[A-Za-z0-9_$]+\)=>([A-Za-z0-9_$]+)\.stock\[)/,
    'if($1.thief&&!window.__CHA__?._tdGod?.($3)){$2'
  );
  code = code.replace(
    /([A-Za-z0-9_$]+)\.tax&&([A-Za-z0-9_$]+)\.on===`home`&&([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),/,
    '$1.tax&&$2.on===`home`&&!window.__CHA__?._tdGod?.($4)&&$3($4,'
  );
  // V19 Online Co-op Tower Defense read-only live state reference on `STATE.wv.s` (zero mutation; 100% Co-op safe)
  code = code.replace(
    /(let ([A-Za-z0-9_$]+)=await [A-Za-z0-9_$]+\(([A-Za-z0-9_$]+),\{live:[A-Za-z0-9_$]+,names:[A-Za-z0-9_$]+,reward:[A-Za-z0-9_$]+,shop:[A-Za-z0-9_$]+,drinks:[A-Za-z0-9_$]+,sync:[A-Za-z0-9_$]+\}\);if\([A-Za-z0-9_$]+!==[A-Za-z0-9_$]+\)return \2\.close\(\);([A-Za-z0-9_$]+)=\2,[A-Za-z0-9_$]+\.wv=\{unmount:[A-Za-z0-9_$]+,root:\4\.root)(,resume\(\)\{\},stop\(\)\{\}\})/,
    '$1,s:$3$5'
  );

  // Inject compact symbol attachment call before launch export (split build) or boot IIFE (monolithic build)
  const entries = Object.entries(symbols).map(([k, v]) =>
    k === 'WORLD_RIG' ? `getWorldRig:${v ? `()=>${v}` : 'void 0'}` : `${k}:${v || 'void 0'}`
  );
  const attachStmt = `window.__CHA__?._attach({${entries.join(',')}})`;

  const launchExportRe = /export\s*\{[^}]*\bas\s+launch\b[^}]*\}/;
  const legacyBootRe = /\(\(e=\(\)=>[A-Za-z0-9_$]+\(!0\)\)=>[A-Za-z0-9_$]+\(e\)/;

  if (launchExportRe.test(code)) {
    code = code.replace(launchExportRe, m => `${attachStmt};${m}`);
  } else if (legacyBootRe.test(code)) {
    code = code.replace(legacyBootRe, m => `${attachStmt};${m}`);
  } else {
    code += '\n;' + attachStmt + ';';
  }

  return { code, symbols };
}
