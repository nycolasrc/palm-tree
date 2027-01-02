// Original local paths. Shapes use a 100-unit box, line icons a 24-unit box.
const paperPath='M5 0H95Q100 0 100 5V95Q100 100 95 100H5Q0 100 0 95V5Q0 0 5 0Z';
const creativeShapes={
  card:['Carta',paperPath],sticky:['Nota adesiva','M0 0H100V83L83 100H0Z'],
  star:['Estrela','M50 0L64 34 100 37 72 61 81 100 50 79 19 100 28 61 0 37 36 34Z'],
  heart:['Coração','M50 100C-46 35 18 -32 50 17C82 -32 146 35 50 100Z'],
  cloud:['Nuvem','M20 96C-6 96 -7 50 11 44C5 21 28 10 36 19C45 -11 85 -3 84 35C105 36 108 96 81 96Z'],
  speech:['Balão de fala','M10 0H90Q100 0 100 10V68Q100 78 90 78H45L17 100 23 78H10Q0 78 0 68V10Q0 0 10 0Z'],
  polygon:['Polígono',polygonPath(7)],
  pentagon:['Pentágono','M50 0L100 38 81 100H19L0 38Z'],
  octagon:['Octógono','M29 0H71L100 29V71L71 100H29L0 71V29Z'],
  rightArrow:['Seta direita','M0 28H59V0L100 50 59 100V72H0Z'],
  leftArrow:['Seta esquerda','M100 28H41V0L0 50 41 100V72H100Z'],
  upArrow:['Seta acima','M28 100V41H0L50 0 100 41H72V100Z'],
  downArrow:['Seta abaixo','M28 0V59H0L50 100 100 59H72V0Z'],
  terminal:['Início / fim','M25 0H75C108 0 108 100 75 100H25C-8 100 -8 0 25 0Z'],
  data:['Entrada / saída','M18 0H100L82 100H0Z'],
  documentShape:['Documento','M0 0H100V86C70 48 30 125 0 86Z'],
  database:['Banco de dados','M0 15C0 -5 100 -5 100 15V85C100 105 0 105 0 85ZM0 15C0 36 100 36 100 15']
};
const iconSet={
  study:[
    ['Livro','M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20'],
    ['Lápis','M3 21L4 16 17 3 21 7 8 20ZM14 6L18 10'],
    ['Diploma','M2 9L12 4 22 9 12 14ZM6 11V17Q12 22 18 17V11M22 9V16'],
    ['Ideia','M9 18C9 15 5 14 5 9A7 7 0 1 1 19 9C19 14 15 15 15 18ZM10 22H14'],
    ['Marcador','M6 3H18V21L12 16 6 21Z'],
    ['Caderno','M5 3H20V21H5ZM3 7H7M3 12H7M3 17H7M11 8H16']
  ],
  work:[
    ['Calendário','M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H10M14 15H16'],
    ['Relógio','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 15'],
    ['Pasta','M2 5H10L13 8H22V20H2Z'],
    ['Gráfico','M3 3V21H22M8 17V12M13 17V5M18 17V9'],
    ['Alvo','M21 12A9 9 0 1 1 12 3M17 12A5 5 0 1 1 12 7M12 12L21 3M17 3H21V7'],
    ['Tarefas','M2 6L4 8 8 4M11 6H22M2 13L4 15 8 11M11 13H22M11 20H22']
  ],
  social:[
    ['Pessoa','M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21C4 11 20 11 20 21'],
    ['Mensagem','M3 4H21V17H10L4 21V17H3ZM8 9H16M8 13H13'],
    ['Email','M2 5H22V19H2ZM2 6L12 14 22 6'],
    ['Casa','M2 11L12 3 22 11M5 9V21H10V14H14V21H19V9'],
    ['Localização','M12 22C-10 -3 34 -3 12 22ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10'],
    ['Sorriso','M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M8 10H9M15 10H16M8 15Q12 19 16 15']
  ],
  signs:[
    ['Confirmar','M3 12L9 18 21 5'],['Cancelar','M5 5L19 19M19 5L5 19'],
    ['Atenção','M12 3L22 21H2ZM12 9V14M12 17V17.3'],
    ['Energia','M14 2L4 14H11L10 22 20 9H13Z'],
    ['Bandeira','M5 22V3Q9 1 13 4T21 4V14Q17 16 13 14T5 13'],
    ['Cadeado','M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17']
  ]
};
const iconKinds=new Set();
for(const [group,items] of Object.entries(iconSet))items.forEach(([name,path],i)=>{
  const key='icon-'+group+i;
  iconKinds.add(key);creativeShapes[key]=[name,path];
});
const creativeEl=id=>document.getElementById(id);
function creativeDefaults(kind){
  if(staged(kind))return {text:'Etapa 1\nEtapa 2\nEtapa 3',fontSize:16,fontColor:'#ebfff7'};
  if(kind==='sticky')return {color:'#ffdf89',border:'transparent',fontColor:'#392e22',fontSize:17};
  if(kind==='card')return {color:'#252530',border:'#4caf7d',fontSize:18};
  if(iconKinds.has(kind))return {color:'#81dfb4',border:'transparent'};
  return {};
}
function creativeSize(kind){
  if(kind==='card')return [244,168];
  if(kind==='sticky')return [168,168];
  if(iconKinds.has(kind))return [64,64];
  return [160,100];
}
const isPaintBrush=style=>style==='watercolor'||style==='spray';

