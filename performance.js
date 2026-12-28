// Keep DOM geometry available to fit, hit testing and exports. Observe each
// full SVG group, so a crossing line is visible even with both ends outside.
const editorStats={render:null,save:null};
const viewportWatcher=new IntersectionObserver(entries=>{
  for(const entry of entries) {
    entry.target.classList.toggle('offscreen',!entry.isIntersecting);
    syncNodeControls(entry.target,entry.isIntersecting);
  }
},{rootMargin:'180px'});
const wireWatcher=new IntersectionObserver(entries=>{
  for(const entry of entries) entry.target.classList.toggle('offscreen',!entry.isIntersecting);
},{rootMargin:'180px'});
// Items can disappear through undo, layer changes or a complete Tree switch.
const removedItems=new MutationObserver(records=>{
  for(const record of records) for(const el of record.removedNodes) {
    if (el.nodeType===1 && !el.isConnected) viewportWatcher.unobserve(el);
  }
});
for (const id of ['transform-root','bg-images-layer']) {
  const root=document.getElementById(id);
  if(root) removedItems.observe(root,{childList:true});
}

// Finished point arrays are replaced when transformed. Cache at most one
// outline per array at the current scale. Active ink and exports bypass it.
const strokeCache=new WeakMap();
function visibleInk(stroke,w,h) {
  const {points,size,style}=stroke;
  let entry=strokeCache.get(points);
  if(!entry || entry.size!==size || entry.style!==style || entry.length!==points.length) {
    entry={bounds:PalmCore.strokeBBox(stroke),length:points.length,size,style};
    strokeCache.set(points,entry);
  }
  const b=entry.bounds;
  const pad=32+(size||4)*viewScale*3;
  if(!b || b.minX*viewScale+viewX>w+pad || b.maxX*viewScale+viewX< -pad ||
      b.minY*viewScale+viewY>h+pad || b.maxY*viewScale+viewY< -pad) return null;
  return entry;
}
function paintInk(ctx,stroke,entry) {
  if(entry.zoom!==viewScale) {
    entry.path=strokePath(stroke,(x,y)=>({x:x*viewScale,y:y*viewScale}),viewScale);
    entry.zoom=viewScale;
  }
  if(!entry.path) return;
  ctx.save();
  window.pageEditor?.clipCanvas(ctx,stroke,viewX,viewY,viewScale);
  ctx.translate(viewX,viewY);
  creativeInk(ctx,stroke,entry.path,viewScale);
  ctx.restore();
}

function initMonitor() {
  const panel=document.getElementById('perf-panel');
  const toggle=document.getElementById('perf-toggle');
  let handle,frames,start,last;
  const mb=n=>(n/1048576).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MB';
  const ms=n=>n==null?'—':n.toFixed(1)+' ms';
  function sample(now) {
    frames++;
    if(now-start>=1000) {
      const fps=Math.round(frames*1000/(now-start));
      frames=0;
      start=now;
      const points=pencilDrawings.reduce((n,s)=>n+s.points.length,0);
      const decoded=bgImages.reduce((n,img)=>{
        const el=document.getElementById(img.id)?.querySelector('img');
        return n+(el?.naturalWidth||0)*(el?.naturalHeight||0)*4;
      },0);
      // Estimate from the latest committed JSON. Avoid serializing a live
      // Tree on a timer, particularly while the user is drawing.
      const data=draftState||savedState||'';
      if(last!==data) {
        last=data;
        panel.dataset.bytes=new Blob([data]).size;
      }
      const values=[fps,Object.keys(nodes).length+bgImages.length+pencilDrawings.length,
        wires.length,points,mb(data.length*2+decoded),mb(+panel.dataset.bytes),
        ms(editorStats.save),ms(editorStats.render)];
      panel.querySelectorAll('output').forEach((el,i)=>el.textContent=values[i]);
    }
    handle=requestAnimationFrame(sample);
  }
  function set(on) {
    cancelAnimationFrame(handle);
    toggle.checked=on;
    panel.hidden=!on;
    if(on) {
      frames=0; start=performance.now();
      handle=requestAnimationFrame(sample);
    } else last=null;
  }
  toggle.onchange=()=>{
    set(toggle.checked);
    try { localStorage.setItem('palm.monitor',toggle.checked?'1':'0'); } catch {}
    document.getElementById('more-actions').hidePopover();
  };
  panel.querySelector('button').onclick=()=>{ toggle.checked=false; toggle.onchange(); };
  try { set(localStorage.getItem('palm.monitor')==='1'); } catch { set(false); }
}
window.addEventListener('DOMContentLoaded',initMonitor);

