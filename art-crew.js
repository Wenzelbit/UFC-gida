// Whole cels on a keyed atlas. Effects are functions of the LAN snapshot.
const Crew=(()=>{
  const full=["Александр Артёмов","Юрий Лобацевич","Роман Овсеевич","Роман Малков","Сергей Сигида"];
  const names={jab:"Джеб",kick:"Удар ногой",body:"В корпус",low:"Лоу-кик",upper:"Апперкот",sweep:"Подсечка",
    throw:"Бросок",rush:"Рывок",parry:"Парирование",meteor:"Метеор",grapple:"Захват",vanish:"Исчезновение",
    overhead:"Сверху",relay:"Смена",focus:"Фокус",air:"В прыжке",airLight:"Лёгкий в воздухе",airMedium:"Средний в воздухе",spike:"Вниз"};
  const stages=["roof","arenas","arenas","arenas","moon","terrace","theatre","mist"].map(file=>{
    const img=new Image();img.src=file+".png";return img;
  });
  let props,shorts,screen;
  function load(sheets,cards){
    const steps=splitSheet(sheets[7],[[0,340,682,1024],[0,307,613,917,1221,1536]]);
    full.forEach((_,n)=>{
      const [head,bust,...frames]=splitSheet(sheets[n]);
      cards.set(21+n,{head,bust,frames});
      walkFrame.setPoses(21+n,[frames[0],...steps.slice(n*3,n*3+3)]);
    });
    props=splitSheet(sheets[5]);
    shorts=splitSheet(sheets[6]);
    screen=canvas(960,540);
  }
  function idle(p){
    const t=g.tick;
    const heavy=[10,14,19,22].includes(p.id);
    const beat=Math.sin(t*(heavy?.074:p.id===21?.2:.12));
    if(p.id===21||p.id===3)c.rotate(.04+.035*beat);
    if(p.id===25||p.id===13)c.translate(5*beat,0);
    if(p.id===23||p.id===24)c.rotate(.022*beat);
    c.translate(0,beat*(heavy?3:2));
  }
  function pose(p,i){
    const a=p.attack,e=p.effects,f=sprites[p.id];
    if(p.id<21)return null;
    if(g.scene?.owner===i)return f[p.id===24?5:6];
    if(a==="ram")return f[p.age<3?6:5];
    if(a==="quake"||a==="board"&&p.age<12)return f[5];
    if(e.bat&&!a)return e.bat>42?f[5]:f[1];
    if(e.dots&&!a)return f[e.dots>112?5:6];
    return null;
  }
  function pants(p,solo){
    const a=p.attack;
    return shorts[solo?[7,8,5,2][Math.floor(g.tick/9)%4]:
      a==="low"||a==="sweep"?4:p.duck?3:p.y?8:a?Fight.kicks.includes(a)?2:1:
      p.walk?[0,5,0,6][Math.floor(p.gait*4)]:0];
  }
  function stamp(img,x,y,h,d=1,angle=0){
    c.save();c.imageSmoothingEnabled=false;
    c.translate(Math.round(x),Math.round(y));c.scale(d,1);c.rotate(angle);
    const w=Math.round(img.width*h/img.height);
    c.drawImage(img,-w/2,-h/2,w,h);c.restore();
  }
  function milk(p,q){
    const t=72-p.effects.bottle%72,d=p.dir;
    const slam=Math.max(0,1-Math.abs(t-40)/14);
    const x=p.x-35*d,y=370-p.y;
    const end=x+(q.x-x-65*d)*slam,top=235-q.y;
    // Exaggerated elbow follows the bottle as the target moves.
    for(const [width,color] of [[48,"#200f25"],[40,"#b9562d"],[26,"#f49253"],[10,"#ffc285"]]){
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-90*d,top-68,end,top);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    stamp(props[slam>.45?4:3],end,top-30,slam>.45?130:162,d);
  }
  function effects(){
    c.save();
    for(const s of g.shots){
      const x=s.x,y=470-s.y;
      if(s.egg)stamp(props[2],x,y,66,1,Math.sin(g.tick*.14)*.35);
      if(s.kind==="board")stamp(props[s.sup?6:7],x,y,121,Math.sign(s.v),g.tick*.16);
      if(s.kind==="dot"){
        rect(x-11,y-11,22,22,"#271533");rect(x-8,y-8,16,16,"#fffad9");
      }
    }
    g.players.forEach((p,i)=>{
      const q=g.players[1-i],e=p.effects,d=p.dir,x=p.x,y=470-p.y;
      if(e.bottle)milk(p,q);
      if(e.bat){
        const t=75-e.bat,u=Math.min(1,t/32),v=Math.min(1,Math.max(0,(t-32)/13));
        c.save();c.translate((i?735:225)*(1-u)+(x+50*d)*u,(1-u)*110+(y-118)*u);
        c.scale(d,1);c.rotate(-1.4*u+v*1.6);
        const w=300*(1-u)+u*(100+v*(Math.abs(x-q.x)-140));
        rect(0,-10,w,21,"#2c1041");rect(1,-7,w-2,15,"#be4cfa");rect(3,-6,w-5,5,"#ffe7ff");
        c.restore();
      }
      if(e.quake)for(let n=0;n<17;n++)rect((n*101+57)%960,465-Math.abs(Math.sin(g.tick*.23+n))*33,11,8,"#634538");
      if(e.delivery||e.tickle){
        const courier=!!e.delivery,t=108-(e.delivery||e.tickle);
        const dest=courier?(x+q.x)/2:q.x-d*72;
        const u=Math.min(1,t/42,(108-t)/35);
        const hx=(d===1?-95:1055)*(1-u)+dest*u;
        stamp(courier?props[5]:sprites[10][t>38&&t<80?1+Math.floor(t/5)%2:0],hx,375+Math.sin(t*.5)*4,184,d*(t<74?1:-1));
        if(courier){
          label("Яндекс Еда",hx,269,18,"#ffdc36");
          if(t>33&&t<75)for(const f of [p,q]){
            const bx=hx+(f.x-hx)*Math.min(1,(t-33)/21);
            rect(bx-14,333,28,32,"#ffd12b");rect(bx-6,342,12,12,"#342029");
          }
        }else if(t>44&&t<80)label("ХА-ХА!",q.x,219,23,"#ffe760");
      }
      if(e.dots){
        rect(x-51,y-286,102,50,"#24152e");rect(x-47,y-282,94,42,"#fff3dc");
        rect(x-9,y-240,14,12,"#fff3dc");
        for(let j=0;j<3;j++)if(e.dots>108-j*36)rect(x+19-j*25,y-264,12,12,"#24152e");
      }
      if(g.scene?.kind==="nose"&&g.scene.owner===i){
        const h=Math.min(1,g.scene.age/45);
        stamp(sprites[24][6],x+d*(35+90*h),266,155*h+14,-d);
      }
      if(e.snot)for(let j=0;j<22;j++){
        const bx=x+Math.sin(13*j)*36,by=y-205+(j*17+g.tick*.65)%168;
        rect(bx,by,7,12+j%9,"#669328");rect(bx,by,4,7,"#c5f74e");
      }
      if(e.writing||p.notebook)stamp(props[8],x+d*53,y-120,e.writing?100:59,d);
      const status=e.ban?"НЕЛЬЗЯ • "+(Balance.titles[p.banned]||names[p.banned]||p.banned)+" "+Math.ceil(e.ban/72):
        e.snot||e.miss?"ПРОМАХ 50% • "+Math.ceil((e.snot||e.miss)/72):p.pants?"УРОН ×2":"";
      if(status)label(status,i?760:200,177,17,"#ffdb7f");
    });
    c.restore();
  }
  function tv(){
    const s=g.scene;
    if(s?.kind!=="tv")return;
    const z=Math.min(1,s.age/32,(s.duration-s.age)/20);
    const paint=screen.getContext("2d"),bg=stages[g.arena];
    paint.fillStyle="#15121c";paint.fillRect(0,0,960,540);
    if(bg?.naturalWidth){
      if(g.arena>=1&&g.arena<=3)paint.drawImage(bg,0,-542*(g.arena-1),960,1626);
      else{
        const scale=Math.max(960/bg.width,540/bg.height),bw=bg.width*scale,bh=bg.height*scale;
        paint.drawImage(bg,(960-bw)/2,(540-bh)/2,bw,bh);
      }
    }
    paint.drawImage(c.canvas,0,0,960,540);
    c.save();c.imageSmoothingEnabled=false;
    rect(0,0,960,540,"#170f19");
    const x=154*z,y=62*z,w=960-2*x,h=w*9/16;
    rect(x-23,y-22,w+46,h+60,"#604737");rect(x-16,y-16,w+32,h+48,"#171822");
    c.drawImage(screen,x,y,w,h);
    for(let r=y;r<y+h;r+=4)rect(x,r,w,1,"#08072132");
    rect(x+15,y+h+12,10,6,"#83ff8d");
    label("КАНАЛ "+(s.owner+1)+"     ◀ ▲ ▼ ▶     −2 HP     "+Math.ceil((s.duration-s.age)/72)+" с",420,y+h+23,17,"#ffde95");
    stamp(props[s.age-s.click<6?1:0],836,725-300*z,300);
    c.restore();
  }
  return {idle,full,load,pose,pants,effects,tv};
})();
