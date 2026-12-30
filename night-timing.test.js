const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),C=require("./night-cels"),Art=require("./night-spotlight");
const T=require("./night-timing"),Cinema=require("./night-cinema"),guides=require("./night-guides");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
function png(key){
  const bytes=fs.readFileSync(path.join(__dirname,"night-"+key+".png"));
  return [bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[25]];
}
test("every new movement sheet has 16 complete cells and torso guides",()=>{
  for(let id=0;id<19;id++){
    const key="turn"+id,[w,h,alpha]=png(key);
    assert.equal(alpha,6);
    assert.equal(atlas[key].length,16);
    assert.equal(new Set(atlas[key].map(r=>r.toString())).size,16);
    for(const [x,y,a,b] of atlas[key])assert.ok(x>=0&&y>=0&&a>50&&b>89&&x+a<=w&&y+b<=h,key);
    for(const k of ["brave","star","turn","chain"]){
      assert.equal(guides[k+id].length,16);
      for(const [x,s] of guides[k+id])assert.ok(x>0&&x<100&&s>0&&s<230,k+id);
    }
  }
});
test("all four close-ups play in order in the shortest shot and the complete scenes",()=>{
  assert.equal(Cinema.index(8,true),19);
  assert.equal(Cinema.index(14,true),20);
  assert.equal(Cinema.films.length,21);
  for(let k=0;k<21;k++){
    assert.ok(guides.cinema.includes(k));
    const [w,h]=png("cinema"+k);
    assert.ok(w>=960&&h>=900);
    for(const d of [18,20,24,28,30,36]){
      const seen=new Set(),release=[];
      for(let t=0;t<d;t++){
        const frame=Cinema.shot(k,t,d);
        assert.ok(frame.u>=0&&frame.u<=1);
        seen.add(frame.n);
        if(frame.burst===0)release.push(frame.n);
      }
      assert.deepEqual([...seen],[0,1,2,3]);
      assert.deepEqual(release,[3]);
    }
  }
});
function measure(id,slot,reverse=false,miss=false){
  const g=R.create(slot,id===5?8:5,4,id),p=g.players[0];
  if(miss){p.x=84;g.players[1].x=870;}
  if(reverse)for(const player of g.players){player.x=960-player.x;player.dir*=-1;}
  const poses=[],original=[],extras=new Set(),hits=[];
  let hold;
  for(let i=0;i<R.duration(slot);i++){
    F.step(g,R.commands(g,slot));
    const f=Art.pose(g,p,0,images)||C.pose(g,p,0,images,atlas);
    if(!f)continue;
    const frame=T.sample(g,p,f,images,atlas);
    const [key,n,h,pivot,lift,dx]=frame;
    assert.ok(atlas[key]?.[n]&&h>55&&h<345&&Number.isFinite(dx+lift)&&pivot>0&&pivot<1);
    if(hold?.clock===g.clock)assert.deepEqual(frame,hold.frame);
    hold={clock:g.clock,frame};
    const originalKey=f[0]+"/"+f[1],name=key+"/"+n;
    if(poses.at(-1)!==name)poses.push(name);
    if(original.at(-1)!==originalKey)original.push(originalKey);
    if(key==="turn"+id)extras.add(n);
    const hit=g.events.find(e=>e.tick===g.tick&&e.kind==="hit"&&e.owner===0);
    if(hit){
      if(slot<32)assert.ok(frame[6],id+" "+slot+" "+hit.attack);
      hits.push([hit.attack,name]);
    }
  }
  return {poses,original,extras,hits};
}
test("new handovers add distinct poses without moving or losing a contact, both directions",()=>{
  for(let id=0;id<19;id++){
    const set=new Set();
    for(const slot of [28,29,30,31,40,41]){
      const {poses,original,extras,hits}=measure(id,slot);
      const note=[id,slot,poses.length,original.length].join("/");
      assert.ok(poses.length>original.length,note);
      assert.equal(hits.length,slot>=40?8:slot===31?6:4,note);
      if(slot>=40){
        assert.deepEqual(hits.slice(-3).map(h=>h[0]),["airLight","airMedium","spike"]);
        assert.equal(new Set(hits.slice(-3).map(h=>h[1])).size,3);
      }
      const mirror=measure(id,slot,true);
      assert.deepEqual(mirror.hits,hits,note);
      for(const n of extras)set.add(n);
    }
    const empty=measure(id,31,false,true);
    assert.equal(empty.hits.length,0);
    assert.ok(empty.extras.size>=5);
    for(const n of [0,1,2,3,4,5,6,12,13,14,15])assert.ok(set.has(n),id+" "+n);
  }
});
test("missing art uses the original frame and a paused or replayed tick needs no render history",()=>{
  const g=R.create(40,8,4,5);
  for(let t=0;t<142;t++){
    F.step(g,R.commands(g,40));
    const p=g.players[0],f=Art.pose(g,p,0,images)||C.pose(g,p,0,images,atlas);
    if(!f)continue;
    const copy=structuredClone(g);
    assert.equal(T.sample(g,p,f,new Set()),f);
    const first=T.sample(g,p,f,images,atlas);
    assert.deepEqual(T.sample(copy,copy.players[0],f,images,atlas),first);
    assert.deepEqual(g,copy);
  }
});

test("the last active tick still draws the striking limb for a late opponent",()=>{
  for(const id of [1,5,6,8,13,17])for(const action of ["jab","kick","upper","body"]){
    const g=R.create(28,8,4,id),p=g.players[0],t=F.balance.motion(action).last;
    Object.assign(p,{attack:action,age:t,strikeBeat:1,stringId:p.attackId,contact:{age:t,outcome:"clean"}});
    const frame=C.pose(g,p,0,images,atlas);
    assert.ok(T.sample(g,p,frame,images,atlas)?.[6],id+" "+action);
  }
});
