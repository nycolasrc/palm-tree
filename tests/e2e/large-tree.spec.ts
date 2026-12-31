import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
  await page.evaluate('viewScale=1;viewX=viewY=0;applyTransform()')
})

test('zoom reutiliza os contornos, mantém a largura do marcador e invalida alterações',async({page})=>{
  const result=await page.evaluate(`(()=>{
    const marker={layer:activeLayer,points:[[40,50],[100,50]],size:8,color:'#fff',style:'marker'}
    pencilDrawings=['gel','spray','brush'].map((style,i)=>({...marker,style,points:[[20,100+i*30],[140,110+i*30]]}))
    pencilDrawings.push(marker)
    redrawAllStrokes()
    const paths=pencilDrawings.map(s=>strokeCache.get(s.points).path)
    for(const scale of [.5,1.5,2]){viewScale=scale;applyTransform()}
    const same=pencilDrawings.every((s,i)=>strokeCache.get(s.points).path===paths[i])
    const ctx=document.querySelector('.ink-plane').getContext('2d')
    const pixel=y=>ctx.getImageData(120,y,1,1).data[3]>0
    const pixels=[pixel(100),pixel(106),pixel(111)]
    marker.size=14
    redrawAllStrokes()
    return [same,...pixels,pixel(111),strokeCache.get(marker.points).path!==paths.at(-1)]
  })()`)
  expect(result).toEqual([true,true,true,false,true,true])
})

test('histórico local preserva elementos independentes e atualiza as conexões',async({page})=>{
  const result=await page.evaluate(`(()=>{
    const id=createNode(500,160)
    addWire('n1','right',id,'left')
    const other=document.getElementById(id),path=wirePath(1)
    const before=_snapshotNow()
    saveUndo()
    nodes.n1.x+=70
    nodes.n1.text='Edição com acentuação'
    renderNode('n1');refreshWireGeometry(['n1'])
    const after=_snapshotNow(),d=path.getAttribute('d')
    undo()
    const restored=_snapshotNow()===before&&path.getAttribute('d')!==d
    redo()
    const ok=_snapshotNow()===after&&path.getAttribute('d')===d&&other===document.getElementById(id)&&path===wirePath(1)
    const added=createNode(20,60)
    undo()
    const removed=!nodes[added]&&!document.getElementById(added)
    redo()
    return [restored,ok,removed,!!nodes[added],document.querySelectorAll('#n1').length]
  })()`)
  expect(result).toEqual([true,true,true,true,1])
})

test('imagens adaptam a resolução e preservam original no recorte, exportação e histórico',async({page})=>{
  await page.evaluate(`{
    const c=document.createElement('canvas')
    c.width=1600;c.height=800
    c.getContext('2d').fillRect(0,0,1600,800)
    bgImages.push({id:'img1',src:c.toDataURL(),layer:activeLayer,x:0,y:0,w:180,h:90,opacity:100})
    renderBgImage('img1')
  }`)
  const width=()=>page.locator('#img1 img').evaluate((img:HTMLImageElement)=>img.naturalWidth)
  await expect.poll(width).toBe(256)
  await page.evaluate('viewScale=2;applyTransform()')
  await expect.poll(width).toBe(512)
  await page.evaluate('viewScale=4;applyTransform()')
  await expect.poll(width).toBe(1600)
  await page.evaluate('viewScale=2;applyTransform();viewScale=1;applyTransform()')
  await expect.poll(width).toBe(256)
  expect(await page.evaluate(`(async()=>{
    const before=_snapshotNow()
    await prepareExportAssets()
    try{
      const img=document.querySelector('#img1 img')
      return [img.naturalWidth,img.src===bgImages[0].src,_snapshotNow()===before]
    }finally{releaseExportAssets()}
  })()`)).toEqual([1600,true,true])
  await expect.poll(width).toBe(256)
  await page.evaluate("enterCropMode('img1')")
  await expect.poll(width).toBe(1600)
  await page.evaluate('exitCropMode()')
  await expect.poll(width).toBe(256)
  await page.evaluate("saveUndo();nodes.n1.text='alterado';renderNode('n1');undo()")
  expect(await width()).toBe(256)
  expect(await page.evaluate("JSON.parse(_snapshotNow()).bgImages[0].src===bgImages[0].src")).toBe(true)
})

test('a prévia antiga não substitui uma imagem nova ou uma Tree reaberta',async({page})=>{
  await page.evaluate(`{
    const c=document.createElement('canvas')
    c.width=2048;c.height=1024
    const original=HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob=function(done,...args){
      HTMLCanvasElement.prototype.toBlob=original
      original.call(this,blob=>{window.finishPreview=()=>done(blob)},...args)
    }
    bgImages.push({id:'img1',src:c.toDataURL('image/jpeg'),layer:activeLayer,x:10,y:20,w:120,h:60,opacity:100})
    renderBgImage('img1')
  }`)
  await page.waitForFunction('!!window.finishPreview')
  await page.evaluate(`{
    saveUndo()
    const c=document.createElement('canvas')
    c.width=480;c.height=240
    bgImages[0].src=c.toDataURL()
    renderBgImage('img1')
    window.finishPreview()
  }`)
  const width=()=>page.locator('#img1 img').evaluate((img:HTMLImageElement)=>img.naturalWidth)
  await expect.poll(width).toBe(480)
  await page.evaluate('undo()')
  await expect.poll(width).toBe(256)
  await page.evaluate('redo()')
  await expect.poll(width).toBe(480)
  await page.evaluate('writeDraft(true)')
  await page.reload()
  await page.click('#lib-close')
  await expect.poll(width).toBe(480)
})

test('histórico de nós distantes mantém a ordem, o texto e a edição após voltar',async({page})=>{
  await page.evaluate(`{
    const s=JSON.parse(initialTree),model=s.nodes.n1
    for(let i=1;i<=300;i++){
      const id='n'+i
      s.nodes[id]={...model,id,x:i*250,y:100,text:'Antes '+i}
    }
    s.nodeIdCounter=301
    loadState(s);applyTransform()
    saveUndo()
    nodes.n300.text='Depois'
    renderNode('n300')
    applyTransform()
    undo()
    viewX=-300*250+100
    applyTransform()
  }`)
  const text=page.locator('#n300 .node-text')
  await expect(text).toHaveText('Antes 300')
  await page.evaluate('redo()')
  await expect(text).toHaveText('Depois')
  await text.fill('Novo valor')
  expect(await page.evaluate('nodes.n300.text')).toBe('Novo valor')
})
