
// ═══════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════
let nodes = {};
let wires = [];
let nodeIdCounter = 1;
let wireIdCounter = 1;
let selectedNodeIds = new Set();
let selectedWireIds = new Set();

let viewX = 0, viewY = 0, viewScale = 1;
let isPanning = false, panStartX = 0, panStartY = 0;
let isSelecting = false, selStartX = 0, selStartY = 0;
let isDragging = false, dragNodes = {}, dragStartX = 0, dragStartY = 0;
let _nodeDragMoved = false;
let _dragWithShift = false;

let connectingFrom = null; // { nodeId, portSide }
let snapEnabled = true;
let gridSize = 20;
let currentTool = 'select'; // 'select' | 'pan' | 'pencil'
let dragWireSnapshot = {};

// ─── PENCIL TOOL STATE ───
let pencilDrawings = [];       // array of committed strokes
let pencilRedoStack = [];      // for redo after pencil undo
let pencilCurrentStroke = null;
let pencilIsDrawing = false;
let pencilColor = '#e8e8f0';
let pencilSize = 2;
let eraserWorldRadius = 18;
let pencilSubTool = 'draw';    // 'draw' | 'erase' | 'select'
let eraserIsActive = false;

// ─── STROKE SELECTION STATE ───
let selectedStrokeIds = new Set();   // indices into pencilDrawings

let strokeDragOrigins = [];  // [{idx, points snapshot}]
let isStrokeLasso = false;
let strokeLassoStart = { x: 0, y: 0 };

let undoStack = [], redoStack = [];
let fontFamily = "'Poppins', sans-serif";
let fontSize = 12;
let fontColor = '#d4d4e0';
let fontBold = false;

let ctxMenuPos = { x: 0, y: 0 };
let ctxMenuWireId = null; // wire id when right-clicking a wire

// ─── CLIPBOARD ───
let clipboard = null; // { nodes: [...], wires: [...], strokes: [...] }

// ─── RESIZE STATE ───
let isResizing = false;
let resizeNodeId = null;
let _nodeResizeMoved = false;
let resizeCorner = null; // 'nw' | 'ne' | 'sw' | 'se'
let resizeStartX = 0, resizeStartY = 0;
let resizeOrigX = 0, resizeOrigY = 0;
let resizeOrigW = 0, resizeOrigH = 0;

// ═══════════════════════════════════════════════
//  DOM REFS
// ═══════════════════════════════════════════════
const canvasWrap = document.getElementById('canvas-wrap');
const transformRoot = document.getElementById('transform-root');
const svgLayer = document.getElementById('svg-layer');
const wiresGroup = document.getElementById('wires-group');
const wireTempPath = document.getElementById('wire-temp-path');
const gridCanvas = document.getElementById('grid-canvas');
const gridCtx = gridCanvas.getContext('2d');
const selRect = document.getElementById('sel-rect');
const ctxMenu = document.getElementById('ctx-menu');
const zoomLabel = document.getElementById('zoom-label');
const drawCanvas = document.getElementById('draw-canvas');
const drawCtx = drawCanvas.getContext('2d');

// ═══════════════════════════════════════════════
//  GRID
// ═══════════════════════════════════════════════
function drawGrid() {
  const W = canvasWrap.clientWidth;
  const H = canvasWrap.clientHeight;
  if (gridCanvas.width !== W) gridCanvas.width = W;
  if (gridCanvas.height !== H) gridCanvas.height = H;
  const ctx = gridCtx;
  ctx.clearRect(0, 0, W, H);

  const gs = gridSize * viewScale;
  const ox = ((viewX % gs) + gs) % gs;
  const oy = ((viewY % gs) + gs) % gs;

  paintGrid(ctx, W, H, gs, ox, oy);
}

function paintGrid(ctx, W, H, step, ox, oy) {
  if (pattern.value === 'none' || step <= 0) return;
  while (step < 6) step *= 2;
  ctx.fillStyle = '#343440';
  if (pattern.value === 'dots') {
    for (let x = ox; x < W; x += step)
      for (let y = oy; y < H; y += step) ctx.fillRect(x - .5, y - .5, 1.5, 1.5);
    return;
  }
  for (let y = oy; y < H; y += step) ctx.fillRect(0, Math.floor(y), W, 1);
  if (pattern.value === 'squares')
    for (let x = ox; x < W; x += step) ctx.fillRect(Math.floor(x), 0, 1, H);
}

// ═══════════════════════════════════════════════
//  TRANSFORM
// ═══════════════════════════════════════════════
function applyTransform() {
  transformRoot.style.transform = `translate(${viewX}px,${viewY}px) scale(${viewScale})`;
  svgLayer.style.transform = `translate(${viewX}px,${viewY}px) scale(${viewScale})`;
  svgLayer.style.transformOrigin = '0 0';
  zoomLabel.textContent = Math.round(viewScale * 100) + '%';
  drawGrid();
  redrawAllStrokes();
}

function screenToWorld(sx, sy) {
  return { x: (sx - viewX) / viewScale, y: (sy - viewY) / viewScale };
}

function snap(v) {
  if (!snapEnabled) return v;
  return Math.round(v / gridSize) * gridSize;
}

// ═══════════════════════════════════════════════
//  NODES
// ═══════════════════════════════════════════════
function createNode(x, y, title = null, text = '', color = '#282832', border = '#3a3a50', bar = '#4caf7d', showTitle = false, skipUndo = false) {
  if (!skipUndo) saveUndo();
  const id = 'n' + (nodeIdCounter++);
  const sx = snap(x); const sy = snap(y);
  nodes[id] = { layer:activeLayer, id, x: sx, y: sy, title: title || 'Nó ' + Object.keys(nodes).length, text, color, border, bar, w: 140, h: null, showTitle, type: 'node' };
  renderNode(id);
  updateStatus();
  return id;
}

function createJunctionNode(x, y, skipUndo = false) {
  if (!skipUndo) saveUndo();
  const id = 'n' + (nodeIdCounter++);
  const sx = snap(x); const sy = snap(y);
  nodes[id] = { layer:activeLayer, id, x: sx, y: sy, type: 'junction', w: 140, h: 140/3 };
  renderJunctionNode(id);
  updateStatus();
  return id;
}

const FLOW_DIRS = [null, 'up', 'right', 'down', 'left'];
const DIR_ROT = { up: '0deg', right: '90deg', down: '180deg', left: '270deg' };

function renderJunctionNode(id) {
  const n = nodes[id];
  let el = document.getElementById(id);

  if (!el) {
    // Build DOM once
    el = document.createElement('div');
    el.className = 'node-junction';
    el.id = id;
    el.innerHTML = `
      <div class="junction-arrow">
        <div class="j-rot">
          <svg viewBox="0 0 18 18" fill="none">
            <path d="M9 14V4M4 9l5-5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>
      <div class="junction-center"></div>
      <div class="port port-top"    data-node="${id}" data-side="top"><div class="port-dot"></div></div>
      <div class="port port-bottom" data-node="${id}" data-side="bottom"><div class="port-dot"></div></div>
      <div class="port port-left"   data-node="${id}" data-side="left"><div class="port-dot"></div></div>
      <div class="port port-right"  data-node="${id}" data-side="right"><div class="port-dot"></div></div>
    `;
    transformRoot.appendChild(el);
    styleLayer(n,el);
    bindNodeEvents(el, id);

    el.querySelectorAll('.port').forEach(port => {
      port.addEventListener('mousedown', onPortMouseDown);
    });

    // Mousedown on center cycles direction — bypasses preventDefault on parent mousedown
    el.querySelector('.junction-center').addEventListener('mousedown', e => {
      e.stopPropagation(); // prevent drag/select
      e.preventDefault();
      const cur = FLOW_DIRS.indexOf(nodes[id].flowDir ?? null);
      nodes[id].flowDir = FLOW_DIRS[(cur + 1) % FLOW_DIRS.length];
      updateJunctionArrow(id);
    });
  }

  el.style.left = n.x + 'px';
  el.style.top  = n.y + 'px';
  el.classList.toggle('selected', selectedNodeIds.has(id));
  updateJunctionArrow(id);
}

function updateJunctionArrow(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const dir = nodes[id].flowDir ?? null;
  el.classList.toggle('flow-active', !!dir);
  const rot = el.querySelector('.j-rot');
  if (rot) rot.style.transform = `rotate(${dir ? DIR_ROT[dir] : '0deg'})`;
}

// Geometry shared by the menu, the editor and the PNG renderer.
const figures = {
  rect: ['Retângulo', 'M0 0H100V100H0Z', 'R'],
  ellipse: ['Elipse', 'M0 50A50 50 0 1 0 100 50A50 50 0 1 0 0 50Z', 'O'],
  diamond: ['Losango', 'M50 0L100 50 50 100 0 50Z', 'D'],
  triangle: ['Triângulo', 'M50 0L100 100H0Z', ''],
  hexagon: ['Hexágono', 'M25 0H75L100 50 75 100H25L0 50Z', ''],
  text: ['Texto livre', 'M10 20V5H90V20M50 5V95M30 95H70', 'T']
};
const figureButton = document.getElementById('figure-button');
const figureMenu = document.getElementById('figure-menu');
let placing = null;
function figureSVG(kind) {
  return '<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="' + figures[kind][1] + '"/></svg>';
}
function armFigure(kind) {
  setTool('select');
  placing = kind;
  figureButton.classList.add('active');
  canvasWrap.classList.add('placing');
  figureMenu.hidePopover();
}
for (const [kind, [label, , shortcut]] of Object.entries(figures)) {
  const option = document.createElement('button');
  option.dataset.figure = kind;
  option.innerHTML = figureSVG(kind) + label + '<kbd>' + shortcut + '</kbd>';
  option.onclick = () => armFigure(kind);
  figureMenu.append(option);
}
figureMenu.addEventListener('toggle', () => {
  const rect = figureButton.getBoundingClientRect();
  figureMenu.style.left = Math.max(4, Math.min(rect.left, innerWidth - 180)) + 'px';
  figureMenu.style.top = rect.bottom + 5 + 'px';
});
function editFigure(el) {
  const field = el.querySelector('.node-text');
  field.contentEditable = 'plaintext-only';
  field.focus();
  const range = document.createRange();
  range.selectNodeContents(field);
  range.collapse(false);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}
function decorateFigure(el, n, field) {
  el.dataset.figure = n.figure;
  field.contentEditable = 'false';
  field.dataset.ph = n.figure === 'text' ? 'Digite aqui…' : '';
  if (n.figure !== 'text') {
    el.insertAdjacentHTML('afterbegin', figureSVG(n.figure));
    const svg = el.firstElementChild;
    svg.style.fill = n.color;
    svg.style.stroke = n.border;
  }
  el.ondblclick = e => {
    if (!e.target.closest('.port,.resize-handle') && !field.isContentEditable) editFigure(el);
  };
  field.onkeydown = e => {
    if (e.key === 'Escape') field.blur();
  };
  field.onblur = () => { field.contentEditable = 'false'; };
  field.onbeforeinput = () => {
    if (!field.dataset.edited) { saveUndo(); field.dataset.edited = '1'; }
  };
  field.onfocus = () => { delete field.dataset.edited; };
  field.addEventListener('input', updateWires);
}

canvasWrap.addEventListener('mousedown', event => {
  if (!placing || event.button !== 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  document.activeElement.blur();
  const kind = placing;
  const rect = canvasWrap.getBoundingClientRect();
  const point = e => screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  const start = point(event);
  const preview = document.createElement('div');
  preview.className = 'figure-preview';
  preview.innerHTML = figureSVG(kind === 'text' ? 'rect' : kind);
  transformRoot.append(preview);
  let box;
  function move(e) {
    const end = point(e);
    let dx = snap(end.x) - snap(start.x), dy = snap(end.y) - snap(start.y);
    if (e.shiftKey && kind !== 'text') {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = Math.sign(dx || 1) * side;
      dy = Math.sign(dy || 1) * side;
    }
    const click = Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 5;
    const w = click ? 160 : Math.max(40, Math.abs(dx));
    const h = kind === 'text' ? 36 : click ? 100 : Math.max(40, Math.abs(dy));
    const x = snap(start.x) - (dx < 0 ? w : 0);
    const y = snap(start.y) - (dy < 0 && kind !== 'text' ? h : 0);
    box = { x, y, w, h };
    Object.assign(preview.style, {left:x+'px', top:y+'px', width:w+'px', height:h+'px'});
  }
  function cancel() {
    preview.remove();
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', finish);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', escape);
    setTool('select');
  }
  function escape(e) { if (e.key === 'Escape') cancel(); }
  function finish(e) {
    move(e);
    cancel();
    saveUndo();
    clearSelection();
    const id = 'n' + nodeIdCounter++;
    nodes[id] = { layer:activeLayer, ...box, id, type:'node', figure:kind, title:'', text:'', showTitle:false,
      color:'#243f38', border:'#67cea0', bar:'#4caf7d', fontFamily, fontColor,
      fontSize: kind === 'text' ? 20 : 14, bold:fontBold };
    renderNode(id);
    selectNode(id);
    if (kind === 'text') editFigure(document.getElementById(id));
    scheduleDraft();
  }
  move(event);
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', finish);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', escape);
}, true);

function exportFigure(ctx, n, el, x, y, width, height, scale) {
  ctx.save();
  ctx.translate(x, y);
  if (n.figure !== 'text') {
    const path = new Path2D();
    path.addPath(new Path2D(figures[n.figure][1]), new DOMMatrix().scale(width/100, height/100));
    ctx.fillStyle = n.color;
    ctx.strokeStyle = n.border;
    ctx.lineWidth = 2 * scale;
    ctx.fill(path);
    ctx.stroke(path);
  }
  const field = el.querySelector('.node-text');
  const style = getComputedStyle(field);
  const size = parseFloat(style.fontSize);
  ctx.scale(scale, scale);
  ctx.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
  ctx.fillStyle = style.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = n.figure === 'text' ? 'left' : 'center';
  const lines = [];
  for (const paragraph of n.text.split('\n')) {
    let line = '';
    for (const char of paragraph) {
      if (line && ctx.measureText(line + char).width > field.clientWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    lines.push(line);
  }
  const lineHeight = parseFloat(style.lineHeight);
  const cx = n.figure === 'text' ? 6 : width / scale / 2;
  const cy = height / scale * (n.figure === 'triangle' ? .65 : .5);
  lines.forEach((line, i) => ctx.fillText(line, cx, cy + (i - (lines.length-1)/2) * lineHeight));
  ctx.restore();
}

function renderNode(id) {
  const n = nodes[id];
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.className = 'node';
    el.id = id;
    transformRoot.appendChild(el);
    styleLayer(n,el);
    bindNodeEvents(el, id);
  }

  el.style.left = n.x + 'px';
  el.style.top = n.y + 'px';
  el.style.width = n.w + 'px';
  el.style.height = n.h ? n.h + 'px' : '';
  if (n.figure) {
    el.style.minHeight = el.style.height;
    el.style.height = 'auto';
  }
  el.style.background = n.color;
  el.style.borderColor = n.border;

  el.innerHTML = `
    ${n.showTitle !== false ? `
    <div class="node-header" style="background:${n.headerColor || 'var(--node-header)'}">
      <div class="node-green-bar" style="background:${n.bar}"></div>
      <div class="node-title" contenteditable="true" spellcheck="false"
        style="font-family:${nodes[id].fontFamily||fontFamily};font-size:${nodes[id].fontSize||fontSize}px;color:${nodes[id].fontColor||fontColor};font-weight:${nodes[id].bold ? '700' : '400'}"
      ></div>
    </div>` : `<div class="node-green-bar" style="background:${n.bar};position:relative;height:3px;border-radius:4px 4px 0 0"></div>`}
    <div class="node-body">
      <div class="node-text" contenteditable="true" spellcheck="false" data-ph="Texto..."
        style="font-family:${nodes[id].fontFamily||fontFamily};font-size:${nodes[id].fontSize||fontSize}px;color:${nodes[id].fontColor||fontColor};font-weight:${nodes[id].bold ? '700' : '400'}"
      ></div>
    </div>
    <div class="port port-top" data-node="${id}" data-side="top"><div class="port-dot"></div></div>
    <div class="port port-bottom" data-node="${id}" data-side="bottom"><div class="port-dot"></div></div>
    <div class="port port-left" data-node="${id}" data-side="left"><div class="port-dot"></div></div>
    <div class="port port-right" data-node="${id}" data-side="right"><div class="port-dot"></div></div>
    <div class="resize-handle resize-nw" data-resize="nw"></div>
    <div class="resize-handle resize-ne" data-resize="ne"></div>
    <div class="resize-handle resize-sw" data-resize="sw"></div>
    <div class="resize-handle resize-se" data-resize="se"></div>
  `;

  el.classList.toggle('selected', selectedNodeIds.has(id));

  // Bind title/text edit
  const titleEl = el.querySelector('.node-title');
  const textEl = el.querySelector('.node-text');
  textEl.textContent = n.text ?? '';
  if (n.figure) decorateFigure(el, n, textEl);
  if (titleEl) {
    titleEl.textContent = n.title ?? '';
    titleEl.addEventListener('input', () => { nodes[id].title = titleEl.textContent; });
    titleEl.addEventListener('mousedown', e => e.stopPropagation());
  }
  textEl.addEventListener('input', () => { nodes[id].text = n.figure ? textEl.innerText : textEl.textContent; });
  textEl.addEventListener('mousedown', e => { if (textEl.isContentEditable) e.stopPropagation(); });

  // Bind ports
  el.querySelectorAll('.port').forEach(port => {
    port.addEventListener('mousedown', onPortMouseDown);
  });

  // Bind resize handles
  el.querySelectorAll('.resize-handle').forEach(handle => {
    handle.addEventListener('mousedown', e => onResizeMouseDown(e, id, handle.dataset.resize));
  });
}

function bindNodeEvents(el, id) {
  el.addEventListener("mousedown", e => {
    if (e.target.isContentEditable && !selectedNodeIds.has(id)) {
      if (!e.shiftKey) clearSelection();
      selectNode(id);
    }
  }, true);
  el.addEventListener('mousedown', e => {
    if (e.target.closest('.port')) return;
    if (e.target.closest('.resize-handle')) return;
    if (e.target.isContentEditable) return;
    e.stopPropagation();

    if (!e.shiftKey && !selectedNodeIds.has(id)) {
      clearSelection();
    }
    selectNode(id);

    isDragging = true;
    _nodeDragMoved = false;
    _dragWithShift = e.shiftKey;
    capturePendingUndo();
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragNodes = {};
    selectedNodeIds.forEach(nid => {
      dragNodes[nid] = { ox: nodes[nid].x, oy: nodes[nid].y };
    });
    // Snapshot wire ports so internal wires can be restored each frame
    dragWireSnapshot = {};
    wires.forEach(w => {
      dragWireSnapshot[w.id] = { fromSide: w.fromSide, toSide: w.toSide };
    });

    e.preventDefault();
  });

  el.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!selectedNodeIds.has(id)) { clearSelection(); selectNode(id); }
    showCtxMenu(e.clientX, e.clientY);
  });
}

function moveNode(id, x, y) {
  nodes[id].x = x; nodes[id].y = y;
  const el = document.getElementById(id);
  if (el) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
  updateWires();
}

function onResizeMouseDown(e, id, corner) {
  e.stopPropagation();
  e.preventDefault();
  capturePendingUndo();
  _nodeResizeMoved = false;
  isResizing = true;
  resizeNodeId = id;
  resizeCorner = corner;
  resizeStartX = e.clientX;
  resizeStartY = e.clientY;
  const n = nodes[id];
  const el = document.getElementById(id);
  resizeOrigX = n.x;
  resizeOrigY = n.y;
  resizeOrigW = el ? el.offsetWidth  : (n.w || 140);
  resizeOrigH = el ? el.offsetHeight : (n.h || 80);
  document.body.style.cursor = corner + '-resize';
  if (!selectedNodeIds.has(id)) { clearSelection(); selectNode(id); }
}

function copySelected() {
  const hasNodes   = selectedNodeIds.size > 0;
  const hasStrokes = selectedStrokeIds.size > 0;
  // Copy all selected unlocked images
  const imagesToCopy = [...selectedBgImageIds]
    .map(id => bgImages.find(i => i.id === id))
    .filter(img => img && !img.locked);

  if (!hasNodes && !hasStrokes && !imagesToCopy.length) return;

  // Deep-copy selected nodes
  const copiedNodes = [];
  selectedNodeIds.forEach(id => {
    copiedNodes.push(JSON.parse(JSON.stringify(nodes[id])));
  });

  // Copy wires that connect two copied nodes
  const idSet = new Set([...selectedNodeIds]);
  const copiedWires = wires
    .filter(w => idSet.has(w.from) && idSet.has(w.to))
    .map(w => JSON.parse(JSON.stringify(w)));

  // Deep-copy selected strokes
  const copiedStrokes = [];
  selectedStrokeIds.forEach(idx => {
    if (pencilDrawings[idx]) copiedStrokes.push(JSON.parse(JSON.stringify(pencilDrawings[idx])));
  });

  // Copy selected images (first one is "primary" for single-paste compat)
  const copiedImages = imagesToCopy.map(img => JSON.parse(JSON.stringify(img)));

  clipboard = { nodes: copiedNodes, wires: copiedWires, strokes: copiedStrokes, images: copiedImages };
}

