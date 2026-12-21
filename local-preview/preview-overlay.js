/* CHERRIFT Preview v3: hot CSS/DOM-image updates, deliberately NO automatic full-page reload. */
(() => {
  'use strict';
  if (!window.CHERRIFT_PREVIEW) return;
  const autoKey = 'CHERRIFT_PREVIEW_HOT_ASSETS_V3';
  const traceKey = 'CHERRIFT_PREVIEW_TRACE_V3';
  const $ = selector => document.querySelector(selector);
  let hot = true;
  try {hot = localStorage.getItem(autoKey) !== 'off';} catch {}
  let lastClick = '', lastChange = '', navState = 'indítás', cssCount = 0, imageCount = 0;
  let previousBoot = '', previousStage = '', previousRoute = '', loadWarned = false;
  let pendingCode = [];
  let autoStartAttempted = false;
  let lastStageWarning = '';
  const details = [];
  function record(type, message) {
    details.push({at:new Date().toLocaleTimeString('hu-HU'), type, message:String(message).slice(0,260)});
    if (details.length > 35) details.shift();
    if (type === 'hibakód') console.warn('[CHERRIFT Preview]',message);
  }
  function isVisible(node) {
    if (!node || node.hidden || node.classList.contains('hidden') || node.classList.contains('done')) return false;
    return getComputedStyle(node).display !== 'none' && getComputedStyle(node).visibility !== 'hidden';
  }
  function states() {
    let boot = null, auth = null;
    try {boot = window.CHERRIFT_BOOT?.getState?.();} catch {}
    try {auth = window.CHERRIFT_AUTH?.getState?.();} catch {}
    return { boot, auth,
      bootVisible:isVisible($('#bootV060')),
      stageVisible:isVisible($('#stageLoading')),
      body:document.body?.className||'?',
      gameMode:window.UI?.game?.mode||'?',
      route:document.querySelector('#app .screen:not(.hidden),#app .panel:not(.hidden)')?.id||'?' };
  }
  function report() {
    const s=states();
    return [`CHERRIFT PREVIEW v3 · Diagnosztika`,
      `Oldal: ${location.href}`,
      `Oldal új navigációja: ${performance.getEntriesByType('navigation')[0]?.type || '?'}`,
      `Utoljára kattintva: ${lastClick || '(nincs)'}`,
      `Utoljára módosult forrás: ${lastChange || '(nincs)'}`,
      `Boot phase: ${s.boot?.phase||'?'} · released: ${s.boot?.released||false} · waitingFor: ${s.boot?.waitingFor||'?'}`,
      `Boot látható: ${s.bootVisible} · pályabetöltés látható: ${s.stageVisible}`,
      `UI/game: ${Boolean(window.UI?.save)} / ${s.gameMode} · route: ${s.route}`,
      `Auth: ${s.auth?.mode||'?'} · cloudReady: ${s.auth?.cloudReady||false} · online hook: ${Boolean(window.__CHERRIFT_ONLINE_INSTALLED__)}`,
      `Body: ${s.body}`,
      `Hot assetek: ${hot?'BE':'KI'} · CSS: ${cssCount} · képek: ${imageCount}`,
      `Kódmódosítások (kézi frissítés kell): ${pendingCode.slice(-5).join(', ')||'nincs'}`,
      '',...details.slice(-18).map(x=>`[${x.at}][${x.type}] ${x.message}`)].join('\n');
  }
  const css=document.createElement('style');
  css.textContent=`
    .cr-preview-window{position:fixed!important;box-sizing:border-box;z-index:2147483640;max-width:calc(100vw - 16px);color:#fff;background:#1d1229f7;border:1px solid #b789cd;border-radius:9px;font:12px/1.45 system-ui,sans-serif;pointer-events:auto!important}
    .cr-preview-window[hidden],.cr-preview-window [hidden]{display:none!important}
    .cr-preview-window button,.cr-preview-window select,.cr-preview-window input{appearance:auto;min-width:0;padding:5px 8px;border:1px solid #bb9fd0;border-radius:6px;background:#442953;color:#fff;font:inherit}
    .cr-preview-window button{appearance:none;cursor:pointer}
    .cr-preview-window button:hover:not(:disabled){background:#704783}
    .cr-preview-window :disabled{opacity:.55;cursor:default}
    .cr-preview-window :focus-visible{outline:2px solid #ffd1ed;outline-offset:2px}
    .cr-preview-window [data-preview-drag]{display:flex;align-items:center;gap:6px;cursor:grab;touch-action:none;user-select:none;flex:1}
    .cr-preview-window[data-dragging] [data-preview-drag]{cursor:grabbing}
    .cr-preview-window [data-preview-drag]::before{content:'⠿';color:#d8b8e4;font-size:16px}
    .cr-preview-window header{display:flex;align-items:center;gap:8px;padding:7px 8px}
    .cr-preview-window [data-preview-fold]{padding:3px 7px;touch-action:none}
    .cr-preview-window[data-collapsed] header{padding:3px}
    .cr-preview-window[data-collapsed] :is([data-preview-body],[data-preview-drag]){display:none!important}
    #cr-preview-v3{top:max(86px,11vh);right:12px}
    #cr-preview-v3 header{flex-wrap:wrap}
    #cr-preview-v3 [data-preview-body]{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
    #cr-preview-v3 [data-preview-status]{white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis}
    #cr-preview-debug{right:12px;bottom:12px;width:min(720px,calc(100vw - 16px))}
    #cr-preview-debug pre{max-height:56vh;overflow:auto;overscroll-behavior:contain;margin:0;padding:8px 12px 12px;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 Consolas,monospace}
    #cr-preview-tools{top:12px;left:12px;width:min(370px,calc(100vw - 16px))}
    #cr-preview-tools [data-preview-body]{padding:8px 10px 10px;max-height:72vh;overflow:auto;overscroll-behavior:contain;border-top:1px solid #ad79be60}
    #cr-preview-tools fieldset{border:0;min-width:0;padding:0;margin:0}
    #cr-preview-tools form,#cr-preview-tools .preview-actions{display:flex;flex-wrap:wrap;align-items:end;gap:6px;margin:6px 0 10px}
    #cr-preview-tools label{min-width:0;display:grid;gap:3px;flex:1;color:#eed7f5}
    #cr-preview-tools label:has(input){flex:0 1 82px}
    #cr-preview-tools .preview-feedback{display:block;color:#e9c5f9;overflow-wrap:anywhere}
    #cr-preview-tools .preview-feedback[data-error]{color:#ffb6bb}
    #cr-preview-tools .preview-danger{border-color:#d88293;background:#612c45}
    #cr-preview-tools[data-collapsed],#cr-preview-debug[data-collapsed]{width:auto}
  `;
  document.head.append(css);
  let frontLayer = 2147483640;
  function makeWindow(id, title, compactTitle, content, toolbar = false) {
    const node = document.createElement('section');
    node.id = id;
    node.className = 'cr-preview-window';
    node.setAttribute('aria-label', title);
    const bodyId = id + '-body';
    const body = `<div id="${bodyId}" data-preview-body>${content}</div>`;
    node.innerHTML = `<header><strong data-preview-drag title="Húzd a mozgatáshoz">${title}</strong>${toolbar ? body : ''}<button type="button" data-preview-fold aria-controls="${bodyId}"></button></header>${toolbar ? '' : body}`;
    const fold = node.querySelector('[data-preview-fold]');
    const key = 'CHERRIFT_PREVIEW_WINDOW_' + id;
    let position = null;
    let collapsed = toolbar;
    let drag = null;
    let ignoreClickUntil = 0;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      collapsed = toolbar || saved?.collapsed === true;
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) position = {x:saved.x,y:saved.y};
    } catch {}

    function persist() {
      try { localStorage.setItem(key, JSON.stringify({...position,collapsed})); } catch {}
    }

    function place() {
      if (!position || node.hidden || !node.isConnected) return;
      const x = Math.max(4, Math.min(position.x, innerWidth - node.offsetWidth - 4));
      const top = toolbar ? Math.max(86,innerHeight*.11) : 4;
      const y = Math.max(4, Math.min(Math.max(top,position.y), innerHeight - node.offsetHeight - 4));
      Object.assign(node.style, {left:x+'px', top:y+'px', right:'auto', bottom:'auto'});
    }

    function syncFold() {
      node.toggleAttribute('data-collapsed', collapsed);
      fold.textContent = collapsed ? compactTitle : '−';
      fold.setAttribute('aria-expanded', String(!collapsed));
      fold.title = (collapsed ? 'Kinyitás' : 'Összecsukás') + ' · ' + title;
      fold.setAttribute('aria-label', fold.title);
      place();
    }

    node.addEventListener('pointerdown', event => {
      node.style.zIndex = String(Math.min(++frontLayer, 2147483647));
      if (frontLayer >= 2147483647) {
        frontLayer = 2147483640;
        for (const other of document.querySelectorAll('.cr-preview-window')) other.style.zIndex = '';
        node.style.zIndex = String(++frontLayer);
      }
      if (event.button !== 0 || drag ||
          !event.target.closest(collapsed ? '[data-preview-fold]' : '[data-preview-drag]')) return;
      const {left,top} = node.getBoundingClientRect();
      drag = {id:event.pointerId, x:event.clientX, y:event.clientY, left, top, moved:false, handle:event.target};
      drag.handle.setPointerCapture(event.pointerId);
    });
    node.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx,dy) < 4) return;
      drag.moved = true;
      node.setAttribute('data-dragging','');
      position = {x:drag.left+dx, y:drag.top+dy};
      place();
    });
    function endDrag(event) {
      if (drag?.id !== event.pointerId) return;
      if (drag.moved) {
        position = {x:node.offsetLeft,y:node.offsetTop};
        persist();
        ignoreClickUntil = performance.now() + 300;
      }
      drag = null;
      node.removeAttribute('data-dragging');
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) node.addEventListener(event,endDrag);
    fold.addEventListener('click', event => {
      if (event.detail && performance.now() < ignoreClickUntil) return;
      collapsed = !collapsed;
      syncFold();
      persist();
    });
    node.addEventListener('keydown', event => {
      if (event.target.matches('input,select') ||
          (event.target.matches('button') && [' ','Enter'].includes(event.key))) event.stopPropagation();
    });
    node.addEventListener('wheel', event => event.stopPropagation());
    window.addEventListener('resize',place);
    new ResizeObserver(place).observe(node);
    syncFold();
    return node;
  }

  const bar = makeWindow('cr-preview-v3','CHERRIFT · PREVIEW v3','Preview',
    '<span data-preview-status>Indulás…</span><button type="button" data-preview-auto></button><button type="button" data-preview-reload>Frissítés</button><button type="button" data-preview-info>Diagnosztika</button><button type="button" data-preview-tools-toggle>Debug</button><button type="button" data-preview-copy>Hibalista másolása</button><button type="button" data-preview-reset>Új tesztmentés</button>',true);
  const panel = makeWindow('cr-preview-debug','Diagnosztika','Diag','<pre></pre>');
  const tools = makeWindow('cr-preview-tools','Debug · PC Local','Debug',window.CHERRIFT_PREVIEW_DEBUG?.markup || '');
  const infoButton = bar.querySelector('[data-preview-info]');
  const toolsButton = bar.querySelector('[data-preview-tools-toggle]');
  panel.hidden = tools.hidden = true;
  function toggleWindow(windowNode, button, visible) {
    windowNode.hidden = !visible;
    button.setAttribute('aria-expanded',String(visible));
    button.setAttribute('aria-controls',windowNode.id);
  }
  function showReport(content = report()) {
    panel.querySelector('pre').textContent = content;
    toggleWindow(panel,infoButton,true);
  }
  toggleWindow(panel,infoButton,false);
  toggleWindow(tools,toolsButton,false);
  window.CHERRIFT_PREVIEW_DEBUG?.mount(tools);
  const status=bar.querySelector('[data-preview-status]');
  const autoButton=bar.querySelector('[data-preview-auto]');
  const mount=()=>document.body.append(bar,panel,tools);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  function setStatus(message){status.textContent=message;}
  function syncAuto(){autoButton.textContent=hot?'Hot: BE':'Hot: KI';autoButton.title='Csak CSS és DOM képek frissülnek. Nincs automatikus oldal-újratöltés.';}
  function setHot(value){hot=value;try{localStorage.setItem(autoKey,hot?'on':'off');}catch{}syncAuto();setStatus(hot?'CSS és képek: automatikus':'Hot frissítés: kikapcsolva');}
  syncAuto();
  autoButton.addEventListener('click',()=>setHot(!hot));
  function manualReload(){record('navigáció','Kézi frissítés');try{sessionStorage.setItem(traceKey,JSON.stringify({reason:'manual',at:Date.now()}));}catch{}location.reload();}
  bar.querySelector('[data-preview-reload]').addEventListener('click',manualReload);
  infoButton.addEventListener('click',()=>{if(panel.hidden)showReport();else toggleWindow(panel,infoButton,false);});
  toolsButton.addEventListener('click',()=>toggleWindow(tools,toolsButton,tools.hidden));
  bar.querySelector('[data-preview-copy]').addEventListener('click',()=>{
    const content=report();
    if(navigator.clipboard?.writeText){navigator.clipboard.writeText(content).then(()=>setStatus('Diagnosztika másolva')).catch(()=>showReport(content));}
    else showReport(content);
  });
  bar.querySelector('[data-preview-reset]').addEventListener('click',()=>{if(confirm('Csak a helyi preview mentés törlődik. Biztosan?'))window.CHERRIFT_PREVIEW_RESET?.();});
  try{const past=JSON.parse(sessionStorage.getItem(traceKey)||'null');if(past && Date.now()-past.at<20000)record('navigáció','Legutóbbi oldalelhagyás: '+past.reason);}catch{}
  window.addEventListener('error',e=>{record('hibakód',`${e.message}\n${e.filename||''}:${e.lineno||''}`);showReport();});
  window.addEventListener('unhandledrejection',e=>{record('hibakód',String(e.reason?.stack||e.reason||'Promise error'));showReport();});
  document.addEventListener('click',e=>{
    const t=e.target.closest?.('button,a,input,[role="button"]');
    if(!t || t.closest('.cr-preview-window'))return;
    lastClick=(t.id?'#'+t.id:(t.getAttribute('data-open')?'[data-open='+t.getAttribute('data-open')+']':String(t.textContent||'').trim().slice(0,45)))||t.tagName;
    record('kattintás',lastClick);
    setTimeout(checkTransitions,200);
    setTimeout(checkTransitions,1100);
  },true);
  window.addEventListener('beforeunload',()=>{
    try{sessionStorage.setItem(traceKey,JSON.stringify({reason:'Nem Preview által kért navigáció; utolsó kattintás: '+lastClick,at:Date.now()}));}catch{}
  });
  function checkTransitions(){
    const s=states();
    const b=s.boot?.phase+'|'+s.bootVisible+'|'+s.boot?.released;
    const st=String(s.stageVisible);
    if(b!==previousBoot){record('boot',b);previousBoot=b;}
    if(st!==previousStage){record('pályatöltés',st);previousStage=st;}
    if(s.route!==previousRoute){record('route',s.route);previousRoute=s.route;}
    if(s.boot?.released && s.bootVisible && !loadWarned){loadWarned=true;record('hibakód','A boot overlay újra látható, pedig már released=true.');showReport();}
    if(s.boot?.released && s.stageVisible && s.gameMode!=='running' && s.gameMode!=='playing' && lastStageWarning!==s.gameMode){lastStageWarning=s.gameMode;record('figyelmeztetés','Pályabetöltés látható, miközben a játék módja: '+s.gameMode);}
  }
  function hotUpdate(paths){
    const timestamp=Date.now();
    for(const raw of paths){
      const changedPath='/'+String(raw||'').replace(/^\/+/, '').replaceAll('\\','/');
      if(/\.css$/i.test(changedPath)){
        for(const link of document.querySelectorAll('link[rel="stylesheet"][href]')){
          let url;try{url=new URL(link.href,location.href);}catch{continue;}
          if(url.origin!==location.origin||url.pathname!==changedPath)continue;
          url.searchParams.set('cr_preview_hot',String(timestamp));
          link.href=url.href;cssCount++;
        }
      } else if(/\.(?:png|webp|jpg|jpeg|gif|svg|ico)$/i.test(changedPath)){
        for(const img of document.querySelectorAll('img[src],input[type="image"][src]')){
          let url;try{url=new URL(img.src,location.href);}catch{continue;}
          if(url.origin!==location.origin||url.pathname!==changedPath)continue;
          url.searchParams.set('cr_preview_hot',String(timestamp));img.src=url.href;imageCount++;
        }
      } else if(/\.(?:js|mjs|html|json|wasm)$/i.test(changedPath)){
        pendingCode.push(raw);pendingCode=pendingCode.slice(-8);
        record('kódváltozás',raw+' (Frissítés gomb szükséges)');
        setStatus('Kód változott · Frissítés kell');
      }
    }
  }
  let attempts=0;
  const timer=setInterval(()=>{
    const s=states();
    checkTransitions();
    if(s.boot?.released){
      clearInterval(timer);
      if(!pendingCode.length)setStatus('Kész · nincs automatikus reload');
      return;
    }
    if(s.boot?.phase==='start' && !autoStartAttempted){
      const start=document.getElementById('bootStartV096');
      if(start && !start.hidden && !start.disabled){autoStartAttempted=true;start.click();}
      else if (!$('#bootV060')) {
        autoStartAttempted = true;
        window.CHERRIFT_BOOT.release?.();
      }
    }
    if(++attempts===35){record('figyelmeztetés','Loading túl sokáig tart · '+(s.boot?.waitingFor||'?'));showReport();}
    if(attempts>=150)clearInterval(timer);
  },400);
  const events=new EventSource('/__preview__/events');
  events.addEventListener('ready',()=>{if(!pendingCode.length)setStatus('Kapcsolódva · hot assetek');});
  events.addEventListener('change',event=>{
    let paths=[];try{paths=JSON.parse(event.data)?.paths||[];}catch{}
    if(!paths.length)return;
    lastChange=paths.slice(0,4).join(', ');
    record('forrás',lastChange);
    if(!hot){setStatus('Forrás módosult · Hot: KI');return;}
    hotUpdate(paths);
  });
  events.onerror=()=>setStatus('Fájlfigyelés: offline');
  document.addEventListener('click',event=>{
    const btn=event.target.closest?.('[data-auth-action="discord"],[data-auth-action="signout"],.discord-login');
    if(!btn)return;
    event.preventDefault();event.stopImmediatePropagation();
    window.UI?.toast?.('Helyi Preview: nincs online Discord-belépés.');
  },true);
})();
