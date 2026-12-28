import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
  await page.evaluate(`{
    const s=JSON.parse(initialTree), model=s.nodes.n1
    for(let i=0;i<400;i++){
      const id='n'+(i+1)
      s.nodes[id]={...model,id,x:i%20*250,y:Math.floor(i/20)*200,text:'Texto '+id}
    }
    s.nodeIdCounter=401
    Object.assign(s.nodes.n400,{angle:30,factor:1.2,text:'linha 1\\nlinha 2\\nlinha 3'})
    s.wires=[{id:1,from:'n1',fromSide:'right',to:'n400',toSide:'left'}]
    s.wireIdCounter=2
    viewX=viewY=0;viewScale=1
    loadState(s);applyTransform()
  }`)
})

test('navegação nos dois eixos preserva portas, limites, texto e ordem',async({page})=>{
  const far=page.locator('#n400')
  await expect(far).toHaveCount(0)
  expect(await page.locator('#transform-root .node').count()).toBeLessThan(100)
  const geometry="[getPortPos('n400','left'),itemRect(nodes.n400),treeBounds(),wirePath(1).getAttribute('d')]"
  const original=await page.evaluate(geometry)
  await page.evaluate('viewX=-4500;viewY=-3500;applyTransform()')
  await expect(far).toBeInViewport()
  await expect(far.locator('.node-text')).toContainText('linha 3')
  await expect(far.locator('.port')).toHaveCount(4)
  expect(await page.evaluate(geometry)).toEqual(original)
  await page.evaluate('viewX=viewY=0;applyTransform()')
  await expect(far).toHaveCount(0)
  await page.evaluate('viewScale=.1;applyTransform()')
  await expect(page.locator('#transform-root .node')).toHaveCount(400)
  expect(await page.evaluate("Array.from(transformRoot.querySelectorAll('.node'),n=>n.id)")).toEqual(Array.from({length:400},(_,i)=>'n'+(i+1)))
})

test('grupo selecionado fica disponível e excluir, desfazer e refazer não duplicam nós',async({page})=>{
  await page.evaluate("nodes.n400.group=nodes.n1.group='g';selectNode('n1')")
  await expect(page.locator('#n400.selected')).toHaveCount(1)
  await page.evaluate('deleteSelected();applyTransform()')
  expect(await page.evaluate('Object.keys(nodes).length')).toBe(398)
  await page.evaluate('undo();viewX=-4500;viewY=-3500;applyTransform()')
  await expect(page.locator('#n400')).toHaveCount(1)
  await page.evaluate('redo();applyTransform()')
  await expect(page.locator('#n400')).toHaveCount(0)
  await page.evaluate("loadState(JSON.parse(initialTree));viewX=viewY=0;applyTransform()")
  await expect(page.locator('#transform-root .node')).toHaveCount(1)
})

test('camada alterada fora da câmera e exportação de nó isolado',async({page})=>{
  const tile=`(()=>{
    const c=document.createElement('canvas')
    c.width=500;c.height=400
    renderExportTile(c,4550,3650,1,{only:new Set([nodes.n400]),transparent:true})
    return c.toDataURL()
  })()`
  const before=await page.evaluate(tile)
  await expect(page.locator('#n400')).toHaveCount(0)
  await page.evaluate("organizeChange(()=>{layers.push({id:'b',name:'B',hidden:true});nodes.n400.layer='b'})")
  expect(await page.evaluate(tile)).not.toEqual(before)
  await page.evaluate("organizeChange(()=>{layers[1].hidden=false});viewX=-4500;viewY=-3500;applyTransform()")
  await expect(page.locator('#n400')).toBeVisible()
  expect(await page.evaluate(tile)).toEqual(before)
})

test('redimensionar janela e mover nó distante atualiza a montagem',async({page})=>{
  await expect(page.locator('#n9')).toHaveCount(0)
  await page.setViewportSize({width:2200,height:800})
  await expect(page.locator('#n9')).toBeInViewport()
  await page.evaluate("moveNode('n400',300,200);applyTransform()")
  await expect(page.locator('#n400')).toBeInViewport()
  await page.evaluate("moveNode('n400',10000,10000);applyTransform()")
  await expect(page.locator('#n400')).toHaveCount(0)
})

test('remover o último recorte limpa o nó mesmo fora da câmera',async({page})=>{
  await page.evaluate(`{
    pageBook.pages=[{id:'p',name:'Teste',mode:'Recorte',x:4700,y:3700,width:400,height:400,fill:'transparent',border:'#112233'}]
    pageEditor.reset()
  }`)
  await expect.poll(()=>page.evaluate("nodeViewport.element('n400').hasAttribute('data-page-clip')")).toBe(true)
  await expect(page.locator('#n400')).toHaveCount(0)
  await page.evaluate("pageBook.pages[0].mode='Livre';pageEditor.reset()")
  await expect.poll(()=>page.evaluate("nodeViewport.element('n400').style.clipPath")).toBe('')
  await page.evaluate('viewX=-4500;viewY=-3500;applyTransform()')
  await expect(page.locator('#n400')).toBeVisible()
})

test('a montagem adapta-se à concentração de cartões e volta ao modo seletivo',async({page})=>{
  const count=page.locator('#transform-root .node')
  await page.evaluate('viewScale=.35;applyTransform()')
  await expect(count).toHaveCount(400)
  await page.evaluate('viewScale=.45;applyTransform()')
  await expect(count).toHaveCount(400)
  await page.evaluate('viewScale=1;applyTransform()')
  expect(await count.count()).toBeLessThan(100)
  await page.evaluate('viewX=-4500;viewY=-3500;applyTransform()')
  await expect(page.locator('#n400')).toBeInViewport()
})
