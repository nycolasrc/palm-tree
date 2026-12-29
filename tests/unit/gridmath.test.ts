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

test('comparações entre tipos respeitam uma única ordem',()=>{
  const rows=calc([['5','="5"','=A1=B1','=A1<>B1','=A1<=B1','=A1>=B1']])
  expect(rows[0].slice(2)).toEqual(['FALSO','VERDADEIRO','VERDADEIRO','FALSO'])
})
test('condições e agregações convertem argumentos diretos',()=>{
  expect(calc([['=SE("0";1;2)','=OU("0";0)','=SE("FALSO";1;2)','=NÃO("0")','=E("VERDADEIRO";1)','=SE("abc";1;2)']])[0])
    .toEqual(['2','FALSO','2','VERDADEIRO','VERDADEIRO','#VALOR!'])
  expect(calc([['SOMA','MÉDIA','MÍNIMO','MÁXIMO','MED','PRODUTO'].map(fn=>'='+fn+'("5";2)')])[0])
    .toEqual(['7','3,5','2','5','3,5','10'])
})
test('milhares em novas entradas, sem alterar literais de texto nem decimais antigos',()=>{
  expect(math.brazilian('=1.234+2.345.678,90')).toBe('=1234+2345678,90')
  expect(math.brazilian('="1.234"&0.125')).toBe('="1.234"&0.125')
  expect(math.brazilian('-1.234,50%')).toBe('-1234,50%')
  expect(calc([['=1.234']])[0][0]).toBe('1,234')
})
