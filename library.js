// Each project is a separate record in the existing IndexedDB store.
// "latest" is kept intact as a recovery copy from the single-session editor.
const libEl = id => document.getElementById(id);
const library = libEl('library');
const detail = libEl('lib-detail');
const detailBody = detail.querySelector('form > div');
const libraryStatus = libEl('lib-status');
const initialTree = savedState;
const defaultView = currentView();
const { historyLimit, projectKey, snapshotOf, remember, parentOf } = PalmCore;
let activeProject = null, projects = [], folders = [], scope = 'recent';
let pendingSave = null, busy = false, ready = false;
const newID = () => crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2,'0')).join('');
const gridPrefs = () => ({mode:pattern.value,gridSize,snapEnabled});
const cleanName = name => String(name || '').trim().slice(0,100).replace(/[<>:"/\\|?*]/g,'-') || 'Sem título';
const libraryDates=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});
const libraryNames=new Intl.Collator('pt-BR',{numeric:true});
const dateText=time=>Number.isFinite(+time)?libraryDates.format(+time):'—';
const tags = ['','#6bd5a2','#79aefb','#da96fc','#f2c069','#ff898c'];
const categories = {recent:'Minhas Trees',star:'Favoritos',trash:'Lixeira'};
const message = text => libraryStatus.textContent = text;

const initialGrid=gridPrefs();
function makeTree(name,data=initialTree,folder='') {
  const now = Date.now();
  return {id:newID(), name:cleanName(name), data, folder, created:now, updated:now,
    revision:1, view:null, grid:{...initialGrid}, history:[], tag:'', star:false, trash:false};
}
function transact(mode,action) {
  const result=PalmCore.transact(draftDB,mode,action);
  if(mode==='readwrite'&&ready&&window.palmDesktop?.vault)result.then(()=>nativeSync(),()=>{});
  return result;
}
function readBank(store,row,done,fail) {
  if (!row?.assetCount) return done(row);
  const request=store.get(PalmCore.assetKey(row.id));
  request.onsuccess=()=>{
    try {
      const project=PalmCore.unpackProject(row,request.result);
      compactSearchData.set(project,row.data);
      done(project);
    }
    catch (error) { fail(error); }
  };
}
function readKey(key) {
  return transact('readonly',(store,done,fail) => {
    const request = store.get(key);
    request.onsuccess = () => key.startsWith('tree:')
      ? readBank(store,request.result,done,fail) : done(request.result);
  });
}
// Older libraries have no summaries. Fill gaps without touching the image banks.
// Read the live key set in the same transaction, so deleted projects stay deleted.
async function readSummaries(cache=true){
  try{
    const rows=await transact(cache?'readwrite':'readonly',(store,done)=>{
      const keys=store.getAllKeys(IDBKeyRange.bound('tree:','tree:~'));
      const summaries=store.getAll(IDBKeyRange.bound('summary:','summary:~'));
      summaries.onsuccess=()=>{
        const index=new Map(summaries.result.filter(p=>p?.summary).map(p=>[p.id,p]));
        const list=keys.result.map((key,i)=>{
          const summary=index.get(key.slice(5));
          if(summary)return summary;
          const request=store.get(key);
          request.onsuccess=()=>{
            const project=request.result;
            list[i]=PalmCore.projectSummary(project);
            if(cache)PalmCore.writeSummary(store,project);
          };
        });
        done(list);
      };
    });
    projects=rows;
  }catch(error){
    if(!cache)throw error;
    await readSummaries(false);
  }
}
// Packed rows retain searchable text. Load image banks only for visible previews or actions.
const packedRows=new WeakSet();
async function resolveProject(project){
  if(!project?.summary&&!packedRows.has(project))return project;
  const stored=await readKey(projectKey(project.id));
  if(!stored||!!stored.trash!==!!project.trash||stored.revision!==project.revision)
    throw Error('A Tree mudou. Abra a biblioteca para atualizar.');
  return stored;
}
async function readProjects(deferImages=false) {
  const rows = await transact('readonly',(store,done,fail) => {
    const req = store.getAll(IDBKeyRange.bound('tree:','tree:~'));
    req.onsuccess = () => {
      const rows=req.result;
      done(rows);
      if(deferImages){
        for(const row of rows)if(row.assetCount)packedRows.add(row);
        return;
      }
      // transact resolves only once every request in this same transaction completes.
      rows.forEach((row,i)=>readBank(store,row,p=>rows[i]=p,()=>{
        // Do not let one missing bank disable the entire library.
        rows[i]={...row,unavailable:true};
      }));
    };
  });
  reuseLibraryIndex(rows);
  projects = rows;
  window.treeTabs?.refresh(rows);
}
async function refresh(render=true) {
  await readProjects();
  syncPortals();
  folders = await readKey('folders') || [];
  if(render)drawLibrary();
}
function commitProject(project,expected,activate=false,remove=false) {
  return PalmCore.commitProject(draftDB,project,expected,activate,remove).then(result=>{
    if(ready&&window.palmDesktop?.vault)nativeSync();
    return result;
  });
}
// At most one committed capture and one in-flight transaction per editor.
let confirmed=null, inFlightId=null;
function baseline(project) {
  confirmed=null;
  activeProject = project;
  draftState = project.data;
  draftView = project.view;
  draftName = project.name;
  window.treeTabs?.rename(project);
  if (draftDB) draftStatus('Salvo neste navegador','ok');
}
// Emergency snapshot is scoped to this tab and the exact database revision.
const rescueKey='palm.pending.14';
function rescueDraft(){
  if(!ready || !activeProject || library.open) return;
  try {
    const data=_snapshotNow();
    if(!writing && data===draftState && treeName===draftName) sessionStorage.removeItem(rescueKey);
    else sessionStorage.setItem(rescueKey,JSON.stringify({id:activeProject.id,revision:activeProject.revision,inFlightId,data,name:treeName}));
  } catch { /* Quota exceeded. Keep the normal unload warning. */ }
}
window.addEventListener('beforeunload',rescueDraft);
window.addEventListener('pagehide',rescueDraft);
function canDeferStartup(){
  try{return !sessionStorage.getItem(rescueKey)}catch{return false}
}
function activateTree(project,state=validateTree(JSON.parse(project.data))) {
  pendingTree=null;
  if (project.unavailable) throw new Error("Imagens indisponíveis");
  portalTrail.length=0;
  syncBack();

  exitCropMode();
  setTool('select');
  hideCtxMenu();
  clearSelection();
  syncTextControls();
  loadState(state);
  if(window.treeTabs)treeTabs.activate(project);else editorHistory.reset();
  updatePencilHistoryBtns();
  if (project.grid && Number.isFinite(project.grid.gridSize) && project.grid.gridSize >= 10 && project.grid.gridSize <= 80) {
    ({gridSize,snapEnabled} = project.grid);
    pattern.value = project.grid.mode;
    gridField.value = gridSize;
    snapButton.classList.toggle('active',snapEnabled);
    syncGridMenu();
  }
  if (Array.isArray(project.view) && project.view.length === 3 && project.view.every(Number.isFinite) && project.view[2] > 0) {
    [viewX,viewY,viewScale] = project.view;
    applyTransform();
  } else fitView();
  treeName = project.name;
  displayName();
  savedState = _snapshotNow();
  baseline(project);
  window.treeTabs?.draw();
  draftState = savedState;
  draftView = currentView();
}
// Store the pre-operation state and the edited Tree in the same transaction.
const recoveryQueue = [];
function protectTree(reason) {
  if (!draftDB || !activeProject) {
    // Download a fallback without marking the live document as saved.
    saveJSON(false);
    return;
  }
  recoveryQueue.unshift({id:activeProject.id, version:{
    name:treeName, data:_snapshotNow(), grid:gridPrefs(), view:currentView(),
    updated:Date.now(), captured:Date.now(), reason
  }});
  recoveryQueue.length = Math.min(historyLimit,recoveryQueue.length);
  scheduleDraft();
}
// Only automatic writes use the worker. A manual flush waits for the same
// queue, then captures the latest editor state before switching Trees or exiting.
const draftWriter=(()=>{
  let thread,disabled=false,idleTimer,last;
  function stop(){
    clearTimeout(idleTimer);
    thread?.terminate();
    thread=last=null;
  }
  function commit(db,record,expected,assets){
    const direct=()=>PalmCore.commitProject(db,record,expected,false,false,assets);
    if(disabled||typeof Worker==='undefined')return direct();
    clearTimeout(idleTimer);
    return new Promise((resolve,reject)=>{
      const {saveId}=record;
      const timeout=setTimeout(fallback,15000);
      function clear(){
        clearTimeout(timeout);
        if(thread){
          thread.onmessage=thread.onerror=null;
          thread.removeEventListener('messageerror',fallback);
        }
      }
      function fallback(event){
        event?.preventDefault();
        clear();
        stop();
        disabled=true;
        // The worker might have committed before losing its acknowledgement.
        // Only this exact save may be acknowledged without another transaction.
        PalmCore.transact(db,'readonly',(store,done)=>{
          const req=store.get(projectKey(record.id));
          req.onsuccess=()=>done(req.result?.saveId===saveId);
        }).then(saved=>saved||direct()).then(resolve,reject);
      }
      try{
        thread??=new Worker('draft-worker.js?v=beta37');
        thread.onerror=fallback;
        thread.addEventListener('messageerror',fallback);
        thread.onmessage=({data})=>{
          if(data.saveId!==saveId)return;
          if(data.fallback)return fallback();
          clear();
          idleTimer=setTimeout(stop,30000);
          if(data.error)return reject(new Error(data.error));
          last={id:record.id,saveId,history:record.history};
          resolve();
        };
        const historyFrom=last?.id===record.id&&last.history===record.history?last.saveId:null;
        thread.postMessage({name:db.name,version:db.version,expected,assets,historyFrom,
          record:historyFrom?{...record,history:undefined}:record});
      }catch{fallback()}
    });
  }
  return {commit};
})();
function writeDraft(flush=false,automatic=false) {
  cancelIdleDraft();
  clearTimeout(draftTimer);
  clearTimeout(draftDeadline);
  draftDeadline = null;
  if (!draftDB || !activeProject || !ready || (library.open && flush!==true)) return;
  if (pendingSave) {
    const id=activeProject.id;
    return pendingSave.then(ok=>ok && activeProject?.id===id && writeDraft(flush,automatic));
  }
  const started=performance.now(),revision=contentRevision;
  const old=activeProject,view=currentView(),grid=gridPrefs();
  const pending=recoveryQueue.filter(entry=>entry.id===old.id);
  const previous=confirmed?.project===old?confirmed:null;
  const fields=snapshotFields();
  const capture=automatic && previous?.revision===revision
    ? previous.capture : PalmCore.captureDraft(fields,previous?.capture);
  const changed=previous ? capture!==previous.capture : capture.data!==draftState;
  if(!pending.length && !changed && draftName===treeName && view.every((v,i)=>v===draftView[i]) &&
      JSON.stringify(grid)===JSON.stringify(old.grid)){
    confirmed={...previous,project:old,capture,revision};
    draftStatus('Salvo neste navegador','ok');
    return true;
  }
  const next={...old,data:capture.data,view,grid,name:treeName,updated:Date.now(),revision:old.revision+1,
    saveId:newID(),history:pending.length
      ? [...pending.map(entry=>entry.version),...old.history].slice(0,historyLimit)
      : changed ? remember(old) : old.history};
  // With unchanged content the stored JSON, history and asset indices remain valid.
  const packed=!changed && !pending.length && previous?.record
    ? {record:{...previous.record,view,grid,name:treeName,updated:next.updated,revision:next.revision,saveId:next.saveId},
       assets:previous.assets,liveCount:previous.liveCount,reuse:true}
    : PalmCore.packDraft(next,old,fields,capture,previous);
  inFlightId=next.saveId;
  writing = true;
  draftStatus('Salvando…');
  // Retry only when another window changed library metadata. Keep the
  // revision check in the transaction, including on the second attempt.
  const commit=expected=>PalmCore.commitProject(draftDB,packed.record,expected,false,false,
    packed.reuse ? undefined : packed.assets);
  const transaction=automatic
    ? draftWriter.commit(draftDB,packed.record,old.revision,packed.reuse?undefined:packed.assets)
    : commit(old.revision);
  pendingSave = transaction.catch(async error=>{
    if(!/Outra aba|pasta foi removida/.test(error.message))throw error;
    const latest=await readKey(projectKey(old.id));
    if(!latest||latest.trash||latest.revision<=old.revision||
       latest.saveId!==old.saveId||latest.data!==old.data||
       JSON.stringify(latest.history)!==JSON.stringify(old.history)||
       JSON.stringify(latest.view)!==JSON.stringify(old.view)||
       JSON.stringify(latest.grid)!==JSON.stringify(old.grid)||
       (latest.name!==old.name&&next.name!==old.name&&latest.name!==next.name))throw error;
    const metadata={folder:latest.folder,tag:latest.tag,star:latest.star,
      name:next.name===old.name?latest.name:next.name,revision:latest.revision+1};
    Object.assign(next,metadata);
    Object.assign(packed.record,metadata);
    // A metadata write may have expanded the previous asset bank.
    packed.reuse=false;
    return commit(latest.revision);
  }).then(() => {
    if(window.palmDesktop?.vault)nativeSave(packed);
    PalmCore.retainBank(next,packed.assets);
    editorStats.save=performance.now()-started;
    for (const entry of pending) {
      const index = recoveryQueue.indexOf(entry);
      if (index>=0) recoveryQueue.splice(index,1);
    }
    if (activeProject===old) {
      if(treeName===old.name&&next.name!==old.name){
        treeName=next.name;
        displayName();
      }
      baseline(next);
      confirmed={project:next,revision,capture,record:packed.record,assets:packed.assets,liveCount:packed.liveCount};
      if (revision!==contentRevision || view.some((v,i)=>v!==currentView()[i])) {
        draftStatus('Alterações pendentes…');
        if (!library.open && !draftDeadline) scheduleViewDraft();
      }
    }
    return true;
  }).catch(err => {
    draftStatus(err.message.includes('Outra aba') ? err.message : 'Falha ao salvar · Baixe o JSON','error');
    return false;
  }).finally(() => { writing=false; pendingSave=null; inFlightId=null; });
  return pendingSave;
}
async function openProject(project,reuse=false) {
  project=await resolveProject(project);
  if (project.unavailable) throw new Error('Dados incompletos. Restaure um backup da biblioteca.');
  // Check before changing the persisted startup project or the navigation trail.
  const resume=reuse&&activeProject?.id===project.id&&activeProject.revision===project.revision;
  let state;
  try { if(!resume)state=validateTree(JSON.parse(project.data)); }
  catch { throw new Error('Tree inválida. Exporte o JSON original ou restaure uma versão pelo menu da Tree.'); }
  const workspace=window.palmDesktop?.workspace;
  if(workspace&&!await workspace('reserve',project.id))
    throw Error('Esta Tree já está aberta em outra janela.');
  try{
    await transact('readwrite',(store,done,fail)=>{
      const req=store.get(projectKey(project.id));
      req.onsuccess=()=>{
        if (!req.result || req.result.trash || req.result.revision!==project.revision) return fail(new Error('Tree alterada em outra aba. Atualize a biblioteca.'));
        store.put(project.id,'current');
      };
    });
    if(workspace&&!await workspace('claim',project.id))throw Error('Não foi possível abrir a Tree.');
  }finally{
    if(workspace)await workspace('release',project.id);
  }
  if(!resume)activateTree(project,state);
  library.close();
}
async function importProject(state,name) {
  if (!library.open) {
    library.showModal();
    if (!await writeDraft(true)) {
      library.close();
      throw new Error('Não foi possível salvar a Tree atual.');
    }
  }
  library.inert=true;
  try {
    const project = makeTree(name.replace(/\.(json|palmtree)$/i,''),JSON.stringify(state),folderHere());
    await commitProject(project,0,true);
    activateTree(project);
    library.close();
  } finally { library.inert=false; }
}
function storageReason(error) {
  switch (error?.name) {
    case 'SecurityError':
    case 'NotAllowedError': return 'O navegador bloqueou o armazenamento. Abra a prévia em uma aba própria e confira as permissões do site.';
    case 'QuotaExceededError': return 'Espaço local insuficiente. Guarde um backup antes de liberar espaço.';
    case 'BlockedError': return 'Outra aba bloqueia a abertura. Feche as outras abas do Palm Tree e tente novamente.';
    case 'VersionError': return 'A biblioteca usa uma versão mais recente. Atualize o editor.';
    case 'NotSupportedError': return 'Este navegador não disponibilizou o IndexedDB.';
    case 'TimeoutError': return 'O navegador demorou para abrir a biblioteca. Tente novamente.';
    default: return 'Falha ao abrir a biblioteca (' + (error?.name || 'erro desconhecido') + ').';
  }
}

