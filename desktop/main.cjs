const {app,BrowserWindow,protocol,session,dialog,ipcMain,shell,net}=require('electron')
const path=require('node:path')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {randomUUID}=require('node:crypto')
const home='palm://app/index.html'
protocol.registerSchemesAsPrivileged([{scheme:'palm',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
app.setAppUserModelId('org.palmtree.desktop')
let worker
let win,pending,closing=false,loaded=false
const updates=require('./updates.cjs')
let windows=null,staged=null,applyOnClose=false,restart=false,boot=null
let checking=false,available=null,installFile=null,installing=false
async function runUpdate(event,action){
  if(editors.size>1)return {status:"windows"}
  if(installing||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||
      event.senderFrame.url!==home||checking||pending)return {status:'busy'}
  checking=true
  let dir
  try{
    if(windows&&staged){
      if(action==='restart'){
        restart=true
        win.close()
        return {status:'saving'}
      }
      if(action==='later')applyOnClose=true
      return {...staged,status:applyOnClose?'later':'staged'}
    }
    if(action==='check'){
      available=null
      available=await updates.check(app.getVersion(),process.platform)
      return available?{status:'ready',tag:available.tag,bytes:available.asset.size,background:!!windows}:{status:'current'}
    }
    if(action!=='install'||!available)return {status:'retry'}
    const release=available
    if(windows){
      const info=await windows.stage(release)
      staged=info
      return info
    }
    dir=await fs.mkdtemp(path.join(app.getPath('temp'),'palm-update-'))
    const file=await updates.download(release.asset,dir,n=>{
      if(!win.isDestroyed())win.webContents.send('update-percent',n)
    })
    if(win.isDestroyed()||pending)return {status:'retry'}
    const result=await dialog.showMessageBox(win,{type:'question',buttons:['Cancelar','Fechar e instalar'],
      defaultId:0,cancelId:0,message:'Instalar Palm Tree '+release.tag+'?',
      detail:'SHA-256 conferido com o GitHub. O instalador não tem assinatura digital. O Palm Tree será fechado após salvar. Conclua a instalação na janela do sistema.'})
    if(result.response!==1||pending||editors.size>1)return {status:'cancelled'}
    installFile=file
    dir=null
    win.close()
    return {status:'saving'}
  }catch(error){
    return {status:['integrity','access'].includes(error.message)?error.message:'network'}
  }finally{
    checking=false
    if(dir)await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})
  }
}
async function install(ok,file){
  installing=true
  let error='Não foi possível confirmar o salvamento. Volte ao editor e tente novamente.'
  if(ok){
    try{error=await shell.openPath(file)}catch{error='O sistema não conseguiu abrir o instalador.'}
    if(!error){closing=true;win.destroy();return}
  }
  installing=false
  installFile=null
  await fs.rm(path.dirname(file),{recursive:true,force:true}).catch(()=>{})
  if(!win.isDestroyed()){
    unlock(win)
    win.webContents.send('update-failed')
    dialog.showErrorBox('Atualização interrompida',error)
  }
}

const queue=[]
function receive(args){
  const file=args.find(arg=>path.isAbsolute(arg)&&/\.palmtree$/i.test(arg))
  if(file)queue.push(file)
  if(loaded)deliver()
}
async function deliver(){
  const file=queue.shift()
  if(!file)return
  try{
    const info=await fs.stat(file)
    if(!info.isFile()||info.size>128*1024*1024)throw Error()
    win.webContents.send('tree',path.basename(file),await fs.readFile(file,'utf8'))
  }catch{dialog.showErrorBox('Palm Tree','Não foi possível ler o arquivo. Verifique o acesso e o limite de 128 MB.')}
}
function unlock(target){
  if(!target.isDestroyed())target.webContents.send('resume-editing')
}
async function finish(ok,tree){
  if(!pending)return
  clearTimeout(pending.timer)
  pending=null
  if(windows&&staged&&(restart||applyOnClose)){
    installing=true
    try{
      if(!ok)throw Error('save')
      // The renderer has flushed the vault and locked editing. Allow only
      // the updater's confirmed quit to bypass the ordinary unload prompt.
      await windows.commit(restart,tree)
      closing=true
      if(!win.isDestroyed())win.destroy()
      return
    }catch(error){
      closing=installing=restart=applyOnClose=false
      if(error.message==='integrity'||error.code==='ENOENT')staged=null
      unlock(win)
      win.webContents.send('update-failed',staged)
      dialog.showErrorBox('Atualização interrompida',!ok
        ?'Não foi possível confirmar o salvamento. Confira a Tree e tente reiniciar novamente.'
        :staged?'Não foi possível iniciar a instalação. O download foi mantido. Tente reiniciar novamente.'
        :'Instalador ausente ou inválido. Verifique as atualizações novamente.')
      return
    }
  }
  if(ok&&worker)await worker.terminate()
  if(installFile)return install(ok,installFile)
  if(!ok&&dialog.showMessageBoxSync(win,{type:'warning',message:'Não foi possível confirmar o salvamento.',detail:'Volte ao editor para exportar uma cópia. Se sair agora, alterações podem ser perdidas.',buttons:['Voltar','Sair sem salvar'],defaultId:0,cancelId:0})!==1)return unlock(win)
  closing=true
  win.destroy()
}
function close(event){
  if(closing)return
  event.preventDefault()
  if(pending||installing)return
  pending={id:randomUUID(),timer:setTimeout(()=>finish(false),30000)}
  if(win.webContents.isCrashed())return finish(false)
  win.webContents.send('flush',pending.id)
}
const editors=new Map()
function trusted(e){
  const owner=editors.get(e.sender)
  return owner&&e.senderFrame===e.sender.mainFrame&&e.senderFrame.url===home?owner:null
}
function createEditor(tree=null,primary=false){
  const target=new BrowserWindow({width:1260,height:840,minWidth:720,minHeight:520,show:false,
    backgroundColor:'#171820',autoHideMenuBar:true,icon:path.join(__dirname,'palm.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}})
  const contents=target.webContents
  const state={target,tree,initial:tree,primary}
  editors.set(contents,state)
  target.removeMenu()
  contents.on('will-navigate',e=>e.preventDefault())
  contents.setWindowOpenHandler(({url})=>{
    if(/^https?:\/\//i.test(url)){
      dialog.showMessageBox(target,{message:'Abrir no navegador externo?',detail:url,buttons:['Cancelar','Abrir'],cancelId:0}).then(({response})=>{
        if(response===1)shell.openExternal(url)
      })
    }
    return {action:'deny'}
  })
  target.on('close',event=>{
    if(editors.size===1){close(event);return}
    event.preventDefault()
    if(state.request||pending||installing)return
    state.request=randomUUID()
    state.timer=setTimeout(()=>closeEditor(state,false),30000)
    if(contents.isCrashed())return closeEditor(state,false)
    contents.send('flush',state.request)
  })
  target.on('closed',()=>{
    clearTimeout(state.timer)
    editors.delete(contents)
    if(win===target&&editors.size)win=editors.values().next().value.target
  })
  target.once('ready-to-show',()=>target.show())
  return target
}
function closeEditor(state,ok,tree){
  clearTimeout(state.timer)
  state.request=null
  if(editors.size===1){
    pending={id:randomUUID()}
    return finish(ok,tree)
  }
  if(!ok&&dialog.showMessageBoxSync(state.target,{type:'warning',message:'Não foi possível salvar esta janela.',buttons:['Voltar','Sair sem salvar'],cancelId:0})!==1)return unlock(state.target)
  state.target.destroy()
}
ipcMain.handle('workspace',async(e,action,id)=>{
  const state=trusted(e)
  if(!state)return false
  if(id!=null&&(typeof id!=='string'||id.length>256))return false
  if(action==='release'){
    if(state.reserved===id)state.reserved=null
    return true
  }
  if(pending||installing||closing||installFile)return false
  if(action==='paste'){
    if(!e.sender.isFocused())return false
    e.sender.paste()
    return true
  }
  if(action==='claim'||action==='reserve'){
    const owner=id&&[...editors.values()].find(other=>other!==state&&(other.tree===id||other.reserved===id))
    if(owner){
      if(owner.target.isMinimized())owner.target.restore()
      owner.target.focus()
      return false
    }
    if(action==='reserve')state.reserved=id
    else state.tree=id
    return true
  }
  if(action==='new'||action==='detach'){
    if(action==='detach'&&(!id||id!==state.tree))return false
    const child=createEditor(action==='detach'?id:null)
    if(action==='detach')state.tree=null
    try{await child.loadURL(home);return true}
    catch{if(!child.isDestroyed())child.destroy();if(action==='detach')state.tree=id;return false}
  }
  return false
})

async function launch(){
  if(process.platform==='win32'){
    windows=require('./windows-update.cjs').windowsUpdate({
      events:require('electron').autoUpdater,updater:require('electron-updater').autoUpdater,profile:app.getPath('userData'),
      local:process.env.LOCALAPPDATA,version:app.getVersion(),
      progress:n=>{if(win&&!win.isDestroyed())win.webContents.send('update-percent',n)}
    })
    boot=await windows.startup().catch(()=>null)
    if(boot?.attempted&&boot.rollback){
      const choice=dialog.showMessageBoxSync({type:'warning',buttons:['Tentar abrir','Restaurar versão anterior'],
        message:'A última inicialização não terminou. Deseja restaurar o Palm Tree anterior?'})
      if(choice===1){
        try{
          const file=await windows.rollback(boot,updates.previousDigest)
          if(!await shell.openPath(file)){app.quit();return}
        }catch{}
        dialog.showErrorBox('Recuperação indisponível','A versão anterior não pôde ser verificada. Tente novamente com acesso ao GitHub.')
      }
    }
  }
  const root=path.join(__dirname,'web')
  protocol.handle('palm',request=>{
    const url=new URL(request.url)
    if(url.host!=='app'||!/^\/(?:[\w.-]+\.(?:js|html|css|webp)|tropical\.svg|fonts\/[\w.-]+\.woff2)$/.test(url.pathname))
      return new Response(null,{status:404})
    return net.fetch(pathToFileURL(path.join(root,url.pathname)).href)
  })
  const ses=session.defaultSession
  const allowFullscreen=(contents,permission)=>permission==='fullscreen' &&
    editors.has(contents) && contents?.getURL()===home
  ses.setPermissionCheckHandler(allowFullscreen)
  ses.setPermissionRequestHandler((contents,permission,done)=>done(allowFullscreen(contents,permission)))
  ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,done)=>done({cancel:true}))
  win=createEditor(null,!queue.length)
  // Only a trusted top-level editor may request operations in the private vault.
  const {Worker}=require('node:worker_threads')
  const vaultDir=path.join(app.getPath('userData'),'Trees')
  let serial=0
  const jobs=new Map()
  ipcMain.handle('vault',async(e,request)=>{
    if(!trusted(e))throw Error('Editor inválido')
    if(request.action==='folder')return shell.openPath(vaultDir)
    if(!worker){
      worker=new Worker(path.join(__dirname.replace(/app\.asar$/,'app.asar.unpacked'),'vault.cjs'),{workerData:vaultDir})
      worker.on('message',({id,error,result})=>{
        const job=jobs.get(id)
        jobs.delete(id)
        if(error)job.reject(Error(error))
        else job.resolve(result)
      })
      worker.on('error',error=>console.error(error))
      worker.on('exit',()=>{
        for(const job of jobs.values())job.reject(Error('Armazenamento indisponível'))
        jobs.clear()
        worker=null
      })
      worker.unref()
    }
    return new Promise((resolve,reject)=>{
      const id=++serial
      jobs.set(id,{resolve,reject})
      worker.postMessage({id,request})
    })
  })
  ipcMain.handle('library-ready',async e=>{
    const stateWindow=trusted(e)
    if(!stateWindow)return null
    if(stateWindow.initial){
      const tree=stateWindow.initial
      stateWindow.initial=null
      return {tree}
    }
    if(!stateWindow.primary&&e.sender!==win.webContents)return null
    const restore=stateWindow.primary&&!queue.length
    stateWindow.primary=false
    if(!boot)return {restore}
    const state=boot
    boot=null
    await windows.healthy().catch(()=>{})
    return {restore,tree:restore?state.tree:null,interrupted:!!state.interrupted}
  })
  ipcMain.on('saved',(e,id,ok,tree)=>{
    const state=trusted(e)
    if(!state)return
    if(state.request&&state.request===id)return closeEditor(state,ok===true,typeof tree==='string'?tree:null)
    if(e.sender===win.webContents&&pending?.id===id)finish(ok===true,typeof tree==='string'?tree:null)
  })
  ipcMain.handle('desktop-update',runUpdate)
  await win.loadURL(home)
  loaded=true
  deliver()
}
if(!app.requestSingleInstanceLock())app.quit()
else{
  receive(process.argv.slice(1))
  app.on('second-instance',(_,args)=>{
    if(win?.isMinimized())win.restore()
    win?.focus()
    receive(args)
  })
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(launch).catch(error=>{dialog.showErrorBox('Palm Tree',error.message);app.quit()})
}