// Wire coordinates are in world units. Keep the actual path box for export
// and guides, and a conservative painted box for viewport queries.
const wireViewport = (() => {
  const cells=new Map(), large=new Set(), mounted=new Set();
  const cell=x=>Math.floor(x/512);
  let active=false;
  function reset(){
    active=false;
    cells.clear();large.clear();mounted.clear();
  }
  function buckets(box,limit,visit){
    const x0=cell(box.left),x1=cell(box.right),y0=cell(box.top),y1=cell(box.bottom);
    if(!Number.isFinite((x1-x0+1)*(y1-y0+1)) ||
       ![x0,x1,y0,y1].every(Number.isSafeInteger) || (x1-x0+1)*(y1-y0+1)>limit)return false;
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)visit(x+','+y);
    return true;
  }
  function index(view){
    for(const key of view.keys||[]){
      const bucket=cells.get(key);
      bucket.delete(view);
      if(!bucket.size)cells.delete(key);
    }
    large.delete(view);
    view.keys=[];
    const {x,y,width,height}=view.box;
    const pad=Math.max(16,(view.w.width||1.5)*3,(view.w.label?.length||0)*14);
    view.area={left:x-pad,top:y-pad,right:x+width+pad,bottom:y+height+pad};
    if(!buckets(view.area,64,key=>{
      if(!cells.has(key))cells.set(key,new Set());
      cells.get(key).add(view);view.keys.push(key);
    }))large.add(view);
  }
  function query(rect,linear=false){
    const result=new Set();
    function add(view){
      const b=view.area;
      if(b.right>=rect.left&&b.left<=rect.right&&b.bottom>=rect.top&&b.top<=rect.bottom)result.add(view);
    }
    if(linear||!buckets(rect,256,key=>cells.get(key)?.forEach(add)))wireViews.forEach(add);
    else large.forEach(add);
    return result;
  }
  function show(view){
    if(!view||!view.slot)return;
    view.slot.replaceWith(view.group);
    view.slot=null;
    mounted.add(view);
  }
  function sync(){
    if(!active)return;
    const next=query({left:(-180-viewX)/viewScale,top:(-180-viewY)/viewScale,
      right:(canvasWrap.clientWidth+180-viewX)/viewScale,bottom:(canvasWrap.clientHeight+180-viewY)/viewScale});
    for(const id of selectedWireIds){
      const view=wireViews.get(id);
      if(view)next.add(view);
    }
    for(const view of mounted){
      if(next.has(view)||view.group.contains(document.activeElement)||view.path.classList.contains('erase-preview'))continue;
      // A comment preserves paint order without keeping the SVG in layout.
      view.slot=document.createComment('');
      view.group.replaceWith(view.slot);
      mounted.delete(view);
    }
    next.forEach(show);
  }
  function start(){
    active=wireViews.size>=128;
    if(!active)return;
    for(const view of wireViews.values()){
      view.box=view.path.getBBox();
      index(view);mounted.add(view);
    }
    sync();
  }
  function update(changes){
    if(!active)return;
    for(const {view} of changes){
      view.box=view.path.getBBox();
      index(view);
    }
    sync();
  }
  return {reset,start,sync,show,update,query,get active(){return active}};
})();
