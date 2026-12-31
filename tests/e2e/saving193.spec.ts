import {test,expect} from '@playwright/test'
test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
})
test('salvamentos em fila preservam a última edição e câmera reaproveita captura',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    const commit=PalmCore.commitProject, capture=PalmCore.captureDraft
    let release,count=0
    const gate=new Promise(r=>release=r)
    PalmCore.commitProject=async(...args)=>{await gate;return commit(...args)}
    nodes.n1.text='A';scheduleDraft();const a=writeDraft()
    nodes.n1.text='B';scheduleDraft();const b=writeDraft()
    release()
    await Promise.all([a,b])
    PalmCore.captureDraft=(...args)=>{count++;return capture(...args)}
    viewX+=40;scheduleViewDraft();await autoDraft()
    const row=await readKey(projectKey(activeProject.id))
    return [JSON.parse(row.data).nodes.n1.text,row.view[0]===viewX,count]
  })()`)).toEqual(['B',true,0])
})
test('falha de quota mantém revisão confirmada e permite nova tentativa',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    nodes.n1.text='Salvo';await writeDraft()
    const commit=PalmCore.commitProject,old=activeProject
    PalmCore.commitProject=async()=>{throw new DOMException('quota','QuotaExceededError')}
    nodes.n1.text='Novo';scheduleDraft();const result=await writeDraft()
    const row=await readKey(projectKey(old.id))
    PalmCore.commitProject=commit
    return [result,activeProject===old,row.data===old.data,await writeDraft(),JSON.parse(activeProject.data).nodes.n1.text]
  })()`)).toEqual([false,true,true,true,'Novo'])
})
test('recarga após commit antes da confirmação recupera edição posterior',async({page})=>{
  await page.evaluate(`new Promise(resolve=>{
    const commit=PalmCore.commitProject
    PalmCore.commitProject=async(...args)=>{
      await commit(...args)
      nodes.n1.text='Pendente';scheduleDraft();resolve(true)
      return new Promise(()=>{})
    }
    nodes.n1.text='Confirmado';writeDraft()
  })`)
  await page.reload()
  await page.click('#lib-close')
  await expect.poll(()=>page.evaluate('JSON.parse(activeProject.data).nodes.n1.text')).toBe('Pendente')
})
test('vínculos transitivos e ciclos coincidem com atualização completa',async({page})=>{
  expect(await page.evaluate(`(()=>{
    function table(name,text){return {name,w:[120],h:[36],spans:[],rows:[[{text,calc:text.startsWith('='),bg:'#24262e',align:'left'}]]}}
    nodes.a={id:'a',sheet:table('Origem','5')}
    nodes.b={id:'b',sheet:table('Meio','=Origem!A1*2')}
    nodes.c={id:'c',sheet:table('Fim','=Meio!A1+1')}
    nodes.n1.cellLink={source:'c',row:0,col:0,max:20}
    const read=full=>{Sheets.refreshLinks(full);Sheets.flushLinks();return document.querySelector('#n1 .cell-link').textContent}
    const first=read()
    nodes.a.sheet.rows[0][0].text='8'
    const second=read(),check=read(true)
    nodes.a.sheet=table('Origem','=Fim!A1')
    const cycle=read()
    return [first,second,check,cycle===read(true),cycle!==second]
  })()`)).toEqual(['11','17','17',true,true])
})
test('edição local redesenha só o gráfico da tabela afetada',async({page})=>{
  const result=await page.evaluate(`(()=>{
    const state=JSON.parse(initialTree)
    for(let i=0;i<8;i++){
      const id='t'+i,chart='g'+i
      state.nodes[id]={...state.nodes.n1,id,sheet:{name:'Dados'+i,w:[120],h:[36],spans:[],rows:[[{text:'5',bg:'#24262e',align:'left'}]]}}
      state.nodes[chart]={...state.nodes.n1,id:chart,chart:{source:id,type:'columns',title:id,labels:false,header:false}}
    }
    loadState(state)
    const render=TreeCharts.render
    let calls=0
    TreeCharts.render=(...args)=>{calls++;return render(...args)}
    const measure=full=>{
      calls=0
      const t=performance.now()
      Sheets.refreshLinks(full);Sheets.flushLinks()
      return [calls,performance.now()-t,Array.from(document.querySelectorAll('.tree-chart'),el=>el.getAttribute('aria-label'))]
    }
    measure(true)
    const clean=measure(false)
    nodes.t0.sheet.rows[0][0].text='99'
    const partial=measure(false),full=measure(true)
    return {counts:[clean[0],partial[0],full[0]],equal:JSON.stringify(partial[2])===JSON.stringify(full[2]),times:[clean[1],partial[1],full[1]]}
  })()`) as any
  console.log(result)
  expect(result.counts).toEqual([0,1,8])
  expect(result.equal).toBe(true)
})

test('Metadados de outra janela sobrevivem ao salvamento sem sobrescrever conteúdo concorrente',async({page})=>{
  expect(await page.evaluate(`(async()=>{
    const old=activeProject
    await commitProject({...old,star:true,name:'Renomeada',tag:'#79aefb',revision:old.revision+1},old.revision)
    nodes.n1.text='Edição local';scheduleDraft()
    const ok=await writeDraft(true)
    const saved=await readKey(projectKey(old.id))
    const other=JSON.parse(saved.data)
    other.nodes.n1.text='Edição externa'
    await commitProject({...saved,data:JSON.stringify(other),revision:saved.revision+1},saved.revision)
    nodes.n1.text='Conflito';scheduleDraft()
    const conflict=await writeDraft(true)
    const latest=await readKey(projectKey(old.id))
    return [ok,saved.star,saved.name,treeName,saved.tag,JSON.parse(saved.data).nodes.n1.text,conflict,
      JSON.parse(latest.data).nodes.n1.text,nodes.n1.text]
  })()`)).toEqual([true,true,'Renomeada','Renomeada','#79aefb','Edição local',false,'Edição externa','Conflito'])
  const download=page.waitForEvent('download')
  await page.locator('#draft-status').click()
  expect((await download).suggestedFilename()).toBe('Renomeada.json')
})
