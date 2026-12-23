/* PC presentation only. Routes, account data, rewards and persistence belong
   to the existing UI modules. No mobile DOM or save objects are changed. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const desktop = () => window.CHERRIFT_LAYOUT?.isDesktop() ?? (!document.documentElement.classList.contains('android-lobby-device') && matchMedia('(min-width:821px)').matches &&
    !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pcPresentation = () => !window.CHERRIFT_LAYOUT?.isPhone;
  const menuQuality = () => {
    const quality = window.UI?.save?.settings?.effectQuality;
    return quality === 'low' || quality === 'medium' ? quality : 'high';
  };
  const currencyArt = new Set(['ccoin','bloom-shard','rift-essence','scrap','energy']);
  const artUrl = (name, quality) => `assets/ui/${currencyArt.has(name)?'currency':'main-menu-quality'}/${quality}/${name}.webp`;
  const copy = (hu,en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const main = [
    ['worlds','PLAY','play','Lépj át egy másik világba','Step into another tomorrow'],
    ['skins','CHERRY','cherry','Találd meg a saját Cherryd','Find your Cherry'],
    ['gear','GEAR','gear','Készülj fel a kalandra','Power your journey'],
    ['gachaV082','GACHA','collection','Emlékek a világokon át','Memories across worlds'],
    ['settings','SETTINGS','settings','A te világod. A te beállításaid.','Tailor your experience']
  ];
  let root, observer, sourceObserver, frame = 0, pending = 0, lastRoute = '', lastFocus = null, dialogFocus;
  // Coordinates follow the main-menu foreground. Rows match Rift Gallery's
  // hero-sprites atlas: flame (0–1), glint (2), shards (3–4), arc (5).
  const riftLayers = {
    flame: [[52,14,0,-33], [59,32,1,18], [60,63,0,50], [46,78,1,-42], [96,88,0,22]],
    arc: [[56,24,5,50], [58,69,5,-45], [69,94,5,10]],
    glint: [[49,7,2,14], [54,23,2,0], [60,39,2,21], [59,60,2,2], [48,75,2,-14], [37,79,2,18], [67,94,2,6], [91,92,2,-12]],
    // Keep the empty slot for the other shards' phase and nth-of-type direction.
    shard: [[55,10,3,14], [60,26,4,36], null, [55,43,4,48], [52,54,4,-26],
      [57,64,3,12], [49,66,4,20], [53,76,3,-33], [32,76,3,-31], [42,88,4,52], [73,90,4,-24], [89,85,3,39], [96,82,4,27]]
  };
  function riftMarkup() {
    return `<div class="crystal-rift-fx" aria-hidden="true">${Object.entries(riftLayers).map(([layer, points]) =>
      points.map((point, i) => {
        if (!point) return '<i hidden></i>';
        const [x, y, row, angle] = point;
        return `<i class="rift-${layer}" style="--x:${x}%;--y:${y}%;--row:${row};--angle:${angle}deg;--phase:-${(i * .71).toFixed(2)}s;--variation:${i % 3}"></i>`;
      }).join('')
    ).join('')}</div>`;
  }
  function localMotion() {
    return typeof root.animate === 'function' && typeof root.getAnimations === 'function' && root.hasAttribute('data-local-lobby') && !reduced() && !window.UI?.save?.settings?.reducedMotion && menuQuality() !== 'low';
  }
  function blossom() {
    const flower = document.createElement('span');
    flower.className = 'lobby-blossom';
    flower.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 5; i++) {
      const petal = document.createElement('i');
      petal.style.setProperty('--petal-index', i);
      flower.append(petal);
    }
    return flower;
  }
  function scatterPetals(button, event) {
    const bounds = button.getBoundingClientRect();
    const flower = blossom();
    flower.classList.add('lobby-scatter');
    flower.style.left = (event.detail ? event.clientX : bounds.left + bounds.width / 2) + 'px';
    flower.style.top = (event.detail ? event.clientY : bounds.top + bounds.height / 2) + 'px';
    // Let the petals finish even when the click immediately hides the lobby.
    document.body.append(flower);
    Promise.allSettled(flower.getAnimations({subtree:true}).map(animation => animation.finished))
      .then(() => flower.remove());
  }
  // The prepared Sakura pack is optional until its binary files reach Pages.
  // Never request every image from a missing pack on each navigation.
  let sakuraPackReady = false, sakuraPackCheck;
  const sakuraNames = ['button-primary','button-long-blossom','button-long-dark','button-shortcut','panel-blossom','panel-plain','icon-round-mail','icon-round-settings','popup-large','nav-close'];
  function checkSakuraPack() {
    if (sakuraPackCheck || typeof window.fetch !== 'function') return;
    sakuraPackCheck = window.fetch('assets/ui/sakura-elegance/manifest.json', {cache:'no-cache'})
      .then(response => response.ok ? response.json() : null)
      .then(pack => {
        sakuraPackReady = !!pack && pack.status !== 'pending-assets' && sakuraNames.every(name => ['low','medium','high'].every(tier => pack.assets?.[name]?.files?.[tier]?.path));
        if (root) root.dataset.sakuraArt = sakuraPackReady ? 'ready' : 'fallback';
      }).catch(() => { if (root) root.dataset.sakuraArt = 'fallback'; });
  }
  let px = 0, py = 0, lastHover = 0, parallaxFrame = 0;
  const set = (name,value) => { const node = root?.querySelector(`[data-crystal-value="${name}"]`); if (node && node.textContent !== String(value)) node.textContent = value; };
  const num = n => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString();
  function create() {
    root = document.createElement('div'); root.id = 'crystalDesktopMenu'; root.dataset.i18nIgnore = 'true';
    root.dataset.quality = menuQuality();
    root.dataset.sakuraMenu = '2.0';
    root.dataset.sakuraArt = sakuraPackReady ? 'ready' : 'fallback';
    root.toggleAttribute('data-local-lobby', pcPresentation());
    root.innerHTML = `
      <div class="crystal-scenery" aria-hidden="true"></div>
      ${pcPresentation() ? `<canvas class="crystal-foreground-surface" aria-hidden="true"></canvas>${riftMarkup()}` : ''}
      <div class="crystal-atmosphere" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--n:${i};--x:${(i*47+9)%100}%;--delay:-${i*1.7}s;--duration:${15+i%6*2}s"></i>`).join('')}</div>
      <header class="crystal-brand"><img data-menu-art="logo" alt="CHERRIFT"><p>SAKURA ✦ RIFT <span>ALWAYS WITH YOU.</span></p></header>
      <div class="crystal-world-poem" aria-hidden="true">Different<br>Worlds<br><em>Same Wishes.</em><span>✧</span></div>
      <header class="crystal-topbar" aria-label="Player and currencies">
        <button class="crystal-profile" data-crystal-route="profileV082"><span class="crystal-profile-art" aria-hidden="true"></span><span><b data-crystal-value="profile"></b><small data-crystal-value="level"></small></span></button>
        <div class="crystal-wallet"><span title="Coin"><img data-menu-art="ccoin" alt="Coin"><b data-crystal-value="coins"></b></span><span title="Bloom Gem"><img data-menu-art="bloom-shard" alt="Bloom Gem"><b data-crystal-value="gems"></b></span><span title="Sakura Essence"><img data-menu-art="rift-essence" alt="Sakura Essence"><b data-crystal-value="essence"></b></span><span title="Gear Scrap"><img data-menu-art="scrap" alt="Gear Scrap"><b data-crystal-value="scrap"></b></span><button title="Energy" class="crystal-energy" data-crystal-energy><img data-menu-art="energy" alt=""><b data-crystal-value="energy"></b></button></div>
        <button class="crystal-tool" data-crystal-tool="mail" aria-label="Mail"><img src="assets/ui/quick-menu/mail.webp" alt="" draggable="false"><em class="mail-badge-v063" data-v063-mail-count></em></button>
        <button class="crystal-tool" data-crystal-route="settings" aria-label="Settings"><img src="assets/ui/quick-menu/settings.webp" alt="" draggable="false"></button>
        ${window.CHERRIFT_QUICK_MENU?.triggerMarkup() || ""}
      </header>
      <nav class="crystal-navigation" aria-label="Main menu">
        ${main.map(([route,label,art,hu,en])=>`<button class="crystal-button crystal-${art}" data-crystal-route="${route}"><span class="crystal-button-copy"><b>${label}</b><small data-crystal-copy="${art}">${esc(copy(hu,en))}</small></span></button>`).join('')}
        <div class="crystal-secondary">${[['shopV082','SHOP'],['dailyQuests','MISSIONS'],['eventHubPrebeta','EVENTS'],['achievements','ACHIEVEMENTS']].map(([route,label])=>`<button data-crystal-route="${route}"><span class="sakura-shortcut-copy"><b>${label}</b></span></button>`).join('')}</div>
      </nav>
      <section class="crystal-news" aria-label="News and updates">
        <button class="crystal-news-event" data-crystal-route="eventHubPrebeta"><small data-crystal-value="eventLabel"></small><b data-crystal-value="eventTitle"></b><span data-crystal-value="eventProgress"></span><i aria-hidden="true">›</i></button>
        <button class="crystal-news-update" data-crystal-updates><div><small>LATEST UPDATES</small><b data-crystal-value="version"></b><span data-crystal-value="updateTitle"></span></div><img data-menu-art="update" alt=""><p data-crystal-value="updateCopy"></p><i aria-hidden="true">›</i></button>
        <button class="crystal-news-journey" data-crystal-route="worlds"><small>CHERRIFT</small><b data-crystal-value="stage"></b><span data-crystal-value="journey"></span><i aria-hidden="true">✧</i></button>
      </section>
      <footer class="crystal-footer"><nav aria-label="Community and support"><button data-crystal-route="socialV082">COMMUNITY</button><button data-crystal-route="loginRewards">LOGIN REWARDS</button><button data-crystal-route="playerUpgrade">UPGRADE</button><button data-crystal-route="bagV082">INVENTORY</button><button data-r5-menu-tool="twitch">TWITCH</button><button data-r5-menu-tool="web">WEB</button><button data-r5-menu-tool="feedback">FEEDBACK</button><button data-r5-menu-tool="bug">BUG REPORT</button></nav><span>© 2026 CHERRIFT · <b data-crystal-value="build"></b></span></footer>
      <dialog class="crystal-update-dialog" aria-labelledby="crystalUpdateTitle"><button class="crystal-dialog-close" aria-label="Close">×</button><small>LATEST UPDATES</small><h2 id="crystalUpdateTitle"></h2><strong data-crystal-dialog-version></strong><p data-crystal-dialog-copy></p></dialog>`;
    if (pcPresentation()) {
      for (const button of root.querySelectorAll('.crystal-navigation button, .crystal-footer button')) {
        button.append(blossom());
      }
    }
    refreshArt();
    $('menu')?.append(root);
    checkSakuraPack();
    root.addEventListener('click', click);
    root.addEventListener('pointerover', event => {
      const button = event.target.closest('button');
      if (!button || button.contains(event.relatedTarget) || button.disabled || performance.now()-lastHover < 90) return;
      lastHover=performance.now(); if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.();
    });
    root.querySelector('dialog').addEventListener('close',()=>dialogFocus?.focus({preventScroll:true}));
  }
  function click(event) {
    const button = event.target.closest('button'); if (!button || button.disabled) return;
    if (localMotion()) {
      scatterPetals(button, event);
      button.getAnimations().find(animation => animation.id === 'lobby-click')?.cancel();
      const animation = button.animate([
        {scale: '.975'}, {scale: '1.01', offset: .45}, {scale: '1'}
      ], {duration:280, easing:'ease-out'});
      animation.id = 'lobby-click';
    }
    if (button.hasAttribute('data-crystal-energy')) { window.CHERRIFT_PREBETA?.showEnergyModal?.(); return; }
    if (button.matches('.crystal-dialog-close')) {
      const dialog=root.querySelector('dialog');
      if(window.CHERRIFT_UI)window.CHERRIFT_UI.close(dialog);
      else dialog.close();
      return;
    }
    if (button.hasAttribute('data-crystal-updates')) {
      const dialog=root.querySelector('dialog'); dialogFocus=button;
      dialog.querySelector('h2').textContent=root.querySelector('[data-crystal-value="updateTitle"]').textContent;
      dialog.querySelector('[data-crystal-dialog-copy]').textContent=root.querySelector('[data-crystal-value="updateCopy"]').textContent;
      dialog.querySelector('[data-crystal-dialog-version]').textContent=window.CHERRIFT_BUILD?.displayVersion || '';
      if(window.CHERRIFT_UI)window.CHERRIFT_UI.open(dialog);
      else dialog.showModal();
      return;
    }
    if (button.dataset.crystalTool) { window.CHERRIFT_V082?.openMenuTool?.(button.dataset.crystalTool); return; }
    const route=button.dataset.crystalRoute; if (!route || pending || !desktop() || root.hidden || root.inert) return;
    lastFocus=button; pending=1;
    // Route immediately; destination entrance effects own animation, not navigation.
    try {
      if (route==='worlds' && UI.openWorldSelect) UI.openWorldSelect();
      else if (route==='eventHubPrebeta') window.CHERRIFT_PREBETA_EVENT?.open?.();
      else UI.open(route);
      sync();
    } finally { pending=0; }
  }
  function refreshArt(scope=root) {
    const quality = root.dataset.quality;
    for (const image of scope.querySelectorAll('img[data-menu-art]')) {
      const src = artUrl(image.dataset.menuArt, quality);
      if (image.getAttribute('src') !== src) image.setAttribute('src', src);
    }
  }
  function refreshTopbar() {
    if (!root || !desktop()) return;
    const quality = menuQuality();
    if (root.dataset.quality !== quality) root.dataset.quality = quality;
    const save=window.UI?.save || {};
    const source=$('railProfileIconV082'), art=root.querySelector('.crystal-profile-art');
    if (source && art.dataset.signature !== source.innerHTML) {
      art.dataset.signature = source.innerHTML;
      art.replaceChildren(...Array.from(source.childNodes, node => node.cloneNode(true)));
      art.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      for (const image of art.querySelectorAll('img[src]')) {
        const original = image.getAttribute('src');
        const path = original.replace(/^\.\//, '').split(/[?#]/, 1)[0];
        const frame = path.match(/^assets\/player\/frames\/(frame[\w]+)\.png$/);
        const portrait = path.match(/^assets\/(?:ui\/skins\/cherry_ui_skins\/optimized|player\/skins\/[\w]+)\/([\w]+_icon(?:_1)?)\.(?:jpg|png|webp)$/);
        const thumb = path.match(/^assets\/ui\/skin_thumbs\/([\w]+)\.webp$/);
        if (!frame && !portrait && !thumb) continue;
        if (frame) image.dataset.menuArt = `frame-${frame[1]}`;
        if (portrait) image.dataset.menuArt = `portrait-${portrait[1]}`;
        if (thumb) image.dataset.menuArt = `thumb-${thumb[1]}`;
        image.addEventListener('error', () => {
          delete image.dataset.menuArt;
          image.setAttribute('src', original);
        }, {once:true});
      }
    }
    const top=root.querySelector('.crystal-topbar');
    refreshArt(top);
    set('profile', $('railProfileNameV082')?.textContent || save.profile?.name || 'Guest');
    set('level',`${copy('Szint','Level')} ${save.account?.level || 1}`);
    const shared=window.CHERRIFT_UI;
    const wallet={essence:save.sakuraEssence,scrap:save.bag?.materials?.gearScrap ?? save.gearScrap ?? save.scrap,
      coins:save.coins,gems:save.blossomGems ?? save.bloomGems,energy:save.energy};
    for (const [key,amount] of Object.entries(wallet)) {
      const n=top.querySelector('[data-crystal-value="'+key+'"]');
      if(!n)continue;
      const limit=key==='energy'?save.energyState?.max || 50:null;
      if(shared) {
        const cell=n.parentElement;
        const label=cell.querySelector('img')?.alt || 'Energy';
        shared.currency(n,Math.max(0,Math.floor(Number(amount)||0)),{limit});
        shared.hint(cell,label+' · '+n.textContent);
        if(cell.title)cell.removeAttribute('title');
      } else set(key,num(amount)+(limit==null?'':'/'+num(limit)));
    }
    for(const node of top.querySelectorAll('[data-crystal-value]'))if(!node.closest('[data-cu-tip]') && node.title!==node.textContent)node.title=node.textContent;
    for(const bar of document.querySelectorAll('#app .crystal-topbar')){
      if(bar===top)continue;
      for(const node of bar.querySelectorAll('[data-crystal-value]')){
        const value=top.querySelector(`[data-crystal-value="${node.dataset.crystalValue}"]`);
        if(value){
          if(node.textContent!==value.textContent){
            node.textContent=value.textContent;
            if(value.parentElement.dataset.cuTip)shared?.animate(node,'value');
          }
          if(value.parentElement.dataset.cuTip)shared.hint(node.parentElement,value.parentElement.dataset.cuTip);
          if(node.title!==value.title)node.title=value.title;
        }
      }
      const avatar=bar.querySelector('.crystal-profile-art');
      if(avatar && avatar.innerHTML!==art.innerHTML)avatar.replaceChildren(...Array.from(art.childNodes,node=>node.cloneNode(true)));
      for(const img of bar.querySelectorAll('.crystal-wallet img[data-menu-art]')){
        const original=top.querySelector(`.crystal-wallet img[data-menu-art="${img.dataset.menuArt}"]`);
        const src=original?.getAttribute('src');if(src && img.getAttribute('src')!==src)img.setAttribute('src',src);
      }
    }
  }
  function refresh() {
    if (!root || !desktop()) return;
    refreshTopbar();refreshArt();
    const save=window.UI?.save || {};
    set('version',window.CHERRIFT_BUILD?.displayVersion || '');set('build',window.CHERRIFT_BUILD?.label || '');
    const patch=$('menu')?.querySelector('.patch-card');
    set('updateTitle',patch?.querySelector('h3')?.textContent || 'CHERRIFT');
    set('updateCopy',patch?.querySelector('p')?.textContent || '');
    const event=window.CHERRIFT_PREBETA_EVENT;
    const eventSave=save.events?.[event?.id];
    set('eventLabel',copy('ESEMÉNY / HÍREK','EVENT / NEWS'));
    set('eventTitle',event ? 'CLOSED BETA' : copy('Hamarosan','Coming soon'));
    set('eventProgress',event ? `${copy('Belépési napok','Login days')} · ${Math.min(7,eventSave?.loginDays?.length || 0)} / ${event.rewards.length}` : '');
    const stages = window.CHERRIFT_V040?.stages;
    const stage = stages?.find(item => item.id === save.selectedStageId) || stages?.[0];
    set('stage',$('dashboardStageV060')?.textContent || (stage ? `${stage.name} · ${stage.title}` : $('mobileStageTitle')?.textContent) || 'CHERRIFT');
    set('journey',copy('A következő kalandod vár.','Your next adventure awaits.'));
    window.CHERRIFT_MENU_UI?.lobby(root,save,event,stage);
    for (const name of ['profile','stage','version','updateTitle','updateCopy','eventTitle']) {
      const node=root.querySelector(`[data-crystal-value="${name}"]`);
      if (node && !node.closest('[data-cu-tip]') && node.title !== node.textContent) node.title=node.textContent;
    }
    for (const [route,,art,hu,en] of main) {
      const node=root.querySelector(`[data-crystal-copy="${art}"]`);const value=copy(hu,en);if(node.textContent!==value)node.textContent=value;
    }
    for (const button of root.querySelectorAll('[data-crystal-route="eventHubPrebeta"]')) button.disabled=!event;
  }
  let routeDirty=false;
  function queue(routeChanged=false) {
    if(!desktop())return;
    routeDirty ||= routeChanged===true;
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const checkRoute=routeDirty;
      routeDirty=false;
      // Save and currency updates still refresh cloned topbars on other screens.
      if(!checkRoute && lastRoute==='panel' && root?.isConnected && $('menu')?.classList.contains('hidden'))refreshTopbar();
      else sync();
    });
  }
  function sync() {
    const active=desktop();if(document.body.classList.contains('crystal-desktop')!==active)document.body.classList.toggle('crystal-desktop',active);
    if (!active) {
      document.body.classList.remove('crystal-lobby');
      pending=0;lastFocus=null;
      if(parallaxFrame)cancelAnimationFrame(parallaxFrame);parallaxFrame=0;
      root?.remove();root=null;lastRoute='';sourceObserver?.disconnect();sourceObserver=null;
      window.CHERRIFT_LOBBY_CRYSTAL?.sync();
      return;
    }
    if (!root) create();
    else if (!root.isConnected) $('menu')?.append(root);
    const screen=window.CHERRIFT_UI_LIFECYCLE?.desktopScreen?.();
    const visiblePanel=screen ? (screen.id==='gear'?screen:null) :
      Array.from($('app')?.children || []).find(node=>node.classList.contains('panel') && !node.classList.contains('hidden') && getComputedStyle(node).display!=='none');
    const menuVisible=screen ? screen.id==='menu' : !visiblePanel && !$('menu')?.classList.contains('hidden') && getComputedStyle($('menu')).display!=='none';
    const route = menuVisible ? 'menu' : 'panel';
    if (!window.CHERRIFT_UI && lastRoute === 'menu' && visiblePanel && localMotion() && !document.body.classList.contains('is-playing')) {
      visiblePanel.animate([{opacity:.78}, {opacity:1}], {duration:290, easing:'ease-out'});
    }
    if(root.hidden===menuVisible)root.hidden=!menuVisible;
    if(root.inert!==!menuVisible)root.inert=!menuVisible;
    if(document.body.classList.contains('crystal-lobby')!==menuVisible)document.body.classList.toggle('crystal-lobby',menuVisible);
    if (menuVisible && lastRoute!=='menu') {
      delete root.dataset.leaving;root.querySelectorAll('.is-selected').forEach(b=>b.classList.remove('is-selected'));
      if(lastRoute && lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    }
    lastRoute=route;if(menuVisible)refresh();else refreshTopbar();
    window.CHERRIFT_LOBBY_CRYSTAL?.sync();
    if (!sourceObserver && $('desktopCurrencyV0943')) {
      sourceObserver=new MutationObserver(queue);
      sourceObserver.observe($('desktopCurrencyV0943'),{childList:true,characterData:true,subtree:true});
      if($('railProfileIconV082'))sourceObserver.observe($('railProfileIconV082'),{childList:true,attributes:true,subtree:true});
      if($('crDesktopEnergy'))sourceObserver.observe($('crDesktopEnergy'),{childList:true,characterData:true,subtree:true});
      if($('railProfileNameV082'))sourceObserver.observe($('railProfileNameV082'),{childList:true,characterData:true,subtree:true});
    }
  }
  function start() {
    if(observer || !desktop()) return;
    const app = $('app');
    const RouteObserver = window.CHERRIFT_LOCAL_ROUTE_OBSERVER || MutationObserver;
    observer=new RouteObserver(records=>{
      if (!records.some(r => r.target === app || r.target.parentElement === app)) return;
      // A route change can happen inside a frame callback. Commit the lobby
      // before paint instead of waiting for the following animation frame.
      if (pcPresentation() && desktop() && records.some(r =>
        r.target === app || (r.target.parentElement === app && r.type === 'attributes') || !root?.isConnected
      )) sync();
      else queue(true);
    });
    if($('app'))observer.observe($('app'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    sync();
  }
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});
  window.addEventListener('resize',()=>{if(frame)cancelAnimationFrame(frame);frame=0;sync();});
  document.addEventListener('pointermove',event=>{
    if(window.CHERRIFT_LAYOUT?.isPhone || !desktop() || reduced() || !document.body.classList.contains('crystal-lobby') || document.hidden || !root || root.dataset.quality === 'low')return;
    px=(event.clientX/innerWidth-.5)*10;py=(event.clientY/innerHeight-.5)*8;
    if(!parallaxFrame)parallaxFrame=requestAnimationFrame(()=>{parallaxFrame=0;root?.style.setProperty('--parallax-x',`${px}px`);root?.style.setProperty('--parallax-y',`${py}px`);});
  },{passive:true});
  document.addEventListener('change', event => {
    if (['effectQualityV085','reducedMotionV060'].includes(event.target.id)) queue();
  });
  for(const event of ['cherrift:savechange','cherrift:languagechange','cherrift:eventchange','cherrift:prebeta-event-ready','cherrift:prebeta-ready'])window.addEventListener(event,queue);
  window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});
  window.CHERRIFT_DESKTOP_MENU=Object.freeze({sync,refresh,isDesktop:desktop});
})();
