const test=require("node:test");
const assert=require("node:assert/strict");
const Fight=require("./fight");
test("Phone host and guest replay the same 14-bit controls including short taps",()=>{
  for(const [a,b] of [[22,23],[24,25],[0,21]]){
    const host=Fight.create(a,b,6,0,0xfedcba98);
    const guest=Fight.create(a,b,6,0,(-19088744)>>>0);
    for(let n=0;n<1960;n++){
      const left=n===159?4096:n%85===0?2048:n%18===0?16:2;
      const right=n===600?4096:n%72===0?8192:n%39===0?128:1;
      const frame=left|(right<<14);
      Fight.step(host,[left,right]);Fight.step(guest,[frame&16383,frame>>>14]);
    }
    assert.deepEqual(host,guest);
  }
});
test("opening cues, smoke break and guest skip preserve the round clock",()=>{
  const B=Fight.balance;
  assert.equal(B.opening([11,0])-B.opening([3,0]),3*Fight.hz);
  for(let id=0;id<26;id++){
    const g=Fight.create(id,7),lines=[];
    const time=g.time;
    while(g.intro>B.stats.introTicks){
      Fight.step(g,[0,0]);
      for(const e of g.events)if(e.tick===g.tick&&e.kind==="lineIn")lines.push(e.line);
    }
    assert.deepEqual(lines,[...(id===7?[26]:[]),...([9,24].includes(id)?[]:[id]),26,7]);
    assert.equal(g.time,time);
  }
  const g=Fight.create(18,16);
  Fight.step(g,[0,8192]);
  assert.equal(g.intro,B.stats.introTicks);
});
