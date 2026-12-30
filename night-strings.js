// Shared by the browser and the authoritative server. Each edge earns one strike.
// The first two lights and LLH double as the existing manual launch route.
const NightStrings=(()=>{
  const paths=["LLLL","HHHH","LLHH","LLLLHH"];
  const strikes={j:"jab",b:"body",k:"kick",l:"low",s:"sweep",u:"upper"};
  // LLL, LLLL, LLLLH, LLLLHH | HH, HHH, HHHH | LLHH
  // Keep the opponent grounded until a terminal beat.
  const roster=[
    ["jbbu","jbk","u","Двойной кросс","Таран VOYAH","Взлёт дрона","Бокс в шесть тактов"],
    ["blku","kbu","k","Сдвиг времени","Часовая стрелка","Маятник","Лишняя секунда"],
    ["ljbs","jku","s","Ус за ус","Крюк Липтона","Подсечка усами","До последней капли"],
    ["jbku","bbk","u","След волка","Стальной натиск","Волчий клык","Охота в полнолуние"],
    ["klbk","lks","u","Пара шестёрок","Ва-банк","Монетка вверх","Счастливый бросок"],
    ["bklu","kbu","s","Красный пояс","Восходящая волна","Отлив","Шесть волн"],
    ["lkks","klu","k","Жинга","Мельница","Мартелу","Финал роды"],
    ["jbbk","bju","k","Четыре оплеухи","Последняя капля","С горячей руки","Терпение лопнуло"],
    ["lbks","kbk","s","Шпоры","Галоп","Петля лассо","Щелчок кнута"],
    ["blbu","lbu","s","Иней","Ледокол","Гололёд","Полярная ночь"],
    ["bjkk","bbu","k","Раскат смеха","Тяжёлый воздух","Порыв ветра","Девятый вал"],
    ["jlks","jks","u","Четыре СМС","Складной экран","Без звука","Пакет сообщений"],
    ["llku","lku","s","Малый разряд","Пробой","Короткое замыкание","Цепная реакция"],
    ["kjbu","kbs","k","Выпад","Крест клинка","Рубящий шаг","Рыцарский салют"],
    ["bbks","blk","u","Первый взнос","Золотой фонд","Рост ставки","Досрочное погашение"],
    ["jkbu","jbu","s","Эхо","Верхняя нота","Пропавший такт","На одном дыхании"],
    ["ljkk","bjk","u","Пинг","Перехват","На орбиту","Спутниковая связь"],
    ["bkbs","blu","k","Чайный звон","Громовой раскат","Кадило","Шесть ударов колокола"],
    ["kjks","jbs","k","Верхние ноты","Шлейф","Роза ветров","Последняя нота"],
    ["bbks","blk","u","Разгон","Энергетик","Волчок","Шесть Вовчиков"],
    ["jbku","bbk","u","Берёзовый хлыст","Лопасти","Взлёт","Высший пилотаж"],
    ["bbku","bks","u","Разбег","Лоб в лоб","Бычий рог","На таран"],
    ["lbku","bbu","s","Окрик","Низкая нота","Резонанс","Девятый балл"],
    ["jbks","jku","k","Без слов","Тихий час","Самовывоз","Заказ доставлен"],
    ["blks","klu","u","Выдох","Насморк","Апчхи","Во весь дух"],
    ["kjbs","lku","k","На канте","Переключение","Прямой эфир","Конец программы"]
  ];
  function next(id,path,simple=false){
    const [light,heavy,mix]=roster[id];
    const code=({L:"j",H:"b",LL:simple?"b":"j",LLH:"b",LLHH:mix,
      LLL:simple?"k":light[0],LLLL:light[1],LLLLH:light[2],LLLLHH:light[3],
      HH:heavy[0],HHH:heavy[1],HHHH:heavy[2]})[path];
    return strikes[code];
  }
  function button(cmd){
    const key=cmd&~3;
    return key===16?"L":key===32?"H":"";
  }
  function pending(p,cmd){
    const key=button(cmd);
    const beats=p.route||p.string;
    if(!key||!p.attack||!beats||p.stringId!==p.attackId||p.y||p.dy)return "";
    const path=beats+key;
    return next(p.id,path)?path:"";
  }
  function title(id,path){const n=paths.indexOf(path);return n<0?"":roster[id][3+n];}
  function notation(path){return path.replaceAll("L","←").replaceAll("H","↑");}
  // Total ground travel follows a short acceleration and braking curve. Never
  // pull an opponent into a strike or add momentum to an existing lunge.
  function step(p,start){
    if(p.age>=start||p.y||p.dy||p.advance||p.hit||p.stretch)return 0;
    const a=p.attack;
    if((p.id===3&&(a==="jab"||a==="body"))||(p.id===6&&a==="kick"))return 0;
    const linked=p.stringId===p.attackId&&p.route?.length>1;
    const stride=[1.04,1.1,.94,1.18,1.06,1.12,1.16,.94,1.09,1,.92,1.12,1.07,1.08,1.01,1,.98,.92,1.19,.98,1.07][p.id];
    const travel=Math.round(stride*(linked?({jab:44,low:43,kick:56,body:50,upper:43,sweep:46})[a]:
      ({jab:15,body:32,low:21,kick:38,upper:21,sweep:29})[a]));
    if(!travel)return 0;
    const ease=t=>t*t*(3-2*t);
    // Quantise cumulative distances so the last tick reaches an exact edge.
    const at=n=>Math.round(travel*ease(n/start)*256)/256;
    return at(p.age+1)-at(p.age);
  }
  return {paths,next,pending,button,title,notation,step};
})();
if(typeof module!=="undefined")module.exports=NightStrings;
