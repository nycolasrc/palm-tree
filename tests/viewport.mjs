import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import os from 'node:os'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
console.log(os.cpus()[0].model,browser.version())
try {
  for(const count of [400,1000,5000]){
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    await page.route('https://**',r=>r.abort())
    await page.goto(process.env.PALM_URL || 'http://localhost:3000')
    await page.click('#lib-close')
    await page.waitForFunction('!library.open')
    console.log(JSON.stringify(await page.evaluate(async count=>{
      const state=JSON.parse(initialTree)
      for(let i=0;i<count;i++){
        const id='n'+(i+1)
        state.nodes[id]={...state.nodes.n1,id,x:i%20*250,y:Math.floor(i/20)*160}
        if(i%20)state.wires.push({id:i,from:'n'+i,to:id,fromSide:'right',toSide:'left'})
      }
      viewX=viewY=0;viewScale=1
      loadState(state);applyTransform()
      const frame=()=>new Promise(requestAnimationFrame)
      for(let i=0;i<10;i++)await frame()
      const dom=document.querySelectorAll('*').length
      const mounted=document.querySelectorAll('.wire').length
      const ports=transformRoot.querySelectorAll('.port').length
      let last=await frame()
      const times=[]
      for(let i=0;i<60;i++){
        viewX=-18*Math.min(i,59-i);applyTransform()
        const t=await frame()
        times.push(t-last);last=t
      }
      function lookup(linear){
        if(typeof wireViewport==="undefined")return null
        const start=performance.now()
        for(let i=0;i<300;i++)wireViewport.query({left:i-180,right:i+1460,top:-180,bottom:980},linear)
        return +(performance.now()-start).toFixed(1)
      }
      const gridMs=lookup(false),linearMs=lookup(true)
      return {count,gridMs,linearMs,dom,mounted,ports,ms:+(times.reduce((a,b)=>a+b)/60).toFixed(2),p95:Math.round(times.sort((a,b)=>a-b)[56])}
    },count)))
    await page.close()
  }
}finally{await browser.close()}
