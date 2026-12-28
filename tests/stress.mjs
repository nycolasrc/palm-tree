// Synthetic profiles only. Each case gets a fresh IndexedDB.
import {launch,board} from './load-tools.mjs'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

function memoryGuard(){
  const root='/sys/fs/cgroup/memory.'
  if(!existsSync(root+'max'))return
  const limit=Number(readFileSync(root+'max','utf8'))
  const used=Number(readFileSync(root+'current','utf8'))
  if(used>limit*.8)throw Error('Interrompido acima de 80% da memória do ambiente')
}

async function build({count,dense}){
  const state=JSON.parse(initialTree)
  const template=state.nodes.n1
  const cols=20
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')
  const cell=text=>({text,calc:text.startsWith('='),align:'left',bg:'#24262e'})
  state.pageBook={pages:[],shows:[]}
  const groupCount=Math.ceil(count/400)
  for(let i=0;i<count;i++){
    const x=(i%cols)*(dense?55:250),y=Math.floor(i/cols)*(dense?42:160)
    const id='n'+(i+1)
    const n=state.nodes[id]={...template,id,x,y,text:'Item '+(i+1)}
    if(i%cols)state.wires.push({id:i,from:'n'+i,to:id,fromSide:'right',toSide:'left'})
    if(i%100<4)n.group='grupo'+Math.floor(i/100)
    if(i%5===0)state.pencilDrawings.push({layer:'base',size:3,color:'#888',
      points:Array.from({length:90},(_,j)=>[x+j,y+90+Math.sin(j/6)*10])})
    if(i%100===0){
      ctx.fillStyle='hsl('+i/100*137.5+' 65% 52%)'
      ctx.fillRect(0,0,96,96)
      ctx.fillStyle='white'
      ctx.fillText(String(i),15,48)
      state.bgImages.push({id:'img'+i,layer:'base',src:canvas.toDataURL(),w:96,h:96,x,y:y+70,zIndex:i+1,opacity:100})
    }
    if(i%400===0){
      state.pageBook.pages.push({id:'p'+i,name:'Folha '+i,x,y,width:1080,height:720,mode:'Livre',fill:'transparent',border:'#55bb88'})
      Object.assign(n,{w:192,h:72,sheet:{name:'Dados'+i,w:[96,96],h:[36,36],header:false,spans:[],
        rows:[[cell('Janeiro'),cell('7')],[cell('Março'),cell('=B1*2')]]}})
    }
    if(i%400===1)Object.assign(n,{w:220,h:130,chart:{source:'n'+i,type:'columns',title:'Vendas',header:false,labels:true}})
  }
  const cards=Object.values(state.nodes)
  const sheets=cards.filter(n=>n.sheet).length,charts=cards.filter(n=>n.chart).length
  if(cards.length!==count || sheets!==groupCount || charts!==groupCount ||
      cards.filter(n=>n.group).length!==4*Math.ceil(count/100))throw Error('Composição inválida')
  const start=performance.now()
  loadState(validateTree(state))
  viewX=viewY=0;viewScale=1
  applyTransform()
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  const openMs=Math.round(performance.now()-start)
  if(GridMath.calculate(nodes.n1.sheet.rows)[1][1]!=='14'||!document.querySelector('.tree-chart'))throw Error('Dados ausentes')
  const saveStart=performance.now()
  scheduleDraft()
  if(!await writeDraft())throw Error('Falha na gravação')
  const saveMs=Math.round(performance.now()-saveStart)
  return {openMs,saveMs,count,dense,wires:wires.length,strokes:pencilDrawings.length,
    images:bgImages.length,groups:new Set(Object.values(nodes).map(n=>n.group).filter(Boolean)).size,
    sheets,charts,pages:pageBook.pages.length}
}

async function navigate(vertical=false){
  const intervals=[],sync=[]
  const frame=()=>new Promise(requestAnimationFrame)
  let previous=await frame()
  for(let i=0;i<60;i++){
    const start=performance.now()
    const shift=-18*Math.min(i,59-i)
    viewX=vertical?0:shift
    viewY=vertical?shift:0
    applyTransform()
    sync.push(performance.now()-start)
    const now=await frame()
    intervals.push(now-previous)
    previous=now
  }
  const fps=60000/intervals.reduce((a,b)=>a+b)
  const sorted=intervals.sort((a,b)=>a-b)
  return {fps:+fps.toFixed(1),p95Ms:+sorted[56].toFixed(1),over50:sorted.filter(t=>t>50).length,
    syncMs:+sync.sort((a,b)=>a-b)[29].toFixed(2),mountedWires:document.querySelectorAll('.wire').length}
}

