import * as T from 'three';
import {batchRigidParts} from './batch.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const PI=Math.PI,TAU=PI*2,clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t));
const ease=(x,a,b)=>smooth((x-a)/(b-a));
export const CYCLE=10;
const dark=0x233346,rim=0x526779,black=0x122235,alu=0xb4c5d4,bright=0xf4f7fc,orange=0xff9417,ochre=0xe76909,yellow=0xf9ba37,blue=0x1666ec;
const mats=new Map();
function mat(c){
 if(c?.isMaterial)return c;
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:c===alu?.34:.5,metalness:c===alu?.48:.13}));
 return mats.get(c);
}
const lit=c=>new T.MeshBasicMaterial({color:c});
function at(g,obj,x=0,y=0,z=0){g.add(obj);obj.position.set(x,y,z);return obj}
const group=(g,...pos)=>at(g,new T.Group(),...pos);
function mesh(g,geo,c,...pos){let o=at(g,new T.Mesh(geo,mat(c)),...pos);o.castShadow=true;o.receiveShadow=true;return o;}
function box(g,c,x,y,z,w,h,d,r=0){
 return mesh(g,r?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.45,h*.45,d*.45)):new T.BoxGeometry(w,h,d),c,x,y,z);
}
function cy(g,c,x,y,z,r,h,axis='y',r2=r,segments=24){
 const o=mesh(g,new T.CylinderGeometry(r,r2,h,segments),c,x,y,z);
 if(axis==='z')o.rotation.x=PI/2;if(axis==='x')o.rotation.z=PI/2;return o;
}
function merge(g){
 batchRigidParts({parts:new Map([[0,g]])},0);
 for(const o of g.children)if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}
 return g;
}
function cable(g,pts,r=.018,c=dark){
 const line=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
 return mesh(g,new T.TubeGeometry(line,24,r,7,false),c,0,0,0);
}
function stamp(g,txt,x,y,z,w,h,side=0,ink='#fafcff',col='transparent'){
 const cv=document.createElement('canvas');cv.width=512;cv.height=128;
 const ctx=cv.getContext('2d');ctx.fillStyle=col;ctx.fillRect(0,0,512,128);ctx.font='bold 94px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;ctx.fillText(txt,256,70,498);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),x,y,z);
 o.rotation.y=side;o.castShadow=false;return o;
}
function spot(){
 const cv=document.createElement('canvas');cv.width=cv.height=128;const ctx=cv.getContext('2d');
 const gr=ctx.createRadialGradient(64,64,1,64,64,64);gr.addColorStop(0,'#0c2349a0');gr.addColorStop(.56,'#16334972');gr.addColorStop(1,'#16334900');ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
}
const shadow=spot();
function pad(g,x,z,w,d){const o=mesh(g,new T.PlaneGeometry(w,d),shadow,x,.012,z);o.rotation.x=-PI/2;o.castShadow=false;o.renderOrder=1;return o;}
function tote(g,x,y,z,c=blue){
 const t=group(g,x,y,z);
 box(t,c,0,.075,0,.375,.15,.295,.016);
 box(t,dark,0,.159,0,.389,.027,.309,.01);
 box(t,alu,0,.178,0,.34,.012,.255,.003);
 for(let s of [-1,1]){
  for(let i=-2;i<=2;i++)box(t,c,.069*i,.071,.15*s,.012,.13,.014);
  box(t,bright,.04,.087,.156*s,.13,.067,.002);
  box(t,dark,-.035,.087,.157*s,.042,.045,.002);
  for(let i=-1;i<=1;i++)cy(t,rim,i*.1,.194,.055*s,.036,.021,'y',.037,12);
 }
 return merge(t);
}
function shuttle(scene,x,color,number){
 const g=group(scene,x,0,0),body=group(g);pad(g,0,0,1.42,1.84);
 box(body,dark,0,.145,0,.75,.18,1.08,.08);
 box(body,color,0,.266,0,.735,.18,1.1,.06);
 box(body,bright,0,.362,0,.7,.09,1.025,.04);
 for(let s of [-1,1]){
  box(body,dark,0,.247,.55*s,.54,.126,.036,.024);
  for(let side of [-1,1])box(body,lit(0xc1f9ff),.17*side,.269,.574*s,.115,.03,.01);
  for(let z of [-.33,.33])cy(body,black,.355*s,.11,z,.117,.08,'x');
  box(body,dark,.36*s,.20,0,.018,.14,.45);
  stamp(body,'AGV '+number,.374*s,.213,0,.34,.078,s*PI/2);
  box(body,alu,.308*s,.446,0,.042,.09,.98);
 }
 for(let z of [-.224,.224]){const unit=tote(body,0,.414,z,color);unit.scale.set(1.4,1.24,1.32);}
 cy(body,black,0,.427,.445,.064,.088);cy(body,lit(0x18fcde),0,.471,.445,.055,.024);
 merge(body);
 return g;
}
function joint(g,r,w,x,y){
 cy(g,ochre,x,y,0,r,w,'z');
 for(const s of [-1,1]){
  cy(g,dark,x,y,s*(w*.5+.008),r*.84,.025,'z');
  cy(g,alu,x,y,s*(w*.5+.027),r*.59,.022,'z');
  cy(g,black,x,y,s*(w*.5+.039),r*.33,.015,'z');
  for(let i=0;i<6;i++)cy(g,black,x+.47*r*Math.cos(i*PI/3),y+.47*r*Math.sin(i*PI/3),s*(w*.5+.04),.008,.007,'z',.008,6)
 }
}
function robot(g){
 const base=group(g,-.51,0,0);pad(base,0,0,1.7,1.32);
 box(base,dark,0,.071,0,.77,.14,.76,.041);
 for(let x of [-.296,.296])for(let z of [-.284,.284])cy(base,alu,x,.15,z,.027,.04,'y',.027,6);
 cy(base,orange,0,.259,0,.244,.216,'y',.311);
 cy(base,black,0,.38,0,.244,.052);
 const turret=group(base,0,.403,0);
 cy(turret,orange,0,.083,0,.234,.166);
 box(turret,orange,-.052,.214,0,.298,.267,.323,.046);
 box(turret,dark,-.18,.248,0,.118,.194,.28,.024);
 const L=.83,M=.79,shoulder=group(turret,0,.319,0);joint(shoulder,.18,.46,0,0);
 box(shoulder,orange,0,L*.51,0,.224,L,.264,.046);
 box(shoulder,ochre,-.093,L*.54,0,.093,.56,.295,.03);
 box(shoulder,dark,.092,L*.51,0,.047,.36,.216,.019);
 cable(shoulder,[[-.03,.08,-.20],[-.18,.22,-.19],[-.18,.675,-.16],[-.06,L,-.18]],.026);
 const elbow=group(shoulder,0,L,0);joint(elbow,.156,.369,0,0);
 box(elbow,orange,0,M*.31,0,.188,M*1.07,.22,.04);
 box(elbow,dark,0,-.151,0,.16,.144,.25,.04);
 box(elbow,orange,0,M*.815,0,.133,.293,.143,.037);
 cable(elbow,[[-.024,-.17,0],[-.20,.05,-.011],[-.16,.38,0],[-.115,.64,0],[-.044,.73,0]],.02);
 joint(elbow,.103,.224,0,M);
 const grip=group(elbow,0,M,0);
 cy(grip,black,0,-.091,0,.083,.11);cy(grip,alu,0,-.16,0,.063,.06);
 box(grip,black,0,-.211,0,.29,.054,.195,.009);
 for(let dx of [-.108,.108])for(let dz of [-.061,.061])cy(grip,orange,dx,-.26,dz,.028,.044,'y',.039);
 [base,turret,shoulder,elbow,grip].forEach(merge);
 // Inverse kinematics, tool stays vertical throughout lift, traverse and descent.
 return (x,y,z)=>{
  const d=Math.hypot(x+.51,z),h=y+.282-.722;
  const q2=-Math.acos(T.MathUtils.clamp((d*d+h*h-L*L-M*M)/(2*L*M),-.999999,.999999));
  const q1=Math.atan2(h,d)-Math.atan2(M*Math.sin(q2),L+M*Math.cos(q2));
  turret.rotation.y=-Math.atan2(z,x+.51);
  shoulder.rotation.z=q1-PI/2;elbow.rotation.z=q2;grip.rotation.z=PI/2-q1-q2;
 };
}
export function buildMachines(scene){
 const factory=group(scene,-10.55,0,-33.38),fixed=group(factory);
 const green=lit(0x1beeb6),warn=lit(0x652b28),display=lit(0x348eff);
 let marks=[];
 for(const s of [-1,1]){
  const z=s*.946;
  pad(fixed,-.45,z,2.84,.88);
  for(let x of [-1.35,-.45,.4])for(let d of [-.236,.236]){
   box(fixed,alu,x,.353,z+d,.048,.664,.048);box(fixed,dark,x,.047,z+d,.086,.075,.086,.008);
  }
  box(fixed,dark,-.47,.675,z,2.13,.137,.53,.019);
  box(fixed,0x445464,-.47,.748,z,2.03,.022,.492,.005);
  for(let side of [-1,1]){
   box(fixed,alu,-.47,.705,z+side*.281,2.18,.105,.044);
   box(fixed,blue,-.47,.698,z+side*.305,2.18,.038,.006);
   for(let x of [-1.47,.519])cy(fixed,rim,x,.672,z+side*.314,.057,.028,'z');
  }
  const moving=group(factory,0,0,z);
  for(let i=0;i<14;i++)box(moving,0x8395a2,-1.37+.132*i,.761,0,.014,.004,.445);
  marks.push(merge(moving));
  box(fixed,0x2c405b,-1.728,.967,z,.023,.414,.544);
  box(fixed,rim,-1.56,1.127,z,.308,.175,.603);
  box(fixed,dark,-1.56,.664,z,.311,.181,.55);
  box(fixed,rim,-1.56,.40,z,.231,.58,.5);
  for(let side of [-1,1])box(fixed,bright,-1.445,.984,z+side*.292,.69,.48,.072,.014);
  box(fixed,bright,-1.445,1.235,z,.700,.086,.665,.014);
  box(fixed,blue,-1.086,1.205,z,.014,.09,.66);
  box(fixed,green,-1.076,1.205,z,.012,.027,.311);
  box(fixed,dark,.56,.83,z,.055,.13,.09,.01);
 }
 // Perimeter marks follow the surveyed gap between rows.
 for(const s of [-1,1]){
  box(fixed,yellow,-.47,.014,1.46*s,2.46,.007,.045);
  box(fixed,yellow,.76,.014,s*.733,.045,.007,1.469);
  for(const row of [2.425,-6.05]){
   box(fixed,0xf1c05a,row+.64*s,.012,.25,.034,.01,19.6);
  }
 }
 for(let n=-7;n<=7;n++)for(let x of [2.425,-6.05]){
  for(let s of [-1,1])box(fixed,0xffffff,x+s*.097,.014,n*1.276,.058,.008,.291).rotation.y=s*(x>0?-1:1)*.78;
 }
 box(fixed,alu,-1.38,.511,0,.382,1.02,.536,.027);
 box(fixed,dark,-1.18,.736,0,.034,.256,.404,.012);
 box(fixed,display,-1.159,.736,0,.01,.207,.324);
 cy(fixed,rim,-1.38,1.26,0,.024,.5);
 for(const [y,col] of [[1.53,green],[1.64,0xffb857],[1.75,warn]]){
  cy(fixed,col,-1.38,y,0,.06,.091);cy(fixed,black,-1.38,y+.056,0,.064,.015);
 }
 merge(fixed);
 const pose=robot(factory);
 const part=tote(factory,0,.766,0);
 const agv=shuttle(factory,2.425,0x1860d4,'01'),other=shuttle(factory,-6.05,0xf79621,'02');
 const track=group(agv,0,.51,0),tip=group(factory,-.51,1.86,0);
 const machine=group(factory,4.24,1.82,-1.12);
 const lane=(a,t)=>{const v=t%24;a.position.z=7.65-14.32*ease(v,.3,10.5)+14.32*ease(v,12.3,22.5)};
 function update(clock,stalled){
  const t=clock%CYCLE,spin=ease(t,3.67,6.22);
  const pick=-1.532+1.714*ease(t,-.07,1.93),drop=.182-1.714*ease(t,7.48,9.94);
  const angle=Math.atan2(.946,.692)*(1-2*spin),r=Math.hypot(.946,.692);
  const x=-.51+r*Math.cos(angle),z=r*Math.sin(angle);
  const lift=.429*(1-ease(t,1.78,2.57)+ease(t,2.75,3.66)-ease(t,6.22,7.11)+ease(t,7.4,8.35));
  const carried=t>=2.57&&t<=7.4;
  part.position.set(carried?x:t<2.57?pick:drop,.766+(carried?lift:0),carried?z:t<2.57?.946:-.946);
  
  pose(x,.766+.205+lift,z);
  marks[0].position.x=(pick+1.532)%.132;
  marks[1].position.x=(drop-.182)%.132;
  lane(agv,clock+4.63);lane(other,clock+16.1);
  display.color.setHex(stalled?0xff351e:0x348eff);green.color.setHex(stalled?0x396568:0x0afca6);warn.color.setHex(stalled?0xff2421:0x70292c);
 }
 update(0,false);
 return {factory,tip,machine,track,update};
}

// Shared geometry is used by the three-floor demonstrator too.
export {box,mesh,cy,lit,mat,merge,stamp,group,robot,shuttle,pad,cable,dark,rim,black,alu,bright,orange,ochre,yellow,blue};
