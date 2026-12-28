import {test,expect} from '@playwright/test'

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100"/></svg>'
const file = {name:'foto.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)}

test.beforeEach(async({page})=>{
  await page.route('https://**',route=>route.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
})

test('lote preserva ordem, proporção, histórico e reabertura',async({page})=>{
  const pick=page.waitForEvent('filechooser')
  await page.click('#btn-insert-image')
  const chooser=await pick
  expect(chooser.isMultiple()).toBeTruthy()
  await chooser.setFiles([file,{...file,name:'quebrada.svg',buffer:Buffer.from('x')},
    {...file,name:'segunda.svg',buffer:Buffer.from(svg.replace('160','80'))}])
  const images=page.locator('.bg-image-el')
  await expect(images).toHaveCount(2)
  await expect(page.locator('#image-notice')).toContainText('2 de 3')
  expect(await page.evaluate('bgImages.map(i=>i.w/i.h)')).toEqual([1.6,.8])
  expect(await page.evaluate('bgImages[0].x+bgImages[0].w<bgImages[1].x && selectedBgImageIds.size===2')).toBe(true)
  await page.keyboard.press('Control+z')
  await expect(images).toHaveCount(0)
  await page.evaluate('redo()')
  await expect(images).toHaveCount(2)
  await page.setInputFiles('#image-file-input',file)
  await expect(images).toHaveCount(3)
  await page.evaluate('writeDraft()')
  await page.reload()
  await page.click('#lib-close')
  await expect(images).toHaveCount(3)
})

test('arquivos soltos usam o ponto do cursor com zoom e câmera deslocada',async({page})=>{
  await page.evaluate('viewScale=2;viewX=-45;viewY=30;applyTransform()')
  const dataTransfer=await page.evaluateHandle(svg=>{
    const dt=new DataTransfer()
    for(const name of ['a.svg','b.svg'])dt.items.add(new File([svg],name,{type:'image/svg+xml'}))
    return dt
  },svg)
  const board=page.locator('#canvas-wrap')
  const rect=(await board.boundingBox())!
  const event={dataTransfer,clientX:rect.x+400,clientY:rect.y+250}
  await board.dispatchEvent('dragover',event)
  await expect(board).toHaveClass(/image-drop/)
  await board.dispatchEvent('drop',event)
  await expect(board).not.toHaveClass(/image-drop/)
  await expect(page.locator('.bg-image-el')).toHaveCount(2)
  expect(await page.evaluate(`(()=>{
    const [a,b]=bgImages
    return [(a.x+b.x+b.w)/2,a.y+a.h/2,a.layer===activeLayer]
  })()`)).toEqual([222.5,110,true])
})

test('trocar de Tree durante a leitura cancela a inserção',async({page})=>{
  await page.evaluate(`(async()=>{
    const batch=insertBoardImages([new File([${JSON.stringify(svg)}],'a.svg',{type:'image/svg+xml'})],{x:0,y:0})
    loadState(JSON.parse(initialTree))
    await batch
  })()`)
  await expect(page.locator('.bg-image-el')).toHaveCount(0)
})
