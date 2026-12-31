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
