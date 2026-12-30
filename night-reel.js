// A practice-only, interruptible demonstration. These are command tapes,
// never scripted damage or assigned animation frames. Durations include the
// stops of the actual fight. Slots 19 and 20 showcase the alternate supers.
const NightReel=(()=>{
  const F=typeof module!=="undefined"?require("./fight"):Fight;
  const Strings=typeof module!=="undefined"?require("./night-strings"):NightStrings;
  const Drills=typeof module!=="undefined"?require("./night-drills"):NightDrills;
  const combos=28,common=32,sky=40;
  // title, command, spacing. Defenses include a real opposing input.
  const demos=[
    ["МЕТЕОР   SHIFT + →",576,315],["ПОДЛЁТ   SHIFT + E",2560,465],
    ["ЗА СПИНУ   SHIFT + Q",1536,324],["УДАР СВЕРХУ   SHIFT + ↑",544,155],
    ["ЗАХВАТ   ← + ↑",48,193],["ОТРАЖЕНИЕ   БЛОК + ←",272,133],
    ["ЗАРЯД   БЛОК + ↑",288,300],["ВСПЛЕСК   БЛОК + R",4352,190]
  ];
  const forms=[5,8,3,4,12,13,14],first=21;
  const labels=["ПЬЯНЫЙ МАСТЕР","КОНЬ","КВАДРОБЕР","КУРИЦА-ГИГАНТ","МИНИ","МОЛОЧНЫЙ ПУЛЕМЁТ","ГИГАНТ"];
  // Two follow-ups per transformation. Begin from an actual super, skill
  // or low-health trigger so the same timer also covers the landing.
  const duels=Drills.first+Drills.runs.length;
  const isForm=n=>n>=first&&n<combos||n>=duels&&n<duels+2*forms.length;
  const formIndex=n=>n>=duels?(n-duels)%forms.length:n-first;
  const behind=n=>n>=duels+forms.length;
  const exchange=n=>duels+formIndex(n)+(n>=duels&&!behind(n)?forms.length:0);
  const hero=slot=>isForm(slot)?forms[formIndex(slot)]:slot===19?8:slot===20?14:slot;
  const nextForm=slot=>isForm(slot)?(slot>=duels?duels+(behind(slot)?forms.length:0):first)+(formIndex(slot)+1)%forms.length:
    first+Math.max(0,forms.indexOf(hero(slot)));
  const slots=[0,1,2,3,4,5,6,7,8,19,9,10,11,12,13,14,20,15,16,17,18];
  const next=slot=>slots[(slots.indexOf(slot)+1)%slots.length];
  const duration=slot=>slot>=duels?197:slot>=Drills.first?Drills.runs[slot-Drills.first][1]:slot>=sky?188:slot>=common?91:slot>=combos?(slot===31?125:103):slot>=first?[216,354,216,216,216,204,216][slot-first]:slot===6?432:slot===8?360:slot===7?372:288;
  function create(slot,opponent,arena,pick=5){
    const id=slot>=combos&&!isForm(slot)?pick:hero(slot);
    const game=F.create(id,opponent,arena,0,7058);
    const [p,q]=game.players;
    game.intro=0;p.x=300;q.x=414;
    if(slot>=combos&&!isForm(slot)){
      if(slot>=Drills.first)Drills.place(game,slot);
      else {
        const gap=slot>=sky?183:slot>=common?demos[slot-common][2]:148;
        p.x=480-gap/2;q.x=p.x+gap;
      }
      game.power[0]=slot===common+6?0:300;
      if(slot===common+7)p.hp=F.balance.stats.sparkHP;
      return game;
    }
    if(id!==7)p.meter=F.balance.meter.limit;
    if(slot>=first){
      q.x=594;
      if(slot>=duels){
        const gap=behind(slot)?209:98;
        p.x=480-gap/2;q.x=480+gap/2;game.power[0]=300;
      }
      if(id===5)p.hp=F.balance.stats.demonHP;
      if(id===4){
        game.lab=true;
        game.forceChaos=F.balance.chaos.findIndex(a=>a.mode==="morph");
      }
    }
    return game;
  }
  function commands(game,slot){
    const [p,q]=game.players,id=p.id;
    let t=game.tick;
    if(slot===7){
      // Start empty, actually take two blows and approach before cashing out.
      if(t<156)return [t>112&&Math.abs(q.x-p.x)>110?(p.dir>0?2:1):0,t===12||t===25?32:0];
      t-=156;
    }
    if(slot>=duels){
      if(t===8&&id!==5)return commands(game,first+formIndex(slot));
      return Drills.link(game,behind(slot)?3:2,id===4?56:47);
    }
    if(slot>=Drills.first)return Drills.commands(game,slot);
    if(slot>=sky){
      if([10,23,36,49].includes(t))return [32,0];
      const last=game.events.findLast(e=>e.owner===0&&e.kind==="hit");
      if(!last)return [0,0];
      const dt=t-last.tick;
      if(last.string==="HHHH"&&dt===6)return [slot===sky?2560:1536,0];
      if(["rush","vanish","airLight","airMedium"].includes(last.attack)&&dt===6)return [16,0];
      return [0,0];
    }
    if(slot>=common){
      const n=slot-common;
      const active=n===5?t===16:n===6?t>=10&&t<73:t===10;
      return [active?demos[n][1]:0,n===5&&t===10?32:0];
    }
    if(slot>=combos){
      const key=Strings.paths[slot-combos][(t-10)/13];
      return [key==="L"?16:key==="H"?32:0,0];
    }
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
  function caption(slot,t,pick=5){
    if(slot>=duels)return labels[formIndex(slot)]+"     "+Drills.runs[behind(slot)?11:10][0];
    if(slot>=Drills.first)return slot===Drills.first+2&&pick===10?"ДВА ПРЫЖКА С ОПОРЫ     W     D + W":Drills.runs[slot-Drills.first][0];
    if(slot>=sky)return "↑ ↑ ↑ ↑    "+(slot===sky?"SHIFT + E":"SHIFT + Q")+"    ← ← ←";
    if(slot>=common)return demos[slot-common][0];
    if(slot>=combos){
      const path=Strings.paths[slot-combos];
      return Strings.title(pick,path).toUpperCase()+"    "+Strings.notation(path).split("").join(" ");
    }
    const id=hero(slot);
    if(slot===7){
      if(t<156)return t<56?"УРОН ПОВЫШАЕТ АГРЕССИЮ":"ЗАРЯД РАСТЁТ И В ДВИЖЕНИИ";
      t-=156;
    }
    if(slot>=first)return labels[slot-first];
    if(t<45)return id===7?"ПАССИВНАЯ АГРЕССИЯ":"СИЛЬНЫЙ УДАР";
    if(t<82)return "УДАР НОГОЙ";
    if(t<152)return F.balance.titles[F.balance.skills[id]].toUpperCase();
    return slot===19?"КОНЬ":slot===20?"ГИГАНТ":id===7?"СИЛЬНЫЙ УДАР":F.balance.ult[id].toUpperCase();
  }
  // Derive the target from an actual playback for this matchup. A fourth
  // heavy may be a kick, sweep or uppercut. A submitted key is never a hit.
  const air=[sky,sky+1,...Drills.air];
  const trainable=n=>air.includes(n)||n>=combos&&n<common;
  function lesson(slot,opponent,arena,pick){
    if(!trainable(slot))return;
    const run=create(slot,opponent,arena,pick),keys=[],hits=[];
    for(let n=0;n<duration(slot);n++){
      const cmd=commands(run,slot);
      if(cmd[0])keys.push(cmd[0]);
      F.step(run,cmd);
      for(const e of run.events)if(e.tick===run.tick&&e.kind==="hit"&&e.owner===0)
        hits.push([e.attack,e.string]);
      if(hits.length&&hits.length===keys.length&&
        (["spike","groundSmash"].includes(hits.at(-1)[0])||
         slot<common&&hits.length===Strings.paths[slot-combos].length))break;
    }
    return {keys,hits,index:0,damage:0,end:0,reason:""};
  }
  function judge(goal,game){
    if(goal.end)return;
    const [p,q]=game.players;
    const finish=reason=>{goal.end=game.tick;goal.reason=reason;};
    for(const e of game.events){
      if(e.tick!==game.tick||e.owner!==0)continue;
      if(e.kind==="miss")return finish("ПРОМАХ");
      if(e.kind!=="hit")continue;
      const [attack,string]=goal.hits[goal.index];
      if(p.displayCount!==goal.index+1)return finish("СЕРИЯ ПРЕРВАНА");
      if(e.blocked||attack!==e.attack||string!==e.string)return finish("ДРУГОЙ УДАР");
      goal.index++;
      goal.damage+=e.deltaHP;
      if(goal.index===goal.hits.length)return finish("");
    }
    if(!goal.index)return;
    const next=goal.hits[goal.index][0];
    if(["rush","vanish"].includes(next)&&!p.lift&&!p.series?.route)return finish("ПОЗДНЯЯ ПОГОНЯ");
    if(next==="groundSmash"&&p.dropFinish&&game.clock>p.dropFinish.until)return finish("ПОЗДНОЕ ДОБИВАНИЕ");
    if(!q.stun||!p.series||game.end)return finish("СЕРИЯ ПРЕРВАНА");
  }
  return {duels,exchange,isForm,air,trainable,lesson,judge,combos,common,sky,demos,hero,slots,next,forms,first,nextForm,duration,create,commands,caption};
})();
if(typeof module!=="undefined")module.exports=NightReel;
