const {app,BrowserWindow,protocol,session,dialog,ipcMain,shell,net}=require('electron')
const path=require('node:path')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {randomUUID}=require('node:crypto')
const home='palm://app/index.html'
protocol.registerSchemesAsPrivileged([{scheme:'palm',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
app.setAppUserModelId('org.palmtree.desktop')
let win,pending,closing=false,loaded=false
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
  if(!ok&&dialog.showMessageBoxSync(win,{type:'warning',message:'Não foi possível confirmar o salvamento.',detail:'Volte ao editor para exportar uma cópia. Se sair agora, alterações podem ser perdidas.',buttons:['Voltar','Sair sem salvar'],defaultId:0,cancelId:0})!==1)return
  closing=true
  win.destroy()
}
function close(event){
  if(closing)return
  event.preventDefault()
  if(pending)return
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
