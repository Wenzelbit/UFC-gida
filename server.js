const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const Fight = require("./fight");
const rooms = new Map();
const files = {
  "/": "index.html",
  "/index.html": "index.html",
  "/style.css": "style.css",
  "/fight.js": "fight.js",
  "/client.js": "client.js",
  "/team.js": "team.js",
  "/portraits.js": "portraits.js",
  "/shout.wav": "shout.wav",
  "/roof.png": "roof.png",
  "/russo.ttf": "russo.ttf",
};
for (const file of [
  "ride.js",
  "special.js",
  ...Array.from({ length: 10 }, (_, i) => "toast" + i + ".wav"),
  "moon.png",
  "priest.js",
  "kuzin.js",
  "terrace.png",
  "arenas.png",
  ...Array.from({ length: 10 }, (_, i) => "clip" + i + ".wav"),
])
  files["/" + file] = file;
const types = {
  wav: "audio/wav",
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  png: "image/png",
  ttf: "font/ttf",
};
function send(res, data) {
  if (!res.writableNeedDrain)
    res.write("data: " + JSON.stringify(data) + "\n\n");
}
function close(room) {
  rooms.delete(room.code);
  for (const c of room.clients) {
    send(c.res, { error: "Комната закрыта" });
    c.res.end();
  }
}
function connect(res, url) {
  let code = url.searchParams.get("code"),
    id = Fight.names[Number(url.searchParams.get("id"))]
      ? Number(url.searchParams.get("id"))
      : 0;
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
  });
  function fail(error) {
    send(res, { error });
    res.end();
  }
  if (!code) {
    if (rooms.size >= 50) return fail("Нет свободных комнат");
    do {
      code = String(crypto.randomInt(100000, 1000000));
    } while (rooms.has(code));
    rooms.set(code, {
      clients: [],
      arena: /^[0-5]$/.test(url.searchParams.get("arena"))
        ? Number(url.searchParams.get("arena"))
        : 4,
      code,
      keys: [0, 0],
      taps: [0, 0],
      ready: [false, false],
      last: Date.now(),
    });
  }
  const room = rooms.get(code);
  if (!room) return fail("Комната не найдена");
  if (room.clients.length >= 10) return fail("Комната заполнена");
  const seat = Math.min(2, room.clients.length);
  const client = { res, id, token: crypto.randomUUID(), seq: 0 };
  room.clients.push(client);
  send(res, { seat, code, token: client.token });
  if (seat === 1)
    room.game = Fight.create(
      room.clients[0].id,
      id,
      room.arena,
      crypto.randomInt(5),
      crypto.randomInt(10),
    );
  res.on("close", () => {
    if (!rooms.has(code)) return;
    if (seat < 2) close(room);
    else room.clients = room.clients.filter((c) => c !== client);
  });
}
function handler(req, res) {
  if (!req.url.startsWith("/")) {
    res.writeHead(400);
    return res.end();
  }
  const url = new URL("http://localhost" + req.url);
  const path = url.pathname;
  if (req.headers["sec-fetch-site"] === "cross-site") {
    res.writeHead(403);
    return res.end();
  }
  if (req.method === "GET" && Object.hasOwn(files, path)) {
    const file = files[path];
    res.setHeader("Content-Type", types[file.split(".").pop()]);
    return fs.createReadStream(__dirname + "/" + file).pipe(res);
  }
  if (path === "/stream" && req.method === "GET") return connect(res, url);
  if (path === "/input" && req.method === "POST") {
    const room = rooms.get(url.searchParams.get("code"));
    const i = room?.clients.findIndex(
      (c) => c.token === req.headers["x-player"],
    );
    if (i === 0 || i === 1) {
      const n = Number(url.searchParams.get("n"));
      if (n > room.clients[i].seq) {
        room.clients[i].seq = n;
        const old = room.keys[i];
        room.keys[i] = Number(url.searchParams.get("k")) & 8191;
        room.taps[i] |= room.keys[i] & ~old;
        if (room.game?.done && url.searchParams.has("again"))
          room.ready[i] = true;
        if (room.ready.every(Boolean)) {
          room.game = Fight.create(
            ...room.game.ids,
            room.arena,
            room.game.voice,
            room.game.toastIndex,
          );
          room.ready = [false, false];
        }
      }
      res.writeHead(204);
      return res.end();
    }
  }
  res.writeHead(404);
  res.end();
}
setInterval(
  () => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (!room.game) {
        if (now - room.last > 300000) close(room);
        continue;
      }
      if (!room.game.done) {
        Fight.step(
          room.game,
          room.keys.map((k, i) => k | room.taps[i]),
        );
        room.taps.fill(0);
        room.last = now;
        for (const c of room.clients) send(c.res, { game: room.game });
      } else if (now - room.last > 120000) close(room);
    }
  },
  Math.round(1000 / Fight.hz),
);
const port = Number(process.env.PORT || 3000);
http.createServer(handler).listen(port, "0.0.0.0", () => {
  console.log("UFC GIDA   http://localhost:" + port);
  for (const list of Object.values(require("node:os").networkInterfaces()))
    for (const ip of list)
      if (ip.family === "IPv4" && !ip.internal)
        console.log("LAN   http://" + ip.address + ":" + port);
});