function pasteClipboard() {
  if (!clipboard) return;
  saveUndo();

  const OFFSET = 30;
  const newIds = [];
  const idMap  = {}; // old id → new id

  // Paste nodes
  const copies = new Map();
  clipboard.nodes.forEach(n => {
    let nid;
    if (n.type === 'junction') {
      nid = createJunctionNode(n.x + OFFSET, n.y + OFFSET, true);
    } else {
      nid = createNode(n.x + OFFSET, n.y + OFFSET, n.title, n.text, n.color, n.border, n.bar, n.showTitle, true);
      // Copy extra props
      Object.assign(nodes[nid], {
        fontFamily: n.fontFamily, fontSize: n.fontSize,
        fontColor: n.fontColor, bold: n.bold,
        w: n.w, h: n.h, figure: n.figure,
      });
      renderNode(nid);
    }
    copyMembership(n,nodes[nid],copies);
    idMap[n.id] = nid;
    newIds.push(nid);
  });

  // Paste wires between pasted nodes
  clipboard.wires.forEach(w => {
    const from = idMap[w.from], to = idMap[w.to];
    if (from && to) wires.push({ ...w, id: wireIdCounter++, from, fromSide: w.fromSide, to, toSide: w.toSide });
  });

  // Paste strokes
  clipboard.strokes.forEach(s => {
    const copy = JSON.parse(JSON.stringify(s));
    copy.points = copy.points.map(p =>
      Array.isArray(p) ? [p[0] + OFFSET, p[1] + OFFSET, p[2]] : { x: p.x + OFFSET, y: p.y + OFFSET }
    );
    copy.layer = activeLayer;
    copyMembership(s,copy,copies);
    pencilDrawings.push(copy);
  });

  // Paste images if any were copied
  const pastedImageIds = [];
  const imagesToPaste = clipboard.images || (clipboard.image ? [clipboard.image] : []); // back-compat
  imagesToPaste.forEach(ci => {
    const newImgId = 'img' + (bgImageCounter++);
    const maxZ = bgImages.length > 0 ? Math.max(...bgImages.map(i => i.zIndex)) : 0;
    bgImages.push({ ...JSON.parse(JSON.stringify(ci)), id: newImgId, x: ci.x + OFFSET, y: ci.y + OFFSET, zIndex: maxZ + 1, locked: false });
    bgImages.at(-1).layer = activeLayer;
    copyMembership(ci,bgImages.at(-1),copies);
    renderBgImage(newImgId);
    pastedImageIds.push(newImgId);
  });

  // Select pasted nodes/wires/strokes
  clearSelection(); // this also deselectBgImages — we re-select images below
  newIds.forEach(id => selectNode(id));
  selectedStrokeIds.clear();
  if (clipboard.strokes.length > 0) {
    const start = pencilDrawings.length - clipboard.strokes.length;
    for (let i = start; i < pencilDrawings.length; i++) selectedStrokeIds.add(i);
  }

  // Re-select pasted images AFTER clearSelection
  if (pastedImageIds.length === 1) {
    selectBgImage(pastedImageIds[0]);
  } else if (pastedImageIds.length > 1) {
    selectedBgImageIds = new Set(pastedImageIds);
    selectedBgImageId = pastedImageIds[0];
    pastedImageIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('img-selected');
    });
    showImgPanelMulti();
  }

  renderWires();
  redrawAllStrokes();
  updateStatus();
}

function deleteSelected() {
  const hasNodes = selectedNodeIds.size > 0;
  const hasWires = selectedWireIds.size > 0;
  const hasStrokes = selectedStrokeIds.size > 0;
  const imagesToDelete = [...selectedBgImageIds].filter(id => {
    const img = bgImages.find(i => i.id === id);
    return img && !img.locked;
  });
  if (!hasNodes && !hasWires && !hasStrokes && !imagesToDelete.length) return;
  saveUndo();
  // Delete nodes
  selectedNodeIds.forEach(id => {
    wires = wires.filter(w => w.from !== id && w.to !== id);
    delete nodes[id];
    const el = document.getElementById(id);
    if (el) el.remove();
  });
  // Delete wires
  selectedWireIds.forEach(wid => {
    wires = wires.filter(w => w.id !== wid);
  });
  selectedNodeIds.clear(); selectedWireIds.clear();
  // Delete selected strokes
  if (hasStrokes) {
    pencilDrawings = pencilDrawings.filter((_, idx) => !selectedStrokeIds.has(idx));
    selectedStrokeIds.clear();
    redrawAllStrokes();
  }
  // Delete all selected images
  imagesToDelete.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
  bgImages = bgImages.filter(i => !imagesToDelete.includes(i.id));
  deselectBgImages();
  renderWires(); updateStatus();
}

function duplicateSelected() {
  if (selection().some(n => n.group || n.src || n.points)) {
    const old = clipboard;
    copySelected();
    pasteClipboard();
    clipboard = old;
    return;
  }
  if (selectedNodeIds.size === 0) return;
  saveUndo();
  const newIds = [];
  const copies = new Map();
  selectedNodeIds.forEach(id => {
    const n = nodes[id];
    if (n.type === 'junction') {
      const nid = createJunctionNode(n.x + 30, n.y + 30, true);
      copyMembership(n,nodes[nid],copies);
      newIds.push(nid);
    } else {
      const nid = createNode(n.x + 40, n.y + 40, n.title + ' (cópia)', n.text, n.color, n.border, n.bar, n.showTitle, true);
      Object.assign(nodes[nid], {
        fontFamily: n.fontFamily, fontSize: n.fontSize,
        fontColor: n.fontColor, bold: n.bold,
        w: n.w, h: n.h, figure: n.figure,
      });
      renderNode(nid);
      copyMembership(n,nodes[nid],copies);
      newIds.push(nid);
    }
  });
  syncFrames();
  clearSelection();
  newIds.forEach(id => selectNode(id));
}

function selectNode(id) {
  const node = nodes[id];
  if (!visibleNode(node)) return;
  if (node.group && node !== isolated) {
    markPeers(node.group);
  } else markNode(id);
  updateStatus();
  updateNodeColorPickers();
}
function markNode(id) {
  selectedNodeIds.add(id);
  const el = document.getElementById(id);
  if (el) el.classList.add('selected');
}

function clearSelection() {
  isolated = null;
  if (selectedStrokeIds.size) { selectedStrokeIds.clear(); redrawAllStrokes(); }
  selectedNodeIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('selected');
  });
  selectedNodeIds.clear();
  selectedWireIds.forEach(wid => {
    const el = document.getElementById('w' + wid);
    if (el) el.classList.remove('selected');
  });
  selectedWireIds.clear();
  // Clear image selection too
  deselectBgImages();
  updateStatus();
}

// ═══════════════════════════════════════════════
//  WIRES
// ═══════════════════════════════════════════════
function getPortPos(nodeId, side) {
  const n = nodes[nodeId];
  const el = document.getElementById(nodeId);
  if (!el || !n) return { x: 0, y: 0 };

  // Junction: ports connect to the exact center of each edge
  if (n.type === 'junction') {
    const {w,h} = itemRect(n);
    switch (side) {
      case 'top':    return { x: n.x + w/2, y: n.y };
      case 'bottom': return { x: n.x + w/2, y: n.y + h };
      case 'left':   return { x: n.x,       y: n.y + h/2 };
      case 'right':  return { x: n.x + w,   y: n.y + h/2 };
    }
  }

  const {w,h} = itemRect(n);
  switch (side) {
    case 'top':    return { x: n.x + w/2, y: n.y };
    case 'bottom': return { x: n.x + w/2, y: n.y + h };
    case 'left':   return { x: n.x,       y: n.y + h/2 };
    case 'right':  return { x: n.x + w,   y: n.y + h/2 };
  }
}

function cubicPath(x1, y1, x2, y2, s1, s2) {
  const horiz = (s1 === 'right' || s1 === 'left') && (s2 === 'left' || s2 === 'right');
  const vert  = (s1 === 'top'   || s1 === 'bottom') && (s2 === 'top' || s2 === 'bottom');

  // Straight line when axis-aligned
  if (horiz && Math.abs(y1 - y2) < 1) return `M${x1},${y1} L${x2},${y2}`;
  if (vert  && Math.abs(x1 - x2) < 1) return `M${x1},${y1} L${x2},${y2}`;

  const dist = Math.max(40, Math.hypot(x2 - x1, y2 - y1) * 0.45);
  let cx1 = x1, cy1 = y1, cx2 = x2, cy2 = y2;

  if (s1 === 'right')  cx1 = x1 + dist;
  else if (s1 === 'left')   cx1 = x1 - dist;
  else if (s1 === 'bottom') cy1 = y1 + dist;
  else if (s1 === 'top')    cy1 = y1 - dist;

  if (s2 === 'left')   cx2 = x2 - dist;
  else if (s2 === 'right')  cx2 = x2 + dist;
  else if (s2 === 'top')    cy2 = y2 - dist;
  else if (s2 === 'bottom') cy2 = y2 + dist;

  return `M${x1},${y1} C${cx1},${cy1} ${cx2},${cy2} ${x2},${y2}`;
}

let linkPreview = null;
function renderWires() {
  syncFrames();
  wiresGroup.innerHTML = '';
  wires.forEach(w => {
    if (!visibleWire(w)) return;
    if (linkPreview?.id === w.id) w = linkPreview;
    const p1 = getPortPos(w.from, w.fromSide);
    const p2 = getPortPos(w.to,   w.toSide);
    if (!p1 || !p2) return;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', cubicPath(p1.x, p1.y, p2.x, p2.y, w.fromSide, w.toSide));
    path.setAttribute('class', 'wire' + (selectedWireIds.has(w.id) ? ' selected' : ''));
    path.id = 'w' + w.id;
    const hitPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (w.route === 'line') path.setAttribute('d', 'M'+p1.x+','+p1.y+' L'+p2.x+','+p2.y);
    if (w.dashed) path.setAttribute('stroke-dasharray','7 5');
    hitPath.setAttribute('d', path.getAttribute('d'));
    hitPath.setAttribute('fill', 'none');
    hitPath.setAttribute('stroke', 'transparent');
    hitPath.setAttribute('stroke-width', '12');
    hitPath.style.cursor = 'pointer';
    hitPath.style.pointerEvents = 'stroke';

    const selectWire = (e) => {
      e.stopPropagation();
      if (!e.shiftKey) clearSelection();
      selectedWireIds.add(w.id);
      path.classList.add('selected');
      updateStatus();
    };

    hitPath.addEventListener('mousedown', e => { if (e.button !== 0) return; selectWire(e); });
    path.addEventListener('mousedown', e => { if (e.button !== 0) return; selectWire(e); });
    const edit = e => { e.stopPropagation(); editLink(w, e.clientX, e.clientY); };
    path.addEventListener('dblclick', edit);
    hitPath.addEventListener('dblclick', edit);
    hitPath.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      ctxMenuPos = { x: e.clientX, y: e.clientY };
      ctxMenuWireId = w.id;
      if (!e.shiftKey) clearSelection();
      selectedWireIds.add(w.id);
      path.classList.add('selected');
      updateStatus();
      showCtxMenuForWire(e.clientX, e.clientY);
    });
    path.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      ctxMenuPos = { x: e.clientX, y: e.clientY };
      ctxMenuWireId = w.id;
      if (!e.shiftKey) clearSelection();
      selectedWireIds.add(w.id);
      path.classList.add('selected');
      updateStatus();
      showCtxMenuForWire(e.clientX, e.clientY);
    });
    wiresGroup.appendChild(path);
    wiresGroup.appendChild(hitPath);
    decorateLink(w, path);
  });
  document.getElementById('st-wires').textContent = wires.length;
}

function updateWires() { renderWires(); }

// ─── Best side: pick the port that makes the straightest line ───
function bestSide(fromId, toId) {
  const a = nodes[fromId];
  const b = nodes[toId];
  if (!a || !b) return { fromSide: 'right', toSide: 'left' };

  const {w:aw,h:ah} = itemRect(a);
  const {w:bw,h:bh} = itemRect(b);

  const aCx = a.x + aw / 2, aCy = a.y + ah / 2;
  const bCx = b.x + bw / 2, bCy = b.y + bh / 2;
  const dx = bCx - aCx, dy = bCy - aCy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { fromSide: 'right', toSide: 'left' }
      : { fromSide: 'left',  toSide: 'right' };
  } else {
    return dy >= 0
      ? { fromSide: 'bottom', toSide: 'top' }
      : { fromSide: 'top',    toSide: 'bottom' };
  }
}

// ─── Recalc all wire ports for a moved node ───
function recalcWiresForNode(id) {
  let changed = false;
  wires.forEach(w => {
    if (w.from === id || w.to === id) {
      const otherId = w.from === id ? w.to : w.from;
      // Only recalc if the other end is NOT also being dragged
      if (dragNodes && dragNodes[otherId]) return;
      const { fromSide, toSide } = bestSide(w.from, w.to);
      w.fromSide = fromSide;
      w.toSide   = toSide;
      changed = true;
    }
  });
  if (changed) renderWires();
  else updateWires();
}

function addWire(from, fromSide, to, toSide) {
  if (from === to) return;
  const exists = wires.find(w => w.from === from && w.to === to && w.fromSide === fromSide && w.toSide === toSide);
  if (exists) return;
  saveUndo();
  wires.push({ id: wireIdCounter++, from, fromSide, to, toSide });
  renderWires();
}

// ─── Check if a node's bounding box intersects a wire path ───
function pointNearSegment(px, py, x1, y1, x2, y2, thresh) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx*dx + dy*dy;
  if (lenSq === 0) return Math.hypot(px-x1, py-y1) < thresh;
  let t = ((px-x1)*dx + (py-y1)*dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1+t*dx), py - (y1+t*dy)) < thresh;
}

function nodeIntersectsWire(nodeId, wire) {
  const n = nodes[nodeId];
  const el = document.getElementById(nodeId);
  if (!n || !el || !visibleWire(wire)) return false;
  const {w:nw,h:nh} = itemRect(n);
  const ncx = n.x + nw/2, ncy = n.y + nh/2;

  const p1 = getPortPos(wire.from, wire.fromSide);
  const p2 = getPortPos(wire.to,   wire.toSide);
  if (!p1 || !p2) return false;

  // Sample points along the bezier and check proximity to node center
  const thresh = Math.max(nw, nh) * 0.6;
  for (let t = 0; t <= 1; t += 0.05) {
    const bx = p1.x + (p2.x - p1.x) * t;
    const by = p1.y + (p2.y - p1.y) * t;
    if (Math.hypot(ncx - bx, ncy - by) < thresh) return true;
  }
  return false;
}

// ─── Auto-insert node into wire on drop ───
function tryExtractNodeFromWire(nodeId) {
  // Find all wires coming INTO this node and going OUT of this node
  const incoming = wires.filter(w => w.to === nodeId);
  const outgoing = wires.filter(w => w.from === nodeId);
  // For each incoming+outgoing pair, reconnect them directly (bridging around this node)
  incoming.forEach(inW => {
    outgoing.forEach(outW => {
      const alreadyExists = wires.some(w => w.from === inW.from && w.to === outW.to);
      if (!alreadyExists && inW.from !== outW.to) {
        addWire(inW.from, inW.fromSide, outW.to, outW.toSide);
      }
    });
  });
  // Remove all wires connected to this node
  const toRemove = new Set([...incoming, ...outgoing].map(w => w.id));
  wires = wires.filter(w => !toRemove.has(w.id));
  toRemove.forEach(wid => {
    const el = document.getElementById(wid);
    if (el) el.remove();
  });
}

function tryInsertNodeIntoWire(nodeId) {
  const n = nodes[nodeId];
  if (!n) return;

  // Find a wire this node was dropped onto (exclude wires already connected to it)
  const hit = wires.find(w =>
    w.from !== nodeId && w.to !== nodeId && nodeIntersectsWire(nodeId, w)
  );
  if (!hit) return;

  saveUndo();
  const fromId   = hit.from, fromSide = hit.fromSide;
  const toId     = hit.to,   toSide   = hit.toSide;

  // Remove old wire
  wires = wires.filter(w => w.id !== hit.id);

  // Insert: from → node → to, using best sides
  const s1 = bestSide(fromId, nodeId);
  const s2 = bestSide(nodeId, toId);
  wires.push({ ...hit, id: wireIdCounter++, from: fromId, fromSide: s1.fromSide, to: nodeId,   toSide: s1.toSide });
  wires.push({ ...hit, label: "", id: wireIdCounter++, from: nodeId, fromSide: s2.fromSide, to: toId,     toSide: s2.toSide });

  renderWires();
}

// ═══════════════════════════════════════════════
//  PORT CONNECTING
// ═══════════════════════════════════════════════
function onPortMouseDown(e) {
  e.stopPropagation();
  e.preventDefault();
  const port = e.currentTarget;
  const nodeId = port.dataset.node;
  const side = port.dataset.side;
  connectingFrom = { nodeId, side };
  canvasWrap.classList.add('connecting');

  wireTempPath.style.display = '';
  const p = getPortPos(nodeId, side);
  wireTempPath.setAttribute('d', `M${p.x},${p.y} C${p.x},${p.y} ${p.x},${p.y} ${p.x},${p.y}`);
}

// ═══════════════════════════════════════════════
//  CANVAS EVENTS
// ═══════════════════════════════════════════════
canvasWrap.addEventListener('mousedown', e => {
  if (currentTool === 'pencil') return; // handled by capture listener

  // Middle mouse or alt+click = pan from anywhere (including over images)
  if (e.button === 1 || (e.button === 0 && currentTool === 'pan') || (e.button === 0 && e.altKey)) {
    e.preventDefault();
    isPanning = true;
    panStartX = e.clientX - viewX;
    panStartY = e.clientY - viewY;
    canvasWrap.classList.add('panning');
    return;
  }

  if (e.target === canvasWrap || e.target === gridCanvas || e.target === transformRoot || e.target === svgLayer) {
    hideCtxMenu();
    if (e.button === 0) {
      const r = canvasWrap.getBoundingClientRect();
      // Mixed-item hit testing runs in the capture phase in organize.js.
      clearSelection();
      isSelecting = true;
      selStartX = e.clientX - r.left; selStartY = e.clientY - r.top;
      selRect.style.display = 'block';
      selRect.style.left = selStartX + 'px'; selRect.style.top = selStartY + 'px';
      selRect.style.width = '0'; selRect.style.height = '0';
    }
  }
});

