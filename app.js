
// ═══════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════
let nodes = {};
let wires = [];
let nodeIdCounter = 1;
let wireIdCounter = 1;
let selectedNodeIds = new Set();
let selectedWireIds = new Set();

let pageBook = {pages:[], shows:[]};
let viewX = 0, viewY = 0, viewScale = 1;
let isPanning = false, panButtonMask = 0, panStartX = 0, panStartY = 0;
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

let editorHistory = new PalmCore.EditorHistory();
const defaultText = Object.freeze({
  fontFamily: "'Poppins', sans-serif", fontSize: 12, fontColor: '#d4d4e0'
});
// Creation preferences are deliberately separate from rendering fallbacks:
// old Trees with missing style fields must keep their original appearance.
const creationPrefs=(()=>{
  const key='palm.creation.v1';
  const fonts=Object.fromEntries(Array.from(document.querySelectorAll('#font-picker-dropdown [data-font]'),o=>[o.dataset.font,o.textContent.trim()]));
  const factory={
    ...defaultText,textSize:20,shapeSize:14,cardSize:18,noteSize:17,
    node:'#282832',border:'#3a3a50',bar:'#4caf7d',header:'#2f2f3d',title:false,
    shape:'#243f38',edge:'#67cea0',edgeWidth:2,card:'#252530',cardBorder:'#4caf7d',
    note:'#ffdf89',noteText:'#392e22',icon:'#81dfb4',
    wire:'#c8c8d8',width:1.5,route:'',direction:'auto',dashed:false
  };
  const choices={fontFamily:fonts,route:{'':'Curva',line:'Reta',orthogonal:'Ortogonal',smart:'Desvio ortogonal',smartCurve:'Desvio em curva'},
    direction:{auto:'Automático','':'Sem seta',end:'Destino',start:'Origem',both:'Ambos'},
    width:[1,1.5,2,3,4,6,8,12,16],edgeWidth:[1,2,3,4,6,8]};
  const prefs={...factory};
  function valid(k,v){
    const options=choices[k];
    if(options)return Array.isArray(options)?options.includes(v):typeof v==='string'&&Object.hasOwn(options,v);
    if(typeof factory[k]==='number')return Number.isInteger(v)&&v>=8&&v<=512;
    if(typeof factory[k]==='boolean')return typeof v==='boolean';
    return typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved)for(const k of Object.keys(factory))if(valid(k,saved[k]))prefs[k]=saved[k];
  }catch{}
  function save(){localStorage.setItem(key,JSON.stringify(prefs))}
  function line(free=false){
    const style={};
    for(const k of ['width','dashed','direction','route'])if(prefs[k]!==factory[k]&&(!free||k!=='route'))style[k]=prefs[k];
    if(prefs.wire!==factory.wire)style.color=prefs.wire;
    return style;
  }
  function figure(kind){
    const {fontFamily,fontColor}=prefs;
    if(iconKinds.has(kind))return {color:prefs.icon};
    if(kind==='text')return {fontFamily,fontColor,fontSize:prefs.textSize};
    if(kind==='sticky')return {fontFamily,fontColor:prefs.noteText,color:prefs.note,fontSize:prefs.noteSize};
    if(kind==='card')return {fontFamily,fontColor,color:prefs.card,border:prefs.cardBorder,fontSize:prefs.cardSize};
    return {fontFamily,color:prefs.shape,border:prefs.edge,
      ...(prefs.edgeWidth!==2?{edgeWidth:prefs.edgeWidth}:{}),
      ...(staged(kind)?{}:{fontColor,fontSize:prefs.shapeSize})};
  }
  return {factory,prefs,choices,save,line,figure};
})();
let {fontFamily, fontSize, fontColor} = defaultText;
let fontBold = false;

let ctxMenuPos = { x: 0, y: 0 };
let ctxMenuWireId = null; // wire id when right-clicking a wire

// ─── CLIPBOARD ───
let clipboard = null; // { nodes: [...], wires: [...], strokes: [...] }

// ─── RESIZE STATE ───
let isResizing = false;
let resizeNodeId = null;
let resizeAutoHeight=false;
let _nodeResizeMoved = false;
let resizeCorner = null; // 'nw' | 'ne' | 'sw' | 'se'
let resizeStartX = 0, resizeStartY = 0;
let resizeOrigX = 0, resizeOrigY = 0;
let resizeOrigFontSize;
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
let zoomText;
const zoomLabel = document.getElementById('zoom-label');
const drawCanvas = document.getElementById('draw-canvas');
const drawCtx = drawCanvas.getContext('2d');

// ═══════════════════════════════════════════════
//  GRID
// ═══════════════════════════════════════════════
let dotRow;
let gridColor=null, gridPreview=null;
const defaultGridColor=()=>pattern.value==='dots'?'#9093ac':'#62657d';
let adaptiveGrid=true, gridOpacity=40, snapDefault=true;
function drawGrid(W=canvasWrap.clientWidth,H=canvasWrap.clientHeight) {
  if(gridCanvas.width!==W)gridCanvas.width=W;
  if(gridCanvas.height!==H)gridCanvas.height=H;
  gridCtx.clearRect(0,0,W,H);
  paintGrid(gridCtx,W,H,gridSize*viewScale,viewX,viewY,gridPreview??gridColor);
}

// Both levels share the world origin, including when panning across zero.
function paintGrid(ctx,W,H,step,x,y,color=gridColor){
  if(pattern.value==='none'||!(step>0)||!Number.isFinite(step)||!W||!H||!gridOpacity)return;
  if(adaptiveGrid){
    while(step<16)step*=2;
    while(step>=32)step/=2;
  }else while(step<6)step*=2;
  const fade=adaptiveGrid?Math.min(1,Math.max(0,(step-16)/4)):1;
  ctx.save();
  const alpha=ctx.globalAlpha*gridOpacity/100;
  for(const [spacing,weight] of [[step,fade],[step*2,1-fade]]){
    if(!weight)continue;
    const ox=((x%spacing)+spacing)%spacing,oy=((y%spacing)+spacing)%spacing;
    ctx.globalAlpha=alpha*weight;
    if(pattern.value==='dots'){
      dotRow??=document.createElement('canvas');
      if(dotRow.width!==W)dotRow.width=W;
      if(dotRow.height!==4)dotRow.height=4;
      const row=dotRow.getContext('2d');
      row.clearRect(0,0,W,4);
      row.fillStyle=color??defaultGridColor();
      for(let i=ox-spacing;i<W+1;i+=spacing)row.fillRect(i-.8,1.2,1.6,1.6);
      for(let j=oy-spacing;j<H+1;j+=spacing)ctx.drawImage(dotRow,0,j-2);
    }else{
      ctx.fillStyle=color??defaultGridColor();
      for(const vertical of pattern.value==='squares'?[false,true]:[false]){
        const origin=vertical?x:y,limit=vertical?W:H;
        for(let k=Math.ceil(-origin/spacing);k*spacing+origin<limit;k++){
          ctx.globalAlpha=alpha*weight*(k%4?.57:1);
          const pos=Math.floor(k*spacing+origin);
          if(vertical)ctx.fillRect(pos,0,1,H);
          else ctx.fillRect(0,pos,W,1);
        }
      }
    }
  }
  ctx.restore();
}

// ═══════════════════════════════════════════════
//  TRANSFORM
// ═══════════════════════════════════════════════
// Keep the exact camera state for every input, including successive wheels at
// different anchors. Only the paint can be shared across events in one frame.
let cameraFrame = 0;
const explicitGlass=transformRoot.getElementsByClassName('explicit-glass');
let zoomRestTimer, paintedScale = viewScale;
function queueCameraPaint() {
  if (!cameraFrame) cameraFrame = requestAnimationFrame(applyTransform);
}
function applyTransform() {
  // Defer theme blur, wire glow and explicit glass filters until zoom settles.
  if (paintedScale !== viewScale) {
    paintedScale = viewScale;
    if(bgImages.length)boardPreviews.refresh();
    if (document.documentElement.dataset.theme !== "classic" || explicitGlass.length || zoomRestTimer) {
      if(!zoomRestTimer)transformRoot.classList.add("zooming");
      clearTimeout(zoomRestTimer);
      zoomRestTimer = setTimeout(() => { transformRoot.classList.remove("zooming"); zoomRestTimer=0; }, 220);
    }
  }
  if (cameraFrame) cancelAnimationFrame(cameraFrame);
  cameraFrame = 0;
  const W=canvasWrap.clientWidth,H=canvasWrap.clientHeight;
  drawCustomGuides(true);
  const start=performance.now();
  transformRoot.style.transform = `translate(${viewX}px,${viewY}px) scale(${viewScale})`;
  svgLayer.style.transform = `translate(${viewX}px,${viewY}px) scale(${viewScale})`;
  svgLayer.style.transformOrigin = '0 0';
  window.pageEditor?.transform();
  nodeViewport.sync(W,H);
  wireViewport.sync(W,H);
  // Curve points stay in world coordinates. Only handle radii depend on zoom.
  // Routed segments also have a minimum screen length, so rebuild those.
  if(!vectorMode && selectedWireIds.size===1){
    const wire=wireViews.get(selectedWireIds.values().next().value)?.w;
    if(vectorDrag || !wire || ['orthogonal','smart','smartCurve'].includes(wire.route))drawVectorControls();
    else for(const grip of vectorOverlay.querySelectorAll('circle.vector-grip')){
      const radius=String((grip.classList.contains('anchor')?5:4)/viewScale);
      if(grip.getAttribute('r')!==radius)grip.setAttribute('r',radius);
    }
  }
  const percent = Math.round(viewScale * 100) + '%';
  if (!zoomText?.isConnected) {
    zoomText = [...zoomLabel.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.data.includes('%'))
      || zoomLabel.appendChild(document.createTextNode(''));
  }
  if (zoomText.data !== percent) zoomText.data = percent;
  drawGrid(W,H);
  // Only skip empty ink on camera moves. Edits still clear the last stroke.
  if(pencilDrawings.length || pencilIsDrawing || eraserCursorPos ||
      drawCanvas.width!==W || drawCanvas.height!==H)redrawAllStrokes(W,H);
  editorStats.render=performance.now()-start;
}

function screenToWorld(sx, sy) {
  return PalmCore.unproject(sx, sy, currentView());
}

function snap(v) {
  return PalmCore.snapToGrid(v, gridSize, snapEnabled);
}

// ═══════════════════════════════════════════════
//  NODES
// ═══════════════════════════════════════════════
// A hidden label should not make the next object invisible.
function visibleFontColor() {
  return fontColor === 'transparent' ? defaultText.fontColor : fontColor;
}
function createNode(x, y, title = null, text = '', color = creationPrefs.prefs.node, border = creationPrefs.prefs.border, bar = creationPrefs.prefs.bar, showTitle = creationPrefs.prefs.title, skipUndo = false) {
  if (!skipUndo) saveUndo();
  const id = 'n' + (nodeIdCounter++);
  const sx = snap(x); const sy = snap(y);
  const {fontFamily,fontSize,fontColor,header}=creationPrefs.prefs;
  nodes[id] = { layer:activeLayer, id, x: sx, y: sy, fontFamily,fontSize,fontColor,
    ...(header!==creationPrefs.factory.header?{headerColor:header}:{}), title: title || 'Nó ' + Object.keys(nodes).length, text, color, border, bar, w: 140, h: null, showTitle, type: 'node' };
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
  el.style.width=n.w+'px';
  el.style.height=n.h+'px';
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
  ...creativeShapes,
  funnel:['Funil',stagePath('funnel',3),''],
  pyramid:['Pirâmide',stagePath('pyramid',3),''],
  rect: ['Retângulo', 'M0 0H100V100H0Z', ''],
  ellipse: ['Elipse', 'M0 50A50 50 0 1 0 100 50A50 50 0 1 0 0 50Z', ''],
  diamond: ['Losango', 'M50 0L100 50 50 100 0 50Z', ''],
  triangle: ['Triângulo', 'M50 0L100 100H0Z', ''],
  hexagon: ['Hexágono', 'M25 0H75L100 50 75 100H25L0 50Z', ''],
  text: ['Texto livre', 'M10 20V5H90V20M50 5V95M30 95H70', 'T']
};
const figureButton = document.getElementById('figure-button');
const textButton = document.getElementById('text-button');
textButton.onclick = () => armFigure('text');
const figureMenu = document.getElementById('figure-menu');
let textRange = null;
let placing = null;
function figureSVG(kind) {
  return '<svg aria-hidden="true" viewBox="0 0 ' + (iconKinds.has(kind)?'24 24':'100 100') + '" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="' + figures[kind][1] + '"/></svg>';
}
let fixedShape=null,shapeGhost=null;
function armFigure(kind,size=null) {
  setTool('select');
  placing = kind;
  fixedShape = size;
  if(size||kind==='card'){
    const [w,h]=creativeSize(kind);
    shapeGhost=document.createElement('div');
    shapeGhost.className='figure-preview';
    shapeGhost.hidden=true;
    shapeGhost.innerHTML=figureSVG(kind);
    Object.assign(shapeGhost.style,{width:(size?.w??w)+'px',height:(size?.h??h)+'px'});
    transformRoot.append(shapeGhost);
  }
  const source=kind==='text'?textButton:iconKinds.has(kind)?document.getElementById('open-icons'):
    ['card','sticky'].includes(kind)?document.getElementById('elements-open'):figureButton;
  source.classList.add('active');
  canvasWrap.classList.add('placing');
  figureMenu.hidePopover();
}
for (const [kind, [label, , shortcut]] of Object.entries(figures)) {
  if (staged(kind)||['text','card','sticky'].includes(kind)||iconKinds.has(kind)) continue;
  const option = document.createElement('button');
  option.dataset.figure = kind;
  option.innerHTML = figureSVG(kind) + label + (shortcut ? '<kbd>' + shortcut + '</kbd>' : '');
  option.onclick = () => armFigure(kind);
  figureMenu.append(option);
}
figureMenu.addEventListener('toggle', () => {
  const rect = figureButton.getBoundingClientRect();
  figureMenu.style.left = Math.max(4, Math.min(rect.left, innerWidth - figureMenu.offsetWidth - 4)) + 'px';
  figureMenu.style.top = rect.bottom + 5 + 'px';
});
const measureTextContext = document.createElement('canvas').getContext('2d');
function fitFreeText(el,n) {
  const field = el.querySelector('.node-text');
  if (n.textRuns || n.letterSpacing || n.lineHeight) {
    const old=field.style.cssText;
    Object.assign(field.style,{width:'max-content',maxWidth:'none',flex:'none',height:'auto'});
    n.w=field.offsetWidth+15;
    n.h=field.offsetHeight;
    field.style.cssText=old;
    el.style.width=n.w+'px';
    el.style.minHeight=n.h+'px';
    return;
  }
  const style = getComputedStyle(field);
  measureTextContext.font = style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  const lines = (n.text || '').split('\n');
  const width = lines.reduce((w,line)=>Math.max(w,measureTextContext.measureText(line).width), 0);
  n.w = Math.ceil(width)+15;
  n.h = Math.ceil(lines.length * parseFloat(style.lineHeight));
  el.style.width = n.w+'px';
  el.style.minHeight = n.h+'px';
}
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
// The same normalized axis is used on the board, in thumbnails and in exports.
function gradientAxis({angle}){
  const rad=angle*Math.PI/180,x=Math.cos(rad),y=Math.sin(rad),span=(Math.abs(x)+Math.abs(y))/2;
  return [.5-x*span,.5-y*span,.5+x*span,.5+y*span];
}
function canvasFill(ctx,n,x,y,w,h){
  if(!n.gradient)return n.color||'#30343d';
  const [a,b,c,d]=gradientAxis(n.gradient);
  const fill=ctx.createLinearGradient(x+a*w,y+b*h,x+c*w,y+d*h);
  for(const stop of n.gradient.stops)fill.addColorStop(stop.at/100,stop.color);
  return fill;
}
let gradientSerial=0;
function paintGradient(svg,gradient){
  svg.querySelector('linearGradient')?.remove();
  if(!gradient)return;
  const fill=document.createElementNS(svg.namespaceURI,'linearGradient');
  fill.id='paint-'+(++gradientSerial);
  fill.setAttribute('gradientUnits','userSpaceOnUse');
  gradientAxis(gradient).forEach((v,i)=>fill.setAttribute(['x1','y1','x2','y2'][i],100*v));
  for(const {at,color} of gradient.stops){
    const stop=document.createElementNS(svg.namespaceURI,'stop');
    stop.setAttribute('offset',at+'%');stop.setAttribute('stop-color',color);fill.append(stop);
  }
  svg.append(fill);
  svg.style.fill='url(#'+fill.id+')';
}
// Stroke first so only the outer half is visible and the glyph keeps its fill.
function outlineWidth(value){
  return Number.isFinite(value)?Math.max(0,Math.min(4,value)):0;
}
function setTextOutline(el,value){
  if(!el)return;
  const width=outlineWidth(value);
  el.classList.toggle('has-text-outline',width>0);
  if(width)el.style.setProperty('--letter-stroke',2*width+'px');
  else el.style.removeProperty('--letter-stroke');
}
function paintLetters(ctx,n,scale,...args){
  const width=outlineWidth(n.textOutline);
  if(width){
    ctx.save();
    ctx.strokeStyle='#000';ctx.lineJoin='round';ctx.lineWidth=2*width*scale;
    ctx.setLineDash([]);ctx.shadowColor='transparent';
    ctx.strokeText(...args);
    ctx.restore();
  }
  ctx.fillText(...args);
}
function shadowText(ctx,n,scale){
  if(n.textShadow){ctx.shadowColor='#000b';ctx.shadowBlur=3*scale;ctx.shadowOffsetY=2*scale}
}
function decorateFigure(el, n, field) {
  el.dataset.figure = n.figure;
  field.contentEditable = 'false';
  field.dataset.ph = n.figure === 'text' && !n.autoWidth ? 'Digite aqui…' : '';
  if (n.figure !== 'text') {
    el.insertAdjacentHTML('afterbegin', figureSVG(n.figure));
    const svg = el.firstElementChild;
    svg.style.fill = n.color;
    svg.style.stroke = n.border;
    if(n.shapeLook==="ink")svg.style.strokeLinejoin="round";
    decorateCreative(el,n);
    if(staged(n.figure))mountBands(svg,n);
    glassFigure(svg,n);
    if(n.gradient)paintGradient(svg,n.gradient);
    if(n.edgeWidth)svg.style.strokeWidth=n.edgeWidth;
    if(n.edgeDash)svg.style.strokeDasharray=n.edgeDash;
  }
  if(staged(n.figure)){
    stageControls(el,n);
    el.ondblclick=null;
    return;
  }
  el.ondblclick = e => {
    if (iconKinds.has(n.figure))return;
    if (!e.target.closest('.port,.resize-handle') && !field.isContentEditable) editFigure(el);
  };
  field.onkeydown = e => {
    if (e.key === 'Escape') field.blur();
  };
  field.onblur = e => {
    if (n.figure==='text' && e.relatedTarget?.matches('#font-size,#cp-hex-input')) rememberTextRange(field);
    field.contentEditable = 'false';
    el.classList.remove('typing');
    if (n.autoWidth) fitFreeText(el,n);
  };
  if (n.autoWidth) field.addEventListener('focus',()=>el.classList.add('typing'));
  field.addEventListener('input', updateWires);
}

// Keep the magnetic zone small in screen pixels, even at high zoom.
function shapeSnap(value) {
  if (!snapEnabled) return value;
  const delta = snap(value) - value;
  const radius = Math.min(4 / viewScale, gridSize / 2);
  const weight = Math.max(0, Math.min(1, 2 - 2 * Math.abs(delta) / radius));
  return value + delta * weight;
}

function placementBox(kind,size,point,e){
  const [defaultW,defaultH]=creativeSize(kind);
  const {w,h}=size||{w:defaultW,h:defaultH};
  const x=point.x-(size?w/2:0),y=point.y-(size?h/2:0);
  const [left,top]=kind==='card'
    ?smartMove([],x,y,e,shapeSnap(x),shapeSnap(y),{x:0,y:0,w,h})
    :[shapeSnap(x),shapeSnap(y)];
  return {x:left,y:top,w,h};
}
canvasWrap.addEventListener('mousemove',e=>{
  if(!shapeGhost)return;
  const rect=canvasWrap.getBoundingClientRect();
  const p=screenToWorld(e.clientX-rect.left,e.clientY-rect.top);
  const {x,y}=placementBox(placing,fixedShape,p,e);
  shapeGhost.hidden=false;
  shapeGhost.style.left=x+'px';
  shapeGhost.style.top=y+'px';
});
canvasWrap.addEventListener('mouseleave',()=>{
  if(shapeGhost)shapeGhost.hidden=true;
  if(placing==='card')endPrecisionGesture();
});

