import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {parse} from 'css-tree';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
test('PC Cherry Crystal adapters use registered quality assets and desktop scope',()=>{
 const css=read('assets/cherrift_cherry_crystal.css');
 const marker='@media (min-width:821px) {';
 const index=css.lastIndexOf(marker);assert(index>=0);
 const block=css.slice(index);parse(block,{onParseError:error=>{throw error;}});
 const assets=JSON.parse(read('assets/ui/cherry-crystal/manifest.json'));
 for(const name of new Set([...block.matchAll(/var\\(--cc-([\\w-]+)\\)/g)].map(m=>m[1]))){
  const key=assets.aliases?.[name]||name;
  assert(assets.assets[key], 'unknown asset '+name);
  for(const tier of ['low','medium','high'])assert(existsSync(new URL(assets.assets[key].files[tier].path,root)),key+' '+tier);
 }
 for(const route of ['#crystalDesktopMenu','#skins','#gear','#gachaChestOnlyV12','#playerUpgrade','#settings','#mailBugfixV0941','#libraryV0551','#chests','#dailyQuests','#weeklyV082','#achievements','#loginRewards','#socialV082','.wg-action','.cp-navigation','.event-hub','.modal-card','::-webkit-scrollbar','input[type=range]'])assert(block.includes(route),route+' adapter missing');
 assert(block.includes(':not(.android-lobby-device)'));
 assert(!block.includes('MutationObserver'));
});
