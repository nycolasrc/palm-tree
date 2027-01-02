import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await expect(p.locator('#library')).toBeHidden()
})

test('colar estilo preserva os links e o conteúdo do destino',async({page:p})=>{
  await p.evaluate(`{
    const n=nodes.n1;n.text='Veja aqui';n.textRuns=[{start:5,end:9,style:{url:'https://example.org'}}];renderNode('n1')
    const id=createNode(n.x+250,n.y,'Origem','estilo');nodes[id].bold=true;renderNode(id)
  }`)
  await p.locator('#n2 .node-text').click({button:'right'})
  await p.click('#ctx-copy-style')
  await p.locator('#n1 .node-text').click({button:'right'})
  await p.click('#ctx-paste-style')
  const link=p.locator('#n1 [data-url]')
  await expect(link).toHaveText('aqui')
  await expect(link).toHaveAttribute('data-url','https://example.org')
  await expect(p.locator('#n1 .node-text')).toHaveCSS('font-weight','700')
  await p.keyboard.press('Control+z')
  await expect(link).toHaveText('aqui')
})

test('cópias em conjunto acompanham a nova origem e as avulsas mantêm o vínculo',async({page:p})=>{
  const result=await p.evaluate(`(()=>{
    const table=(name,text)=>{
      const n=nodes[createNode(20,30,'Tabela')];
      n.sheet={name,rows:[[{text,calc:text.startsWith('='),bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]};
      renderNode(n.id);return n
    };
    const a=table('Vendas','20'),d=table('Resumo','=Vendas ! A1*2')
    nodes.n1.cellLink={source:a.id,row:0,col:0,max:100,style:'value'};renderNode('n1')
    selectMembers([a,d,nodes.n1]);duplicateSelected()
    const [ac,dc,ic]=[...selectedNodeIds].map(id=>nodes[id])
    ac.sheet.rows[0][0].text='80';a.sheet.rows[0][0].text='7';Sheets.flushLinks()
    const indicator=document.getElementById(ic.id).querySelector('.cell-link').textContent
    selectMembers([nodes.n1]);duplicateSelected()
    const copy=nodes[[...selectedNodeIds][0]]
    return [ic.cellLink.source===ac.id,indicator,Sheets.chartGrid(dc.sheet).text[0][0],copy.cellLink.source===a.id]
  })()`)
  expect(result).toEqual([true,'80','160',true])
})

test('espaços nas referências sobrevivem a inserção e renomeação',async({page:p})=>{
  for(const name of ['Resumo','Vendas']){
    await p.click('#elements-open');await p.click('#new-table')
    await p.fill('#sheet-name',name)
    const cells=p.locator('#sheet section textarea')
    if(name==='Resumo')await cells.first().fill('=Vendas ! A2')
    else await cells.nth(3).fill('15')
    await p.click('#sheet [data-op=apply]')
  }
  await p.locator('.sheet-preview').last().click({position:{x:30,y:20}})
  await p.click('#cell-bar [data-more]')
  await p.click('#sheet [data-op=row]')
  await p.fill('#sheet-name','Pedidos')
  await p.click('#sheet [data-op=apply]')
  expect(await p.evaluate('[nodes.n2.sheet.rows[0][0].text,Sheets.chartGrid(nodes.n2.sheet).text[0][0]]')).toEqual(['=Pedidos ! A3','15'])
})

test('zero restaura 100% sem abrir o menu e ênfase fica na barra unificada',async({page:p})=>{
  await p.evaluate('viewScale=.5;applyTransform()')
  await p.keyboard.press('0')
  expect(await p.evaluate('viewScale')).toBe(1)
  await expect(p.locator('#zoom-options')).toBeHidden()
  await p.click('#figure-button')
  await p.click('#figure-menu [data-figure=rect]')
  await p.mouse.click(140,260)
  await expect(p.locator('#btn-italic')).toBeVisible()
  await expect(p.locator('.tb-format')).toBeVisible()
  await expect(p.locator('#edge-open')).toBeVisible()
  await expect(p.locator('.tb-format #btn-italic')).toBeVisible()
})

test('linhas livres giram, mudam de tamanho e acompanham grupos duplicados',async({page:p})=>{
  await p.evaluate(`{
    const w={...makeVector([{x:30,y:40},{x:130,y:90}],'line'),id:wireIdCounter++};
    wires.push(w);renderWires();selectMembers([w]);openPrecision(true)
  }`)
  await expect(p.locator('#prec-w')).toHaveValue('100')
  await p.fill('#prec-w','200')
  await p.press('#prec-w','Enter')
  await p.fill('#prec-angle','90')
  await p.press('#prec-angle','Enter')
  await expect(p.locator('#prec-h')).toHaveValue('200')
  await p.click('#prec-zero')
  await expect(p.locator('#prec-w')).toHaveValue('200')
  await p.evaluate('selectMembers([nodes.n1,wires[0]])')
  await p.click('[data-action="x:0"]')
  expect(await p.evaluate('Math.abs(lineRect(wires[0]).x-itemRect(nodes.n1).x)')).toBeLessThan(.01)
  await p.click('#quick-group')
  await p.click('#btn-duplicate')
  expect(await p.evaluate('!!nodes.n2.group&&nodes.n2.group===wires[1].group&&nodes.n1.group!==nodes.n2.group')).toBe(true)
  await p.keyboard.press('Control+z')
  expect(await p.evaluate('wires.length')).toBe(1)
})

test('exportação preserva linhas separadas e conclusão de tarefas',async({page:p})=>{
  const ys=await p.evaluate(`(()=>{
    const n=nodes.n1;n.tasks=[{text:'Um\\nDois',done:true}];renderNode('n1')
    const el=document.getElementById('n1'),ctx=document.createElement('canvas').getContext('2d'),calls=[]
    ctx.fillText=(text,x,y)=>{if(text==='Um'||text==='Dois')calls.push([y,ctx.globalAlpha])}
    Tasks.paint(ctx,n,el,0,0,el.offsetWidth,el.offsetHeight,1)
    return calls
  })()`) as number[][]
  expect(ys).toHaveLength(2)
  expect(ys[1][0]).toBeGreaterThan(ys[0][0])
  expect(ys[1][1]).toBeLessThan(1)
})
