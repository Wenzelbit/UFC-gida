// Two input tapes. Only the demo starts with both ultimate meters ready.
const NightDemo=(()=>{
  const engine=typeof module!=="undefined"?require("./fight"):Fight;
  function create(){
    const game=engine.create(5,8,4,0,7058);
    for(const p of game.players)p.meter=engine.balance.meter.limit;
    return game;
  }
  function commands(t){
    let x=0,y=0;
    if(t>=100&&t<124){x=514;y=513}
    if(t===124){x=2;y=1}
    const series={0:16,10:32,24:40,40:4,42:16,52:32,63:64};
    x=x||series[t-139]||0;
    if(t===263)y=4096;
    if(t>=462&&t<479)y=2;
    if(t>=487&&t<=494)y=256;
    if(t===484)x=16;
    if(t>=509&&t<518)y=2;
    if(t>=526&&t<574)x=series[t-526]||0;
    if(t===573)y=320;
    if(t===632)y=2048;
    if(t===675)x=2048;
    if(t>=723&&t<740){x=513;y=514;}
    if(t>=754&&t<854)x=t===817?65:series[t-754]||0;
    if(t>=877&&t<923)x=513;
    if(t>=877&&t<913)y=1;
    if(t>=947&&t<1047)x=t===1010?65:series[t-947]||0;
    if(t===1075)x=4096;
    return [x,y];
  }
  function legacy(t){
   let x=0,y=0;
   if(t===104)x=2048;
   if(t>=146&&t<152)x=2;
   if(t===151)y=517;
   if(t===191)x=40;
   if(t===201)x=4;
   if(t===211)x=16;
   if(t===218)x=64;
   if(t===276||t===280)x=1;
   if(t>=277&&t<300)y=2;
   if(t===321)y=2048;
   if(t>=380&&t<420){x=514;y=513;}
   if(t===435)y=4096;
   if(t>=625&&t<669){x=2;y=2;}
   if(t===682)x=2048;
   if(t===745)x=4096;
   if(t>=820&&t<852)y=2;
   if(t===855)x=64;
   if(t>=897&&t<923)y=2;
   if(t===927)x=517;
   if(t===951)x=64;
   if(t===989)y=1024;
   if(t>=1029&&t<1060)x=514;
   if(t>=1029&&t<1058)y=1;
   if(t===1062)x=40;
   if(t===1072)x=4;
   if(t===1082)x=16;
   if(t===1089)x=66;
   return [x,y]
  }
  return {create,commands,legacy,duration:1272};
})();
if(typeof module!=="undefined")module.exports=NightDemo;
