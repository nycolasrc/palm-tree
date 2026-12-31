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
 const session=await p.context().newCDPSession(p)
 async function heap(){
   await session.send('HeapProfiler.collectGarbage')
   return (await session.send('Runtime.getHeapUsage')).usedSize
 }
 const baseline=await heap()
 const stats=await p.evaluate(()=>{
   const state=JSON.parse(initialTree)
   for(let i=1;i<=1200;i++){
     const id='n'+i
     state.nodes[id]={...state.nodes.n1,id,x:i*20,text:'Planejamento '.repeat(5)+i}
   }
   const snapshot=i=>{
     state.nodes.n600.text='Revisão '+i
     return PalmCore.serializeTree(state)
   }
   const histories=window.testHistories=[]
   const timings=[]
   for(let tab=0;tab<3;tab++){
     const history=new PalmCore.EditorHistory()
     histories.push(history)
     state.nodes.n1.text='Tree '+tab
     for(let i=0;i<100;i++){
       const start=performance.now()
       history.record(snapshot(i))
       timings.push(performance.now()-start)
     }
   }
   timings.sort((a,b)=>a-b)
   return {chars:snapshot(99).length,medianMs:timings[150],p95Ms:timings[284]}
 })
 const retained=await heap()
 await p.evaluate(()=>{
   window.testHistories.forEach((history,tab)=>{
     let current='fim'
     for(let i=99;i>=50;i--){
       current=history.undo(current)
       const {nodes}=JSON.parse(current)
       if(nodes.n600.text!=='Revisão '+i||nodes.n1.text!=='Tree '+tab)throw Error('Undo')
     }
     if(history.canUndo)throw Error('Limite')
     for(let i=0;i<50;i++)current=history.redo(current)
     if(current!=='fim'||history.canRedo)throw Error('Redo')
     history.reset()
   })
   delete window.testHistories
 })
 console.log({...stats,retainedMiB:(retained-baseline)/1048576,resetMiB:((await heap())-baseline)/1048576})
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
