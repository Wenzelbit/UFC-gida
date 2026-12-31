// Uploaded tracks play locally. Match selection never consumes combat RNG.
const Music = (() => {
  const bed=document.getElementById("theme"), m5=new Audio("m5.mp3");
  let driver=-1;
  function stopM5(){m5.pause();driver=-1}
  function soundtrack(quiet){
    // Share one channel in mirror matches. Join the other car in sync.
    const i=g.players[driver]?.m5?driver:g.players.findIndex(p=>p.m5);
    if(i<0||quiet){stopM5();return false}
    const elapsed=(Balance.stats.m5Ticks-g.players[i].m5)/Fight.hz;
    if(driver!==i){
      driver=i;
      m5.currentTime=elapsed;
      play(m5);
    }
    m5.volume=FXAudio.effectLevel()<1 ? .19 : .26;
    return true;
  }
  const outcomes={VICTORY:new Audio("victory.wav"),DEFEAT:new Audio("defeat.wav")};
  let announced=false;
  const calls=["round1","round2","round3","fight"].map(name=>new Audio(name+".mp3"));
  let unlocked=false, scene="", lastPick=0, round=0, phase=0, suspended=true, call=null;
  function play(a){a.play().catch(()=>{});}
  function choose(){
    const n=1+Math.floor(Math.random()*(lastPick?5:6));
    lastPick=lastPick && n>=lastPick?n+1:n;
    return "battle"+lastPick+".m4a";
  }
  function load(){
    if(scene!=="menu"||bed.getAttribute("src")!=="menu.m4a")bed.src=scene==="menu"?"menu.m4a":choose();
    bed.loop=scene==="menu";
    bed.volume=scene==="menu" ? .38 : .23;
    if(!suspended)play(bed);
  }
  bed.onended=()=>{if(scene==="fight")load()};
  function stopCall(){
    if(call){call.pause();call.onended=null;call=null}
  }
  function announce(a){
    stopCall();
    call=a;
    a.currentTime=0;
    const finish=()=>{if(call===a)call=null};
    a.onended=a.onerror=finish;
    a.play().catch(finish);
  }
  function update(){
    if(!unlocked)return;
    const next=g?"fight":"menu";
    const quiet=!enabled || (paused&&!online) || document.hidden;
    const resume=suspended&&!quiet;
    if(quiet&&!suspended){bed.pause();call?.pause()}
    suspended=quiet;
    if(scene!==next){
      announced=false;stopM5();scene=next;round=phase=0;stopCall();load();
    }else if(resume){play(bed);if(call)play(call)}
    if(!g)return;
    if(round!==g.number){
      round=g.number;phase=0;stopCall();
    }
    // Crossing a threshold also works when a LAN snapshot skips a tick.
    if(g.intro<=Balance.stats.introTicks && phase===0){
      phase=1;
      if(g.intro>Balance.stats.fightTicks&&!quiet)announce(calls[Math.min(round,3)-1]);
    }
    if(g.intro<=Balance.stats.fightTicks && phase===1){
      phase=2;
      if(g.intro>0&&!quiet)announce(calls[3]);
    }
    if(!announced && (g.done || g.end && g.end<=64)){
      const result=Feedback.verdict();
      if(result){
        announced=true;
        if(!quiet&&!g.finish)announce(outcomes[result]);
      }
    }
    const dance=g.scene?.kind==="dance" || (g.end&&g.winner>=0&&g.ids[g.winner]===6&&!g.finish);
    const active=soundtrack(quiet);
    const target=g.finish ? .055:announced&&call?.src? .09 : active?0:.23*(dance ? .65 : call||FXAudio.effectLevel()<1 ? .92 : 1);
    if(Math.abs(bed.volume-target)>.0001)bed.volume+=(target-bed.volume)*(active ? .13 : .055);
  }
  function unlock(){
    unlocked=true;
    update();
    if(!suspended&&bed.paused)play(bed);
  }
  window.addEventListener("pointerdown",unlock);
  window.addEventListener("keydown",unlock);
  document.addEventListener("visibilitychange",update);
  return {update,unlock,rematch(){Feedback.reset();scene=""}};
})();
