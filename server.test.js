const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const { createServer } = require("./server");
const Fight = require("./fight");

// Exercise real HTTP connections, including an abrupt SSE disconnect. Nothing
// here reads the room registry or depends on a particular externally bound port.
async function fixture(t, options) {
  const server = createServer(options);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const abort = new AbortController();
  const get = (path, init) => fetch(url + path, { signal: abort.signal, ...init });
  const directory = async () => (await get("/rooms")).json();
  const post = (path, token) => get(path, { method: "POST", headers: { "X-Player": token } });
  t.after(async () => {
    abort.abort();
    const closed = once(server, "close");
    server.close();
    server.closeAllConnections();
    await closed;
  });
  async function stream(id, mode, extra = {}) {
    const params = new URLSearchParams({ id, peer: "test-player-" + id, mode, ...extra });
    const res = await get("/stream?" + params);
    assert.match(res.headers.get("content-type"), /event-stream/);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    async function until(predicate) {
      for (;;) {
        const split = buffer.indexOf("\n\n");
        if (split === -1) {
          const { value, done } = await reader.read();
          assert(!done, "SSE closed before expected event");
          buffer += value;
          continue;
        }
        const msg = buffer.slice(0, split);
        buffer = buffer.slice(split + 2);
        if (!msg.startsWith("data: ")) continue;
        const data = JSON.parse(msg.slice(6));
        if (predicate(data)) return data;
        assert(!data.error, data.error);
      }
    }
    const first = await until(() => true);
    return {
      ...first, until,
      nextGame: async check => (await until(m => m.game && (!check || check(m.game)))).game,
      close: () => reader.cancel(),
      input: (n, k, again = false) => post("/input?" +
        new URLSearchParams({ n, k, code: first.code }) + (again ? "&again" : ""), first.token),
    };
  }
  async function eventually(predicate) {
    for (let i = 0; i < 80; i++) {
      if (predicate(await directory())) return;
      await delay(20);
    }
    assert.fail("room directory failed to converge");
  }
  return { stream, directory, post, eventually, get };
}
const timeout = { timeout: 8000 };

test("cancellation, duplicates across modes, and queue cleanup on lost connection", timeout, async t => {
  const { stream, directory, post, eventually } = await fixture(t);
  const a = await stream(0, "queue");
  assert.equal(a.queue, 1);
  assert.match((await stream(0, "queue")).error, /уже/);
  assert.match((await stream(0, "create")).error, /уже/);
  assert.deepEqual(await directory(), { rooms: [], queue: 1 });
  assert.equal((await post("/leave", a.token)).status, 204);
  assert.equal((await directory()).queue, 0);
  const b = await stream(0, "queue");
  await b.close();
  await eventually(data => data.queue === 0);
});

test("quick match assigns every participant to exactly one common two-player session", timeout, async t => {
  const { stream, directory } = await fixture(t);
  const clients = await Promise.all([0, 3, 5, 16].map(id => stream(id, "queue")));
  const sessions = new Map();
  for (const c of clients) {
    const { code, seat } = await c.until(m => m.code);
    const g = await c.nextGame();
    assert.match(code, /^\d{6}$/);
    if (!sessions.has(code)) sessions.set(code, []);
    sessions.get(code).push({ seat, g });
  }
  assert.equal(sessions.size, 2);
  const ids = [];
  for (const pair of sessions.values()) {
    assert.deepEqual(pair.map(p => p.seat).sort(), [0, 1]);
    assert.deepEqual(pair[0].g, pair[1].g);
    ids.push(...pair[0].g.ids);
  }
  assert.deepEqual(ids.sort((a,b) => a-b), [0,3,5,16]);
  assert.deepEqual(await directory(), { rooms: [], queue: 0 });
  assert.match((await stream(0, "queue")).error, /уже/);
});

