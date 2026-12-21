// Render the translucent anatomy as light accumulated on a virtual camera.
// Run with 'node tools/plates.mjs' to rebuild the local plates. No npm packages.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const { sin, cos, PI, sqrt, floor, exp, abs, pow, max, min } = Math;
const tau = 2*PI;
let seed = 2026;
function rand(){ seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }
const jitter = () => rand()+rand()+rand()-1.5;
const sq = x => x*x;
const gauss = x => exp(-x*x);
const mix = (a,b,u) => a.map((v,i)=>v*(1-u)+b[i]*u);

function word(x) { const b=Buffer.alloc(4); b.writeUInt32BE(x); return b; }
function chunk(type,...data){
  const b=Buffer.concat([Buffer.from(type),...data]);
  return Buffer.concat([word(b.length-4), b,word(crc32(b))]);
}
function png(name,w,h,data){
  writeFileSync('art/'+name+'.png',Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',word(w),word(h),Buffer.from([8,2,0,0,0])),
    chunk('IDAT',deflateSync(data)),chunk('IEND')
  ]));
}

const scale = 600;
let w,h,y0,light;
function camera(width,height,top){
  w=width; h=height; y0=top;
  light=new Float32Array(w*h*3);
}
function splat(i,f,c){
  light[i]+=f*c[0];light[i+1]+=f*c[1];light[i+2]+=f*c[2];
}
function dot(x,y,f,c){
  x=x*scale+w/2; y=y*scale+y0;
  if(x<0||x>=w-1||y<0||y>=h-1) return;
  const i=(floor(y)*w+floor(x))*3;
  x-=floor(x); y-=floor(y);
  splat(i,f*(1-x)*(1-y),c); splat(i+3,f*x*(1-y),c);
  splat(i+w*3,f*(1-x)*y,c); splat(i+w*3+3,f*x*y,c);
}
function glow(x,y,p,c,size,n){
  for(let i=0;i<n;i++) dot(x+jitter()*size,y+jitter()*size,p/n,c);
}
function blur(a,b,r,dx,dy,width,height){
  for(let l=0;l<height;l++) for(let k=0;k<3;k++){
    const o=l*dy+k;
    let sum=0;
    for(let i=0;i<r;i++) sum+=a[o+i*dx];
    for(let i=0;i<width;i++){
      if(i+r<width)sum+=a[o+(i+r)*dx];
      if(i>r)sum-=a[o+(i-r-1)*dx];
      b[o+i*dx]=sum/(r*2+1);
    }
  }
}
function develop(name,power){
  const tmp=new Float32Array(light.length), soft=light.slice();
  for(const [r,amount] of [[1,.4],[5,.34],[18,.25],[55,.26]]){
    for(let j=0;j<2;j++){
      blur(soft,tmp,r,3,w*3,w,h); blur(tmp,soft,r,w*3,3,h,w);
    }
    for(let i=0;i<light.length;i++) light[i]+=soft[i]*amount;
  }
  let data=Buffer.alloc((w*3+1)*h);
  for(let y=0;y<h;y++){
    let prev=[0,0,0], j=y*(w*3+1);
    data[j++]=1;
    for(let x=0;x<w;x++){
      const i=(y*w+x)*3;
      const edge=min(1,x/65,(w-1-x)/65,y/65,(h-1-y)/65);
      const bright=max(light[i],light[i+1],light[i+2])*power;
      const grain = rand()*.96;
      for(let k=0;k<3;k++){
        let v=light[i+k]*power;
        v+=max(0,bright-1.05)*.16;
        const q=floor(255*(1-exp(-v))*edge+grain);
        data[j++]=q-prev[k]; prev[k]=q;
      }
    }
  }
  png(name,w,h,data);
}
const palettes=[
  // deep, body, rim, ice, tendrils, reflected light
  [[.06,.15,.64],[.028,.51,1],[.055,.96,1],[.55,1,1],[.35,.23,1],[1,.32,.59]],
  [[.49,.041,.115],[1,.21,.035],[1,.51,.078],[1,.87,.46],[1,.23,.18],[1,.60,.28]],
  [[.22,.04,.53],[.55,.12,1],[1,.21,.66],[1,.68,.93],[.26,.26,1],[.98,.39,.45]]
];
function bell(id){
  const [deep,body,rim,ice,blue,pink]=palettes[id];
  camera(1500,1080,720);
  const lobes=[16,16,8][id], height=[.84,1.0,.78][id];
  // Project a fluted canopy at a shallow angle from below.
  function surface(a,t,offset=0) {
    const u=t*1.67, f=sin(u), z=sin(a), g=t**5;
    const l=lobes*a+.44*sin(5*a)+.2*sin(t*10+3*a);
    const r=f*(1+offset+.018*cos(4*a+1)*f+.009*sin(7*a)*f
      +(.013+.012*id)*cos(l)*t*t+.005*sin(l*2)*g+.003*sin(l*6)*g);
    const hem=g*(.032*cos(l)+.008*sin(3*l)+.008*cos(41*a)+.036*sin(a*3+.5)+.022*cos(5*a));
    return [cos(a)*r, -height*(cos(u)+.099)*.91-z*r*.255+hem-offset*.55];
  }
  function paint(a,t,f,c,spread=0,off=0){
    const [x,y]=surface(a,t,off);
    dot(x+jitter()*spread,y+jitter()*spread,f,c);
  }
  for(let i=0;i<5200000;i++){
    const a=rand()*tau, t=sqrt(rand()), front=sin(a), f=sin(t*1.67);
    const side=cos(a)*f;
    const shine=gauss((cos(t*1.67)-.26*front*f)*9);
    const lobe=cos(lobes*a+sin(5*a)*.44+sin(t*10+3*a)*.2);
    const line=sin(a*48+sin(t*9+a*4)*.16);
    let value=.016+.028*shine+.035*gauss((t-.94)*17)+.012*sq(lobe)+.012*cos(a*8+t*6);
    value*=.55+.45*sq(sin(a*2+t*2))+.17*sin(a*21+t*4)+.08*sin(a*116);
    value*=.55+.8*gauss((side+.52)*3)+.75*gauss((side-.81)*5);
    if(id===1) value*=.28+1.4*sq(max(0,lobe))+.23*sin(a*32);
    if(id===2) value*=.45+1.7*sq(max(0,cos(8*a)));
    const cold = .48-.53*side+.36*shine+.12*sin(8*t+3*a);
    const c=rand()<cold?rim:(rand()<t**4?blue:body);
    paint(a,t,value*1.25,c,.0007);
    if(i%3===0) paint(a,t,value*.9,deep,.009,-.06);
    if(i%13===0) paint(a,t,value*1.6,ice,.0015);
    if(i%10===0&&t>.72) paint(a,t,.018,body,.002,-.015+.014*line);
  }
  // Radial canals and tiny beads of light embedded in the membrane.
  const count=[96,48,64][id];
  for(let k=0;k<count;k++){
    const a0=tau*k/count, amp=.28+rand()**2*1.7;
    const start=.11+rand()*.21;
    const c=rand()<.20 ? blue : rand()<.45 ? ice:rim;
    const freq=rand()*7;
    for(let j=0;j<3200;j++){
      const t=start+(1-start)*rand(), a=a0+.004*sin(t*9+4*a0)+.002*sin(18*t+freq);
      const p=amp*(.45+.38*sin(t*11+freq)+.18*rand())*t**1.35;
      paint(a,t,p*.103,c,.0018,-.009);
      paint(a+.009,t,p*.036,c,.0005,-.01);
      paint(a,t,p*.066,body,.008,-.009);
      if(j%39===0) {
        const [x,y]=surface(a,t,-.009);
        glow(x,y,p*3.2,ice,.0025,18);
      }
    }
  }
  for(let i=0;i<5800;i++){
    const t=sqrt(rand()), a=rand()*tau;
    const [x,y]=surface(a,t,-.04*rand());
    glow(x,y,.1+rand()**5*5,rand()<.56?rim:ice,.001+rand()**4*.006,24);
  }
  for(let j=0;j<34;j++){
    const t=1-rand()**2*.205, off=-rand()*.022;
    for(let k=0;k<13500;k++){
      const a= k/13500*tau;
      const s=t+.006*sin(a*16+j*.3)+.005*sin(a*44)+.004*sin(61*a+j);
      paint(a,s,(.018+.118*t**28)*(.7+.32*sin(a*13+j)+.15*sin(a*95)), j%4===0?ice:rim,.001,off);
    }
  }
  // Frilled inner margin, a second wavy edge, and luminous organs.
  for(let j=0;j<520000;j++){
    const a=rand()*tau, u=rand(), t=1-.127*u+.028*sin(16*a)*u;
    const v=.5+.25*sin(a*60+4*u)+.17*cos(a*113+u*3);
    const off= -.026-u*(.08+.04*sin(a*16)+.048*sin(a*50+u*3)+.02*sin(a*85));
    paint(a,t,(1-u)*.24*v,rand()<.2?pink:blue,.0018,off);
  }
  for(let j=0;j<192;j++){
    const a=tau*j/192, [x,y]=surface(a,1);
    const p=rand()**2;
    glow(x,y,8+32*p,ice,.005,130);
    glow(x,y,10+60*p,rim,.022,280);
  }
  develop('bell'+id,1);
}
function arms(id){
  const [deep,body,rim,ice,blue,pink]=palettes[id];
  camera(1500,1920,396);
  // Folded ribbons: varying depth, torsion, then successively finer ruffles
  // concentrated at the free edge. Projecting the folds produces caustics.
  const count=[6,5,10][id];
  for(let k=0;k<count;k++){
    const a=k*2.399+.6, len=[1.55,2.6,1.9][id]*(.47+rand()*.65);
    const width=(.11+.105*rand())*(id===2?1.16:1);
    const twist=4+rand()*6, phase=rand()*tau;
    const center=cos(a)*(.25+rand()*.19);
    const c=k%3===1?pink:blue;
    for(let j=0;j<4600;j++){
      const t=j/4600;
      const y=-.38+len*t;
      const u=twist*t+a+.8*sin(11*t+phase);
      const cx=center*(.54+.6*sin(3*t)+t*.3)+(.045+.094*t)*sin(u)+.065*sin(y*6+.5)+.13*y*y;
      const size=width*pow(1-t,.62)*(.91+.18*cos(12*t+a));
      const brightness=(.65+.3*sin(16*t+a)+.08*cos(55*t+a))*(1-t**4);
      for(let i=0;i<116;i++){
        const v=rand()*2-1, s=abs(v);
        const theta=u+v*.8+.54*sin(30*t+phase);
        const ruffle=sin(t*41+phase+v*4)+.38*sin(108*t+v*3+a)+.15*sin(260*t+a+v*5)+.052*sin(t*567+v*6);
        const x=cx+size*(v*cos(theta)+s*s*ruffle*.63);
        const py=y+size*(v*.33*sin(theta)+s*s*(.39*cos(41*t+phase+v*4)+.16*cos(108*t+v*3+a)+.072*cos(260*t+a+v*5)+.023*sin(t*567+v*6)));
        const hue=i%5===0?ice:(v<-.27+jitter()*.52?body:c);
        const p=.041*brightness*(.62+1.6*s**6)*len;
        dot(x+jitter()*.002,py+jitter()*.002,p,hue);
        if(i%9===0) dot(x+jitter()*.022,py+jitter()*.022,p*4,c);
        if(s>.965)dot(x,py,p*1.7,ice);
      }
    }
  }
  develop('arms'+id,id===2?.76:1);
}
for(const id of (process.argv.length===2?[0,1,2]:process.argv.slice(2).map(Number))){
  bell(id);arms(id);
}
