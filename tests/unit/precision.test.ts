import {test,expect} from 'vitest'
import {turn,rotatedRect,layoutOffsets,guideMatch,validateTree} from '../../src'
const box=(x:number,w=30)=>({x,w,y:0,h:20})
test('rotação e espelhamento permitem voltar às coordenadas locais',()=>{
  for(const angle of [-90,30,173]) for(const flipX of [true,false]){
    const pose={angle,flipX,flipY:true}
    const p=turn(turn({x:90,y:24},pose),pose,true)
    expect(p.x).toBeCloseTo(90)
    expect(p.y).toBeCloseTo(24)
  }
  expect(rotatedRect(box(0),90).x).toBeCloseTo(5)
})
test('distribui intervalos iguais entre larguras diferentes em qualquer ordem',()=>{
  const boxes=[box(42,20),box(0,10),box(110,40)]
  expect(layoutOffsets(boxes,'x','space')).toEqual([8,0,0])
  expect(layoutOffsets(boxes,'x',1)).toEqual([88,140,0])
  expect(layoutOffsets(boxes,'y',0.5)).toEqual([0,0,0])
})
test('guias reconhecem centros, margens, intervalos e posições personalizadas',()=>{
  expect(guideMatch(box(11,10),[box(0)],'x',[],2)?.delta).toBe(-1)
  expect(guideMatch(box(101),[box(0),box(50)],'x',[],2)?.gap).toBe(20)
  expect(guideMatch(box(51),[box(0),box(100)],'x',[],2)?.gap).toBe(20)
  expect(guideMatch(box(19),[],'x',[50],2)?.delta).toBe(1)
  expect(guideMatch(box(19),[],'x',[50],0.5)).toBeUndefined()
})
test('valida guias, ângulos e espelhamentos em arquivos importados',()=>{
  const doc={nodes:{n1:{id:'n1',x:0,y:0,angle:30,flipX:true}},wires:[]}
  expect(()=>validateTree({...doc,guides:[{axis:'x',position:-50}]},{})).not.toThrow()
  expect(()=>validateTree({...doc,guides:[{axis:'z',position:0}]},{})).toThrow()
  expect(()=>validateTree({...doc,nodes:{n1:{...doc.nodes.n1,angle:Infinity}}},{})).toThrow()
})