async function images(unique){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=384
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(384,384)
  const files=[]
  let seed=7,blob
  for(let i=0;i<12;i++){
    if(!blob||unique){
      for(let j=0;j<pixels.data.length;j++)pixels.data[j]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
      ctx.putImageData(pixels,0,0)
      blob=await new Promise(r=>canvas.toBlob(r))
    }
    files.push(new File([blob],i+'.png',{type:'image/png'}))
  }
  const start=performance.now()
  await insertBoardImages(files,{x:0,y:0})
  const selected=performance.now()
  if(selectedBgImageIds.size!==files.length||!await writeDraft())throw Error('Lote incompleto')
  return {unique,selectionMs:Math.round(selected-start),saveMs:Math.round(performance.now()-selected)}
}

// Diagnostics run separately. Durations overlap across tasks and threads.
async function profile(page){
  const cdp=await page.context().newCDPSession(page)
  const events=new Map()
  const focus=new Set(['UpdateLayoutTree','Layout','PrePaint','Paint','Layerize','Commit','RasterTask',
    'FireAnimationFrame','HitTest','ComputeIntersections','UpdateLayerTree','CompositeLayers','AnimationFrame::Render'])
  cdp.on('Tracing.dataCollected',({value})=>{
    for(const e of value){
      if(!focus.has(e.name)||e.ph!=='X'||!Number.isFinite(e.dur))continue
      events.set(e.name,(events.get(e.name)||0)+e.dur)
    }
  })
  await cdp.send('Tracing.start',{categories:'devtools.timeline,blink,cc',transferMode:'ReportEvents'})
  const run=await page.evaluate(navigate,vertical)
  const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
  await cdp.send('Tracing.end')
  const {dataLossOccurred}=await done
  await cdp.detach()
  assert.ok(!dataLossOccurred)
  const msPerFrame=Object.fromEntries([...events].map(([key,total])=>[key,+(total/60000).toFixed(2)]))
  return {run,msPerFrame}
}

const vertical=process.env.PALM_VERTICAL==='1'
const samples=Number(process.env.PALM_SAMPLES||5)
const counts=(process.env.PALM_COUNTS||'20,120,400,1000,5000,10000').split(',').map(Number)
assert.ok(Number.isInteger(samples) && samples>0)
assert.ok(counts.every(n=>Number.isInteger(n) && n>=20 && n<=10000 && n%20===0))
const browser=await launch()
try {
  for(const count of counts)for(const dense of [false,true]){
    memoryGuard()
    const {page,memory}=await board(browser)
    const stats=await page.evaluate(build,{count,dense})
    await page.evaluate(navigate,vertical)
    if(process.env.PALM_PROBE){
      // Diagnostic only. All modified nodes lie beyond the entire camera path.
      // Discard this isolated context without persisting or reusing the DOM.
      for(const mode of ['base','unobserve','detach']){
        const affected=await page.evaluate(mode=>{
          const far=Object.values(nodes).filter(n=>n.y>1600 && document.getElementById(n.id))
          if(mode!=='base')for(const n of far){
            const el=document.getElementById(n.id)
            viewportWatcher.unobserve(el)
            if(mode==='detach')el.remove()
          }
          return far.length
        },mode)
        await page.evaluate(navigate,vertical)
        const runs=[]
        for(let i=0;i<samples;i++){
          memoryGuard()
          runs.push(await page.evaluate(navigate,vertical))
        }
        console.log(JSON.stringify({count,dense,mode,affected,runs}))
      }
      await page.context().close()
      continue
    }
    if(process.env.PALM_TRACE){
      console.log(JSON.stringify({...stats,trace:await profile(page)}))
      await page.context().close()
      continue
    }
    const runs=[]
    for(let i=0;i<samples;i++){
      memoryGuard()
      runs.push(await page.evaluate(navigate,vertical))
    }
    const mem=await memory()
    await page.reload({timeout:120000})
    await page.click('#lib-close',{timeout:120000})
    assert.deepEqual(await page.evaluate(`[Object.keys(nodes).length,wires.length,pencilDrawings.length,bgImages.length,
      pageBook.pages.length,GridMath.calculate(nodes.n1.sheet.rows)[1][1],nodes.n2.chart.source]`),
      [count,stats.wires,stats.strokes,stats.images,stats.pages,'14','n1'])
    console.log(JSON.stringify({...stats,vertical,...mem,runs,reopened:await memory()}))
    await page.context().close()
  }
  for(const unique of (vertical||process.env.PALM_PROBE||process.env.PALM_TRACE)?[]:[false,true])for(let i=-1;i<samples;i++){
    memoryGuard()
    const {page,memory}=await board(browser)
    const stats=await page.evaluate(images,unique)
    const mem=await memory()
    const start=performance.now()
    await page.reload()
    await page.click('#lib-close')
    const reopenMs=Math.round(performance.now()-start)
    assert.deepEqual(await page.evaluate('[bgImages.length,new Set(bgImages.map(i=>i.src)).size]'),[12,unique?12:1])
    const reopened=await memory()
    if(i>=0)console.log(JSON.stringify({...stats,...mem,reopenMs,reopened}))
    await page.context().close()
  }
}finally{await browser.close()}
