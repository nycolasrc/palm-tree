const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {createHash}=require('node:crypto')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const {windowsUpdate}=require('./windows-update.cjs')
const digest=bytes=>'sha256:'+createHash('sha256').update(bytes).digest('hex')
async function setup(t){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'palm-windows-'))
  t.after(()=>fs.rm(dir,{recursive:true,force:true}))
  const cache=path.join(dir,'palm-tree-updater')
  await fs.mkdir(cache)
  await fs.writeFile(path.join(cache,'installer.exe'),'previous')
  const file=path.join(dir,'new.exe')
  await fs.writeFile(file,'new')
  const asset={name:'PalmTree-Setup-x64.exe',size:3,digest:digest('new')}
  const version='1.0.0-beta.10'
  const release={tag:'v'+version,asset,previous:digest('previous')}
  const installs=[]
  const updater=Object.assign(new EventEmitter(),{
    setFeedURL:options=>assert.equal(options.url,'https://github.com/nycolasrc/palm-tree/releases/download/'+release.tag+'/'),
    checkForUpdates:async()=>({isUpdateAvailable:true,updateInfo:{version,files:[{url:asset.name,size:3,sha512:'test'}]}}),
    downloadUpdate:async()=>[file],
    quitAndInstall:(silent,restart)=>installs.push({silent,restart})
  })
  const make=v=>windowsUpdate({updater,profile:dir,local:dir,version:v,progress:()=>{}})
  return {app:make('1.0.0-beta.9'),make,release,version,file,installs,updater}
}
for(const restart of [true,false])test('prepara em segundo plano e instala '+(restart?'agora':'ao fechar'),async t=>{
  const {app,make,release,version,installs,updater}=await setup(t)
  assert.equal(updater.autoInstallOnAppQuit,false)
  assert.equal((await app.stage(release)).rollback,true)
  assert.equal(installs.length,0)
  await app.commit(restart,'tree1')
  assert.deepEqual(installs,[{silent:true,restart}])
  const next=make(version)
  assert.equal((await next.startup()).tree,'tree1')
  await next.healthy()
  assert.equal(await next.startup(),null)
})
test('instalador adulterado não inicia, mesmo após o download',async t=>{
  const {app,release,file,installs}=await setup(t)
  await app.stage(release)
  await fs.writeFile(file,'bad')
  await assert.rejects(app.commit(true),/integrity/)
  await assert.rejects(app.stage(release),/integrity/)
  assert.equal(installs.length,0)
})
test('detecta interrupção, exige inicialização concluída e verifica a cópia de retorno',async t=>{
  const {app,make,release,version}=await setup(t)
  await app.stage(release)
  await app.commit(false)
  assert.equal((await app.startup()).interrupted,true)
  await app.stage(release)
  await app.commit(true)
  const next=make(version)
  assert.equal((await next.startup()).attempted,false)
  const failed=await next.startup()
  assert.equal(failed.attempted,true)
  await assert.rejects(next.rollback(failed,async()=>digest('bad')),/integrity/)
  const old=await next.rollback(failed,async()=>release.previous)
  assert.equal(await fs.readFile(old,'utf8'),'previous')
})
test('reconstrói arquivo com apenas um intervalo alterado',async t=>{
  const {GenericDifferentialDownloader}=require('electron-updater/out/differentialDownloader/GenericDifferentialDownloader')
  const {file}=await setup(t)
  await fs.writeFile(file,'aaaBBBccc')
  const http=require('node:http')
  const ranges=[]
  const server=http.createServer((req,res)=>{
    ranges.push(req.headers.range)
    res.writeHead(206,{'Content-Range':'bytes 3-5/9'})
    res.end('bbb')
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const executor={createRequest:http.request,addErrorAndTimeoutHandlers:(req,reject)=>req.on('error',reject)}
  const map=middle=>({version:'2',files:[{name:'file',offset:0,sizes:[3,3,3],checksums:['a',middle,'c']}]})
  const downloader=new GenericDifferentialDownloader({size:9,sha512:createHash('sha512').update('aaabbbccc').digest('base64')},executor,{
    oldFile:file,newFile:file+'.new',newUrl:new URL('http://127.0.0.1:'+server.address().port+'/package'),logger:{info(){},error:console.error},isUseMultipleRangeRequest:false
  })
  await downloader.download(map('B'),map('b'))
  assert.deepEqual(ranges,['bytes=3-5'])
  assert.equal(await fs.readFile(file+'.new','utf8'),'aaabbbccc')
})
