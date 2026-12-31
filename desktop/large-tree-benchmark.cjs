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
 console.log(JSON.stringify(await p.evaluate(async()=>{
   const orig=projects,search=libEl('lib-search'),rows=[]
   const state=JSON.parse(initialTree),model=state.nodes.n1
   for(let i=1;i<=200;i++)state.nodes['n'+i]={...model,id:'n'+i,x:i*220,text:'Pesquisa de inspiração '+i}
   const data=JSON.stringify(state)
   for(const count of [100,500,1000]){
     const times=[]
     for(let trial=0;trial<3;trial++){
       projects=Array.from({length:count},(_,i)=>({...orig[0],id:'bench'+i,name:'Tree '+i,data}))
       const query=async()=>{
         const items=libEl('lib-items')
         search.value='nenhuma correspondência'
         const t=performance.now()
         drawLibrary()
         const sync=performance.now()-t
         // The first paint can now precede completion of the content scan.
         if(items.getAttribute('aria-busy')==='true')await new Promise(resolve=>{
           const observer=new MutationObserver(()=>{
             if(items.getAttribute('aria-busy')==='true')return
             observer.disconnect()
             resolve()
           })
           observer.observe(items,{attributes:true,attributeFilter:['aria-busy']})
         })
         if(!items.textContent.includes('Nenhuma Tree encontrada'))throw Error('Busca incompleta')
         return {sync:+sync.toFixed(1),total:+(performance.now()-t).toFixed(1)}
       }
       times.push([await query(),await query()])
     }
     rows.push({count,chars:data.length,times})
   }
   // Account for the cost of clearing an already rendered list. Both
   // versions get the same one-second pause after the last card appears.
   const compact=[],view=preferences.view
   const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   preferences.view='compact';applyLayout()
   const items=libEl('lib-items')
   for(let trial=0;trial<3;trial++){
     projects=Array.from({length:1000},(_,i)=>({...orig[0],id:'bench'+i,name:'Tree '+i,data}))
     search.value=''
     drawLibrary()
     for(let i=0;i<240&&items.childElementCount!==1000;i++)await frame()
     if(items.childElementCount!==1000)throw Error('Lista incompleta')
     await new Promise(resolve=>setTimeout(resolve,1000))
     const indexed=projects.filter(row=>searchIndex.has(row)).length
     const t=performance.now()
     search.value='nenhuma correspondência'
     search.dispatchEvent(new Event('input'))
     const sync=performance.now()-t
     while(items.getAttribute('aria-busy')==='true')await frame()
     if(!items.textContent.includes('Nenhuma Tree encontrada'))throw Error('Busca incompleta')
     compact.push({indexed,sync:+sync.toFixed(1),total:+(performance.now()-t).toFixed(1)})
   }
   preferences.view=view;applyLayout()
   projects=orig;search.value='';drawLibrary()
   return {search:rows,compact}
 })))
 await p.click('#lib-close')
 await p.waitForSelector('#library',{state:'hidden'})
 await p.bringToFront()
 console.log(await p.evaluate(()=>({size:[innerWidth,innerHeight],engine:navigator.userAgent})))
 for(const mode of ['base','local','cross','images','ink','mixed','base']){
 const result=await p.evaluate(async mode=>{
 const state=JSON.parse(initialTree),model=state.nodes.n1
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const now=()=>performance.now()
 const N=600
 state.bgImages=[];state.pencilDrawings=[];state.wires=[]
 for(let i=0;i<N;i++){
   const id='n'+(i+1),x=i%30*270,y=Math.floor(i/30)*170
   state.nodes[id]={...model,id,x,y,text:'Plano de criação '+i}
   if(mode!=='base'&&i%30!==29){
     const dest=mode==='cross'?((i+315)%N)+1:i+2
     state.wires.push({id:state.wires.length+1,from:id,fromSide:'right',to:'n'+dest,toSide:'left'})
   }
   if(['mixed','images','ink'].includes(mode)){
     if(mode!=='images')state.pencilDrawings.push({layer:state.activeLayer,points:Array.from({length:40},(_,j)=>[x+j*4,y+115+Math.sin(j*.3)*10]),size:4,color:'#fff'})
     if(mode!=='ink'&&i%5===0){
       const c=document.createElement('canvas');c.width=512;c.height=320
       const ctx=c.getContext('2d');ctx.fillStyle='hsl('+i+' 48% 50%)';ctx.fillRect(0,0,512,320);ctx.fillStyle='#fff';ctx.font='42px sans-serif';ctx.fillText('Teste '+i,40,90)
       state.bgImages.push({id:'img'+(i/5+1),layer:state.activeLayer,src:c.toDataURL('image/jpeg',.85),x:x+160,y:y+80,w:110,h:68,opacity:100})
     }
   }
 }
 state.nodeIdCounter=N+1;state.wireIdCounter=state.wires.length+1
 viewX=viewY=0;viewScale=1
 const start=now()
 loadState(state);applyTransform()
 const load=Math.round(now()-start)
 await frame();await frame()
 const out={mode,load,counts:[Object.keys(nodes).length,wires.length,bgImages.length,pencilDrawings.length]}
 for(const action of ['pan','overview','zoom']){
   viewX=viewY=0;viewScale=action==='overview'?.2:1;applyTransform()
   await new Promise(r=>setTimeout(r,400))
   const samples=[],cpu=[]
   await frame()
   let prev=now()
   for(let i=1;i<=60;i++){
     const t=now()
     const k=i<=30?i:60-i
     if(action==='zoom')viewScale=1-.8*k/30
     else {viewX=-k*28;viewY=-k*12}
     applyTransform();cpu.push(now()-t)
     await frame()
     const last=now();samples.push(last-prev);prev=last
   }
   const q=(a,f)=>+a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*f)-1].toFixed(1)
   out[action]={median:q(samples,.5),p95:q(samples,.95),max:q(samples,1),slow:samples.filter(v=>v>50).length,js95:q(cpu,.95),mounted:transformRoot.querySelectorAll('.node').length}
 }
 out.history=[]
 for(let j=0;j<5;j++){
   await frame()
   const a=now()
   saveUndo()
   const b=now()
   const before=nodes.n1.text
   nodes.n1.text+='!'
   undo()
   const c=now()
   if(nodes.n1.text!==before)throw Error('Falha ao desfazer')
   await frame();await frame()
   const d=now()
   redo()
   const e=now()
   if(nodes.n1.text!==before+'!')throw Error('Falha ao refazer')
   await frame();await frame()
   out.history.push([b-a,c-b,e-d].map(v=>+v.toFixed(1)))
 }
 return out
 },mode)
 console.log(JSON.stringify(result))
 }
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
