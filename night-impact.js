// Hand-built effects in arena coordinates. Motions are functions of event age,
// so rollback, slow motion and a replay seek don't need a particle simulator.
const NightImpact=(()=>{
  const tau=Math.PI*2;
  const cap=x=>Math.min(1,Math.max(0,x));
  const off=()=>NightStage.minimal()||NightLab.settings.classic||NightLab.settings.bare;
  const pal=[
    ["#345579","#82b8dc","#e0ffff"],["#6676ae","#b5daf2","#ffffff"],
    ["#513554","#b48294","#ffe6cd"],["#844237","#db8957","#ffe1a3"],
    ["#42466f","#909dc7","#e0f6ff"],["#6b4449","#d99571","#fff0ca"],
    ["#56496b","#b29eb0","#fff2d6"]
  ];
  const fill=(c,path,color)=>{c.fillStyle=color;c.fill(path);};
  function shard(path,x,y,dx,dy,w){
    const len=Math.max(1,Math.hypot(dx,dy)),u=dy*w/len,v=-dx*w/len;
    path.moveTo(x,y);path.lineTo(x+.31*dx+u,y+.31*dy+v);
    path.lineTo(x+dx,y+dy);path.lineTo(x+.16*dx-u*.48,y+.16*dy-v*.48);
    path.closePath();
  }
  // Each exposure is a separate contour. Batch equally coloured fragments.
  function layer(count,build){
    const bank=[];
    return (c,age,inks)=>{
      const k=Math.min(count-1,Math.max(0,age|0));
      let paths=bank[k];
      if(!paths){
        paths=Array.from(inks,()=>new Path2D());
        build(paths,k,count);bank[k]=paths;
      }
      for(let j=0;j<inks.length;j++)fill(c,paths[j],inks[j]);
    };
  }
  const plumes=layer(14,([shadow,body,edge],n,count)=>{
    const u=n/count;
    for(let j=0;j<5;j++){
      const v=cap((u-j*.045)*1.45);
      const x=3+j*13+v*(60+j*13),y=1-v*(18+j*6)-7*Math.sin(j+v*5);
      const r=(8+j*4.2)*(1+v*.45)*Math.sin(Math.PI*(.1+v*.88));
      if(r<1)continue;
      shadow.moveTo(x-2.7*r,y+r*.88);
      shadow.bezierCurveTo(x-r*.55,y+r*.28,x-r*1.6,y-r*.71,x-r*.20,y-r*.52);
      shadow.bezierCurveTo(x+r*.36,y-r*1.7,x+r*1.45,y-r*.67,x+r,y);
      shadow.quadraticCurveTo(x+r*1.3,y+r,x-2.7*r,y+r*.88);
      body.moveTo(x-r*2,y+r*.68);
      body.bezierCurveTo(x-r*.23,y+r*.32,x-r*1.42,y-r*.72,x-r*.08,y-r*.54);
      body.bezierCurveTo(x+r*.34,y-1.42*r,x+r*1.39,y-r*.68,x+.84*r,y);
      body.quadraticCurveTo(x+r*.78,y+.45*r,x-2*r,y+.68*r);
      edge.moveTo(x-r*.08,y-r*.54);
      edge.quadraticCurveTo(x+r*.76,y-1.55*r,x+.94*r,y-r*.18);
      edge.quadraticCurveTo(x+r*.54,y-r,x-r*.08,y-r*.54);
      shard(edge,x-r*.8,y-r*.13,-r*1.1,r*.52,r*.083);
    }
    for(let j=0;j<8;j++){
      const v=cap((u-.027*j)*1.32);
      const dy=-v*(1-v)*(101+41*(j%3)),x=44+v*(128+j*17);
      shard(j%2?edge:shadow,x,dy,3+j*1.3,(v-.5)*12,2+j%3);
    }
  });
  const fracture=layer(9,([depth,surface,glint],n)=>{
    const growth=1-(1-(n+1)/9)**3;
    for(let j=0;j<15;j++){
      const theta=.19+j*tau/15,co=Math.cos(theta),si=Math.sin(theta);
      const size=21+13*(j%4),r=(size+74+(j*57)%91)*growth;
      const x=co*size,y=si*size;
      const bend=.16*(j%2?-1:1);
      const mx=co*r*.64+si*r*bend,my=si*r*.64-co*r*bend;
      depth.moveTo(x,y);depth.lineTo(mx,my);depth.lineTo(co*r,si*r);
      depth.lineTo(mx+si*4,my-co*4);depth.lineTo(x+si*11,y-co*11);depth.closePath();
      shard(surface,mx,my,co*r*.16+si*27,si*r*.16-co*27,2);
      shard(glint,x,y+4,mx-x,my-y,1.9);
      if(j%2)shard(depth,mx,my,(co+si)*48,(si-co)*48,2);
    }
  });
  const cinders=layer(17,([yellow,white,red],n)=>{
    const u=n/17;
    for(let j=0;j<22;j++){
      const th=j*2.4+.2,co=Math.cos(th),si=Math.sin(th);
      const r=(32+j*31%114)*(.26+1.68*u-.64*u*u);
      const y=si*r*.81+n*n*.19-12*u;
      const path=j%4===0?red:j%2?white:yellow;
      shard(path,co*r,y,-co*(12+j%4*10)*(1-u),-si*17*(1-u)-n*.27,1+j%3);
    }
  });
  // Broken tongues of flame trail the local +X axis. The projectile, a
  // meteor wind-up and falling finishers share this looping ink animation.
  const tongues=layer(12,([outline,orange,gold,core],n)=>{
    const t=tau*n/12;
    for(let j=0;j<7;j++){
      const y=(j-3)*7,k=1-Math.abs(j-3)*.125;
      const len=(124+33*Math.sin(j*2.35+t)+19*Math.sin(t*2+j))*k;
      const lift=14*Math.cos(t+j*2.48)+y*.5;
      for(let i=0;i<4;i++){
        const w=(16-i*3.3)*k,l=len*(1-i*.205),path=[outline,orange,gold,core][i];
        path.moveTo(6,y-w);
        path.bezierCurveTo(-l*.3,y-w*2,-l*.5,y+lift*.9-w,-l*.59,y+lift-w*.53);
        path.lineTo(-l*.52,y+lift-w*.05);
        path.quadraticCurveTo(-l*.73,y+lift-w*.72,-l,y+lift*1.33);
        path.bezierCurveTo(-l*.61,y+lift+w,-l*.48,y+lift-w*.16,-l*.30,y+w);
        path.quadraticCurveTo(0,y+w*1.53,6,y-w);
      }
    }
    for(let j=0;j<12;j++){
      const u=(n+j*7)%12/12;
      shard(j%2?orange:gold,-55-115*u,(j%2?-1:1)*(18+31*u+j%3*4),-12-15*u,Math.cos(j+t)*7,2.6*(1-u));
    }
  });
  const heat=["#aa2635","#ff5514","#ffb614","#ffffbe"];
  const blue=["#192880","#1465e5","#42e6ff","#eaffff"];
  function fire(c,g,s){
    if(off()||s.kind!=="fire"||s.egg||s.skill==="shock"||s.delay)return false;
    const cold=s.skill==="drain",age=g.tick-s.born;
    c.save();c.translate(s.x,470-s.y);c.scale(Math.sign(s.v)||1,1);
    const scale=.54+.055*Math.sin(age*.74);
    c.scale(scale,scale);
    // Separate the white core from the stage with a warm falloff and
    // broken, fast streamers. The projectile centre remains at s.x, s.y.
    const halo=c.createRadialGradient(0,0,9,0,0,89);
    halo.addColorStop(0,cold?"#b0efff":"#fffa8a");
    halo.addColorStop(.38,cold?"#309affb8":"#ff6315b8");
    halo.addColorStop(1,cold?"#316cff00":"#ff4c0000");
    c.fillStyle=halo;c.fillRect(-90,-90,180,180);
    c.save();c.scale(1.48,1.08);tongues(c,age%12,cold?blue:heat);c.restore();
    for(let n=0;n<3;n++){
      const u=(age*2+n*5)%14/14;
      c.beginPath();c.ellipse(-u*155,0,8+u*26,36+u*19,0,-1.2,1.2);
      c.strokeStyle=cold?"#a8feff":"#fff7ab";c.lineWidth=(1-u)*3;c.stroke();
    }
    c.beginPath();c.arc(0,0,33,0,tau);c.fillStyle=cold?"#53ecff":"#ff8b19";c.fill();
    c.beginPath();c.arc(3,0,28,0,tau);c.fillStyle="#ffffdc";c.fill();
    c.restore();return true;
  }
  function dust(c,x,side,u,k,colors){
    if(u<0||u>=1)return;
    c.save();c.translate(x,469);c.scale(side*k,k);
    c.globalAlpha*=.85*(1-u*u)*cap((u+.05)*7);
    plumes(c,u*14,colors);
    c.restore();
  }
  function behind(c,g){
    if(off()||g.scene||g.end)return;
    const colors=pal[g.arena]||pal[4];
    for(const p of g.players){
      if(p.effects.hide||p.buff==="ghost"||!p.hp)continue;
      const run=p.approach;
      if(run&&!p.y&&!p.stun){
        // Two contacts per cycle. Keep the last puff through a brake or
        // running attack. The renderer can reconstruct both feet after a seek.
        const step=p.horse?86:p.small?43:NightMotion.strideLength(p)*.5;
        const age=g.clock-run.at,rem=run.distance%step;
        const k=p.horse?.79:p.small?.30:p.big?.81:.59;
        const x=p.x-run.dir*(34+rem);
        const u=rem/step+age/11;
        dust(c,x,-run.dir,u*.74,k,colors);
        if(run.distance>=step)dust(c,x-run.dir*step,-run.dir,(u+1)*.74,k,colors);
      }
      const jump=p.takeoff;
      if(jump&&!jump.y&&!jump.struck&&g.clock-jump.at<15){
        const u=(g.clock-jump.at)/15;
        dust(c,jump.x,1,u,.39,colors);dust(c,jump.x,-1,u,.44,colors);
      }
      const a=p.attack,d=p.age-(Balance.moves[a]?.[1]||0);
      if(!p.stun&&((a==="meteor"&&d>=-11&&d<7)||(a==="airCrash"&&d>=-3&&d<9))){
        const down=a==="airCrash";
        c.save();c.translate(p.x,470-p.y-(p.small?54:p.big?146:101));c.scale(p.dir,1);
        c.rotate(down?1.27:-.09);
        const scale=p.small?.56:p.big?1.32:1;
        c.scale(scale,scale);
        c.globalAlpha=.89*cap((d+(down?4:12))/4)*cap(((down?9:7)-d)/5);
        tongues(c,g.clock%12,down?blue:heat);
        c.restore();
      }
    }
    for(const e of g.events){
      const t=g.tick-e.tick,k=e.kind;
      if(t<0||t>=39||g.players[e.owner]?.buff==="ghost")continue;
      if(k==="quick"||k==="brakeStep"||k==="jet"&&e.y<25){
        dust(c,e.x,-(e.direction||1),t/21,.69,colors);continue;
      }
      const slam=k==="hit"&&e.attack==="groundSmash"&&!e.blocked;
      const crash=k==="ground"||slam;
      if(!crash&&k!=="land")continue;
      const x=slam?e.contactX:e.x;
      if(crash){
        c.save();c.translate(x,471);c.scale(slam?1:.84,.24);
        c.globalAlpha=.93*cap((38-t)/13);
        fracture(c,t,["#1b1429","#3a2648",t<8?"#fff0bb":"#e6d4ba"]);
        c.restore();
        if(t<14){
          c.save();c.translate(x,469);c.globalAlpha=.92*(1-t/14);
          c.scale(1,.46);cinders(c,t,["#ffac29","#fffdd3","#ff5e22"]);c.restore();
        }
      }
      const u=t/(crash?32:17),scale=slam?1.62:crash?1.23:.53;
      dust(c,x,1,u,scale,colors);dust(c,x,-1,u,scale*.93,colors);
    }
  }
  const fireSparks=["#ffb321","#fffacf","#fa4725"],iceSparks=["#63caff","#efffff","#5574ff"];
  const heavy=new Set(["meteor","upper","sweep","airCrash","groundSmash","spike","relay","fire"]);
  function front(c,g){
    if(off()||g.scene)return;
    // The existing flash owns the first two ticks. Trails peel off it
    // and slow down with age. Rapid multi-lane fire stays a single effect.
    for(const e of g.events){
      if(e.kind!=="hit"||e.rapid||e.attack==="puddle"||e.attack==="milk")continue;
      const t=g.tick-e.tick,big=!e.blocked&&(e.launch||heavy.has(e.attack)||e.counter);
      const duration=big?17:10;
      if(t<1||t>=duration)continue;
      const u=t/duration;
      c.save();c.translate(...NightStage.point(g,e));c.scale(e.direction||1,1);
      const angle=Math.atan2(-(e.force?.[1]||0),Math.max(3,Math.abs(e.force?.[0]||0)));
      c.rotate(angle*.58);
      c.globalAlpha=(1-u)**1.3*(big?.98:.81);
      const size=big?1:e.blocked?.61:.52;
      c.scale(size,size);
      cinders(c,u*17,e.blocked?iceSparks:fireSparks);
      if(!e.blocked&&e.attack==="fire"&&u<.72){
        c.rotate(1.48);c.scale(.65,.94);
        tongues(c,t%12,e.actor===2?blue:heat);
      }
      c.restore();
    }
  }
  return {behind,front,fire};
})();
