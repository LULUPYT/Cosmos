import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

const canvas=document.querySelector('#universe');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x03040b);scene.fog=new THREE.FogExp2(0x03040b,.0018);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,1800);camera.position.set(0,9,24);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.045;controls.minDistance=5;controls.maxDistance=85;controls.autoRotate=true;controls.autoRotateSpeed=.22;
scene.add(new THREE.AmbientLight(0x8190bd,.65));const sunLight=new THREE.PointLight(0xffd9ae,180,180,1.5);sunLight.position.set(-15,8,-12);scene.add(sunLight);
const starGeo=new THREE.BufferGeometry(),starCount=4200,starPos=new Float32Array(starCount*3);for(let i=0;i<starCount;i++){const r=THREE.MathUtils.randFloat(65,500),u=Math.random()*Math.PI*2,v=Math.acos(2*Math.random()-1);starPos[i*3]=r*Math.sin(v)*Math.cos(u);starPos[i*3+1]=r*Math.cos(v);starPos[i*3+2]=r*Math.sin(v)*Math.sin(u)}starGeo.setAttribute('position',new THREE.BufferAttribute(starPos,3));const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xc9d2ff,size:.7,sizeAttenuation:true,transparent:true,opacity:.85}));scene.add(stars);
const nebula=new THREE.Mesh(new THREE.SphereGeometry(125,32,32),new THREE.MeshBasicMaterial({color:0x171333,side:THREE.BackSide,transparent:true,opacity:.16}));scene.add(nebula);
const sun=new THREE.Mesh(new THREE.SphereGeometry(2.1,48,48),new THREE.MeshBasicMaterial({color:0xffd9a1}));sun.position.set(-15,8,-12);scene.add(sun);const sunGlow=new THREE.Mesh(new THREE.SphereGeometry(3.2,32,32),new THREE.MeshBasicMaterial({color:0xffb76b,transparent:true,opacity:.09}));sunGlow.position.copy(sun.position);scene.add(sunGlow);

const orbitGuides=[];
function addOrbitGuide(radius,opacity=.16){
  const points=[];for(let i=0;i<=180;i++){const a=i/180*Math.PI*2;points.push(new THREE.Vector3(sun.position.x+Math.cos(a)*radius,sun.position.y+Math.sin(a)*radius*.16,sun.position.z+Math.sin(a)*radius))}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x9c94d7,transparent:true,opacity,depthWrite:false}));
  scene.add(line);orbitGuides.push(line);
}
[10,17,27,39].forEach((r,i)=>addOrbitGuide(r,.10+i*.025));

const weaponStatistics={};try{const saved=JSON.parse(localStorage.getItem('cosmos-weapon-stats-v1')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))Object.assign(weaponStatistics,saved)}catch{}
function weaponStat(name){return weaponStatistics[name]||(weaponStatistics[name]={shots:0,hits:0,misses:0,damage:0,population:0,earned:0})}
function saveWeaponStatistics(){try{localStorage.setItem('cosmos-weapon-stats-v1',JSON.stringify(weaponStatistics))}catch{}}
function registerWeaponShot(name){weaponStat(name).shots++;saveWeaponStatistics();renderDestroyerConsole()}
function registerWeaponMiss(name){const stat=weaponStat(name);stat.misses++;saveWeaponStatistics();renderDestroyerConsole()}
const planets={};const destroyedPlanets=new Set();const civilizationStates={};let planetaryDamageState={};try{const saved=JSON.parse(localStorage.getItem('cosmos-destruction-state-v1')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))planetaryDamageState=saved}catch{}const createdStars=[];const createdComets=[];const asteroidBelts=[];const constellations=[];const starClusters=[];let starClusterSequence=0;
const systemNetworks=[];let systemNetworkSequence=0;let constellationSequence=0;let selectedStarId=null,starSequence=0;let galaxies=[],activeGalaxyId='galaxy-home',galaxySequence=1,isSwitchingGalaxy=false;
const galaxyThemes={violet:{label:'Violet nebula',core:0x9a72ff,arm:0x5540a8,accent:0xc2a8ff},cyan:{label:'Azure drift',core:0x52d5ef,arm:0x236f9d,accent:0x9beeff},amber:{label:'Amber clouds',core:0xffb45c,arm:0x9d5429,accent:0xffd49a},rose:{label:'Rose spiral',core:0xff78b8,arm:0x9d3e78,accent:0xffb4d7},emerald:{label:'Emerald veil',core:0x55d6a1,arm:0x216d59,accent:0xa2f4d0},ice:{label:'Ice fields',core:0x9ccfff,arm:0x426baf,accent:0xd6edff},crimson:{label:'Crimson rift',core:0xff665f,arm:0x8c293d,accent:0xffb2a8},gold:{label:'Golden age',core:0xffd16a,arm:0x98702e,accent:0xffedb5}};
let galaxyVisual=null,galaxyTravelUntil=0;let currentPlanet='Earth',mode='creator',creatorScenePreset=(()=>{try{return localStorage.getItem('cosmos-creator-scene-v1')==='empty'?'empty':'template'}catch{return 'template'}})(),coins=0,objects=4,energy=100,unlocked=new Set(['Earth','Mars']),infinite=false,allTools=false,satellites=[],showOrbits=true;
const solarSystemOrder=['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
const solarSystemDefinitions=[{"name":"Earth","color":2653364,"radius":2.4,"position":[0,0,0],"clouds":true},{"name":"Mercury","color":10194818,"radius":0.85,"position":[-8,0,-5]},{"name":"Venus","color":14266998,"radius":1.55,"position":[-13,1,-9],"clouds":true},{"name":"Mars","color":11951938,"radius":1.5,"position":[11,1,-7]},{"name":"Jupiter","color":13212784,"radius":4.2,"position":[-21,-2,-18]},{"name":"Saturn","color":13745032,"radius":3.3,"position":[25,4,-28],"ring":true},{"name":"Uranus","color":8768464,"radius":2.5,"position":[-37,3,-34]},{"name":"Neptune","color":4288452,"radius":2.45,"position":[43,-3,-43]}];
const lifeProfiles={"Earth":{"level":"INTELLIGENT LIFE · TYPE 01","roster":[["Humans","Civilization · Earth"],["Researchers","Lunar & orbital bases"],["Wildlife","Millions of living species"]],"kind":"human"},"Mercury":{"level":"EXPLORATION ZONE","roster":[["Robotic explorers","Autonomous research units"],["Solar probes","Extreme-environment machines"]],"kind":"robot"},"Venus":{"level":"UNCONFIRMED BIOSIGNATURES","roster":[["Cloud organisms","Hypothetical aerial life"],["Atmospheric probes","Scientific expeditions"]],"kind":"cloud"},"Mars":{"level":"COLONY FRONTIER","roster":[["Scientists","Mars research stations"],["Rovers","Surface exploration robots"],["Microbial life","Possible ancient traces"]],"kind":"human"},"Jupiter":{"level":"EXOTIC LIFE · THEORETICAL","roster":[["Gas entities","Fictional atmospheric beings"],["Storm watchers","Ancient floating forms"]],"kind":"gas"},"Saturn":{"level":"RING CIVILIZATIONS · FICTION","roster":[["Ring keepers","Ice-moon travelers"],["Titan settlers","Methane-sea explorers"]],"kind":"alien"},"Uranus":{"level":"ICE WORLD LIFE · FICTION","roster":[["Cryo beings","Deep-ice inhabitants"],["Aurora spirits","Energy-shaped life"]],"kind":"ice"},"Neptune":{"level":"DEEP COSMIC LIFE · FICTION","roster":[["Ocean entities","Dark-sea civilization"],["Storm guardians","Blue giant watchers"]],"kind":"alien"}};
function lifeProfileFor(name){
  if(lifeProfiles[name])return lifeProfiles[name];
  if(/^Astra-/.test(name))return {level:'ANCIENT COSMIC DEITY',roster:[['Astra · The Starforger','A creator spirit said to shape newborn stars'],['Celestial attendants','Small luminous beings orbit the temple'],['Stellar temples','Ancient structures built around the core']],kind:'deity'};
  if(/^Vela-/.test(name))return {level:'EXTRATERRESTRIAL CIVILIZATION',roster:[['Vela settlers','Amphibious explorers of the copper oceans'],['Crystal architects','Builders of resonant living cities'],['Sky caravans','Nomadic ships crossing the upper atmosphere']],kind:'alien'};
  if(/^Nyx-/.test(name))return {level:'ANCIENT SHADOW GUARDIANS',roster:[['Nyx · The Veilkeeper','A mysterious guardian of forgotten worlds'],['Night-born beings','Quiet inhabitants of the twilight valleys'],['Memory orbs','Living archives of the old civilization']],kind:'deity'};
  if(/^Orion-/.test(name))return {level:'GALACTIC WARDENS',roster:[['Orion · The Dawn Warden','A guardian watching over the system'],['Light sentinels','Winged keepers of the star roads'],['Astral travelers','Visitors from distant constellations']],kind:'deity'};
  return {level:'EXTRATERRESTRIAL CIVILIZATION',roster:[['Alien species','Native inhabitants'],['Ancient guardians','Unknown origin'],['Local settlements','Growing planetary communities']],kind:'alien'};
}
function civilizationStateFor(name){
  if(!civilizationStates[name])civilizationStates[name]={level:1,contacts:0,population:1200000000+(Array.from(name).reduce((seed,ch)=>(seed*31+ch.charCodeAt(0))%8800000000,7)),settlements:2,lastContact:null,lastUpdated:Date.now(),events:[{time:Date.now(),text:'Civilization profile discovered'}]};
  if(!Number.isFinite(civilizationStates[name].population)||civilizationStates[name].population<1000000000)civilizationStates[name].population=1200000000+(Array.from(name).reduce((seed,ch)=>(seed*31+ch.charCodeAt(0))%8800000000,7));
  const state=civilizationStates[name];if(!Array.isArray(state.events))state.events=[];if(!Number.isFinite(state.lastUpdated))state.lastUpdated=Date.now();if(!Number.isFinite(state.technology))state.technology=Math.max(1,Math.min(5,state.level||1));if(!Array.isArray(state.tradePartners))state.tradePartners=[];if(!Array.isArray(state.diplomacyPartners))state.diplomacyPartners=[];if(!Number.isFinite(state.supplies))state.supplies=100;if(!Number.isFinite(state.research))state.research=20;if(!Number.isFinite(state.prosperity))state.prosperity=50;if(!Number.isFinite(state.lastEconomyUpdate))state.lastEconomyUpdate=Date.now();if(!state.cityStyle){let seed=0;for(const ch of name)seed=(seed*31+ch.charCodeAt(0))>>>0;state.cityStyle=['dome','spire','terrace','crystal','temple'][seed%5]}return state;
}
function addCivilizationSites(name,planet){
  const state=civilizationStateFor(name),group=new THREE.Group();group.name='Civilization sites · '+name;
  const profile=lifeProfileFor(name),tone=profile.kind==='deity'?0xffd98a:profile.kind==='robot'?0x9bd9ed:0xa99aff;
  const material=new THREE.MeshStandardMaterial({color:tone,roughness:.48,metalness:.28,emissive:tone,emissiveIntensity:.18});
  const glass=new THREE.MeshStandardMaterial({color:0x9bc8e8,roughness:.2,metalness:.1,transparent:true,opacity:.48,emissive:0x426b9a,emissiveIntensity:.25});
  const count=state.population<=0?0:Math.min(6,Math.max(1,state.settlements||2)+Math.max(0,state.level-1));
  for(let i=0;i<count;i++){
    const angle=i/count*Math.PI*2+.3,lat=.05+(i%2)*.08,r=planet.radius*1.012;
    const site=new THREE.Group();site.position.set(Math.cos(angle)*Math.cos(lat)*r,Math.sin(lat)*r,Math.sin(angle)*Math.cos(lat)*r);site.lookAt(site.position.clone().multiplyScalar(2));
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.13,.17,.045,8),material);base.position.y=.025;site.add(base);
    const cityStyles=['dome','spire','terrace','crystal','temple'];const styleIndex=cityStyles.indexOf(state.cityStyle);const siteStyle=cityStyles[(Math.max(0,styleIndex)+i)%cityStyles.length];
    if(siteStyle==='terrace'){for(let tier=0;tier<3;tier++){const block=new THREE.Mesh(new THREE.CylinderGeometry(.13-tier*.025,.15-tier*.025,.055,7),material);block.position.y=.07+tier*.055;site.add(block)}}
    else if(siteStyle==='spire'){const spire=new THREE.Mesh(new THREE.ConeGeometry(.12,.34+state.level*.035,7),material);spire.position.y=.21;site.add(spire)}
    else if(siteStyle==='crystal'){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.15+state.level*.012,0),glass);crystal.position.y=.19;site.add(crystal)}
    else if(siteStyle==='temple'){const ring=new THREE.Mesh(new THREE.TorusGeometry(.14,.018,6,20),material);ring.position.y=.13;ring.rotation.x=Math.PI/2;site.add(ring);for(let pillar=0;pillar<4;pillar++){const a=pillar*Math.PI/2;const column=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.2,6),material);column.position.set(Math.cos(a)*.1,.12,Math.sin(a)*.1);site.add(column)}}
    else {const dome=new THREE.Mesh(new THREE.SphereGeometry(.115,12,8,0,Math.PI*2,0,Math.PI/2),glass);dome.position.y=.05;site.add(dome)}
    const tower=new THREE.Mesh(new THREE.CylinderGeometry(.018,.035,.2+state.level*.025,7),material);tower.position.set(.13,.11,0);site.add(tower);
    const beacon=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),new THREE.MeshBasicMaterial({color:tone,transparent:true,opacity:.8}));beacon.position.set(.13,.23+state.level*.025,0);site.add(beacon);
    site.userData.beacon=beacon;site.userData.phase=i*.8;group.add(site);
  }
  planet.group.add(group);planet.civilizationGroup=group;planet.civilizationBeacons=group.children;
}
function rebuildCivilizationSites(name){
  const planet=planets[name];if(!planet)return;
  if(planet.civilizationGroup){planet.group.remove(planet.civilizationGroup);planet.civilizationGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose())}})}
  addCivilizationSites(name,planet);
}
function interactWithCivilization(){
  const state=civilizationStateFor(currentPlanet),profile=lifeProfileFor(currentPlanet),isDeity=profile.kind==='deity';
  state.contacts++;const previousLevel=state.level;state.level=Math.min(5,state.level+1);state.population=Math.min(99000000000,state.population+Math.round(350000*state.level));state.settlements=Math.min(6,state.settlements+1);state.lastContact=new Date().toISOString();state.lastUpdated=Date.now();state.research=Math.min(999999,state.research+25);const milestone=isDeity?'A pact was formed with the cosmic guardian':state.contacts===1?'First contact strengthened the community':state.level===5&&state.level>previousLevel?'Civilization reached its golden age':'A new settlement joined the network';state.events.unshift({time:Date.now(),text:milestone});state.events=state.events.slice(0,8);
  if(state.level>previousLevel){state.technology=Math.min(5,Math.max(state.technology,state.level));state.events.unshift({time:Date.now(),text:'New technology era unlocked · Tier '+state.technology})}
  rebuildCivilizationSites(currentPlanet);updateLifePanel(currentPlanet);saveUniverse();
  const message=isDeity?'A cosmic pact has strengthened the civilization.':'Contact established · the civilization is growing.';
  toast(message+' · уровень '+state.level+'/5');
}
const tradeRouteLines=[];
function rebuildTradeRoutes(){
  tradeRouteLines.forEach(line=>{scene.remove(line);line.geometry.dispose();line.material.dispose()});tradeRouteLines.length=0;
  const seen=new Set();
  Object.entries(civilizationStates).forEach(([from,state])=>(state.tradePartners||[]).forEach(to=>{
    const key=[from,to].sort().join('::');if(seen.has(key)||!planets[from]||!planets[to])return;seen.add(key);
    const start=planets[from].group.position.clone(),end=planets[to].group.position.clone(),mid=start.clone().add(end).multiplyScalar(.5);mid.y+=Math.min(8,start.distanceTo(end)*.12);
    const curve=new THREE.QuadraticBezierCurve3(start,mid,end),line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),new THREE.LineDashedMaterial({color:0xbba7ff,dashSize:.55,gapSize:.32,transparent:true,opacity:.5}));
    line.computeLineDistances();scene.add(line);tradeRouteLines.push(line);
  }));
}
function openTradeRoute(){
  const candidates=Object.keys(planets).filter(name=>name!==currentPlanet);if(!candidates.length){toast('Сначала создайте ещё один мир, чтобы открыть торговый путь');return}
  const source=civilizationStateFor(currentPlanet),partnerName=candidates.find(name=>!source.tradePartners.includes(name));if(!partnerName){toast('У всех доступных миров уже есть торговые пути');return}
  const partner=civilizationStateFor(partnerName),now=Date.now();source.tradePartners.push(partnerName);partner.tradePartners.push(currentPlanet);
  source.supplies=Math.min(999999,source.supplies+40);partner.supplies=Math.min(999999,partner.supplies+40);source.research=Math.min(999999,source.research+12);partner.research=Math.min(999999,partner.research+12);source.prosperity=Math.min(100,source.prosperity+5);partner.prosperity=Math.min(100,partner.prosperity+5);source.lastEconomyUpdate=partner.lastEconomyUpdate=now;
  source.technology=Math.min(5,source.technology+1);partner.technology=Math.min(5,partner.technology+1);
  source.events.unshift({time:now,text:'Trade route opened with '+partnerName});partner.events.unshift({time:now,text:'Trade route opened with '+currentPlanet});
  source.events=source.events.slice(0,8);partner.events=partner.events.slice(0,8);source.lastUpdated=partner.lastUpdated=now;
  rebuildTradeRoutes();updateLifePanel(currentPlanet);saveUniverse();toast('Торговый путь открыт · '+currentPlanet+' ↔ '+partnerName);
}
function researchNextEra(){
  const state=civilizationStateFor(currentPlanet);const damageState=planetaryDamageState[currentPlanet]||{damage:0,populationDamage:0,impacts:0,earned:0};if(state.technology>=5){toast('Эта цивилизация изучила все технологические эпохи');return}
  const cost=15+state.technology*10;if(state.research<cost){toast('Недостаточно очков исследований · нужно '+cost+' очков исследований');return}
  state.research-=cost;state.technology++;state.level=Math.max(state.level,state.technology);state.prosperity=Math.min(100,state.prosperity+4);state.lastUpdated=Date.now();
  const milestones={2:'Sustainable energy networks',3:'Orbital engineering',4:'Interplanetary infrastructure',5:'Advanced stellar science'};
  state.events.unshift({time:Date.now(),text:'Technology era '+state.technology+' unlocked · '+milestones[state.technology]});state.events=state.events.slice(0,8);
  rebuildCivilizationSites(currentPlanet);updateLifePanel(currentPlanet);saveUniverse();toast('Исследование завершено · уровень технологий '+state.technology);
}
function formAlliance(){
  const source=civilizationStateFor(currentPlanet),partnerName=source.tradePartners.find(name=>planets[name]&&!source.diplomacyPartners.includes(name));
  if(!partnerName){toast(source.tradePartners.length?'Со всеми торговыми партнёрами уже заключён союз':'Сначала откройте торговый путь, чтобы заключить союз');return}
  const partner=civilizationStateFor(partnerName),now=Date.now();
  source.diplomacyPartners.push(partnerName);partner.diplomacyPartners.push(currentPlanet);
  source.research=Math.min(999999,source.research+5);partner.research=Math.min(999999,partner.research+5);
  source.prosperity=Math.min(100,source.prosperity+3);partner.prosperity=Math.min(100,partner.prosperity+3);
  source.events.unshift({time:now,text:'Diplomatic alliance formed with '+partnerName});partner.events.unshift({time:now,text:'Diplomatic alliance formed with '+currentPlanet});
  source.events=source.events.slice(0,8);partner.events=partner.events.slice(0,8);source.lastUpdated=partner.lastUpdated=now;
  updateLifePanel(currentPlanet);saveUniverse();toast('Союз заключён · '+currentPlanet+' ↔ '+partnerName);
}
function addLifeFigures(name,planet){
  const profile=lifeProfileFor(name),group=new THREE.Group();group.name='Inhabitants · '+name;
  const colors=profile.kind==='human'?[0xd9e4f2,0x9dc4df,0xe1b78a]:profile.kind==='robot'?[0xa8c6d6,0x8199aa,0xc1d4df]:profile.kind==='deity'?[0xc8a5ff,0x91dcff,0xffd58d]:profile.kind==='gas'?[0xb3a5ff,0x7dd7ed,0xe6b8ff]:profile.kind==='ice'?[0xaeeeff,0xd3eaff,0x8db7ef]:[0x8de4d8,0xb7a4ff,0xe6b9ff];
  const animated=[];
  for(let i=0;i<3;i++){
    const figure=new THREE.Group(),color=colors[i],divine=profile.kind==='deity',robot=profile.kind==='robot',alien=profile.kind==='alien'||profile.kind==='gas'||profile.kind==='ice',scale=divine?.58:.34;
    const skin=new THREE.MeshStandardMaterial({color:robot?0xc9d9e8:alien?color:0xe9d9cf,roughness:.7,emissive:divine?color:0x000000,emissiveIntensity:divine?.45:0});
    const bodyMat=new THREE.MeshStandardMaterial({color,roughness:.65,emissive:color,emissiveIntensity:divine?.7:.12});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.13*scale,.18*scale,.48*scale,8),bodyMat);body.position.y=.36*scale;figure.add(body);
    const head=new THREE.Mesh(robot?new THREE.BoxGeometry(.27*scale,.25*scale,.24*scale):new THREE.SphereGeometry(.16*scale,12,10),skin);head.position.y=.72*scale;figure.add(head);
    const eyeMat=new THREE.MeshBasicMaterial({color:divine?0xffffff:0x172033});
    for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.025*scale,6,6),eyeMat);eye.position.set(side*.055*scale,.75*scale,.13*scale);figure.add(eye)}
    if(alien){for(const side of [-1,1]){const antenna=new THREE.Mesh(new THREE.ConeGeometry(.035*scale,.22*scale,6),bodyMat);antenna.position.set(side*.09*scale,.91*scale,0);antenna.rotation.z=side*-.22;figure.add(antenna)}}
    const armPivots=[];
    for(const side of [-1,1]){const pivot=new THREE.Group();pivot.position.set(side*.16*scale,.55*scale,0);const arm=new THREE.Mesh(new THREE.CylinderGeometry(.045*scale,.055*scale,.3*scale,6),bodyMat);arm.position.y=-.13*scale;pivot.add(arm);pivot.rotation.z=side*-.12;figure.add(pivot);armPivots.push(pivot)}
    const legPivots=[];
    for(const side of [-1,1]){const pivot=new THREE.Group();pivot.position.set(side*.07*scale,.19*scale,0);const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045*scale,.05*scale,.24*scale,6),new THREE.MeshStandardMaterial({color:0x65738a,roughness:1}));leg.position.y=-.12*scale;pivot.add(leg);figure.add(pivot);legPivots.push(pivot)}
    let halo=null,aura=null;
    if(divine){
      aura=new THREE.Mesh(new THREE.SphereGeometry(.48*scale,12,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.13,depthWrite:false}));aura.position.y=.4*scale;figure.add(aura);
      halo=new THREE.Mesh(new THREE.TorusGeometry(.34*scale,.018*scale,6,32),new THREE.MeshBasicMaterial({color:0xffe6ad,transparent:true,opacity:.85}));halo.position.y=1.04*scale;halo.rotation.x=Math.PI/2.5;figure.add(halo);
      const crown=new THREE.Mesh(new THREE.ConeGeometry(.16*scale,.2*scale,6),new THREE.MeshBasicMaterial({color:0xffe6ad,transparent:true,opacity:.9}));crown.position.y=.99*scale;figure.add(crown);
    }
    const angle=i/3*Math.PI*2+.4,lat=.18+(i%2)*.12,rad=planet.radius*1.025;
    figure.position.set(Math.cos(angle)*Math.cos(lat)*rad,Math.sin(lat)*rad,Math.sin(angle)*Math.cos(lat)*rad);
    figure.lookAt(figure.position.clone().multiplyScalar(2));group.add(figure);
    animated.push({figure,armPivots,legPivots,halo,aura,angle,lat,rad,divine,phase:i*2.1,scale});
  }
  group.userData.animatedFigures=animated;planet.group.add(group);planet.lifeGroup=group;
}
function mergeSolarSystemPlanets(data){
  const copy=JSON.parse(JSON.stringify(data));const present=new Set(copy.planets.map(p=>p.name));
  solarSystemDefinitions.forEach(def=>{if(!present.has(def.name))copy.planets.push({...def,color:'#'+new THREE.Color(def.color).getHexString()})});
  copy.unlocked=Array.isArray(copy.unlocked)?[...new Set(['Earth',...copy.unlocked])]:['Earth','Mars'];
  return copy;
}
function createSolarSystem(){
  solarSystemDefinitions.forEach(def=>{if(!planets[def.name])makePlanet(def.name,def)});
}
function createPlanetSurfaceTexture(baseColor,seed=1){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');const base=new THREE.Color(baseColor);const r=Math.round(base.r*255),g=Math.round(base.g*255),b=Math.round(base.b*255);ctx.fillStyle='rgb('+r+','+g+','+b+')';ctx.fillRect(0,0,1024,512);let state=seed>>>0;const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296};for(let i=0;i<360;i++){const x=rand()*1024,y=rand()*512,rx=12+rand()*92,ry=4+rand()*34,light=rand()>.48;const grad=ctx.createRadialGradient(x-rx*.12,y-ry*.18,1,x,y,rx);grad.addColorStop(0,light?'rgba(255,255,255,.22)':'rgba(0,0,0,.27)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);ctx.translate(-x,-y);ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,rx,0,Math.PI*2);ctx.fill();ctx.restore()}for(let i=0;i<46;i++){const x=rand()*1024,y=rand()*512,rx=5+rand()*23,ry=rx*(.55+rand()*.35);ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);const radius=rx;const rim=ctx.createRadialGradient(0,0,radius*.48,0,0,radius);rim.addColorStop(0,'rgba(0,0,0,.34)');rim.addColorStop(.68,'rgba(0,0,0,.22)');rim.addColorStop(.84,'rgba(255,255,255,.25)');rim.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=rim;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.restore()}for(let i=0;i<12;i++){const x=rand()*1024,y=rand()*512,angle=rand()*Math.PI*2,length=35+rand()*95;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeStyle='rgba(20,18,24,.12)';ctx.lineWidth=1+rand()*2;ctx.beginPath();ctx.moveTo(-length*.5,0);ctx.lineTo(-length*.18,-2-rand()*3);ctx.lineTo(length*.12,1+rand()*3);ctx.lineTo(length*.5,0);ctx.stroke();ctx.restore()}for(let i=0;i<34000;i++){const alpha=rand()*.11;ctx.fillStyle=rand()>.5?'rgba(255,255,255,'+alpha+')':'rgba(0,0,0,'+alpha+')';ctx.fillRect(rand()*1024,rand()*512,1+rand()*2,1+rand()*2)}const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.RepeatWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;texture.anisotropy=8;return texture}
function makePlanet(name,opts={}){const g=new THREE.Group();const radius=opts.radius||2.4;const surface=createPlanetSurfaceTexture(opts.color||0x347eb2,[...name].reduce((v,ch)=>v*31+ch.charCodeAt(0),7));const mat=new THREE.MeshStandardMaterial({color:0xffffff,map:surface,bumpMap:surface,bumpScale:.075,roughness:.9,metalness:.012,emissive:opts.emissive||0x071323,emissiveIntensity:.2});const body=new THREE.Mesh(new THREE.SphereGeometry(radius,96,72),mat);g.add(body);const hasClouds=!!opts.clouds;const cloud=new THREE.Mesh(new THREE.SphereGeometry(radius*1.014,64,48),new THREE.MeshStandardMaterial({color:0xe4f0ff,transparent:true,opacity:hasClouds?.17:0,roughness:1,depthWrite:false}));g.add(cloud);const atmosphereColor=new THREE.Color(opts.atmosphereColor||0x6daeff);const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(radius*1.052,64,48),new THREE.ShaderMaterial({uniforms:{uColor:{value:atmosphereColor},uOpacity:{value:.52}},vertexShader:'varying vec3 vNormal; varying vec3 vViewPosition; void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.0);vViewPosition=-mvPosition.xyz;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mvPosition;}',fragmentShader:'uniform vec3 uColor; uniform float uOpacity; varying vec3 vNormal; varying vec3 vViewPosition; void main(){float rim=pow(1.0-max(dot(normalize(vNormal),normalize(vViewPosition)),0.0),2.35);gl_FragColor=vec4(uColor,uOpacity*rim);}',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.FrontSide}));g.add(atmosphere);const damageGroup=new THREE.Group();damageGroup.name='planet-damage-scars';g.add(damageGroup);let ringMesh=null;if(opts.ring){ringMesh=new THREE.Mesh(new THREE.RingGeometry(radius*1.35,radius*2.05,128),new THREE.MeshStandardMaterial({color:0xd9c69d,side:THREE.DoubleSide,transparent:true,opacity:.68,roughness:.92,metalness:.08}));ringMesh.rotation.x=Math.PI/2.35;g.add(ringMesh)}g.position.set(...(opts.position||[0,0,0]));scene.add(g);planets[name]={group:g,body,cloud,atmosphere,damageGroup,ringMesh,radius,hasClouds,hasRing:!!opts.ring,customCreated:!!opts.customCreated,orbit:opts.orbit&&typeof opts.orbit.starName==='string'?{starName:opts.orbit.starName,radius:THREE.MathUtils.clamp(Number(opts.orbit.radius)||8,1,100),speed:THREE.MathUtils.clamp(Number(opts.orbit.speed)||.008,.0001,.03),inclination:THREE.MathUtils.clamp(Number(opts.orbit.inclination)||0,-90,90),phase:Number.isFinite(opts.orbit.phase)?opts.orbit.phase:0}:null,orbitGuide:null,base:new THREE.Color(opts.color||0x347eb2)};addLifeFigures(name,planets[name]);addCivilizationSites(name,planets[name]);syncPlanetDamageVisual(name);return planets[name]}
function clearPlanetOrbitGuide(planet){if(!planet?.orbitGuide)return;scene.remove(planet.orbitGuide);planet.orbitGuide.geometry.dispose();planet.orbitGuide.material.dispose();planet.orbitGuide=null}
function syncPlanetOrbitGuide(planet){
 clearPlanetOrbitGuide(planet);if(!planet?.orbit)return;
 const star=createdStars.find(item=>item.name===planet.orbit.starName);if(!star){planet.orbit=null;return}
 const points=[];for(let i=0;i<128;i++){const a=i/128*Math.PI*2;points.push(new THREE.Vector3(Math.cos(a)*planet.orbit.radius,0,Math.sin(a)*planet.orbit.radius))}
 const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x9c8bdf,transparent:true,opacity:.22,depthWrite:false}));
 line.position.copy(star.orb.position);line.rotation.x=planet.orbit.inclination*Math.PI/180;scene.add(line);planet.orbitGuide=line;
}
function configurePlanetOrbit(name=currentPlanet,opts={}){
 const planet=planets[name];if(!planet)return false;
 const starName=typeof opts.starName==='string'&&opts.starName?opts.starName:null;
 if(starName&&!createdStars.some(item=>item.name===starName))return false;
 if(!starName){planet.orbit=null;clearPlanetOrbitGuide(planet);saveUniverse();populatePlanetEditor();toast('Орбита отключена · планета остаётся на месте');return true}
 const radius=Number(opts.radius),speed=Number(opts.speed),inclination=Number(opts.inclination),star=createdStars.find(item=>item.name===starName);
 if(![radius,speed,inclination].every(Number.isFinite)||radius<1||radius>100||speed<.0001||speed>.03||inclination< -90||inclination>90)return false;
 const delta=planet.group.position.clone().sub(star.orb.position),phase=Number.isFinite(opts.phase)?opts.phase:Math.atan2(delta.z,delta.x);
 planet.orbit={starName,radius,speed,inclination,phase};syncPlanetOrbitGuide(planet);
 const angle=phase;planet.group.position.set(star.orb.position.x+Math.cos(angle)*radius,star.orb.position.y+Math.sin(angle)*Math.sin(inclination*Math.PI/180)*radius,star.orb.position.z+Math.sin(angle)*radius*Math.cos(inclination*Math.PI/180));
 saveUniverse();populatePlanetEditor();toast('Орбита планеты настроена и сохранена');return true;
}
createSolarSystem();objects=Object.keys(planets).length;
function addSatellite(owner=currentPlanet,opts={}){
  const planet=planets[owner];if(!planet){toast('Сначала выберите планету');return}
  const owned=satellites.filter(s=>s.owner===owner);if(owned.length>=5){toast('У этой планеты уже есть 5 спутников');return}
  const orbitRadius=THREE.MathUtils.clamp(Number(opts.orbitRadius)||Number(document.querySelector('#orbit-radius')?.value)||4,Math.max(planet.radius+1,2),18);
  const pivot=new THREE.Group();planet.group.add(pivot);
  const satelliteSize=THREE.MathUtils.clamp(Number(opts.size)||.48,.12,1.5);const mesh=new THREE.Mesh(new THREE.SphereGeometry(satelliteSize,28,28),new THREE.MeshStandardMaterial({color:opts.color||0xb8bdc9,roughness:1}));
  mesh.position.set(orbitRadius,0,0);pivot.add(mesh);if(opts.life==='lunar-aliens')addLifeFigures('Moon',{group:mesh,radius:satelliteSize});
  const points=[];for(let i=0;i<=96;i++){const a=i/96*Math.PI*2;points.push(new THREE.Vector3(Math.cos(a)*orbitRadius,0,Math.sin(a)*orbitRadius))}
  const guide=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xb4a8ff,transparent:true,opacity:showOrbits?.36:0,depthWrite:false}));
  planet.group.add(guide);
  const record={owner,name:typeof opts.name==='string'?opts.name:'Спутник',life:opts.life||null,pivot,mesh,guide,orbitRadius,speed:THREE.MathUtils.clamp(Math.abs(Number(opts.speed))||THREE.MathUtils.randFloat(.004,.012),.001,.03)};
  pivot.rotation.y=Number.isFinite(Number(opts.phase))?Number(opts.phase):Math.random()*Math.PI*2;satellites.push(record);objects++;updateSatelliteHud();updateHud();populateSatelliteEditor();if(!opts.silent)toast((opts.name||'Спутник')+' добавлен на орбиту '+owner);return record;
}
function removeSatellite(){
  const index=satellites.map(s=>s.owner).lastIndexOf(currentPlanet);if(index<0){toast('Вокруг этой планеты нет спутников');return}
  const s=satellites[index];disposeObjectTree(s.pivot);disposeObjectTree(s.guide);satellites.splice(index,1);objects=Math.max(Object.keys(planets).length,objects-1);updateSatelliteHud();updateHud();toast('Спутник удалён');
}
function disposeObjectTree(root){
  if(!root)return;
  root.traverse(object=>{
    object.geometry?.dispose();
    if(object.material){
      const materials=Array.isArray(object.material)?object.material:[object.material];
      materials.forEach(material=>{
        material.map?.dispose();
        material.alphaMap?.dispose();
        material.dispose();
      });
    }
  });
  root.parent?.remove(root);
}
function clearSatellites(){satellites.forEach(s=>{disposeObjectTree(s.pivot);disposeObjectTree(s.guide)});satellites=[];updateSatelliteHud()}
function updateSatelliteHud(){const count=satellites.filter(s=>s.owner===currentPlanet).length;const el=document.querySelector('#satellite-count');if(el)el.textContent=count+' / 5 спутников';const btn=document.querySelector('#add-moon');if(btn)btn.innerHTML='<span>☾</span> Добавить спутник <kbd>＋</kbd>';populateSatelliteEditor()}
function populateSatelliteEditor(){
 const select=document.querySelector('#satellite-select');if(!select)return;
 const owned=satellites.filter(item=>item.owner===currentPlanet);select.replaceChildren();
 owned.forEach((item,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=(item.name||'Спутник')+' · '+(index+1);select.append(option)});
 const has=owned.length>0;['satellite-select','satellite-orbit-edit','satellite-speed-edit','satellite-size-edit','satellite-color-edit','apply-satellite'].forEach(id=>{const el=document.getElementById(id);if(el)el.disabled=!has});
 if(has){const item=owned[Math.min(Number(select.value)||0,owned.length-1)];select.value=String(Math.min(Number(select.value)||0,owned.length-1));document.querySelector('#satellite-orbit-edit').value=item.orbitRadius;document.querySelector('#satellite-speed-edit').value=Math.round(item.speed*1000);document.querySelector('#satellite-size-edit').value=item.mesh.geometry.parameters.radius;document.querySelector('#satellite-color-edit').value='#'+item.mesh.material.color.getHexString()}
}
function applySatelliteEdits(){
 const owned=satellites.filter(item=>item.owner===currentPlanet),item=owned[Number(document.querySelector('#satellite-select').value)];
 if(!item)return false;
 const orbit=Number(document.querySelector('#satellite-orbit-edit').value),speed=Number(document.querySelector('#satellite-speed-edit').value)/1000,size=Number(document.querySelector('#satellite-size-edit').value),color=document.querySelector('#satellite-color-edit').value,planet=planets[currentPlanet];
 if(![orbit,speed,size].every(Number.isFinite)||orbit<planet.radius+1||orbit>24||speed<.001||speed>.03||size<.12||size>1.5){toast('Проверьте параметры орбиты и спутника');return false}
 item.orbitRadius=orbit;item.speed=speed;item.mesh.geometry.dispose();item.mesh.geometry=new THREE.SphereGeometry(size,28,28);item.mesh.material.color.set(color);item.mesh.position.set(orbit,0,0);
 item.guide.geometry.dispose();const points=[];for(let i=0;i<=96;i++){const angle=i/96*Math.PI*2;points.push(new THREE.Vector3(Math.cos(angle)*orbit,0,Math.sin(angle)*orbit))}item.guide.geometry=new THREE.BufferGeometry().setFromPoints(points);
 saveUniverse();populateSatelliteEditor();toast('Орбита и параметры спутника сохранены');return true;
}
function addMoon(){addSatellite(currentPlanet)}
function removeMoon(){removeSatellite()}
function toggleOrbitGuides(){showOrbits=!showOrbits;satellites.forEach(s=>s.guide.material.opacity=showOrbits?.36:0);document.querySelector('#toggle-orbits').textContent=showOrbits?'◎ Hide orbital paths':'◎ Show orbital paths';toast(showOrbits?'Орбиты показаны':'Орбиты скрыты')}

