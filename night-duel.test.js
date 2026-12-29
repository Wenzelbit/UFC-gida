const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const F=require("./fight"),replay=require("./night-replay"),motion=require("./night-motion");

function start(gap=96,team=false){
  const g=F.create(5,8,4,0,7058);
  g.intro=0;
  if(team)F.squads(g,[[5,13,1],[8,7,10]]);
  g.players[0].x=480-gap/2;g.players[1].x=480+gap/2;
  return g;
}
function play(g,n,left={},right={}){
  const events=[];
  for(let t=0;t<n;t++){
    const input=source=>typeof source==="function"?source(t,g):source[t]||0;
    F.step(g,[input(left),input(right)]);
    for(const e of g.events)if(e.tick===g.tick)events.push(e);
  }
  return events;
}
const hits=log=>log.filter(e=>e.kind==="hit");
const types=log=>hits(log).map(e=>e.attack);
const chain={0:2560,25:16,37:32,48:64};

test("a rush starts with a stamina bill and branches into launch, clash, intercept or air block",()=>{
  const g=start(442);
  F.step(g,[2560,0]);assert.equal(g.players[0].energy,82);
  const a=start(442),b=start(442),c=start(442);
  const clash=play(a,61,{0:2560},{0:2560});
  assert.equal(clash.filter(e=>e.kind==="clash").length,1);assert.deepEqual(types(clash),[]);
  assert.deepEqual(types(play(b,30,{0:2560},{11:40})),["upper"]);
  assert.equal(b.players[1].hp,100);
  const shield=play(c,50,{0:2560},t=>t===0?4:256);
  assert.ok(hits(shield).some(e=>e.attack==="rush"&&e.blocked));
  assert.equal(c.players[1].hp,100);
  assert.ok(!c.players[0].airStage);
  const bad=start(442);bad.players[0].energy=17;
  F.step(bad,[2560,0]);assert.equal(bad.players[0].attack,"");
});
test("both sides fill a shared team goal, including duplicate-free contact during hitstop",()=>{
  const g=start(442,true);
  play(g,70,chain);assert.equal(g.bonus.marks,1);
  play(g,50);
  for(let turn=0;turn<4;turn++){
    g.players[0].x=433;g.players[1].x=529;
    const grab={0:48},tech={15:1024};
    play(g,52,...(turn%2?[grab,tech]:[tech,grab]));
  }
  assert.equal(g.bonus.marks,5);
  const t=g.teams[0];g.power=[300,300];
  t.bench[0].hp=70;t.bench[0].blue=20;t.bench[0].wounded=g.clock;
  t.bench[1].hp=0;t.bench[1].blue=20;
  const tie=play(g,24,()=>290,()=>289);
  assert.ok(tie.some(e=>e.kind==="clash"));assert.equal(g.bonus.winner,-1);
  assert.deepEqual(g.power,[300,300]);
  play(g,12);play(g,17,()=>290);
  assert.equal(t.bench[0].hp,82);assert.equal(t.bench[1].hp,0);
  assert.equal(g.power[0],0);assert.equal(g.bonus.winner,0);
  play(g,40,{},()=>289);assert.equal(g.power[1],300);
});
test("charge can be interrupted on the last tick, reverse input refreshes the other seat's team",()=>{
  const g=start(96,true);g.bonus.marks=5;g.power=[300,300];
  play(g,15,()=>290,{10:16});
  assert.equal(g.bonus.winner,-1);assert.equal(g.power[0],300);
  const t=g.teams[1],b=t.bench[0];
  t.shared=t.lock=b.cooldown=b.helperLock=180;b.energy=0;
  play(g,45);play(g,15,{},()=>290);
  assert.equal(g.bonus.winner,1);assert.equal(g.bonus.restore,false);
  assert.equal(t.shared+t.lock+b.cooldown+b.helperLock,0);assert.ok(b.energy>=30);
});

