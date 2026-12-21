import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_profile.js',import.meta.url),'utf8');
const markup=()=>`<div class="bf-shell"><header class="bf-head"><button data-profile-back>Back</button></header><section class="profile-hero-bf"><div class="profile-avatar-column-bf"><div class="profile-avatar-bf"><img src="native-avatar.png"></div><button data-profile-title-edit>Titles</button></div><div class="profile-info-bf"><div class="profile-title-row-bf"><span>Actual title</span></div><div class="profile-name-row-bf"><h3>Actual player</h3><button data-profile-name-edit>Name</button></div><div class="profile-lines-bf">Level 3</div></div><div class="profile-actions-bf"><button data-profile-stats>Stats</button></div></section><div class="profile-stats-bf">${Array.from({length:8},(_,i)=>`<article class="profile-stat-bf"><div><small>Native stat ${i}</small><b>${i*7}</b></div></article>`).join('')}</div></div>`;
function fixture(width=1920,height=1080,touch=false,localPreview=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="profileBugfixV0941">${markup()}</section><section id="settings" class="hidden"><button data-v060-settings="account">Account</button></section></main><section id="profileTitleModalV0941" class="bf-modal hidden"><div><h3>Native titles</h3><button data-title-close>Close</button><button disabled data-title-locked>Locked</button><input><button data-title-equip-selected>Equip</button></div></section><section id="prebetaFrameModal" class="prebeta-frame-modal hidden"><div><h2>Native frames</h2><button data-prebeta-close>Close</button><button disabled>Locked frame</button><button data-prebeta-frame-equip>Equip</button></div></section><section id="profileNameModalV0941" class="bf-modal hidden"><h3>Name</h3><button data-name-close>Close</button><input id="nativeNameInput"></section><section id="redeemBugfixModalV0941" class="bf-modal hidden"><h3>Redeem</h3><button data-redeem-close>Close</button><input id="nativeRedeemInput"><button>Submit</button></section></body>`,{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,q=s=>w.document.querySelector(s),root=q('#profileBugfixV0941'),observers=[],Observer=w.MutationObserver,calls=[];let closed=false;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 if(localPreview){dom.reconfigure({url:'http://127.0.0.1:5178/'});w.CHERRIFT_PREVIEW={};}
 w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn();});w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=s=>({matches:s.includes('coarse')?touch:s.includes('reduced-motion')});
 w.UI={save:{settings:{language:'en'},account:{level:3,xp:75,xpNext:250},profile:{name:'Actual player'}},open:r=>{calls.push(r);root.classList.add('hidden');q('#settings').classList.remove('hidden');}};w.CHERRIFT_DESKTOP_SETTINGS={sync:()=>calls.push('settings-sync')};q('[data-v060-settings=account]').onclick=()=>calls.push('native-account-tab');
 function bindAvatar(){q('.profile-avatar-bf').onclick=()=>{calls.push('native-frames');q('#prebetaFrameModal').classList.remove('hidden');};}bindAvatar();
 root.addEventListener('click',e=>{if(e.target.closest('[data-profile-title-edit]')){calls.push('native-titles');q('#profileTitleModalV0941').classList.remove('hidden');}if(e.target.closest('[data-profile-name-edit]')){calls.push('native-name');q('#profileNameModalV0941').classList.remove('hidden');}if(e.target.closest('[data-profile-stats]'))calls.push('native-stats');if(e.target.closest('[data-profile-back]')){calls.push('native-back');root.classList.add('hidden');}});
 w.document.addEventListener('click',e=>{const b=e.target.closest('[data-title-close],[data-prebeta-close],[data-name-close],[data-redeem-close]');if(b)b.closest('section').classList.add('hidden');});
 const before=root.innerHTML,save=JSON.stringify(w.UI.save),avatar=q('.profile-avatar-bf'),stats=[...root.querySelectorAll('.profile-stat-bf')],input=q('#nativeRedeemInput');w.eval(code);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,q,root,before,save,calls,avatar,stats,input,bindAvatar,sync:()=>w.CHERRIFT_DESKTOP_PROFILE.sync(),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close();}};
}
test('PC Local keeps the XP and title inside the hero through native profile rerenders',()=>{
 const f=fixture(1920,920,false,true);
 try{
  for(let render=0;render<2;render++){
   if(render){f.root.innerHTML=markup();f.bindAvatar();f.sync();}
   assert(f.w.document.body.classList.contains('cp-local'));
   assert(f.q('.profile-hero-bf .cp-banner'));
   assert(f.q('.profile-info-bf .cp-xp progress'));
   assert(f.q('.profile-info-bf .cp-title-ribbon'));
   assert.equal(f.q('.profile-stats-bf .cp-overview-heading').textContent,'Profile overview');
   assert.equal(f.root.querySelectorAll('.cp-xp').length,1);
   assert.equal(f.root.querySelectorAll('.profile-stat-bf').length,8);
  }
  f.q('.cp-title-ribbon').click();f.sync();
  assert.equal(f.calls.at(-1),'native-titles');
  f.w.innerWidth=390;f.sync();
  assert.equal(f.root.innerHTML,f.before);
  assert(!f.w.document.body.classList.contains('cp-local'));
 }finally{f.close();}
});
test('mobile portrait, coarse landscape and tablet keep original profile markup and data',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.root.querySelectorAll('[data-cp-owned]').length,0);}finally{f.close();}}});
test('all eight native statistics, avatar identity and title data are preserved without writes',()=>{const f=fixture();try{assert.equal(f.q('.profile-avatar-bf'),f.avatar);assert.equal(f.root.querySelectorAll('.profile-stat-bf').length,8);assert.equal(f.q('.profile-stat-bf'),f.stats[0]);assert.equal(f.q('.cp-title-ribbon').textContent,'Actual title');assert.equal(JSON.stringify(f.w.UI.save),f.save);f.sync();assert.equal(f.root.querySelectorAll('.cp-chrome').length,1);assert.equal(f.root.querySelectorAll('.cp-stat-icon').length,0);}finally{f.close();}});
test('XP display uses actual native progress and does not invent level requirements',()=>{const f=fixture();try{assert.equal(f.q('.cp-xp b').textContent,'75 / 250 XP');assert.equal(f.q('progress').value,75);assert.equal(f.q('progress').max,250);delete f.w.UI.save.account.xpNext;f.sync();assert(f.q('.cp-xp').hidden);}finally{f.close();}});
test('title and frame actions delegate to native dialogs with locked choices still disabled',()=>{const f=fixture();try{f.q('.cp-navigation [data-cp-action=titles]').click();f.sync();assert.equal(f.calls.at(-1),'native-titles');assert(!f.q('#profileTitleModalV0941').classList.contains('hidden'));assert(f.q('[data-title-locked]').disabled);f.q('[data-title-close]').click();f.sync();f.q('[data-cp-action=frames]').click();f.sync();assert.equal(f.calls.at(-1),'native-frames');assert(f.q('#prebetaFrameModal button[disabled]').disabled);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('name and redeem retain native inputs and handlers without submitting or mutating data',()=>{const f=fixture();try{f.q('[data-cp-action=name]').click();f.sync();assert.equal(f.calls.at(-1),'native-name');f.q('[data-name-close]').click();f.sync();f.q('[data-cp-action=redeem]').click();f.sync();assert(!f.q('#redeemBugfixModalV0941').classList.contains('hidden'));assert.equal(f.q('#nativeRedeemInput'),f.input);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});

test('name pencil lives beside the player name and the account row opens native stat details',()=>{const f=fixture();try{
 assert(f.q('.profile-name-row-bf .cp-edit-name[data-cp-action=name]'));
 assert.equal(f.q('.cp-account [data-cp-action=name]'),null);
 const stats=f.q('.cp-account [data-cp-action=stats]');assert.equal(stats.textContent,'Stats');
 stats.click();assert.equal(f.calls.at(-1),'native-stats');assert.equal(JSON.stringify(f.w.UI.save),f.save);
}finally{f.close();}});
test('modal focus stays inside; Escape closes the native dialog and restores trigger focus',()=>{const f=fixture();try{const trigger=f.q('.cp-navigation [data-cp-action=titles]');trigger.focus();trigger.click();f.sync();assert(f.root.hasAttribute('inert'));const modal=f.q('#profileTitleModalV0941');assert(modal.contains(f.w.document.activeElement));f.q('[data-title-equip-selected]').focus();f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(f.w.document.activeElement,f.q('[data-title-close]'));f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));f.sync();assert(modal.classList.contains('hidden'));assert(!f.root.hasAttribute('inert'));assert.equal(f.w.document.activeElement,trigger);}finally{f.close();}});
test('desktop-to-mobile restores original markup and keeps a native open dialog intact',()=>{const f=fixture();try{f.q('[data-cp-action=frames]').click();f.sync();f.w.innerWidth=390;f.sync();assert.equal(f.root.innerHTML,f.before);assert(!f.q('#prebetaFrameModal').classList.contains('hidden'));assert(!f.q('#prebetaFrameModal').hasAttribute('aria-modal'));assert.equal(f.q('.profile-avatar-bf'),f.avatar);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('native profile rerender receives one presentation layer and preserves fresh avatar handlers',()=>{const f=fixture();try{f.root.innerHTML=markup();f.bindAvatar();f.sync();assert.equal(f.root.querySelectorAll('.cp-chrome').length,1);assert.equal(f.root.querySelectorAll('.cp-stat-icon').length,0);f.q('[data-cp-action=frames]').click();assert.equal(f.calls.at(-1),'native-frames');}finally{f.close();}});
test('account action uses native Settings account tab after initializing its desktop presentation',()=>{const f=fixture();try{f.q('[data-cp-action=account]').click();assert.deepEqual(f.calls,['settings','settings-sync','native-account-tab','settings-sync']);f.sync();assert.equal(f.root.querySelectorAll('[data-cp-owned]').length,0);}finally{f.close();}});
test('avatar keyboard action opens native frames and back uses the native public menu route',async()=>{const f=fixture();try{f.avatar.focus();f.avatar.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(f.calls.at(-1),'native-frames');f.q('[data-prebeta-close]').click();f.sync();f.q('.cp-back').click();await new Promise(r=>setTimeout(r,10));assert.equal(f.calls.at(-1),'menu');}finally{f.close();}});

test('skin banners, the original Sakura banner, the overview and live combat stats remain available',()=>{
 const f=fixture();
 try{
  f.w.CHERRIFT_V082={profileStatSnapshot:()=>({damage:100,hp:150,crit:12.5})};
  f.sync();
  assert(f.q('.cp-banner'));assert(f.q('.cp-room'));assert(f.q('.cp-landscape'));
  assert.equal(f.root.dataset.cpBanner,'cherry_default');
  f.q('[data-cp-action=banner]').click();
  assert(f.q('.cp-options [data-choice=sakura]'));
  assert.equal(f.root.dataset.cpBanner,'cherry_default');
  f.q('[data-cp-action=stats]').click();f.sync();
  assert(f.root.hasAttribute('inert'));
  const list=f.q('.cp-stat-list');
  assert.match(list.textContent,/Native stat 0/);
  assert.match(list.textContent,/ATK100/);
  f.q('[data-cp-action=close-stats]').click();f.sync();
  assert(f.q('.cp-stats-modal').classList.contains('hidden'));
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close();}
});

test('manual scenery is independent of the selected skin and auto follows it',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const {w,q}=f;
  w.CHERRIFT_DATA={skins:[{id:'rose'},{id:'ice'},{id:'fire'}]};
  w.CHERRIFT_DESKTOP_SKINS={landscapeUrl:s=>s.id+'.webp'};
  w.CHERRIFT_SKIN_UI={assetsForSkin:s=>({cutout:s.id+'.png'})};
  Object.assign(w.UI.save,{selectedSkin:'rose',unlockedSkins:['rose','ice']});
  f.sync();
  assert.equal(q('.cp-room').getAttribute('src'),'rose.png');
  assert(!q('.cp-scenes,.cp-mini'));
  q('.cp-customize').click();
  q('.cp-navigation [data-cp-action=background]').click();
  assert(!q('[data-scene=fire]'));
  q('.cp-options [data-scene=ice]').click();
  q('.cp-editor [data-cp-action=save]').click();
  q('.cp-editor [data-cp-action=dismiss]').click();
  assert.equal(q('.cp-landscape').dataset.scene,'ice.webp');
  assert.equal(w.UI.save.selectedSkin,'rose');
  q('.cp-customize').click();
  q('.cp-navigation [data-cp-action=background]').click();
  assert.equal(q('.cp-options [data-scene=ice]').getAttribute('aria-pressed'),'true');
  q('.cp-options [data-scene=""]').click();
  assert.equal(q('.cp-landscape').dataset.scene,'rose.webp');
  w.UI.save.selectedSkin='ice';f.sync();
  assert.equal(q('.cp-landscape').dataset.scene,'rose.webp');
  q('.cp-editor [data-cp-action=skins]').click();q('.cp-options [data-choice=ice]').click();
  assert.equal(q('.cp-landscape').dataset.scene,'ice.webp');
 }finally{f.close();}
});

test('only claimed achievement badges may be pinned, once each, without save writes',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const {w,q}=f;
  w.CHERRIFT_RUNTIME={achievements:[{id:'a',name:'First',tier:2},{id:'b',name:'Locked',tier:1}]};
  w.UI.save.fixAchievementsClaimed=['a'];
  const original=JSON.stringify(w.UI.save);
  q('.cp-editor').close=()=>{};
  for(const slot of [0,2]){
    q('[data-slot="'+slot+'"]').click();
    assert.equal(f.root.querySelectorAll('.cp-badge-option').length,1);
    q('.cp-badge-option').click();
    assert.equal(q('[data-slot="'+slot+'"]').title,'First');
  }
  assert.equal(f.root.querySelectorAll('.cp-pins img').length,1);
  assert.equal(JSON.stringify(w.UI.save),original);
 }finally{f.close();}
});

test('card frame, banner and landscape stay independent and scoped to the current account',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const {w,q,root}=f;
  w.CHERRIFT_DATA={skins:['cherry_default','mage_cherry','ninja_cherry','succubus_cherry'].map(id=>({id,name:id}))};
  Object.assign(w.UI.save,{selectedSkin:'cherry_default',unlockedSkins:['mage_cherry','ninja_cherry']});
  w.UI.save.account.id='one';
  f.sync();
  const original=JSON.stringify(w.UI.save);
  for(const [field,key] of [['rim','mage_cherry'],['banner','ninja_cherry']]){
    q('.cp-editor [data-cp-action='+field+']').click();
    assert(!q('[data-choice=succubus_cherry]'));
    q('[data-choice='+key+']').click();
  }
  assert.equal(root.dataset.cpRim,'mage_cherry');
  assert.equal(root.dataset.cpBanner,'ninja_cherry');
  assert.match(q('.cp-landscape').dataset.scene,/cherry_default.webp/);
  assert.equal(JSON.stringify(w.UI.save),original);
  q('.cp-editor [data-cp-action=save]').click();
  w.UI.save.account.id='two';f.sync();
  assert.equal(root.dataset.cpRim,'cherry_default');
  w.UI.save.account.id='one';f.sync();
  assert.equal(root.dataset.cpBanner,'ninja_cherry');
  q('.cp-editor [data-cp-action=rim]').click();q('.cp-options [data-choice=""]').click();
  w.UI.save.selectedSkin='ninja_cherry';f.sync();
  assert.equal(root.dataset.cpRim,'cherry_default');
  q('.cp-editor [data-cp-action=skins]').click();q('.cp-options [data-choice=ninja_cherry]').click();
  assert.equal(root.dataset.cpRim,'ninja_cherry');
 }finally{f.close();}
});

test('public card never renders profile controls or borrows local cosmetics',()=>{
 const f=fixture();
 try{
  const {w,q}=f;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.dispatchEvent(new w.Event('close'));};
  const source={display_name:'<b>Guest</b>',public_code:'ABC',level:7,power:240,best_weekly_rank:5};
  assert(w.CHERRIFT_DESKTOP_PROFILE.showPublic(source));
  const card=q('#cp-public');
  assert.equal(card.querySelector('h3').textContent,source.display_name);
  assert.equal(card.querySelectorAll('button').length,1);
  assert.equal(card.querySelector('[data-cp-action],.cp-scenes,.cp-editor'),null);
  assert.match(card.textContent,/#5/);
  assert.match(card.style.getPropertyValue('--cp-picture'),/cherry_default-banner/);
  card.querySelector('.cp-back').click();
  assert(!q('#cp-public'));
  assert.equal(JSON.stringify(w.UI.save),f.save);
 }finally{f.close();}
});

test('showcase previews only owned skins, stays open on save and rolls back to the latest save',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const {w,q}=f;
  w.UI.save.account.id='example';
  Object.assign(w.UI.save,{selectedSkin:'mage_cherry',unlockedSkins:['mage_cherry','ninja_cherry']});
  w.CHERRIFT_DATA={skins:['cherry_default','mage_cherry','ninja_cherry','succubus_cherry'].map(id=>({id,name:id}))};
  w.CHERRIFT_SKIN_UI={assetsForSkin:s=>({cutout:s.id+'.png'})};
  f.sync();
  const menu=q('.cp-editor'),art=()=>q('.cp-room').getAttribute('src');
  const action=id=>q('.cp-editor [data-cp-action='+id+']').click();
  const select=id=>q('.cp-options [data-choice='+id+']').click();
  const saved=()=>JSON.parse(w.localStorage.getItem('cherrift.profile.v1.example'));
  assert.equal(art(),'cherry_default.png');
  q('.cp-customize').click();
  action('skins');
  assert(!q('.cp-options [data-choice=succubus_cherry]'));
  select('ninja_cherry');
  assert.equal(art(),'ninja_cherry.png');
  assert(menu.open);
  assert.equal(saved(),null);
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  assert(!menu.open);
  assert.equal(art(),'cherry_default.png');
  q('.cp-customize').click();
  action('skins');select('ninja_cherry');
  action('categories');action('banner');select('mage_cherry');
  action('save');
  assert(menu.open);
  assert.equal(saved().skin,'ninja_cherry');
  assert.equal(saved().banner,'mage_cherry');
  action('categories');action('skins');select('cherry_default');
  action('dismiss');
  assert.equal(art(),'ninja_cherry.png');
  assert.equal(w.UI.save.selectedSkin,'mage_cherry');
  assert.deepEqual(f.calls,[]);
  w.UI.save.unlockedSkins=['mage_cherry'];f.sync();
  assert.equal(art(),'cherry_default.png');
 }finally{f.close();}
});

test('idle preload follows saved profile only and never warms an unowned look',()=>{
 const f=fixture(1280,720,false,true);
 try{
  const {w,q}=f;
  w.CHERRIFT_DATA={skins:['cherry_default','mage_cherry','ninja_cherry'].map(id=>({id,name:id}))};
  w.UI.save.account.id='player';
  w.UI.save.unlockedSkins=['mage_cherry'];
  w.localStorage.setItem('cherrift.profile.v1.player',JSON.stringify({skin:'mage_cherry',scene:'ninja_cherry'}));
  f.sync();
  const assets=()=>[...w.CHERRIFT_DESKTOP_PROFILE.previewArtwork()];
  assert(assets().some(src=>src.endsWith('/mage_cherry.webp')));
  assert(!assets().some(src=>src.includes('ninja_cherry')));
  q('.cp-customize').click();assert.deepEqual(assets(),[]);
  q('[data-cp-action=dismiss]').click();assert.equal(assets().length,4);
 }finally{f.close();}
});
