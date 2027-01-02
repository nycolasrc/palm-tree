const {_electron}=require('playwright')
// node desktop/small-benchmark.cjs /path/to/palm-tree
// Synthetic JS + layout cost per event, not GPU frame time.
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
;(async()=>{
  if(!process.argv[2])throw Error('Informe o caminho do executável do Palm Tree')
  const profile=mkdtempSync(join(tmpdir(),'palm-small-'))
  const args=['--user-data-dir='+profile]
  if(process.platform==='linux'&&!process.env.DISPLAY)args.push('--ozone-platform=headless')
  const start=Date.now()
  const app=await _electron.launch({executablePath:process.argv[2],args,timeout:15000})
  try{
    const page=await app.firstWindow()
    await page.setViewportSize({width:1440,height:900})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e))
    await page.waitForSelector('#lib-close')
    const libraryMs=Date.now()-start
    await page.click('#lib-close')
    await page.waitForFunction(()=>!library.open && !busy && !!activeProject)
    await page.evaluate(`(()=>{
      viewX=viewY=0;viewScale=1;applyTransform()
      for(let i=0;i<8;i++){
        const id=i===0?'n1':createNode(0,0,null,'',undefined,undefined,undefined,false,true)
        Object.assign(nodes[id],{x:140+i%4*240,y:180+Math.floor(i/4)*220,text:'Palm '+i})
        renderNode(id)
        if(i)wires.push({id:wireIdCounter++,from:'n'+i,to:id,fromSide:'right',toSide:'left',direction:'end'})
      }
      renderWires();clearSelection()
    })()`)
    const metrics=await page.evaluate(`(async()=>{
      const results={size:[innerWidth,innerHeight]}
      const run=async(name,fn)=>{
        const times=[]
        for(let i=0;i<55;i++){
          const start=performance.now()
          fn(i)
          document.body.offsetHeight
          times.push(performance.now()-start)
          if(i%5===4)await new Promise(requestAnimationFrame)
        }
        const sample=times.slice(5).sort((a,b)=>a-b)
        results[name]={median:sample[24],p95:sample[47],mean:sample.reduce((a,b)=>a+b)/50}
        for(const k in results[name])results[name][k]=+results[name][k].toFixed(2)
      }
      const fire=(el,name,x,y)=>el.dispatchEvent(new MouseEvent(name,{buttons:name==='mouseup'?0:1,bubbles:true,clientX:x,clientY:y}))
      await run('pan',i=>{viewX=i*1.5;applyTransform()})
      await run('zoom',i=>{viewScale=1+(i%16)*.012;applyTransform()})
      viewX=0;viewScale=1;applyTransform()
      const card=document.getElementById('n1')
      fire(card,'mousedown',150,190)
      await run('drag',i=>fire(document,'mousemove',150+i,190+i/2))
      fire(document,'mouseup',204,217)
      if(nodes.n1.x===140)throw Error('Drag did not move')
      const snappedX=nodes.n1.x
      snapEnabled=false
      fire(card,'mousedown',204,217)
      await run('freeDrag',i=>fire(document,'mousemove',204-i,217-i/2))
      fire(document,'mouseup',150,190)
      if(nodes.n1.x===snappedX)throw Error('Free drag did not move')
      const field=card.querySelector('.node-text')
      field.contentEditable='true';field.focus()
      await run('type',()=>document.execCommand('insertText',false,'x'))
      if(nodes.n1.text.length<55)throw Error('Text not inserted')
      if(!await writeDraft(true))throw Error('Save failed')
      return results
    })()`)
    if(errors.length)throw errors[0]
    console.log(JSON.stringify({libraryMs,...metrics}))
  }finally{
    await app.evaluate(({app})=>app.exit(0)).catch(()=>{})
    const proc=app.process()
    if(proc.exitCode===null && !proc.signalCode)await new Promise(resolve=>proc.once('exit',resolve))
    rmSync(profile,{recursive:true,force:true,maxRetries:3})
  }
})().catch(e=>{console.error(e);process.exitCode=1})
