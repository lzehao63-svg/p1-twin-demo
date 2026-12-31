import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {buildMachines} from './machinery.js';
const urlFrom=path=>new URL(path,document.baseURI).href;
const depot=urlFrom('../app/p1-three-floors/assets/3f/detail/');
const cellKey=(x,z)=>8*Math.max(0,Math.min(7,Math.floor((x+104)/26)))+Math.max(0,Math.min(7,Math.floor((104-z)/26)));
const cut=new T.Plane(new T.Vector3(0,-1,0),5.19);
export function makeFloor(renderer,signalChange,onLevel,message){
 const scene=new T.Scene(),fogColor=0xd9e3ec;
 scene.background=new T.Color(fogColor);scene.fog=new T.Fog(fogColor,13,36);
 const hemisphere=new T.HemisphereLight(0xffffff,0xa0b3cb,1.78);scene.add(hemisphere);
 const sun=new T.DirectionalLight(0xfff8ec,2.49);sun.position.set(4,16,-29);
 sun.target.position.set(-10,0,-33);scene.add(sun,sun.target);
 const fill=new T.DirectionalLight(0xd7eaff,1.28);fill.position.set(-8,5,-8);scene.add(fill);
 const warm=new T.DirectionalLight(0xfff2de,.51);warm.position.set(0,.66,1);scene.add(warm);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#8799ab';ctx.fillRect(0,0,512,512);
 ctx.lineWidth=1.4;ctx.strokeStyle='#687d906e';ctx.strokeRect(0,0,512,512);
 ctx.fillStyle='#f1f7ff1c';ctx.fillRect(2,2,510,1);ctx.fillRect(2,2,1,510);
 const floorMap=new T.CanvasTexture(canvas);floorMap.colorSpace=T.SRGBColorSpace;floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;
 floorMap.repeat.set(125,129);floorMap.anisotropy=4;
 const deck=new T.Mesh(new T.PlaneGeometry(193,198.1),new T.MeshStandardMaterial({map:floorMap,roughness:.61,metalness:.05}));
 deck.rotation.x=-Math.PI/2;deck.position.set(3.4,0,0);deck.receiveShadow=true;scene.add(deck);
 const rig=buildMachines(scene);
 const draco=new DRACOLoader().setDecoderPath(urlFrom('./decoder/')).setWorkerLimit(Math.max(1,Math.min(3,(navigator.hardwareConcurrency||6)>>1)));
 draco.preload();
 const loader=new GLTFLoader().setDRACOLoader(draco);
 // The full tile set shares texture URLs. Reuse one GPU texture per file and dispose evicted geometry.
 T.Cache.enabled=true;
 const mats=new Map(),far=new Map(),near=new Map(),pending=new Map(),failed=new Set();
 const flat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,clippingPlanes:[cut]});
 
 let baseReady=false, outer=null, focus=29, active=new Set([29]), mode='auto',span=10,enabled=true;
 let lastKey='',targetVisible=false;
 const cutoff={auto:56,sharp:79,eco:31};
 function status(){
  const detailed=active.has(focus)&&near.has(focus);
  let msg=failed.has(focus)?'精细加载失败 · 保留总览':detailed?'精细模型':active.has(focus)?'补充细节中':!targetVisible&&span>23?'加载全层中':'轻量总览';
  if(detailed&&mode==='eco')msg='省资源模式';
  if(msg!==lastKey){lastKey=msg;onLevel(msg,detailed)}
 }
 function renderTier(){
  for(const [k,mesh] of far){const lit=active.has(k)&&near.has(k);mesh.visible=!lit;mesh.castShadow=mode!=='eco'&&span<42&&k!==64}
  for(const [k,g] of near)g.visible=active.has(k);
  status();renderer.shadowMap.needsUpdate=true;signalChange();
 }
 async function context(group){
  const u=urlFrom('./assets/'+group+'.bin'),r=await fetch(u);
  if(!r.ok)throw Error('分区加载失败');
  const b=await r.arrayBuffer(),v=new DataView(b),tasks=[];
  for(let offset=0;offset<b.byteLength;){
   let k=v.getUint8(offset),len=v.getUint32(offset+1,true);offset+=5;
   const bytes=b.slice(offset,offset+len);offset+=len;
   tasks.push(new Promise((resolve,reject)=>draco.decodeDracoFile(bytes,g=>{
    const color=g.getAttribute('color');
    if(color){
     const a=color.array;
     for(let i=0;i<a.length;i++)a[i]=Math.pow(a[i],2.12)*.87+.008;
    }
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,flat);
    mesh.receiveShadow=true;mesh.visible=!near.has(k)||!active.has(k);scene.add(mesh);far.set(k,mesh);
    signalChange();resolve();
   },null,null,T.LinearSRGBColorSpace,reject)));
  }
  await Promise.all(tasks);renderTier();
 }
 function surface(item){
  const src=item.material;
  const m=new T.MeshStandardMaterial({color:src.color,map:src.map,roughness:.69,metalness:.08,side:T.DoubleSide,clippingPlanes:[cut],flatShading:!item.geometry.attributes.normal});
  if(src.map){m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());m.map.colorSpace=T.SRGBColorSpace;}
  // Keep paint and markings from the provided atlases. Lift blue-black shadows, limit neutral highlights.
  m.onBeforeCompile=p=>{p.fragmentShader=p.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.82,.87,.92),vec3(.009,.016,.027),.065);')};
  return m;
 }
 function disposeTile(k,group){
  if(!group)return;
  scene.remove(group);
  const gone=new Set();
  group.traverse(m=>{
    if(!m.isMesh)return;m.geometry.dispose();
    if(m.material.userData.local){
      if(m.material.map&&!gone.has(m.material.map)){gone.add(m.material.map);m.material.map.dispose();m.material.map.source.data?.close?.()}
      m.material.dispose()
    }
  });
  near.delete(k)
 }
 const lowNeeded=k=>k===29&&mode==='eco';
 const satisfied=k=>near.has(k)&&near.get(k).userData.low===lowNeeded(k);
 function dropExcess(){
  const cap=mode==='eco'?2:mode==='sharp'?7:4;
  for(const [k,g] of near){
   if(near.size<=cap)break;if(active.has(k))continue;
   disposeTile(k,g)
  }
 }
 function getHi(k){
  if(satisfied(k))return Promise.resolve();
  if(pending.has(k))return pending.get(k);
  const low=lowNeeded(k);
  const path=k===29?urlFrom(low?'./assets/cell-low.glb':'./assets/cell.glb'):depot+'s'+String(k).padStart(2,'0')+'.glb';
  const promise=loader.loadAsync(path).then(gl=>{
   T.Cache.remove('file:'+path);
   const group=gl.scene;
   group.position.y=-23.88;group.userData.low=low;
   group.traverse(m=>{
    if(!m.isMesh)return;
    const original=m.material;
    const texture=original.map;
    let tag;
    if(texture){
     const link=gl.parser.associations.get(texture)?.textures;
     const table=gl.parser.json;
     const source=table.textures?.[link]?.source;
     const src=table.images?.[source]?.uri;
     if(src)tag=src+'-'+original.color.getHexString()+'-'+!!m.geometry.attributes.normal;
    }else tag='m-'+original.color.getHexString()+'-'+!!m.geometry.attributes.normal;
    if(!tag||!mats.has(tag)){
     m.material=surface(m);
     if(tag)mats.set(tag,m.material);else m.material.userData.local=true;
    }else{
     m.material=mats.get(tag);if(texture&&m.material.map!==texture)texture.dispose();
    }
    m.castShadow=true;m.receiveShadow=true;
    m.geometry.computeBoundingSphere();
   });
   disposeTile(k,near.get(k));group.visible=active.has(k);scene.add(group);near.set(k,group);failed.delete(k);
   renderTier();dropExcess();
  }).catch(e=>{failed.add(k);renderTier();if(k===29&&!baseReady)throw e;message('暂时使用总览模型，点击复位重试细节')}).finally(()=>{pending.delete(k);if(baseReady)pump()});
  pending.set(k,promise);return promise;
 }
 function pump(){
  for(const k of active){
   if(pending.size>=(mode==='eco'?1:2))return;
   if(!failed.has(k)&&!satisfied(k)&&!pending.has(k))getHi(k);
  }
 }
 function extend(){
  if(outer)return;
  outer=context('hall').then(()=>{targetVisible=true;status();signalChange()}).catch(()=>{outer=null;message('全层加载中断，点复位可重试')});
 }
 async function start(){
  await Promise.all([context('bay'),active.has(29)?getHi(29):outer]);
  if(!active.has(29)&&!targetVisible)throw new Error('全层资源不可用');
  baseReady=true;renderTier();
 }
 let lastMode='',lastRegion='',changeTimer;
 function update(camera,target,width,quality,retry=false){
  mode=quality;span=width;
  const x=target.x,z=target.z;
  focus=cellKey(x,z);
  if(retry){failed.clear();lastRegion='';}
  if(width>23||x< -22||x>7||z> -20||z< -50)extend();
  const distance=camera.position.distanceTo(target);
  scene.fog.near=distance+Math.max(3,width*.24);
  scene.fog.far=distance+Math.max(17,width*1.38);
  const hd=width<cutoff[quality];
  const list=hd?[focus]:[];
  if(hd&&quality!=='eco'){
   const r=Math.min(quality==='sharp'?24:18,Math.max(2.3,width*.54));
   const others=[];
   for(let k=0;k<64;k++)if(k!==focus){
    const dx=Math.max(0,Math.abs(x-(26*(k>>3)-91))-13),dy=Math.max(0,Math.abs(z-(91-26*(k%8)))-13);
    const d=Math.hypot(dx,dy);
    if(d<r)others.push([d,k]);
   }
   list.push(...others.sort((a,b)=>a[0]-b[0]).slice(0,quality==='sharp'?5:2).map(e=>e[1]));
  }
  const region=quality+':'+list.join('-')+':'+(width<42);
  if(region!==lastRegion){
   lastRegion=region;active=new Set(list);
   for(const k of list)if(near.has(k)){let h=near.get(k);near.delete(k);near.set(k,h)}
   clearTimeout(changeTimer);changeTimer=setTimeout(pump,185);renderTier();dropExcess();
  }
  const nearZ=Math.max(.035,distance*(distance>42?.12:.012));
  if(Math.abs(nearZ-camera.near)>.001){camera.near=nearZ;camera.updateProjectionMatrix()}
  const moving=width<40;
  rig.factory.visible=width<109;
  const shadows=quality!=='eco'&&moving;
  if(sun.castShadow!==shadows || lastMode!==quality||Math.abs(sun.target.position.x-x)>5||Math.abs(sun.target.position.z-z)>5){
   lastMode=quality;
   sun.castShadow=shadows;
   const px=Math.round(x/5)*5,pz=Math.round(z/5)*5;
   sun.position.set(px+9,18,pz+6);sun.target.position.set(px,0,pz);
   const res=quality==='sharp'?3072:2048;
   if(sun.shadow.mapSize.width!==res){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(res,res)}
   Object.assign(sun.shadow.camera,{near:.5,far:55,left:-10,right:10,bottom:-10,top:10});
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00012;sun.shadow.normalBias=.012;sun.shadow.radius=2.3;
   renderer.shadowMap.needsUpdate=true;
  }
  status();
 }
 return {rig,scene,start,update,reset:()=>{failed.clear();lastRegion=''},info:()=>({low:near.get(29)?.userData.low,hi:[...near.keys()],shown:[...active],coarse:far.size,errors:[...failed],focus})};
}
