// Fixed 72 Hz simulation shared by the browser and the LAN host.
const Fight = (() => {
  const hz = 72,
    jackson = 0;
  const names =
    "ДЖЕКСОН БЕЛОНОЖКО БОГАТОВ ЧЕЧЁТКИН КОЗЛОВ КВОН МАКАРОВ МАКСИМОВ МОРОЗОВ МОСИН ПОДОСЁНОВ ПОЛЕХИНА СЁМИН ШЕСТИТКА ВАЛЬЯНИКОВ ИВАНЫЧ МОИСЕЕВ КУЗИН".split(
      " ",
    );
  const skills =
    "drone stretch drain shock dash spill shock fire whip drain dash fold shock fire egg teleport tea perfume".split(
      " ",
    );
  const scents = [
    { name: "Шумух", buff: "Невидимость", key: "ghost" },
    {
      name: "Клайв Кристиан № 1 Империал Маджести",
      buff: "Сила ×2",
      key: "power",
    },
    {
      name: "Ди-Кей-Эн-Уай Голден Делишес",
      buff: "Бесконечная энергия",
      key: "energy",
    },
    { name: "Шанель № 5 Гран Экстре", buff: "Скорость ×1,6", key: "speed" },
    {
      name: "Баккара Ле Ларм Сакре де Теб",
      buff: "Вампиризм 50%",
      key: "vampire",
    },
  ];
  const ult = {
    17: "ПАРФЮМ",
    5: "ТОСТ",
    16: "МОЛИТВА",
    11: "СМС",
    0: "VOYAH",
    8: "КОНЬ",
    12: "МИНИ",
    14: "ГИГАНТ",
    15: "КРИК",
  };
  const kicks = ["kick", "low", "sweep", "air", "dash"];
  const titles = {
    perfume: "Духи + случайный баф",
    tea: "Чай + молитва",
    spill: "Разлив + тост",
    fold: "Galaxy Fold + СМС",
    stretch: "Длинные удары · 5 с",
    whip: "Хлыст + конь",
    egg: "Яйца + гигант",
    teleport: "Телепорт + крик",
    fire: "Огненный шар",
    dash: "Электрорывок",
    drone: "Дрон + Voyah Free",
    ice: "Заморозка",
    drain: "Вампиризм",
    shock: "Ударная волна",
  };
  // input bits: left right jump crouch punch body highKick lowKick guard run grab special
  const moves = {
    //           pose startup duration reach damage height
    perfume: [1, 10, 37, 310, 20, 125],
    tea: [0, 26, 48, 0, 0, 0],
    lightning: [0, 0, 0, 960, 12, 150],
    spill: [1, 9, 29, 0, 0, 0],
    spit: [1, 8, 28, 0, 5, 120],
    fold: [1, 10, 34, 960, 3, 118],
    jab: [1, 4, 16, 167, 2, 171],
    body: [1, 6, 20, 161, 3, 105],
    kick: [2, 10, 29, 183, 4, 172],
    low: [4, 7, 24, 172, 3, 52],
    sweep: [4, 11, 34, 196, 4, 32],
    upper: [3, 8, 34, 130, 5, 120],
    throw: [1, 5, 32, 110, 5, 100],
    air: [9, 4, 24, 189, 4, 66],
    fire: [1, 12, 38, 0, 4, 116],
    stretch: [0, 0, 9, 0, 0, 0],
    teleport: [0, 0, 12, 0, 0, 0],
    whip: [1, 9, 28, 450, 5, 112],
    shout: [0, 0, 0, 960, 10, 130],
    car: [0, 0, 0, 0, 18, 65],
    dash: [9, 6, 31, 145, 5, 121],
  };
  function round(g) {
    g.players = [0, 1].map((i) => ({
      id: g.ids[i],
      x: i ? 701 : 259,
      y: 0,
      dx: 0,
      dy: 0,
      dir: i ? -1 : 1,
      hp: 100,
      poison: 0,
      scent: -1,
      buff: "",
      buffTime: 0,
      judgment: 0,
      tea: 0,
      prayer: 0,
      censer: false,
      bolt: 0,
      away: 0,
      weak: 0,
      drunk: 0,
      toast: 0,
      master: false,
      blast: 0,
      launchTime: 0,
      horse: 0,
      small: false,
      big: 0,
      stretch: 0,
      flash: 0,
      roar: 0,
      energy: 100,
      cooldown: 0,
      stride: 0,
      stun: 0,
      attack: "",
      age: 0,
      hit: false,
      guard: false,
      duck: false,
      walk: 0,
      prev: 0,
      combo: 0,
      chain: 0,
      buffer: 0,
    }));
    Object.assign(g, {
      pools: [],
      cars: [],
      time: hz * 60,
      intro: g.number === 1 && g.ids.includes(17) ? 270 : 90,
      freeze: 0,
      end: 0,
      shots: [],
      splats: [],
      fx: null,
    });
  }
  function create(a = 0, b = 1, arena = 4, voice = 0, toastIndex = 0) {
    const g = {
      arena,
      toastIndex,
      voice,
      used: [false, false],
      ids: [a, b],
      wins: [0, 0],
      number: 1,
      tick: 0,
      done: false,
    };
    round(g);
    return g;
  }
  function bot(g, brain, level) {
    const [enemy, p] = g.players;
    if (g.end && g.winner === 1 && g.end === 90) return 2048;
    if (g.intro || g.end) return 0;
    if (ult[p.id] && !g.used[1] && p.hp < 60 && !p.stun && !p.attack && !p.y)
      return 4096;
    if (p.away || enemy.away) return 0;
    if (brain.wait > 0 && brain.wait--)
      return brain.keys & ~(16 | 32 | 64 | 128 | 1024 | 2048 | 4);
    brain.wait =
      [22, 12, 6][level] + Math.floor(Math.random() * [17, 8, 4][level]);
    if (enemy.buff === "ghost") {
      // Guess a direction or swing blindly, without reading the hidden position.
      return (brain.keys = [1, 2, 16, 128, 64, 256][
        Math.floor(Math.random() * 6)
      ]);
    }
    const d = Math.abs(p.x - enemy.x),
      forward = p.dir === 1 ? 2 : 1,
      r = Math.random();
    let keys = 0;
    if (
      ((enemy.attack && d < 220) ||
        g.shots.some((s) => s.owner === 0 && Math.abs(s.x - p.x) < 255)) &&
      r < [0.16, 0.52, 0.86][level]
    )
      keys =
        256 | (enemy.duck || ["low", "sweep"].includes(enemy.attack) ? 8 : 0);
    else if (p.id === 5 && !p.master && p.hp <= 30)
      keys = d < 180 ? 256 : forward;
    else if (
      ((p.id === 17 && d <= 310) ||
        (p.id === 16 && p.hp <= 88) ||
        p.id === 11 ||
        (p.id === 5 && d < 200)) &&
      !p.cooldown &&
      p.energy >= 40 &&
      r < 0.6
    )
      keys = 2048;
    else if (enemy.small && d < 175) keys = 128;
    else if (d > 165 && !p.stretch) {
      keys = forward | (level ? 512 : 0);
      if (r < 0.12) keys = forward | 4;
      else if (
        r < 0.12 + 0.11 * (level + 1) &&
        p.energy >= 40 &&
        !p.cooldown &&
        p.id !== 17 &&
        (p.id !== 16 || p.hp <= 88)
      )
        keys = 2048;
    } else if (enemy.guard && d < 110 && level) keys = 1024;
    else if (r < 0.12) keys = 3 - forward;
    else if (r > [0.38, 0.22, 0.12][level])
      keys = [16, 32, 64, 128, 24, 136, 16, 32][Math.floor(Math.random() * 8)];
    brain.keys = keys;
    return keys;
  }
  function act(p, q, k) {
    const press = k & ~p.prev;
    p.prev = k;
    if (p.chain > 0 && !--p.chain) p.combo = 0;
    if (p.stun) {
      if (p.launchTime) {
        p.x += (p.launchTo - p.x) / p.launchTime--;
        p.dx = 0;
      }
      p.stun--;
      p.x += p.dx;
      p.dx *= 0.89;
      return;
    }
    // Down, forward, punch also activates the special.
    if (press & 8) p.motion = 18;
    if (p.motion > 0) {
      p.motion--;
      if (press & (p.dir === 1 ? 2 : 1)) {
        p.forward = 12;
        p.motion = 0;
      }
    }
    if (p.forward > 0) p.forward--;
    const button =
      p.forward && press & 16
        ? ((p.forward = 0), 2048)
        : press & (16 | 32 | 64 | 128 | 1024 | 2048);
    if (button) {
      p.buffer = 7;
      p.cmd = button | (k & 8);
    } else if (p.buffer) p.buffer--;
    if (p.attack) {
      p.age++;
      if (
        p.age >= moves[p.attack][2] ||
        (p.hit &&
          p.buffer &&
          p.age >= moves[p.attack][1] + 3 &&
          ["jab", "body"].includes(p.attack) &&
          p.combo < 4)
      )
        p.attack = "";
    }
    if (!p.attack) {
      if (!p.turnDelay) p.dir = q.x >= p.x ? 1 : -1;
      p.guard = !!(k & 256) && !p.y;
      p.duck = !!(k & 8) && !p.y;
      p.walk = 0;
      if (!p.guard) {
        if (!p.y && !p.duck) {
          let d = (k & 2 ? 1 : 0) - (k & 1 ? 1 : 0);
          p.walk = d * (k & 512 && p.energy >= 1.2 ? 7 : 4);
          if (Math.abs(p.walk) > 4) p.energy -= p.buff === "energy" ? 0 : 1.2;
          if (p.buff === "speed") p.walk *= 1.6;
          p.x += p.walk;
          if (p.horse) p.stride += Math.abs(p.walk);
          if (press & 4) {
            p.dy = 15;
            p.dx = p.walk;
          }
        }
        if (p.buffer) {
          const c = p.cmd;
          p.buffer = 0;
          if (p.y || p.dy) p.attack = "air";
          else if (c & 2048) {
            if (p.energy >= 40 && !p.cooldown) {
              const skill = p.master ? "spit" : skills[p.id];
              p.attack = [
                "perfume",
                "tea",
                "spill",
                "spit",
                "fold",
                "stretch",
                "teleport",
                "whip",
                "dash",
              ].includes(skill)
                ? skill
                : "fire";
              if (skill === "stretch") p.stretch = hz * 5;
              if (skill === "teleport" && !q.away) {
                const behind = -q.dir;
                p.origin = p.x;
                p.flash = 24;
                q.turnDelay = 18;
                q.x = Math.max(
                  behind < 0 ? 166 : 66,
                  Math.min(behind > 0 ? 794 : 894, q.x),
                );
                p.x = q.x + behind * 100;
                p.dir = -behind;
              }
              if (p.buff !== "energy") p.energy -= 40;
              p.cooldown =
                hz * (skill === "tea" ? 10 : skill === "perfume" ? 12 : 2);
            }
          } else
            p.attack =
              c & 1024
                ? "throw"
                : c & 16
                  ? c & 8
                    ? "upper"
                    : "jab"
                  : c & 32
                    ? "body"
                    : c & 64
                      ? "kick"
                      : c & 8
                        ? "sweep"
                        : "low";
          p.age = 0;
          p.hit = false;
          p.walk = 0;
          p.duck = p.attack === "sweep";
        }
      }
    }
    if (p.attack === "dash" && p.age >= 5 && p.age < 18 && !p.hit)
      p.x += p.dir * 14;
    if (Math.abs(p.walk) < 5) p.energy = Math.min(100, p.energy + 0.32);
  }
  // All damage uses the same multipliers. Keep fractional HP until rendering.
  function deal(p, q, base) {
    const damage =
      base *
      (p.big || p.buff === "power" ? 2 : 1) *
      (p.master ? 1.5 : 1) *
      (p.weak ? 0.5 : 1) *
      (q.master ? 0.5 : 1);
    const before = q.hp;
    const absorbed = Math.min(q.horse, damage);
    q.horse -= absorbed;
    q.hp = Math.max(0, q.hp - damage + absorbed);
    if (p.buff === "vampire" && p.hp)
      p.hp = Math.min(100, p.hp + (before - q.hp) / 2);
  }
  function awaken(p) {
    if (p.id === 5 && p.hp > 0 && p.hp <= 30 && p.energy >= 100 && !p.master) {
      p.master = true;
      p.flash = 24;
      p.origin = p.x;
    }
  }
  // Rotate the 12 reusable controls; never spend a one-use ultimate by accident.
  function confused(k, pattern) {
    const offset = [5, 7, 3, 9, 4, 8, 2, 10, 6, 11][pattern];
    const bits = k & 4095;
    return (((bits << offset) | (bits >>> (12 - offset))) & 4095) | (k & 4096);
  }
  function effects(g) {
    const ps = g.players;
    for (const player of ps) if (player.weak) player.weak--;
    ps.forEach((p, i) => {
      if (p.drunk) p.drunk--;
      if (p.toast) p.toast--;

      if (p.tea && --p.tea % 36 === 0 && p.hp > 0)
        p.hp = Math.min(100, p.hp + 1);

      if (p.buffTime && !--p.buffTime) p.buff = "";
      if (p.poison && --p.poison % hz === 0 && !p.away && !p.small)
        deal(ps[1 - i], p, 2);
      if (p.bolt) p.bolt--;
      if (p.blast) p.blast--;
      if (p.away) {
        p.away--;
        p.hp = Math.min(
          100,
          p.beforeHeal + Math.floor(((2 * hz - p.away) * 50) / (2 * hz)),
        );
        if (!p.away) {
          ps[1 - i].weak = 5 * hz;
          p.flash = 20;
          p.origin = p.x;
        }
      }
      awaken(p);
    });
  }
  function hit(g, i, a, x, y) {
    const p = g.players[i],
      q = g.players[1 - i],
      m = moves[a];
    if (q.away || (q.small && !kicks.includes(a))) return;
    const skill = skills[p.id];
    const blocked =
      a !== "lightning" &&
      a !== "fold" &&
      a !== "shout" &&
      a !== "car" &&
      !q.turnDelay &&
      q.guard &&
      a !== "throw" &&
      (m[5] > 60 || q.duck);
    let damage = blocked ? 0 : m[4];
    if (!blocked) {
      p.combo++;
      p.chain = 37;
      damage = Math.max(
        2,
        Math.round(damage * Math.max(0.55, 1 - (p.combo - 1) * 0.1)),
      );
      q.combo = q.chain = 0;
      q.attack = "";
      q.walk = 0;
      q.guard = false;
      q.buffer = 0;
    }
    const launch =
      (["upper", "throw", "sweep", "car"].includes(a) ||
        (a === "fire" && skill === "shock")) &&
      !blocked;
    if (a === "car") {
      damage = m[4];
      q.duck = false;
    }
    if (a === "fire" && !blocked && skill === "drain" && p.hp)
      p.hp = Math.min(100, p.hp + 2);
    if (a === "perfume" && !blocked) {
      damage = 20;
      q.poison = 5 * hz;
    }
    if (a === "lightning") {
      q.bolt = 26;
      damage = m[4];
    } else if (!blocked && p.censer) damage += 5;
    deal(p, q, damage);
    if (a !== "fold") q.launchTime = 0;
    q.knocked = a === "car";
    q.stun =
      a === "shout" ? 72 : blocked ? 8 : launch ? 32 : a === "jab" ? 13 : 17;
    if (a === "fire" && !blocked && skill === "ice") q.stun = 39;
    q.dx = (q.x >= x ? 1 : -1) * (blocked ? 3 : launch ? 10 : 4);
    if (launch || !q.hp) q.dy = a === "upper" ? 12 : 7;
    if (a === "car") {
      q.dx = 14;
      q.dy = 11;
      q.stun = 53;
    }
    if (a === "fold") {
      q.launchTo = q.x >= p.x ? 894 : 66;
      q.launchTime = 14;
      q.stun = hz;
      q.dx = 0;
      q.dy = 0;
      q.y = 0;
    }
    g.freeze = a === "fold" ? 0 : blocked ? 1 : launch ? 5 : 3;
    g.fx = {
      attack: a,
      x: q.x + (x < q.x ? -36 : 36),
      y: 470 - y,
      tick: g.tick,
      blocked,
      id: p.id,
      heavy: launch,
    };
  }
  function step(g, keys) {
    if (g.done) return;
    g.tick++;
    g.splats = g.splats.filter((s) => g.tick - s.tick < 44);
    if (g.intro) {
      g.intro--;
      return;
    }
    for (const p of g.players) if (p.judgment) p.judgment--;
    if (!g.end) effects(g);
    if (!g.end)
      for (const p of g.players) {
        if (p.cooldown) p.cooldown--;
        if (p.big) p.big--;
        if (p.stretch) p.stretch--;
      }
    if (!g.end && g.players.some((p) => !p.hp)) {
      finishRound(g);
      return;
    }
    if (g.freeze) {
      g.freeze--;
      return;
    }
    g.cars = g.cars.filter((car) => (car.x += 19) < 1310);
    if (g.end) {
      const w = g.winner;
      if (
        w >= 0 &&
        g.wins[w] === 2 &&
        g.end > 65 &&
        !g.finish &&
        keys[w] & 2048 &&
        !(g.players[w].prev & 2048)
      ) {
        g.finish = true;
        g.end = 135;
      }
      if (w >= 0) g.players[w].prev = keys[w] || 0;
      for (const p of g.players) {
        p.y = Math.max(0, p.y + p.dy);
        if (p.y) p.dy -= 0.78;
        else p.dy = 0;
      }
      if (!--g.end) {
        if (g.wins.includes(2)) g.done = true;
        else {
          g.number++;
          round(g);
        }
      }
      return;
    }
    const ps = g.players,
      hits = [];
    keys = ps.map((p, i) =>
      p.drunk ? confused(keys[i] || 0, p.pattern) : keys[i] || 0,
    );
    ps.forEach((p, i) => {
      if (p.away) {
        p.prev = keys[i];
        return;
      }
      for (const key of ["flash", "roar", "turnDelay"]) if (p[key]) p[key]--;
      if (
        ult[p.id] &&
        !g.used[i] &&
        keys[i] & 4096 &&
        !(p.prev & 4096) &&
        !p.stun &&
        !p.attack &&
        !p.y
      ) {
        g.used[i] = true;
        switch (ult[p.id]) {
          case "ПАРФЮМ":
            p.scent = Math.floor(Math.random() * scents.length);
            p.buff = scents[p.scent].key;
            p.buffTime = 5 * hz;
            if (p.buff === "energy") p.energy = 100;
            break;
          case "МОЛИТВА":
            p.judgment = 3 * hz;
            p.prayer = hz;
            p.walk = p.buffer = 0;
            p.duck = p.guard = false;
            break;
          case "ТОСТ": {
            const q = ps[1 - i];
            p.toast = 5 * hz;
            p.toastId = g.toastIndex;
            g.toastIndex = (g.toastIndex + 1) % 10;
            if (!q.away) {
              q.drunk = p.toast;
              q.pattern = p.toastId;
              q.buffer = 0;
            }
            break;
          }
          case "СМС":
            p.away = hz * 2;
            p.beforeHeal = p.hp;
            p.guard = p.duck = false;
            p.walk = p.buffer = 0;
            p.prev = keys[i];
            return;
          case "VOYAH":
            g.cars.push({ owner: i, x: -36, hit: false });
            break;
          case "КОНЬ":
            p.horse = 20;
            break;
          case "МИНИ":
            p.small = true;
            break;
          case "ГИГАНТ":
            p.big = hz * 10;
            break;
          case "КРИК":
            p.roar = 240;
            p.line = g.voice;
            g.voice = (g.voice + 1) % 5;
            hits.push([i, "shout", p.x, 130]);
            break;
        }
      }
      if (p.prayer) {
        p.prev = keys[i];
        if (!--p.prayer) {
          p.censer = true;
          const target = ps[1 - i];
          hits.push([i, "lightning", p.x, 150 + target.y]);
        }
        if (p.stun) act(p, ps[1 - i], keys[i]);
      } else act(p, ps[1 - i], keys[i] || 0);
      if (p.y || p.dy) {
        if (!p.stun) p.x += p.dx;
        p.y = Math.max(0, p.y + p.dy);
        p.dy -= 0.78;
        if (!p.y) {
          p.dy = p.dx = 0;
          if (p.attack === "air") p.attack = "";
        }
      }
      p.x = Math.max(66, Math.min(894, p.x));
    });
    let [l, r] = ps[0].x <= ps[1].x ? ps : [ps[1], ps[0]];
    if (!l.away && !r.away && r.x - l.x < 91 && Math.abs(r.y - l.y) < 100) {
      l.x = Math.max(66, Math.min(803, (l.x + r.x - 91) / 2));
      r.x = l.x + 91;
    }

    ps.forEach((p, i) => {
      const q = ps[1 - i],
        a = p.attack,
        m = moves[a];
      if (!m || p.hit || p.age < m[1] || p.away) return;
      if (a === "tea") {
        p.tea = 6 * hz;
        p.hit = true;
        return;
      }
      if (a === "spill") {
        g.pools = g.pools.filter((pool) => pool.owner !== i);
        g.pools.push({
          x: Math.min(894, Math.max(66, p.x + p.dir * 105)),
          owner: i,
          until: g.tick + hz * 4,
          next: g.tick,
        });
        p.hit = true;
        return;
      }
      if (!m[4]) return;
      if (a === "fold") {
        p.hit = true;
        p.blast = 25;
        hits.push([i, a, p.x, 118]);
        return;
      }
      if (a === "fire" || a === "spit") {
        const egg = skills[p.id] === "egg";
        g.shots.push({
          x: p.x + p.dir * (egg ? 32 : 68),
          v: p.dir * (egg ? 7 : 10),
          owner: i,
          egg,
          food: a === "spit",
          born: g.tick,
        });
        p.hit = true;
        return;
      }
      const d = (q.x - p.x) * p.dir,
        h = p.y + m[5];
      if (
        p.age < m[1] + (a === "dash" ? 13 : 5) &&
        d >= 0 &&
        (d <= m[3] * (p.big ? 1.45 : 1) || (p.stretch && a !== "throw")) &&
        h >= q.y &&
        ((q.small && kicks.includes(a)) || h <= q.y + (q.duck ? 138 : 222)) &&
        !(a === "throw" && q.y)
      ) {
        p.hit = true;
        hits.push([i, a, p.x, h]);
      }
    });
    g.shots = g.shots.filter((s) => {
      s.x += s.v;
      let q = ps[1 - s.owner];
      if (s.egg && g.tick - s.born < 9) return true;
      if (!q.away && Math.abs(q.x - s.x) < 42 && q.y < 116) {
        if (s.egg)
          g.splats.push({ x: s.x, y: 354, tick: g.tick, owner: s.owner });
        hits.push([s.owner, s.food ? "spit" : "fire", s.x, 116]);
        return false;
      }
      return s.x > 0 && s.x < 960;
    });
    for (const car of g.cars) {
      const target = ps[1 - car.owner];
      if (!target.away && !car.hit && car.x >= target.x - 32) {
        car.hit = true;
        hits.push([car.owner, "car", target.x - 60, 65 + target.y]);
      }
    }
    for (const h of hits) hit(g, ...h);
    g.pools = g.pools.filter((pool) => pool.until > g.tick);
    for (const pool of g.pools) {
      const q = ps[1 - pool.owner];
      if (
        !q.away &&
        !q.small &&
        !q.y &&
        Math.abs(q.x - pool.x) <= 71 &&
        g.tick >= pool.next
      ) {
        deal(ps[pool.owner], q, 2);
        pool.next = g.tick + hz / 2;
        q.burn = g.tick;
      }
    }
    ps.forEach(awaken);
    g.time--;
    if (!g.time || !ps[0].hp || !ps[1].hp) finishRound(g);
  }
  function finishRound(g) {
    const ps = g.players;
    g.winner =
      ps[0].hp + ps[0].horse === ps[1].hp + ps[1].horse
        ? -1
        : ps[0].hp + ps[0].horse > ps[1].hp + ps[1].horse
          ? 0
          : 1;
    if (g.winner >= 0) g.wins[g.winner]++;
    for (const player of ps) {
      player.away = 0;
      player.toast = 0;
      player.drunk = 0;
      player.buff = "";
      player.buffTime = player.poison = player.prayer = 0;
    }
    g.end = 116;
  }
  return {
    scents,
    ult,
    kicks,
    hz,
    jackson,
    skills,
    titles,
    create,
    step,
    bot,
    names,
    moves,
  };
})();
if (typeof module !== "undefined") module.exports = Fight;
