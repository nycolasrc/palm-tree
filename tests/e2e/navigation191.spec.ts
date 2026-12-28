import {test,expect} from '@playwright/test'

test.beforeEach(async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
  await page.evaluate('viewX=viewY=0;viewScale=1;applyTransform()')
})

test('o indicador preserva o texto e a câmera mantém o ponto da roda',async({page})=>{
  const label=page.locator('#zoom-label')
  const node=await label.evaluateHandle(el=>el.firstChild)
  const mutations=await page.evaluate(`(()=>{
    const observer=new MutationObserver(()=>{})
    observer.observe(zoomLabel,{childList:true,characterData:true,subtree:true})
    viewScale=1.004;applyTransform()
    return observer.takeRecords().length
  })()`)
  expect(mutations).toBe(0)
  const r=(await page.locator('#canvas-wrap').boundingBox())!
  await page.mouse.move(r.x+420,r.y+270)
  await page.mouse.wheel(0,-120)
  await expect(label).toHaveText('110%')
  expect(await node.evaluate(n=>n?.isConnected)).toBe(true)
  const point=await page.evaluate('screenToWorld(420,270)') as {x:number,y:number}
  expect(point.x).toBeCloseTo(420/1.004)
  expect(point.y).toBeCloseTo(270/1.004)
  for (const [factor,text] of [[100,'400%'],[0.001,'10%'],[10,'100%']] as const){
    await page.evaluate('zoomBy('+factor+')')
    await expect(label).toHaveText(text)
  }
})

test('arraste preserva o SVG e recalcula desvios, rótulos, setas e portas',async({page})=>{
  await page.evaluate(`{
    snapEnabled=false
    moveNode('n1',60,130)
    createNode(720,130);createNode(380,130);createNode(800,410)
    nodes.n4.angle=30
    wires=[
      {id:1,from:'n1',to:'n2',fromSide:'right',toSide:'left',route:'smart'},
      {id:2,from:'n3',to:'n4',fromSide:'right',toSide:'left',direction:'both',label:'Teste',width:6},
      {id:3,from:'n2',to:'n4',fromSide:'bottom',toSide:'top'}
    ]
    wireIdCounter=4;clearSelection();renderWires()
  }`)
  const path=page.locator('#w1')
  const old=await path.getAttribute('d')
  await page.locator('#n3').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)).then(()=>{}))
  const r=(await page.locator('#n3').boundingBox())!
  await page.mouse.move(r.x+45,r.y+12)
  await page.mouse.down()
  const stable=await page.locator('#w3').elementHandle()
  await page.mouse.move(r.x+45,r.y+235,{steps:6})
  await page.mouse.up()
  expect(await stable?.evaluate(n=>n.isConnected)).toBe(true)
  expect(await path.getAttribute('d')).not.toBe(old)
  const geometry=`Array.from(wiresGroup.children,g=>Array.from(g.children,n=>[
    n.tagName,n.getAttribute('d'),n.getAttribute('x'),n.getAttribute('y'),
    n.textContent,n.style.strokeDasharray,n.style.strokeLinejoin,n.style.strokeWidth
  ]))`
  const incremental=await page.evaluate(geometry)
  await page.evaluate('renderWires()')
  expect(await page.evaluate(geometry)).toEqual(incremental)
  await page.keyboard.press('Control+z')
  await expect(path).toHaveAttribute('d',old!)
})

test('movimentos no mesmo quadro conservam a última posição ao soltar',async({page})=>{
  const result=await page.evaluate(`(()=>{
    const fire=(type,x,y,buttons)=>canvasWrap.dispatchEvent(new MouseEvent(type,{
      bubbles:true,cancelable:true,button:1,buttons,clientX:x,clientY:y
    }))
    fire('mousedown',110,220,4)
    for(let i=1;i<=30;i++)fire('mousemove',110+i*4,220+i,4)
    const pending=cameraFrame!==0
    fire('mouseup',230,250,0)
    return [pending,cameraFrame,viewX,viewY,transformRoot.style.transform,svgLayer.style.transform]
  })()`)
  expect(result).toEqual([true,0,120,30,'translate(120px, 30px) scale(1)','translate(120px, 30px) scale(1)'])
})
