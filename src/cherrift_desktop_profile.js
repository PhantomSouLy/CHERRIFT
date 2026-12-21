/* Crystal Identity: PC presentation over the native Profile panel.
   Identity, statistics, titles, frames and account operations retain their owners. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_PROFILE) return;
  const localPreview = Boolean(window.CHERRIFT_PREVIEW && location.hostname === '127.0.0.1');
  if(localPreview)document.documentElement.classList.add('local-details');
  const q = (s, r = document) => r?.querySelector(s);
  const qa = (s, r = document) => Array.from(r?.querySelectorAll(s) || []);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (innerWidth >= 821 && !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const reduced = () => window.UI?.save?.settings?.effectQuality==='low' || !!window.UI?.save?.settings?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visible = n => !!n && !n.hidden && !n.classList.contains('hidden') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
  const text = (n, value) => { if (n && n.textContent !== String(value)) n.textContent = value; };
  const state = { started: false, active: false, queued: false, exit: 0, hover: 0, attrs: new Map(), modal: null, returnFocus: '', painted: null, key: '', prefs: null, scenes: [] };
  const animations = new Set();
  function make(tag, cls, parent) { const n = document.createElement(tag); n.className = cls; n.dataset.cpOwned = ''; n.dataset.i18nIgnore = 'true'; parent.append(n); return n; }
  function attr(n, key, value) {
    if (!n) return;
    if (!state.attrs.has(n)) state.attrs.set(n, new Map());
    const before = state.attrs.get(n); if (!before.has(key)) before.set(key, n.getAttribute(key));
    if (value === null) n.removeAttribute(key); else if (n.getAttribute(key) !== value) n.setAttribute(key, value);
  }
  function setDisabled(button,disabled){
    if(button.disabled!==disabled)button.disabled=disabled;
  }
  function animate(n, frames, duration = 280) {
    if (!n || document.hidden || reduced()) return;
    const a = n.animate?.(frames, { duration, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (a) { animations.add(a); a.finished?.catch(() => {}).finally(() => animations.delete(a)); }
  }
  function restore() {
    state.draft=null;
    q('.cp-editor[open]')?.close();
    state.exit = 0; animations.forEach(a => a.cancel()); animations.clear();
    qa('[data-cp-owned]').forEach(n => n.remove());
    for (const [n, values] of state.attrs) for (const [key, value] of values) { if (value === null) n.removeAttribute(key); else n.setAttribute(key, value); }
    state.trigger=null;state.attrs.clear(); state.active = false; state.modal = null; state.painted = null; state.scenes = [];
    document.body.classList.remove('crystal-profile', 'cp-local');
  }
  const skinList = () => window.CHERRIFT_DATA?.skins || [];
  const fallbackArt = 'assets/ui/skins/cherry_ui_skins/optimized/base_cherry_transp_1.webp';
  const themeIds=new Set([
    'cherry_default',
    'cake_deliver_cherry',
    'kimono_cherry',
    'pajama_cherry',
    'school_uniform_cherry',
    'sport_cherry',
    'fairy_cherry',
    'beastclaw_cherry',
    'archer_cherry',
    'mage_cherry',
    'warrior_cherry',
    'ninja_cherry',
    'gunner_cherry',
    'succubus_cherry',
    'sakura_dance_cherry'
  ]);
  const asset=(id,suffix='')=>'assets/ui/profile/'+id+suffix;
  const legacyBanner='assets/ui/profile-sakura-banner.webp';
  function theme(entry){
    const key=entry.id;
    if(!themeIds.has(key)){
      const url=window.CHERRIFT_DESKTOP_SKINS?.landscapeUrl?.(entry)||asset('cherry_default','.webp');
      return {key,url,thumb:url,name:entry.name||key};
    }
    return {key,name:entry.name||key,rarity:entry.rarity,url:asset(key,'.webp'),thumb:asset(key,'-thumb.webp'),
      banner:asset(key,'-banner.webp'),bannerThumb:asset(key,'-banner-thumb.webp'),rim:asset(key,'-frame.svg')};
  }
  function decorate(el,banner,rim,small=false){
    // CSS variables resolve relative URLs from the stylesheet, not this script.
    const picture=small?banner.bannerThumb:banner.banner;
    const url=src=>src?'url("'+src.replace(/^assets\//,'')+'")':'none';
    if(el.style.getPropertyValue('--cp-picture')!==url(picture))el.style.setProperty('--cp-picture',url(picture));
    if(el.style.getPropertyValue('--cp-outline')!==url(rim.rim))el.style.setProperty('--cp-outline',url(rim.rim));
  }
  const classic={key:'sakura',name:'Sakura',banner:legacyBanner,bannerThumb:legacyBanner};
  function resolve(entries,choice){
    return entries.find(x=>x.key===choice)||entries[0];
  }
  function appearance(entries,prefs){
    return {scene:resolve(entries,prefs.scene),banner:prefs.banner==='sakura'?classic:resolve(entries,prefs.banner),rim:resolve(entries,prefs.rim)};
  }
  function choices(options,mode){
    const entries=state.scenes,prefs=preferences(), applied=appearance(entries,prefs);
    const field=mode==='background'?'scene':mode;
    const list=[{...entries[0],key:'',name:copy('Profilskin követése','Follow profile skin')},...entries];
    if(field==='banner')list.push(classic);
    const current=list.some(x=>x.key===prefs[field])?prefs[field]:'';
    for(const entry of list){
      if(field==='scene'){sceneButton(options,entry,current);continue;}
      const b=make('button','cp-preview cp-design',options);
      b.type='button';b.dataset.cpAction='style';b.dataset.field=field;b.dataset.choice=entry.key;
      b.setAttribute('aria-pressed',String(entry.key===current));
      const sample=make('i','cp-sample',b);
      decorate(sample,field==='banner'?entry:applied.banner,field==='rim'?entry:applied.rim,true);
      text(make('span','',b),entry.name);
      if(entry.rarity && entry.key)text(make('small','',b),entry.rarity);
    }
  }
  const badges = () => {
    const ids=window.UI.save.fixAchievementsClaimed;
    const claimed = new Set(Array.isArray(ids)?ids:[]);
    return (window.CHERRIFT_RUNTIME?.achievements || []).filter(d => claimed.has(d.id));
  };
  function preferences(){
    let account;
    try{account=window.CHERRIFT_AUTH?.getState?.()?.account;}catch{}
    const id = account?.id || window.UI.save.account?.id || 'guest';
    const key = 'cherrift.profile.v1.' + id;
    if(state.key !== key){
      state.draft=null;
      q('.cp-editor[open]')?.close();
      state.key=key;
      let saved;
      try{saved=JSON.parse(localStorage.getItem(key));}catch{}
      state.prefs={skin:saved?.skin||'cherry_default',frame:saved?.frame||'',title:saved?.title||'',scene:saved?.scene || '',banner:saved?.banner||'',rim:saved?.rim||'',pins:Array.isArray(saved?.pins)?saved.pins.slice(0,3):[]};
    }
    return state.draft||state.prefs;
  }
  function scenes(skin){
    const owned=new Set(Array.isArray(window.UI.save.unlockedSkins)?window.UI.save.unlockedSkins:[]);
    const items=new Map();
    for(const entry of [skin,...skinList()]){
      if(entry!==skin && !owned.has(entry.id) && entry.id!=='cherry_default')continue;
      if(!items.has(entry.id))items.set(entry.id,theme(entry));
    }
    return [...items.values()];
  }
  // Resolve only the saved showcase. Hovering an option must not fill the preload queue.
  function previewArtwork(){
    if(!desktop()||!window.UI?.save||state.draft)return [];
    const prefs=preferences(),skin=displaySkin(prefs);
    const look=appearance(scenes(skin),prefs);
    return [window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin)?.cutout||fallbackArt,
      look.scene.url,look.banner.banner,look.rim.rim].filter(Boolean);
  }
  function portrait(img,skin){
    const src=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin)?.cutout||fallbackArt;
    if(img.dataset.skin===src)return;
    const prepared=window.CHERRIFT_MENU_PRELOAD?.take(src);
    if(prepared){
      prepared.className=img.className;prepared.alt='';prepared.draggable=false;
      if(img.hasAttribute('data-cp-owned'))prepared.dataset.cpOwned='';
      img.replaceWith(prepared);img=prepared;
    }
    img.dataset.skin=src;img.decoding='async';img.hidden=false;
    img.onerror=()=>{
      if(img.getAttribute('src')!==fallbackArt)img.src=fallbackArt;
      else {img.onerror=null;img.hidden=true;}
    };
    if(!prepared)img.src=src;
  }
  function medal(button,def){
    const tier=({1:'gold',2:'silver',3:'bronze',unique:'platinum'})[def?.tier]||'gold';
    const label=def?.name || copy('Jelvény kiválasztása','Choose badge')+' '+(Number(button.dataset.slot)+1);
    button.title=label;button.setAttribute('aria-label',label);
    if(button.dataset.medal===String(def?.id))return;
    button.dataset.medal=String(def?.id);
    button.replaceChildren();
    if(def){
      const img=document.createElement('img');img.alt='';img.src='assets/ui/achievements/rank-medals/'+tier+'.webp';
      button.append(img);
    }else button.textContent='+';
  }
  function chrome(root){
    const hero=q('.profile-hero-bf',root), info=q('.profile-info-bf',root);
    if(!q('.cp-chrome',root)){
      state.draft=null;
      make('div','cp-landscape',root);
      const art=make('img','cp-room',root);art.alt='';art.draggable=false;
      make('div','cp-banner',hero).setAttribute('aria-hidden','true');
      make('header','cp-chrome',root).innerHTML='<h1></h1><button type="button" class="cp-back" data-cp-action="back"></button>';
      make('div','cp-pins',hero).innerHTML=[0,1,2].map(n=>'<button type="button" data-cp-action="pin" data-slot="'+n+'"></button>').join('');
      const customize=make('button','cp-customize',hero);customize.type='button';customize.dataset.cpAction='customize';
      const ribbon=make('button','cp-title-ribbon',info);ribbon.type='button';ribbon.dataset.cpAction='titles';
      const menu=make('dialog','cp-editor',root);
      menu.innerHTML='<header><button type="button" data-cp-action="categories">‹</button><h2 id="cpHeading"></h2><button type="button" data-cp-action="dismiss">×</button></header><nav class="cp-navigation"></nav><div class="cp-options"></div><footer><small class="cp-message" role="status"></small><button type="button" data-cp-action="save"></button></footer>';
      make('div','cp-account',root);
      menu.setAttribute('aria-labelledby','cpHeading');
      menu.addEventListener('cancel',e=>{e.preventDefault();finishEditor(menu);});
      menu.addEventListener('close',()=>{if(!menu.open && menu.isConnected && state.draft)finishEditor(menu);});
      menu.addEventListener('click',e=>{if(e.target!==menu)return;
        const r=menu.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finishEditor(menu);});
      for(const key of ['skins','background','banner','rim','frames','titles','badges','stats','redeem','account']){
        const b=make('button','',q(['stats','redeem','account'].includes(key)?'.cp-account':'.cp-navigation',root));
        b.type='button';b.dataset.cpAction=key;
      }
    }
    text(q('.cp-chrome h1',root),copy('Profil','Profile'));
    text(q('.cp-back',root),copy('‹ Vissza','‹ Back'));
    text(q('.cp-customize',root),copy('Testreszabás','Customize'));

    const menu=q('.cp-editor',root);
    q('[data-cp-action=dismiss]',menu).setAttribute('aria-label',copy('Bezárás','Close'));
    text(q('[data-cp-action=save]',menu),copy('Mentés','Save'));
    q('[data-cp-action=categories]',menu).setAttribute('aria-label',copy('Kategóriák','Categories'));
    const labels={badges:copy('Jelvények','Badges'),frames:copy('Profilképkeret','Avatar frame'),rim:copy('Kártyakeret','Card frame'),titles:copy('Cím','Title'),banner:'Banner',background:copy('Háttér','Background'),skins:copy('Cherry skinek','Cherry skins'),stats:copy('Statisztika','Stats'),redeem:copy('Kódbeváltás','Redeem code'),account:copy('Fiók','Account')};
    for(const [key,label] of Object.entries(labels))text(q('.cp-navigation [data-cp-action='+key+'],.cp-account [data-cp-action='+key+']',root),label);
    setDisabled(q('[data-cp-action=frames]',menu),typeof q('.profile-avatar-bf',root)?.onclick!=='function');
    setDisabled(q('[data-cp-action=redeem]',root),!q('#redeemBugfixModalV0941'));
    const prefs=preferences(), all=badges();
    const title=prefs.title && profileTitles().find(t=>t.id===prefs.title);
    const ribbon=q('.cp-title-ribbon',root);
    text(ribbon,prefs.title==='none'?'':title?.name || q('.profile-title-row-bf>span',root)?.textContent || copy('Nincs aktív cím','No active title'));
    setDisabled(ribbon,!q('[data-profile-title-edit]',root));
    setDisabled(q('[data-cp-action=titles]',menu),ribbon.disabled);
    if(ribbon.hidden!==(prefs.title==='none'))ribbon.hidden=prefs.title==='none';
    ribbon.dataset.cpTier=title?.rarity?.toLowerCase()||q('.profile-title-row-bf',root)?.dataset.rarity||'common';
    ribbon.title=ribbon.textContent;
    ribbon.style.setProperty('--title-size',Math.min(3.8,Math.max(2.35,76/ribbon.textContent.length))+'cqw');
    const name=q('.profile-name-row-bf h3',root);
    if(name){
      attr(name,'title',name.textContent);
      attr(root,'data-cp-long-name',name.textContent.length>14?'true':null);
    }
    for(const b of qa('.cp-pins button',root))medal(b,all.find(d=>d.id===prefs.pins[b.dataset.slot]));
    const skin=displaySkin(prefs);
    previewPortrait(root,prefs,skin);
    portrait(q('.cp-room',root),skin);
    const entries=scenes(skin);
    // Migrate explicit landscape choices made before skin-specific themes.
    if(prefs.scene && !entries.some(x=>x.key===prefs.scene)){
      const previous=skinList().find(s=>entries.some(x=>x.key===s.id) &&
        window.CHERRIFT_DESKTOP_SKINS?.landscapeUrl?.(s)?.endsWith('/'+prefs.scene+'.webp'));
      if(previous)prefs.scene=previous.id;
    }
    const {scene:selected,banner,rim}=appearance(entries,prefs);
    attr(root,'data-cp-banner',banner.key);
    attr(root,'data-cp-rim',rim.key);
    decorate(q('.cp-banner',root),banner,rim);
    const bg=q('.cp-landscape',root);
    if(bg.dataset.scene!==selected.url){
      bg.dataset.scene=selected.url;
      const prepared=window.CHERRIFT_MENU_PRELOAD?.take(selected.url);
      bg.replaceChildren();
      if(prepared){
        prepared.alt='';prepared.draggable=false;
        bg.style.backgroundImage='none';bg.append(prepared);
      }else bg.style.backgroundImage='url("'+selected.url+'")';
      animate(bg,[{opacity:.55},{opacity:1}]);
    }
    state.scenes=entries;
  }
  function sceneButton(parent,entry,current){
    const b=make('button','cp-preview',parent);b.type='button';b.dataset.cpAction='scene';b.dataset.scene=entry.key;
    b.setAttribute('aria-pressed',String(entry.key===current));b.setAttribute('aria-label',entry.name);b.title=entry.name;
    const thumbnail=make('img','',b);
    thumbnail.alt='';thumbnail.loading='lazy';thumbnail.src=entry.thumb;thumbnail.decoding='async';
    text(make('span','',b),entry.name);
  }
  function profileSkins(){
    const owned=new Set(Array.isArray(window.UI.save.unlockedSkins)?window.UI.save.unlockedSkins:[]);
    return skinList().filter(s=>s.id==='cherry_default'||owned.has(s.id));
  }
  function displaySkin(prefs){
    const owned=profileSkins();
    return owned.find(s=>s.id===prefs.skin)||owned.find(s=>s.id==='cherry_default')||owned[0]||{id:'cherry_default'};
  }
  function profileFrames(){
    const owned=new Set(window.CHERRIFT_PREBETA?.ownedFrames?.()||[]);
    return (window.CHERRIFT_BALANCE?.frames||[]).filter(f=>owned.has(f.id));
  }
  const profileTitles=()=>window.CHERRIFT_ACCOUNT_MAIL?.profileTitles?.()||[];
  function previewPortrait(root,prefs,skin){
    const avatar=q('.profile-avatar-bf',root);
    if(!avatar)return;
    const frame=profileFrames().find(f=>f.id===prefs.frame);
    const art=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    const native=q('.prebeta-avatar img:not(.prebeta-avatar-frame),.profile-avatar-image-bf',avatar);
    const usesSkin=native?.getAttribute('src')?.startsWith('assets/');
    const overlay=(cls,src)=>{
      let img=q('.'+cls,avatar);
      if(!src){img?.remove();return;}
      if(!img){img=make('img',cls,avatar);img.alt='';}
      if(img.getAttribute('src')!==src)img.src=src;
    };
    overlay('cp-portrait',usesSkin?(art?.icon||skin.icon):null);
    overlay('cp-avatar-rim',frame?.asset);
  }
  function finishEditor(menu){
    state.draft=null;
    if(menu?.open)menu.close();
    sync();
  }
  function saveDesign(menu){
    if(!state.draft || preferences()!==state.draft)return;
    const draft=state.draft;
    const status=q('.cp-message',menu);
    try{localStorage.setItem(state.key,JSON.stringify(draft));}
    catch{
      text(status,copy('Nem sikerült menteni. A böngésző tárhelye nem elérhető.','Could not save. Browser storage unavailable.'));
      return;
    }
    state.prefs={...draft,pins:[...draft.pins]};
    text(status,copy('Összeállítás mentve ✓','Showcase saved ✓'));
    q('[data-cp-action=save]',menu).disabled=true;
  }
  function dirty(menu){
    const changed=JSON.stringify(state.draft)!==JSON.stringify(state.prefs);
    q('[data-cp-action=save]',menu).disabled=!changed;
    text(q('.cp-message',menu),changed?copy('Nem mentett változtatások','Unsaved changes'):'');
  }
  function previewChoice(root,field,value){
    const menu=q('.cp-editor',root);
    if(!state.draft)return;
    state.draft[field]=value;
    for(const b of qa('.cp-options [aria-pressed]',menu)){
      b.setAttribute('aria-pressed',String((b.dataset.choice??b.dataset.scene)===value));
    }
    dirty(menu);sync();
  }
  function option(list,field,key,label,src){
    const b=make('button','cp-choice',list);b.type='button';
    b.dataset.cpAction='style';b.dataset.field=field;b.dataset.choice=key;
    b.setAttribute('aria-pressed',String((state.draft[field]||'')===key));
    if(src){
      const img=make('img','',b);img.src=src;img.alt='';img.loading='lazy';
    }
    text(make('span','',b),label);
    return b;
  }
  function editor(root,mode,slot){
    const menu=q('.cp-editor',root), options=q('.cp-options',menu);
    const current=preferences();
    if(!state.draft)state.draft={...current,pins:[...current.pins]};
    const prefs=state.draft;
    menu.dataset.view=mode;
    options.replaceChildren();
    let heading=q('[data-cp-action='+mode+']',menu)?.textContent||copy('Testreszabás','Customize');
    if(['banner','rim','background'].includes(mode)){
      choices(options,mode);
    }else if(mode==='skins'){
      const selectedId=displaySkin(prefs).id;
      for(const skin of profileSkins()){
        const art=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
        const b=option(options,'skin',skin.id,skin.name||skin.id,art?.icon||art?.thumbnail||skin.icon);
        b.setAttribute('aria-pressed',String(selectedId===skin.id));
      }
    }else if(mode==='frames'){
      option(options,'frame','',copy('Fiók alapkerete','Account frame'));
      for(const f of profileFrames())option(options,'frame',f.id,f.name,f.asset);
    }else if(mode==='titles'){
      option(options,'title','',copy('Aktív cím követése','Use equipped title'));
      option(options,'title','none',copy('Cím nélkül','No title'));
      for(const t of profileTitles())option(options,'title',t.id,t.name).dataset.cpTier=t.rarity?.toLowerCase()||'common';
    }else if(mode==='badges'){
      for(let i=0;i<3;i++){
        const b=make('button','cp-choice',options);b.type='button';b.dataset.cpAction='pin';b.dataset.slot=i;
        text(b,copy('Jelvény','Badge')+' '+(i+1)+' · '+(badges().find(d=>d.id===prefs.pins[i])?.name||copy('Üres','Empty')));
      }
    }else if(mode==='pin'){
      heading=copy('Jelvény','Badge')+' '+(Number(slot)+1);
      const all=badges();
      if(!all.length)text(make('p','',options),copy('Vedd át egy eredmény jutalmát, hogy kitűzhesd a jelvényét.','Claim an achievement reward to pin its badge.'));
      const choose=id=>{
        const pins=prefs.pins.map(old=>old===id?null:old);
        pins[slot]=id;
        prefs.pins=pins;
        for(const b of qa('.cp-badge-option',options))b.setAttribute('aria-pressed',String(b.dataset.medal===String(id)));
        clear.disabled=!id;dirty(menu);sync();
      };
      for(const def of all){
        const b=make('button','cp-badge-option cp-choice',options);b.type='button';medal(b,def);
        text(make('span','',b),def.name);
        b.setAttribute('aria-pressed',String(prefs.pins[slot]===def.id));
        b.onclick=()=>choose(def.id);
      }
      const clear=make('button','cp-choice',options);clear.type='button';text(clear,copy('Eltávolítás','Remove'));
      clear.disabled=!prefs.pins[slot];clear.onclick=()=>choose(null);
    }
    text(q('h2',menu),heading);
    const back=q('[data-cp-action=categories]',menu);
    back.hidden=mode==='customize';
    dirty(menu);
    if(!menu.open)menu.showModal?.();
    const list=mode==='customize'?q('.cp-navigation',menu):options;
    list.scrollTop=0;
    (q('[aria-pressed=true]',list)||q('button:enabled',list)||back)?.focus({preventScroll:true});
    const selected=q('[aria-pressed=true]',list);
    if(selected)list.scrollTop=Math.max(0,selected.offsetTop-list.offsetTop-8);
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
    if (!xp) { xp = make('section', 'cp-xp', q('.profile-info-bf', root)); xp.innerHTML = '<div><small></small><b></b></div><progress max="1" value="0"></progress>'; }
    const account = window.UI?.save?.account || {}, current = Math.max(0, Number(account.xp) || 0);
    const nativeNeed = Number(account.xpNext || window.CHERRIFT_BALANCE?.xpToNext?.(account.level));
    const valid = Number.isFinite(nativeNeed) && nativeNeed > 0; xp.hidden = !valid;
    if (valid) { text(q('small', xp), 'LVL '+(account.level||1)); text(q('b', xp), `${Math.floor(current)} / ${Math.floor(nativeNeed)} XP`); const progress = q('progress', xp); progress.max = nativeNeed; progress.value = Math.min(current, nativeNeed); progress.setAttribute('aria-label', copy('Szintlépési haladás', 'Level progress')); }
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
    if(state.modal?.classList.contains('cp-stats-modal'))paintRows(q('.cp-stat-list',state.modal),statRows());
  }
  function statRows(){
    let s;try{s=window.CHERRIFT_V082?.profileStatSnapshot?.();}catch{return [];}if(!s)return [];
    const overview=qa('#profileBugfixV0941 .profile-stat-bf,#profileBugfixV0941 .cp-skins-row').map(row=>[q('small,span',row)?.textContent,q('b',row)?.textContent]);
    return [...overview,...[[copy('Harci erő','Combat Power'),'power',''],[copy('Sebzés','ATK'),'damage',''],['HP','hp',''],[copy('Kritikus esély','CRIT Rate'),'crit','%'],[copy('Kritikus sebzés','CRIT DMG'),'critDamage','%'],[copy('Támadási sebesség','ATK SPD'),'attackSpeed','%'],[copy('Mozgási sebesség','Move SPD'),'move',''],[copy('Sebzéscsökkentés','DMG Reduction'),'reduction','%'],[copy('Töltési idő csökkentése','Cooldown Reduction'),'cooldown','%'],[copy('Felvételi távolság','Pickup Range'),'pickup',''],[copy('HP-regeneráció','HP Regen'),'regen','']]
      .filter(([,key])=>typeof s[key]==='number'&&Number.isFinite(s[key])).map(([label,key,unit])=>[label,new Intl.NumberFormat(window.UI?.save?.settings?.language==='en'?'en-US':'hu-HU',{maximumFractionDigits:0}).format(Math.ceil(Number(s[key].toPrecision(12))))+unit])];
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
      if(modal.id==='prebetaFrameModal'){
        text(q('h2',modal),copy('Profilkeretek','Profile Frames'));
        for(const tag of qa('.prebeta-frame-option small',modal))text(tag,tag.closest('button').disabled?copy('Zárolva','Locked'):copy('Megvan','Owned'));
        text(q('.prebeta-frame-actions [data-prebeta-close]',modal),copy('Vissza','Back'));
      }
      attr(modal, 'role', 'dialog'); attr(modal, 'aria-modal', 'true'); attr(modal, 'tabindex', '-1');
      const heading = q('h2,h3', modal); if (heading) attr(modal, 'aria-label', heading.textContent);
      if (state.modal !== modal || !modal.contains(document.activeElement)) (controls(modal)[0] || modal).focus({ preventScroll: true });
    } else if (state.modal && state.returnFocus) (state.returnFocus === 'avatar' ? q('.profile-avatar-bf', root) : state.trigger?.isConnected ? state.trigger : q(`[data-cp-action="${state.returnFocus}"]`, root))?.focus({ preventScroll: true });
    const input=modal && q('#profileDisplayNameInput',modal);
    if(input){
      let counter=q('.cp-count',modal);
      if(!counter){
        counter=make('small','cp-count',input.parentElement);
        input.after(counter);
      }
      text(counter,input.value.length+' / '+input.maxLength);
    }
    state.modal = modal;
  }
  function sync() {
    const root = q('#profileBugfixV0941');
    if (!desktop() || !visible(root)) { if (state.active) restore(); return; }
    if (!q('.profile-hero-bf', root)) return;
    // Native profile refreshes replace whole rows while the profile stays open.
    for(const node of state.attrs.keys())if(!node.isConnected)state.attrs.delete(node);
    state.active = true;
    if(!document.body.classList.contains('crystal-profile'))document.body.classList.add('crystal-profile');
    if(localPreview&&!document.body.classList.contains('cp-local'))document.body.classList.add('cp-local');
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
      if(!['close-stats','native-stats'].includes(action)){
        state.returnFocus = b.closest('.cp-editor[open]')?'customize':action;
        state.trigger = b.closest('.cp-editor[open]')?q('.cp-customize',root):b;
      }
      const menu=q('.cp-editor',root);
      if(action==='dismiss'){finishEditor(menu);return;}
      if(action==='save'){saveDesign(menu);return;}
      if(action==='categories'){editor(root,menu.dataset.view==='pin'?'badges':'customize');return;}
      if(['customize','background','banner','rim','pin','badges','skins'].includes(action) ||
         (b.closest('.cp-navigation') && ((action==='frames' && window.CHERRIFT_BALANCE?.frames) ||
         (action==='titles' && window.CHERRIFT_ACCOUNT_MAIL?.profileTitles)))){
        editor(root,action,b.dataset.slot);return;
      }
      if(action==='style' && ['banner','rim','skin','frame','title'].includes(b.dataset.field)){
        previewChoice(root,b.dataset.field,b.dataset.choice);return;
      }
      if(action==='scene'){
        previewChoice(root,'scene',b.dataset.scene);return;
      }
      if (action === 'back') back();
      else if (action === 'titles') q('[data-profile-title-edit]', root)?.click();
      else if (action === 'frames') q('.profile-avatar-bf', root)?.click();
      else if (action === 'name' || action === 'identity') q('[data-profile-name-edit]', root)?.click();
      else if (action === 'stats') openStats(root);
      else if (action === 'close-stats') q('.cp-stats-modal')?.classList.add('hidden');
      else if (action === 'native-stats') {q('.cp-stats-modal')?.classList.add('hidden');q('[data-profile-stats]',root)?.click();}
      else if (action === 'redeem') {
        const modal=q('#redeemBugfixModalV0941');
        if(modal && window.CHERRIFT_MENU_UI) window.CHERRIFT_MENU_UI.openForm(modal);
        else modal?.classList.remove('hidden');
      }
      else if (action === 'account') {
        window.UI?.open?.('settings');
        window.CHERRIFT_DESKTOP_SETTINGS?.sync?.();
        const settings=q('#settings');
        if(settings)settings.dataset.cmuOrigin='profile';
        q('[data-v060-settings="account"]',settings)?.click();
        window.CHERRIFT_DESKTOP_SETTINGS?.sync?.();
      }
      schedule();
    } else if (b.closest('.cp-chrome')) {
      if (b.dataset.crystalRoute) window.UI?.open?.(b.dataset.crystalRoute);
      else if (b.dataset.crystalTool) window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);
      else if (b.hasAttribute('data-crystal-energy')) window.CHERRIFT_PREBETA?.showEnergyModal?.();
    }
  }, true);
  document.addEventListener('input',event=>{
    if(state.active && event.target.id==='profileDisplayNameInput')schedule();
  });
  document.addEventListener('keydown', event => {
    if (!state.active || !desktop()) return;
    if(q('.cp-editor[open]') && event.key==='Escape'){
      event.preventDefault();event.stopImmediatePropagation();finishEditor(q('.cp-editor[open]'));return;
    }
    if(q('dialog[open]')) return;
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
  // Public profiles have their own DOM and consume only the public snapshot.
  function showPublic(profile,avatar){
    if(!desktop() || !profile || typeof document.createElement('dialog').showModal!=='function')return false;
    q('#cp-public')?.close();
    const modal=document.createElement('dialog');
    modal.id='cp-public';modal.className='cp-public';modal.dataset.i18nIgnore='';
    modal.innerHTML=`<div class="cp-landscape"></div><img class="cp-room" alt="">
      <header class="cp-chrome"><h1></h1><button type="button" class="cp-back"></button></header>
      <section class="profile-hero-bf">
        <div class="cp-banner"></div><div class="profile-avatar-bf"></div>
        <div class="profile-name-row-bf"><h3></h3></div><div class="cp-public-code"></div>
        <div class="cp-public-stats"></div>
      </section>`;
    const name=profile.display_name||'Cherry Player';
    text(q('h1',modal),copy('Profil','Profile'));
    modal.setAttribute('aria-label',name);
    text(q('h3',modal),name);q('h3',modal).title=name;
    modal.toggleAttribute('data-cp-long-name',name.length>14);
    text(q('.cp-public-code',modal),profile.public_code||'');
    if(avatar)q('.profile-avatar-bf',modal).append(avatar);
    const id=profile.selected_skin||profile.skin_id;
    const skin=skinList().find(s=>s.id===id && themeIds.has(id))||{id:'cherry_default'};
    const entries=[theme(skin),...skinList().filter(s=>themeIds.has(s.id)).map(theme)];
    const look=appearance(entries,{scene:profile.background_id,banner:profile.banner_id,rim:profile.card_frame_id});
    decorate(modal,look.banner,look.rim);
    q('.cp-landscape',modal).style.backgroundImage='url("'+look.scene.url+'")';
    portrait(q('.cp-room',modal),skin);
    const stats=q('.cp-public-stats',modal);
    for(const [label,value] of [[copy('Szint','Level'),profile.level],[copy('Erő','Power'),profile.power],
      [copy('Heti rekord','Best weekly'),profile.best_weekly_rank>0?'#'+profile.best_weekly_rank:'—']]){
      const cell=document.createElement('div');
      for(const [tag,v] of [['small',label],['b',value??'—']]){
        const n=document.createElement(tag);text(n,v);cell.append(n);
      }
      stats.append(cell);
    }
    const back=q('.cp-back',modal);text(back,copy('‹ Vissza','‹ Back'));
    back.onclick=()=>modal.close();
    modal.addEventListener('close',()=>modal.remove(),{once:true});
    document.body.append(modal);modal.showModal();return true;
  }
  window.CHERRIFT_DESKTOP_PROFILE = Object.freeze({ sync, isDesktop: desktop, showPublic, previewArtwork });
})();
