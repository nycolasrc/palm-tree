import {test,expect} from '@playwright/test'
test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
})
test('funções, operadores, ciclos, erros e textos antigos',async({page})=>{
  const values=await page.evaluate(()=>{
    const math=(window as any).eval('GridMath')
    const rows=[
      ['1,5','Pago','10'],['2,5','Aberto','20'],['','pago','30'],
      ['=SOMA(A1:A3)','=MÉDIA(A1:A3)','=MÁXIMO(C1:C3)'],
      ['=MÍNIMO(C1:C3)','=CONT.NÚM(A1:A3)','=CONT.VALORES(B1:B3)'],
      ['=SE(A1>=1;"Sim";1/0)','=SEERRO(1/0;42)','=CONT.SE(B1:B3;"Pago")'],
      ['=SOMASE(B1:B3;"Pago";C1:C3)','=ARRED(-1,25;1)','=HOJE()'],
      ['=B8','=A8','=C8'],
      ['=2^3+200*10%','=($A$1+A2)*C1','=1/0'],
      ['=CONT.SE(C1:C3;">=20")','=SE(1<>2;"A"&"B";"C")','=Z50'],
      ['=window.alert(1)','=1+','=SOMA(A1:A2;C1)']
    ].map(row=>row.map(text=>({text,calc:true})))
    rows.push([{text:'=1+2',calc:false}])
    return math.calculate(rows).slice(3)
  })
  expect(values).toEqual([['4','2','30'],['10','2','3'],['Sim','42','2'],
    ['40','-1,3',await page.evaluate(()=>new Date().toLocaleDateString('pt-BR'))],
    ['#CIRC!','#CIRC!','#CIRC!'],['28','40','#DIV/0!'],['2','AB','#REF!'],
    ['#NOME?','#ERRO!','14'],['=1+2']])
})
test('recalcula e preserva fórmula ao reabrir',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  await cells.first().fill('5')
  await cells.nth(1).fill('=A1*2')
  await cells.nth(2).click()
  await expect(cells.nth(1)).toHaveValue('10')
  await cells.first().fill('12')
  await expect(cells.nth(1)).toHaveValue('24')
  await p.click('#sheet [data-op=apply]')
  await p.waitForFunction('draftState===_snapshotNow()')
  await p.reload()
  await p.click('#lib-close')
  await p.locator('.sheet-preview').click({position:{x:200,y:20}})
  await expect(p.locator('#cell-bar textarea')).toHaveValue('=A1*2')
  await p.click('#cell-bar [data-more]')
  await cells.nth(2).click()
  await expect(cells.nth(1)).toHaveValue('24')
})

test('inserção e exclusão ajustam referências sem alterar texto entre aspas',async({page})=>{
  const result=await page.evaluate(()=>{
    const math=(window as any).eval('GridMath')
    const cells=['=SOMA(A1:A3)','=A2&"A2"','=$A$3'].map(text=>({text,calc:true}))
    math.shift([cells],true,1,false)
    const inserted=cells.map(v=>v.text)
    math.shift([cells],true,2,true)
    return [inserted,cells.map(v=>v.text)]
  })
  expect(result).toEqual([['=SOMA(A1:A4)','=A3&"A2"','=$A$4'],['=SOMA(A1:A3)','=#REF!&"A2"','=$A$3']])
})

