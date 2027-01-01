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
 console.log(await p.desktopApp.evaluate(({app})=>app.getVersion()))
 for(const theme of ['space','glass']){
   const stats=await p.evaluate(async theme=>{
     const proto=CanvasRenderingContext2D.prototype
     const methods=['fillRect','drawImage','clearRect','putImageData']
     const id=theme==='space'?'pixel-sky':'glass-lamp'
     const originals=methods.map(key=>proto[key])
     let frames=0,calls=0,seed=41
     const random=Math.random
     try{
       methods.forEach((key,i)=>{
         proto[key]=function(...args){
           if(this.canvas.id===id){
             calls++
             if(key==='clearRect'||key==='putImageData')frames++
           }
           return originals[i].apply(this,args)
         }
       })
       Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
       document.documentElement.dataset.theme=theme
       await Promise.resolve()
       Math.random=random
       await new Promise(resolve=>setTimeout(resolve,3200))
       const {width,height}=document.getElementById(id)
       return {theme,width,height,pixels:width*height,frames,callsPerFrame:calls/frames}
     }finally{
       Math.random=random
       methods.forEach((key,i)=>proto[key]=originals[i])
     }
   },theme)
   console.log(stats)
   assert.ok(stats.frames>5)
 }
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
