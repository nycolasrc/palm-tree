import {test, expect, type Locator, type Page} from '@playwright/test'

test.beforeEach(async ({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.click('#new-table')
})

async function drag(page:Page,item:Locator,x:number,y:number){
  await item.hover()
  const b=(await item.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(b.x+b.width/2+x,b.y+b.height/2+y,{steps:6})
  await page.mouse.up()
}

test('AutoSoma, preenchimento relativo e aviso de divisão por zero',async ({page})=>{
  const cells=page.locator('#sheet section textarea')
  await cells.nth(0).fill('10')
  await cells.nth(3).fill('20')
  await cells.nth(6).click()
  await page.click('#sheet .auto-sum')
  await expect(page.locator('#sheet-entry textarea')).toHaveValue('=SOMA(A1:A2)')
  await cells.nth(1).fill('=A1+$A$1')
  await drag(page,page.locator('#sheet .fill-grip'),0,58)
  await expect(cells.nth(7)).toHaveValue('40')
  await cells.nth(7).click()
  await expect(cells.nth(7)).toHaveValue('=A3+$A$1')
  await cells.nth(2).fill('=1/0')
  await expect(cells.nth(2)).toHaveAttribute('aria-invalid','true')
  await cells.nth(2).fill('=1/2')
  await expect(cells.nth(2)).not.toHaveAttribute('aria-invalid','true')
})

test('Ajuste pelo eixo no editor e no quadro, arraste de fórmula no quadro',async ({page})=>{
  await page.locator('#sheet section textarea').first().fill('12345')
  await page.locator('#sheet .size-col').first().dblclick()
  await page.click('#sheet [data-op=apply]')
  const sizes=()=>page.evaluate<{w:number[],h:number[],rows:{text:string}[][]}>('nodes.n2.sheet')
  expect((await sizes()).w[0]).toBeLessThan(120)
  await drag(page,page.locator('.sheet-cols .size-col').first(),30,0)
  const wide=(await sizes()).w[0]
  await page.locator('.sheet-cols .size-col').first().dblclick()
  expect((await sizes()).w[0]).toBe(wide-30)
  await drag(page,page.locator('.sheet-rows .size-row').first(),0,22)
  expect((await sizes()).h[0]).toBe(62)
  await page.locator(".sheet-rows .size-row").first().dblclick()
  expect((await sizes()).h[0]).toBeLessThan(62)
  await page.locator('.sheet-preview').click({position:{x:100,y:24}})
  await page.fill('#cell-bar textarea','=A1+2')
  await drag(page,page.locator('.node .fill-grip'),0,60)
  expect((await sizes()).rows[2][1].text).toBe('=A3+2')
})

test('Redimensiona antes de soltar e restaura com Escape',async ({page})=>{
  const col=page.locator('#sheet .size-col').first()
  const cell=page.locator('#sheet section textarea').first()
  const initial=(await cell.boundingBox())!.width
  await col.hover()
  const b=(await col.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(b.x+b.width/2+50,b.y+b.height/2,{steps:5})
  await expect.poll(async()=>(await cell.boundingBox())!.width).toBe(initial+50)
  await page.mouse.up()
  await page.click('#sheet [data-op=apply]')
  const canvas=page.locator('.sheet-preview')
  const grip=page.locator('.sheet-cols .size-col').first()
  await grip.hover()
  const start=(await canvas.boundingBox())!.width
  const rect=(await grip.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(rect.x+rect.width/2+60,rect.y+rect.height/2,{steps:8})
  await expect.poll(async()=>(await canvas.boundingBox())!.width).toBeCloseTo(start+60,0)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(async()=>(await canvas.boundingBox())!.width).toBe(start)
  await page.evaluate('viewScale=0.75; applyTransform()')
  await grip.hover()
  const scaled=(await canvas.boundingBox())!.width
  await drag(page,grip,45,0)
  await expect.poll(async()=>(await canvas.boundingBox())!.width).toBeCloseTo(scaled+45,0)
  await page.keyboard.press('Control+z')
  await expect.poll(async()=>(await canvas.boundingBox())!.width).toBeCloseTo(scaled,0)
})

test('O + herda dimensões e estilos individuais sem copiar dados',async ({page})=>{
  await page.click('#sheet [data-op=apply]')
  await page.evaluate(`{
    const t=nodes.n2.sheet
    t.w[1]=98
    t.h[1]=66
    Object.assign(t.rows[0][1],{text:'Título',bg:'#121212'})
    Object.assign(t.rows[1][1],{text:'=1+2',calc:true,border:'#123456',fontSize:19,align:'right',italic:true})
    renderNode('n2')
  }`)
  const sheet=()=>page.evaluate<{rows:Record<string,unknown>[][],w:number[],h:number[]}>('nodes.n2.sheet')
  async function add(selector:string){
    const label=page.locator(selector).nth(1)
    await label.hover()
    await label.locator('button').click()
  }
  await add('.sheet-cols>span')
  await add('.sheet-rows>span')
  const t=await sheet()
  expect(t.w[2]).toBe(98)
  expect(t.h[2]).toBe(66)
  expect(t.rows[0][2]).toMatchObject({text:'',bg:'#121212'})
  expect(t.rows[1][1].text).toBe('=1+2')
  for(const v of [t.rows[1][2],t.rows[2][1],t.rows[2][2]]){
    expect(v).toMatchObject({text:'',border:'#123456',fontSize:19,align:'right',italic:true})
    expect(v.calc).toBeUndefined()
  }
})

test('Quebra de linha por célula e dimensões acima dos limites antigos',async ({page})=>{
  const text='um texto longo para testar a quebra automática '.repeat(5)
  await page.locator('#sheet section textarea').first().fill(text)
  await page.getByLabel('Largura da coluna',{exact:true}).fill('650')
  await page.getByLabel('Altura da linha',{exact:true}).fill('310')
  await page.click('#sheet [data-op=apply]')
  const canvas=page.locator('.sheet-preview')
  await canvas.click({position:{x:50,y:30}})
  const button=page.locator('#context-bar #btn-italic + [data-wrap]')
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed','true')
  expect(await page.evaluate('nodes.n2.sheet.w[0]')).toBe(650)
  expect(await page.evaluate('nodes.n2.sheet.h[0]')).toBe(310)
  expect(await page.evaluate('nodes.n2.sheet.rows[0][1].wrap')).toBeUndefined()
  await page.click('#cell-bar [data-more]')
  const first=page.locator('#sheet section textarea').first()
  await expect(first).toHaveCSS('white-space','pre-wrap')
  await expect(first).toHaveValue(text)
  await page.click('#sheet [data-op=apply]')
  await canvas.click({position:{x:50,y:30}})
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed','false')
})

test('Quebra automática expande a linha e preserva o conteúdo',async({page})=>{
  const text='texto longo '.repeat(20)
  await page.locator('#sheet section textarea').first().fill(text)
  await page.click('#sheet [data-op=apply]')
  await page.locator('.sheet-preview').click({position:{x:50,y:20}})
  await page.click('#context-bar #btn-italic + [data-wrap]')
  expect(await page.evaluate('nodes.n2.sheet.h[0]')).toBeGreaterThan(40)
  await expect(page.locator('#cell-bar textarea')).toHaveValue(text)
})

test('Arraste pelos eixos nos dois sentidos, formatação e remoção em lote',async({page})=>{
  await drag(page,page.locator('#sheet section .column').nth(3),-162,0)
  await expect(page.locator('#grid-ref')).toHaveText('B1–C3')
  await page.click('#sheet [data-op=apply]')
  await drag(page,page.locator('.sheet-rows>span').first(),0,37)
  await expect(page.locator('#cell-bar b')).toHaveText('A1:C2')
  await page.click('#btn-italic')
  expect(await page.evaluate('nodes.n2.sheet.rows.map(row=>row.every(v=>!!v.italic))')).toEqual([true,true,false])
  await drag(page,page.locator('.sheet-cols>span').last(),-162,0)
  await expect(page.locator('#cell-bar b')).toHaveText('B1:C3')
  await page.click('#cell-bar [data-more]')
  await page.click('#sheet [data-op=delcol]')
  await expect(page.locator('#sheet section textarea')).toHaveCount(3)
  await drag(page,page.locator('#sheet section .line').first(),0,37)
  await page.click('#sheet [data-op=delrow]')
  await expect(page.locator('#sheet section textarea')).toHaveCount(1)
})

test('Delete limpa apenas as colunas selecionadas e conserva a estrutura',async({page})=>{
  const cells=page.locator('#sheet section textarea')
  for(let i=0;i<3;i++)await cells.nth(i).fill(String(i+1))
  await page.click('#sheet [data-op=apply]')
  await page.locator('.sheet-cols>span').first().click()
  await expect(page.locator('#cell-bar b')).toHaveText('A1:A3')
  await drag(page,page.locator('.sheet-cols>span').first(),162,0)
  await page.keyboard.press('Delete')
  expect(await page.evaluate('nodes.n2.sheet.rows[0].map(v=>v.text)')).toEqual(['','','3'])
})

test('Quebra de linha junto ao itálico atua na coluna e sai ao concluir',async({page})=>{
  await page.click('#sheet [data-op=apply]')
  await page.locator('.sheet-cols>span').first().click()
  const wrap=page.locator('#btn-italic + [data-wrap]')
  await expect(page.locator('#cell-bar [data-wrap]')).toHaveCount(0)
  await wrap.click()
  expect(await page.evaluate('nodes.n2.sheet.rows.map(row=>row.map(v=>!!v.wrap))')).toEqual(Array(3).fill([true,false,false]))
  await page.click('#cell-bar [data-done]')
  await expect(wrap).toBeHidden()
})
