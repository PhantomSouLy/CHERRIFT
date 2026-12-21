import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const source = name=>readFileSync(new URL('../src/cherrift_'+name+'.js',import.meta.url),'utf8');
function fixture(t) {
  const {window:w}=new JSDOM('<div id="app"><section id="menu"></section></div>',{runScripts:'outside-only',pretendToBeVisual:true});
  t.after(()=>w.close());
  w.matchMedia=()=>({matches:true});
  w.HTMLElement.prototype.getClientRects=function(){return this.hidden?[]:[{}]};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.UI={save:{settings:{language:'hu'},account:{xp:35,xpNext:90}}};
  const state={mode:'discord',signedIn:true,account:{id:'local-id',provider:'local-preview',name:'Test'}};
  w.CHERRIFT_AUTH={getState:()=>state};
  for(const name of ['ui','menu_ui','rank_art'])w.eval(source(name));
  const d=w.document;
  return {w,d,api:w.CHERRIFT_MENU_UI,state,q:s=>d.querySelector(s)};
}

test('drawer marks the actual destination, restores focus and never reopens the same route',t=>{
  const {w,d,q}=fixture(t);
  const routes=[];
  w.UI.open=name=>routes.push(name);
  w.eval(source('quick_menu'));
  q('#menu').innerHTML=w.CHERRIFT_QUICK_MENU.triggerMarkup()+'<em data-v063-mail-count>3</em>';
  const opener=q('[data-qm-trigger]');
  for(const [id,kind,route] of [['chests','bag','bagV082'],['gachaChestOnlyV12','','gachaV082'],['profileBugfixV0941','','profileV082']]){
    const panel=d.createElement('section');
    panel.className='panel';panel.id=id;panel.dataset.themeEconomyRoute=kind;
    q('#app').append(panel);
    opener.click();
    assert.equal(q('[aria-current=page]').dataset.qmRoute,route);
    assert.equal(q('[data-qm-route=mail]').dataset.qmUnread,'3');
    w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Home'}));
    assert.equal(d.activeElement.dataset.qmRoute,'menu');
    q('[aria-current=page]').click();
    assert.equal(d.activeElement,opener);
    panel.remove();
  }
  assert.deepEqual(routes,[]);
});

test('profile shows rank and XP, copies only the active user ID and removes guest controls',async t=>{
  const {w,q,api,state}=fixture(t);
  w.CHERRIFT_DESKTOP_ACHIEVEMENTS={summarize:()=>({score:15})};
  q('#menu').innerHTML='<div class="profile-info-bf"><div class="profile-lines-bf"></div></div>';
  const written=[];
  w.navigator.clipboard={writeText:async id=>written.push(id)};
  api.profile(q('#menu'));api.profile(q('#menu'));
  assert.equal(q('.cmu-rank b').textContent,'Bronze');
  assert.equal(q('.cmu-phone-xp [role=progressbar]').getAttribute('aria-valuenow'),'35');
  assert.ok(!q('#menu').outerHTML.includes('local-id'));
  q('.cmu-id').click();
  await Promise.resolve();
  assert.deepEqual(written,['local-id']);
  w.navigator.clipboard.writeText=async()=>{throw new Error('denied')};
  q('.cmu-id').click();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(q('dialog p').textContent,'local-id');
  q('dialog button').click();
  state.mode='guest';api.profile(q('#menu'));
  assert.equal(q('.cmu-id'),null);
});

test('local preview and live status stay separate without duplicating account controls',t=>{
  const {q,api,state}=fixture(t);
  const page=q('#menu');
  api.account(page);api.account(page);
  assert.equal(page.children.length,1);
  assert.ok(q('.cmu-preview-account'));
  state.account.provider='discord';
  page.insertAdjacentHTML('beforeend','<article class="auth-account-v064"><button>Action</button></article>');
  const button=q('button');
  api.account(page);
  assert.equal(q('.cmu-preview-account'),null);
  assert.equal(q('article').dataset.cmuConnection,'offline');
  state.cloudReady=state.onlinePolicy=true;api.account(page);
  assert.equal(q('article').dataset.cmuConnection,'online');
  assert.equal(q('button'),button);
});

