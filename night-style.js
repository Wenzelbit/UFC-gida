// Every move is timed from the authoritative attack age. Only the artwork,
// secondary movement and trails vary. The shared moves retain their frame data.
const NightStyle=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const profiles=[
    // Meteor, rush, return strike, overhead, anticipation, arc, charge pose.
    ["cross","fist","hook","hammer",4,12,0], // Jackson
    ["palm","reach","cross","axe",6,23,1],
    ["hook","coil","palm","hook",5,15,2],
    ["hammer","low","hook","hammer",7,11,3],
    ["axe","coil","boot","palm",4,29,1],
    ["boot","knee","palm","axe",5,21,0],
    ["axe","spin","boot","boot",3,31,2],
    ["palm","fist","palm","hammer",7,9,3],
    ["hook","knee","cross","hook",6,19,1],
    ["hammer","reach","boot","palm",5,14,2],
    ["hammer","low","palm","cross",8,8,0],
    ["cross","coil","boot","palm",3,12,3],
    ["boot","low","hook","axe",4,25,0],
    ["cross","reach","hook","hammer",5,18,3],
    ["palm","knee","hammer","palm",6,12,2],
    ["hook","spin","cross","boot",5,22,1],
    ["cross","fist","boot","cross",3,19,2],
    ["hammer","coil","cross","hammer",7,17,1],
    ["boot","spin","palm","hook",4,26,3]
  ];
  // Coil, wind up, extend and recover. Each key references an individual
  // drawing on that actor's existing sheet, never a stretched still.
  const cuts={
    cross:["d4","h1","h2","h3"],palm:["d8","d0","d2","d3"],
    boot:["c0","c1","c2","c3"],axe:["h4","h5","h6","h7"],
    hook:["c4","c5","c6","c7"],hammer:["d8","d9","d10","d11"]
  };
  const flight={
    fist:["d4","d5","d6","h2"],reach:["d8","d1","d6","d2"],
    low:["c4","d4","d5","d6"],knee:["d8","d7","d6","c1"],
    coil:["d0","d4","d7","d6"],spin:["h4","h5","d7","c2"]
  };
  const sheets={d:"drive",h:"hero",c:"clinch"};
  // Height and centre of gravity for the trimmed cels.
  const sizes={
    d:[201,212,214,220,157,167,155,172,181,238,202,162,112,162,159,200],
    h:[208,198,211,213,200,214,227,214],
    c:[211,210,216,208,157,192,235,216,188,198,204,165]
  };
  const pivot={d1:.43,d2:.39,d6:.48,d10:.37,h1:.46,h2:.36,h6:.32,c1:.44,c2:.32,c6:.42,c9:.42,c11:.43};
  const universal=["meteor","rush","vanish","relay","overhead","grapple","parry","focus"];
  function choice(id,a){
    const [meteor,,back,over]=profiles[id];
    return a==="vanish"||a==="relay"?back:a==="overhead"?over:meteor;
  }
  // Recover the visible strike from the event, even when the actor already
  // entered recovery. Keep the flash within the opponent's silhouette.
  function point(g,e){
    const p=g.players[e.owner];
    if(hidden(p)||p.small||p.big||p.horse||p.effects.demon||p.effects.chicken||p.effects.quad||
       g.players[1-e.owner].small||NightLab.settings.classic)return;
    const a=e.attack;
    let mode;
    if(["meteor","vanish","relay","overhead"].includes(a))mode=choice(e.actor,a);
    else if(e.string==="LL"&&a==="jab")mode="cross";
    else if(a==="body"&&e.string?.length>=3&&e.string.length%2===0)mode="palm";
    else return;
    const high=({cross:148,palm:157,boot:139,axe:166,hook:184,hammer:91})[mode];
    const y=e.y-B.moves[a][5]+high*(e.actor===6||e.actor===3?.85:1);
    return [e.x-e.direction*(mode==="hammer"?25:18),470-y];
  }
  function pose(g,p,images){
    const {id,attack:a,age:t,effects:e}=p;
    if(p.assistAge!==undefined||g.scene||g.end||p.guard||!p.hp||p.spin||p.roll||
      p.horse||p.big||p.small||p.stretch||p.prayer||p.smoking||p.roar||
      e.hide||e.demon||e.quad||e.chicken||e.cow||e.burst||e.summon||e.toast)return;
    const [meteor,rush,back,,wind,arc,charge]=profiles[id];
    const weight=id===10?1.19:id===8?1.054:id===11?.97:id===12?.96:1;
    const low=id===3||id===6;
    const cel=(key,x=0,lift=0)=>{
      const set=sheets[key[0]]+id,n=Number(key.slice(1));
      if(!images.has(set))return;
      const h=sizes[key[0]][n]*(low&&["d4","d8","c4","d15"].includes(key)?.87:1);
      return [set,n,h*weight,pivot[key]??.5,lift,x];
    };
    // Knockdown is already armed at contact. Keep the impact reaction up
    // through hitstop and let the existing ground slide take over on landing.
    if(p.stun){
      const reaction=p.reaction;
      if(p.knocked&&["meteor","relay"].includes(reaction?.attack)&&images.has("clinch"+id)){
        const dt=g.clock-reaction.at;
        if(dt<3)return ["clinch"+id,12,212*weight,.54,0,0];
        if(p.y&&dt<8)return ["clinch"+id,14,166*weight,.5,4,0];
      }
      return;
    }
    if(!a&&p.clash&&g.events.some(e=>e.kind==="reflect"&&e.owner===g.players.indexOf(p)&&g.tick-e.tick<14)){
      return cel(p.clash>=4?"d2":cuts[back][3],4);
    }
    const m=B.moves[a];
    if(!m)return;
    const d=t-m[1],left=m[2]-t;
    if(a==="rush"){
      const near=Math.abs(g.players.find(q=>q!==p).x-p.x)<179;
      const route=flight[rush],beat=t<3?0:t<5?1:t<8?2:3;
      const key=beat===3&&!near?"d6":route[beat];
      return cel(key,beat===3?5:0,t<5?0:Math.sin(Math.min(1,(t-5)/12)*Math.PI)*arc*.44);
    }
    if(a==="focus")return cel(t<wind?"d8":(t+wind)%36<6?"d"+charge:"d0",0,0);
    if(a==="parry")return cel(t<1?"d0":t<=5?"d1":t<10?"d2":t<16?cuts[back][3]:"d15",t<6?3:0);
    if(a==="grapple"){
      if(t<6)return cel(cuts[back][0],-2);
      if(t<13)return cel(flight[rush][t<9?0:1],3);
      if(d<0)return cel("c8",4);
      if(d<5)return cel("c9",6);
      if(d<9)return cel("c10",6);
      if(d<16)return cel("c11",4);
      return cel(d<20?"d14":"d15");
    }
    if(["meteor","relay","overhead","vanish"].includes(a)){
      const mode=choice(id,a);
      const keys=cuts[mode];
      if(a==="vanish"&&t<10)return cel(flight[rush][t<3?0:1],-3);
      const u=Math.min(1,t/m[1]),lift=a==="vanish"?0:arc*Math.sin(Math.PI*u);
      if(d<0){
        const gather=Math.min(wind,m[1]-2);
        return cel(keys[d< -gather?0:1],d< -gather?-3:2,lift);
      }
      if(d<5)return cel(keys[2],8,mode==="boot"||mode==="axe"?6:0);
      if(d<11)return cel(keys[3],5);
      if(left>6)return cel(mode==="hammer"?"d14":keys[0],1);
      return cel("d15");
    }
    if(p.stringId!==p.attackId||!p.string||p.string.length<2||p.y)return;
    // The second light switches hands. Quick re-chambers let a repeated
    // heavy read as a distinct strike even inside a short cancel window.
    if(a==="jab"&&p.string==="LL")return cel(d< -2?"h0":d<0?"h1":d<3?"h2":d<6?"h3":"d15",d<0?-2:5);
    if(p.string.length<3&&!p.assisted)return;
    if(a==="sweep"&&p.string.length===4&&d< -5)return cel(flight[rush][0],-2);
    if(a==="body"&&d>=-3&&d<5&&p.string.length%2===0)return cel(d<0?"d1":"d2",d<0?-2:6);
    if(d< -4 && ["kick","body","upper"].includes(a))return cel(cuts[p.string.endsWith("H")?meteor:back][0],-3);
    if(d>=0&&d<=3&&a==="kick"&&p.string.length>=4)return cel("h6",6,5);
  }
  const colors=["#54edff","#ffe23a","#71ddbe","#91deff","#dc82ff","#3acbff","#35f392",
    "#ff3828","#ffb33f","#68f7ff","#ffdb69","#ff62b9","#ff853c","#badfff","#ffcd38",
    "#f8ef82","#66b3ff","#ffef9f","#ff89cc"];
  const tau=Math.PI*2;
  const quiet=()=>NightStage.minimal()||NightLab.settings.classic||NightLab.settings.bare;
  const hidden=p=>p.effects.hide||p.buff==="ghost"||!p.hp;
  // Calligraphy in local coordinates. Dark edges keep the same marks legible
  // on the bright courtyard and on the moon. 'u' is expansion, 't' is phase.
  function motif(c,id,x,y,size,u,t,alpha,dir){
    if(alpha<=0)return;
    const hue=colors[id],ink="#221328",hot="#fffde1",r=size/50;
    c.save();c.translate(x,y);c.scale(r*dir,r);c.globalAlpha*=alpha;c.lineJoin="round";
    function stroke(width=2,tint=hue){
      c.strokeStyle=ink;c.lineWidth=width+2;c.stroke();
      c.strokeStyle=tint;c.lineWidth=width;c.stroke();
    }
    function line(w,col,...v){
      c.beginPath();c.moveTo(v[0],v[1]);
      for(let j=2;j<v.length;j+=2)c.lineTo(v[j],v[j+1]);
      stroke(w,col);
    }
    function fill(col){
      c.closePath();c.fillStyle=col;c.fill();c.strokeStyle=ink;c.lineWidth=1.6;c.stroke();
    }
    function poly(col,...v){
      c.beginPath();c.moveTo(v[0],v[1]);
      for(let j=2;j<v.length;j+=2)c.lineTo(v[j],v[j+1]);fill(col);
    }
    function oval(x,y,w,h,angle=0,col=hue,ring=0){
      c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);
      if(ring)stroke(ring,col);else fill(col);
    }
    function spokes(n,fn){
      c.save();for(let j=0;j<n;j++){fn(j);c.rotate(tau/n);}c.restore();
    }
    function spark(x,y,s){
      poly(hot,x-s,y,x-2,y-2,x,y-s*1.6,x+2,y-2,x+s,y,x+2,y+2,x,y+s*1.6,x-2,y+2);
    }
    const a=20+u*21;
    switch(id){
      case 0: // Quadcopter, four rotor blades and a sight
        c.rotate(-.16+.1*Math.sin(t));
        oval(0,0,18,18,0,hue,3);
        spokes(4,()=>{line(3,hot,10,0,a,0);oval(a,0,11,3,t*2,hue);});
        oval(0,0,6,6,0,hot);break;
      case 1: // Clock hands unwind at different speeds
        oval(0,0,37,37,0,hue,4);c.rotate(-.27);
        spokes(12,j=>line(j%3?2:4,hot,31,0,j%3?27:23,0));
        line(3,hue,0,0,Math.sin(t*.38)*19,-Math.cos(t*.38)*19);
        line(2,hot,0,0,Math.sin(t*2)*29,-Math.cos(t*2)*29);break;
      case 2: // Paired moustache hooks
        c.rotate(-.42+.2*Math.sin(t));
        spokes(2,()=>{
          c.beginPath();c.moveTo(0,1);c.bezierCurveTo(16,-26,45,24,51,-19);
          c.bezierCurveTo(46,27,19,14,0,1);fill(hue);
          line(2,hot,14,0,28,5,39,4);
        });break;
      case 3: // Claws
        for(let j=-1;j<2;j++){
          c.beginPath();c.moveTo(-a+j*18,44);c.quadraticCurveTo(-4+j*18,-4,a+j*18,-49);
          c.quadraticCurveTo(2+j*18,11,-a+j*18,44);fill(j?hue:hot);
        }break;
      case 4: // Tumbling die
        c.rotate(t*.71);
        poly(hue,-25,-25,25,-25,25,25,-25,25);
        poly("#773eac",-25,-25,-11,-34,36,-34,25,-25);
        poly("#ad53dc",25,-25,36,-34,36,13,25,25);
        for(let j of [-1,1])for(let k of [-1,1])oval(j*14,k*14,4,4,0,hot);
        if(Math.floor(t)%2)oval(0,0,4,4,0,hot);break;
      case 5: // Brush of water with droplets peeling away
        c.rotate(-.7+t*.19);
        c.beginPath();c.moveTo(-49,8);c.bezierCurveTo(-10,-61,56,-47,42,12);
        c.bezierCurveTo(36,-14,-9,-35,-49,8);fill(hue);
        for(let j=0;j<5;j++)oval(37-j*15,12+Math.sin(j+t)*9+u*15,3+j%2,9,.6,hot);
        break;
      case 6: // Syncopated pair of eighth notes
        c.rotate(-.32+.25*Math.sin(t*1.5));
        for(let j=-1;j<=1;j++)line(1.6,hue,-51,12+j*10,49,6+j*10);
        line(5,hot,-16,18,-16,-20,22,-30,22,10);
        oval(-24,19,12,8,-.4,hue);oval(14,11,11,8,-.4,hue);break;
      case 7: // Flaming open palm
        c.rotate(.28);
        for(let j=-2;j<3;j++){
          const h=46-j*j*3+Math.sin(t+j)*6;
          poly(j%2?hue:"#ff9531",j*11-6,9,j*13,-h,j*11+5,4);
        }
        oval(1,11,24,21,0,hue);spark(-3,6,13);break;
      case 8: // Loop and tail of a whip
        c.rotate(.4*Math.sin(t));
        c.beginPath();c.moveTo(-68,32);c.bezierCurveTo(-2,44,74,-32,23,-31);
        c.bezierCurveTo(-23,-35,-61,21,-24,24);stroke(4);
        spark(-23,23,11);break;
      case 9: // Hexagonal ice
        c.rotate(t*.36);
        spokes(6,()=>{poly(hue,4,0,20,-6,48,0,20,6);line(2,hot,7,0,37,0);});
        oval(0,0,7,7,0,hot);break;
      case 10: // Wind pressure
        for(let j=0;j<3;j++){
          const z=(t*.24+j/3)%1;
          c.beginPath();c.ellipse(-31+z*81,0,8+z*10,18+z*29,-.16,-2.1,2.1);stroke(5-z*3,j===1?hot:hue);
        }break;
      case 11: // Folded screen and streaks of digital noise
        c.rotate(-.23);
        poly("#9e277e",-27,-35,-3,-23,-3,31,-27,20);
        poly(hue,0,-23,27,-32,27,21,0,31);
        for(let j=-2;j<=2;j++)line(3,j%2?hue:hot,-48+Math.sin(t*5+j)*17,10*j,16-j*3,10*j);
        break;
      case 12: // Compact shock front
        c.rotate(.12*t);oval(0,0,a,a,0,hue,3);
        spokes(8,j=>poly(j%2?hue:hot,6,0,18,-5,j%2?a+8:a-5,0,18,5));break;
      case 13: // Parrying blades
        for(const tilt of [-.82,.82]){
          c.save();c.rotate(tilt);poly(hue,-4,30,-5,-26,0,-52,5,-26,4,30);
          line(2,hot,0,26,0,-34);line(5,"#ffd36a",-14,23,14,23);c.restore();
        }spark(0,0,14);break;
      case 14: // Scattered notes
        for(let j=0;j<3;j++){
          c.save();c.rotate(j*2.094+t*.32);c.translate(a-6,0);c.rotate(-.46);
          poly(j===1?"#67d69c":hue,-13,-23,13,-23,13,23,-13,23);
          oval(0,0,8,7,0,hot);line(2,ink,-7,15,7,15);c.restore();
        }break;
      case 15: // Voice harmonics
        for(let j=-5;j<=5;j++){
          const h=(6-Math.abs(j))*6*(.68+.4*Math.sin(t*3+j));
          line(5,j%2?hue:hot,j*9,-h,j*9,h);
        }break;
      case 16: // Tracking satellite
        c.rotate(-.53);oval(0,0,49,17,0,hue,2);
        oval(48*Math.cos(t),17*Math.sin(t),6,6,0,hot);
        poly(hot,-8,-14,8,-14,8,14,-8,14);
        spokes(2,()=>{poly(hue,11,-10,32,-10,32,10,11,10);line(1,ink,21,-10,21,10);});break;
      case 17: // Censer lightning
        c.rotate(.14);line(6,hue,-27,-14,27,-14);line(6,hue,0,-39,0,39);
        line(3,hot,-37,41,-16,6,-29,7,12,-46,-6,-3,15,-9,4,12,36,-16);break;
      case 18: // Rose petals on a spiral
        c.rotate(t*.49);
        spokes(7,j=>{
          c.beginPath();c.moveTo(6,0);c.bezierCurveTo(a,12,a+23,-18,a,-13);
          c.quadraticCurveTo(a,-22,6,0);fill(j%3?hue:"#ffcee8");
        });spark(0,0,10);break;
    }
    c.restore();
  }
  function behind(c,g){
    if(quiet()||g.scene||g.end)return;
    for(const p of g.players){
      const {id,dir,attack:a,age:t}=p;
      if(hidden(p)||p.stun||!universal.includes(a)||a==="vanish"&&t>=5&&t<10)continue;
      const m=B.moves[a],defense=a==="focus"||a==="parry",rush=a==="rush";
      const dur=defense?1:rush?Math.min(1,t/7):Math.min(1,t/m[1]);
      const alpha=defense||rush?1:Math.min(1,Math.max(0,(m[1]-t)/4));
      if(!alpha)continue;
      const side=a==="vanish"&&t>9?1:-1;
      const x=p.x+dir*side*(defense?75:rush?102:53+dur*30);
      const y=470-p.y-(p.small?48:p.big?146:rush?80:116);
      const speed=g.clock*.19;
      const r=defense?43+8*Math.sin(speed):a==="meteor"?42+dur*20:rush?43:37;
      if(!defense&&a!=="vanish"&&t>=4){
        c.save();c.translate(p.x,y);c.scale(dir,1);
        c.globalAlpha=.72*alpha;
        for(let j=0;j<4;j++){
          const dy=(j-1.5)*22,h=profiles[id][5]*Math.sin(j*2.7+speed);
          const length=(rush?178:125)*dur+24+j*11;
          c.fillStyle=j===1?"#fffee6":colors[id];
          c.beginPath();c.moveTo(-12,dy*.66);
          c.quadraticCurveTo(-74,dy+h,-length,dy+h*1.6);
          c.quadraticCurveTo(-87,dy+h+9,-12,dy*.66);c.fill();
        }
        c.restore();
      }
      if(a!=="vanish"||t<5)motif(c,id,x,y-(defense?Math.sin(speed)*22:0),r,dur,speed,alpha*.92,dir);
    }
  }
  function front(c,g){
    if(quiet()||g.scene||g.end)return;
    for(const e of g.events){
      const age=g.tick-e.tick;
      if(age<0||age>=24)continue;
      const hit=e.kind==="hit";
      if(hit?e.blocked||!e.finish&&!universal.includes(e.attack):
         !["fade","returnStrike","reflect","surge","jet","pursuit","rebound","quick","chargeBeat"].includes(e.kind))continue;
      if(!profiles[e.actor]||hidden(g.players[e.owner]))continue;
      const big=e.kind==="surge"||e.attack==="meteor"||e.string==="LLLLHH";
      const duration=big?23:e.kind==="fade"?8:e.kind==="quick"||e.kind==="jet"?11:17;
      if(age>=duration)continue;
      const u=age/duration,open=1-(1-u)**3;
      const origin=e.kind==="fade"||e.kind==="returnStrike"||e.kind==="jet"||e.kind==="rebound";
      const [x,y]=hit?NightStage.point(g,e):[e.x,470-e.y-(origin?89:0)];
      const dir=e.direction||g.players[e.owner].dir;
      const r=big?55:hit?37:e.kind==="quick"?25:32;
      if(hit){
        // A fan of shards carries the fighter colour out of the flash.
        c.save();c.translate(x,y);c.scale(dir,1);
        c.globalAlpha=(1-u)**1.4;
        const arc=profiles[e.actor][5];
        for(let j=0;j<(big?11:6);j++){
          c.save();
          c.rotate(-1.3+(j*2.39+arc)%2.64);
          const s=(58+(j*47%92))*open*(big?1.32:1);
          c.fillStyle=j%3?colors[e.actor]:"#fffce3";
          c.beginPath();c.moveTo(s-17,0);c.lineTo(s,3);c.lineTo(s+37*(1-u),0);
          c.lineTo(s,-3);c.fill();c.restore();
        }
        c.restore();
      }
      // Throw the accent past the contact point so the striking limb reads
      // throughout hitstop. The exit and return of a vanish travel apart.
      const offset=hit?dir*(43+open*85):dir*(e.kind==="returnStrike"?-63:-30)*open;
      motif(c,e.actor,x+offset,y-(hit?open*38:0),r*(.58+open*.75),open,age*.22,(1-u*u)*.94,dir);
    }
  }
  return {pose,point,behind,front,profiles,colors};
})();
if(typeof module!=="undefined")module.exports=NightStyle;
