import {zh} from './zh.js';
// Non-intrusive Shadow DOM floating recommendation pills over live card/relic choice & shop modals.

function parsePriceText(text) {
  const m = String(text || '').match(/(\d{1,5})/);
  return m ? Number(m[1]) : 0;
}

const BUG_MATCHERS = [
  ['halt', /死循环|立刻结束回合|门禁熔断/],
  ['rm', /清理冗余|删掉抽牌堆|永久清退候选队列/],
  ['blood', /你失去 4 点生命|4 单位单次代价/],
  ['forget', /上下文遗忘|护盾清空|边界契约即告失效/],
  ['slow', /全世界停顿|下回合少抽|少拉起 2 份夹具/],
  ['json', /写进硬盘|下回合开始时才生效|结果先行落盘/],
  ['owe', /算力超支|下回合少 1 点算力|算力预算预先扣减 1/],
  ['bloat', /代码膨胀|本场费用加 1|本产物准入门槛上调 1/],
  ['n2', /平方复杂度|每打过一张牌，费用加 1|每已交付 1 份产物，准入门槛上调 1/],
  ['praise', /情绪价值|敌人获得 1 点傲慢|单次负载基线同步上调 1/],
  ['patch', /敌人获得 7 点护盾|7 单位边界契约/],
  ['patch2', /敌人获得 2 点护盾|2 单位边界契约/],
  ['customs', /过海关|手里每有一张别的牌|每存在 1 份其他夹具，上述数值核减 1/],
  ['vuln', /给自己 2 层弃用|本侧入口负载口径放大/],
  ['limit', /给自己 2 层限流|本侧出口吞吐下调/],
  ['sorry', /非常抱歉|致歉声明/],
  ['api', /不存在的 API|尚未存在的接口/],
  ['deps', /未导入的依赖|待确认依赖/],
  ['smoke', /冒烟测试|冒烟产物/],
  ['token', /按量计费|花 3 金币|3 单位外部计费/],
];

// Hard Mode Chapter 1 AI Forge prompt text -> [cardId, needle, compactEffect]
const FORGE_PROMPTS = [
  ['x_burst', '写一个一下就能打死人的算法', '2E 32 Dmg'],
  ['x_jab', '给我一个普通的攻击函数', '1E 16 Dmg'],
  ['x_loop', '把这段攻击复制四遍', '1E 5x4 Dmg'],
  ['x_all', '我要一次打所有人', '1E 14 AoE'],
  ['x_free', '网上说零成本很厉害', '0E 9 Dmg'],
  ['x_leech', '能不能一边打一边回血', '2E 22D+7H'],
  ['x_idle', '跑个分，要比别人快二十倍', '1E 10/30D'],
  ['x_rewrite', '把整个后端用 Rust 重写一遍', '3E 60 Dmg'],
  ['x_wall', '写一个绝对不会被打穿的防御', '2E 28 Blk'],
  ['x_guard', '防御也要，跟上面那个一样就行', '1E 14 Blk'],
  ['x_dump', '把代码全部发出来', '1E Draw 4'],
  ['x_token', '算力不够，想想办法', '0E +2E'],
  ['x_mock', '帮我写一封很有礼貌的信', '1E AoE Wk+Vu'],
  ['x_same', '照着他的防御抄一份', '1E 9+Foe Blk'],
  ['x_heal', '我身上都是报错，帮我修一下', '1E Heal 9'],
  ['x_readme', 'README 写夸张一点', '1E +3 Pride'],
  ['x_scale', '每回合自动给我加防御', '2E +7 Blk/T'],
  ['x_jit', '我想要越跑越快的那种', '2E +Pride/Atk'],
  ['x_ship', '编译不过，但是明天要上线', '1E 8xJunk'],
  ['x_fool', '甲方问进度，怎么回', '1E Junk Blk'],
  ['x_blame', '出了事故，帮我写复盘', '0E Reflect+D1'],
  ['x_runs', '全是警告，但是能跑', '1E -1E Atk'],
  ['x_reset', '你已经听不懂我说话了', '1E Reset Hand'],
  ['x_short', '只看我最后一句话', '1E 2x Dmg'],
  ['x_paste', '这段代码太贵了', '1E Echo Atk'],
];

const FORGE_SUMMARY_BY_ID = new Map(FORGE_PROMPTS.map(([id, , summary]) => [id, summary]));

const ROUTE_RULES = [
  ['none', '没有附加规则'],
  ['friday', '周五下午上线'],
  ['nolog', '没有日志'],
  ['micro', '微服务'],
  ['oom', '内存不足'],
  ['leak', '内存泄漏'],
  ['boost', '超频'],
  ['warm', '缓存预热'],
  ['dark', '深色模式'],
  ['gray', '灰度发布'],
  ['funded', '刚拿到融资'],
];

const ROUTE_PERKS = [
  ['heal', '回复四成生命'],
  ['relic', '一件依赖包'],
  ['card', '一张史诗以上的牌'],
  ['up', '升级两张牌'],
  ['trim', '删掉两张牌'],
  ['gold', '110 金币'],
  ['body', '最大生命增加'],
];

// Gameplay `.modal .choices` option matchers (strict whitelist so overwrite/mode/NG+ prompts never trigger!)
const CHOICE_MATCHERS = [
  ['boon_book', /从入门到放弃|形式化验证入门|UNIX\s*编程环境|升级\s*2\s*张初始牌/],
  ['boon_fund', /众筹款|一枚没卖的币|未锁定的钱包|获得\s*90\s*金币/],
  ['boon_pack', /神秘的史诗卡包|一包没拆的卡|一张刻录光盘|三张史诗或传说牌/],
  ['boon_bless', /村民的祝福|通宵泡面|自带干粮|最大生命增加\s*12\s*点/],
  ['boon_random', /随机依赖包|不看源码就装上|离线安装/],
  ['camp_purge', /清理技术债|删掉所有隐性\s*Bug/],
  ['camp_remove', /删一张牌|扔掉累赘|从牌库里删掉一张牌|移除一张牌/],
  ['camp_heal', /VACUUM|睡一觉|包扎|回复\s*50%\s*的最大生命|回复一半生命/],
  ['camp_max', /ALTER TABLE|扩容.*最大生命增加/],
  ['camp_skip', /ROLLBACK|先不用，等会儿再来/],
  ['ops_bluff_pass', /^糊弄过去$/],
  ['ops_bluff_fight', /^动手$/],
  ['atm_pay', /恢复\s*Pro/],
  ['atm_early', /提前续费|打八折，从头开始计时/],
  ['ev_script_risk', /一半概率随机升级三张牌/],
  ['ev_script_safe', /先看源码.*随机升级一张牌/],
  ['ev_sudo_yes', /最大生命减少\s*7\s*点.*获得一件依赖包/],
  ['ev_stable_rm', /删掉一张牌，获得\s*45\s*金币/],
  ['ev_crash_yes', /失去一半当前生命.*史诗或传说牌/],
  ['ev_crash_heal', /再撑一会儿.*回复\s*8\s*点生命/],
  ['ev_any_copy', /as any|挑一张牌，复制一份/],
  ['ev_any_up', /写清楚类型.*升级一张牌/],
  ['ev_oneline_mut', /两张最普通的牌变成两张随机/],
  ['ev_oneline_gold', /让它解释一下.*30\s*金币/],
  ['ev_wait_max', /失去\s*9\s*点生命.*最大生命增加\s*9\s*点/],
  ['ev_wait_heal', /回复\s*12\s*点生命/],
  ['ev_compile_up', /失去\s*16\s*点生命.*两张牌升级/],
  ['ev_compile_gold', /搬机箱.*40\s*金币/],
  ['ev_fund_buy', /出\s*60\s*金币.*紫色以上/],
  ['ev_fund_gold', /让他们出钱.*25\s*金币/],
  ['ev_backup_risk', /四成概率多一张随机的史诗牌/],
  ['ev_backup_safe', /自己存.*随机升级一张牌/],
  ['ev_clone_gold', /失去\s*12\s*点生命.*80\s*金币/],
  ['ev_clone_heal', /它很感动.*回复\s*10\s*点生命/],
  ['ev_paper_max', /坐一会儿.*最大生命增加\s*5\s*点/],
  ['ev_paper_gold', /赶时间.*35\s*金币/],
  ['ev_nop', /什么都不发生/],
  ['camp_up', /CREATE INDEX|磨刀|升级一张牌/],
];

