import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test.beforeEach(async ({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
})

test('monitor opcional atualiza medições e lembra a escolha',async({page})=>{
  const panel=page.locator('#perf-panel')
  await expect(panel).toBeHidden()
  await page.click('#more-button')
  await page.check('#perf-toggle')
  await page.evaluate("nodes.n1.text='Medição';applyTransform();writeDraft()")
  await expect(panel.locator('output')).toHaveCount(8)
  await expect(panel.locator('output').first()).toHaveText(/^\d+$/)
  await expect(panel.locator('output').nth(6)).toContainText('ms')
  await page.reload()
  await page.click('#lib-close')
  await expect(panel).toBeVisible()
  await panel.locator('button').click()
  await expect(panel).toBeHidden()
})

test('câmera omite itens distantes e mantém fios que cruzam a tela',async({page})=>{
  await page.evaluate(`{
    viewX=viewY=0; viewScale=1
    const a=createNode(-1500,200), b=createNode(3000,200), c=createNode(3500,200)
    addWire(a,'right',b,'left')
    addWire(b,'right',c,'left')
    pencilDrawings.push({layer:activeLayer,points:[[3000,350],[3200,350]],size:4,color:'#fff'})
    renderWires();applyTransform()
  }`)
  await expect(page.locator('#n3')).toHaveClass(/offscreen/)
  await expect(page.locator('#w1')).toHaveCSS('visibility','visible')
  // Horizontal SVG paths have zero box height. Check the actual hit area.
  expect(await page.evaluate(`(()=>{
    const path=document.getElementById('w1')
    const {x,y}=path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM())
    return document.elementsFromPoint(x,y).some(el=>el.dataset.wireId==='1')
  })()`)).toBe(true)
  await expect(page.locator('#w2').locator('..')).toHaveClass(/offscreen/)
  await expect(page.locator('.ink-plane')).toHaveCount(0)
  await page.evaluate('viewX=-2800;applyTransform()')
  await expect(page.locator('#n3')).toBeVisible()
  await expect(page.locator('#w2')).toHaveCSS('visibility','visible')
  await expect(page.locator('.ink-plane')).toHaveCount(1)
  expect(await page.evaluate('treeBounds().minX')).toBeLessThan(-1000)
})

test('edições de texto reutilizam imagens, com recarga, histórico e backup íntegros',async({page})=>{
  const writes=await page.evaluate(`(async()=>{
    let count=0
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(value,key) {
      if(String(key).startsWith('images:'))count++
      return put.call(this,value,key)
    }
    const c=document.createElement('canvas')
    c.width=c.height=16
    const src=c.toDataURL()
    bgImages.push({layer:activeLayer,id:'img1',src,originalSrc:src,x:5000,y:100,w:50,h:50,opacity:100})
    bgImageCounter=2
    renderBgImage('img1')
    await writeDraft()
    protectTree('Teste')
    nodes.n1.text='Editado'
    await writeDraft()
    nodes.n1.text+='!'
    await writeDraft()
    return count
  })()`)
  expect(writes).toBe(1)
  await expect(page.locator('#img1')).toHaveClass(/offscreen/)
  await page.reload()
  await page.click('#lib-close')
  expect(await page.evaluate('nodes.n1.text')).toBe('Editado!')
  const src=await page.evaluate<string>('bgImages[0].src')
  expect(src).toMatch(/^data:image/)
  expect(await page.evaluate('JSON.parse(activeProject.history[0].data).bgImages[0].originalSrc')).toBe(src)
  await page.click('#library-open')
  await page.click('#lib-files summary')
  const download=page.waitForEvent('download')
  await page.click('#lib-backup')
  const backup=JSON.parse(await readFile(await (await download).path(),'utf8'))
  expect(JSON.parse(backup.projects[0].data).bgImages[0].src).toBe(src)
  expect(backup.projects[0].assetCount).toBeUndefined()
})

test('migra imagem embutida e reverte a gravação inteira em caso de falha',async({page})=>{
  const result=await page.evaluate(`(async()=>{
    const canvas=document.createElement('canvas')
    const src=canvas.toDataURL()
    const doc=JSON.parse(initialTree)
    doc.bgImages=[{id:'img1',layer:'base',x:0,y:0,w:10,h:10,src}]
    const legacy=makeTree('Antiga',JSON.stringify(doc))
    await commitProject(legacy,0,true)
    activateTree(legacy)
    nodes.n1.text='Salvo'
    if(!await writeDraft()) throw Error('Falha ao migrar')
    const key=projectKey(activeProject.id)
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(value,k) {
      const result=put.call(this,value,k)
      if(k===key) this.transaction.abort()
      return result
    }
    canvas.width=1
    bgImages[0].src=canvas.toDataURL()
    nodes.n1.text='Pendente'
    const saved=await writeDraft()
    IDBObjectStore.prototype.put=put
    const prior=JSON.parse((await readKey(key)).data)
    const retry=await writeDraft()
    const next=JSON.parse((await readKey(key)).data)
    return [saved,prior.nodes.n1.text,prior.bgImages[0].src===src,retry,next.nodes.n1.text,
      next.bgImages[0].src===bgImages[0].src]
  })()`)
  expect(result).toEqual([false,'Salvo',true,true,'Pendente',true])
})

test('libera imagens distantes, recarrega na câmera e no exportador',async({page})=>{
  await page.evaluate(`{
    const src=document.createElement('canvas').toDataURL()
    bgImages.push({id:'img1',src,layer:activeLayer,x:5000,y:100,w:80,h:80,opacity:100})
    viewScale=1;viewX=viewY=0;renderBgImage('img1');applyTransform()
  }`)
  const img=page.locator('#img1 img')
  await expect(img).not.toHaveAttribute('src',/data:/)
  await page.evaluate('prepareExportAssets()')
  expect(await img.evaluate((e:HTMLImageElement)=>e.naturalWidth)).toBeGreaterThan(0)
  await page.evaluate('releaseExportAssets()')
  await expect(img).not.toHaveAttribute('src',/data:/)
  await page.evaluate('viewX=-4800;applyTransform()')
  await expect(img).toHaveAttribute('src',/data:/)
  await page.evaluate('viewX=0;applyTransform()')
  await expect(img).not.toHaveAttribute('src',/data:/)
})

test('grade fracionária mantém os pontos alinhados durante o deslocamento',async({page})=>{
  const samples=await page.evaluate(`(()=>{
    pattern.value='dots'
    gridSize=20
    adaptiveGrid=false;gridOpacity=100
    viewScale=.333
    viewX=-14.25
    viewY=9.25
    drawGrid()
    const alpha=(x,y)=>gridCtx.getImageData(x,y,1,1).data[3]
    return [alpha(5,2),alpha(72,69),alpha(75,72)]
  })()`) as number[]
  expect(samples[0]).toBeGreaterThan(100)
  expect(samples[1]).toBeGreaterThan(100)
  expect(samples[2]).toBe(0)
})

test('guias reaproveitam elementos e mantêm as medidas dentro da tela',async({page})=>{
  await page.setViewportSize({width:390,height:650})
  const result=await page.evaluate(`(()=>{
    viewX=viewY=0;viewScale=1;applyTransform()
    const e={clientX:389,clientY:649}
    treeGuides=[{axis:'x',position:100}]
    const move=extra=>smartMove([],1,0,{...e,...extra},1,0,{x:100,y:80,w:50,h:50})
    move()
    const line=precisionOverlay.querySelector('.x')
    move()
    const reused=line && line===precisionOverlay.querySelector('.x')
    const bypass=move({ctrlKey:true})[0]===1 && !precisionOverlay.childElementCount
    move()
    const back=line?.isConnected
    showMeasure(e,'10 px')
    const text=measureLabel.firstChild
    showMeasure(e,'↔ 25 px · ↕ 70 px')
    const r=measureLabel.getBoundingClientRect()
    const fits=r.x>0 && r.y>0 && r.right<=innerWidth-7 && r.bottom<=innerHeight-7
    endPrecisionGesture()
    return {reused,bypass,back,fits,same:text===measureLabel.firstChild,hidden:measureLabel.hidden}
  })()`)
  expect(result).toEqual({reused:true,bypass:true,back:true,fits:true,same:true,hidden:true})
})

test('mover o nó preserva setas e rótulos e atualiza a geometria',async({page})=>{
  const result=await page.evaluate(`(()=>{
    moveNode('n1',50,200)
    const to=createNode(650,200)
    const w={id:wireIdCounter++,from:'n1',to,fromSide:'right',toSide:'left',direction:'both',dashed:true,label:'Conexão'}
    wires.push(w)
    renderWires()
    const {group,path}=wireViews.get(w.id)
    const [a,b,label]=[...group.children].slice(2)
    const d=a.getAttribute('d'),y=label.getAttribute('y')
    nodes.n1.y+=130
    refreshWireGeometry(['n1'])
    const kept=a===group.children[2]&&b===group.children[3]&&label===group.children[4]
    const moved=d!==a.getAttribute('d')&&y!==label.getAttribute('y')&&path.getAttribute('d')===vectorPath(w)
    delete w.direction
    nodes.n1.y+=10
    refreshWireGeometry(['n1'])
    const clean=group.children.length===3&&!path.shaftPattern&&group.lastChild.textContent===w.label
    delete w.label
    nodes.n1.y+=10
    refreshWireGeometry(['n1'])
    return {kept,moved,clean,count:group.children.length}
  })()`)
  expect(result).toEqual({kept:true,moved:true,clean:true,count:2})
})

test('zoom adia efeitos e só repinta a camada de desenho quando necessário',async({page})=>{
  const clears=await page.evaluate(`(()=>{
    document.documentElement.dataset.theme='terminal'
    applyTransform()
    let count=0
    const clear=drawCtx.clearRect.bind(drawCtx)
    drawCtx.clearRect=(...args)=>{count++;clear(...args)}
    viewScale=1.2;applyTransform()
    const idle=count,zoom=transformRoot.classList.contains('zooming')
    pencilDrawings.push({layer:activeLayer,points:[[100,100],[160,150]],size:4,color:'#fff'})
    viewScale=1.4;applyTransform()
    pencilDrawings.pop();redrawAllStrokes()
    return {idle,count,zoom,removed:!transformRoot.querySelector('.ink-plane')}
  })()`)
  expect(clears).toEqual({idle:0,count:2,zoom:true,removed:true})
  await expect(page.locator('#transform-root')).not.toHaveClass(/zooming/)
})
