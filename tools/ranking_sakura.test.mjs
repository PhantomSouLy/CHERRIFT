import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/cherrift_prebeta.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/cherrift_ranking.css',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('  const RANKING_BOARDS='),source.indexOf('  async function renderRanking('));
const {boards,rankPage,rankDeadline}=new Function(helpers+';return {boards:RANKING_BOARDS,rankPage,rankDeadline}')();
test('ranking registry separates active and future boards',()=>{assert.equal(boards.length,5);assert.deepEqual(boards.filter(b=>b.action).map(b=>b.id),['power']);assert.equal(boards[0].action,'ranking_list')});
test('ranking pagination preserves positions and bounds',()=>{const rows=Array.from({length:50},(_,i)=>({rank:i+1}));assert.equal(rankPage(rows,0).rows.length,7);assert.equal(rankPage(rows,99).rows[0].rank,50);assert.equal(rankPage(rows,-1).current,0);assert.equal(rankPage([],0).pages,1)});
test('weekly reset uses UTC server week and rejects missing dates',()=>{assert.equal(rankDeadline('2026-12-07',Date.parse('2026-12-13T12:00:00Z')),12);assert.equal(rankDeadline('2026-12-07',Date.parse('2026-12-14T01:00:00Z')),0);assert.equal(rankDeadline(undefined),null)});
test('ranking uses existing Sakura assets across quality levels',()=>{const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8'));for(const name of ['panel-plain','panel-card','pill-active','pill-inactive','nav-back','nav-left','nav-right','icon-square-trophy','button-confirm','frame-square','divider-blossom'])for(const tier of ['low','medium','high'])assert(css.includes(pack.assets[name].files[tier].path.slice('assets/'.length)));});

test('ranking panels and rows preserve frame geometry with fixed nine-slice borders and content insets',()=>{assert.match(css,/\.rk-shell\{[^}]*border:16px solid transparent!important;border-image:var\(--rk-panel\) 20% 8% fill \/ 1 \/ 0 stretch!important/);assert.match(css,/\.rk-list-panel,\.rk-summary\)\{[^}]*padding:10px 12px 12px!important;[^}]*border:14px solid transparent!important/);assert.match(css,/\.rk-row\{[^}]*border:8px solid transparent!important;border-image:var\(--rk-row\)/);assert.match(css,/\.rk-pager\{[^}]*flex:0 0 auto/);assert.match(css,/\.rk-reward-tile img\{[^}]*background:var\(--rk-frame\)/);assert.match(css,/\.rk-list\{scrollbar-gutter:stable\}/)});
