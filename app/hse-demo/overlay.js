import { contains, layers, riskGrades } from './data.js';

const icons = {
  grid:'M3 3h18v18H3zM3 10h18M11 3v18',
  alarm:'M12 3l10 17H2zM12 9v4m0 3v1',
  person:'M15 6a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM5 20v-2a7 7 0 0 1 14 0v2',
  camera:'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  supply:'M3 6l9-4 9 4v12l-9 4-9-4zM3 6l9 4 9-4m-9 4v12',
  route:'M4 19h9a4 4 0 0 0 0-8H8a3 3 0 0 1 0-6h12m-4-4 4 4-4 4',
  work:'M2 18h20m-3-2v-2a7 7 0 0 0-14 0v2m7-10v6',
  flame:'M13 2c2 5 0 5 3 8l2-2c6 7 1 14-6 14S2 16 5 11c0 3 2 4 3 4-1-7 4-7 5-13z',
  gas:'M3 7h10c4 0 4-5 0-5M2 12h16c4 0 4 5 0 5M3 17h7c4 0 4 5 0 5',
  smoke:'M4 18h16M7 15c2-1 2-3 0-5s-2-4 0-5m5 10c2-1 2-4 0-6s-2-4 0-6m5 12c2-1 2-3 0-5s-2-4 0-5',
  heat:'M9 4a3 3 0 1 1 6 0v9a5 5 0 1 1-6 0zM12 8v8',
  hand:'M5 5h14v14H5zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  siren:'M6 19h12v-6a6 6 0 0 0-12 0zm6-17v3M3 7l2 2m16-2-2 2',
  water:'M12 3c-1 4-7 8-7 13a7 7 0 0 0 14 0c0-5-6-9-7-13z',
  shield:'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6',
  tank:'M8 6h8v14H8zm3-4h2v4m-4-2h6',
  aid:'M3 6h18v14H3zM9 6V3h6v3m-3 4v6m-3-3h6',
  tool:'M15 3l-3 3 1 4 4 1 4-3c1 4-2 8-6 8h-2l-5 5-4-4 5-5v-2c0-4 3-7 6-7z',
  height:'M7 21V4m10 17V4M7 7h10M7 12h10m-10 5h10',
  space:'M3 20v-7a9 9 0 0 1 18 0v7zM6 20v-5a6 6 0 0 1 12 0v5',
  electric:'M13 2L5 14h6l-1 8 9-12h-6z',
  lift:'M12 2v8m0 0c4 0 6 4 3 7-3 3-8 0-7-3m1 4-5 3m11-3 5 3',
};
const categoryIcons = {
  可燃气体探测器:'flame',有毒气体探测器:'gas',烟雾探测器:'smoke',温度探测器:'heat',手动报警按钮:'hand',声光报警器:'siren',
  消防器材:'flame',防护装备:'shield',空气呼吸器:'tank',急救设备:'aid',泄漏处置装备:'water',应急救援工具:'tool',其他应急物资:'supply',
  动火作业:'flame',高处作业:'height',受限空间作业:'space',临时用电:'electric',吊装作业:'lift',其他特殊作业:'work',
};
const people = {'普通作业人员':'#37ddc3','管理人员':'#a6e3a4','ERC人员':'#e2b3ff','ERT应急人员':'#82e2ff','外来承包商人员':'#ffe4a5'};
const layerColors = Object.fromEntries(layers.map(layer => [layer.id,layer.color]));
const paths = Object.fromEntries(Object.entries(icons).map(([key,value]) => [key,new Path2D(value)]));
export const svgIcon = name => `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
const alarm = record => record.status === '报警';
const alertStatus = record => ['故障','离线','库存不足','待检'].includes(record.status);
const routeColors = {'常规疏散路线':'#0b8d72','应急备用路线':'#266eae','特定区域疏散路线':'#9a4ab0'};

export function createOverlay(canvas) {
  const ctx = canvas.getContext('2d');
  let markers = [], areas = [], lines = [];
  const circle = (x,y,r,fill,border,width=1) => {
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(border){ctx.strokeStyle=border;ctx.lineWidth=width;ctx.stroke();}
  };
  function line(points,closed=false){
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(const point of points.slice(1))ctx.lineTo(...point);
    if(closed)ctx.closePath();
  }
  function label(value,x,y,fill,text,size=11){
    ctx.font=`600 ${size}px "Microsoft YaHei UI",sans-serif`;
    ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(value).width+12;
    ctx.beginPath();ctx.roundRect(x-width/2,y-9,width,18,4);
    ctx.fillStyle=fill;ctx.fill();ctx.fillStyle=text;ctx.fillText(value,x,y);
  }
  function drawGrid(record,frame,options){
    const points=record.boundary.map(frame.project),{edge,rgb}=riskGrades[record.riskLevel],active=options.selected===record.id;
    if(!options.fill&&!options.border&&!options.labels&&!active)return;
    areas.push({points,record});
    line(points,true);
    if(options.fill||active){
      ctx.fillStyle=`rgba(${rgb},${active?Math.max(.36,options.opacity):options.opacity})`;ctx.fill();
    }
    if(options.border||active){
      ctx.strokeStyle=active?'#f8ffff':'#f4fbfbb5';ctx.lineWidth=active?4.5:2.2;ctx.stroke();
      ctx.strokeStyle=edge;ctx.lineWidth=active?2.75:1.15;ctx.stroke();
    }
  }
  function drawRoute(record,frame,options){
    const points=record.coordinates.map(frame.project),color=routeColors[record.category],active=options.selected===record.id;
    lines.push({points,record});
    line(points);ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#f5ffff';ctx.lineWidth=active?7:5;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=active?4.5:2.6;ctx.stroke();
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[a,b]=points[i],angle=Math.atan2(b-y,a-x),length=Math.hypot(a-x,b-y);
      for(let offset=25;offset<length-10;offset+=46){
        ctx.save();ctx.translate(x+Math.cos(angle)*offset,y+Math.sin(angle)*offset);ctx.rotate(angle);
        line([[-4,-4],[1,0],[-4,4]]);ctx.lineWidth=2;ctx.stroke();ctx.restore();
      }
    }
    circle(...points[0],4.7,'#f4fffb',color,2);
    const [x,y]=points.at(-1);
    ctx.beginPath();ctx.roundRect(x-4.5,y-4.5,9,9,2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.4;ctx.stroke();
  }
  function drawMarker(marker,options) {
    const {x,y,items}=marker;
    const record=items[0],active=items.some(item=>item.id===options.selected);
    const multiple=items.length>1,critical=items.some(alarm);
    const color=critical?'#ff7d73':record.type==='person'?people[record.category]:layerColors[record.type];
    const r=multiple?12:10;marker.radius=r;
    if(critical||active)circle(x,y,r+3,critical?'#d84b4b53':'#3a8eec65',critical?'#ad362f':'#236c9c',1.3);
    const queued=!multiple&&record.status==='待开始';
    const finished=!multiple&&record.status==='已结束';
    const running=!multiple&&record.status==='正在作业';
    if(queued)ctx.setLineDash([3,2]);
    circle(x,y,r,critical?'#812328':running?'#493c22':'#122638',finished?'#91a1ae':color,1.35);
    if(queued)ctx.setLineDash([]);
    if(multiple){
      ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(items.length,x,y+.4);
    }else{
      ctx.save();ctx.translate(x-6.6,y-6.6);ctx.scale(.55,.55);
      ctx.strokeStyle=alertStatus(record)||finished?'#bbc2cc':color;
      ctx.lineWidth=2.2;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.stroke(paths[categoryIcons[record.category]??record.type]);ctx.restore();
    }
    if(!critical&&items.some(alertStatus))circle(x+r-1,y-r+1,3.25,'#ffcb63','#152b38',.8);
    if(!multiple&&options.cameraNames&&record.type==='camera')label(record.name,x,y+r+11,'#122638eb','#e0ebff',10);
  }
  function draw(frame,records,options){
    markers=[];areas=[];lines=[];
    if(!frame){ctx.clearRect(0,0,canvas.width,canvas.height);return;}
    const dpr=Math.min(devicePixelRatio||1,2);
    const width=Math.round(frame.width*dpr),height=Math.round(frame.height*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,frame.width,frame.height);
    const grids=records.filter(record=>record.type==='grid').sort((a,b)=>Number(a.id===options.selected)-Number(b.id===options.selected));
    for(const record of grids)drawGrid(record,frame,options);
    for(const record of records)if(record.type==='route')drawRoute(record,frame,options);
    if(options.tracks)for(const record of records)if(record.track){
      line(record.track.map(frame.project));ctx.strokeStyle='#056f6c';ctx.lineWidth=2;
      ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);
    }
    if(options.labels)for(const record of grids){
      const [x,y]=frame.project(record.position),{edge}=riskGrades[record.riskLevel];
      label(record.id,x,y-6,edge,'#fff',10);
      ctx.font='600 11px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#f6ffff';ctx.lineWidth=2.7;ctx.strokeText(record.name,x,y+12);ctx.fillStyle='#193344';ctx.fillText(record.name,x,y+12);
    }
    const pins=records.filter(record=>!['route','grid'].includes(record.type));
    pins.sort((a,b)=>Number(alarm(b))-Number(alarm(a)));
    for(const record of pins){
      const [x,y]=frame.project(record.position);
      if(x< -14||x>frame.width+14||y< -14||y>frame.height+14)continue;
      const cluster=markers.find(mark=>Math.hypot(mark.x-x,mark.y-y)<23);
      if(cluster)cluster.items.push(record);
      else markers.push({x,y,items:[record]});
    }
    for(const mark of markers)drawMarker(mark,options);
  }
  function hit(point) {
    if(!point)return [];
    const nearby=markers.filter(mark=>Math.hypot(point[0]-mark.x,point[1]-mark.y)<=mark.radius+2);
    if(nearby.length)return nearby.flatMap(mark=>mark.items);
    const nearLines=lines.filter(({points})=>points.some((a,i)=>{
      if(i===points.length-1)return false;
      const b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1];
      const fraction=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
      return Math.hypot(point[0]-a[0]-dx*fraction,point[1]-a[1]-dy*fraction)<6;
    }));
    if(nearLines.length)return nearLines.map(item=>item.record);
    const grid=areas.findLast(item=>contains(point,item.points));
    return grid?[grid.record]:[];
  }
  return {draw,hit};
}
