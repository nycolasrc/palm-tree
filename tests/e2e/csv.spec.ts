import {test,expect,type Page} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.click('#elements-open');await page.click('#new-table')
})
async function loadCSV(page:Page,text:string){
  const ready=page.waitForEvent('filechooser')
  await page.click('#csv-open')
  await (await ready).setFiles({name:'Caixa.csv',mimeType:'text/csv',buffer:Buffer.from(text)})
  await expect(page.locator('#csv-review')).toBeVisible()
}
test('Importa CSV do Excel com aspas, acentos e números sem executar fórmulas',async({page:p})=>{
  await loadCSV(p,'\uFEFFsep=;\r\nNome;Valor;Nota\r\n"Café; pão";12,50;"linha 1\r\n""dois"""\r\n001;=1+1;\r\n')
  await expect(p.locator('#csv-status')).toContainText('3 × 3')
  await expect(p.locator('#csv-sample tr').nth(1).locator('td').first()).toHaveText('Café; pão')
  await p.click('#csv-confirm')
  await p.click('#sheet [data-op=apply]')
  expect(await p.evaluate('GridMath.calculate(nodes.n2.sheet.rows)')).toEqual([
    ['Nome','Valor','Nota'],['Café; pão','12,50','linha 1\n"dois"'],['001','=1+1','']])
})
test('Importação parcial preserva a origem e só aplica após confirmação',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  await cells.first().fill('Preservar')
  await cells.nth(4).click()
  await loadCSV(p,'A,B\n3,4')
  await expect(p.locator('#csv-mode')).toHaveValue('insert')
  await expect(p.locator('#csv-note')).toContainText('B2 até C3')
  await p.click('#csv-back')
  await expect(cells.nth(4)).toHaveValue('')
  await loadCSV(p,'A\tB\n3\t4')
  await p.click('#csv-confirm')
  await expect(cells.first()).toHaveValue('Preservar')
  await expect(cells.nth(8)).toHaveValue('4')
  await p.click('#sheet [data-op=cancel]')
  await expect(p.locator('.sheet-preview')).toHaveCount(0)
})
test('Bloqueia excesso e aspas abertas sem cortar dados',async({page:p})=>{
  for(const text of [Array(51).fill('x').join(';'),Array(51).fill('y').join('\n'),'"incompleto','']){
    await loadCSV(p,text)
    await expect(p.locator('#csv-confirm')).toBeDisabled()
    await p.click('#csv-back')
  }
})
