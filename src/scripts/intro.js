const root=document.querySelector('#intro');
const canvas=document.querySelector('#intro-canvas');
if(root&&canvas){
  const seen=localStorage.getItem('cosmos-intro-seen-v1')==='1';
  const skip=root.querySelector('.intro-skip');
  if(seen){root.remove();}
  else{
    const ctx=canvas.getContext('2d');
    let w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2),start=performance.now(),raf=0,stopped=false;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count=Math.min(1050,Math.max(520,Math.floor(w*h/1050)));
    const particles=[];
    function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}
    function textPoints(){
      const off=document.createElement('canvas'),c=off.getContext('2d');
      const fontSize=Math.min(w*.17,132);off.width=Math.ceil(fontSize*5.7);off.height=Math.ceil(fontSize*1.35);
      c.font='800 '+fontSize+'px Manrope,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText('COSMOS',off.width/2,off.height/2);
      const data=c.getImageData(0,0,off.width,off.height).data,pts=[];
      for(let y=0;y<off.height;y+=4)for(let x=0;x<off.width;x+=4)if(data[(y*off.width+x)*4+3]>120)pts.push({x:w/2-off.width/2+x,y:h/2-off.height/2+y});
      return pts;
    }
    let points=[];
    function seed(){points=textPoints();particles.length=0;for(let i=0;i<count;i++){const p=points[i%points.length];particles.push({x:Math.random()*w,y:Math.random()*h,vx:0,vy:0,tx:p.x+(Math.random()-.5)*1.5,ty:p.y+(Math.random()-.5)*1.5,size:.45+Math.random()*1.45,phase:Math.random()*Math.PI*2})}}
    function ease(t){return t*t*(3-2*t)}
    function draw(now){
      if(stopped)return;
      const t=(now-start)/1000;
      ctx.clearRect(0,0,w,h);ctx.fillStyle='#020308';ctx.fillRect(0,0,w,h);
      const gather=ease(Math.max(0,Math.min(1,(t-1.25)/3.1)));
      const hole=Math.max(0,Math.min(1,(t-4.6)/.85));
      const suck=ease(Math.max(0,Math.min(1,(t-5.8)/1.8)));
      for(const p of particles){
        const tx=p.tx,ty=p.ty;
        if(t<1.25){p.x+=Math.sin(now*.0003+p.phase)*.08;p.y+=Math.cos(now*.00025+p.phase)*.08}
        else if(t<5.8){p.x+=(tx-p.x)*(.018+gather*.105);p.y+=(ty-p.y)*(.018+gather*.105)}
        else{const dx=w/2-p.x,dy=h/2-p.y,dist=Math.max(1,Math.hypot(dx,dy));p.vx+=dx/dist*(.45+suck*2.7);p.vy+=dy/dist*(.45+suck*2.7);p.vx*=.985;p.vy*=.985;p.x+=p.vx;p.y+=p.vy}
        const alpha=t<1.25?.25+Math.random()*.4:t<5.8?.45+gather*.55:Math.max(0,1-suck*1.3);
        ctx.beginPath();ctx.fillStyle='rgba(226,235,255,'+alpha+')';ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
      }
      if(hole>0){
        const r=Math.min(w,h)*(.012+hole*.12);
        const glow=ctx.createRadialGradient(w/2,h/2,r*.45,w/2,h/2,r*2.8);
        glow.addColorStop(0,'rgba(0,0,0,1)');glow.addColorStop(.28,'rgba(0,0,0,1)');glow.addColorStop(.48,'rgba(16,12,30,.95)');glow.addColorStop(.66,'rgba(153,126,255,.32)');glow.addColorStop(1,'rgba(10,12,30,0)');
        ctx.save();ctx.translate(w/2,h/2);ctx.rotate(now*.00045);ctx.scale(1,.32);ctx.strokeStyle='rgba(207,190,255,'+(.55*hole)+')';ctx.lineWidth=Math.max(2,r*.09);ctx.shadowBlur=28;ctx.shadowColor='#9b7dff';ctx.beginPath();ctx.ellipse(0,0,r*2.2,r*2.2,0,0,Math.PI*2);ctx.stroke();ctx.restore();
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(w/2,h/2,r*2.8,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#000';ctx.beginPath();ctx.arc(w/2,h/2,r*.72,0,Math.PI*2);ctx.fill();
      }
      if(t>7.5){root.style.opacity=String(Math.max(0,1-(t-7.5)/1.05));if(t>8.6){finish();return}}
      raf=requestAnimationFrame(draw);
    }
    function onKeydown(e){if(e.key==='Escape'||e.key===' '){e.preventDefault();finish()}}
    function resizeAndSeed(){if(!stopped){resize();seed()}}
    function finish(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);skip?.removeEventListener('click',finish);removeEventListener('keydown',onKeydown);removeEventListener('resize',resizeAndSeed);localStorage.setItem('cosmos-intro-seen-v1','1');root.classList.add('hide');setTimeout(()=>root.remove(),1150)}
    skip?.addEventListener('click',finish);
    addEventListener('keydown',onKeydown);
    addEventListener('resize',resizeAndSeed);
    resizeAndSeed();
    if(reduce){finish()}else raf=requestAnimationFrame(draw);
  }
}