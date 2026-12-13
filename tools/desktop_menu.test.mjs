import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_menu.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false,fetchPack){
  const dom=new JSDOM('<!doctype html><style>.hidden{display:none}</style><body><div id="app"><section id="menu"><div class="patch-card"><h3>Real update</h3><p>Real patch copy</p></div></section><section id="target" class="panel hidden"></section></div>',{runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,calls=[],observers=[];
  const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
  Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});
  w.matchMedia=q=>({matches:q.includes('min-width')?w.innerWidth>=821:q.includes('pointer:coarse')?touch:false});
  w.UI={save:{coins:73,blossomGems:12,energy:42,energyState:{max:50},profile:{name:'Test'},account:{level:4},settings:{language:'hu'}},open:route=>calls.push(route),openWorldSelect:()=>calls.push('worlds')};
  w.CHERRIFT_BUILD={displayVersion:'real-version',label:'real-build'};
  w.CHERRIFT_V082={openMenuTool:route=>calls.push(route)};
  w.CHERRIFT_PREBETA={showEnergyModal:()=>calls.push('energy')};
  w.CHERRIFT_PREBETA_EVENT={id:'actual-event',rewards:Array(7),open:()=>calls.push('event')};
  if(fetchPack) w.fetch=fetchPack;
  w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
  return {dom,w,calls,root:()=>w.document.getElementById('crystalDesktopMenu'),close:()=>{observers.forEach(o=>o.disconnect());dom.window.close();}};
}
const pause=()=>new Promise(r=>setTimeout(r,170));
test('phone portrait and touch landscape never construct or mutate the menu',()=>{
  for(const dims of [[390,844,true],[844,390,true],[820,1180,false]]){
    const f=fixture(...dims);try{
      assert.equal(f.root(),null);assert.equal(f.w.document.body.className,'');
      assert.equal(f.w.document.getElementById('menu').children.length,1);
    }finally{f.close();}
  }
});
test('desktop navigation uses original routes and reads actual data without mutating saves',async()=>{
  const f=fixture();try{
    const before=JSON.stringify(f.w.UI.save);
    assert.deepEqual([...f.root().querySelectorAll('.crystal-navigation>.crystal-button')].map(n=>n.dataset.crystalRoute),['worlds','skins','gear','gachaV082','settings']);
    assert.equal(f.root().querySelector('[data-crystal-value=coins]').textContent,'73');
    assert.equal(f.root().querySelector('[data-crystal-value=version]').textContent,'real-version');
    assert.equal(f.root().querySelector('[data-crystal-value=updateCopy]').textContent,'Real patch copy');
    for(const route of ['worlds','skins','gear','gachaV082','settings','shopV082','dailyQuests','achievements','profileV082']){
      f.root().querySelector(`[data-crystal-route="${route}"]`).click();assert.equal(f.calls.at(-1),route);
    }
    f.root().querySelector('[data-crystal-route=eventHubPrebeta]').click();await pause();assert.equal(f.calls.at(-1),'event');
    f.root().querySelector('[data-crystal-tool=mail]').click();assert.equal(f.calls.at(-1),'mail');
    f.root().querySelector('[data-crystal-energy]').click();assert.equal(f.calls.at(-1),'energy');
    assert.equal(JSON.stringify(f.w.UI.save),before);
  }finally{f.close();}
});
test('desktop click routes synchronously; resize removes presentation without replay',async()=>{
  const f=fixture();try{
    f.root().querySelector('.crystal-play').click();
    f.w.innerWidth=390;f.w.dispatchEvent(new f.w.Event('resize'));await pause();
    assert.equal(f.root(),null);assert.equal(f.w.document.body.className,'');assert.deepEqual(f.calls,['worlds']);
    f.w.innerWidth=1920;f.w.dispatchEvent(new f.w.Event('resize'));
    assert.equal(f.w.document.querySelectorAll('#crystalDesktopMenu').length,1);
  }finally{f.close();}
});
test('an overlay panel makes the lobby inert and unavailable to keyboard focus',()=>{
  const f=fixture();try{
    f.w.document.getElementById('target').classList.remove('hidden');f.w.CHERRIFT_DESKTOP_MENU.sync();
    assert.equal(f.root().hidden,true);assert.equal(f.root().inert,true);
    f.w.document.getElementById('target').classList.add('hidden');f.w.CHERRIFT_DESKTOP_MENU.sync();
    assert.equal(f.root().hidden,false);assert.equal(f.root().inert,false);
  }finally{f.close();}
});
test('unavailable event stays disabled; translated captions update from existing settings',()=>{
  const f=fixture();try{
    delete f.w.CHERRIFT_PREBETA_EVENT;f.w.UI.save.settings.language='en';f.w.CHERRIFT_DESKTOP_MENU.refresh();
    assert.equal(f.root().querySelector('[data-crystal-route=eventHubPrebeta]').disabled,true);
    assert.match(f.root().querySelector('[data-crystal-copy=play]').textContent,/another tomorrow/);
  }finally{f.close();}
});
test('unchanged desktop sync does not rewrite body classes or wake global observers',()=>{
  const f=fixture();try{
    const observer=new f.w.MutationObserver(()=>{});
    observer.observe(f.w.document.body,{attributes:true,attributeFilter:['class']});
    for(let i=0;i<4;i++)f.w.CHERRIFT_DESKTOP_MENU.sync();
    assert.equal(observer.takeRecords().length,0);
    observer.disconnect();
  }finally{f.close();}
});
test('desktop menu follows the graphics setting after a change or cloud save update',async()=>{
  const f=fixture();try{
    const expectedArt = ['logo', 'ccoin', 'bloom-shard', 'rift-essence', 'scrap', 'energy', 'update'];
    assert.equal(f.root().dataset.sakuraMenu,'2.0');
    assert.equal(f.root().dataset.sakuraArt,'fallback');
    assert.equal(f.root().querySelectorAll('img[data-menu-art^="button-"]').length,0);
    function assertArt(quality) {
      assert.equal(f.root().dataset.quality, quality);
      const images = [...f.root().querySelectorAll('img[data-menu-art]')];
      assert.deepEqual(images.map(image => image.dataset.menuArt), expectedArt);
      for (const image of images) {
        assert.equal(image.getAttribute('src'), `assets/ui/${['ccoin','bloom-shard','rift-essence','scrap','energy'].includes(image.dataset.menuArt)?'currency':'main-menu-quality'}/${quality}/${image.dataset.menuArt}.webp`);
      }
    }
    assertArt('high');
    const select=f.w.document.createElement('select');
    select.id='effectQualityV085';
    f.w.document.body.append(select);
    f.w.document.addEventListener('change',()=>{f.w.UI.save.settings.effectQuality='low';});
    select.dispatchEvent(new f.w.Event('change',{bubbles:true}));
    await pause();
    assertArt('low');
    f.w.UI.save.settings.effectQuality='medium';
    f.w.dispatchEvent(new f.w.Event('cherrift:savechange'));
    await pause();
    assertArt('medium');
    f.w.UI.save.settings.effectQuality='invalid';
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    assertArt('high');
  }finally{f.close();}
});

