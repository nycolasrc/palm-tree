type Fields = Record<string,unknown>
function object(value:unknown): value is Fields {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function check(ok:unknown): asserts ok {
  if (!ok) throw new Error('Tree inválida')
}
function records(value:unknown): asserts value is Fields[] {
  check(Array.isArray(value) && value.every(object))
}
export function validateTree(state:unknown, figures:object) {
  check(object(state))
  const finite = (v:unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const validPosition = (item:unknown) => object(item) && finite(item.x) && finite(item.y)
  if (state.pageBook != null) {
    check(object(state.pageBook));
    const {pages, shows} = state.pageBook;
    records(pages);
    records(shows);
    const ids = new Set();
    for (const p of pages) {
      check(finite(p.x) && finite(p.y) && finite(p.width) && finite(p.height) && p.width > 0 && p.height > 0);
      check(finite(p.x+p.width) && finite(p.y+p.height));
      check(typeof p.id === 'string' && p.id && !ids.has(p.id));
      ids.add(p.id);
      check(typeof p.name === 'string' && p.name.trim() && (!p.section || typeof p.section === 'string'));
      check(typeof p.mode === 'string' && ['Livre','Contêiner','Recorte'].includes(p.mode));
      check(typeof p.fill === "string" && typeof p.border === "string" && /^#[0-9a-f]{6}$/i.test(p.border) && (p.fill === 'transparent' || /^#[0-9a-f]{6}$/i.test(p.fill)));
    }
    for (const show of shows) {
      check(typeof show.id === 'string' && typeof show.name === 'string');
      records(show.slides);
      check(finite(show.duration) && show.duration >= 0 && show.duration <= 30000);
      check(typeof show.easing === 'string' && ['ease-in-out','linear','ease-in','ease-out'].includes(show.easing));
      for (const slide of show.slides) {
        check(ids.has(slide.page) && finite(slide.seconds) && slide.seconds > 0);
        check(!slide.notes || typeof slide.notes === 'string');
      }
    }
  }
  if (state.guides != null) {
    records(state.guides)
    for(const g of state.guides) check((g.axis==='x'||g.axis==='y') && finite(g.position))
  }
  const {nodes,wires} = state
  check(object(nodes))
  records(wires)
  const cards = Object.values(nodes)
  records(cards)
  const layers = state.layers ?? [{id:'base',name:'Camada 1',hidden:false}]
  records(layers)

  if (state.layers != null) {
    check(Array.isArray(state.layers) && layers.length > 0);
    const ids = new Set();
    for (const l of layers) {
      check(l && typeof l.id === 'string' && l.id && !ids.has(l.id));
      check(typeof l.name === 'string' && l.name.length <= 48 && typeof l.hidden === 'boolean');
      ids.add(l.id);
    }
    check(layers.some(l => l.id === state.activeLayer && !l.hidden));
    for (const n of cards) check(ids.has(n.layer));
  } else {
    state.activeLayer = 'base';
    for (const n of cards) n.layer = 'base';
  }
  state.bgImages ??= [];
  state.pencilDrawings ??= [];
  records(state.bgImages)
  records(state.pencilDrawings)
  const available = layers
  const firstVisible = layers.find(l=>!l.hidden)
  check(firstVisible)
  for (const n of cards) check(n.points == null && n.src == null);
  for (const image of state.bgImages) check(image.points == null);
  for (const stroke of state.pencilDrawings) check(stroke.src == null);
  for (const n of [...cards, ...state.bgImages, ...state.pencilDrawings]) {
    check(n.angle==null || (finite(n.angle) && Math.abs(n.angle)<=3600))
    for(const k of ['flipX','flipY']) check(n[k]==null || typeof n[k]==='boolean')
    n.layer ??= firstVisible.id;
    check(available.some(l => l.id === n.layer));
    check(n.factor == null || (finite(n.factor) && n.factor > 0 && n.factor <= 100));
    for (const prop of ['group','frame','frameName']) check(n[prop] == null || (typeof n[prop] === 'string' && n[prop].length <= 48));
  }
  const seen = new Set<string>()
  const counter = (key:string) => {
    const value=state[key]
    return typeof value==='number' && Number.isSafeInteger(value) && value>0 ? value : 1
  }
  const register = (key:string,id:unknown) => {
    check(typeof id==='number' && Number.isSafeInteger(id) && id>=0 && id<Number.MAX_SAFE_INTEGER)
    check(!seen.has(key+id))
    seen.add(key+id)
    state[key]=Math.max(counter(key),id+1)
  }
  for (const key of ['nodeIdCounter','wireIdCounter','bgImageCounter']) state[key]=counter(key)
  for (const [id, n] of Object.entries(nodes)) {
    check(object(n))
    check(/^n\d+$/.test(id) && n.id === id && validPosition(n));
    if (n.portal != null) check(typeof n.portal === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(n.portal) && !n.figure && n.type !== 'junction')
    if (n.figure != null) {
      check(typeof n.figure === 'string' && Object.hasOwn(figures, n.figure) && typeof n.text === 'string');
      if(n.gradient!=null){
        const g=n.gradient
        check(object(g)&&finite(g.angle)&&g.angle>=0&&g.angle<=360&&Array.isArray(g.stops)&&g.stops.length>=2&&g.stops.length<=5)
        for(const stop of g.stops)check(object(stop)&&finite(stop.at)&&stop.at>=0&&stop.at<=100&&typeof stop.color==='string'&&/^#[a-f0-9]{6}$/i.test(stop.color))
      }
      if(n.edgeWidth!=null) check(finite(n.edgeWidth) && [1,2,3,4,6,8].includes(n.edgeWidth))
      if(n.edgeDash!=null) check(n.edgeDash==='8 5' || n.edgeDash==='2 4')
      if(n.cornerRound!=null) check(finite(n.cornerRound) && n.cornerRound>=0 && n.cornerRound<=100)
      n.showTitle = false;
    }
    if(n.stageColors!=null){
      check((n.figure==='funnel'||n.figure==='pyramid') && Array.isArray(n.stageColors) &&
        n.stageColors.every((c:unknown)=>c==null||c==='transparent'||typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)))
    }
    if(n.figure==='card'){
      check(n.reverse==null || object(n.reverse))
      for(const face of [n,n.reverse]){
        if(!face)continue
        check(typeof face.text==='string')
        check(face.photo==null || (typeof face.photo==='string' && /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(face.photo)))
        if(face.photoView!=null){
          const v=face.photoView
          check(object(v) && finite(v.x) && finite(v.y) && (v.fit===undefined || v.fit==='contain' || v.fit==='cover' || v.fit==='fill') &&
            finite(v.zoom) && v.zoom>=.05 && v.zoom<=20 && finite(v.angle) && [0,90,180,270].includes(v.angle))
          if(v.crop!=null){
            check(Array.isArray(v.crop) && v.crop.length===4 && v.crop.every(finite))
            const [l,t,r,b]=v.crop
            check(l>=0 && t>=0 && r<=1 && b<=1 && r-l>=.001 && b-t>=.001)
          }
        }
        if(face.ink!=null){
          records(face.ink)
          for(const line of face.ink){
            check(finite(line.weight) && line.weight>0 && typeof line.color==='string')
            check(Array.isArray(line.points) && line.points.every(p=>Array.isArray(p)&&finite(p[0])&&finite(p[1])))
          }
        }
      }
    }
    register('nodeIdCounter', Number(id.slice(1)));
    for (const value of [n.title, n.text]) check(value == null || typeof value === 'string');
    for (const key of ['bar','headerColor','fontFamily','fontSize','fontColor']) {
      check(n[key] == null || !/["<>;]/.test(String(n[key])));
    }
    for (const value of [n.w, n.h]) check(value == null || (finite(value) && value > 0));
  }
  const endpoints = new Set([...Object.keys(nodes), ...state.bgImages.map(img=>img.id)])
  for (const wire of wires) {
    if (wire.free != null) {
      check(Array.isArray(wire.free) && wire.free.length===2 && wire.free.every(validPosition))
      check(wire.from==null && wire.to==null && layers.some(l=>l.id===wire.layer))
    } else {
      check(typeof wire.from==='string' && typeof wire.to==='string')
      check(endpoints.has(wire.from) && endpoints.has(wire.to))
    }
    if(wire.via!=null) check(Array.isArray(wire.via) && wire.via.every(validPosition))
    if(wire.handles!=null) {
      records(wire.handles)
      for(const pair of wire.handles) for(const k of ['in','out']) check(pair[k]==null || validPosition(pair[k]))
    }
    check(wire.width==null || (finite(wire.width) && wire.width>0 && wire.width<=32))
    check(wire.color==null || wire.color==='transparent' || (typeof wire.color==='string' && /^#[0-9a-f]{6}$/i.test(wire.color)))
    check(wire.label == null || (typeof wire.label === 'string' && wire.label.length <= 40));
    register('wireIdCounter', wire.id);
  }
  for (const img of state.bgImages) {
    check(typeof img.id==='string')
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

