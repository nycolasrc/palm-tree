// IndexedDB remains compatible with the web editor. Mirror committed revisions only.
let nativeQueue=Promise.resolve(),nativeFailed=false
const vault=request=>window.palmDesktop.vault(request)
function enqueueNative(task){
  nativeQueue=nativeQueue.then(task).catch(error=>{
    nativeFailed=true
    console.warn('Cópia local pendente',error)
    message('Falha na cópia em disco. Baixe um backup em Arquivos.')
    draftStatus('Cópia em disco pendente','error')
  })
}
function nativeSave({record,assets,reuse}){
  enqueueNative(async()=>{
    const row=record
    if(reuse){
      try{await vault({action:'save',row});return}catch{}
    }
    await vault({action:'save',row,assets})
  })
}
// Merge requests still waiting behind another disk operation. Once a scan
// starts, later edits must schedule a fresh scan.
let queuedScan=null
function nativeSync(removed=[]){
  if(queuedScan){
    for(const id of removed)queuedScan.add(id)
    return
  }
  queuedScan=new Set(removed)
  enqueueNative(async()=>{
    const purged=[...queuedScan]
    queuedScan=null
    const index=new Map((await vault({action:'index'})).map(v=>[v.id,v]))
    const summaries=await transact('readonly',(store,done)=>{
      const req=store.getAll(IDBKeyRange.bound('summary:','summary:~'))
      req.onsuccess=()=>done(req.result)
    })
    const keys=await transact('readonly',(store,done)=>{
      const req=store.getAllKeys(IDBKeyRange.bound('tree:','tree:~'))
      req.onsuccess=()=>done(req.result)
    })
    const ids=keys.map(key=>key.slice(5))
    const rows=new Map(summaries.map(p=>[p.id,p]))
    for(const id of ids){
      const old=index.get(id),summary=rows.get(id)
      if(old&&summary&&summary.revision===old.revision&&summary.updated===old.stamp)continue
      const item=await transact('readonly',(store,done)=>{
        const req=store.get(projectKey(id))
        req.onsuccess=()=>{
          const row=req.result
          if(!row)return done(null)
          if(!row.assetCount)return done({row})
          const images=store.get(PalmCore.assetKey(id))
          images.onsuccess=()=>done({row,assets:images.result})
        }
      })
      if(item)await vault({action:'save',...item})
    }
    await vault({action:'sync',ids,purged,folders:await readKey('folders')||[]})
    nativeFailed=false
  })
}
async function nativeFlush(){
  if(!window.palmDesktop?.vault)return true
  let pending
  do{pending=nativeQueue;await pending}while(nativeQueue!==pending)
  if(nativeFailed){nativeSync();await nativeQueue}
  return !nativeFailed
}
function startNativeLibrary(){
  libraryStarted.then(()=>{if(ready)nativeSync()})
  const menu=libEl('lib-files')
  const recover=button(menu.querySelector('div'),'Backups locais','Backups locais',async()=>{
    menu.open=false
    await nativeQueue
    showDetail('Backups locais')
    const source=element(detailBody,'select')
    source.setAttribute('aria-label','Origem da recuperação')
    source.add(new Option('Versões recentes',''))
    for(const name of await vault({action:'backups'}))source.add(new Option('Backup de '+name.slice(7,17),name))
    const item=element(detailBody,'select')
    item.setAttribute('aria-label','Tree e versão')
    const hint=element(detailBody,'small')
    const restore=button(detailBody,'Restaurar como cópia','Restaurar como cópia',async()=>{
      const selected=entries[+item.value]
      const copies=[]
      for(const seq of selected){
        const {record,assets}=await vault({action:'read',source:origin,seq})
        copies.push(record.assetCount?PalmCore.unpackProject(record,assets):record)
      }
      detail.close()
      await restoreCopies({format:'palm-library-1',projects:copies,folders:dirs})
    })
    restore.className='lib-primary'
    button(detailBody,'Abrir pasta','Abrir pasta de backups',async()=>{await vault({action:'folder'})})
    let entries,dirs,origin
    async function list(){
      restore.disabled=source.disabled=true
      item.replaceChildren()
      try{
        origin=source.value
        const {versions,folders,live}=await vault({action:'list',source:origin})
        dirs=folders
        const active=new Set(live)
        const latest=versions.filter(v=>active.delete(v.id))
        entries=[]
        if(latest.length){
          item.add(new Option('Biblioteca inteira · '+latest.length,'0'))
          entries.push(latest.map(v=>v.seq))
        }
        for(const v of versions){
          item.add(new Option(v.name+' · '+dateText(v.saved),String(entries.length)))
          entries.push([v.seq])
        }
        hint.textContent=entries.length?'As Trees atuais serão preservadas.':'Nenhuma cópia disponível.'
        restore.disabled=!entries.length
      }catch{hint.textContent='Falha de leitura. Escolha outra origem.'}
      finally{source.disabled=false}
    }
    source.onchange=list
    await list()
  })
  recover.id='vault-open'
}
