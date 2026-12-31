import { reconnectCopies, incomingTrees } from "../../src/core/portals"
import { test, expect } from 'vitest'
import { EditorHistory, project, unproject, port, cubicPath, strokeHitsPoint,
  promoteFolders, validateTree, remember, type Project, type View } from '../../src'

test('zoom e deslocamento preservam o ponto original', () => {
  const view: View = [-100,300,1.25]
  const p = project(24,-8,view)
  expect(unproject(p.x,p.y,view)).toEqual({x:24,y:-8})
})

test('conexão alinhada sai do centro da lateral em linha reta', () => {
  const p = port({x:2,y:5,w:80,h:30},'right')
  expect(cubicPath(p.x,p.y,100,20,'right','left')).toBe('M82,20 L100,20')
})

test('seleção de desenho aceita os dois formatos de ponto', () => {
  const stroke = {points:[[0,0] as [number,number],{x:30,y:30}]}
  expect(strokeHitsPoint(stroke,15,15)).toBe(true)
  expect(strokeHitsPoint(stroke,0,30)).toBe(false)
})

test('gesto sem mudança mantém o refazer e nova edição o descarta', () => {
  const h = new EditorHistory()
  h.begin('a')
  h.commit('b')
  expect(h.undo('b')).toBe('a')
  h.begin('a')
  h.commit('a')
  expect(h.redo('a')).toBe('b')
  h.undo('b')
  h.record('a')
  expect(h.canRedo).toBe(false)
  h.reset()
  expect(h.canUndo).toBe(false)
})

test('excluir pasta preserva subpastas homônimas', () => {
  const result = promoteFolders(['A','B','A/B','A/B/C'],'A')
  expect(result.mapping.get('A/B/C')).toBe('B (2)/C')
  expect(result.folders).toContain('B')
})

const legacy = () => ({nodes:{n7:{id:'n7',x:0,y:1}},wires:[]})
test('Tree antiga recebe camada e próximo ID seguro', () => {
  expect(validateTree(legacy(),{})).toMatchObject({
    activeLayer:'base',nodes:{n7:{layer:'base'}},nodeIdCounter:8
  })
})

test('conexões órfãs e IDs repetidos são rejeitados', () => {
  const wire = {from:'n7',to:'n7',id:1}
  for (const wires of [[{...wire,to:'n8'}],[wire,wire]]) {
    expect(()=>validateTree({...legacy(),wires},{})).toThrow('Tree inválida')
  }
})

test('versões automáticas respeitam intervalo e limite', () => {
  const p: Project = {name:'A',data:'0',id:'a',folder:'',revision:1,history:[],
    created:0,updated:0,star:false,trash:false,tag:'',view:null,
    grid:{mode:'dots',gridSize:20,snapEnabled:false}}
  p.history = remember(p,false,0)
  p.data = '1'
  expect(remember(p,false,299999)).toHaveLength(1)
  expect(remember(p,false,300000)).toHaveLength(2)
  for (let i=0;i<15;i++) p.history = remember(p,true)
  expect(p.history).toHaveLength(10)
})

test('rejeita destino de portal malformado',()=>{
  const doc=legacy()
  Object.assign(doc.nodes.n7,{portal:['id']})
  expect(()=>validateTree(doc,{})).toThrow('Tree inválida')
})

test('restaura ciclos e versões sem apontar para os projetos originais',()=>{
  function copy(id:string,portal:string): Project {
    const data=JSON.stringify({nodes:{n1:{portal},n2:{portal}}})
    const snapshot={name:id,data,updated:1,view:null,
      grid:{mode:'dots' as const,gridSize:20,snapEnabled:false}}
    return {...snapshot,id,history:[snapshot],revision:1,folder:'',created:1,trash:false,tag:'',star:false}
  }
  const copies=[copy('c','b'),copy('d','a')]
  reconnectCopies(['a','b'],copies)
  expect(incomingTrees(copies,'c')).toEqual([copies[1]])
  expect(incomingTrees(copies,'d')).toEqual([copies[0]])
  expect(JSON.parse(copies[0].history[0].data).nodes.n2.portal).toBe('d')
  copies[0].trash=true
  expect(incomingTrees(copies,'d')).toEqual([])
})

test('histórico compacto preserva cinquenta versões e os dois sentidos após descarte',()=>{
  const history=new EditorHistory()
  const rows=Array.from({length:81},(_,i)=>
    'ç'.repeat(4095)+'🌴'+'x'.repeat(8192)+('a'.repeat(i)+i)+'fim'.repeat(8000))
  for(const value of rows.slice(0,80))history.record(value)
  let current=rows[80]
  for(let i=79;i>=30;i--){
    current=history.undo(current)!
    expect(current).toBe(rows[i])
  }
  expect(history.canUndo).toBe(false)
  for(let i=31;i<=80;i++){
    current=history.redo(current)!
    expect(current).toBe(rows[i])
  }
  expect(history.canRedo).toBe(false)
})

test('cancelar, ramificar e limpar com trechos inseridos, apagados e versões integrais',()=>{
  const h=new EditorHistory(3)
  const a='a'.repeat(8192),b=a+'x',c='b'.repeat(100000),d=c.slice(1)
  h.record(a);h.record(b);h.record(c)
  expect(h.undo(d)).toBe(c)
  const cancel=h.recordCancelable(c)
  cancel()
  expect(h.redo(c)).toBe(d)
  h.recordCancelable(d)()
  expect(h.undo(d)).toBe(c)
  h.begin(c);h.commit('novo')
  expect(h.canRedo).toBe(false)
  expect(h.undo('novo')).toBe(c)
  expect(h.undo(c)).toBe(b)
  expect(h.undo(b)).toBe(a)
  h.reset()
  expect(h.canRedo||h.canUndo).toBe(false)
})
