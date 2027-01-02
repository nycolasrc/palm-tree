import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1&theme=space')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open && !busy && !!activeProject')
  await page.evaluate(`(()=>{
    viewX=viewY=0;viewScale=1;applyTransform()
    Object.assign(nodes.n1,{x:240,y:230});renderNode('n1')
    createNode(640,230)
    wires.push({id:wireIdCounter++,from:'n1',to:'n2',fromSide:'right',toSide:'left'})
    renderWires()
  })()`)
})

test('Retângulo atualiza uma vez por quadro e reaproveita a seleção',async({page})=>{
  await page.mouse.move(90,155)
  await page.mouse.down()
  const counts=await page.evaluate(`(async()=>{
    const status=updateStatus,ink=redrawAllStrokes
    let calls=0,draws=0
    updateStatus=()=>{calls++;status()}
    redrawAllStrokes=()=>{draws++;ink()}
    const move=x=>document.dispatchEvent(new MouseEvent('mousemove',{clientX:x,clientY:490,buttons:1,bubbles:true}))
    const result=[]
    for(const x of [850,860,410,150]){
      for(let i=0;i<8;i++)move(x+i)
      await new Promise(requestAnimationFrame)
      result.push([calls,draws,selectedNodeIds.size,selectedWireIds.size])
    }
    document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}))
    result.push([calls,draws])
    return result
  })()`)
  expect(counts).toEqual([[0,0,2,1],[0,0,2,1],[0,0,1,0],[0,0,0,0],[1,0]])
  await page.mouse.up()
})

test('Soltar antes do próximo quadro mantém o último movimento e permite mover os dois nós',async({page})=>{
  await page.mouse.move(90,155)
  await page.mouse.down()
  await page.evaluate(`(()=>{
    for(const x of [330,870])document.dispatchEvent(new MouseEvent('mousemove',{clientX:x,clientY:490,buttons:1,bubbles:true}))
    document.dispatchEvent(new MouseEvent('mouseup',{clientX:870,clientY:490,bubbles:true}))
  })()`)
  await page.mouse.up()
  await expect(page.locator('#sel-rect')).toBeHidden()
  await expect(page.locator('.node.selected')).toHaveCount(2)
  const before=await page.evaluate('[nodes.n1.x,nodes.n2.x]') as number[]
  const box=(await page.locator('#n1').boundingBox())!
  await page.mouse.move(box.x+25,box.y+12)
  await page.mouse.down()
  await page.mouse.move(box.x+105,box.y+52,{steps:4})
  await page.mouse.up()
  const after=await page.evaluate('[nodes.n1.x,nodes.n2.x]') as number[]
  expect(after[0]).toBeGreaterThan(before[0])
  expect(after[1]-before[1]).toBe(after[0]-before[0])
})

test('Grupo misto inclui traço e foto e ignora imagem bloqueada e camada oculta',async({page})=>{
  await page.evaluate(`(()=>{
    nodes.n1.group='g'
    layers.push({id:'hidden',hidden:true,name:'Oculta'})
    nodes.n2.layer='hidden'
    const src=document.createElement('canvas').toDataURL()
    for(const id of ['img1','img2']){
      bgImages.push({id,src,x:500,y:400,w:60,h:60,group:'g',layer:activeLayer,locked:id==='img2',opacity:100})
      renderBgImage(id)
    }
    pencilDrawings.push({group:'g',layer:activeLayer,size:3,color:'#fff',points:[[630,420],[660,440]]})
    redrawAllStrokes()
  })()`)
  await page.mouse.move(90,155)
  await page.mouse.down()
  await page.mouse.move(865,380)
  await expect(page.locator('#img1')).toHaveClass(/img-selected/)
  expect(await page.evaluate('[[...selectedNodeIds],[...selectedBgImageIds],[...selectedStrokeIds],selectedWireIds.size]')).toEqual([['n1'],['img1'],[0],0])
  await page.mouse.move(145,176)
  await page.mouse.up()
  expect(await page.evaluate('selection().length')).toBe(0)
})

test('zoom conserva as guias e alças da curva em escala de tela',async({page})=>{
  expect(await page.evaluate(`(()=>{
    treeGuides=[{axis:'x',position:200}]
    drawCustomGuides()
    selectedWireIds.add(wires[0].id)
    updateStatus()
    const grip=vectorOverlay.querySelector('.vector-grip'),guide=guideLayer.firstChild
    for(const scale of [2,.5,1.25]){
      viewScale=scale;applyTransform()
      if(!guide.isConnected||!grip.isConnected||parseFloat(guide.style.left)!==200*scale||
        Number(grip.getAttribute('r'))*scale!==4)return false
    }
    return true
  })()`)).toBe(true)
})
