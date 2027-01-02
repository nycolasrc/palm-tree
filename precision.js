// All dimensions and guide positions live in Tree coordinates.
let treeGuides=[], smartDrag=null, resizeTargets=null, measuring=false;
const precEl=id=>document.getElementById(id);
const precisionPanel=precEl('precision-panel');
const precisionOverlay=precEl('precision-overlay');
const guideLayer=precEl('guide-layer');
const measureLabel=precEl('measure-label');
const formatDim=n=>Math.round(n*100)/100;
const extent=items=>PalmCore.unionRects(items.map(itemRect));

function poseElement(el,n) {
  const f=n.factor||1;
  el.style.transformOrigin='center';
  el.style.translate=f===1?'':((f-1)*50)+'% '+((f-1)*50)+'%';
  el.style.rotate=n.angle?n.angle+'deg':'';
  el.style.scale=(n.flipX?-f:f)+' '+(n.flipY?-f:f);
}
function poseCanvas(ctx,n,x,y) {
  ctx.translate(x,y);
  ctx.rotate((n.angle||0)*Math.PI/180);
  ctx.scale(n.flipX?-1:1,n.flipY?-1:1);
  ctx.translate(-x,-y);
}
function portPoint(n,side) {
  const r=localRect(n),p=PalmCore.port(r,side);
  const x=r.x+r.w/2,y=r.y+r.h/2;
  const v=PalmCore.turn({x:p.x-x,y:p.y-y},n);
  return {x:x+v.x,y:y+v.y};
}
// Hold the opposite corner fixed in world space during a local resize.
function anchorResize(n,x,y,w,h,corner) {
  if(!n.angle&&!n.flipX&&!n.flipY) return;
  const dw=(n.w-w)/2,dh=(n.h-h)/2;
  const v=PalmCore.turn({x:corner.includes('w')?-dw:dw,y:corner.includes('n')?-dh:dh},n);
  n.x=x+(v.x-dw)*(n.factor||1);
  n.y=y+(v.y-dh)*(n.factor||1);
}
function movable(chosen=selection()) {
  const items=chosen.filter(n=>!n.locked);
  const blocks=new Map();
  for(const n of items) {
    const key=n===isolated?n:n.group||n;
    if(!blocks.has(key)) blocks.set(key,[]);
    blocks.get(key).push(n);
  }
  return [...blocks.values()];
}
function changePoints(n,fn) {
  n.points=n.points.map(p=>{
    const tuple=Array.isArray(p);
    const q=fn(tuple?p[0]:p.x,tuple?p[1]:p.y);
    return tuple?[q.x,q.y,...p.slice(2)]:{...p,...q};
  });
}
// Control handles are offsets from anchors, so translation cancels out.
function mapLine(n,source,map,reshape=false){
  const pts=anchors(source);
  let handles=source.handles;
  // Freeze automatic tangents before rotation or non-uniform scaling.
  if(reshape&&!['orthogonal','smart','smartCurve','line'].includes(source.route)){
    handles=pts.map((p,i)=>{
      const pair={};
      if(i)pair.in=vecDiff(tangent(source,pts,i,'in'),p);
      if(i<pts.length-1)pair.out=vecDiff(tangent(source,pts,i,'out'),p);
      return pair;
    });
  }
  const point=p=>map(p.x,p.y);
  n.free=source.free.map(point);
  if(source.via)n.via=source.via.map(point);
  if(handles){
    const origin=map(0,0);
    n.handles=handles.map(pair=>{
      const result={};
      for(const key of ['in','out'])if(pair[key])result[key]=vecDiff(point(pair[key]),origin);
      return result;
    });
  }
}
function shiftItem(n,dx,dy) {
  if(n.free)return mapLine(n,n,(x,y)=>({x:x+dx,y:y+dy}));
  if(n.points) changePoints(n,(x,y)=>({x:x+dx,y:y+dy}));
  else { n.x+=dx; n.y+=dy; }
}
function resizeItem(n,w,h) {
  const r=localRect(n);
  if(n.free){
    const sx=r.w?w/r.w:1,sy=r.h?h/r.h:1;
    return mapLine(n,n,(x,y)=>({x:r.x+(x-r.x)*sx,y:r.y+(y-r.y)*sy}),true);
  }
  if(n.points) {
    const pad=(n.size||2)*2;
    const sx=(w-pad*2)/Math.max(.001,r.w-pad*2),sy=(h-pad*2)/Math.max(.001,r.h-pad*2);
    changePoints(n,(x,y)=>({x:r.x+pad+(x-r.x-pad)*Math.max(.001,sx),y:r.y+pad+(y-r.y-pad)*Math.max(.001,sy)}));
  } else {
    delete n.autoWidth;
    n.w=w/(n.factor||1); n.h=h/(n.factor||1);
  }
}
function commonAngle(items){
  const angle=items[0]?.angle||0;
  return items.every(n=>Math.abs(((n.angle||0)-angle)%360)<1e-9)?angle:null;
}
// The centroid moves with the selection, so applying the inverse rotation
// restores even an asymmetric arrangement without recalculating a new pivot.
function rotationCenter(items){
  let x=0,y=0;
  for(const n of items){
    if(n.points){
      const pts=normPts(n);
      for(const p of pts){x+=p.x/pts.length;y+=p.y/pts.length}
    }else{
      const b=localRect(n);
      x+=b.x+b.w/2;y+=b.y+b.h/2;
    }
  }
  return {x:x/items.length,y:y/items.length};
}
function changePose(items,action,value,center){
  const r=action==='angle'?null:extent(items);
  const {x:cx,y:cy}=r?{x:r.x+r.w/2,y:r.y+r.h/2}:center||rotationCenter(items);
  const pose=action==='angle'?{angle:value}:{[action]:true};
  function map(x,y) {
    const v=PalmCore.turn({x:x-cx,y:y-cy},pose);
    return {x:cx+v.x,y:cy+v.y};
  }
  for(const n of items) {
    if(n.free)mapLine(n,n,map,true);
    else if(n.points)changePoints(n,map);
    else if(items.length>1){
      const b=localRect(n),q=map(b.x+b.w/2,b.y+b.h/2);
      n.x=q.x-b.w/2;n.y=q.y-b.h/2;
    }
    if(action==='angle') n.angle=((n.angle||0)+value)%360;
    else { n.angle=-(n.angle||0); if(!n.free&&!n.points)n[action]=!n[action]; }
  }
}
function canMatchSize(blocks){
  return blocks.length>1&&blocks.every(b=>b.length===1&&(!b[0].free||['w','h'].every(k=>localRect(b[0])[k]>=1)));
}
function syncPrecision() {
  if(precisionPanel.hidden) return;
  const blocks=movable(),items=blocks.flat(),one=items.length===1;
  const r=one?localRect(items[0]):null;
  precEl('prec-size').disabled=!items.some(standardSize);
  const layout=precEl('prec-layout');
  layout.hidden=items.length<2;
  if(!layout.hidden){
    precEl('prec-scope').textContent=blocks.length===1?'Dentro do grupo · posição em px':'Cada grupo ocupa uma célula · posição em px';
    const box=extent(items);
    for(const axis of ['x','y']){
      const field=precEl('prec-'+axis);
      if(document.activeElement!==field)field.value=formatDim(box[axis]);
    }
  }
  const angle=commonAngle(items);
  precEl('prec-zero').disabled=!items.length;
  precEl('prec-angle').placeholder=angle===null?'—':'';
  for(const key of ['w','h','angle']) {
    const field=precEl('prec-'+key);
    field.disabled=key==='angle'?!items.length:!one||!!(items[0].free&&r[key]<1e-7);
    if(document.activeElement!==field) field.value=field.disabled?'':key==='angle'?
      (angle===null?'':formatDim(angle)):formatDim(r[key]);
  }
  precisionPanel.querySelectorAll('[data-action]').forEach(btn=>{
    const action=btn.dataset.action;
    btn.disabled=action==='same'?!canMatchSize(blocks):
      action.includes('space')?blocks.length<3:action.includes(':')?blocks.length<2:!items.length;
  });
  precEl('prec-summary').textContent=!items.length?'Selecione objetos no quadro':one?
    (items[0].free?'Linha livre · dimensões em px':items[0].points?'Traço':'Dimensões locais em px'):items.length+' objetos'+(angle===null?' · ângulos diferentes':'');
}
// A single selected group can be laid out internally without losing its ID.
function arrangeBlocks(blocks,mode,gap,columns){
  const boxes=blocks.map(extent);
  const count=mode==='row'?blocks.length:mode==='column'?1:Math.min(columns,blocks.length);
  const origin=extent(blocks.flat());
  const widths=Array(count).fill(0);
  const heights=Array(Math.ceil(blocks.length/count)).fill(0);
  boxes.forEach(({w,h},i)=>{
    const col=i%count,row=Math.floor(i/count);
    widths[col]=Math.max(widths[col],w);
    heights[row]=Math.max(heights[row],h);
  });
  function offsets(sizes,start){
    return sizes.map(size=>{
      const pos=start;
      start+=size+gap;
      return pos;
    });
  }
  const xs=offsets(widths,origin.x),ys=offsets(heights,origin.y);
  blocks.forEach((block,i)=>{
    const dx=xs[i%count]-boxes[i].x,dy=ys[Math.floor(i/count)]-boxes[i].y;
    block.forEach(n=>shiftItem(n,dx,dy));
  });
}
function precisionAction(action,value) {
  const blocks=movable(),items=blocks.flat();
  if(!items.length||action==='same'&&!canMatchSize(blocks)) return;
  capturePendingUndo();
  if(action==='layout'){
    arrangeBlocks(blocks.length===1?items.map(n=>[n]):blocks,value.mode,value.gap,value.columns);
  }else if(action==='x'||action==='y'){
    const delta=value-extent(items)[action];
    items.forEach(n=>shiftItem(n,action==='x'?delta:0,action==='y'?delta:0));
  }else if(action.includes(':')) {
    const [axis,edge]=action.split(':');
    const moves=PalmCore.layoutMoves(blocks.map(extent),axis,edge==='space'?edge:Number(edge));
    blocks.forEach((block,i)=>block.forEach(n=>shiftItem(n,moves[i].x,moves[i].y)));
  } else if(action==='same') {
    const r=localRect(items[0]);
    items.slice(1).forEach(n=>resizeItem(n,r.w,r.h));
  } else if(action==='w'||action==='h') {
    const r=localRect(items[0]);
    if(!items[0].free && !items[0].points && !items[0].src) {
      delete items[0].autoWidth;
      const n=items[0];
      const min=isBoardNode(n)?(action==='w'?100:40):1;
      n[action]=Math.max(min,value/(n.factor||1));
    } else resizeItem(items[0],action==='w'?value:r.w,action==='h'?value:r.h);
  } else {
    if(action==='angle'&&commonAngle(items)===null){
      for(const n of items)changePose([n],'angle',value-(n.angle||0));
    }else if(action==='angle'||action==='rotate'){
      changePose(items,'angle',action==='rotate'?90:value-(items[0].angle||0));
    }else changePose(items,action,value);
  }
  paintPrecision(items);
  updateStatus();commitPendingUndo();scheduleDraft();
}
function paintPrecision(items){
  for(const n of items) {
    if(n.free||n.points) continue;
    if(n.src) renderBgImage(n.id);
    else {
      const el=precEl(n.id);
      poseElement(el,n);
      el.style.left=n.x+'px';el.style.top=n.y+'px';
      el.style.width=n.w+'px';
      if(n.figure && n.h) el.style.minHeight=n.h+'px';
      else if(n.h) el.style.height=n.h+'px';
    }
  }
  renderWires();redrawAllStrokes();
}

