const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const F=require("./fight"),R=require("./night-reel"),S=require("./night-strings");
const Replay=require("./night-replay"),Grip=require("./night-grip"),pins=require("./night-guides");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
const heavy=["airDrive","airKnee","airCrash","groundSmash"],light=["airLight","airMedium","spike"];
function match(id,seat=0,d=113,wall=false){
  const g=F.create(...(seat?[8,id]:[id,8]),4,0,45);
  g.intro=0;g.power[seat]=300;
  g.players[0].x=wall?(seat?66:894-d):400-d/2;
  g.players[1].x=g.players[0].x+d;
  return g;
}
function play(g,inputs,steps=165,seat=0){
  const events=[];
  for(let t=0;t<steps;t++){
    const [k,v=0]=inputs(t,events,g.players[seat],g.players[1-seat]);
    F.step(g,seat?[v,k]:[k,v]);
    for(const e of g.events)if(e.tick===g.tick)events.push(e);
  }
  return events.filter(e=>e.kind==="hit");
}
test("lights cost energy only when committed, and the end leaves the corner defender a turn",()=>{
  for(const id of F.names.keys())for(const seat of [0,1]){
    const g=match(id,seat,103,true),p=g.players[seat];
    const hits=play(g,(t,events,p,q)=>[t%5?0:16,events.filter(e=>e.kind==="hit").length>=4?256:0],99,seat);
    const note=id+"/"+seat;
    assert.equal(hits[3].string,"LLLL",note);
    assert.ok(hits[4]?.blocked,note);
    assert.ok(hits[4].time-hits[3].time>=20+F.balance.links.pressure.rest,note);
    assert.ok(p.energy>=0&&p.energy<100,note);
  }
  for(const energy of [0,7,100]){
    const g=match(5),p=g.players[0];p.energy=energy;
    F.step(g,[16,0]);
    assert.ok(p.energy>=energy);
    p.energy=energy;
    // Keep regeneration out of this affordability check.
    p.catchBreath=80;
    const hits=play(g,t=>[t===2||t===5||t===8?16:0],48);
    assert.equal(hits.length,energy<8?1:4);
    assert.equal(p.energy,energy<8?energy:76);
  }
});
test("all launch starters, seats, chases and aerial branches reach the floor at centre and walls",()=>{
  for(const id of F.names.keys())for(const seat of [0,1])for(const via of [2560,1536]){
    for(const key of [16,32])for(const start of [[40],[136],[48],[1024],[576],[1536],
      [32,32,32,32],[16,16,32,32],[16,16,16,16,32,32],...([3,6,12].includes(id)?[[2056]]:[])]){
      if(start[0]===16&&S.next(id,start.length===4?"LLHH":"LLLLHH")==="kick")continue;
      const g=match(id,seat,start[0]===1024?103:start[0]===2056?259:142,!!seat);
      let launch=-1,follow=-1;
      const hits=play(g,(t,events)=>{
        if(launch<0&&events.some(e=>e.kind==="launcher"))launch=t;
        if(follow<0&&events.some(e=>e.kind==="pursuit"))follow=t;
        if(launch>=0&&t===launch+(seat?11:2))return [via];
        if(follow>=0&&[5,17,29,41].includes(t-follow))return [key];
        return [start[t/12]||0];
      },206,seat);
      const note=[id,seat,via,key,start.join("-")].join("/");
      assert.deepEqual(hits.slice(start.length).map(e=>e.attack),[via===2560?"rush":"vanish",...(key===16?light:heavy)],note);
      assert.ok(hits.every(e=>e.damage>0&&!e.blocked),note);
      assert.ok(g.players.every(p=>!p.y&&!p.stun),note);
    }
  }
});
test("buffered taps retain their button and a fourth heavy is optional, even on a six-hit launch",()=>{
  for(const via of [2560,1536])for(const gap of [4,8,13])for(const total of [3,4]){
    const g=match(5,0,104),taps=[16,16,16,16,32,32,via,...Array(total).fill(32)];
    const hits=play(g,t=>[taps[t/gap]||0],210);
    assert.deepEqual(hits.slice(7).map(e=>e.attack),heavy.slice(0,total));
  }
  for(const guard of [true,false]){
    const g=match(5,0,guard?103:600);
    const hits=play(g,t=>[t===0?40:t===4?2560:0,guard?256:0],64);
    assert.ok(hits.every(e=>e.blocked));
    assert.equal(g.players[0].energy,100);
    assert.equal(g.players[0].airStage,0);
  }
});
test("a burst cancels the branch, a paid pursuit keeps the active body",()=>{
  for(const [id,form] of [[8,{horse:20}],[14,{big:200}],[12,{small:true}]]){
    const g=match(id);
    Object.assign(g.players[0],form);
    const hits=play(g,(t,e,p)=>[({0:40,12:2560,26:32,38:32,50:32,62:32})[t]||0]);
    assert.deepEqual(hits.slice(2).map(h=>h.attack),heavy);
  }
  const g=R.create(50,8,4,5);
  const hits=play(g,(t,e,p,q)=>[R.commands(g,50)[0],q.control===4?320:0]);
  assert.ok(g.players[1].broken);
  assert.equal(hits.length,4);
  assert.equal(g.players[0].dropFinish,null);
});
test("both real throw inputs, every paired drawing, whiffs, tech and replay seek",()=>{
  const keys=new Set();
  for(const id of F.names.keys()){
    const k="grip"+id;
    assert.equal(pins[k].length,16);
    assert.equal(atlas[k].length,16);
    assert.equal(fs.readFileSync(path.join(__dirname,"night-"+k+".png"))[25],6);
    for(const slot of [48,49,50]){
      const g=R.create(slot,(id+3)%19,4,id);
      const tape=Replay.record(g);
      let grabs=0;
      for(let t=0;t<R.duration(slot);t++){
        const pair=R.commands(g,slot);
        F.step(g,pair);Replay.push(tape,g,pair);
        const lock=Grip.pair(g,0);
        if(lock)grabs++;
        for(const [i,p] of g.players.entries()){
          const f=Grip.pose(g,p,i,images,atlas);
          if(!f)continue;
          assert.ok(f.slice(1,6).every(Number.isFinite));
          assert.ok(f[2]>75&&f[2]<320);
          if(f[0].startsWith("grip"))keys.add(f[0]+"/"+f[1]);
        }
      }
      assert.equal(grabs>0,slot!==50);
      const copy=Replay.seek(tape,24);
      tape.frames.slice(24).forEach(f=>Replay.advance(copy,f));
      assert.deepEqual(JSON.parse(JSON.stringify(copy)),JSON.parse(JSON.stringify(g)));
    }
  }
  assert.equal(keys.size,19*16);
  for(const d of [100,440]){
    const g=match(5,0,d);
    for(let n=0;n<45;n++){
      F.step(g,[n===0?1024:0,n===0&&d===100?1024:0]);
      assert.equal(Grip.pair(g,0),undefined);
    }
  }
});
test("Semin breathes a slowing cloud from both forms and retains his launching wave",()=>{
  for(const mini of [false,true])for(const cmd of [2048,2056]){
    const g=match(12,0,202),[p,q]=g.players;
    p.small=mini;
    const burp=mini||cmd===2048;
    const hits=play(g,t=>[t===0?cmd:0],51);
    assert.deepEqual(hits.map(e=>e.attack),[burp?"burp":"fire"]);
    assert.equal(!!q.effects.slow,burp);
    assert.equal(hits[0].launch,!burp);
    assert.equal(p.cooldownFull,burp?170:144);
  }
});
