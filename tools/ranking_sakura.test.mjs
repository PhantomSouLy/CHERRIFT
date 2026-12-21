import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/cherrift_prebeta.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/cherrift_ranking.css',import.meta.url),'utf8');
test('rank and trophy artwork resolves standard tiers only, at each quality',()=>{
 const code=readFileSync(new URL('../src/cherrift_rank_art.js',import.meta.url),'utf8');
 const window={},dataset={};
 new Function('window','document',code)(window,{documentElement:{dataset}});
 const {art}=window.CHERRIFT_RANK_ART;
 for(const quality of ['low','medium','high']){
  dataset.crystalQuality=quality;
  for(const kind of ['Rank','Tropy']){
   for(const name of 'copper bronze silver gold rose_gold platinum rose_quartz jade emerald diamond sovereign divine eternity nexus unique'.split(' ')){
    const path='assets/ui/ranks/'+kind+'/'+quality+'/'+name+'.webp';
    const file=readFileSync(new URL('../'+path,import.meta.url));
    assert.equal(file.toString('ascii',8,12),'WEBP');
    assert.equal(art(name,kind==='Tropy'),name==='unique'?'':path);
   }
  }
  assert.equal(art('Rose Quartz'),art('rose_quartz'));
 }
});
const helpers=source.slice(source.indexOf('  const RANKING_BOARDS='),source.indexOf('  async function renderRanking('));
const {boards,rankPage,rankDeadline}=new Function(helpers+';return {boards:RANKING_BOARDS,rankPage,rankDeadline}')();
test('ranking registry separates active and future boards',()=>{assert.equal(boards.length,5);assert.deepEqual(boards.filter(b=>b.action).map(b=>b.id),['power']);assert.equal(boards[0].action,'ranking_list')});
test('ranking pagination preserves positions and bounds',()=>{const rows=Array.from({length:50},(_,i)=>({rank:i+1}));assert.equal(rankPage(rows,0).rows.length,7);assert.equal(rankPage(rows,99).rows[0].rank,50);assert.equal(rankPage(rows,-1).current,0);assert.equal(rankPage([],0).pages,1)});
test('weekly reset uses UTC server week and rejects missing dates',()=>{assert.equal(rankDeadline('2026-12-07',Date.parse('2026-12-13T12:00:00Z')),12);assert.equal(rankDeadline('2026-12-07',Date.parse('2026-12-14T01:00:00Z')),0);assert.equal(rankDeadline(undefined),null)});
test('ranking uses existing Sakura assets across quality levels',()=>{const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8'));for(const name of ['panel-plain','panel-card','pill-active','pill-inactive','nav-back','nav-left','nav-right','icon-square-trophy','button-confirm','frame-square','divider-blossom'])for(const tier of ['low','medium','high'])assert(css.includes(pack.assets[name].files[tier].path.slice('assets/'.length)));});

test('ranking panels and rows preserve frame geometry with fixed nine-slice borders and content insets',()=>{assert.match(css,/\.rk-shell\{[^}]*border:16px solid transparent!important;border-image:var\(--rk-panel\) 20% 8% fill \/ 1 \/ 0 stretch!important/);assert.match(css,/\.rk-list-panel,\.rk-summary\)\{[^}]*padding:10px 12px 12px!important;[^}]*border:14px solid transparent!important/);assert.match(css,/\.rk-row\{[^}]*border:8px solid transparent!important;border-image:var\(--rk-row\)/);assert.match(css,/\.rk-pager\{[^}]*flex:0 0 auto/);assert.match(css,/\.rk-reward-tile img\{[^}]*background:var\(--rk-frame\)/);assert.match(css,/\.rk-list\{scrollbar-gutter:stable\}/)});

function navigationFixture(origin="menu"){
 const state={ranking:[{rank:1}],patched:false};
 const classes=hidden=>{const values=new Set(hidden?["hidden"]:[]);return {contains:k=>values.has(k),add:k=>values.add(k),remove:k=>values.delete(k)}};
 const nodes={menu:{classList:classes(origin!=="menu")},socialV082:{classList:classes(origin!=="socialV082")},rankingPrebeta:{classList:classes(true)}};
 const calls=[],window={CHERRIFT_DESKTOP_MENU:{sync:()=>calls.push("sync")}};
 const UI={open:route=>{assert(nodes.rankingPrebeta.classList.contains("hidden"));calls.push(route)},save:{settings:{}}};
 window.UI=UI;
 const patch=source.slice(source.indexOf("  function patchUi()"),source.indexOf("  async function bootstrapOnline()"));
 const f=new Function("id","state","UI","window","B","renderSocial","renderRanking","setTimeout",helpers+patch+";return {rememberRankingOrigin,closeRanking,returnFromRanking,rankingIsOpen,patchUi,generation:()=>rankingGeneration}")(
  id=>nodes[id],state,UI,window,{titles:[]},()=>calls.push("socialV082"),()=>{},()=>{});
 return {f,nodes,calls,state,UI,enter:()=>{f.rememberRankingOrigin();nodes.rankingPrebeta.classList.remove("hidden");nodes.menu.classList.add("hidden");nodes.socialV082.classList.add("hidden")}};
}
test('ranking back hides the custom panel before routing, including social origin, and invalidates pending requests',()=>{
 for(const origin of ["menu","socialV082"]){const t=navigationFixture(origin);t.enter();t.f.rememberRankingOrigin();const before=t.f.generation();t.f.returnFromRanking();assert.equal(t.f.rankingIsOpen(),false);assert.equal(t.f.generation(),before+1);assert.deepEqual(t.state.ranking,[]);assert.deepEqual(t.calls,[origin,"sync"]);t.f.returnFromRanking();assert.equal(t.calls.length,2)}
});
test('normal UI navigation also closes the ranking overlay before opening another panel',()=>{
 const t=navigationFixture();t.f.patchUi();t.enter();t.UI.open("gear");assert.equal(t.f.rankingIsOpen(),false);assert.deepEqual(t.calls,["gear"]);
});
test('ranking uses one dedicated back handler and modal-aware Escape',()=>{
 assert(source.includes('q(".rk-back",panel).addEventListener("click",returnFromRanking)'));
 assert(!source.includes('class="rk-back" data-prebeta-open='));
 assert(source.includes('window.addEventListener("keydown",rankingEscape,true)'));
 assert(source.includes('if(!event.repeat)returnFromRanking()'));
});
