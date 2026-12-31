import { alarmEvents, building, layers, riskGrades } from './data.js';
import { createOverlay, svgIcon } from './overlay.js';
import { locate, mapEvents, state } from './map.js';
import { project } from '../v03/build/geometry.js';
import { readRecords, visibleOnMap, watchRecords } from './shared-store.js';

const $ = id => document.getElementById(id);
const stage = $('map');
const panel = $('layers');
const activeLayers = new Set(['grid','alarm']);
const filter = Object.fromEntries(layers.map(layer=>[layer.id,{}]));
const hiddenRoutes = new Set();
const options = {border:true,fill:true,labels:!matchMedia('(max-width:700px)').matches,opacity:.18,cameraNames:false,tracks:false,selected:null};
let records = readRecords();
let byId = new Map(records.map(row=>[row.id,row]));
const byType = new Map(layers.map(layer=>[layer.id,layer]));
const eventById = new Map(alarmEvents.map(row=>[row.id,row]));
const overlay = createOverlay($('overlay'));
const escape = value => String(value).replace(/[&<>"']/g, symbol=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[symbol]);
const checked = condition => condition?' checked':'';
const checkbox = (name,label) => `<label><input type="checkbox" data-option="${name}"${checked(options[name])}>${label}</label>`;
let expanded='grid', visible=[], match=[], shown=[], lastFloor=state().floor.floorId, locateRequest=0, previewRequest=0;

function filtered(row){
  return visibleOnMap(row) && !hiddenRoutes.has(row.id) && Object.entries(filter[row.type]).every(([key,value])=>!value||row[key]===value);
}
function redraw(frame=state().frame){
  overlay.draw(frame,visible,options);
}
function refresh(){
  const {floor}=state();
  const onFloor=records.filter(row=>row.floorId===floor.floorId);
  visible=onFloor.filter(row=>activeLayers.has(row.type)&&filtered(row));
  $('map-title').textContent=building.name+' · '+floor.label;
  $('map-count').textContent=`${visible.length} 个对象 · ${activeLayers.size} 个已开启图层`;
  stage.dataset.visible=visible.length;
  if(shown.some(row=>!visible.includes(row)))showDetails(shown.filter(row=>visible.includes(row)));
  $('tooltip').hidden=true;
  redraw();
}
function renderLayers(){
  const {floor}=state();
  panel.innerHTML=layers.map(layer=>{
    const rows=records.filter(row=>row.type===layer.id&&row.floorId===floor.floorId&&visibleOnMap(row));
    const count=rows.filter(filtered).length;
    const open=expanded===layer.id;
    const fields=layer.filters.map(([key,name])=>{
      const values=key==='riskLevel'?Object.keys(riskGrades):
        [...new Set(records.filter(row=>row.type===layer.id).map(row=>row[key]).concat(filter[layer.id][key]).filter(Boolean))];
      const choices=values.map(value=>`<option${filter[layer.id][key]===value?' selected':''}>${escape(value)}</option>`).join('');
      return `<label class="filter">${name}<select data-filter="${key}" aria-label="${name}"><option value="">全部</option>${choices}</select></label>`;
    }).join('');
    let extra='';
    if(layer.id==='grid') extra=`<div class="opts">${checkbox('border','边界')}${checkbox('fill','风险颜色')}${checkbox('labels','标签')}</div>
      <label class="setting">填充透明度<input type="range" data-option="opacity" min="0" max=".5" step=".01" value="${options.opacity}"><output>${Math.round(options.opacity*100)}%</output></label>
      <div class="layer-key risk-key">${Object.entries(riskGrades).map(([level,{swatch}])=>{
        const total=rows.filter(row=>row.riskLevel===level).length;
        return `<button type="button" data-risk="${level}" aria-pressed="${filter.grid.riskLevel===level}"><i style="background:${swatch}"></i>${level}<span>${total}</span></button>`;
      }).join('')}</div>`;
    if(layer.id==='person') extra=`<div class="opts">${checkbox('tracks','显示预设移动轨迹')}</div>`;
    if(layer.id==='camera') extra=`<div class="opts">${checkbox('cameraNames','显示摄像头名称')}</div>`;
    if(layer.id==='route') extra=`<div class="route-list">${rows.map(row=>`<label><input type="checkbox" data-route="${row.id}"${checked(!hiddenRoutes.has(row.id))}>${escape(row.name)}</label>`).join('')}</div>
      <div class="layer-key">空心圆为起点 · 实心方块为终点</div>`;
    return `<section class="layer${open?' open':''}" data-layer="${layer.id}" style="--layer:${layer.color}">
      <div class="layer-row">
        <input type="checkbox" data-toggle="${layer.id}" aria-label="显示${layer.name}"${checked(activeLayers.has(layer.id))}>
        <button type="button" class="layer-name" data-open="${layer.id}" aria-expanded="${open}" aria-controls="filters-${layer.id}"><span class="caret" aria-hidden="true">${open?'▾':'▸'}</span>${svgIcon(layer.icon)}<span>${layer.name}</span></button>
        <span class="layer-count" title="符合筛选 / 当前楼层总数">${count===rows.length?count:`${count}/${rows.length}`}</span>
        <button type="button" class="only" data-only="${layer.id}" aria-label="仅显示${layer.name}">仅此层</button></div>
      <div class="layer-filters" id="filters-${layer.id}"${open?'':' hidden'}>${fields}${extra}</div></section>`;
  }).join('');
}
function updateCounts(){
  for(const element of panel.querySelectorAll('.layer')){
    const rows=records.filter(row=>row.type===element.dataset.layer&&row.floorId===state().floor.floorId&&visibleOnMap(row));
    const count=rows.filter(filtered).length;
    element.querySelector('.layer-count').textContent=count===rows.length?count:`${count}/${rows.length}`;
  }
}
function updateChecks(){
  for(const checkbox of panel.querySelectorAll('[data-toggle]'))checkbox.checked=activeLayers.has(checkbox.dataset.toggle);
}
panel.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.risk){
    const risk=button.dataset.risk;
    filter.grid.riskLevel=filter.grid.riskLevel===risk?'':risk;
    activeLayers.add('grid');
    renderLayers();refresh();
    panel.querySelector(`[data-risk="${risk}"]`)?.focus({preventScroll:true});
  }else if(button.dataset.open){
    expanded=expanded===button.dataset.open?null:button.dataset.open;
    renderLayers();
    panel.querySelector(`[data-open="${button.dataset.open}"]`).focus({preventScroll:true});
  }else if(button.dataset.only){
    const type=button.dataset.only;
    activeLayers.clear();activeLayers.add(type);expanded=type;
    renderLayers();refresh();
    panel.querySelector(`[data-only="${type}"]`).focus({preventScroll:true});
  }
});
panel.addEventListener('change',event=>{
  const {toggle,filter:key,option,route}=event.target.dataset;
  const value=event.target.checked;
  if(toggle){
    if(value)activeLayers.add(toggle);else activeLayers.delete(toggle);
  }else if(key)filter[event.target.closest('.layer').dataset.layer][key]=event.target.value;
  else if(route){
    if(value)hiddenRoutes.delete(route);else hiddenRoutes.add(route);
  }else if(option&&option!=='opacity')options[option]=value;
  updateCounts();refresh();
  if(key==='riskLevel')for(const chip of panel.querySelectorAll('[data-risk]')){
    chip.setAttribute('aria-pressed',String(chip.dataset.risk===event.target.value));
  }
});
panel.addEventListener('input',event=>{
  if(event.target.dataset.option!=='opacity')return;
  options.opacity=Number(event.target.value);
  event.target.nextElementSibling.value=Math.round(options.opacity*100)+'%';
  redraw();
});
$('show-all').onclick=()=>{for(const layer of layers)activeLayers.add(layer.id);updateChecks();refresh();};
$('hide-all').onclick=()=>{activeLayers.clear();updateChecks();refresh();};
$('panel-toggle').onclick=()=>{
  const hidden=document.querySelector('.workspace').classList.toggle('panel-hidden');
  $('panel-toggle').setAttribute('aria-expanded',String(!hidden));
};

