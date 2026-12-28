import {launch,board} from './load-tools.mjs'
import assert from 'node:assert/strict'

const browser=await launch()
try {
  const {page,memory}=await board(browser)
  await page.click('#pt-open')
  const panel=page.locator('aside.pt-pages')
  const action=name=>panel.getByRole('button',{name,exact:true}).first().click()
  await action('Criar')
  await action('Duplicar')
  await page.click('#pt-present')
  await action('＋ Apresentação')
  await page.fill('#lib-detail input','Ensaio')
  await page.click('#lib-detail .lib-primary')
  await page.evaluate(`(async()=>{
    for(let i=1;i<100;i++){
      const id='n'+(i+1)
      nodes[id]={...nodes.n1,id,x:i%10*230,y:Math.floor(i/10)*140}
      renderNode(id)
    }
    nodeIdCounter=101
    scheduleDraft()
    if(!await writeDraft())throw Error('gravação inicial')
  })()`)
  const primary=await page.evaluate('activeProject.id')
  await page.evaluate("importProject(JSON.parse(initialTree),'Secundária')")
  const secondary=await page.evaluate('activeProject.id')
  async function open(id){
    await page.evaluate(async id=>{
      await refresh()
      await openProject(projects.find(p=>p.id===id))
    },id)
  }
  await open(primary)
  const start=performance.now()
  const minutes=Number(process.env.PALM_MINUTES||30)
  let cycle=0,checkpoint=0
  while(true){
    const mark=performance.now()
    cycle++
    await page.evaluate(async cycle=>{
      saveUndo()
      nodes.n1.text='Edição '+cycle
      renderNode('n1')
      viewScale=cycle%2?1.25:1
      viewX=cycle%10*12
      applyTransform()
      scheduleDraft()
      if(!await writeDraft())throw Error('falha ao salvar')
    },cycle)
    if(!await panel.getByRole('button',{name:'Prévia',exact:true}).first().isVisible())await page.click('#pt-present')
    await action('Prévia')
    await page.locator('.pt-playing').waitFor()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(600)
    await page.keyboard.press('Escape')
    await page.locator('.pt-playing').waitFor({state:'detached'})
    const elapsed=(performance.now()-start)/60000
    const sample=elapsed>=checkpoint
    const before=sample?await memory():null
    await open(secondary)
    assert.equal(await page.evaluate('activeProject.id'),secondary)
    await open(primary)
    assert.equal(await page.evaluate('nodes.n1.text'),'Edição '+cycle)
    if(sample){
      const reopened=await memory()
      await page.reload()
      await page.click('#lib-close')
      assert.equal(await page.evaluate('nodes.n1.text'),'Edição '+cycle)
      console.log(JSON.stringify({elapsedMin:+elapsed.toFixed(2),cycle,before,reopened,reloaded:await memory()}))
      if(elapsed>=minutes)break
      checkpoint=Math.min(minutes,checkpoint+5)
    }
    await page.waitForTimeout(Math.max(0,15000-(performance.now()-mark)))
  }
}finally{await browser.close()}
