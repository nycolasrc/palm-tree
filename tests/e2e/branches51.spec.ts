import {test,expect} from '@playwright/test'
test.beforeEach(async({page:p})=>{
  await p.route("https://**",r=>r.abort())
  await p.goto('/?launcher=1')
  await p.click('#lib-close')
  await p.waitForFunction('!library.open && !!activeProject && !busy')
  await p.evaluate(`(()=>{
    viewX=viewY=0;viewScale=1;applyTransform()
    Object.assign(nodes.n1,{x:80,y:200});renderNode('n1')
    for(const [x,y] of [[845,200],[80,260],[845,260],[430,460]])createNode(x,y)
    for(const [from,to] of [['n1','n2'],['n3','n4']])wires.push({id:wireIdCounter++,from,to,fromSide:'right',toSide:'left',route:'line',color:'#eedd77',label:'Teste'})
    renderWires()
  })()`)
})
for(const kind of ['node','rect','card','text','image','table','group','tasks'])test('Shift escolhe um único fio e desfaz · '+kind,async({page:p})=>{
  const id=kind==='image'?'img1':'n5'
  await p.evaluate(`(()=>{
    const n=nodes.n5,kind='${kind}'
    if(kind==='image'){
      const src=document.createElement('canvas').toDataURL()
      bgImages.push({id:'img1',src,x:300,y:440,w:100,h:70,layer:activeLayer,opacity:100})
      renderBgImage('img1')
    }else if(kind==='group'){n.group='g'; nodes[createNode(655,460)].group='g'}else if(kind==='tasks'){n.tasks=[{text:'Item',done:false}];renderNode(n.id)}else if(kind==='table'){
      n.sheet={name:'Teste',rows:[[{text:'1',bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]}
      renderNode(n.id)
    }else if(kind!=='node'){Object.assign(n,{figure:kind,h:70,text:'Teste'});renderNode(n.id)}
  })()`)
  const target=p.locator(kind==='table'?'#n5 .sheet-grip':'#'+id)
  await p.locator('#'+id).hover()
  const r=(await target.boundingBox())!
  const point=await p.evaluate(`(()=>{const el=wirePath(wires[1].id),b=el.getBoundingClientRect();return [b.x+b.width*.42,b.y]})()`) as number[]
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
  await p.keyboard.down('Shift')
  await p.mouse.down()
  await p.mouse.move(point[0],point[1],{steps:4})
  await expect(p.locator('.splice-target')).toHaveCount(1,{timeout:1500})
  await p.mouse.up()
  await p.keyboard.up('Shift')
  expect(await p.evaluate('wires.map(w=>[w.from,w.to])')).toEqual([['n1','n2'],['n3',id],[id,'n4']])
  await p.keyboard.press('Control+z')
  expect(await p.evaluate('wires.length')).toBe(2)
})
test('Recolher mantém ramo compartilhado, ciclo, histórico e recarga',async({page:p})=>{
  await p.evaluate(`(()=>{for(const [from,to] of [['n2','n1'],['n2','n4'],['n2','n5']])wires.push({id:wireIdCounter++,from,to,fromSide:'right',toSide:'left'});renderWires()})()`)
  const fold=async()=>{
    await p.locator('#n1').click({button:'right',position:{x:18,y:10}})
    await p.click('#ctx-fold')
  }
  await fold()
  await expect(p.locator('#n2')).toBeHidden()
  await expect(p.locator('#n5')).toBeHidden()
  await expect(p.locator('#n4')).toBeVisible()
  await expect(p.locator('#n1')).toBeVisible()
  await p.keyboard.press('Control+z')
  await expect(p.locator('#n2')).toBeVisible()
  await fold()
  await p.evaluate('writeDraft(true)')
  await p.reload()
  await p.waitForFunction('!library.open && !!activeProject && !busy')
  await expect(p.locator('#n2')).toBeHidden()
  await fold()
  await expect(p.locator('#n2')).toBeVisible()
  expect(await p.evaluate('wires.length')).toBe(5)
})
test('Linhas sobrepostas em quadro grande e cancelamento com Shift',async({page:p})=>{
  await p.evaluate(`(()=>{
    for(let i=0;i<140;i++) wires.push({...wires[0],id:wireIdCounter++})
    renderWires()
  })()`)
  const r=(await p.locator('#n5').boundingBox())!
  const y=await p.evaluate('wirePath(wires[0].id).getBoundingClientRect().y') as number
  for(const cancel of [true,false]){
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
    await p.keyboard.down('Shift')
    await p.mouse.down()
    await p.mouse.move(510,y,{steps:4})
    await expect(p.locator('.splice-target')).toHaveCount(1,{timeout:2000})
    if(cancel)await p.keyboard.up('Shift')
    await p.mouse.up()
    await p.keyboard.up('Shift')
    expect(await p.evaluate('wires.length')).toBe(cancel?142:143)
    await p.keyboard.press('Control+z')
  }
})

