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
async function close(page){
  const done=page.waitForEvent("close",{timeout:18000})
  await page.desktopApp.evaluate(({BrowserWindow})=>{BrowserWindow.getAllWindows()[0].close()})
  await done
  await new Promise(r=>setTimeout(r,800))
}
async function run(){
  const p=await launch()
  await p.click('#lib-close')
  await p.waitForSelector("#library",{state:"hidden"})
  await p.evaluate(`(async()=>{
    nodes.n1.text='Salva no disco'
    scheduleDraft()
    await writeDraft(true)
    nodes.n1.text='Revisão seguinte'
    scheduleDraft()
    await writeDraft(true)
  })()`)
  assert(await p.evaluate('nativeFlush()'))
  await close(p)
  const q=await launch()
  await q.waitForFunction(()=>typeof activeProject!=="undefined"&&activeProject?.id&&!library.open)
  await q.click("#library-open")
  await q.click('#lib-files summary')
  await q.click('#vault-open')
  const select=q.locator('#lib-detail select').last()
  await q.waitForSelector('#lib-detail select option',{state:'attached'})
  await q.waitForSelector('#lib-detail .lib-primary:enabled')
  const old=await q.evaluate(async()=>{
    const list=await palmDesktop.vault({action:'list'})
    for(const v of list.versions){
      const {record}=await palmDesktop.vault({action:'read',seq:v.seq})
      if(JSON.parse(record.data).nodes.n1.text==='Salva no disco')return list.versions.indexOf(v)+1
    }
  })
  assert(old)
  await select.selectOption(String(old))
  await q.click('#lib-detail .lib-primary')
  await q.click('.palm-dialog button[type=submit]')
  await q.waitForSelector('#lib-items article:nth-child(2)')
  assert(await q.evaluate("projects.some(p=>p.data?.includes('Salva no disco'))&&projects.some(p=>p.data?.includes('Revisão seguinte'))"))
  await close(q)
  console.log('Recuperação nativa OK')
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
