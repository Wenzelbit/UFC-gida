// Same fixed-step simulation in the browser and the authoritative LAN host.
const Fight = (() => {
  const B = typeof module !== "undefined" ? require("./balance") : Balance;
  const {hz, names, skills, titles, ult, moves, costs, chaos, duration: D, stats: S, meter: M, guard: G} = B;
  const jackson = 0, kicks = ["kick", "low", "sweep", "air", "dash"];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const inside = x => clamp(x, 66, 894);
  const close = (p, q) => Math.abs(q.x - p.x);
  const special = p => p.small ? "burp" : p.effects.demon ? "food" : skills[p.id];
  const cost = p => costs[special(p)] || costs.default;
  const rnd = (g, n) => {
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(g.seed / 4294967296 * n);
  };
  function emit(g, kind, owner, extra={}) {
    const p = g.players[owner];
    g.events.push({kind,owner,x:p.x,y:p.y+105,tick:g.tick,id:++g.serial,...extra});
    if (g.events.length > 60) g.events.shift();
  }
  function notice(g, i, title, big=false, ticks=86) {
    g.notices[i] = {title,big,tick:g.tick,ticks};
  }
  function apply(p, key, time=D[key]) {
    p.effects[key] = Math.max(p.effects[key]||0, time);
  }
  function round(g) {
    const saved = g.players;
    g.players = g.ids.map((id,i) => ({
      id, x:i ? 701 : 259, y:0, dx:0, dy:0, dir:i ? -1 : 1,
      tea:0,prayer:0,judgment:0,bolt:0,censer:false,poison:0,buff:"",buffTime:0,scent:-1,
      hp:S.baseHP, horse:0, small:false, big:0, stretch:0, flash:0, roar:0,
      energy:S.maxEnergy, cooldown:0, stride:0, footwork:0, stun:0, attack:"", age:0, hit:false,
      guard:false, duck:false, walk:0, prev:0, combo:0, chain:0, commands:[], jumpBuffer:0,
      meter:id===7 ? 0 : saved?.[i].meter ?? M.start, anger:0, m5:0,
      effects:{}, trails:[], smoking:false, smokeLeft:S.smokeCap, demonUsed:false,
      manaLock:false, hurtTicks:0, repeats:0, lastChaos:saved?.[i].lastChaos ?? -1,
    }));
    Object.assign(g,{cars:[], time:S.round, intro:S.introTicks+(g.number===1 && g.ids.includes(18)?S.busTicks:0), freeze:0, end:0,
      shots:[], splats:[], fx:null, events:[], notices:[null,null], scene:null,
      departed:false, finish:false, winner:-1, used:[false,false]});
  }
  function create(a=0,b=1,arena=4,voice=0,seed=Math.floor(Math.random()*4294967296)) {
    const g={arena,voice,ids:[a,b],wins:[0,0],number:1,tick:0,done:false,seed,serial:0};
    round(g);
    return g;
  }
  function bot(g, brain, level) {
    const [enemy,p]=g.players;
    if (g.end && g.winner===1 && g.end===90) return 2048;
    if (g.intro || g.end || g.scene || p.effects.hide) return 0;
    if(p.effects.check)return p.x<enemy.x?1:2;
    if(p.effects.flight)return (p.x<enemy.x?2:1)|(p.y<130?4:0);
    if(p.roll)return p.rollCooldown>20?(p.rollDir===1?2:1):(p.x<enemy.x?2:1);
    if(p.minis)return 0;
    if (enemy.buff==="ghost") {
      if (brain.wait>0 && brain.wait--) return brain.keys & (1|2|256);
      brain.wait=12;
      return brain.keys=[1,2,16,128,64,256][Math.floor(Math.random()*6)];
    }
    const d=close(enemy,p), forward=p.dir===1 ? 2 : 1;
    if (ready(p) && free(p) && !(p.prev&4096) && (!enemy.effects.hide || (p.id===16 && enemy.hp<30))
      && (p.id!==8 || d<=S.handshakeRange) && (p.id!==11 || p.hp<=60)
      && (![6,8].includes(p.id) || canPair(enemy))) return 4096;
    if (p.id===20 && !p.cooldown && p.energy>=20 && free(p))return 2048;
    if (p.id===19 && !p.cooldown && d>325 && free(p)) return 2048;
    if (p.id===11 && p.hp<48 && p.energy>30 && d>370 && !g.shots.length && p.smokeLeft>0) return 8192;
    if (brain.wait>0 && brain.wait--) return brain.keys & (1|2|8|256|512);
    brain.wait=[22,12,6][level]+Math.floor(Math.random()*[17,8,4][level]);
    const r=Math.random();
    let keys=0;
    if (g.shots.some(s=>s.owner===0 && s.delay>0 && Math.abs(p.x-s.x)<s.radius+30) && level) keys=forward|512;
    else if (((enemy.attack && d<220) || g.shots.some(s=>s.owner===0 && Math.abs(s.x-p.x)<255))
      && r<[.16,.52,.86][level] && !p.manaLock)
      keys=256|(enemy.duck || ["low","sweep"].includes(enemy.attack) ? 8 : 0);
    else if ((p.id===17&&p.hp<=88||p.id===18&&d<=310)&&!p.cooldown&&p.energy>=40) keys=2048;
    else if ((enemy.small || enemy.minis) && d<175) keys=128;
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
    if (p.effects.drunk) return ((k&0x1555)<<1)|((k&0x2aaa)>>1);
    if (p.effects.confused) return (k&~3)|((k&1)<<1)|((k&2)>>1);
    return k;
  }
  function ready(p) {return !p.effects.check && !p.effects.flight && p.id!==7 && p.meter>=M.limit && !p.effects.ultLock && !p.small;}
  function gain(p,amount) {
    if (p.id!==7 && !p.roll && !p.minis && !p.small && !p.effects.ultLock) p.meter=Math.min(M.limit,p.meter+amount);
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
  function fireGlider(g,i){
    const p=g.players[i],q=g.players[1-i],t=D.flight-p.effects.flight;
    if(p.effects.check || p.stun || q.effects.hide || t<20)return;
    const missile=t%144===62;
    if(!missile && ![22,28,34].includes(t%72))return;
    const dir=q.x>=p.x?1:-1;
    const x=p.x+dir*Math.min(54,close(p,q)/2),y=p.y-26;
    const dx=q.x-x,dy=q.y+height(q)*.45-y;
    const speed=(missile?10:21)/Math.max(1,Math.hypot(dx,dy));
    const kind=missile?"rocket":"tracer";
    shot(g,i,kind,{x,y,v:dx*speed,vy:dy*speed,damage:missile?7:1,radius:missile?19:7,
      ultimate:true,stun:missile?10:0,push:missile?5:0});
    emit(g,kind,i,{x,y});
  }
  function ageEffects(g,i,expired) {
    const p=g.players[i], q=g.players[1-i], e=p.effects;
    for (const key of ["flash","roar","turnDelay"]) if (p[key]>0) p[key]--;
    if (p.manaLock && p.energy>=G.recoverAt && !e.guardBreak) p.manaLock=false;
    if (p.bolt) p.bolt--;
    if (p.judgment) p.judgment--;
    if (p.buffTime && !--p.buffTime) p.buff="";
    if (p.tea && --p.tea%(hz/2)===0 && p.hp) heal(p,1);
    if (p.poison && --p.poison%hz===0 && !e.hide && !p.small)
      loseHP(q,p,2*(q.effects.weak?S.resist:1)*(e.demon?S.resist:1));
    if (p.loan && --p.loan.next<=0) {
      p.loan.next=S.paymentEvery; pay(g,i);
    }
    if (e.hide) heal(p,S.absenceHeal/D.hide);
    if (e.blink && !e.check && !g.freeze) {
      if (!(e.blink%4)) p.trails.push({x:p.x,y:p.y,dir:p.dir,tick:g.tick});
      if (!(e.blink%S.blinkEvery) && !p.stun && !p.y && !p.attack) {
        p.x=inside(q.x+(p.x<q.x?1:-1)*(110+rnd(g,60)));
        p.dir=q.x>=p.x?1:-1;
        emit(g,"blink",i);
      }
    }
    p.trails=p.trails.filter(t=>g.tick-t.tick<23);
    if (e.summon && !e.check) {
      const h=p.helper;
      h.dir=q.x>=h.x?1:-1;
      h.x=inside(h.x+clamp(q.x-h.dir*190-h.x,-6,6));
      if ((D.summon-e.summon)%S.windEvery===30)
        shot(g,i,"wind",{x:h.x,y:137,v:h.dir*11,radius:55,damage:S.windDamage,stun:15,push:16,ultimate:true});
    }
    if (e.cow && !e.check && (D.cow-e.cow)%S.milkEvery===5) {
      for (let lane=0;lane<6;lane++){
        const d=lane-2.5;
        const [u,v]=S.udder[lane], scale=S.cowHeight/305;
        shot(g,i,"milk",{x:p.x+p.dir*u*scale,y:p.y+v*scale,v:p.dir*(12+lane*.45),
          vy:1-d*.64,radius:9,damage:S.milkDamage,stun:0,push:.7,ultimate:true,lane});
      }
    }
    if (e.burst && !e.check && (D.burst-e.burst)%S.chipEvery===3)
      shot(g,i,"chip",{x:p.x+54*p.dir,y:95+rnd(g,64),v:p.dir*17,vy:(rnd(g,7)-3)*.25,
        damage:S.chipDamage,radius:10,push:1.6,stun:0,ultimate:true});
    for (const key of Object.keys(e)) {
      // Hit-stop suspends reactions and movement, not the clock on a paid ability.
      if (g.freeze && ["stun","ice","guardBreak","foldPush","pull","breakFree"].includes(key)) continue;
      if (--e[key]>0) continue;
      delete e[key];
      if (key==="flight")p.dy=0;
      if (key==="hide") {
        p.hp=Math.round(p.hp*1000)/1000;
        expired.push([q,"weak"]); emit(g,"return",i);
      }
      if (key==="toast") expired.push([q,"drunk"]);
      if (key==="summon") delete p.helper;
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
    const s={owner:i,kind,born:g.tick,life:110,delay:0,mode:"straight",x:p.x+54*p.dir,y:116,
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
    if (a==="burp") return shot(g,i,a,{y:65,v:d*6,life:62,radius:33,damage:moves[a][4]});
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
    s.x+=s.v; s.y+=s.vy;
    if (s.egg && t<9) return true;
    if (!q.effects.hide && Math.abs(q.x-s.x)<=s.radius+24 && q.y<s.y+s.radius &&
        q.y+height(q)>s.y-s.radius) {
      if (s.egg) g.splats.push({x:s.x,y:354,tick:g.tick,owner:s.owner});
      hits.push([s.owner,s.kind,s.x,s.y,s]);return false;
    }
    return s.y>0 && s.x>-125 && s.x<1085;
  }
  function carContact(car,q) {
    const {width,height,tail,hood}=B.car;
    const left=car.x-width, min=q.x-30, max=q.x+30;
    if(min>car.x || max<left)return false;
    // The hood and tail clear the jumper sooner than the roof.
    const top=min>car.x-hood ? .55 : max<left+tail ? .72 : .96;
    return q.y<height*top;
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
    if (!car.hit && !q.effects.hide && carContact(car,q)) {
      car.hit=true;
      const damage=Math.min(S.carCap-car.total,car.back?S.carBack:moves.car[4]);
      car.total+=damage;
      hits.push([i,"car",q.x+(car.back?60:-60),65,{damage,ultimate:true,back:car.back}]);
    }
    if (!car.back && car.x-B.car.width>960) {
      car.wait=S.reverseMin+rnd(g,S.reverseMax-S.reverseMin+1);emit(g,"brake",i);
    }
    return !car.back || car.x>=-30;
  }
  const height = p => p.small?101:p.duck||p.effects.quad?138:p.big?323:p.id===10?263:222;
  function free(p) {return !p.roll && !p.minis && !p.prayer && !p.stun && !p.attack && !p.y && !p.effects.hide && !p.effects.summon && !p.effects.burst && !p.effects.cow;}
  function canPair(q) {return !q.roll && !q.minis && !q.prayer && !q.y && !q.effects.breakFree && !q.effects.summon && !q.effects.cow && !q.effects.burst;}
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
    const trunk=p.id===16 && q.hp<30;
    const name=trunk?"КАБАН":alt?(p.id===8?"Конь":"Гигант"):ult[p.id];
    p.meter=0;g.used[i]=true;apply(p,"ultLock",M.lock);
    p.dir=q.x>=p.x?1:-1; p.smoking=false; p.guard=p.duck=false;p.commands.length=p.jumpBuffer=0;
    notice(g,i,name,true,p.id===11?D.hide:86); emit(g,"ultimate",i,{name});
    if(trunk){
      g.scene={kind:"trunk",owner:i,age:0,duration:D.trunk};
      g.shots=[];g.cars=[];g.fx=null;
      for(const fighter of g.players){
        fighter.attack="";fighter.guard=false;fighter.walk=0;
        fighter.effects={};fighter.m5=fighter.judgment=0;
      }
      emit(g,"pickup",i);
      return;
    }
    if (alt) {
      if (p.id===8) p.horse=S.horseHP;
      else p.big=D.giant;
      return;
    }
    if (cinematic) {
      if(q.guard)breakGuard(g,1-i);
      const kind=p.id===6?"dance":"handshake";
      const center=clamp((q.x+p.x)/2,205,755);
      const gap=p.id===6?138:55;
      p.x=center-p.dir*gap; q.x=center+p.dir*gap; q.dir=-p.dir;
      p.walk=q.walk=q.commands.length=q.jumpBuffer=q.stun=0;q.guard=q.duck=q.smoking=false;q.attack="";
      delete q.effects.stun;delete q.effects.ice;
      g.scene={owner:i,kind,age:0,duration:D[kind],center,dir:p.dir};
      emit(g,kind,i);return;
    }
    switch(p.id) {
      case 0:
        g.cars.push({owner:i,x:-36,hit:false,back:false,wait:0,total:0});emit(g,"car",i);break;
      case 1:apply(p,"overtime");emit(g,"stretch",i);break;
      case 2:p.attack="hook";p.age=0;p.hit=false;break;
      case 3:apply(p,"quad");emit(g,"quad",i);break;
      case 4:randomSkill(g,i,true);randomSkill(g,i,true);break;
      case 5:
        p.line=rnd(g,B.toasts.length);apply(p,"toast");emit(g,"toast",i,{line:p.line});break;
      case 9:apply(p,"blink");emit(g,"blink",i);break;
      case 10:
        p.helper={x:inside(p.x+115*p.dir),dir:p.dir};
        apply(p,"summon"); emit(g,"summon",i); break;
      case 11:
        apply(p,"hide");p.walk=0;emit(g,"sms",i);break;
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
        emit(g,"shout",i,{line:p.line});hits.push([i,"shout",p.x,130,{ultimate:true}]);break;
      case 20:
        apply(p,"flight");p.walk=p.dy=p.dx=0;p.y=64;
        emit(g,"drone",i);break;
      case 19:
        p.roll=S.rollTime;p.rollDir=p.dir;p.rollAngle=p.rollCooldown=p.walk=0;
        break;
      case 17:
        p.prayer=hz; p.judgment=3*hz; p.walk=p.commands.length=p.jumpBuffer=0; p.duck=p.guard=false; break;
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
    if(s.kind==="trunk"){
      if(s.age===148)emit(g,"trunkClose",i);
      if(s.age===212)emit(g,"driveOff",i);
      if(s.age===s.duration){
        q.hp=q.horse=0;g.departed=true;g.scene=null;
      }
      return;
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
    resolveHits(g,[[i,dance?"dance":"slam",p.x,78,{damage:dance?S.danceDamage:S.handshakeDamage,
      stun:dance?22:42,push:dance?5:12,ultimate:true,pierce:true,launch:!dance}]]);
    if (dance) apply(q,"confused");
    else emit(g,"slam",i,{x:q.x,y:20});
  }
  function inputAttack(g,i,k,press) {
    const p=g.players[i],q=g.players[1-i];
    // Down, forward, light/strong punch also activates a special.
    if (press&8) p.motion=18;
    if (p.motion>0) {
      p.motion--;
      if (press&(p.dir===1?2:1)) {p.forward=12;p.motion=0;}
    }
    if (p.forward>0) p.forward--;
    // Keep distinct attacks pressed during recovery, including a chord
    // sampled in one network tick. A held key alone never repeats a move.
    const queue=p.commands;
    while(queue.length && queue[0].until<g.tick)queue.shift();
    const specialPressed=(p.forward && (press&48)) || (press&2048);
    if(specialPressed)p.forward=0;
    for(const bit of specialPressed?[2048]:[1024,16,32,64,128]){
      if(!specialPressed && !(press&bit))continue;
      if(queue.length<3)queue.push({cmd:bit|(k&8),until:g.tick+16+queue.length*12});
    }
    if (p.attack) {
      p.age++;
      if (p.age>=moves[p.attack][2] || (p.hit && queue.length && p.age>=moves[p.attack][1]+3
        && ["jab","body"].includes(p.attack) && p.combo<4)) p.attack="";
    }
    if (p.attack || p.guard || !queue.length) return;
    const {cmd}=queue.shift();
    if (p.y || p.dy) p.attack="air";
    else if (cmd&2048) {
      const [price,cooldown]=cost(p);
      if (p.energy<price || p.cooldown) {
        if (!p.cooldown) notice(g,i,"Нужно "+price+" энергии",false,42);
        return;
      }
      const skill=p.skill=special(p);
      p.attack=skill==="random"?"toss":moves[skill]?skill:"fire";
      if (skill==="check"){
        apply(q,"check");
        q.attack="";q.commands.length=q.motion=q.forward=q.prayer=0;
        q.guard=q.smoking=false;
        emit(g,"engine",1-i);
      }
      if (skill==="stretch") {p.stretch=D.stretch;emit(g,"stretch",i);}
      if (skill==="teleport") {
        const behind=-q.dir;
        p.origin=p.x;p.flash=24;q.turnDelay=18;
        q.x=clamp(q.x,behind<0?166:66,behind>0?794:894);
        p.x=q.x+behind*100;p.dir=-behind;emit(g,"teleport",i);
      }
      if (skill==="whip" || skill==="laugh" || skill==="fold") emit(g,skill,i);
      if(p.buff!=="energy") p.energy-=price;p.cooldown=p.cooldownFull=cooldown;
      if (!g.notices[i]?.big || g.tick-g.notices[i].tick>60) notice(g,i,titles[skill],false,54);
    } else {
      p.attack=cmd&1024?"throw":cmd&16?(cmd&8?"upper":"jab"):cmd&32?(cmd&8?"upper":"body"):cmd&64?"kick":cmd&8?"sweep":"low";
      if (p.id===6 && p.attack!=="throw") emit(g,"capoeira",i);
      if (["jab","body","upper"].includes(p.attack)) {
        const signature={2:"moustache",3:"anime",7:"slap",13:"saber"}[p.id];
        if (signature) emit(g,signature,i);
      }
    }
    p.age=0;p.hit=false;p.walk=0;p.duck=p.attack==="sweep";
  }
  function act(g,i,k) {
    const p=g.players[i],q=g.players[1-i],e=p.effects,press=k&~p.prev;
    p.prev=k;
    if (p.chain>0 && !--p.chain) p.combo=0;
    if(e.check){
      const away=p.x<q.x?1:2;
      k&=away;
      p.jumpBuffer=0;
    }
    if(e.flight){
      if(!p.stun){
        p.x=inside(p.x+((k&2?1:0)-(k&1?1:0))*6);
        p.y=clamp(p.y+((k&4?1:0)-(k&8?1:0))*4,64,174);
      }
      p.dy=0;
      return;
    }
    if (p.minis)return;
    if (p.roll){
      const d=(k&2?1:0)-(k&1?1:0);
      if(!p.stun && d){
        const x=inside(p.x+d*S.rollSpeed);
        p.rollAngle+=(x-p.x)/98;
        p.x=x;p.rollDir=d;
      }
      return;
    }
    if (p.prayer && !p.stun) return;
    if (e.hide || (!e.check && (e.summon || e.cow || e.burst))) {p.walk=0;p.smoking=false;return;}
    if (p.stun) {
      p.x+=p.dx;p.dx*=.89;p.smoking=false;
      if (e.pull) p.x+=(q.x+q.dir*96-p.x)*.24;
      return;
    }
    if(press&4)p.jumpBuffer=9;
    else if(p.jumpBuffer)p.jumpBuffer--;
    // Allow a jump to join a just-started strike even in reverse key order.
    if(p.jumpBuffer && !p.y && p.age<=3 && ["jab","body","kick","low"].includes(p.attack)){
      p.commands.unshift({cmd:64,until:g.tick+4});
      p.attack="";
    }
    if (!p.attack) {
      if (!p.turnDelay) p.dir=q.x>=p.x?1:-1;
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
        speed*=e.slow?S.miniSlow:1;
        speed*=e.quad?S.quadSpeed:e.blink?S.blinkSpeed:e.demon?S.demonSpeed+S.demonSway*Math.sin(g.tick*.37):e.chicken?S.chickenSpeed:1;
        p.walk=d*speed;
        if (running && p.buff!=="energy") p.energy-=G.run;
        p.x+=p.walk;
        p.stride+=Math.abs(p.walk);
        if (p.jumpBuffer) {
          p.jumpBuffer=0;
          p.dy=p.horse?S.horseJump:p.id===10||p.big?S.heavyJump:S.jump+(e.quad?S.quadJumpBonus:0);
          p.dx=p.walk;
        }
      }
    }
    if(!e.check)inputAttack(g,i,k,press);
    if(p.attack==="energy"){
      p.jumpBuffer=0;
      if(p.age===hz)emit(g,"monster",i);
      if(p.age>=hz){
        p.energy=Math.min(S.maxEnergy,p.energy+30/hz);
        gain(p,20/hz);
      }
      return;
    }
    if ((p.attack==="dash" && p.age>=5 && p.age<18 && !p.hit) ||
       (p.id===3 && ["jab","body"].includes(p.attack) && p.age<moves[p.attack][1]))
      p.x+=p.dir*Math.min(14,Math.max(0,close(p,q)-S.spacing));
    if (p.id===6 && p.attack==="kick" && p.age<9) p.x+=p.dir*4;
    if (!p.guard && !(k&512 && p.walk)) p.energy=Math.min(S.maxEnergy,p.energy+G.regen);
  }
  function loseHP(p,q,damage) {
    if(q.id===20 && damage>0)q.still=q.grove=0;
    const absorbed=Math.min(q.horse,damage), before=q.hp;
    q.horse-=absorbed;q.hp=Math.max(0,q.hp-(damage-absorbed));
    if(p.buff==="vampire" && p.hp) heal(p,(before-q.hp)/2);
  }
  function breakGuard(g,i){
    const q=g.players[i];
    q.guard=false;q.energy=0;q.manaLock=true;
    apply(q,"guardBreak");notice(g,i,"ПРОБОЙ БЛОКА",false,52);emit(g,"break",i);
  }
  function hit(g,i,a,x,y,o={}) {
    const p=g.players[i],q=g.players[1-i],e=q.effects;
    const kick=kicks.includes(a) || (p.id===6 && ["jab","body"].includes(a));
    const pool=a==="puddle", rapid=a==="tracer"||a==="miniPunch"||a==="milk"||a==="chip"||a==="bite";
    if (e.hide || e.breakFree || ((q.small||q.minis) && !kick)) return;
    if(q.id===20)q.still=q.grove=0;
    if(q.attack==="energy" && q.age<hz && !o.ultimate){
      emit(g,"hit",i,{attack:a,x:q.x,y,blocked:true,damage:0});return;
    }
    if(q.minis){
      const v=q.minis[o.target];
      if(!v)return;
      v.down=hz;
      loseHP(p,q,moves[a][4]);
      emit(g,"hit",i,{attack:a,x:v.x,y:60,damage:moves[a][4],blocked:false});
      return true;
    }
    const base=o.damage ?? moves[a][4];
    // A damaging ultimate breaks an active guard on contact. Passive
    // mount bites and normal attacks under a buff retain ordinary defense.
    const unblockable=o.ultimate && a!=="bite";
    const shattered=unblockable && q.guard;
    if(shattered)breakGuard(g,1-i);
    const pierce=unblockable || o.pierce || ["throw","car","shout","puddle","banana","hook"].includes(a);
    const blocked=!pierce && !q.turnDelay && q.guard && (y>60 || q.duck);
    const launch=o.launch || ["upper","throw","sweep","car","banana","fridge","piano"].includes(a)
      || (a==="fire" && o.skill==="shock");
    const high=launch || base>=S.heavyHit;
    let damage=base, push=o.push ?? (launch?10:4);
    let stun=o.stun ?? (launch?32:a==="jab"?13:17);
    if (blocked) {
      damage=0;
      const drain=rapid?base*G.perDamage:G.base+base*G.perDamage+(high?G.heavy:0);
      if(q.buff!=="energy") q.energy=Math.max(0,q.energy-drain);
      push=rapid?0:3;stun=rapid?0:8;
      if (!q.energy) {
        breakGuard(g,1-i);stun=D.guardBreak;
      }
    } else {
      if (!pool && !rapid && !o.ultimate) {
        p.combo++;p.chain=M.comboWindow;
        p.repeats=p.lastMove===a?p.repeats+1:0;p.lastMove=a;
        if (p.repeats<M.repeatLimit) gain(p,p.repeats?M.repeated:M.hit+base*M.damage+M.combo*Math.min(M.comboBonusLimit,p.combo-1));
        damage=Math.max(2,Math.round(damage*Math.max(S.comboFloor,1-(p.combo-1)*S.comboFalloff)));
      }
      // Apply after combo rounding so even a two-point jab gets the small penalty.
      if(p.id===6 && !o.ultimate && !pool && !rapid){
        if(p.repeats && g.tick-p.lastContact<=hz && a!=="throw" && a!=="fire")
          damage*=S.makarovRepeat;
        p.lastContact=g.tick;
      }
      if (!pool && !rapid && !o.ultimate && p.id===10) damage*=S.heavyPower;
      if(a==="rocket")notice(g,i,"КРИТ!  РАКЕТА",false,40);
      if (a==="perfume") {damage=base;q.poison=5*hz;}
      if (a==="lightning") q.bolt=26;
      else if (p.censer && !pool && !rapid) damage+=5;
      if (p.buff==="power") damage*=2;
      if (p.m5) damage*=S.m5Power;
      if (p.effects.demon) damage*=S.demonPower;
      if (p.effects.weak) damage*=S.resist;
      if (p.effects.overtime || p.effects.chicken) damage*=S.buffPower;
      if (p.big) damage*=S.giantPower;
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
        q.walk=q.commands.length=q.jumpBuffer=0;q.guard=false;q.attack="";
        q.smoking=false;
        if (damage>=S.smokeInterrupt) apply(q,"smokeLock");
      }
      loseHP(p,q,damage);
      if (launch || !q.hp) q.dy=a==="upper"?12:a==="car"?11:7;
      if (!pool && !rapid) q.knocked=a==="car" || a==="slam";
    }
    const sign=a==="car"?(o.back?-1:1):a==="fold"?p.dir:q.x>=x?1:-1;
    if(shattered && a!=="crush")stun=Math.max(stun,D.guardBreak);
    if (rapid && !shattered && !(blocked && q.manaLock)) {
      q.x=inside(q.x+sign*push);
    } else if (!pool) {
      // Limit consecutive stun even for simultaneous and overlapping attacks.
      stun=Math.max(0,Math.min(stun,S.maxStun-q.hurtTicks));
      if (stun>0) {
        apply(q,"stun",stun);q.stun=e.stun;
        if (e.ice) e.ice=Math.min(e.ice,q.stun);
      }
      q.dx=push*sign;
      if (a==="fold" && !blocked) apply(q,"foldPush",S.foldTravel);
      if (!blocked && (p.combo>=S.maxChain || q.hurtTicks>=S.maxStun-1)) {
        apply(q,"breakFree",D.breakFree+Math.min(q.stun,16));
        q.stun=e.stun=Math.min(q.stun,16);delete e.ice;p.combo=p.chain=0;
      }
      g.freeze=Math.max(g.freeze,blocked?1:launch?5:3);
    }
    g.fx={attack:a,x:q.x+(x<q.x?-36:36),y:470-y,tick:g.tick,blocked,id:p.id,heavy:launch&&!blocked};
    emit(g,"hit",i,{attack:a,x:q.x,y,blocked,damage});
    return !blocked && !rapid && !pool;
  }
  function resolveHits(g,hits) {
    // Both fighters earn their existing combo bonus on a trade. Interrupt
    // their chains only after scoring every contact from this same frame.
    let interrupted=0;
    for (const h of hits) if (hit(g,...h)) interrupted|=1<<(1-h[0]);
    for (let i=0;i<2;++i) if (interrupted&(1<<i)) {
      const p=g.players[i];
      p.combo=p.chain=0;
    }
  }
  function detect(g,i,hits) {
    const p=g.players[i], q=g.players[1-i], a=p.attack,m=moves[a];
    // Independent saddle attack. Resolve after movement, alongside the rider's hit.
    if(p.effects.check)return;
    if (p.horse && !q.minis && !p.effects.biteCooldown && !p.stun && !p.y && !p.dy &&
        !q.effects.hide && !q.effects.breakFree && !q.small && q.y<=108 &&
        (q.x-p.x)*p.dir>0 && close(p,q)<=S.biteRange) {
      apply(p,"biteCooldown",S.biteCooldown);
      hits.push([i,"bite",p.x,108,{damage:S.biteDamage,push:0,ultimate:true}]);
    }
    if (p.prayer && !--p.prayer) {
      p.censer=true;
      hits.push([i,"lightning",p.x,150+q.y,{ultimate:true,pierce:true}]);
    }
    if (a==="tea" && !p.hit && p.age>=m[1]) {p.tea=6*hz;p.hit=true;}
    if (!m || !m[4] || p.hit || p.age<m[1]) return;
    if (!m[3]) {
      cast(g,i,a,hits);p.hit=true;return;
    }
    const d=(q.x-p.x)*p.dir;
    // The extended foot sweeps down to head height on descent.
    const h=p.y+(a==="air" && p.dy<0?34:m[5]);
    const reach=p.stretch && a!=="throw"?S.reach:m[3]*(p.big?S.giantReach:1)
      +(a==="jab"||a==="body"?(S.handReachBonus[p.id]||0):0);
    if(q.minis){
      if(p.age>=m[1]+5 || !(kicks.includes(a)||p.id===6&&["jab","body"].includes(a)))return;
      const target=q.minis.findIndex(v=>!v.down && (v.x-p.x)*p.dir>=-8 && (v.x-p.x)*p.dir<=reach);
      if(target>=0){p.hit=true;hits.push([i,a,p.x,60,{target}]);}
      return;
    }
    if (p.age<(a==="air"?m[2]-2:m[1]+5) && d>=0 && d<=reach && h>=q.y &&
        ((q.small && (kicks.includes(a) || (p.id===6 && ["jab","body"].includes(a)))) || h<=q.y+height(q)) && !(a==="throw" && q.y) && !q.effects.hide) {
      p.hit=true;
      hits.push([i,a,p.x,h]);
    }
  }
  function transform(g,i){
    const p=g.players[i];
    if(p.rollCooldown)p.rollCooldown--;
    if(p.roll && !--p.roll){
      p.swarm=S.swarmTime;
      p.minis=Array.from({length:6},()=>({x:p.x,down:0,punch:0}));
      p.y=p.dy=p.dx=p.stun=0;
      delete p.effects.stun;
      emit(g,"split",i);
    }else if(p.minis && !--p.swarm){
      delete p.minis;
      emit(g,"merge",i);
    }
  }
  function swarm(g,i,hits){
    const p=g.players[i],q=g.players[1-i];
    const elapsed=S.swarmTime-p.swarm;
    const center=clamp(q.x,156,804);
    if(p.swarm>36)p.x=inside(p.x+clamp(center-p.x,-5,5));
    p.minis.forEach((v,j)=>{
      if(v.punch)v.punch--;
      if(v.down){v.down--;if(p.swarm>36)return;}
      const side=j%2?1:-1;
      const dest=p.swarm<=36?p.x:inside(q.x+side*(42+Math.floor(j/2)*34));
      v.x+=clamp(dest-v.x,-7,7);
      if(!p.effects.check && p.swarm>36 && elapsed>=36 && (elapsed-36)%108===j*18 &&
        Math.abs(q.x-v.x)<=120 && q.y<85 && !q.effects.hide){
        v.punch=10;
        hits.push([i,"miniPunch",v.x,58,{damage:S.miniDamage,ultimate:true,push:0,stun:0}]);
      }
    });
  }
  function move(g,keys,hits) {
    const before=g.players.map(p=>p.x);
    const ps=g.players;
    ps.forEach((p,i)=>{
      if (p.effects.stun) p.hurtTicks++;else p.hurtTicks=0;
      if (p.hurtTicks>=S.maxStun) {
        delete p.effects.stun;delete p.effects.ice;p.stun=0;
        apply(p,"breakFree");
      }
      if (p.effects.foldPush) p.x=inside(p.x+Math.sign(p.dx)*S.foldSpeed);
      act(g,i,keys[i]);
      if (!p.effects.flight && (p.y || p.dy)) {
        if (!p.stun) p.x+=p.dx;
        p.y=Math.max(0,p.y+p.dy);p.dy-=S.gravity;
        if (!p.y) {
          p.dy=p.dx=0;
          if (p.attack==="air") p.attack="";
        }
      }
      p.x=inside(p.x);
    });
    for(let i=0;i<2;i++){
      const p=ps[i],q=ps[1-i];
      if(p.minis)swarm(g,i,hits);
      if(p.roll && !p.effects.check && !q.minis && !q.small && !p.rollCooldown && p.x!==before[i] && q.y<140 && !q.effects.hide &&
        (before[i]-before[1-i])*(p.x-q.x)<=0){
        p.rollCooldown=hz;
        hits.push([i,"crush",before[i],95,{damage:S.rollDamage,ultimate:true,stun:hz/2,push:2}]);
        notice(g,i,"КРИТ!",true,32);
      }
    }
    let [l,r]=ps[0].x<=ps[1].x?ps:[ps[1],ps[0]];
    if (!ps.some(p=>p.roll||p.minis) && r.x-l.x<S.spacing && Math.abs(r.y-l.y)<S.crossHeight && !l.effects.hide && !r.effects.hide) {
      l.x=clamp((l.x+r.x-S.spacing)/2,66,894-S.spacing);r.x=l.x+S.spacing;
    }
    for (const [p,dir] of [[l,1],[r,-1]]) if (!p.turnDelay && (!p.attack || p.y)) p.dir=dir;
    ps.forEach((p,i)=>{
      const distance=(p.x-before[i])*Math.sign(p.walk);
      const scale=(p.id===10?1.24:1)*(p.big?1.52:1);
      p.footwork=p.walk && !p.y ? (p.footwork+48+Math.sign(p.walk)*p.dir*clamp(distance,0,Math.abs(p.walk))/scale)%48 : 0;
    });
  }
  function endRound(g) {
    const [a,b]=g.players.map(p=>p.hp+p.horse);
    g.winner=Math.abs(a-b)<.00001?-1:a>b?0:1;
    if (g.winner>=0) g.wins[g.winner]++;
    g.end=g.ids[g.winner]===6?180:116;
    if (g.end===180) emit(g,"dance",g.winner);
    g.shots=[];g.cars=[];g.scene=null;g.notices=[null,null];delete g.pending;
    for (const p of g.players) {
      p.prayer=p.judgment=p.poison=p.tea=p.bolt=p.buffTime=0;p.buff="";
      p.effects={};p.trails=[];p.smoking=p.guard=p.duck=false;
      p.stun=p.walk=p.roar=p.stretch=p.big=p.chain=p.combo=0;
      delete p.minis;p.roll=p.swarm=p.grove=p.still=0;
      p.attack="";p.m5=p.anger=0;p.flash=0;
      delete p.helper;delete p.loan;
    }
  }
  function afterRound(g,keys) {
    const w=g.winner;
    if (!g.departed && w>=0 && g.wins[w]===2 && g.end>65 && !g.finish && keys[w]&2048 && !(g.players[w].prev&2048)) {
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
  // One clock for power, scenery and audio, including hit-stop and cinematics.
  function aggression(g,i,key) {
    const p=g.players[i];
    if(p.id!==7)return;
    if(p.m5){p.m5--;return;}
    if(g.scene)return;
    const calm=free(p) && (key===0 || (key===256 && !p.manaLock && p.energy>0));
    p.anger+=calm?3:1;
    if(p.anger>=S.aggression){
      p.anger=0;
      p.m5=S.m5Ticks;
      g.used[i]=true;
      emit(g,"anger",i);
    }
  }
  function birches(p){
    if(p.id!==20)return;
    if(!free(p)||p.walk||p.guard||p.duck||p.dy||p.effects.check){
      p.still=p.grove=0;
      return;
    }
    p.still=(p.still||0)+1;
    if(p.still>2*hz){
      p.grove=(p.grove||0)+1;
      heal(p,3/hz);
    }else p.grove=0;
  }
  function step(g,raw) {
    if (g.done) return;
    g.tick++;
    g.events=g.events.filter(e=>g.tick-e.tick<40);
    g.splats=g.splats.filter(s=>g.tick-s.tick<44);
    if (g.intro) {
      if(g.intro<=6)g.pending=raw.map((v,i)=>(g.pending?.[i]||0)|v);
      g.intro--;return;
    }
    if (g.end) {afterRound(g,raw);return;}
    for(let i=0;i<2;i++)aggression(g,i,raw[i]||0);
    if (g.scene) {
      sequence(g);
      if (g.players.some(p=>!p.hp)) endRound(g);
      return;
    }
    for (const p of g.players) {
      for (const key of ["cooldown","big","stretch"]) if (p[key]>0) p[key]--;
    }
    // Expire and transfer effects at the same instant for both seats.
    const expired=[];
    for (let i=0;i<2;i++) {ageEffects(g,i,expired);transform(g,i);}
    for (const [target,key] of expired) apply(target,key);
    if (g.players.some(p=>!p.hp)) {endRound(g);return;}
    if (g.freeze) {
      // Preserve very short taps across hit-stop, even over SSE.
      g.pending=raw.map((v,i)=>(g.pending?.[i]||0)|(v & ~g.players[i].prev));
      // A release during hit-stop must allow another press of the same key.
      g.players.forEach((p,i)=>{p.prev&=raw[i]});
      g.freeze--;return;
    }
    if (g.pending) {
      raw=raw.map((v,i)=>v|g.pending[i]);
      delete g.pending;
    }
    const keys=g.players.map((p,i)=>p.effects.check?(raw[i]||0)&3:remap(p,raw[i]||0)),hits=[];
    // The W140 finisher wins simultaneous inputs, even against a hidden target.
    const capture=[0,1].find(i=>g.ids[i]===16 && g.players[1-i].hp<30 &&
      (keys[i]&4096) && !(g.players[i].prev&4096) && free(g.players[i]) && ready(g.players[i]));
    if(capture!==undefined){
      superMove(g,capture,keys[capture],hits);
      return;
    }
    const requested=[0,1].filter(i=>keys[i]&4096 && !(g.players[i].prev&4096) && free(g.players[i]) && ready(g.players[i]) && !g.players[1-i].effects.hide);
    // An exclusive two-person sequence cannot eat the other player's input.
    // Resolve non-cinematic casts first. Tied cinematics alternate initiative.
    const film=i=>g.ids[i]===6 || (g.ids[i]===8 && !(keys[i]&8));
    requested.sort((a,b)=>Number(film(a))-Number(film(b)) || ((g.number%2)?a-b:b-a));
    for (const i of requested) {
      if (film(i) && (g.scene || hits.length || requested.some(j=>j!==i && !film(j)))) continue;
      superMove(g,i,keys[i],hits);
    }
    if (g.scene) {g.players.forEach((p,i)=>p.prev=keys[i]);return;}
    move(g,keys,hits);
    g.players.forEach(birches);
    for(let i=0;i<2;i++){
      if(g.players[i].effects.flight)fireGlider(g,i);
      detect(g,i,hits);
    }
    g.shots=g.shots.filter(s=>advance(g,s,hits));
    g.cars=g.cars.filter(s=>advanceCar(g,s,hits));
    resolveHits(g,hits);
    g.time--;
    if (!g.time || g.players.some(p=>!p.hp)) endRound(g);
  }
  return {scents:B.scents,ult,kicks,hz,jackson,skills,titles,create,step,bot,names,moves,ready,special,cost,remap,balance:B};
})();
if (typeof module!=="undefined") module.exports=Fight;
