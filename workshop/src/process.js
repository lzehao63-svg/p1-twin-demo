// The P1 assets describe space. This independent demonstration route describes work.
export const departments=['全厂','焊装','涂装','总装'];
export const steps=[
 ['IN10','来料','批次入线',-56,'来料批次核验','备料完成'],
 ['OP20','定位','定位夹紧',-32,'夹具对中','车身定位'],
 ['OP30','焊装','焊接与松夹',-8,'机器人补焊','夹头打开'],
 ['OP40','焊检','焊点检测',16,'焊点扫描','检测完成'],
 ['L12','升至二楼','焊装转涂装',52,'提升白车身','涂装接车'],
 ['PT10','前处理','槽液检查',28,'前处理喷淋','记录槽液参数'],
 ['PT20','喷涂','色漆喷涂',4,'漆膜喷涂','喷涂完成'],
 ['PT30','烘干','涂层烘干',-20,'热风烘干','烘干完成'],
 ['PT40','漆检','漆面检测',-44,'涂层扫描','漆面复核'],
 ['L23','升至三楼','涂装转总装',-60,'提升涂装车身','总装接车'],
 ['GA10','内饰','内饰装配',-36,'内饰装配','内饰确认'],
 ['GA20','合装','底盘合装',-12,'底盘举升','合装到位'],
 ['GA30','拧紧','车轮拧紧',12,'扭矩控制','扭矩复核'],
 ['GA40','加注','介质加注',36,'定量加注','加注检测'],
 ['QC10','终检','整车下线',60,'整车检测','放行下线']
].map(([id,label,name,x,action,check],index)=>({id,label,name,x,action,check,index,floor:1+Math.floor(index/5),lift:index===4||index===9}));
export const takt=60, dwell=38;
export const vin=id=>'SIM'+String(10000000000000+id);
export const time=s=>{
 const whole=Math.floor(s+1e-7);
 return [Math.floor(whole/3600)%24,Math.floor(whole/60)%60,whole%60].map(x=>String(x).padStart(2,'0')).join(':');
};
export const ratio=t=>Math.min(1,Math.max(0,t));
export const ease=t=>{t=ratio(t);return t*t*(3-2*t)};
export const stageOf=c=>Math.min(14,Math.floor(c.pos/takt));
export const phase=c=>c.pos-stageOf(c)*takt;
export function position(c){
 const index=stageOf(c),s=steps[index],p=phase(c),to=steps[index+1]?.x??73;
 const motion=ratio((p-dwell)/(takt-dwell)),rise=s.lift?ease((p-4)/27):0;
 return {x:s.x+(to-s.x)*ease(motion),level:s.floor+rise,p,index,step:s,motion,rise};
}
const sample=(id,i)=>[
 '来料批次 · MAT-'+Math.floor(id/3),
 '夹具到位 · 基准偏移 '+(id%5*.03+.08).toFixed(2)+' mm',
 'OP30-C03 · 夹头已打开',
 '焊点外观 · 通过',
 '1F → 2F · 车身交接',
 '槽温 '+(30.2+id%5*.2).toFixed(1)+' °C · pH '+(5.6+id%4*.1).toFixed(1),
 '色漆流量 '+(236+id%6)+' mL/min',
 '烘干温度 '+(157+id%5)+' °C',
 '漆膜 '+(112+id%6)+' μm · 通过',
 '2F → 3F · 车身交接',
 '内饰卡扣 · 就位',
 '底盘合装 · 定位完成',
 '拧紧扭矩 '+(118+id%6)+' N·m · 通过',
 '加注量 '+(4+id%3*.05).toFixed(2)+' L · 通过',
 '终检通过 · 放行'
][i];
export function simulation(){
 const epoch=8*3600;
 const history=new Map(),running=[],slots=Array(15).fill(null);
 let now=epoch,serial=1000,count=0,alarm=null,since=0,blocked=0;
 function issue(){
  const car={id:serial++,pos:0,entry:now,log:[{index:0,start:now}],alerts:[],finished:false};
  history.set(car.id,car);running.push(car);slots[0]=car;
  if(history.size>250)history.delete(history.keys().next().value);
 }
 function step(delta){
  if(delta<0||delta===0)return;
  now+=delta;
  for(let j=0;j<running.length;j++){
   const car=running[j],i=stageOf(car);
   if(alarm&&i<=alarm.index)continue;
   let old=car.pos;
   car.pos+=delta;
   if(Math.abs(car.pos/60-Math.round(car.pos/60))<1e-8)car.pos=60*Math.round(car.pos/60);
   while(old<(i+1)*takt&&car.pos>=(i+1)*takt){
    const end=now-(car.pos-(i+1)*takt);
    let record=car.log[i];record.end=end;record.value=sample(car.id,i);
    if(record.status)record.value=record.status;
    slots[i]=null;
    if(i===14){car.finished=true;car.pos=900;running.splice(j--,1);count++;break}
    car.log.push({index:i+1,start:end});slots[i+1]=car;
    break;
   }
  }
  if(!slots[0]&&!alarm)issue();
 }
 // Stop at exact transfer boundaries so a slow device and accelerated playback give identical records.
 function advance(dt){
  while(dt>1e-7){
   const first=slots[0];
   let t=Math.min(dt,first&&!alarm?Math.max(.00001,takt-phase(first)):takt);
   step(t);dt-=t;
  }
 }
 issue();advance(14*60+10);count=0;
 function inject(index){
  if(alarm||![2,8].includes(index))return;
  // Stage the demonstration at a populated inspection point, never backdate the selected unit.
  for(let j=0;j<20&&!slots[index];j++)advance(60);
  for(let j=0;j<25;j++){if(!slots[index]){advance(10);continue}const p=phase(slots[index]);if(p<=32.001){advance(32-p);break}advance(60-p+.0001)}
  const c=slots[index];
  alarm={index,car:c,id:c.id,at:now,reason:index===2?'夹头打开超时':'漆膜偏薄',source:index===2?'OP30-C03':'PT40',reading:index===2?'打开到位信号未返回':'膜厚 82 μm · 模拟下限 100 μm'};
  c.log[index].status=alarm.reading;c.alerts.push(alarm);
  since=now;advance(12);
  alarm.firstReview={time:now,delay:Math.round(now-since)};
  blocked++;
  return alarm;
 }
 function resolve(){
  if(!alarm)return;
  alarm.cleared=now;alarm.duration=now-since;
  alarm.action=alarm.index===2?'模拟复位 · 打开信号恢复':'模拟返修复检 · 膜厚 114 μm，通过';
  alarm.car.log[alarm.index].status=alarm.reading+' · '+alarm.action;
  const record=alarm;alarm=null;return record;
 }
 function status(i){
  const c=slots[i],s=steps[i];
  if(!c)return '等待上游';
  if(alarm&&i<=alarm.index)return i===alarm.index?alarm.reason:'等待下游';
  const p=phase(c);
  if(p>=dwell)return i===14?'整车下线':'转往'+steps[i+1].label;
  return p<27?s.action:s.check;
 }
 return {advance,inject,resolve,history,slots,running,status,get alarm(){return alarm},get now(){return now},get count(){return count},get incidents(){return blocked}};
}