const debris=[];function clearDebris(){debris.forEach(({mesh})=>{scene.remove(mesh);disposeProjectileTrail(mesh);mesh.geometry.dispose();const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];materials.forEach(material=>material.dispose())});debris.length=0}
function addAsteroid(position,style='rock'){const presets={rock:{geometry:()=>new THREE.IcosahedronGeometry(THREE.MathUtils.randFloat(.22,.62),1),color:0x8c8790,roughness:1,flat:true},comet:{geometry:()=>new THREE.SphereGeometry(.38,20,16),color:0x8cecff,roughness:.22},plasma:{geometry:()=>new THREE.SphereGeometry(.42,24,18),color:0xff7be8,roughness:.18,emissive:0x8b1a78},gravity:{geometry:()=>new THREE.TorusGeometry(.42,.12,10,24),color:0x9b7cff,roughness:.3},crystal:{geometry:()=>new THREE.OctahedronGeometry(.48,1),color:0x8affdb,roughness:.2},star:{geometry:()=>new THREE.DodecahedronGeometry(.42,1),color:0xffd77b,roughness:.16,emissive:0x9b5b12}};const preset=presets[style]||presets.rock,material=new THREE.MeshStandardMaterial({color:preset.color,roughness:preset.roughness,flatShading:!!preset.flat,emissive:preset.emissive||0x000000,emissiveIntensity:preset.emissive?.35:0,metalness:style==='crystal'?.42:.08});const mesh=new THREE.Mesh(preset.geometry(),material);mesh.position.copy(position||new THREE.Vector3(THREE.MathUtils.randFloat(-13,13),THREE.MathUtils.randFloat(-7,7),THREE.MathUtils.randFloat(-13,13)));mesh.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);scene.add(mesh);debris.push({mesh,spin:new THREE.Vector3(Math.random()*.01,Math.random()*.015,Math.random()*.01)});objects++;updateHud();return mesh}
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let beam=null,flash=0;let weaponTarget='';let manualWeaponArmed='';let manualAimPoint=null;let manualAimMarker=null;
const selectionHalo=new THREE.Mesh(new THREE.TorusGeometry(1.16,.018,8,96),new THREE.MeshBasicMaterial({color:0xc9bdff,transparent:true,opacity:.9,depthWrite:false}));selectionHalo.rotation.x=Math.PI/2;selectionHalo.visible=false;
let moveMode=false,dragState=null;const defaultAutoRotate=controls.autoRotate;
function pulse(){if(beam)scene.remove(beam);const targetName=planets[weaponTarget]&&!destroyedPlanets.has(weaponTarget)?weaponTarget:currentPlanet,target=planets[targetName];if(!target||destroyedPlanets.has(targetName))return false;const from=camera.position.clone(),to=manualAimPoint?.clone()||target.group.position.clone(),geo=new THREE.BufferGeometry().setFromPoints([from,to]);beam=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xb7a5ff,transparent:true,opacity:1}));scene.add(beam);flash=1;energy=Math.max(0,energy-(progressionResearch.includes('Энергетические технологии')?5:8));updateHud();toast('Энергетический луч направлен · ожидается попадание');setTimeout(()=>{if(beam){scene.remove(beam);beam.geometry.dispose();beam.material.dispose();beam=null}recordWeaponImpact(targetName,'Энергетический луч','star')},420);return true}
function launchAsteroid(){weaponTarget=currentPlanet;return launchWeapon('Астероид')}
const weaponYield={'Астероид':{damage:18,population:10,reward:1.1},'Ледяная комета':{damage:22,population:28,reward:1.25},'Энергетический луч':{damage:100,population:100,reward:.72},'Плазменная сфера':{damage:32,population:45,reward:1.35},'Гравитационная волна':{damage:38,population:60,reward:1.55},'Метеоритный рой':{damage:28,population:20,reward:1.45},'Кристаллический импульс':{damage:34,population:55,reward:1.7},'Звёздный разряд':{damage:55,population:30,reward:2.1}};
function syncPlanetDamageVisual(targetName){
 const p=planets[targetName],record=planetaryDamageState[targetName];if(!p||!record)return;
 const damage=Math.max(0,Math.min(100,Number(record.damage)||0)),hits=Math.max(0,Math.min(18,Math.floor(Number(record.impacts)||0)));
 p.body.material.emissive.set(damage>65?0x8b211d:damage>30?0x57251b:0x241d19);
 p.body.material.emissiveIntensity=.24+damage/100*.95;
 p.body.material.roughness=Math.max(.55,.88-damage/400);
 p.cloud.material.opacity=p.hasClouds?Math.max(.025,.13-damage/1200):0;
 if(p.damageGroup){
  while(p.damageGroup.children.length){const child=p.damageGroup.children[0];p.damageGroup.remove(child);child.geometry?.dispose();child.material?.dispose()}
  const seed=[...targetName].reduce((n,ch)=>n*31+ch.charCodeAt(0),17)>>>0;let state=seed;
  const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296};
  for(let i=0;i<Math.ceil(hits*1.25);i++){
   const u=rand()*Math.PI*2,v=Math.acos(2*rand()-1),dir=new THREE.Vector3(Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u));
   const tangent=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0));if(tangent.length()<.05)tangent.set(1,0,0);tangent.normalize();
   const bitangent=new THREE.Vector3().crossVectors(dir,tangent).normalize(),length=p.radius*(.12+damage/100*.22),points=[];
   for(let j=0;j<5;j++){const t=j/4,offset=(rand()-.5)*length*.55;const point=dir.clone().multiplyScalar(p.radius*1.006).addScaledVector(tangent,(t-.5)*length).addScaledVector(bitangent,offset);points.push(point)}
   const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:damage>65?0xff563e:0xffa16b,transparent:true,opacity:.48+damage/220,depthWrite:false}));
   p.damageGroup.add(line);
  }
 }
}
function recordWeaponImpact(targetName,weaponName,effect='rock'){const impactSounds={'Астероид':'impactAsteroid','Ледяная комета':'impactComet','Энергетический луч':'impactStar','Плазменная сфера':'impactPlasma','Гравитационная волна':'impactGravity','Метеоритный рой':'impactSwarm','Кристаллический импульс':'impactCrystal','Звёздный разряд':'impactStar'};window.COSMOS_AUDIO?.play(impactSounds[weaponName]||'impact');const stat=weaponStat(weaponName);stat.hits++;const profile=weaponYield[weaponName]||weaponYield['Астероид'],record=planetaryDamageState[targetName]||(planetaryDamageState[targetName]={damage:0,populationDamage:0,earned:0,impacts:0}),civilization=civilizationStateFor(targetName);if(!Number.isFinite(record.initialSettlements))record.initialSettlements=Math.max(0,Number(civilization.settlements)||0);record.damage=Math.min(100,record.damage+profile.damage);record.populationDamage=Math.min(100,record.populationDamage+profile.population);record.earned+=1+profile.damage*profile.reward;record.impacts++;stat.damage+=profile.damage;stat.population+=profile.population;stat.earned+=1+profile.damage*profile.reward;saveWeaponStatistics();syncPlanetDamageVisual(targetName);const initialPopulation=Math.max(1,Number(record.initialPopulation)||Number(civilization.population)||1200);record.initialPopulation=initialPopulation;civilization.population=Math.max(0,Math.floor(initialPopulation*(1-record.populationDamage/100)));if(record.populationDamage>=100)civilization.population=0;const survivingSettlements=civilization.population<=0?0:Math.max(1,Math.ceil(record.initialSettlements*(1-record.populationDamage/100)));if(civilization.settlements!==survivingSettlements){civilization.settlements=survivingSettlements;rebuildCivilizationSites(targetName);civilization.events.unshift({time:Date.now(),text:civilization.population<=0?'All settlements were abandoned':'Settlement network reduced to '+survivingSettlements+' active site'+(survivingSettlements===1?'':'s')});civilization.events=civilization.events.slice(0,8)}try{localStorage.setItem('cosmos-destruction-state-v1',JSON.stringify(planetaryDamageState))}catch{}queueAutosave();updateLifePanel(targetName);renderDestroyerConsole();const completed=record.damage>=100||civilization.population<=0;if(completed)return destroyPlanet(targetName,effect,Math.round(record.earned));toast('Попадание: '+weaponName+' · разрушено '+Math.round(record.damage)+'% · жителей '+civilization.population.toLocaleString('ru-RU'));return true}
let destructionBursts=0;function destroyPlanet(targetName=currentPlanet,effect='rock',rewardOverride=0){const p=planets[targetName];if(!p||destroyedPlanets.has(targetName))return false;window.COSMOS_AUDIO?.play('destroy');destroyedPlanets.add(targetName);destructionBursts++;const presets={rock:{count:32,color:0xffa06b,emissive:0x35131b,life:2400,speed:.22},comet:{count:26,color:0x8cecff,emissive:0x16465b,life:2800,speed:.18},plasma:{count:44,color:0xff68e8,emissive:0x68135a,life:2100,speed:.32},gravity:{count:30,color:0x9b7cff,emissive:0x302064,life:3000,speed:.12},crystal:{count:38,color:0x8affdb,emissive:0x155c4a,life:2600,speed:.24},star:{count:36,color:0xffd77b,emissive:0x69400e,life:2200,speed:.28}};const preset=presets[effect]||presets.rock,center=p.group.position.clone(),shards=preset.count;for(let i=0;i<shards;i++){const direction=new THREE.Vector3(THREE.MathUtils.randFloat(-1,1),THREE.MathUtils.randFloat(-1,1),THREE.MathUtils.randFloat(-1,1)).normalize(),radius=p.radius*THREE.MathUtils.randFloat(.1,.32),geometry=effect==='crystal'?new THREE.OctahedronGeometry(radius,0):effect==='plasma'?new THREE.TetrahedronGeometry(radius,0):i%3===0?new THREE.TetrahedronGeometry(radius,0):new THREE.IcosahedronGeometry(radius,0),material=new THREE.MeshStandardMaterial({color:p.body.material.color.clone().lerp(new THREE.Color(preset.color),.58),roughness:.7,emissive:preset.emissive,emissiveIntensity:.55,flatShading:true}),mesh=new THREE.Mesh(geometry,material);mesh.position.copy(center).addScaledVector(direction,p.radius*THREE.MathUtils.randFloat(.65,1.05));mesh.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,Math.random()*Math.PI);scene.add(mesh);debris.push({mesh,spin:new THREE.Vector3(THREE.MathUtils.randFloat(-.08,.08),THREE.MathUtils.randFloat(-.08,.08),THREE.MathUtils.randFloat(-.08,.08)),velocity:direction.multiplyScalar(THREE.MathUtils.randFloat(preset.speed*.55,preset.speed)),expiresAt:performance.now()+preset.life,fragment:true,gravityCenter:center.clone()})}for(let wave=0;wave<3;wave++){const ring=new THREE.Mesh(new THREE.TorusGeometry(p.radius*(.92+wave*.16),.045+wave*.008,8,80),new THREE.MeshBasicMaterial({color:preset.color,transparent:true,opacity:.82-wave*.12,depthWrite:false}));ring.position.copy(center);ring.rotation.set(wave*.72,Math.PI/2+wave*.48,wave*.31);scene.add(ring);debris.push({mesh:ring,spin:new THREE.Vector3(.001+wave*.001,.012+wave*.004,0),expiresAt:performance.now()+850+wave*180,duration:850+wave*180,pulse:true,shockwave:true})}p.group.visible=false;flash=1.5;const reward=p.customCreated?0:grantGalaxyCredits(Math.max(0,Math.floor(Number(rewardOverride)||0)));energy=Math.max(0,energy-25);updateHud();refreshPlanetList();renderDestroyerConsole();saveUniverse();toast(reward?'Планета уничтожена · +'+reward+' монет':'Планета уничтожена · награда рассчитывается по орудию');if(reward)window.COSMOS_AUDIO?.play('reward');return true}
let lastWeaponEffect='';function launchWeapon(name){const soundMap={'Астероид':'asteroid','Ледяная комета':'comet','Энергетический луч':'star','Плазменная сфера':'plasma','Гравитационная волна':'gravity','Метеоритный рой':'swarm','Кристаллический импульс':'crystal','Звёздный разряд':'star'};const requested=planets[weaponTarget]&&!destroyedPlanets.has(weaponTarget)?weaponTarget:currentPlanet,targetName=planets[requested]&&!destroyedPlanets.has(requested)?requested:Object.keys(planets).find(n=>!destroyedPlanets.has(n)),p=planets[targetName];if(!p)return false;p.group.visible=true;const isManual=['Энергетический луч','Гравитационная волна','Кристаллический импульс'].includes(name);if(isManual&&!manualAimPoint){toast('Сначала выбери точку на планете');return false}window.COSMOS_AUDIO?.play(soundMap[name]||'launch');const target=manualAimPoint?manualAimPoint.clone():p.group.position.clone(),start=camera.position.clone();registerWeaponShot(name);const map={'Ледяная комета':'comet','Плазменная сфера':'plasma','Гравитационная волна':'gravity','Кристаллический импульс':'crystal','Звёздный разряд':'star','Метеоритный рой':'rock','Астероид':'rock'};const style=map[name]||'rock';lastWeaponEffect=name;if(name==='Энергетический луч'){pulse();manualAimPoint=null;if(manualAimMarker){scene.remove(manualAimMarker);manualAimMarker.geometry.dispose();manualAimMarker.material.dispose();manualAimMarker=null}return true}const profiles={'Астероид':{count:1,speed:.27,gravity:.0022,turn:0,acceleration:0,curve:0,drag:1,spread:1.5},'Ледяная комета':{count:1,speed:.23,gravity:.0027,turn:.002,acceleration:0,curve:0,drag:.998,spread:.9},'Плазменная сфера':{count:1,speed:.2,gravity:.0032,turn:.012,acceleration:.0018,curve:0,drag:1,spread:.45},'Гравитационная волна':{count:1,speed:.16,gravity:.0045,turn:.004,acceleration:0,curve:.0025,drag:.999,spread:.25},'Метеоритный рой':{count:5,speed:.31,gravity:.0025,turn:.003,acceleration:0,curve:0,drag:1,spread:1.8},'Кристаллический импульс':{count:3,speed:.29,gravity:.0038,turn:.015,acceleration:0,curve:0,drag:1,spread:.38},'Звёздный разряд':{count:1,speed:.46,gravity:.004,turn:.018,acceleration:.0025,curve:0,drag:1,spread:.2}};const profile=profiles[name]||profiles['Астероид'];for(let i=0;i<profile.count;i++){const offset=new THREE.Vector3(THREE.MathUtils.randFloat(-profile.spread,profile.spread),THREE.MathUtils.randFloat(-profile.spread,profile.spread),THREE.MathUtils.randFloat(-profile.spread,profile.spread));const origin=start.clone().add(offset),projectile=addAsteroid(origin,style),initialDirection=target.clone().sub(origin).normalize();projectile.userData.velocity=initialDirection.multiplyScalar(profile.speed);projectile.userData.projectile=true;projectile.userData.weaponName=name;projectile.userData.targetName=targetName;projectile.userData.weaponName=name;projectile.userData.impactStyle=style;projectile.userData.gravity=profile.gravity;projectile.userData.turnRate=profile.turn;projectile.userData.acceleration=profile.acceleration;projectile.userData.curve=profile.curve;projectile.userData.drag=profile.drag;projectile.userData.speedLimit=Math.min(.72,profile.speed+profile.acceleration*90+.12);projectile.userData.age=0;projectile.userData.aimPoint=target.clone();const trailColor=style==='comet'?0x8cecff:style==='plasma'?0xff68e8:style==='gravity'?0x9b7cff:style==='crystal'?0x8affdb:style==='star'?0xffd77b:0xffa06b;const trail=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,origin.clone().addScaledVector(initialDirection,-2.8)]),new THREE.LineBasicMaterial({color:trailColor,transparent:true,opacity:.72,depthWrite:false}));scene.add(trail);projectile.userData.trail=trail;const record=debris.find(item=>item.mesh===projectile);if(record)record.projectile=true}manualAimPoint=null;if(manualAimMarker){scene.remove(manualAimMarker);manualAimMarker.geometry.dispose();manualAimMarker.material.dispose();manualAimMarker=null}updateHud();toast(name+' запущено · снаряд летит к планете');return true}
function createPlanetLegacy(){const name='Планета-'+(Object.keys(planets).length+1);const p=makePlanet(name,{color:new THREE.Color().setHSL(Math.random(),.55,.55),radius:THREE.MathUtils.randFloat(1,2),position:[THREE.MathUtils.randFloat(-17,17),THREE.MathUtils.randFloat(-8,8),THREE.MathUtils.randFloat(-18,18)]});unlocked.add(name);objects++;selectPlanet(name);updateHud();toast('Новый мир появился в вашей вселенной')}
function createStar(opts={}){if(createdStars.length>=100){toast('Достигнут предел звёзд (100)');return false}const id=starSequence+1,requestedName=typeof opts.name==='string'?opts.name.trim():'',name=requestedName||'Звезда-'+id;if(name.length>24||/[<>\u0000-\u001f\u007f]/.test(name)||createdStars.some(star=>star.name.toLowerCase()===name.toLowerCase())){toast('Название звезды пустое, слишком длинное или уже занято');return false}const size=opts.size===undefined?.5:Number(opts.size),brightness=opts.brightness===undefined?1:Number(opts.brightness);if(!Number.isFinite(size)||size<.15||size>1.8||!Number.isFinite(brightness)||brightness<.2||brightness>3){toast('Размер звезды должен быть 0,15–1,8, яркость — 0,2–3');return false}if(opts.position!==undefined&&(!Array.isArray(opts.position)||opts.position.length!==3||!opts.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=100))){toast('Координаты звезды должны быть в диапазоне от −100 до 100');return false}if(opts.binary!=null&&(!opts.binary||!Array.isArray(opts.binary.center)||opts.binary.center.length!==3||!opts.binary.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)||!Number.isFinite(opts.binary.radius)||opts.binary.radius<1||opts.binary.radius>12||!Number.isFinite(opts.binary.speed)||opts.binary.speed<.002||opts.binary.speed>.04||![-1,1].includes(opts.binary.side)||!Number.isFinite(opts.binary.phase))){toast('Некорректная орбита двойной звезды');return false}let color;try{color=new THREE.Color(opts.color||'#dcd4ff')}catch{toast('Некорректный цвет звезды');return false}const position=opts.position||[THREE.MathUtils.randFloat(-20,20),THREE.MathUtils.randFloat(-12,12),THREE.MathUtils.randFloat(-20,20)];starSequence=id;const orb=new THREE.Mesh(new THREE.SphereGeometry(size,28,28),new THREE.MeshBasicMaterial({color}));orb.position.set(...position);const glow=new THREE.Mesh(new THREE.SphereGeometry(size*2.7,24,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.13*brightness,depthWrite:false}));glow.position.copy(orb.position);const light=createdStars.filter(x=>x.light).length<10?new THREE.PointLight(color,18*brightness,32,1.7):null;if(light){light.position.copy(orb.position);scene.add(light)}scene.add(orb,glow);const record={id,name,orb,glow,light,size,brightness,color:'#'+color.getHexString(),binary:opts.binary&&typeof opts.binary==='object'?{center:opts.binary.center.slice(),radius:opts.binary.radius,speed:opts.binary.speed,phase:opts.binary.phase,side:opts.binary.side}:null};createdStars.push(record);refreshOrbitStarSelectors();objects++;updateHud();selectStar(id);if(!isSwitchingGalaxy)saveUniverse();toast(name+' создана · система расширена');return record}
function createBinaryStarSystem(opts={}){const center=Array.isArray(opts.center)&&opts.center.length===3&&opts.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)?opts.center:[0,0,0];const radius=Number(opts.radius??3),speed=Number(opts.speed??.012),size=Number(opts.size??.55),brightness=Number(opts.brightness??1.2);const base=typeof opts.name==='string'&&opts.name.trim()?opts.name.trim():'Двойная-'+(starSequence+1);if(base.length>18||createdStars.some(s=>[base+' A',base+' B'].some(n=>s.name.toLowerCase()===n.toLowerCase()))||createdStars.length>97||!Number.isFinite(radius)||radius<1||radius>12||!Number.isFinite(speed)||speed<.002||speed>.04||!Number.isFinite(size)||size<.15||size>1.8||!Number.isFinite(brightness)||brightness<.2||brightness>3){toast('Проверьте параметры двойной звезды');return false}let colorA,colorB;try{colorA=new THREE.Color(opts.colorA||'#ffd18a');colorB=new THREE.Color(opts.colorB||'#8fc8ff')}catch{toast('Некорректный цвет двойной звезды');return false}const phase=0,positions=[[-radius,0,0],[radius,0,0]],names=[base+' A',base+' B'],colors=[colorA,colorB],records=[];for(let i=0;i<2;i++){const binary={center:center.slice(),radius,speed,phase,side:i===0?-1:1};const record=createStar({name:names[i],color:'#'+colors[i].getHexString(),size:size*(i===0?1:.82),brightness,position:[center[0]+positions[i][0],center[1],center[2]],binary});if(!record){records.forEach(item=>removeCreatedStar(item.id));return false}records.push(record)}saveUniverse();toast('Двойная звезда создана · '+base);return {name:base,stars:records.map(s=>s.name)}}
function refreshOrbitStarSelectors(){['#comet-star','#belt-star'].forEach(selector=>{const el=document.querySelector(selector);if(!el)return;const value=el.value;el.innerHTML='<option value="">Свободный центр</option>'+createdStars.map(star=>'<option value="'+star.name.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+star.name.replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</option>').join('');if(createdStars.some(star=>star.name===value))el.value=value})}
function makeCometOrbitGuide(comet){const points=[];for(let i=0;i<180;i++){const angle=i/180*Math.PI*2,e=comet.eccentricity||0,r=comet.radius*(1-e*e)/(1+e*Math.cos(angle)),tilt=comet.inclination*Math.PI/180;points.push(new THREE.Vector3(Math.cos(angle)*r,Math.sin(angle)*Math.sin(tilt)*r,Math.sin(angle)*Math.cos(tilt)*r))}const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:new THREE.Color(comet.color),transparent:true,opacity:.22,depthWrite:false}));line.position.set(...comet.center);scene.add(line);comet.orbitGuide=line}
function disposeSmallBody(item){if(!item)return;if(item.orbitGuide){scene.remove(item.orbitGuide);item.orbitGuide.geometry.dispose();item.orbitGuide.material.dispose()}scene.remove(item.group);item.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}})}
function clearSmallBodies(){createdComets.forEach(disposeSmallBody);asteroidBelts.forEach(disposeSmallBody);createdComets.length=0;asteroidBelts.length=0}
function createComet(opts={}){const name=typeof opts.name==='string'&&opts.name.trim()?opts.name.trim():'Комета-'+(createdComets.length+1),center=Array.isArray(opts.center)&&opts.center.length===3&&opts.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)?opts.center:[0,0,0],radius=Number(opts.radius??18),speed=Number(opts.speed??.009),size=Number(opts.size??.32),phase=Number(opts.phase??Math.random()*Math.PI*2),inclination=Number(opts.inclination??12),eccentricity=Number(opts.eccentricity??.42),starName=typeof opts.starName==='string'&&opts.starName.trim()?opts.starName.trim():null;if(name.length>24||createdComets.some(x=>x.name.toLowerCase()===name.toLowerCase())||createdComets.length>=100||!Number.isFinite(radius)||radius<3||radius>80||!Number.isFinite(speed)||speed<.001||speed>.05||!Number.isFinite(size)||size<.12||size>1.2||!Number.isFinite(phase)||!Number.isFinite(inclination)||Math.abs(inclination)>90||!Number.isFinite(eccentricity)||eccentricity<0||eccentricity>.85||(starName&&!createdStars.some(s=>s.name===starName))){toast('Проверьте параметры кометы и выбранную звезду');return false}let color;try{color=new THREE.Color(opts.color||'#b9e8ff')}catch{toast('Некорректный цвет кометы');return false}const group=new THREE.Group(),nucleus=new THREE.Mesh(new THREE.SphereGeometry(size,20,16),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.7,roughness:.7})),tail=new THREE.Mesh(new THREE.ConeGeometry(size*.72,size*7,16,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));tail.rotation.x=Math.PI/2;tail.position.z=-size*3.4;group.add(nucleus,tail);group.position.set(center[0]+Math.cos(phase)*radius,center[1],center[2]+Math.sin(phase)*radius);scene.add(group);const record={name,color:'#'+color.getHexString(),size,center:center.slice(),radius,speed,phase,inclination,eccentricity,starName,group,orbitGuide:null};makeCometOrbitGuide(record);createdComets.push(record);objects++;updateHud();if(!isSwitchingGalaxy)saveUniverse();toast(name+' добавлена');return record}
function createAsteroidBelt(opts={}){const name=typeof opts.name==='string'&&opts.name.trim()?opts.name.trim():'Пояс-'+(asteroidBelts.length+1),center=Array.isArray(opts.center)&&opts.center.length===3&&opts.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)?opts.center:[0,0,0],innerRadius=Number(opts.innerRadius??9),outerRadius=Number(opts.outerRadius??13),count=Math.floor(Number(opts.count??180)),tilt=Number(opts.tilt??8),speed=Number(opts.speed??.0025),starName=typeof opts.starName==='string'&&opts.starName.trim()?opts.starName.trim():null;if(name.length>24||asteroidBelts.some(x=>x.name.toLowerCase()===name.toLowerCase())||asteroidBelts.length>=30||!Number.isFinite(innerRadius)||!Number.isFinite(outerRadius)||innerRadius<2||outerRadius>90||outerRadius-innerRadius<1||!Number.isInteger(count)||count<40||count>600||!Number.isFinite(tilt)||Math.abs(tilt)>90||!Number.isFinite(speed)||speed<.0005||speed>.03||(starName&&!createdStars.some(s=>s.name===starName))){toast('Проверьте параметры пояса и выбранную звезду');return false}let color;try{color=new THREE.Color(opts.color||'#b9a98b')}catch{toast('Некорректный цвет пояса');return false}const group=new THREE.Group(),positions=new Float32Array(count*3),sizes=new Float32Array(count);let seed=Array.from(name).reduce((v,ch)=>(v*31+ch.charCodeAt(0))>>>0,19);const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};for(let i=0;i<count;i++){const angle=rand()*Math.PI*2,r=innerRadius+rand()*(outerRadius-innerRadius);positions[i*3]=Math.cos(angle)*r;positions[i*3+1]=(rand()-.5)*(outerRadius-innerRadius)*.12;positions[i*3+2]=Math.sin(angle)*r;sizes[i]=.035+rand()*.07}const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));const material=new THREE.PointsMaterial({color,size:.075,transparent:true,opacity:.82,depthWrite:false,sizeAttenuation:true});group.add(new THREE.Points(geometry,material));const innerGuide=new THREE.Mesh(new THREE.TorusGeometry(innerRadius,.018,4,128),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.2,depthWrite:false}));const outerGuide=new THREE.Mesh(new THREE.TorusGeometry(outerRadius,.018,4,128),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.2,depthWrite:false}));innerGuide.rotation.x=Math.PI/2;outerGuide.rotation.x=Math.PI/2;group.add(innerGuide,outerGuide);group.position.set(...center);group.rotation.x=tilt*Math.PI/180;scene.add(group);const record={name,center:center.slice(),innerRadius,outerRadius,count,color:'#'+color.getHexString(),tilt,speed,starName,group};asteroidBelts.push(record);objects++;updateHud();if(!isSwitchingGalaxy)saveUniverse();toast(name+' создан · '+count+' астероидов');return record}
function removeCreatedComet(name){const index=createdComets.findIndex(item=>item.name===name);if(index<0)return false;disposeSmallBody(createdComets[index]);createdComets.splice(index,1);objects=Math.max(0,objects-1);updateHud();if(!isSwitchingGalaxy)saveUniverse();toast('Комета удалена');return true}
function removeAsteroidBelt(name){const index=asteroidBelts.findIndex(item=>item.name===name);if(index<0)return false;disposeSmallBody(asteroidBelts[index]);asteroidBelts.splice(index,1);objects=Math.max(0,objects-1);updateHud();if(!isSwitchingGalaxy)saveUniverse();toast('Астероидный пояс удалён');return true}
function buildStarClusterVisual(record){
 if(record.visual){disposeObjectTree(record.visual);record.visual=null}
 const color=new THREE.Color(record.color||'#c5b5ff');
 let visual;
 if(record.shape==='ring'){visual=new THREE.Mesh(new THREE.TorusGeometry(record.spread,.035,6,72),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,depthWrite:false}));visual.rotation.x=Math.PI/2}
 else if(record.shape==='line'){const points=[new THREE.Vector3(-record.spread,0,0),new THREE.Vector3(record.spread,0,0)];visual=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,transparent:true,opacity:.22,depthWrite:false}))}
 else visual=new THREE.Mesh(new THREE.SphereGeometry(record.spread,20,14),new THREE.MeshBasicMaterial({color,wireframe:true,transparent:true,opacity:.075,depthWrite:false}));
 visual.position.set(...record.center);visual.name='star-cluster-'+record.name;visual.userData.starCluster=true;scene.add(visual);record.visual=visual;
}
function createStarCluster(opts={}){
 const count=Math.floor(Number(opts.count)||8),shape=['compact','spherical','ring','line'].includes(opts.shape)?opts.shape:'compact',spread=THREE.MathUtils.clamp(Number(opts.spread)||8,3,30);
 if(!Number.isInteger(count)||count<2||count>16||createdStars.length+count>100||starClusters.length>=20){toast('Проверьте размер скопления · максимум 16 звёзд и 20 скоплений');return false}
 const center=Array.isArray(opts.center)&&opts.center.length===3&&opts.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)?opts.center:[THREE.MathUtils.randFloat(-28,28),THREE.MathUtils.randFloat(-12,12),THREE.MathUtils.randFloat(-28,28)];
 const id=++starClusterSequence,name=typeof opts.name==='string'&&opts.name.trim()?opts.name.trim().slice(0,24):'Скопление-'+id;
 if(starClusters.some(item=>item.name.toLowerCase()===name.toLowerCase())){toast('Скопление с таким названием уже существует');return false}
 const color=new THREE.Color(opts.color||'#bbaaff'),members=[];
 const random=seededRandom((id*2654435761+count*97)>>>0);
 const previousSwitch=isSwitchingGalaxy;isSwitchingGalaxy=true;
 for(let i=0;i<count;i++){
  const angle=i/count*Math.PI*2+(random()-.5)*.45,u=random()*2-1,radial=shape==='ring'?spread*(.88+random()*.12):shape==='line'?spread*(i/(count-1)*2-1):shape==='compact'?spread*(.2+random()*.5):spread*Math.cbrt(random());
  const position=shape==='line'?[center[0]+radial,center[1]+(random()-.5)*spread*.12,center[2]+(random()-.5)*spread*.12]:[center[0]+Math.cos(angle)*radial,center[1]+(shape==='ring'?(random()-.5)*spread*.08:u*radial),center[2]+Math.sin(angle)*radial];
  const star=createStar({name:'Кластер-'+id+'-'+String(i+1).padStart(2,'0'),position,size:THREE.MathUtils.randFloat(.22,.62),color:'#'+color.clone().offsetHSL((random()-.5)*.12,(random()-.5)*.08,(random()-.5)*.18).getHexString(),brightness:THREE.MathUtils.randFloat(.65,1.45)});
  if(star)members.push(star.name);
 }
 isSwitchingGalaxy=previousSwitch;
 if(members.length!==count){
  const rollbackSwitch=isSwitchingGalaxy,previousSelection=selectedStarId;
  isSwitchingGalaxy=true;
  members.slice().reverse().forEach(starName=>{const star=createdStars.find(item=>item.name===starName);if(star){selectedStarId=star.id;removeStar()}});
  isSwitchingGalaxy=rollbackSwitch;
  selectedStarId=previousSelection;
  if(previousSelection&&createdStars.some(item=>item.id===previousSelection))selectStar(previousSelection);else selectPlanet(currentPlanet);
  objects=Object.keys(planets).length+createdStars.length+satellites.length;
  updateHud();saveUniverse();toast('Не удалось создать всё скопление · частично созданные звёзды отменены');return false
 }
 const record={name,stars:members,center:center.slice(),spread,shape,color:'#'+color.getHexString(),visual:null};
 starClusters.push(record);buildStarClusterVisual(record);starClusterSequence=Math.max(starClusterSequence,id);saveUniverse();toast(name+' создано · '+count+' звёзд');return {name,stars:members.slice(),shape,spread};
}
function removeStarCluster(name){
 const index=typeof name==='string'?starClusters.findIndex(item=>item.name===name):starClusters.length-1;
 if(index<0){toast('Нет скоплений для удаления');return false}
 const [record]=starClusters.splice(index,1);if(record.visual)disposeObjectTree(record.visual);
 const previousSwitch=isSwitchingGalaxy;isSwitchingGalaxy=true;
 record.stars.slice().forEach(starName=>{const star=createdStars.find(item=>item.name===starName);if(star){selectedStarId=star.id;removeStar()}})
 isSwitchingGalaxy=previousSwitch;saveUniverse();toast(record.name+' удалено вместе со звёздами');return true;
}
function syncStarClusterVisuals(){
 starClusters.forEach(record=>{
  const members=record.stars.map(name=>createdStars.find(star=>star.name===name)).filter(Boolean);if(!members.length)return;
  const center=new THREE.Vector3();members.forEach(star=>center.add(star.orb.position));center.divideScalar(members.length);record.center=center.toArray();if(record.visual)record.visual.position.copy(center);
 });
}
function restoreStarClusters(records){
 starClusters.length=0;starClusterSequence=0;if(!Array.isArray(records))return;
 records.slice(0,20).forEach(record=>{
  if(!record||typeof record.name!=='string'||record.name.length>24||!Array.isArray(record.stars)||record.stars.length<2||record.stars.length>16||new Set(record.stars).size!==record.stars.length||!Array.isArray(record.center)||record.center.length!==3||!record.center.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)||!Number.isFinite(record.spread)||record.spread<3||record.spread>30||!['compact','spherical','ring','line'].includes(record.shape)||starClusters.some(item=>item.name.toLowerCase()===record.name.toLowerCase()))return;
  if(record.stars.some(name=>!createdStars.some(star=>star.name===name)))return;
  const item={name:record.name,stars:record.stars.slice(),center:record.center.slice(),spread:record.spread,shape:record.shape,color:/^#[0-9a-f]{6}$/i.test(record.color)?record.color:'#bbaaff',visual:null};
  starClusters.push(item);buildStarClusterVisual(item);const match=item.name.match(/-(\d+)$/),memberMatch=item.stars[0]?.match(/^Кластер-(\d+)-/);if(match)starClusterSequence=Math.max(starClusterSequence,Number(match[1])||0);if(memberMatch)starClusterSequence=Math.max(starClusterSequence,Number(memberMatch[1])||0);
 });
}
function buildSystemNetworkVisual(record){if(record.visual)disposeObjectTree(record.visual);const points=[];record.stars.forEach(name=>{const star=createdStars.find(item=>item.name===name);if(star)points.push(star.orb.position.clone())});if(points.length<2){record.visual=null;return}const geometry=new THREE.BufferGeometry().setFromPoints(points);const material=new THREE.LineBasicMaterial({color:record.color,transparent:true,opacity:.48,depthWrite:false});const line=new THREE.Line(geometry,material);line.frustumCulled=false;scene.add(line);record.visual=line}
function syncSystemNetworks(){systemNetworks.forEach(record=>{if(!record.visual)return;const points=record.stars.map(name=>createdStars.find(item=>item.name===name)).filter(Boolean).map(star=>star.orb.position.clone());if(points.length<2)return;record.visual.geometry.dispose();record.visual.geometry=new THREE.BufferGeometry().setFromPoints(points)})}
function createSystemNetwork(opts={}){const name=typeof opts.name==='string'&&opts.name.trim()?opts.name.trim(): 'Объединение-'+(systemNetworkSequence+1),stars=Array.isArray(opts.stars)?[...new Set(opts.stars)]:[];if(name.length>24||/[<>]/.test(name)||stars.length<2||stars.length>20||stars.some(n=>!createdStars.some(s=>s.name===n))||systemNetworks.some(x=>x.name.toLowerCase()===name.toLowerCase())||systemNetworks.length>=20){toast('Выберите от 2 до 20 существующих звёзд и уникальное название');return false}const color=/^#[0-9a-f]{6}$/i.test(opts.color||'')?opts.color:'#bbaaff';const record={name,stars,color,visual:null};systemNetworks.push(record);systemNetworkSequence++;buildSystemNetworkVisual(record);saveUniverse();toast('Звёздные системы объединены: '+name);return {name,stars:stars.slice(),color}}
function restoreSystemNetworks(records){systemNetworks.length=0;systemNetworkSequence=0;if(!Array.isArray(records))return;records.slice(0,20).forEach(item=>{if(!item||typeof item.name!=='string'||item.name.length>24||!Array.isArray(item.stars)||item.stars.length<2||item.stars.length>20||new Set(item.stars).size!==item.stars.length||item.stars.some(n=>!createdStars.some(s=>s.name===n))||systemNetworks.some(x=>x.name.toLowerCase()===item.name.toLowerCase()))return;const record={name:item.name,stars:item.stars.slice(),color:/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#bbaaff',visual:null};systemNetworks.push(record);const match=item.name.match(/-(\\d+)$/);if(match)systemNetworkSequence=Math.max(systemNetworkSequence,Number(match[1])||0);buildSystemNetworkVisual(record)})}
function removeSystemNetwork(name){const index=systemNetworks.findIndex(item=>item.name===name);if(index<0)return false;const [record]=systemNetworks.splice(index,1);if(record.visual)disposeObjectTree(record.visual);saveUniverse();return true}
function setObjectTitle(name,type){const title=document.querySelector('#object-title');if(!title)return;title.replaceChildren(document.createTextNode(String(name)+' '));const tag=document.createElement('span');tag.className='object-tag';tag.textContent=type;title.append(tag)}
function selectStar(id){const s=createdStars.find(x=>x.id===id);if(!s)return;selectedStarId=id;const focus=s.orb.position.clone(),offset=camera.position.clone().sub(controls.target);if(offset.lengthSq()<.001)offset.set(0,9,24);offset.normalize().multiplyScalar(24);controls.target.copy(focus);camera.position.copy(focus).add(offset);controls.update();renderCreatorObjectList();const systemMembers=Object.values(planets).filter(planet=>planet.orbit?.starName===s.name).sort((a,b)=>a.orbit.radius-b.orbit.radius);const systemEditor=document.querySelector('#selected-system-editor');if(systemEditor){systemEditor.hidden=!systemMembers.length;if(systemMembers.length){document.querySelector('#edit-system-spacing').value=systemMembers.length>1?String(THREE.MathUtils.clamp(systemMembers[1].orbit.radius-systemMembers[0].orbit.radius,3,10)):'4.5';document.querySelector('#edit-system-inclination').value=String(THREE.MathUtils.clamp(systemMembers[0].orbit.inclination+8,-30,30));document.querySelector('#edit-system-speed').value='1'}}document.querySelector('#planet-editor').hidden=true;document.querySelector('#star-editor').hidden=false;setObjectTitle(s.name,'ЗВЕЗДА');document.querySelector('#world-name').textContent='ЗВЁЗДНЫЙ ОБЪЕКТ';document.querySelector('#star-name').value=s.name;document.querySelector('#star-size').value=s.size;document.querySelector('#star-size-value').textContent=s.size.toFixed(2);document.querySelector('#star-color').value=s.color;document.querySelector('#star-brightness').value=s.brightness;document.querySelector('#star-brightness-value').textContent=s.brightness.toFixed(1)+'×';['x','y','z'].forEach((a,i)=>document.querySelector('#star-'+a).value=s.orb.position.toArray()[i].toFixed(1));updateHud()}
function applyStarEdits(){const s=createdStars.find(x=>x.id===selectedStarId);if(!s)return;const name=document.querySelector('#star-name').value.trim()||s.name,coords=['x','y','z'].map(a=>Number(document.querySelector('#star-'+a).value)),size=Number(document.querySelector('#star-size').value),brightness=Number(document.querySelector('#star-brightness').value),color=document.querySelector('#star-color').value;if(!name||name.length>24||/[<>\u0000-\u001f\u007f]/.test(name)||coords.some(v=>!Number.isFinite(v)||Math.abs(v)>100)||!Number.isFinite(size)||size<.15||size>1.8||!Number.isFinite(brightness)||brightness<.2||brightness>3||!/^#[0-9a-f]{6}$/i.test(color)){toast('Проверьте название, цвет, размер, яркость и координаты звезды');return}if(createdStars.some(x=>x!==s&&x.name.toLowerCase()===name.toLowerCase())){toast('Звезда с таким названием уже существует');return}const previousName=s.name;s.name=name;if(previousName!==name){constellations.forEach(item=>{item.stars=item.stars.map(starName=>starName===previousName?name:starName)});starClusters.forEach(item=>{item.stars=item.stars.map(starName=>starName===previousName?name:starName)})}if(previousName!==name){systemNetworks.forEach(item=>{item.stars=item.stars.map(starName=>starName===previousName?name:starName)});syncSystemNetworks()}if(previousName!==name)Object.values(planets).forEach(planet=>{if(planet.orbit?.starName===previousName){planet.orbit.starName=name;syncPlanetOrbitGuide(planet)}});if(previousName!==name){createdComets.forEach(item=>{if(item.starName===previousName)item.starName=name});asteroidBelts.forEach(item=>{if(item.starName===previousName)item.starName=name});refreshOrbitStarSelectors()}s.size=size;s.brightness=brightness;s.color=color;s.orb.geometry.dispose();s.orb.geometry=new THREE.SphereGeometry(size,28,28);s.orb.material.color.set(s.color);s.glow.geometry.dispose();s.glow.geometry=new THREE.SphereGeometry(size*2.7,24,24);s.glow.material.color.set(s.color);s.glow.material.opacity=.13*brightness;if(s.light){s.light.color.set(s.color);s.light.intensity=18*brightness}s.orb.position.set(...coords);s.glow.position.copy(s.orb.position);if(s.light)s.light.position.copy(s.orb.position);syncConstellations();syncStarClusterVisuals();setObjectTitle(name,'ЗВЕЗДА');saveUniverse();updateHud();toast('Параметры звезды сохранены')}
function removeStar(){const i=createdStars.findIndex(x=>x.id===selectedStarId);if(i<0)return;const s=createdStars[i];systemNetworks.slice().forEach(item=>{if(item.stars.includes(s.name)){item.stars=item.stars.filter(n=>n!==s.name);if(item.stars.length<2)removeSystemNetwork(item.name)}});Object.values(planets).forEach(planet=>{if(planet.orbit?.starName===s.name){planet.group.position.copy(s.orb.position);planet.orbit=null;clearPlanetOrbitGuide(planet)}});constellations.slice().forEach(item=>{if(item.stars.includes(s.name)){const index=constellations.indexOf(item);if(index>=0)constellations.splice(index,1);disposeObjectTree(item.line)}});scene.remove(s.orb,s.glow);if(s.light)scene.remove(s.light);s.orb.geometry.dispose();s.orb.material.dispose();s.glow.geometry.dispose();s.glow.material.dispose();createdStars.splice(i,1);createdComets.forEach(item=>{if(item.starName===s.name){item.starName=null;item.center=s.orb.position.toArray();item.orbitGuide.position.copy(s.orb.position)}});asteroidBelts.forEach(item=>{if(item.starName===s.name){item.starName=null;item.center=s.orb.position.toArray();item.group.position.copy(s.orb.position)}});refreshOrbitStarSelectors();starClusters.slice().forEach(cluster=>{cluster.stars=cluster.stars.filter(name=>name!==s.name);if(cluster.stars.length<2){const ci=starClusters.indexOf(cluster);if(ci>=0)starClusters.splice(ci,1);if(cluster.visual)disposeObjectTree(cluster.visual)}});selectedStarId=null;document.querySelector('#star-editor').hidden=true;document.querySelector('#planet-editor').hidden=false;selectPlanet(currentPlanet);objects=Math.max(Object.keys(planets).length,objects-1);updateHud();saveUniverse();toast('Звезда удалена из вселенной')}
function clearConstellations(){constellations.forEach(item=>disposeObjectTree(item.line));constellations.length=0;constellationSequence=0}
function syncConstellationGeometry(item){const picks=item.stars.map(name=>createdStars.find(star=>star.name===name));if(picks.some(star=>!star))return false;const points=picks.map(star=>star.orb.position.clone());points.push(points[0].clone());item.line.geometry.dispose();item.line.geometry=new THREE.BufferGeometry().setFromPoints(points);return true}
function syncConstellations(){constellations.slice().forEach(item=>{if(!syncConstellationGeometry(item)){const index=constellations.indexOf(item);if(index>=0)constellations.splice(index,1);disposeObjectTree(item.line)}})}
function createConstellation(name){const picks=createdStars.slice(-5);if(picks.length<3){toast('Для созвездия нужно создать минимум 3 звезды');return false}const clean=(typeof name==='string'?name.trim():'')||'Созвездие-'+(constellationSequence+1);if(clean.length>24||/[<>\u0000-\u001f\u007f]/.test(clean)||constellations.some(item=>item.name.toLowerCase()===clean.toLowerCase())){toast('Проверьте название созвездия');return false}const points=picks.map(star=>star.orb.position.clone());points.push(points[0].clone());const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xbbaaff,transparent:true,opacity:.82,depthWrite:false}));line.userData.constellation=true;line.name='constellation-'+clean;scene.add(line);constellations.push({name:clean,stars:picks.map(star=>star.name),line});constellationSequence++;updateHud();saveUniverse();toast(clean+' создано · '+picks.length+' звёзд');return true}
function removeConstellation(name){const index=typeof name==='string'?constellations.findIndex(item=>item.name===name):constellations.length-1;if(index<0||index>=constellations.length){toast('Нет созвездий для удаления');return false}const [item]=constellations.splice(index,1);disposeObjectTree(item.line);updateHud();saveUniverse();toast(item.name+' удалено');return true}
function restoreConstellations(records){if(!Array.isArray(records))return;records.slice(0,100).forEach(record=>{if(!record||typeof record.name!=='string'||record.name.length>24||!Array.isArray(record.stars)||record.stars.length<3||record.stars.length>5)return;if(new Set(record.stars).size!==record.stars.length||new Set(createdStars.map(star=>star.name)).size!==createdStars.length)return;const picks=record.stars.map(name=>createdStars.find(star=>star.name===name));if(picks.some(star=>!star)||constellations.some(item=>item.name.toLowerCase()===record.name.toLowerCase()))return;const points=picks.map(star=>star.orb.position.clone());points.push(points[0].clone());const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xbbaaff,transparent:true,opacity:.82,depthWrite:false}));line.userData.constellation=true;line.name='constellation-'+record.name;scene.add(line);constellations.push({name:record.name,stars:record.stars.slice(),line});const match=record.name.match(/-(\d+)$/);if(match)constellationSequence=Math.max(constellationSequence,Number(match[1])||0)})}
function clearCreatedStars(){clearSmallBodies();starClusters.forEach(item=>{if(item.visual)disposeObjectTree(item.visual)});starClusters.length=0;starClusterSequence=0;systemNetworks.forEach(item=>{if(item.visual)disposeObjectTree(item.visual)});systemNetworks.length=0;systemNetworkSequence=0;clearConstellations();Object.values(planets).forEach(clearPlanetOrbitGuide);createdStars.forEach(s=>{scene.remove(s.orb,s.glow);if(s.light)scene.remove(s.light);s.orb.geometry.dispose();s.orb.material.dispose();s.glow.geometry.dispose();s.glow.material.dispose()});createdStars.length=0;selectedStarId=null;starSequence=0;document.querySelector('#star-editor').hidden=true;document.querySelector('#planet-editor').hidden=false}
function selectPlanetLegacy(name){if(!planets[name])return;if(!unlocked.has(name)&&!allTools){const cost=planetUnlockPrice(name);if(coins<cost){toast('Недостаточно монет · нужно '+cost+' монет');return}coins-=cost;unlocked.add(name)}currentPlanet=name;document.querySelectorAll('.planet-row').forEach(b=>b.classList.toggle('selected',b.dataset.planet===name));setObjectTitle(name,'PLANET');document.querySelector('#world-name').textContent=mode==='creator'?name.toUpperCase()+' SYSTEM':'ЦЕЛЬ · '+name.toUpperCase();controls.target.copy(planets[name].group.position);document.querySelector('#discovery-value').innerHTML=unlocked.size+'<span>/'+Object.keys(planets).length+'</span>';document.querySelector('#coins').textContent=infinite?'∞':coins.toLocaleString('en-US')}
let autosaveTimer;function queueAutosave(){clearTimeout(autosaveTimer);autosaveTimer=setTimeout(()=>{if(isSwitchingGalaxy)return;try{localStorage.setItem('cosmos-universe-v1',JSON.stringify(universeSnapshot()));persistGalaxyCatalog()}catch(err){/* storage is optional */}},450)}
function updateHud(){document.querySelector('#coins').textContent=infinite?'∞':coins.toLocaleString('en-US');document.querySelector('#object-count').textContent=String(objects).padStart(2,'0');document.querySelector('#energy-value').innerHTML=energy+'<span>%</span>';document.querySelector('#discovery-value').innerHTML=unlocked.size+'<span>/'+Object.keys(planets).length+'</span>';document.querySelector('#scale-value').textContent=(24/camera.position.distanceTo(controls.target)).toFixed(1)+'×';queueAutosave()}
let toastTimer;function toast(msg){const text=String(msg);if(/промах/i.test(text))window.COSMOS_AUDIO?.play('miss');else if(/ошиб|не удалось|недостаточно|невозможно|заблокир|не найден|отказ/i.test(text))window.COSMOS_AUDIO?.play('error');const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2100)}
function renderDestroyerConsole(){
 const damageState=planetaryDamageState[currentPlanet]||{damage:0,populationDamage:0,impacts:0,earned:0};
 const panel=document.querySelector('#destroyer-console');if(!panel)return;
 const galaxySelect=document.querySelector('#destroyer-galaxy');if(galaxySelect){const previousGalaxy=galaxySelect.value;galaxySelect.replaceChildren();galaxies.forEach(galaxy=>{const option=document.createElement('option');option.value=galaxy.id;option.textContent=galaxy.name;galaxySelect.append(option)});galaxySelect.value=galaxies.some(g=>g.id===previousGalaxy)?previousGalaxy:activeGalaxyId}
 const target=document.querySelector('#destroyer-target');
 if(target){const previous=target.value;target.replaceChildren();Object.keys(planets).filter(name=>planets[name]&&!destroyedPlanets.has(name)).forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;target.append(option)});if([...target.options].some(option=>option.value===previous))target.value=previous;else if(target.options.length)target.value=currentPlanet;weaponTarget=target.value||''}
 const state=civilizationStateFor(currentPlanet);
 const population=document.querySelector('#destroyer-population');if(population)population.textContent=Math.max(0,Math.floor(state.population||0)).toLocaleString('ru-RU');const bottomPopulation=document.querySelector('#destroyer-population-bottom');if(bottomPopulation)bottomPopulation.textContent=Math.max(0,Math.floor(state.population||0)).toLocaleString('ru-RU');
 const planet=document.querySelector('#destroyer-integrity');if(planet)planet.textContent=destroyedPlanets.has(currentPlanet)?'УНИЧТОЖЕНА':Math.round(damageState.damage||0)+'% повреждений';const damageBar=document.querySelector('#destroyer-damage-fill');if(damageBar)damageBar.style.width=Math.max(0,Math.min(100,Number(damageState.damage)||0))+'%';const damageLabel=document.querySelector('#destroyer-damage-label');if(damageLabel)damageLabel.textContent=Math.round(damageState.damage||0)+'% целостности разрушено · '+(damageState.impacts||0)+' попаданий';const popLabel=document.querySelector('#destroyer-population-damage');if(popLabel)popLabel.textContent=Math.round(damageState.populationDamage||0)+'% потери населения';
 const count=document.querySelector('#destroyer-target-count');if(count)count.textContent=[...unlocked].filter(name=>planets[name]&&!destroyedPlanets.has(name)).length+' доступных целей';
 const arsenal=document.querySelector('#destroyer-weapon');if(arsenal){const saved=(()=>{try{return JSON.parse(localStorage.getItem('cosmos-progression-v1')||'{}')}catch{return {}}})();const owned=Array.isArray(saved.weapons)?saved.weapons:['Астероид'];const selected=arsenal.value;arsenal.replaceChildren();['Астероид','Ледяная комета','Энергетический луч','Плазменная сфера','Гравитационная волна','Метеоритный рой','Кристаллический импульс','Звёздный разряд'].filter(name=>owned.includes(name)).forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;arsenal.append(option)});if([...arsenal.options].some(option=>option.value===selected))arsenal.value=selected}const info=document.querySelector('#destroyer-weapon-info');if(info&&arsenal){const spec=weaponYield[arsenal.value]||weaponYield['Астероид'];info.textContent='Планете: −'+spec.damage+'% · жителям: −'+spec.population+'% за попадание · награда при завершении: '+Math.round(spec.reward*100)+' CR за 100% разрушения · +1 CR за попадание (выплата после завершения)'}const stat=weaponStat(arsenal?.value||'Астероид');const setStat=(id,value)=>{const el=document.querySelector('#'+id);if(el)el.textContent=String(value)};setStat('weapon-stat-shots',stat.shots);setStat('weapon-stat-hits',stat.hits);setStat('weapon-stat-misses',stat.misses);setStat('weapon-stat-earned',Math.floor(stat.earned)+' CR');
}
function applyCreatorScenePreset(){
 const empty=creatorScenePreset==='empty';
 Object.entries(planets).forEach(([name,planet])=>{planet.group.visible=!empty||!!planet.customCreated});
 satellites.forEach(item=>{const owner=planets[item.owner];item.pivot.visible=!empty||!!owner?.customCreated;item.guide.visible=!empty||!!owner?.customCreated});
 if(sun)sun.visible=!empty;if(sunGlow)sunGlow.visible=!empty;if(nebula)nebula.visible=!empty;
 if(galaxyVisual)galaxyVisual.visible=!empty;
 orbitGuides.forEach(line=>line.visible=!empty);
 tradeRouteLines.forEach(line=>line.visible=!empty);
}
function updateCreatorSceneHint(){
 const hint=document.querySelector('#creator-scene-hint');
 if(!hint)return;
 hint.textContent=creatorScenePreset==='empty'
  ?'Пустая сцена: создай звезду или планету в конструкторе справа. Затем настрой её свойства.'
  :'Готовая система: выбери мир слева или добавь собственные объекты в конструкторе справа.';
}
function setCreatorScenePreset(preset){
 if(!['empty','template'].includes(preset))return false;
 creatorScenePreset=preset;try{localStorage.setItem('cosmos-creator-scene-v1',preset)}catch{}
 updateCreatorSceneHint();
 document.querySelector('#creator-scene-empty')?.classList.toggle('active',preset==='empty');
 document.querySelector('#creator-scene-template')?.classList.toggle('active',preset==='template');
 document.querySelector('#creator-scene-empty')?.setAttribute('aria-pressed',String(preset==='empty'));
 document.querySelector('#creator-scene-template')?.setAttribute('aria-pressed',String(preset==='template'));
 applyModeScene();frameVisibleObjects({silent:true});toast(preset==='empty'?'Пустая сцена · можно строить с нуля':'Готовая звёздная система загружена');return true;
}
function applyModeScene(){
 const creator=mode==='creator';
 const leftHeading=document.querySelector('#mobile-left-panel .workspace-panel-head span');if(leftHeading)leftHeading.textContent=creator?'МИРЫ И РЕЖИМЫ':'ПЛАНЕТЫ И ГАЛАКТИКА';
 const rightHeading=document.querySelector('#mobile-right-panel .workspace-panel-head span');if(rightHeading)rightHeading.textContent=creator?'КОНСТРУКТОР И НАСТРОЙКИ':'СОСТОЯНИЕ МИРА';
 document.querySelector('#world-name').textContent=creator?'МОЯ ВСЕЛЕННАЯ':'ЦЕЛЬ · '+currentPlanet.toUpperCase();
 updateCreatorSceneHint();
 document.body.classList.toggle('mode-creator',creator);document.body.classList.toggle('mode-destroyer',!creator);document.body.classList.toggle('creator-empty-scene',creator&&creatorScenePreset==='empty');document.querySelector('#creator-scene-empty')?.classList.toggle('active',creatorScenePreset==='empty');document.querySelector('#creator-scene-template')?.classList.toggle('active',creatorScenePreset==='template');document.querySelector('#creator-scene-empty')?.setAttribute('aria-pressed',String(creatorScenePreset==='empty'));document.querySelector('#creator-scene-template')?.setAttribute('aria-pressed',String(creatorScenePreset==='template'));
 if(creator){applyCreatorScenePreset()}else{
  if(!Object.keys(planets).length)createSolarSystem();
  if(!planets[currentPlanet]||destroyedPlanets.has(currentPlanet))currentPlanet=Object.keys(planets).find(name=>!destroyedPlanets.has(name))||'Earth';
  Object.values(planets).forEach(planet=>planet.group.visible=true);
  satellites.forEach(item=>{item.pivot.visible=true;item.guide.visible=true});
  if(sun)sun.visible=true;if(sunGlow)sunGlow.visible=true;if(nebula)nebula.visible=true;if(galaxyVisual)galaxyVisual.visible=true;
  orbitGuides.forEach(line=>line.visible=true);tradeRouteLines.forEach(line=>line.visible=true);
 }
 createdStars.forEach(star=>{star.orb.visible=creator;star.glow.visible=creator;if(star.light)star.light.visible=creator});
 const creatorObjects=[...constellations.map(x=>x.line),...starClusters.map(x=>x.visual),...systemNetworks.map(x=>x.visual),...createdComets.map(x=>x.group),...asteroidBelts.map(x=>x.group)].filter(Boolean);
 creatorObjects.forEach(object=>object.visible=creator);
 const emptyCreator=creator&&creatorScenePreset==='empty'&&!planets[currentPlanet]?.customCreated;
 document.querySelector('#planet-editor').hidden=!creator||emptyCreator;document.querySelector('#star-editor').hidden=!creator||!selectedStarId;
 document.querySelector('#life-card').hidden=!creator||emptyCreator;
 document.querySelector('#creator-scene-chooser').hidden=!creator;
 document.querySelector('#destroyer-console').hidden=creator;
 renderDestroyerConsole();
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;if(mode!=='creator'&&moveMode)setMoveMode(false);document.querySelectorAll('[data-mode]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});document.querySelector('#action-kicker').textContent=mode==='creator'?'РЕЖИМ СОЗДАТЕЛЯ':'РЕЖИМ РАЗРУШИТЕЛЯ';document.querySelector('#action-title').innerHTML=mode==='creator'?'Создавай<br><em>неизведанное.</em>':'Цель выбрана.<br><em>Состояние мира.</em>';document.querySelector('#action-copy').textContent=mode==='creator'?'Создавай звёзды, планеты, системы и созвездия в собственной мини-галактике.':'Выбирай одну из подготовленных планет, смотри её состояние и переключайся между галактиками.';document.querySelector('#creator-actions').hidden=mode!=='creator';document.querySelector('#destroy-actions').hidden=mode!=='destroyer';refreshPlanetList();applyModeScene();if(mode==='destroyer'){const target=Object.keys(planets).find(name=>!destroyedPlanets.has(name));if(target){currentPlanet=target;selectPlanet(target);}else{toast('Нет доступных планет · восстанови мир или создай новую систему');}}else{frameVisibleObjects({silent:true});}window.COSMOS_AUDIO?.play('mode');toast(mode==='creator'?'Открыта твоя вселенная':'Система планет загружена · '+Object.keys(planets).length+' миров')}));
document.querySelector('#creator-scene-empty')?.addEventListener('click',()=>setCreatorScenePreset('empty'));
document.querySelector('#creator-quick-galaxy')?.addEventListener('click',()=>{try{const createdGalaxy=createGalaxy();if(!createdGalaxy)return;setCreatorScenePreset('template');if(mode!=='creator'){document.querySelector('[data-mode="creator"]')?.click()}else{applyModeScene();frameVisibleObjects({silent:true})}toast('Новая галактика создана · готовая система открыта · можно размещать объекты')}catch(error){console.error('Galaxy creation failed',error);toast('Не удалось создать галактику · проверь сохранение и попробуй снова')}});
 document.querySelector('#creator-quick-empty-galaxy')?.addEventListener('click',()=>{try{const createdGalaxy=createGalaxy({empty:true});if(!createdGalaxy)return;if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();setCreatorScenePreset('empty');frameVisibleObjects({silent:true});toast('Пустая галактика создана · добавь звёзды и планеты')}catch(error){console.error('Empty galaxy creation failed',error);toast('Не удалось создать пустую галактику · проверь сохранение и попробуй снова')}});
document.querySelector('#creator-scene-template')?.addEventListener('click',()=>setCreatorScenePreset('template'));
document.querySelector('#creator-quick-star')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-star')?.click()});
document.querySelector('#creator-quick-planet')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-planet')?.click()});
document.querySelector('#creator-quick-constellation')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-constellation')?.click()});
document.querySelector('#creator-quick-satellite')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();const owner=Object.entries(planets).find(([name,planet])=>planet.customCreated&&planet.group.visible)?.[0];if(!owner){toast('Сначала создай собственную планету · спутник появится на её орбите');document.querySelector('#creator-quick-planet')?.focus();return}runCreatorAction(()=>addSatellite(owner))});
document.querySelector('#creator-quick-comet')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-comet')?.click()});
document.querySelector('#creator-quick-belt')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-belt')?.click()});
document.querySelector('#creator-quick-system')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-star-system')?.click()});
document.querySelector('#creator-quick-cluster')?.addEventListener('click',()=>{if(mode!=='creator')document.querySelector('[data-mode="creator"]')?.click();document.querySelector('#creator-actions')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('#create-star-cluster')?.click()});

