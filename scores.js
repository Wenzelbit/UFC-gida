// One writer per LAN server. Publish only complete snapshots, including on restart.
const fs=require("node:fs");
module.exports=function scores(file){
  const table=new Map(file && fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):[]);
  function row(nick){
    const key=nick.toLowerCase();
    if(!table.has(key))table.set(key,{nick,wins:0,cups:0,damage:0});
    return table.get(key);
  }
  function save(){
    if(!file)return;
    try{
      fs.writeFileSync(file+".tmp",JSON.stringify([...table]));
      fs.renameSync(file+".tmp",file);
    }catch(err){console.error("Ошибка записи рейтинга",err);}
  }
  return {
    list:()=>[...table.values()],
    champion(c){if(c?.nick){row(c.nick).cups++;save();}},
    match({game,clients}){
      clients.slice(0,2).forEach(({nick},i)=>{
        if(!nick)return;
        const r=row(nick);
        if(game.winner===i)r.wins++;
        r.damage=Math.round((r.damage+(game.players?.[i]?.dealt||0))*1000)/1000;
      });
      save();
    }
  };
};
