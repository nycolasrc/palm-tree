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
 const result=await p.evaluate(async()=>{
   const state=JSON.parse(initialTree),base=state.nodes.n1
   const rows=Array.from({length:50},(_,i)=>Array.from({length:50},(_,j)=>({
     text:j?'=A'+(i+1)+'*'+(j+1):String(i+1),calc:j>0,bg:'#24262e',align:'left'
   })))
   state.nodes.n1={...base,x:50,y:120,w:1000,h:950,sheet:{name:'Vendas',spans:[],w:Array(50).fill(80),h:Array(50).fill(38),rows}}
   for(let i=0;i<8;i++){
     const id='n'+(i+2),start=1+i*4
     state.nodes[id]={...base,id,x:200+i*20,y:200,w:440,h:270,
       chart:{source:'n1',type:'columns',labels:false,header:false,range:[0,start,49,start+3]}}
     const badge='n'+(10+i)
     state.nodes[badge]={...base,id:badge,cellLink:{source:'n1',row:0,col:start,max:100,style:'meter'}}
   }
   state.nodeIdCounter=18
   const calculate=GridMath.calculate
   let calls=0
   GridMath.calculate=(...args)=>{calls++;return calculate(...args)}
   const stats=[]
   const frame=()=>new Promise(requestAnimationFrame)
   try{
     for(let i=0;i<9;i++){
       const tree=structuredClone(state)
       calls=0
       let t=performance.now()
       loadState(tree)
       const mount=performance.now()-t,initial=calls
       Sheets.refreshLinks(true);Sheets.flushLinks()
       await frame();await frame()
       calls=0
       nodes.n1.sheet.rows[0][0].text=String(70+i)
       t=performance.now()
       Sheets.flushLinks()
       const update=performance.now()-t,refreshCalls=calls
       for(let j=0;j<8;j++){
         const expected=(70+i)*(2+j*4)
         const chart=document.querySelector('#n'+(j+2)+' .tree-chart')
         const badge=document.querySelector('#n'+(j+10)+' .cell-link')
         if(chart.chartModel.points[0].values[0]!==expected||badge.textContent!==String(expected))throw Error('Dados divergentes')
       }
       const canvas=document.querySelector('#n1 .sheet-preview')
       const point={button:0,clientX:5,clientY:5,offsetX:5,offsetY:5,preventDefault(){},stopPropagation(){}}
       canvas.onmousedown(point);canvas.onclick(point)
       const field=document.querySelector('#n1 .cell-editor')
       const type=value=>{field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}))}
       type('8')
       t=performance.now()
       type('80')
       const input=performance.now()-t
       if(nodes.n1.sheet.rows[0][0].text!=='80')throw Error('Edição não registrada')
       Sheets.finish()
       if(i>=2)stats.push([mount,update,initial,refreshCalls,input])
     }
   }finally{GridMath.calculate=calculate}
   const median=stats[0].map((_,j)=>stats.map(row=>row[j]).sort((a,b)=>a-b)[3])
   return {mountMs:+median[0].toFixed(1),updateMs:+median[1].toFixed(1),mountCalls:median[2],updateCalls:median[3],inputMs:+median[4].toFixed(1)}
 })
 console.log(result)
 }finally{await p.desktopApp.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