test('sign-out requires one confirmation and discards stale account changes',async t=>{
  const {w,q}=fixture(t);
  const auth=source('auth');
  const review=auth.slice(auth.indexOf('let reviewingSignOut'),auth.indexOf('async function signOut()'));
  const calls=[];
  w.runtime={mode:'discord',cloudReady:false};
  w.accountContext=()=>w.current;
  w.isCurrentAccount=id=>id===w.current;
  w.language=()=>'hu';w.text=()=> 'Kijelentkezés';
  w.signOut=async()=>calls.push(w.current);
  w.current='a';
  w.eval(review+';window.review=confirmSignOut;');
  const first=w.review();await w.review();
  assert.equal(w.document.querySelectorAll('dialog').length,1);
  assert.match(q('dialog strong').textContent,/szinkronizált/);
  w.current='b';
  q('dialog button:last-child').click();await first;
  const second=w.review();q('dialog button').click();await second;
  assert.deepEqual(calls,[]);
  const third=w.review();q('dialog button:last-child').click();await third;
  assert.deepEqual(calls,['b']);
});

test('desktop Escape closes the legacy popup first and follows the original back action once',t=>{
  const {w,d,q}=fixture(t);
  d.body.classList.add('crystal-desktop');
  q('#app').innerHTML='<section id="chests"><button data-sb-back></button></section><div id="v082Modal" class="v082-modal"><button class="v082-modal-x"></button></div>';
  const actions=[];
  q('[data-sb-back]').onclick=()=>actions.push('back');
  q('.v082-modal-x').onclick=()=>{actions.push('close');q('#v082Modal').classList.add('hidden');};
  const esc=()=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  esc();assert.deepEqual(actions,['close']);
  esc();assert.deepEqual(actions,['close','back']);
});

test('fallback navigation ignores gameplay, text input, open dialogs, touch and handled events',t=>{
  const {w,d,q}=fixture(t);
  d.body.classList.add('crystal-desktop');
  q('#app').innerHTML='<section id="supportV063"><button class="back"></button><input></section><dialog open></dialog>';
  let count=0;q('.back').onclick=()=>count++;
  const esc=(target=d,repeat=false)=>target.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true,repeat}));
  esc();q('dialog').remove();esc(q('input'));esc(d,true);
  d.addEventListener('keydown',e=>e.preventDefault(),{once:true});esc();
  d.body.classList.add('is-playing');esc();d.body.classList.remove('is-playing');
  w.matchMedia=()=>({matches:false});esc();
  assert.equal(count,0);
  w.matchMedia=()=>({matches:true});esc();assert.equal(count,1);
});

test('offline event list keeps its scroll on repaint and follows the menu language',async t=>{
  const {w,d,q}=fixture(t);
  w.CHERRIFT_PREVIEW={};w.CHERRIFT_SUPABASE_CONFIG={url:''};
  q('#app').insertAdjacentHTML('beforeend','<section id="eventHubPrebeta" class="panel hidden"></section>');
  w.eval(source('event_hub'));w.CHERRIFT_EVENT_HUB.open();
  assert.equal(q('[data-hub-refresh]').textContent,'Frissítés');
  q('.hub-list').scrollTop=85;
  w.UI.save.settings.language='en';w.dispatchEvent(new w.Event('cherrift:languagechange'));
  assert.equal(q('[data-hub-refresh]').textContent,'Refresh');
  assert.equal(q('.hub-list').scrollTop,85);
  q('[data-hub-category=permanent]').click();
  assert.equal(q('.hub-list').scrollTop,0);
  assert.equal(w.CHERRIFT_EVENT_HUB.networkStats().requests,0);
});
