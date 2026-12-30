const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('palmDesktop',{
  onFile:handler=>ipcRenderer.on('tree',(_,name,text)=>handler(name,text)),
  onSave:handler=>ipcRenderer.on('flush',async(_,id)=>{
    let ok=false
    try{ok=await handler()}finally{ipcRenderer.send('saved',id,ok===true)}
  })
})
