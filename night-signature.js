// Additional drawings are sampled from the authoritative attack age. Only
// the authored cut-ins advance on the display clock during a contact hold.
const NightSignature=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const {moves,duration:D}=B;
  const panels=[[5,8,6],[0,1,2],[3,4,7],[9,10,11],[12,13,14],[15,16,17],[18,8,14]];
  const palette=["#ff6149","#ffd241","#67c6ff","#79edff","#e288ff","#ff643b","#3effbc",
    "#ff4351","#ffc45a","#5ee5ff","#ffb441","#ff7bde","#ff8c35","#bbdfff","#ff6742",
    "#fee773","#62aaff","#f9dd79","#ff82c0"];
  const special=["fire","stretch","fire","fire","toss","puddle","fire","fire","whip","ice",
    "laugh","fold","burp","fire","fire","teleport","satellite","tea","perfume"];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  // Wind-up spacing, extension, recoil and lift are different for each stance.
  // Last column is the duration of a voluntary flourish after activation.
  const beats=[
    [2,3,3,0,29],[3,4,5,0,31],[4,4,6,0,36],[1,2,2,7,23],[2,2,4,12,24],
    [2,3,3,4,37],[1,3,4,0,32],[4,3,5,0,26],[4,4,4,0,34],[1,2,2,12,23],
    [4,5,7,0,37],[3,3,5,3,30],[2,2,3,7,18],[4,4,6,0,22],[3,4,6,0,30],
    [4,3,4,0,36],[3,4,3,0,37],[4,4,4,0,39],[1,3,2,9,30]
  ];
  function shot(g,i){
    const p=g.players[i],id=p.id;
    if(g.end||!p.hp)return;
    const scene=g.scene;
    if(scene&&scene.owner!==i)return;
    let age,alt=false,name,direction;
    if(scene){
      age=scene.age;name=B.ult[id];direction=scene.dir;
    }else{
      const e=g.events.findLast(e=>e.owner===i&&e.actor===id&&
        (e.kind==="ultimate"||id===7&&e.kind==="hit"&&e.angerBonus>=5));
      if(!e)return;
      alt=(id===8||id===14)&&e.name!==B.ult[id];
      age=g.tick-e.tick;direction=e.direction;name=id===7?B.ult[id]:e.name;
    }
    const panel=alt?6:panels.findIndex(row=>row.includes(id));
    return {age,alt,id,direction:direction??p.dir,panel,row:panels[panel].indexOf(id),name};
  }
  const weights=id=>id===10?1.19:id===8?1.055:id===11?.97:id===12?.96:1;
  function pose(g,p,i,images){
    const id=p.id,key="hero"+id,a=p.attack,t=p.age,e=p.effects;
    if(!images.has(key)||p.assistAge!==undefined||!p.hp||g.end||p.stun||p.guard||p.smoking)return;
    const scale=weights(id),[prep,drive,linger,jump,show]=beats[id];
    const cel=(n,h=215,pivot=.5,dx=0,lift=0)=>[key,n,h*scale,pivot,lift,dx];
    const old=(set,n,h=215,pivot=.5,dx=0,lift=0)=>[set+id,n,h*scale,pivot,lift,dx];
    const glove=(...args)=>old("pulse",...args),leg=(...args)=>old("clinch",...args);
    const low=id===6||id===3;
    if(g.scene){
      const s=g.scene,u=s.age;
      if(s.owner!==i)return;
      if(s.kind==="dance"){
        if(u>=43&&u<48)return glove(2,143);
        if(u>=52&&u<57)return glove(3,171);
        if(u>=72&&u<79)return cel(12,216,.54);
        if(u>=90&&u<97)return cel(13,197,.48,6);
        if(u>=214&&u<220)return cel(12,206,.48,4);
        if(u>=220&&u<227)return cel(13,217,.43,4,12);
        if(u>=231&&u<235)return cel(14,182,.34,4,22);
      }
      if(s.kind==="handshake"){
        if(u>=12&&u<24)return cel(12,215,.54);
        if(u>=83&&u<91)return cel(13,202,.55);
        if(u>=108&&u<115)return cel(14,188,.49);
        if(u>=136)return cel(15,159,.47);
      }
      return;
    }
    if(id===6&&p.spin)return p.spin>8?undefined:cel(15,146,.47);
    if(p.y||p.duck||p.roll||p.dashLeft||p.walk&&!a)return;
    if(id===7&&p.anger&&!a){
      if(p.anger===5&&p.rest%80<35)return cel(p.rest%80<15?13:14,221);
      if(p.anger>=3&&p.rest%96<13)return cel(12,215);
    }
    if(id===7&&a==="jab"&&(p.anger||g.events.some(ev=>ev.owner===i&&ev.instance===p.attackId&&ev.charged))){
      if(t>=4&&t<9)return cel(15,207,.34,9);
      return;
    }
    if(id===2&&a==="hook")return t<3?cel(12):t<7?cel(13,229):t<15?cel(14,201,.33,9):
      t<27?cel(15,197,.46):t<33?cel(12):undefined;
    if(!a){
      const u=shot(g,i);
      if(id===5&&e.toast&&!e.demon&&D.toast-e.toast>=37){
        const beat=D.toast-e.toast;
        if(beat<118)return cel(beat%44<12?13:15,beat%44<12?219:206,.49);
        return cel(beat<130?14:15,211);
      }
      if(id===17&&p.prayer){
        const age=B.hz-p.prayer;
        return age<9?cel(12,162):age<38?cel(13,173):age<58?cel(14,197):cel(15,252);
      }
      if(id===15&&p.roar&&p.roar<204)return cel(p.roar%24<13?14:15,222,.46);
      if(id===16&&e.burst)return cel([12,13,14,15][Math.floor((D.burst-e.burst)%18/4.5)],217,.44);
      if(id===10&&e.summon&&(!u||u.age>36))return cel(e.summon%72<14?15:13,206,.46);
      if(!u||u.age>=show||e.demon||p.horse||p.big||id===7||e.hide)return;
      const n=12+Math.min(3,Math.floor(4*u.age/show));
      const height=({3:[194,165,141,132],12:[217,189,145,116],9:[202,152,145,144],
        14:[218,215,223,248],13:[216,226,210,207],5:[219,230,224,204]})[id]?.[n-12]??216;
      return cel(n,height,n===14?.44:.49);
    }
    if(e.demon||e.chicken||e.quad||e.cow||p.horse||p.small||p.big||p.stretch&&a!=="stretch")return;
    if(a===special[id]){
      // E uses its real release frame. The Fold and bottle already have
      // dedicated intermediate drawings that belong between the new poses.
      const m=moves[a],start=m[1]||Math.floor(m[2]*.5),dt=t-start;
      if(id===11&&((t>=4&&t<15)||(t>=24&&t<34)))return;
      if(id===5&&((t>=4&&t<10)||(t>=18&&t<23)))return;
      if(dt<0)return cel(t<Math.ceil(start*.46)?8:9,id===6?177:215,.52);
      if(dt<Math.min(8,Math.ceil((m[2]-start)*.4)))return cel(10,id===5?183:id===6?179:209,
        [2,3,6,7,8,12,13,15,18].includes(id)?.36:.44,5);
      if(t<m[2]-2)return cel(11,id===6?169:211,.46,3);
      return glove(0,low?181:215);
    }
    if(!["jab","body","kick","upper"].includes(a))return;
    if(p.linked&&(id===5||id===8)&&(a==="kick"||a==="upper"))return;
    const dt=t-moves[a][1],left=moves[a][2]-t;
    if(a==="body"){
      if(t<prep)return cel(0,low?172:210);
      if(t<5)return glove(13,low?163:204,.54);
      if(id===4&&dt>=-2&&dt<0)return cel(2,201,.44,3);
      if(id===4&&dt>=0&&dt<linger)return glove(14,198,.37,11);
      if(dt<0)return cel(1,low?160:201,.52,3);
      if(dt<linger)return cel(2,low?159:199,.35,9);
      if(dt<linger+3)return cel(3,low?162:196,.43,6);
      if(left>6)return glove(15,low?163:195,.46,4);
      if(left>3)return glove(12,low?171:208,.48);
      return;
    }
    if(a==="kick"){
      if(t<prep)return cel(4,low?175:211);
      if(t<5)return leg(0,low?178:216);
      if(t<8)return cel(5,id===6?148:213,.48,3);
      if(dt<0)return leg(1,id===6?183:213,.43,5);
      if(dt<linger+1)return cel(6,id===6?180:id===10?204:id===3?164:id===9?173:216,.3,9,jump);
      if(dt<linger+5)return cel(7,low?148:197,.45,6,jump*.3);
      if(left>8)return leg(3,low?164:202,.48,4);
      if(left>4)return leg(0,low?177:212);
      return;
    }
    if(a==="jab"){
      if(!t)return cel(0,low?172:211);
      if(dt===-1&&id!==13)return cel(1,low?165:204,.47,4);
      if(dt>=drive+1&&dt<drive+3&&id!==13)return cel(3,low?164:201,.46,3);
      if(left===3)return glove(10,low?174:211,.5);
    }
    if(a==="upper"){
      if(t<2)return cel(0,low?173:207);
      if(t>=3&&t<5)return old("drive",8,166,.51);
      if(dt>=drive+2&&dt<9)return leg(6,id===10?216:id===6?201:241,.42,8,Math.max(0,9-dt)*1.3);
      if(dt>=15&&dt<20)return cel(7,low?152:187,.47,2);
      if(left>3&&left<=6)return glove(12,low?172:209);
    }
  }
  // Target heights measured at the wrist and the outer edge of the shoe,
  // relative to the trimmed artwork. The hit test stays entirely in Fight.
  const wrists=[68,68,72,78,67,72,61,72,76,71,79,73,71,64,76,74,63,69,67];
  const heels=[52,75,73,62,68,81,62,33,58,56,54,78,73,65,61,66,83,61,80];
  function contact(g,p,i,drawing,bounds){
    const [,n,h,pivot,lift,dx]=drawing,d=p.dir;
    const edge=n===2&&p.id===6 ? .90 : .973;
    const tip=dx+(edge-pivot)*bounds[2]*h/bounds[3];
    const hit=g.events.findLast(e=>e.kind==="hit"&&e.owner===i&&e.instance===p.attackId&&e.attack===p.attack);
    const target=((hit?.x??g.players[1-i].x)-p.x)*d;
    const offset=clamp(target-tip-5,-31,17);
    return {offset,x:p.x+d*(tip+offset),y:470-p.y-lift-h*(n===2?wrists:heels)[p.id]/100};
  }
  return {panels,palette,special,shot,pose,contact};
})();
if(typeof module!=="undefined")module.exports=NightSignature;
