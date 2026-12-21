/* Blossom Emporium: presentation over the native shop. Purchases remain native. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_SHOP) return;
  const q = (s, r = document) => r?.querySelector(s);
  const qa = (s, r = document) => Array.from(r?.querySelectorAll(s) || []);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (innerWidth >= 821 && !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const visible = n => !!n && !n.hidden && !n.classList.contains('hidden') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
  const modified = new Map();
  let active = false, queued = false, started = false, returnFocus = null, modalOpen = false, categoryFocus = '', selectedItem = null;
  function remember(n, key, value) {
    if (!n) return;
    if (!modified.has(n)) modified.set(n, new Map());
    if (!modified.get(n).has(key)) modified.get(n).set(key, n.getAttribute(key));
    if (n.getAttribute(key) !== value) n.setAttribute(key, value);
  }
  function text(n, value) { if (n && n.textContent !== value) n.textContent = value; }
  function add(tag, cls, parent) {
    const n = document.createElement(tag); n.className = cls; n.dataset.beOwned = ''; n.dataset.i18nIgnore = 'true'; parent.append(n); return n;
  }
  function restore() {
    qa('[data-be-owned]').forEach(n => n.remove());
    for (const [n, attrs] of modified) if (n.isConnected) for (const [key, value] of attrs) {
      if (value === null) n.removeAttribute(key); else n.setAttribute(key, value);
    }
    modified.clear(); document.body.classList.remove('blossom-shop'); active = false; modalOpen = false; returnFocus = null; categoryFocus = ''; selectedItem=null;
  }
  function cards(catalogue){return qa('[data-v098-shop-info]',catalogue);}
  function identity(n){return n&&[n.dataset.v098ShopInfo,n.dataset.v098ShopKey].join(':');}
  function purchaseNode(root){const info=cards(root).find(n=>identity(n)===selectedItem);const card=info?.closest('.shop-item-v098');return card?q('button.shop-buy-v098,button[data-v080-buy-chest],button[data-v080-buy-skin],button[data-v080-buy-food]',card):null;}
  function renderPromo(catalogue){
    if (!q('.be-promo',catalogue)) {const banner=add('section','be-promo',catalogue);banner.setAttribute('aria-hidden','true');}
  }
  function syncTopbar(chrome) {
    const source=q('#crystalDesktopMenu>.crystal-topbar');
    if (!source) return;
    const existing=q('.crystal-topbar',chrome);
    if (!existing) {
      const clone=source.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));chrome.append(clone);
    }
  }
  function sync() {
    const root = q('#chests'), catalogue = q('.shop-catalog-v098', root);
    if (!desktop() || !visible(root) || !catalogue || root.dataset.themeEconomyRoute !== 'shop' || document.body.classList.contains('is-playing')) {
      if (active) restore(); return;
    }
    active = true;
    if (!document.body.classList.contains('blossom-shop')) document.body.classList.add('blossom-shop');
    for (const n of modified.keys()) if (!n.isConnected) modified.delete(n);
    let chrome = q('.be-chrome', root);
    if (!chrome) {
      chrome = add('header', 'be-chrome', root);
      chrome.innerHTML = '<div><h1></h1></div><button type="button" data-be-back></button>'; const scene=add('div','be-scenery',root);scene.setAttribute('aria-hidden','true');const room=add('div','be-room',root);room.setAttribute('aria-hidden','true');
    }
    text(q('[data-be-back]', chrome), copy('‹ Vissza', '‹ Back'));
    text(q('h1', chrome), copy('BOLT', 'SHOP'));
    syncTopbar(chrome);

    let title = q('.be-section-title', catalogue);
    if (!title) title = add('div', 'be-section-title', catalogue);
    const selected = q('[data-v080-shop-category].active', catalogue);
    text(title, selected?.textContent || copy('Ajánlatok', 'Offers'));
    const nav = q('.shop-categories-v096', catalogue);
    if (nav) remember(nav, 'aria-label', copy('Görgethető boltkategóriák', 'Scrollable shop categories'));
    renderPromo(catalogue);
    let detail=q('.be-detail-empty',root);if(!detail){detail=add('aside','be-detail-empty',root);detail.innerHTML='<h2></h2><p></p>';}
    text(q('h2',detail),copy('Tárgyinformációk','Item details'));text(q('p',detail),copy('Válassz egy ajánlatot a részletekhez.','Select an offer to see its details.'));
    for (const card of qa('.shop-item-v098', catalogue)) {
      const info=q('[data-v098-shop-info]',card);if(info)remember(card,'data-be-selected',String(!!selectedItem&&identity(info)===selectedItem));
      const rarity=String(card.dataset.rarity||card.dataset.crItemRarity||Array.from(card.classList).find(c=>c.startsWith('rarity-'))?.slice(7)||Array.from(card.classList).find(c=>c.startsWith('cr-rarity-'))?.slice(10)||'').toLowerCase();
      const art=q('.shop-item-art-v098',info);
      if(art)remember(art,'data-be-rarity-icon',rarity||'neutral');
      if(info){
        let tag=q('.be-rarity',info);
        if(rarity){if(!tag)tag=add('small','be-rarity',info);text(tag,rarity[0].toUpperCase()+rarity.slice(1).replace('-plus','+'));}
        else if(tag)tag.remove();
      }
    }
    const modal = q('#shopInfoModalV098');
    const opened = visible(modal);
    if (opened) {
      remember(modal, 'role', 'dialog'); remember(modal, 'aria-modal', 'false');
      remember(modal, 'aria-labelledby', 'beProductTitle');
      remember(q('h2', modal), 'id', 'beProductTitle');
      const card=q('#shopInfoCardV098',modal)||q('article',modal);const native=purchaseNode(root);let action=q('[data-be-purchase]',card);if(card&&!action){action=add('button','be-detail-buy',card);action.type='button';action.dataset.bePurchase='';}
      if(action){text(action,native?.textContent?.trim()||copy('Vásárlás','Purchase'));const disabled=!native||native.disabled;if(action.disabled!==disabled)action.disabled=disabled;}
      if (!modalOpen) q('[data-v098-shop-info-close]', modal)?.focus({preventScroll: true});
    } else if (modalOpen && returnFocus?.isConnected) returnFocus.focus({preventScroll: true});
    modalOpen = opened;
    if (categoryFocus) { q(`[data-v080-shop-category="${categoryFocus}"]`, catalogue)?.focus({preventScroll: true}); categoryFocus = ''; }
  }
  function schedule(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return; if (queued) return; queued = true; queueMicrotask(() => { queued = false; if(!window.document?.body)return; sync(); }); }
  function back() { q('#shopInfoModalV098')?.classList.add('hidden'); window.UI?.open?.('menu'); sync(); }
  document.addEventListener('click', event => {
    if (!active || !desktop()) return;
    const b = event.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-be-back')) back();
    const root=q('#chests');
    if (b.hasAttribute('data-v098-shop-info')) {returnFocus=b;selectedItem=identity(b);modalOpen=false;}
    if (b.hasAttribute('data-v080-shop-category')) {categoryFocus=b.dataset.v080ShopCategory;selectedItem=null;q('#shopInfoModalV098')?.classList.add('hidden');}
    if(b.closest('.be-chrome .crystal-topbar')&&!b.disabled){
      if(b.dataset.crystalRoute)window.UI?.open?.(b.dataset.crystalRoute);
      else if(b.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);
      else if(b.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();
    }
    if(b.hasAttribute('data-be-purchase')){
      const native=purchaseNode(root);
      if(native&&!native.disabled){
        native.click();
        // Online purchases close on acknowledgement, not on opening the review.
        if(!window.CHERRIFT_ONLINE)q('#shopInfoModalV098')?.classList.add('hidden');
        schedule();
      }
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (!active || !desktop() || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    const modal = q('#shopInfoModalV098');
    if (visible(modal)) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); modal.classList.add('hidden'); sync(); }

      if(event.key==='Escape')return;
    }
    if (qa('[role="dialog"][aria-modal="true"],.reward-modal-v070,.prebeta-frame-modal').some(visible)) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); back(); }
    const nav = event.target.closest('.shop-categories-v096');
    if (nav && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      const buttons = qa('button:not(:disabled)', nav), index = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
      event.preventDefault(); buttons[next]?.focus(); buttons[next]?.scrollIntoView?.({block: 'nearest'});
    }
  }, true);
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;
    // Android has its own presentation; no PC-only DOM observer on phones.
    if (document.documentElement.classList.contains('android-lobby-device')) return;
    
    if (started || !q('#app')) return; started = true;
    new MutationObserver(records => {
      if (records.some(r => !r.target.closest?.('[data-be-owned]'))) schedule();
    }).observe(q('#app'), {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-theme-economy-route']});
    // Product details are appended outside #app by the native renderer.
    new MutationObserver(schedule).observe(document.body, {childList: true});
    document.addEventListener('click', schedule); sync();
  }
  window.addEventListener('resize', schedule, {passive: true});
  for (const e of ['cherrift:savechange', 'cherrift:languagechange', 'cherrift:economychange']) window.addEventListener(e, schedule);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready', start, {once: true});
  window.CHERRIFT_DESKTOP_SHOP = Object.freeze({sync, isDesktop: desktop});
})();
