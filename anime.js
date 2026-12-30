// Presentation only. All clocks come from the match snapshot, including for spectators.
const Anime = (() => {
  const sheets = {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
  const has = id => id===6 || id===12;
  async function load(key,path) {
    const img = new Image();
    img.src=path;
    await img.decode();
    sheets[key]=img;
  }
  // Frame bounds come from the connected silhouettes. Two different poses in
  // a grid cell may occupy quite different widths, so register at the hips.
  const cells={
    "makarov-live":[
      [37,8,242,301],[358,10,225,299],[674,11,221,297],[983,10,239,299],
      [56,313,178,314],[388,312,156,257],[688,312,187,268],[960,315,278,308],
      [20,676,256,255],[335,629,260,301],[655,627,247,304],[928,674,311,194],
      [5,1123,307,112],[333,1035,284,189],[664,994,246,241],[983,940,239,301]
    ],
    "semin-live":[
      [38,12,232,301],[374,20,184,293],[694,22,174,291],[975,22,239,291],
      [58,324,205,324],[390,332,181,285],[670,317,234,280],[947,336,295,299],
      [38,696,245,238],[345,643,252,288],[649,621,251,312],[948,646,289,255],
      [14,1132,293,96],[329,1057,278,169],[666,1012,220,219],[977,936,238,305]
    ],
    "makarov-step":[
      [37,7,230,296],[369,11,181,290],[708,10,147,292],[977,13,232,289],
      [29,321,265,300],[390,319,162,300],[712,317,154,301],[974,320,229,299],
      [10,648,307,268],[373,641,228,281],[635,634,284,281],[994,639,219,281],
      [40,945,230,297],[355,945,230,297],[665,987,204,255],[973,1003,238,237]
    ],
    "semin-step":[
      [39,7,231,302],[368,7,194,300],[722,7,153,300],[984,13,253,294],
      [48,322,255,300],[400,321,157,298],[707,320,166,298],[985,322,222,301],
      [17,647,286,271],[371,651,203,270],[646,645,261,275],[1032,647,166,274],
      [49,947,218,301],[360,950,220,298],[671,994,203,252],[975,1029,264,216]
    ],
    "makarov-fight":[
      [33,13,243,294],[328,13,280,293],[637,17,299,289],[970,18,248,287],
      [48,318,196,308],[308,329,303,295],[633,422,302,206],[1004,314,187,304],
      [27,639,257,274],[297,645,323,229],[680,640,175,256],[945,639,252,218],
      [39,971,240,271],[328,941,242,284],[635,954,269,289],[934,969,306,273]
    ],
    "semin-fight":[
      [26,11,245,297],[331,12,277,295],[636,23,328,284],[985,12,251,294],
      [35,319,205,304],[307,318,304,304],[633,409,318,213],[1007,310,196,328],
      [24,652,244,274],[280,657,350,255],[695,653,174,218],[971,660,242,232],
      [33,983,229,261],[323,948,293,258],[639,956,265,288],[925,973,315,271]
    ],
    "makarov-dance":[
      [14,28,277,274],[324,28,304,274],[656,51,261,251],[950,79,289,225],
      [23,319,272,294],[316,330,312,283],[665,330,255,282],[941,370,281,248],
      [12,673,309,227],[313,669,287,229],[624,632,300,265],[940,678,303,221],
      [11,991,299,246],[337,944,234,272],[592,935,349,216],[950,995,286,245]
    ],
    "semin-anime":[[390,986,150,260],[685,986,156,261],[953,940,286,306]]
  };
  const ready=Promise.all([
    ...Object.keys(cells).map(key=>load(key,key+".png")),
    load("salute","makarov-salute.png"),load("summit","summit-anime.png"),
    load("versus","versus-anime.png"),load("terrace","terrace-anime.png")
  ]);
  // Each row gives the on-stage height, horizontal pivot and optional lift.
  const poses={
    step:[
      [221,.5],[217,.52],[222,.47],[224,.52],[220,.52],[216,.45],[222,.45],[224,.5],
      [189,.53,7],[191,.42],[187,.52,8],[192,.42],[221,.5],[219,.5],[164,.5],[153,.5]
    ],
    fight:[
      [208,.49],[221,.32],[215,.29],[209,.46],[224,.42],[227,.32],[152,.27],[241,.34,9],
      [185,.5,10],[166,.42,21],[164,.5,24],[158,.5,25],[195,.5],[211,.5],[209,.46],[202,.4]
    ],
    dance:[
      [210,.5],[194,.5],[186,.45],[162,.47],[220,.56],[219,.50],[216,.48],[183,.55],
      [157,.35],[166,.56],[191,.53],[156,.34],[175,.50],[190,.51],[156,.40],[167,.51]
    ],
    live:[
      [222,.5],[218,.5],[216,.5],[219,.5],[225,.5],[185,.48,18],[188,.48,20],[214,.48,3],
      [174,.5],[218,.43],[225,.5],[152,.5,33],[78,.5],[125,.5],[168,.5],[250,.5]
    ]
  };
  const names=["step","fight","dance","live"];
  const danceKeys=[
    [0,0],[39,1],[49,0],[58,2],[68,3],[75,4],[84,5],[92,6],[101,7],[109,3],
    [114,8],[126,9],[135,10],[144,11],[156,8],[162,9],[169,10],[176,11],
    [186,15],[193,1],[201,0],[209,2],[215,12],[223,13],[235,14]
  ];
  function portrait(c,id) {
    c.save();
    c.clearRect(0,0,632,627);
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality="high";
    if(id===12){c.translate(632,0);c.scale(-1,1)}
    c.drawImage(sheets.versus,id===6?34:966,58,669,664,0,0,632,627);
    c.restore();
  }

  function intro(c,g) {
    if(g.number!==1 || g.intro<=35 || !g.ids.includes(6) || !g.ids.includes(12))return false;
    c.save();
    if(g.ids[0]===12){c.translate(960,0);c.scale(-1,1)}
    c.drawImage(sheets.versus,0,0,960,540);
    c.restore();
    const shade=c.createLinearGradient(0,360,0,540);
    shade.addColorStop(0,"#09061900");shade.addColorStop(1,"#070719ef");
    c.fillStyle=shade;c.fillRect(0,360,960,180);
    c.fillStyle="#090619bd"; c.fillRect(0,0,960,44);
    const slide=reduce.matches?0:Math.pow(clamp((g.intro-79)/11),2)*145;
    g.ids.forEach((id,i)=>{
      const x=i?909+slide:51-slide;
      label(Fight.names[id],x,484,49,"#fff9ed",i?"right":"left");
      c.fillStyle=id===6?"#62ffd4":"#ff4a42";
      c.fillRect(x,498,i?-256:256,5);
    });
    label("VS",480,298,78,"#ffcf54");
    return true;
  }

  function danceAge(g,i) {
    if(g.scene?.kind==="dance" && g.scene.owner===i)return g.scene.age;
    if(g.end && !g.finish && g.winner===i && g.ids[i]===6)return 39+(180-g.end)%150;
    return -1;
  }
  // 0..15 locomotion, 16..31 strikes, 32..47 capoeira, 48..63 transitions.
  function choose(g,p,i) {
    const a=p.attack, dancer=p.id===6, age=danceAge(g,i);
    if(p.small)return a==="burp"?14:13;
    if(!p.hp)return p.y?59:60;
    if(age>=0)return 32+danceKeys.findLast(k=>k[0]<=age)[1];
    if(g.scene?.kind==="dance")return [12,14,13,14][Math.floor(g.scene.age/18)%4];
    if(g.end && i===g.winner)return 63;
    if(p.spin)return p.spin>6?46:47;
    if(p.guard)return p.duck?14:13;
    if(p.stun) {
      if(!p.y && p.dy>0 && g.freeze)return 28;
      if(p.y || p.dy)return p.spiked || p.dy< -9?59:29;
      if(p.knocked)return p.stun>11?60:p.stun>5?61:62;
      return p.stun<=4?16:28;
    }
    if(p.chase)return 24;
    const m=Fight.moves[a];
    if(m){
      const dt=p.age-m[1], recovery=m[2]-p.age;
      if(a==="upper")return dt< -3?56:dt<0?57:dt<7?58:dt<13?23:recovery>5?19:12;
      if(a==="fire")return dt< -8?16:dt<0?30:dt<12?31:recovery>5?19:12;
      if(a==="spike")return dt<0?26:dt<10?27:55;
      if(a==="airJab")return dt<0?53:dt<6?25:54;
      if(a==="airKick" || a==="air")return dt<0?20:dt<7?21:54;
      if(a==="sweep" || a==="low")return dt<0?14:dt<7?22:recovery>6?15:14;
      const leg=a==="kick" || (dancer && ["jab","body"].includes(a));
      if(dt<0)return leg && dt>=-5?20:16;
      if(dt<6){
        if(leg && g.players[1-i].small)return 22;
        return a==="kick"?21:a==="jab"?17:a==="body"?18:31;
      }
      if(leg && dt<9)return 20;
      return recovery>4?19:12;
    }
    if(p.y)return p.airStage?54:p.dy>14?52:p.dy>5?53:p.dy> -7?54:55;
    if(p.duck)return 14;
    if(p.landing && !p.walk)return p.landing>3?15:62;
    if(p.walk){
      if(Math.abs(p.walk)>5 && p.walk*p.dir>0)return 8+Math.floor(p.gait*4);
      return Math.floor(p.gait*8);
    }
    if(reduce.matches || g.intro)return 12;
    const beat=Math.floor((g.tick+i*19)/12)%6;
    return dancer?48+[0,1,2,3,2,1][beat]:[48,51,12,51,48,48][beat];
  }

  // An arc follows the arc of the foot or rising fist, including on a whiff.
  function sweep(c,frame,dt,dancer) {
    if(dt< -2 || dt>4 || ![6,7,8].includes(frame))return;
    const u=(dt+2)/7, low=frame===7;
    c.save();
    c.translate(5,low?-27:-120);
    c.scale(1,low ? .13 : .64);
    c.rotate((frame===8?-.92:low?.28:-.44)+(.42-u)*1.18);
    c.globalAlpha=.88*(1-u*u);
    for(let i=0;i<3;i++){
      const r=(frame===8?126:166)+i*6;
      c.beginPath();
      c.arc(0,0,r,-.26+i*.12,.97+i*.19);
      c.quadraticCurveTo(r*.92,r*.31,r*Math.cos(.26-i*.12),-r*Math.sin(.26-i*.12));
      c.fillStyle=i===1?"#fffae0":dancer?"#56ffcd":"#ff8b38";
      c.fill();
    }
    c.restore();
  }
  function glow(c,x,y,r,tint) {
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,"#ffffff");grad.addColorStop(.21,"#fffde6");
    grad.addColorStop(.4,tint);grad.addColorStop(1,tint+"00");
    c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function body(c,g,p,i) {
    if(!has(p.id) || p.effects.chicken || p.effects.cow || p.effects.quad ||
       p.effects.summon || p.effects.burst)return false;
    const m=Fight.moves[p.attack], dt=m?p.age-m[1]:Infinity, small=p.small;
    const active=m && dt>=0 && dt<6;
    const mini=small && p.hp && !p.stun && (!p.attack || p.attack==="burp");
    const hand=g.scene?.kind==="handshake"?g.scene.age:-1;
    const frame=hand<0?choose(g,small&&!mini?{...p,small:false}:p,i):
      hand<52?12:hand<95?17:hand<114?29:hand<135?59:60;
    const set=names[frame>>4], index=frame%16;
    const miniature=mini&&hand<0;
    const key=miniature?"semin-anime":(p.id===6?"makarov-":"semin-")+set;
    const [x,y,w,h]=cells[key][miniature?frame-13:index];
    let [height,pivot,lift=0]=miniature?[102,.5]:poses[set][index];
    const dancer=p.id===6, age=danceAge(g,i);
    if(!dancer && set==="fight" && index===1)pivot=.38;
    if(!dancer && set==="step" && index===11)pivot=.34;
    if(!dancer && set==="fight" && index===13)height=177;
    if(frame===21 && p.y){height=198;lift=19;}
    if(frame===45 || frame===46){
      lift=p.spin?62*clamp((p.spin-6)/8):62*clamp((age-222)/12);
    }
    if(small && !miniature){height*=.47;lift*=.47;}
    if(hand>=52&&hand<95)pivot=.7;
    const width=w*height/h;
    let advance=0;
    c.save();
    c.imageSmoothingEnabled=true;
    if(active && !p.stun && !p.guard && !g.scene && !small) {
      // A late step on an extended attack never changes the collision range.
      const distance=Math.abs(g.players[1-i].x-p.x);
      if(m[3])advance=clamp(distance-22-width*(1-pivot),-12,31);
      if(p.attack==="upper")advance=clamp(distance-91,0,20);
    }
    if(!reduce.matches && !p.stun && !p.guard && !small){
      if(p.walk && !p.y && Math.abs(p.walk)>5){
        const u=(p.gait*2)%1,sign=Math.sign(p.walk)*p.dir;
        c.save();c.scale(sign,1);c.globalAlpha=.76*(1-u);
        for(let j=0;j<5;j++){
          c.fillStyle=j%2?"#fffcef":"#d7c6ae";
          c.beginPath();c.ellipse(-31-j*14-55*u,-3-j*u*5,12+u*7,5+j*2,.4,0,Math.PI*2);c.fill();
        }
        spike(c,3.32,38,145+u*41,4,"#fff");
        c.restore();
      }
      if(m && !g.scene){
        const point=choose(g,{...p,age:m[1]},i);
        const leg=[17,18,21].includes(point) && (dancer || point===21);
        sweep(c,point===22?7:point===58?8:leg?6:0,dt,dancer);
      }
      if(set==="dance"){
        c.save();c.translate(0,-lift);
        if(index===14)sweep(c,6,p.spin?17-p.spin:age-237,true);
        if([4,5,6,9,10,11].includes(index)){
          const phase=danceKeys.findLast(k=>k[0]<=age);
          const u=clamp((age-phase[0])/9);
          const angle=({4:-2.3,5:-1.19,6:-.91,9:2.99,10:-1.45,11:-.42})[index];
          c.translate(0,-83);c.rotate(angle+u*.88);
          c.scale(index===11?1.09:1,.82);
          for(let j=0;j<3;j++){
            const r=112+9*j;
            c.beginPath();c.arc(0,0,r,-1.28+j*.15,.35-j*.11);
            c.quadraticCurveTo(r*.97,-r*.49,r*Math.cos(-1.28+j*.15),r*Math.sin(-1.28+j*.15));
            c.fillStyle=j===1?"#fffed0":"#3dffcbbf";c.fill();
          }
        }
        c.restore();
      }
      if(p.chase){
        c.save();c.translate(0,-80);c.rotate(-.8);
        for(let j=0;j<12;j++){
          c.save();c.translate(-30,(j-6)*9);
          spike(c,Math.PI,0,63+(j*37+g.tick*14)%105,2+j%4,j%3?"#ffed86":"#fff");
          c.restore();
        }
        c.restore();
      }
    }
    if(!p.walk && !p.attack && (frame===12 || frame>=48 && frame<=51) && !reduce.matches){
      height+=1.3*Math.sin((g.tick+i*19)*.088);
    }
    c.save();
    if(g.ids[0]===g.ids[1] && i)c.filter="hue-rotate(135deg)";
    if(p.stun && !p.guard && g.freeze && !reduce.matches)c.filter="brightness(1.38)";
    c.drawImage(sheets[key],x,y,w,h,advance-pivot*width,1-lift-height,width,height);
    c.restore();
    if(!small && p.attack==="fire" && dt>=-8 && dt<6) {
      const px=dt<0?-42:112,py=dt<0?-97:-127;
      const tint=dancer?"#0fffc7":"#ff8c26";
      glow(c,px,py,dt<0?43+dt*4:48-dt*6,tint);
      c.translate(px,py);
      for(let j=0;j<7;j++)spike(c,j*.898+dt*.11,10,29+(j*7+g.tick)%16,1.3,"#ffffff");
    }
    c.restore();
    return true;
  }
  function wave(c,s,g){
    const t=g.tick-s.born, green=g.ids[s.owner]===6;
    const tint=green?"#25ffd7":"#ff9b27",edge=green?"#036589":"#c43312";
    c.save();c.translate(s.x,470-s.y);c.scale(Math.sign(s.v),1);
    const length=Math.min(145,35+10*t);
    for(let j=0;j<16;j++){
      const y=(j-8)*6, d=(j*31+t*17)%47;
      c.save();c.translate(-y*y*.017,y);
      spike(c,Math.PI,d,d+length*(1-Math.abs(y)/78),j%3?2:5,j%3?tint:"#fffbe8");
      c.restore();
    }
    glow(c,0,0,66,tint);
    for(const [color,x,width] of [[edge,29,53],[tint,25,40],["#ffffff",17,23]]){
      c.beginPath();c.moveTo(-63,-94);
      c.quadraticCurveTo(x+65,0,-63,94);
      c.quadraticCurveTo(x+65-width,0,-63,-94);
      c.fillStyle=color;c.fill();
    }
    c.restore();
  }

  // The field and the color pass for Judgment must use the exact same transform.
  function camera(c,g) {NightStage.camera(c,g);}
  function stage(c,g) {
    if(g.arena<4){
      const image=NightArt.images.get("place"+g.arena)||NightArt.images.get("loc"+g.arena);
      if(image)NightStage.place(c,g,image);
      return;
    }
    if(g.arena===4){
      NightStage.place(c,g,NightArt.images.get("moon3"));return;
    }
    if(g.arena!==5 && g.arena!==6)return;
    NightStage.place(c,g,g.arena===6?sheets.summit:sheets.terrace);
    if(NightStage.minimal())return;
    const f=g.fx;
    if(!reduce.matches && f?.attack==="dance" && g.tick-f.tick<14){
      // Finish the rotation with a short ink-and-gold background behind the actors.
      const age=g.tick-f.tick;
      c.save();c.globalAlpha=clamp((14-age)/8);
      c.fillStyle="#101329";c.fillRect(0,0,960,540);
      c.translate(f.x,f.y);
      for(let j=0;j<74;j++){
        const a=j*2.39996;
        const length=65+(j*63%125)+age*5;
        spike(c,a,length,950,5+j%21,j%5===0?"#ffe861":j%3?"#008878":"#00e9ac");
      }
      c.restore();
    }
    const rushing=g.players.find(p=>p.chase);
    if(!reduce.matches && (rushing || f?.heavy && g.tick-f.tick<6)){
      const x=rushing?rushing.x:f.x, y=rushing?360-rushing.y:f.y;
      c.save();c.translate(x,y);
      c.globalAlpha=rushing ? .6 : .67*(1-(g.tick-f.tick)/6);
      for(let j=0;j<58;j++){
        const angle=j*2.39996, d=128+(j*157+g.tick*23)%235;
        spike(c,angle,d,729,1+j%4,j%3?"#fffae5":"#170837");
      }
      c.restore();
    }
    if(!f || g.tick-f.tick>=12)return;
    c.save();
    c.globalAlpha=.30*(1-(g.tick-f.tick)/12);
    const grad=c.createRadialGradient(f.x,470,0,f.x,470,128);
    grad.addColorStop(0,f.blocked?"#66f8ff":"#ffb446");grad.addColorStop(1,"#ffffff00");
    c.fillStyle=grad;c.fillRect(f.x-130,446,260,94);
    c.restore();
  }
  function spike(c,angle,d0,d1,width,color) {
    c.save(); c.rotate(angle); c.beginPath();
    c.moveTo(d0,0); c.lineTo(d0+(d1-d0)*.24,-width);
    c.lineTo(d1,0); c.lineTo(d0+(d1-d0)*.35,width*.53);
    c.closePath();c.fillStyle=color;c.fill();c.restore();
  }
  function guard(c,t) {
    const radius=18+2.6*t;
    c.lineCap="round";
    for(const [color,width,a,b] of [
      ["#073583",9,.58,1.42],["#2adcfb",6,.61,1.39],["#eeffff",3,.69,1.35]
    ]){
      c.beginPath();
      c.ellipse(14,0,radius*.76,radius*1.12,-.22,a*Math.PI,b*Math.PI);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    for(let j=0;j<5;j++){
      const a=2.04+j*.55;
      spike(c,a,9+3*t,22+5*t,1.9,"#d4ffff");
    }
  }
  function burst(c,t,big,low) {
    const heat=big?1.19:low ? .89:1;
    c.scale(heat,heat);
    c.rotate(low?-.19:-.37);
    if(t<8) {
      const strength=1-t/8;
      const r=67*strength+18;
      const light=c.createRadialGradient(0,0,1,0,0,r);
      light.addColorStop(0,"#fff9b4");light.addColorStop(.31,"#ffab17b8");light.addColorStop(1,"#ff411100");
      c.fillStyle=light;c.fillRect(-r,-r,r*2,r*2);
      const fan=big?[.1,.78,2.54,3.15,4.37,5.77]:[0,1.19,3.12,4.27,5.52];
      for(const [i,a] of fan.entries()){
        const length=(big?[141,63,102,90,52,111]:[137,68,93,51,87])[i]*strength+10;
        spike(c,a,-6,length+12*strength,10*strength,"#b61715");
        spike(c,a-.025,-5,length,7*strength,"#ff9627");
        spike(c,a,-3,length*.87,3.8*strength,"#fff5a2");
      }
      for(let j=0;j<13;j++){
        const a=j*2.39;
        spike(c,a,-8,(23+j%4*6)*strength,9*strength,"#fffbd8");
        spike(c,a+.13,(31+j%3*13)*strength,(37+j%3*16)*strength,1.95*strength,"#ffd24a");
      }
    }
    // Fragments travel past the contact pose after the white core is gone.
    for(let j=0;j<(big?19:10);j++){
      const angle=2.39996*j+.27;
      const d=14+j%5*7+t*(3+j%7*.71);
      c.save();c.translate(0,t*t*.14);
      spike(c,angle,d,d+3+(j%4)*2,1.4+j%3*.55,j%2?"#ffe656":"#ff8b23");
      c.restore();
    }
  }
  function impacts(c,g){
    let particles=0;
    for(const e of g.events){
      const age=g.tick-e.tick;
      if(age<13 && ["repel","release","wall","miss"].includes(e.kind)){
        c.save();c.translate(e.x,470-e.y);c.scale(e.direction||1,1);
        c.globalAlpha=1-age/13;
        const whiff=e.kind==="miss",wall=e.kind==="wall";
        c.strokeStyle=whiff?"#effaffaa":wall?"#ffcd61":"#79fff9";
        c.lineWidth=whiff?2:5;
        for(const d of whiff?[1]:[-1,1]){
          c.beginPath();c.ellipse(whiff?62:d*age*4,0,38+age*3,wall?95:54+age*2,-.25,d>0?-1.35:1.75,d>0?.95:4.56);c.stroke();
        }
        c.restore();continue;
      }
      if(e.kind==="ground" || e.kind==="pursuit"){
        const t=g.tick-e.tick,land=e.kind==="ground";
        if(t>17)continue;
        c.save();c.translate(e.x,468);
        c.globalAlpha=clamp(1-t/18);
        c.scale(land?1.3:.87,land ? .82:.61);
        for(let j=0;j<21;j++){
          const angle=-Math.PI*(.025+j*.047);
          const r=(j*31%61+42)*(1+t*.055);
          spike(c,angle,t*4,r,8-t*.4,j%3===0?"#f07a30":j%3===1?"#ffdb7a":"#fff7dd");
        }
        c.beginPath();c.ellipse(0,0,42+t*8,5+t,0,0,Math.PI*2);
        c.strokeStyle="#fffbe0";c.lineWidth=4;c.stroke();
        c.restore();continue;
      }
      if(e.kind!=="hit")continue;
      const t=g.tick-e.tick, duration=e.blocked?10:e.launch?18:13;
      if(t<0 || t>=duration)continue;
      const actor=g.players[e.owner];
      const d=e.direction??actor.dir;
      const [x,y]=NightStage.point(g,e);
      c.save();c.translate(x,y);c.scale(d,1);
      const fast=["chip","milk","puddle"].includes(e.attack);
      if(fast && (particles+=23)>185){spike(c,-.8,0,9,2,"#f4fcff");c.restore();continue;}
      if(e.counter && t<8)label("!",0,-60,22,"#ffdb7c");
      if(e.charged && t<9)for(let k=0;k<4;k++){
        c.fillStyle="#ffae6c";c.fillRect(4+k*5,12,3,14-k*2);
      }
      const scale=e.blocked?1:fast?.24:reduce.matches||NightLab.settings.minimal?.32:
        ({jab:.27,body:.49,upper:.56,airLight:.28,airMedium:.46,spike:.83})[e.attack]||.61;
      c.scale(scale,scale);
      c.globalAlpha=clamp((duration-t)/(duration*.64));
      if(e.shattered){
        for(let j=0;j<8;j++){
          const a=j*.78;spike(c,a,6+t*3,36+t*4,8,j%2?"#a1ebff":"#fff7dd");
        }
      }else if(e.precise){
        c.lineWidth=3.5;c.strokeStyle="#b6ffff";c.beginPath();c.arc(0,0,21+t,0,Math.PI*2);c.stroke();
        spike(c,-1.05,-33,45,5,"#fff");
        spike(c,.43,-14,18,3,"#6fffff");
      }else if(e.blocked)guard(c,t);
      else {
        if(e.attack==="upper")c.rotate(-.93);
        if(e.attack==="spike")c.rotate(e.force?.[1]<0?1.52:.26);
        burst(c,t,e.launch,e.attack==="low"||e.attack==="sweep");
      }
      c.restore();
    }
  }
  function combos(c,g) {
    if(g.scene)return;
    g.players.forEach((p,i)=>{
      const count=p.combo||((g.clock-p.displayAt<31&&!g.end)?p.displayCount:0);
      if(!count||count<2)return;
      const hit=g.events.findLast(e=>e.kind==="hit" && e.owner===i && !e.blocked);
      const bump=!reduce.matches && hit ? clamp(1-(g.tick-hit.tick)/8):0;
      c.save();c.translate(i?835:125,235);c.rotate(-.08);c.scale(1+.15*bump,1+.15*bump);
      label(String(count),-30,4,50,"#ffb738");
      label("КОМБО",26,0,17,"#fff2ce");c.restore();
      if(hit?.string?.length>=2 && NightLab.settings.hints && !NightLab.settings.bare){
        const x=i?835:125;
        const buttons=hit.string.replaceAll("L","Л").replaceAll("H","Т");
        const more=hit.string==="LLLL"?"   + Т Т":hit.string==="LLLLH"?"   + Т":"";
        label(hit.finish?.toUpperCase()||buttons.split("").join(" "),x,262,13,"#fff1c1");
        if(hit.finish||more)label(buttons+more,x,279,12,"#90efff");
      }
    });
  }
  function cutIn(c,g){
    const s=g.scene;
    if(s?.kind!=="dance" || s.age>41 || NightStage.minimal() || NightLab.settings.bare)return;
    const a=reduce.matches?1:clamp(Math.min(s.age/6,(41-s.age)/7));
    const h=136*a;
    c.save();
    c.globalAlpha=a;
    c.fillStyle="#050420bb";c.fillRect(0,0,960,540);
    c.save();
    if(s.dir<0){c.translate(960,0);c.scale(-1,1)}
    c.beginPath();c.moveTo(-2,304-h);c.lineTo(962,213-h);c.lineTo(962,213+h);c.lineTo(-2,304+h);
    c.closePath();c.strokeStyle="#ffcc29";c.lineWidth=12;c.stroke();
    c.strokeStyle="#fff";c.lineWidth=5;c.stroke();c.clip();
    const drift=reduce.matches?0:s.age*.63;
    c.drawImage(sheets.salute,-20-drift,-8-drift*.5,1000+drift*2,562+drift);
    c.restore();
    c.translate(475,423);c.rotate(-.083);
    label("ТАНЦЕВАЛЬНЫЙ БАТТЛ",0,0,44,"#ffcf40");
    c.restore();
  }
  return {ready,has,portrait,intro,choose,body,camera,stage,impacts,combos,wave,cutIn};
})();
