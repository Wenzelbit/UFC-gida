const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("./fight");
const { stats: S, duration: D, meter: M, chaos, toasts } = F.balance;
const LEFT=1, RIGHT=2, JUMP=4, LIGHT=16, HEAVY=32, BLOCK=256, E=2048, R=4096, SMOKE=8192;

function match(a, b=0, gap=125, seed=29) {
  const g=F.create(a,b,4,0,seed);
  g.intro=0;
  g.players[0].x=240;
  g.players[1].x=240+gap;
  for (const p of g.players) if (p.id!==7) p.meter=M.limit;
  return g;
}
function tick(g, n=1, first=0, second=0) {
  for (let t=0;t<n;t++) F.step(g,[first,second]);
}
function until(g, condition, limit=1200) {
  for (let t=0;t<=limit;t++) {
    if (condition()) return t;
    tick(g);
  }
  assert.fail("Timed out waiting for state in "+g.ids.join(" vs "));
}
function close(a,b) { assert.ok(Math.abs(a-b)<.00001, a+" != "+b); }
function checkState(g) {
  assert.ok(g.shots.length<=S.maxShots);
  assert.ok(g.events.length<=60);
  for (const p of g.players) {
    for (const key of ["x","y","hp","dx","dy","energy","meter","stun"])
      assert.ok(Number.isFinite(p[key]),"invalid "+key+" for "+g.ids);
    assert.ok(p.x>=66 && p.x<=894 && p.y>=0);
    assert.ok(p.hp>=0 && p.hp<=p.maxHP+S.mortgage);
    assert.ok(p.energy>=0 && p.energy<=S.maxEnergy);
    assert.ok(p.meter>=0 && p.meter<=M.limit);
    assert.ok(p.stun>=0 && p.stun<=S.maxStun);
  }
}

test("all arrow attacks, E and R for 26 slots, with passive anger instead of R",()=>{
  assert.equal(F.names.length,26);
  for (let id=0;id<F.names.length;id++) {
    for (const [key,attack] of [[16,"jab"],[32,"body"],[64,"kick"],[128,"low"]]) {
      const g=match(id);
      tick(g,1,key);
      assert.equal(g.players[0].attack,attack);
      tick(g,32);
      assert.ok(g.players[1].hp<g.players[1].maxHP,F.names[id]+" "+attack);
    }
    const special=match(id);
    const p=special.players[0];
    tick(special,1,E);
    assert.ok(p.attack && p.cooldown>0 && (id===19||p.energy<S.maxEnergy),F.names[id]);
    tick(special,100);
    checkState(special);
    const ult=match(id);
    tick(ult,1,R);
    assert.equal(ult.used[0],id!==7,F.names[id]);
    if (id!==7) assert.ok(ult.players[0].meter<1);
  }
});

test("Максимов retains partial charge and powers up automatically for ten seconds",()=>{
  const g=match(7),[p]=g.players;
  tick(g,F.hz/2);
  assert.equal(p.anger,3*F.hz/2);
  tick(g,F.hz,LEFT);
  assert.equal(p.anger,5*F.hz/2);
  tick(g,1,LIGHT);
  assert.equal(p.anger,5*F.hz/2+1);
  const h=match(7),[a,b]=h.players;
  tick(h,5*F.hz-1,BLOCK);
  assert.equal(a.m5,0);
  tick(h);
  assert.equal(a.m5,10*F.hz);
  assert.equal(a.anger,0);
  tick(h,10,LIGHT);
  assert.equal(b.hp,100-F.moves.jab[4]*S.m5Power*F.balance.roster[7].power);
  tick(h,10*F.hz-11);
  assert.equal(a.m5,1);
  tick(h);
  assert.equal(a.m5,0);
  assert.equal(a.anger,0);
  tick(h,5*F.hz);
  assert.equal(a.m5,S.m5Ticks);
});

