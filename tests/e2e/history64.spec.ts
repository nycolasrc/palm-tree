import {test,expect} from '@playwright/test'

test('histórico preserva fotos, nós e fios intactos e restaura mudanças estruturais',async({page})=>{
  await page.route('https://**',r=>r.abort())
  await page.goto('/?launcher=1')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open&&!busy&&!!activeProject')
  const result=await page.evaluate(`(()=>{
    createNode(320,100)
    createNode(580,100)
    Object.assign(nodes.n2,{figure:'rect',w:120,h:80,group:'g'})
    nodes.n3.group='g'
    renderNode('n2')
    const src=document.createElement('canvas').toDataURL()
    bgImages.push({id:'img1',x:50,y:60,w:100,h:100,layer:activeLayer,src,opacity:100})
    renderBgImage('img1',bgImages[0])
    for(const [from,to] of [['n1','n2'],['n2','n3']])
      wires.push({id:wireIdCounter++,from,to,fromSide:'right',toSide:'left'})
    renderWires()
    const original=_snapshotNow(),img=document.getElementById('img1'),node=document.getElementById('n1')
    saveUndo()
    Object.assign(wires[0],{direction:'both',color:'#ff0000',label:'teste',route:'smart'})
    renderWires()
    const keep=wirePath(wires[1].id),edited=_snapshotNow()
    undo()
    const back=_snapshotNow()===original && keep.isConnected && !obstacleRoutes.has(wires[0].id)
    redo()
    const forward=_snapshotNow()===edited && keep.isConnected && obstacleRoutes.has(wires[0].id)
      &&wirePath(wires[0].id).parentNode.querySelectorAll('.arrow-head').length===2
    saveUndo()
    nodes.n2.x+=40;nodes.n3.x+=40
    renderNode('n2');renderNode('n3');refreshWireGeometry(['n2','n3'])
    const moved=_snapshotNow()
    undo()
    const group=_snapshotNow()===edited
    redo()
    const stable=_snapshotNow()===moved&&node.isConnected&&img.isConnected&&keep.isConnected
    saveUndo()
    wires[0].color='#00ff00';renderWires()
    const path=wirePath(wires[0].id)
    undo()
    const color=path.isConnected&&path.parentNode.querySelector('.arrow-head').getAttribute('fill')==='#ff0000'
    redo()
    saveUndo();wires.pop();renderWires();undo()
    return [back,forward,group,stable,color,wires.length===2&&!!wirePath(wires[1].id)]
  })()`)
  expect(result).toEqual([true,true,true,true,true,true])
})
