import {test,expect} from '@playwright/test'
test('Desvio em curva acompanha obstáculos e preserva desfazer',async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open && !!activeProject && !busy')
  await page.evaluate(`(()=>{
    viewX=viewY=0;viewScale=1;applyTransform()
    Object.assign(nodes.n1,{x:40,y:250});renderNode('n1')
    createNode(910,250);createNode(465,250)
    wires.push({id:wireIdCounter++,from:'n1',to:'n2',fromSide:'right',toSide:'left'})
    clearSelection();selectedWireIds.add(wires[0].id);renderWires();updateStatus()
  })()`)
  const button=page.locator('#wire-tools [value="smartCurve"]')
  await button.click({timeout:4000})
  await expect(button).toHaveAttribute('aria-pressed','true')
  expect(await page.evaluate(`(()=>{
    const path=wirePath(wires[0].id),r=itemRect(nodes.n3)
    for(let i=0;i<path.getTotalLength();i+=2){
      const p=path.getPointAtLength(i)
      if(p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)return false
    }
    return path.getAttribute('d').includes('C')
  })()`)).toBe(true)
  await page.evaluate("nodes.n3.y=550;renderNode('n3');refreshWireGeometry(['n3'])")
  expect(await page.evaluate("wirePath(wires[0].id).getAttribute('d')")).toBe(await page.evaluate("vectorPath({...wires[0],route:''})"))
  await page.keyboard.press('Control+z')
  expect(await page.evaluate("wires[0].route||''")).toBe('')
})
