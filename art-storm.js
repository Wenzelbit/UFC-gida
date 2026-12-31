// The sequence is driven by server ticks, including its last frozen frame.
const Storm=(()=>{
  let stage,poses;
  function load(sheet){
    stage=sheet;
    poses=splitSheet(sheet,[[0,295,617,955,1254],[628,936,1254],[0,285,597,932,1254]]);
  }
  function draw(img,x,y,h,dir=1){
    const w=Math.round(h*img.width/img.height);
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(dir,1);
    c.drawImage(img,-w/2,-h,w,h);c.restore();
  }
  function rain(t,n){
    c.fillStyle=n>200?"#bad9ff58":"#dbf3ff99";
    for(let i=0;i<n;i++){
      const y=(i*149+t*(11+i%8))%565,x=((i*313-t*4)%1000+1000)%1000;
      c.save();c.translate(x,y);c.rotate(.26);c.fillRect(0,-22,n>200?1:2,13+i%18);c.restore();
      if(y>436)c.fillRect(x-4,y,8,1);
    }
  }
  function flames(t,x){
    for(let j=0;j<125;j++){
      const v=(t*5+j*37)%237,u=x+Math.sin(j*492+v*.03)*68;
      rect(Math.round(u),464-v,5+j%12,12+j%17,["#ff4219cc","#ffae18dc","#fff2a9","#fe652055"][j%4]);
    }
  }
  function paint(s){
    const i=s.owner,d=i?-1:1,t=s.age,age=t-144,finish=s.finish?t-s.finish:-1;
    const x=480-d*162,y=480+d*38,q=g.players[1-i];
    c.imageSmoothingEnabled=false;
    c.drawImage(stage,0,0,1254,625,(960-c.canvas.width)/2,0,c.canvas.width,540);
    fullLayer("#03142b44");
    c.save();c.translate(-36,0);
    for(const j of [0,1])rect(74+j*159,302,6,108,"#707b88");
    rect(47,261,223,47,"#faf6ea");rect(50,264,217,41,"#14151b");rect(53,267,211,35,"#faf6ea");
    c.font="bold 24px sans-serif";c.textAlign="center";c.fillStyle="#101116";c.fillText("ВОРОТЫНСК",158,293);c.restore();
    rain(t,480);
    if(t===51||t===55||age===120||age===300)fullLayer("#ffffff88");
    for(const u of [x,y]){
      c.fillStyle="#09081999";c.beginPath();c.ellipse(u,466,94,13,0,0,7);c.fill();
    }
    if(t<78)flames(t,x);
    if(t<53)draw(sprites[18][0],x,470,220,d);
    else draw(poses[finish>=0?2:t>=95&&t<130?1:0],x+(t>=95&&t<130?54*d:0),470,230,d);
    if(t>23&&t<66)flames(t+28,x);
    const sink=Math.max(0,Math.min(75,(t-106)*5)),base=470+sink;
    c.save();c.beginPath();c.rect(0,0,960,470);c.clip();
    const shake=age>=0 && finish<0 && age%36<6?6:0;
    const peel=Math.max(0,Math.min(1,(finish-16)/42));
    if(peel)draw(poses[3],y,base,220,-d);
    c.beginPath();c.rect(0,base-220+220*peel,960,221);c.clip();
    if(shake)c.filter="brightness(2)";
    draw(sprites[q.id][0],y+shake,base,220,-d);c.restore();
    if(sink)for(let j=0;j<21;j++)rect(y-75+j*7,462+j%5,9,4+j%7,j%2?"#332321":"#81513b");
    if(age>=-44 && finish<16){
      for(let j=0;j<4;j++){
        const side=j%2?1:-1,far=j>1;
        const dist=(far?147:93)+Math.max(0,-age*12,finish*24);
        const phase=(age+180+j*9)%36;
        const pose=age<0||finish>=0?4:phase<17?5:6;
        draw(poses[pose],y+side*dist,(far?443:486)-(age<0?Math.abs(Math.sin(t*.5))*8:0),far?154:175,-side);
      }
    }
    for(const impact of [120,300]){
      const left=impact-age;
      if(left>0&&left<33)draw(poses[7],y+left*9,422-left*14,105);
      if(left<=0&&left>-12)flames(t,y);
    }
    if(finish>=0){
      if(!g.ash)for(let j=0;j<68;j++){
        const r=(j*11+t*5)%170;
        rect(x+d*(72+r),282+Math.sin(j*27)*r*.39,4,3,"#c6edffca");
        if(peel>0&&peel<1)rect(y+Math.sin(j)*61,base-220+peel*202+j%30,5,9,"#bf4934");
      }
      label(finish<58?"ДИОР САВАЖ":"BRUTALITY",480,222,finish<58?26:50,"#ffe1b0");
    }
    rain(t+19,120);
  }
  function banner(){
    if(g.end)return;
    g.banners.forEach((b,i)=>{
      if(!b)return;
      const t=g.tick-b.tick;
      if(t>=85)return;
      c.save();c.globalAlpha=Math.min(1,(85-t)/16);
      c.translate((i?960:0)+(i?1:-1)*405*Math.pow(Math.max(0,1-t/13),3),g.ids[i]>=21?118:176);
      c.save();if(i)c.scale(-1,1);
      c.beginPath();c.moveTo(0,0);c.lineTo(434,0);c.lineTo(382,79);c.lineTo(0,79);c.clip();
      const grad=c.createLinearGradient(0,0,420,0);
      grad.addColorStop(0,"#a7200d");grad.addColorStop(.44,"#240c10");grad.addColorStop(1,"#08050b");
      rect(0,0,435,79,grad);
      c.filter="contrast(1.25) sepia(.6)";draw(heads[g.ids[i]],62+t*.12,128,146);c.filter="none";
      for(let k=0;k<3;k++){c.save();c.transform(1,0,-.6,1,131+k*8,0);rect(0,0,4,80,"#e5ad60");c.restore();}
      rect(0,0,440,2,"#ffd680");rect(0,77,440,2,"#996232");
      rect(t*9-45,0,34,78,"#fff2");c.restore();
      const dir=i?-1:1;
      label(Fight.names[g.ids[i]]+"   /   УЛЬТА",dir*260,26,13,"#d7a772");
      label(b.name.toUpperCase(),dir*260,57,Math.min(25,235/b.name.length*1.45),"#fff1d4");
      c.restore();
    });
  }
  return {load,paint,banner};
})();