// Sample by distance in Tree units. Replaying the same seed gives identical
// pigment placement in the live preview, cached layer, thumbnail and export.
function paintPaths(stroke,pts,zoom){
  const spray=stroke.style==='spray',diameter=(stroke.size||14)*zoom;
  let state=stroke.seed>>>0;
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const layers=(spray?[.28,.56,.85]:[.09,.12,.13,.08]).map(alpha=>({alpha,path:new Path2D()}));
  const circle=(path,x,y,r)=>{
    path.moveTo(x+r,y);
    path.arc(x,y,r,0,Math.PI*2);
  };
  function stamp(x,y,pressure){
    const force=Number.isFinite(pressure)?Math.max(0,Math.min(1,pressure)):.5;
    const radius=diameter*(spray ? .5 : .38+.12*force);
    if(spray){
      for(let i=0;i<15;i++){
        const angle=random()*Math.PI*2,d=radius*Math.pow(random(),.72);
        const layer=layers[Math.floor(random()*3)];
        circle(layer.path,x+d*Math.cos(angle),y+d*Math.sin(angle),radius*(.025+.078*random()));
      }
    }else{
      // Each wash has its own uneven perimeter. Faint speckles pool at the edge.
      for(let i=0;i<3;i++){
        const path=layers[i].path,r=radius*(1-.16*i);
        const cx=x+(random()-.5)*r*.2,cy=y+(random()-.5)*r*.2;
        for(let j=0;j<12;j++){
          const angle=j*Math.PI/6,d=r*(.86+.2*random());
          const px=cx+d*Math.cos(angle),py=cy+d*Math.sin(angle);
          if(j)path.lineTo(px,py);else path.moveTo(px,py);
        }
        path.closePath();
      }
      for(let i=0;i<5;i++){
        const angle=random()*Math.PI*2,d=radius*(.65+.35*random());
        circle(layers[3].path,x+d*Math.cos(angle),y+d*Math.sin(angle),radius*.065);
      }
    }
  }
  // Bound interpolation even for imported paths with very distant points.
  let length=0;
  for(let i=1;i<pts.length;i++){
    length+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  }
  const step=Math.max(diameter*(spray ? .22 : .16),length/11999);
  let next=step,count=1;
  stamp(...pts[0]);
  for(let i=1;i<pts.length && count<12000;i++){
    const [x,y,p]=pts[i-1],[u,v,q]=pts[i],distance=Math.hypot(u-x,v-y);
    if(!distance)continue;
    while(next<=distance && count<12000){
      const f=next/distance;
      stamp(x+(u-x)*f,y+(v-y)*f,p+(q-p)*f);
      next+=step;count++;
    }
    next-=distance;
  }
  if(pts.length>1&&next<step*.8)stamp(...pts.at(-1));
  return layers;
}
function creativeInk(ctx,s,path,zoom){
  if(isPaintBrush(s.style)){
    const alpha=ctx.globalAlpha;
    ctx.fillStyle=s.color;
    for(const layer of path){
      ctx.globalAlpha=alpha*layer.alpha;
      ctx.fill(layer.path);
    }
    return;
  }
  if(s.style!=='marker'){ctx.fillStyle=s.color;ctx.fill(path);return}
  ctx.globalAlpha*=s.opacity??.36;
  ctx.strokeStyle=s.color;ctx.lineWidth=s.size*zoom;
  ctx.lineJoin='round';ctx.lineCap=s.square?'square':'round';
  ctx.stroke(path);
}
const markerPrefs=()=>({size:22,color:'#ffdc45',opacity:.36,square:false,...toolPrefs('marker')});
function markerStroke(pts){
  const path=new Path2D();
  path.moveTo(pts[0][0],pts[0][1]);
  for(const [x,y] of pts.slice(1))path.lineTo(x,y);
  if(pts.length===1)path.lineTo(pts[0][0]+.01,pts[0][1]);
  return path;
}