function guideLine(parent,axis,position,el=document.createElement('div')) {
  if(el.parentNode!==parent){
    el.className='precision-line '+axis;
    parent.append(el);
  }
  el.style[axis==='x'?'left':'top']=(position*viewScale+(axis==='x'?viewX:viewY))+'px';
  return el;
}
function showMeasure(e,text) {
  if(measureLabel.hidden)measureLabel.hidden=false;
  const node=measureLabel.firstChild||measureLabel.appendChild(document.createTextNode(''));
  if(node.data!==text)node.data=text;
  // Percentages in translate refer to the label itself. Clamp without a layout read.
  const x=Math.max(4,e.clientX+15),y=Math.max(4,e.clientY+16);
  measureLabel.style.transform=`translate(clamp(4px,100vw - 100% - 8px,${x}px),clamp(4px,100vh - 100% - 8px,${y}px))`;
}
function endPrecisionGesture() {
  precisionOverlay.replaceChildren();
  measureLabel.hidden=true;
  smartDrag=null;resizeTargets=null;
}
function pageRect(p){
  return {x:p.x,y:p.y,w:p.width,h:p.height};
}
function lineRect(w){
  const path=wirePath(w.id);
  if(!path)return PalmCore.unionRects(anchors(w).map(({x,y})=>({x,y,w:0,h:0})));
  const {x,y,width:wBox,height:h}=wireBox(w.id);
  return {x,y,w:wBox,h};
}
function guideTargets(items){
  const moving=new Set(items);
  const targets=allItems().filter(n=>!moving.has(n)&&visibleNode(n)).map(itemRect);
  for(const p of window.pageEditor?.guidePages()||[])if(!moving.has(p))targets.push(pageRect(p));
  for(const w of wires)if(w.free&&!moving.has(w)&&visibleWire(w))targets.push(lineRect(w));
  for(const f of frameBoxes())if(!f.members.some(n=>moving.has(n)))targets.push(f);
  return targets;
}
// Only move the dragged edge. The opposite corner must stay fixed.
function guideCorner(point,targets,e,fallback=point){
  precisionOverlay.replaceChildren();
  measureLabel.hidden=true;
  if(e.ctrlKey||e.metaKey)return point;
  const result={...fallback};
  for(const axis of ['x','y']){
    let best=5/viewScale,line;
    function consider(value){
      const distance=Math.abs(value-point[axis]);
      if(distance<=best){line=value;best=distance}
    }
    for(const g of treeGuides)if(g.axis===axis)consider(g.position);
    if(precEl('smart-guides').checked)for(const r of targets){
      const size=axis==='x'?r.w:r.h;
      for(const ratio of [0,.5,1])consider(r[axis]+size*ratio);
    }
    if(line!=null){result[axis]=line;guideLine(precisionOverlay,axis,line)}
  }
  return result;
}
function resizeHint(e,r,ignore,targets,keepLines=false,standard=false) {
  const labels=['w','h'].map(k=>formatDim(r[k]));
  if(!keepLines)precisionOverlay.replaceChildren();
  if(precEl('smart-guides').checked&&!e.ctrlKey&&!e.metaKey) {
    targets??=(resizeTargets??=guideTargets(ignore));
    for(const [i,k] of ['w','h'].entries()) {
      const axis=i?'y':'x';
      const other=targets.find(n=>Math.abs(n[k]-r[k])*viewScale<1);
      if(other) {
        const b=other;
        guideLine(precisionOverlay,axis,b[axis]);
        guideLine(precisionOverlay,axis,b[axis]+b[k]);
        labels[i]='= '+labels[i];
      }
    }
  }
  showMeasure(e,labels.join(' × ')+' px'+(standard?' · Padrão':''));
}
// The immutable drag origin must survive changes to other elements.
function invalidateGuideTargets() {
  if (smartDrag) smartDrag.others=null;
  resizeTargets=null;
}
function smartMove(items,dx,dy,e,gridX=dx,gridY=dy,origin=null) {
  if(!smartDrag) {
    precisionOverlay.replaceChildren();
    smartDrag={box:origin||extent(items),others:null,lines:{}};
  }
  const {lines}=smartDrag;
  if(e.ctrlKey||e.metaKey){
    lines.x?.remove();
    lines.y?.remove();
    measureLabel.hidden=true;
    return [dx,dy];
  }
  let measure='';
  const enabled=precEl('smart-guides').checked;
  if (enabled) smartDrag.others??=guideTargets(items);
  const {box,others}=smartDrag;
  const r={...box,x:box.x+dx,y:box.y+dy};
  const delta=['x','y'].map((axis,i)=>{
    const custom=treeGuides.filter(g=>g.axis===axis).map(g=>g.position);
    const match=PalmCore.guideMatch(r,enabled?others:[],axis,custom,5/viewScale);
    if(!match){
      lines[axis]?.remove();
      return i?gridY:gridX;
    }
    lines[axis]=guideLine(precisionOverlay,axis,match.line,lines[axis]);
    if(match.gap!=null) measure=(i?'↕ ':'↔ ')+formatDim(match.gap)+' px';
    return (i?dy:dx)+match.delta;
  });
  if(enabled&&items.length&&!measure){
    const x=box.x+delta[0],y=box.y+delta[1];
    let horizontal=Infinity,vertical=Infinity;
    for(const t of others){
      const gx=Math.max(t.x-x-box.w,x-t.x-t.w);
      const gy=Math.max(t.y-y-box.h,y-t.y-t.h);
      if(gy<=0&&gx>0)horizontal=Math.min(horizontal,gx);
      if(gx<=0&&gy>0)vertical=Math.min(vertical,gy);
    }
    const gaps=[];
    if(horizontal*viewScale<=100)gaps.push('↔ '+formatDim(horizontal)+' px');
    if(vertical*viewScale<=100)gaps.push('↕ '+formatDim(vertical)+' px');
    measure=gaps.join(' · ');
  }
  if(measure)showMeasure(e,measure);
  else if(!measureLabel.hidden)measureLabel.hidden=true;
  return delta;
}

