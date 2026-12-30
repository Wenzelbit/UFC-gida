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
      assert.equal(await page.locator("#grid button").count(), 19);
      return page;
    }
    const a=await player();
    await a.keyboard.press("t");
    assert.equal(await a.locator("#comboList tr").count(),4);
    // Real keyboard, real 72 Hz playbacks. Check what got rendered even if
    // the browser happens to skip the one-tick contact pose between polls.
    await a.evaluate(()=>{
      window.seenMoves=new Set();
      const original=NightArt.body;
      NightArt.body=(c,game,p,i)=>{
        const drawn=original(c,game,p,i);
        if(drawn&&i===0)seenMoves.add(NightArt.frameName(game,p,i));
        return drawn;
      };
      window.restoreBody=()=>{NightArt.body=original;};
    });
    for(const [j,expected] of ["body","land","rebound","body","low","upper","throw","grapple"].entries()){
      await a.keyboard.press("o");
      await a.waitForFunction(({j,expected})=>NightLab.presenting()&&g.events.some(e=>
        e.kind===expected||e.kind==="hit"&&e.attack===expected&&e.blocked===(j===4)),{j,expected});
      await a.waitForFunction(j=>g.tick===NightDrills.runs[j][1],j);
    }
    await a.evaluate(()=>{
      if(!NightArt.images.has("vault5")||!NightArt.images.has("recoil5")||
        !["vault5 / ","recoil5 / ","grip5 / ","tempo5 / "].every(prefix=>[...seenMoves].some(name=>name.startsWith(prefix))))
        throw Error("missing movement drawings");
      restoreBody();delete window.restoreBody;delete window.seenMoves;
    });
    for(const path of ["LLLL","HHHH","LLHH","LLLLHH"]){
      await a.keyboard.press("Digit8");
      await a.waitForFunction(path=>NightLab.presenting()&&g.events.some(e=>
        e.kind==="hit"&&e.string===path&&e.finish===NightStrings.title(5,path)),path);
    }
    for(const via of ["rush","vanish"]){
      await a.keyboard.press("Digit0");
      await a.waitForFunction(via=>NightLab.presenting()&&g.players[0].series?.route===via,via);
      await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="spike")&&g.players[0].displayCount===8);
    }
    await a.keyboard.press("Digit0");
    await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="groundSmash"));
    await a.keyboard.press("Digit0");
    await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="spike"));
    // The fifth example is the linked throw. Enter hands it to the player
    // and must leave the CPU and the demonstration disconnected.
    await a.keyboard.press("Digit0");
    await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="groundSmash")&&g.players[0].displayCount===6);
    await a.keyboard.press("Enter");
    await a.keyboard.press("Tab");
    await a.waitForFunction(()=>NightLab.practicing()&&g.tick>22&&NightArt.images.has("surge5"));
    assert.equal(await a.evaluate(()=>g.players[1].hp),100);
    await a.keyboard.press("q");
    await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="throw"));
    await a.keyboard.press("Enter");
    await a.waitForFunction(()=>NightLab.practicing()&&g.players[1].hp===100);
    await a.keyboard.press("Digit5");
    await a.waitForFunction(()=>!NightLab.practicing()&&NightLab.presenting());
    await a.keyboard.press("Digit0");
    await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="spike")&&g.players[0].displayCount===5);
    for(const kind of ["meteor","rush","vanish"]){
      await a.keyboard.press("Digit9");
      await a.waitForFunction(kind=>g.events.some(e=>e.kind==="hit"&&e.attack===kind),kind);
    }
    await a.keyboard.press("t");
    for(const id of [5,8,3,4,12,13,14]){
      await a.keyboard.press("Digit7");
      await a.waitForFunction(hero=>NightLab.presenting()&&g.ids[0]===hero&&
        ["morph","flare","soar","latch","tempo","stitch"].every(k=>NightArt.images.has(k+hero))&&g.tick>1,id);
      await a.keyboard.press("p");
      await a.evaluate(()=>{
        const state=JSON.stringify(g);
        render();
        if(state!==JSON.stringify(g))throw Error("Drawing altered a transformation");
      });
      if(id===5){
        await a.keyboard.press("Enter");
        await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="groundSmash"));
        await a.keyboard.press("Enter");
        await a.keyboard.press("Tab");
        await a.waitForFunction(()=>g.events.some(e=>e.kind==="hit"&&e.attack==="spike"));
        await a.keyboard.press("Tab");
      }
    }
    await a.keyboard.press("t");
    await a.waitForFunction(()=>g?.training&&!NightLab.presenting()&&g.ids[0]===5);
    await a.keyboard.press("p");
    await a.keyboard.press("m");
    await a.keyboard.press("BracketLeft");
    const tick=await a.evaluate(()=>g.tick);
    await a.keyboard.press("Period");
    await a.waitForFunction(t=>g.tick>t,tick);
    await a.evaluate(t=>{
      if(g.tick!==t+1||g.arena!==4)throw Error("Practice changed the match");
      render();reset();
    },tick);
    await a.evaluate(async()=>{
      if(pick!==5||opponent!==8||arena!==4)throw Error("Moon defaults");
      await NightArt.prepare([5,8],4);
      start(true);paused=true;
      for(const slot of [28,29,30,31,32,33,34]){
        const preview=NightReel.create(slot,8,4,5);
        for(let t=0;t<NightReel.duration(slot);t++){
          Fight.step(preview,NightReel.commands(preview,slot));
          const p=preview.players[0];
          if(!p.attack)continue;
          if(!/^(turn|brave|chain|burst|tempo)5 /.test(NightArt.frameName(preview,p,0)))throw Error("Fallback drawing "+slot+" / "+t);
        }
      }
      for(let t=0;t<152;t++){
        Fight.step(g,[0,t?0:4096]);
        const state=JSON.stringify(g);
        render();
        if(JSON.stringify(g)!==state)throw Error("Renderer modified the handshake");
      }
      if(g.scene||g.players[0].hp!==78)throw Error("Handshake failed");
      reset();pick=6;opponent=12;arena=6;update();
    });
    await a.keyboard.press("t");
    await a.waitForFunction(()=>g?.training && g.arena===6 && Fight.ready(g.players[0]));
    await a.keyboard.press("r");
    await a.waitForFunction(()=>g.scene?.kind==="dance");
    await a.locator("#home").click();
    await a.locator("#practice").click();
    await a.evaluate(()=>{
      if(!g.training || g.scene || g.players[1].hp!==100)throw Error("Practice reset");
      const poses=new Set(),[p,q]=g.players;
      Fight.step(g,[4096,0]);
      for(let t=0;t<Balance.duration.dance;t++){
        poses.add(Anime.choose(g,p,0));
        if(t%12===0)render();
        Fight.step(g,[0,0]);
      }
      if(poses.size!==16 || !p.spin || q.hp!==85)throw Error("Dance timing");
      render();
      for(const pair of [[6,12],[12,6]]){
        g=Fight.create(...pair,6);g.intro=0;
        g.players[0].x=423;g.players[1].x=537;
        const keys={0:40,10:4,20:16,27:64};
        for(let t=0;t<117;t++){
          Fight.step(g,[keys[t]||0,0]);
          if(t%4===0)render();
          if(t===43 && g.players[0].combo!==3)throw Error("Aerial route");
        }
        for(const [command,count] of [[1,8],[514,4]]){
          const frames=new Set();
          for(let t=0;t<45;t++){
            Fight.step(g,[command,0]);
            frames.add(Anime.choose(g,g.players[0],0));
          }
          if(frames.size!==count)throw Error("Walk/run phases "+frames.size);
        }
      }
      reset();
    });
    // Render the featured versus screen, both guard and hit outcomes, then
    // verify the new pose selection never mutates the authoritative snapshot.
    await a.evaluate(()=>{
      if(ctx.canvas.width!==1920 || ctx.canvas.height!==1080)throw Error("Render density");
      const original=enabled;
      enabled=false;
      for(const pair of [[6,12],[12,6]]) {
        g=Fight.create(...pair,5);g.intro=56;render();
        for(const [command,guard] of [[128,264],[40,0],[64,0],[16,16]]) {
          g=Fight.create(...pair,5);g.intro=0;
          g.players[0].x=419;g.players[1].x=535;
          for(let t=0;t<16 && !g.fx;t++)Fight.step(g,[t?0:command,guard]);
          const events=g.events.filter(e=>e.kind==="hit");
          if(!g.fx || g.fx.blocked!==(guard===264) || events.length!==(guard===16?2:1))
            throw Error("Unexpected contact "+command);
          if(events.some(e=>!Number.isFinite(e.contactX) || Math.abs(e.direction)!==1))
            throw Error("Missing impact position");
          const state=JSON.stringify(g);
          render();render();
          if(JSON.stringify(g)!==state)throw Error("Renderer changed gameplay");
        }
      }
      g=Fight.create(12,6,5);g.intro=0;g.players[0].meter=100;
      Fight.step(g,[4096,0]);render();
      if(Anime.choose(g,g.players[0],0)!==13)throw Error("Mini pose");
      Fight.step(g,[2048,0]);render();
      if(Anime.choose(g,g.players[0],0)!==14)throw Error("Mini special");
      enabled=original;reset();
    });
    for (const [width,height] of [[844,390],[390,844],[1920,1080],[1280,720]]) {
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
      await a.keyboard.down(duck);await a.keyboard.press(ult);await a.keyboard.up(duck);
    }
    await a.waitForFunction(()=>g.players[0].horse&&g.players[1].big);
    await a.evaluate(()=>{
      if (!actions.every(row=>row.every(img=>img.width>5&&img.height>5))) throw Error("Action crop");
      if (!sprites.every(row=>row.every(img=>img.width>5&&img.height>5))) throw Error("Sprite crop");
      for(let id=0;id<Fight.names.length;id++) {
        g=Fight.create(id,(id+1)%Fight.names.length);
        g.intro=0;
        g.players[0].x=330;g.players[1].x=460;
        g.players[0].meter=100;
        for(const attack of ["low","sweep"]){
          const p=g.players[0];p.attack=attack;p.age=Fight.moves[attack][1];render();p.attack="";p.age=0;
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
      await p.evaluate(()=>{arena=4;update()});
      await p.locator("nav button").nth(2).click();
      await p.locator("#start").click();
      await p.locator("#net-find").click();
    }
    await Promise.all([a,b].map(p=>p.waitForFunction(()=>online && g && !g.intro)));
    const seats=await Promise.all([a,b].map(p=>p.evaluate(()=>({seat,code,ids:g.ids,arena:g.arena}))));
    assert.ok(seats.every(s=>s.arena===4));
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
    console.log("19 fighters, 4 combo tapes, both eight-hit chases, mixed routes, interactive practice, ground finisher, paired throws, 3 shared moves, 7 transformations, 4 viewports, Moon handshake, arrows, F/Num8, both alt ultimates, quick match, synchronized hit and disconnect OK");
  } finally {
    await browser?.close();
    host.close();
    host.closeAllConnections();
    if (errors.length) console.error(errors.slice(0,10));
  }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