test('monta fórmulas com cliques e intervalos sem perder origem',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  await p.click('#sheet [data-op=apply]')
  const canvas=p.locator('.sheet-preview')
  const box=(await canvas.boundingBox())!
  const point=(col:number,row:number)=>[box.x+col*162+50,box.y+row*36+20] as const
  const bar=p.locator('#cell-bar textarea')
  await p.mouse.click(...point(2,0))
  await p.keyboard.type('=')
  await p.mouse.click(...point(0,0))
  await p.keyboard.type('*')
  await p.mouse.click(...point(1,0))
  await expect(bar).toHaveValue('=A1*B1')
  await p.keyboard.press('Enter')
  await expect(p.locator('#cell-bar b')).toHaveText('C2')
  await bar.fill('=SOMA(')
  await p.mouse.move(...point(0,0))
  await p.mouse.down()
  await p.mouse.move(...point(0,2),{steps:6})
  await p.mouse.up()
  await p.keyboard.type(')')
  await expect(bar).toHaveValue('=SOMA(A1:A3)')
  await p.keyboard.press('Shift+Enter')
  await expect(p.locator('.cell-editor')).toHaveValue('0')
  await p.keyboard.press('F2')
  await expect(p.locator('.cell-editor')).toHaveValue('=A1*B1')
  await p.keyboard.type('+5')
  await p.keyboard.press('Escape')
  await p.mouse.dblclick(...point(2,0))
  await expect(p.locator('.cell-editor')).toHaveValue('=A1*B1')
  await p.keyboard.press('Escape')
  await p.mouse.click(...point(2,0))
  await p.keyboard.type('Nova')
  await p.keyboard.press('Alt+Enter')
  await p.keyboard.type('linha')
  await expect(bar).toHaveValue('Nova\nlinha')
  await p.keyboard.press('Enter')
  await p.mouse.move(...point(0,0))
  await p.mouse.down()
  await p.mouse.move(...point(1,1),{steps:6})
  await p.mouse.up()
  await p.keyboard.type('42')
  await p.keyboard.press('Control+Enter')
  expect(await p.evaluate("nodes.n2.sheet.rows[1][1].text")).toBe('42')
})

test('editor completo aceita referências e preenchimento misto',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  await cells.nth(2).fill('=SOMA(')
  await cells.first().dragTo(cells.nth(3))
  await p.keyboard.type(')')
  await expect(cells.nth(2)).toHaveValue('=SOMA(A1:A2)')
  await cells.first().fill('=B1+$C$3')
  await cells.nth(3).click({modifiers:['Shift']})
  await p.keyboard.press('Control+Enter')
  await p.click('#sheet [data-op=apply]')
  expect(await p.evaluate('nodes.n2.sheet.rows[1][0].text')).toBe('=B2+$C$3')
})

for(const full of [true,false])test('referências coloridas, F4 e arraste no '+(full?'editor completo':'quadro'),async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  if(full)await p.click('#sheet section textarea[data-i="2"][data-j="2"]')
  else{
    await p.click('#sheet [data-op=apply]')
    await p.locator('.sheet-preview').click({position:{x:370,y:90}})
  }
  const host=p.locator(full?'#sheet section':'.node:has(.sheet-preview)')
  const bar=p.locator(full?'#sheet-entry':'#cell-bar')
  const field=bar.locator('textarea')
  await field.fill('="C1"&A1+B1')
  const labels=bar.locator('.ref-text span')
  await expect(labels).toHaveText(['A1','B1'])
  const colors=await labels.evaluateAll(els=>els.map(el=>getComputedStyle(el).color))
  expect(colors[0]).not.toEqual(colors[1])
  await expect(host.locator('.ref-box').first()).toHaveCSS('color',colors[0])
  for(const suffix of ['$B$1','B$1','$B1','B1']){
    await p.keyboard.press('F4')
    await expect(field).toHaveValue('="C1"&A1+'+suffix)
  }
  for(const action of ['resize','move']){
    const box=(await host.locator('.ref-'+action).first().boundingBox())!
    const x=box.x+box.width/2,y=box.y+box.height/2
    await p.mouse.move(x,y);await p.mouse.down()
    await p.mouse.move(x,y+32,{steps:5});await p.mouse.up()
    await expect(field).toHaveValue(action==='resize'?'="C1"&A1:A2+B1':'="C1"&A2:A3+B1')
  }
  await p.keyboard.press('F4')
  await expect(field).toHaveValue('="C1"&$A$2:$A$3+B1')
})