document.querySelector('#destroyer-galaxy')?.addEventListener('change',event=>switchGalaxy(event.target.value));
document.querySelector('#destroyer-target')?.addEventListener('change',event=>{weaponTarget=event.target.value;selectPlanet(weaponTarget);renderDestroyerConsole()});
document.querySelector('#destroyer-weapon')?.addEventListener('change',()=>renderDestroyerConsole());document.querySelector('#destroyer-open-shop')?.addEventListener('click',()=>{document.querySelector('#cosmos-hub').hidden=false;document.querySelector('[data-hub-tab="weapons"]')?.click()});
(()=>{
 const panel=document.querySelector('#sound-panel'),button=document.querySelector('#mobile-sound-toggle');
 if(!panel||!button)return;
 const sync=()=>{const open=!panel.classList.contains('sound-hidden');button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Скрыть настройки звука':'Открыть настройки звука');button.title=open?'Скрыть настройки звука':'Открыть настройки звука';button.classList.toggle('is-active',open)};
 button.addEventListener('click',()=>{panel.classList.toggle('sound-hidden');sync()});
 document.querySelector('#sound-panel-close')?.addEventListener('click',()=>{panel.classList.add('sound-hidden');sync()});
 sync();
})();
document.querySelector('#destroyer-fire')?.addEventListener('click',()=>{const name=document.querySelector('#destroyer-weapon').value;if(!name)return;weaponTarget=document.querySelector('#destroyer-target').value;if(!weaponTarget){toast('Нет доступных целей');return}if(['Энергетический луч','Гравитационная волна','Кристаллический импульс'].includes(name)&&!manualAimPoint){armManualWeapon(name);toast('Прицеливание включено · нажми на планету в сцене, затем снова запусти орудие');return}launchWeapon(name)});
if(typeof cancelManualAim==='function')document.querySelector('#destroyer-aim-cancel')?.addEventListener('click',cancelManualAim);

document.querySelectorAll('[data-planet]').forEach(b=>b.addEventListener('click',()=>selectPlanet(b.dataset.planet)));document.querySelector('#add-moon').onclick=addMoon;document.querySelector('#satellite-select').addEventListener('change',populateSatelliteEditor);document.querySelector('#apply-satellite').addEventListener('click',applySatelliteEdits);document.querySelector('#add-asteroid').onclick=()=>addAsteroid();document.querySelector('#reset-camera').onclick=()=>frameVisibleObjects();document.querySelector('#create-binary-star')?.addEventListener('click',()=>runCreatorAction(()=>createBinaryStarSystem({center:[Number(document.querySelector('#system-x').value)||0,Number(document.querySelector('#system-y').value)||0,Number(document.querySelector('#system-z').value)||0]})));document.querySelector('#create-comet')?.addEventListener('click',()=>runCreatorAction(()=>createComet({name:document.querySelector('#comet-name').value,color:document.querySelector('#comet-color').value,radius:Number(document.querySelector('#comet-radius').value),speed:Number(document.querySelector('#comet-speed').value),size:Number(document.querySelector('#comet-size').value),eccentricity:Number(document.querySelector('#comet-eccentricity').value),center:[0,0,0],starName:document.querySelector('#comet-star').value.trim()||null})));document.querySelector('#create-belt')?.addEventListener('click',()=>runCreatorAction(()=>createAsteroidBelt({name:document.querySelector('#belt-name').value,color:document.querySelector('#belt-color').value,innerRadius:Number(document.querySelector('#belt-inner').value),outerRadius:Number(document.querySelector('#belt-outer').value),count:Number(document.querySelector('#belt-count').value),tilt:Number(document.querySelector('#belt-tilt').value),center:[0,0,0],starName:document.querySelector('#belt-star').value.trim()||null})));document.querySelector('#remove-comet')?.addEventListener('click',()=>{const items=window.COSMOS_GAME.getCreatedComets();if(items.length)removeCreatedComet(items[items.length-1].name);else toast('Нет созданных комет')});document.querySelector('#remove-belt')?.addEventListener('click',()=>{const items=window.COSMOS_GAME.getAsteroidBelts();if(items.length)removeAsteroidBelt(items[items.length-1].name);else toast('Нет созданных поясов')});function runCreatorAction(action){
 if(mode!=='creator'){
  document.querySelector('[data-mode="creator"]')?.click();
 }
 document.querySelector('#creator-actions').hidden=false;
 document.querySelector('#destroy-actions').hidden=true;
 applyModeScene();
 try{
  const result=action();
  if(result===false)return false;
  frameVisibleObjects({silent:true});
  saveUniverse();
  return result;
 }catch(error){
  console.error('Creator action failed',error);
  toast('Не удалось создать объект · проверь параметры и попробуй ещё раз');
  return false;
 }
}
document.querySelector('#create-star').addEventListener('click',()=>runCreatorAction(()=>createStar({
 name:document.querySelector('#custom-star-name').value.trim(),
 color:document.querySelector('#custom-star-color').value,
 size:Number(document.querySelector('#custom-star-size').value),
 brightness:Number(document.querySelector('#custom-star-brightness').value),
 position:['x','y','z'].map(axis=>Number(document.querySelector('#custom-star-'+axis).value))
})));document.querySelector('#custom-star-brightness').addEventListener('input',event=>{document.querySelector('#custom-star-brightness-value').textContent=Number(event.target.value).toFixed(1)});document.querySelector('#apply-system-edits').onclick=()=>{const star=createdStars.find(item=>item.id===selectedStarId);if(!star)return;configureStarSystem(star.name,{spacing:Number(document.querySelector('#edit-system-spacing').value),inclination:Number(document.querySelector('#edit-system-inclination').value),speedMultiplier:Number(document.querySelector('#edit-system-speed').value)})};document.querySelector('#create-system-network').addEventListener('click',()=>runCreatorAction(()=>{const name=document.querySelector('#system-network-name').value.trim(),stars=document.querySelector('#system-network-stars').value.split(',').map(value=>value.trim()).filter(Boolean),color=document.querySelector('#system-network-color').value;return createSystemNetwork({name,stars,color})}));document.querySelector('#remove-system-network').onclick=()=>{const networks=systemNetworks;if(networks.length)removeSystemNetwork(networks[networks.length-1].name);else toast('Нет созданных объединений')};document.querySelector('#create-star-system').addEventListener('click',()=>runCreatorAction(()=>createStarSystem({
 planetCount:Number(document.querySelector('#star-system-planets').value),
 position:['x','y','z'].map(axis=>Number(document.querySelector('#system-'+axis).value)),
 spacing:Number(document.querySelector('#system-spacing').value),
 inclination:Number(document.querySelector('#system-inclination').value)
})));document.querySelector('#create-star-cluster').addEventListener('click',()=>runCreatorAction(()=>createStarCluster({count:Number(document.querySelector('#cluster-count').value),shape:document.querySelector('#cluster-shape').value,spread:Number(document.querySelector('#cluster-spread').value),center:['x','y','z'].map(axis=>Number(document.querySelector('#cluster-'+axis).value)),color:document.querySelector('#cluster-color').value})));document.querySelector('#remove-star-cluster').onclick=()=>removeStarCluster();document.querySelector('#create-planet').addEventListener('click',()=>runCreatorAction(()=>createPlanet({
 name:document.querySelector('#custom-planet-name').value.trim(),
 color:document.querySelector('#custom-planet-color').value,
 radius:Number(document.querySelector('#custom-planet-radius').value),
 position:['x','y','z'].map(axis=>Number(document.querySelector('#custom-planet-'+axis).value)),
 ring:document.querySelector('#custom-planet-ring').checked,
 clouds:document.querySelector('#custom-planet-clouds').checked
})));document.querySelector('#remove-created-planet').onclick=()=>removeCreatedPlanet();document.querySelector('#create-constellation')?.addEventListener('click',()=>runCreatorAction(()=>{const name=prompt('Название созвездия','Созвездие-'+(constellationSequence+1));return name===null?false:createConstellation(name)}));document.querySelector('#remove-constellation')?.addEventListener('click',()=>removeConstellation());document.querySelector('#launch-asteroid').onclick=launchAsteroid;document.querySelector('#fire-beam').onclick=()=>launchWeapon('Энергетический луч');document.querySelector('#remove-moon').onclick=removeMoon;document.querySelector('#toggle-orbits').onclick=toggleOrbitGuides;document.querySelector('#orbit-radius').addEventListener('input',e=>document.querySelector('#orbit-radius-value').textContent=Number(e.target.value).toFixed(1));document.querySelector('#infinite-coins').onclick=()=>{infinite=true;coins=999999;updateHud();toast('Бесконечные монеты включены')};document.querySelector('#unlock-all').onclick=()=>{allTools=false;Object.keys(planets).forEach(n=>unlocked.add(n));document.querySelectorAll('.planet-row').forEach(b=>{b.classList.remove('locked');const meta=b.querySelector('small');if(meta)meta.textContent=String([...document.querySelectorAll('.planet-row')].indexOf(b)+1).padStart(2,'0')});refreshPlanetList();updateHud();toast('Все небесные тела открыты')};document.querySelector('#unlock-tools').hidden=true;document.querySelector('#unlock-tools').onclick=()=>toast('Этот раздел недоступен в панели разработчика');document.querySelector('#demo-reset').onclick=()=>{infinite=false;allTools=false;coins=0;energy=100;unlocked=new Set(['Earth','Mars']);updateHud();toast('Демо сброшено')};document.querySelector('#close-dev').onclick=()=>document.querySelector('#dev-panel').hidden=true;
// Панель разработчика открывается только удержанием Z в течение пяти секунд.
let devHoldTimer=null;
function isTypingTarget(target){return target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))}
function cancelDevHold(){if(devHoldTimer!==null){clearTimeout(devHoldTimer);devHoldTimer=null}}
function addDevButton(parent,label,onClick){const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='padding:9px 12px;border:1px solid rgba(190,175,255,.35);border-radius:9px;background:rgba(120,95,190,.16);color:#f4f0ff;cursor:pointer;font:inherit';button.addEventListener('click',onClick);parent.append(button);return button}
function ensureDevTools(){
 const panel=document.querySelector('#dev-panel');if(!panel||panel.querySelector('#dev-extra-controls'))return;
 const toolsButton=document.querySelector('#unlock-tools');if(toolsButton)toolsButton.hidden=true;
 const section=document.createElement('section');section.id='dev-extra-controls';section.style.cssText='display:grid;gap:10px;margin:12px 0;padding:12px;border:1px solid rgba(190,175,255,.24);border-radius:12px;background:rgba(15,13,30,.82)';
 const title=document.createElement('strong');title.textContent='Инструменты разработчика';section.append(title);
 const amount=document.createElement('input');amount.id='dev-coin-amount';amount.type='number';amount.min='0';amount.max='1000000000000';amount.step='1';amount.value='1000';amount.setAttribute('aria-label','Количество монет');amount.style.cssText='width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid rgba(190,175,255,.3);background:#100e1d;color:white;font:inherit';section.append(amount);
 const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
 const readAmount=()=>{const value=Number(amount.value);if(!Number.isSafeInteger(value)||value<0||value>1000000000000){toast('Укажите целое число от 0 до 1 000 000 000 000');return null}return value};
 const setBalance=value=>{infinite=false;coins=value;updateHud();saveUniverse();toast('Баланс установлен: '+coins.toLocaleString('ru-RU')+' монет')};
 addDevButton(row,'Выдать монеты',()=>{const value=readAmount();if(value===null)return;setBalance(Math.min(1000000000000,coins+value))});
 addDevButton(row,'Установить баланс',()=>{const value=readAmount();if(value!==null)setBalance(value)});
 addDevButton(row,'Забрать все монеты',()=>setBalance(0));
 addDevButton(row,'Открыть все планеты',()=>{allTools=false;Object.keys(planets).forEach(name=>unlocked.add(name));refreshPlanetList();updateHud();saveUniverse();toast('Все планеты этой галактики открыты')});
 addDevButton(row,'Создать все галактики',()=>{const previousId=activeGalaxyId;while(galaxies.length<12)createGalaxy();if(previousId&&galaxies.some(g=>g.id===previousId))switchGalaxy(previousId);persistGalaxyCatalog();toast('Доступны все 12 слотов галактик')});addDevButton(row,'Открыть весь арсенал',()=>{const progression=(()=>{try{return JSON.parse(localStorage.getItem('cosmos-progression-v1')||'{}')}catch{return {}}})();progression.weapons=['Астероид','Ледяная комета','Энергетический луч','Плазменная сфера','Гравитационная волна','Метеоритный рой','Кристаллический импульс','Звёздный разряд'];try{localStorage.setItem('cosmos-progression-v1',JSON.stringify(progression))}catch{}allTools=true;renderDestroyerConsole();toast('Все орудия открыты и сохранены')});
 section.append(row);panel.append(section);
}
addEventListener('keydown',event=>{
 if(event.key.toLowerCase()!=='z'||event.repeat||isTypingTarget(event.target))return;
 cancelDevHold();
 devHoldTimer=setTimeout(()=>{devHoldTimer=null;ensureDevTools();const panel=document.querySelector('#dev-panel');if(panel){panel.hidden=false;toast('Панель разработчика открыта')}} ,5000);
});
addEventListener('keyup',event=>{if(event.key.toLowerCase()==='z')cancelDevHold()});
addEventListener('blur',cancelDevHold);

