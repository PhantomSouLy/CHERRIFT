import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function fixture(){const window={CHERRIFT_CONFIG:{worldSize:4200}},document={addEventListener(){}};vm.runInNewContext(readFileSync('src/cherrift_rework_maps.js','utf8'),{window,document});return window.CHERRIFT_REWORK_MAPS;}
const flowers=g=>[...g.__reworkMap.chunks.values()].flat();
test('every complete lily sprite stays outside a full-width 900-unit testing lane',()=>{
 const maps=fixture();for(const seed of ['base-walk-check','mobile-preview','diagonal-run','flower-boundaries']){
  const g={stage:{id:'training_test',training:true}};maps[0].build(g,seed);const all=flowers(g);
  assert.ok(all.length>5000,'retain a populated lily field outside the lane');let north=0,south=0;
  for(const o of all){const top=o.y-o.drawH*o.anchor,bottom=o.y+o.drawH*(1-o.anchor);assert.ok(top>450||bottom< -450,`overhanging petals at ${o.x},${o.y}`);if(o.y<0)north++;else south++;}
  assert.ok(north>2000&&south>2000);
 }
});
test('the lane keeps deterministic placement and preserves the dummy and player',()=>{
 const maps=fixture(),dummy={x:150,y:0,hp:Infinity},player={x:0,y:0,skin:'cherry_default'},g={stage:{id:'training_test',training:true},player,trainingDummiesV094:[dummy]};
 maps[0].build(g,'same-run');const first=JSON.stringify(flowers(g).map(o=>[o.x,o.y,o.objectKey]));maps[0].build(g,'same-run');assert.equal(JSON.stringify(flowers(g).map(o=>[o.x,o.y,o.objectKey])),first);
 assert.equal(g.player,player);assert.equal(g.trainingDummiesV094[0],dummy);assert.equal(dummy.hp,Infinity);
});
test('the training-only lane does not remove objects from the other worlds',()=>{
 const maps=fixture();for(const world of [3,4,5,6]){const g={stage:{id:'world-'+world,world}};maps[world].build(g,'other-world');assert.equal(flowers(g).length,0);assert.ok(g.obstacles.some(o=>Math.abs(o.y)<450),'normal objects can still occupy that band');}
});

test('training grove stays outside the lane, with solid feet and passable shrubs',()=>{
  const maps=fixture(),map=maps[0];
  const g={stage:{id:'training_test',training:true},player:{r:18}};
  for(const seed of ['red','amber','gold','breeze']){
    map.build(g,seed);
    const grove=g.obstacles.filter(o=>o.grove);
    assert.ok(grove.some(o=>o.solid)&&grove.some(o=>!o.solid));
    for(const o of grove){
      assert.ok(o.y-o.drawH*o.anchor>450||o.y+o.drawH*(1-o.anchor)<-450);
      assert.equal(map.collides(g,o.x,o.y),o.objectKey.startsWith('tree'));
      if(o.solid) assert.equal(map.collides(g,o.x+o.rx+20,o.y),false);
    }
    const coords=()=>g.obstacles.filter(o=>o.grove).map(o=>[o.x,o.y,o.flip,o.drawW]);
    const baseline=coords();map.build(g,seed);assert.deepEqual(coords(),baseline);
  }
  for(const id of [3,4,5,6]){
    maps[id].build({stage:{id:'world_'+id,world:id}},'unchanged').forEach(o=>assert.ok(!o.grove));
  }
});

test('wind and contact leave trunk and shrub base fixed, with smooth return and reduced motion',()=>{
  const map=fixture()[0];
  const g={stage:{training:true},w:900,h:600,save:{settings:{}},__reworkArt:{world:0,images:new Map()}};
  map.build(g,'branch-test');
  for(const key of ['tree1','tree2','bush1','bush2']){
    const o=g.obstacles.find(v=>v.grove&&v.objectKey===key);
    g.camera={x:o.x,y:o.y};g.t=0;
    g.__reworkArt.images.set(key,{width:320,height:300});
    let draws=[],transforms=[];
    const c={save(){},restore(){},translate(){},scale(){},transform(...args){transforms.push(args)},drawImage(...args){draws.push(args.slice(1))}};
    function step(x,frames){
      g.player={x:o.x+x,y:o.y+4};
      for(let i=0;i<frames;i++){draws=[];transforms=[];g.t+=1/60;map.drawObject(g,c,o)}
    }
    step(-46,90);const base=draws[0],left=transforms;
    assert.ok(o.spring.x>0&&left.length>1);
    step(46,1);assert.ok(o.spring.x>0);
    step(46,90);assert.ok(o.spring.x<0);assert.deepEqual(draws[0],base);
    assert.notDeepEqual(transforms,left);
    step(240,150);assert.equal(o.spring,null);assert.deepEqual(draws[0],base);
    g.save.settings.reducedMotion=true;step(35,2);assert.equal(draws.length,1);assert.equal(transforms.length,0);
    g.save.settings.reducedMotion=false;
  }
});

