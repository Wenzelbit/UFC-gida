const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ctx = $("#screen").getContext("2d");
const heroes = all(".hero"),
  tabs = all("nav button:not(#cup)");
const difficulty = ["ЛЁГКАЯ", "СРЕДНЯЯ", "СЛОЖНАЯ"];
let mode = 0,
  level = 1,
  pick = 0,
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
const {introTicks,fightTicks,busTicks}=Balance.stats;
const arenaNames = Balance.arenas.map(name=>name.toUpperCase());
let arena = 4,
  voice = Math.floor(Math.random() * 5);
function selectArena(delta = 0) {

  arena = (arena + delta + arenaNames.length) % arenaNames.length;
  $("#stage").dataset.arena = arena;
  $("#arenaName").textContent = arenaNames[arena];
  const preview=$("#arenaPreview"), stage=getComputedStyle($("#stage"));
  preview.style.backgroundImage=stage.backgroundImage;
  preview.style.backgroundSize=stage.backgroundSize;
  preview.style.backgroundPosition=stage.backgroundPosition;
  $("#arenaCount").textContent=(arena+1)+" / "+arenaNames.length;
  if (delta) sound();
}
$("#prior").onclick = () => selectArena(-1);
$("#after").onclick = () => selectArena(1);
selectArena();
const picker=$("#arenaPicker"), gallery=$("#arenaList"), previewCanvas=$("#arenaMotion");
const previewContext=previewCanvas.getContext("2d");
let candidate=0, previewFrame=0;
function previewArena(id){
  candidate=(id+arenaNames.length)%arenaNames.length;
  $("#arenaLarge").dataset.arena=candidate;
  $("#arenaTitle").textContent=arenaNames[candidate];
  $("#arenaIndex").textContent=String(candidate+1).padStart(2,"0")+" / "+arenaNames.length;
  for(const [index,b] of [...gallery.children].entries()){
    b.classList.toggle("highlight",index===candidate);
    b.setAttribute("aria-pressed",index===arena);
  }
  previewContext.clearRect(0,0,960,540);
  previewFrame=0;
}
function acceptArena(id){
  selectArena(id-arena);
  picker.close();
  $("#start").focus({preventScroll:true});
}
for(const [id,title] of Balance.arenas.entries()){
  const b=document.createElement("button");
  b.innerHTML='<span class="arenaArt" data-arena="'+id+'"></span><span>'+title+'</span>';
  b.onfocus=()=>previewArena(id);
  b.onpointerenter=()=>previewArena(id);
  b.onclick=()=>acceptArena(id);
  gallery.append(b);
}
function openArenas(){
  if(g||picker.open)return;
  picker.showModal();
  $("#arenaOpen").setAttribute("aria-expanded","true");
  gallery.children[arena].focus();
  previewArena(arena);
}
$("#arenaOpen").onclick=openArenas;
$("#arenaCancel").onclick=()=>picker.close();
$("#arenaConfirm").onclick=()=>acceptArena(candidate);
picker.onclose=()=>$("#arenaOpen").setAttribute("aria-expanded","false");
picker.onclick=e=>{
  const r=picker.getBoundingClientRect();
  if(e.target===picker&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))picker.close();
};
picker.onkeydown=e=>{
  const d=({ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1})[e.code];
  if(d){
    e.preventDefault();
    gallery.children[(candidate+d+arenaNames.length)%arenaNames.length].focus();
  }else if(e.code==="Enter"&&e.target!==$("#arenaCancel")){
    e.preventDefault();acceptArena(candidate);
  }
  e.stopPropagation();
};
function animateArena(now){
  if(now-previewFrame<33)return;
  previewFrame=now;
  previewContext.clearRect(0,0,960,540);
  drawScenery(previewContext,candidate,Math.floor(now*Fight.hz/1000));
}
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
  v.gain.value = (noise ? 0.15 : 0.37)*FXAudio.effectLevel();
  v.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(v).connect(a.destination);
  o.start();
  o.stop(t + d);
}
// Remove the sprite sheet's green key once, before the match.
async function prepare(src) {
  // file:///android_asset images drawn from separate files taint the pixel buffer.
  if (!src.startsWith("data:image/")) throw Error("Требуется встроенный спрайт");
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
function trainers(p, pose, x, y, w, h, img, extra, feet) {
  (pose===4 ? [[img.width*.26,img.height*.94,0],[img.width*.91,img.height*.64,0]] : kit[pose][1]).forEach(([u, v, angle], i) => {
    c.save();
    c.translate(
      x + (w * u) / img.width + (i && (pose === 2 || pose===4) ? extra : 0),
      y + (h * v) / img.height,
    );
    if(feet)c.translate(...feet[i]);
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
const prayerLine = "Господи, услышь меня!";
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
  const t = introTicks + busTicks - g.intro;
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
  if (!p.buffTime) return;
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
function loadFighterArt(cards,combat,moves,vehicle,grab,kwon,steps) {
  const portraits=splitSheet(cards,[[0,627,1254],[0,533,1254]]);
  const basic=splitSheet(combat,[[0,443,887,1360,1774],[0,446,887]]);
  const extra=splitSheet(moves,[[0,464,887,1329,1774],[0,439,887]]);
  function lowKick(low){
    const box=canvas(low.width,Math.round(low.height*220/148));
    box.getContext("2d").drawImage(low,0,box.height-low.height);
    return box;
  }
  sprites[19]=[...basic.slice(0,4),lowKick(extra[0]),...extra.slice(1,5)];
  sprites[20]=[...basic.slice(4),lowKick(extra[5]),extra[6]];
  FlightArt.load(vehicle,grab,extra[7]);
  const k=splitSheet(kwon,[[0,414,830,1247],[0,401,800,1261]]);
  const stride=splitSheet(steps,[[0,362,724,1067,1448],[0,356,716,1086]]);
  for(const [row,id] of [19,20,5].entries())walkFrame.setPoses(id,stride.slice(row*4,row*4+4));
  return new Map([
    [5,{head:k[0],bust:k[1],frames:[...k.slice(2,6),lowKick(k[6]),k[7],k[8]]}],
    [19,{head:portraits[0],bust:portraits[2]}],
    [20,{head:portraits[1],bust:portraits[3]}]
  ]);
}
function roster(images, overrides, athlete, cards) {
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
    const card=cards.get(id);
    if(card?.frames)sprites[id]=card.frames;
    const idle = sprites[id][0], shot=canvas(632,627), o=shot.getContext("2d");
    o.imageSmoothingEnabled=false;
    if(card){
      heads[id]=card.head;
      const bust=card.bust,w=Math.round(627*bust.width/bust.height);
      o.drawImage(bust,Math.round((632-w)/2),0,w,627);
    }else{
      const size=idle.height*.55;
      o.drawImage(idle,(idle.width-size)/2,0,size,size,0,0,632,627);
    }

    photos.push(shot);
    const b=document.createElement("button");
    b.dataset.id=id;b.title=id===17?"Сергей Моисеев":id===18?"Никита Кузин":id===19?"Владимир Лаврухин":id===20?"Вячеслав Дронов":Crew.full[id-21]||name;
    b.setAttribute("aria-label",name);
    const thumb=canvas(138,138), src=heads[id],w=Math.min(150,144*src.width/src.height);
    thumb.getContext("2d").drawImage(src,(138-w)/2,3,w,144);

    b.appendChild(thumb);b.onclick=()=>select(id);
    $("#grid").appendChild(b);
  }
}
function refresh() {
  if (!photos.length) return;
  if (mode === 2 || window.Gida && mode===1) side = 0;
  heroes.forEach((el, i) => {
    const id = i ? opponent : pick,
      remote = i && (mode === 2 || window.Gida && mode===1);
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
        : (i && mode===1?"N3":"E")+" · "+Fight.titles[Fight.skills[id]]+"<br>"+
          (id===7?"":i && mode===1?"N9 · ":"R · ")+Fight.ult[id]) +
      "</em>";
  });
  all("#grid button").forEach((b) => {
    b.classList.toggle("first", +b.dataset.id === pick);
    b.classList.toggle("second", (mode!==2 && !(window.Gida && mode===1)) && +b.dataset.id === opponent);
  });
  $("#choose").hidden = mode === 2 || !!window.Gida && mode===1;
}
function cycle(d) {
  const ids = all("#grid button").map((b) => +b.dataset.id);
  if (ids.length)
    select(
      ids[(ids.indexOf(side ? opponent : pick) + ids.length + d) % ids.length],
    );
}
let doneSheets=0;
Promise.all([...impactSheets,...retreatSheets,finisherArt,...portraits, ...team, ride, artRoster, specialSheet,priestSheet,kuzinSheet,pazSheet,duoHeads,valyanikovSheet,makarovSheet,cowSheet,m5Sheet,duoCards,duoCombat,duoMoves,vehicleSheet,grabSheet,kwonSheet,stepSheet,...officeSheets,...motionArt,...actionSheets].map(async(src,i,all)=>{
  const sheet=await prepare(src);
  $("#loading progress").value=.93*(++doneSheets/all.length);
  return sheet;
})).then((images) => {
  for(const sheet of images.splice(0,impactSheets.length)){
    impact.push(...splitSheet(sheet,[[0,362,724,1086,1448],[0,362,724,1086]]));
  }
  walkFrame.retreat(images.splice(0,retreatSheets.length));
  Crew.finisherSheet(images.shift());
  actions.push(...images.splice(-actionSheets.length).map((sheet,i)=>splitSheet(sheet,layouts[i])));
  const steps=images.splice(-motionArt.length);Storm.load(steps.shift());
  const office=images.splice(-officeSheets.length);
  const cards=loadFighterArt(...images.splice(-7));
  Crew.load(office,cards);
  M5.load(images.pop());
  const cow=images.pop();
  actions[0][8]=cut(cow,0,0,cow.width,cow.height);
  actions.push(splitSheet(images.pop(),[[0,313,627,940,1254],[0,307,620,945,1254]]));
  const athlete=splitSheet(images.pop(), [[0,512,1024,1536],[0,512,1024]]);
  actions[5][14]=athlete[4];
  const faces=images.pop(), bus=images.pop();
  paz=cut(bus,0,0,bus.width,bus.height);
  kuzin.push(...splitSheet(images.pop()));
  priest.push(...splitSheet(images.pop()));
  poses.push(...splitSheet(images.pop(),[[0,512,1024,1536],[0,512,1024]]));
  heads.push(...images.slice(0, 17),cut(faces,0,0,887,887),cut(faces,887,0,887,887));
  FXAudio.setKwon(Balance.toasts.map((_,i)=>`toast${i}.wav`));
  roster(images.slice(17),images.at(-1),athlete,cards);
  impact.splice(17,0,priest[5],kuzin[7]);
  walkFrame.load(steps);
  const atlas = images.at(-2);
  for (let j = 0; j < 4; j++)
    extras.push(cut(atlas, (j % 2) * 627, Math.floor(j / 2) * 627, 627, 627));
  $("#cup").disabled = $("#start").disabled = false;
  update();
  $("#loading progress").value=1;
  $("#loading").remove();
  if(window.Gida)Music.unlock();
}).catch((error) => {
  $("#loading")?.remove();
  $("#start").textContent="ОШИБКА РЕСУРСОВ";
  dialog("Не удалось загрузить бойцов", "Обнови страницу или проверь игровые файлы: "+error.message);
});
function update() {
  selectArena();
  tabs.forEach((b, i) => b.classList.toggle("on", i === mode));
  refresh();
  $("#setting").innerHTML = [
    "<small>СЛОЖНОСТЬ</small>" + difficulty[level],
    window.Gida?"БЕЗ ПК • WI-FI":"ИГРОК " + (side + 1),
    "<small>МУЛЬТИПЛЕЕР</small>ПОИСК И КОМНАТЫ",
  ][mode];
  $("#prev").hidden=$("#next").hidden=mode===2||!!window.Gida && mode===1;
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
  if (mode === 1 && !window.Gida) side = 1 - side;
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
$("#sound").onclick = () => {
  FXAudio.reset();
  for (const sample of clips) sample.muted = enabled;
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
function reset() {
  Feedback.reset();accent.hidden=true;
  FXAudio.reset();
  online?.close();
  online = null;
  window.Mobile?.hide();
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
  if(online?.direct){
    dialog("ВЫЙТИ ИЗ БОЯ?","Матч на обоих телефонах завершится.","ПРОДОЛЖИТЬ",()=>{});
    return;
  }
  if(online?.cup && seat===2)return online.grid();
  taps = [0, 0];
  keys = [0, 0];
  send();
  Feedback.pulse(-1);
  paused = true;
  dialog(
    online ? "ВЫЙТИ ИЗ БОЯ?" : "ПАУЗА",
    online?.cup ? "Выход засчитается как техническое поражение." : online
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
  if(online?.direct)return Mobile.send();
  if (!online || seat > 1 || !token || (g?.done && !again)) return;
  fetch(
    "/input?code=" +
      code + (online.bout?"&bout="+online.bout:"") +
      "&n=" +
      ++seq +
      "&k=" +
      keys[0] +
      (again ? "&again" : ""),
    { method: "POST", headers: { "X-Player": token } },
  ).catch(() => {});
}
function network(tournament=false) {
  if(window.Gida)return Mobile.connect(tournament?"cup":"lan");
  if (location.protocol === "file:")
    return dialog(
      "СЕТЕВАЯ ИГРА",
      "Запусти node server.js и открой http://localhost:3000",
    );
  function snapshot(game) {
    if (!g || (g.done && !game.done)) {
      Music.rematch();
      FXAudio.reset();
      popup.close();
      paused = false;
      menu.hidden = true;
      started = false;
      lastFx = null;
      seenEgg.fill(-1);
    }
    g=game;
    $("#stage").dataset.arena=g.arena;
  }
  token=null;
  window.Lobby.open({
    pick,arena,tournament,portrait:id=>heads[id],
    onBracket(){
      FXAudio.reset();popup.close();paused=false;
      g=null;online=null;token=null;started=false;window.Mobile?.hide();
      keys=[0,0];taps=[0,0];menu.hidden=false;accent.hidden=true;
      ctx.clearRect(0,0,960,540);
    },
    onMatch({online: stream,seat: s,code: c,token: t,game}) {
      online=stream;seat=s;code=c;token=t;seq=0;
      taps=[0,0];keys=[0,0];
      snapshot(game);
    },
    onGame:snapshot,
    onError(reason) {reset();dialog("СЕТЕВАЯ ИГРА",reason);}
  });
}
function start() {
  Music.rematch();
  if ($("#start").disabled) return;
  FXAudio.reset();
  sound(140, 0.33);
  FXAudio.unlock();
  if(window.Gida && mode===1)return Mobile.connect("phones");
  if (mode === 2) return network();
  taps = [0, 0];
  keys = [0, 0];
  brain = { wait: 0 };
  paused = false;
  started = false;
  lastFx = null;
  seenEgg.fill(-1);
  menu.hidden = true;
  g = Fight.create(pick, opponent, arena, voice);
  voice = (voice + 1) % 5;
}
$("#start").onclick = start;
$("#cup").onclick=()=>{
  mode=2;side=0;update();FXAudio.unlock();
  network(true);
};
const maps = [
  "KeyA KeyD KeyW KeyS ArrowLeft ArrowUp ArrowRight ArrowDown Space ShiftLeft KeyQ KeyE KeyR KeyF",
  "KeyJ KeyL KeyI KeyK Numpad1 Numpad2 Numpad4 Numpad5 Numpad0 NumpadEnter Numpad6 Numpad3 Numpad9 Numpad8",
].map((m) => m.split(" "));
function input(e) {
  if(window.Mobile?.busy)return;
  if ($("#rankings").open || picker.open || window.Lobby?.active || guide.open || popup.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let down = e.type === "keydown";
  if (!g) {
    if (down && !e.repeat) {
      if(e.code==="KeyM" || (e.code==="Enter" && e.target===$("#arenaOpen"))){
        e.preventDefault();openArenas();return;
      }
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
  sample.volume = volume*FXAudio.effectLevel();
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
function dazed(p){
  const t=g.tick/10,lean=.115*Math.sin(t*.72);
  const img=p.pants?Crew.pants(p,false):sprites[p.id][0];
  const h=p.small?102:p.id===10?254:220,w=Math.round(img.width*h/img.height);
  c.save();
  c.translate(p.x,470);
  c.fillStyle="#130c22a8";c.beginPath();c.ellipse(0,0,58,10,0,0,Math.PI*2);c.fill();
  c.rotate(lean);c.scale(p.dir,1);c.imageSmoothingEnabled=false;
  c.drawImage(img,-w/2,-h,w,h);
  c.translate(0,-h-24);c.rotate(-lean);
  for(let n=0;n<4;n++){
    const a=t+n*Math.PI/2,r=10+2*Math.sin(a);
    c.save();c.translate(Math.cos(a)*53,Math.sin(a)*12);c.rotate(a);
    c.fillStyle="#ffe877";c.lineWidth=2;c.strokeStyle="#682708";c.beginPath();
    for(let k=0;k<10;k++){
      const radius=k%2?r*.42:r;
      c.lineTo(Math.cos(k*Math.PI/5)*radius,Math.sin(k*Math.PI/5)*radius);
    }
    c.closePath();c.stroke();c.fill();c.restore();
  }
  c.restore();
}
function fighter(p,i) {
  if(g.dizzy && i!==g.winner)return dazed(p);
  if(p.effects.flight)return FlightArt.fly(p,i);
  if(p.id===19 && Lav.draw(p,i))return;
  if (p.id === 18 && g.intro > introTicks+84) return;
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
  if (p.combo>=2 && p.chain>0)
    label(p.combo+" × КОМБО",i?810:150,208,23,"#ffde69");
}
// Recolour the actual keyed silhouette once per frame asset. Keep transparent
// pixels transparent and use brighter frost on upward-facing edges.
const iceFrames = new WeakMap();
function iceFrame(source) {
  if (iceFrames.has(source)) return iceFrames.get(source);
  const {width:w, height:h} = source;
  const frame = canvas(w,h), paint = frame.getContext("2d");
  paint.drawImage(source,0,0);
  const pixels=paint.getImageData(0,0,w,h), rgba=pixels.data;
  const palette = [
    [11,33,78],[15,63,131],[19,98,172],[41,145,208],
    [83,194,238],[137,227,255],[198,248,255],[245,255,255]
  ];
  for (let y=0;y<h;y++) for (let x=0;x<w;x++){
    const i=4*(y*w+x);
    if(!rgba[i+3])continue;
    const light=(rgba[i]*.3+rgba[i+1]*.6+rgba[i+2]*.1);
    const top=y<4 || rgba[i-16*w+3]<80;
    const edge=x<3 || x>=w-3 || rgba[i-12+3]<80 || rgba[i+12+3]<80;
    const glint=(x+Math.floor(y*.61))%91;
    const tone=top?7:edge?5:Math.min(7,Math.floor(light/37)+(glint<5?2:glint<14?1:0));
    const col=palette[tone];
    rgba[i]=col[0];rgba[i+1]=col[1];rgba[i+2]=col[2];
  }
  paint.putImageData(pixels,0,0);
  iceFrames.set(source,frame);
  return frame;
}
const impact=[];
function hitPose(p,i){
  const age=g.clock-p.reaction?.at;
  if(!(age>=0 && age<14) || !p.stun || p.guard || p.attack || p.horse || p.small ||
    p.pants || p.effects.ice || p.effects.demon || p.effects.quad || p.effects.chicken ||
    p.effects.cow || g.end || g.scene || p.knocked) return false;
  const img=impact[p.id],h=220*(p.big?1.52:1)*(p.id===10?1.18:1);
  const w=Math.round(h*img.width/img.height)*(p.id===10?1.05:1);
  c.imageSmoothingEnabled=false;
  const tint=g.ids[0]===g.ids[1] && i?"hue-rotate(135deg) ":"";
  c.filter=tint+(g.freeze?"brightness(1.55)":"brightness(1)");
  // Ease out of the recoil around the feet, preserving the cel's scale.
  c.rotate(.12*Math.max(0,age-6)/8);
  c.drawImage(img,-w/2,-h,w,h);
  return true;
}
function spriteBody(p, i) {
  const walk=p.walk && !p.y && !p.attack && !p.stun && !p.duck && !p.guard && !p.horse &&
    !p.small && !p.effects.ice && !p.effects.quad && !p.effects.demon && !p.effects.chicken &&
    !p.effects.toast && !p.smoking && !p.pants && !g.scene && !g.end && p.hp && !p.prayer;
  const m = Fight.moves[p.attack],
    kick = Fight.kicks.includes(p.attack);
  const active = m && m[4] && p.age >= m[1] - 2 && p.age < m[2] - (p.attack==="air"?2:5) && !g.end;
  const fallen = !p.hp || (p.knocked && p.stun && p.stun < 26 && !p.y);
  const pose = active ? (kick ? 2 : 1) : p.duck ? 3 : 0;
  const phase = Math.floor(p.stride / 28) % 4;
  const running = p.horse && p.walk && !p.y && !active && !fallen && !g.end;
  const low=active && (p.attack==="low"||p.attack==="sweep") && !p.horse && !p.small && !p.effects.demon;
  const unique = fallen
    ? null
    : Crew.pose(p,i) || (p.id===14 && p.attack==="fire" && p.age<m[1] ? sprites[14][4]
    : p.attack==="check" ? sprites[20][5]
    : low && (p.id===5||p.id>=19) ? sprites[p.id][4]
    : low ? (p.id<16?actions[5][p.id]:actions[6][p.id-16])
    : p.id === 18
      ? g.end && g.winner === i
        ? kuzin[8]
        : p.attack === "perfume"
          ? kuzin[4]
          : p.buffTime > 5 * Fight.hz - 25 && !p.attack && !p.duck && !p.stun
            ? kuzin[5]
            : p.stun && !p.guard && !p.duck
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
              : p.stun && !p.guard && !p.duck
                ? priest[5]
                : p.walk && !p.attack && !p.duck && Math.sin(g.tick * 0.24) > 0
                  ? priest[1]
                  : null
        : p.attack==="puddle"?sprites[5][5]:p.attack==="fold"?actions[1][p.age<15?3:4]:
        p.effects.toast?sprites[5][6]:p.effects.demon?poses[p.attack==="food"?5:pose===0&&Math.sin(g.tick*.105)>0?4:pose]:null);
  const source = walk ? sprites[p.id][0] : unique || (p.horse
    ? running
      ? extras[5 + phase]
      : extras[active ? 1 : 6]
    : p.small
      ? actions[4][p.attack==="burp"?8:7]
      : sprites[p.id][pose]);
  const img = p.effects.ice ? iceFrame(source) : source;
  const height = p.horse
    ? running
      ? [240, 269, 266, 244][phase]
      : 269
    : p.small
      ? 102
      : (pose === 3 && !unique ? 155 : 220) * (p.big ? 1.52 : 1);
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
  if (p.id === 18 && g.intro > introTicks+56) {
    const f = (g.intro - introTicks - 56) / 28;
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
    c.ellipse(p.x+(fallen||p.effects.ice?0:p.dir*Crew.lunge(p,i)), 470, w * 0.5, 12, 0, 0, Math.PI * 2);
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
  if(!fallen && hitPose(p,i)){c.restore();return;}
  if(p.attack==="kick" && p.strikeStyle==="turn" && !fallen && !p.horse && !p.small && !p.big && !p.pants && !p.effects.ice && !p.effects.demon && !p.effects.quad && !p.effects.chicken){
    if(p.age>=3 && p.age<8){
      const step=walkFrame({id:p.id,walk:-p.dir,dir:p.dir,gait:.5}).frame;
      c.imageSmoothingEnabled=false;c.scale(-1,1);
      c.drawImage(step,-step.width/2,-step.height);c.restore();return;
    }
    if(p.age>=6 && p.age<=14){
      c.save();c.lineWidth=4;c.strokeStyle="#ffe093b0";
      c.beginPath();c.ellipse(32,-158,162,28,-.12,(p.age-11)*.32,(p.age-6)*.32);c.stroke();c.restore();
    }
  }
  if(!fallen && !p.effects.ice && Crew.animate(p,i)){c.restore();return;}
  if(walk){
    if(g.ids[0]===g.ids[1] && i)c.filter="hue-rotate(135deg)";
    const {frame,shoes,x:stepX,y:stepY}=walkFrame(p);
    c.imageSmoothingEnabled=false;
    const scale=p.big?1.52:1;
    c.scale(scale,scale);
    if(p.id===10)c.scale(1.24,1.18);
    c.drawImage(frame,-frame.width/2,-frame.height);
    if(shoes)shoes.forEach(([x,y],j)=>{c.save();c.translate(x,y);c.scale(p.dir,1);label(j?"codex":"Claude",0,0,10);c.restore()});
    if(p.censer && c===ctx){
      c.translate(stepX,stepY);
      if(g.players.some(a=>a.judgment))gold.push([c.getTransform(),[p,img,-w/2,-220,w,220]]);
      else censer(p,img,-w/2,-220,w,220);
    }
    c.restore();return;
  }
  if (!p.effects.ice && Cast.body(p,i)) {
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
  else if (!active && !p.effects.ice) Crew.idle(p);
  if(["spike","air"].includes(p.attack) && active && !p.horse && !p.small){
    c.translate(0,-106);
    c.rotate(p.dy<0 ? .74 : .53);
    c.translate(0,106);
  }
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
  if(p.effects.ice){
    c.filter="none";
    c.shadowColor="#70eaff";
    c.shadowBlur=10;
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
  if (p.id === 1 && !p.effects.ice) trainers(p, low ? 4 : pose, x, y, w, height, img, extension);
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
  if (!p) return;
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
const statusNames={
  guardBreak:"ЩИТ РАЗБИТ", ice:"ЛЁД", hide:"ВНЕ СЕТИ", weak:"УРОН ×½",
  drunk:"ПЬЯН", demon:"МАСТЕР", slow:"МЕДЛЕННО", confused:"СМУЩЕНИЕ",
  summon:"РОМЧИК", burst:"ФИШКИ", quad:"КВАДРОБЕР", cow:"МОЛОКО",
  chicken:"КУРИЦА", blink:"МИРАЖ", overtime:"УРОН +35%", breakFree:"ОТХОД",
};
function phoneBars(p,i,charge,charged){
  const align=i?"right":"left",edge=i?839:121;
  const name=online?.names?.[i]||Fight.names[p.id];
  label(name,edge,31,name.length>12?19:24,"#fff3da",align);
  label(Math.ceil(p.hp)+(p.horse?" +"+Math.ceil(p.horse):"")+" HP",i?539:421,31,20,"#ffdd9e",i?"left":"right");
  function strip(y,h,f,col){
    const w=Math.round(300*Math.min(1,Math.max(0,f)));
    rect(i?536:118,y-3,306,h+6,"#100e18");
    rect(i?539:121,y,300,h,"#382733");
    rect(i?839-w:121,y,w,h,col);
    rect(i?839-w:121,y,w,3,"#ffffff66");
  }
  strip(42,16,p.hp/Balance.stats.baseHP,p.hp<=30?"#f14b36":"#f68532");
  strip(63,9,p.energy/Balance.stats.maxEnergy,p.manaLock?"#e64b39":"#64daf3");
  strip(77,8,charge,charged?"#ffed8e":"#c88cff");
  for(let n=0;n<3;n++){
    const x=(i?815:121)+(i?-1:1)*28*n;
    rect(x,91,24,7,"#413348");
    rect(x,91,24*Math.min(1,Math.max(0,g.power[i]/100-n)),7,"#ffb543");
  }
  for(let n=0;n<2;n++)label("◆",(i?554:406)+(i?1:-1)*25*n,108,20,n<g.wins[i]?"#ffe17b":"#70677f");
}
function hud() {
  const phone=window.Mobile?.touch;
  if(phone){
    const shade=c.createLinearGradient(0,0,0,135);
    shade.addColorStop(0,"#090614dc");shade.addColorStop(1,"#09061400");
    rect(0,0,960,135,shade);
  }else rect(0,0,960,45,"#050411dc");
  g.players.forEach((p,i)=>{
    const x=i?535:44, col=colors[p.id], edge=i?916:44, align=i?"right":"left";
    const text=(value,y,size,color="#fff",dx=0)=>label(value,edge+(i?-dx:dx),y,size,color,align);
    function bar(y,h,value,color) {
      const w=381*Math.min(1,Math.max(0,value));
      rect(x-2,y-2,385,h+4,"#090614");
      rect(x,y,381,h,"#382638");
      rect(i?x+381-w:x,y,w,h,color);
      rect(i?x+381-w:x,y,w,Math.min(3,h*.3),"#fff5");
    }
    const passive=p.id===7, k=i&&mode===1?"NUM 9":"R";
    const charge=p.m5?p.m5/Balance.stats.m5Ticks:passive?p.anger/Balance.stats.aggression:p.meter/Balance.meter.limit;
    const charged=passive?!!p.m5:Fight.ready(p);
    if(!phone)bar(106,7,charge,charged?"#40ffd9":"#c88cff");
    if(phone)phoneBars(p,i,charge,charged);
    else{
    const who=online?(seat===i?"ВЫ":"P"+(i+1)):!mode&&i?"ИИ":"P"+(i+1);
    text(Fight.names[p.id]+"  /  "+(online?.names?.[i]||who),62,online?.names?14:18);
    for(let j=0;j<2;j++)label("◆",(i?550:410)+(i?1:-1)*21*j,60,17,j<g.wins[i]?"#ffcd42":"#655b70");
    bar(67,18,p.hp/Balance.stats.baseHP,col);
    text(Math.ceil(p.hp)+" HP"+(p.horse?"   КОНЬ +"+Math.ceil(p.horse):""),81,13,"white",7);
    bar(90,10,p.energy/Balance.stats.maxEnergy,p.manaLock?"#ff553a":"#ffcf40");
    text(Math.floor(p.energy)+" / "+Balance.stats.maxEnergy,99,10,"#fff8d7",7);
    const bonus=p.m5?"  "+Math.ceil(p.m5/Fight.hz)+" с":charged?"  ["+k+"]":p.small?"  ✓":"  "+Math.floor(charge*100)+"%";
    text((p.id===16&&g.players[1-i].hp<30?"КАБАН":p.m5?"BMW M5  •  УРОН +50%":Fight.ult[p.id])+bonus,133,14,charged?"#73ffe9":"#edd6ff");
    const cd=p.cooldown?Math.ceil(10*p.cooldown/Fight.hz)/10+" с":p.energy<Fight.cost(p)[0]?"НУЖНО "+Fight.cost(p)[0]:"ГОТОВ";
    label((i&&mode===1?"N3":"E")+"  "+cd,i?540:420,133,13,p.cooldown?"#ffbb86":"#ffe774",i?"left":"right");
    if (p.cooldown) {
      const span=82*Math.max(0,1-p.cooldown/(p.cooldownFull||Fight.cost(p)[1]));
      rect(i?540:338,138,82,3,"#171220");
      rect(i?540:420-span,138,span,3,"#ffc043");
    }
    }
    const buffs=[];
    for(let j=0;j<3;j++){
      const left=i?916-(j+1)*28:44+j*28;
      rect(left,138,25,3,"#463228");
      const w=25*Math.max(0,Math.min(1,g.power[i]/100-j));
      rect(i?left+25-w:left,138,w,3,"#ff9356");
    }
    if(g.spark[i])buffs.push("ВСПЛЕСК");
    if(p.id===18 && !p.buffTime)buffs.push("ДУХИ ЧЕРЕЗ "+Math.ceil(10-p.fragrance/Fight.hz)+" С");
    if(p.effects.flight)buffs.push("ПОЛЁТ  "+Math.ceil(p.effects.flight/Fight.hz)+" С");
    if(p.grove && p.hp<Balance.stats.baseHP)buffs.push("БЕРЁЗЫ  +3 HP/С");
    if(p.effects.check)buffs.push("CHECK ENGINE  "+Math.ceil(p.effects.check/Fight.hz)+" С");
    if(p.roll)buffs.push("ШАР  ◀ ▶  "+Math.ceil(p.roll/Fight.hz)+" С");
    if(p.minis)buffs.push("ВОВЧИКИ • ТОЛЬКО НОГИ  "+Math.ceil(p.swarm/Fight.hz)+" С");
    if(p.attack==="energy")buffs.push(p.age<Fight.hz?"ЩИТ":"ЭНЕРГЕТИК + СТАМИНА И УЛЬТА");
    if(p.tea)buffs.push("ЧАЙ + "+Math.ceil(p.tea/Fight.hz)+" С");
    if(p.censer)buffs.push("КАДИЛО +5");
    if(p.poison)buffs.push("ДУХИ −2 • "+Math.ceil(p.poison/Fight.hz)+" С");
    if(p.loan) buffs.push("ДОЛГ "+p.loan.debt+" HP   +"+p.loan.rate+"%   ×"+p.loan.remaining);
    if(p.smoking) buffs.push("ПЕРЕКУР +HP");
    if(p.manaLock&&!p.effects.guardBreak) buffs.push("БЛОК ОТ "+Balance.guard.recoverAt);
    if(p.small) buffs.push("ТОЛЬКО НОГИ");
    if(p.big) buffs.push("×2  "+Math.ceil(p.big/Fight.hz)+" с");
    if(p.stretch) buffs.push("ДО "+Balance.stats.reach+"  "+Math.ceil(p.stretch/Fight.hz)+" с");
    if(p.stun&&!p.effects.guardBreak&&!p.effects.ice) buffs.push("СТАН "+(p.stun/Fight.hz).toFixed(1));
    for(const [key,name] of Object.entries(statusNames))
      if (p.effects[key]) buffs.push(name+" "+(p.effects[key]/Fight.hz).toFixed(1));
    for (let j=0;j<Math.min(4,buffs.length);j+=2)
      text(buffs.slice(j,j+2).join("   •   "),phone?130+j*10:155+j*8,phone?17:13,"#fff2a1",phone?70:0);
    const n=g.notices[i];
    if (!p.buffTime && n && (n.tick!==g.banners[i]?.tick || p.effects.hide) && !g.end && g.tick-n.tick<n.ticks && !g.intro) {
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
    if (p.effects.toast || (p.id===5 && g.players[1-i].effects.drunk>3*Fight.hz && p.line!==undefined)) {
      const toast=Balance.toasts[p.line];
      rect(82,419+i*34,796,30,"#1d1027f0");
      label(toast,480,440+i*34,16,"#ffdf82");
    }
  });
  if(phone){
    label(String(Math.ceil(g.time/Fight.hz)).padStart(2,"0"),480,48,46,"#ffe596");
    if(online?.cup)label(online.title,480,153,16,"#ffe7ac");
    return;
  }
  label(String(Math.ceil(g.time/Fight.hz)).padStart(2,"0"),480,91,46,"#ffda68");
  label(online?.cup?online.title+(seat===2?"   •   ESC В СЕТКУ":""):online?"КОМНАТА "+code+(seat===2?"   •   ЗРИТЕЛЬ":""):"РАУНД "+g.number,480,28,15);
  rect(0,499,960,41,"#060411d9");
  label(mode===1?"P1  WASD  ← ↑ → ↓  ПРОБЕЛ  Q E R F    /    P2  IJKL  NUM 1 2 4 5   0 6 3 9 8":
    "WASD ХОД   ← ЛЁГКИЙ   ↑ СИЛЬНЫЙ   → НОГА   ↓ ЛОУ   ПРОБЕЛ БЛОК   Q ЗАХВАТ   E СПЕЦ   R УЛЬТА   F ПЕРЕКУР",
    480,525,12,"#fff3d4");
}

function render() {
  window.Mobile?.controls();
  gold=[]; Feedback.update(); FXAudio.update();
  c.clearRect(0, 0, 960, 540);
  c.save();
  if(g.scene?.kind==="vorotynsk" || g.ash){
    Storm.paint(g.scene||g.ash);c.restore();hud();Storm.banner();return;
  }
  drawScenery(c,g.arena,g.tick,g.end>0 || (g.fx?.heavy && g.tick-g.fx.tick<65));
  g.players.forEach((p,i)=>{if(p.m5)M5.draw(c,p.m5,i)});
  if(g.players.some(p=>p.effects.quake))c.translate(0,Math.round(Math.sin(g.tick*2)*7));
  if (g.freeze) c.translate(Math.sin(g.tick * 4) * 4, Math.cos(g.tick * 3) * 3);
  const shake=Effects.shake();
  if (shake>0) c.translate(shake*Math.sin(g.tick*4),shake*Math.cos(g.tick*2));
  Effects.behind();
  if(!g.scene)g.players.forEach(FlightArt.grove);
  if(g.intro<=introTicks)busPhase=0;
  if(g.intro>introTicks)g.players.forEach((p,i)=>{if(p.id===18)busArrival(p,i)});
  if(g.scene?.kind==="trunk")FlightArt.trunk(g.scene);
  else if(!g.departed){
    if(g.scene?.kind==="nose"){
      const i=g.scene.owner;
      fighter(g.players[1-i],1-i);
      fighter(g.players[i],i);
    }else g.players.forEach(fighter);
    g.players.forEach(mist);
    g.players.forEach(blessing);
    g.players.forEach(p=>{if(p.effects.check)FlightArt.engine(p)});
  }
  Crew.effects();
  for (const car of g.cars) {
    if (car.wait>0) {
      if (car.wait<100) label("↤  ЗАДНИЙ ХОД",824,235,19,"#ffd677");
      continue;
    }
    const {width,height,ground}=Balance.car;
    const left=car.x-width;
    c.save();
    c.imageSmoothingEnabled=false;
    c.drawImage(extras[2],left,ground-height,width,height);
    c.restore();
    if (!car.hit) label(car.back?"ЗАДНИЙ ХОД!":"МАШИНА VOYAH FREE",480,220,22,"#ffe066");
    if (car.back) rect(left+4,ground-Math.round(height*.52),12,7,"#ffefce");
  }
  for (const s of g.shots) {
    if (!["egg","drone","fire"].includes(s.kind)) continue;
    if(s.egg)continue;
    if (s.kind==="drone") {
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
  Effects.front();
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
        if (f.attack==="lightning"){sound(65,.78,true);sound(72,.64)}
        if (Fight.moves[f.attack] && !["fire","fold","ice","laugh","hook"].includes(f.attack))
          playHit(n, f.blocked ? 0.33 : 0.72);
        if (Fight.moves[f.attack]) sound(f.blocked ? 470 : f.heavy ? 96 : 155, 0.14);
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
  const outcome=Feedback.verdict();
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
  } else if(g.dizzy){
    const local=online?seat===g.winner:mode===1||g.winner===0;
    const steps=window.Mobile?.touch?["ВНИЗ","РУКА","СПЕЦ"]:
      !online&&mode===1&&g.winner?["K","NUM 1","NUM 3"]:["S","←","E"];
    rect(255,123,450,local?93:54,"#15080fdc");
    label("ОТБИВНАЯ",480,161,36,"#ffbe39");
    if(local)steps.forEach((key,n)=>{
      const x=346+n*134;
      rect(x-58,173,116,31,n===g.finishStep?"#ab3622":"#36232b");
      label(key,x,196,20,n<g.finishStep?"#7affa1":"#fff1c9");
    });
    rect(255,local?215:177,450*(g.end-64)/(3*Fight.hz),4,"#ffbf57");
  } else if ((g.intro && g.intro<=introTicks) || g.end) {
    const msg = g.intro
      ? g.intro > fightTicks
        ? "РАУНД " + g.number
        : "БОЙ!"
      : g.winner < 0
        ? "НИЧЬЯ"
        : g.time
          ? "НОКАУТ!"
          : "ВРЕМЯ!";
    if(!outcome || g.end>64)label(msg, 480, 246, 64, "#ffbe39");
    if (g.end && g.winner >= 0) {
      if(!outcome || g.end>64)label("ПОБЕДА • " + Fight.names[g.ids[g.winner]], 480, 292, 26);
    }
  }
  if(outcome && g.end && g.end<=64){
    c.save();
    c.translate(480,g.finish?390:260);
    const scale=1+.26*Math.pow(Math.max(0,(g.end-52)/12),2);
    c.scale(scale,scale);
    const won=outcome==="VICTORY";
    const ink=c.createLinearGradient(0,-65,0,9);
    ink.addColorStop(0,"#fff9d6");ink.addColorStop(.52,won?"#ffd36c":"#ff7357");
    ink.addColorStop(1,won?"#ce660f":"#ae0821");
    c.shadowBlur=18;c.shadowColor=won?"#ff9627":"#ed0922";
    label(outcome,0,4,82,ink);
    c.restore();
  }
  g.players.forEach(scentCard);
  judgment();Storm.banner();Crew.lift();Crew.tv();
}
let then = performance.now(),
  acc = 0;
function loop(now) {
  if(picker.open)animateArena(now);
  Music.update();
  acc += Math.min(100, now - then);
  then = now;
  while (acc >= 1000 / Fight.hz) {
    if(online?.direct)Mobile.tick();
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
        Fight.names[g.ids[w]] + (Feedback.verdict()==="DEFEAT"?" • ВЫ ПРОИГРАЛИ":" • ПОБЕДА"),
        g.wins.join(" : "),
        online?.direct || online && seat === 2 ? "" : "РЕВАНШ",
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

$("#leaders").onclick=async()=>{
  if(window.Gida)return Mobile.connect("leaders");
  if(g)return;
  const panel=$("#rankings"),body=panel.querySelector("tbody"),note=panel.querySelector("p");
  body.replaceChildren();
  panel.showModal();
  note.textContent="Загрузка…";
  try{
    const response=await fetch("/leaders",{cache:"no-store"});
    const rows=await response.json();
    note.textContent=rows.length?"Кубки — победы в турнирах. Сетевые бои включают турнирные.":"Пока нет завершённых матчей.";
    const buttons=panel.querySelectorAll("[data-sort]");
    for(const button of buttons)button.onclick=()=>{
      for(const b of buttons)b.classList.toggle("on",b===button);
      const key=button.dataset.sort;
      rows.sort((a,b)=>b[key]-a[key]||a.nick.localeCompare(b.nick,"ru"));
      body.replaceChildren();
      rows.forEach((r,i)=>{
        const tr=body.insertRow();
        for(const v of [i+1,r.nick,r.wins,r.cups,Math.round(r.damage)])tr.insertCell().textContent=v;
      });
    };
    buttons[0].click();
  }catch{note.textContent="Открой игру через сервер UFC GIDA, чтобы увидеть рейтинг.";}
};
