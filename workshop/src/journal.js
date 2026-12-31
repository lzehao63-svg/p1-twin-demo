import {steps,time,vin,stageOf,takt} from './process.js';
const $=id=>document.getElementById(id);
const dialog=$('dialog'),text=$('content');
export function journal(sim,go,follow,inject,location){
 function close(){dialog.classList.add('end');setTimeout(()=>{dialog.close();dialog.classList.remove('end')},matchMedia('(prefers-reduced-motion: reduce)').matches?0:160)}
 function open(title,html){
  $('title').textContent=title;text.innerHTML=html;dialog.scrollTop=0;
  if(window.p1Offline)text.querySelectorAll('a[href]').forEach(a=>{a.href=new URL(a.getAttribute('href'),'https://lzehao63-svg.github.io/p1-twin-demo/workshop/').href});
  if(!dialog.open)dialog.showModal()
 }
 $('close').onclick=close;
 dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
 dialog.oncancel=e=>{e.preventDefault();close()};
 function evidence(c,incident){
  if(!incident)return '';
  const table=(name,headers,rows)=>'<table class="review"><caption>'+name+'</caption><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  if(incident.index===8){
   const rows=c.log.slice(5,8).map(r=>'<tr><th scope="row">'+steps[r.index].label+'</th><td>'+time(r.start)+'</td><td>'+r.value+'</td></tr>');
   return table('同车涂装记录 · '+c.id,['工序','进站','工艺参数'],rows);
  }
  // Compare only real entries from this run. A stopped cycle has a lower bound, not a final duration.
  const rows=[];
  for(let id=c.id-2;id<=c.id;id++){
   const item=sim.history.get(id),r=item?.log[2];
   if(!r)continue;
   const alarms=item.alerts.filter(a=>a.index===2);
   const min=takt+alarms.reduce((sum,a)=>sum+((a.cleared??sim.now)-a.at),0);
   const elapsed=r.end?Math.round(r.end-r.start)+' 秒':'≥ '+Math.floor(min+1e-7)+' 秒';
   const signal=alarms.length?(alarms.at(-1).cleared?'复位到位':'超时未到位'):'正常到位';
   rows.push('<tr'+(id===c.id?' class="current"':'')+'><th scope="row">'+id+'</th><td>'+elapsed+'</td><td>'+signal+'</td></tr>');
  }
  const {delay}=incident.firstReview;
  return table('OP30 连续过站 · 目标 '+takt+' 秒',['车辆尾号','本轮耗时','夹头打开信号'],rows)+'<p class="estimate">报警后第 '+delay+' 秒，按当时进度至少需 '+(takt+delay)+' 秒完成。过站后显示本轮模拟用时。</p>';
 }
 function report(id){
  const c=sim.history.get(id);if(!c)return;
  const incident=c.alerts.at(-1),loc=stageOf(c);
  const ids=Array.from(sim.history.keys()),idx=ids.indexOf(id);
  const values=c.log.map(({index:i,start,end,value,status})=>{
   const st=steps[i],err=c.alerts.find(a=>a.index===i);
   const seconds=Math.round((end??sim.now)-start);
   const info=status||value||(end?'已完成':sim.status(i));
   return '<button class="record" data-jump="'+i+'"><strong><b>'+st.id+'</b>'+st.floor+'F '+st.name+'</strong><small>'+time(start)+' · '+seconds+' 秒</small><span class="'+(err?'alert':'')+'">'+info+(end?'':' · 进行中')+'</span></button>';
  });
  const trace=incident?'<div class="summary"><strong class="alert">'+incident.source+' · '+incident.reason+'</strong><p>'+time(incident.at)+'　'+incident.reading+'</p><p>'+(incident.action?time(incident.cleared)+'　'+incident.action:'等待模拟处置')+'</p><p>'+(incident.index===8?'可按进站时间回查涂装参数，偏薄原因尚未确认。':'对照相邻车辆的过站时间和夹头信号。')+'</p></div>':'';
  open('一车一档 · 模拟 VIN','<form id="find"><input aria-label="模拟 VIN 或尾号" maxlength="17" placeholder="输入模拟 VIN 或尾号" value="'+vin(c.id)+'"><button class="primary">查询</button></form><p id="result">本次演示保留最近 250 辆车，可输入末四位。</p><div class="switch"><button id="older" '+(idx===0?'disabled':'')+'>上一辆</button><strong>'+(c.finished?'已下线':steps[loc].name)+' · '+c.log.length+'/15</strong><button id="newer" '+(idx===ids.length-1?'disabled':'')+'>下一辆</button></div>'+trace+evidence(c,incident)+
   (!c.finished?'<button class="action" id="trackOne">跟随这辆车</button>':'')+'<h3>过站记录</h3><p>点记录可查看对应工位的当前运行画面。时间为模拟入站时刻。</p>'+values.join(''));
  $('newer').onclick=()=>report(ids[idx+1]);$('older').onclick=()=>report(ids[idx-1]);
  if($('trackOne'))$('trackOne').onclick=()=>{close();follow(id)};
  $('find').onsubmit=e=>{
   e.preventDefault();const v=e.target.querySelector('input').value.trim().toUpperCase();
   const matches=ids.filter(n=>vin(n)===v||String(n)===v||v.length>=4&&vin(n).endsWith(v));
   if(matches.length===1)report(matches[0]);else $('result').textContent='当前记录中未找到唯一车辆。请核对模拟 VIN 或车辆编号。'
  };
  text.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{close();go(+b.dataset.jump)});
 }
 function alarm(){
  open('选择模拟异常','<p>将模拟时间推进到目标车到位，演示异常发生后 12 秒的状态。上游等待，下游已有车辆继续过站。</p>'+
   '<button class="story" data-test="2"><strong>1F 焊装 · 夹头打开超时</strong><small>OP30-C03</small><span>查看节拍延误与夹头信号，复位后恢复放行。</span></button>'+
   '<button class="story" data-test="8"><strong>2F 漆检 · 漆膜偏薄</strong><small>PT40</small><span>拦截当前车，打开一车一档回溯槽温、pH、喷涂和烘干。模拟复检通过后放行。</span></button>');
  text.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>{close();inject(+b.dataset.test)});
 }
 $('help').onclick=()=>{
  const l=location();
  const toMap='../app/hse-demo/index.html?floor='+l+'f&mode=section';
  open('P1 厂房运行演示',(window.p1Offline?'<p>离线版保留三层总览、九个原设备机位和两处报警的精细分区。未内嵌的区域显示总览。外部页面需联网打开。</p>':'')+'<div class="summary"><strong>三层建筑和静态设备来自 P1 模型</strong><p>演示把焊装、涂装、总装与终检分别放在三层。汽车、机械动作、路线、报警和记录为模拟，未与现场设备或实时数据绑定。楼层间距为展示放大。</p></div>'+
   '<h3>跟车查看工艺</h3><p>选择“跟车看工艺”，按同一辆车的模拟 VIN 跟随过站。每站目标 60 模拟秒，默认 10 倍速。蓝色工位为当前选择，绿色为运行，灰色为空闲，黄色为等待，红色为异常。下线统计从打开演示开始。</p>'+
   '<h3>看清原设备</h3><p>点击“原设备”切换到原模型细节，点击“下一处”继续。双击或双指缩放，拖动旋转，右键平移。“全层”可看设备分布，选择底部工序回到产线。</p>'+
   '<h3>图层与用途</h3><p>工艺剖面会隐藏遮挡视线的墙体，提升机位置和通道只作流程示意。二维运行图与三维共用车辆和工序状态。原应急图层独立查看。</p>'+
   '<a href="'+toMap+'" target="_blank" rel="noopener">应急地图</a><a href="../app/hse-demo/index.html?floor=1f&mode=section&object=AL-1F-04" id="temp" target="_blank" rel="noopener">一楼温度报警</a><a href="../app/hse-demo/index.html?floor=3f&mode=section&object=AL-3F-02" target="_blank" rel="noopener">三楼气体报警</a>'+
   '<a href="../" target="_blank" rel="noopener">版本与实测</a><a href="./cell.html" target="_blank" rel="noopener">原 A03 演示</a>');

 };
 return {report,alarm,open,close};
}
