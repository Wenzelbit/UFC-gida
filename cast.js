// Character performance layer. Every pose is a function of the shared match
// snapshot: a spectator can join in the middle of a move without replaying it.
const Cast = (() => {
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const mix = (a, b, t) => a + (b - a) * t;
  const ink = "#160f22", skin = ["#9b4332", "#ee9962", "#ffd592"];
  const denim = ["#11274c", "#2c5995", "#70b4d7"];
  const boot = ["#1a1725", "#302839", "#716878"];
  const gold = ["#a1521b", "#f7a322", "#fff593"];
  const white = ["#817f9c", "#dad9e0", "#fff8de"];
  const red = ["#701839", "#bf2946", "#ff7355"];
  const mint = ["#163c48", "#358071", "#9ddeb3"];
  const tracksuit = ["#112133", "#224254", "#559095"];
  const sky = ["#334e99", "#699be8", "#a9e3ff"];
  const purple = ["#321752", "#712aac", "#cf77f7"];
  const cyan = ["#143d61", "#0b96ae", "#70fcff"];
  const leather = ["#50232a", "#9b4927", "#ef9e4b"];
  const jackets = [boot, red, denim, purple, gold, mint, tracksuit, red, leather,
    denim, cyan, purple, red, boot, gold, boot, sky];
  let ctx;
  const layer = document.createElement("canvas");
  // One reusable low-resolution buffer for the articulated pixel-art poses.
  layer.width = 288;
  layer.height = 228;
  const sprite = layer.getContext("2d");
  const save = (x, y, angle = 0, sx = 1, sy = sx) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(sx, sy);
  };
  const restore = () => ctx.restore();
  function paint(fill, outline, weight) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (outline) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = outline;
      ctx.stroke();
    }
  }
  function line(color, weight, ...points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(points[i], points[i + 1]);
    paint(null, color, weight);
  }
  function path(fill, outline, weight, ...points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    paint(fill, outline, weight);
  }
  function ellipse(x, y, w, h, fill, outline = null, weight = 3, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, angle, 0, TAU);
    paint(fill, outline, weight);
  }
  function box(x, y, w, h, fill, outline = null, weight = 3, radius = 3) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    paint(fill, outline, weight);
  }
  function curve(color, w, x, y, a, b, u, v, ex, ey) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(a, b, u, v, ex, ey);
    paint(null, color, w);
  }
  function shine(color, x, y, r) {
    path(color, null, 0, x-r, y, x-r*.2, y-r*.2, x, y-r*1.6,
      x+r*.2, y-r*.2, x+r, y, x+r*.2, y+r*.2, x, y+r*1.6, x-r*.2, y+r*.2);
  }
  function phones(x, y, scale) {
    save(x, y, 0, scale);
    for (const [col, w] of [[ink,9],["#5b4679",5],["#9397d9",2]])
      curve(col,w,-26,4,-32,-39,31,-39,26,4);
    for (const s of [-1,1]) {
      save(26*s,5,-s*.18);
      box(-6,-11,12,23,"#30304c",ink,3,5);
      box(-4,-7,8,14,"#192134","#51f5ff",2);
      line("#fff1fb",2,-2,-6,-2,2);
      restore();
    }
    restore();
  }
  function face(id, x, y, h = 59, angle = 0) {
    const img = heads[id];
    // The new portraits contain the upper chest as well as the head.
    const height = [6,12,16].includes(id) ? img.height*.82 : img.height;
    const w = h * Math.min(1.12, img.width / height);
    save(x, y, angle);
    ctx.drawImage(img,0,0,img.width,height,-w/2,-h/2,w,h);
    if (id===6) {
      curve("#da4725",3,16,-14,29,5,14,24,21,34);
      for (let dy=0;dy<5;dy++) line(dy%2 ? "#26ccda" : "#ffda48",2,
        19,dy*7,22,dy*7+2);
      line("#eb863a",4,21,34,19,40);
    }
    if (id === 11) phones(0,-2,h/60);
    restore();
  }

  // Tapered fabric with a folded cuff and a single rim light. Limbs rotate
  // around their own joints instead of stretching a whole character image.
  function limb(x, y, tx, ty, radius, colors, cuff = false) {
    const d = Math.max(1, Math.hypot(tx-x, ty-y));
    const r = radius;
    save(x, y, Math.atan2(ty-y,tx-x));
    path(colors[0],ink,3,-r*.55,-r*.8, 3,-r, d*.72,-r*.83,
      d+3,-r*.6, d+4,r*.56, d*.6,r*.9, -1,r,-r*.68,r*.55);
    path(colors[1],null,0,-r*.48,-r*.5,4,-r*.87,d*.82,-r*.64,
      d-2,r*.18,d*.7,r*.58,d*.6,0,d*.57,r*.55,4,r*.6);
    line(colors[2],2.7,1,-r*.68,d*.35,-r*.65,d*.52,-r*.42);
    if (cuff) {
      line(colors[0],2,d-7,-r*.57,d-6,r*.5);
      line(colors[2],2,d-4,-r*.53,d-3,r*.4);
    }
    restore();
  }
  function palm(x,y,angle = 0,open = false) {
    save(x,y,angle);
    if (open) {
      path(skin[1],ink,3,-8,7,-9,-5,1,-14,5,-14,5,-8,19,-9,
        25,-6,25,-2,23,1,24,4,19,7,9,10);
      line(skin[2],3,-5,-4,2,-10,2,-5,20,-6);
      line(skin[0],2,10,-1,22,-2);
      line(skin[0],2,12,4,20,3);
    } else {
      box(-10,-10,22,22,skin[0],ink,3,6);
      box(-8,-9,19,15,skin[1]);
      line(skin[2],3,-6,-7,7,-7);
      line(skin[0],2,9,-2,1,-1,-1,4);
      line(skin[0],2,6,5,6,9);
    }
    restore();
  }
  function shoe(x,y,angle = 0, col = boot) {
    save(x,y,angle);
    path(col[1],ink,3,-11,-11,8,-11,13,-5,23,-2,26,3,24,8,-11,8);
    path(col[0],null,0,-9,-7,-3,-5,-2,3,22,4,22,7,-10,7);
    line("#ffe1a3",3,-10,6,24,6);
    line(col[2],3,1,-7,7,-6,13,-2);
    restore();
  }
  function sleeve(x,y,elbowX,elbowY,handX,handY,col,open = false,angle = 0) {
    limb(x,y,elbowX,elbowY,13,col);
    limb(elbowX,elbowY,handX,handY,11,col,true);
    palm(handX,handY,angle,open);
  }
  function torso(id, col, x, y, angle = 0, demon = false) {
    save(x,y,angle);
    path(col[0],ink,4,-23,-72,9,-77,28,-67,22,-17,27,3,-24,5,-22,-20,-32,-61);
    path(col[1],null,0,-17,-69,10,-74,26,-66,18,-21,23,-5,0,-10,-15,-5,-5,-21,-19,-35);
    path(col[2],null,0,-26,-63,-17,-70,0,-72,-8,-65,-18,-63,-20,-52);
    path(col[0],null,0,1,-12,16,-24,7,-22,19,-41,-3,-27,4,-27);
    line(col[2],2,11,-52,11,-30,9,-14);
    if (id === 2) {
      path("#ffefc2",ink,2,-3,-72,17,-72,9,-46);
      path(denim[2],denim[0],2,-11,-69,-3,-75,8,-51,-7,-57);
      path(denim[2],denim[0],2,16,-74,24,-68,12,-52);
      path(denim[1],"#dcc688",2,-13,-45,4,-45,4,-32,-4,-27,-13,-32);
      line("#e1c77f",2,-12,-42,2,-42);
      for (let i=0;i<4;i++) ellipse(10,-43+i*10,1.8,1.8,"#ffca65");
    } else if (demon) {
      // Chapan with contrasting braid, repeated almond-shaped embroidery.
      line(ink,10,-16,-69,17,-29,12,0);
      line(gold[1],7,-16,-69,17,-29,12,0);
      line(gold[2],2,-18,-69,15,-29,10,0);
      line(gold[1],5,22,-69,7,-43);
      for (let j=0;j<3;j++)
        path(mint[2],mint[0],2,-16,-42+j*13,-10,-48+j*13,-4,-42+j*13,-10,-36+j*13);
    } else if (id === 16) {
      curve(gold[1],5,-13,-69,-13,-41,18,-41,21,-67);
      curve(gold[2],2,-13,-69,-13,-45,18,-45,21,-67);
    } else if (id === 6 || id === 11 || id === 12) {
      path(col[0],ink,2,-26,-50,-37,-59,-34,-76,-13,-77,3,-66);
      line("#fff2c6",2,-8,-65,-4,-42);
      line("#fff2c6",2,14,-63,16,-45);
    }
    box(-23,-8,47,10,demon ? red[1] : boot[0],ink,2);
    box(1,-8,12,10,boot[1],gold[2],2);
    restore();
  }
  function demonFace(x,y,angle) {
    save(x,y,angle);
    face(5,0,0);
    for (const s of [-1,1]) {
      save(s*22,-20,0,s,1);
      path("#eb4934",ink,3,-6,4,0,-5,8,-12,9,-25,15,-11,13,0,6,10);
      line("#ffdf77",3,6,3,10,-4,10,-11);
      restore();
    }
    path(mint[0],ink,3,-26,-17,-20,-35,0,-40,21,-34,24,-18);
    line("#fff2bc",3,-24,-21,23,-21);
    for (let i=-1;i<=1;i++) {
      const px=i*13;
      path("#ffebaf",null,0,px-5,-25,px-1,-32,px+5,-30,px+4,-28,px,-28,px+3,-25);
    }
    for (const ex of [-5,15]) {
      ellipse(ex,0,9,5,"#f5413b99");
      line("#ffd04c",3,ex-5,-1,ex+5,0);
      ellipse(ex,0,2,2,"#fff8c5");
    }
    path("#fff8cb",ink,1,-2,17,5,18,3,25);
    path("#fff8cb",ink,1,12,17,18,17,13,24);
    restore();
  }
  function moustache(x,y,distance = 17,swing = 0) {
    save(x,y);
    for (const s of [-1,1]) {
      const reach = s === 1 ? distance : Math.min(28,distance)*s;
      const end = -6+swing*s;
      curve(ink,10,0,0,reach*.25,-7,reach*.8,19+swing,reach,end);
      curve("#5d3024",6,0,-1,reach*.25,-8,reach*.8,18+swing,reach,end);
      curve("#b4582c",2,0,-3,reach*.25,-11,reach*.8,14+swing,reach,end);
      if (s === 1 && distance>40)
        curve(ink,4,reach,end,reach+5,end-12,reach+12,end-10,reach+8,end-3);
    }
    restore();
  }
  function fold(handX, handY, t) {
    save(handX,handY,-.12);
    const open = 1 - ease((t-.27)/.14);
    for (const s of [1,-1]) {
      save(0,0,s*.01,s < 0 ? 1-2*open : 1,1);
      box(0,-36,43,73,"#5d6482",ink,3,7);
      box(3,-32,37,65,"#111c42",null,0,5);
      if (s < 0 && open < .45) {
        box(4,-30,13,35,"#363a58",ink,2,6);
        for (let j=0;j<3;j++)
          ellipse(11,-24+11*j,4,4,"#121334","#859cbd",2);
      } else {
        path("#5865fa",null,0,4,-3,27,-26,37,-12,18,3,37,27,17,17);
        path("#fa7cda",null,0,4,0,32,-14,22,1,29,25);
        ellipse(31,-26,2,2,ink);
      }
      restore();
    }
    line("#b3c9f9",3,0,-34,0,33);
    if (!open) shine("#fffdeb",41,-30,12);
    restore();
  }
  function smoke(handX, handY) {
    save(handX,handY);
    line(ink,7,-4,-7,26,-3);
    line("#fff1cc",4,-4,-7,26,-3);
    line("#fc6418",5,26,-3,29,-3);
    for (let i=0;i<12;i++) {
      const t = (g.tick+i*6)%72/72;
      ellipse(28+26*t+sin(t*12+g.tick*.05)*9*t,-4-92*t,
        3+t*10,3+t*12,"rgba(214,221,255,"+(.44*(1-t))+")");
    }
    restore();
  }
  function device(x,y,calling) {
    save(x,y,calling ? .16 : -.25);
    box(-10,-19,20,39,"#293854",ink);
    box(-7,-16,14,30,"#5ef6fa");
    box(-5,-16,10,3,ink);
    if (calling) {
      for (let n=0;n<3;n++) {
        ctx.beginPath();
        ctx.arc(5,0,14+n*9+g.tick%9,-.85,.85);
        paint(null,"#8cffdd",3);
      }
    } else {
      ellipse(0,-5,4,4,"#4d4afa");
      line("#fff",2,-4,4,4,4);
    }
    restore();
  }
  function saber(x, y, t) {
    const sweep = ease((t-.12)/.37);
    save(x,y,-1.92+2.35*sweep);
    if (sweep > 0) {
      ctx.beginPath();
      ctx.moveTo(6,0);
      ctx.arc(6,0,109,-sweep*1.72,0);
      paint("#5becff55");
      for (let n=0;n<3;n++) {
        ctx.beginPath();
        ctx.arc(6,0,84+n*14,-sweep*(1.9-n*.24),-.09);
        paint(null,"#a3f4ffc0",3);
      }
    }
    line(ink,13,-21,0,18,0);
    line(white[0],8,-20,0,18,0);
    line("#fff",2,-20,-2,18,-2);
    for (let j=-13;j<=12;j+=7) line(ink,3,j,-4,j,4);
    box(11,-9,10,18,"#596981",ink);
    for (const [width,color] of [[22,"#53ccff50"],[14,"#17b5ff"],[7,"#fbffff"]])
      line(color,width,21,0,120,0);
    shine("#fff",120,0,9);
    restore();
  }
  function anger(p,x,y) {
    if (!p.anger) return;
    save(x,y);
    ctx.globalAlpha *= .23+.15*p.anger;
    ellipse(0,2,21,20,"#ff292f77");
    line(ink,4,-11,-4,0,0);
    line(ink,4,8,-1,18,-6);
    save(-21,-29,.2*sin(g.tick*.21),.55+.09*p.anger);
    for (let n=0;n<4;n++) {
      line("#fffcd4",7,-13,-5,-5,-5,-5,-13);
      line("#ef1e34",4,-13,-5,-5,-5,-5,-13);
      ctx.rotate(Math.PI*.5);
    }
    restore();
    if (p.anger >= 4) {
      for (const side of [-1,1])
        for (let n=0;n<4;n++) {
          const f = (g.tick+n*10)%40/40;
          ellipse(side*(28+f*10),-44*f,2+5*f,3+6*f,"#fcf3dc90");
        }
    }
    restore();
  }
  function drink(x,y,angle) {
    save(x,y,angle);
    path("#8ae2ff",ink,3,-8,14,-9,-10,-4,-16,-4,-28,4,-28,
      4,-16,9,-10,8,14);
    box(-9,-7,18,13,"#fff9d8",ink,2);
    path(red[1],null,0,-4,2,0,-5,4,2);
    box(-6,-32,12,6,red[1],ink,2);
    line("#fff",2,-5,-10,-2,-18,-2,-25);
    restore();
  }
  function snack(x,y) {
    save(x,y);
    box(-23,6,46,9,"#f2912b",ink,3,6);
    path("#7cd548",ink,3,-27,1,-17,-5,19,-6,26,4,9,4,4,10,-10,4,-23,6);
    box(-22,-7,45,11,"#913820",ink);
    path("#ffd340",ink,2,-23,-7,-13,-2,1,-6,16,2,23,-7);
    ellipse(0,-10,23,10,"#fcb453",ink,3);
    for (let j=-2;j<3;j++) ellipse(j*6,-12-(j%2)*2,2,1,"#fff7dd");
    restore();
  }
  function trousers(t, hx, hy) {
    // Boxer shorts with a repeating heart motif, then the loosened waistband.
    save(hx,hy);
    path("#ede5ff",ink,3,-24,-4,23,-5,28,21,5,24,0,15,-5,24,-29,21);
    line(red[1],5,-22,0,21,0);
    for (let n=-1;n<=1;n++) {
      save(n*15,n ? 12 : 7,0,.7);
      path("#f4275b",null,0,-7,-3,-5,-6,0,-3,5,-6,7,-3,0,6);
      restore();
    }
    restore();
    const y = mix(hy+3,-8,ease((t-.75)/.17));
    const w = mix(27,58,ease((t-.74)/.2));
    save(hx*(1-clamp((t-.75)*5)),y);
    path(boot[1],ink,3,-w,-12,-12,-4,w,-10,w,6,-w,7);
    line(boot[2],4,-w,-9,0,-1,w,-7);
    box(-7,-8,16,8,boot[0],gold[2],2);
    restore();
  }

  function stepLeg(x,y,kx,ky,fx,fy,col,angle,bare,shoes) {
    limb(x,y,kx,ky,16,col);
    limb(kx,ky,fx,fy,13,bare ? skin : col,true);
    shoe(fx,fy,angle,shoes);
  }
  function forwardArm(id, x,y, elbowX,elbowY, handX,handY, col, open, angle) {
    sleeve(x,y,elbowX,elbowY,handX,handY,col,open,angle);
    if (id === 8) line(gold[1],3,elbowX-4,elbowY,handX-3,handY+5);
  }
  function motion(p) {
    const m = Fight.moves[p.attack];
    if (!m) return {t:0,hit:0};
    const impact = Math.max(1,m[1]);
    const total = Math.max(impact+2,m[2]);
    return {
      t: clamp(p.age/total),
      hit: ease((p.age+1)/impact)*(1-ease((p.age-impact-3)/Math.max(1,total-impact-3))),
    };
  }
  // Body coordinates are relative to the feet and always face right.
  function rig(p,i,scene,victory) {
    const {id, attack:a, effects:e} = p;
    const owner = scene?.owner === i;
    const dance = scene?.kind === "dance" || victory;
    const shake = scene?.kind === "handshake";
    const time = scene ? scene.age / scene.duration : victory ? 1-g.end/180 : 0;
    const lead = victory || owner;
    const shy = dance && !lead && time>.78;
    const drop = dance && lead && time>.75;
    const t = g.tick;
    const pulse = sin(t*.12);
    const beat = sin(time*TAU*5);
    const step = sin(t*.29)*Math.sign(p.walk);
    const moving = !!p.walk && !p.y;
    const { hit, t:phase } = scene || victory ? {hit:0,t:0} : motion(p);
    const kicking = Fight.kicks.includes(a);
    const swing = ["jab","body","upper"].includes(a);
    const saberCut = id === 13 && swing;
    const demon = !!e.demon;
    const laugh = a === "laugh";
    const eating = !!e.summon;
    const throwing = ["ice","puddle","toss","egg"].includes(a);
    const duck = p.duck && !scene;
    const shot = e.burst && !scene;
    const call = a === "satellite";
    const smokeBreak = p.smoking && !scene;
    const intox = demon || e.drunk;
    const stunned = p.stun && !scene && !victory;
    const outfit = demon ? mint : jackets[id];
    const pants = drop ? skin : id === 2 ? denim : id===6 ? white : boot;
    const shoes = id === 16 || id === 12 ? white : boot;
    const d = Math.abs(g.players[1-i].x-p.x);
    const strike = !stunned && (swing || throwing || a==="throw" || a==="fire");
    const windup = strike ? sin(phase*TAU)*(.8-hit) : 0;
    const skip = moving ? Math.abs(step)*6 : 0;
    let hx = eating ? -6 : id===6 ? 9*pulse : 0;
    let hy = duck || eating ? -51 : -90-skip+2*sin(t*.14);
    let lean = intox ? .25*sin(t*.15) : id===6 ? .14*pulse : .07;
    let lfoot = [-45,-9,0], rfoot = [36,-9,0];
    let knee = 0;
    if (stunned) lean = -.28;
    if (laugh) lean = -.24+.14*sin(t*.87);
    if (a==="food" || a==="burp") lean = -.18+hit*.48;
    if (strike) lean += hit*.26-windup*.32;
    if (eating) lean = -.08;
    if (moving) {
      const stride = cos(t*.29)*42;
      lfoot = [-4-stride,-9-20*Math.max(0,step),-.18*step];
      rfoot = [4+stride,-9-20*Math.max(0,-step),.18*step];
    }
    if (p.y) {
      lfoot = [-40,-31,.65]; rfoot = [20,-48,.58]; knee = -36;
    }
    if (kicking || (id===6 && swing)) {
      const high = a==="kick" || a==="upper" || a==="air";
      const capoeira = id===6;
      const flurry = capoeira ? sin(phase*TAU) : 0;
      lean = -.35*hit-.22*flurry;
      lfoot = [-23,-9,0];
      rfoot = [mix(36,high ? 160 : 145,hit),
        mix(-15,high ? -174 : a==="low" || a==="sweep" ? -40 : -126,hit)-35*flurry,
        -.55*hit];
      knee = -18*hit;
    }
    if (dance) {
      const cycle = time*TAU*5;
      const spin = lead && time>.26 && time<.68;
      const vert = lead && time>.39 && time<.59;
      hx = 19*beat;
      hy = -87+14*cos(cycle*2);
      lean = (lead ? .33 : -.24)*beat;
      if (time<.75) {
        lfoot = [-46+8*beat,-9-Math.max(0,beat)*35,beat*.28];
        rfoot = [38-8*beat,-9-Math.max(0,-beat)*45,-beat*.3];
        if (spin) {
          rfoot = [33+92*cos(cycle), -92-57*sin(cycle),cycle];
          if (vert) lfoot = [-30,-35,.34];
        }
      }
      if (shy) lean = -.26;
      if (drop) { hx *= .4; hy = -85; lean = .18; }
    }
    const handshakeFrame = shake ? time*144 : 0;
    const handshake = shake && handshakeFrame>=58 && handshakeFrame<93;
    if (shake) {
      const grab = ease((handshakeFrame-76)/15);
      lean = (owner ? .14 : -.07) + grab*(owner ? .22 : .32);
      hy += owner ? grab*25 : -grab*6;
      if (owner && handshakeFrame>95) {
        lean = .32-.61*sin((handshakeFrame-95)/49*Math.PI);
        hy -= 32*sin((handshakeFrame-95)/49*Math.PI);
      }
    }
    const shoulderX = hx+63*sin(lean), shoulderY=hy-63*cos(lean);
    const faceX = shoulderX+6+24*sin(lean), faceY=shoulderY-38+2*pulse;
    let front = [shoulderX+51,shoulderY-11];
    let near = [shoulderX+17,shoulderY+2];
    let open = false, tilt=0;
    if (strike || a === "fold" || a === "hook") {
      const reach = id===2 || id===13 ? 55 : id===7 ? 98 : 106;
      front = [shoulderX+40+(reach-40)*hit-48*windup,
        shoulderY+(a==="upper" ? -58 : a==="body" ? 11 : -14)*hit-43*windup];
      if (id===7 && swing) { open = true; tilt = -.8+hit*.72; }
    }
    if (a === "puddle") front = [58,shoulderY+48];
    if (p.guard) {
      front = [shoulderX+34,shoulderY-29];
      near = [shoulderX+11,shoulderY-24];
    }
    if (stunned) {
      front = [shoulderX+52,shoulderY+55];
      near = [shoulderX-32,shoulderY+58];
    }
    if (call) near = [faceX-23,faceY+10];
    if (smokeBreak) {
      const draw = .5+.5*sin(t*.08);
      front = [faceX+18+23*draw,faceY+22+22*draw];
    }
    if (shot) {
      const fling = ((Balance.duration.burst-e.burst)%Balance.stats.chipEvery)/Balance.stats.chipEvery;
      front = [shoulderX+36+57*fling,shoulderY+17*cos(fling*Math.PI)];
      near = [shoulderX+4,shoulderY+25];
      open = true;
    }
    if (e.toast) {
      front = [shoulderX+52,shoulderY-49+8*pulse];
      near = [shoulderX+10,shoulderY+33];
    }
    if (laugh) {
      near = [shoulderX+8,shoulderY+41];
      front = [shoulderX+39,shoulderY+38];
    }
    if (eating) {
      const bite = .5+.5*sin(t*.19);
      front = [faceX+43+16*bite,faceY+31+22*bite];
      near = [front[0]-29,front[1]+4];
    }
    if (dance) {
      front = [shoulderX+51+36*beat,shoulderY-26-52*cos(time*TAU*5)];
      near = [shoulderX-53-37*beat,shoulderY-25+52*cos(time*TAU*5)];
      open = true; tilt = -.67;
      if (shy) {
        near = [faceX-10,faceY+5]; front = [faceX+11,faceY+8];
        open = false;
      }
      if (drop) {
        near = [shoulderX-52,shoulderY+11];
        front = [shoulderX+53,shoulderY+11];
      }
    }
    if (shake) {
      const out = ease((handshakeFrame-(owner ? 2 : 43))/(owner ? 22 : 15));
      const height = -127+(handshake ? 6*sin(handshakeFrame*.55) : 0);
      front=[mix(23,d/2-6,out),mix(shoulderY+52,height,out)];
      open = out>.3 && handshakeFrame<71;
      near = [shoulderX-24,shoulderY+53];
      if (handshakeFrame>78) {
        const reach=ease((handshakeFrame-78)/10);
        near = [mix(near[0],49,reach),mix(near[1],-93,reach)];
        if (handshakeFrame>95) {
          const u = (handshakeFrame-95)/49;
          front = [shoulderX+44,shoulderY-50*sin(u*Math.PI)];
          near = [shoulderX+12,shoulderY-42*sin(u*Math.PI)];
        }
      }
    }

    // Far limbs, jacket, then near limbs. Keep each hand attached to its own
    // elbow throughout the reach and all five handshake beats.
    const leftKnee = [mix(hx,lfoot[0],.52)+(duck||eating ? 45 : 10),
      mix(hy,lfoot[1],.5)+knee];
    const rightKnee = [mix(hx,rfoot[0],.6)+(duck||eating ? 42 : 17),
      mix(hy,rfoot[1],.5)+knee];
    stepLeg(hx+10,hy,...rightKnee,...rfoot.slice(0,2),pants,rfoot[2],drop,shoes);
    const elbowX = (shoulderX+front[0])*.5+14;
    const elbowY = (shoulderY+front[1])*.5+(strike ? 29*(1-hit) : 28);
    forwardArm(id,shoulderX+14,shoulderY,elbowX,elbowY,...front,outfit,open,tilt);
    stepLeg(hx-11,hy,...leftKnee,...lfoot.slice(0,2),pants,lfoot[2],drop,shoes);
    torso(id,outfit,hx,hy,lean,demon);
    if (drop) trousers(time,hx,hy);
    if (demon) demonFace(faceX,faceY,lean);
    else face(id,faceX,faceY,59,lean+(intox ? .1*cos(t*.23) : 0));
    if (id === 8 && shake) {
      save(faceX,faceY-18,lean);
      path("#9e532c",ink,3,-24,3,-18,-21,-8,-24,11,-22,18,-19,22,4);
      line("#e1a739",5,-21,-4,21,-4);
      path("#ba6b29",ink,3,-45,1,-19,0,15,2,46,-7,41,2,7,9,-28,9);
      restore();
    }
    if (id===2) {
      const reach = swing ? Math.min(196,Math.max(70,d-35))*hit : 0;
      moustache(faceX+9,faceY+11,18+reach,hit*7*sin(p.age*.6));
    }
    if (id===7) anger(p,faceX,faceY);
    if (shake && !owner && handshakeFrame>19 && handshakeFrame<54) {
      const offset=11*sin((handshakeFrame-19)/35*Math.PI);
      ellipse(faceX-26,faceY-14+offset,4,8,"#83effb",ink,2,-.18);
      line("#fff",2,faceX-27,faceY-17+offset,faceX-27,faceY-13+offset);
      for (let j=0;j<3;j++)
        if (handshakeFrame>19+j*6) box(faceX+11*j-10,faceY-50,6,6,"white",ink,2);
    }
    if (shy) {
      for (const ex of [-12,19]) {
        ellipse(faceX+ex,faceY+9,8,5,"#ff315b9f");
        line("#ffd3c6",2,faceX+ex-3,faceY+7,faceX+ex-5,faceY+10);
      }
    }
    if (smokeBreak) smoke(...front);
    if (a==="fold") fold(...front,phase);
    if (eating) snack(front[0]-14,front[1]-7);
    if (a==="ice" || a==="puddle" || e.toast)
      drink(...front,a==="puddle" ? 2.45 : e.toast ? -.22 : 1.65*hit-.4);
    if (saberCut) saber(...front,phase);
    if (shot) {
      ellipse(near[0]+5,near[1]-14,12,7,"#dc2f43","#fff4d8",3);
      ellipse(near[0]+5,near[1]-14,5,3,"#fff4d8");
    }
    const elbow = [mix(shoulderX-24,near[0],.47)-16,
      mix(shoulderY,near[1],.5)+30];
    sleeve(shoulderX-20,shoulderY,...elbow,...near,outfit,dance&&!shy,-2.14);
    if (call) device(...near,true);
    if (laugh || eating || a==="food") {
      const r = 4+3*sin(t*.57);
      ellipse(faceX+9,faceY+15,8,r,"#50202b",ink,2);
      ellipse(faceX+9,faceY+16+r/2,4,2,"#f97368");
    }
    if (id===6 && !dance && !shake) {
      const sway=17* sin(t*.21);
      curve("#fcc32f",5,hx+3,hy,hx-6,hy+21,hx-31+sway,hy+12,hx-45+sway,hy+35);
    }
  }
  // Limbs on opposite diagonals contact the floor together. A leap tucks
  // both rear feet, an attack plants all limbs except the striking paw.
  function quad(p) {
    const {hit} = motion(p);
    const step = g.tick*.37;
    const run = !!p.walk && !p.y;
    const h = -74-(run ? 12*Math.abs(sin(step)) : 3*cos(g.tick*.15));
    const stretch = hit*37;
    const fore = 29+stretch;
    const tail = 33*sin(g.tick*.24);
    for (const [col,w] of [[ink,21],[leather[1],16],[leather[2],8]])
      curve(col,w,-32,h+8,-103,h-8,-85,h-72,-114,h-73+tail);
    ellipse(-114,h-73+tail,12,10,"#fff1c8",ink,3);
    function leg(side,front) {
      const phase = step + (front ? Math.PI : 0);
      const stride = run ? 37*cos(phase)*side : side*11;
      const bx = front ? fore : -35;
      const sy = h+(front ? 0 : -5);
      const kick = front === !Fight.kicks.includes(p.attack) && side===1;
      const fx = kick
        ? mix(bx+stride+6,150,hit)
        : bx+stride+(front ? 10 : -15);
      const fy = -10 - (run ? 27*Math.max(0,side*sin(phase)) : 0)
        - (p.y ? (front?13:38) : 0) - (kick ? 57*hit : 0);
      const kx = (bx+fx)/2 + (front?-21:24);
      const ky = (sy+fy)/2 - 9*hit;
      limb(bx,sy,kx,ky,front ? 11 : 15,front ? purple : boot);
      limb(kx,ky,fx,fy,10,leather,true);
      ellipse(fx+5,fy+2,15,8,leather[2],ink,3);
      for (let i=0;i<3;i++)
        line(ink,2,fx+3+5*i,fy+3,fx+3+5*i,fy+9);
    }
    leg(-1,true); leg(-1,false);
    limb(-41,h-8,fore,h,23,purple);
    limb(-24,h+6,fore-4,h+10,10,white);
    leg(1,true); leg(1,false);
    save(fore+16,h-30,.15*hit);
    path(leather[1],ink,3,-33,-8,-32,-44,-8,-30,18,-32,37,-44,31,-5);
    path("#fe9277",ink,2,-28,-18,-29,-38,-15,-26);
    path("#fe9277",ink,2,19,-27,34,-38,30,-21);
    ellipse(1,1,37,35,leather[2],ink);
    face(3,3,0,63);
    ellipse(16,12,7,5,ink);
    line(ink,2,-7,14,-28,9,-33,10);
    line(ink,2,-9,18,-33,20);
    restore();
    line(red[1],7,fore-6,h-21,fore+27,h+5);
    ellipse(fore+23,h+8,7,7,gold[1],ink,2);
  }

  function cow(p) {
    const remaining = p.effects.cow;
    const beat = Balance.stats.milkEvery;
    const kick = 1 - ((Balance.duration.cow-remaining+beat-6)%beat)/beat;
    const recoil = kick*kick;
    const bob = sin(g.tick*.18)*3;
    const dx = -recoil*9;
    const dy = -recoil*5+bob;
    const fur = ["#9a8197","#f2e4da","#fff9d8"];
    const pink = "#f48aa1";
    curve(ink,7,-73,-130,-124,-167,-105,-85,-127,-85+22*bob/3);
    ellipse(-127,-85+22*bob/3,8,16,boot[1],ink,3,.43);
    for (const side of [-1,1]) {
      const x = side*53;
      for (const leg of [-1,1]) {
        const hoof = x+leg*15+side*7;
        limb(x+dx,-92+dy,hoof,-15,13,leg===1 ? fur : boot);
        box(hoof-13,-15,26,13,boot[1],ink);
        line(white[0],3,hoof-9,-12,hoof+4,-12);
      }
    }
    save(dx,dy);
    ellipse(-3,-121,97,51,fur[1],ink,4,-.01);
    ellipse(-49,-134,35,34,boot[1]);
    ellipse(-19,-159,27,9,boot[1]);
    ellipse(11,-111,15,11,boot[1]);
    ellipse(45,-107,19,23,boot[1]);
    ellipse(-44,-142,19,9,boot[2]);
    line(red[1],12,57,-157,87,-118);
    path(gold[1],ink,3,77,-126,90,-128,103,-110,79,-105);
    ellipse(92,-106,5,5,gold[0],ink,2);
    save(71,-162+.4*dy,-.08-.1*recoil);
    for (const s of [-1,1]) {
      save(0,0,0,s,1);
      path(gold[2],ink,3,19,-26,34,-35,41,-52,49,-29,41,-15,26,-13);
      ellipse(41,-6,20,11,boot[1],ink,3,-.24);
      ellipse(43,-5,13,5,pink,null,0,-.24);
      restore();
    }
    ellipse(0,1,37,44,fur[1],ink,3);
    face(13,1,-7,61);
    ellipse(10,21,30,17,pink,ink,3);
    ellipse(10,19,25,10,"#ffb0ac");
    for (const x of [-1,22]) ellipse(x,18,4,6,"#742a46");
    ellipse(12,30,5,6,"#7f2335",ink,2);
    restore();
    restore();
    ellipse(3+dx,-83+dy,42,21,pink,ink,4,.06);
    ellipse(-9+dx,-88+dy,21,9,"#ffaeb4");
    // Match six projectile origins exactly. The body recoils up and back,
    // the six flexible nozzles stay at the simulation's launch points.
    for (let lane=5;lane>=0;lane--) {
      const x = 25+(lane-2.5)*7, y = -63+(lane-2.5)*3;
      const base = -29+dx+lane*12, top = -88+dy;
      line(ink,10,base,top,x-6,y,x+2,y);
      line(lane%2 ? "#fe93ac" : "#fcb5a2",6,base,top,x-6,y,x+2,y);
      ellipse(x+3,y,2,3,"#742a46");
      if (kick>.77) shine("#fff9d5",x+8,y,6);
    }
  }

  function chicken(p) {
    const {hit} = motion(p);
    const bounce = p.walk ? sin(g.tick*.28) : 0;
    for (let s of [-1,1]) {
      const x = s*(30+18*bounce), y = -9-24*Math.max(0,bounce*s);
      limb(s*23,-82,x,y,10,gold);
      for (let j=-1;j<2;j++)
        line(gold[1],6,x,y,x+j*15+7,y+6);
    }
    save(0,-117-7*Math.abs(bounce),.08*sin(g.tick*.17));
    for (let j=0;j<3;j++)
      ellipse(-81,-57+j*21,43,17,"#ffbd3c",ink,3,.92-j*.3);
    ellipse(-2,0,86,74,"#ffac29",ink,4);
    ellipse(16,-9,72,65,"#ffe063");
    ellipse(16,27,47,38,"#fff5b0");
    ellipse(-37,-6,53,28,"#ee7a29",ink,3,.8*sin(g.tick*.3));
    ellipse(-32,-13,36,21,"#ffd144");
    save(35+hit*61,-70+hit*31,hit*.42);
    for (let i=-1;i<2;i++) ellipse(i*17,-41,13,26,red[1],ink,3,i*.42);
    ellipse(1,0,48,50,"#ffe566",ink,4);
    face(4,4,-5,70);
    ellipse(28,38,13,21,red[1],ink,3);
    path("#ff872e",ink,3,9,17,31,9,65,21,32,31);
    line(leather[0],3,26,22,59,21);
    restore();
    restore();
  }
  function romchik(p) {
    const h = p.helper;
    if (!h || !p.effects.summon) return;
    const dt = Balance.duration.summon-p.effects.summon;
    const fps = Balance.stats.windEvery;
    const blow = Math.max(0,1-Math.abs(dt%fps-31)/31);
    const bob = sin(g.tick*.17);
    save(h.x,470,0,h.dir,1);
    ellipse(0,-3,58,8,"#0a0b2277");
    const leg = 21*sin(g.tick*.29);
    for (const s of [-1,1]) {
      const foot = s*32+leg*s;
      limb(s*8,-81,foot,-12,14,denim);
      shoe(foot,-9);
    }
    save(-13*blow,-78+3*bob,.14-.23*blow);
    torso(-1,red,0,0);
    for (const s of [1,-1]) {
      const x = s*37;
      sleeve(s*17,-63,x,-26,x+20,-43+10*bob,red);
    }
    // Original comic courier, with aviator goggles and inflated cheeks.
    save(14,-95,.05);
    ellipse(0,0,29,30,skin[1],ink,3);
    ellipse(-13,10,12+10*blow,12+7*blow,skin[1],ink,2);
    ellipse(-14,6,6+3*blow,4,skin[2]);
    path(red[1],ink,3,-34,-10,-31,-28,-14,-39,13,-37,25,-25,46,-18,41,-12,-12,-14);
    line(gold[2],4,-21,-29,7,-29);
    for (let x of [-5,17]) {
      ellipse(x,-5,12,10,"#303a5a",ink,3);
      line("#85fcfd",3,x-5,-2,x+1,-9);
    }
    path(skin[1],ink,2,13,4,24,-3,32,7,16,8);
    ellipse(22,16,5+5*blow,6+4*blow,"#410f31",ink,2);
    restore();
    restore();
    restore();
  }
  function backdraft(p) {
    for (const prev of p.trails) {
      const dt=g.tick-prev.tick;
      if (dt>=23) continue;
      const img=sprites[p.id][0], w=220*img.width/img.height;
      save(prev.x,470-prev.y,0,prev.dir,1);
      ctx.globalAlpha=.055+.32*(1-dt/23);
      ctx.drawImage(img,-w/2,-220,w,220);
      for (let j=0;j<4;j++) {
        const y=-204+j*55;
        line("#67ffed",3,16,y,-30-j*5-dt,y);
      }
      restore();
    }
  }
  function before(p) {
    ctx=c;
    if (p.effects.hide) return;
    if (p.trails?.length) backdraft(p);
    if (p.effects.summon && !g.scene) romchik(p);
    const punch=["jab","body","upper"].includes(p.attack);
    if (p.id===3 && punch && !p.effects.quad) {
      save(p.x,470-p.y,0,p.dir,1);
      const { hit }=motion(p);
      const img=sprites[3][1], w=220*img.width/img.height;
      for (let j=1;j<=3;j++) {
        ctx.globalAlpha=(4-j)*hit*.1;
        ctx.drawImage(img,-w*.43-j*25,-220,w,220);
      }
      ctx.globalAlpha=.3+.65*hit;
      for (let j=0;j<15;j++) {
        const x=36-((g.tick*12+j*23)%83), y=-210+j*13;
        path(j%2?"#74e9ff":"#fff7dd",null,0,x-90,y,x+41,y-3,x+18,y+2);
      }
      restore();
    }
    if (p.id===6 && !g.scene && (p.attack || p.walk)) {
      save(p.x,470-p.y,0,p.dir,1);
      const dt=motion(p).t;
      for (let j=0;j<4;j++) {
        ctx.beginPath();
        const angle=dt*TAU-.75+j*.14;
        ctx.arc(24,-97,82+8*j,angle-1.6,angle);
        paint(null,j%2?"#ffdfa478":"#5effcbb5",3);
      }
      restore();
    }
  }

  function drawRig(p,i,scene,victory) {
    const e=p.effects;
    const lowKick=(p.attack==="low"||p.attack==="sweep") && !p.stretch && !p.horse && !p.big && !p.small;
    const cast=lowKick||p.id===2||p.id===11||e.demon||p.smoking||e.burst||e.summon||
      e.toast||e.quad||e.cow||e.chicken||
      (p.id===6 && (p.attack==="jab"||p.attack==="body"))||
      (p.id===7 && (p.anger||["jab","body","upper"].includes(p.attack)))||
      (p.id===13&&["jab","body","upper"].includes(p.attack))||
      ["satellite","puddle","ice","laugh","hook","toss"].includes(p.attack);
    if (!cast && !scene && !victory) return false;
    ctx=sprite;
    ctx.clearRect(0,0,layer.width,layer.height);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.lineJoin="round";
    ctx.lineCap="round";
    ctx.scale(.5,.5);
    ctx.translate(224,358);
    if (scene || victory) rig(p,i,scene,victory);
    else if (e.quad) quad(p);
    else if (e.cow) cow(p);
    else if (e.chicken) chicken(p);
    else rig(p,i,null,false);
    restore();
    ctx=c;
    c.imageSmoothingEnabled=false;
    if (g.ids[0]===g.ids[1] && i) c.filter="hue-rotate(135deg)";
    if (p.stun && !p.guard && g.freeze) c.filter="brightness(1.7)";
    c.drawImage(layer,-224,-358,576,456);
    if (p.guard && p.hp && !scene) {
      c.beginPath(); c.arc(-6,-121,103,-.8,.8);
      paint(null,"#92eeff",4);
    }
    return true;
  }
  function body(p,i) {
    ctx=c;
    const e=p.effects;
    if (e.hide) return true;
    const s=g.scene;
    const victory=p.id===6 && (g.end||g.done) && g.winner===i;
    const fallen=!p.hp || (p.knocked&&p.stun&&p.stun<26&&!p.y);
    if (s?.kind==="handshake" && s.owner!==i && s.age/s.duration>=95/144) {
      const u=ease((s.age/s.duration*144-95)/45);
      c.translate(0,-95+61*u);
      c.rotate(1.5*Math.PI*u);
      c.translate(0,95);
    }
    if (s?.kind==="dance" || victory) {
      const u=s ? s.age/s.duration : 1-g.end/180;
      if ((victory || s.owner===i) && u>.25 && u<.73) {
        const twist=ease((u-.25)/.48);
        c.translate(0,-109-29*sin(twist*Math.PI));
        c.rotate(TAU*twist);
        c.translate(0,109);
      }
    }
    if (!s && !victory) {
      if (e.drunk) c.rotate(.18*sin(g.tick*.13));
      if (e.guardBreak) c.rotate(-.16);
      if (p.id===10) {
        c.scale(1.24,1.18);
        if (p.walk) c.rotate(.045*sin(g.tick*.17));
      }
      if (p.id===6 && !p.stun && !g.end && !fallen) {
        // Ginga: weight shifts on a low triangle before crossing to a kick.
        const {t,hit}=motion(p), beats=sin(g.tick*.12);
        c.translate(7*beats,-3+3*cos(g.tick*.24));
        c.rotate(.11*beats);
        if (Fight.kicks.includes(p.attack)) {
          c.translate(0,-96-17*hit);
          // Finish the spin during recovery, after the extended foot lands.
          const spin=ease((t-.35)/.65);
          c.rotate((p.attack==="sweep" || p.attack==="air") ? TAU*spin : -.27*sin(t*TAU));
          c.translate(0,96);
        } else if (p.attack==="jab" || p.attack==="body") {
          c.translate(0,-109-16*hit);
          c.rotate(TAU*ease((t-.35)/.65));
          c.translate(0,109);
          return drawRig(p,i,null,false);
        }
      }
      if (p.id===16 && !fallen) {
        if (g.end && g.winner===i) {
          const bounce=Math.abs(sin(g.tick*.1));
          c.translate(0,-bounce*25); c.rotate(.11*sin(g.tick*.1));
        } else if (p.y) c.rotate(-.13+.021*p.dy);
        else if (p.walk) c.rotate(.05*sin(.33*g.tick));
        else if (p.guard) c.scale(.95,.94);
        else if (p.attack) c.rotate(.12*motion(p).hit);
      }
      if (p.id===3 && ["jab","body","upper"].includes(p.attack) && !e.quad && !fallen)
        c.rotate(-.17+.45*motion(p).hit);
      if (p.id===7 && p.anger) c.translate(.36*p.anger*sin(g.tick*1.78),0);
      if (p.small && p.attack==="burp") c.rotate(-.14+.48*motion(p).hit);
    }
    // Defeat, hit-stun and guard pose rules mirror the ordinary sprite path.
    c.save();
    if (fallen && !s) {
      c.translate(0,-38); c.rotate(-Math.PI/2); c.translate(0,100);
    } else if (p.stun && !p.guard && !s) c.rotate(-.11);
    const result=drawRig(p,i,s,victory);
    c.restore();
    return result;
  }
  function after(p,i) {
    ctx=c;
    if (p.effects.hide || g.scene || !p.hp) return;
    const enemy=g.players[1-i];
    if (p.id===2 && enemy.effects.pull) {
      const x0=p.x+p.dir*12,y0=470-p.y-181;
      const x1=enemy.x,y1=470-enemy.y-135;
      for (const [col,w] of [[ink,10],["#82442c",6],["#f5bb78",2]]) {
        curve(col,w,x0,y0,(x0+x1)/2,y0,(x0+x1)/2,y1,x1,y1);
        ellipse(x1,y1,32,12,null,col,w);
      }
    }
    if (p.id===3 && !p.effects.quad && ["jab","body","upper"].includes(p.attack)) {
      const {hit}=motion(p);
      save(p.x,470-p.y,0,p.dir,1);
      ctx.globalAlpha*=hit;
      for (let j=0;j<3;j++)
        ellipse(62+j*24,-151,14+j*3,42-j*7,null,j===1?"#fff1c8":"#74f9ff",4,.21);
      shine("#fff6a4",136,-155,13);
      restore();
    }
    if (p.id===5 && p.attack==="puddle" && p.age>=7 && p.age<=22) {
      save(p.x,470-p.y,0,p.dir,1);
      curve("#7ec4ff",6,78,-78,119,-58,78,-30,125,-6);
      curve("#edfcff",2,78,-78,119,-58,78,-30,125,-6);
      restore();
    }
  }
  function portrait(canvas,id,thumb) {
    if (id!==11 && id!==2) return;
    ctx=canvas.getContext("2d");
    ctx.save();
    ctx.lineJoin="round"; ctx.lineCap="round";
    if (thumb) {
      if (id===11) phones(canvas.width*.5,canvas.height*.52,canvas.width/67);
    } else {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const s=canvas.width/130;
      ctx.translate(canvas.width/2,canvas.height*.32);
      ctx.scale(s,s);
      ctx.imageSmoothingEnabled=false;
      const col=jackets[id];
      sleeve(8,41,38,64,43,17,col);
      torso(id,col,-6,104,.04);
      face(id,4,0,64);
      if (id===2) moustache(14,12,16,0);
      sleeve(-26,38,-42,66,-12,39,col);
    }
    restore();
    ctx=c;
  }
  return {before,body,after,portrait};
})();
