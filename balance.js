// Physical quantities are in arena units and simulation ticks. Changing hz requires retiming poses.
const Balance = (() => {
  const hz = 72;
  const arenas = ["Крыша", "Снежный храм", "Ночной офис", "Дикий Запад",
    "НПО на Луне", "Витражная терраса", "Театральная площадь", "Сквер в тумане"];
  const names = "ДЖЕКСОН БЕЛОНОЖКО БОГАТОВ ЧЕЧЁТКИН КОЗЛОВ КВОН МАКАРОВ МАКСИМОВ МОРОЗОВ МОСИН ПОДОСЁНОВ ПОЛЕХИНА СЁМИН ШЕСТИТКА ВАЛЬЯНИКОВ ИВАНЫЧ СОКОЛОВ МОИСЕЕВ КУЗИН ЛАВРУХИН ДРОНОВ".split(" ");
  const skills = "drone stretch drain shock random puddle shock fire whip ice laugh fold shock fire egg teleport satellite tea perfume energy check".split(" ");
  const titles = {
    check:"Check Engine",energy:"Энергетик",tea:"Чай",perfume:"Духи",
    drone:"Дрон", stretch:"Руки до обеда", drain:"Вампиризм", shock:"Ударная волна",
    random:"Абсолютный рандом", puddle:"Разлил", fire:"Огненный шар", whip:"Хлыст",
    ice:"Ледяная водка", laugh:"Смех", fold:"Samsung Galaxy Fold", egg:"Яйцо",
    teleport:"Телепорт", satellite:"Алло, спутник?", food:"Плевок едой", burp:"Отрыжка",
  };
  const ult = ["VOYAH", "Сверхурочные", "ЛИПТОН!", "Квадробер", "Двойной рандом",
    "За здоровье!", "Танцевальный баттл", "Пассивная агрессия", "Неловкое рукопожатие",
    "Дезориентация", "Ромчик, разнеси их!", "Буду через 5 минут", "Мини", "Шесть струй",
    "Ипотека", "Крик", "Фишкомёт","Молитва","Парфюм","Вовчики","Дрон-глайдер"];
  const scents = [
    { name: "Шумух", buff: "Невидимость", key: "ghost" },
    {
      name: "Клайв Кристиан № 1 Империал Маджести",
      buff: "Сила ×2",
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
  const moves = {
    check:[0,0,20,0,0,0],energy:[0,hz,3*hz,0,0,0],tea:[0,26,48,0,0,0],perfume:[1,10,37,310,20,125],lightning:[0,0,0,960,12,150],
    jab:[1,4,16,167,2,171], body:[1,8,24,164,5,126], kick:[2,10,29,203,4,172],
    low:[4,7,24,172,3,52], sweep:[4,11,34,196,4,32], upper:[3,8,34,130,5,120],
    throw:[1,5,32,110,5,100], air:[9,4,24,189,4,66], fire:[1,12,38,0,4,116],
    stretch:[0,0,9,0,0,0], teleport:[0,0,12,0,0,0], whip:[1,9,28,450,5,112],
    shout:[0,0,0,960,10,130], car:[0,0,0,0,18,65], dash:[9,6,31,145,5,121],
    ice:[1,14,39,0,4,108], burp:[1,9,31,0,3,68], food:[1,8,24,0,4,145],
    puddle:[1,13,35,0,1.5,20], laugh:[1,13,49,360,6,128], fold:[1,18,44,350,7,110],
    satellite:[1,22,47,0,13,0], hook:[1,7,39,0,6,142], toss:[1,11,32,0,1,110],
  };
  // E cost, recovery. Default projectile specials use the same release as fire.
  const costs = {check:[20,4*hz],energy:[0,10*hz],tea:[40,10*hz],perfume:[40,12*hz],default:[40,144],stretch:[36,360],ice:[42,216],fold:[56,288],
    satellite:[68,350],random:[38,163],puddle:[38,216],burp:[32,170],laugh:[45,185]};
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
    check:2*hz, flight:10*hz, trunk:4*hz,
    quad:8*hz, chicken:4*hz, demon:10*hz, hide:2*hz, drunk:6*hz, toast:2*hz,
    slow:3*hz, ice:58, confused:90, blink:6*hz, summon:10*hz, burst:180, cow:162,
    weak:5*hz, guardBreak:49, stretch:180, giant:720, handshake:144, dance:240,
    overtime:5*hz, puddle:5*hz, trap:4*hz, breakFree:34, smokeLock:90,
  };
  const meter = {start:12, passive:0.22/hz, hit:6, damage:0.9, combo:2, repeated:1,
    repeatLimit:3, limit:100, lock:5*hz, comboWindow:37, comboBonusLimit:4};
  const guard = {base:7, perDamage:3.6, heavy:8, recoverAt:24, regen:0.35, run:1.2};
  // Side-view sprite is 648 × 258. Both legs use the right bumper as x.
  const car = Object.freeze({width:448,height:178,ground:470,tail:56,hood:108});
  const stats = {
    rollTime:5*hz, swarmTime:10*hz, rollSpeed:10, rollDamage:12, miniDamage:0.65,
    introTicks:155, fightTicks:35, busTicks:180,
    cowHeight:190,
    // Teat tips on the trimmed 346 × 305 sprite, measured from bottom centre.
    udder:[[116,177],[120,162],[117,145],[111,128],[103,116],[94,112]],
    speed:4, sprint:7, gravity:0.78, jump:19.1, heavyJump:11.2, heavySpeed:0.68,
    heavyPower:1.45, horseJump:9.6, spacing:91, crossHeight:156, reach:480,
    quadSpeed:1.62, quadJumpBonus:1, blinkSpeed:2.05, chickenSpeed:1.25, sokolovSpeed:1.06,
    demonSpeed:1.3, demonSway:.36, giantReach:1.45, giantPower:2, buffPower:1.35,
    handReachBonus:{2:66,13:46,7:9}, comboFloor:.55, comboFalloff:.1,
    drainHeal:2, drainCap:20, heavyHit:6, smokeInterrupt:4, hookStun:42, pull:21,
    foldPush:98, foldTravel:20, foldSpeed:55, carStun:53, satelliteStun:42,
    makarovRepeat:0.95, maxChain:5, maxStun:86, round:60*hz, baseHP:100, maxEnergy:100,
    aggression:15*hz, m5Ticks:10*hz, m5Power:1.5, smokeHeal:4, smokeCap:30, smokeCost:18, absenceHeal:50,
    demonHP:30, demonPower:1.5, resist:0.5, mortgage:12, rate:100, payments:6, paymentEvery:hz,
    handshakeRange:180, handshakeDamage:22, danceDamage:15, blinkEvery:43,
    reverseMin:5*hz, reverseMax:10*hz, carCap:25, carSpeed:25, carBack:7,
    satelliteDelay:46, satelliteRadius:96, milkEvery:18, milkDamage:0.45,
    chipEvery:6, chipDamage:0.85, windEvery:119, windDamage:4, puddleEvery:45,
    horseHP:20, biteRange:145, biteDamage:3, biteCooldown:2*hz,
    foldStun:hz, maxShots:90, miniSlow:0.55,
  };
  return {arenas,car,scents,hz,names,skills,titles,ult,toasts,moves,costs,chaos,duration,meter,guard,stats};
})();
if (typeof module !== "undefined") module.exports = Balance;