canvasWrap.addEventListener('mousedown', event => {
  if (!placing || event.button !== 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  document.activeElement.blur();
  const kind = placing, size = fixedShape;
  shapeGhost?.remove();
  shapeGhost=null;
  const rect = canvasWrap.getBoundingClientRect();
  const point = e => screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  const start = point(event);
  const preview = document.createElement('div');
  preview.className = 'figure-preview';
  preview.innerHTML = figureSVG(kind === 'text' ? 'rect' : kind);
  if(kind==='polygon')preview.querySelector('path').setAttribute('d',polygonPath());
  transformRoot.append(preview);
  const text = kind === 'text';
  const align = text ? snap : shapeSnap;
  const anchor = kind==='card'?placementBox(kind,size,start,event):{x:align(start.x), y:align(start.y)};
  const targets=kind==='card'&&!size?guideTargets([]):null;
  let box, dragging = false, last = event;
  function move(e, proportional = e.shiftKey) {
    last = e;
    if (!dragging && Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY) >= 5) {
      dragging = true;
      preview.hidden = false;
    }
    const end = dragging ? point(e) : start;
    if(size||kind==='card'&&!dragging){
      box=placementBox(kind,size,end,e);
      const {x,y,w,h}=box;
      Object.assign(preview.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      return;
    }
    const minimum = 4 / viewScale;
    const [defaultW,defaultH]=creativeSize(kind);
    let w = dragging ? Math.max(text ? 40 : minimum, Math.abs(align(end.x)-anchor.x)) : defaultW;
    let h = dragging ? Math.max(text ? 36 : minimum, Math.abs(align(end.y)-anchor.y)) : (text ? 36 : defaultH);
    if(targets){
      const corner=guideCorner(end,targets,e,{x:align(end.x),y:align(end.y)});
      w=Math.max(minimum,Math.abs(corner.x-anchor.x));
      h=Math.max(minimum,Math.abs(corner.y-anchor.y));
    }
    if (proportional && !text && dragging) w = h = Math.max(w,h);
    const x = anchor.x - (end.x < start.x ? w : 0);
    const y = anchor.y - (end.y < start.y && (!text || h > 36) ? h : 0);
    box = { x, y, w, h };
    Object.assign(preview.style, {left:x+'px', top:y+'px', width:w+'px', height:h+'px'});
  }
  function cancel() {
    preview.remove();
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', finish);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', modifier);
    window.removeEventListener('keyup', modifier);
    setTool('select');
  }
  function modifier(e) {
    if (e.key === 'Escape') cancel();
    if (e.key === 'Shift' && dragging && !text) move(last,e.shiftKey);
  }
  function finish(e) {
    if (e.button !== 0) return;
    move(e);
    cancel();
    saveUndo();
    clearSelection();
    const id = 'n' + nodeIdCounter++;
    nodes[id] = { layer:activeLayer, ...box, id, type:'node', figure:kind, title:'', text:'', showTitle:false,
      ...shapeLook.palette, bar:'#4caf7d', ...defaultText,
      fontSize: kind === 'text' ? 20 : 14, ...creativeDefaults(kind), ...creationPrefs.figure(kind), ...shapeLook.defaults(kind) };
    if (text) newTexts.add(nodes[id]);
    if (text && !dragging) nodes[id].autoWidth = true;
    renderNode(id);
    selectNode(id);
    if (kind === 'text') editFigure(document.getElementById(id));
    scheduleDraft();
  }
  if(size) move(event);
  else preview.hidden = true;
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', finish);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', modifier);
  window.addEventListener('keyup', modifier);
}, true);

function exportFigure(ctx, n, el, x, y, width, height, scale,vector,region) {
  ctx.save();
  ctx.translate(x, y);
  if (n.figure !== 'text') {
    const path = new Path2D();
    const icon=iconKinds.has(n.figure), units=icon?24:100;
    path.addPath(new Path2D(creativePath(n)), new DOMMatrix().scale(width/units, height/units));
    ctx.fillStyle = canvasFill(ctx,n,0,0,width,height);
    ctx.strokeStyle = n.border;
    ctx.lineWidth = (n.edgeWidth||2) * scale;
    if(n.edgeDash)ctx.setLineDash(n.edgeDash.split(' ').map(v=>+v*scale));
    if(n.shapeLook==="ink")ctx.lineJoin="round";
    if(icon){
      ctx.strokeStyle=n.color;ctx.lineWidth=(n.iconWeight||2)*scale;
      ctx.lineJoin=ctx.lineCap='round';
    }
    const bands=staged(n.figure)&&n.stageColors?.some(Boolean);
    if(bands)paintBands(ctx,n,0,0,width,height,vector,region);
    if(vector&&n.figure!=='sticky'){
      ctx.save();
      ctx.scale(width/units,height/units);
      vector.path(ctx,creativePath(n),region,{fill:icon||bands?'none':n.gradient?vector.gradient(n.gradient):ctx.fillStyle,
        'fill-opacity':n.shapeLook==='glass' ? .53 : 1,
        'stroke-width':ctx.lineWidth,'vector-effect':'non-scaling-stroke',
        'stroke-linecap':ctx.lineCap,'stroke-linejoin':ctx.lineJoin});
      ctx.restore();
    }else{
      if(!icon&&!bands){
        if(n.figure==='sticky' && n.shadow!==false){
          ctx.shadowColor='#0006';ctx.shadowBlur=9*scale;ctx.shadowOffsetY=5*scale;
        }
        ctx.save();
        if(n.shapeLook==='glass')ctx.globalAlpha*=.53;
        ctx.fill(path);ctx.restore();ctx.shadowColor='transparent';
      }
      ctx.stroke(path);
    }
    ctx.setLineDash([]);
    exportCreative(ctx,n,el.querySelector('.face-photo'),width,height);
  }
  const field = el.querySelector('.node-text');
  const style = getComputedStyle(field);
  const size = parseFloat(style.fontSize);
  ctx.scale(scale, scale);
  shadowText(ctx,n,scale);
  if(staged(n.figure)){
    ctx.font=style.fontStyle+' '+style.fontWeight+' '+size+'px '+style.fontFamily;
    ctx.fillStyle=style.color;
    ctx.textBaseline='middle';ctx.textAlign='center';
    const labels=n.text.split('\n');
    labels.forEach((text,i)=>paintLetters(ctx,n,1,text,width/(2*scale),height*(i+.5)/(scale*labels.length),
      width/scale*stageWidth(n.figure,i,labels.length)/100));
    ctx.restore();return;
  }
  if (exportRich(ctx,el,n,'text',0,0,1)) { ctx.restore(); return; }
  ctx.font = style.fontStyle+' '+style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
  ctx.fillStyle = style.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = horizontalAlignment(n);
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
  const inset=n.figure==='text'?6:(width/scale-field.clientWidth)/2;
  const cx = ctx.textAlign==='left' ? inset : ctx.textAlign==='right' ? width/scale-inset : width/scale/2;
  const textHeight=lines.length*lineHeight;
  let cy = height / scale * (n.figure === 'triangle' ? .65 : .5);
  if (verticalAlignment(n)==='top') cy=textHeight/2;
  if (verticalAlignment(n)==='bottom') cy=height/scale-textHeight/2;
  lines.forEach((line, i) => paintLetters(ctx,n,1,line, cx, cy + (i - (lines.length-1)/2) * lineHeight));
  ctx.restore();
}

transformRoot.addEventListener('pointerover',event=>{
  if(!nodeViewport.dense())return;
  const el=event.target.closest('.node');
  if(el?.virtualControls&&!el.contains(event.relatedTarget))syncNodeControls(el,true);
});
// Reuse measured markup for distant plain cards during bulk loads.
// Preserve real text for geometry. Bind editors only when the card comes into view.
function loadPlainCard(n,templates){
  if(hasBranch(n)||n.type!=='node'||n.figure||n.tasks||n.sheet||n.chart||n.portal||n.cellLink||
     n.textRuns||n.titleRuns||n.angle||n.factor||n.group||n.frame||
     (n.x*viewScale+viewX<gridCanvas.width+300 && n.y*viewScale+viewY<gridCanvas.height+300))return false;
  const {id,x,y,text,title,...style}=n;
  const key=JSON.stringify(style);
  let template=templates.get(key);
  if(!template){
    if(templates.size>=64)return false;
    renderNode(id);
    template=document.getElementById(id).cloneNode(true);
    template.querySelectorAll(':scope > .port,:scope > .resize-handle').forEach(el=>el.remove());
    templates.set(key,template);
    return true;
  }
  const el=template.cloneNode(true);
  el.id=id;
  el.style.left=x+'px';el.style.top=y+'px';
  const heading=el.querySelector('.node-title');
  if(heading)heading.textContent=title||'';
  el.querySelector('.node-text').textContent=text||'';
  el.virtualControls=true;
  el.pendingEditor=true;
  transformRoot.appendChild(el);
  nodeViewport.track(n,el);
  return true;
}
function renderNode(id,tableBatch) {
  const n = nodes[id];
  let el = nodeViewport.mount(id,true);
  if (!el) {
    el = document.createElement('div');
    el.className = 'node';
    el.id = id;
    transformRoot.appendChild(el);
    styleLayer(n,el);
    bindNodeEvents(el, id);
  }

  if(el.pendingEditor){
    el.pendingEditor=false;
    styleLayer(n,el);
    bindNodeEvents(el,id);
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

  el.virtualControls = !n.figure && !n.sheet && !n.chart && !n.tasks && !n.portal;
  const deferControls = el.virtualControls && !selectedNodeIds.has(id) &&
    (nodeViewport.dense() || el.classList.contains('offscreen') || (!el.controlsInitialized && transformRoot.childElementCount>=128 &&
      !n.angle && !n.factor && (n.x*viewScale+viewX>gridCanvas.width+180 ||
      n.y*viewScale+viewY>gridCanvas.height+180)));
  el.innerHTML = `
    ${n.showTitle !== false ? `
    <div class="node-header" style="background:${n.headerColor || 'var(--node-header)'}">
      <div class="node-green-bar" style="background:${n.bar}"></div>
      <div class="node-title" contenteditable="true" spellcheck="false"
      ></div>
    </div>` : `<div class="node-green-bar" style="background:${n.bar};position:relative;height:3px"></div>`}
    <div class="node-body">
      <div class="node-text" contenteditable="true" spellcheck="false" data-ph="Texto..."
      ></div>
    </div>
    ${deferControls ? '' : nodeControlsHTML(id)}
  `;

  el.classList.toggle('selected', selectedNodeIds.has(id));

  if(n.chart)TreeCharts.mount(el,n,tableBatch);
  if (Sheets.valid(n.sheet)) Sheets.mount(el,n,tableBatch);
  if (n.portal) mountPortal(el,n);
  // Bind title/text edit
  setTextOutline(el,n.textOutline);
  el.classList.toggle('text-shadow',!!n.textShadow);
  const titleEl = el.querySelector('.node-title');
  const textEl = el.querySelector('.node-text');
  bindRich(textEl,n,'text');
  if (n.figure==='text' && n.autoWidth) fitFreeText(el,n);
  if (canAlign(n)) alignNodeBody(el,n);
  if (n.figure) decorateFigure(el, n, textEl);
  if(n.cellLink)Sheets.displayLink(el,n,tableBatch);
  for (const field of [titleEl, textEl].filter(Boolean)) {
    let editing = false;
    field.addEventListener('focus', () => {
      editing = false;
      if (!selectedNodeIds.has(id)) { clearSelection(); selectNode(id); }
    });
    field.addEventListener('input', (event) => {
      if (!editing || field.afterStyle) saveUndo();
      field.afterStyle=false;
      editing = true;
      updateRich(field,n,event);
      scheduleDraft();
    });
  }
  if (titleEl) {
    bindRich(titleEl,n,'title');
    titleEl.addEventListener('mousedown', e => e.stopPropagation());
  }
  textEl.addEventListener('input', () => {

    if (n.figure==='text' && n.autoWidth) { fitFreeText(el,n); updateWires(); }
  });
  textEl.addEventListener('mousedown', e => { if (textEl.isContentEditable) e.stopPropagation(); });

  Tasks.mount(el,n);
  if(hasBranch(n))syncBranchButton(el,n);
  el.controlsInitialized=true;
  if (!deferControls) bindNodeControls(el,n);
  nodeViewport.track(n,el);
}

// Rebuild disposable interaction controls when cards return to the viewport.
function nodeControlsHTML(id) {
  return `
    ${portsHTML(id)}
    <div class="resize-handle resize-nw" data-resize="nw"></div>
    <div class="resize-handle resize-ne" data-resize="ne"></div>
    <div class="resize-handle resize-sw" data-resize="sw"></div>
    <div class="resize-handle resize-se" data-resize="se"></div>
  `;
}
function syncNodeControls(el,visible) {
  if(!el.virtualControls || !el.isConnected)return;
  const n=nodes[el.id];
  if(!n)return;
  const needed=visible || selectedNodeIds.has(el.id) || el.contains(document.activeElement);
  if(needed && !el.querySelector(':scope > .port')){
    el.insertAdjacentHTML('beforeend',nodeControlsHTML(el.id));
    bindNodeControls(el,n);
  }else if(!needed){
    for(const part of el.querySelectorAll(':scope > .port,:scope > .resize-handle'))part.remove();
  }
}
function bindNodeControls(el,n) {
  const id=n.id;
  // Bind ports
  el.querySelectorAll('.port').forEach(port => {
    port.addEventListener('mousedown', onPortMouseDown);
  });

  // Bind resize handles
  el.querySelectorAll('.resize-handle').forEach(handle => {
    if(standardSize(n))handle.title='Dois cliques para restaurar o tamanho padrão';
    if (n.figure === 'text') handle.title = 'Shift + arrastar para redimensionar a fonte';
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
  });
}

function moveNode(id, x, y) {
  nodes[id].x = x; nodes[id].y = y;
  const el = nodeViewport.element(id);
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
  resizeAutoHeight=isBoardNode(n)&&n.h==null;
  resizeOrigFontSize = n.fontSize;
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

  if (!hasNodes && !hasStrokes && !imagesToCopy.length && !selectedConnections().some(w=>w.free)) return;

  // Deep-copy selected nodes
  const copiedNodes = [];
  selectedNodeIds.forEach(id => {
    copiedNodes.push(JSON.parse(JSON.stringify(nodes[id])));
  });

  const idSet = new Set([...selectedNodeIds,...imagesToCopy.map(img=>img.id)]);
  const copiedWires = wires
    .filter(w => w.free ? selectedWireIds.has(w.id) : idSet.has(w.from) && idSet.has(w.to))
    .map(w => JSON.parse(JSON.stringify(w)));

  // Deep-copy selected strokes
  const copiedStrokes = [];
  selectedStrokeIds.forEach(idx => {
    if (pencilDrawings[idx]) copiedStrokes.push(JSON.parse(JSON.stringify(pencilDrawings[idx])));
  });

  // Copy selected images (first one is "primary" for single-paste compat)
  const copiedImages = imagesToCopy.map(img => JSON.parse(JSON.stringify(img)));

  clipboard = { treeId:activeProject?.id??null, bindings:Sheets.bindings(), nodes: copiedNodes, wires: copiedWires, strokes: copiedStrokes, images: copiedImages };
}

// Compare anchors rather than full rectangles: a short diagonal offset should
// still let the edges overlap. Use the same translation for every member.
function pasteAnchor(item){
  const p=item.free?.[0]??item.points?.[0]??item;
  return Array.isArray(p)?{x:p[0],y:p[1]}:p;
}
function pasteBounds(items){
  return PalmCore.unionRects(items.map(item=>item.free
    ?PalmCore.unionRects(anchors(item).map(({x,y})=>({x,y,w:0,h:0})))
    :itemRect(item)));
}
function pastePoint(client=boardPointer){
  const r=canvasWrap.getBoundingClientRect();
  return screenToWorld(client?client.x-r.left:r.width/2,client?client.y-r.top:r.height/2);
}
let lastDuplicate;
function pasteOffset(items,duplicate,distance,mode,point){
  const box=pasteBounds(items);
  const start=screenToWorld(0,0),end=screenToWorld(canvasWrap.clientWidth,canvasWrap.clientHeight);
  let dx=distance,dy=distance;
  const first=pasteAnchor(items[0]);
  if(mode==='origin')return {x:0,y:0};
  if(mode==='right'){dx=box.w+30;dy=0}
  else if(mode==='down'){dy=box.h+30;dx=0}
  else if(duplicate && lastDuplicate){
    const prev=lastDuplicate;
    const members=selection();
    if(members.length===prev.items.length&&prev.items.every((ref,i)=>ref.deref()===members[i])){
      const movedX=first.x-prev.x,movedY=first.y-prev.y;
      if(movedX||movedY){dx=movedX;dy=movedY}
    }
  }
  const outside=box.x+box.w+dx<start.x||box.y+box.h+dy<start.y||box.x+dx>end.x||box.y+dy>end.y;
  if(mode==='cursor'||(!duplicate&&(outside||clipboard.images?.length&&boardPointer))){
    point??=pastePoint();
    dx=point.x-box.x-box.w/2;dy=point.y-box.y-box.h/2;
    if(mode==='cursor')return {x:dx,y:dy};
  }
  return freePasteOffset(items,dx,dy,duplicate?dx:distance,duplicate?dy:distance);
}
function freePasteOffset(items,dx,dy,stepX=30,stepY=30){
  const key=(x,y)=>Math.round(x*100)+','+Math.round(y*100);
  const taken=new Set(groupItems().map(item=>{
    const {x,y}=pasteAnchor(item);
    return key(x,y);
  }));
  const points=items.map(pasteAnchor);
  for(let i=0;i<=taken.size&&points.some(p=>taken.has(key(p.x+dx,p.y+dy)));i++){
    dx+=stepX;dy+=stepY;
  }
  return {x:dx,y:dy};
}
function flashPaste(items){
  if(!items.length||document.documentElement.classList.contains('motion-off'))return;
  const box=pasteBounds(items),el=document.createElement('div');
  Object.assign(el.style,{position:'absolute',pointerEvents:'none',zIndex:2147483646,
    left:box.x+'px',top:box.y+'px',width:box.w+'px',height:box.h+'px',
    outline:'2px solid var(--accent)',outlineOffset:'4px',borderRadius:'8px'});
  transformRoot.append(el);
  el.animate([{opacity:.9},{opacity:0}],{duration:380}).finished.then(()=>el.remove(),()=>el.remove());
}
function pasteClipboard(duplicate = false, distance=30, placement=null, record=true, batch=null,mode='auto',point=null) {
  if (!clipboard) return;
  const items=[...clipboard.nodes,...(clipboard.images||[]),...clipboard.strokes,...clipboard.wires.filter(w=>w.free)];
  if(!items.length)return;
  const {x:offsetX,y:offsetY}=placement||(distance===0?{x:0,y:0}:pasteOffset(items,duplicate,distance,mode,point));
  if(record)saveUndo();
  const newIds = [];
  const idMap  = {}; // old id → new id

  // Paste nodes
  const copies = new Map();
  const foreign=Object.hasOwn(clipboard,'treeId')&&(!clipboard.treeId||clipboard.treeId!==activeProject?.id);
  const sources=new Set(clipboard.nodes.filter(n=>n.sheet).map(n=>n.id));
  clipboard.nodes.forEach(n => {
    let nid;
    if (n.type === 'junction') {
      nid = createJunctionNode(n.x + offsetX, n.y + offsetY, true);
      Object.assign(nodes[nid],structuredClone(n),{id:nid,x:n.x+offsetX,y:n.y+offsetY,layer:activeLayer});
      renderJunctionNode(nid);poseElement(precEl(nid),nodes[nid]);
    } else {
      nid = 'n' + nodeIdCounter++;
      nodes[nid] = { ...structuredClone(n), id:nid, layer:activeLayer,
        x:n.x + offsetX, y:n.y + offsetY,
        title:duplicate && !n.figure && !n.title?.endsWith(' (cópia)') ? (n.title||'') + ' (cópia)' : n.title };
      if(foreign){
        for(const link of [nodes[nid].cellLink,nodes[nid].chart]){
          if(link&&!sources.has(link.source))Object.assign(link,{source:null,needsReconnect:true});
        }
      }
      if(nodes[nid].sheet?.name)delete nodes[nid].sheet.name;
      renderNode(nid);
    }
    copyMembership(n,nodes[nid],copies);
    idMap[n.id] = nid;
    newIds.push(nid);
  });

  const group={originals:clipboard.nodes,idMap,foreign,bindings:clipboard.bindings,offsetX,offsetY};
  if(batch)batch.push(group);
  else Sheets.remapCopies([group]);
  // Paste strokes
  clipboard.strokes.forEach(s => {
    const copy = JSON.parse(JSON.stringify(s));
    copy.points = copy.points.map(p =>
      Array.isArray(p) ? [p[0] + offsetX, p[1] + offsetY, p[2]] : { x: p.x + offsetX, y: p.y + offsetY }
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
    bgImages.push({ ...JSON.parse(JSON.stringify(ci)), id: newImgId, x: ci.x + offsetX, y: ci.y + offsetY, zIndex: maxZ + 1, locked: false });
    bgImages.at(-1).layer = activeLayer;
    copyMembership(ci,bgImages.at(-1),copies);
    renderBgImage(newImgId);
    idMap[ci.id] = newImgId;
    pastedImageIds.push(newImgId);
  });

  // Paste wires after all endpoints have new IDs
  const pastedLines=[];
  clipboard.wires.forEach(w => {
    const from = idMap[w.from], to = idMap[w.to];
    if (!w.free && !(from && to)) return;
    const copy=shiftVector(w,offsetX,offsetY);
    copy.id=wireIdCounter++;
    if(copy.free){copyMembership(w,copy,copies);copy.layer=activeLayer;pastedLines.push(copy.id)}
    else Object.assign(copy,{from,to});
    wires.push(copy);
  });

  // An isolated copy must not inherit a one-member group.
  if(copies.size){
    const singles=new Map([...copies.values()].map(id=>[id,null]));
    for(const item of groupItems()){
      if(!singles.has(item.group))continue;
      if(singles.get(item.group))singles.delete(item.group);
      else singles.set(item.group,item);
    }
    for(const item of singles.values())if(item)delete item.group;
  }

  // Select pasted nodes/wires/strokes
  clearSelection(); // this also deselectBgImages — we re-select images below
  pastedLines.forEach(id=>selectedWireIds.add(id));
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

  syncFrames();
  renderWires();
  redrawAllStrokes();
  updateStatus();
  if(!placement){
    const members=selection();
    const {x,y}=pasteAnchor(items[0]);
    lastDuplicate=duplicate?{x,y,items:members.map(item=>new WeakRef(item))}:null;
    if(distance)flashPaste(members);
  }
}

function releaseSingleMembers(){
  const singles=new Map();
  for(const item of groupItems()){
    if(item.group)singles.set(item.group,singles.has(item.group)?null:item);
  }
  for(const item of singles.values())if(item)delete item.group;
}
function deleteSelected() { if(!Sheets.deleteSelection()) removeSelection(new Set()); }
function removeSelection(frames) {
  const hasNodes = selectedNodeIds.size > 0;
  const hasWires = selectedWireIds.size > 0;
  const hasStrokes = selectedStrokeIds.size > 0;
  const imagesToDelete = [...selectedBgImageIds].filter(id => {
    const img = bgImages.find(i => i.id === id);
    return img && !img.locked;
  });
  if (!hasNodes && !hasWires && !hasStrokes && !imagesToDelete.length && !frames.size) return;
  if (selectedNodeIds.size + selectedWireIds.size + selectedStrokeIds.size + imagesToDelete.length + frames.size > 1)
    protectTree('Exclusão em lote');
  saveUndo();
  if (frames.size) {
    for (const item of allItems()) if (frames.has(item.frame)) {
      delete item.frame;
      delete item.frameName;
    }
    syncFrames();
  }
  // Delete nodes
  selectedNodeIds.forEach(id => {
    wires = wires.filter(w => w.from !== id && w.to !== id);
    nodeViewport.forget(id);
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
    if (el) {boardPreviews.discard(el);el.remove()}
  });
  const removedImages = new Set(imagesToDelete);
  wires = wires.filter(w=>!removedImages.has(w.from) && !removedImages.has(w.to));
  bgImages = bgImages.filter(i => !removedImages.has(i.id));
  releaseSingleMembers();
  deselectBgImages();
  renderWires(); updateStatus();
}

function duplicateSelected(mode) {
  const previous = clipboard;
  try {
    copySelected();
    if (clipboard !== previous) pasteClipboard(true,30,null,true,null,mode);
  } finally {
    clipboard = previous;
  }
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
  const el = nodeViewport.mount(id);
  if (el) {
    el.classList.add('selected');
    if(!isSelecting||!transformRoot.classList.contains("dense-view"))syncNodeControls(el,true);
  }
}

function clearSelection() {
  finishLasso(false);
  Sheets.finish();
  textRange = null;
  isolated = null;
  if (selectedStrokeIds.size) { selectedStrokeIds.clear(); redrawAllStrokes(); }
  selectedNodeIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('selected');
      setTextOutline(el,nodes[id]?.textOutline);
      el.classList.toggle('text-shadow',!!nodes[id]?.textShadow);
    }
    if (el?.virtualControls && el.classList.contains('offscreen'))
      queueMicrotask(()=>syncNodeControls(el,!el.classList.contains('offscreen')));
  });
  selectedNodeIds.clear();
  nodeViewport.schedule();
  selectedWireIds.forEach(wid => {
    const el = wirePath(wid);
    if (el) el.classList.remove('selected');
  });
  selectedWireIds.clear();
  wireViewport.sync();
  // Clear image selection too
  deselectBgImages();
  updateStatus();
}