// Only face content moves during a flip. Geometry, ports and identity stay fixed.
const faceKeys=['text','textRuns','textShadow','textOutline','photo','photoView','ink','color','border',...typeKeys];
function flipCard(n){
  const other=n.reverse||{...defaultText,...creativeDefaults('card'),text:''};
  const front={};
  for(const k of faceKeys){
    if(n[k]!==undefined)front[k]=n[k];
    delete n[k];
    if(other[k]!==undefined)n[k]=other[k];
  }
  n.reverse=front;n.flipped=!n.flipped;
}
function drawCardInk(ctx,n,w,h){
  for(const line of n.ink||[]){
    if(line.style){
      renderStroke(ctx,{...line,size:line.weight*Math.min(w,h)},(x,y)=>({x:x*w,y:y*h}),1);
      continue;
    }
    ctx.strokeStyle=line.color;ctx.lineWidth=Math.max(1,Math.min(w,h)*line.weight);
    ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();
    for(const [x,y] of line.points)ctx.lineTo(x*w,y*h);
    ctx.stroke();
  }
}
function paintCardCanvas(canvas,n){
  const ratio=Math.min(3,1200/Math.max(n.w,n.h));
  canvas.width=Math.max(1,Math.round(n.w*ratio));
  canvas.height=Math.max(1,Math.round(n.h*ratio));
  drawCardInk(canvas.getContext('2d'),n,canvas.width,canvas.height);
}
function decorateCreative(el,n){
  const svg=el.firstElementChild;
  if(n.shapeLook==="ink"||staged(n.figure)||n.figure==='polygon'||n.cornerRound)svg.firstElementChild.setAttribute('d',creativePath(n));
  if(iconKinds.has(n.figure)){
    svg.style.fill='none';svg.style.stroke=n.color;svg.style.strokeWidth=n.iconWeight||2;
    svg.style.strokeLinecap=svg.style.strokeLinejoin='round';
  }
  if(n.figure==='sticky')el.classList.toggle('paper-shadow',n.shadow!==false);
  if(n.figure!=='card')return;
  if(n.flipped)svg.insertAdjacentHTML('afterend','<div class="face-grid"></div>');
  el.classList.toggle('card-photo',!!n.photo);
  el.style.setProperty('--face-h',n.h+'px');
  if(n.photo){
    const img=new Image();img.decoding='async';img.draggable=false;img.className='face-photo';
    img.photoSource=n.photo;
    if(!el.classList.contains('offscreen')||exportReaders)img.src=n.photo;
    const frame=document.createElement('div');
    frame.className='photo-frame';frame.append(img);el.append(frame);
    positionPhoto(img,n.photoView);
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  canvas.className='face-ink';el.append(canvas);
  if(n.ink?.length)paintCardCanvas(canvas,n);
  const flip=document.createElement('button');
  flip.className='face-flip';flip.title='Virar carta';flip.innerHTML=PalmUI.icon('flip')+(n.flipped?'Verso':'Frente');
  flip.onmousedown=e=>e.stopPropagation();
  flip.ondblclick=e=>e.stopPropagation();
  flip.onclick=e=>{e.stopPropagation();changeCreative(n,()=>flipCard(n),true)};
  el.append(flip);
}
// Commit the flip immediately. Only the outgoing face is temporary.
const cardTurns=new WeakMap();
function snapshotCard(el){
  const face=el.cloneNode(true);
  face.removeAttribute('id');
  face.inert=true;
  face.classList.remove('selected');
  face.querySelectorAll('.face-flip,.resize-handle,.port').forEach(part=>part.remove());
  const ink=el.querySelector('.face-ink');
  if(ink)face.querySelector('.face-ink').getContext('2d').drawImage(ink,0,0);
  return face;
}
function turnCard(el,face,direction){
  const depth=Math.max(700,el.offsetWidth*2.6);
  const pose=(degrees,lift,light)=>({
    transform:'perspective('+depth+'px) translateZ('+lift+'px) rotateY('+degrees+'deg)',
    filter:'brightness('+light+')',
    backfaceVisibility:'hidden'
  });
  const edge=pose(direction*90,depth*.05,.68);
  const timing={duration:520,fill:'both',easing:'cubic-bezier(.42,0,.58,1)'};
  el.after(face);
  el.classList.add('card-turning');
  const outgoing=face.animate([pose(0,0,1),edge,pose(direction*180,0,1)],timing);
  const incoming=el.animate([pose(-direction*180,0,1),pose(-direction*90,depth*.05,.68),pose(0,0,1)],timing);
  function finish(){
    if(cardTurns.get(el)!==finish)return;
    cardTurns.delete(el);
    outgoing.cancel();incoming.cancel();
    face.remove();el.classList.remove('card-turning');
  }
  cardTurns.set(el,finish);
  incoming.onfinish=incoming.oncancel=finish;
}
function removeFacePhoto(n){
  if(n?.photo)changeCreative(n,()=>{delete n.photo;delete n.photoView});
}

function changeCreative(n,change,animate=false){
  if(nodes[n.id]!==n)return;
  const el=creativeEl(n.id);
  cardTurns.get(el)?.();
  stopCardInk();
  const face=animate&&el&&!document.documentElement.classList.contains('motion-off')?snapshotCard(el):null;
  saveUndo();change();renderNode(n.id);renderWires();
  if(selectedNodeIds.has(n.id))updateNodeColorPickers();
  updateStatus();scheduleDraft();
  if(face)turnCard(el,face,n.flipped?1:-1);
}
function exportCreative(ctx,n,img,w,h){
  if(n.figure==='sticky'){
    ctx.fillStyle='#0002';ctx.fill(new Path2D('M'+w*.83+' '+h+'V'+h*.83+'H'+w+'Z'));
  }
  if(n.figure!=='card')return;
  if(n.flipped){
    ctx.save();
    const shape=new Path2D();
    shape.addPath(new Path2D(paperPath),new DOMMatrix().scale(w/100,h/100));
    ctx.clip(shape);
    const scale=w>0 && n.w>0?w/n.w:1;
    ctx.strokeStyle='rgba(160,160,175,.16)';ctx.lineWidth=scale;
    ctx.beginPath();
    const step=32*scale;
    for(let x=-Math.ceil(h/step)*step;x<w+h;x+=step){
      ctx.moveTo(x,0);ctx.lineTo(x+h,h);
      ctx.moveTo(x,0);ctx.lineTo(x-h,h);
    }
    ctx.stroke();
    ctx.restore();
  }
  if(img?.naturalWidth){
    const {x=0,y=0,zoom=1,angle=0,fit,crop=[0,0,1,1]}=n.photoView||{};
    const [left,top,right,bottom]=crop;
    const sw=(right-left)*img.naturalWidth,sh=(bottom-top)*img.naturalHeight;
    const fw=fit?w:.86*w,fh=fit?h:.43*h;
    const turn=fit&&angle%180;
    const size=fit==='cover'?Math.max:Math.min;
    const ratio=size((turn?fh:fw)/sw,(turn?fw:fh)/sh)*zoom;
    const iw=fit==='fill' ? (turn?fh:fw)*zoom : sw*ratio;
    const ih=fit==='fill' ? (turn?fw:fh)*zoom : sh*ratio;
    ctx.save();
    if(fit){
      const outline=new Path2D();
      outline.addPath(new Path2D(paperPath),new DOMMatrix().scale(w/100,h/100));
      ctx.clip(outline);
    }else{
      ctx.beginPath();ctx.rect(.07*w,.075*h,fw,fh);ctx.clip();
    }
    ctx.translate(w/2+x*fw,(fit ? .5 : .29)*h+y*fh);ctx.rotate(angle*Math.PI/180);
    ctx.drawImage(img,left*img.naturalWidth,top*img.naturalHeight,sw,sh,-iw/2,-ih/2,iw,ih);ctx.restore();
  }
  ctx.save();drawCardInk(ctx,n,w,h);ctx.restore();
}
let drawingCard=null, cancelCardStroke=null;
function stopCardInk(switchTool=true){
  if(!drawingCard)return;
  cancelCardStroke?.();
  creativeEl(drawingCard.id)?.classList.remove('inking');
  creativeEl('card-draw').classList.remove('active');
  creativeEl('card-done').hidden=true;
  creativeEl('pencil-clear-all').title='Apagar todos os desenhos';
  drawingCard=null;
  if(switchTool&&currentTool==='pencil')setTool('select');
}
function beginCardInk(n){
  if(!n||n.figure!=='card')return;
  setTool('pencil');
  if(pencilSubTool==='erase')setPencilSubTool('draw');
  drawingCard=n;
  creativeEl('card-draw').classList.add('active');
  creativeEl('card-done').hidden=false;
  creativeEl('pencil-clear-all').title='Apagar desenhos desta face';
  const el=creativeEl(n.id);
  el.getAnimations().forEach(a=>a.finish());
  el.classList.add('inking');
}
function commitCardInk(n,ink){
  saveUndo();
  n.ink=ink;
  paintCardCanvas(creativeEl(n.id).querySelector('.face-ink'),n);
  syncCreative(n);updatePencilHistoryBtns();scheduleDraft();
}
function startCardStroke(e){
  const n=drawingCard,el=creativeEl(n.id);
  if(!el||cancelCardStroke)return;
  const canvas=el.querySelector('.face-ink');
  const inverse=el.querySelector('svg').getScreenCTM().inverse();
  const point=ev=>new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inverse);
  const inside=p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100;
  if(!inside(point(e)))return;
  const erase=pencilSubTool==='erase';
  const {size,...pen}=pencilSettings();
  const line={...pen,weight:size/Math.max(1,Math.min(n.w,n.h)),points:[]};
  let ink=n.ink||[],last,time;
  paintCardCanvas(canvas,n);
  const backing=document.createElement('canvas');
  backing.width=canvas.width;backing.height=canvas.height;
  backing.getContext('2d').drawImage(canvas,0,0);
  const ctx=canvas.getContext('2d');
  function move(ev){
    const p=point(ev);
    if(!inside(p))return;
    const x=p.x/100,y=p.y/100;
    if(erase){
      const remaining=ink.filter(s=>!strokeHitsEraser(
        {points:s.points.map(([a,b])=>[a*n.w,b*n.h])},
        [{x:x*n.w,y:y*n.h}],eraserWorldRadius));
      if(remaining.length!==ink.length){
        ink=remaining;paintCardCanvas(canvas,{...n,ink});
      }
      return;
    }
    const now=performance.now();
    if(last&&last.x===x&&last.y===y)return;
    const pressure=last?pencilPressure((x-last.x)*n.w,(y-last.y)*n.h,now-time):.5;
    last={x,y};time=now;
    if(line.style==='marker'&&ev.shiftKey&&line.points.length)line.points.length=1;
    line.points.push([x,y,pressure]);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(backing,0,0);
    drawCardInk(ctx,{ink:[line]},canvas.width,canvas.height);
  }
  function end(ev){
    if(ev?.type==='mouseup'&&ev.button!==0)return;
    window.removeEventListener('mousemove',move);
    window.removeEventListener('mouseup',end);
    window.removeEventListener('blur',end);
    cancelCardStroke=null;
    if(ev?.type==='mouseup'&&n===drawingCard&&nodes[n.id]===n){
      move(ev);
      if(!erase||ink.length!==(n.ink?.length||0))commitCardInk(n,erase?ink:[...ink,line]);
    }else paintCardCanvas(canvas,n);
  }
  cancelCardStroke=end;
  move(e);
  window.addEventListener('mousemove',move);
  window.addEventListener('mouseup',end);
  window.addEventListener('blur',end);
}
function syncCornerSlider(value,mixed=false){
  const slider=creativeEl('corner-round');
  slider.value=value;
  slider.style.setProperty('--fill',value+'%');
  const text=mixed?'Valores diferentes':value+'%';
  slider.title='Arredondar cantos · '+text;
  slider.setAttribute('aria-valuetext',text);
}

