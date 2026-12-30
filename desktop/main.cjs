const {app,BrowserWindow,protocol,session,dialog,ipcMain,shell,net}=require('electron')
const path=require('node:path')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {randomUUID}=require('node:crypto')
const home='palm://app/index.html'
protocol.registerSchemesAsPrivileged([{scheme:'palm',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
app.setAppUserModelId('org.palmtree.desktop')
let win,pending,closing=false,loaded=false
const updates=require('./updates.cjs')
let token='',checking=false,available=null,installFile=null,installing=false
function requestAccess(){
  return new Promise(resolve=>{
    const prompt=new BrowserWindow({parent:win,modal:true,width:490,height:370,resizable:false,
      backgroundColor:'#21212c',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
        partition:'access-'+randomUUID(),preload:path.join(__dirname,'access.cjs')}})
    prompt.removeMenu()
    prompt.webContents.on('will-navigate',event=>event.preventDefault())
    prompt.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    prompt.webContents.ipc.on('access-help',()=>shell.openExternal('https://github.com/settings/personal-access-tokens/new'))
    prompt.webContents.ipc.on('access-result',(_,value)=>{
      if(typeof value!=='string'||!/^github_pat_[A-Za-z0-9_]+$/.test(value))return
      resolve(value)
      prompt.close()
    })
    prompt.on('closed',()=>resolve(''))
    prompt.loadFile(path.join(__dirname,'access.html')).catch(()=>prompt.destroy())
  })
}
async function runUpdate(event,action){
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||
      event.senderFrame.url!==home||checking||pending)return {status:'busy'}
  checking=true
  let dir
  try{
    if(action==='check'){
      available=null
      try{available=await updates.check(app.getVersion(),process.platform,token)}
      catch(error){
        if(error.message!=='access')throw error
        token=await requestAccess()
        if(!token)return {status:'cancelled'}
        available=await updates.check(app.getVersion(),process.platform,token)
      }
      return available?{status:'ready',tag:available.tag,bytes:available.asset.size}:{status:'current'}
    }
    if(action!=='install'||!available)return {status:'retry'}
    const release=available
    dir=await fs.mkdtemp(path.join(app.getPath('temp'),'palm-update-'))
    const file=await updates.download(release.asset,token,dir,n=>{
      if(!win.isDestroyed())win.webContents.send('update-percent',n)
    })
    if(win.isDestroyed()||pending)return {status:'retry'}
    const result=await dialog.showMessageBox(win,{type:'question',buttons:['Cancelar','Fechar e instalar'],
      defaultId:0,cancelId:0,message:'Instalar Palm Tree '+release.tag+'?',
      detail:'SHA-256 conferido com o GitHub. O instalador não tem assinatura digital. O Palm Tree será fechado após salvar. Conclua a instalação na janela do sistema.'})
    if(result.response!==1||pending)return {status:'cancelled'}
    installFile=file
    dir=null
    win.close()
    return {status:'saving'}
  }catch(error){
    if(error.message==='access')token=''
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
function finish(ok){
  if(!pending)return
  clearTimeout(pending.timer)
  pending=null
  if(installFile)return install(ok,installFile)
  if(!ok&&dialog.showMessageBoxSync(win,{type:'warning',message:'Não foi possível confirmar o salvamento.',detail:'Volte ao editor para exportar uma cópia. Se sair agora, alterações podem ser perdidas.',buttons:['Voltar','Sair sem salvar'],defaultId:0,cancelId:0})!==1)return
  closing=true
  win.destroy()
}
function close(event){
  if(closing)return
  event.preventDefault()
  if(pending||installing)return
  pending={id:randomUUID(),timer:setTimeout(()=>finish(false),10000)}
  if(win.webContents.isCrashed())return finish(false)
  win.webContents.send('flush',pending.id)
}
async function launch(){
  const root=path.join(__dirname,'web')
  protocol.handle('palm',request=>{
    const url=new URL(request.url)
    if(url.host!=='app'||!/^\/(?:[\w.-]+\.(?:js|html|css)|fonts\/[\w.-]+\.woff2)$/.test(url.pathname))
      return new Response(null,{status:404})
    return net.fetch(pathToFileURL(path.join(root,url.pathname)).href)
  })
  const ses=session.defaultSession
  ses.setPermissionCheckHandler(()=>false)
  ses.setPermissionRequestHandler((_,__,done)=>done(false))
  ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,done)=>done({cancel:true}))
  win=new BrowserWindow({width:1260,height:840,minWidth:720,minHeight:520,show:false,
    backgroundColor:'#171820',autoHideMenuBar:true,icon:path.join(__dirname,'palm.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}})
  win.removeMenu()
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.setWindowOpenHandler(({url})=>{
    if(/^https?:\/\//i.test(url)){
      dialog.showMessageBox(win,{message:'Abrir no navegador externo?',detail:url,buttons:['Cancelar','Abrir'],cancelId:0}).then(({response})=>{
        if(response===1)shell.openExternal(url)
      })
    }
    return {action:'deny'}
  })
  ipcMain.on('saved',(e,id,ok)=>{
    if(e.sender===win.webContents&&pending?.id===id)finish(ok===true)
  })
  ipcMain.handle('desktop-update',runUpdate)
  win.on('close',close)
  win.once('ready-to-show',()=>win.show())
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
