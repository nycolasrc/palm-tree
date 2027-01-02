// Coordinates are in board space. Handles are offsets from their own anchor,
// so moving an endpoint keeps its tangent. Only mouseup commits a draft.
let vectorMode='', vectorDrag=null, penDraft=null;
const vectorEl=id=>document.getElementById(id);
const vectorOverlay=vectorEl('vector-overlay');
const vecAdd=(p,d)=>({x:p.x+d.x,y:p.y+d.y});
const vecDiff=(p,q)=>({x:p.x-q.x,y:p.y-q.y});
const vecMid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const vecXY=p=>p.x+','+p.y;
function vectorPoint(e){
  const r=canvasWrap.getBoundingClientRect();
  return screenToWorld(e.clientX-r.left,e.clientY-r.top);
}
function shiftVector(w,x,y){
  const copy=structuredClone(w);
  for(const p of [...copy.free||[],...copy.via||[]]){p.x+=x;p.y+=y}
  return copy;
}
function anchors(w){
  const [a,b]=w.free||[getPortPos(w.from,w.fromSide),getPortPos(w.to,w.toSide)];
  return [a,...w.via||[],b];
}
function vectorCorners(w,points){
  if(!w.via?.length)return orthogonalPoints(w,points[0],points[1]);
  const out=[points[0]];
  for(const p of points.slice(1)){
    const q=out.at(-1);
    if(p.x!==q.x && p.y!==q.y)out.push({x:p.x,y:q.y});
    out.push(p);
  }
  return out;
}
function tangent(w,points,i,key){
  const p=points[i],delta=w.handles?.[i]?.[key];
  if(delta)return vecAdd(p,delta);
  const next=points[i+(key==='out'?1:-1)];
  const d=Math.max(24,Math.hypot(next.x-p.x,next.y-p.y)*.45);
  if(!w.free && (!i||i===points.length-1)){
    const side=i?orientedSide(wireEndpoint(w.to),w.toSide):orientedSide(wireEndpoint(w.from),w.fromSide);
    return {x:p.x+(side==='right'?d:side==='left'?-d:0),y:p.y+(side==='bottom'?d:side==='top'?-d:0)};
  }
  if(!i || i===points.length-1)return {x:p.x+Math.sign(next.x-p.x||1)*d,y:p.y};
  const k=key==='out'?1/6:-1/6;
  return {x:p.x+(points[i+1].x-points[i-1].x)*k,y:p.y+(points[i+1].y-points[i-1].y)*k};
}
function isSmartRoute(w){
  return w.route==='smart'||w.route==='smartCurve';
}
// Each fillet stays within the routing clearance. Adjacent bends share
// at most half of their common segment, even on very short connections.
function curvedDetour(points){
  let d='M'+vecXY(points[0]);
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],p=points[i],b=points[i+1];
    const left=Math.hypot(a.x-p.x,a.y-p.y),right=Math.hypot(b.x-p.x,b.y-p.y);
    const radius=Math.min(32,left/2,right/2);
    if(!radius)continue;
    const toward=(q,len,k)=>vecXY({x:p.x+(q.x-p.x)*radius*k/len,y:p.y+(q.y-p.y)*radius*k/len});
    d+=' L'+toward(a,left,1)+' C'+toward(a,left,.448)+' '+toward(b,right,.448)+' '+toward(b,right,1);
  }
  return d+' L'+vecXY(points.at(-1));
}
function vectorPath(w){
  const pts=anchors(w),[a,b]=pts;
  if(w.route==='line')return 'M'+pts.map(vecXY).join(' L');
  if(w.route==='smartCurve'){
    const route=vectorCorners(w,pts);
    return route?curvedDetour(route):vectorPath({...w,route:'',handles:null});
  }
  if(['orthogonal','smart'].includes(w.route))return 'M'+vectorCorners(w,pts).map(vecXY).join(' L');
  if(!w.free && !w.handles && pts.length===2)
    return cubicPath(a.x,a.y,b.x,b.y,orientedSide(wireEndpoint(w.from),w.fromSide),orientedSide(wireEndpoint(w.to),w.toSide));
  let d='M'+vecXY(a);
  for(let i=1;i<pts.length;i++){
    d+=' C'+vecXY(tangent(w,pts,i-1,'out'))+' '+vecXY(tangent(w,pts,i,'in'))+' '+vecXY(pts[i]);
  }
  return d;
}
function rememberVectorStyle(targets,patch){
}
function syncVectorStyle(targets){
  const w=targets[0];
  if(!w)return;
  cpSetSwatch('wire-color',w.color||'#c8c8d8');
  const mixed=targets.some(t=>(t.width||1.5)!==(w.width||1.5));
  vectorEl('wire-width').textContent=mixed?'Várias':(w.width||1.5)+' px';
  for(const b of vectorEl('width-menu').children)b.setAttribute('aria-pressed',!mixed && +b.value===(w.width||1.5));
  vectorEl('reset-path').hidden=!targets.some(t=>t.via?.length||t.handles);
}
function vectorSvg(tag,attrs){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  vectorOverlay.append(el);
  return el;
}
function handle(w,p,kind,i,hint){
  const dot=vectorSvg('circle',{cx:p.x,cy:p.y,r:(kind==='anchor'?5:4)/viewScale,class:'vector-grip '+kind,'data-index':i});
  const title=document.createElementNS(dot.namespaceURI,'title');
  title.textContent=hint;dot.append(title);
  dot.onmousedown=e=>{
    if(e.button!==0)return;
    e.preventDefault();e.stopPropagation();beginVectorDrag(e,w,kind,i);
  };
  dot.ondblclick=e=>{e.stopPropagation();editLink(w,e.clientX,e.clientY)};
  dot.oncontextmenu=e=>{
    e.preventDefault();e.stopPropagation();
    if(kind!=='anchor'||i===0||i>=(w.via?.length||0)+1)return;
    saveUndo();w.via.splice(i-1,1);w.handles?.splice(i,1);
    renderWires();syncWireTools();syncPrecision();scheduleDraft();
  };
}
function drawVectorControls(){
  if(vectorMode)return;
  vectorOverlay.replaceChildren();
  if(currentTool!=='select'||selectedWireIds.size!==1||placing)return;
  const w=vectorDrag?.draft||selectedConnections()[0];
  if(!w||w.free&&w.group&&w!==isolated)return;
  const pts=anchors(w),last=pts.length-1;
  if(['orthogonal','smart','smartCurve'].includes(w.route)){
    const corners=vectorCorners(w,pts)||[];
    for(let i=1;i<corners.length;i++){
      const a=corners[i-1],b=corners[i];
      if(Math.hypot(a.x-b.x,a.y-b.y)*viewScale>28)
        handle(w,vecMid(a,b),'segment',i,'Arraste para deslocar este segmento');
    }
  }else for(let i=1;i<=last;i++){
    const a=pts[i-1],b=pts[i];
    let mid=vecMid(a,b);
    if(!w.route){
      const c=tangent(w,pts,i-1,'out'),d=tangent(w,pts,i,'in');
      for(const [p,q,k,j] of [[a,c,'out',i-1],[b,d,'in',i]]){
        vectorSvg('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,class:'vector-guide'});
        handle(w,q,k,j,'Ajustar curva Bézier');
      }
      mid=vecMid(vecMid(vecMid(a,c),vecMid(c,d)),vecMid(vecMid(c,d),vecMid(d,b)));
    }
    handle(w,mid,'insert',i,'Arraste para inserir um ponto');
  }
  pts.forEach((p,i)=>{
    if(w.free||i>0&&i<last)handle(w,p,'anchor',i,i&&i<last?'Arraste para mover ou clique com o botão direito para remover':'Mover extremidade');
  });
}
function beginVectorDrag(e,w,kind,i){
  vectorDrag={w,kind,i,start:vectorPoint(e)};
}
function dragVector(e){
  const g=vectorDrag,p=vectorPoint(e),{kind,w,i}=g;
  if(kind==='create'||kind==='pen'){
    if(kind==='create')g.draft.free[1]=p;
    else{
      const delta=vecDiff(p,g.start);
      g.penHandle={out:delta,in:vecDiff(g.start,p)};
    }
    previewVector(p);return;
  }
  const delta=vecDiff(p,g.start);
  if(!g.draft && Math.hypot(delta.x,delta.y)*viewScale<3)return;
  const copy=structuredClone(w),pts=anchors(copy);
  g.draft=copy;
  if(kind==='move'){
    g.origin??=lineRect(w);
    const [dx,dy]=smartMove([w],delta.x,delta.y,e,delta.x,delta.y,g.origin);
    g.draft=shiftVector(w,dx,dy);
  }
  else if(kind==='anchor'){
    Object.assign(pts[i],p);
  }else if(kind==='insert'){
    (copy.via??=[]).splice(i-1,0,p);
    copy.handles?.splice(i,0,{});
  }else if(kind==='segment'){
    const corners=vectorCorners(w,pts).map(v=>({...v}));
    const a=corners[i-1],b=corners[i],axis=a.x===b.x?'x':'y';
    a[axis]=b[axis]=p[axis];
    if(i===corners.length-1)corners.push(pts.at(-1));
    if(i===1)corners.unshift(pts[0]);
    copy.via=corners.slice(1,-1);
    delete copy.handles;
  }else{
    copy.handles??=pts.map(()=>({}));
    while(copy.handles.length<pts.length)copy.handles.push({});
    copy.handles[i][kind]=vecDiff(p,pts[i]);
  }
  renderWires();
}
function cancelVector(){
  if(vectorDrag?.kind==='move')endPrecisionGesture();
  const repaint=!!vectorDrag?.w;
  vectorMode='';penDraft=null;vectorDrag=null;
  vectorEl('vector-button').classList.remove('active');
  vectorEl('vector-hint').hidden=true;
  canvasWrap.classList.remove('vector-mode');
  vectorOverlay.replaceChildren();
  if(repaint)renderWires();
}
function makeVector(points,route,handles){
  const v={...creationPrefs.line(true),layer:activeLayer,route,free:[points[0],points.at(-1)]};
  if(points.length>2)v.via=points.slice(1,-1);
  if(handles)v.handles=handles;
  return v;
}
function previewVector(p){
  vectorOverlay.replaceChildren();
  let draft=vectorDrag?.draft;
  if(penDraft){
    const points=[...penDraft.points],handles=[...penDraft.handles];
    points.push(vectorDrag?.start||p);handles.push(vectorDrag?.penHandle||{});
    for(const a of points)vectorSvg('circle',{cx:a.x,cy:a.y,r:4/viewScale,fill:'#55cf9b'});
    if(vectorDrag?.penHandle)vectorSvg('line',{x1:vectorDrag.start.x,y1:vectorDrag.start.y,x2:p.x,y2:p.y,class:'vector-guide'});
    if(points.length<2)return;
    draft=makeVector(points,'',handles);
  }
  if(draft)vectorSvg('path',{d:vectorPath(draft),fill:'none',stroke:draft.color||'#63d7a6','stroke-width':draft.width||2,'stroke-dasharray':draft.dashed?'7 5':'none'});
}
function finishVector(v){
  setTool('select');
  if(!v)return;
  saveUndo();clearSelection();
  v.id=wireIdCounter++;wires.push(v);selectedWireIds.add(v.id);
  renderWires();updateStatus();scheduleDraft();
}
function finishPen(){
  if(penDraft?.points.length>=2)finishVector(makeVector(penDraft.points,'',penDraft.handles));
}
function startVector(mode){
  setTool('select');clearSelection();vectorMode=mode;
  vectorEl('vector-menu').hidePopover();
  vectorEl('vector-button').classList.add('active');
  canvasWrap.classList.add('vector-mode');
  const hint=vectorEl('vector-hint');
  hint.hidden=false;
  if(mode==='pen')penDraft={points:[],handles:[]};
  hint.textContent=penDraft?'Clique para marcar · Arraste para curvar · Enter conclui · Esc cancela':'Arraste para criar a linha · Esc cancela';
}

document.addEventListener('DOMContentLoaded',()=>{
  const menu=vectorEl('vector-menu'),button=vectorEl('vector-button');
  for(const [key,label,d] of [
    ['line','Linha reta','M3 20L21 4'],
    ['orthogonal','Linha ortogonal','M3 19V12H21V5'],
    ['curve','Linha curva','M3 19C3 4 21 20 21 5'],
    ['pen','Caneta Bézier','M4 20Q4 4 20 4M4 4H20M4 4V20']
  ]){
    const option=document.createElement('button');
    option.dataset.mode=key;
    option.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'+label;
    option.onclick=()=>startVector(key);
    menu.append(option);
  }
  menu.onbeforetoggle=()=>{
    const r=button.getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(r.left,innerWidth-205))+'px';
    menu.style.top=r.bottom+5+'px';
  };
  document.body.append(vectorEl('vector-hint'));
  installWidthMenu();
  vectorEl('wire-color').addEventListener('cp-change',e=>{
    const targets=selectedConnections();
    if(!targets.length)return;
    for(const w of targets)w.color=e.detail;
    rememberVectorStyle(targets,{color:e.detail});renderWires();scheduleDraft();
  });
  vectorEl('reset-path').onclick=()=>{
    saveUndo();
    for(const w of selectedConnections()){delete w.via;delete w.handles}
    renderWires();syncWireTools();syncPrecision();scheduleDraft();
  };
  window.addEventListener('mousedown',e=>{
    if(e.button!==0||!vectorMode||!canvasWrap.contains(e.target))return;
    e.preventDefault();e.stopImmediatePropagation();
    const start=vectorPoint(e);
    if(penDraft){
      if(e.detail===2 && penDraft.points.length>=2){finishPen();return}
      vectorDrag={kind:'pen',start};
    }else vectorDrag={kind:'create',start,draft:makeVector([start,start],vectorMode==='curve'?'':vectorMode)};
    previewVector(start);
  },true);
  window.addEventListener('mousemove',e=>{
    if(isPanning)return;
    if(vectorDrag)dragVector(e);
    else if(penDraft && canvasWrap.contains(e.target))previewVector(vectorPoint(e));
  },true);
  window.addEventListener('mouseup',e=>{
    const g=vectorDrag;
    if(!g||e.button!==0)return;
    vectorDrag=null;
    if(g.kind==='pen'){
      penDraft.points.push(g.start);penDraft.handles.push(g.penHandle||{});
      previewVector(g.start);
    }else if(g.kind==='create'){
      const end=vectorPoint(e);
      g.draft.free[1]=end;
      const d=vecDiff(end,g.start);
      if(Math.hypot(d.x,d.y)*viewScale>=4)finishVector(g.draft);
      else vectorOverlay.replaceChildren();
    }else if(g.draft && wires.includes(g.w)){
      saveUndo();
      Object.assign(g.w,g.draft);
      if(!g.draft.handles)delete g.w.handles;
      renderWires();syncWireTools();syncPrecision();scheduleDraft();
    }
  },true);
  window.addEventListener('keydown',e=>{
    if(!vectorMode&&!vectorDrag)return;
    if(e.key==='Escape'){setTool('select');drawVectorControls()}
    else if(e.key==='Enter'&&penDraft)finishPen();
    else if(e.key==='Backspace'&&penDraft){
      penDraft.points.pop();penDraft.handles.pop();
      if(penDraft.points.length)previewVector(penDraft.points.at(-1));
      else vectorOverlay.replaceChildren();
    }else if(!canvasWrap.contains(e.target)&&e.target.closest('dialog,input,textarea,select'))return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  window.addEventListener('mousedown',e=>{
    if(vectorMode && !canvasWrap.contains(e.target) && !button.contains(e.target) && !menu.contains(e.target))setTool('select');
  },true);
  window.addEventListener('blur',()=>{if(vectorDrag)setTool('select')});
});

// Keep hover state outside the Tree and its undo history.
let widthPreview=null;
function installWidthMenu(){
  const trigger=vectorEl('wire-width'),menu=vectorEl('width-menu');
  function preview(value){
    if(widthPreview===value)return;
    widthPreview=value;
    renderWires();
  }
  menu.addEventListener('toggle',()=>svgLayer.classList.toggle('preview-width',menu.matches(':popover-open')));
  menu.onbeforetoggle=e=>{
    if(e.newState==='closed'){preview(null);return}
    const rect=trigger.getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(rect.left,innerWidth-160))+'px';
    menu.style.top=rect.bottom+5+'px';
  };
  menu.onmouseleave=()=>preview(null);
  menu.onfocusout=e=>{if(!menu.contains(e.relatedTarget))preview(null)};
  for(const size of [1,1.5,2,3,4,6,8,12,16]){
    const option=document.createElement('button');
    option.value=size;option.textContent=size+' px';
    option.style.setProperty('--sample',size+'px');
    option.onmouseenter=option.onfocus=()=>preview(size);
    option.onmouseleave=()=>preview(null);
    option.onclick=()=>{
      const targets=selectedConnections();
      widthPreview=null;
      menu.hidePopover();
      if(targets.some(w=>(w.width||1.5)!==size)){
        saveUndo();
        for(const w of targets)w.width=size;
        rememberVectorStyle(targets,{width:size});
        scheduleDraft();
      }
      renderWires();syncWireTools();
    };
    menu.append(option);
  }
  window.addEventListener('blur',()=>{if(menu.matches(':popover-open'))menu.hidePopover()});
}

// The path remains intact for picking, labels and anchors. Only the painted
// stroke is shortened. A single dash pattern is shared by SVG and Canvas.
function arrowLayout(w,path,length){
  const width=w.width||1.5;
  const heads=[];
  function head(start){
    const at=d=>path.getPointAtLength(start?d:length-d);
    const node=!w.free && wireEndpoint(start?w.from:w.to);
    const budget=length*(w.direction==='both' ? .48 : .9);
    let offset=0,normal;
    if(node){
      const r=localRect(node);
      const local=d=>{
        const p=at(d);
        return PalmCore.turn({x:p.x-r.x-r.w/2,y:p.y-r.y-r.h/2},node,true);
      };
      const inside=p=>Math.abs(p.x)<r.w/2 && Math.abs(p.y)<r.h/2;
      // A straight line or a manually bent curve can enter the node before
      // its assigned port. Find the visible edge without moving the port.
      let hi=Math.min(1,budget),lo=0;
      if(inside(local(hi))){
        while(hi<budget && inside(local(hi))){lo=hi;hi=Math.min(budget,hi*2)}
        if(!inside(local(hi))){
          for(let i=0;i<12;i++){
            const mid=(lo+hi)/2;
            if(inside(local(mid)))lo=mid;else hi=mid;
          }
          offset=hi;
        }
      }
      const edge=local(offset);
      const horizontal=Math.abs(edge.x)-r.w/2>Math.abs(edge.y)-r.h/2;
      normal=PalmCore.turn({x:horizontal?Math.sign(edge.x):0,y:horizontal?0:Math.sign(edge.y)},node);
    }
    const tip=at(offset);
    const size=Math.min(Math.max(11,width*2.35),budget-offset);
    const trim=size*.83;
    const base=at(offset+trim);
    let dx=base.x-tip.x,dy=base.y-tip.y;
    if(normal){
      const lift=Math.max(0,size*.48-(dx*normal.x+dy*normal.y));
      dx+=normal.x*lift;dy+=normal.y*lift;
    }
    const distance=Math.hypot(dx,dy)||1;
    const ux=dx/distance,uy=dy/distance;
    const half=Math.max(width*1.12,size*.5);
    const x=tip.x+ux*size,y=tip.y+uy*size;
    heads.push({d:'M'+vecXY(tip)+' L'+(x-uy*half)+','+(y+ux*half)+' L'+(x+uy*half)+','+(y-ux*half)+' Z'});
    return offset+trim;
  }
  const first=['both','start'].includes(w.direction)?head(true):0;
  const last=['both','end'].includes(w.direction)?head(false):0;
  const span=length-first-last;
  const pattern=[0,first];
  if(w.dashed){
    const count=Math.max(1,Math.min(10000,Math.round((span+5)/12)));
    const dash=(span-(count-1)*5)/count;
    for(let i=1;i<count;i++)pattern.push(dash,5);
    pattern.push(dash,last+1);
  }else pattern.push(span,last+1);
  return {heads,pattern};
}
