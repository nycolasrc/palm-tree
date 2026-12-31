const { _electron }=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'palm-check-'))
const launch=async(...files)=>{
  const app=await _electron.launch({executablePath:process.argv[2],args:['--user-data-dir='+profile,...files],timeout:20000})
  const page=await app.firstWindow()
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,130))})
  page.desktopApp=app
  return page
}
async function run(){
  const p=await launch(),app=p.desktopApp
  await p.click('#lib-close')
  await p.waitForSelector('#library',{state:'hidden'})
  const first=await p.evaluate('activeProject.id')
  await p.click('#library-open')
  await p.click('#lib-new')
  await p.fill('#lib-detail input:first-of-type','Segunda')
  await p.click('#lib-detail .lib-primary')
  await p.waitForSelector('#tree-tabs [aria-pressed=false]')
  const opened=app.waitForEvent('window',{timeout:12000})
  await p.evaluate(()=>palmDesktop.workspace('new'))
  const q=await opened
  q.setDefaultTimeout(12000)
  await q.waitForSelector('#lib-items article')
  await q.evaluate(id=>openProject(projects.find(x=>x.id===id)),first)
  await q.click('#library-open')
  await q.waitForFunction(()=>!busy)
  await assert.rejects(q.evaluate(()=>openProject(projects.find(x=>x.name==='Segunda'))),/outra janela/)
  assert.equal(await q.evaluate("readKey('current')"),first)
  const row=q.locator('#lib-items article').filter({hasText:'Segunda'}).first()
  await row.hover()
  await row.locator('[title="Favoritar"]').click()
  await q.waitForFunction(()=>!busy&&projects.find(x=>x.name==='Segunda').star)
  await assert.rejects(q.evaluate(()=>patchProject(projects.find(x=>x.name==='Segunda'),{trash:true})),/outra janela/)
  await p.fill('#n1 .node-text','Nova edição')
  assert(await p.evaluate('writeDraft(true)'))
  assert(await p.evaluate('activeProject.star'))
  const closed=q.waitForEvent('close')
  await (await app.browserWindow(q)).evaluate(w=>{w.close()})
  await closed
  // A cancelled close must allow editing again.
  await app.evaluate(({dialog})=>{dialog.showMessageBoxSync=()=>0})
  await p.evaluate('window.originalFlush=nativeFlush;nativeFlush=async()=>{window.failed=true;return false}')
  const win=await app.browserWindow(p)
  await win.evaluate(w=>{w.close()})
  await p.waitForFunction(()=>window.failed&&!document.documentElement.inert)
  // Close with an earlier automatic write still in flight. The final flush
  // must wait for it, then persist the edit made after its snapshot.
  await p.fill('#n1 .node-text','Primeira captura')
  await p.evaluate(()=>{
    const send=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(message){
      Worker.prototype.postMessage=send
      window.releaseWrite=()=>send.call(this,message)
    }
    autoDraft()
  })
  await p.waitForFunction(()=>!!window.releaseWrite)
  await p.fill('#n1 .node-text','Confirmado')
  await p.evaluate('nativeFlush=async()=>{window.flushing=true;await new Promise(r=>setTimeout(r,1200));return window.originalFlush()}')
  const exit=app.waitForEvent('close',{timeout:15000})
  await win.evaluate(w=>{w.close()})
  await p.waitForFunction(()=>document.documentElement.inert)
  await p.evaluate(()=>window.releaseWrite())
  await p.waitForFunction(()=>window.flushing)
  assert(await p.evaluate('document.documentElement.inert'))
  await p.keyboard.type('Tardio')
  assert.equal(await p.evaluate('nodes.n1.text'),'Confirmado')
  await exit
  const r=await launch()
  await r.waitForFunction(()=>typeof activeProject!=='undefined'&&activeProject?.id&&!library.open)
  assert.equal(await r.evaluate('nodes.n1.text'),'Confirmado')
  assert(await r.evaluate('activeProject.star'))
  await r.desktopApp.close()
  console.log('Reserva, favorito, cancelamento, fechamento lento e reabertura OK')
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
