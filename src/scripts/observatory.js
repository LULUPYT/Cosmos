const $=selector=>document.querySelector(selector);
const panel=$('#observatory-panel');
const openButton=$('#open-observatory');
const closeButton=$('#close-observatory');
const eventList=$('#obs-events');
const bodyList=$('#obs-body-list');
const history=[];
let previous=null;
let refreshTimer=null;
const safeArray=value=>Array.isArray(value)?value:[];
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function addEvent(title,detail=''){
  history.unshift({title,detail,time:new Date()});
  if(history.length>10)history.length=10;
}
function collect(){
  const game=window.COSMOS_GAME;
  if(!game)return null;
  const stars=safeArray(game.getCreatedStars?.());
  const comets=safeArray(game.getCreatedComets?.());
  const belts=safeArray(game.getAsteroidBelts?.());
  const destroyed=safeArray(game.getDestroyedPlanets?.());
  const projectiles=safeArray(game.getActiveProjectiles?.());
  const galaxies=safeArray(game.getGalaxyCatalog?.());
  const activeId=galaxies.find(item=>item.id===game.getActiveGalaxyId?.())?.id;
  const activeGalaxy=galaxies.find(item=>item.id===activeId)||galaxies[0]||null;
  return {stars,comets,belts,destroyed,projectiles,galaxies,activeGalaxy};
}
function detectEvents(data){
  const signature={
    stars:data.stars.map(item=>item.name).sort().join('|'),
    comets:data.comets.map(item=>item.name).sort().join('|'),
    belts:data.belts.map(item=>item.name).sort().join('|'),
    destroyed:data.destroyed.slice().sort().join('|'),
    projectiles:data.projectiles.length
  };
  if(!previous){addEvent('Обсерватория подключена','Собираем данные об объектах текущей галактики.');previous=signature;return}
  const compare=(key,current,old,label)=>{const before=new Set(old?old.split('|').filter(Boolean):[]);current.filter(name=>!before.has(name)).forEach(name=>addEvent(label,name))};
  compare('stars',data.stars.map(item=>item.name),previous.stars,'Обнаружена новая звезда');
  compare('comets',data.comets.map(item=>item.name),previous.comets,'Добавлена комета');
  compare('belts',data.belts.map(item=>item.name),previous.belts,'Создан астероидный пояс');
  compare('destroyed',data.destroyed,previous.destroyed,'Планета разрушена');
  if(data.projectiles.length>previous.projectiles)addEvent('Запущено орудие',data.projectiles.length+' снаряд(ов) в полёте');
  previous=signature;
}
function render(data){
  const binaryCount=data.stars.filter(item=>item.binary).length/2;
  $('#obs-stars').textContent=String(data.stars.length);
  $('#obs-binaries').textContent=Math.floor(binaryCount)+' двойных систем';
  $('#obs-comets').textContent=String(data.comets.length);
  $('#obs-belts').textContent=String(data.belts.length);
  $('#obs-projectiles').textContent=String(data.projectiles.length);
  $('#obs-destroyed').textContent=String(data.destroyed.length);
  $('#obs-galaxy').textContent=data.activeGalaxy?.name||'—';
  $('#obs-galaxy-meta').textContent=data.activeGalaxy?(data.activeGalaxy.custom?'пользовательская галактика':'основная галактика'):'нет данных';
  const bodies=[
    ...data.stars.map(item=>({type:item.binary?'ДВОЙНАЯ ЗВЕЗДА':'ЗВЕЗДА',name:item.name,meta:'Размер '+Number(item.size||0).toFixed(2)+' · яркость '+Number(item.brightness||0).toFixed(1)+'×'})),
    ...data.comets.map(item=>({type:'КОМЕТА',name:item.name,meta:'Орбита '+Number(item.radius||0).toFixed(1)+' · эксцентриситет '+Number(item.eccentricity||0).toFixed(2)})),
    ...data.belts.map(item=>({type:'АСТЕРОИДНЫЙ ПОЯС',name:item.name,meta:Number(item.count||0)+' астероидов · '+Number(item.innerRadius||0).toFixed(1)+'–'+Number(item.outerRadius||0).toFixed(1)}))
  ];
  $('#obs-body-count').textContent=bodies.length+' объектов';
  bodyList.innerHTML=bodies.length?bodies.map(item=>'<article class="observatory-body"><span>'+escapeHtml(item.type)+'</span><b>'+escapeHtml(item.name)+'</b><small>'+escapeHtml(item.meta)+'</small></article>').join(''):'<p class="observatory-empty">Создай звезду, комету или астероидный пояс — они появятся здесь.</p>';
  eventList.innerHTML=history.length?history.map(item=>'<article class="observatory-event"><i></i><div><b>'+escapeHtml(item.title)+'</b><small>'+escapeHtml(item.detail)+'</small></div><time>'+item.time.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'</time></article>').join(''):'<p class="observatory-empty">Пока нет событий.</p>';
}
function refresh(){
  try{const data=collect();if(!data){$('#obs-galaxy').textContent='…';return}detectEvents(data);render(data)}
  catch(error){eventList.innerHTML='<p class="observatory-empty">Не удалось получить данные. Закрой и открой обсерваторию ещё раз.</p>'}
}
function open(){
  panel.hidden=false;
  openButton?.setAttribute('aria-expanded','true');
  refresh();
  if(refreshTimer===null)refreshTimer=window.setInterval(refresh,1200);
  closeButton?.focus();
}
function close(){
  panel.hidden=true;
  openButton?.setAttribute('aria-expanded','false');
  if(refreshTimer!==null){window.clearInterval(refreshTimer);refreshTimer=null}
  openButton?.focus();
}
openButton?.addEventListener('click',open);
closeButton?.addEventListener('click',close);
$('#refresh-observatory')?.addEventListener('click',refresh);
panel?.addEventListener('click',event=>{if(event.target===panel)close()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&panel&&!panel.hidden)close()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!panel.hidden)refresh()});
window.COSMOS_OBSERVATORY={refresh,open,close,getHistory:()=>history.map(item=>({...item}))};
