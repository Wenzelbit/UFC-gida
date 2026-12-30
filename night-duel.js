// Universal options for UFC GIDA. Match state is plain snapshot data.
// Timings are moving ticks at 72 Hz except for the explicit freeze on contact.
function createDuel(B,{emit,notice,apply,heal,spend,funded,inside,explain,cancelMotion,Shift,Strings}){
  const S=B.stats,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const options=["rush","vanish","parry","focus","overhead","meteor","grapple","relay"];
  const retreat=p=>p.attack==="vanish"&&p.age>=5&&p.age<10;
  const heavy=p=>p.id===10||p.horse||p.big;
  const cheap=s=>!s.ultimate&&!s.assist&&!s.egg&&!s.delay&&s.skill!=="shock"&&s.mode==="straight"&&["fire","drain","drone","ice","perfume","burp","food"].includes(s.kind);
  function reset(g){
    g.power=[100,100];g.spark=[0,0];g.fired=[false,false];g.scars=[];
  }
  function earn(g,i,n){
    g.power[i]=Math.min(300,g.power[i]+n);
  }
  function mend(p,n){
    if(!p.hp||!p.blue)return;
    const h=p.hp;heal(p,Math.min(p.blue,n));
    p.blue=Math.max(0,Math.min(S.baseHP-p.hp,p.blue-(p.hp-h)));
  }
  function tick(g,i){
    const p=g.players[i],team=g.teams?.[i];
    if(p.lift&&g.clock>p.lift.until){
      p.lift=p.transfer=null;p.airKeys=[];
      if(p.series?.reserve){
        const q=g.players[1-i];
        if(q.stun)apply(q,"breakFree",B.duration.breakFree+Math.min(q.stun,16));
        p.lastSeries=p.series.count;p.series=null;p.combo=p.chain=p.follow=0;
      }
    }
    if(team){
      for(const b of team.bench){
        if(b.hp&&b.blue&&g.clock-b.wounded>=90&&!b.effects.stun&&!b.poison&&team.call?.id!==b.id)mend(b,.047);
      }
      if(p.hp&&team.bench.every(b=>!b.hp)){
        if(!team.last){team.last=true;earn(g,i,100);emit(g,"alone",i);}
        earn(g,i,.055);
      }
    }
    if(g.spark[i]){
      if(p.hp>S.sparkHP||!p.hp)g.spark[i]=0;
      else{
        mend(p,Math.min(.11,S.sparkHP-p.hp));
        if(g.spark[i]>1||!team?.last||!p.series)g.spark[i]--;
      }
    }
  }
  function contact(g,i,a,blocked,loss,o){
    const q=g.players[1-i];
    if(loss&&q.hp){
      const frac=.4-(g.spark[i] ? .2 : 0)-(g.teams?.[i].last ? .1 : 0);
      q.blue=Math.max(0,Math.min(S.baseHP-q.hp,(q.blue||0)+loss*frac));
      q.wounded=g.clock;
    }
    if(o.ultimate||o.assist||a==="puddle"||a==="meteor"||a==="relay")return;
    if(loss||blocked){
      const rapid=a==="milk"||a==="chip";
      earn(g,i,(rapid?1:blocked?6:11)*(g.spark[i]?2:1));
      earn(g,1-i,rapid?1:blocked?4:8);
    }
  }
  function change(g,i,name,price=0){
    const p=g.players[i];
    if(g.power[i]<price){
      notice(g,i,"Импульс ×"+price/100,false,36);
      explain(g,p,name,"Мало импульса");return false;
    }
    g.power[i]-=price;
    cancelMotion(p);
    p.attack=name;p.attackId++;p.age=0;p.contact=null;p.hit=false;
    p.guard=p.duck=p.smoking=p.assisted=p.linked=false;
    p.walk=p.turnDelay=p.landing=0;p.command=g.tick;
    if(!p.y)p.dx=p.dy=0;
    p.dir=g.players[1-i].x>=p.x?1:-1;
    emit(g,name,i,{price,direction:p.dir});explain(g,p,name,"",price);
    return true;
  }
  function stop(p,lock=0){
    p.attack="";p.age=0;p.inputs=[];p.contact=null;p.walk=0;
    p.guard=p.duck=false;p.lock=lock;p.hit=false;
  }
  function pulse(g,i){
    const p=g.players[i],q=g.players[1-i];
    if(g.fired[i]||p.hp>S.sparkHP||p.effects.guardBreak||p.captive||p.stun&&!p.blocked){
      notice(g,i,g.fired[i]?"Всплеск потрачен":"Всплеск при 30 HP",false,40);return;
    }
    g.fired[i]=true;
    const alive=g.teams?Shift.roster(g,i).filter(a=>a.hp).length:2;
    g.spark[i]=(4-alive)*7*B.hz;
    delete p.effects.stun;p.stun=0;p.blocked=false;cancelMotion(p);stop(p,8);
    if(Math.abs(p.x-q.x)<245&&!q.stun&&!q.effects.hide&&!q.guard){
      q.x=inside(q.x+(q.x<p.x?-1:1)*86);q.lock=Math.max(q.lock,8);
    }
    apply(p,"breakFree",12);emit(g,"surge",i);g.freeze=Math.max(g.freeze,6);
  }
  function command(g,i,k){
    const p=g.players[i],q=g.players[1-i],edge=p.pressed,a=p.attack,c=p.contact;
    const clean=c?.id===p.attackId&&c.outcome==="clean"&&p.age-c.age<=9;
    const projectile=g.clock-(p.shotConfirm??-100)<=9&&q.stun;
    if(p.prayer||p.spin||p.effects.hide||p.effects.summon||p.effects.burst||p.effects.cow&&!p.milkMelee||p.effects.ice||p.dashLeft)return false;
    const rising=!!a&&B.launcher(a,{skill:p.skill,
      string:p.stringId===p.attackId?p.route:""});
    const seek=(k&512)&&(edge&3072)?(edge&2048?"rush":"vanish"):"";
    const launch=p.lift;
    const ready=launch&&launch.series===p.series?.id&&launch.until>=g.clock&&
      launch.target===q.id&&q.stun&&q.hp&&!q.effects.breakFree&&!p.stun;
    // A buffered chase belongs to one launch. Preserve individual button
    // edges through hit-stop, including which of the two branches was tapped.
    let queuedLaunch=false;
    if(seek&&a&&p.stringId===p.attackId&&p.route&&p.inputs.length&&
        p.inputs.every(e=>Strings.button(e.cmd))){
      const path=p.route+p.inputs.map(e=>Strings.button(e.cmd)).join("");
      queuedLaunch=path==="HHHH"||["upper","sweep"].includes(Strings.next(p.id,path));
    }
    if(seek&&!ready&&!p.series?.route&&(queuedLaunch||rising&&!p.contact&&p.age<=B.motion(a).last)){
      p.transfer=seek;p.pressed&=~3072;return false;
    }
    const chasing=p.series?.route&&a===p.series.route;
    if((p.transfer||chasing)&&edge&48){
      const keys=p.airKeys??=[];
      if(keys.length<4)keys.push({cmd:(edge&16?16:32)|(g.mixAir?k&3:0),tick:p.edgeTick});
      p.pressed&=~48;
    }
    if(ready&&!p.series.route&&(seek||p.transfer)){
      const style=seek||p.transfer,keys=p.airKeys||[],queued=p.edges;
      p.transfer=null;p.airKeys=[];
      if(style==="rush"&&!funded(p,18)){notice(g,i,"Подлёт · 18 энергии",false,32);return true;}
      if(change(g,i,style,style==="vanish"?100:0)){
        if(style==="rush")spend(p,18);
        p.edges=queued;p.airKeys=keys;p.series.route=style;p.series.takeoff=p.series.count;
        // Old snapshots retain the original fixed light/heavy paths.
        if(g.mixAir)p.series.mix=true;
        delete p.series.reserve;delete p.series.stringEnd;
        p.rushed=style==="rush";p.vanished=!p.rushed;
        p.dx=p.dy=0;
        // A low sweep or a late projectile confirm may already be falling.
        // Keep the new pursuit bounded, with no second launch from its hits.
        q.knocked=q.hard=q.wallFlight=q.captive=false;
        if(q.y<40&&q.dy<5)q.dy=8;
        apply(q,"stun",32);q.stun=q.effects.stun;
        return true;
      }
    }
    if(chasing)return false;
    if(p.series?.stringEnd&&a)return false;
    if((k&256)&&(edge&4096)&&!p.y&&!p.lock&&!a){
      pulse(g,i);return true;
    }
    if(p.stun&&!p.blocked)return false;
    if((k&512)&&(edge&1024)&&!p.lock&&!p.effects.guardBreak&&!q.effects.hide&&
       (!a||clean||projectile)&&!p.horse&&!p.big&&!p.vanished){
      const blocked=p.stun&&p.blocked;
      if(change(g,i,"vanish",blocked?200:100)){
        if(blocked){delete p.effects.stun;p.stun=0;p.blocked=false;}
        p.vanished=true;p.dx=0;
      }else if(a||p.stun)return false;
      return true;
    }
    if(p.stun||p.lock)return false;
    if(!p.y&&!(k&11)&&k&512&&edge&64&&(!a||clean||projectile)&&!q.effects.hide){
      if(change(g,i,"meteor",200)){
        g.freeze=Math.max(g.freeze,10);
        return true;
      }
      return !a;
    }
    // A hit-confirmed jump keeps the ongoing chain and its scaling.
    // It may change height once per series, including after a pursuit.
    if(edge&4&&clean&&p.age-c.age<=6&&q.stun&&q.hp&&!heavy(p)&&p.series&&!p.series.jumped&&
       (a==="jab"||a==="body"||a==="airLight"||a==="airMedium")){
      const airborne=!!p.y;
      p.series.jumped=true;stop(p);
      p.dx=k&3?(k&2?6:-6):p.dir*3;
      p.dy=airborne?clamp(q.dy+2,4.5,8):14;
      p.flyUsed=true;p.fly=p.follow=0;p.advance=null;
      emit(g,"rebound",i,{y:p.y,cancel:a});explain(g,p,"Продолжение в прыжке");
      return true;
    }
    // Real keyboards deliver a two-button grab on consecutive input
    // edges. Accept either order, only before an unlinked opener is live.
    if(g.mixAir&&!p.y&&!p.stun&&!p.guard&&!p.linked&&!p.contact&&p.age<3&&
       !(k&264)&&(k&48)===48&&
       (a==="jab"&&p.route==="L"&&edge&32||a==="body"&&p.route==="H"&&edge&16))
      return change(g,i,"grapple");
    if(a)return false;
    if(!p.y&&(k&256)&&!(k&8)&&!p.manaLock&&!p.effects.guardBreak){
      if(edge&16)return change(g,i,"parry");
      if(edge&32)return change(g,i,"focus");
    }
    if(k&512&&edge&2048&&!p.rushed&&!p.airStage&&!q.effects.hide){
      if(!funded(p,18)){notice(g,i,"Подлёт · 18 энергии",false,32);return true;}
      spend(p,18);change(g,i,"rush");p.rushed=true;p.dx=p.dy=0;return true;
    }
    if(!p.y&&!p.guard&&!(k&11)&&k&512&&edge&32)return change(g,i,"overhead");
    if(!p.y&&(k&48)===48&&edge&48&&!(k&256))return change(g,i,"grapple");
    if(p.y&&edge&4&&!p.flyUsed&&!p.chase&&!p.airStage&&!heavy(p)&&p.y>=45){
      p.flyUsed=true;p.fly=0;p.dy=12.8;p.dx=k&3?(k&2?6:-6):p.dx*.3;
      emit(g,"rebound",i,{y:p.y});return true;
    }
    if(p.y&&!p.chase&&!p.fly&&!p.airStage&&(k&256)&&!p.manaLock&&!p.effects.guardBreak&&p.energy>0){
      p.guard=true;p.walk=0;return true;
    }
    return false;
  }
  function advance(g,i,k){
    const p=g.players[i],q=g.players[1-i],a=p.attack;
    if(!options.includes(a))return false;
    const t=++p.age,dist=Math.abs(q.x-p.x);
    if(a==="focus"){
      // A team may hold a full charge with a direction for the shared prize.
      const contest=g.bonus?.marks===5&&g.bonus.winner<0&&g.power[i]===300&&k&3;
      if((k&288)!==288||g.power[i]>=300&&!contest){stop(p,7);return true;}
      if(contest){
        if(!p.claim||p.claim.id!==p.attackId)p.claim={id:p.attackId,age:0};
        p.claim.age++;return true;
      }
      if(t>=10)earn(g,i,t<45?1.12:2.1);
      if(t%36===12)emit(g,"chargeBeat",i);
      return true;
    }
    if(a==="rush"){
      if(t>=5){
        const dx=(q.x-p.x)*p.dir,dy=q.y+(p.series?.route?18:54)-p.y;
        const vx=Math.min(25,11+(t-5)*2);
        p.dx=clamp(dx-92,0,vx)*p.dir;
        p.dy=p.series?.route?clamp(dy*.48,-23,27):clamp(dy*.28,-18,18);
        if(t===5)emit(g,"jet",i,{direction:p.dir,y:p.y});
        if(t>=8&&(dx<0||t>=39)){stop(p,11);p.dx*=.25;return true;}
      }
    }else if(a==="vanish"){
      if(t===5)emit(g,"fade",i,{y:p.y});
      if(t===10){
        const d=p.dir;
        q.x=clamp(q.x,S.left+(d<0?100:0),S.right-(d>0?100:0));
        p.x=q.x+d*100;p.y=q.y;p.dx=p.dy=0;p.dir=-d;
        emit(g,"returnStrike",i,{y:p.y,direction:p.dir});
        if(g.spark[i]&&k&1024&&!p.series?.route){stop(p);return true;}
      }
      if(t>=10&&p.series?.route)p.dy=q.dy;
    }else if(a==="overhead"||a==="grapple"||a==="meteor"||a==="relay"){
      const start=a==="grapple"?6:a==="meteor"?3:a==="relay"?1:11;
      if(t>=start&&t<B.moves[a][1]){
        const speed=a==="meteor"||a==="relay"?26:a==="grapple"?14:8;
        p.x+=p.dir*clamp(dist-S.spacing,0,speed);
      }
    }
    if(t>=B.moves[a][2]){stop(p);return false;}
    return true;
  }
  function rebound(p,dir){
    stop(p,8);p.dx=dir*6;p.dy=6;p.y=Math.max(2,p.y);p.flyUsed=false;
  }
  function meet(g,hits){
    const [p,q]=g.players,d=p.x<=q.x?1:-1;
    const pair=hits.filter(h=>h[4]?.attackId!==undefined);
    const rush=p.attack==="rush"&&q.attack==="rush"&&Math.min(p.age,q.age)>=5&&Math.abs(q.x-p.x)<146&&Math.abs(q.y-p.y)<100;
    const match=pair.length===2&&pair[0][1]===pair[1][1]&&["kick","body","overhead","meteor","vanish"].includes(pair[0][1]);
    if(rush||match){
      for(const h of pair)hits.splice(hits.indexOf(h),1);
      if(rush){rebound(p,-d);rebound(q,d);}
      else{
        stop(p);stop(q);p.x=inside(p.x-d*24);q.x=inside(q.x+d*24);
        p.clash=q.clash=5;
      }
      emit(g,"clash",0,{x:(p.x+q.x)/2,y:(p.y+q.y)/2+128,air:rush});
      g.freeze=Math.max(g.freeze,7);return;
    }
    for(const h of pair){
      const [i,a]=h,owner=g.players[i],victim=g.players[1-i];
      if(a!=="grapple"&&a!=="throw")continue;
      if(victim.stun||victim.y||victim.effects.breakFree||victim.small)continue;
      if(victim.attack==="throw"&&victim.age<=5||victim.attack==="grapple"&&victim.age>=9||
        victim.pressed&1024&&!victim.lock&&!victim.attack){
        for(const entry of pair)if(hits.includes(entry))hits.splice(hits.indexOf(entry),1);
        for(const z of g.players){stop(z,7);z.pushOff=1;z.clash=7;}
        g.freeze=Math.max(g.freeze,5);
        emit(g,"tech",i,{x:(owner.x+victim.x)/2,y:122});return;
      }
    }
  }
  function reject(g,i,a,o,pierce){
    const q=g.players[1-i],p=g.players[i];
    if(retreat(q)&&!o.ultimate)return true;
    if(q.attack==="rush"&&q.age>=5&&cheap(o)){
      emit(g,"deflect",1-i,{y:q.y+102});return true;
    }
    if(q.attack==="upper"&&q.age>=3&&q.age<=12&&["rush","airLight","airMedium","air","spike","airDrive","airKnee","airCrash"].includes(a)){
      emit(g,"intercept",1-i);return true;
    }
    if(pierce||o.ultimate||o.assist||a==="puddle"||q.attack!=="parry"||q.age>5)return false;
    const perfect=q.age<=1;
    stop(q,perfect?1:6);q.clash=perfect?8:6;
    if(o.attackId!==undefined){
      if(a==="rush")rebound(p,p.x>=q.x?1:-1);
      else stop(p,perfect?16:9);
      p.pushOff=1;p.combo=p.chain=0;p.series=null;
    }
    earn(g,1-i,perfect?30:14);
    g.freeze=Math.max(g.freeze,perfect?8:4);
    emit(g,"reflect",1-i,{x:q.x+q.dir*55,y:q.y+127,perfect,direction:q.dir});
    return true;
  }
  function after(g,i,a,clean,blocked,o){
    const p=g.players[i],q=g.players[1-i];
    if(blocked&&q.y){q.flyUsed=q.vanished=q.rushed=false;}
    if(clean&&o.source!==undefined&&!o.assist&&!o.ultimate&&!o.mode?.match(/pool|pulse|trap|bomb|drop/))p.shotConfirm=g.clock;
    if(!clean&&!blocked)return;
    // Only the original attacker can confirm this launch. Do not grant
    // a second pursuit for a hit inside the existing aerial string.
    if(clean&&!o.ultimate&&!o.assist&&p.series&&!p.series.route&&!p.chased&&
       !q.effects.breakFree&&B.launcher(a,o)){
      p.lift={series:p.series.id,target:q.id,until:p.series.reserve??g.clock+15,at:g.clock};
      if(o.string!=="HHHH")emit(g,"launcher",i,{x:q.x,y:q.y+100,direction:p.dir});
    }
    if(clean&&a===p.series?.route&&!q.effects.breakFree){
      stop(p);p.y=Math.max(22,q.y);p.dy=q.dy=7.6;p.dx=p.dir*2.4;q.dx=p.dir*2;
      p.chased=p.flyUsed=true;p.airStage=1;p.rushAt=g.clock;
      apply(q,"stun",24);q.stun=q.effects.stun;
      emit(g,"pursuit",i,{y:p.y,direction:p.dir});
      return;
    }
    if(a==="rush"&&p.attack===a){
      if(blocked){
        rebound(p,-p.dir);if(g.spark[i]){p.lock=1;p.dx*=.25;}
      }else if(!q.effects.breakFree){
        stop(p);p.y=Math.max(22,p.y);p.dy=10;p.dx=p.dir*3;p.chased=true;p.airStage=1;p.rushAt=g.clock;
        q.dy=8;q.dx=p.dir*2;apply(q,"stun",22);q.stun=q.effects.stun;
      }
    }
    if(!clean)return;
    if(a==="vanish"&&!q.effects.breakFree){
      q.dy=6;q.dx=p.dir*13;q.wallFlight=true;
      apply(q,"stun",27);q.stun=q.effects.stun;
    }
    if(a==="meteor"||a==="relay"){
      q.knocked=true;q.hard=true;q.dy=3;q.dx=p.dir*7;
      emit(g,"smash",i,{x:q.x,y:q.y+94,direction:p.dir});
      g.freeze=Math.max(g.freeze,10);
    }else if(!o.ultimate&&a!=="puddle"&&a!=="chip"&&a!=="milk")q.hard=false;
    if(a==="grapple"&&p.attack===a&&!q.effects.breakFree){
      p.attack="upper";p.age=B.moves.upper[1];p.hit=true;p.follow=10;
      p.contact={id:p.attackId,age:p.age,outcome:"clean"};
      q.dy=12;q.dx=p.dir*4;
    }
  }
  function ground(g,i,p){
    p.vanished=p.rushed=false;
    if(p.stun&&(p.spiked||p.hard)){
      const n=p.hard?17:10;
      p.slide=Math.min(n,p.stun);p.slideDir=Math.sign(p.dx)||-p.dir;
      const mark={x:p.x,arena:g.arena,dir:p.slideDir,t:g.tick};
      g.scars.push(mark);if(g.scars.length>5)g.scars.shift();
      emit(g,"skid",i,{y:0,direction:p.slideDir,hard:!!p.hard});
    }
  }
  function recover(g,i,k){
    const p=g.players[i];
    if(p.slide){
      if(!p.stun)p.slide=0;
      else{
        p.dx=p.slideDir*p.slide*.45;p.slide--;return false;
      }
    }
    if(p.roll){
      p.x=inside(p.x+p.rollDir*(p.roll>=4?10:4));p.roll--;
      p.walk=0;return true;
    }
    if(!p.stun&&p.knocked){
      const allow=!p.hard&&!p.y;
      p.knocked=p.hard=false;
      if(allow&&k&3&&k&256){
        p.roll=9;p.rollDir=k&2?1:-1;
        p.guard=p.duck=false;p.dx=p.dy=0;apply(p,"breakFree",8);
        emit(g,"recover",i,{y:0,direction:p.rollDir});return true;
      }
    }
    return false;
  }
  // Evaluate after both players moved and all collisions resolved. A hit on
  // the last charge tick interrupts the claim. A simultaneous claim is a tie.
  function bonus(g,keys){
    const goal=g.bonus;
    if(!goal||goal.winner>=0||g.players.some(p=>!p.hp))return;
    if(goal.marks<5){
      const event=g.events.findLast(e=>e.tick===g.tick&&(
        e.kind==="tech"||e.kind==="intercept"||e.kind==="reflect"&&e.perfect||
        e.kind==="hit"&&e.streak===3));
      if(event&&++goal.marks===5)emit(g,"overtime",event.owner);
      return;
    }
    const claims=[];
    for(const [i,p] of g.players.entries()){
      if(p.attack==="focus"&&p.claim?.id===p.attackId&&p.claim.age>=14&&g.power[i]===300){
        claims.push(i);stop(p,7);
      }
    }
    if(!claims.length)return;
    if(claims.length===2){
      emit(g,"clash",0,{x:(g.players[0].x+g.players[1].x)*.5,y:120});return;
    }
    const i=goal.winner=claims[0],team=g.teams[i],p=g.players[i];
    const restore=!!(keys[i]&(p.dir===1?2:1));
    g.power[i]=0;goal.restore=restore;
    if(!restore)team.lock=team.shared=0;
    for(const n of Shift.roster(g,i)){
      if(!n.hp)continue;
      if(restore)mend(n,12);
      else{
        n.helperLock=n.cooldown=0;
        n.energy=Math.min(S.maxEnergy,n.energy+30);
      }
    }
    emit(g,"bonus",i,{restore});g.freeze=Math.max(g.freeze,6);
    notice(g,i,restore?"Премия · восстановление":"Премия · все готовы",true,85);
  }
  function shotClash(g){
    if(g.shots.length<2)return;
    const gone=new Set();
    for(let i=0;i<g.shots.length;i++){
      const a=g.shots[i];if(!cheap(a)||gone.has(a))continue;
      for(const b of g.shots.slice(i+1)){
        if(a.owner===b.owner||gone.has(b)||!cheap(b)||a.v*b.v>=0)continue;
        if((b.x-a.x)*(a.v-b.v)<0||Math.abs(a.y-b.y)>a.radius+b.radius||Math.abs(a.x-b.x)>a.radius+b.radius+Math.abs(a.v-b.v))continue;
        gone.add(a);gone.add(b);emit(g,"deflect",a.owner,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});break;
      }
    }
    if(gone.size)g.shots=g.shots.filter(s=>!gone.has(s));
  }
  return {reset,tick,command,advance,meet,reject,after,contact,ground,recover,shotClash,bonus,retreat};
}
if(typeof module!=="undefined")module.exports=createDuel;
