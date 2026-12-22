// Non-intrusive Shadow DOM floating recommendation pills over live card/relic choice & shop modals.

function parsePriceText(text) {
  const m = String(text || '').match(/(\d{1,5})/);
  return m ? Number(m[1]) : 0;
}

const BUG_MATCHERS = [
  ['halt', /死循环|立刻结束回合|门禁熔断/],
  ['rm', /清理冗余|删掉抽牌堆|永久清退候选队列/],
  ['blood', /你失去 4 点生命|4 单位单次代价/],
  ['forget', /上下文遗忘|护盾清空/],
  ['slow', /全世界停顿|下回合少抽/],
  ['json', /写进硬盘|下回合开始时才生效|结果先行落盘/],
  ['owe', /算力超支|下回合少 1 点算力/],
  ['bloat', /代码膨胀|本场费用加 1/],
  ['n2', /平方复杂度|每打过一张牌，费用加 1/],
  ['praise', /情绪价值|敌人获得 1 点傲慢/],
  ['patch', /敌人获得 7 点护盾|7 单位边界契约/],
  ['patch2', /敌人获得 2 点护盾|2 单位边界契约/],
  ['customs', /过海关|手里每有一张别的牌/],
  ['vuln', /给自己 2 层弃用|入口负载口径放大/],
  ['limit', /给自己 2 层限流|出口吞吐下调/],
  ['sorry', /非常抱歉|致歉声明/],
  ['api', /不存在的 API|尚未存在的接口/],
  ['deps', /未导入的依赖|待确认依赖/],
  ['smoke', /冒烟测试|冒烟产物/],
  ['token', /按量计费|花 3 金币/],
];

function extractCardBugs(el) {
  const tip = el.getAttribute?.('data-tip-html') || '';
  if (!tip || !tip.includes('class="ai')) return [];
  const bugs = [];
  for (const [key, re] of BUG_MATCHERS) {
    if (re.test(tip)) bugs.push(key);
  }
  return bugs;
}

