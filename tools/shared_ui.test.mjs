import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source = read('src/cherrift_ui.js');
function setup(t) {
  const {window:w}=new JSDOM('<button id="opener">Open</button>',{runScripts:'outside-only',pretendToBeVisual:true});
  t.after(()=>w.close());
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;this.querySelector('button').focus();};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.UI={save:{settings:{language:'en'}}};
  w.eval(source);
  const escape=()=>w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
  return {w,d:w.document,ui:w.CHERRIFT_UI,escape};
}

test('shared styles load once with complete local artwork at each quality',()=>{
  const html=read('index.html');
  for(const name of ['assets/cherrift_ui.css','assets/cherrift_sakura_controls.css','src/cherrift_ui.js'])
    assert.equal(html.split(name).length,2);
  assert.ok(html.indexOf('src/cherrift_ui.js')<html.indexOf('src/cherrift_online.js'));
  const css=read('assets/cherrift_sakura_controls.css');
  const art=[...css.matchAll(/url\("([^"]+)"\)/g)].map(m=>m[1]);
  for(const quality of ['low','medium','high']) {
    assert.ok(art.some(path=>path.includes('/'+quality+'/')));
    for(const path of art)assert.ok(existsSync(new URL('../assets/'+path,import.meta.url)),path);
  }
});
test('buttons retain disabled state across repeated busy changes, cards use text-only content',t=>{
  const {ui}=setup(t);
  const close=ui.button('Close','close',{disabled:true});
  assert.equal(close.getAttribute('aria-label'),'Close');
  ui.busy(close,true);ui.busy(close,true);ui.busy(close,false);
  assert.ok(close.disabled);
  const tab=ui.button('Items','tab',{selected:true});
  assert.equal(tab.getAttribute('aria-pressed'),'true');
  const item=ui.card({name:'<b>Rose</b>',asset:'https://example.invalid/a.png',level:4,stars:3,amount:12,
    rarity:'Legendary+',locked:true,better:true,equipped:true,selected:true,action:()=>{}});
  assert.equal(item.dataset.cuRarity,'legendary-plus');
  assert.equal(item.querySelector('img'),null);
  assert.equal(item.querySelector('.cu-name').textContent,'<b>Rose</b>');
  assert.match(item.textContent,/Lv. 4 · × 12 · ★★★/);
  assert.ok(item.hasAttribute('data-cu-equipped'));
  ui.decorateCard(item,{rarity:'Common',selected:false});
  assert.ok(!item.hasAttribute('data-cu-locked'));
  assert.equal(item.getAttribute('aria-pressed'),'false');
});
test('nested confirmation closes the top dialog only, restores focus and rejects blocked actions',async t=>{
  const {d,ui,escape}=setup(t);
  const opener=d.querySelector('#opener');opener.focus();
  const first=ui.popup({title:'Sell',rows:['<b>X</b>'],cancel:'Cancel',accept:'Confirm'});
  const cancel=d.querySelector('dialog button');
  assert.equal(d.querySelector('li').textContent,'<b>X</b>');
  const second=ui.popup({title:'Warning',blocked:true,cancel:'Back'});
  assert.equal(d.querySelectorAll('dialog[open]').length,2);
  assert.ok(d.querySelector('dialog:last-child button:last-child').disabled);
  escape();assert.equal(await second,false);
  assert.equal(d.activeElement,cancel);
  cancel.nextElementSibling.click();
  assert.equal(await first,true);
  assert.equal(d.activeElement,opener);
  assert.equal(d.querySelectorAll('dialog').length,0);
});
test('touch and keyboard hints fit the viewport, restore descriptions and leave actions alone',t=>{
  const {w,d,ui,escape}=setup(t);
  const n=d.createElement('span');
  d.body.append(n);n.setAttribute('aria-describedby','original');
  ui.hint(n,'Coin');
  n.getBoundingClientRect=()=>({top:1,bottom:29,left:1020,right:1030});
  n.focus();
  const tip=d.querySelector('[role=tooltip]');
  assert.equal(tip.style.left,'1016px');
  assert.equal(tip.style.top,'37px');
  assert.equal(n.getAttribute('aria-describedby'),'original cuHint');
  escape();assert.ok(!tip.isConnected);
  assert.equal(n.getAttribute('aria-describedby'),'original');
  const e=new w.Event('pointerdown',{bubbles:true,cancelable:true});
  Object.defineProperty(e,'pointerType',{value:'touch'});
  n.dispatchEvent(e);assert.ok(tip.isConnected);
  assert.ok(!e.defaultPrevented);
  w.dispatchEvent(new w.Event('resize'));assert.ok(!tip.isConnected);
});
test('balances, progress, states and reduced motion use current values without redrawing unchanged text',t=>{
  const {ui,d,w}=setup(t);
  const n=d.createElement('b');
  ui.currency(n,12000,{available:2,label:'Coin'});
  assert.equal(n.textContent,'12,000');assert.ok(n.hasAttribute('data-cu-short'));
  const child=n.firstChild;
  ui.currency(n,12000,{available:12000});
  assert.equal(n.firstChild,child);assert.ok(!n.hasAttribute('data-cu-short'));
  const track=d.createElement('div');
  ui.progress(track,150,100,'Progress');
  assert.equal(track.getAttribute('aria-valuenow'),'100');
  assert.equal(track.firstElementChild.style.width,'100%');
  let retries=0;
  ui.state('error','Retry',()=>retries++).querySelector('button').click();
  assert.equal(retries,1);
  assert.equal(ui.badge(112,'Unread').textContent,'99+');
  assert.ok(ui.badge(0).hidden);
  assert.ok(ui.motionAllowed());
  d.documentElement.dataset.crystalQuality='low';assert.ok(!ui.motionAllowed());
  d.documentElement.dataset.crystalQuality='medium';assert.ok(ui.motionAllowed());
  d.body.classList.add('v060-reduced-motion');assert.ok(!ui.motionAllowed());
  d.body.classList.remove('v060-reduced-motion');
  w.matchMedia=()=>({matches:true});assert.ok(!ui.motionAllowed());
});

test('Gear and Arsenal share exact level previews, wallet deficits and max-level handling',t=>{
  const {w,ui,d}=setup(t);
  w.eval(read('src/cherrift_balance.js'));
  const save=w.UI.save;
  Object.assign(save,{coins:100,arsenal:{slots:{Weapon:{level:1}}},account:{level:25},bag:{materials:{gearScrap:0,stones:{}}}});
  const before=JSON.stringify(save);
  const plan=ui.arsenalPlan('Weapon');
  assert.equal(plan.projected,'102.5%');
  assert.equal(plan.rows[1].missing,2);
  assert.equal(plan.affordable,false);
  assert.equal(JSON.stringify(save),before);
  d.body.insertAdjacentHTML('beforeend','<section id="arsenalV070"><article data-v070-slot-card="Weapon"><button data-v070-level="Weapon">Upgrade</button></article></section>');
  w.eval(read('src/cherrift_desktop_arsenal.js'));
  t.after(()=>w.CHERRIFT_DESKTOP_ARSENAL?.dispose?.());
  const sync=w.CHERRIFT_DESKTOP_ARSENAL.sync;
  sync();
  const action=d.querySelector('.sa-upgrade');
  assert.equal(action.disabled,true);
  assert.match(d.querySelector('.sa-cost').textContent,/Missing 2/);
  save.bag.materials.gearScrap=2;sync();
  assert.equal(action.disabled,false);
  save.arsenal.slots.Weapon.level=17;sync();
  assert.equal(action.disabled,true);
  assert.equal(ui.arsenalPlan('Weapon').rows.find(row=>row.id==='silver').missing,1);
  save.arsenal.slots.Weapon.level=30;sync();
  assert.equal(action.disabled,true);
  assert.equal(ui.arsenalPlan('Weapon').rows.length,0);
});
