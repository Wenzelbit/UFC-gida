const http = require("node:http");
const fs = require("node:fs");
const crypto = require("node:crypto");
const Fight = require("./fight");
const Shift = require("./night-shift");
const {tournament} = require("./tournament");

const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  wav: "audio/wav", ogg: "audio/ogg", mp3: "audio/mpeg",
  png: "image/png", ttf: "font/ttf",
};
const files = new Set([
  "index.html", "style.css", "lobby.css", "balance.js", "fight.js", "client.js",
  "anime.js", "summit-anime.png", "semin-anime.png", "versus-anime.png", "terrace-anime.png",
  "makarov-step.png","semin-step.png","makarov-fight.png","semin-fight.png",
  "makarov-dance.png","makarov-salute.png",
  "makarov-live.png","semin-live.png",
  "cast.js", "effects.js", "sound.js", "lobby.js", "team.js", "portraits.js",
  "special.js","priest.js","kuzin.js","terrace.png","ride.js", "roof.png", "moon.png", "arenas.png", "russo.ttf",
]);
for (const name of fs.readdirSync(__dirname))
  if (/^(art-[a-z0-9_-]+\.js|night-[a-z0-9_-]+\.(png|js)|[a-z0-9_-]+\.(wav|ogg|mp3))$/i.test(name))
    files.add(name);

