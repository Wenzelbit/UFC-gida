// Directional, tick-sampled camera and ink. The view is sampled from the
// fight itself, with no history buffer or dependence on browser frame rate.
const NightLens=(()=>{
  const {ease}=NightFlow;
  const off=()=>NightStage.minimal()||NightLab.settings.bare||NightLab.settings.classic;
  const gate=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
  const heroColor=id=>NightSignature.palette[id];
  const finisher=e=>e.kind==="hit"&&!e.blocked&&!e.rapid&&
    ["dance","slam","hook","car","lightning","relay","groundSmash"].includes(e.attack);
  const heavy=e=>e.kind==="hit"&&!e.blocked&&!e.rapid&&e.attack!=="puddle"&&
    (e.launch||e.charged||e.counter||finisher(e)||["body","kick","airMedium","airDrive","airKnee","overhead","whip"].includes(e.attack));
  const big=e=>e.launch||e.charged||finisher(e);
  const recent=(g,test,t)=>g.events.findLast(e=>g.tick-e.tick<t&&test(e));
  // Direction, horizontal travel and focus shift on the 19 live calls.
  const pan=[52,-29,41,33,-28,-36,0,45,39,-32,-36,-24,24,43,-35,39,-34,-22,27];
  const rise=[5,14,-7,-13,6,9,0,7,9,0,-6,9,-14,8,2,11,7,12,6];
  function track(g){
    let zoom=0,lead=0,dy=0;
    const s=g.scene;
    if(s){
      const t=s.age,d=s.dir;
      if(s.kind==="dance"){
        const swing=gate(t,32,63,183,211);
        lead=d*(-47*swing*Math.cos((t-61)*Math.PI/60)+44*gate(t,205,222,228,240));
        zoom=(.08*Math.sin((t-49)*Math.PI/30)-.07)*swing+
          .14*gate(t,200,215,223,236)-.064*gate(t,224,231,233,240);
        dy=-9*swing+8*gate(t,200,218,226,240);
      }else{
        lead=d*(38*gate(t,0,19,64,92)-53*gate(t,93,119,128,144));
        zoom=.095*gate(t,8,26,74,96)-.12*gate(t,95,105,129,143);
        dy=9*gate(t,89,108,124,141);
      }
    }else{
      const ult=recent(g,e=>e.kind==="ultimate",39);
      if(ult&&g.players[ult.owner].id===ult.actor){
        const t=g.tick-ult.tick,id=ult.actor,d=ult.direction||1;
        const slide=gate(t,-2,9,22,39);
        lead+=d*pan[id]*slide*(1-2*ease((t-9)/21));
        dy+=rise[id]*slide;
        // Begin a short pull-back as the close-up opens, then track the
        // painted release into the battlefield on this fighter's last cut.
        const cut=NightSignature.shot(g,ult.owner);
        if(cut){
          const k=NightCinema.index(id,cut.alt);
          const duration=NightShow.timing(g,ult.owner,cut)[1];
          const {burst}=NightCinema.shot(k,t,duration);
          const charge=gate(burst,-14,-8,-4,1),reveal=gate(burst,-1,5,9,19);
          zoom+=.13*reveal-.044*charge;
          lead+=d*19*(charge-reveal);
          dy+=(rise[id]<0?-1:1)*6*reveal;
        }
      }
      // Pull up with the launcher, then travel across the line of action
      // when the chase changes sides. The stage still clamps the framing.
      const up=recent(g,e=>e.kind==="launcher",32);
      if(up){
        const t=g.tick-up.tick,w=gate(t,0,9,16,32);
        dy+=w*11;zoom+=.095*gate(t,-1,3,5,12)-.06*w;
        lead+=w*up.direction*22;
      }
      for(const [i,p] of g.players.entries()){
        const lock=NightGrip.pair(g,i);
        if(lock){
          const {t,pull,release,h}=lock,w=gate(t,0,pull,release,release+8);
          zoom+=.063*w;dy+=(h-150)*.11*w;
          lead+=p.dir*21*w*(2*ease((t-pull)/(release-pull))-1);
        }
        if(p.attack==="airCrash"){
          const t=p.age-Balance.moves.airCrash[1];
          const rise=gate(t,-7,-3,-1,4),fall=gate(t,-1,2,4,7);
          lead+=p.dir*(13*rise-9*fall);
          dy+=rise*6-fall*15;
          zoom+=.035*rise-.054*fall;
        }
        if(p.attack==="groundSmash"){
          const ask=gate(p.age,-1,3,5,9);
          zoom-=.049*ask;lead+=p.dir*11*ask;
        }
      }
      const cross=recent(g,e=>e.kind==="returnStrike",16);
      if(cross){
        const t=g.tick-cross.tick;
        lead+=cross.direction*gate(t,-1,3,6,16)*39;
        zoom+=.084*gate(t,0,5,8,16);
      }
      const dash=g.players.find(p=>p.fly||p.chase||p.dashLeft||p.attack==="rush"&&!p.hit);
      if(dash){
        const dir=dash.dashLeft?dash.dashDir:dash.fly?dash.flyDir:dash.dir;
        const start=dash.attack==="rush"&&dash.series?.route?gate(dash.age,0,4,6,9):1;
        lead+=dir*(dash.chase?24:14)*start;
        dy+=dash.chase?7:0;
        zoom-=dash.chase?.03:.015;
      }
    }
    const hit=recent(g,heavy,20);
    if(hit&&!s){
      const t=g.tick-hit.tick,force=big(hit)?1:.46,d=hit.direction||1;
      const snap=gate(t,-1,2,4,14),pull=gate(t,4,10,12,20);
      zoom+=force*(.126*snap-.028*pull)+(finisher(hit)?.078*gate(t,0,5,7,18):0);
      lead+=force*((hit.x-480)*.056*snap+d*(24*pull-9*snap));
      dy+=force*(hit.attack==="upper"?11:hit.attack==="spike"?-12:-4)*snap;
    }
    return {zoom,lead,dy};
  }
  function blade(c,x,y,u,v,r,color){
    const len=Math.max(1,Math.hypot(u,v)),a=v*r/len,b=-u*r/len;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+.23*u+a,y+.23*v+b);
    c.lineTo(x+u,y+v);c.lineTo(x+.18*u-a*.45,y+.18*v-b*.45);
    c.fillStyle=color;c.fill();
  }
  function ring(c,x,y,w,h,ang,line,color){
    c.beginPath();c.ellipse(x,y,w,h,ang,0,Math.PI*2);
    c.lineWidth=line;c.strokeStyle=color;c.stroke();
  }
  function screen(c){
    const m=c.getTransform(),px=c.canvas.width/960;
    c.setTransform(px,0,0,px,0,0);
    return (x,y)=>[(x*m.a+y*m.c+m.e)/px,(y*m.d+x*m.b+m.f)/px];
  }
  function flash(g){
    if(off())return;
    const h=recent(g,e=>heavy(e)&&big(e),2);
    // One two-tone hold for an exchange, even when both seats connect.
    if(!h||g.events.some(e=>heavy(e)&&big(e)&&e.tick<h.tick&&h.tick-e.tick<19))return;
    return g.tick===h.tick?1:2;
  }
  // Paint a whole band with a single fill. Keep the centre open, including
  // on the first frame after crossing sides or starting a vertical chase.
  const radial=[[],[],[]],tracks=[[],[],[]];
  for(let j=0;j<115;j++){
    const side=j%4;
    radial[j%7===0?2:j%3?1:0].push([side<2?(side?965:-5):j*217%972-6,
      side>=2?(side===2?-6:546):j*173%552-6,j*43,j%7===0?4.7:1.55]);
  }
  for(let j=0;j<64;j++)tracks[j%5===0?2:j%3?1:0].push(j);
  function rays(c,x,y,t,hue,intensity){
    c.save();c.globalAlpha*=intensity;
    for(let i=0;i<3;i++){
      c.beginPath();
      for(const [edge,top,phase,w] of radial[i]){
        const u=x-edge,v=y-top;
        const f=.17+(phase+t*9)%51*.009;
        const len=Math.max(1,Math.sqrt(u*u+v*v)),r=Math.min(f,1-126/len);
        if(r<=0)continue;
        const a=v*w/len,b=-u*w/len;
        c.moveTo(edge,top);c.lineTo(edge+u*r*.23+a,top+v*r*.23+b);
        c.lineTo(edge+u*r,top+v*r);c.lineTo(edge+u*r*.18-a*.45,top+v*r*.18-b*.45);
        c.closePath();
      }
      c.fillStyle=i===2?hue:i===1?"#fffae9ad":"#150f32b6";c.fill();
    }
    c.restore();
  }
  function rush(c,g,project){
    for(const [i,p] of g.players.entries()){
      if(p.buff==="ghost"||p.effects.hide||p.stun)continue;
      const a=p.attack,dive=a==="airCrash"&&p.y>0;
      const dash=p.dashLeft||p.chase||p.fly||a==="rush"&&!p.hit||a==="dash"&&!p.hit||
        a==="meteor"&&p.age>=3&&p.age<15||a==="vanish"&&p.age>=10&&p.age<16||dive;
      if(!dash&&(!p.sprint||!p.walk||p.y))continue;
      const [x,y]=project(p.x,470-p.y-(p.small?54:p.big?146:109));
      const d=p.dashLeft?p.dashDir:p.fly?p.flyDir:p.dir;
      c.save();c.translate(x,y);c.scale(d,1);
      const chase=NightGrip.pitch(p,g.players[1-i]);
      const theta=dive?1.39:chase??(p.chase||p.y?Math.atan2(-p.dy,Math.max(8,Math.abs(p.dx))):0);
      c.rotate(theta);
      c.globalAlpha=chase===undefined?dash?.77:.32:.67*ease((p.age-1)/5);
      if(p.small)c.scale(.8,.62);
      for(let k=0;k<3;k++){
        c.beginPath();
        for(const j of tracks[k]){
          if(!dash&&j>=13)break;
          const dist=(g.clock*(15+j%7)+j*83)%358;
          const line=(j*67%230)-115;
          const len=83+j*13%211,w=j%8?1+j%2:4;
          const x=-25-dist,y=line*(1+dist*.00075);
          c.moveTo(x,y);c.lineTo(x-len*.21,y+w);c.lineTo(x-len,y+line*.11);
          c.lineTo(x-len*.22,y-w*.61);c.closePath();
        }
        c.fillStyle=k===2?heroColor(p.id):k===1?"#fffcefbc":"#170f3db8";c.fill();
      }
      c.restore();
    }
  }
  function backdrop(c,g){
    if(off())return;
    const snap=flash(g),h=recent(g,heavy,10),s=g.scene;
    c.save();
    const project=screen(c);
    rush(c,g,project);
    if(snap){
      c.fillStyle=snap===1?"#100a23ee":"#fff1c196";c.fillRect(0,0,960,540);
    }
    if(h&&!s){
      const [x,y]=project(...NightStage.point(g,h));
      const age=g.tick-h.tick;
      rays(c,x,y,age,heroColor(h.actor),Math.pow(1-age/10,2)*(big(h)?.96:.48));
    }else if(s){
      const t=s.age;
      const force=s.kind==="dance"?gate(t,204,217,234,244):gate(t,91,105,137,147);
      if(force)rays(c,...project(s.center,345),t,heroColor(g.players[s.owner].id),force);
    }else{
      const u=recent(g,e=>e.kind==="ultimate"||e.kind==="pursuit"||e.kind==="demon",26);
      if(u){
        // Use the activation point, never a hidden actor's current position.
        const t=g.tick-u.tick;
        rays(c,...project(u.x,470-u.y),t,heroColor(u.actor),.82*gate(t,-1,3,11,26));
      }
    }
    c.restore();
  }
  // Light behind a finishing blow falls off from its exact world contact.
  // The cut releases before normal movement resumes. Keep the HUD untouched.
  function shutter(c,g){
    if(off())return;
    const s=g.scene,hit=recent(g,finisher,20);
    const cast=recent(g,e=>e.kind==="ultimate",40);
    if(!s&&!hit&&cast){
      const u=g.tick-cast.tick,alpha=gate(u,-1,4,22,40);
      c.save();
      screen(c);
      c.globalAlpha=alpha;
      const light=c.createRadialGradient(480,307,115,480,307,540);
      light.addColorStop(0,"#0a032400");light.addColorStop(1,"#09021e9b");
      c.fillStyle=light;c.fillRect(0,0,960,540);
      c.fillStyle="#090618";c.fillRect(0,0,960,31*alpha);c.fillRect(0,540-59*alpha,960,59*alpha);
      const ink=heroColor(cast.actor);
      blade(c,0,539-59*alpha,560,-1,2.4,ink);blade(c,960,31*alpha,-580,2,2,ink);
      c.restore();
    }
    const t=s?s.age:hit?g.tick-hit.tick:-1;
    if(t<0)return;
    const amount=s?gate(t,s.duration-39,s.duration-14,s.duration,s.duration+1):
      gate(t,-5,0,5,20);
    if(!amount)return;
    const id=s?g.players[s.owner].id:hit.actor;
    const target=s?[s.center,332]:NightStage.point(g,hit);
    c.save();
    const [x,y]=screen(c)(...target);
    const gradient=c.createRadialGradient(x,y,104,x,y,510);
    gradient.addColorStop(0,"#09052100");gradient.addColorStop(1,"#07041ee6");
    c.globalAlpha=amount;
    c.fillStyle=gradient;c.fillRect(0,0,960,540);
    for(let i=0;i<2;i++){
      c.save();
      if(i){c.translate(960,540);c.rotate(Math.PI);}
      const k=(i?49:78)*amount;
      c.beginPath();c.moveTo(0,0);c.lineTo(960,0);
      c.lineTo(960,k-11);c.lineTo(0,k+19);c.closePath();
      c.fillStyle="#09061a";c.fill();
      blade(c,0,k+19,760,-24,2,heroColor(id));
      for(let j=0;j<7;j++){
        const start=(j*173+t*29)%920;
        blade(c,start,k+18-start*.03125,46+j*26,-2-j*.81,1+j%2,j%2?"#fff0c1":heroColor(id));
      }
      c.restore();
    }
    c.restore();
  }
  function transform(c,g,p,i){
    const ph=NightFlow.phase(g,p,i);
    if(!ph||ph.n<0||p.effects.hide||p.buff==="ghost"||p.stun||p.guard)return;
    const {id,n,out}=ph,t=out?12-ph.left:ph.age;
    const u=ph.progress,h=NightFlow.shapes[id][1][n],color=heroColor(id);
    c.save();c.translate(p.x,470-p.y);c.scale(p.dir,1);
    c.globalAlpha*=Math.sin(Math.PI*(.09+.87*u));
    const r=28+105*(out?1-u:u);
    ring(c,0,-2,r,3+r*.1,0,2.4,color);
    if(id===8||id===14||id===3){
      // Dust kicked up by the horse, a palm plant and a heavyweight stance.
      for(let j=0;j<14;j++){
        const d=j%2?1:-1,w=(t*4+j*31)%89,v=w/89;
        const x=d*(28+w),y=-w*(1-v)*(j%3+.56);
        blade(c,x,y,d*(9+14*v),-10+20*v,3+j%3,j%3?"#fff0c8":color);
      }
    }else if(id===4){
      for(let j=0;j<12;j++){
        const a=t*.22+j*2.39,x=Math.sin(a)*106,y=-((j*37+t*10)%227);
        blade(c,x,y,21*Math.cos(a),16*Math.sin(a),6,"#fff9e2");
      }
    }else{
      for(let j=0;j<13;j++){
        const x=j*43%155-78,v=(j*31+t*12)%184/184;
        const y=-h*(id===12&&!out?v:1-v);
        blade(c,x,y,x*.31,id===12&&!out?-54:52,j%3+1,j%2?color:"#fffed8");
      }
    }
    c.restore();
  }
  function strikes(c,g){
    if(off())return;
    for(const e of g.events){
      const t=g.tick-e.tick;
      if(t>=17||e.rapid||e.kind!=="hit"||e.attack==="puddle")continue;
      if(!e.blocked&&!heavy(e))continue;
      c.save();c.translate(...NightStage.point(g,e));c.scale(e.direction||1,1);
      if(e.blocked){
        if(t<10){
          c.globalAlpha=(1-t/10)**2;
          ring(c,-3,0,8+2*t,32+5*t,-.15,3,e.precise?"#fffbd9":"#89f4ff");
          for(let j=0;j<6;j++)blade(c,-t*3,j*9-23,-31-j*7,8*j-20,2,"#b5efff");
        }
        c.restore();continue;
      }
      const main=big(e),u=t/17,hot=main?"#ff7629":"#ffcb64";
      const angle=e.attack==="upper"?-1.08:e.attack==="airKnee"?-.86:
        e.attack==="airCrash"||e.attack==="spike"&&e.force?.[1]<0?1.26:
        e.attack==="groundSmash"?-1.31:e.attack==="kick"?-.22:0;
      c.rotate(angle);
      if(!main)c.scale(.68,.68);
      c.globalAlpha*=1-u;
      if(t<7){
        const k=1-t/7;
        ring(c,6+t*3,0,14+t*4,32+t*11,-.22,5*k,"#fff9cd");
        blade(c,-110*k,0,268*k,0,k*11,"#fffde7");
        blade(c,0,-87*k,0,173*k,8*k,"#fffde7");
      }
      // Fragments fan out, slow down, and fall back under gravity.
      for(let j=0;j<19;j++){
        const a=(j*17%19-9)*.157+(j%5===0?Math.PI:0);
        const r=(31+j*19%46)*(1+2.7*u-u*u);
        const dx=Math.cos(a),dy=Math.sin(a);
        const x=dx*r,y=dy*r+t*t*.19;
        blade(c,x,y,-dx*(29-j%17),-dy*20-t*.8,1.3+(j%3)*1.3,
          j%4===0?"#90efff":j%3===0?hot:j%5===1&&NightGrip.power(e.attack)?heroColor(e.actor):"#fff3ac");
      }
      c.restore();
    }
  }
  return {track,backdrop,transform,strikes,flash,shutter};
})();
