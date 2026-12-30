// Eight pixel poses for a fighting shuffle. Coordinates are relative to the
// standing sprite, in a 220px cell. No stretching, rotation or tweening.
const walkFrame = (() => {
  // waist seam, hip centre, rear/front ankle, shoe cut, cloth (dark to light)
  const suits = [
    [117,3,-60,37,201,"19151e 312834 483b46 63525d"],
    [116,-4,-57,37,198,"8b4204 e49000 ffc81b ffe766"],
    [117,-1,-54,40,198,"68121b b51f18 e73f20 ff7141"],
    [114,0,-55,36,195,"11203c 254b78 477fa8 87c9ed"],
    [128,-4,-55,45,196,"320c43 641766 92258e ba49aa"],
    [127,-4,-64,43,199,"776276 ae9dac e4d9df fffaf5"],
    null, // Makarov has a bespoke dance sheet
    [115,-3,-58,45,197,"083338 126264 289190 5dc2b8"],
    [114,6,-60,37,200,"14152a 252d51 424d77 6b7baa"],
    [114,0,-55,40,200,"15121b 2d2732 493f48 6d6166"],
    [108,-6,-60,40,202,"8a3120 cb6241 f89965 ffd29a"],
    [105,-2,-55,37,199,"15121d 2e2531 473d46 67565d"],
    [119,0,-63,43,197,"15121c 29242f 403943 62575d"],
    [102,2,-58,41,198,"2d252e 635862 a09899 e9dbbf"],
    [106,-3,-55,35,194,"0a1519 15262b 293c3d 405654"],
    [109,0,-54,39,194,"101329 202341 30395e 525e80"],
    [115,0,-56,42,197,"101430 242c57 3a4878 576fa1"],
    [118,2,-62,45,199,"100e16 211d25 37323a 514952"],
    [109,-3,-62,43,198,"86051a c31127 f12734 ff5857"],
    [117,-1,-50,37,198,"24151b 472b26 704435 956448"],
    [121,-1,-48,36,195,"483329 946949 c59b6c f4d4a1"]
  ];
  // Rear foot x/y, front foot x/y, rear knee x/y, front knee x/y, torso x/y.
  const poses = [
    [0,0, 0,0, -31,155, 40,151, 0,0],
    [4,-8, -6,0, -22,148, 38,153, 2,2],
    [13,-14, -12,0, -11,143, 35,155, 3,3],
    [22,-7, -18,0, -9,149, 32,154, 2,1],
    [24,0, -24,0, -12,156, 30,151, 0,-1],
    [18,0, -21,-8, -17,157, 35,143, -2,-2],
    [12,0, -13,-15, -22,156, 43,137, -3,-1],
    [6,0, -4,-8, -27,156, 45,143, -2,1]
  ];
  const cache = new WeakMap();
  const metal = ["28212c","5c535d","998f92","e5dbce"];
  const gold = ["713508","c27a11","ffcb32","fff49b"];
  const white = ["767385","b3b4c6","e5e6f4","ffffff"];
  const leather = ["110f17","28232a","443942","75686b"];
  const skin = ["953522","cc6546","f39967","ffcca0"];

  function paint(img,id,n) {
    const [seam,mid,rear,front,cut,palette]=suits[id];
    const [rx,ry,fx,fy,rk,rh,fk,fh,x,y]=poses[n];
    const frame=canvas(200,228), o=frame.getContext("2d");
    const width=Math.round(img.width*220/img.height);
    const feet=[[rx,ry],[fx,fy]];
    const cloth=palette.split(" ");
    o.translate(100,8);
    o.imageSmoothingEnabled=false;
    // Scan-convert the hand drawn folds on an integer pixel grid.
    function poly(color,...points){
      o.fillStyle="#"+color;
      const ys=points.filter((_,i)=>i%2);
      for(let j=Math.floor(Math.min(...ys)/2)*2;j<Math.max(...ys);j+=2){
        const spans=[];
        for(let a=0,b=points.length-2;a<points.length;b=a,a+=2){
          const u=points[a+1],v=points[b+1];
          if((u>j)!==(v>j))spans.push(Math.round((points[a]+(j-u)*(points[b]-points[a])/(v-u))/2)*2);
        }
        spans.sort((a,b)=>a-b);
        for(let i=0;i<spans.length;i+=2)o.fillRect(spans[i],j,spans[i+1]-spans[i],2);
      }
    }
    const ink="0d0911";
    function leg(side,k,h,ankle){
      const [dx,dy]=feet[side], a=ankle+dx+(side?0:4),b=cut+dy+6;
      const s=side?1:-1,u=mid+x+s*13,v=seam+y-5;
      const loose=[4,5,7,12,14,16,17].includes(id);
      const r=loose?18:14,t=loose?14:10;
      const shorts=id===10||id===18;
      const pants=shorts?(id===10?gold:white):cloth;
      const shin=({1:white,3:["10213a","23528c","348cdb","68eeff"],8:["44200e","83451d","c08031","ffcc63"],9:leather,11:leather,15:leather})[id]||cloth;
      // The boot is copied whole at a fixed size. Its cuff sits behind the trouser hem.
      const left=side?Math.floor(width/2):0;
      o.save();
      o.beginPath();o.rect(left-Math.floor(width/2)+dx,cut+dy,width/2+1,220-cut);o.clip();
      o.drawImage(img,dx-Math.floor(width/2),dy,width,220);
      o.restore();
      poly(ink,u-17,v,u+17,v,k+r+2,h,k+r,h+9,(a+k)/2+t+4,(b+h)/2,a+t+2,b,a-t-2,b,(a+k)/2-t-5,(b+h)/2,k-r-2,h+6,k-r-2,h);
      const cx=(a+k)/2,cy=(b+h)/2;
      poly(shin[1],k-r,h,k+r,h,cx+t+2,cy,a+t,b-2,a-t,b-2,cx-t-3,cy);
      poly(shin[2],k-r,h,k+6,h,a-3,b-4,a-t,b-2);
      poly(shin[3],k-r+2,h+3,k-5,h+5,a-t+2,b-6);
      poly(shin[0],k+r,h,k+4,h+18,a+5,b-3,a+t,b-2);
      poly(shin[2],cx-t-2,cy,cx-3,cy-7,a-t,b-4);
      poly(shin[3],cx-t-1,cy,cx-t+6,cy-6,cx-t+2,cy+4);
      poly(shin[0],cx+t+1,cy-2,cx+t-4,cy+3,a+t,b-3);
      if(!shorts){
        poly(shin[0],k-r,h+4,k+4,h+1,k-r+4,h+9);
        poly(shin[1],k-6,h+9,k+8,h+5,k-1,h+12);
        poly(shin[3],a-t+1,b-5,a-2,b-8,a+4,b-5);
      }
      if(loose){
        poly(shin[0],a-t,b-12,a+9,b-21,a-3,b-9,a+t,b-16,a+5,b-5,a-7,b-4);
        poly(shin[3],a-t,b-9,a+1,b-17,a-7,b-9);
      }
      poly(pants[1],u-15,v,u+15,v,k+r,h,k+r-3,h+6,k-r,h+2,k-r,h);
      poly(pants[2],u-14,v,u+8,v,k-7,h-6,k+7,h-10,k-r,h+1);
      poly(pants[3],u-12,v+3,u-3,v+4,k-r+1,h-5);
      poly(pants[0],u+14,v+4,k+r,h,k+4,h+4,k+10,h-7,k-6,h-1);
      if(!shorts){
        poly(pants[0],u+13,v+2,u-5,v+10,u+6,v+9,k-6,h-6,u+13,v+7);
        poly(pants[3],u-13,v+9,u+6,v+3,u-9,v+10);
        poly(pants[1],k-r+1,h-8,k+6,h-14,k-3,h-9,k+5,h-8,k-r,h-3);
        poly(pants[3],k-r+1,h-5,k+1,h-9,k-4,h-6);
      }
      if(shorts){
        poly(skin[1],k-r+1,h-2,k+9,h-7,k+r,h+1,k+3,h+8,k-r,h+4);
        poly(skin[3],k-r+2,h-1,k,h-3,k-6,h+4,k-r+2,h+2);
        poly(id===10?"17308a":"e41128",u-15,v,u-10,v,k-r+5,h-3,k-r,h-2);
        if(id===18)poly(skin[2],k-7,h+6,k+8,h+4,k+3,h+12,k-8,h+12);
        else poly("273a91",a-t-1,b-14,a+8,b-13,a+t,b,a-t,b);
      }
      if([1,7,9,15].includes(id)&&!side)
        poly(({1:"231515",7:"fafafa",9:"ed2315",15:"ffcb42"})[id],u-15,v,u-11,v,k-r+5,h,k-r+1,h);
      if([2,3,9,13].includes(id)){
        const pad=id===2||id===9?leather:metal;
        poly(ink,k-14,h-6,k-5,h-14,k+10,h-12,k+14,h,k+6,h+13,k-10,h+11);
        poly(pad[1],k-12,h-5,k-4,h-12,k+8,h-10,k+12,h,k+5,h+10,k-8,h+9);
        poly(pad[3],k-11,h-4,k-4,h-12,k+8,h-9,k-3,h-7,k-9,h+4);
        poly(pad[2],k,h-6,k+8,h-6,k+9,h,k+2,h+5);
      }
      if(id===2||id===14)poly(gold[2],a-t,b-13,a+t,b-14,a+t,b-8,a-t,b-6);
    }
    const m=x+mid,v=seam+y;
    const tails={8:"672b14",11:"731529",13:"791120",15:"5c101d"};
    if(tails[id]){
      poly(ink,m-23,v-4,m+21,v-5,41,173,9,175,-9,166,-26,179,-66,170);
      poly(tails[id],m-20,v-2,m+18,v-3,38,170,11,171,-8,161,-26,176,-63,168);
      poly("351321",m+8,v,6,168,-5,162);
    }
    leg(0,rk,rh,rear);
    leg(1,fk,fh,front);
    // Coat edges overlap the rear thigh.
    if(id===8||id===11||id===13){
      const edge=id===8?"ce7836":"edb04a";
      poly(ink,m-25,v-4,m-12,v-3,-46+x,171,-64+x,170);
      poly(tails[id],m-23,v-4,m-14,v-4,-47+x,168,-61+x,168);
      poly(edge,m-16,v-4,m-13,v-3,-47+x,169,-52+x,169);
      poly(id===8?"9e4f20":"a31c27",m-23,v,-42+x,158,-58+x,166);
    }
    if(id===2)for(const d of [-1,1]){
      poly(ink,m+d*32,v-5,m+d*4,v-3,m+d*5,v+16,m+d*43,v+10);
      poly("d22618",m+d*31,v-5,m+d*5,v-3,m+d*6,v+14,m+d*40,v+8);
      poly("ffe237",m+d*34,v,m+d*6,v+5,m+d*7,v+11,m+d*37,v+5);
    }
    if(id===17){
      poly(ink,m-23,v,m+22,v,fx+62,194+fy,12,212,-17,214,rx-68,192+ry);
      for(let i=-2;i<=2;i++){
        const end=i*24+(i<0?rx:fx),low=210-Math.abs(i)*6+(i<0?ry:fy);
        poly(cloth[1],m+i*9-8,v,m+i*9+8,v,end+11,low,end-12,low);
        poly(cloth[2],m+i*9-6,v+6,end-1,low-15,end-10,low-5);
      }
    }
    if(id===13||id===17||id===4||id===5){
      const len=id===17?93:id===13?60:26;
      const color=id===17?"b48126":id===13?"89142a":id===5?"d52618":"321031";
      const r=id===13?11:5;
      poly(ink,m-r-2,v-5,m+r+2,v-5,m+r+2-x,v+len,m-r-2-x,v+len);
      poly(color,m-r,v-4,m+r,v-4,m+r-x,v+len-3,m-r-x,v+len-3);
      if(id===17||id===13)for(let j=3;j<len-4;j+=9)
        poly("ffda63",m-4,v+j,m,v+j-3,m+4,v+j,m,v+j+4);
    }
    o.beginPath();o.rect(-100,-8,200,8+seam+y);o.clip();
    o.drawImage(img,x-Math.floor(width/2),y,width,220);
    return {frame,feet,x,y};
  }
  const drawn=new Map();
  function frameFor(p){
    const img=sprites[p.id][0];
    let frames=cache.get(img);
    if(!frames)cache.set(img,frames=[]);
    const phase=Math.round((p.footwork||0)/6)&7;
    const steps=drawn.get(p.id);
    if(steps)return steps[Math.floor(phase/2)];
    return frames[phase]??=paint(img,p.id,phase);
  }
  frameFor.setPoses=(id,images)=>{
    drawn.set(id,images.map(img=>{
      const frame=canvas(200,220),o=frame.getContext("2d");
      const w=Math.round(img.width*220/img.height);
      o.imageSmoothingEnabled=false;
      o.drawImage(img,Math.round(100-w/2),0,w,220);
      return {frame};
    }));
  };
  return frameFor;
})();
