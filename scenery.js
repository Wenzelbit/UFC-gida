const venues=[],musicians=[];
function loadVenues(background,kaluga,band){
  const grid=[0,313,627,940,1254];
  musicians.push(...splitSheet(band,[grid,grid]));
  const style=document.createElement("style");
  for(let id=8;id<Balance.arenas.length;id++){
    const local=id<10,atlas=local?kaluga:background,n=id-(local?8:10);
    const cols=local?1:4,rows=local?2:4;
    const w=atlas.width/cols,h=atlas.height/rows;
    // Keep the concert wings on wide displays and the entire monument in frame.
    const tile=canvas(local?1200:416,local?540:234);
    tile.getContext("2d").drawImage(atlas,n%cols*w+3,Math.floor(n/cols)*h+3,w-6,h-6,0,0,tile.width,tile.height);
    const img=venues[id]=new Image();
    img.src=tile.toDataURL("image/png");
    style.append(':is(main,.arenaArt)[data-arena="'+id+'"]{background-image:url('+img.src+');image-rendering:pixelated}');
  }
  document.head.append(style);
}
// The same stage loop is used by the selector and both network seats.
// Positions are derived from time, independent of the combat RNG.
function drawScenery(c,id,t,cheer=false) {
  const {sin,cos,round,abs,PI}=Math;
  const pixel=(x,y,w,h,color)=>{
    c.fillStyle=color;
    c.fillRect(round(x),round(y),round(w),round(h));
  };
  function glow(x,y,r,color) {
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,"transparent");
    pixel(x-r,y-r,r*2,r*2,light);
  }
  function fog(y,color){
    for(let i=0;i<10;i++){
      c.save();
      c.translate(((i*251+t*(.22+i%3*.13))%1480)-260,y+sin(i*5+t*.009)*16);
      c.scale(1,.17+.03*(i%3));
      glow(0,0,165+i%4*22,color);
      c.restore();
    }
  }
  function birds(y,color,count,speed){
    const x=(t*speed)%1760-80;
    for(let i=0;i<count;i++){
      const u=x-i*32, v=y+sin(.01*t+i)*12+(i%2?i:-i)*6;
      if(u<0||u>980)continue;
      const flap=round(sin(t*.24+i)*3);
      pixel(u-3,v,7,3,color);
      for(const sign of [-1,1]){
        pixel(u+sign*4-2,v-2,4,2,color);
        pixel(u+sign*7-2,v-3+flap/2,4,2,color);
        pixel(u+sign*10-1,v-4+flap,3,2,color);
      }
    }
  }
  function leaf(j,color){
    const x=(j*215+t*(.6+j%4*.32))%1080-50+16*sin(j+t*.04);
    const y=70+(j*157+t*(.35+j%3*.21))%366+12*cos(j+t*.025);
    pixel(x,y,3+2*sin(t*.1+j),2,color);
    pixel(x+2,y-2,2,2,color);
  }
  function crowd(x,y,n){
    const coats=["#843a28","#353051","#326266","#7e562f","#49537a","#783945"];
    for(let j=0;j<n;j++){
      const a=x+j*14, f=t*.064+j*.38, up=cheer||sin(j*.8+t*.045)>.12;
      const b=y-34-j%3*3;
      const shirt=coats[j%coats.length],skin=j%3?"#d19565":"#a66a4e";
      pixel(a-5,b+16,4,y-b-16,"#211934");pixel(a+1,b+16,4,y-b-16,"#271d36");
      pixel(a-6,b+7,12,15,"#24192b");pixel(a-5,b+7,10,13,shirt);
      pixel(a-4,b,8,7,skin);pixel(a-4,b-2,8,4,"#291727");pixel(a-4,b+1,2,3,"#291727");
      pixel(a-2,b+4,4,sin(t*.15+j*.3)>.15?2:1,"#4a2d29");
      for(const d of [-1,1]){
        const raise=up && (cheer||d===1||j%3===0);
        for(let k=0;k<6;k++){
          const dx=5+Math.min(k,2)+(raise?k*sin(f+d)*.9:0);
          pixel(a-1+d*dx,b+9+k*(raise?-2.6:1.9),3,4,k<3?shirt:skin);
        }
      }
    }
  }
  c.save();
  if(id===0||id===1){
    for(let i=1;i<=53;i++){
      const y=id===1?(t*1.6+i*177)%480:480-((t*(1+i%3)*.65+i*177)%450);
      pixel((i*691)%960+15*sin(i+t*.03),y,2,3,id===1?"#ffffffdc":"#ffb438bb");
    }
  }
    if(id===6){
      for(let j=0;j<32;j++){
        const u=((t+17*j)%42)/42;
        const x=(j%2?493:462)+(j%9-4)*9*u;
        const y=375-(48+j%7*4)*4*u*(1-u);
        pixel(Math.round(x),Math.round(y),2,3,"#dcffffbb");
      }
    } else if(id===7){
      for(const x of [205,304,432,736,885]){
        for(let j=0;j<10;j++){
          const phase=j*39+x+t*.043;
          pixel(Math.round(x+sin(phase)*15),416+10*j,5+Math.round(4*cos(phase)),2,
            sin(phase*2)>.35?"#ffec9e9a":"#ff95612d");
        }
      }
    } else if(id===4) {
      for(let j=0;j<12;j++)
        {
          const x=(59+j*451)%932,y=132+(73*j)%124,r=2+1.6*cos(j*85+t*.044);
          pixel(x-r,y,2*r,1,"#d9f6ffd4");pixel(x,y-r,1,2*r,"#d9f6ffd4");
        }
    } else if(id===3) {
      for(let j=0;j<20;j++){
        const x=(t*(2+j%3)+j*83)%1020-30;
        pixel(x,385+(j*59)%101+7*sin(j+t*0.08),6+(j%8),1,"#ffe2a37d");
      }
    } else if(id===2){
      for(let j=0;j<3;j++){
        c.save();
        const u=(t+j*148)%460;
        c.translate(100+320*j+65*sin(u*0.042),120+u*0.79);
        c.rotate(u*0.038);
        c.scale(1,cos(u*0.05));
        c.globalAlpha=0.25;
        pixel(-6,-9,12,18,"#ffe6c1");
        pixel(-3,-4,7,2,"#180f27");
        c.restore();
      }
    }
  switch(id){
    case 0:
      for(const x of [105,855])glow(x,102,64+9*sin(t*.21+x),"#ff781453");
      fog(374,"#bb5a411f");birds(139,"#1d1029",5,1.3);
      break;
    case 1:
      for(let j=0;j<12;j++)leaf(j,"#ffa2ccdc");
      fog(395,"#c0dfff32");
      break;
    case 2:
      for(const x of [96,160,844,890]){
        const pulse=sin(x+t*.042);
        glow(x,291,34+6*pulse,"#59ccff31");
        pixel(x,304,3,2,pulse>0?"#51ffb6":"#115499");
      }
      // A late flight through the windows, with a blinking navigation light.
      {const x=800-t*.83%1150;
        if(x>162){
          pixel(x,202,9,2,"#f7eaca");pixel(x+4,200,2,6,"#d4c2ed");
          if(t%66<8)pixel(x+9,202,3,2,"#ff4a42");
        }}
      break;
    case 3:
      birds(118,"#47201c",3,.9);
      fog(385,"#ffbf5138");
      for(let i=0;i<2;i++){
        const x=(t*2.35+1160*i)%2250-80;
        if(x>995)continue;
        const y=405-abs(sin(x*.04))*16;
        for(let j=0;j<46;j++){
          const a=j*2.41+x/16,r=7+j%10;
          pixel(x+r*cos(a),y+r*sin(a),4,3,j%3?"#692f19":"#c88738");
        }
      }
      break;
    case 4:
      {const u=(t%690)/100;
        if(u<1)for(let i=0;i<18;i++){
          c.globalAlpha=(1-i/18)*sin(PI*u);
          pixel(293+621*u-i*5,12+182*u-i*1.5,6,2,"#ceefff");
        }
        c.globalAlpha=1;
        for(const x of [445,497])if((t+x)%112<15)glow(x,85,8,"#ff4b32ce");
      }
      break;
    case 5:
      for(let i=0;i<18;i++){
        const x=50+(i*137)%852+24*cos(.015*t+i), y=125+(i*97)%245+15*sin(.028*t+i);
        const p=sin(i*31+t*.047);
        if(p>0){glow(x,y,10*p,"#ffe0418f");pixel(x,y,2,2,"#fffaaa")}
      }
      for(let i=0;i<4;i++){
        const x=480+360*sin(i*7+t*.006), y=165+i*44+sin(t*.062+i)*12;
        const w=2+round(4*abs(sin(t*.25+i)));
        for(const d of [-1,1]){
          pixel(x+(d<0?-w-1:1),y-3,w,5,i%2?"#ffae46":"#7eeafa");
          pixel(x+(d<0?-w:1),y+2,w-1,3,i%2?"#e94d26":"#457aff");
        }
        pixel(x,y-2,2,6,"#26132a");
      }
      break;
    case 6:
      crowd(165,353,8);crowd(705,353,7);
      birds(114,"#343855",6,1.7);
      for(let j=0;j<9;j++)leaf(j,"#76aa29");
      for(let i=0;i<4;i++){
        const u=(t+i*115)%780;
        const x=335+i*77+sin(u*.018)*26, y=425+i%2*9;
        const peck=sin(t*.16+i)>.5;
        if(u<594){
          pixel(x-7,y,14,2,"#37264660");pixel(x-3,y-4,2,4,"#b64d26");
          pixel(x-7,y-10,13,7,"#474961");pixel(x-6,y-9,8,4,"#9095aa");
          pixel(x+3,y-(peck?7:14),5,6,"#324057");pixel(x+8,y-(peck?3:12),3,2,"#ffb74c");
        }else{
          const h=sin((u-594)*PI/186);
          const wing=sin(t*.33+i)*9;
          pixel(x-6,y-8-130*h,14,5,"#424961");
          pixel(x-3,y-8-130*h+Math.min(0,wing),7,abs(wing)+3,"#898fa7");
        }
      }
      break;
    case 8:{
      if(!musicians.length)break;
      c.imageSmoothingEnabled=false;
      const beat=t*PI/18;
      for(const d of [-1,1]){
        const x=480+d*266,y=206,end=480+195*sin(t*.022+d);
        c.save();c.globalCompositeOperation="lighter";
        const beam=c.createLinearGradient(x,y,end,415);
        beam.addColorStop(0,d===1?"#ff577d9c":"#5faaff9c");beam.addColorStop(1,"#e399ff08");
        c.fillStyle=beam;c.beginPath();c.moveTo(x,y);c.lineTo(end-89,415);c.lineTo(end+89,415);c.fill();
        glow(x,y,48+12*cos(beat),"#ffd5ca98");c.restore();
      }
      for(const [row,x,y,h] of [[1,527,330,88],[0,339,386,114],[3,616,385,110],[2,480,399,123]]){
        const index=Math.floor(t/(row===2?18:9)+row)%4;
        const frame=musicians[4*row+index],w=round(h*frame.width/frame.height);
        c.drawImage(frame,x-round(w/2),y-h,w,h);
      }
      fog(388,"#cf8fee32");
      crowd(33,387,11);crowd(793,387,11);
      break;
    }
    case 9: birds(145,"#423b4b",6,1.3);break;
    case 11:case 13:case 22:
      for(let j=0;j<21;j++)leaf(j,id===11?"#f99129":"#93b353");
      break;
    case 16:
      for(let j=0;j<4;j++)glow(220*j+140,172,140+50*sin(t*.09+j),j%2?"#f446ab55":"#685bff66");
      break;
    case 25:birds(104,"#fff9da",4,1.6);fog(390,"#cffbff29");break;
    case 7:
      fog(378,"#c5b7d646");fog(407,"#f3d9b524");
      for(const [x,y] of [[207,199],[304,263],[434,236],[739,174],[887,96]])
        glow(x,y,36+3*sin(t*.074+x),"#ffc03a47");
      break;
  }
  c.restore();
}
