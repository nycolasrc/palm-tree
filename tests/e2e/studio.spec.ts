import {test,expect} from '@playwright/test'

test('Preferências persistem e podem ser restauradas',async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1')
  const scale=page.locator('#studio-scale')
  for(const value of ['100','115']){
    await page.click('#lib-settings')
    await page.locator('#studio').getByText('Aparência',{exact:true}).click()
    await expect(scale).toHaveValue(value)
    if(value==='100'){
      await scale.press('End')
      await expect(scale).toHaveValue('115')
      await page.reload()
    }
  }
  await page.getByText('Restaurar aparência').click()
  await expect(scale).toHaveValue('100')
})

test('Restaura as abas em ordem e respeita a opção de iniciar na biblioteca',async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1')
  await page.click('#lib-close')
  await expect(page.locator('#library')).toBeHidden()
  await page.click('#library-open')
  await page.click('#lib-new')
  await page.fill('#lib-detail input:first-of-type','Segunda')
  await page.click('#lib-detail .lib-primary')
  const tabs=page.locator('#tree-tabs [aria-pressed]')
  await expect(tabs).toHaveCount(2)
  await tabs.first().click()
  await expect(tabs.first()).toHaveAttribute('aria-pressed','true')
  await page.reload()
  await expect(tabs).toHaveText(['Minha primeira Tree','Segunda'])
  await expect(tabs.first()).toHaveAttribute('aria-pressed','true')
  await tabs.last().click()
  await expect(tabs.last()).toHaveAttribute('aria-pressed','true')
  await page.click('#library-open')
  await page.click('#lib-settings')
  await page.getByText('Restaurar abas ao iniciar').click()
  await page.keyboard.press('Escape')
  await page.click('#lib-close')
  await expect(page.locator('#library')).toBeHidden()
  await page.reload()
  await expect(page.locator('#lib-items article').first()).toBeVisible()
  await expect(tabs).toHaveCount(0)
})
