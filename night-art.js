// Sprite registration is independent of hit detection. No canvas readbacks during combat.
const NightArt=(()=>{
  const images=new Map(),pending=new Map();
  const pilots=[5,8];
  const has=id=>pilots.includes(id)||!!NightAtlas["cel"+id];
  const clip=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
  const cards={casta:[1,2,10,11],castb:[14,0,3,4],castc:[7,9,13,15],castd:[16,17,18]};
  const models=["model5","model8","moon3",...Object.keys(cards)];
  const atlas=NightAtlas;
  const strips=[[5,8,6,12],[0,1,2,3],[4,7,9,10],[11,13,14,15],[16,17,18]];
  function focus(id){
    const n=strips.findIndex(row=>row.includes(id)),img=images.get("focus"+n);
    if(!img)return;
    const h=img.height/strips[n].length;
    return [img,Math.round(h*strips[n].indexOf(id))+4,Math.floor(h)-8];
  }
  // Keep the decoded PNG, cleaned canvas and temporary RGBA buffers for
  // only a few concurrent uploads, especially when pulling in two trios.
  let wanted=new Set(models),active=0;
  const queue=[];
  function pump(){
    while(active<4&&queue.length){
      const {key,resolve,reject}=queue.shift();
      if(!wanted.has(key)){pending.delete(key);resolve();continue;}
      active++;
      upload(key).finally(()=>{active--;pending.delete(key);pump();}).then(resolve,reject);
    }
    // A worker can retain its last decoded sheet, scratch canvas and pixel
    // buffer until GC. Release the pool once the whole roster has arrived.
    if(!active)while(workers.length)workers.pop().terminate();
  }
  function load(key){
    if(images.has(key))return Promise.resolve();
    if(pending.has(key))return pending.get(key);
    const job=new Promise((resolve,reject)=>queue.push({key,resolve,reject}));
    pending.set(key,job);pump();
    return job;
  }
  // A bounded pool keeps the local file path and browsers without transferable
  // bitmaps on the normal image loader. A failed transfer retries on that path.
  const workers=[];
  let background=location.protocol.startsWith("http")&&typeof Worker==="function"&&
    typeof OffscreenCanvas==="function"&&typeof createImageBitmap==="function";
  function cleanSheet(key,haze){
    let worker=workers.pop();
    if(!worker){
      try{worker=new Worker("night-ink-worker.js");}
      catch{background=false;return null;}
    }
    return new Promise(resolve=>{
      const done=bitmap=>{
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        if(!bitmap){background=false;worker.terminate();}
        else workers.push(worker);
        resolve(bitmap);
      };
      worker.onerror=e=>{e.preventDefault();done(null);};
      worker.onmessageerror=()=>done(null);
      worker.onmessage=e=>done(e.data);
      try{worker.postMessage({url:new URL("night-"+key+".png",document.baseURI).href,haze});}
      catch{done(null);}
    });
  }
  async function upload(key){
    const haze=NightMotion.ink(key)||(key==="palm7"?95:["ready5","ready8","saddle8"].includes(key)?34:0);
    if(haze&&background){
      const bitmap=await cleanSheet(key,haze);
      if(!wanted.has(key)){bitmap?.close();return;}
      if(bitmap){images.set(key,bitmap);return;}
    }
    let img;
    for(let n=0;n<2;n++){
      img=new Image();
      img.src="night-"+key+".png";
      try{await img.decode();break;}
      catch(error){
        if(!wanted.has(key))return;
        if(n)throw new Error("Cannot decode "+key,{cause:error});
        await new Promise(resolve=>setTimeout(resolve,80));
      }
    }
    if(!wanted.has(key))return;
    // Remove translucent studio haze once on upload, before rim lighting.
    if(haze){
      const layer=document.createElement("canvas");
      layer.width=img.width;layer.height=img.height;
      const o=layer.getContext("2d",{willReadFrequently:true});o.drawImage(img,0,0);
      let data;
      try{data=o.getImageData(0,0,img.width,img.height);}
      catch{
        // file:// can forbid pixel readback. A composited alpha power
        // suppresses the same fringe without reading any local pixels.
        o.globalCompositeOperation="destination-in";
        for(let pass=0;pass<(NightMotion.ink(key)>95?3:1);pass++)o.drawImage(layer,0,0);
        o.globalCompositeOperation="source-over";o.drawImage(layer,0,0);
        images.set(key,layer);return;
      }
      for(let i=3;i<data.data.length;i+=4)data.data[i]=(data.data[i]-haze)*255/(255-haze);
      o.putImageData(data,0,0);images.set(key,layer);
    }else images.set(key,img);
  }
  const ready=Promise.all(models.map(load));
  function prepare(ids,arena){
    const files=Object.keys(atlas).filter(k=>ids.some(i=>k.match(/\d+$/)?.[0]===String(i)));
    files.push("place"+arena);
    for(const id of ids){
      for(const k of new Set([id,NightCinema.index(id,true)])){
        if(NightGuides.cinema.includes(k))files.push("cinema"+k);
      }
    }
    NightSignature.panels.forEach((row,n)=>{if(row.some(id=>ids.includes(id)))files.push("cut"+n);});
    strips.forEach((row,n)=>{if(row.some(id=>ids.includes(id)))files.push("focus"+n);});
    if(arena===4&&ids.includes(8))files.push("scene8");
    for(const [name,owners] of Object.entries({extraa:[4,10,13],extrab:[2,7,10,11,13,16],extrac:[3,9,16]}))
      if(ids.some(id=>owners.includes(id)))files.push(name);
    wanted=new Set([...models,...files]);
    for(const [key,asset] of images){
      if(wanted.has(key))continue;
      if(asset instanceof HTMLCanvasElement)asset.width=asset.height=0;
      else asset.close?.();
      images.delete(key);
    }
    return Promise.all([...wanted].map(load));
  }
  function portrait(o,id) {
    const sheet=Object.keys(cards).find(k=>cards[k].includes(id));
    if(sheet){
      const img=images.get(sheet),cell=cards[sheet].indexOf(id);
      const w=img.width/2,h=img.height/2;
      o.save();o.imageSmoothingEnabled=true;
      o.drawImage(img,cell%2*w+2,Math.floor(cell/2)*h+2,w-4,h-4,0,0,632,627);
      o.restore();return true;
    }
    const key="model"+id;
    if(!images.has(key))return false;
    const [x,y,w,h]=atlas[key][0];
    o.save();o.clearRect(0,0,632,627);
    const grad=o.createLinearGradient(0,0,632,627);
    grad.addColorStop(0,id===5?"#135780":"#7b261c");grad.addColorStop(1,"#0d162a");
    o.fillStyle=grad;o.fillRect(0,0,632,627);
    for(let i=0;i<18;i++){
      o.beginPath();o.moveTo(0,i*60);o.lineTo(632,i*60-271);o.lineTo(0,i*60+13);
      o.fillStyle="#a9efff20";o.fill();
    }
    const scale=642/h;
    o.imageSmoothingEnabled=true;
    o.drawImage(images.get(key),x,y,w,h,316-w*scale/2,4,w*scale,642);o.restore();
    return true;
  }
  // A pose contains the atlas key, cell, world height, horizontal pivot,
  // foot lift, and local drift. Never displace a fighter to match the ink.
  // Phase thresholds use attack age; height and horizontal anchor are in
  // world units and fractions of each trimmed drawing respectively.
  const keys={
    kick:[[0,4,216],[2,0,218],[6,1,218],[10,2,224,.29],[15,3,226],[19,1,224],[23,7,210]],
    low:[[0,4,217],[3,5,217],[7,6,194,.37],[12,7,207],[16,5,214],[21,4,216]],
    sweep:[[0,4,216],[3,8,172],[7,9,146],[11,10,137,.35],[16,11,139],[22,9,152],[28,8,176]],
    jab:[[0,0,216],[2,1,213,.42],[4,2,214,.39],[9,3,200],[13,0,215]],
    body:[[0,4,205],[3,5,199,.44],[6,1,204,.42],[8,6,191,.41],[13,7,190,.43],[17,5,203],[21,0,216]],
    upper:[[0,8,158],[3,9,174],[6,10,199,.43],[8,11,214,.42],[11,12,231,.42],[13,13,257,.44],[19,14,199],[27,15,209]],
    airLight:[[0,0,181],[2,1,166],[4,2,166,.38],[7,3,169],[12,7,171]],
    airMedium:[[0,4,174],[2,5,177],[4,1,170],[5,6,181,.38],[9,7,174],[15,8,181]],
    air:[[0,12,183],[2,13,161],[4,14,152,.32],[9,15,179],[15,11,166]],
    down:[[0,8,185],[3,9,221],[5,9,232],[6,10,193,.39],[10,10,185,.42],[14,11,162]],
    side:[[0,12,183],[3,13,168,.41],[5,13,175,.4],[6,14,162,.33],[10,15,176],[16,11,162]]
  };
  function action(p,frame){
    const a=p.attack==="spike"?(p.wallAim?"side":"down"):p.attack;
    if(!keys[a])return;
    const set=["jab","body","upper"].includes(a)?"rise":["kick","sweep","low"].includes(a)?"legs":p.effects.demon?"robe":"flight";
    if(!images.has(set+p.id))return;
    const [,cell,h,anchor=.5]=keys[a].findLast(([start])=>p.age>=start);
    return frame(set,cell,h,anchor,["flight","robe"].includes(set)?9:0);
  }
  function extended(g,p,i) {
    return NightTempo.sample(g,p,i,sequence(g,p,i),images,atlas);
  }
  function sequence(g,p,i) {
    const hold=NightGrip.pose(g,p,i,images,atlas);
    if(hold)return hold;
    const movement=NightLocomotion.pose(g,p,i,images,atlas);
    if(movement)return movement;
    const morph=images.has("morph"+p.id)&&NightFlow.phase(g,p,i);
    const drawing=NightSpotlight.pose(g,p,i,images)||NightFlow.change(g,p,i,images)||(!morph&&NightCels.pose(g,p,i,images,atlas))||
      (!morph&&NightStyle.pose(g,p,images))||
      NightFlow.bridge(g,p,i,images)||
      (!morph&&NightSignature.pose(g,p,i,images))||NightMotion.pose(g,p,i,images);
    if(drawing)return NightTiming.sample(g,p,drawing,images,atlas);
    const key="arc"+p.id;
    if(p.id===12&&p.small&&images.has("tiny12")){
      const mini=(n,h,anchor=.5)=>["tiny12",n,h,anchor,0,0];
      if(!p.hp||p.knocked&&p.stun&&!p.y)return mini(14,42);
      if(p.stun&&!p.guard)return p.spiked?mini(13,79):mini(12,101);
      if(p.guard)return p.duck?mini(5,77):mini(4,101);
      if(p.attack){
        const dt=p.age-Balance.moves[p.attack][1];
        if(dt>=-2&&dt<=7){
          if(p.attack==="burp")return mini(15,100);
          if(p.attack==="upper")return mini(11,110,.4);
          if(["low","sweep"].includes(p.attack))return mini(8,78,.32);
          return Fight.kicks.includes(p.attack)?mini(9,108,.36):mini(10,98,.34);
        }
        if(dt<0)return mini(5,80);
      }
      if(p.y)return p.dy< -9?mini(6,94):mini(7,87);
      if(p.duck||p.landing)return mini(5,77);
      return mini(p.walk?Math.floor(p.gait*4):0,101);
    }
    if(p.id===11 && images.has("hinge11") && !g.scene && p.hp && !p.stun && !p.guard){
      const phone=(n,h=215,pivot=.5)=>["hinge11",n,h,pivot,0,0];
      if(g.end&&g.winner===i)return phone(g.end>66?10:11);
      if(p.attack==="fold"){
        const age=p.age;
        if(age<12)return phone(Math.floor(age/3));
        if(age<16)return phone(age<14?4:5,205);
        if(age<24)return phone(age<18?6:7,195,.34);
        return phone(age<28?8:age<33?9:10,age<33?208:215);
      }
      if(p.effects.hide)return phone(12+Math.min(3,Math.floor((Balance.duration.hide-p.effects.hide)/36)));
    }
    if(!images.has(key)||!p.hp||p.small||p.effects.summon||p.effects.cow||p.effects.chicken||p.effects.quad)return;
    const scale=p.big?1.47:p.id===10?1.19:p.id===11?.97:1;
    const frame=(n,h,anchor=.5,lift=0)=>[key,n,h*scale,anchor,lift,0];
    if(g.scene?.kind==="handshake"&&g.scene.owner!==i){
      const t=g.scene.age;
      if(t>=52&&t<95)return frame(14,214,.59);
      if(t>=95&&t<140)return frame(t<115?12:13,t<115?167:154);
    }
    if(g.scene)return;
    if(p.id===7 && images.has("palm7") && !p.stun && !p.y && !p.guard && !p.duck){
      const palm=(n,h,anchor=.5)=>["palm7",n,h,anchor,0,0];
      if(g.end&&g.winner===i)return palm(g.end>78?12:g.end>43?13:14,220);
      if(p.attack==="jab"){
        const t=p.age;
        return palm(t<1?5:t<3?6:t<4?7:t<6?8:t<9?9:t<12?10:t<14?11:12,t<12?208:218,t<4?.53:.42);
      }
      if(!p.attack&&!p.walk&&p.anger)return palm([0,1,2,3,4,5][p.anger],219);
    }
    if(p.id===6&&images.has("swing6")&&!p.spin&&!p.stun&&!p.guard&&!p.duck&&!g.end){
      const swing=(n,h,anchor=.5,up=0)=>["swing6",n,h,anchor,up,0];
      const a=p.attack,t=p.age;
      if(a==="jab")return t<3?swing(1,151):t<9?swing(11,153,.37):swing(3,154);
      if(a==="body")return t<4?swing(4,148):t<8?swing(5,139):t<13?swing(6,206,.38):swing(7,151);
      if(a==="airLight")return swing(t<3?12:t<7?13:12,146,.43,14);
      if(a==="airMedium")return swing(t<4?12:t<9?14:13,181,.41,14);
      if(a==="spike")return swing(t<5?12:p.wallAim?15:10,174,.36,9);
      if(!a&&!p.y&&!p.walk&&!p.landing){
        const index=Math.floor(g.clock/8)%8;
        return swing([0,1,1,2,2,3,3,0][index]??0,[191,167,168,190,189,167,171,186][index]??191);
      }
    }
    if(g.end&&g.winner===i && p.id!==6 && g.end<79)return frame(15,217);
    if(p.y&&p.stun)return frame(p.spiked||p.dy< -6?13:12,169);
    const a=p.attack;
    if(p.y&&["air","airLight","airMedium","spike"].includes(a)){
      const dt=p.age-Balance.moves[a][1];
      if(dt>=-1 && dt<6){
        const n=a==="airLight"?8:a==="airMedium"?9:a==="spike"&&!p.wallAim?10:11;
        return frame(n,[178,182,193,157][n-8],n===11?.33:.4,6);
      }
    }
    if(!a&&!p.stun&&!p.guard&&!p.duck&&!p.y&&!p.smoking&&!p.landing&&!g.end){
      if(p.brake&&!p.walk)return frame(7,174);
      if(p.walk){
        const run=Math.abs(p.walk)>5&&p.dir*p.walk>0;
        const n=(run?4:0)+Math.floor(4*p.gait);
        return frame(n,[214,222,221,216,185,173,184,182][n],.5,n===5?6:0);
      }
    }
  }
  function pose(g,p,i) {
    const id=p.id, cowboy=id===8, a=p.attack, age=p.age, s=g.scene;
    if(!pilots.includes(id))return extended(g,p,i)||standard(g,p,i);
    const base=cowboy?233:220, m=Balance.moves[a],dt=m?age-m[1]:Infinity;
    const frame=(set,n,h=220,pivot=.5,lift=0,dx=0)=>[set+id,n,h*base/220,pivot,lift,dx];
    const role=(n,h,anchor,lift,dx)=>frame("special",n,h,anchor,lift,dx);
    const harm=(n,h,anchor,lift,dx)=>frame("harm",n,h,anchor,lift,dx);
    const walk=(n,h,anchor,lift,dx)=>frame("walk",n,h,anchor,lift,dx);
    const strike=(n,h,anchor,lift,dx)=>frame("kata",n,h,anchor,lift,dx);
    if(p.effects.demon && p.hp) {
      if(p.y && a && !p.stun && keys[a==="spike"?"side":a] && images.has("robe5"))return action(p,frame);
      const n=p.stun?10:p.effects.toast?14:s?.kind==="handshake"?15:a==="food"?(dt<0?12:13):
        a==="upper"?7:["sweep","low"].includes(a)?9:a?(Fight.kicks.includes(a)?8:6):
        p.guard?3:p.duck?4:p.y?5:p.walk?[0,1,2,1][Math.floor(p.gait*4)]:0;
      return frame("blue",n,n===4||n===9?158:n===5?180:218,[6,8,9,13].includes(n)?.32:.5);
    }
    if(!p.horse && images.has("react"+id) && !s){
      const r=(n,h,lift=0)=>frame("react",n,h,.5,lift);
      if(p.knocked && p.stun && !p.y){
        if(p.stun>17)return r(9,148);
        if(p.stun>8)return r(10,78);
        return r(11,158);
      }
      if(p.guard&&p.duck)return r(12,154);
      if(p.effects.guardBreak)return r(13,211);
      if(p.stun&&!p.guard){
        const reaction=p.reaction,age=g.clock-(reaction?.at??g.clock);
        if(p.y){
          if(p.wallFlight)return r(7,118,26);
          if(p.spiked)return age<3?r(5,152):p.dy>0?r(6,177):r(8,177);
          if(reaction?.attack==="airMedium")return age<5?r(6,175):r(4,191);
          if(reaction?.attack==="airLight")return r(5,160,17);
          if(p.dy>1)return age<4?r(3,198):r(4,194);
          return age<17?r(5,166):r(6,157);
        }
        if(reaction?.attack==="upper")return r(3,202);
        if(age<7)return reaction?.height<65?r(2,189):reaction?.height>145?r(0,218):r(1,182);
      }
      if(!p.attack&&!p.stun&&!p.guard&&!p.duck&&!p.walk){
        if(p.fly||p.chase)return frame("flight",0,185,.49,9);
        if(p.y&&p.dy>11)return r(15,195);
        if(!p.y&&(p.brake||p.turn))return r(14,170);
      }
    }
    if(!p.hp || p.knocked && p.stun && !p.y){
      if(p.y)return harm(5,143,.5,20);
      return !p.hp || p.stun>11?harm(8,70):p.stun>5?harm(9,115):harm(10,166);
    }
    if(s?.kind==="handshake"){
      const t=s.age;
      if(s.owner===i){
        if(t<24)return role(t<12?0:1,224);
        if(t<52)return role(1,224);
        // Both extended wrists meet on scene.center. The unmirrored origin
        // is the hand relative to the actor's 55-unit distance to the grip.
        if(t<77)return role(2,216,.55);
        if(t<95)return role(3,217,.56);
        if(t<104)return role(4,191,.52);
        if(t<117)return role(5,189,.43);
        if(t<128)return role(6,215,.46);
        return role(7,150,.52);
      }
      if(id===8)return t<95?role(t>=52?2:1,216,.55):harm(t<120?5:6,162);
      if(t<52)return role(8,220);
      if(t<60)return role(9,218,.49);
      if(t<95)return role(10,218,.57);
      if(t<103)return role(11,193,.47);
      if(t<115)return role(12,172,.55);
      if(t<128)return images.has("react5")?frame("react",8,166):role(13,169,.48);
      return t<140?role(14,101,.5):harm(8,70);
    }
    if(g.end && i===g.winner)return role(id===5 && g.end<75?7:15,231);
    if(s?.kind==="dance")return walk(s.age%30<15?12:13,s.age%30<15?217:160);
    if(p.horse&&images.has("saddle8")&&a!=="whip"){
      const gallop=Math.abs(p.walk)>5, phase=Math.floor(p.stride/(gallop?40:32))%4;
      const n=p.stun&&!p.guard?15:p.guard?14:a?Fight.kicks.includes(a)?13:12:
        p.y?p.dy>5?8:p.dy> -3?9:10:p.landing>3?11:p.walk?(gallop?4:0)+phase:0;
      const h=[278,278,275,274,244,238,211,235,284,239,254,233,269,270,262,292][n];
      return ["saddle8",n,h,.5,n===6?16:0,0];
    }
    if(p.horse){
      const n=p.y?5:a?6:p.guard?7:p.stun?8:p.walk?[1,3,2,4][Math.floor(p.gait*4)]:0;
      return ["ride8",n,n===8?294:263,.5,0];
    }
    if(p.guard&&!p.duck&&images.has("ready"+id)){
      const n=p.stun?p.stun>4?9:10:g.clock-p.precise<3?8:11;
      return frame("ready",n,[216,208,204,217][n-8],cowboy?.55:.5);
    }
    if(p.guard)return walk(p.duck?13:12,p.duck?161:218);
    if(p.stun) {
      if(p.effects.guardBreak)return harm(3);
      if(p.y)return p.spiked?harm(6,186):p.dy>4?harm(4,219):p.dy< -6?harm(7,185):harm(5,152,.5,26);
      const h=g.events.findLast(e=>e.kind==="hit" && e.owner!==i)?.y??105;
      return h<65?harm(2,171):h>145?harm(0):harm(1,183);
    }
    if(p.effects.toast && !a && !p.y && !p.walk){
      const t=Balance.duration.toast-p.effects.toast;
      return role(t<11?0:t<21?1:t<92?2:t<126?3:1,223,.46);
    }
    if(a==="puddle")return age<5?role(0,219):age<9?role(4,216):age<13?role(5,200,.39):age<23?role(6,184,.38):role(7,211);
    if(a==="whip")return age<4?role(8,220):dt<0?role(9,220):dt<7?role(10,220,.37):role(11,217);
    if(a==="throw")return dt< -1?strike(0,206):dt<6?harm(12,206,.4):dt<17?harm(13,186):strike(3,206);
    const next=action(p,frame);
    if(next)return next;
    if(a==="upper")return age<3?walk(13,165):age<6?strike(8,173):age<8?strike(9,206):
      age<13?strike(10,243,.38):age<19?strike(11,245,.4,6):age<27?strike(3,209):frame("model",7,211);
    if(a==="air")return dt<0?walk(14,174,.48,12):dt<6?strike(13,169,.4,16):harm(15,174,.5,7);
    if(a==="spike")return dt<0?strike(14,165,.5,24):dt<7?strike(15,181,.44):harm(15,177);
    if(["jab","body","kick","low","sweep"].includes(a)){
      const leg=Fight.kicks.includes(a),lo=a==="sweep"||a==="low";
      if(dt<0)return lo?walk(13,dt< -3?179:157):leg && dt>=-6?strike(4,220):strike(0,205);
      if(dt<5)return strike(({jab:1,body:2,kick:5,low:6,sweep:7})[a],
        ({jab:218,body:208,kick:227,low:195,sweep:146})[a],cowboy?.38:.31);
      if(dt<10)return lo?walk(15,147):leg?strike(4,216):strike(3,207);
      if(age<m[2]-5)return lo?walk(13,165):strike(3,211);
    }
    if(p.chase)return strike(12,179,.51,12);
    if(p.y&&images.has("legs"+id))return p.dy>4?frame("legs",12,193,.47,5):
      p.dy> -5?frame("legs",13,162,.5,20):frame("legs",14,190,.48,6);
    if(p.y)return p.dy>8?harm(14,195):p.dy> -5?walk(14,175,.5,15):harm(15,177);
    if(p.duck)return walk(13,162);
    if(p.landing>4 && !p.walk && images.has("legs"+id))return frame("legs",15,151);
    if(p.landing && !p.walk)return p.landing>3?walk(15,145):harm(10,173);
    if(p.dashLeft)return p.dashDir!==p.dashSide?
      walk([12,7,6,5,4,5,6,7,12,12][10-p.dashLeft],198):
      walk([11,8,10,10,9,10,11,11][8-p.dashLeft],189);
    if(p.walk){
      const run=Math.abs(p.walk)>5 && p.dir*p.walk>0;
      const n=run?8+Math.floor(p.gait*4):Math.floor(p.gait*8);
      return walk(n,run?189+(n%2)*4:[220,217,222,221,219,218,222,221][n],cowboy?.56:.5,run&&!(n%2)?6:0);
    }
    if(images.has("ready"+id)){
      const t=p.rest||0;
      const n=t%300>=260?12+Math.floor((t%300-260)/10):
        [0,1,2,5,6,7][Math.floor(t/(cowboy?12:9))%6];
      const h=atlas["ready"+id][n][3]*220/304;
      return frame("ready",n,h,cowboy?.54:.49);
    }
    const idle=[6,6,7,6,8,6][Math.floor((g.tick+i*18)/12)%6];
    return frame("model",idle,idle===7?212:220,cowboy?.54:.49);
  }
  function standard(g,p,i){
    const id=p.id,a=p.attack,m=Balance.moves[a],s=g.scene;
    const scale=p.big?1.47:id===10?1.19:id===11?.97:1;
    const frame=(n,h=220,pivot=.5,up=0,dx=0)=>["cel"+id,n,h*scale,pivot,up,dx*scale];
    const extra=(key,n,h=220,pivot=.5,up=0)=>["extra"+key,n,h,pivot,up,0];
    if(!p.hp||p.knocked&&p.stun>8&&!p.y)return frame(13,62);
    if(s?.kind==="handshake"){
      if(s.age<55)return frame(0);
      if(s.age<95)return frame(8,202,.69);
      return s.age<110?frame(12,178):frame(13,72,.5,34);
    }
    if(g.end&&g.winner===i){
      if(id===16)return extra("c",5,222,.5,20*Math.abs(Math.sin(g.tick*.1)));
      if(id===7)return extra("b",8);
      if(id===10)return extra("b",2,194);
      return frame(15,243);
    }
    if(p.guard)return frame(p.duck?6:5,p.duck?152:215);
    if(p.stun)return p.spiked?frame(13,75,.5,39):frame(12,209,.58);
    if(s?.kind==="dance")return frame(s.age%36<18?5:6,s.age%36<18?216:157);
    if(p.smoking)return extra("b",1,226);
    if(p.effects.summon)return extra("b",2,189);
    if(p.effects.burst)return extra("b",3,213,.38);
    if(p.effects.cow)return extra("a",g.tick%18<9?5:8,188,.49);
    if(p.effects.chicken)return extra("a",g.tick%16<8?3:4,177);
    if(p.effects.quad && !a){
      const step=p.walk?[0,1,2,1][Math.floor(p.gait*4)]:0;
      return extra("c",step,step===1?116:139);
    }
    if(p.prayer||p.roar||p.effects.toast)return frame(14);
    if(a==="ice")return extra("c",p.age<14?3:4,220,p.age<14?.5:.36);
    if(a==="satellite")return extra("c",p.age<9?6:p.age<22?7:8,p.age<22?219:248);
    if(id===7&&p.anger&&!p.walk&&!a&&!p.y&&!p.duck)return extra("b",p.anger===5?7:p.anger>=3?6:8);
    if(id===2&&a==="hook")return extra("b",0,217,.35);
    if(g.events.some(e=>e.kind==="ultimate"&&e.owner===i&&g.tick-e.tick<15))return frame(15,240);
    if(a&&m){
      const dt=p.age-m[1],low=a==="low"||a==="sweep";
      if(dt>=-1&&dt<6&&["jab","body","upper"].includes(a)){
        if(id===2)return extra("b",0,220,.33);
        if(id===7)return extra("b",4,216,.34);
        if(id===13)return extra("b",5,211,.31);
      }
      if(dt<0)return low||a==="upper"?frame(6,158):a==="spike"||a==="air"?frame(7,171,.47,8):frame(1,212,.56);
      if(dt<6){
        if(low)return frame(11,a==="sweep"?127:151,.26);
        if(a==="upper")return frame(9,246,.43,0,9);
        if(Fight.kicks.includes(a))return frame(10,a==="air"||a==="spike"?179:218,.27);
        if(["body","jab","throw"].includes(a))return frame(8,a==="body"?202:220,.31,0,8);
      }
      if(!["body","jab","throw","upper","kick","low","sweep","air","spike","dash"].includes(a)&&p.age<m[2]-5)
        return frame(14,216,.45);
      if(dt<11)return low?frame(6,151):p.y?frame(7,167):frame(2,209,.47);
    }
    if(p.chase)return frame(4,187,.5,9);
    if(p.y)return frame(7,174,.48,10);
    if(p.duck||p.landing>3||p.effects.quad)return frame(6,148);
    if(p.dashLeft)return frame(4,182,.55);
    if(p.walk){
      const run=Math.abs(p.walk)>5&&p.dir*p.walk>0;
      const n=(run?[3,4,4,2]:[2,1,3,1])[Math.floor(4*p.gait)];
      return frame(n,n===4?189:n===3?210:218,.5,n===4?5:0);
    }
    return frame((g.tick+i*18)%132<20?0:1,218);
  }
  function lash(c,g,p,i){
    if(p.attack!=="whip" || p.age<5 || p.age>23)return;
    const reach=Balance.moves.whip[3],dt=p.age-9;
    const x=p.horse?94:dt<0?-14:dt<7?132:49;
    const y=p.horse?-196:dt<0?-218:dt<7?-178:-87;
    const d=Math.min(reach,Math.max(164,Math.abs(g.players[1-i].x-p.x)));
    const tip=x+(d-x)*clip((dt+5)/5)*clip((14-dt)/10);
    c.save();c.lineCap="round";
    for(const [color,width] of [["#1d0d24",6],["#bd6430",3],["#fff4ad",1]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);
      const arc=dt<0?-135:Math.sin(dt*.48)*81;
      c.bezierCurveTo(x+46,y+arc,tip-77,-110-arc,tip,-112);c.stroke();
    }
    c.restore();
  }
  // Light comes from the scenery. Keep a bounded cache of silhouettes, separate
  // from decoded sheets and from the collision model. No input or clock here.
  // A single scratch surface handles all rim masks. Cache only the finished
  // drawings and budget by area so tall forms don't crowd out an entire team.
  const relit=new Map(),edge=document.createElement("canvas");
  let litPixels=0;
  const maxLitPixels=8*1024*1024;
  const rim=["#ffb167","#a1dcff","#cfa0ff","#ffe19e","#7dcaff","#ffcd79","#fffbd0"];
  function copyCel(c,k,n,left,top,dw,dh){
    const [x,y,w,h]=atlas[k][n],sheet=images.get(k);
    if(NightGrip.stamp(c,k,n,sheet,x,y,w,h,left,top,dw,dh))return;
    if(k!=="recoil11"||(n!==12&&n!==13)){
      c.drawImage(sheet,x,y,w,h,left,top,dw,dh);
      return;
    }
    // Polekhina's curls and the boot in the previous drawing share a
    // 14 px strip. Split it in the transparent gap between the two outlines.
    c.save();c.translate(left,top);c.scale(dw/w,dh/h);
    c.beginPath();c.rect(0,0,w,h);
    const seam=1135-y;
    c.rect(329-x,n===12?0:seam,14,n===12?seam:h-seam);
    c.clip("evenodd");
    c.drawImage(sheet,x,y,w,h,0,0,w,h);c.restore();
  }
  function costume(k,n,arena,mirror,dir){
    const tag=[k,n,arena,mirror,dir].join(".");
    const cached=relit.get(tag);
    if(cached){
      relit.delete(tag);relit.set(tag,cached);
      return cached;
    }
    const [x,y,w,h]=atlas[k][n];
    const cv=document.createElement("canvas");cv.width=w;cv.height=h;
    const o=cv.getContext("2d");
    copyCel(o,k,n,0,0,w,h);
    if(mirror){
      let pixels;
      try{pixels=o.getImageData(0,0,w,h);}catch{}
      if(pixels){
        const d=pixels.data;
        // Mask mid-tones below the face. Avoid warm skin and the black ink.
        for(let j=Math.floor(h*.32);j<h*.89;j++){
          for(let index=4*j*w;index<4*(j+1)*w;index+=4){
            const r=d[index],g=d[index+1],b=d[index+2];
            if(!d[index+3]||r+g+b<110||r>g*1.12&&g>b*1.14&&r>122)continue;
            const y=.32*r+.55*g+.13*b;
            d[index]=r*.29+y*.21;d[index+1]=g*.32+y*.74;d[index+2]=b*.2+y*.98;
          }
        }
        o.putImageData(pixels,0,0);
      }else{
        o.save();o.beginPath();o.rect(0,h*.57,w,h*.23);o.clip();
        o.filter="hue-rotate(148deg)";o.drawImage(images.get(k),x,y,w,h,0,0,w,h);o.restore();
      }
    }
    if(edge.width<w)edge.width=Math.ceil(w/128)*128;
    if(edge.height<h)edge.height=Math.ceil(h/128)*128;
    const l=edge.getContext("2d");
    l.globalCompositeOperation="source-over";l.clearRect(0,0,edge.width,edge.height);
    l.drawImage(cv,0,0);
    l.globalCompositeOperation="destination-out";
    l.drawImage(cv,(arena===5?-1:1)*dir*Math.ceil(h*.008),Math.ceil(h*.009));
    l.globalCompositeOperation="source-in";l.fillStyle=rim[arena];l.fillRect(0,0,w,h);
    o.globalCompositeOperation="source-atop";o.globalAlpha=arena===4?.64:.52; o.drawImage(edge,0,0,w,h,0,0,w,h);
    litPixels+=w*h;
    while(relit.size&&litPixels>maxLitPixels){
      const [old,canvas]=relit.entries().next().value;
      litPixels-=canvas.width*canvas.height;
      relit.delete(old);canvas.width=canvas.height=0;
    }
    relit.set(tag,cv);return cv;
  }
  function body(c,g,p,i) {
    const extra=extended(g,p,i);
    // Hand the rest of the choreography to the dedicated cartwheel sheet.
    if(!extra&&p.id===6&&(p.spin||g.scene?.kind==="dance"&&g.scene.owner===i))return false;
    if(!has(p.id)&&!extra)return false;
    const drawing=extra||pose(g,p,i);
    const [k,n,h,pivot,lift=0,dx=0]=drawing;
    if(!images.has(k) || !atlas[k]?.[n])return false;
    const [x,y,w,sh]=atlas[k][n],dw=w*h/sh;
    c.save();c.imageSmoothingEnabled=true;
    const mirror=g.ids[0]===g.ids[1]&&i===1;
    if(mirror){c.shadowColor="#57ddda";c.shadowBlur=6;}
    const tip=NightMotion.contact(g,p,i,drawing,atlas[k][n]);
    let left=dx-pivot*dw+(tip?.offset||0);
    const top=1-h-lift;
    if(!NightLab.settings.bare&&!NightStage.minimal())NightSpotlight.sweep(c,p,drawing,left,top,dw,h);
    if(!p.hp||p.knocked||p.stun||p.horse){
      const room=p.dir===1?p.x:960-p.x;
      left=clip(left,3-room,957-room-dw);
    }
    if(p.stretch && k==="cel1" && (n===8||n===10||n===11) && p.attack!=="throw"){
      const d=Math.min(Math.abs(p.x-g.players[1-i].x),Balance.stats.reach);
      const length=Math.max(0,d-left-dw-8);
      const a=Math.round(w*(n===8?.779:.73)),step=5;
      c.drawImage(images.get(k),x,y,a,sh,left,top,dw*a/w,h);
      c.drawImage(images.get(k),x+a,y,step,sh,left+a*dw/w-.5,top,length+step*dw/w+1,h);
      c.drawImage(images.get(k),x+a+step,y,w-a-step,sh,left+(a+step)*dw/w+length,top,(w-a-step)*dw/w,h);
    }else {
      if(NightLab.settings.bare&&!mirror)copyCel(c,k,n,left,top,dw,h);
      else {
        const cel=costume(k,n,g.arena,mirror,p.dir);
        if(!p.y&&p.assistAge===undefined&&!NightLab.settings.bare&&[0,1,2,5].includes(g.arena)){
          // A short, broken reflection on the wet tiles. Sample the finished
          // cel, including the opponent palette, without mirroring the HUD.
          c.save();c.scale(1,-.74);
          const d=Math.min(11,h/5);
          for(let j=0;j<5;j++){
            c.globalAlpha=(.155-.031*j)*(g.arena===1?.7:1);
            c.drawImage(cel,0,sh-(j+1)*d*sh/h,w,d*sh/h,left+(j%2?1:-1),-lift-(j+1)*d,dw,d);
          }
          c.restore();
        }
        const flash=NightLens.flash(g);
        if(flash)c.filter=flash===1?"brightness(1.44) contrast(1.65) saturate(1.6)":"brightness(.46) contrast(1.5)";
        c.drawImage(cel,left,top,dw,h);
        if(flash)c.filter="none";
      }
    }
    c.shadowBlur=0;
    if(p.id===8)lash(c,g,p,i);
    if(tip&&!NightLab.settings.bare&&!NightStage.minimal())accent(c,p,tip);
    if(p.censer && c===ctx && p.hp){
      const joint=n===8?[.92,.21]:n===9?[.68,.06]:n===15?[.76,.08]:n===6?[.73,.27]:[.67,.24];
      const args=[p,null,left+dw*joint[0],top+h*joint[1],0,0];
      if(g.players.some(a=>a.judgment))gold.push([c.getTransform(),args]);
      else censer(...args);
    }
    c.restore();return true;
  }
  // Short arcs trace the movement of the tip. They follow the same contact
  // anchor as the hit spark, and never advance during a frozen tick.
  function accent(c,p,tip){
    const a=p.attack,id=p.id,age=p.age-Balance.moves[a][1];
    if(a==="throw"||a==="rush"||age<0||age>=5)return;
    const blade=id===13&&a!=="kick",leg=id===6||a==="kick",rising=a==="upper";
    const x=(tip.x-p.x)*p.dir,y=tip.y-470+p.y;
    const color=blade?"#b3f6ff":id===6?"#51ffb6":id===8?"#ffc661":id===9?"#91dcff":id===5?"#ff7745":"#ffd08d";
    const l=blade?138:leg?114:a==="body"?92:63;
    const sweep=rising?92:leg?(id===6?82:55):blade?-74:id===18?42:9;
    c.save();c.translate(x,y);
    c.globalAlpha*=.78*(1-age/5);
    for(let i=0;i<2;i++){
      const u=i?3:blade?12:leg?8:6;
      c.fillStyle=i?"#ffffff":color;c.beginPath();c.moveTo(2,0);
      c.quadraticCurveTo(-l*.28,sweep*.09-u,-l,sweep-u*.7);
      c.quadraticCurveTo(-l*.31,sweep*.19+u,2,0);c.fill();
    }
    c.restore();
  }
  function point(g,e){
    const i=e.owner,p=g.players[i];
    if(!p||p.attack!==e.attack||p.attackId!==e.instance||NightLab.settings.classic)return;
    const f=extended(g,p,i);
    if(!f)return;
    const tip=NightMotion.contact(g,p,i,f,atlas[f[0]][f[1]]);
    if(!tip)return;
    if(f[0]==="morph"+p.id)return [tip.x,tip.y];
    const d=e.direction??p.dir;
    return [e.x+d*clip(d*(tip.x-e.x),-42,7),clip(tip.y,470-e.y-73,470-e.y+(p.id===7&&e.attack==="kick"?109:54))];
  }
  function helper(c,g,p,t){
    if(!images.has("extraa")||NightLab.settings.classic)return false;
    if(images.has("visitor10")){
      const [,n,dh,pivot,lift]=NightMotion.visitor(p,t);
      const k=images.has("shift10")?"shift10":"visitor10";
      const [,,w,h]=atlas[k][n],dw=w*dh/h;
      c.imageSmoothingEnabled=true;
      c.drawImage(costume(k,n,g.arena,false,p.helper.dir),-dw*pivot,-dh-lift,dw,dh);
      return true;
    }
    const n=t<14?0:t<29?1:t<48?2:t<60?7:Math.floor(g.tick/9)%2?6:7;
    const [x,y,w,h]=atlas.extraa[n],dh=n===7?146:n===2?179:200,dw=w*dh/h;
    c.imageSmoothingEnabled=true;
    c.drawImage(images.get("extraa"),x,y,w,h,-dw*.5,-dh,dw,dh);
    return true;
  }
  function frameName(g,p,i){
    const extra=extended(g,p,i);
    if(!extra&&g.scene?.kind==="dance"&&g.scene.owner===i)return "dance / "+(Anime.choose(g,p,i)%16);
    const sample=extra||(has(p.id)?pose(g,p,i):null);
    return sample?sample.slice(0,2).join(" / "):"cel "+Anime.choose(g,p,i);
  }
  return {ready,prepare,has,portrait,body,pose:(g,p,i)=>extended(g,p,i)||pose(g,p,i),images,helper,keys,frameName,point,focus};
})();
