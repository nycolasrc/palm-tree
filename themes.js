(()=>{
  const root=document.documentElement, key='palm-theme-v1';
  const valid=value=>['classic','glass','space','tropical','terminal'].includes(value);
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const preview=new URLSearchParams(location.search).get('theme');
  root.dataset.theme=valid(preview)?preview:valid(saved)?saved:'classic';
  document.addEventListener('DOMContentLoaded',()=>{
    const picker=document.getElementById('theme-picker');
    const options=picker.querySelectorAll('[data-choice]');
    function sync(){
      for(const button of options)button.setAttribute('aria-pressed',String(button.dataset.choice===root.dataset.theme));
    }
    for(const trigger of document.querySelectorAll('[data-themes]')){
      trigger.onclick=()=>{
        document.getElementById('more-actions').hidePopover();
        sync();
        picker.showModal();
        picker.querySelector('[aria-pressed=true]').focus();
      };
    }
    for(const button of options)button.onclick=()=>{
      root.dataset.theme=button.dataset.choice;
      sync();
      if(root.dataset.theme!=='terminal')picker.close();
      try{localStorage.setItem(key,root.dataset.theme)}
      catch{PalmUI.notice('Tema aplicado apenas nesta sessão.')}
      if(valid(preview)&&location.protocol!=='palm:'){
        const url=new URL(location.href);
        url.searchParams.delete('theme');
        history.replaceState(history.state,'',url);
      }
    };
    picker.onclick=e=>{
      if(e.target!==picker)return;
      const r=picker.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
    };
    window.addEventListener('storage',e=>{
      if(e.key===key){root.dataset.theme=valid(e.newValue)?e.newValue:'classic';sync()}
    });
  });
})();

// One local preference per profile. Keep the image outside Tree data and history.
document.addEventListener('DOMContentLoaded',()=>{
  const by=id=>document.getElementById(id)
  const board=by('canvas-wrap'), preview=by('wall-preview'), status=by('wall-status')
  const file=by('wall-file'), pick=by('wall-pick'), toggle=by('wall-enable'), remove=by('wall-remove')
  const hint=status.textContent
  let current=null,url=null
  function preference(value){
    return new Promise((resolve,reject)=>{
      const open=indexedDB.open('palm-appearance',1)
      open.onupgradeneeded=()=>open.result.createObjectStore('preferences')
      open.onerror=()=>reject(open.error)
      open.onsuccess=()=>{
        const db=open.result
        const tx=db.transaction('preferences',value===undefined?'readonly':'readwrite')
        const store=tx.objectStore('preferences')
        const request=value===undefined?store.get('photo'):value?store.put(value,'photo'):store.delete('photo')
        tx.oncomplete=()=>resolve(value===undefined?request.result:value)
        tx.onabort=()=>reject(tx.error)
        db.close()
      }
    })
  }
  function show(value){
    if(value?.blob!==current?.blob){
      if(url)URL.revokeObjectURL(url)
      url=value?URL.createObjectURL(value.blob):null
      const image=new Image()
      image.onload=()=>{if(image.src===url)document.dispatchEvent(new CustomEvent('palm-photo',{detail:image.naturalWidth/image.naturalHeight}))}
      if(url)image.src=url
      else document.dispatchEvent(new CustomEvent('palm-photo',{detail:0}))
      for(const el of [board,preview])el.style.setProperty('--wall-photo',url?'url("'+url+'")':'')
    }
    current=value
    by('wall-settings').hidden=!value
    toggle.checked=!!value?.enabled
    board.classList.toggle('has-wallpaper',toggle.checked)
    pick.textContent=value?'Trocar foto':'＋ Escolher foto'
  }
  async function update(task){
    pick.disabled=toggle.disabled=remove.disabled=true
    status.textContent=hint
    try{show(await task())}
    catch(error){
      toggle.checked=!!current?.enabled
      status.textContent=error.name==='EncodingError'?'Escolha uma foto válida em JPG, PNG, WebP ou AVIF.':'Não foi possível acessar o fundo. Confira o espaço e as permissões de armazenamento.'
    }finally{pick.disabled=toggle.disabled=remove.disabled=false}
  }
  async function prepare(photo){
    if(!/^image\/(jpeg|png|webp|avif)$/.test(photo.type))throw new DOMException('Formato','EncodingError')
    const image=await createImageBitmap(photo).catch(()=>{throw new DOMException('Imagem','EncodingError')})
    try{
      const scale=Math.min(1,3840/Math.max(image.width,image.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(image.width*scale))
      canvas.height=Math.max(1,Math.round(image.height*scale))
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(image,0,0,canvas.width,canvas.height)
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.92))
      if(!blob)throw new DOMException('Imagem','EncodingError')
      return preference({blob,enabled:true})
    }finally{image.close()}
  }
  pick.onclick=()=>file.click()
  file.onchange=()=>{
    const photo=file.files[0]
    file.value=''
    if(photo)update(()=>prepare(photo))
  }
  toggle.onchange=()=>update(()=>preference({...current,enabled:toggle.checked}))
  remove.onclick=()=>update(()=>preference(null))
  update(()=>preference())
})

