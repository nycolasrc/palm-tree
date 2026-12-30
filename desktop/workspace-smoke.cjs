const { _electron }=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const profile=fs.mkdtempSync('/tmp/palm-check-')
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
  const p=await launch()
  const app=p.desktopApp
  const close=async (page,instance=app)=>{
    const done=page.waitForEvent('close',{timeout:15000})
    await (await instance.browserWindow(page)).evaluate(w=>{w.close()})
    await done
  }
  await p.click('#lib-close')
  await p.waitForSelector('#library',{state:'hidden'})
  const id=await p.evaluate('activeProject.id')
  await p.evaluate("saveUndo();nodes.n1.text='Alpha';scheduleDraft()")
  await p.click('#library-open')
  await p.click('#lib-new')
  await p.fill('#lib-detail input:first-of-type','Segunda')
  await p.click('#lib-detail .lib-primary')
  await p.click('#tree-tabs [aria-pressed=false]')
  await p.waitForFunction(()=>document.querySelector('#tree-tabs [aria-pressed=true]')?.textContent==='Minha primeira Tree')
  assert.equal(await p.evaluate('nodes.n1.text'),'Alpha')
  assert(await p.evaluate('editorHistory.canUndo'))
  await p.click('#more-button')
  const opened=app.waitForEvent('window',{timeout:10000})
  await p.click('#detach-tree')
  const q=await opened
  q.setDefaultTimeout(12000)
  await q.waitForSelector('#library',{state:'hidden'})
  await q.waitForFunction(()=>document.querySelector('#n1 .node-text')?.textContent==='Alpha')
  assert.equal(await q.evaluate('activeProject.id'),id)
  await p.waitForFunction(()=>document.title.includes('Segunda'))
  assert.equal(await p.evaluate(id=>window.palmDesktop.workspace('claim',id),id),false)
  const ids=await Promise.all([p,q].map(page=>page.evaluate(()=>{
    for(let i=0;i<2000;i++){
      const id='n'+nodeIdCounter++
      nodes[id]={...nodes.n1,id,x:(i%50)*190,y:Math.floor(i/50)*130,text:'Carga '+i}
    }
    return activeProject.id
  })))
  for(let i=0;i<30;i++){
    await Promise.all([p,q].map(async(page,j)=>{
      assert(await page.evaluate(async label=>{
        nodes.n1.text=label
        scheduleDraft()
        return !!await writeDraft(true)
      },j+'-'+i))
    }))
  }
  for(const [j,key] of ids.entries()){
    const data=await p.evaluate(async key=>JSON.parse((await readKey(projectKey(key))).data),key)
    assert.equal(data.nodes.n1.text,j+'-29')
    assert(Object.keys(data.nodes).length>=2000)
  }
  console.log('Carga simultânea OK')
  await q.evaluate("nodes.n1.text='Beta';scheduleDraft()")
  await close(p)
  assert(await q.evaluate("writeDraft(true)"))
  await q.click('#library-open')
  await q.click('#lib-new')
  await q.fill('#lib-detail input:first-of-type','Terceira')
  await q.click('#lib-detail .lib-primary')
  await q.waitForSelector('#tree-tabs [aria-pressed=false]')
  await close(q)
  const r=await launch()
  await r.waitForFunction(()=>typeof ready!=="undefined"&&ready&&!busy)
  await r.waitForSelector('#tree-tabs [aria-pressed=false]')
  assert.equal(await r.evaluate('activeProject.name'),'Terceira')
  await r.click('#tree-tabs [aria-pressed=false]')
  await r.waitForFunction(id=>activeProject.id===id&&!busy,id)
  assert.equal(await r.evaluate('nodes.n1.text'),'Beta')
  await r.click('#library-open')
  assert.equal(await r.evaluate(async id=>JSON.parse((await readKey(projectKey(id))).data).nodes.n1.text,id),'Beta')
  const second=r.desktopApp.waitForEvent('window',{timeout:10000})
  await r.click('#lib-files summary')
  await r.click('#lib-window')
  const child=await second
  await child.waitForSelector('#lib-items article')
  await child.waitForFunction(()=>ready&&!busy)
  await close(child,r.desktopApp)
  const exit=r.desktopApp.waitForEvent('close',{timeout:15000})
  await r.desktopApp.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
  await exit
  console.log('Abas, destaque, exclusividade, fechamento e reabertura OK')
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
