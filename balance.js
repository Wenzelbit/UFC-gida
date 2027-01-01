// Physical quantities are in arena units and simulation ticks. Changing hz requires retiming poses.
const Balance = (() => {
  const hz = 72;
  const arenas = ["Крыша", "Снежный храм", "Ночной офис", "Дикий Запад",
    "НПО на Луне", "Винтажная терраса", "Театральная площадь", "Сквер в тумане",
    "Сцена под ракетой", "Шарик", "Неоновый квартал", "Осенний парк", "Завод", "Лесная чаща",
    "Серверная", "Зал кунг-фу", "Ночной клуб", "Парковка на закате", "Стройка", "Старый бар",
    "Школьный коридор", "Над городом", "Ферма", "Боксёрский зал", "Бюро", "Тропический пляж"];
  const kaluga=[8,9,4,5,6,7];
  const pools=[arenas.map((_,i)=>i).filter(i=>!kaluga.includes(i)),kaluga];
  const names = "ДЖЕКСОН БЕЛОНОЖКО БОГАТОВ ЧЕЧЁТКИН КОЗЛОВ КВОН МАКАРОВ МАКСИМОВ МОРОЗОВ МОСИН ПОДОСЁНОВ ПОЛЕХИНА СЁМИН ШЕСТИТКА ВАЛЬЯНИКОВ ИВАНЫЧ СОКОЛОВ МОИСЕЕВ КУЗИН ЛАВРУХИН ДРОНОВ АРТЁМОВ ЛОБАЦЕВИЧ ОВСЕЕВИЧ МАЛКОВ СИГИДА".split(" ");
  const skills = "drone stretch drain shock random puddle shock fire whip ice laugh fold shock fire egg teleport rifle tea perfume energy check ram quake delivery tickle board".split(" ");
  const titles = {
    ram:"Таран",quake:"Бас Юрца",delivery:"Яндекс Еда",tickle:"Щекотка Стефана",board:"Сап или сноуборд",
    check:"Check Engine",energy:"Энергетик",tea:"Чай",perfume:"Духи",
    drone:"Дрон", stretch:"Руки до обеда", drain:"Вампиризм", shock:"Ударная волна",
    random:"Абсолютный рандом", puddle:"Разлил", fire:"Огненный шар", whip:"Хлыст",
    ice:"Ледяная водка", laugh:"Смех", fold:"Samsung Galaxy Fold", egg:"Яйцо",
    teleport:"Телепорт", rifle:"АК-47", food:"Плевок едой", burp:"Отрыжка",
  };
  const ult = ["VOYAH", "Блокнот запретов", "ЛИПТОН!", "Квадробер", "Двойной рандом",
    "За здоровье!", "Танцевальный баттл", "Пассивная агрессия", "Неловкое рукопожатие",
    "Дезориентация", "Ромчик, разнеси их!", "Буду через 5 минут", "Мини", "Шесть струй",
    "Ипотека", "Крик", "Фишкомёт","Молитва","Воротынск","Вовчики","Дрон-глайдер","Молочная рука","Бита ярости","Многоточие","Великий вдох","Пульт управления"];
  const scents = [
    {name:"Том Форд Табак Ваниль",buff:"Терминатор • Сила ×2",key:"power"},
    {name:"Диор Саваж",buff:"Скорость ×1,6",key:"speed"},
    {name:"Жан Поль Готье Ле Маль",buff:"Бесконечная энергия",key:"energy"},
    {name:"Крид Авентус",buff:"Невидимость",key:"ghost"},
    {name:"Баккара Руж 540",buff:"Вампиризм 50%",key:"vampire"},
    { name: "Шумух", buff: "Невидимость", key: "ghost" },
    {
      name: "Клайв Кристиан № 1 Империал Маджести",
      buff: "Терминатор • Сила ×2",
      key: "power",
    },
    {
      name: "Ди-Кей-Эн-Уай Голден Делишес",
      buff: "Бесконечная энергия",
      key: "energy",
    },
    { name: "Шанель № 5 Гран Экстре", buff: "Скорость ×1,6", key: "speed" },
    {
      name: "Баккара Ле Ларм Сакре де Теб",
      buff: "Вампиризм 50%",
      key: "vampire",
    },
  ];
  const toasts = [
  "За пятницу! И за тех, кто до неё дожил!",
  "За деньги! И пусть их будет много!",
  "За то, чтобы дедлайны убегали первыми!",
  "За короткий день и длинный отпуск!",
  "За нас! Пусть премия будет больше ипотеки!",
  "За то, чтобы на Луне тоже был выходной!",
  "За друзей, которые всегда прикроют спину!",
  "За удачу! Она нам сегодня пригодится!",
  "За то, чтобы кофе был крепким, а начальство добрым!",
  "За победу! А кто проиграл, тот моет бокалы!",
];
  // pose, wind-up, duration, horizontal reach, damage, height
  const words=["Гром","Разлом","Удар","Обвал","Заряд","Раскат","Ураган","Буран","Смерч","Пожар","Взрыв","Шторм","Вулкан","Лавина","Цунами","Землетрясение","Тревога","Отбой","Пятница","Аврал","Дедлайн","Отчёт","Приказ","Премия","Отпуск","Обед","Кофе","Совещание","Бюджет","Табель","Заявка","Протокол","Договор","Согласовано","Подпись","Начальник","Перерыв","Подъём","Слушай","Сдавайся","Держись","Ложись","Хватит","Тишина","Порядок","Работаем","Поехали","Внимание","Мощь","Кошмар"];
  const moves = {
    ram:[1,5,42,126,15,133],quake:[1,15,45,0,8,110],delivery:[0,8,32,0,9,120],
    tickle:[0,7,29,0,1,120],board:[1,12,38,0,7,118],
    check:[0,0,20,0,0,0],energy:[0,hz,3*hz,0,0,0],tea:[0,26,48,0,0,0],perfume:[1,10,37,310,20,125],lightning:[0,0,0,960,12,150],
    jab:[1,4,16,167,2,171], body:[1,8,24,164,5,126], kick:[2,10,29,203,4,172],
    low:[4,7,24,172,3,52], sweep:[4,11,34,196,4,32], upper:[3,8,34,160,5,120],
    throw:[1,5,32,110,5,100], air:[9,4,24,189,4,66], fire:[1,12,38,0,4,116],
    rush:[9,8,41,134,3,68],vanish:[2,15,34,168,5,134],
    overhead:[1,19,40,161,5,124],grapple:[1,17,42,114,4,108],
    meteor:[2,14,46,191,12,97],parry:[0,0,24,0,0,0],focus:[0,0,1800,0,0,0],
    relay:[1,9,38,185,7,98],
    airLight:[1,4,17,154,3,108], airMedium:[3,5,21,172,4,91], spike:[9,6,24,189,6,66],
    stretch:[0,0,9,0,0,0], teleport:[0,0,12,0,0,0], whip:[1,9,28,450,5,112],
    shout:[0,0,0,960,10,130], car:[0,0,0,0,18,65], dash:[9,6,31,145,5,121],
    ice:[1,14,39,0,4,108], burp:[1,9,31,0,3,68], food:[1,8,24,0,4,145],
    puddle:[1,13,35,0,1.5,20], laugh:[1,13,49,360,6,128], fold:[1,18,44,350,7,110],
    rifle:[1,12,53,0,2.2,0], hook:[1,7,39,0,6,142], toss:[1,11,32,0,1,110],
  };
  // E cost, recovery. Default projectile specials use the same release as fire.
  const costs = {ram:[48,6*hz],quake:[45,6*hz],delivery:[48,8*hz],tickle:[34,5*hz],board:[36,3*hz],
    check:[60,4*hz],energy:[0,10*hz],tea:[40,10*hz],perfume:[40,12*hz],default:[40,144],stretch:[36,360],ice:[42,216],fold:[56,288],
    rifle:[48,350],random:[38,163],puddle:[38,216],burp:[32,170],laugh:[45,185]};
  // object id, display name, behavior, damage, speed, height, radius, preview, stun
  const chaos = [
    ["slipper","Тапок возмездия","straight",5,15,151,23,0,18],
    ["fridge","Осторожно, холодильник","drop",9,17,520,76,45,33],
    ["taxi","Ваше такси","drive",7,17,53,79,20,22],
    ["melon","Арбузный рикошет","bounce",6,9,85,32,0,14],
    ["goose","Злой гусь","chase",5,5,52,37,0,26],
    ["microwave","СВЧ на максимум","bomb",8,0,32,148,49,30],
    ["chair","Гонка на креслах","roll",6,5,66,42,0,14],
    ["piano","До-ре-ми","drop",10,24,540,95,58,40],
    ["keyboard","Ctrl + Alt + Удар","arc",6,10,118,35,0,24],
    ["chicken","Курица-гигант","morph",0,0,0,0,0,0],
    ["bag","Пакет нужен?","float",4,6,125,42,0,16],
    ["banana","Банановая кожура","trap",4,0,9,60,0,36],
    ["remote","Пульт-бумеранг","return",5,13,94,22,0,16],
    ["alarm","Ещё пять минут","pulse",4,0,75,231,20,39],
    ["duck","Утка-давилка","waddle",7,6,60,74,0,19],
  ].map(([kind,name,mode,damage,speed,height,radius,delay,stun]) =>
    ({kind,name,mode,damage,speed,height,radius,delay,stun}));
  const duration = {
    fatality:390,
    check:2*hz, flight:10*hz, trunk:4*hz,
    quad:8*hz, chicken:4*hz, demon:10*hz, hide:2*hz, drunk:6*hz, toast:2*hz,
    slow:3*hz, ice:58, confused:90, blink:6*hz, summon:10*hz, burst:180, cow:162,
    weak:5*hz, guardBreak:49, stretch:180, giant:720, handshake:144, dance:240,
    overtime:5*hz, puddle:5*hz, trap:4*hz, breakFree:34, smokeLock:90,
  };
  const meter = {start:12, passive:0.22/hz, hit:6, damage:0.9, combo:2, repeated:1,
    repeatLimit:3, limit:100, lock:5*hz, comboWindow:37, comboBonusLimit:4};
  // Tune one row per fighter. Multipliers affect movement, normal strikes,
  // natural stamina recovery and earned meter (not the initial charge).
  const profile=(role,hp,speed,power,regen,charge)=>({role,hp,speed,power,regen,charge});
  const roster=[
    //                  Роль        HP  шаг   удар  стам. ульта
    profile("Боксёр",       100,1,   1,   .88, .72), // Джексон
    profile("Контроль",     100,1,   1,   1,   1),   // Белоножко
    profile("Вампир",       102,1,   1.06,1.08,1.10),// Богатов
    profile("Спринтер",     94, 1.02,.96, .97, .87), // Чечёткин
    profile("Универсал",    100,1,   1,   1,   1),   // Козлов
    profile("Берсерк",      88, 1,   .95, .94, .88), // Квон
    profile("Спринтер",     90, 1.06,1,   1,   1),   // Макаров
    profile("Боец",         105,1,   1.04,1.06,1),   // Максимов
    profile("Всадник",      96, 1,   1,   1,   .98), // Морозов
    profile("Контроль",     104,1,   1.04,1.05,1.05),// Мосин
    profile("Тяжеловес",    116,.92, 1,   .95, 1.05),// Подосёнов
    profile("Регенерация",  88, 1,   1,   1,   .92), // Полехина
    profile("Ловкач",       103,1.04,1.04,1.05,1.05),// Сёмин
    profile("Дальнобой",    108,1,   1.06,1.08,1.1), // Шеститка
    profile("Тяжеловес",    112,.97, 1.08,.96, 1.1), // Вальяников
    profile("Контроль",     96, 1,   1,   .97, .95), // Иваныч
    profile("Спринтер",     100,1.06,1,   1,   1),   // Соколов
    profile("Регенерация",  98, 1,   1.07,1.12,1.14),// Моисеев
    profile("Специалист",   86, 1,   .9,  .88, .62), // Кузин
    profile("Танк",         120,.94, 1,   .94, 1),   // Лаврухин
    profile("Регенерация",  94, 1.04,1.04,.74, 1.05),// Дронов
    profile("Штурмовик",    92, 1,   .97, .96, .93), // Артёмов
    profile("Тяжеловес",    110,.98, 1.07,1,   1.12),// Лобацевич
    profile("Вампир",       98, 1,   1,   1,   1),   // Овсеевич
    profile("Специалист",   94, 1,   .97, .98, .86), // Малков
    profile("Контроль",     96, 1,   .98, 1,   .92)  // Сигида
  ];
  const guard = {base:7, perDamage:3.6, heavy:8, recoverAt:24, regen:0.35, run:1.2};
  // Side-view sprite is 648 × 258. Both legs use the right bumper as x.
  const car = Object.freeze({width:448,height:178,ground:470,tail:56,hood:108});
  const stats = {
    upperCooldown:Math.round(1.5*hz),stormBonus:6,stormImpact:108,
    left:66,right:894,chaseCost:18,sparkHP:30,rollTime:5*hz, swarmTime:10*hz, rollSpeed:10, rollDamage:12, miniDamage:0.65, miniExposure:.55,
    introTicks:155, fightTicks:35,
    cowHeight:190,
    // Teat tips on the trimmed 346 × 305 sprite, measured from bottom centre.
    udder:[[116,177],[120,162],[117,145],[111,128],[103,116],[94,112]],
    speed:4, sprint:7, gravity:0.78, jump:19.1, heavyJump:11.2,
    heavyPower:1.16, horseJump:9.6, spacing:91, crossHeight:156, reach:480,
    quadSpeed:1.62, quadJumpBonus:1, blinkSpeed:2.05, chickenSpeed:1.25,
    demonSpeed:1.3, demonSway:.36, giantReach:1.45, giantPower:2, buffPower:1.35,
    handReachBonus:{10:25,2:66,13:46,7:9}, comboFloor:.55, comboFalloff:.1,
    drainHeal:2, drainCap:20, heavyHit:6, smokeInterrupt:4, hookStun:42, pull:21,
    foldPush:98, foldTravel:20, foldSpeed:55, carStun:53,
    repeatGap:44,repeatCap:5,repeatRest:42,fatigueHits:7,fatigueSpeed:.8,
    makarovRepeat:0.95, maxChain:5, maxStun:86, round:60*hz, baseHP:100, maxEnergy:100,
    aggression:15*hz, m5Ticks:10*hz, m5Power:1.5, smokeHeal:4, smokeCap:30, smokeCost:18, absenceHeal:50,
    demonHP:30, demonPower:1.5, resist:0.5, mortgage:12, rate:100, payments:6, paymentEvery:hz,
    handshakeRange:180, handshakeDamage:22, danceDamage:15, blinkEvery:43,
    reverseMin:5*hz, reverseMax:10*hz, carCap:25, carSpeed:25, carBack:7,
    milkEvery:18, milkDamage:0.45,
    chipEvery:6, chipDamage:0.85, summonExposure:.45, windEvery:88, windDamage:4, puddleEvery:45,
    horseHP:20, biteRange:145, biteDamage:3, biteCooldown:2*hz,
    foldStun:hz, maxShots:90, miniSlow:0.55,
  };
  // Windows count moving ticks after a confirmed contact. Hit-stop costs none.
  const links={
    step:{double:11,cost:12,travel:[8,13,16,16,13,10,7,5],cancel:5,block:5},
    back:{cost:14,travel:[7,11,12,12,9,6,4,3,2,0],cancel:9,block:7},
    fly:{cost:16,travel:[15,17,18,16,13,10],height:48,cancel:4,limit:3},
    follow:{from:"upper",outcome:"clean",first:1,last:10,cost:stats.chaseCost,next:"pursuit",dy:13.5,dx:9},
    finish:{first:3,last:8,next:"spike",active:3},
    wall:{speed:16,up:4,threshold:6,retain:.4,dy:5,drop:-12,push:3},
    // Inclusive ages from confirmed impact. Optional third entry = forward steps.
    clean:{
      jab:{jab:[3,5],body:[3,8,[4,4,4,4]],kick:[3,7],low:[3,7]},
      body:{upper:[3,8,[6,6,5,5]],kick:[3,8],sweep:[3,8],special:[4,9]},
      kick:{special:[4,9]},low:{body:[3,6]},
      airLight:{airMedium:[3,7],spike:[3,8]},airMedium:{spike:[3,8]}
    },
    block:{jab:{body:[4,6],low:[4,6]}},
    offensive:"drone drain shock fire whip ice laugh fold egg perfume food burp".split(" "),
    buffer:7,intent:5,edgeCap:12,limit:7,scaling:[.45,.35],landHit:3,landMiss:6,
    lift:{airLight:{dx:3,dy:6.5,stun:14},airMedium:{dx:2,dy:3,stun:15}},
    perfect:{ticks:3,lock:18,rate:.7,stun:6},push:{cost:22,range:220,last:4,lock:108,travel:[19,17,15,13,10,6]},
    burst:{cost:60,after:4,tolerance:2}, tag:{hold:14,price:20,commit:8,attack:19,lock:216,forced:72,time:180*hz,
      assist:12,windup:12,active:8,recover:18,shared:144,cooldown:432}
  };
  function motion(id) {
    const m=moves[id];
    if(!m) throw Error("Unknown motion "+id);
    const [pose,start,end,reach,damage,height]=m;
    return {id,pose,start,end,reach,damage,height,last:start+({airLight:2,airMedium:3,spike:links.finish.active-1,ram:32,rush:30}[id]??4)};
  }
  // Opening beats are authoritative for LAN clients as well as local play.
  const lines=["Есть лёгкая таска — твоё поражение!","На тебя мне токены жалко. Придётся самому разбираться.","Сейчас покажу, как в ГДР делали!","Воняешь слабостью.","Без шансов.","Сейчас будет как у Твардовского!","Ты когда-нибудь танцевал вог?","Ща разберусь.","Тебе не испортить мои планы.","","У тебя есть что поесть? А если найду?","Мне не до тебя.","У меня есть небольшое ощущение, что ты нарываешься?","Тебе заняться нечем? Сделаю из тебя коровью лепёшку!","Устроим кардио!","Как мне всё надоело!","Знаешь, в чём сила, брат? Сейчас узнаешь!","Пришло время расплачиваться за грехи.","Сейчас ты потеряешь своё достоинство.","Ты не должен был этого видеть.","Чему ты хочешь научиться? Бездарь!","Реально быстрое такси!","Сейчас попробуешь силушки лобацевской!","Я этого не заказывал!","У тебя маловат, оцени мой!","У тебя нет шансов против меня!","Это что за выпендрёжник там стоит?"];
  const voiceTicks=[3,4.8,3.1,2.1,2.1,3.1,2.9,2.1,2.8,1.8,3.2,2.1,4.6,4.5,2.1,2.2,3.8,3.5,3.5,3,3.3,2.4,3.6,2.2,3.3,3].map(d=>Math.ceil(d*hz));
  const cue=id=>id===7?273:id===16?159:id===18?154:125;
  const length=id=>cue(id)+voiceTicks[id]+29;
  const transition=ids=>90+(ids.includes(11)?3*hz:0);
  const opening=ids=>length(ids[0])+length(ids[1])+transition(ids);
  function shotAt(g){
    if(g.intro<=stats.introTicks)return null;
    const remaining=g.intro-stats.introTicks;
    const elapsed=opening(g.ids)-remaining, first=length(g.ids[0]);
    const seat=elapsed<first?0:1,id=g.ids[seat],t=elapsed-(seat?first:0);
    return {seat,id,t,arrival:transition(g.ids)-remaining,remaining,cue:cue(id),length:length(id),duration:voiceTicks[id]};
  }
  return {pools,opening,shotAt,lines,roster,words,arenas,car,upperTop:214,links,motion,scents,hz,names,skills,titles,ult,toasts,moves,costs,chaos,duration,meter,guard,stats};
})();
if(typeof module!=="undefined")module.exports=Balance;
