// Share editor commands between the persistent bars and contextual menus.
(()=>{
  const by=id=>document.getElementById(id);
  const make=(parent,tag,id,label)=>{
    const el=document.createElement(tag);
    if(id)el.id=id;
    if(label)el.textContent=label;
    parent.append(el);
    return el;
  };
  function button(parent,id,label,action,short){
    const b=make(parent,'button',id,short||label);
    b.title=label;b.setAttribute('aria-label',label);
    if(short)b.className='tb-btn';
    if(action)b.onclick=action;
    return b;
  }
  function menu(anchor,id,above=false){
    const box=make(document.body,'div',id);
    box.className='workspace-menu';box.popover='auto';
    anchor.popoverTargetElement=box;
    function position(){
      const r=anchor.getBoundingClientRect();
      box.style.left=Math.max(5,Math.min(innerWidth-box.offsetWidth-5,r.left))+'px';
      box.style.top=Math.max(5,Math.min(innerHeight-box.offsetHeight-5,above?r.top-box.offsetHeight-6:r.bottom+6))+'px';
    }
    box.addEventListener('toggle',()=>{if(box.matches(':popover-open'))position()});
    window.addEventListener('resize',()=>{if(box.matches(':popover-open'))position()});
    box.addEventListener('click',e=>{if(e.target.closest('button:not([data-pin])'))box.hidePopover()},true);
    return box;
  }
  function move(box,id,label){
    const b=by(id);box.append(b);b.classList.remove('tb-btn');
    b.removeAttribute('data-tip');b.textContent=label;
    return b;
  }
  const toolbar=by('toolbar'),context=by('context-bar'),files=by('more-button').parentElement;
  const create=by('figure-button').parentElement;
  const add=button(create,'new-node','Novo nó',()=>{setTool('select');addNearby(null)},'+ Nó');
  create.prepend(add);
  const elements=button(create,'elements-open','Elementos',null,'⊞');
  by('open-icons').after(elements);
  by('text-button').after(by('btn-insert-image'));
  const insert=menu(elements,'elements-menu');
  const elementShortcuts=make(insert,'div','element-shortcuts');
  const entries=new Map();
  for(const [title,items] of [
    ['Elementos',[['card','insert-card','Carta'],['sticky','insert-note','Nota adesiva']]],
    ['Organização',[['table','new-table','Tabela'],['task','add-task','Checklist']]],
    ['Reutilizáveis',[['parts','parts-open','Componentes e modelos']]]
  ]){
    make(insert,'strong',null,title);
    for(const [key,id,label] of items){
      const row=make(insert,'div');row.className='element-row';
      const action=by(id)||button(row,id,label);
      row.append(action);
      action.classList.remove('tb-btn');
      action.removeAttribute('data-tip');
      action.setAttribute('aria-label',label);
      const symbol=action.querySelector('svg')?.cloneNode(true);
      action.replaceChildren();
      if(symbol)action.append(symbol);
      else {
        const path=key==='card'?'M6 2H18V19H6ZM3 6V22H15':'M3 3H21V15L15 21H3ZM15 21V15H21';
        action.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linejoin="round"><path d="'+path+'"/></svg>';
      }
      action.append(label);
      if(key==='sticky')action.onclick=()=>armFigure('sticky');
      if(key==='card')action.setAttribute('aria-haspopup','dialog');
      const pin=button(row,null,'Favoritar '+label,()=>{
        const i=pinned.indexOf(key);
        if(i<0)pinned.push(key);else pinned.splice(i,1);
        store('palm.elements.favorites',pinned);refreshElements();
      });
      pin.dataset.pin=key;
      entries.set(key,{action,pin,label});
      action.addEventListener('click',()=>{
        used.splice(0,used.length,...[key,...used.filter(k=>k!==key)].slice(0,3));
        store('palm.elements.recent',used);
      });
    }
  }
  // Carry over cards and sticky notes pinned in the previous gallery.
  function elementList(name,legacy){
    try{
      const saved=localStorage.getItem('palm.elements.'+name);
      const keys=JSON.parse(saved??localStorage.getItem(legacy)??'[]');
      return [...new Set(keys.filter(k=>entries.has(k)))];
    }catch{return []}
  }
  const pinned=elementList('favorites','palm.favorites'),used=elementList('recent','palm.recent');
  store('palm.elements.favorites',pinned);store('palm.elements.recent',used);
  function refreshElements(){
    elementShortcuts.replaceChildren();
    for(const [title,list] of [['Favoritos',pinned],['Recentes',used.filter(k=>!pinned.includes(k))]]){
      if(!list.length)continue;
      make(elementShortcuts,'strong',null,title);
      for(const k of list){
        const {action,label}=entries.get(k);
        const b=button(elementShortcuts,null,label,()=>action.click());
        b.replaceChildren(action.querySelector('svg').cloneNode(true));
      }
    }
    for(const [key,{pin}] of entries){
      pin.textContent=pinned.includes(key)?'★':'☆';
      pin.setAttribute('aria-pressed',pinned.includes(key));
    }
  }
  insert.addEventListener('beforetoggle',e=>{if(e.newState==='open')refreshElements()});
  const exportButton=button(files,'export-open','Exportar',null,'Exportar ↓');
  files.prepend(exportButton);
  const exports=menu(exportButton,'export-menu');
  move(exports,'btn-export-png','Imagem PNG');
  move(exports,'btn-export-pdf','Documento PDF');
  move(exports,'btn-save','Arquivo Tree (.json)');
  const more=by('more-actions');
  function section(target,title){
    const h=document.createElement('strong');h.textContent=title;target.before(h);
  }
  section(by('btn-load'),'Arquivo');
  by('btn-load').after(by('current-history'));
  const settings=more.querySelector('label');
  section(settings,'Interface');
  const dockSwitch=move(more,'dock-toggle','Barra inferior');
  settings.before(dockSwitch);
  const dockLabel=()=>dockSwitch.textContent=dockSwitch.title;
  dockLabel();dockSwitch.addEventListener('click',dockLabel);
  section(by('perf-toggle').parentElement,'Avançado');
  section(by('shortcuts'),'Ajuda');

  const tree=button(by('dock'),'tree-actions','Opções da Tree',null,'⌄');
  by('tree-name').after(tree);
  const treeMenu=menu(tree,'tree-options',true);
  button(treeMenu,null,'Renomear Tree',()=>{nameField.focus();nameField.select()});
  button(treeMenu,null,'Duplicar Tree',async()=>{
    await by('library-open').onclick();
    if(library.open&&!busy&&activeProject)projectForm(activeProject,true);
  });
  for(const [id,title] of [['current-history','Histórico de versões'],['portal-open','Links entre Trees'],['library-open','Abrir biblioteca']])
    button(treeMenu,null,title,()=>by(id).click());

  const camera=make(document.body,'nav','camera-tools');
  camera.setAttribute('aria-label','Visualização do quadro');
  camera.append(by('grid-menu').parentElement,zoomLabel.parentElement);
  for(const b of camera.querySelectorAll('[data-tip]')){b.title=b.dataset.tip;b.removeAttribute('data-tip')}
  zoomLabel.onclick=null;zoomLabel.title='Opções de zoom';zoomLabel.setAttribute('aria-label','Opções de zoom');
  const zoom=menu(zoomLabel,'zoom-options',true);
  for(const pct of [25,50,75,100,150,200])button(zoom,null,pct+'%',()=>zoomBy(pct/100/viewScale));
  button(zoom,null,'Enquadrar tudo',fitView);
  const fit=button(zoom,'fit-selection','Enquadrar seleção',()=>{
    const rects=selection().map(itemRect);
    if(!rects.length)return;
    const {x,y,w,h}=PalmCore.unionRects(rects);
    const cw=canvasWrap.clientWidth,ch=canvasWrap.clientHeight;
    viewScale=Math.min(4,cw/(w+96),ch/(h+96));
    viewX=cw/2-(x+w/2)*viewScale;viewY=ch/2-(y+h/2)*viewScale;applyTransform();
  });
  zoom.addEventListener('beforetoggle',()=>fit.disabled=!selection().length);

  const actions=make(context,'div','object-actions');actions.className='tb-group';
  const organization=make(context,'div','selection-organization');
  organization.className='tb-group';
  by('node-alignment').before(organization);
  const arrange=button(organization,'arrange-open','Alinhar, distribuir e organizar',null,'⇥');
  const layout=menu(arrange,'arrange-menu');
  for(const b of precisionPanel.querySelectorAll('[data-action]')){
    const key=b.dataset.action;
    if(key.includes(':')||key==='same')
      button(layout,null,b.title,()=>precisionAction(key)).dataset.layout=key;
  }
  button(layout,null,'Criar frame',()=>membership('frame',false));
  const unframe=button(layout,null,'Retirar do frame',()=>membership('frame',true));
  const group=button(organization,'quick-group','Agrupar',()=>membership('group',false),'⊡');
  const split=button(organization,'quick-split','Desagrupar',()=>membership('group',true),'⊟');
  actions.append(by('wire-color'),by('btn-duplicate'),by('btn-delete'));
  const properties=make(context,'div','figure-properties');properties.className='tb-group';
  by('corner-tools').before(properties);
  const styles=menu(button(properties,'edge-style-open','Estilo da borda',null,'┄'),'edge-styles');
  const widths=menu(button(properties,'edge-open','Espessura da borda',null,'☰'),'edge-options');
  const text=button(properties,'figure-text','Formatação de texto',()=>{
    context.classList.toggle('show-type');syncText();
  },'T');
  const shapes=()=>selection().filter(n=>n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure));
  for(const [key,values] of [['edgeWidth',[1,2,3,4,6,8]],['edgeDash',['','8 5','2 4']]]){
    const edges=key==='edgeWidth'?widths:styles;
    make(edges,'strong',null,key==='edgeWidth'?'Espessura':'Estilo');
    for(const [i,value] of values.entries()){
      const b=button(edges,null,key==='edgeWidth'?value+' px':['Contínua','Tracejada','Pontilhada'][i],()=>{
        const targets=shapes();if(!targets.length)return;
        saveUndo();
        for(const n of targets){
          if(value)n[key]=value;else delete n[key];
          renderNode(n.id);
        }
        renderWires();scheduleDraft();
      });
      edges.addEventListener('beforetoggle',()=>b.setAttribute('aria-pressed',shapes().every(n=>(n[key]??(key==='edgeWidth'?2:''))===value)));
    }
  }
  let last='';
  function syncText(){text.setAttribute('aria-pressed',context.classList.contains('show-type'))}
  document.addEventListener('focusin',e=>{
    if(e.target.matches('.node[data-figure] .node-text')&&e.target.isContentEditable){
      context.classList.add('show-type');syncText();
    }
  });
  window.syncWorkspace=(cards,items=selection())=>{
    const blocks=items.length>1?movable(items):[];
    const key=cards.map(n=>n.id).join(',');
    if(last!==key){last=key;context.classList.remove('show-type')}
    const geometric=cards.filter(n=>n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure));
    properties.hidden=!geometric.length;
    context.classList.toggle('shape-mode',!!geometric.length&&geometric.length===cards.length);
    syncText();
    const imageOnly=items.length===1&&items[0].src&&!selectedWireIds.size;
    actions.hidden=!!imageOnly||(!items.length&&!selectedWireIds.size);
    context.classList.toggle('image-batch',selectedBgImageIds.size>0&&!actions.hidden);
    by('btn-duplicate').hidden=!items.some(n=>!n.locked)&&!selectedConnections().some(w=>w.free);
    arrange.hidden=items.length<2&&!items.some(n=>n.frame);
    group.hidden=items.length<2||items.every(n=>n.group&&n.group===items[0].group);
    split.hidden=!items.some(n=>n.group);
    organization.hidden=actions.hidden||(arrange.hidden&&group.hidden&&split.hidden);
    by('wire-color').hidden=by('wire-tools').hidden;
    unframe.hidden=!items.some(n=>n.frame);
    for(const b of layout.querySelectorAll('[data-layout]')){
      const key=b.dataset.layout;
      b.hidden=blocks.length<(key.includes('space')?3:2)||key==='same'&&blocks.some(a=>a.length>1);
    }
  };
  const icons={
    'elements-open':'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 18H21M18 15V21',
    'edge-style-open':'M3 6H21M3 12H7M10 12H14M17 12H21M3 18h.1M7.5 18h.1M12 18h.1M16.5 18h.1M21 18h.1',
    'edge-open':'M3 5H21M3 11H21V12H3ZM3 17H21V20H3Z',
    'arrange-open':'M4 3V21M8 6H21V10H8ZM8 14H16V18H8Z',
    'quick-group':'M3 3H21V21H3ZM7 7H13V13H7ZM11 13V17H17V11H13',
    'quick-split':'M8 3H3V8M16 3H21V8M3 16V21H8M16 21H21V16M7 7H13V13H7ZM11 13V17H17V11H13',
    'tree-actions':'M5 9L12 16L19 9',
    'figure-text':'M5 8V5H19V8M12 5V19M9 19H15'
  };
  for(const [id,d] of Object.entries(icons))
    by(id).innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
  updateStatus();

  // A single gallery. Shortcuts refer to the original buttons, keeping the
  // same sizing and placement logic for custom shapes and card faces.
  const sections={
    Básicas:['rect','ellipse','triangle','diamond'],
    Polígonos:['pentagon','hexagon','octagon','polygon'],
    Setas:['leftArrow','rightArrow','upArrow','downArrow'],
    Fluxogramas:['terminal','data','documentShape','database'],
    Criativas:['star','heart','cloud','speech'],
  };
  const original=new Map([...figureMenu.querySelectorAll('[data-figure]')].map(b=>[b.dataset.figure,b]));
  function read(key){
    try{return [...new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(k=>original.has(k)))]}
    catch{return []}
  }
  function store(key,list){try{localStorage.setItem(key,JSON.stringify(list))}catch{}}
  const favorites=read('palm.favorites'),recent=read('palm.recent');
  const shortcuts=make(figureMenu,'div','shape-shortcuts');
  function refresh(){
    shortcuts.replaceChildren();
    for(const [label,list] of [['Favoritas',favorites],['Recentes',recent]]){
      if(!list.length)continue;
      make(shortcuts,'strong',null,label);
      for(const k of list){
        const b=button(shortcuts,null,figures[k][0],()=>original.get(k).click());
        b.innerHTML=figureSVG(k);
      }
    }
    for(const b of figureMenu.querySelectorAll('[data-star]')){
      const active=favorites.includes(b.dataset.star);
      b.textContent=active?'★':'☆';b.setAttribute('aria-pressed',active);
    }
  }
  for(const [label,kinds] of Object.entries(sections)){
    make(figureMenu,'strong',null,label);
    for(const k of kinds){
      const cell=make(figureMenu,'div');cell.className='shape-cell';
      const b=original.get(k);cell.append(b);b.title=figures[k][0];
      b.addEventListener('click',()=>{
        recent.splice(0,recent.length,...[k,...recent.filter(id=>id!==k)].slice(0,5));
        store('palm.recent',recent);
      });
      const pin=button(cell,null,'Favoritar '+figures[k][0],()=>{
        const i=favorites.indexOf(k);
        if(i<0)favorites.push(k);else favorites.splice(i,1);
        store('palm.favorites',favorites);refresh();
      });
      pin.dataset.star=k;
    }
  }
  figureMenu.addEventListener('beforetoggle',e=>{if(e.newState==='open')refresh()});
  figureMenu.addEventListener('toggle',()=>{if(figureMenu.matches(':popover-open'))figureMenu.scrollTop=0});

  // On narrow screens keep frequent commands on one row. Anchor hidden
  // tool popovers to the insert button instead of the viewport origin.
  const phone=matchMedia('(max-width:640px)'),tablet=matchMedia('(max-width:900px)');
  const plus=button(create,'insert-open','Inserir e ferramentas',null,'+');
  create.prepend(plus);
  const mobile=menu(plus,'insert-menu');
  const mobileItems=[
    ['new-node','Novo nó'],['figure-button','Formas'],['open-icons','Ícones'],['elements-open','Elementos'],['text-button','Texto livre'],
    ['btn-insert-image','Imagem'],['vector-button','Linhas e vetores'],
    ['tool-eraser','Borracha'],['pt-open','Folhas'],
    ['pt-present','Apresentações'],['portal-open','Links entre Trees'],['export-open','Exportar']
  ];
  for(const [id,label] of mobileItems){
    const target=by(id);
    target.classList.add('compact-hide');
    const proxy=button(mobile,null,label,()=>target.click());
    if(['pt-open','pt-present','portal-open','vector-button','elements-open'].includes(id))
      target.classList.add('tablet-hide');
    else proxy.classList.add('phone-only');
  }

  for(const box of [figureMenu,by('vector-menu'),by('icon-picker'),by('shape-formats'),exports,insert]){
    box.addEventListener('toggle',()=>{
      if(!tablet.matches||!box.matches(':popover-open'))return;
      box.style.left=Math.max(4,Math.min(innerWidth-box.offsetWidth-4,plus.getBoundingClientRect().left))+'px';
      box.style.top=toolbar.getBoundingClientRect().bottom+5+'px';
    });
  }
  for(const media of [phone,tablet])media.addEventListener('change',()=>{
    for(const box of document.querySelectorAll('.workspace-menu:popover-open'))box.hidePopover();
  });
})();
