// A cel is [sheet, index, height, pivot, foot lift, local offset].
// All phases derive from match state. Rendering may skip frames without
// changing the rhythm for the other player or a late spectator.
const NightMotion=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const {moves,duration:D,stats:S}=B;
  const cels=typeof module!=="undefined"?require("./night-cels"):NightCels;
  const signature=typeof module!=="undefined"?require("./night-signature"):NightSignature;
  const ink=k=>k==="pulse15"?148:/^(tempo|stitch|latch|soar|flare|surge|grip|vault|recoil|turn|brave|star|shift|chain|burst|pulse|clinch|drive|hero|wild|plume|titan|visitor|reel|pocket|mount|cannon|morph)\d+$/.test(k)?53:0;
  // Rest choreography: drawing order, durations in ticks, height per drawing,
  // stride in world units, running heights and the two airborne beats.
  const actors=[
    ["01210123",[12,5,8,6,9,5,7,18],[221,217,208,218],112,[183,191,187,172,184,179],4], // Джексон
    ["01012321",[23,8,10,9,7,15,8,11],[223,219,218,224],194,[199,188,177,154,181,190],13], // Белоножко
    ["012321",[34,14,9,25,11,15],[214,218,224,220],132,[190,185,180,167,186,181],4], // Богатов
    ["01232321",[21,7,6,4,8,4,7,10],[156,177,198,214],182,[135,146,153,146,163,158],12], // Чечёткин
    ["0121012321",[10,7,13,9,8,7,6,20,5,6],[217,212,214,220],154,[198,191,172,167,195,186],15], // Козлов
    ["0101232101",[10,6,8,5,5,10,4,6,10,7],[221,215,217,216],165,[190,183,181,175,186,190],8], // Квон
    ["012321",[7,7,8,9,6,8],[191,164,143,171],152,[159,143,152,146,168,173],10], // Макаров
    ["00121012321",[19,15,13,24,9,17,9,10,19,7,12],[221,216,224,222],147,[187,182,176,178,180,188],5], // Максимов
    ["01232101",[28,12,16,19,10,12,22,10],[232,229,224,226],176,[201,191,182,174,184,191],9], // Морозов
    ["01233210",[25,13,9,16,10,7,10,17],[224,221,210,207],208,[159,155,148,142,151,154],6], // Мосин
    ["01232121",[25,9,12,21,11,13,7,15],[262,257,260,254],139,[227,215,212,203,219,225],3], // Подосёнов
    ["0123210",[32,12,19,23,9,14,22],[215,212,213,216],172,[204,196,186,171,192,198],8], // Полехина
    ["01012321",[8,5,7,5,6,9,6,5],[200,208,216,202],126,[175,183,176,163,173,176],9], // Сёмин
    ["0123321",[32,11,12,18,8,10,16],[221,218,226,240],181,[178,169,157,154,170,174],6], // Шеститка
    ["01012321",[23,14,16,9,21,13,10,14],[221,225,230,221],145,[206,202,198,186,195,203],4], // Вальяников
    ["01210310",[37,11,21,12,24,17,9,17],[223,221,222,217],177,[220,222,217,189,206,214],6], // Иваныч
    ["01213210",[29,8,12,8,27,6,11,12],[218,214,218,221],134,[192,201,192,184,197,189],12], // Соколов
    ["012321",[31,22,14,28,21,19],[223,217,220,218],192,[215,206,195,184,191,204],8], // Моисеев
    ["01210132",[9,5,4,6,7,5,6,8],[225,219,216,210],168,[189,184,178,157,182,189],11] // Кузин
  ];
  // Phase-align the weight transfer to the change of drawing. Neighbouring
  // poses share the same height and center at the changeover. No crossfade.
  function sample(values,i,u){
    const len=values.length,n=values[i];
    const other=values[(i+(u<.5?-1:1)+len)%len];
    const v=Math.abs(u-.5)*2;
    return n+.5*(other-n)*v*v*(3-2*v);
  }
  const rhythms=actors.map(([seq,times,h])=>{
    const ids=Array.from(seq,Number);
    return {ids,period:times.reduce((a,b)=>a+b),heights:ids.map(n=>h[n])};
  });
  function idle(p){
    const {ids,period,heights}=rhythms[p.id],times=actors[p.id][1];
    let t=(p.rest||0)%period,i=0;
    while(t>=times[i])t-=times[i++];
    const n=ids[i],u=t/times[i];
    const pivot={3:[.48,.5,.5,.49],6:[.48,.48,.52,.52],7:[.52,.52,.52,.37],
      11:[.5,.5,.5,.4],13:[.54,.56,.47,.46],15:[.51,.5,.29,.47]}[p.id]?.[n]??.5;
    return ["pulse"+p.id,n,sample(heights,i,u),pivot,0,0];
  }
  function sprint(p,travel){
    const [,,,stride,h,bounce]=actors[p.id];
    const cycle=(travel%stride)/stride,step=Math.floor(6*cycle),u=cycle*6-step;
    const lift=bounce*Math.max(0,Math.sin(cycle*4*Math.PI-Math.PI*.59));
    const pivot=p.id===8||p.id===13?.55:p.id===15?.38:p.id===9?.57:.5;
    return ["pulse"+p.id,4+step,sample(h,step,u),pivot,lift,3*Math.sin(cycle*4*Math.PI)];
  }
  function scale(id){
    return id===10?1.19:id===8?1.054:id===11?.97:1;
  }
  function assist(p){
    const {id,assistAge:t,assistAt:start}=p;
    const dt=t-start;
    if(p.assistHurt)return ["clinch"+id,dt<13?12:13,(dt<13?221:182)*scale(id),.5,0,0];
    if(t<9)return sprint(p,t*10);
    // The prop leaves the hand on the same tick it becomes a projectile.
    if([4,9,14].includes(id)){
      if(dt<0)return ["clinch"+id,15,217,.48,0,0];
      if(dt<10)return ["pulse"+id,dt<6?14:15,201,.42,0,0];
    }
    if(dt<0)return ["pulse"+id,13,201*scale(id),.52,0,0];
    if(dt<10){
      const h=({1:188,3:132,5:165,6:121,13:242}[id]||217)*scale(id);
      return ["clinch"+id,15,h,[1,2,3,6,8,15].includes(id)?.35:.48,0,0];
    }
    return dt<15?["pulse"+id,12,206*scale(id),.5,0,0]:idle(p);
  }
  function visitor(p,t){
    const age=D.summon-p.effects.summon;
    const cell=age<10?Math.floor(age*.4):p.effects.summon<18?15:
      t<12?4+Math.floor(t/3):t<30?8+Math.floor((t-12)/4.5):
      t<34?12:t<48?13:t<59?14:4+Math.floor(t/5)%4;
    const h=[177,190,154,165,184,181,172,184,193,201,205,202,188,172,182,201][cell];
    return ["visitor10",cell,h,cell===13?.43:.5,age<5?(5-age)*11:0];
  }
  // Timings refer to the first live frame, including hits held in hitstop.
  // Reserve the last beats of recovery for returning to this fighter's guard.
  function strike(p){
    const {id,attack:a,age}=p,m=moves[a];
    if(!m)return;
    const dt=age-m[1],left=m[2]-age,weight=scale(id);
    const pulse=(n,h,pivot=.5,dx=0)=>["pulse"+id,n,h*weight,pivot,0,dx];
    const act=(n,h,pivot=.5,dx=0,lift=0)=>["clinch"+id,n,h*weight,pivot,lift,dx];
    const cap=id===6, low=id===3||cap, athlete=id===18;
    const first=actors[id][2][0]/weight;
    if(a==="throw"){
      if(left<=4)return idle(p);
      if(dt<0)return act(8,low?158:199,.44);
      if(dt<4)return act(9,low?154:198,.43,5);
      if(dt<9)return act(10,low?165:202,.48,6);
      if(dt<17)return act(11,low?132:166,.44,8);
      return act(8,low?157:196,.5);
    }
    if(a==="kick"){
      if(left<=3)return idle(p);
      if(dt< -6||left<7)return act(0,low?187:216);
      if(dt<0)return act(1,cap?194:219,.44,4);
      if(dt<6)return act(2,id===9?244:id===10?211:218,id===10?.4:.27,10,[3,4,18].includes(id)?13:0);
      if(dt<10)return act(3,215,.46,7);
      return act(0,low?185:214);
    }
    if(a==="upper"){
      if(left<=5)return idle(p);
      if(dt< -4)return act(4,cap?141:162,.52);
      if(dt<0)return act(5,cap?167:193,.45,4);
      if(dt<9)return act(6,id===10?217:cap?202:241,.42,9,[4,18].includes(id)?14:0);
      if(dt<17)return act(7,low?162:196,.5,4);
      return act(0,low?183:215);
    }
    if(a==="jab"){
      if(age<1||left<=3)return idle(p);
      if(dt<0)return pulse(10,low?164:204,.52);
      if(dt<5)return pulse(11,cap?160:id===3?179:210,id===13?.36:.32,9);
      return pulse(12,low?174:211,.46,3);
    }
    if(a==="body"){
      if(age<2||left<=3)return idle(p);
      if(dt<0)return pulse(13,cap?154:athlete?176:Math.min(203,first),.54);
      if(dt<6)return pulse(14,cap?201:id===3||athlete?143:198,id===3?.46:id===6?.42:.37,12);
      if(dt<11)return pulse(15,low?152:athlete?180:194,.43,8);
      return pulse(12,low?168:206,.49);
    }
  }
  function reaction(g,p){
    const r=p.reaction,t=g.clock-r.at;
    const hit=(n,h,anchor=.5,lift=0)=>["clinch"+p.id,n,h*scale(p.id),anchor,lift,0];
    if(r.attack==="throw"){
      if(t<4)return hit(13,175,.51);
      if(t<9)return hit(12,212,.56);
      return hit(14,p.y?161:139,.5,p.y?6:0);
    }
    if(p.knocked||p.spiked||p.wallFlight||p.effects.guardBreak)return;
    if(p.y){
      if(r.attack==="upper"&&t<7)return hit(12,218,.56);
      if(p.dy< -6&&t>13)return hit(14,165);
      return;
    }
    if(r.height<65){
      if(t<6&&r.attack==="sweep")return hit(14,160);
      return;
    }
    if(t<8)return r.height>145?hit(12,219,.54):hit(13,182,.47);
    if(t<12)return hit(13,178);
  }
  function form(g,p,key){
    const {attack:a,age,effects:e}=p;
    const dt=a?age-moves[a][1]:0;
    const hit=p.stun&&!p.guard;
    const cel=(n,h,pivot=.5,lift=0)=>[key,n,h,pivot,lift,0];
    const cycle=(ticks,stride)=>p.walk?4+Math.floor((p.runTravel||p.gait*stride)/stride*4)%4:
      Math.floor((p.rest??Math.max(0,g.clock))/ticks)%4;
    const loop=(ticks,stride,heights)=>{
      const n=cycle(ticks,stride);
      return cel(n,heights[n],.5,n===5?5:0);
    };
    if(key==="cannon13"){
      if(p.milkMelee)return cel(p.guard||p.duck?2:0,p.guard||p.duck?173:191);
      const pulse=(D.cow-e.cow)%S.milkEvery;
      const n=e.cow<=12?16-Math.ceil(e.cow/3):pulse<5?Math.floor(pulse*.8):
        pulse<10?4+Math.floor((pulse-5)*.8):8+Math.floor((pulse-10)/2);
      return cel(n,[192,190,181,179,198,211,197,186,188,197,203,194,194,192,169,149][n]);
    }
    if(key==="plume4"){
      if(hit)return cel(p.knocked?15:14,p.knocked?109:167);
      if(p.guard||p.duck)return cel(12,164);
      if(a&&dt>=0&&dt<10)return cel(a==="upper"?10:a==="jab"?8:["body","throw","airLight"].includes(a)?9:11,178,.4);
      if(a&&dt<0)return cel(12,157);
      if(p.y)return cel(13,176);
      return loop(10,139,[183,191,194,181,151,154,136,149]);
    }
    if(key==="wild3"){
      if(hit)return cel(p.knocked?15:13,p.knocked?86:151);
      if(p.guard)return cel(11,119);
      if(a&&dt>=0&&dt<9){
        if(a==="upper")return cel(10,196,.45);
        if(["kick","air","spike"].includes(a))return cel(14,183,.46);
        return a==="body"||a==="dash"?cel(9,109,.42):cel(8,141,.36);
      }
      if(p.y)return cel(12,148);
      if(a||p.duck)return cel(4,119);
      if(!p.sprint&&p.walk)return cel(Math.floor(4*p.gait),134);
      return loop(13,204,[136,132,138,130,119,122,127,126]);
    }
    if(key==="mount8"){
      if(hit)return cel(p.dy>0?14:13,p.dy>0?296:271);
      if(p.guard)return cel(12,267);
      if(a==="whip"){
        const n=dt< -5?4:dt<0?5:dt<7?6:7;
        return cel(n,n===7?245:277,n===6?.47:.5);
      }
      if(a)return dt<0?cel(8,274):dt<8?cel(a==="upper"?11:["kick","sweep","low"].includes(a)?10:9,271,.45):cel(15,264);
      if(p.y||p.walk)return;
      if(p.landing)return cel(15,261);
      return loop(14,176,[274,277,273,275]);
    }
    if(key==="pocket12"){
      if(p.knocked||p.guard||p.duck)return;
      if(hit)return cel(p.reaction?.height>75?10:11,p.reaction?.height>75?103:85);
      if(a==="burp")return cel(dt< -5?12:dt<0?13:dt<12?14:15,dt>=0&&dt<12?91:102,dt>=0&&dt<12?.39:.5);
      if(a==="throw")return cel(dt<4?8:9,100,.41);
      if(a||p.y||p.landing)return;
      return loop(7,96,[92,101,96,92,85,80,81,84]);
    }
    if(key==="reel5"){
      if(e.toast||p.y||a==="food"||p.duck||a==="sweep"||a==="low")return;
      if(hit)return cel(p.knocked?15:13,p.knocked?166:208);
      if(p.guard)return cel(12,216);
      if(a){
        if(dt<0)return cel(2,186);
        if(dt>=10)return cel(3,216);
        return a==="throw"?cel(14,204,.42):a==="upper"?cel(10,242,.38):
          a==="kick"?cel(11,225,.3):a==="jab"?cel(8,213,.34):cel(9,192,.35);
      }
      return loop(12,155,[219,207,189,217,180,185,193,170]);
    }
    if(key==="titan14"){
      if(hit)return cel(14,281);
      if(p.guard)return cel(13,312);
      if(p.duck||a==="sweep"||a==="low")return cel(12,235,.35);
      if(a==="fire"&&dt<0)return cel(15,322);
      if(a&&dt>=0&&dt<9){
        const n=a==="upper"?10:a==="kick"||a==="air"||a==="spike"?11:
          a==="jab"||a==="airLight"?8:9;
        return cel(n,n===10?346:308,.34);
      }
      if(p.y)return cel(6,268);
      if(a)return cel(2,293);
      return loop(16,190,[323,319,303,321,304,298,269,282]);
    }
  }
  function drive(g,p){
    const id=p.id,t=p.age,a=p.attack,s=scale(id);
    const key=(n,h,anchor=.5,up=0,dx=0)=>["drive"+id,n,h*s,anchor,up,dx];
    if(p.slide||p.stun&&!p.y&&p.knocked){
      if(p.slide||p.stun>9)return key(12,104);
      return p.stun>4?key(14,150):key(15,194);
    }
    if(p.stun&&!p.guard)return;
    if(p.roll)return p.roll>=8?key(12,112):p.roll>=5?key(13,163):p.roll>=2?key(14,158):key(15,194);
    if(p.clash&&!a)return key(2,220);
    if(p.guard&&p.y)return key(7,171,.47,8);
    if(!a&&p.y&&p.rushed){
      if(p.lock)return key(7,170,.5,6);
      if(p.airStage===1&&g.clock-p.rushAt<6)return g.clock-p.rushAt<3?key(6,153,.5,7):key(7,167,.5,5);
    }
    if(a==="rush")return t<3?key(4,159):t<6?key(5,160):key(6,153,.5,7);
    if(a==="parry")return t<2?key(0,201):t<6?key(1,212,.43):t<11?key(2,219):t<19?key(3,221):key(15,207);
    if(a==="focus")return t<6?key(8,181):key(0,204);
    if(a==="grapple")return t<5?key(8,172):t<11?key(4,158):t<15?key(5,169):
      strike({...p,attack:"throw",age:t-12});
    if(a==="vanish"){
      if(t<10)return key(t<2?4:5,165);
      return strike({...p,attack:"kick",age:Math.min(28,t-5)});
    }
    if(a==="overhead"||a==="meteor"||a==="relay"){
      const start=moves[a][1],d=t-start;
      if(d< -9)return key(8,183);
      if(d<0)return key(9,256,.48,Math.min(19,(9+d)*3));
      if(d<6)return key(10,211,.34,0,10);
      if(d<13)return key(11,170,.43);
      return d<19?key(14,165):key(15,203);
    }
  }
  function pose(g,p,i,images){
    const {id,effects:e,attack:a}=p;
    if(!images.has("pulse"+id)||!images.has("clinch"+id))return;
    if(p.assistAge!==undefined)return assist(p);
    if(g.scene||g.end||!p.hp||p.spin||p.smoking||p.prayer||p.roar||e.hide||e.burst||e.summon)return;
    const key=p.small?"pocket12":e.demon?"reel5":p.horse?"mount8":e.cow?"cannon13":
      e.chicken?"plume4":e.quad?"wild3":p.big?"titan14":null;
    if(key)return images.has(key)?form(g,p,key):undefined;
    if(images.has("drive"+id)){
      const frame=drive(g,p);
      if(frame)return frame;
    }
    if(p.guard)return;
    if(p.stun)return p.reaction?reaction(g,p):undefined;
    if(p.y||p.chase||p.fly||p.dashLeft||p.duck||e.toast)return;
    if(a){
      if(p.stretch&&a!=="throw")return;
      if(id===7&&a==="jab"&&(p.anger||g.events.some(e=>e.owner===i&&e.instance===p.attackId&&e.charged)))return;
      // Preserve the long multi-cel rising and reverse kicks for the two leads.
      if((id===5||id===8)&&(a==="upper"||a==="kick")&&p.linked)return;
      return strike(p);
    }
    if(p.walk)return p.sprint&&p.walk*p.dir>0?sprint(p,p.runTravel||0):undefined;
    if(p.brake||p.landing||p.turn||id===7&&p.anger)return;
    if((id===5||id===8)&&p.rest%300>=260)return;
    return idle(p);
  }
  // Distal knuckle, edge or boot, measured on the trimmed live drawing.
  // The rightmost pixel can be a grounded foot or even the coat hem.
  const landmarks={
    jab:[78,83,73,83,71,70,77,78,79,79,76,80,74,81,84,81,80,80,85],
    body:[62,80,76,79,68,69,82,78,77,72,69,74,67,50,77,46,48,76,84],
    kick:[61,59,54,66,66,66,65,57,62,83,64,64,61,64,69,67,62,66,64],
    upper:[88,94,92,81,94,94,92,95,96,91,76,91,88,83,86,92,93,92,86],
    throw:[72,73,66,57,72,73,68,72,77,76,61,77,73,73,73,73,74,69,73]
  };
  const inset={jab:{8:93,12:95},body:{4:83,8:92,13:78,15:78,16:82},
    upper:{5:84,8:89,9:94,14:80},throw:{2:89,5:93,6:95,9:90,13:92,15:94}};
  function contact(g,p,i,frame,bounds){
    const [set,n,h,pivot,lift,dx]=frame,a=p.attack,id=p.id;
    if(set==="turn"+id||set==="brave"+id||set==="chain"+id||set==="burst"+id)return cels.contact(g,p,i,frame,bounds);
    if(set==="hero"+id&&((a==="body"&&n===2)||(a==="kick"&&n===6))){
      return signature.contact(g,p,i,frame,bounds);
    }
    if((set==="morph"+id||set==="shift"+id)&&a==="body"&&n===(id===5?10:9)){
      // The rooster strikes feet first, the giant's fist is at head level.
      const [edge,level]={3:[.96,.55],4:[.96,.26],5:[.97,.78],14:[.955,.66]}[id];
      const tip=dx+(edge-pivot)*h*bounds[2]/bounds[3];
      const event=g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.instance===p.attackId&&e.attack===a);
      const reach=((event?.x??g.players[1-i].x)-p.x)*p.dir;
      const offset=Math.max(-28,Math.min(16,reach-tip-8));
      return {offset,x:p.x+p.dir*(tip+offset),y:470-lift-h*level};
    }
    if(p.assistAge!==undefined||!landmarks[a]||!['pulse'+id,'clinch'+id].includes(set))return;
    if(n!==({jab:11,body:14,upper:6,kick:2,throw:9})[a])return;
    const [,,w,sh]=bounds;
    const tip=dx+((inset[a]?.[id]??98)/100-pivot)*w*h/sh;
    const d=p.dir;
    const contact=g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.instance===p.attackId&&e.attack===a);
    const target=((contact?.x??g.players[1-i].x)-p.x)*d;
    // At close quarters take a shorter step. Bound the adjustment so the
    // planted foot never jumps across a full stance or tracks a retreat.
    const offset=Math.min(a==="throw"?5:16,Math.max(a==="throw"?-12:-35,target-tip-5));
    const y=470-p.y-lift-h*landmarks[a][id]/100;
    return {offset,x:p.x+d*(tip+offset),y};
  }
  const strideLength=p=>actors[p.id][3];
  const stride=p=>(p.runTravel%strideLength(p))/strideLength(p);
  function breath(p){
    const t=(p.rest||0)%rhythms[p.id].period;
    const change=actors[p.id][1][0];
    return t>=change-Math.min(5,Math.ceil(change/3))&&t<change;
  }
  return {pose,visitor,ink,contact,strideLength,stride,breath};
})();
if(typeof module!=="undefined")module.exports=NightMotion;
