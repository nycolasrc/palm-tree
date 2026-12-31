import {expect,test} from 'vitest'
import {captureDraft,packDraft,retainBank,serializeTree,unpackProject,type Project} from '../../src'

function example(data:string):Project {
  return {data,id:'A',name:'Tree',folder:'',updated:0,created:0,history:[],view:null,
    grid:{mode:'dots',gridSize:20,snapEnabled:false},revision:1,star:false,trash:false,tag:''}
}

test('recorte mantém a imagem original e descarta pixels após sair do histórico',()=>{
  const image={src:'recorte',originalSrc:'original',x:1}
  const live={bgImages:[image,{...image}]}
  const p=example(serializeTree(live))
  const packed=packDraft(p,example(''),live)
  expect(packed.assets).toEqual(['recorte','original'])
  retainBank(p,packed.assets)
  image.x=200
  const next={...p,data:serializeTree(live)}
  const moved=packDraft(next,p,live)
  expect(moved.reuse).toBe(true)
  expect(JSON.parse(unpackProject(moved.record,moved.assets).data)).toEqual(live)
  const empty={bgImages:[]}
  const removed=example(serializeTree(empty))
  removed.history=[{...next}]
  const history=packDraft(removed,next,empty)
  expect(JSON.parse(unpackProject(history.record,history.assets).history[0].data)).toEqual(live)
  removed.history=[]
  expect(packDraft(removed,next,empty).assets).toEqual([])
})

test('uma referência sem imagem é rejeitada',()=>{
  const state={bgImages:[{src:'original'}]}
  const p=example(serializeTree(state))
  const packed=packDraft(p,p,state)
  expect(()=>unpackProject(packed.record,[])).toThrow('Imagens')
})

test('edição de traço invalida cor e geometria sem mudar o JSON anterior',()=>{
  const stroke={points:[[2,3],[5,6]],color:'red'}
  const doc={pencilDrawings:[stroke]}
  const before=serializeTree(doc)
  stroke.color='blue'
  expect(JSON.parse(serializeTree(doc))).toEqual(doc)
  stroke.points=[[25,36],[50,60]]
  expect(JSON.parse(serializeTree(doc))).toEqual(doc)
  expect(JSON.parse(before).pencilDrawings[0].points[0]).toEqual([2,3])
})

test('captura reutiliza conteúdo igual e preserva versões após mutação',()=>{
  const tree={bgImages:[{src:'a',x:1},{src:'a',x:2}],nodes:{n1:{text:'A'}}}
  const original=structuredClone(tree)
  const first=captureDraft(tree)
  expect(captureDraft(tree,first)).toBe(first)
  tree.bgImages[1].x=7
  const moved=captureDraft(tree,first)
  expect(JSON.parse(moved.data)).toEqual(tree)
  tree.nodes.n1.text='B'
  expect(JSON.parse(captureDraft(tree,moved).data)).toEqual(tree)
  expect(JSON.parse(first.data)).toEqual(original)
})

test('reaproveita histórico compactado apenas se os índices das imagens continuam válidos',()=>{
  const live={nodes:{n1:{text:'A'}},pencilDrawings:[{points:[[1,2],[3,4]]}],
    bgImages:[{src:'foto',originalSrc:'original'},{src:'segunda'}]}
  const old=example(serializeTree(live))
  const historical=example(serializeTree({bgImages:[{src:'apagada'},{src:'foto'}]}))
  old.history=[historical]
  const initial=packDraft(old,example(''),live,captureDraft(live))
  retainBank(old,initial.assets)
  live.nodes.n1.text='B'
  const changed={...old,data:serializeTree(live)}
  const warm=packDraft(changed,old,live,captureDraft(live),initial)
  expect(warm.record.history).toBe(initial.record.history)
  expect(warm.reuse).toBe(true)
  expect(unpackProject(warm.record,warm.assets)).toEqual(changed)
  live.bgImages.reverse()
  const reordered={...old,data:serializeTree(live)}
  const packed=packDraft(reordered,old,live,captureDraft(live),initial)
  expect(packed.reuse).toBe(false)
  expect(unpackProject(packed.record,packed.assets)).toEqual(reordered)
  live.bgImages.reverse()
  const trimmed={...changed,history:[]}
  expect(packDraft(trimmed,old,live,captureDraft(live),initial).assets).not.toContain('apagada')
})

test('compactação com imagens serializa os nós uma única vez',()=>{
  let count=0
  const live={nodes:{toJSON(){count++;return {n1:{text:'A'}}}},bgImages:[{src:'a'}]}
  const capture=captureDraft(live)
  const p=example(capture.data)
  const packed=packDraft(p,example(''),live,capture)
  expect(count).toBe(1)
  expect(unpackProject(packed.record,packed.assets).data).toBe(p.data)
})
