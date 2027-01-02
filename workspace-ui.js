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
    box.addEventListener('beforetoggle',e=>{
      if(e.newState!=='open')return;
      // Discard stale desktop coordinates before the first frame on a smaller screen.
      box.style.left=box.style.top='5px';
      requestAnimationFrame(()=>{if(box.matches(':popover-open'))position()});
    });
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
  for(const [title,items] of [
    ['Elementos',[['card','insert-card','Carta'],['sticky','insert-note','Nota adesiva'],['funnel','insert-funnel','Funil'],['pyramid','insert-pyramid','Pirâmide']]],
    ['Organização',[['seed','germinate','Germinar'],['table','new-table','Tabela'],['task','add-task','Checklist']]],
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
        const path=key==='funnel'?'M2 3H22L15 21H9ZM4.33 9H19.67M6.67 15H17.33':
          key==='pyramid'?'M9 3H15L22 21H2ZM6.67 9H17.33M4.33 15H19.67':key==='seed'?'M12 22v-8C12 7 3 7 3 7c0 7 6 7 9 7M12 11C12 3 21 3 21 3c0 8-6 8-9 8':key==='card'?'M6 2H18V19H6ZM3 6V22H15':'M3 3H21V15L15 21H3ZM15 21V15H21';
        action.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linejoin="round"><path d="'+path+'"/></svg>';
      }
      action.append(label);
      if(staged(key))action.onclick=()=>armFigure(key,{w:340,h:222});
      if(key==='sticky')action.onclick=()=>armFigure('sticky');
      if(key==='card')action.setAttribute('aria-haspopup','dialog');
    }
  }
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

  const duplicateTree=button(more,'duplicate-tree','Duplicar Tree',async()=>{
    more.hidePopover();
    await by('library-open').onclick();
    if(library.open&&!busy&&activeProject)projectForm(activeProject,true);
  });
  by('current-history').before(duplicateTree);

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
  const frame=button(layout,null,'Criar frame',()=>membership('frame',false));
  const unframe=button(layout,null,'Retirar do frame',()=>membership('frame',true));
  const group=button(organization,'quick-group','Agrupar',()=>membership('group',false),'⊡');
  const split=button(organization,'quick-split','Desagrupar',()=>membership('group',true),'⊟');
  actions.append(by('wire-color'),by('btn-duplicate'),by('btn-delete'));
  const properties=make(context,'div','figure-properties');properties.className='tb-group';
  by('corner-tools').before(properties);
  const styles=menu(button(properties,'edge-style-open','Estilo da borda',null,'┄'),'edge-styles');
  const widths=menu(button(properties,'edge-open','Espessura da borda',null,'☰'),'edge-options');
  const shapes=()=>selection().filter(n=>n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure));
  function previewOnHover(control,show,reset){
    control.onmouseenter=show;
    control.onfocus=()=>{if(control.matches(':focus-visible'))show()};
    control.onmouseleave=control.onblur=reset;
    control.addEventListener('click',reset,true);
  }
  const texts=()=>[...selectedNodeIds].map(id=>nodes[id]).filter(n=>n&&n.type!=='junction'&&!n.sheet&&!n.chart&&!iconKinds.has(n.figure));
  const shadow=button(properties,'text-shadow','Sombra no texto',()=>{
    const list=texts();
    if(!list.length)return;
    const on=!list.every(n=>n.textShadow);
    saveUndo();
    for(const n of list){
      if(on)n.textShadow=true;else delete n.textShadow;
      by(n.id)?.classList.toggle('text-shadow',on);
    }
    updateStatus();scheduleDraft();resumeText();
  },'S');
  by('btn-italic').after(shadow);
  previewOnHover(shadow,()=>{
    const list=texts(),on=!list.every(n=>n.textShadow);
    for(const n of list)by(n.id)?.classList.toggle('text-shadow',on);
  },()=>{for(const n of texts())by(n.id)?.classList.toggle('text-shadow',!!n.textShadow)});
  const outline=button(properties,'text-outline','Contorno preto do texto',null,'A');
  shadow.after(outline);
  const customize=button(properties,'outline-width','Espessura do contorno',null);
  customize.className='type-tool';
  customize.hidden=true;
  document.addEventListener('DOMContentLoaded',()=>{
    const typeMenu=by('type-menu');
    typeMenu.querySelector('.type-tool').before(customize);
    customize.style.gridColumn='1 / -1';
    typeMenu.addEventListener('beforetoggle',()=>syncOutline(outlineTargets()));
  });
  const outlineMenu=menu(customize,'text-outline-menu');
  make(outlineMenu,'strong',null,'Contorno do texto');
  const outlineTargets=()=>texts().filter(n=>!n.locked&&!n.tasks&&!n.portal);
  function previewOutline(width){
    for(const n of outlineTargets())setTextOutline(by(n.id),width??n.textOutline);
  }
  function syncOutline(list){
    customize.hidden=outline.hidden=!list.length;
    const first=list[0]?.textOutline||0;
    const mixed=list.some(n=>(n.textOutline||0)!==first);
    const value=mixed?'Vários':first?first.toLocaleString('pt-BR')+' px':'Desligado';
    customize.textContent='Contorno do texto · '+value+' ▾';
    outline.setAttribute('aria-pressed',mixed?'mixed':String(first>0));
  }
  function applyOutline(list,width){
    if(!list.some(n=>(n.textOutline||0)!==width))return;
    saveUndo();
    for(const n of list){
      if(width)n.textOutline=width;
      else delete n.textOutline;
      setTextOutline(by(n.id),width);
    }
    updateStatus();scheduleDraft();resumeText();
  }
  outline.onclick=()=>{
    const list=outlineTargets();
    applyOutline(list,list.every(n=>n.textOutline>0)?0:1);
  };
  for(const width of [0,.25,.5,.75,1,1.5,2,3,4]){
    const option=button(outlineMenu,null,width?width.toLocaleString('pt-BR')+' px':'Sem contorno',()=>{
      applyOutline(outlineTargets(),width);
    });
    option.dataset.width=width;
    previewOnHover(option,()=>previewOutline(width),()=>previewOutline());
  }
  outlineMenu.addEventListener('beforetoggle',e=>{
    if(e.newState==='closed'){previewOutline();return}
    const list=outlineTargets();
    for(const b of outlineMenu.querySelectorAll('button'))
      b.setAttribute('aria-pressed',String(list.every(n=>(n.textOutline||0)===Number(b.dataset.width))));
  });
  const paintable=()=>shapes().filter(n=>!['card','sticky'].includes(n.figure));
  const gradientGroup=make(by('node-bg-color').parentElement.parentElement,'div','gradient-group');
  by('stage-colors').after(gradientGroup);
  make(gradientGroup,'span',null,'Degradê');
  const gradient=button(gradientGroup,'gradient-open','Degradê',null,'◩');
  gradient.textContent='';
  const rampColor=g=>'linear-gradient(90deg,'+g.stops.map(s=>s.color+' '+s.at+'%').join(',')+')';
  const panel=menu(gradient,'gradient-menu');
  panel.innerHTML=`
    <header><b>Degradê</b><button data-pin id="gradient-clear">Cor sólida</button></header>
    <div id="gradient-ramp" title="Clique na faixa para adicionar uma cor"></div>
    <div class="gradient-row">
      <button type="button" data-pin data-opaque="true" class="cp-swatch" id="gradient-color" aria-label="Cor do ponto" title="Cor do ponto"></button>
      <label>Posição <input type="number" min="0" max="100" id="gradient-position">%</label>
      <button data-pin id="gradient-minus" aria-label="Remover ponto">−</button>
      <button data-pin id="gradient-plus" aria-label="Adicionar ponto">+</button>
    </div>
    <label>Ângulo <input id="gradient-angle" type="range" min="0" max="360"><output></output></label>
    <footer><button data-pin id="gradient-cancel">Cancelar</button><button data-pin id="gradient-apply">Aplicar</button></footer>`;
  const ramp=by('gradient-ramp'),color=by('gradient-color'),pos=by('gradient-position'),angle=by('gradient-angle');
  let draft,point,targets=[];
  function previewPaint(n,g){
    const svg=by(n.id)?.querySelector(':scope > svg');
    if(!svg)return;
    svg.style.fill=n.color;
    paintGradient(svg,g);
  }
  function drawRamp(){
    draft.stops.sort((a,b)=>a.at-b.at);
    ramp.style.background=rampColor(draft);
    for(const marker of ramp.children){
      marker.style.left=marker.stop.at+'%';
      marker.style.background=marker.stop.color;
      marker.setAttribute('aria-pressed',String(marker.stop===point));
      marker.setAttribute('aria-label','Ponto '+marker.stop.at+'%');
    }
    cpSetSwatch('gradient-color',point.color);
    pos.value=point.at;angle.value=draft.angle;
    panel.querySelector('output').value=draft.angle+'°';
    by('gradient-minus').disabled=draft.stops.length<=2;
    by('gradient-plus').disabled=draft.stops.length>=5;
    for(const n of targets)previewPaint(n,draft);
  }
  function movePoint(at){
    point.at=Math.round(Math.min(100,Math.max(0,at)));drawRamp();
  }
  const percent=e=>100*(e.clientX-ramp.getBoundingClientRect().left)/ramp.getBoundingClientRect().width;
  function markers(){
    ramp.replaceChildren();
    for(const stop of draft.stops){
      const m=make(ramp,'button');
      m.dataset.pin='';m.stop=stop;
      m.onpointerdown=e=>{e.stopPropagation();point=stop;m.setPointerCapture(e.pointerId);drawRamp()};
      m.onpointermove=e=>{if(m.hasPointerCapture(e.pointerId))movePoint(percent(e))};
      m.onclick=()=>{point=stop;drawRamp()};
      m.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        e.preventDefault();point=stop;movePoint(stop.at+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1));
      };
    }
    drawRamp();
  }
  function addPoint(at){
    if(draft.stops.length>=5)return;
    at=Math.round(Math.min(100,Math.max(0,at)));
    const a=draft.stops.findLast(s=>s.at<=at)||draft.stops[0];
    const b=draft.stops.find(s=>s.at>=at)||draft.stops.at(-1);
    const t=(at-a.at)/(b.at-a.at||1);
    const channel=(s,i)=>parseInt(s.color.slice(i,i+2),16);
    const hex=[1,3,5].map(i=>Math.round(channel(a,i)*(1-t)+channel(b,i)*t).toString(16).padStart(2,'0'));
    point={at,color:'#'+hex.join('')};
    draft.stops.push(point);markers();
  }
  ramp.onclick=e=>{if(e.target===ramp)addPoint(percent(e))};
  by('gradient-plus').onclick=()=>{
    const xs=[0,...draft.stops.map(s=>s.at),100];
    let mid=50,gap=0;
    for(let i=1;i<xs.length;i++)if(xs[i]-xs[i-1]>gap){
      gap=xs[i]-xs[i-1];mid=xs[i-1]+gap/2;
    }
    addPoint(mid);
  };
  by('gradient-minus').onclick=()=>{
    draft.stops.splice(draft.stops.indexOf(point),1);point=draft.stops[0];markers();
  };
  cpBindSwatch(color);
  color.previewColor=value=>{
    const saved=point.color;
    if(value)point.color=value;
    drawRamp();
    point.color=saved;
    color.dataset.value=saved;
  };
  color.commitDraft=value=>{point.color=value.toLowerCase();drawRamp()};

  pos.oninput=()=>{if(pos.value!=='')movePoint(+pos.value)};
  pos.onblur=()=>pos.value=point.at;
  angle.oninput=()=>{draft.angle=+angle.value;drawRamp()};
  panel.onkeydown=e=>e.stopPropagation();
  panel.onbeforetoggle=e=>{
    if(e.newState==='closed'){
      cpCancelWithin(panel);
      for(const n of targets)if(nodes[n.id]===n)previewPaint(n,n.gradient);
      targets=[];return;
    }
    targets=paintable();
    const first=targets[0];
    if(!first)return e.preventDefault();
    const base=/^#[\da-f]{6}$/i.test(first.color)?first.color:'#315045';
    draft=structuredClone(first.gradient||{angle:0,stops:[{at:0,color:base},{at:100,color:'#78e5b5'}]});
    point=draft.stops[0];markers();
  };
  function commitPaint(g){
    const list=targets.filter(n=>nodes[n.id]===n&&JSON.stringify(n.gradient)!==JSON.stringify(g));
    if(list.length){
      saveUndo();
      for(const n of list){
        if(g)n.gradient=structuredClone(g);else delete n.gradient;
      }
      scheduleDraft();
    }
    panel.hidePopover();updateStatus();
  }
  by('gradient-clear').onclick=()=>commitPaint();
  by('gradient-cancel').onclick=()=>panel.hidePopover();
  by('gradient-apply').onclick=()=>commitPaint(draft);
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
      const preview=active=>{
        for(const n of shapes()){
          const svg=by(n.id)?.querySelector(':scope > svg');
          if(svg)svg.style[key==='edgeWidth'?'strokeWidth':'strokeDasharray']=(active?value:n[key])||'';
        }
      };
      previewOnHover(b,()=>preview(true),()=>preview(false));
      edges.addEventListener('beforetoggle',e=>{if(e.newState==='closed')preview(false)});
      edges.addEventListener('beforetoggle',()=>b.setAttribute('aria-pressed',shapes().every(n=>(n[key]??(key==='edgeWidth'?2:''))===value)));
    }
  }
  window.syncWorkspace=(cards,items=selection())=>{
    const blocks=items.length>1?movable(items):[];
    const geometric=cards.filter(n=>n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure));
    properties.hidden=!geometric.length;
    const labels=texts(),fills=paintable();
    shadow.hidden=!labels.length;
    syncOutline(outlineTargets());
    shadow.setAttribute('aria-pressed',String(labels.length>0&&labels.every(n=>n.textShadow)));
    gradientGroup.hidden=!fills.length;
    gradient.style.backgroundImage=fills[0]?.gradient?rampColor(fills[0].gradient):'';
    gradient.setAttribute('aria-pressed',String(fills.length>0&&fills.every(n=>n.gradient)));
    if(targets.length&&targets.some(n=>!fills.includes(n)))panel.hidePopover();
    context.classList.toggle('shape-mode',!!geometric.length&&geometric.length===cards.length);
    const imageOnly=items.length===1&&items[0].src&&!selectedWireIds.size;
    actions.hidden=!!imageOnly||(!items.length&&!selectedWireIds.size);
    context.classList.toggle('image-batch',selectedBgImageIds.size>0&&!actions.hidden);
    by('btn-duplicate').hidden=!items.some(n=>!n.locked)&&!selectedConnections().some(w=>w.free);
    arrange.hidden=items.length<2&&!items.some(n=>n.frame);
    group.hidden=items.length<2||items.every(n=>n.group&&n.group===items[0].group);
    split.hidden=!items.some(n=>n.group);
    organization.hidden=actions.hidden||(arrange.hidden&&group.hidden&&split.hidden);
    by('wire-color').hidden=by('wire-tools').hidden;
    frame.hidden=!items.some(n=>!n.free);
    unframe.hidden=!items.some(n=>n.frame);
    for(const b of layout.querySelectorAll('[data-layout]')){
      const key=b.dataset.layout;
      b.hidden=blocks.length<(key.includes('space')?3:2)||key==='same'&&!canMatchSize(blocks);
    }
  };
  const icons={
    'elements-open':'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 18H21M18 15V21',
    'edge-style-open':'M3 6H21M3 12H7M10 12H14M17 12H21M3 18h.1M7.5 18h.1M12 18h.1M16.5 18h.1M21 18h.1',
    'edge-open':'M3 5H21M3 11H21V12H3ZM3 17H21V20H3Z',
    'arrange-open':'M4 3V21M8 6H21V10H8ZM8 14H16V18H8Z',
    'quick-group':'M3 3H21V21H3ZM7 7H13V13H7ZM11 13V17H17V11H13',
    'quick-split':'M8 3H3V8M16 3H21V8M3 16V21H8M16 21H21V16M7 7H13V13H7ZM11 13V17H17V11H13',
    'text-shadow':'M4 5H16M10 5V17M7 17H13M19 8H21V11M16 11V21H10',
    'text-outline':'M2 21L9 3H15L22 21H17L15.5 17H8.5L7 21ZM10 13H14L12 7Z'
  };
  for(const [id,d] of Object.entries(icons))
    by(id).innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
  updateStatus();

  const firstShapes=['rect','ellipse','triangle','diamond','pentagon','hexagon','octagon','polygon'];
  by('open-shape-formats').after(...firstShapes.map(kind=>figureMenu.querySelector('[data-figure='+kind+']')));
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