function serveFile(req, res, file) {
  fs.stat(__dirname + "/" + file, (err, st) => {
    if (err || !st.isFile()) return res.writeHead(404).end();
    res.writeHead(200, {
      "Content-Type": types[file.split(".").pop().toLowerCase()],
      "Content-Length": st.size,
      "Cache-Control": "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    const src = fs.createReadStream(__dirname + "/" + file);
    src.on("error", () => res.destroy()).pipe(res);
    res.on("close", () => src.destroy());
  });
}

const maxRooms = 50, seats = 2, maxSpectators = 8;
const frame = data => "data: " + JSON.stringify(data) + "\n\n";
const alive = c => !c.res.destroyed && !c.res.writableEnded;
function send(c, data) {
  if (alive(c)) c.res.write(frame(data));
}

// Each process owns its rooms. For testing, use a short deadline or a shorter bout.
function createServer({ fight = Fight, waitMs = 300000, rematchMs = 120000,
  cupInterval = 6000, idleMs = 45000, pingMs = 10000, inactiveMs = 300000 } = {}) {
  const rooms = new Map(), queue = new Set(), peers = new Map(), tokens = new Map();

  function directory() {
    return {
      queue: queue.size,
      rooms: [...rooms.values()].filter(r => r.public).map(r => ({
        name: r.name, code: r.code, arena: r.arena,...(r.trio?{trio:true}:{}),
        players: Math.min(seats, r.clients.length), maxPlayers: seats,
        spectators: Math.max(0, r.clients.length - seats), maxSpectators,
        status: !r.game ? "waiting" : r.game.done ? "finished" : "playing",
        ...r.cup?.descriptor(),
      })),
    };
  }
  function forget(c, error) {
    if (!tokens.delete(c.token)) return;
    if (c.peer) peers.delete(c.peer);
    queue.delete(c);
    if (alive(c)) c.res.end(frame({ error }));
  }
  function closeRoom(r, error) {
    if (!rooms.delete(r.code)) return;
    for (const c of r.clients) forget(c, error);
  }
  function disconnect(c, error = "Игрок вышел. Комната закрыта.") {
    if (!tokens.has(c.token)) return;
    if(c.room?.cup){
      const r=c.room;
      r.cup.leave(c);
      if(!r.clients.length)rooms.delete(r.code);
      return forget(c,error);
    }
    if (c.room && c.seat < seats) return closeRoom(c.room, error);
    if (c.room) c.room.clients = c.room.clients.filter(p => p !== c);
    forget(c, error);
  }
  function roomFor(host, name, listed) {
    let code;
    do code = String(crypto.randomInt(100000, 1000000));
    while (rooms.has(code));
    const r = {
      trio:!!host.team,code, name: name || "Арена " + code, public: listed, arena: host.arena,
      clients: [], keys: [0, 0], ready: [false, false],
      last: performance.now(),
    };
    rooms.set(code, r);
    return r;
  }
  function start(r) {
    const [a, b] = r.clients;
    r.game = fight.create(a.id, b.id, r.arena, crypto.randomInt(5));
    if(r.trio)fight.squads(r.game,[a.team,b.team]);
    r.keys.fill(0);r.raw=[];r.released=0;
    r.queue=[[],[]];r.ack=[0,0];r.steps=[0,0];
    r.ready.fill(false);
    r.last = performance.now();
    broadcast(r);
  }
  function broadcast(r) {
    // Drop intermediate images for a slow spectator, never the final state.
    const msg = frame({ game: r.game, ack:r.ack, applied:r.steps, raw:r.raw });
    for (const c of r.clients)
      if (alive(c) && (!c.res.writableNeedDrain || r.game.done)) c.res.write(msg);
  }
  function enter(r, c) {
    queue.delete(c);
    c.room = r;
    c.seat = Math.min(seats, r.clients.length);
    r.clients.push(c);
    send(c, { seat: c.seat, token: c.token, code: r.code, name: r.name });
    if (c.seat === 1) start(r);
    else if (c.seat === seats) send(c, { game: r.game });
  }
  function match() {
    // Pair only current queue members. This runs synchronously, with no awaits
    // between removal from the queue and assignment to an authoritative room.
    for(const team of [false,true]){
    const pool = [...queue].filter(p=>alive(p)&&!!p.team===team);
    while (pool.length > 1 && rooms.size < maxRooms) {
      const first = pool.shift();
      const [second] = pool.splice(crypto.randomInt(pool.length), 1);
      const room = roomFor(first, "Быстрая игра", false);
      enter(room, first);
      enter(room, second);
    }
    }
  }
  function connect(res, params) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    const fail = error => res.end(frame({ error }));
    const mode = params.get("mode") || (params.get("code") ? "join" : "create");
    const peer = params.get("peer"), code = params.get("code");
    if (!["queue", "join", "create", "play", "watch", "cup"].includes(mode))
      return fail("Неизвестный режим сети.");
    // Old /stream?id=...&arena=...&code=... clients still work without peer.
    if ((params.has("mode") || peer !== null) && !/^[\w-]{12,80}$/.test(peer || ""))
      return fail("Не удалось определить игрока. Обновите страницу.");
    if (peers.has(peer)) return fail("Вы уже в очереди или в комнате. Проверьте другие вкладки.");
    const id = Number(params.get("id"));
    if (!Number.isInteger(id) || id < 0 || id >= fight.names.length)
      return fail("Боец не найден. Обновите страницу.");
    const team=params.has("team")?params.get("team").split(",").map(Number):null;
    if(team&&(!Shift.valid(team)||team[0]!==id))return fail("Проверь состав команды");
    if(mode==="cup"&&team)return fail("Турнир проходит в формате один на один.");
    let room;
    if (mode === "queue" || mode === "create" || mode==="cup") {
      if (rooms.size >= maxRooms || (mode === "queue" && queue.size >= maxRooms * seats))
        return fail("Все комнаты заняты. Попробуйте позже.");
    } else {
      room = rooms.get(code);
      if (!room) return fail("Комната не найдена. Проверьте код или обновите список.");
      if(room.cup){
        const {players,spectators,status}=room.cup.descriptor();
        if(team)return fail("Для участия выбери одного бойца.");
        if(status==="finished")return fail("Турнир уже окончен.");
        if(room.cup.waiting()){
          if(mode==="watch")return fail("Жеребьёвка ещё не прошла.");
          if(players>=8)return fail("Все восемь мест заняты.");
        }else if(mode==="play"||spectators>=maxSpectators)
          return fail("Набор закрыт или нет мест для зрителей.");
      }else{
      if (!room.game && room.trio!==!!team)return fail(room.trio?"Здесь играют 3×3. Выбери команду в разделе Смена":"Здесь играют дуэль");
      if (room.game?.done) return fail("Матч уже завершён.");
      if (mode === "play" && room.game) return fail("Место уже занято. Можно смотреть бой.");
      if (mode === "watch" && !room.game) return fail("Матч ещё не начался.");
      if (room.clients.length >= seats + maxSpectators) return fail("Комната заполнена.");
      }
    }
    const now = performance.now();
    const c = {
      nick:(params.get("nick")||"").replace(/[\p{C}\s]+/gu," ").trim().slice(0,16)||fight.names[id],
      res, team, id, peer, token: crypto.randomUUID(), seq: 0, joined: now, seen: now, ping: now,
      arena: /^[0-6]$/.test(params.get("arena")) ? Number(params.get("arena")) : 4,
    };
    tokens.set(c.token, c);
    if (peer) peers.set(peer, c);
    res.on("close", () => disconnect(c));
    if (mode === "queue") {
      queue.add(c);
      send(c, { queued: true, queue: queue.size, token: c.token });
    } else {
      if (!room) {
        const name = (params.get("name") || "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 32);
        room = roomFor(c, name, params.get("visibility") === "public");
      }
      if(mode==="cup")room.cup=tournament(room,{send,start,interval:cupInterval});
      if(room.cup)room.cup.enter(c);
      else enter(room,c);
    }
  }
  function input(req, res, params) {
    const c = tokens.get(req.headers["x-player"]), r = c?.room?.cup ? c.bout : c?.room;
    if (r?.match && params.get("bout")!==String(r.serial))return res.writeHead(409).end();
    if (!r || r.code !== params.get("code") || c.seat >= seats)
      return res.writeHead(404).end();
    const n = Number(params.get("n")), k = Number(params.get("k"));
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(k))
      return res.writeHead(400).end();
    c.seen = performance.now();
    if (n > c.seq) {
      const last=c.seq;
      c.seq = n;
      if (r.game?.done) {
        if (params.has("again")) r.ready[c.seat] = true;
        if (r.ready.every(Boolean)) start(r);
      } else if (r.game) {
        r.last = c.seen;
        const i=c.seat,queue=r.queue[i],mask=r.game.teams?65535:16383;
        const history=(params.get("h")||"").split(",").slice(-8).filter(Boolean).map(Number);
        if(params.has("reset")){
          r.keys[i]=0;queue.length=0;r.released|=1<<i;fight.release?.(r.game,i);
        }else if(params.get("v")==="2"){
          // A contiguous suffix ending just BEFORE n recovers missing edges.
          // Older POSTs are harmless. Never rewind; schedule on host ticks.
          history.forEach((value,j)=>{
            const seq=n-history.length+j;
            if(seq>last && Number.isSafeInteger(value))queue.push([seq,value&mask,c.seen]);
          });
        }
        queue.push([n,params.has("reset")?0:k&mask,c.seen]);
        if(queue.length>12)queue.splice(0,queue.length-12);
      }
    }
    res.writeHead(204).end();
  }
  function handler(req, res) {
    if (!req.url.startsWith("/")) return res.writeHead(400).end();
    if (req.headers["sec-fetch-site"] === "cross-site") return res.writeHead(403).end();
    const { pathname, searchParams } = new URL("http://localhost" + req.url);
    const file = pathname === "/" ? "index.html" : pathname.slice(1);
    if (["GET","HEAD"].includes(req.method) && files.has(file)) return serveFile(req, res, file);
    if (req.method === "GET" && pathname === "/rooms") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return res.end(JSON.stringify(directory()));
    }
    if (req.method === "GET" && pathname === "/stream") return connect(res, searchParams);
    if (req.method === "POST") {
      if (pathname === "/input") return input(req, res, searchParams);
      const c = tokens.get(req.headers["x-player"]);
      if(pathname==="/cup"){
        if(!c?.room?.cup)return res.writeHead(404).end();
        c.seen=performance.now();
        return res.writeHead(c.room.cup.command(c,searchParams.get("action"))?204:409).end();
      }
      if (pathname === "/leave") {
        // The EventSource may have closed before this request arrived.
        if (c) disconnect(c);
        return res.writeHead(204).end();
      }
      if (c && pathname === "/alive") {
        c.seen = performance.now();
        return res.writeHead(204).end();
      }
    }
    res.writeHead(404).end();
  }

  let nextQueueUpdate = 0, nextMatch = 0;
  function housekeeping(now) {
    for (const c of tokens.values()) {
      if (!alive(c)) disconnect(c);
      else if (c.peer && now - c.seen >= idleMs)
        disconnect(c, "Потеряно соединение с игроком.");
      else if (now - c.ping >= pingMs) {
        c.ping = now;
        if (c.peer) send(c, { ping: true });
        else c.res.write(": keep-alive\n\n");
      }
    }
    for (const c of queue)
      if (now - c.joined >= waitMs) forget(c, "Время поиска истекло. Попробуйте ещё раз.");
    for (const r of rooms.values()) {
      if(r.cup){
        if(r.cup.finished&&now-r.last>=rematchMs)closeRoom(r,"Турнир окончен.");
        else if(r.cup.waiting()&&now-r.last>=waitMs)closeRoom(r,"Время сбора игроков истекло.");
        continue;
      }
      if (!r.game && now - r.last >= waitMs) closeRoom(r, "Время ожидания соперника истекло.");
      else if (r.game?.done && now - r.last >= rematchMs)
        closeRoom(r, "Время ожидания реванша истекло.");
      else if (r.game && !r.game.done && now - r.last >= inactiveMs)
        closeRoom(r, "Матч закрыт из-за бездействия обоих игроков.");
    }
    if (now >= nextMatch) {
      nextMatch = now + 250;
      if (queue.size >= 2) match();
    }
    if (now >= nextQueueUpdate) {
      nextQueueUpdate = now + 1000;
      for (const c of queue) send(c, { queued: true, queue: [...queue].filter(p=>!!p.team===!!c.team).length });
    }
  }
  // Accumulate fractional time instead of rounding 1000 / 72 to 14 ms.
  // Limit catch-up to avoid a burst of stale frames after a long OS stall.
  const dt = 1000 / fight.hz;
  let timer, last = 0, bank = 0, nextCheck = 0;
  function tick() {
    const now = performance.now();
    bank += Math.min(100, now - last);
    last = now;
    const steps = Math.floor(bank / dt);
    bank -= steps * dt;
    function updateFight(r){
      if (!r.game || r.game.done) return;
      for (let i = 0; i < steps && !r.game.done; i++) {
        for(const [i,q] of r.queue.entries()){
          while(q.length>1 && performance.now()-q[0][2]>220)q.shift();
          if(!q.length)continue;
          const [n,k]=q.shift();
          r.keys[i]=k;r.ack[i]=n;r.steps[i]=r.game.tick+1;
        }
        fight.step(r.game,r.keys.slice());
        r.raw.push([r.game.tick,...r.keys,r.released]);r.released=0;
        if(r.raw.length>14)r.raw.shift();
      }
      if (r.game.done) r.last = now;
      broadcast(r);
    }
    if(steps)for(const r of rooms.values()){
      if(r.cup)r.cup.tick(now,updateFight);
      else updateFight(r);
    }
    if (now >= nextCheck) {
      nextCheck = now + 100;
      housekeeping(now);
    }
    timer = setTimeout(tick, Math.max(1, dt - bank - (performance.now() - now)));
  }
  const server = http.createServer(handler);
  server.on("listening", () => { last = performance.now(); tick(); });
  server.on("close", () => clearTimeout(timer));
  return server;
}

module.exports = { createServer, clientFiles:[...files] };
if (require.main === module) {
  const server = createServer();
  server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => {
    const { port } = server.address();
    console.log("UFC GIDA   http://localhost:" + port);
    for (const list of Object.values(require("node:os").networkInterfaces()))
      for (const ip of list)
        if (ip.family === "IPv4" && !ip.internal)
          console.log("LAN   http://" + ip.address + ":" + port);
  });
}
