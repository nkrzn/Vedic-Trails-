// Dropdown menus in the Vedic Trails design. The browser draws its own list for a
// <select> and CSS cannot restyle it, so each select keeps its value but hides, and
// this button and list stand in for it. Without JavaScript the plain select still works.
(function () {
  if (window.vtMenus) return;
  const css = document.createElement('style');
  css.textContent = `
.vt-select { position: relative; width: 100%; }
.vt-select > select { display: none !important; }
.vt-select-btn { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; text-align: left; cursor: pointer;
  background: rgba(255,255,255,0.7); border: 1px solid rgba(184,148,85,0.35); border-radius: 3px; padding: 0.8rem 1rem;
  font-family: 'Cormorant Garamond', serif; font-size: 1.05rem; line-height: normal; color: #1C2845; font-variant-numeric: lining-nums; transition: border-color 0.3s ease, background 0.3s ease; }
.vt-select-btn:hover, .vt-select.open .vt-select-btn { border-color: #B89455; }
.vt-select-btn:focus { outline: none; }
.vt-select-btn:focus-visible { border-color: #B89455; box-shadow: 0 0 0 2px rgba(184,148,85,0.3); }
.vt-select-btn.empty { color: rgba(28,40,69,0.6); }
.vt-select-btn svg { flex: none; transition: transform 0.25s ease; }
.vt-select.open .vt-select-btn svg { transform: rotate(180deg); }
.vt-select-list { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 30; display: none; margin: 0; padding: 0.4rem 0; list-style: none; max-height: 264px; overflow-y: auto; overscroll-behavior: contain;
  background: #FFFCF5; border: 1px solid rgba(184,148,85,0.45); border-radius: 3px; box-shadow: 0 18px 40px -12px rgba(15,24,50,0.28);
  scrollbar-width: thin; scrollbar-color: rgba(184,148,85,0.55) transparent; }
.vt-select-list::-webkit-scrollbar { width: 6px; }
.vt-select-list::-webkit-scrollbar-thumb { background: rgba(184,148,85,0.45); border-radius: 3px; }
.vt-select.open .vt-select-list { display: block; }
.vt-select.up .vt-select-list { top: auto; bottom: calc(100% + 6px); }
.vt-select-list li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin: 0; padding: 0.55rem 1rem; cursor: pointer; white-space: nowrap;
  font-family: 'Cormorant Garamond', serif; font-size: 1.08rem; line-height: 1.3; color: #1C2845; font-variant-numeric: lining-nums; }
.vt-select-list li[hidden] { display: none; }
.vt-select-list li.at { background: rgba(184,148,85,0.16); }
.vt-select-list li[aria-selected="true"] { font-weight: 600; }
.vt-select-list li[aria-selected="true"]::after { content: ''; flex: none; width: 6px; height: 6px; transform: rotate(45deg); background: #B89455; }
.vt-select.small { width: auto; display: inline-block; }
.vt-select.small .vt-select-btn { background: transparent; padding: 0.3rem 0.7rem; font-size: 0.95rem; gap: 0.6rem; white-space: nowrap; }
.vt-select.small .vt-select-list { left: auto; right: 0; min-width: 100%; }
.vt-select.small .vt-select-list li { font-size: 1rem; }
@media (pointer: coarse) { .vt-select-list li { padding: 0.75rem 1rem; } }
@media (prefers-reduced-motion: reduce) { .vt-select-btn, .vt-select-btn svg { transition: none; } }
.booking-dialog { overflow-x: hidden; }`;
  document.head.appendChild(css);

  let n = 0, openMenu = null;
  function build(sel, small) {
    if (sel.closest('.vt-select')) return;
    const id = 'vt-select-' + (++n), box = document.createElement('div');
    box.className = 'vt-select' + (small ? ' small' : '');
    sel.before(box); box.append(sel);
    const btn = document.createElement('button'), list = document.createElement('ul'), text = document.createElement('span');
    btn.type = 'button'; btn.className = 'vt-select-btn'; btn.id = id + '-btn';
    btn.append(text);
    btn.insertAdjacentHTML('beforeend', '<svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" stroke="#B89455" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>');
    list.className = 'vt-select-list'; list.id = id; list.setAttribute('role', 'listbox'); list.tabIndex = -1;
    btn.setAttribute('role', 'combobox'); btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
    const label = box.parentElement.querySelector(':scope > label');
    const name = label ? label.textContent.trim() : sel.getAttribute('aria-label') || 'Sort by';
    list.setAttribute('aria-label', name);
    box.append(btn, list);
    const opts = [...sel.options], items = opts.map((o, i) => {
      const li = document.createElement('li');
      li.id = id + '-' + i; li.textContent = o.textContent; li.setAttribute('role', 'option'); li.hidden = !o.value;
      li.addEventListener('mousemove', () => at(i, true));
      li.addEventListener('click', () => { pick(i); close(); btn.focus(); });
      list.append(li); return li;
    });
    const first = opts[0].value ? 0 : 1;   // a "Select month" prompt is not a choice
    let cur = first, typed = '', timer;
    function show() {
      const i = sel.selectedIndex;
      text.textContent = opts[i].textContent;
      btn.classList.toggle('empty', !sel.value);
      btn.setAttribute('aria-label', name + ': ' + opts[i].textContent);
      items.forEach((li, k) => li.setAttribute('aria-selected', k === i));
    }
    function at(i, quiet) {
      cur = Math.max(first, Math.min(items.length - 1, i));
      items.forEach((li, k) => li.classList.toggle('at', k === cur));
      btn.setAttribute('aria-activedescendant', items[cur].id);
      if (!quiet) list.scrollTop = items[cur].offsetTop - list.clientHeight / 2 + items[cur].offsetHeight / 2;
    }
    function pick(i) {
      if (i !== sel.selectedIndex) {
        sel.selectedIndex = i;
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      show();
    }
    function open() {
      if (openMenu) openMenu();
      box.classList.remove('up'); box.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect(), h = list.offsetHeight + 12;
      box.classList.toggle('up', innerHeight - r.bottom < h && r.top > h);
      at(sel.selectedIndex); openMenu = close;
    }
    function close() {
      box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant');
      if (openMenu === close) openMenu = null;
    }
    btn.addEventListener('click', () => box.classList.contains('open') ? close() : open());
    btn.addEventListener('keydown', e => {
      const on = box.classList.contains('open'), k = e.key;
      if (k === 'Escape' && on) { e.preventDefault(); e.stopPropagation(); close(); }   // closes the menu, not the form
      else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); on ? at(cur + (k === 'ArrowDown' ? 1 : -1)) : open(); }
      else if (on && (k === 'Home' || k === 'End')) { e.preventDefault(); at(k === 'Home' ? first : items.length - 1); }
      else if (on && (k === 'Enter' || (k === ' ' && !typed))) { e.preventDefault(); pick(cur); close(); }
      else if (k === 'Tab' && on) close();
      else if (k.length === 1 && /\S/.test(k) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault(); if (!on) open();
        clearTimeout(timer); timer = setTimeout(() => { typed = ''; }, 700);
        typed += k.toLowerCase();
        const hit = opts.findIndex(o => o.value && o.textContent.toLowerCase().startsWith(typed));
        if (hit >= 0) at(hit);
      }
    });
    if (label) label.addEventListener('click', () => btn.focus());
    sel.addEventListener('change', show);
    show();
  }
  document.addEventListener('pointerdown', e => { if (openMenu && !e.target.closest('.vt-select.open')) openMenu(); });
  window.vtMenus = () => {
    document.querySelectorAll('.booking-field select').forEach(s => build(s));
    document.querySelectorAll('select.sort-sel').forEach(s => build(s, true));
  };
  window.vtMenus();
})();
