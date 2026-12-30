// The menu owns character selection. This module owns discovery and the SSE
// connection from matchmaking through a final rematch or explicit disconnect.
window.Lobby = (() => {
  const localId = "ufc-gida.peer.v1";
  const makeId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)),
    n => n.toString(16).padStart(8, "0")).join("");
  const fallbackId = makeId();
  function playerId() {
    try {
      if (!localStorage.getItem(localId)) localStorage.setItem(localId, fallbackId);
      return localStorage.getItem(localId);
    } catch {
      return fallbackId;
    }
  }

  const ui = document.createElement("dialog");
  ui.id = "lobby";
  ui.setAttribute("aria-labelledby", "net-title");
  const el = key => ui.querySelector("#net-" + key);
  let options, connection, poll, pending, clock, activeTab;
  let servers = [], latency, available = false;
  const stages = Balance.arenas;
  const status = { waiting: "Ждём бойца", playing: "Идёт бой", finished: "Матч окончен" };

  function init() {
    // All values supplied by the server, including room names, use textContent.
    ui.innerHTML = `
      <div class="net-head">
        <h2 id="net-title"><i>///</i> СЕТЕВОЙ БОЙ</h2>
        <span id="net-link" role="status">Подключение…</span>
        <button id="net-close" aria-label="Закрыть">×</button>
      </div>
      <div id="net-home">
          <div class="net-row"><label>Никнейм <input id="net-nick" maxlength="16" required pattern=".*\\S.*" placeholder="Твой ник"></label>
          <span id="net-choice"></span></div>
        <div class="net-tabs" role="group" aria-label="Режим сети">
          <button data-tab="quick">Быстрая игра</button>
          <button data-tab="list">Список серверов</button>
          <button data-tab="create">Создать сервер</button>
          <button data-tab="join">Подключиться к серверу</button>
        </div>
        <form id="net-cup" data-view="cup" hidden>
          <div class="cup-forms">
            <section><h3>Создать турнир</h3>
              <div id="cup-sizes">
                <label><input type="radio" name="size" value="4" checked>4</label>
                <label><input type="radio" name="size" value="8">8</label>
                <label><input type="radio" name="size" value="16">16</label>
              </div>
              <button class="net-go" value="create">Создать и участвовать</button>
            </section>
            <section><h3>Войти по коду</h3>
              <input id="net-pin" aria-label="Код турнира" inputmode="numeric" maxlength="6" placeholder="6 цифр">
              <button value="join">Зарегистрироваться</button>
            </section>
          </div>
          <p>Один проигрыш — вылет. После заполнения сетки пары определятся жребием. Бои начнутся автоматически.</p>
          <h3>Открыта регистрация</h3><div id="net-cups"></div>
        </form>
        <div id="net-quick" data-view="quick">
          <div class="net-poster">
            <div class="net-caption">БОЙ ОДИН НА ОДИН</div>
            <h3 id="net-fighter"></h3>
            <p>Случайный соперник из общей очереди.<br>Бой начнётся автоматически.</p>
            <div class="net-row">
              <button id="net-find" class="net-go">Найти матч</button>
              <span id="net-count"></span>
            </div>
          </div>
        </div>
        <div id="net-list" data-view="list" hidden>
          <div id="net-tools" class="net-row">
            <input id="net-search" type="search" maxlength="32" aria-label="Поиск по названию" placeholder="Поиск по названию">
            <label><input id="net-free" type="checkbox"> Только свободные</label>
            <button id="net-refresh">Обновить</button>
          </div>
          <div class="net-columns" aria-hidden="true">
            <span>Название / арена</span><span>Игроки</span><span>Статус</span><span>Пинг</span><span></span>
          </div>
          <div id="net-rooms"></div>
          <div class="net-row net-bottom">
            <span id="net-total"></span>
            <button id="net-new" class="net-go">Создать сервер</button>
          </div>
        </div>
        <form id="net-create" data-view="create" hidden>
          <label for="net-name">Название комнаты</label>
          <input id="net-name" type="text" maxlength="32" placeholder="Название комнаты" autocomplete="off">
          <div id="net-arena"></div>
          <label class="net-choice"><input type="radio" name="visibility" value="public" checked> Открытая · видна в списке</label>
          <label class="net-choice"><input type="radio" name="visibility" value="private"> Закрытая · только по коду</label>
          <button class="net-go" type="submit">Создать сервер</button>
        </form>
        <form id="net-join" data-view="join" hidden>
          <label for="net-code">Код комнаты</label>
          <input id="net-code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required
            placeholder="000000" autocomplete="off" title="Шесть цифр">
          <p>Введи шесть цифр от создателя комнаты. Если оба игрока уже в бою, ты войдёшь как зритель.</p>
          <button class="net-go" type="submit">Подключиться к серверу</button>
        </form>
        <div id="net-error" role="alert" hidden></div>
      </div>
      <section id="net-board" hidden>
        <div class="net-row"><strong id="net-key"></strong><span id="net-progress"></span>
          <button id="net-exit">Выйти</button></div>
        <h3 id="net-result" role="status"></h3>
        <div id="net-tree"></div>
      </section>
      <div id="net-wait" hidden>
        <div class="net-caption" id="net-label"></div>
        <h3 id="net-waiting" role="status">Подключаемся…</h3>
        <div class="net-row" id="net-invite" hidden>
          <span id="net-number"></span><button id="net-copy">Скопировать код</button>
        </div>
        <p id="net-note"></p>
        <div class="net-row">
          <span id="net-time"></span><button id="net-cancel">Отменить поиск</button>
        </div>
      </div>`;
    document.querySelector("#stage").append(ui);
    for (const button of ui.querySelectorAll("[data-tab]"))
      button.onclick = () => tab(button.dataset.tab);
    el("close").onclick = close;
    el("exit").onclick=close;
    el("cup").onsubmit=e=>{
      e.preventDefault();
      const code=el("pin").value.trim();
      if(e.submitter?.value==="join" || document.activeElement===el("pin") || code && !e.submitter){
        if(!/^[0-9]{6}$/.test(code))return message("Введи шесть цифр кода.");
        register({code});
      }else register({size:new FormData(e.target).get("size")});
    };
    ui.oncancel = e => { e.preventDefault(); connection && !options.tournament ? cancel() : close(); };
    el("find").onclick = () => connect({ mode: "queue" });
    el("new").onclick = () => tab("create");
    el("search").oninput = el("free").onchange = render;
    el("refresh").onclick = refresh;
    el("create").onsubmit = e => {
      e.preventDefault();
      connect({ mode: "create", name: el("name").value.trim(),
        visibility: new FormData(e.target).get("visibility") });
    };
    el("join").onsubmit = e => {
      e.preventDefault();
      connect({ mode: "join", code: el("code").value });
    };
    el("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(el("number").textContent);
        el("copy").textContent = "Скопировано";
      } catch {
        // Clipboard API normally requires HTTPS. LAN users can still copy by hand.
        const selection = window.getSelection();
        selection.selectAllChildren(el("number"));
        el("copy").textContent = "Код выделен";
      }
    };
    el("cancel").onclick = cancel;
  }

  function register(args){
    if(el("cup").reportValidity())connect({mode:"cup",nick:el("nick").value.trim(),...args});
  }
  function item(parent,tag,text){
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }
  function listings(cups){
    const list=el("cups");
    list.replaceChildren();
    if(!cups.length)item(list,"p","Пока нет турниров. Создай первый!");
    for(const t of cups){
      const row=item(list,"div","");
      row.className="net-row";
      item(row,"strong",t.host+" · "+t.code);
      item(row,"span",stages[t.arena]+" · "+t.count+" / "+t.size);
      const join=item(row,"button","Войти");
      join.type="button";join.onclick=()=>register({code:t.code});
    }
  }
  function bracket(c,t,me){
    if(c.started){
      c.started=false;
      options.onBracket();
    }
    clearInterval(clock);
    el("wait").hidden=true;
    el("board").hidden=false;
    if(!ui.open)ui.showModal();
    el("key").textContent="Код "+t.code;
    el("progress").textContent=stages[t.arena]+"  ·  "+t.players.length+" / "+t.size;
    el("link").textContent=t.players[me].name+" · "+Fight.names[options.pick];
    const tree=el("tree"),result=el("result");
    tree.replaceChildren();
    function player(row,index,score,winner){
      const p=t.players[index];
      const line=item(row,"div",p?p.name:"—");
      if(index===me)line.classList.add("mine");
      if(winner)line.classList.add("won");
      if(p)line.title=Fight.names[p.id];
      item(line,"b",score??(p?Fight.names[p.id]:""));
    }
    if(!t.rounds.length){
      result.textContent="Регистрация · ждём ещё "+(t.size-t.players.length);
      const roster=item(tree,"section","");
      roster.className="cup-roster";
      t.players.forEach((_,j)=>player(roster,j));
      return;
    }
    const last=t.rounds.at(-1),match=last.find(m=>m.pair.includes(me));
    if(t.champion!==undefined){
      result.textContent=t.champion==null?"Турнир завершён":"🏆 Чемпион — "+t.players[t.champion].name;
    }else if(!match || match.finished && match.winner!==me)result.textContent="Выбыли · можно следить за сеткой";
    else if(match.finished)result.textContent="Победа! Ждём окончания остальных боёв";
    else{
      const rival=t.players[match.pair.find(j=>j!==me)];
      const until=Date.now()+1000*t.countdown;
      const show=()=>result.textContent=(rival&&!rival.left?"Соперник — "+rival.name:"Свободный проход")+" · старт через "+Math.max(0,Math.ceil((until-Date.now())/1000))+" с";
      show();clock=setInterval(show,250);
    }
    for(let n=t.size/2,r=0;n>=1;n/=2,r++){
      const column=item(tree,"section","");
      item(column,"h4",n===1?"Финал":n===2?"Полуфиналы":"1/"+n+" финала");
      const rows=item(column,"div","");
      for(let j=0;j<n;j++){
        const m=t.rounds[r]?.[j],row=item(rows,"article","");
        if(m?.playing&&!m.finished)row.className="fighting";
        for(let side=0;side<2;side++){
          const index=m?.pair[side]??t.rounds[r-1]?.[2*j+side]?.winner;
          const win=index!=null&&m?.winner===index;
          player(row,index,m?.forfeit?(win?"Тех.":"—"):m?.score?.[side]??(m?.playing?"●":""),win);
        }
      }
    }
  }

  function tab(key) {
    activeTab = key;
    for (const button of ui.querySelectorAll("[data-tab]"))
      button.setAttribute("aria-pressed", String(button.dataset.tab === key));
    for (const pane of ui.querySelectorAll("[data-view]")) pane.hidden = pane.dataset.view !== key;
    el("error").hidden = true;
    if (key === "list") refresh();
    if (key === "join") el("code").focus();
    if (key === "create") el("name").select();
  }
  function message(text) {
    el("error").textContent = text;
    el("error").hidden = !text;
  }
  function rowFor(room) {
    const row = document.createElement("div");
    row.className = "net-server";
    const cell = (value, tag = "span") => {
      const field = document.createElement(tag);
      field.textContent = value;
      row.append(field);
      return field;
    };
    const title = cell(room.name);
    const sub = document.createElement("small");
    sub.textContent = stages[room.arena] + (room.spectators ? " · Зрители " + room.spectators : "");
    title.append(sub);
    cell(room.players + " / " + room.maxPlayers);
    cell(status[room.status]).className = "net-" + room.status;
    cell(latency + " мс");
    const play = room.status === "waiting" && room.players < room.maxPlayers;
    const watch = room.status === "playing" && room.spectators < room.maxSpectators;
    const button = cell(play ? "Войти" : watch ? "Смотреть" :
      room.status === "finished" ? "Закрыта" : "Нет мест", "button");
    button.disabled = !play && !watch;
    if (play) button.className = "net-go";
    button.onclick = () => connect({ mode: play ? "play" : "watch", code: room.code });
    return row;
  }
  function render() {
    const search = el("search").value.trim().toLowerCase();
    const filtered = servers.filter(r => r.name.toLowerCase().includes(search) &&
      (!el("free").checked || (r.status === "waiting" && r.players < r.maxPlayers)));
    const list = el("rooms");
    const y = list.scrollTop, focus = document.activeElement?.closest(".net-server")?.dataset.code;
    list.replaceChildren();
    for (const room of filtered) {
      const row = rowFor(room);
      row.dataset.code = room.code;
      list.append(row);
      if (focus === room.code) row.querySelector("button").focus({ preventScroll: true });
    }
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.textContent = !available ? (pending ? "Запрашиваем список…" : "Список недоступен") :
        servers.length ? "Нет комнат с такими условиями." : "Открытых комнат пока нет. Создай первую!";
      list.append(empty);
    }
    list.scrollTop = y;
    el("total").textContent = "Комнат " + filtered.length + " из " + servers.length;
  }

  async function refresh() {
    if (pending || !ui.open || connection) return;
    const request = pending = new AbortController();
    const timeout = setTimeout(() => request.abort(), 5200);
    const start = performance.now();
    el("refresh").disabled = true;
    try {
      const res = await fetch(options.tournament?"/cups":"/rooms", { signal: request.signal, cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if(options.tournament && request===pending && Array.isArray(data)){
        available=true;el("link").textContent="По локальной сети";
        listings(data);return;
      }
      if (request !== pending || !Array.isArray(data.rooms)) throw new Error();
      available = true;
      servers = data.rooms;
      latency = Math.max(1, Math.round(performance.now() - start));
      el("link").textContent = "В сети · " + latency + " мс";
      el("count").textContent = "В поиске · " + data.queue;
    } catch {
      if (request !== pending) return;
      available = false;
      servers = [];
      el("link").textContent = "Нет связи с сервером";
      el("count").textContent = "Проверь запуск node server.js";
    } finally {
      clearTimeout(timeout);
      if (request === pending) {
        pending = null;
        el("link").classList.toggle("net-bad", !available);
        el("refresh").disabled = false;
        render();
      }
    }
  }
  function stopPolling() {
    clearInterval(poll);
    pending?.abort();
    pending = null;
  }
  function beginPolling() {
    refresh();
    poll = setInterval(refresh, 3000);
  }
  function post(c, path) {
    return fetch(path, { method: "POST", headers: { "X-Player": c.token }, keepalive: true });
  }
  function disconnect(c) {
    if (connection !== c) return;
    connection = null;
    clearTimeout(c.watchdog);
    clearInterval(clock);
    c.stream.close();
    if (c.token) post(c, "/leave").catch(() => {});
  }
  function cancel(reason) {
    if (connection) disconnect(connection);
    el("home").hidden = false;
    el("wait").hidden = true;
    message(typeof reason === "string" ? reason : "");
    if(options.tournament)el("nick").focus();
    else ui.querySelector('[data-tab="' + activeTab + '"]').focus();
    beginPolling();
  }
  function close() {
    if (connection) disconnect(connection);
    stopPolling();
    ui.close();
  }
  function connect(params) {
    if (connection) return;
    if(params.mode!=="watch"){
      if(!el("nick").reportValidity())return;
      params.nick=el("nick").value.trim();
      try{localStorage.setItem("gida.nick",params.nick);}catch{}
    }
    stopPolling();
    el("home").hidden = true;
    el("wait").hidden = false;
    el("invite").hidden = true;
    el("label").textContent = Fight.names[options.pick];
    el("waiting").textContent = "Подключаемся…";
    el("note").textContent = "";
    el("time").textContent = "00:00";
    el("cancel").textContent = params.mode === "queue" ? "Отменить поиск" : "Отменить";
    el("cancel").focus();
    const since = performance.now();
    clock = setInterval(() => {
      const t = Math.floor((performance.now() - since) / 1000);
      el("time").textContent = [Math.floor(t / 60), t % 60].map(n => String(n).padStart(2, "0")).join(":");
    }, 500);
    const args = new URLSearchParams({ ...params, id: options.pick, arena: options.arena, peer: playerId() });
    const stream = new EventSource("/stream?" + args);
    const c = connection = { stream, started: false };
    const fail = reason => {
      if (connection !== c) return;
      if (!c.started && el("board").hidden) return cancel(reason);
      ui.close();
      disconnect(c);
      options.onError(reason);
    };
    // Never auto-rejoin after a dropped stream: the server closes the old match.
    stream.onerror = () => fail("Связь с сервером потеряна. Проверь подключение и повтори вход.");
    const arm = (ms, reason) => {
      clearTimeout(c.watchdog);
      c.watchdog = setTimeout(() => fail(reason), ms);
    };
    arm(10000, "Сервер не отвечает. Проверь адрес подключения.");
    stream.onmessage = event => {
      if (connection !== c) return;
      const msg = JSON.parse(event.data);
      if (msg.error) return fail(msg.error);
      if (msg.ping) post(c, "/alive").catch(() => {});
      if (msg.ping || msg.token) arm(30000, "Связь с сервером потеряна.");
      if (msg.token) c.token = msg.token;
      if(msg.names)c.names=msg.names;
      if(msg.cup)return bracket(c,msg.cup,msg.me);
      if (msg.queued) {
        el("waiting").textContent = "Ищем соперника";
        el("note").textContent = "Игроков в поиске · " + msg.queue;
      }
      if (msg.code) {
        c.code = msg.code;
        c.seat = msg.seat;c.names=msg.names;
        if (!msg.seat && params.mode === "create") {
          el("waiting").textContent = "Ждём соперника";
          el("label").textContent = msg.name;
          el("invite").hidden = false;
          el("number").textContent = msg.code;
          el("copy").textContent = "Скопировать код";
          el("note").textContent = "Другу нужен этот код и тот же сервер игры. В локальной сети используй адрес LAN из консоли.";
          el("cancel").textContent = "Закрыть комнату";
        }
      }
      if (!msg.game) return;
      if (c.started) return options.onGame(msg.game);
      c.started = true;
      clearInterval(clock);
      ui.close();
      options.onMatch({ online: { close: () => disconnect(c), cup:options.tournament, names:c.names },
        seat: c.seat, token: c.token, code: c.code, game: msg.game });
    };
  }
  function open(config) {
    if (ui.open || connection) return;
    if (location.protocol === "file:")
      return config.onError("Для игры по сети запусти node server.js и открой http://localhost:3000.");
    options = config;
    if (!ui.isConnected) init();
    ui.dataset.arena = config.arena;
    ui.classList.toggle("cup-mode",!!config.tournament);
    el("title").textContent=config.tournament?"◆ ТУРНИР":"/// СЕТЕВОЙ БОЙ";
    ui.querySelector(".net-tabs").hidden=!!config.tournament;
    el("board").hidden=true;
    if(!el("nick").value){
      el("nick").value="Игрок-"+playerId().slice(0,5);
      try{el("nick").value=localStorage.getItem("gida.nick")||el("nick").value;}catch{}
    }
    el("choice").textContent=Fight.names[config.pick]+" · "+stages[config.arena];
    el("pin").value="";
    el("fighter").textContent = Fight.names[config.pick];
    el("name").placeholder = "Арена " + Fight.names[config.pick];
    el("arena").textContent = Fight.names[config.pick] + " · " + stages[config.arena];
    el("home").hidden = false;
    el("wait").hidden = true;
    el("link").textContent = "Подключение…";
    ui.showModal();
    tab(config.tournament?"cup":config.initial || "quick");
    if(config.tournament)el("nick").focus();
    beginPolling();
  }
  window.addEventListener("pagehide", () => {
    if (connection?.started) {
      disconnect(connection);
      options.onError("Сеанс завершён.");
    } else if (ui.open) close();
  });
  return { open, get active() { return ui.open; } };
})();
