const test=require("node:test");
const assert=require("node:assert/strict");
const F=require("./fight"),S=require("./night-strings"),R=require("./night-reel"),Replay=require("./night-replay");
const Art=require("./night-spotlight"),Cels=require("./night-cels");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

function run(id,seat,via,delay=0,wall=false,early=false){
  const g=F.create(...(seat?[8,id]:[id,8]),4,0,7058);
  g.intro=0;
  const x=wall?(seat?66:746):300;
  g.players[0].x=x;g.players[1].x=x+148;
  const tape=Replay.record(g),p=g.players[seat];
  let launch=-1,start=-1;const hits=[],events=[];
  for(let t=0;t<185;t++){
    let k=[0,12,24,36].includes(t)?32:0;
    if(launch>=0&&t===launch+delay)k=via;
    if(start>=0&&[start,start+10,start+20].includes(t))k=16;
    const cmd=seat?[0,k]:[k,0];
    F.step(g,cmd);Replay.push(tape,g,cmd);
    for(const ev of g.events.filter(e=>e.tick===g.tick)){
      events.push(ev);
      if(ev.kind==="launcher")launch=t+1;
      if(early&&(ev.kind==="rush"||ev.kind==="vanish"))start=t+3;
      if(ev.kind!=="hit")continue;
      hits.push(ev);
      if(!early&&["rush","vanish"].includes(ev.attack))start=t+3;
    }
    assert.ok(p.x>=66&&p.x<=894);
  }
  return {g,hits,tape,events};
}
test("every four-heavy launch links into both chases, three lights and one slam, even at either wall",()=>{
  for(let id=0;id<19;id++)for(const seat of [0,1])for(const via of [2560,1536])
    for(const [delay,wall,early] of [[0,false,true],[13,false,false],[4,true,false]]){
      const {events,hits}=run(id,seat,via,delay,wall,early);
      const note=[id,seat,via,delay].join("/");
      assert.equal(hits.length,8,note);
      assert.equal(hits[3].string,"HHHH");
      assert.deepEqual(hits.slice(4).map(e=>e.attack),[via===2560?"rush":"vanish","airLight","airMedium","spike"],note);
      assert.ok(hits.every(e=>Number.isFinite(e.damage)&&e.damage>0));
      assert.ok(events.some(e=>e.kind==="ground"),note);
    }
});
test("chase cannot spend an absent resource or follow a blocked launcher",()=>{
  for(const [guard,via] of [[false,2560],[false,1536],[true,1536],[true,2560]]){
    const g=R.create(40,8,4,5),[p,q]=g.players;
    q.buff="energy";
    for(let t=0;t<94;t++){
      if(!guard){g.power[0]=0;p.energy=0;}
      F.step(g,[[10,23,36,49].includes(t)?32:t===65?via:0,guard?264:0]);
    }
    assert.ok(!g.events.some(e=>e.kind==="rush"||e.kind==="vanish"));
    assert.equal(q.hp===100,guard);
  }
});
test("every path can complete on empty ground or start connecting halfway, one new tap per strike",()=>{
  for(let id=0;id<19;id++)for(const path of S.paths){
    const g=F.create(id,8,4,0,7058),[p,q]=g.players;
    g.intro=0;p.x=80;q.x=880;
    const seen=[];
    for(let t=0;t<145;t++){
      const cmd=({L:16,H:32})[path[t/11]]||0;
      F.step(g,[cmd,0]);
      if(p.attack&&!p.age)seen.push(p.route);
    }
    assert.deepEqual(seen,Array.from(path,(_,j)=>path.slice(0,j+1)),id+" "+path);
    assert.ok(p.x>170);
    assert.equal(q.hp,100);assert.equal(p.combo,0);
    assert.ok(!g.events.some(e=>e.kind==="hit"||e.kind==="launcher"));
  }
  const g=R.create(28,8,4,5),[p,q]=g.players;
  p.x=276;q.x=538;
  let missed=false;
  for(let t=0;t<110;t++){
    F.step(g,R.commands(g,28));missed ||=g.events.some(e=>e.kind==="miss");
  }
  assert.ok(q.hp<100&&p.x>350);
  assert.ok(missed);
});
test("replay reconstructs air routes, including buffered inputs and turns",()=>{
  for(const via of [1536,2560]){
    const {g,tape}=run(6,0,via,0,false,true);
    const copy=Replay.seek(tape,70);
    tape.frames.slice(70).forEach(f=>Replay.advance(copy,f));
    assert.deepEqual(JSON.parse(JSON.stringify(copy)),JSON.parse(JSON.stringify(g)));
  }
});
test("every hero has separate assist, super, aerial and fighting style drawings",()=>{
  for(let id=0;id<19;id++){
    for(const type of ["star","brave",...([3,4,5,8,10,12,13,14].includes(id)?["shift"]:[])]){
      const key=type+id,rows=atlas[key];
      assert.equal(rows.length,16);
      const png=fs.readFileSync(path.join(__dirname,"night-"+key+".png"));
      assert.equal(png[25],6);
      for(const [x,y,w,h,tip,foot] of rows){
        assert.ok(x>=0&&y>=0&&x+w<=png.readUInt32BE(16)&&y+h<=png.readUInt32BE(20));
        assert.ok(tip>=0&&tip<=100&&foot>=0&&foot<=100);
      }
    }
    assert.equal(new Set(Array.from({length:Art.films[id][0]},(_,n)=>Art.frame(id,n))).size,8);
    const game=R.create(40,8,4,id),p=game.players[0],set=new Set();
    for(let i=0;i<188;i++){
      F.step(game,R.commands(game,40));
      const f=Art.pose(game,p,0,images)||Cels.pose(game,p,0,images,atlas);
      if(!f)continue;
      assert.ok(f.slice(1,6).every(Number.isFinite));
      set.add(f[0]+" "+f[1]);
    }
    assert.ok(set.has("brave"+id+" 6")&&set.has("brave"+id+" 10"));
    for(let n=12;n<16;n++)assert.ok(set.has("star"+id+" "+n));
    for(const [i,t] of [-7,-2,2,12].entries()){
      const ghost={...p,assistAge:t+12,assistAt:12};
      assert.deepEqual(Art.pose(game,ghost,0,images).slice(0,2),["star"+id,i+8]);
    }
  }
});

test("rapid taps can queue a pursuit and lights before the launcher connects",()=>{
  for(const via of [2560,1536])for(const pace of [4,10,16])for(let id=0;id<19;id++){
    const g=F.create(id,8,4,0,7058),[p,q]=g.players;
    g.intro=0;p.x=310;q.x=456;
    const taps=[32,32,32,32,via,16,16,16],hit=[];
    for(let t=0;t<208;t++){
      F.step(g,[t%pace?0:taps[t/pace]||0,0]);
      for(const e of g.events)if(e.tick===g.tick&&e.kind==="hit")hit.push(e.attack);
    }
    const note=[id,pace,via].join("/");
    assert.equal(hit.length,8,note);
    assert.deepEqual(hit.slice(4),[via===2560?"rush":"vanish","airLight","airMedium","spike"],note);
  }
});