test('contact separates stems across biomes without moving their roots or the mushroom caps',()=>{
  const window={CHERRIFT_CONFIG:{worldSize:4200}};
  vm.runInNewContext(readFileSync('src/cherrift_rework_maps.js','utf8'),{window,document:{addEventListener(){}}});
  const draw=window.CHERRIFT_VEGETATION.draw;
  const g={t:0,player:{x:0,y:0}},im={width:200,height:200};
  let draws=[];
  const c={save(){},restore(){},translate(){},transform(){},drawImage(...args){draws.push(args.slice(1))}};
  for(const [worldId,objectKey,variant,split] of [
    [0,'lilyClump2',null,156],[1,'flower1','pink',130],[1,'bush3',null,128],
    [2,'mushroom','prop1',95],[2,'flower1','prop1',95],[2,'grass','prop3',128],
    [3,'grass1',null,152],[3,'bush1','prop3',152],[4,'bush',null,114],
    [5,'pricklyPear',null,46],[6,'deadBush',null,114]
  ]){
    const o={worldId,objectKey,flower:worldId===0,x:0,y:0,anchor:.85,drawW:150,drawH:95};
    function step(x,frames){
      g.player.x=x;
      for(let i=0;i<frames;i++){
        draws=[];g.t+=1/60;
        assert.equal(draw(g,c,o,im,variant),true,objectKey);
      }
    }
    step(0,60);
    const base=draws[0];
    assert.equal(base[1],split,objectKey);
    assert.ok(o.tips[0].spring.x<0 && o.tips.at(-1).spring.x>0,objectKey);
    step(300,1);
    assert.equal(draws.length,1+3*o.tips.length,'keep curved stems during release');
    assert.deepEqual(draws[0],base);
    step(300,150);
    assert.ok(o.tips.every(tip=>!tip.spring));
    assert.deepEqual(draws[0],base);
  }
  for(const objectKey of ['mushroom','mushroomRock','rock1','log','stump','crystal']){
    draws=[];
    assert.equal(draw(g,c,{worldId:1,objectKey},im,null),false);
    assert.equal(draws.length,0);
  }
});

test('live mobs bend plants across cell boundaries and release them independently of Cherry',()=>{
  const map=fixture()[0],im={width:200,height:200};
  const mob={x:-181,y:-1,hp:20};
  const g={t:0,player:{x:400,y:400},enemies:[mob],w:900,h:600,camera:{x:-150,y:0},
    __reworkArt:{world:0,images:new Map([['bush1',im],['tree1',im],['lilyClump2',im]])}};
  const c={save(){},restore(){},translate(){},scale(){},transform(){},drawImage(){}};
  const plants=['bush1','tree1','lilyClump2'].map(objectKey=>({
    objectKey,worldId:0,reworkMap:true,grove:objectKey!=='lilyClump2',flower:objectKey==='lilyClump2',
    drawW:140,drawH:95,anchor:.85,x:-150,y:0
  }));
  function step(frames){
    for(let i=0;i<frames;i++){g.t+=1/60;for(const o of plants)map.drawObject(g,c,o);}
  }
  step(60);
  for(const o of plants)assert.ok(o.spring.x>0,o.objectKey);
  mob.x=-119;step(1);
  for(const o of plants)assert.ok(o.spring.x>0,'gradual reversal');
  step(60);
  for(const o of plants)assert.ok(o.spring.x<0);
  mob.dead=true;
  g.enemies.push({x:-125,y:0,hp:0},{x:-125,y:0,isTrainingDummyV094:true});
  step(180);
  for(const o of plants){
    assert.equal(o.spring,null);
    assert.ok(!o.tips?.some(t=>t.spring));
  }
  const bush=plants[0];
  g.enemies=[{x:-181,y:0,hp:20}];g.player={x:-119,y:0};
  step(90);
  assert.ok(Math.abs(bush.spring.x)<.001,'opposite forces balance');
  assert.ok(bush.tips[0].spring.x<0 && bush.tips.at(-1).spring.x>0);
  g.player.x=400;step(90);
  const single=bush.spring.x;
  g.enemies=Array.from({length:40},()=>({x:-181,y:0,hp:20}));
  step(90);assert.ok(Math.abs(bush.spring.x-single)<.001,'no crowd amplification');
  g.enemies.length=0;step(180);
  assert.equal(bush.spring,null);
});
