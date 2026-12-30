const test=require("node:test");
const assert=require("node:assert/strict");
const F=require("./fight"),S=F.balance.stats;
const tape=require("./night-demo");
test("demo uses ordinary inputs: spill, descending interception, chase, throw and wall",()=>{
  const g=tape.create(),events=drive(g,1170,tape.legacy);
  for(const [tick,name] of [[118,"puddle"],[200,"upper"],[206,"pursuit"],[216,"airLight"],[228,"spike"],[436,"handshake"],[580,"slam"],[1105,"wall"]])
    assert.ok(events.some(e=>e.tick===tick&&(e.kind===name||e.attack===name)),name);
  assert.deepEqual(g.players.map(p=>p.hp),[68,56.5]);
});
test("V2 demo plays both finishers, precise guard, escape and wall via real masks",()=>{
  const g=tape.create(),events=drive(g,tape.duration,tape.commands);
  const hits=events.filter(e=>e.kind==="hit");
  assert.deepEqual(hits.slice(0,6).map(e=>e.tick-1),[143,157,171,185,196,208]);
  assert.ok(hits.some(e=>e.precise));
  for(const name of ["release","ground","handshake","wall","toast"])assert.ok(events.some(e=>e.kind===name));
  assert.equal(g.players[1].hp,28.5);
});
function setup(a=5,b=8,x=423,d=114){
  const g=F.create(a,b,4,0,7058);g.intro=0;
  g.players[0].x=x;g.players[1].x=x+d;
  return g;
}
function drive(g,n,keys){
  const log=[];
  for(let t=0;t<n;t++){
    F.step(g,keys(t));
    log.push(...g.events.filter(e=>e.tick===g.tick));
  }
  return log;
}
const idle=()=>[0,0],route={0:40,10:4,20:16,27:64};
test("edge of the confirm window, traded launchers and held jump",()=>{
  for(const kind of ["early","late","trade","hold","guard","ice","horse","heavy","big","miss"]){
    const g=setup(kind==="heavy"?10:kind==="big"?14:kind==="horse"?8:5,8,423,kind==="miss"?185:114);
    const [p]=g.players;if(kind==="horse")p.horse=20;if(kind==="big")p.big=450;
    const log=drive(g,28,t=>{
      if(t===13&&kind==="ice")p.effects.ice=p.effects.stun=p.stun=24;
      return [t===0?40:kind==="hold"&&t>=5||t===(kind==="early"?7:kind==="late"?24:10)?4:0,
        kind==="guard"?256:kind==="trade"&&!t?40:0];
    });
    assert.ok(!log.some(e=>e.kind==="pursuit"),kind);
    if(kind==="trade")assert.equal(log.filter(e=>e.attack==="upper").length,2);
  }
  for(const mana of [17,18]){
    const g=setup(),p=g.players[0];drive(g,14,t=>[t===0?40:0,0]);p.energy=mana;
    F.step(g,[4,0]);
    assert.equal(p.chased,mana===18);
    assert.equal(p.energy,mana===18?0:17+F.balance.guard.regen);
    assert.ok(!drive(g,30,()=>[4,0]).some(e=>e.kind==="pursuit"));
  }
});
test("no auto tracking, all three spacings, no aerial follow on whiff",()=>{
  for(const gap of [91,114,130]){
    const g=setup(5,8,423,gap),[p,q]=g.players;
    const log=drive(g,53,t=>{
      if(t===15){assert.equal(p.dx,9);assert.equal(p.x,432+Math.min(24,Math.max(0,gap-106)))}
      return [route[t]||0,0];
    });
    assert.deepEqual(log.filter(e=>e.kind==="hit").map(e=>e.attack),["upper","airLight","spike"]);
    assert.equal(q.hp,87);assert.equal(q.y,0);
  }
  const g=setup();drive(g,16,t=>[route[t]||0,0]);g.players[1].x=884;
  assert.ok(!drive(g,60,t=>[route[t+16]||0,0]).some(e=>e.attack==="spike"));
});
test("11-tick step interval, release, side change, wall stop, recovery and price",()=>{
  for(const direction of [1,2]){
    for(const seat of [0,1]){
      const g=setup(5,8,300,360),p=g.players[seat];
      const input=k=>seat?[0,k]:[k,0];
      drive(g,11,t=>input(t?0:direction));
      const x=p.x,sign=direction===1?-1:1;
      const events=drive(g,sign===p.dir?8:10,t=>input(t?0:direction));
      assert.equal(events.filter(e=>e.kind==="quick").length,1);
      assert.equal(p.energy,sign===p.dir?88:86);assert.equal(p.x-x,sign*(sign===p.dir?88:66));
    }
  }
  for(const pattern of [[2,2,2],[2,0,1],[2,0,3],[2,0,514],[2,0,10],[2,...Array(11).fill(0),2]]){
    assert.ok(!drive(setup(),pattern.length,t=>[pattern[t],0]).some(e=>e.kind==="quick"));
  }
  const g=setup(5,8,80,400);drive(g,11,t=>[t===0||t===2?1:0,0]);
  assert.equal(g.players[0].x,66);assert.equal(g.players[0].dashLeft,0);
  for(const tick of [4,5,7]){
    const h=setup(5,8,300,360);
    drive(h,tick+3,t=>[t===0||t===2?2:t===tick+2?16:0,0]);
    assert.equal(!!h.players[0].attack,tick>=5);
  }
});
test("forward variant, one wall bounce per chain, no extra damage",()=>{
  for(const side of [0,1])for(const spent of [false,true]){
    const g=setup(5,8,side?146:700),p=g.players[side],q=g.players[1-side];
    const log=drive(g,52,t=>{
      if(t===36)p.bounced=spent;
      const k=t===27?64+(side?1:2):route[t]||0;
      return side?[0,k]:[k,0];
    });
    assert.equal(log.filter(e=>e.kind==="wall").length,spent?0:1);
    assert.equal(q.hp,87);
  }
});
test("training drills: jab to body and interception during descent",()=>{
  const hits=(cmd,n)=>drive(setup(5,8,423,101),n,cmd).filter(e=>e.kind==="hit").map(e=>e.attack);
  assert.deepEqual(hits(t=>[t===0?16:t===5?32:0,0],27),["jab","body"]);
  assert.deepEqual(hits(t=>[route[t-36]||0,t===0?4:0],68),["upper","airLight"]);
});
test("first to two via inputs, no preloaded damage",()=>{
  const g=F.create(5,8,4,0,7058);
  for(let t=0;t<6000&&!g.done;t++){
    const [p,q]=g.players;
    F.step(g,[Math.abs(q.x-p.x)>103?514:t%3?0:64,0]);
  }
  assert.ok(g.done);assert.deepEqual(g.wins,[2,0]);assert.equal(g.winner,0);
});
test("JSON restore mid-step, pursuit, handshake, satellite and reversing car",()=>{
  for(const [a,cmd,when] of [
    [5,t=>[t===0||t===2?1:0,0],g=>g.players[0].dashLeft===5],
    [5,t=>[route[t]||0,0],g=>g.players[0].chase===4],
    [5,t=>[0,t?0:4096],g=>g.scene?.age===108],
    [16,t=>[t?0:2048,0],g=>g.shots.length&&g.tick>28],
    [0,t=>[t?0:4096,0],g=>g.cars[0]?.back]]){
    const g=setup(a);g.players.forEach(p=>p.meter=100);
    let t=0;while(!when(g)&&t<950)F.step(g,cmd(t++));
    assert.ok(when(g),"Missing checkpoint "+a);
    const copy=JSON.parse(JSON.stringify(g));
    for(let i=0;i<200;i++){
      const k=cmd(t++);F.step(g,k);F.step(copy,k);
      assert.equal(JSON.stringify(copy),JSON.stringify(g));
    }
  }
});
test("jump release and renewed press within the same hit pause is a single command",()=>{
  const g=setup();
  const events=drive(g,28,t=>[t===0?40:t>=5&&t<=8||t===11?4:0,0]);
  assert.deepEqual(events.filter(e=>e.kind==="pursuit").map(e=>e.tick),[15]);
});
test("all grounded normals: miss, close, last active tick and guard",()=>{
  for(const [key,a] of [[16,"jab"],[32,"body"],[64,"kick"],[128,"low"],[136,"sweep"],[40,"upper"],[1024,"throw"]]){
    const [,startup,,range]=F.moves[a];
    for(const mode of ["miss","close","late","guard"]){
      const effective=range+({jab:17,body:36,low:24,kick:43,upper:24,sweep:32}[a]||0);
      const gap=mode==="miss"?effective+1:mode==="late"?effective+4*(startup+5):92;
      const g=setup(5,8,210,gap);
      const guard=a==="low"||a==="sweep"?264:256;
      const hits=drive(g,startup+6,t=>[t?0:key,mode==="guard"?guard:mode==="late"?1:0]).filter(e=>e.kind==="hit");
      assert.equal(hits.length,mode==="miss"?0:1,a+" "+mode);
      if(hits.length){
        assert.equal(hits[0].attack,a);
        assert.equal(hits[0].tick,mode==="late"?startup+5:startup+1);
        assert.equal(!!hits[0].blocked,mode==="guard"&&a!=="throw");
      }
    }
  }
});
test("last handshake unit and dual alternatives, R requires a fresh press",()=>{
  for(const d of [180,181]){
    const g=setup(8,5,280,d);g.players.forEach(p=>p.meter=100);
    F.step(g,[4096,0]);
    assert.equal(!!g.scene,d===180);
    assert.equal(g.players[0].meter,d===180?0:100);
    if(g.scene){
      drive(g,150,()=>[0,4096]);
      assert.equal(g.players[1].meter,100);
      assert.equal(g.players[1].hp,78);
      assert.ok(!g.players[1].effects.toast);
    }
  }
  const g=setup(8,14);g.players.forEach(p=>p.meter=100);
  F.step(g,[4104,4104]);assert.ok(g.players[0].horse&&g.players[1].big&&!g.scene);
});
test("ordered roster matrix incl mirrors replays simultaneous R deterministically",()=>{
  let count=0;
  for(const i of F.names.keys())for(const j of F.names.keys()){
    const g=setup(i,j);g.players.forEach(p=>p.meter=100);
    F.step(g,[4096,4096]);
    const snapshot=JSON.parse(JSON.stringify(g));
    drive(g,90,idle);drive(snapshot,90,idle);
    assert.equal(JSON.stringify(g),JSON.stringify(snapshot));
    count++;
  }
  assert.equal(count,F.names.length**2);
});