for(const full of [true,false])test('fx, sugestões, teclado e função aninhada no '+(full?'editor completo':'quadro'),async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  if(full)await p.click('#sheet section textarea[data-i="2"][data-j="2"]')
  else{
    await p.click('#sheet [data-op=apply]')
    await p.locator('.sheet-preview').click({position:{x:370,y:90}})
  }
  const bar=p.locator(full?'#sheet-entry':'#cell-bar')
  const input=bar.locator('textarea')
  const options=p.locator('.fx-list:visible [role=option]')
  await bar.locator('.fx-toggle').click()
  await expect(options).toHaveCount(20)
  await options.first().click()
  await expect(input).toHaveValue('=SOMA()')
  await p.keyboard.type('2;med')
  await expect(options).toHaveCount(3)
  await p.keyboard.press('Tab')
  await p.keyboard.type('4;6))')
  await expect(input).toHaveValue('=SOMA(2;MÉDIA(4;6))')
  await input.fill('=SE')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await expect(input).toHaveValue('=SEERRO()')
  await input.fill('="SOM')
  await expect(options).toHaveCount(0)
  await input.fill('=SOM')
  await p.keyboard.press('Escape')
  await expect(options).toHaveCount(0)
  await expect(input).toHaveValue('=SOM')
  await input.fill('=1+2')
  await bar.locator('.fx-toggle').click()
  await options.first().click()
  await expect(input).toHaveValue('=SOMA(1+2)')
  await p.keyboard.type('+1')
  await expect(input).toHaveValue('=SOMA(1+2)+1')
  if(full)await p.click('#sheet [data-op=apply]')
  else await p.keyboard.press('Enter')
  expect(await p.evaluate('GridMath.calculate(nodes.n2.sheet.rows)[2][2]')).toBe('4')
})

test('busca, média condicional, lógica e ciclos entre tabelas',async({page})=>{
  const result=await page.evaluate(()=>{
    const math=(window as any).eval('GridMath')
    const grid=(lines:string[][])=>lines.map(line=>line.map(text=>({text,calc:text.startsWith('=')})))
    const sales=grid([['A','10'],['B','=B1*2'],['A','30'],['=Resumo!A3']])
    const summary=grid([
      ['=PROCX("b";Vendas!A1:A3;Vendas!B1:B3)','=MÉDIASE(Vendas!A1:A3;"a";Vendas!B1:B3)','=MED(Vendas!B1:B3)'],
      ['=PRODUTO(Vendas!B1:B2)','=ABS(-3)','=E(1;OU(0;NÃO(0)))'],
      ['=Vendas!A4','=Ausente!A1','=PROCX("C";Vendas!A1:A3;Vendas!B1:B3;"sem dados")']
    ])
    return math.calculate(summary,null,true,(name:string)=>name==='Vendas'?sales:name==='Resumo'?summary:null)
  })
  expect(result).toEqual([[20,20,20],[200,3,true],['#CIRC!','#REF!','sem dados']])
})

test('nome, duplicidade e vínculo após salvar e recarregar',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  const apply=p.locator('#sheet [data-op=apply]')
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name','Vendas')
  await cells.first().fill('12')
  await apply.click()
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name','vendas')
  await cells.first().fill('=Vendas!A1*2')
  await cells.nth(1).click()
  await expect(cells.first()).toHaveValue('24')
  await apply.click()
  await expect(p.locator('#sheet output').first()).toContainText('já existe')
  await p.fill('#sheet-name','Resumo')
  await apply.click()
  await p.waitForFunction('draftState===_snapshotNow()')
  await p.reload()
  await p.click('#lib-close')
  await p.locator('.sheet-preview').last().click({position:{x:40,y:20}})
  await p.click('#cell-bar [data-more]')
  await cells.nth(1).click()
  await expect(cells.first()).toHaveValue('24')
})

test('renomear atualiza vínculos e preserva textos',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  const apply=p.locator('#sheet [data-op=apply]')
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name','Resumo')
  await cells.first().fill('=Vendas!A1&"Vendas!"')
  await apply.click()
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name','Vendas')
  await cells.first().fill('5')
  await apply.click()
  await p.locator('.sheet-preview').last().click({position:{x:40,y:20}})
  await p.click('#cell-bar [data-more]')
  await p.fill('#sheet-name','Pedidos')
  await apply.click()
  expect(await p.evaluate('nodes.n2.sheet.rows[0][0].text')).toBe('=Pedidos!A1&"Vendas!"')
})

