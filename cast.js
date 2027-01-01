// Character performance layer. Every pose is a function of the shared match
// snapshot: a spectator can join in the middle of a move without replaying it.
const Cast = (() => {
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  let ctx;
  const ink="#160f22";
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
  function curve(color, w, x, y, a, b, u, v, ex, ey) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(a, b, u, v, ex, ey);
    paint(null, color, w);
  }
  function shine(color, x, y, r) {
    path(color, null, 0, x-r, y, x-r*.2, y-r*.2, x, y-r*1.6,
      x+r*.2, y-r*.2, x+r, y, x+r*.2, y+r*.2, x, y+r*1.6, x-r*.2, y+r*.2);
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
  // Pose changes follow the authoritative tick even for late spectators.
  function frame(img,height,anchor=.5,offset=0){
    const w=height*img.width/img.height;
    c.imageSmoothingEnabled=false;
    c.drawImage(img,-w*anchor,offset-height,w,height);
  }
  function romchik(p) {
    const h=p.helper;
    if(!h)return;
    const t=(Balance.duration.summon-p.effects.summon)%Balance.stats.windEvery;
    const index=t<14?3:t<29?4:t<48?5:t<60?0:1+Math.floor(g.tick/9)%2;
    save(h.x,470,0,h.dir,1);
    ellipse(0,-3,58,8,"#0a0b2277");
    frame(actions[0][index],index===5?180:201,.5,-Math.abs(sin(g.tick*.19))*4);
    restore();
  }
  // Each cel has its own silhouette. Keep a constant pixel scale through
  // the tuck, pin the feet on the floor and track the pelvis in flight.
  function makarov(p,show) {
    const sheet=actions[7];
    const pose=(n,anchor=.5,y=0)=>frame(sheet[n],sheet[n].height*220/sheet[1].height,anchor,y);
    function flip(t,lift) {
      const n=[4,5,6,7,8,9,10,11][Math.min(7,Math.floor(t*8))];
      const half=sheet[n].height*110/sheet[1].height;
      pose(n,.5,n>=5&&n<=9 ? half-107-lift : 0);
    }
    const a=p.attack;
    if(show!=null){
      const beat=show%108;
      if(beat>=27&&beat<91){
        const t=(beat-27)/64;
        return flip(t,104*sin(Math.PI*clamp((t-.125)/.625)));
      }
      return pose([0,1,3,2,11,1][Math.floor(beat/9)%6]);
    }
    if(a){
      const impact=Fight.moves[a][1], dt=p.age-impact;
      if(dt< -3)return pose(a==="fire"?1:4);
      if(dt< -1)return pose(3);
      if(dt<=5){
        if(a==="jab")return frame(sprites[6][2],220,.26);
        if(a==="body")return frame(actions[4][0],180,.3);
        if(a==="upper")return pose(13,.36);
        if(a==="kick"||a==="air")return pose(14,.21,a==="kick"?-38:0);
        if(a==="fire"||a==="throw")return pose(15,.31);
      }
      return pose(dt<10?(p.y?9:2):11);
    }
    if(p.y){
      const t=clamp((1-p.dy/Balance.stats.jump)/2);
      return flip(t,0);
    }
    const step=Math.floor(g.tick/14);
    const loop=[1,0,1,2];
    const n=loop[step%loop.length];
    c.translate(5*sin(g.tick*.116),0);
    pose(n);
  }
  function drawRig(p,i,scene,victory) {
    const {id,attack:a,effects:e}=p;
    const [animals,first,second,,dance]=actions;
    const phase=Math.floor(g.tick/9);
    const hand=["jab","body","upper"].includes(a);
    const beat=sin(g.tick*.22);
    let img,h=220,anchor=.5,dy=0;
    if(!scene&&!victory&&(!p.hp||p.knocked&&p.stun))return false;
    const solo=victory||scene?.kind==="dance"&&scene.owner===i;
    if(solo && scene?.kind==="dance" && scene.age>=scene.duration-56){
      const t=scene.age-scene.duration+56;
      if(p.pants)frame(Crew.pants({...p,attack:t>=23&&t<=36?"kick":""},false),210,.4);
      else if(t<6||t>=50)makarov(p,0);
      else if(t<23||t>36)frame(actions[7][t<23?5:10],175,.5,-16);
      else frame(actions[7][14],180,.28,-15);
      return true;
    }
    if(p.pants && !e.chicken){
      const cel=Crew.pants(p,solo);
      frame(cel,p.duck&&!a?155:220,hand?.4:.5);return true;
    }
    if(id===6 && (solo || (!scene&&!e.chicken&&!e.quad&&!e.cow&&!p.stun&&!p.guard&&
        (!p.duck||a)&&a!=="low"&&a!=="sweep"))){
      c.save();
      if(g.ids[0]===g.ids[1]&&i)c.filter="hue-rotate(135deg)";
      makarov(p,solo?(victory?(g.dizzy?280:180)-g.end:scene.age):null);
      c.restore();
      return true;
    }
    if(scene?.kind==="dance"){
      if(scene.age>=scene.duration-26){
        c.rotate(-.22*ease((scene.age-scene.duration+26)/5));
        frame(sprites[id][0],220);return true;
      }
      img=sprites[id][phase%3===0?3:0];
      h=phase%3===0?160:220;
      c.rotate(.15*beat);
    }else if(scene?.kind==="handshake"){
      if(scene.owner!==i)return false;
      img=dance[scene.age<95?3:scene.age<128?4:5];
      h=scene.age<95?220:scene.age<128?259:160;
    }else if(e.chicken){img=animals[phase%2?6:7];h=phase%2?190:216}
    else if(e.quad){img=second[p.walk?phase%3:0];h=125;dy=-Math.abs(beat)*6}
    else if(e.cow){img=animals[8];h=Balance.stats.cowHeight}
    else if(e.summon){img=first[7];h=166;dy=2*beat}
    else if(e.burst){img=first[8];anchor=.34;dy=sin(g.tick)*3}
    else if(p.smoking){img=first[2];dy=2*beat}
    else if(a==="hook"){img=first[p.age<6?0:1];anchor=p.age<6?.5:.28}
    else if(a==="laugh"){img=first[6];c.rotate(.06*beat)}
    else if(a==="ice"){img=second[p.age<14?5:6];anchor=p.age<14?.5:.3}
    else if(a==="toss"){img=p.age<9?sprites[id][0]:dance[6];anchor=p.age<9?.5:.33}
    else if(id===13&&hand){img=second[p.age<Fight.moves[a][1]?7:8];anchor=.33}
    else if(id===7&&hand){img=second[4];anchor=.36}
    else if(id===7&&p.m5&&!a&&!p.duck){img=second[3]}
    else if(id===16&&a==="rifle"){
      img=Arrivals.aim();anchor=.38;
      const dt=p.age-12;
      if(dt>=0&&dt<30&&dt%5<2){c.translate(-4,0);rect(116,-155,33,7,"#ffca50");rect(127,-161,8,18,"#ffffbd");}
    }
    else if(id===16&&g.end&&g.winner===i){img=actions[6][5]}
    else if(id===11&&hand){img=actions[6][6];anchor=.4}
    else if(id===11&&a==="kick"){img=actions[6][7];anchor=.25}
    else if(id===11&&p.duck&&!a){img=actions[6][8];h=155}
    else if(id===11&&!a&&!p.duck&&!p.stun&&p.hp){img=first[5]}
    else if(id===2&&hand){img=first[1];anchor=.28}
    if(!img)return false;
    if(hand&&!scene&&(id===7||id===2||id===11||id===13)){
      const extension=motion(p).hit;
      if(extension<.18)return false;
      c.translate(-18*(1-extension),0);
    }
    c.save();
    if(g.ids[0]===g.ids[1]&&i)c.filter="hue-rotate(135deg)";
    if(p.stun&&!p.guard&&g.freeze)c.filter="brightness(1.7)";

    frame(img,h,anchor,dy);
    if(p.guard&&p.hp&&!scene){
      c.beginPath();c.arc(-6,-121,103,-.8,.8);paint(null,"#92eeff",4);
    }
    c.restore();
    return true;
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
    if (p.id===6 && !g.scene && p.attack && p.attack!=="fire") {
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
    if (!s && !victory) {
      if (e.drunk) c.rotate(.18*sin(g.tick*.13));
      if (e.guardBreak) c.rotate(-.16);
      if (p.id===10) {
        c.scale(1.24,1.18);
        if (p.walk) c.rotate(.045*sin(g.tick*.17));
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
  return {before,body,after};
})();
