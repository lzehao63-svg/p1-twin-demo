import * as T from 'three';
import {box,cy,lit,mat,mesh,merge,stamp,group,robot,shuttle,pad,cable,dark,rim,black,alu,bright,orange,ochre,yellow,blue,buildMachines} from './machinery.js';
import {steps,position,phase,ease,ratio} from './process.js';
import {carPool} from './car.js';
const pi=Math.PI,green=0x16efb5,off=0x40526a,red=0xf83829,gold=0xffad22;
const sides=[-1,1],glow=lit(0xccfcff);
function rail(root,a,b){
 const frame=group(root),mid=(a+b)/2,len=b-a;
 box(frame,0x677b90,mid,.061,0,len,.116,2.21);
 for(let s of sides){
  box(frame,0x243447,mid,.141,.769*s,len,.16,.186);
  box(frame,0xccd6e0,mid,.233,.765*s,len,.047,.168);
  box(frame,yellow,mid,.025,1.193*s,len,.017,.067);
  box(frame,0x2b5ead,mid,.135,1.09*s,len,.035,.043);
 }
 for(let x=a+.21;x<b;x+=.62)cy(frame,alu,x,.152,0,.051,1.54,'z',.051,8);
 for(let x=a+.37;x<b;x+=2.7)for(let s of sides)
  box(frame,bright,x,.136,.13*s,.075,.015,.376).rotation.y=s*(root.userData.number===2?-1:1)*.91;
 return merge(frame);
}
function station(root,s){
 const g=group(root,s.x,0,0),fixed=group(g),motion=[],i=s.index;
 const led=lit(green);
 const metal=0x909ea9;
 const isScan=[0,3,8,14].includes(i);
 for(let side of sides){
  box(fixed,0x515f73,0,.04,1.482*side,5.52,.074,.718,.02);
  box(fixed,0xfdb831,0,.086,1.797*side,5.48,.015,.041);
  for(const x of [-2.555,2.555]){
   box(fixed,dark,x,.353,1.548*side,.175,.55,.201,.022);
   box(fixed,alu,x,.804,1.548*side,.081,.44,.08);
   box(fixed,led,x,1.047,1.548*side,.106,.14,.104,.006);
  }
  // Direction markers and ID on the station base
  box(fixed,blue,0,.234,1.805*side,1.41,.36,.069,.016);
  stamp(fixed,s.id,0,.236,1.842*side,1.08,.235,side>0?0:pi);
 }
 // In-line fixture and counter-moving clamps.
 if(i===1||i===2||i===12){
  for(let side of sides)for(let sign of sides){
   let x=sign*(i===12?1.38:1.06);
   const post=group(g,x,0,side*1.547);
   box(fixed,metal,x,.294,1.547*side,.449,.415,.567,.03);
   box(post,i===12?blue:orange,0,.629,0,.271,.47,.262,.04);
   cy(post,dark,0,.79,-side*.148,.106,.363,'z');cy(post,alu,0,.79,-side*.338,.076,.17,'z');
   const bit=cy(post,black,0,.79,-side*.438,.055,.104,'z',.054,8);
   merge(post);
   motion.push((p,on,fault)=>{const k=on?(ease(p/6)-(fault?0:ease((p-26)/7))):0;post.position.z=side*(1.674-k*.18);post.position.y=i===12?0:.245*k;if(bit.parent)bit.rotation.z=p;});
  }
 }
 // Adaptive reach around the body, opposite tool orientations on each side.
 if(i===2||i===6||i===10||i===13){
  for(const side of sides){
   const arm=group(g,side*.62,.12,side*1.301);arm.rotation.y=side*pi/2;
   arm.scale.setScalar(1.18);const solve=robot(arm);
   const flash=group(g);const light=lit(i===2?0xffd65c:0x9deaff);
   if(i===2){
    mesh(flash,new T.SphereGeometry(.086,10,8),glow);
    for(let j=0;j<15;j++){const ray=box(flash,light,0,0,0,.008,.016,.08+j%4*.039);ray.rotation.set(j*2.4,j*.92,j);ray.translateZ(.21+(j%6)*.053)}
    merge(flash);
   }else if(i===6){
    const mist=new T.MeshBasicMaterial({color:0x479cff,transparent:true,opacity:.31,depthWrite:false});
    mesh(flash,new T.ConeGeometry(.26,.52,18),mist,0,.202,0);
   }
   motion.push((p,on,err)=>{
    const t=p*.486+side-.2,reach=on?ease(p/5)*(1-ease((p-23)/6)):0;
    let x=.14+.159*reach+.053*Math.sin(t)*reach,z=.094+.398*Math.cos(t*.81)*reach;
    let y=1.178-.121*reach+.115*Math.sin(t*.77)*reach;
    if(i===6){x=.2+.39*reach;y=1.337+.047*Math.sin(t);z=.43*Math.cos(t*.66)}
    if(i===13){x=.165;y=1.37-.345*reach;z=-.244}
    if(i===10){x=.33+.382*reach;y=1.25+.088*reach;z=.12}
    solve(x,y,z);
    flash.visible=on&&!err&&p>3&&p<26&&(i===2&&Math.cos(t*5)>.22||i===6);
    flash.position.set(side*(.62+z*1.18),.12+1.18*y,side*(1.301-1.18*x));flash.rotation.y=p;flash.scale.setScalar(.87+.26*Math.sin(p*17));
   });
  }
 }
 if(isScan||i===5||i===7||i===11||s.lift){
  const moving=group(g),target=isScan?moving:fixed;
  const tint=i===7?orange:i===5?0x07a3c1:i===11?0x344e79:blue;
  const light=lit(i===7?0xff9527:i===5?0x59f4e3:0x3ce5ff);
  if(s.lift){
   for(const side of sides)for(const x of [-2.34,2.34]){
    box(fixed,dark,x,4.16,side*1.45,.18,8.18,.224,.02);
    box(fixed,yellow,x,4.16,side*1.324,.065,8.11,.048);
   }
   for(const side of sides)box(fixed,yellow,0,8.08,side*1.45,4.87,.167,.238);
   box(moving,0x405570,0,.165,0,4.93,.158,2.47);
   for(let side of sides)box(moving,gold,0,.165,side*1.237,4.87,.083,.054);
  }else{
   const portals=isScan?[0]:i===11?[-.96,.96]:[-1.78,-.607,.607,1.78];
   for(const x of portals){
    for(let side of sides){
     box(target,dark,x,1.387,side*1.361,.255,2.584,.228,.024);
     box(target,tint,x,1.5,side*1.36,.281,1.689,.242,.019);
     box(target,light,x,1.45,side*1.227,.087,1.916,.042);
    }
    box(target,bright,x,2.641,0,.34,.298,2.993,.038);
    box(target,tint,x,2.745,0,.37,.049,2.81);
    box(target,light,x,2.479,0,.155,.06,2.507);
   }
   const plane=new T.MeshBasicMaterial({color:i===7?0xff9e28:i===5?0x68fff1:0x14d4ff,transparent:true,opacity:.2,depthWrite:false});
   box(moving,plane,0,1.347,0,.022,2.227,2.435);
   if(i===11){box(moving,blue,0,.083,0,3.636,.104,1.944);box(moving,metal,0,.169,0,3.367,.068,1.768)}
   motion.push((p,on,err)=>{
    moving.visible=on||isScan;
    if(i===11){moving.position.y=on?.198*(ease(p/18)-ease((p-24)/8)):0;plane.opacity=0}
    else moving.position.x=on?2.23*Math.cos(Math.min(p,31)*pi/15.5):-2.23;
    light.color.setHex(err?red:on?(i===7?0xff9825:i===5?0x59f4e3:0x3ce5ff):off);
   });
  }
  merge(moving);
  if(s.lift)motion.push((p,on,fault,dy)=>{moving.position.y=on?dy*(1-ease((p-46)/12)):0});
 }
 merge(fixed);
 return {g,led,tick(p,on,err,held,dy){
  led.color.setHex(err?red:held?gold:on?green:off);
  for(const cb of motion)cb(p,on,err,dy)
 }};
}
// Clear lanes chosen by testing swept bounding boxes against the three P1 floors.
export const lanes=[[],
 [[-63,54,58,54],[-62,-52,47,-52],[-7.5,11,-7.5,42],[40,-44,40,-12],[24,63,24,88],[-50.5,-92,-50.5,-64]],
 [[-50,48.5,81,48.5],[-37,-47.5,80,-47.5],[-52,7,-52,42],[45,-43,45,-12],[68,56,68,88],[-31.5,-92,-31.5,-56]],
 [[-45,48.5,90,48.5],[-46,-47.5,86,-47.5],[-32.5,6,-32.5,43],[40,-42,40,-12],[65.5,-43,65.5,-11],[-23.5,-87,-23.5,-58]]
];
export function logistics(scene,roots){
 const line=group(scene),stacks=group(scene),cars=carPool(line),conns=[],decks=[],zones=[],signals=[],ticks=[],moving=[];
 const old=buildMachines(roots[3]);
 const wash=lit(0x2378f5);
 for(let i=1;i<=3;i++){
  const floor=decks[i]=group(line);floor.userData.number=i;
  const icon=group(stacks);signals.push(icon);
  const ends=i===1?[-63,52]:i===2?[-60,52]:[-60,74];
  rail(floor,...ends);
  const m=(ends[0]+ends[1])*.5;
  box(icon,wash,m,5.5,0,ends[1]-ends[0],.85,2.8);
  for(let j=0;j<6;j++){
   const b=lanes[i][j],dx=b[2]-b[0],dz=b[3]-b[1],length=Math.hypot(dx,dz);
   let car=shuttle(floor,0,j%2?0xf9ab27:0x0c68d8,String(10*i+j));
   car.rotation.y=dx?pi/2:0;
   const plate=group(floor,(b[0]+b[2])/2,0,-(b[1]+b[3])/2);
   plate.rotation.y=car.rotation.y;
   for(const s of sides)box(plate,0xe4b039,.564*s,.024,0,.027,.014,length+.78);
   merge(plate);
   const trail=new T.MeshBasicMaterial({color:0x4496d0,transparent:true,opacity:.57,depthWrite:false});
   box(icon,trail,plate.position.x,3.6,plate.position.z,dx||.68,.17,dz||.68);
   const dot=box(icon,lit(j%2?0xf7a917:0x0076d1),0,4.03,0,2.14,1.37,2.14);
   let routeTime=(i*137+j*451)%173;
   moving.push({car,dot,level:i,b,update(dt,run){if(run)routeTime+=dt*.26;
    const p=.5-.5*Math.cos(routeTime*1.67/length);
    car.position.set(b[0]+dx*p,0,-b[1]-dz*p);dot.position.set(car.position.x,4.11,car.position.z);
   }});
  }
 }
 for(const s of steps){
  zones.push(station(decks[s.floor],s));
  const led=lit(green),icon=group(signals[s.floor-1],s.x,6.3,0);
  cy(icon,0xf4fcff,0,0,0,3.31,.43);cy(icon,led,0,.481,0,2.69,.63);
  ticks.push(led);
  if(s.lift){
   const link=group(stacks,s.x,0,0);
   const line=cy(link,wash,0,.5,0,.852,1);
   conns.push({link,s});
  }
 }
 const tags=Array.from({length:16},()=>box(stacks,lit(0xfafdff),0,0,0,3.28,1.76,1.78));
 const beacon=mesh(stacks,new T.TorusGeometry(5.1,1.24,7,32),lit(0xffb42e));beacon.rotation.x=pi/2;
 const orbit=group(line);
 const guide=lit(0x3ba1fa);
 for(let a of sides)for(let b of sides){
  box(orbit,guide,a*2.55,.111,b*1.145,.342,.035,.033);
  box(orbit,guide,a*2.7,.111,b*1.004,.035,.035,.31);
 }
 merge(orbit);
 let last,oldTime=0;
 function update(sim,y,level,stack,wide,selected,cam,range,show=true){
  const dt=last===undefined?0:Math.max(0,sim.now-last);last=sim.now;
  const halted=i=>sim.alarm&&sim.alarm.index>=i;
  line.visible=!wide&&show;stacks.visible=wide&&show;
  for(let i=1;i<=3;i++){
   const ok=stack||level===i;signals[i-1].position.y=decks[i].position.y=y[i];
   signals[i-1].visible=ok;decks[i].visible=level===i;
  }
  old.factory.visible=level===3&&!wide&&show&&Math.hypot(cam.x+10.55,cam.z+33.38)<Math.max(range,21);
  if(!halted(10))oldTime+=dt*.12;
  if(old.factory.visible)old.update(oldTime,halted(10));
  for(const m of moving){
   const visible=level===m.level&&!wide;
   m.update(dt,!halted((m.level-1)*5)&&sim.slots[m.level*5-2]!=null);
   m.car.visible=visible&&Math.hypot(m.car.position.x-cam.x,m.car.position.z-cam.z)<range+16;
  }
  for(const {s,link} of conns){link.visible=stack;link.position.y=y[s.floor]+5.54;link.scale.y=y[s.floor+1]-y[s.floor]}
  for(const s of steps){
   const i=s.index,c=sim.slots[i],z=zones[i],err=sim.alarm?.index===i;
   ticks[i].color.setHex(err?red:halted(i)?gold:c?0x03bd99:0x97adbb);
   z.g.visible=s.floor===level&&Math.hypot(s.x-cam.x,cam.z)<range+9;
   if(z.g.visible&&!wide)z.tick(c?phase(c):0,!!c,err,halted(i),c&&s.lift?position(c).rise*(y[s.floor+1]-y[s.floor]):0);
  }
  orbit.visible=beacon.visible=false;
  for(let j=0;j<cars.all.length;j++){
   const car=sim.running[j],o=cars.all[j],mini=tags[j];o.rig.visible=mini.visible=false;
   if(!car)continue;
   const p=position(car),f=Math.round(p.level),h=y[p.step.floor]+(p.rise?((y[p.step.floor+1]-y[p.step.floor])*p.rise):0);
   if(!stack&&level!==p.step.floor&&!(p.step.lift&&level===p.step.floor+1&&p.rise>.5))continue;
   if(car.id===selected){
    beacon.visible=true;beacon.position.set(p.x,h+7.24,0);orbit.position.set(p.x,h,0);orbit.visible=true;
   }
   if(wide){mini.visible=true;mini.position.set(p.x,h+7.25,0);mini.material.color.setHex(car.id===selected?0xffaa11:0xeef9ff)}
   else if(Math.hypot(p.x-cam.x,cam.z)<range+10){
    o.rig.visible=true;cars.draw(o,p,h);
   }
  }
 }
 return {update,moving,decks,zones,line,stacks};
}
