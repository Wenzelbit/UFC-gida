// Pair a thrower and the actual opponent on the action clock. All offsets
// are visual, in arena units. The flight, tech and chase remain authoritative.
const NightGrip=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const Forms=server?require("./night-forms"):NightForms;
  const pins=server?require("./night-guides"):NightGuides;
  // Body height, pull-in time, release time, horizontal pivot and arc height.
  const cast=[
    [218,3,7,54,149], // Джексон — клинч и толчок перчаткой
    [220,5,11,26,238], // Белоножко — маятник
    [216,4,9,47,181], // Богатов — отворот
    [200,3,8,7,204], // Чечёткин — подхват плечом
    [215,4,8,65,112], // Козлов — подсечка
    [220,4,9,6,220], // Квон — через плечо
    [198,3,9,57,120], // Макаров — ножницы
    [216,5,8,78,129], // Максимов — отталкивание
    [232,5,10,42,185], // Морозов — петля
    [219,4,8,71,109], // Мосин — скольжение
    [255,5,12,4,259], // Подосёнов — жим
    [214,5,10,11,186], // Полехина — поворот
    [202,3,7,64,174], // Сёмин — за ноги
    [226,4,11,46,233], // Шеститка — латная хватка
    [220,5,11,3,245], // Вальяников — силовой бросок
    [223,4,9,13,203], // Иваныч — залом
    [214,3,7,49,164], // Соколов — проход
    [227,5,10,61,195], // Моисеев — печать
    [221,3,8,74,142] // Кузин — подкат
  ];
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const grabs=a=>a==="throw"||a==="grapple";
  const power=a=>["airDrive","airKnee","airCrash","groundSmash"].includes(a);
  function pitch(p,q){
    if(p.attack!=="rush"||!p.series?.route||q.effects.hide||q.buff==="ghost")return;
    return Math.atan2(p.y-q.y-Math.max(0,q.dy)*Math.max(0,8-p.age)-12,
      Math.max(39,Math.abs(q.x-p.x)-75));
  }
  function pair(g,i){
    const p=g.players[i],q=g.players[1-i];
    if(!p||!q||!p.hp||!q.hp||p.stun||!q.stun||!grabs(q.reaction?.attack)||
       p.effects.hide||q.effects.hide||g.scene||g.end)return;
    const profile=Forms.profile(p);
    const [,pull,release,x,h]=profile?[0,profile.pull,profile.release,profile.x,profile.h]:cast[p.id];
    let t=g.clock-q.reaction.at;
    if(t<0||t>26)return;
    // A buffered chase clears captive on the first moving tick. Finish
    // the part of the arc still on screen before joining the real flight.
    // The remaining poses fit in the startup of the chase, even at frame 1.
    const chase=p.series?.route&&p.series.route===p.attack;
    if(chase){
      const start=t-p.age-1;
      if(start<0||start>=release+5)return;
      const duration=p.attack==="rush"?8:10;
      t=start+(p.age+1)*Math.max(1,(release+5-start)/duration);
      if(t>=release+5)return;
    }else if(!q.captive||!p.attack||p.contact?.id!==p.attackId||
      p.contact.outcome!=="clean"||!grabs(p.attack)&&p.attack!=="upper")return;
    return {p,q,t,pull,release,x,h,chase};
  }
  // Controlled attack phases on the action clock. Keep each held contact
  // stable through hit-stop and let the next button choose the recovery.
  const shapes=[.86,.70,.96,.80,.78,.82,.68,.86,.90,1.01,.76,.71,.99,.73,.60,.39];
  const coil=[2,2,3,3,2,2,1,3,2,2,3,1,1,3,3,2,1,3,1];
  function follow(g,p,i,images,atlas,cel){
    const a=p.attack,id=p.id,t=p.age,r=p.reaction;
    const key="surge"+id,base=cast[id][0];
    if(!images.has(key)||p.guard||p.roll||p.effects.ice||p.effects.summon||p.spin||p.prayer)return;
    function draw(n,dx=0,up=0,live=false){
      const [x,weight]=pins[key][n],box=atlas[key][n],aim=shapes[n];
      const width=n===15?1.26:1.35;
      const h=base*Math.min(aim+clamp(weight/100-aim,-.21,.17)*.72,width*box[3]/box[2]);
      return [key,n,h,clamp(x/100,.22,.78),up,dx,live];
    }
    const age=g.clock-r?.at;
    if(p.stun&&!p.blocked&&r){
      // Stay low through the small secondary bounce. An ordinary launch
      // reaction here used to make the grounded victim stand up twice.
      if(r.attack==="groundSmash"){
        if(age<2)return draw(15);
        if(age<10)return draw(14,-6*ease(age/6));
        return draw(15,-6*(1-ease((age-10)/4)));
      }
      if(r.attack==="airCrash"||r.attack==="spike"){
        if(!p.y&&age>0){
          if(p.stun<=4)return;
          return draw(15);
        }
        if(p.spiked)return age<2?draw(13,-6):draw(14,-4);
      }
      if(p.y&&["rush","vanish","airLight","airMedium","airDrive","airKnee"].includes(r.attack)){
        const high=["airLight","airKnee","vanish"].includes(r.attack);
        const recoil=ease((age+.6)/4)*(1-ease((age-5)/7));
        if(age<7)return draw(high?12:13,-(high?13:9)*recoil,high?2:11);
        if(age<11)return cel(8,.79,-4*recoil,5);
      }
      return;
    }
    if(p.stun||p.captive)return;
    const d=t-(B.moves[a]?.[1]||0);
    if(p.series?.route===a&&(a==="rush"||a==="vanish")){
      if(t<coil[id])return draw(0,7-3*t);
      if(t<5)return draw(1,-5+ease((t-coil[id])/2)*6);
      if(a==="rush"&&t<8)return draw(2,5+t-5,3);
      if(a==="vanish"&&t>=10&&t<13)return draw(3,-5+(t-10)*3,6);
      return;
    }
    if(p.y&&p.airStage===1&&!a&&p.series?.route&&g.clock-p.rushAt>=2)
      return draw(3,5-6*ease((g.clock-p.rushAt-2)/4),6);
    if(p.y&&p.series?.route&&a==="airLight"&&d< -2)return draw(4,-3,8);
    if(p.y&&p.series?.route&&a==="airMedium"&&d< -2)return draw(5,-3,8);
    if(a==="airDrive"){
      if(t<2)return draw(3,0,6);
      if(d< -2)return draw(4,-5,9);
      if(d<0)return cel(12,.81,1,7);
      if(d<4)return cel(13,.88,12-d*.6,5,true);
      return draw(4,8-11*ease((d-4)/5),6);
    }
    if(a==="airKnee"){
      if(t<2)return draw(4,2,6);
      if(d<0)return draw(5,-6+9*ease((d+4)/4),6+ease((d+4)/4)*6);
      if(d<5)return cel(14,.88,11-d*.6,8,true);
      return draw(5,6,9);
    }
    if(a==="airCrash"){
      if(t<2)return draw(5,4,8);
      if(d< -2)return draw(6,-6,16);
      if(d<0)return draw(7,3,9);
      if(d<3)return cel(15,.9,12,1,true);
      if(p.dropFinish)return draw(7,9,0);
      return draw(3,2,2);
    }
    if(a==="groundSmash"){
      if(t<2)return draw(8,3);
      if(d<0)return draw(9,-6+6*ease((d+4)/4));
      if(d<5)return draw(10,18,0,true);
      if(d<11)return draw(11,14-6*ease((d-5)/6));
      if(d<16&&images.has("vault"+id))return ["vault"+id,14,base*.84,.5,0,5];
      return cel(0,.96,4*(1-ease((d-16)/8)));
    }
  }
  function pose(g,p,i,images,atlas){
    if(g.scene||g.end||p.assistAge!==undefined||!p.hp||p.effects.hide)return;
    const body=Forms.profile(p),lock=pair(g,i);
    const carried=grabs(p.reaction?.attack)&&pair(g,1-i);
    if(body&&!carried)return Forms.pose(g,p,i,images,atlas,0,lock);
    const key="grip"+p.id,base=cast[p.id][0];
    if(!images.has(key))return;
    const cel=(n,size,dx=0,lift=0,live=false)=>{
      const [centre,weight]=pins[key][n],box=atlas[key][n];
      const scale=clamp(weight/100,size-.115,size+.10);
      const h=base*Math.min(.54*size+.46*scale,1.35*box[3]/box[2]);
      return [key,n,h,clamp(centre/100,.25,.75),lift,dx,live];
    };
    if(p.captive||carried){
      if(!body&&grabs(p.reaction?.attack)&&!p.y&&g.clock-p.reaction.at>13&&images.has("recoil"+p.id)){
        const n=p.stun>6?12:13;
        return ["recoil"+p.id,n,base*(n===12?.47:.71),pins["recoil"+p.id][n][0]/100,0,0];
      }
      const lock=carried;
      if(!lock)return;
      const {p:owner,t,pull,release,x,h}=lock;
      const u=ease(t/pull),v=ease((t-pull)/(release-pull)),w=ease((t-release)/5);
      const n=t<pull?8:t<release-1?9:t<release+2?10:11;
      // The torso is pulled towards the hands, lifted around the shoulder
      // or swept at knee level, then joins the true simulated fall.
      const hand=Forms.profile(owner)?.reach??104;
      const offset=hand-32*u+(x-hand+32)*v;
      const dx=(owner.x+owner.dir*offset-p.x)*p.dir*(1-w);
      const y=clamp(94+u*12+v*(h-106),66,300);
      const f=body?Forms.pose(g,p,i,images,atlas,n):cel(n,[.82,.68,.78,.62][n-8],dx);
      if(!f)return;
      f[5]=dx;
      f[4]=Math.max(-p.y,(y-p.y-f[2]*.5)*(1-w));
      if(!p.y&&t>release+3)return body?Forms.pose(g,p,i,images,atlas):undefined;
      return f;
    }
    if(!lock||lock.chase&&lock.t>lock.release){
      const blend=follow(g,p,i,images,atlas,cel);
      if(blend)return blend;
    }
    if(p.stun||p.roll||p.guard)return;
    const a=p.attack,d=p.age-(B.moves[a]?.[1]||0);
    if(lock&&(!lock.chase||lock.t<=lock.release)){
      const {t,pull,release}=lock;
      const n=t<2?2:t<pull?3:t<release-2?4:t<release?5:t<release+3?6:7;
      if(t>=release+6&&images.has("vault"+p.id)){
        const high=t>=release+10;
        return ["vault"+p.id,high?15:14,base*(high?.97:.85),.5,0,0];
      }
      return cel(n,[.96,.89,.87,.79,.96,.93,.88,.79][n],8-18*Math.sin(Math.PI*clamp(t/release,0,1))+8*ease((t-release+2)/3),0,n===2);
    }
    if(grabs(a)){
      if(a==="throw"&&p.approach&&p.age<2&&g.clock-p.approach.at<=4)return;
      if(a==="grapple"&&p.age>=4&&d< -5)return;
      if(d< -3)return cel(0,.96,-5);
      if(d<0)return cel(1,.84,3+3*(d+3));
      if(d<=4)return cel(2,.88,13,0,true);
      if(d<9)return cel(3,.8,4);
      if(d<15)return cel(7,.85,0);
      return cel(0,.97);
    }
    if(power(a)){
      if(a==="groundSmash"){
        if(d< -3)return cel(3,.72,0);
        if(d<0)return cel(5,.98,-6);
        if(d<6)return cel(7,.70,23,0,true);
        return d<13?cel(3,.8,8):cel(0,.97);
      }
      const n=a==="airDrive"?13:a==="airKnee"?14:15;
      if(d< -3)return cel(n===13?12:n===14?13:14,.81,3,4);
      if(d<0)return cel(12,.82,-7,7);
      if(d<6||n===15&&p.dropFinish)return cel(n,n===15?.91:.86,14-d*.62,n===15?-5:4,true);
      return cel(12,.79,1,6);
    }
  }
  // Pixel coordinates of the transparent seams between overlapping bounds.
  // Clip before caching the rim light so stray neighbouring ink never glows.
  const gaps={
    tempo0:{"14":[[958,1013],[958,1033],[956,1035],[956,1188],[952,1203],[954,1218]]},
    tempo5:{"13":[[618,989],[618,1103],[614,1108],[614,1118],[610,1124],[608,1133],[608,1143],[610,1145],[618,1146],[618,1154]]},
    tempo9:{"13":[[616,1022],[616,1116],[612,1120],[610,1129],[612,1134],[608,1140],[606,1149],[608,1165],[610,1166],[616,1167],[616,1169]]},
    tempo12:{"12":[[320,1026],[320,1052],[314,1072],[314,1110],[320,1122],[320,1197],[325,1204]]},
    tempo13:{"14":[[953,969],[953,1038],[964,1045],[962,1048],[953,1054],[953,1098],[944,1116],[942,1126],[942,1163],[944,1174],[947,1181],[953,1182],[953,1236]]},
    flare14:{"10":[[902,648],[902,745],[906,750],[908,758],[907,774],[902,786],[902,885],[898,896],[898,919],[902,925]]},
    surge1:{"14":[[898,1124],[898,1139],[894,1143],[888,1156],[890,1157],[890,1162],[886,1170],[886,1173],[888,1174],[886,1192]]},
    surge2:{"14":[[924,1123],[924,1165],[920,1169],[924,1172],[922,1176],[923,1182],[920,1188],[924,1190],[924,1204],[920,1208],[917,1218],[919,1221],[924,1223],[924,1230]]},
    surge5:{"14":[[904,1124],[904,1176],[902,1179],[904,1181],[904,1238]]},
    surge6:{"14":[[879,1115],[879,1145],[876,1148],[878,1159],[874,1161],[872,1165],[872,1171],[876,1172],[876,1179],[873,1182],[876,1193],[873,1197],[874,1200],[879,1204],[879,1233]]},
    surge8:{"14":[[895,1123],[893,1129],[894,1139],[890,1150],[886,1175],[888,1192],[882,1193],[884,1201],[880,1206],[880,1213],[890,1214],[890,1230]]},
    surge10:{"14":[[898,1113],[898,1180],[895,1190],[895,1191],[898,1192],[898,1207]]},
    surge11:{"14":[[914,1120],[914,1154],[910,1157],[908,1165],[912,1168],[908,1171],[904,1181],[906,1203],[912,1205],[914,1207],[914,1232]]},
    surge14:{"14":[[908,1117],[908,1217]]},
    surge17:{"14":[[908,1115],[902,1121],[902,1151],[898,1158],[894,1175],[896,1206],[900,1210],[902,1217],[902,1229]]},
    grip5:{
      8:[[288,673],[288,716],[296,717],[296,723],[293,724],[300,727],[300,733],[294,734],[292,735],[298,740],[298,746],[290,747],[288,749],[288,836],[278,850],[276,861],[278,875],[279,876],[288,877],[288,913]]
    },
    grip6:{
      1:[[638,36],[638,82],[652,83],[653,88],[650,97],[658,98],[658,106],[650,115],[648,122],[650,127],[656,131],[656,138],[655,139],[638,140],[638,243],[632,256],[632,264],[622,279],[618,292],[618,313],[622,318],[626,319],[638,320],[638,322]]
    },
    grip8:{
      8:[[291,672],[291,743],[294,747],[294,753],[291,754],[291,832],[288,839],[287,851],[288,866],[291,870],[291,891]]
    },
    grip10:{
      0:[[299,22],[299,89],[304,92],[304,96],[299,102],[299,106],[304,110],[304,115],[299,119],[299,286],[294,301],[294,308],[296,313],[299,315],[299,318]],
      1:[[626,22],[626,59],[630,62],[630,71],[626,73],[626,79],[630,82],[630,90],[626,92],[626,287],[622,296],[622,309],[626,314],[626,317]],
      6:[[941,352],[941,597],[939,626],[941,639]],
      8:[[266,692],[266,700],[270,701],[272,703],[272,707],[277,708],[278,709],[278,718],[272,724],[274,725],[279,726],[280,727],[280,735],[278,737],[271,738],[276,745],[276,750],[274,752],[266,753],[266,793],[262,802],[262,808],[254,820],[251,838],[254,854],[256,856],[266,857],[266,872],[262,878],[260,892],[260,900],[266,910]]
    },
    grip13:{
      5:[[610,351],[610,423],[606,440],[606,448],[610,449],[609,542],[610,612],[612,614],[610,634]],
      6:[[939,379],[936,382],[942,383],[944,384],[946,388],[944,391],[939,392],[936,396],[941,397],[946,405],[944,408],[936,409],[940,414],[940,425],[934,426],[934,463],[928,478],[927,495],[921,517],[924,547],[928,556],[934,557],[934,634]]
    },
    grip14:{
      6:[[940,365],[940,381],[944,382],[944,390],[940,393],[940,399],[942,401],[946,402],[946,409],[945,410],[940,411],[940,421],[943,425],[940,430],[940,533],[934,546],[936,563],[940,570],[940,596],[936,604],[935,617],[940,622]]
    },
    grip18:{
      13:[[614,951],[614,1011],[616,1014],[614,1028],[614,1219]]
    }
  };
  function stamp(c,key,n,sheet,x,y,w,h,left,top,dw,dh){
    const cuts=gaps[key];
    if(!cuts||!cuts[n]&&!cuts[n-1])return false;
    c.save();c.translate(left,top);c.scale(dw/w,dh/h);c.translate(-x,-y);
    for(const side of [0,1]){
      const points=cuts[n-side];
      if(!points)continue;
      const edge=side?x:x+w,other=side?x+w:x;
      c.beginPath();c.moveTo(other,y);c.lineTo(edge,y);
      c.lineTo(edge,points[0][1]);
      for(const [u,v] of points)c.lineTo(u,v);
      c.lineTo(edge,points.at(-1)[1]);c.lineTo(edge,y+h);c.lineTo(other,y+h);
      c.closePath();c.clip();
    }
    c.drawImage(sheet,x,y,w,h,x,y,w,h);c.restore();
    return true;
  }
  return {pose,pair,power,stamp,pitch};
})();
if(typeof module!=="undefined")module.exports=NightGrip;
