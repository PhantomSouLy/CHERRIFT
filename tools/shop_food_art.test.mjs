import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../src/cherrift_app.js',import.meta.url),'utf8');
const scope=vm.createContext({});
vm.runInContext(app.slice(app.indexOf('const FOOD_CATALOG ='),app.indexOf('const EFFECT_LABELS ='))+'\nglobalThis.food=FOOD_CATALOG;',scope);
const server=JSON.parse(fs.readFileSync(new URL('../supabase/functions/_shared/game_catalog.json',import.meta.url),'utf8')).food;
test('all ten shop foods use the new distinct WebP artwork in all quality tiers',()=>{
 assert.equal(Object.keys(scope.food).length,10);
 assert.equal(new Set(Object.values(scope.food).map(x=>x.asset)).size,10);
 for(const [id,food] of Object.entries(scope.food)){
  assert.match(food.asset,/^assets\/ui\/shop-food\/medium\/[a-z-]+\.webp$/);
  assert.equal(server[id].asset,food.asset);
  for(const tier of ['low','medium','high']){
   const path=food.asset.replace('/medium/','/'+tier+'/');
   const data=fs.readFileSync(new URL('../'+path,import.meta.url));
   assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');
  }
 }
 assert.equal(scope.food.warrior_steak.name,'Warrior Steak');
 assert.ok(!app.includes('catalog.warrior_steak.name = "Support Drink"'));
 assert.ok(app.includes('warrior_steak: ITEM_ASSETS.buffs.warriorSteak'));
});
