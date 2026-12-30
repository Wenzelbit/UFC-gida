const test=require("node:test");
const assert=require("node:assert/strict");
const F=require("./fight"),Reel=require("./night-reel"),C=require("./night-cels"),M=require("./night-motion");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

test("every fighter has two independent, nonempty, 16-frame action sheets",()=>{
  const sizes=new Set();
  for(let id=0;id<19;id++)for(const type of ["chain","burst"]){
    const sheet=type+id,rows=atlas[sheet];
    assert.equal(rows.length,16);
    const file=fs.readFileSync(path.join(__dirname,"night-"+sheet+".png"));
    const w=file.readUInt32BE(16),h=file.readUInt32BE(20);
    assert.ok(w>=1024&&h>=1024);
    assert.equal(file[25],6);
    sizes.add(file.length);
    assert.equal(new Set(rows.map(r=>r.join())).size,16);
    for(const [x,y,a,b,tip,foot] of rows){
      assert.ok(x>=0&&y>=0&&x+a<=w&&y+b<=h&&a>65&&b>90,sheet);
      assert.ok(tip>=0&&tip<=100&&foot>=0&&foot<=100);
    }
  }
  assert.equal(sizes.size,38);
});
test("four strings and three signature moves stay on new art on both sides, including contact holds",()=>{
  for(let id=0;id<19;id++)for(const mirror of [false,true]){
    const seen=new Set();
    for(let n=28;n<=34;n++){
      const g=Reel.create(n,id===5?8:5,4,id);
      if(mirror)for(const p of g.players){p.x=960-p.x;p.dir*=-1;}
      const p=g.players[0],cadence=[];
      let contacts=0,held;
      for(let t=0;t<Reel.duration(n);t++){
        F.step(g,Reel.commands(g,n));
        const frame=C.pose(g,p,0,images,atlas);
        const hit=g.events.find(e=>e.tick===g.tick&&e.kind==="hit"&&e.owner===0);
        if(hit)contacts++;
        if(p.attack||hit)assert.ok(frame,[id,n,t,p.attack].join("/"));
        if(!frame)continue;
        const [sheet,index,h,pivot,lift,dx]=frame;
        const recovery=n===34&&p.age>=26;
        if(n<32)assert.ok(sheet==="chain"+id||sheet==="brave"+id);
        else assert.equal(sheet,(recovery?"chain":"burst")+id);
        assert.ok(atlas[sheet]?.[index]&&h>65&&h<330&&pivot>0&&pivot<1&&Number.isFinite(dx+lift));
        if(held?.clock===g.clock)assert.deepEqual(frame,held.frame);
        held={clock:g.clock,frame};
        if(hit&&n!==33){
          const tip=M.contact(g,p,0,frame,atlas[sheet][index]);
          assert.ok(tip&&Number.isFinite(tip.x+tip.y),sheet+" "+index);
          assert.ok((tip.x-p.x)*p.dir>0);
        }
        seen.add(sheet+"/"+index);
        if(index!==cadence.at(-1))cadence.push(index);
      }
      assert.equal(contacts,n===31?6:n<32?4:1,id+" slot "+n);
      assert.ok(cadence.length>=(n<32?10:5),id+" slot "+n);
    }
    assert.ok(seen.size>=25,id+" unique drawings "+seen.size);
  }
});
test("miss and guard preserve the input route through recovery without scoring a hit",()=>{
  for(const block of [false,true]){
    const g=Reel.create(28,8,4,5),[p,q]=g.players;
    q.x=p.x+(block?123:312);
    for(let i=0;i<16;i++){
      F.step(g,[i===0?16:0,block?256:0]);
      const frame=C.pose(g,p,0,images,atlas);
      assert.equal(frame[0],"chain5");
    }
    assert.equal(p.string,"");assert.equal(p.route,"L");assert.equal(q.hp,100);
    F.step(g,[0,0]);F.step(g,[0,0]);
    assert.equal(C.pose(g,p,0,images,atlas),undefined);
  }
});
test("manual branches still reach all drawings outside the four named paths",()=>{
  for(let id=0;id<19;id++){
    const seen=new Set();
    for(const action of [40,64,136]){
      const g=Reel.create(28,8,4,id),[p,q]=g.players;
      q.x=p.x+100;
      for(let t=0;t<70;t++){
        F.step(g,[t===0?32:t===14?action:0,0]);
        const f=C.pose(g,p,0,images,atlas);
        if(f)seen.add(f[1]);
      }
    }
    for(const n of [8,9,10,12,13,14,15])assert.ok(seen.has(n),"manual branch "+id+" / "+n);
  }
});
test("tagging preserves stored anger without passively farming it on the bench",()=>{
  const g=F.create(5,8,4,0,7058);
  F.squads(g,[[5,7,9],[8,1,2]]);g.intro=0;
  const passive=g.teams[0].bench.find(p=>p.id===7),A=F.balance.aggression;
  A.hurt(passive,4);const saved=A.fill(passive);
  for(let t=0;t<120;t++)F.step(g,[0,0]);
  assert.equal(A.fill(passive),saved);
  for(let t=0;t<47;t++)F.step(g,[t<17?16384:0,0]);
  assert.equal(g.players[0].id,7);assert.ok(A.fill(g.players[0])>saved);
});
test("charge, forms, guards, helpers and missing images respect presentation priority",()=>{
  const g=Reel.create(28,5,4,7),p=g.players[0];
  for(let t=0;t<13;t++)F.step(g,Reel.commands(g,28));
  assert.ok(C.pose(g,p,0,images,atlas));
  assert.equal(C.pose(g,p,0,new Set(),atlas),undefined);
  for(const status of [{horse:5},{effects:{demon:1}},{small:1},{stun:1},{guard:true},{assistAge:0}]){
    assert.equal(C.pose(g,{...p,...status},0,images,atlas),undefined);
  }
  const r=Reel.create(7,5,4);
  assert.equal(F.balance.aggression.fill(r.players[0]),0);
  const hits=[];
  for(let t=0;t<Reel.duration(7);t++){
    F.step(r,Reel.commands(r,7));
    hits.push(...r.events.filter(e=>e.tick===r.tick&&e.kind==="hit"));
  }
  assert.ok(hits[0].owner===1&&hits[0].deltaHP>0);
  assert.ok(hits.find(e=>e.owner===0).angerBonus>=4);
});
