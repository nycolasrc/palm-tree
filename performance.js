// Keep DOM geometry available to fit, hit testing and exports. Observe each
// full SVG group, so a crossing line is visible even with both ends outside.
const editorStats={render:null,save:null};
const viewportWatcher=new IntersectionObserver(entries=>{
  for(const entry of entries) {
    entry.target.classList.toggle('offscreen',!entry.isIntersecting);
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
