/* Celestial Atelier: PC-only presentation; native inventory and item actions own data. */
(() => {
  'use strict';
  if(window.CHERRIFT_DESKTOP_GEAR)return;
  const q=(s,r=document)=>r?.querySelector(s),qa=(s,r=document)=>Array.from(r?.querySelectorAll(s)||[]);
  const desktop=()=>window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ?? (innerWidth>=821 && !((navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches)&&innerHeight<=600));
  const visible=n=>n&&!n.classList.contains('hidden')&&!n.hidden&&getComputedStyle(n).display!=='none';
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const copy=(hu,en)=>window.UI?.save?.settings?.language==='en'?en:hu;
  const saved=new Map(),animations=new Set();let queued=false,active=false,started=false,source='',backTimer=0,lastHover=0,driftFrame=0,dx=0,dy=0,category='all',rarity='all',view='inventory';
  const quality=()=>['low','medium','high'].includes(window.UI?.save?.settings?.effectQuality)?window.UI.save.settings.effectQuality:'high';
  const categories=[['all','All'],['weapon','Weapon'],['armor','Armor'],['accessory','Accessory'],['set','Set']];
  const routes=[['gear','Gear'],['arsenalV070','Arsenal Upgrade'],['playerUpgrade','Player Upgrade'],['skins','Cherry Skin']];
  const core={Helmet:'helmet',Armor:'chestplate',Weapon:'weapon',Ring:'ring',Necklace:'necklance',Gloves:'glove',Boots:'boots'};
  const positions=['display','position','left','right','top','bottom','width','height','min-height','min-width','transform','padding','grid-template-columns','grid-template-rows','gap','inset'];
  function clearLayout(node){if(!node)return;if(!saved.has(node))saved.set(node,node.getAttribute('style'));for(const key of positions)if(node.style.getPropertyValue(key))node.style.removeProperty(key);}
  function make(tag,cls,parent){const n=document.createElement(tag);n.className=cls;n.dataset.cgOwned='';n.dataset.i18nIgnore='true';parent.append(n);return n;}
  function animate(n,frames,duration=280){if(!n||reduced())return;const a=n.animate?.(frames,{duration,easing:'cubic-bezier(.2,.75,.25,1)'});if(a){animations.add(a);a.finished?.catch(()=>{}).finally(()=>animations.delete(a));}}
  // Reuse the native button, preserving its original save/action handler.
  function detail(){
    const modal=q('#gearModalV0560');if(!visible(modal))return;
    const body=q('#gearModalBodyV0560',modal);if(!body)return;
    const name=q('.gear-detail-head-v0560 h3',body),lock=q('[data-v0560-action="lock"]',body),actions=q('.gear-detail-actions-v0560',body);
    if(!name||!lock||!actions)return;
    const locked=/^(unlock|feloldás)$/i.test(lock.textContent.trim());
    if(!lock.classList.contains('cg-inline-lock'))lock.classList.add('cg-inline-lock');
    if(lock.dataset.cgLocked!==String(locked))lock.dataset.cgLocked=String(locked);
    if(lock.getAttribute('aria-pressed')!==String(locked))lock.setAttribute('aria-pressed',String(locked));
    const label=locked?copy('Feloldás','Unlock'):copy('Zárolás','Lock');
    if(lock.title!==label)lock.title=label;
    if(name.nextElementSibling!==lock)name.after(lock);
  }
  function restoreDetail(){
    const body=q('#gearModalBodyV0560');if(!body)return;
    const lock=q('.cg-inline-lock',body),actions=q('.gear-detail-actions-v0560',body);
    if(lock&&actions){actions.append(lock);lock.classList.remove('cg-inline-lock');delete lock.dataset.cgLocked;lock.removeAttribute('aria-pressed');lock.removeAttribute('title');}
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
  function restore(){restoreDetail();restoreTools();animations.forEach(a=>a.cancel());animations.clear();backTimer=0;document.body.classList.remove('celestial-gear');qa('[data-cg-owned]').forEach(n=>n.remove());for(const [node,style]of saved){if(node.isConnected){if(style===null)node.removeAttribute('style');else node.setAttribute('style',style);}}saved.clear();active=false;source='';category='all';rarity='all';view='inventory';delete document.body.dataset.cgQuality;const root=q('#gear');if(root){delete root.dataset.cgView;root.style.removeProperty('--cg-x');root.style.removeProperty('--cg-y');}if(driftFrame)cancelAnimationFrame(driftFrame);driftFrame=0;qa('.cg-filtered').forEach(n=>n.classList.remove('cg-filtered'));if(!desktop())window.CHERRIFT_V060?.ensureGearLayout?.();}
  function chrome(root){
    let header=q('.cg-chrome',root);
    if(!header){header=make('header','cg-chrome',root);const back=make('button','cg-back',header);back.type='button';back.dataset.cgBack='';const scene=make('div','cg-scene',root);scene.setAttribute('aria-hidden','true');make('div','cg-landscape',scene);const room=make('div','cg-room',root);room.setAttribute('aria-hidden','true');const nav=make('nav','cg-bottom',root);nav.setAttribute('aria-label','Gear navigation');for(const [route,label] of routes){const btn=make('button','cg-nav-button',nav);btn.type='button';btn.dataset.cgRoute=route;btn.textContent=label;if(route==='gear')btn.setAttribute('aria-current','page');}}
    const backLabel=copy('Vissza','Back');if(q('.cg-back',header).textContent!==backLabel)q('.cg-back',header).textContent=backLabel;
    if(document.body.dataset.cgQuality!==quality()){document.body.dataset.cgQuality=quality();if(quality()==='low'){root.style.removeProperty('--cg-x');root.style.removeProperty('--cg-y');}}
    const original=q('#crystalDesktopMenu>.crystal-topbar');if(original&&header.dataset.signature!==original.innerHTML){q('.crystal-topbar',header)?.remove();const clone=original.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));header.append(clone);header.dataset.signature=original.innerHTML;}
  }
  function hero(root){
    const stage=q('#gearStageV0560',root);if(!stage)return;
    clearLayout(stage);qa('[data-v0560-slot]',stage).forEach(slot=>{clearLayout(slot);if(!window.UI?.save?.equipped?.[slot.dataset.v0560Slot]&&!q('.cg-empty-icon',slot)){const img=make('img','cg-empty-icon',slot);img.src=`assets/items/cores/${core[slot.dataset.v0560Slot]}_core.png`;img.alt='';}});
    // The roster selection is a preview; only save.selectedSkin is equipped.
    const skin=window.CHERRIFT_DATA?.skins?.find(s=>s.id===window.UI?.save?.selectedSkin)||window.CHERRIFT_DATA?.skins?.[0];if(!skin)return;
    const assets=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    const path=assets?.cutout || assets?.splash || skin.splash || skin.icon;
    let image=q('.cg-hero',stage);if(!image){image=make('img','cg-hero',stage);image.alt='';image.draggable=false;image.decoding='async';}
    image.classList.toggle('cg-cutout',Boolean(assets?.cutout));
    if(source!==path||image.dataset.skinId!==skin.id){source=path;image.src=path;image.dataset.skinId=skin.id;image.onerror=()=>{if(image.getAttribute('src')!==(skin.splash||skin.icon)){image.classList.remove('cg-cutout');image.src=skin.splash||skin.icon;}};animate(image,[{opacity:0,transform:'translate3d(15px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],380);}
    let caption=q('.cg-caption',root);if(!caption){caption=make('div','cg-caption',root);caption.innerHTML='<small>CURRENT CHERRY</small><h2></h2><p></p><button type="button" data-cg-change></button>';}
    if(q('h2',caption).textContent!==skin.name)q('h2',caption).textContent=skin.name;
    const changeLabel=copy('CHERRY VÁLASZTÁSA','CHANGE CHERRY');if(q('[data-cg-change]',caption).textContent!==changeLabel)q('[data-cg-change]',caption).textContent=changeLabel;
    const rarity=skin.rarity||'';if(q('p',caption).textContent!==rarity)q('p',caption).textContent=rarity;
  }
  function overview(root){
    let pane=q('.cg-overview',root);
    if(!pane){pane=make('aside','cg-overview',root);pane.innerHTML='<small>YOUR LOADOUT</small><h2></h2><div class="cg-stats"></div><div class="cg-equipped"></div><div class="cg-sets"></div><p class="cg-hint"></p>';}
    const title=copy('Felszerelés','Equipment');if(q('h2',pane).textContent!==title)q('h2',pane).textContent=title;
    const summary=q('.gear-summary-v0560',root);const stats=q('.cg-stats',pane);const statHtml=summary?.innerHTML.replace(/\s+id="[^"]*"/g,'')||'';if(stats.innerHTML!==statHtml)stats.innerHTML=statHtml;
    const list=q('.cg-equipped',pane),slots=qa('[data-v0560-slot]',root);
    const signature=copy('hu','en')+';'+slots.map(n=>n.dataset.slotRender+'|'+n.textContent).join(';');
    if(list.dataset.signature!==signature){list.replaceChildren();for(const slot of slots){const b=document.createElement('button');b.type='button';b.dataset.cgSlot=slot.dataset.v0560Slot;const icon=q('.gear-slot-icon-v0560,.gear-slot-icon-v0932',slot);if(icon){const clone=icon.cloneNode(true);clone.removeAttribute('style');if(!window.UI?.save?.equipped?.[slot.dataset.v0560Slot]){clone.replaceChildren();const img=document.createElement('img');img.src=`assets/items/cores/${core[slot.dataset.v0560Slot]}_core.png`;img.alt='';clone.append(img);}b.append(clone);}const label=document.createElement('span');label.textContent=copy(({Helmet:'Sisak',Armor:'Páncél',Weapon:'Fegyver',Ring:'Gyűrű',Necklace:'Nyaklánc',Gloves:'Kesztyű',Boots:'Csizma'})[slot.dataset.v0560Slot],slot.dataset.v0560Slot);const state=document.createElement('small');state.textContent=window.UI?.save?.equipped?.[slot.dataset.v0560Slot]?copy('Felszerelve','Equipped'):copy('Üres','Empty');b.append(label,state);list.append(b);}list.dataset.signature=signature;}
    const setPane=q('.cg-sets',pane),G=window.CHERRIFT_GEAR_REWORK;
    const sets=G?.activeSets?.(window.UI?.save?.equipped||{})||[];
    const setText=sets.map(s=>(G?.sets?.find(x=>x.id===s.setId)?.name||s.setId)+' · '+s.count+'/4 · '+(s.four?'2/4 + 4/4':s.two?'2/4':'—')).join('\n');
    if(setPane.dataset.signature!==setText){setPane.dataset.signature=setText;setPane.replaceChildren();const h=document.createElement('h3');h.textContent='Set Bonus';setPane.append(h);for(const line of setText.split('\n').filter(Boolean)){const p=document.createElement('p');p.textContent=line;setPane.append(p);}if(!setText){const p=document.createElement('p');p.textContent=copy('Nincs aktív szett','No active set');setPane.append(p);}}
    const hint=copy('Válassz egy tárgyat az adataihoz, vagy húzd a megfelelő helyre.','Select an item to inspect, or drag it to its equipment slot.');if(q('.cg-hint',pane).textContent!==hint)q('.cg-hint',pane).textContent=hint;
  }
  function inventory(root){
    const zone=q('#gearInventoryZoneV0560',root);if(!zone)return;dockTools(zone);
    let controls=q('.cg-controls',zone);
    if(!controls){controls=make('div','cg-controls',zone);const tabs=make('div','cg-view-tabs',controls);for(const [key,label] of [['inventory','Inventory'],['loadout','Loadout']]){const btn=make('button','cg-view-button',tabs);btn.type='button';btn.dataset.cgViewButton=key;btn.textContent=label;}const filters=make('div','cg-categories',controls);for(const [key,label] of categories){const btn=make('button','cg-category',filters);btn.type='button';btn.dataset.cgCategory=key;btn.textContent=label;}const select=make('select','cg-rarity',controls);select.setAttribute('aria-label','Rarity');for(const value of ['all','common','rare','epic','legendary']){const opt=document.createElement('option');opt.value=value;opt.textContent=value==='all'?'Rarity: All':value[0].toUpperCase()+value.slice(1);select.append(opt);}select.addEventListener('change',()=>{rarity=select.value;schedule();});const loadout=make('div','cg-loadout-list',zone);loadout.setAttribute('aria-label','Equipped gear');}
    if(root.dataset.cgView!==view)root.dataset.cgView=view;
    for(const btn of qa('[data-cg-view-button]',controls))if(btn.getAttribute('aria-pressed')!==String(btn.dataset.cgViewButton===view))btn.setAttribute('aria-pressed',String(btn.dataset.cgViewButton===view));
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
    sort.setAttribute('aria-label',copy('Rendezés: ','Sort: ')+sortLabel);
    const loadout=q('.cg-loadout-list',zone),equipped=q('.cg-equipped',root);if(equipped&&loadout.dataset.signature!==equipped.dataset.signature){loadout.replaceChildren(...Array.from(equipped.children,n=>n.cloneNode(true)));loadout.dataset.signature=equipped.dataset.signature;}
    let search=q('.cg-search',zone);if(!search){search=make('input','cg-search',zone);search.type='search';search.maxLength=80;search.autocomplete='off';search.addEventListener('input',schedule);}
    search.placeholder=copy('Keresés a felszerelések között…','Search equipment…');search.setAttribute('aria-label',search.placeholder);
    const term=search.value.trim().toLocaleLowerCase();
    for(const card of qa('[data-v0560-item-id]',q('#gearInventoryGridV0560',root))){const item=window.UI?.save?.inventory?.find(i=>i.id===card.dataset.v0560ItemId);const name=item?(window.UI?.gearName?.(item)||`${item.rarity} ${item.type} ${item.slot}`):'';const slot=item?.slot;const match=category==='all'||category==='weapon'&&slot==='Weapon'||category==='armor'&&['Helmet','Armor','Gloves','Boots'].includes(slot)||category==='accessory'&&['Ring','Necklace'].includes(slot)||category==='set'&&Boolean(item?.setId||window.CHERRIFT_GEAR_REWORK?.identity?.(item)?.setId);const filtered=!match||(rarity!=='all'&&String(item?.rarity).toLowerCase()!==rarity)||(!!term&&!name.toLocaleLowerCase().includes(term));if(card.classList.contains('cg-filtered')!==filtered)card.classList.toggle('cg-filtered',filtered);if(item&&!q('.cg-item-rarity',card)){const label=make('span','cg-item-rarity',card);label.textContent=item.rarity||'Common';}}
  }
  function sync(){
    const root=q('#gear');if(!desktop()||!visible(root)||document.body.classList.contains('is-playing')){if(active)restore();return;}
    const entering=!active;active=true;for(const node of saved.keys())if(!node.isConnected)saved.delete(node);if(!document.body.classList.contains('celestial-gear'))document.body.classList.add('celestial-gear');chrome(root);hero(root);overview(root);inventory(root);detail();
    // The original item modal is visually docked in the right column. Its actions are unchanged.
    // Keep inventory stable during save refreshes.
  }
  function schedule(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;if(queued)return;queued=true;queueMicrotask(()=>{queued=false;if(!window.document?.body)return;sync();});}
  function back(){if(backTimer||!desktop()||!visible(q('#gear')))return;backTimer=1;try{window.UI?.open?.('menu');sync();}finally{backTimer=0;}}
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;if(started)return;started=true;const root=q('#gear');if(!root)return;const observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('[data-cg-owned]') && (r.type==='childList'||r.target===q('#gear')||r.target===q('#gearModalV0560')||r.target===root || ((r.attributeName==='class' && r.target.matches?.('.gear-selection-picks-v096,.gear-selection-actions-v096')) || (r.attributeName==='data-sort' && r.target.id==='gearSortV0560')) || (r.attributeName==='style' && (r.target.id==='gearStageV0560'||r.target.hasAttribute?.('data-v0560-slot')) && positions.some(k=>r.target.style.getPropertyValue(k))))))schedule();});for(const target of [root,q('#gearModalV0560')])if(target)observer.observe(target,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','data-sort']});sync();}
  document.addEventListener('click',event=>{if(!active||!desktop())return;const b=event.target.closest('button');if(!b)return;if(b.hasAttribute('data-cg-back'))back();else if(b.dataset.cgRoute){if(b.dataset.cgRoute!=='gear'){q('#gearModalV0560:not(.hidden) .gear-modal-close-v0560')?.click();window.UI?.open?.(b.dataset.cgRoute);sync();}}else if(b.dataset.cgViewButton){view=b.dataset.cgViewButton;schedule();}else if(b.dataset.cgCategory){category=b.dataset.cgCategory;q('#gear [data-v0560-filter="all"]')?.click();schedule();}else if(b.hasAttribute('data-v0560-slot')&&!window.UI?.save?.equipped?.[b.dataset.v0560Slot]){category='all';rarity='all';view='inventory';schedule();}else if(b.hasAttribute('data-cg-change'))window.UI?.open?.('skins');else if(b.dataset.cgSlot)q(`[data-v0560-slot="${b.dataset.cgSlot}"]`,q('#gear'))?.click();else if(b.closest('.cg-chrome')){if(b.dataset.crystalRoute)window.UI?.open?.(b.dataset.crystalRoute);else if(b.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);else if(b.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();}},true);
  document.addEventListener('pointerover',event=>{if(!active||!desktop())return;const b=event.target.closest('#gear button,#gearModalV0560 button');if(b&&!b.disabled&&!b.contains(event.relatedTarget)&&performance.now()-lastHover>100){lastHover=performance.now();if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.();}},{passive:true});
  document.addEventListener('keydown',event=>{if(event.key!=='Escape'||!active||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;if(visible(q('#gearModalV0560'))||qa('[role=dialog][aria-modal=true],.prebeta-frame-modal').some(visible))return;event.preventDefault();event.stopImmediatePropagation();back();},true);
  document.addEventListener('pointermove',event=>{if(!active||!desktop()||window.CHERRIFT_LAYOUT?.isPhone||reduced()||quality()==='low'||event.pointerType!=='mouse')return;dx=(event.clientX/Math.max(1,innerWidth)-.5)*22;dy=(event.clientY/Math.max(1,innerHeight)-.5)*14;if(!driftFrame)driftFrame=requestAnimationFrame(()=>{driftFrame=0;if(!active)return;const root=q('#gear');root?.style.setProperty('--cg-x',dx.toFixed(2)+'px');root?.style.setProperty('--cg-y',dy.toFixed(2)+'px');});},{passive:true});
  window.addEventListener('resize',schedule,{passive:true});for(const e of ['cherrift:languagechange','cherrift:savechange'])window.addEventListener(e,schedule);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});window.CHERRIFT_DESKTOP_GEAR=Object.freeze({sync,isDesktop:desktop});
})();
