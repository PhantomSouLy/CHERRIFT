/* PC Crystal Settings: native controls and their handlers retain ownership.
   The presentation adds artwork, navigation semantics and automatic-save feedback. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_SETTINGS) return;
  const q = (s, r = document) => r?.querySelector(s);
  const qa = (s, r = document) => Array.from(r?.querySelectorAll(s) || []);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (innerWidth >= 821 && !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const fromPause = () => window.UI?.game?.mode === 'paused' &&
    (document.body.classList.contains('settings-from-pause') || document.body.classList.contains('ingame-settings-open'));
  const allowedTab = name => name !== 'theme' && !(name === 'account' && fromPause());
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const reduced = () => !!window.UI?.save?.settings?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visible = n => !!n && !n.hidden && !n.classList.contains('hidden') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
  const text = (n, value) => { if (n && n.textContent !== String(value)) n.textContent = value; };
  const state = { started: false, active: false, queued: false, changing: false, originalTab: '', lastTab: 'audio', shown: '', exit: 0, hover: 0, move: null, attrs: new Map(), scrolls: new Map() };
  const animations = new Set();
  const titles = {
    general: ['ÁLTALÁNOS', 'GENERAL'], audio: ['HANG', 'AUDIO'], display: ['MEGJELENÍTÉS', 'DISPLAY'],
    controls: ['IRÁNYÍTÁS', 'CONTROLS'], theme: ['MENÜTÉMA', 'THEME'], account: ['FIÓK', 'ACCOUNT']
  };
  function make(tag, cls, parent) { const n = document.createElement(tag); n.className = cls; n.dataset.csOwned = ''; n.dataset.i18nIgnore = 'true'; parent.append(n); return n; }
  function attr(n, key, value) {
    if (!n) return;
    if (!state.attrs.has(n)) state.attrs.set(n, new Map());
    const originals = state.attrs.get(n); if (!originals.has(key)) originals.set(key, n.getAttribute(key));
    if (n.getAttribute(key) !== value) n.setAttribute(key, value);
  }
  function animate(n, frames, duration = 260) {
    if (!n || reduced()) return;
    const a = n.animate?.(frames, { duration, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (a) { animations.add(a); a.finished?.catch(() => {}).finally(() => animations.delete(a)); }
  }
  function restore() {
    state.exit = 0;
    animations.forEach(a => a.cancel()); animations.clear();
    state.changing = true;
    if (state.move) { const { node, marker } = state.move; if (marker.isConnected && node.isConnected) marker.replaceWith(node); else marker.remove(); state.move = null; }
    const root = q('#settings');
    if (state.originalTab) q(`[data-v060-settings="${state.originalTab}"]`, root)?.click();
    qa('[data-cs-owned]', root).forEach(n => n.remove());
    for (const [n, values] of state.attrs) for (const [key, value] of values) { if (value === null) n.removeAttribute(key); else n.setAttribute(key, value); }
    state.attrs.clear();
    for (const [n, top] of state.scrolls) if (n.isConnected) n.scrollTop = top;
    state.scrolls.clear(); document.body.classList.remove('crystal-settings');
    state.changing = false; state.active = false; state.originalTab = ''; state.shown = '';
  }
  function chrome(root) {
    let bar = q('.cs-chrome', root);
    if (!bar) {
      bar = make('header', 'cs-chrome', root);
      bar.innerHTML = '<img class="cs-logo" src="assets/ui/cherrift_logo.png" alt="CHERRIFT"><div class="cs-heading"><h1>SETTINGS</h1></div><button type="button" class="cs-back" data-cs-back hidden></button>';
      const scenery = make('div', 'cs-scenery', root); scenery.setAttribute('aria-hidden', 'true');
      const ornament = make('div', 'cs-ornament', root); ornament.setAttribute('aria-hidden', 'true');
    }
    const paused = document.body.classList.contains('settings-from-pause') && window.UI?.game?.mode === 'paused';
    text(q('.cs-back', bar), paused ? copy('‹ SZÜNET MENÜ', '‹ PAUSE MENU') : copy('‹ FŐMENÜ', '‹ LOBBY'));
    // Keep pause settings focused on the run; account/resource shortcuts belong to the lobby.
    const source = paused ? null : q('#crystalDesktopMenu>.crystal-topbar');
    if (!source) { q('.crystal-topbar', bar)?.remove(); delete bar.dataset.header; }
    else if (bar.dataset.header !== source.innerHTML) {
      const focused = q('.crystal-topbar :focus', bar), key = focused?.dataset.crystalRoute || focused?.dataset.crystalTool;
      q('.crystal-topbar', bar)?.remove(); const clone = source.cloneNode(true); qa('[id]', clone).forEach(n => n.removeAttribute('id')); bar.append(clone); bar.dataset.header = source.innerHTML;
      if (key) q(`[data-crystal-route="${key}"],[data-crystal-tool="${key}"]`, clone)?.focus({ preventScroll: true });
    }
    let footer = q('.cs-footer', root);
    if (!footer) { footer = make('footer', 'cs-footer', root); footer.innerHTML = '<p><span aria-hidden="true">✦</span><b></b><small></small></p><button type="button" data-cs-back class="cs-return"></button><button type="button" data-cs-back class="cs-done"></button><button type="button" data-cs-resume class="cs-done cs-resume"></button>'; }
    text(q('.cs-footer p b', root), copy('AUTOMATIKUS MENTÉS', 'AUTOMATIC SAVE'));
    text(q('.cs-footer p small', root), copy('A módosítások azonnal érvényesek.', 'Changes take effect immediately.'));
    text(q('.cs-footer .cs-return', root), copy('VISSZA', 'BACK'));
    text(q('.cs-footer .cs-done', root), copy('KÉSZ', 'DONE'));
    const resume = q('[data-cs-resume]', footer); resume.hidden = !paused; text(resume, copy('FOLYTATÁS', 'RESUME'));
  }
  function decorate(root) {
    const tabs = q('.settings-tabs-v060', root), pages = qa('[data-v060-settings-page]', root);
    attr(tabs, 'role', 'tablist'); attr(tabs, 'aria-orientation', 'vertical');
    let active = q('[data-v060-settings].active', tabs)?.dataset.v060Settings;
    if (active && !allowedTab(active)) {
      q('[data-v060-settings="general"]', tabs)?.click();
      active = q('[data-v060-settings].active', tabs)?.dataset.v060Settings;
    }
    for (const button of qa('[data-v060-settings]', tabs)) {
      const name = button.dataset.v060Settings, page = pages.find(n => n.dataset.v060SettingsPage === name);
      if (!page) continue;
      attr(button, 'role', 'tab'); attr(button, 'aria-selected', String(name === active));
      if (!button.id) attr(button, 'id', `crystalSettingsTab-${name}`);
      if (!page.id) attr(page, 'id', `crystalSettingsPage-${name}`);
      attr(button, 'aria-controls', page.id); attr(page, 'role', 'tabpanel'); attr(page, 'aria-labelledby', button.id);
      if (!state.scrolls.has(page)) state.scrolls.set(page, page.scrollTop);
      let label = q('.cs-tab-label', button);
      if (!label) label = make('span', 'cs-tab-label', button);
      const pair = titles[name]; text(label, pair ? copy(...pair) : q('b', button)?.textContent || name);
    }
    // Move the original control, not a clone. Its native change listener survives.
    const combat = q('#combatSoundsV085', root)?.closest('.setting-line-v060'), audio = q('[data-v060-settings-page="audio"]', root);
    if (combat && audio && !state.move) { const marker = document.createComment('PC audio row origin'); combat.before(marker); audio.append(combat); state.move = { node: combat, marker }; }
    for (const range of qa('input[type=range]', root)) {
      const row = range.closest('.setting-line-v060'); if (!row) continue;
      let value = q('.cs-range-value', row); if (!value) value = make('output', 'cs-range-value', row);
      if (range.id) value.htmlFor = range.id;
      text(value, `${range.value}%`);
      const min=Number(range.min||0),max=Number(range.max||100),pct=Math.max(0,Math.min(100,(Number(range.value)-min)/Math.max(1,max-min)*100));
      const fill=pct.toFixed(2)+'%';
      if(range.style.getPropertyValue('--cs-range-percent')!==fill){attr(range,'style',range.getAttribute('style')||'');range.style.setProperty('--cs-range-percent',fill);}
      if (range.disabled) { let badge = q('.cs-soon', row); if (!badge) badge = make('small', 'cs-soon', row); text(badge, copy('HAMAROSAN', 'COMING SOON')); }
    }
    // The native zoom uses numeric saves (1 / 1.1) and formatted option values
    // (1.00 / 1.10). Show its current label without changing the select or save.
    const zoom = q('#viewZoom', root), zoomRow = zoom?.closest('.setting-line-v060');
    if (zoomRow) {
      let label = q('.cs-current-zoom', zoomRow); if (!label) { label = make('span', 'cs-current-zoom', zoomRow); label.setAttribute('aria-hidden', 'true'); }
      const option = Array.from(zoom.options).find(n => Number(n.value) === Number(window.UI?.save?.settings?.viewZoom));
      label.hidden = !!zoom.value || !option; text(label, option?.textContent || '');
    }
    if (active && active !== state.shown) {
      const page = pages.find(n => n.dataset.v060SettingsPage === active);
      animate(page, [{ opacity: .25, transform: 'translate3d(20px,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }]);
      state.shown = active; state.lastTab = active;
    }
  }
  function sync() {
    if (state.changing) return;
    const root = q('#settings');
    if (!desktop() || !visible(root)) { if (state.active) restore(); return; }
    if (!q('#settingsShellV060', root)) return;
    if (!state.active) {
      state.originalTab = q('[data-v060-settings].active', root)?.dataset.v060Settings || 'general';
      if(window.CHERRIFT_LAYOUT?.isPhone)state.lastTab=state.originalTab;
      for (const n of qa('[data-v060-settings],[data-v060-settings-page]', root)) attr(n, 'class', n.getAttribute('class') || '');
      state.active = true;
      const nextTab = allowedTab(state.lastTab) ? state.lastTab : 'general';
      state.changing = true; q(`[data-v060-settings="${nextTab}"]`, root)?.click(); state.changing = false;
    }
    if(!document.body.classList.contains('crystal-settings'))document.body.classList.add('crystal-settings'); chrome(root); decorate(root);
  }
  function schedule(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return; if (state.queued || state.changing) return; state.queued = true; queueMicrotask(() => { state.queued = false; if (!window.document?.body) return; sync(); }); }
  function back(resume = false) {
    if (state.exit || !state.active) return;
    const root = q('#settings'), paused = document.body.classList.contains('settings-from-pause') && window.UI?.game?.mode === 'paused';
    if (resume) { if (paused) q('#settingsResumeAction', root)?.click(); sync(); return; }
    if (!desktop() || !visible(root)) return;
    state.exit=1;try { q('#settingsBackAction', root)?.click(); sync(); window.CHERRIFT_DESKTOP_MENU?.sync?.(); } finally { state.exit=0; }
  }
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;
    // Android has its own presentation; no PC-only DOM observer on phones.
    if (document.documentElement.classList.contains('android-lobby-device')) return;
    
    const app = q('#app');
    if (state.started || !app) return; state.started = true;
    let root = q('#settings');
    const observer = new MutationObserver(records => {
      const current = q('#settings');
      if (current !== root) { root = current; bindObserver(); schedule(); return; }
      if (!state.changing && records.some(r =>
        (r.target === app && r.type === 'attributes') ||
        (root?.contains(r.target) && !r.target.closest?.('[data-cs-owned]'))
      )) {
        if (state.active || (root && !root.hidden && !root.classList.contains('hidden'))) schedule();
      }
    });
    function bindObserver() {
      observer.disconnect();
      // App direct children only: detect replacement, not changes in other menus.
      observer.observe(app, {childList:true, attributes:true, attributeFilter:['class']});
      if(root) observer.observe(root, {subtree:true, childList:true, attributes:true, attributeFilter:['class','disabled','hidden']});
    }
    bindObserver(); sync();
  }
  document.addEventListener('click', event => {
    if (!state.active || !desktop() || state.changing) return;
    const b = event.target.closest('button'); if (!b || b.disabled) return;
    if (b.matches('[data-v060-settings]') && !allowedTab(b.dataset.v060Settings)) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    if (b.hasAttribute('data-cs-back')) back();
    else if (b.hasAttribute('data-cs-resume')) back(true);
    else if (b.closest('.cs-chrome')) {
      if (b.dataset.crystalRoute) window.UI?.open?.(b.dataset.crystalRoute);
      else if (b.dataset.crystalTool) window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);
      else if (b.hasAttribute('data-crystal-energy')) window.CHERRIFT_PREBETA?.showEnergyModal?.();
    }
  }, true);
  for (const type of ['input', 'change']) document.addEventListener(type, event => { if (state.active && event.target.closest('#settings')) schedule(); }, { passive: true });
  document.addEventListener('keydown', event => {
    if (!state.active || !desktop() || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (qa('[role=dialog][aria-modal=true],dialog[open],.v082-modal,.prebeta-frame-modal,.bf-modal:not(.hidden),.auth-modal-v064:not(.hidden)').some(visible)) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); back(); return; }
    const b = event.target.closest('[data-v060-settings]'); if (!b) return;
    const buttons = qa('[data-v060-settings]', q('#settings')).filter(n => allowedTab(n.dataset.v060Settings) && !n.disabled && !n.hidden); let index = buttons.indexOf(b);
    if (!buttons.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') index++; else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') index--; else if (event.key === 'Home') index = 0; else if (event.key === 'End') index = buttons.length - 1; else return;
    event.preventDefault(); const next = buttons[(index + buttons.length) % buttons.length]; next.focus({ preventScroll: true }); next.click(); sync();
  }, true);
  document.addEventListener('pointerover', event => {
    if (!state.active || !desktop()) return; const b = event.target.closest('#settings button');
    if (b && !b.disabled && !b.contains(event.relatedTarget) && performance.now() - state.hover > 110) { state.hover = performance.now(); if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.(); }
  }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  for (const e of ['cherrift:savechange', 'cherrift:languagechange']) window.addEventListener(e, schedule);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready', start, { once: true });
  window.CHERRIFT_DESKTOP_SETTINGS = Object.freeze({ sync, isDesktop: desktop });
})();
