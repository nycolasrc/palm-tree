import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.evaluate("clearSelection(); nodes={}; document.getElementById('n1').remove();renderWires()")
})
async function tool(p:Page,key:string){
  await p.click('#vector-button')
  await p.click('#vector-menu [data-mode='+key+']')
}
async function drag(p:Page,x:number,y:number,a:number,b:number){
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(a,b,{steps:5});await p.mouse.up()
}
async function grip(page:Page,selector:string,dx:number,dy:number){
  const r=(await page.locator('.vector-grip.'+selector).first().boundingBox())!
  await drag(page,r.x+r.width/2,r.y+r.height/2,r.x+r.width/2+dx,r.y+r.height/2+dy)
}
test('linha sem nós permite inserir pontos, estilizar, duplicar e exportar',async({page})=>{
  await tool(page,'line')
  await drag(page,150,260,470,380)
  await grip(page,'insert',0,85)
  await page.click('#wire-width')
  await page.click('#width-menu [value="6"]')
  await page.click('#wire-color')
  await page.fill('#cp-hex-input','#FF6600')
  await page.press('#cp-hex-input','Enter')
  await page.click('#wire-tools [value=both]')
  await page.click('#wire-tools [data-property=dashed]')
  const path=page.locator('.wire')
  await expect(path).toHaveCSS('stroke','rgb(255, 102, 0)')
  await expect(path).toHaveCSS('stroke-width','6px')
  await expect(path).toHaveAttribute('d',/L.*L/)
  await page.keyboard.press('Control+d')
  await expect(path).toHaveCount(2)
  expect(await page.evaluate('wires[1].via[0].x-wires[0].via[0].x')).toBe(30)
  await page.keyboard.press('Delete')
  await expect(path).toHaveCount(1)
  await page.waitForFunction("JSON.parse(draftState).wires.length===1 && JSON.parse(draftState).wires[0].direction==='both'")
  await page.reload()
  await page.click('#lib-close')
  await expect(path).toHaveAttribute('stroke-dasharray','7 5')
  expect(await page.evaluate('Object.keys(nodes).length')).toBe(0)
  await page.keyboard.press('Space')
  for(const format of ['png','pdf']){
    await page.click('#export-open')
    const file=page.waitForEvent('download')
    await page.click('#btn-export-'+format)
    expect((await readFile(await (await file).path())).length).toBeGreaterThan(200)
  }
})
test('Bézier aceita várias âncoras, edição com zoom, cancelamento e histórico',async({page})=>{
  await tool(page,'pen')
  await drag(page,160,300,200,230)
  await page.mouse.click(360,320)
  await page.mouse.click(580,260)
  await page.keyboard.press('Enter')
  const path=page.locator('.wire')
  await expect(path).toHaveAttribute('d',/C.*C/)
  const original=await path.getAttribute('d')
  await page.evaluate('viewScale=1.25;applyTransform()')
  await grip(page,'out',36,70)
  expect(await path.getAttribute('d')).not.toBe(original)
  await page.keyboard.press('Control+z')
  await expect(path).toHaveAttribute('d',original!)
  await tool(page,'pen')
  await page.mouse.click(450,320)
  await page.keyboard.press('Escape')
  await expect(path).toHaveCount(1)
  await expect(page.locator('#vector-hint')).toBeHidden()
})
test('trajeto automático contorna um nó e permite mover segmentos',async({page})=>{
  await page.evaluate(`{
    const a=createNode(-200,70),b=createNode(330,70),c=createNode(60,70)
    addWire(a,'right',b,'left')
    clearSelection();selectedWireIds.add(wires[0].id);renderWires();updateStatus()
  }`)
  await page.click('#wire-tools [value=smart]')
  const d=await page.locator('.wire').getAttribute('d')
  expect(d!.split(' L').length).toBeGreaterThan(3)
  expect(await page.evaluate(`(()=>{
    const p=document.querySelector('.wire'),r=itemRect(nodes.n3)
    for(let i=0;i<p.getTotalLength();i+=2){
      const t=p.getPointAtLength(i)
      if(t.x>r.x&&t.x<r.x+r.w&&t.y>r.y&&t.y<r.y+r.h)return false
    }return true
  })()`)).toBeTruthy()
  await grip(page,'segment',35,20)
  expect(await page.evaluate('wires[0].via.length')).toBeGreaterThan(0)
  await page.click('#reset-path')
  await expect(page.locator('.wire')).toHaveAttribute('d',d!)
})
test('recusa pontos inválidos e mantém as conexões anteriores compatíveis',async({page})=>{
  expect(await page.evaluate(`(()=>{
    const tree=JSON.parse(_snapshotNow())
    tree.wires=[{id:4,free:[{x:0,y:0},{x:1,y:1}],layer:'base',handles:[{out:{x:'a',y:3}}]}]
    try{validateTree(tree);return false}catch{return true}
  })()`)).toBe(true)
})

test('prévia em lote restaura larguras individuais e confirma em um passo',async({page})=>{
  await page.evaluate(`{
    wires=[1,6].map((width,i)=>({width,id:i+1,route:'line',layer:'base',direction:'both',free:[{x:-160,y:i*90},{x:210,y:45+i*90}]}))
    wireIdCounter=3;selectedWireIds=new Set([1,2]);renderWires();updateStatus()
  }`)
  await page.click('#wire-width')
  const option=page.locator('#width-menu [value="16"]')
  await expect(page.locator('#svg-layer')).toHaveClass(/preview-width/)
  await option.hover()
  for(const path of await page.locator('.wire').all())await expect(path).toHaveCSS('stroke-width','16px')
  expect(await page.evaluate('wires.map(w=>w.width)')).toEqual([1,6])
  await page.keyboard.press('Escape')
  await expect(page.locator('#svg-layer')).not.toHaveClass(/preview-width/)
  await expect(page.locator('#w1')).toHaveCSS('stroke-width','1px')
  await expect(page.locator('#w2')).toHaveCSS('stroke-width','6px')
  await page.click('#wire-width')
  await option.click()
  expect(await page.evaluate('wires.map(w=>w.width)')).toEqual([16,16])
  await expect(page.locator('.arrow-head')).toHaveCount(4)
  expect(await page.evaluate('document.querySelector("#w1").shaftPattern[1]')).toBeGreaterThan(16)
  await page.keyboard.press('Control+z')
  expect(await page.evaluate('wires.map(w=>w.width)')).toEqual([1,6])
})

test('seta grossa termina na primeira borda visível sem alterar a porta',async({page})=>{
  const result=await page.evaluate(`(()=>{
    const from=createNode(-230,40),to=createNode(90,70)
    addWire(from,'right',to,'right')
    Object.assign(wires[0],{route:'line',direction:'end',width:16})
    renderWires()
    const box=itemRect(nodes[to]), arrow=document.querySelector('.arrow-head').getBBox()
    return [arrow.x+arrow.width-box.x,wires[0].toSide]
  })()`) as [number,string]
  expect(Math.abs(result[0])).toBeLessThan(1)
  expect(result[1]).toBe('right')
})

test('menu de estilo entre linhas preserva o destino',async({page:p})=>{
  for(const y of [240,420]){
    await tool(p,'line')
    await drag(p,120,y,460,y)
  }
  await p.evaluate("wires[0].width=6;renderWires()")
  await p.mouse.click(280,240,{button:'right'})
  await p.click('#ctx-copy-style')
  await p.mouse.click(280,420,{button:'right'})
  await p.click('#ctx-paste-style')
  expect(await p.evaluate('wires[1].width')).toBe(6)
})
