import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync('src/cherrift_app.js', 'utf8');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'production method anchors must exist');
  return source.slice(a,b);
}
function fixture() {
  const timers=[], events=[];
  const UI={showLevelUp(){events.push('level')},hideLevelUp(){events.push('hide-level')}};
  const document={body:{classList:{remove(c){events.push('remove:'+c)}}}};
  const window={setTimeout(fn,ms){timers.push({fn,ms});return timers.length},clearTimeout(){}};
  const proto={};
  const oldStageClear=function(){events.push('clear');this.stageState.cleared=true;this.mode='stageclear'};
  const ctx={UI,document,window,proto,oldStageClear,showVictory(){events.push('victory')},hideVictory(){events.push('hide-victory')}};
  vm.createContext(ctx);
  vm.runInContext('class Game {\n'+section('  gainXp(v) {','  skill() {')+'\n};Object.assign(proto,{gainXp:Game.prototype.gainXp,applyUpgrade:Game.prototype.applyUpgrade});',ctx);
  vm.runInContext(section('  proto.stageClear = function stageClearV041e','  const oldQuit = UI.quit'),ctx);
  const game=Object.assign(Object.create(proto),{mode:'playing',stage:{id:'world_1_1',goalKills:10},stageState:{cleared:false},kills:9,player:{xp:17,xpNext:18,level:1},enemies:[{}],bullets:[{}],effects:[{}]});
  return {game,timers,events};
}
test('ordinary level-up and claim remain usable',()=>{
 const {game,events}=fixture();game.gainXp(1);assert.equal(game.mode,'level');assert.deepEqual(events,['level']);
 game.applyUpgrade({apply:p=>p.upgraded=true});assert.equal(game.mode,'playing');assert.equal(game.player.upgraded,true);
});
test('final kill and XP in the same frame preserve level without opening skill selection',()=>{
 const {game,events,timers}=fixture();game.kills=10;game.gainXp(1);
 assert.equal(game.player.level,2);assert.equal(game.mode,'playing');assert.ok(!events.includes('level'));
 game.stageClear();assert.equal(game.mode,'stageclear');assert.equal(timers[0].ms,3500);timers[0].fn();assert.equal(game.stageState.cleared,true);
});
test('XP during victory and stale claim cannot reopen combat; clear runs once',()=>{
 const {game,events,timers}=fixture();game.gainXp(1);game.stageClear();game.stageClear();
 game.gainXp(game.player.xpNext);assert.equal(game.player.level,3);
 game.applyUpgrade({apply(){assert.fail('stale claim applied')}});assert.equal(game.mode,'stageclear');
 assert.equal(timers.length,1);timers[0].fn();timers[0].fn();assert.equal(events.filter(x=>x==='clear').length,1);
 assert.equal(events.filter(x=>x==='level').length,1);assert.ok(events.includes('hide-level'));assert.equal(game.stageState.cleared,true);
});
test('old victory timer cannot complete a restarted run of the same chapter',()=>{
 const {game,timers,events}=fixture();game.stageClear();game.stageState={cleared:false};game.mode='playing';game.kills=0;timers[0].fn();
 assert.equal(game.mode,'playing');assert.equal(game.stageState.cleared,false);assert.ok(!events.includes('clear'));
});
test('training and regular nonfinal XP still open the picker',()=>{
 const {game,events}=fixture();game.stage={id:'training_test',training:true,goalKills:Infinity};game.kills=100;game.gainXp(1);assert.equal(game.mode,'level');assert.ok(events.includes('level'));
});
test('late XP after completed chapter is ignored',()=>{
 const {game}=fixture();game.stageClear();game.stageState.cleared=true;const xp=game.player.xp;game.gainXp(1000);assert.equal(game.player.xp,xp);assert.equal(game.mode,'stageclear');
});