function drawCustomGuides(cameraOnly=false) {
  if(cameraOnly===true && guideLayer.childElementCount===treeGuides.length &&
     treeGuides.every((g,i)=>guideLayer.children[i].guide===g)){
    treeGuides.forEach((g,i)=>guideLine(guideLayer,g.axis,g.position,guideLayer.children[i]));
    return;
  }
  if(!treeGuides.length && !guideLayer.childElementCount) return;
  guideLayer.replaceChildren();
  for(const g of treeGuides) {
    const line=guideLine(guideLayer,g.axis,g.position);
    line.guide=g;
    line.title='Arraste para mover · duplo clique para remover';
    line.onmousedown=e=>{
      if(e.button || precisionPanel.hidden) return;
      e.stopPropagation(); e.preventDefault();
      if(e.detail===2) {
        saveUndo();treeGuides.splice(treeGuides.indexOf(g),1);drawCustomGuides();scheduleDraft();return;
      }
      const origin=g.position,axis=g.axis==='x'?'clientX':'clientY';
      capturePendingUndo();
      function move(ev) {
        g.position=origin+(ev[axis]-e[axis])/viewScale;
        line.style[g.axis==='x'?'left':'top']=(g.position*viewScale+(g.axis==='x'?viewX:viewY))+'px';
        showMeasure(ev,formatDim(g.position)+' px');
      }
      function finish() {
        window.removeEventListener('mousemove',move);
        window.removeEventListener('mouseup',finish);
        window.removeEventListener('blur',finish);
        commitPendingUndo();scheduleDraft();
      }
      window.addEventListener('mousemove',move);
      window.addEventListener('mouseup',finish);
      window.addEventListener('blur',finish);
    };
  }
}
function setMeasure(on) {
  measuring=on;
  precEl('prec-ruler').setAttribute('aria-pressed',String(on));
  precEl('canvas-wrap').classList.toggle('measuring',on);
}
function openPrecision(on) {
  if(on && !panel.hidden) layerToggle.click();
  precisionPanel.hidden=!on;
  precEl('precision-open').setAttribute('aria-expanded',String(on));
  guideLayer.classList.toggle('editable',on);
  if(!on) setMeasure(false);
  syncPrecision();
}
precEl('precision-open').onclick=()=>openPrecision(precisionPanel.hidden);
precEl('prec-close').onclick=()=>openPrecision(false);
precEl('prec-ruler').onclick=()=>setMeasure(!measuring);
precisionPanel.onkeydown=e=>{
  if (!e.target.matches('input') && e.key!=='Escape') return;
  e.stopPropagation();
  if(e.key==='Enter') e.target.blur();
  if(e.key==='Escape') {
    if(e.target.matches('input')) { e.target.value=e.target.defaultValue;e.target.blur();syncPrecision(); }
    else openPrecision(false);
  }
};
precisionPanel.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>precisionAction(btn.dataset.action));
precisionPanel.querySelectorAll('[data-layout]').forEach(btn=>btn.onclick=()=>{
  const gap=precEl('prec-gap'),cols=precEl('prec-cols');
  if(!gap.reportValidity()||(btn.dataset.layout==='grid'&&!cols.reportValidity()))return;
  precisionAction('layout',{mode:btn.dataset.layout,gap:gap.valueAsNumber,columns:cols.valueAsNumber});
});
for(const key of ['w','h','angle','x','y']) {
  const field=precEl('prec-'+key);
  field.onchange=()=>{
    if(field.value && field.checkValidity()) precisionAction(key,field.valueAsNumber);
  };
  field.onblur=syncPrecision;
}
for(const axis of ['x','y']) precEl('guide-'+axis).onclick=()=>{
  const p=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
  let position=p[axis];
  while(treeGuides.some(g=>g.axis===axis && Math.abs(g.position-position)*viewScale<4)) position+=24/viewScale;
  saveUndo();treeGuides.push({axis,position});drawCustomGuides();scheduleDraft();
};
precEl('guide-clear').onclick=()=>{
  if(!treeGuides.length) return;
  saveUndo();treeGuides=[];drawCustomGuides();scheduleDraft();
};
window.addEventListener('mouseup',()=>{endPrecisionGesture();syncPrecision()});
window.addEventListener('blur',endPrecisionGesture);
window.addEventListener('keydown',e=>{
  if(e.key==='Escape' && measuring) {setMeasure(false);endPrecisionGesture();}
},true);
window.addEventListener('mousedown',e=>{
  if(e.button || !canvasWrap.contains(e.target) || cropImageId || placing) return;
  if(measuring) {
    e.preventDefault();e.stopImmediatePropagation();
    const rect=canvasWrap.getBoundingClientRect();
    const line=document.createElement('div');
    line.className='measure-segment';
    precisionOverlay.append(line);
    Object.assign(line.style,{left:e.clientX-rect.left+'px',top:e.clientY-rect.top+'px'});
    function move(ev) {
      if(!measuring) return;
      const x=ev.clientX-e.clientX,y=ev.clientY-e.clientY,len=Math.hypot(x,y);
      line.style.width=len+'px';line.style.rotate=Math.atan2(y,x)+'rad';
      showMeasure(ev,formatDim(len/viewScale)+' px · '+formatDim(Math.abs(x)/viewScale)+' × '+formatDim(Math.abs(y)/viewScale));
    }
    function finish() {
      window.removeEventListener('mousemove',move);
      window.removeEventListener('mouseup',finish);
      window.removeEventListener('blur',finish);
      setMeasure(false);
    }
    window.addEventListener('mousemove',move);
    window.addEventListener('mouseup',finish);
    window.addEventListener('blur',finish);
    return;
  }
  if(!e.altKey || currentTool!=='select' || e.target.closest('.port,.grip,.resize-handle,.img-resize-handle')) return;
  const target=hitItem(e);
  if(!target||target.locked) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const picked=selection();
  const members=picked.includes(target)?picked:target.group?groupItems().filter(n=>n.group===target.group):[target];
  selectMembers(members);
  function cancel() {
    window.removeEventListener('mousemove',start);
    window.removeEventListener('mouseup',cancel);
    window.removeEventListener('blur',cancel);
  }
  function start(ev) {
    if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<3) return;
    cancel();
    const previous=clipboard;
    try {
      copySelected();
      if(clipboard===previous) return;
      pasteClipboard(true,0);
      transformMembers(e,selection(),null,'',ev);
    } finally { clipboard=previous; }
  }
  window.addEventListener('mousemove',start);
  window.addEventListener('mouseup',cancel);
  window.addEventListener('blur',cancel);
},true);

