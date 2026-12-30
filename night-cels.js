// Select the action drawings by attack age and the fighter’s own cadence.
// Physical actions keep their normal startup, freeze, cancels and recovery.
// Source coordinates, foot pivots and leading extremities are in NightAtlas.
const NightCels=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  // stance height, gathering ticks, airborne apex, reach accent, kick lift
  const body=[
    [218,3,33,7,3],[220,5,45,11,9],[216,4,43,8,7],[200,5,35,10,8],
    [215,3,59,9,16],[220,4,58,8,12],[193,3,40,9,6],[216,5,40,12,5],
    [232,4,47,10,7],[219,4,47,6,6],[255,6,24,12,2],[214,3,50,5,11],
    [202,3,61,8,17],[226,5,49,10,12],[220,5,31,9,4],[223,4,55,7,9],
    [214,3,40,8,10],[227,6,37,8,7],[221,3,69,11,17]
  ];
  const strikeHeight=[1,.98,.93,.97,.86,.92,.93,.91,.98,1,1,.95,.69,.63,.74,1.08];
  const burstHeight=[.73,.95,1,1.02,.92,.72,.69,.81,.76,.69,.7,.83,.94,.98,.94,.89];
  const canDraw=(g,p)=>{
    const e=p.effects;
    return !g.scene&&!g.end&&p.hp&&!p.stun&&!p.guard&&p.assistAge===undefined&&!p.spin&&!p.roll&&
      !p.horse&&!p.big&&!p.small&&!p.stretch&&!p.prayer&&!p.smoking&&!p.roar&&
      !e.hide&&!e.demon&&!e.quad&&!e.chicken&&!e.cow&&!e.burst&&!e.summon&&!e.toast;
  };
  // Per-fighter step timing, body dip, follow-through length, first punch
  // and preferred fourth attack. Straight, power, lift, signature are rows.
  const strokes=[
    [2,13,5,0,3], [4,8,7,0,1], [4,12,5,0,3], [2,23,5,0,1],
    [3,20,5,0,3], [3,18,4,0,3], [2,24,6,0,3], [4,6,7,0,1],
    [3,14,6,0,3], [2,10,5,0,3], [5,23,8,0,1], [3,14,4,0,3],
    [2,24,4,0,3], [4,18,7,0,3], [5,21,6,0,3], [3,9,7,0,3],
    [2,12,4,0,3], [4,14,7,0,3], [2,21,4,0,3]
  ];
  function flourish(p,atlas,base,accent,apex){
    const {id,age,attack:a,strikeBeat:step}=p;
    const k="brave"+id,[coil,lean,hold,quick,accentRow]=strokes[id];
    const start=B.moves[a][1],d=age-start;
    const rising=a==="upper"||p.route==="HHHH";
    const row=rising?2:a==="jab"?quick:a==="kick"||step===4||step===6?accentRow:1;
    const power=a!=="jab",wind=power?coil:Math.min(coil,2);
    const n=row*4+(age<wind?0:d<0?1:d<(power?5:3)?2:3);
    const [, ,w,h,,foot]=atlas[k][n],ratio=w/h;
    const point=n%4===2,twist=n%4===1;
    const maxWidth=row===2?1.31:id===13||id===2?1.67:1.55;
    const height=base*Math.min(maxWidth/ratio,
      point?(rising?1.13:1):twist?.97:n%4===3?.92:.94);
    const lift=rising&&point?Math.sin((d+1)*Math.PI/6)*apex*.54:
      id===6&&row===3&&point?12:0;
    const dx=d<0?-lean*.51+lean*age/start:point?accent+lean*.53:Math.max(0,8-(d-4)*1.8);
    if(d>hold+(power?5:2))return ["chain"+id,0,base,.5,0,0];
    const pivot=clamp(.5+(foot/100-.5)*.49,.32,.6);
    return [k,n,height,pivot,lift,dx,point];
  }
  function pose(g,p,i,images,atlas){
    if(!canDraw(g,p))return;
    const {id,age:t,attack:a}=p;
    const [base,wind,apex,accent,kick]=body[id];
    const endRush=!a&&p.rushed&&p.airStage===1&&g.clock-p.rushAt<5;
    const endVanish=!a&&p.vanished&&p.airStage===1&&g.clock-p.rushAt<5;
    const air=a==="meteor"||a==="rush"||a==="vanish"||endRush||endVanish;
    if(!air&&(!a||p.y||!p.strikeBeat||p.stringId!==p.attackId))return;
    const sheet=(air?"burst":"chain")+id;
    if(!images.has(sheet))return;
    const personal=(a==="jab"&&p.strikeBeat%2===0)||a==="body"||
      p.route==="HHHH"||a==="kick"&&p.route?.length>=3||a==="upper"&&p.route?.length>=3;
    if(!air&&personal&&images.has("brave"+id))return flourish(p,atlas,base,accent,apex);
    if(endVanish)return at(g.clock===p.rushAt?14:15,5,4);
    // The source is trimmed tightly. Keep a single pivot throughout a held
    // drawing. Translation is subpixel, and never advances during hitstop.
    function at(n,x=0,lift=0,live=false){
      const [, ,w,h,,foot]=atlas[sheet][n];
      const ratio=w/h;
      let height=base*(air?burstHeight:strikeHeight)[n];
      if(air&&n>=7&&n<=10)height=base*clamp(1.09/ratio,.58,.82);
      if(!air&&n===10)height=base*clamp(1.37/ratio,.78,1.04);
      if(!air&&n===13)height=base*clamp(1.13/ratio,.54,.75);
      if(id===6)height*=1.025;
      const pivot=clamp(.5+(foot/100-.5)*.49,.34,.59);
      return [sheet,n,height,pivot,lift,x,live];
    }
    const move=B.moves[a],d=t-(move?.[1]||0);
    if(endRush)return g.clock===p.rushAt?at(10,6,6):at(11,2,9);
    if(a==="rush"){
      if(t<3)return at(6,-t);
      if(t<5)return at(7,t-3,4);
      const near=Math.abs(g.players[1-i].x-p.x)<179;
      if(t<Math.min(8,5+Math.ceil(wind/2)))return at(8,3,6);
      if(near||t>=29)return at(10,6,6,true);
      return at(9,4,5+Math.sin((t-7)*.32)*3);
    }
    if(a==="meteor"){
      if(t<wind)return at(0,-t*.8);
      if(t<7)return at(1,-2,3*(t-wind));
      if(t<10)return at(2,2,apex*(t-6)/4);
      if(d<0)return at(3,3,apex*(1-((t-10)/4)**2));
      if(d<5)return at(4,accent,0,true);
      if(d<13)return at(5,accent*.65,0);
      if(d<18)return at(0,2);
      if(d<24)return at(11);
      return at(15);
    }
    if(a==="vanish"){
      if(t<3)return at(12,-t);
      if(t<10)return at(13,-3,4);
      if(d< -3)return at(12,0,9);
      if(d<0)return at(13,1,6);
      if(d<5)return at(14,accent,0,true);
      if(d<11)return at(15,4);
      // Don't rotate the back toward the enemy again during recovery.
      return images.has("chain"+id)?["chain"+id,0,base,.5,0,0]:at(15);
    }
    const step=p.strikeBeat,alt=step%2===0;
    const finish=step===4||step===6;
    if(a==="jab"){
      if(d<0)return at(alt?2:0,(t-3)*1.15);
      if(d<3)return at(alt?3:1,accent,0,true);
      if(d<6)return at(alt?4:2,2);
      return at(0);
    }
    if(a==="body"){
      if(t<2)return at(alt?2:0,-1);
      if(t<wind+1)return at(4,-4);
      if(d<0)return at(5,t-6);
      if(d<2)return at(6,accent+(finish?3:0),0,true);
      if(d<8)return at(7,6);
      if(d<12)return at(2,3);
      return at(0);
    }
    if(a==="kick"){
      if(t<wind)return at(8,-t*.5);
      if(d<0)return at(9,0,kick*(t-wind)/(10-wind));
      if(d<4)return at(10,accent,kick,true);
      if(d<9)return at(11,4,kick*(9-d)/5);
      if(d<14)return at(8);
      return at(0);
    }
    if(a==="low"||a==="sweep"){
      if(t<2)return at(4,-1);
      if(d<0)return at(12,Math.min(3,t-3));
      if(d<5)return at(13,accent,0,true);
      if(d<10)return at(12,3);
      if(d<14)return at(4);
      return at(0);
    }
    if(a==="upper"){
      if(t<3)return at(4,-3);
      if(d<0)return at(14,t-6);
      if(d<6)return at(15,accent,apex*.45*Math.sin(Math.PI*(d+1)/7),true);
      if(d<11)return at(11,4,Math.max(0,10-d)*2);
      if(d<17)return at(8);
      return at(0);
    }
  }
  function contact(g,p,i,frame,rect){
    const [, ,h,pivot,lift,dx,live]=frame;
    if(!live)return;
    const [,,width,height,tip]=rect;
    const reach=dx+h*(.97-pivot)*width/height;
    const hit=g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.instance===p.attackId&&e.attack===p.attack);
    const length=((hit?.x??g.players[1-i].x)-p.x)*p.dir;
    const offset=clamp(length-reach-8,-34,18);
    return {offset,x:p.x+p.dir*(reach+offset),y:470-p.y-lift-h*tip/100};
  }
  return {pose,contact};
})();
if(typeof module!=="undefined")module.exports=NightCels;