function syncCreative(n){
  if(drawingCard && (drawingCard!==n||!creativeEl(n.id)?.classList.contains('inking')))stopCardInk();
  const rounded=cornerTargets();
  creativeEl('corner-tools').hidden=!rounded.length;
  if(rounded.length){
    const value=rounded[0].cornerRound||0;
    syncCornerSlider(value,rounded.some(item=>(item.cornerRound||0)!==value));
  }
  const panel=creativeEl('creative-controls');
  const icon=iconKinds.has(n?.figure);
  const color=creativeEl('node-bg-color');
  syncStageColors(n);
  color.previousElementSibling.textContent=staged(n?.figure)?'Geral':icon?'Cor':'Fundo';
  color.title=staged(n?.figure)?'Cor de todas as etapas':icon?'Cor do ícone':'Cor de Fundo';
  creativeEl('node-border-color').parentElement.hidden=icon;
  const mode=n?.figure==='polygon'?'polygon':n?.figure==='card'?'card':n?.figure==='sticky'?'sticky':iconKinds.has(n?.figure)?'icon':'';
  panel.hidden=!mode;panel.dataset.mode=mode;
  if(!mode)return;
  creativeEl('adjust-photo').hidden=!n.photo;
  creativeEl('remove-photo').hidden=!n.photo;
  creativeEl('card-undo').disabled=!n.ink?.length;
  creativeEl('paper-shadow').classList.toggle('active',n.shadow!==false);
  creativeEl('polygon-count').value=n.sides||7;
  creativeEl('icon-weight').value=n.iconWeight||2;
}
function setupCreative(){
  const el=creativeEl;
  const menu=el('figure-menu');
  const icons=el('icon-picker');
  const grid=el('icon-grid');
  const search=el('icon-search'),category=el('icon-category');
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function list(){
    grid.replaceChildren();
    for(const kind of iconKinds){
      const name=figures[kind][0];
      if(!kind.startsWith('icon-'+category.value)||!plain(name).includes(plain(search.value)))continue;
      const b=document.createElement('button');
      b.title=name;b.setAttribute('aria-label',name);b.innerHTML=figureSVG(kind);
      b.onclick=()=>{icons.hidePopover();armFigure(kind)};
      grid.append(b);
    }
    if(!grid.children.length)grid.textContent='Nenhum ícone encontrado';
  }
  search.oninput=category.onchange=list;
  el('open-icons').onclick=()=>{
    const rect=el('open-icons').getBoundingClientRect();
    menu.hidePopover();icons.style.top=rect.bottom+6+'px';
    icons.style.left=Math.max(4,Math.min(rect.left,innerWidth-310))+'px';
    list();icons.showPopover();search.focus();
  };
  const selected=()=>nodes[[...selectedNodeIds][0]];
  el('flip-card').onclick=()=>{const n=selected();changeCreative(n,()=>flipCard(n),true)};
  el('card-done').onclick=()=>stopCardInk();
  el('card-draw').onclick=()=>beginCardInk(selected());
  el('card-undo').onclick=()=>{const n=selected();changeCreative(n,()=>n.ink.pop())};
  el('remove-photo').onclick=()=>removeFacePhoto(selected());
  el('adjust-photo').onclick=()=>editCardPhoto(selected());
  el('add-photo').onclick=()=>el('face-file').click();
  el('face-file').onchange=async e=>{
    const n=selected(),side=n?.flipped,file=e.target.files[0];e.target.value='';
    if(!file||n?.figure!=='card')return;
    try{
      const img=await createImageBitmap(file);
      const ratio=Math.min(1,1440/Math.max(img.width,img.height));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
      if(n.flipped===side)changeCreative(n,()=>{n.photo=c.toDataURL('image/webp',.9);n.photoView={...defaultPhotoView}});
    }catch{PalmUI.notice('Não foi possível abrir a imagem da carta.')}
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape')stopCardInk()});
  el('paper-shadow').onclick=()=>{
    const n=selected();changeCreative(n,()=>{n.shadow=n.shadow===false;});
  };
  el('make-node').onclick=()=>{
    const n=selected();changeCreative(n,()=>{
      delete n.figure;delete n.shadow;const obj=el(n.id);
      obj.removeAttribute('data-figure');obj.classList.remove('paper-shadow');obj.ondblclick=null;
      n.border='#3a3a50';n.bar='#e3ae45';n.title='Nota';
    });
  };
  el('icon-weight').onchange=e=>{
    const n=selected(),iconWeight=+e.target.value;
    changeCreative(n,()=>{n.iconWeight=iconWeight;});
  };
  const corners=el('corner-round');
  let editingCorners=false;
  corners.oninput=()=>{
    const targets=cornerTargets();
    if(!targets.length)return;
    if(!editingCorners)saveUndo();
    editingCorners=true;
    const value=corners.valueAsNumber;
    for(const item of targets){
      if(value)item.cornerRound=value;
      else delete item.cornerRound;
      el(item.id).querySelector('svg path').setAttribute('d',creativePath(item));
    }
    syncCornerSlider(value);
    scheduleDraft();
  };
  corners.onchange=corners.onblur=()=>{editingCorners=false;};
  el('polygon-count').onchange=e=>{
    const n=selected(),sides=Math.max(3,Math.min(24,Math.round(+e.target.value)));
    changeCreative(n,()=>{n.sides=sides;});
  };
  const mask=el('ip-mask');
  for(const key of Object.keys(shapeMasks))mask.add(new Option(figures[key][0],key));
  mask.onchange=()=>{
    const targets=bgImages.filter(img=>selectedBgImageIds.has(img.id)&&!img.locked);
    if(!targets.length)return;
    saveUndo();
    for(const img of targets){img.mask=mask.value;renderBgImage(img.id)}
    mask.blur();scheduleDraft();
  };
  const settings=markerPrefs();
  cpSetSwatch('marker-color',settings.color);
  el('marker-color').addEventListener('cp-change',e=>rememberTool('marker',{color:e.detail}));
  for(const k of ['size','opacity','square']){
    const input=el('marker-'+k);
    input.value=k==='square'?String(settings.square):settings[k];
    input.oninput=()=>rememberTool('marker',{[k]:k==='square'?input.value==='true':+input.value});
  }
  setupShapeFormats();
  el('marker-toggle').onclick=()=>setPencilSubTool(pencilSubTool==='marker'?'draw':'marker');
}
document.addEventListener('DOMContentLoaded',setupCreative);

function polygonPath(count){
  const sides=Math.min(24,Math.max(3,Math.round(count)||7));
  return 'M'+Array.from({length:sides},(_,i)=>{
    const angle=2*Math.PI*i/sides;
    return [50+50*Math.sin(angle),50-50*Math.cos(angle)].join(' ');
  }).join('L')+'Z';
}
// Only closed, straight-sided silhouettes. Decorative folds and card faces
// have separate overlays that must keep their original outlines.
function cornerTargets(){
  return [...selectedNodeIds].map(id=>nodes[id]).filter(n=>n?.figure &&
    n.figure!=='sticky' && !iconKinds.has(n.figure) && /^M[0-9 .LHV]+Z$/.test(figures[n.figure][1]));
}
function baseShapePath(n){
  if(staged(n.figure))return stagePath(n.figure,n.text.split('\n').length);
  const path=n.figure==='polygon'?polygonPath(n.sides):figures[n.figure][1];
  if(!n.cornerRound || !/^M[0-9 .LHV]+Z$/.test(path))return path;
  // Expand absolute M/L/H/V commands, including implicit line segments.
  const points=[];
  for(const [,cmd,args] of path.matchAll(/([MLHV])([0-9 .]+)/g)){
    const values=args.trim().split(/ +/).map(Number);
    if(cmd==='H')points.push([values[0],points.at(-1)[1]]);
    else if(cmd==='V')points.push([points.at(-1)[0],values[0]]);
    else for(let i=0;i<values.length;i+=2)points.push(values.slice(i,i+2));
  }
  // Limit both tangents to half the shorter adjacent edge.
  const length=([x,y],[u,v])=>Math.hypot(u-x,v-y);
  return points.map((p,i)=>{
    const prev=points.at(i-1),next=points[(i+1)%points.length];
    const trim=Math.min(length(p,prev),length(p,next))*n.cornerRound/200;
    const toward=q=>p.map((v,j)=>v+(q[j]-v)*trim/length(p,q)).join(' ');
    return (i?'L':'M')+toward(prev)+'Q'+p.join(' ')+' '+toward(next);
  }).join('')+'Z';
}
const shapeMasks={
  ellipse:'ellipse(50% 50% at 50% 50%)',
  diamond:'polygon(50% 0,100% 50%,50% 100%,0 50%)',
  triangle:'polygon(50% 0,100% 100%,0 100%)',
  hexagon:'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)',
  star:'polygon(50% 0,64% 34%,100% 37%,72% 61%,81% 100%,50% 79%,19% 100%,28% 61%,0 37%,36% 34%)'
};
function clipCreativeImage(ctx,img,x,y,w,h){
  if(!Object.hasOwn(shapeMasks,img.mask))return;
  const path=new Path2D();
  path.addPath(new Path2D(figures[img.mask][1]),new DOMMatrix().translate(x,y).scale(w/100,h/100));
  ctx.clip(path);
}

const defaultPhotoView={x:0,y:0,zoom:1,angle:0,fit:'contain'};
function positionPhoto(img,{x,y,zoom,angle,fit,crop}={}){
  img.onload=null;
  img.style.cssText='';
  const box=img.parentElement;
  box.classList.toggle('full-photo',!!fit);
  if(!fit){
    img.style.cssText='transform:translate('+(x||0)*100+'%,'+(y||0)*100+'%) rotate('+(angle||0)+'deg) scale('+(zoom||1)+')';
    return;
  }
  const sideways=angle%180!==0;
  Object.assign(img.style,{
    position:'absolute',left:(50+x*100)+'%',top:(50+y*100)+'%',
    width:sideways?'100cqh':'100%',height:sideways?'100cqw':'100%',
    objectFit:fit,transform:'translate(-50%,-50%) rotate('+angle+'deg) scale('+zoom+')'
  });
  if(!crop)return;
  if(!img.naturalWidth){
    img.onload=()=>positionPhoto(img,{x,y,zoom,angle,fit,crop});
    return;
  }
  // Size the original from the cropped aspect ratio, then center the selected pixels.
  const [l,t,r,b]=crop,cw=r-l,ch=b-t;
  const ratio=img.naturalWidth*cw/(img.naturalHeight*ch);
  const w=sideways?'100cqh':'100cqw',h=sideways?'100cqw':'100cqh';
  const fn=fit==='cover'?'max':'min';
  const width=fit==='fill'?w:fn+'('+w+', '+100*ratio+(sideways?'cqw':'cqh')+')';
  const height=fit==='fill'?h:fn+'('+h+', '+100/ratio+(sideways?'cqh':'cqw')+')';
  Object.assign(img.style,{
    objectFit:'fill',width:'calc('+width+' / '+cw+')',height:'calc('+height+' / '+ch+')',
    clipPath:'inset('+[t,1-r,1-b,l].map(v=>v*100+'%').join(' ')+')',
    transformOrigin:(l+r)*50+'% '+(t+b)*50+'%',
    transform:'translate('+(-(l+r)*50)+'%,'+(-(t+b)*50)+'%) rotate('+angle+'deg) scale('+zoom+')'
  });
}
function editCardPhoto(n){
  if(!n?.photo)return;
  stopCardInk();
  const dialog=creativeEl('photo-editor'),frame=creativeEl('photo-preview');
  const img=frame.querySelector('img'),slider=creativeEl('photo-zoom');
  const side=n.flipped,source=n.photo;
  const initial=n.photoView||{x:0,y:0,zoom:1,angle:0};
  let view={...initial},drag=null;
  const toggle=creativeEl('photo-crop'),box=creativeEl('crop-box'),clear=creativeEl('crop-clear');
  const hint=dialog.querySelector('small');
  let cutting=false;
  box.replaceChildren();
  for(const [edge,label] of Object.entries({nw:'superior esquerdo',n:'superior',ne:'superior direito',e:'direito',se:'inferior direito',s:'inferior',sw:'inferior esquerdo',w:'esquerdo'})){
    const handle=document.createElement('button');
    handle.type='button';handle.dataset.edge=edge;
    handle.setAttribute('aria-label','Ajustar recorte · '+label);
    handle.style.cssText='left:'+(edge.includes('w')?0:edge.includes('e')?100:50)+'%;top:'+(edge.includes('n')?0:edge.includes('s')?100:50)+'%;cursor:'+edge+'-resize';
    box.append(handle);
  }
  const whole=[0,0,1,1];
  function showCrop(){
    const [l,t,r,b]=view.crop||whole;
    for(const [key,value] of Object.entries({l,t,r,b}))frame.style.setProperty('--'+key,value*100+'%');
    Object.assign(box.style,{left:l*100+'%',top:t*100+'%',width:(r-l)*100+'%',height:(b-t)*100+'%'});
    clear.hidden=!view.crop;
  }
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  function adjust(edge,[l,t,r,b],dx,dy){
    if(!edge){
      dx=clamp(dx,-l,1-r);dy=clamp(dy,-t,1-b);
      view.crop=[l+dx,t+dy,r+dx,b+dy].map(v=>clamp(v,0,1));
    }else{
      const minX=Math.min(.25,32/frame.clientWidth),minY=Math.min(.25,32/frame.clientHeight);
      if(edge.includes('w'))l=clamp(l+dx,0,r-Math.min(minX,r-l));
      if(edge.includes('e'))r=clamp(r+dx,l+Math.min(minX,r-l),1);
      if(edge.includes('n'))t=clamp(t+dy,0,b-Math.min(minY,b-t));
      if(edge.includes('s'))b=clamp(b+dy,t+Math.min(minY,b-t),1);
      view.crop=[l,t,r,b];
    }
    if(view.crop.every((v,i)=>v===whole[i]))delete view.crop;
    showCrop();
  }
  toggle.onclick=()=>{
    if(!img.naturalWidth)return;
    fullView();cutting=!cutting;refresh();
    if(cutting)box.focus();
  };
  clear.onclick=()=>{delete view.crop;refresh()};
  frame.style.backgroundColor=n.color;
  img.src=source;
  function refresh(){
    const aspect=cutting?img.naturalWidth/img.naturalHeight:n.w/n.h;
    frame.style.aspectRatio=aspect;
    frame.style.width='min(100%,'+47*aspect+'dvh)';
    frame.classList.toggle('cropping',cutting);
    box.hidden=!cutting;
    toggle.setAttribute('aria-pressed',String(cutting));
    toggle.textContent=cutting?'Concluir':'Cortar';
    hint.textContent=cutting?'Arraste as alças para cortar ou mova a área selecionada':'Arraste ou use as setas · Role sobre a carta para ampliar';
    dialog.querySelector('.photo-modes').hidden=cutting;
    slider.closest('label').hidden=cutting;
    showCrop();
    if(cutting){positionPhoto(img,defaultPhotoView);return}
    slider.value=Math.round(view.zoom*100);
    dialog.querySelector('output').value=Math.round(view.zoom*100)+'%';
    for(const b of dialog.querySelectorAll('[data-fit]'))
      b.setAttribute('aria-pressed',String(view.fit===b.dataset.fit&&view.zoom===1&&!view.x&&!view.y));
    positionPhoto(img,view);
  }
  function fullView(){
    // Preserve the apparent size and center of older half-card photos on first movement.
    if(view.fit)return;
    const w=img.naturalWidth||1,h=img.naturalHeight||1;
    const old=Math.min(.86*n.w/w,.43*n.h/h);
    const next=view.angle%180?Math.min(n.h/w,n.w/h):Math.min(n.w/w,n.h/h);
    view={...view,fit:'contain',x:view.x*.86,y:view.y*.43-.21,zoom:bounded(view.zoom*old/next)};
  }
  const bounded=z=>Math.min(20,Math.max(.05,Math.round(z*100)/100));
  for(const b of dialog.querySelectorAll('[data-fit]'))b.onclick=()=>{
    view={...defaultPhotoView,angle:view.angle,fit:b.dataset.fit,...(view.crop?{crop:view.crop}:{})};refresh();
  };
  frame.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,edge:e.target.dataset.edge,crop:view.crop||whole};
  };
  frame.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    if(cutting){
      const rect=frame.getBoundingClientRect();
      adjust(drag.edge,drag.crop,(e.clientX-drag.x)/rect.width,(e.clientY-drag.y)/rect.height);
      return;
    }
    fullView();
    view.x+=(e.clientX-drag.x)/frame.clientWidth;
    view.y+=(e.clientY-drag.y)/frame.clientHeight;
    drag.x=e.clientX;drag.y=e.clientY;
    refresh();
  };
  frame.onlostpointercapture=()=>drag=null;
  frame.onwheel=e=>{
    e.preventDefault();e.stopPropagation();
    if(cutting)return;
    fullView();
    const rect=frame.getBoundingClientRect();
    const zoom=bounded(view.zoom*Math.exp(-Math.sign(e.deltaY)*.1));
    const factor=1-zoom/view.zoom;
    view.x+=((e.clientX-rect.left)/rect.width-.5-view.x)*factor;
    view.y+=((e.clientY-rect.top)/rect.height-.5-view.y)*factor;
    view.zoom=zoom;refresh();
  };
  slider.oninput=()=>{fullView();view.zoom=slider.value/100;refresh()};
  creativeEl('photo-turn').onclick=()=>{fullView();view.angle=(view.angle+90)%360;refresh()};
  creativeEl('photo-center').onclick=()=>{fullView();view.x=view.y=0;refresh()};
  creativeEl('photo-remove').onclick=()=>dialog.close('remove');
  creativeEl('photo-reset').onclick=()=>{view={...initial};cutting=false;refresh()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();dialog.close('apply')}
    if(e.key.startsWith('Arrow')&&e.target!==slider){
      e.preventDefault();
      const step=e.shiftKey ? .1 : .02;
      if(cutting){
        adjust(e.target.dataset.edge,view.crop||whole,e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,
          e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0);
        return;
      }
      fullView();
      view.x+=e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0;
      view.y+=e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0;
      refresh();
    }
  };
  dialog.returnValue='';
  dialog.onclose=()=>{
    img.removeAttribute('src');
    if(n.flipped!==side||n.photo!==source)return;
    if(dialog.returnValue==='remove')removeFacePhoto(n);
    else if(dialog.returnValue==='apply')changeCreative(n,()=>n.photoView=view);
  };
  refresh();dialog.showModal();
}

