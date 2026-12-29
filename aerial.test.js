const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./fight");
const {stats:S,duration:D}=F.balance;

function match(a=6,b=12) {
  const g=F.create(a,b,6,0,8782);
  g.intro=0;
  g.players[0].x=423;
  g.players[1].x=537;
  return g;
}

function simulate(g,seat,keys,ticks) {
  const log=[];
  for(let t=0;t<ticks;t++){
    const cmd=[0,0];cmd[seat]=keys[t]||0;
    F.step(g,cmd);
    for(const e of g.events.filter(e=>e.tick===g.tick))
      log.push([e.kind,e.attack,e.owner,e.tick]);
  }
  return log;
}

test("launch, manual pursuit, air hit and spike both ways, including the heavyweight restriction",()=>{
  for (const [id] of F.names.entries()) for (const seat of [0,1]){
    const g=seat?match(6,id):match(id,12),p=g.players[seat],q=g.players[1-seat];
    const events=simulate(g,seat,{0:40,10:4,20:16,27:64},53);
    if(id===10){assert.ok(!events.some(e=>e[0]==="pursuit"));continue;}
    assert.deepEqual(events.filter(e=>e[0]==="hit").map(e=>e[1]),["upper","airLight","spike"]);
    assert.equal(events.filter(e=>e[0]==="pursuit").length,1);
    assert.equal(events.filter(e=>e[0]==="ground").length,1);
    assert.equal(p.combo,3);assert.ok(q.hp<90 && q.knocked && !q.y);
    simulate(g,seat,{},95);
    assert.ok(!q.stun && !q.spiked && !p.y && !p.float && !p.airStage && !p.follow);
  }
});

test("hit-stop, first and last moving tick, and snapshot resume",()=>{
  for(const press of [9,10,14,23]){
    const g=match();
    const events=simulate(g,0,{0:40,[press]:4,[press+10]:16,[press+17]:64},70);
    assert.deepEqual(events.filter(e=>e[0]==="hit").map(e=>e[1]),["upper","airLight","spike"]);
    assert.ok(events.some(e=>e[0]==="ground"));
  }
});

test("block, missed launch and insufficient energy never start a chase",()=>{
  for(const why of ["block","miss","energy"]){
    const g=match(),[p,q]=g.players;
    if(why==="miss")q.x+=200;
    if(why==="energy")p.energy=0;
    for(let t=0;t<32;t++){
      F.step(g,[t===0?40:t===16?4:0,why==="block"?256:0]);
      assert.ok(!p.chase && !p.airStage && !p.y);
    }
    assert.ok(!g.events.some(e=>e.kind==="pursuit"));
    if(why!=="energy")assert.equal(q.hp,100);
  }
});

test("the pursuit costs stamina, a missed follow-up drops both fighters",()=>{
  const g=match(),[p,q]=g.players;
  simulate(g,0,{0:40,9:4},15);
  assert.equal(p.energy,100-S.chaseCost);
  assert.ok(p.chase);
  simulate(g,0,{},110);
  assert.ok(!p.airStage && !q.stun && !p.y && !q.y);
  assert.equal(q.hp,95);
});

test("movement phase tracks actual travel including retreat and arena limits",()=>{
  const g=match(),[p]=g.players;
  F.step(g,[2,0]);const a=p.gait;
  assert.ok(a>0);F.step(g,[1,0]);assert.equal(p.gait,0);
  p.x=66;F.step(g,[513,0]);assert.equal(p.gait,0);assert.equal(p.walk,0);
  F.step(g,[514,0]);assert.ok(p.gait>a);
});

test("the dance closes distance and deals exactly one spinning kick on its last beat",()=>{
  for(const seat of [0,1]){
    const g=match(6,6),p=g.players[seat],q=g.players[1-seat];
    p.meter=100;
    simulate(g,seat,{0:4096},1);
    const gap=Math.abs(q.x-p.x);
    simulate(g,seat,{},D.dance-1);
    assert.equal(q.hp,100);assert.ok(Math.abs(q.x-p.x)<gap-100);
    const hits=simulate(g,seat,{},1);
    assert.equal(hits.filter(e=>e[1]==="dance").length,1);
    assert.ok(p.spin && q.dy>0 && q.effects.confused);
    assert.equal(q.hp,100-S.danceDamage);
    simulate(g,seat,{},55);assert.equal(p.spin,0);assert.equal(q.hp,100-S.danceDamage);
  }
});