function setMoveMode(enabled){
  moveMode=!!enabled&&mode==='creator';
  const button=document.querySelector('#move-mode');
  button.setAttribute('aria-pressed',String(moveMode));
  button.classList.toggle('move-active',moveMode);
  button.innerHTML='<span>↔</span> Move objects <kbd>'+(moveMode?'ON':'OFF')+'</kbd>';
  canvas.style.cursor=moveMode?'crosshair':'grab';controls.autoRotate=moveMode?false:defaultAutoRotate;
  if(!moveMode&&dragState){dragState=null;controls.enabled=true}
  toast(moveMode?'Режим перемещения включён · перетаскивайте планеты и звёзды':'Режим перемещения выключен');
}
function updatePlanetEditorPosition(planet){
  ['x','y','z'].forEach((axis,i)=>{const input=document.querySelector('#edit-'+axis);if(input)input.value=planet.group.position.toArray()[i].toFixed(1)});
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==undefined&&e.button!==0)return;
  if(manualWeaponArmed){
    pointer.x=e.clientX/innerWidth*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);
    const targets=raycaster.intersectObjects(Object.values(planets).filter(p=>p.group.visible).map(p=>p.body),false);
    if(targets.length){const hit=targets[0],name=Object.keys(planets).find(k=>planets[k].body===hit.object);if(name&&(unlocked.has(name)||allTools)){weaponTarget=name;manualAimPoint=hit.point.clone();if(manualAimMarker){scene.remove(manualAimMarker);manualAimMarker.geometry.dispose();manualAimMarker.material.dispose()}manualAimMarker=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),new THREE.MeshBasicMaterial({color:0xc9a7ff,emissive:0x6844aa}));manualAimMarker.position.copy(manualAimPoint);scene.add(manualAimMarker);toast('Точка прицеливания выбрана · '+name);manualWeaponArmed='';e.preventDefault();e.stopPropagation();return}}
    toast('Нажми непосредственно на видимую планету');e.preventDefault();e.stopPropagation();return;
  }
  pointer.x=e.clientX/innerWidth*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);
  if(planetTravelActive&&activeSurfacePatch){
    const sampleHits=raycaster.intersectObjects(activeSurfacePatch.userData.samples||[],true);
    if(sampleHits.length){let node=sampleHits[0].object;while(node&&node.userData.sampleId===undefined)node=node.parent;if(node){collectSurfaceSample(currentPlanet,node.userData.sampleId);e.preventDefault();e.stopPropagation();return}}
  }
  const hits=raycaster.intersectObjects([...Object.values(planets).map(p=>p.body),...createdStars.map(s=>s.orb)],false);if(!hits.length)return;
  const hit=hits[0].object,star=createdStars.find(s=>s.orb===hit),name=Object.keys(planets).find(k=>planets[k].body===hit);if(star)selectStar(star.id);else if(name)selectPlanet(name);else return;
  const target=star?star.orb:planets[name].group;
  if(moveMode&&mode==='creator'){const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-target.position.y),point=new THREE.Vector3();if(raycaster.ray.intersectPlane(plane,point)){dragState={kind:star?'star':'planet',id:star?.id,name,plane,offset:target.position.clone().sub(point)};controls.enabled=false;canvas.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopPropagation()}}else e.stopPropagation();
},true);
canvas.addEventListener('pointermove',e=>{
  if(!dragState)return;
  pointer.x=e.clientX/innerWidth*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;
  raycaster.setFromCamera(pointer,camera);
  const point=new THREE.Vector3();
  if(!raycaster.ray.intersectPlane(dragState.plane,point))return;
  const moved=dragState.kind==='star'?createdStars.find(s=>s.id===dragState.id)?.orb:planets[dragState.name]?.group;if(!moved){dragState=null;controls.enabled=true;return}moved.position.copy(point.add(dragState.offset));if(dragState.kind==='star'){const s=createdStars.find(x=>x.id===dragState.id);s.glow.position.copy(moved.position);if(s.light)s.light.position.copy(moved.position);['x','y','z'].forEach((a,i)=>document.querySelector('#star-'+a).value=moved.position.toArray()[i].toFixed(1))}else updatePlanetEditorPosition(planets[dragState.name]);
  updateHud();
});
function finishPlanetDrag(e){
  if(!dragState)return;
  const finishedDrag=dragState;dragState=null;controls.enabled=true;
  if(e?.pointerId!==undefined&&canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  if(finishedDrag.kind==='star'){const s=createdStars.find(x=>x.id===finishedDrag.id);if(s)['x','y','z'].forEach((a,i)=>document.querySelector('#star-'+a).value=s.orb.position.toArray()[i].toFixed(1))}else{const planet=planets[currentPlanet];if(planet)updatePlanetEditorPosition(planet)}
  saveUniverse();toast('Положение объекта обновлено');
}
canvas.addEventListener('pointerup',finishPlanetDrag);
canvas.addEventListener('pointercancel',finishPlanetDrag);
document.querySelector('#move-mode').addEventListener('click',()=>setMoveMode(!moveMode));
document.querySelector('#star-size').addEventListener('input',e=>document.querySelector('#star-size-value').textContent=Number(e.target.value).toFixed(2));document.querySelector('#star-brightness').addEventListener('input',e=>document.querySelector('#star-brightness-value').textContent=Number(e.target.value).toFixed(1)+'×');document.querySelector('#apply-star').addEventListener('click',applyStarEdits);document.querySelector('#remove-star').addEventListener('click',removeStar);
addEventListener('keydown',e=>{const target=e.target,typing=target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));if(!typing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='r')document.querySelector('#reset-camera').click();if(e.key==='Escape')document.querySelector('#dev-panel').hidden=true});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2))});