// Port IDs are local. Routing and automatic side choice use world directions.
function orientedSide(n,side,inverse=false) {
  if(!n || (!n.angle&&!n.flipX&&!n.flipY)) return side;
  const cycle=['right','bottom','left','top'];
  const i=cycle.indexOf(side);
  if(i<0) return side;
  const rotation=Math.round((n.angle||0)/90);
  const flip=j=>(j%2?n.flipY:n.flipX)?(j+2)%4:j;
  return cycle[inverse?flip(((i-rotation)%4+4)%4):((flip(i)+rotation)%4+4)%4];
}

// Scrub from the original coordinates on every frame, never from the last
// preview. Only the release commits a history entry.
function installRotationDrag(){
  const field=precEl('prec-angle'),reset=precEl('prec-zero');
  let suppressClick=false;
  reset.onclick=e=>{
    if(!suppressClick||!e.detail)precisionAction('angle',0);
    suppressClick=false;
  };
  function start(e){
    if(e.button!==0||!e.isPrimary)return;
    suppressClick=false;
    const handle=e.currentTarget,id=e.pointerId;
    const items=movable().flat();
    if(!items.length)return;
    const initial=items.map(n=>n.free?{...n,angle:n.angle,handles:n.handles}:n.points?{angle:n.angle,points:n.points}:{angle:n.angle,x:n.x,y:n.y});
    const angle=commonAngle(items)??0,center=rotationCenter(items);
    let started=false,delta=0,frame=0;
    const restore=()=>items.forEach((n,i)=>Object.assign(n,initial[i]));
    function preview(){
      frame=0;
      restore();
      if(delta)changePose(items,'angle',delta,center);
      paintPrecision(items);
      field.value=formatDim((angle+delta)%360);
    }
    function move(ev){
      if(ev.pointerId!==id)return;
      const dx=ev.clientX-e.clientX;
      if(!started){
        if(Math.abs(dx)<3)return;
        started=true;
        suppressClick=true;
        capturePendingUndo();
        handle.setPointerCapture(id);
        field.blur();
      }
      delta=ev.shiftKey?Math.round((angle+dx)/15)*15-angle:Math.round(dx);
      if(!frame)frame=requestAnimationFrame(preview);
    }
    function end(ev){
      if(ev.pointerId!=null&&ev.pointerId!==id)return;
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',end);
      window.removeEventListener('pointercancel',end);
      window.removeEventListener('blur',end);
      window.removeEventListener('keydown',key,true);
      if(!started)return;
      cancelAnimationFrame(frame);
      if(ev.type==='pointerup'&&delta%360){
        preview();commitPendingUndo();scheduleDraft();
      }else{
        restore();paintPrecision(items);discardPendingUndo();
      }
      updateStatus();
    }
    function key(ev){
      if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();end(ev)}
      else if(started){ev.preventDefault();ev.stopPropagation()}
    }
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
    window.addEventListener('blur',end);
    window.addEventListener('keydown',key,true);
  }
  reset.onpointerdown=field.onpointerdown=start;
}
installRotationDrag();

