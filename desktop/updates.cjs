const fs=require('node:fs/promises')
const {createWriteStream}=require('node:fs')
const {pipeline}=require('node:stream/promises')
const {createHash}=require('node:crypto')
const path=require('node:path')
const api='https://api.github.com/repos/nycolasrc/palm-tree/releases'
const headers={'User-Agent':'Palm-Tree-Desktop',Accept:'application/vnd.github+json'}
const maxBytes=512*1024*1024

function version(tag){
  const m=/^v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/.exec(tag)
  if(!m)return null
  const parts=[+m[1],+m[2],+m[3],['alpha','beta','rc',undefined].indexOf(m[4]),+(m[5]||0)]
  return parts.every(Number.isSafeInteger)?parts:null
}
function newer(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]
  return false
}
function select(rows,current,platform){
  const name={win32:'PalmTree-Setup-x64.exe',linux:'PalmTree-amd64.deb'}[platform]
  let best=version('v'+current),result=null
  if(!best||!name||!Array.isArray(rows))throw Error('unsupported')
  const stable=best[3]===3
  for(const row of rows){
    const v=version(row.tag_name)
    if(row.draft||!v||stable&&(row.prerelease||v[3]!==3)||!newer(v,best))continue
    const asset=row.assets.find(a=>a.name===name&&a.state==='uploaded')
    if(!asset)continue
    best=v
    result={tag:row.tag_name,asset}
  }
  if(result){
    const {id,size,digest}=result.asset
    if(!Number.isSafeInteger(id)||!Number.isSafeInteger(size)||size<1||size>maxBytes||
       !/^sha256:[a-f0-9]{64}$/.test(digest))throw Error('integrity')
  }
  return result
}
async function releases(){
  const response=await fetch(api+'?per_page=100',{headers,redirect:'error',signal:AbortSignal.timeout(15000)})
  if([401,404].includes(response.status)||response.status===403&&response.headers.get('x-ratelimit-remaining')!=='0')throw Error('access')
  if(!response.ok)throw Error('network')
  return response.json()
}
function digestFor(rows,version){
  return rows.find(row=>!row.draft&&row.tag_name==='v'+version)?.assets.find(a=>a.name==='PalmTree-Setup-x64.exe')?.digest
}
async function previousDigest(version){return digestFor(await releases(),version)}
async function check(current,platform){
  const rows=await releases()
  const result=select(rows,current,platform)
  if(result&&platform==='win32')result.previous=digestFor(rows,current)
  return result
}
async function download(asset,dir,progress){
  const signal=AbortSignal.timeout(600000)
  let response=await fetch(api+'/assets/'+asset.id,{headers:{...headers,Accept:'application/octet-stream'},redirect:'manual',signal})
  if(response.status===302){
    const url=new URL(response.headers.get('location'))
    if(url.protocol!=='https:'||!['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(url.hostname))throw Error('integrity')
    response=await fetch(url,{redirect:'error',signal})
  }
  if(!response.ok||!response.body)throw Error('network')
  const file=path.join(dir,asset.name)
  const hash=createHash('sha256')
  let received=0,last=-1
  await pipeline(response.body,async function*(source){
    for await(const chunk of source){
      received+=chunk.length
      if(received>asset.size)throw Error('integrity')
      hash.update(chunk)
      const percent=Math.floor(received*100/asset.size)
      if(percent!==last)progress(last=percent)
      yield chunk
    }
  },createWriteStream(file,{flags:'wx',mode:0o600}))
  if(received!==asset.size||'sha256:'+hash.digest('hex')!==asset.digest){
    await fs.unlink(file)
    throw Error('integrity')
  }
  return file
}
module.exports={check,download,select,previousDigest}
