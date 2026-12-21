/* Sakura Elegance: desktop presentation over the original skin selector.
   Native selection, equip, unlock and sprite-preview controls keep their owners. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_SKINS) return;
  const localPreview = Boolean(window.CHERRIFT_PREVIEW && location.hostname === '127.0.0.1');
  const $ = id => document.getElementById(id);
  const q = (s,r=document) => r?.querySelector(s);
  const qa = (s,r=document) => Array.from(r?.querySelectorAll(s)||[]);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (matchMedia('(min-width:821px)').matches && !((navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches) && innerHeight<=600));
  const reduced = () => quality()==='low'||!!window.UI?.save?.settings?.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const copy = (hu,en) => window.UI?.save?.settings?.language==='en' ? en : hu;
  const state={queued:false,started:false,visible:false,list:null,scroll:0,selected:'',view:'',displayed:'',displayedCutout:false,exit:0,focusKey:null,animations:new Set()};
  const CUTOUT='assets/ui/skins/cherry_ui_skins/optimized/base_cherry_transp_1.webp';
  const ownSelector='[data-sp-owned]';
  let comparingStats=false, filter='all', ownership='all', tab='skin', driftFrame=0, driftX=0, driftY=0;
  const order=['uncommon','common','rare','epic','legendary','mythical','unique','extreme'];
  const rarityOf=entry=>String(entry?.rarity||'Common').toLowerCase();
  const quality=()=>{const v=window.UI?.save?.settings?.effectQuality;return ['low','medium','high'].includes(v)?v:'high';};
  const assetsForQuality=(tier,name,group)=>'assets/ui/sakura-elegance/'+tier+'/'+group+'/'+name+'.webp';
  function button(parent,cls,label,key,value=''){const b=make('button',cls,parent);b.type='button';b.dataset[key]=value;b.textContent=label;return b;}
  function visibleButtons(root){return qa('[data-v093-skin]',root).filter(b=>!b.hasAttribute('data-sp-filtered'));}
  function ownershipControl(parent){
    const select=make('select','sp-ownership',parent);
    select.setAttribute('aria-label',copy('Megszerzés','Ownership'));
    for(const [key,name] of [['all',copy('Összes','All')],['owned',copy('Megvan','Owned')],['locked',copy('Zárolt','Locked')]]){
      const o=document.createElement('option');o.value=key;o.textContent=name;select.append(o);
    }
    return select;
  }
  function filterList(root){
    const visible=new Set();
    for(const b of qa('[data-v093-skin]',root)){
      const acquired=!b.classList.contains('locked');
      const match=(filter==='all'||b.dataset.spCard===filter) &&
        (ownership==='all'||acquired===(ownership==='owned'));
      b.toggleAttribute('data-sp-filtered',!match);
      if(match)visible.add(b.dataset.v093Skin);
    }
    for(const b of qa('[data-sp-filter]',root)){
      const active=String(b.dataset.spFilter===filter);
      if(b.getAttribute('aria-pressed')!==active)b.setAttribute('aria-pressed',active);
    }
    for(const select of qa('.sp-rarity-select',root))if(select.value!==filter)select.value=filter;
    for(const select of qa('.sp-ownership',root))if(select.value!==ownership)select.value=ownership;
    for(const item of qa('[data-sp-pick]',root))item.hidden=!visible.has(item.dataset.spPick);
    for(const empty of qa('.sp-empty,.sp-dialog-empty',root))empty.hidden=visible.size>0;
    const count=q('.sp-match-count',root);
    if(count)text(count,visible.size+' / '+(window.CHERRIFT_DATA?.skins?.length||0));
    updateArrows(root,q('.skin-list-v093',root));
  }
  function selectFilter(root,value){filter=value;state.scroll=0;const list=q('.skin-list-v093',root);filterList(root);if(list)list.scrollTop=0;}
  function openList(root){
    const dialog=q('.sp-list-dialog',root);if(!dialog)return;
    const grid=q('.sp-dialog-grid',dialog);grid.replaceChildren();
    for(const native of qa('[data-v093-skin]',root)){
      const entry=window.CHERRIFT_DATA?.skins?.find(s=>s.id===native.dataset.v093Skin);if(!entry)continue;
      const b=button(grid,'sp-dialog-card',native.getAttribute('aria-label')||entry.name,'spPick',entry.id);b.dataset.rarity=rarityOf(entry);b.setAttribute('aria-pressed',String(native.classList.contains('active')));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.src=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(entry)?.thumbnail||entry.icon||entry.splash;b.prepend(img);
      const r=document.createElement('small');r.textContent=(entry.rarity||'Common')+' · '+cardStatus(native);b.append(r);
    }
    filterList(root);if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');}
  }
  function closeList(root){const d=q('.sp-list-dialog',root);if(d?.open){if(d.close)d.close();else d.removeAttribute('open');}}
  function setTab(root,value){tab=value;const details=q('.skin-details-v093',root);if(details)details.dataset.spTab=tab;for(const b of qa('[data-sp-tab-button]',root))b.setAttribute('aria-pressed',String(b.dataset.spTabButton===tab));}

  const text=(node,value)=>{if(node && node.textContent!==String(value))node.textContent=value;};
  function make(tag,className,parent){const node=document.createElement(tag);node.className=className;node.dataset.spOwned='';parent.append(node);return node;}
  function animate(node,frames,options){if(!node || reduced())return;const animation=node.animate?.(frames,options);if(animation){state.animations.add(animation);animation.finished?.catch(()=>{}).finally(()=>state.animations.delete(animation));}return animation;}
  function visible(node){if(!node || node.hidden || node.classList.contains('hidden'))return false;const style=getComputedStyle(node);return style.display!=='none' && style.visibility!=='hidden';}
  function restore(){
    state.exit=0;
    prepared.clear();
    state.animations.forEach(a=>a.cancel());state.animations.clear();
    document.body.classList.remove('sakura-skins');
    const root=$('skins');
    qa(ownSelector,root).forEach(n=>n.remove());
    qa('[data-sp-card]',root).forEach(n=>{delete n.dataset.spCard;n.removeAttribute('aria-pressed');});
    qa('.sp-art',root).forEach(n=>n.classList.remove('sp-art'));
    qa('.sp-long-name',root).forEach(n=>n.classList.remove('sp-long-name'));
    q('.skin-view-tabs-v093',root)?.removeAttribute('aria-label');
    qa('[data-v093-skin-view]',root).forEach(n=>{n.removeAttribute('role');n.removeAttribute('aria-selected');});
    if(root){root.removeAttribute('data-sp-exiting');root.style.removeProperty('--sp-drift-x');root.style.removeProperty('--sp-drift-y');}
    if(root){delete root.dataset.spQuality;delete root.dataset.spTier;delete root.dataset.spElement;delete root.dataset.spZoom;delete root.dataset.spLocal;q('.skin-details-v093',root)?.removeAttribute('data-sp-tab');}
    qa('[data-sp-filtered]',root).forEach(n=>n.removeAttribute('data-sp-filtered'));
    if(driftFrame)cancelAnimationFrame(driftFrame);driftFrame=0;
    comparingStats=false;filter='all';ownership='all';tab='skin';
    state.listEvents?.abort();state.listEvents=null;
    state.list=null;state.visible=false;state.scroll=0;state.selected='';state.view='';state.focusKey=null;
  }
  function chrome(root){
    let chrome=q('.sp-chrome',root);
    if(!chrome){chrome=make('div','sp-chrome',root);
      const room=make('div','sp-room',root);room.setAttribute('aria-hidden','true');
      const scene=make('div','sp-scene',root);scene.setAttribute('aria-hidden','true');
      const scenery=make('div','sp-scene-image',scene);scenery.setAttribute('aria-hidden','true');
      const owned=make('div','sp-ownership-bar',chrome);
      ownershipControl(owned);
      make('span','sp-match-count',owned).setAttribute('role','status');
      const controls=make('div','sp-filter-controls',chrome);
      const select=document.createElement('select');select.className='sp-rarity-select';select.setAttribute('aria-label',copy('Ritkaság','Rarity'));
      const bar=make('div','sp-filter-bar',controls);
      const rarities=[...new Set((window.CHERRIFT_DATA?.skins||[]).map(rarityOf))].sort((a,b)=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b)));
      for(const value of ['all',...rarities]){const name=value==='all'?copy('Mind','All'):value[0].toUpperCase()+value.slice(1);const o=document.createElement('option');o.value=value;o.textContent=value==='all'?copy('Minden ritkaság','All rarities'):name;select.append(o);button(bar,'sp-pill',name,'spFilter',value);}
      const empty=make('p','sp-empty',chrome);empty.hidden=true;empty.textContent=copy('Nincs ilyen skin.','No matching skins.');
      const tabs=make('nav','sp-bottom-tabs',chrome);tabs.setAttribute('aria-label','Skin details');
      const entries = localPreview
        ? [['skin','Skin'],['dye','Skin Dye'],['upgrade','Skin Upgrade'],['soon','Coming Soon...']]
        : [['skin','Skin'],['weapon','Weapon'],['skill','Skill'],['effect','Effect']];
      for (const [key,label] of entries) {
        const control = button(tabs,'sp-tab',label,'spTabButton',key);
        control.disabled = localPreview && key !== 'skin';
      }
      const tools=make('div','sp-preview-tools',chrome);button(tools,'sp-round','＋','spZoom');button(tools,'sp-round','↗','spExpand');
      q('[data-sp-zoom]',tools).setAttribute('aria-label','Zoom');q('[data-sp-expand]',tools).setAttribute('aria-label','Expand artwork');
      const dialog=make('dialog','sp-list-dialog',root);dialog.setAttribute('aria-label',copy('Skinlista','Skin List'));const title=make('h2','sp-dialog-title',dialog);title.textContent=copy('Skinlista','Skin List');button(dialog,'sp-dialog-close','×','spListClose');const dialogFilter=select.cloneNode(true);dialogFilter.classList.add('sp-dialog-filter');dialogFilter.setAttribute('data-sp-owned','');const filters=make('div','sp-dialog-filters',dialog);
      filters.append(dialogFilter);ownershipControl(filters);
      const none=make('p','sp-dialog-empty',dialog);none.hidden=true;none.textContent=empty.textContent;
      make('div','sp-dialog-grid',dialog);

      const back=make('button','sp-back',chrome);back.type='button';back.dataset.spBack='';make('span','sp-back-label',back);
      const atmosphere=make('div','sp-petals',chrome);atmosphere.setAttribute('aria-hidden','true');for(let i=0;i<12;i++){const petal=document.createElement('i');petal.style.setProperty('--i',i);atmosphere.append(petal);}
    }
    text(q('.sp-back span',chrome),copy('Vissza','Back'));
    if(root.dataset.spQuality!==quality()){root.dataset.spQuality=quality();if(quality()==='low'){root.style.removeProperty('--sp-drift-x');root.style.removeProperty('--sp-drift-y');}}
    const source=q('#crystalDesktopMenu>.crystal-topbar');
    const signature=source?.innerHTML || '';
    if(source && chrome.dataset.header!==signature){
      const focused=q('.crystal-topbar :focus',chrome);const action=focused?.getAttribute('data-crystal-route') || focused?.getAttribute('data-crystal-tool');
      q('.crystal-topbar',chrome)?.remove();
      const clone=source.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));chrome.append(clone);chrome.dataset.header=signature;
      if(action)q(`[data-crystal-route="${action}"],[data-crystal-tool="${action}"]`,clone)?.focus({preventScroll:true});
    }
  }
  function cardStatus(b){
    return b.classList.contains('locked')?copy('Zárolva','Locked'):
      q('.skin-equipped-v093',b)?copy('Felszerelve','Equipped'):copy('Megvan','Owned');
  }
  function decorateList(root,skin){
    const list=q('.skin-list-v093',root);if(!list)return;
    const replaced=list!==state.list;
    if(!q('.sp-list-frame',root)){const frame=make('div','sp-list-frame',root);frame.setAttribute('aria-hidden','true');}
    const byId=new Map((window.CHERRIFT_DATA?.skins||[]).map(entry=>[entry.id,entry]));
    for(const button of qa('[data-v093-skin]',list)){
      const entry=byId.get(button.dataset.v093Skin);if(!entry)continue;
      if(!button.hasAttribute('data-sp-card')){
        button.dataset.spCard=rarityOf(entry);
        const art=make('span','sp-card-art',button);art.setAttribute('aria-hidden','true');
        const assets=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(entry);
        const source=assets?.banner || assets?.thumbnail || entry.thumbnail || assets?.icon || entry.icon || entry.splash;
        const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';image.draggable=false;
        if(assets?.banner)image.style.objectPosition='center';
        if(source)image.src=source;
        art.append(image);
        const label=make('span','sp-card-label',button);
        const name=document.createElement('b'),meta=document.createElement('span'),rarity=document.createElement('small'),status=document.createElement('span');
        name.textContent=button.getAttribute('aria-label') || entry.name;
        meta.className='sp-card-meta';rarity.textContent=entry.rarity || '';
        status.className='sp-card-status';status.setAttribute('aria-hidden','true');
        meta.append(rarity,status);label.append(name,meta);
        const fallback=assets?.icon || entry.icon || entry.splash;
        image.addEventListener('error',()=>{if(fallback&&image.getAttribute('src')!==fallback)image.src=fallback;else image.hidden=true;},{once:true});
      }
      const status=q('.sp-card-status',button);
      if(status)text(status,cardStatus(button));
      button.setAttribute('aria-pressed',String(button.dataset.v093Skin===skin.id));
    }
    if(!q('.sp-roster-arrow',root))for(const step of [-1,1]){const arrow=make('button',`sp-roster-arrow ${step<0?'sp-prev':'sp-next'}`,root);arrow.type='button';arrow.dataset.spStep=step;arrow.setAttribute('aria-label',step<0?copy('Előző skinek','Previous skins'):copy('Következő skinek','Next skins'));arrow.textContent=step<0?'‹':'›';}
    const counter=q('.sp-roster-count',root)||make('p','sp-roster-count',root);const buttons=qa('[data-v093-skin]',list);text(counter,`${buttons.findIndex(b=>b.dataset.v093Skin===skin.id)+1} / ${buttons.length} · ${copy('CHERRY GYŰJTEMÉNY','CHERRY COLLECTION')}`);
    filterList(root);
    if(replaced){
      state.listEvents?.abort();
      state.listEvents=new AbortController();
      const {signal}=state.listEvents;
      state.list=list;list.scrollTop=state.scroll;
      list.addEventListener('scroll',()=>{if(state.list===list)state.scroll=list.scrollTop;},{passive:true,signal});

      list.addEventListener('keydown',event=>{
        const current=event.target.closest('[data-v093-skin]');if(!current)return;const buttons=visibleButtons(root);let index=buttons.indexOf(current);if(index<0)return;
        if(event.key==='ArrowRight'||event.key==='ArrowDown')index++;else if(event.key==='ArrowLeft'||event.key==='ArrowUp')index--;else if(event.key==='Home')index=0;else if(event.key==='End')index=buttons.length-1;else return;
        event.preventDefault();const next=buttons[Math.max(0,Math.min(buttons.length-1,index))];state.focusKey=next.dataset.v093Skin;next.focus({preventScroll:true});next.click();
      },{signal});
    }
    const active=q('.active[data-v093-skin]',list);
    if(active && (state.selected!==skin.id || replaced)){
      if(!active.hasAttribute('data-sp-filtered')){
        const itemRect=active.getBoundingClientRect(),listRect=list.getBoundingClientRect();
        // Keep a fully visible card under the pointer. Only scroll for offscreen picks.
        if(itemRect.top<listRect.top || itemRect.bottom>listRect.bottom){
          list.scrollTop=Math.max(0,list.scrollTop+itemRect.top-listRect.top-(list.clientHeight-itemRect.height)/2);
        }
        state.scroll=list.scrollTop;
      }
    }
    if(state.focusKey){const target=q(`[data-v093-skin="${state.focusKey}"]`,list);target?.focus({preventScroll:true});state.focusKey=null;}
  }
  function updateArrows(root,list){if(!list)return;const buttons=visibleButtons(root);const active=buttons.findIndex(b=>b.classList.contains('active'));for(const button of qa('[data-sp-step]',root)){
      const disabled=!buttons.length||(active>=0&&(Number(button.dataset.spStep)<0?active===0:active===buttons.length-1));
      if(button.disabled!==disabled)button.disabled=disabled;
    }}
  // Keep at most two prospective pairs. Reuse the image nodes even when
  // local preview serves artwork with Cache-Control: no-store.
  const prepared=new Map();
  function prepareSkin(root,id){
    const connection=navigator.connection;
    if(!id||document.hidden||window.CHERRIFT_LAYOUT?.isPhone||window.UI?.save?.settings?.preloadArtwork===false||
        connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType))return;
    const skin=window.CHERRIFT_DATA?.skins?.find(s=>s.id===id);
    if(!skin)return;
    const art=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    const current=q('.sp-scene-image',root)?.dataset.src;
    for(const url of [landscapeUrl(skin),art?.cutout]){
      if(!url||url===current||url===state.displayed||prepared.has(url))continue;
      const img=new Image();
      img.fetchPriority='low';img.decoding='async';img.src=url;
      prepared.set(url,img);
      if(prepared.size>4)prepared.delete(prepared.keys().next().value);
      img.decode?.().catch(()=>{if(prepared.get(url)===img)prepared.delete(url);});
    }
  }
  function takePrepared(url){
    const image=prepared.get(url)||window.CHERRIFT_MENU_PRELOAD?.take(url);
    prepared.delete(url);
    if(image&&(!image.complete||image.naturalWidth))return image;
  }
  function hero(root,skin,changed){
    const art=q('.skin-art-v093',root);if(!art)return;
    if(!art.classList.contains('sp-art'))art.classList.add('sp-art');
    const assets=window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    let cutout=Boolean(assets?.cutout) || skin.id==='cherry_default';
    const source=assets?.cutout || (cutout?CUTOUT:(assets?.splash || skin.splash || skin.icon));
    let image=q('.sp-hero',art);
    if(image && image.dataset.spSource!==source){q('.sp-ghost',art)?.remove();image.remove();image=null;}
    if(!image){
      image=takePrepared(source)||new Image();
      image.className=`sp-hero${cutout?' sp-cutout':' sp-vignette'}`;image.dataset.spOwned='';
      image.alt='';image.draggable=false;image.decoding='async';image.fetchPriority='high';image.dataset.spSource=source;
      if(!image.hasAttribute('src'))image.src=source;
      art.append(image);
      let ghost;
      if(changed && state.displayed && state.displayed!==source){ghost=make('img',`sp-ghost${state.displayedCutout?' sp-cutout':' sp-vignette'}`,art);ghost.alt='';ghost.src=state.displayed;}
      const reveal=()=>{
        if(!image.isConnected||q('.sp-hero',art)!==image)return;
        state.displayed=image.getAttribute('src');state.displayedCutout=cutout;
        if(changed){animate(image,[{opacity:0,transform:'translate3d(12px,0,0) scale(1.015)'},{opacity:1,transform:'translate3d(0,0,0) scale(1)'}],{duration:190,easing:'cubic-bezier(.2,.75,.25,1)'});
          if(ghost){const a=animate(ghost,[{opacity:1},{opacity:0}],{duration:140,fill:'forwards'});if(a)a.finished.then(()=>ghost.remove()).catch(()=>ghost.remove());else ghost.remove();}
        }else ghost?.remove();
      };
      if(image.complete && image.naturalWidth)reveal();else image.addEventListener('load',reveal,{once:true});
      image.addEventListener('error',()=>{ghost?.remove();if(cutout){cutout=false;image.classList.replace('sp-cutout','sp-vignette');image.src=assets?.splash || skin.splash || skin.icon;}},{once:true});
    }
  }
  // Common and Rare share the natural landscape. Higher tiers use their
  // illustrated location when available, otherwise keep the element's scenery.
  const landscapes={
    blaze:['epic'], tidecall:[], windborne:[], stoneveil:[],
    abyssal:['epic','legendary'], celestial:['legendary']
  };
  function landscapeUrl(skin,key=window.CHERRIFT_SKIN_UI?.skinElement?.(skin)?.id||skin.elementalAffinity||'cute'){
    const tier=rarityOf(skin);
    const variants=Object.hasOwn(landscapes,key) && landscapes[key];
    const name=tier==='uncommon'||!variants?'cherry':variants.includes(tier)?key+'-'+tier:key;
    return 'assets/ui/skin-selector-pc/'+quality()+'/elemental/'+name+'.webp';
  }
  function landscape(root,url){
    const scene=q('.sp-scene-image',root);
    if(!scene)return;
    if(scene.dataset.src===url)return;
    scene.dataset.src=url;
    // Keep the old scenery while loading. Rapid selections may complete out of order.
    const image=takePrepared(url)||new Image();
    image.fetchPriority='high';
    image.alt='';image.draggable=false;image.decoding='async';
    image.onload=()=>{
      if(!scene.isConnected||scene.dataset.src!==url)return;
      scene.removeAttribute('data-fallback');
      const previous=scene.lastElementChild;
      if(previous)scene.replaceChildren(previous);
      scene.append(image);
      if(!previous)return;
      const fade=animate(image,[{opacity:0},{opacity:1}],{duration:145,easing:'ease-out'});
      if(fade?.finished)fade.finished.then(()=>previous.remove(),()=>previous.remove());
      else previous.remove();
    };
    image.onerror=()=>{
      if(scene.dataset.src!==url)return;
      scene.replaceChildren();
      scene.setAttribute('data-fallback','');
    };
    if(!image.hasAttribute('src'))image.src=url;
    else if(image.complete&&image.naturalWidth)image.onload();
  }
  function affinity(root,skin,element,details){
    const equipped=window.CHERRIFT_DATA?.skins?.find(s=>s.id===window.UI?.save?.selectedSkin);
    const key=element?.id||skin.elementalAffinity||'cute';
    if(root.dataset.spElement!==key)root.dataset.spElement=key;
    if(root.dataset.spTier!==rarityOf(skin))root.dataset.spTier=rarityOf(skin);
    landscape(root,landscapeUrl(skin,key));
    let badge=q('.sp-affinity',details);
    if(!badge){
      badge=make('span','sp-affinity',q('.skin-title-v093',details)||q('.sp-summary',details));
      const icon=make('img','',badge);icon.alt='';make('b','',badge);
    }
    const icon=q('img',badge);
    if(element?.icon && icon.getAttribute('src')!==element.icon)icon.src=element.icon;
    icon.hidden=!element?.icon;
    text(q('b',badge),element?.name||key);
    const summary=q('.sp-summary',details);
    let stats=q('.sp-bonuses',summary);
    if(!stats){
      stats=make('section','sp-bonuses',summary);
      make('small','',stats);
      for(const field of ['damage','speed']){
        const row=make('div','sp-'+field,stats);
        make('span','',row);make('b','',row);make('em','',row);
      }
      make('p','sp-source',stats);
    }
    const comparing=equipped&&equipped.id!==skin.id;
    text(q('small',stats),comparing?copy('Alapbónuszok · ','Base bonuses · ')+equipped.name+' → '+skin.name:copy('Alapbónuszok','Base bonuses'));
    for(const field of ['damage','speed']){
      const row=q('.sp-'+field,stats);
      const old=Number(equipped?.stats?.[field])||0, next=Number(skin.stats?.[field])||0;
      const diff=next-old;
      text(q('span',row),field==='speed'?copy('Mozgási sebesség','Move speed'):copy('Sebzés','Damage'));
      text(q('b',row),comparing?old+' → '+next:String(next));
      const delta=q('em',row);
      text(delta,comparing&&diff?(diff>0?'+':'')+diff:'');
      delta.dataset.trend=diff>0?'up':'down';
    }
    const cost=window.CHERRIFT_BALANCE?.gacha?.essenceShop?.[skin.rarity];
    const sources=[];
    if(skin.id==='cherry_default')sources.push(copy('Kezdő skin','Starter skin'));
    else{
      if(cost)sources.push(copy('Napi bolt','Daily shop')+' · '+cost+' Sakura Essence');
      if(['common','rare','epic'].includes(rarityOf(skin)))sources.push('Gacha');
    }
    text(q('.sp-source',stats),sources.join('  /  '));
    let note=q('.sp-passive-note',stats);
    if(!note)note=make('p','sp-passive-note',stats);
    text(note,copy('A passzív hatások külön, a Képességek alatt láthatók.','Passive effects are listed separately under Abilities.'));
    const locked=q('.skin-locked-hint-v093',details);
    if(locked&&sources.length)text(locked,copy('Megszerzés · ','Obtain · ')+sources.join(' / '));
  }
  function info(root,skin){
    const details=q('.skin-details-v093',root);if(!details)return;
    const nameRow=q('.cr-desktop-skin-name-row',details);if(nameRow)nameRow.classList.toggle('sp-long-name',(q('h3',nameRow)?.textContent || '').length>13);
    let weapon=q('.sp-weapon',details);
    if(!weapon){weapon=make('section','sp-weapon',details);const label=document.createElement('small'),name=document.createElement('b'),mode=document.createElement('span'),icon=document.createElement('img');icon.alt='';weapon.append(label,name,mode,icon);}
    text(q('small',weapon),copy('FEGYVER','WEAPON'));text(q('b',weapon),skin.weapon || '—');
    weapon.dataset.spWeaponInfo='';weapon.tabIndex=0;weapon.setAttribute('role','button');weapon.setAttribute('aria-label',skin.weapon || copy('Fegyver','Weapon'));
    const config=window.CHERRIFT_CONFIG?.player?.skins?.[skin.id];text(q('span',weapon),copy(config?.attackType==='melee'?'KÖZELHARC':'TÁVOLSÁGI TÁMADÁS',config?.attackType==='melee'?'MELEE':'RANGED ATTACK'));
    const element=window.CHERRIFT_SKIN_UI?.skinElement?.(skin);if(element?.icon && q('img',weapon).getAttribute('src')!==element.icon)q('img',weapon).src=element.icon;
    let summary=q('.sp-summary',details);
    if(!summary){summary=make('section','sp-summary',details);make('p','sp-combat-style',summary);make('h4','sp-description-title',summary);make('p','sp-description',summary);const data=make('div','sp-summary-data',summary);make('h4','sp-summary-title',data);make('p','sp-summary-value',data);}
    const desc=q(':scope > p:not([data-sp-owned]):not(.skin-locked-hint-v093)',details);
    const description=desc?.textContent?.trim()||skin.desc||'';
    const hybrid = config?.hybridAttack || config?.attackType === 'hybrid' ||
      (config?.attackType === 'ranged' && config.meleeTriggerRange > 0);
    const style = localPreview
      ? hybrid ? copy('Hibrid','Hybrid') : config?.attackType === 'melee' ? copy('Közelharc','Melee') : config?.attackType === 'ranged' ? copy('Távolsági harc','Ranged') : ''
      : config?.attackType==='melee'?copy('Közelharc','Melee'):config?.attackType==='ranged'?copy('Távolsági harc','Ranged combat'):'';
    const passive=q('.cr-desktop-passive-card p',details)?.textContent||skin.passive||'—';
    const skillName=q('.cr-desktop-skill-title b',details)?.textContent||skin.skill||'Skill';
    const skillDesc=q('.cr-desktop-skill-card p',details)?.textContent||skin.skillDesc||'';
    const firstTitle = localPreview ? copy('Passzív','Passive') : copy('Leírás','Description');
    const firstValue = localPreview ? (passive==='—'?copy('Nincs külön passzív bónusz.','No additional passive bonus.'):passive) : description;
    text(q('.sp-combat-style',summary),style);
    text(q('.sp-description-title',summary),firstTitle);
    text(q('.sp-description',summary),firstValue);
    q('.sp-combat-style',summary).hidden=!style;
    q('.sp-description-title',summary).hidden=!firstValue;
    q('.sp-description',summary).hidden=!firstValue;
    const summaryTitle=localPreview ? (skillName === 'Skill' ? skillName : `Skill · ${skillName}`)
      : tab==='skin'?copy('Skin információk','Skin information'):tab==='weapon'?copy('Fegyver','Weapon'):tab==='skill'?skillName:copy('Elementális affinitás és passzív','Elemental affinity and passive');
    const summaryValue=localPreview ? (skillDesc || '—')
      : tab==='skin'?passive:tab==='weapon'?(skin.weapon||'—'):tab==='skill'?(skillDesc||skillName):[element?.name,passive].filter(Boolean).join(' · ');
    text(q('.sp-summary-title',summary),summaryTitle);
    text(q('.sp-summary-value',summary),!localPreview&&tab==='skin'&&summaryValue!=='—'?copy('Passzív: ','Passive: ')+summaryValue:summaryValue);
    if(!q('.sp-details-list',details)){
      const tools=make('div','sp-detail-tools',details);
      button(tools,'sp-details-list',copy('Skinlista','Skin List'),'spList');
      button(tools,'sp-details-list','', 'spCompare');
    }
    const compare=q('[data-sp-compare]',details);
    compare.setAttribute('aria-pressed',String(comparingStats));
    text(compare,comparingStats?copy('Képességek','Abilities'):copy('Bónuszok','Bonuses'));
    summary.toggleAttribute('data-comparing',comparingStats);
    affinity(root,skin,element,details);
    setTab(root,tab);
    const tabs=q('.skin-view-tabs-v093',root);if(tabs){tabs.setAttribute('aria-label',copy('Karakter előnézet','Character preview'));qa('button',tabs).forEach(button=>{button.setAttribute('role','tab');button.setAttribute('aria-selected',String(button.classList.contains('active')));});}
  }
  function sync(){
    const root=$('skins');const active=desktop() && visible(root) && !document.body.classList.contains('is-playing');
    if(!active){if(state.visible || document.body.classList.contains('sakura-skins'))restore();return;}
    if(!document.body.classList.contains('sakura-skins'))document.body.classList.add('sakura-skins');
    if(localPreview)root.toggleAttribute('data-sp-local',true);
    const skin=window.CHERRIFT_SKIN_UI?.selectedSkin?.();if(!skin)return;
    const currentView=q('[data-v093-skin-view].active',root)?.dataset.v093SkinView || 'splash';
    if(currentView==='game'){q('[data-v093-skin-view="splash"]',root)?.click();return;}
    const changed=state.selected!==skin.id || state.view!==currentView;
    chrome(root);decorateList(root,skin);hero(root,skin,changed);info(root,skin);
    if(changed){animate(q('.skin-details-v093',root),[{opacity:.2,transform:'translate3d(20px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:260,easing:'ease-out'});}
    state.selected=skin.id;state.view=currentView;state.visible=true;
  }
  function schedule(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;if(state.queued)return;state.queued=true;queueMicrotask(()=>{state.queued=false;sync();});}
  function back(){if(state.exit||!desktop()||!visible($('skins')))return;state.exit=1;
    try{window.UI?.open?.('menu');sync();}finally{state.exit=0;}
  }
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;
    // Android has its own presentation; no PC-only DOM observer on phones.
    if (document.documentElement.classList.contains('android-lobby-device')) return;
    
    if(state.started)return;state.started=true;
    const app = $('app');
    new MutationObserver(records => {
      const skins = $('skins');
      const needsSync = records.some(({target,type,addedNodes}) => {
        if (target === skins || target === app || target.parentElement === app) return true;
        if (!localPreview || type !== 'childList') return false;
        const infoCard = '.cr-desktop-skin-info';
        return target.matches?.(infoCard) || Array.from(addedNodes).some(node => node.matches?.(infoCard));
      });
      if (needsSync) schedule();
    }).observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    const top=q('#crystalDesktopMenu>.crystal-topbar');if(top)new MutationObserver(schedule).observe(top,{childList:true,characterData:true,subtree:true});
    sync();
  }
  window.addEventListener('cherrift:savechange',event=>{
    if(!state.visible||event.detail?.source!=='skin-equipped')return;
    const root=$('skins');
    animate(q('.sp-hero',root),[{filter:'brightness(1.32) drop-shadow(0 0 16px #ffdfb4)'},{filter:'brightness(1) drop-shadow(0 10px 12px #10071b88)'}],{duration:480,easing:'ease-out'});
  });
  function prepareTarget(button){
    const root=$('skins');
    let id=button.dataset.v093Skin||button.dataset.spPick;
    if(button.dataset.spStep){
      const buttons=visibleButtons(root),i=buttons.findIndex(b=>b.classList.contains('active'));
      id=buttons[i+Number(button.dataset.spStep)]?.dataset.v093Skin;
    }
    if(id&&id!==state.selected)prepareSkin(root,id);
  }
  let lastHover=0;
  document.addEventListener('pointerover',event=>{
    if(!desktop() || !document.body.classList.contains('sakura-skins'))return;
    const button=event.target.closest('#skins button');
    if(!button || button.disabled || button.contains(event.relatedTarget))return;
    prepareTarget(button);
    if(performance.now()-lastHover<90)return;
    lastHover=performance.now();if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.();
  },{passive:true});
  document.addEventListener('pointerdown',event=>{
    if(desktop() && visible($('skins'))){const button=event.target.closest('#skins [data-v093-skin]');if(button)state.focusKey=button.dataset.v093Skin;}
  },true);
  document.addEventListener('click',event=>{
    if(!desktop() || !visible($('skins')))return;
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.v093Skin && target.contains(document.activeElement))state.focusKey=target.dataset.v093Skin;
    if(target.hasAttribute('data-sp-back')){event.preventDefault();back();}
    else if(target.hasAttribute('data-sp-step')){const buttons=visibleButtons($('skins'));const i=buttons.findIndex(b=>b.classList.contains('active'));const next=i<0?(Number(target.dataset.spStep)<0?buttons.length-1:0):i+Number(target.dataset.spStep);buttons[next]?.click();}
    else if(target.hasAttribute('data-sp-filter'))selectFilter($('skins'),target.dataset.spFilter);
    else if(target.hasAttribute('data-sp-compare')){
      comparingStats=!comparingStats;
      sync();
      const summary=q('#skins .sp-summary');
      if(summary){summary.scrollTop=0;window.CHERRIFT_UI?.animate?.(summary,'tab');}
    }
    else if(target.hasAttribute('data-sp-list'))openList($('skins'));
    else if(target.hasAttribute('data-sp-list-close'))closeList($('skins'));
    else if(target.hasAttribute('data-sp-pick')){const root=$('skins');const native=qa('[data-v093-skin]',root).find(b=>b.dataset.v093Skin===target.dataset.spPick);closeList(root);native?.click();}
    else if(target.hasAttribute('data-sp-tab-button')&&!target.disabled){setTab($('skins'),target.dataset.spTabButton);sync();}
    else if(target.hasAttribute('data-sp-zoom')){const root=$('skins');root.toggleAttribute('data-sp-zoom');target.setAttribute('aria-pressed',String(root.hasAttribute('data-sp-zoom')));}
    else if(target.hasAttribute('data-sp-expand')){const root=$('skins');const native=q('.skin-splash-expand-v5',root);if(native)native.click();else root.toggleAttribute('data-sp-zoom');}
    else if(target.closest('.sp-chrome')){
      if(target.dataset.crystalRoute)UI.open(target.dataset.crystalRoute);
      else if(target.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(target.dataset.crystalTool);
      else if(target.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();
    }
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape' || !document.body.classList.contains('sakura-skins') || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
    if(q('.sp-list-dialog[open]',$('skins')))return;
    if(qa('.skin-skill-dialog-v093,.cr-skin-popover,.skin-splash-fullscreen-v5,.prebeta-frame-modal,[role=dialog][aria-modal=true]').some(visible))return;
    event.preventDefault();event.stopImmediatePropagation();back();
  },true);
  document.addEventListener('change',event=>{if(event.target.matches?.('#skins .sp-ownership')){ownership=event.target.value;selectFilter($('skins'),filter);}
    if(event.target.matches?.('#skins .sp-rarity-select'))selectFilter($('skins'),event.target.value);if(event.target.id==='effectQualityV085')schedule();});
  document.addEventListener('pointermove',event=>{
    if(!state.visible||!desktop()||window.CHERRIFT_LAYOUT?.isPhone||reduced()||quality()==='low'||event.pointerType!=='mouse')return;
    driftX=(event.clientX/Math.max(1,innerWidth)-.5)*22;driftY=(event.clientY/Math.max(1,innerHeight)-.5)*14;
    if(!driftFrame)driftFrame=requestAnimationFrame(()=>{driftFrame=0;const root=$('skins');if(!state.visible)return;root?.style.setProperty('--sp-drift-x',driftX.toFixed(2)+'px');root?.style.setProperty('--sp-drift-y',driftY.toFixed(2)+'px');});
  },{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  for(const event of ['cherrift:languagechange','cherrift:savechange'])window.addEventListener(event,schedule);
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});
  window.CHERRIFT_DESKTOP_SKINS=Object.freeze({sync,isDesktop:desktop,landscapeUrl});
})();
