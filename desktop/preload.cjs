const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('palmDesktop',{
  workspace:(action,id)=>ipcRenderer.invoke("workspace",action,id),
  vault:request=>ipcRenderer.invoke("vault",request),
  libraryReady:()=>ipcRenderer.invoke('library-ready'),
  update:action=>ipcRenderer.invoke('desktop-update',action),
  onProgress:handler=>{ipcRenderer.on('update-percent',(_,n)=>handler(n))},
  onFailed:handler=>{ipcRenderer.on('update-failed',()=>handler())},
  onFile:handler=>ipcRenderer.on('tree',(_,name,text)=>handler(name,text)),
  onSave:(handler,currentTree)=>ipcRenderer.on('flush',async(_,id)=>{
    let ok=false
    try{ok=await handler()}catch(e){console.error(e.message)}finally{ipcRenderer.send('saved',id,ok===true,currentTree())}
  })
})