document.addEventListener('mousemove', e => {
  // Update status pos
  if (canvasWrap) {
    const r = canvasWrap.getBoundingClientRect();
    const w = screenToWorld(e.clientX - r.left, e.clientY - r.top);
    document.getElementById('st-pos').textContent = Math.round(w.x) + ', ' + Math.round(w.y);

    // Stroke hover cursor in select mode
    if (currentTool === 'select' && !isDragging && !isResizing && !isPanning) {
      const wx = (e.clientX - r.left - viewX) / viewScale;
      const wy = (e.clientY - r.top  - viewY) / viewScale;
      const hovered = pencilDrawings.some(s => strokeHitsPoint(s, wx, wy));
      if (hovered) canvasWrap.style.cursor = 'grab';
      else if (canvasWrap.style.cursor === 'grab') canvasWrap.style.cursor = 'default';
    }
  }

  if (isPanning) {
    viewX = e.clientX - panStartX;
    viewY = e.clientY - panStartY;
    applyTransform();
    return;
  }

  if (isResizing) {
    _nodeResizeMoved = true;
    const dx = (e.clientX - resizeStartX) / viewScale / (nodes[resizeNodeId].factor || 1);
    const dy = (e.clientY - resizeStartY) / viewScale / (nodes[resizeNodeId].factor || 1);
    const MIN_W = nodes[resizeNodeId].figure ? 40 : 100, MIN_H = 40;
    let newX = resizeOrigX, newY = resizeOrigY;
    let newW = resizeOrigW, newH = resizeOrigH;

    if (resizeCorner === 'se') {
      newW = Math.max(MIN_W, snap(resizeOrigW + dx));
      newH = Math.max(MIN_H, resizeOrigH + dy);
    } else if (resizeCorner === 'sw') {
      const w = Math.max(MIN_W, snap(resizeOrigW - dx));
      newX = resizeOrigX + resizeOrigW - w;
      newW = w;
      newH = Math.max(MIN_H, resizeOrigH + dy);
    } else if (resizeCorner === 'ne') {
      newW = Math.max(MIN_W, snap(resizeOrigW + dx));
      const h = Math.max(MIN_H, resizeOrigH - dy);
      newY = resizeOrigY + resizeOrigH - h;
      newH = h;
    } else if (resizeCorner === 'nw') {
      const w = Math.max(MIN_W, snap(resizeOrigW - dx));
      const h = Math.max(MIN_H, resizeOrigH - dy);
      newX = resizeOrigX + resizeOrigW - w;
      newY = resizeOrigY + resizeOrigH - h;
      newW = w;
      newH = h;
    }

    const n = nodes[resizeNodeId];
    const el = document.getElementById(resizeNodeId);
    newX = resizeOrigX + (newX-resizeOrigX)*(n.factor || 1);
    newY = resizeOrigY + (newY-resizeOrigY)*(n.factor || 1);
    n.x = newX; n.y = newY; n.w = newW; n.h = newH;
    if (el) {
      el.style.left   = newX + 'px';
      el.style.top    = newY + 'px';
      el.style.width  = newW + 'px';
      if (n.figure) el.style.minHeight = newH + 'px';
      else el.style.height = newH + 'px';
    }
    updateWires();
    return;
  }

  if (isDragging) {
    _dragWithShift = e.shiftKey;
    Object.keys(dragNodes).forEach(nid => {
      const el = document.getElementById(nid);
      if (el) el.classList.toggle('shift-drag', _dragWithShift);
    });
    const dx = (e.clientX - dragStartX) / viewScale;
    const dy = (e.clientY - dragStartY) / viewScale;
    _nodeDragMoved = true;
    // 1. Move all dragged nodes silently
    const anchor = Object.values(dragNodes)[0];
    const moveX = snap(anchor.ox + dx) - anchor.ox;
    const moveY = snap(anchor.oy + dy) - anchor.oy;
    Object.keys(dragNodes).forEach(nid => {
      const ox = dragNodes[nid].ox + moveX;
      const oy = dragNodes[nid].oy + moveY;
      nodes[nid].x = ox; nodes[nid].y = oy;
      const el = document.getElementById(nid);
      if (el) { el.style.left = ox + 'px'; el.style.top = oy + 'px'; }
    });
    // 2. Update wire ports
    const dragged = new Set(Object.keys(dragNodes));
    wires.forEach(w => {
      const fromDragged = dragged.has(w.from);
      const toDragged   = dragged.has(w.to);
      if (fromDragged && toDragged) {
        // Both ends dragged together — restore original ports from snapshot
        const snap = dragWireSnapshot[w.id];
        if (snap) { w.fromSide = snap.fromSide; w.toSide = snap.toSide; }
      } else if (fromDragged || toDragged) {
        // Only one end moved — recalc best port
        const best = bestSide(w.from, w.to);
        w.fromSide = best.fromSide;
        w.toSide   = best.toSide;
      }
    });
    renderWires();
    return;
  }

  if (connectingFrom) {
    const r = canvasWrap.getBoundingClientRect();
    const wx = (e.clientX - r.left - viewX) / viewScale;
    const wy = (e.clientY - r.top - viewY) / viewScale;
    const p = getPortPos(connectingFrom.nodeId, connectingFrom.side);
    wireTempPath.setAttribute('d', cubicPath(p.x, p.y, wx, wy, connectingFrom.side, 'left'));
    return;
  }

  if (isSelecting) {
    const r = canvasWrap.getBoundingClientRect();
    const cx = e.clientX - r.left; const cy = e.clientY - r.top;
    const x = Math.min(cx, selStartX); const y = Math.min(cy, selStartY);
    const w = Math.abs(cx - selStartX); const h = Math.abs(cy - selStartY);
    selRect.style.left = x + 'px'; selRect.style.top = y + 'px';
    selRect.style.width = w + 'px'; selRect.style.height = h + 'px';

    // Select nodes and wires in rect
    const wx1 = (x - viewX) / viewScale; const wy1 = (y - viewY) / viewScale;
    const wx2 = wx1 + w / viewScale; const wy2 = wy1 + h / viewScale;
    clearSelection();
    Object.values(nodes).forEach(n => {
      if (!visibleNode(n)) return;
      const el = document.getElementById(n.id);
      const {w:nw,h:nh} = itemRect(n);
      if (n.x + nw > wx1 && n.x < wx2 && n.y + nh > wy1 && n.y < wy2) {
        selectNode(n.id);
      }
    });
    // Select wires whose midpoint falls inside the selection rect
    wires.forEach(wire => {
      if (!visibleWire(wire)) return;
      const p1 = getPortPos(wire.from, wire.fromSide);
      const p2 = getPortPos(wire.to,   wire.toSide);
      if (!p1 || !p2) return;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      if (mx >= wx1 && mx <= wx2 && my >= wy1 && my <= wy2) {
        selectedWireIds.add(wire.id);
        const wEl = document.getElementById('w' + wire.id);
        if (wEl) wEl.classList.add('selected');
      }
    });
    // Select unlocked bg images that overlap the rect
    selectedBgImageIds.clear();
    selectedBgImageId = null;
    bgImages.forEach(img => {
      if (img.locked || !visibleNode(img)) return;
      const el = document.getElementById(img.id);
      if (img.x + img.w > wx1 && img.x < wx2 && img.y + img.h > wy1 && img.y < wy2) {
        selectedBgImageIds.add(img.id);
        if (el) el.classList.add('img-selected');
      } else {
        if (el) el.classList.remove('img-selected');
      }
    });
    // Select strokes whose bbox overlaps the lasso
    selectedStrokeIds.clear();
    pencilDrawings.forEach((stroke, idx) => {
      if (!visibleNode(stroke)) return;
      const bb = strokeBBox(stroke);
      if (!bb) return;
      if (bb.maxX >= wx1 && bb.minX <= wx2 && bb.maxY >= wy1 && bb.minY <= wy2) selectedStrokeIds.add(idx);
    });
    for (const group of new Set(selection().map(n => n.group).filter(Boolean))) markPeers(group);
    redrawAllStrokes();
    // If exactly one image selected via lasso, set active and show panel
    if (selectedBgImageIds.size === 1 && !selectedNodeIds.size && !selectedStrokeIds.size) {
      selectedBgImageId = [...selectedBgImageIds][0];
      const img = bgImages.find(i => i.id === selectedBgImageId);
      if (img && !img.locked) showImgPanel(selectedBgImageId);
    } else if (selectedBgImageIds.size > 1) {
      selectedBgImageId = [...selectedBgImageIds][0];
      showImgPanelMulti();
    } else {
      imgPanel.classList.remove('visible');
    }
    updateStatus();
  }
});

document.addEventListener('mouseup', e => {
  if (isPanning) { isPanning = false; canvasWrap.classList.remove('panning'); }

  if (isResizing) {
    isResizing = false;
    resizeNodeId = null;
    resizeCorner = null;
    document.body.style.cursor = '';
    if (_nodeResizeMoved) commitPendingUndo(); else discardPendingUndo();
    _nodeResizeMoved = false;
  }

  if (isDragging) {
    isDragging = false;
    // Remove shift-drag visual
    Object.keys(dragNodes).forEach(nid => {
      const el = document.getElementById(nid);
      if (el) el.classList.remove('shift-drag');
    });
    if (_nodeDragMoved) commitPendingUndo(); else discardPendingUndo();
    _nodeDragMoved = false;
    if (_dragWithShift) {
      Object.keys(dragNodes).forEach(nid => {
        tryExtractNodeFromWire(nid);
        const hit = wires.find(w => w.from !== nid && w.to !== nid && nodeIntersectsWire(nid, w));
        if (hit) tryInsertNodeIntoWire(nid);
      });
    }
    _dragWithShift = false;
  }

  if (connectingFrom) {
    const r = canvasWrap.getBoundingClientRect();
    const wx = (e.clientX - r.left - viewX) / viewScale;
    const wy = (e.clientY - r.top  - viewY) / viewScale;

    // Find nearest node side within snap distance
    const SNAP = 40; // world-space pixels
    let bestNode = null, bestSideStr = null, bestDist = SNAP;

    Object.values(nodes).forEach(n => {
      if (!visibleNode(n)) return;
      if (n.id === connectingFrom.nodeId) return;
      const el = document.getElementById(n.id);
      if (!el) return;
      const {w:nw,h:nh} = itemRect(n);
      const cx = n.x + nw/2, cy = n.y + nh/2;

      // For each side, compute distance from drop point to the edge midpoint
      const sides = {
        top:    { x: cx,       y: n.y,      inRange: wx >= n.x - SNAP && wx <= n.x + nw + SNAP },
        bottom: { x: cx,       y: n.y + nh, inRange: wx >= n.x - SNAP && wx <= n.x + nw + SNAP },
        left:   { x: n.x,      y: cy,       inRange: wy >= n.y - SNAP && wy <= n.y + nh + SNAP },
        right:  { x: n.x + nw, y: cy,       inRange: wy >= n.y - SNAP && wy <= n.y + nh + SNAP },
      };

      Object.entries(sides).forEach(([side, s]) => {
        if (!s.inRange) return;
        const d = Math.hypot(wx - s.x, wy - s.y);
        if (d < bestDist) {
          bestDist = d;
          bestNode = n.id;
          bestSideStr = side;
        }
      });
    });

    if (bestNode) {
      addWire(connectingFrom.nodeId, connectingFrom.side, bestNode, bestSideStr);
    }

    connectingFrom = null;
    wireTempPath.style.display = 'none';
    canvasWrap.classList.remove('connecting');
  }

  if (isSelecting) {
    isSelecting = false;
    selRect.style.display = 'none';
  }
});

canvasWrap.addEventListener('dblclick', e => {
  if (currentTool === 'pencil') return;
  // double-click on canvas no longer creates a node
});

canvasWrap.addEventListener('wheel', e => {
  e.preventDefault();
  const r = canvasWrap.getBoundingClientRect();
  const mx = e.clientX - r.left; const my = e.clientY - r.top;
  const delta = e.deltaY < 0 ? 1.1 : 0.9;
  const newScale = Math.min(4, Math.max(0.1, viewScale * delta));
  viewX = mx - (mx - viewX) * (newScale / viewScale);
  viewY = my - (my - viewY) * (newScale / viewScale);
  viewScale = newScale;
  applyTransform();
}, { passive: false });

canvasWrap.addEventListener('contextmenu', e => {
  e.preventDefault();
  ctxMenuPos = { x: e.clientX, y: e.clientY };
  showCtxMenu(e.clientX, e.clientY);
});

// ═══════════════════════════════════════════════
//  CONTEXT MENU
// ═══════════════════════════════════════════════
function showCtxMenu(x, y) {
  ctxMenuWireId = null;
  positionMenu(x,y);
}
function showCtxMenuForWire(x, y) {
  positionMenu(x,y);
}
function hideCtxMenu() { ctxMenu.classList.remove('visible'); ctxMenuWireId = null; }
document.addEventListener('mousedown', e => { if (!ctxMenu.contains(e.target)) hideCtxMenu(); });

document.getElementById('ctx-add').onclick = () => {
  const r = canvasWrap.getBoundingClientRect();
  const w = screenToWorld(ctxMenuPos.x - r.left, ctxMenuPos.y - r.top);
  createNode(w.x - 70, w.y - 20); hideCtxMenu();
};
document.getElementById('ctx-add-junction').onclick = () => {
  const r = canvasWrap.getBoundingClientRect();
  const w = screenToWorld(ctxMenuPos.x - r.left, ctxMenuPos.y - r.top);
  const id = createJunctionNode(w.x - 10, w.y - 10);
  clearSelection(); selectNode(id); hideCtxMenu();
};
document.getElementById('ctx-dup').onclick = () => { duplicateSelected(); hideCtxMenu(); };
document.getElementById('ctx-del').onclick = () => { deleteSelected(); hideCtxMenu(); };
document.getElementById('ctx-del-wire').onclick = () => {
  if (selectedWireIds.size > 0) {
    saveUndo();
    wires = wires.filter(w => !selectedWireIds.has(w.id));
    selectedWireIds.clear();
    renderWires(); updateStatus();
  } else if (ctxMenuWireId !== null) {
    saveUndo();
    wires = wires.filter(w => w.id !== ctxMenuWireId);
    renderWires(); updateStatus();
  }
  ctxMenuWireId = null;
  hideCtxMenu();
};
document.getElementById('ctx-fit').onclick = () => { fitView(); hideCtxMenu(); };
document.getElementById('ctx-clear').onclick = () => {
  if (confirm('Limpar todo o canvas?')) {
    saveUndo();
    clearSelection(); layers = defaultLayers(); activeLayer = layers[0].id;
    nodes = {}; wires = [];
    transformRoot.replaceChildren(bgImagesLayer); renderWires(); updateStatus();
    pencilDrawings = []; pencilRedoStack = [];
    redrawAllStrokes(); updatePencilHistoryBtns();
    bgImages = []; bgImageCounter = 1;
    bgImagesLayer.innerHTML = '';
    deselectBgImages();
  }
  hideCtxMenu();
};

// ═══════════════════════════════════════════════
//  KEYBOARD
// ═══════════════════════════════════════════════
const panDirections = new Map([
  ['ArrowLeft', [1, 0]], ['ArrowRight', [-1, 0]],
  ['ArrowUp', [0, 1]], ['ArrowDown', [0, -1]]
]);
const heldArrows = new Set();
let panFrame, panTime, fastPan;
function advancePan(seconds) {
  let dx = 0, dy = 0;
  for (const key of heldArrows) {
    const [x, y] = panDirections.get(key);
    dx += x;
    dy += y;
  }
  const length = Math.hypot(dx, dy);
  if (!length || seconds <= 0) return;
  const distance = (fastPan ? 1080 : 360) * seconds / length;
  viewX += dx * distance;
  viewY += dy * distance;
  applyTransform();
}
function animatePan(now) {
  if (now > panTime) {
    advancePan(Math.min(now - panTime, 50) / 1000);
    panTime = now;
  }
  panFrame = requestAnimationFrame(animatePan);
}
function stopKeyboardPan() {
  cancelAnimationFrame(panFrame);
  heldArrows.clear();
  scheduleDraft();
}
document.addEventListener('keyup', e => {
  fastPan = e.shiftKey;
  if (heldArrows.delete(e.key) && !heldArrows.size) stopKeyboardPan();
}, true);
for (const type of ['blur', 'pointerdown', 'focusin', 'visibilitychange']) {
  window.addEventListener(type, () => {
    if (heldArrows.size) stopKeyboardPan();
  }, true);
}
document.addEventListener('keydown', e => {
  if (e.target.isContentEditable || e.target.matches('input,textarea,select') || finder.open) return;
  if (e.altKey && e.key === 'Enter' && selectedNodeIds.size === 1) { e.preventDefault(); if (!e.repeat) addBranch(); return; }
  fastPan = e.shiftKey;
  if (panDirections.has(e.key)) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || cropImageId ||
        isDragging || isResizing || pencilIsDrawing || document.querySelector(':popover-open')) return;
    e.preventDefault();
    if (e.repeat || heldArrows.has(e.key)) return;
    heldArrows.add(e.key);
    if (heldArrows.size === 1) {
      panTime = performance.now();
      advancePan(1 / 60); // A short tap also moves the view.
      panFrame = requestAnimationFrame(animatePan);
    }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    document.getElementById('find-node').click();
    return;
  }
  if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === '0') zoomLabel.click();
    if ((e.key.toLowerCase() === 'z' && !e.repeat) ||
        (e.key === 'Escape' && document.body.classList.contains('zen'))) toggleZen();
  }
  const key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !cropImageId) {
    if (key === 'escape' && placing) setTool('select');
    const kind = Object.keys(figures).find(k => figures[k][2] === key.toUpperCase());
    if (kind) { armFigure(kind); return; }
  }
  if (key === 'delete' || key === 'backspace') deleteSelected();
  if (e.ctrlKey && key === 'c') { e.preventDefault(); copySelected(); }
  if (e.ctrlKey && key === 'v') { e.preventDefault(); pasteClipboard(); }
  if (e.ctrlKey && key === 'd') { e.preventDefault(); duplicateSelected(); }
  if (e.ctrlKey && key === 'b') { e.preventDefault(); document.getElementById('btn-bold').click(); }
  if (e.ctrlKey && key === 'z') {
    e.preventDefault();
    undo();
  }
  if (e.ctrlKey && key === 'y') {
    e.preventDefault();
    redo();
  }
  // E key toggles eraser when pencil tool is active
  if (key === 'e' && currentTool === 'pencil') setPencilSubTool(pencilSubTool === 'erase' ? 'draw' : 'erase');
  if (e.ctrlKey && key === 'a') { e.preventDefault(); selectMembers(allItems()); }
  if (key === 'n' && !e.ctrlKey) {
    const cx = canvasWrap.clientWidth / 2; const cy = canvasWrap.clientHeight / 2;
    const w = screenToWorld(cx, cy);
    const id = createNode(w.x - 70, w.y - 20);
    clearSelection(); selectNode(id);
  }
  if (key === 'f') fitView();
  if (key === 'v' && !e.ctrlKey && !e.metaKey) setTool('select');
  if (key === 'h' && !e.ctrlKey && !e.metaKey) setTool('pan');
  if (key === 'p' && !e.ctrlKey && !e.metaKey) setTool('pencil');

});

// ═══════════════════════════════════════════════
//  TOOLBAR BUTTONS
// ═══════════════════════════════════════════════
function setTool(t) {
  placing = null;
  figureButton.classList.remove('active');
  canvasWrap.classList.remove('placing');
  currentTool = t;
  document.getElementById('tool-select').classList.toggle('active', t === 'select');
  document.getElementById('tool-pan').classList.toggle('active', t === 'pan');
  document.getElementById('tool-pencil').classList.toggle('active', t === 'pencil');
  const pencilTB = document.getElementById('pencil-subtoolbar');
  pencilTB.classList.toggle('visible', t === 'pencil');
  drawCanvas.style.pointerEvents = (t === 'pencil') ? 'auto' : 'none';
  if (t === 'pencil') {
    setPencilSubTool(pencilSubTool); // apply cursor for current sub-tool
    updatePencilHistoryBtns();
  } else {
    eraserCursorPos = null;
    redrawAllStrokes();
    canvasWrap.style.cursor = t === 'pan' ? 'grab' : 'default';
  }
}
document.getElementById('tool-select').onclick = () => setTool('select');
document.getElementById('tool-pan').onclick = () => setTool('pan');
document.getElementById('tool-pencil').onclick = () => setTool('pencil');

document.getElementById('btn-add-node').onclick = () => {
  const cx = canvasWrap.clientWidth / 2; const cy = canvasWrap.clientHeight / 2;
  const w = screenToWorld(cx, cy);
  const id = createNode(w.x - 70, w.y - 20);
  clearSelection(); selectNode(id);
};
document.getElementById('btn-duplicate').onclick = duplicateSelected;
document.getElementById('btn-delete').onclick = deleteSelected;
document.getElementById('btn-undo').onclick = undo;
document.getElementById('btn-redo').onclick = redo;
document.getElementById('btn-fit').onclick = fitView;






document.getElementById('btn-grid-toggle').onclick = function() {
  snapEnabled = !snapEnabled;
  this.classList.toggle('active', snapEnabled);
  storeGrid();
};



document.getElementById('grid-size-input').oninput = function() {
  gridSize = Math.max(10, Math.min(80, +this.value));
  drawGrid();
};

document.getElementById('btn-zoom-in').onclick = () => zoomBy(1.2);
document.getElementById('btn-zoom-out').onclick = () => zoomBy(0.83);
function zoomBy(f) {
  const cx = canvasWrap.clientWidth / 2; const cy = canvasWrap.clientHeight / 2;
  const newScale = Math.min(4, Math.max(0.1, viewScale * f));
  viewX = cx - (cx - viewX) * (newScale / viewScale);
  viewY = cy - (cy - viewY) * (newScale / viewScale);
  viewScale = newScale;
  applyTransform();
}

// Bold toggle
document.getElementById('btn-bold').addEventListener('click', () => {
  fontBold = !fontBold;
  document.getElementById('btn-bold').classList.toggle('active', fontBold);
  selectedNodeIds.forEach(id => {
    if (nodes[id].type === 'junction') return;
    nodes[id].bold = fontBold;
    renderNode(id);
  });
});

// Font controls sync
function syncFont() {
  fontFamily = document.getElementById('font-select').value;
  fontSize = +document.getElementById('font-size').value;
  fontColor = document.getElementById('font-color').dataset.value || '#d4d4e0';
  selectedNodeIds.forEach(id => { if (nodes[id].type !== 'junction') renderNode(id); });
}
['font-select','font-size'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    fontFamily = document.getElementById('font-select').value;
    fontSize = +document.getElementById('font-size').value;
    fontColor = document.getElementById('font-color').dataset.value || '#d4d4e0';
    document.getElementById('font-select').value = fontFamily;
    document.getElementById('font-size').value = fontSize;
    selectedNodeIds.forEach(nid => {
      if (nodes[nid].type !== 'junction') {
        nodes[nid].fontColor = fontColor;
        nodes[nid].fontFamily = fontFamily;
        nodes[nid].fontSize = fontSize;
        renderNode(nid);
      }
    });
  });
});

// Live color update via custom cp-change event
document.getElementById('font-color').addEventListener('cp-change', function(e) {
  fontColor = e.detail;
  selectedNodeIds.forEach(nid => {
    if (nodes[nid].type === 'junction') return;
    const el = document.getElementById(nid);
    if (!el) return;
    el.querySelectorAll('.node-title, .node-text').forEach(t => { t.style.color = fontColor; });
    nodes[nid].fontColor = fontColor;
  });
});

