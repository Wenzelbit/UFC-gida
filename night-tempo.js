// Additional exposures are selected from the same clock as the live cels.
// Keep the original hit, block, throw and recovery windows in the simulation.
const NightTempo=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const forms=server?require("./night-forms"):NightForms;
  const flow=server?require("./night-flow"):NightFlow;
  const grip=server?require("./night-grip"):NightGrip;
  const motion=server?require("./night-motion"):NightMotion;
  const guide=server?require("./night-guides"):NightGuides;
  const sizes=[218,220,216,200,215,220,198,216,232,219,255,214,202,226,220,223,214,227,221];
  const normal=[1,.87,.91,.93,.91,.84,.83,.94,.96,.91,.94,.85,.96,.77,.84,.75];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const order=[4,-1,5,6,7,-2,8,9];
  const aerial=new Set(["airLight","airMedium","airDrive","airKnee","airCrash","air","spike"]);
  function sample(g,p,i,src,images,atlas){
    if(!src||g.scene||g.end||!p.hp||p.guard||p.roll||p.captive||
        p.spin||p.smoking||p.prayer||p.roar||p.stretch||p.buff==="ghost")return src;
    const {id,attack:a,effects:e,age:t}=p;
    if(e.ice||e.summon||e.burst||e.hide||e.toast||e.guardBreak||e.pull)return src;
    const f=forms.profile(p),key=(f?"stitch":"tempo")+id;
    if(!images.has(key))return src;
    const [set,index,,pivot,lift=0,dx=0,live]=src;
    const d=t-(B.moves[a]?.[1]||0);
    const base=f?.size??sizes[id],width=f?.span??base*1.39;
    function draw(n,step=dx,up=lift){
      const box=atlas[key][n],[centre,area]=guide[key][n];
      const ratio=f?clamp(area/100,.64,1.21):clamp(area/100,normal[n]-.13,normal[n]+.11);
      // Follow the original run's vertical cadence. A high knee can give
      // the same runner a much smaller silhouette than the planted foot.
      const moving=!f&&set==="pulse"+id&&n>=1&&n<=2;
      const target=moving?clamp(base*ratio,src[2]*.94,src[2]*1.055):base*ratio;
      const h=Math.min(width*box[3]/box[2],target);
      // A grounded foot is a better reference than a swinging cape.
      const support=clamp((box[5]-centre)*.01,-.16,.16);
      const anchor=clamp(centre*.01+(p.y?0:.18*support),.24,.76);
      return [key,n,h,anchor,up,step];
    }
    // The assist has its own age. The active prop and hit pose stay with
    // the original star sheet until the helper starts to pull back.
    if(p.assistAge!==undefined){
      if(f||p.assistHurt||set!=="star"+id)return src;
      const dt=p.assistAge-p.assistAt;
      if(p.assistAge<3&&dt< -6)return draw(1,dx,lift);
      if(dt>=-9&&dt< -6)return draw(2,dx,lift);
      if(dt>=-5&&dt< -3)return draw(9,-3,0);
      if(dt>=11&&dt<15)return draw(3,-4,0);
      return src;
    }
    if(p.stun){
      const r=p.reaction,hit=g.clock-r?.at;
      if(!f&&!p.blocked&&!p.y&&r?.height>=145&&set==="recoil"+id&&
          hit>=2&&hit<4&&p.stun>4)return draw(7);
      return src;
    }
    if(live)return src;
    if(f){
      if(set==="latch"+id&&index>=12){
        const phase=flow.phase(g,p,i);
        if(phase&&!phase.out){
          const beat=phase.age-flow.shapes[id][0].reduce((a,b)=>a+b);
          if(beat>=0&&beat<16&&beat%4>=2)return draw(index-12);
        }
      }
      if(set==="latch"+id&&index<=7){
        const lock=grip.pair(g,i);
        if(lock){
          const {t,pull,release}=lock;
          if(t>=pull-1&&t<pull)return draw(5);
          if(t>=release-2&&t<release-1)return draw(6);
          if(t>=release+2&&t<release+4)return draw(7);
        }else if(d===-1&&index===1)return draw(4);
      }
      if(a==="rush"&&t>=5&&t<7)return draw(8);
      if(a==="vanish"&&t>=10&&t<13||a==="meteor"&&d>=-4&&d< -2)return draw(9);
      if(a==="airLight"&&d>=-2&&d<0||a==="airMedium"&&d>=-3&&d< -1)return draw(10);
      if(a==="airDrive"&&d>=-3&&d<0)return draw(11);
      if(a==="airKnee"&&d>=-2&&d<0)return draw(12);
      if((a==="airCrash"||a==="spike"||a==="air")&&d>=-2&&d<0)return draw(13);
      if(a==="groundSmash"){
        if(d>=-2&&d<0)return draw(14);
        if(d>=8&&d<12)return draw(15);
      }
      if(!a&&p.landing&&p.landing<=5&&p.landing>=4)return draw(15);
      return src;
    }
    if(set==="pulse"+id&&!a&&!p.y){
      if(p.sprint&&p.walk*p.dir>0&&index>=4&&index<=9){
        // Two additional footfalls. Use travel, not wall time, so hit-stop
        // does not slide the support foot or replay a stride after a seek.
        const n=order[Math.floor(motion.stride(p)*8)];
        if(n<0)return draw(-n,dx,lift);
        return [set,n,src[2],pivot,lift,dx];
      }
      if(!p.walk&&!p.duck&&!p.brake&&index===0&&motion.breath(p))return draw(0);
    }
    const coast=g.clock-p.approach?.at;
    if(!a&&!p.y&&!p.walk&&!p.duck&&!p.landing&&
        (p.brake>=2&&p.brake<=4||coast>=2&&coast<=4))return draw(3);
    if(set==="vault"+id){
      const age=g.clock-p.takeoff?.at,land=g.clock-p.touchdown?.at;
      if(p.y&&age>=2&&age<4)return draw(4);
      if(p.y&&Math.abs(p.dy)<1.15)return draw(5);
      if(!p.y&&!p.walk&&land>=3&&land<5&&!p.touchdown.crash)return draw(6);
    }
    if(set==="grip"+id&&index>=3&&index<=5){
      const lock=grip.pair(g,i);
      if(lock&&lock.t>=lock.release-3&&lock.t<lock.release-1)return draw(12);
    }
    if(!a)return src;
    if(a==="overhead"||a==="relay"){
      if(d>=-6&&d< -3)return draw(4,dx,Math.max(3,lift));
      if(d>=9&&d<12)return draw(6,dx,0);
    }
    if(a==="parry"&&d>=10&&d<13)return draw(0);
    if(a==="focus"&&t>=5&&(t-5)%36<4)return draw(11);
    // Fold back from a special without hiding a prop on its delivery tick.
    const action=B.moves[a];
    if(action&&action[2]>15&&p.skill&&
        (a===p.skill||a==="fire"||a==="toss"||a==="drone")&&
        t>=action[2]-4&&t<action[2]-1&&!p.y&&!p.duck)return draw(0,2,0);
    const contact=p.contact?.id===p.attackId?t-p.contact.age:d;
    if(a==="jab"&&contact>=3&&contact<5&&!(id===7&&p.anger))return draw(8);
    if(a==="body"&&d>=-4&&d< -2)return draw(9);
    if(a==="kick"&&contact>=4&&contact<7)return draw(10,dx,0);
    if((a==="low"||a==="sweep")&&contact>=7&&contact<10)return draw(15,dx,0);
    if(a==="upper"&&d>=-5&&d< -3)return draw(11);
    if(a==="rush"&&t>=5&&t<7||a==="meteor"&&d>=-5&&d< -3||
       a==="vanish"&&t>=10&&t<12)return draw(13,dx,Math.max(3,lift));
    if(aerial.has(a)&&(a==="airKnee"?d>=-2&&d<0:d>=-3&&d< -1))return draw(14,dx,Math.max(5,lift));
    if(a==="groundSmash"&&contact>=7&&contact<11)return draw(15);
    return src;
  }
  return {sample};
})();
if(typeof module!=="undefined")module.exports=NightTempo;
