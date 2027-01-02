// Keep measured geometry for fit, hit testing and exports. Observe each
// full SVG group, so a crossing line is visible even with both ends outside.
const editorStats={render:null,save:null};
const viewportWatcher=new IntersectionObserver(entries=>{
  for(const entry of entries) {
    if(!entry.target.isConnected)continue;
    entry.target.classList.toggle('offscreen',!entry.isIntersecting);
    const visible=entry.isIntersecting;
    if(entry.target.picture)updateImageSource(entry.target,visible);
    if(entry.target.classList.contains('card-photo')&&!exportReaders){
      const img=entry.target.querySelector('.face-photo');
      if(img?.photoSource){
        if(!visible)img.removeAttribute('src');
        else if(!img.hasAttribute('src'))img.src=img.photoSource;
      }
    }
    const sparse=visible&&entry.target.virtualControls&&nodeViewport.dense();
    syncNodeControls(entry.target,visible&&(!sparse||entry.target.matches(':hover')));
  }
},{rootMargin:'180px'});
const wireWatcher=new IntersectionObserver(entries=>{
  for(const entry of entries) entry.target.classList.toggle('offscreen',!entry.isIntersecting);
},{rootMargin:'180px'});
// Items can disappear through undo, layer changes or a complete Tree switch.
const removedItems=new MutationObserver(records=>{
  for(const record of records) for(const el of record.removedNodes) {
    if (el.nodeType===1 && !el.isConnected) {viewportWatcher.unobserve(el);sizeWatcher.unobserve(el)}
  }
});
for (const id of ['transform-root','bg-images-layer']) {
  const root=document.getElementById(id);
  if(root) removedItems.observe(root,{childList:true});
}

