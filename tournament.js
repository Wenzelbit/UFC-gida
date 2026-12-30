// A tournament owns one persistent connection per person. Each live pair
// owns an ordinary authoritative fight, its own inputs and its own watchers.
const {randomInt}=require("node:crypto");

function draw(entrants,random=randomInt){
  const pool=entrants.slice();
  if(pool.length<2||pool.length>16)throw Error("2–16 players required");
  for(let i=pool.length-1;i>0;i--){
    const j=random(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  const size=2**Math.ceil(Math.log2(pool.length));
  const rounds=[];
  for(let count=size/2;count>=1;count/=2){
    const round=rounds.length;
    rounds.push(Array.from({length:count},(_,index)=>({
      key:round+"-"+index,round,index,goal:count===1?3:2,players:[null,null],
      wins:[0,0],state:"waiting",winner:null
    })));
  }
  // Deal one player to every pair before filling second seats. Spread
  // free passes across opposite halves, never advance an empty pair.
  const order=size===16?[0,4,2,6,1,5,3,7]:size===8?[0,2,1,3]:[0,1];
  for(const m of rounds[0])m.players[0]=pool.pop();
  for(let n=0;pool.length;n++)rounds[0][order[n]].players[1]=pool.pop();
  return rounds;
}

function tournament(room,{send,start,interval,award}){
  let serial=0,rounds=[],games=[],champion=null,finished=false;
  const entrants=new Map(),live=new Map();
  const waiting=()=>!rounds.length;
  const owner=()=>room.clients.find(c=>entrants.has(c.number));
  const descriptor=()=>({
    cup:true,players:entrants.size,maxPlayers:room.size,
    spectators:room.clients.filter(c=>!c.number).length,
    status:waiting()?"waiting":finished?"finished":"playing"
  });
  function view(c){
    return {cup:{code:room.code,...descriptor(),arena:room.arena,you:c.number,host:c===owner(),champion,
      roster:[...entrants.values()].map(({number,nick,id,left})=>({number,nick,id,left})),
      games,watch:c.bout?.match.key,serial:c.bout?.serial,seat:c.seat}};
  }
  function report(){
    for(const c of room.clients)send(c,view(c));
  }
  function enter(c){
    c.seat=2;c.room=room;c.number=0;
    room.clients.push(c);
    if(waiting()){
      c.number=++serial;
      entrants.set(c.number,{number:c.number,nick:c.nick,id:c.id,left:false});
      room.last=performance.now();
    }
    send(c,{token:c.token,code:room.code,name:room.name,seat:2});
    if(waiting()&&entrants.size===room.size)command(owner(),"draw");
    else report();
  }
  function detach(c){
    if(c.bout)c.bout.clients=c.bout.clients.filter(p=>p!==c);
    c.bout=null;c.seat=2;
  }
  function clear(m){
    const bout=live.get(m.key);
    if(!bout)return;
    for(const c of bout.clients)detach(c);
    live.delete(m.key);
  }
  function decide(m,winner,state){
    clear(m);
    m.state=state;m.winner=winner;
    delete m.at;
    const next=rounds[m.round+1];
    if(next)next[Math.floor(m.index/2)].players[m.index%2]=winner;
    else{finished=true;champion=winner;if(winner)award(entrants.get(winner));room.last=performance.now();}
  }
  function advance(now){
    for(const m of games){
      if(m.state!=="waiting"&&m.state!=="break"&&m.state!=="playing")continue;
      if(m.round&&rounds[m.round-1].slice(2*m.index,2*m.index+2).some(p=>!["won","bye","walkover"].includes(p.state)))continue;
      const active=m.players.filter(n=>n&&!entrants.get(n).left);
      if(active.length<2){
        decide(m,active[0]??null,m.players.includes(null)&&active.length?"bye":"walkover");
      }else if(m.state==="waiting"){
        m.state="break";m.at=now+interval;
      }
    }
  }
  function leave(c){
    detach(c);
    room.clients=room.clients.filter(x=>x!==c);
    if(c.number){
      if(waiting())entrants.delete(c.number);
      else{
        entrants.get(c.number).left=true;
        if(!finished)advance(performance.now());
      }
    }
    report();
  }
  function command(c,key){
    if(key==="draw"){
      if(!waiting()||owner()!==c||entrants.size<2)return false;
      rounds=draw([...entrants.keys()]);games=rounds.flat();
      advance(performance.now());report();return true;
    }
    if(c.seat!==2)return false;
    if(key==="grid"){detach(c);send(c,view(c));return true;}
    const bout=live.get(key);
    if(!bout || !bout.game)return false;
    detach(c);c.bout=bout;bout.clients.push(c);
    send(c,view(c));send(c,{game:bout.game});return true;
  }
  function launch(m){
    const clients=m.players.map(n=>room.clients.find(c=>c.number===n));
    const bout={match:m,clients,serial:++serial,code:room.code,arena:room.arena,keys:[0,0],taps:[0,0],ready:[false,false]};
    clients.forEach((c,i)=>{detach(c);c.bout=bout;c.seat=i;c.seq=0;});
    delete m.at;m.state="playing";live.set(m.key,bout);
    report();start(bout);
  }
  function tick(now,step){
    if(waiting()||finished)return;
    for(const m of games){
      if(m.state==="break"&&now>=m.at)launch(m);
      const b=live.get(m.key);
      if(!b)continue;
      step(b);
      if(!b.game.done)continue;
      const w=b.game.winner;
      if(w===0||w===1)m.wins[w]++;
      clear(m);
      if(m.wins[w]===m.goal)decide(m,m.players[w],"won");
      else{m.state="break";m.at=now+interval;}
      advance(now);report();
    }
  }
  return {descriptor,enter,leave,command,tick,waiting,get finished(){return finished}};
}
module.exports={draw,tournament};
