const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),Tempo=require("./night-tempo");
const Spot=require("./night-spotlight"),Shift=require("./night-shift");
const Motion=require("./night-motion"),Cels=require("./night-cels"),Grip=require("./night-grip");
const Move=require("./night-locomotion"),Timing=require("./night-timing"),Forms=require("./night-forms");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

function frames(g,i){
  const p=g.players[i],held=Grip.pose(g,p,i,images,atlas)||Move.pose(g,p,i,images,atlas);
  const cel=held||Timing.sample(g,p,Spot.pose(g,p,i,images)||Cels.pose(g,p,i,images,atlas)||Motion.pose(g,p,i,images),images,atlas);
  const next=Tempo.sample(g,p,i,cel,images,atlas);
  if(cel?.[6]||p.guard||p.captive||!p.hp||g.end||g.scene)assert.equal(next,cel);
  if(next){
    const [set,n,h,x,y,dx]=next;
    assert.ok(atlas[set]?.[n]&&[h,x,y,dx].every(Number.isFinite),[p.id,set,n,h,x,y,dx].join("/"));
    assert.ok(h>0&&x>0&&x<1);
  }
  return next;
}

function track(id,form){
  const key=(form?"stitch":"tempo")+id,used=new Set();
  function play(g,input,ticks){
    let last,clock;
    for(let n=0;n<ticks;n++){
      F.step(g,input(n));
      const f=frames(g,0);
      if(f?.[0]===key)used.add(f[1]);
      if(clock===g.clock&&last?.[0]===key&&f&&!!Forms.profile(g.players[0])===form)assert.deepEqual(f,last);
      last=f;clock=g.clock;
    }
  }
  const first=R.exchange(R.first+R.forms.indexOf(id));
  for(const n of form?[first,R.exchange(first)]:[42,43,44,45,48,49,50,51,52,53,28,29,30,31,32,33,34]){
    const g=R.create(n,0,4,id);
    play(g,()=>R.commands(g,n),R.duration(n));
  }
  for(const key of form?[1024,48,2560,1536,576]:[0,16,32,64,40,128,136,514]){
    const g=F.create(id,0,4,0,1234),p=g.players[0];
    g.intro=0;g.power[0]=300;p.x=190;g.players[1].x=key===514?824:289;
    if(form){
      if(id===8)p.horse=20;
      else if(id===12)p.small=true;
      else if(id===14)p.big=400;
      else p.effects[({3:"quad",4:"chicken",5:"demon",13:"cow"})[id]]=110;
    }
    play(g,t=>[t===0||key===514&&t<44?key:0,0],82);
  }
  return Array.from({length:16},(_,i)=>i).filter(i=>!used.has(i));
}
test("every additional fighter and form cel can be reached with ordinary inputs",()=>{
  const missing={};
  for(const id of F.names.keys())for(const form of R.forms.includes(id)?[false,true]:[false]){
    const gaps=track(id,form);
    if(gaps.length)missing[(form?"stitch":"tempo")+id]=gaps;
  }
  assert.deepEqual(missing,{});
});

test("each assist keeps its own windup and contact, including delayed shots",()=>{
  for(const id of F.names.keys()){
    const g=F.create(id,0,4),p=g.players[0];
    const t=p.assistAt=Shift.timing(id).active,poses=new Set();
    for(let age=0;age<=t+16;age++){
      p.assistAge=age;
      const frame=frames(g,0);
      if(age>=t&&age<t+8)assert.deepEqual(frame.slice(0,2),["star"+id,10]);
      if(frame[0]==="tempo"+id)poses.add(frame[1]);
    }
    assert.ok(poses.size>=3,id+" assist");
    p.assistHurt=true;
    assert.notEqual(frames(g,0)[0],"tempo"+id);
  }
});
