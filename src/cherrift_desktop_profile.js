/* Crystal Identity: PC presentation over the native Profile panel.
   Identity, statistics, titles, frames and account operations retain their owners. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_PROFILE) return;
  const localPreview = Boolean(window.CHERRIFT_PREVIEW && location.hostname === '127.0.0.1');
  const q = (s, r = document) => r?.querySelector(s);
  const qa = (s, r = document) => Array.from(r?.querySelectorAll(s) || []);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (innerWidth >= 821 && !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const reduced = () => !!window.UI?.save?.settings?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visible = n => !!n && !n.hidden && !n.classList.contains('hidden') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
  const text = (n, value) => { if (n && n.textContent !== String(value)) n.textContent = value; };
  const state = { started: false, active: false, queued: false, exit: 0, hover: 0, attrs: new Map(), modal: null, returnFocus: '', painted: null, banner: null };
  const animations = new Set();
  function make(tag, cls, parent) { const n = document.createElement(tag); n.className = cls; n.dataset.cpOwned = ''; n.dataset.i18nIgnore = 'true'; parent.append(n); return n; }
  function attr(n, key, value) {
    if (!n) return;
    if (!state.attrs.has(n)) state.attrs.set(n, new Map());
    const before = state.attrs.get(n); if (!before.has(key)) before.set(key, n.getAttribute(key));
    if (value === null) n.removeAttribute(key); else if (n.getAttribute(key) !== value) n.setAttribute(key, value);
  }
  function animate(n, frames, duration = 280) {
    if (!n || reduced()) return;
    const a = n.animate?.(frames, { duration, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (a) { animations.add(a); a.finished?.catch(() => {}).finally(() => animations.delete(a)); }
  }
  function restore() {
    state.exit = 0; animations.forEach(a => a.cancel()); animations.clear();
    qa('[data-cp-owned]').forEach(n => n.remove());
    for (const [n, values] of state.attrs) for (const [key, value] of values) { if (value === null) n.removeAttribute(key); else n.setAttribute(key, value); }
    state.attrs.clear(); state.active = false; state.modal = null; state.painted = null; state.banner = null;
    document.body.classList.remove('crystal-profile', 'cp-local');
  }
  function chrome(root) {
    let bar = q('.cp-chrome', root);
    if (!bar) {
      const scene = make('div', 'cp-landscape', root); scene.setAttribute('aria-hidden', 'true');
      const ornament = make('div', 'cp-room', root); ornament.setAttribute('aria-hidden', 'true');
      const banner = make('div', 'cp-banner', localPreview ? q('.profile-hero-bf', root) : root);
      banner.setAttribute('aria-hidden', 'true');
      bar = make('header', 'cp-chrome', root);
      bar.innerHTML = '<img class="cp-logo" src="assets/ui/cherrift_logo.png" alt="CHERRIFT"><div class="cp-heading"><h1>PROFILE</h1></div>';
      const back = make('button', 'cp-back', localPreview ? root : bar);
      back.type = 'button'; back.dataset.cpAction = 'back';
    }
    text(q('.cp-back', root), copy('‹ Vissza', '‹ Back'));
    if (localPreview) text(q('h1', bar), copy('PROFIL', 'PROFILE'));
    let nav = q('.cp-navigation', root);
    if (!nav) { nav = make('nav', 'cp-navigation', root); nav.innerHTML = '<button type="button" aria-current="page" disabled></button><button type="button" data-cp-action="identity"></button><button type="button" data-cp-action="frames"></button><button type="button" data-cp-action="titles"></button><button type="button" data-cp-action="banner"></button><button type="button" data-cp-action="account"></button>'; }
    nav.setAttribute('aria-label', copy('Profilnézetek', 'Profile views'));
    text(q('[aria-current]', nav), copy('Profil', 'Profile')); text(q('[data-cp-action=titles]', nav), copy('Cím', 'Title')); text(q('[data-cp-action=frames]', nav), copy('Keret', 'Frame')); text(q('[data-cp-action=identity]', nav), copy('Név', 'Identity')); text(q('[data-cp-action=banner]', nav), 'Banner'); text(q('[data-cp-action=account]', nav), copy('Fiók','Account'));
    const theme=document.documentElement.dataset.cherriftTheme||window.UI?.save?.settings?.uiTheme||'default'; const banner=state.banner||(theme==='cozy_cherry'||theme==='summer_splash'?'light':'dark'); attr(root,'data-cp-banner',banner); q('[data-cp-action=banner]',nav).setAttribute('aria-label',copy('Alap banner váltása: ','Switch base banner: ')+banner);
    q('[data-cp-action=titles]', nav).disabled = !q('[data-profile-title-edit]', root);
    q('[data-cp-action=frames]', nav).disabled = typeof q('.profile-avatar-bf', root)?.onclick !== 'function';
    let ribbon = q('.cp-title-ribbon', root);
    if (!ribbon) { ribbon = make('button', 'cp-title-ribbon', localPreview ? q('.profile-info-bf', root) || root : root); ribbon.type = 'button'; ribbon.dataset.cpAction = 'titles'; }
    text(ribbon, q('.profile-title-row-bf>span', root)?.textContent || copy('Nincs aktív cím', 'No active title'));
    ribbon.disabled = !q('[data-profile-title-edit]', root);
    ribbon.setAttribute('aria-label', `${copy('Cím kiválasztása', 'Choose title')}: ${ribbon.textContent}`);
    const source = q('#crystalDesktopMenu>.crystal-topbar');
    if (source && bar.dataset.header !== source.innerHTML) {
      const focused = q('.crystal-topbar :focus', bar), key = focused?.dataset.crystalRoute || focused?.dataset.crystalTool;
      q('.crystal-topbar', bar)?.remove(); const clone = source.cloneNode(true); qa('[id]', clone).forEach(n => n.removeAttribute('id'));
      if (localPreview) {
        const profile = q('.crystal-profile', clone);
        const label = qa('b,small', profile).map(node => node.textContent.trim()).filter(Boolean).join(', ');
        if (label) profile.setAttribute('aria-label', label);
      }
      bar.append(clone); bar.dataset.header = source.innerHTML;
      if (key) q(`[data-crystal-route="${key}"],[data-crystal-tool="${key}"]`, clone)?.focus({ preventScroll: true });
    }
  }
  function details(root) {
    const nameRow = q('.profile-name-row-bf', root);
    if (nameRow && !q('.cp-edit-name', nameRow)) {
      const edit = make('button', 'cp-edit-name', nameRow);
      edit.type = 'button'; edit.dataset.cpAction = 'name'; edit.textContent = '✎';
      edit.setAttribute('aria-label', copy('Névváltás', 'Edit name'));
    }
    const avatar = q('.profile-avatar-bf', root);
    if (avatar && typeof avatar.onclick === 'function') {
      attr(avatar, 'role', 'button'); attr(avatar, 'tabindex', '0'); attr(avatar, 'aria-label', copy('Profilkeret kiválasztása', 'Choose profile frame'));
    }
    let xp = q('.cp-xp', root);
    if (!xp) { xp = make('section', 'cp-xp', localPreview ? q('.profile-info-bf', root) || root : root); xp.innerHTML = '<div><small></small><b></b></div><progress max="1" value="0"></progress>'; }
    const account = window.UI?.save?.account || {}, current = Math.max(0, Number(account.xp) || 0);
    const nativeNeed = Number(account.xpNext || window.CHERRIFT_BALANCE?.xpToNext?.(account.level));
    const valid = Number.isFinite(nativeNeed) && nativeNeed > 0; xp.hidden = !valid;
    if (valid) { text(q('small', xp), copy('KÖVETKEZŐ SZINT', 'NEXT LEVEL')); text(q('b', xp), `${Math.floor(current)} / ${Math.floor(nativeNeed)} XP`); const progress = q('progress', xp); progress.max = nativeNeed; progress.value = Math.min(current, nativeNeed); progress.setAttribute('aria-label', copy('Szintlépési haladás', 'Level progress')); }
    let actions = q('.cp-account', root);
    if (!actions) { actions = make('section', 'cp-account', root); actions.innerHTML = '<h2></h2><div><button type="button" data-cp-action="name"></button><button type="button" data-cp-action="redeem"></button><button type="button" data-cp-action="account"></button></div>'; }
    text(q('h2', actions), copy('FIÓK', 'ACCOUNT'));
    const statsButton = q('[data-cp-action=name]', actions);
    if (statsButton) statsButton.dataset.cpAction = 'stats';
    for (const [key, hu, en] of [['stats', 'STAT RÉSZLETEK', 'STAT DETAILS'], ['redeem', 'KÓDBEVÁLTÁS', 'REDEEM CODE'], ['account', 'FIÓK', 'ACCOUNT']]) text(q(`[data-cp-action="${key}"]`, actions), copy(hu, en));
    q('[data-cp-action=redeem]', actions).disabled = !q('#redeemBugfixModalV0941');
    const grid = q('.profile-stats-bf', root);
    if(grid){
      if (localPreview) {
        const heading = q('.cp-overview-heading', grid) || make('h2', 'cp-overview-heading', grid);
        text(heading, copy('Profilösszesítő', 'Profile overview'));
      }
      let skin= q('.cp-skins-row',grid);if(!skin){skin=make('button','cp-skins-row',grid);skin.type='button';skin.dataset.cpAction='skins';skin.innerHTML='<span></span><b></b>';}
      const catalogue=window.CHERRIFT_DATA?.skins||[],owned=window.UI?.save?.unlockedSkins;
      const count=Array.isArray(owned)?new Set(owned).size:null;
      text(q('span',skin),copy('Skinek','Skins'));text(q('b',skin),count===null?'—':catalogue.length?count+' / '+catalogue.length:count);
      if(state.painted!==grid){qa('.profile-stat-bf',grid).forEach((row,i)=>attr(row,'data-cp-metric',String(i)));state.painted=grid;}
    }
    let panel=q('.cp-combat',root);
    if(!panel){panel=make('section','cp-combat',root);panel.innerHTML='<h2></h2><div class="cp-combat-scroll"></div><button type="button" class="cp-detail-button" data-cp-action="stats"></button>';}
    text(q('h2',panel),copy('Játékos statok','Player Stats'));text(q('button',panel),copy('Összes stat és részletek','All stats & details'));
    const snapshot=statRows();paintRows(q('.cp-combat-scroll',panel),snapshot);
    if(state.modal?.classList.contains('cp-stats-modal'))paintRows(q('.cp-stat-list',state.modal),snapshot);
  }
  function statRows(){
    let s;try{s=window.CHERRIFT_V082?.profileStatSnapshot?.();}catch{return [];}if(!s)return [];
    return [['Combat Power','power',''],['ATK','damage',''],['HP','hp',''],['CRIT Rate','crit','%'],['CRIT DMG','critDamage','%'],['ATK SPD','attackSpeed','%'],['Move SPD','move',''],['DMG Reduction','reduction','%'],['Cooldown Reduction','cooldown','%'],['Pickup Range','pickup',''],['HP Regen','regen','']]
      .filter(([,key])=>typeof s[key]==='number'&&Number.isFinite(s[key])).map(([label,key,unit])=>[label,new Intl.NumberFormat(window.UI?.save?.settings?.language==='en'?'en-US':'hu-HU',{maximumFractionDigits:0}).format(Math.ceil(Number(s[key].toPrecision(12))))+unit]);
  }
  function paintRows(list,rows){
    if(!list)return;const sig=JSON.stringify(rows);if(list.dataset.signature===sig)return;list.dataset.signature=sig;list.replaceChildren();
    if(!rows.length){const p=document.createElement('p');p.textContent=copy('A részletes statisztikák jelenleg nem elérhetők.','Detailed stats are currently unavailable.');list.append(p);return;}
    for(const [label,value] of rows){const row=document.createElement('div');row.className='cp-stat-line';const name=document.createElement('span'),number=document.createElement('b');name.textContent=label;number.textContent=value;row.append(name,number);list.append(row);}
  }
  function openStats(root){
    if(!window.CHERRIFT_V082?.profileStatSnapshot){q('[data-profile-stats]',root)?.click();return;}
    let modal=q('.cp-stats-modal');if(!modal){modal=make('section','bf-modal cp-stats-modal',document.body);modal.innerHTML='<div class="bf-modal-card cp-stat-dialog"><button type="button" class="bf-x" data-cp-action="close-stats" aria-label="Close">×</button><h3></h3><div class="cp-stat-list"></div><p></p><button type="button" data-cp-action="native-stats"></button></div>';modal.addEventListener('click',e=>{if(e.target===modal){modal.classList.add('hidden');schedule();}});}
    text(q('h3',modal),copy('Statok és részletek','Stats & Details'));text(q('p',modal),copy('A játék jelenlegi becsült, felszereléssel számolt értékei.','Current estimated values including equipped gear.'));text(q('[data-cp-action=native-stats]',modal),copy('Bónuszok részletezése','Bonus breakdown'));paintRows(q('.cp-stat-list',modal),statRows());modal.classList.remove('hidden');modalState(root);
  }
  const modalNodes = () => qa('.bf-modal,.prebeta-frame-modal').filter(visible);
  const controls = modal => qa('button,input,select,textarea,a[href],[tabindex="0"]', modal).filter(n => visible(n) && !n.disabled);
  function modalState(root) {
    const modal = modalNodes().at(-1) || null;
    attr(root, 'inert', modal ? '' : null);
    if (modal) {
      attr(modal, 'role', 'dialog'); attr(modal, 'aria-modal', 'true'); attr(modal, 'tabindex', '-1');
      const heading = q('h2,h3', modal); if (heading) attr(modal, 'aria-label', heading.textContent);
      if (state.modal !== modal || !modal.contains(document.activeElement)) (controls(modal)[0] || modal).focus({ preventScroll: true });
    } else if (state.modal && state.returnFocus) (state.returnFocus === 'avatar' ? q('.profile-avatar-bf', root) : q(`[data-cp-action="${state.returnFocus}"]`, root))?.focus({ preventScroll: true });
    state.modal = modal;
  }
  function sync() {
    const root = q('#profileBugfixV0941');
    if (!desktop() || !visible(root)) { if (state.active) restore(); return; }
    if (!q('.profile-hero-bf', root)) return;
    state.active = true;
    if(!document.body.classList.contains('crystal-profile'))document.body.classList.add('crystal-profile');
    if(localPreview)document.body.classList.add('cp-local');
    chrome(root); details(root); modalState(root);
  }
  function schedule(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return; if (state.queued) return; state.queued = true; queueMicrotask(() => { state.queued = false; if(!window.document?.body)return; sync(); }); }
  function back() {
    if (state.exit || !state.active || modalNodes().length) return;
    const root = q('#profileBugfixV0941'); if (!desktop() || !visible(root)) return;
    state.exit=1;try { window.UI?.open?.('menu'); sync(); window.CHERRIFT_DESKTOP_MENU?.sync?.(); } finally { state.exit=0; }
  }
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;
    // Android has its own presentation; no PC-only DOM observer on phones.
    if (document.documentElement.classList.contains('android-lobby-device')) return;
    
    if (state.started || !q('#app')) return; state.started = true;
    new MutationObserver(records => { if (records.some(r => !r.target.closest?.('[data-cp-owned]') && (r.target === q('#app') || r.target.parentElement === q('#app') || r.target.closest?.('#profileBugfixV0941,.bf-modal,.prebeta-frame-modal') || (r.target === document.body && r.type === 'childList')))) schedule(); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled'] }); sync();
  }
  document.addEventListener('click', event => {
    if (!state.active || !desktop()) return;
    if (event.target.closest('#profileBugfixV0941 .profile-avatar-bf')) state.returnFocus = 'avatar';
    const b = event.target.closest('button'); if (!b || b.disabled) return;
    const root = q('#profileBugfixV0941'), action = b.dataset.cpAction;
    if (action) {
      if(!['close-stats','native-stats'].includes(action))state.returnFocus = action;
      if (action === 'back') back();
      else if (action === 'titles') q('[data-profile-title-edit]', root)?.click();
      else if (action === 'frames') q('.profile-avatar-bf', root)?.click();
      else if (action === 'name' || action === 'identity') q('[data-profile-name-edit]', root)?.click();
      else if (action === 'banner') {state.banner=root.dataset.cpBanner==='light'?'dark':'light';sync();}
      else if (action === 'skins') {window.UI?.open?.('skins');sync();}
      else if (action === 'stats') openStats(root);
      else if (action === 'close-stats') q('.cp-stats-modal')?.classList.add('hidden');
      else if (action === 'native-stats') {q('.cp-stats-modal')?.classList.add('hidden');q('[data-profile-stats]',root)?.click();}
      else if (action === 'redeem') q('#redeemBugfixModalV0941')?.classList.remove('hidden');
      else if (action === 'account') { window.UI?.open?.('settings'); window.CHERRIFT_DESKTOP_SETTINGS?.sync?.(); q('[data-v060-settings="account"]', q('#settings'))?.click(); window.CHERRIFT_DESKTOP_SETTINGS?.sync?.(); }
      schedule();
    } else if (b.closest('.cp-chrome')) {
      if (b.dataset.crystalRoute) window.UI?.open?.(b.dataset.crystalRoute);
      else if (b.dataset.crystalTool) window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);
      else if (b.hasAttribute('data-crystal-energy')) window.CHERRIFT_PREBETA?.showEnergyModal?.();
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (!state.active || !desktop()) return;
    const modal = modalNodes().at(-1);
    if (modal) {
      if (event.key === 'Escape') { const close = q('[data-cp-action=close-stats],[data-title-stats-close],[data-title-close],[data-name-close],[data-redeem-close],[data-prebeta-close]', modal); if (close) { event.preventDefault(); event.stopImmediatePropagation(); close.click(); schedule(); } }
      else if (event.key === 'Tab') { const list = controls(modal), index = list.indexOf(document.activeElement); if (!list.length) { event.preventDefault(); modal.focus(); } else if (event.shiftKey && index <= 0) { event.preventDefault(); list.at(-1).focus(); } else if (!event.shiftKey && (index < 0 || index === list.length - 1)) { event.preventDefault(); list[0].focus(); } }
      return;
    }
    if (qa('[role=dialog][aria-modal=true],dialog[open]').some(visible)) return;
    if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); back(); }
    else if (event.target.matches('.profile-avatar-bf') && ['Enter', ' '].includes(event.key)) { event.preventDefault(); state.returnFocus = 'frames'; event.target.click(); schedule(); }
  }, true);
  document.addEventListener('pointerover', event => { if (!state.active || !desktop()) return; const b = event.target.closest('#profileBugfixV0941 button'); if (b && !b.disabled && !b.contains(event.relatedTarget) && performance.now() - state.hover > 100) { state.hover = performance.now(); if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.(); } }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true }); for (const e of ['cherrift:savechange', 'cherrift:languagechange', 'cherrift:themechange']) window.addEventListener(e, schedule);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready', start, { once: true });
  window.CHERRIFT_DESKTOP_PROFILE = Object.freeze({ sync, isDesktop: desktop });
})();
