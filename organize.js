// Branches follow creation order (from -> to), independent of arrow styling.
let foldedItems=new Set();
// Missing = no shortcut, false = expanded, true = collapsed (including older Trees).
function hasBranch(n){return typeof n?.foldBranch==='boolean'}
function syncBranchButton(el,n){
  let button=el.querySelector(':scope > .branch-expand');
  if(!hasBranch(n)){button?.remove();return}
  if(!el.classList.contains('node'))return;
  if(!button){
    button=document.createElement('button');
    button.className='branch-expand';
    button.type='button';
    button.innerHTML=PalmUI.icon('branch');
    button.onmousedown=e=>e.stopPropagation();
    button.ondblclick=e=>e.stopPropagation();
    button.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()};
    button.onclick=e=>{e.stopPropagation();toggleBranch(nodes[el.id])};
    el.append(button);
  }
  const expanded=String(!n.foldBranch);
  if(button.getAttribute('aria-expanded')===expanded)return;
  button.title=n.foldBranch?'Expandir ramo':'Recolher ramo';
  button.setAttribute('aria-expanded',expanded);
  button.setAttribute('aria-label',button.title);
}
function syncBranches(){
  const all=[...Object.values(nodes),...bgImages];
  const roots=all.filter(n=>n.foldBranch);
  if(!roots.length&&!foldedItems.size){
    return;
  }
  const children=new Map(),hidden=new Set(),protectedIds=new Set();
  for(const w of wires)if(!w.free){
    if(!children.has(w.from))children.set(w.from,[]);
    children.get(w.from).push(w.to);
  }
  const parents=new Set(roots.map(n=>n.id));
  for(const id of parents)for(const child of children.get(id)||[])hidden.add(child);
  for(const id of hidden)for(const child of children.get(id)||[])hidden.add(child);
  // Keep shared subtrees reachable through an open parent.
  for(const w of wires)if(!w.free&&!parents.has(w.from)&&!hidden.has(w.from)&&hidden.has(w.to))protectedIds.add(w.to);
  for(const id of protectedIds)if(!parents.has(id))for(const child of children.get(id)||[])protectedIds.add(child);
  for(const id of protectedIds)hidden.delete(id);
  // A folded cycle must always have a visible way back.
  for(const n of roots){
    if(!hidden.has(n.id))continue;
    const seen=new Set(children.get(n.id));
    for(const id of seen)for(const child of children.get(id)||[])seen.add(child);
    if(seen.has(n.id))hidden.delete(n.id);
  }
  const previous=foldedItems;
  foldedItems=new Set(all.filter(n=>hidden.has(n.id)));
  for(const n of all){
    const el=n.src?document.getElementById(n.id):nodeViewport.element(n.id);
    if(!el)continue;
    if(previous.has(n)||foldedItems.has(n))el.style.visibility=visibleNode(n)?'':'hidden';

  }
}
// Layers use stable IDs so changing the stacking order preserves membership.
function defaultLayers() {
  return [{id:'base', name:'Camada 1', hidden:false}];
}
let layers = defaultLayers();
let activeLayer = layers[0].id;
const panel = document.getElementById('layers-panel');
const layerToggle = document.getElementById('organize');
const layerList = document.getElementById('layer-list');
const frameList = document.getElementById('frame-list');
const allItems = () => [...Object.values(nodes), ...bgImages, ...pencilDrawings];
const groupItems=()=>[...allItems(),...wires.filter(w=>w.free)];
function selection() {
  return [...[...selectedNodeIds].map(id => nodes[id]),
    ...bgImages.filter(img => selectedBgImageIds.has(img.id)),
    ...[...selectedStrokeIds].map(i => pencilDrawings[i]),...selectedConnections().filter(w=>w.free)].filter(visibleNode);
}
// Stroke points are already transformed. Their angle only tracks the tool setting.
function itemRect(n) { return n.free||n.points?localRect(n):PalmCore.rotatedRect(localRect(n),n.angle); }
function localRect(n) {
  if(n.free)return lineRect(n);
  if (n.points) {
    const b = strokeBBox(n);
    return {x:b.minX,y:b.minY,w:b.maxX-b.minX,h:b.maxY-b.minY};
  }
  if (n.src) return {x:n.x,y:n.y,w:n.w,h:n.h};
  const cached=nodeViewport.cached(n);
  if(cached)return {x:n.x,y:n.y,w:cached.width*(n.factor||1),h:cached.height*(n.factor||1)};
  const el = document.getElementById(n.id);
  return {x:n.x,y:n.y,w:(el?.offsetWidth || n.w || 140)*(n.factor || 1),
    h:(el?.offsetHeight || n.h || 40)*(n.factor || 1)};
}
const depth = n => 10 + layerIndex(n)*10000;
let isolated = null;

