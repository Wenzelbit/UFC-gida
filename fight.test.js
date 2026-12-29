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
    [16, 0, 94],
    [16, 256, 99],
    [16, 8, 100],
    [1024, 256, 86],
    [136, 256, 88],
    [136, 264, 99],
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
  assert.equal(g.players[1].hp, 87);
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