const level = row=>row.floorId.split('_').at(-1);
const coord = position=>position.map(value=>Number(value).toFixed(2)).join(' / ');
const fieldsFor={
  grid:row=>[['风险等级',row.riskLevel],['责任人',row.responsiblePerson],['责任部门',row.department],['面积',row.area+' m²'],['说明',row.description]],
  alarm:row=>[['设备类型',row.category],['安装位置',row.location],['最近维护',row.maintenance],['模拟报警事件',row.status==='报警'&&eventById.has(row.eventId)?row.eventId+' · '+eventById.get(row.eventId).occurredAt:null]],
  person:row=>[['人员类型',row.category],['所属部门',row.department],['定位时间',row.locatedAt],['预设轨迹',row.track?`${row.track.length} 个位置`:'无']],
  camera:row=>[['摄像头类型',row.category],['安装位置',row.location],['监控区域',row.coverage],['模拟地址',row.videoAddress]],
  supply:row=>[['物资类别',row.category],['存放位置',row.location],['库存数量',row.stock+' '+row.unit],['最近检查',row.inspectedAt]],
  route:row=>[['路线类型',row.category],['起点',row.start+' · '+coord(row.coordinates[0])],['终点',row.end+' · '+coord(row.coordinates.at(-1))],['说明',row.notes]],
  work:row=>[['作业类型',row.category],['许可单号',row.permitNumber||null],['作业位置',row.location],['负责人',row.owner],['作业人数',row.crew],['开始时间',row.startsAt],['结束时间',row.endsAt],['风险等级',row.riskLevel]],
};
const entry = row=>`<button type="button" class="result" data-object="${row.id}">${escape(row.name)}<small>${row.id} · ${byType.get(row.type).name} · ${level(row)}</small></button>`;
function syncWorkshopLink(key){
  const link=document.querySelector('.workshop-link');
  if(!link)return;
  const query=alarmEvents.some(e=>e.deviceId===key)
    ? 'object='+encodeURIComponent(key)
    : 'view=floor&floor='+state().floor.level[0];
  link.href='../../workshop/?'+query;
}
syncWorkshopLink();
function showDetails(rows){
  shown=rows;
  const detail=$('detail');
  options.selected=rows.length===1?rows[0].id:null;
  syncWorkshopLink(options.selected);
  detail.hidden=!rows.length;
  if(!rows.length){
    detail.replaceChildren();
    redraw();return;
  }
  const [row]=rows;
  const header=`<div class="detail-head"><span>${rows.length===1?byType.get(row.type).name:'同一位置附近'} · 演示</span><button type="button" data-detail="close" aria-label="关闭详情">×</button></div>`;
  if(rows.length>1){
    detail.innerHTML=header+`<h2>${rows.length} 个可选对象</h2>`+rows.map(entry).join('');
  }else{
    const fields=[
      ['编号',row.id],['状态',row.status],['建筑 / 楼层',building.name+' / '+level(row)],
      ['所在网格',!row.gridId?'未划入网格':row.gridId===row.id?row.id:row.gridId+' · '+(byId.get(row.gridId)?.name??'')],
      ...fieldsFor[row.type](row),['相对坐标 (m)',coord(row.position)],
    ].filter(([,value])=>value!==undefined&&value!==null);
    const actions=row.type==='camera'?'<button class="action" type="button" data-detail="preview">打开模拟预览</button>':'';
    const linked=row.type!=='grid'&&byId.has(row.gridId)&&visibleOnMap(byId.get(row.gridId))?'<button class="action" type="button" data-detail="grid">查看所属网格</button>':'';
    const grade=row.riskLevel&&riskGrades[row.riskLevel];
    detail.innerHTML=header+`<h2>${escape(row.name)}</h2><dl>${fields.map(([name,value])=>`<dt>${name}</dt><dd>${grade&&name==='风险等级'?`<i class="risk-dot" style="background:${grade.swatch}"></i>`:''}${escape(value)}</dd>`).join('')}</dl>`+actions+linked+``;
  }
  redraw();
}

