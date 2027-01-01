// The static page and the Node host must ship with the exact same simulation.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { clientFiles } = require("./server");
const out = path.join(__dirname, "dist");
const assets = new Set(clientFiles);
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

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
for (const name of ["monster.wav","minis.wav","voyah.wav","voyah-back.wav","laugh.mp3","burp.mp3","lipton.mp3","shout.wav"]) checkAsset(name);
for (let i=0;i<10;i++) {
  checkAsset("clip"+i+".wav");
  checkAsset("toast"+i+".wav");
}
for (const id of [0,1,2,3,4,6,7,8,9,10,11,12,13,14,16,17,18]) checkAsset("voice"+id+".wav");
for(let id=0;id<=26;id++)if(id!==9&&id!==24)checkAsset("enter"+id+".wav");
// Catch syntax errors and duplicate global bindings in classic browser scripts.
new vm.Script(scripts.map(read).join("\n;\n"), { filename:"UFC-GIDA" });
fs.mkdirSync(out, { recursive:true });
for (const file of [...assets, "server.js", "tournament.js", "scores.js", "start.bat", "OFL.txt", "MULTIPLAYER.md"])
  fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
console.log("UFC GIDA · " + assets.size + " assets · node dist/server.js");
