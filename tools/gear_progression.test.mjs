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
test('chapter 5 checkpoint is not a clear; actual completion flag is accepted',()=>{
 const s={account:{level:6},stageStars:Object.fromEntries([1,2,3,4,5].map(i=>['world_1_'+i,1]))};
 assert.equal(G.worldUnlocked(s,2),false);
 s.clearedStages={world_1_5:true};assert.equal(G.worldUnlocked(s,2),true);
 assert.equal(G.claimRiftStone(s,1),false);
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

test('XP is independent of checkpoint partition and exactly reaches next world',()=>{
 for(let w=1;w<=6;w++){
  const account={level:G.levels[w],xp:0,totalXp:0};
  for(let i=1;i<=5;i++){const total=G.stageXp(w,i,G.xpCost);
   assert.equal(G.checkpointXp(total,0,1)+G.checkpointXp(total,1,2)+G.checkpointXp(total,2,3),total);
   assert.equal(G.checkpointXp(total,0,2)+G.checkpointXp(total,2,3),total);
   for(let j=1;j<=3;j++)G.awardAccountXp(account,G.checkpointXp(total,j-1,j));
  }
  assert.equal(account.level,G.levels[w+1]);assert.equal(account.xp,0);
 }
});
test('max account level discards overflow and stops XP gain',()=>{
 const a={level:29,xp:G.xpCost(29)-1,totalXp:100000};
 assert.equal(G.awardAccountXp(a,1000).gained,1);
 assert.equal(a.level,30);assert.equal(a.xp,0);assert.equal(a.totalXp,100001);
 assert.equal(G.awardAccountXp(a,1000).gained,0);assert.equal(a.totalXp,100001);
});
test('legacy Rift Stones are granted once, consumed stones are not restored',()=>{
 const s={account:{level:6},stageStars:{world_1_1:1,world_1_2:1,world_1_3:1,world_1_4:1,world_1_5:3}};
 assert.deepEqual(G.backfillRiftStones(s),[1]);assert.deepEqual(G.backfillRiftStones(s),[]);
 assert.equal(G.upgradeGacha(s),true);assert.deepEqual(G.backfillRiftStones(s),[]);
 assert.equal(s.bag.items.gacha_rift_stone_w1,undefined);
});
test('set identity controls stat family and legacy Uncommon converts without losing stats',()=>{
 const item={slot:'Weapon',rarity:'Uncommon',baseStats:{damage:10}};
 G.migrateRarity(item);assert.equal(item.rarity,'Common');assert.deepEqual(item.baseStats,{damage:10});
 assert.equal(G.identity({slot:'Weapon',setId:'ancient_sentinel'},6).statFamily,'Azure');
 assert.equal(G.identity({slot:'Weapon',setId:'runebound_oracle'},6).statFamily,'Violet');
});
test('GM training rights still work, regular account remains locked',()=>{
 const opt={now:1796160000000,random:()=>0.1,id:()=> 'gm-ticket'};
 const gm=applyGameAction({profile:{activeTitle:'gm'},ownedTitles:['gm']},'start_run',{stage_id:'training_test'},opt);
 assert.equal(gm.save.security.online.run.training,true);
 assert.throws(()=>applyGameAction({},'start_run',{stage_id:'training_test'},opt),/stage_locked/);
 const bypass=applyGameAction({profile:{activeTitle:'head_gm'},ownedTitles:['head_gm']},'start_run',{stage_id:'world_6_5'},opt);
 assert.equal(bypass.save.security.online.run.stageId,'world_6_5');
});
