// The action clock owns the drawings. All poses can be reconstructed from a
// snapshot (including the first frame of a seek or a spectator joining).
const NightFlow=(()=>{
  const signature=typeof module!=="undefined"?require("./night-signature"):NightSignature;
  const B=typeof module!=="undefined"?require("./balance"):Balance;
  const {duration:D,stats:S,moves}=B;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  // Entry holds, then heights for the eight entry, four action and four
  // exit drawings. A permanent form has no expiry animation in live play.
  const shapes={
    3:[[2,3,2,2,3,3,3,4],[214,201,183,162,149,139,130,135,125,133,115,126,126,152,196,213]],
    4:[[2,2,3,3,3,3,4,3],[213,205,206,194,183,184,199,186,131,179,144,184,187,209,171,215]],
    5:[[3,3,3,3,4,3,3,3],[210,202,223,214,220,225,230,218,191,169,194,213,225,216,184,219]],
    8:[[2,3,2,3,3,3,3,4],[211,216,234,258,278,275,297,274,264,253,257,262,294,271,252,205]],
    12:[[2,2,2,2,2,3,3,3],[205,187,168,152,126,110,85,101,94,83,70,95,101,133,178,212]],
    13:[[1,1,1,2,2,2,3,4],[204,182,173,179,184,204,182,196,206,190,183,192,151,165,184,218]],
    14:[[2,2,2,3,3,3,4,3],[185,196,215,238,264,299,327,320,312,301,292,312,326,295,250,220]]
  };
  function phase(g,p,i){
    const id=p.id,e=p.effects;
    if(!shapes[id]||p.assistAge!==undefined||!p.hp||g.end||g.scene)return;
    const source={3:"quad",4:"chicken",5:"demon",13:"cow",14:"giant"}[id];
    let age,left;
    if(source){
      left=id===14?p.big:e[source];
      if(!left)return;
      age=D[source]-left;
    }else{
      if(!(id===8?p.horse:p.small))return;
      const event=g.events.findLast(e=>e.owner===i&&e.actor===id&&
        (id===8?e.kind==="ultimate"&&e.name==="Конь":e.kind==="mini"));
      age=event?g.tick-event.tick:Infinity;
      left=Infinity;
    }
    const [holds]=shapes[id];
    let end=0;
    for(let n=0;n<8;n++){
      end+=holds[n];
      if(age<end)return {id,n,age,left,progress:age/holds.reduce((a,b)=>a+b)};
    }
    if(left<=12)return {id,n:16-Math.ceil(left/3),age,left,progress:left/12,out:true};
    return {id,n:-1,age,left};
  }
  function change(g,p,i,images){
    const id=p.id,key="morph"+id;
    if(!shapes[id]||!images.has(key)||g.scene||g.end||p.assistAge!==undefined||!p.hp)return;
    const phaseNow=phase(g,p,i),a=p.attack;
    const cel=(n,pivot=.5,dx=0,lift=0)=>[key,n,shapes[id][1][n],pivot,lift,dx];
    if(!phaseNow){
      if(id===8&&!p.horse){
        const hit=g.events.findLast(e=>e.kind==="hit"&&e.target===i&&e.armor>0);
        const t=hit?g.tick-hit.tick:99;
        if(t<10&&!a&&!p.y&&!p.knocked)return cel(12+Math.min(3,Math.floor(t/2.5)));
      }
      return;
    }
    // Never draw a neutral transformation over a defensive or hit reaction.
    if(p.stun||p.guard||p.knocked||p.duck||p.spin||p.roll||p.chase||p.dashLeft||p.effects.toast)return;
    const {n,age}=phaseNow;
    if(n>=0&&(!a||id===4&&a==="toss")&&!p.y&&!p.walk){
      return cel(n,.5,0,id===12&&n>=3&&n<7?[4,13,9,0][n-3]:0);
    }
    if(id===13&&!p.milkMelee&&n===-1){
      const t=age%S.milkEvery;
      if(t>=5&&t<13)return cel(8+Math.floor((t-5)/2),.49,-Math.max(0,12-t));
    }
    if(id===12&&p.y&&!a){
      // Mini lasts for the whole round. Uncurl on takeoff without ever
      // showing the adult height or overriding an aerial attack.
      const k=p.dy>12?0:p.dy>6?1:p.dy>0?2:3;
      return [key,12+k,[87,92,98,101][k],.5,0,0];
    }
    if(p.y)return;
    if(id===8&&p.walk&&!a&&p.sprint){
      const n=[8,9,10,11][Math.floor((p.stride%144)/36)];
      return cel(n,.5,0,n===9?9:n===10?5:0);
    }
    if(id===12&&p.brake&&!a&&!p.walk)return cel(p.brake>=4?10:p.brake>=2?11:8);
    if(id===12&&p.walk&&p.sprint&&!a)return cel(8+Math.floor((p.runTravel%88)/22));
    if(!a||!moves[a]||![3,4,5,14].includes(id))return;
    if(!["body","kick","jab","dash"].includes(a))return;
    const dt=p.age-moves[a][1];
    if(a==="body"){
      if(dt<0&&dt>=-6)return cel(id===5&&dt>=-3?9:8,.52,-3);
      if(dt>=0&&dt<6)return cel(id===5?10:9,id===14?.64:id===4?.54:.48,4);
      if(dt>=6&&dt<9)return cel(id===5?11:10,id===14?.61:.51,3);
      if(dt>=9&&dt<13)return cel(11,.5,1);
      return;
    }
    if(dt<0&&dt>=-4)return cel(8,.52,-3);
    if(dt>=6&&dt<9)return cel(11,.48,2);
  }
  function bridge(g,p,i,images){
    if(g.scene||g.end||!p.hp||p.assistAge!==undefined||p.stun||p.guard||p.duck||p.spin||
       p.smoking||p.roll||p.chase||p.dashLeft||p.prayer||p.roar||p.stretch||p.horse||p.big||p.small)return;
    const e=p.effects;
    if(e.demon||e.chicken||e.quad||e.cow||e.toast||e.hide||e.burst||e.summon)return;
    const id=p.id,a=p.attack,t=p.age,low=id===3||id===6;
    if(!images.has("drive"+id)||!images.has("pulse"+id)||!images.has("clinch"+id))return;
    const weight=id===10?1.19:id===8?1.054:id===11?.97:id===12?.96:1;
    const pose=(name,n,h,x=0,lift=0,pivot=.5)=>[name+id,n,h*weight,pivot,lift,x];
    const drive=(...v)=>pose("drive",...v);
    if(!a){
      if(p.fly||p.airStage||p.rushed&&p.y||p.anger||signature.shot(g,i)?.age<35)return;
      if(p.y){
        if(p.dy>11&&p.y<65)return drive(9,low?190:222,3);
        if(p.dy< -9&&p.y<59)return drive(7,low?151:173,2);
        return;
      }
      // Plant, compress, then bring the weight back up from the landing.
      if(p.landing){
        const u=(7-p.landing)/6;
        if(u<.25)return drive(11,low?127:157,4);
        if(u<.59)return drive(14,low?138:161,2);
        return drive(15,(low?150:170)+ease((u-.59)/.41)*(low?22:34),1);
      }
      if(p.brake&&!p.walk){
        const u=(5-p.brake)/4;
        if(u<.4)return drive(4,low?137:165,5);
        if(u<.8)return drive(8,low?147:182,2);
        return drive(15,low?166:202);
      }
      if(p.sprint&&p.walk*p.dir>0&&p.runTravel>0&&p.runTravel<=16){
        return drive(p.runTravel<=8?8:4,low?153:p.runTravel<=8?193:174,-2);
      }
      return;
    }
    if(!moves[a])return;
    const dt=t-moves[a][1],left=moves[a][2]-t;
    if(p.y){
      if(id===5||id===8||!["airLight","airMedium","air","spike"].includes(a))return;
      if(dt< -2)return drive(7,low?151:178,0,4);
      if(dt< -1)return drive(9,low?179:205,3,5);
      if(dt>=6&&dt<9)return drive(6,low?146:161,5,4);
      if(dt>=9&&left>2)return drive(7,low?155:176,2,3);
      return;
    }
    if(a==="throw"){
      if(t<2)return drive(8,low?151:180,-3);
      if(dt>=2&&dt<4)return pose("clinch",9,low?148:183,7,0,.4);
      if(dt>=14&&dt<=16)return drive(11,low?123:152,6);
      if(left<=7&&left>3)return drive(left>5?14:15,low?155:left>5?167:195,2);
    }
    if(["meteor","overhead","relay"].includes(a)){
      if(dt>=-7&&dt< -4)return drive(9,249,3,16,.47);
      if(dt>=-4&&dt<0)return drive(9,250,6,18-dt*dt*.8,.45);
      if(dt>=6&&dt<11)return drive(11,165,9-(dt-6)*1.3,.5);
    }
  }
  return {phase,change,bridge,shapes,ease};
})();
if(typeof module!=="undefined")module.exports=NightFlow;