// Node color pickers
function updateNodeColorPickers() {
  if (selectedNodeIds.size === 1) {
    const id = [...selectedNodeIds][0];
    const n = nodes[id];
    if (n.type === 'junction') return;
    cpSetSwatch('node-bg-color',     n.color  || '#282832');
    cpSetSwatch('node-header-color', n.headerColor || '#2f2f3d');
    cpSetSwatch('node-border-color', n.border || '#3a3a50');
    cpSetSwatch('node-bar-color',    n.bar    || '#4caf7d');
    const showT = n.showTitle !== false;
    document.getElementById('toggle-title').classList.toggle('active', showT);
    fontBold = !!n.bold;
    document.getElementById('btn-bold').classList.toggle('active', fontBold);
  }
}
['node-bg-color','node-border-color','node-bar-color','node-header-color'].forEach(pid => {
  document.getElementById(pid).addEventListener('cp-change', function(e) {
    const color = e.detail;
    selectedNodeIds.forEach(id => {
      if (nodes[id].type === 'junction') return;
      if (pid === 'node-bg-color') nodes[id].color = color;
      if (pid === 'node-border-color') nodes[id].border = color;
      if (pid === 'node-bar-color') nodes[id].bar = color;
      if (pid === 'node-header-color') nodes[id].headerColor = color;
      renderNode(id);
    });
  });
});

// Toggle title visibility
function toggleTitleForSelected() {
  if (!selectedNodeIds.size) return;
  saveUndo();
  selectedNodeIds.forEach(id => {
    if (nodes[id].type === 'junction') return;
    if (nodes[id].figure) return;
    nodes[id].showTitle = nodes[id].showTitle === false ? true : false;
    renderNode(id);
  });
  updateNodeColorPickers();
  updateWires();
}
document.getElementById('toggle-title').onclick = toggleTitleForSelected;
document.getElementById('ctx-toggle-title').onclick = () => { toggleTitleForSelected(); hideCtxMenu(); };

// ═══════════════════════════════════════════════
//  COLOR SWATCHES
// ═══════════════════════════════════════════════
document.querySelectorAll('.tb-swatch').forEach(swatch => {
  swatch.addEventListener('click', () => {
    const color = swatch.dataset.color;
    if (selectedNodeIds.size > 0) {
      saveUndo();
      selectedNodeIds.forEach(id => {
        if (nodes[id].type === 'junction') return;
        nodes[id].bar = color;
        renderNode(id);
      });
      updateNodeColorPickers();
    }
    document.querySelectorAll('.tb-swatch').forEach(s => s.classList.remove('active'));
    swatch.classList.add('active');
    setTimeout(() => swatch.classList.remove('active'), 1500);
  });
});
// ═══════════════════════════════════════════════
//  CUSTOM FONT PICKER
// ═══════════════════════════════════════════════
(function() {
  const btn      = document.getElementById('font-picker-btn');
  const label    = document.getElementById('font-picker-label');
  const dropdown = document.getElementById('font-picker-dropdown');
  const options  = dropdown.querySelectorAll('.fp-option');
  let previewActive = false;

  // Toggle dropdown
  btn.addEventListener('mousedown', e => {
    e.stopPropagation();
    dropdown.classList.toggle('visible');
  });

  // Close on outside click
  document.addEventListener('mousedown', e => {
    if (!btn.closest('#font-picker').contains(e.target)) {
      dropdown.classList.remove('visible');
    }
  });

  function applyPreview(f) {
    selectedNodeIds.forEach(id => {
      if (nodes[id].type === 'junction') return;
      const el = document.getElementById(id);
      if (!el) return;
      el.querySelectorAll('.node-title, .node-text').forEach(t => t.style.fontFamily = f);
    });
  }

  function commitFont(f, name) {
    fontFamily = f;
    // sync hidden select
    document.getElementById('font-select').value = f;
    // update label
    label.textContent = name;
    label.style.fontFamily = f;
    // mark selected
    options.forEach(o => o.classList.toggle('fp-selected', o.dataset.font === f));
    // re-render all selected nodes properly
    selectedNodeIds.forEach(id => { if (nodes[id].type !== 'junction') renderNode(id); });
    dropdown.classList.remove('visible');
  }

  options.forEach(opt => {
    const f    = opt.dataset.font;
    const name = opt.textContent.trim();

    opt.addEventListener('mouseenter', () => {
      previewActive = true;
      applyPreview(f);
    });

    opt.addEventListener('mouseleave', () => {
      previewActive = false;
      // restore actual font
      selectedNodeIds.forEach(id => { if (nodes[id].type !== 'junction') renderNode(id); });
    });

    opt.addEventListener('mousedown', e => {
      e.stopPropagation();
      previewActive = false;
      commitFont(f, name);
    });
  });
})();


// ═══════════════════════════════════════════════
//  FIT VIEW
// ═══════════════════════════════════════════════
function treeBounds() {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  function include(x, y, w, h) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  for (const n of Object.values(nodes)) {
    if (!visibleNode(n)) continue;
    const el = document.getElementById(n.id);
    include(n.x, n.y, itemRect(n).w, itemRect(n).h);
  }
  for (const f of frameBoxes()) include(f.x,f.y,f.w,f.h);
  for (const img of bgImages.filter(visibleNode)) include(img.x, img.y, img.w, img.h);
  for (const stroke of pencilDrawings.filter(visibleNode)) {
    const r = stroke.size || 4;
    for (const point of stroke.points) {
      const [x, y] = Array.isArray(point) ? point : [point.x, point.y];
      include(x - r, y - r, 2*r, 2*r);
    }
  }
  return minX === Infinity ? null : { minX, minY, maxX, maxY };
}

function fitView() {
  const bounds = treeBounds();
  if (!bounds) { viewX = 0; viewY = 0; viewScale = 1; applyTransform(); return; }
  const { minX, minY, maxX, maxY } = bounds;
  const pad = 80;
  const cw = canvasWrap.clientWidth; const ch = canvasWrap.clientHeight;
  const bw = maxX - minX + pad*2; const bh = maxY - minY + pad*2;
  viewScale = Math.min(2, Math.min(cw / bw, ch / bh));
  viewX = (cw - (bw - pad*2 + pad*2) * viewScale) / 2 - (minX - pad) * viewScale;
  viewY = (ch - (bh - pad*2 + pad*2) * viewScale) / 2 - (minY - pad) * viewScale;
  applyTransform();
}

// ═══════════════════════════════════════════════
//  UNDO / REDO
// ═══════════════════════════════════════════════
function _snapshotNow() {
  return JSON.stringify({
    nodes, layers, activeLayer,
    wires,
    nodeIdCounter, wireIdCounter,
    bgImages,
    bgImageCounter,
    pencilDrawings
  });
}
function saveUndo() {
  const snap = _snapshotNow();
  // Don't push if identical to top of stack
  if (undoStack.length > 0 && undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > 50) undoStack.shift();
  redoStack = [];
}

// For drag/resize: capture snapshot at mousedown, commit only if state actually changed
let _pendingUndo = null;
function capturePendingUndo() {
  _pendingUndo = _snapshotNow();
}
function commitPendingUndo() {
  if (_pendingUndo === null) return;
  const current = _snapshotNow();
  // Only push if state actually changed since mousedown
  if (_pendingUndo !== current) {
    undoStack.push(_pendingUndo);
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
  }
  _pendingUndo = null;
}
function discardPendingUndo() {
  _pendingUndo = null;
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(_snapshotNow());
  loadState(JSON.parse(undoStack.pop()));
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(_snapshotNow());
  loadState(JSON.parse(redoStack.pop()));
}
function loadState(state) {
  clearSelection();
  layers = state.layers || defaultLayers();
  activeLayer = state.activeLayer || layers[0].id;
  nodes = state.nodes; wires = state.wires;
  nodeIdCounter = state.nodeIdCounter; wireIdCounter = state.wireIdCounter;
  transformRoot.replaceChildren(bgImagesLayer);
  Object.keys(nodes).forEach(id => {
    if (nodes[id].type === 'junction') renderJunctionNode(id);
    else renderNode(id);
  });
  Object.keys(nodes).forEach(id => {
    if (nodes[id].type === 'junction') updateJunctionArrow(id);
  });

  // Restore background images
  if (state.bgImages !== undefined) {
    bgImages = state.bgImages.map(img => ({ ...img, locked: img.locked ?? false }));
    bgImageCounter = state.bgImageCounter || (bgImages.length + 1);
    bgImagesLayer.innerHTML = '';
    bgImages.forEach(img => renderBgImage(img.id));
    deselectBgImages();
  }

  // Restore pencil drawings
  if (state.pencilDrawings !== undefined) {
    pencilDrawings = state.pencilDrawings;
    pencilRedoStack = [];
    redrawAllStrokes();
    updatePencilHistoryBtns();
  }

  renderWires(); updateStatus();
}

// ═══════════════════════════════════════════════
//  EXPORT / IMPORT
// ═══════════════════════════════════════════════
let treeName = 'Palm Tree';
let savedState;
function hasChanges() {
  return _snapshotNow() !== savedState;
}
window.addEventListener('beforeunload', event => {
  if (!hasChanges() || (draftDB && !writing && _snapshotNow() === draftState)) return;
  event.preventDefault();
  event.returnValue = true;
});

function saveJSON() {
  const data = _snapshotNow();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = treeName + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  savedState = data;
}

function validateTree(state) {
  function check(ok) {
    if (!ok) throw new Error('Tree inválida');
  }
  const finite = Number.isFinite;
  const validPosition = item => finite(item.x) && finite(item.y);
  const { nodes, wires } = state;
  check(nodes && typeof nodes === 'object' && !Array.isArray(nodes) && Array.isArray(wires));
  if (state.layers != null) {
    check(Array.isArray(state.layers) && state.layers.length > 0);
    const ids = new Set();
    for (const l of state.layers) {
      check(l && typeof l.id === 'string' && l.id && !ids.has(l.id));
      check(typeof l.name === 'string' && l.name.length <= 48 && typeof l.hidden === 'boolean');
      ids.add(l.id);
    }
    check(state.layers.some(l => l.id === state.activeLayer && !l.hidden));
    for (const n of Object.values(nodes)) check(ids.has(n.layer));
  } else {
    state.activeLayer = 'base';
    for (const n of Object.values(nodes)) n.layer = 'base';
  }
  state.bgImages ??= [];
  state.pencilDrawings ??= [];
  check(Array.isArray(state.bgImages) && Array.isArray(state.pencilDrawings));
  const available = state.layers || defaultLayers();
  for (const n of Object.values(nodes)) check(n.points == null && n.src == null);
  for (const image of state.bgImages) check(image.points == null);
  for (const stroke of state.pencilDrawings) check(stroke.src == null);
  for (const n of [...Object.values(nodes), ...state.bgImages, ...state.pencilDrawings]) {
    n.layer ??= available.find(l => !l.hidden).id;
    check(available.some(l => l.id === n.layer));
    check(n.factor == null || (finite(n.factor) && n.factor > 0 && n.factor <= 100));
    for (const prop of ['group','frame','frameName']) check(n[prop] == null || (typeof n[prop] === 'string' && n[prop].length <= 48));
  }
  const seen = new Set();
  function register(key, id) {
    check(Number.isSafeInteger(id) && id >= 0 && id < Number.MAX_SAFE_INTEGER);
    check(!seen.has(key + id));
    seen.add(key + id);
    state[key] = Math.max(Number.isSafeInteger(state[key]) ? state[key] : 1, id + 1);
  }
  for (const key of ['nodeIdCounter', 'wireIdCounter', 'bgImageCounter']) {
    if (!Number.isSafeInteger(state[key]) || state[key] < 1) state[key] = 1;
  }
  for (const [id, n] of Object.entries(nodes)) {
    check(/^n\d+$/.test(id) && n.id === id && validPosition(n));
    if (n.figure != null) {
      check(typeof n.figure === 'string' && Object.hasOwn(figures, n.figure) && typeof n.text === 'string');
      n.showTitle = false;
    }
    register('nodeIdCounter', Number(id.slice(1)));
    for (const value of [n.title, n.text]) check(value == null || typeof value === 'string');
    for (const key of ['bar','headerColor','fontFamily','fontSize','fontColor']) {
      check(n[key] == null || !/["<>;]/.test(String(n[key])));
    }
    for (const value of [n.w, n.h]) check(value == null || (finite(value) && value > 0));
  }
  for (const wire of wires) {
    check(Object.hasOwn(nodes, wire.from) && Object.hasOwn(nodes, wire.to));
    check(wire.label == null || (typeof wire.label === 'string' && wire.label.length <= 40));
    register('wireIdCounter', wire.id);
  }
  for (const img of state.bgImages) {
    check(/^img\d+$/.test(img.id) && validPosition(img));
    register('bgImageCounter', Number(img.id.slice(3)));
    check([img.w, img.h].every(v => finite(v) && v > 0));
    check(typeof img.src === 'string' && /^data:image\/[\w.+-]+;base64,[a-z0-9+/=]+$/i.test(img.src));
  }
  for (const stroke of state.pencilDrawings) {
    check(Array.isArray(stroke.points) && stroke.points.length > 0);
    check(stroke.size == null || (finite(stroke.size) && stroke.size > 0));
    for (const p of stroke.points) check(Array.isArray(p) ? finite(p[0]) && finite(p[1]) : validPosition(p));
  }
  return state;
}

function loadJSON() { document.getElementById('file-input').click(); }
document.getElementById('file-input').addEventListener('change', async function() {
  const file = this.files[0];
  this.value = '';
  if (!file) return;
  try {
    const next = validateTree(JSON.parse(await file.text()));
    await Promise.all(next.bgImages.map(img => {
      const image = new Image();
      image.src = img.src;
      return image.decode();
    }));
    if (hasChanges() && !confirm('Abrir outra Tree e descartar alterações não salvas?')) return;
    const previous = _snapshotNow();
    clearSelection();
    try {
      loadState(next);
      fitView();
    } catch (error) {
      loadState(JSON.parse(previous));
      throw error;
    }
    undoStack = [];
    redoStack = [];
    _pendingUndo = null;
    updatePencilHistoryBtns();
    treeName = file.name.replace(/\.json$/i, '') || 'Palm Tree';
    displayName();
    savedState = _snapshotNow();
    writeDraft();
  } catch {
    alert('Não foi possível abrir a Tree. Verifique o arquivo JSON e as imagens.');
  }
});
document.getElementById('btn-save').onclick = saveJSON;
document.getElementById('btn-load').onclick = loadJSON;



function exportPNG() {
  const bounds = treeBounds();
  if (!bounds) return alert('A Tree está vazia.');
  const { minX, minY, maxX, maxY } = bounds;
  const ids = Object.keys(nodes).filter(id => visibleNode(nodes[id])).sort((a,b) => layerIndex(nodes[a])-layerIndex(nodes[b]));
  const pad = 60;
  const bw = maxX - minX + pad * 2;
  const bh = maxY - minY + pad * 2;
  const scale = Math.min(2, 8192 / bw, 8192 / bh, Math.sqrt(32000000 / (bw * bh)));
  if (!Number.isFinite(scale) || scale < 0.1) return alert('Tree muito extensa para PNG. Aproxime os elementos.');

  const canvas = document.createElement('canvas');
  canvas.width  = bw * scale;
  canvas.height = bh * scale;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const ox = (pad - minX) * scale;
  const oy = (pad - minY) * scale;
  const step = gridSize * scale;
  paintGrid(ctx, canvas.width, canvas.height, step, (ox % step + step) % step, (oy % step + step) % step);

  const shownLayers = layers.filter(l => !l.hidden);
  for (const layer of shownLayers) {
    // Draw background images (sorted by zIndex)
    const sortedBgImgs = bgImages.filter(n => n.layer === layer.id).sort((a, b) => a.zIndex - b.zIndex);
    for (const img of sortedBgImgs) {
      const tmpImg = document.getElementById(img.id)?.querySelector('img');
      if (!tmpImg?.naturalWidth) return alert('Aguarde o carregamento das imagens antes de exportar.');
      ctx.save();
      const ix = (img.x - minX + pad) * scale;
      const iy = (img.y - minY + pad) * scale;
      const iw = img.w * scale;
      const ih = img.h * scale;
      ctx.globalAlpha = img.opacity / 100;
      if (img.borderRadius > 0) {
        const r = img.borderRadius * scale;
        ctx.beginPath();
        ctx.moveTo(ix + r, iy);
        ctx.lineTo(ix + iw - r, iy);
        ctx.arcTo(ix + iw, iy, ix + iw, iy + r, r);
        ctx.lineTo(ix + iw, iy + ih - r);
        ctx.arcTo(ix + iw, iy + ih, ix + iw - r, iy + ih, r);
        ctx.lineTo(ix + r, iy + ih);
        ctx.arcTo(ix, iy + ih, ix, iy + ih - r, r);
        ctx.lineTo(ix, iy + r);
        ctx.arcTo(ix, iy, ix + r, iy, r);
        ctx.closePath();
        ctx.clip();
      }
      ctx.drawImage(tmpImg, ix, iy, iw, ih);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ox,oy);
    ctx.scale(scale,scale);
    if (layer === shownLayers[0]) for (const f of frameBoxes()) {
      ctx.strokeStyle = '#579e86';
      ctx.strokeRect(f.x,f.y,f.w,f.h);
      ctx.fillStyle = '#8adbb7';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(f.name,f.x+14,f.y+22,f.w-28);
    }
    ctx.restore();
    // Draw wires
    wires.forEach(w => {
      if (layer !== shownLayers[0]) return;
      const p1 = getPortPos(w.from, w.fromSide);
      const p2 = getPortPos(w.to, w.toSide);
      if (!p1 || !p2) return;
      const path = document.getElementById('w' + w.id);
      if (!path) return;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#c8c8d8';
      ctx.lineWidth = 1.5;
      if (w.dashed) ctx.setLineDash([7,5]);
      ctx.stroke(new Path2D(path.getAttribute('d')));
      ctx.setLineDash([]);
      decorateLink(w, path, ctx);
      ctx.restore();
    });

    // Draw nodes using DOM rendering via html approach
    // We'll use a simpler approach: draw rectangles with text
    const exportScale = scale;
    ids.forEach(id => {
      const n = nodes[id];
      if (n.layer !== layer.id) return;
      const scale = exportScale * (n.factor || 1);
      const el = document.getElementById(id);
      if (!el) return;
      const nw = el.offsetWidth * scale;
      const nh = el.offsetHeight * scale;
      const nx = (n.x - minX + pad) * exportScale;
      const ny = (n.y - minY + pad) * exportScale;
      const r = 5 * scale;

      if (n.type === 'junction') {
        ctx.fillStyle = '#2a2a33';
        ctx.strokeStyle = '#3f3f55';
        ctx.lineWidth = 1.5 * scale;
        roundRect(ctx, nx, ny, nw, nh, r);
        ctx.fill(); ctx.stroke();
        // dot
        ctx.fillStyle = '#555568';
        ctx.beginPath(); ctx.arc(nx+nw/2, ny+nh/2, 5*scale, 0, Math.PI*2); ctx.fill();
        return;
      }

      if (n.figure) return exportFigure(ctx, n, el, nx, ny, nw, nh, scale);
      // Node background
      ctx.fillStyle = n.color || '#282832';
      ctx.strokeStyle = n.border || '#3a3a50';
      ctx.lineWidth = 1 * scale;
      roundRect(ctx, nx, ny, nw, nh, r);
      ctx.fill(); ctx.stroke();

      // Header bar
      const headerH = n.showTitle !== false ? 28 * scale : 3 * scale;
      ctx.fillStyle = n.showTitle !== false ? (n.headerColor || '#2f2f3d') : (n.bar || '#4caf7d');
      roundRectTop(ctx, nx, ny, nw, headerH, r);
      ctx.fill();

      // Green bar at bottom of header
      if (n.showTitle !== false) {
        ctx.fillStyle = n.bar || '#4caf7d';
        ctx.fillRect(nx, ny + headerH - 2*scale, nw, 2*scale);
      }

      // Title text
      const fc = n.fontColor || fontColor;
      const ff = (n.fontFamily || fontFamily).replace(/'/g, '').split(',')[0].trim();
      const fs = (n.fontSize || fontSize) * scale;
      if (n.showTitle !== false && n.title) {
        ctx.fillStyle = fc;
        ctx.font = `${n.bold ? 'bold ' : ''}${fs}px ${ff}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.title, nx + nw/2, ny + headerH/2);
      }

      // Body text
      if (n.text) {
        const bodyTextEl = el.querySelector('.node-text');
        const computedColor = bodyTextEl ? getComputedStyle(bodyTextEl).color : fc;
        ctx.fillStyle = computedColor;
        ctx.font = `${n.bold ? 'bold ' : ''}${fs}px ${ff}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const bodyY = ny + headerH + (nh - headerH) / 2;
        // Simple text with wrapping
        const maxW = (nw - 20 * scale);
        wrapText(ctx, n.text, nx + nw/2, bodyY, maxW, fs * 1.5);
      }
    });

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y);
      ctx.arcTo(x+w, y, x+w, y+r, r); ctx.lineTo(x+w, y+h-r);
      ctx.arcTo(x+w, y+h, x+w-r, y+h, r); ctx.lineTo(x+r, y+h);
      ctx.arcTo(x, y+h, x, y+h-r, r); ctx.lineTo(x, y+r);
      ctx.arcTo(x, y, x+r, y, r); ctx.closePath();
    }
    function roundRectTop(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y);
      ctx.arcTo(x+w, y, x+w, y+r, r); ctx.lineTo(x+w, y+h);
      ctx.lineTo(x, y+h); ctx.lineTo(x, y+r);
      ctx.arcTo(x, y, x+r, y, r); ctx.closePath();
    }
    function wrapText(ctx, text, cx, cy, maxW, lineH) {
      const words = text.split(' ');
      let line = '';
      const lines = [];
      words.forEach(word => {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line.trim());
          line = word + ' ';
        } else { line = test; }
      });
      if (line.trim()) lines.push(line.trim());
      const totalH = lines.length * lineH;
      const startY = cy - totalH/2 + lineH/2;
      lines.forEach((l, i) => ctx.fillText(l, cx, startY + i * lineH));
    }

    const project = (x, y) => ({ x: ox + x * scale, y: oy + y * scale });
    for (const stroke of pencilDrawings) if (stroke.layer === layer.id) renderStroke(ctx, stroke, project, scale);
  }

  // Download
  const a = document.createElement('a');
  a.download = treeName + '.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}
