// Consume the shared event stream even when the audio channel is muted.
const Feedback=(()=>{
  let last=-1,round=-1,tick=-1,finished=false,resultPlayed=false,on=true;
  let nextBeat=0;
  const key="gida.haptics";
  function pulse(kind){
    if(on && !document.hidden)window.Gida?.pulse?.(kind);
  }
  if(window.Gida?.pulse){
    try{on=localStorage.getItem(key)!=="off";}catch{}
    const button=document.createElement("button");
    button.id="vibration";
    function sync(){
      button.textContent=on?"Вибрация · Вкл":"Вибрация · Выкл";
      button.setAttribute("aria-pressed",String(on));
    }
    button.onclick=()=>{
      on=!on;sync();
      try{localStorage.setItem(key,on?"on":"off");}catch{}
      window.Gida.pulse(on?3:-1);
    };
    sync();document.querySelector("#guide h2").after(button);
  }
  function reset(){
    nextBeat=0;last=round=tick=-1;finished=resultPlayed=false;
    window.Gida?.pulse?.(-1);
  }
  function update(){
    if(!window.Gida?.pulse || online && seat===2)return;
    if(g.tick<tick||g.number!==round)reset();
    tick=g.tick;round=g.number;
    // Pace the double pulse by simulation time, including on LAN snapshots.
    if(g.dizzy && !g.finish && g.end>87 && tick>=nextBeat && !(paused&&!online)){
      pulse(10);
      nextBeat=tick+(g.end>170?51:39);
    }
    if(g.finish&&!finished){pulse(5);finished=true;}
    if(!resultPlayed && (g.done || g.end && g.end<=64) && verdict()){
      if(!g.finish)pulse(verdict()==="VICTORY"?7:8);
      resultPlayed=true;
    }
    for(const e of g.events){
      if(e.id<=last)continue;
      last=e.id;
      if(e.kind==="final" && tick-e.tick<=12 && (!paused||online)){
        pulse(({fatality:7,burst:5,cut:2,hit:2,bite:2,fire:4,run:10,rotor:10,pull:3,motor:4,type:9})[e.cue]??1);
      }
      if(tick-e.tick>12 || g.dizzy || g.finish || paused&&!online)continue;
      if(e.kind==="ultimate"||e.kind==="anger")pulse(4);
      else if(e.kind==="ability")pulse(3);
      else if(e.kind==="hit"){
        if(e.blocked)pulse(6);
        else if(e.attack==="tv")pulse(9);
        else if(e.attack==="tracer"||e.rapid)pulse(0);
        else if(e.damage>0)pulse(e.launch||e.shattered||e.damage>=7||["upper","body","sweep","rocket","throw"].includes(e.attack)?2:1);
      }
    }
  }
  function verdict(){
    if(!g||g.winner<0||g.wins[g.winner]<2)return "";
    if(online?seat===2:mode===1)return "VICTORY";
    return g.winner===(online?seat:0)?"VICTORY":"DEFEAT";
  }
  return {reset,update,verdict,pulse};
})();