test("public and private discovery, late join, spectator access, sync and 14-bit controls", timeout, async t => {
  const { stream, directory, eventually } = await fixture(t);
  const hidden = await stream(8, "create", { visibility: "private" });
  assert.deepEqual((await directory()).rooms, []);
  const invited = await stream(9, "join", { code: hidden.code });
  assert.equal(invited.seat, 1);
  assert.deepEqual((await directory()).rooms, []);
  const host = await stream(11, "create", { visibility: "public", name: "  Тест  42 ", arena: 6 });
  const code = host.code;
  const room = async () => (await directory()).rooms[0];
  assert.deepEqual(await room(), { name: "Тест 42", code, arena: 6, players: 1,
    maxPlayers: 2, spectators: 0, maxSpectators: 8, status: "waiting" });
  assert.match((await stream(11, "join", {code})).error, /уже/);
  assert.match((await stream(2, "watch", {code})).error, /не начался/);
  const guest = await stream(1, "play", {code});
  assert.equal(guest.seat, 1);
  assert.match((await stream(2, "play", {code})).error, /занято/);
  const audience = await stream(2, "watch", {code});
  assert.equal(audience.seat, 2);
  assert.equal((await audience.input(1, 2048)).status, 404);
  assert.equal((await room()).spectators, 1);
  assert.equal((await room()).players, 2);
  assert.equal((await room()).status, "playing");
  assert.equal((await host.input(2, 8192 | 16384)).status, 204);
  await host.input(1, 0); // Simulate out-of-order release. The later key must prevail.
  await guest.input(1, 1);
  const snapshots = await Promise.all([host, guest, audience].map(c =>
    c.nextGame(g => g.players[0].prev === 8192 && g.players[1].prev === 1)));
  assert.equal(snapshots[0].arena, 6);
  assert.deepEqual(snapshots[0], snapshots[1]);
  assert.deepEqual(snapshots[1], snapshots[2]);
  await audience.close();
  await eventually(d => d.rooms[0]?.spectators === 0);
  await guest.close();
  assert.match((await host.until(m => m.error)).error, /вышел/);
  assert.deepEqual((await directory()).rooms, []);
  assert.match((await stream(11, "join", {code})).error, /не найдена/);
});

test("rematch requires both votes, resets controls, preserves fighters and arena, then expires", timeout, async t => {
  const fight = { ...Fight, create(...args) {
    const g = Fight.create(...args);
    g.intro = 0;
    g.wins[0] = 2;
    g.end = 4;
    return g;
  } };
  const { stream, directory } = await fixture(t, { fight, rematchMs: 650 });
  const a = await stream(0, "create", { visibility: "public", arena: 7 });
  const b = await stream(1, "join", { code: a.code });
  await Promise.all([a.nextGame(g => g.done), b.nextGame(g => g.done)]);
  await a.input(1, 0, true);
  await a.input(2, 0, true);
  assert.equal((await directory()).rooms[0].status, "finished");
  await b.input(1, 0, true);
  const again = await a.nextGame(g => !g.done);
  assert.deepEqual(again.ids, [0, 1]);
  assert.equal(again.arena, 7);
  assert.equal(again.tick, 0);
  assert.deepEqual(again, await b.nextGame(g => !g.done));
  assert.match((await a.until(m => m.error)).error, /реванша/);
  assert.equal((await directory()).rooms.length, 0);
});

test("unresponsive sessions expire and responsive idle sessions still have a deadline", timeout, async t => {
  const { stream, post, directory } = await fixture(t, { waitMs: 1100, pingMs: 60, idleMs: 500 });
  const unresponsive = await stream(7, "queue");
  const host = await stream(4, "create", { visibility: "public" });
  async function watch() {
    for (;;) {
      const m = await host.until(m => m.ping || m.error);
      if (m.error) return m.error;
      await post("/alive", host.token);
    }
  }
  const [disconnected, timedOut] = await Promise.all([unresponsive.until(m => m.error), watch()]);
  assert.match(disconnected.error, /соединение/);
  assert.match(timedOut, /ожидания соперника/);
  assert.deepEqual(await directory(), { rooms: [], queue: 0 });
});

test("only client assets are published and /rooms is uncached", timeout, async t => {
  const { get } = await fixture(t);
  for (const path of ["/", "/lobby.js", "/lobby.css", "/fight.js", "/balance.js",
    "/art-roster.js", "/cast.js", "/effects.js", "/sound.js"])
    assert.equal((await get(path, { method: "HEAD" })).status, 200);
  for (const path of ["/laugh.mp3", "/lipton.mp3", "/burp.mp3"]) {
    const res = await get(path, { method: "HEAD" });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "audio/mpeg");
  }
  assert.equal((await get("/server.js")).status, 404);
  assert.equal((await get("/rooms")).headers.get("cache-control"), "no-store");
});

test("abandoned fight closes even if both tabs remain open; a spectator cannot keep it alive", timeout, async t => {
  const { stream, directory } = await fixture(t, { inactiveMs: 400 });
  const a = await stream(0, "create", { visibility: "public" });
  const b = await stream(1, "play", { code: a.code });
  const viewer = await stream(2, "watch", { code: a.code });
  for (const c of [a, b, viewer])
    assert.match((await c.until(m => m.error)).error, /бездействия/);
  assert.deepEqual(await directory(), { rooms: [], queue: 0 });
});