test('assistente, sugestão de tabela e seleção externa pelo quadro',async({page:p})=>{
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message))
  const create=async(name:string)=>{
    await p.click('#elements-open');await p.click('#new-table')
    await p.fill('#sheet-name',name)
    await p.click('#sheet [data-op=apply]')
  }
  await create('Vendas')
  await create('Resumo')
  await p.evaluate('nodes.n2.x-=270;nodes.n3.x+=270;renderNode("n2");renderNode("n3")')
  const canvas=p.locator('.sheet-preview')
  await canvas.last().click({position:{x:35,y:20}})
  const bar=p.locator('#cell-bar textarea')
  await bar.fill('=Ven')
  await p.locator('.fx-list:visible [role=option]').filter({hasText:'Vendas'}).click()
  await expect(bar).toHaveValue('=Vendas!')
  await bar.fill('=SE(A1>0;SOMA(')
  await expect(p.locator('.fx-guide:visible strong')).toHaveText('valor')
  await bar.fill('=SOMA(')
  const box=(await canvas.first().boundingBox())!
  await p.mouse.move(box.x+32,box.y+20)
  await p.mouse.down()
  await p.mouse.move(box.x+32,box.y+90,{steps:4})
  await p.mouse.up()
  await expect(bar).toHaveValue('=SOMA(Vendas!A1:A3')
  await expect(bar).toBeFocused()
  await expect(p.locator('#n2 .remote-ref')).toHaveCount(1)
  await p.keyboard.type(')')
  await p.click('#cell-bar .fx-expand')
  await expect(p.locator('#cell-bar')).toHaveClass(/fx-wide/)
  await bar.fill('=SOM')
  await expect(p.locator('.fx-list:visible [aria-selected=true] code')).toHaveText('=SOMA(A1:A5)')
  expect(errors).toEqual([])
})

test('alterações estruturais externas são transacionais',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  await p.locator('#sheet section textarea').first().fill('=Vendas!$B$2+SOMA(Vendas!B1:B3)')
  await p.click('#sheet [data-op=apply]')
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name','Vendas')
  await p.click('#sheet [data-op=apply]')
  const open=async()=>{
    await p.locator('.sheet-preview').last().click({position:{x:30,y:20}})
    await p.click('#cell-bar [data-more]')
    await p.click('#sheet [data-op=row]')
    await p.click('#sheet [data-op=col]')
  }
  const read=()=>p.evaluate('nodes.n2.sheet.rows[0][0].text')
  await open()
  await p.click('#sheet [data-op=cancel]')
  expect(await read()).toBe('=Vendas!$B$2+SOMA(Vendas!B1:B3)')
  await open()
  await p.click('#sheet [data-op=apply]')
  expect(await read()).toBe('=Vendas!$C$3+SOMA(Vendas!C1:C4)')
  await p.keyboard.press('Control+z')
  expect(await read()).toBe('=Vendas!$B$2+SOMA(Vendas!B1:B3)')
})

test('exclusão externa preserva textos, outras origens e intervalos parciais',async({page})=>{
  const value=await page.evaluate(()=>{
    const math=(window as any).eval('GridMath')
    const cell={calc:true,text:'=Vendas!$B$2+SOMA(Vendas!B1:B3)+Outros!A2+A2&"Vendas!B2"'}
    math.shift([[cell]],true,1,true,'vendas')
    return cell.text
  })
  expect(value).toBe('=#REF!+SOMA(Vendas!B1:B2)+Outros!A2+A2&"Vendas!B2"')
})

test('barra expandida preserva fórmula longa, argumento e orientação de erro',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  const input=p.locator('#sheet-entry textarea')
  await p.click('#sheet-entry .fx-expand')
  const value='=SE("a;b"="a;b";SOMA('+Array(80).fill('2').join(';')+');'
  await input.fill(value)
  await expect(p.locator('.fx-guide:visible strong')).toHaveText('[se_não]')
  await p.keyboard.type('0)')
  await expect(input).toHaveValue(value+'0)')
  await p.click('#sheet-entry .fx-expand')
  await expect(input).toHaveValue(value+'0)')
  const cells=p.locator('#sheet section textarea')
  await cells.nth(1).click()
  await expect(cells.first()).toHaveValue('160')
  await cells.nth(1).fill('=1/0')
  await expect(cells.nth(1)).toHaveAttribute('title',/divisor/)
})