function extractRelicId(el, nameToId) {
  const badge = el.querySelector?.('.relic');
  const bg = badge?.style?.backgroundImage || badge?.getAttribute?.('style') || '';
  const urlM = bg.match(/relics\/([a-z0-9_]+)\./i);
  if (urlM) return urlM[1];
  const tip = badge?.getAttribute?.('data-tip-html') || '';
  const tipM = tip.match(/<b>([^<]+)<\/b>/);
  if (tipM && nameToId.has(tipM[1].trim())) return nameToId.get(tipM[1].trim());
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

function scanActiveChoices(doc, nameToId) {
  if (!doc || doc.querySelector('.modal.peek')) return null;

  // 1. PickCard modal (battle reward / chest / Dark Mode stash): `.modal:not(.vend) .row > button.card[data-id]`
  const pickCards = [...doc.querySelectorAll('.modal:not(.vend) .row > button.card[data-id]')].filter(
    el => !el.disabled
  );
  if (pickCards.length >= 2) {
    return {
      kind: 'card',
      shop: false,
      entries: pickCards.map(el => ({
        el,
        kind: 'card',
        id: el.getAttribute('data-id'),
        up: el.classList.contains('up') || /\+/.test(el.querySelector('.name, b, h4')?.textContent || ''),
        bugs: extractCardBugs(el),
        price: 0,
        poor: false,
      })),
    };
  }

  // 2. PickRelic modal (3-choose-1 relic reward): `.modal:not(.vend) .row > button.rcard`
  const pickRelics = [...doc.querySelectorAll('.modal:not(.vend) .row > button.rcard')].filter(
    el => !el.disabled
  );
  if (pickRelics.length >= 2) {
    const entries = pickRelics
      .map(el => ({ el, kind: 'relic', id: extractRelicId(el, nameToId), price: 0, poor: false }))
      .filter(x => x.id);
    if (entries.length >= 2) return { kind: 'relic', shop: false, entries };
  }

  // 3. Shop & RelicShop (`.card.onshelf` + `.lot:not(.sold)`)
  const shopCards = [...doc.querySelectorAll('button.card.onshelf[data-id]')].filter(el => !el.disabled);
  const shopLots = [...doc.querySelectorAll('button.lot:not(.sold)')].filter(el => !el.disabled);
  if (shopCards.length || shopLots.length) {
    const entries = [];
    for (const el of shopCards) {
      const { price, poor } = detectShopCardPrice(el);
      entries.push({
        el,
        kind: 'card',
        id: el.getAttribute('data-id'),
        up: el.classList.contains('up') || /\+/.test(el.querySelector('.name, b, h4')?.textContent || ''),
        bugs: extractCardBugs(el),
        price,
        poor,
      });
    }
    for (const el of shopLots) {
      const id = extractRelicId(el, nameToId);
      if (!id) continue;
      const priceEl = el.querySelector('.note b i, .price');
      const price = parsePriceText(priceEl?.textContent || '');
      entries.push({ el, kind: 'relic', id, price, poor: el.classList.contains('poor') });
    }
    if (entries.length) return { kind: shopCards.length ? 'mixed' : 'relic', shop: true, entries };
  }

  // 4. Chapter 2 Vending Machine (`.modal.vend .inside .slot` + `.ptag` prices)
  const vendModal = doc.querySelector('.modal.vend .inside');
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
          bugs: extractCardBugs(cardEl),
          price,
          poor,
        });
        continue;
      }
      const rid = extractRelicId(btn, nameToId);
      if (rid) entries.push({ el: slot, kind: 'relic', id: rid, price, poor });
    }
    if (entries.length) return { kind: 'mixed', shop: true, entries };
  }

  // 5. Bench modal (Upgrade `press` / Remove `shredder` / Copy `press` with copy title)
  const benchScene = doc.querySelector('.modal.scene .leaf')?.closest('.modal.scene');
  if (benchScene) {
    const backdropSrc = benchScene.querySelector('img.backdrop')?.getAttribute('src') || '';
    const slateText = benchScene.querySelector('.chalk.slate')?.textContent || '';
    const isShredder = backdropSrc.includes('shredder');
    const isCopy = !isShredder && /复制|多出来/.test(slateText);
    const benchKind = isShredder ? 'remove' : isCopy ? 'copy' : 'upgrade';
    const pockets = [...benchScene.querySelectorAll('.leaf .pocket')];
    const navBtns = [...benchScene.querySelectorAll('nav.tabs > button')];
    const activePageIdx = Math.max(0, navBtns.findIndex(b => b.classList.contains('on')));
    const entries = [];
    const doneIndices = new Set();
    for (let pi = 0; pi < pockets.length; pi++) {
      const slotIndex = activePageIdx * 8 + pi;
      const cardEl = pockets[pi].querySelector('button.card[data-id]');
      if (!cardEl || cardEl.disabled || cardEl.classList.contains('made')) {
        doneIndices.add(slotIndex);
        continue;
      }
      entries.push({
        el: cardEl,
        kind: benchKind,
        id: cardEl.getAttribute('data-id'),
        up: cardEl.classList.contains('up') || /\+/.test(cardEl.querySelector('.name, b, h4')?.textContent || ''),
        bugs: extractCardBugs(cardEl),
        price: 0,
        poor: false,
        slotIndex,
      });
    }
    if (entries.length) {
      return {
        kind: benchKind,
        shop: false,
        bench: true,
        activePageIdx,
        totalPages: Math.max(1, navBtns.length),
        navEl: benchScene.querySelector('nav.tabs'),
        doneIndices,
        entries,
      };
    }
  }

  return null;
}

