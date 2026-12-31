import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
})

test('um cálculo por tabela, sem ocultar valores de vínculos quando o gráfico tem filtro',async({page})=>{
  expect(await page.evaluate(`(()=>{
    const state=JSON.parse(initialTree),base=state.nodes.n1
    const cell=text=>({text,bg:'#24262e',align:'left',calc:text.startsWith('=')})
    state.nodes.n1.sheet={name:'Fonte',w:[100,100],h:[38,38],spans:[],
      rows:[['2','=A1*2'],['8','=A2*2']].map(row=>row.map(cell)),
      view:{filters:[{col:1,op:'gt',value:'5',solo:true}]}}
    for(let j=0;j<2;j++){
      const id='g'+j
      state.nodes[id]={...base,id,sheet:undefined,chart:{source:'n1',type:'columns',range:[0,j,1,j]}}
    }
    state.nodes.k={...base,id:'k',sheet:undefined,cellLink:{source:'n1',row:0,col:1,max:10}}
    const calc=GridMath.calculate
    let calls=0
    GridMath.calculate=(...args)=>{calls++;return calc(...args)}
    try{
      loadState(state)
      const initial=calls
      const read=()=>[document.querySelector('#k .cell-link').textContent,
        document.querySelector('#g1 canvas').chartModel.points.map(p=>p.values[0])]
      const old=read()
      Sheets.refreshLinks(true);Sheets.flushLinks()
      const chart=document.querySelector('#g0 canvas'),model=chart.chartModel
      const cellB=nodes.n1.sheet.rows[0][1]
      cellB.text='=A1*3';calls=0;Sheets.flushLinks()
      const partial=[calls,read(),model===chart.chartModel]
      nodes.n1.sheet.rows[0][0].text='5';Sheets.flushLinks()
      const latest=read()
      Sheets.refreshLinks(true);Sheets.flushLinks()
      return [initial,old,partial,latest,read()]
    }finally{GridMath.calculate=calc}
  })()`)).toEqual([1,['4',[16]],[1,['6',[6,16]],true],['15',[15,16]],['15',[15,16]]])
})

test('redesenho durante a digitação equivale ao quadro completo inclusive em erros e cantos',async({page})=>{
  await page.evaluate(`(()=>{
    const state=JSON.parse(initialTree)
    const cell=text=>({text,calc:text.startsWith('='),bg:'#24262e',align:'left'})
    const n=state.nodes.n1
    Object.assign(n,{x:120,y:200,w:475,h:198,sheet:{name:'Teste',w:[110,100,100],h:[38,38],spans:[],
      rows:[['10','=A1*2','fixo'],['outro','42','=10/A1']].map(row=>row.map(cell))}})
    loadState(state)
  })()`)
  await page.locator('#n1 .sheet-preview').click({position:{x:30,y:25}})
  const counts=await page.evaluate(`(()=>{
    const canvas=document.querySelector('#n1 .sheet-preview'),ctx=canvas.getContext('2d')
    const fill=ctx.fillText,input=document.querySelector('.cell-editor')
    const counts=[]
    try{
      for(const val of ['2','0','3','=A1','5']){
        let draws=0
        ctx.fillText=function(...args){draws++;return fill.apply(this,args)}
        input.value=val;input.dispatchEvent(new Event('input',{bubbles:true}))
        const fresh=document.createElement('canvas')
        fresh.width=canvas.width;fresh.height=canvas.height
        Sheets.paint(fresh.getContext('2d'),nodes.n1.sheet,0,0,fresh.width,fresh.height,2)
        counts.push([draws,canvas.toDataURL()===fresh.toDataURL()])
      }
      return counts
    }finally{ctx.fillText=fill}
  })()`)
  expect(counts).toEqual([[6,true],[3,true],[3,true],[3,true],[3,true]])
  await page.keyboard.press('Escape')
  expect(await page.evaluate('nodes.n1.sheet.rows[0][0].text')).toBe('10')
})

test('cálculo combinado mantém números, máscaras, datas, ciclos e limites',async({page})=>{
  expect(await page.evaluate(`(()=>{
    const rows=[['001','1,25','10/03/2026','50%','=B1+1','=F1','=1/0','9'.repeat(400)],
      ['=F1','=D1','=C1','=SEERRO(G1;0)','=A1',...Array(45).fill('=SOMA(A1:H1)')]]
      .map(row=>row.map(text=>({text,calc:text.startsWith('=')})))
    rows[0][0].numberFormat='text'
    rows[1][1].numberFormat='percent'
    rows[1][2].numberFormat='date'
    const check=rows=>{
      const a=new Map(),b=new Map()
      const text=GridMath.calculate(rows,a),raw=GridMath.calculate(rows,null,true)
      const combined=GridMath.calculate(rows,b,'both')
      return JSON.stringify([text,raw,[...a]])===JSON.stringify([combined.results,combined.raw,[...b]])
    }
    const heavy=Array.from({length:50},(_,i)=>Array.from({length:50},(_,j)=>
      i<45?{text:'2'}:{text:'=SOMA(A1:AX45)',calc:true}))
    return [check(rows),check(heavy)]
  })()`)).toEqual([true,true])
})