document.getElementById('btn-export-png').onclick = exportPNG;


// ═══════════════════════════════════════════════
//  PENCIL TOOL — SOFT SMART LINES
// ═══════════════════════════════════════════════

function resizeDrawCanvas() {
  drawCanvas.width  = canvasWrap.clientWidth;
  drawCanvas.height = canvasWrap.clientHeight;
  redrawAllStrokes();
}

function worldToScreen(wx, wy) {
  return { x: wx * viewScale + viewX, y: wy * viewScale + viewY };
}

// ─── Distance from point to segment ───
function distPtSeg(px, py, x1, y1, x2, y2) {
  const A = x2-x1, B = y2-y1, lenSq = A*A+B*B;
  if (lenSq === 0) return Math.hypot(px-x1, py-y1);
  const t = Math.max(0, Math.min(1, ((px-x1)*A+(py-y1)*B)/lenSq));
  return Math.hypot(px-(x1+t*A), py-(y1+t*B));
}

// ─── Smart beautify: soft curves, minimal snapping ───
function beautifyStroke(pts) {
  if (pts.length < 2) return pts;
  const first = pts[0], last = pts[pts.length-1];
  const totalDist = Math.hypot(last.x-first.x, last.y-first.y);

  // 1. Straight line? (max deviation < threshold)
  let maxDev = 0;
  for (const p of pts) maxDev = Math.max(maxDev, distPtSeg(p.x, p.y, first.x, first.y, last.x, last.y));
  if (maxDev < Math.max(8, totalDist * 0.06) && totalDist > 8) {
    // Snap to nearest 45° only (horizontal, vertical, diagonal) — soft snap
    const angle = Math.atan2(last.y-first.y, last.x-first.x);
    const snapped = Math.round(angle / (Math.PI/4)) * (Math.PI/4);
    const angleDiff = Math.abs(((angle - snapped) + Math.PI) % (Math.PI*2) - Math.PI);
    const useAngle = angleDiff < 0.2 ? snapped : angle; // only snap if very close to 45° multiple
    return [first, { x: first.x + Math.cos(useAngle)*totalDist, y: first.y + Math.sin(useAngle)*totalDist }];
  }

  // 2. Closed shape? (start ≈ end)
  const isClosed = Math.hypot(first.x-last.x, first.y-last.y) < Math.max(20, totalDist*0.2);
  if (isClosed && pts.length > 10) {
    // Circle detection
    const circle = tryCircle(pts);
    if (circle) return circle;
    // Rectangle detection
    const rect = tryRect(pts);
    if (rect) return rect;
  }

  // 3. General curve: just smooth it (no aggressive angle snapping)
  return smoothStroke(pts);
}

// Smooth via moving-average (keeps the natural feel)
function smoothStroke(pts) {
  if (pts.length <= 4) return pts;
  const out = [pts[0]];
  const W = 3; // window half-size
  for (let i = 1; i < pts.length-1; i++) {
    let sx = 0, sy = 0, cnt = 0;
    for (let j = Math.max(0,i-W); j <= Math.min(pts.length-1,i+W); j++) {
      sx += pts[j].x; sy += pts[j].y; cnt++;
    }
    out.push({ x: sx/cnt, y: sy/cnt });
  }
  out.push(pts[pts.length-1]);
  return out;
}

function tryCircle(pts) {
  let cx=0, cy=0;
  for (const p of pts) { cx+=p.x; cy+=p.y; }
  cx/=pts.length; cy/=pts.length;
  const radii = pts.map(p => Math.hypot(p.x-cx, p.y-cy));
  const avgR = radii.reduce((a,b)=>a+b,0)/radii.length;
  const std = Math.sqrt(radii.reduce((a,b)=>a+(b-avgR)**2,0)/radii.length);
  if (std/avgR < 0.15 && avgR > 10) {
    const N = 80;
    return Array.from({length:N+1},(_,i)=>({ x:cx+Math.cos(i/N*Math.PI*2)*avgR, y:cy+Math.sin(i/N*Math.PI*2)*avgR }));
  }
  return null;
}

function tryRect(pts) {
  let mnX=Infinity,mnY=Infinity,mxX=-Infinity,mxY=-Infinity;
  for (const p of pts) { mnX=Math.min(mnX,p.x);mnY=Math.min(mnY,p.y);mxX=Math.max(mxX,p.x);mxY=Math.max(mxY,p.y); }
  const bw=mxX-mnX, bh=mxY-mnY, th=Math.max(bw,bh)*0.15;
  let inside = pts.filter(p => Math.min(p.x-mnX,mxX-p.x,p.y-mnY,mxY-p.y) > th).length;
  if (inside/pts.length < 0.12) {
    return [{x:mnX,y:mnY},{x:mxX,y:mnY},{x:mxX,y:mxY},{x:mnX,y:mxY},{x:mnX,y:mnY}];
  }
  return null;
}

// ─── Normalize stroke points to {x,y} regardless of format ───
function normPts(stroke) {
  const raw = stroke.points;
  if (!raw) return [];
  return raw.map(p => Array.isArray(p) ? { x: p[0], y: p[1] } : p);
}

// ─── Stroke bounding box ───
function strokeBBox(stroke) {
  const pts = normPts(stroke);
  if (!pts || pts.length === 0) return null;
  let minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
  for (const p of pts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const pad = (stroke.size || 2) * 2;
  return { minX: minX-pad, minY: minY-pad, maxX: maxX+pad, maxY: maxY+pad };
}

// ─── Hit test point inside stroke ───
function strokeHitsPoint(stroke, wx, wy) {
  if (!visibleNode(stroke)) return false;
  const bb = strokeBBox(stroke);
  if (!bb) return false;
  const thresh = Math.max((stroke.size || 4) * 2, 8);
  if (wx < bb.minX-thresh || wx > bb.maxX+thresh || wy < bb.minY-thresh || wy > bb.maxY+thresh) return false;
  const pts = normPts(stroke);
  for (let i = 0; i < pts.length - 1; i++) {
    if (distPtSeg(wx, wy, pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y) < thresh) return true;
  }
  if (pts.length === 1) return Math.hypot(wx - pts[0].x, wy - pts[0].y) < thresh;
  return false;
}

// ─── Draw selection highlight over selected strokes ───
function drawStrokeSelectionHighlight() {
  if (selectedStrokeIds.size === 0) return;
  selectedStrokeIds.forEach(idx => {
    const stroke = pencilDrawings[idx];
    if (!stroke) return;
    const bb = strokeBBox(stroke);
    if (!bb) return;
    const s1 = worldToScreen(bb.minX, bb.minY);
    const s2 = worldToScreen(bb.maxX, bb.maxY);
    const pad = 6;
    drawCtx.save();
    drawCtx.strokeStyle = 'rgba(91,156,246,0.85)';
    drawCtx.lineWidth = 1.5;
    drawCtx.setLineDash([4, 3]);
    drawCtx.strokeRect(s1.x - pad, s1.y - pad, (s2.x - s1.x) + pad*2, (s2.y - s1.y) + pad*2);
    drawCtx.restore();
  });
}

// ─── Perfect-freehand options per style ───
function getFreehandOptions(style, size, zoom = viewScale) {
  const s = size * zoom;
  if (style === 'fountain') {
    return { size: s * 2.5, thinning: 0.65, smoothing: 0.6, streamline: 0.5,
      start: { taper: s * 3, cap: true }, end: { taper: s * 1.5, cap: true }, simulatePressure: true };
  }
  if (style === 'brush') {
    return { size: s * 2.5, thinning: -0.65, smoothing: 0.65, streamline: 0.4,
      start: { taper: s * 1.5, cap: true }, end: { taper: s * 3, cap: true }, simulatePressure: true };
  }
  // gel: uniform
  return { size: s * 2.2, thinning: 0.05, smoothing: 0.5, streamline: 0.5,
    start: { taper: s * 2, cap: true }, end: { taper: s * 2, cap: true }, simulatePressure: true };
}

// ─── Convert outline polygon to SVG-like path for Path2D ───
function outlineToPath(pts) {
  if (pts.length < 2) return '';
  const d = ['M ' + pts[0][0] + ' ' + pts[0][1]];
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i+1][0]) / 2;
    const my = (pts[i][1] + pts[i+1][1]) / 2;
    d.push('Q ' + pts[i][0] + ' ' + pts[i][1] + ' ' + mx + ' ' + my);
  }
  d.push('Z');
  return d.join(' ');
}

function renderStroke(ctx, stroke, project = worldToScreen, zoom = viewScale) {
  const rawPts = stroke.points;
  if (!rawPts || rawPts.length < 2) return;

  // Support both old {x,y} and new [x,y,pressure] formats
  const pts = rawPts.map(p => {
    if (Array.isArray(p)) {
      const s = project(p[0], p[1]);
      return [s.x, s.y, p[2] !== undefined ? p[2] : 0.5];
    } else {
      const s = project(p.x, p.y);
      return [s.x, s.y, 0.5];
    }
  });

  const opts = getFreehandOptions(stroke.style || 'gel', stroke.size || 4, zoom);
  const outlinePts = getStroke(pts, opts);
  if (!outlinePts || outlinePts.length < 2) return;

  ctx.save();
  ctx.fillStyle = stroke.color;
  const path = new Path2D(outlineToPath(outlinePts));
  ctx.fill(path);
  ctx.restore();
}

// ─── Clear and redraw everything ───
function redrawAllStrokes() {
  // Reset canvas dimensions WITHOUT triggering resize recursion
  const W = canvasWrap.clientWidth;
  const H = canvasWrap.clientHeight;
  if (drawCanvas.width !== W)  drawCanvas.width  = W;
  if (drawCanvas.height !== H) drawCanvas.height = H;
  drawCtx.clearRect(0, 0, W, H);

  drawInkLayers(W,H);
  if (pencilIsDrawing && pencilCurrentStroke) renderStroke(drawCtx, pencilCurrentStroke);
  drawStrokeSelectionHighlight();
}

// ─── Pencil state ───
let pencilStyle = 'gel';
let _pfLastX = 0, _pfLastY = 0, _pfLastTime = 0;

// ─── Pencil start ───
function pencilStart(e) {
  const r = canvasWrap.getBoundingClientRect();
  const wx = (e.clientX - r.left - viewX) / viewScale;
  const wy = (e.clientY - r.top  - viewY) / viewScale;
  pencilIsDrawing = true;
  _pfLastX = wx; _pfLastY = wy; _pfLastTime = performance.now();
  pencilCurrentStroke = {
    layer:activeLayer,
    points: [[wx, wy, 0.5]],
    color: pencilColor,
    size: pencilSize,
    style: pencilStyle,
  };
}

// ─── Pencil move ───
function pencilMove(e) {
  if (!pencilIsDrawing || !pencilCurrentStroke) return;
  const r = canvasWrap.getBoundingClientRect();
  const wx = (e.clientX - r.left - viewX) / viewScale;
  const wy = (e.clientY - r.top  - viewY) / viewScale;
  const now = performance.now();
  const dt = Math.max(1, now - _pfLastTime);
  const speed = Math.hypot(wx - _pfLastX, wy - _pfLastY) / dt;
  const pressure = Math.max(0.05, Math.min(1.0, 1 - speed * 2.5));
  _pfLastX = wx; _pfLastY = wy; _pfLastTime = now;
  pencilCurrentStroke.points.push([wx, wy, pressure]);
  redrawAllStrokes();
}

// ─── Pencil end: commit ───
function pencilEnd() {
  if (!pencilIsDrawing || !pencilCurrentStroke) return;
  pencilIsDrawing = false;
  if (pencilCurrentStroke.points.length >= 2) {
    saveUndo();
    pencilDrawings.push(pencilCurrentStroke);
    updatePencilHistoryBtns();
  }
  pencilCurrentStroke = null;
  redrawAllStrokes();
}

// ─── Pencil undo / redo ───
function pencilUndo() {
  if (pencilDrawings.length > 0) {
    pencilRedoStack.push(pencilDrawings.pop());
    redrawAllStrokes();
    updatePencilHistoryBtns();
  }
}
function pencilRedo() {
  if (pencilRedoStack.length > 0) {
    pencilDrawings.push(pencilRedoStack.pop());
    redrawAllStrokes();
    updatePencilHistoryBtns();
  }
}
function updatePencilHistoryBtns() {
  scheduleOrganization();
  document.getElementById('pencil-undo-stroke').style.opacity = undoStack.length > 0 ? '1' : '0.35';
  document.getElementById('pencil-redo-stroke').style.opacity = redoStack.length > 0 ? '1' : '0.35';
}

// ─── Eraser hit-test: does the eraser path touch a stroke? ───
function strokeHitsEraser(stroke, eraserPts, eraserRadius) {
  const pts = normPts(stroke);
  if (!pts || pts.length < 1) return false;
  for (const ep of eraserPts) {
    for (let i = 0; i < pts.length - 1; i++) {
      if (distPtSeg(ep.x, ep.y, pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y) < eraserRadius) return true;
    }
    if (pts.length === 1 && Math.hypot(ep.x-pts[0].x, ep.y-pts[0].y) < eraserRadius) return true;
  }
  return false;
}

// ─── Draw eraser cursor on canvas ───
let eraserCursorPos = null;
function drawEraserCursor() {
  redrawAllStrokes();
  if (!eraserCursorPos) return;
  const r = eraserWorldRadius * viewScale;
  drawCtx.save();
  drawCtx.beginPath();
  drawCtx.arc(eraserCursorPos.sx, eraserCursorPos.sy, r, 0, Math.PI*2);
  drawCtx.strokeStyle = 'rgba(255,255,255,0.7)';
  drawCtx.lineWidth = 1.5;
  drawCtx.setLineDash([3,3]);
  drawCtx.stroke();
  drawCtx.restore();
}

const ERASER_WORLD_RADIUS = 18; // legacy — use eraserWorldRadius instead

// ─── Event hooks (capture phase) ───
canvasWrap.addEventListener('mousedown', e => {
  if (currentTool !== 'pencil') return;
  // Middle mouse = pan (mesmo com lápis/borracha ativo)
  if (e.button === 1) {
    e.preventDefault();
    isPanning = true;
    panStartX = e.clientX - viewX;
    panStartY = e.clientY - viewY;
    canvasWrap.classList.add('panning');
    return;
  }
  if (e.button !== 0) return;
  e.stopPropagation(); e.preventDefault();
  if (pencilSubTool === 'erase') {
    eraserIsActive = true;
  } else {
    pencilStart(e);
  }
}, true);

document.addEventListener('mousemove', e => {
  if (currentTool !== 'pencil') return;

  if (isPanning) {
    viewX = e.clientX - panStartX;
    viewY = e.clientY - panStartY;
    applyTransform();
    return;
  }

  const r = canvasWrap.getBoundingClientRect();
  const wx = (e.clientX - r.left - viewX) / viewScale;
  const wy = (e.clientY - r.top  - viewY) / viewScale;

  if (pencilSubTool === 'erase') {
    eraserCursorPos = { sx: e.clientX - r.left, sy: e.clientY - r.top, wx, wy };
    if (eraserIsActive) {
      const eraserPoint = [{ x: wx, y: wy }];
      const toRemove = new Set();
      pencilDrawings.forEach((stroke, idx) => {
        if (visibleNode(stroke) && strokeHitsEraser(stroke, eraserPoint, eraserWorldRadius)) toRemove.add(idx);
      });
      if (toRemove.size > 0) {
        saveUndo();
        selectedStrokeIds.clear();
        pencilDrawings = pencilDrawings.filter((_, i) => !toRemove.has(i));
        updatePencilHistoryBtns();
      }
    }
    drawEraserCursor();
    return;
  }

  pencilMove(e);
}, true);

document.addEventListener('mouseup', e => {
  if (currentTool !== 'pencil') return;
  if (e.button === 1 && isPanning) {
    isPanning = false;
    canvasWrap.classList.remove('panning');
    return;
  }
  if (pencilSubTool === 'erase') {
    eraserIsActive = false;
  } else {
    pencilEnd();
  }
}, true);

// Hide eraser cursor when mouse leaves canvas
canvasWrap.addEventListener('mouseleave', () => {
  if (currentTool === 'pencil' && pencilSubTool === 'erase') {
    eraserCursorPos = null;
    redrawAllStrokes();
  }
});

// ─── Sub-tool switching ───
function setPencilSubTool(t) {
  pencilSubTool = t;
  const drawBtn   = document.getElementById('pencil-subtool-draw');
  const eraseBtn  = document.getElementById('pencil-subtool-erase');
  drawBtn.style.background   = t === 'draw'   ? 'var(--accent2)' : 'var(--bg3)';
  drawBtn.style.borderColor  = t === 'draw'   ? 'var(--accent2)' : 'var(--border)';
  drawBtn.style.color        = t === 'draw'   ? '#fff' : 'var(--text2)';
  eraseBtn.style.background  = t === 'erase'  ? '#7c3a3a' : 'var(--bg3)';
  eraseBtn.style.color       = t === 'erase'  ? '#ffaaaa' : 'var(--text2)';
  eraseBtn.style.borderColor = t === 'erase'  ? '#7c3a3a' : 'var(--border)';
  // Cursor
  if (currentTool === 'pencil') {
    if (t === 'erase')  { canvasWrap.style.cursor = 'none'; drawCanvas.style.cursor = 'none'; }
    else { canvasWrap.style.cursor = 'crosshair'; drawCanvas.style.cursor = 'crosshair'; }
  }
  if (t !== 'erase') { eraserCursorPos = null; redrawAllStrokes(); }
}

document.getElementById('pencil-subtool-draw').addEventListener('click',   e => { e.stopPropagation(); setPencilSubTool('draw');   });
document.getElementById('pencil-subtool-erase').addEventListener('click',  e => { e.stopPropagation(); setPencilSubTool('erase');  });

// Pencil toolbar controls
document.getElementById('pencil-color').addEventListener('cp-change', function(e) { pencilColor = e.detail; });
['gel','fountain','brush'].forEach(function(style) {
  document.getElementById('pen-style-' + style).addEventListener('click', function() {
    pencilStyle = style;
    document.querySelectorAll('.pen-style-btn').forEach(function(b) {
      var active = b.id === 'pen-style-' + style;
      b.style.background = active ? 'var(--accent2)' : 'var(--bg3)';
      b.style.color = active ? '#fff' : 'var(--text2)';
      b.style.borderColor = active ? 'var(--accent2)' : 'var(--border)';
    });
  });
});
// Dynamic pencil size + eraser radius
document.getElementById('pencil-size').addEventListener('input', function() {
  pencilSize = +this.value;
  eraserWorldRadius = Math.max(6, pencilSize * 3);
  document.getElementById('pencil-size-label').textContent = this.value;
  // Scale the dot icon to give visual feedback
  const r = Math.max(1.5, Math.min(6, pencilSize * 0.45));
  document.getElementById('pencil-size-icon').innerHTML = `<circle cx="7" cy="7" r="${r}" fill="currentColor"/>`;
});
document.getElementById('pencil-undo-stroke').addEventListener('click', function(e) { e.stopPropagation(); undo(); });
document.getElementById('pencil-redo-stroke').addEventListener('click', function(e) { e.stopPropagation(); redo(); });
document.getElementById('pencil-clear-all').addEventListener('click', function(e) {
  e.stopPropagation();
  saveUndo();
  selectedStrokeIds.clear();
  pencilDrawings = pencilDrawings.filter(s => !visibleNode(s));
  redrawAllStrokes();
  updatePencilHistoryBtns();
});

