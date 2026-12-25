const root=document.querySelector('#intro');
const canvas=document.querySelector('#intro-canvas');
if(root&&canvas){
  let seen=false;try{seen=localStorage.getItem('cosmos-intro-seen-v1')==='1'}catch{}
  const mobileIntro=matchMedia('(max-width: 900px)').matches;
  const skip=root.querySelector('.intro-skip');
  if(seen&&!mobileIntro){root.remove()}
  else{
    const ctx=canvas.getContext('2d');
    let w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2),start=performance.now(),raf=0,stopped=false;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count=Math.min(1150,Math.max(620,Math.floor(w*h/900)));
    const stars=Array.from({length:Math.min(260,Math.floor(w*h/4200))},()=>({x:Math.random(),y:Math.random(),r:.35+Math.random()*1.25,phase:Math.random()*6.28,speed:.5+Math.random()*1.8}));
    const particles=[];
    function resize(){
      w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);
      canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function textPoints(){
      const off=document.createElement('canvas'),c=off.getContext('2d');
      const fontSize=Math.min(w*.17,132, h*.24);
      off.width=Math.ceil(fontSize*5.7);off.height=Math.ceil(fontSize*1.45);
      c.font='800 '+fontSize+'px Manrope,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#fff';c.fillText('COSMOS',off.width/2,off.height/2);
      const data=c.getImageData(0,0,off.width,off.height).data,pts=[];
      for(let y=0;y<off.height;y+=3)for(let x=0;x<off.width;x+=3)
        if(data[(y*off.width+x)*4+3]>100)pts.push({x:w/2-off.width/2+x,y:h/2-off.height/2+y});
      return pts;
    }
    let points=[];
    function seed(){
      points=textPoints();particles.length=0;
      for(let i=0;i<count;i++){
        const p=points[i%points.length];
        particles.push({x:Math.random()*w,y:Math.random()*h,sx:Math.random()*w,sy:Math.random()*h,
          tx:p.x+(Math.random()-.5)*1.2,ty:p.y+(Math.random()-.5)*1.2,
          size:.45+Math.random()*1.35,phase:Math.random()*6.28,drift:.15+Math.random()*.55});
      }
    }
    function smooth(t){return t*t*(3-2*t)}
    function drawHole(now,progress){
      if(progress<=0)return;
      const cx=w/2,cy=h/2+Math.min(115,h*.2),r=Math.min(w,h)*(.035+.045*progress);
      ctx.save();ctx.translate(cx,cy);
      const haze=ctx.createRadialGradient(0,0,r*.45,0,0,r*3.4);
      haze.addColorStop(0,'rgba(0,0,0,0)');haze.addColorStop(.35,'rgba(0,0,0,0)');
      haze.addColorStop(.58,'rgba(235,240,255,.09)');haze.addColorStop(.72,'rgba(255,255,255,.025)');haze.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=haze;ctx.beginPath();ctx.arc(0,0,r*3.4,0,Math.PI*2);ctx.fill();
      ctx.rotate(-.16+now*.00012);ctx.scale(1,.24);
      ctx.shadowBlur=26;ctx.shadowColor='rgba(235,240,255,.65)';
      ctx.lineWidth=Math.max(2,r*.16);
      const disk=ctx.createLinearGradient(-r*2,0,r*2,0);
      disk.addColorStop(0,'rgba(255,255,255,0)');disk.addColorStop(.22,'rgba(210,220,245,.25)');
      disk.addColorStop(.5,'rgba(255,255,255,.95)');disk.addColorStop(.78,'rgba(190,205,235,.32)');disk.addColorStop(1,'rgba(255,255,255,0)');
      ctx.strokeStyle=disk;ctx.beginPath();ctx.ellipse(0,0,r*2.15,r*1.05,0,0,Math.PI*2);ctx.stroke();
      ctx.shadowBlur=0;ctx.fillStyle='#000';ctx.beginPath();ctx.arc(0,0,r*.82,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(0,0,r*.9,r*.9,0,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    function draw(now){
      if(stopped)return;
      const t=(now-start)/1000,gather=smooth(Math.max(0,Math.min(1,(t-2.1)/3.2)));
      const hole=smooth(Math.max(0,Math.min(1,(t-5.4)/1.5)));
      ctx.clearRect(0,0,w,h);
      const bg=ctx.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,Math.max(w,h)*.8);
      bg.addColorStop(0,'#10131c');bg.addColorStop(.5,'#06080e');bg.addColorStop(1,'#010204');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      for(const s of stars){
        const twinkle=.3+.55*(.5+.5*Math.sin(now*.001*s.speed+s.phase));
        ctx.fillStyle='rgba(235,240,255,'+twinkle+')';ctx.beginPath();ctx.arc(s.x*w,s.y*h,s.r,0,Math.PI*2);ctx.fill();
      }
      const nebula=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.min(w,h)*.55);
      nebula.addColorStop(0,'rgba(160,175,205,.055)');nebula.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=nebula;ctx.fillRect(0,0,w,h);
      for(const p of particles){
        if(t<2.1){p.x=p.sx+Math.sin(now*.00018+p.phase)*p.drift*7;p.y=p.sy+Math.cos(now*.00015+p.phase)*p.drift*7}
        else{
          const ease=.018+gather*.12;
          p.x+=(p.tx-p.x)*ease;p.y+=(p.ty-p.y)*ease;
          p.x+=Math.sin(now*.0007+p.phase)*(.04*(1-gather));
          p.y+=Math.cos(now*.0006+p.phase)*(.04*(1-gather));
        }
        const alpha=t<2.1?.25+.55*(.5+.5*Math.sin(now*.002+p.phase)):.48+gather*.48;
        ctx.fillStyle='rgba(242,246,255,'+alpha+')';ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
      }
      drawHole(now,hole);
      if(t>7.5){root.style.opacity=String(Math.max(0,1-(t-7.5)/1.1));if(t>8.6){finish();return}}
      raf=requestAnimationFrame(draw);
    }
    function onKeydown(e){if(e.key==='Escape'||e.key===' '){e.preventDefault();finish()}}
    function finish(){
      if(stopped)return;stopped=true;cancelAnimationFrame(raf);
      skip?.removeEventListener('click',finish);removeEventListener('keydown',onKeydown);removeEventListener('resize',resizeAndSeed);
      try{localStorage.setItem('cosmos-intro-seen-v1','1')}catch{}
      root.classList.add('hide');setTimeout(()=>root.remove(),1150);
    }
    function resizeAndSeed(){if(!stopped){resize();seed()}}
    skip?.addEventListener('click',finish);addEventListener('keydown',onKeydown);addEventListener('resize',resizeAndSeed);
    resizeAndSeed();
    if(reduce){if(mobileIntro){draw(start+6900);cancelAnimationFrame(raf);setTimeout(finish,1400)}else finish()}else raf=requestAnimationFrame(draw);
  }
}