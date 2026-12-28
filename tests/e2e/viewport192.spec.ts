import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test.beforeEach(async({page})=>{
  await page.route('https://**',route=>route.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
  await page.evaluate(`{
    const state=JSON.parse(initialTree)
    state.wires=[]
    for(let i=0;i<160;i++){
      const x=i*300,id='n'+(i+1)
      state.nodes[id]={...state.nodes.n1,id,x,y:120}
      if(i)state.wires.push({id:i,from:'n'+i,to:id,fromSide:'right',toSide:'left'})
    }
    state.nodeIdCounter=161;state.wireIdCounter=161
    Object.assign(state.wires[149],{label:'Longe',direction:'both',width:6})
    state.wires.push({id:160,free:[{x:-20000,y:300},{x:60000,y:300}],layer:'base',route:'line',width:8})
    viewX=viewY=0;viewScale=1
    loadState(state);applyTransform()
  }`)
})

test('a linha cruzando o quadro permanece clicável e a ida e volta conserva a ordem',async({page})=>{
  await expect(page.locator('#w160')).toBeAttached()
  await expect(page.locator('#w150')).toHaveCount(0)
  await expect(page.locator('#n151 .port')).toHaveCount(0)
  const state=await page.evaluate('_snapshotNow()')
  await page.evaluate('viewX=-44500;applyTransform()')
  await expect(page.locator('#n151 .port')).toHaveCount(4)
  await expect(page.locator('#w150')).toBeAttached()
  await expect(page.locator('#w150 + path')).toHaveAttribute('data-wire-id','150')
  await expect(page.locator('[data-wire-id="150"].arrow-head')).toHaveCount(2)
  await page.evaluate('viewX=0;applyTransform()')
  await expect(page.locator('#w150')).toHaveCount(0)
  await expect(page.locator('#n151 .port')).toHaveCount(0)
  expect(await page.evaluate('_snapshotNow()')).toEqual(state)
  const order=await page.evaluate('Array.from(wiresGroup.children,g=>+g.firstChild.id.slice(1))') as number[]
  expect(order).toEqual([...order].sort((a,b)=>a-b))
  expect(order).toContain(160)
  const r=(await page.locator('#canvas-wrap').boundingBox())!
  await page.mouse.click(r.x+300,r.y+300)
  await expect(page.locator('#w160')).toHaveClass(/selected/)
})

test('índice acompanha movimento e preserva edição, foco e seleção',async({page})=>{
  const editor=page.locator('#n1 .node-text')
  await editor.focus()
  await page.keyboard.type('abc')
  await page.evaluate('viewX=-44500;applyTransform()')
  await expect(editor).toBeFocused()
  await expect(page.locator('#n1 .port')).toHaveCount(4)
  expect(await page.evaluate('getSelection().focusOffset')).toEqual(3)
  expect(await page.evaluate(`(()=>{
    nodes.n2.x=45000;refreshWireGeometry(['n2'])
    for(let x=-800;x<50000;x+=251){
      const r={left:x,top:0,right:x+1300,bottom:800}
      const indexed=wireViewport.query(r),linear=wireViewport.query(r,true)
      if(indexed.size!==linear.size||[...indexed].some(v=>!linear.has(v)))return false
    }
    return wirePath(1).isConnected
  })()`)).toBe(true)
  await page.evaluate('loadState(JSON.parse(initialTree))')
  expect(await page.evaluate('[wireViewport.active,wireViews.size]')).toEqual([false,0])
})

test('Folhas sobrepostas exportam a mesma conexão dentro e fora da câmera',async({page})=>{
  await page.click('#pt-open')
  const panel=page.locator('aside.pt-pages')
  await panel.getByText('Criar',{exact:true}).click()
  await page.evaluate(`{
    const p=pageBook.pages[0]
    Object.assign(p,{x:44650,y:50,width:600,height:300})
    pageBook.pages.push({...p,id:'other',name:'Sobreposta',x:44660})
    viewScale=1;viewX=viewY=0;applyTransform()
  }`)
  await panel.locator('summary').filter({hasText:'Exportar'}).click()
  await panel.getByLabel('Largura (px)').fill('600')
  for(const fmt of ['PNG','PDF','SVG','HTML']){
    const copies=[]
    for(const x of [0,-44500]){
      await page.evaluate('viewX='+x+';applyTransform()')
      await expect(page.locator('#w150')).toHaveCount(x?1:0)
      await panel.getByLabel('Formato de saída').selectOption(fmt)
      const download=page.waitForEvent('download')
      await panel.getByRole('button',{name:'Exportar',exact:true}).click()
      copies.push(await readFile(await (await download).path()))
    }
    if(fmt==='SVG')expect(copies[0].toString()).toContain('M44840')
    expect(copies[0].equals(copies[1]),fmt).toBe(true)
  }
})

test('busca restaura alças, mantém edição e a linha selecionada permanece montada',async({page})=>{
  await page.evaluate("nodes.n151.title='Destino distante'")
  await page.click('#find-node')
  await page.fill('#query','Destino distante')
  await page.press('#query','Enter')
  await expect(page.locator('#n151')).toBeInViewport()
  await expect(page.locator('#n151 .port')).toHaveCount(4)
  await expect(page.locator('#n151 .resize-handle')).toHaveCount(4)
  await page.evaluate('clearSelection();selectedWireIds.add(150);renderWires();viewX=viewY=0;applyTransform()')
  await expect(page.locator('#w150')).toHaveClass(/selected/)
  await page.evaluate('clearSelection()')
  await expect(page.locator('#w150')).toHaveCount(0)
})
