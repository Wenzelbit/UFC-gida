const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./fight");
const { stats:S, meter:M, guard:G, duration:D }=F.balance;

function setup(a=0,b=1,distance=125) {
  const g=F.create(a,b,0,0,57);
  g.intro=0;
  g.players[0].x=240;
  g.players[1].x=240+distance;
  return g;
}
function tick(g,n,a=0,b=0) {
  for(let i=0;i<n;++i) F.step(g,[a,b]);
}
test("a running or walking jump crosses into a legal pose on either side",()=>{
  for (const dir of [-1,1]) for (const run of [0,512]) {
    const g=setup(), [p,q]=g.players;
    if (dir<0) [p.x,q.x]=[q.x,p.x];
    const k=dir>0?2:1;
    let apex=0;
    for (let t=0;t<60;++t) {
      F.step(g,[k|run|(t===0?4:0),0]);
      apex=Math.max(apex,p.y);
      if (p.y<S.crossHeight) assert.ok(Math.abs(p.x-q.x)>=S.spacing-.001);
    }
    assert.ok(apex>=222 && p.y===0);
    assert.ok((p.x-q.x)*dir>0);
    assert.equal(p.dir,-dir);
    assert.equal(p.dir,-q.dir);
  }
});
test("heavy, mounted and giant combatants cannot simply hop through a fighter",()=>{
  for (const id of [10,8,14]) {
    const g=setup(id),[p,q]=g.players;
    if (id!==10) {p.meter=100;tick(g,1,4104);}
    tick(g,1,518);
    let apex=0;
    for(let n=0;n<58;n++) {
      tick(g,1,514);
      apex=Math.max(apex,p.y);
      assert.ok(p.x<q.x);
    }
    assert.ok(apex>0 && apex<S.crossHeight);
  }
});
test("energy follows damage, holding guard cannot restore it, then break and re-arm",()=>{
  const cost=attack=>{
    const g=setup(), q=g.players[1];
    tick(g,22,attack,256);
    assert.equal(q.hp,100);
    const energy=q.energy;
    tick(g,90,0,256);
    assert.equal(energy,q.energy);
    return 100-energy;
  };
  assert.ok(cost(32)>cost(16));
  const g=setup(),q=g.players[1];
  q.energy=5;tick(g,5,16,256);
  assert.ok(q.effects.guardBreak===D.guardBreak && q.stun && !q.guard && q.manaLock);
  assert.equal(g.players[0].stun,36);
  assert.equal(q.energy,0);
  assert.ok(g.events.some(e=>e.kind==="break"));
  for (let n=0;n<190;n++) {
    tick(g,1,0,256);
    if(q.energy<G.recoverAt) assert.ok(!q.guard);
  }
  assert.ok(q.guard && q.energy>=G.recoverAt);
});
test("full-second idle meter is small; whiffs do not grant hit credit",()=>{
  const a=setup(0,1,500),b=setup(0,1,500);
  // The new jab advances a step. Keep the target beyond the last lunge.
  for(const g of [a,b]){g.players[0].x=70;g.players[1].x=890;}
  tick(a,720);
  for(let i=0;i<24;i++) {tick(b,1,16);tick(b,29);}
  assert.equal(a.players[0].meter,b.players[0].meter);
  assert.ok(a.players[0].meter-M.start<3);
  assert.equal(a.players[0].meter<100,true);
  tick(a,1,4096);assert.ok(!a.cars.length);
});
test("combo meter rewards varied attacks and caps repeated farming",()=>{
  function exercise(moves) {
    const g=setup(),[p,q]=g.players;
    for(const k of moves) {
      p.x=240;q.x=350;tick(g,1,k);tick(g,25);
    }
    return p.meter-M.start;
  }
  assert.ok(exercise([16,32,16,32])>exercise([16,16,16,16])*3);
  assert.ok(exercise([16,16,16,16,16,16,16])<14);
});
test("stretch is manual, stops at 480, and cools down for 5 seconds",()=>{
  for(const distance of [480,481]) {
    const g=setup(1,0,distance),[p,q]=g.players;
    tick(g,365);assert.ok(!p.stretch);
    tick(g,1,2048);
    assert.equal(p.cooldown,360);
    tick(g,12);tick(g,20,16);
    assert.equal(q.hp,distance===480?98:100);
    tick(g,326);
    assert.equal(p.cooldown,2);tick(g,1,2048);
    assert.ok(!p.stretch);tick(g,1);tick(g,1,2048);
    assert.ok(p.stretch);
  }
});
test("Voyah reverses 5–10 seconds after exiting; one impact per pass capped at 25",()=>{
  for(const side of [0,1]) for (const seed of [0,17,100,255,7194,167779]) {
    const g=setup(0,0),p=g.players[side],q=g.players[1-side];
    p.meter=100;g.seed=seed;
    tick(g,1,side?0:4096,side?4096:0);
    let passes=0,stopped=0,returned=0,previous=q.hp;
    for(let i=0;i<980;i++) {
      tick(g,1);
      const car=g.cars[0];
      if(car?.wait&&!stopped) stopped=g.tick;
      if(car?.back&&!returned) returned=g.tick;
      if(q.hp!==previous) passes++;
      previous=q.hp;
      assert.ok(previous>=75);
    }
    assert.ok(returned-stopped>=360 && returned-stopped<=720);
    assert.equal(q.hp,75);
    assert.equal(passes,2);
    assert.equal(g.cars.length,0);
  }
});
test("a jump over the outbound car avoids damage",()=>{
  const g=setup(0,8,210);
  g.players[0].meter=100;
  tick(g,1,4096,4);tick(g,67);
  assert.equal(g.players[1].hp,g.players[1].maxHP);
});
test("next round clears hazards, actors, debuffs and temporary HP",()=>{
  const g=setup(10,14);
  for (const p of g.players) p.meter=100;
  tick(g,1,4096,4096);
  assert.ok(g.players[0].helper && g.players[0].loan);
  g.time=1;tick(g,1);
  assert.equal(g.players[0].helper,undefined);
  assert.equal(g.players[0].loan,undefined);
  tick(g,120);
  assert.equal(g.number,2);
  assert.ok(!g.shots.length && !g.cars.length && !g.scene);
  for(const p of g.players) {
    assert.equal(p.hp,p.maxHP);assert.deepEqual(p.effects,{});
    assert.ok(!p.stun && !p.anger && !p.big && !p.small && !p.horse);
  }
});
test("a buffered hit-stop tap survives a single tick and cannot repeat",()=>{
  const g=setup();
  g.freeze=3;tick(g,1,16);tick(g,20);
  assert.equal(g.players[1].hp,97.6);
  tick(g,30);assert.equal(g.players[1].hp,97.6);
});


