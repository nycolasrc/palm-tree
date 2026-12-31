import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
})

test('grava fora da interface e preserva conteúdo, imagens, histórico e câmera após recarregar',async({page})=>{
  const worker=page.waitForEvent('worker',w=>w.url().includes('draft-worker.js'))
  await page.evaluate(`{
    const c=document.createElement('canvas')
    bgImages.push({id:'img1',layer:activeLayer,x:5000,y:5000,w:200,h:100,src:c.toDataURL(),opacity:100})
    bgImageCounter=2
    nodes.n1.text='Primeira versão'
    protectTree('Teste')
    nodes.n1.text='Segunda versão'
    scheduleDraft()
  }`)
  await worker
  await page.waitForFunction('draftState===_snapshotNow()&&!writing')
  expect(await page.evaluate(`(async()=>{
    const direct=PalmCore.commitProject
    PalmCore.commitProject=()=>Promise.reject(Error('Gravação inesperada na janela'))
    try{
      const src=bgImages[0].src
      nodes.n1.text='Mais recente';scheduleDraft()
      if(!await autoDraft())return false
      viewX=123;scheduleViewDraft()
      if(!await autoDraft())return false
      const row=await readKey(projectKey(activeProject.id))
      const history=JSON.parse(row.history[0].data)
      return [row.view[0],history.nodes.n1.text,history.bgImages[0].src===src,
        JSON.parse(row.data).bgImages[0].src===src]
    }finally{PalmCore.commitProject=direct}
  })()`)).toEqual([123,'Primeira versão',true,true])
  await page.reload()
  await page.click('#lib-close')
  await expect(page.locator('#n1 .node-text')).toHaveText('Mais recente')
})

test('uma edição durante a gravação entra na fila antes de trocar de Tree',async({page})=>{
  await page.evaluate(`{
    const original=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(data){
      Worker.prototype.postMessage=original
      window.releaseSave=()=>original.call(this,data)
    }
    nodes.n1.text='Anterior';scheduleDraft();window.saving=autoDraft()
    nodes.n1.text='Última';scheduleDraft()
  }`)
  await page.click('#library-open')
  await page.waitForFunction('library.open&&library.inert')
  await page.evaluate('releaseSave()')
  await page.waitForFunction('library.open&&!library.inert&&!writing')
  expect(await page.evaluate(`(async()=>[await saving,JSON.parse((await readKey(projectKey(activeProject.id))).data).nodes.n1.text])()`)).toEqual([true,'Última'])
})

test('sem Worker mantém o salvamento e volta a tentar após falha de quota',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    window.Worker=undefined
    const prior=activeProject,commit=PalmCore.commitProject
    PalmCore.commitProject=async()=>{throw new DOMException('quota','QuotaExceededError')}
    nodes.n1.text='Recuperada';scheduleDraft()
    const failed=await autoDraft()
    const intact=prior===activeProject&&draftIndicator.dataset.state==='error'
    PalmCore.commitProject=commit
    return [failed,intact,await autoDraft(),JSON.parse(activeProject.data).nodes.n1.text]
  })()`)).toEqual([false,true,true,'Recuperada'])
})

test('falha de comunicação após o commit não duplica a revisão',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    const old=activeProject
    const Native=Worker
    window.Worker=class extends Native{
      constructor(url){
        super(url)
        this.addEventListener('message',e=>{
          e.stopImmediatePropagation()
          this.dispatchEvent(new Event('messageerror'))
        })
      }
    }
    nodes.n1.text='Confirmada';scheduleDraft()
    const ok=await autoDraft(),row=await readKey(projectKey(old.id))
    return [ok,row.revision-old.revision,activeProject.saveId===row.saveId,JSON.parse(row.data).nodes.n1.text]
  })()`)).toEqual([true,1,true,'Confirmada'])
})

test('salvamento automático preserva favorito concorrente e rejeita conteúdo de outra janela',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    const old=activeProject
    await commitProject({...old,star:true,revision:old.revision+1},old.revision)
    nodes.n1.text='Local';scheduleDraft()
    const ok=await autoDraft(),first=await readKey(projectKey(old.id))
    const other=JSON.parse(first.data)
    other.nodes.n1.text='Externa'
    await commitProject({...first,data:JSON.stringify(other),revision:first.revision+1},first.revision)
    nodes.n1.text='Pendente';scheduleDraft()
    const conflict=await autoDraft(),latest=await readKey(projectKey(old.id))
    return [ok,first.star,conflict,JSON.parse(latest.data).nodes.n1.text,nodes.n1.text]
  })()`)).toEqual([true,true,false,'Externa','Pendente'])
})
