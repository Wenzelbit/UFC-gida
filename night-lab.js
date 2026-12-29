// Client preferences and local practice do not enter Fight snapshots.
const NightLab=(()=>{
  let dummy=0,held=false,one=false,capture=false,repeat=[],position=0,inputLog=[],debug=false,turn=false;
  const modes=["СТОИТ","БЛОК","БЛОК ПОСЛЕ УДАРА","ПРЫЖКИ","ПОВТОР","НИЗКИЙ БЛОК","ОТВЕТ РУКОЙ","РАЗРЫВ","ЧЕРЕДУЕТ","ПРЫЖОК ПОСЛЕ"];
  const config={seed:7058,hp0:100,hp1:100,energy:100,meter:100,d:96,spot:0,side:0,chaos:0,buff:0};
  const slots=[[],[],[]],tracks=[[],[]],ids=["Влево","Вправо","Прыжок","Присед","Быстрый","Сильный","Нога","Лоу","Блок","Бег","Захват","Особый","Ульта","Перекур","Первый","Второй"];
  let slot=0,loop=0,drill=-1,original,attempt=[],fault=-1,insight="",playing=null;
  function bind(maps){
    const base=maps.map(a=>a.slice()),box=document.querySelector("#rebind"),hint=document.querySelector("#conflict");
    const save=()=>{try{localStorage.setItem("gida-keys",JSON.stringify(maps))}catch{}};
    try{
      const data=JSON.parse(localStorage.getItem("gida-keys"));
      if(data?.length===2 && data.every(a=>a.length===base[0].length)&&new Set(data.flat()).size===base.flat().length)
        maps.splice(0,2,...data);
    }catch{}
    function paint(){
      box.replaceChildren();
      ids.slice(0,maps[0].length).forEach((name,n)=>maps.forEach((map,i)=>{
        const b=document.createElement("button");
        b.textContent="P"+(i+1)+"  "+name+" · "+map[n].replace("Key","").replace("Numpad","N");
        b.onclick=()=>{b.textContent="Нажми клавишу";b.onkeydown=e=>{
          e.preventDefault();e.stopPropagation();
          if(e.code==="Escape")return paint();
          if(maps.flat().includes(e.code)||/^(Key[TPYBHVUMGN]|Digit[123]|Period|BracketLeft|BracketRight|Enter|Tab)$/.test(e.code)){
            hint.textContent="Клавиша занята игроком или тренировкой";return;
          }
          hint.textContent="";map[n]=e.code;save();paint();
        }};
        box.append(b);
      }));
    }
    document.querySelector("#defaults").onclick=()=>{maps.splice(0,2,...base.map(a=>a.slice()));hint.textContent="";save();paint();};
    paint();recent();
    for(const [k,name,values,max] of [
      ["seed","Seed",null,4294967295],["d","Дистанция",null,Balance.stats.right-Balance.stats.left],
      ["hp0","HP игрока",null,100],["hp1","HP манекена",null,100],["energy","Стамина",null,100],["meter","Заряд",null,100],
      ["spot","Позиция",["Центр","Левая стена","Правая стена","После перескока","В зоне лужи"]],
      ["side","Сторона",["Слева","Справа"]],["chaos","Предмет Козлова",["По seed",...Balance.chaos.map(a=>a.name)]],
      ["buff","Усиление P1",["Нет","Мастер","Урон ×2","Бесконечная энергия","Скорость","Вампиризм","Невидимость","Кадило"]]
    ]){
      const label=document.createElement("label"),el=document.createElement(values?"select":"input");
      if(values)values.forEach((v,i)=>el.add(new Option(v,i)));
      else{el.type="number";el.min=k==="d"?Balance.stats.spacing:k.startsWith("hp")?1:0;el.max=max;}
      el.value=config[k];el.onchange=()=>{config[k]=Math.max(+el.min||0,Math.min(max??values.length-1,Math.floor(+el.value)));el.value=config[k]};
      label.append(name,el);document.querySelector("#setupLab").append(label);
    }
  }
  function recent(){
    const b=document.querySelector("#recentPair");
    try{
      const data=JSON.parse(localStorage.getItem("gida-lab"));
      if(!Array.isArray(data)||data.length!==3||!data.every(Number.isInteger))return;
      const [a,z,map]=data;
      if(!Fight.names[a]||!Fight.names[z]||!arenaNames[map])return;
      b.textContent="Повторить · "+Fight.names[a]+" / "+Fight.names[z]+" · "+arenaNames[map];
      b.disabled=false;
      b.onclick=()=>{
        if(online||g&&!g.training)return;
        guide.close();pick=a;opponent=z;arena=map;side=0;update();start(true);
      };
    }catch{}
  }
  function setup(game){
    const [p,q]=game.players,{spot,d,side,buff,seed,chaos}=config;
    game.seed=seed;game.forceChaos=chaos-1;
    const left=Balance.stats.left,right=Balance.stats.right;
    p.x=spot===1?left:spot===2?right-d:Math.max(left,Math.min(300,right-d));
    q.x=p.x+d;
    if(!!side!==(spot===3)){[p.x,q.x]=[q.x,p.x];p.dir=-1;q.dir=1;}
    game.players.forEach((a,i)=>{a.energy=config.energy;a.hp=config["hp"+i];if(a.id!==7)a.meter=config.meter});
    if(spot===4)game.shots.push({owner:0,x:q.x,y:5,born:0,life:Balance.duration.puddle,kind:"puddle",mode:"pool",radius:95,damage:1.5,stun:0});
    if(buff===1 && p.id===5){p.effects.demon=Balance.duration.demon;p.demonUsed=true;}
    if(buff>=2 && buff<7){p.buff=["power","energy","speed","vampire","ghost"][buff-2];p.buffTime=5*Fight.hz;}
    if(buff===7)p.censer=true;
    original=structuredClone(game);attempt=[];fault=-1;insight="";drill=-1;playing=null;
    tracks.forEach(row=>row.length=0);
    try{localStorage.setItem("gida-lab",JSON.stringify([...game.ids,game.arena]));recent()}catch{}
  }
  function analyze(game){
    const [p,q]=game.players;
    for(const [i,a] of game.players.entries()){
      const m=a.attack&&Balance.motion(a.attack);
      tracks[i].push(game.freeze?0:a.guard?1:a.stun?2:!m?3:a.age<m.start?4:a.age<=m.last?5:6);
      if(tracks[i].length>108)tracks[i].shift();
    }
    if(!game.end && q.stun===0 && p.series)turn=true;
    const trace=p.trace;
    if(trace?.tick===game.tick && trace.reason && !["В буфере","Простая серия"].includes(trace.reason)){
      insight=trace.name+"   "+trace.reason;if(fault<0)fault=attempt.length;
    }
    for(const e of game.events.filter(e=>e.tick===game.tick && e.kind==="hit" && e.owner===0)){
      insight=e.blocked?"Соперник поставил блок":p.series?"Без разрыва   ×"+p.series.count+"    T "+game.clock:"Контакт   T "+game.clock;
    }
    if(!game.end && q.freeAt===game.tick)insight=q.y?"Цель в воздухе · щит недоступен":"Соперник может действовать";
    if(q.windowSize && q.windowTick===game.tick)insight="До контакта свободно тактов   "+q.windowSize;
  }

  let mirrored=false,backdrop=-1;
  const settings={music:.55,effects:.8,voice:1,room:.45,subtitles:true,hints:true,minimal:false,classic:false,simple:false,bare:false};
  const key="ufc-gida-night-3";
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    for(const k in settings)if(typeof saved?.[k]===typeof settings[k])
      settings[k]=typeof settings[k]==="number"?Math.max(0,Math.min(1,saved[k])):saved[k];
  }catch{}
  const controls=document.querySelector("#nightOptions");
  function apply(){
    document.body.classList.toggle("minimal",settings.minimal||settings.bare);
    try{localStorage.setItem(key,JSON.stringify(settings))}catch{}
  }
  for(const [k,text] of Object.entries({music:"Музыка",effects:"Удары",voice:"Голоса",room:"Арена",subtitles:"Субтитры",hints:"Подсказки серии",minimal:"Меньше вспышек и тряски",classic:"Сравнить с прежними бойцами",simple:"Простые серии локально",bare:"Без украшений"})){
    const label=document.createElement("label"),control=document.createElement("input");
    const flag=typeof settings[k]==="boolean";
    control.type=flag?"checkbox":"range";control.name=k;
    if(flag)control.checked=settings[k];
    else {control.min="0";control.max="100";control.value=settings[k]*100;}
    control.oninput=()=>{settings[k]=flag?control.checked:control.value/100;apply()};
    label.append(text,control);controls.append(label);
  }
  apply();
  function reset(){
    held=one=capture=turn=mirrored=false;position=0;inputLog=[];backdrop=-1;
  }
  function handle(code){
    if(online||!g?.training)return false;
    switch(code){
      case "KeyY":start(true);drill=0;break;
      case "KeyU":if(fault>=0){
        const index=Math.max(0,fault-24);g=structuredClone(original);
        for(let i=0;i<index;i++){Fight.step(g,attempt[i]);g.time=Balance.stats.round;}
        playing=attempt.slice(index,fault);attempt.length=index;fault=-1;held=true;drill=-1;capture=false;tracks.forEach(row=>row.length=0);inputLog=[];insight="P   Повтори участок";FXAudio.reset();
      }break;
      case "Digit1":case "Digit2":case "Digit3":
        capture=false;slot=+code.at(-1)-1;repeat=slots[slot];position=0;break;
      case "KeyN":loop=(loop+1)%3;position=0;break;
      case "KeyP":held=!held;one=false;break;
      case "Period":held=one=true;break;
      case "KeyB":dummy=(dummy+1)%modes.length;turn=false;capture=false;position=0;break;
      case "KeyH":debug=!debug;break;
      case "KeyM":debug=true;mirrored=!mirrored;break;
      case "BracketLeft":case "BracketRight":{
        debug=true;
        const from=backdrop<0?g.arena:backdrop;
        backdrop=(from+(code==="BracketLeft"?-1:1)+arenaNames.length)%arenaNames.length;
        NightArt.prepare(g.ids,backdrop).catch(console.warn);break;
      }
      case "KeyV":capture=!capture;position=0;dummy=capture?0:4;if(capture)repeat=slots[slot]=[];break;
      case "KeyG":if(!g.scene&&!g.end){
        for(const p of g.players)p.x=p.dir>0?735:849;
      }break;
      default:return false;
    }
    return true;
  }
  function permit(){
    if(!held)return true;
    if(!one)return false;
    one=false;return true;
  }
  function commands(pair){
    const p=g.players[1],t=g.tick;
    if(playing?.length)pair=playing.shift();
    if(drill>=0){
      pair[0]=({0:16,10:32,24:40,40:4,42:16,52:32,63:64})[drill++]||0;
      if(drill>85)drill=-1;
    }
    if(attempt.length<7200)attempt.push(pair);
    if(pair[0]&&pair[0]!==g.players[0].physical){
      const names=maps[0].map(k=>({ArrowLeft:"←",ArrowRight:"→",ArrowDown:"↓",ArrowUp:"↑",Space:"БЛОК",ShiftLeft:"БЕГ"}[k]||k.replace("Key","")));
      inputLog.push(names.filter((_,j)=>pair[0]&(1<<j)).join("+"));
      if(inputLog.length>5)inputLog.shift();
    }
    if(capture){
      repeat.push(pair[0]);
      if(repeat.length===720){capture=false;dummy=4;position=0;}
      return pair;
    }
    if(p.stun)turn=true;
    if(dummy===1||dummy===2&&turn)pair[1]=256;
    else if(dummy===3)pair[1]=t%68===0?4:0;
    else if(dummy===4){
      if(position>=repeat.length && loop!==1){
        if(loop===2){
          const pool=slots.filter(a=>a.length);repeat=pool[Math.floor(Math.random()*pool.length)]||[];
        }
        position=0;
      }
      pair[1]=repeat[position++]||0;
    }
    else if(dummy===5)pair[1]=264;
    else if(dummy===6&&turn&&!p.stun&&!p.attack)pair[1]=16;
    else if(dummy===7&&p.control>=4&&!p.broken)pair[1]=320;
    else if(dummy===8)pair[1]=[256,264,0,4][Math.floor(t/48)%4];
    else if(dummy===9&&turn&&!p.stun&&!p.y)pair[1]=4;
    return pair;
  }
  function status(){
    const state=(capture?"ЗАПИСЬ "+repeat.length:modes[dummy])+"    №"+(slot+1)+" "+["↻","1×","?"][loop];
    label("B   "+state+"    •    "+(held?"ПАУЗА    "+g.tick:"T   СБРОС"),480,505,13,"#fff1c8");
    label(inputLog.join("   ").slice(-30)||"Y   СЕРИЯ    •    H   РАЗБОР",480,524,13,"#a4efff");
  }
  function guides(c,g){
    if(!debug||!g.training||online)return;
    for(const [i,p] of g.players.entries()){
      const x=p.x,y=470-p.y,m=Fight.moves[p.attack];
      c.save();c.lineWidth=1;c.strokeStyle="#58ffcb";
      const h=Fight.height(p);
      c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h);c.stroke();
      c.fillStyle="#58ffcb";c.fillRect(x-6,y-h,12,2);
      if(g.fx&&g.tick-g.fx.tick<12){
        c.strokeStyle="#fff";c.beginPath();c.arc(g.fx.x,g.fx.y,7,0,Math.PI*2);c.stroke();
      }
      c.fillStyle="#ffff7a";c.fillRect(x-9,y-1,18,2);c.fillRect(x-1,y-9,2,18);
      if(m&&m[3]){
        c.strokeStyle=p.age<m[1]?"#feba61":p.hit?"#a0bedb":"#ff4a6d";
        c.beginPath();c.moveTo(x,y-m[5]);c.lineTo(x+p.dir*Fight.reach(p),y-m[5]);c.stroke();
      }
      c.restore();
    }
  }
  function stage(c,g){
    const active=g.training&&!online;
    Anime.stage(c,active&&backdrop!==-1?{...g,arena:backdrop}:g);
    if(active&&debug&&mirrored){
      const m=c.getTransform();
      c.translate((c.canvas.width-2*m.e)/m.a,0);c.scale(-1,1);
    }
  }
  function overlay(){
    if(!debug||!g.training||online)return;
    const p=g.players[0],q=g.players[1],t=p.trace;
    for(const [i,a] of g.players.entries()){
      const x=mirrored!==!!i?802:158;
      const frame=NightArt.frameName(g,a,i);
      rect(x-96,122,192,46,"#101827e3");
      label("P"+(i+1)+"    "+frame,x,136,13,"#95f7de");
      label("ФАЗА "+a.age+"     ЭН "+a.energy.toFixed(1),x,155,12,"#fff1c8");
    }
    rect(302,96,356,92,"#101827ed");
    label("ШАГ "+g.tick+"   T "+g.clock+"    X "+Math.abs(p.x-q.x).toFixed(1)+"    Y "+p.y.toFixed(1)+" / "+q.y.toFixed(1),480,111,12,"#f4f0e7");
    const allowed=Object.entries(Fight.windows(p)).map(([k,v])=>k+" "+v[0]+"–"+v[1]).join("  ");
    label(allowed||[t?.name,t?.price?"−"+t.price:"",insight].join("   ").slice(0,43),480,128,11,"#ffb547");
    tracks.forEach((row,i)=>row.forEach((v,j)=>rect(641-(row.length-j)*3,136+i*13,3,10,["#fff","#57ddda","#ff525d","#465976","#ffb547","#92ff64","#ab88d9"][v])));
    label("замах  •  удар  •  возврат  •  стан  •  щит  •  пауза",480,178,11,"#f4f0e7");
  }
  return {settings,reset,handle,permit,commands,status,guides,stage,overlay,bind,setup,config,analyze};
})();