const sheetFormats={
  'Livre':null,'HD':[1280,720],'Full HD':[1920,1080],'4K':[3840,2160],
  'Clássico 4:3':[1024,768],'Instagram quadrado':[1080,1080],
  'Instagram vertical':[1080,1350],'Stories / Reels':[1080,1920],
  'Thumbnail YouTube':[1280,720],'Papel de parede':[screen.width,screen.height]
};
for(const [name,w,h] of [['A3',1123,1587],['A4',794,1123],['A5',559,794]]){
  sheetFormats[name+' retrato']=[w,h]; sheetFormats[name+' paisagem']=[h,w];
}
// Nominal trim sizes in millimetres. Keep the original artwork independent
// from the board scale and reuse the existing two-sided card editor.
const cardFormats={
  'Magic · MTG':[63,88], 'Pokémon':[63,88],
  'Pôquer':[63.5,88.9], 'Bridge':[57,89],
  'Euro':[59,92], 'USA':[56,87],
  'Mini Euro':[45,68], 'Mini USA':[41,63],
  'Tarô':[70,120], 'Quadrada':[70,70],
  'Japonês':[59,86], 'Grande':[80,120]
};

function setupShapeFormats(){
  const panel=creativeEl('shape-formats'), grid=creativeEl('shape-sizes');
  const standard=creativeEl('card-default'),rotate=creativeEl('shape-rotate');
  const form=creativeEl('shape-custom'), [width,height]=form.querySelectorAll('input');
  const toggle=creativeEl('shape-unit'), fields=[width,height];
  const pxPerCm=96/2.54;
  let cards=false,landscape=false,unit='px';
  // Keep the unrounded dimensions when switching units or rotating.
  const values=new Map();
  const display=px=>String(+(px/(unit==='cm'?pxPerCm:1)).toFixed(4)).replace('.',',');
  function read(field){
    const raw=field.value.trim().replace(',','.');
    const px=/^(?:\d+\.?\d*|\.\d+)$/.test(raw)?Number(raw)*(unit==='cm'?pxPerCm:1):NaN;
    values.set(field,px);
    field.setCustomValidity(!field.value||px>=1&&px<=32768?'':'Use uma medida entre '+(unit==='cm'?'0,0265':'1')+' e '+(unit==='cm'?'866,9866':'32768')+' '+unit+'.');
  }
  for(const field of fields)field.oninput=()=>read(field);
  function redraw(){
    for(const field of fields){
      const px=values.get(field);
      field.value=Number.isFinite(px)?display(px):'';
    }
    list();
  }
  toggle.onclick=()=>{
    if(fields.some(field=>field.value&&!field.reportValidity()))return;
    unit=unit==='px'?'cm':'px';
    const scroll=grid.scrollTop;
    redraw();
    grid.scrollTop=scroll;
  };
  function choose(w,h){
    panel.hidePopover();
    armFigure(cards?'card':'rect',{w,h});
  }
  function list(){
    grid.replaceChildren();
    rotate.setAttribute('aria-pressed',String(landscape));
    toggle.textContent=unit;
    toggle.title=unit==='px'?'Converter para centímetros':'Converter para pixels';
    toggle.setAttribute('aria-label',unit+' · '+toggle.title);
    const format=value=>{
      const px=cards?value*pxPerCm/10:value;
      return unit==='px'?String(Math.round(px)):(px/pxPerCm).toLocaleString('pt-BR',{maximumFractionDigits:2});
    };
    for(const [name,size] of Object.entries(cards?cardFormats:sheetFormats)){
      if(!size)continue;
      const [w,h]=landscape?[size[1],size[0]]:size;
      const button=document.createElement('button');
      const sample=document.createElement('i'),label=document.createElement('span'),measure=document.createElement('small');
      const scale=23/Math.max(w,h);
      sample.style.width=w*scale+'px';
      sample.style.height=h*scale+'px';
      label.textContent=name;
      measure.textContent=format(w)+' × '+format(h)+' '+unit;
      button.title=name+' · '+measure.textContent;
      button.append(sample,label,measure);
      button.onclick=()=>cards?choose(Math.round(w*pxPerCm/10),Math.round(h*pxPerCm/10)):choose(w,h);
      if(cards)button.title+=' ('+w+' × '+h+' mm)';
      grid.append(button);
    }
    grid.scrollTop=0;
  }
  standard.onclick=()=>{panel.hidePopover();armFigure('card')};
  rotate.onclick=()=>{
    if(fields.some(field=>field.value&&!field.reportValidity()))return;
    landscape=!landscape;
    const w=values.get(width);
    values.set(width,values.get(height));
    values.set(height,w);
    redraw();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    choose(values.get(width),values.get(height));
  };
  panel.onkeydown=e=>e.stopPropagation();
  function open(asCard){
    cards=asCard;
    const anchor=cards?creativeEl('elements-open'):figureButton;
    const r=(anchor.offsetWidth?anchor:creativeEl('insert-open')).getBoundingClientRect();
    figureMenu.hidePopover();
    standard.hidden=!cards;
    creativeEl('format-heading').textContent=cards?'Cartas':'Formatos';
    panel.setAttribute('aria-label',cards?'Cartas':'Formas personalizadas');
    landscape=false;form.reset();values.clear();
    for(const field of fields)field.setCustomValidity('');
    list();
    panel.showPopover();
    panel.style.left=Math.max(6,Math.min(r.left,innerWidth-panel.offsetWidth-6))+'px';
    panel.style.top=Math.max(6,Math.min(r.bottom+6,innerHeight-panel.offsetHeight-6))+'px';
    (cards?standard:grid.firstElementChild).focus({preventScroll:true});
  }
  creativeEl('open-shape-formats').onclick=()=>open(false);
  creativeEl('insert-card').onclick=()=>open(true);
}

