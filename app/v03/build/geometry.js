export const dot = (a, b) => a.reduce((result, value, i) => result + value * b[i], 0)
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
export const toWorld = (m,p) => [0,1,2].map(i => m[12+i] + m[i]*p[0] + m[i+4]*p[1] + m[i+8]*p[2])
export const toLocal = (m,p) => [0,4,8].map(j => m[j]*(p[0]-m[12])+m[j+1]*(p[1]-m[13])+m[j+2]*(p[2]-m[14]))
export const corners = ([min,max]) => [min[0],max[0]].flatMap(x => [min[1],max[1]].flatMap(y => [min[2],max[2]].map(z => [x,y,z])))
export const rounded = (number, precision=3) => +number.toFixed(precision)

export function makeCamera(bounds, heading, pitch, width, height, padding = .06) {
  const h = heading*Math.PI/180, p = pitch*Math.PI/180
  const right = [Math.cos(h), -Math.sin(h), 0]
  const direction = [Math.sin(h)*Math.cos(p), Math.cos(h)*Math.cos(p), Math.sin(p)]
  const up = cross(right, direction)
  const points = corners(bounds)
  const limits = [right,up,direction].map(axis => {
    const values = points.map(point => dot(point,axis))
    return [Math.min(...values), Math.max(...values)]
  })
  const [r,u,d] = limits.map(([a,b]) => (a+b)/2)
  const target = right.map((value,i)=> r*value+u*up[i]+d*direction[i])
  const span = Math.max((limits[0][1]-limits[0][0]), (limits[1][1]-limits[1][0])*width/height) / (1-padding*2)
  const scale = width/span
  const distance = Math.max(300,span*2)
  return {
    width,height,heading,pitch,projection:'orthographic',
    orthographicWidth:span, orthographicHeight:span*height/width,
    cameraPosition:target.map((value,i)=>value-direction[i]*distance),
    target,direction,right,up,
    coefficients: [[...right.map(v=>v*scale),width/2-scale*dot(target,right)],
      [...up.map(v=>-v*scale),height/2+scale*dot(target,up)]],
  }
}
export function project(camera, point) {
  return camera.coefficients.map(row => dot(row, [...point,1]))
}

export function alignToRaster(camera, observed, localToECEF) {
  const multiply = (matrix, point) => [0,1,2,3].map(i =>
    matrix[i]*point[0]+matrix[i+4]*point[1]+matrix[i+8]*point[2]+matrix[i+12]*point[3])
  const clip = point => multiply(observed.projectionMatrix, multiply(observed.viewMatrix, point))
  const origin = clip([...localToECEF.slice(12,15), 1])
  const axes = [0,4,8].map(column => clip([...localToECEF.slice(column,column+3), 0]))
  const coefficients = [0,1].map((row) => {
    const halfSize = (row===0 ? camera.width : -camera.height)/2
    return [...axes.map(axis=>axis[row]*halfSize/origin[3]),
      Math.abs(halfSize)+origin[row]*halfSize/origin[3]]
  })
  return {...camera, coefficients}
}

export function unproject(camera, [x,y], z) {
  const [a,b] = camera.coefficients
  x -= a[2]*z+a[3]
  y -= b[2]*z+b[3]
  const d = a[0]*b[1]-a[1]*b[0]
  return [(x*b[1]-a[1]*y)/d,(a[0]*y-x*b[0])/d,z]
}

function distanceToSegment(point,a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1]
  const fraction = dx || dy ? Math.min(1,Math.max(0,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy))) : 0
  return Math.hypot(point[0]-a[0]-dx*fraction,point[1]-a[1]-dy*fraction)
}
function simplify(points,tolerance) {
  const start=points[0],last=points.at(-1)
  let far=0, index=0
  for(let i=1;i<points.length-1;i++){
    const distance=distanceToSegment(points[i],start,last)
    if(distance>far){far=distance;index=i}
  }
  if(far<=tolerance)return [start,last]
  return [...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)]
}
export function polygonArea(ring) {
  return .5*ring.reduce((area,[x,y],i)=>{
    const next=ring[(i+1)%ring.length]
    return area+x*next[1]-y*next[0]
  },0)
}

// Union the occupied grid cells by tracing their directed boundary edges. The left turn
// at a shared corner keeps diagonally adjacent areas separate. Holes are wound the other way.
export function traceMask(mask,width,height,startX,startY,cell,tolerance=.7,minimum=0) {
  const row=width+1, outgoing=new Map()
  const edge=(a,b)=>{
    if(!outgoing.has(a))outgoing.set(a,[])
    outgoing.get(a).push(b)
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x
    if(!mask[i])continue
    const q=y*row+x
    if(!y || !mask[i-width])edge(q,q+1)
    if(x===width-1 || !mask[i+1])edge(q+1,q+1+row)
    if(y===height-1 || !mask[i+width])edge(q+1+row,q+row)
    if(!x || !mask[i-1])edge(q+row,q)
  }
  const rings=[]
  const compass=[1,row,-1,-row]
  while(outgoing.size){
    const first=outgoing.keys().next().value
    let previous,current=first
    const points=[]
    do{
      points.push([startX+(current%row)*cell,startY+Math.floor(current/row)*cell])
      const options=outgoing.get(current)
      const prior=compass.indexOf(current-previous)
      const preferred=options.indexOf(current+compass[(prior+1)%4])
      const next=options.splice(preferred<0?0:preferred,1)[0]
      if(!options.length)outgoing.delete(current)
      previous=current
      current=next
    }while(current!==first)
    const area=polygonArea(points)
    if(Math.abs(area)<minimum)continue
    let count=1
    for(let j=2;j<points.length;j++)if(distanceToSegment(points[j],points[0],points[0])>distanceToSegment(points[count],points[0],points[0]))count=j
    const simple=[...simplify(points.slice(0,count+1),tolerance).slice(0,-1), ...simplify([...points.slice(count),points[0]],tolerance).slice(0,-1)]
    if(simple.length>=3)rings.push({ area: rounded(area), points: simple.map(point=>point.map(value=>rounded(value))) })
  }
  return rings.sort((a,b)=>Math.abs(b.area)-Math.abs(a.area))
}

export function pathFor(rings, camera, altitude, offset=[0,0]) {
  return rings.map(ring=>'M'+ring.points.map(([x,y])=>project(camera,[x+offset[0],y+offset[1],altitude]).map(n=>rounded(n,1)).join(' ')).join('L')+'Z').join('')
}

export function visibleSides(rings,camera,base,top) {
  const sides=[]
  for(const {points} of rings)for(let i=0;i<points.length;i++){
    const [x,y]=points[i], [rx,ry]=points[(i+1)%points.length]
    const normal=[ry-y,x-rx],length=Math.hypot(...normal)
    if(length<.15||-dot(normal,camera.direction)<=.00001)continue
    const positions=[[x,y,top],[rx,ry,top],[rx,ry,base],[x,y,base]]
    const path='M'+positions.map(point=>project(camera,point).map(value=>rounded(value,1)).join(' ')).join('L')+'Z'
    sides.push({path,normal,length,depth:dot([(x+rx)/2,(y+ry)/2,(base+top)/2],camera.direction)})
  }
  return sides
}
