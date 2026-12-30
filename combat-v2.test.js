const test=require("node:test"),assert=require("node:assert/strict");
const F=require("./fight"),B=F.balance;
function match(d=96,wall=false,seat=0,a=5,b=8){
  const g=F.create(...(seat?[b,a]:[a,b]),4,0,7058);
  g.intro=0;
  g.players[0].x=wall?(seat?B.stats.left:B.stats.right-d):300;
  g.players[1].x=g.players[0].x+d;
  return g;
}
const six={0:16,7:32,18:40,29:4,31:16,38:32,46:64};
const seven={0:16,7:16,14:32,25:40,36:4,38:16,45:32,53:64};
function play(g,cmd=six,def=(t,q)=>q.hp<100?256:0,n=65,i=0){
  const log=[],p=g.players[i],q=g.players[1-i];
  for(let t=0;t<n;){
    const pause=g.freeze,buttons=[pause?0:cmd[t]||0,def(t,q,p,g)];
    F.step(g,i?buttons.reverse():buttons);
    for(const e of g.events.filter(e=>e.tick===g.tick))
      log.push({...e,t:t-0,x1:p.x,y1:p.y,x2:q.x,y2:q.y,hp:q.hp,energy:p.energy,meter:p.meter,stun:q.stun});
    if(!pause)t++;
  }
  return log;
}
const contacts=es=>es.filter(e=>e.kind==="hit"&&!e.blocked);
test("19 E routes plus two transformed skills, guard as soon as possible after M and K",()=>{
  const offensive=new Set([0,2,3,6,7,8,9,10,11,12,13,14,18]);
  for(const id of [...F.names.keys(),19,20])for(const first of [32,64]){
    const g=match(96,false,0,id===19?5:id===20?12:id),[p,q]=g.players;
    if(id===19)p.effects.demon=144;
    if(id===20)p.small=true;
    const cancel=first===32?15:17,contacts=[];
    let start;
    for(let n=0;n<65;n++){
      F.step(g,[n===0?first:n===cancel?2048:0,q.hp<100?256:0]);
      if(p.cooldown)start??=n;
      contacts.push(...g.events.filter(e=>e.tick===g.tick&&e.kind==="hit"));
    }
    const ok=offensive.has(id)||id>18;
    assert.equal(start,ok?cancel:undefined);
    assert.equal(contacts.length,ok?2:1);
    if(ok)assert.equal(contacts[1].blocked,![8,18,19,20].includes(id));
  }
});
test("final loan payment is taken before the timeout score",()=>{
  const g=match(96,false,0,14,8),q=g.players[1];
  g.time=1;q.hp=102;q.loan={next:1,remaining:1,debt:4,installment:4};
  F.step(g,[0,0]);assert.equal(q.hp,98);assert.equal(g.winner,0);
});
test("7.3 motion, complete steps, actual controls and real trajectory",()=>{
  for(const block of [false,true]){
    const log=play(match(),six,(t,q)=>block&&q.hp<100?256:0);
    const hits=contacts(log);
    assert.deepEqual(hits.map(e=>e.tick-1),[4,18,32,46,57,69]);
    assert.deepEqual(hits.map(e=>e.damage),[2,5,4,2,2,3]);
    assert.deepEqual(hits.map(e=>[e.x1,e.y1,e.x2,e.y2].map(n=>+n.toFixed(1))),[
      [300,0,396,0],[316,0,422.3,0],[338,0,448.5,0],[401,78.1,507.6,79.9],[425,120.6,529.7,110.1],[443,108.7,553.3,109]]);
    assert.equal(log.find(e=>e.kind==="pursuit").energy,82);
  }
});
test("hit and whiff boundaries in both directions in the middle and at both walls",()=>{
  for(const seat of [0,1])for(const wall of [true,false])for(const d of [91,96,110,115,116,130,145,146,153,154,162,163,170,171,184,185,201,202]){
    const hits=contacts(play(match(d,wall,seat),six,undefined,55,seat));
    // Beyond the jab the later, stepping upper can still start a fresh pursuit.
    assert.equal(hits.length,d>201?0:d>184?4:wall||d<=162?6:d<=170?2:1);
    if(d===185||d===201)assert.equal(hits[0].attack,"upper");
  }
});
test("seventh at the wall and midfield, eighth suppressed and breakFree after 5 repeated contacts",()=>{
  for(const seat of [0,1])for(const wall of [true,false]){
    const g=match(96,wall,seat);
    const hits=contacts(play(g,seven,undefined,61,seat));
    assert.deepEqual(hits.map(e=>e.t),[4,11,22,33,42,50,59]);
    {
      const p=g.players[seat],q=g.players[1-seat];
      assert.ok(q.effects.breakFree);const hp=q.hp;
      g.shots.push({owner:seat,x:q.x,y:q.y+55,v:0,vy:0,born:g.tick,life:8,radius:36,kind:"fire",damage:4,stun:20});
      play(g,{},()=>0,2,seat);assert.equal(q.hp,hp);
    }
  }
  const g=match(91,true);
  for(let i=0;i<5;i++){
    const q=g.players[1];
    g.shots.push({owner:0,x:q.x,y:100,v:0,vy:0,born:g.tick,life:8,radius:36,kind:"fire",damage:4,stun:20});
    play(g,{},()=>0,1);
  }
  assert.ok(g.players[1].effects.breakFree);
});
test("perfect guard inclusive edge, cooldown, ordinary pressure, guard crush and push",()=>{
  for(const tick of [0,1,2,3,4]){
    const g=match(),q=g.players[1];
    const hit=play(g,{0:16},t=>t>=tick?256:0,5).at(-1);
    assert.equal(hit.precise,tick>=2);
    assert.ok(Math.abs(hit.drain-14.2*(tick>=2?.7:1))<.001);
    assert.equal(q.stun,tick>=2?6:8);
  }
  for(const stamina of [8,36,37.2,100]){
    const g=match(),q=g.players[1];q.energy=stamina;
    const es=play(g,{0:16},t=>t===5?1280:256,12);
    assert.equal(es.some(e=>e.kind==="repel"),stamina>=37.2);
    assert.equal(!!q.effects.guardBreak,stamina===8);
    assert.equal(q.attack,"");
  }
  const g=match();g.players[1].energy=1;
  const es=play(g,{0:16},t=>t>=4?256:0,5);
  assert.ok(es.at(-1).shattered&&!es.at(-1).precise);
});
test("release in hitstop once at 60, no payment at 59",()=>{
  for(const mana of [59,60]) {
    const g=match(),q=g.players[1];
    play(g,six,()=>0,36);q.energy=mana;assert.equal(q.control,4);
    F.step(g,[0,320]);while(g.freeze)F.step(g,[0,0]);F.step(g,[0,0]);
    assert.equal(q.broken,mana===60);assert.equal(q.energy,mana===60?0:59);
    assert.equal(!!q.effects.breakFree,mana===60);assert.equal(q.hp,87);
  }
});
test("one air dash, distinct j.L/M/K tags and mini exceptions",()=>{
  const g=match(360),p=g.players[0];
  const e=play(g,{0:4,4:514,15:514},()=>0,17);
  assert.equal(e.filter(e=>e.kind==="airDash").length,1);
  assert.deepEqual(play(match(360),{0:518,1:514,2:514,3:514,4:514},()=>0,5).filter(e=>e.kind==="airDash"),[]);
  for(const id of [5,6])for(const key of [16,32,64]){
    const h=match(95,false,0,id,12),[a,b]=h.players;
    b.small=true;a.y=24;a.dy=2;
    const log=play(h,{0:key},()=>0,7);
    assert.equal(contacts(log).length,id===6||key===64?1:0);
  }
});
test("manual, simple, held; actual clocks independent of drawing rate",()=>{
  const g=match(96,true);g.simple=[true,false];
  assert.deepEqual(contacts(play(g,{0:16,7:16,18:16})).map(e=>e.attack),["jab","body","kick"]);
  const h=match(96,true);for(let t=0;t<120;t++)F.step(h,[16,0]);assert.equal(h.players[0].attackId,1);
  const runs=[60,120,144].map(rate=>{
    const g=match();let n=0;
    for(let frame=1;frame<=rate*2;frame++)while(n<Math.floor(frame*72/rate)){
      F.step(g,[({0:16,10:32,24:40,40:4,42:16,52:32,63:64})[n++]||0,0]);
    }
    return JSON.stringify(g);
  });
  assert.equal(new Set(runs).size,1);
});
test("R buffers only on last five recovery ticks and paid E respects cancel lists",()=>{
  for(const when of [10,11,15]){
    const g=match(280),p=g.players[0];p.meter=100;
    play(g,{0:16,[when]:4096},()=>0,17);
    assert.equal(!!p.effects.toast,when>=11);
  }
  for(const id of F.names.keys()){
    const g=match(91,true,0,id),p=g.players[0];
    play(g,{0:32,12:2048},()=>0,13);
    assert.equal(!!p.cooldown,B.links.offensive.includes(F.special(p)),F.names[id]);
  }
});
test("control cap wins vs wind before a new hit can catch the player",()=>{
  const g=match(),q=g.players[1];q.hurtTicks=84;q.effects.stun=q.effects.ice=10;
  F.step(g,[0,0]);assert.equal(q.hurtTicks,85);
  g.shots.push({owner:0,x:q.x,y:80,v:0,vy:0,born:g.tick,life:4,radius:55,kind:"wind",damage:4,stun:15,ultimate:true});
  F.step(g,[0,0]);assert.ok(!q.stun && !q.effects.ice && q.effects.breakFree);assert.equal(q.hp,100);
});
