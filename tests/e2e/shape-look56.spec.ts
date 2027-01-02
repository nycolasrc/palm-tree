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
  await p.click('#look-tint button')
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
