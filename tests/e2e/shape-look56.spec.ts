import {test,expect} from '@playwright/test'
test('Vidro com cor, desenho à mão, seleção e recarga',async({page:p})=>{
  p.on('pageerror',e=>console.log(e.message))
  await p.route('https://**',r=>r.abort())
  await p.goto('/?launcher=1')
  await p.click('#lib-close')
  await p.waitForFunction('!busy && !!activeProject')
  const open=async()=>{
    await p.click('#figure-button')
    await p.click('#shape-settings')
  }
  await open()
  await p.click('[data-look=glass]')
  await p.click('#look-tint .cp-swatch')
  await p.fill('#cp-hex-input','#C035AA')
  await p.press('#cp-hex-input','Enter')
  await p.screenshot({path:'/tmp/menu56.png'})
  await p.click('#figure-menu [data-figure=rect]')
  await p.mouse.click(460,360)
  const rect=p.locator('#n2')
  await expect(rect.locator('svg.explicit-glass')).toHaveCSS('fill','rgb(192, 53, 170)')
  for(const theme of ['space','glass','terminal','tropical','classic']){
    await p.evaluate(t=>document.documentElement.dataset.theme=t,theme)
    expect(await rect.evaluate(el=>getComputedStyle(el,'::before').backdropFilter)).toContain('blur')
  }
  await open()
  await p.click('[data-look=ink]')
  await p.click('#figure-menu [data-figure=ellipse]')
  await p.mouse.click(710,360)
  const path=p.locator('#n3 > svg path').first()
  const d=await path.getAttribute('d')
  expect(d!.length).toBeGreaterThan(500)
  await p.screenshot({path:'/tmp/ink56.png'})
  await open()
  await p.click('[data-look=plain]')
  await p.click('#look-apply')
  expect(await path.getAttribute('d')).not.toEqual(d)
  await p.keyboard.press('Control+z')
  await expect(path).toHaveAttribute('d',d!)
  await p.evaluate('writeDraft(true)')
  await p.reload()
  await expect(path).toHaveAttribute('d',d!)
  await expect(rect.locator('svg.explicit-glass')).toHaveCSS('fill','rgb(192, 53, 170)')
  await open()
  await p.click('[data-look=glass]')
  await p.click('#look-reset')
  await expect(p.locator('#look-reset')).toBeHidden()
  await p.click('#figure-menu [data-figure=rect]')
  await p.mouse.click(910,440)
  expect(await p.evaluate('nodes.n4.color')).toBe('#243f38')
  await expect(rect.locator('svg.explicit-glass')).toHaveCSS('fill','rgb(192, 53, 170)')
})

test('Menu estreito e contornos das formas em SVG e canvas',async({page:p})=>{
  await p.setViewportSize({width:360,height:640})
  await p.route('https://**',r=>r.abort())
  await p.goto('/?launcher=1')
  await p.click('#lib-close')
  await p.click('#insert-open')
  await p.click('#insert-menu button:text-is("Formas")')
  await p.click('#shape-settings')
  await p.click('[data-look=ink]')
  await expect(p.locator('[data-look=ink]')).toBeInViewport()
  expect(await p.locator('#figure-menu').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await p.click('#figure-menu [data-figure=rect]')
  await p.mouse.click(40,250)
  expect(await p.evaluate(`(()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    for(const option of document.querySelectorAll('#figure-menu [data-figure]')){
      const figure=option.dataset.figure,n={figure,shapeLook:'ink'}
      const d=creativePath(n)
      if(!d||d.includes('NaN')||d===baseShapePath(n))return false
      ctx.stroke(new Path2D(d))
    }
    let exported
    exportFigure(ctx,nodes.n2,document.getElementById('n2'),0,0,160,100,1,{path:(_,d)=>exported=d})
    return exported===document.querySelector('#n2 > svg path').getAttribute('d')
  })()`)).toBe(true)
})

test('paleta comum, exportação e troca de estilo sem perder o degradê',async({page:p})=>{
  await p.route('https://**',r=>r.abort())
  await p.goto('/?launcher=1')
  await p.click('#lib-close')
  await p.waitForFunction('!busy && !!activeProject')
  await p.evaluate("localStorage.setItem('palm-shape-look-v1',JSON.stringify({mode:'glass',tint:'#46b9a8'}))")
  await p.reload()
  await p.waitForFunction('!library.open && !!activeProject && !busy')
  async function choose(mode:string){
    await p.click('#figure-button')
    await p.click('#shape-settings')
    await p.click('[data-look='+mode+']')
  }
  for(const [i,mode] of ['plain','glass','ink'].entries()){
    await choose(mode)
    await expect(p.locator('[data-look='+mode+'] svg')).toHaveCSS('stroke','rgb(103, 206, 160)')
    await p.click('#figure-menu [data-figure=rect]')
    await p.mouse.click(320+i*260,350)
  }
  const colors=`[nodes.n2,nodes.n3,nodes.n4].map(n=>{
    const ctx=document.createElement('canvas').getContext('2d')
    let fill,stroke
    exportFigure(ctx,n,document.getElementById(n.id),0,0,160,100,1,{path:c=>{fill=c.fillStyle;stroke=c.strokeStyle}})
    return [n.color,n.border,n.fontColor,fill,stroke]
  })`
  const expected=Array(3).fill(['#243f38','#67cea0','#d4d4e0','#243f38','#67cea0'])
  expect(await p.evaluate(colors)).toEqual(expected)
  await p.evaluate('writeDraft(true)')
  await p.reload()
  await p.waitForFunction('!!nodes.n4 && !busy')
  expect(await p.evaluate(colors)).toEqual(expected)
  await p.evaluate(`nodes.n2.gradient={angle:0,stops:[{at:0,color:'#ff0000'},{at:100,color:'#00ff00'}]};
    nodes.n3.color='#aabbcc';selectMembers([nodes.n2,nodes.n3])`)
  for(const mode of ['glass','ink','plain']){
    await choose(mode)
    await p.click('#look-apply')
    expect(await p.evaluate('[nodes.n2.shapeLook,nodes.n2.gradient?.stops[0].color,nodes.n3.color]')).toEqual([mode,'#ff0000','#aabbcc'])
  }
})
