/* Shared currency-bar launcher and modal drawer. The existing routers own navigation. */
(() => {
  'use strict';
  if (window.CHERRIFT_QUICK_MENU) return;

  const icons = 'assets/ui/quick-menu/';
  const sharedIcons = 'assets/ui/sakura-elegance/medium/icons/';
  const groups = [
    ['Haladás', 'Progress', [
      ['menu', 'Főmenü', 'Home', 'home'],
      ['worlds', 'Világválasztó', 'World Select', 'world'],
      ['dailyQuests', 'Küldetések', 'Missions', 'missions'],
      ['achievements', 'Eredmények', 'Achievements', 'achievements'],
      ['playerUpgrade', 'Játékos fejlesztése', 'Player Upgrade', 'player-upgrade'],
      ['rankingPrebeta', 'Ranglisták', 'Rankings', 'rankings'],
      ['eventHubPrebeta', 'Események', 'Events', 'events'],
      ['weeklyV082', 'Heti küldetések', 'Weekly Missions', sharedIcons + 'icon-square-missions.webp']
    ]],
    ['Felszerelés és gyűjtemény', 'Gear & Collection', [
      ['skins', 'Cherry skinek', 'Cherry Skins', 'cherry-skins'],
      ['gear', 'Felszerelés', 'Gear', 'gear'],
      ['bagV082', 'Táska', 'Bag', 'bag'],
      ['arsenalV070', 'Arsenal fejlesztés', 'Arsenal Upgrade', 'arsenal'],
      ['gachaV082', 'Gacha', 'Gacha', 'gacha'],
      ['shopV082', 'Bolt', 'Shop', 'shop'],
      ['collectionV082', 'Gyűjtemény', 'Collection', 'collection'],
      ['buffsV082', 'Buffok', 'Buffs', sharedIcons + 'icon-square-potion.webp']
    ]],
    ['Fiók és közösség', 'Account & Social', [
      ['socialV082', 'Közösség', 'Social', 'social'],
      ['loginRewards', 'Belépési jutalmak', 'Login Rewards', 'login'],
      ['mail', 'Posta', 'Mail', 'mail'],
      ['profileV082', 'Profil', 'Profile', 'profile'],
      ['settings', 'Beállítások', 'Settings', 'settings'],
      ['support', 'Visszajelzés', 'Support', 'mail']
    ]]
  ];
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'hu' ? hu : en;
  const triggerSelector = '[data-qm-trigger]';
  const modalSelector = 'dialog[open],[aria-modal="true"],.modal:not(.hidden),#mobileMenuV082:not(.hidden),#obtainedOverlayV098.open,#bagPopoverV0932:not(.hidden)';
  const gameplaySelector = '.v060-booting,.is-playing,.is-loading-stage,.is-levelup,.ingame-settings-open,.cr-run-active';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let dialog, sheet, opener, restoreFocus = true, exitTimer, escapeHeld = false, started = false, backdropPress = false;

  function triggerMarkup() {
    return `<button type="button" class="qm-tool" data-qm-trigger aria-haspopup="dialog" aria-controls="cherriftQuickMenu" aria-expanded="false" aria-label="${copy('Gyorsmenü','Quick Menu')}" data-i18n-ignore="true"><img src="${icons}grid.webp" alt=""></button>`;
  }

  function visible(element) {
    return !!element?.getClientRects().length &&
      !element.closest('[hidden],.hidden,[inert]') &&
      getComputedStyle(element).visibility === 'visible';
  }

  function installFallbackButtons() {
    const resource = document.getElementById('resourceBarV082');
    if (resource?.firstElementChild && !resource.querySelector(triggerSelector)) {
      resource.insertAdjacentHTML('beforeend', `<button type="button" class="qm-tool" data-qm-settings aria-label="${copy('Beállítások','Settings')}" data-i18n-ignore="true"><img src="${icons}settings.webp" alt=""></button>${triggerMarkup()}`);
    }
    const railSettings = document.querySelector('#globalRailV060 .rail-settings-v060');
    if (railSettings && !railSettings.parentElement.querySelector(triggerSelector)) {
      railSettings.insertAdjacentHTML('afterend', triggerMarkup());
    }
  }

  function routeTo(route) {
    if (route === 'worlds' && window.UI?.openWorldSelect) window.UI.openWorldSelect();
    else if (route === 'eventHubPrebeta' && window.CHERRIFT_EVENT_HUB) window.CHERRIFT_EVENT_HUB.open();
    else if (route === 'eventHubPrebeta' && window.CHERRIFT_PREBETA_EVENT?.open) window.CHERRIFT_PREBETA_EVENT.open();
    else if (route === 'mail' || route === 'support') window.CHERRIFT_V082?.openMenuTool?.(route === 'mail' ? 'mail' : 'feedback');
    else if ((route === 'socialV082' || route === 'rankingPrebeta') && window.CHERRIFT_PREBETA?.open?.(route)) return;
    else window.UI?.open?.(route);
  }

  function paint() {
    dialog.querySelector('h2').textContent = copy('Gyorsmenü', 'Quick Menu');
    dialog.querySelector('[data-qm-close]').setAttribute('aria-label', copy('Bezárás', 'Close'));
    const sections = dialog.querySelector('.qm-sections');
    const language = copy('hu','en');
    if (sections.dataset.language === language) return;
    sections.dataset.language = language;
    sections.innerHTML = groups.map(([hu,en,items], index) => `<section class="qm-group" aria-labelledby="qm-group-${index}">
      <h3 id="qm-group-${index}">${copy(hu,en)}</h3>
      <div class="qm-grid">${items.map(([route, nameHu, nameEn, icon]) => `<button type="button" class="qm-tile" data-qm-route="${route}" data-menu-sound="click"><img src="${icon.endsWith('.webp') ? icon : icons+icon+'.webp'}" alt="" width="128" height="128" draggable="false"><span>${copy(nameHu,nameEn)}</span></button>`).join('')}</div>
    </section>`).join('');
  }

  function markCurrent() {
    // Shared containers expose the actual destination through their route attribute.
    const panel = document.querySelector('#app > .panel:not(.hidden):not([hidden])');
    const page = document.body.classList.contains('sakura-arsenal')?'arsenalV070':
      panel?.id || document.body.dataset.crScreen || 'menu';
    const economy = {bag:'bagV082',shop:'shopV082',gacha:'gachaV082'};
    const route = (page === 'chests' && economy[panel?.dataset.themeEconomyRoute]) ||
      ({profileBugfixV0941:'profileV082',mailBugfixV0941:'mail',worldSelectorV0942:'worlds',
        loginRewardsV063:'loginRewards',gachaChestOnlyV12:'gachaV082',libraryV0551:'collectionV082'})[page] || page;
    const tiles = dialog.querySelectorAll('[data-qm-route]');
    for (const tile of tiles) {
      if (tile.dataset.qmRoute === route) tile.setAttribute('aria-current','page');
      else tile.removeAttribute('aria-current');
    }
    const mail=dialog.querySelector('[data-qm-route="mail"]');
    const unread=document.querySelector('[data-v063-mail-count]:not(.hidden):not([hidden])');
    const count=unread?.textContent?.trim();
    if(count && count !== '0') {
      mail.dataset.qmUnread=count;
      mail.setAttribute('aria-label',copy('Posta','Mail')+' · '+(unread.getAttribute('aria-label')||count));
    } else {
      delete mail.dataset.qmUnread;
      mail.removeAttribute('aria-label');
    }
  }

  function moveFocus(event) {
    if (!dialog?.open || dialog.dataset.closing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const tiles=Array.from(dialog.querySelectorAll('[data-qm-route]'));
    const index=tiles.indexOf(document.activeElement);
    const columns=getComputedStyle(dialog.querySelector('.qm-grid')).gridTemplateColumns.split(' ').length;
    const step={ArrowUp:-columns,ArrowDown:columns,ArrowLeft:-1,ArrowRight:1};
    const target=event.key==='Home'?0:event.key==='End'?tiles.length-1:
      index<0?Math.max(0,tiles.findIndex(tile=>tile.hasAttribute('aria-current'))):index+step[event.key];
    event.preventDefault();
    event.stopImmediatePropagation();
    tiles[Math.max(0,Math.min(tiles.length-1,target))]?.focus();
  }

  function removeOpenerState() {
    const original = opener;
    opener = null;
    original?.setAttribute('aria-expanded','false');
    if (restoreFocus && original && visible(original)) original.focus({preventScroll:true});
  }

  function closeImmediately(focus = true) {
    if (!dialog?.open) return;
    restoreFocus = focus;
    clearTimeout(exitTimer);
    delete dialog.dataset.closing;
    dialog.close();
    removeOpenerState();
  }

  function dismiss() {
    if (!dialog?.open || dialog.dataset.closing) return;
    if (reducedMotion.matches || window.UI?.save?.settings?.reducedMotion || dialog.hasAttribute('data-qm-reduced')) {
      closeImmediately();
      return;
    }
    dialog.dataset.closing = 'true';
    exitTimer = setTimeout(closeImmediately, 190);
  }

  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'cherriftQuickMenu';
    dialog.dataset.i18nIgnore = 'true';
    dialog.setAttribute('aria-labelledby','qm-heading');
    dialog.innerHTML = `<div class="qm-sheet">
      <header class="qm-header"><img src="${icons}gacha.webp" width="128" height="128" alt=""><h2 id="qm-heading"></h2><button type="button" data-qm-close data-menu-sound="click">×</button></header>
      <nav class="qm-sections" aria-labelledby="qm-heading"></nav>
    </div>`;
    sheet = dialog.querySelector('.qm-sheet');
    // The header stays pinned, but wheel input there still moves the list.
    const list = dialog.querySelector('.qm-sections');
    dialog.querySelector('.qm-sheet').addEventListener('wheel', event => {
      if (event.ctrlKey || !event.deltaY) return;
      event.stopPropagation();
      if (list.contains(event.target) || list.scrollHeight <= list.clientHeight) return;
      event.preventDefault();
      list.scrollTop += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? list.clientHeight : 1);
    }, { passive:false });
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    sheet.addEventListener('transitionend', event => {
      if (event.target === sheet && event.propertyName === 'transform' && dialog.dataset.closing) closeImmediately();
    });
    document.body.append(dialog);
  }

  function position() {
    const bar = opener?.closest('.crystal-topbar,.android-lobby-header,#resourceBarV082,.rail-bottom-v060');
    const bottom = (bar || opener)?.getBoundingClientRect().bottom || 0;
    // The fallback desktop wallet can sit in the bottom rail.
    dialog.style.setProperty('--qm-top', `${bottom > innerHeight / 3 ? 0 : Math.max(0, Math.ceil(bottom))}px`);
  }

  function open(button) {
    if (dialog?.open || !visible(button) || !window.UI?.save || document.body.matches(gameplaySelector) ||
        Array.from(document.querySelectorAll(modalSelector)).some(visible)) return;
    ensureDialog();
    opener = button;
    restoreFocus = true;
    backdropPress = false;
    paint();
    markCurrent();
    window.CHERRIFT_UI?.hideTip();
    position();
    dialog.toggleAttribute('data-qm-reduced', !!window.UI.save.settings?.reducedMotion || document.documentElement.dataset.crystalQuality==='low');
    dialog.showModal();
    window.CHERRIFT_MENU_AUDIO?.play?.('click');
    const sections=dialog.querySelector('.qm-sections');
    sections.classList.add('cu-scroll');
    sections.scrollTop=0;
    sections.querySelector('[aria-current="page"]')?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant',container:'nearest'});
    button.setAttribute('aria-expanded','true');
    dialog.querySelector('[data-qm-close]').focus({preventScroll:true});
  }

  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (!dialog?.open && !escapeHeld)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    escapeHeld = true;
    dismiss();
  }, true);
  window.addEventListener('keydown',moveFocus,true);
  window.addEventListener('keyup', event => { if (event.key === 'Escape') escapeHeld = false; }, true);
  window.addEventListener('blur', () => { escapeHeld = false; });
  window.addEventListener('pointerdown', event => {
    if (dialog?.open) backdropPress = event.target === dialog;
  }, true);
  window.addEventListener('click', event => {
    if (dialog?.open) {
      // Retire this click before any lobby-level capture handler can act on it.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.target === dialog && backdropPress) dismiss();
      backdropPress = false;
      const button = event.target.closest?.('button');
      if (!button || !dialog.contains(button) || dialog.dataset.closing) return;
      window.CHERRIFT_MENU_AUDIO?.play?.('click');
      if (button.hasAttribute('data-qm-close')) dismiss();
      else if (button.dataset.qmRoute) {
        if (button.hasAttribute('aria-current')) { closeImmediately(); return; }
        closeImmediately(false);
        routeTo(button.dataset.qmRoute);
      }
      return;
    }
    const button = event.target.closest?.(triggerSelector + ',[data-qm-settings]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button.hasAttribute('data-qm-settings')) window.UI?.open?.('settings');
    else open(button);
  }, true);

  function start() {
    if (started) return;
    started = true;
    installFallbackButtons();
    const lifecycle = window.CHERRIFT_UI_LIFECYCLE;
    lifecycle?.after(window.UI, 'open', 'quick-menu-route', () => {
      closeImmediately(false);
      installFallbackButtons();
    });
  }
  window.addEventListener('cherrift:runtime-clean-ready', start, {once:true});
  window.addEventListener('cherrift:layoutchange', () => {
    closeImmediately(false);
    installFallbackButtons();
  });
  window.addEventListener('cherrift:run-enter', () => closeImmediately(false));
  window.addEventListener('resize', () => { if (dialog?.open) position(); }, {passive:true});
  window.addEventListener('cherrift:languagechange', () => {
    for (const button of document.querySelectorAll(triggerSelector)) {
      button.setAttribute('aria-label', copy('Gyorsmenü','Quick Menu'));
    }
    if (dialog?.open) paint();
  });

  window.CHERRIFT_QUICK_MENU = Object.freeze({triggerMarkup});
})();
