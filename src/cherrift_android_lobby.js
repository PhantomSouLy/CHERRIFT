(() => {
  'use strict';

  // Mount before the application builds its legacy phone home. The rest of
  // the game still owns routing, saves, currencies, profile and notifications.
  const android = /Android/i.test(navigator.userAgent);
  const phone = /\bMobile\b/i.test(navigator.userAgent) ||
    Math.min(screen.width, screen.height) <= 820;
  if (!android || !phone) return;

  const id = name => document.getElementById(name);
  const menu = id('menu');
  const app = id('app');
  const template = id('androidLobbyTemplate');
  const oldHome = menu?.querySelector('.mobile-home-v031');
  if (!oldHome || !template) return;
  oldHome.replaceWith(template.content.cloneNode(true));
  template.remove();

  const root = id('androidLobby');
  const hero = root.querySelector('.android-hero');
  const avatar = root.querySelector('.android-avatar');
  const dialog = root.querySelector('dialog');
  const more = root.querySelector('[data-v082-toggle-mobile]');
  const eventButton = root.querySelector('[data-android-route="eventHubPrebeta"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const copy = {
    play: ['JÁTÉK', 'PLAY'],
    gear: ['FELSZERELÉS', 'GEAR'],
    updates: ['FRISSÍTÉSEK', 'LATEST UPDATES'],
    updateCopy: [
      'Új, kártyás androidos főmenü kristálygombokkal, húzható háttérrel és három grafikai fokozattal.',
      'A new Android lobby with illustrated cards, crystal buttons, a draggable backdrop and three graphics presets.'
    ],
    shop: ['BOLT', 'SHOP'],
    missions: ['KÜLDETÉSEK', 'MISSIONS'],
    events: ['ESEMÉNYEK', 'EVENTS'],
    achievements: ['EREDMÉNYEK', 'ACHIEVEMENTS'],
    mail: ['Levelek', 'Mail'],
    settings: ['Beállítások', 'Settings'],
    more: ['További menüpontok', 'More'],
    close: ['Bezárás', 'Close'],
    coin: ['Érme', 'Coin'],
    gem: ['Bloom Gem', 'Bloom Gem'],
    essence: ['Sakura Essence', 'Sakura Essence'],
    scrap: ['Gear Scrap', 'Gear Scrap'],
    energy: ['Energia', 'Energy'],
    main: ['Főmenü', 'Main menu'],
    shortcuts: ['További menük', 'More menus']
  };

  let frame = 0;
  let pending = 0;
  let pressed = null;
  let routeFocus = null;
  let drag = null;
  let dragFrame = 0;
  let profileSignature = '';
  let lastQuality = '';
  let lastLanguage = '';
  let formatLanguage = '', formatter, exact;
  const observedPanels = new WeakSet();
  let wasVisible = false;
  const observedSources = new WeakSet();
  const values = new Map(Array.from(root.querySelectorAll('[data-android-value]'),
    node => [node.dataset.androidValue, node]));
  values.get('energy').id = 'mobileEnergyValue';
  const number = value => Math.max(0, Math.floor(Number(value) || 0));
  const setValue = (name, value) => {
    const node = values.get(name);
    if (node.textContent !== String(value)) node.textContent = value;
  };

  function refreshArt(quality) {
    if (quality === lastQuality) return;
    lastQuality = quality;
    root.dataset.quality = quality;
    for (const image of root.querySelectorAll('[data-android-art], [data-android-pc-art]')) {
      const pcArt = image.dataset.androidPcArt;
      const directory = pcArt ? (['ccoin','bloom-shard','rift-essence','scrap','energy'].includes(pcArt) ? 'currency' : 'main-menu-quality') : 'android-lobby';
      image.src = `assets/ui/${directory}/${quality}/${pcArt || image.dataset.androidArt}.webp`;
    }
    resetDrag();
  }

  function refreshLabels(language) {
    if (language === lastLanguage) return;
    lastLanguage = language;
    const index = language === 'en' ? 1 : 0;
    for (const node of root.querySelectorAll('[data-android-text]')) {
      node.textContent = copy[node.dataset.androidText][index];
    }
    for (const node of root.querySelectorAll('[data-android-label]')) {
      const label = copy[node.dataset.androidLabel][index];
      if (node.matches('span')) {
        node.title = label;
        node.querySelector('img').alt = label;
      } else {
        node.setAttribute('aria-label', label);
      }
    }
  }

  function refreshProfile() {
    const icon = id('railProfileIconV082');
    const signature = icon?.innerHTML || '';
    if (signature === profileSignature) return;
    profileSignature = signature;
    const content = icon?.cloneNode(true);
    avatar.replaceChildren(...(content ? Array.from(content.childNodes) : []));
    for (const node of avatar.querySelectorAll('[id]')) node.removeAttribute('id');
  }

  function refresh() {
    const save = window.UI?.save;
    if (!save) return;
    const settings = save.settings || {};
    const language = settings.language === 'en' ? 'en' : 'hu';
    const quality = settings.effectQuality === 'low' || settings.effectQuality === 'medium'
      ? settings.effectQuality : 'high';
    refreshArt(quality);
    refreshLabels(language);
    refreshProfile();

    if (formatLanguage !== language) {
      formatLanguage = language;
      formatter = new Intl.NumberFormat(language, {notation: 'compact', maximumFractionDigits: 1});
      exact = new Intl.NumberFormat(language);
    }
    const wallet = {
      coins: save.coins,
      gems: save.blossomGems ?? save.bloomGems,
      essence: save.sakuraEssence,
      scrap: save.bag?.materials?.gearScrap ?? save.gearScrap ?? save.scrap
    };
    for (const [name, raw] of Object.entries(wallet)) {
      const amount = number(raw);
      setValue(name, amount >= 10000 ? formatter.format(amount) : exact.format(amount));
      const container = values.get(name).parentElement;
      const label = copy[container.dataset.androidLabel][language === 'en' ? 1 : 0];
      const description=`${label}: ${exact.format(amount)}`;
      if(window.CHERRIFT_UI)window.CHERRIFT_UI.hint(container,description);
      else if(container.title!==description)container.title=description;
      if(container.getAttribute('aria-label')!==description)container.setAttribute('aria-label',description);
    }
    const energy = `${number(save.energy)}/${number(save.energyState?.max || 50)}`;
    setValue('energy', energy);
    const energyHolder=values.get('energy').parentElement,energyLabel=`${copy.energy[language === 'en' ? 1 : 0]}: ${energy}`;
    if(energyHolder.getAttribute('aria-label')!==energyLabel)energyHolder.setAttribute('aria-label',energyLabel);
    setValue('profile', id('railProfileNameV082')?.textContent || save.profile?.name || 'Guest');
    setValue('level', `${language === 'en' ? 'Level' : 'Szint'} ${number(save.account?.level || 1)}`);
    eventButton.disabled = !(window.CHERRIFT_EVENT_HUB || window.CHERRIFT_PREBETA_EVENT);
  }

  function resetDrag() {
    drag = null;
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    delete hero.dataset.dragging;
    hero.style.removeProperty('--android-pan-x');
    hero.style.removeProperty('--android-pan-y');
  }

  function clearPress() {
    clearTimeout(pending);
    pending = 0;
    pressed?.classList.remove('android-pressed');
    pressed = null;
  }

  function openRoute(route) {
    switch (route) {
      case 'worlds':
        window.UI?.openWorldSelect?.();
        break;
      case 'mail':
        window.CHERRIFT_V082?.openMenuTool?.('mail');
        break;
      case 'energy':
        window.CHERRIFT_PREBETA?.showEnergyModal?.();
        break;
      case 'eventHubPrebeta':
        if (window.CHERRIFT_EVENT_HUB) window.CHERRIFT_EVENT_HUB.open();
        else window.CHERRIFT_PREBETA_EVENT?.open?.();
        break;
      case 'updates':
        if (window.CHERRIFT_UI) window.CHERRIFT_UI.open(dialog);
        else dialog.showModal();
        break;
      case 'closeUpdates':
        if (window.CHERRIFT_UI) window.CHERRIFT_UI.close(dialog);
        else dialog.close();
        break;
      default:
        window.UI?.open?.(route);
    }
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-android-route]');
    if (!button || button.disabled || pending || !wasVisible) return;
    const route = button.dataset.androidRoute;
    // Native routing must not wait for a decorative press animation.
    routeFocus = route === 'closeUpdates' ? null : button;
    openRoute(route);
    queue();
  });

  hero.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || reduced.matches || lastQuality === 'low') return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
    hero.setPointerCapture(event.pointerId);
    hero.dataset.dragging = '';
  });
  hero.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const clamp = value => Math.max(-1, Math.min(1, value / 100));
    drag.dx = clamp(event.clientX - drag.x);
    drag.dy = clamp(event.clientY - drag.y);
    if (dragFrame) return;
    dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      hero.style.setProperty('--android-pan-x', drag.dx);
      hero.style.setProperty('--android-pan-y', drag.dy);
    });
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    hero.addEventListener(event, pointer => {
      if (drag?.id === pointer.pointerId) resetDrag();
    });
  }
  reduced.addEventListener?.('change', resetDrag);

  function sync() {
    const drawer = id('mobileMenuV082');
    const drawerOpen = drawer && !drawer.classList.contains('hidden');
    const body = document.body;
    const visible = !window.CHERRIFT_LAYOUT?.phoneDesktop && !menu.classList.contains('hidden') &&
      !body.matches('.is-playing, .is-loading-stage, .is-levelup, .v060-booting') &&
      !Array.from(app.children).some(node =>
        node.matches('.panel:not(.hidden)') && getComputedStyle(node).display !== 'none');
    body.classList.toggle('android-lobby-open', visible);
    body.classList.toggle('android-lobby-drawer', !!(visible && drawerOpen));
    root.inert = !visible || !!drawerOpen;
    more.setAttribute('aria-expanded', String(!!drawerOpen));

    if (visible && !wasVisible && routeFocus?.isConnected) {
      routeFocus.focus({preventScroll: true});
      routeFocus = null;
    }
    if (!visible && wasVisible) {
      clearPress();
      resetDrag();
      if (dialog.open) {
        if (window.CHERRIFT_UI) window.CHERRIFT_UI.close(dialog);
        else dialog.close();
      }
    }
    wasVisible = visible;
    for (const node of [drawer, id('railProfileNameV082'), id('railProfileIconV082'), values.get('energy'), id('resourceBarV082')]) {
      if (!node || observedSources.has(node)) continue;
      observedSources.add(node);
      sourceObserver.observe(node, node === drawer
        ? {attributes: true, attributeFilter: ['class']}
        : {childList: true, characterData: true, attributes: true, subtree: true});
    }
    if (visible || (!window.CHERRIFT_LAYOUT?.phoneDesktop && body.classList.contains('v060-booting'))) refresh();
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      sync();
    });
  }

  const sourceObserver = new MutationObserver(queue);
  const shellObserver = new MutationObserver(() => {
    observePanels();
    queue();
  });
  function observePanels() {
    for (const panel of app.children) {
      if (observedPanels.has(panel)) continue;
      observedPanels.add(panel);
      shellObserver.observe(panel, {attributes: true, attributeFilter: ['class']});
    }
  }

  if (!window.CHERRIFT_LAYOUT) document.documentElement.classList.add('android-lobby-device');
  shellObserver.observe(document.body, {childList: true, attributes: true, attributeFilter: ['class']});
  shellObserver.observe(app, {childList: true, attributes: true, attributeFilter: ['class']});
  observePanels();
  for (const event of ['cherrift:runtime-clean-ready', 'cherrift:boot-ready', 'cherrift:savechange',
    'cherrift:economychange', 'cherrift:languagechange', 'cherrift:prebeta-ready',
    'cherrift:prebeta-event-ready', 'cherrift:eventchange', 'resize', 'cherrift:layoutchange']) {
    window.addEventListener(event, queue);
  }
  document.addEventListener('change', event => {
    if (event.target.id === 'effectQualityV085') queue();
  });
  queue();
})();
