// All poses are sampled from the fight state. The animation can be interrupted
// at any point, including during a reveal, a buffered throw or a ground bounce.
const NightForms=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const Flow=server?require("./night-flow"):NightFlow;
  const pins=server?require("./night-guides"):NightGuides;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const ease=Flow.ease;
  // Stature and maximum span in arena units, then the pull/release ticks,
  // horizontal pivot, apex, reach, takeoff hold and accent colour.
  const profiles={
    3:{size:139,span:257,pull:3,release:8,x:61,h:172,reach:112,coil:1,ink:"#58edff"},
    4:{size:184,span:280,pull:4,release:9,x:86,h:219,reach:124,coil:2,ink:"#ffe68a"},
    5:{size:218,span:264,pull:5,release:11,x:8,h:225,reach:106,coil:3,ink:"#57f7da"},
    8:{size:272,span:353,pull:5,release:11,x:121,h:257,reach:151,coil:3,ink:"#ff9a42"},
    12:{size:99,span:146,pull:3,release:7,x:39,h:134,reach:77,coil:1,ink:"#ff6748"},
    13:{size:190,span:295,pull:4,release:9,x:99,h:202,reach:135,coil:2,ink:"#a0daff"},
    14:{size:310,span:398,pull:5,release:12,x:24,h:295,reach:143,coil:3,ink:"#ffd345"}
  };
  function profile(p){
    const e=p.effects;
    return (p.horse||p.small||p.big||e.demon||e.chicken||e.cow||e.quad)?profiles[p.id]:undefined;
  }
  const keyOf={l:"latch",s:"soar",f:"flare"};
  function pose(g,p,i,images,atlas,held,lock){
    const f=profile(p),id=p.id,e=p.effects;
    if(!f||e.ice||e.summon||p.prayer||p.spin||p.roll)return;
    const a=p.attack,t=p.age,d=t-(B.moves[a]?.[1]||0);
    const r=p.reaction,hit=g.clock-r?.at;
    // Keep near-constant silhouette area. The measured torso median remains
    // over the actor even on a long claw swipe or a rearing horse.
    function draw(sheet,n,dx=0,lift=0,live=false){
      const key=keyOf[sheet]+id;
      if(!images.has(key))return;
      const [x,w]=pins[key][n],box=atlas[key][n];
      const size=Math.min(f.size*clamp(w/100,.38,1.22),f.span*box[3]/box[2]);
      // The hit heights are shared with the full-sized cast. Let Mini rise
      // towards the contact plane, then settle continuously on the floor.
      if(p.small&&p.y&&!p.stun&&(p.airStage||p.chase||a)){
        const high=46*ease(p.y/54);
        lift+=high;
        if(!a||a==="rush"||a==="vanish")dx-=high*.18;
      }
      return [key,n,size,clamp(x/100,.26,.74),lift,dx,live];
    }
    if(held)return draw("l",held);
    if(p.stun&&!p.blocked&&r){
      // A sweep launches without setting knocked. Draw the landing
      // only after the actual fall, never during the grounded hit-stop.
      if(r.attack==="groundSmash"||!p.y&&(p.knocked||r.attack==="sweep"&&hit>8)){
        if(p.stun<=4)return draw("f",14);
        return draw("l",p.y&&hit>1?10:11);
      }
      if(p.captive||p.spiked||p.y||hit<8){
        const n=p.spiked||p.knocked?10:hit<3?8:p.dy>=0?9:10;
        return draw("l",n,-9*ease(hit/4)*(1-ease((hit-5)/6)));
      }
    }
    if(p.stun||p.guard||p.captive||p.knocked)return;
    if(lock&&(!lock.chase||lock.t<=lock.release)){
      const {t,pull,release}=lock;
      const n=t<2?2:t<pull?3:t<release-2?4:t<release?5:t<release+3?6:7;
      if(t>=release+6)return draw("f",t<release+10?14:15);
      const pivot=ease(t/release);
      return draw("l",n,8-f.reach*.14*Math.sin(Math.PI*pivot)+10*ease((t-release+2)/3),0,n===2);
    }
    if(a==="throw"||a==="grapple"){
      if(a==="grapple"&&t>=5&&d< -3)return draw("f",9,6);
      if(d< -3)return draw("l",0,-4);
      if(d<0)return draw("l",1,3+3*(d+3));
      if(d<=4)return draw("l",2,13,0,true);
      if(d<9)return draw("l",3,6);
      return draw("l",d<15?7:0);
    }
    if(a==="rush"||p.chase){
      const age=a==="rush"?t:8-p.chase;
      if(age<f.coil)return draw("s",0,-5);
      if(age<5)return draw("s",1,-4+ease((age-f.coil)/2)*9);
      return draw("s",2,6+6*ease((age-5)/3),4,age>=8);
    }
    if(a==="vanish"||a==="meteor"){
      // Vanish flips the simulation's facing on tick ten.
      if(t<3)return draw("f",8,-6);
      if(t<(a==="vanish"?10:9))return draw("f",9,6,3);
      if(d<0)return draw("f",10,-5+8*ease((d+5)/5),6);
      if(d<6)return draw("f",11,12,2,true);
      return draw("f",p.y?12:d<11?14:15);
    }
    if(a==="groundSmash"){
      if(t<2)return draw("s",12,4);
      if(d<0)return draw("s",13,-9+ease((d+4)/4)*7);
      if(d<5)return draw("s",14,f.reach*.16,0,true);
      if(d<12)return draw("s",15,10-8*ease((d-5)/7));
      return draw("f",15);
    }
    if(["airLight","airMedium","airDrive","airKnee","airCrash","spike","air"].includes(a)){
      const dive=a==="airCrash"||a==="spike"||a==="air";
      const heavy=a==="airDrive"||a==="airKnee"||a==="airCrash";
      const strike=({airLight:4,airMedium:5,airDrive:9,airKnee:10,airCrash:11})[a]??6;
      if(d<0){
        // Don't pop back into the approach pose between two attacks.
        if(t<2)return draw("s",a==="airLight"||a==="airDrive"?3:7,1,6);
        if(dive)return draw("s",d< -2?8:heavy?10:7,-4,9+6*ease(t/5));
        return draw("s",heavy?8:7,-6+7*ease((d+4)/4),6);
      }
      if(d<5||dive&&p.y&&d<9)
        return draw("s",strike,f.reach*(.11-.04*ease(d/6)),dive?0:5,d<5);
      if(!p.y)return draw("s",12,3);
      return dive?draw("f",p.dy< -9?13:12,2):draw("s",7,1,5);
    }
    // Confirmed pursuit clears p.attack at contact, *before* display.
    // Hold the arriving drawing until the hit-stop has actually elapsed.
    if(!a&&p.y&&p.airStage&&p.chased){
      const delta=g.clock-p.rushAt;
      if(delta<2)return p.series?.route==="vanish"?draw("f",11,10,3,true):draw("s",2,9,3,true);
      return draw("s",delta<7?3:7,5-5*ease((delta-2)/4),6);
    }
    if(!a&&p.y){
      if(p.dy>1)return draw("s",p.dy>10?1:3,2,5);
      return draw("f",p.y<65&&p.dy<0?13:12);
    }
    if(!a&&p.landing&&!p.walk&&!p.duck)return draw("f",p.landing>3?14:15);
    if((!a||id===4&&a==="toss")&&!p.y&&!p.walk&&!p.duck&&!e.toast&&!p.dashLeft){
      const state=Flow.phase(g,p,i);
      if(state&&!state.out){
        const {n,age}=state;
        if(n>=0&&images.has("flare"+id)){
          const h=Flow.shapes[id][1][n];
          return ["flare"+id,n,h,.5,id===12&&n>=3&&n<7?[4,13,9,0][n-3]:0,0];
        }
        const beat=age-Flow.shapes[id][0].reduce((x,y)=>x+y);
        const hold=images.has("stitch"+id)?4:3;
        if(beat>=0&&beat<4*hold)return draw("l",12+Math.floor(beat/hold));
      }
    }
    if(e.cow&&p.milkMelee){
      if(a)return draw("s",d<0?8:d<6?(a==="upper"?5:4):7);
      if(p.walk)return draw("f",Math.floor(p.gait*2)%2?9:15);
      return draw("l",p.duck?12:15);
    }
  }
  return {pose,profile};
})();
if(typeof module!=="undefined")module.exports=NightForms;
