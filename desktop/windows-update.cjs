const fs=require('node:fs/promises')
const {createReadStream}=require('node:fs')
const {createHash}=require('node:crypto')
const path=require('node:path')
const base='https://github.com/nycolasrc/palm-tree/releases/download/'
async function verify(file,digest){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(file,{signal:AbortSignal.timeout(60000)}))hash.update(chunk)
  if('sha256:'+hash.digest('hex')!==digest)throw Error('integrity')
}
// electron-updater returns void even when installation is refused.
function handoff(updater,events,restart,timeout=10000){
  return new Promise((resolve,reject)=>{
    const done=error=>{
      clearTimeout(timer)
      events.off('before-quit-for-update',accepted)
      updater.off('error',failed)
      if(error)reject(error)
      else resolve()
    }
    const accepted=()=>done()
    const failed=()=>done(Error('launch'))
    const timer=setTimeout(failed,timeout)
    events.once('before-quit-for-update',accepted)
    updater.once('error',failed)
    try{updater.quitAndInstall(true,restart)}catch{failed()}
  })
}
async function retryTransfer(request){
  try{return await request()}catch(error){
    if(!/ECONNRESET|ETIMEDOUT|ERR_(NETWORK_CHANGED|CONNECTION_RESET|CONNECTION_CLOSED|TIMED_OUT|INTERNET_DISCONNECTED)/.test(String(error.code)+' '+error.message))throw error
    await new Promise(resolve=>setTimeout(resolve,1500))
    return request()
  }
}
function windowsUpdate({updater,events,profile,local,version,progress}){
  const marker=path.join(profile,'pending-upgrade.json')
  const backup=path.join(profile,'previous-installer.exe')
  const cache=path.join(local,'palm-tree-updater','installer.exe')
  let staged=null
  updater.autoDownload=false
  updater.autoInstallOnAppQuit=false
  updater.disableWebInstaller=true
  updater.allowPrerelease=version.includes('-')
  updater.on('error',err=>console.warn('Updater:',err.code||'unknown'))
  let percent=-1
  updater.on('download-progress',info=>{
    const next=Math.min(100,Math.floor(info.percent))
    if(next!==percent)progress(percent=next)
  })
  return {
    async stage(release){
      const {tag,asset,previous}=release
      if(!/^v\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$/.test(tag))throw Error('integrity')
      updater.setFeedURL({provider:'generic',url:base+tag+'/',channel:'latest',useMultipleRangeRequest:false})
      percent=-1
      const result=await retryTransfer(()=>updater.checkForUpdates())
      const info=result?.updateInfo
      if(!result?.isUpdateAvailable||'v'+info.version!==tag||info.files?.length!==1||
         info.files[0].url!==asset.name||info.files[0].size!==asset.size||!info.files[0].sha512)throw Error('integrity')
      const [file]=await retryTransfer(()=>updater.downloadUpdate())
      await verify(file,asset.digest)
      // Preserve a known-good installer before NSIS replaces the differential cache.
      let rollback=false
      if(previous){
        try{
          await fs.copyFile(cache,backup)
          await verify(backup,previous)
          rollback=true
        }catch{await fs.rm(backup,{force:true}).catch(()=>{})}
      }
      staged={file,digest:asset.digest,version:info.version,rollback}
      return {status:'staged',tag,rollback}
    },
    async commit(restart,tree){
      if(!staged)throw Error('missing')
      await verify(staged.file,staged.digest)
      const state={from:version,to:staged.version,tree:tree||null,rollback:staged.rollback,attempted:false}
      await fs.writeFile(marker,JSON.stringify(state))
      try{await handoff(updater,events,restart)}
      catch(error){
        await fs.rm(marker,{force:true}).catch(()=>{})
        throw error
      }
    },
    async startup(){
      let state
      try{state=JSON.parse(await fs.readFile(marker,'utf8'))}catch{return null}
      if(state.to!==version){
        await fs.rm(marker,{force:true})
        return state.from===version?{interrupted:true,tree:state.tree}:null
      }
      await fs.writeFile(marker,JSON.stringify({...state,attempted:true}))
      return state
    },
    async healthy(){
      await fs.rm(marker,{force:true})
      await fs.rm(backup,{force:true})
    },
    async rollback(state,lookup){
      // Never execute a path or trust a checksum supplied by local session data.
      if(!state.rollback||!/^\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$/.test(state.from))throw Error('missing')
      await verify(backup,await lookup(state.from))
      await fs.rm(marker,{force:true})
      return backup
    }
  }
}
module.exports={windowsUpdate,verify,handoff}
