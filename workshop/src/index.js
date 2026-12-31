import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Factory,Layers,Columns2,CircleHelp,ChevronUp,TriangleAlert,SlidersHorizontal,ChevronDown,Plus,Minus,LocateFixed,Maximize,Minimize,ScanLine,Pause,Play,Workflow,Orbit,Route,X,RotateCcw} from 'lucide';
import {makeFloor} from './floor.js';
import {CYCLE} from './machinery.js';
const icons={Factory,Layers,Columns2,CircleHelp,ChevronUp,TriangleAlert,SlidersHorizontal,ChevronDown,Plus,Minus,LocateFixed,Maximize,Minimize,ScanLine,Pause,Play,Workflow,Orbit,Route,X,RotateCcw};
const $=id=>document.getElementById(id);
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 for(const [tag,attrs] of icons[name]){const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);svg.append(node)}
 return svg;
}
document.querySelectorAll('[data-icon]').forEach(e=>e.replaceWith(icon(e.dataset.icon)));
const main=$('main'),view=$('view'),load=$('loading'),stat=$('stats'),motion=matchMedia('(prefers-reduced-motion: reduce)');
const presets=[...document.querySelectorAll('[data-cam]')];
const txt=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
const sev=(e,label)=>{e.setAttribute('aria-label',label);e.title=label};
let toastId;
function msg(text){txt('notice',text);$('notice').classList.add('opened');clearTimeout(toastId);toastId=setTimeout(()=>$('notice').classList.remove('opened'),2500)}
function fail(error){
 console.warn('3D unavailable',error?.message);
 load.classList.remove('gone');load.classList.add('failed');txt('loadMsg','暂时无法显示三维车间');txt('loadNote','可先打开二维地图，或在支持 WebGL 2 的浏览器中重试。');
}
$('retry').onclick=()=>location.reload();
$('help').onclick=()=>$('intro').showModal();
$('intro').onclick=e=>{if(e.target===$('intro')&&e.clientX<$('intro').getBoundingClientRect().left)$('intro').close()};
const setFold=v=>{stat.classList.toggle('closed',v);$('fold').setAttribute('aria-expanded',String(!v));sev($('fold'),v?'展开运行数据':'收起运行数据');stat.querySelector('.body').inert=v};
$('fold').onclick=()=>setFold(!stat.classList.contains('closed'));
const late=setTimeout(()=>load.classList.add('late'),9500);
const origin=new T.Vector3(-10.55,0,-33.38);
const point=(x,y,z)=>new T.Vector3(x,y,z).add(origin);
const tmp=new T.Vector3(),ang=new T.Spherical(),twopi=Math.PI*2,clamp=T.MathUtils.clamp;
const at=(a,b,t)=>a+(b-a)*t;
async function init(){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
 renderer.localClippingEnabled=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 renderer.outputColorSpace=T.SRGBColorSpace;
 const cvs=renderer.domElement;view.appendChild(cvs);
 cvs.addEventListener('webglcontextlost',event=>{event.preventDefault();fail(Error('图形设备已重置'))});
 const camera=new T.PerspectiveCamera(37.5,1,.035,2200);
 const controls=new OrbitControls(camera,cvs);controls.enableDamping=false;controls.zoomToCursor=true;controls.screenSpacePanning=false;
 controls.rotateSpeed=.79;controls.zoomSpeed=1.15;controls.panSpeed=.82;
 controls.minDistance=.71;controls.maxDistance=1640;controls.minPolarAngle=.018;controls.maxPolarAngle=1.39;
 let frames=0;let dirty=true,camDirty=true,ready=false,paused=motion.matches,fault=false,wasPaused=false,speed=1,clock=0,mode=window.initialQuality,preset='line',tracking=false,tween=null;
 let lastDraw=0,stamp=0,shadowStamp=0,uiStamp=0,lastWidth=0,adapt=1,steadyAt=0;
 $('quality').value=mode;
 const schedule=()=>{dirty=true};
 const floor=makeFloor(renderer,schedule,(t,detail)=>{txt('level',t);main.dataset.lod=detail?'detail':'overview'},msg);
 const {rig,scene}=floor;
 const markCamera=()=>{camDirty=dirty=true};
 const mobile=()=>view.clientWidth<720;
 function resize(){
  const w=view.clientWidth,h=view.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  let d=mode==='eco'?1:mode==='sharp'?2.25:1.55*adapt;
  const cap=mode==='eco'?1120:mode==='sharp'?2860:2080*adapt;
  const ratio=Math.min(d,cap/Math.max(w,h),Math.sqrt((mode==='eco'?1300000:mode==='sharp'?5900000:3250000)/(w*h)));
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  if(lastWidth&&Math.abs(lastWidth-w)>200&&!tween&&preset)go(preset,true);
  lastWidth=w;markCamera();
 }
 const cartPos=()=>rig.track.getWorldPosition(new T.Vector3());
 function pose(key){
  let [target,offset]=({
   line:[point(.32,.80,.07),[4.40,4.68,4.85]],
   arm:[point(-.07,1.04,0),[2.89,1.55,1.53]],
   machine:[point(4.15,1.24,-1.12),[-3.28,1.83,1.69]],
   cart:[cartPos(),[-.64,2.49,2.92]],
   floor:[new T.Vector3(3.4,.6,0),[74,352,102]]
  })[key];
  const v=new T.Vector3(...offset);
  if(key==='floor')v.multiplyScalar(1.36*Math.max(1,.88/camera.aspect));
  else v.multiplyScalar(clamp(1.14/camera.aspect,.95,key==='machine'?1.51:key==='arm'?2.14:1.68));
  return {target,offset:v};
 }
 function glide(p,now=false){
  const old=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),dest=new T.Spherical().setFromVector3(p.offset);
  dest.theta=old.theta+T.MathUtils.euclideanModulo(dest.theta-old.theta+Math.PI,twopi)-Math.PI;
  if(now||motion.matches){
   tween=null;controls.target.copy(p.target);camera.position.copy(p.target).add(p.offset);controls.update();markCamera();return;
  }
  tween={begin:performance.now(),duration:clamp(535+Math.abs(Math.log(dest.radius/old.radius))*132,540,1120),prev:controls.target.clone(),to:p.target,old,dest};
  markCamera();
 }
 function go(key,now=false){
  preset=key;tracking=key==='cart';main.dataset.camera=key;
  presets.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cam===key)));
  if(!fault)setFold((mobile()&&key!=='line')||key==='floor'||key==='machine'||view.clientHeight<395);
  glide(pose(key),now);updateStats();dirty=true;
 }
 function manual(){
  tween=null;tracking=false;preset='';
  main.dataset.camera='free';
  for(const b of presets)b.setAttribute('aria-pressed','false');
  markCamera();
 }
 function limit(){
  const p=controls.target;
  tmp.copy(p);p.x=clamp(p.x,-93,99);p.z=clamp(p.z,-98,98);p.y=clamp(p.y,0,4.7);
  camera.position.add(p).sub(tmp);camera.position.y=Math.max(.23,camera.position.y);
 }
 controls.addEventListener('change',markCamera);controls.addEventListener('start',manual);
 presets.forEach(b=>b.onclick=()=>go(b.dataset.cam));
 $('homepin').onclick=()=>go('line');
 $('reset').onclick=()=>{floor.reset();go(preset||'line')};
 $('in').onclick=()=>zoom(1/1.5);$('out').onclick=()=>zoom(1.5);
 function zoom(k){
  manual();const v=camera.position.clone().sub(controls.target);v.setLength(clamp(v.length()*k,.77,750));glide({target:controls.target.clone(),offset:v});
 }
 let tap=0;
 function focus(clientX,clientY){
  const rect=cvs.getBoundingClientRect();
  const pos=new T.Vector2((clientX-rect.left)/rect.width*2-1,-2*(clientY-rect.top)/rect.height+1);
  const ray=new T.Raycaster();ray.setFromCamera(pos,camera);
  const items=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material.visible!==false)items.push(o)});
  const hit=ray.intersectObjects(items,false).find(h=>h.point.y>=-.01&&h.point.y<5.18);if(!hit)return;
  manual();
  const d=controls.getDistance();
  const v=camera.position.clone().sub(controls.target).setLength(d>80?24:Math.max(.89,d*.48));
  const p=hit.point.clone();p.y=Math.max(p.y,.38);
  glide({target:p,offset:v});
  if(mobile())setFold(true)
 }
 cvs.addEventListener('dblclick',e=>focus(e.clientX,e.clientY));
 let down;
 cvs.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
 cvs.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'||!down||Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>9)return;const now=performance.now();if(tap&&now-tap<345)focus(e.clientX,e.clientY);tap=now});
 $('wide').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{msg('请使用浏览器的全屏功能')}};
 document.addEventListener('fullscreenchange',()=>{$('wide').replaceChildren(icon(document.fullscreenElement?'Minimize':'Maximize'));resize()});
 $('quality').onchange=()=>{mode=$('quality').value;adapt=1;resize();floor.reset();msg({sharp:'优先加载设备细节',eco:'降低分辨率与帧率，优先流畅运行',auto:'根据视距和帧率调整画质'}[mode])};
 const state=()=>{stamp=lastDraw=0;
  main.classList.toggle('paused',paused);main.classList.toggle('fault',fault);
  txt('state',fault?'已停机':paused?'已暂停':'运行中');$('play').replaceChildren(icon(paused?'Play':'Pause'));
  sev($('play'),paused?'继续模拟':'暂停模拟');$('play').disabled=fault;$('speed').disabled=fault;
  $('alarmText').hidden=!fault;$('alarm').replaceChildren(icon(fault?'RotateCcw':'TriangleAlert'),Object.assign(document.createElement('span'),{textContent:fault?'模拟复位':'模拟堵料'}));
  $('bar').style.backgroundColor=fault?'#cc3229':'';
  rig.update(clock,fault);renderer.shadowMap.needsUpdate=true;updateStats();schedule();
 };
 $('play').onclick=()=>{if(fault)return;paused=!paused;state()};
 $('speed').onclick=()=>{speed=speed===1?2:speed===2?.5:1;txt('speed',speed+'×');msg('模拟速度 '+speed+'×')};
 $('alarm').onclick=()=>{
  fault=!fault;
  if(fault){wasPaused=paused;paused=true;go('arm');setFold(false)}
  else{paused=wasPaused;go('line');msg(paused?'已复位，模拟仍处于暂停':'已复位，产线恢复运行')}
  state();
 };
 document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,button,a,dialog')||$('intro').open||!ready)return;
  if(e.key===' '){e.preventDefault();$('play').click()}
  if(e.key==='+'||e.key==='=')zoom(.72);if(e.key==='-')zoom(1.4);if(e.key==='0')go('line');
 });
 motion.addEventListener('change',e=>{if(e.matches){paused=true;state()}});
 function updateStats(){
  const t=clock%CYCLE;
  txt('quantity',Math.floor(clock/CYCLE));
  txt('phase',fault?'堵料报警 · A03':t<1.96?'输送带进料':t<3.67?'机械臂取料':t<6.23?'工件转运':t<7.4?'机械臂放料':'输送带出料');
  txt('elapsed',String(Math.floor(clock/60)).padStart(2,'0')+':'+String(Math.floor(clock%60)).padStart(2,'0'));
  $('bar').style.transform='scaleX('+t/CYCLE+')';
  main.dataset.running=String(!paused);main.dataset.fault=String(fault);
 }
 function cameraTick(now){
  if(tween){
   const {begin,duration,old,dest,prev,to}=tween,alpha=clamp((now-begin)/duration,0,1);
   const k=alpha*alpha*(3-2*alpha);
   ang.radius=Math.exp(at(Math.log(old.radius),Math.log(dest.radius),k));ang.theta=at(old.theta,dest.theta,k);ang.phi=at(old.phi,dest.phi,k);
   controls.target.lerpVectors(prev,tracking?cartPos():to,k);
   camera.position.setFromSpherical(ang).add(controls.target);controls.update();markCamera();
   if(alpha>=1)tween=null;
  }else if(tracking&&!paused){
   const p=cartPos();camera.position.add(p).sub(controls.target);controls.target.copy(p);controls.update();markCamera();
  }
  limit();
  if(camDirty){
   const dist=controls.getDistance(),width=2*dist*Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.max(1,camera.aspect);
   floor.update(camera,controls.target,width,mode);
   camera.updateMatrixWorld(true);
   const pt=rig.tip.getWorldPosition(tmp).project(camera);
   const pin=$('homepin');pin.hidden=width<42||Math.abs(pt.x)>.93||Math.abs(pt.y)>.91||pt.z>1;
   if(!pin.hidden){pin.style.left=((pt.x+1)/2*100)+'%';pin.style.top=((1-pt.y)/2*100)+'%'}
   camDirty=false;
  }
 }
 let slow=0;
 function tick(now){
  requestAnimationFrame(tick);
  if(document.hidden||!ready||$('intro').open){stamp=lastDraw=0;return}
  const ms=lastDraw?now-lastDraw:0;
  if(!dirty&&!tween&&(paused||!rig.factory.visible||ms&&ms<(mode==='eco'?48:mode==='sharp'?15:28))){
   if(!paused&&!rig.factory.visible) {
    if(!tween&&now-stamp>130){clock+=Math.min(.25,(now-stamp)/1000)*speed;stamp=now;rig.update(clock,false);updateStats()}
   }
   return;
  }
  const dt=stamp?clamp((now-stamp)/1000,0,.22):0;
  lastDraw=stamp=now;
  if(!paused)clock+=dt*speed;
  rig.update(clock,fault);cameraTick(now);
  if(now-uiStamp>115){uiStamp=now;updateStats()}
  if(mode==='auto'&&!tween&&ms>0&&ms<180&&!paused){
   slow=Math.max(0,slow+(ms>57?1:-.45));
   if(slow>14&&adapt>.67){slow=0;adapt*=.83;resize()}
  }
  if(now-shadowStamp>90&&rig.factory.visible&&!paused){renderer.shadowMap.needsUpdate=true;shadowStamp=now}
  renderer.render(scene,camera);frames++;
  dirty=false;
 }
 document.addEventListener('visibilitychange',()=>{stamp=lastDraw=0;dirty=true});
 resize();new ResizeObserver(resize).observe(view);
 const initial=new URLSearchParams(location.search).get('view');go(['machine','floor','arm','cart'].includes(initial)?initial:'line',true);state();cameraTick(0);
 await floor.start();camDirty=true;cameraTick(0);
 renderer.render(scene,camera);clearTimeout(late);main.classList.add('ready');load.classList.add('gone');ready=true;
 main.dataset.ready='true';requestAnimationFrame(tick);
 if(new URLSearchParams(location.search).has('diagnostics')){
  window.shopStats=()=>({frames,clock,mode,paused,preset,adapt,cam:camera.position.toArray(),target:controls.target.toArray(),...floor.info(),calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures,w:cvs.width,h:cvs.height});
 }
}
init().catch(fail);