const SHOP_REMOVE_RE = /git rm|碎纸机删掉一张牌|删掉一张牌|删牌/;
const SHOP_UPGRADE_RE = /Code Review|压印机升级一张牌|升级一张牌|升级/;
const SHREDDER_HEADER_RE = /删掉|删牌|碎纸|移除|粉碎/;
const COPY_HEADER_RE = /复制|多出来/;
const ATM_LEAVE_RE = /^离开/;

const DEFAULT_MATCHERS = {
  bugs: BUG_MATCHERS,
  forge: FORGE_PROMPTS,
  routeRules: ROUTE_RULES,
  routePerks: ROUTE_PERKS,
  choices: CHOICE_MATCHERS,
  shopRemove: SHOP_REMOVE_RE,
  shopUpgrade: SHOP_UPGRADE_RE,
  shredder: SHREDDER_HEADER_RE,
  copy: COPY_HEADER_RE,
  atmLeave: ATM_LEAVE_RE,
};

let cachedLocaleTr = null;
let cachedMatchers = DEFAULT_MATCHERS;

function localizeRe(re, tr) {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const src = re.source.replace(/[\u2e80-\u9fff\uf900-\ufaff]+/g, m => esc(tr(m)));
  if (src === re.source) return re;
  return new RegExp(`(?:${re.source})|(?:${src})`, re.flags);
}

function getLocalizedMatchers(localeTr) {
  if (typeof localeTr !== 'function') return DEFAULT_MATCHERS;
  if (localeTr === cachedLocaleTr) return cachedMatchers;
  // Probe whether localeTr actually translates (zh-CN returns identical strings -> zero overhead!)
  try {
    if (localeTr('升级一张牌') === '升级一张牌' && localeTr('内存不足') === '内存不足') {
      cachedLocaleTr = localeTr;
      cachedMatchers = DEFAULT_MATCHERS;
      return DEFAULT_MATCHERS;
    }
  } catch {
    return DEFAULT_MATCHERS;
  }
  const safeTr = s => {
    try { return String(localeTr(s) ?? s); } catch { return s; }
  };
  const locList = list =>
    list.map(([k, needle, extra]) => {
      const loc = safeTr(needle);
      return extra !== undefined ? [k, needle, extra, loc] : [k, needle, loc];
    });
  cachedLocaleTr = localeTr;
  cachedMatchers = {
    bugs: BUG_MATCHERS.map(([k, re]) => [k, localizeRe(re, safeTr)]),
    forge: locList(FORGE_PROMPTS),
    routeRules: locList(ROUTE_RULES),
    routePerks: locList(ROUTE_PERKS),
    choices: CHOICE_MATCHERS.map(([k, re]) => [k, localizeRe(re, safeTr)]),
    shopRemove: localizeRe(SHOP_REMOVE_RE, safeTr),
    shopUpgrade: localizeRe(SHOP_UPGRADE_RE, safeTr),
    shredder: localizeRe(SHREDDER_HEADER_RE, safeTr),
    copy: localizeRe(COPY_HEADER_RE, safeTr),
    atmLeave: localizeRe(ATM_LEAVE_RE, safeTr),
  };
  return cachedMatchers;
}

function matchChoiceId(text, m = DEFAULT_MATCHERS) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  for (const [id, re] of m.choices) {
    if (re.test(s)) return id;
  }
  return null;
}

function matchByPrefix(text, list) {
  const s = String(text || '').trim();
  for (const row of list) {
    const key = row[0];
    const needle = row[1];
    const loc = row[2];
    if (s.includes(needle) || (loc && loc !== needle && s.includes(loc))) return key;
  }
  return '';
}

function extractBugsFromText(text, m = DEFAULT_MATCHERS) {
  if (!text) return [];
  const bugs = [];
  for (const [key, re] of m.bugs) {
    if (re.test(text)) bugs.push(key);
  }
  return bugs;
}

function extractCardBugs(el, m = DEFAULT_MATCHERS) {
  const tip = el.getAttribute?.('data-tip-html') || '';
  if (!tip || !tip.includes('class="ai')) return [];
  return extractBugsFromText(tip, m);
}

function matchForgePromptId(text, m = DEFAULT_MATCHERS) {
  const s = String(text || '').trim();
  if (!s) return null;
  for (const row of m.forge) {
    const id = row[0];
    const needle = row[1];
    const loc = row[3];
    if (s.includes(needle) || (loc && loc !== needle && s.includes(loc))) return id;
  }
  return null;
}

