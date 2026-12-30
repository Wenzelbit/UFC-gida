const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const F=require("./fight"),R=require("./night-reel");
const S=require("./night-signature"),M=require("./night-motion");
const atlas=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"night-atlas.js"),"utf8")+";NightAtlas");
const images=new Set(Object.keys(atlas));

test("the 21 practice tapes reach their own specials and panels through real fight inputs",()=>{
  const panels=new Set(),slots=new Set();
  for(let slot=5;!slots.has(slot);slot=R.next(slot)){
    slots.add(slot);
    const id=R.hero(slot),g=R.create(slot,id===5?8:5,4),p=g.players[0];
    const poses=new Set(),actions=new Set();
    let cut,sawScene=false;
    for(let t=0;t<R.duration(slot);t++){
      F.step(g,R.commands(g,slot));
      const shot=S.shot(g,0);
      if(shot&&!cut)cut=shot;
      if(g.scene)sawScene=true;
      const frame=S.pose(g,p,0,images);
      if(frame?.[0]==="hero"+id)poses.add(frame[1]);
      if(p.attack)actions.add(p.attack);
    }
    assert.ok(cut,"failed activation "+slot);
    assert.equal(cut.id,id);
    assert.equal(cut.alt,slot>=19);
    assert.equal(cut.name,slot===19?"Конь":slot===20?"Гигант":F.balance.ult[id]);
    panels.add([cut.panel,cut.row].join("/"));
    for(const action of ["body","kick",S.special[id]])assert.ok(actions.has(action),slot+" missing "+action);
    // Polekhina's 12–15 are an afterimage. Transformed bodies have their
    // own sets. Maksimov earns charge from two hits before the opening jab.
    const count=id===11||id===7||slot>=19?12:16;
    for(let j=0;j<count;j++)assert.ok(poses.has(j),slot+" unused drawing "+j);
    assert.equal(sawScene,slot===6||slot===8);
    assert.ok(!g.scene,"truncated scene "+slot);
    assert.equal(g.tick,R.duration(slot));
  }
  assert.equal(slots.size,21);
  assert.equal(panels.size,21);
});

test("in-betweens preserve both contact sides and use valid trimmed drawings",()=>{
  for(let id=0;id<19;id++){
    const g=F.create(id,id,4,0,7058);
    g.intro=0;
    for(const [a,minimum] of [["jab",5],["body",7],["kick",7],["upper",9]]){
      const drawings=new Set();
      for(let t=0;t<F.moves[a][2];t++){
        const tips=[];
        for(const [i,p] of g.players.entries()){
          Object.assign(p,{x:i?537:423,dir:i?-1:1,attack:a,age:t});
          const frame=S.pose(g,p,i,images)||M.pose(g,p,i,images);
          assert.ok(frame,id+" "+a+" "+t);
          const [k,n,h,pivot]=frame;
          const rect=atlas[k]?.[n];
          assert.ok(rect&&rect[2]>0&&rect[3]>0&&h>0&&pivot>0&&pivot<1,k+" "+n);
          drawings.add(k+"/"+n);
          if(t===F.moves[a][1]&&(a==="body"||a==="kick")){
            tips.push(M.contact(g,p,i,frame,rect));
          }
        }
        if(tips.length){
          const [l,r]=tips;
          assert.ok(l.x>423&&r.x<537&&Math.abs(l.x+r.x-960)<.001);
          assert.ok(l.y>190&&l.y<470&&l.y===r.y);
        }
      }
      assert.ok(drawings.size>=minimum,id+" "+a+" "+drawings.size);
    }
  }
});

test("an ultimate keeps its facing through a side switch and expires on a tag",()=>{
  const g=R.create(15,8,4),p=g.players[0];
  F.step(g,[4096,0]);
  const cut=S.shot(g,0);
  assert.equal(cut.direction,1);
  p.dir=-1;
  assert.equal(S.shot(g,0).direction,1);
  p.id=3;
  assert.equal(S.shot(g,0),undefined);
});

test("pose sampling cannot change the fight or mask an assist, hit or missing atlas",()=>{
  const g=R.create(6,5,4),p=g.players[0];
  p.attack="body";p.age=F.moves.body[1];
  const before=JSON.stringify(g);
  assert.equal(S.pose(g,p,0,images)[0],"hero6");
  assert.equal(S.pose(g,p,0,new Set()),undefined);
  for(const delta of [{assistAge:0},{stun:1},{guard:true},{hp:0},{y:50}]){
    assert.equal(S.pose(g,{...p,...delta},0,images),undefined);
  }
  assert.equal(JSON.stringify(g),before);
});