export function createAdvisorHud({ layerEl, cfg, getApi, isMobileRef }) {
  let lastSig = '';
  let nameToId = new Map();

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
          'KILL ALL', 'CLEAR WAVE', 'KILL', 'KILL +HEAL', 'KILL +1E',
          'INTERRUPT', 'CRACK SHELL', 'STRIP BLOCK', 'ANTI-REVIVE',
          'APPLY VULN', 'WEAKEN FOE', 'CONFUSE', 'RESET LOOP', 'NO SPLIT', 'UNLOCK', 'REWRITE AI',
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
          pushRectPill(pickRect, { cls: 'pick', title: 'PICK', sub: '2ND CARD' });
        }
      }
      if (hint.mateRect && !hint.dragging) {
        pushRectPill(hint.mateRect, {
          cls: 'pick',
          title: 'ALLY',
          sub: hint.mateName ? `PICK ${hint.mateName}` : 'PICK FIRST',
          maxW: 136,
        });
      }
    } else if (hint.type === 'pick') {
      const pickRect = readRect(document.querySelector(`.modal .row > button.card[data-uid="${hint.pickUid}"]`));
      if (pickRect) {
        pushRectPill(pickRect, { cls: 'pick', title: 'PICK #1', sub: hint.reason || 'BEST PICK' });
      }
    } else if (hint.type === 'tab') {
      const tabRect = readRect(document.querySelector('#tabkey'));
      if (tabRect) {
        pushRectPill(tabRect, { cls: 'best', title: 'USE TAB', sub: hint.reason || 'REPLAY', maxW: 136 });
      }
    } else if (hint.type === 'generate') {
      const genBtns = [...document.querySelectorAll('#genpick .row > button')];
      const genRect = genBtns[hint.pickIdx] ? readRect(genBtns[hint.pickIdx]) : null;
      if (genRect) {
        pushRectPill(genRect, { cls: 'best', title: 'GEN #1', sub: 'PICK THIS' });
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
      bEl.textContent = p.title;
      pill.appendChild(bEl);
      if (p.sub) {
        const subEl = document.createElement('span');
        subEl.className = 'adv-sub';
        subEl.textContent = p.sub;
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
      if (!cfg.agiBattle || !api.getBattleHint) return clear();
      return renderBattleHint(api);
    }

    if (!cfg.agi || !api.evaluatePicks) return clear();

    refreshRelicIndex(api);
    const detected = scanActiveChoices(document, nameToId);
    if (!detected || !detected.entries.length) return clear();
    if (detected.kind === 'upgrade' && !cfg.agiUpgrade) return clear();
    if ((detected.kind === 'remove' || detected.kind === 'copy') && !cfg.agiRemove) return clear();
    if (!detected.bench && !cfg.agiPick) return clear();

    const visibleEntries = detected.entries
      .map(entry => ({ ...entry, rect: entry.el.getBoundingClientRect() }))
      .filter(e => e.rect.width > 18 && e.rect.height > 18);
    if (!visibleEntries.length) return clear();

    let evalRes = null;
    let visibleResults = null;
    let bestPageHint = -1;

    // For multi-page Bench (Upgrade / Remove / Copy), score the ENTIRE eligible deck globally
    // so ranks stay accurate across pages and point to the right page when global #1 isn't on the current page!
    if (detected.bench && api.getDeckSnapshot) {
      const fullDeck = api.getDeckSnapshot();
      const eligible =
        detected.kind === 'upgrade' ? fullDeck.filter(c => c.canUp) : fullDeck;
      const matchesDeck =
        eligible.length > 0 &&
        visibleEntries.every(e => eligible[e.slotIndex]?.id === e.id);
      if (matchesDeck) {
        const activePool = [];
        const slotToPoolIdx = new Map();
        for (let idx = 0; idx < eligible.length; idx++) {
          if (detected.doneIndices?.has(idx)) continue;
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

    if (!evalRes) {
      evalRes = api.evaluatePicks(
        detected.kind,
        visibleEntries.map(e => ({ id: e.id, kind: e.kind, up: e.up, bugs: e.bugs, price: e.price, poor: e.poor })),
        { shop: detected.shop }
      );
      visibleResults = evalRes?.results || null;
    }
    if (!evalRes || !visibleResults?.length) return clear();

    const sig =
      (evalRes.recommendSkip ? 'S|' : '') +
      (bestPageHint > 0 ? `P${bestPageHint}|` : '') +
      visibleEntries
        .map((e, i) => {
          const r = visibleResults[i];
          return `${e.id}:${r.score}:${r.rank}:${r.affordable ? 1 : 0}:${(e.bugs || []).join(',')}:${Math.round(e.rect.left)},${Math.round(e.rect.top)},${Math.round(e.rect.width)}`;
        })
        .join(';');
    if (sig === lastSig) return;
    lastSig = sig;

    const mob = isMobileRef();
    const frag = document.createDocumentFragment();

    if (evalRes.recommendSkip) {
      const minTop = Math.min(...visibleEntries.map(e => e.rect.top));
      const minLeft = Math.min(...visibleEntries.map(e => e.rect.left));
      const maxRight = Math.max(...visibleEntries.map(e => e.rect.right));
      const banner = document.createElement('div');
      banner.className = 'adv-pill adv-skip' + (mob ? ' mobile' : '');
      banner.style.left = Math.round((minLeft + maxRight) / 2) + 'px';
      banner.style.top = Math.max(28, Math.round(minTop - 42)) + 'px';
      banner.textContent = 'AGI: SKIP | Weak options vs deck';
      frag.appendChild(banner);
    }

    if (bestPageHint > 0 && detected.navEl) {
      const nRect = detected.navEl.getBoundingClientRect();
      if (nRect.width > 0) {
        const hint = document.createElement('div');
        const actionLbl = detected.kind === 'remove' ? 'DEL' : detected.kind === 'copy' ? 'COPY' : 'UP';
        hint.className = 'adv-pill ' + (detected.kind === 'remove' ? 'del' : 'best') + (mob ? ' mobile' : '');
        hint.style.left = Math.round(nRect.left + nRect.width / 2) + 'px';
        hint.style.top = Math.max(26, Math.round(nRect.top - 6)) + 'px';
        hint.textContent = `AGI: BEST ${actionLbl} ON PAGE ${bestPageHint} (${evalRes.best.score})`;
        frag.appendChild(hint);
      }
    }

    for (let i = 0; i < visibleEntries.length; i++) {
      const { rect } = visibleEntries[i];
      const r = visibleResults[i];
      const pill = document.createElement('div');
      const isDel = detected.kind === 'remove';
      const isTop = r.rank === 1 && !evalRes.recommendSkip && r.affordable;
      const narrow = rect.width < 88;
      pill.className =
        'adv-pill' +
        (isTop ? (isDel ? ' del' : ' best') : '') +
        (!r.affordable ? ' poor' : '') +
        (mob || narrow ? ' mobile' : '');

      const cx = Math.max(46, Math.min(window.innerWidth - 46, rect.left + rect.width / 2));
      const dockInside = rect.top < (mob || narrow ? 36 : 44);
      pill.style.left = Math.round(cx) + 'px';
      pill.style.top = Math.round(dockInside ? rect.top + 3 : rect.top - 5) + 'px';
      pill.style.maxWidth = Math.max(88, Math.round(rect.width + 12)) + 'px';
      if (dockInside) pill.classList.add('inside');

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
      bEl.textContent = prefix;
      pill.appendChild(bEl);
      if (r.tag && !narrow) {
        const sub = document.createElement('span');
        sub.className = 'adv-sub';
        sub.textContent = r.reasons?.length && rect.width < 150 ? r.reasons[0] : r.tag;
        pill.appendChild(sub);
      }
      frag.appendChild(pill);
    }

    layerEl.innerHTML = '';
    layerEl.appendChild(frag);
  };

  return { update, clear };
}
