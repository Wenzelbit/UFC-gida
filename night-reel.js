// A practice-only, interruptible demonstration. These are command tapes,
// never scripted damage or assigned animation frames. Durations include the
// stops of the actual fight. Slots 19 and 20 showcase the alternate supers.
const NightReel=(()=>{
  const F=typeof module!=="undefined"?require("./fight"):Fight;
  const forms=[5,8,3,4,12,13,14],first=21;
  const labels=["ПЬЯНЫЙ МАСТЕР","КОНЬ","КВАДРОБЕР","КУРИЦА-ГИГАНТ","МИНИ","МОЛОЧНЫЙ ПУЛЕМЁТ","ГИГАНТ"];
  const hero=slot=>slot>=first?forms[slot-first]:slot===19?8:slot===20?14:slot;
  const nextForm=slot=>slot>=first?first+(slot-first+1)%forms.length:
    first+Math.max(0,forms.indexOf(hero(slot)));
  const slots=[0,1,2,3,4,5,6,7,8,19,9,10,11,12,13,14,20,15,16,17,18];
  const next=slot=>slots[(slots.indexOf(slot)+1)%slots.length];
  const duration=slot=>slot>=first?[216,354,216,216,216,204,216][slot-first]:slot===6?432:slot===8?360:slot===7?216:288;
  function create(slot,opponent,arena){
    const id=hero(slot);
    const game=F.create(id,opponent,arena,0,7058);
    const [p,q]=game.players;
    game.intro=0;p.x=300;q.x=414;
    if(id===7)p.anger=F.balance.stats.aggression;
    else p.meter=F.balance.meter.limit;
    if(slot>=first){
      q.x=594;
      if(id===5)p.hp=F.balance.stats.demonHP;
      if(id===4){
        game.lab=true;
        game.forceChaos=F.balance.chaos.findIndex(a=>a.mode==="morph");
      }
    }
    return game;
  }
  function commands(game,slot){
    const t=game.tick,[p,q]=game.players,id=p.id;
    const run=p.dir>0?514:513;
    if(slot>=first){
      if(t===8&&id!==5)return [id===4?2048:id===8||id===14?4104:4096,0];
      if(id===13)return [0,0];
      if(id===12&&t===177)return [4,0];
      if(t>=55&&t<102&&Math.abs(q.x-p.x)>110)return [run,0];
      if(id===8&&t>145){
        const gap=Math.abs(q.x-p.x);
        return [0,gap>120?(q.dir<0?513:514):t%34===0?32:0];
      }
      return [t===105?32:t===140?(id===8||id===5||id===12?2048:64):0,0];
    }
    let k=0;
    if(t===12)k=id===7?16:32;
    if(t===47)k=64;
    if(t===86)k=2048;
    if(id===8&&t>=133&&t<155&&Math.abs(q.x-p.x)>115)k=run;
    if(t===156&&id!==7)k=slot>=19?4104:4096;
    if(id===7&&t===158)k=32;
    if([1,3,9,12,18,8,14].includes(id)&&slot!==8&&t>195&&t<223&&Math.abs(q.x-p.x)>115)k=run;
    if(t===224&&[1,3,9,12,18].includes(id))k=id===12?128:16;
    if(t===224&&slot===20)k=32;
    if(t===241&&slot===19)k=2048;
    if(t===220&&id===0)k=4;
    return [k,0];
  }
  function caption(slot,t){
    const id=hero(slot);
    if(slot>=first)return labels[slot-first];
    if(t<45)return id===7?"ПАССИВНАЯ АГРЕССИЯ":"СИЛЬНЫЙ УДАР";
    if(t<82)return "УДАР НОГОЙ";
    if(t<152)return F.balance.titles[F.balance.skills[id]].toUpperCase();
    return slot===19?"КОНЬ":slot===20?"ГИГАНТ":id===7?"СИЛЬНЫЙ УДАР":F.balance.ult[id].toUpperCase();
  }
  return {hero,slots,next,forms,first,nextForm,duration,create,commands,caption};
})();
if(typeof module!=="undefined")module.exports=NightReel;
