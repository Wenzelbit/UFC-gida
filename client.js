const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ctx = $("#screen").getContext("2d");
const heroes = all(".hero"),
  tabs = all("nav button");
const difficulty = ["ЛЁГКАЯ", "СРЕДНЯЯ", "СЛОЖНАЯ"];
let mode = 0,
  level = 1,
  pick = 0,
  opponent = 8,
  side = 0,
  join = false,
  g,
  brain,
  paused = false,
  online,
  seat,
  code,
  token,
  seq = 0;
let taps = [0, 0],
  keys = [0, 0],
  sprites = [],
  enabled = true,
  audio,
  lastFx,
  started = false;
const popup = $("#popup"),
  guide = $("#guide"),
  menu = $("#menu");
function sound(f = 310, d = 0.09, noise = false) {
  if (!enabled || !window.AudioContext) return;
  audio ??= new AudioContext();
  const a = audio,
    t = a.currentTime,
    v = a.createGain();
  let o;
  if (noise) {
    const b = a.createBuffer(1, Math.floor(a.sampleRate * d), a.sampleRate),
      data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    o = a.createBufferSource();
    o.buffer = b;
  } else {
    o = a.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    o.frequency.exponentialRampToValueAtTime(f * 0.2, t + d);
  }
  v.gain.value = noise ? 0.15 : 0.37;
  v.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(v).connect(a.destination);
  o.start();
  o.stop(t + d);
}
// Remove the sprite sheet's green key once, before the match.
async function prepare(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext("2d"),
    w = c.width,
    h = c.height;
  x.drawImage(img, 0, 0);
  const pixels = x.getImageData(0, 0, w, h),
    a = pixels.data;
  for (let i = 0; i < a.length; i += 4) {
    const diff = a[i + 1] - Math.max(a[i], a[i + 2]);
    if (diff > 65 && a[i + 1] > 145) a[i + 3] = 0;
    else if (diff > 0) a[i + 1] -= diff;
  }
  x.putImageData(pixels, 0, 0);
  return c;
}
const heads = [],
  photos = [],
  extras = [];

