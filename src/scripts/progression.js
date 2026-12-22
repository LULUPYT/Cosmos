const $=s=>document.querySelector(s);
function loadState(){try{const raw=JSON.parse(localStorage.getItem('cosmos-progression-v1')||'null');return{weapons:Array.isArray(raw?.weapons)?raw.weapons:['Астероид'],research:Array.isArray(raw?.research)?raw.research:[],rebirths:Number.isInteger(raw?.rebirths)&&raw.rebirths>=0?raw.rebirths:0,bonus:Number.isFinite(raw?.bonus)&&raw.bonus>=0?raw.bonus:0,galaxies:Array.isArray(raw?.galaxies)?[...new Set(raw.galaxies.filter(Number.isInteger).filter(x=>x>=0&&x<3))]:[]}}catch{return{weapons:['Астероид'],research:[],rebirths:0,bonus:0,galaxies:[]}}}
const state=loadState();
const save=()=>{try{localStorage.setItem('cosmos-progression-v1',JSON.stringify(state))}catch{}};
const syncModifiers=()=>window.COSMOS_GAME?.setProgressionModifiers(state.bonus,state.research);
syncModifiers();
const prices=[0,100,500,2000,10000,25000,50000,85000,130000,200000,300000,450000,650000,900000,1250000,1700000,2300000];
const names=['Земля','Меркурий','Венера','Марс','Юпитер','Сатурн','Уран','Нептун','Церера','Плутон','Эрида','Макемаке','Хаумеа','Титан','Европа','Ганимед','Тритон'];
const planetIds=['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Ceres','Pluto','Eris','Makemake','Haumea','Titan','Europa','Ganymede','Triton'];
const worldAliases={'Земля':'Earth','Меркурий':'Mercury','Венера':'Venus','Марс':'Mars','Юпитер':'Jupiter','Сатурн':'Saturn','Уран':'Uranus','Нептун':'Neptune'};const worldKey=name=>worldAliases[name]||name;
const weapons=[['Астероид','Классический снаряд',0,'auto'],['Ледяная комета','Комета с ярким следом',250,'auto'],['Энергетический луч','Точный управляемый импульс',700,'manual'],['Плазменная сфера','Светящийся энергетический шар',1800,'auto'],['Гравитационная волна','Эффект искривления пространства',5000,'manual'],['Метеоритный рой','Серия последовательных запусков',12000,'auto'],['Кристаллический импульс','Многоцветный световой эффект',30000,'manual'],['Звёздный разряд','Редкое суперорудие',75000,'auto']];
const research=[['Эффективность добычи','Постоянно увеличивает награды за действия на 15%',500],['Точная навигация','Повышает отзывчивость управления камерой при осмотре планет',1200],['Энергетические технологии','Снижает расход энергии энергетического импульса',3500],['Галактическая логистика','Добавляет 10% к наградам в обычных галактиках',9000]];
function coins(){return window.COSMOS_GAME?.getCoins()||0}function spend(n){if(coins()<n)return false;window.COSMOS_GAME.setCoins(coins()-n);return true}
function show(tab){const root=$('#hub-content');root.innerHTML='';document.querySelectorAll('[data-hub-tab]').forEach(b=>b.classList.toggle('active',b.dataset.hubTab===tab));const grid=document.createElement('div');grid.className='hub-grid';
function card(title,desc,cost,done,action){const el=document.createElement('article');el.className='hub-card';const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=desc;const strong=document.createElement('strong');strong.textContent=done?'Открыто':cost.toLocaleString('ru-RU')+' монет';const b=document.createElement('button');b.className='hub-buy';b.textContent=done?'Открыто':'Купить';b.disabled=done;b.onclick=action;el.append(h,p,strong,b);return el}
if(tab==='shop'){names.forEach((name,i)=>{const id=planetIds[i],done=i===0||window.COSMOS_GAME.getUnlocked().includes(id);grid.append(card(name,'Планета '+(i+1)+' из 17',prices[i],done,()=>{if(spend(prices[i])){window.COSMOS_GAME.addWorld(id);show('shop')}}))});for(let i=0;i<3;i++){const cost=[100000,250000,600000][i],done=state.galaxies.includes(i);grid.append(card('Галактика '+(i+2),'Новая область космоса с отдельной атмосферой',cost,done,()=>{if(spend(cost)){state.galaxies.push(i);save();window.COSMOS_GAME.createGalaxy();show('shop')}}))}}
if(tab==='travel'){const owned=window.COSMOS_GAME.getUnlocked();names.forEach((name,i)=>{const id=planetIds[i],done=owned.includes(id);grid.append(card(name,done?'Куплена · можно переселиться':'Не куплена · сначала откройте в магазине',prices[i],done,()=>{if(window.COSMOS_GAME.travelToPlanet(id)){$('#cosmos-hub').hidden=true}else{show('travel')}}))});const note=document.createElement('p');note.className='hub-note';note.textContent='В текущей системе отображается только выбранная планета. Остальные планеты скрываются до переселения.';root.append(note)}
if(tab==='planets'){
  const owned=window.COSMOS_GAME.getUnlocked();
  names.forEach((name,i)=>{
    const id=planetIds[i],done=i===0||owned.includes(id),current=window.COSMOS_GAME.getCurrentPlanet?.()===id;
    const desc=current?'Ты сейчас находишься здесь':done?'Планета открыта · можно переселиться':'Планета закрыта · сначала купи её';
    const el=card(name,desc,prices[i],done,()=>{
      if(!done){if(!spend(prices[i]))return;window.COSMOS_GAME.addWorld(id);save();show('planets');return}
      window.COSMOS_GAME.travelToPlanet(id);$('#cosmos-hub').hidden=true;show('planets');
    });
    if(done){const b=el.querySelector('button');b.disabled=false;b.textContent=current?'Текущая планета':'Переселиться';b.onclick=()=>{window.COSMOS_GAME.travelToPlanet(id);$('#cosmos-hub').hidden=true}}
    grid.append(el);
  });
  const back=document.createElement('button');back.className='hub-buy';back.textContent='Вернуться к виду галактики';back.onclick=()=>{window.COSMOS_GAME.returnToGalaxyView();$('#cosmos-hub').hidden=true};root.append(back);
}
if(tab==='weapons'){
  const targetLabel=document.createElement('label');targetLabel.className='hub-note';targetLabel.textContent='Цель орудий: ';
  const targetSelect=document.createElement('select');targetSelect.className='hub-buy';targetSelect.setAttribute('aria-label','Цель орудий');
  const owned=window.COSMOS_GAME.getUnlocked();
  names.forEach((name,i)=>{const id=planetIds[i];if(owned.includes(id)){const option=document.createElement('option');option.value=id;option.textContent=name;targetSelect.append(option)}});
  targetSelect.value=window.COSMOS_GAME.getWeaponTarget?.()||'Earth';
  targetSelect.onchange=()=>window.COSMOS_GAME.setWeaponTarget(targetSelect.value);
  targetLabel.append(targetSelect);root.append(targetLabel);
  weapons.forEach(([name,desc,cost,kind])=>{const done=state.weapons.includes(name);grid.append(card(name,desc+' · '+(kind==='auto'?'автоматический запуск':'ручное управление'),cost,done,()=>{if(spend(cost)){state.weapons.push(name);save();show('weapons')}}))});root.append(grid);const note=document.createElement('p');note.className='hub-note';note.textContent='Выбери открытую планету как цель. Автоматические снаряды самостоятельно летят к ней; ручные импульсы запускаются нажатием кнопки.';root.append(note);state.weapons.forEach(name=>{const b=document.createElement('button');b.className='hub-buy';b.style.margin='5px';b.textContent='Запустить: '+name;b.onclick=()=>window.COSMOS_GAME.fire(name);root.append(b)})}
if(tab==='research'){research.forEach(([name,desc,cost])=>{const done=state.research.includes(name);grid.append(card(name,desc,cost,done,()=>{if(spend(cost)){state.research.push(name);syncModifiers();save();show('research')}}))})}
if(tab==='achievements'){[['Первооткрыватель','Открой дополнительные планеты',window.COSMOS_GAME.getUnlocked().length>=3],['Коллекционер','Открой 8 планет',window.COSMOS_GAME.getUnlocked().length>=8],['Картограф','Открой все 17 планет',window.COSMOS_GAME.getUnlocked().length>=17],['Архитектор галактик','Открой 4 галактики',state.galaxies.length>=3]].forEach(([n,d,done])=>grid.append(card(n,d,0,done,()=>{})))}
if(tab==='prestige'){const unlocked=window.COSMOS_GAME.getUnlocked().length,galaxies=1+state.galaxies.length,ready=unlocked>=17&&galaxies>=4,next=state.rebirths===0?.5:.5+state.rebirths*.25;const box=document.createElement('article');box.className='hub-card';box.innerHTML='<h3>Перерождение вселенной</h3><p>После открытия всех 17 планет и четырёх галактик начни новый цикл. Постоянный бонус к заработку сохранится.</p><strong>Перерождений: '+state.rebirths+' · бонус: +'+state.bonus.toFixed(2)+'×</strong><p>Следующий бонус: +'+next.toFixed(2)+'×</p><p>Планеты: '+unlocked+'/17 · Галактики: '+galaxies+'/4</p><div class="hub-progress"><i style="width:'+Math.min(100,unlocked/17*100)+'%"></i></div><button class="hub-buy" id="rebirth" '+(ready?'':'disabled')+'>Переродиться</button>';root.append(box);$('#rebirth').onclick=()=>{if(!ready)return;state.rebirths++;state.bonus+=next;state.weapons=['Астероид'];state.research=[];state.galaxies=[];window.COSMOS_GAME.setProgressionModifiers(state.bonus,state.research);window.COSMOS_GAME.setCoins(0);save();show('prestige')}}
if(tab!=='weapons')root.append(grid)}
const planetTab=document.createElement('button');planetTab.dataset.hubTab='planets';planetTab.textContent='Мои планеты';document.querySelector('.hub-tabs').append(planetTab);planetTab.onclick=()=>show('planets');
$('#open-cosmos-hub').onclick=()=>{$('#cosmos-hub').hidden=false;show('shop')};$('#close-cosmos-hub').onclick=()=>$('#cosmos-hub').hidden=true;document.querySelectorAll('[data-hub-tab]').forEach(b=>b.onclick=()=>show(b.dataset.hubTab));document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#cosmos-hub').hidden=true});
