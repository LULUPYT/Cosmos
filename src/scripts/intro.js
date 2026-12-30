const root=document.querySelector('#intro');
const canvas=document.querySelector('#intro-canvas');
if(root&&canvas){
  let seen=false;
  try{seen=localStorage.getItem('cosmos-intro-seen-v2')==='1'}catch{}
  const mobileIntro=matchMedia('(max-width: 900px)').matches;
  const skip=root.querySelector('.intro-skip');
  if(seen&&!mobileIntro)root.remove();
  else{
    const ctx=canvas.getContext('2d');
    let w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2),start=performance.now(),raf=0,stopped=false;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stars=[],nodes=[],edges=[];
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
    function resize(){
      w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);
      canvas.style.width=w+'px';canvas.style.height=h+'px';
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function makeStarfield(){
      const total=Math.min(520,Math.max(230,Math.floor(w*h/2600)));
      stars=Array.from({length:total},()=>({x:Math.random()*w,y:Math.random()*h,r:.35+Math.random()*1.25,phase:Math.random()*6.28,speed:.35+Math.random()*1.1,base:.22+Math.random()*.55}));
    }
    function makeConstellation(){
      const fontSize=Math.min(w*.145,112,h*.22);
      const off=document.createElement('canvas'),c=off.getContext('2d');
      off.width=Math.ceil(fontSize*5.8);off.height=Math.ceil(fontSize*1.5);
      c.font='800 '+fontSize+'px Manrope,Arial,sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';
      c.fillText('COSMOS',off.width/2,off.height/2);
      const data=c.getImageData(0,0,off.width,off.height).data;
      const step=Math.max(3,Math.round(fontSize/34));
      const alpha=(x,y)=>x<0||y<0||x>=off.width||y>=off.height?0:data[(y*off.width+x)*4+3];
      const lookup=new Map();
      for(let y=1;y<off.height-1;y+=step)for(let x=1;x<off.width-1;x+=step){
        if(alpha(x,y)>100&&(
          alpha(x-step,y)<=100||alpha(x+step,y)<=100||
          alpha(x,y-step)<=100||alpha(x,y+step)<=100
        )){
          const id=nodes.length;
          nodes.push({x:w/2-off.width/2+x,y:h/2-off.height/2+y,order:0});
          lookup.set(x+','+y,id);
        }
      }
      const candidates=[],seen=new Set();
      for(let y=1;y<off.height-1;y+=step)for(let x=1;x<off.width-1;x+=step){
        const a=lookup.get(x+','+y);if(a===undefined)continue;
        for(const [dx,dy] of [[step,0],[0,step],[step,step],[-step,step]]){
          const b=lookup.get((x+dx)+','+(y+dy));
          if(b===undefined)continue;
          const key=a<b?a+':'+b:b+':'+a;
          if(!seen.has(key)){seen.add(key);candidates.push({a,b})}
        }
      }
      candidates.sort((a,b)=>{
        const ax=(nodes[a.a].x+nodes[a.b].x)*.5,bx=(nodes[b.a].x+nodes[b.b].x)*.5;
        const ay=(nodes[a.a].y+nodes[a.b].y)*.5,by=(nodes[b.a].y+nodes[b.b].y)*.5;
        return ax-bx||ay-by;
      });
      edges=candidates;
      nodes.sort((a,b)=>a.x-b.x||a.y-b.y);
      nodes.forEach((n,i)=>n.order=i);
    }
    function drawBackground(now){
      ctx.fillStyle='#020309';ctx.fillRect(0,0,w,h);
      const haze=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,Math.max(w,h)*.75);
      haze.addColorStop(0,'rgba(24,28,44,.48)');haze.addColorStop(.58,'rgba(7,9,17,.22)');haze.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
      for(const s of stars){
        const twinkle=s.base+.34*(.5+.5*Math.sin(now*.0008*s.speed+s.phase));
        ctx.fillStyle='rgba(225,233,255,'+clamp(twinkle,0,1)+')';
        ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();
      }
    }
    function drawLogoNetwork(now,t){
      const reveal=smooth((t-3.2)/7.1);
      const edgeCount=Math.floor(edges.length*reveal);
      if(edgeCount>0){
        ctx.lineCap='round';
        for(let i=0;i<edgeCount;i++){
          const e=edges[i],a=nodes[e.a],b=nodes[e.b];
          const age=clamp((reveal*edges.length-i)/Math.max(1,edges.length*.18),0,1);
          ctx.strokeStyle='rgba(211,220,255,'+(.18+.58*age)+')';
          ctx.lineWidth=.55+age*.5;
          ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
        }
      }
      const nodeCount=Math.floor(nodes.length*reveal);
      for(let i=0;i<nodeCount;i++){
        const n=nodes[i],pulse=.72+.28*Math.sin(now*.002+i*.19);
        ctx.fillStyle='rgba(248,250,255,'+(.62*pulse+.3*reveal)+')';
        ctx.beginPath();ctx.arc(n.x,n.y,.75+pulse*.45,0,Math.PI*2);ctx.fill();
      }
      if(t>9.2){
        const glow=smooth((t-9.2)/1.6);
        ctx.save();ctx.globalAlpha=glow*.42;
        ctx.shadowBlur=28;ctx.shadowColor='rgba(205,215,255,.9)';
        ctx.strokeStyle='rgba(226,232,255,.7)';ctx.lineWidth=1.2;
        for(const e of edges){const a=nodes[e.a],b=nodes[e.b];ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
        ctx.restore();
      }
    }
    function draw(now){
      if(stopped)return;
      const t=(now-start)/1000;
      drawBackground(now);
      drawLogoNetwork(now,t);
      if(t>11.8){root.style.opacity=String(Math.max(0,1-(t-11.8)/1.2));if(t>13){finish();return}}
      raf=requestAnimationFrame(draw);
    }
    function finish(){
      if(stopped)return;stopped=true;cancelAnimationFrame(raf);
      skip?.removeEventListener('click',finish);
      removeEventListener('keydown',onKeydown);
      removeEventListener('resize',resizeAndSeed);
      try{localStorage.setItem('cosmos-intro-seen-v2','1')}catch{}
      root.classList.add('hide');setTimeout(()=>root.remove(),1150);
    }
    function onKeydown(e){if(e.key==='Escape'||e.key===' '){e.preventDefault();finish()}}
    function resizeAndSeed(){if(!stopped){resize();makeStarfield();nodes=[];edges=[];makeConstellation()}}
    skip?.addEventListener('click',finish);
    addEventListener('keydown',onKeydown);
    addEventListener('resize',resizeAndSeed);
    resizeAndSeed();
    if(reduce){if(mobileIntro){draw(start+11500);cancelAnimationFrame(raf);setTimeout(finish,1600)}else finish()}
    else raf=requestAnimationFrame(draw);
  }
}