test("Морозов must get close, handshake syncs both actors and slams once",()=>{
  const g=match(8,0,S.handshakeRange+1);
  const [p,q]=g.players;
  tick(g,1,R);
  assert.ok(!g.scene); assert.equal(p.meter,M.limit);
  tick(g); q.x=p.x+S.handshakeRange;
  tick(g,1,R); assert.equal(g.scene.kind,"handshake");
  tick(g,115,LIGHT,LIGHT);
  assert.ok(q.y>100 && !p.attack && !q.attack);
  assert.equal(q.hp,100);
  until(g,()=>!g.scene);
  assert.equal(q.hp,100-S.handshakeDamage);
  assert.ok(q.stun && q.knocked);
  tick(g,80);
  assert.equal(q.hp,100-S.handshakeDamage);
});

test("Сёмин switches to an avoidable slow cloud in his small phase",()=>{
  for (const dodge of [true,false]) {
    const g=match(12,0,173);
    const [p,q]=g.players;
    tick(g,1,R); assert.equal(F.special(p),"burp");
    tick(g,1,E,dodge?JUMP:0);
    tick(g,60);
    assert.equal(Boolean(q.effects.slow),!dodge);
    tick(g,1,0,RIGHT);
    assert.ok(dodge ? q.walk===S.speed : q.walk<S.speed);
    tick(g,D.slow);
    assert.ok(!q.effects.slow);
  }
});

test("Вальяников issues actual HP above the cap, then collects principal plus interest",()=>{
  const g=match(14,11);
  const q=g.players[1];
  tick(g,1,R);
  const high=q.maxHP+S.mortgage, total=S.mortgage*(1+S.rate/100);
  assert.equal(q.hp,high);
  assert.equal(q.loan.debt,total);
  assert.equal(q.loan.remaining,S.payments);
  for (let paid=1;paid<=S.payments;paid++) {
    tick(g,S.paymentEvery);
    close(q.hp,high-total*paid/S.payments);
    assert.equal(q.loan?.remaining??0,S.payments-paid);
  }
  assert.ok(!q.loan && q.hp<q.maxHP);
});

test("Чечёткин rushes into range and runs faster on all fours, then returns",()=>{
  const g=match(3,0,215), [p,q]=g.players;
  const start=p.x;
  tick(g,13,HEAVY);
  assert.ok(p.x>start && q.hp<100);
  tick(g,35);
  tick(g,1,R);
  assert.equal(p.effects.quad,D.quad);
  tick(g,1,LEFT); assert.ok(-p.walk>S.speed);
  tick(g,D.quad);
  tick(g,1,RIGHT); assert.equal(p.walk,S.speed*F.balance.roster[3].speed);
});

test("Полехина trades stamina for capped recovery, heavy strikes interrupt it",()=>{
  const g=match(11);
  const p=g.players[0];
  p.hp=20;
  tick(g,F.hz,SMOKE);
  close(p.hp,20+S.smokeHeal);
  close(p.energy,S.maxEnergy-S.smokeCost);
  assert.ok(p.smoking);
  tick(g,10,SMOKE,HEAVY);
  assert.ok(!p.smoking && p.effects.smokeLock);
  tick(g,100);
  p.energy=1;
  tick(g,30,SMOKE);
  assert.ok(!p.smoking && p.energy>=0);
  for(let n=0;n<3;n++) {
    tick(g,300);
    tick(g,450,SMOKE);
  }
  assert.ok(p.hp<=20+S.smokeCap && !p.smoking);
});

test("Полехина Fold sends the opponent to the wall with one second of stun",()=>{
  const g=match(11);
  const q=g.players[1];
  tick(g,1,E);
  until(g,()=>q.stun>0);
  assert.equal(q.stun,F.hz);
  tick(g,25);
  assert.equal(q.x,894);
  tick(g,58); assert.equal(q.stun,0);
});

