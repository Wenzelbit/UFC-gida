const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("./fight");
function setup() {
  const g = F.create();
  g.intro = 0;
  g.players[0].x = 400;
  g.players[1].x = 500;
  return g;
}
function tick(g, n, k = 0, b = 0) {
  for (let i = 0; i < n; i++) F.step(g, [k, b]);
}
test("block, duck, throw and low guard", () => {
  for (const [a, b, hp] of [
    [16, 0, 97.6],
    [16, 256, 100],
    [16, 8, 100],
    [1024, 256, 95],
    [136, 256, 96],
    [136, 264, 100],
  ]) {
    const g = setup();
    tick(g, 18, a, b);
    assert.equal(g.players[1].hp, hp);
  }
});
test("down forward punch, projectile and energy", () => {
  const g = setup();
  tick(g, 1, 8);
  tick(g, 1, 2);
  tick(g, 20, 16);
  assert.equal(g.players[1].hp, 96);
  assert.ok(g.players[0].energy < 80);
});
test("two wins and finisher", () => {
  const g = setup();
  for (let n = 0; n < 2; n++) {
    g.players[1].hp = 1;
    tick(g, 5, 16);
    assert.equal(g.wins[0], n + 1);
    if (!n) {
      tick(g, g.end);
      tick(g, g.intro);
      g.players[0].x = 400;
      g.players[1].x = 500;
    }
  }
  assert.ok(g.dizzy);
  tick(g, 1, 2048);
  assert.ok(!g.finish);
  for(const key of [8,16,2048])tick(g,1,key);
  assert.ok(g.finish);
  tick(g, g.end);
  assert.ok(g.done);
});
test("time limit compares health", () => {
  const g = setup();
  g.time = 1;
  g.players[0].hp = 99;
  tick(g, 1);
  assert.equal(g.winner, 1);
});
test("AI approaches at every level", () => {
  for (let l = 0; l < 3; l++) {
    let g = F.create(),
      brain = { wait: 0 };
    g.intro = 0;
    g.players[1].energy = 0;
    F.step(g, [0, F.bot(g, brain, l)]);
    assert.ok(g.players[1].x < 701);
  }
});
test("Voyah hits through guard, knocks down and stays spent across rounds", () => {
  const g = F.create(F.jackson, 1);
  g.players[0].meter = 100;
  g.intro = 0;
  const q = g.players[1];
  tick(g, 48, 4096, 256);
  assert.equal(q.hp, 82);
  assert.ok(q.knocked && q.y > 0);
  tick(g, 30);
  assert.ok(!q.y && q.stun > 0);
  g.time = 1;
  tick(g, 207);
  assert.equal(g.number, 2);
  tick(g, 80, 4096);
  assert.equal(g.players[1].hp, 100);
  assert.ok(!F.ready(g.players[0]));
  assert.equal(g.cars.length, 0);
});
test("Jackson works on the right, drone and car both travel correctly", () => {
  const g = F.create(0, F.jackson);
  g.players[1].meter = 100;
  g.intro = 0;
  tick(g, 75, 0, 2048);
  assert.equal(g.players[0].hp, 96);
  tick(g, 2, 0, 4096);
  assert.ok(g.cars[0].x < 20);
  tick(g, 60);
  assert.equal(g.players[0].hp, 78);
  assert.equal(g.players[1].hp, 100);
});
test("all fighters have a special and only Jackson can call a car", () => {
  for (let id = 0; id < F.names.length; id++) {
    const g = F.create(id, 1);
    g.intro = 0;
    g.players[0].meter=100;
    g.players[0].x=590;
    tick(g, 1, 4096);
    assert.equal(g.cars.length, id === F.jackson ? 1 : 0);
    assert.equal(g.used[0], id!==7);
    const next = match(id);
    tick(next, 1, 2048);
    assert.ok(F.titles[F.skills[id]]);
    assert.ok(next.players[0].attack);
  }
});
function match(a, b = 0) {
  const g = F.create(a, b);
  for(const p of g.players) p.meter=100;
  g.intro = 0;
  return g;
}
test("26 active fighters, no duplicate slots", () => {
  assert.equal(new Set(F.names).size, 26);
  assert.equal(F.names[15], "ИВАНЫЧ");
  assert.equal(F.names[16], "СОКОЛОВ");
});
test("stretch punches and kicks reach exactly half the arena and then expire", () => {
  for (const attack of [16, 32, 64, 128, 24, 40, 136]) {
    const g = match(1);
    g.players[0].x = 67;
    g.players[1].x = 547;
    tick(g, 10, 2048);
    tick(g, 18, attack);
    assert.ok(g.players[1].hp < 100);
    tick(g, 333);
    assert.equal(g.players[0].stretch, 0);
    const hp = g.players[1].hp;
    tick(g, 18, attack);
    assert.equal(g.players[1].hp, hp);
  }
});
test("egg hits for double damage in giant form, expires after ten seconds", () => {
  const g = match(14);
  tick(g, 1, 4096 | 8);
  tick(g, 75, 2048);
  assert.equal(g.players[1].hp, 92);
  tick(g, 645);
  assert.equal(g.players[0].big, 0);
  tick(g, 75, 2048);
  assert.equal(g.players[1].hp, 88);
});
test("teleport behind either player even when cornered", () => {
  for (const side of [0, 1]) {
    const g = match(15, 15);
    const q = g.players[1 - side];
    q.x = side ? 66 : 894;
    tick(g, 2, side ? 0 : 2048, side ? 2048 : 0);
    assert.ok((g.players[side].x - q.x) * q.dir < 0);
    assert.ok(g.players[side].x >= 66 && g.players[side].x <= 894);
  }
});
test("shout damages and stuns once", () => {
  const g = match(15);
  tick(g, 1, 4096);
  assert.equal(g.players[1].hp, 90);
  assert.equal(g.players[1].stun, 72);
  tick(g, 120);
  tick(g, 1, 4096);
  assert.equal(g.players[1].hp, 90);
});
test("horse absorbs damage, allows whip from saddle, passes excess to rider", () => {
  const g = match(8);
  tick(g, 1, 4096 | 8);
  tick(g, 23, 2048);
  assert.equal(g.players[1].hp, 95);
  assert.equal(g.players[0].horse, 20);
  g.players[0].horse = 10;
  tick(g, 30);
  tick(g, 60, 0, 4096);
  assert.equal(g.players[0].hp, g.players[0].maxHP-8);
  assert.equal(g.players[0].horse, 0);
});
test("mini form ignores punches, throw, whip, projectiles, car and shout but not kicks", () => {
  for (const [id, key] of [
    [0, 16],
    [0, 24],
    [0, 40],
    [0, 32],
    [0, 1024],
    [0, 2048],
    [0, 4096],
    [8, 2048],
    [15, 4096],
    [14, 2048],
    [0, 64],
    [0, 128],
    [0, 136],
  ]) {
    const g = match(id, 12);
    g.players[0].x = 600;
    tick(g, 1, 0, 4096);
    tick(g, 76, key);
    assert.equal(g.players[1].hp < g.players[1].maxHP, [64, 128, 136].includes(key));
  }
  const g = match(12);
  tick(g, 1, 4096);
  g.time = 1;
  tick(g, 120);
  assert.equal(g.players[0].small, false);
});
test("special cannot be repeated during its two second cooldown", () => {
  const g = match(0);
  tick(g, 1, 2048);
  tick(g, 60);
  tick(g, 1, 2048);
  assert.equal(g.players[0].attack, "");
  tick(g, 83);
  tick(g, 1, 2048);
  assert.equal(g.players[0].attack, "fire");
});
test("point blank egg is visible before a single shell break on block", () => {
  const g = match(14);
  g.players[0].x = 610;
  tick(g, 19, 2048, 256);
  assert.equal(g.shots[0].egg, true);
  assert.equal(g.splats.length, 0);
  tick(g, 5, 0, 256);
  assert.equal(g.splats.length, 1);
  assert.equal(g.players[1].hp, 100);
  tick(g, 44);
  assert.equal(g.splats.length, 0);
});
test("horse strides depend on travel, voice and arena persist across rounds", () => {
  const g = F.create(8, 15, 3, 4);
  g.intro = 0;
  for(const p of g.players) p.meter=100;
  tick(g, 1, 4096 | 8);
  tick(g, 10, 2);
  const phase = g.players[0].stride;
  assert.ok(phase > 0);
  tick(g, 5);
  assert.equal(g.players[0].stride, phase);
  tick(g, 1, 0, 4096);
  assert.equal(g.players[1].line, 4);
  g.time = 1;
  tick(g, 135);
  assert.equal(g.arena, 3);
  assert.equal(g.voice, 0);
});
test("horse bites on approach from either side, with a two-second cooldown",()=>{
  for(const side of [0,1]){
    const g=match(8,8),p=g.players[side],q=g.players[1-side];
    tick(g,1,side?0:4104,side?4104:0);
    assert.ok(p.horse);
    q.x=p.x+p.dir*(F.balance.stats.biteRange+1);
    tick(g,1);
    assert.equal(q.hp,q.maxHP);
    tick(g,1,side?2:0,side?0:1);
    assert.equal(q.hp,q.maxHP-3);
    assert.equal(g.events.at(-1).attack,"bite");
    tick(g,2*F.hz-1);
    assert.equal(q.hp,q.maxHP-3);
    tick(g,1);
    assert.equal(q.hp,q.maxHP-6);
    p.horse=0;
    tick(g,2*F.hz);
    assert.equal(q.hp,q.maxHP-6);
  }
});
test("horse bite respects guard, jumping and mini form",()=>{
  for(const mode of ["guard","jump","mini"]){
    const g=match(8,12),[p,q]=g.players;
    q.x=p.x+120;
    if(mode==="jump")q.y=155;
    if(mode==="mini")q.small=true;
    tick(g,1,4104,mode==="guard"?256:0);
    assert.equal(q.hp,q.maxHP);
    assert.equal(!!p.effects.biteCooldown,mode==="guard");
    if(mode==="guard")assert.ok(g.events.at(-1).blocked);
  }
});

