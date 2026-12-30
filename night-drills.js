// Practice examples use the same physical key masks as a live match.
const NightDrills=(()=>{
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const first=42;
  const runs=[
    ["ИЗ БЕГА В УДАР     SHIFT + D     ↑",71],
    ["ПРЫЖОК И ПРИЗЕМЛЕНИЕ     D + W",86],
    ["ВТОРОЙ ПРЫЖОК     W     W",99],
    ["РЕАКЦИЯ НА УДАРЫ     В ГОЛОВУ И КОРПУС",92],
    ["БЛОК     ПРОБЕЛ     S + ПРОБЕЛ НИЖНИЙ БЛОК",88],
    ["ПОДБРОС И ПАДЕНИЕ     S + ↑",85],
    ["БЛИЖНИЙ ЗАХВАТ     Q",82],
    ["ЗАХВАТ С РАЗБЕГА     ← + ↑",93],
    ["S + ↑    SHIFT + E    ↑ ↑ ↑    ЗЕМЛЯ ↑",148],
    ["S + ↓    SHIFT + Q    ← ← ←",136],
    ["Q    SHIFT + E    ← ↑ ↑    ЗЕМЛЯ ↑",158],
    ["← + ↑    SHIFT + Q    ↑ ← ←",155]
  ];
  function place(g,n){
    const [p,q]=g.players;
    const run=B.stats.sprint*(p.id===10?B.stats.heavySpeed:p.id===16?B.stats.sokolovSpeed:1);
    const gap=[143+18*run,407,402,110,117,127,103,228,151,154,103,228][n-first];
    p.x=480-gap/2;q.x=480+gap/2;
  }
  function commands(g,n){
    const t=g.tick,[p,q]=g.players,step=(q.x-p.x>119?1:0);
    switch(n-first){
      case 0:return [t>=6&&t<24?514:t===24?32:0,0];
      case 1:return [t===10?6:0,0];
      case 2:return [t===9?4:t===(p.id===10?47:32)?6:0,0];
      case 3:return [0,t===9?16:t===47?32:t>30&&t<46?step:0];
      case 4:return [t<36?256:t<73?264:0,t===12?16:t===51?128:t>=37&&t<50?step:0];
      case 5:return [0,t===10?40:0];
      case 6:return [t===10?1024:0,0];
      case 7:return [t===10?48:0,0];
      case 8:case 9:case 10:case 11:{
        return link(g,n-first-8,10);
      }
    }
    return [0,0];
  }
  function link(g,idx,start){
    const t=g.tick;
    if(t===start)return [[40,136,1024,48][idx],0];
    const e=g.events.findLast(e=>e.owner===0&&["launcher","hit","touchFinish"].includes(e.kind));
    if(!e)return [0,0];
    const dt=t-e.tick;
    if(e.kind==="launcher"&&dt===(idx<2?6:14))return [idx%2?1536:2560,0];
    if(e.kind==="touchFinish"&&dt===3)return [32,0];
    if(e.kind==="hit"&&dt===8&&["rush","vanish","airLight","airMedium","airDrive","airKnee"].includes(e.attack)){
      const sequence=["HHH","LLL","LHH","HLL"][idx];
      const beat=["rush","vanish"].includes(e.attack)?0:["airDrive","airLight"].includes(e.attack)?1:2;
      return [sequence[beat]==="H"?32:16,0];
    }
    return [0,0];
  }
  return {first,runs,place,commands,link,groundCount:8,air:[first+8,first+9,first+10,first+11]};
})();
if(typeof module!=="undefined")module.exports=NightDrills;
