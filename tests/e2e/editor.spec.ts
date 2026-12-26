import { test, expect } from '@playwright/test'

test.beforeEach(async ({page}) => {
  await page.context().route('https://**',route=>route.abort())
  await page.goto('/')
  await page.locator('#lib-close').click()
  await expect(page.locator('#library')).toBeHidden()
})

test('criar ramo, desfazer, refazer e recuperar após recarregar', async ({page}) => {
  await page.mouse.click(100,200)
  await page.keyboard.press('n')
  await page.keyboard.press('Alt+Enter')
  const wires = page.locator('.wire')
  await expect(wires).toHaveCount(1)
  await page.keyboard.press('Control+z')
  await expect(wires).toHaveCount(0)
  await page.keyboard.press('Control+y')
  await expect(wires).toHaveCount(1)
  await page.waitForFunction('JSON.parse(draftState).wires.length === 1')
  await page.reload()
  await page.locator('#lib-close').click()
  await expect(wires).toHaveCount(1)
})

test('recupera sessão antiga e impede sobrescrita em outra aba', async ({page,context}) => {
  await page.evaluate(`(async()=>{
    const old = JSON.parse(initialTree)
    delete old.layers
    delete old.activeLayer
    delete old.nodes.n1.layer
    old.nodes.n1.text = 'Original'
    await transact('readwrite',store=>{
      store.clear()
      store.put({data:JSON.stringify(old),name:'Antiga',view:[40,70,1.2],revision:5},'latest')
    })
  })()`)
  await page.reload()
  await page.locator('#lib-close').click()
  expect(await page.evaluate('[nodes.n1.text,viewX,treeName]')).toEqual(['Original',40,'Antiga'])
  const other = await context.newPage()
  await other.goto('/')
  await other.locator('#lib-close').click()
  await page.evaluate("nodes.n1.text='Editada'; writeDraft()")
  expect(await other.evaluate("nodes.n1.text='Outra'; writeDraft()")).toBe(false)
  await page.reload()
  await page.locator('#lib-close').click()
  expect(await page.evaluate('nodes.n1.text')).toBe('Editada')
})
