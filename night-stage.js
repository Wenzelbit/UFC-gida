// All effects are pure functions of the authoritative tick and visible events.
// A late spectator sees the same pose without replaying a local tween.
const NightStage=(()=>{
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const minimal=()=>motion.matches||document.body.classList.contains("minimal");
  const spark=p=>p.hp>0 && p.hp<=Balance.stats.sparkHP && !p.effects.hide && p.buff!=="ghost";
  const height=p=>p.big?323:p.horse?298:p.id===10?263:p.small?101:p.duck?154:239;
  const last=(g,type,d)=>g.events.findLast(e=>e.kind===type && g.tick-e.tick<d);
  function intro(c,g){
    if(g.number!==1||g.intro<=35||g.ids.includes(18)||NightLab.settings.classic)return false;
    const shift=minimal()?0:clamp((g.intro-78)/12)**2*180;
    c.save();c.imageSmoothingEnabled=true;
    c.fillStyle="#101827";c.fillRect(0,0,960,540);
    g.ids.forEach((id,i)=>{
      c.save();if(i){c.translate(960,0);c.scale(-1,1)}
      c.beginPath();c.moveTo(-2,0);c.lineTo(i?395:565,0);c.lineTo(i?565:395,540);c.lineTo(-2,540);c.clip();
      c.drawImage(heads[id],-5-shift,-15,576,576);
      const shade=c.createLinearGradient(0,308,0,500);shade.addColorStop(0,"#10182700");shade.addColorStop(1,"#070e1efc");
      c.fillStyle=shade;c.fillRect(0,308,560,232);c.restore();
      label(Fight.names[id],i?918+shift:42-shift,463,41,"#fff4e2",i?"right":"left");
      c.fillStyle=i?"#ff9251":"#57ddda";c.fillRect(i?918:42,478,i?-296:296,5);
    });
    streak(c,563,0,-169,540,7,"#ffb547");
    label("VS",480,307,94,"#ffca44");label(arenaNames[g.arena],480,510,17,"#f4f0e7");
    c.restore();return true;
  }
  // The skyline drifts with the lens. Project the paving back towards world
  // coordinates as it approaches the shoe line, with no hard horizontal seam.
  function paving(c,img,a,delta){
    const horizon=[434,377,411,383,420,408,424][a];
    const step=5,s=540/img.height;
    // Below the shoe line the parallax factor is constant. Batch that band.
    for(let y=horizon;y<470;y+=step){
      const d=clamp((y-horizon)/(470-horizon)),f=d*d*(3-2*d);
      const h=Math.min(step+1,470-y);
      c.drawImage(img,0,y/s,img.width,h/s,f*(delta-21),y,960+42*f,h);
    }
    c.drawImage(img,0,470/s,img.width,70/s,delta-21,470,1002,70);
  }
  // A zoom below one exposes the space outside the logical 960 x 540 stage.
  function wash(c,color){
    c.save();c.resetTransform();c.fillStyle=color;
    c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore();
  }
  function place(c,g,img){
    const quiet=minimal(),t=quiet?0:g.tick,a=g.arena,m=c.getTransform(),z=m.a*960/c.canvas.width;
    const plate=NightArt.images.get("place"+a);
    if(plate)img=plate;
    const pan=(-m.e/m.a+480/z-480)*.56,scale=.32+.68/z;
    c.save();c.imageSmoothingEnabled=true;
    // Keep the walkable surface under the actors. Let distant action drift
    // behind them with an independently clamped horizontal pan.
    const x=clamp(480*(1-scale)+pan,960-960*scale+m.e/-m.a+960/z-960,-m.e/m.a);
    const top=-m.f/m.a;
    if(z<1){
      const ratio=c.canvas.width/960;
      c.setTransform(ratio,0,0,ratio,0,0);
    }else{
      c.translate(x,clamp(425*(1-scale),top+540/z-540*scale,top));c.scale(scale,scale);
    }
    c.drawImage(img,0,0,960,540);
    if(plate&&!quiet)paving(c,img,a,clamp(-pan*.27,-21,21));
    const hit=minimal()?null:g.events.find(e=>e.kind==="hit"&&e.launch&&!e.rapid&&t-e.tick<36);
    const dt=hit?t-hit.tick:999;
    if(a===0&&!minimal()){
      for(const x of [93,867]){
        for(let j=0;j<9;j++){
          const f=((t*.005+j/9)%1),r=8+f*21;
          c.fillStyle="rgba(88,69,105,"+(.18*(1-f))+")";
          c.beginPath();c.ellipse(x+102*f,68-f*122,r,r*.65,0,0,Math.PI*2);c.fill();
        }
        for(let j=0;j<7;j++)streak(c,x-13+4*j,77,5,-11-(j*19+t*2)%17,4,j%2?"#ff7638":"#ffcf6a");
      }
    }
    if(a===4){
      c.font="16px Russo";c.textAlign="center";c.fillStyle="#e1fcff";
      c.fillText("НПО им. ЛАВОЧКИНА",630,133,192);
      const rx=205+((t*.13)%413),ry=398+Math.sin(t*.004)*3;
      c.fillStyle="#020e23";c.fillRect(rx-13,ry-8,26,6);
      for(const wheel of [-9,-3,3,9]){c.beginPath();c.arc(rx+wheel,ry-2,3.6,0,Math.PI*2);c.fill()}
      c.fillStyle="#8599ac";c.fillRect(rx-10,ry-12,16,6);c.fillRect(rx-5,ry-17,6,6);
      c.fillStyle="#bdedff";c.fillRect(rx+10,ry-7,4,2);
      for(const [x,y] of [[835,213],[472,72],[708,104]]){
        c.globalAlpha=.5+Math.sin(t*.045+x)*.43;
        c.fillStyle="#ff5c32";c.beginPath();c.arc(x,y,1.8,0,Math.PI*2);c.fill();
      }
      c.globalAlpha=1;
      if(!minimal())for(let j=0;j<4;j++){
        c.fillStyle="#a5daff26";c.globalAlpha=.5+.4*Math.sin(t*.02+j*.8);
        c.fillRect(557+j*38,215,22,10);
      }
      c.globalAlpha=1;
    }
    if(a===1&&!quiet){
      for(let j=0;j<68;j++){
        const x=(j*173+Math.sin(t*.012+j)*12+t*.22)%1000;
        const y=(j*47+t*(.64+.18*(j%4)))%465;
        c.fillStyle=j%3?"#ccedff9a":"#ffffffdc";
        c.beginPath();c.arc(x,y,.65+(j%3)*.51,0,Math.PI*2);c.fill();
      }
    }
    if(a===1&&hit?.launch&&dt>4){
      c.fillStyle="#eff7ffbc";
      for(let j=0;j<52;j++)c.fillRect(330+(j*83)%292,180+((dt-4)**2)*(.09+(j%4)*.03),2,3);
    }
    if(a===2){
      const train=(t*.98)%264;
      if(train<175){
        c.fillStyle="#b7fcff";
        for(let j=0;j<6&&train>=j*9;j++)c.fillRect(553+train-j*9,281-(train-j*9)*.22,6,2);
      }
      if(hit?.launch)for(let j=0;j<3;j++){
        c.save();c.translate(hit.x<480?92+j*29:870-j*28,294-87*Math.sin(dt*Math.PI/36)+j*9);
        c.rotate(dt*.11+j);c.fillStyle="#cee4f3";c.fillRect(-13,-6,26,12);c.restore();
      }
    }
    if(a===5&&hit){
      for(const [x,side] of [[325,-1],[627,1]]){
        c.save();c.translate(x,106);c.rotate(side*.34+Math.sin(dt*.4)*.5*(1-dt/36));
        for(const d of [1,-1]){
          c.fillStyle=d===1?"#4d693d":"#274c37";c.beginPath();c.moveTo(0,0);
          c.quadraticCurveTo(d*18,5,d*15,20);c.quadraticCurveTo(0,16,0,0);c.fill();
        }
        c.restore();c.fillStyle="#ffcc7855";c.fillRect(x+Math.sin(dt)*4,429,4,35);
      }
    }
    if(a===3&&!quiet){
      for(let j=0;j<13;j++){
        const x=((t*1.52+j*163)%1210)-110;
        streak(c,x,379+(j*29)%87+Math.sin(j+t*.034)*4,19+j,0,1.1,"#ffdf9975");
      }
    }
    if(a===6&&!quiet){
      for(let j=0;j<4;j++){
        const x=820-((t*.27+j*19)%560),y=162+Math.sin(t*.025+j)*6+j*4;
        const beat=4*Math.sin(j+t*.14);
        streak(c,x,y,-6,-beat,1.1,"#243c65");streak(c,x,y,6,-beat,1.1,"#243c65");
      }
    }
    c.restore();c.save();
    wash(c,g.scene?.kind==="dance"?"#100a32bf":a===4?"#16203426":a===6?"#171d450b":"#21102b30");
    if([0,2,5].includes(a)&&hit?.launch){
      c.globalAlpha=clamp(1-dt/36);c.strokeStyle="#ffe5c7";c.lineWidth=1.5;
      c.beginPath();c.ellipse(hit.x,471,21+dt*4,2+dt*.54,0,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  function camera(c,g){
    const t=g.tick,s=g.scene,quiet=minimal(),[a,b]=g.players;
    const secret=g.players.some(p=>p.effects.hide||p.buff==="ghost");
    const actors=secret?g.players.filter(p=>!p.effects.hide&&p.buff!=="ghost"):g.players;
    const bounds=actors.map(p=>{
      const reserveHead=p.big?32:p.horse?13:p.small?61:0;
      const head=Math.max(height(p)+reserveHead,p.attack==="upper"?268:0);
      const apex=Math.max(0,Math.min(7,p.dy/Balance.stats.gravity));
      // Do not jump the lens back in when an aerial dash clamps velocity.
      const dash=g.events.findLast(e=>e.kind==="airDash"&&e.actor===p.id&&e.owner===g.players.indexOf(p)&&g.tick-e.tick<7);
      const reserve=dash?.lead||0;
      // A homing chase steers every tick. Its first vertical impulse is
      // not a ballistic jump, which used to make the view pump at takeoff.
      const chase=!secret&&p.series?.route===p.attack&&p.attack==="rush";
      const foe=p===a?b:a;
      const bound=chase?Math.max(0,foe.y+Math.max(0,foe.dy)*3+40-p.y):
        p.dy*apex-Balance.stats.gravity*apex*(apex-1)/2;
      const extra=Math.max(reserve*NightFlow.ease(1-(t-(dash?.tick??t))/7),bound);
      const lead=clamp((p.y?p.dx:p.walk)*5,-52,52);
      const margin=p.big||p.horse?148:106;
      return [p.x-margin+Math.min(0,lead),p.x+margin+Math.max(0,lead),head+p.y+extra];
    });
    let left=Math.min(860,...bounds.map(b=>b[0])),right=Math.max(100,...bounds.map(b=>b[1]));
    left=Math.max(0,left);right=Math.min(960,right);
    let high=Math.max(250,...bounds.map(b=>b[2]));
    // Release the vertical headroom progressively through the dive.
    // Derive the previous apex from the strike, never from a cached frame.
    if(!quiet&&!secret&&!s&&!NightLab.settings.classic&&!NightLab.settings.bare){
      // Include the lifted torso at the apex of a paired throw, even when
      // the simulated feet have hardly left the ground yet.
      for(let i=0;i<2;i++){
        const grip=NightGrip.pair(g,i);
        if(!grip||!NightForms.profile(grip.p)&&!NightForms.profile(grip.q))continue;
        const {t,pull,release,h,q}=grip;
        const arc=NightFlow.ease(t/pull)*NightFlow.ease((release+6-t)/6);
        high=Math.max(high,250+arc*(h+.56*height(q)-250));
      }
      const dive=g.events.findLast(e=>e.kind==="hit"&&e.attack==="airCrash"&&!e.blocked&&g.clock-e.time<10);
      if(dive){
        const top=dive.y-Balance.moves.airCrash[5]+Math.max(height(a),height(b));
        high=Math.max(high,250+(top-250)*NightFlow.ease(1-(g.clock-dive.time)/10));
      }
    }
    const hit=last(g,"hit",10);
    const accent=hit&&!hit.rapid&&!hit.blocked&&hit.attack!=="puddle"?(1-(t-hit.tick)/10)**2:0;
    const slam=last(g,"ground",10)||last(g,"slam",10);
    const shock=quiet?0:clamp(Math.max(Effects.shake(),accent*(hit?.launch?4:1.4),
      slam?5*(1-(t-slam.tick)/10):0,g.players.some(spark)?.45:0),0,5);
    const drift=shock*Math.cos(t*2.7),vertical=slam?1:hit?.launch?.65:.27;
    const safe=!g.shots.length&&!g.cars.length;
    const pulse=last(g,"ultimate",16);
    const power=pulse&&safe&&!s?Math.sin((t-pulse.tick+1)*Math.PI/17):0;
    const drama=s?clamp(s.age/16)*clamp((s.duration-s.age)/26):0;
    const smash=last(g,"smash",21),clash=last(g,"clash",13);
    const close=smash ? .21*NightFlow.ease((t-smash.tick+1)/6)*NightFlow.ease(1-(t-smash.tick)/21) :
      clash ? .12*clamp(1-(t-clash.tick)/13) : 0;
    const lens=secret||quiet||NightLab.settings.classic||NightLab.settings.bare?
      {lead:0,zoom:0,dy:0}:NightLens.track(g);
    const aim=secret||quiet?1:1+.15*clamp((790-Math.abs(a.x-b.x))/615)+.27*drama+.045*power+close+lens.zoom;
    const cap=g.players.some(p=>p.effects.toast)?125:93;
    // Ease back while a live portrait occupies the top of the stage.
    // Hide and ghost never influence framing through their world position.
    let room=0;
    if(!s&&!quiet&&!secret&&!NightLab.settings.classic&&!NightLab.settings.bare){
      for(const i of [0,1]){
        const u=NightSignature.shot(g,i);
        if(!u||!NightArt.images.has("cut"+u.panel))continue;
        const end=NightShow.timing(g,i,u)[1];
        const f=clamp(Math.min((u.age+1)/9,(end+7-u.age)/13));
        room=Math.max(room,f*f*(3-2*f));
      }
    }
    const safeZoom=Math.max(.71,(g.teams?188:227)/high);
    const z=Math.min(aim+room*(safeZoom-aim),(472-cap)/high,960/(right-left));
    const mid=secret?480:(left+right)/2+lens.lead;
    const x=z<=1?clamp((1-z)*480-lens.lead*room,0,(1-z)*960):clamp(480-z*mid+drift*(1-vertical),Math.max(960-z*960,-left*z),Math.min(0,960-right*z));
    const floor=clamp(470+(z-1)*25+drift*vertical+lens.dy,cap+z*high,485);
    c.translate(x,floor-z*470);c.scale(z,z);
  }
  function streak(c,x,y,dx,dy,w,ink){
    const r=w/(Math.hypot(dx,dy)||1);
    c.fillStyle=ink;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx-r*dy,y+dy+r*dx);
    c.lineTo(x+dx+r*dy,y+dy-r*dx);c.fill();
  }
  function glow(c,g){
    c.shadowColor="#ffdc58";c.shadowBlur=minimal()?8:13+6*Math.cos(g.tick*.22);
  }
  function behind(c,g){
    if(NightLab.settings.bare)return;
    const t=g.tick,s=g.scene;
    c.save();
    const fast=s?.kind==="handshake"&&s.age>=95||s?.kind==="dance"&&s.age>209;
    if(!minimal()&&(fast||last(g,"ultimate",21)||last(g,"pursuit",10))){
      wash(c,"#10072f52");
    }
    if(!minimal() && g.fx?.heavy && t-g.fx.tick<12){
      c.globalAlpha=clamp(1-(t-g.fx.tick)/12);wash(c,"#170e309e");c.globalAlpha=1;
    }
    g.players.forEach(p=>{
      if(p.effects.hide||p.buff==="ghost")return;
      c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
      const h=height(p);
      if(!minimal() && (p.dashLeft||p.chase||p.fly||p.attack==="dash")){
        const d=p.dashLeft?p.dashDir*p.dir:p.fly?p.flyDir*p.dir:1;
        for(let j=0;j<7;j++){
          streak(c,d*(29-(j*41+t*28)%109),-10-(j*71)%178,-d*(57+j*83%122),p.chase?119:0,j%3+.45,j%3?"#d8ffffbd":"#518cff7c");
        }
      }
      if(spark(p)){
        const pulse=minimal()?0:Math.cos(t*.22);
        const grad=c.createRadialGradient(0,-h*.47,12,0,-h*.47,h*.62);
        grad.addColorStop(0,"#ffffae");grad.addColorStop(.52,"#ff833b8c");grad.addColorStop(1,"#ff720000");
        c.fillStyle=grad;c.fillRect(-h*.63,-h*1.1,h*1.26,h*1.25);
        if(!minimal())for(let j=0;j<32;j++){
          const side=j%2?1:-1,y=(t*3+j*97)%h;
          const x=side*(45+41*Math.sin(y/h*Math.PI)+9*Math.sin(j+t*.13)+pulse*6)*Math.min(1,h/210);
          streak(c,x,-y,side*(3+6*Math.sin(t*.46+j)),-9-(11*j)%48,1+j%3,j%3?"#ffe163":"#fff7cc");
        }
      }
      c.restore();
    });
    for(const e of g.events){
      const dt=t-e.tick;
      if(dt>19||!["quick","ground","brakeStep","wall","slam","pursuit","land","airDash"].includes(e.kind))continue;
      if(minimal()||g.players[e.owner].buff==="ghost")continue;
      c.save();c.translate(e.x,468-(["wall","airDash"].includes(e.kind)?e.y:0));c.globalAlpha=.74*(1-dt/20);
      for(let j=0;j<13;j++){
        const side=j%2?1:-1,r=3+(j*23%9)+dt*.57;
        const x=side*(8+j*4+dt*(1+j%4)),y=-dt*(2+j%3)*.65;
        if(g.arena===0 || g.arena===1 || g.arena===3){
          const hh=Math.max(0,dt*(1.9+j%4)-.27*dt*dt);
          if(g.arena===3){
            c.fillStyle="#e1a061a0";c.beginPath();c.ellipse(x*.85,2-hh*.35,r*1.6,r*.72,0,0,Math.PI*2);c.fill();
          }else if(g.arena===0){
            if(hh>0)streak(c,x,-hh,side*5,dt*.63-5,1.8,"#a6d8ff");
          }else{
            if(j<5)c.fillStyle="#12205077",c.fillRect(-18-dt,0,36+dt*2,2);
            if(hh>0){c.fillStyle=j%3?"#c3d6e8":"#fff";c.fillRect(x,-hh,2+j%4,3+j%3);}
          }
          continue;
        }
        if(g.arena===4){
          const h=dt*(2.5+j%5)-.33*dt*dt;
          if(h>=0){
            c.fillStyle=j%2?"#838cac":"#ccd9ff";c.fillRect(x,-h,2+j%5,2+j%3);
            streak(c,x,-h,side*7,-2,1.3,"#f6fcff");
          }
          continue;
        }
        c.fillStyle=j%3?"#c5bfdb":"#fff7e2";c.beginPath();c.ellipse(x,y,r*1.5,r,side*.4,0,Math.PI*2);c.fill();
        streak(c,x,y,x*.6,y*.5,2,"#f8f2d5");
      }
      c.restore();
    }
    c.restore();
  }
  // Ink and sparks follow the visible surface. Hit tests keep their original world coordinates.
  function point(g,e){
    const actor=g.players[e.owner],d=e.direction??actor.dir;
    const impact=NightArt.point(g,e)||NightStyle.point(g,e);
    if(impact&&!g.players[1-e.owner].small)return impact;
    if(["meteor","overhead","relay"].includes(e.attack))return [e.x-d*18,470-e.y+12];
    if(e.attack==="rush")return [e.x-d*30,470-e.y-36];
    let x=e.contactX??e.x-d*36,y=470-e.y;
    if(!e.blocked&&[5,8].includes(actor.id)&&!actor.horse&&!actor.effects.demon){
      if(e.attack==="jab"){x+=d*27;y-=6;}
      if(e.attack==="kick")x+=d*31;
      if(e.attack==="body"){x+=d*24;y+=26;}
    }
    if(!e.blocked && e.attack==="fold")x+=d*34;
    if(!e.blocked && actor.id===7 && e.attack==="jab")x+=d*23;
    if(actor.small&&["kick","low","sweep","jab","body","upper","throw"].includes(e.attack)){
      const h=Balance.moves[e.attack][5];
      y+=h*.54;
      x-=d*6;
    }
    if(e.attack==="upper"&&!e.blocked)y-=actor.small?10:29;
    if(e.attack==="airMedium")y-=26;
    if(e.attack==="airLight")y-=16;
    if(e.attack==="spike"&&e.force?.[1]<0)y+=29;
    if(g.players[1-e.owner].small && (Fight.kicks.includes(e.attack)||["jab","body"].includes(e.attack)))y=470-Math.min(e.y,64);
    return [x,y];
  }
  function impact(c,g){
    const view=c.getTransform(),a=-view.e/view.a,b=a+c.canvas.width/view.a;
    const left=Math.min(a,b),right=Math.max(a,b);
    for(const obj of [...g.shots,...g.cars]){
      if(obj.hit||obj.kind==="puddle"||obj.x>=left&&obj.x<=right)continue;
      const d=obj.x<left?-1:1;
      if(!obj.back&&!obj.wait&&obj.v*d>0)continue;
      const x=d<0?left+10:right-10;
      streak(c,x,340,-d*23,0,14,"#14102c");
      streak(c,x,340,-d*18,0,9,"#ffca4c");
    }
    if(minimal())return;
    const e=g.events.findLast(e=>e.kind==="hit" && !e.blocked && e.launch && g.tick-e.tick<10);
    if(!e)return;
    const dt=g.tick-e.tick;
    c.save();c.translate(...point(g,e));
    c.scale(e.direction,1);
    c.rotate(e.attack==="upper"?-1.2:e.attack==="spike"&&e.force[1]<0?1.12:-.15);
    if(!dt && (e.attack==="spike"||e.attack==="slam"||g.end)){
      c.globalCompositeOperation="screen";
      for(let j=0;j<9;j++)streak(c,-180+j*35,j*12-55,230-j*4,-12,4+j%4,"#fff9c28f");
    }
    c.globalAlpha=1-dt/10;
    for(let i=0;i<14;i++){
      const a=i%6===0?2.8+i:i*2.4%2.1-1,r=i*89%88+25+dt*9;
      streak(c,r*Math.cos(a),r*Math.sin(a)+dt*dt*.3,-Math.cos(a)*r*.4,-Math.sin(a)*r*.4,i%3+1,["#fff","#ffce51","#94eeff"][i%3]);
    }
    c.restore();
  }
  function cinema(c,g){
    const s=g.scene;
    if(minimal()||NightLab.settings.bare||NightShow.cinema(c,g)||NightForce.cinema(c,g))return;
    const u=last(g,"ultimate",19);
    if(!s&&u&&!g.end&&!g.shots.length&&!g.cars.length&&!g.players[u.owner].effects.hide){
      const dt=g.tick-u.tick,d=u.owner?1:-1;
      const h=clamp(Math.min((dt+1)/4,(19-dt)/4))*76;
      c.save();c.translate(480+d*240,157);c.scale(.74,.59);if(d>0)c.scale(-1,1);
      c.beginPath();c.moveTo(-256,-h+31);c.lineTo(252,-h-33);c.lineTo(152,h-33);c.lineTo(-256,h+31);c.closePath();
      c.strokeStyle="#ffbe57";c.lineWidth=7;c.stroke();c.clip();c.imageSmoothingEnabled=true;
      c.drawImage(heads[g.ids[u.owner]],-253-Math.max(0,dt-5),-220,523,523);c.restore();
    }
    if(!s||s.kind!=="handshake")return;
    const t=s.age,img=NightArt.images.get("scene8");
    const other=g.players[1-s.owner];
    const n=t>=9&&t<28?0:t>=29&&t<46?1:t>=64&&t<76?2:t>=80&&t<94?3:-1;
    if(n===-1||!img||((n===1||n===2)&&(other.id!==5||other.effects.demon))||g.arena!==4)return;
    const k=t-[9,29,64,80][n],zoom=1.03+Math.max(0,k-4)*.009;
    c.save();c.fillStyle="#060217bf";c.fillRect(0,0,960,540);
    if((n<2?s.dir<0:s.dir>0)){c.translate(960,0);c.scale(-1,1)}
    c.beginPath();c.moveTo(-2,166);c.lineTo(962,82);c.lineTo(962,375);c.lineTo(-2,457);c.closePath();
    c.strokeStyle="#160a27";c.lineWidth=15;c.stroke();c.strokeStyle="#ffc454";c.lineWidth=6;c.stroke();c.clip();
    const w=img.width/2,h=img.height/2;c.translate(480,270);c.scale(zoom,zoom);
    c.drawImage(img,(n%2)*w+3,Math.floor(n/2)*h+3,w-6,h-6,-480,n===0?-216:-270,960,540);
    c.restore();
  }
  function assist(c,g,u,dt,i){
    if(minimal()||NightLab.settings.bare)return;
    const id=u.id,reach=NightShift.assists[id][2],h=NightShift.assists[id][3];
    const distance=Math.min(reach,Math.max(0,(g.players[1-i].x-u.x)*u.dir));
    c.save();c.globalAlpha*=1-dt/10;c.lineCap="round";
    if(id===17){
      c.translate((g.players[i].x-u.x)*u.dir/.86-24,-152);
      for(let j=0;j<6;j++){
        const x=54*Math.cos(j*2.4),y=(j*31)%82-dt*6;
        streak(c,x-6,y,12,0,3,"#98ffba");streak(c,x,y-6,0,12,3,"#98ffba");
      }
    }else if(id===16){
      const x=((u.target-u.x)*u.dir-20)/.86;
      streak(c,x-60,-590,60,578,22,"#ff9047a8");streak(c,x-60,-590,60,578,7,"#ffeb99");
    }else if([10,11,15,18].includes(id)){
      c.strokeStyle=id===11?"#75ecff":"#ffdd9c";c.lineWidth=3;
      for(let j=0;j<3;j++){
        c.beginPath();c.ellipse(58+j*26+dt*9,-h-12,13+j*3,26+j*11,0,-1.3,1.3);c.stroke();
      }
    }else if([1,2,3,6,7,13].includes(id)){
      const end=Math.max(125,(distance-15)/.86);
      for(let j=0;j<3;j++){
        c.strokeStyle=(id===2?["#2b1d22","#874832","#ffba53"]:["#97deff69","#a9f6ff","#fff"])[j];
        c.lineWidth=[12,7,2][j];
        c.beginPath();c.moveTo(74,id===2?-173:-h-12);
        c.quadraticCurveTo(end*.7,-h-(id===13?-55:id===6?28:40),end,-h-11);c.stroke();
      }
    }
    c.restore();
  }
  return {camera,wash,behind,point,impact,cinema,spark,glow,intro,place,minimal,assist};
})();
