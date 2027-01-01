// The APK and the LAN browser use the same bit layout as the keyboard.
window.Mobile=(()=>{
  const native=window.Gida;
  const touch=!!native||navigator.maxTouchPoints>0||matchMedia("(pointer:coarse)").matches;
  const panel=document.createElement("dialog"),pad=document.createElement("section");
  pad.id="touchPad";pad.hidden=true;panel.id="wifi";
  $("#stage").append(pad,panel);
  const held=new Map();
  let hosting=false,remote=0,edges=0,local=0,waiting=false,route,selected;
  const action=(bit,title)=>'<button data-mask="'+bit+'">'+title+'</button>';
  pad.innerHTML='<div id="stick"><span>▲</span><span>◀</span><span>▶</span><span>▼</span><i></i></div>'+
    '<div id="guards">'+action(512,"БЕГ")+action(256,"БЛОК")+'</div>'+
    '<div id="strike">'+[[2048,"СПЕЦ"],[4096,"УЛЬТА"],[16,"РУКА"],[32,"СИЛА"],[64,"НОГА"],[128,"ЛОУ"]].map(a=>action(...a)).join("")+'</div>'+
    action(8192,"F")+'<button id="padPause" aria-label="Пауза и выход в меню"><svg viewBox="0 0 32 32"><path d="M8 6h6v20H8zm10 0h6v20h-6z"/></svg></button>';
  const stick=$("#stick");
  // Centres are fractional viewport coordinates. Diameters are scaled from
  // the short side so switching aspect ratios doesn't squash the controls.
  const layoutKey="gida.pad.v2";
  const defaults={
    stick:[.122,.755,136,51],512:[.947,.405,54,70],256:[.249,.91,55,72],
    2048:[.06,.146,66,85],4096:[.94,.146,66,85],
    16:[.952,.754,62,69],32:[.895,.58,54,67],64:[.88,.907,60,69],
    128:[.82,.746,51,62],8192:[.175,.42,48,60]
  };
  const names={stick:"Стик",512:"Бег",256:"Блок",2048:"Спецприём",4096:"Ульта",16:"Рука",32:"Сильный",64:"Нога",128:"Лоу-кик",8192:"Перекур"};
  const fist="M5 22V10Q5 6 9 8V5Q10 2 14 5Q17 1 20 5Q25 3 25 9V15L20 24V28H9V24ZM10 8V13M15 5V12M20 5V12M5 14L14 12L17 16L11 19";
  const foot="M5 4H15L16 14L27 19Q31 20 28 25H8L4 22L7 14ZM6 14H16M5 22H28";
  const paths={16:fist,32:fist,64:foot,128:foot,256:"M16 3L28 8L26 19L16 29L6 19L4 8ZM16 8V23",
    2048:"M18 2L5 18H14L12 30L27 12H18L22 2Z",4096:"M16 2L20 12L30 15L20 20L16 30L12 20L2 15L12 12Z",
    512:"M3 6L14 16L3 26M15 6L26 16L15 26",8192:"M3 19H28V24H3ZM7 15Q0 10 8 4"};
  const copy=o=>JSON.parse(JSON.stringify(o));
  let layout=copy(defaults),draft,focusKey="stick",drag;
  try{
    const saved=JSON.parse(localStorage.getItem(layoutKey));
    for(const id of Object.keys(defaults))if(saved?.[id]?.length===4&&saved[id].every(Number.isFinite))layout[id]=saved[id];
    if(saved?.[1024] && layout[512][0]===.09 && layout[512][1]===.425)
      layout[512].splice(0,2,...defaults[512].slice(0,2));
  }catch{}
  const elements={stick};
  const editor=document.createElement("section");
  editor.id="padEditor";editor.hidden=true;
  if(touch){
    document.body.append(editor,pad);
    editor.innerHTML='<div id="tools"><select aria-label="Кнопка" id="part"></select><label>Размер <output></output><input id="diam" type="range" min="38" max="105"></label><label>Непрозрачность <output></output><input id="alpha" type="range" min="15" max="100"></label><div><button id="padReset">Сброс</button><button id="padCancel">Отмена</button><button id="padSave">Готово</button></div><small>Перетащи кнопку или стик</small></div>';
    for(const b of pad.querySelectorAll("[data-mask]")){
      const id=b.dataset.mask;elements[id]=b;
      b.setAttribute("aria-label",names[id]);
      b.innerHTML='<svg viewBox="0 0 32 32"><path d="'+paths[id]+'"/></svg><b>'+names[id]+'</b>';
    }
    for(const [id,name] of Object.entries(names))$("#part").add(new Option(name,id));
    $("#part").onchange=e=>focus(e.target.value);
    $("#diam").oninput=$("#alpha").oninput=()=>{
      draft[focusKey][2]=+$("#diam").value;draft[focusKey][3]=+$("#alpha").value;
      place();readouts();
    };
    $("#padReset").onclick=()=>{draft=copy(defaults);focus(focusKey);};
    $("#padCancel").onclick=()=>finish(false);
    $("#padSave").onclick=()=>finish(true);
    $("#help").insertAdjacentHTML("beforebegin",'<button id="layout">РАСКЛАДКА</button>');
    $("#layout").onclick=edit;
    $("#guide").querySelector("h2").insertAdjacentHTML("afterend",'<button id="guideLayout">Настроить кнопки</button>');
    $("#guideLayout").onclick=()=>{guide.close();edit();};
    $("#help").textContent="ПОМОЩЬ";
    $("#choose").textContent="СТОРОНА";
    $("#arenas small").lastChild.textContent="";
    addEventListener("resize",place);
    place();
  }
  function place(){
    const w=pad.clientWidth||innerWidth,h=pad.clientHeight||innerHeight;
    const scale=Math.min(w/810,h/390);
    for(const [id,[x,y,size,opacity]] of Object.entries(draft||layout)){
      const style=elements[id].style;
      const d=Math.min(h*.48,Math.max(size!==defaults[id][2]?36:48,size*scale));
      style.width=style.height=d+"px";
      style.left=Math.max(d/2+5,Math.min(w-d/2-5,w*x))+"px";
      style.top=Math.max(d/2+5,Math.min(h-d/2-5,h*y))+"px";
      style.opacity=opacity/100;
    }
  }
  function readouts(){
    $("#diam").previousElementSibling.value=$("#diam").value;
    $("#alpha").previousElementSibling.value=$("#alpha").value+"%";
  }
  function focus(id){
    focusKey=id;$("#part").value=id;
    for(const key in elements)elements[key].classList.toggle("chosen",key===id);
    $("#diam").min=id==="stick"?85:38;$("#diam").max=id==="stick"?190:105;
    $("#diam").value=draft[id][2];$("#alpha").value=draft[id][3];
    readouts();place();
  }
  function edit(){
    for(const id of [2048,4096]){elements[id].lastChild.textContent=names[id];elements[id].classList.remove("lit");}
    release();draft=copy(layout);editor.hidden=pad.hidden=false;
    pad.classList.add("editing");pad.classList.remove("watching");elements[8192].hidden=elements[4096].hidden=false;
    focus("stick");
  }
  function finish(save){
    if(save){
      layout=draft;
      try{localStorage.setItem(layoutKey,JSON.stringify(layout));}catch{dialog("ПАМЯТЬ","Раскладка сохранена только на этот сеанс.");}
    }
    editor.classList.remove("dragging");drag=draft=null;pad.classList.remove("editing");editor.hidden=pad.hidden=true;place();
  }
  function moveControl(e,target){
    if(e.type==="pointerdown"){
      if(drag)return;
      focus(target.dataset.mask||"stick");target.setPointerCapture(e.pointerId);
      const r=target.getBoundingClientRect();
      editor.classList.add("dragging");drag={id:e.pointerId,x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
    }else if(drag?.id===e.pointerId){
      if(e.type!=="pointermove"){editor.classList.remove("dragging");drag=null;return;}
      const r=pad.getBoundingClientRect(),pos=draft[focusKey];
      pos[0]=(e.clientX-r.left-drag.x)/r.width;
      pos[1]=(e.clientY-r.top-drag.y)/r.height;
      place();
    }
  }
  function release(){
    held.clear();stick.style.setProperty("--dx","0px");stick.style.setProperty("--dy","0px");
    for(const button of pad.querySelectorAll(".pressed"))button.classList.remove("pressed");
    if(touch){keys[0]=taps[0]=0;send();}
  }
  function pointer(e){
    const target=e.target.closest("[data-mask],#stick");
    if(!target)return;
    e.preventDefault();
    if(draft)return moveControl(e,target);
    if(e.type==="pointerdown")target.setPointerCapture(e.pointerId);
    else if(!held.has(e.pointerId))return;
    if(e.type==="pointerup"||e.type==="pointercancel"||e.type==="lostpointercapture"){
      held.delete(e.pointerId);
      if(target===stick){stick.style.setProperty("--dx","0px");stick.style.setProperty("--dy","0px");}
    }else if(target===stick){
      const r=stick.getBoundingClientRect(),dx=(e.clientX-r.left)/r.width-.5,dy=(e.clientY-r.top)/r.height-.5;
      const scale=1/Math.max(1,Math.hypot(dx,dy)/.34);
      stick.style.setProperty("--dx",dx*r.width*scale+"px");stick.style.setProperty("--dy",dy*r.height*scale+"px");
      held.set(e.pointerId,(dx<-.14?1:dx>.14?2:0)|(dy<-.21?4:dy>.2?8:0));
    }else held.set(e.pointerId,Number(target.dataset.mask));
    let mask=0;for(const value of held.values())mask|=value;
    if((mask&272)===272)mask=(mask&~272)|1024;
    if(mask===keys[0])return;
    if(!online)taps[0]|=mask&~keys[0];
    keys[0]=mask;
    for(const b of pad.querySelectorAll("[data-mask]"))b.classList.toggle("pressed",!!(mask&Number(b.dataset.mask)));
    send();
  }
  for(const name of ["pointerdown","pointermove","lostpointercapture","pointerup","pointercancel"])pad.addEventListener(name,pointer);
  pad.oncontextmenu=e=>e.preventDefault();
  $("#padPause").onclick=()=>{release();pause();};
  function controls(){
    if(!touch)return;
    const hidden=!!(g.intro>Balance.stats.introTicks||g.finish||g.done||popup.open||paused);
    if(pad.hidden!==hidden){pad.hidden=hidden;if(!hidden)place();else if(g.finish)release();}
    const p=g.players[online?seat:0];
    if(p){
      const cd=g.dizzy?"Спец":p.cooldown?Math.ceil(p.cooldown/Fight.hz)+" с":"Спец";
      elements[4096].hidden=p.id===7;
      const ult=Fight.ready(p)?"Ульта":Math.floor(100*p.meter/Balance.meter.limit)+"%";
      for(const [id,value,ready] of [[2048,cd,!p.cooldown&&p.energy>=Fight.cost(p)[0]],[4096,ult,Fight.ready(p)]]){
        const b=elements[id],title=b.lastChild;
        if(title.textContent!==value)title.textContent=value;
        b.classList.toggle("lit",ready);
      }
    }
    pad.classList.toggle("watching",!!online&&seat===2);
    pad.querySelector('[data-mask="8192"]').hidden=g.ids[online?seat:0]!==11;
  }
  function hide(){pad.hidden=true;release();}
  if(touch){
    document.body.classList.add("handheld");
    window.addEventListener("blur",release);
    $("#guide").querySelector("h2").insertAdjacentHTML("afterend","<p>Вниз + «Сильный» — апперкот, вниз + «Лоу-кик» — подсечка. Стик слева — движение, вверх — прыжок, вниз — присед. Можно одновременно держать направление и бить. Рука / Сила / Нога / Лоу соответствуют ← ↑ → ↓. Спец — E, ульта — R, захват — блок + «Рука» (Q). Для альтернативной ульты держи стик вниз.</p>");
  }
  function stop(){
    waiting=false;hosting=false;local=remote=edges=0;native?.stop();
  }
  function dismiss(){stop();panel.close();}
  const nearby=new Map();
  function found(json){
    if(waiting||!panel.open)return;
    const r=JSON.parse(json),phone=r.type==="phones";
    if(!["phones","cup","lan","server"].includes(r.type)||(!phone&&!(r.port>0&&r.port<=65535)))return;
    if(route==="leaders"&&r.type!=="server")return;
    const key=[r.ip,r.port,r.type,r.name,r.arena,r.code].join("|");
    if(nearby.has(key)){nearby.get(key).at=Date.now();return;}
    if(nearby.size>=60)return;
    const b=document.createElement("button");
    const type={phones:"БОЙ",cup:"ТУРНИР",lan:"КОМНАТА",server:"ПК"}[r.type];
    b.textContent=type+"  ·  "+r.name.slice(0,48)+(arenaNames[r.arena]?"  /  "+arenaNames[r.arena]:"");
    b.onclick=()=>{
      if(phone){
        if(route!=="phones")connect("phones");
        $("#hostIP").value=r.ip;$("#hostCode").focus();
        status("Введи код ведущего • "+r.name);
      }else if(native.browser(r.ip,r.port,r.type==="server"?(route==="phones"?"lan":route):r.type+(/^[0-9]{6}$/.test(r.code)?":"+r.code:"")))dismiss();
    };
    nearby.set(key,{b,at:Date.now()});$("#nearby").append(b);
  }
  setInterval(()=>{
    for(const [key,r] of nearby)if(Date.now()-r.at>6500){r.b.remove();nearby.delete(key);}
  },1500);
  function connect(type){
    if(waiting)return;
    route=type;selected=pick;
    panel.innerHTML='<button id="wifiClose">×</button><h2></h2><p id="wifiInfo"></p><div id="wifiForm"></div><p role="status" id="wifiStatus"></p>';
    $("#wifiClose").onclick=dismiss;panel.oncancel=stop;
    const direct=type==="phones";
    panel.querySelector("h2").textContent=direct?"ДВА ТЕЛЕФОНА":"СЕРВЕР WI-FI";
    $("#wifiInfo").textContent=direct?Fight.names[selected]+"  •  "+arenaNames[arena]+"  /  Общий Wi-Fi или точка доступа. По одной арене с каждого телефона. Шанс 50/50.":"Выбери сервер или турнир из списка. Игра откроется в браузере. Если список пуст, запусти node server.js на ПК.";
    $("#wifiForm").innerHTML=(direct?'<button id="hostPhone">СОЗДАТЬ БОЙ</button>':'')+
      '<input id="hostIP" placeholder="192.168.1.12" aria-label="IPv4" inputmode="decimal">'+
      '<input id="hostCode" inputmode="numeric" maxlength="'+(direct?6:5)+'" placeholder="'+(direct?'Код':'Порт')+'">'+
      '<button id="dial">'+(direct?"ВОЙТИ":"ОТКРЫТЬ")+'</button>';
    if(!direct){
      $("#hostIP").value=localStorage.getItem("pcIP")||"";
      $("#hostCode").value=localStorage.getItem("pcPort")||"3000";
    }else $("#hostPhone").onclick=()=>{
      const pin=100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000;
      $("#wifiInfo").textContent="Адрес  "+(native.ips()||"включи Wi-Fi")+"     •     Код  "+pin;
      const title=$("#roomTitle").value.trim()||Fight.names[selected];
      localStorage.setItem("room13",title);native.room(title);
      dial("",pin);
    };
    $("#dial").onclick=()=>{
      const host=$("#hostIP").value.trim(),value=$("#hostCode").value.trim();
      if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||!/^\d+$/.test(value)||direct&&value.length!==6)return status("Проверь IP и "+(direct?"шестизначный код":"порт"));
      if(direct)return dial(host,Number(value));
      if(!native.browser(host,Number(value),route))return status("Нужен локальный IPv4 и порт от 1 до 65535");
      localStorage.setItem("pcIP",host);localStorage.setItem("pcPort",value);dismiss();
    };
    nearby.clear();
    $("#wifiForm").insertAdjacentHTML("afterbegin",'<div id="nearby"><strong>ПОИСК В WI-FI…</strong></div>'+(direct?'<input id="roomTitle" maxlength="24" placeholder="Имя ведущего или комнаты">':''));
    if(direct)$("#roomTitle").value=localStorage.getItem("room13")||localStorage.getItem("gida.nick")||Fight.names[selected];
    if(!panel.open)panel.showModal();
    native.search?.();
  }
  function status(text){$("#wifiStatus").textContent=text;}
  function dial(host,pin){
    waiting=true;$("#wifiForm").hidden=true;status("Подключение…");
    native.start(host,pin,selected,arena,Fight.names.length);
  }
  function listening(){status("Ждём второй телефон • 2 минуты");}
  function begin(i,other,stage,seed,proposal){
    if(!waiting)return;
    waiting=false;panel.close();hosting=i===0;seat=i;code="Wi-Fi";
    online={direct:true,close:stop};keys=[0,0];taps=[0,0];local=remote=edges=0;
    FXAudio.reset();Music.rematch();lastFx=null;seenEgg.fill(-1);
    started=paused=false;menu.hidden=true;$("#stage").dataset.arena=stage;
    g=Fight.create(i?other:selected,i?selected:other,stage,0,seed>>>0);
    if(Number.isInteger(proposal))g.votes=i?[proposal,arena]:[arena,proposal];
  }
  function receive(n){
    if(!online?.direct||g.done)return;
    if(hosting){edges|=n&~remote;remote=n;}
    else Fight.step(g,[n&16383,n>>>14]);
  }
  function sendEdge(){
    if(hosting)local|=keys[0];else native.send(keys[0]);
  }
  function tick(){
    if(!hosting||g.done)return;
    const a=keys[0]|local,b=remote|edges;
    local=edges=0;
    Fight.step(g,[a,b]);native.send(a|(b<<14));
  }
  function lost(){
    if(online?.direct){
      if(g.done)return;
      reset();dialog("СВЯЗЬ ПРЕРВАНА","Второй телефон вышел или потерял соединение.");
    }else if(waiting){
      const type=route;stop();connect(type);status("Нет связи. Проверь адрес, код и общую сеть. Создай бой заново.");
    }
  }
  function suspend(){
    release();
    if(online?.direct)reset();else if(panel.open)dismiss();else if(g&&!online&&!popup.open)pause();
  }
  function back(){
    if(draft)finish(false);
    else if(panel.open)dismiss();
    else if(popup.open)$("#resume").hidden?reset():$("#resume").click();
    else if(picker.open)$("#arenaCancel").click();
    else if(guide.open)guide.close();
    else if(g)pause();
    else return false;
    return true;
  }
  if(native){
    tabs[1].textContent="2 ТЕЛЕФОНА";tabs[2].textContent="WI-FI • ПК";
    $("#full").hidden=true;
    $("#home").onclick=()=>{if(g)pause();};
  }else if(/^#((cup|lan)(:[0-9]{6})?|leaders)$/.test(location.hash)){
    const page=location.hash.split(":")[0];
    const ready=setInterval(()=>{
      if($("#start").disabled)return;
      clearInterval(ready);
      if(page==="#lan")network();else $(page).click();
    },200);
  }
  return {found,touch,controls,hide,begin,receive,send:sendEdge,tick,lost,back,listening,suspend,connect,get busy(){return panel.open||!!draft;}};
})();
