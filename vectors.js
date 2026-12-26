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
function vectorPath(w){
  const pts=anchors(w),[a,b]=pts;
  if(w.route==='line')return 'M'+pts.map(vecXY).join(' L');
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
  for(const type of new Set(targets.map(w=>w.free?'vector':'wire')))rememberTool(type,patch);
}
function syncVectorStyle(targets){
  const w=targets[0];
  if(!w)return;
  cpSetSwatch('wire-color',w.color||'#c8c8d8');
  vectorEl('wire-width').value=w.width||1.5;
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
    renderWires();syncWireTools();scheduleDraft();
  };
}
function drawVectorControls(){
  if(vectorMode)return;
  vectorOverlay.replaceChildren();
  if(currentTool!=='select'||selectedWireIds.size!==1||placing)return;
  const w=vectorDrag?.draft||selectedConnections()[0];
  if(!w)return;
  const pts=anchors(w),last=pts.length-1;
  if(['orthogonal','smart'].includes(w.route)){
    const corners=vectorCorners(w,pts);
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
  if(kind==='move')g.draft=shiftVector(w,delta.x,delta.y);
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
  const repaint=!!vectorDrag?.w;
  vectorMode='';penDraft=null;vectorDrag=null;
  vectorEl('vector-button').classList.remove('active');
  vectorEl('vector-hint').hidden=true;
  canvasWrap.classList.remove('vector-mode');
  vectorOverlay.replaceChildren();
  if(repaint)renderWires();
}
function makeVector(points,route,handles){
  const v={...toolPrefs('vector'),layer:activeLayer,route,free:[points[0],points.at(-1)]};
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
  const width=vectorEl('wire-width');
  for(const n of [1,1.5,2,3,4,6,8,12,16])width.add(new Option(n+' px',n));
  for(const key of ['color','width']){
    const input=vectorEl('wire-'+key);
    input.addEventListener(key==='color'?'cp-change':'change',e=>{
      const targets=selectedConnections(),value=key==='color'?e.detail:+input.value;
      if(!targets.length || targets.every(w=>w[key]===value))return;
      // The shared color picker already records one undo entry per gesture.
      if(key==='width')saveUndo();
      for(const w of targets)w[key]=value;
      rememberVectorStyle(targets,{[key]:value});renderWires();scheduleDraft();
      if(key==='width')input.blur();
    });
  }
  vectorEl('reset-path').onclick=()=>{
    saveUndo();
    for(const w of selectedConnections()){delete w.via;delete w.handles}
    renderWires();syncWireTools();scheduleDraft();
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
      renderWires();syncWireTools();scheduleDraft();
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