// Finished point arrays are replaced when transformed. Cache at most one
// world-space outline per array. Active ink and exports bypass it.
const strokeCache=new WeakMap();
function visibleInk(stroke,w,h) {
  const {points,size,style}=stroke;
  let entry=strokeCache.get(points);
  if(!entry || entry.size!==size || entry.style!==style || entry.seed!==stroke.seed || entry.length!==points.length) {
    entry={bounds:PalmCore.strokeBBox(stroke),length:points.length,size,style,seed:stroke.seed};
    strokeCache.set(points,entry);
  }
  const b=entry.bounds;
  const pad=32+(size||4)*viewScale*3;
  if(!b || b.minX*viewScale+viewX>w+pad || b.maxX*viewScale+viewX< -pad ||
      b.minY*viewScale+viewY>h+pad || b.maxY*viewScale+viewY< -pad) return null;
  return entry;
}
function paintInk(ctx,stroke,entry) {
  if(!Object.hasOwn(entry,'path')){
    entry.path=strokePath(stroke,(x,y)=>({x,y}),1);
  }
  if(!entry.path) return;
  ctx.save();
  window.pageEditor?.clipCanvas(ctx,stroke,viewX,viewY,viewScale);
  ctx.translate(viewX,viewY);
  ctx.scale(viewScale,viewScale);
  creativeInk(ctx,stroke,entry.path,1);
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
  function sync(width,height){
    if(!active)return;
    const next=query({left:(-180-viewX)/viewScale,top:(-180-viewY)/viewScale,
      right:((width??canvasWrap.clientWidth)+180-viewX)/viewScale,bottom:((height??canvasWrap.clientHeight)+180-viewY)/viewScale});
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

// Keep the editable element and its listeners, but remove distant cards from
// layout. A comment preserves paint order even for overlapping equal-z nodes.
const nodeViewport = (() => {
  const entries=new Map(), cells=new Map(), large=new Set(), mounted=new Set(), dirty=new Set();
  const threshold=128, cell=x=>Math.floor(x/512);
  let pending=0, keepAll=false;
  function buckets(r,limit,visit){
    const x0=cell(r.x),x1=cell(r.x+r.w),y0=cell(r.y),y1=cell(r.y+r.h);
    if(![x0,x1,y0,y1].every(Number.isSafeInteger)||(x1-x0+1)*(y1-y0+1)>limit)return false;
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)visit(x+','+y);
    return true;
  }
  function unindex(v){
    large.delete(v);
    for(const key of v.keys){
      const set=cells.get(key);
      set.delete(v);
      if(!set.size)cells.delete(key);
    }
    v.keys=[];
  }
  function forget(id){
    const v=entries.get(id);
    if(!v)return;
    unindex(v);
    v.slot?.remove();
    mounted.delete(v);
    dirty.delete(v);
    entries.delete(id);
  }
  function reset(){
    cancelAnimationFrame(pending);
    pending=0;
    keepAll=false;compact=false;
    transformRoot.classList.remove("dense-view");
    entries.clear();cells.clear();large.clear();mounted.clear();dirty.clear();
  }
  function measure(v){
    const {n,el}=v;
    if(nodes[n.id]!==n || !(v.slot||el).isConnected){forget(n.id);return}
    if(!v.slot){
      v.width=el.offsetWidth||n.w||140;
      v.height=el.offsetHeight||n.h||40;
    }
    const f=n.factor||1;
    const box=PalmCore.rotatedRect({x:n.x,y:n.y,w:v.width*f,h:v.height*f},n.angle);
    if(v.box && ['x','y','w','h'].every(k=>box[k]===v.box[k]))return;
    unindex(v);
    v.box=box;
    if(!buckets(box,64,key=>{
      if(!cells.has(key))cells.set(key,new Set());
      cells.get(key).add(v);
      v.keys.push(key);
    }))large.add(v);
  }
  function dense(){return entries.size>=256&&viewScale<.45}
  let compact=false;
  function show(v,rendering=false){
    if(!v?.slot){
      if(rendering!==true&&v?.el.pendingEditor)renderNode(v.n.id);
      return;
    }
    v.slot.replaceWith(v.el);
    if(v.n.figure&&v.el.firstElementChild?.matches("svg.glass-shape"))glassFigure(v.el.firstElementChild,v.n);
    v.slot=null;
    mounted.add(v);
    if(rendering!==true&&v.el.pendingEditor)renderNode(v.n.id);
    v.el.classList.remove('offscreen');
    sizeWatcher.observe(v.el);
    viewportWatcher.observe(v.el);
  }
  function hide(v){
    if(v.slot || selectedNodeIds.has(v.n.id) || v.el.contains(document.activeElement) ||
        v.el.classList.contains('erase-preview'))return;
    sizeWatcher.unobserve(v.el);
    viewportWatcher.unobserve(v.el);
    syncNodeControls(v.el,false);
    v.slot=document.createComment('');
    v.el.replaceWith(v.slot);
    mounted.delete(v);
  }
  function inside(a,b){
    return a.x<=b.x+b.w && a.x+a.w>=b.x && a.y<=b.y+b.h && a.y+a.h>=b.y;
  }
  function sync(width,height){
    if(pending){cancelAnimationFrame(pending);pending=0}
    // At overview zoom, only hovered, focused and selected cards need handles.
    if(compact!==dense()){
      compact=dense();
      transformRoot.classList.toggle("dense-view",compact);
      for(const v of mounted){
        const visible=!v.el.classList.contains('offscreen');
        syncNodeControls(v.el,visible&&(!compact||v.el.matches(':hover')));
      }
    }
    if(entries.size<threshold){
      entries.forEach(show);
      return;
    }
    dirty.forEach(measure);
    dirty.clear();
    const margin=240;
    const rect={x:(-viewX-margin)/viewScale,y:(-viewY-margin)/viewScale,
      w:((width??canvasWrap.clientWidth)+2*margin)/viewScale,h:((height??canvasWrap.clientHeight)+2*margin)/viewScale};
    const next=new Set();
    const add=v=>{if(inside(v.box,rect))next.add(v)};
    if(!buckets(rect,2048,key=>cells.get(key)?.forEach(add)))entries.forEach(add);
    else large.forEach(add);
    // Swapping entire rows costs more than keeping a few hundred nearby
    // cards. Separate enter/exit thresholds avoid churn at the boundary.
    keepAll=entries.size<=1536 && next.size>=entries.size*(keepAll ? .25 : .4);
    if(keepAll){
      entries.forEach(show);
      return;
    }
    for(const v of mounted)if(!next.has(v))hide(v);
    next.forEach(show);
  }
  function schedule(){
    if(!pending)pending=requestAnimationFrame(()=>sync());
  }
  function track(n,el){
    if(!el.virtualControls || n.cellLink){forget(n.id);return}
    let v=entries.get(n.id);
    if(!v || v.el!==el || v.n!==n){
      forget(n.id);
      v={n,el,keys:[],slot:null};
      entries.set(n.id,v);
      mounted.add(v);
    }
    dirty.add(v);
    schedule();
  }
  function resized(records){
    // Re-observing a remounted card emits a resize even if its size is unchanged.
    const changed=records.filter(({target:el,borderBoxSize})=>{
      const v=entries.get(el.id),size=borderBoxSize?.[0];
      return el.isConnected && (!v || !size ||
        Math.round(size.inlineSize)!==v.width || Math.round(size.blockSize)!==v.height);
    });
    if(!changed.length)return false;
    update(changed.map(entry=>entry.target.id));
    return true;
  }
  function update(ids){
    for(const id of ids){
      const v=entries.get(id);
      if(v)dirty.add(v);
    }
    schedule();
  }
  function refresh(){
    if(entries.size>=threshold)entries.forEach(v=>dirty.add(v));
    schedule();
  }
  function mount(id,rendering=false){
    const v=entries.get(id);
    show(v,rendering);
    return v?.el||document.getElementById(id);
  }
  function element(id){return entries.get(id)?.el||document.getElementById(id)}
  function cached(n){
    const v=entries.get(n.id);
    return v?.slot && v.n===n ? v : null;
  }
  function exportTile(rect,only,draw){
    if(entries.size===mounted.size)return draw();
    const temporary=[];
    dirty.forEach(measure);
    dirty.clear();
    for(const v of entries.values()){
      if(!v.slot || (only&&!only.has(v.n)) || !inside(v.box,rect))continue;
      temporary.push(v);
      show(v);
    }
    try{return draw()}
    finally{temporary.forEach(hide)}
  }
  return {dense,sync,track,reset,forget,update,resized,refresh,mount,element,cached,exportTile,schedule};
})();

// Encoded previews live only in the renderer. Never put them in Tree records.
// Limit work to one canvas at a time and discard stale jobs on zoom or removal.
const boardPreviews=(()=>{
  const cache=new WeakMap(),jobs=new Set(),retained=new Set();
  let bytes=0,busy=false,timer;
  function eligible(src){
    if(/^data:image\/jpe?g;base64,/i.test(src))return true;
    if(!src.startsWith('data:image/png;base64,'))return false;
    // An animated PNG declares acTL before the first IDAT chunk.
    try{
      const header=atob(src.slice(22,22+16384));
      return header.includes('IDAT')&&!header.includes('acTL');
    }catch{return false}
  }
  function level(el){
    const n=el.picture;
    const pixels=Math.max(n.w,n.h)*(n.factor||1)*viewScale*devicePixelRatio;
    return pixels<=200?256:pixels<=400?512:0;
  }
  function release(item){
    if(!retained.delete(item))return;
    bytes-=item.url.length;
    item.url=null;
  }
  function discard(el){
    jobs.delete(el);
    release(cache.get(el)?.thumb);
    cache.delete(el);
  }
  function reset(){
    clearTimeout(timer);
    timer=0;
    jobs.clear();
    for(const item of retained)release(item);
  }
  function store(entry,url,size){
    release(entry.thumb);
    const item={url,size};
    entry.thumb=item;
    retained.add(item);
    bytes+=url.length;
    while(bytes>16*1024*1024){
      const first=retained.values().next().value;
      release(first);
    }
  }
  function schedule(){
    if(busy||timer||!jobs.size)return;
    busy=true;
    const run=()=>{
      if(timer){busy=false;return}
      const el=jobs.values().next().value;
      jobs.delete(el);
      generate(el).catch(()=>{}).finally(()=>{busy=false;schedule()});
    };
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:300});
    else setTimeout(run,16);
  }
  async function generate(el){
    if(!el?.isConnected)return;
    const entry=cache.get(el),img=el.querySelector('img'),size=level(el);
    const valid=()=>!timer&&el.isConnected&&cache.get(el)===entry&&size===level(el)&&
      !exportReaders&&el.id!==cropImageId&&!el.classList.contains('offscreen');
    if(!entry||!size||!valid()||!img.complete||!img.naturalWidth||
       img.getAttribute('src')!==entry.src)return;
    const ratio=size/Math.max(img.naturalWidth,img.naturalHeight);
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*ratio));
    c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=c.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise(resolve=>c.toBlob(resolve));
    if(!blob||!valid())return;
    const url=await new Promise(resolve=>{
      const reader=new FileReader();
      reader.onloadend=()=>resolve(reader.result);
      reader.readAsDataURL(blob);
    });
    if(url&&valid()){
      store(entry,url,size);
      img.src=url;
    }
  }
  function update(el,visible){
    const img=el.querySelector('img');
    if(!img||!el.picture)return;
    jobs.delete(el);
    const force=exportReaders||el.id===cropImageId;
    if(!visible&&!force){
      img.removeAttribute('src');
      return;
    }
    const src=el.picture.src;
    let entry=cache.get(el);
    if(entry?.src!==src){
      discard(el);
      entry={src,enabled:eligible(src)};
      cache.set(el,entry);
    }
    const size=!force&&entry.enabled?level(el):0;
    const thumb=entry.thumb;
    const next=(size&&thumb?.size===size&&thumb.url)||src;
    if(img.getAttribute('src')!==next)img.src=next;
    if(size&&next===src&&img.complete&&img.naturalWidth){
      // Re-encoding a small source costs more than displaying it directly.
      if(Math.max(img.naturalWidth,img.naturalHeight)<1024){
        entry.enabled=false;
        return;
      }
      jobs.add(el);
      schedule();
    }
  }
  function refresh(){
    clearTimeout(timer);
    jobs.clear();
    timer=setTimeout(()=>{
      timer=0;
      for(const el of bgImagesLayer.querySelectorAll('.bg-image-el:not(.offscreen)'))update(el,true);
    },140);
  }
  return {update,refresh,discard,reset};
})();