const layerIndex = n => layers.findIndex(l => l.id === n.layer);
const visibleNode = n => !!n && !foldedItems.has(n) && !layers[layerIndex(n)]?.hidden;
const wireEndpoint = id => nodes[id] || bgImages.find(img=>img.id===id);
const visibleWire = w => w.free ? visibleNode(w) : visibleNode(wireEndpoint(w.from)) && visibleNode(wireEndpoint(w.to));
const sizeWatcher = new ResizeObserver(entries => {
  if(!nodeViewport.resized(entries))return;
  if (smartDrag) invalidateGuideTargets();
  syncFrames();
});

function styleLayer(n,el) {
  el.style.zIndex = depth(n)+9998;
  poseElement(el,n);
  el.style.visibility = visibleNode(n) ? '' : 'hidden';
  if(!el.isConnected)return;
  sizeWatcher.observe(el);
  viewportWatcher.observe(el);
}
function copyMembership(src,dest,ids) {
  if (src.factor) {
    dest.factor = src.factor;
    styleLayer(dest,document.getElementById(dest.id));
  }
  for (const key of ['group','frame']) {
    if (!src[key]) continue;
    if (!ids.has(src[key])) ids.set(src[key],crypto.randomUUID());
    dest[key] = ids.get(src[key]);
  }
  if (src.frame) dest.frameName = src.frameName;
}
function organizeChange(change) {
  invalidateGuideTargets();
  saveUndo();
  change();
  for (const n of Object.values(nodes)) styleLayer(n,nodeViewport.element(n.id));
  bgImages.forEach(img => renderBgImage(img.id));
  redrawAllStrokes();
  renderWires();
  updateStatus();
  scheduleDraft();
}
function frameBoxes(key = 'frame') {
  const boxes = new Map();
  for (const n of groupItems()) {
    if (!n[key] || !visibleNode(n)) continue;
    const rect = itemRect(n);
    if (!boxes.has(n[key])) boxes.set(n[key],{
      id:n[key], name:n.frameName || 'Frame', members:[],
      x:Infinity,y:Infinity,right:-Infinity,bottom:-Infinity
    });
    const box = boxes.get(n[key]);
    box.members.push(n);
    const pad = key === 'group' ? 9 : 24;
    box.x = Math.min(box.x,rect.x-pad);
    box.y = Math.min(box.y,rect.y-(key === 'group' ? pad : 48));
    box.right = Math.max(box.right,rect.x+rect.w+pad);
    box.bottom = Math.max(box.bottom,rect.y+rect.h+pad);
    box.w = box.right-box.x;
    box.h = box.bottom-box.y;
  }
  return [...boxes.values()];
}
function selectMembers(members, individual = false) {
  clearSelection();
  if (individual) isolated = members[0];
  for (const n of members) {
    if (!visibleNode(n) || n.locked) continue;
    if (n.free) selectedWireIds.add(n.id);
    else if (n.points) selectedStrokeIds.add(pencilDrawings.indexOf(n));
    else if (n.src) {
      selectedBgImageIds.add(n.id);
      document.getElementById(n.id)?.classList.add('img-selected');
      selectedBgImageId = n.id;
    } else markNode(n.id);
  }
  if(selectedWireIds.size)renderWires();
  if (members.length === 1 && selectedBgImageId) showImgPanel(selectedBgImageId);
  redrawAllStrokes();
  updateStatus();
  updateNodeColorPickers();
}
function syncFrames() {
  drawGroups();
  const previous = new Map([...transformRoot.querySelectorAll('.tree-frame')].map(el => [el.dataset.frame,el]));
  for (const f of frameBoxes()) {
    let el = previous.get(f.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'tree-frame';
      viewportWatcher.observe(el);
      el.dataset.frame = f.id;
      const handle = document.createElement('button');
      handle.title = 'Arrastar frame';
      handle.onmousedown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const frame = frameBoxes().find(box => box.id === f.id);
        const members = frame.members;
        selectMembers(members);
        transformMembers(e,members,null,'',null,frame);
      };
      el.append(handle);
      transformRoot.append(el);
    }
    previous.delete(f.id);
    el.firstChild.textContent = f.name;
    Object.assign(el.style,{left:f.x+'px',top:f.y+'px',width:f.w+'px',height:f.h+'px'});
  }
  for (const el of previous.values()) el.remove();
}
function action(row,label,title,fn,disabled=false) {
  const b = document.createElement('button');
  b.textContent = label;
  const glyph = {"↳":"M5 4v11h14m-5-5 5 5-5 5","⌖":"M12 1v5m0 12v5M1 12h5m12 0h5M12 5a7 7 0 1 0 .01 0"}[label];
  if (glyph) b.innerHTML = '<svg viewBox="0 0 24 24"><path d="'+glyph+'"/></svg>';
  const key={'↑':'up','↓':'down','×':'close','▣':'frame','+':'plus'}[label];
  if(key)b.innerHTML=PalmUI.icon(key);
  b.title = title;
  b.setAttribute('aria-label',title);
  b.disabled = disabled;
  b.onclick = fn;
  row.append(b);
  return b;
}
function nameInput(row,name,label,rename) {
  const input = document.createElement('input');
  input.value = name;
  input.maxLength = 48;
  input.title = label;
  input.setAttribute('aria-label',label);
  input.onkeydown = e => {
    if (e.key === 'Escape') input.value = name;
    if (['Enter','Escape'].includes(e.key)) input.blur();
  };
  input.onchange = () => {
    const value = input.value.trim() || name;
    input.value = value;
    if (value !== name) organizeChange(() => rename(value));
  };
  row.append(input);
}
// Marquee selection updates multiple nodes in one event.
let refreshPending = false;
function scheduleOrganization() {
  if (refreshPending) return;
  refreshPending = true;
  queueMicrotask(() => {
    refreshPending = false;
    syncFrames();
    updateOrganization();
  });
}
const expandedLayers=new WeakSet();
function layerTools(row,layer,members){
  const grip=document.createElement('span');
  grip.className='layer-grip';grip.title='Arraste para reordenar a camada';
  grip.innerHTML=PalmUI.icon('grip');grip.draggable=true;
  const mime='application/x-palm-layer';
  grip.ondragstart=e=>{e.dataTransfer.setData(mime,layer.id);e.dataTransfer.effectAllowed='move'};
  row.ondragover=e=>{
    if(!e.dataTransfer.types.includes(mime))return;
    e.preventDefault();row.classList.add('layer-target');
  };
  row.ondragleave=()=>row.classList.remove('layer-target');
  row.ondrop=e=>{
    row.classList.remove('layer-target');
    const source=layers.findIndex(l=>l.id===e.dataTransfer.getData(mime));
    const dest=layers.indexOf(layer);
    if(source<0||source===dest||dest<0)return;
    e.preventDefault();e.stopPropagation();
    organizeChange(()=>layers.splice(dest,0,layers.splice(source,1)[0]));
    updateOrganization();
  };
  const expand=action(row,'','Elementos de '+layer.name,()=>{
    if(expandedLayers.has(layer))expandedLayers.delete(layer);
    else expandedLayers.add(layer);
    updateOrganization();
  },!members.length);
  expand.innerHTML=PalmUI.icon('layers');
  expand.setAttribute('aria-expanded',String(expandedLayers.has(layer)));
  row.prepend(grip,expand);
  if(!members.length||!expandedLayers.has(layer))return;
  const list=document.createElement('div');
  list.className='layer-members';row.after(list);
  let offset=0;
  function more(){
    const end=Math.min(members.length,offset+40);
    for(;offset<end;offset++){
      const n=members[offset];
      const [key,type]=n.free?['wire','Linha']:n.points?['pencil','Traço']:n.src?['image','Imagem']:
        n.tasks?['tasks','Checklist']:n.sheet?['table','Tabela']:n.chart?['chart','Gráfico']:n.figure==='card'?['card','Carta']:
        n.figure==='text'?['text','Texto']:n.figure?['shape',figures[n.figure]?.[0]||'Forma']:['node','Nó'];
      const title=String(n.title||n.text||n.sheet?.name||n.name||type).slice(0,80);
      const b=action(list,'',type+' · '+title,()=>selectMembers([n],true),layer.hidden||n.locked);
      b.innerHTML=PalmUI.icon(key);
      const label=document.createElement('span');label.textContent=title;b.append(label);
      b.classList.toggle('nested',!!(n.group||n.frame));
    }
    if(end<members.length){
      action(list,'Mais elementos','Mostrar mais elementos',e=>{e.currentTarget.remove();more()});
    }
  }
  more();
}
function updateOrganization() {
  if (panel.hidden) return;
  const chosen = selection();
  const movable = chosen;
  const all = allItems();
  layerList.replaceChildren();
  for (const [i,l] of layers.entries()) {
    const row = document.createElement('div');
    row.className = 'layer-row';
    row.classList.toggle('active',l.id === activeLayer);
    const members = [...all,...wires.filter(w=>w.free)].filter(n => n.layer === l.id);
    action(row,l.id === activeLayer ? '●' : '○','Ativar '+l.name,() => organizeChange(() => {
      activeLayer = l.id;
      l.hidden = false;
    }),activeLayer === l.id);
    nameInput(row,l.name,'Renomear camada',name => l.name = name);
    action(row,members.length,'Selecionar elementos de '+l.name,() => selectMembers(members),l.hidden || !members.length);
    const eye = action(row,'',l.hidden ? 'Mostrar camada' : 'Ocultar camada',() => organizeChange(() => {
      clearSelection();
      l.hidden = !l.hidden;
      if (l.hidden && activeLayer === l.id) activeLayer = layers.find(other => !other.hidden).id;
    }),!l.hidden && layers.filter(other => !other.hidden).length === 1);
    eye.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(l.hidden?'<path d="M3 3L21 21"/>':'')+'</svg>';
    for (const offset of [1,-1]) {
      action(row,offset>0?'↑':'↓',offset>0?'Subir camada':'Descer camada',() => organizeChange(() => {
        layers.splice(i,1);
        layers.splice(i+offset,0,l);
      }),!layers[i+offset]);
    }
    action(row,'↳','Mover seleção para '+l.name,() => organizeChange(() => {
      for (const n of movable) n.layer = l.id;
      activeLayer = l.id;
    }),l.hidden || !movable.some(n => n.layer !== l.id));
    action(row,'×','Remover camada vazia',() => organizeChange(() => {
      layers.splice(i,1);
      if (activeLayer === l.id) activeLayer = layers.find(other => !other.hidden).id;
    }),members.length > 0 || !layers.some(other => other !== l && !other.hidden));
    layerList.prepend(row);
    layerTools(row,l,members);
  }
  document.getElementById('selection-count').textContent = movable.length ? movable.length+' na seleção' : 'Selecione no quadro';
  document.getElementById('make-group').disabled = chosen.length < 2;
  document.getElementById('split-group').disabled = !chosen.some(n => n.group);
  document.getElementById('make-frame').disabled = !chosen.some(n=>!n.free);
  document.getElementById('split-frame').disabled = !chosen.some(n => n.frame);
  frameList.replaceChildren();
  for (const f of frameBoxes()) {
    const row = document.createElement('div');
    row.className = 'layer-row';
    action(row,'▣','Selecionar '+f.name,() => selectMembers(f.members));
    nameInput(row,f.name,'Renomear frame',name => {
      for (const n of all) if (n.frame === f.id) n.frameName = name;
    });
    action(row,'+','Adicionar seleção ao frame',() => organizeChange(() => {
      for (const n of chosen) if(!n.free){ n.frame = f.id; n.frameName = f.name; }
    }),!chosen.some(n => !n.free&&n.frame !== f.id));
    action(row,'⌖','Centralizar frame',() => {
      viewX = canvasWrap.clientWidth/2-(f.x+f.w/2)*viewScale;
      viewY = canvasWrap.clientHeight/2-(f.y+f.h/2)*viewScale;
      applyTransform();
      scheduleDraft();
    });
    action(row,'×','Dissolver frame e manter elementos',() => organizeChange(() => {
      for (const n of all) if (n.frame === f.id) {delete n.frame; delete n.frameName;}
    }));
    frameList.append(row);
  }
}
layerToggle.onclick = () => {
  if(panel.hidden) openPrecision(false);
  panel.hidden = !panel.hidden;
  layerToggle.setAttribute('aria-expanded',String(!panel.hidden));
  updateOrganization();
};
document.getElementById('close-layers').onclick = () => layerToggle.click();
document.getElementById('new-layer').onclick = () => organizeChange(() => {
  activeLayer = crypto.randomUUID();
  layers.push({id:activeLayer,name:'Camada '+(layers.length+1),hidden:false});
});
function membership(key,remove) {
  const chosen = selection().filter(n=>key==='group'||!n.free);
  if (!chosen.length || (!remove && key === 'group' && chosen.length < 2)) return;
  organizeChange(() => {
    const id = crypto.randomUUID();
    const name = 'Frame '+(frameBoxes().length+1);
    for (const n of chosen) {
      if (remove) delete n[key];
      else n[key] = id;
      if (key === 'frame') {
        if (remove) delete n.frameName;
        else n.frameName = name;
      }
    }
  });
}
for (const key of ['group','frame']) {
  document.getElementById('make-'+key).onclick = () => membership(key,false);
  document.getElementById('split-'+key).onclick = () => membership(key,true);
}
// Ink lives in the same stacking context as cards and pictures. Only allocate
// a viewport-sized canvas for layers containing visible strokes.
function drawInkLayers(w,h) {
  const unused = new Map([...transformRoot.querySelectorAll('.ink-plane')].map(el => [el.dataset.layer,el]));
  const contexts = new Map();
  for (const stroke of pencilDrawings) {
    if (!visibleNode(stroke)) continue;
    const entry=visibleInk(stroke,w,h);
    if (!entry) continue;
    if (!contexts.has(stroke.layer)) {
      const plane = unused.get(stroke.layer) || document.createElement('canvas');
      unused.delete(stroke.layer);
      plane.className = 'ink-plane';
      plane.dataset.layer = stroke.layer;
      if (plane.width !== w) plane.width = w;
      if (plane.height !== h) plane.height = h;
      plane.style.zIndex = depth(stroke)+9999;
      plane.style.transform = 'scale('+1/viewScale+') translate('+(-viewX)+'px,'+(-viewY)+'px)';
      if (!plane.isConnected) transformRoot.append(plane);
      const ctx = plane.getContext('2d');
      ctx.clearRect(0,0,w,h);
      contexts.set(stroke.layer,ctx);
    }
    const ink = contexts.get(stroke.layer);
    ink.globalAlpha = window.fadingInk?.has(stroke) ? .18 : 1;
    paintInk(ink,stroke,entry);
  }
  for (const el of unused.values()) el.remove();
}
function markPeers(group) {
  for (const n of groupItems()) {
    if (n.group !== group || !visibleNode(n) || n.locked) continue;
    if(n.free){selectedWireIds.add(n.id);wirePath(n.id)?.classList.add('selected');continue}
    if (n.points) selectedStrokeIds.add(pencilDrawings.indexOf(n));
    else if (n.src) {
      selectedBgImageIds.add(n.id);
      document.getElementById(n.id)?.classList.add('img-selected');
    } else markNode(n.id);
  }
}
function drawGroups() {
  const old = new Map([...transformRoot.querySelectorAll('.group-box')].map(el => [el.dataset.group,el]));
  const selected = new Set(selection());
  for (const box of frameBoxes('group')) {
    if (box.members.length < 2) continue;
    let el = old.get(box.id);
    old.delete(box.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.group = box.id;
      el.className = 'group-box';
      for (const corner of ['nw','ne','sw','se']) {
        const grip = document.createElement('button');
        grip.className = 'grip '+corner;
        grip.title = 'Redimensionar grupo proporcionalmente';
        grip.onmousedown = e => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.preventDefault();
          const current = frameBoxes('group').find(b => b.id === box.id);
          transformMembers(e,current.members,current,corner);
        };
        grip.ondblclick=e=>{
          e.stopPropagation();
          const current=frameBoxes('group').find(b=>b.id===box.id);
          if(current)restoreSizes(current.members);
        };
        el.append(grip);
      }
      transformRoot.append(el);
    }
    const full = box.members.every(n => selected.has(n) && !n.locked);
    el.classList.toggle('full',full);
    el.classList.toggle('inside',box.members.includes(isolated));
    Object.assign(el.style,{left:box.x+'px',top:box.y+'px',width:box.w+'px',height:box.h+'px'});
    el.style.setProperty('--grip',12/viewScale+'px');
  }
  for (const el of old.values()) el.remove();
}

