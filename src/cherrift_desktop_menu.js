/* PC presentation only. Routes, account data, rewards and persistence belong
   to the existing UI modules. No mobile DOM or save objects are changed. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const desktop = () => window.CHERRIFT_LAYOUT?.isDesktop() ?? (!document.documentElement.classList.contains('android-lobby-device') && matchMedia('(min-width:821px)').matches &&
    !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  // The prepared Sakura pack is optional until its binary files reach Pages.
  // Never request every image from a missing pack on each navigation.
  let sakuraPackReady = false, sakuraPackCheck;
  const sakuraNames = ['button-primary','button-long-blossom','button-long-dark','button-shortcut','panel-blossom','panel-plain','icon-round-mail','icon-round-settings','icon-round-blossom','icon-square-sword','icon-square-gacha','icon-square-shop','icon-square-missions','icon-square-events','icon-square-trophy','popup-large','nav-close'];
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
    root.innerHTML = `
      <div class="crystal-scenery" aria-hidden="true"></div>
      <div class="crystal-atmosphere" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--n:${i};--x:${(i*47+9)%100}%;--delay:-${i*1.7}s;--duration:${15+i%6*2}s"></i>`).join('')}</div>
      <header class="crystal-brand"><img data-menu-art="logo" alt="CHERRIFT"><p>SAKURA ✦ RIFT <span>ALWAYS WITH YOU.</span></p></header>
      <div class="crystal-world-poem" aria-hidden="true">Different<br>Worlds<br><em>Same Wishes.</em><span>✧</span></div>
      <header class="crystal-topbar" aria-label="Player and currencies">
        <button class="crystal-profile" data-crystal-route="profileV082"><span class="crystal-profile-art" aria-hidden="true"></span><span><b data-crystal-value="profile"></b><small data-crystal-value="level"></small></span></button>
        <div class="crystal-wallet"><span title="Coin"><img data-menu-art="ccoin" alt="Coin"><b data-crystal-value="coins"></b></span><span title="Bloom Gem"><img data-menu-art="bloom-shard" alt="Bloom Gem"><b data-crystal-value="gems"></b></span><span title="Sakura Essence"><img data-menu-art="rift-essence" alt="Sakura Essence"><b data-crystal-value="essence"></b></span><span title="Gear Scrap"><img data-menu-art="scrap" alt="Gear Scrap"><b data-crystal-value="scrap"></b></span><button title="Energy" class="crystal-energy" data-crystal-energy><img data-menu-art="energy" alt=""><b data-crystal-value="energy"></b></button></div>
        <button class="crystal-tool" data-crystal-tool="mail" aria-label="Mail">✉<em class="mail-badge-v063" data-v063-mail-count></em></button>
        <button class="crystal-tool" data-crystal-route="settings" aria-label="Settings">⚙</button>
        ${window.CHERRIFT_QUICK_MENU?.triggerMarkup() || ""}
      </header>
      <nav class="crystal-navigation" aria-label="Main menu">
        ${main.map(([route,label,art,hu,en])=>`<button class="crystal-button crystal-${art}" data-crystal-route="${route}"><span class="sakura-menu-icon" aria-hidden="true">${({play:'✿',cherry:'✿',gear:'⚔',collection:'◇',settings:'⚙'})[art]}</span><span class="crystal-button-copy"><b>${label}</b><small data-crystal-copy="${art}">${esc(copy(hu,en))}</small></span></button>`).join('')}
        <div class="crystal-secondary">${[['shopV082','SHOP','◇'],['dailyQuests','MISSIONS','✧'],['eventHubPrebeta','EVENTS','❀'],['achievements','ACHIEVEMENTS','♛']].map(([route,label,icon])=>`<button data-crystal-route="${route}"><i class="sakura-shortcut-icon" aria-hidden="true">${icon}</i><span class="sakura-shortcut-copy"><b>${label}</b><small data-crystal-status="${route}"></small></span></button>`).join('')}</div>
      </nav>
      <section class="crystal-news" aria-label="News and updates">
        <button class="crystal-news-event" data-crystal-route="eventHubPrebeta"><small data-crystal-value="eventLabel"></small><b data-crystal-value="eventTitle"></b><span data-crystal-value="eventProgress"></span><i aria-hidden="true">›</i></button>
        <button class="crystal-news-update" data-crystal-updates><div><small>LATEST UPDATES</small><b data-crystal-value="version"></b><span data-crystal-value="updateTitle"></span></div><img data-menu-art="update" alt=""><p data-crystal-value="updateCopy"></p><i aria-hidden="true">›</i></button>
        <button class="crystal-news-journey" data-crystal-route="worlds"><small>CHERRIFT</small><b data-crystal-value="stage"></b><span data-crystal-value="journey"></span><i aria-hidden="true">✧</i></button>
      </section>
      <footer class="crystal-footer"><nav aria-label="Community and support"><button data-crystal-route="socialV082">COMMUNITY</button><button data-crystal-route="loginRewards">LOGIN REWARDS</button><button data-crystal-route="playerUpgrade">UPGRADE</button><button data-crystal-route="bagV082">INVENTORY</button><button data-r5-menu-tool="twitch">TWITCH</button><button data-r5-menu-tool="web">WEB</button><button data-r5-menu-tool="feedback">FEEDBACK</button><button data-r5-menu-tool="bug">BUG REPORT</button></nav><span>© 2026 CHERRIFT · <b data-crystal-value="build"></b></span></footer>
      <dialog class="crystal-update-dialog" aria-labelledby="crystalUpdateTitle"><button class="crystal-dialog-close" aria-label="Close">×</button><small>LATEST UPDATES</small><h2 id="crystalUpdateTitle"></h2><strong data-crystal-dialog-version></strong><p data-crystal-dialog-copy></p></dialog>`;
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
    if (button.hasAttribute('data-crystal-energy')) { window.CHERRIFT_PREBETA?.showEnergyModal?.(); return; }
    if (button.matches('.crystal-dialog-close')) { root.querySelector('dialog').close(); return; }
    if (button.hasAttribute('data-crystal-updates')) {
      const dialog=root.querySelector('dialog'); dialogFocus=button;
      dialog.querySelector('h2').textContent=root.querySelector('[data-crystal-value="updateTitle"]').textContent;
      dialog.querySelector('[data-crystal-dialog-copy]').textContent=root.querySelector('[data-crystal-value="updateCopy"]').textContent;
      dialog.querySelector('[data-crystal-dialog-version]').textContent=window.CHERRIFT_BUILD?.displayVersion || '';
      dialog.showModal(); return;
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
    set('essence',num(save.sakuraEssence));set('scrap',num(save.bag?.materials?.gearScrap ?? save.gearScrap ?? save.scrap));
    set('coins',num(save.coins)); set('gems',num(save.blossomGems ?? save.bloomGems));set('energy',`${num(save.energy)}/${num(save.energyState?.max || 50)}`);
    for(const node of top.querySelectorAll('[data-crystal-value]'))if(node.title!==node.textContent)node.title=node.textContent;
    for(const bar of document.querySelectorAll('#app .crystal-topbar')){
      if(bar===top)continue;
      for(const node of bar.querySelectorAll('[data-crystal-value]')){
        const value=top.querySelector(`[data-crystal-value="${node.dataset.crystalValue}"]`);
        if(value){if(node.textContent!==value.textContent)node.textContent=value.textContent;if(node.title!==value.title)node.title=value.title;}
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
    set('stage',$('dashboardStageV060')?.textContent || $('mobileStageTitle')?.textContent || 'CHERRIFT');
    set('journey',copy('A következő kalandod vár.','Your next adventure awaits.'));
    for (const name of ['profile','coins','gems','essence','scrap','energy','stage','version','updateTitle','updateCopy','eventTitle']) {
      const node=root.querySelector(`[data-crystal-value="${name}"]`);
      if (node && node.title !== node.textContent) node.title=node.textContent;
    }
    for (const [route,,art,hu,en] of main) {
      const node=root.querySelector(`[data-crystal-copy="${art}"]`);const value=copy(hu,en);if(node.textContent!==value)node.textContent=value;
    }
    for (const button of root.querySelectorAll('[data-crystal-route="eventHubPrebeta"]')) button.disabled=!event;
    for (const node of root.querySelectorAll('[data-crystal-status]')) {
      const enabled=node.dataset.crystalStatus!=='eventHubPrebeta' || !!event;
      const text=enabled?copy('MEGNYITÁS','EXPLORE'):copy('HAMAROSAN','COMING SOON');if(node.textContent!==text)node.textContent=text;
    }
  }
  function queue() { if (!frame && desktop()) frame=requestAnimationFrame(()=>{frame=0;sync();}); }
  function sync() {
    const active=desktop();if(document.body.classList.contains('crystal-desktop')!==active)document.body.classList.toggle('crystal-desktop',active);
    if (!active) {
      document.body.classList.remove('crystal-lobby');
      pending=0;lastFocus=null;
      if(parallaxFrame)cancelAnimationFrame(parallaxFrame);parallaxFrame=0;
      root?.remove();root=null;lastRoute='';sourceObserver?.disconnect();sourceObserver=null;
      return;
    }
    if (!root) create();
    const visiblePanel=Array.from($('app')?.children || []).some(node=>node.classList.contains('panel') && !node.classList.contains('hidden') && getComputedStyle(node).display!=='none');
    const menuVisible=!visiblePanel && !$('menu')?.classList.contains('hidden') && getComputedStyle($('menu')).display!=='none';
    root.hidden=!menuVisible;root.inert=!menuVisible;
    if(document.body.classList.contains('crystal-lobby')!==menuVisible)document.body.classList.toggle('crystal-lobby',menuVisible);
    if (menuVisible && lastRoute!=='menu') {
      delete root.dataset.leaving;root.querySelectorAll('.is-selected').forEach(b=>b.classList.remove('is-selected'));
      if(lastRoute && lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    }
    lastRoute=menuVisible?'menu':'panel';if(menuVisible)refresh();else refreshTopbar();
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
    observer=new MutationObserver(records=>{if(records.some(r=>r.target===$('app') || r.target.parentElement===$('app')))queue();});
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
    if (event.target.id === 'effectQualityV085') queue();
  });
  for(const event of ['cherrift:savechange','cherrift:languagechange','cherrift:eventchange','cherrift:prebeta-event-ready','cherrift:prebeta-ready'])window.addEventListener(event,queue);
  window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});
  window.CHERRIFT_DESKTOP_MENU=Object.freeze({sync,refresh,isDesktop:desktop});
})();
