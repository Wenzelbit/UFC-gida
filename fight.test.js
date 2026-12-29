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
    [16, 0, 98],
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
      tick(g, 210);
      g.players[0].x = 400;
      g.players[1].x = 500;
    }
  }
  tick(g, 12, 2048);
  assert.ok(g.finish);
  tick(g, 150);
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
  assert.ok(g.used[0]);
  assert.equal(g.cars.length, 0);
});
test("Jackson works on the right, drone and car both travel correctly", () => {
  const g = F.create(0, F.jackson);
  g.intro = 0;
  tick(g, 75, 0, 2048);
  assert.equal(g.players[0].hp, 96);
  tick(g, 2, 0, 4096);
  assert.ok(g.cars[0].x < 0);
  tick(g, 60);
  assert.equal(g.players[0].hp, 78);
  assert.equal(g.players[1].hp, 100);
});
test("all fighters have a special and only Jackson can call a car", () => {
  for (let id = 0; id < F.names.length; id++) {
    const g = F.create(id, 1);
    g.intro = 0;
    tick(g, 1, 4096);
    assert.equal(g.cars.length, id === F.jackson ? 1 : 0);
    assert.equal(g.used[0], Boolean(F.ult[id]));
    tick(g, id === 11 ? 145 : id === 16 ? 80 : 6);
    tick(g, 1, 2048);
    assert.ok(F.titles[F.skills[id]]);
    assert.ok(g.players[0].attack);
  }
});
function match(a, b = 0) {
  const g = F.create(a, b);
  g.intro = 0;
  return g;
}
test("18 active fighters, no duplicate slots", () => {
  assert.equal(new Set(F.names).size, 18);
  assert.equal(F.names[15], "ИВАНЫЧ");
});
test("stretch punches and kicks reach across the arena for five seconds", () => {
  for (const attack of [16, 32, 64, 128, 24, 136]) {
    const g = match(1);
    g.players[0].x = 67;
    g.players[1].x = 880;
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
  tick(g, 1, 4096);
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
  tick(g, 1, 4096);
  tick(g, 23, 2048);
  assert.equal(g.players[1].hp, 95);
  assert.equal(g.players[0].horse, 20);
  g.players[0].horse = 10;
  tick(g, 30);
  tick(g, 60, 0, 4096);
  assert.equal(g.players[0].hp, 92);
  assert.equal(g.players[0].horse, 0);
});
test("mini form ignores punches, throw, whip, projectiles, car and shout but not kicks", () => {
  for (const [id, key] of [
    [0, 16],
    [0, 24],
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
    assert.equal(g.players[1].hp < 100, [64, 128, 136].includes(key));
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
  tick(g, 1, 4096);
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
test("toast cycles ten variants and mixes reusable controls for five seconds", () => {
  for (let i = 0; i < 10; i++) {
    const g = F.create(5, 1, 2, 0, i);
    g.intro = 0;
    tick(g, 1, 4096);
    const [p, q] = g.players;
    assert.equal(p.toastId, i);
    assert.equal(g.toastIndex, (i + 1) % 10);
    assert.equal(q.drunk, 360);
    const changes = new Set();
    for (let n = 0; n < 12; n++) {
      tick(g, 1, 0, 1 << n);
      assert.notEqual(q.prev, 1 << n);
      changes.add(q.prev);
    }
    assert.equal(changes.size, 12);
    tick(g, 348);
    assert.equal(q.drunk, 0);
    tick(g, 1, 0, 1);
    assert.equal(q.prev, 1);
  }
});
test("liquor pool only hurts grounded opponent on the spot, expires", () => {
  const g = match(5);
  const [p, q] = g.players;
  q.x = p.x + 105;
  tick(g, 10, 2048);
  assert.equal(q.hp, 98);
  assert.equal(p.hp, 100);
  tick(g, 36);
  assert.equal(q.hp, 96);
  q.x = 720;
  tick(g, 40);
  assert.equal(q.hp, 96);
  q.x = p.x + 105;
  tick(g, 1, 0, 4);
  assert.equal(q.hp, 96);
  q.x = 720;
  tick(g, 240);
  assert.equal(g.pools.length, 0);
});
test("master form requires both thresholds, replaces spill, stacks exact fractions", () => {
  const g = match(5);
  const [p, q] = g.players;
  p.hp = 31;
  tick(g, 1);
  assert.equal(p.master, false);
  p.energy = 98;
  p.hp = 30;
  tick(g, 1);
  assert.equal(p.master, false);
  tick(g, 10);
  assert.ok(p.master);
  tick(g, 12, 2048);
  assert.ok(g.shots[0].food);
  assert.equal(g.pools.length, 0);
  tick(g, 55);
  assert.equal(q.hp, 92.5);
  q.x = p.x + 108;
  tick(g, 10, 0, 32);
  assert.equal(p.hp, 28.5);
  tick(g, 25);
  assert.ok(p.master);
});
test("SMS removes Polekhina, heals over 144 ticks, debuff lasts 360 ticks", () => {
  for (const id of [0, 1]) {
    const g = match(id ? 0 : 11, id ? 11 : 0);
    const p = g.players[id],
      q = g.players[1 - id];
    p.hp = 32;
    const run = (n, k = 0, b = 0) => tick(g, n, id ? b : k, id ? k : b);
    run(1, 4096, 4096);
    assert.equal(p.away, 144);
    run(72, 16);
    assert.equal(p.attack, "");
    assert.equal(p.hp, 57);
    assert.equal(q.weak, 0);
    run(72);
    assert.equal(p.hp, 82);
    assert.equal(q.weak, 360);
    q.x = p.x + (id ? -105 : 105);
    run(9, 0, 32);
    assert.equal(p.hp, 80.5);
    run(351);
    assert.equal(q.weak, 0);
  }
});
test("SMS is capped, and pool cannot damage an absent fighter", () => {
  const g = match(5, 11);
  const [p, q] = g.players;
  q.x = p.x + 105;
  q.hp = 83;
  tick(g, 1, 2048, 4096);
  tick(g, 80);
  assert.equal(q.hp, 100);
  assert.equal(q.burn, undefined);
});
test("Galaxy Fold launches left and right through block and stuns exactly one second", () => {
  for (const id of [0, 1]) {
    const g = match(id ? 0 : 11, id ? 11 : 0);
    const q = g.players[1 - id];
    tick(g, 11, id ? 256 : 2048, id ? 2048 : 256);
    assert.equal(q.stun, 72);
    tick(g, 14);
    assert.equal(q.x, id ? 66 : 894);
    tick(g, 58);
    assert.equal(q.stun, 0);
  }
});
test("Moiseev drinks tea gradually, caps HP and cannot stack it", () => {
  for (const hp of [51, 96]) {
    const g = match(16),
      p = g.players[0];
    p.hp = hp;
    tick(g, 27, 2048);
    assert.equal(p.hp, hp);
    tick(g, 36);
    assert.equal(p.hp, hp + 1);
    tick(g, 396, 2048);
    assert.equal(p.hp, Math.min(100, hp + 12));
    assert.ok(p.cooldown > 0);
  }
});
test("Prayer delays lightning, then censer adds five only to clean hits and resets on round change", () => {
  const g = match(16),
    [p, q] = g.players;
  tick(g, 71, 4096);
  assert.equal(q.hp, 100);
  tick(g, 1);
  assert.equal(q.hp, 88);
  assert.ok(p.censer);
  tick(g, 40);
  p.x = q.x - 105;
  tick(g, 20, 16, 256);
  assert.equal(q.hp, 88);
  tick(g, 8);
  tick(g, 20, 16);
  assert.equal(q.hp, 81);
  g.time = 1;
  tick(g, 120);
  assert.equal(g.players[0].censer, false);
  assert.ok(g.used[0]);
});
test("SMS can dodge lightning on the strike tick from either side", () => {
  for (const side of [0, 1]) {
    const g = side ? match(11, 16) : match(16, 11);
    const keys = [0, 0];
    keys[side] = 4096;
    tick(g, 71, ...keys);
    keys.reverse();
    tick(g, 1, ...keys);
    const q = g.players[1 - side];
    assert.equal(q.hp, 100);
    assert.equal(q.bolt, 0);
    assert.ok(g.players[side].censer);
  }
});
test("Kuzin bus intro only before the opening round", () => {
  const g = F.create(0, 17);
  assert.equal(g.intro, 270);
  tick(g, 270);
  assert.equal(g.time, F.hz * 60);
  g.time = 1;
  tick(g, 117);
  assert.equal(g.intro, 90);
});
test("Perfume hits for 20 and five ticks of two, block and range protect", () => {
  for (const [distance, block] of [
    [250, 0],
    [250, 256],
    [350, 0],
  ]) {
    const g = match(17),
      [p, q] = g.players;
    q.x = p.x + distance;
    tick(g, 11, 2048, block);
    const hit = !block && distance <= 310;
    assert.equal(q.hp, hit ? 80 : 100);
    for (let n = 1; n <= 5; n++) {
      tick(g, 72);
      assert.equal(q.hp, hit ? 80 - 2 * n : 100);
    }
    assert.equal(q.poison, 0);
    assert.ok(p.cooldown > 0);
  }
});
test("All five random perfumes activate, apply and expire after five seconds", (t) => {
  const random = t.mock.method(Math, "random");
  for (const [i, s] of F.scents.entries()) {
    random.mock.mockImplementation(() => (i + 0.5) / F.scents.length);
    const g = match(17),
      [p, q] = g.players;
    p.energy = 42;
    p.hp = 60;
    q.x = p.x + 110;
    tick(g, 1, 4096);
    assert.equal(p.buff, s.key);
    assert.equal(p.scent, i);
    if (s.key === "speed") {
      const x = p.x;
      tick(g, 1, 2);
      assert.ok(p.x - x > 6);
    } else if (s.key === "energy") {
      tick(g, 3, 513);
      tick(g, 1, 2048);
      assert.equal(p.energy, 100);
    } else if (s.key === "ghost") {
      assert.equal(F.bot(g, {}, 2), 1);
    } else {
      tick(g, 6, 16);
      assert.equal(q.hp, s.key === "power" ? 96 : 98);
      assert.equal(p.hp, s.key === "vampire" ? 61 : 60);
    }
    tick(g, 360 - g.tick);
    assert.ok(p.buff);
    tick(g, 1);
    assert.equal(p.buff, "");
    assert.ok(g.used[0]);
  }
});
test("Moiseev color effect lasts three seconds and leaves the censer", () => {
  const g = match(16);
  tick(g, 216, 4096);
  assert.ok(g.players[0].judgment);
  tick(g, 1);
  assert.equal(g.players[0].judgment, 0);
  assert.ok(g.players[0].censer);
});
