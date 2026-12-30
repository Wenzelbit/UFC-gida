// One SSE session per entrant survives every round. The bracket owns the
// participants; ordinary fight rooms only live for the duration of a bout.
const {randomInt}=require("node:crypto");
module.exports=function tournaments({send,rooms,roomFor,enter,delay,champion}){
  const cups=new Map();
  const waiting=()=>[...cups.values()].filter(t=>!t.rounds.length).map(t=>({
    code:t.code,size:t.size,arena:t.arena,count:t.players.length,host:t.players[0].nick
  }));
  function publish(t){
    const cup={
      code:t.code,size:t.size,arena:t.arena,
      players:t.players.map(c=>({name:c.nick,id:c.id,left:c.left})),
      rounds:t.rounds,champion:t.champion,
      countdown:t.next ? Math.max(0,Math.ceil((t.next-performance.now())/1000)):0
    };
    t.players.forEach((c,me)=>{
      if(!c.left && !c.room)send(c,{cup,me});
    });
  }
  function stage(t,indices){
    const pairs=[];
    for(let i=0;i<indices.length;i+=2)pairs.push({pair:indices.slice(i,i+2)});
    t.rounds.push(pairs);
    t.next=performance.now()+delay;
  }
  function register(c,params){
    const nick=(params.get("nick")||"").replace(/[\p{C}\s]+/gu," ").trim();
    if(!nick||nick.length>16)return "Укажите имя до 16 символов.";
    const code=params.get("code");
    let t=cups.get(code);
    if(!code){
      const size=Number(params.get("size"));
      if(![4,8,16].includes(size))return "Выберите 4, 8 или 16 мест.";
      if(cups.size>=32)return "Слишком много турниров.";
      let key;
      do key=String(randomInt(100000,1000000));while(cups.has(key));
      t={code:key,size,arena:c.arena,players:[],rounds:[]};
      cups.set(key,t);
    }
    if(!t||t.rounds.length)return "Регистрация закрыта или неверный код.";
    if(t.players.some(p=>p.nick.toLowerCase()===nick.toLowerCase()))return "Это имя уже занято.";
    c.nick=nick;c.cup=t;
    t.players.push(c);
    send(c,{token:c.token});
    if(t.players.length===t.size){
      const order=t.players.map((_,i)=>i);
      for(let i=order.length-1;i>0;i--){
        const j=randomInt(i+1);
        [order[i],order[j]]=[order[j],order[i]];
      }
      stage(t,order);
    }
    publish(t);
  }
  function advance(t){
    const round=t.rounds.at(-1);
    if(round.every(m=>m.finished)){
      const winners=round.map(m=>m.winner);
      if(winners.length===1){t.champion=winners[0];if(t.champion!=null)champion(t.players[t.champion]);}
      else stage(t,winners);
    }
    publish(t);
  }
  function finish(r,drop){
    if(!rooms.delete(r.code))return;
    const {cup:t,bout:m}=r;
    const winner=drop?1-drop.seat:r.game.winner;
    m.winner=m.pair[winner];
    m.score=r.game.wins;
    m.forfeit=!!drop;m.finished=true;
    for(const c of r.clients){c.room=null;c.seat=null;}
    advance(t);
  }
  function leave(c){
    const t=c.cup;
    c.left=true;
    if(!t.rounds.length)t.players.splice(t.players.indexOf(c),1);
    if(c.room)finish(c.room,c);
    else publish(t);
    if(t.players.every(p=>p.left))cups.delete(t.code);
  }
  function tick(now){
    for(const t of cups.values()){
      if(!t.next || now<t.next)continue;
      t.next=0;
      for(const m of t.rounds.at(-1)){
        const present=m.pair.filter(j=>j!=null&&!t.players[j].left);
        if(present.length<2){
          m.finished=m.forfeit=true;m.winner=present[0]??null;
          continue;
        }
        const [a,b]=present.map(j=>t.players[j]);
        const r=roomFor({arena:t.arena},"Турнир "+t.code,false);
        r.cup=t;r.bout=m;
        m.playing=true;
        a.seq=b.seq=0;
        enter(r,a);enter(r,b);
      }
      advance(t);
    }
  }
  return {register,leave,finish,tick,waiting};
};