// One line per band keeps labels searchable and portable in the Tree.
function staged(kind){return kind==='funnel'||kind==='pyramid'}
function stageInset(kind,t){return 34*(kind==='funnel'?t:1-t)}
function stagePath(kind,count){
  const a=stageInset(kind,0),b=stageInset(kind,1);
  let path='M'+a+' 0H'+(100-a)+'L'+(100-b)+' 100H'+b+'Z';
  for(let i=1;i<count;i++){
    const x=stageInset(kind,i/count);
    path+='M'+x+' '+100*i/count+'H'+(100-x);
  }
  return path;
}
function stageWidth(kind,i,count){
  return 96-2*Math.max(stageInset(kind,i/count),stageInset(kind,(i+1)/count));
}
function stageLabels(field,n){
  const labels=n.text.split('\n');
  field.replaceChildren();
  labels.forEach((label,i)=>{
    const row=document.createElement('span');
    row.className='stage-label';
    row.style.width=stageWidth(n.figure,i,labels.length)+'%';
    row.textContent=label;
    row.title=label||'Duplo clique para editar';
    field.append(row);
    row.ondblclick=e=>{
      e.stopPropagation();
      if(row.firstElementChild)return;
      const input=document.createElement('input');
      input.value=labels[i];
      input.setAttribute('aria-label','Etapa '+(i+1));
      for(const name of ['mousedown','click','input','beforeinput','compositionend','paste','copy','cut'])input.addEventListener(name,event=>event.stopPropagation());
      let saved=false;
      input.oninput=()=>{
        if(!saved)saveUndo();
        saved=true;
        labels[i]=input.value;
        n.text=labels.join('\n');
        scheduleDraft();
      };
      input.onkeydown=event=>{
        event.stopPropagation();
        if(event.isComposing)return;
        if(event.key==='Escape'){labels[i]=label;n.text=labels.join('\n');scheduleDraft()}
        if(['Enter','Escape','Tab'].includes(event.key)){
          event.preventDefault();
          input.blur();
          if(event.key==='Tab')field.children[i+(event.shiftKey?-1:1)]?.dispatchEvent(new MouseEvent('dblclick'));
        }
      };
      input.onblur=()=>{row.textContent=labels[i];row.title=labels[i]||'Duplo clique para editar'};
      row.replaceChildren(input);
      input.focus();input.select();
    };
  });
}
function stageControls(el,n){
  const controls=document.createElement('div');
  controls.className='stage-controls';
  el.append(controls);
  const labels=n.text.split('\n');
  for(const delta of [1,-1]){
    const button=document.createElement('button');
    button.title=delta>0?'Adicionar etapa':'Remover última etapa';
    button.setAttribute('aria-label',button.title);
    button.textContent=delta>0?'+':'−';
    button.disabled=delta<0&&labels.length===1;
    button.onmousedown=e=>e.stopPropagation();
    button.onclick=e=>{
      e.stopPropagation();
      saveUndo();
      const list=n.text.split('\n');
      if(delta>0)list.push('Etapa '+(list.length+1));
      else {
        list.pop();
        if(n.stageColors)n.stageColors=n.stageColors.slice(0,list.length);
      }
      n.text=list.join('\n');
      n.h=Math.max(n.h,list.length*((n.fontSize||16)*1.5+12));
      renderNode(n.id);syncFrames();renderWires();updateStatus();scheduleDraft();
    };
    controls.append(button);
  }
}

