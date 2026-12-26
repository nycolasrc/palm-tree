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
const selection = () => [...selectedNodeIds].map(id => nodes[id]).filter(Boolean);
const layerIndex = n => layers.findIndex(l => l.id === n.layer);
const visibleNode = n => !!n && !layers[layerIndex(n)]?.hidden;
const visibleWire = w => visibleNode(nodes[w.from]) && visibleNode(nodes[w.to]);
const sizeWatcher = new ResizeObserver(() => syncFrames());

function styleLayer(n,el) {
  el.style.zIndex = 10 + layerIndex(n);
  el.style.visibility = visibleNode(n) ? '' : 'hidden';
  sizeWatcher.observe(el);
}
function copyMembership(src,dest,ids) {
  for (const key of ['group','frame']) {
    if (!src[key]) continue;
    if (!ids.has(src[key])) ids.set(src[key],crypto.randomUUID());
    dest[key] = ids.get(src[key]);
  }
  if (src.frame) dest.frameName = src.frameName;
}
function organizeChange(change) {
  saveUndo();
  change();
  for (const n of Object.values(nodes)) styleLayer(n,document.getElementById(n.id));
  renderWires();
  updateStatus();
  scheduleDraft();
}
function frameBoxes() {
  const boxes = new Map();
  for (const n of Object.values(nodes)) {
    if (!n.frame || !visibleNode(n)) continue;
    const el = document.getElementById(n.id);
    if (!el) continue;
    if (!boxes.has(n.frame)) boxes.set(n.frame,{
      id:n.frame, name:n.frameName || 'Frame', members:[],
      x:Infinity,y:Infinity,right:-Infinity,bottom:-Infinity
    });
    const box = boxes.get(n.frame);
    box.members.push(n);
    box.x = Math.min(box.x,n.x-24);
    box.y = Math.min(box.y,n.y-48);
    box.right = Math.max(box.right,n.x+el.offsetWidth+24);
    box.bottom = Math.max(box.bottom,n.y+el.offsetHeight+24);
    box.w = box.right-box.x;
    box.h = box.bottom-box.y;
  }
  return [...boxes.values()];
}
function selectMembers(members) {
  clearSelection();
  for (const n of members) markNode(n.id);
  updateStatus();
  updateNodeColorPickers();
}
function syncFrames() {
  const previous = new Map([...transformRoot.querySelectorAll('.tree-frame')].map(el => [el.dataset.frame,el]));
  for (const f of frameBoxes()) {
    let el = previous.get(f.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'tree-frame';
      el.dataset.frame = f.id;
      const handle = document.createElement('button');
      handle.title = 'Arrastar frame';
      handle.onmousedown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const members = frameBoxes().find(box => box.id === f.id).members;
        selectMembers(members);
        document.getElementById(members[0].id).dispatchEvent(new MouseEvent('mousedown',{
          clientX:e.clientX, clientY:e.clientY, bubbles:true
        }));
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
  if (panel.hidden || refreshPending) return;
  refreshPending = true;
  queueMicrotask(() => {
    refreshPending = false;
    updateOrganization();
  });
}
function updateOrganization() {
  if (panel.hidden) return;
  const chosen = selection();
  const all = Object.values(nodes);
  layerList.replaceChildren();
  for (const [i,l] of layers.entries()) {
    const row = document.createElement('div');
    row.className = 'layer-row';
    row.classList.toggle('active',l.id === activeLayer);
    const members = all.filter(n => n.layer === l.id);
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
      for (const n of chosen) n.layer = l.id;
      activeLayer = l.id;
    }),l.hidden || !chosen.some(n => n.layer !== l.id));
    action(row,'×','Remover camada vazia',() => organizeChange(() => {
      layers.splice(i,1);
      if (activeLayer === l.id) activeLayer = layers.find(other => !other.hidden).id;
    }),members.length > 0 || !layers.some(other => other !== l && !other.hidden));
    layerList.prepend(row);
  }
  document.getElementById('selection-count').textContent = chosen.length ? chosen.length+' na seleção' : 'Selecione nós ou formas no quadro';
  document.getElementById('make-group').disabled = chosen.length < 2;
  document.getElementById('split-group').disabled = !chosen.some(n => n.group);
  document.getElementById('make-frame').disabled = !chosen.length;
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
      for (const n of chosen) { n.frame = f.id; n.frameName = f.name; }
    }),!chosen.some(n => n.frame !== f.id));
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
  const chosen = selection();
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
document.addEventListener('keydown',e => {
  if (e.target.isContentEditable || e.target.matches('input,textarea,select') || e.key.toLowerCase() !== 'g' || !(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  membership('group',e.shiftKey);
});
