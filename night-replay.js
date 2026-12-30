// Input replay. A seek never renders, plays sounds or asks the AI for moves.
const NightReplay=(()=>{
  const F=typeof module!=="undefined"?require("./fight"):Fight;
  const version="3.10-72",copy=a=>JSON.parse(JSON.stringify(a));
  function record(game){
    return {version,ids:game.ids.slice(),seed:game.seed,arena:game.arena,round:game.number,
      frames:[],points:[[0,copy(game)]]};
  }
  function push(t,game,keys,release=0){
    t.frames.push([keys[0],keys[1],release]);
    if(t.frames.length%360===0)t.points.push([t.frames.length,copy(game)]);
  }
  function advance(game,frame){
    if(frame[2]&1)F.release(game,0);
    if(frame[2]&2)F.release(game,1);
    F.step(game,frame);
  }
  function seek(t,n) {
    if(![version,"3.9-72","3.8-72"].includes(t?.version))throw Error("Несовместимая версия повтора");
    const goal=Math.max(0,Math.min(t.frames.length,n));
    const [start,state]=t.points.findLast(([k])=>k<=goal);
    const game=copy(state);
    for(let i=start;i<goal;i++)advance(game,t.frames[i]);
    return game;
  }
  return {version,record,push,seek,advance};
})();
if(typeof module!=="undefined")module.exports=NightReplay;