for(const size of [4,8,16])test("LAN cup of "+size+" advances every winner to a single final",timeout,async t=>{
  const fight={...Fight,step(g){g.wins=[0,2];g.winner=1;g.done=true;}};
  const {stream,get,directory}=await fixture(t,{fight,cupDelay:20});
  const first=await stream(0,"cup",{size,nick:"Player 0"});
  const {cup}=await first.until(m=>m.cup);
  const clients=[first];
  assert.equal((await (await get("/cups")).json())[0].count,1);
  for(let i=1;i<size;i++)clients.push(await stream(i,"cup",{code:cup.code,nick:"Player "+i}));
  const board=(await first.until(m=>m.cup?.champion!=null)).cup;
  assert.equal(board.games.length,size-1);
  assert.equal(new Set(board.games.filter(m=>!m.round).flatMap(m=>m.players)).size,size);
  for(const m of board.games){
    assert.equal(m.winner,m.players[1]);
    assert.deepEqual(m.wins,[0,m===board.games.at(-1)?3:2]);
  }
  assert.equal(board.champion,board.games.at(-1).winner);
  const scores=await (await get("/leaders")).json();
  assert.equal(scores.find(r=>r.cups===1).nick,board.roster.find(p=>p.number===board.champion).nick);
  assert.equal(scores.reduce((n,r)=>n+r.wins,0),2*(size-2)+3);
  assert.deepEqual((await directory()).rooms,[]);
  assert.deepEqual(await (await get("/cups")).json(),[]);
});
test("cup rejects duplicates, releases vacancies and awards a walkover on disconnect",timeout,async t=>{
  const {stream,post}=await fixture(t,{cupDelay:20});
  const a=await stream(1,"cup",{size:4,nick:"Вадим"});
  const {code}=(await a.until(m=>m.cup)).cup;
  assert.match((await stream(2,"cup",{code,nick:"вадим"})).error,/занято/);
  const b=await stream(2,"cup",{code,nick:"Б"});
  await post("/leave",b.token);
  const players=[a];
  for(let n=3;n<=5;n++)players.push(await stream(n,"cup",{code,nick:"П"+n}));
  const {cup}=await a.until(m=>m.cup?.games.length);
  const game=cup.games.find(m=>m.players.includes(cup.you));
  const rival=players[cup.roster.findIndex(p=>p.number===game.players.find(i=>i!==cup.you))];
  await a.nextGame();
  const watcher=await stream(6,"cup",{code});
  await watcher.until(m=>m.cup&&!m.cup.you);
  assert.equal((await post("/cup?action="+game.key,watcher.token)).status,204);
  await watcher.nextGame();
  assert.equal((await watcher.input(1,16)).status,404);
  assert.equal((await post("/cup?action=grid",watcher.token)).status,204);
  await watcher.until(m=>m.cup&&!m.cup.watch);
  await post("/leave",rival.token);
  const status=await a.until(m=>m.cup?.games.some(b=>b.state==="walkover"));
  assert.equal(status.cup.games.find(b=>b.state==="walkover").winner,cup.you);
});

test("LAN ranking stores only completed player results and survives restart",timeout,async t=>{
  const fs=require("node:fs");
  const dir=fs.mkdtempSync(require("node:os").tmpdir()+"/gida-");
  const scoresFile=dir+"/scores.json";
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const fight={...Fight,step(g){g.players[1].dealt=99.5;g.winner=1;g.done=true;}};
  const {stream}=await fixture(t,{fight,scoresFile});
  const a=await stream(0,"create",{nick:"Ира"});
  await stream(1,"join",{code:a.code,nick:"Вова"});
  await a.nextGame(g=>g.done);
  const {get}=await fixture(t,{scoresFile});
  assert.deepEqual(await (await get("/leaders")).json(),[
    {nick:"Ира",wins:0,cups:0,damage:0},{nick:"Вова",wins:1,cups:0,damage:99.5}
  ]);
});

test("both clients see one draw from their two map nominations",timeout,async t=>{
  const {stream}=await fixture(t);
  const a=await stream(0,"create",{arena:25});
  const b=await stream(1,"join",{arena:8,code:a.code});
  const games=await Promise.all([a,b].map(c=>c.nextGame(()=>true)));
  assert.deepEqual(games[0].votes,[25,8]);
  assert.ok(games[0].votes.includes(games[0].arena));
  assert.equal(games[0].arena,games[1].arena);
});
