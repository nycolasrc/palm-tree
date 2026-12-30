// Integration test against the installed application in an isolated Windows profile.
const { _electron }=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'palm-migration-'))
const marker=path.join(profile,'pending-upgrade.json')
async function launch(){
  const app=await _electron.launch({executablePath:process.argv[2],args:['--user-data-dir='+profile],timeout:30000})
  const page=await app.firstWindow()
  page.setDefaultTimeout(20000)
  return {app,page}
}
async function close(app){
  const closed=app.waitForEvent('close',{timeout:20000})
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
  await closed
}
async function run(){
  const {app,page}=await launch()
  const version=require('./package.json').version
  assert.equal(await app.evaluate(({app})=>app.getVersion()),version)
  assert.equal(path.resolve(await app.evaluate(({app})=>app.getPath('userData'))).toLowerCase(),path.resolve(profile).toLowerCase())
  await page.click('#lib-new')
  await page.fill('#lib-detail input:first-of-type','Tree após atualização')
  await page.click('#lib-detail .lib-primary')
  await page.waitForSelector('#library',{state:'hidden'})
  const tree=await page.evaluate('activeProject.id')
  assert(await page.evaluate("nativeFlush()"))
  assert(await page.evaluate("palmDesktop.vault({action:'index'}).then(rows=>rows.some(r=>r.id===activeProject.id))"))
  await close(app)
  fs.writeFileSync(marker,JSON.stringify({from:'1.0.0-beta.8',to:version,tree,rollback:false,attempted:false}))
  const second=await launch()
  await second.page.waitForFunction(()=>typeof activeProject!=="undefined" && activeProject?.id && !library.open)
  assert.equal(await second.page.evaluate("activeProject.name"),"Tree após atualização")
  assert.equal(await second.page.evaluate('activeProject.id'),tree)
  assert(!fs.existsSync(marker))
  await close(second.app)
  console.log('Versão instalada e recuperação da Tree OK')
}
run().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