/* Universe persistence, dynamic catalog and keyboard shortcuts */
const PLANET_UNLOCK_PRICES={Earth:0,Mercury:100,Venus:300,Mars:700,Jupiter:1500,Saturn:3000,Uranus:5500,Neptune:9000,Ceres:14000,Pluto:21000,Eris:30000,Makemake:42000,Haumea:57000,Titan:75000,Europa:98000,Ganymede:126000,Triton:160000};
function planetUnlockPrice(name){return PLANET_UNLOCK_PRICES[name]??Math.max(500,Math.round((planets[name]?.radius||1)*500))}
function refreshPlanetList(){
  const solarList=document.querySelector('#planet-list'),galaxyList=document.querySelector('#galaxy-world-list');
  solarList.innerHTML='';galaxyList.innerHTML='';
  const names=Object.keys(planets),orderedSolar=solarSystemOrder.filter(n=>planets[n]),custom=names.filter(n=>!solarSystemOrder.includes(n));
  const appendRow=(list,name,index)=>{const row=document.createElement('button');row.className='planet-row'+(name===currentPlanet?' selected':'')+(!unlocked.has(name)&&!allTools?' locked':'')+(destroyedPlanets.has(name)?' destroyed':'');row.dataset.planet=name;const dot=document.createElement('i');dot.className='planet-dot '+(name==='Earth'?'earth':name==='Mars'?'mars':name==='Jupiter'?'jupiter':name==='Saturn'?'saturn':'custom');if(!solarSystemOrder.includes(name)){dot.style.background='#aaa0ff';dot.style.color='#aaa0ff'}const label=document.createElement('span');label.textContent=name;const meta=document.createElement('small');const price=planetUnlockPrice(name);meta.textContent=destroyedPlanets.has(name)?'УНИЧТОЖЕНА':unlocked.has(name)||allTools?String(index+1).padStart(2,'0'):price+' монет';row.append(dot,label,meta);row.addEventListener('click',()=>destroyedPlanets.has(name)?toast('Планета уничтожена · восстановите её в разделе «Орудия»'):selectPlanet(name));list.append(row)};
  orderedSolar.forEach((name,index)=>appendRow(solarList,name,index));
  custom.forEach((name,index)=>appendRow(galaxyList,name,index));
  document.querySelector('.life-section-label').hidden=!custom.length;
  renderCreatorObjectList();
}
function renderCreatorObjectList(){
  const list=document.querySelector('#creator-object-list');
  const count=document.querySelector('#creator-object-count');
  if(!list)return;
  list.replaceChildren();
  const focusPoint=(point,name,kind)=>{
    if(!point)return;
    const target=point.clone(),offset=camera.position.clone().sub(controls.target);
    if(offset.lengthSq()<.001)offset.set(0,9,24);
    offset.normalize().multiplyScalar(24);
    controls.target.copy(target);camera.position.copy(target).add(offset);controls.update();
    document.querySelector('#planet-editor').hidden=true;
    document.querySelector('#star-editor').hidden=true;
    setObjectTitle(name,kind);document.querySelector('#world-name').textContent='ОБЪЕКТ СОЗДАТЕЛЯ';
    updateHud();
  };
  const customPlanets=Object.entries(planets).filter(([,planet])=>planet.customCreated);
  const entries=[
    ...customPlanets.map(([name,planet])=>({kind:'planet',name,detail:'ПЛАНЕТА · РАДИУС '+planet.radius.toFixed(1)+' · НАСЕЛЕНИЕ '+formatPopulation(civilizationStateFor(name).population),active:currentPlanet===name,run:()=>selectPlanet(name)})),
    ...createdStars.map(star=>({kind:'star',name:star.name,detail:'ЗВЕЗДА · РАЗМЕР '+star.size.toFixed(1),active:selectedStarId===star.id,run:()=>selectStar(star.id)})),
    ...createdComets.map(item=>({kind:'comet',name:item.name,detail:'КОМЕТА · ОРБИТА '+item.radius.toFixed(1),run:()=>focusPoint(item.group.getWorldPosition(new THREE.Vector3()),item.name,'КОМЕТА')})),
    ...asteroidBelts.map(item=>({kind:'belt',name:item.name,detail:'ПОЯС · '+item.count+' АСТЕРОИДОВ',run:()=>focusPoint(item.group.getWorldPosition(new THREE.Vector3()),item.name,'ПОЯС АСТЕРОИДОВ')})),
    ...constellations.map(item=>({kind:'constellation',name:item.name,detail:'СОЗВЕЗДИЕ · '+item.stars.length+' ЗВЁЗД',run:()=>{const points=item.stars.map(starName=>createdStars.find(star=>star.name===starName)?.orb.position).filter(Boolean);if(points.length){const center=points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).multiplyScalar(1/points.length);focusPoint(center,item.name,'СОЗВЕЗДИЕ')}}})),
    ...starClusters.map(item=>({kind:'cluster',name:item.name,detail:'СКОПЛЕНИЕ · '+item.stars.length+' ЗВЁЗД',run:()=>focusPoint(new THREE.Vector3(...item.center),item.name,'ЗВЁЗДНОЕ СКОПЛЕНИЕ')})),
    ...satellites.map((item,index)=>({kind:'satellite',name:item.name+' · '+item.owner,detail:'СПУТНИК · '+item.owner,run:()=>focusPoint(item.mesh.getWorldPosition(new THREE.Vector3()),item.name,'СПУТНИК')}))
  ];
  if(count)count.textContent=String(entries.length).padStart(2,'0');
  if(!entries.length){
    const empty=document.createElement('p');empty.className='creator-object-empty';empty.textContent='Пока нет собственных объектов. Создай звезду или планету выше.';list.append(empty);return;
  }
  entries.forEach(entry=>{
    const row=document.createElement('button');row.type='button';row.className='planet-row creator-object-row'+(entry.active?' selected':'');row.dataset.objectKind=entry.kind;row.dataset.objectName=entry.name;
    row.setAttribute('aria-label',entry.name+' — '+entry.detail);
    const dot=document.createElement('i');dot.className='planet-dot '+(entry.kind==='star'?'star':entry.kind==='planet'?'custom':'');dot.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=entry.name;
    const meta=document.createElement('small');meta.textContent=entry.detail;
    row.append(dot,label,meta);row.addEventListener('click',entry.run);list.append(row);
  });
}

/* Fast sidebar search: filter navigation and object lists without changing the saved workspace. */
function applyMenuSearch(){
 const input=document.querySelector('#menu-search'),clear=document.querySelector('#menu-search-clear'),empty=document.querySelector('#menu-search-empty');
 if(!input)return;
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
 const query=normalize(input.value),active=!!query;
 if(clear){clear.hidden=!active;clear.setAttribute('aria-label','Очистить поиск');}
 input.setAttribute('aria-label',active?'Поиск по меню: '+input.value.trim():'Поиск по меню');
 let matches=0;
 document.querySelectorAll('.left-panel .planet-row').forEach(row=>{
  const match=!active||normalize(row.textContent).includes(query);
  row.hidden=!match;if(match)matches++;
 });
 document.querySelectorAll('.left-panel .menu-section').forEach(section=>{
  const summary=section.querySelector(':scope > summary');
  const summaryMatch=!active||normalize(summary?.textContent).includes(query);
  const rows=[...section.querySelectorAll('.planet-row')];
  const rowMatch=rows.some(row=>!row.hidden);
  const contentText=[...section.querySelectorAll(':scope > .menu-section-content button, :scope > .menu-section-content label, :scope > .menu-section-content .eyebrow')].map(el=>el.textContent).join(' ');
  const contentMatch=active&&normalize(contentText).includes(query);
  const visible=!active||summaryMatch||rowMatch||contentMatch;
  section.hidden=!visible;
  if(active&&visible)section.open=true;
 });
 const quick=document.querySelector('.menu-quick-links');
 if(quick)quick.hidden=active&&!normalize(quick.textContent).includes(query);
 const chooser=document.querySelector('#creator-scene-chooser');
 if(chooser)chooser.hidden=active&&!normalize(chooser.textContent).includes(query);
 const sections=[...document.querySelectorAll('.left-panel .menu-section')].filter(el=>!el.hidden).length;
 const quickVisible=quick&&!quick.hidden;
 const chooserVisible=chooser&&!chooser.hidden;
 const hasResults=matches>0||sections>0||quickVisible||chooserVisible;
 if(empty){empty.hidden=!active||hasResults;empty.setAttribute('role','status');empty.setAttribute('aria-live','polite');}
}
const menuSearch=document.querySelector('#menu-search');
menuSearch?.addEventListener('input',applyMenuSearch);
document.querySelector('#menu-search-clear')?.addEventListener('click',()=>{menuSearch.value='';applyMenuSearch();menuSearch.focus()});
addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
  event.preventDefault();menuSearch?.focus();menuSearch?.select();
 }
 if(event.key==='Escape'&&menuSearch?.value){menuSearch.value='';applyMenuSearch();menuSearch.blur()}
});

