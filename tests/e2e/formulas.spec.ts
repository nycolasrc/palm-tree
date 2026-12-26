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
  await p.click('#new-table')
  const cells=p.locator('#sheet section input')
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
  await expect(p.locator('#cell-bar input')).toHaveValue('=A1*2')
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