test("the confirmed jump preserves scaling, costs the air option and is limited to one per series",()=>{
  const g=start(442),log=play(g,85,{...chain,34:4,44:4});
  assert.deepEqual(types(log),["rush","airLight","airMedium","spike"]);
  assert.deepEqual(log.filter(e=>e.kind==="rebound").map(e=>e.cancel),["airLight"]);
  assert.equal(g.players[1].hp,87);
  assert.ok(!play(start(),13,{0:16,6:4},()=>256).some(e=>e.kind==="rebound"));
});


test("rush, two punches, spike, skid and directed recovery work from either side",()=>{
  for(const seat of [0,1]){
    const g=start(442),roll=t=>t>=57?(seat?257:258):0;
    const r=play(g,113,...(seat?[roll,chain]:[chain,roll]));
    assert.deepEqual(types(r),["rush","airLight","airMedium","spike"]);
    for(const kind of ["skid","ground","recover"])assert.ok(r.some(e=>e.kind===kind));
    assert.equal(g.scars.length,1);assert.ok(!g.players[1-seat].knocked);
  }
});
test("upper guard beats the overhead, low guard loses, and the advancing grab can be broken",()=>{
  const high=play(start(),22,{0:544},()=>256),low=play(start(),22,{0:544},()=>264);
  assert.equal(hits(high)[0].blocked,true);assert.equal(hits(low)[0].blocked,false);
  const tech=play(start(190),35,{0:48},{15:1024});
  assert.deepEqual(types(tech),[]);assert.ok(tech.some(e=>e.kind==="tech"));
  const grabbed=play(start(186),76,{0:48,21:4,25:16,35:32,46:64},()=>256);
  assert.deepEqual(types(grabbed),["grapple","airLight","airMedium","spike"]);
  assert.ok(grabbed.every(e=>!e.blocked));
});
test("active reflect rewards late timing, has recovery, loses to throw and cannot erase a super",()=>{
  for(const [t,reward] of [[4,30],[1,14]]){
    const g=start(),log=play(g,18,{0:16},{[t]:272});
    assert.equal(g.power[1],100+reward);assert.equal(g.players[1].hp,100);
    assert.equal(log.find(e=>e.kind==="reflect").perfect,t===4);
  }
  assert.deepEqual(types(play(start(),18,{0:64},{0:272})),["kick"]);
  assert.deepEqual(types(play(start(),18,{0:1024},{4:272})),["throw"]);
  const g=start();g.players[1].meter=100;F.step(g,[272,4096]);
  assert.ok(g.scene);
});
test("meter, side switch, guard cancel cost and one air option are stateful",()=>{
  let g=start(440);
  play(g,126,()=>288);assert.equal(g.power[0],300);
  const guard=start(360);
  const log=play(guard,21,{0:1536},()=>256);
  assert.ok(hits(log)[0].blocked);assert.ok(guard.players[0].x>guard.players[1].x);
  assert.equal(log.find(e=>e.kind==="vanish").price,100);
  for(const [power,ok] of [[100,false],[200,true]]){
    g=start();g.power[1]=power;
    const escape=play(g,9,{0:16},t=>t===6?1536:256);
    assert.equal(escape.some(e=>e.kind==="vanish"&&e.price===200),ok);
  }
  g=start(442);
  const jump=play(g,32,{0:4,7:4,12:4,18:514});
  assert.equal(jump.filter(e=>e.kind==="rebound").length,1);
  assert.ok(!jump.some(e=>e.kind==="airDash"));
});
test("the surge is low-health only and once per round, including after a tag",()=>{
  for(const [hp,expected] of [[31,false],[30,true],[21,true]]){
    const g=start(354),p=g.players[0];p.hp=hp;p.blue=18;
    const log=play(g,125,{0:4352,42:4352});
    assert.equal(g.fired[0],expected);
    assert.equal(log.filter(e=>e.kind==="surge").length,+expected);
    assert.ok(p.hp<=Math.max(30,hp));
    if(expected)assert.ok(p.hp>hp||p.hp===30);
  }
  const g=start(442,true);g.players[0].hp=30;
  F.step(g,[4352,0]);assert.equal(g.spark[0],7*F.hz);
  play(g,60,t=>t>15?16384:0);
  assert.equal(g.ids[0],13);assert.ok(g.fired[0]);assert.equal(g.spark[0],0);
});
test("two bars commit to a punishable meteor and a hard fall, the third pays for a real relay",()=>{
  const bad=start();F.step(bad,[576,0]);assert.equal(bad.power[0],100);assert.equal(bad.players[0].attack,"");
  const solo=start();solo.power[0]=200;
  const log=play(solo,100,{0:576},t=>t>35?258:0);
  assert.equal(solo.power[0],0);
  assert.ok(log.some(e=>e.kind==="skid"&&e.hard));assert.ok(!log.some(e=>e.kind==="recover"));
  const team=start(192,true);team.power[0]=300;
  const pass=play(team,94,{0:576,26:16384});
  assert.deepEqual(types(pass),["meteor","relay"]);assert.equal(team.ids[0],13);
  assert.equal(team.players[1].hp,81);assert.equal(team.power[0],0);
  assert.equal(pass.find(e=>e.kind==="relay").actor,13);
});
test("throw selects the opposing reserve, defensive tag pays one bar, last fighter receives a single bonus",()=>{
  let g=start(96,true);const log=play(g,28,{0:1024,7:32768});
  assert.ok(log.some(e=>e.kind==="extract"));assert.equal(g.ids[1],10);
  assert.equal(g.teams[1].bench[1].blue,0);
  g=start(96,true);const tag=play(g,8,{0:16},t=>256|(t===6?16384:0));
  assert.ok(tag.some(e=>e.kind==="rush"&&e.owner===1&&e.price===100));
  assert.equal(g.ids[1],7);assert.equal(g.power[1],4);
  g=start(442,true);for(const n of g.teams[0].bench)n.hp=0;
  assert.equal(play(g,80).filter(e=>e.kind==="alone").length,1);assert.ok(g.power[0]>=200&&g.power[0]<205);
});
test("blue damage waits on the bench, heals at a bounded rate and cannot revive",()=>{
  const g=start(442,true),[a,b]=g.teams[0].bench;
  a.hp=64;a.blue=2;a.wounded=0;b.hp=0;b.blue=20;
  play(g,88);assert.equal(a.hp,64);play(g,90);
  assert.equal(a.hp,66);assert.equal(a.blue,0);assert.equal(b.hp,0);
});
test("cheap projectiles clash head-on, retained high-power shots keep their original path",()=>{
  const game=skill=>{
    const g=start(442);
    g.shots=[0,1].map(owner=>({kind:"fire",owner,source:owner+1,mode:"straight",skill,life:80,x:owner?503:457,y:125,v:owner?-10:10,vy:0,radius:16,born:0}));
    F.step(g,[0,0]);return g;
  };
  assert.equal(game("drain").shots.length,0);assert.equal(game("shock").shots.length,2);
});
test("serialized replays restore the same clash, relay, team and scars across seek points",()=>{
  const g=start(192,true);g.power=[300,300];
  const tape=replay.record(g);
  for(let n=0;n<432;n++){
    const pair=[({0:576,26:16384,112:2560,379:1536})[n]||0,n===112?2560:0];
    F.step(g,pair);replay.push(tape,g,pair);
    if([12,32,49,126,365,431].includes(n))
      assert.equal(JSON.stringify(replay.seek(JSON.parse(JSON.stringify(tape)),n+1)),JSON.stringify(g));
  }
});
test("every fighter has sixteen registered action drawings and readable cues on either side",()=>{
  const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
  const keys=new Set(Object.keys(atlas));
  for(let id=0;id<19;id++){
    const g=F.create(id,id,4,0,1234),key="drive"+id;
    assert.equal(atlas[key].length,16);
    for(const [i,p] of g.players.entries()){
      for(const [attack,age,n] of [["rush",7,6],["focus",13,0],["parry",3,1],["meteor",12,9],["meteor",15,10],["overhead",25,11]]){
        Object.assign(p,{attack,age});
        const pose=motion.pose(g,p,i,keys);
        assert.equal(pose[0],key);assert.equal(pose[1],n);
      }
    }
  }
});