// ═══════════════════════════════════════════════
//  CONTEXT MENU — PASTE FROM SYSTEM CLIPBOARD
// ═══════════════════════════════════════════════
document.getElementById('ctx-paste-clipboard').onclick = async () => {
  hideCtxMenu();
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      // Image from clipboard
      if (item.types.some(t => t.startsWith('image/'))) {
        const type = item.types.find(t => t.startsWith('image/'));
        const blob = await item.getType(type);
        const url = URL.createObjectURL(blob);
        const r = canvasWrap.getBoundingClientRect();
        const w = screenToWorld(ctxMenuPos.x - r.left, ctxMenuPos.y - r.top);
        addBgImage(url, w.x, w.y);
        return;
      }
      // Text from clipboard
      if (item.types.includes('text/plain')) {
        const blob = await item.getType('text/plain');
        const text = await blob.text();
        // Check if it's a URL (image)
        if (/\.(png|jpg|jpeg|gif|webp|svg|bmp)(\?.*)?$/i.test(text) || text.startsWith('data:image')) {
          const r = canvasWrap.getBoundingClientRect();
          const w = screenToWorld(ctxMenuPos.x - r.left, ctxMenuPos.y - r.top);
          addBgImage(text.trim(), w.x, w.y);
        } else {
          // Paste as a new node
          const r = canvasWrap.getBoundingClientRect();
          const w = screenToWorld(ctxMenuPos.x - r.left, ctxMenuPos.y - r.top);
          const id = createNode(w.x - 70, w.y - 20, 'Colado', text.substring(0, 200));
          clearSelection(); selectNode(id);
        }
        return;
      }
    }
  } catch(err) {
    // Fallback: paste internal clipboard
    pasteClipboard();
  }
};

// ═══════════════════════════════════════════════
//  BACKGROUND IMAGE SYSTEM
// ═══════════════════════════════════════════════
let bgImages = []; // [{id, src, x, y, w, h, borderRadius, opacity, zIndex, link}]
let bgImageCounter = 1;
let selectedBgImageId = null;        // the "active" image (for panel/drag/resize)
let selectedBgImageIds = new Set();  // all lasso-selected images
let bgImgDragging = false, bgImgDragStartX = 0, bgImgDragStartY = 0;
let bgImgOrigX = 0, bgImgOrigY = 0;
let bgImgDragOrigins = {}; // id -> {x, y} for all selected images
let _imgDragMoved = false;
let _imgResizeMoved = false;
let bgImgResizing = false, bgImgResizeCorner = '', bgImgResizeOrigW = 0, bgImgResizeOrigH = 0;
let bgImgResizeStartX = 0, bgImgResizeStartY = 0, bgImgResizeOrigX = 0, bgImgResizeOrigY = 0;
let bgImgAspectRatio = 1; // stored on resize start for proportional resize
let bgImgShiftResize = false;

const bgImagesLayer = document.getElementById('bg-images-layer');
const imgPanel = document.getElementById('img-panel');

function addBgImage(src, x, y, w, h) {
  if (!w || !h) {
    // Async path: load image to get natural dimensions, then mutate state
    const tmpImg = new Image();
    tmpImg.onload = () => {
      const natW = tmpImg.naturalWidth;
      const natH = tmpImg.naturalHeight;
      const maxDim = 600;
      let iw = natW, ih = natH;
      if (iw > maxDim) { ih = Math.round(ih * maxDim / iw); iw = maxDim; }
      if (ih > maxDim) { iw = Math.round(iw * maxDim / ih); ih = maxDim; }
      // saveUndo and all state mutations happen together, atomically
      saveUndo();
      const id = 'img' + (bgImageCounter++);
      const maxZ = bgImages.length > 0 ? Math.max(...bgImages.map(i => i.zIndex)) : 0;
      bgImages.push({ layer:activeLayer, id, src, x: x || 0, y: y || 0, w: iw, h: ih, borderRadius: 0, opacity: 100, zIndex: maxZ + 1, locked: false });
      renderBgImage(id);
      selectBgImage(id);
      scheduleDraft();
    };
    tmpImg.src = src;
  } else {
    // Sync path: mutate state immediately
    saveUndo();
    const id = 'img' + (bgImageCounter++);
    const maxZ = bgImages.length > 0 ? Math.max(...bgImages.map(i => i.zIndex)) : 0;
    bgImages.push({ layer:activeLayer, id, src, x: x || 0, y: y || 0, w, h, borderRadius: 0, opacity: 100, zIndex: maxZ + 1, locked: false });
    renderBgImage(id);
    selectBgImage(id);
  }
}

function renderBgImage(id) {
  const img = bgImages.find(i => i.id === id);
  if (!img) return;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'bg-image-el';
    el.innerHTML = `
      <img src="${img.src}" alt="" draggable="false">
      <div class="img-resize-handle ir-nw" data-corner="nw" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-ne" data-corner="ne" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-sw" data-corner="sw" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-se" data-corner="se" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-lock-badge" title="Trancar/Destrancar imagem"></div>
    `;
    bgImagesLayer.appendChild(el);
    bindBgImageEvents(el, id);
    // Lock badge click — toggles lock directly on the image
    el.querySelector('.img-lock-badge').addEventListener('click', e => {
      e.stopPropagation();
      e.preventDefault();
      const imgObj = bgImages.find(i => i.id === id);
      if (!imgObj) return;
      imgObj.locked = !imgObj.locked;
      renderBgImage(id);
      if (imgObj.locked) {
        // Hide panel and deselect when locking
        if (selectedBgImageId === id) deselectBgImages();
      } else {
        // Unlock: select and show panel
        selectedBgImageId = id;
        renderBgImage(id); // re-render to apply selected state
        showImgPanel(id);
      }
    });
    el.querySelector('.img-lock-badge').addEventListener('mousedown', e => {
      e.stopPropagation();
      e.preventDefault();
    });
  }
  el.style.left = img.x + 'px';
  el.style.top  = img.y + 'px';
  el.style.width  = img.w + 'px';
  el.style.height = img.h + 'px';
  el.style.borderRadius = img.borderRadius + 'px';
  el.style.opacity = img.opacity / 100;
  el.style.zIndex = depth(img) + Math.min(9997,img.zIndex || 0);
  el.style.visibility = visibleNode(img) ? '' : 'hidden';
  scheduleOrganization();
  const imgEl = el.querySelector('img');
  if (imgEl.src !== img.src) imgEl.src = img.src;
  imgEl.style.borderRadius = img.borderRadius + 'px';
  el.classList.toggle('img-selected', selectedBgImageIds.has(id) && !img.locked);
  el.classList.toggle('img-locked', !!img.locked);
  // For locked images: keep pointer-events so the badge is clickable,
  // but set cursor to default so user knows they can't drag it
  el.style.pointerEvents = 'all';
  el.style.cursor = img.locked ? 'default' : 'move';
  const badge = el.querySelector('.img-lock-badge');
  if (badge) {
    badge.style.pointerEvents = 'auto'; // always clickable regardless of parent
    if (img.locked) {
      // Closed padlock — blue
      badge.innerHTML = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="7" width="10" height="8" rx="1.5" stroke="#5b9cf6" stroke-width="1.5"/>
        <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="#5b9cf6" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="8" cy="11" r="1.2" fill="#5b9cf6"/>
      </svg>`;
    } else {
      // Open padlock — white translucent
      badge.innerHTML = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="7" width="10" height="8" rx="1.5" stroke="rgba(255,255,255,0.85)" stroke-width="1.5"/>
        <path d="M5.5 7V5a2.5 2.5 0 015 0" stroke="rgba(255,255,255,0.85)" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="8" cy="11" r="1.2" fill="rgba(255,255,255,0.85)"/>
      </svg>`;
    }
    badge.title = img.locked ? 'Trancada — clique para destrancar' : 'Clique para trancar';
  }
}

function bindBgImageEvents(el, id) {
  el.addEventListener('mousedown', e => {
    if (cropImageId) return; // crop mode active — let crop handlers take over
    if (e.button !== 0) return;
    const img = bgImages.find(i => i.id === id);
    if (!img || img.locked) return; // locked images pass through
    const corner = e.target.dataset.corner;
    if (corner) {
      // Resize
      e.stopPropagation(); e.preventDefault();
      capturePendingUndo();
      _imgResizeMoved = false;
      bgImgResizing = true;
      bgImgResizeCorner = corner;
      bgImgResizeStartX = e.clientX;
      bgImgResizeStartY = e.clientY;
      bgImgResizeOrigW = img.w; bgImgResizeOrigH = img.h;
      bgImgResizeOrigX = img.x; bgImgResizeOrigY = img.y;
      // Store aspect ratio for proportional resize
      bgImgAspectRatio = img.w / img.h;
      bgImgShiftResize = e.shiftKey;
      selectBgImage(id);
      scheduleDraft();
      return;
    }
    if (e.target.tagName === 'IMG' || e.target === el) {
      e.stopPropagation(); e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Ctrl+click: toggle this image in multi-selection WITHOUT clearing others
        if (selectedBgImageIds.has(id)) {
          selectedBgImageIds.delete(id);
          el.classList.remove('img-selected');
          if (selectedBgImageId === id) {
            selectedBgImageId = selectedBgImageIds.size > 0 ? [...selectedBgImageIds][0] : null;
          }
          if (selectedBgImageIds.size >= 1) showImgPanelMulti();
          else if (selectedBgImageId) showImgPanel(selectedBgImageId);
          else imgPanel.classList.remove('visible');
        } else {
          selectedBgImageIds.add(id);
          selectedBgImageId = id;
          el.classList.add('img-selected');
          showImgPanelMulti();
        }
        // Don't start dragging on ctrl+click
        return;
      }
      // If this image is NOT already part of the selection, select just it
      // If it IS already selected (part of multi-selection), keep all selected images
      if (!selectedBgImageIds.has(id)) {
        selectBgImage(id);
      } else {
        selectedBgImageId = id; // make it the active one but keep Set intact
      }
      capturePendingUndo();
      _imgDragMoved = false;
      bgImgDragging = true;
      bgImgDragStartX = e.clientX;
      bgImgDragStartY = e.clientY;
      bgImgOrigX = img.x; bgImgOrigY = img.y;
      // Capture origin positions for ALL selected images so they move together
      bgImgDragOrigins = {};
      selectedBgImageIds.forEach(sid => {
        const si = bgImages.find(i => i.id === sid);
        if (si && !si.locked) bgImgDragOrigins[sid] = { x: si.x, y: si.y };
      });
    }
  });

  el.addEventListener('click', e => {
    const img = bgImages.find(i => i.id === id);
    if (!img || img.locked) return;
    if (e.ctrlKey || e.metaKey) return; // handled in mousedown
    e.stopPropagation();
  });
}

function selectBgImage(id) {
  scheduleOrganization();
  selectedBgImageId = id;
  selectedBgImageIds.clear();
  if (id) selectedBgImageIds.add(id);
  bgImages.forEach(img => {
    const el = document.getElementById(img.id);
    if (el) el.classList.toggle('img-selected', selectedBgImageIds.has(img.id) && !img.locked);
  });
  if (id) {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) {
      showImgPanel(id);
    } else {
      imgPanel.classList.remove('visible');
    }
  } else {
    imgPanel.classList.remove('visible');
  }
}

// Show img panel reflecting the state of ALL selected images
// Used when lasso or ctrl+click selects multiple images
function showImgPanelMulti() {
  const ids = [...selectedBgImageIds];
  const unlocked = ids.filter(id => { const img = bgImages.find(i => i.id === id); return img && !img.locked; });
  if (!unlocked.length) { imgPanel.classList.remove('visible'); return; }
  // Use first unlocked image's values for sliders
  const first = bgImages.find(i => i.id === unlocked[0]);
  if (!first) return;
  imgPanel.classList.add('visible');
  document.getElementById('ip-border-radius').value = first.borderRadius;
  document.getElementById('ip-br-val').textContent = first.borderRadius;
  document.getElementById('ip-opacity').value = first.opacity;
  document.getElementById('ip-op-val').textContent = first.opacity;
  const lockBtn = document.getElementById('ip-lock');
  lockBtn.innerHTML = `<svg viewBox="0 0 14 14" fill="none"><rect x="3" y="6" width="8" height="7" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5 6V4a3 3 0 016 0v2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="9.5" r="1" fill="currentColor"/></svg> Trancar`;
  lockBtn.classList.remove('ip-lock-active');
}

function deselectBgImages() {
  selectedBgImageId = null;
  selectedBgImageIds.clear();
  bgImages.forEach(img => {
    const el = document.getElementById(img.id);
    if (el) el.classList.remove('img-selected');
  });
  imgPanel.classList.remove('visible');
}

function showImgPanel(id) {
  const img = bgImages.find(i => i.id === id);
  if (!img) return;
  imgPanel.classList.add('visible');
  document.getElementById('ip-border-radius').value = img.borderRadius;
  document.getElementById('ip-br-val').textContent = img.borderRadius;
  document.getElementById('ip-opacity').value = img.opacity;
  document.getElementById('ip-op-val').textContent = img.opacity;
  // Update lock button state
  const lockBtn = document.getElementById('ip-lock');
  if (img.locked) {
    lockBtn.innerHTML = `<svg viewBox="0 0 14 14" fill="none"><rect x="3" y="6" width="8" height="7" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5 6V4a3 3 0 016 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="9.5" r="1" fill="currentColor"/></svg> Destrancada`;
    lockBtn.classList.add('ip-lock-active');
  } else {
    lockBtn.innerHTML = `<svg viewBox="0 0 14 14" fill="none"><rect x="3" y="6" width="8" height="7" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5 6V4a3 3 0 016 0v2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="9.5" r="1" fill="currentColor"/></svg> Trancar`;
    lockBtn.classList.remove('ip-lock-active');
  }
}

// Drag + resize bg images
document.addEventListener('mousemove', e => {
  if (bgImgDragging && selectedBgImageId) {
    _imgDragMoved = true;
    const dx = (e.clientX - bgImgDragStartX) / viewScale;
    const dy = (e.clientY - bgImgDragStartY) / viewScale;
    // Move ALL selected images together
    scheduleOrganization();
    const idsToMove = Object.keys(bgImgDragOrigins).length > 0
      ? Object.keys(bgImgDragOrigins)
      : [selectedBgImageId];
    idsToMove.forEach(sid => {
      const si = bgImages.find(i => i.id === sid);
      if (!si) return;
      const orig = bgImgDragOrigins[sid] || { x: bgImgOrigX, y: bgImgOrigY };
      si.x = orig.x + dx;
      si.y = orig.y + dy;
      const el = document.getElementById(sid);
      if (el) { el.style.left = si.x + 'px'; el.style.top = si.y + 'px'; }
    });
  }
  if (bgImgResizing && selectedBgImageId) {
    _imgResizeMoved = true;
    const img = bgImages.find(i => i.id === selectedBgImageId);
    if (!img) return;
    const proportional = e.shiftKey;
    const dx = (e.clientX - bgImgResizeStartX) / viewScale;
    const dy = (e.clientY - bgImgResizeStartY) / viewScale;
    const MIN = 40;
    const ar = bgImgAspectRatio; // w/h original

    if (bgImgResizeCorner === 'se') {
      if (proportional) {
        // Drive by whichever axis moved more
        const d = Math.abs(dx) >= Math.abs(dy) ? dx : dy * ar;
        img.w = Math.max(MIN, bgImgResizeOrigW + d);
        img.h = img.w / ar;
      } else {
        img.w = Math.max(MIN, bgImgResizeOrigW + dx);
        img.h = Math.max(MIN, bgImgResizeOrigH + dy);
      }
    } else if (bgImgResizeCorner === 'sw') {
      if (proportional) {
        const d = Math.abs(dx) >= Math.abs(dy) ? -dx : dy * ar;
        const nw = Math.max(MIN, bgImgResizeOrigW + d);
        img.x = bgImgResizeOrigX + bgImgResizeOrigW - nw;
        img.w = nw;
        img.h = nw / ar;
      } else {
        const nw = Math.max(MIN, bgImgResizeOrigW - dx);
        img.x = bgImgResizeOrigX + bgImgResizeOrigW - nw;
        img.w = nw;
        img.h = Math.max(MIN, bgImgResizeOrigH + dy);
      }
    } else if (bgImgResizeCorner === 'ne') {
      if (proportional) {
        const d = Math.abs(dx) >= Math.abs(dy) ? dx : -dy * ar;
        const nw = Math.max(MIN, bgImgResizeOrigW + d);
        img.w = nw;
        const nh = nw / ar;
        img.y = bgImgResizeOrigY + bgImgResizeOrigH - nh;
        img.h = nh;
      } else {
        img.w = Math.max(MIN, bgImgResizeOrigW + dx);
        const nh = Math.max(MIN, bgImgResizeOrigH - dy);
        img.y = bgImgResizeOrigY + bgImgResizeOrigH - nh;
        img.h = nh;
      }
    } else if (bgImgResizeCorner === 'nw') {
      if (proportional) {
        const d = Math.abs(dx) >= Math.abs(dy) ? -dx : -dy * ar;
        const nw = Math.max(MIN, bgImgResizeOrigW + d);
        const nh = nw / ar;
        img.x = bgImgResizeOrigX + bgImgResizeOrigW - nw;
        img.y = bgImgResizeOrigY + bgImgResizeOrigH - nh;
        img.w = nw; img.h = nh;
      } else {
        const nw = Math.max(MIN, bgImgResizeOrigW - dx);
        const nh = Math.max(MIN, bgImgResizeOrigH - dy);
        img.x = bgImgResizeOrigX + bgImgResizeOrigW - nw;
        img.y = bgImgResizeOrigY + bgImgResizeOrigH - nh;
        img.w = nw; img.h = nh;
      }
    }
    renderBgImage(selectedBgImageId);
  }
});

document.addEventListener('mouseup', e => {
  if (bgImgDragging) {
    bgImgDragging = false;
    scheduleOrganization();
    if (_imgDragMoved) commitPendingUndo(); else discardPendingUndo();
    _imgDragMoved = false;
  }
  if (bgImgResizing) {
    bgImgResizing = false;
    if (_imgResizeMoved) commitPendingUndo(); else discardPendingUndo();
    _imgResizeMoved = false;
  }
});

// Deselect when clicking canvas (not on a bg image)
canvasWrap.addEventListener('mousedown', e => {
  if (e.ctrlKey || e.metaKey) return; // ctrl+click keeps selection
  if (e.button === 1) return; // middle mouse = pan, don't deselect
  if (!e.target.closest('.bg-image-el')) {
    deselectBgImages();
  }
}, true);

// Capture-phase handler so lock badge on locked images (pointer-events:none parent) still works
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('.img-lock-badge')) {
    // Already handled by the badge's own click listener — but in case it was blocked, handle here too
    return;
  }
}, true);

// Image panel controls — apply to ALL selected images
document.getElementById('ip-border-radius').addEventListener('mousedown', function() {
  capturePendingUndo(); // snapshot before slider starts moving
});
document.getElementById('ip-border-radius').addEventListener('input', function() {
  document.getElementById('ip-br-val').textContent = this.value;
  const val = +this.value;
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) { img.borderRadius = val; renderBgImage(img.id); }
  });
});
document.getElementById('ip-border-radius').addEventListener('change', function() {
  commitPendingUndo(); // commit snapshot when slider released
});

document.getElementById('ip-opacity').addEventListener('mousedown', function() {
  capturePendingUndo();
});
document.getElementById('ip-opacity').addEventListener('input', function() {
  document.getElementById('ip-op-val').textContent = this.value;
  const val = +this.value;
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) { img.opacity = val; renderBgImage(img.id); }
  });
});
document.getElementById('ip-opacity').addEventListener('change', function() {
  commitPendingUndo();
});

document.getElementById('img-panel-close').onclick = () => deselectBgImages();

// Layer buttons — apply to all selected images
document.getElementById('ip-send-back').onclick = () => {
  if (!selectedBgImageIds.size) return;
  saveUndo();
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) { img.zIndex = 0; bgImages.forEach(i => { if (i.id !== img.id) i.zIndex++; }); }
  });
  bgImages.forEach(i => renderBgImage(i.id));
};
document.getElementById('ip-send-backward').onclick = () => {
  if (!selectedBgImageIds.size) return;
  saveUndo();
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (!img || img.locked) return;
    const below = bgImages.filter(i => !selectedBgImageIds.has(i.id) && i.zIndex < img.zIndex).sort((a,b) => b.zIndex - a.zIndex)[0];
    if (below) { [img.zIndex, below.zIndex] = [below.zIndex, img.zIndex]; }
  });
  bgImages.forEach(i => renderBgImage(i.id));
};
document.getElementById('ip-bring-forward').onclick = () => {
  if (!selectedBgImageIds.size) return;
  saveUndo();
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (!img || img.locked) return;
    const above = bgImages.filter(i => !selectedBgImageIds.has(i.id) && i.zIndex > img.zIndex).sort((a,b) => a.zIndex - b.zIndex)[0];
    if (above) { [img.zIndex, above.zIndex] = [above.zIndex, img.zIndex]; }
  });
  bgImages.forEach(i => renderBgImage(i.id));
};
document.getElementById('ip-bring-front').onclick = () => {
  if (!selectedBgImageIds.size) return;
  saveUndo();
  let maxZ = Math.max(...bgImages.map(i => i.zIndex));
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) { img.zIndex = ++maxZ; }
  });
  bgImages.forEach(i => renderBgImage(i.id));
};

document.getElementById('ip-duplicate').onclick = () => {
  if (!selectedBgImageIds.size) return;
  saveUndo();
  const toAdd = [];
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img && !img.locked) toAdd.push(JSON.parse(JSON.stringify(img)));
  });
  if (!toAdd.length) return;
  // Clear current selection — new duplicates will be selected
  deselectBgImages();
  const newIds = [];
  toAdd.forEach(orig => {
    const newId = 'img' + (bgImageCounter++);
    const maxZ = bgImages.length > 0 ? Math.max(...bgImages.map(i => i.zIndex)) : 0;
    // Copy ALL attributes from original, override id/position/zIndex
    const newImg = { ...orig, id: newId, x: orig.x + 20, y: orig.y + 20, zIndex: maxZ + 1, locked: false };
    delete newImg.group;
    bgImages.push(newImg);
    renderBgImage(newId);
    newIds.push(newId);
  });
  // Select all new images
  selectedBgImageIds = new Set(newIds);
  selectedBgImageId = newIds[0];
  newIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('img-selected');
  });
  if (newIds.length === 1) showImgPanel(newIds[0]);
  else showImgPanelMulti();
};

