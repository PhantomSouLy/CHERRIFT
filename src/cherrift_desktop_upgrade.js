/* Sakura Player Upgrade: desktop presentation of the existing Upgrade system.
   Native branch renders supply the node data. The existing online operation owns upgrades. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_UPGRADE) return;
  const q=(s,r=document)=>r?.querySelector(s),qa=(s,r=document)=>Array.from(r?.querySelectorAll(s)||[]);
  const desktop=()=>!document.documentElement.classList.contains('android-lobby-device')&&(window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ?? (innerWidth>=821&&!((navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches)&&innerHeight<=600)));
  const visible=n=>!!n&&!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden';
  const copy=(hu,en)=>window.UI?.save?.settings?.language==='en'?en:hu;
  const reduced=()=>!!window.UI?.save?.settings?.reducedMotion||window.UI?.save?.settings?.effectQuality==='low'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state={active:false,started:false,queued:false,reading:false,signature:'',graph:'',detail:'',selected:'',branches:[],nodes:[],pending:false,exit:0,hover:0};
  let treeObserver=null;
  const animations=new Set();
  const text=(node,value)=>{if(node&&node.textContent!==String(value))node.textContent=value;};
  function make(tag,cls,parent){const n=document.createElement(tag);n.className=cls;n.dataset.ccOwned='';n.dataset.i18nIgnore='true';parent.append(n);return n;}
  function animate(n,frames,duration=280){if(!n||reduced())return;const a=n.animate?.(frames,{duration,easing:'cubic-bezier(.2,.75,.25,1)'});if(a){animations.add(a);a.finished?.catch(()=>{}).finally(()=>animations.delete(a));}}
  function restore(){treeObserver?.disconnect();treeObserver=null;state.exit=0;animations.forEach(a=>a.cancel());animations.clear();qa('[data-cc-owned]').forEach(n=>n.remove());document.body.classList.remove('celestial-upgrade');state.active=false;state.signature='';state.graph='';state.detail='';}
  function snapshot(root){
    const data=window.CHERRIFT_V082?.skillTreeSnapshot?.();
    if(data)return setTree(data.branches,data.nodes);
    // Older builds and standalone previews only expose native branch markup.
    const tabs=qa('#skillBranchTabsV096 [data-v096-skill-branch]',root);if(!tabs.length)return false;
    const selected=q('#skillBranchTabsV096 .active',root)?.dataset.v096SkillBranch||tabs[0].dataset.v096SkillBranch;
    const scroll=q('#skillTreeScrollV082',root),scrollTop=scroll?.scrollTop||0;
    const branches=tabs.map(t=>({id:t.dataset.v096SkillBranch,name:q('b',t)?.textContent||t.textContent,color:t.style.getPropertyValue('--skill-branch')||'#ef9dce',icon:q('span',t)?.textContent||'✦'}));
    const nodes=[];state.reading=true;
    try{
      for(const [branchIndex,branch] of branches.entries()){
        const tab=q(`[data-v096-skill-branch="${branch.id}"]`,root);if(!tab.classList.contains('active'))tab.click();
        const cards=qa('[data-v096-skill-card]',root);
        for(const [index,card]of cards.entries()){
          const native=q('[data-v082-skill]',card);if(!native)continue;
          const id=native.dataset.v082Skill,attrs=card.dataset;
          const status=['locked','available','invested','maxed'].find(s=>card.classList.contains(s))||'locked';
          const icon=window.CHERRIFT_ITEM_ASSETS?.skills?.[id]||q('.skill-node-icon-v082 img',card)?.getAttribute('src')||'';
          const glyph=q('.skill-node-icon-v082',card)?.textContent?.trim()||branch.icon;
          const [rank,max]=String(attrs.v096Rank||'0/0').split('/').map(Number);
          // Native order defines the existing prerequisites, not the visual level grouping.
          nodes.push({id,branch:branch.id,color:branch.color,index,name:attrs.v096Name||q('h4',card)?.textContent||id,desc:attrs.v096Desc||'',current:attrs.v096Current||'0',next:attrs.v096Next||'0',unlock:Number(attrs.v096Unlock)||0,rank,max,status,disabled:native.disabled,gate:q('.skill-node-copy-v100 em',card)?.textContent||'',icon,glyph});
        }
      }
    }finally{
      const original=q(`[data-v096-skill-branch="${selected}"]`,root);if(original&&!original.classList.contains('active'))original.click();
      if(scroll)scroll.scrollTop=scrollTop;state.reading=false;
    }
    return setTree(branches,nodes);
  }
  function setTree(branches,nodes){
    state.branches=branches;state.nodes=nodes;
    if(!nodes.some(n=>n.id===state.selected))state.selected=nodes.find(n=>n.status!=='locked')?.id||nodes[0]?.id||'';
    return nodes.length>0;
  }
  function chrome(root){
    let bar=q('.cc-chrome',root);
    if(!bar){bar=make('header','cc-chrome',root);const logo=make('img','cc-logo',bar);logo.src='assets/ui/cherrift_logo.png';logo.alt='CHERRIFT';const title=make('div','cc-heading',bar);title.innerHTML='<h1>Player Upgrade</h1>';const back=make('button','cc-back',bar);back.type='button';back.dataset.ccBack='';}
    text(q('.cc-back',bar),copy('‹ Vissza','‹ Back'));text(q('.cc-heading h1',bar),copy('Játékosfejlesztés','Player Upgrade'));
    const source=q('#crystalDesktopMenu>.crystal-topbar');if(source&&bar.dataset.signature!==source.innerHTML){q('.crystal-topbar',bar)?.remove();const clone=source.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));bar.append(clone);bar.dataset.signature=source.innerHTML;}
  }
  function drawLinks(track){
    const svg=q('.cc-lines',track);if(!svg)return;
    const rect=track.getBoundingClientRect();if(!rect.width||!rect.height)return;
    // Read geometry together. Appending a path between measurements forces layout.
    const bounds=new Map(qa('[data-cc-select]',track).map(b=>[b.dataset.ccSelect,b.getBoundingClientRect()]));
    const paths=document.createDocumentFragment();
    for(const branch of state.branches){
      if(branch.id==='unique')continue;
      const list=state.nodes.filter(n=>n.branch===branch.id);
      for(let i=1;i<list.length;i++){
        const r=bounds.get(list[i-1].id),s=bounds.get(list[i].id);if(!r||!s)continue;
        const up=s.top<r.top;
        const x1=r.left+r.width/2-rect.left,x2=s.left+s.width/2-rect.left;
        const y1=(up?r.top:r.bottom)-rect.top,y2=(up?s.bottom:s.top)-rect.top,m=(y1+y2)/2;
        const p=document.createElementNS(svg.namespaceURI,'path');
        p.setAttribute('d','M '+x1+' '+y1+' C '+x1+' '+m+' '+x2+' '+m+' '+x2+' '+y2);
        p.dataset.branch=branch.id;
        p.setAttribute('class','cc-link '+(list[i].status==='locked'?'locked':'lit'));
        if(branch.color)p.style.setProperty('--branch-light',branch.color);
        paths.append(p);
        if(list[i-1].rank>0 && list[i].status!=='locked'){
          const spark=p.cloneNode(false);
          spark.classList.add('cc-flow');
          paths.append(spark);
        }
      }
    }
    svg.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
    svg.replaceChildren(paths);
    focusLinks(track);
  }
  function focusLinks(root){
    for(const path of qa('.cc-link',root)){
    }
  }
  function graph(root){
    let map=q('.cc-map',root);
    if(!map){
      map=make('section','cc-map',root);map.setAttribute('aria-label',copy('Fejlesztési fa','Upgrade tree'));
      const scroll=make('div','cc-scroll',map);scroll.tabIndex=0;
      const track=make('div','cc-track',scroll);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','cc-lines');svg.setAttribute('aria-hidden','true');track.append(svg);
      make('div','cc-nodes',track);
      if(window.ResizeObserver){treeObserver=new ResizeObserver(()=>drawLinks(track));treeObserver.observe(track);}
    }
    const scroll=q('.cc-scroll',map),track=q('.cc-track',map),container=q('.cc-nodes',map);
    const signature=JSON.stringify([state.nodes,Number(window.UI?.save?.account?.level)||1,copy('hu','en')]);if(state.graph===signature)return;
    const first=!state.graph,oldBottom=scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop,focused=q('.cc-nodes :focus',map)?.dataset.ccSelect;
    state.graph=signature;container.replaceChildren();
    // The dependency order can differ from the level gates. Keep each branch
    // in its own column and draw independent skills outside the paths.
    const groups=new Map();
    for(const node of state.nodes){
      const step=node.branch==='unique'?Infinity:node.index;
      if(!groups.has(step))groups.set(step,[]);
      groups.get(step).push(node);
    }
    for(const [step,nodes] of [...groups].sort(([a],[b])=>b-a)){
      const independent=step===Infinity;
      const gates=nodes.map(n=>Math.max(1,n.unlock));
      const same=gates.every(l=>l===gates[0]);
      const band=make('section','cc-band',container);
      if(same)band.dataset.level=String(gates[0]);
      band.classList.toggle('cc-independent',independent);
      band.classList.toggle('cc-level-reached',Math.max(...gates)<=(Number(window.UI?.save?.account?.level)||1));
      const label=make('h3','cc-level-label',band);
      label.textContent=independent?copy('Egyedi','Unique'):'◆ '+(step+1);
      const row=make('div','cc-band-nodes',band);
      for(const node of nodes){
        const level=Math.max(1,node.unlock);
        const button=document.createElement('button');button.type='button';button.className='cc-node '+node.status;button.dataset.ccSelect=node.id;
        if(node.color)button.style.setProperty('--branch-light',node.color);
        const icon=document.createElement(node.icon?'img':'span');icon.className='cc-node-icon';if(node.icon){icon.src=node.icon;icon.alt='';icon.draggable=false;}else icon.textContent=node.glyph;
        const name=document.createElement('span');name.className='cc-node-label';name.textContent=node.name;
        const rank=document.createElement('small');rank.textContent=node.rank+'/'+node.max;rank.dataset.requiredLevel=String(level);
        const words=document.createElement('span');words.className='cc-node-copy';words.append(name,rank);button.append(icon,words);
        if(node.status==='locked'){const lock=document.createElement('span');lock.className='cc-lock';lock.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8" width="12" height="10" rx="2"/><path d="M6 8V5a4 4 0 0 1 8 0v3" fill="none"/></svg>';button.append(lock);}
        button.setAttribute('aria-label',node.name+', '+node.rank+'/'+node.max+', Lv. '+level+(node.status==='locked'?copy(', zárolva',', locked'):''));
        window.CHERRIFT_UI?.hint(button,[node.name,node.desc,node.current+' → '+node.next,node.gate].filter(Boolean).join('\n'));
        row.append(button);
      }
    }
    scroll.scrollTop=first?scroll.scrollHeight:Math.max(0,scroll.scrollHeight-scroll.clientHeight-oldBottom);
    if(!treeObserver||!first)drawLinks(track);
    if(focused)qa('[data-cc-select]',container).find(b=>b.dataset.ccSelect===focused)?.focus({preventScroll:true});
  }
  function sidebar(root){
    let panel=q('.cc-sidebar',root);
    if(!panel){panel=make('aside','cc-sidebar',root);panel.innerHTML='<h2></h2><p class="cc-level-title"></p><strong class="cc-player-level"></strong><p class="cc-points"></p><h3 class="cc-bonus-title"></h3><div class="cc-bonuses"></div><button type="button" data-cc-summary></button><button type="button" data-cc-reset></button>';}
    text(q('h2',panel),copy('Fejlesztés','Player Upgrade'));text(q('.cc-level-title',panel),copy('Játékosszint','Player Level'));text(q('.cc-player-level',panel),'Lv. '+(Number(window.UI?.save?.account?.level)||1));
    text(q('.cc-points',panel),copy('Fejlesztési pont: ','Upgrade Points: ')+(Number(window.UI?.save?.account?.skillPoints)||0));
    text(q('.cc-bonus-title',panel),copy('Aktív fejlesztések','Active Bonuses'));
    const list=q('.cc-bonuses',panel),active=state.nodes.filter(n=>n.rank>0),key=JSON.stringify([active.map(n=>[n.name,n.current]),copy('hu','en')]);
    if(list.dataset.signature!==key){list.dataset.signature=key;list.replaceChildren();if(!active.length)text(list,copy('Még nincs fejlesztés.','No upgrades yet.'));for(const n of active){const line=make('p','cc-bonus',list),name=make('span','',line),value=make('b','',line);text(name,n.name);text(value,n.current);}}
    text(q('[data-cc-summary]',panel),copy('Statisztikák','Stat Summary'));text(q('[data-cc-reset]',panel),copy('Visszaállítás','Reset Upgrades'));
    let arsenal=q('.cc-arsenal',root);if(!arsenal){arsenal=make('button','cc-arsenal',root);arsenal.type='button';arsenal.dataset.ccArsenal='';}text(arsenal,copy('Arsenal fejlesztés','Arsenal Upgrade'));
  }
  function updateSelection(root){
    focusLinks(root);
    for(const b of qa('[data-cc-select]',root)){
      b.setAttribute('aria-pressed',String(b.dataset.ccSelect===state.selected));
    }
  }
  function detail(root){
    const node=state.nodes.find(n=>n.id===state.selected);if(!node)return;
    let panel=q('.cc-detail',root);if(!panel){panel=make('aside','cc-detail',root);panel.setAttribute('aria-live','polite');panel.innerHTML='<div class="cc-account"><div><small></small><b></b></div><div><small></small><b></b></div></div><div class="cc-selected-icon"><img alt=""></div><p class="cc-category"></p><h2></h2><p class="cc-rank-text"></p><div class="cc-ranks"></div><p class="cc-description"></p><div class="cc-values"><div><small></small><b></b></div><div><small></small><b></b></div></div><section class="cc-requirements"><h3></h3><p class="cc-cost"></p><p class="cc-level"></p><p class="cc-prereq"></p></section><button type="button" class="cc-upgrade" data-cc-upgrade></button><p class="cc-status"></p><div class="cc-tools"><button type="button" data-cc-resonance></button></div>';}
    const points=Number(window.UI?.save?.account?.skillPoints)||0,level=Number(window.UI?.save?.account?.level)||1;
    const accounts=qa('.cc-account>div',panel);text(q('small',accounts[0]),copy('JÁTÉKOSSZINT','PLAYER LEVEL'));text(q('b',accounts[0]),level);text(q('small',accounts[1]),copy('KÉPESSÉGPONT','SKILL POINTS'));text(q('b',accounts[1]),points);
    const iconBox=q('.cc-selected-icon',panel);if(iconBox.dataset.icon!==node.icon+'|'+node.glyph){iconBox.dataset.icon=node.icon+'|'+node.glyph;iconBox.replaceChildren();if(node.icon){const img=document.createElement('img');img.src=node.icon;img.alt='';iconBox.append(img);}else iconBox.textContent=node.glyph;}
    text(q('.cc-category',panel),state.branches.find(b=>b.id===node.branch)?.name||'');text(q('h2',panel),node.name);text(q('.cc-description',panel),node.desc);
    const pips=q('.cc-ranks',panel),rankKey=`${node.rank}/${node.max}`;text(q('.cc-rank-text',panel),copy('Jelenlegi rang: ','Current Rank: ')+rankKey);if(pips.dataset.rank!==rankKey){pips.replaceChildren();for(let i=0;i<node.max;i++){const p=document.createElement('i');p.className=i<node.rank?'filled':'';pips.append(p);}pips.dataset.rank=rankKey;}pips.setAttribute('aria-label',rankKey);
    const values=qa('.cc-values>div',panel);text(q('small',values[0]),copy('JELENLEGI','CURRENT'));text(q('b',values[0]),node.current);text(q('small',values[1]),copy('KÖVETKEZŐ','NEXT'));text(q('b',values[1]),node.status==='maxed'?'MAX':node.next);
    text(q('.cc-requirements h3',panel),copy('KÖVETELMÉNYEK','REQUIREMENTS'));text(q('.cc-cost',panel),node.status==='maxed'?'':copy('Költség: 1 képességpont','Cost: 1 skill point'));text(q('.cc-level',panel),`${copy('Szükséges játékosszint','Required player level')}: ${Math.max(1,node.unlock)}`);
    const list=state.nodes.filter(n=>n.branch===node.branch),previous=node.branch==='unique'?null:list[node.index-1];text(q('.cc-prereq',panel),previous?`${copy('Előfeltétel','Prerequisite')}: ${previous.name} ${previous.rank}/${previous.max}`:copy('Az ág kezdő fejlesztése.','First upgrade in this branch.'));
    const action=q('[data-cc-upgrade]',panel);action.disabled=node.disabled||state.pending;text(action,state.pending?copy('FOLYAMATBAN…','UPGRADING…'):node.status==='maxed'?'MAX':copy('FEJLESZTÉS','UPGRADE'));
    text(q('.cc-status',panel),node.status==='maxed'?copy('Elérted a maximális rangot.','Maximum rank reached.'):node.gate||(points<1?copy('Nincs elkölthető képességpontod.','No skill points available.'):copy('A fejlesztés az összes Cherryre érvényes.','This upgrade applies to every Cherry.')));
    const status=q('.cc-status',panel);
    if(status) {
      const kind=node.status==='locked'?'locked':node.status==='maxed'?'success':'info';
      if(status.dataset.cuState!==kind)status.dataset.cuState=kind;
    }
    text(q('[data-cc-resonance]',panel),'ELEMENTAL RESONANCE');
    const key=node.id;if(state.detail!==key){animate(panel,[{opacity:.3,transform:'translate3d(18px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],240);state.detail=key;}
  }
  function sync(){
    if(state.reading)return;const root=q('#playerUpgrade');if(!desktop()||!visible(root)||root.classList.contains('resonance-mode-v095')||document.body.classList.contains('is-playing')){if(state.active)restore();return;}
    const signature=JSON.stringify([copy('hu','en'),window.UI?.save?.account,qa('[data-v096-skill-card]',root).map(n=>[Object.assign({},n.dataset),q('[data-v082-skill]',n)?.disabled])]);
    if(state.signature!==signature){if(!snapshot(root))return;state.signature=signature;}
    state.active=true;if(!document.body.classList.contains('celestial-upgrade'))document.body.classList.add('celestial-upgrade');chrome(root);sidebar(root);graph(root);updateSelection(root);detail(root);
  }
  function schedule(){if(!desktop()&&!state.active)return;if(state.reading||state.queued)return;state.queued=true;queueMicrotask(()=>{state.queued=false;sync();});}
  async function upgrade(){
    const node=state.nodes.find(n=>n.id===state.selected);if(!desktop()||!state.active||!node||node.disabled||state.pending)return;
    state.pending=true;detail(q('#playerUpgrade'));
    try{if(window.CHERRIFT_ONLINE?.perform)await window.CHERRIFT_ONLINE.perform('upgrade_skill',{node_id:node.id});else{q(`[data-v096-skill-branch="${node.branch}"]`,q('#playerUpgrade'))?.click();q(`[data-v082-skill="${node.id}"]`,q('#playerUpgrade'))?.click();}}
    catch{window.UI?.toast?.(copy('A fejlesztés nem sikerült. Próbáld újra.','Upgrade failed. Please retry.'));}
    finally{
      state.pending=false;state.signature='';schedule();
      queueMicrotask(()=>{
        if(!state.active||!window.document?.body||!state.nodes.some(n=>n.id===node.id&&n.rank>node.rank))return;
        const target=qa('#playerUpgrade [data-cc-select]').find(b=>b.dataset.ccSelect===node.id);
        if(target)window.CHERRIFT_UI?.animate?.(target,'success');
      });
    }
  }
  function back(){if(state.exit||state.pending||!desktop()||!visible(q('#playerUpgrade')))return;state.exit=1;try{window.UI?.open?.('menu');sync();window.CHERRIFT_DESKTOP_MENU?.sync?.();}finally{state.exit=0;}}
  function start(){if(window.CHERRIFT_LAYOUT?.isPhone && !desktop())return;
    // Android has its own presentation; no PC-only DOM observer on phones.
    if (document.documentElement.classList.contains('android-lobby-device')) return;
    if(state.started)return;const app=q('#app');if(!app)return;state.started=true;new MutationObserver(records=>{const root=q('#playerUpgrade');if(!state.reading&&records.some(r=>!r.target.closest?.('[data-cc-owned]')&&(r.target===root||r.target===app||(visible(root)&&root?.contains(r.target)))))schedule();}).observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});sync();}
  document.addEventListener('click',event=>{
    if(!state.active||!desktop()||state.reading)return;const b=event.target.closest('button');if(!b)return;
    if(b.dataset.ccSelect){state.selected=b.dataset.ccSelect;sync();}
    else if(b.hasAttribute('data-cc-upgrade'))upgrade();
    else if(b.hasAttribute('data-cc-back'))back();
    else if(b.hasAttribute('data-cc-arsenal')&&!state.pending){window.UI?.open?.('arsenalV070');sync();}
    else if(b.hasAttribute('data-cc-skin'))window.UI?.open?.('skins');
    else if(b.hasAttribute('data-cc-resonance'))q('[data-elemental-mode="resonance"]',q('#playerUpgrade'))?.click();
    else if(b.hasAttribute('data-cc-summary'))q('.skill-toolbar-v082 [data-v082-open="statSummaryV082"]',q('#playerUpgrade'))?.click();
    else if(b.hasAttribute('data-cc-reset'))q('.skill-toolbar-v082 [data-v082-reset-tree]',q('#playerUpgrade'))?.click();
    else if(b.closest('.cc-chrome')){if(b.dataset.crystalRoute)window.UI?.open?.(b.dataset.crystalRoute);else if(b.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);else if(b.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();}
  },true);
  document.addEventListener('keydown',event=>{
    if(!state.active||!desktop()||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
    if(qa('[role=dialog][aria-modal=true],.v082-modal,.prebeta-frame-modal').some(visible))return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();back();return;}
    if(!event.target.closest('[data-cc-select]'))return;const nodes=state.nodes;let index=nodes.findIndex(n=>n.id===event.target.closest('[data-cc-select]').dataset.ccSelect);
    if(event.key==='ArrowRight')index++;else if(event.key==='ArrowLeft')index--;else if(event.key==='ArrowDown')index+=6;else if(event.key==='ArrowUp')index-=6;else if(event.key==='Home')index=0;else if(event.key==='End')index=nodes.length-1;else return;
    event.preventDefault();state.selected=nodes[(index+nodes.length)%nodes.length].id;sync();const target=q(`[data-cc-select="${state.selected}"]`,q('#playerUpgrade'));target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  },true);
  document.addEventListener('pointerover',event=>{if(!state.active||!desktop())return;const b=event.target.closest('#playerUpgrade button');if(b&&!b.disabled&&!b.contains(event.relatedTarget)&&performance.now()-state.hover>100){state.hover=performance.now();if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.();}},{passive:true});
  window.addEventListener('resize',()=>{schedule();const track=q('#playerUpgrade .cc-track');if(track)drawLinks(track);},{passive:true});for(const e of ['cherrift:languagechange','cherrift:savechange'])window.addEventListener(e,()=>{state.signature='';schedule();});
  window.addEventListener('cherrift:layoutchange',()=>{if(desktop())start();sync();});window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});window.CHERRIFT_DESKTOP_UPGRADE=Object.freeze({sync,isDesktop:desktop});
})();
