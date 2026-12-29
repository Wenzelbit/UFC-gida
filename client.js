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
];
let arena = 4,
  voice = Math.floor(Math.random() * 5);
function selectArena(delta = 0) {

  arena = (arena + delta + arenaNames.length) % arenaNames.length;
  $("#stage").dataset.arena = arena;
  $("#arenaName").textContent =
    arenaNames[arena];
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
function roster(images, overrides) {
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
  for(const [id, name] of Fight.names.entries()) {
    const idle = sprites[id][0], shot=canvas(632,627), o=shot.getContext("2d");
    o.imageSmoothingEnabled=false;
    const size=idle.height*.55;
    if (updated.includes(id)) {
      const w=heads[id].width*600/heads[id].height;
      o.drawImage(heads[id],(632-w)/2,4,w,600);
    } else o.drawImage(idle,(idle.width-size)/2,0,size,size,0,0,632,627);
    Cast.portrait(shot,id,false);
    photos.push(shot);
    const b=document.createElement("button");
    b.dataset.id=id;b.title=name;
    b.setAttribute("aria-label",name);
    const thumb=canvas(138,138), src=heads[id],w=Math.min(150,144*src.width/src.height);
    thumb.getContext("2d").drawImage(src,(138-w)/2,3,w,144);
    Cast.portrait(thumb,id,true);
    b.appendChild(thumb);b.onclick=()=>select(id);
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
Promise.all([...portraits, ...team, ride, artRoster].map(prepare)).then((images) => {
  heads.push(...images.slice(0, 17));
  roster(images.slice(17),images.at(-1));
  const atlas = images.at(-2);
  for (let j = 0; j < 4; j++)
    extras.push(cut(atlas, (j % 2) * 627, Math.floor(j / 2) * 627, 627, 627));
  $("#start").disabled = false;
  update();
}).catch((error) => {
  $("#start").textContent="ОШИБКА РЕСУРСОВ";
  dialog("Не удалось загрузить бойцов", "Обнови страницу или проверь игровые файлы: "+error.message);
});
function update() {
  selectArena();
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
$("#sound").onclick = () => {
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
function reset() {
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
  if (!online || seat > 1 || !token || (g?.done && !again)) return;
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
  function snapshot(game) {
    if (!g || (g.done && !game.done)) {
      FXAudio.reset();
      popup.close();
      paused = false;
      menu.hidden = true;
      started = false;
      lastFx = null;
      seenEgg.fill(-1);
      yelling = false;
    }
    g=game;
    $("#stage").dataset.arena=g.arena;
  }
  token=null;
  window.Lobby.open({
    pick,arena,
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
  if ($("#start").disabled) return;
  FXAudio.reset();
  sound(140, 0.33);
  FXAudio.unlock();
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
  g = Fight.create(pick, opponent, arena, voice);
  voice = (voice + 1) % 5;
}
$("#start").onclick = start;
const maps = [
  "KeyA KeyD KeyW KeyS ArrowLeft ArrowUp ArrowRight ArrowDown Space ShiftLeft KeyQ KeyE KeyR KeyF",
  "KeyJ KeyL KeyI KeyK Numpad1 Numpad2 Numpad4 Numpad5 Numpad0 NumpadEnter Numpad6 Numpad3 Numpad9 Numpad8",
].map((m) => m.split(" "));
function input(e) {
  if (window.Lobby?.active || guide.open || popup.open || e.altKey || e.ctrlKey || e.metaKey) return;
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
let yelling = false;
function fighter(p,i) {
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
function spriteBody(p, i) {
  const m = Fight.moves[p.attack],
    kick = Fight.kicks.includes(p.attack);
  const active = m && m[4] && p.age >= m[1] - 2 && p.age < m[2] - 5 && !g.end;
  const fallen = !p.hp || (p.knocked && p.stun && p.stun < 26 && !p.y);
  const pose = active ? (kick ? 2 : 1) : p.duck ? 3 : 0;
  const phase = Math.floor(p.stride / 28) % 4;
  const running = p.horse && p.walk && !p.y && !active && !fallen && !g.end;
  const img = p.horse
    ? running
      ? extras[5 + phase]
      : extras[active ? 1 : 6]
    : p.small
      ? sprites[p.id][0]
      : sprites[p.id][pose];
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
  if (Cast.body(p,i)) {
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
  if (p.stretch && active && p.attack !== "throw") {
    // Keep the torso and fist or boot intact, extending the sleeve or shin.
    const split = kick ? 0.72 : 0.815;
    const a = Math.round(img.width * split),
      b = a + 5;
    const extra = Math.max(0, Math.min(far,Balance.stats.reach) - (w - anchor) - 10);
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
const statusNames={
  guardBreak:"ЩИТ РАЗБИТ", ice:"ЛЁД", hide:"ВНЕ СЕТИ", weak:"УРОН ×½",
  drunk:"ПЬЯН", demon:"МАСТЕР", slow:"МЕДЛЕННО", confused:"СМУЩЕНИЕ",
  summon:"РОМЧИК", burst:"ФИШКИ", quad:"КВАДРОБЕР", cow:"МОЛОКО",
  chicken:"КУРИЦА", blink:"МИРАЖ", overtime:"УРОН +35%", breakFree:"ОТХОД",
};
function hud() {
  rect(0,0,960,45,"#050411dc");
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
    const who=online?(seat===i?"ВЫ":"P"+(i+1)):!mode&&i?"ИИ":"P"+(i+1);
    text(Fight.names[p.id]+"  /  "+who,62,18);
    for(let j=0;j<2;j++)label("◆",(i?550:410)+(i?1:-1)*21*j,60,17,j<g.wins[i]?"#ffcd42":"#655b70");
    bar(67,18,p.hp/Balance.stats.baseHP,col);
    text(Math.ceil(p.hp)+" HP"+(p.horse?"   КОНЬ +"+Math.ceil(p.horse):""),81,13,"white",7);
    bar(90,10,p.energy/Balance.stats.maxEnergy,p.manaLock?"#ff553a":"#ffcf40");
    text(Math.floor(p.energy)+" / "+Balance.stats.maxEnergy,99,10,"#fff8d7",7);
    const passive=p.id===7, k=i&&mode===1?"NUM 9":"R";
    const charge=passive?p.anger/Balance.stats.aggression:p.meter/Balance.meter.limit;
    const charged=passive?charge>=1:Fight.ready(p);
    bar(106,7,charge,charged?"#40ffd9":"#c88cff");
    const bonus=passive?"  +"+p.anger*Balance.stats.angerBonus:charged?"  ["+k+"]":p.small?"  ✓":"  "+Math.floor(charge*100)+"%";
    text(Fight.ult[p.id]+bonus,133,14,charged?"#73ffe9":"#edd6ff");
    const cd=p.cooldown?Math.ceil(10*p.cooldown/Fight.hz)/10+" с":p.energy<Fight.cost(p)[0]?"НУЖНО "+Fight.cost(p)[0]:"ГОТОВ";
    label((i&&mode===1?"N3":"E")+"  "+cd,i?540:420,133,13,p.cooldown?"#ffbb86":"#ffe774",i?"left":"right");
    if (p.cooldown) {
      const span=82*Math.max(0,1-p.cooldown/(p.cooldownFull||Fight.cost(p)[1]));
      rect(i?540:338,138,82,3,"#171220");
      rect(i?540:420-span,138,span,3,"#ffc043");
    }
    const buffs=[];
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
      text(buffs.slice(j,j+2).join("   •   "),155+j*8,13,"#fff2a1");
    const n=g.notices[i];
    if (n && !g.end && g.tick-n.tick<n.ticks && !g.intro) {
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
    if (p.effects.toast) {
      const toast=Balance.toasts[p.line];
      rect(82,419+i*34,796,30,"#1d1027f0");
      label(toast,480,440+i*34,16,"#ffdf82");
    }
  });
  label(String(Math.ceil(g.time/Fight.hz)).padStart(2,"0"),480,91,46,"#ffda68");
  label(online?"КОМНАТА "+code+(seat===2?"   •   ЗРИТЕЛЬ":""):"РАУНД "+g.number,480,28,15);
  rect(0,499,960,41,"#060411d9");
  label(mode===1?"P1  WASD  ← ↑ → ↓  ПРОБЕЛ  Q E R F    /    P2  IJKL  NUM 1 2 4 5   0 6 3 9 8":
    "WASD ХОД   ← ЛЁГКИЙ   ↑ СИЛЬНЫЙ   → НОГА   ↓ ЛОУ   ПРОБЕЛ БЛОК   Q ЗАХВАТ   E СПЕЦ   R УЛЬТА   F ПЕРЕКУР",
    480,525,12,"#fff3d4");
}

function render() {
  FXAudio.update();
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
  const shake=Effects.shake();
  if (shake>0) c.translate(shake*Math.sin(g.tick*4),shake*Math.cos(g.tick*2));
  Effects.behind();
  g.players.forEach(fighter);
  for (const car of g.cars) {
    if (car.wait>0) {
      if (car.wait<100) label("↤  ЗАДНИЙ ХОД",824,235,19,"#ffd677");
      continue;
    }
    c.drawImage(extras[2],car.x-305,359,305,120);
    if (!car.hit) label(car.back?"ЗАДНИЙ ХОД!":"САШИНА VOYAH FREE",480,220,22,"#ffe066");
    if (car.back) rect(car.x-305,410,9,7,"#ffefce");
  }
  for (const s of g.shots) {
    if (!["egg","drone","fire"].includes(s.kind)) continue;
    if (s.egg) {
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
