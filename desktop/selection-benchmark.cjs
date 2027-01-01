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
 const version=await p.desktopApp.evaluate(({app})=>app.getVersion())
 console.log(version)
 for(const count of (process.argv.length>3?process.argv.slice(3).map(Number):[10,100,500,1000])){
   await p.evaluate(`(()=>{
     document.documentElement.dataset.theme='space'
     clearSelection()
     const cols=Math.ceil(Math.sqrt(${count}*2))
     viewScale=Math.min(1,860/(cols*160))
     viewX=180;viewY=180;applyTransform()
     for(let i=0;i<${count};i++){
       const id='n'+(i+1)
       nodes[id]={...nodes.n1,id,x:i%cols*160,y:Math.floor(i/cols)*75}
       renderNode(id)
     }
     nodeIdCounter=${count}+1
     updateStatus()
   })()`)
   await p.mouse.move(80,143)
   await p.mouse.down()
   await p.mouse.move(1120,700)
   await p.waitForTimeout(500)
   const result=await p.evaluate(`(async()=>{
     const orig=updateStatus,ink=redrawAllStrokes
     let status=0,redraws=0
     updateStatus=()=>{status++;orig()}
     redrawAllStrokes=()=>{redraws++;ink()}
     try{
       const frames=[]
       for(let i=0;i<32;i++){
         const start=performance.now()
         document.dispatchEvent(new MouseEvent('mousemove',{clientX:1110+i,clientY:700+i,buttons:1,bubbles:true}))
         await new Promise(requestAnimationFrame)
         frames.push(performance.now()-start)
       }
       return {selected:selectedNodeIds.size,status,redraws,medianMs:frames.sort((a,b)=>a-b)[16]}
     }finally{updateStatus=orig;redrawAllStrokes=ink}
   })()`)
   console.log(result)
   assert.equal(result.selected,count)
   const sweep=await p.evaluate(`(async()=>{
     const sizes=[]
     for(let i=0;i<=20;i++){
       document.dispatchEvent(new MouseEvent('mousemove',{clientX:100+50*i,clientY:700,buttons:1,bubbles:true}))
       await new Promise(requestAnimationFrame)
       sizes.push(selectedNodeIds.size)
     }
     return sizes
   })()`)
   assert.equal(sweep[0],0)
   assert.equal(sweep.at(-1),count)
   assert.ok(sweep.every((n,i)=>!i||n>=sweep[i-1]))
   await p.mouse.up()
 }
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
