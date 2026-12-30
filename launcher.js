// Share the real library and its transaction boundaries with the desktop home.
(()=>{
  const desktop=location.protocol==='palm:';
  if(!desktop&&!new URLSearchParams(location.search).has('launcher'))return;
  const by=id=>document.getElementById(id);
  const home=document.createElement('dialog');
  home.id='launch-home';
  home.setAttribute('aria-label','Palm Tree');
  home.innerHTML=`
    <header><img alt="" width="38" height="38"><strong>Palm Tree</strong><small></small></header>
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
  home.querySelector('header small').textContent=desktop?'Desktop · 1.0 beta':'Prévia web';
  home.querySelector('section small').textContent=desktop?'Biblioteca neste computador · Faça backups regularmente.':'Esta prévia usa apenas a biblioteca deste navegador.';
  document.body.append(home);
  const launch=document.createElement('button');
  launch.textContent='Início';launch.title='Abrir launcher';
  by('lib-close').before(launch);
  launch.onclick=show;
  function show(){
    if(!ready||busy||!library.open||library.inert)return;
    if(desktop)by('launch-export').disabled=!activeProject;
    const recent=by('launch-projects');
    recent.replaceChildren();
    const available=projects.filter(p=>!p.trash&&!p.unavailable).sort((a,b)=>b.updated-a.updated);
    const current=available.find(p=>p.id===activeProject?.id);
    if(current)available.unshift(...available.splice(available.indexOf(current),1));
    for(const project of available.slice(0,4)){
      const button=document.createElement('button');
      const name=document.createElement('strong'),date=document.createElement('small');
      name.textContent=project.name;date.textContent=project===current?'Continuar →':new Date(project.updated).toLocaleDateString('pt-BR');
      button.append(name,date);recent.append(button);
      button.onclick=()=>{home.close();runLibrary(()=>openProject(project))};
    }
    if(!recent.children.length)recent.textContent='Crie uma Tree ou importe um arquivo para começar.';
    home.showModal();
  }
  home.addEventListener('keydown',e=>e.stopPropagation());
  for(const button of home.querySelectorAll('[data-action]'))button.onclick=()=>{
    home.close();if(button.dataset.action!=='library')by(button.dataset.action).click();
  };
  if(desktop){
    const exportTree=document.createElement("button");
    exportTree.id='launch-export';
    exportTree.textContent='Exportar Tree atual';
    exportTree.title='Salvar uma cópia .palmtree da Tree ativa';
    exportTree.onclick=()=>{
      if(!activeProject)return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([_snapshotNow()],{type:'application/json'}));
      a.download=treeName+'.palmtree';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    };
    home.querySelector("footer").append(exportTree);
    window.palmDesktop.onSave(async()=>{
      document.activeElement?.blur();
      if(busy||!ready)return false;
      if(!activeProject)return !hasChanges();
      return !!await writeDraft(true);
    });
    window.palmDesktop.onFile(async(name,text)=>{
      await libraryStarted;
      if(!ready||busy||document.querySelector('dialog[open]:not(#launch-home):not(#library)')){
        await PalmUI.notice('Finalize a edição e abra o arquivo novamente.');return;
      }
      home.close();
      const transfer=new DataTransfer();
      transfer.items.add(new File([text],name,{type:'application/json'}));
      const input=by('file-input');
      input.files=transfer.files;input.dispatchEvent(new Event('change'));
    });
  }
  libraryStarted.then(()=>{if(!libraryStatus.textContent.trim())show()});
})();
