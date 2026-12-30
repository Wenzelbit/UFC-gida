// Time the original cut drawings from fight events. These functions are
// read-only: switching viewers or seeking a replay restores the same cel.
const NightSpotlight=(()=>{
  const server=typeof module!=="undefined";
  const B=server?require("./balance"):Balance;
  const Sig=server?require("./night-signature"):NightSignature;
  const Flow=server?require("./night-flow"):NightFlow;
  const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(n,h));
  const size=[218,220,218,208,217,221,202,218,234,215,253,218,204,229,226,228,218,225,222];
  // Length, relative heights, turn on frame 5, direction of the camera sweep.
  const films=[
    [42,[100,99,104,101,110,99,97,100],16,1],
    [40,[100,102,96,109,113,102,89,101],14,-1],
    [37,[100,88,91,97,100,89,99,105],7,1],
    [30,[99,98,94,84,78,72,65,62],10,-1],
    [36,[98,86,109,78,102,90,93,101],13,1],
    [58,[99,96,106,114,106,109,82,96],22,-1],
    [57,[96,76,61,97,105,73,98,65],19,1],
    [24,[100,97,100,94,100,93,95,101],9,-1],
    [48,[100,98,91,90,94,102,96,72],20,1],
    [45,[99,96,90,83,87,90,99,72],17,-1],
    [56,[105,98,101,103,103,102,100,100],21,-1],
    [28,[99,98,101,94,93,82,74,63],11,1],
    [26,[100,93,81,69,55,48,54,49],10,1],
    [30,[103,103,100,83,113,100,80,68],13,-1],
    [54,[101,101,99,108,88,81,96,101],22,-1],
    [52,[99,101,107,105,106,92,95,99],19,1],
    [36,[100,89,92,94,96,94,99,100],14,1],
    [72,[100,94,69,67,86,101,115,104],40,-1],
    [46,[98,100,105,110,98,89,98,100],18,-1]
  ];
  function frame(id,age){
    const [len,,accent]=films[id];
    return age<accent?Math.floor(clamp(age/accent)*4):4+Math.min(3,Math.floor(4*(age-accent)/(len-accent)));
  }
  function pose(g,p,i,images){
    const id=p.id,star="star"+id,form="shift"+id,a=p.attack;
    if(!p.hp||g.end)return;
    const h=size[id];
    const cel=(n,k=1,dx=0,lift=0,pivot=.49)=>[star,n,h*k,pivot,lift,dx];
    if(p.assistAge!==undefined){
      if(!images.has(star)||p.assistHurt)return;
      const t=p.assistAge-p.assistAt;
      if(t< -6)return cel(8,.88,t+6,Math.max(0,-t-8)*3);
      if(t<0)return cel(9,.93,-3);
      if(t<8)return cel(10,id===6?.64:.97,9,0,.4);
      return cel(11,.94,Math.max(-10,12-t));
    }
    const scene=g.scene;
    if(scene){
      if(scene.owner!==i||!images.has(star))return;
      const t=scene.age;
      if(scene.kind==="dance"){
        // Retain the intermediate footwork of the existing long dance.
        if(t>=48&&t<115||t>=158&&t<209)return;
        const u=t<48?t/48:t<158?(t-115)/43:(t-209)/31;
        const n=Math.min(7,Math.floor(u*8));
        return cel(n,films[6][1][n]/100,n===6?14:0,n===5?16:0);
      }
      if(scene.kind==="handshake"){
        const n=[10,19,31,76,91,106,127].filter(v=>t>=v).length;
        return cel(n,films[8][1][n]/100,n===2?10:n===5?-6:0);
      }
      return;
    }
    if(p.stun||p.knocked||p.guard||p.roll||p.smoking)return;
    if(images.has(form)&&id!==10){
      const changed=Flow.change(g,p,i,images);
      if(changed){
        const [,n,h,pivot,lift,dx]=changed;
        return [form,n,h,pivot,lift,dx];
      }
      const state=Flow.phase(g,p,i);
      if(state){
        if(!a&&!p.y&&!p.walk&&!p.duck&&!p.spin&&!p.effects.toast&&state.n<0&&
          [3,4,5,14].includes(id)&&p.rest%106<20)
          return [form,7,h*({3:.65,4:.86,5:1,14:1.41})[id],.5,0,0];
        return;
      }
    }
    if(!images.has(star))return;
    if(["airLight","airMedium","air","spike"].includes(a)&&!p.horse&&!p.big&&!p.small&&
       !p.effects.demon&&!p.effects.chicken&&!p.effects.quad){
      const d=p.age-B.moves[a][1],down=a==="spike"||a==="air";
      const n=d<0?(a==="airLight"?12:14):d<6?(down?15:13):12;
      return cel(n,[.82,.88,.86,.96][n-12],d<0?-5:d<6?10:2,down&&n===15?-8:3,n===13?.39:.49);
    }
    const shot=Sig.shot(g,i);
    if(shot?.alt||!shot&&(id===7||p.superAt===undefined))return;
    // The rolling FX list is only 40 ticks long. Sample sustained poses from
    // the cast tick too, including a prayer, toast, summon or prolonged shout.
    const t=shot?.age??(g.tick-p.superAt);
    if(t<0)return;
    if(p.walk||p.y||p.duck||p.spin||p.dashLeft||p.effects.hide)return;
    if(a&&a!=="hook"&&id!==7)return;
    if(id===7&&(!p.contact||p.contact.outcome!=="clean"||t>13||g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.angerBonus>=5)?.instance!==p.attackId))return;
    let n=frame(id,t);
    if(id===7)n=t<5?5:t<10?6:7;
    else if(id===16&&p.effects.burst&&t>=36)n=4+Math.floor((t%12)/3);
    else if(id===15&&p.roar&&t>=52)n=t%28<13?5:6;
    else if(id===5&&p.effects.toast&&t>=58)n=t%40<15?4:t%40<23?5:7;
    else if(id===10&&p.effects.summon&&t>=56)n=t%100<25?6:7;
    else if(t>=films[id][0])return;
    return cel(n,films[id][1][n]/100,n===5?7:n===2?-4:0,0,n===5?.42:.49);
  }
  // A diagonal two-plane cut-in. Keep the centre of a live duel visible.
  // Never stop the server clock while an online player can answer.
  function cut(c,g,cut){
    const {id,d,t,duration,row,image,alt,name}=cut;
    const set=(alt?"shift":"star")+id;
    const sheet=NightArt.images.get(set);
    if(!sheet||!NightAtlas[set])return false;
    const sign=films[id][3],u=t/duration;
    const wide=!!g.scene,level=Flow.ease((t+1)/4)*Flow.ease((duration-t)/5);
    const u2=Flow.ease((u-.22)/.46),hit=Flow.ease((u-.47)/.08);
    const w=wide?920:558,h=wide?316:149;
    const x=wide?480:d>0?316:644,y=wide?258:g.teams?192:174;
    const tilt=(.068-.018*u)*sign;
    const color=Sig.palette[id];
    c.save();
    if(wide){c.fillStyle="#050518a6";c.globalAlpha=level;c.fillRect(0,0,960,540);}
    c.translate(x-d*(1-level)*110,y);c.scale(d,1);
    const edge=h*.5*level,left=-w*.5,right=w*.5;
    c.beginPath();c.moveTo(left,-edge+tilt*left);c.lineTo(right+27,-edge+tilt*right);
    c.lineTo(right,edge+tilt*right);c.lineTo(left-27,edge+tilt*left);c.closePath();
    c.lineJoin="bevel";c.lineWidth=12;c.strokeStyle="#10081e";c.stroke();
    c.lineWidth=4;c.strokeStyle=color;c.stroke();c.clip();
    const grad=c.createLinearGradient(left,0,right,0);
    grad.addColorStop(0,"#080923");grad.addColorStop(.59,color);grad.addColorStop(1,"#170920");
    c.fillStyle=grad;c.fillRect(-525,-240,1050,480);
    const strip=Math.floor(image.height/3);
    const sw=image.width,sh=strip-16;
    const scale=Math.max(w/sw,(h+w*.1)/sh)*(1+.068*u2+.045*(1-hit));
    c.save();c.globalAlpha=1-.33*hit;
    c.drawImage(image,0,strip*row+8,sw,sh,-sw*scale*.5-w*(.02+.18*u2),-sh*scale*.5,sw*scale,sh*scale);
    c.restore();
    // Split the close-up on a moving ink edge, then reveal a full motion cel.
    c.save();c.translate(w*(.56-.55*u2),0);
    c.beginPath();c.moveTo(117,-240);c.lineTo(950,-240);c.lineTo(950,240);c.lineTo(-117,240);c.closePath();
    c.lineWidth=9;c.strokeStyle="#171122";c.stroke();c.lineWidth=4;c.strokeStyle="#fffbe0";c.stroke();c.clip();
    c.fillStyle=grad;c.fillRect(-120,-240,990,480);
    for(let n=0;n<62;n++){
      const a=((n*197-t*33)%930+930)%930-180,b=n*101%432-216;
      const len=49+n*67%280;
      c.beginPath();c.moveTo(a,b);c.lineTo(a+len,b+len*tilt);c.lineTo(a+len*.22,b+len*.22*tilt+1+n%4);c.closePath();
      c.fillStyle=n%4?"#ffeac974":"#24082296";c.fill();
    }
    c.restore();
    const n=Math.min(7,Math.floor(8*clamp((u-.15)/.78)));
    const [sx,sy,fw,fh]=NightAtlas[set][n];
    const ch=h*(1.39+.22*(1-u2)+.18*hit),cw=fw*ch/fh;
    const ax=w*(.78-.56*u2)-cw*.46,ay=-h*(.56+.04*sign);
    c.drawImage(sheet,sx,sy,fw,fh,ax,ay,cw,ch);
    if(t===Math.floor(duration*.51)){
      c.fillStyle="#fff6c77e";c.fillRect(-520,-240,1040,480);
    }
    c.restore();
    if(level>.33){
      const size=wide?26:17;
      c.save();c.translate(x-d*w*.14,y+h*.51*level+8);
      c.transform(1,-tilt*d,-.16,1,0,0);
      c.font=size+"px Russo, sans-serif";c.textAlign="center";
      c.lineJoin="round";c.lineWidth=7;c.strokeStyle="#0c0819";c.fillStyle="#fff4d2";
      c.strokeText(name.toUpperCase(),0,0,w*.71);c.fillText(name.toUpperCase(),0,0,w*.71);c.restore();
    }
    return true;
  }
  // Width, pitch and rotation of the ink trail follow the actual limb.
  const paths=[
    [97,.27,-.11],[144,.17,.13],[143,.39,-.21],[110,.6,.34],[110,.42,-.14],
    [111,.55,-.24],[129,.79,-.67],[108,.32,-.17],[143,.37,.11],[117,.57,-.16],
    [136,.42,.18],[113,.62,-.48],[106,.4,-.23],[154,.61,-.57],[135,.51,.22],
    [128,.35,.08],[111,.37,-.14],[140,.71,-.29],[127,.74,-.45]
  ];
  function sweep(c,p,f,left,top,w,h){
    const [key,n]=f,id=p.id;
    const middle=key==="turn"+id;
    if(middle&&![1,2,5,6,9,10,12,13,15].includes(n))return;
    if(!middle&&key!=="brave"+id&&!(key==="star"+id&&n>=12))return;
    if(!p.attack||p.assistAge!==undefined)return;
    const t=p.age-B.moves[p.attack][1];
    if(t< -3||t>7||n%4===0&&n<12)return;
    const lift=p.route==="HHHH"||p.attack==="upper",spike=p.attack==="spike";
    const [r,flat,pitch]=paths[id],u=clamp((t+3)/8);
    const hue=Sig.palette[id];
    const raw=NightAtlas[key][n][4]*.01;
    const tip=middle?lift?.83:clamp(raw,.36,.78):raw;
    const angle=lift?-1.17:spike?1.13:pitch;
    const radius=r*(p.attack==="jab"?.74:1);
    c.save();c.translate(left+w*.94,top+h*(1-tip));c.rotate(angle);
    c.translate(-radius*.88,0);c.scale(1,lift||spike?.48:flat);
    c.globalAlpha*=Math.min(1,(t+4)/4,(8-t)/5)*(middle?.52:.81);
    const flip=[6,11,13,18].includes(id)?-1:1;
    c.scale(1,flip);
    const end=-.54+u*1.1;
    for(let i=0;i<3;i++){
      const a=end-.13*i,b=a-(1.4+u*1.42)*(1-i*.19);
      const outer=radius+6*i;
      c.beginPath();c.arc(0,0,outer,b,a);
      c.arc(0,0,outer-1,a,b+.53,true);
      c.quadraticCurveTo(outer*.79*Math.cos(b+.17),outer*.79*Math.sin(b+.17),
        outer*Math.cos(b),outer*Math.sin(b));
      c.fillStyle=i===1?"#fffee9":hue;c.fill();
    }
    c.restore();
  }
  return {pose,frame,cut,films,sweep};
})();
if(typeof module!=="undefined")module.exports=NightSpotlight;