// One immutable origin per gesture avoids drift and preserves pressure samples.
function transformMembers(event,members,box=null,corner='',duplicateMove=null,origin=null,shiftClick=null) {
  const original = members.filter(n => !n.locked).map(n => [n,{...n}]);
  const sx = corner.includes('e') ? 1 : -1;
  const sy = corner.includes('s') ? 1 : -1;
  const w = box ? box.w-18 : 0, h = box ? box.h-18 : 0;
  const ax = box ? box.x+9+(sx<0?w:0) : 0;
  const ay = box ? box.y+9+(sy<0?h:0) : 0;
  let moved = false;
  function move(e) {
    let dx = (e.clientX-event.clientX)/viewScale, dy = (e.clientY-event.clientY)/viewScale;
    if (!moved && Math.hypot(dx,dy)*viewScale < 2) return;
    if(!moved&&shiftClick)selectMembers(members);
    if (!moved && !duplicateMove) capturePendingUndo();
    if (!box) [dx,dy]=smartMove(members,dx,dy,e,dx,dy,origin);
    moved = true;
    let ratio = 1;
    if (box) {
      ratio = Math.max(.05,Math.min(20,1+(sx*dx*w+sy*dy*h)/(w*w+h*h)));
      for (const [,src] of original) {
        if (!src.free && !src.points && !src.src) ratio = Math.min(100/(src.factor||1),Math.max(.05/(src.factor||1),ratio));
      }
    }
    const X = x => box ? ax+(x-ax)*ratio : x+dx;
    const Y = y => box ? ay+(y-ay)*ratio : y+dy;
    for (const [n,src] of original) {
      if(n.free){
        mapLine(n,src,(x,y)=>({x:X(x),y:Y(y)}));
        continue;
      }
      if (n.points) {
        n.points = src.points.map(p => Array.isArray(p) ? [X(p[0]),Y(p[1]),...p.slice(2)] : {...p,x:X(p.x),y:Y(p.y)});
        n.size = (src.size || 4)*ratio;
        continue;
      }
      n.x = X(src.x);
      n.y = Y(src.y);
      if (n.src) {
        n.w = src.w*ratio;
        n.h = src.h*ratio;
        n.borderRadius = (src.borderRadius || 0)*ratio;
        renderBgImage(n.id);
      } else {
        const el = nodeViewport.element(n.id);
        if (box) n.factor = (src.factor || 1)*ratio;
        Object.assign(el.style,{left:n.x+'px',top:n.y+'px'});
        poseElement(el,n);
      }
    }
    if (original.some(([n])=>n.points)) redrawAllStrokes();
    if(original.some(([n])=>n.free))renderWires();
    else refreshWireGeometry(original.map(([n])=>n.id));
    if(shiftClick)previewSplice(members[0],e);
    if(box) resizeHint(e,extent(members),members);
  }
  function finish(e) {
    if(shiftClick){if(moved)finishSplice(e);else if(e.type==='mouseup')shiftClick()}
    window.removeEventListener('mousemove',move);
    window.removeEventListener('mouseup',finish);
    window.removeEventListener('blur',finish);
    if (moved) { if(!duplicateMove) commitPendingUndo(); scheduleDraft(); }
  }
  window.addEventListener('mousemove',move);
  window.addEventListener('mouseup',finish);
  window.addEventListener('blur',finish);
  if (duplicateMove) move(duplicateMove);
}

