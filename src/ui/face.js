// Keep the game's own card styles isolated from the panel's font and button rules.
export function createFacePreview(tip, win) {
  const frame = document.createElement('section');
  const root = frame.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  const card = document.createElement('div');
  root.append(style, card);
  let ready = false;
  function loadRules() {
    const rules = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const r of sheet.cssRules) {
          if (/^\.(?:card|kw)\b/.test(r.selectorText) || r.style?.getPropertyValue('--tier')) rules.push(r.cssText);
        }
      } catch {} // Cross-origin stylesheets may be opaque.
    }
    if (!rules.some(r => /^\.card\s*\{/.test(r))) return false;
    style.textContent =
      ':host{display:block;font:15px/1.6 var(--body);--code:"Cascadia Mono",Consolas,monospace}*{box-sizing:border-box}' +
      rules.join('\n') +
      '.card,.card *{animation:none!important;pointer-events:none}';
    return true;
  }
  return (model, node) => {
    if (!ready) ready = loadRules();
    if (!ready || !model.html) return false;
    card.className = 'card ' + model.cls;
    card.dataset.id = model.id;
    card.innerHTML = model.html;
    tip.classList.add('faceTip');
    tip.replaceChildren(frame);
    tip.hidden = false;
    window.crabText?.fit?.(card);
    const panel = win.getBoundingClientRect(),
      a = node.getBoundingClientRect();
    const W = card.offsetWidth,
      H = card.offsetHeight,
      margin = 14,
      gap = 12;
    if (!W || !H) return false;
    const right = innerWidth - panel.right - gap,
      left = panel.left - gap;
    const room = Math.max(right, left);
    const side = room >= (W + 2 * margin) * 0.9;
    const scale = Math.min(
      1.55,
      (innerHeight - 12) / (H + 2 * margin),
      (side ? room : innerWidth - 12) / (W + 2 * margin),
    );
    const w = (W + 2 * margin) * scale,
      h = (H + 2 * margin) * scale;
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    card.style.transformOrigin = '0 0';
    card.style.transform = 'scale(' + scale + ')';
    card.style.left = card.style.top = margin * scale + 'px';
    const x =
      right >= w - 0.5
        ? panel.right + gap
        : left >= w - 0.5
          ? panel.left - gap - w
          : a.left + a.width / 2 > innerWidth / 2
            ? 6
            : innerWidth - w - 6;
    const y = a.top + (a.height - h) / 2;
    tip.style.left = Math.max(6, Math.min(innerWidth - 6 - w, x)) + 'px';
    tip.style.top = Math.max(6, Math.min(innerHeight - 6 - h, y)) + 'px';
    return true;
  };
}
