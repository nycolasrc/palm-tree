import {test,expect} from '@playwright/test'
test.beforeEach(async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await context.route('https://**',r=>r.abort())
  await page.goto('/')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open')
  await page.evaluate("viewX=viewY=0;viewScale=1;applyTransform();nodes.n1.text='Nota'.repeat(100);nodes.n1.color='#123456';renderNode('n1');selectMembers([nodes.n1])")
})

test('menu mantém o nó e textos externos longos',async({page:p})=>{
  await p.keyboard.press('Control+c')
  const menu=async()=>{
    await p.mouse.click(800,420,{button:'right'})
    await p.click('#ctx-paste-clipboard')
  }
  await menu()
  await p.waitForFunction('!!nodes.n2')
  expect(await p.evaluate('[nodes.n2.color,nodes.n2.text.length]')).toEqual(['#123456',400])
  await p.evaluate(()=>navigator.clipboard.writeText('🍃'.repeat(250)))
  await menu()
  await p.waitForFunction('!!nodes.n3')
  expect(await p.evaluate('nodes.n3.text')).toBe('🍃'.repeat(250))
})
test('outra aba usa a seleção mais recente',async({page:p,context})=>{
  await p.keyboard.press('Control+c')
  const other=await context.newPage()
  await other.goto('/')
  await other.click('#lib-close')
  await other.waitForFunction('!library.open')
  await other.evaluate("nodes.n1.text='Outra';selectMembers([nodes.n1])")
  await other.keyboard.press('Control+c')
  await p.bringToFront()
  await p.keyboard.press('Control+v')
  await p.waitForFunction('!!nodes.n2')
  expect(await p.evaluate('nodes.n2.text')).toBe('Outra')
})
test('posição original, cursor, origem fora da vista e colar conteúdo',async({page:p})=>{
  await p.keyboard.press('Control+c')
  await p.keyboard.press('Control+Alt+Shift+v')
  await p.waitForFunction('!!nodes.n2')
  expect(await p.evaluate('nodes.n2.x===nodes.n1.x&&nodes.n2.y===nodes.n1.y')).toBe(true)
  await p.mouse.move(750,450)
  await p.keyboard.press('Control+Alt+v')
  await p.waitForFunction('!!nodes.n3')
  expect(await p.evaluate('Math.abs(pastePoint().x-nodes.n3.x-nodes.n3.w/2)<1')).toBe(true)
  await p.evaluate("nodes.n3.text='anterior';nodes.n3.color='#ff0000';renderNode('n3')")
  await p.keyboard.press('Alt+Shift+v')
  await p.waitForFunction('nodes.n3.text===nodes.n1.text')
  expect(await p.evaluate('nodes.n3.color')).toBe('#ff0000')
  await p.keyboard.press('Control+z')
  expect(await p.evaluate('nodes.n3.text')).toBe('anterior')
  await p.evaluate('viewX=viewY=-4000;applyTransform()')
  await p.keyboard.press('Control+v')
  expect(await p.evaluate('nodes.n4.x>4000&&nodes.n4.y>4000')).toBe(true)
})
test('Ctrl+D repete o movimento, permite alinhar e evita colisão com outra cópia',async({page:p})=>{
  await p.keyboard.press('Control+d')
  await p.evaluate("nodes.n2.x=nodes.n1.x+250;nodes.n2.y=nodes.n1.y;renderNode('n2')")
  await p.keyboard.press('Control+d')
  await p.keyboard.press('Control+d')
  expect(await p.evaluate('[nodes.n3.x-nodes.n1.x,nodes.n4.x-nodes.n1.x,nodes.n4.y-nodes.n1.y]')).toEqual([500,750,0])
  await p.keyboard.press('Alt+Shift+ArrowRight')
  await p.keyboard.press('Alt+Shift+ArrowDown')
  expect(await p.evaluate('nodes.n5.x>nodes.n4.x&&nodes.n5.y===nodes.n4.y&&nodes.n6.x===nodes.n5.x&&nodes.n6.y>nodes.n5.y')).toBe(true)
  for(let i=0;i<2;i++){
    await p.evaluate('selectMembers([nodes.n1])')
    await p.keyboard.press('Control+d')
  }
  expect(await p.evaluate('nodes.n8.x-nodes.n7.x')).toBe(30)
})
test('o segundo membro do grupo também impede sobreposição',async({page:p})=>{
  expect(await p.evaluate(`(()=>{
    const a=nodes.n1,b=nodes[createNode(a.x+200,a.y)],other=nodes[createNode(0,0)]
    other.x=b.x+30;other.y=b.y+30
    a.group=b.group='g'
    selectMembers([a,b]);copySelected();pasteClipboard()
    return selection().map(n=>n.x).sort((a,b)=>a-b).map((x,i)=>x-[a,b][i].x)
  })()`)).toEqual([60,60])
})
test('imagens, traços e linhas não se empilham',async({page:p})=>{
  expect(await p.evaluate(`(()=>{
    addBgImage(document.createElement('canvas').toDataURL(),100,100,120,80)
    boardPointer={x:700,y:430}
    pencilDrawings=[{layer:activeLayer,points:[[40,50],[100,50]],size:8,color:'#fff',style:'gel'}]
    wires=[{...makeVector([{x:20,y:60},{x:170,y:80}],'line'),id:wireIdCounter++}]
    renderWires()
    return [bgImages[0],pencilDrawings[0],wires[0]].map(item=>{
      selectMembers([item]);copySelected()
      return new Set([1,2,3].map(()=>{pasteClipboard();return pasteAnchor(selection()[0]).x})).size
    })
  })()`)).toEqual([3,3,3])
})

