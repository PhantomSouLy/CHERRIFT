/* Celestial Atelier: PC-only presentation; native inventory and item actions own data. */
(() => {
  'use strict';
  if(window.CHERRIFT_DESKTOP_GEAR)return;
  const q=(s,r=document)=>r?.querySelector(s),qa=(s,r=document)=>Array.from(r?.querySelectorAll(s)||[]);
  const desktop=()=>window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ?? (innerWidth>=821 && !((navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches)&&innerHeight<=600));
  const shown=n=>n&&!n.hidden&&!n.classList.contains('hidden');
  const visible=n=>shown(n)&&getComputedStyle(n).display!=='none';
  const reduced=()=>quality()==='low'||!!window.UI?.save?.settings?.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const copy=(hu,en)=>window.UI?.save?.settings?.language==='en'?en:hu;
  const saved=new Map(),animations=new Set();let queued=false,statsDirty=true,active=false,started=false,source='',backTimer=0,lastHover=0,driftFrame=0,dx=0,dy=0,category='all',rarity='all';
  const quality=()=>['low','medium','high'].includes(window.UI?.save?.settings?.effectQuality)?window.UI.save.settings.effectQuality:'high';
  const categories=[['all','All'],['weapon','Weapon'],['armor','Armor'],['accessory','Accessory'],['set','Set']];
  const routes=[['gear','Gear'],['arsenalV070','Arsenal Upgrade'],['playerUpgrade','Player Upgrade'],['skins','Cherry Skin']];
  const statFields=[
    ['hp','HP','HP'],['damage','ATK','ATK'],['power','Erő','Power'],
    ['crit','Kritikus esély','CRIT Rate','%'],['critDamage','Kritikus sebzés','CRIT DMG','%'],
    ['attackSpeed','Támadási sebesség','ATK Speed','%'],['move','Mozgási sebesség','Move Speed'],
    ['reduction','Sebzéscsökkentés','DMG Reduction','%'],['cooldown','Töltésidő-csökkentés','Cooldown Reduction','%'],
    ['pickup','Felvételi távolság','Pickup Range'],['regen','HP-regeneráció','HP Regen']
  ];
  const statFormats={hu:new Intl.NumberFormat('hu-HU'),en:new Intl.NumberFormat('en-US')};
  const slotIcons={Helmet:'helmet',Armor:'armor',Weapon:'sword',Ring:'ring',Necklace:'necklace',Gloves:'gloves',Boots:'boots'};
  const positions=['display','position','left','right','top','bottom','width','height','min-height','min-width','transform','padding','grid-template-columns','grid-template-rows','gap','inset'];
  function clearLayout(node){if(!node)return;if(!saved.has(node))saved.set(node,node.getAttribute('style'));for(const key of positions)if(node.style.getPropertyValue(key))node.style.removeProperty(key);}
  function make(tag,cls,parent){const n=document.createElement(tag);n.className=cls;n.dataset.cgOwned='';n.dataset.i18nIgnore='true';parent.append(n);return n;}
  function animate(n,frames,duration=280){if(!n||reduced())return;const a=n.animate?.(frames,{duration,easing:'cubic-bezier(.2,.75,.25,1)'});if(a){animations.add(a);a.finished?.catch(()=>{}).finally(()=>animations.delete(a));}}
  // Reuse the native button, preserving its original save/action handler.
  const slotHistory=new Map();
  // Native inventory rendering replaces a card when its item signature changes.
  const searchIndex=new WeakMap();
  function matchesSearch(card,item,term){
    if(!term)return true;
    if(!item)return false;
    const language=copy('hu','en');
    let cached=searchIndex.get(card);
    if(!cached||cached.language!==language||cached.id!==item.id){
      const name=window.UI?.gearName?.(item);
      cached={language,id:item.id,value:normalizeSearch([
        name,item.name,item.type,item.rarity,item.slot,slotLabel[item.slot],
        window.CHERRIFT_GEAR_REWORK?.identity?.(item)?.name
      ].filter(Boolean).join(' '))};
      searchIndex.set(card,cached);
    }
    return cached.value.includes(term);
  }
  const slotLabel={Weapon:'Fegyver',Helmet:'Sisak',Armor:'Páncél',Gloves:'Kesztyű',Boots:'Csizma',Ring:'Gyűrű',Necklace:'Nyaklánc'};
  const normalizeSearch=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function upgradeSummary(body,actions){
    const slot=q('[data-gear-detail-slot]',body)?.dataset.gearDetailSlot;
    const plan=window.CHERRIFT_UI?.arsenalPlan?.(slot);
    if(!plan)return;
    const sig=JSON.stringify([slot,plan,copy('hu','en')]);
    let box=q('.cg-next',body);
    if(box?.dataset.key===sig)return;
    if(!box){box=make('section','cg-next',body);actions.before(box);}
    box.dataset.key=sig;box.replaceChildren();
    make('strong','',box).textContent='Arsenal · '+copy(slotLabel[slot]||slot,slot)+' · Lv. '+plan.level+
      (plan.level>=plan.cap?' · MAX':' → '+plan.next);
    if(plan.level>=plan.cap)return;
    make('span','',box).textContent=copy('Szorzó','Multiplier')+'  '+plan.current+' → '+plan.projected;
    const costs=make('div','cg-materials',box);
    for(const row of plan.rows){
      const label=make('span','',costs);
      label.textContent=row.label+' ×'+row.need;
      if(row.missing){label.dataset.short='';label.textContent+=copy(' (hiányzik ',' (missing ')+row.missing+')';}
    }
  }
  function detail(){
    const modal=q('#gearModalV0560');if(!shown(modal))return;
    const body=q('#gearModalBodyV0560',modal);if(!body)return;
    const name=q('.gear-detail-head-v0560 h3',body),lock=q('[data-v0560-action="lock"]',body),actions=q('.gear-detail-actions-v0560',body);
    if(!name||!lock||!actions)return;
    const locked=lock.getAttribute('aria-pressed')==='true';
    if(!lock.classList.contains('cg-inline-lock'))lock.classList.add('cg-inline-lock');
    const label=locked?copy('Feloldás','Unlock'):copy('Zárolás','Lock');
    if(lock.title!==label)lock.title=label;
    if(name.nextElementSibling!==lock)name.after(lock);
    if(lock.getAttribute('aria-label')!==label)lock.setAttribute('aria-label',label);
    upgradeSummary(body,actions);
  }
  function restoreDetail(){
    const body=q('#gearModalBodyV0560');if(!body)return;
    const lock=q('.cg-inline-lock',body),actions=q('.gear-detail-actions-v0560',body);
    if(lock&&actions){actions.append(lock);lock.classList.remove('cg-inline-lock');lock.removeAttribute('title');lock.removeAttribute('aria-label');}
  }
  const nativeTools=new Map();
  function dockTools(zone){
    for(const node of [q('.gear-inventory-tools-v0560',zone),q('#gearBulkToolsV082',zone)]){
      if(!node||node.parentElement===zone)continue;
      if(!nativeTools.has(node))nativeTools.set(node,{parent:node.parentElement,next:node.nextSibling});
      zone.append(node);
    }
    const picks=q('.gear-selection-picks-v096',zone);
    const selecting=!!picks&&!picks.classList.contains('hidden');
    if(zone.dataset.cgSelecting!==String(selecting))zone.dataset.cgSelecting=String(selecting);
  }
  function restoreTools(){
    for(const [node,{parent,next}] of [...nativeTools].reverse())if(node.isConnected&&parent.isConnected)parent.insertBefore(node,next?.parentNode===parent?next:null);
    nativeTools.clear();const zone=q('#gearInventoryZoneV0560');if(zone)delete zone.dataset.cgSelecting;
  }
  function restore(){slotHistory.clear();restoreDetail();restoreTools();animations.forEach(a=>a.cancel());animations.clear();backTimer=0;document.body.classList.remove('celestial-gear');qa('[data-cg-owned]').forEach(n=>n.remove());for(const [node,style]of saved){if(node.isConnected){if(style===null)node.removeAttribute('style');else node.setAttribute('style',style);}}saved.clear();active=false;source='';category='all';rarity='all';delete document.body.dataset.cgQuality;const root=q('#gear');if(root){root.style.removeProperty('--cg-x');root.style.removeProperty('--cg-y');}if(driftFrame)cancelAnimationFrame(driftFrame);driftFrame=0;qa('.cg-filtered').forEach(n=>n.classList.remove('cg-filtered'));if(!desktop())window.CHERRIFT_V060?.ensureGearLayout?.();}
  function chrome(root){
    let header=q('.cg-chrome',root);
    if(!header){header=make('header','cg-chrome',root);const back=make('button','cg-back',header);back.type='button';back.dataset.cgBack='';const scene=make('div','cg-scene',root);scene.setAttribute('aria-hidden','true');make('div','cg-landscape',scene);const room=make('div','cg-room',root);room.setAttribute('aria-hidden','true');const nav=make('nav','cg-bottom',root);nav.setAttribute('aria-label',copy('Felszerelés menü','Gear navigation'));for(const [route,label] of routes){const btn=make('button','cg-nav-button',nav);btn.type='button';btn.dataset.cgRoute=route;btn.textContent=copy(({gear:'Felszerelés',arsenalV070:'Arsenal',playerUpgrade:'Fejlesztés',skins:'Cherry skinek'})[route],label);if(route==='gear')btn.setAttribute('aria-current','page');}}
    const backLabel=copy('Vissza','Back');if(q('.cg-back',header).textContent!==backLabel)q('.cg-back',header).textContent=backLabel;
    if(document.body.dataset.cgQuality!==quality()){document.body.dataset.cgQuality=quality();if(quality()==='low'){root.style.removeProperty('--cg-x');root.style.removeProperty('--cg-y');}}
    const original=q('#crystalDesktopMenu>.crystal-topbar');if(original&&header.dataset.signature!==original.innerHTML){q('.crystal-topbar',header)?.remove();const clone=original.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));header.append(clone);header.dataset.signature=original.innerHTML;}
  }
  function hero(root){
    const stage=q('#gearStageV0560',root);if(!stage)return;
    clearLayout(stage);
    for(const slot of qa('[data-v0560-slot]',stage)){
      clearLayout(slot);
      const key=slot.dataset.v0560Slot, existing=q('.cg-empty-icon',slot);
      const equipped=window.UI?.save?.equipped?.[key];
      if(slotHistory.has(key)&&slotHistory.get(key)!==equipped?.id)window.CHERRIFT_UI?.animate?.(slot,'success');
      slotHistory.set(key,equipped?.id);
      if(equipped||!slotIcons[key]){
        existing?.remove();
        continue;
      }
      const img=existing||make('img','cg-empty-icon',slot);
      const src=`assets/ui/arsenal-slots/${slotIcons[key]}.webp`;
      if(img.getAttribute('src')!==src){img.src=src;img.alt='';img.draggable=false;}
    }
    // The roster selection is a preview; only save.selectedSkin is equipped.
    const skin=window.CHERRIFT_DATA?.skins?.find(s=>s.id===window.UI?.save?.selectedSkin)||window.CHERRIFT_DATA?.skins?.[0];if(!skin)return;
    const assets=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    const path=assets?.cutout || assets?.splash || skin.splash || skin.icon;
    let image=q('.cg-hero',stage);if(!image){image=make('img','cg-hero',stage);image.alt='';image.draggable=false;image.decoding='async';}
    image.classList.toggle('cg-cutout',Boolean(assets?.cutout)&&image.getAttribute('src')===path);
    if(source!==path||image.dataset.skinId!==skin.id){
      source=path;image.dataset.skinId=skin.id;image.hidden=false;
      image.classList.toggle('cg-cutout',Boolean(assets?.cutout));
      image.onerror=()=>{
        const fallback=skin.splash||skin.icon;
        image.classList.remove('cg-cutout');
        if(fallback&&image.getAttribute('src')!==fallback)image.src=fallback;
        else {image.onerror=null;image.hidden=true;}
      };
      image.src=path;
      animate(image,[{opacity:0,transform:'translate3d(15px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],380);}
    let caption=q('.cg-caption',root);if(!caption){caption=make('div','cg-caption',root);caption.innerHTML='<small>CURRENT CHERRY</small><h2></h2><p></p><button type="button" data-cg-change></button>';}
    const captionLabel=copy('AKTÍV CHERRY','CURRENT CHERRY');
    if(q('small',caption).textContent!==captionLabel)q('small',caption).textContent=captionLabel;
    if(q('h2',caption).textContent!==skin.name)q('h2',caption).textContent=skin.name;
    const changeLabel=copy('CHERRY VÁLASZTÁSA','CHANGE CHERRY');if(q('[data-cg-change]',caption).textContent!==changeLabel)q('[data-cg-change]',caption).textContent=changeLabel;
    const rarity=skin.rarity||'';if(q('p',caption).textContent!==rarity)q('p',caption).textContent=rarity;
  }
  function overview(root){
    let pane=q('.cg-overview',root);
    if(!pane){
      pane=make('aside','cg-overview',root);
      pane.innerHTML='<h2></h2><dl class="cg-stats"></dl>';
    }
    const title=copy('Statisztika','Stats');
    const heading=q('h2',pane);
    if(heading.textContent!==title)heading.textContent=title;
    const stats=window.CHERRIFT_V082?.profileStatSnapshot?.();
    const format=statFormats[copy('hu','en')];
    const rows=statFields
      .filter(([key])=>Number.isFinite(stats?.[key]))
      .map(([key,hu,en,unit=''])=>[copy(hu,en),format.format(Math.ceil(Number(stats[key].toPrecision(12))))+unit]);
    const list=q('.cg-stats',pane),signature=JSON.stringify(rows);
    if(list.dataset.signature===signature)return;
    const fragment=document.createDocumentFragment();
    for(const [label,value] of rows){
      const name=document.createElement('dt'),number=document.createElement('dd');
      name.textContent=label;
      number.textContent=value;
      fragment.append(name,number);
    }
    list.replaceChildren(fragment);
    list.dataset.signature=signature;
  }
  function filterChanged(){
    const grid=q('#gearInventoryGridV0560');
    if(grid)grid.scrollTop=0;
    schedule();
  }
  function inventory(root){
    const zone=q('#gearInventoryZoneV0560',root);if(!zone)return;dockTools(zone);
    let controls=q('.cg-controls',zone);
    if(!controls){
      controls=make('div','cg-controls',zone);
      make('h2','cg-inventory-title',controls);
      const filters=make('div','cg-categories',controls);
      for(const [key,label] of categories){
        const btn=make('button','cg-category',filters);
        btn.type='button';
        btn.dataset.cgCategory=key;
        btn.textContent=copy(({all:'Mind',weapon:'Fegyver',armor:'Páncél',accessory:'Ékszer',set:'Szett'})[key],label);
      }
      const select=make('select','cg-rarity',controls);
      select.setAttribute('aria-label',copy('Ritkaság','Rarity'));
      for(const value of ['all','uncommon','common','rare','epic','legendary']){
        const opt=document.createElement('option');
        opt.value=value;
        opt.textContent=value==='all'?copy('Minden ritkaság','All rarities'):value[0].toUpperCase()+value.slice(1);
        select.append(opt);
      }
      select.addEventListener('change',()=>{rarity=select.value;filterChanged();});
    }
    for(const btn of qa('[data-cg-category]',controls))if(btn.getAttribute('aria-pressed')!==String(btn.dataset.cgCategory===category))btn.setAttribute('aria-pressed',String(btn.dataset.cgCategory===category));
    const select=q('.cg-rarity',controls);if(select.value!==rarity)select.value=rarity;
    // Keep a presentation-owned sort button independent of legacy header rebuilds.
    let sort=q('.cg-sort',controls);
    if(!sort){sort=make('button','cg-sort',controls);sort.type='button';sort.addEventListener('click',()=>{q('#gearSortV0560',zone)?.click();schedule();});}
    const nativeSort=q('#gearSortV0560',zone);
    const mode=nativeSort?.dataset.sort||'power';
    const sortLabel=({power:copy('Erő ↓','Power ↓'),rarity:copy('Ritkaság ↓','Rarity ↓'),level:copy('Szint ↓','Level ↓')})[mode]||copy('Erő ↓','Power ↓');
    if(sort.textContent!==sortLabel)sort.textContent=sortLabel;
    if(sort.disabled!==!nativeSort)sort.disabled=!nativeSort;
    if(sort.dataset.sort!==mode)sort.dataset.sort=mode;
    const sortAria=copy('Rendezés: ','Sort: ')+sortLabel;
    if(sort.getAttribute('aria-label')!==sortAria)sort.setAttribute('aria-label',sortAria);
    let search=q('.cg-search',zone);
    if(!search){
      const field=make('div','cg-search-field',zone);
      search=make('input','cg-search',field);
      search.type='search';search.maxLength=80;search.autocomplete='off';
      search.addEventListener('input',filterChanged);
      const clear=make('button','cg-clear',field);
      clear.type='button';clear.textContent='×';
      clear.addEventListener('click',()=>{search.value='';filterChanged();search.focus({preventScroll:true});});
    }
    const clear=q('.cg-clear',zone);
    if(clear.hidden!==!search.value)clear.hidden=!search.value;
    clear.setAttribute('aria-label',copy('Keresés törlése','Clear search'));
    const placeholder=copy('Keresés a felszerelések között…','Search equipment…');
    if(search.placeholder!==placeholder){
      search.placeholder=placeholder;
      search.setAttribute('aria-label',placeholder);
    }
    const term=normalizeSearch(search.value);
    let shown=0;
    const items=new Map((window.UI?.save?.inventory||[]).filter(Boolean).map(item=>[String(item.id),item]));
    for(const card of qa('[data-v0560-item-id]',q('#gearInventoryGridV0560',root))){
      const item=items.get(card.dataset.v0560ItemId);
      const slot=item?.slot;
      const match=category==='all'||category==='weapon'&&slot==='Weapon'||category==='armor'&&['Helmet','Armor','Gloves','Boots'].includes(slot)||category==='accessory'&&['Ring','Necklace'].includes(slot)||category==='set'&&Boolean(item?.setId||window.CHERRIFT_GEAR_REWORK?.identity?.(item)?.setId);
      const filtered=!match||(rarity!=='all'&&String(item?.rarity).toLowerCase()!==rarity)||!matchesSearch(card,item,term);
      if(card.classList.contains('cg-filtered')!==filtered)card.classList.toggle('cg-filtered',filtered);
      if(!filtered)shown++;
      if(item&&!q('.cg-item-rarity',card)){
        const label=make('span','cg-item-rarity',card);
        label.textContent=item.rarity||'Common';
      }
    }
    const title=q('.cg-inventory-title',controls);
    const heading=copy('Felszerelések','Inventory')+' · '+shown+' / '+items.size;
    if(title.textContent!==heading)title.textContent=heading;
    let empty=q('.cg-empty-search',zone);
    if(!shown&&items.size){
      if(!empty){empty=make('p','cg-empty-search',zone);empty.setAttribute('role','status');}
      const prompt=copy('Nincs találat.','No matches.');
      if(empty.textContent!==prompt)empty.textContent=prompt;
    }else empty?.remove();
    if(zone.dataset.cgSelecting==='true')window.CHERRIFT_V082?.reconcileGearSelection?.();
  }
  function sync(refreshStats=true){
    const root=q('#gear');if(!desktop()||!shown(root)||document.body.classList.contains('is-playing')){if(active)restore();return;}
    const entering=!active;
    active=true;
    for(const node of saved.keys())if(!node.isConnected)saved.delete(node);
    if(entering)document.body.classList.add('celestial-gear');
    chrome(root);
    hero(root);
    if(entering||statsDirty||refreshStats){
      statsDirty=false;
      overview(root);
    }
    inventory(root);
    detail();
  }
  function schedule(){
    if(queued||window.CHERRIFT_LAYOUT?.isPhone&&!desktop())return;
    queued=true;
    queueMicrotask(()=>{
      queued=false;
      if(window.document?.body)sync(false);
    });
  }
  function scheduleStats(){
    statsDirty=true;
    schedule();
  }
  function back(){if(backTimer||!desktop()||!shown(q('#gear')))return;backTimer=1;try{window.UI?.open?.('menu');sync();}finally{backTimer=0;}}
  function start(){
    if(started||window.CHERRIFT_LAYOUT?.isPhone&&!desktop())return;
    const root=q('#gear');
    if(!root)return;
    started=true;
    const observer=new MutationObserver(records=>{
      if(records.some(({target,type,attributeName})=>
        !target.closest?.('[data-cg-owned]')&&(
          type==='childList'||target===root||
          attributeName==='class'&&target.matches?.('.gear-selection-picks-v096,.gear-selection-actions-v096')||
          attributeName==='data-sort'&&target.id==='gearSortV0560'||
          attributeName==='style'&&(target.id==='gearStageV0560'||target.hasAttribute?.('data-v0560-slot'))&&positions.some(key=>target.style.getPropertyValue(key))
        )
      ))schedule();
    });
    observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','data-sort']});
    const modal=q('#gearModalV0560');
    if(modal){
      const modalObserver=new MutationObserver(()=>{
        if(active&&desktop()&&window.document?.body)detail();
      });
      modalObserver.observe(modal,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
    }
    sync();
  }
  document.addEventListener('click',event=>{if(!active||!desktop())return;const b=event.target.closest('button');if(!b)return;if(b.hasAttribute('data-cg-back'))back();else if(b.dataset.cgRoute){if(b.dataset.cgRoute!=='gear'){q('#gearModalV0560:not(.hidden) .gear-modal-close-v0560')?.click();window.UI?.open?.(b.dataset.cgRoute);sync();}}else if(b.dataset.cgCategory){category=b.dataset.cgCategory;q('#gear [data-v0560-filter="all"]')?.click();filterChanged();}else if(b.hasAttribute('data-v0560-slot')&&!window.UI?.save?.equipped?.[b.dataset.v0560Slot]){category='all';rarity='all';schedule();}else if(b.hasAttribute('data-cg-change'))window.UI?.open?.('skins');else if(b.closest('.cg-chrome')){if(b.dataset.crystalRoute)window.UI?.open?.(b.dataset.crystalRoute);else if(b.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);else if(b.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();}},true);
  document.addEventListener('pointerover',event=>{if(!active||!desktop())return;const b=event.target.closest('#gear button,#gearModalV0560 button');if(b&&!b.disabled&&!b.contains(event.relatedTarget)&&performance.now()-lastHover>100){lastHover=performance.now();if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.();}},{passive:true});
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.repeat||!active||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
    if(shown(q('#gearModalV0560'))||q('dialog[open],#obtainedOverlayV098.open')||
      qa('[role=dialog][aria-modal=true]:not(#obtainedOverlayV098),.prebeta-frame-modal').some(visible))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(q('#gearBulkToolsV082 .gear-selection-actions-v096:not(.hidden)'))window.CHERRIFT_V082?.clearGearSelection?.();
    else back();
  },true);
  document.addEventListener('pointermove',event=>{if(!active||!desktop()||window.CHERRIFT_LAYOUT?.isPhone||reduced()||quality()==='low'||event.pointerType!=='mouse')return;dx=(event.clientX/Math.max(1,innerWidth)-.5)*22;dy=(event.clientY/Math.max(1,innerHeight)-.5)*14;if(!driftFrame)driftFrame=requestAnimationFrame(()=>{driftFrame=0;if(!active)return;const root=q('#gear');root?.style.setProperty('--cg-x',dx.toFixed(2)+'px');root?.style.setProperty('--cg-y',dy.toFixed(2)+'px');});},{passive:true});
  window.addEventListener('resize',schedule,{passive:true});for(const e of ['cherrift:languagechange','cherrift:savechange'])window.addEventListener(e,scheduleStats);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});window.CHERRIFT_DESKTOP_GEAR=Object.freeze({sync,isDesktop:desktop});
})();
