import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Bell,Factory,Map as MapIcon,CircleHelp,ChevronUp,Route,ClipboardList,TriangleAlert,ChevronRight,SlidersHorizontal,ChevronDown,Plus,Minus,LocateFixed,Maximize,Minimize,Layers,Workflow,Truck,ScanLine,ArrowRight,Pause,Play,Box,RotateCcw,Focus,X,Square} from 'lucide';
import {steps,simulation,stageOf,time,vin,phase,position,departments,ease,ratio} from './process.js';
import {factory} from './building.js';
import {journal} from './journal.js';
import {plan} from './plan.js';
import {records,alarmEvents,heads} from '../../app/hse-demo/data.js';
// Project the published HSE points into the same relative frame as the GLBs.
import transform from '../../app/v04/section/assets/detail.json';
const relative=new T.Matrix4().fromArray(transform.root.transform).invert();
const hsePoints=alarmEvents.map(e=>{
 const item=records.find(o=>o.id===e.deviceId),zone=records.find(o=>o.id===item.gridId);
 const [east,north,up]=item.position,l=Number(item.floorId.slice(-2,-1));
 const v=new T.Vector3(6378137+up,east,north).applyMatrix4(relative);
 return {name:item.category,id:item.id,event:e.id,area:zone.gridName,h:up-heads[l+'F'],level:l,x:v.x,z:-v.y,u:v.z-[0,8.82,16.78,23.88][l]}
});let point=null;
const $=id=>document.getElementById(id),set=(el,v)=>{if($(el).textContent!==''+v)$(el).textContent=v};
const icons={Bell,Factory,Map:MapIcon,CircleHelp,ChevronUp,Route,ClipboardList,TriangleAlert,ChevronRight,SlidersHorizontal,ChevronDown,Plus,Minus,LocateFixed,Maximize,Minimize,Layers,Workflow,Truck,ScanLine,ArrowRight,Pause,Play,Box,RotateCcw,Focus,X,Square};
function icon(name){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,v);
 for(const [tag,attrs] of icons[name]){const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);s.append(node)}
 return s
}
const nameButton=(b,txt)=>{b.title=txt;b.setAttribute('aria-label',txt)};
const press=(id,val)=>$(id).setAttribute('aria-pressed',String(val));
const vec=(...v)=>new T.Vector3(...v),clamp=T.MathUtils.clamp;
const q=new URLSearchParams(location.search),motion=matchMedia('(prefers-reduced-motion: reduce)');
const sim=simulation(),app=$('app'),view=$('view'),card=$('card'),dialog=$('dialog');
const preferLow=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4;
let mode=['auto','eco','sharp'].includes(q.get('quality'))?q.get('quality'):preferLow?'eco':'auto';
let level=Number.parseInt(q.get('floor'))||3;
if(![1,2,3].includes(level))level=3;
const mainStep=[2,2,6,11];
let kind='all',index=mainStep[level],selected=sim.slots[0].id,tracking=false,heldCar=null,poi=0,carIndex=0,manual=false,mapOn=false,can3D=true;
let renderer,world,camera,controls,tween,paused=motion.matches,speed=10,stamp=0,uiStamp=0,frame=0,dirty=true,started=false,stampShadow=0,info={},prevId='',toastId,adapt=1,slow=0,w=1,h=1,cameraChanged=true;
const changed=()=>{dirty=true};
const msg=t=>{set('toast',t);$('toast').classList.add('on');clearTimeout(toastId);toastId=setTimeout(()=>$('toast').classList.remove('on'),2650)};
const phone=()=>w<721||h<420,all=()=>kind==='all'&&!mapOn;
const byLevel=n=>steps.slice((n-1)*5,n*5);
const destinations=[[],
 [['中部罐体',9,2.16,-32,-8.3,6.5,7],['管路与泵组',29.5,1.5,-34.4,3.6,2.76,-4.5],['南侧设备',4.2,1.3,69,4,3.78,4.1]],
 [['成排设备',82,1.2,63.45,4,3.78,4.1],['东侧配电柜',78.63,1.22,-32.4,2.45,1.86,-3.12],['东北设备',60.5,1.19,-78.5,-4.5,5.8,-3.7]],
 [['设备操作面板',-6.4,1.24,-34.5,-3.28,1.83,1.69],['西南机组',-14,1.37,61.2,-3.8,2.79,4.7],['南部设备',36.52,1.6,68.2,4,3.78,4.1]]
];
const makeLabel=(tag,content,fn)=>{
 const b=document.createElement('button');b.innerHTML=content;b.onclick=fn;$(tag).appendChild(b);return b;
};
const floors=departments.map((name,i)=>{
 let b=makeLabel('floors',i?i+'F <span>'+name+'</span>':'<i data-i="Layers"></i>全厂',()=>choose(i));
 b.dataset.floor=i;nameButton(b,i?i+'F '+name:'全厂');return b
});
let routeButtons=[],sections=[],tabs=[];
for(let i=1;i<=3;i++){
 const row=document.createElement('section');row.className='segment';sections.push(row);
 row.innerHTML='<h3><button>'+i+'F　'+departments[i]+'<span></span></button></h3><div class="strip"></div>';
 const tab=row.querySelector('h3 button');tab.onclick=()=>choose(i);tabs.push(tab);
 for(const st of byLevel(i)){
  let b=document.createElement('button');b.dataset.step=st.id;b.textContent=st.label;b.title=st.id+' · '+st.name;
  b.onclick=()=>go(st.index);row.querySelector('.strip').appendChild(b);routeButtons.push(b)
 }
 $('route').appendChild(row);
}
document.querySelectorAll('[data-i]').forEach(e=>e.replaceWith(icon(e.dataset.i)));
const pins=[],floorPins=[],screens=[];
for(const j of [11,6,2]){
 const row=steps[j];
 const el=makeLabel('monitors','<span><i></i>'+row.floor+'F　'+row.name+'</span>',()=>go(j));
 el.className='screen';el.dataset.station=row.id;screens.push({j,el});
}
const multi=()=>all()&&mode!=='eco'&&w>=820&&h>420;
let tiles=[],lastLayout='';
function layout(){
 const active=multi(),key=[active,w,h].join();
 if(key===lastLayout)return;
 lastLayout=key;
 $('monitors').hidden=!active;app.classList.toggle('multi',active);
 if(active){
  const edge=w>1160?20:12,pad=11;
  const width=Math.round(Math.min(376,w*.265,(h-edge*2-2*pad)*.606));
  const height=Math.round(Math.min((h-edge*2-2*pad)/3,width*.724));
  const top=Math.max(edge,Math.round((h-3*height-2*pad)/2));
  const left=w-edge-width;
  tiles=screens.map(({j,el},k)=>{
   const y=top+(height+pad)*k;
   Object.assign(el.style,{left:left+'px',top:y+'px',height:height+'px',width:width+'px'});
   return {j,x:left+1,y:h-y-height+1,width:width-2,height:height-2};
  })
 }
}