// Delete
document.getElementById('ip-delete').onclick = () => {
  deleteSelected();
};

// Lock/unlock — all selected images
document.getElementById('ip-lock').onclick = () => {
  if (!selectedBgImageIds.size) return;
  // Determine: if any is unlocked, lock all; if all locked, unlock all
  const hasUnlocked = [...selectedBgImageIds].some(id => {
    const img = bgImages.find(i => i.id === id); return img && !img.locked;
  });
  selectedBgImageIds.forEach(id => {
    const img = bgImages.find(i => i.id === id);
    if (img) { img.locked = hasUnlocked; renderBgImage(img.id); }
  });
  if (hasUnlocked) {
    deselectBgImages();
  }
};

// ═══════════════════════════════════════════════
//  INLINE CROP SYSTEM
// ══════════════════════════════════════════════
//
//  Lógica:
//  - originalSrc  = imagem completa original (nunca muda)
//  - originalW/H  = dimensões em px quando a imagem foi inserida pela 1ª vez (nunca mudam)
//  - obj.w/h      = dimensões do recorte atual em display px
//  - obj.x/y      = posição do canto superior esquerdo do recorte atual
//
//  Ao entrar no crop:
//    1. Expande o elemento para originalW×originalH
//    2. Move o elemento para que a imagem original fique alinhada visualmente
//    3. Desenha a imagem original escalada no canvas de preview
//    4. Posiciona o frame sobre a região do recorte atual (obj.w/h)
//
//  Ao aplicar:
//    1. Recorta o originalSrc nas proporções do frame
//    2. Move obj.x/y para compensar o offset do frame dentro do elemento expandido
//    3. Define obj.w/h = tamanho do frame
//    4. Mantém a imagem visualmente no mesmo lugar

let cropImageId   = null;
let cropR         = { x: 0, y: 0, w: 0, h: 0 };
let cropDragH     = null;
let cropDragStart = null;
// Dimensões do elemento expandido durante o crop
let _cropFullW = 0, _cropFullH = 0;
// Offset aplicado ao elemento ao expandir (para centralizar visualmente)
let _cropOffX = 0, _cropOffY = 0;
const MIN_CROP = 20;

function enterCropMode(id) {
  exitCropMode();
  const imgObj = bgImages.find(i => i.id === id);
  if (!imgObj) return;
  const el = document.getElementById(id);
  if (!el) return;

  // Primeira vez: salva src e dimensões originais
  if (!imgObj.originalSrc) {
    imgObj.originalSrc = imgObj.src;
    imgObj.originalW   = imgObj.w;
    imgObj.originalH   = imgObj.h;
  }

  cropImageId = id;

  // Dimensões do elemento expandido = originalW × originalH
  const fullW = imgObj.originalW;
  const fullH = imgObj.originalH;
  _cropFullW = fullW;
  _cropFullH = fullH;

  // Offset para mover o elemento de forma que o recorte atual fique no lugar certo
  // O recorte atual começa em (cropRegion * fullW/H) dentro do elemento expandido
  let frameX = 0, frameY = 0;
  if (imgObj.cropRegion) {
    frameX = imgObj.cropRegion.rx * fullW;
    frameY = imgObj.cropRegion.ry * fullH;
  }
  _cropOffX = frameX;
  _cropOffY = frameY;

  // Expandir o elemento e mover para alinhar
  el.style.width    = fullW + 'px';
  el.style.height   = fullH + 'px';
  el.style.left     = (imgObj.x - frameX) + 'px';
  el.style.top      = (imgObj.y - frameY) + 'px';
  el.style.overflow = 'visible';
  el.classList.add('crop-mode');

  // Frame inicia sobre o recorte atual (= obj.w × obj.h em frameX, frameY)
  cropR = { x: frameX, y: frameY, w: imgObj.w, h: imgObj.h };

  // Preview: imagem original escalada para fullW×fullH
  const preview = document.createElement('canvas');
  preview.id = 'crop-preview-canvas';
  preview.width  = fullW;
  preview.height = fullH;
  preview.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:5;';
  const pCtx = preview.getContext('2d');
  const origImg = new Image();
  origImg.onload = () => pCtx.drawImage(origImg, 0, 0, fullW, fullH);
  origImg.src = imgObj.originalSrc;
  el.appendChild(preview);

  // Esconde a img tag
  const imgTag = el.querySelector('img');
  if (imgTag) imgTag.style.opacity = '0';

  // Canvas escuro
  const dark = document.createElement('canvas');
  dark.id = 'crop-dark-canvas';
  dark.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:6;';
  el.appendChild(dark);

  // Frame div
  const frame = document.createElement('div');
  frame.id = 'crop-frame-el';
  frame.style.cssText = 'position:absolute;box-sizing:border-box;border:2px solid #fff;overflow:visible;z-index:8;pointer-events:none;';

  const moveZone = document.createElement('div');
  moveZone.id = 'crop-move-zone';
  moveZone.style.cssText = 'position:absolute;inset:0;cursor:move;pointer-events:auto;z-index:9;';
  frame.appendChild(moveZone);

  [{axis:'v',side:'left',val:'33.33%'},{axis:'v',side:'left',val:'66.66%'},
   {axis:'h',side:'top', val:'33.33%'},{axis:'h',side:'top', val:'66.66%'}].forEach(({axis,side,val}) => {
    const g = document.createElement('div');
    g.style.cssText = `position:absolute;background:rgba(255,255,255,0.28);pointer-events:none;${axis==='v'?'width:1px;top:0;bottom:0;':'height:1px;left:0;right:0;'}${side}:${val};`;
    frame.appendChild(g);
  });

  const HP = {
    nw:'top:-7px;left:-7px;cursor:nw-resize;',
    n :'top:-7px;left:calc(50% - 7px);cursor:n-resize;',
    ne:'top:-7px;right:-7px;cursor:ne-resize;',
    e :'top:calc(50% - 7px);right:-7px;cursor:e-resize;',
    se:'bottom:-7px;right:-7px;cursor:se-resize;',
    s :'bottom:-7px;left:calc(50% - 7px);cursor:s-resize;',
    sw:'bottom:-7px;left:-7px;cursor:sw-resize;',
    w :'top:calc(50% - 7px);left:-7px;cursor:w-resize;',
  };
  Object.entries(HP).forEach(([h, pos]) => {
    const k = document.createElement('div');
    k.dataset.h = h;
    k.style.cssText = `position:absolute;width:14px;height:14px;background:#fff;border:1.5px solid rgba(0,0,0,0.35);border-radius:3px;box-sizing:border-box;z-index:20;pointer-events:auto;${pos}`;
    frame.appendChild(k);
  });
  el.appendChild(frame);

  // Toolbar
  const tb = document.createElement('div');
  tb.id = 'crop-toolbar';
  tb.className = 'crop-tools active';
  tb.innerHTML = `<button class="crtb-btn reset" id="crtb-reset">Resetar</button><button class="crtb-btn cancel" id="crtb-cancel">Cancelar</button><button class="crtb-btn confirm" id="crtb-confirm">✓ Aplicar</button>`;
  el.appendChild(tb);
  tb.addEventListener('mousedown', ev => ev.stopPropagation());
  document.getElementById('crtb-reset').onclick   = ev => { ev.stopPropagation(); cropR = {x:0,y:0,w:fullW,h:fullH}; _drawDark(fullW,fullH); };
  document.getElementById('crtb-cancel').onclick  = ev => { ev.stopPropagation(); exitCropMode(); };
  document.getElementById('crtb-confirm').onclick = ev => { ev.stopPropagation(); _applyCrop(); };

  _drawDark(fullW, fullH);
}

function _drawDark(W, H) {
  const dark = document.getElementById('crop-dark-canvas');
  if (!dark) return;
  dark.width = W; dark.height = H;
  const ctx = dark.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,1)';
  ctx.fillRect(cropR.x, cropR.y, cropR.w, cropR.h);
  ctx.globalCompositeOperation = 'source-over';
  const frame = document.getElementById('crop-frame-el');
  if (frame) {
    frame.style.left   = cropR.x + 'px';
    frame.style.top    = cropR.y + 'px';
    frame.style.width  = cropR.w + 'px';
    frame.style.height = cropR.h + 'px';
  }
}

function exitCropMode() {
  if (cropImageId) {
    const el  = document.getElementById(cropImageId);
    const obj = bgImages.find(i => i.id === cropImageId);
    if (el && obj) {
      el.classList.remove('crop-mode');
      // Restaura dimensões e posição atuais
      el.style.width  = obj.w + 'px';
      el.style.height = obj.h + 'px';
      el.style.left   = obj.x + 'px';
      el.style.top    = obj.y + 'px';
      el.style.overflow = '';
      const imgTag = el.querySelector('img');
      if (imgTag) {
        imgTag.style.opacity = '';
        imgTag.src = obj.src;
      }
      ['#crop-preview-canvas','#crop-dark-canvas','#crop-frame-el','#crop-toolbar'].forEach(sel => {
        const n = el.querySelector(sel);
        if (!n) return;
        if (sel !== '#crop-toolbar') return n.remove();
        // Release IDs immediately so a second crop can start during the fade.
        n.inert = true;
        n.removeAttribute('id');
        n.querySelectorAll('[id]').forEach(button => button.removeAttribute('id'));
        n.classList.remove('active');
        const effects = n.getAnimations();
        if (!effects.length) n.remove();
        else Promise.allSettled(effects.map(effect => effect.finished)).then(() => n.remove());
      });
    }
  }
  cropImageId = null; cropDragH = null; cropDragStart = null;
  _cropFullW = 0; _cropFullH = 0; _cropOffX = 0; _cropOffY = 0;
}

function _applyCrop() {
  if (!cropImageId || cropR.w < MIN_CROP || cropR.h < MIN_CROP) { exitCropMode(); return; }
  const imgObj = bgImages.find(i => i.id === cropImageId);
  if (!imgObj) { exitCropMode(); return; }

  const fullW = _cropFullW, fullH = _cropFullH;
  const savedId = cropImageId, savedR = {...cropR};
  const elPos = { x: imgObj.x - _cropOffX, y: imgObj.y - _cropOffY }; // posição do elemento expandido

  exitCropMode();

  saveUndo();  // captura estado pré-crop de forma síncrona, antes de qualquer mutação

  const tmp = new Image();
  tmp.onload = () => {
    const natW = tmp.naturalWidth, natH = tmp.naturalHeight;
    const sx = (savedR.x / fullW) * natW;
    const sy = (savedR.y / fullH) * natH;
    const sw = (savedR.w / fullW) * natW;
    const sh = (savedR.h / fullH) * natH;

    const off = document.createElement('canvas');
    off.width = sw; off.height = sh;
    off.getContext('2d').drawImage(tmp, sx, sy, sw, sh, 0, 0, sw, sh);
    const croppedSrc = off.toDataURL('image/png');

    const obj = bgImages.find(i => i.id === savedId);
    if (obj) {
      obj.cropRegion = { rx: savedR.x/fullW, ry: savedR.y/fullH, rw: savedR.w/fullW, rh: savedR.h/fullH };
      obj.src = croppedSrc;
      obj.w   = savedR.w;
      obj.h   = savedR.h;
      obj.x   = elPos.x + savedR.x;
      obj.y   = elPos.y + savedR.y;
    }
    renderBgImage(savedId);
    scheduleDraft();
  };
  tmp.src = imgObj.originalSrc;
}

document.addEventListener('mousedown', e => {
  if (!cropImageId) return;
  const knob = e.target.closest ? e.target.closest('[data-h]') : null;
  if (knob && knob.dataset.h && document.getElementById('crop-frame-el')?.contains(knob)) {
    cropDragH = knob.dataset.h;
    cropDragStart = { cx: e.clientX, cy: e.clientY, r: {...cropR} };
    e.stopPropagation(); e.preventDefault(); return;
  }
  if (e.target.id === 'crop-move-zone') {
    cropDragH = 'move';
    cropDragStart = { cx: e.clientX, cy: e.clientY, r: {...cropR} };
    e.stopPropagation(); e.preventDefault(); return;
  }
  const el = document.getElementById(cropImageId);
  if (el && !el.contains(e.target)) exitCropMode();
}, true);

document.addEventListener('mousemove', e => {
  if (!cropImageId || !cropDragH || !cropDragStart) return;
  const W = _cropFullW, H = _cropFullH;
  const dx = (e.clientX - cropDragStart.cx) / viewScale;
  const dy = (e.clientY - cropDragStart.cy) / viewScale;
  let { x, y, w, h } = cropDragStart.r;

  if (cropDragH === 'move') {
    x = Math.max(0, Math.min(x + dx, W - w));
    y = Math.max(0, Math.min(y + dy, H - h));
  } else {
    if (cropDragH.includes('n')) { const ny = Math.max(0, Math.min(y+dy, y+h-MIN_CROP)); h=h+(y-ny); y=ny; }
    if (cropDragH.includes('s')) { h = Math.max(MIN_CROP, Math.min(h+dy, H-y)); }
    if (cropDragH.includes('w')) { const nx = Math.max(0, Math.min(x+dx, x+w-MIN_CROP)); w=w+(x-nx); x=nx; }
    if (cropDragH.includes('e')) { w = Math.max(MIN_CROP, Math.min(w+dx, W-x)); }
  }
  cropR = { x, y, w: Math.max(MIN_CROP,w), h: Math.max(MIN_CROP,h) };
  _drawDark(W, H); e.preventDefault();
}, true);

document.addEventListener('mouseup', () => { cropDragH = null; cropDragStart = null; }, true);

document.addEventListener('keydown', e => {
  if (!cropImageId) return;
  if (e.key === 'Escape') { e.stopPropagation(); exitCropMode(); }
  if (e.key === 'Enter')  { e.stopPropagation(); _applyCrop(); }
}, true);

document.getElementById('ip-crop').onclick = () => {
  if (selectedBgImageId) enterCropMode(selectedBgImageId);
};

// ─── Toolbar: Insert image button ───
document.getElementById('btn-insert-image').onclick = () => {
  document.getElementById('image-file-input').click();
};
document.getElementById('image-file-input').addEventListener('change', function() {
  const file = this.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const cx = canvasWrap.clientWidth / 2;
    const cy = canvasWrap.clientHeight / 2;
    const w = screenToWorld(cx, cy);
    addBgImage(e.target.result, w.x - 150, w.y - 100);
  };
  reader.readAsDataURL(file);
  this.value = '';
});

// ─── Paste image from clipboard via Ctrl+V ───
document.addEventListener('paste', async e => {
  const items = e.clipboardData ? e.clipboardData.items : [];
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const blob = item.getAsFile();
      const reader = new FileReader();
      reader.onload = ev => {
        const cx = canvasWrap.clientWidth / 2;
        const cy = canvasWrap.clientHeight / 2;
        const w = screenToWorld(cx, cy);
        addBgImage(ev.target.result, w.x - 150, w.y - 100);
      };
      reader.readAsDataURL(blob);
      return;
    }
  }
});
function updateStatus() {
  scheduleOrganization();
  document.getElementById('st-nodes').textContent = Object.keys(nodes).length;
  document.getElementById('st-wires').textContent = wires.length;
  document.getElementById('st-sel').textContent = selection().length;
}

// ═══════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════
function init() {
  // Center viewport
  viewX = canvasWrap.clientWidth / 2 - 300;
  viewY = canvasWrap.clientHeight / 2 - 150;
  applyTransform();
  drawGrid();
  resizeDrawCanvas();

  // Single default node centered on screen
  const cx = canvasWrap.clientWidth / 2;
  const cy = canvasWrap.clientHeight / 2;
  const w = screenToWorld(cx, cy);
  createNode(w.x - 70, w.y - 20, 'Nó 1', '');
  clearSelection();
  undoStack = []; redoStack = [];
}

window.addEventListener('resize', () => { drawGrid(); resizeDrawCanvas(); });
const nameField = document.getElementById('tree-name');
const pattern = document.getElementById('pattern');
const gridField = document.getElementById('grid-size-input');
const snapButton = document.getElementById('btn-grid-toggle');
function storeGrid() {
  try {
    localStorage.setItem('palm-grid', JSON.stringify({mode: pattern.value, gridSize, snapEnabled}));
  } catch { /* Continue editing when browser storage is disabled. */ }
}
try {
  const prefs = JSON.parse(localStorage.getItem('palm-grid'));
  if (prefs) {
    pattern.value = prefs.mode;
    if (!['dots','squares','lines','none'].includes(pattern.value)) pattern.value = 'dots';
    if (prefs.gridSize >= 10 && prefs.gridSize <= 80) gridSize = Number(prefs.gridSize);
    snapEnabled = prefs.snapEnabled !== false;
  }
} catch { /* Keep defaults. */ }
gridField.value = gridSize;
snapButton.classList.toggle('active', snapEnabled);
const gridMenu = document.getElementById('grid-menu');
const gridOptions = document.getElementById('grid-options');
// An explicit preview link can demonstrate motion even on reduced-motion devices.
const motionMode = document.getElementById('motion-mode');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const previewURL = new URL(location.href);
const forceMotion = previewURL.searchParams.get('motion') === 'on';
try {
  const saved = localStorage.getItem('palm-motion');
  if (['on','off'].includes(saved)) motionMode.value = saved;
} catch { /* Storage may be disabled. */ }
function syncMotion() {
  const enabled = motionMode.value === 'on' ||
    (motionMode.value === 'auto' && !reducedMotion.matches);
  document.documentElement.classList.toggle('motion-off', !enabled);
}
function saveMotion() {
  syncMotion();
  try { localStorage.setItem('palm-motion', motionMode.value); } catch {}
}
if (forceMotion) {
  motionMode.value = 'on';
  saveMotion();
  previewURL.searchParams.delete('motion');
  history.replaceState(history.state, '', previewURL);
}
motionMode.onchange = saveMotion;
reducedMotion.addEventListener('change', syncMotion);
syncMotion();