// Return dimensions in local units. Null height keeps ordinary nodes responsive.
function standardSize(n){
  if(n.free||n.points||n.sheet||n.chart||n.tasks||n.portal)return null;
  if(n.src){
    const image=precEl(n.id)?.querySelector('img');
    if(!image?.naturalWidth||!image.naturalHeight)return null;
    const scale=Math.min(1,600/Math.max(image.naturalWidth,image.naturalHeight));
    return [image.naturalWidth*scale,image.naturalHeight*scale];
  }
  if(n.type==='junction')return [140,140/3];
  if(n.figure)return n.figure==='text'?null:creativeSize(n.figure);
  return n.type==='node'?[140,null]:null;
}
function restoreSizes(items=movable().flat()){
  const changes=items.filter(n=>!n.locked).map(n=>[n,standardSize(n)]).filter(([,size])=>size);
  if(!changes.length)return;
  capturePendingUndo();
  for(const [n,[w,h]] of changes){
    n.w=w;n.h=h;delete n.factor;
    if(n.src)renderBgImage(n.id);
    else if(n.type==='junction'){renderJunctionNode(n.id);poseElement(precEl(n.id),n)}
    else renderNode(n.id);
  }
  renderWires();drawGroups();updateStatus();syncPrecision();
  commitPendingUndo();scheduleDraft();
}
precEl('prec-size').onclick=()=>restoreSizes();
precEl('ctx-size').onclick=()=>{hideCtxMenu();restoreSizes()};
document.addEventListener('dblclick',e=>{
  const handle=e.target.closest('.resize-handle,.img-resize-handle');
  if(!handle)return;
  const id=handle.closest('.node,.bg-image-el')?.id;
  const item=nodes[id]||bgImages.find(n=>n.id===id);
  if(!item||!standardSize(item))return;
  e.preventDefault();e.stopPropagation();
  restoreSizes([item]);
},true);

