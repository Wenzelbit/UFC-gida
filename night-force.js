// The combat clock holds the pose. Dust, rays and sparks use the display tick.
// No unbounded particles, mutable random source or camera history.
const NightForce=(()=>{
  const clamp=n=>Math.max(0,Math.min(1,n));
  const quiet=()=>NightStage.minimal()||NightLab.settings.bare;
  const recent=(g,kinds,n)=>g.events.findLast(e=>g.tick-e.tick<n&&kinds.includes(e.kind));
  const teams=["#42f4ff","#ff8c43"];
  const stone=["#907170","#c2e0ff","#697fcb","#f4a555","#91b7df","#c79779","#f6e2b3"];
  const stroke=(c,color,w,...points)=>{
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
  };
  function blade(c,x,y,dx,dy,w,color){
    const len=Math.max(1,Math.hypot(dx,dy)),u=dy*w/len,v=-dx*w/len;
    c.fillStyle=color;c.beginPath();c.moveTo(x,y);
    c.lineTo(x+dx*.23-u,y+dy*.23-v);c.lineTo(x+dx,y+dy);
    c.lineTo(x+dx*.37+u,y+dy*.37+v);c.fill();
  }
  function oval(c,x,y,w,h,col,line=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);
    if(line){c.lineWidth=line;c.strokeStyle=col;c.stroke();}
    else{c.fillStyle=col;c.fill();}
  }
  function floor(c,g){
    if(NightLab.settings.bare)return;
    for(const {x,t,dir,arena} of g.scars||[]){
      if(g.arena!==arena)continue;
      c.save();c.translate(x,469);c.scale(dir,.24);
      const age=g.tick-t;
      c.globalAlpha=clamp(.70-age*.00014);
      oval(c,0,0,76,51,"#110f25b5");
      for(let j=0;j<13;j++){
        const a=j*2.4,r=59+(j*31)%82,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        const line=[dx*.21,dy*.2,dx*.46+12,dy*.53,dx*.69,dy*.62-9,dx,dy];
        stroke(c,"#18132a",5,...line);
        stroke(c,stone[arena],1.6,...line.map((k,j)=>k+(j%2?4:0)));
      }
      c.restore();
    }
  }
  function jet(c,g,p,i){
    const t=g.tick,a=p.attack,d=p.dir,ink=quiet()||NightLab.settings.classic?teams[i]:NightStyle.colors[p.id];
    c.save();c.translate(p.x,470-p.y);c.scale(d,1);
    if(a==="rush"||a==="relay"){
      const angle=NightGrip.pitch(p,g.players[1-i]),chase=angle!==undefined;
      const v=a==="relay"?0:angle??Math.atan2(-p.dy,Math.max(8,Math.abs(p.dx)));
      if(chase)c.globalAlpha*=clamp((p.age-1)/4);
      c.translate(0,-83);c.rotate(v);
      if(!quiet()&&p.age>=(chase?5:4)){
        for(let j=0;j<20;j++){
          const y=j*59%159-79,x=74-Math.abs(y)*1.8-((t*27+j*47)%175);
          blade(c,x,y,-150-j%6*41,y*.45,1.3+(j%4),j%3?ink+"a1":"#ecffffca");
        }
      }
      const l=p.age>=5?265:102;
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(-l,78+j*6);
        c.bezierCurveTo(95,99+j*9,108,52,124,3);
        c.bezierCurveTo(97,-75,18,-99-j*5,-l,-74);
        c.lineWidth=[15,7,2][j];c.strokeStyle=[ink+"46",ink,"#ffffff"][j];c.stroke();
      }
    }
    if(a==="focus"||a==="meteor"&&p.age<14||a==="overhead"&&p.age<19||a==="grapple"&&p.age<17||g.spark[i]&&NightStage.spark(p)){
      const grab=a==="grapple",red=g.spark[i]&&NightStage.spark(p);
      const color=grab?"#6aff91":a==="overhead"?"#ffd163":red?"#ff3a26":ink;
      const h=p.small?99:p.big?323:p.horse?288:225;
      const width=p.small?57:p.big?138:99;
      const v=quiet()?0:t;
      if(grab||a==="overhead"){
        const k=grab?1:.75;
        oval(c,25,-118,110*k,118*k,color,4);
        oval(c,25,-118,101*k,109*k,color+"66",8);
      }else{
        const light=c.createRadialGradient(0,-h*.5,12,0,-h*.5,h*.78);
        light.addColorStop(0,"#ffffd5");light.addColorStop(.55,color+"8e");light.addColorStop(1,color+"00");
        c.fillStyle=light;c.fillRect(-h,-h*1.4,h*2,h*1.48);
        for(let n=0;n<2;n++){
          const r=width*(n?.89:1.04);
          c.beginPath();c.moveTo(-r*.53,0);
          for(let j=0;j<=32;j++){
            const angle=Math.PI*j/32,b=Math.sin(angle),u=(j%2?.2:0)*Math.sin(v*.43+j*7.2);
            const x=-r*Math.cos(angle)*(.73+.4*Math.sin(angle*2.7)+u);
            const y=-b*h*(1.12+u+.04*Math.cos(v*.54+j*.2));
            c.lineTo(x,y);
          }
          c.lineTo(r*.48,0);c.lineWidth=n?2:6;c.strokeStyle=n?"#ffffeb":color;c.stroke();
        }
        if(!quiet())for(let j=0;j<22;j++){
          const y=(j*31+t*(j%3+3))%(h+21);
          blade(c,Math.sin(j*47)*width*(1.2-y/h*.35),-y,4,-21-j%4*11,j%3+.8,j%4?color:"#fff");
        }
        if(red&&!quiet()&&t%10<7)for(let side of [-1,1]){
          const x=side*width*.8;
          stroke(c,"#fff8a5",2,x,-7,x+side*24,-54,x-10,-49,x+side*13,-95-(t*7%57),x-6,-135,x*.57,-h);
        }
        oval(c,0,-2,width*1.24,11,color+"6d");oval(c,0,-3,width*1.15,8,"#fff6b8",2);
      }
    }
    c.restore();
  }
  function behind(c,g){
    if(NightLab.settings.bare)return;
    floor(c,g);
    const slam=recent(g,["smash"],15);
    if(slam&&!quiet()){
      const dt=g.tick-slam.tick;
      c.save();c.globalAlpha=clamp((16-dt)/7);
      c.fillStyle=dt<2?"#fffadd":"#15153be3";c.fillRect(0,-140,960,730);
      c.translate(slam.x,470-slam.y);c.scale(slam.direction,1);
      for(let j=0;j<92;j++){
        const a=j*2.4,r=85+(j*23+dt*13)%195;
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        blade(c,x,y,x*7,y*7,j%9+1,dt<2?"#16132f":j%3?"#137abb8a":"#ff953bba");
      }
      c.restore();
    }
    if(!g.scene&&!g.end)g.players.forEach((p,i)=>{
      if(!p.effects.hide&&p.buff!=="ghost")jet(c,g,p,i);
    });
  }
  function front(c,g){
    if(NightLab.settings.bare)return;
    for(const e of g.events){
      const dt=g.tick-e.tick,k=e.kind;
      if(dt>28||!["clash","tech","reflect","deflect","fade","returnStrike","skid","surge","intercept","extract","rebound","recover","alone","smash"].includes(k))continue;
      c.save();c.translate(e.x,470-e.y);
      if(k==="fade"||k==="returnStrike"){
        if(dt<9){
          c.globalAlpha=1-dt/9;
          for(let j=0;j<20;j++){
            const x=j*29%129-64,len=36+j*57%163;
            blade(c,x,-109+(j%3)*16,1,j%2?-len:len*.54,1+j%4,j%3?(quiet()||NightLab.settings.classic?teams[e.owner]:NightStyle.colors[e.actor]):"#fff");
          }
        }
      }else if(k==="skid"){
        if(!quiet())for(let j=0;j<20;j++){
          const dir=(j%3?-1:1)*e.direction,dy=j*23%9+3;
          const x=dir*(14+(j%7)*dt*1.6),y=-Math.max(0,dy*dt-.47*dt*dt);
          c.save();c.translate(x,y);
          c.globalAlpha=clamp(1-dt/28);
          if(j%2){
            c.rotate(j+dir*dt*.2);
            blade(c,-5,2,12,-4,4+j%3,stone[g.arena]);blade(c,-4,-1,10,-4,2,"#f7f2ce");
          }else{
            oval(c,0,-8,7+dt*1.22,6+dt*.76,stone[g.arena]+"aa");
            oval(c,-4,-11,6+dt*.91,4+dt*.49,"#fff8df75");
          }
          c.restore();
        }
      }else if(dt<16){
        const big=k==="surge"||k==="smash";
        const col=({reflect:"#43ffdb",tech:"#6aff8f",clash:"#fff58a",smash:quiet()||NightLab.settings.classic?"#ff702a":NightStyle.colors[e.actor],surge:"#ff4631",intercept:"#f6cf54"})[k]||"#6eefff";
        const r=(big?78:35)+dt*(big?11:5);
        c.globalAlpha=clamp(1-dt/16);
        if(k==="reflect"){
          c.scale(e.direction,1);
          for(let j=0;j<3;j++){
            c.beginPath();c.arc(-40,0,r+51+j*12,-1.24,1.24);
            c.lineWidth=j===1?10:3;c.strokeStyle=j===1?col:"#fff";c.stroke();
          }
        }else{
          oval(c,0,0,r,r,col,quiet()?2:5);
          oval(c,0,0,r*.91,r*.91,"#ffffed",2);
        }
        if(!quiet())for(let j=0;j<(k==="smash"?12:big?35:18);j++){
          const a=j*2.4,x=Math.cos(a),y=Math.sin(a),v=(32+j*17%74)*(big?1.9:1);
          blade(c,x*r*.43,y*r*.43,x*v,y*v,k==="smash"?2:2+j%5,j%3===0?"#fff":col);
        }
      }
      c.restore();
      const title=({reflect:e.perfect?"ТОЧНО!":"ОТРАЖЕНИЕ",clash:"СТЫК",tech:"СРЫВ",extract:"ЗАМЕНА",intercept:"ПЕРЕХВАТ",alone:"ПОСЛЕДНИЙ",surge:"ВСПЛЕСК"})[k];
      if(title&&dt<24){
        c.save();c.globalAlpha=clamp((24-dt)/7);
        label(title,Math.min(811,Math.max(149,e.x)),Math.max(149,275-e.y)-(quiet()?0:dt*.64),17,k==="tech"?"#83ffaf":"#fff7c0");
        c.restore();
      }
    }
  }
  // Focus panels are full-width authored portraits. Keep eyes on the same
  // side of the screen as the actor and uncover the field before the hit.
  function cinema(c,g){
    if(quiet()||NightLab.settings.classic||g.end||g.scene)return false;
    const e=recent(g,["meteor","relay","surge","ultimate","bonus"],17);
    if(!e)return false;
    const n=e.kind==="relay"?8:e.kind==="meteor"?16:12;
    const t=g.tick-e.tick;
    if(t>=n)return true;
    const p=g.players[e.owner];
    if(p.effects.hide||p.buff==="ghost"||p.id!==e.actor)return true;
    const card=NightArt.focus(p.id);
    if(!card)return false;
    const [image,sy,sh]=card;
    const f=clamp(Math.min((t+1)/3,(n-t)/4));
    const wide=e.kind==="meteor",d=e.direction||p.dir;
    const h=(wide?116:68)*f,w=wide?920:622;
    c.save();c.translate(wide?480:d>0?317:643,wide?252:185);c.scale(d,1);
    c.beginPath();c.moveTo(-w/2,-h+31);c.lineTo(w/2,-h-31);
    c.lineTo(w/2-48,h-31);c.lineTo(-w/2-48,h+31);c.closePath();
    c.strokeStyle="#09101c";c.lineWidth=11;c.stroke();c.strokeStyle=teams[e.owner];c.lineWidth=5;c.stroke();
    c.clip();c.imageSmoothingEnabled=true;
    const width=Math.max(w+138+t*3,(wide?314:214)*image.width/sh),hh=width*sh/image.width;
    c.drawImage(image,0,sy,image.width,sh,-width*.56+18*f,-hh*.49,width,hh);
    for(let j=0;j<19;j++){
      const sign=j%2?1:-1;
      blade(c,sign*(w*.3+(j*61+t*31)%176),-104+j*12,-sign*(34+j%6*16),3,j%3+1,"#eaffff9c");
    }
    c.restore();return true;
  }
  function hud(c,g){
    const goal=g.bonus;
    if(goal&&goal.marks&&goal.winner<0){
      c.save();c.translate(480,95);
      for(let j=0;j<5;j++){
        const x=(j-2)*18;
        c.fillStyle=j<goal.marks?"#ffdb5c":"#242a45";
        c.beginPath();c.moveTo(x, -6);c.lineTo(x+8,0);c.lineTo(x,6);c.lineTo(x-8,0);
        c.closePath();c.fill();c.strokeStyle="#161024";c.lineWidth=2;c.stroke();
      }
      c.restore();
      if(goal.marks===5){
        label("ПРЕМИЯ",480,115,11,"#ffdf67");
        for(const [i,p] of g.players.entries()){
          if(g.power[i]<300)continue;
          const ready=p.attack==="focus"&&p.claim?.id===p.attackId;
          const x=i?586:374;
          c.fillStyle="#101329e5";c.fillRect(x-64,91,128,24);
          if(ready){
            c.fillStyle=teams[i];c.fillRect(x-62,112,p.claim.age/14*124,3);
          }
          label(ready?"ДЕРЖИ":"БЛОК + СИЛЬН. + ХОД",x,107,11,teams[i]);
        }
      }
    }
    for(let i=0;i<2;i++){
      const n=g.power[i],p=g.players[i],color=g.teams?.[i].last?"#ffcd56":teams[i];
      c.save();if(i){c.translate(960,0);c.scale(-1,1);}
      const dy=g.training?-407:0,dx=g.training?-91:0;
      c.transform(1,0,-.4,1,206+dx,dy);
      for(let j=0;j<3;j++){
        const x=319+j*41,r=clamp(n/100-j);
        c.fillStyle="#101328";c.fillRect(x-2,510,42,16);
        c.fillStyle="#75829d";c.fillRect(x-1,511,40,14);
        c.fillStyle="#202b46";c.fillRect(x,512,38,12);
        c.fillStyle=r===1?color:"#8ab0df";c.fillRect(x,512,r*38,12);
        c.fillStyle="#ffffff94";c.fillRect(x,512,r*38,3);
      }
      c.restore();
      const surge=g.spark[i],can=!g.fired[i]&&NightStage.spark(p);
      const word=surge?"ВСПЛЕСК "+Math.ceil(surge/Fight.hz):can?"ВСПЛЕСК ГОТОВ":"ИМПУЛЬС  "+Math.floor(n/100);
      label(word,(i?582-dx:378+dx),505+dy,11,surge||can?"#ffbb6f":color);
    }
  }
  return {behind,front,cinema,hud};
})();