// ═══════════════════════════════════════════════
//  WIRES
// ═══════════════════════════════════════════════
function portsHTML(id) {
  return ['top','bottom','left','right'].map(side=>
    `<div class="port port-${side}" data-node="${id}" data-side="${side}"><div class="port-dot"></div></div>`
  ).join('');
}
function getPortPos(nodeId, side) {
  const n = wireEndpoint(nodeId);
  if (!n) return { x: 0, y: 0 };

  return portPoint(n,side);
}

const { cubicPath } = PalmCore;
// Route from the chosen ports, keeping the two endpoint boxes clear.
function orthogonalPoints(w, start, end) {
  if(!w.free) w={...w,fromSide:orientedSide(wireEndpoint(w.from),w.fromSide),toSide:orientedSide(wireEndpoint(w.to),w.toSide)};
  const boxes = w.free?[]:[w.from,w.to].map(id=>itemRect(wireEndpoint(id)));
  if(isSmartRoute(w)){
    for(const n of [...Object.values(nodes),...bgImages]){
      if(!visibleNode(n)||n.id===w.from||n.id===w.to)continue;
      const r=itemRect(n);
      if(r.x>Math.max(start.x,end.x)+80 || r.x+r.w<Math.min(start.x,end.x)-80 ||
         r.y>Math.max(start.y,end.y)+80 || r.y+r.h<Math.min(start.y,end.y)-80)continue;
      boxes.push({x:r.x-10,y:r.y-10,w:r.w+20,h:r.h+20});
    }
  }
  if(w.route==='smartCurve'&&boxes.length===(w.free?0:2))return null;
  if(!boxes.length)boxes.push({x:start.x,y:start.y,w:0,h:0});
  const margin = 32;
  const horizontal = side=>side==='left' || side==='right';
  const sign = side=>side==='left' || side==='top' ? -1 : 1;
  const axis = horizontal(w.fromSide) ? 'x' : 'y';
  const gap = (end[axis]-start[axis])*sign(w.fromSide);
  const facing = horizontal(w.fromSide)===horizontal(w.toSide) && w.fromSide!==w.toSide && gap>0;
  const offset = w.free ? 0 : facing ? Math.min(margin,gap/2) : margin;
  function extend(p,side) {
    const q={...p};
    q[horizontal(side)?'x':'y']+=sign(side)*offset;
    return q;
  }
  const a=extend(start,w.fromSide), b=extend(end,w.toSide);
  const routes=[[{x:a.x,y:b.y}],[{x:b.x,y:a.y}]];
  for (const x of [(a.x+b.x)/2,Math.min(...boxes.map(r=>r.x))-margin,Math.max(...boxes.map(r=>r.x+r.w))+margin])
    routes.push([{x,y:a.y},{x,y:b.y}]);
  for (const y of [(a.y+b.y)/2,Math.min(...boxes.map(r=>r.y))-margin,Math.max(...boxes.map(r=>r.y+r.h))+margin])
    routes.push([{x:a.x,y},{x:b.x,y}]);

  if(isSmartRoute(w))for(const r of boxes.slice(0,48)){
    for(const x of [r.x-4,r.x+r.w+4])routes.push([{x,y:a.y},{x,y:b.y}]);
    for(const y of [r.y-4,r.y+r.h+4])routes.push([{x:a.x,y},{x:b.x,y}]);
  }
  let best, minCost=Infinity;
  for (const route of routes) {
    const points=[start];
    let cost=0;
    for (const p of [a,...route,b,end]) {
      const q=points.at(-1), prev=points.at(-2);
      const dx=p.x-q.x, dy=p.y-q.y;
      if (!dx && !dy) continue;
      cost+=Math.abs(dx)+Math.abs(dy);
      if (prev && (dx===0 && prev.x===q.x || dy===0 && prev.y===q.y)) {
        if (dx*(q.x-prev.x)+dy*(q.y-prev.y)<0) cost+=1e6;
        else points.pop();
      }
      if (boxes.some(r=>Math.min(q.x,p.x)<r.x+r.w && Math.max(q.x,p.x)>r.x &&
                        Math.min(q.y,p.y)<r.y+r.h && Math.max(q.y,p.y)>r.y)) cost+=1e6;
      points.push(p);
    }
    cost+=points.length*12;
    if (cost<minCost) { best=points; minCost=cost; }
  }
  return best;
}
let linkPreview = null, wireHover=null;
// Rebuild the index with the SVG. During a geometry-only gesture the paths
// keep their listeners, selection, observation and stacking order.
const wireViews = new Map();
const incidentWires = new Map();
const obstacleRoutes = new Set();
let indexedWires;
function wirePath(id) {
  return wireViews.get(id)?.path;
}
function wireBox(id) {
  const view=wireViews.get(id);
  return view?.box || view?.path.getBBox();
}
function movingWireIds(ids) {
  // A moved obstacle can change a smart route even if neither end moved.
  const affected = new Set(obstacleRoutes);
  for (const id of ids) for (const key of incidentWires.get(id) || []) affected.add(key);
  return affected;
}

function refreshWireGeometry(ids) {
  nodeViewport.update(ids);
  if (wires !== indexedWires || widthPreview || linkPreview || vectorDrag) return renderWires();
  syncFrames();
  const changes = [];
  for (const key of movingWireIds(ids)) {
    const view = wireViews.get(key);
    if (!view || (!view.group.isConnected && !view.slot?.isConnected)) return renderWires();
    const d = vectorPath(view.w);
    if (view.path.getAttribute('d') !== d) changes.push({view,d});
  }
  for (const {view} of changes) wireViewport.show(view);
  for (const {view:{path,hitPath},d} of changes) {
    path.setAttribute('d',d);
    hitPath.setAttribute('d',d);
  }
  wireViewport.update(changes);
  for (const {view:{w,path,group}} of changes) {
    decorateLink(w,path);
    window.pageEditor?.clipWire(w,group);
  }
  drawVectorControls();
}

function createWireView(w) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d',vectorPath(w));
    if(w.color)path.style.stroke=w.color;
    if(w.free)path.style.cursor='move';
    if(w.width)path.style.strokeWidth=w.width;
    path.setAttribute('class', 'wire' + (selectedWireIds.has(w.id) ? ' selected' : ''));
    path.id = 'w' + w.id;
    const hitPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (w.dashed) path.setAttribute('stroke-dasharray','7 5');
    hitPath.setAttribute('d', path.getAttribute('d'));
    hitPath.dataset.wireId = w.id;
    hitPath.setAttribute('fill', 'none');
    hitPath.setAttribute('stroke', 'transparent');
    hitPath.setAttribute('stroke-width', Math.max(12,(w.width||1.5)+6));
    hitPath.style.cursor = 'pointer';
    hitPath.style.pointerEvents = 'stroke';

    const selectWire = (e) => {
      e.stopPropagation();
      if(w.free&&w.group&&currentTool==='select'&&w!==isolated){
        const peers=groupItems().filter(item=>item.group===w.group&&visibleNode(item)&&!item.locked);
        const picked=selection();
        if(e.detail===2){selectMembers([w],true);return}
        const next=e.shiftKey?(picked.includes(w)?picked.filter(n=>!peers.includes(n)):[...new Set([...picked,...peers])]):picked.includes(w)?picked:peers;
        selectMembers(next);
        if(!e.shiftKey)transformMembers(e,next);
        return;
      }
      if (!e.shiftKey) clearSelection();
      if (e.shiftKey && selectedWireIds.has(w.id)) selectedWireIds.delete(w.id);
      else selectedWireIds.add(w.id);
      path.classList.toggle('selected',selectedWireIds.has(w.id));
      if(w.free && !e.shiftKey && currentTool==='select') beginVectorDrag(e,w,'move');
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
    const group=document.createElementNS(path.namespaceURI,'g');
    group.append(path,hitPath);
    return {w,path,hitPath,group};
}

function renderWires() {
  syncBranches();
  nodeViewport.refresh();
  syncFrames();
  wireWatcher.disconnect();
  wireViewport.reset();
  indexedWires = wires;
  wireViews.clear();
  incidentWires.clear();
  obstacleRoutes.clear();
  // Calcule todas as rotas antes de inserir o SVG. Medir as portas entre
  // inserções força o navegador a recalcular o layout a cada conexão.
  const fragment=document.createDocumentFragment();
  const pending=[];
  wires.forEach(w => {
    if (!visibleWire(w)) return;
    if (linkPreview?.id === w.id) w = linkPreview;
    if(wireHover?.ids.has(w.id))w={...w,[wireHover.key]:wireHover.value};
    if(vectorDrag?.draft?.id===w.id)w=vectorDrag.draft;
    if(widthPreview && selectedWireIds.has(w.id))w={...w,width:widthPreview};
    const {path,hitPath,group}=createWireView(w);
    fragment.appendChild(group);
    wireViews.set(w.id,{w,path,hitPath,group});
    if (!w.free) for (const id of [w.from,w.to]) {
      if (!incidentWires.has(id)) incidentWires.set(id,new Set());
      incidentWires.get(id).add(w.id);
    }
    if (isSmartRoute(w)) obstacleRoutes.add(w.id);
    pending.push({w,path,group});
  });
  wiresGroup.replaceChildren(fragment);
  wireViewport.start();
  for(const {w,path,group} of pending){
    if(!wireViewport.active) wireWatcher.observe(group);
    decorateLink(w,path);
    window.pageEditor?.clipWire(w,group);
  }
  if(wires.some(w=>w.free&&w.group))drawGroups();
  drawVectorControls();
  document.getElementById('st-wires').textContent = wires.length;
}

function updateWires() { renderWires(); }

// ─── Best side: pick the port that makes the straightest line ───
function bestSide(fromId, toId) {
  const a = wireEndpoint(fromId);
  const b = wireEndpoint(toId);
  if (!a || !b) return { fromSide: 'right', toSide: 'left' };

  const pair=PalmCore.chooseSides(itemRect(a),itemRect(b));
  return {fromSide:orientedSide(a,pair.fromSide,true),toSide:orientedSide(b,pair.toSide,true)};
}

