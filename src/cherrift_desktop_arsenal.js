/* Sakura Arsenal: presentation only; native slot progression and online actions remain authoritative. */
(()=>{
'use strict';
if(window.CHERRIFT_DESKTOP_ARSENAL)return;
const q=(s,r=document)=>r?.querySelector(s),qa=(s,r=document)=>Array.from(r?.querySelectorAll(s)||[]);
const copy=(hu,en)=>window.UI?.save?.settings?.language==='en'?en:hu;
const desktop=()=>!!window.document?.documentElement&&!document.documentElement.classList.contains('android-lobby-device')&&(window.CHERRIFT_DESKTOP_MENU?.isDesktop?.()??(innerWidth>=821&&!(navigator.maxTouchPoints>0&&innerHeight<=600)));
const visible=n=>!!n&&!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none';
const slots=['Weapon','Helmet','Armor','Gloves','Boots','Ring','Necklace'];
const labels={Weapon:'Fegyver',Helmet:'Sisak',Armor:'Páncél',Gloves:'Kesztyű',Boots:'Csizma',Ring:'Gyűrű',Necklace:'Nyaklánc'};
// Temporary artwork: replace these seven paths to update every Arsenal slot icon.
const slotIcons=Object.freeze({
 Weapon:'assets/items/cores/weapon_core.png',
 Helmet:'assets/items/cores/helmet_core.png',
 Armor:'assets/items/cores/chestplate_core.png',
 Gloves:'assets/items/cores/glove_core.png',
 Boots:'assets/items/cores/boots_core.png',
 Ring:'assets/items/cores/ring_core.png',
 Necklace:'assets/items/cores/necklance_core.png'
});
function slotArt(parent,s,cls){let img=q('img',parent);if(!img){img=make('img',cls,parent);img.alt='';img.draggable=false;}if(img.getAttribute('src')!==slotIcons[s])img.src=slotIcons[s];}
const name=s=>copy(labels[s]||s,s);
let active=false,started=false,queued=false,observer=null,rootRef=null,slot='Weapon',pending=false,disposed=false;
const lifecycleObservers=[];
const txt=(n,v)=>{if(n&&n.textContent!==String(v))n.textContent=String(v);};
function make(tag,cls,parent){const n=document.createElement(tag);n.className=cls;n.dataset.saOwned='';n.dataset.i18nIgnore='true';parent.append(n);return n;}
function btn(parent,cls,action,label){const b=make('button',cls,parent);b.type='button';b.dataset.saAction=action;b.textContent=label;return b;}
function current(s){return Math.max(1,Number(window.UI?.save?.arsenal?.slots?.[s]?.level)||1);}
function maxLevel(){return Math.max(1,Number(window.CHERRIFT_BALANCE?.arsenal?.maxLevel)||30);}
function native(root,s){return qa('[data-v070-slot-card]',root).find(n=>n.dataset.v070SlotCard===s);}
function nativeAction(root,s){const card=native(root,s);return card?q('.arsenal-main-action-v082,[data-v070-level]',card):null;}
function available(root,s){const b=nativeAction(root,s);return !!b&&!b.disabled&&b.hasAttribute('data-v070-level');}
function restore(){if(rootRef){qa('[data-sa-owned]',rootRef).forEach(n=>n.remove());}observer?.disconnect();observer=null;rootRef=null;document.body.classList.remove('sakura-arsenal');active=false;}
function chrome(root){
 let h=q('.sa-chrome',root);if(!h){h=make('header','sa-chrome',root);const img=make('img','sa-logo',h);img.src='assets/ui/cherrift_logo.png';img.alt='CHERRIFT';make('h1','sa-heading',h);btn(h,'sa-back','back','‹');}
 txt(q('.sa-heading',h),copy('Arsenal fejlesztés','Arsenal Upgrade'));const back=q('.sa-back',h);back.setAttribute('aria-label',copy('Vissza a Gear menübe','Back to Gear'));
 const bar=q('#crystalDesktopMenu>.crystal-topbar');if(bar&&h.dataset.signature!==bar.innerHTML){q('.crystal-topbar',h)?.remove();const clone=bar.cloneNode(true);qa('[id]',clone).forEach(n=>n.removeAttribute('id'));h.append(clone);h.dataset.signature=bar.innerHTML;}
 let swap=q('.sa-swap',root);if(!swap)swap=btn(root,'sa-swap','player','Player Upgrade');txt(swap,'Player Upgrade');
}
function sidebar(root){
 let p=q('.sa-sidebar',root);if(!p){p=make('aside','sa-sidebar',root);p.innerHTML='<h2></h2><p class="sa-level-title"></p><strong class="sa-level"></strong><p class="sa-gate"></p><h3 class="sa-bonus-title"></h3><div class="sa-bonuses"></div><h3 class="sa-material-title"></h3><div class="sa-materials"></div>';}
 const save=window.UI.save,gate=window.CHERRIFT_GEAR_REWORK?.arsenalGate?.(save);const avg=slots.reduce((a,s)=>a+current(s),0)/slots.length;
 txt(q('h2',p),'Arsenal');txt(q('.sa-level-title',p),copy('Átlagos Arsenal szint','Average Arsenal Level'));txt(q('.sa-level',p),'Lv. '+Math.ceil(avg));
 txt(q('.sa-gate',p),gate?copy('Következő szintkapu: ','Current level gate: ')+gate.cap+' · '+(slots.length-gate.lagging.length)+'/'+slots.length:'');
 txt(q('.sa-bonus-title',p),copy('Slot szorzók','Slot Multipliers'));txt(q('.sa-material-title',p),copy('Anyagok','Materials'));
 const list=q('.sa-bonuses',p),values=slots.map(s=>[s,current(s),(native(root,s)?q('header>b',native(root,s))?.textContent?.trim():null)||Math.ceil(Number(((window.CHERRIFT_V070?.arsenalMultiplier?.(save.arsenal.slots[s]||{level:1})??1)*100).toPrecision(12)))+'%']);
 const sig=JSON.stringify([values,copy('hu','en')]);if(list.dataset.signature!==sig){list.dataset.signature=sig;list.replaceChildren();for(const [s,l,m] of values){const row=make('p','sa-bonus',list);make('span','',row).textContent=name(s)+' · '+l;make('b','',row).textContent=m;}}
 const mats=q('.sa-materials',p),note=q('.arsenal-note-v070',root);const msig=JSON.stringify([save.coins,save.bag?.materials,note?.textContent,copy('hu','en')]);if(mats.dataset.signature!==msig){mats.dataset.signature=msig;mats.replaceChildren();for(const [k,v] of [['Coin',Math.floor(save.coins||0)],['Gear Scrap',save.bag?.materials?.gearScrap||0]]){const row=make('p','sa-bonus',mats);make('span','',row).textContent=k;make('b','',row).textContent=v;}for(const item of qa('[data-v082-material]',note)){if(item.dataset.v082Material==='gearScrap')continue;const b=make('button','sa-material',mats);b.type='button';b.dataset.saMaterial=item.dataset.v082Material;b.textContent=item.textContent.trim();}}
}
function graph(root){
 let p=q('.sa-map',root);
 if(!p){
   p=make('section','sa-map',root);
   const nav=make('nav','sa-slots',p);
   nav.setAttribute('aria-label',copy('Arsenal slotok','Arsenal slots'));
   for(const s of slots){const b=make('button','sa-slot',nav);b.type='button';b.dataset.saSlot=s;const art=make('span','sa-slot-art',b);slotArt(art,s,'sa-icon');const words=make('span','sa-slot-copy',b);make('b','sa-slot-name',words);make('small','sa-slot-level',words);}
   const show=make('section','sa-showcase',p);
   const stage=make('div','sa-stage',show);stage.setAttribute('aria-hidden','true');
   make('div','sa-aura',stage);make('div','sa-hero',stage);
   make('h2','sa-hero-title',show);make('p','sa-hero-desc',show);
   const progress=make('div','sa-progress',show);make('p','sa-progress-label',progress);
   const line=make('div','sa-progress-track',progress);line.setAttribute('role','progressbar');make('div','sa-progress-fill',line);
   make('div','sa-milestones',progress);
 }
 for(const b of qa('.sa-slot',p)){const s=b.dataset.saSlot;txt(q('.sa-slot-name',b),name(s));txt(q('.sa-slot-level',b),'Lv. '+current(s));b.setAttribute('aria-pressed',String(s===slot));b.setAttribute('aria-label',name(s)+' Lv. '+current(s));b.disabled=pending;}
 const now=current(slot),cap=maxLevel(),hero=q('.sa-hero',p);slotArt(hero,slot,'sa-hero-icon');
 txt(q('.sa-hero-title',p),name(slot)+' Arsenal');
 txt(q('.sa-hero-desc',p),copy('Minden ilyen típusú felszerelés statisztikáit erősíti.','Strengthens the stats of all gear of this type.'));
 txt(q('.sa-progress-label',p),copy('Slot fejlődés','Slot Progress')+' · Lv. '+now+' / '+cap);
 const track=q('.sa-progress-track',p),fill=q('.sa-progress-fill',p),percent=cap>1?Math.max(0,Math.min(100,(now-1)/(cap-1)*100)):100;
 track.setAttribute('aria-label',copy('Slot szint','Slot level'));track.setAttribute('aria-valuemin','1');track.setAttribute('aria-valuemax',String(cap));track.setAttribute('aria-valuenow',String(Math.min(cap,now)));fill.style.width=percent+'%';
 const markers=q('.sa-milestones',p),sig=String(cap);if(markers.dataset.signature!==sig){markers.dataset.signature=sig;markers.replaceChildren();const levels=[1];for(let l=5;l<cap;l+=5)levels.push(l);if(cap>1)levels.push(cap);for(const l of levels){const mark=make('span','sa-milestone-marker',markers);mark.dataset.level=String(l);mark.style.left=(cap>1?(l-1)/(cap-1)*100:0)+'%';make('i','',mark);make('small','',mark).textContent='Lv. '+l;}}
 for(const mark of qa('.sa-milestone-marker',markers))mark.classList.toggle('reached',Number(mark.dataset.level)<=now);
}
function detail(root){
 let p=q('.sa-detail',root);if(!p){p=make('aside','sa-detail',root);p.innerHTML='<div class="sa-selected-icon"></div><h2></h2><p class="sa-rank"></p><p class="sa-desc"></p><div class="sa-values"><div><small></small><b></b></div><div><small></small><b></b></div></div><h3 class="sa-require-title"></h3><p class="sa-require"></p><h3 class="sa-cost-title"></h3><div class="sa-cost"></div><p class="sa-status"></p>';btn(p,'sa-upgrade','upgrade','Upgrade');}
 const save=window.UI.save,now=current(slot),cap=maxLevel(),nativeBtn=nativeAction(root,slot),card=native(root,slot),next=now+1;const eligible=now<cap&&available(root,slot)&&!pending;
 slotArt(q('.sa-selected-icon',p),slot,'sa-icon');txt(q('h2',p),name(slot)+' Arsenal');txt(q('.sa-rank',p),copy('Jelenlegi szint: ','Current Level: ')+'Lv. '+now+' / '+cap+' · '+'★'.repeat(Math.min(3,Math.max(1,Math.ceil(now/10)))));txt(q('.sa-desc',p),copy('A slot fejlesztése minden ilyen típusú felszerelésre érvényes.','Upgrading this slot applies to all gear of this type.'));
 const v=qa('.sa-values>div',p),mult=window.CHERRIFT_V070?.arsenalMultiplier?.(save.arsenal.slots[slot])??1+(now-1)*(window.CHERRIFT_BALANCE?.arsenal?.levelMultiplier||.025);
 const projected=1+(Math.min(cap,next)-1)*(window.CHERRIFT_BALANCE?.arsenal?.levelMultiplier||.025);
 txt(q('small',v[0]),copy('Jelenlegi','Current'));txt(q('b',v[0]),Math.ceil(Number((mult*100).toPrecision(12)))+'%');txt(q('small',v[1]),copy('Következő','Next'));txt(q('b',v[1]),Math.ceil(Number((projected*100).toPrecision(12)))+'%');
 txt(q('.sa-require-title',p),copy('Követelmények','Requirements'));txt(q('.sa-require',p),copy('Következő szint: ','Next level: ')+'Lv. '+Math.min(cap,next)+' · '+copy('Játékosszint: ','Player Lv. ')+(save.account?.level||1));
 txt(q('.sa-cost-title',p),copy('Következő fejlesztés költsége','Next Upgrade Cost'));const box=q('.sa-cost',p),source=card?q('.arsenal-compact-cost-v082>div,.arsenal-cost-v070',card):null;const csig=slot+'|'+(source?.textContent||'')+'|'+(source?.innerHTML||'');
 if(box.dataset.signature!==csig){box.dataset.signature=csig;box.replaceChildren();if(source){for(const node of source.children){const m=node.dataset.v082Material;if(m){const b=make('button','sa-material',box);b.type='button';b.dataset.saMaterial=m;b.textContent=node.textContent.trim();}else make('span','',box).textContent=node.textContent.trim();}if(!box.children.length)txt(box,source.textContent.trim());}else txt(box,'—');}
 const status=now>=cap?copy('Maximális szint elérve.','Maximum level reached.'):!available(root,slot)?(nativeBtn?.textContent?.trim()||copy('Zárolva','Locked')):copy('A következő slot szint fejleszthető.','Next slot level is available.');
 txt(q('.sa-status',p),pending?copy('Fejlesztés…','Upgrading…'):status);const action=q('.sa-upgrade',p);action.disabled=!eligible;txt(action,now>=cap?'MAX':copy('Fejlesztés','Upgrade'));
}
function sync(){
 if(disposed||!window.document?.body)return;
 const root=q('#arsenalV070');if(!desktop()||!visible(root)||!window.UI?.save?.arsenal?.slots||document.body.classList.contains('is-playing')){if(active||rootRef)restore();return;}
 if(rootRef!==root){observer?.disconnect();rootRef=root;observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('[data-sa-owned]')))schedule();});observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled']});}
 if(!qa('[data-v070-slot-card]',root).length)return;
 if(!active){active=true;document.body.classList.add('sakura-arsenal');}
 chrome(root);sidebar(root);graph(root);detail(root);
}
function schedule(){if(disposed||!window.document?.body||queued||(!desktop()&&!active))return;queued=true;queueMicrotask(()=>{queued=false;if(!disposed&&window.document?.body)sync();});}
function route(r){if(pending)return;window.UI?.open?.(r);sync();}
document.addEventListener('click',async e=>{
 if(!active||!desktop())return;const b=e.target.closest?.('#arsenalV070 [data-sa-owned]');if(!b)return;
 const node=e.target.closest('.sa-slot[data-sa-slot]');if(node){if(pending)return;slot=node.dataset.saSlot;sync();return;}
 const action=e.target.closest('[data-sa-action]')?.dataset.saAction;
 if(action==='player')route('playerUpgrade');else if(action==='back')route('gear');else if(action==='upgrade'){
 const root=q('#arsenalV070'),nativeBtn=nativeAction(root,slot);if(!pending&&current(slot)<maxLevel()&&available(root,slot)){const selectedSlot=slot;pending=true;sync();try{if(window.CHERRIFT_ONLINE?.perform)await window.CHERRIFT_ONLINE.perform('upgrade_arsenal',{slot:selectedSlot});else nativeBtn.click();}catch{window.UI?.toast?.(copy('A fejlesztés sikertelen.','Upgrade failed.'));}finally{pending=false;if(!disposed&&window.document?.body){schedule();}}}
 }else{const material=e.target.closest('[data-sa-material]');if(material){const original=qa('[data-v082-material]',q('#arsenalV070')).find(n=>!n.closest('[data-sa-owned]')&&n.dataset.v082Material===material.dataset.saMaterial);original?.click();}}
},true);
document.addEventListener('click',e=>{if(!active||!desktop())return;const b=e.target.closest('#arsenalV070 .sa-chrome button');if(!b||b.dataset.saAction)return;if(b.dataset.crystalRoute)route(b.dataset.crystalRoute);else if(b.dataset.crystalTool)window.CHERRIFT_V082?.openMenuTool?.(b.dataset.crystalTool);else if(b.hasAttribute('data-crystal-energy'))window.CHERRIFT_PREBETA?.showEnergyModal?.();},true);
function start(){if(disposed||started||!desktop()||!document.body)return;started=true;const body=document.body;const bodyObserver=new MutationObserver(records=>{if(records.some(r=>r.target===body&&(r.type==='childList'||r.attributeName==='class')))schedule();});bodyObserver.observe(body,{childList:true,attributes:true,attributeFilter:['class']});lifecycleObservers.push(bodyObserver);const app=q('#app');if(app){const appObserver=new MutationObserver(records=>{if(records.some(r=>r.target===app||r.target.id==='arsenalV070'))schedule();});appObserver.observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});lifecycleObservers.push(appObserver);}schedule();}
window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});window.addEventListener('resize',()=>{start();schedule();},{passive:true});for(const e of ['cherrift:layoutchange','cherrift:savechange','cherrift:languagechange','cherrift:economychange'])window.addEventListener(e,()=>{start();schedule();});
function dispose(){disposed=true;for(const o of lifecycleObservers)o.disconnect();lifecycleObservers.length=0;if(window.document?.body)restore();else observer?.disconnect();}
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose();});
window.CHERRIFT_DESKTOP_ARSENAL=Object.freeze({sync,isDesktop:desktop,dispose});
})();