test("shuffle reverses on retreat and stops at the wall", () => {
  const g = setup(), [p,q] = g.players;
  q.x = 700;
  tick(g, 3, 2, 1);
  assert.equal(p.footwork, p.x - 400);
  assert.equal(q.footwork, 700 - q.x);
  tick(g, 3, 1, 2);
  assert.equal(p.footwork, 0);
  assert.equal(q.footwork, 0);
  p.x = 66;
  tick(g, 3, 1);
  assert.equal(p.footwork, 0);
});

test("every finisher runs through its own cues and announces once on either seat",()=>{
  for(let id=0;id<F.names.length;id++){
    const seat=id%2;
    const g=F.create(id,id);
    g.intro=0;g.wins[seat]=1;g.players[1-seat].hp=0;
    F.step(g,[0,0]);
    assert.ok(g.dizzy);
    for(const k of [8,16,2048])F.step(g,seat?[0,k]:[k,0]);
    assert.ok(g.finish);
    const cues=[];
    while(!g.done && g.tick<500){
      F.step(g,[0,0]);
      for(const e of g.events)if(e.tick===g.tick&&e.kind==="final"){
        assert.equal(e.owner,seat);
        cues.push(e.cue);
      }
    }
    assert.ok(g.done && g.wins[seat]===2 && cues.length>=3);
    assert.deepEqual(cues.filter(v=>v==="fatality"),["fatality"]);
  }
});
