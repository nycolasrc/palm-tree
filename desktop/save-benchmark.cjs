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
 // Compare only after startup and the first two writes have warmed up.
 // Column order in ms: synchronous work, next animation frame, IndexedDB, disk.
 const result=await p.evaluate(async()=>{
   const s=JSON.parse(initialTree),base=s.nodes.n1
   for(let i=1;i<=1200;i++)s.nodes['n'+i]={...base,id:'n'+i,x:i%40*260,y:Math.floor(i/40)*170,text:'Planejamento '.repeat(6)+i}
   s.nodeIdCounter=1201
   s.pencilDrawings=Array.from({length:600},(_,i)=>({layer:s.activeLayer,color:'#fff',style:'gel',size:4,
     points:Array.from({length:40},(_,j)=>[5000+i*10+j,5000+i+Math.sin(j)*10])}))
   const c=document.createElement('canvas')
   c.width=c.height=256
   const ctx=c.getContext('2d'),img=ctx.createImageData(256,256)
   let seed=8
   s.bgImages=Array.from({length:6},(_,i)=>{
     for(let j=0;j<img.data.length;j++)img.data[j]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
     ctx.putImageData(img,0,0)
     return {id:'img'+(i+1),src:c.toDataURL(),layer:s.activeLayer,x:5000,y:i*200,w:160,h:160,opacity:100}
   })
   s.bgImageCounter=7
   loadState(s)
   for(let i=0;i<5;i++){nodes.n1.text='Cópia '+i;protectTree('Teste')}
   if(!await writeDraft(true)||!await nativeFlush())throw Error('preparação')
   const frame=()=>new Promise(requestAnimationFrame)
   const stats=[]
   for(let i=0;i<12;i++){
     nodes.n1.text='Alteração '+i
     scheduleDraft()
     await frame()
     const t=performance.now()
     const save=autoDraft()
     const sync=performance.now()-t
     const first=frame().then(()=>performance.now()-t)
     if(!await save)throw Error(draftIndicator.title)
     const total=performance.now()-t
     if(!await nativeFlush())throw Error('disco')
     const tick=await first
     if(i>1)stats.push([sync,tick,total,performance.now()-t])
   }
   const stored=await readKey(projectKey(activeProject.id))
   if(stored.data!==_snapshotNow()||stored.history[0].data!==activeProject.history[0].data)throw Error('gravação divergente')
   const calc=p=>stats[0].map((_,i)=>+stats.map(s=>s[i]).sort((a,b)=>a-b)[Math.ceil(stats.length*p)-1].toFixed(1))
   return {chars:stored.data.length,versions:stored.history.length,median:calc(.5),p95:calc(.95)}
 })
 console.log({...result,worker:p.workers().some(w=>w.url().includes('draft-worker.js'))})
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
