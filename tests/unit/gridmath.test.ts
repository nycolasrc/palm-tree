import {expect,test} from 'vitest'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const math=runInNewContext(readFileSync('formulas.js','utf8')+';GridMath')
const calc=(rows:string[][])=>math.calculate(rows.map(row=>row.map(text=>({text,calc:text.startsWith('=')}))))
test('empates de meio centavo e expoentes',()=>{
  for(let i=0;i<10000;i++){
    const value=String((10*i+5)/1000).replace('.',',')
    const actual=calc([['=ARRED('+value+';2)']])[0][0]
    if(Number(actual.replace(',','.'))!==(i+1)/100)throw Error(value)
  }
  expect(calc([['=ARRED(-10,075;2)','=ARRED(125;-1)']])[0]).toEqual(['-10,08','130'])
})
test('vazios, números decimais e texto literal',()=>{
  expect(calc([['','10','=SE(A1="";"Pendente";"Pago")'],['5','20','=CONT.SE(A1:A2;"<10")'],
    ['0','30','=SOMASE(A1:A2;"<10";B1:B2)']]).map((r:string[])=>r[2])).toEqual(['Pendente','1','20'])
  expect(calc([['=0,1+0,2','=A1=0,3','=SOMA("10";5)','1.234','=D1*2']])[0])
    .toEqual(['0,3','VERDADEIRO','15','1.234','2,468'])
})
test('erros em linhas descartadas e selecionadas',()=>{
  const rows=calc([['10','A','=PROCX("A";B1:B2;A1:A2)','=SOMASE(B1:B2;"A";A1:A2)'],
    ['=1/0','B','=CONT.NÚM(A1:A2)','=PROCX("B";B1:B2;A1:A2)']])
  expect(rows[0].slice(2)).toEqual(['10','10'])
  expect(rows[1].slice(2)).toEqual(['1','#DIV/0!'])
})
