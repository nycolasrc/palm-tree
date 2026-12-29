import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await expect(p.locator('#library')).toBeHidden()
})

test('desfazer e criar outra tabela preserva a referência ausente',async({page:p})=>{
  const table=async (value:number)=>p.evaluate(`(()=>{
  const n=nodes[createNode(200,200,'Tabela')];n.sheet={name:'Vendas',rows:[[{text:'${value}',bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]};renderNode(n.id);return [n.id,activeProject.name]})()`)
  await table(20)
  await p.evaluate(`(()=>{nodes.n1.cellLink={source:'n2',row:0,col:0,max:100,style:'value'};renderNode('n1');selectMembers([nodes.n1]);return document.querySelector('#n1 .cell-link').textContent})()`)
  await p.click('#parts-open');await p.fill('#parts form input','Receita');await p.click('#parts form button');await p.waitForSelector('#parts article')
  await p.keyboard.press('Escape')
  await p.evaluate("undo();Object.keys(nodes)")
  await table(900)
  await p.click('#parts-open');await p.selectOption('#parts-scope','all')
  await p.locator('#parts article button').first().click()
  await expect(p.locator('.cell-link')).toHaveText('#REF!')
})

test('modelo externo ignora tabela local de mesmo nome',async({page:p})=>{
  const table=async (value:number)=>p.evaluate(`(()=>{
  const n=nodes[createNode(200,200,'Tabela')];n.sheet={name:'Vendas',rows:[[{text:'${value}',bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]};renderNode(n.id);return [n.id,activeProject.name]})()`)
  await table(20)
  await p.evaluate(`(()=>{const n=nodes[createNode(40,40,'Resumo')];n.sheet=structuredClone(nodes.n2.sheet);n.sheet.name='Resumo';Object.assign(n.sheet.rows[0][0],{text:'=Vendas!A1',calc:true});renderNode(n.id);selectMembers([n]);return Sheets.chartGrid(n.sheet).text})()`)
  await p.click('#parts-open');await p.fill('#parts form input','Receita');await p.click('#parts form button');await p.waitForSelector('#parts article')
  await p.keyboard.press('Escape')
  await p.click('#library-open');await p.click('#lib-new');await p.fill('#lib-detail input:first-of-type','Destino')
  await p.click('#lib-detail .lib-primary');await p.waitForSelector('#library',{state:'hidden'})
  await table(900)
  await p.click('#parts-open');await p.selectOption('#parts-scope','all')
  await p.locator('#parts article button').first().click()
  expect(await p.evaluate('Sheets.chartGrid(nodes.n3.sheet).text[0][0]')).toBe('#REF!')
})

test('colar valores mantém tipos e códigos depois de reabrir',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  for(const [i,v] of [[3,'=1/10000000'],[4,'=1=1'],[5,'="00123"'],[6,'5'],[7,'6'],[8,'7']] as const)await cells.nth(i).fill(v)
  await p.click('#sheet [data-op=apply]')
  const canvas=p.locator('.sheet-preview')
  async function act(x:number,y:number,cmd:string){await canvas.click({position:{x,y},button:'right'});await p.click('#cell-actions :text-is("'+cmd+'")')}
  for(const x of [42,199,380]){await act(x,55,'Copiar');await act(x,90,'Colar · Valores')}
  const read=()=>p.evaluate('GridMath.calculate(nodes.n2.sheet.rows,null,true)[2]')
  expect(await read()).toEqual([1e-7,true,'00123'])
  await p.evaluate('loadState(JSON.parse(_snapshotNow()))')
  expect(await read()).toEqual([1e-7,true,'00123'])
})

test('excluir o penúltimo membro libera os controles da linha',async({page:p})=>{
  await p.evaluate(`(()=>{const w={...makeVector([{x:20,y:60},{x:170,y:80}],'line'),id:wireIdCounter++};wires.push(w);renderWires();selectMembers([w,nodes.n1]);membership('group',false);selectMembers([nodes.n1],true);deleteSelected();selectMembers([w]);return [Object.keys(nodes),w.group,document.querySelectorAll('.vector-grip').length,groupItems().filter(n=>n.group===w.group).length]})()`)
  await expect(p.locator('.vector-grip')).toHaveCount(3)
  await p.evaluate('loadState(JSON.parse(_snapshotNow()));selectMembers([wires[0]])')
  await expect(p.locator('.vector-grip')).toHaveCount(3)
})

test('duplicar Folhas em conjunto preserva as conexões entre cópias',async({page:p})=>{
  await p.evaluate(`(()=>{for(const x of [2000,2600]){
  pageBook.pages.push(TreePages.create(crypto.randomUUID(),'Folha '+x,{x,y:0},{x:x+500,y:400}))
  createNode(x+40,100);createNode(x+260,100)}
  for(const [from,to] of [['n2','n3'],['n3','n4'],['n4','n5']])wires.push({id:wireIdCounter++,from,to,fromSide:'right',toSide:'left'})
  renderWires();return wires.length})()`)
  await p.click('#pt-open')
  for(const name of ['Selecionar todas','Duplicar'])await p.locator('aside.pt-pages').getByRole('button',{name,exact:true}).click()
  expect(await p.evaluate('wires.slice(3).map(w=>[w.from,w.to]).sort()')).toEqual([['n6','n7'],['n7','n8'],['n8','n9']])
  expect(await p.evaluate('undo();wires.length')).toBe(3)
  expect(await p.evaluate('redo();wires.length')).toBe(6)
})
