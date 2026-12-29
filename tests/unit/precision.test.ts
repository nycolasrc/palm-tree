import {test,expect} from 'vitest'
import {turn,rotatedRect,layoutMoves,layoutOffsets,guideMatch,validateTree} from '../../src'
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

test('alinhamentos e distribuição separam blocos sobrepostos de tamanhos diferentes',()=>{
  const boxes=Array.from({length:8},(_,i)=>rotatedRect({x:i%2*10,y:i%3*5,w:40+i*5,h:20+i*3},i*15))
  for(const axis of ['x','y'] as const)for(const edge of [0,.5,1,'space'] as const){
    const moves=layoutMoves(boxes,axis,edge)
    const result=boxes.map((r,i)=>({...r,x:r.x+moves[i].x,y:r.y+moves[i].y}))
    const sort=edge==='space'?axis:axis==='x'?'y':'x'
    const dim=sort==='x'?'w':'h'
    result.sort((a,b)=>a[sort]-b[sort])
    result.slice(1).forEach((r,i)=>{
      expect(r[sort]-result[i][sort]-result[i][dim]).toBeCloseTo(16)
      if(edge!=='space'){
        const size=axis==='x'?'w':'h'
        expect(r[axis]+edge*r[size]).toBeCloseTo(result[0][axis]+edge*result[0][size])
      }
    })
    layoutMoves(result,axis,edge).forEach(d=>{
      expect(d.x).toBeCloseTo(0)
      expect(d.y).toBeCloseTo(0)
    })
  }
})
