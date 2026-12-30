// Same fixed-step simulation in the browser and the authoritative LAN host.
const Fight = (() => {
  const B = typeof module !== "undefined" ? require("./balance") : Balance;
  const Strings=typeof module!=="undefined"?require("./night-strings"):NightStrings;
  const Shift=typeof module!=="undefined"?require("./night-shift"):NightShift;
  const Duel=(typeof module!=="undefined"?require("./night-duel"):createDuel)(B,{
    emit,notice,apply,heal,spend,funded,inside:x=>inside(x),explain,cancelMotion,Shift,Strings
  });
  const {hz, names, skills, titles, ult, moves, costs, chaos, duration: D, stats: S, meter: M, guard: G} = B;
  const jackson = 0, kicks = ["kick", "low", "sweep", "air", "spike", "airKnee", "airCrash", "groundSmash", "dash"];
  const aerial = ["air","airLight","airMedium","spike","airDrive","airKnee","airCrash"], L=B.links;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const inside = x => clamp(x, S.left, S.right);
  const close = (p, q) => Math.abs(q.x - p.x);
  const special = (p,cmd=0) => p.small ? "burp" : p.id===12&&cmd&8 ? "shock" : p.effects.demon ? "food" : skills[p.id];
  const cost = (p,cmd=0) => costs[special(p,cmd)] || costs.default;
  const rnd = (g, n) => {
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(g.seed / 4294967296 * n);
  };
  function emit(g, kind, owner, extra={}) {
    const p = g.players[owner];
    g.events.push({kind,owner,actor:p.id,x:p.x,y:p.y+105,tick:g.tick,time:g.clock,id:++g.serial,...extra});
    if (g.events.length > 60) g.events.shift();
  }
  function notice(g, i, title, big=false, ticks=86) {
    g.notices[i] = {title,big,tick:g.tick,ticks};
  }
  function apply(p, key, time=D[key]) {
    p.effects[key] = Math.max(p.effects[key]||0, time);
  }
  function round(g) {
    let saved = g.players,meters;
    if(g.teams){
      meters=g.teams.map((team,i)=>Object.fromEntries(Shift.roster(g,i).map(p=>[p.id,p.meter])));
      g.ids=g.order.map(row=>row[0]);saved=null;
    }
    g.players = g.ids.map((id,i) => ({
      id, x:i ? 701 : 259, y:0, dx:0, dy:0, dir:i ? -1 : 1,
      tea:0,prayer:0,judgment:0,bolt:0,censer:false,poison:0,buff:"",buffTime:0,scent:-1,
      hp:S.baseHP,blue:0,wounded:-100,horse:0, small:false, big:0, stretch:0, flash:0, roar:0,
      energy:S.maxEnergy, cooldown:0, stride:0, stun:0, attack:"", age:0, hit:false,
      guard:false, duck:false, walk:0, prev:0, combo:0, chain:0, buffer:0,
      edges:[],inputs:[],physical:0,guardAt:-100,kickAt:-100,precise:-100,perfectAt:-100,
      fly:0,flyUsed:false,lock:0,pushOff:0,pushLock:0,broken:false,control:0,series:null,
      gait:0, sprint:false, runTravel:0, rest:0,
      landing:0, follow:0, chase:0, airStage:0, spin:0, spiked:false,
      dashLeft:0,dashDir:0,tapDir:0,tapTicks:0,tapSide:0,attackId:0,contact:null,
      chased:false,bounced:false,wallFlight:false,finishWindow:0,wallAim:false,gap:false,
      meter:id===7 ? 0 : saved?.[i].meter ?? M.start, angerPart:0, anger:0,
      effects:{}, trails:[], smoking:false, smokeLeft:S.smokeCap, demonUsed:false,
      manaLock:false, hurtTicks:0, repeats:0, lastChaos:saved?.[i].lastChaos ?? -1,
    }));
    delete g.pending;
    Duel.reset(g);
    Object.assign(g,{cars:[], time:S.round, intro:g.number===1 && g.ids.includes(18)?270:90, freeze:0, end:0,
      shots:[], splats:[], fx:null, events:[], notices:[null,null], scene:null,
      finish:false, winner:-1, used:[false,false]});
    if(g.teams)Shift.setup(g,g.order,create,meters);
  }
  function create(a=0,b=1,arena=4,voice=0,seed=Math.floor(Math.random()*4294967296)) {
    const g={formCombat:true,mixAir:true,clock:-1,arena,voice,ids:[a,b],wins:[0,0],number:1,tick:0,done:false,seed,serial:0};
    round(g);
    return g;
  }
  function squads(g,order){Shift.setup(g,order,create);return g;}
  function bot(g, brain, level) {
    const [enemy,p]=g.players;
    if (g.end && g.winner===1 && g.end===90) return 2048;
    if (g.intro || g.end || g.scene || p.effects.hide) return 0;
    if(g.teams && !g.freeze){
      const team=g.teams[1];
      if(!team.lock && p.hp<29 && free(p) && p.energy>=L.tag.price){
        const index=team.bench.findIndex(a=>a.hp>p.hp+18);
        if(index!==-1)return index?32768:16384;
      }
      if(!team.shared && free(p) && p.energy>46 && !(g.clock%96))return 16384;
    }
    if(level===2 && p.stun && p.control>=4 && !p.broken && funded(p,L.burst.cost))return 320;
    if(level===2&&g.mixAir&&!g.freeze&&enemy.buff!=="ghost"&&enemy.stun){
      // The CPU commits to the same button edges as a player. It must pay
      // for a pursuit and cannot see whether the defender will burst.
      if(p.lift&&g.clock<=p.lift.until&&p.lift.series===p.series?.id&&!p.stun){
        if(g.power[1]>=100&&(!funded(p,18)||p.series.id%3===0))return 1536;
        if(funded(p,18))return 2560;
      }
      if(p.series?.mix){
        if(p.dropFinish&&!p.y&&g.clock<=p.dropFinish.until)return 32;
        if(p.airStage){
          const beat=p.series.count-p.series.takeoff-1;
          const ready=beat===0?!p.attack&&g.clock-p.rushAt>=2:
            p.contact?.outcome==="clean"&&p.age-p.contact.age>=3;
          if(ready&&beat<3){
            const rhythm=(p.id+g.number+p.series.id)%4;
            return [[16,32,32],[32,16,16],[32,32,32],[16,16,32]][rhythm][beat];
          }
        }
        return 0;
      }
    }
    if(level && (p.follow || p.airStage) && enemy.buff!=="ghost") {
      if(g.freeze) return 0;
      if(p.follow) return canFollow(p)&&!(p.id===5&&p.hp<=34&&!p.demonUsed)&&p.energy>=(level===2?40:18)?4:0;
      if(level===2 && p.attack==="airLight" && p.finishWindow)return p.finishWindow===7?32:0;
      if(p.finishWindow)return p.finishWindow<=8?64|(level===2 && close(p,enemy)<145?(p.dir>0?2:1):0):0;
      return !p.attack && p.chase<=4?16:0;
    }
    if (enemy.buff==="ghost") {
      if (brain.wait>0 && brain.wait--) return brain.keys & (1|2|256);
      brain.wait=12;
      return brain.keys=[1,2,16,128,64,256][Math.floor(Math.random()*6)];
    }
    const d=close(enemy,p), forward=p.dir===1 ? 2 : 1;
    if(enemy.effects.hide)return p.id===11 && p.hp<55?8192:0;
    if(level&&!g.freeze&&free(p)){
      if(enemy.attack==="rush"&&d<265&&enemy.age>=4)return 40;
      if(level===2&&enemy.attack==="grapple"&&enemy.age>=14&&d<140)return 1024;
      if(level===2&&enemy.attack==="meteor"&&enemy.age>=10&&d<240)return 272;
      if(p.hp<=S.sparkHP&&!g.fired[1]&&d<250)return 4352;
      if(d<165&&enemy.guard&&enemy.duck)return 544;
    }
    if(level && !g.freeze && p.contact?.outcome==="clean" && p.age-p.contact.age===2){
      if(p.attack==="jab" && d<152)return 32;
      if(p.attack==="body")return d<128 && !p.big && !p.horse && p.id!==10?40:64;
    }
    if(level && free(p) && enemy.y>0 && enemy.dy<0 && enemy.y<178 && d<130)return 40;
    if(level && p.id===16 && g.shots.some(s=>s.owner===1&&s.kind==="satellite") && d<204)return 64;
    if(level && p.id===9 && enemy.effects.ice && d>122)return forward|512;
    if (ready(p) && free(p) && !(p.prev&4096) && !enemy.effects.hide
      && (p.id!==8 || d<=S.handshakeRange) && (p.id!==11 || p.hp<=60)
      && (![6,8].includes(p.id) || canPair(enemy))) return 4096;
    if (p.id===11 && p.hp<48 && p.energy>30 && d>370 && !g.shots.length && p.smokeLeft>0) return 8192;
    if (brain.wait>0 && brain.wait--) return brain.keys & (1|2|8|256|512);
    brain.wait=[22,12,6][level]+Math.floor(Math.random()*[17,8,4][level]);
    const r=Math.random();
    let keys=0;
    if(level&&d>340&&free(p)&&!p.rushed&&p.energy>=34&&r<.28)keys=2560;
    else if(level===2&&d>215&&p.energy>=18&&free(p)&&g.power[1]>=100&&r<.35)keys=1536;
    else if(level&&free(p)&&d<215&&g.power[1]>=200&&r<.21)keys=576;
    else if (g.shots.some(s=>s.owner===0 && s.delay>0 && Math.abs(p.x-s.x)<s.radius+30) && level) keys=forward|512;
    else if (((enemy.attack && d<220) || g.shots.some(s=>s.owner===0 && Math.abs(s.x-p.x)<255))
      && r<[.16,.52,.86][level] && !p.manaLock)
      keys=256|(enemy.duck || ["low","sweep"].includes(enemy.attack) ? 8 : 0);
    else if ((p.id===17&&p.hp<=88||p.id===18&&d<=310)&&!p.cooldown&&p.energy>=40) keys=2048;
    else if (enemy.small && d<175) keys=128;
    else if (d>165 && !(p.stretch && d<=S.reach)) {
      keys=forward|(level?512:0);
      if (r<.12) keys=forward|4;
      else if (r<.12+.11*(level+1) && p.id!==18 && (p.id!==17||p.hp<=88) && p.energy>=cost(p)[0] && !p.cooldown) keys=2048;
    } else if (enemy.guard && d<110 && level) keys=1024;
    else if (r<.12) keys=3-forward;
    else if (r>[.38,.22,.12][level]) keys=[16,32,64,128,24,136,16,32][Math.floor(Math.random()*8)];
    brain.keys=keys;
    return keys;
  }
  // Involutions, including the two new controls. Never mutate the underlying held keys.
  function remap(p,k) {
    if (p.effects.drunk) return ((k&0x5555)<<1)|((k&0xaaaa)>>1);
    if (p.effects.confused) return (k&~3)|((k&1)<<1)|((k&2)>>1);
    return k;
  }
  function ready(p) {return p.id!==7 && p.meter>=M.limit && !p.effects.ultLock && !p.small;}
  function gain(p,amount) {
    if (p.id!==7 && !p.small && !p.effects.ultLock) p.meter=Math.min(M.limit,p.meter+amount);
  }
  function heal(p,n) {
    // Loan headroom is a real over-heal. Normal healing cannot erase it.
    p.hp+=Math.max(0,Math.min(n,S.baseHP-p.hp));
  }
  function pay(g,i) {
    const p=g.players[i], l=p.loan;
    const amount=l.remaining===1?l.debt:l.installment;
    p.hp=Math.max(0,p.hp-amount);
    l.debt-=amount; l.remaining--;
    emit(g,"payment",i);
    notice(g,i,l.remaining?"Ежемесячный платёж списан  −"+amount:"Спасибо, что выбрали наш банк",false,58);
    if (!l.remaining) delete p.loan;
  }
  function ageEffects(g,i,expired) {
    const p=g.players[i], q=g.players[1-i], e=p.effects;
    for (const key of ["flash","roar","turnDelay"]) if (p[key]>0) p[key]--;
    if (p.manaLock && p.energy>=G.recoverAt && !e.guardBreak) p.manaLock=false;
    if (p.bolt) p.bolt--;
    if (p.judgment) p.judgment--;
    if (p.buffTime && !--p.buffTime) p.buff="";
    if (p.tea && --p.tea%(hz/2)===0 && p.hp) heal(p,1);
    if (p.poison && --p.poison%hz===0 && !e.hide && !p.small){
      const hp=p.hp;
      loseHP(q,p,2*(q.effects.weak?S.resist:1)*(e.demon?S.resist:1));
      B.aggression.hurt(p,hp-p.hp);
    }
    if (p.loan && --p.loan.next<=0) {
      p.loan.next=S.paymentEvery; pay(g,i);
    }
    if (e.hide) heal(p,S.absenceHeal/D.hide);
    if (e.blink && !g.freeze) {
      if (!(e.blink%4)) p.trails.push({x:p.x,y:p.y,dir:p.dir,tick:g.tick});
      if (!(e.blink%S.blinkEvery) && !p.stun && !p.y && !p.attack) {
        p.x=inside(q.x+(p.x<q.x?1:-1)*(110+rnd(g,60)));
        p.dir=q.x>=p.x?1:-1;
        emit(g,"blink",i);
      }
    }
    p.trails=p.trails.filter(t=>g.tick-t.tick<23);
    if (e.summon) {
      const h=p.helper;
      h.dir=q.x>=h.x?1:-1;
      h.x=inside(h.x+clamp(q.x-h.dir*190-h.x,-6,6));
      if ((D.summon-e.summon)%S.windEvery===30)
        shot(g,i,"wind",{x:h.x,y:137,v:h.dir*11,radius:55,damage:S.windDamage,stun:15,push:16,ultimate:true});
    }
    if (e.cow && !p.milkMelee && (D.cow-e.cow)%S.milkEvery===5) {
      for (let lane=0;lane<6;lane++){
        const d=lane-2.5;
        shot(g,i,"milk",{x:p.x+p.dir*(25+d*7),y:63-d*3,v:p.dir*(12+lane*.45),
          vy:1+d*.64,radius:9,damage:S.milkDamage,stun:0,push:.7,ultimate:true,lane});
      }
    }
    if (e.burst && (D.burst-e.burst)%S.chipEvery===3)
      shot(g,i,"chip",{x:p.x+54*p.dir,y:95+rnd(g,64),v:p.dir*17,vy:(rnd(g,7)-3)*.25,
        damage:S.chipDamage,radius:10,push:1.6,stun:0,ultimate:true});
    for (const key of Object.keys(e)) {
      // Hit-stop suspends reactions and movement, not the clock on a paid ability.
      if (g.freeze && ["stun","ice","guardBreak","foldPush","pull","tether","breakFree"].includes(key)) continue;
      if (--e[key]>0) continue;
      delete e[key];
      if (key==="hide") {
        p.hp=Math.round(p.hp*1000)/1000;
        expired.push([q,"weak"]); emit(g,"return",i);
      }
      if (key==="toast") expired.push([q,"drunk"]);
      if (key==="summon") delete p.helper;
      if (key==="cow") delete p.milkMelee;
    }
    if (p.id===5 && !p.demonUsed && p.hp<=S.demonHP && p.hp>0 && p.energy>=S.maxEnergy) {
      p.demonUsed=true;
      apply(p,"demon"); emit(g,"demon",i); notice(g,i,"Пьяный мастер",true);
      p.cooldown=0;
    }
    p.stun=e.stun||0;
    gain(p,M.passive);
  }
  function randomSkill(g,i,ultimate=false) {
    const p=g.players[i],q=g.players[1-i];
    let choice=rnd(g,chaos.length-(p.lastChaos>=0?1:0));
    if (p.lastChaos>=0 && choice>=p.lastChaos) choice++;
    if(g.lab && !ultimate && chaos[g.forceChaos])choice=g.forceChaos;
    p.lastChaos=choice;
    const a=chaos[choice],dir=p.dir;
    notice(g,i,a.name,ultimate);
    if (a.mode==="morph") {
      apply(p,"chicken"); emit(g,a.kind,i); return;
    }
    let x=p.x+dir*56, v=dir*a.speed, vy=0,life=150;
    switch(a.mode) {
      case "drop": case "bomb": x=q.x; v=0; break;
      case "drive": x=dir>0?-80:1040; break;
      case "arc": vy=7; break;
      case "bounce": vy=4; break;
      case "trap": x=inside(p.x+dir*129);life=D.trap;break;
      case "pulse": x=p.x; break;
    }
    shot(g,i,a.kind,{x,y:a.height,v,vy,life,mode:a.mode,damage:a.damage,
      radius:a.radius,stun:a.stun,delay:a.delay,ultimate});
  }
  function shot(g,i,kind,options={}) {
    if (g.shots.length>=S.maxShots) return;
    const p=g.players[i];
    const s={owner:i,source:++g.serial,kind,born:g.tick,life:110,delay:0,mode:"straight",x:p.x+54*p.dir,y:116,
      v:p.dir*10,vy:0,radius:18,damage:4,stun:17,push:4,...options};
    g.shots.push(s);
    if (kind!=="milk" || !s.lane) emit(g,kind,i,{x:s.x,y:s.y});
  }
  function cast(g,i,a,hits) {
    const p=g.players[i],q=g.players[1-i],skill=p.skill,d=p.dir;
    if (a==="toss") return randomSkill(g,i);
    if (a==="puddle") return shot(g,i,"puddle",{mode:"pool",life:D.puddle,x:inside(p.x+d*125),y:5,
      v:0,radius:95,damage:moves.puddle[4],stun:0,push:0});
    if (a==="satellite") return shot(g,i,a,{mode:"drop",x:q.x,y:560,v:0,delay:S.satelliteDelay,
      radius:S.satelliteRadius,damage:moves[a][4],stun:S.satelliteStun,push:11});
    if (a==="hook") return shot(g,i,a,{v:d*19,y:144,damage:moves[a][4],stun:S.hookStun,ultimate:true});
    if (a==="burp") return shot(g,i,a,{y:p.small?65:156,delay:p.small?0:4,v:d*6,life:62,radius:33,damage:moves[a][4]});
    if (a==="ice") return shot(g,i,a,{y:115,v:d*9,damage:moves.ice[4],stun:D.ice});
    if (a==="food") return shot(g,i,a,{y:158,v:d*14,damage:moves.food[4]});
    const egg=skill==="egg";
    shot(g,i,egg?"egg":skill==="drone"?"drone":"fire",{
      x:p.x+d*(egg?32:68),v:d*(egg?7:10),skill,egg,damage:moves.fire[4]});
  }
  function advance(g,s,hits) {
    const p=g.players[s.owner],q=g.players[1-s.owner],t=g.tick-s.born;
    if (s.delay>0) {s.delay--;return true;}
    if (--s.life<0) return false;
    const d=Math.abs(q.x-s.x);
    if (s.mode==="pool" || s.mode==="trap") {
      if (q.y<18 && d<s.radius && !q.effects.hide && (!s.next || g.tick>=s.next)) {
        hits.push([s.owner,s.kind,s.x,18,s]);
        if (s.mode==="trap") return false;
        s.next=g.tick+S.puddleEvery;
      }
      return true;
    }
    if (s.mode==="pulse" || s.mode==="bomb" || s.mode==="drop") {
      if (s.mode==="drop" && (s.y-=s.kind==="piano"?32:26)>20) return true;
      emit(g,"impact",s.owner,{attack:s.kind,x:s.x,y:30});
      if (d<s.radius && (s.mode==="drop" || q.y<155)) hits.push([s.owner,s.kind,s.x,80,s]);
      return false;
    }
    switch(s.mode) {
      case "arc": s.vy-=.29;break;
      case "bounce":
        s.vy-=.42;
        if (s.y<28 && s.vy<0) s.vy=8;
        break;
      case "chase":s.v=Math.sign(q.x-s.x)*5;s.y=52+Math.abs(Math.sin(t*.23))*40;break;
      case "roll":s.v=clamp(s.v*1.04,-18,18);break;
      case "float":s.y=105+Math.sin(t*.16)*72;break;
      case "waddle":s.y=68+Math.abs(Math.sin(t*.1))*104;break;
      case "return":
        if (!s.back && (t>=34 || s.x<=25 || s.x>=935)) {s.v*=-1;s.back=true;}
        break;
    }
    const x0=s.x,y0=s.y;
    s.x+=s.v; s.y+=s.vy;
    if (s.egg && !s.assist && t<9) return true;
    if (!q.effects.hide && q.x>=Math.min(x0,s.x)-s.radius-24 && q.x<=Math.max(x0,s.x)+s.radius+24 && q.y<Math.max(y0,s.y)+s.radius &&
        q.y+height(q)>Math.min(y0,s.y)-s.radius) {
      if (s.egg) g.splats.push({x:s.x,y:470-s.y,tick:g.tick,owner:s.owner});
      hits.push([s.owner,s.assist?"assist":s.kind,s.x,s.y,s]);return false;
    }
    return s.y>0 && s.x>-125 && s.x<1085;
  }
  function advanceCar(g,car,hits) {
    const i=car.owner, q=g.players[1-i];
    if (car.wait>0) {
      if (!--car.wait) {
        car.back=true; car.hit=false; emit(g,"reverse",i);
      }
      return true;
    }
    car.x+=(car.back?-1:1)*S.carSpeed;
    // x is always the right edge, even in reverse. One contact per leg.
    if (!car.hit && !q.effects.hide && q.y<112 && car.x>=q.x-30 && car.x-305<=q.x+30) {
      car.hit=true;
      const damage=Math.min(S.carCap-car.total,car.back?S.carBack:moves.car[4]);
      car.total+=damage;
      hits.push([i,"car",q.x+(car.back?60:-60),65,{damage,ultimate:true,back:car.back}]);
    }
    if (!car.back && car.x>1280) {
      car.wait=S.reverseMin+rnd(g,S.reverseMax-S.reverseMin+1);emit(g,"brake",i);
    }
    return !car.back || car.x>=-30;
  }
  const height = p => p.small?101:p.duck||p.effects.quad?138:p.big?323:p.id===10?263:222;
  function free(p) {return !p.lock && !p.roll && !p.dashLeft && !p.spin && !p.prayer && !p.stun && !p.attack && !p.y && !p.effects.hide && !p.effects.summon && !p.effects.burst && !p.effects.cow;}
  function canPair(q) {return !q.effects.hide && !q.prayer && !q.y && !q.effects.breakFree && !q.effects.summon && (!q.effects.cow || q.milkMelee) && !q.effects.burst;}
  function superMove(g,i,k,hits) {
    const p=g.players[i],q=g.players[1-i];
    if (!ready(p) || !free(p)) return;
    const alt=(k&8) && [8,14].includes(p.id);
    const cinematic=p.id===6 || (p.id===8 && !alt);
    if (cinematic && !canPair(q)) {
      notice(g,i,"Соперник занят",false,43); return;
    }
    if (p.id===8 && !alt && close(p,q)>S.handshakeRange) {
      notice(g,i,"Ближе! До "+S.handshakeRange+" ед.",false,50);return;
    }
    const name=alt?(p.id===8?"Конь":"Гигант"):ult[p.id];
    p.inputs=[];p.intent=null;p.attackId++;p.contact=null;p.meter=0;g.used[i]=true;apply(p,"ultLock",M.lock);
    p.dir=q.x>=p.x?1:-1; p.smoking=false; p.guard=p.duck=false;p.buffer=0;
    notice(g,i,name,true,p.id===11?D.hide:86); emit(g,"ultimate",i,{name,direction:p.dir});
    p.superAt=g.tick;
    if (alt) {
      if (p.id===8) p.horse=S.horseHP;
      else p.big=D.giant;
      return;
    }
    if (cinematic) {
      const kind=p.id===6?"dance":"handshake";
      const center=clamp((q.x+p.x)/2,205,755);
      const gap=p.id===6?138:55;
      p.x=center-p.dir*gap; q.x=center+p.dir*gap; q.dir=-p.dir;
      p.walk=q.walk=q.buffer=q.stun=0;q.guard=q.duck=q.smoking=false;q.attack="";
      p.dx=q.dx=p.dy=q.dy=p.spin=q.spin=p.landing=q.landing=0;
      for (const actor of [p,q]) {cancelMotion(actor);actor.tapTicks=actor.forward=actor.motion=0;}
      if(g.teams)for(const team of g.teams)team.held=team.tag=null;
      delete q.effects.stun;delete q.effects.ice;
      g.scene={owner:i,kind,age:0,duration:D[kind],center,dir:p.dir};
      emit(g,kind,i);return;
    }
    switch(p.id) {
      case 0:
        g.cars.push({owner:i,x:-36,hit:false,back:false,wait:0,total:0});emit(g,"car",i);break;
      case 1:apply(p,"overtime");emit(g,"stretch",i);break;
      case 2:p.skill="hook";p.attack="hook";p.age=0;p.hit=false;break;
      case 3:apply(p,"quad");emit(g,"quad",i);break;
      case 4:randomSkill(g,i,true);randomSkill(g,i,true);break;
      case 5:
        p.line=rnd(g,B.toasts.length);apply(p,"toast");emit(g,"toast",i,{line:p.line});break;
      case 9:apply(p,"blink");emit(g,"blink",i);break;
      case 10:
        p.helper={x:inside(p.x+115*p.dir),dir:p.dir};
        apply(p,"summon"); emit(g,"summon",i); break;
      case 11:
        apply(p,"hide");p.walk=0;emit(g,"sms",i,{direction:p.dir});break;
      case 12:p.small=true;emit(g,"mini",i);break;
      case 13:apply(p,"cow");emit(g,"cow",i);break;
      case 14: {
        const debt=S.mortgage*(1+S.rate/100);
        q.hp+=S.mortgage;
        q.loan={debt,rate:S.rate,remaining:S.payments,installment:debt/S.payments,next:S.paymentEvery};
        emit(g,"loan",i);notice(g,1-i,"Ипотека одобрена! +"+S.mortgage);break;
      }
      case 15:
        p.roar=240;p.line=g.voice;g.voice=(g.voice+1)%5;
        emit(g,"shout",i);hits.push([i,"shout",p.x,130,{ultimate:true}]);break;
      case 17:
        p.prayer=hz; p.judgment=3*hz; p.walk=p.buffer=0; p.duck=p.guard=false; break;
      case 18:
        p.scent=rnd(g,B.scents.length); p.buff=B.scents[p.scent].key; p.buffTime=5*hz;
        if (p.buff==="energy") p.energy=S.maxEnergy;
        break;
      case 16:apply(p,"burst");emit(g,"burst",i);break;
    }
  }
  function sequence(g) {
    const s=g.scene,i=s.owner,p=g.players[i],q=g.players[1-i];
    s.age++;
    if (s.kind==="dance") {
      // The cartwheel travels towards the defender. Only the last heel connects.
      const step=clamp((s.age-60)/65,0,1), turn=clamp((s.age-211)/29,0,1);
      p.x=s.center+s.dir*(-138+47*step+89*turn*turn);
    }
    if (s.kind==="handshake" && s.age>=95) {
      const a=clamp((s.age-95)/45,0,1);
      q.x=inside(s.center+s.dir*(55-252*a));
      q.y=Math.sin(Math.PI*a)*195;
      p.x=inside(s.center-s.dir*55);
    }
    if (s.age<s.duration) return;
    q.y=0; q.dir=q.x>=p.x?-1:1;p.dir=-q.dir;
    const dance=s.kind==="dance";
    g.scene=null;
    resolveHits(g,[[i,dance?"dance":"slam",p.x,dance?156:78,{damage:dance?S.danceDamage:S.handshakeDamage,
      stun:dance?22:42,push:dance?10:12,ultimate:true,pierce:true,launch:true}]]);
    if (dance) {p.spin=16;apply(q,"confused");}
    else emit(g,"slam",i,{x:q.x,y:20});
  }
  // Match edges are sampled even while actors are frozen. Store modifiers with
  // each edge so a released down key cannot turn an uppercut into a punch.
  function forget(p) {
    p.string=p.route="";p.transfer=p.lift=p.dropFinish=null;p.airKeys=[];
    p.edges=[];p.inputs=[];p.intent=null;
    p.motion=p.forward=p.tapTicks=p.buffer=p.cmd=0;
    p.precise=p.kickAt=p.guardAt=-100;
    p.reserveHold=null;
  }
  function release(g,i) {
    const p=g.players[i];forget(p);p.prev=p.physical=p.pressed=p.released=0;
    if(g.teams)g.teams[i].held=null;
  }
  function controls(g,p,value) {
    const raw=value&(g.teams?65535:16383), last=p.physical||0;
    p.physical=raw;p.released=last&~raw;
    let k=remap(p,raw),edge=remap(p,raw&~last);
    if((k&3)===3){k&=~3;edge&=~3;p.tapTicks=0;}
    if(edge) {
      p.edges.push([edge,k,g.tick,g.clock]);
      if(p.edges.length>L.edgeCap)p.edges.shift();
    }
    if(g.freeze)return k;
    const event=p.edges.shift();
    p.pressed=event?.[0]||0;
    p.edgeTick=event?.[2]??g.tick;
    p.edgeTime=event?.[3]??g.clock;
    p.prev=k;
    return event?event[1]:k;
  }
  function explain(g,p,name,reason="",price=0) {
    if(g.lab)p.trace={tick:g.tick,time:g.clock,name,reason,price,edge:p.edgeTick};
  }
  const grounded=["jab","body","upper","kick","low","sweep"];
  // A purchased pursuit has exactly three airborne beats. Each accepts
  // either button. The third button alone decides the landing option.
  const airBeats=[["airLight","airDrive"],["airMedium","airKnee"],["spike","airCrash"]];
  function decode(p,cmd) {
    if(p.y||p.dy){
      if(p.series?.mix&&p.airStage&&p.chased&&cmd&48){
        // Use the current move, even in startup. Rapid taps are decoded
        // again when the next confirmed cancel window actually opens.
        const beat=!p.attack?0:airBeats[0].includes(p.attack)?1:2;
        return airBeats[beat][cmd&16?0:1];
      }
      if(cmd&32&&p.airStage&&p.chased){
        if(p.attack==="airDrive")return "airKnee";
        if(p.attack==="airKnee")return "airCrash";
        if(!p.attack&&p.airStage===1)return "airDrive";
      }
      if(cmd&16){
        if(p.airStage===2&&p.attack==="airMedium")return "spike";
        if(p.airStage===2&&p.attack==="airLight")return "airMedium";
        return "airLight";
      }
      if(cmd&32)return "airMedium";
      return (cmd&64)&&p.airStage===2?"spike":"air";
    }
    return cmd&2048?"special":cmd&1024?"throw":cmd&48?(cmd&8?"upper":cmd&16?"jab":"body"):cmd&64?"kick":cmd&8?"sweep":"low";
  }
  function windows(p) {
    const c=p.contact;
    if(!p.attack || !c || c.id!==p.attackId || !["block","clean"].includes(c.outcome))return {};
    if(p.series?.mix&&p.airStage&&c.outcome==="clean"){
      if(airBeats[0].includes(p.attack))return {airMedium:[3,12],airKnee:[3,12],spike:[3,12]};
      if(airBeats[1].includes(p.attack))return {spike:[3,12],airCrash:[3,12]};
    }
    return L[c.outcome][p.attack]||{};
  }
  function buffer(g,p,k,press) {
    if(p.motionSide!==p.dir || p.y || p.dy || press&4)p.motion=p.forward=0;
    if(press&8 && !p.y && !p.dy){p.motion=18;p.motionSide=p.dir;}
    if(p.motion>0){
      p.motion--;
      if(press&(p.dir===1?2:1)){p.forward=12;p.motion=0;}
    }
    if(p.forward>0)p.forward--;
    const button=p.forward && press&48 && !p.y && !p.dy?2048:press&(16|32|64|128|1024|2048);
    if(button) {
      p.motion=p.forward=0;
      const cmd=button|(k&11);
      p.inputs.push({cmd,time:g.clock,tick:p.edgeTick});
      if(p.inputs.length>L.buffer)p.inputs.shift();
      explain(g,p,decode(p,cmd),"В буфере");
    }
    while(p.inputs.length && g.clock-p.inputs[0].time>=L.buffer) {
      // A repeated tap during wind-up can wait for this specific hit.
      if(Strings.pending(p,p.inputs[0].cmd)&&p.age<=B.motion(p.attack).last+4)break;
      if(p.airStage&&p.inputs[0].cmd&48&&["airLight","airMedium","airDrive","airKnee"].includes(p.attack)&&p.age<=13)break;
      if(p.attack==="airCrash"&&p.inputs[0].cmd&32&&p.age<22)break;
      const entry=p.inputs.shift();explain(g,p,decode(p,entry.cmd),"Окно закрыто");
    }
  }
  function inputAttack(g,i,k,press) {
    const p=g.players[i],q=g.players[1-i];
    if(p.attack && ++p.age>=moves[p.attack][2]){
      p.attack="";p.route=p.string="";p.contact=null;p.transfer=null;p.airKeys=[];p.advance=null;p.finishWindow=p.airStage=0;
    }
    if(p.airStage&&p.airKeys?.length){
      for(const entry of p.airKeys)p.inputs.push({...entry,time:g.clock});
      p.airKeys=[];
    }
    buffer(g,p,k,press);
    if(!p.inputs.length || p.guard || p.lock || p.fly>L.fly.travel.length-L.fly.cancel)return;
    const entry=p.inputs[0],cmd=entry.cmd, from=p.attack;
    let name=decode(p,cmd), auto=false;
    const confirmed=p.contact?.id===p.attackId && p.contact.outcome==="clean";
    const dt=p.age-(p.contact?.age??p.age),simple=g.simple?.[i];
    const path=Strings.pending(p,cmd);
    // A fifth light is not a cancel. Even two jabs without a named string
    // must leave a real gap before the next light can restart pressure.
    if(!p.y&&Strings.button(cmd)==="L"&&!path&&
       (p.route==="LLLL"||!from&&g.clock<p.lightReady)){
      p.inputs.shift();explain(g,p,"Лёгкая серия","Восстановление");return;
    }
    const finish=p.dropFinish;
    if(finish&&!p.y&&!from&&cmd&32&&g.clock<=finish.until&&
       p.series?.id===finish.series&&q.stun&&q.knocked&&!q.y){
      name="groundSmash";p.dropFinish=null;p.inputs.length=1;
    }
    if(path){
      // Misses and blocks may continue choreography, never the damage count.
      // Let the entire live hitbox finish before cancelling a whiff.
      const beat=p.age-(p.contact?.age??B.motion(from).last);
      if(beat<(confirmed?3:p.contact?5:1))return;
      if(beat>11){p.inputs.shift();return;}
      name=Strings.next(p.id,path,simple);
      auto=!!simple || (path!=="LL" && path!=="LLH");
    }else if(p.series?.stringEnd&&!p.series.route)return;
    else if(g.simple?.[i] && cmd&16 && !(cmd&8) && !p.y && from) {
      if(!confirmed || !["jab","body"].includes(from)){
        if(p.hit)p.inputs.shift();return;
      }
      name=from==="jab"?"body":"kick";
      if(close(p,q)>moves[name][3]+(name==="body"?16:0)){p.inputs.shift();return;}
      auto=true;
    }
    let route=windows(p)[name];
    if(p.series?.route&&route&&p.airStage)route=[3,12];
    if(from && !path) {
      const landingKick=name==="kick"&&p.wallReady&&!p.y;
      if(!landingKick && (!route || dt<route[0] || dt>route[1]))return;
      if((name==="jab" && p.repeatedJab) || (p.y && (!p.airStage || !q.stun)) ||
          (name==="special" && !L.offensive.includes(special(p,cmd)))) {
        p.inputs.shift();explain(g,p,name,"Переход закрыт");return;
      }
    }
    p.inputs.shift();
    let price=0;
    if((path&&path.endsWith("L"))||from==="jab"&&name==="jab"){
      const fee=L.pressure.cost;
      if(!funded(p,fee)){
        notice(g,i,"Серия · нужно "+fee+" энергии",false,32);
        explain(g,p,name,"Мало энергии");return;
      }
      price=spend(p,fee);p.catchBreath=g.clock+18;
    }
    if(name==="special") {
      const [fee,cooldown]=cost(p,cmd);
      if(!funded(p,fee)||p.cooldown) {
        if(!p.cooldown)notice(g,i,"Нужно "+fee+" энергии",false,42);
        explain(g,p,special(p,cmd),p.cooldown?"Перезарядка":"Энергия "+Math.floor(p.energy)+" / "+fee);return;
      }
      price=spend(p,fee);
      const skill=p.skill=special(p,cmd);
      name=skill==="random"?"toss":moves[skill]?skill:"fire";
      if(skill==="stretch"){p.stretch=D.stretch;emit(g,"stretch",i);}
      if(skill==="teleport"){
        const behind=-q.dir;
        p.origin=p.x;p.flash=24;q.turnDelay=18;
        q.x=clamp(q.x,S.left+(behind<0?100:0),S.right-(behind>0?100:0));
        p.x=q.x+behind*100;p.dir=-behind;emit(g,"teleport",i);
      }
      if(["whip","laugh","fold"].includes(skill))emit(g,skill,i);
      p.cooldown=p.cooldownFull=cooldown;
      if(!g.notices[i]?.big || g.tick-g.notices[i].tick>60)notice(g,i,titles[skill],false,54);
    }else{
      p.skill="";
      if(p.id===6 && name!=="throw")emit(g,"capoeira",i);
      if(["jab","body","upper"].includes(name)){
        const signature={2:"moustache",3:"anime",7:"slap",13:"saber"}[p.id];
        if(signature)emit(g,signature,i);
      }
    }
    p.repeatedJab=from==="jab" && name==="jab";
    p.wallAim=name==="spike" && !!(cmd&(p.dir===1?2:1));
    p.advance=route?.[2]&&!path&&!auto?from:null;
    p.assisted=auto;p.command=entry.tick;p.intent=null;p.linked=!!from;
    p.attack=name;p.age=0;p.hit=false;p.walk=p.landing=p.tapTicks=p.fly=p.wallReady=0;p.duck=name==="sweep";
    p.attackId++;p.contact=null;p.follow=p.finishWindow=0;
    p.route=path||(!from&&!p.series&&!p.y&&!p.dy?Strings.button(cmd):"");
    p.string=p.route;
    p.stringId=p.attackId;
    // Keep this cel track through recovery even if a block, release or miss
    // invalidates the logical string. No hit permission is read from it.
    p.strikeBeat=p.string.length||(from&&grounded.includes(name)?2:0);
    if(aerial.includes(name))p.chase=0;
    if(name==="spike"||name==="airCrash")p.airStage=0;
    explain(g,p,name,auto?"Простая серия":"",price);
    if(auto)emit(g,"simple",i,{attack:name});
  }
  function funded(p,cost) {return p.buff==="energy" || p.energy>=cost;}
  function spend(p,cost) {if(p.buff==="energy")return 0;p.energy-=cost;return cost;}
  function cancelMotion(p) {
    p.roll=p.clash=p.slide=0;
    p.follow=p.chase=p.airStage=p.finishWindow=p.dashLeft=p.tapTicks=0;
    p.softLand=p.wallFlight=p.spiked=false;p.lock=p.fly=p.wallReady=p.pushOff=0;p.advance=null;forget(p);
    p.motion=p.forward=p.buffer=p.cmd=0;
  }
  function linked(p,link) {
    return p.attack===link.from && p.contact?.id===p.attackId && p.contact.outcome===link.outcome;
  }
  function canFollow(p) {
    return !!p.follow && linked(p,L.follow) && !p.chased && !p.horse && !p.big &&
      p.id!==10 && !p.effects.ice && !p.stun && (p.energy>=L.follow.cost || p.buff==="energy");
  }
  function pursue(g,i,press) {
    const p=g.players[i],q=g.players[1-i];
    if (press&4 && canFollow(p) && q.stun && !q.effects.breakFree && q.hp) {
      if(p.buff!=="energy")p.energy-=L.follow.cost;
      const queued=p.edges;
      cancelMotion(p);p.edges=queued;p.walk=0;p.chase=6;p.airStage=1;p.chased=p.flyUsed=true;
      if(p.series)p.series.pursuit=true;
      explain(g,p,"Подхват","",p.buff==="energy"?0:L.follow.cost);
      p.attack="";p.dy=L.follow.dy;p.dx=L.follow.dx*p.dir;
      emit(g,L.follow.next,i,{y:0,direction:p.dir});
      return true;
    }
    if(press&4)explain(g,p,"Подхват",!funded(p,L.follow.cost)?"Энергия "+Math.floor(p.energy)+" / "+L.follow.cost:"Окно закрыто");
    p.follow--;
    return false;
  }
  function quickStep(g,i,k,press){
    const p=g.players[i],q=g.players[1-i],dir=k&3;
    if(p.tapTicks && (!--p.tapTicks || p.tapSide!==p.dir))p.tapDir=0;
    if(dir===3 || k&512 || p.y || p.guard || p.attack || p.duck || (q.x-p.x)*p.dir<0)p.tapTicks=0;
    if(!p.dashLeft && (press&3) && dir && free(p) && !(k&~3) && !p.motion && !p.forward && !p.guard){
      const sign=dir===2?1:-1,s=sign===p.dir?L.step:L.back;
      if(p.tapTicks && p.tapDir===dir && p.tapSide===p.dir && funded(p,s.cost)){
        p.dashDir=sign;p.dashSide=p.dir;
        p.dashLeft=s.travel.length;p.tapTicks=0;
        const price=spend(p,s.cost);explain(g,p,"Шаг","",price);
        emit(g,"quick",i,{direction:sign,y:0,price});
      }else{p.tapDir=dir;p.tapTicks=L.step.double+1;p.tapSide=p.dir;}
    }
    if(!p.dashLeft)return false;
    const s=p.dashDir===p.dashSide?L.step:L.back,age=s.travel.length-p.dashLeft;
    if((age>=s.cancel && press&(240|1024|2048)) || (age>=s.block && k&256)){
      p.dashLeft=0;return false;
    }
    const distance=s.travel[age],space=(q.x-p.x)*p.dashDir;
    const real=space>0 && q.y<S.crossHeight && !q.effects.hide?Math.min(distance,Math.max(0,space-S.spacing)):distance;
    p.walk=p.dashDir*real;p.guard=p.duck=p.smoking=false;p.x=inside(p.x+p.walk);
    if(!(--p.dashLeft) || real<distance || p.x===S.left || p.x===S.right){
      p.dashLeft=0;p.brake=5;emit(g,"brakeStep",i,{y:0,direction:p.dashDir});
    }
    return true;
  }
  function flight(g,i,k,press) {
    const p=g.players[i],f=L.fly;
    if(press&512 && k&3 && p.y>f.height && !p.attack && !p.flyUsed && !p.chase && !p.airStage &&
        !p.big && !p.horse && p.id!==10 && funded(p,f.cost)){
      p.flyUsed=true;p.fly=f.travel.length;p.flyDir=k&2?1:-1;
      const apex=clamp(p.dy/S.gravity,0,7);
      const lead=Math.max(0,p.dy*apex-S.gravity*apex*(apex-1)/2);
      p.dy=clamp(p.dy,-f.limit,f.limit);
      const price=spend(p,f.cost);
      emit(g,"airDash",i,{direction:p.flyDir,price,lead});explain(g,p,"Рывок","",price);
    }
    if(p.fly)p.dx=p.flyDir*f.travel[f.travel.length-p.fly];
    else if(p.flyUsed && !p.chased && !p.attack)p.dx=clamp(p.dx,-S.sprint,S.sprint)*.8+((k&2?1:0)-(k&1?1:0))*S.speed*.2;
  }
  function escape(p,q){
    delete p.effects.stun;delete p.effects.ice;delete p.effects.pull;delete p.effects.tether;
    p.stun=p.hurtTicks=p.dx=p.control=0;p.guard=p.knocked=false;
    apply(p,"breakFree");cancelMotion(p);
    q.series=q.dropFinish=q.lift=q.transfer=null;q.airKeys=[];
    q.follow=q.airStage=q.finishWindow=0;q.contact=null;q.inputs=[];
    q.combo=q.chain=0;
  }
  function defense(g,i,k,press){
    const p=g.players[i],q=g.players[1-i],e=p.effects,t=g.clock;
    if(press&256){p.guardAt=p.edgeTime;p.precise=t;}
    if(press&64)p.kickAt=p.edgeTime;
    const burst=L.burst,c=L.push;
    if(p.stun && press&320 && Math.abs(p.guardAt-p.kickAt)<=burst.tolerance &&
        t-Math.min(p.guardAt,p.kickAt)<=burst.tolerance+1){
      p.guardAt=p.kickAt=-100;
      if(p.hp && !p.broken && !e.breakFree && !e.guardBreak && !p.blocked && !p.captive &&
         p.control>=burst.after && funded(p,burst.cost)){
        const price=spend(p,burst.cost);p.broken=true;
        if(g.teams)g.teams[i].broken=true;
        escape(p,q);p.pushOff=1;p.spin=4;
        emit(g,"release",i,{price});explain(g,p,"Разрыв","",price);return true;
      }
      explain(g,p,"Разрыв",p.energy<burst.cost?"Нужно 60 энергии":"Выход закрыт");
    }
    if(press&1024 && k&256 && !(k&512) && p.stun && p.blocked) {
      if(p.pushUntil>=t && p.guard && !e.guardBreak && !p.pushLock && close(p,q)<=c.range && funded(p,c.cost+1)){
        const price=spend(p,c.cost);p.pushLock=c.lock;p.pushOff=1;p.dx=0;
        emit(g,"repel",i,{price});explain(g,p,"Оттеснение","",price);
      }else explain(g,p,"Оттеснение","Нет дистанции, окна или ресурса");
    }
    return false;
  }
  function separate(p,q) {
    if(!p.pushOff)return;
    const d=p.x<q.x?-1:1,step=L.push.travel[p.pushOff-1],px=p.x,qx=q.x;
    p.x=inside(px+d*step/2);q.x=inside(qx-d*(step-Math.abs(p.x-px)));
    p.x=inside(px+d*(step-Math.abs(q.x-qx)));
    if(++p.pushOff>L.push.travel.length)p.pushOff=0;
  }
  function act(g,i,k) {
    const p=g.players[i],q=g.players[1-i],e=p.effects,press=p.pressed;
    p.sprint=false;
    if(p.clash)p.clash--;
    if(!p.y&&!p.attack&&!p.stun){p.vanished=p.rushed=false;}
    for(const key of ["brake","pushLock","wallReady","turn","lock"])if(p[key])p[key]--;
    if(!p.stun){
      if(g.lab && (p.control || p.blocked)){p.freeAt=g.tick;p.freeTime=g.clock;}
      p.control=0;p.captive=p.blocked=false;
    }
    if(!q.stun && p.series){p.dropFinish=p.lift=null;p.lastSeries=p.series.count;p.series=null;p.chased=p.bounced=false;}
    if(defense(g,i,k,press))return;
    if (p.chain>0 && !--p.chain) {
      p.combo=0;p.gap=false;if(!p.series)p.chased=p.bounced=false;p.finishWindow=p.airStage=p.follow=0;
    }
    if (p.prayer && !p.stun) return;
    // A deliberate grab or pursuit trades the remaining milk volleys for
    // control. Don't let a held direction, a hit or a failed paid input do it.
    if(g.formCombat&&e.cow&&!p.milkMelee&&!p.stun&&!p.lock&&!e.ice&&!(k&256)){
      const grab=!(k&512)&&((press&1024)||((k&48)===48&&press&48));
      const seek=(k&512)&&!q.effects.hide&&((press&2048)&&funded(p,18)||(press&1024)&&g.power[i]>=100);
      if(grab||seek){
        p.milkMelee=true;
        g.shots=g.shots.filter(s=>s.owner!==i||s.kind!=="milk");
        notice(g,i,"Ближний бой",false,32);
      }
    }
    if (e.hide || e.summon || e.cow&&!p.milkMelee || e.burst) {p.walk=0;p.smoking=false;return;}
    if(Duel.recover(g,i,k))return;
    if(Duel.command(g,i,k))return;
    if (p.stun) {
      p.x+=p.dx;if(!p.wallFlight)p.dx*=.89;p.smoking=false;
      if (e.pull) p.x+=(q.x+q.dir*96-p.x)*.24;
      if(e.tether)p.x+=Math.sign(q.x-p.x)*Math.min(13,Math.max(0,close(p,q)-S.spacing));
      return;
    }
    if (p.spin) {p.spin--;return;}
    if(Duel.advance(g,i,k))return;
    if (p.landing) p.landing--;
    if(p.follow && pursue(g,i,press))return;
    if(press&4 && p.attack==="upper" && !p.contact)explain(g,p,"Прыжок","Нажми снова при попадании");
    flight(g,i,k,press);
    if (p.chase)p.chase--;
    if (p.airStage && (!q.stun || q.effects.breakFree)){
      p.airKeys=[];p.airStage=p.finishWindow=0;
    }
    if (quickStep(g,i,k,press))return;
    if(!p.attack && p.lock && p.softLand)p.guard=!!(k&256) && !p.manaLock && !e.guardBreak && p.energy>0;
    if(!p.attack && !p.lock){
      if(!p.turnDelay && !p.airStage) p.dir=q.x>=p.x?1:-1;
      p.guard=!!(k&256) && !p.y && !p.manaLock && !e.guardBreak && p.energy>0;
      p.duck=!!(k&8) && !p.y;p.walk=0;
      if (p.id===11 && k===8192 && !p.y && !e.smokeLock && !p.exhausted && p.smokeLeft>0 && p.hp<S.baseHP) {
        if (!p.smoking) emit(g,"smoke",i);
        p.smoking=true;
        const used=Math.min(p.energy,S.smokeCost/hz), amount=Math.min(p.smokeLeft,used*S.smokeHeal/S.smokeCost);
        p.energy-=used;p.smokeLeft=Math.max(0,p.smokeLeft-amount);heal(p,amount);
        if (!p.energy || !p.smokeLeft || p.hp>=S.baseHP) {p.smoking=false;p.exhausted=true;}
        return;
      }
      if (!(k&8192)) p.exhausted=false;
      p.smoking=false;
      if (!p.guard && !p.y && !p.duck) {
        const d=(k&2?1:0)-(k&1?1:0);
        const running=d && k&512 && p.energy>=G.run;
        let speed=running?S.sprint:S.speed;
        if (p.buff==="speed") speed*=1.6;
        speed*=p.id===10?S.heavySpeed:p.id===16?S.sokolovSpeed:1;
        speed*=e.slow?S.miniSlow:e.assistSlow?p.slowFactor:1;
        speed*=e.quad?S.quadSpeed:e.blink?S.blinkSpeed:e.demon?S.demonSpeed+S.demonSway*Math.sin(g.tick*.37):e.chicken?S.chickenSpeed:1;
        p.walk=d*speed;
        p.sprint=!!running;
        if (running && p.buff!=="energy") p.energy-=G.run;
        p.x+=p.walk;

        if (press&4) {
          p.dy=p.horse?S.horseJump:p.id===10||p.big?S.heavyJump:S.jump+(e.quad?S.quadJumpBonus:0);
          p.dx=p.walk;
        }
      }
    }
    inputAttack(g,i,k,p.pressed);
    if(p.fly)p.fly--;
    const stride=L.clean[p.advance]?.[p.attack]?.[2]?.[p.age]||0;
    if(stride && p.id!==3)p.x+=p.dir*Math.min(stride,Math.max(0,(q.x-p.x)*p.dir-S.spacing));
    const travel=p.attack?Strings.step(p,moves[p.attack][1]):0;
    if(travel)p.x+=p.dir*Math.min(travel,Math.max(0,(q.x-p.x)*p.dir-106));
    if(p.finishWindow && !--p.finishWindow)p.airStage=0;
    if ((p.attack==="dash" && p.age>=5 && p.age<18 && !p.hit) ||
       (p.id===3 && ["jab","body"].includes(p.attack) && p.age<moves[p.attack][1]))
      p.x+=p.dir*Math.min(14,Math.max(0,close(p,q)-S.spacing));
    if (p.id===6 && p.attack==="kick" && p.age<9)
      p.x+=p.dir*Math.min(6,Math.max(0,(q.x-p.x)*p.dir-S.spacing));
    if (!(g.clock<p.catchBreath) && !p.guard && !p.fly && !(k&512 && (p.walk || p.flyUsed))) p.energy=Math.min(S.maxEnergy,p.energy+G.regen);
  }
  function loseHP(p,q,damage) {
    const absorbed=Math.min(q.horse,damage), before=q.hp;
    q.horse-=absorbed;q.hp=Math.max(0,q.hp-(damage-absorbed));
    if(p.buff==="vampire" && p.hp) heal(p,(before-q.hp)/2);
  }
  function leg(p,a){return kicks.includes(a) || (p.id===6 && ["jab","body","airLight","airMedium"].includes(a));}
  function register(g,i,a,o) {
    const p=g.players[i],q=g.players[1-i];
    if(p.combo && !q.stun)p.gap=true;
    p.combo++;p.chain=M.comboWindow;
    const h=p.series??={id:++g.serial,owner:i,count:0,types:[],manual:0,air:false,extended:false,first:g.clock};
    const manual=o.attackId!==undefined && !o.auto && o.command!==undefined && !o.assist;
    const duplicate=h.types.includes(a);
    h.count++;
    if(manual && h.last!==o.command){
      if(!duplicate)h.types.push(a);
      if(h.last!==undefined)h.manual++;
      if(h.level!==undefined && h.level!==!!p.y)h.air=true;
      h.level=!!p.y;h.last=o.command;
    }
    if(o.auto)h.auto=true;
    if(o.assist)h.assisted=true;
    if(h.count===S.maxChain)h.extended=!!(manual && !h.auto && h.air && h.types.length>=4 && h.manual>=3);
    // A single, confirmed sixth beat. Any other hit here still ends the chain.
    if(h.count===S.maxChain&&o.string==="LLLLH")h.stringEnd=true;
    h.done=h.count>=L.limit || (h.count>=S.maxChain && !h.extended && !h.stringEnd) ||
      (h.count>S.maxChain && (duplicate||!manual));
    // The last rising hit of a six-beat string gets one short opportunity
    // to buy a chase. Without it the normal combo end protection still fires.
    if(o.string==="LLLLHH"&&(a==="upper"||a==="sweep")&&h.count===6){
      h.done=false;h.reserve=g.clock+10;
    }
    if(h.mix){
      const beat=h.count-h.takeoff-2;
      if(beat===2)h.heavy=a==="airCrash";
      const valid=beat===-1?a===h.route:airBeats[beat]?.includes(a);
      // A landing strike, assist, duplicate or unplanned move ends the
      // extension. None of them opens a fourth air beat or a new chase.
      h.done=!manual||!valid||a==="spike";
    }else if(h.route||h.heavy){
      const follow=h.count-h.takeoff-1;
      if(follow===1&&a==="airDrive")h.heavy=true;
      const expected=[h.route,...(h.heavy?["airDrive","airKnee","airCrash","groundSmash"]:
        ["airLight","airMedium","spike"])][follow];
      h.done=a!==expected||!manual||a==="spike"||a==="groundSmash";
    }else if(a==="airDrive"&&manual&&p.chased&&p.airStage){
      h.takeoff=h.count-2;h.heavy=true;h.done=false;
    }
    q.control=h.count;
    return h.count;
  }
  function hit(g,i,a,x,y,o={}) {
    const p=g.players[i],q=g.players[1-i],e=q.effects;
    const kick=leg(p,a)||o.helper===6;
    const pool=a==="puddle", rapid=a==="milk"||a==="chip";
    if (e.hide || e.breakFree || (q.small && !kick) || (o.assist && p.series?.assisted)) return;
    const hp=q.hp,armor=q.horse,energy=q.energy,before=p.hp;
    let angerBonus=0;
    if(g.lab && q.freeTime!==undefined && !rapid && !pool){
      const size=g.clock-q.freeTime;
      q.windowSize=size<=S.maxStun?size:0;q.windowTick=g.tick;
      delete q.freeTime;
    }
    const base=o.damage ?? moves[a][4];
    const pierce=o.pierce || ["throw","grapple","car","shout","puddle","banana","hook"].includes(a);
    if(Duel.reject(g,i,a,o,pierce))return;
    const blocked=!pierce && !q.turnDelay && q.guard &&
      (q.y>0|| (a==="overhead"? !q.duck:y>60 || q.duck));
    const launcher=o.string==="HHHH";
    const launch=B.launcher(a,o)||o.launch||["spike","airCrash","groundSmash","car"].includes(a);
    const high=launch || base>=S.heavyHit;
    const precise=!!(blocked && !rapid && !pool && !o.ultimate && !o.mode?.match(/pool|pulse|trap|bomb|drop/) &&
      g.clock-q.precise<L.perfect.ticks && g.clock-q.perfectAt>=L.perfect.lock);
    let shattered=false;
    let damage=base, push=o.push ?? (launch?10:4);
    let stun=o.stun ?? (launch?32:a==="jab"?15:17);
    const finish=o.string && Strings.title(p.id,o.string);
    if(o.string?.length>1 && !launch){
      if(!finish||o.string==="LLLL"){push=2.3;stun=20;}
      else push=11;
    }
    if (blocked) {
      damage=0;
      const drain=rapid?base*G.perDamage:G.base+base*G.perDamage+(high?G.heavy:0);
      if(q.buff!=="energy")q.energy=Math.max(0,q.energy-drain*(precise?L.perfect.rate:1));
      if(precise){q.perfectAt=g.clock;q.precise=-100;}
      push=rapid?0:3;stun=rapid?0:precise?L.perfect.stun:8;
      if(!rapid) {
        q.blocked=true;q.control=0;p.series=null;
        q.pushUntil=(!o.ultimate && o.attackId!==undefined)?g.clock+L.push.last:-1;
      }
      if (!q.energy) {
        q.guard=false;q.manaLock=true;shattered=true;q.blocked=false;
        apply(q,"guardBreak");stun=D.guardBreak;
        notice(g,1-i,"ЩИТ РАЗБИТ",false,52);emit(g,"break",1-i);
      }
    } else {
      if (!pool && !rapid && !o.ultimate) {
        const n=register(g,i,a,o);
        p.repeats=p.lastMove===a?p.repeats+1:0;p.lastMove=a;
        if (!o.assist && p.repeats<M.repeatLimit) gain(p,p.repeats?M.repeated:M.hit+base*M.damage+(n>S.maxChain?0:M.combo*Math.min(M.comboBonusLimit,n-1)));
        damage=n>S.maxChain?Math.max(1,Math.round(base*(L.scaling[n-S.maxChain-1]??.32))):
          Math.max(2,Math.round(damage*Math.max(S.comboFloor,1-(n-1)*S.comboFalloff)));
        if (!o.assist && p.id===7) {angerBonus=B.aggression.spend(p);damage+=angerBonus;}
      }
      if (!pool && !rapid && !o.ultimate && !o.assist && p.id===10) damage*=S.heavyPower;
      if (a==="perfume") {damage=base;q.poison=5*hz;}
      if (a==="lightning") q.bolt=26;
      else if (p.censer && !pool && !rapid) damage+=5;
      if (p.buff==="power") damage*=2;
      if (p.effects.demon) damage*=S.demonPower;
      if (p.effects.weak) damage*=S.resist;
      if (p.effects.overtime || p.effects.chicken) damage*=S.buffPower;
      if (p.big) damage*=S.giantPower;
      if(!o.assist&&!pool&&!rapid&&!o.ultimate){
        if(g.spark[i])damage=Math.ceil(damage*1.2);
        if(g.teams?.[i].last)damage=Math.ceil(damage*1.15);
      }
      if(o.assist){
        damage=base;
        if(o.helper===2){apply(q,"tether",6);push=0;}
        if(o.helper===9||o.helper===12){apply(q,"assistSlow",o.helper===9?54:36);q.slowFactor=o.helper===9?.8:.75;}
      }
      if (e.demon) damage*=S.resist;
      if (a==="car") damage=Math.min(base,damage);
      if (a==="fire" && o.skill==="drain" && p.hp && (p.drained||0)<S.drainCap) {
        const amount=Math.min(S.drainHeal,S.drainCap-(p.drained||0));
        heal(p,amount);p.drained=(p.drained||0)+amount;
      }
      if (a==="burp" || a==="bag") apply(q,"slow");
      if (a==="ice") apply(q,"ice");
      if (a==="hook") {apply(q,"pull",S.pull);push=0;stun=S.hookStun;}
      if (a==="fold") {stun=S.foldStun;push=S.foldPush;}
      if (a==="car") {push=14;stun=S.carStun;q.duck=false;}
      if (a==="shout") stun=hz;
      if (a==="laugh" || a==="taxi" || a==="chair") push=17;
      if (!rapid && !pool) {
        q.walk=q.buffer=0;q.guard=q.blocked=false;q.attack="";
        q.captive=["slam","throw","grapple","dance"].includes(a);
        q.reaction={attack:a,height:y-q.y,at:g.clock};
        if(a==="jab"||o.string==="LLLL")p.lightReady=g.clock+stun+L.pressure.rest;
        if(o.ultimate)q.control=0;
        cancelMotion(q);q.landing=q.spin=0;
        q.smoking=false;
        if (damage>=S.smokeInterrupt) apply(q,"smokeLock");
      }
      loseHP(p,q,damage);
      if (launch || !q.hp) q.dy=a==="car"?11:7;
      if(launcher){
        q.dy=14;stun=40;push=5;
        if(a==="upper"&&!p.big&&!p.horse&&p.id!==10)p.follow=L.follow.last;
        emit(g,"launcher",i,{x:q.x,y:q.y+100,direction:p.dir});
      }else if (a==="upper") {
        q.dy=12;
        if (p.attack===a && !p.chased && !p.series?.done && q.hp && !p.big && !p.horse && p.id!==10)
          p.follow=L.follow.last;
      }else if(L.lift[a]){
        const spec=L.lift[a];stun=spec.stun;
        if(p.airStage && p.chased && q.hp){
          p.finishWindow=L.finish.last;p.airStage=2;p.dx=spec.dx*p.dir;
          q.dy=spec.dy;push=4;
          if(p.series?.route||p.series?.heavy){
            p.dy=q.dy;p.dx=p.dir*2.7;
            p.finishWindow=13;stun=19;push=3;
          }
        }
      } else if(a==="airCrash"){
        // Both descend on the same beat. Keep the optional fourth input
        // until the boots touch down, never apply a free landing hit.
        q.spiked=true;q.wallFlight=false;q.dy=-Math.max(17,q.y/6);
        p.dy=-Math.max(14,p.y/7);p.dx=0;push=1.5;stun=31;
        if(p.series?.heavy)p.dropFinish={series:p.series.id,until:g.clock+19};
      } else if(a==="groundSmash"){
        q.dy=5;push=13;stun=16;
        emit(g,"smash",i,{x:q.x,y:38,direction:p.dir});
      } else if (a==="spike") {
        q.spiked=true;q.wallFlight=p.wallAim;
        q.dy=p.wallAim?L.wall.up:L.wall.drop;push=p.wallAim?L.wall.speed:L.wall.push;
        p.airStage=0;p.dy=Math.min(-3,p.dy);
      }
      if (!pool && !rapid) q.knocked=a==="car" || a==="slam" || a==="spike" || a==="airCrash" || a==="groundSmash";
    }
    const sign=a==="car"?(o.back?-1:1):a==="fold"?p.dir:q.x>=x?1:-1;
    if (rapid && !(blocked && q.manaLock)) {
      q.x=inside(q.x+sign*push);
    } else if (!pool) {
      // Limit consecutive stun even for simultaneous and overlapping attacks.
      const cap=stunLimit(p.series);
      stun=Math.max(0,Math.min(stun,cap-q.hurtTicks));
      if (stun>0) {
        apply(q,"stun",stun);q.stun=e.stun;
        if (e.ice) e.ice=Math.min(e.ice,q.stun);
      }
      q.dx=push*sign;
      if (a==="fold" && !blocked) apply(q,"foldPush",S.foldTravel);
      if (!blocked && (p.series?.done || q.hurtTicks>=cap-1)) {
        apply(q,"breakFree",D.breakFree+Math.min(q.stun,16));
        p.airStage=p.finishWindow=p.follow=0;
        q.stun=e.stun=Math.min(q.stun,16);delete e.ice;
        p.lastSeries=p.series?.count||0;p.series=null;p.combo=p.chain=0;
      }
      g.freeze=Math.max(g.freeze,blocked?1:launch?5:3);
    }
    Duel.contact(g,i,a,blocked,hp-q.hp,o);
    const dir=o.v?Math.sign(o.v):sign;
    const contactX=q.x-dir*(q.small?21:q.big?50:36),cy=clamp(y,q.y+8,q.y+height(q)-6);
    g.fx={attack:a,x:contactX,y:470-cy,tick:g.tick,blocked,id:p.id,heavy:launch&&!blocked};
    if(!blocked&&!pool&&!rapid){p.displayCount=p.combo||p.lastSeries||0;p.displayAt=g.clock;}
    // Keep each contact, including both halves of a simultaneous trade.
    emit(g,"hit",i,{attack:a,string:blocked?"":o.string,finish:blocked?"":finish,x:q.x,y:cy,blocked,damage,streak:!blocked&&!pool&&!rapid&&!o.ultimate?p.series?.count:0,contactX,target:1-i,instance:o.attackId??o.source??p.attackId,
      material:g.arena,deltaHP:hp-q.hp,armor:armor-q.horse,drain:energy-q.energy,heal:p.hp-before,
      direction:dir,force:[q.dx,q.dy],counter:!!o.counter&&!blocked,precise:precise&&!shattered,shattered,
      rapid,charged:angerBonus>0,angerBonus,launch:g.fx.heavy});
    return !blocked && !rapid && !pool;
  }
  function resolveHits(g,hits) {
    Duel.meet(g,hits);
    // Both fighters earn their existing combo bonus on a trade. Interrupt
    // their chains only after scoring every contact from this same frame.
    let interrupted=0;
    const hurt=[0,0];
    for (const h of hits) {
      const victim=1-h[0],hp=g.players[victim].hp;
      const clean=hit(g,...h),id=h[4]?.attackId;
      hurt[victim]+=Math.max(0,hp-g.players[victim].hp);
      const p=g.players[h[0]];
      let blocked=false;
      if(id!==undefined && id===p.attackId && p.attack===h[1]) {
        const event=g.events.at(-1);
        blocked=event?.kind==="hit" && event.tick===g.tick && event.owner===h[0] && event.blocked;
        p.contact={id,age:p.age,outcome:clean?"clean":blocked?"block":"immune"};
        if(!clean){
          p.string="";
          if(p.transfer){p.transfer=null;p.airKeys=[];}
        }
      }
      Duel.after(g,h[0],h[1],clean,blocked,h[4]||{});
      if (clean) interrupted|=1<<(1-h[0]);
    }
    // A trade charges the NEXT strike on either seat. Resolve both blows
    // before crediting HP loss, including damage from cinematics and assists.
    for(let i=0;i<2;i++)B.aggression.hurt(g.players[i],hurt[i]);
    for (let i=0;i<2;++i) if (interrupted&(1<<i)) {
      const p=g.players[i];
      p.combo=p.chain=0;
      p.follow=p.airStage=p.finishWindow=0;p.chased=p.bounced=p.gap=false;p.series=null;
      if(p.contact)p.contact.outcome="interrupted";
    }
  }
  function reach(p){
    const a=p.attack,m=moves[a];
    return p.stretch && grounded.includes(a)?S.reach:m[3]*(p.big?S.giantReach:1)
      +(a==="jab"||a==="body"?(S.handReachBonus[p.id]||0):0);
  }
  function detect(g,i,hits) {
    const p=g.players[i], q=g.players[1-i], a=p.attack,m=moves[a];
    if (p.prayer && !--p.prayer) {
      p.censer=true;
      hits.push([i,"lightning",p.x,150+q.y,{ultimate:true,pierce:true}]);
    }
    if (a==="tea" && !p.hit && p.age>=m[1]) {p.tea=6*hz;p.hit=true;}
    if (!m || !m[4] || p.hit || p.age<m[1]) return;
    if(p.age===B.motion(a).last+1 && m[3]){
      const short=Math.ceil(close(p,q)-reach(p));
      p.string="";
      if(p.transfer){p.transfer=null;p.airKeys=[];}
      emit(g,"miss",i,{attack:a,direction:p.dir,short});
      explain(g,p,a,q.small?"Достань ногой":short>0?"Не хватило "+short+" ед.":"Промах по высоте");
    }
    if (!m[3]) {
      cast(g,i,a,hits);p.hit=true;return;
    }
    const d=(q.x-p.x)*p.dir;
    const h=p.y+(a==="upper"?clamp(q.y-p.y+34,m[5],B.upperTop):m[5]);
    if (p.age<=B.motion(a).last && d>=0 && d<=reach(p) && h>=q.y &&
        ((q.small && leg(p,a)) || h<=q.y+height(q)) &&
        !(["throw","grapple"].includes(a)&&(q.y||q.stun)) && !q.effects.hide) {
      p.hit=true;
      hits.push([i,a,p.x,h,{attackId:p.attackId,command:p.command,auto:p.assisted,
        string:p.stringId===p.attackId?p.string:"",counter:!!q.attack && q.age<moves[q.attack][1]}]);
    }
  }
  function stunLimit(h){
    return S.maxStun+(h?.heavy||h?.route?64:0);
  }
  function move(g,keys) {
    const ps=g.players;
    const before=ps.map(p=>p.x),speed=ps.map(p=>p.walk);
    ps.forEach((p,i)=>{
      if (p.effects.stun) p.hurtTicks++;else p.hurtTicks=0;
      // Resolving a spike closes the series immediately. Keep its landing
      // impulse until impact even if the protection has already started.
      if(p.hurtTicks>=stunLimit(ps[1-i].series)&&!(p.spiked&&p.effects.breakFree))escape(p,ps[1-i]);
      if (p.effects.foldPush) p.x=inside(p.x+Math.sign(p.dx)*S.foldSpeed);
      act(g,i,keys[i]);
      if (p.y || p.dy) {
        // Visual timestamps travel with the fighter in a replay or snapshot.
        // Do not infer the start of a jump from whichever frames got drawn.
        if(!p.y || p.flyUsed && p.dy>0 && g.events.some(e=>e.time===g.clock&&e.kind==="rebound"&&e.owner===i)){
          p.takeoff={at:g.clock,x:p.x,y:p.y,speed:p.dy,struck:!!p.stun&&!p.blocked};
        }
        if (!p.stun) p.x+=p.dx;
        p.y=Math.max(0,p.y+p.dy);p.dy-=S.gravity;
        if(p.wallFlight && (p.x<=S.left || p.x>=S.right)){
          const owner=ps[1-i],w=L.wall;
          if(!owner.bounced && owner.chain && p.y && Math.abs(p.dx)>=w.threshold){
            owner.bounced=true;if(owner.series)owner.series.wall=true;p.dx*=-w.retain;p.dy=w.dy;
            emit(g,"wall",1-i,{x:inside(p.x),y:p.y+90});
          }else p.dx=0;
          p.wallFlight=false;
        }else if(p.wallFlight)p.dx*=.89;
        if (!p.y) {
          p.touchdown={at:g.clock,x:p.x,speed:S.gravity-p.dy,
            crash:!!(p.spiked||p.knocked||p.stun&&!p.blocked||p.takeoff?.struck||p.reaction?.at>=p.takeoff?.at)};
          p.takeoff=null;
          Duel.ground(g,i,p);
          p.dy=p.dx=p.airStage=p.chase=p.finishWindow=p.buffer=0;p.wallFlight=false;
          if (p.spiked) {
            p.spiked=false;
            emit(g,"ground",1-i,{x:p.x,y:0});
          }
          if (!p.stun) p.landing=7;
          p.fly=p.flyUsed=0;
          if(aerial.includes(p.attack)){
            p.softLand=p.contact?.outcome==="clean"||p.contact?.outcome==="block";
            p.lock=p.softLand?L.landHit+1:p.attack==="airLight"?0:L.landMiss+1;
            if(p.attack==="airCrash"&&p.dropFinish){
              const last=p.inputs.find(e=>e.cmd&32);
              p.inputs=last?[{...last,time:g.clock}]:[];p.lock=0;
              p.dropFinish.until=g.clock+11;
              emit(g,"touchFinish",i,{x:p.x,y:0,direction:p.dir});
            }
            p.attack="";p.contact=null;
          }
          if(p.series?.wall){p.wallReady=7;p.lock=0;}
          if(!p.stun && !p.effects.hide && p.buff!=="ghost")emit(g,"land",i,{y:0});
        }
      }
      p.x=inside(p.x);
    });
    separate(ps[0],ps[1]);separate(ps[1],ps[0]);
    let [l,r]=ps[0].x<=ps[1].x?ps:[ps[1],ps[0]];
    if (r.x-l.x<S.spacing && Math.abs(r.y-l.y)<S.crossHeight && !l.effects.hide && !r.effects.hide) {
      l.x=clamp((l.x+r.x-S.spacing)/2,S.left,S.right-S.spacing);r.x=l.x+S.spacing;
    }
    for (const [p,dir] of [[l,1],[r,-1]]) if (!p.turnDelay && !p.attack && !p.airStage && p.dir!==dir){p.turn=5;p.tapTicks=0;p.dir=dir;}
    ps.forEach((p,i)=>{
      if(Math.abs(speed[i])>5&&!p.walk&&!p.stun&&!p.y)p.brake=5;
      p.rest=!p.walk&&!p.y&&!p.stun&&!p.guard&&!p.duck&&!p.attack&&!p.landing&&!p.effects.toast?(p.rest||0)+1:0;
      // Resolve wall clamping and body separation before anchoring the dust.
      if(p.touchdown?.at===g.clock)p.touchdown.x=p.x;
      if(p.touchdown&&g.clock-p.touchdown.at>=10&&!p.stun&&!p.slide)p.touchdown=null;
      // Sprint input survives speed modifiers. Never cycle feet against a wall.
      if(p.approach&&(p.stun||p.guard||p.y||p.dir!==p.approach.dir||p.walk*p.dir<0||g.clock-p.approach.at>14))p.approach=null;
      if(!p.sprint||p.walk*p.dir<=0||p.y||p.stun)p.runTravel=0;
      if (!p.walk || p.y || p.stun) return;
      const travel=Math.sign(p.walk)*clamp((p.x-before[i])*Math.sign(p.walk),0,Math.abs(p.walk));
      if (Math.abs(travel)<.01) {p.walk=p.runTravel=0;return;}
      if(p.sprint&&travel*p.dir>0){
        p.runTravel=(p.runTravel||0)+Math.abs(travel);
        p.approach={at:g.clock,dir:p.dir,distance:p.runTravel};
      }
      if(p.horse){p.stride+=Math.abs(travel);return;}
      // Signed distance also runs the walk cycle backwards on retreat.
      p.gait=(p.gait+travel*p.dir/(Math.abs(p.walk)>5 && p.walk*p.dir>0?116:176)+1)%1;
    });
  }
  function endRound(g) {
    if(Shift.outcome(g,emit))return;
    if(g.teams)for(const t of g.teams)t.tag=t.call=t.held=null;
    const [a,b]=g.players.map((p,i)=>g.teams?Shift.score(g,i):p.hp+p.horse);
    g.winner=Math.abs(a-b)<.00001?-1:a>b?0:1;
    if (g.winner>=0) g.wins[g.winner]++;
    g.end=g.ids[g.winner]===6?180:116;
    if (g.end===180) emit(g,"dance",g.winner);
    g.shots=[];g.cars=[];g.scene=null;g.notices=[null,null];delete g.pending;
    for (const p of g.players) {
      p.prayer=p.judgment=p.poison=p.tea=p.bolt=p.buffTime=0;p.buff="";
      p.effects={};p.trails=[];p.smoking=p.guard=p.duck=false;
      p.stun=p.walk=p.roar=p.stretch=p.big=p.chain=p.combo=0;
      cancelMotion(p);p.spin=p.landing=0;p.chased=p.bounced=false;
      p.attack="";p.anger=p.angerPart=0;p.flash=0;
      delete p.helper;delete p.loan;
    }
  }
  function afterRound(g,keys) {
    const w=g.winner;
    if (w>=0 && g.wins[w]===2 && g.end>65 && !g.finish && keys[w]&2048 && !(g.players[w].prev&2048)) {
      g.finish=true;g.end=135;
    }
    if (w>=0) g.players[w].prev=keys[w]||0;
    for (const p of g.players) {
      p.y=Math.max(0,p.y+p.dy);
      if (p.y) p.dy-=S.gravity;else p.dy=0;
    }
    if (!--g.end) {
      if (g.wins.includes(2)) g.done=true;
      else {g.number++;round(g);}
    }
  }
  function step(g,raw) {
    if (g.done) return;
    g.tick++;
    g.events=g.events.filter(e=>g.tick-e.tick<40);
    g.splats=g.splats.filter(s=>g.tick-s.tick<44);
    if (g.intro) {g.intro--;return;}
    if (g.end) {afterRound(g,raw);return;}
    if(g.replacing){Shift.replace(g,raw,emit);return;}
    if (g.scene) {
      g.players.forEach((p,i)=>{p.prev=remap(p,raw[i]||0);p.physical=raw[i]||0;});
      sequence(g);
      if (g.players.some(p=>!p.hp)) endRound(g);
      return;
    }
    for (const p of g.players) {
      for (const key of ["cooldown","big","stretch"]) if (p[key]>0) p[key]--;
    }
    // Expire and transfer effects at the same instant for both seats.
    const expired=[];
    for (let i=0;i<2;i++) ageEffects(g,i,expired);
    for (const [target,key] of expired) apply(target,key);
    if(g.teams)for(let i=0;i<2;i++)Shift.age(g,i,emit);
    if (g.players.some(p=>!p.hp)) {endRound(g);return;}
    const keys=g.players.map((p,i)=>controls(g,p,raw[i]||0)),hits=[];
    if(g.freeze){g.freeze--;return;}
    g.clock++;
    for(const p of g.players)if(p.id===7)B.aggression.add(p,1000);
    for(let i=0;i<2;i++)Duel.tick(g,i);
    if(g.teams)for(let i=0;i<2;i++)keys[i]=Shift.command(g,i,keys[i],{free,emit,spend,funded,rnd});
    const requested=[];
    g.players.forEach((p,i)=>{
      const fresh=keys[i]&256?0:p.pressed&4096;
      if(p.attack && grounded.includes(p.attack) && !p.y && !p.stun && p.id!==7 &&
          moves[p.attack][2]-p.age-1<=L.intent){
        if(fresh)p.intent={mask:keys[i],id:p.attackId};
        if(p.intent && p.intent.id===p.attackId && p.age+1===moves[p.attack][2]){
          p.attack="";p.contact=null;
        }else return;
      }
      const want=fresh||p.intent;
      if(p.intent){keys[i]=p.intent.mask;p.intent=null;}
      if(want && free(p) && ready(p) && !g.players[1-i].effects.hide)requested.push(i);
    });
    // An exclusive two-person sequence cannot eat the other player's input.
    // Resolve non-cinematic casts first. Tied cinematics alternate initiative.
    const film=i=>g.ids[i]===6 || (g.ids[i]===8 && !(keys[i]&8));
    requested.sort((a,b)=>Number(film(a))-Number(film(b)) || ((g.number%2)?a-b:b-a));
    for (const i of requested) {
      if (film(i) && (g.scene || hits.length || requested.some(j=>j!==i && !film(j)))) continue;
      superMove(g,i,keys[i],hits);
    }
    if (g.scene) {g.players.forEach((p,i)=>p.prev=keys[i]);return;}
    move(g,keys);
    for(let i=0;i<2;i++) detect(g,i,hits);
    if(g.teams)for(let i=0;i<2;i++)Shift.assist(g,i,hits,emit,shot);
    Duel.shotClash(g);
    g.shots=g.shots.filter(s=>advance(g,s,hits));
    g.cars=g.cars.filter(s=>advanceCar(g,s,hits));
    resolveHits(g,hits);
    if(g.teams)Duel.bonus(g,keys);
    g.time--;
    if (!g.time || g.players.some(p=>!p.hp)) endRound(g);
  }
  return {squads,height,reach,release,windows,scents:B.scents,ult,kicks,hz,jackson,skills,titles,create,step,bot,names,moves,ready,canFollow,special,cost,remap,balance:B};
})();
if (typeof module!=="undefined") module.exports=Fight;