test("Полехина cannot be targeted for 2s, heals 50 then halves enemy damage for 5s",()=>{
  for (const startHP of [26,88]) {
    const g=match(11);
    const [p,q]=g.players;
    p.hp=startHP;
    tick(g,1,R,HEAVY);
    tick(g,D.hide-1);
    assert.ok(p.effects.hide && !q.effects.weak);
    tick(g);
    assert.ok(!p.effects.hide && q.effects.weak===D.weak);
    const expected=Math.min(p.maxHP,startHP+S.absenceHeal);
    close(p.hp,expected);
    tick(g,12,0,HEAVY);
    close(p.hp,expected-F.moves.body[4]*1.2*S.resist);
    tick(g,D.weak); assert.ok(!q.effects.weak);
  }
});

test("Богатов extends his moustache past jab range, hooks and gets a follow-up window",()=>{
  const jab=match(2,0,210);
  tick(jab,12,LIGHT);
  assert.ok(jab.players[1].hp<100);
  const g=match(2,0,450),[p,q]=g.players;
  tick(g,1,R);
  until(g,()=>q.effects.pull);
  const hp=q.hp;
  until(g,()=>!p.attack && Math.abs(q.x-p.x)<128);
  assert.ok(q.stun);
  tick(g,10,LIGHT);
  assert.ok(q.hp<hp);
});

test("Шеститка fires six independent streams with recoil and spread, then returns",()=>{
  const g=match(13,0,320), [p,q]=g.players;
  tick(g,1,R);
  until(g,()=>g.shots.length>0);
  assert.equal(g.shots.length,6);
  assert.ok(g.shots.every(s=>s.kind==="milk" && s.ultimate));
  assert.equal(new Set(g.shots.map(s=>s.vy)).size,6);
  tick(g,D.cow+100);
  assert.ok(!p.effects.cow && !g.shots.length);
  assert.ok(q.hp<100 && !q.stun);
  assert.ok(p.meter<5);
});

test("Макаров dance owns both controls, ends in confusion, and enables a victory dance",()=>{
  const g=match(6,0,500),[p,q]=g.players;
  tick(g,1,R);
  assert.equal(g.scene.kind,"dance");
  const home=p.x;
  tick(g,D.dance-27,LIGHT,LIGHT);
  assert.equal(q.hp,100);
  tick(g);
  assert.ok(p.x>home && p.y>0 && q.stun && q.hp===100-S.danceDamage);
  tick(g,26);
  assert.ok(p.y===0 && p.x===home && q.stun===F.hz);
  assert.ok(!g.scene && q.effects.confused);
  assert.equal(q.hp,100-S.danceDamage);
  assert.equal(F.remap(q,LEFT),RIGHT);
  tick(g,D.confused+10); assert.equal(F.remap(q,LEFT),LEFT);
  q.hp=1; q.x=p.x+125;
  tick(g,12,LIGHT);
  assert.equal(g.winner,0);
  assert.ok(g.events.some(event=>event.kind==="dance"));
});

test("Мосин bottle can be jumped and frozen targets thaw; blink leaves finite trails",()=>{
  for (const jump of [true,false]) {
    const g=match(9,0,185),q=g.players[1];
    tick(g,1,E,jump?JUMP:0);
    tick(g,34);
    assert.equal(Boolean(q.effects.ice),!jump);
    tick(g,D.ice+30);
    assert.ok(!q.stun && !q.effects.ice);
  }
  const g=match(9,0,290),[p,q]=g.players;
  tick(g,1,R);
  until(g,()=>p.x>q.x);
  assert.ok(p.trails.length);
  tick(g,1,LIGHT); assert.equal(p.attack,"jab");
  tick(g,D.blink+55);
  assert.ok(!p.effects.blink && !p.trails.length);
});

test("Подосёнов laugh shoves, then Ромчик fires for ten seconds and releases control",()=>{
  const g=match(10),[p,q]=g.players;
  const x=q.x;
  tick(g,65,E);
  assert.ok(q.hp<100 && q.x>x);
  tick(g,1,R);
  assert.ok(p.helper && p.effects.summon===10*F.hz);
  const hp=q.hp, px=p.x;
  let shots=0, previous=0;
  while (p.effects.summon) {
    tick(g,1,LEFT|HEAVY);
    const event=g.events.findLast(e=>e.kind==="wind");
    if (event && event.id!==previous) { shots++; previous=event.id; }
    if (p.effects.summon) assert.ok(!p.attack && p.x===px);
    assert.ok(g.tick<1000);
  }
  assert.ok(!p.helper && shots>=5 && q.hp<hp);
  tick(g,1,LEFT); assert.ok(p.x<px);
});

