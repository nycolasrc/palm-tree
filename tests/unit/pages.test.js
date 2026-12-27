import { readFileSync } from 'node:fs'
import { test } from 'vitest'

const source = name => readFileSync(new URL('../../'+name, import.meta.url), 'utf8')
test('Folhas, intervalos, documentos antigos e referências das apresentações', () => {
  const ui = source('pages-ui.js')
  const range = ui.slice(ui.indexOf('  function range('),ui.indexOf('  // Mantém os caminhos'))
  new Function(source('core.js')+'\n'+source('pages.js')+'\n'+range+`
const a = TreePages.create('a',' A ',{x:100,y:50},{x:-100,y:-50});
const b = {...a,id:'b'};
const original = [a,b];
function check(ok) { if (!ok) throw Error('Falha nas Folhas'); }
check(a.x===-100 && a.y===-50 && a.width===200 && a.height===100 && a.name==='A');
check(TreePages.reorder(original,'a',1)[0]===b && original[0]===a);
check(TreePages.validate(JSON.parse(JSON.stringify(original))).length===2);
const camera=TreePages.fit(a,800,600);
check(camera.scale===4 && camera.x===400 && camera.y===300);
const area=TreePages.exportArea(a,2);
check(area.x===-100 && area.width===400 && area.height===200);
for(const bad of [[a,a],[{...a,width:0}],[{...a,x:Infinity}],[{...a,height:-1}],null]){
  let rejected=false;
  try { TreePages.validate(bad); } catch(e) { rejected=e instanceof TypeError; }
  check(rejected);
}
const base={nodes:{},wires:[],nodeIdCounter:1,wireIdCounter:1,bgImages:[],bgImageCounter:1,pencilDrawings:[]};
PalmCore.validateTree(base,{});
const pageBook={pages:[{...a,mode:'Contêiner',fill:'transparent',border:'#ffffff'}],shows:[{id:'x',name:'A',duration:300,easing:'linear',slides:[{page:'a',seconds:5}]}]};
const json=PalmCore.serializeTree({...base,pageBook});
check(PalmCore.validateTree(JSON.parse(json),{}).pageBook.shows[0].slides[0].page==='a');
pageBook.shows[0].slides[0].page='missing';
let failed=false;try{PalmCore.validateTree({...base,pageBook},{})}catch{failed=true}
check(failed);
check(range('3–1, 2, 4',[1,2,3,4]).join()==='3,2,1,4');
check(range('1–5, 8, 12',Array.from({length:12},(_,i)=>i+1)).join()==='1,2,3,4,5,8,12');
`)()
})
