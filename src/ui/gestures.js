export function panelSize(width, height, maxWidth = Infinity, maxHeight = Infinity) {
  return {
    menuWidth: Math.max(340, Math.min(Math.round(width), maxWidth)),
    menuHeight: Math.max(240, Math.min(Math.round(height), maxHeight)),
  };
}

export function beginResize(win, frame, apply) {
  const viewport = win.ownerDocument.defaultView;
  const width = win.offsetWidth, height = win.offsetHeight;
  const maxWidth = viewport.innerWidth - win.offsetLeft - 6, maxHeight = viewport.innerHeight - win.offsetTop - 6;
  let dx = 0, dy = 0, pending = null;
  const size = (x, y) => panelSize(width + x, height + y, maxWidth, maxHeight);
  function paint() {
    pending = null;
    apply(size(dx, dy), false);
  }
  return {
    move(x, y) {
      dx = x;
      dy = y;
      if (pending === null) pending = frame(paint);
    },
    finish(x = dx, y = dy) {
      if (pending !== null) viewport.cancelAnimationFrame(pending);
      apply(size(x, y), true);
    },
  };
}

// Use the game frame's local CSS coordinates. The outer phone shell already
// rotates and scales them. The game's window-level touchmove listener cannot
// see scroll containers inside a shadow root and cancels their native scroll.
export function bindTouch({ root, aux, hack, win, orb, move, place, grip, resize }) {
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const frame = hack._raf || window.requestAnimationFrame.bind(window);
  let state = null,
    animation = 0,
    noClick = null;
  const stopGlide = () => {
    if (animation) cancelAnimationFrame(animation);
    animation = 0;
  };
  function scroll(el, step) {
    const start = el.scrollTop;
    el.scrollTop = clamp(start + step, 0, Math.max(0, el.scrollHeight - el.clientHeight));
    return el.scrollTop - start;
  }
  function glide(el, speed) {
    if (!el || Math.abs(speed) < 0.16 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let time = performance.now(),
      v = clamp(speed, -2.4, 2.4),
      rem = 0;
    const tick = now => {
      animation = 0;
      if (!el.isConnected || !el.clientHeight || root.host.hidden) return;
      const dt = clamp(now - time, 1, 40);
      time = now;
      rem += v * dt;
      const d = Math.trunc(rem);
      rem -= d;
      if (d && !scroll(el, d)) return;
      v *= Math.exp(-dt / 165);
      if (Math.abs(v) > 0.045) animation = frame(tick);
    };
    animation = frame(tick);
  }
  function rangeValue(el, x) {
    const r = el.getBoundingClientRect(),
      pad = Math.min(10, r.width / 4);
    const ratio = clamp((x - r.left - pad) / (r.width - 2 * pad), 0, 1);
    const min = Number(el.min),
      step = Number(el.step) || 1;
    const old = el.value;
    el.value = String(min + Math.round((ratio * (Number(el.max) - min)) / step) * step);
    if (old !== el.value) el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const ignoreClick = g => {
    noClick = { until: performance.now() + 650, source: g.source, owner: g.owner };
  };
  function finish(e, cancel = false) {
    const g = state;
    if (!g || (e && g.id !== e.pointerId)) return;
    state = null;
    clearTimeout(g.hold);
    g.owner.classList.remove('touchMoving');
    g.help?.classList.remove('touchInspect');
    if (g.owner.hasPointerCapture?.(g.id)) g.owner.releasePointerCapture(g.id);
    if (g.resize && g.moved) {
      if (cancel) g.resize.finish();
      else g.resize.finish(e.clientX - g.startX, e.clientY - g.startY);
    }
    if (g.moved || g.preview || g.kind === 'range' || cancel) ignoreClick(g);
    if (cancel) {
      aux.hide();
      return;
    }
    if (g.kind === 'range') {
      rangeValue(g.owner, e.clientX);
      if (g.startValue !== g.owner.value) g.owner.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (g.kind === 'scroll' && g.moved && performance.now() - g.lastTime < 90) {
      glide(g.scroller, g.speed);
    } else if (g.kind === 'drag' && g.moved) place();
  }
  const reset = () => {
    stopGlide();
    finish(null, true);
  };
  function start(e) {
    stopGlide();
    const source = e.target;
    if (e.pointerType === 'mouse' && source !== grip) {
      noClick = null;
      return;
    }
    if (!e.isPrimary || state || e.button !== 0) return;
    noClick = null;
    if (source === grip) {
      state = {
        kind: 'resize', id: e.pointerId, source, owner: grip, startX: e.clientX, startY: e.clientY,
        resize: beginResize(win, frame, resize),
      };
      aux.hide();
      grip.setPointerCapture(e.pointerId);
      return;
    }
    if (!source.closest('#win,#mob-btn,.picker')) return;
    const range = source.closest('input[type=range]');
    const drag = source.closest('#mob-btn') || (!source.closest('button') && source.closest('#tb') ? win : null);
    const list = source.closest('#pickList,#cardList,#fxList,#owned');
    const outer = source.closest('.content');
    const owner = range || drag || list || outer || source;
    const help = source.closest('.act,input,select,#shieldSet') ? null : source.closest('[data-help]');
    const item = source.closest('.pickItem');
    const g = (state = {
      id: e.pointerId,
      source,
      owner,
      help,
      outer,
      list,
      kind: drag ? 'drag' : range ? 'range' : 'scroll',
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      speed: 0,
      left: owner.offsetLeft,
      top: owner.offsetTop,
      moved: false,
      preview: false,
    });
    aux.hide();
    if (range) {
      g.startValue = range.value;
      e.preventDefault();
      rangeValue(range, e.clientX);
      owner.setPointerCapture(e.pointerId);
    } else if (drag) {
      owner.setPointerCapture(e.pointerId);
    } else if (help || item) {
      g.hold = setTimeout(() => {
        if (state !== g || g.moved || !source.isConnected) return;
        g.preview = true;
        if (item) item.dispatchEvent(new Event('preview'));
        else {
          help.classList.add('touchInspect');
          aux.show(help);
        }
      }, 360);
    }
  }
  function update(e) {
    const g = state;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.startX,
      dy = e.clientY - g.startY;
    if (!g.moved) {
      if (dx * dx + dy * dy < (g.resize ? 9 : 49)) return;
      g.moved = true;
      clearTimeout(g.hold);
      if (!g.resize) aux.hide();
      g.help?.classList.remove('touchInspect');
      if (g.owner.isConnected && !g.owner.hasPointerCapture?.(g.id)) g.owner.setPointerCapture?.(g.id);
      if (g.kind === 'drag' || g.kind === 'resize') g.owner.classList.add('touchMoving');
      if (g.kind === 'scroll') {
        const a = g.list;
        const inside = a && (dy < 0 ? a.scrollTop + a.clientHeight < a.scrollHeight - 1 : a.scrollTop > 1);
        g.scroller = inside ? a : g.outer || a;
      }
    }
    if (e.cancelable) e.preventDefault();
    if (g.resize) g.resize.move(dx, dy);
    else if (g.kind === 'range') rangeValue(g.owner, e.clientX);
    else if (g.kind === 'drag') {
      move(
        g.owner,
        clamp(g.left + dx, 5, innerWidth - g.owner.offsetWidth - 5),
        clamp(g.top + dy, 5, innerHeight - g.owner.offsetHeight - 5),
      );
    } else if (g.scroller) {
      const now = performance.now(),
        dt = Math.max(5, now - g.lastTime);
      const delta = scroll(g.scroller, g.lastY - e.clientY);
      g.speed = dt > 100 ? 0 : 0.4 * g.speed + (0.6 * delta) / dt;
      g.lastY = e.clientY;
      g.lastTime = now;
    }
  }
  grip.addEventListener('keydown', e => {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (!dx && !dy) return;
    e.preventDefault();
    if (!state) beginResize(win, frame, resize).finish(dx * 10, dy * 10);
  });
  root.addEventListener('pointerdown', start, { capture: true, passive: false });
  root.addEventListener('pointermove', update, { capture: true, passive: false });
  root.addEventListener('pointerup', e => finish(e), true);
  root.addEventListener('pointercancel', e => finish(e, true), true);
  root.addEventListener(
    'lostpointercapture',
    e => {
      if (state?.owner === e.target) finish(e, true);
    },
    true,
  );
  root.addEventListener(
    'contextmenu',
    e => {
      if (!e.target.closest('input:not([type=range]),textarea')) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  root.addEventListener(
    'click',
    e => {
      if (!noClick || !e.detail || performance.now() > noClick.until) return;
      const path = e.composedPath();
      if (!path.includes(noClick.owner) && !path.includes(noClick.source)) return;
      noClick = null;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true,
  );
  for (const ev of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'touchstart',
    'touchmove',
    'touchend',
    'touchcancel',
  ]) {
    root.addEventListener(
      ev,
      e => {
        if (e.pointerType !== 'mouse') e.stopPropagation();
      },
      { passive: true },
    );
  }
  root.addEventListener(
    'touchstart',
    e => {
      if (state?.kind === 'range' && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  document.addEventListener('visibilitychange', reset);
  return reset;
}