function openStorage() {
  return new Promise((resolve,reject) => {
    if (!window.indexedDB) throw new DOMException('', 'NotSupportedError');
    const req = indexedDB.open('palm-tree',1);
    let abandoned = false;
    const timer = setTimeout(() => fail(new DOMException('', 'TimeoutError')), 10000);
    function fail(error) {
      abandoned = true;
      clearTimeout(timer);
      reject(error);
    }
    req.onupgradeneeded = () => req.result.createObjectStore('session');
    req.onerror = () => fail(req.error);
    req.onblocked = () => fail(new DOMException('', 'BlockedError'));
    req.onsuccess = () => {
      clearTimeout(timer);
      if (abandoned) req.result.close();
      else resolve(req.result);
    };
  });
}

// Keep the original session intact even when an older format cannot be loaded.
async function migrateSession() {
  await transact('readwrite',(store,done,fail)=>{
    const check=store.get('library-v1');
    check.onsuccess=()=>{
      if (check.result) return;
      const old=store.get('latest');
      old.onsuccess=()=>{
        const entry=old.result;
        let data=initialTree;
        let incompatible=false;
        if (entry) {
          try { data=JSON.stringify(validateTree(JSON.parse(entry.data))); }
          catch { incompatible=true; }
        }
        try {
          const first=makeTree(incompatible ? 'Nova Tree' : entry?.name || 'Minha primeira Tree',data);
          first.view=(!incompatible && entry?.view) || defaultView;
          store.add(first,projectKey(first.id));
          PalmCore.writeSummary(store,first);
          store.put(first.id,'current');
          store.put(incompatible ? 'legacy-preserved' : true,'library-v1');
        } catch (error) { fail(error); }
      };
    };
  });
}

const recovery = libEl('storage-recovery');
function temporaryMode(error) {
  ready=false;
  draftDB?.close();
  draftDB=null;
  library.close();
  const reason=storageReason(error);
  libEl('storage-reason').textContent=reason;
  recovery.hidden=false;
  draftStatus(reason+' Sem salvamento automático. Baixe o JSON.','error');
}
libEl('storage-save').onclick=saveJSON;
libEl('storage-retry').onclick=()=>startLibrary(true);

