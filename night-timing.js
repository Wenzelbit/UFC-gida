// In-betweens run on the fighter clock. A rollback, pause or spectator
// joining mid-combo selects the same drawing with no renderer state.
const NightTiming=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const Cels=server?require("./night-cels"):NightCels;
  const pins=server?require("./night-guides"):NightGuides;
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  // Standing registration, recoil weight, preferred handover from a heavy.
  const actors=[
    [218,11,7],[220,14,3],[216,13,7],[200,19,4],[215,16,3],
    [220,16,7],[198,20,11],[216,8,3],[232,14,7],[219,12,4],
    [255,16,4],[214,13,3],[202,19,11],[226,15,7],[220,19,4],
    [223,10,7],[214,13,3],[227,12,7],[221,18,11]
  ];
  // Register at the ribcage rather than the centre of a variable-width
  // rectangle. Limit scale correction so crouches and extensions survive.
  function align(f,base,air){
    const [key,n,h,pivot,lift,dx,live]=f;
    const guide=pins[key]?.[n];
    if(!guide)return f;
    const [centre,scale]=guide;
    const limit=air?.085:.096;
    const target=clamp(base*scale/100,h*(1-limit),h*(1+limit));
    const x=clamp(centre/100,.24,.76);
    const anchor=pivot+(x-pivot)*(air?.62:.72);
    return [key,n,h+(target-h)*.82,anchor,lift,dx,live];
  }
  function sample(g,p,f,images,atlas){
    if(!f||!p.attack||p.assistAge!==undefined)return f;
    const {id,age:t,attack:a}=p;
    const turn="turn"+id;
    if(!images.has(turn))return f;
    const [sheet,index]=f;
    const chain=sheet==="chain"+id,brave=sheet==="brave"+id;
    const aerial=sheet==="star"+id&&index>=12;
    const burst=sheet==="burst"+id;
    if(!chain&&!brave&&!aerial&&!burst)return f;
    const start=B.moves[a]?.[1];
    if(!start)return f;
    const d=t-start,dt=t-(p.contact?.age??start);
    const [base,weight,returnPose]=actors[id];
    const inter=(n,h,dx=0,lift=0,live=false)=>align([turn,n,base*h,.5,lift,dx,live],base,aerial);
    if(aerial){
      // A folded takeoff, fast extension, opposite elbow and a two-handed
      // dive. Only the handover ticks change when lights are buffered.
      if(a==="airLight"){
        if(t<2)return inter(12,.91,-3,3);
        if(d>=2)return inter(14,.79,Math.max(0,8-d),5);
      }else if(a==="airMedium"){
        if(t<2)return inter(14,.79,3,5);
        if(d>=0&&d<3)return inter(13,.88,11,3,true);
        if(d>=3)return inter(14,.79,Math.max(0,9-d),4);
      }else if(a==="spike"||a==="air"){
        if(t<2)return inter(14,.79,3,4);
        if(d<0&&d>=-2)return inter(15,1,-1,4);
        if(d>=5&&d<9)return inter(14,.75,7,2);
        if(d>=9)return inter(11,.82,4,0);
      }
      return align(f,base,true);
    }
    if(burst){
      if(a==="meteor"&&t>=6&&t<8)return inter(12,.94,0,7);
      if(a==="meteor"&&d>=10&&d<14)return inter(11,.85,4);
      if(a==="vanish"&&d>=-2&&d<0)return inter(5,.96,2,4);
      if(a==="rush"&&t===2)return inter(12,.87,-3,1);
      return f;
    }
    if(!["jab","body","kick","upper","sweep","low"].includes(a))return f;
    const high=p.route==="HHHH"||a==="upper";
    const low=!high&&(a==="sweep"||a==="low");
    const leg=!high&&a==="kick",light=a==="jab";
    const lead=weight*(ease(t/start)-.47);
    if(d<0){
      // No static guard between contacts. The preceding recoil is already
      // visible even on the first legal cancel at contact + 3.
      if(light){
        if(t===1||t===2)return inter(0,.965,lead);
        if(d===-1)return inter(1,.966,lead+3);
      }else if(leg){
        if(t>=2&&t<5)return inter(8,.99,lead,1);
        if(d>=-2)return inter(9,1,lead+3,4);
      }else if(low){
        if(t===2||t===3)return inter(11,.81,lead,0);
      }else if(high){
        if(t<2&&p.linked)return inter(returnPose,.91,weight*.18);
        if(d>=-2)return inter(12,1.02,lead,3);
      }else{
        if(t>=1&&t<4)return inter(4,.934,lead);
        if(d>=-2)return inter(5,.95,lead+4);
      }
    }else{
      // Keep an active late contact live until it really connects. Hitstop
      // pins t, contact.age and the anchor for the entire impact drawing.
      const recoil=p.contact?dt-2:d-(B.motion(a).last-start+1);
      if(recoil<0&&!f[6]&&atlas){
        const index=g.players.indexOf(p);
        if(index!==-1){
          const point=Cels.pose(g,{...p,age:start},index,images,atlas);
          if(point?.[6])return align(point,base,false);
        }
      }
      if(recoil>=0){
        const back=(1-ease(recoil/6))*weight*.4;
        if(light){
          if(recoil<2)return inter(2,.956,back);
          if(recoil<5)return inter(3,.982,back);
        }else if(leg){
          if(recoil<3)return inter(10,.98,back,4);
          if(recoil<6)return inter(11,.9,back);
          if(recoil<9)return inter(3,.965,back);
        }else if(high){
          if(recoil>=2&&recoil<5)return inter(12,1.01,back,4);
          if(recoil>=5&&recoil<9)return inter(11,.89,back);
          if(recoil>=9&&recoil<13)return inter(3,.96,back);
        }else if(low){
          if(recoil>=2&&recoil<6)return inter(11,.8,back);
          if(recoil>=6&&recoil<10)return inter(3,.94,back);
        }else{
          if(recoil<3)return inter(6,.94,back);
          if(recoil<7)return inter(7,.962,back);
          if(recoil<10)return inter(3,.98,back);
        }
      }
    }
    return align(f,base,false);
  }
  return {sample,align};
})();
if(typeof module!=="undefined")module.exports=NightTiming;