test('menu avatar and frame follow the chosen quality and keep custom sources available',()=>{
  const f=fixture();try{
    const rail = f.w.document.createElement('span');
    rail.id = 'railProfileIconV082';
    rail.innerHTML = '<span><img src="assets/ui/skin_thumbs/base_cherry.webp?v=test"><img src="assets/player/frames/frame0lvl.png"></span>';
    f.w.document.body.append(rail);
    f.w.UI.save.settings.effectQuality = 'medium';
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    const images = () => [...f.root().querySelectorAll('.crystal-profile-art img')];
    const sources = () => images().map(image => image.getAttribute('src'));
    assert.deepEqual(sources(), ['assets/ui/main-menu-quality/medium/thumb-base_cherry.webp',
      'assets/ui/main-menu-quality/medium/frame-frame0lvl.webp']);
    f.w.UI.save.settings.effectQuality = 'low';
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    assert.match(sources()[0], /\/low\/thumb-base_cherry/);
    images()[0].dispatchEvent(new f.w.Event('error'));
    assert.equal(sources()[0], 'assets/ui/skin_thumbs/base_cherry.webp?v=test');
    rail.querySelector('img').src = 'https://cdn.discordapp.com/avatars/123/example.png';
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    assert.equal(sources()[0], 'https://cdn.discordapp.com/avatars/123/example.png');
    assert.match(sources()[1], /\/low\/frame-frame0lvl/);
  }finally{f.close();}
});


test('Sakura main menu is the only desktop home renderer and retains safe text nodes',()=>{
  const f=fixture(1024,600);try{
    const root=f.root();assert(root);assert.equal(root.dataset.sakuraMenu,'2.0');
    assert.equal(root.querySelectorAll('.crystal-navigation>.crystal-button').length,5);
    assert.equal(root.querySelectorAll('.crystal-news>button').length,3);
    assert.equal(root.querySelectorAll('.crystal-secondary button').length,4);
    assert.equal(root.querySelectorAll('img[data-menu-art^="button-"]').length,0);
    f.w.UI.save.profile.name='A very long profile name that should never break the wallet';
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    assert.equal(root.querySelector('[data-crystal-value="profile"]').title,f.w.UI.save.profile.name);
    const stylesheet=readFileSync(new URL('../assets/cherrift_desktop_menu.css',import.meta.url),'utf8');
    assert.match(stylesheet,/text-overflow:ellipsis/);
    assert.match(stylesheet,/data-sakura-art="ready"/);
    assert.match(stylesheet,/minmax\(0,1fr\)/);
  }finally{f.close();}
});

