// Client preferences and local practice do not enter Fight snapshots.
const NightLab=(()=>{
  let dummy=0,held=false,one=false,capture=false,repeat=[],position=0,inputLog=[],debug=false,turn=false;
  const modes=["СТОИТ","БЛОК","БЛОК ПОСЛЕ УДАРА","ПРЫЖКИ","ПОВТОР","НИЗКИЙ БЛОК","ОТВЕТ РУКОЙ","РАЗРЫВ","ЧЕРЕДУЕТ","ПРЫЖОК ПОСЛЕ",
    "ПОДЛЁТ","ПЕРЕХВАТ","ОТРАЖЕНИЕ","СРЫВ БРОСКА","ПОДЪЁМ НАЗАД","СЛУЧАЙНЫЙ БЛОК"];
  const config={seed:7058,hp0:100,hp1:100,energy:100,meter:100,d:96,spot:0,side:0,chaos:0,buff:0};
  // Lesson tapes go through the same command path as human input. Times
  // include hitstop, so pausing and single-stepping work on the exact take.
  let lesson=0;
  const lessons=[
    ["Шесть ударов",96,{0:16,10:32,24:40,40:4,42:16,52:32,63:64}],
    ["Подлёт и добивание",442,{0:2560,25:16,37:32,48:64}],
    ["Встречный подлёт",442,{0:2560},{0:2560}],
    ["Перехват апперкотом",442,{0:2560},{11:40}],
    ["Точное отражение",144,{0:576},{24:272}],
    ["Срыв захвата",190,{0:48},{15:1024}],
    ["За спину",385,{0:1536}],
    ["Удар по низкому блоку",129,{0:544},264],
    ["Метеор",219,{0:576}],
    ["Подъём назад",442,{0:2560,25:16,37:32,48:64},257]
  ];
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
          if(maps.flat().includes(e.code)||/^(Key[TPYBHVUMGNO]|Digit[0123456789]|Period|BracketLeft|BracketRight|Enter|Tab)$/.test(e.code)){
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
    game.power=[300,300];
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
    if(reel?.goal)NightReel.judge(reel.goal,game);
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
    if(!game.end && q.freeAt===game.tick)insight=q.y?"Цель в воздухе · возможен щит":"Соперник может действовать";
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
  for(const [k,text] of Object.entries({music:"Музыка",effects:"Удары",voice:"Голоса",room:"Арена",subtitles:"Субтитры",hints:"Подсказки серии",minimal:"Меньше вспышек и тряски",classic:"Сравнить с прежними бойцами",simple:"Локально · ←←← даёт джеб, сильный и ногу",bare:"Без украшений"})){
    const label=document.createElement("label"),control=document.createElement("input");
    const flag=typeof settings[k]==="boolean";
    control.type=flag?"checkbox":"range";control.name=k;
    if(flag)control.checked=settings[k];
    else {control.min="0";control.max="100";control.value=settings[k]*100;}
    control.oninput=()=>{settings[k]=flag?control.checked:control.value/100;apply()};
    label.append(text,control);controls.append(label);
  }
  apply();
  // The demo owns a separate fixture. T rebuilds the user's training setup,
  // and a late asset load cannot start playback in the next fixture.
  let reel=null;
  function show(slot,play=false,half=false){
    clearKeys();FXAudio.reset();reset();
    g=NightReel.create(slot,opponent,arena,pick);g.training=g.lab=true;
    const fixture=g;
    const goal=play?NightReel.lesson(slot,opponent,arena,pick):null;
    reel={slot,loading:true,goal,half,skip:false};drill=-1;playing=null;attempt=[];fault=-1;insight="";
    tracks.forEach(row=>row.length=0);
    NightArt.prepare(g.ids,arena).catch(console.warn).finally(()=>{
      if(g===fixture&&reel)reel.loading=false;
    });
  }
  function reset(){
    reel=null;
    held=one=capture=turn=mirrored=false;position=0;inputLog=[];backdrop=-1;
  }
  function handle(code){
    if(online||!g?.training)return false;
    if(reel&&NightReel.isForm(reel.slot)){
      if(code==="Enter"){show(NightReel.exchange(reel.slot),false,reel.half);return true;}
      if(code==="Tab"){reel.half=!reel.half;reel.skip=false;return true;}
      if(code==="Digit5"){show(reel.slot,false,reel.half);return true;}
      if(code==="Digit7"&&!maps.some(row=>row.includes(code))){show(NightReel.nextForm(reel.slot),false,reel.half);return true;}
    }
    if(reel&&NightReel.trainable(reel.slot)){
      if(code==="Enter"){show(reel.slot,true,reel.half);return true;}
      if(code==="Tab"){reel.half=!reel.half;reel.skip=false;return true;}
      if(code==="Digit5"){show(reel.slot,false,reel.half);return true;}
    }
    if(/^Digit[056789]$/.test(code)||code==="KeyO"){
      if(maps.some(row=>row.includes(code)))return false;
      const slot=reel?.slot??pick;
      const {combos,common,demos}=NightReel;
      const who=slot>=combos?pick:slot;
      const cycle=(first,size)=>slot>=first&&slot<first+size?first+(slot-first+1)%size:first;
      const air=NightReel.air;
      show(code==="KeyO"?cycle(NightDrills.first,NightDrills.groundCount):
        code==="Digit0"?air[(air.indexOf(slot)+1)%air.length]:code==="Digit9"?cycle(common,demos.length):
        code==="Digit8"?cycle(combos,NightStrings.paths.length):
        code==="Digit7"?NightReel.nextForm(who):
        code==="Digit6"?NightReel.next(who>=NightReel.first?NightReel.hero(who):who):slot);
      return true;
    }
    if(reel&&!["KeyP","Period","KeyH","KeyM","Digit4","KeyY"].includes(code))return false;
    switch(code){
      case "Digit4":
      case "KeyY":{
        if(code==="Digit4")lesson=(lesson+1)%lessons.length;
        start(true);
        // Keep the user's custom distance for the original six-hit test.
        if(lesson){
          const d=lessons[lesson][1];
          for(const p of g.players)p.x=480-p.dir*d/2;
          original=structuredClone(g);
        }
        drill=0;break;
      }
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
    if(reel){
      if(reel.loading)return false;
      if(reel.goal?reel.goal.end&&g.tick>=reel.goal.end+28:g.tick>=NightReel.duration(reel.slot))return false;
      if(!held&&reel.half&&(reel.skip=!reel.skip))return false;
    }
    if(!held)return true;
    if(!one)return false;
    one=false;return true;
  }
  function commands(pair){
    if(reel)return reel.goal?[reel.goal.end?0:pair[0],0]:NightReel.commands(g,reel.slot);
    const p=g.players[1],t=g.tick;
    if(playing?.length)pair=playing.shift();
    if(drill>=0){
      const [,,left,right]=lessons[lesson];
      pair[0]=left[drill]||0;
      if(lesson)pair[1]=typeof right==="number"?(lesson===9?(drill<57?0:p.dir>0?257:258):right):right?.[drill]||0;
      drill++;
      if(drill>(lesson?112:85))drill=-1;
    }
    if(attempt.length<7200)attempt.push(pair);
    if(pair[0]&&pair[0]!==g.players[0].physical){
      const names=maps[0].map(k=>({ArrowLeft:"←",ArrowRight:"→",ArrowDown:"↓",ArrowUp:"↑",Space:"БЛОК",ShiftLeft:"БЕГ"}[k]||k.replace("Key","")));
      inputLog.push(names.filter((_,j)=>pair[0]&(1<<j)).join("+"));
      if(inputLog.length>6)inputLog.shift();
    }
    if(lesson&&drill>=0)return pair;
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
    else if(dummy===10)pair[1]=t%100===16?2560:0;
    else if(dummy===11&&g.players[0].attack==="rush"&&Math.abs(g.players[0].x-p.x)<267&&!p.attack)pair[1]=40;
    else if(dummy===12){
      const a=g.players[0],m=Fight.moves[a.attack];
      pair[1]=m&&a.age===m[1]-2?272:0;
    }
    else if(dummy===13&&["throw","grapple"].includes(g.players[0].attack))pair[1]=g.players[0].age>=Fight.moves[g.players[0].attack][1]-3?1024:0;
    else if(dummy===14&&p.knocked)pair[1]=256|(p.dir>0?1:2);
    else if(dummy===15)pair[1]=((Math.imul(g.players[0].attackId+g.seed,1103515245)>>>16)&4)?256:0;
    return pair;
  }
  function keycap(mask){
    const labels={ArrowLeft:"←",ArrowRight:"→",ArrowDown:"↓",ArrowUp:"↑",ShiftLeft:"Shift",ShiftRight:"Shift",Space:"Блок"};
    return [9,8,0,1,2,3,4,5,6,7,10,11,12,13].filter(i=>mask&1<<i)
      .map(i=>maps[0][i]).map(k=>labels[k]||k.replace("Key","").replace("Numpad","N")).join("+");
  }
  function ribbon(){
    const {goal,half,loading}=reel,done=goal.end>0;
    const good="#65efcb",fail="#ff7664",gold="#ffdd6e";
    const note=loading?"ЗАГРУЗКА":held?"ПАУЗА":done?
      (goal.reason||"ГОТОВО    "+Math.round(goal.damage)+" УРОНА"):"ТВОЯ ОЧЕРЕДЬ";
    rect(252,486,456,52,"#0a0a22");
    const keys=goal.keys.map(keycap);
    const widths=keys.map(s=>Math.min(83,Math.max(28,s.length*8+9)));
    const scale=Math.min(1,269/widths.reduce((sum,w)=>sum+w+4,0));
    let x=263;
    for(const [j,key] of keys.entries()){
      const w=widths[j]*scale,active=j===goal.index;
      const ink=j<goal.index?good:active?(done?fail:gold):"#b5c3de";
      rect(x,490,w,21,active?"#423147":"#1c203c");
      rect(x,510,w,2,ink);
      if(/^[↑↓←→]$/.test(key)){
        // Draw the arrow here so the fallback font cannot reduce it to
        // a hairline when the canvas is scaled down on a laptop.
        c.save();c.translate(x+w/2,500);c.rotate("↑→↓←".indexOf(key)*Math.PI/2);
        c.strokeStyle=ink;c.lineJoin=c.lineCap="round";c.lineWidth=2.6;
        c.beginPath();c.moveTo(0,6);c.lineTo(0,-6);c.moveTo(-5,-1);
        c.lineTo(0,-6);c.lineTo(5,-1);c.stroke();c.restore();
      }else label(key,x+w/2,506,Math.min(16,(w-3)*1.48/key.length),ink);
      x+=w+4*scale;
    }
    label(note,617,505,note.length>15?11:13,done?(goal.reason?fail:good):gold);
    label("ENTER   ЗАНОВО     TAB   "+(half?"0,5×":"1×")+"     5   ПОКАЗ     T   ВЫХОД",480,530,12,"#c0d8ff");
  }
  function status(){
    if(reel?.goal)return ribbon();
    if(reel){
      const {slot,loading}=reel,done=g.tick>=NightReel.duration(slot);
      const caption=NightReel.caption(slot,g.tick,g.players[0].id);
      label(loading?"ЗАГРУЗКА":caption,480,505,caption.length>30?11:13,"#fff1c8");
      const help=NightReel.isForm(slot)?
        "ENTER   СМЕНИТЬ СЕРИЮ    7   ФОРМА    TAB   "+(reel.half?"0,5×":"1×")+"    5   ПОВТОР    T   ВЫХОД":
        NightReel.trainable(slot)?
        "ENTER   ПОВТОРИ САМ    TAB   "+(reel.half?"0,5×":"1×")+"    "+(NightReel.air.includes(slot)?"0":"8")+"   ДАЛЬШЕ":
        slot>=NightDrills.first?"O   ДАЛЬШЕ    5   ЕЩЁ РАЗ    P   ПАУЗА    T   ВЫХОД":
        slot>=NightReel.combos?"8 СЕРИИ   9 ПРИЁМЫ   0 ВОЗДУХ   O ДВИЖЕНИЕ   T ВЫХОД":
        "5   ЕЩЁ РАЗ    6   ДАЛЬШЕ    T   ВЫХОД";
      label(held&&!done?"ПАУЗА    "+g.tick+"    •    P   ПРОДОЛЖИТЬ":help,480,524,12,"#a4efff");
      return;
    }
    const state=drill>=0?"УРОК  "+(lesson+1)+" / "+lessons.length:(capture?"ЗАПИСЬ "+repeat.length:modes[dummy])+"    №"+(slot+1)+" "+["↻","1×","?"][loop];
    label((drill>=0?"":"B   ")+state+"    •    "+(held?"ПАУЗА    "+g.tick:"T   СБРОС"),480,505,13,"#fff1c8");
    const tip=drill<0?"4 УРОК   5 УЛЬТА   7 ФОРМЫ   8 СЕРИИ   9 ПРИЁМЫ   O ДВИЖЕНИЕ":"4   УРОК     Y   "+lessons[lesson][0].toUpperCase();
    label(inputLog.length&&drill<0?inputLog.join("   ").slice(-30):tip,480,524,12,"#a4efff");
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
        if(p.attack==="upper")c.strokeRect(x,y-Balance.upperTop,p.dir*Fight.reach(p),Balance.upperTop-m[5]);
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
    if(!g.training||online)return;
    if(!debug){
      if(drill>=0){
        const [,,left,right]=lessons[lesson];
        const pretty=keys=>[9,8,0,1,2,3,4,5,6,7,10,11,12,13].filter(j=>keys&(1<<j)).map(j=>maps[0][j]).map(k=>({Space:"Блок",ShiftLeft:"Shift",ArrowLeft:"←",ArrowUp:"↑",ArrowDown:"↓",ArrowRight:"→"}[k]||k.replace("Key",""))).join("+");
        const line=o=>Object.values(o).map(pretty).join("   ·   ");
        let tape=line(left);
        if(right)tape+="     /     P2   "+(typeof right==="number"?(lesson===9?"Блок + назад":"Низкий блок"):line(right));
        rect(266,135,428,32,"#0e1333de");
        label(tape,480,151,14,"#fff1c8");
      }
      return;
    }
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
  return {presenting:()=>!!reel,practicing:()=>!!reel?.goal,settings,reset,handle,permit,commands,status,guides,stage,overlay,bind,setup,config,analyze};
})();