function extractRelicId(el, nameToId) {
  const badge = el.querySelector?.('.relic');
  const bg = badge?.style?.backgroundImage || badge?.getAttribute?.('style') || '';
  const urlM = bg.match(/relics\/([a-z0-9_]+)\./i);
  if (urlM) return urlM[1];
  const tip = badge?.getAttribute?.('data-tip-html') || '';
  const tipM = tip.match(/<b>([^<]+)<\/b>/);
  if (tipM) {
    const tipName = tipM[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
    if (nameToId.has(tipName)) return nameToId.get(tipName);
  }
  const bEl = el.querySelector?.('b');
  const rawName = (bEl?.firstChild?.textContent || bEl?.textContent || '').replace(/^\[\d+\]\s*/, '').trim();
  if (rawName && nameToId.has(rawName)) return nameToId.get(rawName);
  return null;
}

function detectShopCardPrice(cardEl) {
  // In Shop, each card has a matching sibling `.slip` at the same horizontal center (scale-independent)
  const parent = cardEl.parentElement;
  if (!parent) return { price: 0, poor: false };
  const cRect = cardEl.getBoundingClientRect();
  const cMid = cRect.left + cRect.width / 2;
  let bestPrice = 0;
  let bestPoor = false;
  let bestDist = Math.max(40, cRect.width * 0.75);
  for (const slip of parent.querySelectorAll('.slip:not(.sold)')) {
    const sRect = slip.getBoundingClientRect();
    const dist = Math.abs(sRect.left + sRect.width / 2 - cMid);
    if (dist < bestDist) {
      bestDist = dist;
      bestPrice = parsePriceText(slip.textContent);
      bestPoor = slip.classList.contains('poor');
    }
  }
  return { price: bestPrice, poor: bestPoor };
}

function matchShopServiceId(el, m = DEFAULT_MATCHERS) {
  const txt = String(el?.textContent || '');
  if (m.shopRemove.test(txt)) return 'shop_remove';
  if (m.shopUpgrade.test(txt)) return 'shop_upgrade';
  return null;
}

function hasBlockingOverlay(doc) {
  if (!doc || typeof doc.querySelector !== 'function') return false;
  for (const sel of ['#settings', '#ad4', '#dead', '#board', '#home']) {
    const el = doc.querySelector(sel);
    if (el && !el.hidden && el.style?.display !== 'none') return true;
  }
  return false;
}

export function scanActiveChoices(doc, nameToId, shopStock = null, localeTr = null) {
  if (!doc) return null;
  if (hasBlockingOverlay(doc)) return null;
  const m = getLocalizedMatchers(localeTr);
  // Scope strictly to the topmost visible `.modal` in the Vue modal stack (`qf`),
  // so stacked modals (e.g. Shop -> Shredder/Press/Peek/Settings/Deck) NEVER bleed background pills through!
  const modals = [...doc.querySelectorAll('.modal')].filter(
    el => el && !el.hidden && el.style?.display !== 'none'
  );
  if (!modals.length) return null;
  const topModal = modals[modals.length - 1];
  if (topModal.classList?.contains('peek')) return null;

  // 1. PickCard modal (battle reward / chest / Dark Mode stash): `.modal:not(.vend) .row > button.card[data-id]`
  if (!topModal.classList?.contains('vend')) {
    const pickCards = [...topModal.querySelectorAll('.row > button.card[data-id]')].filter(
      el => !el.disabled
    );
    if (pickCards.length >= 2) {
      return {
        kind: 'card',
        shop: false,
        skipBtn: topModal.querySelector('.actions > button.btn, .actions > button') || null,
        entries: pickCards.map(el => ({
          el,
          kind: 'card',
          id: el.getAttribute('data-id'),
          up: el.classList.contains('up') || /\+/.test(el.querySelector('.name, b, h4')?.textContent || ''),
          bugs: extractCardBugs(el, m),
          price: 0,
          poor: false,
        })),
      };
    }

    // 2. PickRelic modal (3-choose-1 relic reward): `.modal:not(.vend) .row > button.rcard`
    const pickRelics = [...topModal.querySelectorAll('.row > button.rcard')].filter(
      el => !el.disabled
    );
    if (pickRelics.length >= 2) {
      const entries = pickRelics
        .map(el => ({ el, kind: 'relic', id: extractRelicId(el, nameToId), price: 0, poor: false }))
        .filter(x => x.id);
      if (entries.length >= 2) {
        return {
          kind: 'relic',
          shop: false,
          skipBtn: topModal.querySelector('.actions > button.btn, .actions > button') || null,
          entries,
        };
      }
    }
  }

  // 3. Bench modal (Upgrade `press` / Remove `shredder` / Copy `press` with copy title)
  if (topModal.classList?.contains('scene') && topModal.querySelector('.leaf')) {
    const backdropSrc = topModal.querySelector('img.backdrop')?.getAttribute('src') || '';
    const slateText = topModal.querySelector('.chalk.slate')?.textContent || '';
    const ariaLabel = topModal.getAttribute?.('aria-label') || '';
    const headerText = `${ariaLabel} ${slateText}`;
    const hasPressControls = Boolean(topModal.querySelector('button.crank, i.roll'));
    // V9+ encrypted asset packs rewrite `<img class="backdrop" src>` to `blob:` URLs, so detect Shredder
    // structurally via its exclusive DOM controls (`.slice.tank`, `button.start`, `i.pane`), plus legacy
    // backdrop filename and slate/title text fallbacks!
    const isShredder =
      Boolean(topModal.querySelector('.slice.tank, button.start, i.pane')) ||
      backdropSrc.includes('shredder') ||
      (!hasPressControls && m.shredder.test(headerText));
    const isCopy = !isShredder && m.copy.test(headerText);
    const benchKind = isShredder ? 'remove' : isCopy ? 'copy' : 'upgrade';
    const pockets = [...topModal.querySelectorAll('.leaf .pocket')];
    const navBtns = [...topModal.querySelectorAll('nav.tabs > button')];
    const activePageIdx = Math.max(0, navBtns.findIndex(b => b.classList.contains('on')));
    // Exclude Shredder's permanent `.slice.tank` paper bin so `hasLoaded` is true ONLY while a card is loaded/processing!
    const hasLoaded = Boolean(topModal.querySelector('.card.loaded, .slice:not(.tank)'));
    const entries = [];
    const doneIndices = new Set();
    const madeIndices = new Set();
    const emptyIndices = new Set();
    for (let pi = 0; pi < pockets.length; pi++) {
      const slotIndex = activePageIdx * 8 + pi;
      const cardEl = pockets[pi].querySelector('button.card[data-id]');
      if (!cardEl) {
        doneIndices.add(slotIndex);
        emptyIndices.add(slotIndex);
        continue;
      }
      const isUpCard =
        cardEl.classList.contains('up') ||
        /\+/.test(cardEl.querySelector('.name, b, h4')?.textContent || '');
      if (cardEl.disabled || cardEl.classList.contains('made') || (benchKind === 'upgrade' && isUpCard)) {
        doneIndices.add(slotIndex);
        madeIndices.add(slotIndex);
        continue;
      }
      entries.push({
        el: cardEl,
        kind: benchKind,
        id: cardEl.getAttribute('data-id'),
        up: isUpCard,
        bugs: extractCardBugs(cardEl, m),
        price: 0,
        poor: false,
        slotIndex,
      });
    }
    if (entries.length || madeIndices.size || emptyIndices.size) {
      return {
        kind: benchKind,
        shop: false,
        bench: true,
        modalEl: topModal,
        activePageIdx,
        totalPages: Math.max(1, navBtns.length),
        navEl: topModal.querySelector('nav.tabs'),
        skipBtn: topModal.querySelector('button.exit') || null,
        hasLoaded,
        doneIndices,
        madeIndices,
        emptyIndices,
        entries,
      };
    }
  }

  // 4. Shop & RelicShop (`.card.onshelf` + `.lot:not(.sold)` incl. Upgrade & Remove services!)
  const shopCards = [...topModal.querySelectorAll('button.card.onshelf[data-id]')].filter(el => !el.disabled);
  const shopLots = [...topModal.querySelectorAll('button.lot:not(.sold)')].filter(el => !el.disabled);
  if (shopCards.length || shopLots.length) {
    const entries = [];
    for (const el of shopCards) {
      const { price, poor } = detectShopCardPrice(el);
      entries.push({
        el,
        kind: 'card',
        id: el.getAttribute('data-id'),
        up: el.classList.contains('up') || /\+/.test(el.querySelector('.name, b, h4')?.textContent || ''),
        bugs: extractCardBugs(el, m),
        price,
        poor,
      });
    }
    for (const el of shopLots) {
      const priceEl = el.querySelector('.note b i, .price');
      const price = parsePriceText(priceEl?.textContent || '');
      const poor = el.classList.contains('poor');
      const rid = extractRelicId(el, nameToId);
      if (rid) {
        entries.push({ el, kind: 'relic', id: rid, price, poor });
        continue;
      }
      const svcId = matchShopServiceId(el, m);
      if (svcId) {
        entries.push({ el, kind: 'service', id: svcId, price, poor });
      }
    }
    if (entries.length) {
      return {
        kind: shopCards.length ? 'mixed' : 'relic',
        shop: true,
        skipBtn: topModal.querySelector('button.exit, button.btn.leave') || null,
        entries,
      };
    }
  }

  // 5. Chapter 2, Chapter 3 & Ops Vending Machine (`.modal.vend`):
  //    - V14 3D vending machine adds an attached press/shredder (`code: "up"` / `"cut"`, aria-label "升级 Code Review" / "删牌 git rm")
  //      and inline picking panel (`.modal.vend.picking > .set > section.bench > .deck`), plus `.watching` during work animation.
  //    - V8-V13 3D closeup vending machine renders `<button class="hot" aria-label="A1 ...">` overlays (excluding keypad `.hot.key`),
  //      backed by live `MODALS` / `STATE.world.s.stock` / `STATE.wv.hooks.stock()` / `STATE.run.lab` (`shopStock.slots`).
  //    - Legacy V4-V7 2D vending machine renders `.inside .slot` + `.ptag` prices.
  if (topModal.classList?.contains('vend')) {
    if (topModal.classList.contains('watching')) return null;

    // 5a. V14 Inline Vending Upgrade / Remove Bench (`.modal.vend.picking section.bench`)
    const vendBench = topModal.querySelector('section.bench');
    if (vendBench) {
      const h3Text = vendBench.querySelector('h3')?.textContent || '';
      const goText = vendBench.querySelector('button.go')?.textContent || '';
      const benchText = `${h3Text} ${goText}`;
      const isShredder = m.shredder.test(benchText) || m.shopRemove.test(benchText);
      const benchKind = isShredder ? 'remove' : 'upgrade';
      const deckEl = vendBench.querySelector('.deck');
      const cardBtns = [...(deckEl || vendBench).querySelectorAll('button.card[data-id]')].filter(el => !el.disabled);
      if (cardBtns.length) {
        return {
          kind: benchKind,
          shop: false,
          vendBench: true,
          scrollEl: deckEl || vendBench,
          skipBtn: vendBench.querySelector('button.btn:not(.go), button.ghost') || null,
          entries: cardBtns.map((el, idx) => ({
            el,
            kind: benchKind,
            id: el.getAttribute('data-id'),
            up: el.classList.contains('up') || /\+/.test(el.querySelector('.name, b, h4')?.textContent || ''),
            bugs: extractCardBugs(el, m),
            price: 0,
            poor: false,
            slotIndex: idx,
          })),
        };
      }
      return null;
    }

    const hotBtns = [...topModal.querySelectorAll('button.hot:not(.key)')].filter(
      el => !el.disabled && !el.classList?.contains('swap')
    );
    if (hotBtns.length) {
      const entries = [];
      let adBtn = null;
      for (const btn of hotBtns) {
        const label = String(btn.getAttribute('aria-label') || '').trim();
        if (!shopStock?.off && /看广告|看廣告|\bwatch\s*ad\b/i.test(label)) {
          adBtn = btn;
          continue;
        }
        const codeM = label.match(/^([AB]\d)\b/);
        let code = codeM?.[1] || '';
        if (!code) {
          if (m.shopRemove.test(label) || /^cut\b/i.test(label)) code = 'cut';
          else if (m.shopUpgrade.test(label) || /^up\b/i.test(label)) code = 'up';
        }
        if (!code) continue;
        const slot =
          shopStock?.slots?.[code] ||
          (code === 'cut' ? shopStock?.slots?.B4 : code === 'up' ? shopStock?.slots?.B3 : null);
        if (slot) {
          if (slot.unavailable) continue;
          entries.push({ el: btn, ...slot });
          continue;
        }
        if (shopStock?.slots) continue;
        // Fallback when live stock wasn't supplied (e.g. unit tests or relic/ticket aria-labels)
        const rest = codeM ? label.slice(code.length).trim() : label;
        if (code === 'B3' || code === 'up') {
          entries.push({ el: btn, kind: 'service', id: 'shop_upgrade', price: 0, poor: false });
        } else if (code === 'B4' || code === 'cut') {
          entries.push({ el: btn, kind: 'service', id: 'shop_remove', price: 0, poor: false });
        } else if (code.startsWith('B') && rest && nameToId?.has(rest)) {
          entries.push({ el: btn, kind: 'relic', id: nameToId.get(rest), price: 0, poor: false });
        }
      }
      if (entries.length || adBtn) {
        return {
          kind: 'mixed',
          shop: true,
          adBtn,
          skipBtn: topModal.querySelector('button.btn.leave, button.exit') || null,
          entries,
        };
      }
    }

    const vendModal = topModal.querySelector('.inside');
    if (vendModal) {
      const priceByCode = new Map();
      for (const ptag of vendModal.querySelectorAll('.ptag:not(.sold)')) {
        const code = (ptag.querySelector('b')?.textContent || '').trim();
        if (!code) continue;
        const numText = (ptag.textContent || '').replace(code, '');
        priceByCode.set(code, parsePriceText(numText));
      }
      const entries = [];
      for (const slot of vendModal.querySelectorAll('.slot')) {
        const btn = slot.querySelector('button.goods');
        if (!btn) continue;
        const codeM = (btn.getAttribute('aria-label') || '').match(/^([A-Z]\d)/);
        const code = codeM?.[1] || '';
        const price = code ? (priceByCode.get(code) || 0) : 0;
        const poor = slot.classList.contains('poor');
        const cardEl = btn.querySelector('.card[data-id]');
        if (cardEl) {
          entries.push({
            el: slot,
            kind: 'card',
            id: cardEl.getAttribute('data-id'),
            up: cardEl.classList.contains('up'),
            bugs: extractCardBugs(cardEl, m),
            price,
            poor,
          });
          continue;
        }
        const rid = extractRelicId(btn, nameToId);
        if (rid) entries.push({ el: slot, kind: 'relic', id: rid, price, poor });
      }
      if (entries.length) {
        return {
          kind: 'mixed',
          shop: true,
          skipBtn: topModal.querySelector('button.btn.leave, button.exit') || null,
          entries,
        };
      }
    }
  }

  // 6. Hard Mode AI Forge (`.modal.gpt`): Stage 1 (Prompt selection) & Stage 2 (Generated card Take / Redo / Drop)
  if (topModal.classList?.contains('gpt')) {
    const degraded = Boolean(topModal.querySelector('.limit'));
    // Stage 1: prompt choices inside `.hello`
    const promptBtns = [...topModal.querySelectorAll('.hello > button:not(.no)')].filter(el => !el.disabled);
    if (promptBtns.length >= 2) {
      const entries = promptBtns
        .map(el => ({
          el,
          kind: 'card',
          id: matchForgePromptId(el.textContent, m),
          up: false,
          bugs: [],
          price: 0,
          poor: false,
        }))
        .filter(x => x.id);
      if (entries.length) {
        return {
          kind: 'card',
          shop: false,
          forgePrompt: true,
          degraded,
          skipBtn: topModal.querySelector('.hello > button.no') || null,
          entries,
        };
      }
    }

    // Stage 2: active generated card + `.pills` actions inside `.thread .ans:not(.old)`
    const activeAns = topModal.querySelector('.thread .ans:not(.old)');
    const cardEl = activeAns?.querySelector('.code.made .card[data-id]');
    const pillsEl = activeAns?.querySelector('.pills');
    if (cardEl && pillsEl) {
      const id = cardEl.getAttribute('data-id');
      const tipBugs = extractCardBugs(cardEl, m);
      const ansBugs = extractBugsFromText(activeAns.textContent, m);
      const bugs = [...new Set([...tipBugs, ...ansBugs])];
      const takeBtn = pillsEl.querySelector('button.black');
      const dropBtn = pillsEl.querySelector('button.quiet');
      const redoBtn = [...pillsEl.querySelectorAll('button')].find(b => b !== takeBtn && b !== dropBtn) || null;
      const attempts = Math.max(1, topModal.querySelectorAll('.thread .ans').length);
      const scrollEl = activeAns.closest('.thread')?.parentElement || topModal;
      return {
        kind: 'forgeResult',
        forgeResult: true,
        degraded,
        attempts,
        id,
        bugs,
        cardEl,
        scrollEl,
        takeBtn,
        redoBtn,
        dropBtn,
        entries: [{ el: cardEl, kind: 'card', id, bugs }],
      };
    }
  }

  // 7. Endless Loop Route selection (`.modal .routes > button.route`)
  const routeBtns = [...topModal.querySelectorAll('.routes > button.route')].filter(el => !el.disabled);
  if (routeBtns.length >= 2) {
    const entries = routeBtns.map(el => {
      const ruleText = el.querySelector('.law i, .law')?.textContent || '';
      const perkText = el.querySelector('.perk')?.textContent || '';
      const rule = matchByPrefix(ruleText, m.routeRules) || 'none';
      const perk = matchByPrefix(perkText, m.routePerks);
      return {
        el,
        kind: 'route',
        id: `${rule}:${perk}`,
        rule,
        perk,
        price: 0,
        poor: false,
      };
    });
    return { kind: 'route', shop: false, entries };
  }

  // 8. Gameplay Choices modal (`.modal .choices > button`: Boon / Campfire / Mystery Events / Hard Mode ATM)
  const choiceBtns = [...topModal.querySelectorAll('.choices > button')];
  if (choiceBtns.length >= 2) {
    const raw = choiceBtns.map(el => ({
      el,
      text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
      disabled: !!el.disabled,
    }));
    const hasAtm = raw.some(x => {
      const id = matchChoiceId(x.text, m);
      return id === 'atm_pay' || id === 'atm_early';
    });
    const entries = [];
    for (const item of raw) {
      let id = matchChoiceId(item.text, m);
      if (!id && hasAtm && m.atmLeave.test(item.text)) id = 'atm_leave';
      if (!id) continue;
      const priced = id === 'atm_pay' || id === 'atm_early' || id === 'ev_fund_buy';
      if (item.disabled && !priced) continue;
      const price = priced ? parsePriceText(item.text) : 0;
      entries.push({
        el: item.el,
        kind: 'choice',
        id,
        price,
        poor: item.disabled,
      });
    }
    if (entries.length >= 2) {
      return { kind: 'choice', shop: false, dockRight: true, entries };
    }
  }

  return null;
}

export function syncBenchDoneSlots(benchState, detected, eligibleCount = 0) {
  if (!detected?.bench || !detected.modalEl) {
    benchState.modalEl = null;
    benchState.doneSlots.clear();
    return new Set();
  }
  if (benchState.modalEl !== detected.modalEl) {
    benchState.modalEl = detected.modalEl;
    benchState.doneSlots.clear();
  }
  for (const e of detected.entries || []) {
    if (e.slotIndex != null) benchState.doneSlots.delete(e.slotIndex);
  }
  for (const idx of detected.madeIndices || []) {
    benchState.doneSlots.add(idx);
  }
  if (detected.kind === 'remove' && !detected.hasLoaded) {
    for (const idx of detected.emptyIndices || []) {
      if (idx < eligibleCount) benchState.doneSlots.add(idx);
    }
  }
  const merged = new Set(benchState.doneSlots);
  for (const idx of detected.doneIndices || []) merged.add(idx);
  return merged;
}

export function createAdvisorHud({ layerEl, cfg, getApi, isMobileRef }) {
  let lastSig = '';
  let nameToId = new Map();
  const benchState = { modalEl: null, doneSlots: new Set() };

  const refreshRelicIndex = api => {
    if (nameToId.size > 0 || !api?.getRelics) return;
    for (const r of api.getRelics()) {
      if (r.name) nameToId.set(r.name.trim(), r.id);
    }
  };

  const clear = () => {
    if (lastSig) {
      layerEl.innerHTML = '';
      lastSig = '';
    }
  };

  const readRect = el => {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    const r = el.getBoundingClientRect();
    return r && r.width > 8 && r.height > 8 ? r : null;
  };

  const renderBattleHint = api => {
    if (hasBlockingOverlay(document)) return clear();
    const hint = api.getBattleHint();
    if (!hint) return clear();
    const mob = isMobileRef();
    const pills = [];

    const pushRectPill = (rect, { cls, title, sub = '', maxW }) => {
      if (!rect) return;
      const cx = Math.max(46, Math.min(window.innerWidth - 46, rect.left + rect.width / 2));
      const dockInside = rect.top < (mob ? 34 : 42);
      const top = Math.round(dockInside ? rect.top + 4 : rect.top - 5);
      pills.push({
        cls,
        title,
        sub,
        cx: Math.round(cx),
        top,
        dockInside,
        maxW: Math.max(84, Math.round(maxW ?? rect.width + 14)),
      });
    };

    if (hint.type === 'play') {
      const cardRect = hint.cardRect || readRect(document.querySelector(`#hand .card[data-uid="${hint.uid}"]`));
      if (cardRect && !hint.dragging) {
        pushRectPill(cardRect, {
          cls: 'best',
          title: 'PLAY',
          sub: hint.reason && hint.reason !== 'PLAY' ? hint.reason : '',
        });
      }
      if (hint.targetIdx >= 0 && hint.targetRect) {
        const tr = hint.targetRect;
        const cx = Math.max(48, Math.min(window.innerWidth - 48, tr.cx));
        const targetReasons = new Set([
          'KILL ALL', 'LETHAL LINE', 'FULL ENERGY', 'CLEAR WAVE', 'KILL', 'KILL +HEAL', 'KILL +1E',
          'KILL +RESET', 'KILL +2E', 'KILL +DRAW', 'FLINCH SNIPER', 'BREAK TURRET', 'DELAY ALARM', 'POP VULN',
          'INTERRUPT', 'CRACK SHELL', 'STRIP BLOCK', 'ANTI-REVIVE',
          'APPLY VULN', 'WEAKEN FOE', 'CONFUSE', 'RESET LOOP', 'NO SPLIT', 'UNLOCK', 'REWRITE AI',
          'CANCEL FOE', 'HALVE HP', 'EXECUTE', 'KILL MINION', 'PEEL SHELL', 'PEEL BLOCK', 'BREAK BLOCK',
          'TRIGGER OA', 'POP KPI',
        ]);
        pills.push({
          cls: 'target',
          title: 'TARGET',
          sub: targetReasons.has(hint.reason) ? hint.reason : '',
          cx: Math.round(cx),
          top: Math.max(30, Math.round(tr.top)),
          dockInside: false,
          maxW: Math.max(96, Math.round(tr.width || 110)),
        });
      }
      if (hint.pickUid != null && !hint.dragging) {
        const pickRect = hint.pickRect || readRect(document.querySelector(`#hand .card[data-uid="${hint.pickUid}"]`));
        if (pickRect) {
          pushRectPill(pickRect, {
            cls: 'pick',
            title: 'PICK',
            sub: hint.reason === 'CLONE LOOP' ? 'LOOP TARGET' : '2ND CARD',
          });
        }
      }
      if (hint.giveAlly && (hint.mateRect || hint.mateTargetRect)) {
        const title = hint.reason === 'SAVE ALLY' ? 'SAVE ALLY' : 'GIVE SHIELD';
        const sub = hint.mateName ? `DRAG -> ${hint.mateName}` : 'DRAG TO ALLY';
        if (hint.mateRect) {
          pushRectPill(hint.mateRect, { cls: 'pick', title, sub, maxW: 146 });
        } else {
          const mr = hint.mateTargetRect;
          pills.push({
            cls: 'pick',
            title,
            sub,
            cx: Math.round(Math.max(48, Math.min(window.innerWidth - 48, mr.cx))),
            top: Math.max(30, Math.round(mr.top)),
            dockInside: false,
            maxW: Math.max(118, Math.round(mr.width || 120)),
          });
        }
      } else if ((hint.mateRect || hint.mateTargetRect) && (!hint.dragging || hint.toSeat >= 0)) {
        const sub = hint.dragging
          ? (hint.mateName ? `DRAG -> ${hint.mateName}` : 'DRAG TO ALLY')
          : (hint.mateName ? `PICK ${hint.mateName}` : 'PICK FIRST');
        if (hint.mateRect) {
          pushRectPill(hint.mateRect, {
            cls: 'pick',
            title: 'ALLY',
            sub,
            maxW: 146,
          });
        } else {
          const mr = hint.mateTargetRect;
          pills.push({
            cls: 'pick',
            title: 'ALLY',
            sub,
            cx: Math.round(Math.max(48, Math.min(window.innerWidth - 48, mr.cx))),
            top: Math.max(30, Math.round(mr.top)),
            dockInside: false,
            maxW: Math.max(118, Math.round(mr.width || 120)),
          });
        }
      }
    } else if (hint.type === 'pick') {
      const pickRect = readRect(document.querySelector(`.modal .row > button.card[data-uid="${hint.pickUid}"]`));
      if (pickRect) {
        pushRectPill(pickRect, { cls: 'pick', title: 'PICK #1', sub: hint.reason || 'BEST PICK' });
      }
    } else if (hint.type === 'tab' || hint.type === 'lever') {
      const tabRect = readRect(document.querySelector('#tabkey'));
      if (tabRect) {
        pushRectPill(tabRect, {
          cls: 'best',
          title: hint.type === 'lever' ? 'PULL LEVER' : 'USE TAB',
          sub: hint.reason || (hint.type === 'lever' ? '2X NEXT' : 'REPLAY'),
          maxW: 136,
        });
      }
    } else if (hint.type === 'generate') {
      const genBtns = [...document.querySelectorAll('#genpick .row > button')];
      const genRect = genBtns[hint.pickIdx] ? readRect(genBtns[hint.pickIdx]) : null;
      if (genRect) {
        pushRectPill(genRect, { cls: 'best', title: 'BEST GEN', sub: 'PICK THIS' });
      } else {
        const tabRect = readRect(document.querySelector('#tabkey'));
        if (tabRect) {
          pushRectPill(tabRect, { cls: 'best', title: 'USE TAB', sub: hint.reason || 'GENERATE', maxW: 136 });
        }
      }
    } else if (hint.type === 'end') {
      const endRect = hint.endRect || readRect(document.querySelector('#end'));
      if (endRect) {
        pushRectPill(endRect, {
          cls: 'end',
          title: 'END TURN',
          sub: hint.reason && hint.reason !== 'END TURN' ? hint.reason : '',
          maxW: 132,
        });
      }
    } else if (hint.type === 'unend') {
      const endRect = hint.endRect || readRect(document.querySelector('#end'));
      if (endRect) {
        pushRectPill(endRect, {
          cls: 'best',
          title: 'UNEND',
          sub: hint.reason || 'NEW PLAY',
          maxW: 136,
        });
      }
    } else if (hint.type === 'popup') {
      const popRect = readRect(document.querySelector('.popup, .w10'));
      if (popRect) {
        pushRectPill(popRect, { cls: 'target', title: 'CLOSE', sub: 'POPUP DMG', maxW: 128 });
      }
    } else if (hint.type === 'stuff') {
      const cardRect = hint.cardRect || readRect(document.querySelector(`#hand .card[data-uid="${hint.uid}"]`));
      if (cardRect) {
        pushRectPill(cardRect, {
          cls: 'best',
          title: hint.slot === 'null' ? 'DRAG -> NULL' : 'DRAG -> BUF',
          sub: hint.reason || '',
          maxW: 148,
        });
      }
    } else if (hint.type === 'untrash') {
      const binRect = readRect(document.querySelector('.bin:not([hidden])'));
      if (binRect) {
        pushRectPill(binRect, { cls: 'best', title: 'OPEN BIN', sub: 'GET NULLPTR', maxW: 136 });
      }
    } else if (hint.type === 'answer') {
      // V16 `#perm4` renders `[button(deny), button.yes(allow)]`
      const targetBtn = hint.yes
        ? document.querySelector('#perm4 button.yes')
        : document.querySelector('#perm4 button:not(.yes)');
      const pRect = readRect(targetBtn || document.querySelector('#perm4'));
      if (pRect) {
        pushRectPill(pRect, {
          cls: 'best',
          title: hint.yes ? 'ALLOW' : 'DENY',
          sub: hint.reason || 'UNLOCK SKILLS',
          maxW: 136,
        });
      }
    } else if (hint.type === 'buyOut') {
      const sel = hint.key === 'fold' ? '#fold4 button, #fold4' : '#web4 button, #web4';
      const bRect = readRect(document.querySelector(sel));
      if (bRect) {
        pushRectPill(bRect, {
          cls: 'best',
          title: hint.key === 'fold' ? 'UNFOLD' : 'EXIT CAGE',
          sub: hint.reason || '1E UNLOCK',
          maxW: 136,
        });
      }
    }

    if (!pills.length) return clear();
    const sig =
      'B|' +
      pills.map(p => `${p.cls}:${p.title}:${p.sub}:${p.cx},${p.top},${p.dockInside ? 1 : 0}`).join(';');
    if (sig === lastSig) return;
    lastSig = sig;

    const frag = document.createDocumentFragment();
    for (const p of pills) {
      const pill = document.createElement('div');
      pill.className = 'adv-pill ' + p.cls + (p.dockInside ? ' inside' : '') + (mob ? ' mobile' : '');
      pill.style.left = p.cx + 'px';
      pill.style.top = p.top + 'px';
      pill.style.maxWidth = p.maxW + 'px';
      const bEl = document.createElement('b');
      bEl.textContent = zh(p.title);
      pill.appendChild(bEl);
      if (p.sub) {
        const subEl = document.createElement('span');
        subEl.className = 'adv-sub';
        subEl.textContent = zh(p.sub);
        pill.appendChild(subEl);
      }
      frag.appendChild(pill);
    }
    layerEl.innerHTML = '';
    layerEl.appendChild(frag);
  };

  const update = () => {
    if (!cfg.agi && !cfg.agiBattle) return clear();
    const api = getApi();
    if (!api) return clear();
    const st = api.getState();
    if (!st?.inRun) return clear();

    if (st.inBattle) {
      benchState.modalEl = null;
      benchState.doneSlots.clear();
      if (!cfg.agiBattle || !api.getBattleHint) return clear();
      return renderBattleHint(api);
    }

    if (!cfg.agi || !api.evaluatePicks) return clear();

    refreshRelicIndex(api);
    const detected = scanActiveChoices(document, nameToId, api.getShopStock?.(), api.getLocaleTranslator?.());
    if (!detected?.bench) {
      benchState.modalEl = null;
      benchState.doneSlots.clear();
    }
    if (!detected || (!detected.entries.length && !detected.bench && !detected.adBtn)) return clear();
    if (detected.kind === 'upgrade' && !cfg.agiUpgrade) return clear();
    if ((detected.kind === 'remove' || detected.kind === 'copy') && !cfg.agiRemove) return clear();
    if (!detected.bench && !detected.vendBench && !cfg.agiPick) return clear();

    // Hard Mode AI Forge Stage 2: generated card evaluation + Take / Redo / Drop recommendation
    if (detected.forgeResult && api.evaluateForge) {
      const canRedo = Boolean(detected.redoBtn && !detected.redoBtn.disabled);
      const parsedRedoCost = parsePriceText(detected.redoBtn?.querySelector?.('small')?.textContent || '');
      const res = api.evaluateForge(detected.id, detected.bugs, {
        canRedo,
        redoCost: parsedRedoCost > 0 ? parsedRedoCost : 10,
        attempts: detected.attempts,
        degraded: detected.degraded,
      });
      const mob = isMobileRef();
      const pills = [];
      const sRect = readRect(detected.scrollEl);
      const viewTop = sRect ? Math.max(24, sRect.top + 8) : 24;
      const viewBot = sRect ? Math.min(window.innerHeight - 8, sRect.bottom - 6) : window.innerHeight - 16;
      const cRect = readRect(detected.cardEl);
      if (cRect && cRect.bottom > viewTop + 16 && cRect.top < viewBot - 12) {
        const cls = res.actual.score >= 62 ? 'best' : res.actual.score < 52 ? 'del' : '';
        const cx = Math.max(48, Math.min(window.innerWidth - 48, cRect.left + cRect.width / 2));
        const dockInside = cRect.top < viewTop + (mob ? 24 : 34);
        pills.push({
          cls,
          title: `SCORE ${res.actual.score}`,
          sub: res.actual.tag,
          cx: Math.round(cx),
          top: Math.round(dockInside ? Math.max(viewTop, cRect.top + 4) : cRect.top - 5),
          dockInside,
          maxW: Math.max(110, Math.round(cRect.width + 24)),
        });
      }
      const actionBtn =
        res.action === 'redo' ? detected.redoBtn : res.action === 'drop' ? detected.dropBtn : detected.takeBtn;
      const aRect = readRect(actionBtn);
      if (aRect && aRect.bottom > viewTop + 8 && aRect.top < viewBot) {
        const aCls =
          res.action === 'redo' ? 'pick' : res.action === 'drop' ? 'del' : res.actual.score >= 62 ? 'best' : 'end';
        const cx = Math.max(48, Math.min(window.innerWidth - 48, aRect.left + aRect.width / 2));
        const dockInside = aRect.top < viewTop + (mob ? 24 : 34);
        pills.push({
          cls: aCls,
          title: res.action.toUpperCase(),
          sub: res.sub,
          cx: Math.round(cx),
          top: Math.round(dockInside ? Math.max(viewTop, aRect.top + 4) : aRect.top - 5),
          dockInside,
          maxW: Math.max(96, Math.round(aRect.width + 20)),
        });
      }
      if (!pills.length) return clear();
      const sig =
        'F|' +
        `${detected.id}:${res.actual.score}:${res.action}:${detected.bugs.join(',')}|` +
        pills.map(p => `${p.cls}:${p.title}:${p.cx},${p.top}`).join(';');
      if (sig === lastSig) return;
      lastSig = sig;
      const frag = document.createDocumentFragment();
      for (const p of pills) {
        const pill = document.createElement('div');
        pill.className = 'adv-pill' + (p.cls ? ' ' + p.cls : '') + (p.dockInside ? ' inside' : '') + (mob ? ' mobile' : '');
        pill.style.left = p.cx + 'px';
        pill.style.top = p.top + 'px';
        pill.style.maxWidth = p.maxW + 'px';
        const bEl = document.createElement('b');
        bEl.textContent = zh(p.title);
        pill.appendChild(bEl);
        if (p.sub) {
          const subEl = document.createElement('span');
          subEl.className = 'adv-sub';
          subEl.textContent = zh(p.sub);
          pill.appendChild(subEl);
        }
        frag.appendChild(pill);
      }
      layerEl.innerHTML = '';
      layerEl.appendChild(frag);
      return;
    }

    const scrollRect = detected.vendBench ? readRect(detected.scrollEl) : null;
    const viewTop = scrollRect ? Math.max(12, scrollRect.top) : 0;
    const viewBot = scrollRect ? Math.min(window.innerHeight - 8, scrollRect.bottom) : window.innerHeight;
    const allMeasured = detected.entries
      .map(entry => ({ ...entry, rect: entry.el.getBoundingClientRect() }))
      .filter(e => e.rect.width > 18 && e.rect.height > 18);
    let visibleEntries = allMeasured;
    const adRect = detected.adBtn ? readRect(detected.adBtn) : null;
    if (!allMeasured.length && !detected.bench && !adRect) return clear();

    let evalRes = null;
    let visibleResults = null;
    let bestPageHint = -1;
    let bestScrollDir = '';

    // For multi-page Bench (Upgrade / Remove / Copy), score the ENTIRE eligible deck globally
    // so ranks stay accurate across pages and point to the right page when global #1 isn't on the current page!
    // Persist already-upgraded / already-shredded slots per open Bench modal so flipping pages during multi-pick
    // (`count > 1`, where `run.deck` is not mutated until modal close) never ping-pongs back to finished slots!
    if (detected.bench && api.getDeckSnapshot) {
      const fullDeck = api.getDeckSnapshot();
      const eligible =
        detected.kind === 'upgrade' ? fullDeck.filter(c => c.canUp) : fullDeck;
      const doneAll = syncBenchDoneSlots(benchState, detected, eligible.length);
      const matchesDeck =
        eligible.length > 0 &&
        visibleEntries.every(e => eligible[e.slotIndex]?.id === e.id);
      if (matchesDeck) {
        const activePool = [];
        const slotToPoolIdx = new Map();
        for (let idx = 0; idx < eligible.length; idx++) {
          if (doneAll.has(idx)) continue;
          slotToPoolIdx.set(idx, activePool.length);
          activePool.push({ ...eligible[idx], origIdx: idx });
        }
        if (activePool.length) {
          evalRes = api.evaluatePicks(
            detected.kind,
            activePool.map(c => ({ id: c.id, kind: detected.kind, up: c.up, bugs: c.bugs, wear: c.wear })),
            { shop: false }
          );
          visibleResults = visibleEntries.map(e => evalRes.results[slotToPoolIdx.get(e.slotIndex)]);
          if (evalRes.best) {
            const origBestIdx = activePool[evalRes.best.index]?.origIdx ?? evalRes.best.index;
            const bestPage = Math.floor(origBestIdx / 8);
            if (bestPage !== detected.activePageIdx) bestPageHint = bestPage + 1;
          }
        }
      }
    }

    if (!evalRes && allMeasured.length) {
      evalRes = api.evaluatePicks(
        detected.kind,
        allMeasured.map(e => ({
          id: e.id,
          kind: e.kind,
          up: e.up,
          bugs: e.bugs,
          rule: e.rule,
          perk: e.perk,
          price: e.price,
          poor: e.poor,
        })),
        { shop: detected.shop, forge: !!detected.forgePrompt, degraded: !!detected.degraded }
      );
      if (detected.vendBench && scrollRect && evalRes?.results) {
        const filteredEntries = [];
        const filteredResults = [];
        for (let i = 0; i < allMeasured.length; i++) {
          const rct = allMeasured[i].rect;
          if (rct.bottom > viewTop + 14 && rct.top < viewBot - 10) {
            filteredEntries.push(allMeasured[i]);
            filteredResults.push(evalRes.results[i]);
          }
        }
        if (evalRes.best && !evalRes.recommendSkip) {
          const bestRect = allMeasured[evalRes.best.index]?.rect;
          if (bestRect) {
            if (bestRect.bottom <= viewTop + 14) bestScrollDir = 'ABOVE';
            else if (bestRect.top >= viewBot - 10) bestScrollDir = 'BELOW';
          }
        }
        visibleEntries = filteredEntries;
        visibleResults = filteredResults;
      } else {
        visibleResults = evalRes?.results || null;
      }
    }
    if ((!evalRes || (!visibleResults?.length && bestPageHint <= 0 && !bestScrollDir)) && !adRect) return clear();

    const sig =
      `${detected.kind}|` +
      (adRect ? `AD:${Math.round(adRect.left)},${Math.round(adRect.top)}|` : '') +
      (evalRes?.recommendSkip ? `S:${evalRes.skipReason || ''}|` : '') +
      (bestPageHint > 0 && !evalRes?.recommendSkip ? `P${bestPageHint}:${evalRes.best?.score || 0}|` : '') +
      (bestScrollDir && !evalRes?.recommendSkip ? `D${bestScrollDir}:${evalRes.best?.score || 0}|` : '') +
      (visibleResults ? visibleEntries : [])
        .map((e, i) => {
          const r = visibleResults[i];
          return `${e.id}:${r.score}:${r.rank}:${r.affordable ? 1 : 0}:${r.worthIt !== false ? 1 : 0}:${r.tag || ''}:${(e.bugs || []).join(',')}:${Math.round(e.rect.left)},${Math.round(e.rect.top)},${Math.round(e.rect.width)}`;
        })
        .join(';');
    if (sig === lastSig) return;
    lastSig = sig;

    const mob = isMobileRef();
    const frag = document.createDocumentFragment();

    if (adRect) {
      const dockInside = adRect.top < (mob ? 38 : 48);
      const cx = Math.max(54, Math.min(window.innerWidth - 54, adRect.left + adRect.width / 2));
      const adPill = document.createElement('div');
      adPill.className = 'adv-pill best' + (dockInside ? ' inside' : '') + (mob ? ' mobile' : '');
      adPill.style.left = Math.round(cx) + 'px';
      adPill.style.top = Math.round(dockInside ? adRect.top + 4 : adRect.top - 5) + 'px';
      adPill.style.maxWidth = Math.max(120, Math.round(adRect.width + 32)) + 'px';
      const bEl = document.createElement('b');
      bEl.textContent = 'FREE AD';
      adPill.appendChild(bEl);
      const subEl = document.createElement('span');
      subEl.className = 'adv-sub';
      subEl.textContent = '-10~50% OFF';
      adPill.appendChild(subEl);
      frag.appendChild(adPill);
    }

    if (evalRes?.recommendSkip) {
      const skipRect = readRect(detected.skipBtn);
      const skipTitle = detected.shop ? 'LEAVE' : 'SKIP';
      const skipSub = evalRes.skipReason || (detected.shop ? 'Save Gold' : 'Weak vs Deck');
      if (skipRect) {
        const dockInside = skipRect.top < (mob ? 38 : 48);
        const cx = Math.max(54, Math.min(window.innerWidth - 54, skipRect.left + skipRect.width / 2));
        const pill = document.createElement('div');
        pill.className = 'adv-pill adv-skip' + (dockInside ? ' inside' : '') + (mob ? ' mobile' : '');
        pill.style.left = Math.round(cx) + 'px';
        pill.style.top = Math.round(dockInside ? skipRect.top + 4 : skipRect.top - 5) + 'px';
        pill.style.maxWidth = Math.max(130, Math.round(skipRect.width + 44)) + 'px';
        const bEl = document.createElement('b');
        bEl.textContent = zh(skipTitle);
        pill.appendChild(bEl);
        if (skipSub) {
          const subEl = document.createElement('span');
          subEl.className = 'adv-sub';
          subEl.textContent = zh(skipSub);
          pill.appendChild(subEl);
        }
        frag.appendChild(pill);
      } else if (visibleEntries.length) {
        const minTop = Math.min(...visibleEntries.map(e => e.rect.top));
        const minLeft = Math.min(...visibleEntries.map(e => e.rect.left));
        const maxRight = Math.max(...visibleEntries.map(e => e.rect.right));
        const banner = document.createElement('div');
        banner.className = 'adv-pill adv-skip' + (mob ? ' mobile' : '');
        banner.style.left = Math.round((minLeft + maxRight) / 2) + 'px';
        banner.style.top = Math.max(28, Math.round(minTop - 42)) + 'px';
        banner.textContent = zh(`建议 · ${zh(skipTitle)} · ${zh(skipSub)}`);
        frag.appendChild(banner);
      }
    }

    if (bestPageHint > 0 && !evalRes.recommendSkip && detected.navEl) {
      const nRect = detected.navEl.getBoundingClientRect();
      if (nRect.width > 0) {
        const hint = document.createElement('div');
        const actionLbl = detected.kind === 'remove' ? 'DEL' : detected.kind === 'copy' ? 'COPY' : 'UP';
        hint.className = 'adv-pill ' + (detected.kind === 'remove' ? 'del' : 'best') + (mob ? ' mobile' : '');
        hint.style.left = Math.round(nRect.left + nRect.width / 2) + 'px';
        hint.style.top = Math.max(26, Math.round(nRect.top - 6)) + 'px';
        hint.textContent = zh(`最佳${zh(actionLbl)}在第 ${bestPageHint} 页 (${evalRes.best.score})`);
        frag.appendChild(hint);
      }
    }

    if (bestScrollDir && !evalRes.recommendSkip && scrollRect) {
      const hint = document.createElement('div');
      const actionLbl = detected.kind === 'remove' ? 'DEL' : 'UP';
      hint.className = 'adv-pill ' + (detected.kind === 'remove' ? 'del' : 'best') + (bestScrollDir === 'ABOVE' ? ' inside' : '') + (mob ? ' mobile' : '');
      hint.style.left = Math.round(scrollRect.left + scrollRect.width / 2) + 'px';
      hint.style.top = Math.round(bestScrollDir === 'ABOVE' ? viewTop + 4 : viewBot - 6) + 'px';
      hint.textContent = zh(`最佳${zh(actionLbl)}在${zh(bestScrollDir)} (${evalRes.best.score})`);
      frag.appendChild(hint);
    }

    for (let i = 0; i < (visibleResults ? visibleEntries.length : 0); i++) {
      const { rect } = visibleEntries[i];
      const r = visibleResults[i];
      const pill = document.createElement('div');
      const isDel = detected.kind === 'remove';
      const isTop = r.rank === 1 && !evalRes.recommendSkip && r.affordable && r.worthIt !== false;
      const narrow = rect.width < 88;
      const dockRight = Boolean(detected.forgePrompt || detected.dockRight);
      pill.className =
        'adv-pill' +
        (isTop ? (isDel ? ' del' : ' best') : '') +
        (!r.affordable ? ' poor' : '') +
        (dockRight ? ' dock-right' : '') +
        (mob || narrow ? ' mobile' : '');

      if (dockRight) {
        pill.style.left = Math.round(Math.min(window.innerWidth - 10, rect.right - 8)) + 'px';
        pill.style.top = Math.round(rect.top + rect.height / 2) + 'px';
        pill.style.maxWidth = Math.max(110, Math.round(rect.width * 0.48)) + 'px';
      } else {
        const cx = Math.max(46, Math.min(window.innerWidth - 46, rect.left + rect.width / 2));
        const topFloor = scrollRect ? viewTop + (mob || narrow ? 24 : 32) : (mob || narrow ? 36 : 44);
        const dockInside = rect.top < topFloor;
        pill.style.left = Math.round(cx) + 'px';
        pill.style.top = Math.round(dockInside ? Math.max(viewTop + 3, rect.top + 3) : rect.top - 5) + 'px';
        pill.style.maxWidth = (narrow ? Math.max(66, Math.round(rect.width + 4)) : Math.max(88, Math.round(rect.width + 12))) + 'px';
        if (dockInside) pill.classList.add('inside');
      }

      const prefix = !r.affordable
        ? `NO GOLD ${r.score}`
        : isTop
          ? detected.kind === 'remove'
            ? `DEL #1 ${r.score}`
            : detected.kind === 'upgrade'
              ? `UP #1 ${r.score}`
              : detected.kind === 'copy'
                ? `COPY #1 ${r.score}`
                : detected.shop
                  ? `BUY #1 ${r.score}`
                  : `BEST ${r.score}`
          : detected.kind === 'remove'
            ? `DEL #${r.rank} ${r.score}`
            : detected.kind === 'upgrade'
              ? `UP #${r.rank} ${r.score}`
              : `#${r.rank} ${r.score}`;
      const bEl = document.createElement('b');
      bEl.textContent = zh(prefix);
      pill.appendChild(bEl);
      if (r.tag && !narrow) {
        const sub = document.createElement('span');
        sub.className = 'adv-sub';
        if (detected.forgePrompt) {
          const brief = FORGE_SUMMARY_BY_ID.get(visibleEntries[i].id) || '';
          const reasonShort = r.reasons?.length ? r.reasons[0] : '';
          sub.textContent = zh(brief
            ? (reasonShort && rect.width >= 360 ? `${brief} · ${reasonShort}` : brief)
            : (reasonShort || r.tag));
        } else {
          sub.textContent = zh(r.reasons?.length && rect.width < 150 ? r.reasons[0] : r.tag);
        }
        pill.appendChild(sub);
      }
      frag.appendChild(pill);
    }

    layerEl.innerHTML = '';
    layerEl.appendChild(frag);
  };

  return { update, clear };
}
