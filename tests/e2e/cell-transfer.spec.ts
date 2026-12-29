import {test,expect,type Page} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await expect(p.locator('#library')).toBeHidden()
})

async function menu(p:Page,x:number,y:number,command:string,id='n2'){
  await p.locator('#'+id+' .sheet-preview').click({position:{x,y},button:'right'})
  await p.click('#cell-actions :text-is("'+command+'")')
}

async function grid(p:Page,values=['20','=A2*2','99','50','60','70']){
  await p.click('#elements-open')
  await p.click('#new-table')
  for(const [i,value] of values.entries())await p.locator('#sheet section textarea').nth(i+3).fill(value)
  await p.click('#sheet [data-op=apply]')
}

async function selectRow(p:Page,y:number){
  await p.locator('.sheet-preview').click({position:{x:42,y}})
  await p.keyboard.press('Shift+ArrowRight')
  await p.keyboard.press('Shift+ArrowRight')
}

test('copiar pelo menu ajusta referências no teclado e colagem vazia não ocupa histórico',async({page:p})=>{
  await grid(p)
  await menu(p,199,55,'Copiar')
  await p.locator('.sheet-preview').click({position:{x:199,y:90}})
  await p.keyboard.press('Control+v')
  const read=()=>p.evaluate('nodes.n2.sheet.rows[2][1].text')
  expect(await read()).toBe('=A3*2')
  await menu(p,42,55,'Copiar')
  await menu(p,380,90,'Colar · Fórmulas')
  await p.keyboard.press('Control+z')
  expect(await read()).toBe('60')
})

test('Ctrl+X move todo o intervalo sem deslocar fórmulas',async({page:p})=>{
  await grid(p)
  await selectRow(p,55)
  await p.keyboard.press('Control+x')
  await p.locator('.sheet-preview').click({position:{x:42,y:90}})
  await p.keyboard.press('Control+v')
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(row=>row.map(v=>v.text))'))
    .toEqual([['','',''],['20','=A2*2','99']])
})

test('copiar novamente pelo teclado preserva tipos literais',async({page:p})=>{
  await grid(p,['=1/10000000','=1=1','="00123"'])
  for(const x of [42,199,380]){
    await menu(p,x,55,'Copiar')
    await menu(p,x,90,'Colar · Valores')
  }
  await selectRow(p,90)
  await p.keyboard.press('Control+c')
  await p.locator('.sheet-preview').click({position:{x:42,y:55}})
  await p.keyboard.press('Control+v')
  expect(await p.evaluate('GridMath.calculate(nodes.n2.sheet.rows,null,true)[1]')).toEqual([1e-7,true,'00123'])
})

async function table(p:Page,name:string,value:string,x:number){
  await p.evaluate(`(()=>{
      const n=nodes[createNode(${x},200,'Tabela')];
      n.h=40;n.w=162;
      n.sheet={name:${JSON.stringify(name)},rows:[[{text:${JSON.stringify(value)},calc:${value.startsWith('=')},bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]};
      renderNode(n.id);selectMembers([n]);
  })()`)
}

test('modelo acompanha a tabela renomeada quando o nome antigo é reutilizado',async({page:p})=>{
  await table(p,'Vendas','20',200)
  await table(p,'Resumo','=Vendas!A1',400)
  await p.click('#parts-open')
  await p.fill('#parts form input','Receita')
  await p.click('#parts form button')
  await p.waitForSelector('#parts article')
  await p.keyboard.press('Escape')
  await p.locator('#n2 .sheet-preview').click({position:{x:30,y:20}})
  await p.click('#cell-bar [data-more]')
  await p.fill('#sheet-name','Faturamento')
  await p.click('#sheet [data-op=apply]')
  await table(p,'Vendas','900',600)
  await p.click('#parts-open')
  await p.locator('#parts article button').first().click()
  expect(await p.evaluate('Sheets.chartGrid(nodes.n5.sheet).text[0][0]')).toBe('20')
})

test('colar entre Trees não usa tabela homônima',async({page:p})=>{
  await table(p,'Vendas','20',200)
  await table(p,'Resumo','=Vendas!A1',400)
  await menu(p,30,20,'Copiar','n3')
  await p.keyboard.press('Escape')
  await p.click('#library-open')
  await p.click('#lib-new')
  await p.fill('#lib-detail input:first-of-type','Destino')
  await p.click('#lib-detail .lib-primary')
  await expect(p.locator('#library')).toBeHidden()
  await table(p,'Vendas','900',200)
  await grid(p,[])
  await menu(p,30,20,'Colar · Tudo','n3')
  expect(await p.evaluate('Sheets.chartGrid(nodes.n3.sheet).text[0][0]')).toBe('#REF!')
})
