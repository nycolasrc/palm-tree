import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import os from 'node:os'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
console.log(os.cpus()[0].model,browser.version())
try {
  for(const type of ['texto','repetidas','únicas']){
    const page=await browser.newPage()
    await page.route('https://**',r=>r.abort())
    await page.goto(process.env.PALM_URL||'http://localhost:3000')
    await page.click('#lib-close')
    await page.waitForFunction('!library.open')
    const result=await page.evaluate(async type=>{
      const c=document.createElement('canvas')
      c.width=c.height=384
      let seed=7
      const ctx=c.getContext('2d'),pixels=ctx.createImageData(384,384)
      function image(){
        for(let i=0;i<pixels.data.length;i++)pixels.data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
        ctx.putImageData(pixels,0,0)
        return c.toDataURL()
      }
      const state=JSON.parse(initialTree)
      for(let i=1;i<=400;i++)state.nodes['n'+i]={...state.nodes.n1,id:'n'+i,x:i*200,y:0,text:'Teste '.repeat(20)}
      state.nodeIdCounter=401
      for(let i=0;i<8&&type!=='texto';i++)state.bgImages.push({id:'img'+i,x:i*200,y:200,w:100,h:100,layer:'base',opacity:100,
        src:i&&type==='repetidas'?state.bgImages[0].src:image()})
      state.bgImageCounter=9
      loadState(state)
      const now=()=>performance.now()
      let snaps=0,snapshotMs=0,packMs=0,dbMs=0
      const snap=_snapshotNow,pack=PalmCore.packDraft,commit=PalmCore.commitProject
      const capture=PalmCore.captureDraft
      if(capture)PalmCore.captureDraft=(...args)=>{const t=now(),v=capture(...args);snaps++;snapshotMs+=now()-t;return v}
      _snapshotNow=()=>{const t=now(),v=snap();snaps++;snapshotMs+=now()-t;return v}
      PalmCore.packDraft=(...args)=>{const t=now(),v=pack(...args);packMs+=now()-t;return v}
      PalmCore.commitProject=async(...args)=>{const t=now(),v=await commit(...args);dbMs+=now()-t;return v}
      if(!await writeDraft())throw Error(draftIndicator.title)
      const mini=document.createElement('canvas'),start=now()
      await drawMiniature(mini,JSON.parse(draftState))
      const miniature=now()-start
      const samples=[]
      for(let i=0;i<22;i++){
        snaps=snapshotMs=packMs=dbMs=0
        const t=now()
        nodes.n1.text='Edição '+i
        scheduleDraft()
        const scheduled=now()
        const saved=writeDraft(),sync=now()-t
        if(!await saved)throw Error(draftIndicator.title)
        if(i>=2)samples.push([scheduled-t,snapshotMs,packMs,dbMs,sync,now()-t,snaps])
      }
      const agg=p=>samples[0].map((_,i)=>+samples.map(s=>s[i]).sort((a,b)=>a-b)[Math.ceil(samples.length*p)-1].toFixed(2))
      return {type,miniature:+miniature.toFixed(1),median:agg(.5),p95:agg(.95),expected:_snapshotNow()}
    },type)
    await page.reload()
    await page.click('#lib-close')
    const restored=await page.evaluate('_snapshotNow()')
    if(restored!==result.expected)throw Error('Conteúdo diferente após recarga')
    delete result.expected
    console.log(JSON.stringify(result))
    await page.close()
  }
}finally{await browser.close()}
