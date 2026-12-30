const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),D=require("./night-drills");
const M=require("./night-locomotion"),guides=require("./night-guides");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
const frame=(g,i=0)=>M.pose(g,g.players[i],i,images,atlas);
const ids=Array.from(F.names.keys());
const play=(id,j)=>R.create(D.first+j,id===5?8:5,4,id);
function watch(id,j,inspect){
  const g=play(id,j),slot=D.first+j;
  assert.ok(R.caption(slot,0,id).length>5);
  for(let n=0;n<R.duration(slot);n++){
    F.step(g,R.commands(g,slot));
    inspect(g,frame(g),n);
  }
  return g;
}

test("every movement and damage cel is registered, in bounds and actually visited in training",()=>{
  for(const id of ids){
    const used=new Set();
    for(let j=0;j<D.runs.length;j++)watch(id,j,(g,f)=>{
      if(!f)return;
      assert.ok(f.slice(1).every(Number.isFinite));
      assert.ok(f[2]>45&&f[2]<305&&f[3]>.2&&f[3]<.8);
      used.add(f[0]+"/"+f[1]);
    });
    for(const key of ["vault"+id,"recoil"+id]){
      const png=fs.readFileSync(path.join(__dirname,"night-"+key+".png"));
      assert.equal(png[25],6);
      assert.equal(atlas[key].length,16);
      for(const [n,[x,y,w,h]] of atlas[key].entries()){
        assert.ok(x>=0&&y>=0&&w>39&&h>47&&x+w<=png.readUInt32BE(16)&&y+h<=png.readUInt32BE(20),key+n);
        const [centre,scale]=guides[key][n];
        assert.ok(centre>0&&centre<100&&scale>15&&scale<215);
        assert.ok(used.has(key+"/"+n),key+"/"+n);
      }
    }
  }
});

test("forward sprints hand seven wind-ups to the strike sheet before contact on both sides",()=>{
  for(const id of ids)for(const side of [0,1])for(const mask of [16,32,64,128,136,40,1024]){
    const g=play(id,0);
    if(side)g.players.reverse();
    const p=g.players[side];
    if(side)for(const q of g.players){q.x=960-q.x;q.dir*=-1;}
    const input=k=>F.step(g,side?[0,k]:[k,0]);
    for(let i=0;i<15;i++)input(side?513:514);
    assert.ok(p.approach?.distance>0);
    input(mask);
    assert.ok(p.attack,"input "+mask+" id "+id);
    assert.equal(frame(g,side)?.[0],"vault"+id,"run-in "+id+" "+mask);
    while(p.attack&&p.age<F.balance.moves[p.attack][1])input(0);
    assert.equal(frame(g,side),undefined);
  }
});

test("braking can feed a late strike, never a standing attack, linked hit, retreat or reversal",()=>{
  for(const wait of [0,2,6]){
    const g=play(5,0);
    for(let t=0;t<10;t++)F.step(g,[514,0]);
    for(let t=0;t<wait;t++)F.step(g,[0,0]);
    F.step(g,[32,0]);
    assert.equal(!!frame(g),wait<4);
    if(wait<4)assert.ok(frame(g)[1]>=wait);
    const p=g.players[0];
    p.linked=true;
    assert.equal(frame(g),undefined);
    p.linked=false;p.dir=-p.dir;
    assert.equal(frame(g),undefined);
  }
  for(const mask of [0,2,513]){
    const g=play(10,0);
    for(let t=0;t<9;t++)F.step(g,[mask,0]);
    F.step(g,[32,0]);
    assert.equal(frame(g),undefined);
  }
});

test("ground, air and second impulse have different starts and cede immediately to actions",()=>{
  for(const id of ids){
    const land=[],air=[];
    const g=watch(id,2,(g,f,t)=>{
      const p=g.players[0];
      if(p.landing)land.push(f?.[1]);
      if(p.y&&p.takeoff.at===g.clock)air.push(f?.[1]);
      if(p.y&&t===18){
        const copy=structuredClone(g);
        F.step(copy,[16,0]);
        assert.ok(copy.players[0].attack);
        assert.equal(frame(copy),undefined);
      }
    });
    assert.deepEqual(air,id===10?[4,4]:[4,5]);
    assert.equal(land[0],12);
    assert.equal(land.at(-1),15);
    assert.equal(g.players[0].y,0);
  }
});

test("block, flinch, airborne tumble and grounded recovery stay distinct through hit-stop",()=>{
  for(const id of ids){
    for(const j of [3,4,5]){
      let last,clock;
      const seen=new Set();
      const g=watch(id,j,(g,f)=>{
        if(clock===g.clock)assert.deepEqual(f,last);
        clock=g.clock;last=f;
        if(!f)return;
        if(f[0]==="recoil"+id)seen.add(f[1]);
        if(g.freeze)assert.deepEqual(frame(structuredClone(g)),f);
        if(f[1]===12&&f[0]==="recoil"+id)assert.equal(g.players[0].y,0);
      });
      const expected=[[0,1,2,3,4,5,6,7],[14,15],[8,9,10,11,12,13]][j-3];
      assert.deepEqual([...seen],expected);
      if(j===4)assert.equal(g.players[0].hp,play(id,j).players[0].hp);
    }
  }
});

test("exclusive sequences and missing art keep their original fallback",()=>{
  const g=play(5,1);
  F.step(g,[4,0]);
  const p=g.players[0];
  assert.ok(frame(g));
  assert.equal(M.pose(g,p,0,new Set(),atlas),undefined);
  for(const state of [{assistAge:0},{hp:0},{horse:true},{small:true},{big:3},{prayer:1},{roll:2},{captive:true},
    ...["demon","cow","chicken","quad","hide","ice","toast","guardBreak"].map(k=>({effects:{[k]:10}}))]){
    assert.equal(M.pose(g,{...p,...state},0,images,atlas),undefined);
  }
  g.scene={kind:"dance"};
  assert.equal(frame(g),undefined);
});

test("the landing ring stays on the corrected contact point when the opponent blocks the path",()=>{
  const g=play(5,1),p=g.players[0],q=g.players[1];
  p.x=350;q.x=350+50*F.balance.stats.speed;
  F.step(g,[6,0]);
  let predicted;
  for(let n=0;n<65&&!p.touchdown;n++){
    predicted=p.x+p.dx;
    F.step(g,[0,0]);
  }
  assert.ok(p.x<predicted);
  assert.equal(p.touchdown.x,p.x);
  const x=p.x;
  F.step(g,[1,0]);
  assert.notEqual(p.x,x);
  assert.equal(p.touchdown.x,x);
});
