const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const F=require("./fight"),M=require("./night-motion");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
function duel(id,side=0){
  const g=F.create(side?5:id,side?id:8,4,0,7058);
  g.intro=0;g.players[0].x=110;g.players[1].x=850;
  return g;
}
function drawing(g,i=0){
  const p=g.players[i],frame=M.pose(g,p,i,images);
  assert.ok(frame,"unhandled "+p.id+" "+p.attack+" "+p.age);
  const [k,n,h,pivot]=frame;
  assert.ok(atlas[k]?.[n],k+" "+n);
  assert.ok(h>0&&h<=360&&pivot>0&&pivot<1);
  return frame;
}
test("each fighter has a distinct four-pose rhythm and six sprint cels in both directions",()=>{
  const rhythms=new Set();
  for(let id=0;id<19;id++){
    const g=duel(id),p=g.players[0],seq=[];
    for(let i=0;i<200;i++){
      p.rest=i;
      const frame=drawing(g);
      assert.equal(frame[0],"pulse"+id);seq.push(frame[1]);
    }
    rhythms.add(seq.join(""));assert.equal(new Set(seq).size,4);
    for(const side of [0,1]){
      const game=duel(id,side),runner=game.players[side],seen=new Set();
      for(let t=0;t<42;t++){
        const x=runner.x,d=runner.runTravel;
        F.step(game,side?[0,513]:[514,0]);
        assert.ok(Math.abs(runner.runTravel-d-Math.abs(runner.x-x))<1e-6);
        const [sheet,n]=drawing(game,side);
        assert.equal(sheet,"pulse"+id);seen.add(n);
      }
      assert.deepEqual([...seen].sort(),[4,5,6,7,8,9]);
      F.step(game,[0,0]);assert.equal(runner.runTravel,0);
    }
  }
  assert.equal(rhythms.size,19);
});
test("run follows held sprint even for slow heavyweights and freezes with contact",()=>{
  const g=duel(10),p=g.players[0];
  F.step(g,[514,0]);assert.ok(p.walk<5&&p.sprint);
  const pose=drawing(g);g.freeze=3;
  for(let j=0;j<3;j++){F.step(g,[0,0]);assert.deepEqual(drawing(g),pose);}
  p.x=F.balance.stats.left;p.dir=-1;p.runTravel=50;
  F.step(g,[513,0]);assert.equal(p.walk,0);assert.equal(p.runTravel,0);
});
test("registered attacks, capture, recoil and assists use each fighter's own drawings",()=>{
  for(let id=0;id<19;id++){
    for(const [attack,n] of Object.entries({jab:11,body:14,upper:6,kick:2,throw:9})){
      const g=duel(id),p=g.players[0];p.attack=attack;p.age=F.moves[attack][1];
      const saved=JSON.stringify(g),frame=drawing(g);
      assert.deepEqual(frame.slice(0,2),[(["jab","body"].includes(attack)?"pulse":"clinch")+id,n]);
      const tip=M.contact(g,p,0,frame,atlas[frame[0]][n]);
      assert.ok(tip.x>p.x&&tip.y>100&&tip.y<470);
      assert.equal(JSON.stringify(g),saved);
      assert.deepEqual(drawing(JSON.parse(saved)),frame);
    }
    const g=duel(id),p=g.players[0];
    for(const [attack,height,time,n] of [["jab",171,0,12],["body",126,0,13],["throw",100,11,14]]){
      p.stun=12;p.reaction={attack,height,at:g.clock-time};
      assert.deepEqual(drawing(g).slice(0,2),["clinch"+id,n]);
    }
    p.stun=0;p.assistAge=p.assistAt=id===16?36:id===17?24:12;
    if([4,9,14].includes(id)){
      assert.deepEqual(drawing(g).slice(0,2),["pulse"+id,14]);
      p.assistAge--;
    }
    assert.deepEqual(drawing(g).slice(0,2),["clinch"+id,15]);
    p.assistAge=p.assistAt;
    p.assistHurt=true;assert.equal(drawing(g)[1],12);
  }
});
test("transformations stay in character, including a complete wind and milk cycle",()=>{
  for(const [id,key,flag] of [[3,"wild3","quad"],[4,"plume4","chicken"],[5,"reel5","demon"],
    [8,"mount8","horse"],[12,"pocket12","small"],[13,"cannon13","cow"],[14,"titan14","big"]]){
    const g=duel(id),p=g.players[0];
    if(["small","horse","big"].includes(flag))p[flag]=1;
    else p.effects[flag]=F.balance.duration[flag];
    const seen=new Set();
    for(let j=0;j<96;j++){
      p.rest=j;if(flag==="cow")p.effects.cow=F.balance.duration.cow-j;
      const [k,n]=drawing(g);assert.equal(k,key);seen.add(n);
    }
    assert.ok(seen.size>=(id===13?12:4),key);
  }
  const guest=duel(10).players[0],seen=new Set();
  for(let t=0;t<F.balance.duration.summon;t++){
    guest.effects.summon=F.balance.duration.summon-t;
    const [set,n]=M.visitor(guest,t%F.balance.stats.windEvery);
    assert.ok(atlas[set][n]);seen.add(n);
    if(t===30)assert.equal(n,12);
  }
  assert.equal(seen.size,16);
});
test("active art does not override the dance, toast, stretch, charged slap or linked launcher",()=>{
  for(const [id,delta] of [[6,{spin:8}],[5,{effects:{toast:30}}],[1,{stretch:20,attack:"jab"}],
    [5,{linked:true,attack:"upper"}],[8,{linked:true,attack:"kick"}]]){
    const g=duel(id),p=Object.assign(g.players[0],delta);
    assert.equal(M.pose(g,p,0,images),undefined);
  }
  const g=duel(7),[p,q]=g.players;q.x=p.x+105;p.anger=5;
  for(let t=0;t<6;t++)F.step(g,[t?0:16,0]);
  assert.equal(p.anger,0);assert.equal(q.hp,88);
  assert.equal(M.pose(g,p,0,images),undefined);
});
