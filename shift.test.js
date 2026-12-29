const test=require("node:test"),assert=require("node:assert/strict");
const F=require("./fight"),R=require("./night-replay"),Shift=require("./night-shift"),T=F.balance.links.tag;
const order=[[5,7,0],[8,1,16]];
function team(line=order){
  const g=F.create(line[0][0],line[1][0],4,0,7058);
  F.squads(g,line);g.intro=0;return g;
}
function step(g,n,k=0,r=0){for(let j=0;j<n;j++)F.step(g,[k,r]);}
test("reserve dies from loan at age 7, no change or payment at age 8",()=>{
  const g=team(),t=g.teams[0],p=g.players[0];
  const n=t.bench[0];n.hp=4;n.loan={next:21,remaining:1,debt:4,installment:4};
  step(g,20,16384);assert.ok(t.tag);assert.equal(n.hp,4);
  step(g,1,16384);assert.equal(n.hp,0);assert.equal(p.energy,100);
  step(g,1,16384);assert.equal(g.players[0],p);assert.equal(t.lock,0);
  assert.equal(p.energy,100);assert.ok(!g.replacing);
});
test("change is committed only at 8, guard starts immediately, new actor cannot inherit a held hit",()=>{
  const g=team(),p=g.players[0],t=g.teams[0];step(g,14,49152);
  assert.deepEqual(t.tag,{age:0,slot:0});step(g,7,49152);assert.equal(p.energy,100);
  step(g,1,49152|256|16);assert.equal(g.ids[0],7);assert.equal(p.energy,80);
  assert.ok(g.players[0].guard);assert.equal(t.lock,T.lock);
  step(g,18,16);assert.equal(g.players[0].attack,"");assert.ok(!t.call);
  step(g,1);step(g,1,16);assert.equal(g.players[0].attack,"jab");
});
test("blur cancels unfinished gesture without calling an assist",()=>{
  const g=team();step(g,9,16384);F.release(g,0);step(g,20);
  assert.ok(!g.teams[0].call&&!g.teams[0].tag&&!g.teams[0].shared);
  assert.equal(g.players[0].energy,100);
});
test("short press costs once, replay restores an active assist incl cooldown",()=>{
  for(const id of F.names.keys()){
    const a=id===5?1:5,b=id===0?2:0;
    const g=team([[a,id,b],[8,1,16]]);
    g.players[0].x=400;g.players[1].x=505;
    step(g,3,16384);step(g,1);assert.equal(g.teams[0].call.id,id);
    assert.equal(g.teams[0].bench[0].helperLock,T.cooldown);
    assert.equal(g.teams[0].shared,T.shared);
    const copy=JSON.parse(JSON.stringify(g));step(g,150);step(copy,150);
    assert.equal(JSON.stringify(copy),JSON.stringify(g));assert.ok(!g.teams[0].call);
  }
});
test("double knockout, stop time for entries, scores, draw, reset original order",()=>{
  const g=team();g.players.forEach(p=>p.hp=0);step(g,1);assert.equal(g.replacing,T.forced);
  assert.equal(g.time,T.time);step(g,T.forced);assert.deepEqual(g.ids,[7,1]);assert.equal(g.time,T.time);
  g.time=1;step(g,1);assert.equal(g.winner,-1);step(g,g.end);assert.deepEqual(g.ids,[5,8]);
  g.intro=0;g.time=1;g.players[1].horse=1;step(g,1);assert.equal(g.winner,1);
  step(g,g.end);g.intro=0;Shift.roster(g,0).forEach(p=>p.hp=0);step(g,1);
  assert.equal(g.winner,1);assert.deepEqual(g.wins,[0,2]);step(g,g.end);assert.ok(g.done);
});
test("same two commands held during inversion swap the intended reserve once",()=>{
  const g=team();g.players[0].effects.drunk=7;step(g,24,16384);assert.equal(g.ids[0],0);
  const h=F.create(5,8);h.intro=0;step(h,28,65535&~16383);assert.equal(h.teams,undefined);
  assert.equal(h.players[0].physical,0);
});
test("tape seeks restore actual bot decisions and reject incompatible rules",()=>{
  for(const game of [team(),F.create(5,8,4,0,2)]){
    const t=R.record(game),brain={wait:0};
    for(let i=0;i<760;i++){
      const cmd=[i%9?2:32,F.bot(game,brain,2)];F.step(game,cmd);R.push(t,game,cmd);
      if([311,359,364,701,759].includes(i))assert.equal(JSON.stringify(R.seek(t,i+1)),JSON.stringify(game));
    }
    t.version="old";assert.throws(()=>R.seek(t,1),/Несовместимая/);
  }
});
test("assists have real flight time, lose to defensive choices and cannot trigger the main E",()=>{
  for(const [id,kind,loss] of [[0,"drone",3],[4,"slipper",4],[9,"ice",2],[14,"egg",4]]){
    for(const block of [0,256,...(id===0?[8]:[])]){
      const g=team([[5,id,7],[8,1,16]]);
      const [p,q]=g.players;p.x=300;q.x=530;
      step(g,1,16384,block);step(g,13,0,block);
      assert.equal(q.hp,100);assert.equal(g.shots[0].kind,kind);
      if(id===14)assert.ok(g.shots[0].vy>0);
      const meter=p.meter;
      step(g,23,0,block);
      assert.equal(q.hp,block?100:100-loss);
      assert.ok(!q.effects.ice&&!q.loan);
      assert.ok(p.meter-meter<1);
      assert.equal(g.events.filter(e=>e.kind==="hit").length,block===8?0:1);
      if(id===9&&!block){assert.ok(q.effects.assistSlow);assert.equal(q.slowFactor,.8);}
    }
  }
});
test("unblocked short hook pulls 65, no pull through guard",()=>{
  for(const block of [0,256]){
    const g=team([[5,2,7],[8,1,16]]);
    const [p,q]=g.players;p.x=300;q.x=530;
    step(g,1,16384,block);step(g,40,0,block);
    if(block)assert.ok(q.x>=530);
    else assert.equal(q.x,465);
    assert.equal(q.hp,block?100:98);
  }
});
test("two full team rounds won via inputs, without fixture damage",()=>{
  const g=team();
  for(let n=0;n<20000&&!g.done;n++){
    const [p,q]=g.players,d=Math.abs(p.x-q.x);
    F.step(g,[d>105?512|(p.dir>0?2:1):n%3?0:64,0]);
  }
  assert.equal(g.done,true);assert.deepEqual(g.wins,[2,0]);
});
