const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
test("Phone feedback consumes contacts once, ignores gunfire and respects the LAN side",()=>{
  const beats=[],plays=[];
  const g={tick:1,number:1,events:[],wins:[1,0],winner:0,end:0,intro:0,players:[],ids:[20,21]};
  const env={g,online:true,seat:1,mode:2,paused:false,enabled:true,document:{getElementById:()=>new env.Audio(),createElement:()=>({setAttribute(){}}),querySelector:()=>({after(){}}),addEventListener(){}},
    window:{Gida:{pulse:k=>beats.push(k)},addEventListener(){}},
    Balance:{stats:{}},FXAudio:{effectLevel:()=>1},
    Audio:class{constructor(src){this.src=src}pause(){}play(){plays.push(this.src);return Promise.resolve()}}};
  const [f,m]=vm.runInNewContext(["feedback.js","music.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n")+"\n;[Feedback,Music]",env);
  f.update();beats.length=0;
  g.events=["tracer","hit","hit","ability","ultimate"].map((kind,id)=>({kind,id,tick:1,attack:"tracer",damage:1}));
  f.update();f.update();assert.deepEqual(beats,[0,0,3,4]);
  g.end=60;m.unlock();assert.equal(f.verdict(),"");
  g.wins[0]=2;g.finish=true;g.end=135;f.update();m.update();
  assert.equal(beats.at(-1),5);
  g.end=64;f.update();m.update();m.update();
  assert.equal(beats.at(-1),8);assert.equal(plays.filter(v=>v==="defeat.wav").length,1);
  env.seat=0;assert.equal(f.verdict(),"VICTORY");
});
test("TV taps rebound once and stagger pulses stop on the finisher",()=>{
  const beats=[],g={tick:1,number:1,events:[{kind:"hit",attack:"tv",damage:2,id:1,tick:1}]};
  const env={g,online:false,paused:false,document:{createElement:()=>({setAttribute(){}}),querySelector:()=>({after(){}})},
    window:{Gida:{pulse:k=>beats.push(k)}}};
  const f=vm.runInNewContext(fs.readFileSync("feedback.js","utf8")+"\n;Feedback",env);
  f.update();f.update();
  assert.deepEqual(beats,[-1,9]);
  g.dizzy=true;g.end=280;g.tick=2;
  f.update();f.update();
  g.tick=53;g.end=229;f.update();
  g.dizzy=false;g.finish=true;g.tick=54;g.end=135;f.update();
  g.tick=110;g.end=79;f.update();
  assert.deepEqual(beats,[-1,9,10,10,5]);
});
