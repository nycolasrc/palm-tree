import type {Point, Rect} from './camera'

interface Pose {angle?:number;flipX?:boolean;flipY?:boolean}
export function turn(p:Point,pose:Pose,inverse=false):Point {
  const rad=(pose.angle||0)*Math.PI/180*(inverse?-1:1)
  const c=Math.cos(rad),s=Math.sin(rad)
  const h=pose.flipX?-1:1, v=pose.flipY?-1:1
  const x=inverse?p.x:p.x*h,y=inverse?p.y:p.y*v
  return {x:(x*c-y*s)*(inverse?h:1),y:(x*s+y*c)*(inverse?v:1)}
}
export function rotatedRect(r:Rect,angle=0):Rect {
  if (!angle) return r
  const rad=angle*Math.PI/180,c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad))
  const w=c*r.w+s*r.h,h=s*r.w+c*r.h
  return {x:r.x+(r.w-w)/2,y:r.y+(r.h-h)/2,w,h}
}
export function unionRects(boxes:Rect[]):Rect {
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity
  for(const r of boxes){
    x=Math.min(x,r.x);y=Math.min(y,r.y)
    right=Math.max(right,r.x+r.w);bottom=Math.max(bottom,r.y+r.h)
  }
  return {x,y,w:right-x,h:bottom-y}
}
type Axis='x'|'y'
const layoutGap=16
function ordered(boxes:Rect[],axis:Axis){
  const cross=axis==='x'?'y':'x'
  return boxes.map((r,i)=>({r,i})).sort((a,b)=>a.r[axis]-b.r[axis] || a.r[cross]-b.r[cross])
}
export function layoutOffsets(boxes:Rect[],axis:Axis,edge:number|'space'){
  const dim=axis==='x'?'w':'h'
  const bounds=unionRects(boxes)
  if(edge!=='space') return boxes.map(r=>bounds[axis]-r[axis]+edge*(bounds[dim]-r[dim]))
  const offsets=boxes.map(()=>0)
  if(boxes.length<2)return offsets
  const sorted=ordered(boxes,axis)
  const available=bounds[dim]-boxes.reduce((sum,r)=>sum+r[dim],0)
  const gap=Math.max(layoutGap,available/(boxes.length-1))
  let next=bounds[axis]
  for(const {r,i} of sorted){
    offsets[i]=next-r[axis]
    next+=r[dim]+gap
  }
  return offsets
}

// Alignment collapses one axis. Keep existing positions on the other axis
// wherever possible, advancing only blocks that would crowd their predecessor.
export function layoutMoves(boxes:Rect[],axis:Axis,edge:number|'space'):Point[]{
  const offsets=layoutOffsets(boxes,axis,edge)
  const moves=offsets.map(d=>axis==='x'?{x:d,y:0}:{x:0,y:d})
  if(edge==='space')return moves
  const cross=axis==='x'?'y':'x',dim=cross==='x'?'w':'h'
  let next=-Infinity
  for(const {r,i} of ordered(boxes,cross)){
    const start=Math.max(r[cross],next)
    moves[i][cross]=start-r[cross]
    next=start+r[dim]+layoutGap
  }
  return moves
}

type Match={delta:number;line:number;gap?:number}
export function guideMatch(box:Rect,others:Rect[],axis:Axis,custom:number[],limit:number){
  const dim=axis==='x'?'w':'h',cross=axis==='x'?'y':'x',span=axis==='x'?'h':'w'
  const start=box[axis],size=box[dim],end=start+size
  let best:Match|undefined
  function offer(delta:number,line:number,gap?:number){
    if(Math.abs(delta)<=limit && (!best || Math.abs(delta)<Math.abs(best.delta))) best={delta,line,gap}
  }
  function align(line:number){
    offer(line-start,line);offer(line-end,line);offer(line-start-size/2,line)
  }
  for(const pos of custom) align(pos)
  const row:Rect[]=[]
  for(const r of others){
    align(r[axis]);align(r[axis]+r[dim]/2);align(r[axis]+r[dim])
    if(r[cross]<=box[cross]+box[span] && r[cross]+r[span]>=box[cross]) row.push(r)
  }
  row.sort((a,b)=>a[axis]-b[axis])
  for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i],left=a[axis]+a[dim],right=b[axis],gap=right-left
    if(gap<0) continue
    if(gap>=size){
      const space=(gap-size)/2
      offer(left+space-start,left+space,space)
    }
    const after=right+b[dim]+gap,before=a[axis]-gap
    offer(after-start,after,gap);offer(before-end,before,gap)
  }
  return best
}