function canvas(w, h) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}
// Trim the transparent margins inside each cell of a keyed atlas.
function cut(img, x, y, w, h) {
  const data = img.getContext("2d").getImageData(x, y, w, h).data;
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (data[(j * w + i) * 4 + 3] < 150) continue;
      left = Math.min(i, left);
      right = Math.max(i, right);
      top = Math.min(j, top);
      bottom = Math.max(j, bottom);
    }
  const out = canvas(right - left + 1, bottom - top + 1);
  out.getContext("2d").drawImage(img, -x - left, -y - top);
  return out;
}
function roster(images) {
  for (const [n, img] of images.slice(0, 4).entries()) {
    const xs = n ? [0, 313, 627, 940, 1254] : [0, 300, 625, 940, 1248];
    const ys = n ? [0, 314, 627, 940, 1254] : [0, 312, 625, 945, 1260];
    for (let r = 0; r < 4; r++) {
      const id = n * 4 + r;
      sprites[id] = xs
        .slice(0, 4)
        .map((x, col) =>
          cut(img, x, ys[r], xs[col + 1] - x, ys[r + 1] - ys[r]),
        );
      const idle = sprites[id][0];
      const shot = canvas(632, 627),
        o = shot.getContext("2d");
      o.imageSmoothingEnabled = false;
      const size = idle.height * 0.55;
      o.drawImage(idle, (idle.width - size) / 2, 0, size, size, 0, 0, 632, 627);
      photos.push(shot);
      const b = document.createElement("button");
      b.dataset.id = id;
      b.title = Fight.names[id];
      const thumb = canvas(138, 138),
        src = heads[id],
        w = Math.min(150, (144 * src.width) / src.height);
      thumb.getContext("2d").drawImage(src, (138 - w) / 2, 3, w, 144);
      b.appendChild(thumb);
      b.onclick = () => select(id);
      $("#grid").appendChild(b);
    }
  }
  const special = images[4];
  extras.push(
    cut(special, 0, 0, 627, 627),
    cut(special, 627, 0, 627, 627),
    cut(special, 0, 627, 700, 627),
    heads[16],
    cut(special, 700, 627, 554, 627),
  );
}
function refresh() {
  if (!photos.length) return;
  if (mode === 2) side = 0;
  heroes.forEach((el, i) => {
    const id = i ? opponent : pick,
      remote = i && mode === 2;
    const o = el.querySelector("canvas").getContext("2d");
    o.clearRect(0, 0, 632, 627);
    o.save();
    if (i) {
      o.translate(632, 0);
      o.scale(-1, 1);
    }
    if (remote) o.filter = "brightness(0)";
    o.drawImage(photos[id], 0, 0);
    o.restore();
    el.classList.toggle("selected", side === i);
    el.querySelector("span").innerHTML =
      "<small>" +
      (!i
        ? "ИГРОК 1"
        : mode === 0
          ? "КОМПЬЮТЕР"
          : mode === 1
            ? "ИГРОК 2"
            : "ПО СЕТИ") +
      "</small>" +
      (remote ? "?" : Fight.names[id]) +
      "<em>" +
      (remote
        ? "Ожидание"
        : id === 12
          ? "Волна + мини"
          : Fight.titles[Fight.skills[id]]) +
      "</em>";
  });
  all("#grid button").forEach((b) => {
    b.classList.toggle("first", +b.dataset.id === pick);
    b.classList.toggle("second", mode !== 2 && +b.dataset.id === opponent);
  });
  $("#choose").hidden = mode === 2;
}
function cycle(d) {
  const ids = all("#grid button").map((b) => +b.dataset.id);
  if (ids.length)
    select(
      ids[(ids.indexOf(side ? opponent : pick) + ids.length + d) % ids.length],
    );
}
Promise.all([...portraits, ...team].map(prepare)).then((images) => {
  heads.push(...images.slice(0, 17));
  roster(images.slice(17));
  $("#start").disabled = false;
  update();
});
function update() {
  tabs.forEach((b, i) => b.classList.toggle("on", i === mode));
  refresh();
  $("#setting").innerHTML = [
    "<small>СЛОЖНОСТЬ</small>" + difficulty[level],
    "ИГРОК " + (side + 1),
    "<small>ЛОКАЛЬНАЯ СЕТЬ</small>" +
      (join ? "ВОЙТИ ПО КОДУ" : "СОЗДАТЬ КОМНАТУ"),
  ][mode];
  if (!$("#start").disabled)
    $("#start").textContent =
      mode === 2 ? (join ? "ВОЙТИ" : "СОЗДАТЬ") : "НАЧАТЬ БОЙ";
}
function select(i) {
  if (side) opponent = i;
  else pick = i;
  update();
  sound();
}
function switchOption(d) {
  if (!mode) level = (3 + level + d) % 3;
  if (mode === 1) side = 1 - side;
  if (mode === 2) join = !join;
  update();
  sound();
}
tabs.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i;
      side = 0;
      update();
      sound();
    }),
);
heroes.forEach(
  (b, i) =>
    (b.onclick = () => {
      side = i;
      update();
      sound();
    }),
);
$("#prev").onclick = () => switchOption(-1);
$("#next").onclick = () => switchOption(1);
$("#choose").onclick = () => {
  side = 1 - side;
  update();
  sound();
};
$("#help").onclick = () => guide.showModal();
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("#sound").onclick = () => {
  yell.muted = enabled;
  $("#sound").classList.toggle("mute", !(enabled = !enabled));
  sound();
};
function dialog(title, detail, label, action) {
  $("#message").textContent = title;
  $("#details").textContent = detail;
  $("#resume").hidden = !label;
  $("#resume").textContent = label;
  $("#resume").onclick = () => {
    popup.close();
    action?.();
  };
  if (!popup.open) popup.showModal();
}
function reset() {
  yell.pause();
  yelling = false;
  online?.close();
  online = null;
  g = null;
  started = false;
  taps = [0, 0];
  keys = [0, 0];
  paused = false;
  popup.close();
  menu.hidden = false;
  ctx.clearRect(0, 0, 960, 540);
}
$("#home").onclick = $("#leave").onclick = reset;
function pause() {
  if (!g || g.done || popup.open) return;
  taps = [0, 0];
  keys = [0, 0];
  send();
  paused = true;
  dialog(
    online ? "ВЫЙТИ ИЗ БОЯ?" : "ПАУЗА",
    online
      ? "Сетевой матч продолжается. Выход игрока закроет комнату."
      : "Ночная смена",
    "ПРОДОЛЖИТЬ",
    () => (paused = false),
  );
}
popup.oncancel = (e) => {
  e.preventDefault();
  if (paused) $("#resume").click();
  else reset();
};
function send(again = false) {
  if (!online || seat > 1 || !token) return;
  fetch(
    "/input?code=" +
      code +
      "&n=" +
      ++seq +
      "&k=" +
      keys[0] +
      (again ? "&again" : ""),
    { method: "POST", headers: { "X-Player": token } },
  ).catch(() => {});
}
function network() {
  if (location.protocol === "file:")
    return dialog(
      "СЕТЕВАЯ ИГРА",
      "Запусти node server.js и открой http://localhost:3000",
    );
  const room = join ? prompt("Введи шестизначный код комнаты") : "";
  if (join && !room) return;
  if (join && !/^\d{6}$/.test(room))
    return dialog("НЕВЕРНЫЙ КОД", "Код состоит из шести цифр");
  token = null;
  dialog("ПОДКЛЮЧЕНИЕ", "Ожидаем сервер…");
  online = new EventSource("/stream?id=" + pick + "&code=" + room);
  function fail(reason) {
    reset();
    dialog("СЕТЕВАЯ ИГРА", reason);
  }
  online.onerror = () => fail("Нет связи с сервером");
  online.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.error) return fail(m.error);
    if (m.token) {
      seat = m.seat;
      code = m.code;
      token = m.token;
      dialog(
        "КОМНАТА " + code,
        "Ждём соперника. На втором компьютере открой адрес LAN из консоли сервера и выбери «По сети» → «Войти по коду».",
      );
    } else {
      if (!g || (g.done && !m.game.done)) {
        popup.close();
        paused = false;
        menu.hidden = true;
        started = false;
        lastFx = null;
      }
      g = m.game;
    }
  };
}
function start() {
  if ($("#start").disabled) return;
  sound(140, 0.33);
  if (mode === 2) return network();
  taps = [0, 0];
  keys = [0, 0];
  brain = { wait: 0 };
  paused = false;
  started = false;
  lastFx = null;
  menu.hidden = true;
  g = Fight.create(pick, opponent);
}
$("#start").onclick = start;
const maps = [
  "KeyA KeyD KeyW KeyS ArrowUp ArrowLeft ArrowRight ArrowDown Space ShiftLeft KeyQ KeyE KeyR",
  "KeyJ KeyL KeyI KeyK Numpad1 Numpad2 Numpad4 Numpad5 Numpad0 NumpadEnter Numpad6 Numpad3 Numpad9",
].map((m) => m.split(" "));
function input(e) {
  if (guide.open || popup.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let down = e.type === "keydown";
  if (!g) {
    if (down && !e.repeat) {
      if (e.code === "ArrowLeft" || e.code === "ArrowRight")
        cycle(e.code === "ArrowRight" ? 1 : -1);
      if (e.code === "Tab") {
        e.preventDefault();
        $("#choose").click();
      }
      if (e.code === "ArrowUp" || e.code === "ArrowDown")
        switchOption(e.code === "ArrowUp" ? 1 : -1);
      if (e.code === "Enter") {
        e.preventDefault();
        start();
      }
      if (e.code === "Slash") guide.showModal();
    }
    return;
  }
  if (e.code === "Escape" && down) {
    e.preventDefault();
    return pause();
  }
  const i = maps[0].includes(e.code) ? 0 : 1,
    n = maps[i].indexOf(e.code);
  if (n < 0 || (i && mode !== 1)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (down && !online) taps[i] |= 1 << n;
  keys[i] = down ? keys[i] | (1 << n) : keys[i] & ~(1 << n);
  send();
}
window.onkeydown = window.onkeyup = input;
window.onblur = () => {
  taps = [0, 0];
  keys = [0, 0];
  send();
  if (!online) pause();
};
const c = ctx;
function rect(x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function label(str, x, y, size, color = "#fff", align = "center") {
  c.font = "italic " + size + "px Russo, sans-serif";
  c.textAlign = align;
  c.lineWidth = size * 0.14;
  c.lineJoin = "round";
  c.strokeStyle = "#0c0615";
  c.strokeText(str, x, y);
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function ball(x, y, r, color) {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = 22;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#fffbcc";
  c.beginPath();
  c.arc(x, y, r * 0.58, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
const colors = Fight.names.map(
  (_, i) => ["#ff7220", "#35dcff", "#ffc23a", "#6dffcc", "#fa6896"][i % 5],
);
const yell = new Audio("shout.wav");
let yelling = false;
function fighter(p, i) {
  const m = Fight.moves[p.attack],
    kick = Fight.kicks.includes(p.attack);
  const active = m && m[4] && p.age >= m[1] - 2 && p.age < m[2] - 5 && !g.end;
  const fallen = !p.hp || (p.knocked && p.stun && p.stun < 26 && !p.y);
  const pose = active ? (kick ? 2 : 1) : p.duck ? 3 : 0;
  const img = p.horse
    ? extras[active ? 1 : 0]
    : p.small
      ? extras[4]
      : sprites[p.id][pose];
  const height = p.horse
    ? 269
    : p.small
      ? 102
      : (pose === 3 ? 155 : 220) * (p.big ? 1.52 : 1);
  const w = (height * img.width) / img.height,
    anchor =
      w *
      (p.horse || p.small ? 0.5 : pose === 2 ? 0.24 : pose === 1 ? 0.43 : 0.5);
  const erase =
    g.finish &&
    g.ids[g.winner] === Fight.jackson &&
    i !== g.winner &&
    g.end < 55;
  if (erase && g.end < 40) return;
  c.save();
  if (erase) {
    c.beginPath();
    c.rect(0, 0, 960, (470 * (g.end - 40)) / 15);
    c.clip();
  }
  c.fillStyle = "#090417ac";
  c.beginPath();
  c.ellipse(p.x, 470, w * 0.5, 12, 0, 0, Math.PI * 2);
  c.fill();
  if (p.flash) {
    for (const x of [p.x, p.origin]) {
      for (let j = 0; j < 20; j++)
        rect(
          x + Math.sin(j * 23) * 50,
          470 - ((j * 37 + p.flash * 9) % 235),
          4,
          22,
          "#95edff",
        );
    }
  }
  c.translate(p.x, 470 - p.y);
  c.scale(p.dir, 1);
  if (fallen) {
    c.translate(0, -38);
    c.rotate(-Math.PI / 2);
    c.translate(0, 100);
  } else if (p.stun && !p.guard) c.rotate(-0.16);
  else if (p.walk && !p.y)
    c.translate(0, -Math.abs(Math.sin(g.tick * 0.33)) * 7);
  else if (!active) c.translate(0, Math.sin(g.tick * 0.12) * 2);
  if (p.guard && !fallen) {
    c.strokeStyle = "#92eeff";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(-6, -height * 0.55, 103, -0.8, 0.8);
    c.stroke();
  }
  if (g.ids[0] === g.ids[1] && i) c.filter = "hue-rotate(135deg)";
  if (p.stun && !p.guard && g.freeze) c.filter = "brightness(2)";
  c.imageSmoothingEnabled = false;
  if (p.big || p.attack === "dash") {
    c.shadowBlur = 22;
    c.shadowColor = p.big ? "orange" : "cyan";
  }
  const x = -anchor,
    y = -height;
  const far = Math.abs(p.x - g.players[1 - i].x);
  if (p.stretch && active && p.attack !== "throw") {
    // Keep the torso and fist or boot intact, extending the sleeve or shin.
    const split = kick ? 0.72 : 0.815;
    const a = Math.round(img.width * split),
      b = a + 5;
    const extra = Math.max(0, far - (w - anchor) - 10);
    c.drawImage(img, 0, 0, a, img.height, x, y, (a * w) / img.width, height);
    c.drawImage(
      img,
      a,
      0,
      b - a,
      img.height,
      x + (a * w) / img.width,
      y,
      extra + ((b - a) * w) / img.width,
      height,
    );
    c.drawImage(
      img,
      b,
      0,
      img.width - b,
      img.height,
      x + (b * w) / img.width + extra,
      y,
      w - (b * w) / img.width,
      height,
    );
  } else {
    if (p.small && active) {
      c.translate(Math.min(65, far * 0.4), -12);
      const attack = sprites[p.id][kick ? 2 : 1];
      c.drawImage(
        attack,
        attack.width * 0.63,
        0,
        attack.width * 0.37,
        attack.height * 0.55,
        9,
        kick ? -60 : -73,
        54,
        60,
      );
    }
    c.drawImage(img, x, y, w, height);
  }
  if (p.horse && active && kick) {
    c.strokeStyle = "#ffde88";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(130, -65, 56, -0.7, 0.75);
    c.stroke();
  }
  if (p.attack === "whip" && active) {
    const start = w - anchor - 8,
      sy = -height * 0.77,
      end = Math.max(start + 20, Math.min(far, 450));
    c.beginPath();
    c.moveTo(start, sy);
    c.bezierCurveTo(
      start + 30,
      sy - 70,
      end - 55,
      -50 + Math.sin(p.age * 0.57) * 100,
      end,
      -112,
    );
    c.lineWidth = 6;
    c.strokeStyle = "#2e1006";
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#ffbf6a";
    c.stroke();
  }
  c.restore();
  if (p.combo >= 2 && p.chain > 0)
    label(p.combo + " × КОМБО", i ? 805 : 155, 160, 25, "#ffde69");
}
function shoutEffect() {
  const p = g.players.find((f) => f.roar > 0);
  if (!p) {
    yelling = false;
    return;
  }
  if (!yelling && enabled) {
    yell.currentTime = 0;
    yell.play().catch(() => {});
  }
  yelling = true;
  c.save();
  for (let j = 0; j < 4; j++) {
    c.strokeStyle = "#ffd26588";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(p.x, 284, ((180 - p.roar) * 9 + j * 210) % 840, 0, Math.PI * 2);
    c.stroke();
  }
  label(
    p.roar > 115
      ? "ДА ЧТОБ ТЕБЯ!"
      : p.roar > 60
        ? "ЧЁРТ ПОБЕРИ!"
        : "ТВОЮ Ж МАТЬ!",
    480,
    210 + Math.sin(g.tick) * 5,
    39,
    "#ffda48",
  );
  c.restore();
}
function hud() {
  rect(0, 0, 960, 45, "#050411c9");
  g.players.forEach((p, i) => {
    const x = i ? 535 : 44,
      col = colors[p.id];
    rect(x - 3, 65, 387, 24, "#06040d");
    rect(x, 68, 381, 18, "#651a2d");
    rect(x + (i ? 381 * (1 - p.hp / 100) : 0), 68, p.hp * 3.81, 18, col);
    rect(x, 68, 381, 4, "#fff5");
    rect(x, 91, 381, 6, "#090613");
    rect(
      x + (i ? 381 * (1 - p.energy / 100) : 0),
      91,
      p.energy * 3.81,
      6,
      "#ffee83",
    );
    const key = i && mode === 1 ? "NUM 9" : "R";
    const status = p.big
      ? "×2 • " + Math.ceil(p.big / Fight.hz) + " С"
      : p.small
        ? "ТОЛЬКО НОГИ"
        : p.stretch
          ? "ДАЛЬНОСТЬ • " + Math.ceil(p.stretch / Fight.hz) + " С"
          : p.horse
            ? "КОНЬ +" + p.horse
            : Fight.ult[p.id]
              ? Fight.ult[p.id] + " • " + (g.used[i] ? "0" : key)
              : "";
    if (status) label(status, i ? 818 : 142, 119, 15, "#ffdd55");
    if (p.horse) {
      rect(x, 127, 150, 6, "#28150e");
      rect(x, 127, 3 * p.horse, 6, "#ffdc6b");
    }
    const who = online
      ? seat === i
        ? "ВЫ"
        : "P" + (i + 1)
      : !mode && i
        ? "ИИ"
        : "P" + (i + 1);
    label(
      Fight.names[p.id] + "  /  " + who,
      i ? 916 : 44,
      62,
      18,
      "white",
      i ? "right" : "left",
    );
    for (let j = 0; j < 2; j++)
      label(
        "◆",
        (i ? 550 : 410) + (i ? 1 : -1) * 21 * j,
        60,
        17,
        j < g.wins[i] ? "#ffcd42" : "#655b70",
      );
  });
  label(
    String(Math.ceil(g.time / Fight.hz)).padStart(2, "0"),
    480,
    91,
    46,
    "#ffda68",
  );
  label(
    online
      ? "КОМНАТА " + code + (seat === 2 ? "   •   ЗРИТЕЛЬ" : "")
      : "РАУНД " + g.number,
    480,
    28,
    15,
  );
  rect(0, 499, 960, 41, "#060411d9");
  label(
    mode === 1
      ? "P1   WASD   ↑ ← → ↓   ПРОБЕЛ   Q E R        /        P2   IJKL   NUM 1 2 4 5   0 6 3 9"
      : "WASD ХОД    ↑ ← РУКИ    → ↓ НОГИ    ПРОБЕЛ БЛОК    SHIFT БЕГ    Q ЗАХВАТ    E СПЕЦ    R УЛЬТА    ESC",
    480,
    525,
    13,
    "#fff3d4",
  );
}
function render() {
  c.clearRect(0, 0, 960, 540);
  c.save();
  if (g.freeze) c.translate(Math.sin(g.tick * 4) * 4, Math.cos(g.tick * 3) * 3);
  for (let i = 1; i <= 53; i++) {
    const y = 480 - ((g.tick * (1 + (i % 3)) * 0.65 + i * 177) % 450);
    rect(
      ((i * 691) % 960) + 15 * Math.sin(i + g.tick * 0.03),
      y,
      2,
      3,
      "#ffb438bb",
    );
  }
  g.players.forEach(fighter);
  for (const car of g.cars) {
    if (car.x >= 0 && car.x < 19) sound(125, 0.75);
    c.drawImage(extras[2], car.x - 305, 359, 305, 120);
    if (!car.hit) label("САШИНА VOYAH FREE", 480, 181, 25, "#ffe066");
  }
  for (const s of g.shots) {
    if (Fight.skills[g.ids[s.owner]] === "egg") {
      c.save();
      c.translate(s.x, 354);
      c.rotate(g.tick * 0.22);
      c.beginPath();
      c.ellipse(0, 0, 17, 24, 0, 0, 2 * Math.PI);
      c.fillStyle = "#fff0d0";
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = "#9f632a";
      c.stroke();
      c.restore();
      continue;
    }
    if (g.ids[s.owner] === Fight.jackson) {
      c.save();
      c.translate(s.x, 354 + Math.sin(g.tick * 0.5) * 4);
      c.scale(Math.sign(s.v), 1);
      c.drawImage(extras[3], -47, -20, 94, 40);
      rect(-39, -17, 32, 2, g.tick % 2 ? "#fff" : "#aac6db");
      rect(11, -17, 32, 2, g.tick % 2 ? "#aac6db" : "#fff");
      c.restore();
      continue;
    }
    for (let j = 5; j >= 0; j--)
      ball(s.x - s.v * j, 354, 20 - j * 3, colors[g.ids[s.owner]]);
  }
  const f = g.fx;
  if (f && g.tick - f.tick < 15) {
    const t = g.tick - f.tick;
    if (lastFx !== f) {
      if (lastFx?.tick !== f.tick) {
        sound(f.blocked ? 470 : 152, 0.2);
        sound(0, 0.14, true);
      }
      lastFx = f;
    }
    c.translate(f.x, f.y);
    c.globalAlpha = 1 - t / 15;
    for (let j = 0; j < 19; j++) {
      c.rotate(2.4);
      rect(
        t * 4,
        0,
        8 + ((j * 13) % 36),
        (j % 4) + 1,
        f.blocked ? "#79f1ff" : j % 2 ? "#fff" : "#ffb42c",
      );
    }
    ball(0, 0, 24 - t, f.blocked ? "#68ccff" : "#ff7123");
  }
  c.restore();
  hud();
  shoutEffect();
  if (g.finish) {
    const t = 135 - g.end;
    if (g.ids[g.winner] === Fight.jackson) {
      rect(0, 0, 960, 540, "#00180e88");
      rect(277, 138, 406, 151, "#020e0af2");
      rect(277, 138, 406, 4, "#41ff99");
      c.font = "bold 21px monospace";
      c.textAlign = "left";
      c.fillStyle = "#68ffac";
      [
        "const foe = arena.rival;",
        "foe.hp = 0;",
        "delete arena.rival;",
      ].forEach((line, i) =>
        c.fillText(line.slice(0, Math.max(0, t - i * 30)), 310, 184 + i * 37),
      );
      if (t > 84) {
        const q = g.players[1 - g.winner];
        for (let j = 0; j < 68; j++)
          rect(
            q.x + Math.sin(j * 13) * (t + 8),
            460 - ((j * 43 + t * 3) % 230),
            6,
            4,
            "#66ffae",
          );
        label("СОПЕРНИК СТЁРТ", 480, 335, 29, "#6cffab");
      }
      return;
    }
    rect(0, 0, 960, 540, "#28000a55");
    for (let j = 0; j < 52; j++) {
      c.save();
      c.translate((j * 193 + t * 1.6) % 960, ((j * 73 + t * 4) % 640) - 95);
      c.rotate(t * 0.08 + j);
      rect(-9, -12, 18, 24, "#ffe7bb");
      for (let k = 0; k < 3; k++) rect(-5, -6 + k * 4, 11, 1, "#88635d");
      c.restore();
    }
    c.save();
    c.translate(480, 240);
    c.rotate(-0.11);
    let z = 1 + Math.max(0, 10 - t) * 0.09;
    c.scale(z, z);
    rect(-280, -57, 560, 114, "#a20e0e");
    rect(-275, -52, 550, 104, "#ffdea8");
    rect(-270, -47, 540, 94, "#9b1212");
    label(g.ids[g.winner] ? "ДОСТУП ЗАКРЫТ" : "В ОТПУСК!", 0, 20, 56);
    c.restore();
  } else if (g.intro || g.end) {
    const msg = g.intro
      ? g.intro > 35
        ? "РАУНД " + g.number
        : "БОЙ!"
      : g.winner < 0
        ? "НИЧЬЯ"
        : g.time
          ? "НОКАУТ!"
          : "ВРЕМЯ!";
    label(msg, 480, 246, 64, "#ffbe39");
    if (g.end && g.winner >= 0) {
      label("ПОБЕДА • " + Fight.names[g.ids[g.winner]], 480, 292, 26);
      if (
        g.wins[g.winner] === 2 &&
        g.end > 65 &&
        (!online ? mode || !g.winner : seat === g.winner)
      )
        label(
          "ФИНАЛЬНЫЙ ПРИЁМ  •  " + (mode === 1 && g.winner ? "NUM 3" : "E"),
          480,
          335,
          19,
          "#ffce46",
        );
    }
  }
}
let then = performance.now(),
  acc = 0;
function loop(now) {
  acc += Math.min(100, now - then);
  then = now;
  while (acc >= 1000 / Fight.hz) {
    if (g && !online && !paused) {
      if (!mode) keys[1] = Fight.bot(g, brain, level);
      Fight.step(g, [keys[0] | taps[0], keys[1] | taps[1]]);
      taps.fill(0);
    }
    acc -= 1000 / Fight.hz;
  }
  if (g) {
    render();
    if (g.done && !started) {
      started = true;
      paused = false;
      const w = g.winner;
      dialog(
        Fight.names[g.ids[w]] + " • ПОБЕДА",
        g.wins.join(" : "),
        online && seat === 2 ? "" : "РЕВАНШ",
        () => {
          if (!online) return start();
          taps = [0, 0];
          keys = [0, 0];
          send(true);
          dialog("РЕВАНШ", "Ждём ответа соперника…");
        },
      );
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
