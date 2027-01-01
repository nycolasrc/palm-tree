// Temporary gestures are separate from the Tree until the mouse is released.
const fadingInk = window.fadingInk = new Set();
const trailCanvas = document.getElementById('tool-trail');
const trailCtx = trailCanvas.getContext('2d');
let gesture = null, trailFrame = 0;
const trails = [];
function paintTrails(now) {
  trailFrame = 0;
  const w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
  if (trailCanvas.width !== w || trailCanvas.height !== h) {
    trailCanvas.width = w;
    trailCanvas.height = h;
  }
  const ctx = trailCtx;
  ctx.clearRect(0,0,w,h);
  ctx.lineCap = 'round';
  for (let i=trails.length-1;i>=0;i--) {
    const line = trails[i], life = line.laser ? 2200 : 450;
    const pts = line.points;
    while (pts.length && now-pts[0].time>life) pts.shift();
    if (!pts.length) {
      if (line !== gesture) trails.splice(i,1);
      continue;
    }
    if (line.laser) {
      ctx.save();
      ctx.globalAlpha=Math.min(1,(life-now+pts.at(-1).time)/900);
      ctx.shadowColor=line.color;
      ctx.shadowBlur=6;
      if (pts.every(p=>p.x===pts[0].x && p.y===pts[0].y)) {
        const point=worldToScreen(pts[0].x,pts[0].y);
        ctx.fillStyle=line.color;
        ctx.beginPath();
        ctx.arc(point.x,point.y,2.2,0,Math.PI*2);
        ctx.fill();
      } else {
        renderStroke(ctx,line,worldToScreen,1);
      }
      ctx.restore();
      continue;
    }
    ctx.strokeStyle='#b4c2cd';
    for (let j=0;j<pts.length;j++) {
      const b=pts[j], a=pts[j-1] || b;
      const fade=Math.min(1,Math.max(0,(life-now+b.time)/life));
      ctx.globalAlpha=fade*0.65;
      ctx.lineWidth=12*fade;
      ctx.beginPath();
      ctx.moveTo(a.x*viewScale+viewX,a.y*viewScale+viewY);
      ctx.lineTo(b.x*viewScale+viewX,b.y*viewScale+viewY);
      ctx.stroke();
    }
  }
  trailCanvas.hidden = !trails.length;
  if (trails.length) trailFrame=requestAnimationFrame(paintTrails);
}
function fadeWire(id) {
  if (gesture.wires.has(id)) return;
  gesture.wires.add(id);
  document.getElementById('w'+id)?.classList.add('erase-preview');
  wiresGroup.querySelectorAll('[data-wire-id="'+id+'"]').forEach(el=>el.classList.add('erase-preview'));
}
function touchObject(x,y,r) {
  const target=document.elementFromPoint(x*viewScale+viewX+r.left,y*viewScale+viewY+r.top);
  if (!target || !canvasWrap.contains(target)) return;
  const frame=target.closest('.tree-frame');
  if (frame) {
    gesture.frames.add(frame.dataset.frame);
    frame.classList.add('erase-preview');
    return;
  }
  const wire=target.closest('[data-wire-id],.wire');
  if (wire) return fadeWire(Number(wire.dataset.wireId || wire.id.slice(1)));
  const item=hitItem({target,clientX:x*viewScale+viewX+r.left,clientY:y*viewScale+viewY+r.top});
  if (!item || item.locked || !visibleNode(item) || gesture.items.has(item)) return;
  gesture.items.add(item);
  if (item.points) {
    fadingInk.add(item);
  } else document.getElementById(item.id)?.classList.add('erase-preview');
}
function extendGesture(e) {
  const r=canvasWrap.getBoundingClientRect();
  const p=screenToWorld(e.clientX-r.left,e.clientY-r.top);
  const last=gesture.points.at(-1) || p;
  gesture.points.push({...p,time:performance.now()});
  if (!gesture.laser) {
    const previous=fadingInk.size;
    const steps=Math.max(1,Math.ceil(Math.hypot(p.x-last.x,p.y-last.y)*viewScale/4));
    for(let i=1;i<=steps;i++) touchObject(last.x+(p.x-last.x)*i/steps,last.y+(p.y-last.y)*i/steps,r);
    if (previous!==fadingInk.size) redrawAllStrokes();
  }
  if (!trailFrame) trailFrame=requestAnimationFrame(paintTrails);
}
function endGesture(commit=false) {
  const g=gesture;
  gesture=null;
  if (!g || g.laser) return;
  canvasWrap.querySelectorAll('.erase-preview').forEach(el=>el.classList.remove('erase-preview'));
  fadingInk.clear();
  if (commit && (g.items.size || g.wires.size || g.frames.size)) {
    selectMembers([...g.items],true);
    for (const id of g.wires) selectedWireIds.add(id);
    removeSelection(g.frames);
    scheduleDraft();
  }
  g.items.clear();
  redrawAllStrokes();
}
window.cancelBoardGesture=()=>{
  endGesture();
  trails.length=0;
  trailCanvas.hidden=true;
};
for (const name of ['laser','eraser']) {
  document.getElementById('tool-'+name).onclick=()=>setTool(name);
}
canvasWrap.addEventListener('dblclick',e=>{
  if (['laser','eraser'].includes(currentTool)) e.stopImmediatePropagation();
},true);
canvasWrap.addEventListener('mousedown',e=>{
  if (e.button!==0 || !['laser','eraser'].includes(currentTool)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  document.activeElement.blur();
  gesture={laser:currentTool==='laser',color:document.getElementById('laser-color').dataset.value,style:'gel',size:2,points:[],frames:new Set(),items:new Set(),wires:new Set()};
  trails.push(gesture);
  extendGesture(e);
},true);
window.addEventListener('mousemove',e=>{
  if (!gesture) return;
  if (!(e.buttons&1)) return endGesture();
  extendGesture(e);
},true);
window.addEventListener('mouseup',e=>{
  if (!gesture || e.button!==0) return;
  extendGesture(e);
  endGesture(true);
},true);
window.addEventListener('blur',()=>endGesture());

// Editable board commands. Browser text editing and dialog keys stay native.
const commands = {
  nextTab:['Próxima aba',['Alt+]'],()=>treeTabs.cycle(1)],
  prevTab:['Aba anterior',['Alt+['],()=>treeTabs.cycle(-1)],
  preferences:['Configurações',['Ctrl+,'],()=>libEl('studio-open').click()],
  select:['Selecionar',['V'],()=>setTool('select'),'tool-select'],
  pan:['Mover quadro',['H'],()=>setTool('pan'),'tool-pan'],
  fit:['Centralizar',['F','Espaço'],fitView,'btn-fit'],
  zoom:['Zoom de 100%',['0'],()=>zoomBy(1/viewScale),'zoom-label'],
  search:['Buscar',['Ctrl+F','Ctrl+K'],()=>libEl('find-node').click(),'find-node'],
  zen:['Modo Zen',['Z'],toggleZen,'zen'],
  help:['Atalhos de teclado',['?'],showShortcuts],
  node:['Novo nó',['N'],()=>addNearby()],
  fullscreen:['Tela cheia',['F11','Alt+Enter'],toggleFullscreen],
  branch:['Nó conectado',['Alt+Shift+Enter'],()=>{if(selectedNodeIds.size===1)addBranch()}],
  text:['Texto livre',['T'],()=>armFigure('text'),'text-button'],
  pencil:['Lápis',['P'],()=>setTool('pencil'),'tool-pencil'],
  draw:['Desenhar',['D'],()=>{if(!drawingCard)setTool('pencil');setPencilSubTool('draw')},'pencil-subtool-draw'],
  inkErase:['Borracha do lápis',['E'],()=>{
    const draw=currentTool==='pencil' && pencilSubTool==='erase';
    if(!drawingCard)setTool('pencil');setPencilSubTool(draw?'draw':'erase');
  },'pencil-subtool-erase'],
  eraser:['Borracha universal',['Shift+E'],()=>setTool('eraser'),'tool-eraser'],
  laser:['Laser',['L'],()=>setTool('laser'),'tool-laser'],
  all:['Selecionar tudo',['Ctrl+A'],()=>selectMembers([...allItems(),...wires.filter(w=>w.free)])],
  copy:['Copiar',['Ctrl+C'],()=>document.execCommand('copy')],
  paste:['Colar',['Ctrl+V'],()=>requestPaste()],
  pasteCursor:['Colar no cursor',['Ctrl+Alt+V'],()=>requestPaste('cursor')],
  pasteOrigin:['Colar na posição original',['Ctrl+Alt+Shift+V'],()=>requestPaste('origin')],
  pasteContent:['Colar só o conteúdo',['Alt+Shift+V'],()=>requestPaste('content')],
  duplicateRight:['Duplicar à direita',['Alt+Shift+ArrowRight'],()=>duplicateSelected('right')],
  duplicateDown:['Duplicar abaixo',['Alt+Shift+ArrowDown'],()=>duplicateSelected('down')],
  duplicate:['Duplicar',['Ctrl+D'],duplicateSelected,'btn-duplicate'],
  ...typeCommands,
  italic:['Itálico',['Ctrl+I'],()=>libEl('btn-italic').click(),'btn-italic'],
  bold:['Negrito',['Ctrl+B'],()=>libEl('btn-bold').click(),'btn-bold'],
  group:['Agrupar',['Ctrl+G'],()=>membership('group',false),'make-group'],
  ungroup:['Desagrupar',['Ctrl+Shift+G'],()=>membership('group',true),'split-group'],
  remove:['Excluir',['Delete','Backspace'],deleteSelected,'btn-delete'],
  undo:['Desfazer',['Ctrl+Z'],undo,'btn-undo'],
  redo:['Refazer',['Ctrl+Shift+Z','Ctrl+Y'],redo,'btn-redo']
};
for (const [key,label] of Object.entries({ArrowUp:'cima',ArrowDown:'baixo',ArrowRight:'direita',ArrowLeft:'esquerda'}))
  commands[key]=['Mover para '+label,[key]];
const keyPrefs='palm-shortcuts-v1';
const defaults=()=>Object.fromEntries(Object.entries(commands).map(([id,c])=>[id,[...c[1]]]));
let bindings=defaults();
try {
  const stored=JSON.parse(localStorage.getItem(keyPrefs));
  for(const id of Object.keys(commands)) if(Array.isArray(stored?.[id]) && stored[id].every(k=>typeof k==='string'))
    bindings[id]=stored[id];
  // Existing custom assignments take precedence over new defaults.
  for(const id of ['pasteCursor','pasteOrigin','pasteContent','duplicateRight','duplicateDown']){
    if(!stored?.[id])bindings[id]=bindings[id].filter(key=>!Object.keys(bindings).some(other=>stored?.[other]&&bindings[other].includes(key)));
  }
  if (!stored?.fullscreen && bindings.branch.includes('Alt+Enter')) {
    bindings.branch=bindings.branch.filter(k=>k!=='Alt+Enter');
    if(!bindings.branch.length && !Object.values(bindings).some(keys=>keys.includes('Alt+Shift+Enter')))
      bindings.branch.push('Alt+Shift+Enter');
  }
  if (!stored?.fullscreen) bindings.fullscreen=bindings.fullscreen.filter(key=>
    !Object.keys(bindings).some(id=>id!=='fullscreen' && bindings[id].includes(key)));
} catch {}
async function toggleFullscreen(){
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    PalmUI.notice('Tela cheia indisponível. Abra o Palm Tree em uma aba própria.');
  }
}
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.isComposing || e.target.closest('.listening'))return;
  const key=combo(e);
  if(!bindings.fullscreen.includes(key))return;
  if(key!=='F11' && (e.target.isContentEditable || e.target.closest('input,textarea,select')))return;
  if(key==='F11' && !document.fullscreenEnabled)return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if(!e.repeat)toggleFullscreen();
},true);
function combo(e,withoutShift=false) {
  const key=e.shiftKey && e.code?.startsWith('Digit')?e.code.slice(5):e.key===' '?'Espaço':e.key.length===1?e.key.toUpperCase():e.key;
  return [(e.ctrlKey||e.metaKey)&&'Ctrl',e.altKey&&'Alt',e.shiftKey&&!withoutShift&&key!=='?'&&'Shift',key].filter(Boolean).join('+');
}
const keyAction=key=>Object.keys(commands).find(id=>bindings[id].includes(key));
function reflectBindings() {
  for(const [id,[name,,,target]] of Object.entries(commands)) {
    if (!target) continue;
    const el=libEl(target);
    const label=name+(bindings[id].length?' ('+bindings[id].join(' / ')+')':'');
    if (el.hasAttribute('data-tip')) el.dataset.tip=label;
    else el.title=label;
    el.setAttribute('aria-label',label);
    el.removeAttribute('aria-keyshortcuts');
  }
  libEl('shortcuts').querySelector('kbd').textContent=bindings.help.join(' / ');
}
reflectBindings();
function showShortcuts() {
  showDetail('Atalhos de teclado');
  const note=element(detailBody,'small','Clique em uma tecla e pressione a nova combinação. Esc cancela. Ctrl também aceita Cmd.');
  const buttons=element(detailBody,'div',null,'shortcut-row');
  const action=(parent,label,run)=>{
    const b=element(parent,'button',label);
    b.type='button';b.onclick=run;return b;
  };
  function save() {
    reflectBindings();
    try {localStorage.setItem(keyPrefs,JSON.stringify(bindings))}
    catch {note.textContent='Alterações válidas apenas nesta sessão.'}
    render();
  }
  action(buttons,'Sem atalhos',()=>{for(const id in bindings)bindings[id]=[];save()});
  action(buttons,'Restaurar padrão',()=>{bindings=defaults();save()});
  const rows=element(detailBody,'div',null,'shortcut-rows');
  function render(){
    rows.replaceChildren();
    for(const [id,[name]] of Object.entries(commands)){
      const row=element(rows,'div',null,'shortcut-row');
      element(row,'span',name);
      const keys=bindings[id];
      for(const [i,key] of (keys.length?keys:['Definir']).entries()){
        const b=action(row,key,()=>{
          b.classList.add('listening');b.textContent='Pressione…';b.focus();
          b.onblur=()=>{b.textContent=key;b.classList.remove('listening');b.onkeydown=null};
          b.onkeydown=e=>{
            e.preventDefault();e.stopPropagation();
            if(['Control','Alt','Shift','Meta'].includes(e.key))return;
            if(e.key==='Escape'){b.blur();return}
            const value=combo(e), other=keyAction(value);
            if(other && keys[i]!==value){
              note.textContent='Já usado em '+commands[other][0]+'. Remova esse atalho primeiro.';
              b.textContent='Em uso';return;
            }
            keys[i]=value;save();
          };
        });
        b.setAttribute('aria-label',name+' · '+key);
      }
      if(keys.length)action(row,'×',()=>{bindings[id]=[];save()}).title='Remover atalhos de '+name;
    }
  }
  render();
  element(detailBody,'small','Shift acelera as setas e mantém proporções ao desenhar. Esc cancela a ação atual.');
}
libEl('shortcuts').onclick=showShortcuts;
let spaceZoomProject = null;
const pressedDirections=new Map();
document.addEventListener('keyup',e=>{
  fastPan=e.shiftKey;
  const code=e.code||e.key;
  const direction=pressedDirections.get(code);
  pressedDirections.delete(code);
  if(direction && heldArrows.delete(direction) && !heldArrows.size) stopKeyboardPan();
},true);
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.isComposing || finder.open || e.target.closest('dialog,input,textarea,select'))return;
  if(e.key==='Escape'){
    if(pencilIsDrawing){pencilIsDrawing=false;pencilCurrentStroke=null;redrawAllStrokes();}
    else if(styleBrush) cancelBrush();
    else if(gesture) endGesture();
    else if(placing || ['laser','eraser'].includes(currentTool)) setTool('select');
    else if(document.body.classList.contains('zen'))toggleZen();
    return;
  }
  if (gesture || cropImageId || pencilIsDrawing || isDragging || isResizing) return;
  const key=combo(e);
  let id=keyAction(key);
  if(id==='pasteStyle' && !copiedStyle)return;
  if(e.target.isContentEditable && !((id in typeCommands || ['bold','italic','undo','redo'].includes(id)) && (e.ctrlKey||e.metaKey||e.altKey) && e.target.closest('.node')) && !(id==='search' && (e.ctrlKey||e.metaKey)))return;
  if(!id && e.shiftKey && panDirections.has(keyAction(combo(e,true)))) id=keyAction(combo(e,true));
  fastPan=e.shiftKey;
  if ((id==='copy' && key==='Ctrl+C') || (id==='paste' && key==='Ctrl+V'))return;
  if(!id) {
    if(key==='Ctrl+C'||key==='Ctrl+V')e.preventDefault();
    return;
  }
  if(document.querySelector(':popover-open') && (panDirections.has(id)||key==='Espaço'))return;
  e.preventDefault();
  if(e.repeat)return;
  if (id==='fit' && key==='Espaço') {
    const projectId=activeProject?.id ?? "temporary";
    if (spaceZoomProject===projectId) {
      spaceZoomProject=null;
      return commands.zoom[2]();
    }
    spaceZoomProject=projectId;
    return fitView();
  }
  if(!panDirections.has(id)) return commands[id][2]();
  pressedDirections.set(e.code||e.key,id);
  heldArrows.add(id);
  if (heldArrows.size===1){
    panTime=performance.now();
    advancePan(1/60);
    panFrame=requestAnimationFrame(animatePan);
  }
});
