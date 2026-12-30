const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ctx = $("#screen").getContext("2d");
// Keep physics, input and HUD in 960 × 540 units, render at double density.
ctx.scale(2, 2);
const heroes = all(".hero"),
  tabs = all("nav button");
const difficulty = ["ЛЁГКАЯ", "СРЕДНЯЯ", "СЛОЖНАЯ"];
let mode = 0,
  level = 1,
  pick = 5,
  opponent = 8,
  side = 0,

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
  "НПО НА ЛУНЕ","ВИТРАЖНАЯ ТЕРРАСА","ВЫСОТА НПО",
];
let arena = 4,
  voice = Math.floor(Math.random() * 5);
function selectArena(delta = 0) {

  arena = (arena + delta + arenaNames.length) % arenaNames.length;
  $("#stage").dataset.arena = arena;
  $("#arenaName").textContent =
    arenaNames[arena];
  if(delta)NightArt.prepare([pick,opponent],arena).catch(console.warn);
  if (delta) sound();
}
$("#prior").onclick = () => selectArena(-1);
$("#after").onclick = () => selectArena(1);
selectArena();
function sound(f = 310, d = 0.09, noise = false) {
  if (!enabled || !window.AudioContext || !NightLab.settings.effects) return;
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
  v.gain.value = NightLab.settings.effects*(noise ? 0.15 : 0.37);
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
  (pose===4 ? [[img.width*.26,img.height*.94,0],[img.width*.91,img.height*.64,0]] : kit[pose][1]).forEach(([u, v, angle], i) => {
    c.save();
    c.translate(
      x + (w * u) / img.width + (i && (pose === 2 || pose===4) ? extra : 0),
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
  ][priest.indexOf(img)] || [.4,.25];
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
      line.volume = NightLab.settings.voice;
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
  const scale = g.ids.every((id) => id === 18) ? 0.78 : 1;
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
  if (!p.buffTime||NightShow.visible(g,i)) return;
  const scent = Fight.scents[p.scent];
  const x =
    g.players[1 - i].buffTime || p.buff === "ghost"
      ? i
        ? 739
        : 221
      : Math.max(211, Math.min(749, p.x));
  c.save();
  c.translate(x, 205);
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
const accent = canvas(ctx.canvas.width, ctx.canvas.height);
accent.getContext("2d").scale(2, 2);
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
  Anime.camera(c,g);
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


const poses = [], actions = [];
// Artwork has uneven gutters. Split on the empty strips before alpha trimming.
const layouts=[
  [[0,400,811,1254],[0,412,838,1254]],
  [[0,390,818,1254],[0,415,832,1254]],
  [[0,412,844,1254],[0,325,744,1254],[0,412,775,1254]],
  [[0,324,619,946,1254],[0,315,636,928,1254]],
  [[0,431,803,1254],[0,408,847,1254]],
  [[0,309,614,933,1254],[0,312,625,940,1254]],
];
function splitSheet(image, [xs,ys,last] = [[0,418,836,1254],[0,418,836,1254]]) {
  const cells=[];
  for(let row=0; row<ys.length-1; row++){
    const edges=last && row===ys.length-2?last:xs;
    for(let col=0;col<edges.length-1;col++)
      cells.push(cut(image,edges[col],ys[row],edges[col+1]-edges[col],ys[row+1]-ys[row]));
  }
  return cells;
}
function roster(images, overrides, athlete) {
  // Existing slots keep their atlas coordinates, including the drone at portraits[16].
  for (const [n, img] of images.slice(0, 4).entries()) {
    const xs = n ? [0, 313, 627, 940, 1254] : [0, 300, 625, 940, 1248];
    const ys = n ? [0, 314, 627, 940, 1254] : [0, 312, 625, 945, 1260];
    for (let r = 0; r < 4; r++)
      sprites[n*4+r] = xs.slice(0,4).map((x,col) =>
        cut(img,x,ys[r],xs[col+1]-x,ys[r+1]-ys[r]));
  }
  const special = images[4];
  extras.push(
    cut(special, 0, 0, 627, 627),
    cut(special, 627, 0, 627, 627),
    cut(special, 0, 627, 700, 627),
    heads[16],
    cut(special, 700, 627, 554, 627),
  );
  const updated = [6,12,16];
  for (const [row,id] of updated.entries()) {
    const xs=[0,310,600,955,1298,1619], ys=[0,322,647,971];
    const cells=xs.slice(0,5).map((x,col)=>cut(overrides,x,ys[row],xs[col+1]-x,ys[row+1]-ys[row]));
    heads[id]=cells.shift();
    sprites[id]=cells;
  }
  sprites[1].forEach(socks);
  sprites[14]=[...athlete.slice(0,4),athlete[5]];
  sprites[17]=[priest[0],priest[2],priest[3],priest[4]];
  sprites[18]=kuzin.slice(0,4);
  for(const [id, name] of Fight.names.entries()) {
    const idle = sprites[id][0], shot=canvas(632,627), o=shot.getContext("2d");
    o.imageSmoothingEnabled=false;
    const size=idle.height*.55;
    o.drawImage(idle,(idle.width-size)/2,0,size,size,0,0,632,627);

    if (NightArt.portrait(o,id)) heads[id]=shot;
    else if (Anime.has(id)) {
      Anime.portrait(o,id);
      heads[id]=shot;
    }
    photos.push(shot);
    const b=document.createElement("button");
    b.dataset.id=id;b.title=id===17?"Сергей Моисеев":id===18?"Никита Кузин":name;
    b.setAttribute("aria-label",name);
    const thumb=canvas(138,138), src=heads[id],w=Math.min(150,144*src.width/src.height);
    thumb.getContext("2d").drawImage(src,(138-w)/2,3,w,144);

    b.appendChild(thumb);b.onclick=()=>select(id);
    $("#grid").appendChild(b);
  }
}
const movesGuide=[
  ["Дрон · прямой полёт","VOYAH · два проезда"],
  ["Руки до обеда · до 480","Сверхурочные · +35%"],
  ["Вампиризм · лечит до 2","ЛИПТОН! · притяжение"],
  ["Волна · подбрасывает","Квадробер · разгон"],
  ["Рандом · один предмет","Двойной · два предмета"],
  ["Разлил · перекрывает участок пола","За здоровье! · путает управление"],
  ["Волна · подбрасывает","Баттл · путает направление"],
  ["Огненный шар · снаряд","Агрессия · копи до +10 за время и потерю HP"],
  ["Хлыст · до 450","Рукопожатие · до 180"],
  ["Водка · замораживает","Дезориентация · скачки"],
  ["Смех · отталкивает","Ромчик · вызывает бойца"],
  ["Fold · к стене","СМС · пропажа и лечение"],
  ["Отрыжка · S + E волна","Мини · уязвим для ног"],
  ["Огненный шар · снаряд","Пулемёт · шесть струй"],
  ["Яйцо · снаряд","Ипотека · шесть списаний"],
  ["Телепорт · за спину","Крик · пробивает блок"],
  ["Спутник · отмечает цель","Фишкомёт · очередь"],
  ["Чай · лечит","Молитва · молния"],
  ["Духи · яд","Парфюм · один из пяти"]
];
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
    if(el.dataset.fighter!==String(id)&&!NightStage.minimal()){
      const picture=el.querySelector("canvas");
      picture.getAnimations().forEach(a=>a.cancel());
      picture.animate([{opacity:.55,translate:(i?22:-22)+"px 0"},{opacity:1,translate:"0 0"}],{duration:280,easing:"ease-out"});
    }
    el.dataset.fighter=id;
    const pad=i&&mode===1;
    el.title=id===5?"Пьяный мастер при 30 HP или меньше и 100 энергии. Один раз за раунд, на 10 секунд.":movesGuide[id].join(" • ");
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
        : (pad?"N3":"E")+" · "+movesGuide[id][0]+"<br>"+
          (id===7?"":pad?"N9 · ":"R · ")+movesGuide[id][1]+
          ([8,14].includes(id)?"<br>"+(pad?"K + N9":"S + R")+" · "+(id===8?"Конь":"Гигант"):id===5?"<br>Мастер · HP ≤ 30, энергия 100":"")) +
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
Promise.all([Promise.all([Anime.ready,NightArt.ready]), ...[...portraits, ...team, ride, artRoster, specialSheet,priestSheet,kuzinSheet,pazSheet,duoHeads,valyanikovSheet,...actionSheets].map(prepare)]).then(([, ...images]) => {
  actions.push(...images.splice(-actionSheets.length).map((sheet,i)=>splitSheet(sheet,layouts[i])));
  const athlete=splitSheet(images.pop(), [[0,512,1024,1536],[0,512,1024]]);
  actions[5][14]=athlete[4];
  const faces=images.pop(), bus=images.pop();
  paz=cut(bus,0,0,bus.width,bus.height);
  kuzin.push(...splitSheet(images.pop()));
  priest.push(...splitSheet(images.pop()));
  poses.push(...splitSheet(images.pop()));
  heads.push(...images.slice(0, 17),cut(faces,0,0,887,887),cut(faces,887,0,887,887));
  FXAudio.setKwon(Balance.toasts.map((_,i)=>`toast${i}.wav`));
  roster(images.slice(17),images.at(-1),athlete);
  const atlas = images.at(-2);
  for (let j = 0; j < 4; j++)
    extras.push(cut(atlas, (j % 2) * 627, Math.floor(j / 2) * 627, 627, 627));
  $("#start").disabled = false;
  $("#practice").disabled = false;
  $("#demo").disabled = false;
  update();
}).catch((error) => {
  $("#start").textContent="ОШИБКА РЕСУРСОВ";
  dialog("Не удалось загрузить бойцов", "Обнови страницу или проверь игровые файлы: "+error.message);
});
function update() {
  selectArena();
  $("#comboHeading").textContent="Четыре серии · "+Balance.names[pick];
  $("#comboList").replaceChildren(...NightStrings.paths.map(path=>{
    const row=document.createElement("tr");
    for(const text of [NightStrings.notation(path),path.replaceAll("L","1").replaceAll("H","2"),NightStrings.title(pick,path)]){
      row.insertCell().textContent=text;
    }
    return row;
  }));
  NightArt.prepare([pick,opponent],arena).catch(console.warn);
  tabs.forEach((b, i) => b.classList.toggle("on", i === mode));
  refresh();
  $("#setting").innerHTML = [
    "<small>СЛОЖНОСТЬ</small>" + difficulty[level],
    "ИГРОК " + (side + 1),
    "<small>МУЛЬТИПЛЕЕР</small>ПОИСК И КОМНАТЫ",
  ][mode];
  $("#prev").hidden=$("#next").hidden=mode===2;
  $("#option").classList.toggle("network",mode===2);
  if (!$("#start").disabled)
    $("#start").textContent = mode===2 ? "В ЛОББИ" : "НАЧАТЬ БОЙ";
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
  if (mode === 2) return;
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
$("#sound").onclick = () => {if(enabled)synth?.cancel();
  FXAudio.reset();
  for (const sample of [...clips, ...voices]) sample.muted = enabled;
  $("#sound").classList.toggle("mute", !(enabled = !enabled));
  sound();
  if (enabled) FXAudio.unlock();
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
let tape=null,review=null,releaseMask=0;
function saveTape(){
  if(!tape?.frames.length)return;
  $("#replay").disabled=false;
  try{localStorage.setItem("gida-replay",JSON.stringify(tape));}catch{}
}
try{
  tape=JSON.parse(localStorage.getItem("gida-replay"));
  $("#replay").disabled=!tape?.frames?.length;
}catch{}
function seekReplay(at){
  const next=NightReplay.seek(tape,at);
  g=next;review.at=Math.max(0,Math.min(at,tape.frames.length));
  lastFx=g.fx;FXAudio.seek(g);trioArt(g).catch(console.warn);
}
$("#replay").onclick=()=>{
  if(online||g||!tape)return;
  guide.close();
  review={at:0,hold:false,once:false,rate:1,remainder:0};
  try{seekReplay(0);}catch(error){review=null;dialog(error.message,"Выбери бойцов и сыграй новый матч");return;}
  menu.hidden=true;paused=started=playback=false;
  $("#stage").dataset.arena=g.arena;
};
function reviewKey(code){
  if(code==="KeyP")review.hold=!review.hold;
  if(code==="ArrowDown"||code==="ArrowUp"){
    review.rate=Math.max(.25,Math.min(4,review.rate*(code==="ArrowUp"?2:.5)));
    review.remainder=0;
  }
  if(code==="Period")review.hold=review.once=true;
  if(code==="BracketLeft"||code==="BracketRight")seekReplay(review.at+(code==="BracketLeft"?-144:144));
  if(code==="Escape")reset();
}
function reviewStep(){
  if((review.hold&&!review.once)||review.at>=tape.frames.length)return;
  review.remainder+=review.once?1:review.rate;
  review.once=false;
  while(review.remainder>=1 && review.at<tape.frames.length){
    NightReplay.advance(g,tape.frames[review.at++]);
    review.remainder--;
  }
}
function reset() {
  if(NightLab.presenting()){NightLab.reset();NightArt.prepare([pick,opponent],arena).catch(console.warn);}
  if(!review && !playback && g && !g.training)saveTape();
  review=null;accent.hidden=true;synth?.cancel();praying=false;
  playback=false;
  FXAudio.reset();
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
$("#home").onclick = $("#leave").onclick = ()=>online?.bout&&seat===2?online.grid():reset();
function pause() {
  if(online?.bout&&seat===2)return online.grid();
  if (!g || g.done || popup.open) return;
  taps = [0, 0];
  keys = [0, 0];
  clearKeys();send(false,true);
  paused = true;
  dialog(
    online ? "ВЫЙТИ ИЗ БОЯ?" : "ПАУЗА",
    online
      ? online.bout?"Выход из турнирной серии отдаст победу сопернику.":"Сетевой матч продолжается. Выход игрока закроет комнату."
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
const sent=[],changes=[[],[]];
function clearKeys(){
  for(const [i,list] of changes.entries()){
    list.length=0;
    if(g && !online){Fight.release(g,i);releaseMask|=1<<i;}
  }
  sent.length=0;
}
function send(again = false,clear=false) {
  if (!online || seat > 1 || !token || (g?.done && !again)) return;
  const history=sent.join(",");
  sent.push(keys[0]);if(sent.length>8)sent.shift();
  fetch(
    "/input?code=" +
      code +
      (online.bout?"&bout="+online.bout:"") +
      "&n=" +
      ++seq +
      "&k=" +
      keys[0] +
      "&v=2&h="+history+(clear?"&reset":"")+(again ? "&again" : ""),
    { method: "POST", headers: { "X-Player": token } },
  ).catch(() => {});
}
// The format belongs to one match. A regular start always requests a duel.
const lineup=[[5,6,9],[8,7,11]];
const trioBox=$("#trios");
function paintTeam(){
  trioBox.replaceChildren();
  lineup.forEach((row,i)=>{
    if(mode===2&&i===1)return;
    const block=document.createElement("div");
    const title=document.createElement("strong");
    title.textContent=i?mode===0?"СОПЕРНИК   /   ИИ":"ВТОРОЙ ИГРОК":"ПЕРВЫЙ ИГРОК";
    block.append(title);
    row.forEach((id,j)=>{
      const picker=document.createElement("select"),desc=document.createElement("small");
      Fight.names.forEach((name,n)=>picker.add(new Option(name,n)));
      picker.value=id;
      picker.onchange=()=>{
        const other=row.indexOf(+picker.value);
        if(other>=0)row[other]=id;
        row[j]=+picker.value;paintTeam();
      };
      desc.textContent=(j===0?"Старт":i?j===1?"Num 7":"Num +":j===1?"Z":"X")+"   •   "+NightShift.assists[id][0]+"   /   "+Fight.titles[Fight.skills[id]]+"   /   "+Fight.ult[id];
      block.append(picker,desc);
    });
    trioBox.append(block);
  });
  $("#squadPlay").textContent=mode===2?"В ЛОББИ 3×3":"ИГРАТЬ 3×3";
}
$("#shiftPanel").ontoggle=()=>{
  if(!$("#shiftPanel").open)return;
  for(const [i,id] of [pick,opponent].entries()){
    const row=lineup[i],j=row.indexOf(id);
    if(j>0)row[j]=row[0];
    row[0]=id;
  }
  paintTeam();
};
$("#squadPlay").onclick=()=>{
  guide.close();pick=lineup[0][0];opponent=lineup[1][0];update();
  start(false,lineup.map(a=>a.slice()));
};
function trioArt(game){
  return NightArt.prepare(game.order?.flat()||game.ids,game.arena);
}
function showAssist(game,team,i,foreground){
  const u=team.call;
  if(!u||game.scene)return;
  const p=team.bench[u.slot];
  if(!p.hp)return;
  // Calls advance age after resolving. Use the same tick for the drawing,
  // including the delayed satellite and tea. Floor hazards outlive their owner.
  const {active:at,span:duration}=NightShift.timing(u.id);
  const span=Math.min(duration,Balance.links.tag.active);
  const age=Math.max(0,u.age-1),active=!u.hurt&&age>=at&&age<at+span;
  const exit=u.hurt?Math.max(0,u.age-at-duration):Math.max(0,age-at-span);
  // Only the delivery crosses the front plane. Idle partners and lingering
  // hazards stay behind the two main fighters.
  const front=!u.hurt&&age>=at-3&&age<at+10;
  if(front!==foreground)return;
  const ghost={...p,x:u.x,y:0,dir:u.dir,walk:u.age<12?4:0,gait:(u.age%12)/12,
    assistAge:u.hurt?at+exit:age,assistAt:at,assistHurt:u.hurt,
    stun:u.hurt?9:0,stretch:u.id===1&&active?12:0,
    attack:active?({6:"low",7:"jab",8:"whip",11:"fold",13:"upper"}[u.id]||"body"):"",
    age:active?(u.id===11?18:u.id===7?4:9):0};
  if(u.id===12&&age>=at&&!u.done){
    c.save();c.fillStyle="#92f1856b";c.strokeStyle="#d1ff80";c.lineWidth=1.5;
    for(let n=0;n<6;n++){
      c.beginPath();c.ellipse(u.x+u.dir*(24+24*n),427+9*Math.sin(n+u.age*.1),29,18,0,0,Math.PI*2);
      c.fill();c.stroke();
    }
    c.restore();
  }
  if(u.id===16&&u.age<=36){
    c.strokeStyle="#ffb547";c.lineWidth=3;c.beginPath();c.ellipse(u.target,466,72,13,0,0,Math.PI*2);c.stroke();
  }
  if(u.id===5&&age>=at&&!u.done){
    c.fillStyle="#ffd563aa";c.beginPath();c.ellipse(u.target,467,62,7,0,0,Math.PI*2);c.fill();
  }
  if(exit>=Balance.links.tag.recover)return;
  const fade=Math.min(1,(age+3)/6,1-exit/Balance.links.tag.recover);
  const step=Math.max(0,Math.min(1,(age-at+5)/5,(at+14-age)/5));
  const x=u.x+u.dir*(step*20-exit*exit*.28);
  c.save();c.globalAlpha=(front?1:.86)*fade;
  c.translate(x,470+step*8);c.scale(u.dir*.86,.86);
  c.fillStyle="#15152bd6";c.beginPath();c.ellipse(0,0,66,8,0,0,Math.PI*2);c.fill();
  if(front){
    c.strokeStyle=i?"#ffb070":"#84faff";c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,70,10,0,0,Math.PI*2);c.stroke();
  }
  if(!NightArt.body(c,game,ghost,i))Anime.body(c,game,ghost,i);
  if(front&&age>=at)NightStage.assist(c,game,u,age-at,i);
  c.restore();
  if(exit<6)label(NightShift.assists[u.id][0],Math.max(108,Math.min(852,x)),219,13,i?"#ffce87":"#a1ffff");
}
function trioHud(){
  g.teams.forEach((team,i)=>{
    for(const [j,p] of team.bench.entries()){
      const x=i?839-j*120:13+j*120;
      rect(x,103,109,33,"#101827ee");
      if(p.hp&&p.blue)rect(x,132,Math.min(100,p.hp+p.blue)*1.04,3,"#498aff");
      rect(x,132,p.hp*1.04,3,p.hp?"#57ddda":"#9d4552");
      c.drawImage(heads[p.id],x,103,28,28);
      if(team.held?.slot===j){
        c.save();c.lineWidth=3;c.strokeStyle="#ffb547";c.beginPath();
        c.arc(x+14,117,13,-Math.PI/2,Math.PI*(2*team.held.age/Balance.links.tag.hold-.5));c.stroke();c.restore();
      }
      const note=team.held?.slot===j?"ВХОД "+team.held.age+"/14":!p.hp?"ВЫБЫЛ":Math.ceil(p.hp)+" HP"+(p.helperLock||team.shared?"  •  "+Math.ceil(Math.max(p.helperLock,team.shared)/72)+" с":"");
      const key=i&&mode===1?(j?"N+":"N7"):(j?"X":"Z");
      label(key+"   "+Fight.names[p.id].slice(0,10),x+31,115,9,"#f4f0e7","left");
      label(note,x+31,128,10,"#ffb547","left");
    }
    const tag=team.tag?"СМЕНА":team.lock?"СМЕНА   "+(team.lock/72).toFixed(1):team.broken?"":"◆  РАЗРЫВ";
    label(tag,i?813:147,96,11,"#57ddda");
  });
  if(g.replacing)label("СМЕНА   /   "+g.replacing,480,237,32,"#ffb547");
}
function network(order) {
  if (location.protocol === "file:")
    return dialog(
      "СЕТЕВАЯ ИГРА",
      "Запусти node server.js и открой http://localhost:3000",
    );
  function snapshot(game,raw=[]) {
    if(!g||g.done&&!game.done)tape=NightReplay.record(game);
    else if(tape){
      const diff=game.tick-g.tick;
      const batch=raw.filter(([tick])=>tick>g.tick);
      if(diff!==batch.length)tape=NightReplay.record(game);
      else for(const [t,a,b,clear] of batch){
        tape.frames.push([a,b,clear]);
        if(t===game.tick&&tape.frames.length-tape.points.at(-1)[0]>=360)tape.points.push([tape.frames.length,structuredClone(game)]);
      }
    }
    if (!g || (g.done && !game.done)) {
      trioArt(game).catch(console.warn);
      FXAudio.reset();
      popup.close();
      paused = false;
      menu.hidden = true;
      started = false;
      lastFx = null;
      seenEgg.fill(-1);
      yelling = false;
    }
    if(!g||g.done&&!game.done)FXAudio.seek(game);
    g=game;
    $("#stage").dataset.arena=g.arena;
  }
  token=null;
  window.Lobby.open({
    pick,arena,team:order?.[0],portrait:id=>heads[id],
    onMatch({online: stream,seat: s,code: c,token: t,game}) {
      sent.length=0;online=stream;seat=s;code=c;token=t;seq=0;
      taps=[0,0];keys=[0,0];
      snapshot(game);
    },
    onGame:snapshot,
    onGrid(){
      online=null;
      reset();
    },
    onError(reason) {reset();dialog("СЕТЕВАЯ ИГРА",reason);}
  });
}
function start(training=false,order=null) {
  if ($("#start").disabled) return;
  clearKeys();NightLab.reset();
  FXAudio.reset();
  sound(140, 0.33);
  FXAudio.unlock();
  if (mode === 2 && !training) return network(order);
  taps = [0, 0];
  keys = [0, 0];
  brain = { wait: 0 };
  paused = false;
  started = false;
  lastFx = null;
  seenEgg.fill(-1);
  yelling = false;
  menu.hidden = true;
  g = Fight.create(pick, opponent, arena, voice);
  if(order)Fight.squads(g,order);
  trioArt(g).catch(console.warn);
  releaseMask=0;
  g.simple=[NightLab.settings.simple,mode===1&&NightLab.settings.simple];
  if (training) {
    g.training=g.lab=true;
    g.intro=0;
    g.players.forEach((p,i)=>{
      p.x=i?536:424;
      if(p.id!==7)p.meter=Balance.meter.limit;
    });
  }
  if(training)NightLab.setup(g);
  else tape=NightReplay.record(g);
  voice = (voice + 1) % 5;
}
$("#start").onclick = () => start();
$("#practice").onclick = () => start(true);
let playback=false;
function demo(){
  if(g||online||$("#demo").disabled)return;
  pick=5;opponent=8;arena=4;mode=1;side=0;update();start();
  playback=true;g=NightDemo.create();
}
$("#demo").onclick=demo;
const maps = [
  "KeyA KeyD KeyW KeyS ArrowLeft ArrowUp ArrowRight ArrowDown Space ShiftLeft KeyQ KeyE KeyR KeyF KeyZ KeyX",
  "KeyJ KeyL KeyI KeyK Numpad1 Numpad2 Numpad4 Numpad5 Numpad0 NumpadEnter Numpad6 Numpad3 Numpad9 Numpad8 Numpad7 NumpadAdd",
].map((m) => m.split(" "));
NightLab.bind(maps);
function input(e) {
  if (window.Lobby?.active || guide.open || popup.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let down = e.type === "keydown";
  if(review){if(down)reviewKey(e.code);e.preventDefault();return;}
  if(down&&!e.repeat&&e.code==="KeyC"&&!g){e.preventDefault();return demo();}
  if(playback&&down&&e.code==="Enter"){
    e.preventDefault();playback=false;mode=0;tape=NightReplay.record(g);changes.forEach(list=>list.length=0);keys.fill(0);taps.fill(0);update();return;
  }
  if (down && !e.repeat && e.code==="KeyT" && (!g || g.training)) {
    e.preventDefault();
    return start(true);
  }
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
  if(down&&!e.repeat&&NightLab.handle(e.code)){e.preventDefault();return;}
  const i = maps[0].includes(e.code) ? 0 : 1,
    n = maps[i].indexOf(e.code);
  if (n < 0 || n>=14 && !g.teams || (i && mode !== 1)) return;
  e.preventDefault();
  if (e.repeat) return;
  const old=keys[i];
  keys[i] = down ? keys[i] | (1 << n) : keys[i] & ~(1 << n);
  if(!online && old!==keys[i]){
    changes[i].push(keys[i]);
    if(changes[i].length>12)changes[i].shift();
  }
  send();
}
window.onkeydown = window.onkeyup = input;
window.onblur = () => {
  taps = [0, 0];
  keys = [0, 0];
  clearKeys();send(false,true);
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
  sample.volume = volume*NightLab.settings.effects;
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
let yelling = false;
function fighter(p,i) {
  if(p.attack==="vanish"&&p.age>=5&&p.age<10&&!NightStage.minimal())return;
  if (p.id === 18 && g.intro > 174) return;
  if (p.buff === "ghost" && !g.end) {
    if ((online && seat !== i) || (!online && mode === 0 && i === 1)) return;
  }

  if (p.effects.hide) return;
  c.save();
  Cast.before(p,i);
  c.restore();
  spriteBody(p,i);
  c.save();
  Cast.after(p,i);
  c.restore();
}
function spriteBody(p, i) {
  const m = Fight.moves[p.attack],
    kick = Fight.kicks.includes(p.attack);
  const active = m && m[4] && p.age >= m[1] - 2 && p.age < m[2] - 5 && !g.end;
  const fallen = !p.hp || (p.knocked && p.stun && p.stun < 26 && !p.y);
  const pose = active ? (kick ? 2 : 1) : p.duck ? 3 : 0;
  const phase = Math.floor(p.stride / 28) % 4;
  const running = p.horse && p.walk && !p.y && !active && !fallen && !g.end;
  const low=active && (p.attack==="low"||p.attack==="sweep") && !p.horse && !p.small && !p.effects.demon;
  const unique = fallen
    ? null
    : p.id===14 && p.attack==="fire" && p.age<m[1] ? sprites[14][4]
    : low ? (p.id<16?actions[5][p.id]:actions[6][p.id-16])
    : p.id === 18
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
      : p.id === 17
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
        : p.attack==="puddle"?poses[7]:p.attack==="fold"?actions[1][p.age<15?3:4]:
        p.effects.toast?poses[6]:p.effects.demon?poses[p.attack==="food"?5:pose===0&&Math.sin(g.tick*.105)>0?4:pose]:null;
  const img = unique || (p.horse
    ? running
      ? extras[5 + phase]
      : extras[active ? 1 : 6]
    : p.small
      ? actions[4][p.attack==="burp"?8:7]
      : sprites[p.id][pose]);
  const height = p.horse
    ? running
      ? [240, 269, 266, 244][phase]
      : 269
    : p.small
      ? 102
      : (low ? p.attack==="sweep"?124:177 : pose === 3 ? 155 : 220) * (p.big ? 1.52 : 1);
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
  if (p.id === 18 && g.intro > 146) {
    const f = (g.intro - 146) / 28;
    c.translate(-p.dir * 57 * f, -Math.sin(f * Math.PI) * 29);
    c.globalAlpha = 1 - f;
  }
  if (erase) {
    c.beginPath();
    c.rect(0, 0, 960, (470 * (g.end - 40)) / 15);
    c.clip();
  }
  if (c === ctx && p.buff!=="ghost") {
    c.fillStyle = g.arena===6 ? "#34163763" : "#090417ac";
    c.beginPath();
    c.ellipse(p.x, 470, w * .5 * (1-Math.min(.48,p.y/430)), 10, 0, 0, Math.PI * 2);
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
  if(p.buff!=="ghost"&&NightStage.spark(p))NightStage.glow(c,g);
  if ((!NightLab.settings.classic && (NightArt.body(c,g,p,i) || Anime.body(c,g,p,i))) || Cast.body(p,i)) {
    c.restore();
    return;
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
  let extension=0;
  if (p.stretch && active && p.attack !== "throw") {
    // Keep the torso and fist or boot intact, extending the sleeve or shin.
    const split = kick ? 0.72 : 0.815;
    const a = Math.round(img.width * split),
      b = a + 5;
    const extra = Math.max(0, Math.min(far,Balance.stats.reach) - (w - anchor) - 10);
    extension=extra;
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
  if (p.id === 1) trainers(p, low ? 4 : pose, x, y, w, height, img, extension);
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
    yell.volume=NightLab.settings.voice;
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
  if(NightLab.settings.subtitles)label(
    captions[p.line][p.roar > 125 ? 0 : 1],
    480,
    (NightShow.visible(g,g.players.indexOf(p))?458:210) + Math.sin(g.tick) * 5,
    39,
    "#ffda48",
  );
  c.restore();
}
const statusNames={
  guardBreak:"ЩИТ РАЗБИТ", ice:"ЛЁД", hide:"ВНЕ СЕТИ", weak:"УРОН ×½",
  drunk:"ПЬЯН", demon:"МАСТЕР", slow:"МЕДЛЕННО", confused:"СМУЩЕНИЕ",
  summon:"РОМЧИК", burst:"ФИШКИ", quad:"КВАДРОБЕР", cow:"МОЛОКО",
  chicken:"КУРИЦА", blink:"МИРАЖ", overtime:"УРОН +35%", breakFree:"ОТХОД",
};
function hud() {
  const panels=NightShow.occupied(g),trial=g.training&&NightLab.practicing();
  const shade=c.createLinearGradient(0,0,0,128);
  shade.addColorStop(0,"#060415ee");shade.addColorStop(.65,"#160d2bab");shade.addColorStop(1,"#17082000");
  c.fillStyle=shade;c.fillRect(0,0,960,128);
  g.players.forEach((p,i)=>{
    const col=colors[p.id], edge=i?933:27, align=i?"right":"left";
    const text=(value,y,size,color="#fff",dx=0)=>label(value,edge+(i?-dx:dx),y,size,color,align);
    const passive=p.id===7, k=i&&mode===1?"NUM 9":"R";
    const charge=passive?Balance.aggression.fill(p):p.meter/Balance.meter.limit;
    const charged=passive?charge>=1:Fight.ready(p);
    c.save();
    if(i){c.translate(960,0);c.scale(-1,1)}
    function bar(y,h,value,color,length) {
      const w=length*Math.min(1,Math.max(0,value));
      c.save();c.translate(82,y);c.transform(1,0,-.52,1,0,0);
      rect(-3,-3,length+6,h+6,"#100a1c");
      rect(-1,-1,length+2,h+2,"#fff4b6");
      rect(0,0,length,h,"#492036");
      if(y===50){
        if(p.hp&&p.blue)rect(0,0,Math.min(length,w+p.blue*length/100),h,"#447dff");
        const hit=g.events.findLast(e=>e.kind==="hit"&&e.owner!==i&&e.damage>0);
        if(hit)rect(0,0,Math.min(length,w+hit.damage*length/100*Math.max(0,1-(g.tick-hit.tick)/27)),h,"#ffe7ca");
      }
      rect(0,0,w,h,color);
      if(y===72)rect(length*Balance.guard.recoverAt/100,0,2,h,"#171629");
      if(passive&&y===513){
        for(let j=1;j<10;j++)rect(length*j/10,0,j%2?1.5:2.5,h,"#270f26");
        if(w>2)rect(w-2,0,2,h,"#ffffd8");
      }
      rect(0,0,w,Math.min(4,h*.3),"#ffffff80");
      rect(0,h*.72,w,h*.28,"#23002531");
      c.restore();
    }
    bar(50,17,p.hp/Balance.stats.baseHP,NightStage.spark(p)?"#ff5628":col,352);
    bar(72,6,p.energy/Balance.stats.maxEnergy,p.manaLock?"#ff553a":"#ffcf40",339);
    c.save();c.translate(-54,0);
    const heat=charged?"#ff383b":charge>=.5?"#ff6735":"#ffb838";
    bar(513,10,charge,passive?heat:charged?"#40ffd9":"#c88cff",trial?211:273);
    c.restore();
    c.beginPath();c.moveTo(11,35);c.lineTo(99,35);c.lineTo(74,97);c.lineTo(21,97);c.closePath();
    c.strokeStyle="#100819";c.lineWidth=7;c.stroke();
    c.strokeStyle="#ffdc88";c.lineWidth=3;c.stroke();c.clip();
    c.imageSmoothingEnabled=true;
    c.fillStyle="#221637";c.fillRect(10,30,90,75);
    c.drawImage(heads[p.id],12,28,80,80);
    c.restore();
    const who=online?(seat===i?"ВЫ":"P"+(i+1)):g.training&&i&&mode!==1?"МАНЕКЕН":!mode&&i?"ИИ":"P"+(i+1);
    const name=online?.names?online.names[i].slice(0,12):Fight.names[p.id];
    text(name+"  /  "+who,45,name.length>10?14:17,"#fff",76);
    for(let j=0;j<2;j++)label("◆",(i?540:420)+(i?1:-1)*20*j,44,16,j<g.wins[i]?"#ffcd42":"#a69fb0");
    text(Math.ceil(p.hp)+" HP"+(p.horse?"   КОНЬ +"+Math.ceil(p.horse):""),64,13,"white",75);
    if(passive){
      const spent=g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.angerBonus&&g.tick-e.tick<31);
      const hurt=g.events.findLast(e=>e.kind==="hit"&&e.target===i&&e.deltaHP>0&&g.tick-e.tick<22);
      const bonus=Balance.aggression.bonus(p);
      text("АГРЕССИЯ    "+Math.floor(100*charge)+"%    •    УДАР +"+bonus,506,12,charged?"#fff297":"#ffdda0",4);
      const cue=spent?"БОНУС УДАРА  +"+spent.angerBonus:charged?"СЛЕДУЮЩИЙ УДАР  +10":
        hurt?"ПОЛУЧЕН УРОН    +"+Math.round(hurt.deltaHP*4)+"%":"ЗАРЯД ЗА ВРЕМЯ И ПОТЕРЮ HP";
      text(cue,537,10,spent||charged?"#fff297":hurt?"#ff9362":"#ffdaba",4);
    }else{
      const bonus=charged?"  ["+k+"]":p.small?"  ✓":"  "+Math.floor(charge*100)+"%";
      const title=Fight.ult[p.id]+bonus;
      text(title,506,title.length>24?11:title.length>18?12:14,charged?"#73ffe9":"#edd6ff",4);
    }
    const cd=p.cooldown?Math.ceil(10*p.cooldown/Fight.hz)/10+" с":p.energy<Fight.cost(p)[0]?"НУЖНО "+Fight.cost(p)[0]:"ГОТОВ";
    if(!trial)label((i&&mode===1?"N3":"E")+"  "+cd,i?657:303,506,11,p.cooldown?"#ffbb86":"#ffe774",i?"left":"right");
    const buffs=[];
    if(p.tea)buffs.push("ЧАЙ + "+Math.ceil(p.tea/Fight.hz)+" С");
    if(p.censer)buffs.push("КАДИЛО +5");
    if(p.poison)buffs.push("ДУХИ −2 • "+Math.ceil(p.poison/Fight.hz)+" С");
    if(p.loan) buffs.push("ДОЛГ "+p.loan.debt+" HP   "+"▰".repeat(p.loan.remaining)+"▱".repeat(6-p.loan.remaining));
    if(p.id===11 && p.smokeLeft<30)buffs.push("ПЕРЕКУР "+Math.ceil(p.smokeLeft)+" HP");
    const canBurst=!p.broken && p.energy>=Balance.links.burst.cost;
    if(!p.broken && !g.teams){
      text((canBurst?"◆":"◇")+"  РАЗРЫВ"+(p.control>=4 && canBurst && !p.effects.breakFree?(i&&mode===1?"   N0 + N4":"   ПРОБЕЛ + →"):""),95,11,canBurst?"#57ddda":"#a8aabd",75);
    }
    if(p.manaLock&&!p.effects.guardBreak) buffs.push("БЛОК ОТ "+Balance.guard.recoverAt);
    if(p.small) buffs.push("ТОЛЬКО НОГИ");
    if(p.big) buffs.push("×2  "+Math.ceil(p.big/Fight.hz)+" с");
    if(p.stretch) buffs.push("ДО "+Balance.stats.reach+"  "+Math.ceil(p.stretch/Fight.hz)+" с");
    if(p.stun&&!p.effects.guardBreak&&!p.effects.ice) buffs.push((p.blocked?"ЩИТ ":"СТАН ")+(p.stun/Fight.hz).toFixed(1));
    for(const [key,name] of Object.entries(statusNames))
      if (p.effects[key]) buffs.push(name+" "+(p.effects[key]/Fight.hz).toFixed(1));
    const statusTop=panels&(1<<i)?(g.scene?398:g.teams?293:269):155;
    for (let j=0;j<Math.min(4,buffs.length);j+=2)
      text(buffs.slice(j,j+2).join("   •   "),statusTop+j*8,13,"#fff2a1");
    const n=g.notices[i];
    if (!p.buffTime && n && !panels && !g.end && g.tick-n.tick<n.ticks && !g.intro && !g.scene) {
      const dy=Math.max(0,10-(g.tick-n.tick));
      c.save();c.globalAlpha=Math.min(1,(n.ticks-g.tick+n.tick)/12);
      const sms=p.effects.hide;
      const title=sms?"✉   Буду через 5 минут":n.title;
      const y=sms?217:188;
      const size=n.big?18:14;
      c.font="italic "+size+"px Russo, sans-serif";
      const w=Math.min(414,c.measureText(title).width+29);
      const origin=i?916-w:44;
      rect(origin,y-22+dy,w,29,sms?"#184a70ee":"#100c20ea");
      rect(origin,y-22+dy,4,29,n.big?"#ff753f":col);
      text(title,y+dy,size,n.big?"#ffe67f":"#fff",12);c.restore();
    }
    if (NightLab.settings.subtitles && (p.effects.toast || (p.id===5 && g.players[1-i].effects.drunk>3*Fight.hz && p.line!==undefined))) {
      const toast=Balance.toasts[p.line];
      const y=(panels?454:114)+(i&&g.players[0].effects.toast?34:0);
      rect(82,y-21,796,30,"#1d1027f0");
      label(toast,480,y,16,"#ffdf82");
    }
  });
  label(g.training?"∞":String(Math.ceil(g.time/Fight.hz)).padStart(2,"0"),480,76,45,"#ffda68");
  label(review?(review.hold?"ПАУЗА":review.rate+"×")+"    "+review.at+" / "+tape.frames.length:playback?"ДЕМО    •    ENTER   ИГРАТЬ":online?(online.title||"КОМНАТА "+code)+(seat===2?"   •   ЗРИТЕЛЬ":""):g.training?"ТРЕНИРОВКА":"РАУНД "+g.number,480,22,14);
  const local=g.players[online&&seat===1?1:0];
  const p=mode===1 && !online?g.players.find(p=>p.follow || p.chase || p.airStage || p.lift || p.dropFinish)||local:local;
  const second=mode===1 && !online && p===g.players[1];
  let cue="";
  if(p.dropFinish&&g.clock<=p.dropFinish.until&&p.series?.heavy)
    cue=(second?"NUM 2":"↑")+"   ДОБИВАНИЕ НА ЗЕМЛЕ";
  else if(p.lift&&g.clock<=p.lift.until&&g.players[1-g.players.indexOf(p)].stun)
    cue=second?"NUM ENTER + 3 / 6":"SHIFT + E / Q   ПОГОНЯ";
  else if(p.series?.mix&&p.airStage){
    const end=p.attack==="airKnee"||p.attack==="airMedium";
    cue=end?(second?"N1   СБИТЬ    N2   ПИКЕ":"←   СБИТЬ    ↑   ПИКЕ"):
      (second?"N1 / N2":"←  /  ↑")+"   ВОЗДУХ   "+Math.min(3,p.series.count-p.series.takeoff)+" / 3";
  }
  else if(p.attack==="airDrive"||p.attack==="airKnee")cue=(second?"NUM 2":"↑")+"   СИЛЬНЫЙ УДАР";
  else if(p.airStage===1)cue=second?"N1 ×3   /   N2 ×3":"← ← ←   /   ↑ ↑ ↑   ВОЗДУХ";
  else if(p.follow && p.energy<Balance.stats.chaseCost && p.buff!=="energy")cue="МАЛО ЭНЕРГИИ";
  else if(Fight.canFollow(p))cue=(second?"I":"W")+"   ПОГОНЯ";
  else if(p.chase)cue=(second?"NUM 1":"←")+"   УДАР В ВОЗДУХЕ";
  else if(p.airStage===2)cue=p.attack==="airLight"?(second?"N2    /    N4":"↑    /    →")+"   ДАЛЬШЕ":(second?"NUM 4":"→")+"   ВНИЗ   /   ВПЕРЁД";
  if(cue && !g.end && !NightLab.presenting() && NightLab.settings.hints && !(online&&seat===2)){
    const floor=g.training?498:461;
    rect(337,floor,286,32,"#110820e8");
    label(cue,480,floor+21,16,"#ffdf67");
  } else if (g.training) {
    rect(315,487,330,48,"#060411da");
    NightLab.status();
  }
}

function render() {
  gold=[]; FXAudio.update();
  c.clearRect(0, 0, 960, 540);
  if (Anime.intro(c,g)||NightStage.intro(c,g)) return;
  c.save();
  Anime.camera(c,g);
  NightLab.stage(c,g);
  for (let i = 1; i <= (g.arena < 2 && !NightStage.minimal() ? 53 : 0); i++) {
    const y =
      g.arena === 1
        ? (g.tick * (.39+i%4*.31) + i * 177) % 480
        : 480 - ((g.tick * (1 + (i % 3)) * 0.65 + i * 177) % 450);
    rect(
      ((i * 691) % 960) + 15 * Math.sin(i + g.tick * 0.03),
      y,
      2,
      3,
      g.arena === 1 ? "#ffffffdc" : "#ffb438bb",
    );
  }
  Effects.behind();
  NightStage.behind(c,g);
  NightForce.behind(c,g);
  NightShow.behind(c,g);
  NightLens.backdrop(c,g);
  NightImpact.behind(c,g);
  NightStyle.behind(c,g);
  for(const [i,p] of g.players.entries())NightLens.transform(c,g,p,i);
  if(g.intro<=90)busPhase=0;
  if(g.intro>90)g.players.forEach((p,i)=>{if(p.id===18)busArrival(p,i)});
  if(g.teams)g.teams.forEach((team,i)=>showAssist(g,team,i,false));
  const front=g.events.findLast(e=>e.kind==="hit" && g.tick-e.tick<7 && !e.rapid);
  // A pursuit releases its attack before the contact stop. Keep Mini in
  // front of the victim during that stop and the gaps between air hits.
  const mini=g.players.findIndex(p=>p.small&&!p.stun&&(p.attack||p.airStage||p.chase));
  if(mini===0||mini<0&&front?.owner===0&&g.players[0].attack){fighter(g.players[1],1);fighter(g.players[0],0);}
  else g.players.forEach(fighter);
  if(g.teams)g.teams.forEach((team,i)=>showAssist(g,team,i,true));
  g.players.forEach(mist);
  g.players.forEach(blessing);
  voicePrayer();
  for (const car of g.cars) {
    if (car.wait>0) {
      if (car.wait<100) label("↤  ЗАДНИЙ ХОД",824,235,19,"#ffd677");
      continue;
    }
    c.drawImage(extras[2],car.x-305,359,305,120);
    if (!car.hit && !NightShow.visible(g,car.owner)) label(car.back?"ЗАДНИЙ ХОД!":"МАШИНА VOYAH FREE",480,220,22,"#ffe066");
    if (car.back) rect(car.x-305,410,9,7,"#ffefce");
  }
  for (const s of g.shots) {
    if (!["egg","drone","fire"].includes(s.kind)) continue;
    if (s.skill==="shock" && Anime.has(g.ids[s.owner])) {
      Anime.wave(c,s,g);
      continue;
    }
    if (s.egg) {
      c.save();
      c.translate(s.x, 470-s.y);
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
    if (s.kind==="drone") {
      c.save();
      c.translate(s.x, 470-s.y + Math.sin(g.tick * 0.5) * 4);
      c.scale(Math.sign(s.v), 1);
      c.drawImage(extras[3], -47, -20, 94, 40);
      rect(-39, -17, 32, 2, g.tick % 2 ? "#fff" : "#aac6db");
      rect(11, -17, 32, 2, g.tick % 2 ? "#aac6db" : "#fff");
      c.restore();
      continue;
    }
    if(NightImpact.fire(c,g,s))continue;
    for (let j = 5; j >= 0; j--)
      ball(s.x - s.v * j, 354, 20 - j * 3, colors[g.ids[s.owner]]);
  }
  Effects.front();
  NightForce.front(c,g);
  NightShow.front(c,g);
  lastFx=g.fx;
  NightStage.impact(c,g);
  NightStyle.front(c,g);
  NightImpact.front(c,g);
  NightLens.strikes(c,g);
  NightLens.shutter(c,g);
  if(!NightLab.settings.bare)Anime.impacts(c,g);
  for (const s of g.splats) splatter(s);
  NightLab.guides(c,g);
  c.restore();
  NightStage.cinema(c,g);
  hud();
  NightForce.hud(c,g);
  if(g.teams)trioHud();
  Anime.combos(c,g);
  NightLab.overlay();
  Anime.cutIn(c,g);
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
    label(g.ids[g.winner] === 15 ? "УВОЛЕН" : "ДОСТУП ЗАКРЫТ", 0, 20, 56);
    c.restore();
  } else if ((g.intro && g.intro<=90) || g.end) {
    const msg = g.intro
      ? g.intro > 35
        ? "РАУНД " + g.number
        : "БОЙ!"
      : g.winner < 0
        ? "НИЧЬЯ"
        : g.time
          ? "НОКАУТ!"
          : "ВРЕМЯ!";
    label(msg, 480, g.end?150:221, g.end?53:64, "#ffbe39");
    if (g.end && g.winner >= 0) {
      label("ПОБЕДА • " + Fight.names[g.ids[g.winner]], 480, 183, 23);
      if (
        g.wins[g.winner] === 2 &&
        g.end > 65 &&
        (!online ? mode || !g.winner : seat === g.winner)
      )
        label(
          "ФИНАЛЬНЫЙ ПРИЁМ  •  " + (mode === 1 && g.winner ? "NUM 3" : "E"),
          480,
          208,
          19,
          "#ffce46",
        );
    }
  }
  g.players.forEach(scentCard);
  judgment();
}
let then = performance.now(),
  acc = 0;
function loop(now) {
  acc += Math.min(100, now - then);
  then = now;
  while (acc >= 1000 / Fight.hz) {
    if(review&&!paused)reviewStep();
    else if (g && !g.done && !online && !paused && (!g.training||NightLab.permit())) {
      if (!mode && !g.training) keys[1] = Fight.bot(g, brain, level);
      const pair=keys.map((mask,i)=>changes[i].shift()??mask);
      const raw=playback?NightDemo.commands(g.tick):g.training?NightLab.commands(pair):pair;
      Fight.step(g,raw);
      if(g.training)NightLab.analyze(g);
      else if(!playback&&tape)NightReplay.push(tape,g,raw,releaseMask);
      releaseMask=0;
      if(g.training && !g.end && !NightLab.presenting()){
        g.time=Balance.stats.round;
        g.players.forEach((p,i)=>{
          if(!p.stun && !p.y && !g.players[1-i].chain && !p.loan && !p.poison) p.hp=NightLab.config["hp"+i];
          if(p.id!==7 && !p.effects.ultLock)p.meter=NightLab.config.meter;
        });
      }
      taps.fill(0);
      if(playback&&g.tick>=NightDemo.duration){mode=0;reset();update();}
    }
    acc -= 1000 / Fight.hz;
  }
  if (g) {
    render();
    if (g.done && !started && !review && !online?.bout) {
      saveTape();
      started = true;
      paused = false;
      const w = g.winner;
      dialog(
        Fight.names[g.ids[w]] + " • ПОБЕДА",
        g.wins.join(" : "),
        online && seat === 2 ? "" : "РЕВАНШ",
        () => {
          if (!online) return start(false,g.order);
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
