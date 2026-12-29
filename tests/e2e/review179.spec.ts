import {test,expect,type Page} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await p.click('#elements-open');await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  for(const [i,value] of ['Dia','Vendas','Taxa','20','=A2*2','10','5','=A3*2','3'].entries())
    await cells.nth(i).fill(value)
  await p.click('#sheet [data-op=apply]')
  await p.locator('.sheet-preview').click({position:{x:190,y:55}})
})
async function drag(p:Page,x:number,start=50,end=92){
  const r=(await p.locator('.sheet-preview').boundingBox())!
  await p.mouse.move(r.x+x,r.y+start)
  await p.mouse.down()
  await p.mouse.move(r.x+x,r.y+end,{steps:5})
  await p.mouse.up()
}
test('cópia relativa, seleção e Ctrl+D seguem a projeção',async({page:p})=>{
  await p.click('[data-quick=asc]')
  await p.locator('.sheet-cols>span').nth(1).click()
  await p.click('[data-quick=rule]')
  await p.click('[data-action=heat]')
  await expect(p.locator('.selection-stats')).toContainText('Soma 50')
  await drag(p,190)
  await p.evaluate(`window.clip=new DataTransfer();document.querySelector('.cell-editor').dispatchEvent(new ClipboardEvent('copy',{clipboardData:clip,bubbles:true,cancelable:true}))`)
  await drag(p,370)
  await p.evaluate(`document.querySelector('.cell-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData:clip,bubbles:true,cancelable:true}))`)
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(r=>r[2].text)')).toEqual(['=B2*2','=B3*2'])
  await drag(p,45,92,50)
  await p.keyboard.press('Control+d')
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(r=>r[0].text)')).toEqual(['5','5'])
})
test('filtro no cabeçalho não amplia a seleção no editor',async({page:p})=>{
  await p.locator('.axis-filter').nth(1).click()
  await p.click('.quick-filter-scope button:last-child')
  await p.click('[data-action=value]:text-is("10")')
  await p.locator('.sheet-cols>span').nth(1).click()
  await p.click('#cell-bar [data-more]')
  await expect(p.locator('#sheet .marked')).toHaveCount(1)
})
test('seleções separadas, Shift, menu e colagem especial',async({page:p})=>{
  const canvas=p.locator('.sheet-preview')
  await canvas.click({position:{x:370,y:90},modifiers:['Control']})
  await p.click('#btn-bold')
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(r=>r.slice(1).map(v=>!!v.bold))')).toEqual([[true,false],[false,true]])
  await canvas.click({position:{x:45,y:55}})
  await p.keyboard.press('Shift+ArrowDown')
  await expect(p.locator('#cell-bar b')).toHaveText('A2:A3')
  await canvas.click({position:{x:45,y:90},button:'right'})
  await p.click('#cell-actions :text-is("Copiar")')
  await canvas.click({position:{x:370,y:55},button:'right'})
  await p.click('#cell-actions :text-is("Colar · Valores")')
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(r=>r[2].text)')).toEqual(['20','5'])
})
test('regras sem duplicação, ícones junto com barras e limites editáveis',async({page:p})=>{
  for(const key of ['heat','heat','arrows3','bars']){
    await p.click('[data-quick=rule]')
    if(key==='arrows3')await p.click('[data-action=sets]')
    await p.click('[data-action='+key+']')
  }
  expect(await p.evaluate('nodes.n2.sheet.rows[1][1].otherRules.length')).toBe(2)
  expect(await p.evaluate('Sheets.current().symbol.key')).toBe('arrows3')
  expect(await p.evaluate('Sheets.current().progress')).toBe(1)
  await p.click('[data-quick=rule]')
  await p.click('#quick-gallery .quick-more')
  await p.selectOption('#rule-index','1')
  await p.selectOption('[data-key=unit]','number')
  await p.fill('[data-key=v0]','12')
  await p.fill('[data-key=v1]','30')
  await p.check('[data-key=reverse]')
  await p.click('#data-save')
  expect(await p.evaluate('Sheets.current().symbol.index')).toBe(0)
})
test('rosca mantém série quando a origem fica oculta',async({page:p})=>{
  await p.click('[data-quick=chart]')
  await p.click('#chart-editor [data-type=ring]')
  await p.click('#chart-editor [type=submit]')
  await p.locator('.sheet-preview').click({position:{x:190,y:55}})
  await p.click('[data-quick=organize]')
  await p.click('[data-action=col]')
  await expect(p.locator('.tree-chart')).toHaveAttribute('aria-label',/Série oculta/)
})
test('tipos, intervalo, paleta e destaque nos dois sentidos',async({page:p})=>{
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.click('[data-quick=chart]')
  for(const kind of ['scatter','area','pie','stack','bars','percent','combo','columns']){
    await p.click('#chart-editor [data-type='+kind+']')
    await expect(p.locator('#chart-editor [type=submit]')).toBeEnabled()
  }
  await p.click('[data-chart-tab=data]')
  await p.fill('#chart-range','A1:C3')
  await p.click('[data-chart-tab=look]')
  await p.click('#chart-palettes button:nth-child(2)')
  await p.click('#chart-editor [type=submit]')
  const chart=p.locator('.tree-chart')
  await p.locator('.sheet-preview').hover({position:{x:190,y:55}})
  await expect(p.locator('.chart-point')).toHaveCount(1)
  const point=await p.evaluate<{x:number,y:number}>(`(()=>{const c=document.querySelector('.tree-chart'),h=c.hits[0];return {x:(h.x+h.w/2)*c.clientWidth/c.width,y:(h.y+h.h/2)*c.clientHeight/c.height}})()`)
  await chart.hover({position:point})
  await expect(p.locator('.linked-cell')).toHaveCount(1)
  await expect(p.locator('#chart-hover')).toContainText('Vendas')
  expect(errors).toEqual([])
})
test('Ctrl e arraste acrescentam uma área e preservam as lacunas',async({page:p})=>{
  await p.keyboard.down('Control')
  await drag(p,370)
  await p.keyboard.up('Control')
  await p.click('#btn-bold')
  expect(await p.evaluate('nodes.n2.sheet.rows.slice(1).map(r=>r.slice(1).map(v=>!!v.bold))')).toEqual([[true,true],[false,true]])
})
test('grade 50 por 50 reutiliza resultados e desenha destaques',async({page:p})=>{
  expect(await p.evaluate(`(()=>{
    const t=structuredClone(nodes.n2.sheet),cache=new Map();
    t.w=Array(50).fill(60);t.h=Array(50).fill(32);
    t.rows=t.h.map((_,i)=>t.w.map((_,j)=>({text:String(i*50+j),bg:'#222222',align:'left',rule:{id:'a',op:'heat'}})));
    const c=document.createElement('canvas');c.width=3000;c.height=1600;
    const ctx=c.getContext('2d');
    Sheets.paint(ctx,t,0,0,3000,1600);
    const grid=Sheets.chartGrid(t,cache);
    return [grid===Sheets.chartGrid(t,cache),grid.raw[49][49],ctx.getImageData(2980,1580,1,1).data[3]];
  })()`)).toEqual([true,2499,255])
})

test('menu de célula aplica somente o estilo sem substituir a fórmula',async({page:p})=>{
  const canvas=p.locator('.sheet-preview')
  await p.evaluate("nodes.n2.sheet.rows[1][0].fontColor='#cc4433'")
  await canvas.click({position:{x:45,y:55},button:'right'})
  await p.click('#cell-actions :text-is("Copiar estilo")')
  await canvas.click({position:{x:190,y:55},button:'right'})
  await p.click('#cell-actions :text-is("Colar estilo")')
  expect(await p.evaluate('nodes.n2.sheet.rows[1][1]')).toMatchObject({fontColor:'#cc4433',text:'=A2*2'})
})
