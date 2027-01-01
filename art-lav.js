const Lav = (()=>{
  function draw(p,i){
    if(!p.roll&&!p.minis&&p.attack!=="energy")return false;
    c.save();
    c.imageSmoothingEnabled=false;
    if(i&&g.ids[0]===19)c.filter="hue-rotate(135deg)";
    function sprite(index,x,y,dir,h,angle=0){
      const img=sprites[19][index],w=Math.round(h*img.width/img.height);
      c.save();
      c.translate(Math.round(x),Math.round(y-h/2));
      c.rotate(angle);c.scale(dir,1);
      c.drawImage(img,-Math.floor(w/2),-Math.floor(h/2),w,h);c.restore();
    }
    function bubble(x,y,r,alpha){
      c.save();
      c.globalAlpha=alpha;
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);
      c.fillStyle="#77ecff24";c.fill();
      c.strokeStyle="#affaff";c.lineWidth=3;c.stroke();
      c.beginPath();c.arc(x,y,r*.9,3.8,4.4);c.stroke();
      c.restore();
    }
    if(p.roll){
      const size=Math.round(156+56*Math.min(1,(Balance.stats.rollTime-p.roll)/15));
      const y=470-p.y;
      sprite(7,p.x,y,1,size,p.rollAngle);
      bubble(p.x,y-size/2,size/2+3,.68);
    }else if(p.minis){
      const age=Balance.stats.swarmTime-p.swarm,enemy=g.players[1-i];
      if(age<28)for(let j=0;j<20;j++){
        const a=j*2.4,r=86+age*(2+j%3);
        bubble(p.x+r*Math.cos(a),362+r*Math.sin(a),3+j%8,1-age/28);
      }
      p.minis.forEach((v,j)=>{
        const d=enemy.x>=v.x?1:-1;
        const arc=Math.sin(Math.PI*Math.min(1,age/36));
        const y=466+(j%3)*7-arc*(50+12*j);
        if(v.down){
          const body=Knockout.prone(19),h=104*body.height/body.width;
          c.save();c.translate(v.x,y);c.scale(d,1);c.drawImage(body,-52,-h,104,h);c.restore();
        }else sprite(v.punch?1:8,v.x+d*v.punch*2,y,d,102,d*.06*Math.sin(g.tick*.17+j));
      });
    }else{
      const shield=p.age<Fight.hz;
      sprite(shield?5:6,p.x,470,p.dir,220);
      if(shield)bubble(p.x,360,114,.85);
      else for(let j=0;j<8;j++){
        const y=455-(p.age*2+j*27)%199,x=p.x+(j%2?70:-70);
        c.fillStyle=j%2?"#ffdb4d":"#bf84ff";
        c.fillRect(x-4,y,10,2);c.fillRect(x,y-4,2,10);
      }
    }
    c.restore();return true;
  }
  return {draw};
})();
