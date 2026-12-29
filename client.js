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
const arenaNames = [
  "КРЫША",
  "СНЕЖНЫЙ ХРАМ",
  "НОЧНОЙ ОФИС",
  "ДИКИЙ ЗАПАД",
  "НПО НА ЛУНЕ",
  "ВИТРАЖНАЯ ТЕРРАСА",
];
let arena = 4,
  voice = Math.floor(Math.random() * 5);
function selectArena(delta = 0) {
  if (delta && mode === 2 && join) return;
  arena = (arena + delta + arenaNames.length) % arenaNames.length;
  $("#stage").dataset.arena = arena;
  $("#arenaName").textContent =
    mode === 2 && join ? "ВЫБИРАЕТ ХОСТ" : arenaNames[arena];
  if (delta) sound();
}
$("#prior").onclick = () => selectArena(-1);
$("#after").onclick = () => selectArena(1);
selectArena();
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
// Shin outlines and shoe labels in the original four Belonozhko pose frames.
const kit = [
  [
    [
      [9, 257, 32, 260, 61, 214, 36, 201],
      [129, 258, 166, 255, 158, 201, 125, 203],
    ],
    [
      [17, 274, 0],
      [158, 272, 0],
    ],
  ],
  [
    [
      [9, 235, 41, 249, 84, 214, 70, 190],
      [170, 248, 207, 244, 191, 180, 156, 187],
    ],
    [
      [24, 260, 0.48],
      [202, 261, 0],
    ],
  ],
  [
    [
      [32, 249, 66, 253, 84, 197, 54, 190],
      [220, 77, 220, 110, 156, 124, 151, 95],
    ],
    [
      [56, 277, 0],
      [239, 79, -1.55],
    ],
  ],
  [
    [
      [10, 195, 43, 201, 76, 151, 42, 148],
      [107, 190, 139, 201, 174, 152, 152, 142],
    ],
    [
      [17, 214, 0],
      [130, 209, 0],
    ],
  ],
];
function socks(img, i) {
  const o = img.getContext("2d"),
    pixels = o.getImageData(0, 0, img.width, img.height),
    a = pixels.data;
  for (const [x, y, u, v, r, s, t, h] of kit[i][0]) {
    const mask = new Path2D();
    mask.moveTo(x, y);
    mask.lineTo(u, v);
    mask.lineTo(r, s);
    mask.lineTo(t, h);
    mask.closePath();
    for (let j = Math.min(s, h); j <= Math.max(y, v); j++)
      for (let k = Math.min(x, t); k <= Math.max(u, r); k++) {
        const n = 4 * (j * img.width + k);
        if (!a[n + 3] || !o.isPointInPath(mask, k, j)) continue;
        const light = a[n] * 0.64 + a[n + 1] * 0.36;
        if (light < 45) continue;
        a[n] = light * 0.8 + 62;
        a[n + 1] = a[n] + 4;
        a[n + 2] = a[n] + 15;
      }
  }
  o.putImageData(pixels, 0, 0);
}
function trainers(p, pose, x, y, w, h, img, extra) {
  kit[pose][1].forEach(([u, v, angle], i) => {
    c.save();
    c.translate(
      x + (w * u) / img.width + (i && pose === 2 ? extra : 0),
      y + (h * v) / img.height,
    );
    c.rotate(angle);
    c.scale(p.dir, 1);
    c.fillStyle = "#10111d";
    c.beginPath();
    c.roundRect(-17, -6, 34, 12, 4);
    c.fill();
    c.font = "bold 10px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = i ? "#91eaff" : "#ffcf98";
    c.fillText(i ? "codex" : "Claude", 0, 0, 32);
    c.restore();
  });
}
const priest = [];
function censer(p, img, x, y, w, h) {
  const [u, v] = [
    [0.53, 0.26],
    [0.84, 0.5],
    [0.96, 0.21],
    [0.48, 0.21],
    [0.47, 0.38],
    [0.49, 0.33],
    [0.77, 0.16],
    [0.73, 0.27],
    [0.88, 0.05],
  ][priest.indexOf(img)];
  c.save();
  c.translate(x + u * w, y + v * h);
  c.rotate(0.28 * Math.sin(g.tick * 0.13) - (p.attack?.length ? 0.62 : 0));
  c.lineWidth = 1.6;
  c.strokeStyle = "#ffe5a0";
  for (const dx of [-10, 0, 10]) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(dx, 44);
    c.stroke();
  }
  c.translate(0, 46);
  c.shadowColor = "#ff9126";
  c.shadowBlur = 10;
  const gold = c.createLinearGradient(-12, 0, 12, 0);
  ["#6d3217", "#ffc453", "#fffacc", "#ae5609", "#ffda62"].forEach((col, i) =>
    gold.addColorStop(i / 4, col),
  );
  c.fillStyle = gold;
  c.beginPath();
  c.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(-13, -3, 26, 4);
  c.fillRect(-5, 12, 10, 4);
  for (let j = -1; j < 2; j++) ball(j * 5, 4, 1.7, "#682000");
  for (let j = 0; j < 10; j++) {
    const t = (g.tick + j * 6) % 60;
    ball(
      9 + Math.sin(t * 0.15) * 6,
      -t,
      2 + t * 0.09,
      "rgba(255,244,221," + (0.48 - t * 0.008) + ")",
    );
  }
  c.restore();
}
const prayerLine = "Господи, услышь!";
const synth = window.speechSynthesis;
let praying = false;
function voicePrayer() {
  const active = g.players.some((p) => p.prayer) && !g.end;
  if (active && !praying && enabled && synth) {
    const voice = synth
      .getVoices()
      .find((v) => v.localService && /^ru([-_]|$)/i.test(v.lang));
    if (voice) {
      const line = new SpeechSynthesisUtterance(prayerLine);
      line.voice = voice;
      line.lang = voice.lang;
      line.rate = 1.2;
      line.pitch = 0.84;
      synth.speak(line);
    }
  }
  praying = active;
}
function blessing(p) {
  if (p.prayer) {
    label(prayerLine, p.x < 160 ? 160 : Math.min(800, p.x), 222, 17, "#ffe5a0");
    c.save();
    c.strokeStyle = "#ffdc75";
    c.lineWidth = 3;
    c.shadowBlur = 14;
    c.shadowColor = "gold";
    c.beginPath();
    c.ellipse(p.x, 465, 65, 13, 0, 0, Math.PI * 2 * (1 - p.prayer / Fight.hz));
    c.stroke();
    c.restore();
  }
  if (p.tea)
    for (let i = 0; i < 5; i++) {
      const t = (g.tick + i * 18) % 90,
        u = p.x + 55 * Math.sin(i * 12.3 + t * 0.04),
        v = 460 - p.y - 2 * t;
      rect(u - 5, v - 1, 11, 3, "#55ffab");
      rect(u - 1, v - 5, 3, 11, "#55ffab");
    }
  if (!p.bolt) return;
  c.save();
  c.globalAlpha = Math.min(1, p.bolt / 10);
  const bottom = 365 - p.y;
  c.shadowBlur = 24;
  c.shadowColor = "#508bff";
  c.lineJoin = "round";
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    for (let i = 0; i <= 22; i++) {
      const dx =
        (22 - i) * (j - 1) * 4 +
        Math.sin(i * 37 + j * 4 + Math.floor(g.tick / 3) * 11) *
          24 *
          (i === 22 ? 0 : 1);
      c.lineTo(p.x + dx, (bottom * i) / 22);
    }
    c.strokeStyle = "#539cff";
    c.lineWidth = j ? 3 : 12;
    c.stroke();
    c.strokeStyle = "white";
    c.lineWidth = j ? 1 : 5;
    c.stroke();
  }
  c.restore();
}

