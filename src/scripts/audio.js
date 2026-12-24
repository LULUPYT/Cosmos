const KEY='cosmos-audio-settings-v1';
const defaults={enabled:true,master:65,effects:80,music:22};
const clamp=(value,min=0,max=100)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):0));
function readSettings(){
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||'{}');
    if(!saved||typeof saved!=='object'||Array.isArray(saved))return {...defaults};
    return {enabled:saved.enabled!==false,master:clamp(saved.master??defaults.master),effects:clamp(saved.effects??defaults.effects),music:clamp(saved.music??defaults.music)};
  }catch{return {...defaults}}
}
let settings=readSettings(),context=null,masterGain=null,musicNodes=[],unlocked=false,ambientWanted=false;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(settings))}catch{}}
function ensureContext(){
  if(context)return context;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  try{context=new Audio();masterGain=context.createGain();masterGain.gain.value=settings.enabled?settings.master/100:0;masterGain.connect(context.destination);return context}
  catch{return null}
}
function tone(freq,duration=.18,type='sine',volume=.18,slide=0,delay=0){
  const ctx=ensureContext();if(!ctx||!settings.enabled||!settings.effects)return;
  const start=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(Math.max(30,freq),start);
  if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),start+duration);
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*settings.effects/100),start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  osc.connect(gain);gain.connect(masterGain);osc.start(start);osc.stop(start+duration+.03);
}
function noise(duration=.3,volume=.2,filter=900){
  const ctx=ensureContext();if(!ctx||!settings.enabled||!settings.effects)return;
  const length=Math.max(1,Math.floor(ctx.sampleRate*duration)),buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);
  const source=ctx.createBufferSource(),low=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=buffer;low.type='lowpass';low.frequency.value=filter;gain.gain.setValueAtTime(volume*settings.effects/100,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);
  source.connect(low);low.connect(gain);gain.connect(masterGain);source.start();source.stop(ctx.currentTime+duration);
}
const patterns={
 ready:()=>{tone(440,.24,'sine',.13,170);tone(660,.32,'sine',.12,120,.16)},
 click:()=>tone(520,.055,'sine',.07,-90),
 open:()=>{tone(280,.13,'sine',.1,180);tone(520,.18,'sine',.07,80,.08)},
 close:()=>tone(420,.12,'sine',.08,-160),
 mode:()=>{tone(180,.2,'triangle',.13,240);tone(520,.25,'sine',.09,100,.1)},
 buy:()=>{tone(520,.12,'sine',.12,120);tone(780,.2,'sine',.13,170,.11)},
 launch:()=>{noise(.28,.2,650);tone(95,.42,'sawtooth',.16,360)},
 asteroid:()=>{noise(.38,.24,420);tone(72,.45,'triangle',.18,-35)},
 comet:()=>{noise(.5,.12,1800);tone(330,.5,'sine',.12,520)},
 plasma:()=>{tone(180,.36,'sawtooth',.16,620);tone(720,.2,'sine',.09,-340,.08)},
 gravity:()=>{tone(90,.65,'sine',.18,-55);tone(210,.55,'triangle',.09,-120,.08)},
 swarm:()=>{for(let i=0;i<4;i++)tone(260+i*90,.12,'triangle',.07,140,i*.07)},
 crystal:()=>{tone(880,.3,'sine',.1,-500);tone(1320,.24,'sine',.07,-720,.06)},
 star:()=>{tone(110,.42,'sawtooth',.16,700);tone(990,.32,'sine',.1,-400,.12)},
 impact:()=>{noise(.42,.26,700);tone(58,.5,'sine',.2,-28)},
 impactAsteroid:()=>{noise(.32,.23,380);tone(65,.38,'triangle',.17,-25)},
 impactComet:()=>{noise(.42,.18,1500);tone(240,.4,'sine',.12,-190)},
 impactPlasma:()=>{noise(.28,.2,1100);tone(130,.4,'sawtooth',.16,-90)},
 impactGravity:()=>{tone(48,.65,'sine',.2,-18);tone(95,.42,'triangle',.1,-45,.08)},
 impactSwarm:()=>{for(let i=0;i<3;i++)noise(.16,.12,500+i*250)},
 impactCrystal:()=>{tone(1250,.22,'sine',.11,-900);tone(90,.32,'triangle',.14,-50,.08)},
 impactStar:()=>{noise(.3,.22,550);tone(75,.55,'sawtooth',.16,280)},
 destroy:()=>{noise(.9,.32,460);tone(48,.85,'sawtooth',.2,-35);tone(190,.75,'sine',.1,-150,.12);tone(620,.5,'sine',.08,-430,.24)},
 reward:()=>{tone(660,.12,'sine',.1,150);tone(880,.18,'sine',.1,180,.12)},
 rebirth:()=>{tone(110,.8,'sine',.14,440);tone(440,.8,'triangle',.1,660,.2);tone(880,.9,'sine',.08,440,.42)},
 miss:()=>{tone(260,.16,'triangle',.1,-150);tone(110,.28,'sine',.09,-35,.12)},
 error:()=>{tone(180,.18,'square',.07,-60);tone(120,.2,'square',.06,-30,.12)}
};
function play(name){
  if(!settings.enabled)return false;
  const ctx=ensureContext();if(!ctx)return false;
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  (patterns[name]||patterns.click)();return true;
}
function stopAmbient(){
  musicNodes.forEach(node=>{try{node.stop?.();node.disconnect()}catch{}});
  musicNodes=[];
}
function startAmbient(){
  if(!settings.enabled||!settings.music||!unlocked||document.hidden||musicNodes.length)return;
  const ctx=ensureContext();if(!ctx)return;
  const gain=ctx.createGain();gain.gain.value=settings.music/100*.035;gain.connect(masterGain);
  [55,82.4].forEach((freq,i)=>{const osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.value=freq;g.gain.value=i?.35:.65;osc.connect(g);g.connect(gain);osc.start();musicNodes.push(osc,g)});
  musicNodes.push(gain);
}
function update(){
  if(masterGain&&context)masterGain.gain.setTargetAtTime(settings.enabled?settings.master/100:0,context.currentTime,.04);
  document.querySelector('#sound-toggle')?.setAttribute('aria-pressed',String(settings.enabled));
  const label=document.querySelector('#sound-state');if(label)label.textContent=settings.enabled?'ЗВУК ВКЛЮЧЁН':'ЗВУК ВЫКЛЮЧЕН';
  ['master','effects','music'].forEach(key=>{const el=document.querySelector('#sound-'+key);if(el)el.value=String(settings[key])});
}
function set(key,value){
  if(key==='enabled')settings.enabled=!!value;
  else if(['master','effects','music'].includes(key))settings[key]=clamp(value);
  else return false;
  persist();
  if(key==='music'){stopAmbient();startAmbient()}
  if(key==='enabled'){if(settings.enabled)startAmbient();else stopAmbient()}
  update();return true;
}
function unlockAudio(){
  if(unlocked)return;
  unlocked=true;const ctx=ensureContext();
  if(ctx)ctx.resume().then(()=>{play('ready');startAmbient()}).catch(()=>{});
}
document.addEventListener('pointerdown',unlockAudio,{once:true,passive:true});
document.addEventListener('touchstart',unlockAudio,{once:true,passive:true});
document.addEventListener('keydown',unlockAudio,{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAmbient();else startAmbient()});
document.addEventListener('pagehide',stopAmbient);
document.addEventListener('click',event=>{
  const button=event.target.closest('button,[role="button"]');
  if(!button||button.disabled||button.id==='sound-toggle'||button.id==='sound-preview')return;
  const key=(button.id||'')+' '+(button.textContent||'');
  if(/buy|purchase|unlock|купить|приобрести|открыть все/i.test(key))play('buy');
  else if(/close|закрыть|cancel|отменить/i.test(key))play('close');
  else if(/open|магазин|обсерватория|hub/i.test(key))play('open');
  else play('click');
},true);
document.addEventListener('change',event=>{
  if(event.target.matches('select'))play('click');
});
document.addEventListener('DOMContentLoaded',()=>{
  if(!document.querySelector('#sound-panel'))return;
  document.querySelector('#sound-toggle')?.addEventListener('click',()=>{set('enabled',!settings.enabled);if(settings.enabled)play('ready')});
  ['master','effects','music'].forEach(key=>document.querySelector('#sound-'+key)?.addEventListener('input',event=>set(key,event.target.value)));
  document.querySelector('#sound-preview')?.addEventListener('click',()=>play('destroy'));
  update();
});
window.COSMOS_AUDIO={play,set,getSettings:()=>({...settings}),isAvailable:()=>!!(window.AudioContext||window.webkitAudioContext),getAvailableSounds:()=>Object.keys(patterns)};
