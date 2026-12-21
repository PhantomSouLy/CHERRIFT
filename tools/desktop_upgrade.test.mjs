import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_upgrade.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false){
 const dom=new JSDOM('<style>.hidden{display:none}</style><body><main id="app"><section id="playerUpgrade"><nav id="elementalUpgradeTabsV095"><button data-elemental-mode="player">Player</button><button data-elemental-mode="resonance">Resonance</button></nav><section class="skill-toolbar-v082"><button data-v082-open="statSummaryV082">Stats</button><button data-v082-reset-tree>Reset</button></section><nav id="skillBranchTabsV096"></nav><div id="skillTreeScrollV082"><div id="skillTreeTrackV082"></div></div></section></main></body>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=q=>({matches:q.includes('pointer:coarse')?touch:q.includes('reduced-motion')});
 const observers=[],Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 const calls=[],branches=['attack','defense','utility'];let current='attack',resolve;
 w.UI={save:{selectedSkin:'cherry_default',settings:{language:'en'},account:{level:1,skillPoints:1,skillTreeV082:{ranks:{}}}},open:r=>calls.push(r)};
 w.CHERRIFT_DATA={skins:[{id:'cherry_default',name:'Base Cherry',splash:'native-splash.png'}]};
 const root=w.document.querySelector('#playerUpgrade');
 function render(){w.document.querySelector('#skillBranchTabsV096').innerHTML=branches.map(b=>`<button class="${b===current?'active':''}" data-v096-skill-branch="${b}" style="--skill-branch:#dd99cc"><span>✦</span><b>${b}</b></button>`).join('');w.document.querySelector('#skillTreeTrackV082').innerHTML=[0,1].map(i=>{const id=current+i,rank=w.UI.save.account.skillTreeV082.ranks[id]||0,locked=i===1;return`<article data-v096-skill-card data-v096-name="${id}" data-v096-desc="Actual description" data-v096-current="${rank*3}%" data-v096-next="${(rank+1)*3}%" data-v096-unlock="${i?5:0}" data-v096-rank="${rank}/3" class="${locked?'locked':'available'}"><button data-v082-skill="${id}" ${locked||!w.UI.save.account.skillPoints?'disabled':''}><img class="skill-node-frame-v100" src="native-frame.png"><span class="skill-node-icon-v082">✦</span></button><div class="skill-node-copy-v100">${locked?'<em>Previous node required.</em>':''}</div></article>`;}).join('');}
 root.addEventListener('click',e=>{const b=e.target.closest('[data-v096-skill-branch]');if(b){current=b.dataset.v096SkillBranch;render();}if(e.target.closest('[data-v082-reset-tree]'))calls.push('native-reset');if(e.target.closest('[data-elemental-mode="resonance"]'))root.classList.add('resonance-mode-v095');if(e.target.closest('[data-elemental-mode="player"]'))root.classList.remove('resonance-mode-v095');});
 render();const before=root.innerHTML,save=JSON.stringify(w.UI.save);
 w.CHERRIFT_ONLINE={perform:(operation,params)=>{calls.push({operation,params});return new Promise(r=>resolve=r);}};
 // Existing legacy upgrade capture must never intercept the new presentation button.
 w.document.addEventListener('click',e=>{if(e.target.closest('[data-node],[data-v053-node]')){calls.push('legacy-intercept');e.stopImmediatePropagation();}},true);
 w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,root,before,save,calls,render,resolve:value=>resolve(value),current:()=>current,close:()=>{observers.forEach(o=>o.disconnect());w.close();}};
}
test('desktop graph reads all branches without clicking through native tabs or changing scroll',()=>{
 const f=fixture();
 try {
  const {w,root}=f;
  const scroll=root.querySelector('#skillTreeScrollV082');
  scroll.scrollTop=32;
  let clicks=0;
  root.addEventListener('click',e=>{if(e.target.closest('[data-v096-skill-branch]'))clicks++;});
  const branches=['attack','defense'].map(id=>({id,name:id,icon:'✦',color:'#f00'}));
  w.CHERRIFT_V082={skillTreeSnapshot:()=>({branches,nodes:branches.map(({id,color})=>({
   id:id+'0',branch:id,index:0,color,name:id,desc:'Skill',status:'available',unlock:1,
   rank:w.UI.save.account.skillTreeV082.ranks[id]||0,max:3,disabled:false,glyph:'✦',current:'0',next:'1',gate:'',icon:''
  }))})};
  for(const rank of [1,2]){
   w.UI.save.account.skillTreeV082.ranks.defense=rank;
   w.CHERRIFT_DESKTOP_UPGRADE.sync();
   assert.equal(root.querySelector('[data-cc-select="defense0"] small').textContent,rank+'/3');
  }
  assert.equal(clicks,0);
  assert.equal(f.current(),'attack');
  assert.equal(scroll.scrollTop,32);
 } finally {f.close();}
});
test('phone and coarse landscape upgrade screens retain original markup and save',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}}});
test('all branches come from native renders; their original selection and save are preserved',()=>{const f=fixture();try{assert.equal(f.root.querySelectorAll('[data-cc-select]').length,6);assert.equal(f.current(),'attack');assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.match(f.root.querySelector('.cc-description').textContent,/Actual description/);f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.querySelectorAll('.cc-map').length,1);}finally{f.close();}});
test('locked nodes remain inspectable and cannot submit an upgrade',()=>{const f=fixture();try{f.root.querySelector('[data-cc-select="attack1"]').click();assert.equal(f.root.querySelector('.cc-detail h2').textContent,'attack1');assert(f.root.querySelector('[data-cc-upgrade]').disabled);assert.match(f.root.querySelector('.cc-status').textContent,/Previous node/);f.root.querySelector('[data-cc-upgrade]').click();assert.equal(f.calls.length,0);}finally{f.close();}});
test('one pending upgrade uses the existing operation, prevents repeat submissions and handles failure',async()=>{const f=fixture();try{const b=f.root.querySelector('[data-cc-upgrade]');b.click();b.click();assert.deepEqual(JSON.parse(JSON.stringify(f.calls)),[{operation:'upgrade_skill',params:{node_id:'attack0'}}]);assert(b.disabled);f.resolve(null);await new Promise(r=>setTimeout(r,20));assert.equal(JSON.stringify(f.w.UI.save),f.save);assert(!f.root.querySelector('[data-cc-upgrade]').disabled);}finally{f.close();}});
test('all branches stay accessible without filters and native reset remains available',()=>{
 const f=fixture();
 try{
  assert.equal(f.root.querySelector('[data-cc-branch]'),null);
  assert.equal(f.root.querySelectorAll('.cc-node:not(:disabled)').length,6);
  f.root.querySelector('[data-cc-select="defense0"]').click();
  assert.equal(f.root.querySelector('.cc-detail h2').textContent,'defense0');
  f.root.querySelector('[data-cc-reset]').click();
  assert.equal(f.calls.at(-1),'native-reset');
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close();}
});
test('desktop-to-mobile removes every added element and exactly restores native DOM',()=>{const f=fixture();try{f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.innerHTML,f.before);f.w.innerWidth=1920;f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.querySelectorAll('[data-cc-select]').length,6);}finally{f.close();}});
test('original Elemental Resonance mode remains reachable and the constellation returns on Player mode',()=>{const f=fixture();try{f.root.querySelector('[data-cc-resonance]').click();f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.querySelectorAll('[data-cc-owned]').length,0);assert(f.root.classList.contains('resonance-mode-v095'));f.root.querySelector('[data-elemental-mode="player"]').click();f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.querySelectorAll('.cc-map').length,1);}finally{f.close();}});

