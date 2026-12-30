// Share the real library and its transaction boundaries with the desktop home.
(()=>{
  const desktop=location.protocol==='palm:';
  if(!launcherMode)return;
  const by=id=>document.getElementById(id);
  const home=document.createElement('dialog');
  home.id='launch-home';
  home.setAttribute('aria-label','Palm Tree');
  home.innerHTML=`
    <header><img alt="" width="38" height="38"><strong>Palm Tree</strong><small></small><button id="launch-update">Verificar atualizações</button></header>
    <div id="launch-notice" role="status"></div>
    <section><div class="launch-hero">
      <span>SEU ESPAÇO DE CRIAÇÃO</span><h1>Por onde começar?</h1>
      <button data-action="lib-new">＋ Nova Tree</button>
      <button data-action="library">Biblioteca</button>
      <svg aria-hidden="true" viewBox="0 0 260 170" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M0 85H54Q75 85 75 64V48Q75 28 95 28H176M54 85H128M54 85Q75 85 75 106V122Q75 142 96 142H186"/>
        <g fill="#213e38"><rect x="144" y="10" width="86" height="36" rx="10"/><rect x="120" y="67" width="86" height="36" rx="10"/><rect x="155" y="124" width="86" height="36" rx="10"/></g>
        <path d="M160 28h40m-64 57h48m-12 57h29"/></svg>
    </div><h2>Recentes</h2><div id="launch-projects"></div>
    <footer><button data-action="lib-import">Importar Tree</button><button data-action="lib-restore">Restaurar backup</button></footer>
    <small></small></section>`;
  home.querySelector('img').src=document.querySelector('link[rel=icon]').href;
  home.querySelector('header small').textContent=desktop?'Desktop · 1.0 beta 5':'Prévia web';
  home.querySelector('section small').textContent=desktop?'Biblioteca neste computador · Faça backups regularmente.':'Esta prévia usa apenas a biblioteca deste navegador.';
  document.body.append(home);
  const update=by('launch-update'),notice=by('launch-notice');
  let action='check';
  const feedback={
    current:'Você já tem a versão mais recente.',
    cancelled:'Atualização cancelada.',
    access:'Canal de atualizações indisponível. Tente mais tarde.',
    network:'Não foi possível acessar o GitHub. Confira a conexão e tente novamente.',
    integrity:'A verificação do instalador falhou. A instalação foi bloqueada.',
    busy:'Aguarde a operação atual.',
    saving:'Salvando antes de instalar…',
    retry:'Tente verificar novamente.'
  };
  function result({status,tag,bytes}){
    action=status==='ready'?'install':'check';
    update.disabled=status==='saving';
    update.classList.toggle('available',action==='install');
    update.textContent=action==='install'?'Baixar e instalar':'Verificar atualizações';
    notice.textContent=action==='install'
      ?tag+' disponível · '+Math.ceil(bytes/1048576)+' MB'
      :feedback[status]||feedback.retry;
  }
  if(desktop){
    window.palmDesktop.onProgress(n=>{notice.textContent='Baixando atualização · '+n+'%'});
    window.palmDesktop.onFailed(()=>result({status:'retry'}));
  }
  let lookup;
  function check(){
    return lookup??=window.palmDesktop.update('check').finally(()=>{lookup=null});
  }
  if(desktop)setTimeout(async()=>{
    if(update.disabled||action!=='check'||notice.textContent)return;
    try{
      const info=await check();
      if(info.status==='ready'&&!update.disabled&&!notice.textContent)result(info);
    }catch{} // Offline startup stays quiet.
  },1500);
  update.onclick=async()=>{
    if(!desktop){
      notice.textContent='A instalação pelo launcher está disponível no aplicativo desktop.';
      window.open('https://github.com/nycolasrc/palm-tree/releases','_blank','noopener,noreferrer');
      return;
    }
    update.disabled=true;
    update.textContent=action==='install'?'Baixando…':'Verificando…';
    notice.textContent='Consultando GitHub Releases…';
    try{
      if(action==='check'){
        const info=await check();
        if(info.status!=='ready')return result(info);
      }
      update.textContent='Baixando…';
      notice.textContent='Preparando atualização…';
      result(await window.palmDesktop.update('install'));
    }
    catch{result({status:'network'})}
  };
  const launch=document.createElement('button');
  launch.textContent='Início';launch.title='Abrir launcher';
  by('lib-close').before(launch);
  launch.onclick=show;
  library.addEventListener('close',()=>{
    if(library.open)return;
    if(home.open)home.close();
    by('lib-items').replaceChildren();
    libraryNeedsDraw=true;
  });
  function show(){
    if(!ready||busy||!library.open||library.inert)return;
    if(desktop)by('launch-export').disabled=!(activeProject||pendingTree);
    const recent=by('launch-projects');
    recent.replaceChildren();
    const available=projects.filter(p=>!p.trash&&!p.unavailable).sort((a,b)=>b.updated-a.updated);
    const current=available.find(p=>p.id===(activeProject||pendingTree)?.id);
    if(current)available.unshift(...available.splice(available.indexOf(current),1));
    for(const project of available.slice(0,4)){
      const button=document.createElement('button');
      const name=document.createElement('strong'),date=document.createElement('small');
      name.textContent=project.name;date.textContent=project===current?'Continuar →':new Date(project.updated).toLocaleDateString('pt-BR');
      button.append(name,date);recent.append(button);
      button.onclick=()=>runLibrary(async()=>{
        if(library.inert)return;
        button.disabled=true;
        date.textContent='Abrindo…';
        try{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          await openProject(project,true);
          home.close();
        }catch(error){
          await revealLibrary();home.close();throw error;
        }
      });
    }
    if(!recent.children.length)recent.textContent='Crie uma Tree ou importe um arquivo para começar.';
    home.showModal();
  }
  async function enterLibrary(){
    if(busy||library.inert)return false;
    try{
      notice.textContent='Abrindo biblioteca…';
      await revealLibrary();
      home.close();
      notice.textContent='';
      return true;
    }catch{
      notice.textContent='Falha ao carregar a biblioteca. Tente novamente.';
      return false;
    }
  }
  function backToLibrary(event){
    event.preventDefault();
    enterLibrary();
  }
  home.oncancel=backToLibrary;
  home.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.key==='Escape')backToLibrary(event);
  });
  for(const button of home.querySelectorAll('[data-action]'))button.onclick=async()=>{
    if(busy||library.inert)return;
    const action=button.dataset.action;
    // Keep Home behind the creation dialog. Cancel returns without loading the gallery.
    if(action==='lib-new'){by(action).click();return}
    if(await enterLibrary()&&action!=='library')by(action).click();
  };
  if(desktop){
    const exportTree=document.createElement("button");
    exportTree.id='launch-export';
    exportTree.textContent='Exportar Tree atual';
    exportTree.title='Salvar uma cópia .palmtree da Tree ativa';
    exportTree.onclick=()=>runLibrary(async()=>{
      if(library.inert)return;
      if(!activeProject&&!pendingTree)return;
      const pending=await resolveProject(pendingTree);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([pending?pending.data:_snapshotNow()],{type:'application/json'}));
      a.download=(pendingTree?.name||treeName)+'.palmtree';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    });
    home.querySelector("footer").append(exportTree);
    window.palmDesktop.onSave(async()=>{
      document.activeElement?.blur();
      if(busy||!ready)return false;
      if(!activeProject)return !!pendingTree||!hasChanges();
      if(library.open)return !writing&&_snapshotNow()===draftState;
      return !!await writeDraft(true);
    });
    window.palmDesktop.onFile(async(name,text)=>{
      await libraryStarted;
      if(!ready||busy||document.querySelector('dialog[open]:not(#launch-home):not(#library)')){
        await PalmUI.notice('Finalize a edição e abra o arquivo novamente.');return;
      }
      if(home.open&&!await enterLibrary())return;
      const transfer=new DataTransfer();
      transfer.items.add(new File([text],name,{type:'application/json'}));
      const input=by('file-input');
      input.files=transfer.files;input.dispatchEvent(new Event('change'));
    });
  }
  libraryStarted.then(()=>{if(!libraryStatus.textContent.trim())show()});
})();
