import {steps} from './process.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {logistics} from './equipment.js';
import {group,box,lit} from './machinery.js';
const metrics=[0,8.82,16.78,23.88];
export const cell=(x,z)=>8*T.MathUtils.clamp(Math.floor((104+x)/26),0,7)+T.MathUtils.clamp(Math.floor((104-z)/26),0,7);
const path=i=>'../app/'+(i===1?'v04/section/assets/':'p1-three-floors/assets/'+i+'f/');
const url=x=>window.p1Offline&&x.endsWith('.bin')?window.p1Offline(x):new URL(x,document.baseURI).href;
export function factory(renderer,render,notify){
 const scene=new T.Scene(),bg=0xe4edf6;
 scene.background=new T.Color(bg);scene.fog=new T.Fog(bg,600,1200);
 scene.add(new T.HemisphereLight(0xffffff,0xb3c5da,1.77));
 const sun=new T.DirectionalLight(0xfffaf0,2.37);sun.position.set(18,30,12);scene.add(sun,sun.target);
 const fill=new T.DirectionalLight(0xe5f2ff,1.46);fill.position.set(-8,4,-14);scene.add(fill);
 const bounce=new T.DirectionalLight(0xfff4e2,.49);bounce.position.set(0,.8,1);scene.add(bounce);
 Object.assign(sun.shadow.camera,{near:.25,far:63,left:-12,right:12,top:12,bottom:-12});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.000128;sun.shadow.normalBias=.008;sun.shadow.radius=2;
 const shadow=renderer.shadowMap;shadow.autoUpdate=false;shadow.type=T.PCFShadowMap;shadow.enabled=true;
 if(window.p1Offline)T.DefaultLoadingManager.setURLModifier(window.p1Offline);
 const codec=new DRACOLoader().setDecoderPath(url('./decoder/')).setWorkerLimit(Math.min(3,Math.max(1,Math.floor((navigator.hardwareConcurrency||6)/2))));
 codec.preload();
 const loader=new GLTFLoader().setDRACOLoader(codec);T.Cache.enabled=true;
 const decks=[null],roots=[null],near=new Map(),mats=new Map(),pending=new Map(),failures=new Set(),paint=new Map();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#95a5b7';ctx.fillRect(0,0,256,256);ctx.strokeStyle='#8395a8';ctx.lineWidth=2;ctx.strokeRect(0,0,256,256);
 ctx.fillStyle='#c3d0df';ctx.fillRect(1,1,254,.6);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(104,108);
 const refresh=()=>{render();shadow.needsUpdate=true};
 for(let i=1;i<=3;i++){
  const g=roots[i]=group(scene),house=group(g);
  const upper=new T.Plane(new T.Vector3(0,-1,0),5.3);
  const uniform={value:new T.Vector4(0,0,0,0)};
  function apply(m){
   m.clippingPlanes=[upper];m.clipShadows=true;
   m.onBeforeCompile=program=>{
    program.uniforms.slice=uniform;
    program.vertexShader='varying vec3 localPoint;\n'+program.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlocalPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
    program.fragmentShader='varying vec3 localPoint;\nuniform vec4 slice;\n'+program.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(slice.w!=0. && localPoint.y>slice.z+.06 && (abs(localPoint.z)<6.1 || localPoint.z*slice.w>0.) && abs(localPoint.x-slice.x)<116.)discard;');
    if(m.map)program.fragmentShader=program.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.82,.87,.92),vec3(.009,.016,.027),.065);');
   };
   m.customProgramCacheKey=()=>m.map?'p1texture':'p1solid';return m;
  }
  const mat=apply(new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}));
  const slab=box(g,0xb3c5d9,3.4,-.94,0,193.42,1.79,198.44);
  const deck=new T.Mesh(new T.PlaneGeometry(193.3,198.3),new T.MeshStandardMaterial({map,roughness:.69,metalness:.06}));
  deck.rotation.x=-Math.PI/2;deck.position.x=3.4;deck.receiveShadow=true;g.add(deck);
  const edge=group(g);
  for(let s of [-1,1]){
   box(edge,lit(0x7c9cbe),3.4,-1.15,99.27*s,193.6,.5,.16);
   box(edge,lit(0x829fbe),3.4+96.76*s,-1.15,0,.15,.5,198.4);
  }
  decks[i]={house,upper,uniform,mat,apply,deck,edge,tiles:new Map(),coarse:null,ready:false};
 }
 let active=new Set(),focus='',timer,quality='auto',sceneKey='',recent='',current=0,span=0;
 function loadLevel(i){
  const d=decks[i];if(d.job)return d.job;
  d.job=(async()=>{
   let response=await fetch(url('./assets/factory'+i+'.bin'));
   if(!response.ok)throw Error('楼层资源不可用');
   const b=await response.arrayBuffer(),v=new DataView(b),tasks=[];
   for(let n=0;n<b.byteLength;){
    const key=v.getUint8(n),len=v.getUint32(n+1,true);n+=5;
    const bytes=b.slice(n,n+len);n+=len;
    tasks.push(new Promise((yes,no)=>codec.decodeDracoFile(bytes,geom=>{
     let colors=geom.getAttribute('color').array;
     for(let j=0;j<colors.length;j++)colors[j]=Math.pow(colors[j],2.12)*.83+.011;
     const mesh=new T.Mesh(geom,d.mat);mesh.receiveShadow=true;
     mesh.visible=false;d.tiles.set(key,mesh);d.house.add(mesh);yes();
    },null,null,T.LinearSRGBColorSpace,no)));
   }
   await Promise.all(tasks);
   const shapes=[...d.tiles.values()].map(m=>{
    const geom=m.geometry;
    if(geom.index.array.BYTES_PER_ELEMENT!==4)geom.setIndex(new T.BufferAttribute(new Uint32Array(geom.index.array),1));
    return geom;
   });
   const combined=mergeGeometries(shapes);
   if(combined){d.coarse=new T.Mesh(combined,d.mat);d.house.add(d.coarse)}
   d.ready=true;if(d.lite)d.lite.visible=false;
   display();return true;
  })().catch(err=>{d.job=null;notify(i+'F 载入失败，可点击视角复位重试');throw err});
  return d.job;
 }
 function display(){
  for(let i=1;i<=3;i++){
   const d=decks[i],use=!!d.coarse&&(current!==i||!active.size);
   if(d.coarse)d.coarse.visible=use;
   for(const [k,obj] of d.tiles){
    const key=i+'/'+k;obj.visible=!use&&(!active.has(key)||!near.has(key));
    obj.castShadow=k!==64&&span<40&&quality!=='eco';
   }
  }
  for(const [k,g] of near)g.visible=active.has(k);
  refresh()
 }
 function purge(){
  const max=quality==='eco'?3:quality==='sharp'?9:6;
  for(const [k,g] of near){
   if(near.size<=max)break;
   if(active.has(k))continue;
   g.removeFromParent();g.traverse(m=>{if(m.isMesh)m.geometry.dispose()});near.delete(k);
  }
 }
 function hi(key){
  if(pending.has(key))return pending.get(key);
  if(near.has(key)||failures.has(key))return;
  const [i,k]=key.split('/').map(Number);
  const uri=url(path(i)+'detail/s'+String(k).padStart(2,'0')+'.glb');
  const job=loader.loadAsync(uri).then(gl=>{
   T.Cache.remove('file:'+uri);
   const g=gl.scene;g.position.y=-metrics[i];
   g.traverse(m=>{
    if(!m.isMesh)return;
    const orig=m.material,link=gl.parser.associations.get(orig.map)?.textures;
    const table=gl.parser.json;
    const src=table.images?.[table.textures?.[link]?.source]?.uri;
    const id=[i,src||'-',orig.color.getHexString(),!!m.geometry.attributes.normal].join('.');
    if(!mats.has(id)){
     const mat=new T.MeshStandardMaterial({color:orig.color,map:orig.map,side:T.DoubleSide,flatShading:!m.geometry.attributes.normal,metalness:.09,roughness:.67});
     if(mat.map){mat.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());mat.map.colorSpace=T.SRGBColorSpace}
     mats.set(id,decks[i].apply(mat));
    }
    m.material=mats.get(id);if(orig.map&&m.material.map!==orig.map)orig.map.dispose();
    m.castShadow=true;m.receiveShadow=true;m.geometry.computeBoundingSphere();
   });
   decks[i].house.add(g);near.set(key,g);failures.delete(key);
   display();purge();
  }).catch(e=>{failures.add(key);if(active.has(key))notify('精细模型未载入，保留总览。点击复位重试')}).finally(()=>{pending.delete(key);pump();render()});
  pending.set(key,job);return job;
 }
 function pump(){
  for(const k of active){
   if(pending.size>=(quality==='eco'?1:2))return;
   if(!pending.has(k)&&!near.has(k)&&!failures.has(k))hi(k);
  }
 }
 // Bind only the selected level and its neighbours to full resolution, leaving the other floors resident as previews.
 function detail(level,x,z,width,skip){
  const primary=cell(x,z);focus=level+'/'+primary;
  const hd=level&&!skip&&width<(quality==='sharp'?67:quality==='eco'?23:43);
  const list=hd?[focus]:[];
  if(hd){
   let alt=[],r=Math.max(2.5,Math.min(width*.52,23));
   for(let k=0;k<64;k++)if(k!==primary){
    const d=Math.hypot(Math.max(0,Math.abs(x-(26*(k>>3)-91))-13),Math.max(0,Math.abs(z-(91-26*(k%8)))-13));
    if(d<r)alt.push([d,k]);
   }
   if(quality!=='eco')list.push(...alt.sort((a,b)=>a[0]-b[0]).slice(0,quality==='sharp'?5:2).map(q=>level+'/'+q[1]));
  }
  if(window.p1Offline)for(let j=list.length-1;j>=0;j--)if(!window.p1Zones.has(list[j]))list.splice(j,1);
  const id=level+'-'+quality+':'+list.join(',')+':'+(width<40);
  if(id===sceneKey)return;
  sceneKey=id;active=new Set(list);
  for(const k of active)if(near.has(k)){const tile=near.get(k);near.delete(k);near.set(k,tile)}
  clearTimeout(timer);timer=setTimeout(pump,92);purge();display();
 }
 const y=[0,0,0,0],line=logistics(scene,roots);
 const signal=group(scene);
 const marker=new T.MeshBasicMaterial({color:0xee2f28,depthTest:false});const disc=new T.Mesh(new T.SphereGeometry(.122,22,12),marker);
 const halo=new T.Mesh(new T.RingGeometry(.161,.185,40),new T.MeshBasicMaterial({color:0xff4b36,depthTest:false,transparent:true,side:T.DoubleSide}));
 const trace=new T.Mesh(new T.CylinderGeometry(.012,.012,1,8),marker);
 for(const m of [disc,halo,trace]){m.renderOrder=11;signal.add(m)}
 function update({target,camera,width,mode,level,stack,sim,selected,process,free,nearLift,transition,mechanism,event,row}){
  signal.visible=!!event;
  if(event){
   signal.position.set(event.x,(level-1)*8+event.u,event.z);halo.quaternion.copy(camera.quaternion);halo.scale.setScalar(1.4+.37*Math.sin(sim.now*.43));
   trace.scale.y=event.u;trace.position.y=-event.u/2;
  }
  const wide=width>114&&!row||stack;
  quality=mode;current=level;span=width;
  const distance=target.distanceTo(camera.position);
  scene.fog.near=distance+Math.max(6,width*.22);
  scene.fog.far=distance+Math.max(23,width*1.32);
  const slice=process&&!wide&&(width<114||row)&&Math.abs(target.z)<5.9;
  for(let i=1;i<=3;i++){
   const d=decks[i];
   y[i]=roots[i].position.y=(i-1)*(stack?87:8);
   roots[i].visible=level===i||stack;
   d.upper.constant=y[i]+(wide?3.92:slice?4.85:5.46);d.edge.visible=wide;
   d.uniform.value.set(target.x,0,y[i],slice?(camera.position.z>=target.z?1:-1):0);
  }
  detail(stack?0:level,target.x,target.z,width,transition||slice&&mode!=='sharp'&&width>8||nearLift);
  const need=mode!=='eco'&&!wide&&width<35&&!transition;
  const tx=Math.round(target.x/4)*4,ty=Math.round(target.y/4)*4,tz=Math.round(target.z/4)*4;
  const id=[tx,ty,tz,need,mode].join();
  if(id!==recent){
   recent=id;sun.castShadow=need;sun.target.position.set(tx,ty,tz);
   sun.position.set(tx+9,ty+19,tz+7);shadow.needsUpdate=true;
   const side=mode==='sharp'?2048:1024;
   if(sun.shadow.mapSize.width!==side){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(side,side)}
  }
  line.update(sim,y,level,stack,wide,selected,target,width,process||free);
  return {wide,lit:need,detail:near.has(focus)&&active.has(focus),lod:!decks[level]?.ready&&level&&(!stack||!decks[level]?.lite)?'正在载入楼层':failures.has(focus)&&active.size?'保留总览':active.has(focus)?near.has(focus)?'精细模型':'载入设备细节':stack?'三层总览':slice?'产线剖面':window.p1Offline&&width<24?'离线总览':'楼层总览'};
 }
 function lightLevel(i){
  const d=decks[i];if(d.ready||d.light)return d.light;
  d.light=fetch(url('./assets/compact'+i+'.bin')).then(async r=>{
   if(!r.ok)throw Error('总览不可用');
   const bytes=await r.arrayBuffer();
   return new Promise((ok,no)=>codec.decodeDracoFile(bytes.slice(5),geo=>{
    const c=geo.getAttribute('color').array;
    for(let j=0;j<c.length;j++)c[j]=Math.pow(c[j],2.12)*.83+.011;
    d.lite=new T.Mesh(geo,d.mat);d.lite.visible=!d.ready;d.house.add(d.lite);refresh();ok(true)
   },null,null,T.LinearSRGBColorSpace,no));
  }).catch(()=>{d.light=null;return loadLevel(i)});
  return d.light
 }
 function load(n,low=false){return n?loadLevel(n):Promise.all([1,2,3].map(low?lightLevel:loadLevel))}
 function reset(){failures.clear();sceneKey='';refresh()}
 function info(){return {loaded:decks.slice(1).map(d=>d.ready||!!d.lite),tiles:[...near.keys()],active:[...active],focus,errors:[...failures],pending:pending.size}}
 // Use the same cars and simulation clock for the three detail cameras.
 const monitor=new T.PerspectiveCamera(36,1,.03,86);
 function preview(rects,sim,w,h){
  renderer.setScissorTest(true);
  const near=scene.fog.near,far=scene.fog.far;
  scene.fog.near=12;scene.fog.far=35;
  for(const rect of rects){
   const {x,y:bottom,width,height,j}=rect;
   const s=steps[j],n=s.floor,base=y[n];
   for(let i=1;i<=3;i++){roots[i].visible=i===n;decks[i].house.visible=false}
   const u=sim.slots[j],phase=u?u.pos-60*j:0;
   const extra=phase>38?Math.pow(Math.sin((phase-38)*Math.PI/22),2):0;
   const pt=new T.Vector3(s.x,base+1.16,0);
   monitor.aspect=width/height;monitor.updateProjectionMatrix();
   monitor.position.set(n===1?4.3:n===2?-4.5:5.65,n===3?3.85:3,6.34).multiplyScalar((.99+extra*1.65)*Math.max(1,1.32/monitor.aspect)).add(pt);
   monitor.lookAt(pt);
   line.update(sim,y,n,false,false,-1,pt,12+extra*21,true);
   renderer.setViewport(x,bottom,width,height);renderer.setScissor(x,bottom,width,height);
   renderer.render(scene,monitor);
  }
  renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
  for(let i=1;i<=3;i++){roots[i].visible=true;decks[i].house.visible=true}
  scene.fog.near=near;scene.fog.far=far;
 }
 return {scene,roots,decks,load,update,info,reset,y,line,preview};
}
