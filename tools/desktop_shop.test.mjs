import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_shop.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="chests" data-theme-economy-route="shop"><header class="economy-head-v080"></header><div id="economyBodyV080"></div></section></main></body>`,{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window; let closed=false; w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn()}); const q=s=>w.document.querySelector(s),root=q('#chests'),calls=[],observers=[];
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=s=>({matches:s.includes('coarse')?touch:false});
 w.UI={save:{coins:450,settings:{language:'en'},chests:{common:0}},open:r=>{calls.push(r);root.classList.add('hidden')}};
 const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this)}};
 function render(category='chests'){q('#economyBodyV080').innerHTML=`<section class="shop-catalog-v098"><div class="shop-fixed-v0991"><nav class="shop-categories-v096">${['chests','essence','food'].map(k=>`<button data-v080-shop-category="${k}" class="${category===k?'active':''}">${k}</button>`).join('')}</nav></div><section class="shop-window-v0991"><div class="shop-scroll-v0991"><section class="shop-grid-v098"><article class="shop-item-v098"><button data-v098-shop-info="chest" data-v098-shop-key="common"><h3>Common Chest</h3></button><button data-v080-buy-chest="common">BUY</button></article><article class="shop-item-v098"><button data-v080-buy-chest="epic" disabled>BUY</button></article></section></div></section></section>`;}
 render();const before=root.innerHTML,save=JSON.stringify(w.UI.save),native=q('[data-v080-buy-chest=common]');
 w.document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v080ShopCategory)render(b.dataset.v080ShopCategory);if(b.dataset.v080BuyChest){calls.push(b.dataset.v080BuyChest);w.UI.save.coins-=450;w.UI.save.chests.common++}if(b.dataset.v098ShopInfo){let m=q('#shopInfoModalV098');if(!m){m=w.document.createElement('section');m.id='shopInfoModalV098';m.innerHTML='<article><h2>Common Chest</h2><button data-v098-shop-info-close>Close</button></article>';w.document.body.append(m)}m.classList.remove('hidden')}if(b.hasAttribute('data-v098-shop-info-close'))q('#shopInfoModalV098').classList.add('hidden')});
 w.eval(code);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return {w,q,root,before,save,native,calls,render,sync:()=>w.CHERRIFT_DESKTOP_SHOP.sync(),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close()}};
}
test('mobile and short touch displays retain native markup and state',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(f.q('.be-chrome'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}}});
test('shop keeps native nodes and changes no economy data',()=>{const f=fixture();try{f.sync();assert.equal(f.q('[data-v080-buy-chest=common]'),f.native);assert.equal(f.q('.be-chrome h1').textContent,'SHOP');assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.root.querySelectorAll('.be-chrome').length,1)}finally{f.close()}});
test('native purchase fires once and disabled offers remain disabled',()=>{const f=fixture();try{f.native.click();assert.deepEqual(f.calls,['common']);assert.equal(f.w.UI.save.coins,0);assert.equal(f.w.UI.save.chests.common,1);f.q('[data-v080-buy-chest=epic]').click();assert.deepEqual(f.calls,['common'])}finally{f.close()}});
test('category rerender preserves native navigation and restores focus',()=>{const f=fixture();try{f.q('[data-v080-shop-category=food]').click();f.sync();assert.equal(f.q('.be-section-title').textContent,'food');assert.equal(f.w.document.activeElement,f.q('[data-v080-shop-category=food]'));assert.equal(f.root.querySelectorAll('.be-chrome').length,1);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('detail dialog receives focus; Escape returns to product before lobby',()=>{const f=fixture();try{const info=f.q('[data-v098-shop-info]');info.click();f.sync();assert.equal(f.q('#shopInfoModalV098').getAttribute('role'),'dialog');assert(f.q('#shopInfoModalV098').contains(f.w.document.activeElement));f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert(f.q('#shopInfoModalV098').classList.contains('hidden'));assert.equal(f.w.document.activeElement,info);assert.deepEqual(f.calls,[]);info.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(f.calls,['menu'])}finally{f.close()}});
test('desktop-to-mobile restores original markup and does not close native details',()=>{const f=fixture();try{f.q('[data-v098-shop-info]').click();f.sync();f.w.innerWidth=390;f.sync();assert.equal(f.root.innerHTML,f.before);assert.equal(f.q('#shopInfoModalV098').getAttribute('role'),null);assert(!f.q('#shopInfoModalV098').classList.contains('hidden'));assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('route change removes shop presentation and language changes translate added text',()=>{const f=fixture();try{f.w.UI.save.settings.language='hu';f.sync();assert.equal(f.q('.be-chrome h1').textContent,'BOLT');f.root.dataset.themeEconomyRoute='bag';f.sync();assert.equal(f.q('.be-chrome'),null);assert(!f.w.document.body.classList.contains('blossom-shop'))}finally{f.close()}});

test('advertising panel is reserved but empty and logo is absent',()=>{const f=fixture();try{assert(f.q('.be-promo'));assert.equal(f.q('.be-promo').childElementCount,0);assert.equal(f.q('.be-promo').textContent,'');assert.equal(f.q('.be-logo'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.deepEqual(f.calls,[]);assert.equal(f.root.querySelectorAll('.be-room').length,1)}finally{f.close()}});
test('detail purchase delegates to live native button exactly once',()=>{const f=fixture();try{f.q('[data-v098-shop-info]').click();f.sync();const action=f.q('[data-be-purchase]');assert(action&&!action.disabled);action.click();assert.deepEqual(f.calls,['common']);assert.equal(f.w.UI.save.chests.common,1);assert(f.q('#shopInfoModalV098').classList.contains('hidden'));}finally{f.close()}});
test('detail purchase respects native disabled offer',()=>{const f=fixture();try{f.q('[data-v098-shop-info]').click();f.native.disabled=true;f.sync();assert(f.q('[data-be-purchase]').disabled);f.q('[data-be-purchase]').click();assert.deepEqual(f.calls,[]);}finally{f.close()}});
test('extra categories render in the existing scrollable navigation without fixed count',()=>{const f=fixture();try{const nav=f.q('.shop-categories-v096');const btn=f.w.document.createElement('button');btn.dataset.v080ShopCategory='event';btn.textContent='Event';nav.append(btn);f.sync();assert.equal(nav.querySelectorAll('button').length,4);assert(nav.contains(btn));assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close()}});

test('detail purchase is unavailable if the selected offer disappears from the catalogue',()=>{const f=fixture();try{f.q('[data-v098-shop-info]').click();f.sync();f.q('[data-v098-shop-info]').remove();f.sync();assert(f.q('[data-be-purchase]').disabled);f.q('[data-be-purchase]').click();assert.deepEqual(f.calls,[]);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close()}});

test('decorative shop layers cannot intercept real pointer input from legacy panel rules',()=>{
 const css=readFileSync(new URL('../assets/cherrift_desktop_shop.css',import.meta.url),'utf8');
 const shell=readFileSync(new URL('../assets/cherrift_shell.css',import.meta.url),'utf8');
 assert.match(shell,/\.panel \*,[\s\S]*?pointer-events\s*:\s*auto\s*!important/);
 assert.match(css,/\.be-chrome\{[^}]*pointer-events:none!important/);
 assert.match(css,/:is\(\.be-chrome,\.be-scenery,\.be-room,\.be-detail-empty,\.be-section-title\) \*\{pointer-events:none!important\}/);
 assert.match(css,/\.be-chrome \[data-be-back\] \*\{pointer-events:auto!important\}/);
 const f=fixture();try{
  assert(f.q('.be-chrome').contains(f.q('[data-be-back]')));
  assert(!f.q('.be-chrome').contains(f.q('[data-v080-shop-category]')));
  f.q('[data-v080-shop-category=food]').click();f.sync();
  f.q('[data-v098-shop-info]').click();f.sync();
  assert(f.q('[data-be-purchase]')&&!f.q('[data-be-purchase]').disabled);
  f.q('[data-be-purchase]').click();assert.deepEqual(f.calls,['common']);
  f.q('[data-be-back]').click();assert.deepEqual(f.calls,['common','menu']);
 }finally{f.close()}
});

test('shop copies the full existing player topbar without ids or duplicate nodes',()=>{const f=fixture();try{const host=f.w.document.createElement('div');host.id='crystalDesktopMenu';host.innerHTML='<header class="crystal-topbar"><button data-crystal-route="profileV082" id="profileButton">Profile</button><div class="crystal-wallet"><span data-crystal-value="coins">450</span></div><button data-crystal-energy>Energy</button></header>';f.w.document.body.append(host);f.sync();f.sync();assert.equal(f.root.querySelectorAll('.be-chrome>.crystal-topbar').length,1);assert.equal(f.q('.be-chrome .crystal-wallet').textContent,'450');assert.equal(f.q('.be-chrome #profileButton'),null);f.q('.be-chrome [data-crystal-route]').click();assert.deepEqual(f.calls,['profileV082']);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
