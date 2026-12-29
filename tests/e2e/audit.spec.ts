import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await p.click('#elements-open')
  await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  for(const [i,v] of ['Produto','Qtd','Preço','Água','12','=B2*2','Suco','3','=B3*2'].entries())
    await cells.nth(i).fill(v)
  await cells.nth(5).click()
})

test('último resultado removido pelo filtro não transfere edição ao título',async({page:p})=>{
  await p.click('#grid-data')
  await p.selectOption('#view-op','lt')
  await p.fill('#view-value','10')
  await p.click('#data-save')
  await p.click('#sheet [data-op=apply]')
  await p.locator('.sheet-preview').click({position:{x:190,y:58}})
  await p.locator('#cell-bar textarea').fill('15')
  await p.keyboard.press('Enter')
  await expect(p.locator('.cell-editor')).toHaveCount(0)
  await p.keyboard.press('7')
  expect(await p.evaluate('nodes.n2.sheet.rows[0][1].text')).toBe('Qtd')
})

test('colar TSV em ordem inversa mantém endereços após reabrir',async({page:p})=>{
  await p.click('#grid-data')
  await p.click('#order-options summary')
  await p.selectOption('#view-order','asc')
  await p.click('#data-save')
  await p.click('#sheet [data-op=apply]')
  await p.locator('.sheet-preview').click({position:{x:45,y:55}})
  await p.locator('.cell-editor').evaluate(el=>{
    const clipboardData=new DataTransfer()
    clipboardData.setData('text/plain','=B3*2\t100\n=B2*2\t200')
    el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
  })
  await p.keyboard.press('Escape')
  const values=()=>p.evaluate('nodes.n2.sheet.rows.slice(1).map(row=>row[0].text)')
  expect(await values()).toEqual(['=B2*2','=B3*2'])
  await p.reload()
  await p.click('#lib-close')
  expect(await values()).toEqual(['=B2*2','=B3*2'])
})

test('cancelar preserva desfazer e refazer',async({page:p})=>{
  await p.click('#sheet [data-op=apply]')
  const edit=async(value:string,key:string)=>{
    await p.locator('.sheet-preview').click({position:{x:190,y:55}})
    await p.locator('#cell-bar textarea').fill(value)
    await p.keyboard.press(key)
  }
  await edit('20','Enter')
  await p.keyboard.press('Escape')
  await expect(p.locator('.cell-editor')).toHaveCount(0)
  await edit('99','Escape')
  await expect(p.locator('.cell-editor')).toHaveCount(0)
  await p.keyboard.press('Control+z')
  await expect.poll(()=>p.evaluate('nodes.n2.sheet.rows[1][1].text')).toBe('12')
  await edit('88','Escape')
  await p.keyboard.press('Control+y')
  await expect.poll(()=>p.evaluate('nodes.n2.sheet.rows[1][1].text')).toBe('20')
})

test('entrada manual brasileira distingue milhar de decimal',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  for(const [i,v] of ['1.234','R$ 1.234','1.234,00','=SOMA(A1:C1)','0.125','1,234'].entries())
    {
      await cells.nth(i).click()
      await cells.nth(i).fill(v)
    }
  await p.click('#sheet [data-op=apply]')
  expect(await p.evaluate('GridMath.calculate(nodes.n2.sheet.rows,null,true)[1]')).toEqual([3702,0.125,1.234])
})
