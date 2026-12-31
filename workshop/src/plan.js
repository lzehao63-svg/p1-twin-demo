import {steps,position} from './process.js';
import {lanes} from './equipment.js';
const c=document.getElementById('plan'),ctx=c.getContext('2d'),imgs={};
let zoom=1,dx=0,dy=0,points=[],drag,prev;
const clamp=(a,b,d)=>Math.max(b,Math.min(d,a));
export function plan(pick,refresh,notify){
 c.onpointerdown=e=>{drag=[e.clientX,e.clientY,dx,dy];c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(!drag)return;dx=drag[2]+e.clientX-drag[0];dy=drag[3]+e.clientY-drag[1];refresh()};
 c.onpointerup=e=>{if(!drag)return;if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){let p=points.find(([x,y])=>Math.hypot(x-e.offsetX,y-e.offsetY)<20);if(p)pick(p[2])}drag=null};
 c.onpointercancel=()=>drag=null;
 c.addEventListener('wheel',e=>{e.preventDefault();adjust(e.deltaY<0?1.22:.82,e.offsetX-c.clientWidth/2,e.offsetY-c.clientHeight/2)},{passive:false});
 function adjust(k,x=0,y=0){const v=clamp(k*zoom,.7,11);dx=x+(dx-x)*v/zoom;dy=y+(dy-y)*v/zoom;zoom=v;refresh()}
 function home(){zoom=1;dx=dy=0;refresh()}
 function draw(sim,level,selected,track,assets,mark){
  let d=imgs[level];
  if(!d){
   d=imgs[level]=new Image();d.onload=refresh;d.onerror=()=>notify('底图未加载，保留工艺线路');
   const uri='../app/p1-three-floors-plan/assets/'+level+'f/a170-full.webp';d.src=window.p1Offline?window.p1Offline(uri):uri;
  }
  if(prev!==level){home();prev=level}
  const w=c.clientWidth,h=c.clientHeight,k=Math.min(2,devicePixelRatio||1);
  if(w<=0||h<=0)return;
  if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}
  const size=Math.min(w/(w>800?228:207),h/222)*zoom;
  dx=clamp(dx,-size*100,size*100);dy=clamp(dy,-size*100,size*100);
  const x0=w*.5+dx+(w>810?62:0),y0=h*.5+dy+(w<610?9:0);
  const pt=(x,z)=>[x0+size*x,y0+size*.984808*z];
  ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
  const ppm=12.5290764652,u=ppm*147.18+179.9192,v=12.33873*284.319-2.17565*[0,8.88,16.75,23.98][level]-[0,1946.954,1929.831,1914.101][level];
  if(d.naturalWidth)ctx.drawImage(d,x0-u*size/ppm,y0-v*size/ppm,4096*size/ppm,3072*size/ppm);
  const circle=(x,y,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
  const route=(a,b,color,width)=>{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()};
  if(mark){
   points=[];
   const [x,y]=pt(mark.x,mark.z),color=mark.id?'#ca3d2e':'#175dc9',label=mark.id?mark.id+' · '+mark.name:mark.name;
   circle(x,y,11,'white');circle(x,y,7,color);ctx.fillStyle=color;
   ctx.font='600 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   const size=ctx.measureText(label).width+20,px=clamp(x,size/2+6,w-size/2-6),py=y<h*.37?y+33:y-33;
   ctx.beginPath();ctx.roundRect(px-size/2,py-14,size,28,7);ctx.fill();ctx.fillStyle='white';ctx.fillText(label,px,py);
   return
  }
  for(const [j,[x,z,a,b]] of lanes[level].entries()){
   route(pt(x,-z),pt(a,-b),'#2c76c08c',2);
   const car=assets[j];if(car)circle(...pt(car.car.position.x,car.car.position.z),4.2,j%2?'#f39900':'#1471c9');
  }
  const items=steps.filter(s=>s.floor===level);
  route(pt(level===1?-62:-60,0),pt(level===3?72:52,0),'#1761df',5);
  points=[];
  for(const [j,s] of items.entries()){
   const [x,y]=pt(s.x,0),tx=x,ty=y+(j%2===0?-1:1)*(w>540?37:32);
   const color=sim.alarm?.index===s.index?'#c52b27':selected===s.index?'#115cd8':'#324965';
   route([x,y],[tx,ty],color,1);points.push([tx,ty,s.index],[x,y,s.index]);
   ctx.font='600 12px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
   const width=ctx.measureText(s.label).width+15;
   ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(tx-width/2,ty-12,width,24,6);ctx.fill();
   ctx.fillStyle='white';ctx.fillText(s.label,tx,ty+.5);
  }
  for(const car of sim.running){
   const p=position(car);if(Math.round(p.level)!==level)continue;
   const [x,y]=pt(p.x,0);
   circle(x,y,8.4,'white');circle(x,y,6.1,sim.alarm?.id===car.id?'#df3026':car.id===track?'#ed9f15':'#08b398')
  }
 }
 return {draw,adjust,home};
}
