import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import os from 'node:os'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
console.log(os.cpus()[0].model,browser.version())
try {
  for(const count of [400]){
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    await page.route('https://**',r=>r.abort())
    await page.goto(process.env.PALM_URL || 'http://localhost:3000')
    await page.click('#lib-close')
    await page.waitForFunction('!library.open')
    await page.evaluate(async count=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=512
      const ctx=canvas.getContext('2d')
      const image=ctx.createImageData(512,512)
      let seed=7
      for(let i=0;i<image.data.length;i++) image.data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
      ctx.putImageData(image,0,0)
      const src=canvas.toDataURL()
      const state=JSON.parse(initialTree)
      for(let i=0;i<count;i++){
        const x=i%20*250,y=Math.floor(i/20)*160,id='n'+(i+1)
        state.nodes[id]={...state.nodes.n1,id,x,y}
        if(i%20)state.wires.push({id:i,from:'n'+i,to:id,fromSide:'right',toSide:'left'})
        state.pencilDrawings.push({layer:'base',size:3,color:'#888',points:Array.from({length:90},(_,j)=>[x+j,y+90+Math.sin(j/6)*10])})
        if(i%100===0)state.bgImages.push({id:'img'+i,src,x,y:y+60,w:40,h:40,layer:'base',opacity:100})
      }
      state.nodes.n22.group=state.nodes.n23.group="bench"
      loadState(state)
      viewScale=1;viewX=viewY=0;applyTransform()
      const frame=()=>new Promise(requestAnimationFrame)
      await frame();await frame()
      await writeDraft()
    },count)
    // Optional instrumentation stays outside the timing baseline.
    if(process.env.PROFILE_GESTURES)await page.evaluate(()=>{
      window.costs={}
      for (const key of ['guideTargets','smartMove','syncFrames','renderWires','refreshWireGeometry']){
        const fn=window[key]
        if(!fn)continue
        window[key]=(...args)=>{
          const start=performance.now()
          try{return fn(...args)}finally{
            const stat=costs[key]??={calls:0,ms:0}
            stat.calls++
            stat.ms+=performance.now()-start
          }
        }
      }
    })
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
    for(const mode of ['pan','zoom','node','group']){
      await page.evaluate(()=>{
        clearSelection(); viewScale=1; viewX=viewY=0;applyTransform()
      })
      const r=await page.locator(mode==='node'?'#n24':'#n22').boundingBox()
      const x=r.x+45,y=r.y+12
      const button=mode==='pan'?'middle':'left'
      await page.mouse.move(x,y)
      if(mode!=='zoom')await page.mouse.down({button})
      await page.waitForTimeout(300)
      const before=await metrics()
      await page.evaluate(()=>{
        if(window.costs)window.costs={}
        window.framesMs=[]
        window.longTasks=0
        window.observer=new PerformanceObserver(l=>longTasks+=l.getEntries().length)
        observer.observe({type:'longtask'})
        function sample(t){ framesMs.push(t);window.frameId=requestAnimationFrame(sample) }
        return new Promise(resolve=>requestAnimationFrame(t=>{sample(t);resolve()}))
      })
      for(let i=1;i<=30;i++){
        if(mode==='zoom')await page.mouse.wheel(0,i<=15?12:-12)
        else await page.mouse.move(x+i*4,y+i)
      }
      if(mode!=='zoom')await page.mouse.up({button})
      const result=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(t=>{
        cancelAnimationFrame(frameId);observer.disconnect()
        const dt=framesMs.slice(1).map((v,i)=>v-framesMs[i]).sort((a,b)=>a-b)
        resolve({costs:window.costs,fps:Math.round(1000*dt.length/(framesMs.at(-1)-framesMs[0])),p95:Math.round(dt[Math.ceil(dt.length*.95)-1]),longTasks,dom:document.querySelectorAll('*').length,view:currentView(),x:[nodes.n22.x,nodes.n24.x]})
      })))
      const after=await metrics()
      const cost=k=>Math.round((after[k]-before[k])*1000)
      console.log(JSON.stringify({mode,...result,stylesMs:cost('RecalcStyleDuration'),layoutMs:cost('LayoutDuration'),heapMB:Math.round(after.JSHeapUsedSize/1048576)}))
    }
  }
}finally{await browser.close()}
