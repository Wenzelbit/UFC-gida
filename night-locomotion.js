// Sample only the current simulation snapshot. Pausing, discarding a frame,
// or joining somebody else's fight must give the same foot and body positions.
const NightLocomotion=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const pins=server?require("./night-guides"):NightGuides;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  // Standing height, forward lean, stride cut (percent), tuck timing,
  // apex hold, compression ticks, hit recoil, time to the stagger drawing.
  const actors=[
    [218, 9,23, .42,3,2,12,4], // Джексон
    [220,16,30, .56,4,1,18,6], // Белоножко
    [216,11,29, .46,5,2,14,5], // Богатов
    [200,19,17, .36,3,3, 9,5], // Чечёткин
    [215,15,19, .41,4,2,17,3], // Козлов
    [220,16,26, .43,3,2,13,4], // Квон
    [198,20,18, .34,6,3,18,3], // Макаров
    [216, 7,31, .62,3,2,10,7], // Максимов
    [232,13,28, .53,4,3,12,5], // Морозов
    [219,20,32, .51,5,2,15,4], // Мосин
    [255, 9,35, .58,2,3, 7,7], // Подосёнов
    [214,14,24, .38,6,1,16,4], // Полехина
    [202,17,18, .35,4,3,17,3], // Сёмин
    [226,12,32, .59,3,3, 8,6], // Шеститка
    [220,18,27, .49,3,3,10,6], // Вальяников
    [223, 8,34, .61,3,1, 9,5], // Иваныч
    [214,14,20, .44,4,2,15,4], // Соколов
    [227,10,31, .48,7,2,11,6], // Моисеев
    [221,18,21, .39,4,2,16,4]  // Кузин
  ];
  // Shape targets are deliberately different for an extended leg and a
  // folded body. Use the measured ink area within a limited correction band.
  const vault=[.84,.87,.82,.91, .75,.89,.95,.89, .8,.86,.88,.86, .79,.69,.85,.98];
  const recoil=[.97,1,.93,.95, .84,.75,.66,.8, .97,.78,.74,.58, .43,.69,.92,.72];
  function normal(g,p){
    const e=p.effects;
    return p.hp&&!g.end&&!g.scene&&p.assistAge===undefined&&!p.captive&&!p.roll&&
      !p.horse&&!p.big&&!p.small&&!p.spin&&!p.roar&&!p.prayer&&!p.smoking&&!p.stretch&&
      !e.hide&&!e.burst&&!e.chicken&&!e.demon&&!e.quad&&!e.cow&&!e.summon&&!e.toast&&
      !e.guardBreak&&!e.ice&&!e.pull;
  }
  function entry(g,p){
    const run=p.approach,a=p.attack;
    if(!run||p.y||p.guard||p.stun||p.dashLeft||p.dir!==run.dir)return;
    const age=a?p.age:0,delay=g.clock-age-run.at;
    if(delay<1||delay>4)return;
    if(!a){
      if(p.walk||p.duck||p.lock||p.turn)return;
      return {n:delay-1,u:delay/4};
    }
    if(p.linked||!["jab","body","kick","upper","sweep","low","throw"].includes(a))return;
    // Leave the last wind-up beats to the actual punch or kick. This also
    // preserves the animated hand/foot registered to the first live frame.
    const end=B.moves[a][1]-(a==="jab"||a==="throw"?1:2);
    if(age>=end)return;
    const lead=actors[p.id][2]/100;
    const u=(age+delay-.5)/(end+delay-1);
    const n=u<lead?0:u<.47?1:u<.73?2:3;
    return {n:Math.max(n,delay-1),u};
  }
  function pose(g,p,i,images,atlas){
    if(!normal(g,p))return;
    const {id,takeoff:jump,touchdown:land,reaction:hit}=p;
    const [base,lean,,tuck,hold,sink,kick,stagger]=actors[id];
    const air=p.y>0,now=g.clock,dt=now-land?.at;
    function draw(damage,n,dx=0,lift=0,scale=1){
      const key=(damage?"recoil":"vault")+id;
      if(!images.has(key))return;
      const rect=atlas[key]?.[n],guide=pins[key]?.[n];
      if(!rect||!guide)return;
      const shape=(damage?recoil:vault)[n];
      const aim=shape+clamp(guide[1]/100-shape,-.14,.11)*.59;
      const wide=damage&&(n===11||n===12);
      const h=base*Math.min(aim*scale,(wide?1.27:1.41)*rect[3]/rect[2]);
      // Keep the rib cage stable during flight. On the floor include the
      // measured boot position, even on the first frame after a cross-up.
      const centre=guide[0]/100,foot=rect[5]/100;
      // A trailing foot can be at the very edge on the last running
      // stride. It is not the support foot for the next drawing.
      const support=clamp(foot-centre,-.19,.19);
      const anchor=clamp(centre+support*(air||wide?.04:.24),.21,.79);
      return [key,n,h,anchor,lift,dx];
    }
    const move=(...args)=>draw(false,...args);
    const hurt=(...args)=>draw(true,...args);
    if(p.guard){
      if(!p.blocked||!p.stun)return;
      const contact=g.events.findLast(e=>e.kind==="hit"&&e.target===i&&e.blocked);
      const u=ease((now-(contact?.time??now))/7);
      return hurt(p.duck?15:14,-kick*.49*(1-u),0,.95+u*.05);
    }
    const launched=jump&&(jump.struck||hit?.at>=jump.at);
    const down=land?.crash&&dt>=0&&(!hit||hit.at<land.at);
    if((p.stun||p.slide||p.knocked)&&!air&&down){
      return hurt(p.stun>4||dt<2?12:13,-kick*(1-ease(dt/9)));
    }
    if(hit&&!p.blocked&&(p.stun||air&&launched&&!p.attack&&!p.fly&&!p.chase&&!p.airStage)){
      const t=now-hit.at;
      if(air||p.dy>0||p.spiked){
        const n=p.spiked||p.dy < -8?11:t<stagger?8:p.dy>1||p.wallFlight?9:10;
        return hurt(n,-kick*.68*(1-ease(t/18)),n===11?0:3);
      }
      const snap=ease((t+1)/stagger),recover=ease(1-p.stun/7);
      const dx=-kick*(.34+.66*snap)*(1-recover);
      if(hit.height<145&&p.stun<=2)return hurt(3,dx,0,.96);
      if(hit.height<68)return hurt(t<2?4:p.stun<=4?7:6,dx*.62,0,.96+.04*recover);
      if(hit.height<145)return hurt(t<2?4:p.stun<=4?7:t<stagger+3?5:6,dx*.63,0,1-.045*snap+.065*recover);
      return hurt(t<2?0:p.stun<=4?3:t<=stagger?1:2,dx,0,1-.03*snap+.03*recover);
    }
    if(p.stun||p.roll||p.knocked||p.chase||p.fly||p.airStage||p.dashLeft||p.rushed&&air)return;
    const step=entry(g,p);
    if(step){
      const effort=clamp(p.approach.distance/75,.28,1);
      const shift=lean*(Math.sin(step.u*Math.PI)*.86-.21)*effort;
      const low=p.attack==="low"||p.attack==="sweep";
      return move(step.n,shift,0,1-(low?.13:.036)*ease(step.u));
    }
    if(p.attack||p.duck)return;
    if(air&&jump){
      const t=now-jump.at,speed=Math.max(1,jump.speed);
      const ascent=1-p.dy/speed,drift=clamp(p.dx*p.dir/7,-1,1);
      const near=p.dy<0&&p.y<=-p.dy*7+21*B.stats.gravity;
      // Repeat the knee drive at the second impulse, without a ground squat.
      // During descent use remaining distance, including after an air cancel.
      const n=t===0&&!jump.y?4:t<(jump.y?2:3)?5:t<5?6:
        near?11:p.dy>hold*B.stats.gravity?(ascent<tuck?6:ascent<.81?7:8):
        p.dy>=0?8:p.dy>=-hold*B.stats.gravity?9:10;
      const drive=ease((t+1)/6);
      const lift=!jump.y&&t<3?-Math.min(p.y,20*(1-ease(t/3))):
        6*ease(1-Math.abs(p.dy)/10);
      return move(n,drift*lean*(.39-.66*drive),lift,1+.025*Math.sin(Math.PI*drive));
    }
    if(!air&&dt>=0&&dt<7&&(p.landing||down)){
      if(p.walk&&dt>=2)return;
      if(down){
        if(dt<2)return hurt(12,-kick*(1-dt/5));
        if(dt<5)return hurt(13,-kick*(1-ease(dt/5)));
      }
      const n=dt===0?12:dt<=sink?13:dt<=5?14:15;
      const compression=clamp(land.speed/19,.45,1.2);
      const weight=Math.sin(Math.PI*ease((dt+1)/7))*compression;
      return move(n,lean*.41*weight,0,1-.07*weight);
    }
  }
  return {pose,normal,entry};
})();
if(typeof module!=="undefined")module.exports=NightLocomotion;
