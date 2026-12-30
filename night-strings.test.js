const test=require("node:test");
const assert=require("node:assert/strict");
const F=require("./fight"),B=F.balance,S=require("./night-strings"),R=require("./night-reel");
const Replay=require("./night-replay"),Style=require("./night-style");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

function setup(id,d,seat=0,wall=false){
  const g=F.create(...(seat?[8,id]:[id,8]),4,0,7058);
  g.intro=0;
  const start=wall?(seat?B.stats.left:B.stats.right-d):350;
  g.players[0].x=start;g.players[1].x=start+d;
  return g;
}
function play(g,keys,n=129,seat=0){
  const contacts=[];
  for(let t=0;t<n;t++){
    const cmd=keys(t,g.players[seat],g.players[1-seat]);
    F.step(g,seat?cmd.reverse():cmd);
    for(const e of g.events)if(e.tick===g.tick&&e.kind==="hit")contacts.push(e);
  }
  return contacts;
}
const tap=(path,t,pace)=>({L:16,H:32})[path[t/pace]]||0;
test("all 76 clean confirms on both sides, including queued taps, the reach boundary and the wall",()=>{
  const titles=new Set(),routes=new Set();
  for(let id=0;id<B.names.length;id++){
    const route=[];
    for(const path of S.paths){
      titles.add(S.title(id,path));
      const moves=Array.from(path,(_,j)=>S.next(id,path.slice(0,j+1)));
      route.push(moves.join("-"));
      assert.ok(moves.every(m=>B.moves[m]));
      for(const seat of [0,1])for(const [d,pace,wall] of [[167,3,false],[148,13,false],[167,16,false],[93,10,true]]){
        const g=setup(id,d,seat,wall);
        const hits=play(g,(t,p,q)=>[tap(path,t,pace),q.hp<100?256:0],120,seat);
        const context=[id,path,seat,d,pace].join("/");
        assert.deepEqual(hits.map(e=>e.attack),moves,context);
        assert.equal(hits.at(-1).finish,S.title(id,path),context);
        for(let n=0;n<hits.length;n++){
          assert.equal(hits[n].string,path.slice(0,n+1),context);
          assert.equal(hits[n].blocked,false,context);
          assert.equal(hits[n].actor,id,context);
        }
        assert.ok(g.players.every(p=>p.x>=B.stats.left&&p.x<=B.stats.right));
      }
    }
    routes.add(route.join("/"));
  }
  assert.equal(titles.size,76);
  assert.equal(routes.size,19);
});
test("local three-light option remains compatible with every ending",()=>{
  for(let id=0;id<B.names.length;id++)for(const path of S.paths){
    const g=setup(id,137);g.simple=[true,false];
    const hits=play(g,(t,p,q)=>[tap(path,t,12),q.hp<100?256:0]);
    assert.equal(hits.at(-1).finish,S.title(id,path),id+" "+path);
    if(path.startsWith("LLL"))assert.deepEqual(hits.slice(0,3).map(e=>e.attack),["jab","body","kick"]);
  }
});
test("whiff, defense, hold, release and down input never manufacture an easy finish",()=>{
  for(const path of S.paths){
    const defended=setup(5,135);
    defended.players[1].buff="energy"; // Sustain guard through all six beats, including the low.
    const guard=play(defended,t=>[tap(path,t,10),264]);
    assert.ok(guard.length&&guard.every(e=>e.blocked&&!e.finish));
    assert.deepEqual(play(setup(5,530),t=>[tap(path,t,9),0]),[]);
    const held=play(setup(5,135),()=>[tap(path,0,1),0]);
    assert.equal(held.length,1);
    const g=setup(5,115);
    const released=play(g,t=>{
      if(t===9)F.release(g,0);
      return [t<9?tap(path,t,3):0,0];
    });
    assert.equal(released.length,1);
  }
  const manual=play(setup(5,96),t=>[({0:16,10:16,20:32,34:40})[t]||0,0]);
  assert.deepEqual(manual.map(e=>e.attack),["jab","jab","body","upper"]);
  assert.ok(manual.every(e=>!e.finish));
});
test("sixth beat is finite, interruptible, and cannot be replaced with a super or a jump",()=>{
  for(const extra of [32,576,1536,4]){
    const g=setup(5,113);g.power[0]=300;
    let fifth=-1;
    const hits=play(g,t=>{
      if(fifth<0&&g.players[0].series?.stringEnd)fifth=t;
      return [fifth<0?tap("LLLLH",t,11):t===fifth||t===fifth+14?extra:0,0];
    },91);
    assert.ok(fifth>0);
    assert.equal(hits.length,extra===32?6:5);
    assert.equal(g.power[0],300);
    if(extra===32)assert.ok(g.players[1].effects.breakFree);
  }
  const g=setup(5,122);
  const hits=play(g,(t,p,q)=>[tap("LLLLHH",t,12),q.control===4?320:0],82);
  assert.ok(hits.length<6);
  assert.ok(g.events.some(e=>e.kind==="release"));
});
test("rising hit volume catches a descending target, preserves the miniature immunity and rejects attacks from behind",()=>{
  for(const state of ["high","above","behind","small"]){
    const g=setup(5,160),[p,q]=g.players;
    const hits=play(g,t=>{
      if(t===8){
        if(state==="small"){q.id=12;q.small=90;}
        else if(state==="behind")q.x=p.x-120;
        else {q.y=state==="above"?264:192;q.dy=-2;}
      }
      return [t?0:40,0];
    },13);
    assert.equal(hits.length,state==="high"?1:0,state);
    if(hits.length)assert.ok(hits[0].y>180);
  }
});
test("replay restores both the queued inputs and the completed named series",()=>{
  const g=setup(6,154),tape=Replay.record(g);
  for(let t=0;t<109;t++){
    const cmd=[tap("LLLLHH",t,5),0];
    F.step(g,cmd);Replay.push(tape,g,cmd);
  }
  const h=Replay.seek(tape,19);
  assert.ok(h.players[0].inputs.length);
  tape.frames.slice(19).forEach(frame=>Replay.advance(h,frame));
  assert.deepEqual(JSON.parse(JSON.stringify(h)),JSON.parse(JSON.stringify(g)));
  assert.equal(h.events.findLast(e=>e.kind==="hit").finish,S.title(6,"LLLLHH"));
});
test("practice uses real inputs and every shared animation resolves to the current fighter's atlas",()=>{
  assert.equal(new Set(Style.profiles.map(row=>row.slice(0,4).join("/"))).size,19);
  for(let id=0;id<B.names.length;id++)for(let slot=R.combos;slot<R.common+R.demos.length;slot++){
    const g=R.create(slot,id===5?8:5,4,id),p=g.players[0];
    const keys=new Set(),events=[];
    for(let i=0;i<R.duration(slot);i++){
      F.step(g,R.commands(g,slot));
      events.push(...g.events.filter(e=>e.tick===g.tick));
      const f=Style.pose(g,p,images);
      if(!f)continue;
      assert.ok(atlas[f[0]][f[1]]&&f[0].endsWith(String(id)));
      assert.ok(f.slice(1).every(Number.isFinite));
      keys.add(f[0]+"/"+f[1]);
    }
    if(slot<R.common){
      const path=S.paths[slot-R.combos];
      assert.equal(events.findLast(e=>e.kind==="hit").finish,S.title(id,path));
    }else{
      const k=slot-R.common;
      const event=["meteor","rush","vanish","overhead","grapple","reflect","chargeBeat","surge"][k];
      assert.ok(events.some(e=>e.kind===event),id+" "+event);
      if(k<7)assert.ok(keys.size>=2,id+" "+event);
    }
  }
});
