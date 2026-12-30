const assert=require("node:assert/strict");
const test=require("node:test");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),C=require("./night-flow");
const M=require("./night-motion"),Replay=require("./night-replay");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

test("seven live transformations use all 112 registered drawings and start with the correct form",()=>{
  const seen=new Set();
  for(let i=0;i<R.forms.length;i++){
    const slot=R.first+i,id=R.hero(slot),g=R.create(slot,8,4),p=g.players[0];
    assert.equal(R.nextForm(slot),R.first+(i+1)%R.forms.length);
    assert.equal(R.nextForm(id),slot);
    assert.equal(C.phase(g,p,0),undefined);
    const sequence=[],key="morph"+id;
    for(let t=0;t<780;t++){
      F.step(g,t<R.duration(slot)?R.commands(g,slot):[0,0]);
      const frame=C.change(g,p,0,images);
      if(!frame)continue;
      const [sheet,n,h]=frame;
      assert.equal(sheet,key);
      assert.ok(atlas[key][n]&&h>0&&h<350);
      if(id===12&&t>40)assert.ok(h<=105);
      if(sequence.at(-1)!==n)sequence.push(n);
      seen.add(key+"/"+n);
    }
    assert.deepEqual(sequence.slice(0,8),[0,1,2,3,4,5,6,7],key);
    assert.equal(C.phase(g,p,0)?.id,id===12?12:undefined);
  }
  assert.equal(seen.size,112);
});

test("form handoffs never replace guard, assist or hit poses, and playback agrees on every entry",()=>{
  for(let slot=R.first;slot<R.first+R.forms.length;slot++){
    const g=R.create(slot,0,1),p=g.players[0],tape=Replay.record(g);
    for(let t=0;t<70;t++){
      const cmd=R.commands(g,slot);
      F.step(g,cmd);Replay.push(tape,g,cmd);
      const frame=C.change(g,p,0,images);
      if(!frame)continue;
      assert.equal(C.change(g,p,0,new Set()),undefined);
      for(const delta of [{guard:true},{assistAge:0},{hp:0},{stun:12}]){
        assert.equal(C.change(g,{...p,...delta},0,images),undefined);
      }
      const replay=Replay.seek(tape,g.tick);
      assert.deepEqual(C.change(replay,replay.players[0],0,images),frame);
    }
  }
});

test("changed fighters register their body attacks at the visible palm, fist or foot",()=>{
  for(const slot of [21,23,24,27]){
    const g=R.create(slot,8,4),p=g.players[0];
    for(let t=0;t<114;t++)F.step(g,R.commands(g,slot));
    const frame=C.change(g,p,0,images);
    const tip=M.contact(g,p,0,frame,atlas[frame[0]][frame[1]]);
    assert.ok(Math.abs(g.players[1].x-tip.x)<24);
    if(p.id===14)assert.ok(tip.y<290);
    if(p.id===4)assert.ok(tip.y>400);
    if(p.id===5)assert.equal(frame[1],10);
    const saved=JSON.stringify(g);
    C.bridge(g,p,0,images);C.change(g,p,0,images);
    assert.equal(JSON.stringify(g),saved);
  }
});

test("movement bridges follow foot travel, respect the contact hold and clear on guard for every fighter",()=>{
  for(let id=0;id<19;id++){
    const g=R.create(id,8,4),p=g.players[0];
    p.anger=0;g.players[1].x=780;
    F.step(g,[514,0]);
    const first=C.bridge(g,p,0,images);
    assert.equal(first[0],"drive"+id);
    g.freeze=2;
    F.step(g,[0,0]);assert.deepEqual(C.bridge(g,p,0,images),first);
    F.step(g,[0,0]);assert.deepEqual(C.bridge(g,p,0,images),first);
    F.step(g,[256,0]);assert.equal(C.bridge(g,p,0,images),undefined);
    const land=new Set();
    F.step(g,[4,0]);
    for(let t=0;t<70;t++){
      F.step(g,[0,0]);
      if(p.landing)land.add(C.bridge(g,p,0,images)?.[1]);
    }
    assert.deepEqual([...land],[11,14,15]);
  }
});

test("the two impact ticks exclude guards, rapid volleys, chained flashes and reduced motion",()=>{
  let minimal=false;
  const lens=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-lens.js"),"utf8")+";NightLens",
    {NightFlow:C,NightStage:{minimal:()=>minimal},NightLab:{settings:{}}});
  const e={kind:"hit",attack:"upper",tick:1,launch:true},g={events:[e],tick:1};
  assert.equal(lens.flash(g),1);
  minimal=true;assert.equal(lens.flash(g),undefined);minimal=false;
  g.tick=2;assert.equal(lens.flash(g),2);
  g.tick=3;assert.equal(lens.flash(g),undefined);
  g.events.push({...e,tick:3});assert.equal(lens.flash(g),undefined);
  for(const delta of [{blocked:true},{rapid:true},{launch:false}])
    assert.equal(lens.flash({events:[{...e,...delta}],tick:1}),undefined);
});
