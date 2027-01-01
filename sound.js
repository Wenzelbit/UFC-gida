// One shared WebAudio context. Only short voices are scheduled; the longer
// dance and vehicle patterns advance on simulation beats, even over SSE.
const FXAudio = (() => {
  const sources = new Set(), samples = new Map(), recent = new Map();
  let bus, noise, lastTick = -1, lastRound = -1, lastEvent = -1, kwon = [];
  const lines = new Map([0,1,2,3,4,6,7,8,9,10,11,12,13,14,16,17,18].map(id=>[id,"voice"+id+".wav"]));
  const shouts = ["clip0.wav","clip1.wav","clip2.wav","clip3.wav","shout.wav"];
  const speaking = new Set();
  let effectGain, pan = 0;

  // Smoothly lower the effects while a line plays. Two simultaneous ultimates
  // must not restore full volume until both speakers have finished.
  function mix() {
    const level=effectLevel();
    effectGain.gain.setTargetAtTime(level,audio.currentTime,speaking.size ? .018 : .13);
    for(const a of samples.values())
      if(a.fxVolume!=null)a.volume=a.fxVolume*level;
  }
  function effectLevel(){return speaking.size ? .48 : 1}
  function speak(name) {
    if(!name)return;
    const a=sample(name,1,true);
    speaking.add(a);
    mix();
    a.onended=a.onerror=()=>{if(speaking.delete(a))mix()};
    a.play().catch(err=>{if(err.name!=="AbortError")a.onerror()});
  }
  function setKwon(urls) {
    // Supply only actual recordings. Missing entries leave the toast subtitled.
    kwon = urls.slice(0, 10);
  }
  function unlock() {
    if(!enabled || !window.AudioContext)return;
    init();
    if(audio.state==="suspended")audio.resume().catch(()=>{});
    for(const name of [...lines.values(),...shouts,...kwon,"laugh.mp3","burp.mp3","voyah.wav","voyah-back.wav"])
      if(!samples.has(name))samples.set(name,new Audio(name));
  }
  function sample(name, volume = 0.94, speech = false) {
    if (!name) return;
    if (!samples.has(name)) samples.set(name, new Audio(name));
    const a = samples.get(name);
    a.fxVolume = speech ? null : volume;
    a.volume = speech ? volume : volume*effectLevel();
    a.currentTime = 0;
    if(!speech)a.play().catch(() => {});
    return a;
  }
  function silence() {
    for (const a of samples.values()) a.pause();
    speaking.clear();
    if(effectGain)mix();
    for (const s of sources) s.stop();
    sources.clear();
  }
  function reset() {
    silence();
    lastTick = lastRound = lastEvent = -1;
    recent.clear();
  }
  function init() {
    if (bus) return;
    audio ??= new AudioContext();
    bus = audio.createDynamicsCompressor();
    bus.threshold.value = -12;
    bus.knee.value = 12;
    bus.ratio.value = 8;
    bus.attack.value = 0.003;
    bus.release.value = 0.085;
    effectGain=audio.createGain();
    bus.connect(effectGain).connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const raw = noise.getChannelData(0);
    // Reuse a single deterministic white-noise table for glass, impact, wind and drums.
    let seed = 16423;
    for (let i=0;i<raw.length;i++) {
      seed = Math.imul(1664525, seed) + 1013904223 | 0;
      raw[i] = seed / 2147483648;
    }
  }
  function voice(type, from, to, dur, level, delay = 0, attack = 0.004) {
    if (sources.size >= 64) return;
    const start = audio.currentTime + delay, end = start + dur;
    const gain = audio.createGain(), isNoise = type === "noise";
    const source = isNoise ? audio.createBufferSource() : audio.createOscillator();
    let pitch;
    if (isNoise) {
      source.buffer = noise;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.85;
      pitch = filter.frequency;
      source.connect(filter).connect(gain);
    } else {
      source.type = type;
      pitch = source.frequency;
      source.connect(gain);
    }
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    if(audio.createStereoPanner && pan) {
      const stereo = audio.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo).connect(bus);
    } else gain.connect(bus);
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(start);
    source.stop(end);
  }
  const tone=(...args)=>voice("sine",...args);
  const pluck=(...args)=>voice("triangle",...args);
  const buzz=(...args)=>voice("sawtooth",...args);
  const hiss=(...args)=>voice("noise",...args);
  const seq=(hz, spacing, length=0.25, gain=0.13, start=0)=>
    hz.forEach((f,i)=>pluck(f*1.04,f,length,gain,start+i*spacing));
  function chime(f, t=0) {
    tone(f,f,0.52,0.19,t);
    tone(2.013*f,2.02*f,0.22,0.07,t);
    tone(3.21*f,3.2*f,0.14,0.04,t);
  }
  function shatter() {
    hiss(3700,9400,0.29,0.38);
    for(let i=0;i<7;i++) {
      const f=1230+(i*1371)%2726;
      tone(f,f*0.94,0.34-i*0.025,0.1,0.022*i);
    }
  }
  function boom(t=0) {
    tone(154,31,0.54,0.51,t);
    hiss(1100,83,0.54,0.68,t);
    hiss(7600,460,0.24,0.28,t+0.034);
  }
  function clap(t=0) {
    hiss(4200,1600,0.09,0.47,t);
    hiss(2700,900,0.11,0.32,t+0.012);
    pluck(310,86,0.14,0.22,t);
  }
  function horn(t=0) {
    for(const f of [355,445])buzz(f,f*0.92,0.33,0.088,t,0.018);
  }
  function bubbles(t=0,n=7) {
    for(let j=0;j<n;j++)tone(270+(j*113)%320,920+j*80,0.095,0.105,t+j*0.046);
  }
  function honk(f, t=0) {
    buzz(f,f*1.43,0.105,0.075,t);
    buzz(f*1.36,f*0.75,0.2,0.11,t+0.075);
    pluck(f*2,f*1.83,0.23,0.09,t);
  }
  function hit(e) {
    if(e.blocked) {
      tone(477,325,0.16,0.09);
      return;
    }
    if(e.kind==="hit" && ["satellite","fridge","microwave","alarm","piano","slam"].includes(e.attack))return;
    switch(Effects.signature(e)) {
      case "ice": case "break": shatter(); break;
      case "bite": clap(0.055); hiss(3800,460,0.12,0.28); pluck(235,85,0.11,0.2,0.07); break;
      case "chip": tone(1250,970,0.06,0.081);break;
      case "remote": chime(1330); break;
      case "slipper": case "slap": clap(); clap(0.035); break;
      case "saber": hiss(7900,1120,0.27,0.42);buzz(350,112,0.22,0.14);break;
      case "anime": boom();seq([1975,1480,988],0.033);break;
      case "slip": case "banana": tone(780,98,0.5,0.17);break;
      case "satellite": case "fridge": case "microwave": case "slam":
      case "taxi": case "car": case "chair": boom();break;
      case "milk": case "puddle": case "food": case "melon": case "burp":
        hiss(730,4000,0.113,0.23);bubbles(0,2);break;
      case "piano": boom();seq([65,98,110,147,185,294],0.012,0.73,0.13);break;
      case "wind": hiss(690,90,0.52,0.4);break;
      case "alarm": chime(2093);chime(1568,0.076);break;
      case "capoeira": pluck(180,63,0.17,0.19);clap();break;
      case "duck": honk(490);break;
      case "hook": hiss(3600,240,0.44,0.36);pluck(180,720,0.1,0.2);break;
      case "moustache": pluck(330,76,0.21,0.2);break;
    }
  }
  // An original syncopated 120 BPM pattern. Nine ticks at 72 Hz make a
  // sixteenth note. Advance by the current scene frame, never by wall time.
  function dance(frame) {
    if(frame<0)return;
    const step = Math.floor(frame/9)%16;
    pan=0;
    if(step%4===0){
      tone(133,41,0.24,0.35);
      hiss(2000,110,0.064,0.17);
    }
    if(step===4||step===12)clap();
    if(step%2===0||step===11||step===15)
      hiss(8300,6400,step%4===2?0.12:0.06,0.17);
    const bass=[110,0,165,110,0,131,0,147,98,0,123,147,0,165,0,82][step];
    if(bass) {
      pluck(bass,bass*0.98,0.28,0.22);
      tone(bass/2,bass/2,0.3,0.16);
    }
    const lead=[0,659,0,880,0,784,659,0,587,0,784,0,0,659,494,0][step];
    if(lead) {
      pluck(lead*0.9,lead,0.18,0.12);
      tone(lead*1.5,lead*1.5,0.24,0.064);
    }
  }
  function finalSound(cue,line=0){
    pan=0;
    switch(cue){
      case "fatality":
        for(const a of speaking)a.pause();
        speaking.clear();
        speak("fatality.wav");boom(.1);break;
      case "agree":case "fired":case "hungry":speak(cue+".wav");break;
      case "pray":chime(392);hiss(240,1750,1.04,.062);speak("voice17.wav");break;
      case "insult":speak("ivan-finish"+line+".wav");break;
      case "type":
        for(let j=0;j<25;j++){const t=j*.069;pluck(871,282,.033,.08,t);hiss(3700,1800,.035,.095,t+.014)}
        break;
      case "run":for(let j=0;j<9;j++)tone(160+j*16,60,.096,.28,j*.12-j*j*.005);break;
      case "pull":buzz(62,277,.45,.12);hiss(360,810,.36,.15);break;
      case "cut":hiss(6800,211,.31,.52);tone(175,32,.33,.41);clap(.02);break;
      case "bite":shatter();hiss(540,93,.19,.32);tone(121,49,.16,.51);break;
      case "glass":case "ice":shatter();shatter();break;
      case "burst":boom();shatter();clap(.08);break;
      case "fire":buzz(83,31,.65,.085);hiss(510,132,.99,.61);break;
      case "rotor":for(let j=0;j<31;j++)buzz(178+j,70,.082,.048,j*.062);break;
      case "motor":buzz(56,182,.76,.14);hiss(124,619,.73,.11);break;
      case "spray":hiss(3100,8200,.58,.23);break;
      case "inhale":hiss(220,2800,1.05,.44);break;
      case "smoke":hiss(1700,380,.7,.18);break;
      case "lighter":pluck(1720,836,.08,.23);hiss(5100,300,.21,.17);break;
      case "line":hiss(410,7100,.23,.27);clap(.2);break;
      case "hit":boom();clap();break;
    }
  }
  function play(e) {
    switch(e.kind) {
      case "lineIn":speak("enter"+e.line+".wav");break;
      case "skipIntro":silence();break;
      case "entrance":
        if(e.idIn===17){
          if(e.impact){chime(784);hiss(2800,470,.69,.067)}
          else{hiss(320,2700,1.12,.071);chime(392,.17)}
          break;
        }
        if(e.impact){
          if([15,16,21,24].includes(e.idIn))boom();
          else if([0,2,18].includes(e.idIn))hiss(800,3800,.52,.2);
          else if([8,14].includes(e.idIn))clap();
          else chime(630,.01);
        }else if([0,2,18,20,24].includes(e.idIn))buzz(53,123,1.25,.12);
        else if(e.idIn===25)hiss(340,1200,2,.22);
        else if(e.idIn===4)chime(1140,.01);
        else hiss(900,170,.45,.09);
        break;
      case "final":finalSound(e.cue,e.line);break;
      case "quake": speak("yur"+e.word+".wav");boom();break;
      case "sigh": hiss(1100,450,.74,.15);break;
      case "steel": boom();hiss(4900,750,.68,.24);pluck(780,190,.27,.2);break;
      case "perfume": hiss(3200,8800,.42,.14);break;
      case "hit": case "impact": hit(e); break;
      case "break": shatter(); boom(0.07); break;
      case "slap": hiss(500,3500,0.14,0.34); break;
      case "anime": hiss(5500,700,0.32,0.35); buzz(89,1450,0.25,0.072); break;
      case "saber": buzz(70,254,0.19,0.15); hiss(1040,360,0.3,0.25); buzz(224,51,0.33,0.12,0.08); break;
      case "capoeira": pluck(132,353,0.11,0.12); hiss(2200,240,0.21,0.21); break;
      case "moustache": case "stretch": pluck(164,814,0.28,0.19); pluck(612,161,0.18,0.12,0.11); break;
      case "handshake":
        seq([294,277],0.41,0.21,0.14);seq([294,277],0.16,0.17,0.1,0.66);
        clap(0.95); hiss(420,2110,0.48,0.35,1.26);break;
      case "slam": boom(); clap(0.034); break;
      case "burp": sample("burp.mp3",0.9); break;
      case "loan": seq([523,659,784,1047],0.09,0.35);chime(1318,0.29);break;
      case "payment": chime(1244);seq([880,659],0.09,0.17,0.12,0.05);break;
      case "quad": honk(206); honk(280,0.2); break;
      case "smoke": hiss(5300,940,0.58,0.2,0,0.18); break;
      case "fold": {
        const t=Balance.moves.fold[1]/Balance.hz;
        clap(t); boom(t); hiss(670,4900,0.2,0.27,t); break;
      }
      case "sms": chime(880);chime(1320,0.106);break;
      case "return": seq([988,740,1175],0.085);break;
      case "hook": speak(lines.get(2));hiss(400,3700,0.23,0.23);pluck(280,1060,0.22,0.1);break;
      case "cow":
        buzz(104,158,0.24,0.15,0,0.086);
        buzz(152,64,0.84,0.16,0.18,0.055);
        pluck(291,135,0.8,0.13,0.18,0.06);break;
      case "milk": hiss(2700,850,0.19,0.14);bubbles(0,3);break;
      case "dance": hiss(300,2500,0.29,0.12);break;
      case "ice": chime(1550);hiss(2100,550,0.23,0.24);break;
      case "blink": case "teleport": seq([392,784,1568],0.033,0.16);hiss(2300,6000,0.27,0.28);break;
      case "laugh": sample("laugh.mp3");hiss(290,850,0.22,0.13);break;
      case "summon": seq([392,523,659,784,1046],0.1);hiss(106,1250,0.5,0.29,0,0.23);break;
      case "wind": hiss(1650,87,0.88,0.52,0,0.09);tone(730,123,0.65,0.12,0,0.11);break;
      case "puddle": bubbles(0,12);hiss(3550,1130,0.67,0.23,0,0.14);break;
      case "shout": speak(shouts[e.line]);break;
      case "toast": speak(kwon[e.line]); chime(1568);chime(2046,0.04);break;
      case "demon": buzz(124,48,0.87,0.13);buzz(168,55,0.72,0.12);boom(0.23);break;
      case "food": hiss(800,4500,0.16,0.14);pluck(150,460,0.12,0.19);bubbles(0,3);break;
      case "car": sample("voyah.wav",.82);break;
      case "reverse": sample("voyah-back.wav",.86);break;
      case "slipper": hiss(800,2900,0.16,0.3);pluck(740,187,0.19,0.13);break;
      case "fridge": buzz(232,58,0.51,0.09,0.4);chime(588);break;
      case "taxi": horn(0.06);horn(0.29);buzz(48,140,0.96,0.11,0.18,0.27);break;
      case "melon": pluck(440,136,0.25,0.17);pluck(218,94,0.21,0.15,0.37);break;
      case "goose": honk(371);honk(440,0.14);honk(412,0.36);break;
      case "microwave": seq([988,988,988],0.16,0.15);buzz(55,56,0.61,0.073);break;
      case "chair": for(let j=0;j<6;j++)pluck(285+j*100,278,0.078,0.16,j*0.053);break;
      case "piano": seq([1318,1046,988,784,659,523,494,392,330,262],0.092,0.33);break;
      case "keyboard": for(let j=0;j<6;j++)hiss(1250+j*300,492,0.05,0.26,j*0.038);break;
      case "chicken": honk(622);honk(831,0.16);honk(755,0.34);tone(1190,488,0.25,0.11,0.39);break;
      case "bag": for(let j=0;j<4;j++)hiss(7200,1830,0.21,0.31,j*0.08,0.025);break;
      case "banana": tone(977,201,0.24,0.14);tone(201,523,0.34,0.14,0.2);break;
      case "remote": seq([1318,1570],0.086,0.16);tone(620,890,0.39,0.071);break;
      case "alarm": seq([1480,1976,1480,1976,1480,1976],0.078,0.118,0.124);break;
      case "duck": honk(784);honk(660,0.36);bubbles(0.22);break;
      case "satellite":
        seq([880,698,988,1318],0.063,0.11);
        tone(1980,125,0.78,0.18,0.29,0.41);
        hiss(960,4450,0.69,0.23,0.38,0.54);break;
      case "burst": pluck(311,988,0.32,0.18);break;
      case "chip": pluck(1040,151,0.093,0.18);hiss(1600,8400,0.043,0.16);break;
      case "engine": seq([960,680,960],.12,.1);break;
      case "pickup": buzz(70,43,.85,.08);break;
      case "trunkClose": boom();hiss(240,70,.15,.18);break;
      case "driveOff": buzz(44,173,.93,.12);hiss(1200,480,.46,.12);break;
      case "tracer": hiss(2400,480,.09,.13);pluck(172,68,.08,.13);break;
      case "rocket": hiss(420,2650,.4,.14);break;
      case "monster": speak("monster.wav");break;
      case "split": hiss(2400,190,.19,.3);speak("minis.wav");break;
      case "merge": pluck(150,460,.27,.11);break;
      case "anger": speak(lines.get(7));break;
      case "ultimate": {
        const id=g.ids[e.owner];
        if(id!==2 && id!==7 && e.name===Balance.ult[id]) speak(lines.get(id));
        if(id===0)break;
        tone(320,48,0.33,0.22);hiss(3500,990,0.28,0.17);break;
      }
      case "mini": seq([1976,1318,988,659],0.064,0.16);break;
      case "whip": hiss(930,9400,0.19,0.28);break;
      case "drone": buzz(115,262,0.43,0.073);buzz(119,268,0.47,0.059);break;
      case "fire": hiss(1360,207,0.31,0.29);pluck(381,74,0.18,0.11);break;
      case "egg": tone(365,650,0.17,0.13);break;
    }
  }

  function update() {
    if (!g) return;
    if(g.tick<lastTick||g.number!==lastRound)reset();
    if(!enabled || (paused && !online) || !window.AudioContext) {
      if(sources.size || [...samples.values()].some(a=>!a.paused))silence();
      lastTick=g.tick;
      lastRound=g.number;
      lastEvent=g.events.at(-1)?.id??lastEvent;
      return;
    }
    if (lastTick === g.tick) return;
    init();
    // Short, quiet field sounds, triggered once even on sparse LAN snapshots.
    if(!g.intro&&!g.end&&!g.scene&&!speaking.size&&lastTick>=0){
      const crossed=period=>Math.floor(g.tick/period)>Math.floor(lastTick/period);
      pan=.45*Math.sin(g.tick*.006);
      if((g.arena===5||g.arena===7)&&crossed(263)){
        for(let chirp=0;chirp<3;chirp++)
          for(let n=0;n<4;n++)tone(3810,4140,.024,.009,chirp*.21+n*.032,.005);
      }
      if((g.arena===6||g.arena===8) && crossed(g.arena===8?216:420)){
        // Distant rhythmic calls and scattered claps on the theatre square.
        for(let beat=0;beat<3;beat++){
          for(let n=0;n<5;n++){
            pan=(n-2)*.34;
            const start=beat*(g.arena===8?.5:.58)+n*.019, pitch=130+17*n+beat*6;
            voice("triangle",pitch,pitch*.78,.44,.014,start,.08);
            hiss(630,430,.48,.032,start,.1);
            hiss(1420,2540,.105,.037,start+.29);
          }
        }
      }
      if([0,1,3].includes(g.arena)&&crossed(372))hiss(340,740,.94,.037,0,.36);
      pan=0;
    }
    for(const e of g.events){
      if(e.id<=lastEvent)continue;
      lastEvent=e.id;
      if(g.tick-e.tick>12)continue;
      // Coalesce the six simultaneous milk streams into one sound per volley.
      const key=(e.cue||"")+e.owner+":"+e.kind+":"+(e.attack||"");
      if(e.tick-(recent.get(key)??-Infinity)<3)continue;
      recent.set(key,e.tick);
      pan=Math.max(-0.74,Math.min(0.74,(e.x-480)/650));
      play(e);
    }
    const dancing=g.scene?.kind==="dance";
    const winning=!g.finish&&g.end&&g.winner>=0&&g.ids[g.winner]===6;
    if(dancing||winning){
      const f=dancing?g.scene.age:180-g.end;
      if(Math.floor(f/9)!==Math.floor((f-g.tick+lastTick)/9))dance(f);
    }
    lastTick=g.tick;
    lastRound=g.number;
  }
  return {update,reset,setKwon,unlock,effectLevel};
})();
