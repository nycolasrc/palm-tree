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
;(async()=>{
 const p=await launch()
 try{
 assert.equal(path.resolve(await p.desktopApp.evaluate(({app})=>app.getPath('userData'))),path.resolve(profile))
 await p.waitForSelector('#lib-close')
 await p.click('#lib-close')
 await p.waitForSelector('#library',{state:'hidden'})
 await p.evaluate("nodes.n1.text='Eletron';selectMembers([nodes.n1])")
 await p.keyboard.press('Control+c')
 await p.keyboard.press('Control+v')
 await p.waitForFunction('!!nodes.n2')
 await p.keyboard.press('Control+Alt+Shift+v')
 await p.waitForFunction('!!nodes.n3')
 assert(await p.evaluate('nodes.n3.x===nodes.n1.x&&nodes.n3.text==="Eletron"'))
 await p.mouse.click(940,500,{button:'right'})
 await p.click('#ctx-paste-clipboard')
 await p.waitForFunction('!!nodes.n4')
 assert(await p.evaluate('nodes.n4.text==="Eletron"'))
 console.log('Launcher OK')
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
