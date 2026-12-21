import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_gear.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="gear"><button class="gear-change-skin-v0560">Change</button><div class="gear-summary-v0560"><div><small>ATK</small><b id="atk">20</b></div></div><div id="gearStageV0560" style="display:grid!important;min-height:300px!important"><button data-v0560-slot="Weapon" style="left:16%!important;width:66px!important"><span class="gear-slot-icon-v0932">⚔</span></button></div><section id="gearInventoryZoneV0560"><div id="gearInventoryGridV0560"><button data-v0560-item-id="item">Item</button></div></section></section><section id="gearModalV0560" class="hidden"></section></main></body>`,{pretendToBeVisual:true,runScripts:'outside-only'});
 const w=dom.window;Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=q=>({matches:q.includes('pointer:coarse')?touch:q.includes('reduced-motion')});
 const observers=[],Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 const calls=[];w.UI={save:{selectedSkin:'cherry_default',settings:{language:'en'},inventory:[{id:'item',slot:'Weapon',type:'Balanced',rarity:'Rare'}],equipped:{}},open:route=>calls.push(route),gearName:item=>`${item.rarity} ${item.slot}`};w.CHERRIFT_DATA={skins:[{id:'cherry_default',name:'Base Cherry',rarity:'Common'},{id:'other',name:'Other Cherry',splash:'other.png'}]};
 const root=w.document.querySelector('#gear'),before=root.innerHTML,save=JSON.stringify(w.UI.save),slot=root.querySelector('[data-v0560-slot]');let clicks=0;slot.onclick=()=>clicks++;
 w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return {w,root,before,save,slot,calls,clicks:()=>clicks,close:()=>{observers.forEach(o=>o.disconnect());w.close();}};
}
test('mobile portrait and coarse landscape preserve native markup and data',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert(!f.w.document.body.classList.contains('celestial-gear'));}finally{f.close();}}});
test('desktop decorates native inventory and preserves handlers and save',async()=>{const f=fixture();try{f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(f.root.querySelectorAll('.cg-chrome').length,1);assert.equal(f.root.querySelectorAll('.cg-hero').length,1);assert.equal(f.root.querySelector('[data-v0560-slot]'),f.slot);f.slot.click();assert.equal(f.clicks(),1);await Promise.resolve();assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('resize restores every native style and removes presentation elements',()=>{const f=fixture();try{f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(f.root.innerHTML,f.before);assert.equal(f.root.querySelectorAll('[data-cg-owned]').length,0);f.w.innerWidth=1920;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(f.root.querySelectorAll('.cg-chrome').length,1);}finally{f.close();}});
test('selected splash follows equipped skin without generating new poses',()=>{const f=fixture();try{f.w.UI.save.selectedSkin='other';f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(f.root.querySelector('.cg-hero').getAttribute('src'),'other.png');assert.equal(f.root.querySelector('.cg-caption h2').textContent,'Other Cherry');}finally{f.close();}});

test('equipping a skin broadcasts its new art to the gear screen while roster preview stays independent',async()=>{
 const f=fixture();try{
  f.w.CHERRIFT_SKIN_UI={selectedSkin:()=>f.w.CHERRIFT_DATA.skins[1],assetsForSkin:skin=>({splash:`${skin.id}.webp`})};
  f.w.CHERRIFT_DESKTOP_GEAR.sync();
  assert.equal(f.root.querySelector('.cg-hero').getAttribute('src'),'cherry_default.webp');
  f.w.UI.save.selectedSkin='other';
  f.w.dispatchEvent(new f.w.CustomEvent('cherrift:savechange',{detail:{source:'skin-equipped',skinId:'other'}}));
  await Promise.resolve();
  assert.equal(f.root.querySelector('.cg-hero').getAttribute('src'),'other.webp');
  assert.equal(f.root.querySelector('.cg-hero').dataset.skinId,'other');
 }finally{f.close();}
});
test('search filters presentation without deleting inventory or native cards',()=>{const f=fixture();try{const input=f.root.querySelector('.cg-search');input.value='missing';f.w.CHERRIFT_DESKTOP_GEAR.sync();assert(f.root.querySelector('[data-v0560-item-id]').classList.contains('cg-filtered'));assert.equal(f.w.UI.save.inventory.length,1);input.value='rare';f.w.CHERRIFT_DESKTOP_GEAR.sync();assert(!f.root.querySelector('[data-v0560-item-id]').classList.contains('cg-filtered'));}finally{f.close();}});

test('equipment displays the selected new cutout and retains legacy art for unmapped skins',()=>{
 const f=fixture();try{
 f.w.CHERRIFT_SKIN_UI={assetsForSkin:skin=>skin.id==='cherry_default'?{cutout:'base-cutout.webp',splash:'base-splash.webp'}:null};
 f.w.CHERRIFT_DESKTOP_GEAR.sync();
 const image=f.root.querySelector('.cg-hero');assert.equal(image.getAttribute('src'),'base-cutout.webp');assert(image.classList.contains('cg-cutout'));
 f.w.UI.save.selectedSkin='other';f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(image.getAttribute('src'),'other.png');assert(!image.classList.contains('cg-cutout'));
 }finally{f.close();}
});

test('Sakura Gear has independent image layers and four working route buttons',()=>{const f=fixture();try{const room=f.root.querySelector('.cg-room'),scene=f.root.querySelector('.cg-scene');assert(room&&scene.querySelector('.cg-landscape'));assert.equal(room.parentElement,scene.parentElement);const nav=[...f.root.querySelectorAll('[data-cg-route]')];assert.deepEqual(nav.map(b=>b.textContent),['Gear','Arsenal Upgrade','Player Upgrade','Cherry Skin']);nav[1].click();nav[2].click();nav[3].click();assert.deepEqual(f.calls,['arsenalV070','playerUpgrade','skins']);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('rarity and category filters leave original inventory untouched',async()=>{const f=fixture();try{const card=f.root.querySelector('[data-v0560-item-id]');f.root.querySelector('[data-cg-category="armor"]').click();await Promise.resolve();assert(card.classList.contains('cg-filtered'));f.root.querySelector('[data-cg-category="weapon"]').click();await Promise.resolve();assert(!card.classList.contains('cg-filtered'));const select=f.root.querySelector('.cg-rarity');select.value='epic';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));await Promise.resolve();assert(card.classList.contains('cg-filtered'));assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});

test('queued Gear refresh is harmless when its browsing context closes',async()=>{
 const f=fixture();
 f.root.querySelector('[data-cg-category="armor"]').click();
 f.close();
 await Promise.resolve();
});
test('queued Gear refresh does not recreate UI after leaving the route',async()=>{
 const f=fixture();try{
 f.root.querySelector('[data-cg-category="armor"]').click();
 f.root.classList.add('hidden');
 f.w.CHERRIFT_DESKTOP_GEAR.sync();
 await Promise.resolve();
 assert.equal(f.root.querySelectorAll('[data-cg-owned]').length,0);
 assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close();}
});

test('Gear polish removes header branding and keeps the original unprefixed back route',()=>{const f=fixture();try{assert(!f.root.querySelector('.cg-logo,.cg-title'));const back=f.root.querySelector('.cg-back');assert.equal(back.textContent,'Back');back.click();assert.equal(f.calls.at(-1),'menu');assert.equal(f.root.querySelector('[data-cg-route="gear"]').getAttribute('aria-current'),'page');}finally{f.close();}
 const css=readFileSync(new URL('../assets/cherrift_desktop_gear.css',import.meta.url),'utf8');assert(css.includes('button-shortcut.webp'));assert(css.includes('.cg-nav-button+.cg-nav-button::before'));assert(css.includes('grid-row:3;grid-column:2'));assert(css.includes('grid-row:3;grid-column:3'));assert(css.includes('minmax(0,1fr)!important'));assert(!css.includes('#app>#gear .crystal-topbar{'));
});

test('item detail moves the native lock by the name and restores it on mobile',()=>{
 const f=fixture();try{
  const modal=f.w.document.getElementById('gearModalV0560');modal.innerHTML='<div id="gearModalBodyV0560"><header class="gear-detail-head-v0560"><div></div><div><h3>Moonveil Helmet</h3><p>Tier 2</p></div></header><div class="gear-detail-actions-v0560"><button data-v0560-action="equip">Equip</button><button data-v0560-action="lock" aria-pressed="false">Lock</button></div></div>';modal.classList.remove('hidden');
  const lock=modal.querySelector('[data-v0560-action="lock"]');let clicks=0;lock.onclick=()=>clicks++;
  f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(modal.querySelector('h3').nextElementSibling,lock);assert.equal(lock.title,'Lock');lock.click();assert.equal(clicks,1);
  lock.setAttribute('aria-pressed','true');lock.textContent='Feloldás';f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(lock.title,'Unlock');
  f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(lock.parentElement.className,'gear-detail-actions-v0560');assert(!lock.classList.contains('cg-inline-lock'));assert.equal(lock.getAttribute('aria-pressed'),'true');lock.click();assert.equal(clicks,2);assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close();}
});
test('selection has one compact action row and item stats have no nested card artwork',()=>{
 const css=readFileSync(new URL('../assets/cherrift_desktop_gear.css',import.meta.url),'utf8');
 assert(css.includes('>.gear-bulk-tools-v082{display:contents!important'));
 assert(css.includes('.gear-selection-picks-v096{grid-row:4!important;grid-column:1/7!important'));
 assert(css.includes('.gear-selection-actions-v096:not(.hidden){grid-row:4!important;grid-column:7/11!important'));
 assert(css.includes('.gear-set-comparison){display:grid;gap:.35vh!important;background:none!important'));
 assert(css.includes('[data-v082-bulk-dismantle])::after{content:none!important'));
});

test('native nested toolbar is docked directly in desktop inventory and restored on phone',()=>{const f=fixture();try{const zone=f.root.querySelector('#gearInventoryZoneV0560');const head=f.w.document.createElement('header');head.innerHTML='<div>Title</div><div class="gear-inventory-tools-v0560"><button id="gearSortV0560">Power</button><div id="gearBulkToolsV082" class="gear-bulk-tools-v082"><button data-v082-select-mode>Cancel</button><div class="gear-selection-picks-v096"><button>Common</button></div><div class="gear-selection-actions-v096"><button>Sell</button></div></div></div>';zone.prepend(head);const sort=head.querySelector('.gear-inventory-tools-v0560'),bulk=head.querySelector('#gearBulkToolsV082');let hits=0;bulk.querySelector('button').onclick=()=>hits++;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(sort.parentElement,zone);assert.equal(bulk.parentElement,zone);assert.equal(zone.dataset.cgSelecting,'true');bulk.querySelector('button').click();assert.equal(hits,1);bulk.querySelector('.gear-selection-picks-v096').classList.add('hidden');f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(zone.dataset.cgSelecting,'false');f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(sort.parentElement,head);assert.equal(bulk.parentElement,sort);assert.equal(zone.dataset.cgSelecting,undefined);}finally{f.close();}});

test('inventory stat deltas match the displayed values and equipped details use their own stats',()=>{
 const app=readFileSync(new URL('../src/cherrift_app.js',import.meta.url),'utf8');
 const format=app.slice(app.indexOf('const gearNumberFormats'),app.indexOf('function arsenalContribution'));
 const rows=app.slice(app.indexOf('function comparisonRows(item)'),app.indexOf('function decorateGearUi'));
 const old={id:'old',slot:'Weapon',stats:{crit:1.2,damage:5.7}};
 const UI={save:{equipped:{Weapon:old}}};
 const api=Function('language','UI','escapeHtml',format+rows+';return {formatNumber,comparisonRows,gearStatsMarkup}')(()=> 'en',UI,String);
 assert.equal(api.formatNumber(3.7),'4');
 assert.equal(api.formatNumber(0),'0');
 assert.equal(api.formatNumber(.01),'1');
 assert.equal(api.formatNumber(100.001),'101');
 const item={id:'new',slot:'Weapon',stats:{crit:3.7,damage:2.1,moveSpeed:8}},before=JSON.stringify(item);
 const markup=api.gearStatsMarkup(item,'inventory',()=>assert.fail('Expected a comparison'));
 assert(markup.includes('2% → 4%')&&markup.includes('<em>↑ +2%</em>'));
 assert(markup.includes('6 → 3')&&markup.includes('<em>↓ -3</em>'));
 assert(markup.includes('0 → 8')&&markup.includes('<em>↑ +8</em>'));
 const equipped=api.gearStatsMarkup(old,'equipped',selected=>{
  assert.equal(selected,old);
  return 'Equipped stats';
 });
 assert(equipped.includes('Equipped stats'));
 assert(!equipped.includes('→'));
 assert.equal(JSON.stringify(item),before);
});

test('sort control stays in the inventory when the native header is rebuilt and preserves native handlers',()=>{const f=fixture();try{const zone=f.root.querySelector('#gearInventoryZoneV0560');const native=()=>{const header=f.w.document.createElement('header');header.className='gear-inventory-head-v0560';header.innerHTML='<div class="gear-inventory-tools-v0560"><button id="gearSortV0560" data-sort="power">Power</button></div>';zone.prepend(header);const b=header.querySelector('button');b.onclick=()=>{b.dataset.sort=b.dataset.sort==='power'?'rarity':'level';};return b;};const first=native();f.w.CHERRIFT_DESKTOP_GEAR.sync();const sort=zone.querySelector('.cg-sort');assert.equal(sort.textContent,'Power ↓');assert.equal(sort.disabled,false);sort.click();f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(first.dataset.sort,'rarity');assert.equal(sort.textContent,'Rarity ↓');first.parentElement.remove();const second=native();f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(zone.querySelector('.cg-sort'),sort);assert.equal(sort.textContent,'Power ↓');sort.click();f.w.CHERRIFT_DESKTOP_GEAR.sync();assert.equal(second.dataset.sort,'rarity');assert.equal(sort.textContent,'Rarity ↓');f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GEAR.sync();assert(!zone.querySelector('.cg-sort'));assert(second.isConnected);}finally{f.close();}});

test('gear recommendation pass leaves the native sorting order untouched',()=>{const app=readFileSync(new URL('../src/cherrift_app.js',import.meta.url),'utf8');const fn=app.slice(app.indexOf('function decorateGearRecommendations()'),app.indexOf('function decorateLoadoutSlots()'));assert(!fn.includes('ranked.sort'));assert(!fn.includes('grid.appendChild'));assert(fn.includes('gear-upgrade-arrow-v0932'));});

test('Gear shows current stats as text and updates when the save changes',async()=>{
 const f=fixture();
 try{
  let stats={hp:121.2,damage:20,power:194,crit:7.1};
  f.w.CHERRIFT_V082={profileStatSnapshot:()=>stats};
  f.w.CHERRIFT_DESKTOP_GEAR.sync();
  const panel=f.root.querySelector('.cg-overview');
  const read=selector=>[...panel.querySelectorAll(selector)].map(node=>node.textContent);
  assert.deepEqual(read('dt'),['HP','ATK','Power','CRIT Rate']);
  assert.deepEqual(read('dd'),['122','20','194','8%']);
  assert.equal(panel.querySelector('button,select'),null);
  assert.equal(f.root.querySelector('.cg-view-tabs,.cg-loadout-list'),null);
  f.w.UI.save.settings.language='hu';
  stats={...stats,hp:154};
  f.w.dispatchEvent(new f.w.Event('cherrift:savechange'));
  await Promise.resolve();
  assert.equal(panel.querySelector('h2').textContent,'Statisztika');
  assert.deepEqual(read('dt'),['HP','ATK','Erő','Kritikus esély']);
  assert.deepEqual(read('dd'),['154','20','194','8%']);
 }finally{f.close();}
});

test('opening item details does not recalculate the player stat snapshot',async()=>{
 const f=fixture();
 try{
  let snapshots=0;
  f.w.CHERRIFT_V082={profileStatSnapshot:()=>{snapshots++;return {hp:121};}};
  f.w.CHERRIFT_DESKTOP_GEAR.sync();
  const modal=f.w.document.getElementById('gearModalV0560');
  modal.innerHTML='<div id="gearModalBodyV0560"><header class="gear-detail-head-v0560"><h3>Item</h3></header><div class="gear-detail-actions-v0560"><button data-v0560-action="lock">Lock</button></div></div>';
  modal.classList.remove('hidden');
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(snapshots,1);
  assert(modal.querySelector('.cg-inline-lock'));
 }finally{f.close();}
});

test('only empty gear slots use the gray artwork',()=>{
 const f=fixture();
 try{
  for(const key of ['Weapon','Helmet','Gloves','Boots','Ring','Armor','Necklace']){
   f.slot.dataset.v0560Slot=key;
   f.w.CHERRIFT_DESKTOP_GEAR.sync();
   const icon=f.slot.querySelector('.cg-empty-icon');
   const name=key==='Weapon'?'sword':key.toLowerCase();
   assert.equal(icon.getAttribute('src'),'assets/ui/arsenal-slots/'+name+'.webp');
   f.w.UI.save.equipped[key]='item';
   f.w.CHERRIFT_DESKTOP_GEAR.sync();
   assert.equal(f.slot.querySelector('.cg-empty-icon'),null);
  }
 }finally{f.close()}
});

test('equipment search reuses existing item names and resets the scroll when filtering',async()=>{
 const f=fixture();
 try{
   const {w,root}=f,input=root.querySelector('.cg-search'),grid=root.querySelector('#gearInventoryGridV0560');
   let reads=0;
   w.UI.gearName=()=>{reads++;return 'Éjféli penge';};
   for(const value of ['ej','ejfel','penge']){
     grid.scrollTop=321;input.value=value;
     input.dispatchEvent(new w.Event('input',{bubbles:true}));await Promise.resolve();
     assert.equal(grid.scrollTop,0);
     assert(!root.querySelector('[data-v0560-item-id]').classList.contains('cg-filtered'));
   }
   assert.equal(reads,1);
   input.value='missing';input.dispatchEvent(new w.Event('input',{bubbles:true}));await Promise.resolve();
   assert.equal(root.querySelector('.cg-empty-search').textContent,'No matches.');
   const clear=root.querySelector('.cg-clear');
   assert(!clear.hidden);
   clear.click();await Promise.resolve();
   assert.equal(input.value,'');
   assert(clear.hidden);
   assert.equal(w.document.activeElement,input);
   assert(!root.querySelector('[data-v0560-item-id]').classList.contains('cg-filtered'));
   assert.equal(JSON.stringify(w.UI.save),f.save);
 }finally{f.close();}
});
