import * as T from 'three';
import {box,mesh,cy,mat,merge,group,pad,cable,black,alu,rim} from './machinery.js';
import {ease} from './process.js';
const glass=0x132638,trim=0x15293e,silver=0xcedae7;
const PI=Math.PI;
// Longitudinal sections of a compact, unbranded five-door vehicle. X is the conveyor axis.
function skin(parent,rows,c,closed=true){
 const v=[],uv=[],idx=[];
 const profile=rows.map(([x,low,edge,high,w,a,b])=>[[x,low,-w*.924],[x,edge,-w],[x,high-.039,-a],[x,high,-b],[x,high,b],[x,high-.039,a],[x,edge,w],[x,low,w*.924]]);
 for(const ring of profile)for(const p of ring){v.push(...p);uv.push(0,0)}
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<8;j++){
  if(j===7&&!closed)continue;
  const a=i*8+j,b=i*8+(j+1)%8;
  idx.push(a,a+8,b,b,a+8,b+8);
 }
 if(closed)for(let j=1;j<7;j++){
  const a=8*(rows.length-1);idx.push(0,j,j+1,a,a+j+1,a+j);
 }
 const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 const m=mesh(parent,geo,c);m.material.side=T.DoubleSide;return m;
}
function prototype(){
 const root=new T.Group(),shell=group(root),cab=group(root),wheels=group(root),carrier=group(root);
 const paint=mat(0xaad5fe);
 skin(shell,[
 [-2.19,.38,.67,.86,.756,.75,.56],[-2.12,.28,.77,.96,.868,.83,.68],[-1.76,.26,.82,1.03,.905,.859,.68],
 [-1.34,.26,.84,1.04,.927,.872,.69],[-.51,.25,.8,.993,.91,.856,.64],[.73,.25,.795,.936,.914,.853,.68],
 [1.31,.26,.785,.927,.927,.852,.67],[1.95,.285,.729,.826,.864,.795,.53],[2.17,.36,.668,.734,.762,.72,.50]
 ],paint);
 // The exposed pillars stay visible until interior fitting; glazing and accents are added later.
 skin(cab,[[-1.91,.86,1.01,1.065,.787,.762,.65],[-1.38,.94,1.16,1.441,.835,.719,.543],[-.85,.94,1.23,1.524,.848,.733,.53],[.16,.89,1.19,1.49,.847,.731,.52],[1.114,.865,.916,.96,.813,.787,.61]],glass);
 skin(shell,[[-1.55,1.394,1.409,1.485,.704,.684,.524],[-.84,1.47,1.49,1.559,.73,.693,.51],[.125,1.439,1.475,1.532,.726,.695,.481],[.265,1.403,1.43,1.48,.697,.655,.485]],paint);
 box(shell,trim,0,.235,0,3.98,.092,1.54,.03);
 box(shell,black,2.156,.496,0,.06,.191,1.17,.04);
 box(shell,alu,2.191,.526,0,.015,.091,.345,.005);
 box(shell,trim,-2.17,.5,0,.089,.167,1.48,.03);
 box(shell,0xe53c39,-2.198,.746,0,.02,.06,1.442,.014);
 for(const s of [-1,1]){
  cable(shell,[[-1.97,.976,.744*s],[-1.49,1.431,.701*s],[-.9,1.50,.717*s],[.187,1.45,.703*s],[1.106,.91,.808*s]],.049,paint);
  cable(shell,[[-.52,.935,.861*s],[-.525,1.205,.798*s],[-.55,1.512,.688*s]],.04,trim);
  cable(shell,[[-1.78,.977,.856*s],[-.5,.944,.877*s],[.95,.896,.874*s]],.014,alu);
  for(const x of [-1.04,.09])box(shell,silver,x,.824,.91*s,.176,.034,.029,.009);
  box(shell,trim,.66,1.008,.928*s,.194,.106,.187,.045);
  box(shell,0xe5fcff,2.11,.68,.565*s,.113,.061,.391,.026).rotation.y=s*.3;
  box(shell,0xf63f29,-2.158,.78,.65*s,.105,.09,.28,.034);
  box(shell,trim,0,.317,.867*s,2.17,.083,.071,.009);
  for(const x of [-1.406,1.361]){
   cy(shell,0x192532,x,.365,s*.9,.379,.062,'z',.379,32);
   cy(wheels,0x0f1a28,x,.352,s*.88,.35,.225,'z',.35,36);
   cy(wheels,alu,x,.352,s*.997,.251,.022,'z',.251,32);
   cy(wheels,trim,x,.352,s*1.011,.218,.02,'z',.218,32);
   for(let j=0;j<6;j++){
    const a=j*PI/3;
    box(wheels,silver,x+.119*Math.cos(a),.352+.119*Math.sin(a),1.026*s,.225,.048,.014,.005).rotation.z=a+.139;
   }
   cy(wheels,rim,x,.352,s*1.039,.057,.021,'z');
  }
  box(carrier,0x51647a,0,-.072,.676*s,4.66,.146,.148,.023);
  for(const x of [-.91,.91]){
   box(carrier,0xf4aa21,x,.101,.66*s,.25,.217,.18,.024);
   box(carrier,0x354358,x,.006,0,.225,.065,1.67);
  }
 }
 for(const row of [shell,cab,wheels,carrier])merge(row);
 return root;
}
export function carPool(scene){
 const proto=prototype();
 const pool=Array.from({length:16},()=>{
  const body=proto.clone(),[shell,cab,wheels]=body.children;
  const paint=mat(0xaad5fe).clone();paint.metalness=.28;paint.roughness=.31;
  shell.traverse(o=>{if(o.material===mat(0xaad5fe))o.material=paint});
  const rig=group(scene);rig.add(body);pad(rig,0,0,6.4,2.7);body.position.y=.404;
  return {rig,paint,cab,wheels,body};
 });
 const base=new T.Color(0xb3c2cf),primed=new T.Color(0xe3edf4),blue=new T.Color(0x1165d0);
 return {all:pool,draw(o,point,y){
   const {index:i,p,x}=point;
   o.rig.position.set(x,y,0);
   o.paint.color.copy(base).lerp(primed,i<5?0:i===5?ease(p/22):1).lerp(blue,i<6?0:i===6?ease((p-2)/26):1);
   o.cab.visible=i>10||i===10&&p>6;
   o.cab.position.y=i===10?.65*(1-ease((p-6)/18)):0;
   o.wheels.visible=i>=11;o.wheels.position.y=i===11?-.366*(1-ease((p-2)/21)):0;
 }};
}
