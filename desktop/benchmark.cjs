const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-precise-memory-info']})
 try{
 for(const count of [100,500,1000,5000,10000]){
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 await page.route('https://**',route=>route.abort())
 await page.goto(process.env.BENCH_URL||'http://localhost:3000/?launcher=1')
 await page.click('#lib-close')
 const result=await page.evaluate(async count=>{
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const state=JSON.parse(_snapshotNow()),base=state.nodes.n1
 for(let i=0;i<count;i++){
 const id='n'+(i+1)
 state.nodes[id]={...base,id,x:i%100*320,y:Math.floor(i/100)*170,text:'Tree '+i}
 }
 state.nodeIdCounter=count+1
 viewX=viewY=0;viewScale=1
 const now=()=>performance.now()
 let t=now()
 loadState(state);applyTransform();await frame();await frame()
 const open=Math.round(now()-t)
 t=now()
 for(let i=0;i<40;i++){viewX-=50;applyTransform();await frame()}
 const fps=+(40000/(now()-t)).toFixed(1)
 const heap=Math.round(performance.memory.usedJSHeapSize/1048576)
 nodes.n1.text+=" edit";scheduleDraft()
 t=now()
 if(!await writeDraft(true))throw Error('draft')
 return {count,open,fps,heap,save:Math.round(now()-t)}
 },count)
 console.log(JSON.stringify(result))
 await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
