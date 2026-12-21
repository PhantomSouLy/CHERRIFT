import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const source = name => readFileSync(new URL('../src/cherrift_'+name+'.js', import.meta.url),'utf8');
const app = source('app');
const flush = () => new Promise(resolve=>setTimeout(resolve,0));
function fixture(t) {
  const {window:w}=new JSDOM(`<div id="gear"><div id="gearInventoryGridV0560">
    <button data-v0560-item-id="a"></button>
    <button data-v0560-item-id="b"></button>
  </div></div><button data-v082-bulk-sell></button><button data-v082-bulk-dismantle></button>
  <button data-v080-buy-chest="rare"></button><button data-v082-reset-tree></button>`,{runScripts:'outside-only'});
  t.after(()=>w.close());
  const q=s=>w.document.querySelector(s), calls=[],messages=[];
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const inventory=['a','b','c'].map((id,i)=>({id,name:'Sword '+id,rarity:'Common',slot:'Weapon',locked:i===1,itemLevel:1}));
  const save={inventory,settings:{language:'en'},coins:2000,bloomGems:500,account:{skillTreeV082:{ranks:{damage:2},resetCount:1}}};
  w.UI={save,toast:m=>messages.push(m)};
  w.CHERRIFT_AUTH={captureAccount:()=>1,isCurrentAccount:id=>id===1,getState:()=>({mode:'discord',cloudReady:true,onlinePolicy:true}),
    async gameAction(op,params){calls.push([op,params]);return {ok:true};}};
  w.CHERRIFT_V050={itemPower:()=>3,sellValue:()=>4};
  w.eval(source('balance'));
  w.eval(`const runtime={selectionMode:true,selectedGear:new Set(['a','b','c'])};
    const id=x=>document.getElementById(x),qa=(s,r)=>Array.from(r.querySelectorAll(s)),q=(s,r)=>r.querySelector(s);
    ${app.slice(app.indexOf('function decorateGearSelection(){'),app.indexOf('function inventoryItem(itemId)'))}
    ${app.slice(app.indexOf('function selectVisibleGearRarities('),app.indexOf('function selectCommon(){selectVisibleGearRarities'))}
    decorateGearSelection();
    window.CHERRIFT_V082={selectedGearIds,clearGearSelection};`);
  w.eval(source('ui'));
  w.eval(source('online'));
  return {w,q,calls,save,messages,accept:()=>q('#actionReview button:last-child').click()};
}
test('Bulk selection includes filtered items but excludes locks. Escape preserves selection.',async t=>{
  const {w,q,calls,accept}=fixture(t);
  assert.ok(q('[data-v0560-item-id=a]').classList.contains('selected-v082'));
  q('[data-v082-bulk-sell]').click();
  assert.match(q('#actionReview').textContent,/\+8 Coin/);
  w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));
  await flush();
  assert.equal(calls.length,0);
  q('[data-v082-bulk-dismantle]').click();
  assert.match(q('#actionReview').textContent,/\+6 Gear Scrap/);
  accept();await flush();
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['dismantle',{item_ids:['a','c']}]]);
  assert.equal(w.CHERRIFT_V082.selectedGearIds().length,0);
});
test('Changed items, failed sales and stale accounts cannot clear a pending selection',async t=>{
  const {w,q,save,calls,accept}=fixture(t);
  const sell=()=>q('[data-v082-bulk-sell]').click();
  sell();save.inventory[0].locked=true;accept();await flush();
  sell();w.CHERRIFT_AUTH.isCurrentAccount=()=>false;accept();await flush();
  assert.equal(calls.length,0);
  w.CHERRIFT_AUTH.isCurrentAccount=()=>true;
  w.CHERRIFT_AUTH.gameAction=async()=>{throw new Error('item_locked')};
  sell();accept();await flush();
  assert.deepEqual([...w.CHERRIFT_V082.selectedGearIds()],['c']);
  assert.equal(q('#gear').hasAttribute('aria-busy'),false);
});
test('Shop confirmation, insufficient funds, double click and reset price',async t=>{
  const {q,save,calls,accept}=fixture(t);
  const buy=()=>q('[data-v080-buy-chest]').click();
  buy();buy();assert.match(q('#actionReview').textContent,/500 → 420/);
  assert.equal(calls.length,0);
  const button=q('#actionReview button:last-child');
  button.click();button.click();await flush();
  assert.equal(calls.length,1);
  save.bloomGems=10;buy();
  assert.ok(q('#actionReview button:last-child').disabled);
  q('#actionReview button').click();await flush();
  q('[data-v082-reset-tree]').click();
  assert.match(q('#actionReview').textContent,/2000 → 1000/);
  accept();await flush();
  assert.deepEqual(calls.map(x=>x[0]),['buy_chest','reset_skills']);
});

test('rarity shortcuts only add visible unlocked gear, preserving manual picks across filters',t=>{
  const {w,q}=fixture(t);
  const a=q('[data-v0560-item-id=a]');
  a.classList.add('cg-filtered');
  const grid=q('#gearInventoryGridV0560');
  grid.insertAdjacentHTML('beforeend','<button data-v0560-item-id="c"></button><span id="gearSelectedCountV082"></span>');
  w.selectVisibleGearRarities(['Rare']);
  assert.deepEqual([...w.CHERRIFT_V082.selectedGearIds()],['a']);
  assert.match(q('#gearSelectedCountV082').textContent,/1 hidden/);
  w.selectVisibleGearRarities(['Common']);
  assert.deepEqual([...w.CHERRIFT_V082.selectedGearIds()],['a','c']);
  a.classList.remove('cg-filtered');
  w.selectVisibleGearRarities(['Rare']);
  a.classList.add('cg-filtered');
  w.selectVisibleGearRarities(['Common']);
  assert.deepEqual([...w.CHERRIFT_V082.selectedGearIds()],['c']);
});

test('double click on a consumable only spends once and shows the remaining quantity',async t=>{
  const {w,q,save,messages}=fixture(t);
  save.bag={items:{tea:2}};
  w.document.body.insertAdjacentHTML('beforeend','<section id="bagPopoverV0932" data-bag-item-id="buff:tea"><button data-v0932-bag-use="tea"></button><button data-v0932-bag-close></button></section>');
  const use=q('[data-v0932-bag-use]');
  let called=0,done;
  w.CHERRIFT_AUTH.gameAction=async op=>{
    called++;assert.equal(op,'use_food');
    await new Promise(resolve=>{done=resolve;});
    save.bag.items.tea--;
    return {ok:true};
  };
  use.click();use.click();
  await flush();assert.equal(called,1);
  assert(use.disabled);done();await flush();
  assert.equal(save.bag.items.tea,1);
  assert(messages.some(s=>s.includes('Remaining 1')));
  assert.equal(use.disabled,false);
});