test("Квон puddle damages periodically at ground level, expires and stops dealing damage",()=>{
  const g=match(5),q=g.players[1];
  tick(g,1,E);
  until(g,()=>q.hp<100);
  const hp=q.hp;
  tick(g,S.puddleEvery-1);
  assert.equal(q.hp,hp);
  tick(g); assert.ok(q.hp<hp);
  tick(g,D.puddle);
  assert.equal(g.shots.length,0);
  const final=q.hp;
  tick(g,90); assert.equal(q.hp,final);
});

test("Квон selects ten toasts from seeded state, scrambles every command and restores all",()=>{
  assert.ok(new Set(toasts).size>=10);
  const seen=new Set();
  for (let seed=0;seed<100;seed++) {
    const g=match(5,0,310,seed*9973);
    tick(g,1,R);
    seen.add(toasts[g.players[0].line]);
  }
  assert.equal(seen.size,toasts.length);
  const g=match(5), q=g.players[1];
  tick(g,1,R);
  tick(g,D.toast);
  assert.equal(q.effects.drunk,D.drunk);
  for (let i=0;i<14;i++) {
    const k=1<<i;
    assert.notEqual(F.remap(q,k),k);
    assert.equal(F.remap(q,F.remap(q,k)),k);
  }
  tick(g,D.drunk);
  for (let i=0;i<14;i++) assert.equal(F.remap(q,1<<i),1<<i);
});

test("paired hide and toast expirations are independent of player order",()=>{
  assert.equal(D.hide,D.toast);
  for (const [a,b] of [[11,5],[5,11]]) {
    const g=match(a,b);
    tick(g,1,R,R);
    tick(g,D.hide);
    const p=g.players.find(f=>f.id===11),q=g.players.find(f=>f.id===5);
    assert.equal(p.effects.drunk,D.drunk);
    assert.equal(q.effects.weak,D.weak);
  }
});

test("Квон requires full stamina, transforms only once per round and changes both multipliers",()=>{
  const g=match(5), [p,q]=g.players;
  p.hp=S.demonHP; p.energy=97;
  tick(g); assert.ok(!p.effects.demon);
  p.energy=100;
  tick(g);
  assert.equal(p.effects.demon,D.demon);
  assert.equal(F.special(p),"food");
  tick(g,10,HEAVY);
  close(q.hp,100-F.moves.body[4]*S.demonPower*F.balance.roster[5].power);
  tick(g,45);
  q.x=p.x+125;
  tick(g,10,0,HEAVY);
  close(p.hp,S.demonHP-F.moves.body[4]*1.2*S.resist);
  tick(g,45);
  tick(g,1,E);
  assert.equal(p.attack,"food");
  tick(g,D.demon+50);
  assert.ok(!p.effects.demon && p.demonUsed);
  assert.equal(F.special(p),"puddle");
  g.time=1; tick(g,130);
  assert.equal(g.players[0].demonUsed,false);
});

test("Козлов covers the entire chaos pool without immediate repeats, even on a double roll",()=>{
  const seen=new Set();
  assert.ok(chaos.length>=15);
  for(let seed=0;seed<150;seed++) {
    const g=match(4,0,245,seed*9973);
    const p=g.players[0];
    tick(g,1,E); tick(g,F.moves.toss[1]);
    const first=p.lastChaos;
    assert.ok(chaos[first]);
    seen.add(chaos[first].kind);
    if (chaos[first].mode==="morph") assert.ok(p.effects.chicken);
    else assert.ok(g.events.some(event=>event.kind===chaos[first].kind));
    tick(g,28);
    tick(g,1,R);
    const draws=g.events.filter(event=>event.tick===g.tick && chaos.some(s=>s.kind===event.kind));
    assert.equal(draws.length,2);
    assert.notEqual(draws[0].kind,chaos[first].kind);
    assert.notEqual(draws[0].kind,draws[1].kind);
    tick(g,380); checkState(g);
    assert.ok(!g.shots.length && !p.effects.chicken);
  }
  assert.equal(seen.size,chaos.length);
});

