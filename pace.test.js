const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./fight");

function mash(id, until) {
  const g = F.create(id, 1, 0, 0, 77);
  g.intro = 0;
  const [p, q] = g.players;
  q.x = F.balance.stats.right;
  p.x = q.x - 100;
  q.hp = 1000;
  let hits = 0;
  for (let t = 0; t < 300; t++) {
    F.step(g, [t % 5 ? 0 : 17, 0]);
    if (g.events.some(e => e.tick === g.tick && e.kind === "hit")) hits++;
    if (until(p)) return {g, p, q, hits};
  }
  assert.fail("No recovery for fighter " + id);
}

test("back + punch gives the cornered player a reply after five contacts", () => {
  for (let id = 0; id < 26; id++) {
    const {g, p, q, hits} = mash(id, p => p.restUntil);
    assert.equal(hits, 5);
    const attack = p.attackId;
    let freeTicks = 0;
    while (g.clock + 1 < p.restUntil) {
      F.step(g, [g.tick % 2 ? 17 : 0, 0]);
      assert.equal(p.attackId, attack);
      if (!q.stun && !g.freeze) freeTicks++;
    }
    assert.ok(freeTicks >= 12);
  }
});

test("Makarov tires for two seconds after seven hits", () => {
  const {p, g, hits} = mash(6, p => p.tiredUntil);
  assert.equal(hits, 7);
  assert.equal(p.tiredUntil - g.clock, 144);
});

test("every fighter respawns at their own cap and timeout compares percentages", () => {
  for (const [id, name] of F.names.entries()) {
    const g=F.create(id,1);
    g.intro=0;
    const [p,q]=g.players;
    assert.equal(p.hp,F.balance.roster[id].hp,name);
    assert.equal(p.hp,p.maxHP);
    p.hp*=.5;
    q.hp*=.5;
    g.time=1;
    F.step(g,[0,0]);
    assert.equal(g.winner,-1,name);
    for(let i=0;i<130;i++)F.step(g,[0,0]);
    assert.equal(g.players[0].hp,p.maxHP,name);
  }
});

test("five corner sweeps force a one-second recovery",()=>{
  const g=F.create(0,1),[p,q]=g.players;
  g.intro=0;q.x=F.balance.stats.right;p.x=q.x-100;
  let hits=0;
  for(let t=0;t<300&&!p.restUntil;t++){
    F.step(g,[t%5?0:136,0]);
    if(g.events.some(e=>e.tick===g.tick&&e.kind==="hit"))hits++;
  }
  assert.equal(hits,5);
  assert.equal(p.restUntil-g.clock,F.hz);
  const attack=p.attackId;
  let free=0;
  while(g.clock+1<p.restUntil){
    F.step(g,[g.tick%2?136:0,0]);
    assert.equal(p.attackId,attack);
    if(!q.stun&&!g.freeze)free++;
  }
  assert.ok(free>=12);
});
