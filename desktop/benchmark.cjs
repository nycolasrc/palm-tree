const {chromium,_electron}=require('playwright')
const exe=process.argv[2]
const {mkdtempSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
;(async()=>{
 const browser=exe?null:await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-precise-memory-info']})
 try{
 for(const count of [100,500,1000,5000,10000]){
 const app=exe?await _electron.launch({executablePath:exe,args:['--user-data-dir='+mkdtempSync(join(tmpdir(),'palm-benchmark-')),'--enable-precise-memory-info']}):null
 const page=app?await app.firstWindow():await browser.newPage({viewport:{width:1280,height:720}})
 await page.route('https://**',route=>route.abort())
 if(!app)await page.goto(process.env.BENCH_URL||'http://localhost:3000/?launcher=1')
 await page.click('#lib-close')
 await page.waitForSelector('#library',{state:'hidden'})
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
 const save=Math.round(now()-t)
 if(window.palmDesktop?.vault&&!await nativeFlush())throw Error('vault')
 return {count,open,fps,heap,save,total:Math.round(now()-t)}
 },count)
 console.log(JSON.stringify(result))
 if(app){
   const closed=app.waitForEvent('close',{timeout:30000})
   await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
   await closed
 }else await page.close()
 }
 }finally{await browser?.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
