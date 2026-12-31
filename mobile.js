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
    '<div id="strike">'+[[1024,"ЗАХВАТ"],[2048,"СПЕЦ"],[4096,"УЛЬТА"],[16,"РУКА"],[32,"СИЛА"],[64,"НОГА"],[128,"ЛОУ"]].map(a=>action(...a)).join("")+'</div>'+
    action(8192,"F")+'<button id="padPause">Ⅱ</button>';
  const stick=$("#stick");
  function release(){
    held.clear();stick.style.setProperty("--dx","0px");stick.style.setProperty("--dy","0px");
    for(const button of pad.querySelectorAll(".pressed"))button.classList.remove("pressed");
    if(touch){keys[0]=taps[0]=0;send();}
  }
  function pointer(e){
    const target=e.target.closest("[data-mask],#stick");
    if(!target)return;
    e.preventDefault();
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
    pad.hidden=!!(g.done||popup.open||paused);
    const icon=online?.direct?"×":online&&seat===2?"↩":"II";
    if($("#padPause").textContent!==icon)$("#padPause").textContent=icon;
    pad.classList.toggle("watching",!!online&&seat===2);
    pad.querySelector('[data-mask="8192"]').hidden=g.ids[online?seat:0]!==11;
  }
  function hide(){pad.hidden=true;release();}
  if(touch){
    document.body.classList.add("handheld");
    window.addEventListener("blur",release);
    $("#guide").querySelector("h2").insertAdjacentHTML("afterend","<p>Стик слева — движение, вверх — прыжок, вниз — присед. Можно одновременно держать направление и бить. Рука / Сила / Нога / Лоу соответствуют ← ↑ → ↓. Спец — E, ульта — R, захват — Q. Для альтернативной ульты держи стик вниз.</p>");
  }
  function stop(){
    waiting=false;hosting=false;local=remote=edges=0;native?.stop();
  }
  function dismiss(){stop();panel.close();}
  function connect(type){
    if(waiting)return;
    route=type;selected=pick;
    panel.innerHTML='<button id="wifiClose">×</button><h2></h2><p id="wifiInfo"></p><div id="wifiForm"></div><p role="status" id="wifiStatus"></p>';
    $("#wifiClose").onclick=dismiss;panel.oncancel=stop;
    const direct=type==="phones";
    panel.querySelector("h2").textContent=direct?"ДВА ТЕЛЕФОНА":"СЕРВЕР WI-FI";
    $("#wifiInfo").textContent=direct?Fight.names[selected]+"  •  "+arenaNames[arena]+"  /  Общий Wi-Fi или точка доступа. Арену выбирает ведущий.":"Запусти node server.js на компьютере и введи его LAN-адрес. Игра откроется в браузере.";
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
      dial("",pin);
    };
    $("#dial").onclick=()=>{
      const host=$("#hostIP").value.trim(),value=$("#hostCode").value.trim();
      if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||!/^\d+$/.test(value)||direct&&value.length!==6)return status("Проверь IP и "+(direct?"шестизначный код":"порт"));
      if(direct)return dial(host,Number(value));
      if(!native.browser(host,Number(value),route))return status("Нужен локальный IPv4 и порт от 1 до 65535");
      localStorage.setItem("pcIP",host);localStorage.setItem("pcPort",value);dismiss();
    };
    if(!panel.open)panel.showModal();
  }
  function status(text){$("#wifiStatus").textContent=text;}
  function dial(host,pin){
    waiting=true;$("#wifiForm").hidden=true;status("Подключение…");
    native.start(host,pin,selected,arena,Fight.names.length);
  }
  function listening(){status("Ждём второй телефон • 2 минуты");}
  function begin(i,other,stage,seed){
    if(!waiting)return;
    waiting=false;panel.close();hosting=i===0;seat=i;code="Wi-Fi";
    online={direct:true,close:stop};keys=[0,0];taps=[0,0];local=remote=edges=0;
    FXAudio.reset();Music.rematch();lastFx=null;seenEgg.fill(-1);
    started=paused=false;menu.hidden=true;$("#stage").dataset.arena=stage;
    g=Fight.create(i?other:selected,i?selected:other,stage,0,seed>>>0);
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
    if(online?.direct)reset();else if(waiting)dismiss();else if(g&&!online&&!popup.open)pause();
  }
  function back(){
    if(panel.open)dismiss();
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
  }else if(["#cup","#lan","#leaders"].includes(location.hash)){
    const page=location.hash;
    const ready=setInterval(()=>{
      if($("#start").disabled)return;
      clearInterval(ready);
      if(page==="#lan")tabs[2].click();else $(page).click();
    },200);
  }
  return {touch,controls,hide,begin,receive,send:sendEdge,tick,lost,back,listening,suspend,connect,get busy(){return panel.open;}};
})();