// Reuse the live SVG outline so rounding, resizing and polygon edits also
// reshape the frosting. Never put theme attributes in a project or export.
const glassFigure=(()=>{
  const root=document.documentElement
  let serial=0
  function prepare(svg){
    if(svg.querySelector('clipPath'))return
    if(!svg.classList.contains('explicit-glass')&&(root.dataset.theme!=='glass'||!root.hasAttribute('data-glass-shapes')))return
    const path=svg.firstElementChild
    const key='frost-'+(++serial)
    path.id=key
    const clip=document.createElementNS(svg.namespaceURI,'clipPath')
    const use=document.createElementNS(svg.namespaceURI,'use')
    clip.id=key+'-clip'
    clip.setAttribute('clipPathUnits','objectBoundingBox')
    use.setAttribute('href','#'+key)
    use.setAttribute('transform','scale(.01)')
    clip.append(use)
    svg.append(clip)
    svg.parentElement.style.setProperty('--figure-mask','url(#'+clip.id+')')
  }
  new MutationObserver(()=>{
    if(root.dataset.theme==='glass')
      document.querySelectorAll('.node > svg.glass-shape').forEach(prepare)
  }).observe(root,{attributes:true,attributeFilter:['data-theme','data-glass-shapes']})
  return (svg,n)=>{
    if(n.figure==='card'||n.figure==='sticky'||iconKinds.has(n.figure)||n.color==='transparent'||!n.color)return
    if(n.shapeLook==='ink'||n.shapeLook==='plain')return
    svg.classList.add('glass-shape')
    if(n.shapeLook==='glass')svg.classList.add('explicit-glass')
    prepare(svg)
  }
})()

// Cosmetic preferences only. Never pass terminal text to a shell.
document.addEventListener('DOMContentLoaded',()=>{
  const root=document.documentElement, key='palm-terminal-v1';
  const controls=document.querySelectorAll('#terminal-options [data-crt]');
  const tone=document.getElementById('terminal-tone');
  const prompt=document.createElement('div');
  prompt.id='terminal-prompt';
  prompt.setAttribute('aria-hidden','true');
  prompt.innerHTML='<span>C:&#92;Trees&gt; Palm Tree</span><i></i>';
  document.getElementById('canvas-wrap').prepend(prompt);
  function apply(){
    root.dataset.phosphor=tone.value;
    for(const c of controls)root.classList.toggle('crt-'+c.dataset.crt,c.checked);
  }
  function load(raw){
    let prefs;
    try{prefs=JSON.parse(raw)}catch{}
    tone.value=['green','amber','white','bios'].includes(prefs?.tone)?prefs.tone:'green';
    for(const c of controls)c.checked=prefs?.[c.dataset.crt]??c.defaultChecked;
    apply();
  }
  try{load(localStorage.getItem(key))}catch{apply()}
  document.getElementById('terminal-options').onchange=()=>{
    apply();
    const prefs={tone:tone.value};
    for(const c of controls)prefs[c.dataset.crt]=c.checked;
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch{PalmUI.notice('Ajustes válidos só nesta sessão.')}
  };
  window.addEventListener('storage',e=>{if(e.key===key)load(e.newValue)});
});
