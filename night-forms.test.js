const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const F=require("./fight"),R=require("./night-reel"),Art=require("./night-grip");
const Forms=require("./night-forms"),Replay=require("./night-replay");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));
const frame=(g,i=0)=>Art.pose(g,g.players[i],i,images,atlas);
const slot=id=>R.first+R.forms.indexOf(id);
function enable(p){
  switch(p.id){
    case 8:p.horse=20;break;
    case 12:p.small=true;break;
    case 14:p.big=520;break;
    default:p.effects[({3:"quad",4:"chicken",5:"demon",13:"cow"})[p.id]]=152;
  }
}
test("seven real activations lead into both transformed combo examples",()=>{
  for(const id of R.forms)for(const behind of [false,true]){
    const first=R.exchange(slot(id)),n=behind?R.exchange(first):first;
    assert.equal(R.hero(n),id);
    assert.equal(R.hero(R.nextForm(n)),R.hero(R.nextForm(slot(id))));
    const g=R.create(n,0,4),p=g.players[0],tape=Replay.record(g);
    const hits=[],intro=new Set(),release=new Set();
    let last,clock;
    for(let t=0;t<R.duration(n);t++){
      const cmd=R.commands(g,n);
      F.step(g,cmd);Replay.push(tape,g,cmd);
      const f=frame(g);
      if(f){
        const [key,cel,h]=f;
        assert.ok(atlas[key]?.[cel]&&f.slice(2,6).every(Number.isFinite));
        if(t<47&&key==="flare"+id)intro.add(cel);
        if(t<(id===4?56:47)&&key==="latch"+id)release.add(cel);
        if(id===12&&t>40)assert.ok(h<125);
        if(t>47&&clock===g.clock&&last)assert.deepEqual(f,last);
      }
      last=f;clock=g.clock;
      for(const e of g.events)if(e.tick===g.tick&&e.kind==="hit"&&e.attack!=="milk"){
        hits.push(e.attack);
        assert.ok(f&&/^(latch|soar|flare)/.test(f[0]),id+" "+t+" "+e.attack);
      }
    }
    assert.deepEqual([...intro],[0,1,2,3,4,5,6,7],"entry "+id);
    assert.deepEqual([...release],[12,13,14,15],"release "+id);
    assert.deepEqual(hits,behind?["grapple","vanish","airDrive","airMedium","spike"]:
      ["throw","rush","airLight","airKnee","airCrash","groundSmash"]);
    assert.deepEqual(JSON.parse(JSON.stringify(Replay.seek(tape,g.tick))),JSON.parse(JSON.stringify(g)));
  }
});
test("transformed grabs work facing either side, with a transformed opponent or a normal one",()=>{
  for(const id of R.forms)for(const i of [0,1])for(const mask of [1024,48])for(const target of [0,3,4,5,8,13,14]){
    const g=F.create(...(i?[target,id]:[id,target]),4,0,191);
    g.intro=0;
    const p=g.players[i],q=g.players[1-i];
    enable(p);if(target)enable(q);
    if(target===13)q.milkMelee=true;
    g.players[0].x=366;g.players[1].x=366+(mask===48?202:98);
    const lift=new Set(),drop=new Set();
    for(let j=0;j<68;j++){
      const key=j?0:mask;
      F.step(g,i?[0,key]:[key,0]);
      const a=frame(g,i),b=frame(g,1-i);
      if(a?.[0]==="latch"+id)lift.add(a[1]);
      const lock=Art.pair(g,i);
      if(lock&&lock.t<=lock.release+2&&b){
        assert.equal(b[0],target?"latch"+target:"grip0");
        assert.ok(Number.isFinite(b[5])&&q.y+b[4]>=0);
        drop.add(b[1]);
      }
    }
    const note=[id,i,mask,target].join("/");
    assert.ok(lift.has(2)&&lift.has(5)&&lift.has(6)&&lift.has(7),note);
    assert.ok(drop.has(8)&&drop.has(9)&&drop.has(10),note);
    assert.ok(!q.captive&&!q.stun,note);
  }
});
test("the milk barrage runs by default, switches once on command, and expires on schedule",()=>{
  for(const key of [0,2,16,1024,48,1536,2560]){
    const n=slot(13),g=R.create(n,0,4),p=g.players[0];
    const melee=key>=48;
    let last=0;
    for(let t=0;t<185;t++){
      F.step(g,t===45?[key,0]:t<45?R.commands(g,n):[0,0]);
      if(t===45){
        assert.equal(!!p.milkMelee,melee);
        if(melee)assert.ok(!g.shots.some(s=>s.kind==="milk"));
      }
      if(g.events.some(e=>e.kind==="milk"&&e.tick===g.tick))last=t;
      if(t===169)assert.ok(p.effects.cow);
    }
    assert.equal(last<45,melee);
    assert.ok(!p.milkMelee&&!p.effects.cow&&!Forms.profile(p));
  }
  const g=R.create(slot(13),0,4);
  delete g.formCombat;
  const tape=Replay.record(g);tape.version="3.9-72";
  for(let t=0;t<70;t++){
    const cmd=t===45?[1024,0]:R.commands(g,slot(13));
    F.step(g,cmd);Replay.push(tape,g,cmd);
  }
  assert.ok(!g.players[0].milkMelee&&!g.players[0].attack);
  assert.deepEqual(JSON.parse(JSON.stringify(Replay.seek(tape,70))),JSON.parse(JSON.stringify(g)));
});

