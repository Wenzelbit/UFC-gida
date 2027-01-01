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
function play(g,cmd=six,def=(t,q)=>q.hp<q.maxHP?256:0,n=65,i=0){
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
test("7.3 motion, complete steps, actual controls and real trajectory",()=>{
  for(const block of [false,true]){
    const log=play(match(),six,(t,q)=>block&&q.hp<q.maxHP?256:0);
    const hits=contacts(log);
    assert.deepEqual(hits.map(e=>e.tick-1),[4,18,32,46,57,69]);
    assert.deepEqual(hits.map(e=>e.damage),[2,5,4,2,2,3].map(d=>d*B.roster[5].power));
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

test("directional strikes mirror across seats and sweep ends a short string",()=>{
  for(const seat of [0,1]){
    for(const [keys,attack,damage,push] of [[64|(seat?2:1),"kick",6,7],[72,"low",3,4],[32|(seat?1:2),"body",5,6],[136,"sweep",4,10]]){
      const g=match(105,false,seat);
      const [hit]=contacts(play(g,{0:keys},()=>0,16,seat));
      assert.equal(hit.attack,attack);
      assert.equal(hit.damage,damage*B.roster[5].power);
      assert.equal(Math.abs(hit.force[0]),push);
      if(attack==="sweep")assert.ok(g.players[1-seat].knocked);
    }
    const log=play(match(96,false,seat),{0:16,7:32,18:136},()=>0,35,seat);
    assert.deepEqual(contacts(log).map(h=>h.attack),["jab","body","sweep"]);
  }
});
test("sweep startup and missed recovery are punishable, crouch block stops sweep",()=>{
  const [early]=contacts(play(match(),{0:16},t=>t===0?136:0,10));
  assert.equal(early.critical,true);
  assert.equal(early.damage,3);
  const g=match(250);
  const [late]=contacts(play(g,{18:32},t=>{
    if(t===17)g.players[1].x=405;
    return t===0?136:0;
  },32));
  assert.equal(late.critical,true);
  assert.equal(late.damage,Math.round(5*B.roster[5].power*1.5));
  const guard=match();
  play(guard,{0:136},()=>264,21);
  assert.equal(guard.players[1].hp,guard.players[1].maxHP);
  assert.ok(!guard.players[1].knocked);
});

test("down + heavy launches every fighter's opponent from either side on clean contact only",()=>{
  for(let id=0;id<B.roster.length;id++)for(const seat of [0,1]){
    for(const block of [false,true]){
      const g=match(105,false,seat,id,1);
      const log=play(g,{0:8,1:40},()=>block?256:0,26,seat);
      const hit=log.find(e=>e.kind==="hit");
      assert.equal(hit?.attack,"upper",id+" at "+seat);
      assert.equal(!!hit.blocked,block);
      assert.equal(log.some(e=>e.y2>0)||g.players[1-seat].y>0,!block);
    }
  }
});

test("light punch stays a jab even with down held on either side",()=>{
  for(let id=0;id<B.roster.length;id++)for(const seat of [0,1]){
    for(const down of [0,8]){
      const g=match(105,false,seat,id,1);
      const hits=contacts(play(g,{0:down,1:down|16},()=>0,15,seat));
      assert.deepEqual(hits.map(e=>e.attack),["jab"]);
      assert.equal(hits[0].force[1],0);
      assert.equal(g.players[1-seat].y,0);
    }
  }
});

test("upper has its own cooldown even after a whiff or a block",()=>{
  for(const d of [105,420])for(const guard of [0,256]){
    const g=match(d),p=g.players[0];
    const run=k=>F.step(g,[k,guard]);
    run(40);
    assert.equal(p.upperReady,1+B.stats.upperCooldown);
    while(g.clock<44)run(0);
    run(40);assert.equal(p.attack,"");
    run(0);run(16);assert.equal(p.attack,"jab");
    while(g.clock<p.upperReady-1)run(0);
    run(40);assert.equal(p.attack,"upper");
  }
});
