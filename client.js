const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ctx = $("#screen").getContext("2d");
const heroes = all(".hero"),
  tabs = all("nav button");
const difficulty = ["ЛЁГКАЯ", "СРЕДНЯЯ", "СЛОЖНАЯ"];
let mode = 0,
  level = 1,
  pick = 2,
  opponent = 1,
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
    if (diff > 45) a[i + 3] = 0;
    else if (diff > 0) a[i + 1] -= diff;
  }
  x.putImageData(pixels, 0, 0);
  return c;
}
const heads = [],
  photos = [],
  extras = [];
const female = (id) => [1, 7, 14].includes(id);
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
function roster(images, cast) {
  images.forEach((img, n) => {
    for (let i = 0; i < 4; i++) {
      let cell = cut(img, (i % 2) * 627, Math.floor(i / 2) * 627, 627, 627);
      if (n === 4) extras.push(cell);
      else heads[3 + n * 4 + i] = cell;
    }
  });
  heads[2] = extras[0];
  heads[0] = cut(cast, 249, 0, 239, 254);
  heads[1] = cut(cast, 795, 0, 282, 282);
  // Pivot of each head in the original frames.
  const pivots = [
    [267, 50],
    [165, 39],
    [112, 36],
    [92, 93],
    [159, 40],
    [143, 44],
    [136, 40],
    [79, 40],
    [270, 40],
    [136, 41],
  ];
  const fp = [
    [200, 76],
    [170, 58],
    [215, 55],
    [103, 81],
    [240, 72],
    [94, 51],
    [117, 55],
    [172, 50],
    [72, 75],
    [231, 79],
  ];
  for (let id = 2; id < Fight.names.length; id++) {
    const base = +female(id);
    sprites[id] = sprites[base].map(([img, x, y, w, h, a, height], pose) => {
      const [cx, cy] = (base ? fp : pivots)[pose];
      const size = (pose ? 105 : 147) * (base ? 1.09 : 1);
      const pad = 64,
        out = canvas(w + pad * 2, h + pad * 2),
        o = out.getContext("2d");
      o.translate(pad, pad);
      o.filter =
        id === 2
          ? "grayscale(.88) brightness(.77)"
          : "hue-rotate(" + ((id * 53) % 360) + "deg)";
      o.drawImage(img, x, y, w, h, 0, 0, w, h);
      o.filter = "none";
      o.clearRect(cx - size * 0.37, 0, size * 0.74, cy + size * 0.24);
      o.translate(cx, cy);
      if (base) o.scale(-1, 1);
      if (pose === 7) o.rotate(-0.43);
      o.drawImage(
        heads[id],
        -size * 0.44,
        -size * 0.57,
        size * 0.88,
        size * 1.14,
      );
      return [
        out,
        0,
        0,
        out.width,
        out.height,
        a + pad,
        (height * out.height) / h,
        (pad * height) / h,
      ];
    });
  }
  for (let id = 0; id < Fight.names.length; id++) {
    const shot = canvas(632, 627),
      o = shot.getContext("2d");
    if (id === 2) o.drawImage(extras[1], 0, 0, 632, 627);
    else if (id < 2) o.drawImage(cast, id * 622, 0, 632, 627, 0, 0, 632, 627);
    else {
      const [img] = sprites[id][0];
      o.drawImage(img, baseX(id), 10, 342, 340, 0, 0, 632, 627);
    }
    photos.push(shot);
  }
  function baseX(id) {
    return female(id) ? 100 : 154;
  }
  for (const id of [
    2,
    ...Array.from({ length: 16 }, (_, i) => i + 3),
    0,
    1,
    -1,
  ]) {
    const b = document.createElement("button");
    b.dataset.id = id;
    b.title = id < 0 ? "Случайный боец" : Fight.names[id];
    if (id < 0) b.textContent = "?";
    else {
      const thumb = canvas(138, 138),
        o = thumb.getContext("2d"),
        src = heads[id],
        w = Math.min(150, (144 * src.width) / src.height);
      o.drawImage(src, (138 - w) / 2, 3, w, 144);
      b.appendChild(thumb);
    }
    b.onclick = () =>
      select(id < 0 ? Math.floor(Math.random() * Fight.names.length) : id);
    $("#grid").appendChild(b);
  }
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
    if (Boolean(i) !== female(id)) {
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
      (remote ? "Ожидание" : Fight.titles[Fight.skills[id]]) +
      "</em>";
  });
  all("#grid button").forEach((b) => {
    b.classList.toggle("first", +b.dataset.id === pick);
    b.classList.toggle("second", mode !== 2 && +b.dataset.id === opponent);
  });
  $("#choose").hidden = mode === 2;
}
function cycle(d) {
  const ids = all("#grid button")
    .slice(0, -1)
    .map((b) => +b.dataset.id);
  if (ids.length)
    select(
      ids[(ids.indexOf(side ? opponent : pick) + ids.length + d) % ids.length],
    );
}
Promise.all([...sheets, ...team].map(prepare)).then(([cast, ...poses]) => {
  heroes.forEach((h, i) => {
    h.querySelector("canvas")
      .getContext("2d")
      .drawImage(cast, i * 622, 0, 632, 627, 0, 0, 632, 627);
    sprites[i] = [[cast, i ? 740 : 50, 670, i ? 440 : 455, 567, 110, 220]];
    const frames = i
      ? [
          [46, 26, 332, 375, 183],
          [460, 22, 350, 380, 233],
          [944, 5, 231, 405, 105],
          [29, 534, 362, 258, 245],
          [530, 520, 206, 265, 100],
          [909, 427, 253, 362, 126],
          [73, 861, 302, 358, 146],
          [457, 861, 332, 355, 142],
          [845, 837, 378, 285, 240],
        ]
      : [
          [27, 61, 364, 335, 143],
          [455, 42, 346, 356, 103],
          [930, 9, 203, 398, 80],
          [17, 529, 383, 249, 121],
          [504, 495, 244, 288, 120],
          [902, 436, 261, 360, 127],
          [45, 865, 304, 367, 151],
          [434, 887, 351, 333, 184],
          [849, 865, 388, 254, 138],
        ];
    sprites[i][0][5] = sprites[i][0][3] / 2;
    for (let j = 0; j < 9; j++)
      sprites[i].push([
        poses[i],
        ...frames[j],
        [213, 227, 254, 144, 153, 220, 220, 207, 166][j],
      ]);
  });
  roster(poses.slice(2), cast);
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
function fighter(p, i) {
  const m = Fight.moves[p.attack],
    dead = !p.hp,
    walking = p.walk && Math.sin(g.tick * 0.42) > -0.2;
  let pose =
    dead || (p.stun && !p.guard)
      ? 7
      : p.duck
        ? 5
        : p.guard
          ? 6
          : p.y || walking
            ? 8
            : 0;
  if (m && p.age >= m[1] - 2 && p.age < m[2] - 5) pose = m[0];
  if (!p.hp) pose = 7;
  else if (g.end) pose = g.finish ? 3 : 0;
  if (g.finish && g.ids[g.winner] === 2 && i !== g.winner && g.end < 55) {
    if (g.end < 40) return;
    c.save();
    c.beginPath();
    c.rect(0, 0, 960, (470 * (g.end - 40)) / 15);
    c.clip();
  }
  const [img, x, y, w, h, anchor, height, pad = 0] = sprites[p.id][pose];
  const scale = height / h;
  const dir = p.dir * (female(p.id) ? -1 : 1);
  c.save();
  c.fillStyle = "#090417a8";
  c.beginPath();
  c.ellipse(p.x, 470, 101, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(p.x, 470 - p.y);
  if (dead || (p.knocked && p.stun && !p.y && p.stun < 26)) {
    c.translate(0, -35);
    c.rotate((-p.dir * Math.PI) / 2);
    c.translate(0, 100);
  }
  if (!pose) c.translate(0, 2 * Math.sin(g.tick * 0.13 + i));
  if (p.attack === "body" && pose === 1) c.translate(0, 26);
  c.scale(dir, 1);
  if (g.ids[0] === g.ids[1] && i) c.filter = "hue-rotate(135deg)";
  if (p.stun && !p.guard && g.freeze) c.filter = "brightness(2)";
  c.imageSmoothingEnabled = false;
  const draw = () =>
    c.drawImage(
      img,
      x,
      y,
      w,
      h,
      -anchor * scale,
      -height + pad,
      w * scale,
      height,
    );
  if (p.attack === "dash") {
    c.save();
    c.globalAlpha = 0.35;
    c.translate(46, 0);
    draw();
    c.translate(40, 0);
    draw();
    c.restore();
    c.shadowBlur = 24;
    c.shadowColor = colors[1];
  }
  draw();
  c.restore();
  if (g.finish && g.ids[g.winner] === 2 && i !== g.winner && g.end < 55)
    c.restore();
  if (p.attack === "fire" && !p.hit && p.id !== 2)
    ball(p.x + p.dir * 96, 350, 4 + p.age, colors[p.id]);
  if (p.combo >= 2 && p.chain > 0)
    label(p.combo + " × КОМБО", i ? 805 : 155, 155, 25, "#ffde69");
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
    if (p.id === 2)
      label(
        g.used[i]
          ? "VOYAH • 0"
          : "VOYAH • " + (i && mode === 1 ? "NUM 9" : "R"),
        i ? 842 : 117,
        119,
        15,
        g.used[i] ? "#9693a2" : "#ffdd55",
      );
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
    if (g.ids[s.owner] === 2) {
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
  if (g.finish) {
    const t = 135 - g.end;
    if (g.ids[g.winner] === 2) {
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
