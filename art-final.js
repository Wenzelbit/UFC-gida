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
    // Stepped tongues share a solid core at ignition, breaking into sparks at the tips.
    const phase=Math.floor(t/3);
    for(let j=-15;j<=15;j++){
      const n=1-Math.abs(j/16)**3;
      const peak=h*n*(.82+.13*sin(phase*.6+j*.94)+.05*cos(j*4-phase));
      for(let k=0;k<peak;k+=8){
        const u=k/peak,wind=round(2*u*sin(phase*.5+k*.07+j*.21));
        const glow=u+.18*(1-n)+.06*sin(j+phase+k*.04);
        rect(x+8*(j+wind),y-k-8,9,9,glow>.88?"#b21e10":glow>.66?"#fc4811":glow>.41?"#ff9514":glow>.2?"#ffdf45":"#fff7b2");
      }
      if(peak>38&&j%2)rect(x+j*8,y-peak-12-(phase*7+j*3)%29,6,9,"#ffa229");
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
    const say=(s,x=480,y=193)=>t<216&&label(s,x,y,29,"#ffdf95");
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
      const drop=hell?235*ease(at+65,at+121):0;
      c.save();c.beginPath();c.rect(0,0,960,Y);c.clip();
      const blaze=ease(at,at+13)*(1-ease(at+42,at+114));
      if(t<at+24)foe(X,Y,true);
      else prop(4,X,360+drop,220);
      if(blaze>0){
        if(t>=at+13&&t<at+42)rect(X-107,Y-232,214,232,"#ffbe22");
        fire(X,Y,378*blaze,t);
      }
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
      if(t<216){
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
      }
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
    case 3:{
      const bites=[60,98,136],count=bites.filter(b=>t>=b).length;
      if(!count)foe();else if(count<bites.length)piece(count/bites.length,1);
      for(const b of bites)scatter(X,286+bites.indexOf(b)*82,t-b);
      stamp(actions[2][Math.floor(t/7)%3],315+244*ease(10,61),408-119*(1-ease(54,141))-20*Math.abs(sin(t*.17)),125);
      break;}
    case 19:{
      const pull=ease(27,56),x=307+177*ease(0,39);
      if(t<39)foe(X-57*pull,Y-37*pull,t>=27,-pull*.39);
      if(t<39)step(x);
      else if(t<45)scatter(X-62,377,t-39,"#b91623",38,.7);
      if(t>=39){
        const n=t<61?12:t<99?13:t<134?14:15;
        const chew=n===13||n===14?Math.abs(sin(t*.4)):0;
        const height=n===12?178:220;
        stamp(Knockout.lav(n),x-35*ease(58,118),Y-height/2-5*chew,height);
        for(const at of [61,99])scatter(x+22,313,t-at,"#ac1422",32,.54);
        if(t>120&&t<207)say("ХОЧУ ЕЩЁ!");
      }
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
      if(t<at)foe();
      else{
        piece(.22,1,0,0,0,q[0]);
        piece(0,.22,a*(kick?267:107),Math.min(178,585*a*a-394*a),a*9+(kick?0:PI*4*ease(at,at+45)),q[0]);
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
      stamp(Cinema.cast(t<16?4:t<30?5:t<45||t>151?6:7),335,360,220);
      if(t>44&&t<152)for(let k=0;k<54;k++){
        const a=k/54;
        rect(382+224*a,349-68*sin(a*PI)+11*a+4*sin(k+t*.29),8,13+4*sin(t*.4+k),"#fffbea");
      }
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
    case 17:{
      const descent=ease(86,125),fall=ease(112,201);
      const prayer=ease(0,35)*(1-descent);
      if(t<125){
        c.save();c.globalAlpha=.43*prayer;
        Heaven.backdrop(c.canvas.width+200,740,t);
        c.restore();
        Heaven.light(286,277,t,.82+.3*prayer,prayer);
        Heaven.wings(286,319,t,.97*prayer,ease(24,60));
        Heaven.feathers(t,372,-25,19);
      }
      if(descent){
        c.save();c.globalAlpha=descent;
        const width=Math.max(c.canvas.width,1090),height=620;
        c.drawImage(Knockout.hell(),480-width/2,-48-52*descent,width,height);
        c.restore();
      }
      if(t<125){
        const n=t<24?0:t<48?1:t<86?2:3;
        c.save();c.globalAlpha=1-descent;
        stamp(Heaven.sergey(8+n),303,Y-(n===2?137:110),n===2?274:220);
        c.restore();
      }
      const x=X-145*descent,y=360-184*descent+328*fall;
      if(t<103)foe(x,y+110,t>77);
      else{
        c.save();c.beginPath();c.rect(-500,-100,2000,530);c.clip();
        stamp(Knockout.ritual(t<128?4:t<151?5:6),x,y,220-51*fall,1,.28*sin(t*.1));
        c.restore();
      }
      if(t>=57&&t<115){
        const beam=ease(57,86)*(1-ease(86,115));
        c.save();c.globalCompositeOperation="lighter";
        for(let j=1;j<=7;j++){
          c.globalAlpha=beam*(.22-.02*j);
          rect(X-j*19*beam,-92,38*j*beam,562,"#fff1c3");
        }
        c.restore();
        Heaven.light(X,277,t,beam,beam);
      }
      const flare=ease(74,94)*(1-ease(106,131));
      if(flare)fire(x,y+110,341*flare,t);
      if(descent>.6)for(let j=0;j<5;j++)fire(196+j*147,465,26+11*sin(t*.17+j)+93*ease(154,179)*(1-ease(182,211)),t+j*13);
      if(t>=125)for(let j=0;j<52;j++){
        const age=(t*3+51*j)%341;
        rect((j*193)%1020+14*sin(age*.04),441-age,3,7,j%2?"#ffcd55":"#ff5317");
      }
      if(t>=169)scatter(480,419,t-169,"#ffaf29",76,1.3);
      break;}
    case 18:{
      const u=part(78,114),x=402+223*u+347*part(114,164);
      if(t<90)stamp(Cinema.cast(t<27?8:t<62?9:t<75?10:11),305,360,220);else hero(308);
      if(t>27&&t<75)scatter(348,314,t-27,"#fad590",38,.6);
      hole(114);if(t>=75&&t<159)prop(7,x-24,364-21*u,90,-1);
      if(t>=90)prop(8,x,364-21*u,60,1,t*.16);break;}
    case 20:{
      const lift=97*ease(46,114),y=360-lift;
      const rise=ease(0,52),exit=ease(158,211),x=214+78*rise-437*exit;
      const altitude=61+72*rise+124*exit;
      if(t<211)FlightArt.fly({x,y:altitude,dir:1},0);
      if(t>=64&&t<103){
        const u=ease(64,78),sx=x+53,sy=467-altitude;
        for(let j=0;j<44;j++){
          const r=j/44*u,h=6+22*r;
          rect(sx+(X-sx)*r,sy+(y-sy)*r+sin(j*3+t*.51)*h*.6,h,h,j%3?"#ff8b16":"#fff489");
        }
      }
      for(const d of [-1,1]){
        const dx=X+d*(105+94*ease(149,184))-395*(1-ease(0,50));
        const dy=131+sin(t*.2)*4-189*ease(164,198);
        prop(10,dx,dy,76);
        if(t>45&&t<160){
          const stretch=ease(81,121),pull=ease(149,184);
          for(const side of [-1,1]){
            const reach=d<0?44+65*stretch:32+39*stretch;
            line(dx,dy+24,X+side*reach+d*124*pull,y+(d<0?-56:99)+d*44*pull,"#c1cbd9",3);
          }
        }
      }
      if(t<78)foe(X,Y-lift,t>46);
      else if(t<149){
        const peel=ease(78,119);
        stamp(Knockout.ritual(t<94?4:t<111?5:t<133?6:7),X,y,220);
        if(peel<1){
          // A moving burn front replaces the actual opponent from the head down.
          c.save();c.beginPath();c.rect(X-160,y-110+220*peel,320,220*(1-peel));c.clip();
          foe(X,Y-lift,true);c.restore();
          fire(X,y-78+220*peel,75,t);
        }
      }else{
        const spread=ease(149,184),fall=ease(177,211);
        for(const d of [-1,1]){
          const upper=d<0,h=upper?119:101;
          const start=y+(upper?-50:60)+d*44*spread;
          const angle=upper?-1.35:.93;
          stamp(Knockout.ritual((upper?8:10)+(spread>.55?1:0)),X+d*124*spread,
            start+(389-start)*fall,h,1,angle*spread);
        }
        scatter(X,y, t-149,"#fee5ac",51);
      }
      break;}
    case 21:{
      const jump=part(46,149),x=115+155*ease(0,46)+700*jump;
      hole(100);
      const n=t<46?4:t<59?5:t<86?7:6;
      const h=[186,164,72,129][n-4];
      stamp(Cinema.final(n),x,Y-h/2-99*sin(PI*jump),h,1,2*PI*ease(59,86));
      break;}
    case 23:{
      const pull=ease(21,73),kick=part(91,126);
      if(t<73){
        const packed=ease(37,73);
        c.save();c.beginPath();c.rect(0,0,960,414);c.clip();
        stamp(victim,X-134*pull,348+69*pull-78*sin(pull*PI),220*(1-.83*packed),-1,-pull*.34);
        c.restore();
      }
      if(t<91){
        const h=t<73?188:167;
        stamp(Cinema.final(t<73?8:9),464,Y-h/2,h);
      }else if(t<126){
        // Keep the planted foot in place as the bag travels back to the hands.
        stamp(Cinema.final(10),460,370,200);
        stamp(Cinema.bag(),589+86*sin(PI*kick)-6*kick,367-119*sin(PI*kick)-65*kick,80,1,kick*PI*2);
      }else{
        const shake=sin((t-126)*.36)*ease(126,135)*(1-ease(180,204));
        c.save();c.beginPath();c.rect(0,343,960,Y-343);c.clip();
        for(let j=0;j<6;j++){
          const a=part(135+j*5,165+j*5);
          if(a>0){
            // Every piece starts inside the opening, measured from its own centre.
            const y=323+124*a;
            piece(j/6,(j+1)/6,584-X+a*(j-2)*46,y-(Y-220+(j+.5)*220/6),-a*(2+j));
          }
        }
        scatter(584,346,t-135);
        c.restore();
        c.save();c.translate(495,Y);c.rotate(.06*shake);
        stamp(Cinema.final(11),44,-110,220);
        c.restore();
      }
      break;}
    case 24:{
      const u=ease(38,116),n=Math.min(3,Math.floor(4*ease(12,75)*(1-ease(140,184))));
      const pose=Heaven.nose(n);
      stamp(pose.image,343+pose.dx,Y-pose.height/2,pose.height);
      if(t<116)stamp(victim,X-143*u,360-31*u,220*(1-u),-1,u*7);
      if(t>=145)bones(145,528);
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
      c.restore();
    }
  }
  return {load,draw,shell};
})();