// The same normalized trapezoids drive the editor, thumbnails and exports.
function stageBands(n,draw){
  const count=n.text.split('\n').length;
  for(let i=0;i<count;i++){
    const a=stageInset(n.figure,i/count),b=stageInset(n.figure,(i+1)/count);
    const top=100*i/count,bottom=100*(i+1)/count;
    draw('M'+a+' '+top+'H'+(100-a)+'L'+(100-b)+' '+bottom+'H'+b+'Z',n.stageColors?.[i],i);
  }
}
function mountBands(svg,n){
  const outline=svg.firstElementChild;
  outline.setAttribute('fill','none');
  outline.setAttribute('stroke','none');
  stageBands(n,(d,color,i)=>{
    const band=document.createElementNS(svg.namespaceURI,'path');
    band.dataset.band=i;
    band.setAttribute('d',d);
    band.setAttribute('stroke','none');
    band.style.fill=color||'';
    svg.append(band);
  });
  const edge=outline.cloneNode();
  edge.removeAttribute('stroke');
  svg.append(edge);
}
function paintBands(ctx,n,x,y,w,h,vector,region){
  ctx.save();
  const base=ctx.fillStyle;
  const fill=vector&&n.gradient?vector.gradient(n.gradient):base;
  const transform=new DOMMatrix().translate(x,y).scale(w/100,h/100);
  if(vector)ctx.transform(transform.a,0,0,transform.d,x,y);
  stageBands(n,(d,color)=>{
    if(vector)vector.path(ctx,d,region,{fill:color||fill,stroke:'none'});
    else{
      const path=new Path2D();
      path.addPath(new Path2D(d),transform);
      ctx.fillStyle=color||base;
      ctx.fill(path);
    }
  });
  ctx.restore();
}
function syncStageColors(n){
  const box=creativeEl('stage-colors');
  if(!staged(n?.figure)){
    box.hidden=true;
    box.owner=null;
    return;
  }
  box.hidden=false;
  const labels=n.text.split('\n');
  if(box.owner!==n||box.childElementCount!==labels.length){
    box.owner=n;
    box.replaceChildren();
    labels.forEach((_,i)=>{
      const cell=document.createElement('label'),button=document.createElement('button');
      cell.textContent=String(i+1);
      button.className='cp-swatch';
      button.type='button';
      button.title='Cor da etapa '+(i+1);
      button.setAttribute('aria-label',button.title);
      button.previewColor=color=>{
        const band=creativeEl(n.id)?.querySelector('[data-band="'+i+'"]');
        if(band)band.style.fill=color??n.stageColors?.[i]??'';
      };
      button.addEventListener('cp-change',e=>{
        if(nodes[n.id]!==n)return;
        (n.stageColors??=[])[i]=e.detail;
        button.previewColor(null);
        scheduleDraft();
      });
      cpBindSwatch(button);
      cell.append(button);box.append(cell);
    });
  }
  for(const [i,cell] of Array.from(box.children).entries()){
    const button=cell.firstElementChild;
    button.style.background=button.dataset.value=n.stageColors?.[i]||n.color;
  }
}

