// The static page and the Node host must ship with the exact same simulation.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { clientFiles } = require("./server");
const out = path.join(__dirname, "dist");
const assets = new Set(clientFiles);
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
// Validate the flat, offline atlas before copying a single file.
const B=require("./balance");
const sheets=vm.runInNewContext(read("night-atlas.js")+";NightAtlas");
for(const [key,cells] of Object.entries(sheets)){
  const file="night-"+key+".png";
  checkAsset(file);
  const bytes=fs.readFileSync(path.join(__dirname,file));
  const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
  if(!cells.length || cells.some(([x,y,a,b])=>x<0||y<0||a<2||b<2||x+a>w||y+b>h))
    throw Error("Atlas bounds "+key);
}
for(const id of require("./night-reel").forms){
  for(const type of ["morph","flare","latch","soar","stitch"]){
    const key=type+id,frames=sheets[key];
    if(frames?.length!==16)throw Error("Incomplete transformation "+key);
    if(type==="morph")continue;
    const guide=require("./night-guides")[key];
    if(guide?.length!==16||frames.some((row,j)=>row.length!==6||
       !guide[j].every(Number.isFinite)||!row.slice(4).every(n=>Number.isInteger(n)&&n>=0&&n<=100)))
      throw Error("Missing anchors "+key);
  }
}
for(const id of B.names.keys())for(const kind of ["chain","burst","star","brave","turn","vault","recoil","grip","surge","tempo",...([3,4,5,8,10,12,13,14].includes(id)?["shift"]:[])]){
  const frames=sheets[kind+id];
  if(frames?.length!==16||frames.some(row=>row.length!==6||!row.slice(4).every(n=>Number.isInteger(n)&&n>=0&&n<=100)))
    throw Error("Incomplete combat drawings "+kind+id);
}
// Only jab has a guarded self-edge. Fight consumes that privilege on the second jab.
const next=new Map();
for(const routes of [B.links.clean,B.links.block])for(const [name,route] of Object.entries(routes)){
  const action=B.motion(name);
  const children=next.get(name)||new Set();next.set(name,children);
  for(const [to,[from,last,travel]] of Object.entries(route)){
    if(to!=="special")B.motion(to);
    if(!Number.isInteger(from)||!Number.isInteger(last)||from<1||last<from||last+action.start>=action.end)
      throw Error("Bad cancel "+name+" "+to);
    if(travel&&(!travel.length||travel.some(d=>!Number.isFinite(d)||d<0)))throw Error("Bad travel "+name);
    if(to!=="special" && (to!==name || name!=="jab"))children.add(to);
  }
}
function visit(id,stack){
  if(stack.includes(id))throw Error("Cancel cycle "+stack.concat(id).join(" -> "));
  for(const child of next.get(id)||[])visit(child,stack.concat(id));
}
for(const id of next.keys())visit(id,[]);
for(const [name,entry] of Object.entries(B.moves)){
  const m=B.motion(name);
  if(m.damage<0||m.start<0||m.end<0||m.end&&m.start>=m.end||
     m.end&&m.reach&&m.damage&&m.last>=m.end)throw Error("Bad phase "+name);
}
for(const [price,cooldown] of Object.values(B.costs))if(price<0||cooldown<0)throw Error("Negative E cost");
for(const spec of Object.values(B.links))if(spec.cost<0)throw Error("Negative action cost");
for(let id=0;id<B.names.length;id++){
  const legacy=[5,8].includes(id)?["rise","flight","react","legs","ready"]:["arc"];
  for(const type of [...legacy,"pulse","clinch","drive","hero"]){
    if(sheets[type+id]?.length!==16)throw Error("Missing poses "+type+id);
  }
}
for(const key of ["saddle8","hinge11","tiny12","palm7","swing6","robe5",
  "visitor10","wild3","plume4","cannon13","titan14","reel5","pocket12","mount8"])
  if(sheets[key]?.length!==16)throw Error("Incomplete alternate poses "+key);
for(const [id] of require("./night-cinema").films.entries()){
  checkAsset("night-cinema"+id+".png");
  if(!require("./night-guides").cinema.includes(id))throw Error("Missing portrait registration "+id);
}
for(let n=0;n<7;n++){
  checkAsset("night-place"+n+".png");
  checkAsset("night-cut"+n+".png");
}
for(let n=0;n<5;n++)checkAsset("night-focus"+n+".png");
for(let n=0;n<10;n++)checkAsset("toast"+n+".wav");
for(const spec of [B.links.tag.price,B.links.tag.assist,B.links.push.cost,B.links.burst.cost])
  if(!Number.isFinite(spec)||spec<0)throw Error("Invalid cost");
function checkAsset(file) {
  if (!assets.has(file)) throw Error("Not served by the host: " + file);
  if (!fs.statSync(path.join(__dirname, file)).size) throw Error("Empty asset: " + file);
}

for (const name of assets) checkAsset(name);
const scripts = [];
for (const [, file] of read("index.html").matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (file.startsWith("data:")) continue;
  checkAsset(file);
  if (file.endsWith(".js")) scripts.push(file);
  if (file.endsWith(".css"))
    for (const [, url] of read(file).matchAll(/url\(["']?([^"')]+)["']?\)/g)) checkAsset(url);
}
for (const name of ["laugh.mp3","burp.mp3","lipton.mp3","shout.wav"]) checkAsset(name);
for (let i=0;i<10;i++) checkAsset("clip"+i+".wav");
// Catch syntax errors and duplicate global bindings in classic browser scripts.
new vm.Script(scripts.map(read).join("\n;\n"), { filename:"UFC-GIDA" });
fs.mkdirSync(out, { recursive:true });
for (const file of [...assets, "server.js", "tournament.js", "start.bat", "OFL.txt", "MULTIPLAYER.md"])
  fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
console.log("UFC GIDA · " + assets.size + " assets · node dist/server.js");
