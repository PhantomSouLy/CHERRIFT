import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_mail.js',import.meta.url),'utf8');
const row=(id,unread,mark)=>`<article class="mail-row-bf ${unread?'unread':''}"><input type="checkbox" data-mail-select="${id}"><button data-mail-id="${id}"><b>${id}</b><span class="mail-reward-mark-bf">${mark}</span></button></article>`;
function fixture(width=1920,height=1080,touch=false,localPreview=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="mailBugfixV0941"><div id="mailBugfixBody"><div class="mail-list-bf">${row('a',true,'✦')}${row('b',false,'›')}${row('c',false,'✓')}</div><button data-mail-claim-all>Claim all</button><button disabled data-mail-delete-selected>Delete</button></div></section></main><section id="mailDetailModalV096" class="hidden" role="dialog" aria-modal="true"><button data-mail-detail-close>Close</button><div id="mailDetailModalBody"><div class="mail-detail-card-bf"><div class="mail-reward-bf"><p>🪙 30 Coin · 💎 2 Blossom Gem</p></div><button data-mail-claim>Claim</button><button disabled data-mail-delete>Delete</button></div></div></section></body>`,{runScripts:'outside-only',pretendToBeVisual:true,url:localPreview?'http://127.0.0.1:5178/':'about:blank'});
 const w=dom.window,q=s=>w.document.querySelector(s),root=q('#mailBugfixV0941'),modal=q('#mailDetailModalV096'),calls=[],observers=[];let closed=false;
 if(localPreview)w.CHERRIFT_PREVIEW={};
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=s=>({matches:s.includes('coarse')?touch:s.includes('reduced-motion')});
 w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn();});const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 w.UI={save:{settings:{language:'en'},mailbox:{states:{}}},open:r=>{calls.push(r);root.classList.add('hidden');}};
 root.addEventListener('click',e=>{const b=e.target.closest('[data-mail-id]');if(b){calls.push('read:'+b.dataset.mailId);modal.classList.remove('hidden');}if(e.target.closest('[data-mail-claim-all]'))calls.push('claim-all');});
 modal.addEventListener('click',e=>{if(e.target.closest('[data-mail-detail-close]'))modal.classList.add('hidden');if(e.target.closest('[data-mail-claim]'))calls.push('claim');});
 const before=root.innerHTML,save=JSON.stringify(w.UI.save),native=q('[data-mail-id=a]');w.eval(code);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,q,root,modal,calls,before,save,native,sync:()=>w.CHERRIFT_DESKTOP_MAIL.sync(),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close();}};
}
test('mobile portrait, coarse landscape and tablet leave native markup and state intact',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert(!f.w.document.body.classList.contains('crystal-mail'));}finally{f.close();}}});
test('opening presentation never reads mail or claims rewards, and repeated sync is idempotent',async()=>{const f=fixture();try{f.sync();await new Promise(r=>setTimeout(r,20));assert.deepEqual(f.calls,[]);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.q('[data-mail-id=a]'),f.native);assert.equal(f.root.querySelectorAll('.cm-chrome').length,1);assert.equal(f.root.querySelectorAll('.cm-envelope').length,3);}finally{f.close();}});
test('unread and reward filters hide rows without modifying or triggering native data',()=>{const f=fixture();try{f.q('[data-cm-filter=unread]').click();assert(!f.q('[data-mail-id=a]').closest('article').hidden);assert(f.q('[data-mail-id=b]').closest('article').hidden);f.q('[data-cm-filter=rewards]').click();assert(!f.q('[data-mail-id=c]').closest('article').hidden);assert(f.q('[data-mail-id=b]').closest('article').hidden);assert.deepEqual(f.calls,[]);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('native mail selection, claim and disabled delete handlers remain intact',()=>{const f=fixture();try{f.native.click();f.sync();assert.deepEqual(f.calls,['read:a']);assert.equal(f.native.getAttribute('aria-current'),'true');assert.equal(f.modal.getAttribute('role'),'region');f.q('[data-mail-claim]').click();f.q('[data-mail-claim-all]').click();f.q('[data-mail-delete]').click();assert.deepEqual(f.calls,['read:a','claim','claim-all']);assert.equal(f.modal.querySelectorAll('.cm-reward-cards>div').length,2);}finally{f.close();}});
test('Escape closes reading region and restores focus to selected native row',()=>{const f=fixture();try{f.q('[data-mail-id=c]').click();f.sync();f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));f.sync();assert(f.modal.classList.contains('hidden'));assert.equal(f.w.document.activeElement,f.q('[data-mail-id=c]'));}finally{f.close();}});
test('invisible reward overlay cannot block Escape, but an open reward dialog keeps its keyboard handler',()=>{const f=fixture();try{const overlay=f.w.document.createElement('section');overlay.className='obtained-overlay-v098';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.style.visibility='hidden';f.w.document.body.append(overlay);f.native.click();f.sync();f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));f.sync();assert(f.modal.classList.contains('hidden'));f.native.click();f.sync();overlay.style.visibility='visible';f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(!f.modal.classList.contains('hidden'));}finally{f.close();}});
test('desktop-to-mobile restores markup, ARIA and open native detail dialog',()=>{const f=fixture();try{f.native.click();f.sync();f.q('[data-cm-filter=unread]').click();f.w.innerWidth=390;f.sync();assert.equal(f.root.innerHTML,f.before);assert.equal(f.modal.getAttribute('role'),'dialog');assert.equal(f.modal.getAttribute('aria-modal'),'true');assert(!f.modal.classList.contains('hidden'));assert.equal(f.q('.cm-reward-cards'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('native list rerender preserves scroll position and reapplies selected state once',()=>{const f=fixture();try{f.native.click();f.sync();const list=f.q('.mail-list-bf');list.scrollTop=123;list.dispatchEvent(new f.w.Event('scroll'));list.outerHTML=`<div class="mail-list-bf">${row('a',false,'✓')}</div>`;f.sync();assert.equal(f.q('.mail-list-bf').scrollTop,123);assert.equal(f.q('[data-mail-id=a]').getAttribute('aria-current'),'true');assert.equal(f.root.querySelectorAll('.cm-envelope').length,1);}finally{f.close();}});
test('back closes native detail before returning to lobby and removes presentation',async()=>{const f=fixture();try{f.native.click();f.sync();f.q('[data-cm-action=back]').click();await new Promise(r=>setTimeout(r,20));assert.equal(f.calls.at(-1),'menu');assert(f.modal.classList.contains('hidden'));assert.equal(f.root.innerHTML,f.before);assert(!f.w.document.body.classList.contains('crystal-mail'));}finally{f.close();}});

test('Sakura Inbox uses independent scene and panel layers; close retains native navigation',()=>{const f=fixture();try{for(const name of ['cm-scenery','cm-room','cm-inbox-panel','cm-reader-panel'])assert.equal(f.root.querySelectorAll('.'+name).length,1);assert.equal(f.q('.cm-ornament'),null);assert.equal(f.q('.cm-petals'),null);f.q('[data-cm-action=close]').click();assert.equal(f.calls.at(-1),'menu');assert.equal(f.root.innerHTML,f.before);}finally{f.close();}});

test('PC Local keeps filters and the empty state inside the inbox through native rerenders',()=>{
 const f=fixture(1920,920,false,true);
 try{
  const inbox=f.q('#mailBugfixBody');
  const redraw=()=>{inbox.innerHTML=`<header class="mail-toolbar-bf"><h3>Inbox</h3></header><div class="mail-list-bf">${row('b',false,'›')}</div>`;f.sync();};
  assert(f.w.document.body.classList.contains('cm-local'));
  f.q('[data-cm-filter=unread]').click();
  for(let render=0;render<2;render++){
   redraw();
   assert.equal(f.q('.mail-toolbar-bf').nextElementSibling,f.q('.cm-filters'));
   assert.equal(f.q('.cm-no-match').parentElement,f.q('.mail-list-bf'));
   assert.equal(f.q('.cm-no-match').hidden,false);
   assert.equal(f.q('[data-cm-filter=unread]').getAttribute('aria-pressed'),'true');
   assert.equal(inbox.querySelectorAll('.cm-filters').length,1);
  }
  f.q('[data-cm-filter=all]').click();
  assert(f.q('.cm-no-match').hidden);
  assert.equal(f.q('[data-mail-id=b] .cm-envelope').alt,'');
  f.w.innerWidth=390;f.sync();
  assert(!f.w.document.body.classList.contains('cm-local'));
  assert.equal(f.q('.cm-filters'),null);
 }finally{f.close();}
});

test('mail checkbox changes keep scroll, DOM and reward deletion rules',async t=>{
 const dom=new JSDOM('<main id="app"></main>',{runScripts:'outside-only'});
 const w=dom.window,q=s=>w.document.querySelector(s);
 t.after(()=>w.close());
 w.UI={save:{settings:{language:'hu'}}};
 w.CHERRIFT_V063={mailCatalog:[{id:'one',title:'Első'},{id:'two',title:'Második',attachments:{coins:5}}]};
 w.eval(readFileSync(new URL('../src/cherrift_account_mail.js',import.meta.url),'utf8'));
 await w.CHERRIFT_ACCOUNT_MAIL.openMail();
 const list=q('.mail-list-bf'),first=q('[data-mail-select]'),remove=q('[data-mail-delete-selected]');
 list.scrollTop=180;
 first.focus();first.click();
 assert.equal(w.document.activeElement,first);
 assert.equal(remove.disabled,false);assert.equal(remove.textContent,'Törlés (1)');
 q('[data-mail-select-all]').click();
 assert.equal(remove.disabled,true);assert.equal(remove.textContent,'Törlés (2)');
 assert.equal(q('[data-mail-select-all]').textContent,'Kijelölés törlése');
 q('[data-mail-select-all]').click();
 assert.equal(q('[data-mail-select]:checked'),null);
 assert.equal(q('.mail-list-bf'),list);assert.equal(list.scrollTop,180);
});