function hitItem(e) {
  const el = e.target.closest('.node,.node-junction,.bg-image-el');
  const target = el && (nodes[el.id] || bgImages.find(img => img.id === el.id));
  const r = canvasWrap.getBoundingClientRect();
  const {x,y} = screenToWorld(e.clientX-r.left,e.clientY-r.top);
  let best = target;
  for (let i=pencilDrawings.length-1;i>=0;i--) {
    const stroke = pencilDrawings[i];
    if (best && layerIndex(best) > layerIndex(stroke)) continue;
    if (best?.points && layerIndex(best) === layerIndex(stroke)) continue;
    if (strokeHitsPoint(stroke,x,y)) best = stroke;
  }
  return best;
}
const board = document.getElementById('canvas-wrap');
board.addEventListener('mousedown',e => {
  if (currentTool !== 'select' || placing || cropImageId || e.button || e.altKey ||
      e.target.closest('.branch-expand,.stage-controls,.stage-label input,.precision-line,.portal-chip,.grip,.tree-frame,.port,.img-lock-badge,#svg-layer')) return;
  const n = hitItem(e);
  if (!n || n.locked) return;
  const additive = e.shiftKey || e.ctrlKey || e.metaKey;
  const chosen = selection();
  if (n.group && e.detail === 2 && !additive) {
    selectMembers([n],true);
    if (n.points) {
      e.stopImmediatePropagation();
      showInkEditor(n,e);
    }
    return;
  }
  if (n === isolated && !additive && !n.points) return;
  if (!n.group && !n.points && !additive && !(chosen.length>1 && chosen.includes(n))) {
    if (n.src && !chosen.includes(n)) clearSelection();
    return;
  }
  if (!n.group && e.target.closest('.resize-handle,.img-resize-handle')) return;
  if(e.shiftKey&&e.target.closest('.sheet-preview,.sheet-axis,.cell-editor,input,textarea,button:not(.sheet-grip),[contenteditable=true]:focus'))return;
  e.stopImmediatePropagation();
  e.preventDefault();
  const peers = n.group && n !== isolated ? groupItems().filter(item => item.group === n.group && visibleNode(item)) : [n];
  let next = peers;
  if (additive) next = chosen.includes(n) ? chosen.filter(item => !peers.includes(item)) : [...new Set([...chosen,...peers])];
  else if (chosen.includes(n)) next = chosen;
  if(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!n.points&&!n.free){
    const moving=[n,...peers.filter(item=>item!==n&&!item.locked)];
    transformMembers(e,moving,null,'',null,null,()=>selectMembers(next));
    return;
  }
  selectMembers(next, n === isolated && !additive);
  if (!additive) transformMembers(e,next);
},true);
document.addEventListener('keydown',e => {
  if (e.key === 'Escape' && isolated) {
    document.activeElement.blur();
    clearSelection();
  }
});
function showInkEditor(stroke,e) {
  const editor = document.getElementById('ink-edit');
  const [color,size] = editor.querySelectorAll('input');
  const clear = editor.querySelector('.transparent-option');
  color.value = stroke.color === 'transparent' ? '#e8e8f0' : stroke.color;
  clear.setAttribute('aria-pressed',String(stroke.color === 'transparent'));
  size.value = stroke.size;
  const before = _snapshotNow();
  clear.onclick = () => {
    const madeClear = stroke.color !== 'transparent';
    stroke.color = madeClear ? 'transparent' : color.value;
    clear.setAttribute('aria-pressed',String(madeClear));
    redrawAllStrokes();
  };
  editor.oninput = event => {
    if (event.target === color) {
      stroke.color = color.value;
      clear.setAttribute('aria-pressed','false');
    }
    stroke.size = +size.value;
    redrawAllStrokes();
    syncFrames();
  };
  editor.onbeforetoggle = event => {
    if (event.newState === 'closed' && _snapshotNow() !== before) {
      editorHistory.record(before);
      scheduleDraft();
    }
  };
  editor.showPopover();
  editor.style.left = Math.max(6,Math.min(e.clientX,innerWidth-editor.offsetWidth-6))+'px';
  editor.style.top = Math.max(6,Math.min(e.clientY+12,innerHeight-editor.offsetHeight-6))+'px';
}
function closeInkEditor(e) {
  const editor = document.getElementById('ink-edit');
  if (editor.matches(':popover-open') && !editor.contains(e.target)) editor.hidePopover();
}
document.addEventListener('pointerdown',closeInkEditor,true);
document.addEventListener('keydown',e => {
  if (e.key === 'Escape') document.getElementById('ink-edit').hidePopover();
});