// Keep the editor untouched until a launcher choice. Never postpone recovery.
const launcherMode=location.protocol==='palm:'||new URLSearchParams(location.search).has('launcher');
let pendingTree=null;
async function startLibrary(retry=false) {
  if (library.inert) return;
  library.showModal();
  message('Abrindo biblioteca…');
  library.inert=true;
  try {
    const temporary = retry ? _snapshotNow() : null;
    draftDB=await openStorage();
    await migrateSession();
    const light=launcherMode&&!retry&&canDeferStartup();
    if(light){
      await readProjects(true);
      folders=await readKey('folders')||[];
    }else await refresh(false);
    if (await readKey('library-v1')==='legacy-preserved') {
      const old=await readKey('latest');
      libEl('legacy-recovery').hidden=false;
      libEl('legacy-download').onclick=()=>download('Sessão anterior',
        typeof old?.data==='string' ? old.data : JSON.stringify(old));
    }
    const id=await readKey('current');
    const current=projects.find(p=>p.id===id && !p.trash) || projects.find(p=>!p.trash);
    let notice='';
    if (retry && (temporary!==initialTree || treeName!=='Palm Tree' || activeProject)) {
      // Never overwrite another project with edits made while disconnected.
      const copy=makeTree(treeName+' (recuperada)',temporary);
      copy.view=currentView();
      await commitProject(copy,0,true);
      baseline(copy);
      projects.unshift(copy);
      notice='Edições preservadas em '+copy.name+'.';
    } else if(current&&light){
      pendingTree=current;
    } else if (current) {
      try { activateTree(current); }
      catch (error) {
        console.warn(error);
        activeProject=null;
        notice='A última Tree não abriu. Escolha outra ou exporte o JSON pelo menu da Tree afetada.';
      }
    }
    ready=true;
    try {
      const rescue=JSON.parse(sessionStorage.getItem(rescueKey));
      if(rescue && activeProject?.id===rescue.id && (activeProject.revision===rescue.revision ||
         (rescue.inFlightId && activeProject.saveId===rescue.inFlightId && activeProject.revision===rescue.revision+1))){
        const state=validateTree(JSON.parse(rescue.data));
        loadState(state);
        treeName=rescue.name;
        displayName();
        notice='Edição pendente recuperada nesta aba.';
        if(await writeDraft(true)){
          await refresh();
          if(sessionStorage.getItem(rescueKey)===JSON.stringify(rescue)) sessionStorage.removeItem(rescueKey);
        }
      }
    } catch { /* The database copy is still available. */ }
    recovery.hidden=true;
    message(notice);
    drawLibrary();
  } catch (err) {
    console.warn(err);
    temporaryMode(err);
  } finally { library.inert=false; }
}
async function runLibrary(action) {
  if (busy || !ready) return;
  busy=true;
  message('');
  try { await action(); }
  catch(err) {
    console.error(err);
    message(err.message || 'Não foi possível concluir.');
    if (!library.open) PalmUI.notice(err.message);
  } finally { busy=false; }
}
libEl('library-open').onclick=()=>{
  if (!draftDB) return startLibrary(true);
  return runLibrary(async()=>{
  document.activeElement.blur();
  if (cropImageId) exitCropMode();
  setTool('select');
  const save=writeDraft(true);
  library.showModal();
  library.inert=true;
  try {
    if (!await save) { library.close(); throw new Error(draftIndicator.title); }
    scope='recent';
    libEl('lib-filter').value='';
    libEl('lib-search').value='';
    await refresh();
  } finally { library.inert=false; }
  });
};
function resumeEditor() {
  if (busy || !ready) return;
  if(!activeProject){
    const pending=projects.find(p=>p.id===pendingTree?.id&&!p.trash);
    if(pending)runLibrary(()=>openProject(pending));
    return;
  }
  const project=projects.find(p=>p.id===activeProject.id && !p.trash);
  if (project?.revision===activeProject.revision) {
    library.close();
    libEl('library-open').focus({preventScroll:true});
  }
  else if (project) runLibrary(()=>openProject(project));
  else message('Escolha uma Tree ou crie uma nova.');
}
library.oncancel=e=>{e.preventDefault();resumeEditor();};
libEl('lib-close').onclick=resumeEditor;
for (const dialog of [library,detail]) {
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('paste',e=>e.stopPropagation());
}
for (const event of ['input','change','click','pointerup','keyup','wheel','paste','drop']) {
  document.addEventListener(event,scheduleDraft,{capture:true,passive:true});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden) writeDraft();});
window.addEventListener('pagehide',writeDraft);