async function focusRecord(row){
  if(!row||!visibleOnMap(row))return;
  const request=++locateRequest;
  activeLayers.add(row.type);filter[row.type]={};hiddenRoutes.delete(row.id);
  expanded=row.type;renderLayers();refresh();
  const span=row.type==='route'?
    Math.max(75,Math.abs(row.coordinates.at(-1)[0]-row.coordinates[0][0])*1.25):row.type==='grid'?75:52;
  const focusPoint=row.type==='route'?row.coordinates[0].map((value,index)=>(value+row.coordinates.at(-1)[index])/2):row.position;
  if(await locate(row.floorId,focusPoint,span)&&request===locateRequest)showDetails([row]);
}
$('detail').onclick=event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.object){showDetails([byId.get(button.dataset.object)]);return;}
  switch(button.dataset.detail){
    case 'close': showDetails([]);break;
    case 'preview': preview(shown[0]);break;
    case 'grid': focusRecord(byId.get(shown[0].gridId));break;
  }
};

function renderSearch(){
  const query=$('search').value.trim().toLocaleLowerCase();
  const results=$('search-results');
  results.hidden=!query;
  match=query?records.filter(row=>visibleOnMap(row)&&[row.id,row.name,row.gridId,row.category].some(value=>value?.toLocaleLowerCase().includes(query)))
    .sort((a,b)=>Number(b.id.toLocaleLowerCase()===query)-Number(a.id.toLocaleLowerCase()===query)).slice(0,12):[];
  results.innerHTML=match.length?match.map(entry).join(''):'<p>未找到匹配对象</p>';
}
function searchPick(row){
  $('search').value='';
  $('search-results').hidden=true;
  focusRecord(row);
}
$('search').addEventListener('input',renderSearch);
$('search').addEventListener('focus',renderSearch);
$('search').addEventListener('keydown',event=>{
  if(event.key==='Enter'&&match.length){event.preventDefault();searchPick(match[0]);}
  if(event.key==='ArrowDown'&&match.length){event.preventDefault();$('search-results').querySelector('button')?.focus();}
  if(event.key==='Escape')$('search-results').hidden=true;
});
$('search-results').addEventListener('click',event=>{
  const result=event.target.closest('[data-object]');
  if(result)searchPick(byId.get(result.dataset.object));
});
document.addEventListener('pointerdown',event=>{
  if(!event.target.closest('.search,.search-results'))$('search-results').hidden=true;
});

