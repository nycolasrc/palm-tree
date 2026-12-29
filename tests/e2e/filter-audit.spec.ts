import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  for(const id of ['lib-close','elements-open','new-table'])await p.click('#'+id)
  await p.locator('#sheet section textarea').first().evaluate(el=>{
    const clipboardData=new DataTransfer()
    clipboardData.setData('text/plain','Mês\tA\tB\tC\tData\nJAN\t12\t16\t20\t01/01/2026\nFEV\t14\t13\t15\t02/01/2026\nMAR\t16\t\t20\t03/01/2026')
    el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
  })
  await p.click('#sheet [data-op=apply]')
  await p.click('.node .sheet-select-all')
  await p.click('#cell-data')
  await p.selectOption('#view-column','-1')
})

test('todas as condições em linhas e células de tipos mistos',async({page:p})=>{
  const cases:[string,string,number,number][]=[
    ['eq','15',1,1],['ne','15',13,3],['display','15',1,1],
    ['gt','15',4,2],['ge','15',5,3],['lt','15',3,2],['le','15',4,2],
    ['starts','fe',1,1],['ends','ev',1,1],['contains','eV',1,1],
    ['before','02/01/2026',1,1],['after','02/01/2026',1,1],['onDate','02/01/2026',1,1],
    ['empty','',1,1],['filled','',14,3]
  ]
  expect(await p.locator('#view-op option').count()).toBe(cases.length+1)
  for(const [op,value,cells,rows] of cases){
    await p.selectOption('#view-op',op)
    if(value)await p.fill('#view-value',value)
    await p.selectOption('#filter-scope','cells')
    await expect(p.locator('#data-count'),op).toHaveText(cells+' de 15 células')
    await p.selectOption('#filter-scope','rows')
    await expect(p.locator('#data-count'),op).toHaveText(rows+' de 3 linhas')
  }
  await p.selectOption('#view-op','gt')
  await p.fill('#view-value','FEV')
  await expect(p.locator('#data-save')).toBeDisabled()
})

test('igual a 15 exibe somente 15 por padrão e preserva os dados da linha',async({page:p})=>{
  await expect(p.locator('#filter-scope')).toHaveValue('cells')
  await p.selectOption('#view-op','eq')
  await p.fill('#view-value','15')
  await p.click('#data-save')
  expect(await p.evaluate('Sheets.chartGrid(nodes.n2.sheet).text[2]')).toEqual(['','','','15',''])
  await p.click('.view-badge')
  await p.selectOption('#filter-scope','rows')
  await p.click('#data-save')
  expect(await p.evaluate('document.querySelector(".sheet-preview").viewRows')).toEqual([0,2])
  expect(await p.evaluate('nodes.n2.sheet.rows[2].slice(0,4).map(c=>c.text)')).toEqual(['FEV','14','13','15'])
})
