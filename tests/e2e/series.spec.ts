import {test,expect,type Page} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await p.click('#elements-open');await p.click('#new-table')
})
const values=(p:Page)=>p.evaluate<string[][]>('nodes.n2.sheet.rows.map(line=>line.map(v=>v.text))')
async function extend(p:Page,full:boolean,preview:string,copy=false){
  const grip=p.locator((full?'#sheet':'.node')+' .fill-grip')
  await grip.hover()
  const b=(await grip.boundingBox())!
  if(copy)await p.keyboard.down('Control')
  await p.mouse.down()
  await p.mouse.move(b.x+b.width/2,b.y+b.height/2+58,{steps:6})
  await expect(p.locator('.fill-tip')).toContainText(preview)
  await p.mouse.up()
  if(copy)await p.keyboard.up('Control')
  await expect(p.locator('.fill-tip')).toHaveCount(0)
}

test('Progressão, prévia, resumo e cópia forçada no quadro',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  await cells.first().fill('5')
  await cells.nth(3).fill('10')
  await cells.nth(1).fill('Item 01')
  await p.click('#sheet [data-op=apply]')
  const canvas=p.locator('.sheet-preview')
  await canvas.hover()
  const b=(await canvas.boundingBox())!
  await p.mouse.move(b.x+32,b.y+20)
  await p.mouse.down()
  await p.mouse.move(b.x+32,b.y+52,{steps:5})
  await p.mouse.up()
  await expect(p.locator('.selection-stats')).toContainText('Soma 15')
  await extend(p,false,'Série · 15')
  await expect(p.locator('.selection-stats')).toHaveText('Qtd. 3 · Soma 30 · Média 10 · Mín. 5 · Máx. 15')
  await canvas.click({position:{x:200,y:17}})
  await extend(p,false,'Copiar · Item 01',true)
  expect((await values(p))[2]).toEqual(['15','Item 01',''])
})
test('Datas, meses e dias da semana no editor',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  for(const [i,[start,last]] of [['28/02/2024','01/03/2024'],['Dezembro','Fevereiro'],['sexta-feira','domingo']].entries()){
    await cells.nth(i).fill(start)
    await extend(p,true,last)
  }
  await p.click('#sheet [data-op=apply]')
  expect((await values(p))[1]).toEqual(['29/02/2024','Janeiro','sábado'])
  expect((await values(p))[2]).toEqual(['01/03/2024','Fevereiro','domingo'])
})
test('Duplo clique usa dados vizinhos e atalhos ajustam fórmulas',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  await cells.nth(3).fill('x')
  await cells.nth(6).fill('y')
  await cells.nth(1).fill('Item 09')
  await p.locator('#sheet .fill-grip').dblclick()
  await expect(cells.nth(7)).toHaveValue('Item 11')
  await cells.first().fill('=B1&$B$1')
  await p.locator('#sheet .column').nth(1).click()
  await p.keyboard.press('Control+d')
  await p.click('#sheet [data-op=apply]')
  expect((await values(p))[2][0]).toBe('=B3&$B$1')
  await p.locator('.sheet-rows>span').first().click()
  await p.keyboard.press('Control+r')
  expect((await values(p))[0][2]).toBe('=D1&$B$1')
})
test('Duplo clique no quadro termina no último vizinho',async({page:p})=>{
  const cells=p.locator('#sheet section textarea')
  await cells.nth(1).fill('1')
  await cells.nth(3).fill('x')
  await p.click('#sheet [data-op=apply]')
  await p.locator('.sheet-preview').click({position:{x:200,y:18}})
  await p.locator('.node .fill-grip').dblclick()
  expect((await values(p)).map(row=>row[1])).toEqual(['1','2',''])
})

test('Resumo no canto inferior direito evita a barra inferior e some ao sair',async({page:p})=>{
  await p.click('#sheet [data-op=apply]')
  await p.locator('.sheet-cols>span').first().click()
  const stats=p.locator('.selection-stats')
  for(const width of [1280,560]){
    await p.setViewportSize({width,height:720})
    const box=(await stats.boundingBox())!,dock=(await p.locator('#dock').boundingBox())!
    expect(box.x+box.width).toBeCloseTo(width-12,0)
    expect(box.y+box.height).toBe(width===1280?708:654)
    expect(box.x>dock.x+dock.width||box.y+box.height<dock.y).toBe(true)
  }
  await p.keyboard.press('Escape')
  await expect(stats).toBeHidden()
})