test('arrow navigation follows the focused node even when another node is selected',()=>{const f=fixture();try{const button=f.root.querySelector('[data-cc-select="defense0"]');button.focus();button.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(f.root.querySelector('.cc-detail h2').textContent,'defense1');assert.equal(f.w.document.activeElement.dataset.ccSelect,'defense1');}finally{f.close();}});

test('native balance rerender refreshes ranks even when account data is unchanged',()=>{const f=fixture();try{f.root.querySelector('[data-v096-skill-card]').dataset.v096Rank='0/7';f.w.CHERRIFT_DESKTOP_UPGRADE.sync();assert.equal(f.root.querySelector('[data-cc-select="attack0"] small').textContent,'0/7');assert.equal(f.root.querySelectorAll('.cc-ranks i').length,7);}finally{f.close();}});

test('vertical level groups use native gates and Arsenal routes to the existing screen',()=>{const f=fixture();try{assert.deepEqual([...f.root.querySelectorAll('.cc-band')].map(b=>b.dataset.level),['5','1']);assert.equal(f.root.querySelectorAll('.cc-band[data-level="1"] [data-cc-select]').length,3);assert.equal(f.root.querySelectorAll('.cc-ring,.cc-dial').length,0);assert(f.root.querySelector('.cc-scroll'));f.root.querySelector('[data-cc-arsenal]').click();assert.equal(f.calls.at(-1),'arsenalV070');assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});

test('Player Upgrade uses contained Sakura frames and independent bottom Arsenal positioning',()=>{const css=readFileSync(new URL('../assets/cherrift_desktop_upgrade.css',import.meta.url),'utf8');const shared=readFileSync(new URL('../assets/cherrift_cherry_crystal.css',import.meta.url),'utf8');const local=css.split('/* Shared Sakura Elegance Arsenal presentation')[0];assert.match(local,/\.cc-sidebar,\.cc-map,\.cc-detail\)\{[^}]*border:14px solid transparent!important;border-image:var\(--pu-panel\) 20% 8% fill \/ 1 \/ 0 stretch!important/);assert.match(local,/\.cc-arsenal\[data-cc-arsenal\]\{position:absolute!important;inset:auto auto 2\.2% 50%!important;transform:translateX\(-50%\)!important/);assert.match(local,/\.cc-detail>\*\{flex-shrink:0\}/);assert(!shared.includes('#playerUpgrade .cc-detail'));assert(!shared.includes(',.cc-branches,'));const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8'));for(const name of ['pill-active','pill-inactive','button-confirm','nav-back'])for(const tier of ['low','medium','high'])assert(local.includes(pack.assets[name].files[tier].path.slice('assets/'.length)));});
