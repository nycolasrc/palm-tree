import {test,expect} from '@playwright/test'

test('cantos de cartões e contornos únicos em zoom alto e na exportação',async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/')
  await p.click('#lib-close')
  await p.click('#n1 .node-text')
  await p.click('#elements-open');await p.click('#add-task')
  await p.click('#elements-open');await p.click('#new-table')
  await p.locator('#sheet section textarea').nth(4).fill('10')
  await p.click('#sheet [data-op=apply]')
  await p.evaluate(`{
    clearSelection();viewScale=4;applyTransform()
    const t=nodes.n2
    Object.assign(t,{w:242,h:114})
    t.sheet.rows.flat().forEach(c=>c.border='#ffffff')
    renderNode(t.id)
    Object.assign(nodes.n1,{showTitle:true,headerColor:'#555555',border:'#ffffff'})
    renderNode('n1')
    const c=createNode(1000,1000)
    Object.assign(nodes[c],{w:220,h:135,chart:{source:t.id,type:'columns',header:true,labels:true},headerColor:'#555555',border:'#ffffff'})
    renderNode(c)
    createNode(1500,1500)
  }`)
  await expect(p.locator('#n1')).toHaveCSS('border-radius','12px')
  await expect(p.locator('#n1 .node-header')).toHaveCSS('border-top-left-radius','11px')
  await expect(p.locator('#n4 > .node-green-bar')).not.toHaveCSS('clip-path','none')
  for(const selector of ['.sheet-preview','.tree-chart']){
    const pixels=await p.locator(selector).evaluate((el:HTMLCanvasElement)=>{
      const ctx=el.getContext('2d')!
      const pixel=(x:number,y:number)=>Array.from(ctx.getImageData(x,y,1,1).data)
      return [pixel(0,0)[3],pixel(el.width-1,el.height-1)[3],pixel(el.width/2,1),pixel(el.width/2,5)]
    })
    expect(pixels.slice(0,2)).toEqual([0,0])
    expect(pixels[2]).toEqual([255,255,255,255])
    expect(pixels[3]).not.toEqual([255,255,255,255])
  }
  const widths=await p.locator('.sheet-preview').evaluate((el:HTMLCanvasElement)=>{
    const ctx=el.getContext('2d')!
    return [0,80,152].map(y=>{
      let count=0
      for(let i=Math.max(0,y-6);i<y+6;i++)if(ctx.getImageData(50,i,1,1).data[0]===255)count++
      return count
    })
  })
  expect(widths).toEqual([4,4,4])
  expect(await p.evaluate(`(()=>{
    const c=document.createElement('canvas');c.width=880;c.height=540
    renderExportTile(c,1000,1000,4)
    return Array.from(c.getContext('2d').getImageData(440,1,1,1).data)
  })()`)).toEqual([255,255,255,255])
})