test('ícone externo permite expandir e tem o mesmo tamanho dos demais no menu',async({page:p})=>{
  const node=p.locator('#n1')
  await node.click({button:'right',position:{x:18,y:10}})
  await expect(p.locator('#ctx-fold svg')).toHaveCSS('width','13px')
  await expect(p.locator("#ctx-fold")).toHaveCSS("font-size","12px")
  await p.click('#ctx-fold')
  const expand=node.getByRole('button',{name:'Expandir ramo'})
  const box=(await expand.boundingBox())!
  expect(box.y+box.height).toBeLessThan((await node.boundingBox())!.y)
  await expand.click()
  await expect(p.locator('#n2')).toBeVisible()
  await expect(expand).toHaveCount(0)
})

for(const collapsed of [false,true])test('Remover ramo preserva nós e fios · recolhido '+collapsed,async({page:p})=>{
  const parent=p.locator('#n1'),child=p.locator('#n2'),button=parent.locator('.branch-expand')
  const menu=()=>parent.click({button:'right',position:{x:18,y:10}})
  await menu()
  await expect(p.locator('#ctx-remove-branch')).toBeHidden()
  await p.click('#ctx-fold')
  await expect(child).toBeHidden()
  await button.click()
  await expect(button).toHaveAccessibleName('Recolher ramo')
  await expect(child).toBeVisible()
  await p.evaluate('writeDraft(true)')
  await p.reload()
  await p.waitForFunction('!busy && !!activeProject')
  await expect(button).toHaveAttribute('aria-expanded','true')
  if(collapsed){
    await button.press('Enter')
    await expect(child).toBeHidden()
  }
  await menu()
  await p.click('#ctx-remove-branch')
  await expect(button).toHaveCount(0)
  await expect(child).toBeVisible()
  expect(await p.evaluate('wires.map(w=>[w.from,w.to])')).toEqual([['n1','n2'],['n3','n4']])
  await p.keyboard.press('Control+z')
  await expect(button).toHaveAttribute('aria-expanded',String(!collapsed))
  await p.keyboard.press('Control+y')
  await expect(button).toHaveCount(0)
  await menu()
  await expect(p.locator('#ctx-remove-branch')).toBeHidden()
  await p.click('#ctx-fold')
  await expect(child).toBeHidden()
})
test('Nó conectado guarda o atalho e mantém a expansão ao criar outro filho',async({page:p})=>{
  const root=p.locator('#n5'),button=root.locator('.branch-expand')
  for(let i=0;i<2;i++){
    await root.click({button:'right',position:{x:18,y:10}})
    await p.click('#ctx-child')
    await expect(button).toHaveAccessibleName('Recolher ramo')
    await expect(p.locator('#n6')).toBeVisible()
    await button.click()
    await expect(p.locator('#n6')).toBeHidden()
  }
})
