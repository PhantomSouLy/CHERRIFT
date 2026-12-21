import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const root=new URL('../',import.meta.url);
const source=readFileSync(new URL('src/cherrift_world1.js',root),'utf8');
function fixture() {
  const dom=new JSDOM('<body></body>',{runScripts:'outside-only'}),w=dom.window,requests=[];
  const calls=[];
  const gradient={addColorStop:(...a)=>calls.push(['stop',...a])};
  const context=new Proxy({createPattern:()=>({setTransform:matrix=>calls.push(['patternScale',matrix.a])}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
    {get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args]),set:(o,k,v)=>(o[k]=v,true)});
  w.HTMLCanvasElement.prototype.getContext=()=>context;
  w.DOMMatrix=class{scale(value){this.value=value;return this;}};
  w.Image=class{constructor(){this.width=384;this.height=384;}set src(v){this._src=v;requests.push(v);queueMicrotask(()=>this.onload?.());}get src(){return this._src;}decode(){return Promise.resolve();}};
  w.matchMedia=query=>({matches:false,media:query});
  w.CHERRIFT_CONFIG={worldSize:4200};w.eval(source);
  const game={stage:{id:'world_1_1',world:1},save:{settings:{effectQuality:'high'}},player:{x:0,y:0,r:18},
    w:1280,h:720,zoom:1.14,camera:{x:0,y:0},enemies:[],pickups:[],effects:[],bullets:[],resize(){},
    drawObstacle(c,o){w.CHERRIFT_WORLD1.drawObject(this,c,o);},drawObj(c,o){if(o.meadow)this.drawObstacle(c,o);}};
  w.UI={game};return{dom,w,api:w.CHERRIFT_WORLD1,game,requests,calls,context};
}
test('all meadow tiers load only compact spring assets and use native-size trail tiles',async()=>{
 const f=fixture();try{
  const keys=['turf','trail','sakura','pink','white','gold'];
  for(const tier of ['low','medium','high']){
   const art=await f.api.load(tier);
   for(const key of keys){
    const path='assets/map/world1/meadow/spring/classic/'+key+'.webp';
    assert.equal(art.images.get(key).src,path);
    assert(existsSync(new URL(path,root)));
   }
  }
  assert.equal(f.requests.filter(url=>url.includes('/spring/')).length,18);
  await f.api.prepare(f.game);
  f.api.build(f.game,'compact');
  f.game.dpr=1.5;
  f.api.drawGround(f.game,f.context);
  const tiles=f.game.__meadow.spring.tiles;
  assert(tiles.size>0);
  for(const tile of tiles.values())assert.equal(tile.width,128);
 }finally{f.dom.window.close();}
});
test('spring scales only after sustained lag and recovers without moving the world',()=>{
 const f=fixture();try{
  const {game,api}=f;
  game.canvas=f.w.document.createElement('canvas');game.ctx=f.context;
  api.build(game,'slow');api.applyResolution(game);
  const objects=game.obstacles;
  let now=0;
  const tick=ms=>api.adaptResolution(game,now+=ms,1000/60);
  tick(16);tick(900);tick(100);
  assert.equal(game.dpr,1);
  for(let i=0;i<20;i++)tick(100);
  assert.equal(game.canvas.width,960);
  for(let i=0;i<1200;i++)tick(1000/60);
  assert.equal(game.canvas.width,1280);
  assert.equal(game.obstacles,objects);
  assert.equal(game.w,1280);
 }finally{f.dom.window.close();}
});
test('every export and splash exists; source and all tiers share canonical silhouettes',()=>{
 const f=fixture();try{
  for(const tier of ['low','medium','high'])for(const name of ['ground',...Object.keys(f.api.spec.objects)])assert(existsSync(new URL(`assets/map/world1/meadow/${tier}/${name}.webp`,root)));
  assert(existsSync(new URL(f.api.splash,root)));
  const dimensions=JSON.parse(readFileSync(new URL('assets/map/world1/meadow/dimensions.json',root)));
  for(const[key,s]of Object.entries(f.api.spec.objects))assert(Math.abs(s.w/s.h-dimensions[key].width/dimensions[key].height)<.03,key);
 }finally{f.dom.window.close();}
});
test('same seed rebuilds exactly; different runs change layout; tiers do not move obstacles',()=>{
 const f=fixture();try{
  const snapshot=seed=>{f.api.build(f.game,seed);return JSON.stringify(f.game.obstacles);};
  const baseline=snapshot('run-a');assert.equal(snapshot('run-a'),baseline);assert.notEqual(snapshot('run-b'),baseline);
  for(const tier of ['low','medium','high']){f.game.save.settings.effectQuality=tier;assert.equal(snapshot('run-a'),baseline);}
 }finally{f.dom.window.close();}
});
test('100 generated runs keep spawn and crossing lanes clear, with separated solids and exterior scenery',()=>{
 const f=fixture();try{
  for(let seed=0;seed<100;seed++){
   f.api.build(f.game,seed);const solids=f.game.__cherriftCleanSolidObjects;
   assert.equal(solids.length,59);
   for(const o of solids){assert(Math.hypot(o.x,o.y)>=340);assert(!f.api.lane(o.x,o.y));assert(Math.abs(o.x)<f.api.boundary());}
   for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++)assert(Math.hypot(solids[i].x-solids[j].x,solids[i].y-solids[j].y)>solids[i].r+solids[j].r+45);
   assert(f.game.obstacles.filter(o=>o.exterior).length>=96 && f.game.obstacles.filter(o=>o.exterior).length<=104);assert(f.game.obstacles.filter(o=>o.exterior).every(o=>!o.solid));
   // Grid flood fill checks that all sampled traversable interior space connects.
   const step=70,b=f.api.boundary()-80,n=Math.floor(b*2/step)+1,open=new Set();
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!f.api.collides(f.game,-b+x*step,-b+y*step))open.add(y*n+x);
   const seen=new Set(),queue=[...open].slice(0,1);if(queue.length)seen.add(queue[0]);
   for(let k=0;k<queue.length;k++){const id=queue[k],x=id%n,y=Math.floor(id/n);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,next=ny*n+nx;if(nx>=0&&ny>=0&&nx<n&&ny<n&&open.has(next)&&!seen.has(next)){seen.add(next);queue.push(next);}}}
   assert.equal(seen.size,open.size,`connected run ${seed}`);
  }
 }finally{f.dom.window.close();}
});
test('collision uses explicit trunk/rock footprints and ignores decoration and exterior props',()=>{
 const f=fixture();try{
  f.api.build(f.game,'collision');
  const rock=f.game.__cherriftCleanSolidObjects.find(o=>o.objectKey==='rock1');
  assert(f.api.collides(f.game,rock.x,rock.y));assert(!f.api.collides(f.game,0,0));
  const tree=f.game.__cherriftCleanSolidObjects.find(o=>o.objectKey==='tree1');assert(!f.api.collides(f.game,tree.x,tree.y-tree.drawH*.7));
  assert(f.game.obstacles.filter(o=>o.objectKey.startsWith('flower')).every(o=>!o.solid));
 }finally{f.dom.window.close();}
});
test('quality switches load actual tier URLs without rebuilding the run',async()=>{
 const f=fixture();try{
  f.api.build(f.game,'quality');const obstacles=f.game.obstacles;
  await f.api.selectArt(f.game);assert.equal(f.game.__meadowArt.tier,'high');
  f.game.save.settings.effectQuality='low';await f.api.selectArt(f.game);
  assert.equal(f.game.__meadowArt.tier,'low');assert.equal(f.game.obstacles,obstacles);
  assert.equal(f.requests.filter(x=>x.includes('/low/')).length,17);
  assert(f.game.__cherriftCleanSolidObjects.every(o=>f.api.shouldDraw(f.game,o)));
  assert(f.game.obstacles.some(o=>!o.exterior&&!o.solid&&!f.api.shouldDraw(f.game,o)));
 }finally{f.dom.window.close();}
});
test('late tier load cannot overwrite a newer selection',async()=>{
 const f=fixture();try{
  const a=f.api.selectArt(f.game);f.game.save.settings.effectQuality='low';const b=f.api.selectArt(f.game);
  await Promise.all([a,b]);assert.equal(f.game.__meadowArt.tier,'low');
 }finally{f.dom.window.close();}
});
test('starting World1 after another world prepares images before its stage changes',async()=>{
 const f=fixture();try{f.game.stage={world:2};await f.api.prepare(f.game);assert.equal(f.game.__meadowArt.tier,'high');assert(f.game.__meadowSeed);}finally{f.dom.window.close();}
});
test('grass tiles keep world scale, reuse the trail across frames and retain the dark edge',async()=>{
 const f=fixture();try{
  await f.api.prepare(f.game);f.api.build(f.game,'render');f.api.drawWorld(f.game,f.context);
  const turf=f.game.__meadowArt.images.get('turf');
  assert(f.calls.some(x=>x[0]==='drawImage'&&x[1]===turf&&x[4]===1024&&x[5]===1024));
  assert(f.calls.some(x=>x[0]==='stop'&&x[2]==='rgba(8,18,18,.76)'));
  f.calls.length=0;
  f.api.drawWorld(f.game,f.context);
  assert(!f.calls.some(x=>x[0]==='drawImage'&&(x[1]===turf||x[1]===f.game.__meadowArt.images.get('trail'))));
  assert(f.calls.some(x=>x[0]==='drawImage'&&x[1].width===514));
  for(let i=0;i<30;i++){
   f.game.camera.x=i*225-3000;
   f.api.drawGround(f.game,f.context);
  }
  assert(f.game.__meadow.spring.floor.size<=24);
 }finally{f.dom.window.close();}
});
test('foliage attaches after the canonical runtime and transforms the final renderer',()=>{
 const f=fixture();try{
  class Game {update(){}drawObstacle(){f.calls.push(['old']);}}
  f.w.CherriftGame=Game;f.w.matchMedia=()=>({matches:false});
  f.w.eval(readFileSync(new URL('src/cherrift_foliage.js',root),'utf8'));
  Game.prototype.drawObstacle=()=>f.calls.push(['final']);
  f.w.dispatchEvent(new f.w.Event('cherrift:runtime-ready'));
  const game=new Game();Object.assign(game,f.game,{mode:'playing',t:0,obstacles:[{x:0,y:0,drawW:70,drawH:60,anchor:.83,assetKey:'bush',kind:'bush',solid:false}],player:{x:-100,y:0,r:18}});
  delete game.drawObstacle; // Exercise the prototype hook, not the preview fixture's own method.
  game.update(.1);game.t=.1;game.player.x=0;game.update(.1);game.t=.15;game.drawObstacle(f.context,game.obstacles[0]);
  assert(f.calls.some(x=>x[0]==='rotate'));assert(f.calls.some(x=>x[0]==='final'));assert(!f.calls.some(x=>x[0]==='old'));
 }finally{f.dom.window.close();}
});

 test('World1 releases cached textures without changing tier selection',async()=>{
 const f=fixture();try{
 const first=await f.api.load('high');assert.equal(await f.api.load('high'),first);
 f.api.releaseCache();const fresh=await f.api.load('high');assert.notEqual(first,fresh);
 await f.api.prepare(f.game);assert.equal(f.game.__meadowArt.tier,'high');
 }finally{f.dom.window.close();}
});

test('chapter density increases while keeping earlier obstacles in place and respecting reduced motion',()=>{
 const f=fixture();try{
  const counts=[],expected=[59,76,101,126,141];let previous=[];
  for(let chapter=1;chapter<=5;chapter++){
   f.game.stage.id='world_1_'+chapter;f.api.build(f.game,'chapter-density');
   const solids=f.game.__cherriftCleanSolidObjects;counts.push(solids.length);
   const keys=new Set(solids.map(o=>JSON.stringify(o)));assert(previous.every(o=>keys.has(JSON.stringify(o))));previous=solids;
  }
  assert.deepEqual(counts,expected);assert.equal(f.game.obstacles.filter(o=>o.exterior).length,240);
  assert(f.api.environmentEnabled(f.game));f.game.save.settings.reducedMotion=true;assert(!f.api.environmentEnabled(f.game));
 }finally{f.dom.window.close();}
});
