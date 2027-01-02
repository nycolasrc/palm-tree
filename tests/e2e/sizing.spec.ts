import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await p.waitForFunction('!library.open')
  await p.evaluate("viewScale=1;viewX=viewY=0;applyTransform();moveNode('n1',200,200);selectMembers([nodes.n1])")
})

test('largura preserva altura automática e o padrão volta com dois cliques',async({page:p})=>{
  const grip=p.locator('#n1 .resize-se')
  const box=(await grip.boundingBox())!
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await p.mouse.down()
  await p.mouse.move(box.x+box.width/2+60,box.y+box.height/2)
  await p.mouse.up()
  expect(await p.evaluate('[nodes.n1.w,nodes.n1.h]')).toEqual([200,null])
  await grip.dblclick()
  expect(await p.evaluate('[nodes.n1.w,nodes.n1.h]')).toEqual([140,null])
  await p.evaluate('undo()')
  expect(await p.evaluate('nodes.n1.w')).toBe(200)
})
test('restaurar em lote preserva conteúdo e histórico',async({page:p})=>{
  await p.evaluate("createNode(500,200,'Título','Teste');for(const n of Object.values(nodes)){n.w=220;n.h=90;renderNode(n.id)}selectMembers(Object.values(nodes))")
  await p.click('#precision-open')
  await p.click('#prec-size')
  expect(await p.evaluate('[nodes.n1.w,nodes.n2.h,nodes.n2.text]')).toEqual([140,null,'Teste'])
  await p.evaluate('undo()')
  expect(await p.evaluate('[nodes.n1.w,nodes.n2.h]')).toEqual([220,90])
  await p.evaluate('redo()')
  expect(await p.evaluate('[nodes.n1.w,nodes.n2.h]')).toEqual([140,null])
})
test('grade ancorada, preferências e teclado em tela estreita',async({page:p})=>{
  expect(await p.evaluate(`[3,4].map(x=>{
    viewScale=.2;viewX=x;drawGrid()
    const a=gridCtx.getImageData(0,0,100,1).data
    return Array.from({length:100},(_,i)=>i).filter(i=>a[4*i+3]&&!a[4*i-1]).slice(0,3)
  })`)).toEqual([[2,34,66],[3,35,67]])
  await p.setViewportSize({width:390,height:670})
  await p.click('#grid-menu')
  await p.locator('#grid-opacity').press('ArrowRight')
  await p.click('#grid-default')
  await p.keyboard.press('Escape')
  await expect(p.locator('#grid-options')).toBeHidden()
  await p.reload()
  expect(await p.evaluate('[gridOpacity,snapDefault]')).toEqual([41,false])
})
test('menu de contexto e encaixe padrão independente do espaçamento',async({page:p})=>{
  await p.evaluate("gridSize=30;precisionAction('w',220);precisionAction('h',90)")
  await p.locator('#n1').click({button:'right'})
  await p.click('#ctx-size')
  expect(await p.evaluate('[nodes.n1.w,nodes.n1.h]')).toEqual([140,null])
  expect(await p.evaluate(`[false,true].map(ctrlKey=>magneticSize(nodes.n1,{ctrlKey},143,45,false,false,true,{x:200,y:200,w:220,h:45}).w)`)).toEqual([140,143])
})

test('cor da grade em todos os estilos, prévia, recarga e restauração',async({page:p})=>{
  await p.setViewportSize({width:390,height:680})
  const swatch=p.locator('#grid-color')
  await p.click('#grid-menu')
  await swatch.click()
  await p.locator('.cp-preset').nth(2).hover()
  expect(await p.evaluate('gridPreview')).toBeTruthy()
  await p.keyboard.press('Escape')
  expect(await p.evaluate('[gridPreview,gridColor]')).toEqual([null,null])
  await swatch.press('Enter')
  await p.fill('#cp-hex-input','#ff0000')
  await p.press('#cp-hex-input','Enter')
  await expect(swatch).toHaveCSS('background-color','rgb(255, 0, 0)')
  await p.reload()
  await p.click('#lib-close')
  for(const mode of ['dots','squares','lines']){
    await p.click('#grid-menu')
    await p.click('#grid-'+mode)
    expect(await p.evaluate(`(()=>{
      viewX=viewY=0;drawGrid()
      return [...gridCtx.getImageData(0,0,1,1).data].slice(0,3)
    })()`)).toEqual([255,0,0])
  }
  await p.click('#grid-menu')
  await p.click('#grid-reset')
  await expect(swatch).toHaveAttribute('data-value','#9093ac')
  expect(await p.evaluate('JSON.parse(localStorage.getItem("palm-grid")).gridColor')).toBeNull()
})
