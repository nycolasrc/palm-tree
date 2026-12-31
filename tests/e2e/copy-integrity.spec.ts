import {test,expect} from '@playwright/test'

test.beforeEach(async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await expect(p.locator('#library')).toBeHidden()
})

test('modelo sem tabela pede reconexão em outra Tree',async({page:p})=>{
  const table=async (value:number)=>p.evaluate(`(()=>{
  const n=nodes[createNode(200,200,'Tabela')];n.sheet={name:'Vendas',rows:[[{text:'${value}',bg:'#24262e',align:'left'}]],w:[162],h:[40],header:false,spans:[]};renderNode(n.id);return [n.id,activeProject.name]})()`)
  await table(20)
  await p.evaluate(`(()=>{nodes.n1.cellLink={source:'n2',row:0,col:0,max:100,style:'value'};renderNode('n1');selectMembers([nodes.n1]);return document.querySelector('#n1 .cell-link').textContent})()`)
  await p.click('#parts-open');await p.fill('#parts form input','Receita');await p.click('#parts form button');await p.waitForSelector('#parts article')
  await p.keyboard.press('Escape')
  await p.click('#library-open');await p.click('#lib-new');await p.fill('#lib-detail input:first-of-type','Destino')
  await p.click('#lib-detail .lib-primary');await p.waitForSelector('#library',{state:'hidden'})
  await table(900)
  await p.click('#parts-open');await p.selectOption('#parts-scope','all')
  await p.locator('#parts article button').first().click()
  await expect(p.locator('.cell-link')).toContainText('Reconecte')
})

test('linha duplicada isoladamente recupera os controles',async({page:p})=>{
  const state=await p.evaluate(`(()=>{
    const w={...makeVector([{x:20,y:60},{x:170,y:80}],'line'),id:wireIdCounter++};
    wires.push(w);renderWires();selectMembers([w,nodes.n1]);membership('group',false);
    selectMembers([w],true);duplicateSelected();
    return [!!wires.at(-1).group,document.querySelectorAll('.vector-grip').length]
  })()`)
  expect(state).toEqual([false,3])
})

test('colar fórmulas ignora valores, mover mantém referências e colar valores mantém decimais',async({page:p})=>{
  await p.click('#elements-open');await p.click('#new-table')
  const cells=p.locator('#sheet section textarea')
  for(const [i,v] of [[3,'12'],[4,'=A2*2'],[5,'99'],[6,'1,234'],[7,'=A3*2'],[8,'88']] as const)await cells.nth(i).fill(v)
  await p.click('#sheet [data-op=apply]')
  const canvas=p.locator('.sheet-preview')
  async function act(x:number,y:number,cmd:string){await canvas.click({position:{x,y},button:'right'});await p.click('#cell-actions :text-is("'+cmd+'")')}

  await act(42,55,'Copiar')
  await act(380,55,'Colar · Fórmulas')
  expect(await p.evaluate('nodes.n2.sheet.rows[1][2].text')).toBe('99')
  await act(199,55,'Recortar')
  await act(380,90,'Colar · Tudo')
  expect(await p.evaluate('nodes.n2.sheet.rows[2][2].text')).toBe('=A2*2')
  await act(42,90,'Copiar')
  await act(199,55,'Colar · Valores')
  await p.click('#cell-bar textarea')
  for(const key of ['End','Space','Enter'])await p.keyboard.press(key)
  expect(await p.evaluate('GridMath.calculate(nodes.n2.sheet.rows,null,true)[1][1]')).toBe(1.234)
  await act(380,90,'Copiar')
  await act(380,55,'Colar · Fórmulas')
  expect(await p.evaluate('nodes.n2.sheet.rows[1][2].text')).toBe('=A1*2')
})

test('substituir por CSV descarta inserções provisórias e permite desfazer',async({page:p})=>{
  for(const name of ['Resumo','Vendas']){
  await p.click('#elements-open');await p.click('#new-table')
  await p.fill('#sheet-name',name)
  const cells=p.locator('#sheet section textarea')
  if(name==='Resumo')await cells.first().fill('=Vendas!A2')
  else await cells.nth(3).fill('15')
  await p.click('#sheet [data-op=apply]')
  }
  const read=()=>p.evaluate('Sheets.chartGrid(nodes.n2.sheet).text[0][0]')
  expect(await read()).toBe('15')
  await p.locator('.sheet-preview').last().click({position:{x:30,y:20}})
  await p.click('#cell-bar [data-more]')
  await p.click('#sheet [data-op=row]')
  await p.setInputFiles('#csv-file',{name:'teste.csv',mimeType:'text/csv',buffer:Buffer.from('Valor;Nome\n50;Lu\n90;Bi')})
  await p.selectOption('#csv-mode','replace')
  await p.click('#csv-confirm')
  await p.click('#sheet [data-op=apply]')
  expect(await read()).toBe('50')
  await p.keyboard.press('Control+z')
  expect(await read()).toBe('15')
})

test('Ctrl+V em sequência desloca cada cópia e reaproveita a posição desfeita',async({page:p})=>{
  await p.evaluate('selectMembers([nodes.n1])')
  await p.keyboard.press('Control+c')
  const positions=()=>p.evaluate('Object.values(nodes).map(n=>[n.x-nodes.n1.x,n.y-nodes.n1.y])')
  for(let i=0;i<3;i++)await p.keyboard.press('Control+v')
  const expected=[[0,0],[30,30],[60,60],[90,90]]
  expect(await positions()).toEqual(expected)
  await p.keyboard.press('Control+z')
  expect(await positions()).toEqual(expected.slice(0,3))
  await p.keyboard.press('Control+v')
  expect(await positions()).toEqual(expected)
})

test('colagens repetidas mantêm a distância entre membros do grupo',async({page:p})=>{
  expect(await p.evaluate(`(()=>{
    const a=nodes.n1,b=nodes[createNode(a.x+300,a.y,'B')]
    a.group=b.group='grupo'
    selectMembers([a,b]);copySelected()
    return [1,2,3].map(()=>{
      pasteClipboard()
      const [x,y]=[...selectedNodeIds].map(id=>nodes[id]).sort((a,b)=>a.x-b.x)
      return [x.x-a.x,x.y-a.y,y.x-x.x,y.y-x.y,x.group===y.group]
    })
  })()`)).toEqual([[30,30,300,0,true],[60,60,300,0,true],[90,90,300,0,true]])
})
