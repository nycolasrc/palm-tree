const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('palmDesktop',{
  libraryReady:()=>ipcRenderer.invoke('library-ready'),
  update:action=>ipcRenderer.invoke('desktop-update',action),
  onProgress:handler=>{ipcRenderer.on('update-percent',(_,n)=>handler(n))},
  onFailed:handler=>{ipcRenderer.on('update-failed',()=>handler())},
  onFile:handler=>ipcRenderer.on('tree',(_,name,text)=>handler(name,text)),
  onSave:(handler,currentTree)=>ipcRenderer.on('flush',async(_,id)=>{
    let ok=false
    try{ok=await handler()}finally{ipcRenderer.send('saved',id,ok===true,currentTree())}
  })
})
