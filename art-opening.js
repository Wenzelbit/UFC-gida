// Camera and actors are sampled by simulation tick. No wall-clock timers or RNG.
const Arrivals=(()=>{
  let objects,poses,beats;
  function load(...sheets){
    [objects,poses,beats]=sheets.map(s=>{
      const edges=n=>[0,1,2,3,4].map(i=>Math.round(i*n/4));
      return splitSheet(s,[edges(s.width),s===sheets[2]?[0,305,618,936,1254]:edges(s.height)]);
    });
  }
  const {sin,cos,PI,round}=Math;
  const unit=n=>Math.min(1,Math.max(0,n));
  const ease=(t,a,b)=>{const u=unit((t-a)/(b-a));return u*u*(3-2*u)};
  function stamp(im,x,y,h,d=1,angle=0){
    if(h<1)return;
    const w=round(h*im.width/im.height);
    c.save();c.translate(round(x),round(y-h/2));c.scale(d,1);c.rotate(angle);
    c.drawImage(im,-round(w/2),-round(h/2),w,round(h));c.restore();
  }
  function haze(x,y,r,ink){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,ink);glow.addColorStop(1,"transparent");
    rect(x-r,y-r,r*2,r*2,glow);
  }
  function dust(t,x,y,fire=false){
    if(t<0||t>115)return;
    c.save();c.globalAlpha=.95*(1-ease(t,19,115));
    for(let n=0;n<65;n++){
      const dx=sin(n*78)*Math.sqrt(t)*38,dy=(n%9+1)*t*.31;
      const s=6+n%5*5+t*.35;
      rect(round(x+dx),round(y-dy),s*1.6,s,fire?["#ffbd42","#ec4716","#a2211a"][n%3]:"#d8dadc80");
    }
    c.restore();
  }
  function scene({id,t,cue,seat}){
    const u=(a,b)=>ease(t,a,b), beat=sin(t*.13),f=sprites[id],step=round(t/7)%4;
    const prop=(n,...args)=>stamp(objects[n],...args);
    const pose=(n,...args)=>stamp(poses[n],...args);
    const idle=(x=480,y=470,d=1)=>stamp(f[0],x,y,224+2*beat,d);
    const walk=(x,y=470,d=1)=>stamp(walkFrame({id,walk:d,dir:d,gait:(t%30)/30}).frame,x,y,224,d);
    const turn=(x,start)=>t<start+22?walk(x+45*u(start,start+22)):idle(x+45);
    const crowd=(ids,y=431)=>ids.forEach((v,j)=>stamp(sprites[v][Math.floor(t/24+j)%3===1?1:0],228+j*117,y+6*sin(t*.2+j),162,j>2?-1:1));
    switch(id){
      case 0:case 2:{
        const x=-330+765*(1-(1-unit(t/73))**3);
        prop(id?1:0,x,457,181);
        haze(x+235,394,80,"#ffeeafb0");dust(t-61,x-190,447);
        if(t>67){
          const a=u(68,99);
          if(t<96)pose(id?13:12,x-10+a*43,439+31*a,148+44*a);
          else turn(471,96);
        }break;
      }
      case 1:{
        for(let j=3;j>=0;j--){
          const a=t-5*j;
          c.globalAlpha=j?.14:1;
          const x=38+444*ease(a,-25,104);
          if(a<88&&step%2===0)pose(14,x,458,198);
          else if(a<115)walk(x,469);else idle(x);
        }dust(t-92,420,461);break;
      }
      case 3:{
        const x=40+435*u(-15,83);
        if(t<109)stamp(actions[2][t>77?0:step%3],x,466-6*Math.abs(beat),129);
        else if(t<120)stamp(f[3],x,470,166);else idle(x);
        if(t>77&&t<111)for(let j=0;j<3;j++)rect(x+107+j*9+beat*6,368-j*11,5,4,"#e3ffba");
        break;
      }
      case 4:{
        const y=156+10*beat,x=130+350*u(0,63);
        haze(x,y,155,"#3ceaf5af");prop(12,x,y+44,100);label("AI",x,y+23,45,"#5effff");
        for(let j=0;j<30;j++){
          const a=1-u(13+j*2,65+j*2),dx=a*230*sin(j*91),dy=-a*196;
          c.save();c.translate(dx,dy);c.beginPath();c.rect(345,240+j*8,280,8);c.clip();idle();c.restore();
          if(a)rect(390+dx,242+j*8+dy,180,3,"#55effd");
        }break;
      }
      case 5:
        for(const d of [-1,1]){
          c.save();c.filter=d===1?"sepia(1) brightness(.66)":"grayscale(1) brightness(.55)";
          stamp(t<88&&step%2?poses[10]:f[0],470+d*(145+137*u(65,116)),430,188,-d);c.restore();
        }
        if(t<72)stamp(step%2?poses[10]:f[1],470,465,224);
        else turn(441,82);break;
      case 6:
        crowd([1,4,0,9,13]);
        for(let j=0;j<3;j++)haze(290+200*j+beat*50,160,230,["#dd397455","#683ded67","#08fff544"][j]);
        if(t<103)stamp(actions[7][[0,1,3,2,11,1][Math.floor(t/8)%6]],478,469,220);
        else idle();break;
      case 7:
        c.save();c.translate(152,4);M5.draw(c,Balance.stats.m5Ticks-195-t,0);c.restore();
        if(t<219)idle(561,470,-1);else if(t<273)walk(561+72*u(219,274));else idle(633);
        break;
      case 8:
        prop(10,281,469,153);
        if(t<69){
          pose(6,425,463,175,-1);
          rect(329,282+32*u(18,53),48,20,"#c06a39");
        }else if(t<151){
          const n=Math.floor(t/7)%4;
          stamp(extras[5+n],395+164*u(69,151),465,[240,269,266,244][n]);
        }else stamp(extras[6],559,465,269);
        break;
      case 9:
        prop(11,319,463,271);
        if(t<81)pose(4,453,467,196);
        if(t>=81){
          const x=452+142*u(81,172);
          if(t<172)walk(x);else idle(x);
          c.save();c.translate(x+55,309+beat*4);c.rotate(.32);
          rect(-6,-21,12,22,"#6bbc81");rect(-12,-2,24,49,"#246347");rect(-11,9,22,25,"#edcc92");c.restore();
        }
        break;
      case 10:
        if(t<93)walk(217+253*u(0,93));
        else if(t<225)pose(9,470,470,220);else stamp(f[1],500,470,220);
        break;
      case 11:
        if(t<95)pose(11,470,468,222);
        else stamp(actions[1][2],473,467,221);
        for(let j=0;j<22;j++){
          const a=(t+j*4)%88;
          rect(538+sin(a*.12)*14+a*.38,291-a*1.6,5+a*.1,6,"#eeeef599");
        }break;
      case 12:{
        prop(7,360,470,302);
        const a=u(45,115);
        if(t<47)pose(5,360,266,179);
        else if(t<115)stamp(f[3],360+139*a,266+204*a-49*sin(a*PI),164);
        else idle(499);
        dust(t-115,495,462);break;
      }
      case 13:
        prop(3,405,455,318);
        stamp(actions[0][8],263,449,135);stamp(actions[0][8],685,448,154,-1);
        if(t<105)walk(370+134*u(0,105),429+41*u(0,105));else pose(15,504,470,225);
        break;
      case 14:
        if(t<95){
          const n=[0,1,2,3,3,2,1,0,1,2,3,3][Math.floor(t/8)];
          stamp(beats[8+n],480,469,[221,212,214,267][n]);
        }
        else {idle();prop(9,480,228+247*u(95,121),86,.99,.14*(1-u(95,124)));dust(t-119,469,458);}
        break;
      case 15:{
        if(t<53)pose(0,369,470,224);
        else if(t<128){
          const n=t<66?0:t<79?1:t<92?2:3;
          stamp(beats[4+n],375+20*u(55,93),470,[224,167,191,244][n]);
        }else idle(395);
        const a=u(75,149);prop(6,504+a*420,470-218*sin(PI*a),138,1,4.2*a);
        if(t>=75)for(let j=0;j<11;j++)rect(412+a*390+sin(j)*a*170,351-308*sin(a*PI)+j*12,32,14,"#fff4d6");
        break;
      }
      case 16:
        FlightArt.trunk({age:Math.min(t+43,155),owner:seat},{id:4,x:369,y:0});
        break;
      case 17:{
        const a=u(16,123);haze(480,119,475,"#ffed91");
        for(let j=-4;j<=4;j++){c.save();c.translate(480,15);c.rotate(j*.089);rect(-10,0,20,660,"#fff8cd44");c.restore();}
        stamp(f[0],480,10+459*a,224);
        for(const d of [-1,1])prop(12,480+d*(80+292*a),271+8*beat,198,d);
        dust(t-116,480,461);break;
      }
      case 18:{
        const x=-416+809*(1-(1-unit(t/88))**3);
        const h=545*paz.height/paz.width;
        stamp(paz,x,463,h);c.drawImage(route,x-203,485-h,220,30);
        dust(t-76,389,456);dust(t-91,517,456);
        if(t>88)haze(518,339,230,"#fff5dc");
        if(t>111&&t<169)walk(476+76*u(111,169));else if(t>=169)idle(552);
        break;
      }
      case 19:
        prop(t<87?4:5,393,465,323);
        if(t<80)pose(2,493,466,227);else turn(493,81);
        break;
      case 20:{
        const a=u(0,88),b=u(84,131);
        if(t<88)FlightArt.fly({x:85+344*a,y:267-117*a,dir:1},0);
        else if(t<131)stamp(f[3],429+93*b,320+150*b-85*sin(b*PI),185);
        else idle(522);
        dust(t-129,520,461);break;
      }
      case 21:{
        const a=unit(t/77);
        if(t<77)prop(15,86+393*a,474*a*a,228);
        if(t>=77){haze(477,415,325,"#ff5b11");idle();}
        dust(t-77,481,457,true);dust(t-85,478,461);break;
      }
      case 22:
        crowd([17,2,11,15,16],410);
        if(t<67){
          stamp(beats[12],388,441,208);
          for(let j=0;j<4;j++)label("♪",334+40*j,228-(t+j*19)%58,22,"#fff4be");
        }else if(t<143){
          const n=Math.min(3,Math.floor((t-67)/19));
          stamp(beats[12+n],388+113*u(67,143),441+29*u(67,143),221);
        }else if(t<190)walk(501+62*u(143,190));else idle(563);
        break;
      case 23:
        stamp(Crew.courier(),80+316*u(0,99)-280*u(120,197),464,185,t<118?1:-1);
        idle(533,470,t<118?-1:1);
        rect(386+83*u(94,117),346,67,61,"#ffd042");label("…",421+83*u(94,117),375,29);
        break;
      case 24:{
        const a=u(46,156),x=129+675*u(-9,113);
        prop(2,x,190,103);label("ХАБАРОВСК — КАЛУГА",x,128,16,"#ffe6ab");
        if(t>=46&&t<156)pose(8,379+109*a+sin(t*.09)*23,129+337*a,252);
        else if(t>=156)idle();
        dust(t-155,480,456);break;
      }
      case 25:{
        const a=u(0,143),x=45+492*a,y=280+177*a+11*beat;
        prop(13,x-103,530,360-207*a);prop(14,x,y+12,23,1,.12*beat);
        stamp(f[0],x,y,215,1,.08*beat);
        dust(t-107,x,452);break;
      }
    }
  }
  function draw(w,h){
    const shot=Balance.shotAt(g);
    if(!shot)return false;
    const {t,id,seat,remaining,cue,duration,length}=shot;
    const left=(960-w)/2,top=(540-h)/2;
    const wash=col=>rect(left,top,w,h,col);
    const reveal=ease(52-remaining,0,52);
    c.imageSmoothingEnabled=false;
    wash("#0e0913");
    c.save();
    const push=ease(t,0,cue+45),z=remaining<=52?1+.24*(1-reveal):1.06+.23*push;
    c.translate(480,350);c.scale(z,z);c.translate(-480, -350);
    const bg=Crew.backdrop(g.arena);
    if(bg.naturalWidth){
      if(g.arena>=1&&g.arena<=3)c.drawImage(bg,left,top-(g.arena-1)*h,w,3*h);
      else{
        const fit=Math.max(w/bg.width,h/bg.height);
        c.drawImage(bg,480-bg.width*fit/2,270-bg.height*fit/2,bg.width*fit,bg.height*fit);
      }
    }
    drawScenery(c,g.arena,g.tick,id===6);
    if(remaining<=52){
      g.players.forEach(fighter);
      c.restore();c.globalAlpha=1-reveal;wash("#fff2c9");c.globalAlpha=1;
    }else{
      rect(-w,-h,3*w,3*h,"#16091d62");
      haze(476,302,330,seat?"#67c6ff6a":"#ff944566");
      scene(shot);
      c.restore();
      const close=ease(t,cue+13,cue+51)*(1-ease(t,length-51,length-15));
      if(close>0&&id!==9){
        const d=seat?-1:1;
        c.save();c.translate(480,0);c.scale(d,1);
        c.translate(-480+(1-close)*530,0);
        const grad=c.createLinearGradient(497,0,944,0);
        grad.addColorStop(0,"#09061000");grad.addColorStop(.52,"#100918d9");grad.addColorStop(1,"#04040c");
        rect(497,0,w,540,grad);
        c.beginPath();c.moveTo(736,0);c.lineTo(1300,0);c.lineTo(1300,540);c.lineTo(554,540);c.closePath();c.clip();
        rect(550,0,850,540,seat?"#113556":"#55171a");
        haze(785,194,249,"#ffbe6b91");
        const size=436+26*ease(t,cue,length);
        c.translate(846,286);c.scale(-1,1);
        if(id===18){
          const age=t-cue;
          const face=beats[age<61?0:age<84?1:age<103?2:3];
          stamp(face,0,211,408+15*ease(age,60,106));
        }else c.drawImage(photos[id],-size/2,-size/2,size,size);
        c.restore();
      }
      const vignette=c.createLinearGradient(0,0,0,540);
      vignette.addColorStop(0,"#060414ac");vignette.addColorStop(.3,"#00000000");
      vignette.addColorStop(.68,"#00000000");vignette.addColorStop(.93,"#070410");
      rect(left,0,w,540,vignette);
      const friend=id===7&&t>=24&&t<265;
      const line=friend?Balance.lines[26]:t>=cue&&t<cue+duration+9?Balance.lines[id]:"";
      if(line)label(line,480,469,Math.min(27,1390/line.length),"#fff0d0");
      if(id===11&&t>=length-216)label("ЖДЁМ ОЛЕСЮ  •  "+Math.ceil((length-t)/72),480,469,22,"#ffdd9e");
      const x=seat?889:71;
      label(Fight.names[id],x,105,33,"#ffdb98",seat?"right":"left");
      rect(seat?889-161*push:71,118,161*push,3,"#f98540");
      c.globalAlpha=1-ease(t,0,17);wash("#090613");c.globalAlpha=ease(t,length-16,length);
      wash(remaining<75?"#fff2c9":"#090613");c.globalAlpha=1;
    }
    const bar=round(42*(1-reveal));
    rect(left,top,w,bar-top,"#080610");rect(left,540-bar,w,bar-top,"#080610");
    if(remaining>52)label("ПРОПУСТИТЬ  »",928,527,16,"#d4c6b5","right");
    return true;
  }
  return {draw,load,aim:()=>poses[7]};
})();
