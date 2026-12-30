// One shared WebAudio context. Only short voices are scheduled; the longer
// dance and vehicle patterns advance on simulation beats, even over SSE.
const FXAudio = (() => {
  const sources = new Set(), samples = new Map(), recent = new Map();
  let bus, noise, lastTick = -1, lastRound = -1, lastEvent = -1, kwon = [];
  let pan = 0,channel="effects",duck=1;
  function setKwon(urls) {
    // Supply only actual recordings. Missing entries leave the toast subtitled.
    kwon = urls.slice(0, 10);
  }
  function unlock() {
    if(!enabled || !window.AudioContext)return;
    init();
    if(audio.state==="suspended")audio.resume().catch(()=>{});
    for(const name of ["lipton.mp3","laugh.mp3","burp.mp3"])
      if(!samples.has(name))samples.set(name,new Audio(name));
  }
  function sample(name, volume = 0.94) {
    if (!name) return;
    if (!samples.has(name)) samples.set(name, new Audio(name));
    const a = samples.get(name);
    a.volume = volume*NightLab.settings.voice;
    a.currentTime = 0;
    a.play().catch(() => {});
  }
  function silence() {
    for (const a of samples.values()) a.pause();
    for (const s of sources) s.stop();
    sources.clear();
  }
  function reset() {
    silence();
    lastTick = lastRound = lastEvent = -1;
    recent.clear();
    duck=1;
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
    bus.connect(audio.destination);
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
    level*=NightLab.settings[channel]*(channel==="music"?duck:1);
    if (level<=0 || sources.size >= 64) return;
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
    if(e.kind==="hit"){
      if(e.precise){chime(1470);tone(2150,2040,.09,.08);return;}
      if(e.shattered)return;
      if(e.charged&&!e.blocked){tone(148,35,.28,.21);clap(.053);}
      if(!e.rapid&&!e.blocked){
        if(e.attack==="body"||e.attack==="kick"){
          const leg=e.attack==="kick";
          tone(leg?164:118,leg?54:39,.138,.145);
          hiss(leg?3750:2030,670,.066,.094,.022);
        }
        if(e.attack==="airDrive"){
          tone(171,59,.09,.19);hiss(2800,570,.08,.14);
        }else if(e.attack==="airKnee"){
          pluck(132,490,.115,.14);tone(147,50,.13,.21);
        }else if(e.attack==="airCrash"){
          hiss(3800,125,.245,.21);pluck(399,46,.185,.2);
        }else if(e.attack==="groundSmash"){
          // The low-end impact is already supplied by the smash event.
          // Add the cracks of debris after the hold, not a second boom.
          for(let j=0;j<4;j++)hiss(3400-j*320,620+j*220,.055,.12-j*.018,.086+j*.053);
        }else if(e.launch){pluck(127,41,.19,.19);hiss(2560,105,.17,.12,.045);}
      }
      if(e.attack==="lightning"){sound(65,.78,true);sound(72,.64);}
      if(Fight.moves[e.attack] && !["fire","fold","ice","laugh","hook"].includes(e.attack)){
        const n=e.blocked?9:e.attack==="whip"?8:e.launch?7:Fight.kicks.includes(e.attack)?5:6;
        playHit(n,e.blocked?.29:.68);
      }
      if(e.attack==="airMedium")pluck(340,92,.14,.18);
      if(e.attack==="airLight")hiss(2270,650,.08,.14);
    }
    if(e.blocked) {
      tone(477,325,0.16,0.09);
      return;
    }
    if(e.kind==="hit" && ["satellite","fridge","microwave","alarm","piano","slam"].includes(e.attack))return;
    switch(Effects.signature(e)) {
      case "dance":boom();clap(.02);tone(690,90,.32,.27);break;
      case "airJab":clap();break;
      case "airKick":hiss(2200,140,.19,.3);tone(170,58,.21,.28);break;
      case "spike":hiss(3000,70,.36,.38);pluck(460,49,.29,.25);break;
      case "ice": case "break": shatter(); break;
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
  function dance(frame) {
    // At 72 Hz two 4/4 bars of 144 BPM land exactly on the heel at tick 240.
    // Play a single subdivision at a time so pausing cuts the groove cleanly.
    if(frame<0)return;
    const step=Math.floor(frame*2/15)%16;
    pan=0;
    const bass=[110,0,0,165,0,0,147,0,98,0,0,147,0,165,0,131][step];
    if(bass){
      tone(175,46,.2,.44);
      tone(bass/2,bass/2,.27,.25);
      hiss(2500,128,.07,.29);
    }
    if([4,10,12].includes(step)){clap();clap(.023);}
    if(step%2===0 || [3,7,13,15].includes(step))
      hiss(8700,5100,step%4===2 ? .143:.067,step%2 ? .09:.18);
    // A struck string with a bright, bending overtone, answered by low drums.
    const wire=[330,0,392,0,0,330,440,0,294,0,0,330,0,392,440,0][step];
    if(wire){
      pluck(wire*1.14,wire,.26,.23);
      tone(wire*2.08,wire*2,.21,.115);
      tone(wire*2.9,wire*3.1,.09,.07);
      hiss(3300,870,.05,.22);
    } else if(step%2){
      pluck(235,frame>205?108:158,.14,.23);
      hiss(970,360,.11,.14);
    }
    if(frame>=219 && frame<230)hiss(300,4800,.29,.45,0,.24);
  }
  function play(e) {
    switch(e.kind) {
      case "hit": case "impact": hit(e); break;
      case "miss":hiss(1550,490,.12,.1);break;
      case "release":hiss(6900,212,.31,.43);pluck(218,723,.18,.16);break;
      case "repel":hiss(1300,331,.15,.25);tone(690,391,.15,.14);break;
      case "airDash":hiss(690,5100,.14,.24);break;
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
      case "pursuit": hiss(260,6200,.23,.49);pluck(120,870,.19,.19);break;
      case "quick": hiss(630,4010,.14,.23);hiss(810,187,.09,.19,.06);break;
      case "wall": boom();hiss(1580,220,.2,.17);break;
      case "ground": boom();clap(.06);break;
      case "jet":case "relay":hiss(320,5300,.22,.38);pluck(98,543,.13,.14);break;
      case "vanish":hiss(3100,660,.11,.21);break;
      case "returnStrike":pluck(2900,420,.082,.14);hiss(440,6000,.11,.19);break;
      case "tech":case "extract":clap();tone(170,845,.09,.19);break;
      case "reflect":case "deflect":chime(e.perfect?1760:1190);hiss(2800,600,.18,.18);break;
      case "clash":clap();buzz(114,65,.19,.12);chime(830,.03);break;
      case "chargeBeat":tone(113,233,.36,.15);hiss(580,1900,.17,.1);break;
      case "meteor":buzz(139,45,.28,.092);hiss(220,6200,.29,.26);break;
      case "surge":boom();chime(658,.08);hiss(300,6000,.57,.29);break;
      case "smash":boom(.033);hiss(5100,330,.3,.28);tone(83,27,.44,.37);break;
      case "skid":hiss(3600,240,.29,.24);pluck(268,71,.1,.09,.21);break;
      case "rebound":case "recover":hiss(190,1300,.1,.12);break;
      case "burp": sample("burp.mp3",0.9); break;
      case "overtime":chime(830);chime(1244,.16);break;
      case "bonus":seq([392,587,784,1175],.074,.24);chime(1568,.3);break;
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
      case "hook": sample("lipton.mp3");hiss(400,3700,0.23,0.23);pluck(280,1060,0.22,0.1);break;
      case "cow":
        buzz(104,158,0.24,0.15,0,0.086);
        buzz(152,64,0.84,0.16,0.18,0.055);
        pluck(291,135,0.8,0.13,0.18,0.06);break;
      case "milk": hiss(4100,620,0.12,0.24);pluck(320,73,0.123,0.25);bubbles(0,2);break;
      case "dance": hiss(300,2500,0.29,0.12);break;
      case "ice": chime(1550);hiss(2100,550,0.23,0.24);break;
      case "blink": case "teleport": seq([392,784,1568],0.033,0.16);hiss(2300,6000,0.27,0.28);break;
      case "laugh": sample("laugh.mp3");hiss(290,850,0.22,0.13);break;
      case "summon": seq([392,523,659,784,1046],0.1);hiss(106,1250,0.5,0.29,0,0.23);break;
      case "wind": hiss(1650,87,0.88,0.52,0,0.09);tone(730,123,0.65,0.12,0,0.11);break;
      case "puddle": bubbles(0,12);hiss(3550,1130,0.67,0.23,0,0.14);break;
      case "toast": sample(kwon[e.line]); chime(1568);chime(2046,0.04);break;
      case "demon": buzz(124,48,0.87,0.13);buzz(168,55,0.72,0.12);boom(0.23);break;
      case "food": hiss(800,4500,0.16,0.14);pluck(150,460,0.12,0.19);bubbles(0,3);break;
      case "car": case "reverse":
        tone(155,832,1.02,0.19,0,0.34);pluck(318,1520,1.05,0.096,0,0.31);
        hiss(154,1190,0.88,0.28,0,0.31);
        if(e.kind==="car")horn(0.15);
        else for(let j=0;j<4;j++)tone(912,912,0.19,0.15,j*0.25,0.023);
        break;
      case "brake": hiss(5600,470,0.39,0.28);tone(966,210,0.46,0.15);break;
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
      case "ultimate":{
        tone(320,48,.33,.2);hiss(3500,990,.28,.13);
        const id=e.actor;
        if(id===0){chime(1340);chime(1340,.115);}
        if(id===1)seq([880,440,880,440,1760],.073,.056,.11);
        if(id===2){pluck(155,62,.32,.28);hiss(865,4510,.22,.21,.08);}
        if(id===3)buzz(186,47,.49,.11);
        if(id===4)seq([466,311,659,740,1175],.053,.14);
        if(id===5)chime(2490,.11);
        if(id===6){clap(.02);clap(.22);}
        if(id===8)seq(e.name==="Конь"?[131,98,131,98]:[247,294,370],.114,.18);
        if(id===9)seq([1320,988,1320,988],.044,.105);
        if(id===10){tone(1370,2240,.12,.19);tone(2120,1190,.19,.16,.13);}
        if(id===11)pluck(630,1880,.13,.19);
        if(id===12)tone(235,2580,.25,.18);
        if(id===13){buzz(135,313,.2,.08);hiss(640,1630,.34,.18);}
        if(id===14&&e.name==="Гигант")tone(92,30,.7,.33);
        if(id===15)buzz(96,47,.43,.075);
        if(id===16)seq([1010,2020,1510,2520],.038,.106);
        if(id===17){chime(392);chime(587,.23);chime(784,.45);}
        if(id===18)seq([659,831,988,1319],.096,.32,.081);
        break;
      }
      case "mini": seq([1976,1318,988,659],0.064,0.16);break;
      case "whip": hiss(930,9400,0.19,0.28);break;
      case "drone": buzz(115,262,0.43,0.073);buzz(119,268,0.47,0.059);break;
      case "fire":
        if(Fight.skills[g.ids[e.owner]]==="shock"){
          hiss(4400,87,.47,.45);tone(560,70,.56,.27);buzz(112,60,.27,.09);
        }else{hiss(1360,207,.31,.29);pluck(381,74,.18,.11);}
        break;
      case "egg": tone(365,650,0.17,0.13);break;
    }
  }

  function score(){
    const t=g.tick,a=g.arena,step=lastTick<0?t-1:lastTick;
    const beat=n=>Math.floor(t/n)!==Math.floor(step/n);
    const speaking=g.players.some(p=>p.effects.toast||p.roar||p.prayer);
    duck+=((speaking?.55:1)-duck)*.14;pan=0;
    channel="room";
    if(beat(153))hiss([312,247,153,433,102,285,171][a],119,.93,.039,0,.24);
    if(a===1&&beat(505))tone(1470,1467,1.35,.034);
    for(const p of g.players){
      if(!p.walk||p.y||g.freeze||p.effects.hide||p.buff==="ghost"||!beat(p.horse?9:Math.abs(p.walk)>5?11:19))continue;
      pan=(p.x-480)/800;
      if(p.horse){pluck(330,93,.105,.23);tone(157,62,.13,.23,.036)}
      else {hiss(a===1?476:1133,215,.12,a===1?.062:.125);tone(a===0?313:142,68,.08,.075)}
    }
    channel="music";pan=0;
    const unit=a===5?23:18;
    if(!g.end&&!g.scene&&beat(unit)){
      const count=Math.floor(t/unit),n=count%16;
      const bass=[55,55,82.41,65.41,55,73.42,82.41,110,49,49,73.42,98,65.41,82.41,73.42,61.74][n];
      if(a===5){
        if(!(n%2))for(const r of [2,3,5,7])tone(bass*r,bass*r,.58,.047,0,.026);
        hiss(2600,850,.24,.048);
      }else{
        if(!(n%4))tone(132,42,.22,.21);
        if(n%4===2){hiss(1840,434,.157,.16);tone(182,129,.088,.12)}
        if(n===6||n===14)pluck(bass*6,bass*6,.24,.052);
      }
      if(!(n%2)||n===7||n===15)pluck(bass*1.03,bass,.28,.14);
      hiss(5750,2840,.06,.061,0,.08);
      if(g.number>=3)hiss(6610,2310,.09,.055);
    }
    channel="effects";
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
    score();
    for(const e of g.events){
      if(e.id<=lastEvent)continue;
      lastEvent=e.id;
      if(g.tick-e.tick>12)continue;
      // Coalesce the six simultaneous milk streams into one sound per volley.
      const key=e.owner+":"+e.kind+":"+(e.attack||"");
      if(e.tick-(recent.get(key)??-Infinity)<3)continue;
      recent.set(key,e.tick);
      pan=Math.max(-0.74,Math.min(0.74,(e.x-480)/650));
      play(e);
    }
    const dancing=g.scene?.kind==="dance";
    const winning=!g.finish&&g.end&&g.winner>=0&&g.ids[g.winner]===6;
    if(dancing||winning){
      channel="music";
      const f=dancing?g.scene.age:180-g.end;
      if(Math.floor(f*2/15)!==Math.floor((f-g.tick+lastTick)*2/15))dance(f);
      channel="effects";
    }
    lastTick=g.tick;
    lastRound=g.number;
  }
  function seek(game){
    reset();lastTick=game.tick;lastRound=game.number;lastEvent=game.serial;
  }
  return {update,reset,setKwon,unlock,seek};
})();