async function preview(row){
  const request=++previewRequest;
  const dialog=$('preview'),canvas=$('preview-canvas'),ctx=canvas.getContext('2d'),description=$('preview-description');
  const {floor}=state();
  ctx.fillStyle='#111c25';ctx.fillRect(0,0,canvas.width,canvas.height);
  description.textContent=row.name+' · '+row.status+' · 正在读取图示';
  dialog.showModal();
  try{
    const image=new Image();
    image.src=floor.planImage.replace('.png','.webp');
    const response=await fetch(floor.plan);
    if(!response.ok)throw new Error('无法读取投影参数');
    const camera=await response.json();
    await image.decode();
    if(!dialog.open||request!==previewRequest)return;
    const [x,y]=project(camera,row.position);
    const width=550,height=width*canvas.height/canvas.width;
    const sx=Math.min(image.naturalWidth-width,Math.max(0,x-width/2));
    const sy=Math.min(image.naturalHeight-height,Math.max(0,y-height/2));
    ctx.drawImage(image,sx,sy,width,height,0,0,canvas.width,canvas.height);
    description.textContent=row.name+' · '+row.status+' · 本楼层底图局部，仅作预览交互示意';
  }catch{
    if(dialog.open&&request===previewRequest)description.textContent=row.name+' · 模拟静态画面暂不可用';
  }
}
$('close-preview').onclick=()=>$('preview').close();

mapEvents.addEventListener('frame',event=>redraw(event.detail));
mapEvents.addEventListener('change',()=>{
  const floor=state().floor.floorId;
  if(floor!==lastFloor){showDetails([]);lastFloor=floor;}
  renderLayers();refresh();
});
mapEvents.addEventListener('pick',event=>showDetails(overlay.hit(event.detail)));
mapEvents.addEventListener('hover',({detail:point})=>{
  const candidates=overlay.hit(point);
  const tip=$('tooltip');
  tip.hidden=!candidates.length;
  if(!candidates.length)return;
  const [row]=candidates;
  tip.textContent=candidates.length>1?`${candidates.length} 个对象 · 点击选择`:
    row.name+'\n'+row.id+' · '+(row.riskLevel??row.status);
  tip.style.left=Math.max(2,Math.min(point[0]+13,stage.clientWidth-tip.offsetWidth-5))+'px';
  tip.style.top=Math.max(2,Math.min(point[1]+14,stage.clientHeight-tip.offsetHeight-5))+'px';
});
function syncRecords(){
  const ids=shown.map(row=>row.id);
  records=readRecords();
  byId=new Map(records.map(row=>[row.id,row]));
  renderLayers();refresh();
  if(ids.length)showDetails(ids.map(id=>byId.get(id)).filter(row=>visible.includes(row)));
  if(!$('search-results').hidden)renderSearch();
}
watchRecords(syncRecords);
window.addEventListener('pageshow',event=>{if(event.persisted)syncRecords();});

const linkedId=new URLSearchParams(location.search).get('object');
if(linkedId){
  mapEvents.addEventListener('frame',()=>focusRecord(byId.get(linkedId)),{once:true});
}
renderLayers();refresh();