test("all 336 drawings appear during real actions, including a missed grab and free jump",()=>{
  for(const id of R.forms){
    const missing=new Set();
    for(const stem of ["flare","latch","soar"])for(let j=0;j<16;j++)missing.add(stem+id+"/"+j);
    function run(g,input,count){
      for(let t=0;t<count;t++){
        F.step(g,input(t));
        const f=frame(g);
        if(f)missing.delete(f[0]+"/"+f[1]);
      }
    }
    const first=R.exchange(slot(id));
    for(const n of [first,R.exchange(first)]){
      const g=R.create(n,0,4);
      run(g,()=>R.commands(g,n),R.duration(n));
    }
    for(const [key,enemy,distance] of [[4,0,230],[1024,0,290],[0,1024,97],[0,136,97],[2560,0,330],[1536,0,217],[576,0,238]]){
      const g=F.create(id,0,4,0,66);
      g.intro=0;g.power[0]=300;
      const [p,q]=g.players;
      enable(p);p.x=300;q.x=p.x+distance;
      if(id===13)p.milkMelee=true;
      run(g,t=>t===2?[key,enemy]:[0,0],70);
    }
    assert.deepEqual([...missing],[],id+" unused "+[...missing].join(", "));
  }
});

test("all mixed air orders stay in form on either side, with both chase inputs",()=>{
  for(const id of R.forms)for(const i of [0,1])for(const via of [1536,2560])for(let mask=0;mask<8;mask++){
    const g=F.create(...(i?[0,id]:[id,0]),4,0,98);
    const p=g.players[i],q=g.players[1-i];
    enable(p);g.intro=0;g.power[i]=300;
    g.players[0].x=389;g.players[1].x=492;
    const commands=[mask&1?32:16,mask&2?32:16,mask&4?32:16,32];
    const expected=["throw",via===1536?"vanish":"rush",mask&1?"airDrive":"airLight",
      mask&2?"airKnee":"airMedium",mask&4?"airCrash":"spike"];
    if(mask&4)expected.push("groundSmash");
    const hits=[],name=[id,i,via,mask].join("/");
    let follow=-1;
    for(let t=0;t<152;t++){
      const key=t===0?1024:t===4?via:follow>=0?commands[(t-follow-5)/12]||0:0;
      F.step(g,i?[0,key]:[key,0]);
      for(const e of g.events)if(e.tick===g.tick){
        if(e.kind==="pursuit")follow=t;
        if(e.kind!=="hit")continue;
        hits.push(e.attack);
        const f=frame(g,i);
        assert.ok(f&&/^(soar|latch|flare)/.test(f[0])&&f[6],name+" "+e.attack);
      }
    }
    assert.deepEqual(hits,expected,name);
    assert.ok(!q.captive&&!p.airStage&&!q.stun,name);
  }
});