test('uninstalled Sakura artwork keeps the working CSS fallback without repeated requests',async()=>{
  let requests=0;
  const unavailable={version:'2.0.0',status:'pending-assets',assets:{}};
  const f=fixture(1920,1080,false,async()=>{requests++;return {ok:true,json:async()=>unavailable};});
  try {
    await pause();
    assert.equal(f.root().dataset.sakuraArt,'fallback');
    f.w.CHERRIFT_DESKTOP_MENU.refresh();
    f.w.CHERRIFT_DESKTOP_MENU.sync();
    await pause();
    assert.equal(requests,1);
    assert.equal(f.root().querySelectorAll('.crystal-navigation>.crystal-button').length,5);
  } finally {f.close();}
});

test('failed Sakura manifest request leaves the desktop menu usable',async()=>{
  const f=fixture(1920,1080,false,async()=>{throw new Error('offline');});
  try {
    await pause();
    assert.equal(f.root().dataset.sakuraArt,'fallback');
    f.root().querySelector('[data-crystal-route="gear"]').click();
    await pause();
    assert.equal(f.calls.at(-1),'gear');
  } finally {f.close();}
});


test('installed Sakura production pack activates the real main-menu art',async()=>{
  const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8'));
  assert.equal(Object.keys(pack.assets).length,77);
  for(const a of Object.values(pack.assets)) for(const tier of ['low','medium','high']){
    const f=a.files[tier];
    const bytes=readFileSync(new URL('../'+f.path,import.meta.url));
    assert.equal(bytes.length,f.bytes,f.path);
    assert.equal(bytes.subarray(8,12).toString(),'WEBP',f.path);
  }
  const f=fixture(1920,1080,false,async()=>({ok:true,json:async()=>pack}));
  try {await pause();assert.equal(f.root().dataset.sakuraArt,'ready');}
  finally {f.close();}
});

test('hidden lobby still supplies live currency and profile values to existing panel topbars',()=>{const f=fixture();try{
 const target=f.w.document.getElementById('target');const bar=f.root().querySelector('.crystal-topbar').cloneNode(true);target.append(bar);target.classList.remove('hidden');
 const profile=bar.querySelector('.crystal-profile');let clicks=0;profile.addEventListener('click',()=>clicks++);
 f.w.UI.save.coins=10425;f.w.UI.save.energy=50;f.w.UI.save.profile.name='Live';f.w.UI.save.account.level=7;f.w.UI.save.settings.effectQuality='low';f.w.CHERRIFT_DESKTOP_MENU.sync();
 assert.equal(f.root().hidden,true);assert.equal(bar.querySelector('[data-crystal-value="coins"]').textContent,f.w.Number(10425).toLocaleString());assert.equal(bar.querySelector('[data-crystal-value="energy"]').textContent,'50/50');assert.equal(bar.querySelector('[data-crystal-value="profile"]').textContent,'Live');assert.match(bar.querySelector('[data-crystal-value="level"]').textContent,/7/);assert.match(bar.querySelector('.crystal-wallet img').getAttribute('src'),/currency\/low\//);assert.equal(bar.querySelector('.crystal-profile'),profile);profile.click();assert.equal(clicks,1);
 }finally{f.close();}});

test('desktop main navigation and shortcuts are text-only, Play is centered at ninety percent opacity',()=>{const f=fixture(1920,1080,false);try{const root=f.root();assert(root);assert.equal(root.querySelectorAll('.crystal-navigation .sakura-menu-icon,.crystal-secondary .sakura-shortcut-icon').length,0);assert.equal(root.querySelectorAll('.crystal-navigation>.crystal-button').length,5);assert.equal(root.querySelectorAll('.crystal-secondary>button').length,4);assert.equal(root.querySelector('.crystal-play .crystal-button-copy b').textContent,'PLAY');const css=readFileSync(new URL('../assets/cherrift_desktop_menu.css',import.meta.url),'utf8');assert.match(css,/padding:0 9%!important; grid-template-columns:minmax\(0,1fr\); opacity:\.9;/);assert.match(css,/\.crystal-play \.crystal-button-copy \{text-align:center;\}/)}finally{f.close()}});

test('Play label centers within the inset art panel and shortcut captions are removed',()=>{const f=fixture(1920,1080,false);try{const root=f.root();assert.equal(root.querySelectorAll('.crystal-secondary small,[data-crystal-status]').length,0);assert.deepEqual(Array.from(root.querySelectorAll('.crystal-secondary b'),n=>n.textContent),['SHOP','MISSIONS','EVENTS','ACHIEVEMENTS']);const css=readFileSync(new URL('../assets/cherrift_desktop_menu.css',import.meta.url),'utf8');assert.match(css,/inset:15% 5% 0 25%; display:grid; place-items:center/);assert.match(css,/opacity:\.9;/)}finally{f.close()}});
