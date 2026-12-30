const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),Tape=require("./night-replay");
const Art=require("./night-grip"),pins=require("./night-guides");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
const air=[[16,"airLight","airMedium","spike"],[32,"airDrive","airKnee","airCrash"]];

function mix(id,seat,via,mask,legacy=false,interrupt=0){
  const g=F.create(...(seat?[8,id]:[id,8]),4,0,77);
  g.intro=0;g.power[seat]=300;
  if(legacy)delete g.mixAir;
  const [p,q]=[g.players[seat],g.players[1-seat]];
  g.players[0].x=seat?66:402;g.players[1].x=g.players[0].x+103;
  const hit=[],tape=Tape.record(g),expected=["throw",via===1536?"vanish":"rush"];
  const input=[1024,via];
  for(let j=0;j<3;j++){
    const step=air[(mask>>j)&1];
    input.push(step[0]);expected.push(step[j+1]);
  }
  if(mask&4){input.push(32);expected.push("groundSmash");}
  let follow=-1,frames=0;
  for(let t=0;t<165;t++){
    // The pursuit can be pre-entered. Once it connects the remaining
    // taps are spaced by 12 ticks, including the contact holds.
    const k=t===0?1024:t===4?via:follow>=0?input[2+(t-follow-5)/12]||0:0;
    const def=interrupt&&hit.length===interrupt&&!q.broken?320:0;
    const pair=seat?[def,k]:[k,def];
    F.step(g,pair);Tape.push(tape,g,pair);
    if(Art.pair(g,seat)?.chase)frames++;
    for(const e of g.events)if(e.tick===g.tick){
      if(e.kind==="pursuit")follow=t;
      if(e.kind==="hit")hit.push(e.attack);
    }
  }
  return {hit,expected,p,q,g,tape,frames};
}
test("every paid chase accepts all eight button orders and releases the defender",()=>{
  for(const id of F.names.keys())for(const seat of [0,1])for(const via of [1536,2560])for(let mask=0;mask<8;mask++){
    const note=[id,seat,via,mask].join("/");
    const {hit,expected,p,q,frames}=mix(id,seat,via,mask);
    assert.deepEqual(hit,expected,note);
    assert.ok(frames>0&&frames<=10,note);
    assert.equal(p.airStage,0,note);
    assert.ok(!q.stun&&!q.captive&&!p.series&&!p.y&&!q.y,note);
  }
});
test("a burst stops mixed strings and no landing strike survives it",()=>{
  for(const via of [1536,2560])for(const beat of [4,5]){
    const {p,q,hit}=mix(5,0,via,6,false,beat);
    assert.ok(q.broken);assert.equal(hit.length,beat);
    assert.ok(!p.dropFinish&&!p.airKeys.length&&!p.series);
  }
});
test("old recordings keep their fixed branch, current recordings keep each button",()=>{
  for(const old of [true,false]){
    const {g,tape,hit,expected}=mix(8,1,1536,6,old);
    if(old){tape.version="3.8-72";assert.notDeepEqual(hit,expected);}
    else assert.deepEqual(hit,expected);
    const copy=Tape.seek(tape,tape.frames.length);
    assert.deepEqual(JSON.parse(JSON.stringify(copy)),JSON.parse(JSON.stringify(g)));
  }
});
test("a running grab tolerates staggered keydown before the first live frame only",()=>{
  for(const first of [16,32])for(const delay of [1,2,3,4,5]){
    const g=R.create(49,8,4,5);
    for(let i=0;i<delay;i++)F.step(g,[first,0]);
    F.step(g,[48,0]);
    assert.equal(g.players[0].attack,delay<=3?"grapple":first===16?"jab":"body");
  }
  const g=R.create(49,8,4,5);
  F.step(g,[16,0]);F.step(g,[32,0]);
  assert.equal(g.players[0].attack,"jab");
});
test("ten practice goals follow actual hits across all characters, including missed inputs",()=>{
  for(const id of F.names.keys())for(const n of [28,29,30,31,...R.air]){
    const foe=(id+3)%19,g=R.create(n,foe,4,id),goal=R.lesson(n,foe,4,id);
    assert.equal(goal.keys.length,goal.hits.length);
    for(let j=0;j<R.duration(n);j++){
      F.step(g,R.commands(g,n));R.judge(goal,g);
      if(!goal.index)assert.equal(goal.damage,0);
    }
    assert.ok(goal.end&&!goal.reason&&goal.index===goal.keys.length,id+"/"+n);
    assert.equal(goal.damage,100-g.players[1].hp);
  }
  for(const cmd of [16,1024]){
    const g=R.create(52,8,4,5),goal=R.lesson(52,8,4,5);
    for(let i=0;i<46;i++){F.step(g,[i===5?cmd:0,0]);R.judge(goal,g);}
    assert.ok(goal.reason);assert.equal(goal.index,cmd===16?0:1);
  }
});
test("all 304 new cels are visible in real move states and freeze with the action",()=>{
  const keys=new Set();
  for(let id=0;id<19;id++){
    const key="surge"+id;
    assert.equal(atlas[key].length,16);
    assert.equal(pins[key].length,16);
    for(const slot of [50,51,52,53]){
      const g=R.create(slot,(id+3)%19,4,id);
      let before;
      for(let t=0;t<R.duration(slot);t++){
        const freeze=g.freeze;
        F.step(g,R.commands(g,slot));
        const poses=g.players.map((p,i)=>Art.pose(g,p,i,images,atlas));
        if(freeze)assert.deepEqual(poses,before);
        before=poses;
        for(const f of poses){
          if(!f?.[0].startsWith("surge"))continue;
          assert.ok(f.slice(1,6).every(Number.isFinite));
          assert.ok(f[2]>75&&f[2]<320,f.join("/"));
          keys.add(f[0]+"/"+f[1]);
        }
      }
    }
  }
  for(const id of F.names.keys())for(let n=0;n<16;n++)
    assert.ok(keys.has("surge"+id+"/"+n),id+"/"+n);
});
test("the top CPU pays for pursuit, mixes buttons and uses a separate landing command",()=>{
  for(const id of [5,8,10]){
    const g=F.create(8,id,4,0,44),brain={},hits=[];
    g.intro=0;g.players[1].x=g.players[0].x+104;
    for(let t=0;t<120;t++){
      const cmd=t?F.bot(g,brain,2):40;
      F.step(g,[0,cmd]);
      for(const e of g.events)if(e.tick===g.tick&&e.kind==="hit")hits.push(e.attack);
      if(g.players[1].attack==="rush")assert.ok(g.players[1].energy<100);
      if(hits.at(-1)==="spike"||hits.at(-1)==="groundSmash")break;
    }
    assert.deepEqual(hits.slice(0,2),["upper","rush"]);
    assert.ok(["spike","groundSmash"].includes(hits.at(-1)));
  }
});