function frameVisibleObjects(options={}){
 const points=[];
 Object.entries(planets).forEach(([name,planet])=>{if(planet.group.visible){const p=planet.group.position,r=planet.radius||2;points.push({x:p.x,y:p.y,z:p.z,r})}});
 createdStars.forEach(star=>{if(star.orb.visible){const p=star.orb.position,r=star.size||2;points.push({x:p.x,y:p.y,z:p.z,r})}});
 satellites.forEach(item=>{if(item.pivot.visible){const p=item.pivot.getWorldPosition(new THREE.Vector3());points.push({x:p.x,y:p.y,z:p.z,r:1})}});
 const addObjectBounds=object=>{
  if(!object?.visible)return;
  const bounds=new THREE.Box3().setFromObject(object);
  if(bounds.isEmpty())return;
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  points.push({x:center.x,y:center.y,z:center.z,r:Math.max(size.x,size.y,size.z)*.5});
 };
 createdComets.forEach(item=>addObjectBounds(item.group));
 asteroidBelts.forEach(item=>addObjectBounds(item.group));
 constellations.forEach(item=>addObjectBounds(item.line));
 starClusters.forEach(item=>addObjectBounds(item.visual));
 systemNetworks.forEach(item=>addObjectBounds(item.visual));
 if(!points.length){controls.target.set(0,0,0);camera.position.set(0,24,34);controls.maxDistance=500;controls.update();return {count:0,distance:camera.position.distanceTo(controls.target)}}
 const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
 points.forEach(p=>{min.x=Math.min(min.x,p.x-p.r);min.y=Math.min(min.y,p.y-p.r);min.z=Math.min(min.z,p.z-p.r);max.x=Math.max(max.x,p.x+p.r);max.y=Math.max(max.y,p.y+p.r);max.z=Math.max(max.z,p.z+p.r)});
 const center=new THREE.Vector3((min.x+max.x)/2,(min.y+max.y)/2,(min.z+max.z)/2),span=Math.max(max.x-min.x,max.y-min.y,max.z-min.z,12),distance=Math.max(24,span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.32);
 controls.maxDistance=500;controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(0,.72,1).normalize().multiplyScalar(distance));controls.update();
 if(!options.silent)toast('Общий обзор · объектов: '+points.length);
 return {count:points.length,distance,center:center.toArray()};
}
function selectPlanet(name){
  if(!planets[name]||destroyedPlanets.has(name)){if(destroyedPlanets.has(name))toast('Планета уничтожена · восстановите её в разделе «Орудия»');return}
  if(!unlocked.has(name)&&!allTools&&mode!=='destroyer'){toast('Планета ещё не куплена · откройте её в магазине');return}if(mode==='creator'&&creatorScenePreset==='empty'&&!planets[name].customCreated){toast('В пустой вселенной добавляй собственные планеты через конструктор');return}
  currentPlanet=name;renderCreatorObjectList();Object.entries(planets).forEach(([planetName,planet])=>{planet.group.visible=mode==='destroyer'||(creatorScenePreset==='template'&&!planet.customCreated)||!!planet.customCreated});selectedStarId=null;document.querySelector('#star-editor').hidden=true;document.querySelector('#planet-editor').hidden=mode!=='creator'||(creatorScenePreset==='empty'&&!planets[name].customCreated);document.querySelector('#life-card').hidden=mode!=='creator'||(creatorScenePreset==='empty'&&!planets[name].customCreated);document.querySelectorAll('.planet-row').forEach(row=>{const rowName=row.dataset.planet;row.classList.toggle('selected',rowName===name);if(unlocked.has(rowName)||allTools){row.classList.remove('locked');const meta=row.querySelector('small');if(meta){const list=row.closest('#planet-list')||row.closest('#galaxy-world-list');const index=list?[...list.querySelectorAll('.planet-row')].indexOf(row):0;meta.textContent=String(index+1).padStart(2,'0')}}});populatePlanetEditor();updateSatelliteHud();
  setObjectTitle(name,'PLANET');
  document.querySelector('#world-name').textContent=mode==='creator'?'МОЯ ВСЕЛЕННАЯ':'ЦЕЛЬ · '+name.toUpperCase();
  const focus=planets[name].group.position.clone();const viewOffset=camera.position.clone().sub(controls.target);if(viewOffset.lengthSq()<.001)viewOffset.set(0,9,24);viewOffset.normalize().multiplyScalar(Math.max(30,planets[name].radius*5));controls.target.copy(focus);camera.position.copy(focus).add(viewOffset);controls.update();
  selectionHalo.parent?.remove(selectionHalo);planets[name].group.add(selectionHalo);selectionHalo.scale.setScalar(planets[name].radius*1.28);selectionHalo.visible=true;
  updateLifePanel(name);
  renderDestroyerConsole();updateHud();
}
function formatPopulation(value){const population=Math.max(0,Math.floor(Number(value)||0));if(population>=1000000000){const billions=population/1000000000;return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(billions)+' млрд'}if(population>=1000000)return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(population/1000000)+' млн';return population.toLocaleString('ru-RU')+' чел.'}
function formatRuCount(value,forms){const n=Math.abs(Math.floor(Number(value)||0)),last=n%10,lastTwo=n%100,index=lastTwo>=11&&lastTwo<=14?2:last===1?0:last>=2&&last<=4?1:2;return n+' '+forms[index]}
function updateLifePanel(name){
  const profile=lifeProfileFor(name),state=civilizationStateFor(name),roster=document.querySelector('#life-roster');
  const now=Date.now(),elapsed=Math.max(0,Math.min(8*60*60*1000,now-state.lastUpdated));if(elapsed>=60000&&state.population<99000000000){const growth=Math.max(1,Math.floor(state.population*.00012*(elapsed/3600000)));if(growth){state.population=Math.min(99000000000,state.population+growth);state.events.unshift({time:now,text:'Population grew by '+growth.toLocaleString('en-US')+' during your absence'});state.events=state.events.slice(0,8)}}state.lastUpdated=now;
  const economyElapsed=Math.max(0,Math.min(8*60*60*1000,now-state.lastEconomyUpdate));if(economyElapsed>=60000&&state.tradePartners.length){const routeCount=state.tradePartners.length,deliveries=Math.floor(economyElapsed/3600000*routeCount);if(deliveries){const suppliesGained=deliveries*4,researchGained=deliveries*2;state.supplies=Math.min(999999,state.supplies+suppliesGained);state.research=Math.min(999999,state.research+researchGained);state.prosperity=Math.min(100,state.prosperity+Math.min(5,deliveries));state.events.unshift({time:now,text:'Trade network delivered '+suppliesGained+' supplies and '+researchGained+' research'});state.events=state.events.slice(0,8);state.lastEconomyUpdate+=deliveries/routeCount*3600000}}
  document.querySelector('#life-world').textContent=name.toUpperCase();
  document.querySelector('#life-level').textContent=profile.level;
  roster.innerHTML='';
  profile.roster.forEach(([title,detail])=>{const item=document.createElement('div');item.className='life-entry';const strong=document.createElement('b');strong.textContent=title;const small=document.createElement('small');small.textContent=detail;item.append(strong,small);roster.append(item)});
  const level=document.querySelector('#civilization-level'),population=document.querySelector('#civilization-population'),contact=document.querySelector('#civilization-contact'),events=document.querySelector('#civilization-events');
  if(level)level.textContent='DEVELOPMENT · LEVEL '+state.level+'/5';if(population)population.textContent=formatPopulation(state.population)+' жителей · '+formatRuCount(state.settlements,['поселение','поселения','поселений'])+' · '+formatRuCount(state.tradePartners.length,['торговая связь','торговые связи','торговых связей']);if(contact)contact.textContent=profile.kind==='deity'?'✧ Seek a cosmic pact':'✧ Establish contact';
  const trade=document.querySelector('#civilization-trade'),diplomacy=document.querySelector('#civilization-diplomacy'),diplomacyStatus=document.querySelector('#civilization-diplomacy-status'),tech=document.querySelector('#civilization-tech'),researchButton=document.querySelector('#civilization-research'),city=document.querySelector('#civilization-city'),economy=document.querySelector('#civilization-economy');if(trade)trade.textContent='⇄ Open trade route';if(diplomacy)diplomacy.textContent='⚖ Form alliance';if(diplomacyStatus)diplomacyStatus.textContent=state.diplomacyPartners.length?'DIPLOMACY · '+state.diplomacyPartners.length+' ALLIANCE'+(state.diplomacyPartners.length===1?'':'S'):'DIPLOMACY · NO ALLIANCES';const nextResearchCost=state.technology>=5?0:15+state.technology*10;if(tech)tech.textContent=state.technology>=5?'TECHNOLOGY · MAX TIER 5 / 5':'TECHNOLOGY · TIER '+state.technology+' / 5 · NEXT '+nextResearchCost+' RESEARCH';if(researchButton){researchButton.disabled=state.technology>=5||state.research<nextResearchCost;researchButton.textContent=state.technology>=5?'✓ Technology mastered':'⌬ Research next era · '+nextResearchCost+' RP';}if(city)city.textContent='CITY DESIGN · '+state.cityStyle.toUpperCase();if(economy)economy.textContent='ECONOMY · '+state.supplies.toLocaleString('en-US')+' SUPPLIES · '+state.research.toLocaleString('en-US')+' RESEARCH · '+state.prosperity+'% PROSPERITY';
  if(events){events.innerHTML='';state.events.slice(0,4).forEach(event=>{const row=document.createElement('div');row.className='civilization-event';const dot=document.createElement('i');const label=document.createElement('span');label.textContent=event.text;const time=document.createElement('time');time.textContent=new Date(event.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});row.append(dot,label,time);events.append(row)})}
}
function createStarSystem(opts={}){
 const planetCount=THREE.MathUtils.clamp(Math.floor(Number(opts.planetCount)||4),2,6),spacing=Number(opts.spacing??4.5),inclinationOffset=Number(opts.inclination??0);
 if(!Number.isFinite(spacing)||spacing<3||spacing>10||!Number.isFinite(inclinationOffset)||inclinationOffset< -30||inclinationOffset>30){toast('Проверьте расстояние между орбитами и наклон');return false}
 if(createdStars.length>=100||Object.keys(planets).length+planetCount>100){toast('Недостаточно места для новой звёздной системы');return false}
 let systemIndex=1;while(createdStars.some(star=>star.name==='Система-'+systemIndex))systemIndex++;
 if(opts.position!==undefined&&(!Array.isArray(opts.position)||opts.position.length!==3||!opts.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=100))){toast('Координаты системы должны быть в диапазоне от −100 до 100');return false}
 const starName='Система-'+systemIndex,position=opts.position?opts.position.slice():[THREE.MathUtils.randFloat(-28,28),THREE.MathUtils.randFloat(-10,10),THREE.MathUtils.randFloat(-28,28)];
 const star=createStar({name:starName,position,size:1.05,color:opts.starColor||'#ffe0a0',brightness:1.35});
 if(!star)return false;
 const created=[];
 for(let i=0;i<planetCount;i++){
  let index=1;while(planets['World-'+index])index++;
  const name='World-'+index,radius=THREE.MathUtils.randFloat(.8,2.1),orbitRadius=6+i*spacing,phase=i/planetCount*Math.PI*2,inclination=THREE.MathUtils.clamp((i%3-1)*8+inclinationOffset,-60,60),tilt=inclination*Math.PI/180;
  const color=new THREE.Color().setHSL((.08+i*.137)%1,.58,.52);
  makePlanet(name,{color,radius,position:[position[0]+Math.cos(phase)*orbitRadius,position[1]+Math.sin(phase)*Math.sin(tilt)*orbitRadius,position[2]+Math.sin(phase)*Math.cos(tilt)*orbitRadius],ring:i===3,clouds:i%2===0,customCreated:true,orbit:{starName,radius:orbitRadius,speed:.014-i*.0015,inclination,phase}});
  syncPlanetOrbitGuide(planets[name]);unlocked.add(name);created.push(name);
 }
 if(opts.withBelt!==false&&planetCount>=3){const inner=6+spacing*.55,outer=inner+Math.min(1.8,spacing*.32);createAsteroidBelt({name:starName+' · Пояс',center:[0,0,0],innerRadius:inner,outerRadius:outer,count:220,color:'#b9a98b',tilt:inclinationOffset,speed:.0025,starName})}
 objects=Object.keys(planets).length+createdStars.length+satellites.length;
 currentPlanet=created[0];returnToGalaxyView();selectPlanet(currentPlanet);Object.values(planets).forEach(planet=>{planet.group.visible=true});saveUniverse();updateHud();
 toast(starName+' создана · '+planetCount+' планет на орбитах');return {star:starName,planets:created};
}
function createPlanet(opts={}){
  if(Object.keys(planets).length>=100){toast('В этой галактике уже достигнут предел в 100 планет');return false}
  let index=1;while(planets['World-'+index])index++;
  const requestedName=typeof opts.name==='string'?opts.name.trim():'',name=requestedName||'World-'+index;
  if(name.length>24||/[<>\u0000-\u001f\u007f]/.test(name)||Object.keys(planets).some(existing=>existing.toLowerCase()===name.toLowerCase())){toast('Название планеты пустое, слишком длинное или уже занято');return false}
  const radius=opts.radius===undefined?THREE.MathUtils.randFloat(1,3.2):Number(opts.radius);
  if(!Number.isFinite(radius)||radius<.6||radius>12){toast('Размер планеты должен быть от 0,6 до 12');return false}
  const position=opts.position===undefined?[THREE.MathUtils.randFloat(-42,42),THREE.MathUtils.randFloat(-18,18),THREE.MathUtils.randFloat(-42,42)]:opts.position;
  if(!Array.isArray(position)||position.length!==3||!position.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)){toast('Координаты должны быть в диапазоне от −100 до 100');return false}
  let color;try{color=new THREE.Color(opts.color||new THREE.Color().setHSL(Math.random(),.58,.52))}catch{toast('Некорректный цвет планеты');return false}
  makePlanet(name,{color,radius,position,ring:opts.ring===undefined?Math.random()>.72:!!opts.ring,clouds:opts.clouds===undefined?Math.random()>.35:!!opts.clouds,customCreated:true});
  unlocked.add(name);objects=Object.keys(planets).length+createdStars.length+satellites.length;selectPlanet(name);updateHud();saveUniverse();toast(name+' создана · собственная планета');return name;
}
function removeCreatedPlanet(name=currentPlanet){
  const p=planets[name];if(!p||!p.customCreated){toast('Можно удалять только планеты, созданные вами');return false}if(Object.keys(planets).length<=1){toast('В галактике должна остаться хотя бы одна планета');return false}
  satellites.filter(item=>item.owner===name).forEach(item=>{disposeObjectTree(item.pivot);disposeObjectTree(item.guide)});
  for(let i=satellites.length-1;i>=0;i--)if(satellites[i].owner===name)satellites.splice(i,1);
  clearPlanetOrbitGuide(p);disposeObjectTree(p.group);delete planets[name];unlocked.delete(name);delete civilizationStates[name];
  destroyedPlanets.delete(name);delete planetaryDamageState[name];
  try{localStorage.setItem('cosmos-destruction-state-v1',JSON.stringify(planetaryDamageState))}catch{}
  Object.values(civilizationStates).forEach(state=>{state.tradePartners=state.tradePartners.filter(x=>x!==name);state.diplomacyPartners=state.diplomacyPartners.filter(x=>x!==name)});
  currentPlanet=Object.keys(planets)[0];if(!currentPlanet)return false;
  objects=Object.keys(planets).length+createdStars.length+satellites.length;selectPlanet(currentPlanet);updateSatelliteHud();updateHud();saveUniverse();toast(name+' удалена');return true;
}
function populatePlanetEditor(){
  const p=planets[currentPlanet];if(!p)return;
  document.querySelector('#edit-name').value=currentPlanet;
  document.querySelector('#edit-size').value=p.radius;
  document.querySelector('#edit-size-value').textContent=p.radius.toFixed(1);
  document.querySelector('#edit-color').value='#'+p.body.material.color.getHexString();
  document.querySelector('#edit-ring').checked=!!p.hasRing;
  document.querySelector('#edit-clouds').checked=!!p.hasClouds;
  ['x','y','z'].forEach((axis,i)=>document.querySelector('#edit-'+axis).value=p.group.position.toArray()[i].toFixed(1));
 const select=document.querySelector('#planet-orbit-star');if(select){select.replaceChildren();const free=document.createElement('option');free.value='';free.textContent='Без орбиты';select.append(free);createdStars.forEach(star=>{const option=document.createElement('option');option.value=star.name;option.textContent=star.name;select.append(option)});select.value=p.orbit?.starName||'';document.querySelector('#planet-orbit-radius').value=p.orbit?.radius||12;document.querySelector('#planet-orbit-speed').value=Math.round((p.orbit?.speed||.008)*1000);document.querySelector('#planet-orbit-inclination').value=p.orbit?.inclination||0;document.querySelector('#planet-orbit-radius-value').textContent=Number(p.orbit?.radius||12).toFixed(1);document.querySelector('#planet-orbit-inclination-value').textContent=(p.orbit?.inclination||0)+'°';document.querySelector('#apply-planet-orbit').disabled=createdStars.length===0&&!p.orbit}
}
function applyPlanetEdits(){
  const p=planets[currentPlanet];if(!p)return;
  const inputName=document.querySelector('#edit-name').value.trim();
  const name=inputName||currentPlanet;
  if(!name||name.length>24||/[<>\u0000-\u001f\u007f]/.test(name)){toast('Название должно содержать от 1 до 24 допустимых символов');return}
  if(name!==currentPlanet&&Object.keys(planets).some(existing=>existing.toLowerCase()===name.toLowerCase())){toast('Это название планеты уже занято');return}
  const radius=Number(document.querySelector('#edit-size').value);
  const coords=['x','y','z'].map(axis=>Number(document.querySelector('#edit-'+axis).value));
  if(!Number.isFinite(radius)||radius<.6||radius>12||coords.some(v=>!Number.isFinite(v)||Math.abs(v)>100)){toast('Размер должен быть 0,6–12, координаты — от −100 до 100');return}
  const color=document.querySelector('#edit-color').value;
  if(!/^#[0-9a-f]{6}$/i.test(color)){toast('Выберите корректный цвет планеты');return}
  const hasRing=document.querySelector('#edit-ring').checked,hasClouds=document.querySelector('#edit-clouds').checked;
  p.body.geometry.dispose();p.body.geometry=new THREE.SphereGeometry(radius,64,64);
  p.cloud.geometry.dispose();p.cloud.geometry=new THREE.SphereGeometry(radius*1.012,48,48);
  p.cloud.material.opacity=hasClouds?.13:0;
  if(hasRing&&!p.ringMesh){p.ringMesh=new THREE.Mesh(new THREE.RingGeometry(radius*1.35,radius*2.05,96),new THREE.MeshBasicMaterial({color:0xd9c69d,side:THREE.DoubleSide,transparent:true,opacity:.65}));p.ringMesh.rotation.x=Math.PI/2.35;p.group.add(p.ringMesh)}
  else if(!hasRing&&p.ringMesh){p.group.remove(p.ringMesh);p.ringMesh.geometry.dispose();p.ringMesh.material.dispose();p.ringMesh=null}
  else if(p.ringMesh){p.ringMesh.geometry.dispose();p.ringMesh.geometry=new THREE.RingGeometry(radius*1.35,radius*2.05,96)}
  p.hasRing=hasRing;p.hasClouds=hasClouds;
  p.radius=radius;p.body.material.color.set(color);p.base=p.body.material.color.clone();
  p.group.position.set(...coords);
  if(name!==currentPlanet){const previousName=currentPlanet,entries=Object.entries(planets);delete planets[previousName];const rebuilt={};entries.forEach(([key,value])=>rebuilt[key===previousName?name:key]=value);Object.keys(planets).forEach(key=>delete planets[key]);Object.assign(planets,rebuilt);if(unlocked.has(previousName)){unlocked.delete(previousName);unlocked.add(name)}if(civilizationStates[previousName]){civilizationStates[name]=civilizationStates[previousName];delete civilizationStates[previousName]}satellites.forEach(item=>{if(item.owner===previousName)item.owner=name});Object.values(civilizationStates).forEach(state=>{state.tradePartners=state.tradePartners.map(partner=>partner===previousName?name:partner);state.diplomacyPartners=state.diplomacyPartners.map(partner=>partner===previousName?name:partner)});if(destroyedPlanets.has(previousName)){destroyedPlanets.delete(previousName);destroyedPlanets.add(name)}if(planetaryDamageState[previousName]){planetaryDamageState[name]=planetaryDamageState[previousName];delete planetaryDamageState[previousName]}currentPlanet=name}
  controls.target.copy(p.group.position);refreshPlanetList();setObjectTitle(currentPlanet,'PLANET');document.querySelector('#world-name').textContent=currentPlanet.toUpperCase()+' SYSTEM';populatePlanetEditor();updateHud();saveUniverse();toast('Планета обновлена · изменения сохранены');
}
document.querySelector('#edit-size').addEventListener('input',e=>document.querySelector('#edit-size-value').textContent=Number(e.target.value).toFixed(1));
document.querySelector('#apply-planet').addEventListener('click',applyPlanetEdits);
['planet-orbit-radius','planet-orbit-speed','planet-orbit-inclination'].forEach(id=>document.querySelector('#'+id).addEventListener('input',()=>{document.querySelector('#planet-orbit-radius-value').textContent=Number(document.querySelector('#planet-orbit-radius').value).toFixed(1);document.querySelector('#planet-orbit-inclination-value').textContent=document.querySelector('#planet-orbit-inclination').value+'°'}));
document.querySelector('#apply-planet-orbit').addEventListener('click',()=>{const starName=document.querySelector('#planet-orbit-star').value;const ok=configurePlanetOrbit(currentPlanet,{starName,radius:Number(document.querySelector('#planet-orbit-radius').value),speed:Number(document.querySelector('#planet-orbit-speed').value)/1000,inclination:Number(document.querySelector('#planet-orbit-inclination').value)});if(!ok)toast('Проверьте параметры орбиты и выберите звезду')});
document.querySelector('#civilization-contact').addEventListener('click',interactWithCivilization);document.querySelector('#civilization-trade').addEventListener('click',openTradeRoute);document.querySelector('#civilization-diplomacy').addEventListener('click',formAlliance);document.querySelector('#civilization-research').addEventListener('click',researchNextEra);
function isValidPlanetRecord(p){
  const validColor=(typeof p?.color==='number'&&Number.isInteger(p.color)&&p.color>=0&&p.color<=0xffffff)||(typeof p?.color==='string'&&p.color.length<=40&&CSS.supports('color',p.color));
  return !!p&&typeof p.name==='string'&&!!p.name.trim()&&p.name===p.name.trim()&&p.name.length<=32&&!/[\u0000-\u001f\u007f]/.test(p.name)&&Array.isArray(p.position)&&p.position.length===3&&p.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)&&Number.isFinite(Number(p.radius))&&Number(p.radius)>=.25&&Number(p.radius)<=12&&validColor&&(p.orbit===undefined||p.orbit===null||(typeof p.orbit.starName==='string'&&p.orbit.starName.length<=24&&Number.isFinite(Number(p.orbit.radius))&&Number(p.orbit.radius)>=1&&Number(p.orbit.radius)<=100&&Number.isFinite(Number(p.orbit.speed))&&Number(p.orbit.speed)>=.0001&&Number(p.orbit.speed)<=.03&&Number.isFinite(Number(p.orbit.inclination))&&Number(p.orbit.inclination)>=-90&&Number(p.orbit.inclination)<=90&&Number.isFinite(Number(p.orbit.phase))));
}
function universeSnapshot(){
  return {version:1,coins,energy,unlocked:[...unlocked],currentPlanet,civilizations:Object.fromEntries(Object.entries(civilizationStates).map(([name,state])=>[name,{...state,events:Array.isArray(state.events)?state.events.slice(0,8):[],lastUpdated:Number.isFinite(state.lastUpdated)?state.lastUpdated:Date.now()}])),planets:Object.entries(planets).map(([name,p])=>({name,radius:p.radius,color:'#'+p.base.getHexString(),position:p.group.position.toArray(),ring:p.hasRing,clouds:p.hasClouds,customCreated:p.customCreated,orbit:p.orbit?{...p.orbit}:null})),destroyedPlanets:[...destroyedPlanets],stars:createdStars.map(s=>({name:s.name,color:s.color,size:s.size,brightness:s.brightness,position:s.orb.position.toArray(),binary:s.binary?{...s.binary}:null})),comets:createdComets.map(c=>({name:c.name,color:c.color,size:c.size,center:c.center.slice(),radius:c.radius,speed:c.speed,phase:c.phase,inclination:c.inclination,eccentricity:c.eccentricity,starName:c.starName||null})),asteroidBelts:asteroidBelts.map(b=>({name:b.name,center:b.center.slice(),innerRadius:b.innerRadius,outerRadius:b.outerRadius,count:b.count,color:b.color,tilt:b.tilt,speed:b.speed,starName:b.starName||null})),constellations:constellations.map(item=>({name:item.name,stars:item.stars.slice()})),starClusters:starClusters.map(item=>({name:item.name,stars:item.stars.slice(),center:item.center.slice(),spread:item.spread,shape:item.shape,color:item.color})),systemNetworks:systemNetworks.map(item=>({name:item.name,stars:item.stars.slice(),color:item.color})),satellites:satellites.map(s=>({owner:s.owner,name:s.name,life:s.life,orbitRadius:s.orbitRadius,size:s.mesh.geometry.parameters.radius,speed:s.speed,phase:((s.pivot.rotation.y%(Math.PI*2))+Math.PI*2)%(Math.PI*2),color:'#'+s.mesh.material.color.getHexString()})),moon:satellites.length>0,objects,destruction:JSON.parse(JSON.stringify(planetaryDamageState))};
}
function persistGalaxyCatalog(){if(isSwitchingGalaxy||!galaxies.length)return true;const active=galaxies.find(g=>g.id===activeGalaxyId);if(active)active.data=universeSnapshot();try{localStorage.setItem('cosmos-galaxies-v1',JSON.stringify({version:1,activeGalaxyId,galaxies}));return true}catch(err){return false}}
function saveUniverse(){try{const data=universeSnapshot();localStorage.setItem('cosmos-universe-v1',JSON.stringify(data));if(!isSwitchingGalaxy&&galaxies.length){const active=galaxies.find(g=>g.id===activeGalaxyId);if(active)active.data=data;persistGalaxyCatalog()}toast('Вселенная сохранена на этом устройстве')}catch(err){toast('Сохранение недоступно в этом браузере')}}
function galaxyMultiplier(){const index=Math.max(0,galaxies.findIndex(g=>g.id===activeGalaxyId));return 1+index*.5}
let progressionBonus=0;let progressionResearch=[];function setProgressionModifiers(bonus=0,research=[]){progressionBonus=THREE.MathUtils.clamp(Number(bonus)||0,0,100);progressionResearch=Array.isArray(research)?research.filter(x=>typeof x==='string'):[];controls.dampingFactor=progressionResearch.includes('Точная навигация')?.09:.045}function grantGalaxyCredits(base){const active=galaxies.find(g=>g.id===activeGalaxyId);if(active?.custom&&!active.progressionUnlocked)return 0;const researchBonus=(progressionResearch.includes('Эффективность добычи') ? 0.15 : 0)+(progressionResearch.includes('Галактическая логистика') ? 0.1 : 0);const amount=Math.round(base*galaxyMultiplier()*(1+progressionBonus+researchBonus));if(!infinite)coins+=amount;return amount}
function seededRandom(seed){let value=seed>>>0;return()=>{value=(value*1664525+1013904223)>>>0;return value/4294967296}}
function makeNebulaTexture(colorHex,seed=1){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');const hue=new THREE.Color(colorHex);const r=Math.round(hue.r*255),g=Math.round(hue.g*255),b=Math.round(hue.b*255);const gradient=ctx.createRadialGradient(128,128,5,128,128,126);gradient.addColorStop(0,`rgba(${r},${g},${b},.24)`);gradient.addColorStop(.24,`rgba(${r},${g},${b},.12)`);gradient.addColorStop(.62,`rgba(${r},${g},${b},.035)`);gradient.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);let value=seed>>>0;for(let i=0;i<34;i++){value=(value*1664525+1013904223)>>>0;const x=value/4294967296*256;value=(value*1664525+1013904223)>>>0;const y=value/4294967296*256;const radius=8+(value%36);ctx.beginPath();ctx.fillStyle=`rgba(${r},${g},${b},.025)`;ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill()}const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture}
function configureStarSystem(starName,options={}){
 const star=createdStars.find(item=>item.name===starName);if(!star||!options||typeof options!=='object')return false;
 const members=Object.entries(planets).filter(([,planet])=>planet.orbit?.starName===starName).sort((a,b)=>a[1].orbit.radius-b[1].orbit.radius);
 if(!members.length)return false;
 const spacing=Number(options.spacing??(members.length>1?members[1][1].orbit.radius-members[0][1].orbit.radius:4.5));
 const inclinationOffset=Number(options.inclination??0),speedMultiplier=Number(options.speedMultiplier??1);
 if(!Number.isFinite(spacing)||spacing<3||spacing>10||!Number.isFinite(inclinationOffset)||inclinationOffset< -30||inclinationOffset>30||!Number.isFinite(speedMultiplier)||speedMultiplier<.25||speedMultiplier>3)return false;
 members.forEach(([,planet],index)=>{const orbit=planet.orbit;orbit.radius=6+index*spacing;orbit.inclination=THREE.MathUtils.clamp((index%3-1)*8+inclinationOffset,-60,60);orbit.speed=THREE.MathUtils.clamp((.014-index*.0015)*speedMultiplier,.0001,.03);syncPlanetOrbitGuide(planet)});
 saveUniverse();toast('Звёздная система обновлена · '+members.length+' планет');return {star:starName,planets:members.map(([name])=>name),spacing,inclination:inclinationOffset,speedMultiplier};
}
function configureGalaxyStructure(options={}){const galaxy=galaxies.find(g=>g.id===activeGalaxyId);if(!galaxy||!options||typeof options!=='object')return false;const density=Number(options.density??galaxy.density??1850),arms=Number(options.arms??galaxy.arms??5),radius=Number(options.radius??galaxy.radius??125);if(!Number.isInteger(density)||density<500||density>5000||!Number.isInteger(arms)||arms<2||arms>8||!Number.isFinite(radius)||radius<50||radius>180)return false;galaxy.density=density;galaxy.arms=arms;galaxy.radius=radius;setGalaxyAppearance(galaxy.theme||'violet',true);persistGalaxyCatalog();return {density,arms,radius}}
function setGalaxyAppearance(themeKey='violet',animate=true){
 const key=galaxyThemes[themeKey]?themeKey:'violet',theme=galaxyThemes[key],galaxy=galaxies.find(g=>g.id===activeGalaxyId);
 const layout=['spiral','elliptical','ring','scattered'].includes(galaxy?.layout)?galaxy.layout:'spiral';
 const density=THREE.MathUtils.clamp(Math.round(Number(galaxy?.density)||1850),500,5000),arms=THREE.MathUtils.clamp(Math.round(Number(galaxy?.arms)||5),2,8),radius=THREE.MathUtils.clamp(Number(galaxy?.radius)||125,50,180);
 const themeSelect=document.querySelector('#galaxy-theme'),layoutSelect=document.querySelector('#galaxy-layout');
 if(themeSelect)themeSelect.value=key;if(layoutSelect)layoutSelect.value=layout;
 const densityInput=document.querySelector('#galaxy-density'),armsInput=document.querySelector('#galaxy-arms'),radiusInput=document.querySelector('#galaxy-radius');
 if(densityInput)densityInput.value=String(density);if(armsInput)armsInput.value=String(arms);if(radiusInput)radiusInput.value=String(radius);
 const densityValue=document.querySelector('#galaxy-density-value'),armsValue=document.querySelector('#galaxy-arms-value'),radiusValue=document.querySelector('#galaxy-radius-value');
 if(densityValue)densityValue.textContent=String(density);if(armsValue)armsValue.textContent=String(arms);if(radiusValue)radiusValue.textContent=String(radius);
 if(galaxyVisual){scene.remove(galaxyVisual);galaxyVisual.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{m.map?.dispose();m.dispose()})}})}
 const group=new THREE.Group();group.name='GalaxyAtmosphere';
 const identity=String(galaxy?.id||activeGalaxyId);let identitySeed=0;for(let i=0;i<identity.length;i++)identitySeed=(identitySeed*31+identity.charCodeAt(i))>>>0;
 const rand=seededRandom((key.length*7919)+(identitySeed||1)),count=density,positions=new Float32Array(count*3),colors=new Float32Array(count*3),c1=new THREE.Color(theme.core),c2=new THREE.Color(theme.arm);
 for(let i=0;i<count;i++){
  const arm=i%arms;let radial,angle,y,z;
  if(layout==='spiral'){radial=7+Math.pow(rand(),.72)*(radius-7);angle=arm*Math.PI*2/arms+radial*.018+(rand()-.5)*.62;y=Math.sin(angle)*radial*.58;z=(rand()-.5)*radius*.2}
  else if(layout==='elliptical'){radial=8+Math.sqrt(rand())*(radius-8);angle=rand()*Math.PI*2;y=Math.sin(angle)*radial*.52;z=(rand()-.5)*radius*.21}
  else if(layout==='ring'){radial=radius*.54+(rand()-.5)*radius*.2;angle=rand()*Math.PI*2;y=Math.sin(angle)*radial*.2;z=(rand()-.5)*radius*.14}
  else{radial=rand()*radius*.9;angle=rand()*Math.PI*2;y=(rand()-.5)*radius*.62;z=(rand()-.5)*radius*.62}
  positions[i*3]=Math.cos(angle)*radial;positions[i*3+1]=y;positions[i*3+2]=z;
  const mix=THREE.MathUtils.clamp(radial/radius,0,1)*.72,color=c1.clone().lerp(c2,mix);
  colors[i*3]=color.r;colors[i*3+1]=color.g;colors[i*3+2]=color.b;
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 const points=new THREE.Points(geometry,new THREE.PointsMaterial({size:1.55,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));group.add(points);
 const core=new THREE.Mesh(new THREE.SphereGeometry(12,24,24),new THREE.MeshBasicMaterial({color:theme.core,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));core.position.set(0,0,-5);group.add(core);
 const halo=new THREE.Mesh(new THREE.SphereGeometry(radius*.19,24,24),new THREE.MeshBasicMaterial({color:theme.arm,transparent:true,opacity:0,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending}));group.add(halo);
 const clouds=[];for(let i=0;i<3;i++){const material=new THREE.SpriteMaterial({map:makeNebulaTexture(i===1?theme.arm:theme.core,identitySeed+i+1),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});const sprite=new THREE.Sprite(material);sprite.position.set((i-1)*25,(i%2?13:-10),-8-i*3);sprite.scale.set(radius*.62+i*9,radius*.42+i*7,1);group.add(sprite);clouds.push(sprite)}
 group.position.set(-68,34,-125);group.rotation.set(.28,.18,-.16);group.userData={points,core,halo,clouds,started:performance.now(),duration:animate?1250:0,layout,density,arms,radius};scene.add(group);galaxyVisual=group;
 if(!animate){points.material.opacity=.48;core.material.opacity=.075;halo.material.opacity=.035;clouds.forEach((sprite,i)=>sprite.material.opacity=.12-i*.018);group.userData.duration=0}
}
function travelToGalaxy(themeKey){setGalaxyAppearance(themeKey,true);galaxyTravelUntil=performance.now()+1100;document.body.classList.remove('galaxy-travel');void document.body.offsetWidth;document.body.classList.add('galaxy-travel');setTimeout(()=>document.body.classList.remove('galaxy-travel'),1150)}
function updateGalaxyUI(){const select=document.querySelector('#galaxy-select');if(!select)return;select.innerHTML='';galaxies.forEach((g,i)=>{const option=document.createElement('option');option.value=g.id;option.textContent=g.name;option.selected=g.id===activeGalaxyId;select.append(option)});document.querySelector('#galaxy-count').textContent=String(galaxies.length).padStart(2,'0')+' / 12 GALAXIES';document.querySelector('#galaxy-multiplier').textContent='×'+galaxyMultiplier().toFixed(1)+' CREDITS';document.querySelector('#delete-galaxy').disabled=galaxies.length<=1;const active=galaxies.find(g=>g.id===activeGalaxyId);const themeSelect=document.querySelector('#galaxy-theme');if(themeSelect)themeSelect.value=galaxyThemes[active?.theme]?active.theme:'violet';const layoutSelect=document.querySelector('#galaxy-layout');if(layoutSelect)layoutSelect.value=['spiral','elliptical','ring','scattered'].includes(active?.layout)?active.layout:'spiral'}
function validGalaxySnapshot(data){if(!data||data.version!==1||!Array.isArray(data.planets)||data.planets.length<1||data.planets.length>100||!data.planets.every(isValidPlanetRecord))return false;const names=new Set(data.planets.map(p=>p.name)),normalizedNames=new Set(data.planets.map(p=>p.name.toLowerCase()));const validVector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=100);const validComets=data.comets===undefined||(Array.isArray(data.comets)&&data.comets.length<=100&&data.comets.every(o=>o&&typeof o.name==='string'&&o.name.length>0&&o.name.length<=24&&validVector(o.center)&&Number.isFinite(o.radius)&&o.radius>=3&&o.radius<=80&&Number.isFinite(o.speed)&&o.speed>=.001&&o.speed<=.05&&Number.isFinite(o.size)&&o.size>=.12&&o.size<=1.2&&Number.isFinite(o.phase)&&Number.isFinite(o.inclination)&&Math.abs(o.inclination)<=90&&Number.isFinite(o.eccentricity??0)&&Number(o.eccentricity??0)>=0&&Number(o.eccentricity??0)<=.85&&(o.starName===undefined||o.starName===null||typeof o.starName==='string'&&o.starName.length<=24)&&/^#[0-9a-f]{6}$/i.test(o.color)));const validBelts=data.asteroidBelts===undefined||(Array.isArray(data.asteroidBelts)&&data.asteroidBelts.length<=30&&data.asteroidBelts.every(o=>o&&typeof o.name==='string'&&o.name.length>0&&o.name.length<=24&&validVector(o.center)&&Number.isFinite(o.innerRadius)&&Number.isFinite(o.outerRadius)&&o.innerRadius>=2&&o.outerRadius<=90&&o.outerRadius-o.innerRadius>=1&&Number.isInteger(o.count)&&o.count>=40&&o.count<=600&&Number.isFinite(o.tilt)&&Math.abs(o.tilt)<=90&&Number.isFinite(o.speed)&&o.speed>=.0005&&o.speed<=.03&&(o.starName===undefined||o.starName===null||typeof o.starName==='string'&&o.starName.length<=24)&&/^#[0-9a-f]{6}$/i.test(o.color)));const validDestruction=data.destruction===undefined||(data.destruction&&typeof data.destruction==='object'&&!Array.isArray(data.destruction)&&Object.keys(data.destruction).length<=100&&Object.entries(data.destruction).every(([name,item])=>names.has(name)&&item&&typeof item==='object'&&Number.isFinite(Number(item.damage))&&Number(item.damage)>=0&&Number(item.damage)<=100&&Number.isFinite(Number(item.populationDamage))&&Number(item.populationDamage)>=0&&Number(item.populationDamage)<=100&&Number.isFinite(Number(item.earned))&&Number(item.earned)>=0&&Number(item.earned)<=1000000000&&Number.isInteger(Number(item.impacts))&&Number(item.impacts)>=0&&Number(item.impacts)<=1000000&&(item.initialPopulation===undefined||Number.isFinite(Number(item.initialPopulation))&&Number(item.initialPopulation)>=0&&Number(item.initialPopulation)<=99000000000)&&(item.initialSettlements===undefined||Number.isFinite(Number(item.initialSettlements))&&Number(item.initialSettlements)>=0&&Number(item.initialSettlements)<=6)));const stars=Array.isArray(data.stars)?data.stars:[],starNames=new Set(stars.map(s=>typeof s?.name==='string'?s.name.toLowerCase():'').filter(Boolean)),validStars=(data.stars===undefined||Array.isArray(data.stars)&&stars.length<=100&&stars.every(s=>s&&typeof s.name==='string'&&s.name.trim()===s.name&&s.name.length>0&&s.name.length<=24&&!/[<>\u0000-\u001f\u007f]/.test(s.name)&&Array.isArray(s.position)&&validVector(s.position)&&Number.isFinite(s.size)&&s.size>=.15&&s.size<=1.8&&Number.isFinite(s.brightness)&&s.brightness>=.2&&s.brightness<=3&&/^#[0-9a-f]{6}$/i.test(s.color)&&(s.binary===undefined||s.binary===null||Array.isArray(s.binary.center)&&validVector(s.binary.center)&&Number.isFinite(s.binary.radius)&&s.binary.radius>=1&&s.binary.radius<=12&&Number.isFinite(s.binary.speed)&&s.binary.speed>=.002&&s.binary.speed<=.04&&[-1,1].includes(s.binary.side)&&Number.isFinite(s.binary.phase)))&&starNames.size===stars.length);const validRelations=(records,key,min,max,limit)=>records===undefined||Array.isArray(records)&&records.length<=limit&&records.every((item,index)=>item&&typeof item.name==='string'&&item.name.trim()===item.name&&item.name.length>0&&item.name.length<=24&&!records.slice(0,index).some(other=>other.name.toLowerCase()===item.name.toLowerCase())&&Array.isArray(item.stars)&&item.stars.length>=min&&item.stars.length<=max&&new Set(item.stars).size===item.stars.length&&item.stars.every(name=>typeof name==='string'&&starNames.has(name.toLowerCase())));const validConstellations=validRelations(data.constellations,'stars',3,5,100),validNetworks=validRelations(data.systemNetworks,'stars',2,20,20),validClusters=validRelations(data.starClusters,'stars',2,16,20)&&(data.starClusters===undefined||data.starClusters.every(item=>validVector(item.center)&&Number.isFinite(item.spread)&&item.spread>=3&&item.spread<=30&&['compact','spherical','ring','line'].includes(item.shape)&&/^#[0-9a-f]{6}$/i.test(item.color)));const validOrbitLinks=data.planets.every(p=>!p.orbit||starNames.has(p.orbit.starName.toLowerCase()))&&(!data.comets||data.comets.every(o=>!o.starName||starNames.has(o.starName.toLowerCase())))&&(!data.asteroidBelts||data.asteroidBelts.every(o=>!o.starName||starNames.has(o.starName.toLowerCase())));const validSatellites=data.satellites===undefined||(Array.isArray(data.satellites)&&data.satellites.length<=500&&data.satellites.every((item,index)=>{if(!item||typeof item.owner!=='string'||!names.has(item.owner)||typeof item.name!=='string'||item.name.trim()!==item.name||item.name.length<1||item.name.length>24||/[<>\u0000-\u001f\u007f]/.test(item.name)||!Number.isFinite(item.orbitRadius)||item.orbitRadius<Math.max((data.planets.find(p=>p.name===item.owner)?.radius||0)+1,2)||item.orbitRadius>18||!Number.isFinite(item.size)||item.size<.12||item.size>1.5||!Number.isFinite(item.speed)||item.speed<.001||item.speed>.03||!Number.isFinite(item.phase)||Math.abs(item.phase)>Math.PI*2||!/^#[0-9a-f]{6}$/i.test(item.color)||!(item.life===undefined||item.life===null||item.life==='lunar-aliens'))return false;const sameOwner=data.satellites.slice(0,index).filter(other=>other.owner===item.owner);return sameOwner.length<5}));const validCivilizations=data.civilizations===undefined||(data.civilizations&&typeof data.civilizations==='object'&&!Array.isArray(data.civilizations)&&Object.keys(data.civilizations).length<=100&&Object.entries(data.civilizations).every(([name,state])=>names.has(name)&&state&&typeof state==='object'&&!Array.isArray(state)&&Number.isFinite(Number(state.level))&&Number(state.level)>=1&&Number(state.level)<=5&&Number.isFinite(Number(state.population))&&Number(state.population)>=0&&Number(state.population)<=99000000000&&Number.isFinite(Number(state.settlements??2))&&Number(state.settlements??2)>=0&&Number(state.settlements??2)<=6&&Number.isFinite(Number(state.contacts??0))&&Number(state.contacts??0)>=0&&Number(state.contacts??0)<=99999&&(state.events===undefined||Array.isArray(state.events)&&state.events.length<=8&&state.events.every(event=>event&&typeof event.text==='string'&&event.text.length<=240&&Number.isFinite(Number(event.time))))&&(state.tradePartners===undefined||Array.isArray(state.tradePartners)&&state.tradePartners.length<=100&&state.tradePartners.every(partner=>typeof partner==='string'&&partner!==name&&names.has(partner)))&&(state.diplomacyPartners===undefined||Array.isArray(state.diplomacyPartners)&&state.diplomacyPartners.length<=100&&state.diplomacyPartners.every(partner=>typeof partner==='string'&&partner!==name&&names.has(partner)))&&['dome','spire','terrace','crystal','temple',undefined,null].includes(state.cityStyle)));return validStars&&validConstellations&&validNetworks&&validClusters&&validOrbitLinks&&validComets&&validBelts&&validDestruction&&validSatellites&&validCivilizations&&names.size===data.planets.length&&normalizedNames.size===data.planets.length&&(data.destroyedPlanets===undefined||(Array.isArray(data.destroyedPlanets)&&data.destroyedPlanets.length<=100&&data.destroyedPlanets.every(name=>typeof name==='string'&&names.has(name))&&new Set(data.destroyedPlanets).size===data.destroyedPlanets.length))}
function applyGalaxySnapshot(data){if(!validGalaxySnapshot(data))throw new Error('Invalid galaxy data');isSwitchingGalaxy=true;planetaryDamageState=data.destruction&&typeof data.destruction==='object'?Object.fromEntries(Object.entries(data.destruction).map(([name,item])=>[name,{damage:THREE.MathUtils.clamp(Number(item.damage)||0,0,100),populationDamage:THREE.MathUtils.clamp(Number(item.populationDamage)||0,0,100),earned:Math.max(0,Number(item.earned)||0),impacts:Math.max(0,Math.floor(Number(item.impacts)||0)),...(Number.isFinite(Number(item.initialPopulation))?{initialPopulation:THREE.MathUtils.clamp(Number(item.initialPopulation),0,99000000000)}:{}),...(Number.isFinite(Number(item.initialSettlements))?{initialSettlements:THREE.MathUtils.clamp(Number(item.initialSettlements),0,6)}:{})}])):{};try{localStorage.setItem('cosmos-destruction-state-v1',JSON.stringify(planetaryDamageState))}catch{}clearCreatedStars();destroyedPlanets.clear();Object.values(planets).forEach(p=>disposeObjectTree(p.group));Object.keys(planets).forEach(k=>delete planets[k]);clearSatellites();Object.keys(civilizationStates).forEach(k=>delete civilizationStates[k]);if(data.civilizations&&typeof data.civilizations==='object')Object.entries(data.civilizations).forEach(([name,state])=>{if(typeof name==='string'&&state&&Number.isFinite(Number(state.level)))civilizationStates[name]={level:THREE.MathUtils.clamp(Number(state.level),1,5),contacts:Math.max(0,Math.min(99999,Number(state.contacts)||0)),population:Math.max(0,Math.min(99000000000,Number(state.population)||0)),settlements:THREE.MathUtils.clamp(Number.isFinite(Number(state.settlements))?Number(state.settlements):2,0,6),lastContact:typeof state.lastContact==='string'?state.lastContact:null,lastUpdated:Number.isFinite(Number(state.lastUpdated))?Number(state.lastUpdated):Date.now(),events:Array.isArray(state.events)?state.events.filter(e=>e&&typeof e.text==='string'&&Number.isFinite(Number(e.time))).slice(0,8):[],technology:THREE.MathUtils.clamp(Number(state.technology)||Number(state.level)||1,1,5),tradePartners:Array.isArray(state.tradePartners)?state.tradePartners.filter(n=>typeof n==='string'&&n!==name&&data.planets.some(p=>p.name===n)).slice(0,100):[],diplomacyPartners:Array.isArray(state.diplomacyPartners)?state.diplomacyPartners.filter(n=>typeof n==='string'&&n!==name&&data.planets.some(p=>p.name===n)).slice(0,100):[],supplies:THREE.MathUtils.clamp(Number.isFinite(Number(state.supplies))?Number(state.supplies):100,0,999999),research:THREE.MathUtils.clamp(Number.isFinite(Number(state.research))?Number(state.research):20,0,999999),prosperity:THREE.MathUtils.clamp(Number.isFinite(Number(state.prosperity))?Number(state.prosperity):50,0,100),lastEconomyUpdate:Number.isFinite(Number(state.lastEconomyUpdate))?Number(state.lastEconomyUpdate):Date.now(),cityStyle:['dome','spire','terrace','crystal','temple'].includes(state.cityStyle)?state.cityStyle:null}});debris.forEach(d=>{scene.remove(d.mesh);d.mesh.geometry.dispose();d.mesh.material.dispose()});debris.length=0;data.planets.forEach(p=>makePlanet(p.name,{color:new THREE.Color(p.color),radius:Number(p.radius),position:p.position,ring:!!p.ring,clouds:!!p.clouds,customCreated:!!p.customCreated,orbit:p.orbit||null}));(Array.isArray(data.destroyedPlanets)?data.destroyedPlanets:[]).forEach(name=>{if(planets[name]){destroyedPlanets.add(name);planets[name].group.visible=false}});if(Array.isArray(data.stars))data.stars.slice(0,100).forEach(s=>{if(s&&typeof s.name==='string'&&s.name.length<=24&&Array.isArray(s.position)&&s.position.length===3&&s.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=100))createStar({name:s.name,color:s.color,size:s.size,brightness:s.brightness,position:s.position,binary:s.binary})});if(Array.isArray(data.comets))data.comets.forEach(o=>createComet(o));if(Array.isArray(data.asteroidBelts))data.asteroidBelts.forEach(o=>createAsteroidBelt(o));restoreConstellations(data.constellations);restoreStarClusters(data.starClusters);restoreSystemNetworks(data.systemNetworks);Object.values(planets).forEach(syncPlanetOrbitGuide);coins=Math.max(0,Math.min(100000000,Number(data.coins)||0));energy=THREE.MathUtils.clamp(Number(data.energy)||0,0,100);unlocked=new Set(Array.isArray(data.unlocked)?data.unlocked.filter(n=>planets[n]):Object.keys(planets).slice(0,2));if(Array.isArray(data.satellites))data.satellites.slice(0,500).forEach(s=>{if(s&&typeof s.owner==='string'&&planets[s.owner])addSatellite(s.owner,{...s,name:s.name||(s.owner==='Earth'?'Moon':'Спутник'),life:s.life||(s.owner==='Earth'?'lunar-aliens':null)})});else if(data.moon)addSatellite(data.currentPlanet&&planets[data.currentPlanet]?data.currentPlanet:Object.keys(planets)[0],{name:'Moon',life:'lunar-aliens'});objects=Math.max(Object.keys(planets).length,Math.min(1000,Number(data.objects)||Object.keys(planets).length));currentPlanet=planets[data.currentPlanet]?data.currentPlanet:Object.keys(planets)[0];infinite=false;allTools=false;isSwitchingGalaxy=false;planetTravelActive=false;removeSurfacePatch();Object.values(planets).forEach(p=>p.group.visible=true);createdStars.forEach(s=>{s.orb.visible=true;s.glow.visible=true;if(s.light)s.light.visible=true});satellites.forEach(s=>{s.pivot.visible=true;s.guide.visible=true});sun.visible=true;sunGlow.visible=true;stars.visible=true;nebula.visible=true;if(galaxyVisual)galaxyVisual.visible=true;orbitGuides.forEach(line=>line.visible=true);tradeRouteLines.forEach(line=>line.visible=true);controls.minDistance=5;controls.maxDistance=85;camera.position.set(0,9,24);controls.target.set(0,0,0);controls.update();refreshPlanetList();selectPlanet(currentPlanet);rebuildTradeRoutes();updateGalaxyUI();updateHud();applyModeScene();frameVisibleObjects({silent:true})}
function switchGalaxy(id){if(id===activeGalaxyId)return;window.COSMOS_AUDIO?.play('open');const next=galaxies.find(g=>g.id===id);if(!next)return;if(planetTravelActive)returnToGalaxyView();const current=galaxies.find(g=>g.id===activeGalaxyId);if(current)current.data=universeSnapshot();try{applyGalaxySnapshot(next.data);activeGalaxyId=id;updateGalaxyUI();travelToGalaxy(next.theme||'violet');persistGalaxyCatalog();toast('Открыта галактика: '+next.name)}catch(err){toast('Не удалось открыть галактику · сохранение повреждено');if(current)applyGalaxySnapshot(current.data)}}
function createGalaxy(options={}){
   if(galaxies.length>=12){toast('Достигнут предел галактик (12)');return false}
   const number=galaxySequence+1,empty=options.empty===true;
   const name=empty?'Пустая галактика '+number:'Галактика '+number;
   const planetNames=empty?['Новый мир '+number]:['Astra-'+number,'Vela-'+number,'Nyx-'+number,'Orion-'+number];
   const data={version:1,coins:0,energy:100,unlocked:[...planetNames],currentPlanet:planetNames[0],planets:empty?[{name:planetNames[0],radius:2.1,color:'#8b9db5',position:[0,0,0],customCreated:true}]:[{name:planetNames[0],radius:2.2,color:'#5b91d1',position:[8,0,0],clouds:true},{name:planetNames[1],radius:1.5,color:'#c47762',position:[-11,1,-7]},{name:planetNames[2],radius:3.1,color:'#bba17b',position:[-21,-2,-18]},{name:planetNames[3],radius:2.7,color:'#a69bcb',position:[25,4,-28],ring:true}],stars:empty?[]:[{name:'Core-'+number,color:'#f2d5a0',size:.85,brightness:1.6,position:[0,0,0]}],satellites:[],objects:empty?1:5};
   const id='galaxy-'+number,previous=galaxies.find(g=>g.id===activeGalaxyId),themeKeys=Object.keys(galaxyThemes),theme=themeKeys[(number-1)%themeKeys.length];
   if(galaxies.some(g=>g.id===id||g.name.toLowerCase()===name.toLowerCase())){toast('Не удалось создать галактику: конфликт идентификатора или названия');return false}
   if(previous)previous.data=universeSnapshot();
   galaxies.push({id,name,data,theme,layout:'spiral',density:empty?500:1850,arms:5,radius:125,custom:true});
   switchGalaxy(id);
   if(activeGalaxyId!==id){galaxies.pop();if(previous)applyGalaxySnapshot(previous.data);persistGalaxyCatalog();toast('Не удалось открыть новую галактику · предыдущий мир сохранён');return false}
   galaxySequence=number;persistGalaxyCatalog();return id;
}
function renameGalaxy(){const g=galaxies.find(x=>x.id===activeGalaxyId);if(!g)return;const name=prompt('Название галактики',g.name);if(name===null)return;const clean=name.trim();if(!clean||clean.length>24||/[<>]/.test(clean)){toast('Название должно содержать от 1 до 24 символов');return}if(galaxies.some(x=>x!==g&&x.name.toLowerCase()===clean.toLowerCase())){toast('Такое название уже занято');return}g.name=clean;updateGalaxyUI();persistGalaxyCatalog();toast('Галактика переименована')}
function deleteGalaxy(){if(galaxies.length<=1){toast('Нужно оставить хотя бы одну галактику');return}const g=galaxies.find(x=>x.id===activeGalaxyId);if(!g)return;if(!confirm('Удалить галактику «'+g.name+'»? Все сохранённые в ней миры будут удалены без возможности восстановления.'))return;if(planetTravelActive)returnToGalaxyView();const index=galaxies.indexOf(g);galaxies.splice(index,1);const next=galaxies[Math.max(0,index-1)];activeGalaxyId=next.id;applyGalaxySnapshot(next.data);updateGalaxyUI();persistGalaxyCatalog();toast(g.name+' удалена')}
function validGalaxyCatalog(stored){if(!stored||stored.version!==1||!Array.isArray(stored.galaxies)||stored.galaxies.length<1||stored.galaxies.length>12)return false;const ids=new Set(),names=new Set();return stored.galaxies.every(g=>{if(!g||typeof g.id!=='string'||!/^galaxy-[a-zA-Z0-9-]{1,40}$/.test(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name!==g.name.trim()||g.name.length>24||/[<>\u0000-\u001f\u007f]/.test(g.name)||!validGalaxySnapshot(g.data))return false;const normalized=g.name.toLowerCase();if(ids.has(g.id)||names.has(normalized))return false;ids.add(g.id);names.add(normalized);return true})}
function initializeGalaxySystem(){let stored=null;try{stored=JSON.parse(localStorage.getItem('cosmos-galaxies-v1')||'null')}catch(err){}if(validGalaxyCatalog(stored)){galaxies=stored.galaxies.map((g,i)=>({...g,data:g.id==='galaxy-home'?mergeSolarSystemPlanets(g.data):g.data,theme:galaxyThemes[g.theme]?g.theme:Object.keys(galaxyThemes)[i%Object.keys(galaxyThemes).length],layout:['spiral','elliptical','ring','scattered'].includes(g.layout)?g.layout:'spiral',density:THREE.MathUtils.clamp(Math.round(Number(g.density)||1850),500,5000),arms:THREE.MathUtils.clamp(Math.round(Number(g.arms)||5),2,8),radius:THREE.MathUtils.clamp(Number(g.radius)||125,50,180)}));activeGalaxyId=galaxies.some(g=>g.id===stored.activeGalaxyId)?stored.activeGalaxyId:galaxies[0].id;galaxySequence=Math.max(1,...galaxies.map(g=>Number(g.id.replace('galaxy-',''))||1));applyGalaxySnapshot(galaxies.find(g=>g.id===activeGalaxyId).data);updateGalaxyUI();setGalaxyAppearance(galaxies.find(g=>g.id===activeGalaxyId)?.theme||'violet',false);return}let initial=null;try{initial=JSON.parse(localStorage.getItem('cosmos-universe-v1')||'null')}catch(err){}if(!validGalaxySnapshot(initial))initial=universeSnapshot();initial=mergeSolarSystemPlanets(initial);galaxies=[{id:'galaxy-home',name:'Моя галактика',data:initial,theme:'violet',layout:'spiral',density:1850,arms:5,radius:125}];activeGalaxyId='galaxy-home';galaxySequence=1;applyGalaxySnapshot(initial);updateGalaxyUI();setGalaxyAppearance('violet',false);persistGalaxyCatalog()}
function loadUniverse(){
 try{
  let data=null;
  try{data=JSON.parse(localStorage.getItem('cosmos-universe-v1')||'null')}catch(err){}
  let recovered=false;
  if(!validGalaxySnapshot(data)){
   let catalog=null;
   try{catalog=JSON.parse(localStorage.getItem('cosmos-galaxies-v1')||'null')}catch(err){}
   if(validGalaxyCatalog(catalog)){
    const record=catalog.galaxies.find(g=>g.id===catalog.activeGalaxyId)||catalog.galaxies[0];
    if(record&&validGalaxySnapshot(record.data)){
     data=record.data;
     if(galaxies.some(g=>g.id===record.id))activeGalaxyId=record.id;
     recovered=true;
    }
   }
  }
  if(!validGalaxySnapshot(data)){toast('Подходящее сохранение не найдено');return}
  applyGalaxySnapshot(data);
  const active=galaxies.find(g=>g.id===activeGalaxyId);
  if(active)active.data=data;
  persistGalaxyCatalog();
  toast(recovered?'Вселенная восстановлена из резервной копии':'Сохранённая вселенная загружена');
 }catch(err){toast('Не удалось загрузить сохранение')}
}
function resetUniverse(){
  clearCreatedStars();destroyedPlanets.clear();Object.keys(civilizationStates).forEach(k=>delete civilizationStates[k]);Object.values(planets).forEach(p=>disposeObjectTree(p.group));Object.keys(planets).forEach(k=>delete planets[k]);
  clearSatellites()
  clearDebris();
  createSolarSystem();currentPlanet='Earth';coins=0;energy=100;objects=Object.keys(planets).length;addSatellite('Earth',{name:'Moon',life:'lunar-aliens',orbitRadius:5.2,size:.55,color:0xb8bdc9,silent:true});unlocked=new Set(['Earth','Mars']);infinite=false;allTools=false;controls.target.set(0,0,0);camera.position.set(0,9,24);refreshPlanetList();selectPlanet('Earth');updateHud();saveUniverse();toast('Новая вселенная создана');
}

function downloadJsonFile(data,filename){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function exportUniverse(){
  try{downloadJsonFile(universeSnapshot(),'cosmos-universe.json');toast('Текущая вселенная экспортирована в JSON')}
  catch(err){toast('Не удалось создать файл экспорта')}
}
function buildGalaxyBackup(){
  const active=galaxies.find(g=>g.id===activeGalaxyId);
  if(!active||!galaxies.length)throw new Error('No galaxy catalog');
  active.data=universeSnapshot();
  return {format:'COSMOS_GALAXY_BACKUP',formatVersion:1,exportedAt:new Date().toISOString(),activeGalaxyId,galaxies:galaxies.map(g=>({id:g.id,name:g.name,theme:g.theme,layout:g.layout,density:g.density,arms:g.arms,radius:g.radius,custom:!!g.custom,data:g.data}))};
}
function validGalaxyBackup(data){
  if(!data||data.format!=='COSMOS_GALAXY_BACKUP'||data.formatVersion!==1||!Array.isArray(data.galaxies)||data.galaxies.length<1||data.galaxies.length>12||typeof data.activeGalaxyId!=='string')return false;
  const ids=new Set(),names=new Set();
  for(const g of data.galaxies){
    if(!g||typeof g.id!=='string'||!/^galaxy-[a-zA-Z0-9-]{1,40}$/.test(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name!==g.name.trim()||g.name.length>24||/[<>\x00-\x1f\x7f]/.test(g.name)||!validGalaxySnapshot(g.data))return false;
    if(ids.has(g.id)||names.has(g.name.toLocaleLowerCase()))return false;
    if(g.theme!==undefined&&!Object.hasOwn(galaxyThemes,g.theme))return false;
    if(g.layout!==undefined&&!['spiral','elliptical','ring','scattered'].includes(g.layout))return false;
    if(g.density!==undefined&&(!Number.isFinite(g.density)||g.density<500||g.density>5000))return false;
    if(g.arms!==undefined&&(!Number.isInteger(g.arms)||g.arms<2||g.arms>8))return false;
    if(g.radius!==undefined&&(!Number.isFinite(g.radius)||g.radius<50||g.radius>180))return false;
    ids.add(g.id);names.add(g.name.toLocaleLowerCase());
  }
  return ids.has(data.activeGalaxyId);
}
function applyGalaxyBackup(data){
  if(!validGalaxyBackup(data))throw new Error('Invalid galaxy backup');
  const nextGalaxies=data.galaxies.map((g,i)=>({...g,data:structuredClone(g.data),theme:galaxyThemes[g.theme]?g.theme:Object.keys(galaxyThemes)[i%Object.keys(galaxyThemes).length],layout:['spiral','elliptical','ring','scattered'].includes(g.layout)?g.layout:'spiral',density:THREE.MathUtils.clamp(Math.round(Number(g.density)||1850),500,5000),arms:THREE.MathUtils.clamp(Math.round(Number(g.arms)||5),2,8),radius:THREE.MathUtils.clamp(Number(g.radius)||125,50,180)}));
  const nextActive=nextGalaxies.find(g=>g.id===data.activeGalaxyId);
  applyGalaxySnapshot(nextActive.data);
  galaxies=nextGalaxies;activeGalaxyId=data.activeGalaxyId;
  galaxySequence=Math.max(1,...galaxies.map(g=>Number(g.id.replace('galaxy-',''))||1));
  updateGalaxyUI();setGalaxyAppearance(nextActive.theme,false);persistGalaxyCatalog();
  try{localStorage.setItem('cosmos-universe-v1',JSON.stringify(universeSnapshot()))}catch{}
  return true;
}
function exportGalaxyBackup(){
  try{downloadJsonFile(buildGalaxyBackup(),'cosmos-galaxies-backup.json');toast('Резервная копия всех галактик создана')}
  catch(err){toast('Не удалось создать резервную копию')}
}
function importGalaxyBackupFile(file){
  if(!file)return;
  if(!Number.isFinite(file.size)||file.size<=0){toast('Файл пустой или недоступен');return}
  if(file.size>8*1024*1024){toast('Файл слишком большой · максимум 8 МБ');return}
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const data=JSON.parse(String(reader.result||''));
      if(!validGalaxyBackup(data))throw new Error('Invalid backup');
      applyGalaxyBackup(data);
      saveUniverse();toast('Резервная копия восстановлена · галактик: '+galaxies.length);
    }catch(err){toast('Импорт отменён · резервная копия повреждена или несовместима')}
  };
  reader.onerror=()=>toast('Не удалось прочитать файл резервной копии');
  reader.readAsText(file);
}
function importUniverseFile(file){
  if(!file)return;
  // Keep imports bounded before parsing untrusted user-provided JSON.
  const maxImportBytes=8*1024*1024;
  if(!Number.isFinite(file.size)||file.size<=0){toast('Файл пустой или недоступен');return}
  if(file.size>maxImportBytes){toast('Файл слишком большой · максимум 8 МБ');return}
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const raw=String(reader.result||'');
      if(!raw.trim()||raw.length>maxImportBytes)throw new Error('Invalid import size');
      const data=JSON.parse(raw);
      if(!validGalaxySnapshot(data))throw new Error('Unsupported or invalid universe');
      // Validate the complete snapshot before touching the current scene, then
      // use the same restoration path as galaxy switching so JSON imports keep
      // Creator objects, orbits, civilizations and linked structures intact.
      applyGalaxySnapshot(data);
      saveUniverse();
      toast('Вселенная успешно импортирована');
    }catch(err){
      toast('Ошибка импорта · файл повреждён или не поддерживается');
    }
  };
  reader.onerror=()=>toast('Не удалось прочитать файл');
  reader.readAsText(file);
}
document.querySelector('#export-world').onclick=exportUniverse;
document.querySelector('#import-world').onclick=()=>document.querySelector('#import-file').click();
document.querySelector('#import-file').addEventListener('change',e=>{importUniverseFile(e.target.files?.[0]);e.target.value=''});
document.querySelector('#export-galaxy-backup')?.addEventListener('click',exportGalaxyBackup);
document.querySelector('#import-galaxy-backup')?.addEventListener('click',()=>document.querySelector('#galaxy-backup-file')?.click());
document.querySelector('#galaxy-backup-file')?.addEventListener('change',e=>{importGalaxyBackupFile(e.target.files?.[0]);e.target.value=''});

document.querySelector('#save-world').onclick=saveUniverse;
document.querySelector('#load-world').onclick=loadUniverse;
document.querySelector('#reset-world').onclick=resetUniverse;
document.querySelector('#galaxy-select').addEventListener('change',e=>switchGalaxy(e.target.value));document.querySelector('#galaxy-theme').addEventListener('change',e=>{const active=galaxies.find(g=>g.id===activeGalaxyId);if(active){active.theme=galaxyThemes[e.target.value]?e.target.value:'violet';travelToGalaxy(active.theme);persistGalaxyCatalog();toast('Атмосфера изменена · '+galaxyThemes[active.theme].label)}});document.querySelector('#galaxy-layout').addEventListener('change',e=>{const active=galaxies.find(g=>g.id===activeGalaxyId);if(active){active.layout=['spiral','elliptical','ring','scattered'].includes(e.target.value)?e.target.value:'spiral';travelToGalaxy(active.theme);persistGalaxyCatalog();toast('Форма галактики изменена')}});const galaxyStructureInputs=['#galaxy-density','#galaxy-arms','#galaxy-radius'];galaxyStructureInputs.forEach(selector=>document.querySelector(selector)?.addEventListener('input',()=>{const density=Number(document.querySelector('#galaxy-density').value),arms=Number(document.querySelector('#galaxy-arms').value),radius=Number(document.querySelector('#galaxy-radius').value);document.querySelector('#galaxy-density-value').textContent=String(density);document.querySelector('#galaxy-arms-value').textContent=String(arms);document.querySelector('#galaxy-radius-value').textContent=String(radius)}));document.querySelector('#apply-galaxy-structure').addEventListener('click',()=>{const result=configureGalaxyStructure({density:Number(document.querySelector('#galaxy-density').value),arms:Number(document.querySelector('#galaxy-arms').value),radius:Number(document.querySelector('#galaxy-radius').value)});if(result)toast('Структура галактики сохранена');else toast('Параметры галактики недопустимы')});document.querySelector('#create-galaxy').addEventListener('click',createGalaxy);document.querySelector('#rename-galaxy').addEventListener('click',renameGalaxy);document.querySelector('#delete-galaxy').addEventListener('click',deleteGalaxy);
document.querySelector('#infinite-coins').onclick=()=>{infinite=true;coins=999999;updateHud();toast('Бесконечные монеты включены')};
document.querySelector('#unlock-all').onclick=()=>{allTools=false;Object.keys(planets).forEach(n=>unlocked.add(n));refreshPlanetList();updateHud();toast('Все небесные тела открыты')};
document.querySelector('#demo-reset').onclick=()=>{infinite=false;allTools=false;coins=0;energy=100;unlocked=new Set(['Earth','Mars']);refreshPlanetList();updateHud();toast('Демо сброшено')};
document.querySelector('#add-asteroid').onclick=()=>{addAsteroid();const reward=grantGalaxyCredits(5);updateHud();toast('Астероид добавлен · +'+reward+' монет')};
addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;const key=e.key.toLowerCase();if(key==='s'){e.preventDefault();saveUniverse()}if(key==='l'){e.preventDefault();loadUniverse()}});
refreshPlanetList();populatePlanetEditor();
try{initializeGalaxySystem()}catch(err){updateGalaxyUI()}
const homeGalaxy=galaxies.find(g=>g.id===activeGalaxyId);if(homeGalaxy&&homeGalaxy.name==='Моя галактика'&&!satellites.some(s=>s.owner==='Earth'&&s.name==='Moon')){addSatellite('Earth',{name:'Moon',life:'lunar-aliens',orbitRadius:5.2,size:.55,color:0xb8bdc9,silent:true});persistGalaxyCatalog()}
function flushUniverseAutosave(){
 if(isSwitchingGalaxy)return false;
 try{
  localStorage.setItem('cosmos-universe-v1',JSON.stringify(universeSnapshot()));
  persistGalaxyCatalog();
  return true;
 }catch(err){return false}
}
addEventListener('pagehide',flushUniverseAutosave);
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden')flushUniverseAutosave();
});