test('o realce é transitório e respeita animações desativadas',async({page:p})=>{
  expect(await p.evaluate(`(()=>{
    const flashes=()=>[...transformRoot.children].filter(el=>el.style.outlineOffset==='4px').length
    document.documentElement.classList.add('motion-off')
    duplicateSelected()
    const off=flashes()
    document.documentElement.classList.remove('motion-off')
    duplicateSelected()
    return [off,flashes()]
  })()`)).toEqual([0,1])
  await p.waitForFunction("![...transformRoot.children].some(el=>el.style.outlineOffset==='4px')")
})
test('colagens externas consecutivas de imagem e texto mantêm posições distintas',async({page:p})=>{
  await p.evaluate(async()=>{
    const canvas=document.createElement('canvas')
    const png=await new Promise<Blob>(resolve=>canvas.toBlob(blob=>resolve(blob!)))
    await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
  })
  for(let i=0;i<3;i++)await p.keyboard.press('Control+v')
  await p.waitForFunction('bgImages.length===3')
  expect(await p.evaluate('new Set(bgImages.map(img=>img.x)).size')).toBe(3)
  await p.evaluate(()=>navigator.clipboard.writeText('Teste '+ 'a'.repeat(415)))
  for(let i=0;i<3;i++)await p.keyboard.press('Control+v')
  expect(await p.evaluate('new Set(Object.values(nodes).filter(n=>n.text.length===421).map(n=>n.x)).size')).toBe(3)
})
test('Ctrl+D reproduz o deslocamento de Alt e arraste',async({page:p})=>{
  await p.evaluate("snapEnabled=false;moveNode('n1',370,160)")
  const board=await p.locator('#canvas-wrap').boundingBox()
  await p.keyboard.down('Alt')
  await p.mouse.move(390,board!.y+172)
  await p.mouse.down()
  await p.mouse.move(590,board!.y+232,{steps:5})
  await p.mouse.up()
  await p.keyboard.up('Alt')
  await expect(p.locator('.node')).toHaveCount(2)
  await p.keyboard.press('Control+d')
  expect(await p.evaluate('[nodes.n3.x-nodes.n2.x,nodes.n3.y-nodes.n2.y]')).toEqual(await p.evaluate('[nodes.n2.x-nodes.n1.x,nodes.n2.y-nodes.n1.y]'))
})
