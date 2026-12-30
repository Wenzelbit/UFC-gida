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

test("v2 input suffix restores missing 11, ignores duplicate 12, preserves 2 taps and neutral",timeout,async t=>{
  const {stream,post}=await fixture(t);
  const a=await stream(5,"create"),b=await stream(8,"join",{code:a.code});
  await b.nextGame(g=>!g.intro);
  const send=(n,k,h="")=>post("/input?"+new URLSearchParams({code:a.code,n,k,h,v:2}),a.token);
  await send(10,2);await send(12,2,"2,0");await send(11,32);await send(12,64);await send(13,0);
  const event=await a.until(m=>m.ack?.[0]===13);
  assert.ok(event.game.events.some(e=>e.kind==="quick"));
  assert.equal(event.game.players[0].physical,0);assert.equal(event.game.players[0].attack,"");
  assert.equal(event.applied[0],event.raw.findLast(v=>v[1]===0)[0]-(event.game.tick-event.applied[0]));
  await send(15,0);await send(14,32);await send(16,0);
  assert.equal((await a.until(m=>m.ack?.[0]===16)).game.players[0].attack,"");
});
test("team room refuses duel, admits a legal trio, preserves changes for spectator",timeout,async t=>{
  const {stream}=await fixture(t);
  const a=await stream(5,"create",{team:"5,7,9"});
  const denied=await stream(2,"join",{code:a.code});assert.ok(denied.error);
  const b=await stream(8,"join",{code:a.code,team:"8,11,0"});await b.nextGame(g=>!g.intro);
  await a.input(1,16384);
  await b.nextGame(g=>!!g.teams[0].tag);
  const v=await stream(3,"watch",{code:a.code});
  const snap=await v.nextGame(g=>g.ids[0]===7);
  assert.equal(snap.teams[0].bench[0].id,5);assert.ok(snap.teams[0].lock>0);
  await a.input(2,0);
});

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
  const host = await stream(11, "create", { visibility: "public", name: "  Тест  42 ", arena: 2 });
  const code = host.code;
  const room = async () => (await directory()).rooms[0];
  assert.deepEqual(await room(), { name: "Тест 42", code, arena: 2, players: 1,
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
  assert.equal(snapshots[0].arena, 2);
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
  const a = await stream(0, "create", { visibility: "public", arena: 5 });
  const b = await stream(1, "join", { code: a.code });
  await Promise.all([a.nextGame(g => g.done), b.nextGame(g => g.done)]);
  await a.input(1, 0, true);
  await a.input(2, 0, true);
  assert.equal((await directory()).rooms[0].status, "finished");
  await b.input(1, 0, true);
  const again = await a.nextGame(g => !g.done);
  assert.deepEqual(again.ids, [0, 1]);
  assert.equal(again.arena, 5);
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


test("draw distributes byes, without empty pairs or duplicate entrants, from 2 through 8",()=>{
  const {draw}=require("./tournament");
  for(let n=2;n<=8;n++){
    const ids=Array.from({length:n},(_,i)=>i+1),rounds=draw(ids,()=>0);
    const pairs=rounds[0].map(m=>m.players);
    assert.deepEqual(pairs.flat().filter(Boolean).sort(),ids);
    assert.ok(pairs.every(([a])=>!!a));
    assert.equal(pairs.flat().filter(x=>!x).length,2**Math.ceil(Math.log2(n))-n);
    assert.equal(rounds.at(-1)[0].goal,3);
  }
  assert.throws(()=>draw([1]));assert.throws(()=>draw(Array(9).fill(1)));
});
const fastCup={...Fight,create(a,b){
  const g=Fight.create(a,b,4,0,1234);g.intro=0;return g;
},step(g){if(++g.tick===5){g.winner=0;g.wins=[2,0];g.done=true;}}};
test("eight separate clients play four concurrent quarterfinals, semis and first to three final",timeout,async t=>{
  const {stream,directory,post}=await fixture(t,{fight:fastCup,cupInterval:45});
  const host=await stream(0,"cup",{visibility:"public"}),code=host.code;
  const users=[host];
  for(let i=1;i<8;i++)users.push(await stream(i,"join",{code,nick:"Test "+i}));
  assert.match((await stream(8,"join",{code})).error,/заняты/);
  const ad=(await directory()).rooms[0];
  assert.ok(ad.cup);assert.equal(ad.players,8);assert.equal(ad.maxPlayers,8);
  assert.equal((await post("/cup?action=draw",users[1].token)).status,409);
  assert.equal((await post("/cup?action=draw",host.token)).status,204);
  assert.equal((await post("/cup?action=draw",host.token)).status,409);
  const spec=await stream(9,"watch",{code});
  const live=(await spec.until(m=>m.cup?.games.filter(v=>v.state==="playing").length===4)).cup;
  assert.equal(live.you,0);assert.equal(live.seat,2);
  assert.ok(!JSON.stringify(live).includes(host.token));
  const result=await Promise.all([...users,spec].map(async u=>(await u.until(m=>m.cup?.status==="finished")).cup));
  for(const board of result){
    assert.equal(board.games.length,7);
    for(const [i,pair] of board.games.entries()){
      assert.deepEqual(pair.wins,[i===6?3:2,0]);assert.equal(pair.winner,pair.players[0]);
    }
    assert.equal(board.champion,board.games[0].players[0]);
  }
});
test("private cup transfers organizer and forfeits only the disconnected player's series",timeout,async t=>{
  const {stream,directory,post}=await fixture(t,{cupInterval:40});
  const host=await stream(1,"cup"),code=host.code;
  assert.equal((await post("/cup?action=draw",host.token)).status,409);
  const a=await stream(2,"join",{code}),b=await stream(3,"play",{code});
  assert.equal((await directory()).rooms.length,0);
  await post("/leave",host.token);
  const status=(await a.until(m=>m.cup?.host)).cup;
  assert.equal(status.roster.length,2);
  await post("/cup?action=draw",a.token);
  const live=(await a.until(m=>m.cup?.serial)).cup;
  assert.equal((await a.input(1,16)).status,409);
  assert.equal((await post("/input?code="+code+"&k=16&n=1&bout="+live.serial,a.token)).status,204);
  const v=await stream(4,"watch",{code});
  assert.equal((await post("/cup?action=0-0",v.token)).status,204);
  await v.nextGame();
  assert.equal((await post("/input?code="+code+"&k=16&n=1&bout="+live.serial,v.token)).status,404);
  await post("/leave",b.token);
  const board=(await a.until(m=>m.cup?.status==="finished")).cup;
  assert.equal(board.champion,live.you);assert.equal(board.games[0].state,"walkover");
});
