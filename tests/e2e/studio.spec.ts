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
