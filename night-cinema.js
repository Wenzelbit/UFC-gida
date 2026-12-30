// Four painted shots per performance. Breaks are fractions of the existing
// cut duration, so live actions, protected scenes and replays share the clock.
const NightCinema=(()=>{
  // end of eyes, head turn, windup | slope in 1/1000 | ink | accent
  const films=[
    [22,44,58,-48,"#ff3430","spark"], [32,43,61,42,"#ffbd12","clock"],
    [20,39,55,-36,"#499aff","spark"],[17,35,59,-65,"#35d9ff","claw"],
    [27,43,56,48,"#dc79ff","die"],[24,50,67,-44,"#14f8e9","drop"],
    [15,34,49,-62,"#36ff8e","swing"],[29,42,60,-34,"#ff1635","claw"],
    [27,43,55,48,"#ffaf3e","swing"],[18,38,53,-44,"#50e7ff","ice"],
    [25,47,63,38,"#ffab25","swing"],[18,32,49,-63,"#ff379c","pixel"],
    [22,38,60,37,"#ff8b22","spark"],[25,46,59,-35,"#c9eeff","drop"],
    [23,45,68,31,"#ff8550","paper"],[31,48,61,-56,"#ffd83d","claw"],
    [18,39,56,45,"#408cff","chip"],[31,51,69,-32,"#ffe97b","star"],
    [20,40,56,-47,"#ff72c2","drop"],[24,41,57,-60,"#ffd071","spark"],
    [27,47,62,-55,"#ff4a14","claw"]
  ];
  const index=(id,alt)=>alt&&id===8?19:alt&&id===14?20:id;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  function shot(k,t,duration){
    const [look,turn,build]=films[k];
    const a=Math.round(look*duration/100),b=Math.round(turn*duration/100),c=Math.round(build*duration/100);
    const n=t<a?0:t<b?1:t<c?2:3;
    const age=t-[0,a,b,c][n],span=[a,b-a,c-b,duration-c][n];
    return {n,age,u:clamp(age/Math.max(1,span-1)),burst:t-c};
  }
  function shard(c,x,y,len,thickness,color){
    c.fillStyle=color;c.beginPath();c.moveTo(x,y);
    c.lineTo(x+.23*len,y-thickness);c.lineTo(x+len,y);
    c.lineTo(x+.12*len,y+thickness*.42);c.closePath();c.fill();
  }
  // Motifs live at the sides of the cut. Leave the expression in the
  // middle, even during two simultaneous activations on the same tick.
  function fragment(c,shape,color,size,j){
    c.scale(size,size);
    c.fillStyle=color;c.strokeStyle="#fff6d7";c.lineWidth=.14;
    if(shape==="die"){
      c.fillRect(-.9,-.9,1.8,1.8);c.strokeRect(-.9,-.9,1.8,1.8);
      c.fillStyle="#401a58";
      for(let a=-1;a<=1;a++){c.beginPath();c.arc(a*.48,a*.48,.18,0,Math.PI*2);c.fill();}
    }else if(shape==="clock"||shape==="chip"){
      c.beginPath();c.arc(0,0,.91,0,Math.PI*2);c.fill();c.stroke();
      c.strokeStyle="#151939";c.lineWidth=.12;
      c.beginPath();
      if(shape==="clock"){c.moveTo(0,-.75);c.lineTo(0,0);c.lineTo(.64,.25);}
      else{c.setLineDash([.34,.17]);c.arc(0,0,.68,0,Math.PI*2);}
      c.stroke();
    }else if(shape==="paper"||shape==="pixel"){
      c.fillStyle=j%3?color:"#ffeeca";c.fillRect(-.9,-.6,1.8,1.2);
      if(shape==="paper"){c.fillStyle="#f54733";c.fillRect(.31,.09,.38,.35);}
    }else if(shape==="swing"){
      c.beginPath();c.arc(0,2.1,2.1,-2.62,-.51);c.quadraticCurveTo(0,.41,-1.82,1.04);c.fill();c.stroke();
    }else if(shape==="star"){
      shard(c,-2,0,4,.32,color);c.rotate(Math.PI/2);shard(c,-2,0,4,.3,"#fff");
    }else if(shape==="drop"||shape==="ice"){
      c.beginPath();c.moveTo(-1.7,0);c.lineTo(.2,-.55);
      if(shape==="drop")c.bezierCurveTo(1,-.48,1,.48,.2,.55);
      else{c.lineTo(1,0);c.lineTo(.2,.55);}
      c.closePath();c.fill();c.stroke();
    }else{
      const count=shape==="claw"?3:1;
      for(let b=0;b<count;b++)shard(c,-1.5,b*.37,3.8,.18,b===1?"white":color);
    }
  }
  function draw(c,g,cut,k,sheet,pair,side){
    const {d,t,duration,name}=cut;
    const {n,age,u,burst}=shot(k,t,duration);
    const [,,,slope,color,shape]=films[k];
    const wide=!!g.scene,high=!wide&&g.players.some(p=>p.y>62);
    const open=ease((t+1)/3)*ease((duration-t)/4);
    const w=wide?1000:pair?451:high?480:655;
    const h=wide?277:pair?120:high?107:159;
    const mid=pair?480+side*237:wide?480:480-d*(high?196:126);
    const y=wide?249:high?151:g.teams?192:175;
    const tilt=pair?slope*.00058:slope*.001;
    const peak=burst>=0?1-ease(burst/5):0;
    const x=mid-d*(1-open)*w*.15+d*peak*4;
    const hw=w/2,hh=h*.5*open;
    c.save();
    if(wide){
      c.fillStyle="rgba(8,3,17,"+(.67*open)+")";c.fillRect(0,0,960,540);
    }
    c.translate(x,y);c.scale(d,1);c.transform(1,tilt,0,1,0,0);
    c.save();
    const slash=wide?59:pair?12:29;
    c.beginPath();c.moveTo(-hw+slash,-hh);c.lineTo(hw+slash,-hh);
    c.lineTo(hw-slash,hh);c.lineTo(-hw-slash,hh);c.closePath();
    c.lineJoin="bevel";
    c.strokeStyle="#0a071b";c.lineWidth=11;c.stroke();
    c.strokeStyle=color;c.lineWidth=4;c.stroke();
    c.clip();
    // Always use a clean interior crop of a single drawing, including
    // when the artwork has a thin dividing line between adjacent shots.
    const top=Math.round(sheet.height*n/4)+5;
    const bottom=Math.round(sheet.height*(n+1)/4)-5;
    const sw=sheet.width,sh=bottom-top;
    const scale=Math.max((w+slash*2+4)/sw,(h+4)/sh)*
      (1+[.025,.015,.022,.005][n]+(n===0?.085*ease(u):n===3?.09*(1-ease(u)):.02*(1-ease(u))));
    const dw=sw*scale,dh=sh*scale;
    const drift=(dw-w-2*slash)*.16*(1-ease(u)*2)*(n===0?1:-1);
    c.drawImage(sheet,0,top,sw,sh,-dw/2+drift,-dh/2,dw,dh);
    if(n===0||n===3){
      const f=clamp((age+1)/(n===0?6:9)),pos=w*(f*1.6-.81);
      c.save();c.transform(1,0,-.64,1,pos,0);
      const glint=c.createLinearGradient(-68,0,30,0);
      glint.addColorStop(0,"#ffffff00");glint.addColorStop(.7,"#fffae45e");glint.addColorStop(1,"#ffffff00");
      c.fillStyle=glint;c.fillRect(-68,-h,98,h*2);c.restore();
    }
    if(!age&&n===3){c.fillStyle="#ffeec259";c.fillRect(-w,-h,2*w,2*h);}
    for(let i=0;i<38;i++){
      const side=i%2?1:-1,z=(i*41+t*31)%231;
      const yy=side*(.29+(i*157%215)/1000)*h;
      const xx=(i*131+t*32)%(w+251)-hw-230;
      shard(c,xx,yy,40+z,1+i%3,i%4?"#fff6db93":"#2211209a");
    }
    c.restore();
    for(const dir of [-1,1]){
      const line=dir*(hh+3);
      shard(c,-hw-dir*slash-35,line,w*.78,1.8,"#fffee9");
      shard(c,hw-dir*slash+36,line+dir*4,-w*.49,2.4,color);
    }
    if(burst>=-2){
      const life=clamp((burst+2)/10);
      c.globalAlpha=open*(1-life*.81);
      for(let j=0;j<(pair?5:10);j++){
        const side=j%2?1:-1,yy=(j*19%11-5)*.11;
        c.save();c.translate(side*w*(.26+(j*13%9)*.021+.155*life),yy*h*(.8+life*.49));
        c.rotate((life*(.7+(j%4))+j*.44)*side);
        fragment(c,shape,color,(wide?9:pair?3:5)*(1+j%4*.19),j);
        c.restore();
      }
    }
    c.restore();
    if(open<.44)return;
    const size=wide?27:pair?14:18;
    c.save();c.translate(mid-d*w*(wide?.115:pair?.07:.18),y+hh+(wide?7:pair?-3:-9));
    c.transform(1,tilt*d,-.16,1,0,0);
    c.font=size+"px Russo, sans-serif";c.textAlign="center";c.textBaseline="middle";
    const title=name.toUpperCase(),len=Math.min(w*.71,c.measureText(title).width)+38;
    c.fillStyle="#100c20";c.fillRect(-len/2,-size*.84,len,size*1.62);
    c.fillStyle=color;c.fillRect(-len/2,-size*.84,6,size*1.62);
    c.fillRect(-len/2,size*.78,len*ease(t/8),2);
    c.fillStyle="#fff7df";c.fillText(title,0,0,w*.71);
    c.restore();
  }
  // Match cut: the same particles cross the lower edge of the portrait
  // and continue outwards on the stage behind the actor. A real opponent
  // can still move or interrupt a live cast during this short accent.
  function release(c,p,cut,start,duration){
    const t=cut.age-start;
    if(t<0||t>=duration+17||p.stun||p.effects.hide||p.buff==="ghost")return;
    const k=index(cut.id,cut.alt),[,,,slope,color,shape]=films[k];
    const {burst}=shot(k,t,duration);
    if(burst<0||burst>23)return;
    const b=burst/23,u=1-(1-b)**3;
    const r=31+u*194,height=(p.small?54:p.big?146:104);
    const dir=cut.direction||1;
    c.save();c.translate(p.x,470-p.y);c.scale(dir,1);
    // Expanding pressure wave at the feet with a second, slower crest.
    for(let n=0;n<2;n++){
      const radius=r*(n?.66:1);
      c.globalAlpha=(1-b)**2*.82;
      c.beginPath();c.ellipse(0,0,radius,radius*.14,0,0,Math.PI*2);
      c.strokeStyle=n?"#fffce7":color;c.lineWidth=n?3:7;c.stroke();
    }
    c.translate(0,-height);
    if(burst<11){
      const size=89+u*180;
      const light=c.createRadialGradient(0,0,7,0,0,size);
      light.addColorStop(0,"#fffeed");light.addColorStop(.51,color+"a6");light.addColorStop(1,color+"00");
      c.globalAlpha=.89*(1-burst/11);c.fillStyle=light;
      c.fillRect(-size,-size,size*2,size*2);
    }
    // Sweep from behind the shoulders, past each side of the silhouette.
    for(let j=0;j<17;j++){
      const theta=(j*2.39996+slope*.01)+b*(j%2?1:-1)*.52;
      const distance=63+r*(.45+(j*17%12)*.075);
      const x=Math.cos(theta)*distance,y=Math.sin(theta)*distance*.83;
      if(y>height-2)continue;
      c.save();c.globalAlpha=.95*(1-b*b);
      c.translate(x,y);c.rotate(theta);
      if(j%3===0)shard(c,-distance*.34,0,44+u*49,2.4*(1-b),j%2?"#fff8d8":color);
      else{
        c.rotate((j%2?1:-1)*u*1.6);
        fragment(c,shape,color,(4+j%5)*(1-b*.46),j);
      }
      c.restore();
    }
    c.restore();
  }
  function play(c,g,live,images){
    const slots=live.map(({id,alt})=>index(id,alt));
    if(slots.some(k=>!images.has("cinema"+k)))return false;
    for(const [j,cut] of live.entries()){
      const k=slots[j];
      const side=live.length===1?0:live[0].d===live[1].d?(j?1:-1):-cut.d;
      draw(c,g,cut,k,images.get("cinema"+k),live.length>1,side);
    }
    return true;
  }
  return {play,shot,index,films,release};
})();
if(typeof module!=="undefined")module.exports=NightCinema;
