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
    ["ПОДБРОС И ПАДЕНИЕ     S + ↑",85]
  ];
  function place(g,n){
    const [p,q]=g.players;
    const run=B.stats.sprint*(p.id===10?B.stats.heavySpeed:p.id===16?B.stats.sokolovSpeed:1);
    const gap=[143+18*run,407,402,110,117,127][n-first];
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
    }
    return [0,0];
  }
  return {first,runs,place,commands};
})();
if(typeof module!=="undefined")module.exports=NightDrills;
