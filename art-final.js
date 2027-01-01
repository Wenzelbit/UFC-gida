// The match owns the clock. Rendering any age directly must also work for spectators.
const Finale=(()=>{
  let items,fx,poses;
  const lines=["ИДИ НАХРЕН, ПРИДУРОК!","ТЕБЯ УВОЛЯТ!","ТВОЁ МНЕНИЕ ЗДЕСЬ НЕ УЧИТЫВАЕТСЯ.","ДА ТЫ ДАЖЕ ПРИНТЕРУ ПРОИГРАЛ!","ВСЁ, СВОБОДЕН, ГЕНИЙ!"];
  const titles=["ДОСТУП ЗАКРЫТ","СКОРОСТЬ СВЕТА","ДЕРЖИ УСЫ","ПИЩЕВАЯ ЦЕПЬ","НЕЙРОСБОЙ","ДО ДНА","ПОСЛЕДНИЙ ТАКТ","ВСТРЕЧНАЯ ПОЛОСА","ПОД КОПЫТАМИ","ГОРЯЧИТЕЛЬНОЕ","ПЕНАЛЬТИ","МИНЗДРАВ ПРЕДУПРЕЖДАЛ","ИЗНУТРИ","МОЛОЧНЫЙ ВЗРЫВ","ВСМЯТКУ","ПО СОБСТВЕННОМУ","КАБАН","НИЗВЕРЖЕНИЕ","ОГНЕННЫЙ ГОЛ","ХОЧУ ЕЩЁ","РАЗДВОЕНИЕ","ТАРАН","ПОЛНЫЙ ОБОРОТ","ВОЗВРАТ ОТПРАВИТЕЛЮ","ГЛУБОКИЙ ВДОХ","УВОЛЕН"];
  function load(sheet,details,actors){
    fx=splitSheet(details);
    poses=splitSheet(actors,[[0,362,724,1086],[0,351,728,1077,1448]]);
    items=splitSheet(sheet,[[0,313,627,945,1254],[0,313,627,940,1254]]);
  }
  const {sin,cos,PI,round}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function stamp(img,x,y,h,dir=1,angle=0,width=1){
    if(h<=0)return;
    const w=round(h*img.width/img.height*width);
    c.save();c.translate(round(x),round(y));c.rotate(angle);c.scale(dir,1);
    c.drawImage(img,-w/2,-h/2,w,h);c.restore();
  }
  function shell(x,y,age,dir,flight=0){
    c.save();c.imageSmoothingEnabled=false;
    if(age<0)stamp(fx[6],x,y,43,1,dir*(.55+flight*.23));
    else if(age<4)stamp(fx[7],x,y,44,1,.6);
    else{
      const t=age-4;
      c.globalAlpha=clamp((44-age)/12);
      for(const d of [-1,1])stamp(fx[8],x+d*(12+t*2),y+t*t*.19-4*t,21,1,d*t*.13);
      for(let j=0;j<23;j++){
        const a=j*2.4,r=Math.min(t*6,32+j%7*6);
        rect(round(x+cos(a)*r),round(y+sin(a)*r+t*t*.079),4+j%4,6+j%6,j%3?"#ffb115":"#ffe6b591");
      }
    }
    c.restore();
  }
  function prop(n,...args){stamp(items[n],...args)}
  function line(x,y,X,Y,color,w=4){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function scatter(x,y,age,color,amount=58,power=1){
    if(age<0)return;
    const a=age/50;
    for(let j=0;j<amount;j++){
      const u=x+sin(j*41)*a*(80+j%11*19)*power;
      const v=y+360*a*a-a*(130+cos(j*32)*170)*power;
      const s=2+j%7;
      if(v<468)rect(round(u),round(v),s,s*1.6,color||["#7b081c","#f83237","#bc0d23"][j%3]);
      else if(!color)rect(round(x+sin(j*41)*(115+j%9*17)*power),466+j%12,s*2,4,"#830b21");
    }
  }
  function fire(x,y,h,t){
    for(let j=0;j<30;j++){
      const u=(j*31+t*3)%100/100;
      const s=round((1-u)*23+4);
      rect(round(x+sin(j*73+u)*42*(1-u*.58)),round(y-u*h),s,s*1.7,
        u>.68?"#ff3e10":u>.29?"#ff9212":"#fff679");
    }
  }
  function draw(){
    const t=Balance.duration.fatality-g.end,i=g.winner,id=g.ids[i],other=g.ids[1-i];
    const f=sprites[id],q=sprites[other],victim=impact[other],Y=470,X=625;
    const part=(a,b)=>clamp((t-a)/(b-a));
    const ease=(a,b)=>{const u=part(a,b);return u*u*(3-2*u)};
    const lerp=(a,b,u)=>a+(b-a)*u;
    const shake=g.events.slice().reverse().find(e=>e.kind==="final"&&["cut","hit","burst","bite"].includes(e.cue));
    const force=shake?Math.max(0,10-(g.tick-shake.tick)):0;
    c.imageSmoothingEnabled=false;
    const bg=c.createRadialGradient(480,350,10,480,350,540);
    bg.addColorStop(0,"#52041066");bg.addColorStop(1,"#070311ef");
    fullLayer(bg);
    const margin=(960-c.canvas.width)/2;
    for(let j=0;j<55;j++)rect((j*193+t*.42)%960,485-(j*41+t*(.4+j%3*.45))%435,3,4,j%2?"#ef4e2a99":"#feba5666");
    c.save();c.translate(sin(t*4)*force,cos(t*3)*force*.65);
    // Keep the getaway in the original stage coordinates.
    if(id!==16){
      c.translate(480,452);
      const zoom=1+.13*ease(0,59)-.13*ease(170,220);
      c.scale(zoom,zoom);c.translate(-480,-452);
      c.fillStyle="#13051291";
      c.beginPath();c.ellipse(476,474,343,15,0,0,2*PI);c.fill();
    }
    const hero=(x=300,n=0,y=Y,h=220,a=0,w=1)=>stamp(f[n],x,y-h/2,h,1,a,w);
    const foe=(x=X,y=Y,hurt=false,a=0,w=1)=>stamp(hurt?victim:q[0],x,y-110,220,-1,a,w);
    const step=(x,dir=1)=>stamp(walkFrame({id,walk:dir,dir,gait:t%20/20}).frame,x,Y-110,220,dir);
    const say=(s,x=480,y=193)=>label(s,x,y,29,"#ffdf95");
    // Split the actual opponent cel in source coordinates. Each piece keeps its scale.
    function piece(top,bottom,dx=0,dy=0,a=0,img=victim){
      if(bottom<=top)return;
      const h=220*(bottom-top),w=220*img.width/img.height;
      c.save();c.translate(X+dx,Y-220+220*top+h/2+dy);c.rotate(a);c.scale(-1,1);
      c.drawImage(img,0,img.height*top,img.width,img.height*(bottom-top),-w/2,-h/2,w,h);
      if(top)rect(-16,-h/2,32,5,"#af0828");
      if(bottom<1)rect(-16,h/2-5,32,5,"#e62831");
      c.restore();
    }
    function burst(at,color,dy=0){
      const a=clamp((t-at)/58);
      for(let j=0;j<6;j++){
        const d=j%2?1:-1;
        piece(j/6,(j+1)/6,d*a*(65+26*j),Math.min(199-36*j,dy*(1-a)+a*a*610-a*(240+j*48)),d*a*(4+j));
      }
      scatter(X,335+dy,t-at,color,99);
    }
    function bones(at,x=X){
      for(let j=0;j<9;j++){
        const u=clamp((t-at-j*2)/55);
        if(u>0)prop(j?6:5,x+(90+sin(j*41)*155)*u,Math.min(448+j%4*4,294-220*u+450*u*u),j?42:58,1,u*(j+3));
      }
    }
    function split(at,lift){
      // Hand-painted X-ray sequence. The two halves follow separate arcs.
      const k=t-at, y=360-lift, spread=ease(at,at+35);
      if(k<48){
        const halo=c.createRadialGradient(X,y,25,X,y,255);
        halo.addColorStop(0,k<0?"#126899":"#96132f");halo.addColorStop(1,"#04011b00");
        rect(X-260,y-260,520,520,halo);
      }
      if(k<0){
        stamp(fx[k<-10?0:1],X,y,235,-1);
        rect(X-105,y+100-(k+21)*10,210,3,"#aeffff");return;
      }
      if(k<4)rect(X-170,y-3,340,7,"#ffdfb6");
      if(k<76){
        const fall=ease(at+35,at+76);
        stamp(fx[k<19?2:4],X-94*spread,y-55-39*spread+fall*(415-y+94),114,-1,-spread*.5-fall*2);
        stamp(fx[3],X+94*spread,y+55+55*spread+fall*(418-y-110),119,1,spread*.55+fall);
      }else stamp(fx[5],X,430,89);
      scatter(X,y,k);
    }
    function burn(at,hell=false){
      const u=ease(at,at+70),drop=hell?235*ease(at+65,at+121):0;
      c.save();c.beginPath();c.rect(0,0,960,Y);c.clip();
      prop(4,X,360+drop,220);
      if(u<1)piece(0,1-u,0,drop);
      if(t<at+125)fire(X,Y,260*Math.sin(PI*part(at,at+125)),t);
      c.restore();
    }
    function hole(at){
      if(t<at){foe();return}
      c.save();c.beginPath();c.rect(0,0,960,540);c.moveTo(X+34,343);c.arc(X,343,34,0,PI*2);c.clip("evenodd");foe(X,Y,true);c.restore();
      c.strokeStyle="#a30520";c.lineWidth=7;c.beginPath();c.arc(X,343,34,0,2*PI);c.stroke();scatter(X,343,t-at);
    }
    switch(id){
    case 0:{
      hero(293,t<160&&t%14<6?1:0);
      rect(311,387,163,10,"#462b36");rect(382,397,10,72,"#302037");
      prop(0,393,347,81);
      rect(198,88,564,133,"#040e12f5");rect(198,88,564,4,"#42ffad");
      ["delete foe.legs;","delete foe.torso;","delete arena.foe;"].forEach((s,j)=>{
        c.font="bold 24px monospace";c.textAlign="left";c.fillStyle="#77ffb6";
        c.fillText(("0"+(j+1)+"   "+s.slice(0,Math.max(0,Math.floor((t-14-j*46)/2)))+(t%14<7?"_":"")),234,129+35*j);
        const age=t-61-j*46;
        scatter(X,411-j*67,age);
        if(age>=0&&age<20)scatter(X,411-j*67,age,"#55ffb0",32);
      });
      if(t<61)foe();else if(t<153)piece(0,t<107?.57:.22,0,0,0,q[0]);
      break;}
    case 1:{
      const x=300+535*ease(93,143);
      if(t<117)foe();else burst(117);
      if(t<143){
        for(let j=0;j<6;j++)fire(x-32*j,Y,Math.min(100,t)*(1-j*.13),t+j);
        const phase=Math.floor(t*.075+t*t*.00145);
        for(let j=2;j>=0;j--){
          c.globalAlpha=j?.14:1;
          stamp(poses[6+(phase+3-j)%3],x-j*34,371,198);
        }
      }
      else stamp(f[0],x,360,220,-1);
      break;}
    case 2:{
      const lift=82*ease(42,112),gap=80*ease(141,183);
      const n=t<26?0:t<117?1:2;
      stamp(poses[n],332,n===2?356:370,n===2?228:200);
      if(t<120)foe(X,Y-lift,t>42);else split(141,lift);
      for(const d of [-1,1]){
        const [mx,my]=[[395,316],[374,303],[319,283]][n];
        const reach=ease(6,43)*(1-ease(175,200));
        if(!reach)continue;
        c.beginPath();c.moveTo(mx,my);c.quadraticCurveTo(451,405+d*115,lerp(mx,X+d*gap,reach),lerp(my,354-lift+d*(31+gap),reach));
        c.strokeStyle="#22131a";c.lineWidth=13;c.stroke();c.strokeStyle="#955326";c.lineWidth=4;c.stroke();
      }break;}
    case 3:case 19:{
      const dog=id===3,x=315+244*ease(10,61);
      const bites=dog?[60,98,136]:[61,99];
      const count=bites.filter(b=>t>=b).length;
      if(!count)foe();else if(count<bites.length)piece(count/bites.length,1);
      for(const b of bites)scatter(X,286+bites.indexOf(b)*82,t-b);
      if(dog)stamp(actions[2][Math.floor(t/7)%3],x,408-119*(1-ease(54,141))-20*Math.abs(sin(t*.17)),125);
      else{hero(x-15,0,Y,220,.08*sin(t*.2),1+count*.31);if(t>120&&t<222)say("ХОЧУ ЕЩЁ!")}
      break;}
    case 4:
      hero();prop(11,477,153+sin(t*.08)*7,118);
      if(t>20&&t<154)say("ДА, ВЫ СОВЕРШЕННО ПРАВЫ",480,239);
      if(t<152)foe();else{burst(152);scatter(X,340,t-152,"#4eeaff")}break;
    case 5:{
      hero(330,1);prop(1,438,327,68,1,1.3);
      if(t<152){foe(X,Y,t>73,sin(t*.15)*.22*ease(41,98));for(let j=0;j<9;j++){const h=(174+sin(j*3.5)*50)*ease(71,111);c.beginPath();c.moveTo(533+j*20,Y);c.lineTo(539+j*20,Y-h);c.lineTo(562+j*20,Y);c.fillStyle=j%2?"#7eefff90":"#daf8ffab";c.fill()}}
      else burst(152,"#9dffff");
      break;}
    case 6:{
      const jump=sin(PI*part(56,145));
      if(t<145)foe(X,Y,t>=104);else burst(145);
      stamp(actions[7][t<56?Math.floor(t/8)%4:jump>.1?14:0],315+220*jump,363-140*jump,209,1,2*PI*ease(56,104));break;}
    case 7:
      hero(194);if(t<122)foe();else burst(122);
      c.save();c.translate(-500+1450*part(55,178),95);M5.draw(c,Balance.stats.m5Ticks-78,0);c.restore();break;
    case 8:{
      const x=250+492*ease(83,176);
      if(t<146)foe(X,Y,t>61);else burst(146);
      stamp(extras[5+Math.floor(t/7)%4],x,342,256);
      if(t<111)line(x+25,302,X,330,"#c18a51",5);break;}
    case 9:{
      hero(310,t<74?1:0);const a=part(20,62);
      if(t<62)prop(1,410+214*a,321-135*sin(PI*a),85,1,8*a);
      if(t<93)foe(X,Y,t>=62);else burn(93);
      if(t>=62&&t<93)prop(7,417+215*part(62,93),342,64,-1);break;}
    case 10:case 22:{
      const kick=id===10,at=kick?97:141,a=part(at,at+69);
      const x=300+202*ease(20,at-8);
      if(t<at-8)step(x);else hero(x,kick&&t<119?2:!kick&&t<at?1:0,Y,220);
      if(t<at&&kick)foe();
      else{
        piece(.22,1,0,0,0,q[0]);
        piece(0,.22,a*(kick?267:107),Math.min(178,585*a*a-394*a),a*9+(kick?0:PI*4*ease(68,141)),q[0]);
        scatter(X,294,t-at);
      }break;}
    case 11:{
      const u=ease(21,62),fall=ease(115,151);
      hero(380,t<65?1:0);stamp(q[0],X,360+73*fall,220,-1,fall*1.55);
      prop(2,472+124*u,315-26*u+165*fall,34,1,.48);
      if(t>=61&&t<158)scatter(X,300,t-61,"#bdce9666",33,.65);
      break;}
    case 12:{
      const u=ease(12,46);if(t<142)hero(310+308*ease(43,94),0,Y,220-164*u);
      if(t<142)foe(X,Y,t>=94,sin(t)*.05,1+ease(95,142)*.37);else burst(142);
      if(t>141)hero(X,0,Y-126*sin(PI*part(142,195)),56+164*ease(153,196));break;}
    case 13:
      hero(290);prop(3,395,363,113);
      if(t>44&&t<152)for(let k=0;k<6;k++)line(421,326+k*6,X,300+k*20,"#fffbea",4);
      if(t<152){foe(X,Y,t>44,0,1+.63*ease(56,152));if(t>97)scatter(X,306,t-97,"#fffcec",51)}
      else {burst(152,"#fff");scatter(X,384,t-152,"#fff",98,1.65)}break;
    case 14:{
      const head=other===11;
      hero(300+244*ease(12,70),t<65?0:head?1:3);
      if(t<130)foe(X,Y,t>=70);
      else{if(head)piece(.23,1);else{piece(0,.55,-39,45,-.5);piece(.66,1)}
        scatter(X,head?280:385,t-130);if(t<153)prop(7,X,head?280:385,90)}
      break;}
    case 15:{
      hero(322,t>17&&t<129?1:0);const x=X+465*ease(107,244);
      if(t>20&&t<209)label(lines[g.insult??0],480,186,26,"#ffdb98");
      if(t<107)foe();else{
        stamp(walkFrame({id:other,dir:1,walk:1,gait:t%38/38}).frame,x,360,220,1,.08);
        for(let j=0;j<6;j++)rect(x+31,289+(t*3+j*21)%117,4,9,"#7ce4ff");
      }break;}
    case 16:FlightArt.trunk({owner:i,age:Math.min(t,288)});break;
    case 17:
      stamp(priest[7],313,360,220);prop(13,390,367,96,1,.3*sin(t*.12));
      fire(X,478,54,t);
      if(t<86)foe();else burn(86,true);break;
    case 18:{
      const u=part(78,114),x=402+223*u+347*part(114,164);
      if(t<77)stamp(kuzin[4],300,360,220);else hero(308,t<102?2:0);
      if(t>27&&t<75)scatter(387,320,t-27,"#fad590",38,.6);
      hole(114);if(t>=75&&t<159)prop(7,x-24,364-21*u,90,-1);
      prop(8,x,364-21*u,60,1,t*.16);break;}
    case 20:{
      stamp(poses[t<38?3:t<149?4:5],250,360,220);const spread=92*ease(149,194),lift=97*ease(46,114);
      for(const d of [-1,1]){
        const x=X+d*(92+spread)-395*(1-ease(0,50));
        const y=147+sin(t*.2)*4;
        prop(10,x,y,76);
        if(t>45&&t<185)for(const side of [-1,1])line(x,y+24,X+side*47+d*spread,360-lift+d*(76+spread),"#c1cbd9",3);
      }
      if(t<128)foe(X,Y-lift,t>46);else split(149,lift);break;}
    case 21:{
      const x=285+543*ease(48,154);
      hole(100);hero(x,0,Y,220,1.18*sin(PI*part(40,157)));break;}
    case 23:{
      hero();const drop=ease(36,91);
      if(t<91)foe();else if(t<135)foe(X,Y,true);
      if(t<91)stamp(walkFrame({id:25,walk:1,dir:1,gait:t%25/25}).frame,898-151*drop,360,220,-1);
      if(t<135)prop(12,X,-147+510*drop,286);
      else{burst(135);prop(12,X+210*ease(135,197),414-218*sin(PI*part(135,197)),105,1,t*.12)}
      if(t>49&&t<194)say("ЗАКАЗ ОТМЕНЁН • ВЕРНУТЬ ОТПРАВИТЕЛЮ",480,142);break;}
    case 24:{
      const u=ease(38,116);
      hero(343);
      if(t<116)stamp(victim,X-228*u,360-62*u,220*(1-u),-1,u*7);
      if(t>=145)bones(145,475);
      else if(t>38)for(let j=0;j<6;j++)line(385,296,530+(j*34-t*4)%125,289+j*19,"#ece4da8c",3);
      break;}
    case 25:
      stamp(poses[t<62?9:t<142?10:11],350,360,220);
      if(t>=63&&t<179)say("УВОЛЕН!",512,181);
      if(t<132)foe(X,Y,t>=63);else burst(132);break;
    }
    c.restore();
    // Framing above the stage stays clean even during a high launch.
    rect(margin,0,c.canvas.width,42,"#07030a");rect(margin,496,c.canvas.width,44,"#07030a");
    if(t<216){
      const size=Math.min(23,550/titles[id].length);
      label(titles[id],480,30,size,"#fbd399");
      rect(0,40,960*t/216,2,"#f33623");
    }
    if(t>=216){
      const u=ease(216,236);
      c.save();c.globalAlpha=u;
      const ink=c.createLinearGradient(0,-89,0,4);
      ink.addColorStop(0,"#fff4c2");ink.addColorStop(.43,"#ff6841");ink.addColorStop(1,"#930017");
      c.translate(480,157);c.scale(1.45-.45*u,1.45-.45*u);
      c.shadowColor="#b6021b";c.shadowBlur=22;label("FATALITY",0,0,97,ink);
      c.shadowBlur=0;label(Fight.names[id]+"   /   "+titles[id],0,46,24,"#ffdc9b");c.restore();
    }
  }
  return {load,draw,shell};
})();
