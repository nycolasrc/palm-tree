import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import os from 'node:os'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
console.log(os.cpus()[0].model,browser.version())
try {
  for(const count of [20,120,400]){
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    await page.route('https://**',r=>r.abort())
    await page.goto(process.env.PALM_URL || 'http://localhost:3000')
    await page.click('#lib-close')
    await page.waitForFunction('!library.open')
    console.log(await page.evaluate(async count=>{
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
      const start=performance.now()
      loadState(state)
      viewScale=1;viewX=viewY=0;applyTransform()
      const frame=()=>new Promise(requestAnimationFrame)
      await frame();await frame()
      const open=performance.now()-start
      await writeDraft()
      const times=[],saves=[]
      const t0=performance.now()
      for(let i=0;i<30;i++){
        const t=performance.now()
        viewX=-i*18;applyTransform()
        times.push(performance.now()-t)
        await frame()
      }
      const fps=30000/(performance.now()-t0)
      for(let i=0;i<7;i++){
        nodes.n1.text='Teste '+i
        const t=performance.now()
        if(!await writeDraft())throw Error('Falha ao salvar')
        saves.push(performance.now()-t)
      }
      const median=a=>+a.sort((a,b)=>a-b)[Math.floor(a.length/2)].toFixed(2)
      return {count,open:Math.round(open),fps:Math.round(fps),render:median(times),save:median(saves)}
    },count))
    await page.close()
  }
} finally {await browser.close()}
