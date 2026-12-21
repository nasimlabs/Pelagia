// The x/y origin of a jelly is its bell opening. One unit is its relaxed radius.
const ocean = (() => {
  const canvas = document.querySelector('#water');
  const g = canvas.getContext('2d', { alpha: false });
  const { sin, cos, PI, min, max, exp } = Math;
  const tau = PI*2;
  const clamp = x => max(0,min(1,x));
  const ease = x => x*x*(3-2*x);
  const rand = Math.random;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tones = [
    ['#92eaff','#55dafa','#8a9cff','#e8bbff','#076abc'],
    ['#ffbd7d','#ff7d3b','#fa6376','#fff1ad','#e2512e'],
    ['#f6abff','#ff83cc','#927aff','#ffc4e9','#8d38cf']
  ];
  let w,h,portrait,scale,background;
  let clock=0, last=0, paused=reduced.matches, frame=0;
  let pointerX=0, pointerY=0, px=0, py=0, pointerTime=-10;
  let current=0, outgoing=0, change=1, direction=1;
  let flash=-10, rings=[];
  function asset(path) {
    const image=new Image();
    image.onload=request;
    image.src='art/'+path+'.png';
    return image;
  }
  const animals=tones.map((colors,id)=>{
    const count=[105,66,172][id];
    // Anchor the filaments on the fluted 3D margin, including its far side.
    const strands=Array.from({length:count},(_,i)=>{
      const a=tau*(i+rand()*.75)/count;
      const l=(id===2?8:16)*a+.44*sin(5*a)+.2*sin(10+3*a);
      const r=sin(1.67)*(1+.018*cos(4*a+1)+.009*sin(7*a)
        +(.013+.012*id)*cos(l)+.005*sin(l*2)+.003*sin(l*6));
      const hem=.032*cos(l)+.008*sin(3*l)+.008*cos(41*a)+.036*sin(a*3+.5)+.022*cos(5*a);
      const power=rand()**3, phase=rand()*tau;
      return {
        x:r*cos(a), y:hem-.255*sin(a)*r,
        length:.24+rand()**1.55*3.55, bend:rand()*.55-.28,
        width:.0012+power*.0035, alpha:(.18+power*.57)*(id===2?.73:1),
        shade:Math.floor(rand()*4), wave:2+rand()*4, phase, drift:.05+rand()*.115
      };
    });
    return {id, colors, strands, bell:asset('bell'+id), arms:asset('arms'+id)};
  });
  const snow=Array.from({length:950},()=>({
    x:rand(),y:rand(),z:rand()**3,t:rand()*tau,v:rand()*.66+.34
  }));
  function sheet(width,height){
    const layer=document.createElement('canvas');
    layer.width=width;layer.height=height;
    return layer;
  }
  function glow(ctx,x,y,r,color,opacity) {
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color); grad.addColorStop(.42,color+'68');grad.addColorStop(1,color+'00');
    ctx.save(); ctx.globalAlpha*=opacity;
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.restore();
  }
  // Cache the deep water, shafts of light and fine dither at screen resolution.
  function water(){
    const layer=sheet(canvas.width,canvas.height), ctx=layer.getContext('2d');
    ctx.scale(scale,scale);
    const x=portrait?w*.64:w*.72;
    const backdrop=ctx.createRadialGradient(x,-h*.16,0,x,h*.04,max(w*.82,h*1.25));
    backdrop.addColorStop(0,'#0c4053');
    backdrop.addColorStop(.24,'#062639');
    backdrop.addColorStop(.59,'#031324');
    backdrop.addColorStop(1,'#010711');
    ctx.fillStyle=backdrop;ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.translate(x,-h*.5);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<86;i++){
      ctx.save();ctx.rotate((rand()-.32)*.98);
      const spread=h*(.015+rand()**3*.17);
      const light=ctx.createLinearGradient(-spread,0,spread,0);
      light.addColorStop(0,'#268da300');light.addColorStop(.48,'#268da3');light.addColorStop(1,'#268da300');
      ctx.fillStyle=light;ctx.globalAlpha=.009+.026*rand();
      ctx.beginPath();ctx.moveTo(-spread*.29,0);ctx.lineTo(spread*.24,0);
      ctx.lineTo(spread*2.4,h*2.4);ctx.lineTo(-spread*2.4,h*2.4);ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    const shade=ctx.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#01091900');shade.addColorStop(.83,'#0107169c');shade.addColorStop(1,'#010714d8');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    const tile=sheet(200,200), tc=tile.getContext('2d'), noise=tc.createImageData(200,200);
    for(let i=0;i<noise.data.length;i+=4){
      const v=rand()*255;
      noise.data.set([v,v,v,8],i);
    }
    tc.putImageData(noise,0,0);
    ctx.resetTransform();ctx.fillStyle=ctx.createPattern(tile,'repeat');
    ctx.fillRect(0,0,layer.width,layer.height);
    return layer;
  }
  function resize(){
    w=innerWidth;h=innerHeight;portrait=w/h<=.9;
    scale=min(devicePixelRatio||1,2,Math.sqrt(4200000/(w*h)));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    background=water();
    g.setTransform(scale,0,0,scale,0,0);
    request();
  }
  function motes(t){
    g.fillStyle='#b4eeff';
    const density=min(snow.length,Math.ceil(w*h/1150)+134);
    for(let i=0;i<density;i++){
      const m=snow[i];
      const speed=m.v*(.25+.75*m.z);
      const x=((m.x*w+t*speed*3+sin(m.t+t*.2)*12+px*18*m.z)%(w+36)+w+54)%(w+36)-18;
      const y=((m.y*h-t*speed*7+py*16*m.z)%(h+40)+h+60)%(h+40)-20;
      const radius=.36+m.z*1.15;
      const alpha=(.12+.58*m.v)*(.69+.3*sin(t*m.v+m.t));
      if(m.z>.925) {
        glow(g,x,y,radius*5,'#5dceff',alpha*.41);
        if(m.z>.97) continue;
      }
      g.globalAlpha=alpha;
      g.beginPath();g.arc(x,y,radius,0,tau);g.fill();
      g.globalAlpha=1;
    }
  }
  function filaments(animal,t,rx,ry,kick,far){
    const colors=animal.colors.slice(0,4).map(color=>{
      const gradient=g.createLinearGradient(0,-.4,0,far?2.1:3.3);
      gradient.addColorStop(0,color);
      gradient.addColorStop(.24,color+'dc');
      gradient.addColorStop(.61,color+'72');
      gradient.addColorStop(1,color+'00');
      return gradient;
    });
    g.save();
    const opacity=g.globalAlpha;
    for(let i=0;i<animal.strands.length;i+=far?4:1){
      const f=animal.strands[i];
      const ax=f.x*rx, ay=f.y*ry;
      const steps=far?16:Math.ceil(f.length*32);
      g.lineWidth=far?.012:f.width;
      g.strokeStyle=colors[f.shade];
      g.globalAlpha=opacity*f.alpha*min(1,.35+.55*f.length);
      g.beginPath();g.moveTo(ax,ay);
      let prevX=ax,prevY=ay;
      for(let j=1;j<=steps;j++){
        const u=j/steps,s=u*f.length;
        const q=1-exp(-s*1.85);
        const a=f.wave*s-t*1.15+f.phase;
        const drift=.18*sin(3*s-t*1.12+ax)+.08*sin(5*s-t)+.12*px;
        const curl=f.drift*sin(a+s*.45*sin(3*s+f.phase))+.019*sin(a*2.2+f.phase);
        const dx=s*(f.bend-.11)+q*(drift+curl+.09*ax*sin(8*s-t*1.5+f.phase))
          -ax*(1-rx)*sin(s*3)*q+.18*s*sin(s*1.6-t*.61+ax*.6);
        const dy=s+.035*q*cos(a*1.8)+kick*.1*q*sin(s*5-t*2);
        const x=ax+dx, y=ay+dy;
        if(j===steps)g.lineTo(x,y);
        else g.quadraticCurveTo(prevX,prevY,(x+prevX)/2,(y+prevY)/2);
        prevX=x;prevY=y;
      }
      g.stroke();
    }
    g.restore();
  }
  function jelly(animal,x,y,size,angle,time,opacity,far=false){
    if(!animal.bell.naturalWidth||!animal.arms.naturalWidth||opacity<=0)return;
    const kick=far?0:exp(-3.4*max(0,clock-flash));
    const phase=time*1.77;
    const beat=((1+sin(phase+.3*cos(phase)))*.5)**2;
    const rx=1.02-.113*beat-.15*kick;
    const ry=.97+.095*beat+.12*kick;
    g.save();
    g.globalAlpha=opacity;
    g.translate(x,y);g.rotate(angle);g.scale(size,size);
    g.translate(0,.055*cos(phase)-kick*.11);
    glow(g,0,-.18,1.74,animal.colors[4],.21+kick*.39);
    glow(g,-.34,-.38,1.12,animal.colors[1],.09);
    filaments(animal,time,rx,ry,kick,far);
    g.save();
    g.scale(1,ry);
    if(far) {
      g.drawImage(animal.arms,-1.25,-.66,2.5,3.2);
    } else {
      // Advect the folded arms with a traveling wave delayed toward the tips.
      // Draw in a separate unrotated buffer to avoid seams between slices.
      const c=armLayer.getContext('2d');
      c.clearRect(0,0,armLayer.width,armLayer.height);
      for(let j=0;j<1920;j+=6){
        const d=max(0,j/600-.12);
        const bend=d*(.099*sin(3*d-time*1.27)+.067*cos(5*d-time)+.086*px)-d*d*.081;
        c.drawImage(animal.arms,0,j,1500,6,150+300*bend,j/2,750,3);
      }
      g.drawImage(armLayer,-1.75,-.66,3.5,3.2);
    }
    g.restore();
    g.scale(rx,ry);
    g.drawImage(animal.bell,-1.25,-1.2,2.5,1.8);
    if(kick>.01){
      g.globalAlpha*=kick*.76;
      g.drawImage(animal.bell,-1.25,-1.2,2.5,1.8);
    }
    g.restore();
  }
  const armLayer=sheet(1050,960);
  function swarm(id,fade,shift){
    const t=clock, animal=animals[id];
    const r=portrait?min(w*.355,h*.204):min(w*.213,h*.317);
    const x=w*(portrait?.572:.696)+r*(.049*sin(.53*t)+px*.29+shift);
    const y=h*(portrait?.315:.448)+r*(.062*cos(.62*t)+py*.22);
    const angle=.435+sin(t*.57)*.063+.13*px;
    jelly(animal,w*.94-r*.09+cos(t*.26)*r*.1,h*(portrait?.53:.67)+r*.08*sin(t*.56),r*.235,-.32,t*.77+2,fade*.24,true);
    jelly(animal,w*(portrait?.129:.425)+sin(t*.28)*r*.12,h*.164+r*.052*cos(t*.43),r*.15,.42,t*.66,fade*.17,true);
    jelly(animal,x,y,r,angle,t,fade);
  }
  function ripple(){
    for(const ring of rings){
      const u=(clock-ring.t)/1.65;
      const reach=min(w,h)*(.38*(1-(1-u)**3)+.015);
      const color=tones[ring.id][0];
      g.save();g.translate(ring.x,ring.y);
      g.globalAlpha=(1-u)**2;
      glow(g,0,0,reach,color,.23);
      g.strokeStyle=color+'70'; g.lineWidth=1.5-u;
      for(let i=0;i<2;i++){
        g.beginPath();g.arc(0,0,reach*(1-i*.16),0,tau);g.stroke();
      }
      for(let i=1;i<=60;i++){
        const r=reach*(.62+.47*sin(i*582.3));
        const a=i*2.399+u*.32;
        glow(g,r*sin(a),r*cos(a),3+2*sin(i),color,.85);
      }
      g.restore();
    }
  }
  function render(now){
    frame=0;
    const dt=min(.055,(now-last)/1000);
    last=now;
    if(!paused) {
      clock+=dt;change=min(1,change+dt*1.45);
      if(clock-pointerTime>3.5) pointerX=pointerY=0;
      px+=(pointerX-px)*(1-exp(-dt*2));py+=(pointerY-py)*(1-exp(-dt*2));
    }
    g.globalCompositeOperation='source-over';
    g.drawImage(background,0,0,w,h);
    g.globalCompositeOperation='lighter';
    motes(clock);
    const blend=ease(change);
    if(change<1)swarm(outgoing,1-blend,-direction*blend*.71);
    swarm(current,blend,direction*(1-blend)*.71);
    rings=rings.filter(r=>clock-r.t<1.65);
    ripple();
    if(!paused)request();
  }
  function request(){ if(!frame)frame=requestAnimationFrame(render); }
  function pulse(x=w*(portrait?.57:.7),y=h*(portrait?.31:.42)){
    if(paused) {
      // A short light response without displacement when motion is disabled.
      canvas.animate([{filter:'brightness(1.32)'},{filter:'brightness(1)'}],450);
      return;
    }
    flash=clock;
    rings.push({t:clock,x,y,id:current});
    if(rings.length>6) rings.shift();
  }
  function steer(x,y){
    pointerTime=clock;
    pointerX=2*x/w-1;pointerY=2*y/h-1;
  }
  function select(index,step){
    outgoing=current;current=index;direction=step;
    change=paused||reduced.matches?1:0;
    request();
  }
  function freeze(value){
    paused=value;
    if(paused){change=1; rings=[];flash=-10;}
    request();
  }
  addEventListener('resize',resize);
  resize();
  return {pulse,steer,select,freeze,get paused(){return paused;}};
})();