let planetTravelActive=false;
let activeSurfacePatch=null;
function removeSurfacePatch(){
  if(!activeSurfacePatch)return;
  disposeObjectTree(activeSurfacePatch);
  activeSurfacePatch=null;
}
const surfaceSampleState=(()=>{try{const value=JSON.parse(localStorage.getItem('cosmos-surface-samples-v1')||'null');return{collected:value&&typeof value.collected==='object'?value.collected:{},total:Number.isInteger(value?.total)&&value.total>=0?value.total:0}}catch{return{collected:{},total:0}}})();
function saveSurfaceSamples(){try{localStorage.setItem('cosmos-surface-samples-v1',JSON.stringify(surfaceSampleState))}catch{}}
function surfaceSampleKey(name){return activeGalaxyId+'|'+name}
function addSurfaceSamples(name,planet,patch){
  const key=surfaceSampleKey(name),taken=new Set(Array.isArray(surfaceSampleState.collected[key])?surfaceSampleState.collected[key]:[]);
  let seed=[...name].reduce((v,ch)=>(v*33+ch.charCodeAt(0))>>>0,7919);
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const samples=[];
  for(let i=0;i<6;i++){
    const theta=rand()*Math.PI*2,latitude=(rand()-.5)*.8,direction=new THREE.Vector3(Math.cos(latitude)*Math.cos(theta),Math.sin(latitude),Math.cos(latitude)*Math.sin(theta)).normalize();
    const group=new THREE.Group();group.name='surface-sample-'+i;
    const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.12+rand()*.07,0),new THREE.MeshStandardMaterial({color:[0x8feaff,0xb99aff,0x9dffd8,0xffd58f][i%4],emissive:[0x174d69,0x39245e,0x174b3a,0x65431c][i%4],emissiveIntensity:.75,metalness:.28,roughness:.3}));
    crystal.position.set(0,.15,0);crystal.rotation.set(rand()*Math.PI,rand()*Math.PI,rand()*Math.PI);group.add(crystal);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.23,.012,6,24),new THREE.MeshBasicMaterial({color:0xb8eaff,transparent:true,opacity:.72}));
    halo.rotation.x=Math.PI/2;group.add(halo);
    group.position.copy(direction.clone().multiplyScalar(planet.radius+.035));group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    group.userData.sampleId=i;group.userData.collected=taken.has(i);group.visible=!group.userData.collected;patch.add(group);samples.push(group);
  }
  patch.userData.samples=samples;
}
function collectSurfaceSample(name,index){
  if(!planetTravelActive||!activeSurfacePatch||activeSurfacePatch.name!=='surface-exploration-'+name)return false;
  const node=(activeSurfacePatch.userData.samples||[]).find(item=>item.userData.sampleId===index);
  if(!node||node.userData.collected)return false;
  node.userData.collected=true;node.visible=false;
  const key=surfaceSampleKey(name),taken=new Set(Array.isArray(surfaceSampleState.collected[key])?surfaceSampleState.collected[key]:[]);
  taken.add(index);surfaceSampleState.collected[key]=[...taken];surfaceSampleState.total++;saveSurfaceSamples();
  const reward=grantGalaxyCredits(75);updateHud();toast('Образец собран · '+surfaceSampleState.total+' всего'+(reward?' · +'+reward+' монет':''));
  return true;
}
function createPlanetSurface(name,planet){
  removeSurfacePatch();
  const patch=new THREE.Group();
  patch.name='surface-exploration-'+name;
  const segments=76,span=.78,vertices=[],colors=[],indices=[];
  let seed=[...name].reduce((v,ch)=>(v*33+ch.charCodeAt(0))>>>0,2166136261);
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const craters=Array.from({length:9},()=>({x:(rand()-.5)*1.15,z:(rand()-.5)*1.15,r:.035+rand()*.09,d:.025+rand()*.055}));
  const base=new THREE.Color(planet.base||0x6688aa);
  const low=base.clone().multiplyScalar(.62),mid=base.clone().lerp(new THREE.Color(0x9b9b86),.32),high=base.clone().lerp(new THREE.Color(0xe4e0d4),.62);
  for(let y=0;y<=segments;y++){
    const v=y/segments*2-1;
    for(let x=0;x<=segments;x++){
      const u=x/segments*2-1,dx=u*span,dz=v*span;
      let h=.045*Math.sin(dx*18+seed*.00001)*Math.cos(dz*15)+.025*Math.sin(dx*39+dz*21);
      for(const crater of craters){const dist=Math.hypot(dx-crater.x,dz-crater.z);if(dist<crater.r*1.7){const bowl=Math.max(0,1-dist/(crater.r*1.7));h-=crater.d*bowl*bowl;h+=.012*Math.exp(-Math.pow((dist-crater.r)/.012,2))}}
      const direction=new THREE.Vector3(dx,1,dz).normalize(),radial=planet.radius+h;
      vertices.push(direction.x*radial,direction.y*radial,direction.z*radial);
      const elevation=THREE.MathUtils.clamp((h+.12)/.24,0,1);
      const color=elevation<.48?low.clone().lerp(mid,elevation/.48):mid.clone().lerp(high,(elevation-.48)/.52);
      if(h<-.035)color.lerp(new THREE.Color(0x243b52),Math.min(.75,(-h-.035)*7));
      colors.push(color.r,color.g,color.b);
      if(x<segments&&y<segments){const a=y*(segments+1)+x,b=a+1,d=a+segments+1,e=d+1;indices.push(a,d,b,b,d,e)}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const terrain=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:.015,side:THREE.DoubleSide}));
  terrain.name='procedural-terrain';
  patch.add(terrain);
  const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(planet.radius*1.055,48,32),new THREE.MeshBasicMaterial({color:planet.body.material.color,transparent:true,opacity:.055,side:THREE.BackSide,blending:THREE.AdditiveBlending,depthWrite:false}));
  atmosphere.name='surface-atmosphere';patch.add(atmosphere);
  addSurfaceSamples(name,planet,patch);
  planet.group.add(patch);activeSurfacePatch=patch;
  const focus=planet.group.localToWorld(new THREE.Vector3(0,planet.radius*.98,0));
  const eye=planet.group.localToWorld(new THREE.Vector3(0,planet.radius+planet.radius*.95,planet.radius*.8));
  controls.target.copy(focus);camera.position.copy(eye);
  controls.minDistance=Math.max(.35,planet.radius*.12);controls.maxDistance=planet.radius*5;controls.update();
  return {vertices:vertices.length/3,triangles:indices.length/3};
}
function travelToPlanet(name){
  const target=planets[name];
  if(!target){toast('Эта планета ещё не создана');return false}
  if(destroyedPlanets.has(name)){toast('Планета уничтожена · восстановите её в разделе «Орудия»');return false}
  if(!unlocked.has(name)&&!allTools){toast('Сначала купите эту планету в магазине');return false}
  Object.entries(planets).forEach(([planetName,planet])=>{planet.group.visible=planetName===name});
  createdStars.forEach(star=>{star.orb.visible=false;star.glow.visible=false;if(star.light)star.light.visible=false});starClusters.forEach(cluster=>{if(cluster.visual)cluster.visual.visible=false});createdComets.forEach(item=>{item.group.visible=false;if(item.orbitGuide)item.orbitGuide.visible=false});asteroidBelts.forEach(item=>{item.group.visible=false;if(item.orbitGuide)item.orbitGuide.visible=false});constellations.forEach(item=>{if(item.line)item.line.visible=false});systemNetworks.forEach(item=>{if(item.visual)item.visual.visible=false});
  debris.forEach(item=>{item.mesh.visible=false});
  satellites.forEach(item=>{item.pivot.visible=item.owner===name;item.guide.visible=item.owner===name});
  sun.visible=false;sunGlow.visible=false;stars.visible=true;nebula.visible=false;if(galaxyVisual)galaxyVisual.visible=false;orbitGuides.forEach(line=>line.visible=false);tradeRouteLines.forEach(line=>line.visible=false);
  currentPlanet=name;planetTravelActive=true;selectedStarId=null;
  document.querySelector('#star-editor').hidden=true;document.querySelector('#planet-editor').hidden=false;
  setObjectTitle(name,'ПЛАНЕТА');document.querySelector('#world-name').textContent=name.toUpperCase()+' · ПОВЕРХНОСТЬ';
  const surface=createPlanetSurface(name,target);
  controls.minDistance=Math.max(2,target.radius*1.35);controls.maxDistance=Math.max(30,target.radius*12);controls.update();
  document.querySelectorAll('.planet-row').forEach(button=>button.classList.toggle('selected',button.dataset.planet===name));
  updateSatelliteHud();updateHud();saveUniverse();toast('Переселение завершено · '+name);return true;
}
function returnToGalaxyView(){
  removeSurfacePatch();
  Object.values(planets).forEach(planet=>planet.group.visible=true);
  createdStars.forEach(star=>{star.orb.visible=true;star.glow.visible=true;if(star.light)star.light.visible=true});starClusters.forEach(cluster=>{if(cluster.visual)cluster.visual.visible=true});createdComets.forEach(item=>{item.group.visible=true;if(item.orbitGuide)item.orbitGuide.visible=true});asteroidBelts.forEach(item=>{item.group.visible=true;if(item.orbitGuide)item.orbitGuide.visible=true});constellations.forEach(item=>{if(item.line)item.line.visible=true});systemNetworks.forEach(item=>{if(item.visual)item.visual.visible=true});
  debris.forEach(item=>item.mesh.visible=true);satellites.forEach(item=>{item.pivot.visible=true;item.guide.visible=true});
  sun.visible=true;sunGlow.visible=true;stars.visible=true;nebula.visible=true;if(galaxyVisual)galaxyVisual.visible=true;orbitGuides.forEach(line=>line.visible=true);tradeRouteLines.forEach(line=>line.visible=true);
  planetTravelActive=false;controls.minDistance=5;controls.maxDistance=85;camera.position.set(0,9,24);controls.target.set(0,0,0);controls.update();saveUniverse();toast('Общий вид галактики');
}
window.COSMOS_GAME={validateSnapshot:validGalaxySnapshot,validateGalaxyBackup:validGalaxyBackup,buildGalaxyBackup,getCreatorScenePreset:()=>creatorScenePreset,setCreatorScenePreset,isPlanetVisible:name=>!!planets[name]?.group.visible,isGalaxyVisualVisible:()=>!!galaxyVisual?.visible,getCoins:()=>coins,setCoins:v=>{coins=Math.max(0,Math.floor(v));updateHud();persistGalaxyCatalog()},getUnlocked:()=>[...unlocked],getCurrentPlanet:()=>currentPlanet,isPlanetTravelActive:()=>planetTravelActive,getSurfaceInfo:()=>activeSurfacePatch?{name:activeSurfacePatch.name,meshCount:activeSurfacePatch.children.length}:null,getSurfaceSamples:()=>({total:surfaceSampleState.total,available:(activeSurfacePatch?.userData.samples||[]).filter(x=>!x.userData.collected).length}),collectSurfaceSample,createConstellation,getConstellations:()=>constellations.map(item=>({name:item.name,stars:item.stars.slice()})),removeConstellation,createStarCluster,getStarClusters:()=>starClusters.map(item=>({name:item.name,stars:item.stars.slice(),center:item.center.slice(),spread:item.spread,shape:item.shape,color:item.color})),removeStarCluster,createPlanet,removeCreatedPlanet,createStarSystem,configureStarSystem,createSystemNetwork,getSystemNetworks:()=>systemNetworks.map(item=>({name:item.name,stars:item.stars.slice(),color:item.color})),removeSystemNetwork,createStar:(opts)=>createStar(opts||{}),createBinaryStarSystem,createComet,createAsteroidBelt,removeCreatedComet,removeAsteroidBelt,getCreatedComets:()=>createdComets.map(({group,orbitGuide,...o})=>({...o,center:o.center.slice(),position:group.position.toArray(),orbitGuide:!!orbitGuide})),getAsteroidBelts:()=>asteroidBelts.map(({group,...o})=>({...o,center:o.center.slice(),position:group.position.toArray()})), stepSmallBodyOrbits,getCreatedStars:()=>createdStars.map(star=>({name:star.name,position:star.orb.position.toArray(),size:star.size,brightness:star.brightness,color:star.color,binary:star.binary?{...star.binary,center:star.binary.center.slice()}:null})),getPlanetDetails:(name=currentPlanet)=>{const p=planets[name];return p?{name,radius:p.radius,color:'#'+p.base.getHexString(),position:p.group.position.toArray(),ring:!!p.hasRing,clouds:!!p.hasClouds}:null},configurePlanetOrbit,getPlanetOrbit:(name=currentPlanet)=>planets[name]?.orbit?{...planets[name].orbit}:null,getSatellites:()=>satellites.filter(item=>item.owner===currentPlanet).map(item=>({name:item.name,orbitRadius:item.orbitRadius,speed:item.speed,phase:item.pivot.rotation.y,size:item.mesh.geometry.parameters.radius,color:'#'+item.mesh.material.color.getHexString()})),addSatellite:(owner,opts)=>addSatellite(owner||currentPlanet,opts||{}),configureSatellite:(index,opts={})=>{const owned=satellites.filter(item=>item.owner===currentPlanet),item=owned[index];if(!item)return false;populateSatelliteEditor();document.querySelector('#satellite-select').value=String(index);if(opts.orbitRadius!==undefined)document.querySelector('#satellite-orbit-edit').value=opts.orbitRadius;if(opts.speed!==undefined)document.querySelector('#satellite-speed-edit').value=Math.round(opts.speed*1000);if(opts.size!==undefined)document.querySelector('#satellite-size-edit').value=opts.size;if(opts.color!==undefined)document.querySelector('#satellite-color-edit').value=opts.color;return applySatelliteEdits()},removeCreatedStar:name=>{const star=createdStars.find(item=>item.name===name);if(!star)return false;selectedStarId=star.id;removeStar();return true},setProgressionModifiers,travelToPlanet,returnToGalaxyView,addWorld:name=>{if(planets[name]){unlocked.add(name);refreshPlanetList();updateHud();saveUniverse();return true}const palette=[0x8c79d8,0x4c9eaa,0xd18c66,0x8cae75,0xb67caa,0x7197c9,0xc7a45e,0x7787a0,0x9c6c5a];const i=Object.keys(planets).length;makePlanet(name,{color:new THREE.Color(palette[i%palette.length]),radius:THREE.MathUtils.randFloat(1.3,3.2),position:[THREE.MathUtils.randFloat(-48,48),THREE.MathUtils.randFloat(-12,12),THREE.MathUtils.randFloat(-48,48)]});unlocked.add(name);refreshPlanetList();updateHud();saveUniverse();return true},fire:kind=>launchWeapon(kind==='beam'?'Энергетический луч':kind),getActiveProjectiles:()=>debris.filter(item=>item.projectile).map(item=>({target:item.mesh.userData.targetName,weapon:item.mesh.userData.weaponName,position:item.mesh.position.toArray(),velocity:item.mesh.userData.velocity?.toArray()||null,speed:item.mesh.userData.velocity?.length()||0,gravity:item.mesh.userData.gravity,turnRate:item.mesh.userData.turnRate||0,acceleration:item.mesh.userData.acceleration||0,curve:item.mesh.userData.curve||0,trail:!!item.mesh.userData.trail})),stepProjectiles:frames=>{let impacts=0;for(let i=0;i<Math.max(1,Math.min(600,Math.floor(Number(frames)||1)));i++)impacts+=advanceAllProjectiles(1);return impacts},armManualWeapon:name=>{if(!['Энергетический луч','Гравитационная волна','Кристаллический импульс'].includes(name))return false;manualWeaponArmed=name;manualAimPoint=null;if(manualAimMarker){scene.remove(manualAimMarker);manualAimMarker.geometry.dispose();manualAimMarker.material.dispose();manualAimMarker=null}toast('Прицеливание: нажми на открытую планету в 3D-сцене');return true},getManualWeaponState:()=>({armed:manualWeaponArmed,aimed:!!manualAimPoint,target:weaponTarget}),cancelManualAim:()=>{manualWeaponArmed='';manualAimPoint=null;if(manualAimMarker){scene.remove(manualAimMarker);manualAimMarker.geometry.dispose();manualAimMarker.material.dispose();manualAimMarker=null}return true},setManualAimTarget:(name,point)=>{if(!planets[name]||!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))return false;weaponTarget=name;manualAimPoint=new THREE.Vector3(...point);return true},resetProgression:()=>{
  const progressionWorlds=['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Ceres','Pluto','Eris','Makemake','Haumea','Titan','Europa','Ganymede','Triton'];
  const starterFor=data=>data?.planets?.some(p=>p.name==='Earth')?'Earth':data?.planets?.[0]?.name;
  galaxies.forEach(g=>{
    const data=g.data;
    if(!data||(g.custom&&!g.progressionUnlocked))return;
    data.coins=0;data.energy=100;data.unlocked=[...new Set([starterFor(data),...(Array.isArray(data.unlocked)?data.unlocked.filter(name=>!progressionWorlds.includes(name)):[])].filter(Boolean))];if(data.currentPlanet&&progressionWorlds.includes(data.currentPlanet))data.currentPlanet=starterFor(data);
    if(Array.isArray(data.destroyedPlanets))data.destroyedPlanets=data.destroyedPlanets.filter(name=>!progressionWorlds.includes(name));
    if(data.destruction&&typeof data.destruction==='object')progressionWorlds.forEach(name=>{
      const damage=data.destruction[name],civilization=data.civilizations?.[name];
      if(damage&&civilization){if(Number.isFinite(Number(damage.initialPopulation)))civilization.population=Math.max(0,Math.floor(Number(damage.initialPopulation)));if(Number.isFinite(Number(damage.initialSettlements)))civilization.settlements=Math.max(0,Math.floor(Number(damage.initialSettlements)))}
      delete data.destruction[name];
    });
  });
  const activeGalaxy=galaxies.find(g=>g.id===activeGalaxyId),preserveActiveCustom=!!activeGalaxy?.custom&&!activeGalaxy?.progressionUnlocked;
  progressionWorlds.forEach(name=>{
    if(!preserveActiveCustom)destroyedPlanets.delete(name);
    const damage=planetaryDamageState[name],civilization=civilizationStates[name];
    if(!preserveActiveCustom&&damage&&civilization){if(Number.isFinite(Number(damage.initialPopulation)))civilization.population=Math.max(0,Math.floor(Number(damage.initialPopulation)));if(Number.isFinite(Number(damage.initialSettlements)))civilization.settlements=Math.max(0,Math.floor(Number(damage.initialSettlements)))}
    if(!preserveActiveCustom)delete planetaryDamageState[name];
    if(!preserveActiveCustom&&planets[name]){planets[name].group.visible=true;syncPlanetDamageVisual(name);rebuildCivilizationSites(name)}
  });
  try{localStorage.setItem('cosmos-destruction-state-v1',JSON.stringify(planetaryDamageState))}catch{}
  const activeData=activeGalaxy?.data,starter=starterFor(activeData)||(planets.Earth?'Earth':Object.keys(planets)[0]);
  if(preserveActiveCustom){
    coins=Math.max(0,Math.floor(Number(activeData.coins)||0));energy=Math.max(0,Math.floor(Number(activeData.energy)||100));unlocked=new Set(Array.isArray(activeData.unlocked)?activeData.unlocked:[]);currentPlanet=activeData.currentPlanet||currentPlanet;
  }else{
    coins=0;energy=100;const preservedWorlds=Array.isArray(activeData?.unlocked)?activeData.unlocked.filter(name=>!progressionWorlds.includes(name)):[];unlocked=new Set([starter,...preservedWorlds].filter(Boolean));
    if(activeData){activeData.coins=0;activeData.energy=100;activeData.unlocked=[...unlocked];if(!activeData.currentPlanet||progressionWorlds.includes(activeData.currentPlanet))activeData.currentPlanet=starter;}
    if(!currentPlanet||progressionWorlds.includes(currentPlanet))currentPlanet=starter;
  }
  if(planetTravelActive&&currentPlanet)travelToPlanet(currentPlanet);else{refreshPlanetList();renderDestroyerConsole();updateHud();saveUniverse()}
  persistGalaxyCatalog();return {unlocked:[...unlocked],galaxies:galaxies.length,activeGalaxyId};
},unlockProgressionGalaxy:index=>{
  if(!Number.isInteger(index)||index<0||index>2)return false;
  const custom=galaxies.filter(g=>g.custom).sort((a,b)=>(Number(a.id.replace('galaxy-',''))||0)-(Number(b.id.replace('galaxy-',''))||0));
  if(custom[index]){custom[index].progressionUnlocked=true;switchGalaxy(custom[index].id);persistGalaxyCatalog();return activeGalaxyId===custom[index].id}
  const before=galaxies.length;createGalaxy();const created=galaxies.find(g=>g.id===activeGalaxyId);if(created)created.progressionUnlocked=true;persistGalaxyCatalog();return galaxies.length===before+1&&!!created
},
getActiveGalaxyId:()=>activeGalaxyId,getGalaxyCatalog:()=>galaxies.map(g=>({id:g.id,name:g.name,custom:!!g.custom,theme:g.theme||'violet',layout:['spiral','elliptical','ring','scattered'].includes(g.layout)?g.layout:'spiral',density:THREE.MathUtils.clamp(Math.round(Number(g.density)||1850),500,5000),arms:THREE.MathUtils.clamp(Math.round(Number(g.arms)||5),2,8),radius:THREE.MathUtils.clamp(Number(g.radius)||125,50,180)})),configureGalaxyStructure,switchGalaxy,
setWeaponTarget:name=>{if(!planets[name]||destroyedPlanets.has(name)||(!unlocked.has(name)&&!allTools))return false;weaponTarget=name;return true},getWeaponTarget:()=>weaponTarget||currentPlanet,getDestroyedPlanets:()=>[...destroyedPlanets],getPopulation:(name=currentPlanet)=>Math.max(0,Math.floor(civilizationStates[name]?.population||0)),getCivilizationSummary:(name=currentPlanet)=>{const state=civilizationStateFor(name);return {population:Math.max(0,Math.floor(state.population||0)),settlements:Math.max(0,Math.floor(state.settlements||0)),level:state.level,events:state.events.slice(0,8)}},getPlanetaryDamage:(name=currentPlanet)=>{const item=planetaryDamageState[name]||{damage:0,populationDamage:0,earned:0,impacts:0};return {...item,population:Math.max(0,Math.floor(civilizationStates[name]?.population||0))}},getMode:()=>mode,getSceneVisibility:()=>({galaxy:!!galaxyVisual?.visible,stars:createdStars.every(star=>star.orb.visible),destroyerConsole:!document.querySelector('#destroyer-console')?.hidden}),getWeaponStatistics:(name='Астероид')=>({...weaponStat(name)}),getLastWeaponEffect:()=>lastWeaponEffect,getNavigationDamping:()=>controls.dampingFactor,getDestructionBursts:()=>destructionBursts,getDestructionEffectState:()=>({shockwaves:debris.filter(d=>d.shockwave).map(d=>({duration:d.duration,expiresAt:d.expiresAt})),fragments:debris.filter(d=>d.fragment).length,gravityFragments:debris.filter(d=>d.fragment&&d.gravityCenter).length}),isPlanetDestroyed:name=>destroyedPlanets.has(name),restorePlanet:name=>{const p=planets[name];if(!p||!destroyedPlanets.has(name))return false;destroyedPlanets.delete(name);p.group.visible=true;p.body.material.emissive.set(0x071323);p.body.material.emissiveIntensity=.24;const damage=planetaryDamageState[name];if(damage){const state=civilizationStateFor(name);state.population=Math.max(0,Math.floor(Number.isFinite(Number(damage.initialPopulation))?Number(damage.initialPopulation):1200));state.settlements=Math.max(0,Math.floor(Number.isFinite(Number(damage.initialSettlements))?Number(damage.initialSettlements):2));delete planetaryDamageState[name];rebuildCivilizationSites(name);try{localStorage.setItem('cosmos-destruction-state-v1',JSON.stringify(planetaryDamageState))}catch{}updateLifePanel(name)}refreshPlanetList();renderDestroyerConsole();updateHud();saveUniverse();toast('Планета восстановлена');return true},destroyPlanet,destroyCurrentPlanet:destroyPlanet,createGalaxy,frameVisibleObjects,getCameraOverview:()=>({distance:camera.position.distanceTo(controls.target),target:controls.target.toArray(),visiblePlanets:Object.values(planets).filter(planet=>planet.group.visible).length,visibleObjects:Object.values(planets).filter(planet=>planet.group.visible).length+createdStars.filter(item=>item.orb.visible).length+createdComets.filter(item=>item.group.visible).length+asteroidBelts.filter(item=>item.group.visible).length+constellations.filter(item=>item.line.visible).length+starClusters.filter(item=>item.visual?.visible).length+systemNetworks.filter(item=>item.visual?.visible).length+satellites.filter(item=>item.pivot.visible).length}),save:saveUniverse};
function disposeProjectileTrail(mesh){const trail=mesh?.userData?.trail;if(!trail)return;scene.remove(trail);trail.geometry.dispose();trail.material.dispose();mesh.userData.trail=null}function advanceProjectilePhysics(record,frames=1){const mesh=record?.mesh;if(!mesh?.userData.projectile)return false;const targetPlanet=planets[mesh.userData.targetName];if(!targetPlanet||!targetPlanet.group.visible){mesh.userData.projectile=false;const index=debris.indexOf(record);if(index>=0)debris.splice(index,1);scene.remove(mesh);disposeProjectileTrail(mesh);mesh.geometry.dispose();const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];materials.forEach(material=>material.dispose());objects=Math.max(0,objects-1);updateHud();return false}const velocity=mesh.userData.velocity;if(!velocity)return false;const center=targetPlanet.group.position,offset=center.clone().sub(mesh.position),distance=offset.length(),direction=offset.clone().normalize();if(distance>0){velocity.addScaledVector(direction,(mesh.userData.gravity||.0022)*frames);const turn=mesh.userData.turnRate||0;if(turn){const desired=direction.clone().multiplyScalar(mesh.userData.speedLimit||.62);velocity.lerp(desired,THREE.MathUtils.clamp(turn*frames,0,.45))}const acceleration=mesh.userData.acceleration||0;if(acceleration)velocity.addScaledVector(velocity.clone().normalize(),acceleration*frames);const curve=mesh.userData.curve||0;if(curve){const tangent=new THREE.Vector3(0,1,0).cross(direction).normalize();if(tangent.lengthSq()>.001)velocity.addScaledVector(tangent,curve*frames)}const drag=mesh.userData.drag??1;if(drag!==1)velocity.multiplyScalar(Math.pow(drag,frames));const maxSpeed=mesh.userData.speedLimit||.62;if(velocity.length()>maxSpeed)velocity.setLength(maxSpeed)}mesh.userData.age=(mesh.userData.age||0)+frames;if(mesh.userData.age>900){registerWeaponMiss(mesh.userData.weaponName||lastWeaponEffect||'Астероид');mesh.userData.projectile=false;const missedIndex=debris.indexOf(record);if(missedIndex>=0)debris.splice(missedIndex,1);scene.remove(mesh);disposeProjectileTrail(mesh);mesh.geometry.dispose();const missedMaterials=Array.isArray(mesh.material)?mesh.material:[mesh.material];missedMaterials.forEach(material=>material.dispose());objects=Math.max(0,objects-1);updateHud();toast('Промах · награда не начислена');return false}const previousDistance=distance;mesh.position.addScaledVector(velocity,frames);const nextDistance=mesh.position.distanceTo(center),impactRadius=targetPlanet.radius+.38;if(mesh.userData.trail){mesh.userData.trail.geometry.setFromPoints([mesh.position,mesh.position.clone().addScaledVector(velocity,-3.2)])}if(nextDistance<=impactRadius||(previousDistance>impactRadius&&nextDistance>previousDistance&&previousDistance<=impactRadius+velocity.length()*frames)){mesh.userData.projectile=false;mesh.userData.velocity=null;mesh.visible=false;const index=debris.indexOf(record);if(index>=0)debris.splice(index,1);scene.remove(mesh);mesh.geometry.dispose();const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];materials.forEach(material=>material.dispose());objects=Math.max(0,objects-1);updateHud();recordWeaponImpact(mesh.userData.targetName,mesh.userData.weaponName||'Астероид',mesh.userData.impactStyle||'rock');return true}return false}function advanceAllProjectiles(frames=1){let impacts=0;for(let i=debris.length-1;i>=0;i--){const record=debris[i];if(record.projectile&&advanceProjectilePhysics(record,frames))impacts++}return impacts}
function stepSmallBodyOrbits(frames=1){
 const steps=Math.max(1,Math.min(600,Math.floor(Number(frames)||1)));
 t+=.01*steps;
 createdStars.forEach(star=>{if(star.binary){const b=star.binary,angle=t*b.speed*100+b.phase+b.side*Math.PI/2;star.orb.position.set(b.center[0]+Math.cos(angle)*b.radius,b.center[1]+Math.sin(angle)*b.radius*.22,b.center[2]+Math.sin(angle)*b.radius);star.glow.position.copy(star.orb.position);if(star.light)star.light.position.copy(star.orb.position)}});
 createdComets.forEach(comet=>{const angle=t*comet.speed*100+comet.phase,tilt=comet.inclination*Math.PI/180,star=comet.starName?createdStars.find(s=>s.name===comet.starName):null,origin=star?star.orb.position:new THREE.Vector3(...comet.center),e=comet.eccentricity||0,orbitalRadius=comet.radius*(1-e*e)/(1+e*Math.cos(angle));comet.group.position.set(origin.x+Math.cos(angle)*orbitalRadius,origin.y+Math.sin(angle)*Math.sin(tilt)*orbitalRadius,origin.z+Math.sin(angle)*Math.cos(tilt)*orbitalRadius);if(comet.orbitGuide)comet.orbitGuide.position.copy(origin);comet.group.rotation.y=-angle+Math.PI/2});
 asteroidBelts.forEach(belt=>{const star=belt.starName?createdStars.find(s=>s.name===belt.starName):null;if(star)belt.group.position.copy(star.orb.position).add(new THREE.Vector3(...belt.center));belt.group.rotation.y+=belt.speed*steps});
 return t;
}
let t=0;function animate(){if(window.__COSMOS_TEST_MODE__){controls.autoRotate=false;renderer.render(scene,camera);return}requestAnimationFrame(animate);stepSmallBodyOrbits(1);controls.update();syncStarClusterVisuals();syncSystemNetworks();stars.rotation.y+=.000035;nebula.rotation.y+=.00008;if(galaxyVisual){galaxyVisual.rotation.z+=.000035;const v=galaxyVisual.userData,progress=v.duration?THREE.MathUtils.clamp((performance.now()-v.started)/v.duration,0,1):1,fade=1-Math.pow(1-progress,3);v.points.material.opacity=.48*fade;v.core.material.opacity=.075*fade;v.halo.material.opacity=.035*fade;v.clouds.forEach((sprite,i)=>{sprite.material.opacity=(.13-i*.018)*fade;sprite.material.rotation+=i%2?.00035:-.00025;sprite.scale.multiplyScalar(1+Math.sin(t*.7+i)*.000025)})}sunGlow.scale.setScalar(1+Math.sin(t*1.5)*.035);createdStars.forEach(star=>{if(star.binary){const b=star.binary,angle=t*b.speed*100+b.phase+b.side*Math.PI/2;star.orb.position.set(b.center[0]+Math.cos(angle)*b.radius,b.center[1]+Math.sin(angle)*b.radius*.22,b.center[2]+Math.sin(angle)*b.radius);star.glow.position.copy(star.orb.position);if(star.light)star.light.position.copy(star.orb.position)}});createdComets.forEach(comet=>{const angle=t*comet.speed*100+comet.phase,tilt=comet.inclination*Math.PI/180,star=comet.starName?createdStars.find(s=>s.name===comet.starName):null,origin=star?star.orb.position:new THREE.Vector3(...comet.center),e=comet.eccentricity||0,orbitalRadius=comet.radius*(1-e*e)/(1+e*Math.cos(angle));comet.group.position.set(origin.x+Math.cos(angle)*orbitalRadius,origin.y+Math.sin(angle)*Math.sin(tilt)*orbitalRadius,origin.z+Math.sin(angle)*Math.cos(tilt)*orbitalRadius);if(comet.orbitGuide)comet.orbitGuide.position.copy(origin);comet.group.rotation.y=-angle+Math.PI/2});Object.entries(planets).forEach(([name,p])=>{p.group.rotation.y+=name==='Earth'?.0018:.0008;if(p.hasClouds&&p.cloud)p.cloud.rotation.y+=.00024;if(p.orbit){const star=createdStars.find(item=>item.name===p.orbit.starName);if(star){const angle=p.orbit.phase+t*p.orbit.speed*100,tilt=p.orbit.inclination*Math.PI/180;p.group.position.set(star.orb.position.x+Math.cos(angle)*p.orbit.radius,star.orb.position.y+Math.sin(angle)*Math.sin(tilt)*p.orbit.radius,star.orb.position.z+Math.sin(angle)*Math.cos(tilt)*p.orbit.radius);if(p.orbitGuide)p.orbitGuide.position.copy(star.orb.position)}}if(p.lifeGroup){p.lifeGroup.userData.animatedFigures.forEach(f=>{const walk=Math.sin(t*2.2+f.phase),step=Math.cos(t*2.2+f.phase);f.figure.position.set(Math.cos(f.angle+t*.035+Math.sin(t*.4+f.phase)*.12)*Math.cos(f.lat)*f.rad,Math.sin(f.lat)*f.rad+(f.divine?Math.sin(t*1.35+f.phase)*.055:Math.abs(walk)*.018),Math.sin(f.angle+t*.035+Math.sin(t*.4+f.phase)*.12)*Math.cos(f.lat)*f.rad);f.figure.lookAt(f.figure.position.clone().multiplyScalar(2));f.legPivots[0].rotation.x=walk*.38;f.legPivots[1].rotation.x=-walk*.38;f.armPivots[0].rotation.x=-walk*.22;f.armPivots[1].rotation.x=walk*.22;if(f.halo)f.halo.rotation.z+=.012;if(f.aura)f.aura.scale.setScalar(1+Math.sin(t*2+f.phase)*.08)})}});Object.values(planets).forEach(p=>{p.civilizationBeacons?.forEach(site=>{const b=site.userData.beacon;if(b)b.scale.setScalar(.85+Math.sin(t*2.1+(site.userData.phase||0))*.18);site.rotation.y+=.0008})});satellites.forEach(s=>{s.pivot.rotation.y+=s.speed});advanceAllProjectiles(1);for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.mesh.rotation.x+=d.spin.x;d.mesh.rotation.y+=d.spin.y;if(d.velocity&&!d.projectile){if(d.fragment&&d.gravityCenter){const pull=d.gravityCenter.clone().sub(d.mesh.position);const distance=Math.max(1,pull.length());d.velocity.add(pull.normalize().multiplyScalar(Math.min(.0025,.0012/(distance*.08))*1));d.velocity.multiplyScalar(.992)}else d.velocity.multiplyScalar(.999);d.mesh.position.add(d.velocity)}if(d.pulse){const progress=THREE.MathUtils.clamp(1-(d.expiresAt-performance.now())/(d.duration||850),0,1);d.mesh.scale.setScalar(1+progress*(d.shockwave?4.4:3.2));d.mesh.material.opacity=Math.max(0,(d.shockwave?.82:1)*(1-progress))}if(d.expiresAt&&performance.now()>d.expiresAt){scene.remove(d.mesh);d.mesh.geometry.dispose();const mats=Array.isArray(d.mesh.material)?d.mesh.material:[d.mesh.material];mats.forEach(m=>m.dispose());debris.splice(i,1);continue}}if(flash>0)flash*=.91;renderer.render(scene,camera)}document.body.classList.add('mode-creator');document.body.classList.remove('mode-destroyer');document.body.classList.toggle('creator-empty-scene',creatorScenePreset==='empty');document.querySelector('#creator-scene-empty')?.classList.toggle('active',creatorScenePreset==='empty');document.querySelector('#creator-scene-template')?.classList.toggle('active',creatorScenePreset==='template');document.querySelector('#creator-scene-empty')?.setAttribute('aria-pressed',String(creatorScenePreset==='empty'));document.querySelector('#creator-scene-template')?.setAttribute('aria-pressed',String(creatorScenePreset==='template'));applyCreatorScenePreset();if(creatorScenePreset==='empty'){document.querySelector('#planet-editor').hidden=true;document.querySelector('#life-card').hidden=true}animate();updateHud();
/* Let the dedicated intro controller finish its full star-field → wordmark sequence.
   The old app bootstrap timeout hid it halfway through the animation. */