for(let i=1;i<=3;i++){
 const el=makeLabel('pins','<b>'+i+'F</b>'+departments[i]+'<em></em><i></i>',()=>choose(i));el.className='pin';el.hidden=true;floorPins.push(el)
}
for(const s of steps){
 const el=makeLabel('pins','<i></i>'+s.label,()=>go(s.index));el.className='pin';el.hidden=true;pins.push(el)
}
const places=Array.from({length:3},(_,a)=>{const el=makeLabel('pins','',()=>machine(a));el.className='pin';el.hidden=true;return el});
const eventLabel=makeLabel('pins','',()=>openHSE());eventLabel.className='pin bad';eventLabel.hidden=true;
const map=plan(go,changed,msg);
function openHSE(){
 archive.open('原包报警定位','<div class="summary">P1 应急演示包中的两条模拟报警，位置由原包坐标换算。此图层与汽车工艺异常分开。</div>'+hsePoints.map((p,i)=>'<button class="story" data-event="'+i+'"><strong>'+p.level+'F　'+p.name+'</strong><small>'+p.id+'</small><span>'+p.area+' · 离地 '+p.h.toFixed(2)+' 米 · '+p.event+'</span></button><a target="_blank" rel="noopener" href="../app/hse-demo/index.html?mode=section&floor='+p.level+'f&object='+p.id+'">查看原楼层剖面</a><a target="_blank" rel="noopener" href="../app/hse-demo/index.html?mode=2d&floor='+p.level+'f&object='+p.id+'">应急平面图</a>').join(''));
 document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{archive.close();eventAt(hsePoints[+b.dataset.event])})
}
function eventAt(p){
 point=p;level=p.level;index=mainStep[level];tracking=false;
 nav('event');fold(true)
}
$('hse').onclick=openHSE;
const current=()=>tracking?sim.history.get(selected):sim.slots[index];
const archive=journal(sim,go,follow,inject,()=>level);
function fold(value){
 card.classList.toggle('folded',value);$('fold').setAttribute('aria-expanded',String(!value));
 card.querySelector('.reveal').inert=value
}
$('fold').onclick=()=>fold(!card.classList.contains('folded'));
function setMode(){
 app.dataset.mode=kind;app.dataset.floor=all()?0:level;
 layout();const v=all()?0:level;press('hse',kind==='event');app.classList.toggle('event',kind==='event');
 for(const [i,b] of floors.entries()){b.setAttribute('aria-pressed',String(v===i));b.disabled=!can3D&&i===0}
 for(const [j,b] of tabs.entries()){
  const active=level===j+1;sections[j].classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  b.querySelector('span').textContent=w>900?(j===0?'来料与车身':j===1?'喷涂与漆检':'装配与终检'):''
 }
 for(const [j,b] of routeButtons.entries())b.setAttribute('aria-pressed',String(j===index&&!all()&&!point&&kind!=='machine'&&kind!=='cart'));
 for(const [id,k] of [['overview','floor'],['production','row'],['original','machine'],['transport','cart']])press(id,kind===k&&!mapOn);
 $('nextPOI').hidden=mapOn||!['machine','cart'].includes(kind);
 $('views').hidden=mapOn;document.querySelector('.selector').hidden=mapOn;
 $('flat').hidden=!mapOn;view.hidden=mapOn;$('map').disabled=!can3D;
 $('map').replaceChildren(icon(mapOn?'Box':'Map'),Object.assign(document.createElement('span'),{textContent:mapOn?'三维车间':'二维地图'}));
 nameButton($('map'),mapOn?'三维车间':'二维地图');
 $('follow').replaceChildren(icon(tracking?'Square':'Route'),Object.assign(document.createElement('span'),{textContent:tracking?'停止跟车':'跟车看工艺'}));
 $('follow').disabled=!!sim.alarm&&!tracking;
 $('quick').hidden=!!sim.alarm;
 if(!mapOn&&can3D)world.load(v,mode==='eco').catch(()=>{if(v!==(all()?0:level))return;msg('保留二维工艺图，点击三维车间重试');mapOn=true;setMode()});
 if(kind!=='event'){eventLabel.hidden=true;point=null}
 $('origin').textContent=point?'原包模拟报警':kind==='machine'?'P1 原设备':'工艺与位置为模拟';
 [...pins,...places,...floorPins].forEach(p=>p.hidden=true);
 cameraChanged=dirty=true;
}
function go(i){
 if(i<0||i>14)return;
 index=i;level=steps[i].floor;tracking=false;heldCar=null;
 nav('stage')
}
function choose(i){
 tracking=false;heldCar=null;
 if(!i&&can3D){mapOn=false;index=0;level=1;nav('all');return}
 level=i||1;go(mainStep[level])
}
function machine(which=0){poi=which;tracking=false;nav('machine')}
function vehicle(which=0){carIndex=which;tracking=false;nav('cart')}
function follow(id){
 const car=sim.history.get(id);if(!car||car.finished)return;
 tracking=true;selected=car.id;index=stageOf(car);level=steps[index].floor;heldCar=null;
 nav('follow');if(paused){paused=false;refreshState()}
}
function nav(k,immediate=false){
 if(started&&!motion.matches&&(k==='all'||kind==='all')&&k!==kind&&!mapOn)view.animate([{opacity:.36,transform:'scale(1.014)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.17,.67,.32,1)'});
 kind=k;manual=false;prevId='';
 if(mapOn&&['cart','machine','all'].includes(k)&&can3D)mapOn=false;
 setMode();
 if(!sim.alarm)fold(kind==='machine'||kind==='cart'||kind==='floor'||phone()||h<395||k==='all'&&w<1150);
 if(mapOn){map.home();hidePins()}
 else{resize(false);glide(immediate)}
 updateUI();changed()
}
function hidePins(){for(const el of [...pins,...floorPins,...places])el.hidden=true}
function inject(i){
 const a=sim.inject(i);if(!a)return;
 go(i);fold(false);refreshState();changed();
}
$('archive').onclick=()=>archive.report(sim.alarm?.id??heldCar??(all()?sim.slots[0]?.id:current()?.id)??sim.running.at(-1)?.id??selected);
$('alarm').onclick=()=>{
 if(sim.alarm){const a=sim.resolve();heldCar=a.id;msg(a.action+'，已写入模拟档案');refreshState();changed()}
 else archive.alarm();
};
$('follow').onclick=()=>{
 if(tracking){go(index);return}
 follow(heldCar&&!sim.history.get(heldCar)?.finished?heldCar:all()||kind!=='stage'?sim.slots[0]?.id:current()?.id??sim.slots[0]?.id);
};
$('quick').onclick=()=>$('follow').click();
$('original').onclick=()=>machine();$('transport').onclick=()=>vehicle();
$('nextPOI').onclick=()=>kind==='machine'?machine((poi+1)%destinations[level].length):vehicle((carIndex+1)%6);
$('overview').onclick=()=>{tracking=false;nav('floor')};
$('production').onclick=()=>{tracking=false;if(all())index=2;nav('row')};
$('map').onclick=()=>{
 if(!can3D)return;
 if(all()){kind='floor';level=1;index=0}
 mapOn=!mapOn;setMode();manual=false;
 if(mapOn){map.home();fold(phone())}else{resize(false);glide(true)}
};
$('play').onclick=()=>{paused=!paused;refreshState()};
$('speed').onclick=()=>{speed=({1:10,10:30,30:60,60:1})[speed];set('speed',speed+'×');msg('模拟时间 '+speed+' 倍速')};
$('quality').value=mode;
$('quality').onchange=()=>{mode=$('quality').value;adapt=1;world?.reset();if(all())setMode();resize(false);msg(mode==='eco'?'省资源模式，按需加载当前设备':mode==='sharp'?'精细画质，优先加载原模型':'自动调节画质')};
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{msg('当前窗口不支持全屏')}};
document.addEventListener('fullscreenchange',()=>{$('expand').replaceChildren(icon(document.fullscreenElement?'Minimize':'Maximize'));resize()});
motion.addEventListener('change',()=>{if(motion.matches){paused=true;refreshState()}});
function refreshState(){
 dirty=true;stamp=0;app.classList.toggle('paused',paused);app.classList.toggle('fault',!!sim.alarm);
 $('play').replaceChildren(icon(paused?'Play':'Pause'));nameButton($('play'),paused?'继续模拟':'暂停模拟');
 const a=sim.alarm;$('fault').hidden=!a;
 $('follow').disabled=!!a&&!tracking;
 $('alarm').replaceChildren(icon(a?'RotateCcw':'TriangleAlert'),Object.assign(document.createElement('span'),{textContent:a?(a.index===2?'模拟复位':'模拟返修复检'):'模拟异常'}),icon('ChevronRight'));updateUI()
}
function metric(id,label,n,unit){
 set('lab'+id.toUpperCase(),label);const el=$(id+'Val');
 if(el.textContent!==n+unit)el.replaceChildren(document.createTextNode(n),Object.assign(document.createElement('small'),{textContent:unit}))
}
function updateUI(){
 const a=sim.alarm,c=current(),s=steps[index],run=sim.running.length;
 const focus=all()||kind==='floor'||kind==='row';
 let title=all()?'全厂运行':(kind==='floor'||kind==='row')?level+'F '+departments[level]:kind==='machine'?destinations[level][poi][0]:kind==='cart'?level+'F 搬运车 '+(10*level+carIndex):s.id+' '+s.label;
 if(a)title=a.source+' 异常';if(point)title=point.id;
 if(card.classList.contains('folded')&&tracking&&c)title=s.label+' · '+c.id;
 set('subject',title);set('state',point?'模拟报警':a?'已拦截':paused?'已暂停':tracking?'跟车中':'运行中');
 if(point){metric('a','楼层',point.level+'F','');metric('b','离地',point.h.toFixed(2),'米')}else if(focus||a||kind==='machine'||kind==='cart'){
  metric('a','在制车辆',String(run),'辆');metric('b','已下线',String(sim.count),'辆')
 }else{
  metric('a','模拟 VIN 尾号',c?String(c.id):'—','');metric('b','工位节拍','60','秒')
 }
 let progress=c?phase(c):0;
 if(!a&&heldCar&&sim.history.get(heldCar))set('archive', '档案 '+heldCar);else if(!$('archive').querySelector('svg'))$('archive').replaceChildren(icon('ClipboardList'),document.createTextNode('一车一档'));
 set('activity',point?point.area:a?a.reason:focus?'工序运行 '+sim.slots.filter(Boolean).length+' / 15':kind==='machine'?'P1 原模型 · '+level+'F':kind==='cart'?'物料转运 · 模拟':sim.status(index));
 set('elapsed',time(sim.now));$('bar').style.transform='scaleX('+(a?1:progress/60)+')';
 if(a){
  set('why','车辆 '+a.id+' · '+a.source);
  set('reading',a.reading);
  set('impact','已等待 '+Math.floor(sim.now-a.at)+' 秒，上游 '+sim.running.filter(car=>stageOf(car)<a.index).length+' 辆等待，下游 '+sim.running.filter(car=>stageOf(car)>a.index).length+' 辆继续');
 }
 for(let i=0;i<15;i++){
  const style=a?.index===i?'error':a&&i<a.index?'held':!sim.slots[i]?'idle':'';
  if(routeButtons[i].className!==style)routeButtons[i].className=style;
  const p=pins[i];p.classList.toggle('bad',style==='error');p.classList.toggle('amber',style==='held');p.classList.toggle('focus',i===index&&!style);
 }
 for(let i=0;i<3;i++){
  let l=floorPins[i];l.querySelector('em').textContent=sim.slots.slice(5*i,5*i+5).filter(Boolean).length+' 辆';
  l.classList.toggle('bad',!!a&&steps[a.index].floor===i+1);l.classList.toggle('amber',!!a&&steps[a.index].floor>i+1)
 }
 set('lod',mapOn?'二维运行图':info.lod||'正在加载');
}
const zero=vec(),tmp=vec(),sph=new T.Spherical();
function pose(){
 const fact=clamp(1.34/camera.aspect,.98,1.97);
 const y=(level-1)*8;
 if(kind==='all'){
  const z=(w<610?440:418)*Math.max(1,(multi()?1.27:1.01)/camera.aspect);
  return {p:vec(0,h>460?78:74,0),d:vec(.446,.334,1).multiplyScalar(z*3.098)}
 }
 if(kind==='row'){
  const v=vec(22,32,41).multiplyScalar(clamp(2.33/camera.aspect,.73,2.7));
  return {p:vec(2,y+.8,0),d:v};
 }
 if(kind==='floor')return {p:vec(w>880?-11:3,y-5,0),d:vec(45,345,157).multiplyScalar(Math.max(1,1.04/camera.aspect))};
 if(point)return {p:vec(point.x,y+point.u,point.z),d:vec(-3.75,1.71,.91).multiplyScalar(Math.min(1.6,fact))};
 if(kind==='machine'){
  const [,x,u,z,a,b,c]=destinations[level][poi];return {p:vec(x,y+u,z),d:vec(a,b,c).multiplyScalar(clamp(1.11/camera.aspect,.97,1.62))}
 }
 if(kind==='cart'){
  const m=world.line.moving[6*(level-1)+carIndex],pos=m.car.position;
  const d=m.b[2]!==m.b[0]?vec(3.71,3.21,.84):vec(.84,3.21,3.71);
  return {p:vec(pos.x,y+.5,pos.z),d:d.multiplyScalar(fact)};
 }
 const s=steps[index],car=current(),c=car&&position(car);
 let x=tracking&&c?c.x:s.x,high=y;
 if(s.lift&&c&&tracking)high=8*(c.level-1);
 let height=1.22;
 const off=vec(4.69,3.45,7.48).multiplyScalar(fact);
 if(s.lift)off.multiplyScalar(1.22);
 if(tracking)off.multiplyScalar(1.06);
 return {p:vec(x,high+height,0),d:off}
}
function glide(now=false){
 if(!camera||mapOn)return;
 const {p,d}=pose(),old=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),dest=new T.Spherical().setFromVector3(d);
 controls.minDistance=all()?575:.73;
 if(now||!started||motion.matches||all()||old.radius>750){
  tween=null;controls.target.copy(p);camera.position.copy(d).add(p);controls.update();
 }else{
  dest.theta=old.theta+T.MathUtils.euclideanModulo(dest.theta-old.theta+Math.PI,2*Math.PI)-Math.PI;
  tween={start:performance.now(),from:controls.target.clone(),old,dest,until:p,time:clamp(520+92*Math.abs(Math.log((dest.radius+.01)/(old.radius+.01))),510,1030)};
 }
 cameraChanged=dirty=true;
}
function zoom(k){
 if(mapOn)return map.adjust(1/k);
 tween=null;const d=camera.position.clone().sub(controls.target);
 d.setLength(clamp(d.length()*k,all()?760:.8,4200));camera.position.copy(d).add(controls.target);controls.update();cameraChanged=dirty=true;
}
$('plus').onclick=()=>zoom(.68);$('minus').onclick=()=>zoom(1.48);
$('reset').onclick=()=>{world?.reset();if(mapOn)map.home();else{manual=false;world.load(all()?0:level,mode==='eco').catch(()=>msg('请刷新页面'));glide()}};
function resize(refit=true){
 const r=$('world').getBoundingClientRect();const old=w;w=r.width;h=r.height;
 if(!camera||!w||!h||mapOn){changed();return}
 layout();camera.aspect=w/h;camera.updateProjectionMatrix();
 const cap=mode==='eco'?1160:mode==='sharp'?2970:2030*adapt;
 const resolution=Math.min(mode==='eco'?1:mode==='sharp'?2.25:1.55*adapt,cap/Math.max(w,h),Math.sqrt((mode==='eco'?1230000:mode==='sharp'?5600000:2980000)/(w*h)));
 renderer.setPixelRatio(resolution);renderer.setSize(w,h,false);
 if(refit&&Math.abs(w-old)>120&&!manual){glide(true);if(phone())fold(true)}
 cameraChanged=dirty=true;
}
function focus(x,y){
 const cvs=renderer.domElement,r=cvs.getBoundingClientRect(),ray=new T.Raycaster();
 ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
 if(all()){
  let best=null;
  for(let i=1;i<=3;i++){
   const p=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-(i-1)*87),vec());
   if(p&&Math.abs(p.x-3)<98&&Math.abs(p.z)<100&&(!best||p.distanceTo(camera.position)<best.d))best={i,d:p.distanceTo(camera.position)};
  }
  if(best){level=best.i;index=mainStep[level];tracking=false;nav('floor')}return
 }
 const items=[];world.scene.traverseVisible(o=>{if(o.isMesh)items.push(o)});
 const base=(level-1)*8;
 const hit=ray.intersectObjects(items,false).find(t=>t.point.y>=base-.02&&t.point.y<=base+5.4);
 if(!hit)return;
 const dist=controls.getDistance(),v=camera.position.clone().sub(controls.target).setLength(dist>85?17:Math.max(.85,dist*.47));
 const p=hit.point.clone();p.y=Math.max(base+.28,p.y);
 if(tracking){tracking=false;kind='stage';setMode()}
 manual=true;tween=null;controls.minDistance=.73;
 controls.target.copy(p);camera.position.copy(p).add(v);controls.update();
 fold(true);dirty=cameraChanged=true;
}
function setup(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.localClippingEnabled=true;
 const cvs=renderer.domElement;view.appendChild(cvs);
 camera=new T.PerspectiveCamera(37.5,1,.035,5300);
 controls=new OrbitControls(camera,cvs);controls.screenSpacePanning=false;controls.zoomToCursor=true;
 controls.minPolarAngle=.022;controls.maxPolarAngle=1.45;controls.rotateSpeed=.73;controls.zoomSpeed=1.023;controls.minDistance=.77;controls.maxDistance=4500;
 controls.addEventListener('change',()=>{dirty=cameraChanged=true});
 controls.addEventListener('start',()=>{tween=null;if(!tracking&&kind!=='cart')manual=true;dirty=true});
 cvs.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
 cvs.addEventListener('dblclick',e=>focus(e.clientX,e.clientY));
 let down,tap=0;
 cvs.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
 cvs.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>9)return;
  const t=performance.now();if(tap&&t-tap<340){focus(e.clientX,e.clientY);tap=0}else tap=t;
 });
 world=factory(renderer,changed,msg);
}
function pin(el,x,y,z,align=0){
 const n=tmp.set(x,y,z).project(camera),l=(n.x+1)*w/2+align,t=(1-n.y)*h/2;
 el.hidden=n.z>1||t<16||t>h-45||l<28||l>w-28;
 if(!el.hidden){el.style.left=clamp(l,42,w-42)+'px';el.style.top=t+'px'}
}
function labels(span){
 hidePins();eventLabel.hidden=true;
 if(point){
  eventLabel.innerHTML='<i></i>'+point.id+' · '+point.name;
  pin(eventLabel,point.x,(level-1)*8+point.u+.68,point.z);
  return;
 }
 if(all()){
  for(let i=0;i<3;i++)pin(floorPins[i],-85,11+i*87,59,w>1150?-24:0);
 }else if(span>94&&kind!=='machine'){
  for(let i=0;i<3;i++){
   const [name,x,,z]=destinations[level][i];
   if(i>0)continue;
   const el=places[i];el.textContent='原设备 · '+name;pin(el,x,(level-1)*8+4,z)
  }
  for(const [j,st] of byLevel(level).entries()){
   if((w<1050&&j%2)||w<610&&j!==2)continue;
   pin(pins[st.index],st.x,(level-1)*8+(j%2?12:-6),0);
  }
 }else if((span>21&&span<94||kind==='row')&&kind!=='machine'){
  for(const st of byLevel(level))pin(pins[st.index],st.x,(level-1)*8+4.3,0);
 }
}
function cameraTick(now){
 if(tween){
  const {start,from,old,dest,until,time:t}=tween,alpha=ratio((now-start)/t),k=ease(alpha);
  sph.theta=T.MathUtils.lerp(old.theta,dest.theta,k);sph.phi=T.MathUtils.lerp(old.phi,dest.phi,k);
  sph.radius=Math.exp(T.MathUtils.lerp(Math.log(Math.max(old.radius,.1)),Math.log(dest.radius),k));
  if(Math.max(old.radius,dest.radius)<85)sph.radius+=Math.min(21,from.distanceTo(until)*.26)*Math.sin(pi*k);
  controls.target.lerpVectors(from,tracking||kind==='cart'?pose().p:until,k);camera.position.setFromSpherical(sph).add(controls.target);
  controls.update();cameraChanged=true;if(alpha>=1)tween=null;
 }else if(!manual&&(tracking||kind==='cart')){
  const p=pose().p;camera.position.add(p).sub(controls.target);controls.target.copy(p);controls.update();cameraChanged=true;
 }
 const p=controls.target;
 const wide=all();
 controls.minDistance=wide?575:.73;
 if(!tween&&manual){
  zero.copy(p);p.x=clamp(p.x,-95,100);p.z=clamp(p.z,-99,99);
  p.y=clamp(p.y,wide?0:(level-1)*8,wide?180:(level-1)*8+5.23);
  camera.position.add(p).sub(zero);camera.position.y=Math.max((wide?0:(level-1)*8)+.14,camera.position.y);
 }
 const dist=controls.getDistance(),span=2*dist*Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.max(1,camera.aspect);
 const targetFOV=all()?12.5:37.5;

 if(camera.fov!==targetFOV){camera.fov=targetFOV;camera.updateProjectionMatrix()}
 if(all()&&!tween){
  camera.setViewOffset(w,h,multi()?Math.round(w*(w>1130?.058:.102)):0,phone()?-1:0,w,h);
 }else if(camera.view?.enabled)camera.clearViewOffset();
 const near=Math.max(.032,dist*(dist>60?.12:.013));if(Math.abs(camera.near-near)>.001){camera.near=near;camera.updateProjectionMatrix()}
 camera.updateMatrixWorld(true);
 if(cameraChanged){labels(span);cameraChanged=false}
 const actual=kind==='machine'||kind==='event',process=!actual&&(!manual||Math.abs(p.z)<4.1);
 info=world.update({target:p,camera,width:span,mode,level,stack:wide,sim,selected:tracking?selected:sim.alarm?.id??sim.slots[index]?.id,event:point,row:kind==='row'&&!manual,process,free:manual&&!actual,nearLift:steps[index].lift&&kind!=='machine',transition:!!tween});
 if(now-stampShadow>98&&info.lit&&!paused){renderer.shadowMap.needsUpdate=true;stampShadow=now}
 renderer.render(world.scene,camera);
 if(multi())world.preview(tiles,sim,w,h);
 frame++
}
const pi=Math.PI;
function animate(now){
 requestAnimationFrame(animate);
 if(!started||document.hidden||dialog.open){stamp=0;return}
 const ms=stamp?now-stamp:0;
 if(!dirty&&!tween&&(paused||ms&&ms<(mode==='eco'?47:all()?37:mode==='sharp'?15:29)))return;
 const dt=stamp?clamp(ms*.001,0,.29):0;
 stamp=now;
 if(!paused)sim.advance(dt*speed);
 if(heldCar&&!sim.history.has(heldCar))heldCar=null;
 if(tracking){
  const car=sim.history.get(selected);
  if(car.finished){
   tracking=false;index=14;level=3;heldCar=car.id;nav('stage');fold(false);msg('车辆 '+car.id+' 已下线，点击一车一档查看完整记录');
  }else{
   const p=position(car),fl=p.step.floor+(p.rise>=.94?1:0);
   if(index!==p.index||level!==fl){index=p.index;level=fl;setMode()}
   if(p.step.lift&&!mapOn&&p.rise<.89)world.load(p.step.floor+1).catch(()=>{});

  }
 }
 if(mapOn){
  eventLabel.hidden=true;
  if(world)world.line.update(sim,world.y,level,false,true,selected,zero,20,false);
  const [,mx,,mz]=destinations[level][poi];
  const mark=point|| (kind==='machine'?{x:mx,z:mz,name:destinations[level][poi][0]}:null);
  map.draw(sim,level,index,tracking?selected:current()?.id,world?.line.moving.filter(m=>m.level===level)??[],mark);
 }
 else{
  cameraTick(now);
  if(mode==='auto'&&ms>0&&ms<190&&!tween&&!paused){
   slow=Math.max(0,slow+(ms>65?1:-.6));if(slow>19&&adapt>.69){adapt*=.84;slow=0;resize(false)}
  }
 }
 if(now-uiStamp>130||dirty){uiStamp=now;updateUI()}
 dirty=false;
}
function fallback(){
 mapOn=true;can3D=false;kind='floor';setMode();refreshState();$('loading').classList.add('gone');started=true;app.dataset.ready='true';msg('三维暂不可用，已切换到二维运行图');
}
document.addEventListener('keydown',e=>{
 if(e.target.closest('button,a,input,select,dialog')||dialog.open)return;
 if(e.key===' '){e.preventDefault();$('play').click()}
 if(e.key==='+')zoom(.7);if(e.key==='-')zoom(1.4);if(e.key==='0')$('reset').click();
});
document.addEventListener('visibilitychange',()=>{stamp=0;changed()});
$('backup').onclick=fallback;
const rescue=setTimeout(()=>$('backup').hidden=false,8500);
async function start(){
 new ResizeObserver(()=>resize()).observe($('world'));requestAnimationFrame(animate);
 const v=q.get('view'),s=steps.find(s=>s.id===q.get('step')?.toUpperCase());
 const hse=hsePoints.find(e=>e.id===q.get('object'));if(hse){level=hse.level;point=hse;index=mainStep[level]}else if(s){level=s.floor;index=s.index}
 try{
  setup();resize(false);
  const first=point?'event':v==='all'?'all':v==='machine'?'machine':v==='map'||v==='floor'?'floor':v==='follow'?'follow':s||q.has('floor')?'stage':'all';
  if(first==='follow'){tracking=true;index=s?.index??0;level=steps[index].floor;selected=sim.slots[index].id}
  if(first==='all'){level=1;index=0}
  if(v==='map')mapOn=true;
  nav(first,true);refreshState();
  if(!mapOn)await world.load(all()?0:level,mode==='eco');
  if(!can3D)return;
  if(!mapOn)cameraTick(performance.now());else map.draw(sim,level,index,selected,[]);
  clearTimeout(rescue);$('loading').classList.add('gone');app.dataset.ready='true';started=true;dirty=true;
  if((w<720&&kind==='all')||point)fold(true);
 }catch(e){console.warn('3D startup',e);fallback()}
 if(q.has('diagnostics'))window.plantStats=()=>({frame,kind,level,mode,index,manual,mapOn,can3D,tracking,selected,object:point?.id,paused,speed,now:sim.now,alarm:sim.alarm?.index,count:sim.count,slots:sim.slots.map(c=>c?.id),cam:camera?.position.toArray(),target:controls?.target.toArray(),...world?.info(),gpu:renderer?[renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.geometries,renderer.info.memory.textures]:[]});
}
start();
