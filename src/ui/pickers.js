import { msg, plural } from '../lang/index.js';
import art from './pick-art.json' with { type: 'json' };

export function pickers(root, aux) {
  const host = root.host;
  const labels = {
    'relic-sel': 'ui.relics',
    'boss-sel': 'ui.boss',
    target: 'ui.target',
    saveKey: 'ui.local_saves',
  };
  const create = (tag, cls, text) => {
    const x = document.createElement(tag);
    x.className = cls;
    if (text != null) x.textContent = text;
    return x;
  };

  const pop = create('section', 'picker');
  pop.hidden = true;
  pop.innerHTML =
    '<div class="pickHead"><b></b><small></small></div><input class="find" type="text" autocomplete="off" spellcheck="false"><div id="pickList" role="listbox" tabindex="-1"></div><div class="pickDesc"></div>';
  root.appendChild(pop);
  const title = pop.querySelector('b'),
    count = pop.querySelector('small'),
    list = pop.querySelector('#pickList'),
    find = pop.querySelector('input'),
    desc = pop.lastElementChild;
  let active,
    focusIndex = -1,
    rows = [],
    transition;
  function paint(node, select, option) {
    const type = select.id,
      value = option?.value;
    node.replaceChildren();
    const src = art[type]?.[value];
    if (src) {
      const img = create('img', 'pickIcon');
      img.src = src;
      img.alt = '';
      img.draggable = false;
      node.append(img);
    } else if (type === 'target' || type === 'saveKey') {
      const symbol = create('span', 'pickGlyph');
      symbol.innerHTML =
        type === 'target'
          ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>'
          : '<svg viewBox="0 0 24 24"><path d="M4 3h12l5 5v13H3V3z M7 3v6h9V3 M7 21v-8h10v8"/></svg>';
      node.append(symbol);
    }
    const label = option?.textContent || msg('ui.no_options');
    const parts = type === 'boss-sel' ? label.split(' · ') : [label];
    if (parts.length > 1 && node.tagName === 'BUTTON')
      node.append(create('small', 'pickBadge', parts.slice(0, -1).join(' · ')));
    node.append(create('span', 'pickText', parts.at(-1)));
  }
  function position() {
    const a = active.button.getBoundingClientRect(),
      up = a.top - 15,
      down = innerHeight - a.bottom - 15;
    const flip = down < Math.min(365, active.select.options.length * 40 + 54) && up > down;
    const width = Math.min(innerWidth - 16, Math.max(a.width, active.select.id === 'relic-sel' ? 322 : 265));
    Object.assign(pop.style, {
      width: width + 'px',
      left: Math.max(8, Math.min(innerWidth - 8 - width, a.left)) + 'px',
      maxHeight: Math.max(90, Math.min(366, flip ? up : down)) + 'px',
      top: flip ? 'auto' : a.bottom + 6 + 'px',
      bottom: flip ? innerHeight - a.top + 6 + 'px' : 'auto',
      transformOrigin: flip ? 'center bottom' : 'center top',
    });
    pop.classList.toggle('above', flip);
  }
  function highlight(i, scroll) {
    if (rows[focusIndex]) rows[focusIndex].classList.remove('lit');
    focusIndex = i;
    const r = rows[i];
    if (!r) {
      desc.textContent = '';
      list.removeAttribute('aria-activedescendant');
      find.removeAttribute('aria-activedescendant');
      return;
    }
    r.classList.add('lit');
    for (const n of [find, list]) n.setAttribute('aria-activedescendant', r.id);
    if (active.select.id === 'relic-sel') desc.textContent = r.dataset.description || '';
    if (scroll) {
      const b = r.getBoundingClientRect(),
        v = list.getBoundingClientRect();
      if (b.top < v.top + 3) list.scrollTop += b.top - v.top - 3;
      else if (b.bottom > v.bottom - 3) list.scrollTop += b.bottom - v.bottom + 3;
    }
  }
  function render() {
    const { select } = active,
      q = find.value.toLowerCase().trim();
    list.replaceChildren();
    rows = [];
    focusIndex = -1;
    let lastGroup;
    for (const o of select.options) {
      const group = o.parentElement.tagName === 'OPTGROUP' ? o.parentElement : null;
      if (
        o.disabled ||
        group?.disabled ||
        !(o.textContent + ' ' + (group?.label || '') + ' ' + o.value).toLowerCase().includes(q)
      )
        continue;
      if (group && group !== lastGroup) {
        lastGroup = group;
        list.append(create('div', 'pickGroup', group.label));
      }
      const node = create('div', 'pickItem'),
        idx = rows.length;
      node.id = 'pick-opt-' + idx;
      node.dataset.value = o.value;
      if (o.dataset.description) node.dataset.description = o.dataset.description;
      node.setAttribute('role', 'option');
      node.setAttribute('aria-selected', String(o.selected));
      paint(node, select, o);
      node.append(create('span', 'pickMark', o.selected ? '✓' : ''));
      node.onpointerenter = e => {
        if (e.pointerType !== 'touch') highlight(idx, false);
      };
      node.addEventListener('preview', () => highlight(idx, false));
      node.onclick = () => choose(idx);
      rows.push(node);
      list.append(node);
    }
    count.textContent = plural('ui.picker.count', rows.length);
    if (!rows.length) list.append(create('div', 'noMatch', msg('ui.no_matches_found')));
    list.scrollTop = 0;
    const idx = rows.findIndex(r => r.dataset.value === select.value);
    highlight(idx < 0 ? 0 : idx, true);
  }
  function close(focus = false, instant = false) {
    if (!active) {
      if (instant) {
        transition?.cancel();
        pop.hidden = true;
      }
      return;
    }
    const { button } = active;
    active = null;
    button.setAttribute('aria-expanded', 'false');
    pop.inert = true;
    if (focus) button.focus({ preventScroll: true });
    transition?.cancel();
    if (instant) pop.hidden = true;
    else {
      transition = pop.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(.96)' },
        ],
        { duration: 120, easing: 'ease-in' },
      );
      transition.onfinish = () => {
        if (!active) pop.hidden = true;
      };
    }
  }
  function choose(i) {
    if (!active || !rows[i]) return;
    const { select, refresh } = active;
    if (select.disabled) return close();
    select.value = rows[i].dataset.value;
    close(true);
    for (const ev of ['input', 'change']) select.dispatchEvent(new Event(ev, { bubbles: true }));
    refresh();
  }
  function open(h, viaKey) {
    const { select, button } = h;
    if (active === h) {
      close(true);
      return;
    }
    close(false, true);
    aux.hide();
    transition?.cancel();
    active = h;
    pop.hidden = false;
    pop.inert = false;
    button.setAttribute('aria-expanded', 'true');
    title.textContent = msg('ui.picker.select', { label: msg(labels[select.id]) });
    list.setAttribute('aria-label', title.textContent);
    desc.hidden = select.id !== 'relic-sel';
    find.hidden = select.options.length < 9;
    find.placeholder = msg('ui.picker.search', { label: msg(labels[select.id]) });
    find.setAttribute('aria-label', find.placeholder);
    find.value = '';
    position();
    render();
    highlight(focusIndex, true);
    (viaKey && !find.hidden ? find : list).focus({ preventScroll: true });
    transition = pop.animate(
      [
        { opacity: 0, transform: 'scale(.95) translateY(' + (pop.classList.contains('above') ? '6' : '-6') + 'px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 200, easing: 'cubic-bezier(.15,.83,.26,1)' },
    );
  }
  for (const [id, label] of Object.entries(labels)) {
    const select = root.getElementById(id);
    const button = create('button', 'pickTrigger');
    button.type = 'button';
    button.id = 'open-' + id;
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'pickList');
    if (select.dataset.help) button.dataset.help = select.dataset.help;
    select.hidden = true;
    select.tabIndex = -1;
    select.after(button);
    const refresh = () => {
      const option = select.options[select.selectedIndex];
      button.disabled = select.disabled || !option || !option.value;
      button.setAttribute('aria-label', msg(label) + ' ' + (option?.textContent || ''));
      paint(button, select, option);
      button.append(create('span', 'arrow'));
      if (active?.select === select) close(false, true);
    };
    const h = { select, button, refresh };
    new MutationObserver(refresh).observe(select, {
      childList: true,
      attributes: true,
      subtree: true,
      attributeFilter: ['disabled', 'selected', 'label'],
    });
    root.addEventListener('localechange', refresh);
    select.addEventListener('change', refresh);
    button.onclick = e => {
      e.stopPropagation();
      open(h, !e.detail);
    };
    button.onkeydown = e => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        open(h, true);
      }
    };
    refresh();
  }
  find.oninput = render;
  find.setAttribute('role', 'combobox');
  find.setAttribute('aria-controls', 'pickList');
  find.setAttribute('aria-expanded', 'true');
  pop.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key === 'Tab') {
      close(true);
      return;
    }
    if (e.key === 'Enter' || (e.key === ' ' && e.target === list)) {
      e.preventDefault();
      choose(focusIndex);
      return;
    }
    if (e.target === list && !find.hidden && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      find.focus();
      find.value = e.key;
      render();
      return;
    }
    const indexes = {
      ArrowDown: focusIndex + 1,
      ArrowUp: focusIndex - 1,
      Home: 0,
      End: rows.length - 1,
      PageDown: focusIndex + 5,
      PageUp: focusIndex - 5,
    };
    if (e.key in indexes) {
      e.preventDefault();
      highlight(Math.max(0, Math.min(rows.length - 1, indexes[e.key])), true);
    }
  });
  for (const ev of ['pointerdown', 'mousedown', 'click', 'wheel']) pop.addEventListener(ev, e => e.stopPropagation());
  document.addEventListener(
    'pointerdown',
    e => {
      if (active && !e.composedPath().includes(pop) && !e.composedPath().includes(active.button)) close();
    },
    true,
  );
  root.addEventListener(
    'scroll',
    e => {
      if (active && !pop.contains(e.target)) close(false, true);
    },
    true,
  );
  window.addEventListener('resize', () => close(false, true));
  window.addEventListener('blur', () => close(false, true));
  return () => close(false, true);
}
