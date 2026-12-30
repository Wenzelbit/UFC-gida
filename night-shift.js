// Team state holds just the two bench fighters. The current two actors always
// occupy game.players, so JSON restore does not depend on shared references.
const NightShift=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const {stats:S,links:{tag:T},guard:G}=B;
  const assists=[
    ["Доставка",3,350,161],["Дотянусь",3,360,114],["Усатая страховка",2,286,127],
    ["С места",4,207,128],["Что под руку попало",4,305,126],["Плеснул",3,62,18],
    ["В ритм",3,188,43],["Последнее предупреждение",4,159,165],["Поводья",3,300,120],
    ["Иней",2,306,117],["Не смешите",2,280,109],["Срочное уведомление",0,214,106],
    ["Сквозняк",0,180,51],["Прикрываю",4,195,170],["Первый взнос",4,272,121],
    ["На рабочее место!",3,355,130],["Координаты принял",4,72,103],["Глоток чая",0,0,0],
    ["Пробник",3,191,120]
  ];
  const valid=ids=>Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>Number.isInteger(id)&&!!B.names[id]);
  const roster=(g,i)=>[g.players[i],...g.teams[i].bench];
  const score=(g,i)=>roster(g,i).reduce((s,p)=>s+(p.hp?p.hp+p.horse:0),0);
  const clamp=x=>Math.min(S.right,Math.max(S.left,x));
  function setup(g,order,create,meters={}){
    if(!order.every(valid)||order.length!==2||order.some((row,i)=>row[0]!==g.ids[i]))throw Error("Некорректная тройка");
    g.time=T.time;g.order=order.map(row=>row.slice());g.replacing=0;
    g.bonus={marks:0,winner:-1};
    g.teams=order.map((row,i)=>{
      const bench=row.slice(1).map(id=>create(id,id,g.arena,0,0).players[i]);
      for(const p of [g.players[i],...bench]){
        p.meter=meters[i]?.[p.id]??(p.id===7?0:B.meter.start);p.helperLock=0;
      }
      return {bench,lock:0,shared:0,broken:false,call:null,tag:null,held:null,heal:0,entry:0};
    });
  }
  function age(g,i,emit){
    const t=g.teams[i];
    for(const p of t.bench){
      if(!p.hp)continue;
      if(p.tea&&!--p.tea)delete p.tea;
      if(p.tea && p.tea%(B.hz/2)===0 && p.hp<S.baseHP)p.hp=Math.min(S.baseHP,p.hp+1);
      if(p.poison&&--p.poison%B.hz===0){
        const hp=p.hp;p.hp=Math.max(0,p.hp-2*(p.effects.demon?.5:1));
        B.aggression.hurt(p,hp-p.hp);
      }
      if(p.loan&&!--p.loan.next){
        const l=p.loan;l.next=S.paymentEvery;l.debt-=l.installment;p.hp=Math.max(0,p.hp-l.installment);
        if(!--l.remaining)delete p.loan;
        emit(g,"payment",i,{bench:p.id});
      }
      if(p.buffTime&&!--p.buffTime)p.buff="";
      for(const k of ["big","stretch","cooldown"])if(p[k])p[k]--;
      for(const k in p.effects){
        if(p.effects[k]>0&&!--p.effects[k]){
          delete p.effects[k];
          if(k==="toast")g.players[1-i].effects.drunk=B.duration.drunk;
        }
      }
      if(!g.freeze)p.energy=Math.min(S.maxEnergy,p.energy+G.regen*.5);
    }
    if(!g.freeze){
      for(const k of ["lock","shared","entry"])if(t[k])t[k]--;
      for(const p of roster(g,i))if(p.helperLock)p.helperLock--;
    }
  }
  const eligible=(p,free)=>p.hp&&free(p)&&!p.guard&&!p.smoking&&!p.spin&&!p.effects.ice;
  function swap(g,i,slot,forced,emit){
    const t=g.teams[i],p=g.players[i],q=g.players[1-i],n=t.bench[slot];
    const x=forced?(i?701:259):p.x;
    n.x=clamp(x);n.y=n.dx=n.dy=n.walk=0;n.dir=q.x>=x?1:-1;
    n.physical=p.physical;n.prev=p.prev;n.broken=t.broken;
    p.guard=p.duck=false;p.chain=p.combo=0;p.series=null;
    for(const a of [p,n]){
      a.sprint=false;a.rest=a.runTravel=0;
      a.edges=[];a.inputs=[];a.pressed=a.forward=a.motion=a.tapTicks=a.control=0;
      a.intent=null;a.precise=a.guardAt=a.kickAt=-100;
      a.rushed=a.vanished=a.hard=a.knocked=a.captive=a.chased=a.bounced=false;
      a.clash=a.slide=a.roll=a.airStage=a.follow=a.finishWindow=0;
    }
    g.ids[i]=n.id;g.players[i]=n;t.bench[slot]=p;
    t.tag=t.held=null;t.entry=forced?0:T.attack-T.commit;
    if(!forced)t.lock=T.lock;
    emit(g,"change",i,{enter:n.id,exit:p.id});
  }
  function command(g,i,k,api){
    const {free,emit,spend,funded,rnd}=api;
    const t=g.teams[i],p=g.players[i],q=g.players[1-i];
    const key=p.pressed&49152;
    if(key&&!t.tag&&!t.held&&!t.entry){
      const slot=key&16384?0:1,n=t.bench[slot],other=g.teams[1-i];
      const landed=p.contact?.outcome==="clean"&&p.attackId===p.contact.id&&p.age-p.contact.age<=8;
      if(landed&&p.attack==="throw"&&q.stun&&q.hp&&!other.call&&!other.tag&&other.bench[slot].hp){
        // A throw can pull a chosen opponent off the bench. Clear the
        // outgoing hit reaction and deny immediate recovery of their wound.
        const x=q.x;
        q.blue=q.stun=q.y=q.dx=q.dy=q.hurtTicks=q.control=0;
        q.captive=q.knocked=q.spiked=q.wallFlight=q.blocked=false;delete q.effects.stun;
        swap(g,1-i,slot,true,emit);
        const entrant=g.players[1-i];entrant.x=x;entrant.dir=-p.dir;entrant.lock=13;
        other.lock=T.lock;other.shared=T.shared;p.contact=null;p.series=null;
        emit(g,"extract",i,{x,y:91});return 0;
      }
      const pass=p.attack==="meteor"&&landed&&q.stun;
      const rescue=p.blocked&&p.stun&&k&256&&!p.effects.guardBreak;
      if((pass||rescue)&&!t.call&&!t.lock&&!n.helperLock&&n.hp&&p.hp&&g.power[i]>=100){
        g.power[i]-=100;
        p.attack="";p.contact=null;p.y=p.dx=p.dy=p.stun=p.control=p.hurtTicks=0;
        p.blocked=p.captive=p.knocked=false;delete p.effects.stun;
        swap(g,i,slot,false,emit);t.entry=0;
        const next=g.players[i];
        next.attack=pass?"relay":"rush";next.age=0;next.attackId++;
        next.hit=false;next.contact=null;next.assisted=true;next.command=g.tick;
        next.dir=q.x>=next.x?1:-1;next.rushed=!pass;
        emit(g,pass?"relay":"rush",i,{direction:next.dir,price:100});return 0;
      }
    }
    if(t.tag){
      const a=t.tag,b=t.bench[a.slot];
      if(!eligible(p,free)||!b.hp||!funded(p,T.price)){t.tag=null;return k;}
      if(++a.age===T.commit){
        spend(p,T.price);swap(g,i,a.slot,false,emit);return k&264;
      }
      p.pressed=0;return 0;
    }
    if(t.entry){
      p.pressed&=264;return k&264;
    }
    const edge=p.pressed&49152;
    if(!t.held && edge)t.held={slot:edge&16384?0:1,bit:(edge&16384?16384:32768),age:0};
    const h=t.held;if(!h)return k;
    if(!h.age)h.physical=p.effects.drunk?(h.bit===16384?32768:16384):h.bit;
    const down=h.age===0||!!(p.physical&h.physical);
    if(down && ++h.age<T.hold)return k;
    t.held=null;
    const n=t.bench[h.slot];
    if(!n.hp||!p.hp||t.call||p.stun||p.effects.guardBreak)return k;
    if(down){
      if(!t.lock && eligible(p,free) && !p.effects.toast && funded(p,T.price)){
        t.tag={age:0,slot:h.slot};p.pressed=0;p.inputs=[];emit(g,"signal",i);return 0;
      }
    }else{
      const cancel=["body","kick"].includes(p.attack)&&p.contact?.outcome==="clean"&&
        p.age-p.contact.age>=3&&p.age-p.contact.age<=8;
      if(n.helperLock||t.shared||(!eligible(p,free)&&!cancel)||!funded(p,T.assist)||p.series?.assisted)return k;
      spend(p,T.assist);t.shared=T.shared;n.helperLock=T.cooldown;
      const caller=n.id,dir=p.dir;
      const call=t.call={age:0,slot:h.slot,id:caller,x:clamp(p.x-dir*60),dir,target:q.x,done:false};
      if(caller===4){
        n.choice=((n.choice??rnd(g,3))+1+rnd(g,2))%3;
        call.prop=["slipper","bag","keyboard"][n.choice];
      }
      if(cancel){p.attack="";p.contact=null;p.inputs=[];}
      emit(g,"assist",i,{name:assists[caller][0]});
    }
    return k;
  }
  function timing(id){
    const active=id===16?36:id===17?24:T.windup;
    const span=id===5?108:id===12?72:id===16||id===17?1:T.active;
    return {active,span};
  }
  function assist(g,i,hits,emit,shot){
    const t=g.teams[i],c=t.call;if(!c)return;
    const p=g.players[i],q=g.players[1-i],n=t.bench[c.slot],id=c.id;
    const [name,damage,range,h]=assists[id],age=c.age++;
    const {active,span}=timing(id);
    if(!n.hp||age>=active+span+T.recover){t.call=null;return;}
    if(age<T.windup)c.x=clamp(c.x+c.dir*(id===3?10:7));
    if(!c.hurt && !c.departed && age<active+span){
      const a=q.attack,m=a&&B.motion(a);
      if(m&&m.damage&&m.reach&&a!=="throw"&&q.age>=m.start&&q.age<=m.last&&
         (c.x-q.x)*q.dir>=0&&Math.abs(q.x-c.x)<=m.reach+(id===1&&age>=active?range:0)&&q.y+m.height<=222){
        const loss=Math.min(n.hp,m.damage);
        n.hp-=loss;B.aggression.hurt(n,loss);n.wounded=g.clock;n.blue=Math.min(S.baseHP-n.hp,(n.blue||0)+loss);
        c.hurt=true;c.done=true;c.age=active+span;
        emit(g,"assistHit",1-i,{x:c.x,y:h,damage:loss,target:n.id});
      }
    }
    if(age===active&&!c.hurt){
      if(id===5)c.target=clamp(c.x+c.dir*112);
      if([5,12,16].includes(id))c.departed=true;
    }
    if(age<active||age>=active+span||c.done)return;
    const d=(q.x-c.x)*c.dir;
    if([0,4,9,14].includes(id)){
      // From release onwards each projectile carries its own source and life.
      const speed=id===14?10:13;
      const kind=id===0?"drone":id===9?"ice":id===14?"egg":c.prop;
      const arc=id===14||kind==="keyboard";
      shot(g,i,kind,{x:c.x+c.dir*34,y:h,v:speed*c.dir,vy:arc?3.7:0,mode:arc?"arc":"straight",
        damage,assist:true,helper:id,egg:id===14,radius:12,stun:10,push:2,life:Math.ceil((range-34)/speed)});
      c.departed=true;
    }else if(id===17){
      const heal=Math.max(0,Math.min(4,12-t.heal,S.baseHP-p.hp));
      if(p.hp){t.heal+=heal;p.hp+=heal;}
    }else if(id===11){
      const j=g.shots.findIndex(s=>s.owner!==i&&!s.ultimate&&s.mode==="straight"&&Math.abs(s.x-c.x)<range);
      if(j<0)return;g.shots.splice(j,1);
    }else{
      if(q.effects.hide || q.effects.breakFree || p.series?.assisted)return;
      if(id===16||id===5){if(Math.abs(q.x-c.target)>range || (id===5&&q.y>=18))return;}
      else if(d<0 || d>range || q.y>h || h>q.y+(q.small?101:q.duck?138:222))return;
      if(id===13&&!q.y)return;
      hits.push([i,"assist",c.x,h,{damage,assist:true,helper:id,stun:id===12?0:10,push:id===8||id===10?13:2,source:n.id}]);
    }
    c.done=true;
  }
  function outcome(g,emit){
    if(!g.teams||g.time<=0||!score(g,0)||!score(g,1))return false;
    g.replacing=T.forced;g.shots=[];g.cars=[];g.freeze=0;g.scene=null;
    for(const t of g.teams)t.call=t.held=t.tag=null;
    for(const p of g.players){
      p.attack="";p.series=p.contact=null;p.guard=p.duck=false;
      p.stun=p.follow=p.airStage=p.dashLeft=p.chase=p.fly=p.spin=p.lock=p.chain=p.combo=0;
      p.y=p.dx=p.dy=0;
      p.rushed=p.vanished=p.hard=p.knocked=p.captive=p.chased=p.bounced=false;
      p.clash=p.slide=p.roll=p.finishWindow=0;
      for(const key of ["stun","ice","foldPush","pull"])delete p.effects[key];
    }
    emit(g,"replace",g.players[0].hp?1:0);return true;
  }
  function replace(g,keys,emit){
    g.players.forEach((p,i)=>{p.physical=keys[i]||0;p.edges=[];p.inputs=[];});
    if(--g.replacing)return;
    for(const [i,t] of g.teams.entries()){
      if(!g.players[i].hp)swap(g,i,t.bench.findIndex(p=>p.hp),true,emit);
      g.players[i].x=i?701:259;g.players[i].dir=i?-1:1;
    }
  }
  return {setup,score,valid,assists,age,command,assist,timing,outcome,replace,roster};
})();
if(typeof module!=="undefined")module.exports=NightShift;
