(() => {
 'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const hu=()=>window.UI?.save?.settings?.language==='hu';
 const tr=(hungarian,english)=>hu()?hungarian:english;
 const state={events:[],category:'limited',selected:null,open:false,ready:false,error:false,server:0,received:0,timer:0,generation:0,flight:null,lastSuccess:0,nextPoll:0};
 const panel=()=>document.getElementById('eventHubPrebeta');
 const now=()=>state.server+(performance.now()-state.received);
 const active=id=>state.ready&&state.events.some(e=>e.id===id&&(!e.starts_at||Date.parse(e.starts_at)<=now())&&(!e.ends_at||Date.parse(e.ends_at)>now()));
 const list=()=>state.events.filter(e=>e.category===state.category&&active(e.id));
 function render(){
  if(!state.open||!panel())return;
  const before=panel().querySelector('.hub-list');
  const sameCategory=before?.dataset.category===state.category;
  const scroll=sameCategory?before.scrollTop:0;
  const detailScroll=sameCategory&&before.dataset.selected===state.selected?panel().querySelector('.hub-detail')?.scrollTop:0;
  const rows=list();if(!rows.some(e=>e.id===state.selected))state.selected=null;
  const event=rows.find(e=>e.id===state.selected);
  const title=tr('Események','Events');
  const limited=tr('Időszakos','Limited time'),permanent=tr('Állandó','Permanent');
  const message=state.error?tr('Az események átmenetileg nem érhetők el.','Events are temporarily unavailable.'):!state.ready?tr('Események betöltése…','Loading events…'):tr('Válassz egy eseményt a részletekhez.','Choose an event to explore.');
  let content=`<div class="hub-empty"><span>✿</span><h2>CHERRIFT ${title}</h2><p>${message}</p></div>`;
  if(event){content=event.renderer==='closed-beta'?window.CHERRIFT_PREBETA_EVENT?.content()||'':`<article class="hub-content"><p class="hub-kicker">${esc(event.category==='limited'?limited.toUpperCase():permanent.toUpperCase())}</p><h2>${esc(event.name)}</h2><p>${esc(event.description)}</p>${event.sections.map(s=>`<section><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></section>`).join('')}</article>`;}
  panel().innerHTML=`<div class="event-shell-pb event-hub"><header><button data-event-back aria-label="${tr('Főmenü','Lobby')}">←</button><div><small>CHERRIFT</small><h1>${title}</h1></div><button data-hub-refresh class="hub-refresh">${tr('Frissítés','Refresh')}</button></header><div class="hub-body"><nav class="hub-categories" aria-label="${tr('Eseménykategóriák','Event categories')}"><button data-hub-category="limited" class="${state.category==='limited'?'active':''}" title="${limited}" aria-label="${limited}" aria-pressed="${state.category==='limited'}">⌛</button><button data-hub-category="permanent" class="${state.category==='permanent'?'active':''}" title="${permanent}" aria-label="${permanent}" aria-pressed="${state.category==='permanent'}">∞</button></nav><aside class="hub-list" aria-label="${title}">${rows.map((e,i)=>`<button data-hub-event="${esc(e.id)}" class="${e.id===state.selected?'active':''}" aria-pressed="${e.id===state.selected}"><small>${String(i+1).padStart(2,'0')}</small><strong>${esc(e.name)}</strong><span>${e.ends_at?tr('Vége: ','Until ')+esc(new Date(e.ends_at).toLocaleString(hu()?'hu-HU':'en-GB')):permanent}</span></button>`).join('')||`<p>${state.error?tr('Nem sikerült betölteni az eseményeket.','Unable to load events.'):state.ready?tr('Ebben a kategóriában nincs aktív esemény.','No active events in this category.'):tr('Betöltés…','Loading…')}</p>`}</aside><main class="hub-detail">${content}</main></div></div>`;
  const rail=panel().querySelector('.hub-list');let y=0,top=0,drag=false;
  rail.dataset.category=state.category;rail.dataset.selected=state.selected||'';
  rail.scrollTop=scroll;
  if(detailScroll)panel().querySelector('.hub-detail').scrollTop=detailScroll;
  rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;y=e.clientY;top=rail.scrollTop;drag=false;});
  rail.addEventListener('pointermove',e=>{if(!(e.buttons&1)||e.pointerType!=='mouse')return;if(Math.abs(e.clientY-y)>5){drag=true;rail.scrollTop=top-(e.clientY-y);}});
  rail.addEventListener('click',e=>{if(drag){e.preventDefault();e.stopImmediatePropagation();drag=false;}},true);
 }
 const networkStats={requests:0,coalesced:0,cacheHits:0};
 function schedulePoll(){
  clearTimeout(state.timer);state.timer=0;
  if(document.hidden||window.navigator?.onLine===false)return;
  state.timer=setTimeout(()=>refresh({automatic:true}),Math.max(50,state.nextPoll-performance.now()));
 }
 function refresh({automatic=false,maxAge=0}={}){
  // PC Local has no event feed. An empty base URL otherwise polls the preview
  // server's nonexistent /functions endpoint on every retry.
  if(window.CHERRIFT_PREVIEW && !window.CHERRIFT_SUPABASE_CONFIG?.url){
   state.error=true;
   render();
   return Promise.resolve();
  }
  if(automatic&&(document.hidden||window.navigator?.onLine===false))return Promise.resolve();
  if(state.flight){networkStats.coalesced++;return state.flight;}
  if(state.ready&&maxAge>0&&performance.now()-state.lastSuccess<maxAge&&performance.now()<state.nextPoll){
   networkStats.cacheHits++;schedulePoll();return Promise.resolve();
  }
  clearTimeout(state.timer);state.timer=0;
  const generation=++state.generation;
  const flight=Promise.resolve().then(async()=>{
   try{
    networkStats.requests++;
    const conf=window.CHERRIFT_SUPABASE_CONFIG;
    const res=await fetch(conf.url+'/functions/v1/event-feed',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error('events_unavailable');const data=await res.json();
    if(generation!==state.generation)return;
    if(!Array.isArray(data.events)||!Number.isFinite(Date.parse(data.server_time)))throw Error('invalid_feed');
    state.events=data.events;state.server=Date.parse(data.server_time);state.received=performance.now();state.lastSuccess=state.received;state.ready=true;state.error=false;
    const boundary=data.next_transition?Date.parse(data.next_transition)-state.server:60000;
    state.nextPoll=performance.now()+Math.max(50,Math.min(60000,Number.isFinite(boundary)?boundary+30:60000));
   }catch(error){
    if(generation!==state.generation)return;
    state.events=[];state.ready=false;state.error=true;state.nextPoll=performance.now()+30000;
   }
   render();
  }).finally(()=>{if(state.flight===flight){state.flight=null;schedulePoll();}});
  state.flight=flight;return flight;
 }
 function open(id,tab){
  const p=panel();if(!p)return;
  window.UI?.open?.('menu');document.querySelectorAll('#app > .panel').forEach(n=>n.classList.add('hidden'));
  p.classList.remove('hidden');p.style.removeProperty('display');p.setAttribute('aria-hidden','false');document.body.classList.add('prebeta-event-open');
  document.body.classList.remove('is-playing','is-levelup','is-loading-stage');state.open=true;
  if(id&&active(id)){state.selected=id;state.category=state.events.find(e=>e.id===id).category;if(tab)window.CHERRIFT_PREBETA_EVENT?.setTab(tab);}
  render();refresh({maxAge:10000});
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest?.('[data-hub-category],[data-hub-event],[data-hub-refresh]');if(!button)return;
  e.preventDefault();if(button.dataset.hubCategory){state.category=button.dataset.hubCategory;state.selected=null;render();}
  else if(button.dataset.hubEvent){if(active(button.dataset.hubEvent)){state.selected=button.dataset.hubEvent;render();}}
  else refresh();
 });
 window.addEventListener('cherrift:prebeta-event-close',()=>{state.open=false;});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(state.timer);state.timer=0;}else refresh({automatic:true,maxAge:10000});});
 window.addEventListener('cherrift:languagechange',render);
 window.addEventListener('online',()=>refresh({automatic:true}));
 window.addEventListener('offline',()=>{clearTimeout(state.timer);state.timer=0;});
 window.CHERRIFT_EVENT_HUB=Object.freeze({open,render,isActive:active,refresh,networkStats:()=>({...networkStats}),hide:()=>{state.open=false;}});
 refresh({automatic:true});
})();
