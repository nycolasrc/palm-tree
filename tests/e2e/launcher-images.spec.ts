import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.addInitScript(()=>{
    const get=IDBObjectStore.prototype.get
    const images:string[]=[]
    Object.assign(window,{imagesRead:images})
    IDBObjectStore.prototype.get=function(key){
      if(String(key).startsWith('images:'))images.push(String(key))
      return get.call(this,key)
    }
  })
  await p.goto('/?launcher=1')
  await p.waitForSelector('#lib-items .lib-name')
  await p.evaluate(`(async()=>{
    const s=JSON.parse(initialTree)
    s.bgImages=[{id:'img1',src:0,x:0,y:0,w:80,h:80,layer:'base',opacity:100}]
    s.bgImageCounter=2
    const src=document.createElement('canvas').toDataURL()
    for(let i=0;i<5;i++){
      const p={...makeTree('Arte '+i,JSON.stringify(s)),assetCount:1}
      await PalmCore.commitProject(draftDB,p,0,i===0,false,[src])
      if(!i)await transact('readwrite',store=>store.delete(PalmCore.summaryKey(p.id)))
    }
  })()`)
  await p.evaluate(()=>localStorage.setItem('palm-library-layout',JSON.stringify({view:'compact'})))
  await p.reload()
  await p.waitForSelector('#lib-items .lib-name')
})
test('biblioteca compacta, abre só o banco escolhido e preserva o backup',async({page:p})=>{
  expect(await p.evaluate('imagesRead.length')).toBe(0)
  expect(await p.evaluate('projects.filter(p=>p.assetCount).every(p=>packedRows.has(p))')).toBe(true)
  expect(await p.evaluate('pendingTree.name')).toBe('Arte 0')
  await p.click('.palm-current .lib-name')
  await expect(p.locator('#library')).toBeHidden()
  expect(await p.evaluate('imagesRead')).toEqual([await p.evaluate('PalmCore.assetKey(activeProject.id)')])
  await p.click('#library-open')
  await p.click('#lib-files summary')
  const download=p.waitForEvent('download')
  await p.click('#lib-backup')
  const file=await (await download).path()
  const rows=JSON.parse(await readFile(file,'utf8')).projects
  expect(rows).toHaveLength(6)
  for(const row of rows.filter((r:{name:string})=>r.name.startsWith('Arte')))
    expect(JSON.parse(row.data).bgImages[0].src).toMatch(/^data:image/)
})
test('criar e cancelar não lê imagens de outras Trees',async({page:p})=>{
  await p.click('#lib-new')
  await p.click('#lib-detail header button')
  await expect(p.locator('#library')).toBeVisible()
  await p.click('#lib-new')
  await p.click('#lib-detail .lib-primary')
  await expect(p.locator('#library')).toBeHidden()
  expect(await p.evaluate('imagesRead.length')).toBe(0)
})
test('conflito de revisão impede abrir uma versão antiga e mantém o índice correto',async({page:p})=>{
  await p.evaluate(`(async()=>{
    const old=await resolveProject(pendingTree)
    await commitProject({...old,name:'Revisada',revision:old.revision+1},old.revision)
  })()`)
  await p.click('.palm-current .lib-name')
  await expect(p.locator('#lib-status')).toContainText('mudou')
  await p.evaluate(()=>localStorage.setItem('palm-library-layout',JSON.stringify({view:'compact'})))
  await p.reload()
  await expect(p.locator('.palm-current .lib-name')).toContainText('Revisada')
})

test('pesquisar no índice compacto não carrega os bancos de imagens',async({page:p})=>{
  await p.fill('#lib-search','consulta sem resultados')
  await expect(p.locator('#lib-items')).toHaveAttribute('aria-busy','false')
  await expect(p.locator('#lib-items')).toContainText('Nenhuma Tree encontrada.')
  expect(await p.evaluate('imagesRead.length')).toBe(0)
  expect(await p.evaluate('projects.every(p=>searchIndex.has(p))')).toBe(true)
})