function element(parent,tag,text,cls) {
  const node=document.createElement(tag);
  if (text!=null) node.textContent=text;
  if (cls) node.className=cls;
  parent.append(node);
  return node;
}
function button(parent,text,title,action) {
  const node=element(parent,'button',text);
  node.type='button';
  node.title=title;
  node.setAttribute('aria-label',title);
  node.onclick=()=>runLibrary(action);
  return node;
}
function showDetail(title) {
  detail.querySelector('strong').textContent=title;
  detailBody.replaceChildren();
  detail.querySelector('form').onsubmit=e=>e.preventDefault();
  if (!detail.open) detail.showModal();
}
detail.querySelector('header button').onclick=()=>detail.close();
function field(label,value) {
  const input=element(detailBody,'input');
  input.value=value;
  input.maxLength=100;
  input.required=true;
  input.placeholder=label;
  input.setAttribute('aria-label',label);
  input.focus();
  input.select();
  return input;
}
function submit(label,action) {
  const b=element(detailBody,'button',label,'lib-primary');
  b.type='submit';
  detail.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if (busy) return;
    detail.close();
    runLibrary(action);
  };
}
function folderHere() { return scope.startsWith('dir:') ? scope.slice(4) : ''; }
function folderPicker(value) {
  const picker=element(detailBody,'select');
  picker.setAttribute('aria-label','Pasta');
  for (const path of ['',...folders]) element(picker,'option',path || 'Sem pasta').value=path;
  picker.value=value;
  return picker;
}
function changeScope(next) {
  scope=next;
  libEl('lib-filter').value='';
  libEl('lib-search').value='';
  drawLibrary();
}
async function patchProject(p,changes) {
  p=await resolveProject(p);
  if (p.unavailable) throw new Error('Dados incompletos. Restaure um backup da biblioteca.');
  const next={...p,...changes,revision:p.revision+1};
  const workspace=window.palmDesktop?.workspace;
  const exclusive=workspace&&(changes.trash||'history' in changes||'data' in changes);
  if(exclusive&&!await workspace('reserve',p.id))
    throw Error('Feche a Tree na outra janela antes de alterar o histórico ou enviá-la à lixeira.');
  try{await commitProject(next,p.revision)}
  finally{if(exclusive)await workspace('release',p.id)}
  if (p.id===activeProject?.id) {
    if (next.trash) {activeProject=null;window.palmDesktop?.workspace?.('claim',null)}
    else {
      activeProject=next;
      treeName=draftName=next.name;
      displayName();
    }
  }
  if (!activeProject && !next.trash&&!window.palmDesktop?.workspace) activateTree(next);
  await refresh();
  return next;
}
function projectForm(p,duplicate=false) {
  showDetail(!p?'Nova Tree':duplicate?'Duplicar Tree':'Editar Tree');
  const input=field('Nome da Tree',!p?'Nova Tree':p.name+(duplicate?' (cópia)':''));
  const folder=folderPicker(p?.folder || folderHere());
  let tag=p?.tag || '';
  const palette=element(detailBody,'div',null,'lib-tags');
  for (const [i,name] of ['Transparente (sem etiqueta)','Verde','Azul','Lilás','Amarelo','Coral'].entries()) {
    const b=button(palette,i?'':'×',name,()=>{
      tag=tags[i];
      for(const item of palette.children) item.setAttribute('aria-pressed',String(item===b));
    });
    b.style.backgroundColor=tags[i];
    b.setAttribute('aria-pressed',String(tags[i]===tag));
  }
  submit(!p?'Criar e abrir':duplicate?'Duplicar':'Salvar',async()=>{
    const name=cleanName(input.value);
    if (p && !duplicate) return patchProject(p,{name,folder:folder.value,tag});
    const next=makeTree(name,p?.data || initialTree,folder.value);
    next.tag=tag;
    next.view=p?.view || defaultView;
    if (p) next.grid=p.grid;
    await commitProject(next,0,!p);
    if (p) { scope='recent'; libEl('lib-filter').value=''; libEl('lib-search').value=''; await refresh(); }
    else { activateTree(next); library.close(); }
  });
}
libEl('lib-new').onclick=()=>projectForm(null);
libEl('lib-folder').onclick=()=>createFolder();
function createFolder(base='',old='') {
  showDetail(old?'Renomear ou mover pasta':base?'Nova subpasta':'Nova pasta');
  element(detailBody,'small','Nome da pasta');
  const input=field('Ex. Estudos',old.split('/').at(-1));
  input.setAttribute('aria-label','Nome da pasta');
  element(detailBody,'small',old?'Mover para':'Criar dentro de');
  const parent=folderPicker(base);
  if(old)for(const opt of [...parent.options])if(under(opt.value,old))opt.remove();
  parent.options[0].textContent='Minhas Trees (raiz)';
  const hint=element(detailBody,'small','','folder-path');
  const pathForInput=()=>[parent.value,input.value.trim()].filter(Boolean).join('/');
  function validate() {
    const name=input.value.trim();
    const error=!name?'Digite um nome.':cleanName(name)!==name?'Escolha um nome sem caracteres especiais.':
      old!==pathForInput()&&folders.includes(pathForInput())?'Já existe uma pasta com esse nome aqui.':'';
    input.setCustomValidity(error);
    hint.textContent=error && input.value ? error : ['Minhas Trees',...pathForInput().split('/').filter(Boolean)].join('  ›  ');
    hint.classList.toggle('invalid',!!error && !!input.value);
  }
  input.oninput=parent.onchange=validate;
  validate();
  submit(old?'Salvar alterações':'Criar pasta',async()=>{
    const path=pathForInput();
    if(old){
      if(path===old)return;
      const moved=await relocateFolder(old,path);
      for(const f of [...collapsedFolders])if(under(f,old)){
        collapsedFolders.delete(f);collapsedFolders.add(path+f.slice(old.length));
      }
      syncMoved(moved);
    }else await transact('readwrite',(store,done,fail)=>{
      const req=store.get('folders');
      req.onsuccess=()=>{
        const list=req.result || [];
        if (list.includes(path) || (parent.value && !list.includes(parent.value)))
          return fail(new Error('A lista de pastas mudou. Reabra a biblioteca.'));
        store.put([...list,path].sort(),'folders');
      };
    });
    await refresh();
    for(const ancestor of collapsedFolders) {
      if(path.startsWith(ancestor+'/')) collapsedFolders.delete(ancestor);
    }
    saveLayout();
    changeScope('dir:'+path);
    libEl('lib-folders').querySelector('.current')?.scrollIntoView({block:'nearest'});
  });
}
const under=(value,path)=>value===path||value.startsWith(path+'/');
function syncMoved(moved){
  const current=moved.find(p=>p.id===activeProject?.id);
  if(current&&activeProject.revision===current.revision-1)activeProject={...activeProject,folder:current.folder,revision:current.revision};
}
function folderActions(path) {
  showDetail(path.split('/').at(-1));
  element(detailBody,'small','Minhas Trees › '+path.split('/').join(' › '),'folder-path');
  button(detailBody,'Renomear ou mover pasta','Renomear ou mover pasta',()=>createFolder(parentOf(path),path));
  button(detailBody,'＋ Nova subpasta','Nova subpasta',()=>createFolder(path));
  button(detailBody,'Excluir pasta','Excluir pasta',()=>confirmFolderRemoval(path)).className='folder-danger';
}
function confirmFolderRemoval(path) {
  const parent=parentOf(path);
  showDetail('Excluir pasta?');
  element(detailBody,'p','Excluir “'+path+'”? As Trees e subpastas serão movidas para “'+(parent || 'Minhas Trees')+'”. Nenhuma Tree será apagada.','folder-path');
  button(detailBody,'Cancelar','Cancelar',()=>detail.close()).focus();
  submit('Excluir pasta',async()=>{
    const moved=await relocateFolder(path);
    for(const old of collapsedFolders) {
      if(old===path || old.startsWith(path+'/')) collapsedFolders.delete(old);
    }
    saveLayout();
    syncMoved(moved);
    await refresh();
    changeScope(parent?'dir:'+parent:'recent');
    message('Pasta excluída. Conteúdo preservado em '+(parent || 'Minhas Trees')+'.');
  });
  detailBody.querySelector('[type=submit]').className='folder-danger';
}
// Promote each child subtree intact, reserving unique names before moving records.
function relocateFolder(path,target='') {
  return transact('readwrite',(store,done,fail)=>{
    const req=store.get('folders');
    req.onsuccess=()=>{
      const list=req.result || [];
      if (!list.includes(path)) return fail(new Error('Esta pasta já foi excluída.'));
      let remaining,mapping;
      if(target){
        const parent=parentOf(target);
        if(under(target,path)||list.includes(target)||(parent&&!list.includes(parent)))
          return fail(new Error('Destino indisponível. Atualize a biblioteca.'));
        mapping=new Map(list.filter(f=>under(f,path)).map(f=>[f,target+f.slice(path.length)]));
        remaining=list.map(f=>mapping.get(f)||f).sort();
        if(new Set(remaining).size!==list.length)return fail(new Error('Já existe uma subpasta com esse nome.'));
      }else ({folders:remaining,mapping}=PalmCore.promoteFolders(list,path));
      store.put(remaining,'folders');
      const moved=[];
      const cursor=store.openCursor(IDBKeyRange.bound('tree:','tree:~'));
      cursor.onsuccess=()=>{
        const row=cursor.result;
        if (!row) return done(moved);
        const p=row.value;
        if (mapping.has(p.folder)) {
          p.folder=mapping.get(p.folder);
          p.revision++;
          row.update(p);
          PalmCore.writeSummary(store,p);
          if (p.id===activeProject?.id) moved.push(p);
        }
        row.continue();
      };
    };
  });
}
function download(name,content) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  a.download=name+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function historyPanel(p) {
  showDetail('Versões · '+p.name);
  button(detailBody,'＋ Guardar versão agora','Guardar versão agora',async()=>{
    const next=await patchProject(p,{history:remember(p,true)});
    historyPanel(next);
  });
  if (!p.history.length) element(detailBody,'small','Ainda não há versões anteriores.');
  for(const version of p.history) {
    const row=element(detailBody,'div',null,'version-row');
    if (!version || typeof version.data!=='string') {
      element(row,'span','Versão indisponível · dados ausentes');
      continue;
    }
    const when = new Date(version.captured || version.updated).toLocaleString('pt-BR');
    element(row,'span',(version.reason ? 'Antes de · '+version.reason+' · ' : '')+when);
    button(row,'↓','Baixar versão',()=>download(version.name,version.data));
    button(row,'Restaurar','Restaurar versão',async()=>{
      let restored;
      try { restored=checkedSnapshot(version); }
      catch {
        if (!row.querySelector('[role="alert"]')) {
          const warning=element(row,'small','Versão inválida. A Tree atual foi preservada. Use ↓ para baixar o original.');
          warning.setAttribute('role','alert');
        }
        return;
      }
      if (!await PalmUI.confirm('Restaurar esta versão? A atual ficará no histórico.')) return;
      detail.close();
      const history=remember(p,true);
      history[0].reason='Restauração';
      const next=await patchProject(p,{...restored,updated:Date.now(),history});
      await openProject(next);
    });
  }
}
async function actions(p) {
  p=await resolveProject(p);
  showDetail(p.name);
  if (p.unavailable) {
    element(detailBody,'p','Dados incompletos. Restaure uma cópia pelo menu Arquivos.');
    return;
  }
  element(detailBody,'small','Criada em '+dateText(p.created)+' · '+Math.ceil(new Blob([p.data]).size/1024)+' KB');
  const option=(text,action,key)=>{
    const b=button(detailBody,text,text,()=>{detail.close();return action()});
    b.classList.add('project-action');
    if(key==='trash')b.classList.add('is-danger');
    b.insertAdjacentHTML('afterbegin',PalmUI.icon(key));
  };
  if (p.trash) {
    option('Restaurar Tree',()=>patchProject(p,{trash:false}),'undo');
    option('Excluir definitivamente',()=>purge([p]),'trash');
  } else {
    option('Renomear, mover ou etiquetar',()=>projectForm(p),'pencil');
    option('Duplicar',()=>projectForm(p,true),'copy');
    option('Histórico de versões',()=>historyPanel(p),'history');
    option('Mover para a lixeira',()=>patchProject(p,{trash:true}),'trash');
  }
  option('Exportar JSON',()=>download(p.name,p.data),'download');
}
async function purge(items) {
  const purged=[];
  if (!items.length || !await PalmUI.confirm('Excluir definitivamente '+items.length+' Tree(s) e seus históricos?')) return;
  await transact('readwrite',store=>{
    for (const p of items) {
      const req=store.get(projectKey(p.id));
      req.onsuccess=()=>{
        if (req.result?.trash && req.result.revision===p.revision) {
          purged.push(p.id);
          store.delete(projectKey(p.id));
          store.delete(PalmCore.summaryKey(p.id));
          store.delete(PalmCore.assetKey(p.id));
        }
      };
    }
  });
  if(window.palmDesktop?.vault&&purged.length)nativeSync(purged);
  await refresh();
}
libEl('lib-empty').onclick=()=>runLibrary(()=>purge(projects.filter(p=>p.trash)));

function dropFolder(btn,path) {
  btn.ondragover=e=>{e.preventDefault();btn.classList.add('over');};
  btn.ondragleave=()=>btn.classList.remove('over');
  btn.ondrop=e=>{
    e.preventDefault();
    btn.classList.remove('over');
    const id=e.dataTransfer.getData('application/x-palm-tree');
    const p=projects.find(item=>item.id===id);
    if(p && !p.trash) runLibrary(()=>patchProject(p,{folder:path}));
  };
}
// The index belongs to this window only. Keep the compact document separately
// when the editor expands its image bank, so search never copies those pixels.
const compactSearchData=new WeakMap();
const searchIndex=new WeakMap();
function reuseLibraryIndex(rows){
  const old=new Map(projects.map(p=>[p.id,p]));
  for(const p of rows){
    const prev=old.get(p.id);
    if(!prev||prev.revision!==p.revision||prev.saveId!==p.saveId)continue;
    const entry=searchIndex.get(prev);
    if(entry)searchIndex.set(p,entry);
  }
}

