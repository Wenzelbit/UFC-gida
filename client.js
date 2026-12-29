const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ctx = $("#screen").getContext("2d");
const heroes = all(".hero"),
  tabs = all("nav button");
const difficulty = ["ЛЁГКАЯ", "СРЕДНЯЯ", "СЛОЖНАЯ"];
let mode = 0,
  level = 1,
  pick = 0,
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
Promise.all(sheets.map(prepare)).then(([cast, ...poses]) => {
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
  $("#start").disabled = false;
  update();
});
function update() {
  tabs.forEach((b, i) => b.classList.toggle("on", i === mode));
  heroes.forEach((h, i) => {
    h.classList.toggle("selected", pick === i);
    h.querySelector("small").textContent =
      pick === i ? "ИГРОК 1" : ["КОМПЬЮТЕР", "ИГРОК 2", "СОПЕРНИК"][mode];
  });
  $("#setting").innerHTML = [
    "<small>СЛОЖНОСТЬ</small>" + difficulty[level],
    "<small>ИГРОК 1</small>" + Fight.names[pick],
    "<small>ЛОКАЛЬНАЯ СЕТЬ</small>" +
      (join ? "ВОЙТИ ПО КОДУ" : "СОЗДАТЬ КОМНАТУ"),
  ][mode];
  if (!$("#start").disabled)
    $("#start").textContent =
      mode === 2 ? (join ? "ВОЙТИ" : "СОЗДАТЬ") : "НАЧАТЬ БОЙ";
}
function select(i) {
  pick = i;
  update();
  sound();
}
function switchOption(d) {
  if (!mode) level = (3 + level + d) % 3;
  if (mode === 1) pick = 1 - pick;
  if (mode === 2) join = !join;
  update();
  sound();
}
tabs.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i;
      update();
      sound();
    }),
);
heroes.forEach((b, i) => (b.onclick = () => select(i)));
$("#prev").onclick = () => switchOption(-1);
$("#next").onclick = () => switchOption(1);
$("#choose").onclick = () => select(1 - pick);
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
  g = Fight.create(pick, 1 - pick);
}
$("#start").onclick = start;
const maps = [
  "KeyA KeyD KeyW KeyS KeyJ KeyK KeyU KeyI KeyL ShiftLeft KeyO KeyP",
  "ArrowLeft ArrowRight ArrowUp ArrowDown Numpad1 Numpad2 Numpad4 Numpad5 Numpad0 NumpadEnter Numpad6 Numpad3",
].map((m) => m.split(" "));
function input(e) {
  if (guide.open || popup.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let down = e.type === "keydown";
  if (!g) {
    if (down && !e.repeat) {
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") select(1 - pick);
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
const colors = ["#ff7220", "#35dcff"];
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
  const [img, x, y, w, h, anchor, height] = sprites[p.id][pose];
  const scale = height / h;
  const dir = p.dir * (p.id ? -1 : 1);
  c.save();
  c.fillStyle = "#090417a8";
  c.beginPath();
  c.ellipse(p.x, 470, 101, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(p.x, 470 - p.y);
  if (dead) {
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
    c.drawImage(img, x, y, w, h, -anchor * scale, -height, w * scale, height);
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
  if (p.attack === "fire" && !p.hit)
    ball(p.x + p.dir * 96, 350, 4 + p.age, colors[0]);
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
    String(Math.ceil(g.time / 60)).padStart(2, "0"),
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
      ? "P1   WASD   J K U I   L O P   SHIFT        /        P2   СТРЕЛКИ   NUM 1 2 4 5   0 6 3   ENTER"
      : "WASD   ХОД     J K   РУКИ     U I   НОГИ     L   БЛОК     SHIFT   БЕГ     O   ЗАХВАТ     P   СПЕЦ     ESC   МЕНЮ",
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
  for (const s of g.shots) {
    for (let j = 5; j >= 0; j--)
      ball(s.x - s.v * j, 354, 20 - j * 3, "#ff5314");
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
          "ФИНАЛЬНЫЙ ПРИЁМ  •  " + (mode === 1 && g.winner ? "NUM 3" : "P"),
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
  while (acc >= 1000 / 60) {
    if (g && !online && !paused) {
      if (!mode) keys[1] = Fight.bot(g, brain, level);
      Fight.step(g, [keys[0] | taps[0], keys[1] | taps[1]]);
      taps.fill(0);
    }
    acc -= 1000 / 60;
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
