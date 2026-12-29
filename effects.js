// The stage is 960 × 540. Every particle derives from the simulation tick,
// so pausing also freezes trails, and spectators see the same burst.
const Effects = (() => {
  const TAU = Math.PI * 2, ink = "#180f27", snow = "#fffbe5";
  const { sin, cos, abs, min, max } = Math;
  const clamp = (x) => min(1, max(0, x));

  function paint(fill, outline = ink, width = 2.5) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (outline) {
      c.lineWidth = width;
      c.strokeStyle = outline;
      c.stroke();
    }
  }
  function box(x, y, w, h, fill, r = 2, outline = ink, width) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(fill, outline, width);
  }
  function oval(x, y, rx, ry, fill, outline = ink, width, tilt = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, tilt, 0, TAU);
    paint(fill, outline, width);
  }
  function poly(fill, pts, outline = ink, width = 2.5) {
    c.beginPath();
    for (let j = 0; j < pts.length; j += 2) c.lineTo(pts[j], pts[j+1]);
    if (fill) c.closePath();
    paint(fill, outline, width);
  }
  function line(color, width, ...pts) {
    poly(null, pts, color, width);
  }
  function arc(x, y, r, a, b, color, width) {
    c.beginPath();
    c.arc(x, y, r, a, b);
    paint(null, color, width);
  }
  function star(x, y, r, color) {
    const s = r * 0.21;
    poly(color, [x-r,y, x-s,y-s, x,y-1.25*r, x+s,y-s, x+r,y,
      x+s,y+s, x,y+1.25*r, x-s,y+s], null);
  }

  // Distinct silhouettes at gameplay size. The origin of every prop is its
  // collision centre. Horizontal props face right and mirror with velocity.
  function slipper() {
    box(-27,-13,55,26,"#ff6a42",13);
    box(-25,-14,49,22,"#ffe5ac",10);
    poly("#ff5136", [0,-14, 14,-17, 18,-11, 16,9, 3,13, -2,7]);
    line("#fff1b7",3, 5,-10, 4,7);
    line("#f6af65",2,-18,-6,-10,-6);
  }
  function fridge() {
    box(-30,-50,60,101,"#566480",5);
    box(-30,-50,50,33,"#c0f9f8",4);
    box(-30,-16,50,64,"#caebf7",4);
    line("#fff",4,-25,-44,12,-44);
    line("#fff",3,-25,-7,-25,38);
    for(const y of [-40,-10]) box(-22,y,5,17,"#7193ae");
    box(-10,-8,19,23,"#ffdc6b",1);
    line("#b06436",2,-7,0,4,0,-7,5,1,5);
    oval(0,-8,4,4,"#ff474d");
    box(-4,-38,11,8,"#4caee9");
    rect(23,-44,3,84,"#8498b7");
  }
  function taxi(t) {
    poly("#ffad0b",[-65,10,-61,-6,-38,-11,-22,-31,17,-31,41,-10,
      60,-6,67,7,67,17,-65,17]);
    poly("#31405e", [-28,-12,-19,-26,13,-26,31,-12]);
    line("#86d3e6",3,-18,-21,-8,-21);
    line(ink,4,0,-26,0,-12);
    box(-13,-39,23,9,"#ffef9c");
    for(let i=0;i<10;i++) rect(-21+i*4,-5+(i%2)*4,4,4,ink);
    box(51,-4,12,8,snow);
    box(-66,-3,10,7,"#ff3e42");
    box(-67,10,136,7,"#5b7192");
    for (const x of [-40,39]) {
      oval(x,15,14,14,ink);
      oval(x,15,9,9,"#a4ced5");
      line("#fff",3,x+6*sin(t),15+6*cos(t),x-6*sin(t),15-6*cos(t));
    }
  }
  function melon() {
    oval(0,0,29,25,"#24714a");
    for(let i=-1;i<=1;i++) oval(i*15,0,5,i?18:23,"#9fdd48",null);
    arc(0,0,20,3.8,4.4,"#e8ffc5",4);
    line("#804732",4,25,0,33,-4,35,-1);
  }
  function goose(t) {
    for(const d of [-1,1]) {
      const k=sin(t*0.52)*9*d;
      line("#f69a29",5,0,9,k,21,k+9,21);
    }
    oval(-7,1,24,14,snow);
    line(ink,14,9,3,13,-14,25,-20);
    line(snow,9,9,3,13,-14,25,-20);
    oval(23,-21,10,9,snow);
    poly("#ff9911",[30,-23,48,-17,30,-15]);
    line(ink,3,23,-25,29,-22);
    oval(25,-21,1.8,1.8,ink,null);
    const y=-15+13*sin(t*0.39);
    poly("#d4e5e9",[3,-1,-31,y-4,-23,y+5,-30,y+5,-17,8,2,6]);
  }
  function oven(t) {
    box(-36,-24,72,48,"#d4d7de");
    box(-30,-18,46,36,"#303143");
    const glow = 0.5 + 0.4 * cos(t*0.23);
    oval(-7,1,16,11,"rgba(255,111,10,"+glow+")",null);
    poly("#ffda45",[-6,-15,-15,2,-7,2,-10,15,3,-4,-4,-4],null);
    box(21,-18,10,8,"#77ffe0");
    for (const y of [-3,10]) oval(26,y,5,5,"#9aa7ad");
  }
  function chair(t) {
    box(-22,-36,19,43,"#6246af",8);
    line("#c49bff",3,-17,-30,-17,-10);
    line(ink,6,0,5,0,23,-19,27,0,23,19,27);
    line("#bed8e3",2,0,5,0,23,-19,27,0,23,19,27);
    box(-20,-2,43,11,"#966cf4",4);
    line(ink,4,3,-3,3,-14,15,-14);
    for(const x of [-19,0,19]) {
      oval(x,29,5,5,"#587184");
      oval(x+sin(t)*2,29+cos(t)*2,1.6,1.6,snow,null);
    }
  }
  function piano() {
    box(-46,-36,92,55,"#51283a");
    box(-40,-31,80,40,"#854652");
    box(-48,-8,96,23,"#fff8df");
    for(let j=1;j<12;j++) {
      const x=-48+j*8;
      rect(x,-7,1,21,ink);
      if(![3,7,10].includes(j))rect(x-2,-8,5,13,ink);
    }
    for (const x of [-44,34]) box(x,15,10,20,"#703744");
    line("#ffdc7f",3,-36,-22,35,-22);
    oval(0,-21,10,6,"#ffcc6d");
  }
  function keyboard() {
    box(-40,-15,80,30,"#464867",4);
    for(let j=0;j<3;j++)
      for(let i=0;i<10;i++)
        rect(-36+i*7.4,-11+j*6,5,4,["#fa809f","#ffd14d","#70e9fa"][j]);
    rect(-15,8,32,4,snow);
  }
  function bag(t) {
    oval(0,-12,14,18,null,ink,9);
    oval(0,-12,14,18,null,snow,4);
    poly("#f6f1e4",[-23,-13,23,-13,27,19,19,26,-18,26,-26,20]);
    rect(-21,-7,43,9,"#f14637");
    rect(-21,4,43,12,"#6fb839");
    oval(0,5,14,14,snow);
    c.save();
    c.rotate(0.1*sin(t));
    poly("#ee3831",[-8,-5,7,-5,7,0,-2,0,-2,2,7,2,6,9,-7,9,-7,5,2,5,2,4,-8,4],null);
    c.restore();
  }
  function banana() {
    poly("#ffe047",[-32,3,-22,8,-9,4,1,-17,6,-18,10,1,23,5,34,-1,
      28,10,14,14,3,10,1,18,-10,18,-4,10,-20,15,-31,10]);
    line("#fff3a0",3,-18,10,-7,4,1,-7,7,4,18,8);
    line("#814124",4,3,-17,2,-23);
  }
  function remote() {
    box(-12,-27,24,54,"#333843",6);
    oval(-5,-19,3,3,"#ff4747",null);
    oval(0,-5,8,8,"#757e95");
    oval(0,-5,3,3,"#7ce4ea");
    for(let j=0;j<3;j++)
      for(let i=0;i<3;i++)rect(-7+6*i,6+j*5,3,3,snow);
  }
  function clock(t) {
    line(ink,5,-12,12,-16,21,0,0,16,21);
    for(const d of [-1,1])
      oval(d*15,-16,12,8,"#fb384e",ink,3,d*0.65);
    oval(0,0,21,21,"#ef475f");
    oval(0,0,16,16,snow);
    line(ink,3,0,-11,0,0,sin(t*0.55)*12,-cos(t*0.55)*12);
    for(const d of [-1,1])line("#ffdf39",3,d*24,-8,d*34,-15,d*30,-6,d*40,-10);
  }
  function duck(t) {
    oval(0,10,40,25,"#ffcb1e");
    poly("#ffcc1b",[-30,17,-46,-6,-23,0],ink);
    oval(16,-17,23,22,"#ffe12d");
    oval(-6,13+sin(t*0.34)*3,20,10,"#ff9b0a","#bd6c23",2,-0.26);
    oval(27,-22,5,6,ink);
    oval(28,-24,2,2,"#fff",null);
    poly("#ff7012",[33,-15,55,-16,49,-7,35,-6]);
    arc(16,-17,16,3.85,4.55,snow,4);
  }
  function satellite(t) {
    // Corona and heat streaks follow the falling chassis, not the reticle.
    for(let i=0;i<5;i++){
      const x=(i-2)*9;
      const h=65+47*cos(11*i+t*0.4);
      poly(i%2?"#ffd032aa":"#f95417ac",[x-13,0,x+6,-h,x+15,0],null);
    }
    c.rotate(0.17*sin(t*0.28));
    for(const d of [-1,1]) {
      c.save();
      c.scale(d,1);
      box(14,-4,18,8,"#a4bbc8");
      box(29,-19,53,38,"#b6e8fe");
      for(let j=0;j<4;j++)for(let i=0;i<3;i++)
        rect(32+12*j,-16+11*i,10,9,(i+j)%3===0?"#326aba":"#243372");
      line("#fff9",3,40,13,57,-14);
      c.restore();
    }
    box(-21,-28,42,49,"#ffbf3d",4);
    box(-22,-29,44,10,"#73888f");
    box(-23,12,46,10,"#d1d6db");
    for(let j=-1;j<2;j++)line("#de7221",3,j*12,-15,j*12,6);
    arc(0,21,24,0,Math.PI,"#27122d",9);
    arc(0,21,24,0,Math.PI,"#dbe9f5",5);
    line(ink,4,0,20,0,50);
    oval(0,50,5,5,"#fa3c63");
    star(-14,-18,8,snow);
  }
  function bottle() {
    c.rotate(0.8);
    box(-6,-28,12,20,"#a4e7fd");
    box(-7,-30,14,7,"#4088c5");
    box(-14,-14,28,44,"#c0f1ff",6);
    box(-14,-5,28,23,snow,0,"#3362a3",2);
    rect(-14,12,28,4,"#e73541");
    line("#fff",3,-8,21,-8,24);
    for(let j=0;j<3;j++)
      line("#316abd",2,7*cos(j*1.05),4+7*sin(j*1.05),
        -7*cos(j*1.05),4-7*sin(j*1.05));
  }
  function chip(t) {
    c.scale(max(0.36, abs(cos(t*0.4))),1);
    oval(0,0,12,12,"#e83048");
    for(let i=0;i<5;i++) arc(0,0,9,i*1.26,i*1.26+0.57,snow,4);
    oval(0,0,5,5,"#fff777");
  }
  function spit() {
    oval(0,0,17,12,"#ff9945");
    for(let i=0;i<10;i++)oval(11*cos(i*2),8*sin(i*1.5),3,3,
      ["#ffc325","#fffac1","#318f38","#aa4323"][i%4],null);
  }
  function wind(t) {
    for(let j=0;j<5;j++) {
      const rate=t*0.32+j;
      const x=-j*20, w=19+6*sin(rate), h=40+13*cos(rate);
      oval(x,0,w,h,"#9ddef531","#deffffbd",3);
      arc(x+5,0,w,rate,rate+2,"#fff",2);
      line("#bcecffcc",3,x+5,h*0.7,x-58,h*0.7+6*sin(rate));
      line("#c7e9ffae",2,x,-h*0.68,x-82,-h*0.68-5*sin(rate));
    }
    // Office stationery caught in the vortex.
    for(let j=0;j<6;j++){
      const a=j*7+t*0.24;
      c.save();
      c.translate(-25-j*12,55*sin(a));
      c.rotate(a);
      box(-6,-8,12,16,j%2?snow:"#ffd260",1,ink,1);
      line("#695168",1,-4,-4,4,-4,-4,0,3,0);
      c.restore();
    }
  }
  function burp(t) {
    for(let j=0;j<8;j++){
      const r=18+7*sin(t*0.12+j);
      oval(-j*6+sin(j*3.2+t*0.03)*13,
        16*cos(j*1.45+t*0.09),r*1.3,r,"#b9ef3975","#608c30a5",2);
    }
    for(let i=0;i<4;i++){
      const t0=(t*2+i*19)%72;
      oval(-t0*0.6+7*sin(t0*0.1),29-t0,5,5,"#cdf48b9c","#ebffa0c4",1.5);
    }
  }
  function target(x, radius, progress) {
    c.save();
    c.translate(x,465);
    const r=radius, hot=0.4+0.6*clamp(progress);
    c.globalAlpha=hot;
    oval(0,0,r,13,"#ec242b88","#fff57d",2);
    oval(0,0,r*(1-clamp(progress)),10,null,"#fff",2);
    const beam=c.createLinearGradient(0,-120,0,0);
    beam.addColorStop(0,"#ff390000");
    beam.addColorStop(1,"#ff430085");
    rect(-r,-120,2*r,119,beam);
    for(let d of [-1,1]) {
      line("#ffdf51",3,r*d,-2,r*d,-36);
      const x0=d*(r+9+4*sin(g.tick*0.22));
      poly("#ffe07c",[x0,-18,x0+d*10,-27,x0+d*10,-9]);
    }
    poly("#ff493c",[0,-70,-16,-41,16,-41]);
    line("#fff",4,0,-59,0,-51);
    rect(-1.5,-48,3,3,"#fff");
    c.restore();
  }
  function puddle(r,t) {
    oval(0,0,r,11,"#326dc5a8","#c2faff",1.5);
    oval(r*0.32,5,r*0.51,9,"#75d7ff70","#a1f2ff",1.5);
    for(let i=0;i<8;i++){
      const k=(i*17+t)%52;
      if(k<36)oval(r*0.83*sin(i*24),1-k,2+k*0.06,2+k*0.06,
        "#d9ffff84","#fff",1);
      rect(0.7*r*cos(i*7+t*0.033)-7,-8+2*i,14,2,"#d3fbffcf");
    }
  }
  function shards(t, tint, count=13, ground=false) {
    c.save();
    c.globalAlpha*=clamp(1.34-t/23);
    for(let j=0;j<count;j++){
      const a=j*2.39, r=7+t*(3+3.5*(j%4)/3);
      c.save();
      c.translate(r*cos(a), (ground?-abs(sin(a)):sin(a))*r+t*t*0.086);
      c.rotate(a+t*0.27);
      poly(j%3?tint:snow,[-5,4, 0,-10, 4,6],ink,1);
      c.restore();
    }
    c.restore();
  }
  function splash(t,tint,sign) {
    for(let j=0;j<9;j++){
      const a=j*2.39;
      const x=sign*t*(cos(a)*4+1), y=t*(sin(a)*4-2)+t*t*0.23;
      oval(x,y,5,2,tint,null,0,a);
    }
  }
  function wave(t,tint,reach) {
    for(let j=0;j<4;j++){
      const r=(t*14+reach-j*27)%reach;
      if(r<=0)continue;
      c.save();
      c.globalAlpha*=1-r/reach;
      oval(r,0,8+r*0.08,23+r*0.23,null,tint,5);
      c.restore();
    }
  }
  const props = {
    slipper, fridge, taxi, melon, goose, microwave:oven, chair, piano,
    keyboard, bag, banana, remote, alarm:clock, duck, satellite, ice:bottle,
    burp, wind, food:spit, chip,
  };
  const rotations={slipper:0.21, melon:0.16, ice:0.24, food:0.22, keyboard:0.31, remote:0.3, chip:0.25};
  const falls = ["satellite","fridge","piano"];
  const propTint = {
    satellite:"#ffbc4c", ice:"#9cf4ff", chip:"#ffffaa", food:"#ffa450", wind:"#caefff",
    milk:"#f8feff", fold:"#dbaaef", burp:"#ccf26b", microwave:"#ff721d", piano:"#ffd9b1",
    alarm:"#ffda32", duck:"#fff279", chair:"#ce82fd", car:"#50ffcc", melon:"#ff5778",
    puddle:"#71e4ff", hook:"#ffb059", slap:"#ff7571", saber:"#4be6ff", anime:"#66b2ff",
  };
  function moustache(s) {
    const p=g.players[s.owner], x=p.x+12*p.dir, y=470-p.y-181;
    const dx=s.x-x,dy=470-s.y-y;
    c.translate(x,y);
    c.rotate(Math.atan2(dy,dx));
    const end=Math.hypot(dx,dy), b=sin(g.tick*0.49)*12;
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(0.33*end,b,0.66*end,-b,end,0);
    c.bezierCurveTo(end+27,0,end+13,-29,end-1,-14);
    paint(null,"#1b0c1a",11);
    paint(null,"#744336",6);
    paint(null,"#e59650",1.5);
    star(end+7,-7,7,snow);
  }
  function projectile(s) {
    if(s.kind==="hook")return moustache(s);
    const t=g.tick-s.born, kind=s.kind, render=props[kind];
    if(!render && kind!=="milk")return;
    if(s.delay>0 && s.mode!=="bomb" && s.mode!=="pulse")return;
    const d=Math.sign(s.v)||g.players[s.owner].dir;
    c.translate(s.x,470-s.y);
    c.scale(d,1);
    // Milk and poker chips travel in volleys. Avoid expensive blurs and paths per droplet.
    if(kind==="milk") {
      const lean=Math.atan2(-(s.vy||0),abs(s.v));
      c.rotate(lean);
      line("#98d5fb90",9,-24,0,2,0);
      line("#fffff9",5,-18,0,2,0);
      oval(3,0,8,6,"#fff","#9ddbf2",1);
      return;
    }
    if(falls.includes(kind)) {
      for(let j=0;j<5;j++)rect(-46+21*j,-60-((t*3+j*11)%41),2,37,"#fff4c594");
    } else if(abs(s.v)>2 && kind!=="wind" && kind!=="burp"){
      for(let i=0;i<3;i++) {
        const shift=sin(t*0.4+i*4)*5;
        const y=(i-1)*min(15,abs(s.v));
        line("#f6e8d766",3,-15,y,-16-abs(s.v)*3+shift,y+3*(s.vy||0));
      }
    }
    if(rotations[kind])c.rotate(t*rotations[kind]);
    else if(kind==="bag")c.rotate(sin(t*0.22)*0.45);
    else if(kind==="chair")c.rotate(sin(t*0.34)*0.2);
    else if(kind==="duck")c.rotate(sin(t*0.21)*0.12);
    else if(kind==="microwave")c.rotate(sin(t*0.61)*0.055);
    if(kind==="alarm")wave(t,propTint.alarm,s.radius||133);
    render(t);
  }
  function lights() {
    const t=g.tick;
    const dance=g.scene?.kind==="dance"||
      (g.end&&g.winner>=0&&g.ids[g.winner]===6);
    if(dance){
      // Soft moving spots only. The dance floor follows the bass drum.
      for(let j=0;j<4;j++){
        const x=120+240*j, follow=x+108*sin(t*0.047+j);
        const col=["#bb65fd","#33edfc","#ff5eae","#ffe767"][j];
        const gradient=c.createLinearGradient(0,135,0,470);
        gradient.addColorStop(0,col+"08");
        gradient.addColorStop(1,col+"50");
        poly(gradient,[x-12,112,x+12,112,follow+100,470,follow-100,470],null);
        oval(follow,470,100,12,col+"55",null);
        for(let l=0;l<4;l++)
          rect(j*240+l*60,488,58,4,col+((l+j+Math.floor(t/18))%3?"5b":"c6"));
      }
    }
    // Ambient motifs for the three arenas not covered by the original weather.
    if(g.arena===4) {
      for(let j=0;j<12;j++)
        star((59+j*451)%932,132+(73*j)%124,1.8+1.6*cos(j*85+t*0.044),"#d9f6ffd4");
    } else if(g.arena===3) {
      for(let j=0;j<20;j++){
        const x=(t*(2+j%3)+j*83)%1020-30;
        rect(x,385+(j*59)%101+7*sin(j+t*0.08),6+(j%8),1,"#ffe2a37d");
      }
    } else if(g.arena===2){
      for(let j=0;j<3;j++){
        c.save();
        const u=(t+j*148)%460;
        c.translate(100+320*j+65*sin(u*0.042),120+u*0.79);
        c.rotate(u*0.038);
        c.scale(1,cos(u*0.05));
        c.globalAlpha=0.25;
        box(-6,-9,12,18,"#ffe6c1");
        rect(-3,-4,7,2,ink);
        c.restore();
      }
    }
  }
  function behind() {
    c.save();
    c.lineJoin="round";
    c.lineCap="round";
    lights();
    const t=g.tick;
    let shade=0;
    for(const e of g.events){
      const f=clamp((t-e.tick)/33);
      if(e.kind==="ultimate"||e.kind==="demon")shade=max(shade,sin(Math.PI*f));
    }
    if(shade>0.001||g.scene)rect(0,0,960,540,"rgba(7,4,25,"+max(g.scene?0.21:0,shade*0.43)+")");
    for(const s of g.shots){
      if(falls.includes(s.kind)||s.mode==="bomb"||s.mode==="pulse"){
        const age=t-s.born;
        target(s.x,s.radius,age/max(1,age+(s.delay||0)));
      }
      if(s.kind==="taxi" && s.delay>0){
        c.save();
        const d=Math.sign(s.v);
        c.translate(d>0?36:924,406);
        c.scale(d,1);
        for(let i=0;i<3;i++) {
          const x=i*18 + (t%8);
          line(ink,10,x-5,-11,x+4,0,x-5,11);
          line("#ffdf43",6,x-5,-11,x+4,0,x-5,11);
        }
        c.restore();
      }
      if(s.kind==="puddle"){
        c.save();
        c.translate(s.x,463);
        c.globalAlpha=clamp(s.life/24);
        puddle(s.radius,t);
        c.restore();
      }
    }
    for (const p of g.players) {
      const fx=p.effects;
      if(fx.hide)continue;
      if(fx.drunk||fx.weak||fx.slow||fx.demon){
        const tint=fx.demon?"#ff3e36":fx.drunk?"#dc98ff":fx.weak?"#ffc265":"#b9ed4b";
        for(let j=0;j<2;j++) oval(p.x,468,68+7*sin(t*0.07+j*4),10+j*3,
          tint+"28",tint+"9e",1.6);
      }
    }
    c.restore();
  }

  function status(p) {
    const f=p.effects, t=g.tick;
    if(f.hide)return;
    const height=p.small?102:p.duck||f.quad?141:p.id===10?259:220;
    c.translate(p.x,470-p.y);
    if(f.ice) {
      for(let j=0;j<5;j++){
        const x=(j-2)*28,k=height*(0.62+(j*3%5)*0.093);
        poly("#80deff5d",[x-18,0, x-24,-k*0.65, x,-k, x+18,-k*0.6, x+18,0],
          "#d5fbffbd",1.5);
        poly("#bcfaff65",[x-18,-3,x,-k,x+2,-16],null);
        star(x,-k*0.89,6+3*sin(t*0.07+j),snow);
      }
    }
    if(f.drunk||f.confused||f.guardBreak){
      for(let j=0;j<5;j++){
        const a=t*0.13+j*TAU/5,x=44*cos(a),y=-height-9+11*sin(a);
        if(f.drunk) oval(x,y,5,5,"#f1aafa75","#ffe7ff",1.6);
        else star(x,y,6+2*sin(a),f.guardBreak?"#ff6744":"#ffdc2f");
      }
    }
    if(f.slow||f.weak) {
      const tint=f.slow?"#b9ed4b":"#ffc265";
      for(let j=0;j<4;j++){
        const x=(j%2?1:-1)*57,y=-40+(t+j*11)%30-42*(j>>1);
        line(tint,3,x-6,y-5,x,y,x+6,y-5);
      }
    }
    if(p.guard&&p.energy<55){
      c.scale(p.dir,1);
      const a=p.energy<26?"#ff7352":"#ffcf6a";
      arc(-6,-height*0.55,103,-0.77,0.77,a,4);
      line(a,3,95,-height*0.55,78,-height*0.55+9,82,-height*0.55+1,60,-height*0.55+6);
      if(p.energy<26)line(a,3,88,-height*0.55-42,71,-height*0.55-31,70,-height*0.55-14);
    }
  }

  // Share the skin lookup with the mixer. A normal jab has a different
  // impact signature depending on the attacker; gameplay stays unchanged.
  function signature(e) {
    const id=g.players[e.owner].id, a=e.attack;
    if(id===6&&["jab","body","upper","kick","low","sweep","air"].includes(a))return "capoeira";
    if(["jab","body","upper"].includes(a))
      return ({2:"moustache",3:"anime",7:"slap",13:"saber"})[id]||a;
    return a;
  }
  function impact(e,t,d) {
    const k=signature(e), tint=e.blocked?"#8aeaff":propTint[k]||"#ffdc54";
    if(k==="milk"||k==="puddle"||k==="burp"||k==="food"||k==="melon")
      splash(t,tint,d);
    else if(k==="ice"||k==="keyboard"||k==="fridge"||k==="piano")
      shards(t,tint);
    else if(k==="wind") {
      for(let j=0;j<8;j++){
        c.save();
        c.translate(t*d*(2+3*sin(j*11)),t*(5*cos(j*4)-2));
        c.rotate(t*0.24+j);
        box(-6,-10,12,20,snow);
        rect(-3,-6,7,2,"#b19b7c");
        c.restore();
      }
    }
    if(["satellite","microwave","slam","fold","car","taxi","duck"].includes(k)){
      oval(0,0,8+6*t,8+2*t,null,tint,6);
      for(let j=0;j<8;j++){
        const a=j*2.39;
        const r=(3+(j%7))*t;
        oval(r*cos(a),r*sin(a)-t,6+t,5+t,tint+"67",null);
      }
      shards(t,tint,16);
    }
    if(["anime","slap","saber","moustache","capoeira","hook"].includes(k)){
      const radius=min(67,14+9*t);
      c.rotate(-0.15*d);
      const pts=[];
      for(let n=0;n<26;n++) {
        const a=n*TAU/26,r=radius*(n%2?0.43:1);
        pts.push(r*cos(a),r*sin(a)*0.77);
      }
      poly(tint,pts);
      const word={anime:"БАМ!",slap:"ЛЕЩ!",saber:"ВЖУХ!",moustache:"УСЬ!",
        capoeira:"ХОП!",hook:"ЛИПТОН!"}[k];
      label(e.blocked?"БЛОК":word,0,7,21,"#fff");
    }
  }
  function eventFx(e) {
    const t=g.tick-e.tick,k=e.kind;
    if(t<0||t>=31)return;
    const p=g.players[e.owner],d=p.dir;
    c.translate(e.x,470-e.y);
    c.globalAlpha=clamp((31-t)/17);
    if(k==="hit" && ![...falls,"microwave","alarm"].includes(e.attack))impact(e,t,d);
    if(k==="impact"){
      const tint=propTint[e.attack]||"#ffdc54";
      const r=6+t*7;
      oval(0,20,r,r*0.24,null,tint,6);
      if(e.attack==="alarm"){
        oval(0,0,r*1.25,8+3*t,null,tint,4);
        oval(0,0,r*0.8,5+2*t,null,"#fff8c0",3);
      }else{
        shards(t,tint,17,true);
        for(let j=0;j<7;j++){
          const a=j*2.39, x=(j-3)*(2+t)*2;
          const y=-abs(sin(a))*t*3;
          oval(x,y,5+t,5+t,tint+"7a",null);
          if(t<12)star(x,y-8,11-t*0.7,snow);
        }
      }
    }
    if(k==="break"){
      shards(t,"#86eaff",23);
      oval(0,0,18+3*t,28+3*t,null,"#ff4e3e",5);
    }
    if(k==="ultimate"||k==="demon"||k==="return"||k==="mini"){
      const tint=k==="demon"?"#ff7047":colors[p.id];
      for(let j=0;j<12;j++){
        const x=sin(j*3.4)*78,y=(t*8+j*43)%245;
        line(tint,2+(j%4),x,e.y-y,x,e.y-y-16-j*3);
      }
      oval(0,e.y-3,22+3*t,6+t*0.44,null,tint,4);
    }
    if(k==="loan"||k==="payment"){
      for(let j=0;j<5;j++){
        c.save();
        c.translate(60*sin(j*4+t*0.09),j*12-t*3);
        c.rotate(sin(j+t*0.15)*0.62);
        box(-15,-8,30,16,"#7dd57c");
        oval(0,0,5,5,"#ffe35a",ink,1);
        c.restore();
      }
    }
    if(k==="fold"||k==="laugh"){
      const begin=Balance.moves[k][1];
      if(t<begin || (p.attack!==k && !p.hit))return;
      c.globalAlpha=clamp((31-t)/5);
      c.scale(d,1);
      wave((t-begin)*2,k==="fold"?"#ffbafa":"#ffc86e",Balance.moves[k][3]);
    }
    if(k==="slam"){
      shards(t,"#ffe09a",18,true);
      oval(0,0,6+7*t,6+t*1.7,null,"#ffefa9",5);
    }
  }
  function shake(){
    let strength=0;
    for(const e of g.events){
      const t=g.tick-e.tick-(e.kind==="fold"?Balance.moves.fold[1]:0);
      if(t<0||t>=16)continue;
      const k=e.kind==="hit"?e.attack:e.kind;
      const value=({fold:6,slam:8,break:5,wind:2,handshake:1,impact:e.attack==="alarm"?3:7})[k]||
        (e.kind==="hit"&&["satellite","fridge","microwave","piano","car","taxi","duck"].includes(k)?7:0);
      strength=max(strength,value*(1-t/16)**2);
    }
    return strength;
  }
  function front(){
    c.save();
    c.lineJoin="round";
    c.lineCap="round";
    for(const car of g.cars) {
      if(car.wait)continue;
      c.save();
      const direction=car.back?-1:1;
      c.translate(car.x-(car.back?0:305),436);
      c.scale(direction,1);
      const tint=car.back?"#fff0aa":"#81f1ff";
      for(let j=0;j<5;j++) {
        const d=(g.tick*12+j*23)%100;
        rect(-d, 25-j*8, 24+j*7, 2, tint+"9e");
      }
      if(car.back){
        poly("#ffffe552",[296,1,455,-41,455,39,296,13],null);
        star(296,5,8,snow);
      }
      c.restore();
    }
    for(const p of g.players){c.save();status(p);c.restore()}
    for(const s of g.shots){c.save();projectile(s);c.restore()}
    for(const e of g.events){c.save();eventFx(e);c.restore()}
    c.restore();
  }
  return { behind,front,shake,signature };
})();