// Quick command dock: switch modes without opening navigation.
(()=>{
 const creator=document.getElementById('dock-mode-creator');
 const destroyer=document.getElementById('dock-mode-destroyer');
 const objects=document.getElementById('mobile-menu-toggle');
 const tools=document.getElementById('mobile-tools-toggle');
 const sync=()=>{
  const isCreator=document.body.classList.contains('mode-creator');
  creator?.classList.toggle('mode-current',isCreator);
  destroyer?.classList.toggle('mode-current',!isCreator);
  creator?.setAttribute('aria-pressed',String(isCreator));
  destroyer?.setAttribute('aria-pressed',String(!isCreator));
  // Panel labels and expanded state are owned by the panel-visibility controller below.
 };
 creator?.addEventListener('click',()=>document.querySelector('[data-mode="creator"]')?.click());
 destroyer?.addEventListener('click',()=>document.querySelector('[data-mode="destroyer"]')?.click());
 document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>requestAnimationFrame(sync)));
 sync();
})();

// Mobile panel dock: preserve workspace visibility and make each action explicit.
(()=>{
 const pairs=[
  {id:'mobile-menu-toggle',className:'mobile-left-collapsed',key:'cosmos-panel-left-collapsed',name:()=>document.body.classList.contains('mode-destroyer')?'ПЛАНЕТЫ':'ОБЪЕКТЫ'},
  {id:'mobile-tools-toggle',className:'mobile-right-collapsed',key:'cosmos-panel-right-collapsed',name:()=>document.body.classList.contains('mode-destroyer')?'ОРУДИЯ':'ИНСТРУМЕНТЫ'}
 ];
 const sync=pair=>{
  const button=document.getElementById(pair.id);if(!button)return;
  const collapsed=document.body.classList.contains(pair.className),name=pair.name();
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',(collapsed?'Показать панель ':'Скрыть панель ')+name.toLocaleLowerCase('ru'));
  button.title=collapsed?'Показать панель '+name.toLocaleLowerCase('ru'):'Скрыть панель '+name.toLocaleLowerCase('ru');
  button.classList.toggle('is-collapsed',collapsed);
  button.textContent=name+(collapsed?' +':' −');
 };
 pairs.forEach(pair=>{
  let collapsed=false;try{collapsed=localStorage.getItem(pair.key)==='1'}catch{}
  document.body.classList.toggle(pair.className,collapsed);
  const button=document.getElementById(pair.id);if(!button)return;
  sync(pair);
  button.addEventListener('click',()=>{
   const next=document.body.classList.toggle(pair.className);
   try{localStorage.setItem(pair.key,next?'1':'0')}catch{}
   sync(pair);
  });
 });
 document.getElementById('close-left-panel')?.addEventListener('click',()=>document.getElementById('mobile-menu-toggle')?.click());
 document.getElementById('close-right-panel')?.addEventListener('click',()=>document.getElementById('mobile-tools-toggle')?.click());
 document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>requestAnimationFrame(()=>pairs.forEach(sync))));
})();