// Pure function shared by the local worker and the time-sliced fallback.
function indexTreeContent(json){
  try{
    const data=JSON.parse(json),pages=data.pageBook?.pages||[];
    const text=pages.map(page=>page.name);
    for(const n of Object.values(data.nodes))text.push(n.title,n.text,n.frameName,n.sheet?.name);
    for(const wire of data.wires||[])text.push(wire.label);
    return {words:normalizeSearch(text.join(' ')),pages:pages.length};
  }catch{return {words:'',pages:0}}
}

const libraryIndexer=(()=>{
  const batches=[];
  let worker,disabled=false,timer,job;
  function stop(){
    clearTimeout(timer);
    job=null;
    batches.length=0;
    worker?.terminate();
    worker=null;
  }
  function fallback(){
    disabled=true;
    worker?.terminate();
    worker=null;
    if(job)job.cursor=0;
    batches.length=0;
    timer=setTimeout(pump,0);
  }
  function createWorker(){
    // Only fixed application code goes in the blob. Documents are messages.
    const source=[normalizeSearch.toString(),indexTreeContent.toString(),
      'onmessage=e=>postMessage(e.data.map(indexTreeContent))'].join('\n');
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    try{
      const thread=new Worker(url);
      thread.onmessage=({data})=>{
        if(worker!==thread)return;
        const batch=batches.shift();
        batch.forEach((p,i)=>searchIndex.set(p,data[i]));
        pump();
      };
      thread.onerror=thread.onmessageerror=e=>{
        if(worker!==thread)return;
        e.preventDefault();
        fallback();
      };
      return thread;
    }finally{URL.revokeObjectURL(url)}
  }
  function pump(){
    clearTimeout(timer);
    if(!library.open)return stop();
    if(!job)return;
    const {rows,done,progress}=job;
    // Two messages in flight keep the worker fed without copying the entire
    // library or queuing unbounded work behind a superseded query.
    const start=performance.now();
    while(job.cursor<rows.length&&batches.length<2){
      const next=[],documents=[];
      let length=0;
      while(job.cursor<rows.length){
        const p=rows[job.cursor++];
        if(searchIndex.has(p)||batches.some(batch=>batch.includes(p)))continue;
        const json=compactSearchData.get(p)??p.data;
        if(disabled){
          searchIndex.set(p,indexTreeContent(json));
          if(performance.now()-start>=4){
            progress?.();
            timer=setTimeout(pump,0);
            return;
          }
        }else{
          next.push(p);
          documents.push(json);
          length+=json?.length||0;
          if(next.length>=32||length>=1024*1024)break;
        }
      }
      if(next.length){
        batches.push(next);
        try{
          worker??=createWorker();
          worker.postMessage(documents);
        }catch{return fallback()}
      }
    }
    if(batches.length){
      progress?.();
      return;
    }
    job=null;
    timer=setTimeout(stop,5000);
    done?.();
  }
  function start(rows,done,progress){
    clearTimeout(timer);
    job={rows,done,progress,cursor:0};
    // Retain useful work in flight, but only the newest query may render.
    timer=setTimeout(pump,done?0:350);
  }
  return {start,stop};
})();
let subfolders=false;
async function quickLook(rows,i){
  const p=await resolveProject(rows[i]);
  showDetail(p.name);
  const view=element(detailBody,'div',null,'lib-look');
  const canvas=element(view,'canvas');
  try{drawMiniature(canvas,JSON.parse(p.data),2).catch(()=>canvas.replaceWith('Prévia indisponível'))}
  catch{canvas.replaceWith('Prévia indisponível')}
  element(view,'small',[p.folder||'Sem pasta',dateText(p.updated),Math.ceil(new Blob([p.data]).size/1024)+' KB'].join(' · '));
  const bar=element(view,'div',null,'look-bar');
  const step=d=>quickLook(rows,(i+d+rows.length)%rows.length).catch(err=>PalmUI.notice(err.message));
  if(rows.length>1){
    button(bar,'‹','Anterior',()=>step(-1));
    element(bar,'small',(i+1)+' / '+rows.length);
    button(bar,'›','Próxima',()=>step(1));
  }
  button(bar,p.trash?'Opções':'Abrir Tree','Acessar '+p.name,()=>{detail.close();return p.trash?actions(p):openProject(p)}).className='lib-primary';
  view.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  };
  view.tabIndex=-1;view.focus();
}
function drawLibrary() {
  const nav=libEl('lib-nav'), dirs=libEl('lib-folders');
  nav.replaceChildren();dirs.replaceChildren();
  const inFolder=!!folderHere();
  const trash=scope==='trash' && !inFolder;
  libEl('lib-close').disabled=!activeProject&&!projects.some(p=>p.id===pendingTree?.id&&!p.trash);
  libEl('lib-empty').hidden=!trash;
  const links=[
    ['recent','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','Minhas Trees'],
    ['star','M12 2l3 6.6 7 .9-5.2 5 .9 7L12 18l-5.7 3.5.9-7L2 9.5l7-.9z','Favoritos'],
    ['trash','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7','Lixeira']
  ];
  for (const [key,icon,label] of links) {
    const b=button(nav,label,label,()=>changeScope(key));
    b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>');
    b.classList.toggle('current',scope===key);
    if(key==='recent') dropFolder(b,'');
  }
  if(!folders.length){const hint=element(dirs,'p','Use + para criar uma pasta. Arraste suas Trees para organizá-las.','folder-hint');hint.insertAdjacentHTML('afterbegin',PalmUI.icon('folder'))}
  const counts=new Map();
  for(const p of projects)if(!p.trash)counts.set(p.folder,(counts.get(p.folder)||0)+1);
  const parents=new Set(folders.map(parentOf));
  const branches=new Map();
  for(const path of [...folders].sort()) {
    const parts=path.split('/');
    const container=branches.get(parentOf(path)) || dirs;
    const row=element(container,'div',null,'folder-row');
    row.style.paddingLeft=Math.min(6,parts.length-1)*12+'px';
    if(parents.has(path)) {
      const children=element(container,'div',null,'folder-children');
      branches.set(path,children);
      const toggle=button(row,'','',()=>{
        if(collapsedFolders.has(path)) collapsedFolders.delete(path);
        else collapsedFolders.add(path);
        syncBranch();
        saveLayout();
      });
      toggle.className='folder-toggle';
      toggle.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>';
      function syncBranch() {
        children.hidden=collapsedFolders.has(path);
        toggle.setAttribute('aria-expanded',String(!children.hidden));
        toggle.title=(children.hidden?'Expandir':'Recolher')+' subpastas de '+path;
        toggle.setAttribute('aria-label',toggle.title);
      }
      syncBranch();
    } else element(row,'span',null,'folder-spacer');
    const b=button(row,'',path,()=>changeScope('dir:'+path));
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>';
    b.append(parts.at(-1));
    element(row,'small',counts.get(path)||0,'lib-count');

    b.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();createFolder(parentOf(path),path)}};
    button(row,'•••','Opções da pasta '+path,()=>folderActions(path));
    b.className='folder-name';
    b.classList.toggle('current',path===folderHere());
    dropFolder(b,path);
  }
  const path=folderHere(),trail=libEl('lib-path');
  trail.hidden=!path;trail.replaceChildren();
  libEl('lib-filter').querySelector('[value=root]').disabled=!!path;
  if(path){
    button(trail,'Minhas Trees','Voltar à raiz',()=>changeScope('recent'));
    let parent='';
    for(const part of path.split('/')){
      const next=parent?parent+'/'+part:part;parent=next;
      element(trail,'span','›');
      if(next===path)break;
      button(trail,part,'Ir para '+next,()=>changeScope('dir:'+next));
    }
    button(trail,path.split('/').at(-1),'Editar pasta atual',()=>createFolder(parentOf(path),path)).insertAdjacentHTML('beforeend',PalmUI.icon('pencil'));
    const toggle=button(trail,'Subpastas','Incluir Trees das subpastas',()=>{subfolders=!subfolders;drawLibrary()});
    toggle.setAttribute('aria-pressed',String(subfolders));toggle.hidden=!parents.has(path);
  }
  drawLibraryResults();
}
function drawLibraryResults(){
  const query=normalizeSearch(libEl('lib-search').value.trim());
  const sort=libEl('lib-sort').value,filter=libEl('lib-filter').value;
  const path=folderHere(),trash=scope==='trash'&&!path;
  const candidates=projects.filter(p=>{
    if(!!p.trash!==trash||(scope==='star'&&!p.star)||(path&&p.folder!==path&&!(subfolders&&under(p.folder||'',path))))return false;
    if(filter==='root'&&p.folder||filter==='week'&&p.updated<Date.now()-604800000||filter==='tag'&&!p.tag||filter==='untag'&&p.tag)return false;
    return true;
  }).sort((a,b)=>{
    const name=()=>libraryNames.compare(a.name,b.name);
    switch(sort){
      case 'name':return name();
      case 'reverse':return -name();
      case 'old':return a.updated-b.updated;
      case 'size':return b.data.length-a.data.length;
      case 'created':return b.created-a.created;
      default:return b.updated-a.updated;
    }
  });
  const pagesOnly=filter==='pages';
  const missing=[];
  function matches(p){
    const entry=searchIndex.get(p);
    if(pagesOnly&&!entry?.pages)return false;
    if(!query)return true;
    const label=normalizeSearch([p.name,p.folder].join(' '));
    return label.includes(query)||!!entry?.words.includes(query);
  }
  const rows=candidates.filter(p=>{
    const match=matches(p);
    if(!match&&!searchIndex.has(p))missing.push(p);
    return match;
  });
  const title=path?path.split('/').at(-1):categories[scope];
  showLibraryCards(rows,title,trash,query||filter,missing.length>0);
  if(missing.length){
    let shown=rows.length,checked=0;
    libraryIndexer.start(missing,()=>{
      const results=candidates.filter(matches);
      // Keep existing cards focused when the final scan adds nothing.
      if(shown&&shown===results.length)updateLibraryCount(title,shown,false);
      else showLibraryCards(results,title,trash,true,false);
    },()=>{
      if(shown)return;
      while(checked<missing.length&&searchIndex.has(missing[checked])){
        if(matches(missing[checked++])){
          const first=candidates.filter(matches);
          shown=first.length;
          showLibraryCards(first,title,trash,true,true);
          break;
        }
      }
    });
  }else libraryIndexer.start(candidates);
}
function updateLibraryCount(title,count,pending){
  libEl('lib-items').setAttribute('aria-busy',String(pending));
  libEl('lib-title').textContent=title+' · '+(pending?'Buscando…':count);
}
function showLibraryCards(rows,title,trash,filtered,pending){
  const items=libEl('lib-items');
  resetPreviews();
  items.replaceChildren();
  updateLibraryCount(title,rows.length,pending);
  if(!rows.length&&!pending){
    element(items,'p',filtered?'Nenhuma Tree encontrada.':trash?'Lixeira vazia.':'Nenhuma Tree aqui ainda.');
    if(filtered)button(items,'Limpar filtros','Limpar filtros',()=>changeScope(scope));
  }
  let cursor=0;
  function appendCards(){
    cardFrame=0;
    const batch=document.createDocumentFragment();
    const end=Math.min(cursor+48,rows.length);
    while(cursor<end){
      const i=cursor++,p=rows[i];
      const card=element(batch,'article');
      card.draggable=!trash;
      card.ondragstart=e=>e.dataTransfer.setData('application/x-palm-tree',p.id);
      const open=()=>trash?actions(p):openProject(p,launcherMode);
      const preview=button(card,'','Abrir '+p.name,open);
      preview.className='lib-preview';
      const canvas=element(preview,'canvas');
      canvas.dataset.id=p.id;
      previewProjects.set(canvas,p);
      previewObserver.observe(canvas);
      const info=element(card,'div',null,'lib-info');
      const eye=button(info,'','Prévia de '+p.name,()=>quickLook(rows,i));
      eye.className='lib-eye';
      eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12-4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
      const title=button(info,p.name,p.name,open);
      title.className='lib-name';
      for(const trigger of [title,preview])trigger.onkeydown=e=>{
        if(e.key===' '){e.preventDefault();runLibrary(()=>quickLook(rows,i))}
      };
      if(p.tag) title.style.borderLeft='4px solid '+p.tag;
      element(info,'small',(p.folder?p.folder+' · ':'')+dateText(p.updated));
      if (!trash) {
        const fav=button(info,'',p.star?'Remover dos favoritos':'Favoritar',()=>patchProject(p,{star:!p.star}));
        fav.className='lib-star';fav.innerHTML=PalmUI.icon('star');
        fav.classList.toggle('on',p.star);
      }
      const more=button(info,'','Opções de '+p.name,()=>actions(p));more.className='lib-more';more.innerHTML=PalmUI.icon('more');
      if(p.id===(activeProject||pendingTree)?.id){card.classList.add('palm-current');element(preview,'span','Atual')}
    }
    items.append(batch);
    if(cursor<rows.length&&library.open)cardFrame=requestAnimationFrame(appendCards);
  }
  if(library.open)appendCards();
}
libEl('lib-search').oninput=libEl('lib-filter').onchange=drawLibraryResults;
library.addEventListener('keydown',e=>{
  if(e.key==='F2'&&folderHere()&&!e.defaultPrevented&&!e.target.matches('input,select')){
    e.preventDefault();createFolder(parentOf(folderHere()),folderHere());return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){
    e.preventDefault();libEl('lib-search').focus();libEl('lib-search').select();
  }
});
const fileMenu=libEl('lib-files');
library.addEventListener('click',e=>{
  if(!fileMenu.contains(e.target) || e.target.closest('button')) fileMenu.open=false;
});
library.addEventListener('keydown',e=>{
  if(e.key==='Escape' && fileMenu.open) {
    e.preventDefault();
    fileMenu.open=false;
    fileMenu.querySelector('summary').focus();
  }
});
library.addEventListener('close',()=>{ fileMenu.open=false; });

