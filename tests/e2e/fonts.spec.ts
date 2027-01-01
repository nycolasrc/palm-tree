import {test,expect} from '@playwright/test'

test('fontes locais carregam offline e a escolha persiste na Tree',async({page})=>{
  await page.route('https://**',route=>route.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.click('#n1 .node-text')
  await page.click('#font-picker-btn')
  const names='Kalam|Caveat|Nunito|Patrick Hand|Manrope|DM Sans|Quicksand|Lora|JetBrains Mono|Pixelify Sans|Cinzel|Lexend'.split('|')
  for(const name of names){
    await expect(page.getByText(name,{exact:true}).and(page.locator('.fp-option'))).toHaveCount(1)
    expect(await page.evaluate(async n=>(await document.fonts.load('16px "'+n+'"','Criação, café e ação')).length,name)).toBeGreaterThan(0)
  }
  await page.getByText('Pixelify Sans',{exact:true}).and(page.locator('.fp-option')).click()
  await expect(page.locator('#n1 .node-text')).toHaveCSS('font-family',/Pixelify Sans/)
  await page.waitForFunction('draftState===_snapshotNow()')
  await page.reload()
  await page.click('#lib-close')
  await expect(page.locator('#n1 .node-text')).toHaveCSS('font-family',/Pixelify Sans/)
})

test('Lista de fontes usa a rolagem do tema até a última opção',async({page})=>{
  await page.goto('/?launcher=1')
  await page.click('#lib-close')
  await page.click('#n1 .node-text')
  await page.click('#font-picker-btn')
  const list=page.locator('#font-picker-dropdown')
  for(const theme of ['classic','glass','space']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme)
    await expect(list).toHaveCSS('scrollbar-width','thin')
    await expect(list).toHaveCSS('color-scheme','dark')
    await expect(list).toHaveCSS('scrollbar-color',/rgba\(0, 0, 0, 0\)/)
    await list.evaluate(el=>el.scrollTop=el.scrollHeight)
    await expect(list.locator('.fp-option').last()).toBeInViewport()
  }
})
