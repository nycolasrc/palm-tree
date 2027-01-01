const {contextBridge,ipcRenderer}=require('electron')
// Stop input before asking the renderer to take its final snapshot.
// An aborted close or a failed update explicitly releases the lock.
const inputEvents=['keydown','beforeinput','pointerdown','mousedown','click','wheel','paste','drop']
function blockInput(event){
  event.preventDefault()
  event.stopImmediatePropagation()
}
ipcRenderer.on('resume-editing',()=>{
  for(const type of inputEvents)window.removeEventListener(type,blockInput,true)
  document.documentElement.inert=false
})
contextBridge.exposeInMainWorld('palmDesktop',{
  workspace:(action,id)=>{
    if(action==='paste'&&!navigator.userActivation.isActive)return Promise.resolve(false)
    return ipcRenderer.invoke("workspace",action,id)
  },
  vault:request=>ipcRenderer.invoke("vault",request),
  libraryReady:()=>ipcRenderer.invoke('library-ready'),
  update:action=>ipcRenderer.invoke('desktop-update',action),
  onProgress:handler=>{ipcRenderer.on('update-percent',(_,n)=>handler(n))},
  onFailed:handler=>{ipcRenderer.on('update-failed',(_,info)=>handler(info))},
  onFile:handler=>ipcRenderer.on('tree',(_,name,text)=>handler(name,text)),
  onSave:(handler,currentTree)=>ipcRenderer.on('flush',async(_,id)=>{
    for(const type of inputEvents)window.addEventListener(type,blockInput,{capture:true,passive:false})
    document.activeElement?.blur()
    document.documentElement.inert=true
    let ok=false
    try{ok=await handler()}catch(e){console.error(e.message)}finally{ipcRenderer.send('saved',id,ok===true,currentTree())}
  })
})