const divider=libEl('lib-divider');
const sideToggle=libEl('lib-side-toggle');
const sizeControl=libEl('lib-size');
const views=libEl('lib-views');
const sortControl=libEl('lib-sort');
const collapsedFolders=new Set();
const preferences={width:240,folded:false,view:'grid'};
try {
  const saved=JSON.parse(localStorage.getItem('palm-library-layout'));
  if(saved) {
    if(Number.isFinite(saved.width)) preferences.width=saved.width;
    if(Array.isArray(saved.collapsed)) for(const path of saved.collapsed) collapsedFolders.add(path);
    preferences.folded=!!saved.folded;
    preferences.view=['grid','list','compact','gallery'].includes(saved.view)?saved.view:saved.list?'list':'grid';
    if(Number.isFinite(saved.size)) sizeControl.value=saved.size;
    if([...sortControl.options].some(o=>o.value===saved.sort)) sortControl.value=saved.sort;
  }
} catch { /* Browser storage is optional for display settings. */ }

function saveLayout() {
  try {localStorage.setItem('palm-library-layout',JSON.stringify({...preferences,collapsed:[...collapsedFolders],size:+sizeControl.value,sort:sortControl.value}));} catch {}
}
function updateWidth() {
  const max=Math.max(200,Math.min(440,Math.floor(library.clientWidth*.4)));
  const width=Math.max(200,Math.min(max,preferences.width));
  library.style.setProperty('--side',width+'px');
  divider.setAttribute('aria-valuemin',200);
  divider.setAttribute('aria-valuemax',max);
  divider.setAttribute('aria-valuenow',width);
}
function applyLayout() {
  library.classList.toggle('folded',preferences.folded);
  sideToggle.setAttribute('aria-expanded',String(!preferences.folded));
  libEl('lib-items').classList.toggle('list',['list','compact'].includes(preferences.view));
  libEl('lib-items').classList.toggle('gallery',preferences.view==='gallery');
  libEl('lib-items').classList.toggle('compact',preferences.view==='compact');
  for(const btn of views.children)btn.setAttribute('aria-pressed',String(btn.dataset.view===preferences.view));
  updateDensity();
  updateWidth();
}
new ResizeObserver(updateWidth).observe(library);
sideToggle.onclick=()=>{
  preferences.folded=!preferences.folded;
  applyLayout();
  saveLayout();
};
views.onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const redraw=preferences.view==='gallery'||btn.dataset.view==='gallery';
  preferences.view=btn.dataset.view;
  if(redraw)drawLibrary();
  applyLayout();
  saveLayout();
};
function updateDensity(){
  const {value,min,max}=sizeControl;
  library.style.setProperty('--card',value+'px');
  sizeControl.style.setProperty('--fill',100*(value-min)/(max-min)+'%');
  sizeControl.setAttribute('aria-valuetext',value+' pixels');
}
sizeControl.oninput=updateDensity;
sizeControl.onchange=saveLayout;
sortControl.onchange=()=>{saveLayout();drawLibrary();};
function resizeFolders(width) {
  const max=+divider.getAttribute('aria-valuemax');
  preferences.width=Math.max(200,Math.min(max,Math.round(width)));
  updateWidth();
}
divider.onpointerdown=e=>{
  if(e.button!==0) return;
  divider.setPointerCapture(e.pointerId);
  divider.classList.add('dragging');
};
divider.onpointermove=e=>{
  if(divider.hasPointerCapture(e.pointerId)) resizeFolders(e.clientX-library.getBoundingClientRect().left);
};
divider.onlostpointercapture=()=>{divider.classList.remove('dragging');saveLayout();};
divider.ondblclick=()=>{resizeFolders(240);saveLayout();};
divider.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  resizeFolders(+divider.getAttribute('aria-valuenow')+(e.key==='ArrowRight'?10:-10));
  saveLayout();
};
applyLayout();
// Limit concurrent image decoding and yield between cards during scrolling.
const previewQueue=new Set();
const previewProjects=new WeakMap();
const previewTokens=new WeakMap();
let cardFrame=0;
let previewFrame=0,previewJobs=0;
function schedulePreviews(){
  if(!previewFrame&&previewJobs<2&&previewQueue.size&&library.open)
    previewFrame=requestAnimationFrame(paintNextPreview);
}
function paintNextPreview(){
  previewFrame=0;
  if(!library.open)return;
  for(const canvas of previewQueue){
    previewQueue.delete(canvas);

    if(!canvas.isConnected)continue;
    const project=previewProjects.get(canvas);
    if(!project?.data)continue;
    const token={};
    previewTokens.set(canvas,token);
    const keep=()=>library.open&&canvas.isConnected&&previewTokens.get(canvas)===token;
    previewJobs++;
    resolveProject(project).then(row=>keep()&&drawMiniature(canvas,JSON.parse(row.data),
      preferences.view==='gallery'?2:1,keep))
      .catch(()=>{if(keep())canvas.title='Prévia indisponível'})
      .finally(()=>{previewJobs--;schedulePreviews()});
    break;
  }
  schedulePreviews();
}
const previewObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(isIntersecting&&target.isConnected&&library.open)previewQueue.add(target);
    else {
      previewQueue.delete(target);
      if(previewTokens.delete(target))target.width=0;
    }
  }
  schedulePreviews();
},{root:libEl('lib-items'),rootMargin:'360px 0px'});
function resetPreviews(){
  cancelAnimationFrame(cardFrame);
  cardFrame=0;
  previewObserver.disconnect();
  cancelAnimationFrame(previewFrame);
  previewFrame=0;
  previewQueue.clear();
}
library.addEventListener('close',()=>{
  if(library.open)return;
  libraryIndexer.stop();
  resetPreviews();
  libEl('lib-items').removeAttribute('aria-busy');
  libEl('lib-items').replaceChildren();
});
async function drawMiniature(canvas,state,scale=1,keep=()=>true) {
  canvas.width=500*scale;canvas.height=270*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  const visible=new Set((state.layers || defaultLayers()).filter(l=>!l.hidden).map(l=>l.id));
  const cards=Object.values(state.nodes).filter(n=>visible.has(n.layer)).map(n=>({...n,
    w:(n.w || 140)*(n.factor || 1),h:(n.h || 56)*(n.factor || 1)}));
  const pictures=state.bgImages.filter(n=>visible.has(n.layer));
  const ink=state.pencilDrawings.filter(n=>visible.has(n.layer));
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  function bounds(a,b,c,d) {
    x=Math.min(x,a);y=Math.min(y,b);right=Math.max(right,c);bottom=Math.max(bottom,d);
  }
  const sheets=state.pageBook?.pages||[];
  for(const p of sheets)bounds(p.x,p.y,p.x+p.width,p.y+p.height);
  for(const n of [...cards,...pictures]) {
    const r=PalmCore.rotatedRect(n,n.angle);
    bounds(r.x,r.y,r.x+r.w,r.y+r.h);
  }
  for(const stroke of ink) {
    const b=strokeBBox(stroke);
    bounds(b.minX,b.minY,b.maxX,b.maxY);
  }
  const paths=state.wires.filter(w=>w.free && visible.has(w.layer));
  for(const w of paths){
    const pts=anchors(w);
    for(const [i,p] of pts.entries()){
      bounds(p.x,p.y,p.x,p.y);
      if(!w.route)for(const k of ['in','out']){
        if(k==='in'?!i:i===pts.length-1)continue;
        const c=tangent(w,pts,i,k);
        bounds(c.x,c.y,c.x,c.y);
      }
    }
  }
  if (!Number.isFinite(x)) return;
  const zoom=Math.min(2,432/(right-x),214/(bottom-y));
  ctx.translate(250-(right+x)*zoom/2,135-(bottom+y)*zoom/2);
  ctx.scale(zoom,zoom);
  ctx.save();
  for(const p of sheets){
    if(p.fill&&p.fill!=='transparent'){ctx.fillStyle=p.fill;ctx.fillRect(p.x,p.y,p.width,p.height)}
    ctx.lineWidth=1/zoom;ctx.strokeStyle=p.border||'#68d9a4';ctx.strokeRect(p.x,p.y,p.width,p.height);
  }
  ctx.restore();
  const byId=new Map([...cards,...pictures].map(n=>[n.id,n]));
  ctx.strokeStyle='#8798b0';
  ctx.lineWidth=2/zoom;
  for(const w of paths){
    ctx.save();ctx.strokeStyle=w.color||'#c8c8d8';ctx.lineWidth=Math.max(w.width||1.5,1/zoom);
    if(w.dashed)ctx.setLineDash([7,5]);
    // The miniature must never consult obstacles from another open Tree.
    ctx.stroke(new Path2D(vectorPath(isSmartRoute(w)?{...w,route:'orthogonal'}:w)));
    ctx.restore();
  }
  for(const w of state.wires) {
    const a=byId.get(w.from),b=byId.get(w.to);
    if(!a || !b) continue;
    ctx.beginPath();ctx.moveTo(a.x+a.w/2,a.y+a.h/2);ctx.lineTo(b.x+b.w/2,b.y+b.h/2);ctx.stroke();
  }
  // One decode per repeated source within this miniature, never a global cache.
  const decoded=new Map();
  for(const layer of visible) {
    for(const n of pictures.filter(n=>n.layer===layer)) {
      let img=decoded.get(n.src);
      if(!img){
        img=new Image();img.src=n.src;
        try{await img.decode()}catch{if(!keep())return;continue}
        if(!keep())return;
        if(decoded.size<8 && img.naturalWidth*img.naturalHeight<=1000000)decoded.set(n.src,img);
      }
      ctx.save();
      poseCanvas(ctx,n,n.x+n.w/2,n.y+n.h/2);
      try { clipCreativeImage(ctx,n,n.x,n.y,n.w,n.h);ctx.drawImage(img,n.x,n.y,n.w,n.h); } catch {}
      ctx.restore();
    }
    for(const n of cards.filter(n=>n.layer===layer)) {
      ctx.save();poseCanvas(ctx,n,n.x+n.w/2,n.y+n.h/2);
      if(Sheets.valid(n.sheet)){Sheets.paint(ctx,n.sheet,n.x,n.y,n.w,n.h);ctx.restore();continue}
      if(n.figure!=='text') {
        const path=new Path2D();
        const icon=iconKinds.has(n.figure),units=icon?24:100;
        if(n.figure) path.addPath(new Path2D(creativePath(n)),new DOMMatrix().translate(n.x,n.y).scale(n.w/units,n.h/units));
        else path.roundRect(n.x,n.y,n.w,n.h,5);
        if(icon){
          ctx.lineWidth=n.iconWeight||2;ctx.strokeStyle=n.color;ctx.stroke(path);
        }else{
          ctx.fillStyle=canvasFill(ctx,n,n.x,n.y,n.w,n.h);
          if(staged(n.figure)&&n.stageColors?.some(Boolean))paintBands(ctx,n,n.x,n.y,n.w,n.h);
          else {ctx.save();if(n.shapeLook==='glass')ctx.globalAlpha*=.53;ctx.fill(path);ctx.restore()}
          if(n.edgeWidth)ctx.lineWidth=n.edgeWidth;
          if(n.edgeDash)ctx.setLineDash(n.edgeDash.split(" ").map(Number));
          ctx.strokeStyle=n.border || '#677789';ctx.stroke(path);
        }
        if(n.figure==='card'){
          const img=new Image();
          if(n.photo){img.src=n.photo;try{await img.decode()}catch{}}
          ctx.save();ctx.translate(n.x,n.y);
          exportCreative(ctx,n,img,n.w,n.h);
          ctx.restore();
        }
        if (!n.figure) {
          const linked=n.portal || validLink(n.url) || ['title','text'].some(k=>runs(n,k).some(r=>validLink(r.style.url)));
          ctx.fillStyle=linked?getComputedStyle(document.documentElement).getPropertyValue('--link-blue'):n.bar || '#66c798';
          ctx.fillRect(n.x,n.y,n.w,3);
        }
      }
      shadowText(ctx,n,1);
      ctx.fillStyle=n.fontColor || '#dee5ec';
      ctx.font=(n.italic?'italic ':'')+'bold '+Math.min(n.h*.4,15*(n.factor||1))+'px sans-serif';
      ctx.textAlign='center';
      paintLetters(ctx,n,n.factor||1,(n.text || n.title || '').slice(0,42),n.x+n.w/2,n.y+n.h*(n.photo ? .72 : .5)+4,n.w*.9);
      ctx.restore();
    }
    for(const stroke of ink.filter(s=>s.layer===layer)) renderStroke(ctx,stroke,(x,y)=>({x,y}),1);
  }
}
libEl('lib-import').onclick=loadJSON;
libEl('lib-backup').onclick=()=>runLibrary(async()=>{
  await refresh();
  const missing=projects.filter(p=>p.unavailable);
  if (missing.length && !await PalmUI.confirm('Dados incompletos em '+missing.map(p=>p.name).join(', ')+'. Baixar backup somente das outras Trees?')) return;
  const complete=projects.filter(p=>!p.unavailable);
  download('Palm-Tree-'+new Date().toISOString().slice(0,10),JSON.stringify({format:'palm-library-1',folders,projects:complete}));
  message('Backup gerado com '+complete.length+' Tree(s), incluindo a lixeira.');
});
libEl('lib-restore').onclick=()=>libEl('lib-file').click();
function checkedSnapshot(item) {
  const state=validateTree(JSON.parse(item.data));
  const view=item.view,grid=item.grid;
  if(view!=null && (!Array.isArray(view) || view.length!==3 || !view.every(Number.isFinite) || view[2]<=0)) throw new Error('Zoom inválido');
  if(!grid || !['dots','lines','squares','none'].includes(grid.mode) || !Number.isFinite(grid.gridSize) ||
    grid.gridSize<10 || grid.gridSize>80 || typeof grid.snapEnabled!=='boolean') throw new Error('Grade inválida');
  return {data:JSON.stringify(state),name:cleanName(item.name),view,grid,updated:Number(item.updated)||Date.now()};
}
libEl('lib-file').onchange=e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file) return;
  runLibrary(async()=>{
    return restoreCopies(await file.text());
  });
};
async function restoreCopies(raw){
    let backup;
    try { backup=typeof raw==='string'?JSON.parse(raw):raw; }
    catch { throw new Error('Não foi possível ler o JSON do backup. Confira se o arquivo está completo.'); }
    if(backup?.format!=='palm-library-1' || !Array.isArray(backup.projects) || !Array.isArray(backup.folders) ||
      !backup.folders.every(path=>typeof path==='string')) throw new Error('Backup inválido. Para uma Tree individual, use Importar JSON.');
    const copies=backup.projects.map((row,index)=>{
      const label='Tree '+(index+1)+(typeof row?.name==='string'?' (“'+cleanName(row.name)+'”)':'');
      function checkEntry(entry,suffix='') {
        try { return checkedSnapshot(entry); }
        catch { throw new Error(label+suffix+' inválida no backup. Nenhuma cópia foi criada.'); }
      }
      const snap=checkEntry(row);
      if (row.history!=null && !Array.isArray(row.history)) throw new Error(label+' com histórico inválido. Nenhuma cópia foi criada.');
      return {...makeTree(snap.name),...snap,folder:backup.folders.includes(row.folder)?row.folder:'',
        created:Number(row.created)||Date.now(),star:!!row.star,trash:!!row.trash,tag:tags.includes(row.tag)?row.tag:'',
        history:(row.history??[]).slice(0,historyLimit).map((item,i)=>({
          ...checkEntry(item,' · versão '+(i+1)),
          captured:Number(item.captured)||undefined,
          reason:typeof item.reason==='string' ? item.reason.slice(0,64) : undefined
        }))};
    });
    PalmCore.reconnectCopies(backup.projects.map(p=>p.id),copies);
    if(!await PalmUI.confirm('Adicionar '+copies.length+' Tree(s) como cópias, mantendo os projetos atuais?')) return;
    await transact('readwrite',store=>{
      const req=store.get('folders');
      req.onsuccess=()=>store.put([...new Set([...(req.result||[]),...backup.folders])].sort(),'folders');
      for(const p of copies){
        store.add(p,projectKey(p.id));
        PalmCore.writeSummary(store,p);
      }
    });
    scope='recent';libEl('lib-filter').value='';libEl('lib-search').value='';
    await refresh();
    message('Backup restaurado. '+copies.length+' cópia(s) adicionada(s).');
}