// ─── Recalc all wire ports for a moved node ───
function recalcWiresForNode(id) {
  let changed = false;
  wires.forEach(w => {
    if (w.free || w.via?.length || ['smart','smartCurve','orthogonal'].includes(w.route)) return;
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
  wires.push({ id: wireIdCounter++, from, fromSide, to, toSide, ...creationPrefs.line() });
  scheduleDraft();
  renderWires();
}

// Only the highlighted path may be split. Use the actual SVG path, including
// routed corners, and keep the tolerance constant in screen pixels.
let spliceTarget=null;
function clearSplice(){
  spliceTarget?.path.classList.remove('splice-target');
  spliceTarget=null;
}
function previewSplice(n,e){
  clearSplice();
  if(!e.shiftKey||!n||n.locked||n.foldBranch||!visibleNode(n))return;
  const rect=canvasWrap.getBoundingClientRect();
  const pointer=screenToWorld(e.clientX-rect.left,e.clientY-rect.top);
  const b=itemRect(n), center={x:b.x+b.w/2,y:b.y+b.h/2};
  const adjacent=new Set();
  for(const key of incidentWires.get(n.id)||[]){
    const link=wireViews.get(key)?.w;
    if(link)adjacent.add(link.from===n.id?link.to:link.from);
  }
  const tolerance=14/viewScale;
  const candidates=wireViewport.active?wireViewport.query({
    left:Math.min(center.x,pointer.x)-tolerance,right:Math.max(center.x,pointer.x)+tolerance,
    top:Math.min(center.y,pointer.y)-tolerance,bottom:Math.max(center.y,pointer.y)+tolerance
  }):wireViews.values();
  let best=Infinity;
  for(const view of candidates){
    const {w,path}=view;
    if(w.free||w.locked||w.handles||w.via?.length||w.from===n.id||w.to===n.id||
       adjacent.has(w.from)||adjacent.has(w.to)||
       (n.group&&[w.from,w.to].some(id=>wireEndpoint(id)?.group===n.group))||!path.isConnected||!visibleWire(w))continue;
    const box=wireBox(w.id);
    for(const point of [pointer,center]){
      const bias=point===pointer?0:tolerance;
      if(best<=bias||point.x<box.x-tolerance||point.x>box.x+box.width+tolerance||
         point.y<box.y-tolerance||point.y>box.y+box.height+tolerance)continue;
      const d=path.getAttribute('d');
      if(view.samples?.d!==d||view.samples.scale!==viewScale){
        const length=path.getTotalLength();
        const steps=Math.min(512,Math.max(1,Math.ceil(length/(tolerance*.65))));
        const points=Array.from({length:steps+1},(_,i)=>path.getPointAtLength(length*i/steps));
        view.samples={d,scale:viewScale,points};
      }
      const {points}=view.samples;
      let prev=points[0];
      for(let i=1;i<points.length;i++){
        const end=points[i];
        const dx=end.x-prev.x,dy=end.y-prev.y;
        const x=point.x-prev.x,y=point.y-prev.y;
        const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        const d=Math.hypot(x-t*dx,y-t*dy);
        if(d<=tolerance&&d+bias<best){
          best=d+bias;
          spliceTarget={path,w,id:n.id};
        }
        prev=end;
      }
    }
  }
  spliceTarget?.path.classList.add('splice-target');
}
function finishSplice(e){
  const target=spliceTarget;
  clearSplice();
  if(!target||!e.shiftKey||e.type!=='mouseup')return;
  const {id,w}=target;
  if(!wires.includes(w)||!visibleWire(w)||!visibleNode(wireEndpoint(id)))return;
  const incoming=wires.filter(x=>x.to===id), outgoing=wires.filter(x=>x.from===id);
  // Bridge only a simple chain. Never create a Cartesian product at a fork.
  if(!wireEndpoint(id).group&&incoming.length===1&&outgoing.length===1){
    const a=incoming[0],b=outgoing[0];
    if(a.from!==b.to&&!(a.label&&b.label)&&[a,b].every(x=>visibleWire(x)&&!x.handles&&!x.via?.length&&!x.locked)&&
       !wires.some(x=>x.from===a.from&&x.to===b.to)){
      wires=wires.filter(x=>x!==b);
      Object.assign(a,{to:b.to,toSide:b.toSide,label:a.label||b.label||''});
    }
  }
  const to=w.to;
  const tail={...w,id:wireIdCounter++,from:id,label:'',...bestSide(id,to)};
  Object.assign(w,{to:id,...bestSide(w.from,id)});
  wires.push(tail);
  invalidateGuideTargets();
  renderWires();
  updateStatus();
}
window.addEventListener('keyup',e=>{if(e.key==='Shift')clearSplice()});
window.addEventListener('blur',clearSplice);

function onPortMouseDown(e) {
  if (e.button !== 0 || cropImageId) return;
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
function startPan(e) {
  e.preventDefault();
  isPanning = true;
  panButtonMask = e.button === 1 ? 4 : 1;
  panStartX = e.clientX - viewX;
  panStartY = e.clientY - viewY;
  canvasWrap.classList.add('panning');
}
function stopPan() {
  if (isPanning && cameraFrame) applyTransform();
  isPanning = false;
  canvasWrap.classList.remove('panning');
}

// Reserve the middle button before crop, drawing and object handlers run.
window.addEventListener('mousedown', e => {
  if (e.button !== 1 || !canvasWrap.contains(e.target)) return;
  e.stopImmediatePropagation();
  startPan(e);
}, true);
canvasWrap.addEventListener('auxclick', e => {
  if (e.button === 1) e.preventDefault();
}, true);
window.addEventListener('blur', stopPan);
window.addEventListener('mousemove', e => {
  if (!isPanning) return;
  if (!(e.buttons & panButtonMask)) return stopPan();
  e.stopImmediatePropagation();
  viewX = e.clientX - panStartX;
  viewY = e.clientY - panStartY;
  queueCameraPaint();
}, true);
window.addEventListener('mouseup', e => {
  if (!isPanning || (e.buttons & panButtonMask)) return;
  e.stopImmediatePropagation();
  stopPan();
  scheduleViewDraft();
}, true);

// Geometry stays fixed while the rubber band moves. Keep it only for this gesture.
let lasso=null, lassoFrame=0;
function lassoGeometry(){
  const entries=[];
  function add(item,type,id,box){
    entries.push({type,id,box,group:item.group});
  }
  for(const n of Object.values(nodes)){
    if(visibleNode(n)&&!n.locked)add(n,'nodes',n.id,itemRect(n));
  }
  for(const img of bgImages){
    if(!img.locked&&visibleNode(img))add(img,'images',img.id,itemRect(img));
  }
  pencilDrawings.forEach((stroke,i)=>{
    if(!stroke.locked&&visibleNode(stroke)&&stroke.points?.length)
      add(stroke,'ink',i,itemRect(stroke));
  });
  for(const wire of wires){
    if(!visibleWire(wire)||wire.locked)continue;
    const path=wirePath(wire.id);
    let mid=path?.getPointAtLength(path.getTotalLength()/2);
    if(!mid){
      const [a,b]=wire.free||[getPortPos(wire.from,wire.fromSide),getPortPos(wire.to,wire.toSide)];
      mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    }
    add(wire,'wires',wire.id,{x:mid.x,y:mid.y,w:0,h:0});
  }
  return entries;
}

function patchSelection(current,next,paint){
  let changed=false;
  for(const id of current)if(!next.has(id)){
    current.delete(id);
    paint(id,false);
    changed=true;
  }
  for(const id of next)if(!current.has(id)){
    current.add(id);
    paint(id,true);
    changed=true;
  }
  return changed;
}

function paintLasso(){
  lassoFrame=0;
  const {cx,cy}=lasso;
  const entries=lasso.entries??=lassoGeometry();
  const x=Math.min(cx,selStartX),y=Math.min(cy,selStartY);
  const w=Math.abs(cx-selStartX),h=Math.abs(cy-selStartY);
  const left=(x-viewX)/viewScale,top=(y-viewY)/viewScale;
  const right=left+w/viewScale,bottom=top+h/viewScale;
  selRect.style.transform='translate3d('+x+'px,'+y+'px,0)';
  selRect.style.width=w+'px';
  selRect.style.height=h+'px';

  const next={nodes:new Set(),images:new Set(),ink:new Set(),wires:new Set()};
  const groups=new Set();
  for(const {box:b,type,id,group} of entries){
    const hit=type==='ink'||type==='wires'
      ? b.x+b.w>=left&&b.x<=right&&b.y+b.h>=top&&b.y<=bottom
      : b.x+b.w>left&&b.x<right&&b.y+b.h>top&&b.y<bottom;
    if(!hit)continue;
    next[type].add(id);
    if(group)groups.add(group);
  }
  if(groups.size)for(const {type,id,group} of entries){
    if(groups.has(group))next[type].add(id);
  }
  const cards=patchSelection(selectedNodeIds,next.nodes,(id,on)=>{
    if(on)markNode(id);
    else document.getElementById(id)?.classList.remove('selected');
  });
  const links=patchSelection(selectedWireIds,next.wires,(id,on)=>{
    if(on)wireViewport.show(wireViews.get(id));
    wirePath(id)?.classList.toggle('selected',on);
  });
  const images=patchSelection(selectedBgImageIds,next.images,(id,on)=>{
    document.getElementById(id)?.classList.toggle('img-selected',on);
  });
  const ink=patchSelection(selectedStrokeIds,next.ink,()=>{});
  if(!cards&&!links&&!images&&!ink)return;
  if(cards)nodeViewport.schedule();
  if(links)wireViewport.sync();
  if(ink){
    // Committed strokes live on independent layer canvases.
    drawCtx.clearRect(0,0,drawCanvas.width,drawCanvas.height);
    drawStrokeSelectionHighlight();
  }
  lasso.changed=true;
}

// Keep highlights live, but synchronize editing panels only once after the drag.
function syncLassoPanels(){
  selectedBgImageId=null;
  const count=selectedBgImageIds.size;
  if(count>1 || (count===1 && !selectedNodeIds.size && !selectedStrokeIds.size)){
    selectedBgImageId=selectedBgImageIds.values().next().value;
    if(count>1)showImgPanelMulti();
    else showImgPanel(selectedBgImageId);
  }else imgPanel.classList.remove('visible');
  updateStatus();
  updateNodeColorPickers();
}

function finishLasso(flush){
  if(!lasso)return;
  if(lassoFrame){
    cancelAnimationFrame(lassoFrame);
    if(flush)paintLasso();
  }
  const changed=lasso.changed;
  lassoFrame=0;
  lasso=null;
  isSelecting=false;
  selRect.style.display='none';
  if(flush&&changed)syncLassoPanels();
}
window.addEventListener('blur',()=>finishLasso(true));

canvasWrap.addEventListener('mousedown', e => {
  if (currentTool === 'pencil') return;
  if (e.button === 0 && (currentTool === 'pan' || e.altKey)) return startPan(e);

  if (e.target === canvasWrap || e.target === gridCanvas || e.target === transformRoot || e.target === svgLayer) {
    hideCtxMenu();
    if (e.button === 0) {
      const r = canvasWrap.getBoundingClientRect();
      // Mixed-item hit testing runs in the capture phase in organize.js.
      clearSelection();
      isSelecting = true;
      selStartX = e.clientX - r.left; selStartY = e.clientY - r.top;
      selRect.style.display = 'block';
      lasso={left:r.left,top:r.top};
      selRect.style.transform='translate3d('+selStartX+'px,'+selStartY+'px,0)';
      selRect.style.width = '0'; selRect.style.height = '0';
    }
  }
});

document.addEventListener('mousemove', e => {
  if(isSelecting){
    lasso.cx=e.clientX-lasso.left;
    lasso.cy=e.clientY-lasso.top;
    if(!lassoFrame)lassoFrame=requestAnimationFrame(paintLasso);
    return;
  }
  // Only hit-test ink when the select cursor can change.
  if (currentTool==='select' && !isDragging && !isResizing && !isPanning &&
      (pencilDrawings.length || canvasWrap.style.cursor==='grab')) {
    const r = canvasWrap.getBoundingClientRect();
    const w = screenToWorld(e.clientX - r.left, e.clientY - r.top);
    if (pencilDrawings.some(s => strokeHitsPoint(s,w.x,w.y))) canvasWrap.style.cursor = 'grab';
    else if (canvasWrap.style.cursor==='grab') canvasWrap.style.cursor = 'default';
  }

  if (isResizing) {
    _nodeResizeMoved = true;
    const n = nodes[resizeNodeId];
    const unit=viewScale*(n.factor||1);
    const {x:dx,y:dy}=PalmCore.turn({x:(e.clientX-resizeStartX)/unit,y:(e.clientY-resizeStartY)/unit},n,true);
    const el = document.getElementById(resizeNodeId);
    const west = resizeCorner.includes('w'), north = resizeCorner.includes('n');
    const dw = west ? -dx : dx, dh = north ? -dy : dy;
    if (n.autoWidth) delete n.autoWidth;
    const shape = n.figure && n.figure !== 'text';
    const minSize = shape ? 4 / viewScale / (n.factor || 1) : 40;
    const width = resizeOrigW + dw;
    let newW = Math.max(n.figure ? minSize : 100, (e.ctrlKey||e.metaKey)?width:shape ? shapeSnap(width) : snap(width));
    let newH = Math.max(minSize, resizeOrigH + dh);
    if(n.chart){
      newW=Math.max(220,440*(resizeOrigW*440+resizeOrigH*270+dw*440+dh*270)/(440**2+270**2));
      newH=newW*270/440;
    }

    if (n.figure === 'text') {
      const initial = resizeOrigFontSize || defaultText.fontSize;
      let size = resizeOrigFontSize;
      if (e.shiftKey) {
        // Project the drag onto the original diagonal, independent of zoom.
        const scale = 1 + (dw * resizeOrigW + dh * resizeOrigH) /
          (resizeOrigW ** 2 + resizeOrigH ** 2);
        size = Math.max(8, Math.min(512, Math.round(initial * scale)));
        newW = Math.max(40, resizeOrigW * size / initial);
        newH = Math.max(40, resizeOrigH * size / initial);
      }
      if (n.fontSize !== size) {
        n.fontSize = size;
        if (el) el.querySelector('.node-text').style.fontSize = (size || initial) + 'px';
        syncTextControls(n);
      }
    }
    const factor = n.factor || 1;
    const magnetic=!!standardSize(n);
    let auto=resizeAutoHeight&&Math.abs(dh)*unit<3;
    let standard=false;
    if(magnetic){
      const result=magneticSize(n,e,width,resizeOrigH+dh,west,north,auto,
        {x:resizeOrigX,y:resizeOrigY,w:resizeOrigW,h:resizeOrigH});
      newW=Math.max(n.figure?minSize:100,result.w);
      newH=Math.max(minSize,result.h);
      standard=result.standard;
      // A fixed node can regain responsive height by dragging back to its content.
      if(el&&isBoardNode(n)&&(auto||(snapDefault&&!e.ctrlKey&&!e.metaKey&&newW===140&&Math.abs(dh)*unit>=3))){
        el.style.width=newW+'px';
        el.style.height='';
        const natural=el.offsetHeight;
        if(!auto&&Math.abs(resizeOrigH+dh-natural)*unit<=5&&
           (!result.guidedHeight||Math.abs(newH-natural)<.5))auto=standard=true;
        if(auto)newH=natural;
      }
    }
    const newX = resizeOrigX + (west ? (resizeOrigW - newW) * factor : 0);
    const newY = resizeOrigY + (north ? (resizeOrigH - newH) * factor : 0);
    n.x = newX; n.y = newY; n.w = newW; n.h = newH;
    anchorResize(n,resizeOrigX,resizeOrigY,resizeOrigW,resizeOrigH,resizeCorner);
    if(auto)n.h=null;
    if (el) {
      el.style.left   = n.x + 'px';
      el.style.top    = n.y + 'px';
      el.style.width  = newW + 'px';
      if(n.figure==='card')el.style.setProperty('--face-h',newH+'px');
      if (n.figure) el.style.minHeight = newH + 'px';
      else el.style.height = auto?'':newH + 'px';
      if(n.chart)TreeCharts.resize(el,n);
    }
    resizeHint(e,localRect(n),[n],undefined,magnetic,standard);
    refreshWireGeometry([resizeNodeId]);
    return;
  }

  if (isDragging) {
    const shiftChanged=!_nodeDragMoved||_dragWithShift!==e.shiftKey;
    _dragWithShift = e.shiftKey;
    const ids=Object.keys(dragNodes);
    const dx = (e.clientX - dragStartX) / viewScale;
    const dy = (e.clientY - dragStartY) / viewScale;
    _nodeDragMoved = true;
    // 1. Move all dragged nodes silently
    const anchor = dragNodes[ids[0]];
    const [moveX,moveY]=smartMove(ids.map(id=>nodes[id]),dx,dy,e,
      snap(anchor.ox+dx)-anchor.ox,snap(anchor.oy+dy)-anchor.oy);
    // Pointer movement inside the same snap cell can still change a Shift splice.
    const first=nodes[ids[0]];
    if(!shiftChanged && first.x===anchor.ox+moveX && first.y===anchor.oy+moveY){
      if(e.shiftKey&&ids.length===1)previewSplice(first,e);
      return;
    }
    ids.forEach(nid => {
      const ox = dragNodes[nid].ox + moveX;
      const oy = dragNodes[nid].oy + moveY;
      nodes[nid].x = ox; nodes[nid].y = oy;
      const el = document.getElementById(nid);
      if(el&&shiftChanged)el.classList.toggle("shift-drag",_dragWithShift);
      if (el) { el.style.left = ox + 'px'; el.style.top = oy + 'px'; }
    });
    // 2. Update wire ports
    const dragged = new Set(ids);
    for (const key of movingWireIds(dragged)) {
      const {w} = wireViews.get(key);
      if (w.free || w.via?.length || ['smart','smartCurve','orthogonal'].includes(w.route)) continue;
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
    }
    refreshWireGeometry(dragged);
    if(ids.length===1)previewSplice(nodes[ids[0]],e);
    return;
  }

  if (connectingFrom) {
    const r = canvasWrap.getBoundingClientRect();
    const wx = (e.clientX - r.left - viewX) / viewScale;
    const wy = (e.clientY - r.top - viewY) / viewScale;
    const p = getPortPos(connectingFrom.nodeId, connectingFrom.side);
    wireTempPath.setAttribute('d', cubicPath(p.x, p.y, wx, wy, orientedSide(wireEndpoint(connectingFrom.nodeId),connectingFrom.side), 'left'));
    return;
  }


});

document.addEventListener('mouseup', e => {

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
    if (_nodeDragMoved) {
      finishSplice(e);
      commitPendingUndo();
      scheduleDraft();
    } else discardPendingUndo();
    _nodeDragMoved = false;
    _dragWithShift = false;
  }

  if (connectingFrom) {
    const r = canvasWrap.getBoundingClientRect();
    const wx = (e.clientX - r.left - viewX) / viewScale;
    const wy = (e.clientY - r.top  - viewY) / viewScale;

    // Find nearest node side within snap distance
    const SNAP = 40; // world-space pixels
    let bestNode = null, bestSideStr = null, bestDist = SNAP;

    [...Object.values(nodes), ...bgImages].forEach(n => {
      if (!visibleNode(n) || n.locked || n.id === connectingFrom.nodeId) return;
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
        if(n.angle||n.flipX||n.flipY) Object.assign(s,portPoint(n,side),{inRange:true});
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

  finishLasso(true);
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
  if(newScale===viewScale)return;
  viewX = mx - (mx - viewX) * (newScale / viewScale);
  viewY = my - (my - viewY) * (newScale / viewScale);
  viewScale = newScale;
  queueCameraPaint();
}, { passive: false });

canvasWrap.addEventListener('contextmenu', e => {
  e.preventDefault();
  ctxMenuPos = { x: e.clientX, y: e.clientY };
  showCtxMenu(e.clientX, e.clientY, e.target.closest('.node'));
});

// ═══════════════════════════════════════════════
//  CONTEXT MENU
// ═══════════════════════════════════════════════
function showCtxMenu(x, y, card) {
  ctxMenuWireId = null;
  positionMenu(x,y,card);
}
function showCtxMenuForWire(x, y) {
  positionMenu(x,y);
}
function hideCtxMenu() { ctxMenu.classList.remove('visible'); ctxMenuWireId = null; }
document.addEventListener('mousedown', e => { if (!ctxMenu.contains(e.target)) hideCtxMenu(); });

let boardPointer = null;
canvasWrap.addEventListener('pointermove', e => { boardPointer = {x:e.clientX,y:e.clientY}; });
canvasWrap.addEventListener('pointerleave', () => { boardPointer = null; });

function addNearby(client = boardPointer) {
  const r = canvasWrap.getBoundingClientRect();
  const point = screenToWorld(client ? client.x-r.left : r.width/2, client ? client.y-r.top : r.height/2);
  const origin = {x:snap(point.x-70), y:snap(point.y-20)};
  const boxes = Object.values(nodes).filter(visibleNode).map(itemRect);
  // Try a bounded grid around the pointer before panning outside the viewport.
  const step = snapEnabled ? gridSize : 1;
  const dx = Math.ceil(152/step)*step, dy = Math.ceil(84/step)*step;
  const inside = p => p.x*viewScale+viewX>=0 && p.y*viewScale+viewY>=0 &&
    (p.x+140)*viewScale+viewX<=r.width && (p.y+70)*viewScale+viewY<=r.height;
  const clear = p => boxes.every(b => p.x+148<=b.x || p.x>=b.x+b.w+8 ||
    p.y+78<=b.y || p.y>=b.y+b.h+8);
  const candidates = [];
  for (let i=-6;i<=6;i++) {
    for (let j=-8;j<=8;j++) {
      candidates.push({x:origin.x+i*dx,y:origin.y+j*dy,distance:Math.hypot(i*dx,j*dy)});
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const pos = candidates.find(p=>inside(p)&&clear(p)) || candidates.find(clear) ||
    {x:boxes.reduce((x,b)=>Math.max(x,b.x+b.w),origin.x)+step+10,y:origin.y};
  const id = createNode(pos.x,pos.y);
  clearSelection(); selectNode(id);
  if (!inside(pos)) {
    viewX=r.width/2-(nodes[id].x+70)*viewScale;
    viewY=r.height/2-(nodes[id].y+25)*viewScale;
    applyTransform();
  }
}

document.getElementById('ctx-add').onclick = () => {
  addNearby(ctxMenuPos); hideCtxMenu();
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
    if (selectedWireIds.size > 1) protectTree('Exclusão de conexões');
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
document.getElementById('ctx-clear').onclick = async () => {
  if (await PalmUI.confirm('Limpar todos os elementos do quadro?')) {
    protectTree('Limpeza do quadro');
    saveUndo();
    clearSelection(); layers = defaultLayers(); activeLayer = layers[0].id;
    Sheets.resetLinks();
    nodes = {}; wires = []; pageBook={pages:[],shows:[]}; window.pageEditor?.reset(); treeGuides=[];drawCustomGuides();
    nodeViewport.reset();
    transformRoot.replaceChildren(bgImagesLayer); renderWires(); updateStatus();
    pencilDrawings = []; pencilRedoStack = [];
    redrawAllStrokes(); updatePencilHistoryBtns();
    bgImages = []; bgImageCounter = 1;
    boardPreviews.reset();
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
for (const type of ['blur', 'pointerdown', 'focusin', 'visibilitychange']) {
  window.addEventListener(type, () => {
    if (heldArrows.size) stopKeyboardPan();
  }, true);
}

//  TOOLBAR BUTTONS
// ═══════════════════════════════════════════════
function setTool(t) {
  stopCardInk(false);
  cancelVector();
  window.cancelBoardGesture?.();
  for (const name of ['eraser','laser']) {
    document.getElementById('tool-'+name).classList.toggle('active', t===name);
    canvasWrap.classList.toggle(name+'-mode',t===name);
  }
  if(placing==='card')endPrecisionGesture();
  placing = fixedShape = null;
  shapeGhost?.remove();
  shapeGhost=null;
  figureButton.classList.remove('active');
  document.getElementById('elements-open')?.classList.remove('active');
  document.getElementById('open-icons').classList.remove('active');
  textButton.classList.remove('active');
  canvasWrap.classList.remove('placing');
  currentTool = t;
  document.getElementById('tool-select').classList.toggle('active', t === 'select');
  document.getElementById('tool-pan').classList.toggle('active', t === 'pan');
  document.getElementById('tool-pencil').classList.toggle('active', t === 'pencil');
  const pencilTB = document.getElementById('pencil-subtoolbar');
  pencilTB.classList.toggle('visible', t === 'pencil'||t==='laser');
  if(t==='laser'){pencilSubTool='draw';pencilTB.classList.remove('marking');}
  document.getElementById('laser-color').hidden=t!=='laser';
  document.getElementById('context-row').dataset.tool=t;
  // Match the drawing buffer to the new layout before the first pointer event.
  if (drawCanvas.height !== canvasWrap.clientHeight || drawCanvas.width !== canvasWrap.clientWidth) {
    resizeDrawCanvas();
    drawGrid();
  }
  drawCanvas.style.pointerEvents = (t === 'pencil') ? 'auto' : 'none';
  if (t === 'pencil') {
    setPencilSubTool(pencilSubTool); // apply cursor for current sub-tool
    updatePencilHistoryBtns();
  } else {
    eraserCursorPos = null;
    redrawAllStrokes();
    canvasWrap.style.cursor = t === 'pan' ? 'grab' : 'default';
  }
  drawVectorControls();
}
document.getElementById('tool-select').onclick = () => setTool('select');
document.getElementById('tool-pan').onclick = () => setTool('pan');
document.getElementById('tool-pencil').onclick = () => setTool('pencil');

document.getElementById('btn-duplicate').onclick = duplicateSelected;
document.getElementById('btn-delete').onclick = deleteSelected;
document.getElementById('btn-undo').onclick = undo;
document.getElementById('btn-redo').onclick = redo;
document.getElementById('btn-fit').onclick = fitView;






document.getElementById('btn-grid-toggle').onclick = function() {
  snapEnabled = !snapEnabled;
  this.classList.toggle('active', snapEnabled);
  precEl('grid-snap').checked=snapEnabled;
  storeGrid();
};



document.getElementById('grid-size-input').oninput = function() {
  if(!this.value)return;
  gridSize = Math.max(10, Math.min(80, Math.round(+this.value)));
  drawGrid();
};

document.getElementById('btn-zoom-in').onclick = () => zoomBy(1.2);
document.getElementById('btn-zoom-out').onclick = () => zoomBy(0.83);
function zoomBy(f) {
  const cx = canvasWrap.clientWidth / 2; const cy = canvasWrap.clientHeight / 2;
  const newScale = Math.min(4, Math.max(0.1, viewScale * f));
  if(newScale===viewScale)return;
  viewX = cx - (cx - viewX) * (newScale / viewScale);
  viewY = cy - (cy - viewY) * (newScale / viewScale);
  viewScale = newScale;
  applyTransform();
}

// Keep the editable DOM and caret intact while using the formatting toolbar.
function rememberTextRange(field) {
  const selection = getSelection();
  if (selection.rangeCount && field.contains(selection.anchorNode) && field.contains(selection.focusNode))
    textRange = {field, range:selection.getRangeAt(0).cloneRange()};
}
function resumeText() {
  if (!textRange) return;
  const {field,range} = textRange;
  textRange = null;
  if (!field.isConnected || !selectedNodeIds.has(field.closest('.node').id)) return;
  field.contentEditable = 'plaintext-only';
  field.focus({preventScroll:true});
  const selection = getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}
document.addEventListener('mousedown', e => {
  if (!e.target.closest('.tb-format,#cp-popup,#node-alignment,#type-menu,#type-mini,#text-outline-menu')) {
    textRange = null;
    return;
  }
  const field = document.activeElement;
  if (!field.matches('.node .node-text,.node .node-title')) return;
  if (e.target.closest('input,select')) rememberTextRange(field);
  else e.preventDefault();
},true);
const sizeInput = document.getElementById('font-size');
sizeInput.addEventListener('keydown', e=>{
  if (e.key!=='Enter' && e.key!=='Escape') return;
  e.preventDefault();
  if (e.key==='Escape') { sizeInput.value=fontSize; previewSize(null); }
  sizeInput.blur();
  resumeText();
});
sizeInput.addEventListener('blur',e=>{
  if (!e.relatedTarget) queueMicrotask(resumeText);
  else if (!e.relatedTarget.closest('.tb-format')) textRange=null;
});
document.getElementById('btn-bold').addEventListener('click', () => {
  fontBold = !richValue('bold',fontBold);
  document.getElementById('btn-bold').classList.toggle('active', fontBold);
  applyTextProperty('bold',fontBold);
  resumeText();
});

const italicButton=document.getElementById('btn-italic');
function syncItalic() {
  const targets=[...selectedNodeIds].map(id=>nodes[id]).filter(n=>n && n.type!=='junction');
  const active=Sheets.current()?.italic??(targets.length>0 && targets.every(n=>n.italic));
  italicButton.classList.toggle('active',active);
  italicButton.setAttribute('aria-pressed',String(active));
}
italicButton.onclick=()=>{
  applyTextProperty('italic',!richValue('italic',italicButton.classList.contains('active')));
  syncItalic();
  resumeText();
};

// Toolbar values describe the current selection, never the fallback for other nodes.
function syncTextControls(n = defaultText) {
  fontFamily = n.fontFamily || defaultText.fontFamily;
  fontSize = n.fontSize || defaultText.fontSize;
  fontColor = n.fontColor || defaultText.fontColor;
  fontBold = !!n.bold;
  const select = document.getElementById('font-select');
  select.value = fontFamily;
  const label = document.getElementById('font-picker-label');
  label.textContent = select.selectedOptions[0]?.textContent || fontFamily.split(',')[0];
  label.style.fontFamily = fontFamily;
  document.querySelectorAll('.fp-option').forEach(option =>
    option.classList.toggle('fp-selected', option.dataset.font === fontFamily));
  document.getElementById('font-size').value = fontSize;
  document.getElementById('btn-bold').classList.toggle('active', fontBold);
  cpSetSwatch('font-color', fontColor);
}

// Alignment belongs to each node body, independently of its title.
const alignmentBox = document.getElementById('node-alignment');
const alignmentAxes = [
  {key:'textAlign', read:horizontalAlignment, label:'Alinhamento horizontal', initial:'center', choices:[
    ['left','Esquerda','M3 4H17M3 8H12M3 12H17M3 16H10'],
    ['center','Centro','M3 4H17M6 8H14M3 12H17M6 16H14'],
    ['right','Direita','M3 4H17M8 8H17M3 12H17M10 16H17']
  ]},
  {key:'verticalAlign', read:verticalAlignment, label:'Alinhamento vertical', initial:'top', choices:[
    ['top','Topo','M3 3H17M6 7H14M6 10H14M6 13H14'],
    ['middle','Meio','M2 10H4M16 10H18M7 7H13M7 10H13M7 13H13'],
    ['bottom','Base','M3 17H17M6 7H14M6 10H14M6 13H14']
  ]}
];
function canAlign(n) {
  return n && n.type!=='junction' && !iconKinds.has(n.figure);
}
function horizontalAlignment(n) {
  return n.textAlign || (n.figure==='text'||n.chart ? 'left' : 'center');
}
function verticalAlignment(n) {
  return n.verticalAlign || (n.figure ? 'middle' : 'top');
}
function alignNodeBody(el,n) {
  if(n.figure && n.figure!=='text'){
    el.querySelector('.node-body').style.alignSelf=({top:'start',middle:'center',bottom:'end'})[verticalAlignment(n)];
  }else el.dataset.vertical = verticalAlignment(n);
  el.querySelector('.node-text').style.textAlign = horizontalAlignment(n);
}
function alignedNodes() {
  return [...selectedNodeIds].map(id=>nodes[id]).filter(canAlign);
}
for (const axis of alignmentAxes) {
  const trigger = document.createElement('button');
  const menu = document.createElement('div');
  axis.trigger = trigger;
  axis.menu = menu;
  trigger.className = 'tb-btn';
  trigger.id = 'align-'+axis.key;
  trigger.dataset.tip = axis.label;
  trigger.setAttribute('aria-label',axis.label);
  menu.className = 'alignment-options';
  menu.popover = 'auto';
  trigger.popoverTargetElement = menu;
  menu.addEventListener('beforetoggle',e=>{
    if (e.newState!=='open') return;
    const r = trigger.getBoundingClientRect();
    menu.style.top = r.bottom+5+'px';
    menu.style.left = Math.max(4,Math.min(innerWidth-114,r.left-38))+'px';
  });
  for (const [value,label,path] of axis.choices) {
    const option = document.createElement('button');
    option.className = 'tb-btn';
    option.title = label;
    option.setAttribute('aria-label',label);
    option.value = value;
    option.innerHTML = '<svg viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
    const previewKey=axis.key==='textAlign'?'align':axis.key;
    option.onmouseenter=()=>{TreeCharts.preview(axis.key,value);Sheets.preview(previewKey,value)};
    option.onmouseleave=()=>{TreeCharts.preview(axis.key,null);Sheets.preview(previewKey,null)};
    option.onclick = ()=>{
      menu.hidePopover();
      if(Sheets.format({[axis.key]:value}))return;
      const targets = alignedNodes().filter(n=>axis.read(n)!==value);
      if (!targets.length) return;
      saveUndo();
      for (const n of targets) {
        n[axis.key] = value;
        alignNodeBody(document.getElementById(n.id),n);
      }
      syncAlignment();
      scheduleDraft();
    };
    menu.append(option);
  }
  alignmentBox.append(trigger,menu);
}
function syncAlignment() {
  const targets = Sheets.current()?[Sheets.current()]:alignedNodes();
  for (const axis of alignmentAxes) {
    const values = new Set(targets.map(n=>axis.read(n)));
    for (const option of axis.menu.children) {
      const active = values.size===1 && values.has(option.value);
      option.classList.toggle('active',active);
      option.setAttribute('aria-pressed',String(active));
      if (active || (values.size!==1 && option.value===axis.initial))
        axis.trigger.innerHTML = option.innerHTML;
    }
  }
}

function applyTextProperty(key, value) {
  changeRich({[key]:value});
}
// Preview without changing the saved dimensions or adding undo entries.
function previewSize(size) {
  TreeCharts.preview('fontSize',size);
  if(Sheets.preview('fontSize',size))return;
  if (previewRich("fontSize",size)) return;
  for (const id of selectedNodeIds) {
    const n=nodes[id], el=document.getElementById(id);
    if (!el || !n || n.type==='junction') continue;
    const px=size || n.fontSize || defaultText.fontSize;
    el.querySelectorAll('.node-title,.node-text').forEach(t=>t.style.fontSize=px+'px');
    if (n.autoWidth) fitFreeText(el,{...n});
  }
}
function commitSize(size) {
  previewSize(null);
  sizeInput.value=fontSize=size;
  if (Sheets.current() || richSelection() || [...selectedNodeIds].some(id=>nodes[id]?.fontSize!==size || nodes[id]?.textRuns))
    applyTextProperty('fontSize',size);
}
sizeInput.oninput=()=>previewSize(sizeInput.validity.valid ? sizeInput.valueAsNumber : null);
sizeInput.onchange=()=>{
  if (!sizeInput.value || !sizeInput.validity.valid) {
    sizeInput.value=fontSize;
    previewSize(null);
    return;
  }
  commitSize(sizeInput.valueAsNumber);
};
const sizeOptions=document.getElementById('size-options');
const sizeToggle=document.getElementById('size-toggle');
for (const size of [8,10,12,14,16,18,20,24,28,32,36,40,48,56,64,72,96,128]) {
  const option=document.createElement('button');
  option.textContent=size;
  option.onmouseenter=()=>previewSize(size);
  option.onmouseleave=()=>previewSize(null);
  option.onclick=()=>{
    commitSize(size);
    sizeOptions.hidePopover();
    resumeText();
  };
  sizeOptions.append(option);
}
sizeOptions.onbeforetoggle=e=>{
  if (e.newState==='closed') { previewSize(null); return; }
  const rect=sizeToggle.getBoundingClientRect();
  sizeOptions.style.left=Math.max(4,Math.min(innerWidth-154,rect.right-150))+'px';
  sizeOptions.style.top=rect.bottom+5+'px';
  for (const button of sizeOptions.children)
    button.setAttribute('aria-pressed',Number(button.textContent)===fontSize);
};
document.getElementById('font-select').onchange = function() {
  fontFamily = this.value;
  applyTextProperty('fontFamily', fontFamily);
};

// Live color update via custom cp-change event
document.getElementById('font-color').addEventListener('cp-change', function(e) {
  if(Sheets.format({fontColor:e.detail}))return;
  fontColor = e.detail;
  selectedNodeIds.forEach(nid => {
    if (nodes[nid].type === 'junction') return;
    const el = document.getElementById(nid);
    if (!el) return;
    el.querySelectorAll('.node-title, .node-text').forEach(t => { t.style.color = fontColor; });
    nodes[nid].fontColor = fontColor;
  });
  scheduleDraft();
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
    if(n.chart)TreeCharts.syncButtons(n);else cpSetSwatch('node-bar-color',n.bar||'#4caf7d');
    const showT = n.chart?!n.chart.hideTitle:n.showTitle !== false;
    document.getElementById('toggle-title').classList.toggle('active', showT);
    syncTextControls(Sheets.current()||n);
  }
}
['node-bg-color','node-border-color','node-bar-color','node-header-color'].forEach(pid => {
  document.getElementById(pid).addEventListener('cp-change', function(e) {
    const color = e.detail;
    if((pid==='node-bg-color'||pid==='node-border-color')&&Sheets.format({[pid==='node-bg-color'?'color':'border']:color},false))return;
    selectedNodeIds.forEach(id => {
      if (nodes[id].type === 'junction' || nodes[id].figure === 'text') return;
      if (pid === 'node-bg-color') {
        nodes[id].color=color;
        delete nodes[id].gradient;
        delete nodes[id].stageColors;
        if(selectedNodeIds.size===1)syncStageColors(nodes[id]);
      }
      if (pid === 'node-border-color') nodes[id].border = color;
      if(pid==='node-bar-color'&&nodes[id].chart)return TreeCharts.setColor(nodes[id],0,color);
      if (pid === 'node-bar-color') nodes[id].bar = color;
      if (pid === 'node-header-color') nodes[id].headerColor = color;
      renderNode(id);
    });
    scheduleDraft();
  });
});

// Toggle title visibility
function toggleTitleForSelected() {
  if (!selectedNodeIds.size) return;
  saveUndo();
  selectedNodeIds.forEach(id => {
    if (nodes[id].type === 'junction') return;
    if (nodes[id].figure) return;
    if(nodes[id].chart)nodes[id].chart.hideTitle=!nodes[id].chart.hideTitle;
    else nodes[id].showTitle = nodes[id].showTitle === false ? true : false;
    renderNode(id);
  });
  updateNodeColorPickers();
  updateWires();scheduleDraft();
}
document.getElementById('toggle-title').onclick = toggleTitleForSelected;
document.getElementById('ctx-toggle-title').onclick = () => { toggleTitleForSelected(); hideCtxMenu(); };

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
    TreeCharts.preview('fontFamily',f);
    if(Sheets.preview('fontFamily',f))return;
    if (previewRich("fontFamily",f)) return;
    selectedNodeIds.forEach(id => {
      if (nodes[id].type === 'junction') return;
      const el = document.getElementById(id);
      if (!el) return;
      el.querySelectorAll('.node-title, .node-text').forEach(t => t.style.fontFamily = f ?? nodes[id].fontFamily ?? defaultText.fontFamily);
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
    applyTextProperty('fontFamily', f);
    resumeText();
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
      if (!previewActive) return;
      previewActive = false;
      applyPreview(null);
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
    const r=itemRect(n); include(r.x,r.y,r.w,r.h);
  }
  for(const w of wires){
    if(!visibleWire(w))continue;
    const path=wirePath(w.id);
    if(!path)continue;
    const b=wireBox(w.id), pad=w.direction?Math.max(8,(w.width||1.5)*1.25):(w.width||1.5)/2;
    include(b.x-pad,b.y-pad,b.width+pad*2,b.height+pad*2);
    if(w.label){const p=path.getPointAtLength(path.getTotalLength()/2);include(p.x-w.label.length*7,p.y-12,w.label.length*14,24)}
  }
  for (const p of pageBook.pages) include(p.x,p.y,p.width,p.height);
  for (const f of frameBoxes()) include(f.x,f.y,f.w,f.h);
  for (const img of bgImages.filter(visibleNode)) { const r=itemRect(img); include(r.x,r.y,r.w,r.h); }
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
function snapshotFields() {
  return {
    nodes, layers, activeLayer, ...(pageBook.pages.length || pageBook.shows.length ? {pageBook} : {}), ...(treeGuides.length?{guides:treeGuides}:{}),
    wires,
    nodeIdCounter, wireIdCounter,
    bgImages,
    bgImageCounter,
    pencilDrawings
  };
}
function _snapshotNow() { return PalmCore.serializeTree(snapshotFields()); }
function saveUndo() { editorHistory.record(_snapshotNow()); }
function capturePendingUndo() { editorHistory.begin(_snapshotNow()); }
function commitPendingUndo() { editorHistory.commit(_snapshotNow()); }
function discardPendingUndo() { editorHistory.cancel(); }
// Undo may replace a wire in place only when its endpoints and membership
// are stable. Keep the other SVG groups, event handlers and paint order.
function restoreWireViews(edits){
  if(wireViewport.active || indexedWires!==wires || edits.some(i=>!wireViews.get(wires[i].id)?.group.isConnected)){
    renderWires();
    return;
  }
  for(const i of edits){
    const w=wires[i],old=wireViews.get(w.id),view=createWireView(w);
    wireWatcher.unobserve(old.group);
    old.group.replaceWith(view.group);
    wireViews.set(w.id,view);
    if(isSmartRoute(w))obstacleRoutes.add(w.id);
    else obstacleRoutes.delete(w.id);
    wireWatcher.observe(view.group);
    decorateLink(w,view.path);
    window.pageEditor?.clipWire(w,view.group);
  }
  syncFrames();
}

function restoreNodeEdits(snapshot,current){
  if(drawingCard||cropImageId||isDragging||isResizing||bgImgDragging||bgImgResizing||
     pencilIsDrawing||cameraFrame||exportReaders||vectorDrag||wireHover||widthPreview||linkPreview||!current)return false;
  // Check the serializer boundary before skipping potentially large image and ink banks.
  const fields=snapshotFields();
  const prefix=JSON.stringify({nodes,layers,activeLayer,pageBook:fields.pageBook,guides:fields.guides,wires}).slice(0,-1);
  const tail=current.slice(prefix.length);
  if(!current.startsWith(prefix)||!tail.startsWith(',"nodeIdCounter":')||!snapshot.endsWith(tail))return false;
  const {nodes:previous,wires:links,...meta}=JSON.parse(snapshot.slice(0,-tail.length)+'}');
  if(JSON.stringify(meta)!==JSON.stringify({layers,activeLayer,pageBook:fields.pageBook,guides:fields.guides})||
     !Array.isArray(links)||links.length!==wires.length)return false;
  const edits=[],colors=[];
  for(let i=0;i<wires.length;i++){
    const w=wires[i],old=links[i];
    if(JSON.stringify(w)===JSON.stringify(old))continue;
    if(['id','from','to','group','frame','layer','locked','hidden'].some(k=>w[k]!==old[k])||
       !!w.free!==!!old.free)return false;
    const view=wireViews.get(w.id);
    if(view?.w===w && JSON.stringify({...w,color:old.color})===JSON.stringify(old))colors.push(i);
    else edits.push(i);
  }
  const ids=Object.keys(nodes),order=Object.keys(previous);
  if(ids.length!==order.length)return false;
  const changed=[];
  for(let i=0;i<ids.length;i++){
    const id=ids[i];
    if(order[i]!==id)return false;
    const n=nodes[id],old=previous[id];
    if(JSON.stringify(n)===JSON.stringify(old))continue;
    if(foldedItems.has(n)||n.foldBranch!==old.foldBranch||changed.length>=32||[n,old].some(item=>item.id!==id||item.type!=='node'||
       item.figure==='card'||item.sheet||item.tasks||item.chart||item.portal||item.cellLink)||
       n.figure!==old.figure||n.layer!==old.layer)return false;
    changed.push(id);
  }
  if(!changed.length&&!edits.length&&!colors.length)return false;
  stopPan();
  clearSelection();
  invalidateGuideTargets();
  for(const id of changed){
    nodes[id]=previous[id];
    renderNode(id);
    styleLayer(nodes[id],nodeViewport.element(id));
  }
  // Color alone does not invalidate routing, hit targets or viewport bounds.
  for(const i of colors){
    const w=wires[i],view=wireViews.get(w.id);
    if(links[i].color===undefined)delete w.color;
    else w.color=links[i].color;
    view.path.style.stroke=w.color||'';
    for(const head of view.group.querySelectorAll('.arrow-head'))head.setAttribute('fill',w.color||'var(--wire)');
  }
  for(const i of edits)wires[i]=links[i];
  if(edits.length)restoreWireViews(edits);
  if(changed.length)refreshWireGeometry(changed);
  nodeViewport.sync();
  updateStatus();
  updatePencilHistoryBtns();
  scheduleDraft();
  return true;
}
function restoreHistory(snapshot,current){
  if(restoreNodeEdits(snapshot,current))return;
  const card=drawingCard,tool=pencilSubTool;
  const state=JSON.parse(snapshot);
  // Saved components outlive undo branches. Never recycle their source IDs.
  state.nodeIdCounter=Math.max(nodeIdCounter,state.nodeIdCounter);
  loadState(state);
  const face=card&&nodes[card.id];
  if(face?.figure==='card'&&face.flipped===card.flipped&&visibleNode(face)){
    selectNode(face.id);
    beginCardInk(face);
    setPencilSubTool(tool);
  }
  scheduleDraft();
}
function undo() {
  if(!editorHistory.canUndo)return;
  const current=_snapshotNow();
  restoreHistory(editorHistory.undo(current),current);
}
function redo() {
  if(!editorHistory.canRedo)return;
  const current=_snapshotNow();
  restoreHistory(editorHistory.redo(current),current);
}
function loadState(state) {
  stopCardInk();
  stopPan();
  if (cameraFrame) applyTransform();
  isDragging = isResizing = bgImgDragging = bgImgResizing = false;
  pageBook=state.pageBook || {pages:[],shows:[]};
  window.pageEditor?.reset();
  treeGuides=state.guides||[];drawCustomGuides();endPrecisionGesture();setMeasure(false);
  clearSelection();
  layers = state.layers || defaultLayers();
  activeLayer = state.activeLayer || layers[0].id;
  Sheets.resetLinks();
  nodes = state.nodes; wires = state.wires;
  nodeIdCounter = state.nodeIdCounter; wireIdCounter = state.wireIdCounter;
  nodeViewport.reset();
  transformRoot.replaceChildren(bgImagesLayer);
  const ids=Object.keys(nodes);
  const templates=new Map(),tableBatch=new Map();
  for(const id of ids){
    if(nodes[id].type==='junction')renderJunctionNode(id);
    else if(ids.length<256||!loadPlainCard(nodes[id],templates))renderNode(id,tableBatch);
    // Avoid hundreds of independent entrance animations on load and remount.
    if(ids.length>=128){
      const el=document.getElementById(id);
      if(el)el.style.animation='none';
    }
  }
  tableBatch.clear();
  Object.keys(nodes).forEach(id => {
    if (nodes[id].type === 'junction') updateJunctionArrow(id);
  });

  // Restore background images
  if (state.bgImages !== undefined) {
    bgImages = state.bgImages.map(img => ({ ...img, locked: img.locked ?? false }));
    bgImageCounter = state.bgImageCounter || (bgImages.length + 1);
    boardPreviews.reset();
    bgImagesLayer.innerHTML = '';
    bgImages.forEach(img => renderBgImage(img.id,img));
    deselectBgImages();
  }

  // Restore pencil drawings
  if (state.pencilDrawings !== undefined) {
    pencilDrawings = state.pencilDrawings;
    pencilRedoStack = [];
    redrawAllStrokes();
    updatePencilHistoryBtns();
  }
  releaseSingleMembers();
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
  const data=_snapshotNow();
  if (!writing && (draftDB ? data===draftState : data===savedState)) return;
  event.preventDefault();
  event.returnValue = true;
});

function saveJSON(markSaved = true) {
  const data = _snapshotNow();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = treeName + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  if (markSaved) savedState = data;
}

function validateTree(state) {
  return PalmCore.validateTree(state, figures);
}

function loadJSON() { document.getElementById('file-input').click(); }
document.getElementById('file-input').addEventListener('change', async function() {
  const file = this.files[0];
  this.value = '';
  if (!file) return;
  try {
    const next = validateTree(JSON.parse(await file.text()));
    const sources=[...new Set(next.bgImages.map(img=>img.src))];
    await inPairs(sources,async src=>{
      const image=new Image();
      image.src=src;
      try{await image.decode()}finally{image.removeAttribute('src')}
    });
    if (draftDB) {
      await importProject(next, file.name);
      return;
    }
    if (hasChanges()) {
      if (!await PalmUI.confirm('Armazenamento indisponível. Baixar a Tree atual em JSON antes de abrir outra?')) return;
      saveJSON();
    }
    activateTree(makeTree(file.name.replace(/\.json$/i,''), JSON.stringify(next)));
  } catch {
    PalmUI.notice('Não foi possível abrir a Tree. Verifique o arquivo JSON e as imagens.');
  }
});
document.getElementById('btn-save').onclick = saveJSON;
document.getElementById('btn-load').onclick = loadJSON;



// Draw a viewport of the Tree at export resolution, independent of screen zoom.
async function inPairs(items,task){
  for(let i=0;i<items.length;i+=2)await Promise.all(items.slice(i,i+2).map(task));
}
let exportReaders=0;
function updateImageSource(el,visible){
  boardPreviews.update(el,visible);
}
async function prepareExportAssets(){
  exportReaders++;
  await document.fonts.ready;
  const images=[...document.querySelectorAll('.face-photo')];
  for(const img of images)if(!img.hasAttribute('src')&&img.photoSource)img.src=img.photoSource;
  for(const el of bgImagesLayer.querySelectorAll('.bg-image-el')){
    updateImageSource(el,true);
    images.push(el.querySelector('img'));
  }
  await inPairs(images.filter(img=>img?.src&&(!img.complete||!img.naturalWidth)),img=>img.decode());
}
function releaseExportAssets(){
  if(--exportReaders===0){
    for(const img of document.querySelectorAll('.offscreen .face-photo'))img.removeAttribute('src');
    for(const el of bgImagesLayer.querySelectorAll('.bg-image-el'))updateImageSource(el,!el.classList.contains('offscreen'));
  }
}

function renderExportTile(canvas,minX,minY,scale,options={}) {
  const rect={x:minX-32,y:minY-32,w:canvas.width/scale+64,h:canvas.height/scale+64};
  return nodeViewport.exportTile(rect,options.only,()=>drawExportTile(canvas,minX,minY,scale,options));
}
function drawExportTile(canvas,minX,minY,scale,options) {
  const ids = Object.keys(nodes).filter(id => visibleNode(nodes[id]) && (!options.only || options.only.has(nodes[id]))).sort((a,b) => layerIndex(nodes[a])-layerIndex(nodes[b]));
  const pad = 0;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  if (!ctx) throw new Error('Memória insuficiente para renderizar a Tree.');

  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  // Background
  if(!options.transparent){
    ctx.fillStyle = options.background || '#1c1c22';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if(!options.only) for(const page of pageBook.pages){
    if(!page.fill || page.fill==='transparent' || page.id===options.skipFill) continue;
    ctx.fillStyle=page.fill;
    ctx.fillRect((page.x-minX)*scale,(page.y-minY)*scale,page.width*scale,page.height*scale);
  }

  const ox = (pad - minX) * scale;
  const oy = (pad - minY) * scale;
  const step = gridSize * scale;
  if(options.grid!==false) paintGrid(ctx, canvas.width, canvas.height, step, ox, oy);

  const shownLayers = layers.filter(l => !l.hidden);
  for (const layer of shownLayers) {
    // Draw background images (sorted by zIndex)
    const sortedBgImgs = bgImages.filter(n => (!options.only || options.only.has(n)) && n.layer === layer.id).sort((a, b) => a.zIndex - b.zIndex);
    for (const img of sortedBgImgs) {
      const tmpImg = document.getElementById(img.id)?.querySelector('img');
      if (!tmpImg?.naturalWidth) throw new Error('Aguarde o carregamento das imagens antes de exportar.');
      ctx.save();
      const ix = (img.x - minX + pad) * scale;
      const iy = (img.y - minY + pad) * scale;
      const iw = img.w * scale;
      const ih = img.h * scale;
      window.pageEditor?.clipCanvas(ctx,img,ox,oy,scale);
      poseCanvas(ctx,img,ix+iw/2,iy+ih/2);
      ctx.globalAlpha = img.opacity / 100;
      clipCreativeImage(ctx,img,ix,iy,iw,ih);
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
    if (!options.only && layer === shownLayers[0]) for (const f of frameBoxes()) {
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
      if ((options.only && !options.only.has(w)) || !visibleWire(w)) return;
      const path = wirePath(w.id);
      if (!path) return;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.strokeStyle = w.color || '#c8c8d8';
      ctx.lineWidth = w.width || 1.5;
      ctx.setLineDash(path.shaftPattern || (w.dashed?[7,5]:[]));
      const region=window.pageEditor?.clipCanvas(ctx,w,0,0,1);
      if(options.vector) options.vector.path(ctx,path.getAttribute('d'),region,{},!!(w.direction||w.label));
      else ctx.stroke(new Path2D(path.getAttribute('d')));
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
      const r = (parseFloat(getComputedStyle(el).borderTopLeftRadius)||5)*scale;
      ctx.save();
      const region=window.pageEditor?.clipCanvas(ctx,n,ox,oy,exportScale);
      poseCanvas(ctx,n,nx+nw/2,ny+nh/2);
      try {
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

      if(n.chart)return TreeCharts.paint(ctx,n,nx,ny,nw,nh);
      if (Sheets.valid(n.sheet)) return Sheets.paint(ctx,n.sheet,nx,ny,nw,nh,scale);
      if (n.figure) return exportFigure(ctx, n, el, nx, ny, nw, nh, scale,options.vector,region);
      // Match the CSS border box and clip header paint to its inner curve.
      const inset=scale/2;
      ctx.beginPath();ctx.roundRect(nx+inset,ny+inset,nw-scale,nh-scale,r-inset);
      ctx.fillStyle=n.color||'#282832';ctx.fill();
      ctx.strokeStyle=n.border||'#3a3a50';ctx.lineWidth=scale;ctx.stroke();
      ctx.save();
      ctx.beginPath();ctx.roundRect(nx+scale,ny+scale,nw-2*scale,nh-2*scale,Math.max(0,r-scale));ctx.clip();
      const strip=getComputedStyle(el.querySelector('.node-green-bar'));
      const headerH=n.showTitle!==false?28*scale:3*scale;
      if(n.showTitle!==false){
        ctx.fillStyle=n.headerColor||'#2f2f3d';ctx.fillRect(nx,ny+scale,nw,headerH);
        ctx.fillStyle='#3a3a50';ctx.fillRect(nx,ny+headerH,nw,scale);
      }
      if(strip.display!=='none'){
        ctx.fillStyle=strip.backgroundColor;
        ctx.fillRect(nx,n.showTitle!==false?ny+headerH-2*scale:ny+scale,nw,n.showTitle!==false?2*scale:headerH);
      }
      ctx.restore();

      shadowText(ctx,n,scale);
      // Title text
      const fc = n.fontColor || defaultText.fontColor;
      const ff = (n.fontFamily || defaultText.fontFamily).replace(/'/g, '').split(',')[0].trim();
      const fs = (n.fontSize || defaultText.fontSize) * scale;
      if (n.showTitle !== false && n.title && !exportRich(ctx,el,n,'title',nx,ny,scale)) {
        ctx.fillStyle = fc;
        ctx.font = `${n.italic ? 'italic ' : ''}${n.bold ? 'bold ' : ''}${fs}px ${ff}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        paintLetters(ctx,n,scale,n.title, nx + nw/2, ny + headerH/2);
      }

      // Body text
      if (n.text && !exportRich(ctx,el,n,'text',nx,ny,scale)) {
        const bodyTextEl = el.querySelector('.node-text');
        const computedColor = bodyTextEl ? getComputedStyle(bodyTextEl).color : fc;
        ctx.fillStyle = computedColor;
        ctx.font = `${n.italic ? 'italic ' : ''}${n.bold ? 'bold ' : ''}${fs}px ${ff}`;
        ctx.textAlign = n.textAlign || 'center';
        ctx.textBaseline = 'middle';
        const maxW = bodyTextEl.offsetWidth * scale;
        const left = nx + (bodyTextEl.offsetLeft + el.clientLeft) * scale;
        const x = left + (ctx.textAlign==='left' ? 0 : ctx.textAlign==='right' ? maxW : maxW/2);
        const y = ny + (bodyTextEl.offsetTop + el.clientTop + bodyTextEl.offsetHeight/2) * scale;
        wrapText(ctx, n.text, x, y, maxW, fs * 1.5);
      }
      } finally { if(n.cellLink)Sheets.paintLink(ctx,n,el,nx,ny,nw,nh,scale);ctx.restore(); Tasks.paint(ctx,n,el,nx,ny,nw,nh,scale,region,ox,oy,exportScale); }
    });

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y);
      ctx.arcTo(x+w, y, x+w, y+r, r); ctx.lineTo(x+w, y+h-r);
      ctx.arcTo(x+w, y+h, x+w-r, y+h, r); ctx.lineTo(x+r, y+h);
      ctx.arcTo(x, y+h, x, y+h-r, r); ctx.lineTo(x, y+r);
      ctx.arcTo(x, y, x+r, y, r); ctx.closePath();
    }
    function wrapText(ctx, text, cx, cy, maxW, lineH) {
      const lines = [];
      for (const paragraph of text.split(/\r?\n/)) {
        let line = '';
        for (const word of paragraph.split(' ')) {
          const test = line ? line + ' ' + word : word;
          if (line && ctx.measureText(test).width > maxW) {
            lines.push(line);
            line = word;
          } else line = test;
        }
        lines.push(line);
      }
      const totalH = lines.length * lineH;
      const startY = cy - totalH/2 + lineH/2;
      lines.forEach((l, i) => paintLetters(ctx,n,scale,l, cx, startY + i * lineH));
    }

    const project = (x, y) => ({ x: ox + x * scale, y: oy + y * scale });
    for (const stroke of pencilDrawings) if ((!options.only || options.only.has(stroke)) && stroke.layer === layer.id) {
      ctx.save();
      window.pageEditor?.clipCanvas(ctx,stroke,ox,oy,scale);
      renderStroke(ctx, stroke, project, scale);
      ctx.restore();
    }
  }

}

// ═══════════════════════════════════════════════
//  PENCIL TOOL — SOFT SMART LINES
// ═══════════════════════════════════════════════

function resizeDrawCanvas() {
  drawCanvas.width  = canvasWrap.clientWidth;
  drawCanvas.height = canvasWrap.clientHeight;
  redrawAllStrokes();
}

function worldToScreen(wx, wy) {
  return PalmCore.project(wx, wy, currentView());
}

const { normPts, distPtSeg, strokeBBox } = PalmCore;
function strokeHitsPoint(stroke, wx, wy) {
  return visibleNode(stroke) && PalmCore.strokeHitsPoint(stroke, wx, wy);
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
  const path=strokePath(stroke,project,zoom);
  if(!path) return;
  ctx.save();
  creativeInk(ctx,stroke,path,zoom);
  ctx.restore();
}
function strokePath(stroke,project,zoom) {
  const rawPts = stroke.points;
  if (!rawPts || !rawPts.length) return;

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

  if(stroke.style==='marker')return markerStroke(pts);
  if(isPaintBrush(stroke.style))return paintPaths(stroke,pts,zoom);
  if(pts.length===1){
    const dot=new Path2D();
    dot.arc(pts[0][0],pts[0][1],(stroke.size||4)*zoom/2,0,Math.PI*2);
    return dot;
  }
  const opts = getFreehandOptions(stroke.style || 'gel', stroke.size || 4, zoom);
  const outlinePts = getStroke(pts, opts);
  if (!outlinePts || outlinePts.length < 2) return;

  return new Path2D(outlineToPath(outlinePts));
}

// ─── Clear and redraw everything ───
function redrawAllStrokes(W=canvasWrap.clientWidth,H=canvasWrap.clientHeight) {
  if (drawCanvas.width !== W)  drawCanvas.width  = W;
  if (drawCanvas.height !== H) drawCanvas.height = H;
  drawCtx.clearRect(0, 0, W, H);

  drawInkLayers(W,H);
  if (pencilIsDrawing && pencilCurrentStroke) renderStroke(drawCtx, pencilCurrentStroke);
  drawStrokeSelectionHighlight();
}

// ─── Pencil state ───
let inkFrame = 0;
let pencilStyle = 'gel';
let _pfLastX = 0, _pfLastY = 0, _pfLastTime = 0;

// ─── Pencil start ───
function pencilSettings(){
  return pencilSubTool==='marker'?{...markerPrefs(),style:'marker'}:
    {color:pencilColor,size:pencilSize,style:pencilStyle};
}
function pencilPressure(dx,dy,dt){
  return Math.max(.05,Math.min(1,1-Math.hypot(dx,dy)/Math.max(1,dt)*2.5));
}
function pencilStart(e) {
  const r = canvasWrap.getBoundingClientRect();
  const wx = (e.clientX - r.left - viewX) / viewScale;
  const wy = (e.clientY - r.top  - viewY) / viewScale;
  pencilIsDrawing = true;
  _pfLastX = wx; _pfLastY = wy; _pfLastTime = performance.now();
  pencilCurrentStroke = {
    layer:activeLayer,
    points: [[wx, wy, 0.5]],
    ...pencilSettings(),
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
  const pressure = pencilPressure(wx-_pfLastX,wy-_pfLastY,dt);
  _pfLastX = wx; _pfLastY = wy; _pfLastTime = now;
  if(pencilCurrentStroke.style==='marker'&&e.shiftKey)pencilCurrentStroke.points.length=1;
  pencilCurrentStroke.points.push([wx, wy, pressure]);
  if (!inkFrame) inkFrame = requestAnimationFrame(()=>{
    inkFrame = 0;
    if (!pencilIsDrawing || !pencilCurrentStroke) return;
    drawCtx.clearRect(0,0,drawCanvas.width,drawCanvas.height);
    renderStroke(drawCtx,pencilCurrentStroke);
    drawStrokeSelectionHighlight();
  });
}

// ─── Pencil end: commit ───
function pencilEnd() {
  if (!pencilIsDrawing || !pencilCurrentStroke) return;
  pencilIsDrawing = false;
  if (pencilCurrentStroke.points.length >= 1) {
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
  document.getElementById('pencil-undo-stroke').style.opacity = editorHistory.canUndo ? '1' : '0.35';
  document.getElementById('pencil-redo-stroke').style.opacity = editorHistory.canRedo ? '1' : '0.35';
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
  if (e.button !== 0) return;
  e.stopPropagation(); e.preventDefault();
  if(drawingCard)return startCardStroke(e);
  if (pencilSubTool === 'erase') {
    eraserIsActive = true;
  } else {
    pencilStart(e);
  }
}, true);

document.addEventListener('mousemove', e => {
  if (currentTool !== 'pencil') return;

  const r = canvasWrap.getBoundingClientRect();
  const wx = (e.clientX - r.left - viewX) / viewScale;
  const wy = (e.clientY - r.top  - viewY) / viewScale;

  if (pencilSubTool === 'erase') {
    eraserCursorPos = { sx: e.clientX - r.left, sy: e.clientY - r.top, wx, wy };
    if (eraserIsActive && !drawingCard) {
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
  if(currentTool==='laser')setTool('pencil');
  pencilSubTool = t;
  document.getElementById('marker-toggle').setAttribute('aria-pressed',String(t==='marker'));
  document.getElementById('pencil-subtoolbar').classList.toggle('marking',t==='marker');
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
    if(currentTool==='laser'||currentTool==='pencil')setPencilSubTool('draw');
    pencilStyle = style;
    document.querySelectorAll('.pen-style-btn').forEach(function(b) {
      var active = b.id === 'pen-style-' + style;
      b.setAttribute('aria-pressed',String(active));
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
  if(drawingCard){
    if(drawingCard.ink?.length)commitCardInk(drawingCard,[]);
    return;
  }
  if (pencilDrawings.some(visibleNode)) protectTree('Limpeza dos traços');
  saveUndo();
  selectedStrokeIds.clear();
  pencilDrawings = pencilDrawings.filter(s => !visibleNode(s));
  redrawAllStrokes();
  updatePencilHistoryBtns();
});

// ═══════════════════════════════════════════════
//  CONTEXT MENU — PASTE FROM SYSTEM CLIPBOARD
// ═══════════════════════════════════════════════
// Only a random reference goes on the OS clipboard alongside the plain text.
// A second window retrieves the selection in memory from the originating tab.
const copyChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('palm-selection-v1'):null;
const pasteRequests=new Map();
if(copyChannel)copyChannel.onmessage=({data})=>{
  if(!data?.token)return;
  if(data.request&&clipboard?.token===data.token){
    copyChannel.postMessage({token:data.token,reply:data.request,selection:clipboard});
  }else if(data.reply)pasteRequests.get(data.reply)?.(data);
};
function resolveCopy(token){
  if(clipboard?.token===token)return Promise.resolve(clipboard);
  if(!copyChannel)return Promise.resolve(null);
  return new Promise(resolve=>{
    const request=crypto.randomUUID();
    const done=value=>{clearTimeout(timer);pasteRequests.delete(request);resolve(value)};
    const timer=setTimeout(()=>done(null),1500);
    pasteRequests.set(request,data=>{
      if(data.token===token&&data.selection?.token===token)done(data.selection);
    });
    copyChannel.postMessage({request,token});
  });
}
function clipboardToken(html){
  return html.match(/id=["']palm-copy-([a-f0-9-]{36})["']/i)?.[1];
}
function writeSelection(data){
  const previous=clipboard;
  copySelected();
  if(previous===clipboard)return false;
  const token=clipboard.token=crypto.randomUUID();
  const span=document.createElement('span');
  span.id='palm-copy-'+token;
  span.textContent=clipboard.nodes.map(n=>n.text||n.title).join('\n')||'Palm Tree';
  data.setData(treeClipboardType,token);
  data.setData('text/plain',span.textContent);
  data.setData('text/html',span.outerHTML);
  return true;
}
function pasteTarget(mode,client){
  return {mode,project:activeProject?.id,point:pastePoint(client),target:selection()[0]};
}
function deliverPaste(target,source,text,image){
  if(library.open||target.project!==activeProject?.id)return;
  const {mode,point,target:n}=target;
  if(mode==='content'){
    if(!n||nodes[n.id]!==n||selection().length!==1||selection()[0]!==n||n.sheet||n.chart||n.type==='junction'||n.tasks){
      PalmUI.notice('Selecione um nó ou texto para receber o conteúdo.');return;
    }
    if(source)text=source.nodes.map(item=>item.text||item.title||'').join('\n');
    if(!text){PalmUI.notice('Copie um texto primeiro.');return}
    saveUndo();
    const first=n.textRuns?.find(run=>run.start===0);
    n.text=text;
    if(first)n.textRuns=[{...first,end:text.length}];
    else delete n.textRuns;
    newTexts.delete(n);
    renderNode(n.id);renderWires();syncFrames();flashPaste([n]);scheduleDraft();return;
  }
  if(source){
    clipboard=source;
    pasteClipboard(false,30,null,true,null,mode,point);
    scheduleDraft();
  }else if(image)pasteImage(image,mode==='auto'?undefined:point,mode);
  else if(text){
    if((/^https?:\/\/\S+\.(png|jpg|jpeg|gif|webp|svg|bmp)(\?\S*)?$/i.test(text)||text.startsWith('data:image'))&&mode==='menu'){
      addBgImage(text.trim(),point.x,point.y);return;
    }
    const step=snapEnabled?Math.max(gridSize,snap(30)):30;
    const pos=freePasteOffset([{x:0,y:0}],snap(point.x-70),snap(point.y-20),step,step);
    const id=createNode(pos.x,pos.y,'Colado',text);
    clearSelection();selectNode(id);flashPaste([nodes[id]]);scheduleDraft();
  }
}
function routePaste(target,token,text,image){
  if(!token)return deliverPaste(target,null,text,image);
  if(clipboard?.token===token)return deliverPaste(target,clipboard,text);
  return resolveCopy(token).then(source=>{
    if(!source){PalmUI.notice('Cópia indisponível. Copie novamente na aba de origem.');return}
    deliverPaste(target,source,text);
  });
}
let nativePaste;
async function requestPaste(mode='auto',client){
  const target=pasteTarget(mode,client);
  if(window.palmDesktop?.workspace){
    nativePaste=target;
    setTimeout(()=>{if(nativePaste===target)nativePaste=null},1000);
    if(await palmDesktop.workspace('paste'))return;
    nativePaste=null;
  }
  try{
    const [item]=await navigator.clipboard.read();
    if(!item)return;
    const read=async type=>item.types.includes(type)?(await item.getType(type)).text():'';
    const token=clipboardToken(await read('text/html'));
    const image=item.types.find(type=>type.startsWith('image/'));
    return routePaste(target,token,await read('text/plain'),image&&await item.getType(image));
  }catch{
    PalmUI.notice('Autorize a leitura da área de transferência ou use Ctrl+V.');
  }
}
document.getElementById('ctx-paste-clipboard').onclick=()=>{
  hideCtxMenu();
  return requestPaste('menu',ctxMenuPos);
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

function addBgImage(src, x, y, w, h,mode='auto') {
  const projectId = activeProject?.id;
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
      if (activeProject?.id !== projectId) return;
      if (x == null && y == null) {
        const center = screenToWorld(canvasWrap.clientWidth / 2, canvasWrap.clientHeight / 2);
        x = center.x - iw / 2;
        y = center.y - ih / 2;
      }
      if(mode==='cursor'){x-=iw/2;y-=ih/2}
      else if(mode!=='origin')({x,y}=freePasteOffset([{x:0,y:0}],x,y));
      // saveUndo and all state mutations happen together, atomically
      saveUndo();
      const id = 'img' + (bgImageCounter++);
      const maxZ = bgImages.length > 0 ? Math.max(...bgImages.map(i => i.zIndex)) : 0;
      bgImages.push({ layer:activeLayer, id, src, x: x || 0, y: y || 0, w: iw, h: ih, borderRadius: 0, opacity: 100, zIndex: maxZ + 1, locked: false });
      renderBgImage(id);
      clearSelection();
      selectBgImage(id);
      flashPaste([bgImages.at(-1)]);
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
    clearSelection();
    selectBgImage(id);
  }
}

function renderBgImage(id,img=bgImages.find(i => i.id === id)) {
  if (!img) return;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'bg-image-el';
    viewportWatcher.observe(el);
    el.innerHTML = `
      <img decoding="async" alt="" draggable="false">
      <div class="img-resize-handle ir-nw" data-corner="nw" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-ne" data-corner="ne" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-sw" data-corner="sw" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-resize-handle ir-se" data-corner="se" title="Arrastar: livre | Shift+Arrastar: proporcional"></div>
      <div class="img-lock-badge" title="Trancar/Destrancar imagem"></div>
    `;
    el.insertAdjacentHTML('beforeend',portsHTML(id));
    el.querySelectorAll('.port').forEach(port=>port.addEventListener('mousedown',onPortMouseDown));
    el.querySelector('img').addEventListener('load',()=>{
      if(el.isConnected)updateImageSource(el,!el.classList.contains('offscreen'));
    });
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
  poseElement(el,img);
  el.style.opacity = img.opacity / 100;
  el.style.zIndex = depth(img) + Math.min(9997,img.zIndex || 0);
  el.style.visibility = visibleNode(img) ? '' : 'hidden';
  scheduleOrganization();
  const imgEl = el.querySelector('img');
  if(!el.picture&&!img.angle&&!img.factor){
    const far=(img.x+img.w)*viewScale+viewX < -200 || (img.y+img.h)*viewScale+viewY < -200 ||
      img.x*viewScale+viewX > gridCanvas.width+200 || img.y*viewScale+viewY > gridCanvas.height+200;
    if(far)el.classList.add('offscreen');
  }
  el.picture=img;
  updateImageSource(el,!el.classList.contains('offscreen'));
  imgEl.style.clipPath = Object.hasOwn(shapeMasks,img.mask)?shapeMasks[img.mask]:'';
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
      flashPaste([bgImages.at(-1)]);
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
        updateStatus();
        // Don't start dragging on ctrl+click
        return;
      }
      // If this image is NOT already part of the selection, select just it
      // If it IS already selected (part of multi-selection), keep all selected images
      if (!selectedBgImageIds.has(id)) {
        clearSelection();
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
  updateStatus();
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
  creativeEl('ip-mask').value=first.mask||'';
  document.getElementById('ip-border-radius').value = first.borderRadius;
  document.getElementById('ip-br-val').textContent = first.borderRadius;
  document.getElementById('ip-opacity').value = first.opacity;
  document.getElementById('ip-op-val').textContent = first.opacity;
  const lockBtn = document.getElementById('ip-lock');
  lockBtn.innerHTML = `<svg viewBox="0 0 14 14" fill="none"><rect x="3" y="6" width="8" height="7" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5 6V4a3 3 0 016 0v2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="9.5" r="1" fill="currentColor"/></svg> Trancar`;
  lockBtn.classList.remove('ip-lock-active');
  lockBtn.title='Trancar';lockBtn.setAttribute('aria-label',lockBtn.title);
}

function deselectBgImages() {
  const changed=selectedBgImageIds.size>0;
  selectedBgImageId = null;
  selectedBgImageIds.clear();
  bgImages.forEach(img => {
    const el = document.getElementById(img.id);
    if (el) el.classList.remove('img-selected');
  });
  imgPanel.classList.remove('visible');
  if(changed)window.syncWorkspace?.([...selectedNodeIds].map(id=>nodes[id]).filter(Boolean));
}

function showImgPanel(id) {
  const img = bgImages.find(i => i.id === id);
  if (!img) return;
  imgPanel.classList.add('visible');
  creativeEl('ip-mask').value=img.mask||'';
  document.getElementById('ip-border-radius').value = img.borderRadius;
  document.getElementById('ip-br-val').textContent = img.borderRadius;
  document.getElementById('ip-opacity').value = img.opacity;
  document.getElementById('ip-op-val').textContent = img.opacity;
  // Update lock button state
  const lockBtn = document.getElementById('ip-lock');
  lockBtn.title=img.locked?'Destrancar':'Trancar';
  lockBtn.setAttribute('aria-label',lockBtn.title);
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
    let dx = (e.clientX - bgImgDragStartX) / viewScale;
    let dy = (e.clientY - bgImgDragStartY) / viewScale;
    // Move ALL selected images together
    scheduleOrganization();
    const idsToMove = Object.keys(bgImgDragOrigins).length > 0
      ? Object.keys(bgImgDragOrigins)
      : [selectedBgImageId];
    [dx,dy]=smartMove(bgImages.filter(n=>idsToMove.includes(n.id)),dx,dy,e);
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
    const {x:dx,y:dy}=PalmCore.turn({x:(e.clientX-bgImgResizeStartX)/viewScale,y:(e.clientY-bgImgResizeStartY)/viewScale},img,true);
    const MIN = 40;
    const ar = bgImgAspectRatio; // w/h original

    const west=bgImgResizeCorner.includes('w'),north=bgImgResizeCorner.includes('n');
    const base={x:bgImgResizeOrigX,y:bgImgResizeOrigY,w:bgImgResizeOrigW,h:bgImgResizeOrigH};
    const dw=west?-dx:dx,dh=north?-dy:dy;
    let standard=false;
    if(proportional){
      img.w=Math.max(MIN,base.w+(Math.abs(dx)>=Math.abs(dy)?dw:dh*ar));
      img.h=img.w/ar;
    }else{
      const size=standardSize(img);
      const result=size?magneticSize(img,e,base.w+dw,base.h+dh,west,north,false,base):{w:base.w+dw,h:base.h+dh};
      img.w=Math.max(MIN,result.w);
      img.h=Math.max(MIN,result.h);
      standard=result.standard&&img.w===result.w&&img.h===result.h;
    }
    img.x=base.x+(west?base.w-img.w:0);
    img.y=base.y+(north?base.h-img.h:0);
    anchorResize(img,base.x,base.y,base.w,base.h,bgImgResizeCorner);
    resizeHint(e,img,[img],undefined,!proportional,standard);
    renderBgImage(selectedBgImageId);
  }
  if ((bgImgDragging || bgImgResizing) && wires.length) {
    refreshWireGeometry(bgImgResizing ? [selectedBgImageId] : [...selectedBgImageIds,selectedBgImageId]);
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
  updateImageSource(el,true);

  // Dimensões do elemento expandido = originalW × originalH
  const fullW = imgObj.w/(imgObj.cropRegion?.rw || 1);
  const fullH = imgObj.h/(imgObj.cropRegion?.rh || 1);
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
  const offset=PalmCore.turn({x:(fullW-imgObj.w)/2-frameX,y:(fullH-imgObj.h)/2-frameY},imgObj);
  el.style.left=(imgObj.x+(imgObj.w-fullW)/2+offset.x)+'px';
  el.style.top=(imgObj.y+(imgObj.h-fullH)/2+offset.y)+'px';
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
  boardPreviews.refresh();
  cropImageId = null; cropDragH = null; cropDragStart = null;
  _cropFullW = 0; _cropFullH = 0; _cropOffX = 0; _cropOffY = 0;
}

function _applyCrop() {
  if (!cropImageId || cropR.w < MIN_CROP || cropR.h < MIN_CROP) { exitCropMode(); return; }
  const imgObj = bgImages.find(i => i.id === cropImageId);
  if (!imgObj) { exitCropMode(); return; }

  const fullW = _cropFullW, fullH = _cropFullH;
  const savedId = cropImageId, savedR = {...cropR};
  const offset=PalmCore.turn({x:savedR.x-_cropOffX+(savedR.w-imgObj.w)/2,
    y:savedR.y-_cropOffY+(savedR.h-imgObj.h)/2},imgObj);
  const elPos={x:imgObj.x+(imgObj.w-savedR.w)/2+offset.x,y:imgObj.y+(imgObj.h-savedR.h)/2+offset.y};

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
      obj.x   = elPos.x;
      obj.y   = elPos.y;
    }
    renderBgImage(savedId);
    updateWires();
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
  const {x:dx,y:dy}=PalmCore.turn({x:(e.clientX-cropDragStart.cx)/viewScale,
    y:(e.clientY-cropDragStart.cy)/viewScale},wireEndpoint(cropImageId),true);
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
const imageInput = document.getElementById('image-file-input');
const imageNotice = document.getElementById('image-notice');
let imageNoticeTimer;
function notifyImages(message) {
  clearTimeout(imageNoticeTimer);
  imageNotice.textContent = message;
  imageNoticeTimer = setTimeout(() => { imageNotice.textContent = ''; }, 4200);
}

async function readBoardImage(file) {
  if (!file.size || !/^image\/[\w.+-]+$/i.test(file.type)) throw Error('Formato inválido');
  const src = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reader.onabort = reject;
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = src;
  await image.decode();
  const {naturalWidth:w,naturalHeight:h} = image;
  if (!w || !h) throw Error('Imagem sem dimensões');
  const scale = Math.min(1,600 / Math.max(w,h));
  return {src,w:w*scale,h:h*scale};
}

async function insertBoardImages(files,center) {
  if (!files.length || library.open) return;
  const tree = nodes, layer = activeLayer;
  const validTarget = () => tree === nodes && !library.open && layers.some(l => l.id === layer);
  const items = [];
  // Decode sequentially to limit peak memory and preserve the file order.
  for (const file of files) {
    if (!validTarget()) return;
    try { items.push(await readBoardImage(file)); }
    catch { /* Skip unreadable files without losing the rest of the batch. */ }
  }
  if (!validTarget()) return;
  if (items.length !== files.length) {
    notifyImages(items.length ? 'Imagens inseridas: '+items.length+' de '+files.length+'. Arquivos inválidos foram ignorados.' :
      'Nenhuma imagem válida. Confira o formato dos arquivos.');
  }
  if (!items.length) return;

  const cols = Math.ceil(Math.sqrt(items.length)), rows = Math.ceil(items.length / cols);
  const width = Math.max(...items.map(i=>i.w)), height = Math.max(...items.map(i=>i.h));
  const gap = Math.min(20,canvasWrap.clientWidth/(4*cols),canvasWrap.clientHeight/(4*rows)) / viewScale;
  const scale = items.length === 1 ? 1 : Math.min(1,
    Math.max(1,canvasWrap.clientWidth*.85/viewScale-(cols-1)*gap)/(cols*width),
    Math.max(1,canvasWrap.clientHeight*.85/viewScale-(rows-1)*gap)/(rows*height));
  let zIndex = bgImages.reduce((z,item)=>Math.max(z,item.zIndex || 0),0);
  saveUndo();
  items.forEach((item,index) => {
    const row = Math.floor(index / cols);
    const rowSize = Math.min(cols,items.length-row*cols);
    item.w *= scale;
    item.h *= scale;
    Object.assign(item,{
      layer,id:'img'+bgImageCounter++,zIndex:++zIndex,borderRadius:0,opacity:100,locked:false,
      x:center.x+(index%cols-(rowSize-1)/2)*(width*scale+gap)-item.w/2,
      y:center.y+(row-(rows-1)/2)*(height*scale+gap)-item.h/2
    });
    bgImages.push(item);
    renderBgImage(item.id);
  });
  selectMembers(items);
  if (selectedBgImageIds.size > 1) showImgPanelMulti();
  scheduleDraft();
}

imageInput.addEventListener('change', () => {
  const files = Array.from(imageInput.files);
  imageInput.value = '';
  insertBoardImages(files,screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2));
});

// Only capture OS file drops. Components and other internal drags keep their handlers.
function boardFiles(e) {
  return e.dataTransfer?.types.includes('Files') && !e.target.closest('dialog');
}
canvasWrap.addEventListener('dragover',e => {
  if (!boardFiles(e)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  canvasWrap.classList.add('image-drop');
},true);
function clearImageDrop() { canvasWrap.classList.remove('image-drop'); }
canvasWrap.addEventListener('dragleave',e => {
  if (!canvasWrap.contains(e.relatedTarget)) clearImageDrop();
});
window.addEventListener('dragend',clearImageDrop);
window.addEventListener('blur',clearImageDrop);
canvasWrap.addEventListener('drop',e => {
  clearImageDrop();
  if (!boardFiles(e)) return;
  e.preventDefault();
  e.stopPropagation();
  const rect = canvasWrap.getBoundingClientRect();
  insertBoardImages(Array.from(e.dataTransfer.files),screenToWorld(e.clientX-rect.left,e.clientY-rect.top));
},true);

// Let the browser deliver the actual clipboard data before choosing what to paste.
const treeClipboardType = 'application/x-palm-tree-selection';
function clipboardInEditor(e) {
  return !library.open && !e.defaultPrevented && !e.target.isContentEditable &&
    !e.target.closest('input,textarea,select,dialog');
}

document.addEventListener('copy', e => {
  if (!clipboardInEditor(e) || !e.clipboardData) return;
  if(writeSelection(e.clipboardData))e.preventDefault();
});

function pasteImage(blob, position,mode) {
  const projectId = activeProject?.id;
  const reader = new FileReader();
  reader.onload = () => {
    if (library.open || activeProject?.id !== projectId) return;
    addBgImage(reader.result, position?.x, position?.y,undefined,undefined,mode);
  };
  reader.readAsDataURL(blob);
}

document.addEventListener('paste', e => {
  if (library.open || e.defaultPrevented || !e.clipboardData ||
      e.target.closest('input,textarea,select,dialog')) return;
  const data = e.clipboardData;
  const image = Array.from(data.files).find(file => file.type.startsWith('image/'));
  const target=nativePaste;
  nativePaste=null;
  if(!target&&!clipboardInEditor(e)&&!image)return;
  const token=data.getData(treeClipboardType)||clipboardToken(data.getData('text/html'));
  if(!target&&!image&&!token&&!data.getData('text/plain'))return;
  e.preventDefault();
  routePaste(target||pasteTarget('auto'),token,data.getData('text/plain'),image);
});
const wireTools=document.getElementById('wire-tools');
function selectedConnections() {
  return wires.filter(w=>selectedWireIds.has(w.id) && visibleWire(w));
}
function syncWireTools() {
  const targets=selectedConnections();
  syncVectorStyle(targets);
  document.getElementById('wire-count').textContent=targets.length;
  for (const button of wireTools.querySelectorAll('[data-property]')) {
    const key=button.dataset.property;
    const matches=targets.filter(w=>String(w[key] || '')===button.value).length;
    button.classList.toggle('active',matches===targets.length && matches>0);
    button.setAttribute('aria-pressed',matches===0?'false':matches===targets.length?'true':'mixed');
  }
}
function updateStatus() {
  syncPrecision();
  const cards = [...selectedNodeIds].map(id=>nodes[id]).filter(n=>n && n.type !== 'junction');
  const nodeGroup = document.querySelector('.tb-node');
  const format = document.querySelector('.tb-format');
  document.getElementById('context-bar').classList.toggle('sheet-selected',cards.some(n=>n.sheet));
  const alignable = cards.some(canAlign);
  const formatted=cards.some(n=>!iconKinds.has(n.figure));
  syncCreative(cards.length===1?cards[0]:null);
  TreeCharts.syncButtons(cards.length===1?cards[0]:null);
  const plain = cards.some(n=>!n.figure);
  const appearance = cards.some(n=>n.figure !== 'text');
  const title = document.getElementById('toggle-title').parentElement;
  const showWires=selectedWireIds.size>0 && wires.some(w=>selectedWireIds.has(w.id) && visibleWire(w));
  if (wireTools.hidden !== !showWires || alignmentBox.hidden !== !alignable || format.hidden !== !formatted || nodeGroup.hidden !== !appearance || title.hidden !== !plain) {
    wireTools.hidden = !showWires;
    alignmentBox.hidden = !alignable;
    format.hidden = !formatted;
    nodeGroup.hidden = !appearance;
    for (const key of ['node-header-color','node-bar-color','toggle-title'])
      document.getElementById(key).parentElement.hidden = !plain;
  }
  drawVectorControls();
  if(!showWires&&wireHover&&!linkPreview){wireHover=null;renderWires()}
  if (showWires) syncWireTools();
  if (alignable) syncAlignment();
  Sheets.syncWrap();
  syncItalic();
  const selected=selection();
  window.syncWorkspace?.(cards,selected);
  scheduleOrganization();
  document.getElementById('st-nodes').textContent = Object.keys(nodes).length;
  document.getElementById('st-wires').textContent = wires.length;
  document.getElementById('st-sel').textContent = selected.filter(n=>!n.free).length + selectedWireIds.size;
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
  createNode(w.x - 70, w.y - 20, 'Nó 1', '', undefined, undefined, undefined, undefined, true);
  clearSelection();
  editorHistory.reset();
}

window.addEventListener('resize', () => { nodeViewport.sync(); wireViewport.sync(); drawGrid(); resizeDrawCanvas(); });
const nameField = document.getElementById('tree-name');
const pattern = document.getElementById('pattern');
const gridField = document.getElementById('grid-size-input');
const snapButton = document.getElementById('btn-grid-toggle');
function storeGrid() {
  try {
    localStorage.setItem('palm-grid', JSON.stringify({mode: pattern.value, gridSize, snapEnabled, adaptiveGrid, gridOpacity, gridColor, snapDefault, guides:precEl('smart-guides').checked}));
  } catch { /* Continue editing when browser storage is disabled. */ }
}
try {
  const prefs = JSON.parse(localStorage.getItem('palm-grid'));
  if (prefs) {
    pattern.value = prefs.mode;
    if (!['dots','squares','lines','none'].includes(pattern.value)) pattern.value = 'dots';
    if (prefs.gridSize >= 10 && prefs.gridSize <= 80) gridSize = Number(prefs.gridSize);
    snapEnabled = prefs.snapEnabled !== false;
    adaptiveGrid=prefs.adaptiveGrid!==false;
    snapDefault=prefs.snapDefault!==false;
    precEl('smart-guides').checked=prefs.guides!==false;
    if(typeof prefs.gridColor==="string"&&/^#[0-9a-f]{6}$/i.test(prefs.gridColor))gridColor=prefs.gridColor;
    if(Number.isFinite(prefs.gridOpacity))gridOpacity=Math.max(0,Math.min(100,prefs.gridOpacity));
  }
} catch { /* Keep defaults. */ }
gridField.value = gridSize;
snapButton.classList.toggle('active', snapEnabled);
const gridMenu = document.getElementById('grid-menu');
const gridOptions = document.getElementById('grid-options');
const gridSwatch=precEl('grid-color');
function syncGridColor(){
  gridSwatch.dataset.value=gridSwatch.style.background=gridColor??defaultGridColor();
}
gridSwatch.previewColor=color=>{
  gridPreview=color;
  drawGrid();
};
gridSwatch.commitDraft=color=>{
  gridColor=color;
  syncGridColor();drawGrid();storeGrid();
};
function syncGridSettings(){
  gridField.value=gridSize;
  snapButton.classList.toggle('active',snapEnabled);
  precEl('grid-snap').checked=snapEnabled;
  precEl('grid-guides').checked=precEl('smart-guides').checked;
  precEl('grid-adaptive').checked=adaptiveGrid;
  precEl('grid-default').checked=snapDefault;
  precEl('grid-opacity').value=gridOpacity;
  precEl('grid-percent').value=gridOpacity+'%';
}
syncGridSettings();
gridOptions.addEventListener('keydown',e=>e.stopPropagation());
precEl('smart-guides').addEventListener('change',()=>{syncGridSettings();storeGrid()});
gridOptions.addEventListener('input',e=>{
  if(e.target===gridField)return;
  snapEnabled=precEl('grid-snap').checked;
  adaptiveGrid=precEl('grid-adaptive').checked;
  snapDefault=precEl('grid-default').checked;
  gridOpacity=precEl('grid-opacity').valueAsNumber;
  precEl('smart-guides').checked=precEl('grid-guides').checked;
  syncGridSettings();drawGrid();storeGrid();
});
precEl('grid-reset').onclick=()=>{
  gridColor=gridPreview=null;gridSize=20;gridOpacity=40;pattern.value='dots';
  adaptiveGrid=snapEnabled=snapDefault=precEl('smart-guides').checked=true;
  syncGridSettings();syncGridMenu();drawGrid();storeGrid();
};
const contextAlign=document.getElementById('context-align');
const contextRow=document.getElementById('context-row');
try {
  const saved=localStorage.getItem('palm.contextAlign');
  if(['left','center','right'].includes(saved))contextAlign.value=saved;
} catch { /* Use the centered layout if storage is unavailable. */ }
contextRow.dataset.align=contextAlign.value;
contextAlign.onchange=()=>{
  contextRow.dataset.align=contextAlign.value;
  try {localStorage.setItem('palm.contextAlign',contextAlign.value)} catch {}
};
// An explicit preview link can demonstrate motion even on reduced-motion devices.
const motionMode = document.getElementById('motion-mode');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const previewURL = new URL(location.href);
const forceMotion = previewURL.searchParams.get('motion') === 'on';
try {
  const saved = localStorage.getItem('palm-motion');
  if (['auto','on','off'].includes(saved)) motionMode.value = saved;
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
  syncGridColor();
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
  gridOptions.style.top = Math.max(4,rect.top-gridOptions.offsetHeight-6)+'px';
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
  if(!visible) openPrecision(false);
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
  openPrecision(false);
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
      viewX = canvasWrap.clientWidth / 2 - (n.x + localRect(n).w / 2) * viewScale;
      viewY = canvasWrap.clientHeight / 2 - (n.y + localRect(n).h / 2) * viewScale;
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

  // Preview free text without changing the Tree or undo history.
  let pendingColor = null;
  function sheetColorKey(){
    return ({'font-color':'fontColor','node-bg-color':'bg','node-border-color':'border'})[currentTarget?.id];
  }
  function editingFreeText() {
    if(sheetColorKey()&&Sheets.current())return true;
    return currentTarget?.id==='font-color' && selectedNodeIds.size>0 &&
      (!!richSelection() || [...selectedNodeIds].every(id=>nodes[id]?.figure==='text'));
  }
  function deferColorCommit() {
    return !!currentTarget?.previewColor || editingFreeText();
  }
  function previewTextColor(color) {
    if(currentTarget?.previewColor)return currentTarget.previewColor(color);
    const key=({'font-color':'fontColor','node-bg-color':'color','node-border-color':'border','node-bar-color':'bar','node-header-color':'headerColor'})[currentTarget?.id];
    if(key==='color'||key==='border'){
      for(const id of selectedNodeIds){
        const n=nodes[id],svg=document.getElementById(id)?.querySelector(':scope > svg');
        if(!svg||!n?.figure||n.figure==='text')continue;
        if(iconKinds.has(n.figure)){
          if(key==='color')svg.style.stroke=color??n.color;
        }else if(key==='border')svg.style.stroke=color??n.border;
        else{
          if(staged(n.figure))svg.querySelectorAll('[data-band]').forEach(b=>b.style.fill=color==null?n.stageColors?.[b.dataset.band]||'':'');
          const fill=svg.querySelector('linearGradient');
          svg.style.fill=color??(fill?'url(#'+fill.id+')':n.color);
        }
      }
    }
    if(key&&key!=='bar')TreeCharts.preview(key,color);
    else TreeCharts.previewColor(currentTarget,color);
    if(sheetColorKey()&&Sheets.preview(sheetColorKey(),color))return;
    if (!editingFreeText()) return;
    if (previewRich('fontColor',color)) return;
    for (const id of selectedNodeIds) {
      const field=document.getElementById(id)?.querySelector('.node-text');
      if (field) field.style.color=color ?? nodes[id].fontColor ?? defaultText.fontColor;
    }
  }
  function bindColorPreview(el,color) {
    el.onmouseenter=()=>previewTextColor(color);
    el.onmouseleave=()=>previewTextColor(pendingColor);
  }
  function choosePreset(ev,color,recent) {
    // Keep a nested palette open through pointerup so the browser doesn't
    // interpret the release as an outside click on the gradient editor.
    if(ev.type==='mousedown'&&currentTarget?.commitDraft){
      ev.preventDefault();
      return;
    }
    if(ev.type==='click'&&!currentTarget?.commitDraft)return;
    ev.stopPropagation();
    ev.preventDefault();
    setHex(color);
    applyColor(color);
    if (deferColorCommit()) closePicker();
    else if (!recent) addRecent(color);
  }

  // Build presets
  PRESETS.forEach(c => {
    const d = document.createElement('div');
    d.className = 'cp-preset';
    d.style.background = c;
    d.title = c;
    bindColorPreview(d,c);
    d.onmousedown=d.onclick=ev=>choosePreset(ev,c,false);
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
      bindColorPreview(d,c);
      d.onmousedown=d.onclick=ev=>choosePreset(ev,c,true);
      recentsEl.appendChild(d);
    });
  }

  function addRecent(color) {
    color = color.toUpperCase();
    recentColors = recentColors.filter(c => c !== color);
    recentColors.unshift(color);
    if (recentColors.length > MAX_RECENTS) recentColors = recentColors.slice(0, MAX_RECENTS);
    renderRecents();
    if (currentTarget && popup.classList.contains('cp-visible')) positionPopup(currentTarget);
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

  const transparent = document.getElementById('cp-transparent');
  let recorded = false;
  function showColor(color) {
    const clear = color === 'transparent';
    transparent.setAttribute('aria-pressed',String(clear));
    hexInput.value = clear ? '' : color;
    hexInput.placeholder = clear ? 'Sem cor' : '#000000';
    preview.dataset.value = color;
    preview.style.background = color;
  }
  bindColorPreview(transparent,'transparent');
  transparent.onclick = () => {
    applyColor('transparent');
    closePicker();
  };

  function setHex(hex) {
    const hsv = hexToHsv(hex);
    if (!hsv) return;
    hue = hsv.h; sat = hsv.s; val = hsv.v;
    drawGradient();
    drawHueThumb();
    showColor(hsvToHex(hue, sat, val).toUpperCase());
  }

  function applyColor(color = hsvToHex(hue, sat, val).toUpperCase()) {
    if (deferColorCommit()) {
      pendingColor=color;
      showColor(color);
      previewTextColor(color);
      return;
    }
    commitColor(color);
  }
  function commitColor(color) {
    showColor(color);
    // A draft owns its undo boundary when the containing editor is applied.
    if(currentTarget?.commitDraft)return currentTarget.commitDraft(color);
    if (currentTarget) {
      if (currentTarget.id==='font-color' && selectedNodeIds.size) {
        changeRich({fontColor:color});
        cpSetSwatch('font-color',color);
        return;
      }
      // A mixed range can already have this color in its first cell.
      const replacingGradient=currentTarget.id==='node-bg-color'&&[...selectedNodeIds].some(id=>nodes[id]?.gradient||nodes[id]?.stageColors?.some(Boolean));
      if (!replacingGradient && currentTarget.dataset.value === color && !currentTarget.dataset.mixed && !(sheetColorKey()&&Sheets.current())) return;
      if (!['pencil-color','laser-color','marker-color'].includes(currentTarget.id) && !recorded) {
        saveUndo();
        recorded = true;
      }
      currentTarget.style.background = color;
      currentTarget.dataset.value = color;
      currentTarget.dispatchEvent(new CustomEvent('cp-change', { detail: color, bubbles: true }));
    }
  }

  function closePicker(cancel=false) {
    if (!popup.classList.contains('cp-visible')) return;
    draggingGrad=draggingHue=false;
    previewTextColor(null);
    if (pendingColor && !cancel) commitColor(pendingColor);
    pendingColor=null;
    previewTextColor(null);
    // Save current color to recents on close
    if (!cancel && currentTarget && currentTarget.dataset.value !== 'transparent')
      addRecent(currentTarget.dataset.value);
    popup.classList.remove('cp-visible');
    if(popup.hasAttribute('popover')){
      if(popup.matches(':popover-open'))popup.hidePopover();
      popup.removeAttribute('popover');
    }
    if(popup.closest('#studio'))document.body.append(popup);
    if (currentTarget?.id==='font-color') resumeText();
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
    sat = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    val = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
    drawGradient();
    applyColor();
  }

  hueWrap.addEventListener('mousedown', e => { draggingHue = true; updateHue(e); });
  function updateHue(e) {
    const r = hueWrap.getBoundingClientRect();
    hue = Math.max(0, Math.min(360, ((e.clientX - r.left) / r.width) * 360));
    drawGradient();
    drawHueThumb();
    applyColor();
  }

  // Hex input
  hexInput.addEventListener('input', function() {
    let v = this.value.replace(/[^0-9a-fA-F#]/g,'');
    if (!v.startsWith('#')) v = '#' + v;
    this.value = v.toUpperCase();
    if (/^#[0-9a-f]{6}$/i.test(v)) { setHex(v); applyColor(v.toUpperCase()); }
    else if (deferColorCommit()) { pendingColor=null; previewTextColor(null); }
  });
  hexInput.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); closePicker(); }
    if (e.key === 'Escape') { closePicker(true); }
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
        if (deferColorCommit()) closePicker();
        else addRecent(hex);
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
    closePicker();
    recorded = false;
    currentTarget = swatchEl;
    transparent.hidden=swatchEl.dataset.opaque==='true';
    const color = swatchEl.dataset.value || '#ffffff';
    if (color === 'transparent') showColor(color);
    else setHex(color);
    renderRecents();
    popup.classList.add('cp-visible');
    const modal=swatchEl.closest('#studio:modal');
    if(modal)modal.append(popup);
    if(modal||swatchEl.closest(':popover-open')){
      popup.popover='auto';
      popup.showPopover({source:swatchEl});
    }
    positionPopup(swatchEl);
  }

  function positionPopup(el) {
    popup.style.zoom = 1;
    const ratio = Math.min(1,(innerHeight-16)/popup.offsetHeight,(innerWidth-16)/popup.offsetWidth);
    popup.style.zoom = ratio;
    const r = el.getBoundingClientRect();
    const pw=popup.offsetWidth*ratio, ph=popup.offsetHeight*ratio;
    let x = r.left, y = r.bottom + 6;
    if (x + pw > window.innerWidth  - 8) x = window.innerWidth  - pw - 8;
    if (y + ph > window.innerHeight - 8) y = r.top - ph - 6;
    const parent=el.closest(':popover-open')?.getBoundingClientRect();
    if(parent){
      if(parent.left>=pw+14){x=parent.left-pw-6;y=parent.top}
      else if(parent.right+pw+14<=innerWidth){x=parent.right+6;y=parent.top}
      y=Math.min(y,innerHeight-ph-8);
    }
    if (x < 8) x = 8;
    if (y < 8) y = 8;
    popup.style.left = x/ratio + 'px';
    popup.style.top = y/ratio + 'px';
  }

  // Os painéis podem criar amostras depois da inicialização do editor.
  window.cpBindSwatch = el => {
    el.addEventListener('click', e => { e.stopPropagation(); openPicker(el); });
  };
  document.querySelectorAll('.cp-swatch').forEach(window.cpBindSwatch);
  window.cpCancelWithin = container => {
    if(!currentTarget||!container.contains(currentTarget))return false;
    closePicker(true);
    return true;
  };

  document.getElementById('cell-bar').addEventListener('sheet-before-finish',()=>{
    if(document.activeElement===sizeInput)sizeInput.blur();
    if(sheetColorKey())closePicker();
  });

  // Close when clicking outside (mousedown so it fires before any other handler)
  document.addEventListener('mousedown', e => {
    if (!popup.classList.contains('cp-visible')) return;
    if (popup.contains(e.target)) return;
    if (e.target.classList.contains('cp-swatch')) return;
    closePicker();
  }, true);

  // Keep typing in the same field, committing a custom color first.
  document.addEventListener('beforeinput', e=>{
    if (editingFreeText() && e.target.matches('.node-text')) closePicker();
  },true);
  document.addEventListener('keydown', e=>{
    if (!editingFreeText() || !e.target.matches('.node-text')) return;
    if (e.key!=='Escape' && e.key!=='Enter') return;
    e.preventDefault();
    e.stopPropagation();
    closePicker(e.key==='Escape');
  },true);

  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&popup.matches(':popover-open')){
      e.preventDefault();e.stopPropagation();
      const swatch=currentTarget;
      closePicker(true);swatch?.focus({preventScroll:true});
    }
  },true);
  // Also close on Escape globally
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && popup.classList.contains('cp-visible')) closePicker(true);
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


const draftIndicator = document.getElementById('draft-status');
let draftDB, draftState, draftView, draftName, draftTimer, draftDeadline;
let writing = false;
function draftStatus(message, state = 'pending') {
  if(draftIndicator.dataset.state===state && draftIndicator.textContent===message)return;
  draftIndicator.textContent = message;
  draftIndicator.title = state==='error' ? message+' · Baixar cópia local em JSON' : message;
  draftIndicator.setAttribute('aria-label',draftIndicator.title);
  draftIndicator.setAttribute('role',state==='error'?'button':'status');
  draftIndicator.dataset.state = state;
}
draftIndicator.onclick=()=>{
  if(draftIndicator.dataset.state==='error')saveJSON(false);
};
draftIndicator.onkeydown=e=>{
  if(draftIndicator.dataset.state==='error'&&['Enter',' '].includes(e.key)){
    e.preventDefault();
    e.stopPropagation();
    draftIndicator.click();
  }
};
function currentView() {
  return [viewX, viewY, viewScale];
}
// Only a known camera gesture may reuse a confirmed content revision.
// Manual saves, tab changes and imports always inspect the live document.
let contentRevision=0;
function scheduleDraft(event) {
  if ((event?.type==='wheel' && canvasWrap.contains(event.target)) ||
      (event?.type==='pointerup' && isPanning)) return scheduleViewDraft();
  contentRevision++;
  window.pageEditor?.changed();
  Sheets.refreshLinks();
  scheduleViewDraft();
}
let idleDraft=null;
function cancelIdleDraft(){
  if(idleDraft!==null)cancelIdleCallback(idleDraft);
  idleDraft=null;
}
function scheduleViewDraft() {
  if (!draftDB || library.open) return;
  if (draftIndicator.dataset.state !== "error") draftStatus("Verificando alterações…");
  clearTimeout(draftTimer);
  cancelIdleDraft();
  draftTimer = setTimeout(()=>{
    if(!window.requestIdleCallback)return autoDraft();
    idleDraft=requestIdleCallback(()=>{idleDraft=null;autoDraft()},{timeout:200});
  },450);
  draftDeadline ??= setTimeout(autoDraft, 3000);
}
function autoDraft(){return writeDraft(false,true)}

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
  ['route', 'orthogonal', 'Linha ortogonal (90°)', 'M3 19V12H21V5'],
  ['route','smart','Desviar de obstáculos','M3 17H7V5H17V17H21M10 13H14V17H10Z'],
  ['route','smartCurve','Desviar de obstáculos em curva','M2 17C8 17 5 5 12 5S16 17 22 17M10 13H14V17H10Z'],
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
function previewWireOption(button,key,value,targets){
  function start(){
    const list=targets();
    if(!list.length)return;
    wireHover={button,key,ids:new Set(list.map(w=>w.id)),value:key==='dashed'?!list.every(w=>w.dashed):value};
    renderWires();
  }
  function stop(){
    if(wireHover?.button!==button)return;
    wireHover=null;renderWires();
  }
  button.onmouseenter=start;
  button.onmouseleave=button.onblur=stop;
  button.onfocus=()=>{if(button.matches(':focus-visible'))start()};
  button.addEventListener('click',stop,true);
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
  previewWireOption(button,key,value,()=>linkPreview?[linkPreview]:[]);
  linkTools.append(button);

  // Apply only the chosen property, preserving individual captions and other styles.
  const quick=button.cloneNode(true);
  quick.className='tb-btn';
  quick.dataset.property=key;
  quick.dataset.tip=title;
  quick.value=value;
  quick.setAttribute('aria-label',title+' nas conexões selecionadas');
  quick.onclick=()=>{
    const targets=selectedConnections();
    const next=key==='dashed' ? !targets.every(w=>w.dashed) : value;
    if (!targets.some(w=>(w[key] || '')!==(next || ''))) return;
    saveUndo();
    for (const w of targets) w[key]=next;
    rememberVectorStyle(targets,{[key]:next});
    renderWires();
    syncWireTools();
    scheduleDraft();
  };
  previewWireOption(quick,key,value,selectedConnections);
  wireTools.append(quick);
});
function wireInViewport(w,view) {
  const path=document.getElementById('w'+w.id);
  if (!path || !visibleWire(w)) return false;
  const box=path.getBoundingClientRect();
  if (box.right<view.left || box.left>view.right || box.bottom<view.top || box.top>view.bottom) return false;
  if (box.left>=view.left && box.right<=view.right && box.top>=view.top && box.bottom<=view.bottom) return true;

  // A bounding box can overlap a corner even when the actual curve misses it.
  // No point on a subpath is farther from its midpoint than half its length.
  const matrix=path.getScreenCTM();
  if (!matrix) return false;
  function intersects(start,end) {
    const mid=(start+end)/2;
    const {x,y}=path.getPointAtLength(mid).matrixTransform(matrix);
    const distance=Math.hypot(Math.max(view.left-x,0,x-view.right),Math.max(view.top-y,0,y-view.bottom));
    if (distance===0) return true;
    const radius=(end-mid)*viewScale;
    if (distance>radius) return false;
    if (radius<0.25) return true;
    return intersects(start,mid) || intersects(mid,end);
  }
  return intersects(0,path.getTotalLength());
}
document.getElementById('wire-all').onclick=()=>{
  const view=canvasWrap.getBoundingClientRect();
  const inView=wires.filter(w=>wireInViewport(w,view));
  clearSelection();
  for (const w of inView) selectedWireIds.add(w.id);
  renderWires();
  updateStatus();
};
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
  wireHover=null;
  const wire = wires.find(w => w.id === linkPreview?.id);
  if (wire && ['label','direction','route','dashed'].some(k => (wire[k] || '') !== (linkPreview[k] || ''))) {
    saveUndo();
    Object.assign(wire, linkPreview);
    rememberVectorStyle([wire],wireStyle(wire));
    scheduleDraft();
  }
  linkPreview = null;
  renderWires();
  updateStatus();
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
  // SVG order is shaft, hit target, arrowheads, label. Keep those elements
  // mounted while dragging and only change their geometry.
  const group=ctx?null:path.parentNode;
  let next=group?.children[2];
  function removeRest(){
    while(next){
      const old=next;
      next=old.nextElementSibling;
      old.remove();
    }
  }
  const length=(w.direction || w.label) ? path.getTotalLength() : 0;
  if(group && (!length || !w.direction) && path.shaftPattern){
    path.style.strokeDasharray='';
    delete path.shaftPattern;
  }
  if(!length)return removeRest();
  const point = d => path.getPointAtLength(d);
  function svg(tag, attrs) {
    let el=next;
    if(el?.localName===tag)next=el.nextElementSibling;
    else{
      el=document.createElementNS(path.namespaceURI, tag);
      el.style.pointerEvents='none';
      el.dataset.wireId=w.id;
      group.insertBefore(el,next||null);
    }
    for(const [key,value] of Object.entries(attrs)){
      if(el.getAttribute(key)!==String(value))el.setAttribute(key,value);
    }
    return el;
  }
  if(w.direction){
    const layout=arrowLayout(w,path,length);
    if(!ctx){
      path.shaftPattern=layout.pattern;
      path.style.strokeDasharray=layout.pattern.join(' ');
      path.style.strokeLinejoin='round';
    }
    for(const {d} of layout.heads){
      if(ctx){
        ctx.fillStyle=w.color||'#c8c8d8';
        ctx.fill(new Path2D(d));
      }else svg('path',{d,fill:w.color||'var(--wire)',class:'arrow-head'});
    }
  }
  if (!w.label) return removeRest();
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
    const label=svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',
      'font-size':13,'font-family':'sans-serif','font-weight':'bold',
      fill:'var(--text)',stroke:'var(--bg)','stroke-width':6,'paint-order':'stroke'});
    if(label.textContent!==w.label)label.textContent=w.label;
    removeRest();
  }
}

function isBoardNode(n) {
  return n && n.type !== 'junction' && !n.figure && !n.sheet && !n.chart && !n.tasks && !n.portal;
}
document.getElementById('ctx-visible-nodes').onclick = () => {
  hideCtxMenu();
  const start = screenToWorld(0,0);
  const end = screenToWorld(canvasWrap.clientWidth,canvasWrap.clientHeight);
  clearSelection();
  for (const n of Object.values(nodes)) {
    if (!isBoardNode(n) || !visibleNode(n)) continue;
    const r = itemRect(n);
    // Mark individually so a group cannot pull offscreen peers into the selection.
    if (r.x < end.x && r.y < end.y && r.x+r.w > start.x && r.y+r.h > start.y)
      markNode(n.id);
  }
  updateStatus();
  updateNodeColorPickers();
};

function toggleBranch(item,remove=false){
  if(!item||nodes[item.id]!==item)return;
  hideCtxMenu();
  saveUndo();
  clearSelection();
  if(remove)delete item.foldBranch;
  else item.foldBranch=!item.foldBranch;
  const el=nodeViewport.element(item.id);
  if(el)syncBranchButton(el,item);
  invalidateGuideTargets();
  renderWires();
  markNode(item.id);
  updateStatus();
  scheduleDraft();
}

function positionMenu(x,y,card) {
  const item = card && nodes[card.id];
  precEl('ctx-size').hidden=ctxMenuWireId!=null||!movable().flat().some(standardSize);
  document.getElementById('ctx-visible-nodes').style.display = isBoardNode(item) ? 'flex' : 'none';
  const action = document.getElementById('ctx-portal');
  action.style.display = ctxMenuWireId !== null ? 'none' : 'flex';
  action.dataset.node = item && !item.figure && item.type !== 'junction' ? item.id : '';
  action.textContent = item?.portal ? '↗ Editar Link' : action.dataset.node ? '↗ Vincular a Tree' : '↗ Criar Link';
  const fold=document.getElementById('ctx-fold');
  fold.style.display=item&&(hasBranch(item)||wires.some(w=>w.from===item.id))?'flex':'none';
  fold.innerHTML=PalmUI.icon('branch')+(item?.foldBranch?'Expandir ramo':'Recolher ramo');
  fold.onclick=()=>toggleBranch(item);
  const remove=document.getElementById('ctx-remove-branch');
  remove.style.display=hasBranch(item)?'flex':'none';
  remove.innerHTML=PalmUI.icon('close')+'Remover ramo';
  remove.onclick=()=>toggleBranch(item,true);
  const child = document.getElementById('ctx-child');
  if (!item && ctxMenuWireId === null) {
    document.getElementById('ctx-add-junction').after(action, child);
  } else {
    ctxMenu.prepend(action, child);
  }
  child.style.display =
    ctxMenuWireId === null && selectedNodeIds.size === 1 ? 'flex' : 'none';
  document.getElementById('ctx-link').style.display = ctxMenuWireId !== null ? 'flex' : 'none';
  styleContext(item,ctxMenuWireId);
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
  const x = snap(itemRect(parent).x + itemRect(parent).w + 160);
  let y = snap(parent.y);
  for (const box of boxes.sort((a,b) => a.y-b.y)) {
    if (x < box.x+box.w+24 && x+164 > box.x && y < box.y+box.h+24 && y+104 > box.y)
      y = snap(box.y+box.h+32+gridSize/2);
  }
  saveUndo();
  parent.foldBranch=false;
  const el=nodeViewport.element(parent.id);
  if(el)syncBranchButton(el,parent);
  const id = createNode(x,y,null,'',undefined,undefined,undefined,undefined,true);
  wires.push({id:wireIdCounter++,from:parent.id,fromSide:orientedSide(parent,'right',true),to:id,toSide:'left',direction:'end',...creationPrefs.line()});
  clearSelection();
  selectNode(id);
  renderWires();
  viewX = Math.min(viewX,canvasWrap.clientWidth-40-(x+140)*viewScale);
  viewY = Math.min(viewY,canvasWrap.clientHeight-90-(y+80)*viewScale);
  applyTransform();
  scheduleDraft();
}
