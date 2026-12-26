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

test('portais salvam a origem, mostram referências e permitem reconectar', async ({page})=>{
  const click = (selector:string)=>page.locator(selector).click()
  const chip=page.locator('.portal-chip')
  await click('#portal-open')
  await page.fill('#portal-search','Pesquisa')
  await click('#portal-list .create')
  await expect(chip).toContainText('Pesquisa')
  await chip.click()
  await expect(page.locator('#portal-back')).toBeVisible()
  await click('#portal-open')
  await expect(page.locator('.incoming')).toContainText('Minha primeira Tree')
  await click('#portal-close')
  await click('#portal-back')
  await expect(chip).toContainText('Pesquisa')
  await page.evaluate("patchProject(portalTarget(nodes.n2.portal),{name:'Ideias'})")
  await expect(chip).toContainText('Ideias')
  await page.evaluate("patchProject(portalTarget(nodes.n2.portal),{trash:true})")
  await expect(chip).toContainText('Reconectar')
  await chip.click()
  await click('.unlink')
  await expect(chip).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(chip).toBeVisible()
  await page.evaluate("patchProject(projects.find(p=>p.trash),{trash:false})")
  await expect(chip).toContainText('Ideias')
  await chip.click({button:'right'})
  await click('#ctx-portal')
  await expect(page.locator('.unlink')).toBeVisible()
})

test('vincula um nó existente e restaura o vínculo entre cópias',async({page})=>{
  await page.locator('#n1').click({button:'right'})
  await page.locator('#ctx-portal').click()
  await page.fill('#portal-search','Outra Tree')
  await page.locator('#portal-list .create').click()
  await expect(page.locator('#n1 .portal-chip')).toContainText('Outra Tree')
  await page.locator('#library-open').click()
  await page.locator('#lib-files summary').click()
  const download=page.waitForEvent('download')
  await page.locator('#lib-backup').click()
  const path=await (await download).path()
  await page.evaluate('window.originalIDs=projects.map(p=>p.id)')
  page.once('dialog',dialog=>dialog.accept())
  await page.setInputFiles('#lib-file',path)
  await page.waitForFunction('projects.length===4')
  expect(await page.evaluate(`(()=>{
    const copies=projects.filter(p=>!window.originalIDs.includes(p.id))
    const target=copies.find(p=>p.name==='Outra Tree')
    return PalmCore.incomingTrees(copies,target.id).length
  })()`)).toBe(1)
})

test('Ctrl+V insere imagem externa e preserva cópia interna', async ({page, context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.mouse.click(110, 210)
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.getContext('2d')!.fillRect(0, 0, 100, 100)
    const png = await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob!)))
    await navigator.clipboard.write([new ClipboardItem({'image/png': png})])
  })
  const images = page.locator('.bg-image-el')
  await page.keyboard.press('Control+v')
  await expect(images).toHaveCount(1)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+v')
  await expect(images).toHaveCount(2)
  await page.keyboard.press('Control+z')
  await expect(images).toHaveCount(1)
})

test('reconexão preserva as edições temporárias em outra Tree', async ({page}) => {
  await page.addInitScript(() => {
    const storage = window.indexedDB
    Object.defineProperty(window, 'indexedDB', {get() {
      if (!sessionStorage.getItem('permitir')) throw new DOMException('Bloqueado','SecurityError')
      return storage
    }})
  })
  await page.reload()
  await expect(page.locator('#storage-reason')).toContainText('bloqueou')
  await page.click('#btn-add-node')
  const count = await page.locator('.node').count()
  await page.evaluate(() => sessionStorage.setItem('permitir','sim'))
  await page.click('#storage-retry')
  await expect(page.locator('#lib-items article')).toHaveCount(2)
  await page.reload()
  await page.click('#lib-close')
  await expect(page.locator('.node')).toHaveCount(count)
})
