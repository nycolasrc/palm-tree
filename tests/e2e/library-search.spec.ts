import {test,expect,type Page} from '@playwright/test'

async function open(page:Page){
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1')
  await expect(page.locator('.lib-name')).toHaveCount(1)
}
async function search(page:Page,value:string,names:string[]){
  await page.fill('#lib-search',value)
  await expect(page.locator('#lib-items')).toHaveAttribute('aria-busy','false')
  await expect(page.locator('.lib-name')).toHaveText(names)
}

test('nomes são imediatos, o conteúdo chega em lotes e apenas a última busca prevalece',async({page})=>{
  await open(page)
  await page.evaluate(`{
    libraryIndexer.stop()
    const original=Worker.prototype.postMessage
    window.resumeWorker=()=>{Worker.prototype.postMessage=original}
    window.waiting=[]
    Worker.prototype.postMessage=function(data){waiting.push(()=>original.call(this,data))}
    projects=Array.from({length:150},(_,i)=>{
      const s=JSON.parse(initialTree)
      s.nodes.n1.text=i===149?'Informação final':'primeira consulta'
      return {...makeTree('Projeto '+i,JSON.stringify(s)),updated:i}
    })
    projects[0].name='Informação imediata'
    projects[1].folder='Álgebra'
    drawLibrary()
  }`)
  await page.fill('#lib-search','primeira consulta')
  await page.waitForFunction('waiting.length===2')
  await expect(page.locator('#lib-items')).toHaveAttribute('aria-busy','true')
  await expect(page.getByText('Nenhuma Tree encontrada.')).toHaveCount(0)
  await page.fill('#lib-search','informacao')
  await expect(page.locator('.lib-name')).toHaveText('Informação imediata')
  await page.evaluate('waiting.splice(0).forEach(send=>send())')
  await page.waitForFunction('waiting.length===2')
  await page.evaluate('waiting.splice(0).forEach(send=>send())')
  await page.waitForFunction('waiting.length===1')
  await page.evaluate('resumeWorker();waiting.shift()()')
  await expect(page.locator('#lib-items')).toHaveAttribute('aria-busy','false')
  await expect(page.locator('.lib-name')).toHaveText(['Projeto 149','Informação imediata'])
  await search(page,'algebra',['Projeto 1'])
  expect(await page.evaluate('waiting.length')).toBe(0)
})

test('reutiliza revisões intactas e acompanha edição, renomeação, lixeira e restauração',async({page})=>{
  await open(page)
  await page.evaluate(`(async()=>{
    const s=JSON.parse(initialTree)
    s.nodes.n1.text='Antiguidade'
    const p=makeTree('Caderno',JSON.stringify(s))
    await commitProject(p,0)
    await refresh()
  })()`)
  await search(page,'antiguidade',['Caderno'])
  expect(await page.evaluate(`(async()=>{
    const before=searchIndex.get(projects.find(p=>p.name==='Caderno'))
    await refresh()
    return !!before&&before===searchIndex.get(projects.find(p=>p.name==='Caderno'))
  })()`)).toBe(true)
  await page.click('.lib-name')
  await expect(page.locator('#library')).toBeHidden()
  await page.evaluate("nodes.n1.text='Evolução';scheduleDraft()")
  await page.click('#library-open')
  await expect(page.locator('.lib-name')).toHaveCount(2)
  await search(page,'antiguidade',[])
  await search(page,'evolucao',['Caderno'])
  await page.evaluate("patchProject(projects.find(p=>p.name==='Caderno'),{name:'História'})")
  await search(page,'caderno',[])
  await search(page,'historia',['História'])
  await page.evaluate("patchProject(projects.find(p=>p.name==='História'),{trash:true})")
  await search(page,'evolucao',[])
  await page.evaluate("changeScope('trash')")
  await search(page,'evolucao',['História'])
  await page.evaluate("patchProject(projects.find(p=>p.name==='História'),{trash:false})")
  await page.evaluate("changeScope('recent')")
  await search(page,'evolucao',['História'])
})

test('alternativa sem Worker mantém o filtro de Folhas, campos de busca e árvores ilegíveis',async({page})=>{
  await page.addInitScript('window.Worker=undefined')
  await open(page)
  await page.evaluate(`{
    const s=JSON.parse(initialTree)
    s.pageBook={pages:[{name:'Orçamento'}]}
    Object.assign(s.nodes.n1,{title:'Prólogo',frameName:'Região',sheet:{name:'Saídas'}})
    s.wires=[{label:'Conexão'}]
    projects=[makeTree('Livro',JSON.stringify(s)),makeTree('Ilegível','{'),makeTree('Outro')]
    drawLibrary()
  }`)
  for(const term of ['orcamento','prologo','regiao','saidas','conexao'])await search(page,term,['Livro'])
  await search(page,'ilegivel',['Ilegível'])
  await page.selectOption('#lib-filter','pages')
  await search(page,'',['Livro'])
})

test('fechar a biblioteca cancela a indexação pendente',async({page})=>{
  await open(page)
  await page.evaluate(`{
    libraryIndexer.stop()
    Worker.prototype.postMessage=function(){window.sent=true}
    searchIndex.delete(projects[0])
  }`)
  await page.fill('#lib-search','inexistente')
  await page.waitForFunction('window.sent')
  await page.click('#lib-close')
  await expect(page.locator('#library')).toBeHidden()
  await expect(page.locator('#lib-items')).toBeEmpty()
  await expect.poll(()=>page.workers().length).toBe(0)
})

test('uma correspondência no conteúdo aparece antes de terminar o último lote',async({page})=>{
  await open(page)
  await page.evaluate(`{
    libraryIndexer.stop()
    const original=Worker.prototype.postMessage
    window.held=[]
    Worker.prototype.postMessage=function(data){held.push(()=>original.call(this,data))}
    projects=Array.from({length:60},(_,i)=>{
      const s=JSON.parse(initialTree)
      s.nodes.n1.text=i===0||i===59?'Vulcão':''
      return {...makeTree('Projeto '+i,JSON.stringify(s)),updated:i}
    })
    drawLibrary()
  }`)
  await page.fill('#lib-search','vulcao')
  await page.waitForFunction('held.length===2')
  await page.evaluate('held.shift()()')
  await expect(page.locator('.lib-name')).toHaveText('Projeto 59')
  await expect(page.locator('#lib-items')).toHaveAttribute('aria-busy','true')
  await page.evaluate('held.shift()()')
  await expect(page.locator('.lib-name')).toHaveText(['Projeto 59','Projeto 0'])
  await expect(page.locator('#lib-items')).toHaveAttribute('aria-busy','false')
})
