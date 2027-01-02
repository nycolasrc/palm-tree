(()=>{
  const by=id=>document.getElementById(id),desktop=window.palmDesktop?.workspace
  const more=by('more-actions')
  function action(parent,label,fn,id){
    const b=element(parent,'button',label)
    b.type='button'
    if(id)b.id=id
    b.onclick=fn
    return b
  }
  const strip=element(document.body,'nav')
  strip.id='tree-tabs'
  strip.setAttribute('aria-label','Trees abertas')
  strip.hidden=true
  by('toolbar').before(strip)
  const tabs=new Map()
  const sessionKey='palm-tabs-v1'
  function enabled(){
    try{return localStorage.getItem('palm-resume-tabs')!=='off'}catch{return false}
  }
  async function remember(){
    if(!ready||!enabled())return
    try{
      const value={ids:[...tabs.keys()],active:library.open?null:activeProject?.id}
      if(desktop)await PalmCore.transact(draftDB,'readwrite',store=>store.put(value,sessionKey))
      else sessionStorage.setItem(sessionKey,JSON.stringify(value))
    }catch{console.warn('Não foi possível guardar as abas')}
  }
  async function restore(preferred){
    if(!ready||busy||!library.open||document.querySelector('dialog[open]:not(#library)'))return
    let saved
    if(enabled()&&!activeProject){
      try{saved=desktop?await readKey(sessionKey):JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
    }
    const available=new Map(projects.filter(p=>!p.trash&&!p.unavailable).map(p=>[p.id,p]))
    if(Array.isArray(saved?.ids)){
      for(const id of saved.ids){
        const row=available.get(id)
        if(row)tabs.set(id,{name:row.name})
      }
    }
    const target=available.get(preferred||saved?.active)
    if(target)await runLibrary(()=>openProject(target,true))
    draw()
  }
  if(launcherMode&&!desktop){
    libraryStarted.then(()=>restore())
    window.addEventListener('pagehide',remember)
  }
  function draw(){
    strip.hidden=tabs.size<2
    strip.replaceChildren()
    if(strip.hidden)return
    const list=element(strip,'div')
    for(const [id,tab] of tabs){
      const box=element(list,'span')
      const open=action(box,tab.name,()=>switchTo(id))
      open.title=tab.name
      open.setAttribute('aria-pressed',String(id===activeProject?.id))
      const close=action(box,'',()=>closeTab(id))
      PalmUI.replace(close,'close','Fechar aba '+tab.name)
    }
    action(strip,'＋',()=>by('library-open').click()).title='Abrir outra Tree'
    if(desktop)action(strip,'↗',detach).title='Destacar em outra janela'
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  window.treeTabs={remember,restore,cycle,closeTab,draw,
    activate(p){
      const old=tabs.get(p.id)
      editorHistory=old?.history&&old.revision===p.revision?old.history:new PalmCore.EditorHistory()
      tabs.set(p.id,{history:editorHistory,revision:p.revision,name:p.name})
      desktop?.('claim',p.id)
    },
    rename(p){
      const item=tabs.get(p.id)
      if(!item)return
      item.revision=p.revision
      if(item.name!==p.name){item.name=p.name;draw()}
    },
    refresh(rows){
      for(const [id,item] of tabs){
        const row=rows.find(p=>p.id===id)
        if(!row||row.trash)tabs.delete(id)
        else item.name=row.name
      }
      draw()
    }
  }
  library.addEventListener('close',draw)
  libraryStarted.then(()=>{if(activeProject&&!tabs.has(activeProject.id)){
    tabs.set(activeProject.id,{history:editorHistory,revision:activeProject.revision,name:activeProject.name})
    desktop?.('claim',activeProject.id)
  }})
  new ResizeObserver(()=>{drawGrid();resizeDrawCanvas();nodeViewport.sync()}).observe(canvasWrap)
  async function save(){
    document.activeElement?.blur()
    Sheets.finish()
    if(cropImageId)exitCropMode()
    if(!await writeDraft(true))throw Error('Não foi possível salvar. A aba continuará aberta.')
  }
  function switchTo(id,closing){
    if(id===activeProject?.id||library.open)return
    return runLibrary(async()=>{
      document.body.classList.add('switching-tree')
      try{
        await save()
        const next=await readKey(projectKey(id))
        if(!next||next.trash){tabs.delete(id);draw();throw Error('Tree indisponível.')}
        await openProject(next,true)
        if(closing)tabs.delete(closing)
        draw()
      }finally{document.body.classList.remove('switching-tree')}
    })
  }
  function closeTab(id){
    if(busy)return
    if(id!==activeProject?.id){tabs.delete(id);draw();return}
    const ids=[...tabs.keys()],i=ids.indexOf(id)
    const other=ids[i+1]||ids[i-1]
    if(other)return switchTo(other,id)
    by('library-open').click()
  }
  function detach(){
    more.hidePopover()
    if(!activeProject||library.open)return
    runLibrary(async()=>{
      const project=activeProject
      document.body.classList.add('switching-tree')
      try{
        await save()
        if(!await desktop('detach',project.id))throw Error('Não foi possível destacar a Tree.')
        tabs.delete(project.id)
        pendingTree=activeProject
        activeProject=null
        library.showModal()
        await refresh()
        const other=tabs.keys().next().value
        if(other)await openProject(await readKey(projectKey(other)),true)
      }finally{document.body.classList.remove('switching-tree')}
    })
  }
  if(desktop){
    const newWindow=()=>{more.hidePopover();desktop('new')}
    action(more,'Nova janela',newWindow,'new-window')
    action(more,'Destacar Tree em outra janela',detach,'detach-tree')
    action(by('lib-files').querySelector('div'),'Nova janela',newWindow,'lib-window')
  }
  function cycle(step){
    const ids=[...tabs.keys()]
    if(ids.length>1)switchTo(ids[(ids.indexOf(activeProject?.id)+ids.length+step)%ids.length])
  }
  const dialog=element(document.body,'dialog')
  dialog.id='studio'
  dialog.setAttribute('aria-label','Configurações')
  dialog.innerHTML='<header><strong>Configurações</strong><button aria-label="Fechar configurações"></button></header><nav></nav><main></main><small role="status">Preferências salvas neste dispositivo</small>'
  const dismiss=dialog.querySelector('button')
  PalmUI.replace(dismiss,'close','Fechar configurações')
  dismiss.onclick=()=>dialog.close()
  dialog.onkeydown=e=>e.stopPropagation()
  const settings=action(more,'Configurações',openSettings,'studio-open')
  by('shortcuts').before(settings)
  const gear=action(by('lib-themes').parentElement,'',openSettings,'lib-settings')
  PalmUI.replace(gear,'settings','Configurações')
  by('lib-themes').after(gear)
  const key='palm-studio-v1'
  const tools={'new-node':'Novo nó','figure-button':'Formas','text-button':'Texto livre','tool-pencil':'Lápis','btn-insert-image':'Imagem','open-icons':'Ícones','elements-open':'Elementos','vector-button':'Linhas'}
  const photoDefaults={photoOpacity:100,light:75,contrast:100,saturation:100,photoBlur:0,x:50,y:50,zoom:100}
  const defaults={accent:'#68dba5',scale:100,glassShapes:false,blur:18,opacity:66,...photoDefaults,hidden:[]}
  function read(){
    try{return {...defaults,...JSON.parse(localStorage.getItem(key))}}catch{return {...defaults}}
  }
  let prefs=read()
  const frames=[canvasWrap,by('wall-preview')]
  let ratio=0
  function fit(){
    for(const el of frames){
      const extra=4*prefs.photoBlur
      const width=Math.max(el.clientWidth+extra,(el.clientHeight+extra)*ratio)
      if(ratio&&width)el.style.setProperty('--photo-size',width*prefs.zoom/100+'px auto')
      else el.style.removeProperty('--photo-size')
    }
  }
  document.addEventListener('palm-photo',e=>{ratio=e.detail;fit()})
  const fields=[]
  const sections=[]
  function section(title){
    const page=element(dialog.querySelector('main'),'section')
    const b=action(dialog.querySelector('nav'),title,()=>{
      for(const [btn,box] of sections){
        box.hidden=box!==page
        btn.setAttribute('aria-pressed',String(box===page))
      }
    })
    sections.push([b,page])
    return page
  }
  const general=section('Geral'),look=section('Aparência'),bar=section('Ferramentas')
  function openSettings(){
    more.hidePopover()
    sync()
    sections[0][0].click()
    dialog.showModal()
  }
  function applyAccent(hex){
    // Ensure dark picks remain legible on panels and behind dark button labels.
    const rgb=(/^#[0-9a-f]{6}$/i.test(hex)?hex:defaults.accent).slice(1).match(/../g).map(v=>parseInt(v,16))
    const light=()=>rgb.reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*((c/255+.055)/1.055)**2.4,0)
    while(light()<.31)rgb.forEach((c,i)=>rgb[i]=Math.ceil(c+(255-c)*.05))
    document.documentElement.style.setProperty('--studio-accent','#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join(''))
  }
  function apply(){
    const root=document.documentElement.style
    const set=(k,v)=>root.setProperty('--studio-'+k,v)
    applyAccent(prefs.accent)
    set('scale',prefs.scale/100)
    document.documentElement.toggleAttribute('data-glass-shapes',prefs.glassShapes===true)
    by('glass-shapes').checked=prefs.glassShapes===true
    set('blur',prefs.blur+'px')
    set('opacity',prefs.opacity/100)
    set('photo-opacity',prefs.photoOpacity/100)
    set('photo-filter','brightness('+prefs.light+'%) contrast('+prefs.contrast+'%) saturate('+prefs.saturation+'%)'+
      (prefs.photoBlur?' blur('+prefs.photoBlur+'px)':''))
    set('photo-bleed',2*prefs.photoBlur+'px')
    set('x',prefs.x+'%')
    set('y',prefs.y+'%')
    fit()
    for(const id in tools)by(id)?.classList.toggle('studio-hidden',prefs.hidden.includes(id))
  }
  function savePrefs(){
    apply()
    try{localStorage.setItem(key,JSON.stringify(prefs))}
    catch{dialog.querySelector('[role=status]').textContent='Alterações válidas apenas nesta janela.'}
  }
  function row(box,label){
    const wrap=element(box,'label')
    element(wrap,'span',label)
    return wrap
  }
  function mirror(id,name,check=false){
    const original=by(id),wrap=row(general,name)
    const input=original.cloneNode(true)
    input.removeAttribute('id')
    if(check)input.className='palm-switch'
    input.removeAttribute('aria-label')
    wrap.append(input)
    input.onchange=()=>{
      if(check)original.checked=input.checked
      else original.value=input.value
      original.dispatchEvent(new Event('change',{bubbles:true}))
    }
    fields.push(()=>{input.value=original.value;input.checked=original.checked})
  }
  function toggle(box,name,get,change){
    const input=element(row(box,name),'input')
    input.type='checkbox'
    input.className='palm-switch'
    input.onchange=()=>change(input.checked)
    fields.push(()=>input.checked=get())
  }
  function range(box,id,name,min,max,unit='%',prefix='studio-'){
    const wrap=row(box,name)
    const input=element(wrap,'input'),out=element(wrap,'output')
    input.type='range'
    input.min=min;input.max=max
    input.id=prefix+id
    input.setAttribute('aria-label',name)
    const refresh=()=>{input.value=prefs[id];out.textContent=input.value+unit}
    fields.push(refresh)
    input.oninput=()=>{prefs[id]=+input.value;refresh();savePrefs()}
    return refresh
  }
  function sync(){fields.forEach(fn=>fn())}
  if(launcherMode)toggle(general,'Restaurar abas ao iniciar',enabled,on=>{
    try{
      localStorage.setItem('palm-resume-tabs',on?'on':'off')
      if(!on&&desktop)PalmCore.transact(draftDB,'readwrite',store=>store.delete(sessionKey)).catch(()=>{})
      if(!on&&!desktop)sessionStorage.removeItem(sessionKey)
    }catch{sync()}
  })
  mirror('motion-mode','Animações')
  mirror('background-motion','Animações de fundo',true)
  mirror('context-align','Barra flutuante')
  toggle(general,'Barra inferior',()=>!document.body.classList.contains('dock-hidden'),()=>by('dock-toggle').click())
  mirror('perf-toggle','Monitor de desempenho',true)
  action(general,'Personalizar atalhos',()=>{dialog.close();showShortcuts()})
  const focus=action(general,'Modo foco',()=>{dialog.close();toggleZen()})
  fields.push(()=>focus.hidden=library.open)
  function swatch(box,label,id,get,set,preview){
    const b=element(row(box,label),'button',null,'cp-swatch')
    b.type='button';b.id=id;b.dataset.opaque='true'
    b.setAttribute('aria-label',label)
    const refresh=()=>cpSetSwatch(id,get())
    b.previewColor=value=>{cpSetSwatch(id,value||get());preview?.(value)}
    b.commitDraft=value=>{set(value);refresh()}
    cpBindSwatch(b)
    fields.push(refresh)
  }
  swatch(look,'Cor de destaque','studio-accent',()=>prefs.accent,value=>{
    prefs.accent=value;savePrefs()
  },value=>applyAccent(value||prefs.accent))
  const sampleAccent=element(look,'div',null,'accent-sample')
  sampleAccent.setAttribute('aria-hidden','true')
  element(sampleAccent,'span','Selecionado')
  element(sampleAccent,'progress').value=.68
  element(sampleAccent,'strong','Destaque')
  dialog.addEventListener('close',()=>cpCancelWithin(dialog))

  const presets=section('Predefinições')
  presets.id='creation-settings'
  const {prefs:values,choices,factory}=creationPrefs
  function write(fn){
    try{fn()}catch{dialog.querySelector('[role=status]').textContent='Alterações válidas apenas nesta janela.'}
  }
  function set(k,v){
    values[k]=v
    write(()=>creationPrefs.save())
  }
  function group(label){
    const box=element(presets,'details')
    box.name='studio-presets'
    element(box,'summary',label)
    return box
  }
  function choice(box,label,items,get,change){
    const select=element(row(box,label),'select')
    select.setAttribute('aria-label',label)
    for(const [v,name] of Object.entries(items)){
      const option=new Option(name,v)
      if(items===choices.fontFamily)option.style.fontFamily=v
      select.add(option)
    }
    const refresh=()=>{
      select.value=String(get())
      if(items===choices.fontFamily)select.style.fontFamily=select.value
    }
    select.onchange=()=>{change(select.value);refresh()}
    fields.push(refresh)
  }
  function number(box,label,get,change,min,max){
    const input=element(row(box,label),'input')
    input.type='number';input.min=min;input.max=max;input.step='1'
    input.setAttribute('aria-label',label)
    const refresh=()=>input.value=get()
    input.onchange=()=>{
      if(input.value&&input.checkValidity())change(input.valueAsNumber)
      refresh()
    }
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
    fields.push(refresh)
  }
  function setting(box,label,k){
    const get=()=>values[k],change=v=>set(k,v),items=choices[k]
    if(Array.isArray(items))choice(box,label,Object.fromEntries(items.map(v=>[v,v+' px'])),get,v=>change(+v))
    else if(items)choice(box,label,items,get,change)
    else if(typeof factory[k]==='number')number(box,label,get,change,8,512)
    else if(typeof factory[k]==='boolean')toggle(box,label,get,change)
    else swatch(box,label,'default-'+k,get,change)
  }
  const type=group('Texto e fonte')
  type.open=true
  setting(type,'Fonte padrão','fontFamily')
  setting(type,'Cor do texto','fontColor')
  setting(type,'Tamanho em nós','fontSize')
  setting(type,'Tamanho do texto livre','textSize')
  setting(type,'Tamanho em formas','shapeSize')
  const node=group('Nós')
  setting(node,'Fundo do nó','node')
  setting(node,'Borda do nó','border')
  setting(node,'Barra superior','bar')
  setting(node,'Fundo do título','header')
  setting(node,'Exibir título ao criar','title')
  const shape=group('Formas e ícones')
  choice(shape,'Estilo das formas',{auto:'Seguir tema',plain:'Padrão',glass:'Vidro',ink:'À mão'},()=>shapeLook.mode,
    v=>write(()=>shapeLook.configure(v,shapeLook.tint)))
  swatch(shape,'Cor do vidro','default-tint',()=>shapeLook.tint,v=>write(()=>shapeLook.configure(shapeLook.mode,v)))
  setting(shape,'Preenchimento','shape')
  setting(shape,'Contorno','edge')
  setting(shape,'Espessura do contorno','edgeWidth')
  setting(shape,'Cor dos ícones','icon')
  const cards=group('Cartas e notas adesivas')
  setting(cards,'Fundo da carta','card')
  setting(cards,'Borda da carta','cardBorder')
  setting(cards,'Tamanho do texto da carta','cardSize')
  setting(cards,'Fundo da nota','note')
  setting(cards,'Texto da nota','noteText')
  setting(cards,'Tamanho do texto da nota','noteSize')
  const lines=group('Conexões e linhas')
  setting(lines,'Cor da linha','wire')
  setting(lines,'Espessura','width')
  setting(lines,'Traçado das conexões','route')
  setting(lines,'Setas','direction')
  setting(lines,'Linha tracejada','dashed')
  const pens=group('Lápis, marca-texto e laser')
  function paintTool(id,color){
    const b=by(id+'-color')
    cpSetSwatch(b.id,color)
    b.dispatchEvent(new CustomEvent('cp-change',{detail:color}))
  }
  function toolSize(id,value){
    const input=by(id)
    input.value=value;input.dispatchEvent(new Event('input'))
  }
  function toolColor(id,label){
    swatch(pens,label,'default-'+id,()=>by(id+'-color').dataset.value,v=>paintTool(id,v))
  }
  toolColor('pencil','Cor do lápis')
  choice(pens,'Ponta do lápis',{gel:'Gel',fountain:'Fountain',brush:'Brush'},()=>pencilStyle,v=>by('pen-style-'+v).click())
  number(pens,'Espessura do lápis',()=>pencilSize,v=>toolSize('pencil-size',v),1,30)
  toolColor('marker','Cor do marca-texto')
  number(pens,'Largura do marca-texto',()=>markerPrefs().size,v=>toolSize('marker-size',v),4,64)
  number(pens,'Opacidade do marca-texto (%)',()=>Math.round(markerPrefs().opacity*100),v=>toolSize('marker-opacity',v/100),5,95)
  toggle(pens,'Ponta quadrada',()=>markerPrefs().square,v=>toolSize('marker-square',v))
  toolColor('laser','Cor do laser')
  const grid=group('Grade e encaixe')
  function updateGrid(){syncGridSettings();syncGridMenu();drawGrid();storeGrid()}
  choice(grid,'Padrão da grade',{dots:'Pontos',squares:'Quadrados',lines:'Linhas',none:'Sem grade'},()=>pattern.value,v=>{pattern.value=v;updateGrid()})
  swatch(grid,'Cor da grade','default-grid',()=>gridColor||defaultGridColor(),gridSwatch.commitDraft,gridSwatch.previewColor)
  number(grid,'Espaçamento',()=>gridSize,v=>{gridSize=v;updateGrid()},10,80)
  number(grid,'Opacidade da grade (%)',()=>gridOpacity,v=>{gridOpacity=v;updateGrid()},0,100)
  for(const id of ['grid-adaptive','grid-snap','grid-guides','grid-default']){
    const control=by(id)
    toggle(grid,control.parentElement.textContent.trim(),()=>control.checked,v=>{
      control.checked=v;control.dispatchEvent(new Event('input',{bubbles:true}))
    })
  }
  action(presets,'Restaurar predefinições',()=>{
    Object.assign(values,factory)
    write(()=>creationPrefs.save())
    write(()=>shapeLook.configure('auto',shapeLook.palette.color))
    paintTool('pencil','#e8e8f0');paintTool('laser','#ff424e');paintTool('marker','#ffdc45')
    by('pen-style-gel').click()
    toolSize('pencil-size',2);toolSize('marker-size',22);toolSize('marker-opacity',.36);toolSize('marker-square',false)
    setGlassShapes(false);by('grid-reset').click()
    sync()
  })
  range(look,'scale','Escala da interface',85,115)
  const themes=action(look,'Temas e foto de fundo',()=>{dialog.close();by('lib-themes').click()})
  const glass=element(look,'div')
  element(glass,'small','Glass')
  function setGlassShapes(on){prefs.glassShapes=on;savePrefs()}
  by('glass-shapes').onchange=e=>setGlassShapes(e.target.checked)
  toggle(shape,'Vidro ao seguir o tema Glass',()=>prefs.glassShapes,setGlassShapes)
  range(glass,'blur','Desfoque',0,36,' px')
  range(glass,'opacity','Opacidade',40,95)
  fields.push(()=>glass.hidden=document.documentElement.dataset.theme!=='glass')
  const photo=element(look,'div')
  element(photo,'small','Foto de fundo')
  const sample=element(photo,'div')
  sample.id='studio-preview'
  frames.push(sample)
  const resize=new ResizeObserver(fit)
  frames.forEach(el=>resize.observe(el))
  const adjustments=by('wall-controls'),adjust=by('wall-adjust')
  const controls=[
    ['photoOpacity','Opacidade',0,100],['light','Brilho',0,200],
    ['contrast','Contraste',0,200],['saturation','Saturação',0,200],
    ['photoBlur','Desfoque',0,24,' px'],['zoom','Ampliação',100,250],
    ['x','Horizontal',0,100],['y','Vertical',0,100]
  ]
  const updates=[]
  for(const [section,prefix] of [[photo,'studio-'],[adjustments,'wall-']]){
    for(const [id,label,min,max,unit] of controls)
      updates.push(range(section,id,label,min,max,unit,prefix))
    action(section,'Restaurar ajustes da foto',()=>{
      Object.assign(prefs,photoDefaults)
      savePrefs()
      updates.forEach(refresh=>refresh())
    })
  }
  function editPhoto(open){
    adjustments.hidden=!open
    adjust.textContent=open?'Concluir':'Ajustar foto'
    adjust.setAttribute('aria-expanded',String(open))
    if(open)updates.forEach(refresh=>refresh())
    by('theme-picker').scrollTop=0
  }
  adjust.onclick=()=>editPhoto(adjustments.hidden)
  by('theme-picker').addEventListener('close',()=>editPhoto(false))
  by('wall-remove').addEventListener('click',()=>editPhoto(false))
  fields.push(()=>{
    photo.hidden=by('wall-settings').hidden
    sample.style.setProperty('--wall-photo',by('wall-preview').style.getPropertyValue('--wall-photo'))
  })
  action(look,'Restaurar aparência',()=>{prefs={...defaults,hidden:prefs.hidden,glassShapes:prefs.glassShapes};savePrefs();sync()})
  for(const [id,name] of Object.entries(tools)){
    if(by(id))toggle(bar,name,()=>!prefs.hidden.includes(id),visible=>{
      prefs.hidden=visible?prefs.hidden.filter(k=>k!==id):[...prefs.hidden,id]
      savePrefs()
    })
  }
  action(bar,'Mostrar todas',()=>{prefs.hidden=[];savePrefs();sync()})
  window.addEventListener('storage',event=>{if(event.key===key){prefs=read();apply();sync()}})
  apply()
})()
