import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHERRIFT_GEAR_REWORK as G,applyGameAction} from '../supabase/functions/_shared/gameplay.mjs';
test('browser and server rules identical',()=>{
 const extract=p=>readFileSync(p,'utf8').split('/* GEAR_REWORK_SHARED_BEGIN */')[1].split('/* GEAR_REWORK_SHARED_END */')[0];
 assert.equal(extract('src/cherrift_app.js'),extract('supabase/functions/_shared/gameplay.mjs'));
});
test('70 canonical assets, 10 sets',()=>{
 assert.equal(G.catalog.length,70);assert.equal(new Set(G.catalog.map(x=>x.asset)).size,70);
 assert.equal(G.catalog.find(x=>x.id==='crimson_dune_weapon').weaponType,'dual_swords');
 assert.equal(G.catalog.find(x=>x.id==='forgotten_sovereign_weapon').weaponType,'spear');
});
test('rift stone only once and manually consumed',()=>{
 const s={account:{level:6},stageStars:{world_1_1:1,world_1_2:1,world_1_3:1,world_1_4:1,world_1_5:3}};
 assert.equal(G.claimRiftStone(s,1),true);assert.equal(G.claimRiftStone(s,1),false);
 assert.equal(G.gachaLevel(s),1);assert.equal(G.gachaProgress(s).ready,true);
 assert.equal(G.upgradeGacha(s),true);assert.equal(G.gachaLevel(s),2);assert.equal(G.upgradeGacha(s),false);
});
test('chapter five not three-star required for world unlock',()=>{
 const s={account:{level:6},stageStars:Object.fromEntries([1,2,3,4,5].map(i=>['world_1_'+i,1]))};
 assert.equal(G.worldUnlocked(s,2),true);assert.equal(G.claimRiftStone(s,1),false);
 s.account.level=5;assert.equal(G.worldUnlocked(s,2),false);
});
test('armor only, mix two plus two',()=>{
 const s={};G.armor.forEach((slot,i)=>s[slot]=G.assign({slot,setId:i<2?'crimson_dune':'scorpion_fang'},4));
 s.Weapon=G.assign({slot:'Weapon',setId:'crimson_dune'},4);
 assert.deepEqual(G.activeSets(s).map(x=>[x.count,x.two,x.four]),[[2,true,false],[2,true,false]]);
 assert.deepEqual(G.setStats(s,{crimson_dune:{2:{stats:{damage:3}}},scorpion_fang:{2:{stats:{maxHp:5}}}}),{damage:3,maxHp:5});
});
test('arsenal gate waits for all seven slots',()=>{
 const s={arsenal:{slots:Object.fromEntries(G.slots.map(slot=>[slot,{level:slot==='Boots'?4:5}]))}};
 assert.equal(G.canUpgradeArsenal(s,'Weapon'),false);assert.equal(G.canUpgradeArsenal(s,'Boots'),true);
 s.arsenal.slots.Boots.level=5;assert.equal(G.arsenalGate(s).cap,10);
});
test('server chest gear uses gacha level rather than highest clear',()=>{
 const save={account:{level:20},chests:{common:1},gacha:{level:2},clearedStages:{world_4_5:true}};
 let i=0;const r=applyGameAction(save,'open_chest',{tier:'common',count:1},{random:()=>0.1,id:()=>String(++i),now:1796160000000});
 const item=r.rewards[0].item;assert.equal(item.gearTier,2);assert.equal(item.setId,'moonveil');
 assert.equal(item.rarity,'Common');assert.equal(item.itemLevel,2);assert.equal(item.arsenalLevel,1);
});

test('Rift Stone inventory mirror is consumed',()=>{
 const s={account:{level:6},stageStars:{world_1_1:1,world_1_2:1,world_1_3:1,world_1_4:1,world_1_5:3}};
 assert.equal(G.claimRiftStone(s,1),true);assert.equal(s.bag.items.gacha_rift_stone_w1,1);
 assert.equal(G.upgradeGacha(s),true);assert.equal(s.bag.items.gacha_rift_stone_w1,undefined);
});
test('all catalog asset files exist',()=>{
 for(const item of G.catalog)assert.ok(readFileSync(item.asset).subarray(8,12).toString()==='WEBP',item.asset);
});
test('set and milestone stat tables compose exactly once',()=>{
 const equipped=Object.fromEntries(G.armor.map(slot=>[slot,G.assign({slot,stats:{}},1)]));
 const save={account:{level:1},equipped,arsenal:{slots:Object.fromEntries(G.slots.map(slot=>[slot,{level:5}]))}};
 const config={setBonuses:{meadowbloom:{2:{stats:{maxHp:10}},4:{stats:{damage:10}}}},milestoneBonuses:{5:{stats:{maxHp:5}}}};
 assert.deepEqual(G.bonusStats(save,config),{maxHp:15,damage:10});
 assert.equal(G.power(save,{}, {},config),165);
});
test('XP budget reaches next world entry level',()=>{
 const xp=l=>Math.round(120+55*Math.pow(l,1.5));
 for(let w=1;w<=6;w++){let expected=0;for(let l=G.levels[w];l<G.levels[w+1];l++)expected+=xp(l);
 assert.equal([1,2,3,4,5].reduce((a,c)=>a+G.stageXp(w,c,xp),0),expected);}
});