test("АК-47 fires six individual shots, duck and guard avoid damage",()=>{
  for(const key of [0,8,256]){
    const g=match(16,0,250),[p,q]=g.players;
    tick(g,1,E,key);
    assert.ok(p.energy<54);
    tick(g,40,0,key);
    assert.equal(g.events.filter(e=>e.kind==="tracer").length,6);
    tick(g,16,0,key);
    close(q.hp,q.maxHP-(key?0:6*F.moves.rifle[4]));
  }
});

test("Соколов chip barrage terminates, cannot stun-lock or fund its own meter",()=>{
  const g=match(16,0,300),[p,q]=g.players;
  const x=q.x;
  tick(g,1,R);
  let count=0;
  while (g.tick<310) {
    tick(g);
    assert.equal(q.stun,0);
    if (g.events.some(e=>e.tick===g.tick && e.kind==="chip")) count++;
  }
  assert.ok(count>=20 && p.meter<5);
  assert.ok(q.hp<100 && q.x>x && q.x-x<80);
  assert.ok(!p.effects.burst && g.shots.length===0);
});

test("all 676 pairs of simultaneous R commands stay deterministic after snapshot transfer",()=>{
  for(let i=0;i<F.names.length;i++) for(let j=0;j<F.names.length;j++) {
    const g=match(i,j,130,i*61+j);
    tick(g,1,R,R);
    // Two-person moves are exclusive. A competing non-cinematic super
    // takes priority and the skipped actor must keep the full meter.
    const film=id=>id>=24 || id===18 || id===6 || id===8;
    if (film(i) && film(j)) {
      assert.equal(g.used.filter(Boolean).length,1);
      assert.equal(g.players[1-g.scene.owner].meter,M.limit);
    } else {
      for (const [side,id] of [i,j].entries()) {
        const other=g.ids[1-side];
        const skipped=film(id) && other!==7;
        assert.equal(g.used[side],id!==7 && !skipped,"super priority in "+i+"/"+j);
        if (skipped) assert.equal(g.players[side].meter,M.limit);
      }
    }
    const copy=JSON.parse(JSON.stringify(g));
    const duration=g.scene?.duration||0;
    for(let n=0;n<Math.max(duration,280);n++) {
      const buttons=[n===75?E:0,n===117?HEAVY:0];
      F.step(g,buttons);
      F.step(copy,buttons);
      if (n%20===0) checkState(g);
    }
    assert.equal(JSON.stringify(g),JSON.stringify(copy),"snapshot drift in "+i+"/"+j);
    assert.ok(!g.scene);
  }
});

test("Sokolov, Moiseev and Kuzin occupy separate slots, each entrance runs before round one",()=>{
  assert.deepEqual(F.names.slice(16),["СОКОЛОВ","МОИСЕЕВ","КУЗИН","ЛАВРУХИН","ДРОНОВ","АРТЁМОВ","ЛОБАЦЕВИЧ","ОВСЕЕВИЧ","МАЛКОВ","СИГИДА"]);
  assert.equal(F.create(16,17).intro,155+F.balance.opening([16,17]));
  const g=F.create(17,18,5);
  assert.equal(g.intro,155+F.balance.opening(g.ids));
  tick(g,g.intro);assert.equal(g.time,S.round);
  g.time=1;tick(g,117);
  assert.equal(g.intro,155);
});

test("Tea restores up to twelve, capped at full HP, with no stacking",()=>{
  for(const hp of [51,96]){
    const g=match(17),p=g.players[0]; p.hp=hp;
    tick(g,27,E);assert.equal(p.hp,hp);
    tick(g,36);assert.equal(p.hp,hp+1);
    tick(g,396,E);assert.equal(p.hp,Math.min(p.maxHP,hp+12));assert.ok(p.cooldown>0);
  }
});

