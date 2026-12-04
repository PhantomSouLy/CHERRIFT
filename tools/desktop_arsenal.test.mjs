import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_arsenal.js',import.meta.url),'utf8');
test('Arsenal uses native slot action, locked level cannot submit and Player button opens existing route',()=>{
const dom=new JSDOM('<style>.hidden{display:none}</style><body><main id="app"></main><section id="arsenalV070"><div class="arsenal-note-v070"></div><article data-v070-slot-card="Weapon"><header><b>×1.025</b></header><div class="arsenal-compact-cost-v082"><div><span>100 Coin</span></div></div><button class="arsenal-main-action-v082" data-v070-level="Weapon">Upgrade</button></article></section></body>',{runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;Object.defineProperty(w,'innerWidth',{value:1920});const calls=[];w.CHERRIFT_BALANCE={arsenal:{maxLevel:30,levelMultiplier:.025}};w.UI={save:{arsenal:{slots:{Weapon:{level:2}}},account:{level:10},settings:{language:'en'},bag:{materials:{gearScrap:8}},coins:200},open:r=>calls.push(r)};
const root=w.document.querySelector('#arsenalV070');root.querySelector('[data-v070-level]').addEventListener('click',()=>calls.push('native'));
try{w.eval(source);w.CHERRIFT_DESKTOP_ARSENAL.sync();assert.equal(root.querySelectorAll('.sa-row').length,30);assert.equal(root.querySelectorAll('.sa-row[data-level="1"] .sa-node').length,7);assert.equal(root.querySelector('[data-sa-node="Weapon:4"]').classList.contains('locked'),true);root.querySelector('[data-sa-node="Weapon:4"]').click();assert(root.querySelector('.sa-upgrade').disabled);root.querySelector('[data-sa-node="Weapon:3"]').click();root.querySelector('.sa-upgrade').click();assert.deepEqual(calls,['native']);root.querySelector('.sa-swap').click();assert.equal(calls.at(-1),'playerUpgrade');}finally{w.close();}
});