// A local preference for new geometry. Existing shapes only change on Apply.
const shapeLook=(()=>{
  const key='palm-shape-look-v1';
  const palette={color:'#243f38',border:'#67cea0'};
  let mode='auto',tint=palette.color;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(['plain','glass','ink'].includes(saved?.mode))mode=saved.mode;
    // Older builds persisted their factory tint even when only changing styles.
    if(/^#[0-9a-f]{6}$/i.test(saved?.tint)&&
       (saved.customTint||saved.tint.toLowerCase()!=='#46b9a8'))tint=saved.tint;
  }catch{}
  const eligible=kind=>kind&&!['text','card','sticky'].includes(kind)&&!iconKinds.has(kind)&&!staged(kind);
  const targets=()=>[...selectedNodeIds].map(id=>nodes[id]).filter(n=>eligible(n?.figure)&&!n.locked);
  function defaults(kind){
    if(!eligible(kind)||mode==='auto')return {};
    if(mode==='glass')return {shapeLook:mode,color:tint};
    return {shapeLook:mode};
  }
  function setup(menu){
    const footer=document.createElement('div'),panel=document.createElement('section');
    footer.id='shape-footer';panel.id='shape-look';panel.hidden=true;
    footer.append(creativeEl('open-shape-formats'));
    const gear=document.createElement('button');
    PalmUI.replace(gear,'settings','Estilo das formas');
    gear.id='shape-settings';gear.setAttribute('aria-controls',panel.id);
    footer.append(gear);menu.append(footer,panel);
    panel.innerHTML='<div id="look-options"></div><div id="look-tint">Cor do vidro<button class="cp-swatch" data-opaque="true" aria-label="Cor do vidro"></button></div><button id="look-apply">Aplicar à seleção</button>';
    const options=panel.firstElementChild,swatch=panel.querySelector('.cp-swatch');
    const apply=panel.lastElementChild;
    const reset=document.createElement('button');
    reset.id='look-reset';
    PalmUI.replace(reset,'undo','Restaurar cor padrão do vidro');
    swatch.after(reset);
    let tintChosen=false;
    options.style.setProperty('--shape-fill',palette.color);
    options.style.setProperty('--shape-edge',palette.border);
    function sync(){
      options.style.setProperty('--shape-fill',creationPrefs.prefs.shape);
      options.style.setProperty('--shape-edge',creationPrefs.prefs.edge);
      const inherited=document.documentElement.matches('[data-theme=glass][data-glass-shapes]');
      const active=mode==='auto'?(inherited?'glass':'plain'):mode;
      for(const b of options.children)b.setAttribute('aria-pressed',String(b.dataset.look===active));
      swatch.parentElement.hidden=active!=='glass';
      reset.hidden=tint===palette.color;
      swatch.style.background=swatch.dataset.value=tint;
      options.style.setProperty('--tint',tint);
      apply.hidden=!targets().length;
      gear.setAttribute('aria-expanded',String(!panel.hidden));
    }
    function save(){
      try{localStorage.setItem(key,JSON.stringify({mode,tint,customTint:tint!==palette.color}))}catch{}
      sync();
    }
    for(const [value,label] of [['plain','Padrão'],['glass','Vidro'],['ink','À mão']]){
      const b=document.createElement('button');
      b.dataset.look=value;
      b.innerHTML='<svg viewBox="-6 -10 112 120" preserveAspectRatio="none"><path d="'+creativePath({figure:'rect',shapeLook:value})+'"/></svg>'+label;
      b.onclick=()=>{mode=value;save()};
      options.append(b);
    }
    swatch.previewColor=c=>options.style.setProperty('--tint',c||tint);
    swatch.commitDraft=c=>{tint=c;tintChosen=true;mode='glass';save()};
    reset.onclick=()=>{tint=palette.color;tintChosen=false;save()};
    cpBindSwatch(swatch);
    gear.onclick=()=>{
      panel.hidden=!panel.hidden;sync();
      if(!panel.hidden)panel.scrollIntoView({block:'nearest'});
    };
    apply.onclick=()=>{
      const list=targets();
      if(!list.length)return;
      saveUndo();
      for(const n of list){
        n.shapeLook=options.querySelector('[aria-pressed=true]').dataset.look;
        // A saved glass tint is a creation preference, not a recolor command.
        if(n.shapeLook==='glass'&&tintChosen){n.color=tint;delete n.gradient}
        renderNode(n.id);
      }
      menu.hidePopover();updateNodeColorPickers();updateStatus();scheduleDraft();
    };
    menu.addEventListener('beforetoggle',()=>{panel.hidden=true;tintChosen=false;sync()});
    sync();
  }
  return {palette,defaults,setup,get mode(){return mode},get tint(){return tint},
    configure(next,color){
      mode=next;tint=color;
      localStorage.setItem(key,JSON.stringify({mode,tint,customTint:tint!==palette.color}));
    }};

})();

// Sample each closed contour twice with smooth, repeatable pen drift.
// Cache by geometry so moving or zooming a shape never changes its ink.
const inkContours=new Map();
function creativePath(n){
  const source=baseShapePath(n);
  if(n.shapeLook!=='ink')return source;
  if(inkContours.has(source))return inkContours.get(source);
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  let result='';
  for(const part of source.split(/(?=M)/)){
    path.setAttribute('d',part);
    const length=path.getTotalLength(),steps=Math.ceil(length/3);
    if(!steps)continue;
    const closed=part.endsWith('Z');
    for(let pass=0;pass<(closed?2:1);pass++){
      for(let i=0;i<=steps;i++){
        const t=i/steps,s=t*length;
        const p=path.getPointAtLength(s);
        const wave=k=>Math.sin(t*2*Math.PI*k+pass*3.7+k);
        const x=p.x+.68*wave(4)+.35*wave(11)+.16*wave(29);
        const y=p.y+.75*wave(3)+.32*wave(9)+.17*wave(26);
        result+=(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
      }
      if(closed)result+='Z';
    }
  }
  if(inkContours.size>=128)inkContours.delete(inkContours.keys().next().value);
  inkContours.set(source,result);
  return result;
}
