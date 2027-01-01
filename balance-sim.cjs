// Run in a separate Node process so the built-in bot uses a reproducible RNG.
const F=require("./fight"), n=F.names.length;
let seed;
Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const rows=F.names.map(()=>({wins:0,rounds:0,ult:0,diff:0}));
function duel(a,b,s,level){
  seed=s;
  const g=F.create(a,b,0,0,s), brains=[{},{}];
  g.intro=0;
  const mirror={players:[g.players[1],g.players[0]],shots:[]};
  for(let t=0;!g.end;t++){
    if(t>12000)throw Error('round stuck');
    mirror.scene=g.scene&&{kind:g.scene.kind,age:g.scene.age,owner:1-g.scene.owner};
    mirror.shots=g.shots.map(o=>({owner:1-o.owner,x:o.x,delay:o.delay,radius:o.radius}));
    F.step(g,[F.bot(mirror,brains[0],level),F.bot(g,brains[1],level)]);
  }
  const health=g.players.map(p=>(p.hp+p.horse)/(p.maxHP||100));
  for(let i=0;i<2;i++){
    const r=rows[g.ids[i]];
    r.rounds++;r.wins+=g.winner<0?.5:+(g.winner===i);
    r.ult+=+!!g.used[i];r.diff+=health[i]-health[1-i];
  }
}
for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let k=0;k<Number(process.argv[2]||1);k++){
  const s=7189*(1+a*n+b)+k, level=1+(k%2);
  duel(a,b,s,level);duel(b,a,s,level);
}
console.log("id name rounds win% margin% ult%");
rows.forEach((r,i)=>console.log(i,F.names[i],r.rounds,...[r.wins,r.diff,r.ult].map(x=>(100*x/r.rounds).toFixed(1))));