const kuzin = [];
// Fixed 5×7 Cyrillic matrix. Keep the route readable when the bus faces left.
function routeSign() {
  const glyphs = {
    К: [17, 18, 20, 24, 20, 18, 17],
    А: [14, 17, 17, 31, 17, 17, 17],
    Л: [7, 9, 9, 9, 9, 9, 17],
    У: [17, 17, 17, 15, 1, 2, 12],
    Г: [31, 16, 16, 16, 16, 16, 16],
    В: [30, 17, 17, 30, 17, 17, 30],
    О: [14, 17, 17, 17, 17, 17, 14],
    Р: [30, 17, 17, 30, 16, 16, 16],
    Т: [31, 4, 4, 4, 4, 4, 4],
    Ы: [17, 17, 17, 29, 21, 21, 29],
    Н: [17, 17, 17, 31, 17, 17, 17],
    С: [14, 17, 16, 16, 16, 17, 14],
    "-": [0, 0, 0, 31, 0, 0, 0],
  };
  const sign = canvas(110, 15),
    pen = sign.getContext("2d");
  pen.fillStyle = "#090922";
  pen.fillRect(0, 0, 110, 15);
  pen.fillStyle = "#a5a9df";
  pen.fillRect(1, 1, 108, 13);
  pen.fillStyle = "#18142b";
  pen.fillRect(2, 2, 106, 11);
  let x = 5;
  for (const char of "КАЛУГА - ВОРОТЫНСК") {
    if (char === " ") {
      x += 3;
      continue;
    }
    glyphs[char].forEach((bits, y) => {
      pen.fillStyle = y < 4 ? "#fff1a8" : "#ffba42";
      for (let j = 0; j < 5; j++)
        if (bits & (16 >> j)) pen.fillRect(x + j, 4 + y, 1, 1);
    });
    x += 6;
  }
  return sign;
}
const route = routeSign();
let paz;
let busPhase = 0;
function busArrival(p, i) {
  const t = 270 - g.intro;
  const phase = t < 58 ? 1 : t < 118 ? 2 : 3;
  if (phase !== busPhase) {
    busPhase = phase;
    if (phase === 2) sound(600, 0.39, true);
    else {
      sound(117, 0.88);
      sound(72, 0.95);
    }
  }
  const scale = g.ids.every((id) => id === 17) ? 0.78 : 1;
  const w = 548 * scale,
    h = (w * paz.height) / paz.width;
  const center = p.x + p.dir * (scale < 1 ? -5 : 26);
  const start = i ? 960 + w / 2 : -w / 2;
  const x =
    t < 58
      ? center + (start - center) * (1 - t / 58) ** 2
      : t < 118
        ? center
        : center + (start - center) * ((t - 118) / 62) ** 2;
  c.save();
  c.translate(Math.round(x), Math.round(472 - h));
  c.imageSmoothingEnabled = false;
  c.scale(scale, scale);
  c.save();
  c.scale(p.dir, 1);
  c.drawImage(paz, -274, 0, 548, h / scale);
  c.restore();
  c.drawImage(route, -94 * p.dir - 110, 24, 220, 30);
  c.restore();
}
const spraySound = [false, false];
function mist(p, i) {
  const self = p.buffTime > 5 * Fight.hz - 31;
  const spray = p.attack === "perfume" && p.age >= 5 && p.age < 32;
  if ((spray || self) && !spraySound[i]) sound(2600, 0.32, true);
  spraySound[i] = spray || self;
  if (!spray && !self && !p.poison) return;
  c.save();
  c.translate(p.x, 470 - p.y);
  c.scale(p.dir, 1);
  for (let n = 0; n < 90; n++) {
    const f = ((g.tick * 3 + n * 19) % 90) / 90;
    const angle = n * 5.7;
    const dist = f * Math.min(238, Math.max(0, p.age - 4) * 36);
    const x = spray ? 73 + dist : Math.cos(angle) * (self ? 54 : 69);
    const y = spray
      ? -189 + dist * (0.25 + 0.34 * Math.sin(angle))
      : self
        ? -165 + Math.sin(angle) * f * 88
        : -f * 225;
    c.globalAlpha = (1 - f) * 0.85;
    rect(
      x,
      y,
      n % 5 ? 3 : 6,
      n % 5 ? 3 : 6,
      self ? "#ffe784" : n % 3 ? "#ff8cec" : "#fff",
    );
  }
  c.restore();
}
function scentCard(p, i) {
  if (!p.buffTime) return;
  const scent = Fight.scents[p.scent];
  const x =
    g.players[1 - i].buffTime || p.buff === "ghost"
      ? i
        ? 739
        : 221
      : Math.max(211, Math.min(749, p.x));
  c.save();
  c.translate(x, 188);
  rect(-202, -30, 404, 58, "#15091ff0");
  rect(-202, -30, 404, 2, "#f7ce80");
  label(scent.name, 0, -7, 16, "#ffe7b0");
  label(
    scent.buff + "  •  " + Math.ceil(p.buffTime / Fight.hz) + " С",
    0,
    17,
    18,
    "#f4a3ff",
  );
  rect(-202, 26, (404 * p.buffTime) / (Fight.hz * 5), 3, "#f096ff");
  c.restore();
}
// Grayscale the entire stage, then paint only the marked fighter and censer in color.
const accent = canvas(960, 540);
accent.style.cssText = "pointer-events:none;backdrop-filter:grayscale(1)";
accent.hidden = true;
ctx.canvas.after(accent);
let gold = [];
function judgment() {
  const caster = g.players.findIndex((p) => p.judgment);
  accent.hidden = caster < 0;
  if (caster < 0) return;
  c = accent.getContext("2d");
  c.clearRect(0, 0, 960, 540);
  c.save();
  if (g.freeze) c.translate(Math.sin(g.tick * 4) * 4, Math.cos(g.tick * 3) * 3);
  fighter(g.players[1 - caster], 1 - caster);
  c.restore();
  c.save();
  c.globalCompositeOperation = "source-atop";
  rect(0, 0, 960, 540, "#ff0013a8");
  c.restore();
  for (const [transform, args] of gold) {
    c.save();
    c.setTransform(transform);
    censer(...args);
    c.restore();
  }
  c = ctx;
}

