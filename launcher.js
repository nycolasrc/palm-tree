// Desktop controls live in the library toolbar and file menu.
(()=>{
  const desktop=location.protocol==='palm:';
  if(!launcherMode)return;
  const by=id=>document.getElementById(id);
  const checkButton=document.createElement('button');
  checkButton.id='launch-update';
  checkButton.textContent='Verificar atualizações';
  checkButton.title='Palm Tree · '+(desktop?'1.0 beta 54':'Prévia web');
  by('lib-new').before(checkButton);
  const status=document.createElement('div');
  status.id='launch-notice';
  status.setAttribute('role','status');
  by('lib-status').before(status);
  const update=by('launch-update'),notice=by('launch-notice');
  let action='check',downloading=false;
  const later=document.createElement('button');
  later.id='launch-later';
  later.textContent='Atualizar ao fechar';
  later.hidden=true;
  status.after(later);
  later.onclick=()=>applyUpdate('later');
  async function applyUpdate(mode){
    update.disabled=later.disabled=true;
    try{result(await window.palmDesktop.update(mode))}
    catch{result({status:'retry'})}
  }
  const feedback={
    current:'Você já tem a versão mais recente.',
    cancelled:'Atualização cancelada.',
    access:'Canal de atualizações indisponível. Tente mais tarde.',
    network:'Não foi possível acessar o GitHub. Confira a conexão e tente novamente.',
    integrity:'A verificação do instalador falhou. A instalação foi bloqueada.',
    busy:'Aguarde a operação atual.',
    saving:'Salvando a Tree e conferindo o instalador…',
    retry:'Tente verificar novamente.'
  };
  function result({status,tag,bytes,rollback}){
    later.disabled=false;
    later.hidden=status!=='staged';
    if(status==='staged'||status==='later'){
      action='restart';
      update.disabled=false;
      update.classList.add('available');
      update.textContent='Reiniciar agora';
      notice.textContent=status==='later'?'Atualização agendada para quando você fechar o aplicativo.':
        tag+' pronta para instalar.'+(rollback===false?' Sem cópia local da versão anterior.':'');
      return;
    }
    action=status==='ready'?'install':'check';
    update.disabled=status==='saving';
    update.classList.toggle('available',action==='install');
    update.textContent=action==='install'?'Baixar e instalar':'Verificar atualizações';
    notice.textContent=action==='install'
      ?tag+' disponível · '+Math.ceil(bytes/1048576)+' MB'
      :status==='windows'?'Feche as outras janelas para atualizar.':feedback[status]||feedback.retry;
  }
  if(desktop){
    window.palmDesktop.onProgress(n=>{
      if(!downloading)return;
      update.textContent=n===100?'Verificando…':'Baixando · '+n+'%';
      notice.textContent=n===100?'Conferindo o instalador…':'Você pode continuar editando durante o download.';
    });
    window.palmDesktop.onFailed(info=>result(info||{status:'retry'}));
  }
  let lookup;
  function check(){
    return lookup??=window.palmDesktop.update('check').finally(()=>{lookup=null});
  }
  if(desktop)setTimeout(async()=>{
    if(update.disabled||action!=='check'||notice.textContent)return;
    try{
      const info=await check();
      if(info.status==='ready'&&!update.disabled&&!notice.textContent){
        result(info);
        if(info.background)await update.onclick();
      }
    }catch{} // Offline startup stays quiet.
  },1500);
  update.onclick=async()=>{
    if(!desktop){
      notice.textContent='A instalação pelo launcher está disponível no aplicativo desktop.';
      window.open('https://github.com/nycolasrc/palm-tree/releases','_blank','noopener,noreferrer');
      return;
    }
    if(action==='restart')return applyUpdate('restart');
    update.disabled=true;
    update.textContent=action==='install'?'Baixando…':'Verificando…';
    notice.textContent='Consultando GitHub Releases…';
    try{
      if(action==='check'){
        const info=await check();
        if(info.status!=='ready')return result(info);
      }
      update.textContent='Baixando…';
      notice.textContent='Preparando atualização em segundo plano…';
      downloading=true;
      result(await window.palmDesktop.update('install'));
    }
    catch{result({status:'network'})}
    finally{downloading=false}
  };
  library.addEventListener('close',()=>{
    if(!library.open)by('lib-items').replaceChildren();
  });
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
    by("lib-files").querySelector("div").append(exportTree);
    libraryStarted.then(async()=>{
      if(!ready)return;
      const boot=await window.palmDesktop.libraryReady();
      if(boot?.interrupted)notice.textContent='A atualização não terminou. Verifique novamente.';
      if(boot?.restore)return treeTabs.restore(boot.tree);
      if(boot?.tree&&library.open&&!busy&&!document.querySelector('dialog[open]:not(#library)')){
        const target=projects.find(p=>p.id===boot.tree&&!p.trash);
        if(target)await runLibrary(()=>openProject(target,true));
      }
    }).catch(()=>{notice.textContent='Abra sua Tree pela biblioteca.'});
    window.palmDesktop.onSave(async()=>{
      document.activeElement?.blur();
      if(busy||!ready)return false;
      if(activeProject&&!library.open)Sheets.finish();
      const flush=async()=>{
        if(!activeProject)return (!!pendingTree||!hasChanges()) && await nativeFlush();
        if(library.open)return !writing&&_snapshotNow()===draftState && await nativeFlush();
        return !!await writeDraft(true) && await nativeFlush();
      };
      const ok=await flush();
      if(!ok)return false;
      await treeTabs.remember();
      return !busy&&!writing&&(!activeProject||(_snapshotNow()===draftState&&treeName===draftName));
    },()=>activeProject?.id||pendingTree?.id);
    window.palmDesktop.onFile(async(name,text)=>{
      await libraryStarted;
      if(!ready||busy||document.querySelector('dialog[open]:not(#library)')){
        await PalmUI.notice('Finalize a edição e abra o arquivo novamente.');return;
      }
      const transfer=new DataTransfer();
      transfer.items.add(new File([text],name,{type:'application/json'}));
      const input=by('file-input');
      input.files=transfer.files;input.dispatchEvent(new Event('change'));
    });
  }
})();