test("chip and milk volleys stun exactly when guard breaks",()=>{
  for (const id of [13,16]) {
    const g=setup(id,0,135),[p,q]=g.players;
    p.meter=M.limit;q.energy=S.maxEnergy;
    tick(g,1,4096,256);
    for(let i=0;i<30 && !q.manaLock;i++) tick(g,1,0,256);
    assert.equal(q.stun,D.guardBreak);
    assert.equal(q.effects.guardBreak,D.guardBreak);
    tick(g,3,0,4);
    assert.equal(q.y,0);
    tick(g,D.guardBreak+1);
    assert.equal(q.stun,0);
  }
});
test("paired super bots release the button after a failed grab",()=>{
  for(const id of [6,8]) {
    const g=setup(0,id,135),[q,p]=g.players, brain={};
    p.meter=M.limit;
    tick(g,1,4);
    assert.notEqual(F.bot(g,brain,2),4096);
    tick(g,1,0,4096);
    assert.ok(!g.used[1]);
    tick(g,53);
    assert.equal(F.bot(g,brain,2),4096);
    tick(g,1,0,4096);
    assert.equal(g.scene.owner,1);
  }
});
test("trade interrupts both combos and hit-stop takes the stronger impact in either order",()=>{
  for(const reversed of [false,true]) {
    const g=setup(0,0,91);
    const step=(x,y)=>F.step(g,reversed?[y,x]:[x,y]);
    step(24,0);for(let n=0;n<3;n++)step(0,0);
    step(0,16);for(let n=0;n<4;n++)step(0,0);
    assert.equal(g.freeze,5);
    for(const p of g.players) {
      assert.equal(p.combo,0);assert.equal(p.chain,0);
      assert.ok(p.hp<p.maxHP);
    }
  }
});
test("summon lifetime includes hit-stop from its own wind gusts",()=>{
  const g=setup(10,0),[p,q]=g.players;
  p.meter=M.limit; tick(g,1,4096);
  tick(g,D.summon-1);assert.ok(p.helper && q.hp<100);
  tick(g,1);assert.ok(!p.helper && !p.effects.summon);
});
test("jump kick accepts either key order and hits on descent",()=>{
  for(const first of [64,4,68]){
    const g=setup(0,1,125),[p,q]=g.players;
    tick(g,1,first);tick(g,1,68);
    assert.equal(p.attack,"air");assert.ok(p.y>0);
    tick(g,10,68);assert.equal(q.hp,96);
  }
  const g=setup(0,1,300);
  tick(g,25,6);tick(g,20,70);
  assert.equal(g.fx.attack,"air");assert.ok(g.fx.y>=248 && g.fx.y<330);
});
test("holding direction and jab does not swallow the next two attacks",()=>{
  const g=setup(),p=g.players[0];
  tick(g,1,18);tick(g,1,50);tick(g,1,114);
  const seen=new Set();
  for(let n=0;n<40;n++){tick(g,1,114);seen.add(p.attack)}
  assert.ok(seen.has("body") && seen.has("kick"));
});
