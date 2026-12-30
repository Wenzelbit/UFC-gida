// Run against the assembled release, including the complete sprite sheets.
// Only this check uses Playwright. The game has no package dependencies.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { createServer } = require("./dist/server");
const { once } = require("node:events");

async function check() {
  const host = createServer().listen(0, "127.0.0.1");
  await once(host, "listening");
  const url = "http://127.0.0.1:" + host.address().port;
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:"chrome"}), headless:true});
    async function player() {
      const page = await browser.newPage({ viewport:{ width:1280, height:720 } });
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", m => { if (m.type()==="error") errors.push(m.text()); });
      page.on("response", r => { if (r.status()>=400) errors.push(r.status()+" "+r.url()); });
      await page.goto(url);
      await page.waitForSelector("#start:enabled");
      await page.evaluate(() => document.fonts.ready.then(() => true));
      assert.equal(await page.locator("#grid button").count(), 26);
      return page;
    }
    const a=await player();
    for (const [width,height] of [[844,390],[390,844],[1280,720]]) {
      await a.setViewportSize({width,height});
      const grid=await a.evaluate(()=>{
        const cells=[...document.querySelectorAll("#grid button")].map(b=>b.getBoundingClientRect());
        const stage=document.querySelector("#stage").getBoundingClientRect();
        const button=document.querySelector("#start").getBoundingClientRect();
        const footer=document.querySelector("footer").getBoundingClientRect();
        return {
          rows:new Set(cells.map(b=>Math.round(b.top))).size,
          fits:cells.every(r=>r.left>=stage.left-1 && r.right<=stage.right+1 && r.height>0) &&
            button.bottom<=footer.top+1
        };
      });
      assert.deepEqual(grid,{rows:4,fits:true},width+"x"+height+" roster "+JSON.stringify(grid));
    }
    await a.locator("nav button").nth(1).click();
    await a.locator("#grid [data-id='16']").click();
    await a.locator("#start").click();
    await a.waitForFunction(()=>g && !g.intro);
    for(const [code,attack] of [["ArrowLeft","jab"],["ArrowUp","body"],["ArrowRight","kick"],["ArrowDown","low"]]) {
      await a.keyboard.press(code);
      await a.waitForFunction(name=>g.players[0].attack===name,attack);
      await a.waitForFunction(()=>!g.players[0].attack);
    }
    // Check both physical bindings for the extra hold action, then the
    // alternate ultimate. Start far apart so no accidental hit interrupts it.
    for(const [side,key] of [[0,"f"],[1,"Numpad8"]]){
      await a.evaluate(side=>{
        g=Fight.create(11,11);g.intro=0;g.players[side].hp=50;
      },side);
      await a.keyboard.down(key);
      await a.waitForFunction(i=>g.players[i].smoking&&g.players[i].hp>50,side);
      await a.keyboard.up(key);
      await a.waitForFunction(i=>!g.players[i].smoking,side);
    }
    await a.evaluate(()=>{
      g=Fight.create(8,14);g.intro=0;
      g.players.forEach(p=>p.meter=100);
    });
    for(const [duck,ult] of [["s","r"],["k","Numpad9"]]){
      await a.keyboard.down(duck);await a.keyboard.down(ult);
      await a.waitForFunction(side=>g.used[side],duck==="s"?0:1);
      await a.keyboard.up(ult);await a.keyboard.up(duck);
    }
    await a.waitForFunction(()=>g.players[0].horse&&g.players[1].big);
    await a.evaluate(()=>{
      // Feed actual fight events through audio twice, as on repeated frames.
      const orig=HTMLMediaElement.prototype.play, wasEnabled=enabled;
      const played=[],speech=[];
      HTMLMediaElement.prototype.play=function(){played.push(this.src.split("/").pop());if(this.onended)speech.push(this);return Promise.resolve()};
      try {
        enabled=true;
        for(const id of Fight.names.keys()){
          FXAudio.reset();
          g=Fight.create(id,1);g.intro=0;
          g.players[0].meter=100;g.players[1].x=g.players[0].x+105;
          played.length=0;
          for(let t=0;t<(id===7||id===19?420:35);t++){
            Fight.step(g,[t===0&&id!==7?4096:0,0]);
            FXAudio.update();FXAudio.update();
          }
          if(id===20){
            if(!g.players[0].effects.flight || !g.events.some(e=>e.kind==="tracer"))throw Error("Flight failed");
            continue;
          }
          if(id>=21){
            if(!g.used[0])throw Error("Missing super "+id);
            if(id===22){
              g=Fight.create(id,0);g.intro=0;
              for(let t=0;t<24;t++){Fight.step(g,[t?0:2048,0]);FXAudio.update();}
              if(!played.some(file=>/^yur[0-9]+[.]wav$/.test(file)))throw Error("Missing bass");
            }
            continue;
          }
          const expected=id===19?"minis.wav":id===5?"toast"+g.players[0].line+".wav":id===15?"clip0.wav":"voice"+id+".wav";
          if(played.filter(name=>name===expected).length!==1 || FXAudio.effectLevel()>=1)
            throw Error("Fighter "+id+" audio: "+played);
        }
        FXAudio.reset();speech.length=0;
        g=Fight.create(5,15);g.intro=0;
        g.players.forEach(p=>p.meter=100);
        Fight.step(g,[4096,4096]);FXAudio.update();
        if(speech.length!==2)throw Error("Missing simultaneous lines");
        speech[0].onended();
        if(FXAudio.effectLevel()>=1)throw Error("Restored effects too soon");
        speech[1].onended();
        if(FXAudio.effectLevel()!==1)throw Error("Effects stayed quiet");
        enabled=false;
        FXAudio.reset();played.length=0;
        g=Fight.create(17,1);g.intro=0;g.players[0].meter=100;
        Fight.step(g,[4096,0]);FXAudio.update();
        if(played.length)throw Error("Muted speech");
      } finally {
        HTMLMediaElement.prototype.play=orig;enabled=wasEnabled;FXAudio.reset();
      }
      if (!actions.every(row=>row.every(img=>img.width>5&&img.height>5))) throw Error("Action crop");
      if (!sprites.every(row=>row.every(img=>img.width>5&&img.height>5))) throw Error("Sprite crop");
      for(let id=0;id<Fight.names.length;id++) {
        g=Fight.create(id,(id+1)%Fight.names.length);
        g.intro=0;
        g.players[0].x=330;g.players[1].x=460;
        g.players[0].meter=100;
        for(const attack of ["low","sweep"]){
          const p=g.players[0], draw=ctx.drawImage;
          const pose=id===5||id>=19?sprites[id][4]:id<16?actions[5][id]:actions[6][id-16];
          let height;
          ctx.drawImage=function(img,...args){
            if(img===pose)height=args.at(-1);
            return draw.call(this,img,...args);
          };
          p.attack=attack;p.age=Fight.moves[attack][1];
          try { render(); } finally { ctx.drawImage=draw; }
          if(height!==220)throw Error(id+" "+attack+" height "+height);
          p.attack="";p.age=0;
        }
        for(let t=0;t<270;t++){
          Fight.step(g,[t===0?2048:t===65?4096:0,0]);
          if(t%24===0) render();
        }
      }
      reset();
    });
    const b=await player();
    for (const p of [a,b]) {
      await p.locator("nav button").nth(2).click();
      await p.locator("#start").click();
      await p.locator("#net-find").click();
    }
    await Promise.all([a,b].map(p=>p.waitForFunction(()=>online && g && !g.intro)));
    const seats=await Promise.all([a,b].map(p=>p.evaluate(()=>({seat,code,ids:g.ids}))));
    assert.deepEqual(seats.map(s=>s.seat).sort(),[0,1]);
    assert.equal(seats[0].code,seats[1].code);
    assert.deepEqual(seats[0].ids,seats[1].ids);
    await a.keyboard.down("e");
    const target=seats[1].seat;
    await Promise.all([a,b].map(p=>p.waitForFunction(i=>g.players[i].hp<100,target)));
    await a.keyboard.up("e");
    const hp=await Promise.all([a,b].map(p=>p.evaluate(i=>g.players[i].hp,target)));
    assert.equal(hp[0],hp[1]);
    await a.locator("#home").click();
    await b.waitForFunction(()=>!g && document.querySelector("#popup").open);
    assert.deepEqual(errors,[]);
    console.log("26 fighters, 3 viewports, arrows, F/Num8, both alt ultimates, quick match, synchronized hit and disconnect OK");
  } finally {
    await browser?.close();
    host.close();
    host.closeAllConnections();
    if (errors.length) console.error(errors.slice(0,10));
  }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