test("Prayer respects the main meter and SMS, censer adds five only on clean contact",()=>{
  const g=match(17),[p,q]=g.players;
  p.meter=0;tick(g,1,R);assert.equal(p.prayer,0);
  tick(g);p.meter=100;
  tick(g,71,R);assert.equal(q.hp,100);
  tick(g);assert.equal(q.hp,88);assert.ok(p.censer);
  tick(g,144);assert.equal(p.judgment,1);tick(g);assert.equal(p.judgment,0);
  p.x=q.x-100; tick(g,20,LIGHT,BLOCK);assert.equal(q.hp,88);
  tick(g,8);p.x=q.x-100;tick(g,20,LIGHT);assert.equal(q.hp,88-5-2*F.balance.roster[17].power);
  g.time=1;tick(g,130);assert.equal(g.players[0].censer,false);
  for(const side of [0,1]){
    const game=side?match(11,17):match(17,11);
    const keys=[0,0];keys[side]=R;tick(game,71,...keys);
    keys.reverse();tick(game,1,...keys);
    assert.equal(game.players[1-side].hp,game.players[1-side].maxHP);
    assert.equal(game.players[1-side].bolt,0);
  }
});

test("Kuzin spray hits for 20 and five ticks of two, block and range protect",()=>{
  for(const [distance,block] of [[250,0],[250,BLOCK],[350,0]]){
    const g=match(18,0,distance),[p,q]=g.players;
    tick(g,11,E,block);const hit=!block&&distance<=310;
    assert.equal(q.hp,hit?80:100);
    for(let n=1;n<=5;n++){tick(g,72);assert.equal(q.hp,hit?80-2*n:100);}
    assert.equal(q.poison,0);assert.ok(p.cooldown>0);
  }
});

test("Passive perfumes use the match seed and expire after five seconds",()=>{
  const seen=new Set();
  for(let seed=0;seed<40;seed++){
    const g=match(18,0,110,seed*739),[p,q]=g.players;
    p.energy=42;p.hp=60;p.fragrance=719;tick(g);
    const copy=match(18,0,110,seed*739);copy.players[0].fragrance=719;tick(copy);
    assert.equal(p.scent,copy.players[0].scent);
    assert.equal(p.buff,F.scents[p.scent].key);
    if(seen.has(p.buff))continue;
    seen.add(p.buff);
    if(p.buff==="speed"){const x=p.x;tick(g,1,RIGHT);assert.ok(p.x-x>6);}
    if(p.buff==="energy"){tick(g,3,513);tick(g,1,E);assert.equal(p.energy,100);}
    if(["power","vampire"].includes(p.buff)){
      tick(g,6,LIGHT);close(q.hp,q.maxHP-(p.buff==="power"?4:2)*F.balance.roster[18].power);
      close(p.hp,p.buff==="vampire"?60+F.balance.roster[18].power:60);
    }
    tick(g,360-g.tick);assert.ok(p.buff);tick(g);assert.equal(p.buff,"");
  }
  assert.equal(seen.size,5);
});

test("Лаврухин stands still, shields the wind-up, then drinks until interrupted",()=>{
  const g=match(19),[p]=g.players;
  p.energy=10;p.meter=0;
  tick(g,1,E,LIGHT);
  tick(g,F.hz-1,RIGHT);
  assert.equal(p.energy,10);
  assert.equal(p.x,240);
  assert.equal(p.hp,p.maxHP);
  tick(g,F.hz);
  assert.ok(Math.abs(p.energy-40)<.01 && p.meter>=20 && p.meter<21);
  tick(g,8,0,LIGHT);
  assert.equal(p.attack,"");
  assert.ok(p.hp<p.maxHP);
});
test("Лаврухин rolls through guard then splits into six kickable attackers",()=>{
  const g=match(19),[p,q]=g.players;
  tick(g,1,R|RIGHT,BLOCK);
  tick(g,12,RIGHT,BLOCK);
  assert.ok(p.x>q.x && q.stun===F.hz/2 && !q.guard);
  assert.equal(q.hp,100-S.rollDamage);
  tick(g,5*F.hz-13);
  assert.equal(p.roll,1);
  tick(g);
  assert.equal(p.minis.length,6);
  tick(g,80);
  assert.ok(q.hp<100-S.rollDamage && p.minis.some(v=>v.x>q.x) && p.minis.some(v=>v.x<q.x));
  tick(g,20,0,LIGHT);
  assert.equal(p.hp,p.maxHP);
  tick(g,12,0,64);
  assert.ok(p.hp<p.maxHP && p.minis.some(v=>v.down));
  tick(g,p.swarm);
  assert.ok(!p.minis && !p.roll);
});