// Portals use project IDs. Names and availability come from the local library.
const portalTrail = [];
const portalDialog = libEl('portals');
const portalSearch = libEl('portal-search');
const portalList = libEl('portal-list');
const portalBack = libEl('portal-back');
const portalTarget = id => projects.find(p=>p.id===id && !p.trash);
function syncBack() {
  libEl('trail-button').hidden = !portalTrail.length;
  portalBack.hidden = !portalTrail.length;
  portalBack.dataset.tip = 'Voltar · '+(portalTarget(portalTrail.at(-1))?.name || 'Tree anterior');
}
function labelPortal(chip,id) {
  const target = portalTarget(id);
  chip.classList.toggle('missing',!target);
  chip.textContent = target ? '↗  '+target.name : '⚠  Reconectar';
  chip.title = target ? 'Abrir '+[target.folder,target.name].filter(Boolean).join(' / ') : 'Destino indisponível · escolher outra Tree';
}
function mountPortal(el,n) {
  const chip = document.createElement('button');
  chip.className = 'portal-chip';
  chip.onmousedown = e=>e.stopPropagation();
  chip.onclick = e=>{
    e.stopPropagation();
    travel(n.portal,false,n);
  };
  labelPortal(chip,n.portal);
  el.querySelector('.node-body').before(chip);
}
function syncPortals() {
  syncBack();
  for (const chip of document.querySelectorAll('.node .portal-chip')) {
    const n = nodes[chip.closest('.node').id];
    if (n?.portal) labelPortal(chip,n.portal);
  }
}
function travel(id,back=false,card=null,index=portalTrail.length-1) {
  return runLibrary(async()=>{
    document.activeElement.blur();
    if (!portalDialog.open) portalDialog.showModal();
    let repair=false;
    portalDialog.inert=true;
    try {
      if (!await writeDraft(true)) throw new Error(draftIndicator.title);
      const target = await readKey(projectKey(id));
      if (!target || target.trash || target.id===activeProject.id) {
        if (back) portalTrail.splice(index,1);
        await readSummaries();
        syncPortals();
        portalDialog.close();
        if (card) { repair=true; return; }
        throw new Error('Destino indisponível. Confira a lixeira da biblioteca.');
      }
      const trail = back ? portalTrail.slice(0,index) : [...portalTrail,activeProject.id].slice(-50);
      await readSummaries();
      await openProject(target);
      portalTrail.push(...trail);
      syncBack();
    } finally {
      portalDialog.inert=false;
      portalDialog.close();
      if (repair) showDestinations(card);
    }
  });
}
function showDestinations(card,point) {
  const inbound = PalmCore.incomingTrees(projects,activeProject.id);
  const available = projects.filter(p=>!p.trash && p.id!==activeProject.id)
    .sort((a,b)=>b.updated-a.updated);
  libEl('portal-title').textContent = card?.portal ? 'Editar Link' : 'Links entre Trees';
  portalSearch.value='';
  function link(target) {
    saveUndo();
    if (!card) {
      const id = createNode(point.x-92,point.y-38,null,'',undefined,undefined,'#9684eb',false,true);
      card=nodes[id];
      card.w=184;
      clearSelection();
      selectNode(id);
    }
    if (target) card.portal=target.id;
    else delete card.portal;
    renderNode(card.id);
    renderWires();
    scheduleDraft();
    portalDialog.close();
    libEl('portal-open').focus({preventScroll:true});
  }
  function row(label,action,cls='') {
    const btn=element(portalList,'button',label,cls);
    btn.title=label;
    btn.onclick=action;
  }
  function draw() {
    portalList.replaceChildren();
    const name=portalSearch.value.trim();
    const matches=p=>(p.name+' '+p.folder).toLowerCase().includes(name.toLowerCase());
    const label=p=>p.name+(p.folder?'   ·   '+p.folder:'');
    if (card?.portal) {
      row('×  Desvincular · '+(portalTarget(card.portal)?.name || 'Destino indisponível'),()=>link(null),'unlink');
    }
    const sources=inbound.filter(matches);
    if (sources.length) {
      element(portalList,'small','Apontam para esta Tree');
      for (const p of sources) row('←  '+label(p),()=>travel(p.id),'incoming');
    }
    element(portalList,'small',card?.portal?'Trocar destino':'Criar Link para');
    row(name?'＋  Criar “'+name+'” e vincular':'＋  Nova Tree',()=>{
      if (!name) {
        portalSearch.placeholder='Digite o nome da nova Tree';
        portalSearch.focus();
        return;
      }
      runLibrary(async()=>{
        const p=makeTree(name,initialTree,activeProject.folder);
        portalDialog.inert=true;
        try {
          await commitProject(p,0);
          projects.push(p);
          link(p);
        } finally { portalDialog.inert=false; }
      });
    },'create');
    for (const p of available.filter(matches)) {
      row((p.id===card?.portal?'✓  ':'↗  ')+label(p),()=>link(p),'destination');
    }
  }
  portalSearch.oninput=draw;
  portalSearch.placeholder='Buscar ou nomear uma nova Tree';
  draw();
  portalDialog.showModal();
  portalSearch.focus();
}
function choosePortal(card,point) {
  hideCtxMenu();
  if (!activeProject) return PalmUI.notice('Abra uma Tree da biblioteca para usar links.');
  runLibrary(async()=>{
    document.activeElement.blur();
    await readProjects();
    syncPortals();
    showDestinations(card,point);
  });
}
portalDialog.onkeydown=portalDialog.onpaste=e=>e.stopPropagation();
portalDialog.oncancel=e=>{ if (busy) e.preventDefault(); };
libEl('portal-close').onclick=()=>portalDialog.close();
portalBack.onclick=()=>travel(portalTrail.at(-1),true);
libEl('portal-open').onclick=()=>choosePortal(null,screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2));
libEl('ctx-portal').onclick=e=>{
  const r=canvasWrap.getBoundingClientRect();
  choosePortal(nodes[e.currentTarget.dataset.node],screenToWorld(ctxMenuPos.x-r.left,ctxMenuPos.y-r.top));
};
libEl('current-history').onclick=async()=>{
  if (!draftDB) return PalmUI.notice('Histórico indisponível. Salve uma cópia JSON.');
  await libEl('library-open').onclick();
  if (library.open && !busy && activeProject) historyPanel(activeProject);
};

const trailMenu=libEl('tree-trail');
function drawTrail() {
  trailMenu.replaceChildren();
  portalTrail.forEach((id,index)=>{
    const target=portalTarget(id);
    const row=element(trailMenu,'button',(index+1)+' · '+(target?.name || 'Indisponível'));
    row.disabled=!target;
    row.onclick=()=>{
      if (id!==activeProject.id) return travel(id,true,null,index);
      portalTrail.length=index;
      syncBack();
    };
  });
  element(trailMenu,'strong','Agora · '+treeName);
}
for (const id of ['more-button','trail-button']) {
  const anchor=libEl(id);
  const menu=anchor.popoverTargetElement;
  menu.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open') return;
    if(menu===trailMenu) drawTrail();
    const r=anchor.getBoundingClientRect();
    menu.style.left=Math.max(4,Math.min(r.left,innerWidth-248))+'px';
    menu.style.top=r.bottom+6+'px';
  });
  menu.addEventListener('click',e=>{
    if(e.target.closest('button') && menu.matches(':popover-open')) menu.hidePopover();
  },true);
}

const libraryStarted=startLibrary();
if(window.palmDesktop?.vault)startNativeLibrary();