function addCard(id) {
  const idle = sprites[id][0];
  const shot = canvas(632, 627),
    o = shot.getContext("2d");
  o.imageSmoothingEnabled = false;
  const size = idle.height * 0.55;
  o.drawImage(idle, (idle.width - size) / 2, 0, size, size, 0, 0, 632, 627);
  photos.push(shot);
  const b = document.createElement("button");
  b.dataset.id = id;
  b.title =
    id === 17 ? "Никита Кузин" : id === 16 ? "Сергей Моисеев" : Fight.names[id];
  const thumb = canvas(138, 138),
    src = heads[id],
    w = Math.min(150, (144 * src.width) / src.height);
  thumb.getContext("2d").drawImage(src, (138 - w) / 2, 3, w, 144);
  b.appendChild(thumb);
  b.onclick = () => select(id);
  $("#grid").appendChild(b);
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
      if (id === 1) sprites[id].forEach(socks);
      addCard(id);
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
Promise.all(
  [
    ...portraits,
    ...team,
    ride,
    specialSheet,
    priestSheet,
    kuzinSheet,
    pazSheet,
    duoHeads,
  ].map(prepare),
).then((images) => {
  const faces = images.pop();
  const bus = images.pop();
  paz = cut(bus, 0, 0, bus.width, bus.height);
  const atlasK = images.pop();
  for (let n = 0; n < 9; n++)
    kuzin.push(cut(atlasK, (n % 3) * 418, Math.floor(n / 3) * 418, 418, 418));
  heads.push(...images.slice(0, 17));
  roster(images.slice(17));
  // The drone previously occupying slot 16 is now stored in extras.
  heads[16] = cut(faces, 0, 0, 887, 887);
  heads[17] = cut(faces, 887, 0, 887, 887);
  const atlas = images.at(-3);
  const robe = images.at(-1);
  for (let i = 0; i < 9; i++)
    priest.push(cut(robe, (i % 3) * 418, Math.floor(i / 3) * 418, 418, 418));
  sprites[16] = [priest[0], priest[2], priest[3], priest[4]];
  addCard(16);
  sprites[17] = kuzin.slice(0, 4);
  addCard(17);
  const sheet = images.at(-2);
  for (let i = 0; i < 9; i++)
    poses.push(cut(sheet, (i % 3) * 418, Math.floor(i / 3) * 418, 418, 418));
  for (let j = 0; j < 4; j++)
    extras.push(cut(atlas, (j % 2) * 627, Math.floor(j / 2) * 627, 627, 627));
  $("#start").disabled = false;
  update();
});
function update() {
  selectArena();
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
  if (enabled) synth?.cancel();
  for (const sample of [...clips, ...voices, ...speech]) sample.muted = enabled;
  $("#sound").classList.toggle("mute", !(enabled = !enabled));
  sound();
};
function dialog(title, detail, label, action) {
  popup.classList.toggle("dock", !!g);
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
  accent.hidden = true;
  synth?.cancel();
  praying = false;
  silence();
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
  selectArena();
  ctx.clearRect(0, 0, 960, 540);
}
$("#home").onclick = $("#leave").onclick = reset;
function pause() {
  if (!g || g.done || popup.open) return;
  taps = [0, 0];
  keys = [0, 0];
  send();
  if (!online && speaking) speaking.pause();
  if (!online) synth?.cancel();
  paused = true;
  dialog(
    online ? "ВЫЙТИ ИЗ БОЯ?" : "ПАУЗА",
    online
      ? "Сетевой матч продолжается. Выход игрока закроет комнату."
      : "Ночная смена",
    "ПРОДОЛЖИТЬ",
    () => {
      paused = false;
      if (!online && speaking) speaking.play().catch(() => {});
    },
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
  online = new EventSource(
    "/stream?id=" + pick + "&arena=" + arena + "&code=" + room,
  );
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
        seenEgg.fill(-1);
        yelling = false;
      }
      g = m.game;
      $("#stage").dataset.arena = g.arena;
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
  seenEgg.fill(-1);
  yelling = false;
  menu.hidden = true;
  g = Fight.create(pick, opponent, arena, voice, nextToast);
  if ([pick, opponent].includes(5)) nextToast = (nextToast + 1) % 10;
  voice = (voice + 1) % 5;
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
      if (e.code === "KeyA" || e.code === "KeyD")
        selectArena(e.code === "KeyD" ? 1 : -1);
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
let c = ctx;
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
const clips = Array.from(
  { length: 10 },
  (_, i) => new Audio("clip" + i + ".wav"),
);
const voices = [...clips.slice(0, 4), new Audio("shout.wav")];
let yell = voices[0];
const captions = [
  ["КТО, ЧЁРТ ВОЗЬМИ,", "ОПЯТЬ СЛОМАЛ ПРОД?!"],
  ["ДА ВЫ ОХРЕНЕЛИ?!", "ГДЕ МОЙ ОТЧЁТ?!"],
  ["КАКОЙ ЕЩЁ ДЕДЛАЙН?!", "Я ВАМ СЕЙЧАС ПОКАЖУ!"],
  ["БЛИН!", "ДА КТО ЭТО СОГЛАСОВАЛ?!"],
  ["ДА ЧТОБ ТЕБЯ, ЧЁРТ ПОБЕРИ!", "ТВОЮ Ж МАТЬ!"],
];
function playHit(n, volume = 0.6) {
  if (!enabled) return;
  const sample = clips[n];
  sample.currentTime = 0;
  sample.volume = volume;
  sample.playbackRate = 0.92 + Math.random() * 0.16;
  sample.play().catch(() => {});
}
const seenEgg = [-1, -1];
function splatter(s) {
  if (seenEgg[s.owner] !== s.tick) {
    seenEgg[s.owner] = s.tick;
    playHit(4, 1);
  }
  const age = g.tick - s.tick;
  c.save();
  c.translate(s.x, s.y);
  c.globalAlpha = Math.min(1, (44 - age) / 17);
  for (let j = 0; j < 19; j++) {
    const angle = j * 2.4,
      r = Math.min(age * 6, 39 + (j % 6) * 5);
    c.fillStyle = j % 3 ? "#ffbb14" : "#fff7dd";
    c.beginPath();
    c.arc(
      Math.cos(angle) * r,
      Math.sin(angle) * r + age * 0.9,
      4 + (j % 5),
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.fillStyle = "#fff6d4";
  c.beginPath();
  c.ellipse(0, age, 39, 29, 0, 0, Math.PI * 2);
  c.fill();
  ball(-3, age, 18, "#ff9b00");
  for (let j = 0; j < 10; j++) {
    c.save();
    c.translate(
      (j % 2 ? -1 : 1) * (18 + age * (1 + (j % 4))),
      age * age * 0.19 - age * (2 + (j % 6)),
    );
    c.rotate(j + age * 0.12);
    c.beginPath();
    c.moveTo(-12, 1);
    c.lineTo(-5, -5);
    c.lineTo(1, 1);
    c.lineTo(9, -7);
    c.quadraticCurveTo(13, 16, -12, 1);
    c.fillStyle = "#fff8e9";
    c.fill();
    c.strokeStyle = "#81451e";
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
  c.restore();
}
const poses = [];
const toastLines = [
  "За пятницу! И за тех, кто до неё дожил!",
  "За деньги! И пусть их будет много!",
  "За то, чтобы дедлайны убегали первыми!",
  "За короткий день и длинный отпуск!",
  "За нас! Пусть премия будет больше ипотеки!",
  "За то, чтобы на Луне тоже был выходной!",
  "За друзей, которые всегда прикроют спину!",
  "За удачу! Она нам сегодня пригодится!",
  "За то, чтобы кофе был крепким, а начальство добрым!",
  "За победу! А кто проиграл, тот моет бокалы!",
];
const speech = toastLines.map((_, i) => new Audio("toast" + i + ".wav"));
let nextToast = Math.floor(Math.random() * speech.length);
let speaking = null;
function silence() {
  if (speaking) speaking.pause();
  speaking = null;
}
function specialUI() {
  const speaker = g.players.find((p) => p.toast);
  if (!speaker) silence();
  else {
    const clip = speech[speaker.toastId];
    if (clip !== speaking) {
      silence();
      speaking = clip;
      clip.currentTime = 5 - speaker.toast / Fight.hz;
      clip.play().catch(() => {});
      sound(1700, 0.23);
    }
    const y = g.players.some((p) => p.away) ? 260 : 188;
    const line = toastLines[speaker.toastId];
    c.save();
    c.font = "italic 19px Russo";
    const w = Math.min(860, c.measureText(line).width + 44);
    rect(480 - w / 2, y - 26, w, 40, "#130c19ed");
    rect(
      480 - w / 2,
      y + 12,
      (w * speaker.toast) / (Fight.hz * 5),
      3,
      "#ffbe39",
    );
    label(line, 480, y, 19, "#ffe4a0");
    c.restore();
  }
  g.players.forEach((p, i) => {
    if (p.away) {
      const x = i ? 670 : 16;
      c.save();
      c.translate(x, 149);
      c.fillStyle = "#101d32";
      c.strokeStyle = "#5bc7fe";
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(0, 0, 274, 81, 13);
      c.fill();
      c.stroke();
      rect(12, 72, (250 * p.away) / (2 * Fight.hz), 3, "#51e391");
      c.textAlign = "left";
      c.fillStyle = "#75d9ff";
      c.font = "14px Russo";
      c.fillText("СМС   •   ПОЛЕХИНА", 16, 25);
      c.fillStyle = "#fff";
      c.font = "20px Russo";
      c.fillText("буду через 5 минут", 16, 55);
      c.restore();
      return;
    }
    const tags = [];
    if (p.poison)
      tags.push("ДУХИ −2 • " + Math.ceil(p.poison / Fight.hz) + " С");
    if (p.tea) tags.push("ЧАЙ + " + Math.ceil(p.tea / Fight.hz) + " С");
    if (p.censer) tags.push("КАДИЛО +5");
    if (p.drunk) tags.push("ПЬЯН • " + Math.ceil(p.drunk / Fight.hz) + " С");
    if (p.weak) tags.push("УРОН ×½ • " + Math.ceil(p.weak / Fight.hz) + " С");
    if (p.master) tags.push("ПЬЯНЫЙ МАСТЕР");
    else if (p.id === 5 && p.hp <= 30) tags.push("НАБЕРИ 100 ЭНЕРГИИ");
    tags.forEach((tag, j) =>
      label(tag, i ? 813 : 146, 142 + 19 * j, 14, "#85eeff"),
    );
    if (p.burn != null && g.tick - p.burn < 22)
      label("−HP", p.x, 285 - (g.tick - p.burn) * 2, 22, "#ff8728");
    if (p.drunk || p.launchTime || p.stun > 30) {
      for (let j = 0; j < 4; j++) {
        const a = g.tick * 0.13 + (j * Math.PI) / 2;
        label(
          p.drunk ? "✦" : "★",
          p.x + 50 * Math.cos(a),
          217 - p.y + Math.sin(a) * 10,
          20,
          "#ffda48",
        );
      }
    }
  });
}
function drawPool(pool) {
  c.save();
  c.translate(pool.x, 468);
  c.globalAlpha = Math.min(1, (pool.until - g.tick) / 30);
  c.fillStyle = "#491c06";
  c.strokeStyle = "#ffae32";
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(0, 0, 72, 13, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#db6911";
  c.beginPath();
  c.ellipse(-4, -2, 61, 8, 0, 0, Math.PI * 2);
  c.fill();
  for (let n = 0; n < 11; n++) {
    const a = (g.tick + 13 * n) % 38;
    rect(-55 + n * 11, -2 - a * 0.52, 3, 4, "#ffe191");
  }
  c.restore();
}
function drawFold(p) {
  const x = p.x + p.dir * 96,
    y = 299;
  c.save();
  c.translate(x, y);
  c.scale(p.dir, 1);
  if (p.attack === "fold") {
    c.fillStyle = "#131332";
    c.strokeStyle = "#edefff";
    c.lineWidth = 2;
    for (let j = 0; j < 2; j++) {
      c.save();
      if (j) c.rotate(Math.PI * Math.min(1, p.age / 10));
      else c.rotate(Math.PI);
      c.fillRect(-12, 0, 24, 34);
      c.strokeRect(-12, 0, 24, 34);
      rect(-9, 2, 18, 29, j ? "#aa74ff" : "#6794ff");
      c.restore();
    }
  }
  if (p.blast) {
    for (let j = 0; j < 3; j++) {
      const r = (25 - p.blast) * 40 - j * 78;
      if (r < 1) continue;
      c.lineWidth = 6 - j;
      c.strokeStyle = ["#fff", "#63dfff", "#984dff"][j];
      c.beginPath();
      c.arc(0, 0, r, -0.72, 0.72);
      c.stroke();
    }
  }
  c.restore();
  if (p.blast)
    label("ХЛОП!", Math.min(876, Math.max(84, x)), y - 45, 24, "#a3ecff");
}

let yelling = false;
function fighter(p, i) {
  if (p.id === 17 && g.intro > 174) return;
  if (p.buff === "ghost" && !g.end) {
    if ((online && seat !== i) || (!online && mode === 0 && i === 1)) return;
  }
  if (p.away) return;
  const m = Fight.moves[p.attack],
    kick = Fight.kicks.includes(p.attack);
  const active = m && m[4] && p.age >= m[1] - 2 && p.age < m[2] - 5 && !g.end;
  const fallen = !p.hp || (p.knocked && p.stun && p.stun < 26 && !p.y);
  const pose = active ? (kick ? 2 : 1) : p.duck ? 3 : 0;
  const phase = Math.floor(p.stride / 28) % 4;
  const running = p.horse && p.walk && !p.y && !active && !fallen && !g.end;
  const unique = fallen
    ? null
    : p.id === 17
      ? g.end && g.winner === i
        ? kuzin[8]
        : p.attack === "perfume"
          ? kuzin[4]
          : p.buffTime > 5 * Fight.hz - 25 && !p.attack
            ? kuzin[5]
            : p.stun && !p.guard
              ? kuzin[7]
              : p.walk && !p.attack && Math.sin(g.tick * 0.23) > 0
                ? kuzin[6]
                : null
      : p.id === 16
        ? g.end && g.winner === i
          ? priest[8]
          : p.prayer
            ? priest[7]
            : p.attack === "tea"
              ? priest[6]
              : p.stun && !p.guard
                ? priest[5]
                : p.walk && !p.attack && !p.duck && Math.sin(g.tick * 0.24) > 0
                  ? priest[1]
                  : null
        : p.attack === "spill"
          ? poses[7]
          : p.attack === "fold"
            ? poses[8]
            : p.toast > 5 * Fight.hz - 42 && !p.attack && !p.master
              ? poses[6]
              : p.master
                ? poses[
                    p.attack === "spit"
                      ? 5
                      : pose === 0 && Math.sin(g.tick * 0.105) > 0
                        ? 4
                        : pose
                  ]
                : null;
  const img =
    unique ||
    (p.horse
      ? running
        ? extras[5 + phase]
        : extras[active ? 1 : 6]
      : p.small
        ? extras[4]
        : sprites[p.id][pose]);
  const height = p.horse
    ? running
      ? [240, 269, 266, 244][phase]
      : 269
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
  if (p.buff === "ghost" && p.buffTime < 5 * Fight.hz - 20)
    c.globalAlpha = mode === 1 ? 0.06 : 0.23;
  if (p.id === 17 && g.intro > 146) {
    const f = (g.intro - 146) / 28;
    c.translate(-p.dir * 57 * f, -Math.sin(f * Math.PI) * 29);
    c.globalAlpha = 1 - f;
  }
  if (erase) {
    c.beginPath();
    c.rect(0, 0, 960, (470 * (g.end - 40)) / 15);
    c.clip();
  }
  if (c === ctx) {
    c.fillStyle = "#090417ac";
    c.beginPath();
    c.ellipse(p.x, 470, w * 0.5, 12, 0, 0, Math.PI * 2);
    c.fill();
  }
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
  if (!fallen && p.drunk) c.rotate(0.1 * Math.sin(g.tick * 0.15));
  if (p.master && !fallen && !active) {
    c.rotate(0.09 * Math.sin(g.tick * 0.105));
    c.shadowColor = "#ce30ff";
    c.shadowBlur = 14;
  }
  if (fallen) {
    c.translate(0, -38);
    c.rotate(-Math.PI / 2);
    c.translate(0, 100);
  } else if (p.stun && !p.guard) c.rotate(-0.16);
  else if (running) c.translate(0, [-31, 0, 0, -28][phase]);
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
  let extension = 0;
  if (p.stretch && active && p.attack !== "throw") {
    // Keep the torso and fist or boot intact, extending the sleeve or shin.
    const split = kick ? 0.72 : 0.815;
    const a = Math.round(img.width * split),
      b = a + 5;
    const extra = Math.max(0, far - (w - anchor) - 10);
    extension = extra;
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
  if (p.id === 1) trainers(p, pose, x, y, w, height, img, extension);
  if (p.censer && c === ctx) {
    if (g.players.some((a) => a.judgment))
      gold.push([c.getTransform(), [p, img, x, y, w, height]]);
    else censer(p, img, x, y, w, height);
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
  if (c === ctx && p.combo >= 2 && p.chain > 0)
    label(p.combo + " × КОМБО", i ? 805 : 155, 160, 25, "#ffde69");
}
function shoutEffect() {
  const p = g.players.find((f) => f.roar > 0);
  if (!p) {
    yelling = false;
    return;
  }
  if (!yelling && enabled) {
    yell.pause();
    yell = voices[p.line];
    yell.currentTime = 0;
    yell.play().catch(() => {});
  }
  yelling = true;
  c.save();
  for (let j = 0; j < 4; j++) {
    c.strokeStyle = "#ffd26588";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(p.x, 284, ((240 - p.roar) * 9 + j * 210) % 840, 0, Math.PI * 2);
    c.stroke();
  }
  label(
    captions[p.line][p.roar > 125 ? 0 : 1],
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
    if (p.cooldown)
      label(
        "СПЕЦ • " + Math.ceil(p.cooldown / Fight.hz),
        i ? 602 : 358,
        118,
        13,
        "#fff",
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
      rect(x, 127, 7.5 * p.horse, 6, "#ffdc6b");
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
  gold = [];
  c.clearRect(0, 0, 960, 540);
  c.save();
  if (g.freeze) c.translate(Math.sin(g.tick * 4) * 4, Math.cos(g.tick * 3) * 3);
  for (let i = 1; i <= (g.arena < 2 ? 53 : 0); i++) {
    const y =
      g.arena === 1
        ? (g.tick * 1.6 + i * 177) % 480
        : 480 - ((g.tick * (1 + (i % 3)) * 0.65 + i * 177) % 450);
    rect(
      ((i * 691) % 960) + 15 * Math.sin(i + g.tick * 0.03),
      y,
      2,
      3,
      g.arena === 1 ? "#ffffffdc" : "#ffb438bb",
    );
  }
  for (const pool of g.pools) drawPool(pool);
  if (g.intro <= 90) busPhase = 0;
  if (g.intro > 90)
    g.players.forEach((p, i) => {
      if (p.id === 17) busArrival(p, i);
    });
  g.players.forEach(fighter);
  g.players.forEach(mist);
  g.players.forEach(blessing);
  voicePrayer();
  for (const p of g.players)
    if (!p.away && (p.attack === "fold" || p.blast)) drawFold(p);
  for (const car of g.cars) {
    if (car.x >= 0 && car.x < 19) sound(125, 0.75);
    c.drawImage(extras[2], car.x - 305, 359, 305, 120);
    if (!car.hit) label("МАШИНА VOYAH FREE", 480, 181, 25, "#ffe066");
  }
  for (const s of g.shots) {
    if (s.food) {
      c.save();
      c.translate(s.x, 354);
      for (let n = 0; n < 22; n++) {
        c.fillStyle = ["#ff6633", "#dff186", "#fff4c9", "#b96925"][n % 4];
        c.beginPath();
        c.ellipse(
          -Math.sign(s.v) * (n % 7) * 7,
          Math.sin(n * 23 + g.tick * 0.25) * 14,
          6,
          3,
          n,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      c.restore();
      continue;
    }
    if (Fight.skills[g.ids[s.owner]] === "egg") {
      c.save();
      c.translate(s.x, 354);
      c.rotate(Math.sin(g.tick * 0.15) * 0.37);
      c.shadowBlur = 14;
      c.shadowColor = "#ffba11";
      c.beginPath();
      c.moveTo(0, -39);
      c.bezierCurveTo(26, -39, 45, 36, 0, 36);
      c.bezierCurveTo(-45, 36, -26, -39, 0, -39);
      c.fillStyle = "#fff6cd";
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = "#542709";
      c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = "white";
      c.beginPath();
      c.ellipse(-9, -12, 7, 13, 0.4, 0, Math.PI * 2);
      c.fill();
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
        const n = f.blocked
          ? 9
          : f.attack === "whip"
            ? 8
            : f.heavy
              ? 7
              : Fight.kicks.includes(f.attack)
                ? 5
                : 6;
        if (f.attack === "lightning") {
          sound(65, 0.78, true);
          sound(72, 0.64);
        }
        if (f.attack === "fold") {
          sound(980, 0.08);
          playHit(8, 0.58);
        }
        if (!(f.attack === "fire" && Fight.skills[f.id] === "egg"))
          playHit(n, f.blocked ? 0.33 : 0.72);
        sound(f.blocked ? 470 : f.heavy ? 96 : 155, 0.14);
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
  for (const s of g.splats) splatter(s);
  hud();
  shoutEffect();
  specialUI();
  g.players.forEach(scentCard);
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
    label(g.ids[g.winner] === 15 ? "УВОЛЕН" : "ДОСТУП ЗАКРЫТ", 0, 20, 56);
    c.restore();
  } else if ((g.intro && g.intro <= 90) || g.end) {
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
  judgment();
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
