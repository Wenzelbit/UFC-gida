// The combat layer and the illustrated strips share the same action clock.
// World-space strokes never feed back into positions, aim, damage or timers.
const NightShow=(()=>{
  const {palette,special,shot}=NightSignature;
  const off=()=>NightLab.settings.bare||NightLab.settings.classic||NightStage.minimal();
  const cap=n=>Math.max(0,Math.min(1,n));
  const tau=Math.PI*2;
  const rim=(c,x,y,w,h,ink,line=2,r=0)=>{
    c.beginPath();c.ellipse(x,y,Math.max(1,w),Math.max(1,h),r,0,tau);
    c.strokeStyle=ink;c.lineWidth=line;c.stroke();
  };
  function blade(c,x,y,u,v,w,col){
    const l=Math.max(1,Math.hypot(u,v)),a=v*w/l,b=-u*w/l;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+.34*u+a,y+.34*v+b);
    c.lineTo(x+u,y+v);c.lineTo(x+.24*u-a*.44,y+.24*v-b*.44);c.closePath();
    c.fillStyle=col;c.fill();
  }
  function flash(c,x,y,s,ink){
    blade(c,x-s,y,2*s,0,s*.14,ink);
    blade(c,x,y-s*1.6,0,s*3.2,s*.2,"#fffde6");
  }
  function slash(c,x,y,r,start,len,ink,w=5,ratio=1){
    c.save();c.translate(x,y);c.scale(1,ratio);
    c.beginPath();c.arc(0,0,r,start,start+len);
    c.arc(0,0,Math.max(1,r-w),start+len,start,true);
    c.closePath();c.fillStyle=ink;c.fill();c.restore();
  }
  function steam(c,x,y,t,ink){
    for(let n=0;n<6;n++){
      const u=(t*4+29*n)%88;
      c.save();c.globalAlpha*=.82*(1-u/95);
      c.fillStyle=n%2?"#fff8d8":ink;
      c.beginPath();c.arc(x+19*Math.sin(u*.053+n),y-u,3+u*.16,0,tau);c.fill();
      c.restore();
    }
  }
  // Acquire on release. Retreating players and characters in a second form
  // keep their own silhouettes even while the last particles are in flight.
  function release(c,p,t,id){
    const ink=palette[id],bright="#fffde1",a=Math.max(0,t),f=cap((t+9)/9);
    c.save();c.globalAlpha*=cap((15-t)/10)*f;
    if(id===0||id===16){
      const x=id===16?67:82,y=id===16?-219:-126;
      for(let j=0;j<3;j++){
        const r=22+(j*13+a*3)%48;
        slash(c,x,y,r,t*.12+j*2,1.58,j===1?bright:ink,3);
      }
      flash(c,x,y,10+f*10,ink);
    }else if(id===1){
      for(let j=0;j<10;j++)blade(c,60,-155+j*7,110+7*t,(j-4)*1.3,1.3,j%3?ink:bright);
    }else if(id===2){
      for(let j=0;j<11;j++){
        const x=75+(j*17-6*t+216)%172;
        blade(c,x,-127+Math.sin(j*3.7)*44,-15-x*.19,5*Math.cos(j),3,j%2?"#fa356b":bright);
      }
    }else if([3,6,7,12,13].includes(id)){
      const radius=18+f*17+a*2.7;
      const x=81+a*4.6;
      for(let j=0;j<3;j++){
        if(id===13)slash(c,99,-133,radius+j*15,-2.1+t*.15,3.8,j===1?bright:ink,4);
        else rim(c,x-j*15,-119,radius*.33,radius+j*8,j===1?bright:ink,j===1?2:4,id===6?-.43:.08);
      }
    }else if(id===4){
      for(let j=0;j<6;j++){
        const v=j*2.4+t*.12;
        flash(c,70+Math.cos(v)*54,-148+Math.sin(v)*36,5+j,j%2?ink:"#ffdd52");
      }
    }else if(id===5){
      if(t>=-3){
        c.beginPath();c.moveTo(81,-93);c.quadraticCurveTo(120,-78,124,-5);
        c.strokeStyle="#caffff";c.lineWidth=3;c.stroke();
        for(let j=0;j<9;j++){
          const u=(j*31+8*a)%77;
          blade(c,115+Math.sin(j*2)*u*.6,-4-u*.22,4,9,2,j%2?"#99e3ff":"#fff");
        }
      }
    }else if(id===8||id===14){
      flash(c,115+5*a,id===8?-122:-116,11+Math.max(0,16-a*3),ink);
    }else if(id===9){
      for(let j=0;j<10;j++){
        const v=t*.09+j*2.4;
        blade(c,70+Math.cos(v)*42,-123+Math.sin(v)*32,10*Math.cos(v),17*Math.sin(v),4,j%2?ink:bright);
      }
    }else if(id===10){
      for(let j=0;j<4;j++)slash(c,32,-185,42+j*23+a*6,-.54,1.14,j===2?bright:ink,4);
    }else if(id===11){
      for(let j=0;j<12;j++){
        c.fillStyle=j%2?"#7af5ff":"#ff42ba";
        c.fillRect(73+(13*j+a*12)%126,-96-17*j%91,7+j*3,2+j%3);
      }
    }else if(id===15){
      for(let j=0;j<19;j++)blade(c,(j*37)%120-60,-59+6*Math.sin(j),1,-30-(j%5)*41,1+j%4,j%3?ink:bright);
    }else if(id===17)steam(c,44,-143,t+12,"#ffdf95");
    else if(id===18){
      for(let j=0;j<15;j++){
        const x=(19*j+a*9)%220,y=Math.sin(j*1.78)*x*.32;
        flash(c,69+x,-134+y,4+j%5,j%3?ink:"#ffd573");
      }
    }
    c.restore();
  }
  // Paint from the point of contact. The ring must stay on the ground
  // if the fighter takes a step or cancels directly into another action.
  function landingInk(c,g){
    for(const e of g.events){
      const t=g.tick-e.tick;
      if(e.kind!=="hit"||e.attack!=="groundSmash"||e.blocked||t>=29)continue;
      const u=t/29,id=e.actor,ink=palette[id],white="#fff8d8";
      const r=46+205*u*(2-u);
      c.save();c.translate(e.contactX,469);c.scale(e.direction,1);
      const alpha=cap(t/4)*cap((29-t)/14);
      c.globalAlpha=alpha;
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        // Fractured paving arcs out and falls back. Each shard has its
        // own hang time and spin, computed without particle history.
        for(let j=0;j<7;j++){
          const v=(t-2)/(12+j*2);
          if(v<0||v>=1)continue;
          const x=28+v*(83+(id+j*37)%120),y=-v*(1-v)*(133+j*36);
          c.save();c.translate(x,y);c.rotate(j+t*(j%2?-.23:.27));
          const size=(j%3+2)*(id===10||id===14?2.3:1.55)*(1-v*.42);
          blade(c,-size,-size,2*size,1.5*size,size,"#170e2f");
          blade(c,-size,-size,2*size,1.2*size,size*.37,j%2?ink:white);
          c.restore();
        }
        // Two short, travelling curls of dust leave the centre legible.
        c.globalAlpha=alpha*.63;
        for(let j=0;j<3;j++){
          const x=r*(.67+j*.17),w=16+(t+j*3)*.74;
          slash(c,x,-w*.49,w,3.55+j*.25,1.98,white,4,.63);
          blade(c,x,-2,-w*2,-w*.36,4,ink);
        }
        c.restore();
      }
      // Shape and rhythm come from each fighter's technique, not the arena.
      if(id===1){
        // Watch dial, hands spinning forward.
        for(let j=0;j<12;j++){
          const a=j*tau/12;
          blade(c,r*.61*Math.cos(a),-72+r*.32*Math.sin(a),18*Math.cos(a),12*Math.sin(a),3,ink);
        }
        blade(c,0,-72,r*.62*Math.cos(u*6),r*.36*Math.sin(u*6),3,white);
      }else if(id===6||id===11){
        // Capoeira syncopation and the dancer's twin equalizer.
        for(const s of [-1,1])for(let n=0;n<6;n++){
          const x=s*(76+18*n+t*3),y=-22-65*Math.abs(Math.sin(.29*t+n*.71));
          if(id===11){
            c.fillStyle=n%2?ink:"#7bf9ff";c.fillRect(x,y,5,-y-6);
          }else if(n%2){
            c.beginPath();c.ellipse(x,y,8,5,-.4,0,tau);c.fillStyle=ink;c.fill();
            c.fillRect(x+5,y-23,3,22);blade(c,x+6,y-23,14,9,4,white);
          }
        }
      }else if(id===5||id===8||id===18){
        // Slash of water, tilted lasso, perfume stream.
        for(let j=0;j<3;j++){
          c.save();c.rotate(id===8?-.28:id===5?.08:-.1);
          slash(c,0,-j*17,r*.98+j*7,2.7+j*.53+u,2.3,j===1?white:id===5?"#6ee7ff":ink,7-j,id===8?.42:.23);
          if(id===18)flash(c,Math.sin(j*4+u)*r,-39-j*24,9,white);
          c.restore();
        }
      }else if(id===3||id===9||id===13){
        for(let j=0;j<7;j++){
          const a=-2.94+j*.444,dx=Math.cos(a),dy=Math.sin(a);
          blade(c,dx*r*.46,dy*r*.38,dx*r*.66,dy*r*.53,id===9?10:4,ink);
          blade(c,dx*r*.46,dy*r*.38,dx*r*.56,dy*r*.43,2,white);
        }
      }else if(id===10||id===14||id===7){
        for(let j=0;j<3;j++)rim(c,0,-7-j*10,r-j*21,r*.145-j*3,j===1?white:ink,6-j);
      }else if(id===0||id===16){
        for(let j=0;j<4;j++)slash(c,0,-53,r*.72,t*.18+j*1.57,1.04,ink,5,.54);
        for(let j=0;j<2;j++)blade(c,-r,8-j*20,2*r,-41,3,white);
      }else if(id===4||id===12||id===2){
        for(let j=0;j<11;j++){
          const a=-2.98+j*.28,x=r*Math.cos(a),y=r*.53*Math.sin(a);
          if(id===12)rim(c,x,y,5+j%5,5+j%5,j%2?"#baff71":white,3);
          else if(id===4)flash(c,x,y,6+j%4,j%2?ink:white);
          else blade(c,x,y,Math.cos(a)*42,Math.sin(a)*31,6,j%2?"#ff4979":ink);
        }
      }else{
        for(let j=0;j<15;j++){
          const x=r*(j-7)/8;
          blade(c,x,0,0,-(j%3+1)*29-18*Math.sin(t*.2+j),3,j%3?ink:white);
        }
        if(id===17)steam(c,0,-50,t,ink);
      }
      c.restore();
    }
  }
  function footwork(c,g,p,ink){
    if(!NightLocomotion.normal(g,p))return;
    const jump=p.takeoff,land=p.touchdown,run=NightLocomotion.entry(g,p);
    if(run){
      c.save();c.translate(p.x,469);c.scale(p.dir,1);
      const u=run.u;
      c.globalAlpha=.76*(1-u)*Math.min(1,p.approach.distance/46);
      for(let j=0;j<5;j++){
        const d=(j*31+g.clock*19)%89;
        blade(c,-d-38,-7-j*j*6,-46-d*.7,j*3-5,2.4-j*.29,j%2?ink:"#fff7d6");
      }
      blade(c,48,-2,-128-89*u,-4,4,ink);
      blade(c,31,-1,-104-117*u,-3,1.9,"#fff");
      c.restore();
    }
    const age=g.clock-jump?.at;
    if(jump&&!jump.struck&&age>=0&&age<11&&!p.stun&&!p.attack){
      const u=age/11;
      c.save();c.translate(jump.x,470-jump.y);
      c.globalAlpha=.79*(1-u);
      if(!jump.y){
        slash(c,0,0,33+90*u,-.15,3.54,ink,7,.13);
        slash(c,0,0,26+83*u,3.13,3.39,"#fff5d9",5,.13);
      }
      for(let j=0;j<6;j++){
        const side=j%2?1:-1,z=j%3;
        const x=side*(21+z*13+u*(8+j*4));
        const y=-u*(26+z*29);
        blade(c,x,y,side*(3+u*19),-(19+z*14)*(.44+u),1.9,j%3?ink:"#fff");
      }
      c.restore();
    }
    const t=g.clock-land?.at;
    if(!land||t<0||t>=10)return;
    const u=t/10;
    const force=Math.min(1.48,(land.crash?1.15:0)+land.speed/23);
    const r=(34+129*(1-(1-u)*(1-u)))*force;
    c.save();c.translate(land.x,469);
    c.globalAlpha=(1-u)*.74;
    slash(c,0,0,r,.12,2.78,ink,9-5*u,.13);
    slash(c,0,0,r*.89,3.07,3.44,"#fff6db",6-4*u,.12);
    if(land.crash||p.id===10||p.id===13){
      for(let j=0;j<12;j++){
        const sign=j%2?1:-1;
        blade(c,sign*r*(.4+j%3/5),-(20+j*17%43)*4*u*(1-u),
          sign*(8+j*23%16),6*u-4,2.2,j%2?"#fff0c2":ink);
      }
    }
    c.restore();
  }
  // Secondary motion belongs to the active form, including on the last
  // stopped frame of a pursuit. Leave the contact point clear for the spark.
  function formStrokes(c,g,i,p,form,grip){
    const a=p.attack,id=p.id,ink=form.ink;
    const jet=a==="rush"||a==="vanish"||p.chase;
    const dt=p.age-(Balance.moves[a]?.[1]||0);
    const landing=a==="groundSmash";
    const strike=landing||["airLight","airMedium","airDrive","airKnee","airCrash","spike","meteor"].includes(a);
    const arrival=!a&&p.airStage&&p.chased&&g.clock-p.rushAt<4;
    const reveal=!a&&!p.y&&!p.walk&&!p.stun&&!p.guard&&NightFlow.phase(g,p,i);
    let u;
    if(grip)u=(grip.t-grip.pull+2)/(grip.release-grip.pull+6);
    else if(jet)u=cap((p.chase?7-p.chase:p.age-1)/(a==="vanish"?14:10));
    else if(strike)u=(dt+5)/13;
    else if(arrival)u=.52+(g.clock-p.rushAt)*.1;
    else if(reveal&&reveal.n>=0&&!reveal.out)u=reveal.progress;
    if(!(u>0&&u<1))return;
    c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
    const r=form.size*.55,wave=Math.sin(Math.PI*u);
    const x=jet||arrival?-r*.66:landing?form.reach:grip?grip.x*.54:0;
    const y=landing?-8:grip?-grip.h*.68:-r;
    c.globalAlpha=wave*.80;
    if(id===3){
      // Three offset talon cuts.
      for(let j=0;j<3;j++)blade(c,x+76+u*54,y-36+j*15,-144,jet?32:-85,6,j===1?"#fff":ink);
    }else if(id===4){
      // Loose primaries rotate as the wing folds.
      for(let j=0;j<8;j++){
        const angle=j*2.4+u*1.35;
        c.save();c.translate(x+Math.cos(angle)*(r+53*u),y+Math.sin(angle)*(55+52*u));
        c.rotate(angle+1.17);
        c.beginPath();c.moveTo(-20,0);c.quadraticCurveTo(-3,-8,14,1);
        c.quadraticCurveTo(-7,6,-20,0);c.fillStyle=j%3?"#fffae5":ink;c.fill();c.restore();
      }
    }else if(id===5){
      for(let j=0;j<2;j++)slash(c,x,y,137-j*13,u*4.3+j*Math.PI,1.96,j?ink:"#fff0b5",5,landing?.34:.76);
    }else if(id===8){
      // A curling lariat and flecks thrown from the hooves.
      slash(c,x,y,176,.34+u*4.5,4.2,ink,4,.52);
      for(let j=0;j<8;j++)blade(c,x-j*15,landing?0:-38,-33,-(12+j*23%37)*wave,3,j%2?ink:"#fff4ca");
    }else if(id===12){
      for(let j=0;j<3;j++)rim(c,x-53*j*u,y+9*j,12+u*20,42+u*43, j===1?"#fff0be":ink,4,.35);
    }else if(id===13){
      for(let j=0;j<12;j++){
        const angle=2.4*j,dx=Math.cos(angle),dy=Math.sin(angle);
        const dist=r+57*u+j%3*12;
        blade(c,x+dx*dist,y+dy*dist*.72,-dx*32,-dy*18,6,j%4?"#faffff":ink);
      }
    }else if(id===14){
      for(let j=0;j<2;j++)rim(c,x,y,r*(.75+u*.44)+j*21,(landing?21:79)+j*12,j?"#fff0be":ink,7-j*4);
    }
    c.restore();
  }
  function grappleTrail(c,g,i,p,ink){
    const grip=NightGrip.pair(g,i),a=p.attack;
    const form=NightForms.profile(p);
    if(form&&!g.scene){
      ink=form.ink;
      formStrokes(c,g,i,p,form,grip);
    }
    if(!grip&&!NightGrip.power(a)&&a!=="burp")return;
    c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
    if(grip){
      const {t,pull,release,h,x}=grip;
      const u=cap((t-pull+2)/(release-pull+5));
      if(u>0&&u<1){
        const low=h<150;
        c.globalAlpha=.78*Math.sin(u*Math.PI);
        const sweep=low?1.52:2.33;
        const arc=(low?.03:-3.35)+u*sweep;
        for(let j=0;j<3;j++)
          slash(c,x*.51,low?-62:-115,99+j*9,arc,1.56-.2*j,j===1?"#fff7dd":ink,j===1?4:7,low?.53:h/205);
      }
      const f=t-release;
      if(f>=0&&f<7){
        c.globalAlpha=1-f/7;
        for(let j=0;j<7;j++){
          const z=(j-3)*.25+.23;
          blade(c,48+f*10,-h*.64+j*3,Math.cos(z)*(32+j*5),Math.sin(z)*54,2.4,j%3?ink:"#fff");
        }
      }
    }else{
      const dt=p.age-Balance.moves[a][1];
      if(a==="burp"){
        if(dt>=-3&&dt<18){
          c.globalAlpha=.62*(1-cap(dt/18));
          for(let j=0;j<3;j++){
            const t=dt+3+j*2;
            rim(c,40+t*4,p.small?-65:-156,5+t,8+t*1.72,j===1?"#ebffba":"#ace252",3);
          }
        }
      }else if(a==="groundSmash"&&dt>=0&&dt<13&&p.contact?.outcome==="clean"){
        c.globalAlpha=1-dt/13;
        const center=Math.max(66,Math.min(171,(g.players[1-i].x-p.x)*p.dir));
        for(let j=0;j<16;j++){
          const z=(j+.75)*Math.PI/17,r=35+(j*29)%74+dt*7;
          blade(c,center+Math.cos(z)*dt*6,0,r*Math.cos(z),-r*Math.sin(z)*.86,3+j%3,j%3?ink:"#fffaca");
        }
        rim(c,center,0,49+dt*13,5+dt*1.3,"#fff",3);
      }else if(dt>=-4&&dt<9){
        c.globalAlpha=.78*Math.sin((dt+4)*Math.PI/13);
        const dive=a==="airCrash",rise=a==="airKnee";
        for(let j=0;j<8;j++){
          const u=(j*31+g.clock*16)%140;
          if(dive)blade(c,j*24-67,-71-u,13,-70-j*7,j%3+1,j%3?ink:"#fff");
          else blade(c,85-j*8,-128+u*.44,-88-j*4,rise?60:4,1+j%2,j%3?ink:"#fff");
        }
      }
    }
    c.restore();
  }
  function behind(c,g){
    if(off()||g.end)return;
    landingInk(c,g);
    for(const [i,p] of g.players.entries()){
      if(p.effects.hide||p.buff==="ghost"||!p.hp)continue;
      const cut=shot(g,i),id=p.id,ink=palette[id],s=g.scene;
      footwork(c,g,p,ink);
      grappleTrail(c,g,i,p,ink);
      if(cut)NightCinema.release(c,p,cut,...timing(g,i,cut));
      if(s?.kind==="dance"&&s.owner===i){
        const beat=s.age%15;
        c.save();c.translate(p.x,470);
        c.globalAlpha=1-beat/15;
        rim(c,0,0,77+beat*10,7+beat*1.6,ink,3);
        for(let j=0;j<17;j++){
          const h=12+27*(Math.sin(s.age*.15+j*2)+1);
          blade(c,j*21-171,0,0,-h,5,j%3?ink:"#fff");
        }
        c.restore();
      }
      if(!cut||cut.age>=29||p.stun)continue;
      c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
      const t=cut.age;
      c.globalAlpha=.87*cap((29-t)/13);
      if(id===0){
        for(let j=0;j<9;j++)blade(c,-p.x+19,-j*10,246+12*t,0,1.5,j%2?ink:"#ffdf9a");
      }else if(id===1){
        rim(c,0,-127,135,135,ink,3);
        for(let j=0;j<24;j++){
          const v=j*Math.PI/12;
          blade(c,132*Math.cos(v),-127+132*Math.sin(v),-Math.cos(v)*(j%6?12:35),-Math.sin(v)*(j%6?12:35),3,"#fff");
        }
        blade(c,0,-127,123*Math.cos(t*.25),123*Math.sin(t*.25),5,ink);
      }else if(id===9||id===15||id===10){
        for(let n=0;n<5;n++)slash(c,12,-133,38+n*36+t*4,-1.23,2.46,n%2?ink:"#fff",3);
      }else if(id===17){
        for(let j=0;j<7;j++)blade(c,-102+j*34,1,16,-413,9+j%3*13,j%2?"#ffe998a8":"#fff8c389");
      }else{
        const circle=[2,4,5,6,12,13,16,18].includes(id);
        for(let j=0;j<19;j++){
          const v=j*2.4+t*.042,dx=Math.cos(v),dy=Math.sin(v);
          const radius=id===12?Math.max(4,154-t*5):62+t*2;
          const x=dx*radius,y=-116+dy*radius;
          if(circle)blade(c,x,y,dx*81,dy*81,j%4+1,j%3?ink:"#fffce5");
          else blade(c,15+(j*43)%229-119,0,(j-10)*.9,-86-(j*43+t*9)%211,2+j%4,j%3?ink:"#fff2ce");
        }
      }
      c.restore();
    }
  }
  // A fixed afterimage of the outgoing phone pose. Only the recorded
  // departure is visible, never the position of a hidden combatant.
  function message(c,g,i){
    const from=g.events.findLast(e=>e.kind==="sms"&&e.owner===i&&g.tick-e.tick<23);
    const image=NightArt.images.get("hero11");
    if(!from||!image)return;
    const t=g.tick-from.tick,frame=12+Math.floor(t/6);
    const [x,y,w,h]=NightAtlas.hero11[frame],scale=213/h;
    c.save();c.translate(from.x,470);c.scale(from.direction||1,1);
    c.imageSmoothingEnabled=true;c.globalAlpha=.78*cap((23-t)/9);
    for(let n=0;n<16;n++){
      const drift=Math.max(0,t-8-n*.42)**2*.67;
      c.drawImage(image,x,y+h*n/16,w,h/16,-w*scale*.5-drift,-213+213*n/16,w*scale,213/16+.35);
    }
    c.restore();
  }
  function front(c,g){
    if(off()||g.end)return;
    for(const [i,p] of g.players.entries()){
      if(p.effects.hide&&p.id===11&&!g.scene)message(c,g,i);
      if(!p.hp||p.effects.hide||p.buff==="ghost"||p.stun||p.guard)continue;
      const id=p.id,ink=palette[id],a=p.attack,s=g.scene;
      c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
      if(s?.owner===i&&s.kind==="dance"){
        const t=s.age;
        if(t>212){
          const k=cap((t-212)/28);
          for(let j=0;j<4;j++)slash(c,14,-109,155+j*8,-3.18+k*2.9,1.98,j===1?"#fffee6":ink,j===1?5:3,.74);
        }
      }else if(s?.owner===i&&s.kind==="handshake"){
        if(s.age>=52&&s.age<95)flash(c,55,-128,13+Math.sin(s.age*.53)*6,"#ffbf57");
        if(s.age>=96)slash(c,12,-156,166,-.2+(s.age-96)*.106,1.4,"#ffe7a5",4,.82);
      }else if(!s){
        if((a===special[id]&&a!=="burp")||(id===12&&a==="fire")){
          const m=Balance.moves[a],dt=p.age-(m[1]||Math.floor(m[2]/2));
          if(dt>=-8&&dt<15)release(c,p,dt,id);
        }
        if(a==="hook"&&p.age<10)flash(c,87,-148,21,ink);
        if(id===5&&p.effects.toast&&p.effects.toast>Balance.duration.toast-38)flash(c,54,-185,10+5*Math.sin(g.tick*.5),ink);
        if(id===7&&p.anger>=4&&!a&&!p.walk)flash(c,27,-193,7+Math.sin(g.clock*.13)*5,"#ff4449");
        if(id===17&&p.prayer>0){
          const r=28+80*(1-p.prayer/Balance.hz);
          rim(c,0,-4,r*1.4,r*.14,ink,3);
          slash(c,0,-5,r*1.52,g.tick*.1,4.2,"#fff",2,.11);
        }
      }
      c.restore();
    }
  }
  // Pair supers have a protected scene. For live actions the horizontal
  // strip is confined to the upper area, away from feet and projectiles.
  function timing(g,i,cut){
    const id=cut.id,hand=id===8&&!cut.alt&&g.scene?.kind==="handshake";
    const moon=hand&&g.arena===4&&g.players[1-i].id===5;
    if(moon)return [46,18];
    if(hand)return [0,36];
    if(id===6)return [181,24];
    if(id===7||id===2)return [0,20];
    return [0,cut.alt?28:30];
  }
  function visible(g,i){
    if(off())return false;
    const s=shot(g,i);
    if(!s||!NightArt.images.has("cut"+s.panel))return false;
    const [start,duration]=timing(g,i,s);
    return s.age>=start&&s.age<start+duration;
  }
  // Screen-side occupancy can differ from the player number after a cross-up.
  function occupied(g){
    let mask=0;
    for(const i of [0,1]){
      if(!visible(g,i))continue;
      if(g.scene||mask)return 3;
      mask=shot(g,i).direction>0?1:2;
    }
    return mask;
  }
  function cinema(c,g){
    if(off()||g.end)return false;
    const live=[];
    for(const [i,p] of g.players.entries()){
      const cut=shot(g,i);
      if(!cut)continue;
      const [start,duration]=timing(g,i,cut);
      const t=cut.age-start;
      if(t<0||t>=duration)continue;
      const image=NightArt.images.get("cut"+cut.panel);
      if(!image)continue;
      live.push({...cut,i,image,d:cut.direction,t,duration});
    }
    if(!live.length)return false;
    if(NightCinema.play(c,g,live,NightArt.images))return true;
    if(live.length===1&&NightSpotlight.cut(c,g,live[0]))return true;
    for(const {i,image,id,d,t,row,name,duration} of live){
      const pair=live.length>1,full=!!g.scene,ink=palette[id];
      const u=t/duration;
      const push=NightFlow.ease((u-.22)/.58);
      const zoom=full?.106:id===12?-.053:id===0||id===2||id===14?.09:.048;
      const wide=full?914:pair?432:552;
      const h=full?253:g.training?114:pair?117:g.teams?123:138;
      const x=full?480:pair?(i?723:237):d>0?352:608;
      const y=full?253:g.teams?201:g.training?184:167;
      const inTime=cap((t+1)/4),outTime=cap((duration-t)/5);
      const f=Math.min(inTime,outTime);
      const strip=Math.floor(image.height/3);
      const sh=strip-14;
      const sw=image.width;
      const tilt=(id%3-1)*.013-.025+.012*(push-.5);
      if(full){
        c.save();c.fillStyle="#09082191";c.globalAlpha=.77*f;
        c.fillRect(0,0,960,540);
        for(let j=0;j<28;j++){
          const side=j%2?1:-1;
          blade(c,480+side*502,(j*71+t*17)%540,-side*(131+j%7*38),-13,2+j%3,j%3?"#fff1c58f":ink);
        }
        c.restore();
      }
      c.save();c.translate(x-d*64*(1-inTime)**2+d*81*(1-outTime)**2,y);
      c.scale(d,1);
      const side=wide*.5,edge=h*f*.5;
      for(let j=0;j<9;j++){
        const sideY=j%2?1:-1,x=-side+(j*149+t*28)%(wide*.66);
        const y=sideY*(edge+j%4*3+5)+tilt*x;
        blade(c,x,y,97+j*11,(97+j*11)*tilt,1.4+j%3,j%3?ink:"#fffceb");
      }
      c.beginPath();c.moveTo(-side+24,-edge-tilt*side);
      c.lineTo(side,-edge+tilt*side);
      c.lineTo(side-25,edge+tilt*side);c.lineTo(-side,edge-tilt*side);c.closePath();
      c.lineJoin="round";c.lineWidth=10;c.strokeStyle="#100b22";c.stroke();
      c.lineWidth=4;c.strokeStyle=ink;c.stroke();c.clip();
      const w=Math.max(wide+42,(h+Math.abs(tilt)*wide+7)*sw/sh)*(1+Math.max(0,zoom)*push+Math.max(0,-zoom)*(1-push));
      const hh=sh*w/sw;
      const drift=(id%2?1:-1)*29*(push-.5);
      const eyes=[.41,.4,.32,.5,.32,.4,.5,.48,.42,.45,.3,.46,.3,.36,.33,.32,.37,.45,.34][id];
      const cy=Math.max(.5*(h+Math.abs(tilt)*wide)+2,hh*eyes);
      c.imageSmoothingEnabled=true;
      c.drawImage(image,0,strip*row+7,sw,sh,-w*.5+drift,-cy,w,hh);
      for(let j=0;j<20;j++){
        const side=j%2?1:-1;
        blade(c,side*(wide*.32+(j*53+t*17)%121),-h/2+j*h/20,
          side*(48+(j%5)*15),1-j%3,j%3+1,j%3?"#fffeebad":ink);
      }
      if(t<2){c.globalAlpha=.35-.13*t;c.fillStyle=ink;c.fillRect(-side,-h,wide,h*2);}
      c.restore();
      if(f>.7){
        const bx=pair?x:full?480:x-d*72,by=y+h*.43-2;
        c.save();c.font="italic "+(pair?14:18)+"px Russo, sans-serif";
        const text=(name||"").toUpperCase(),w=c.measureText(text).width+44;
        c.translate(bx,by);c.transform(1,0,-.32,1,0,0);
        c.fillStyle="#0a0a20";c.fillRect(-w/2,-13,w,27);
        c.fillStyle=ink;c.fillRect(-w/2,13,w,3);c.fillRect(-w/2-7,-13,4,29);
        c.transform(1,0,.32,1,0,0);c.fillStyle="#fffbe7";c.textAlign="center";c.textBaseline="middle";
        c.fillText(text,0,1);c.restore();
      }
    }
    return true;
  }
  return {behind,front,cinema,visible,occupied,timing};
})();