// Align the moving edge first, then compare lengths in screen pixels.
function magneticSize(n,e,width,height,west,north,auto,base){
  const factor=n.factor||1,defaults=standardSize(n);
  const targets=resizeTargets??=guideTargets([n]);
  const free=e.ctrlKey||e.metaKey;
  const smart=!free&&precEl('smart-guides').checked;
  const aligned=!n.angle&&!n.flipX&&!n.flipY;
  const origin={x:base.x+(west?base.w*factor:0),y:base.y+(north?base.h*factor:0)};
  const point={x:origin.x+(west?-width:width)*factor,y:origin.y+(north?-height:height)*factor};
  const corner=aligned?guideCorner(point,targets,e,{}):{};
  if(!aligned)precisionOverlay.replaceChildren();
  let guidedHeight=corner.y!=null;
  function length(axis,key,value,initial){
    if(free||Math.abs(value-initial)*factor*viewScale<2)return free?value:initial;
    const direction=(axis==='x'?west:north)?-1:1;
    if(value<=0)return value;
    if(corner[axis]!=null)return direction*(corner[axis]-origin[axis])/factor;
    if(smart){
      let best=5/viewScale,match;
      for(const target of targets){
        const diff=Math.abs(target[key]-value*factor);
        if(diff<=best){best=diff;match=target[key]}
      }
      if(match!=null){
        if(axis==='y')guidedHeight=true;
        return match/factor;
      }
    }
    const normal=defaults[key==='w'?0:1];
    if(snapDefault&&normal!=null&&Math.abs(value-normal)*factor*viewScale<=5)return normal;
    if(!snapEnabled)return value;
    const align=n.figure||n.src?shapeSnap:snap;
    return aligned?direction*(align(point[axis])-origin[axis])/factor:align(value*factor)/factor;
  }
  const w=length('x','w',width,base.w);
  const h=auto?base.h:length('y','h',height,base.h);
  return {w,h,guidedHeight,standard:!free&&snapDefault&&w===defaults[0]&&(auto||h===defaults[1])};
}