test("Check Engine allows only retreat, follows side switches and recharges in four seconds",()=>{
  const g=match(20,0,320),[p,q]=g.players;
  tick(g,1,E);
  const x=q.x;
  tick(g,20,0,LEFT|JUMP|8|LIGHT|BLOCK|R|E);
  assert.equal(q.x,x);
  assert.ok(!q.attack && !q.guard && !q.duck && !q.y && !g.used[1]);
  tick(g,1,0,RIGHT);
  assert.ok(q.x>x);
  p.x=800;
  tick(g,1,0,LEFT);
  assert.equal(q.x,x);
  tick(g,2*F.hz-23);
  assert.equal(q.effects.check,1);
  tick(g,1,0,LIGHT);
  assert.ok(!q.effects.check && q.attack==="jab");
  tick(g,2*F.hz-1);
  assert.equal(p.cooldown,1);
  tick(g,1,E);
  assert.equal(q.effects.check,2*F.hz);
});

test("Dronov grows birches after two quiet seconds, movement and hits reset recovery",()=>{
  const g=match(20),[p]=g.players;
  p.hp=70;
  tick(g,2*F.hz);
  assert.equal(p.hp,70);
  tick(g,F.hz);
  assert.ok(p.grove && Math.abs(p.hp-73)<.001);
  tick(g,1,LEFT);
  assert.ok(!p.grove);
  tick(g,2*F.hz+2);
  tick(g,6,0,LIGHT);
  assert.ok(!p.grove && p.stun);
});

test("Glider moves vertically and fires bursts and rockets for ten seconds",()=>{
  const g=match(20,0,420),[p,q]=g.players;
  tick(g,1,R);
  tick(g,25,RIGHT|JUMP);
  assert.ok(p.y>100 && p.x>240 && g.shots.some(s=>s.kind==="tracer"));
  tick(g,40);
  assert.ok(g.shots.some(s=>s.kind==="rocket"));
  tick(g,10*F.hz-66);
  assert.equal(p.effects.flight,1);
  tick(g);
  assert.ok(!p.effects.flight && q.hp<60);
});

test("Sokolov keeps chips above 30 HP and captures at 30 through a competing ultimate",()=>{
  const normal=match(16);
  normal.players[1].hp=31;
  tick(normal,1,R);
  assert.ok(normal.players[0].effects.burst && !normal.scene);
  const g=match(20,16,500);
  g.players[0].hp=30;
  tick(g,1,R,R);
  assert.equal(g.scene.kind,"trunk");
  tick(g,D.trunk,BLOCK|JUMP|R);
  assert.ok(g.departed && g.end && g.winner===1 && g.players[0].hp===0);
});

test("Макаров loses five percent only for a quick repeated strike",()=>{
  function pair(id,second,delay){
    const g=match(id),[p,q]=g.players;
    tick(g,1,LIGHT);tick(g,delay);
    const before=q.hp;
    assert.equal(before,98);
    p.x=240;q.x=365;
    tick(g,12,second);
    return before-q.hp;
  }
  assert.ok(Math.abs(pair(6,LIGHT,25)-1.9)<1e-6);
  assert.equal(pair(6,LIGHT,75),2);
  assert.equal(pair(6,HEAVY,25),pair(1,HEAVY,25));
  assert.equal(pair(1,LIGHT,25),2);
});