function syncGridMenu() {
  for (const button of gridOptions.querySelectorAll('[data-mode]')) {
    const selected = button.dataset.mode === pattern.value;
    button.setAttribute('aria-pressed', selected);
    if (selected) {
      gridMenu.replaceChildren(button.firstElementChild.cloneNode(true));
      gridMenu.title = 'Grade · ' + button.title;
    }
  }
}
syncGridMenu();
gridOptions.addEventListener('toggle', () => {
  if (!gridOptions.matches(':popover-open')) return;
  const rect = gridMenu.getBoundingClientRect();
  gridOptions.style.left = Math.max(4, Math.min(innerWidth - gridOptions.offsetWidth - 4, rect.left)) + 'px';
  gridOptions.style.top = rect.bottom + 6 + 'px';
});
gridOptions.onclick = event => {
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  pattern.value = button.dataset.mode;
  syncGridMenu();
  drawGrid();
  storeGrid();
  gridOptions.hidePopover();
};
const dockToggle = document.getElementById('dock-toggle');
function showDock(visible) {
  document.body.classList.toggle('dock-hidden', !visible);
  dockToggle.setAttribute('aria-expanded', visible);
  dockToggle.title = visible ? 'Ocultar barra inferior' : 'Mostrar barra inferior';
  dockToggle.setAttribute('aria-label', dockToggle.title);
}
try { showDock(localStorage.getItem('palm-dock') !== 'hidden'); } catch { showDock(true); }
dockToggle.onclick = () => {
  showDock(document.body.classList.contains('dock-hidden'));
  try { localStorage.setItem('palm-dock', dockToggle.ariaExpanded === 'true' ? 'visible' : 'hidden'); } catch {}
};
gridField.onchange = () => { gridField.value = gridSize; storeGrid(); };
function displayName() {
  nameField.value = treeName;
  document.title = treeName === 'Palm Tree' ? treeName : treeName + ' · Palm Tree';
}
nameField.oninput = () => {
  treeName = nameField.value.replace(/[<>:"/\\|?*]/g, '-').trim() || 'Palm Tree';
};
nameField.onblur = displayName;
nameField.onkeydown = e => { if (e.key === 'Enter') nameField.blur(); };
zoomLabel.onclick = () => zoomBy(1 / viewScale);
const zenButton = document.getElementById('zen');
function toggleZen() {
  const oldHeight = canvasWrap.clientHeight;
  const active = document.body.classList.toggle('zen');
  zenButton.title = active ? 'Sair do Zen (Esc)' : 'Modo Zen (Z)';
  zenButton.setAttribute('aria-label', zenButton.title);
  viewY += (canvasWrap.clientHeight - oldHeight) / 2;
  applyTransform();
}
zenButton.onclick = toggleZen;

const finder = document.getElementById('finder');
const query = document.getElementById('query');
const matches = document.getElementById('matches');
function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function searchNodes() {
  matches.replaceChildren();
  const term = normalizeSearch(query.value.trim());
  for (const n of Object.values(nodes)) {
    if (!visibleNode(n)) continue;
    if (n.type === 'junction') continue;
    const label = [n.title, n.text].filter(Boolean).join(' · ') || 'Sem título';
    if (!normalizeSearch(label).includes(term)) continue;
    const item = document.createElement('button');
    item.textContent = label;
    item.onclick = () => {
      finder.close();
      clearSelection();
      selectNode(n.id);
      const el = document.getElementById(n.id);
      viewScale = Math.max(1, viewScale);
      viewX = canvasWrap.clientWidth / 2 - (n.x + itemRect(n).w / 2) * viewScale;
      viewY = canvasWrap.clientHeight / 2 - (n.y + itemRect(n).h / 2) * viewScale;
      applyTransform();
    };
    matches.append(item);
  }
  if (!matches.childElementCount) matches.textContent = 'Nenhum nó encontrado';
}
query.oninput = searchNodes;
query.onkeydown = e => {
  if (e.key === 'Enter') { e.preventDefault(); matches.firstElementChild?.click(); }
};
document.getElementById('find-node').onclick = () => {
  query.value = '';
  searchNodes();
  finder.showModal();
  query.focus();
};

init();
savedState = _snapshotNow();

// ═══════════════════════════════════════════════
//  CUSTOM COLOR PICKER
// ═══════════════════════════════════════════════
(function() {
  const PRESETS = [
    '#e05a5a','#e67e22','#f1c40f','#4caf7d','#5b9cf6','#8e44ad',
    '#ffffff','#c8c8d8','#8888a0','#555568','#282832','#1c1c22',
    '#d4d4e0','#3a3a50','#2e2e3a','#4caf7d','#2980b9','#c0392b',
  ];
  const MAX_RECENTS = 12;

  const popup        = document.getElementById('cp-popup');
  const canvas       = document.getElementById('cp-canvas');
  const ctx          = canvas.getContext('2d');
  const thumb        = document.getElementById('cp-thumb');
  const hueWrap      = document.getElementById('cp-hue-wrap');
  const hueThumb     = document.getElementById('cp-hue-thumb');
  const preview      = document.getElementById('cp-preview');
  const hexInput     = document.getElementById('cp-hex-input');
  const presetsEl    = document.getElementById('cp-presets');
  const recentsEl    = document.getElementById('cp-recents');
  const recentsSec   = document.getElementById('cp-recents-section');

  const W = 200, H = 150;
  canvas.width = W; canvas.height = H;

  let currentTarget = null;
  let hue = 200, sat = 0.5, val = 0.9;
  let draggingGrad = false, draggingHue = false;
  let recentColors = [];

  // Build presets
  PRESETS.forEach(c => {
    const d = document.createElement('div');
    d.className = 'cp-preset';
    d.style.background = c;
    d.title = c;
    d.addEventListener('mousedown', ev => { ev.stopPropagation(); setHex(c); applyColor(); addRecent(c); });
    presetsEl.appendChild(d);
  });

  function renderRecents() {
    recentsEl.innerHTML = '';
    if (recentColors.length === 0) { recentsSec.style.display = 'none'; return; }
    recentsSec.style.display = 'block';
    recentColors.forEach(c => {
      const d = document.createElement('div');
      d.className = 'cp-recent';
      d.style.background = c;
      d.title = c;
      d.addEventListener('mousedown', ev => { ev.stopPropagation(); setHex(c); applyColor(); });
      recentsEl.appendChild(d);
    });
  }

  function addRecent(color) {
    color = color.toUpperCase();
    recentColors = recentColors.filter(c => c !== color);
    recentColors.unshift(color);
    if (recentColors.length > MAX_RECENTS) recentColors = recentColors.slice(0, MAX_RECENTS);
    renderRecents();
  }

  function drawGradient() {
    const hueColor = `hsl(${hue},100%,50%)`;
    const gH = ctx.createLinearGradient(0, 0, W, 0);
    gH.addColorStop(0, '#fff');
    gH.addColorStop(1, hueColor);
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, W, H);
    const gV = ctx.createLinearGradient(0, 0, 0, H);
    gV.addColorStop(0, 'transparent');
    gV.addColorStop(1, '#000');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, W, H);
    thumb.style.left = (sat * W) + 'px';
    thumb.style.top  = ((1 - val) * H) + 'px';
    thumb.style.background = hsvToHex(hue, sat, val);
  }

  function drawHueThumb() {
    hueThumb.style.left = ((hue / 360) * 200) + 'px';
  }

  function hsvToHex(h, s, v) {
    let r, g, b;
    const i = Math.floor(h / 60) % 6;
    const f = h / 60 - Math.floor(h / 60);
    const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    [r,g,b] = [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i];
    return '#' + [r,g,b].map(x => Math.round(x*255).toString(16).padStart(2,'0')).join('');
  }

  function hexToHsv(hex) {
    hex = hex.replace('#','');
    if (hex.length === 3) hex = hex.split('').map(c=>c+c).join('');
    if (hex.length !== 6) return null;
    const r = parseInt(hex.slice(0,2),16)/255;
    const g = parseInt(hex.slice(2,4),16)/255;
    const b = parseInt(hex.slice(4,6),16)/255;
    const max = Math.max(r,g,b), min = Math.min(r,g,b), d = max - min;
    let h = 0, s = max === 0 ? 0 : d/max, v = max;
    if (d !== 0) {
      if (max === r) h = ((g-b)/d + (g<b?6:0)) * 60;
      else if (max === g) h = ((b-r)/d + 2) * 60;
      else h = ((r-g)/d + 4) * 60;
    }
    return { h, s, v };
  }

  function setHex(hex) {
    const hsv = hexToHsv(hex);
    if (!hsv) return;
    hue = hsv.h; sat = hsv.s; val = hsv.v;
    drawGradient();
    drawHueThumb();
    const full = hsvToHex(hue, sat, val).toUpperCase();
    hexInput.value = full;
    preview.style.background = full;
  }

  function applyColor() {
    const color = hsvToHex(hue, sat, val).toUpperCase();
    hexInput.value = color;
    preview.style.background = color;
    if (currentTarget) {
      currentTarget.style.background = color;
      currentTarget.dataset.value = color;
      currentTarget.dispatchEvent(new CustomEvent('cp-change', { detail: color, bubbles: true }));
    }
  }

  function closePicker() {
    if (!popup.classList.contains('cp-visible')) return;
    // Save current color to recents on close
    if (currentTarget) {
      const finalColor = hsvToHex(hue, sat, val).toUpperCase();
      addRecent(finalColor);
    }
    popup.classList.remove('cp-visible');
    currentTarget = null;
  }

  // Gradient interaction
  canvas.addEventListener('mousedown', e => { draggingGrad = true; updateGrad(e); });
  document.addEventListener('mousemove', e => {
    if (draggingGrad) updateGrad(e);
    if (draggingHue) updateHue(e);
  });
  document.addEventListener('mouseup', () => { draggingGrad = false; draggingHue = false; });

  function updateGrad(e) {
    const r = canvas.getBoundingClientRect();
    sat = Math.max(0, Math.min(1, (e.clientX - r.left) / W));
    val = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / H));
    drawGradient();
    applyColor();
  }

  hueWrap.addEventListener('mousedown', e => { draggingHue = true; updateHue(e); });
  function updateHue(e) {
    const r = hueWrap.getBoundingClientRect();
    hue = Math.max(0, Math.min(360, ((e.clientX - r.left) / 200) * 360));
    drawGradient();
    drawHueThumb();
    applyColor();
  }

  // Hex input
  hexInput.addEventListener('input', function() {
    let v = this.value.replace(/[^0-9a-fA-F#]/g,'');
    if (!v.startsWith('#')) v = '#' + v;
    this.value = v.toUpperCase();
    if (v.length === 7) { setHex(v); applyColor(); }
  });
  hexInput.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { closePicker(); }
    if (e.key === 'Escape') { closePicker(); }
  });

  // Eyedropper
  const eyedropperBtn = document.getElementById('cp-eyedropper');
  if (!window.EyeDropper) {
    eyedropperBtn.title = 'Conta-gotas não suportado neste navegador';
    eyedropperBtn.style.opacity = '0.35';
    eyedropperBtn.style.cursor = 'not-allowed';
  } else {
    eyedropperBtn.addEventListener('click', async e => {
      e.stopPropagation();
      const dropper = new EyeDropper();
      eyedropperBtn.classList.add('cp-eyedropper-active');
      // Hide popup while sampling so it doesn't interfere
      popup.style.opacity = '0';
      popup.style.pointerEvents = 'none';
      try {
        const result = await dropper.open();
        const hex = result.sRGBHex.toUpperCase();
        setHex(hex);
        applyColor();
        addRecent(hex);
      } catch (_) {
        // User cancelled — no action needed
      } finally {
        eyedropperBtn.classList.remove('cp-eyedropper-active');
        popup.style.opacity = '';
        popup.style.pointerEvents = '';
      }
    });
  }

  // Open picker on swatch click
  function openPicker(swatchEl) {
    currentTarget = swatchEl;
    const color = swatchEl.dataset.value || '#ffffff';
    setHex(color);
    renderRecents();
    popup.classList.add('cp-visible');
    positionPopup(swatchEl);
  }

  function positionPopup(el) {
    const r = el.getBoundingClientRect();
    const pw = 228, ph = popup.offsetHeight || 360;
    let x = r.left, y = r.bottom + 6;
    if (x + pw > window.innerWidth  - 8) x = window.innerWidth  - pw - 8;
    if (y + ph > window.innerHeight - 8) y = r.top - ph - 6;
    if (x < 8) x = 8;
    if (y < 8) y = 8;
    popup.style.left = x + 'px';
    popup.style.top  = y + 'px';
  }

  // Attach click to all swatches
  function attachSwatches() {
    document.querySelectorAll('.cp-swatch').forEach(el => {
      el.addEventListener('click', e => { e.stopPropagation(); openPicker(el); });
    });
  }
  attachSwatches();

  // Close when clicking outside (mousedown so it fires before any other handler)
  document.addEventListener('mousedown', e => {
    if (!popup.classList.contains('cp-visible')) return;
    if (popup.contains(e.target)) return;
    if (e.target.classList.contains('cp-swatch')) return;
    closePicker();
  }, true);

  // Also close on Escape globally
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && popup.classList.contains('cp-visible')) closePicker();
  });

  // Helper for JS-side swatch update
  window.cpSetSwatch = function(id, color) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.background = color;
    el.dataset.value = color;
  };

  // Initial draw
  drawGradient();
  drawHueThumb();
})();


// One recovery slot per browser origin. Keep the JSON export baseline separate.
const draftIndicator = document.getElementById('draft-status');
let draftDB, draftState, draftView, draftName, draftTimer, draftDeadline;
let revision = 0, writing = false, queued = false;
function draftStatus(message, state = 'pending') {
  draftIndicator.textContent = message;
  draftIndicator.title = message;
  draftIndicator.dataset.state = state;
}
function currentView() {
  return [viewX, viewY, viewScale];
}
function scheduleDraft() {
  if (!draftDB) return;
  if (draftIndicator.dataset.state !== "error") draftStatus("Verificando alterações…");
  clearTimeout(draftTimer);
  draftTimer = setTimeout(writeDraft, 450);
  draftDeadline ??= setTimeout(writeDraft, 3000);
}

function writeDraft() {
  clearTimeout(draftTimer);
  clearTimeout(draftDeadline);
  draftDeadline = null;
  if (!draftDB) return;
  if (writing) { queued = true; return; }
  const data = _snapshotNow();
  const view = currentView();
  if (draftState === data && treeName === draftName &&
      view.every((v, i) => v === draftView[i])) {
    draftStatus(revision ? "Salvo neste navegador" : "Salvamento automático ativo", "ok");
    return;
  }
  const entry = { data, view, name: treeName, revision: revision + 1 };
  writing = true;
  draftStatus('Salvando…');
  function failed() {
    writing = false;
    draftStatus('Falha ao salvar · Baixe o JSON', 'error');
  }
  try {
    // Compare and write in one transaction so stale tabs cannot overwrite edits.
    const tx = draftDB.transaction('session', 'readwrite');
    const store = tx.objectStore('session');
    const read = store.get('revision');
    tx.onabort = failed;
    read.onsuccess = () => {
      if ((read.result ?? 0) !== revision) {
        tx.onabort = null;
        tx.abort();
        draftDB.close();
        draftDB = null;
        writing = false;
        draftStatus('Outra aba salvou · Baixe o JSON', 'error');
        return;
      }
      store.put(entry, 'latest');
      store.put(entry.revision, 'revision');
    };
    tx.oncomplete = () => {
      revision = entry.revision;
      draftState = data;
      draftView = view;
      draftName = entry.name;
      writing = false;
      if (draftDeadline == null) draftStatus("Salvo neste navegador", "ok");
      if (queued) { queued = false; writeDraft(); }
    };
  } catch { failed(); }
}

async function restoreDraft() {
  const initial = savedState;
  let db;
  try {
    const entry = await new Promise((resolve, reject) => {
      const open = indexedDB.open('palm-tree', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('session');
      open.onerror = open.onblocked = reject;
      open.onsuccess = () => {
        db = open.result;
        const read = db.transaction('session').objectStore('session').get('latest');
        read.onerror = reject;
        read.onsuccess = () => resolve(read.result);
      };
    });
    if (entry) {
      const tree = validateTree(JSON.parse(entry.data));
      if (_snapshotNow() !== initial || savedState !== initial) {
        throw new Error('Editor já alterado');
      }
      try {
        clearSelection();
        loadState(tree);
        [viewX, viewY, viewScale] = entry.view;
        applyTransform();
      } catch (error) {
        loadState(JSON.parse(initial));
        fitView();
        throw error;
      }
      revision = entry.revision;
      treeName = entry.name;
      displayName();
      draftState = _snapshotNow();
      draftStatus('Tree recuperada', 'ok');
    } else {
      draftState = initial;
      draftStatus('Salvamento automático ativo', 'ok');
    }
    draftName = treeName;
    draftView = currentView();
    draftDB = db;
    if (!entry && _snapshotNow() !== initial) writeDraft();
  } catch {
    db?.close();
    draftStatus('Recuperação indisponível · Baixe o JSON', 'error');
  }
}

for (const event of ['input', 'change', 'click', 'pointerup', 'keyup', 'wheel', 'paste', 'drop']) {
  document.addEventListener(event, scheduleDraft, {capture: true, passive: true});
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) writeDraft();
});
window.addEventListener('pagehide', writeDraft);
restoreDraft();

// v0.5 — conexões e ramificações
const linkDialog = document.getElementById('link-editor');
const caption = linkDialog.querySelector('input');
const linkTools = linkDialog.querySelector('.link-tools');
const lineIcon = 'M3 12h18';
const leftIcon = 'M9 6l-6 6 6 6';
const rightIcon = 'M15 6l6 6-6 6';
const linkOptions = [
  ['direction', '', 'Sem setas', lineIcon],
  ['direction', 'start', 'Seta para a origem', lineIcon + leftIcon],
  ['direction', 'end', 'Seta para o destino', lineIcon + rightIcon],
  ['direction', 'both', 'Setas nos dois sentidos', lineIcon + leftIcon + rightIcon],
  ['route', '', 'Linha curva', 'M3 19C3 4 21 20 21 5'],
  ['route', 'line', 'Linha reta', 'M4 20L20 4'],
  ['dashed', true, 'Alternar linha tracejada', 'M2 12h4m4 0h4m4 0h4']
];
function previewLink() {
  linkPreview.label = caption.value.trim();
  linkTools.querySelectorAll('button').forEach((button,i) => {
    const [key,value] = linkOptions[i];
    button.setAttribute('aria-pressed', (linkPreview[key] || '') === value);
  });
  renderWires();
}
linkOptions.forEach(([key,value,title,d], i) => {
  if (i && key !== linkOptions[i-1][0]) linkTools.append(document.createElement('span'));
  const button = document.createElement('button');
  button.title = title;
  button.setAttribute('aria-label', title);
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  button.onclick = () => {
    linkPreview[key] = key === 'dashed' ? !linkPreview[key] : value;
    previewLink();
  };
  linkTools.append(button);
});
caption.oninput = previewLink;
linkDialog.onkeydown = e => {
  e.stopPropagation();
  if (e.isComposing) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelLink();
  } else if (e.key === 'Enter' && e.target === caption) {
    e.preventDefault();
    linkDialog.hidePopover();
  }
};
function cancelLink() {
  linkPreview = null;
  linkDialog.hidePopover();
}
document.getElementById('link-cancel').onclick = cancelLink;
document.getElementById('link-apply').onclick = () => linkDialog.hidePopover();
linkDialog.addEventListener('beforetoggle', e => {
  if (e.newState !== 'closed') return;
  const wire = wires.find(w => w.id === linkPreview?.id);
  if (wire && ['label','direction','route','dashed'].some(k => (wire[k] || '') !== (linkPreview[k] || ''))) {
    saveUndo();
    Object.assign(wire, linkPreview);
    scheduleDraft();
  }
  linkPreview = null;
  renderWires();
});

function editLink(w, x = ctxMenuPos.x, y = ctxMenuPos.y) {
  hideCtxMenu();
  if (!w) return;
  linkPreview = {...w};
  caption.value = w.label || '';
  previewLink();
  linkDialog.showPopover();
  const {offsetWidth:width, offsetHeight:height} = linkDialog;
  const top = y + height + 20 <= innerHeight ? y + 12 : y - height - 12;
  linkDialog.style.left = Math.max(8, Math.min(x - width/2, innerWidth - width - 8)) + 'px';
  linkDialog.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) + 'px';
  caption.focus({preventScroll:true});
  caption.select();
}
window.addEventListener('resize', () => {
  if (linkDialog.matches(':popover-open')) linkDialog.hidePopover();
});

// Use the same path geometry for SVG and PNG, including curved links.
function decorateLink(w, path, ctx) {
  if (!w.direction && !w.label) return;
  const length = path.getTotalLength();
  if (!length) return;
  const point = d => path.getPointAtLength(d);
  function svg(tag, attrs) {
    const el = document.createElementNS(path.namespaceURI, tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    el.style.pointerEvents = 'none';
    wiresGroup.appendChild(el);
    return el;
  }
  function arrow(end, near) {
    const p = point(end), q = point(near);
    const angle = Math.atan2(p.y-q.y,p.x-q.x);
    const d = 'M0 0 L-11 -5 L-11 5 Z';
    if (ctx) {
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#c8c8d8';
      ctx.fill(new Path2D(d));
      ctx.restore();
    } else svg('path',{d,fill:'var(--wire)',transform:'translate('+p.x+' '+p.y+') rotate('+angle*180/Math.PI+')'});
  }
  const step = Math.min(8,length/2);
  if (['both','start'].includes(w.direction)) arrow(0,step);
  if (['both','end'].includes(w.direction)) arrow(length,length-step);
  if (!w.label) return;
  const {x,y} = point(length/2);
  if (ctx) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#1c1c22';
    ctx.lineWidth = 6;
    ctx.strokeText(w.label,x,y);
    ctx.fillStyle = '#d4d4e0';
    ctx.fillText(w.label,x,y);
  } else {
    svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',
      'font-size':13,'font-family':'sans-serif','font-weight':'bold',
      fill:'var(--text)',stroke:'var(--bg)','stroke-width':6,'paint-order':'stroke'}).textContent = w.label;
  }
}

function positionMenu(x,y) {
  document.getElementById('ctx-child').style.display =
    ctxMenuWireId === null && selectedNodeIds.size === 1 ? 'flex' : 'none';
  document.getElementById('ctx-link').style.display = ctxMenuWireId !== null ? 'flex' : 'none';
  ctxMenu.classList.add('visible');
  ctxMenu.style.left = Math.max(0,Math.min(x,innerWidth-ctxMenu.offsetWidth-6))+'px';
  ctxMenu.style.top = Math.max(0,Math.min(y,innerHeight-ctxMenu.offsetHeight-6))+'px';
}
document.getElementById('ctx-link').onclick = () => editLink(wires.find(w => w.id === ctxMenuWireId));
document.getElementById('ctx-child').onclick = addBranch;

function addBranch() {
  hideCtxMenu();
  const parent = nodes[[...selectedNodeIds][0]];
  if (!parent) return;
  const boxes = allItems().filter(visibleNode).map(itemRect);
  const x = snap(parent.x + itemRect(parent).w + 160);
  let y = snap(parent.y);
  for (const box of boxes.sort((a,b) => a.y-b.y)) {
    if (x < box.x+box.w+24 && x+164 > box.x && y < box.y+box.h+24 && y+104 > box.y)
      y = snap(box.y+box.h+32+gridSize/2);
  }
  saveUndo();
  const id = createNode(x,y,null,'',parent.color,parent.border,parent.bar,parent.showTitle,true);
  wires.push({id:wireIdCounter++,from:parent.id,fromSide:'right',to:id,toSide:'left',direction:'end'});
  clearSelection();
  selectNode(id);
  renderWires();
  viewX = Math.min(viewX,canvasWrap.clientWidth-40-(x+140)*viewScale);
  viewY = Math.min(viewY,canvasWrap.clientHeight-90-(y+80)*viewScale);
  applyTransform();
  scheduleDraft();
}
