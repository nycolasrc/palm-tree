// Folhas: o livro pertence ao snapshot da Tree, a seleção pertence à sessão.
(() => {
  const pages=()=>pageBook.pages, uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const chosen=new Set(), selected=()=>pages().filter(p=>chosen.has(p.id));
  let active, drawing=false, limits=true, showId, timer;
  const presets=sheetFormats;
  function el(parent,tag,text,cls){
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    parent.append(n);return n;
  }
  function btn(parent,text,fn,title=text){
    const b=el(parent,'button',text); b.type='button';b.title=title;b.ariaLabel=title;
    if(['Criar','＋ Apresentação','▶ Apresentar','Exportar'].includes(text))b.classList.add('pt-primary');
    if(['Excluir','Excluir apresentação','Remover'].includes(text))b.classList.add('pt-danger');
    b.onclick=fn;return b;
  }
  function field(parent,text,type,value,change){
    const label=el(parent,'label',text);
    const input=el(label,Array.isArray(type)?'select':'input');
    if(Array.isArray(type))for(const t of type)input.add(new Option(t,t));
    else input.type=type;
    if(type==='checkbox')input.checked=value;else input.value=value;
    if(change)input.onchange=()=>change(type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value);
    return input;
  }
  const style=el(document.head,'style',`
  .pt-pages{position:fixed;top:68px;left:12px;width:min(302px,100vw - 24px);max-height:calc(100dvh - 90px);overflow:auto;background:var(--panel);color:var(--text);box-shadow:0 12px 36px #0006;border:1px solid var(--border2);border-radius:14px;padding:10px;z-index:102;font:12px var(--ui-font);color-scheme:dark}
  .pt-pages *{box-sizing:border-box}
  .pt-pages header,.pt-row,.pt-pages label{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:5px 0}
  .pt-pages header,.pt-pages label{justify-content:space-between}
  .pt-pages button,.pt-pages select,.pt-pages input,.pt-tag{font:inherit;background:var(--bg3);color:inherit;border:1px solid var(--border);border-radius:7px;padding:5px 8px;max-width:100%;min-width:0}
  .pt-pages input:not([type=checkbox]),.pt-pages select{width:62%}
  .pt-pages label:has(select,input:not([type=checkbox])){font-size:11px}
  .pt-pages label :is(input,select){font-size:12px}
  #lib-detail .pt-value{display:grid;gap:6px;font-size:12px;color:var(--text)}
  #lib-detail .pt-value input{width:100%;box-sizing:border-box;font-size:13px}
  #lib-detail .pt-value input:focus{outline:1px solid var(--accent)}
  body.zen aside.pt-pages{display:none}
  .pt-pages header{font-size:13px;padding-left:4px;margin:0 0 8px}
  .pt-pages header button{font-size:18px;line-height:1;background:transparent;border:0}
  .pt-pages :is(input,select){background:var(--bg);border-color:var(--border2)}
  .pt-pages :focus-visible{outline:1px solid var(--accent);outline-offset:1px}
  .pt-pages input[type=checkbox]{accent-color:var(--accent)}
  .pt-pages .pt-row>button{flex:auto;min-height:26px;padding:3px 6px}
  .pt-pages .pt-primary{color:#87dcb0;font-weight:500}
  .pt-pages .pt-danger{color:#ff9c9c}
  .pt-pages p,.pt-pages output{font-size:11px;color:var(--text2);line-height:1.5}
  .pt-pages .pt-colors{display:flex;gap:22px;justify-content:flex-end}
  .pt-pages button.cp-swatch{padding:0;border-radius:4px;border-color:var(--border2)}
  .pt-pages summary::marker{color:var(--text2)}
  .pt-pages{scrollbar-width:thin;scrollbar-color:var(--border2) transparent}
  .pt-pages button,.pt-tag{cursor:pointer}
  .pt-pages button:hover,.pt-pages .on,.pt-tag:hover{background:#245547;color:#9ff7cc;border-color:#60d59f}
  .pt-pages details{border-top:1px solid var(--border2);padding:8px 0;margin-top:7px}
  .pt-pages summary{cursor:pointer;font-weight:600}
  .pt-list{max-height:30vh;overflow:auto}
  .pt-list button{display:flex;text-align:left;align-items:center;width:100%;gap:7px;overflow-wrap:anywhere;margin:3px 0}
  .pt-list canvas{max-width:66px;max-height:43px;flex:none}
  .pt-plane{position:absolute;top:0;left:0;width:0;height:0;pointer-events:none;transform-origin:0 0;z-index:12}
  .pt-outline{position:absolute;box-sizing:border-box;pointer-events:none}
  .pt-tag{position:absolute;bottom:100%;left:0;white-space:nowrap;pointer-events:auto;touch-action:none;transform-origin:left bottom;color:#ddd;font:12px Poppins,sans-serif;max-width:260px;overflow:hidden;text-overflow:ellipsis;cursor:move}
  .pt-grip{position:absolute;bottom:-6px;right:-6px;background:#62dba4;width:12px;height:12px;pointer-events:auto;cursor:nwse-resize;touch-action:none}
  .pt-pages canvas{max-width:100%}
  .pt-pages [hidden]{display:none!important}
  .pt-pages{padding:12px;width:min(316px,100vw - 24px)}
  .pt-pages header{font-size:15px;margin-bottom:10px}
  .pt-pages button:disabled{opacity:.4;cursor:default}
  .pt-pages button.pt-cta{background:#79dbaa;color:#11261e;font-weight:600;border-color:transparent}
  .pt-pages button.pt-cta:hover{background:#98e8bf}
  .pt-pages .pt-search input:not([type=checkbox]){width:100%}
  .pt-caption{display:flex;align-items:center;justify-content:space-between;margin:13px 0 6px;color:var(--text2);font-size:10px}
  .pt-caption strong{color:var(--text);font-size:12px}
  .pt-caption button{background:none;border:none;color:#87dcb0;padding:2px 0;font-size:11px}
  .pt-pages .pt-empty{padding:18px 12px;text-align:center;background:var(--bg2);border-radius:10px;line-height:1.6;margin:8px 0}
  .pt-empty strong{font-size:14px}
  .pt-empty button{margin-top:6px}
  .pt-tray,.pt-list{position:relative;max-height:min(27vh,222px);overflow:auto;scrollbar-width:thin;scrollbar-color:var(--border2) transparent}
  .pt-tray button,.pt-list button{width:100%;display:flex;align-items:center;gap:9px;text-align:left;background:var(--bg2);margin:0 0 4px;padding:6px 8px;min-height:55px}
  .pt-tray button>div,.pt-list button>div{min-width:0;flex:1}
  .pt-pages :is(.pt-tray,.pt-list) canvas{width:71px;height:40px;object-fit:contain;border-radius:4px;background:#14141b;outline:1px solid #ffffff18;flex:none}
  .pt-pages :is(.pt-tray,.pt-list) :is(strong,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
  .pt-pages :is(.pt-tray,.pt-list) small{font-weight:400;opacity:.77;margin-top:2px}
  .pt-pages .pt-tray .pt-drop{box-shadow:inset 0 2px #87dcb0}
  .pt-tray button>*{pointer-events:none}
  .pt-item{display:flex;align-items:center;gap:7px}
  .pt-item input{flex:none;cursor:pointer}
  .pt-item button{flex:1;min-width:0}
  .pt-pages :is(.pt-tray,.pt-list) button:not(.on):hover{background:var(--panel2);color:var(--text);border-color:var(--border2)}
  .pt-pages .pt-start::before{content:'';display:inline-block;margin-right:6px;border:5px solid transparent;border-left:8px solid currentColor;border-right:0;vertical-align:-1px}
  .pt-pages .pt-row .pt-move{min-width:24px}
  .pt-pages .pt-row>button:disabled:hover{background:var(--bg3);color:var(--text2)}
  .pt-pages .pt-row>button.pt-cta:disabled{background:var(--bg3);color:var(--text2)}
  .pt-pages .pt-dimensions{display:flex;gap:10px}
  .pt-pages .pt-dimensions label{flex:1;flex-wrap:nowrap}
  .pt-pages .pt-dimensions input[type=number]{flex:1}
  .pt-pages .pt-colors{justify-content:space-between}
  .pt-pages .pt-colors label{gap:7px}
  .pt-pages .pt-colors label:last-child{flex-direction:row-reverse}
  .pt-pages .pt-colors label:nth-child(2){margin-right:auto}
  .pt-pages .pt-colors{gap:13px}
  .pt-pages button.pt-move{font-size:14px}
  .pt-pages .pt-tray .on,.pt-pages .pt-list .on{border-color:#68d9a4;background:#22453e}
  .pt-pages .pt-row>select{flex:1}
  .pt-pages .pt-row>select+button{flex:none;font-size:16px;padding:1px 8px}
  .pt-inspector{border-top:1px solid var(--border2);padding-top:5px;margin-top:10px}
  .pt-inspector .pt-row strong{margin-right:auto}
  .pt-pages .pt-inspector .pt-row button{flex:none;font-size:11px}
  .pt-pages textarea{resize:vertical;display:block;width:100%;padding:7px 9px;background:var(--bg);color:inherit;font:inherit;font-size:11px;border:1px solid var(--border2);border-radius:7px;margin:8px 0}
  .pt-pages details{padding:7px 0;margin-top:3px}
  .pt-pages details[open]>summary{margin-bottom:8px}
  .pt-choices{max-height:45vh;overflow:auto}
  .pt-choices label{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:7px;cursor:pointer;overflow-wrap:anywhere}
  .pt-choices input{accent-color:var(--accent)}

  `);
  const panel=el(document.body,'aside',null,'pt-pages');panel.hidden=true;
  const plane=el(canvasWrap,'div',null,'pt-plane');
  const toggle=document.getElementById('pt-open');
  const row=p=>el(p,'div',null,'pt-row');
  const section=(p,title)=>{const d=el(p,'details');el(d,'summary',title);return d};
  const presentToggle=document.getElementById('pt-present');
  const head=el(panel,'header'),heading=el(head,'strong','Folhas');
  btn(head,'×',closePanel,'Fechar painel');
  let currentPanel=null;
  function closePanel(){setPanel(null)}
  function setPanel(button){
    cpCancelWithin(panel);
    drawing=false;
    currentPanel=button;
    panel.hidden=!button;
    for(const control of [toggle,presentToggle]){
      control.classList.toggle('active',control===button);
      control.setAttribute('aria-expanded',String(control===button));
    }
    if(!button)return outline();
    const presenting=button===presentToggle;
    heading.textContent=button.ariaLabel;
    for(const control of [preset.parentElement,add,actions,edit,search.parentElement,listBox,caption])control.hidden=presenting;
    config.hidden=!presenting;
    scope.value=presenting?'Apresentação':'Atual';
    preview.hidden=true;message.textContent='';options();
    downloads.hidden=false;downloads.open=false;
    refresh();
    panel.scrollTop=0;
  }
  for(const button of [toggle,presentToggle])
    button.onclick=()=>setPanel(currentPanel===button?null:button);
  for(const type of ['keydown','keyup','mousedown','wheel','pointerdown','click'])panel.addEventListener(type,e=>{
    if(type==='keydown'&&e.target.closest('option')){e.stopPropagation();return}
    if(type==='keydown'&&e.key==='Escape'){if(!cpCancelWithin(panel))closePanel();e.stopPropagation();return}
    if(type==='keydown'&&(e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)&&!e.target.matches('input,textarea'))return;
    e.stopPropagation();
  });
  const preset=field(panel,'Formato',Object.keys(presets),'Livre');
  preset.ariaLabel='Formato da Folha';
  preset.classList.add('pt-format');
  for(const option of preset.options){
    const size=presets[option.value];
    if(!size)continue;
    const [w,h]=size,unit=16/Math.max(w,h);
    option.style.setProperty('--paper-w',Math.round(w*unit)+'px');
    option.style.setProperty('--paper-h',Math.round(h*unit)+'px');
    option.dataset.dimensions=w+' × '+h;
  }
  const paper=document.createElement('i');
  paper.className='page-sample';paper.ariaHidden='true';
  preset.before(paper);
  function sample(){
    const size=presets[preset.value];
    const [w,h]=size||[1,1],scale=20/Math.max(w,h);
    paper.style.width=w*scale+'px';paper.style.height=h*scale+'px';
    paper.style.borderStyle=size?'solid':'dashed';
    preset.title=size?w+' × '+h+' px · '+(w===h?'Quadrada':w>h?'Paisagem':'Retrato'):'Dimensões livres';
    paper.title=preset.title;
  }
  preset.addEventListener('change',sample);sample();
  const add=row(panel);
  const pen=btn(add,'＋ Desenhar',()=>{drawing=!drawing;outline()},'Arraste no quadro. Esc cancela');
  const create=btn(add,'Criar',()=>{
    const [w,h]=presets[preset.value]||[800,600];
    const c=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
    make(c.x-w/2,c.y-h/2,w,h);focusPage(active);
  });
  create.className='pt-cta';add.prepend(create);
  btn(add,'Da seleção',()=>{
    const chosenItems=selection();
    const b=bounds([...chosenItems]);
    if(!b)return notice('Selecione elementos no quadro.');
    make(b.x-20,b.y-20,b.width+40,b.height+40);
  });
  add.classList.add('page-create');
  for(const [i,key] of ['plus','pencil','select'].entries()){
    const b=add.children[i];b.textContent=b.textContent.replace('＋ ','');
    b.insertAdjacentHTML('afterbegin',PalmUI.icon(key));
  }
  const caption=el(panel,'div',null,'pt-caption');
  const count=el(caption,'strong');
  const all=btn(caption,'Selecionar todas',()=>{
    const visible=matches();
    if(visible.length&&visible.some(p=>!chosen.has(p.id))){
      for(const p of visible)chosen.add(p.id);
    }else chosen.clear();
    active=selected()[0];refresh();
  });
  const search=field(panel,'','search','');
  search.placeholder='Buscar Folhas';search.ariaLabel='Buscar Folhas';
  search.parentElement.className='pt-search';search.oninput=list;
  const matches=()=>pages().filter(p=>p.name.toLowerCase().includes(search.value.toLowerCase()));
  const listBox=el(panel,'div',null,'pt-list');
  const actions=row(panel);
  btn(actions,'Duplicar',()=>duplicate());
  btn(actions,'Excluir',remove);
  btn(actions,'Grade',gridPages);
  btn(actions,'Limites',()=>{limits=!limits;outline()},'Mostrar ou ocultar limites');
  const edit=section(panel,'Propriedades');edit.open=true;
  const props=el(edit,'div');
  const config=el(panel,'div');
  const downloads=section(panel,'Exportar');
  downloads.classList.add('page-downloads');
  const message=el(panel,'output');message.role='status';
  function change(fn){
    saveUndo();fn();refresh();scheduleDraft();
  }
  function pick(p,multi=false){
    if(!multi)chosen.clear();
    if(p){if(multi&&chosen.has(p.id))chosen.delete(p.id);else chosen.add(p.id)}
    active=p&&chosen.has(p.id)?p:selected().at(-1);
    refresh();
  }
  function make(x,y,w,h){
    if(!(w>=1&&h>=1))return;
    const p=TreePages.create(uid(),'Folha '+(pages().length+1),{x,y},{x:x+w,y:y+h});
    Object.assign(p,{mode:'Contêiner',fill:'transparent',border:'#68d9a4'});
    drawing=false;limits=true;search.value='';
    change(()=>{pages().push(p);chosen.clear();chosen.add(p.id);active=p});
  }
  function focusPage(p){
    if(!p)return;
    if(innerWidth<620&&!panel.hidden)closePanel();
    const inset=panel.hidden?0:Math.min(335,canvasWrap.clientWidth/2);
    const f=TreePages.fit(p,Math.max(1,canvasWrap.clientWidth-inset-64),Math.max(1,canvasWrap.clientHeight-96));
    viewX=f.x+inset+32;viewY=f.y+48;viewScale=f.scale;applyTransform();
  }
  function list(){
    if(currentPanel!==toggle)return;
    count.textContent=chosen.size?chosen.size+' de '+pages().length+' selecionada'+(chosen.size===1?'':'s'):'Folhas · '+pages().length;
    const visible=matches();
    all.textContent=chosen.size&&visible.every(p=>chosen.has(p.id))?'Limpar seleção':'Selecionar todas';
    all.hidden=!pages().length;
    all.disabled=!chosen.size&&!visible.length;
    all.ariaLabel=all.title=all.textContent;
    search.parentElement.hidden=pages().length<3&&!search.value;
    actions.hidden=!pages().length;
    actions.children[0].disabled=!chosen.size;
    actions.children[1].disabled=!selected().some(p=>!p.locked);
    listBox.replaceChildren();
    const sections=new Map();
    pages().forEach((p,i)=>{
      if(!p.name.toLowerCase().includes(search.value.toLowerCase()))return;
      let parent=listBox;
      if(p.section){
        if(!sections.has(p.section)){const group=section(listBox,p.section);group.open=true;sections.set(p.section,group)}
        parent=sections.get(p.section);
      }
      const item=el(parent,'div',null,'pt-item');
      const mark=el(item,'input');
      mark.type='checkbox';mark.ariaLabel='Selecionar '+p.name;mark.checked=chosen.has(p.id);
      mark.onchange=()=>pick(p,true);
      const b=btn(item,'',e=>{pick(p,e.ctrlKey||e.metaKey||e.shiftKey);if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)focusPage(p)},p.name);
      b.classList.toggle('on',chosen.has(p.id));
      b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('application/x-palm-page',p.id);
      b.ondragover=e=>e.preventDefault();b.ondrop=e=>{
        e.preventDefault();const id=e.dataTransfer.getData('application/x-palm-page');
        if(pages().some(q=>q.id===id))change(()=>{pageBook.pages=TreePages.reorder(pages(),id,i)});
      };
      const preview=el(b,'canvas');preview.width=1;preview.height=1;
      const label=el(b,'div');
      el(label,'strong',(i+1)+' · '+p.name);
      el(label,'small',Math.round(p.width)+' × '+Math.round(p.height)+' · '+(p.locked?'Bloqueada':p.mode));
      b.setAttribute('aria-pressed',String(chosen.has(p.id)));
      requestAnimationFrame(()=>{if(preview.isConnected&&!panel.hidden)try{paint(preview,p,Math.min(120/p.width,80/p.height))}catch{}});
    });
    if(!listBox.childElementCount)el(listBox,'p',pages().length?'Nenhuma Folha encontrada.':'Escolha um formato ou desenhe uma área no quadro.','pt-empty');

  }
  function properties(){
    cpCancelWithin(props);
    props.replaceChildren();edit.hidden=!active||currentPanel!==toggle;if(edit.hidden)return;
    const selection=selected(),editable=selection.filter(q=>!q.locked);
    const targets=new Set(editable);
    const p=targets.has(active)?active:editable[0];
    const mixed=key=>editable.some(q=>q[key]!==p[key]);
    if(selection.length>1)el(props,'p',selection.length+' selecionadas · '+editable.length+' editáveis');
    const set=(key,v)=>{
      const items=key==='locked'?selection:editable;
      if(items.every(q=>q[key]===v))return;
      saveUndo();
      for(const q of items)q[key]=v;
      outline();redrawAllStrokes();list();scheduleDraft();
      if(key==='locked')properties();
      if(key==='name')configure();
    };
    const lock=field(props,'Bloquear','checkbox',!editable.length,v=>set('locked',v));
    lock.indeterminate=editable.length>0&&editable.length<selection.length;
    if(!p)return;
    const name=field(props,'Nome','text',mixed('name')?'':p.name,v=>{
      if(v.trim())set('name',v.trim());
      properties();
    });
    name.placeholder='Vários nomes';
    const group=field(props,'Seção','text',mixed('section')?'':p.section||'',v=>set('section',v.trim()));
    group.placeholder=mixed('section')?'Várias seções':'Sem seção';
    const mode=field(props,'Modo',['Contêiner','Livre','Recorte'],p.mode,v=>set('mode',v));
    if(mixed('mode')){
      const option=new Option('Vários modos','',true,true);
      option.disabled=true;mode.add(option,0);
    }
    const dimensions=el(props,'div',null,'pt-dimensions');
    for(const [k,label] of [['width','Largura'],['height','Altura']]){
      const size=field(dimensions,label,'number',mixed(k)?'':p[k],v=>Number.isFinite(v)&&v>=1?set(k,v):properties());
      size.min=1;size.placeholder='—';
    }
    const colors=el(props,'div',null,'pt-colors');
    for(const [key,label] of [['border','Borda'],['fill','Fundo']]){
      const swatch=btn(el(colors,'label',label),'',null,label);
      swatch.className='cp-swatch';
      swatch.dataset.opaque=String(key==='border');
      swatch.style.background=p[key];
      swatch.dataset.value=p[key];
      if(mixed(key)){
        swatch.dataset.mixed='true';
        swatch.style.background='linear-gradient(135deg,'+p[key]+' 50%,var(--text2) 50%)';
      }
      swatch.previewColor=color=>outline(targets,key,color);
      swatch.addEventListener('cp-change',e=>{
        // O seletor compartilhado já registrou o estado anterior.
        for(const q of editable)q[key]=e.detail;
        delete swatch.dataset.mixed;
        outline();redrawAllStrokes();
        list();scheduleDraft();
      });
      cpBindSwatch(swatch);
    }
    colors.append(lock.parentElement);
  }
  function transform(){
    plane.style.transform='translate('+viewX+'px,'+viewY+'px) scale('+viewScale+')';
    for(const box of plane.children){
      box.style.borderWidth=1.5/viewScale+'px';
      for(const c of box.children){
        const gap=c.classList.contains('pt-tag')?' translateY(-10px)':'';
        c.style.transform='scale('+1/viewScale+')'+gap;
      }
    }
  }
  function rect(box,p){Object.assign(box.style,{left:p.x+'px',top:p.y+'px',width:p.width+'px',height:p.height+'px'})}
  function outline(targets,key,color){
    plane.replaceChildren();pen.classList.toggle('on',drawing);
    canvasWrap.style.cursor=drawing?'crosshair':'';
    transformRoot.querySelectorAll('.pt-fill').forEach(n=>n.remove());
    for(const p of pages()){
      const background=targets?.has(p)&&key==='fill'&&color?color:p.fill;
      if(background!=='transparent'){
        const fill=el(transformRoot,'div',null,'pt-fill pt-outline');
        fill.style.background=background;fill.style.zIndex='-1';rect(fill,p);
      }
      if(!limits)continue;
      const box=el(plane,'div',null,'pt-outline');rect(box,p);
      box.style.border='1px '+(chosen.has(p.id)?'solid':'dashed')+' '+(targets?.has(p)&&key==='border'&&color?color:p.border);
      const tag=btn(box,(p.locked?'🔒 ':'')+p.name,()=>{},p.name);tag.className='pt-tag';
      tag.onpointerdown=e=>drag(e,p,false);
      if(chosen.has(p.id)&&!p.locked){
        const corner=el(box,'div',null,'pt-grip');corner.onpointerdown=e=>drag(e,p,true);
      }
    }
    transform();clip();
  }
  function refresh(){outline();redrawAllStrokes();if(!panel.hidden){list();properties();configure()}}
  function reset(){
    const sameShow=pageBook.shows.find(d=>d.id===showId);
    if(!sameShow){showId=undefined;search.value='';moreOpen=settingsOpen=false}
    slide=sameShow?.slides.find(s=>s.page===slide?.page);
    active=undefined;chosen.clear();drawing=false;queueMicrotask(refresh);
  }
  // A menor Folha de recorte prevalece. Em empate, vale a última.
  function clipRegion(n){
    let best;
    for(const p of pages())if(p.mode==='Recorte'&&
      (!best||p.width*p.height<=best.width*best.height)&&contains(p,n))best=p;
    return best;
  }
  function clipCanvas(ctx,n,ox,oy,scale){
    const p=clipRegion(n);
    if(p){
      ctx.beginPath();ctx.rect(ox+p.x*scale,oy+p.y*scale,p.width*scale,p.height*scale);ctx.clip();
    }
    return p;
  }
  function clipWire(w,group){
    if(!group)return;
    const p=clipRegion(w);
    group.style.clipPath=p?'xywh('+[p.x,p.y,p.width,p.height].map(v=>v+'px').join(' ')+')':'';
    group.toggleAttribute('data-page-clip',!!p);
  }
  function changed(){
    if(!pages().length)return;
    clearTimeout(timer);
    timer=setTimeout(()=>{clip();if(!panel.hidden){if(currentPanel===toggle)list();else thumbnails()}},150);
  }
  window.pageEditor={transform,reset,clipCanvas,clipWire,changed,guidePages:()=>limits?pages():[]};

  function items(){return [...Object.values(nodes),...bgImages,...pencilDrawings,...wires.filter(w=>w.free)]}
  function boxOf(n){
    if(n.free||n.from!=null&&n.to!=null){
      const path=wirePath(n.id);
      if(path){
        const b=wireBox(n.id),pad=Math.max(10,n.width||0,(n.label?.length||0)*7);
        return {x:b.x-pad,y:b.y-pad,w:b.width+2*pad,h:b.height+2*pad};
      }
      const a=anchors(n),xs=a.map(p=>p.x),ys=a.map(p=>p.y);
      return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
    }
    return itemRect(n);
  }
  function inside(p,r){return r.x>=p.x&&r.y>=p.y&&r.x<=p.x+p.width&&r.y<=p.y+p.height}
  function contains(p,n){const r=boxOf(n);return inside(p,{x:r.x+r.w/2,y:r.y+r.h/2})}
  function nested(p,q){return p!==q&&p.width*p.height>q.width*q.height&&inside(p,q)&&inside(p,{x:q.x+q.width,y:q.y+q.height})}
  function bounds(ns){
    if(!ns.length)return;
    const a=ns.map(boxOf), x=Math.min(...a.map(r=>r.x)),y=Math.min(...a.map(r=>r.y));
    return {x,y,width:Math.max(1,...a.map(r=>r.x+r.w-x)),height:Math.max(1,...a.map(r=>r.y+r.h-y))};
  }
  function selection(){
    const ids=new Set([...selectedNodeIds,...selectedBgImageIds]);
    return new Set([...Object.values(nodes).filter(n=>ids.has(n.id)),...bgImages.filter(n=>ids.has(n.id)),
      ...pencilDrawings.filter((n,i)=>selectedStrokeIds.has(i)),...wires.filter(w=>selectedWireIds.has(w.id)||ids.has(w.from)&&ids.has(w.to))]);
  }
  function members(ps){
    const set=new Set(items().filter(n=>!n.locked&&visibleNode(n)&&!layers.find(l=>l.id===n.layer)?.locked&&ps.some(p=>contains(p,n))));
    const ids=new Set([...set].filter(n=>n.id!=null&&!n.free&&!n.points&&n.from==null).map(n=>n.id));
    for(const w of wires)if(!w.free&&ids.has(w.from)&&ids.has(w.to))set.add(w);
    return set;
  }
  function move(set,dx,dy){
    for(const n of set){
      if(n.free||n.from!=null&&n.to!=null){Object.assign(n,shiftVector(n,dx,dy));continue}
      shiftItem(n,dx,dy);
      if(!n.points){
        const e=nodeViewport.element(n.id);
        if(e){e.style.left=n.x+'px';e.style.top=n.y+'px'}
      }
    }
    syncFrames();renderWires();redrawAllStrokes();
  }
  function duplicate(candidates=selected(),afterCopy){
    const ps=candidates.filter(q=>!candidates.some(p=>nested(p,q)));
    if(!ps.length)return;
    search.value='';
    const originals=pages().slice();
    const groups=ps.map(p=>members([p]));
    const bridges=wires.filter(w=>!w.free&&!groups.some(set=>set.has(w)));
    let nextX=Math.max(...originals.map(p=>p.x+p.width))+40;
    const prev=clipboard;
    change(()=>{
      chosen.clear();
      try{
        const batch=[];
        for(const [index,p] of ps.entries()){
          const set=groups[index],dx=nextX-p.x;
          nextX+=p.width+40;
          clipboard={nodes:Object.values(nodes).filter(n=>set.has(n)),images:bgImages.filter(n=>set.has(n)),
            strokes:pencilDrawings.filter(n=>set.has(n)),wires:wires.filter(n=>set.has(n))};
          if(set.size)pasteClipboard(false,0,{x:dx,y:0},false,batch);
          const q={...p,x:p.x+dx,id:uid(),name:p.name+' (cópia)',locked:false};
          pages().push(q);chosen.add(q.id);active=q;afterCopy?.(q);
          for(const child of originals)if(nested(p,child))
            pages().push({...child,id:uid(),x:child.x+dx});
        }
        // Local wires were already copied with their page. Join the remaining
        // endpoints only once both copies exist, interpolating waypoint offsets.
        const owners=new Map();
        for(const group of batch)for(const id of Object.keys(group.idMap))owners.set(id,group);
        for(const w of bridges){
          const a=owners.get(w.from),b=owners.get(w.to);
          if(!a||!b||a===b)continue;
          const copy=structuredClone(w);
          copy.via?.forEach((p,i)=>{
            const t=(i+1)/(copy.via.length+1);
            p.x+=a.offsetX*(1-t)+b.offsetX*t;
            p.y+=a.offsetY*(1-t)+b.offsetY*t;
          });
          wires.push({...copy,id:wireIdCounter++,from:a.idMap[w.from],to:b.idMap[w.to]});
        }
        Sheets.remapCopies(batch);
        renderWires();
      }finally{clipboard=prev}
    });focusPage(active);
  }
  function remove(){
    const ps=selected().filter(p=>!p.locked);if(!ps.length)return;
    showDetail('Excluir '+ps.length+' Folha(s)?');
    el(detailBody,'p','Preservar mantém os elementos no quadro. Excluir conteúdo remove os elementos desbloqueados com centro na área, inclusive nas sobreposições.');
    btn(detailBody,'Preservar conteúdo',()=>{detail.close();erase(ps,new Set())}).className='lib-primary';
    btn(detailBody,'Excluir conteúdo',()=>{detail.close();erase(ps,members(ps))}).className='folder-danger';
    btn(detailBody,'Cancelar',()=>detail.close()).focus();
  }
  function requestValue(title,label,initial,action,accept){
    showDetail(title);
    const input=field(detailBody,label,typeof initial==='number'?'number':'text',initial);
    input.parentElement.className='pt-value';
    input.required=true;
    if(input.type==='number'){input.min='0';input.step='any'}
    else input.pattern='.*\\S.*';
    const ok=el(detailBody,'button',action,'lib-primary');
    ok.type='submit';
    btn(detailBody,'Cancelar',()=>detail.close());
    detail.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      detail.close();
      accept(input.type==='number'?input.valueAsNumber:input.value.trim());
    };
    input.focus();input.select();
  }
  function notice(text){
    showDetail(heading.textContent);
    el(detailBody,'p',text);
    btn(detailBody,'OK',()=>detail.close()).className='lib-primary';
  }
  function erase(ps,set){
    change(()=>{
      pageBook.pages=pages().filter(p=>!ps.includes(p));
      for(const show of pageBook.shows){
        show.slides=show.slides.filter(s=>!ps.some(p=>p.id===s.page));
        for(const s of show.slides)if(ps.some(p=>p.id===s.jump))delete s.jump;
      }
      chosen.clear();active=undefined;
      if(set.size){
        const ids=new Set([...set].filter(n=>n.id!=null&&!n.free&&!n.points&&n.from==null).map(n=>n.id));
        const state=snapshotFields();
        state.nodes=Object.fromEntries(Object.entries(nodes).filter(([,n])=>!set.has(n)));
        state.bgImages=bgImages.filter(n=>!set.has(n));
        state.pencilDrawings=pencilDrawings.filter(n=>!set.has(n));
        state.wires=wires.filter(w=>!set.has(w)&&!ids.has(w.from)&&!ids.has(w.to));
        loadState(state);
      }
    });
  }
  function gridPages(){
    const candidates=(chosen.size?selected():pages()).filter(p=>!p.locked);
    const ps=candidates.filter(q=>!candidates.some(p=>p.mode!=='Livre'&&nested(p,q)));
    const children=ps.map(p=>p.mode==='Livre'?[]:pages().filter(q=>!q.locked&&nested(p,q)));
    if(!ps.length)return;
    requestValue('Organizar em grade','Espaçamento (px)',64,'Organizar',gap=>arrange(ps,children,gap));
  }
  function arrange(ps,children,gap){
    const cols=Math.ceil(Math.sqrt(ps.length)),x=ps[0].x,y=ps[0].y;
    const w=Math.max(...ps.map(p=>p.width))+gap,h=Math.max(...ps.map(p=>p.height))+gap;
    const used=new Set(), groups=ps.map(p=>{
      const group=p.mode==='Livre'?new Set():members([p]);
      for(const n of group)if(used.has(n))group.delete(n);else used.add(n);
      return group;
    });
    change(()=>ps.forEach((p,i)=>{
      const a=x+i%cols*w,b=y+Math.floor(i/cols)*h;
      for(const child of children[i])if(!used.has(child)){
        child.x+=a-p.x;child.y+=b-p.y;used.add(child);
      }
      move(groups[i],a-p.x,b-p.y);p.x=a;p.y=b;
    }));
  }
  // The last clipped item may be detached when its page changes mode.
  let hadClips=false;
  function clip(){
    const clips=pages().filter(p=>p.mode==='Recorte');
    if(!clips.length&&!hadClips&&!document.querySelector('[data-page-clip]'))return;
    hadClips=clips.length>0;
    for(const w of wires)clipWire(w,wirePath(w.id)?.parentElement);
    for(const n of [...Object.values(nodes),...bgImages]){
      const e=nodeViewport.element(n.id);if(!e)continue;
      const p=clipRegion(n);
      if(!p){if(e.dataset.pageClip){e.style.clipPath=e.dataset.previousClip||'';delete e.dataset.pageClip;delete e.dataset.previousClip}continue}
      const r=localRect(n);
      if(!e.dataset.pageClip)e.dataset.previousClip=e.style.clipPath;
      e.dataset.pageClip='1';
      const f=n.factor||1;
      const inverse=new DOMMatrix().translate(r.w/(2*f),r.h/(2*f))
        .scale((n.flipX?-1:1)/f,(n.flipY?-1:1)/f).rotate(-(n.angle||0))
        .translate(-r.x-r.w/2,-r.y-r.h/2);
      const points=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
        const q=inverse.transformPoint({x:p.x+u*p.width,y:p.y+v*p.height});
        return q.x+'px '+q.y+'px';
      });
      e.style.clipPath='polygon('+points.join(',')+')';
    }
  }
  canvasWrap.addEventListener('pointerup',()=>requestAnimationFrame(clip));
  function world(e){const r=canvasWrap.getBoundingClientRect();return screenToWorld(e.clientX-r.left,e.clientY-r.top)}
  function gesture(e,update,end){
    const move=ev=>{if(ev.pointerId===e.pointerId)update(world(ev),ev)};
    function stop(ev){
      if(ev.pointerId!==e.pointerId)return;
      window.removeEventListener('pointermove',move,true);
      window.removeEventListener('pointerup',stop,true);
      window.removeEventListener('pointercancel',stop,true);
      endPrecisionGesture();
      end(ev.type==='pointercancel');
    }
    window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',stop,true);window.addEventListener('pointercancel',stop,true);
  }
  function drag(e,p,size){
    if(e.button!==0||drawing)return;
    e.stopPropagation();e.preventDefault();
    if(panel.hidden)toggle.click();
    const toggleOnClick=!p.locked&&chosen.has(p.id)&&(e.ctrlKey||e.metaKey);
    if(!toggleOnClick)pick(p,e.ctrlKey||e.metaKey||e.shiftKey);
    if(p.locked||!chosen.has(p.id))return;
    const start=world(e),initial={...p},group=!size&&p.mode!=='Livre'&&!e.altKey;
    const set=group?members([p]):new Set(),children=group?pages().filter(q=>!q.locked&&nested(p,q)):[];
    const moving=[p,...children,...set],origin=pageRect(initial);
    const targets=size?guideTargets([p]):null;
    let changed=false;
    gesture(e,(q,ev)=>{
      if(!changed){capturePendingUndo();changed=true}
      let dx=q.x-start.x,dy=q.y-start.y;
      if(size){
        const corner=guideCorner({x:p.x+origin.w+dx,y:p.y+origin.h+dy},targets,ev);
        p.width=Math.max(1,corner.x-p.x);p.height=Math.max(1,corner.y-p.y);
        resizeHint(ev,pageRect(p),[p],targets,true);
      }else{
        [dx,dy]=smartMove(moving,dx,dy,ev,dx,dy,origin);
        const x=initial.x+dx-p.x,y=initial.y+dy-p.y;
        for(const a of [p,...children]){a.x+=x;a.y+=y}
        if(set.size)move(set,x,y);
      }
      outline();
    },cancel=>{
      if(toggleOnClick&&!changed&&!cancel)return pick(p,true);
      if(changed){commitPendingUndo();if(cancel)undo();scheduleDraft()}
      refresh();
    });
  }
  canvasWrap.addEventListener('pointerdown',e=>{
    if(!drawing||e.button!==0)return;
    e.preventDefault();e.stopImmediatePropagation();
    const targets=guideTargets([]),start=guideCorner(world(e),targets,e),ghost=el(plane,'div',null,'pt-outline');
    ghost.style.border=2/viewScale+'px dashed #62dba4';
    let area;
    gesture(e,(q,ev)=>{
      if(!drawing)return;
      if(!presets[preset.value])q=guideCorner(q,targets,ev);
      const dx=q.x-start.x,dy=q.y-start.y;
      const [w,h]=presets[preset.value]||[Math.abs(dx),Math.abs(dy)];
      area=[start.x-(dx<0?w:0),start.y-(dy<0?h:0),w,h];
      rect(ghost,{x:area[0],y:area[1],width:w,height:h});
    },cancel=>{ghost.remove();if(!cancel&&drawing&&area)make(...area)});
  },true);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drawing){e.stopImmediatePropagation();drawing=false;endPrecisionGesture();outline()}
  },true);

  const effects=['Câmera','Fade','Zoom','Deslizar','Rotação','Instantânea','Panorama'];
  function current(){return pageBook.shows.find(s=>s.id===showId)||pageBook.shows[0]}
  const pageFor=id=>pages().find(p=>p.id===id);
  let slide,settingsOpen=false,moreOpen=false;
  function newPage(){
    const bounds=treeBounds();
    const center=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
    const x=bounds?bounds.maxX+80:center.x-640,y=bounds?bounds.minY:center.y-360;
    const p=TreePages.create(uid(),'Folha '+(pages().length+1),{x,y},{x:x+1280,y:y+720});
    Object.assign(p,{mode:'Contêiner',fill:'transparent',border:'#68d9a4'});
    pages().push(p);limits=true;
    return p;
  }
  function goToSlide(s){
    slide=s;
    const p=pageFor(s.page);
    if(!p)return;
    chosen.clear();chosen.add(p.id);active=p;
    focusPage(p);outline();

  }
  function createShow(){
    const choices=[];
    if(chosen.size)choices.push('Seleção ('+chosen.size+')');
    if(pages().length)choices.push('Todas as Folhas ('+pages().length+')');
    choices.push('Slide em branco');
    let source;
    requestValue('Nova apresentação','Nome','Apresentação '+(pageBook.shows.length+1),'Criar',name=>{
      change(()=>{
        const ps=source.value==='Slide em branco'?[newPage()]:source.value.startsWith('Seleção')?selected():pages();
        showId=uid();
        const slides=ps.map(p=>({page:p.id,seconds:5}));
        pageBook.shows.push({id:showId,name,effect:'Câmera',duration:600,easing:'ease-in-out',slides});
        slide=slides[0];settingsOpen=moreOpen=false;
      });
      goToSlide(slide);
    });
    source=field(detailBody,'Começar com',choices,choices[0]);
    source.parentElement.className='pt-value';
    detailBody.querySelector('.lib-primary').before(source.parentElement);
  }
  function insertSlides(d,ps,copy){
    const at=d.slides.indexOf(slide)+1;
    const added=ps.map(p=>({...copy,page:p.id,seconds:copy?.seconds||5,hidden:false}));
    d.slides.splice(at,0,...added);
    slide=added[0];
  }
  function addBlank(d){
    change(()=>insertSlides(d,[newPage()]));
    goToSlide(slide);
  }
  function choosePages(d){
    showDetail('Inserir Folhas');
    const choices=el(detailBody,'div',null,'pt-choices');
    const checks=pages().map(p=>[p,field(choices,p.name,'checkbox',false)]);
    const apply=btn(detailBody,'Inserir',()=>{
      const ps=checks.filter(([,box])=>box.checked).map(([p])=>p);
      if(!ps.length)return;
      detail.close();
      change(()=>insertSlides(d,ps));
      goToSlide(slide);
    });
    apply.className='lib-primary';apply.disabled=true;
    choices.onchange=()=>apply.disabled=!checks.some(([,box])=>box.checked);
    btn(detailBody,'Cancelar',()=>detail.close());
  }
  function reorderSlide(d,from,to){
    if(from===to||!d.slides[from]||!d.slides[to])return;
    change(()=>{
      slide=d.slides.splice(from,1)[0];
      d.slides.splice(to,0,slide);
    });
    goToSlide(slide);
  }
  window.addEventListener('keydown',e=>{
    if(currentPanel!==presentToggle||e.key!=='F5'||e.ctrlKey||e.metaKey||e.altKey||
       document.querySelector('dialog[open],.pt-playing')||!current())return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(e.shiftKey&&slide?.hidden)return notice('Este slide está oculto.');
    present(current(),true,e.shiftKey?slide:null);
  },true);
  // Só renderiza os slides à vista. A faixa pode conter centenas de Folhas.
  const visibleSlides=new Set();
  function thumbnails(){
    if(panel.hidden)return;
    for(const canvas of visibleSlides){
      const p=pageFor(canvas.dataset.page);
      if(p&&canvas.isConnected)paint(canvas,p,Math.min(160/p.width,94/p.height));
    }
  }
  const slideObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting&&entry.target.isConnected)visibleSlides.add(entry.target);
      else visibleSlides.delete(entry.target);
    }
    thumbnails();
  });
  function configure(){
    slideObserver.disconnect();visibleSlides.clear();
    config.replaceChildren();
    if(currentPanel!==presentToggle)return;
    const d=current();
    showId=d?.id;
    downloads.hidden=!d;
    if(!d){
      const empty=el(config,'div',null,'pt-empty');
      el(empty,'strong','Monte sua apresentação');
      el(empty,'p','Use Folhas existentes ou comece com um slide em branco.');
      btn(empty,'＋ Apresentação',createShow).className='pt-cta';
      return;
    }
    if(!d.slides.includes(slide))slide=d.slides[0];
    const top=row(config),list=el(top,'select');
    list.ariaLabel='Apresentação atual';
    for(const s of pageBook.shows)list.add(new Option(s.name,s.id));
    list.value=d.id;
    list.onchange=()=>{
      showId=list.value;slide=current().slides[0];configure();
      if(slide)goToSlide(slide);
    };
    btn(top,'＋',createShow,'Nova apresentação');
    const play=row(config);
    const start=btn(play,'Do início',()=>present(d,true));
    start.className='pt-cta pt-start';start.title='Apresentar do início (F5)';start.disabled=!d.slides.some(s=>!s.hidden);
    const fromHere=btn(play,'Deste slide',()=>present(d,true,slide));
    fromHere.title='Apresentar deste slide (Shift + F5)';
    fromHere.disabled=!slide||!!slide.hidden;
    btn(play,'Prévia',()=>present(d,false)).disabled=start.disabled;
    const total=d.slides.length;
    const title=el(config,'div',null,'pt-caption');
    el(title,'strong','Slides · '+total);
    if(total>1)el(title,'span','Arraste para reordenar');
    const tray=el(config,'div',null,'pt-tray');
    d.slides.forEach((s,i)=>{
      const p=pageFor(s.page);
      const card=btn(tray,'',()=>{goToSlide(s);configure()},'Slide '+(i+1)+' · '+p.name);
      card.setAttribute('aria-pressed',String(slide===s));
      card.classList.toggle('on',slide===s);
      card.draggable=true;
      card.ondragstart=e=>e.dataTransfer.setData('application/x-palm-slide',String(i));
      card.ondragover=e=>{e.preventDefault();card.classList.add('pt-drop')};
      card.ondragleave=()=>card.classList.remove('pt-drop');
      card.ondrop=e=>{
        e.preventDefault();card.classList.remove('pt-drop');
        const from=e.dataTransfer.getData('application/x-palm-slide');
        if(from!=='')reorderSlide(d,Number(from),i);
      };
      el(card,'span',i+1);
      const canvas=el(card,'canvas');canvas.dataset.page=p.id;slideObserver.observe(canvas);
      const label=el(card,'div');el(label,'strong',p.name);
      el(label,'small',s.hidden?'Oculto':(s.effect||d.effect)+' · '+s.seconds+' s');
    });
    requestAnimationFrame(()=>{
      if(!tray.isConnected||panel.hidden)return;
      const card=tray.querySelector('.on');
      if(card)tray.scrollTop=card.offsetTop-(tray.clientHeight-card.offsetHeight)/2;
    });
    if(!total)el(tray,'p','Adicione um slide ou insira Folhas da Tree.');
    const add=row(config);
    btn(add,'＋ Novo slide',()=>addBlank(d)).className='pt-primary';
    btn(add,'Inserir Folhas',()=>choosePages(d)).disabled=!pages().length;
    const set=(obj,k,v)=>{
      if(obj[k]===v)return;
      saveUndo();obj[k]=v;scheduleDraft();
      if(k==='name')list.selectedOptions[0].textContent=v;
      if(['effect','seconds','hidden'].includes(k))configure();
    };
    if(slide){
      const s=slide,i=d.slides.indexOf(s);
      const block=el(config,'div',null,'pt-inspector');
      const tools=row(block);
      el(tools,'strong','Slide '+(i+1));
      btn(tools,'↑',()=>reorderSlide(d,i,i-1),'Mover para cima').disabled=!i;
      btn(tools,'↓',()=>reorderSlide(d,i,i+1),'Mover para baixo').disabled=i===total-1;
      for(const b of tools.querySelectorAll('button'))b.className='pt-move';
      btn(tools,'Duplicar',()=>{
        duplicate([pageFor(s.page)],p=>insertSlides(d,[p],s));
      },'Duplicar slide');
      btn(tools,'Remover',()=>{
        change(()=>{
          d.slides.splice(i,1);slide=d.slides[Math.min(i,total-2)];
          if(!d.slides.some(t=>t.page===s.page))
            for(const t of d.slides)if(t.jump===s.page)delete t.jump;
        });
        if(slide)goToSlide(slide);
      },'Remover slide');
      const notes=el(block,'textarea');
      notes.ariaLabel='Notas';notes.placeholder='Adicionar notas do apresentador';
      notes.rows=2;notes.value=s.notes||'';
      let recorded=false;
      notes.oninput=()=>{
        if(!recorded){saveUndo();recorded=true}
        s.notes=notes.value;scheduleDraft();
      };
      notes.onblur=()=>recorded=false;
      field(block,'Transição',['Global',...effects],s.effect||'Global',v=>set(s,'effect',v==='Global'?'':v));
      const more=section(block,'Tempo, visibilidade e links');
      more.open=moreOpen;more.ontoggle=()=>{if(more.isConnected)moreOpen=more.open};
      field(more,'Ocultar slide','checkbox',!!s.hidden,v=>set(s,'hidden',v));
      field(more,'Segundos','number',s.seconds,v=>set(s,'seconds',Math.max(1,v||5))).min=1;
      const link=field(more,'Atalho para',['Nenhum'],'Nenhum');
      for(const t of d.slides)if(!t.hidden)link.add(new Option(pageFor(t.page).name,t.page));
      link.value=s.jump||'Nenhum';link.onchange=()=>set(s,'jump',link.value==='Nenhum'?'':link.value);
    }
    const settings=section(config,'Configurar apresentação');
    settings.open=settingsOpen;settings.ontoggle=()=>{if(settings.isConnected)settingsOpen=settings.open};
    field(settings,'Nome','text',d.name,v=>set(d,'name',v.trim()||d.name));
    field(settings,'Efeito global',effects,d.effect,v=>set(d,'effect',v));
    field(settings,'Duração (ms)','number',d.duration,v=>set(d,'duration',Math.max(0,Math.min(30000,v||0))));
    field(settings,'Aceleração',['ease-in-out','linear','ease-in','ease-out'],d.easing,v=>set(d,'easing',v));
    field(settings,'Automática','checkbox',!!d.auto,v=>set(d,'auto',v));
    field(settings,'Repetir','checkbox',!!d.loop,v=>set(d,'loop',v));
    btn(settings,'Excluir apresentação',()=>{
      showDetail('Excluir apresentação?');
      el(detailBody,'p','As Folhas de “'+d.name+'” serão mantidas na Tree.');
      btn(detailBody,'Excluir',()=>{detail.close();change(()=>pageBook.shows=pageBook.shows.filter(s=>s!==d))}).className='folder-danger';
      btn(detailBody,'Cancelar',()=>detail.close()).focus();
    });
  }
  function whole(){
    const b=treeBounds();
    if(!b)throw Error('A Tree está vazia.');
    return {name:treeName,x:b.minX,y:b.minY,width:Math.max(1,b.maxX-b.minX),height:Math.max(1,b.maxY-b.minY)};
  }
  function paint(canvas,p,scale,opts={}){
    const area=TreePages.exportArea({...p,id:p.id||'area',name:p.name||'Área'},scale);
    if(area.width*area.height>32000000||Math.max(area.width,area.height)>16384)throw Error('Reduza a resolução para esta Folha.');
    canvas.width=area.width;canvas.height=area.height;canvas.density=scale;
    renderExportTile(canvas,p.x,p.y,scale,{grid:false,only:p.only,...opts});
    return canvas;
  }
  function snapshot(p,limit=2400){
    return paint(document.createElement('canvas'),p,Math.min(2,limit/Math.max(p.width,p.height))).toDataURL('image/png');
  }
  function present(d,full,first){
    try{
      const slides=d.slides.filter(s=>!s.hidden&&pageFor(s.page));
      if(!slides.length)throw Error('Adicione uma Folha visível.');
      const cache=new Map();
      const deck=slides.map(s=>{
        const p=pageFor(s.page);
        return {...s,id:p.id,x:p.x,y:p.y,width:p.width,height:p.height,
          get src(){
            if(!cache.has(p)){
              if(cache.size>=4)cache.delete(cache.keys().next().value);
              cache.set(p,snapshot(p));
            }
            return cache.get(p);
          }};

      });
      const overview=snapshot(whole(),1600);
      player(el(document.body,'div'),deck,{...d,start:Math.max(0,slides.indexOf(first)),overview,region:whole(),full});
    }catch(e){notice(e.message)}
  }

  // Executado também no HTML portátil. Sem dependências do editor.
  function player(root,deck,options){
    const doc=root.ownerDocument,win=doc.defaultView;
    root.classList.add('pt-playing');
    const make=(tag,parent=root)=>parent.appendChild(doc.createElement(tag));
    root.style.cssText='position:fixed;inset:0;display:grid;place-items:center;background:#111219;color:white;font:14px var(--ui-font,system-ui);overflow:hidden;z-index:100000;touch-action:none';
    root.onwheel=e=>e.stopPropagation();
    const image=make('img');
    image.style.cssText='max-width:100%;max-height:100%;position:absolute;user-select:none;pointer-events:none';
    const ink=make('canvas');
    ink.style.cssText='position:absolute;inset:0;width:100%;height:100%';
    const bar=make('nav');
    bar.setAttribute('aria-label','Controles da apresentação');
    bar.style.cssText='position:absolute;bottom:12px;background:#23262fee;padding:6px;border-radius:12px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:center;max-width:95%';
    const button=(label,fn)=>{
      const b=make('button',bar);b.textContent=label;b.onclick=fn;
      b.style.cssText='font:inherit;border:0;background:var(--panel2,#383b47);color:white;padding:7px 10px;border-radius:7px;cursor:pointer';
      return b;
    };
    let i=options.start||0,auto=options.auto,mode='',zoom=1,clock=Date.now(),next,closed=false,last,fade,raf,transition;
    const ctx=ink.getContext('2d');
    function resize(){ink.width=innerWidth;ink.height=innerHeight}
    resize();win.addEventListener('resize',resize);
    const count=make('span',bar),time=make('span',bar);
    const curtain=make('div');curtain.className='pt-blackout';
    curtain.style.cssText='position:absolute;inset:0;background:black;cursor:pointer';
    curtain.hidden=true;
    function blackout(){
      curtain.hidden=!curtain.hidden;
      if(curtain.hidden)schedule();else clearTimeout(next);
    }
    curtain.onclick=blackout;
    const tick=setInterval(()=>{const s=Math.floor((Date.now()-clock)/1000);time.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')},500);
    function schedule(){
      clearTimeout(next);
      if(auto)next=setTimeout(()=>go(i+1),1000*(deck[i].seconds||5));
    }
    function go(n){
      if(n>=deck.length&&!options.loop){auto=false;play.textContent='▶';clearTimeout(next);return}
      transition?.remove();
      const prev=deck[i],before=i;
      i=(n+deck.length)%deck.length;
      const s=deck[i];zoom=1;image.style.transform='';image.style.transformOrigin='center';image.src=s.src;
      image.style.width='100%';image.style.height='100%';image.style.objectFit='contain';resize();
      count.textContent=(i+1)+' / '+deck.length;
      jump.hidden=!deck.some(t=>t.id===s.jump);notes.hidden=!s.notes;note.hidden=true;
      const effect=s.effect||options.effect;
      const dx=(prev.x-s.x)/Math.max(1,s.width)*100,dy=(prev.y-s.y)/Math.max(1,s.height)*100;
      const start={
        Fade:{opacity:0},Deslizar:{transform:'translateX(90%)'},Rotação:{transform:'rotate(-75deg) scale(.3)'},
        Zoom:{transform:'scale(.3)'},Câmera:{transform:'translate('+Math.max(-100,Math.min(100,dx))+'%,'+Math.max(-100,Math.min(100,dy))+'%) scale('+Math.max(.2,Math.min(4,s.width/prev.width))+')'}
      }[effect];
      image.getAnimations().forEach(a=>a.cancel());
      if(start&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches)
        image.animate([start,{opacity:1,transform:'none'}],{duration:options.duration,easing:options.easing});
      if(['Câmera','Panorama'].includes(effect)&&options.overview&&before!==i&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches){
        const region=options.region;
        const fit=(r)=>{
          const scale=Math.min(innerWidth/r.width,innerHeight/r.height);
          const dx=(region.x+region.width/2-r.x-r.width/2)*scale;
          const dy=(region.y+region.height/2-r.y-r.height/2)*scale;
          return {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'};
        };
        const map=transition=make('img');root.insertBefore(map,ink);map.src=options.overview;map.style.cssText=image.style.cssText+';pointer-events:none';
        map.style.maxWidth=map.style.maxHeight='none';
        map.style.width=region.width+'px';map.style.height=region.height+'px';
        const frames=effect==='Panorama'?[fit(prev),fit(region),fit(s)]:[fit(prev),fit(s)];
        const anim=map.animate(frames,{duration:options.duration,easing:options.easing});
        anim.onfinish=()=>map.remove();
      }
      schedule();
    }
    function close(){
      if(closed)return;closed=true;
      clearTimeout(next);clearInterval(tick);cancelAnimationFrame(raf);
      win.removeEventListener('keydown',keys,true);win.removeEventListener('resize',resize);
      root.removeEventListener('fullscreenchange',fullscreen);
      if(doc.fullscreenElement===root)doc.exitFullscreen().catch(()=>{});
      root.remove();options.onClose?.();
    }
    function fullscreen(){if(!doc.fullscreenElement)close()}
    function keys(e){
      e.stopImmediatePropagation();
      if(e.key.toLowerCase()==='b'||e.key==='.'||!curtain.hidden){
        e.preventDefault();if(!e.repeat)blackout();return;
      }
      if(['ArrowRight','ArrowDown',' ','PageDown'].includes(e.key))go(i+1);
      if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key))go(i-1);
      if(e.key==='Escape'){if(note.hidden)close();else note.hidden=true}
      if(e.key==='Home')go(0);if(e.key==='End')go(deck.length-1);
      e.preventDefault();
    }
    win.addEventListener('keydown',keys,true);
    button('‹',()=>go(i-1));
    const play=button(auto?'Ⅱ':'▶',()=>{auto=!auto;play.textContent=auto?'Ⅱ':'▶';schedule()});
    button('›',()=>go(i+1));
    const jump=button('Ir ↗',()=>go(deck.findIndex(s=>s.id===deck[i].jump)));
    const note=make('div');
    note.style.cssText='position:absolute;top:16px;right:16px;max-width:min(400px,80vw);max-height:60vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--panel,#252530);padding:14px;border-radius:12px';
    note.hidden=true;
    const notes=button('Notas',()=>{
      note.textContent=deck[i].notes;note.hidden=!note.hidden;
      if(!note.hidden){auto=false;play.textContent='▶';clearTimeout(next)}
    });
    if(options.overview)button('Tree',()=>{transition?.remove();auto=false;play.textContent='▶';zoom=1;clearTimeout(next);image.src=options.overview;image.style.transform='';resize()});
    for(const tool of ['Laser','Lápis']){
      const b=button(tool,()=>{mode=mode===tool?'':tool;resize();ink.style.cursor=mode?'crosshair':'';for(const x of bar.children)if(['Laser','Lápis'].includes(x.textContent))x.style.color=x.textContent===mode?'#67e8b5':'white'});
    }
    button('Limpar',resize);
    button('Tela preta',blackout).title='Tela preta (B) · Clique para voltar';
    button('⛶',()=>{if(!doc.fullscreenElement)root.requestFullscreen?.().catch(()=>{})});
    button('×',close);
    ink.onwheel=e=>{e.preventDefault();zoom=Math.max(.25,Math.min(8,zoom*Math.exp(-e.deltaY*.001)));image.style.transformOrigin=e.clientX/innerWidth*100+'% '+e.clientY/innerHeight*100+'%';image.style.transform='scale('+zoom+')'};
    ink.oncontextmenu=e=>e.preventDefault();
    ink.onpointerdown=e=>{if(!mode)return go(i+(e.button===2?-1:1));last=e;ink.setPointerCapture(e.pointerId);draw(e)};
    ink.onpointermove=e=>{if(last||mode==='Laser')draw(e)};
    ink.onpointerup=ink.onpointercancel=()=>last=null;
    function draw(e){
      const laser=mode==='Laser';ctx.globalCompositeOperation='source-over';ctx.lineWidth=laser?7:3;ctx.strokeStyle=laser?'#ff544b':'#63eeb8';ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(last?.clientX??e.clientX,last?.clientY??e.clientY);ctx.lineTo(e.clientX+.01,e.clientY);ctx.stroke();
      if(last)last=e;
      if(laser){fade=performance.now()+600;cancelAnimationFrame(raf);raf=requestAnimationFrame(dim)}
    }
    function dim(){
      if(mode!=='Laser')return;
      ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.14)';ctx.fillRect(0,0,ink.width,ink.height);
      if(performance.now()<fade)raf=requestAnimationFrame(dim);else resize();
    }
    // A delayed exit from an earlier player must not close this one.
    root.addEventListener('fullscreenchange',fullscreen);
    go(i);
    if(options.full)root.requestFullscreen?.().catch(()=>{});
  }

  async function pdf(images) {
    const objects=['','<< /Type /Catalog /Pages 2 0 R >>',''];
    const kids=[];
    for(const canvas of images){
      const {width:w,height:h}=canvas;
      const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
      const rgb=new Uint8Array(w*h*3);
      for(let i=0,j=0;i<rgba.length;i+=4){
        rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];
      }
      const compressed=await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).blob();
      const id=objects.length;
      const pw=w*0.75/canvas.density,ph=h*0.75/canvas.density;
      kids.push(id+' 0 R');
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
      objects.push(new Blob([`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.size} >>\nstream\n`,compressed,'\nendstream']));
      const draw=`q ${pw} 0 0 ${ph} 0 0 cm /Im Do Q\n`;
      objects.push(`<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
    }
    objects[2]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    const parts=[new Blob(['%PDF-1.4\n%âãÏÓ\n'])];
    let offset=parts[0].size;
    const xref=['0000000000 65535 f '];
    for(let i=1;i<objects.length;i++){
      xref.push(String(offset).padStart(10,'0')+' 00000 n ');
      const obj=new Blob([i+' 0 obj\n',objects[i],'\nendobj\n']);
      parts.push(obj);
      offset+=obj.size;
    }
    parts.push(`xref\n0 ${objects.length}\n${xref.join('\n')}\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
    return new Blob(parts,{type:'application/pdf'});
  }

  // ZIP sem recompressão para arquivos de imagem já comprimidos.
  function zip(files){
    const data=[],index=[];
    let offset=0,size=0;
    const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)];
    for(const [label,bytes] of files){
      const name=new TextEncoder().encode(label);
      let crc=-1;
      for(const byte of bytes){
        crc^=byte;
        for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
      }
      const common=[20,0,0,8,0,0,0,0,33,0,...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0];
      const header=new Uint8Array([80,75,3,4,...common,...name]);
      data.push(header,bytes);
      const entry=new Uint8Array([80,75,1,2,20,0,...common,...Array(10).fill(0),...u32(offset),...name]);
      index.push(entry);size+=entry.length;offset+=header.length+bytes.length;
      if(offset+size>4294967295||index.length>65535)throw Error('Lote grande demais para ZIP.');
    }
    return new Blob([...data,...index,new Uint8Array([80,75,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(size),...u32(offset),0,0])],{type:'application/zip'});
  }
  function range(input,all){
    const result=new Set();
    for(const token of input.split(',')){
      const match=token.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
      if(!match)throw Error('Intervalo inválido.');
      const a=+match[1],b=+(match[2]||a);
      if(!all[a-1]||!all[b-1])throw Error('Folha fora do intervalo.');
      for(let i=a;;i+=Math.sign(b-a)){result.add(all[i-1]);if(i===b)break}
    }
    return [...result];
  }

  // Mantém os caminhos das conexões entre os planos rasterizados, na ordem do editor.
  function svg(p,k){
    const m=Math.max(0,+margin.value),bleedPx=Math.max(0,+bleed.value),title=titles.checked?36:0;
    const w=p.width+2*(m+bleedPx),h=p.height+2*(m+bleedPx)+title;

    const width=Math.ceil(w*k),height=Math.ceil(h*k);
    const dom=document.implementation.createDocument('http://www.w3.org/2000/svg','svg');
    function tag(parent,name,attrs){
      const n=dom.createElementNS(dom.documentElement.namespaceURI,name);
      for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
      parent.append(n);return n;
    }
    const root=dom.documentElement;
    root.setAttribute('width',width);root.setAttribute('height',height);
    root.setAttribute('viewBox','0 0 '+width+' '+height);
    if(!transparent.checked)tag(root,'rect',{width,height,fill:'#1c1c22'});
    const canvas=document.createElement('canvas');
    const body=tag(root,'svg',{x:m*k,y:(m+title)*k,width:Math.ceil((p.width+2*bleedPx)*k),height:Math.ceil((p.height+2*bleedPx)*k),overflow:'hidden'});
    function layer(){
      tag(body,'image',{width:canvas.width,height:canvas.height,href:canvas.toDataURL()});
    }
    let flush=true;
    let clipId=0;
    const vector={gradient(g){
      const id='gradient'+(++clipId),[x1,y1,x2,y2]=gradientAxis(g).map(v=>100*v);
      const fill=tag(body,'linearGradient',{id,gradientUnits:'userSpaceOnUse',x1,y1,x2,y2});
      for(const stop of g.stops)tag(fill,'stop',{offset:stop.at+'%','stop-color':stop.color});
      return 'url(#'+id+')';
    },path(ctx,d,region,attrs={},decorated=true){
      if(flush||attrs.fill){
        layer();
        ctx.putImageData(ctx.createImageData(canvas.width,canvas.height),0,0);
      }
      flush=decorated;
      let parent=body;
      if(region){
        const id='clip'+(++clipId);
        const clip=tag(body,'clipPath',{id});
        tag(clip,'rect',{x:(region.x-p.x+bleedPx)*k,y:(region.y-p.y+bleedPx)*k,width:region.width*k,height:region.height*k});
        parent=tag(body,'g',{'clip-path':'url(#'+id+')'});
      }
      tag(parent,'path',{d,transform:ctx.getTransform().toString(),fill:'none',stroke:ctx.strokeStyle,'stroke-width':ctx.lineWidth,'stroke-dasharray':ctx.getLineDash().join(' ')||'none',...attrs});
    }};
    paint(canvas,{...p,x:p.x-bleedPx,y:p.y-bleedPx,width:p.width+2*bleedPx,height:p.height+2*bleedPx},k,
      {vector,transparent:transparent.checked,skipFill:transparent.checked?p.id:null,grid:grid.checked});
    layer();
    if(title)tag(root,'text',{x:m*k,y:(m+24)*k,fill:'white','font-size':18*k}).textContent=p.name;
    return new Blob([new XMLSerializer().serializeToString(dom)],{type:'image/svg+xml'});
  }
  const scope=field(downloads,'Origem',['Atual','Selecionadas','Todas','Intervalo','Tree','Elementos','Apresentação'],'Atual');
  const numbers=field(downloads,'Intervalo','text','1');numbers.placeholder='1–5, 8, 12';
  const format=field(downloads,'Formato de saída',['PNG','JPG','WEBP','PDF','SVG','HTML','ZIP'],'PNG');
  const density=field(downloads,'Escala',['Auto','1','2','3','4'],'Auto');
  density.options[0].textContent='Auto · até 3×';
  for(const o of [...density.options].slice(1))o.textContent=o.value+'×';
  const pixels=field(downloads,'Largura (px)','number',0);
  const quality=field(downloads,'Qualidade (%)','number',98);
  quality.min=1;quality.max=100;pixels.min=0;pixels.placeholder='Automática';pixels.value='';
  const margin=field(downloads,'Margem (px)','number',0);
  const bleed=field(downloads,'Sangria (px)','number',0);
  const transparent=field(downloads,'Transparente','checkbox',false);
  const grid=field(downloads,'Grade','checkbox',false);
  const overview=field(downloads,'Incluir Tree inteira no HTML','checkbox',false);
  const titles=field(downloads,'Títulos','checkbox',false);
  const reverse=field(downloads,'Ordem inversa','checkbox',false);
  const separate=field(downloads,'Separar PDFs','checkbox',false);
  function options(){
    overview.parentElement.hidden=scope.value!=='Apresentação'||format.value!=='HTML';
    numbers.parentElement.hidden=scope.value!=='Intervalo';
    quality.parentElement.hidden=!['JPG','WEBP'].includes(format.value);
    separate.parentElement.hidden=format.value!=='PDF';
    transparent.parentElement.hidden=['PDF','JPG'].includes(format.value);
    density.disabled=+pixels.value>0;
  }
  scope.onchange=format.onchange=pixels.oninput=options;
  options();
  const preview=el(downloads,'canvas');preview.hidden=true;
  downloads.addEventListener('input',()=>{preview.hidden=true});
  const controls=row(downloads);
  btn(controls,'Prévia',()=>output(true));
  const save=btn(controls,'Exportar',()=>output(false));
  function sources(){
    let a=[];
    switch(scope.value){
      case 'Atual':if(active)a=[active];break;
      case 'Selecionadas':a=selected();break;
      case 'Todas':a=pages().slice();break;
      case 'Intervalo':a=range(numbers.value,pages());break;
      case 'Tree':a=[whole()];break;
      case 'Elementos':{
        const only=selection(),b=bounds([...only]);
        if(b)a=[{...b,name:'Seleção',only}];break;
      }
      case 'Apresentação':a=(current()?.slides||[]).filter(s=>!s.hidden&&pageFor(s.page)).map(s=>({...pageFor(s.page),slide:s}));break;
    }
    if(!a.length)throw Error('Escolha uma Folha ou seleção para exportar.');
    return reverse.checked?a.reverse():a;
  }
  function download(blob,name){
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }
  function resolution(p,budget){
    const edge=2*(Math.max(0,+bleed.value)+Math.max(0,+margin.value));
    const w=p.width+edge,h=p.height+edge+(titles.checked?36:0);
    let scale=+pixels.value>0?+pixels.value/w:+density.value;
    if(!(+pixels.value>0)&&density.value==='Auto'){
      // Round up before testing the canvas budget, including fractional page sizes.
      let lo=0,hi=3;
      for(let i=0;i<24;i++){
        const k=i===0?hi:(lo+hi)/2,x=Math.ceil(w*k),y=Math.ceil(h*k);
        if(x*y<=budget&&Math.max(x,y)<=16384)lo=k;else hi=k;
      }
      scale=lo;
    }
    const width=Math.ceil(w*scale),height=Math.ceil(h*scale);
    if(!(scale>0)||width*height>32000000||Math.max(width,height)>16384)throw Error('Reduza a resolução ou escolha Auto.');
    return scale;
  }
  function render(p,fmt,scale){
    const b=Math.max(0,+bleed.value),m=Math.max(0,+margin.value),t=titles.checked?36:0;
    const w=p.width+2*(b+m),h=p.height+2*(b+m)+t;

    if(!Number.isFinite(scale)||w*h*scale*scale>32000000||Math.max(w,h)*scale>16384)throw Error('Reduza a resolução.');
    const alpha=transparent.checked&&!['PDF','JPG'].includes(fmt);
    const c=paint(document.createElement('canvas'),{...p,x:p.x-b,y:p.y-b,width:p.width+2*b,height:p.height+2*b},scale,
      {transparent:alpha,skipFill:alpha?p.id:null,grid:grid.checked});
    if(!m&&!t)return c;
    const out=document.createElement('canvas');out.width=Math.ceil(w*scale);out.height=Math.ceil(h*scale);out.density=scale;
    const ctx=out.getContext('2d');
    if(!alpha){ctx.fillStyle='#1c1c22';ctx.fillRect(0,0,out.width,out.height)}
    ctx.drawImage(c,Math.round(m*scale),Math.round((t+m)*scale));
    c.width=c.height=0;
    if(t){ctx.font=18*scale+'px Poppins, sans-serif';ctx.fillStyle='white';ctx.fillText(p.name,m*scale,(m+24)*scale)}
    return out;
  }
  function raster(c,fmt){
    const mime='image/'+(fmt==='JPG'?'jpeg':fmt.toLowerCase());
    return new Promise((resolve,reject)=>c.toBlob(blob=>blob?.type===mime?resolve(blob):reject(Error('Formato indisponível.')),mime,Math.max(.01,Math.min(1,(quality.valueAsNumber||98)/100))));
  }
  async function output(test){
    try{
      save.disabled=true;message.textContent='Preparando…';
      await prepareExportAssets();
      const all=sources(),fmt=format.value;
      const budget=fmt==='PDF'&&!separate.checked?Math.min(32000000,Math.floor(64000000/all.length)):32000000;
      const scales=all.map(p=>resolution(p,budget));
      if(test){
        const c=render(all[0],fmt,scales[0]);
        preview.width=560;preview.height=Math.max(1,Math.round(Math.min(700,560*c.height/c.width)));
        preview.style.width='280px';preview.style.height='auto';
        const k=Math.min(280/c.width,preview.height/c.height);
        const ctx=preview.getContext('2d');ctx.imageSmoothingQuality='high';
        ctx.drawImage(c,(preview.width-c.width*k)/2,0,c.width*k,c.height*k);preview.hidden=false;
        const sample=await raster(c,['WEBP','JPG'].includes(fmt)?fmt:'PNG');
        message.textContent=all.length+' área(s) · '+c.width+' × '+c.height+' · imagens ≈ '+(sample.size*all.length/1048576).toFixed(2)+' MB';
        return;
      }
      const files=[],images=[],deck=[];
      let memory=0;
      for(const [i,p] of all.entries()){
        const c=fmt==='SVG'?null:render(p,fmt,scales[i]);
        const name=String(i+1).padStart(2,'0')+' - '+p.name.replace(/[^\p{L}\p{N} ._-]/gu,'_');
        let blob;
        if(fmt==='HTML'){
          const s=p.slide||{};
          deck.push({id:p.id,x:p.x,y:p.y,width:p.width,height:p.height,jump:s.jump,effect:s.effect,seconds:s.seconds,src:c.toDataURL()});
        }else if(fmt==='PDF'){
          if(!separate.checked){
            memory+=c.width*c.height;if(memory>64000000)throw Error('Use PDFs separados ou reduza a resolução.');
            images.push(c);
          }else blob=await pdf([c]);
        }else if(fmt==='SVG'){
          blob=svg(p,scales[i]);
        }else blob=await raster(c,fmt==='ZIP'?'PNG':fmt);
        if(c&&(fmt!=='PDF'||separate.checked))c.width=c.height=0;
        if(blob)files.push([name+'.'+(fmt==='ZIP'?'png':fmt.toLowerCase()),blob]);
      }
      if(images.length)download(await pdf(images),treeName+'.pdf');
      else if(deck.length){
        const d=scope.value==='Apresentação'?current():{};
        const opts={effect:d.effect||'Fade',duration:d.duration??500,easing:d.easing||'ease',auto:d.auto,loop:d.loop};
        if(scope.value==='Apresentação'&&overview.checked){opts.region=whole();opts.overview=snapshot(opts.region,1600)}
        const data=JSON.stringify([deck,opts]).replaceAll('<','\\u003c');
        const html='<!doctype html><meta charset="utf-8"><title>Palm Tree</title><body><script>('+player.toString()+')(document.body.appendChild(document.createElement("div")),...'+data+')<\/script>';
        download(new Blob([html],{type:'text/html'}),treeName+'.html');
      }else if(files.length>1||fmt==='ZIP'){
        const entries=[];
        for(const [name,blob] of files)entries.push([name,new Uint8Array(await blob.arrayBuffer())]);
        download(zip(entries),treeName+'.zip');
      }else download(files[0][1],files[0][0]);
      message.textContent='Exportação preparada.';
    }catch(e){message.textContent=e.message}finally{releaseExportAssets();save.disabled=false}
  }
  reset();
})();