test("Воротынск без ручных ударов снимает 20 HP, добивание строго ниже 30, урон переходит между раундами",()=>{
  for(const hp of [50,49]){
    const g=match(18,0),[p,q]=g.players;
    q.hp=hp;
    tick(g,1,R,BLOCK);
    tick(g,7*F.hz,0,LIGHT|JUMP);
    assert.equal(q.hp,hp-20);
    assert.equal(p.dealt,20);
    if(hp===50){assert.equal(g.scene,null);continue;}
    assert.ok(g.scene.finish);
    tick(g,58);
    assert.ok(g.ash);
    assert.equal(q.hp,0);
    tick(g,g.end);
    assert.equal(g.players[0].dealt,hp);
    assert.equal(g.ash,null);
  }
});

test("Check Engine requires 60 stamina, slower regeneration for Dronov",()=>{
  const g=match(20,0),[p,q]=g.players;
  p.energy=59;tick(g,1,E);assert.ok(!q.effects.check);
  tick(g,5);tick(g,1,E);
  assert.ok(q.effects.check && p.energy<2);
  q.energy=p.energy;tick(g,24);assert.ok(p.energy<q.energy);
});

test("Office supers and special effects use the same 72 Hz timeline on both seats",()=>{
  const tv=match(0,25);
  tick(tv,1,0,R);
  tick(tv,10,0,16);
  tick(tv,1,0,16|32|64);
  assert.equal(tv.players[0].hp,94);
  tick(tv,204);
  assert.equal(tv.scene.kind,"tv");
  tick(tv);
  assert.equal(tv.scene,null);
  const nose=match(24);
  tick(nose,1,R);tick(nose,3*F.hz,0,LIGHT);
  assert.equal(nose.players[1].hp,60);
  assert.equal(nose.players[1].effects.snot,3*F.hz);
  const milk=match(21);
  tick(milk,1,R);tick(milk,380);
  assert.equal(milk.players[1].hp,85);
  const delivery=match(23);
  delivery.players[0].hp=60;tick(delivery,1,E);tick(delivery,77);
  assert.deepEqual(delivery.players.map(p=>p.hp),[69,91]);
  const bass=match(22);
  tick(bass,1,E);tick(bass,15);
  assert.equal(bass.players[1].energy,50);
  assert.ok(bass.events.some(e=>e.kind==="quake"&&F.balance.words[e.word]));
  const roar=match(15);tick(roar,1,R);assert.equal(roar.players[1].energy,0);
});
test("Notebook rejects the fourth identical attack and expires",()=>{
  const g=match(1,0,500);
  tick(g,1,R);
  for(let j=0;j<3;j++){tick(g,1,0,LIGHT);tick(g,34);}
  const q=g.players[1];
  assert.equal(q.banned,"jab");
  tick(g,1,0,LIGHT);assert.equal(q.attack,"");
  tick(g,4*F.hz);tick(g,1,0,LIGHT);assert.equal(q.attack,"jab");
});

test("Воротынск — удар сверху, дистанция, управление с двух сторон и предел 26 HP",()=>{
  for(const seat of [0,1]){
    const g=seat?match(0,18):match(18,0),p=g.players[seat],q=g.players[1-seat];
    const play=(n,k=0)=>seat?tick(g,n,LIGHT|RIGHT,k):tick(g,n,k,LIGHT|RIGHT);
    play(1,R);
    const x=p.x,y=q.x;
    play(S.stormImpact-1);assert.equal(p.dealt,0);
    play(1);assert.equal(p.dealt,6);
    play(2*F.hz-S.stormImpact+1,HEAVY);
    play(37);assert.equal(g.scene.bonus,0);
    play(30,seat?LEFT:RIGHT);assert.ok(Math.abs(p.x-y)<Math.abs(x-y));
    play(1,HEAVY);play(36);assert.equal(g.scene.bonus,2);
    play(1,LIGHT);play(24);assert.equal(g.scene.bonus,3);
    while(g.scene)play(1,g.tick%2?64:0);
    assert.equal(q.x,y);assert.equal(p.dealt,26);assert.equal(q.hp,q.maxHP-26);
  }
});
