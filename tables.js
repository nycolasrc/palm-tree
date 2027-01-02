const Sheets=(()=>{
  const dialog=document.querySelector('#sheet'), area=dialog.querySelector('section'), msg=dialog.querySelector('output');
  const [color,width,height]=dialog.querySelectorAll('input:not(#sheet-name)'), align=dialog.querySelector('select');
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const cell=()=>({text:'',bg:'#24262e',align:'left'});
  const hex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
  const limit=50;
  let s,target,r,c,endR,endC;
  const nameField=dialog.querySelector('#sheet-name');
  const named=()=>Object.values(nodes).filter(n=>typeof n.sheet?.name==='string'&&n.sheet.name);
  function calculate(rows,errors,raw,checker){
    let index;
    return GridMath.calculate(rows,errors,raw,name=>{
      if(!index){
        index=new Map();
        for(const n of named()){
          const key=n.sheet.name.toUpperCase();
          index.set(key,index.has(key)?null:rows===s?.rows&&n===target?rows:n.sheet.rows);
        }
      }
      return index.get(name.toUpperCase());
    },checker);
  }
  // A batch lasts for one synchronous render. Keep source values keyed by
  // rows and the filtered chart projection keyed by the table itself.
  function sheetValues(t,cache){
    const hit=cache?.get(t.rows);
    if(hit)return hit;
    const errors=new Map();
    const values={...calculate(t.rows,errors,'both'),errors};
    cache?.set(t.rows,values);
    return values;
  }
  function linkedValue(item,cache){
    const link=item.cellLink,source=nodes[link.source]?.sheet;
    if(link.needsReconnect)return {text:'Reconecte em Dados → Vincular',ratio:0};
    if(!source||link.row<0||link.col<0)return {text:'#REF!',ratio:0};
    const {results:text,raw}=sheetValues(source,cache),x=raw[link.row]?.[link.col];
    const ratio=typeof x==='number'?Math.max(0,Math.min(1,x/link.max)):0;
    return {text:(link.label?link.label+' · ':'')+(text[link.row]?.[link.col]??'#REF!'),ratio};
  }
  function paintLink(ctx,item,el,x,y,w,h,scale){
    const badge=el.querySelector('.cell-link');
    if(!badge)return;
    const {text,ratio}=linkedValue(item);
    const height=Math.min(h,30*scale),top=y+h-height;
    ctx.save();ctx.fillStyle='#212c32';ctx.fillRect(x,top,w,height);
    if(item.cellLink.style==='meter'){
      ctx.fillStyle='#245943';ctx.fillRect(x,top,w*ratio,height);
    }
    ctx.fillStyle=badge.style.color;ctx.font='600 '+14*scale+'px Poppins';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText((item.cellLink.style==='signal'?'● ':'')+text,x+w/2,top+height/2,w*.94);
    ctx.restore();
  }
  function displayLink(el,item,cache){
    if(!item.cellLink||!el)return;
    const {text,ratio}=linkedValue(item,cache);
    let badge=el.querySelector('.cell-link');
    if(!badge){
      badge=document.createElement('div');badge.className='cell-link';
      el.querySelector('.node-body')?.append(badge);
    }
    badge.textContent=(item.cellLink.style==='signal'?'● ':'')+text;
    badge.title=text;
    badge.style.color=item.cellLink.style==='signal'?(ratio>=1?'#6be0a8':ratio>=.5?'#ffcb64':'#ff817d'):'#92eac8';
    badge.style.background=item.cellLink.style==='meter'?'linear-gradient(90deg,#245943 '+ratio*100+'%,#212c32 0)':'#212c32';
  }
  let refreshTimer,forceRefresh=false,previousNodes,previousTables=new Map();
  const rendered=new WeakMap();
  function tableDependencies(table){
    const names=new Set();
    function collect(text){
      for(const match of String(text).matchAll(/([\p{L}_][\p{L}\d_]*)\s*!/gu))names.add(match[1].toUpperCase());
    }
    for(const row of table.rows)for(const v of row){
      if(v.calc)collect(v.text);
      for(const rule of stackOf(v))if(rule.op==='formula')collect(rule.value);
    }
    return names;
  }
  function resetLinks(){
    clearTimeout(refreshTimer);
    previousNodes=undefined;
    previousTables.clear();
    forceRefresh=false;
  }
  function refreshLinks(full=false){
    forceRefresh ||= full===true;
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(flushLinks,80);
  }
  function flushLinks(){
    clearTimeout(refreshTimer);
    const full=forceRefresh||nodes!==previousNodes;
    forceRefresh=false;
    const tables=new Map(),dependents=new Map(),dirty=new Set(),items=Object.values(nodes);
    // Compare mutable tables once per burst. Carry both names across renames and deletions.
    for(const n of items)if(n.sheet){
      const old=previousTables.get(n.id),key=JSON.stringify(n.sheet);
      const table=!full&&old?.key===key ? old : {
        key,name:n.sheet.name?.toUpperCase(),refs:valid(n.sheet)?tableDependencies(n.sheet):new Set()
      };
      tables.set(n.id,table);
      if(table!==old)dirty.add(n.id);
      for(const name of table.refs){
        if(!dependents.has(name))dependents.set(name,[]);
        dependents.get(name).push(n.id);
      }
    }
    for(const id of previousTables.keys())if(!tables.has(id))dirty.add(id);
    // Set iteration visits newly added dependents once, even for circular formulas.
    for(const id of dirty){
      for(const name of [previousTables.get(id)?.name,tables.get(id)?.name]){
        for(const child of dependents.get(name)||[])dirty.add(child);
      }
    }
    const cache=new Map();
    function update(el,config,draw,style=config){
      if(!el)return;
      const key=JSON.stringify(style);
      const dataOnly=!full&&rendered.get(el)===key;
      if(!dataOnly||dirty.has(config.source)){
        draw(el,dataOnly);
        rendered.set(el,key);
      }
    }
    for(const n of items){
      if(!n.chart&&!n.cellLink&&!n.sheet)continue;
      const el=document.getElementById(n.id);
      if(n.chart)update(el?.querySelector('.tree-chart'),n.chart,(plot,dataOnly)=>TreeCharts.render(plot,n.chart,cache,n,dataOnly),n);
      if(n.cellLink)update(el,n.cellLink,item=>displayLink(item,n,cache));
      if(dirty.has(n.id)&&tables.get(n.id)?.refs.size){
        const canvas=el?.querySelector('.sheet-preview');
        if(canvas)redraw(canvas,n,sheetValues(n.sheet,cache));
      }
    }
    previousTables=tables;
    previousNodes=nodes;
  }
  // Remember the original node, even if its name is later reused.
  const bindings=()=>named().map(n=>[n.sheet.name.toUpperCase(),n.id]);
  function currentNames(refs){
    const names=new Map();
    for(const [name,id] of refs){
      const current=nodes[id]?.sheet?.name;
      if(current)names.set(name,current);
    }
    return names;
  }
  function remapNames(table,names,foreign=false){
    if(valid(table))remapRows(table.rows,names,foreign);
  }
  function remapRows(rows,names,strict){
    if(!strict&&!names.size)return;
    const rename=text=>{
      if(strict)text=text.replace(/"(?:[^"]|"")*(?:"|$)|([\p{L}_][\p{L}\d_]*)\s*!\s*\$?[\p{L}]+\$?\d+(?:\s*:\s*\$?[\p{L}]+\$?\d+)?/gu,
        (token,key)=>key&&!names.has(key.toUpperCase())?'#REF!':token);
      return text.replace(/"(?:[^"]|"")*(?:"|$)|([\p{L}_][\p{L}\d_]*)(?=\s*!)/gu,
      (token,key)=>key?names.get(key.toUpperCase())??token:token);
    };
    for(const row of rows)for(const v of row){
      if(v.calc)v.text=rename(v.text);
      for(const rule of stackOf(v))if(rule.op==='formula')rule.value=rename(String(rule.value));
    }
  }
  function renameLinks(oldName,next){
    if(!oldName||oldName===next||named().filter(n=>n.sheet.name.toUpperCase()===oldName.toUpperCase()).length>1)return;
    const names=new Map([[oldName.toUpperCase(),next]]);
    for(const n of Object.values(nodes))remapNames(n===target?s:n.sheet,names);
  }
  // Allocate all names before rewriting references, including across selected pages.
  // If pages overlap, prefer the source copied on the same page.
  function remapCopies(groups){
    const used=new Set(named().map(n=>n.sheet.name.toUpperCase()));
    const allNames=new Map(),allIds=new Map();
    const count=groups.reduce((n,g)=>n+g.originals.length,0);
    for(const group of groups){
      group.names=new Map();
      for(const original of group.originals){
        const id=group.idMap[original.id],name=original.sheet?.name;
        allIds.set(original.id,id);
        if(!name||(count===1&&!group.foreign))continue;
        let i=1,next;
        do{
          const suffix='_copia'+(i===1?'':i);
          next=name.slice(0,40-suffix.length)+suffix;i++;
        }while(used.has(next.toUpperCase()));
        used.add(next.toUpperCase());
        group.names.set(name.toUpperCase(),next);
        allNames.set(name.toUpperCase(),next);
        nodes[id].sheet.name=next;
      }
    }
    for(const group of groups){
      const originals=group.foreign?[]:currentNames(group.bindings||[]);
      const names=new Map([...originals,...allNames,...group.names]);
      for(const original of group.originals){
        const copy=nodes[group.idMap[original.id]];
        for(const link of [copy.chart,copy.cellLink]){
          if(link&&allIds.has(link.source))link.source=group.idMap[link.source]??allIds.get(link.source);
        }
        remapNames(copy.sheet,names,group.foreign||!!group.bindings);
      }
    }
    for(const {originals,idMap} of groups)for(const n of originals){
      if(n.sheet||n.chart||n.cellLink)renderNode(idMap[n.id]);
    }
  }
  function valid(t){
    const axis=(a,min)=>Array.isArray(a)&&a.length&&a.length<=limit&&a.every(v=>Number.isSafeInteger(v)&&v>=min);
    return t&&axis(t.w,48)&&axis(t.h,28)&&Array.isArray(t.rows)&&t.rows.length===t.h.length&&
      t.rows.every(row=>Array.isArray(row)&&row.length===t.w.length&&row.every(v=>v&&typeof v.text==='string'&&hex(v.bg)&&['left','center','right'].includes(v.align)))&&
      Array.isArray(t.spans)&&t.spans.length<=1250&&t.spans.every(a=>Array.isArray(a)&&a.length===4&&a.every(Number.isInteger)&&a[0]>=0&&a[1]>=0&&a[2]>=a[0]&&a[3]>=a[1]&&a[2]<t.h.length&&a[3]<t.w.length);
  }
  const inside=([a,b,d,e],i,j)=>i>=a&&i<=d&&j>=b&&j<=e;
  const overlaps=([a,b,d,e],[i,j,k,l])=>a<=k&&b<=l&&d>=i&&e>=j;
  const range=()=>[Math.min(r,endR),Math.min(c,endC),Math.max(r,endR),Math.max(c,endC)];
  function each(t,fn){
    t.rows.forEach((row,i)=>row.forEach((v,j)=>{
      const span=t.spans.find(a=>inside(a,i,j))||[i,j,i,j];
      if(span[0]===i&&span[1]===j)fn(v,i,j,span[2]+1,span[3]+1);
    }));
  }
  function ink(bg){
    const [a,b,d]=bg.slice(1).match(/../g).map(v=>parseInt(v,16));
    return a*.299+b*.587+d*.114>150?'#14151b':'#ffffff';
  }
  const background=(t,v,i)=>t.header&&i===0&&v.bg==='#24262e'?'#32363f':v.bg;
  const letter=j=>(j>=26?'A':'')+String.fromCharCode(65+j%26);
  const ref=(i,j)=>letter(j)+(i+1);
  function appearance(t,v,i){
    const bg=background(t,v,i);
    return {wrap:!!v.wrap,lineHeight:Math.min(3,Math.max(1,Number(v.lineHeight)||1.25)),border:v.border,fontSize:Math.min(512,Math.max(8,Number(v.fontSize)||13)),
      fontFamily:typeof v.fontFamily==='string'?v.fontFamily:'Poppins,sans-serif',
      bold:v.bold??(!!t.header&&i===0),italic:!!v.italic,underline:!!v.underline,strike:!!v.strike,
      letterSpacing:Number(v.letterSpacing)||0,highlight:v.highlight||'',script:v.script||'',
      fontColor:hex(v.fontColor)?v.fontColor:ink(bg),color:bg,textAlign:v.align,verticalAlign:v.verticalAlign||'middle'};
  }
  function decorate(field,p){
    field.title=p.symbol?extraOps[p.symbol.key]:p.icon||'';
    Object.assign(field.style,{
      whiteSpace:p.wrap?"pre-wrap":"pre",overflowWrap:"anywhere",
      border:hex(p.border)?'2px solid '+p.border:'',outlineOffset:hex(p.border)?'-4px':'',
      lineHeight:String(p.lineHeight),fontSize:p.fontSize+'px',fontFamily:p.fontFamily,fontWeight:p.bold?'700':'400',
      fontStyle:p.italic?'italic':'normal',color:p.fontColor,textAlign:p.textAlign,background:p.progress?`linear-gradient(90deg,${p.color} ${100*p.start}%,${p.barColor} 0,${p.gradient?p.barColor+"44":p.barColor} ${100*(p.start+p.progress)}%,${p.color} 0)`:p.color,
      letterSpacing:p.letterSpacing+'px',textDecoration:[p.underline?'underline':'',p.strike?'line-through':''].join(' ').trim()||'none'});
    field.style.paddingLeft=p.symbol?'26px':'';
    if(p.symbol){
      field.style.setProperty('--icon-ink',p.fontColor);
      if(p.only&&!field.matches(':focus'))field.style.color='transparent';
      field.style.backgroundImage='url('+CellPresets.url(p.symbol)+')'+(p.progress?', '+field.style.backgroundImage:'');
      field.style.backgroundSize='16px 16px, auto';field.style.backgroundRepeat='no-repeat';
      field.style.backgroundPosition='5px center, center';
    }
  }
  function textLines(ctx,text,width){
    const lines=text.split('\n');
    if(width==null)return lines;
    return lines.flatMap(line=>{
      const out=[];
      let current='';
      for(const word of line.match(/\S+|\s+/gu)||[]){
        if(ctx.measureText(current+word).width<=width){current+=word;continue}
        if(current){out.push(current.trimEnd());current=''}
        if(!word.trim())continue;
        for(const ch of word){
          if(current&&ctx.measureText(current+ch).width>width){out.push(current);current=''}
          current+=ch;
        }
      }
      if(current||!out.length)out.push(current);
      return out;
    });
  }
  function validView(t){
    const column=item=>Number.isInteger(item?.col)&&item.col>=0&&item.col<t.w.length;
    return Array.isArray(t.view?.filters)&&t.view.filters.length<=t.w.length+1&&
      t.view.filters.every(item=>(column(item)||item?.col===-1)&&Object.hasOwn(filterOps,item.op))&&
      (!t.view.order||column(t.view.order)&&['asc','desc'].includes(t.view.order.dir));
  }
  const hasView=t=>!t.spans.length&&validView(t)&&!!(Number.isInteger(t.view.total)||t.view.order||t.view.filters.length||t.view.rows?.length||t.view.cols?.length);
  const collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
  const comparisons={display:'Valor exibido',contains:'Contém',eq:'Igual a',ne:'Diferente de',gt:'Maior que',ge:'Maior ou igual',lt:'Menor que',le:'Menor ou igual',empty:'Em branco',filled:'Preenchido'};
  const filterOps={...comparisons,before:'Antes de',after:'Depois de',onDate:'Na data',starts:'Começa com',ends:'Termina com'};
  function criterion(term){
    return GridMath.cellValue({text:GridMath.brazilian(term)});
  }
  const dateTerm=/^(?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})$/;
  const inequalities=['gt','ge','lt','le'];
  const dateOps=['before','onDate','after'];
  function matches(value,rule,display,cell){
    const {op}=rule;
    const blank=value==null||value==='';
    if(op==='display')return String(display)===rule.value;
    if(op==='empty')return blank;
    if(op==='filled')return !blank;
    if(blank)return false;
    const term=String(rule.value??'').trim();
    if(!term)return false;
    if(op==='contains')return fold(String(display)).includes(fold(term));
    if(op==='starts')return fold(String(display)).startsWith(fold(term));
    if(op==='ends')return fold(String(display)).endsWith(fold(term));
    const number=criterion(term);
    const numeric=typeof value==='number'&&typeof number==='number';
    // Dates and ordinary numbers share a serial representation in formulas.
    const date=dateTerm.test(term);
    if(dateOps.includes(op)&&!date)return false;
    if(cell&&typeof value==='number'){
      const isDate=cell.numberFormat==='date'||dateTerm.test(cell.text.trim())||dateTerm.test(String(display));
      if(date!==isDate)return op==='ne';
    }
    if(!numeric){
      if(op!=='eq'&&op!=='ne')return false;
      const equal=typeof value!=='number'&&fold(String(display))===fold(term);
      return op==='eq'?equal:!equal;
    }
    const actual=date?Math.floor(value):value;
    const cmp=Number(actual.toPrecision(15))-Number(number.toPrecision(15));
    return {eq:cmp===0,ne:cmp!==0,onDate:cmp===0,gt:cmp>0,ge:cmp>=0,lt:cmp<0,le:cmp<=0,before:cmp<0,after:cmp>0}[op]||false;
  }
  const stackOf=v=>v.rule?[v.rule,...(Array.isArray(v.otherRules)?v.otherRules:[])].filter(Boolean):[];
  function setStack(v,list){
    if(list.length)v.rule=list[0];else delete v.rule;
    if(list.length>1)v.otherRules=list.slice(1);else delete v.otherRules;
  }
  const extraOps={top:'Maiores (quantidade)',bottom:'Menores (quantidade)',above:'Acima da média',below:'Abaixo da média',between:'Entre (inclusive)',duplicate:'Duplicados',formula:'Fórmula',heat:'Temperatura',scale:'Escala verde',bars:'Barras de dados',icons:'Setas de tendência'};
  const noValue=['above','below','empty','filled','duplicate','heat','scale','bars','icons'];
  for(const [key,preset] of [...CellPresets.scales,...CellPresets.icons]){
    extraOps[key]=(preset.group||'Escala')+' · '+preset.name;
    noValue.push(key);
  }
  function ruleContext(t,raw){
    if(!raw)return;
    const groups=new Map();
    t.rows.forEach((row,i)=>row.forEach((v,j)=>{
      for(const rule of stackOf(v)){
        const key=rule.id||rule.op;
        if(!groups.has(key))groups.set(key,{min:Infinity,max:-Infinity,counts:new Map()});
        const g=groups.get(key),x=raw[i][j];
        if(typeof x==='number'){
          g.min=Math.min(x,g.min);g.max=Math.max(x,g.max);
          if(CellPresets.scales.has(rule.op)||CellPresets.icons.has(rule.op)||['above','below','top','bottom'].includes(rule.op))(g.samples??=[]).push(x);
        }
        if(x!=null&&x!==''){
          const word=String(x).trim().toUpperCase();
          g.counts.set(word,(g.counts.get(word)||0)+1);
        }
      }
    }));
    for(const group of groups.values()){
      if(!group.samples)continue;
      const values=group.samples.sort((a,b)=>a-b),mid=values.length/2;
      group.mean=sum(values)/values.length;
      group.median=(values[Math.floor(mid)]+values[Math.ceil(mid)-1])/2;
    }
    return {groups,check:t.rows.some(row=>row.some(v=>stackOf(v).some(r=>r.op==="formula")))?calculate(t.rows,null,true,true):null};
  }
  function conditional(p,v,x,text,context){
    if(!context||!v.rule)return p;
    for(const rule of stackOf(v)){
      if(rule.disabled||!hex(rule.color))continue;
      const {op,value,color}=rule,g=context.groups.get(rule.id||op);
      const numeric=typeof x==='number';
      const ratio=numeric&&g.max>g.min?(x-g.min)/(g.max-g.min):.5;
      const set=CellPresets.icons.get(op);
      if(set){
        if(numeric&&!p.symbol){p.symbol=RuleTools.symbol(rule,g,x);p.only=rule.only;if(rule.stop)break}
        continue;
      }
      if(op==='bars'){
        if(numeric&&p.progress==null){
          const min=Math.min(0,g.min),max=Math.max(0,g.max),span=max-min||1;
          p.progress=Math.abs(x)/span;p.start=(Math.min(0,x)-min)/span;
          p.zero=min<0&&max>0?-min/span:null;
          p.gradient=rule.gradient;p.barColor=x<0?(hex(rule.negative)?rule.negative:'#e65c68'):color;
          if(rule.stop)break;
        }
        continue;
      }
      if(p.hasFill)continue;
      let bg=color;
      if(CellPresets.scales.has(op)){
        if(!numeric)continue;
        bg=RuleTools.shade(rule,g,x);
      }else if(['top','bottom','above','below'].includes(op)){
        if(!numeric)continue;
        const k=Math.min(g.samples.length,Math.max(1,Math.floor(+value||1)));
        if(!(op==='above'?x>g.mean:op==='below'?x<g.mean:op==='top'?x>=g.samples.at(-k):x<=g.samples[k-1]))continue;
      }else if(op==='formula'){
        if(!context.check(value))continue;
      }else if(op==='between'){
        if(!numeric||x<criterion(String(value))||x>criterion(String(rule.upper)))continue;
      }else if(op==='duplicate'){
        if(!(g.counts.get(String(x).trim().toUpperCase())>1))continue;
      }else if(['heat','scale','icons'].includes(op)){
        if(!numeric)continue;
        if(op==='icons'){p.icon=ratio>.66?'▲':ratio<.34?'▼':'●';break}
        const palette=op==='heat'?[[66,134,230],[255,226,130],[239,80,71]]:[[225,247,230],[108,205,147],[15,105,76]];
        const k=ratio>.5?1:0;
        bg='#'+palette[k].map((c,i)=>Math.round(c+(palette[k+1][i]-c)*(2*ratio-k)).toString(16).padStart(2,'0')).join('');
      }else if(!matches(x,rule,text))continue;
      p.color=bg;p.fontColor=ink(bg);p.hasFill=true;if(rule.stop)break;
    }
    return p;
  }
  function compareRows(raw,{col,dir,rank}){
    if(Array.isArray(rank)&&rank.length===raw.length&&rank.every(Number.isInteger))
      return (i,k)=>rank[i]-rank[k];
    return (i,k)=>{
      const a=raw[i][col],b=raw[k][col];
      const empty=x=>x==null||x==='';
      if(empty(a)||empty(b))return +empty(a)- +empty(b);
      const cmp=typeof a==='number'&&typeof b==='number'?a-b:
        typeof a!==typeof b?GridMath.typeRank(a)-GridMath.typeRank(b):collator.compare(String(a),String(b));
      return dir==='desc'?-cmp:cmp;
    };
  }
  function columnSelection(box){
    return box&&box[1]===box[3]&&box[0]!==box[2];
  }
  // Older Trees persisted a single columnOrder.
  function columnOrders(t){
    const list=Array.isArray(t.columnOrders)?t.columnOrders:[t.columnOrder];
    return list.slice(0,limit).filter(o=>Number.isInteger(o?.col)&&t.w[o.col]&&['asc','desc'].includes(o.dir));
  }
  function storeOrders(t,orders=[]){
    delete t.columnOrder;
    if(orders.length)t.columnOrders=orders;
    else delete t.columnOrders;
  }
  // All selected columns use the same visible slots, with independent permutations.
  function sortColumns(t,orders){
    if(!orders.length)return t;
    const copy=structuredClone(t);
    const {results,raw:values}=sheetValues(t);
    const {indices,masked}=project(t,results,null,values);
    const previous=copy.view?.order;
    const active=new Map(columnOrders(copy).map(o=>[o.col,o]));
    if(previous&&!previous.rank&&(orders.some(o=>previous.col===o.col)||t.rows.some(row=>row[previous.col].calc))){
      const all=t.rows.map((_,i)=>i).sort(compareRows(values,previous));
      previous.rank=all.map((_,i)=>all.indexOf(i));
    }
    const slots=indices.filter(i=>!t.header||i!==0);
    for(const order of orders){
      const {col}=order;
      const targets=slots.filter(i=>!masked.has(i*limit+col));
      const sources=targets.slice().sort(compareRows(values,order));
      const cells=sources.map(i=>copy.rows[i][col]);
      targets.forEach((row,i)=>{
        const v=cells[i];
        if(v.calc&&row!==sources[i])replicate(v,v,row-sources[i],0);
        copy.rows[row][col]=v;
      });
      active.set(col,order);
    }
    storeOrders(copy,[...active.values()]);
    return copy;
  }
  // -1 is a search across all columns, never a sorting key.
  function visibleSum(t,raw,indices,visibleCols,masked,col){
    const cols=col===-1?visibleCols:visibleCols.filter(j=>j===col);
    let total=0;
    for(const i of indices){
      if(i===0&&t.header)continue;
      for(const j of cols){
        if(masked.has(i*limit+j)||t.rows[i][j].numberFormat==='date')continue;
        if(typeof raw[i][j]==='number'&&!dateTerm.test(t.rows[i][j].text.trim()))total+=raw[i][j];
      }
    }
    return 'Soma visível · '+filterName(col)+' · '+total.toLocaleString('pt-BR',{maximumSignificantDigits:12});
  }
  const filterName=col=>col===-1?'Todas as colunas':letter(col);
  // Project already calculated values. Never move cells or rewrite formula coordinates.
  function project(t,text,pinned,numbers){
    const active=hasView(t);
    const raw=active||t.columnOrders||t.columnOrder||t.rows.some(row=>row.some(v=>v.rule))?(numbers??calculate(t.rows,null,true)):null;
    const masked=new Set();
    const visibleCols=t.w.map((_,j)=>j).filter(j=>!active||!t.view.cols?.includes(j));
    const hit=(i,j,f)=>matches(raw[i][j],f,text[i][j],t.rows[i][j]);
    let indices=t.rows.map((_,i)=>i);
    if(active){
      const {filters,order}=t.view;
      if(t.header)indices.shift();
      const rows=filters.filter(f=>!f.solo);
      const test=(i,f)=>f.col===-1
        ?visibleCols.some(j=>hit(i,j,f))
        :hit(i,f.col,f);
      if(rows.length)indices=indices.filter(i=>t.view.combine==='or'
        ?rows.some(f=>test(i,f)):rows.every(f=>test(i,f)));
      if(order)indices.sort(compareRows(raw,order));
      if(t.header)indices.unshift(0);
    }
    if(active&&Array.isArray(t.view.rows))indices=indices.filter(i=>!t.view.rows.includes(i));
    if(active&&pinned)indices=pinned;
    if(active)for(const f of t.view.filters){
      if(!f.solo)continue;
      const columns=f.col===-1?visibleCols:[f.col];
      for(const j of columns)for(const i of indices)
        if((!t.header||i!==0)&&!hit(i,j,f))masked.add(i*limit+j);
    }
    const widths=active&&Array.isArray(t.view.cols)?t.w.map((w,j)=>t.view.cols.includes(j)?0:w):t.w;
    return {indices,raw,masked,visibleCols,hit,grid:active?{...t,w:widths,rows:indices.map(i=>t.rows[i]),h:indices.map(i=>t.h[i])}:t};
  }
  const dataDialog=document.querySelector('#sheet-data');
  const dataEl=id=>dataDialog.querySelector('#'+id);
  const viewColumn=dataEl('view-column'),orderField=dataEl('view-order');
  const previewData=dataDialog.querySelector('canvas');
  for(const prefix of ['view','rule']){
    const select=dataEl(prefix+'-op');
    select.add(new Option(prefix==='view'?'Escolha a condição':'Sem destaque',''));
    if(prefix==='rule'){
      for(const [op,label] of Object.entries({...comparisons,...extraOps}))select.add(new Option(label,op));
    }else{
      for(const [title,ops] of Object.entries({'Comparação':['eq','ne','display'],'Texto':['contains','starts','ends'],'Números':['gt','ge','lt','le'],'Datas':['before','onDate','after'],'Células':['empty','filled']})){
        const group=document.createElement('optgroup');
        group.label=title;
        for(const op of ops)group.append(new Option(filterOps[op],op));
        select.append(group);
      }
    }
  }
  function configure(n,box,initial,style,indices,scope,keyColumn){
    const original=n?n.sheet:s;
    const draft=structuredClone(original);
    let [a,b,d,f]=box;
    const values=calculate(original.rows);
    const view=draft.view=validView(original)?structuredClone(original.view):{filters:[]};
    const rule=draft.rows[a][b].rule;
    let mode='view',ruleChanged=false;
    let single=scope==='column'||(!n&&dialogAxis===false&&!!columnSelection(box));
    const pending=new Map();

    let baseOrder=view.order;
    const sortColumn=dataEl('order-column'),combine=dataEl('filter-combine');
    let filterScope=single?'cells':'rows';
    dataEl('order-options').open=false;
    for(const scopeName of ['cells','rows']){
      dataEl('filter-'+scopeName).onclick=()=>{
        scopeChosen=true;filterScope=scopeName;refresh();
      };
    }
    combine.value=view.combine==='or'?'or':'and';
    let editing,scopeChosen=false;

    const only=dataEl('sort-one'),whole=dataEl('sort-all');
    const result=()=>sortColumns(draft,[...pending.values()]);
    function setScope(next){

      if(single===next)return;
      single=next;
      const dir=orderField.value;
      pending.clear();
      if(single)view.order=baseOrder;
      if(dir&&dir!=='rank')changeOrder();
      else loadOrder();
      refresh();
    }
    function changeOrder(){
      if(orderField.value==='rank'){view.order=baseOrder;return}
      const order=orderField.value?{col:+sortColumn.value,dir:orderField.value}:null;
      if(single){
        const col=+sortColumn.value;
        if(order)pending.set(col,order);
        else{
          pending.delete(col);
          storeOrders(draft,columnOrders(draft).filter(o=>o.col!==col));
        }
      }
      else view.order=order;
    }
    only.onclick=()=>setScope(true);
    whole.onclick=()=>setScope(false);
    viewColumn.replaceChildren();
    draft.w.forEach((_,j)=>viewColumn.add(new Option(letter(j)+(draft.header&&values[0][j].trim()?' · '+values[0][j].slice(0,24):''),j)));
    sortColumn.replaceChildren(...[...viewColumn.options].map(o=>o.cloneNode(true)));
    viewColumn.add(new Option('Todas as colunas','-1'));
    viewColumn.value=String(scope==='badge'?(view.filters[0]?.col??view.order?.col??b):(keyColumn??b));
    dataEl('rule-range').textContent='Seleção original · '+ref(a,b)+(a===d&&b===f?'':' até '+ref(d,f));
    dataEl('rule-op').value=rule?.op||'';
    dataEl('rule-value').value=rule?.value||'';
    dataEl('rule-color').value=hex(rule?.color)?rule.color:'#236449';
    const index=dataEl('rule-index');
    let slot=0,group=crypto.randomUUID();
    const address=dataEl('rule-address'),all=dataEl('rule-all');
    all.checked=false;
    const originalIndices=indices;
    function listRules(){
      const root=dataEl('rule-list'),seen=new Set();
      root.replaceChildren();
      draft.rows.forEach((row,i)=>row.forEach((v,j)=>{
        if(!all.checked&&(i!==a||j!==b))return;
        stackOf(v).forEach((rule,pos)=>{
          if(rule.id&&seen.has(rule.id))return;
          seen.add(rule.id);
          const button=document.createElement('button');
          button.type='button';button.draggable=true;
          button.textContent=(rule.disabled?'○ ':'● ')+ref(i,j)+' · '+(extraOps[rule.op]||comparisons[rule.op]||rule.op);
          button.style.borderLeft='4px solid '+rule.color;
          button.setAttribute('aria-pressed',String(i===a&&j===b&&pos===slot));
          button.onclick=()=>{
            if(all.checked&&rule.id){
              const cells=[];
              draft.rows.forEach((line,y)=>line.forEach((cell,x)=>{if(stackOf(cell).some(r=>r.id===rule.id))cells.push([y,x])}));
              const rows=cells.map(c=>c[0]),cols=cells.map(c=>c[1]);
              a=i;b=j;d=Math.max(...rows);f=Math.max(...cols);
              indices={rows,cols,keys:new Set(cells.map(([y,x])=>y*limit+x))};
            }
            slot=pos;loadRule();refresh();
          };
          button.ondragstart=e=>e.dataTransfer.setData('text/plain',String(pos));
          button.ondragover=e=>{if(!all.checked)e.preventDefault()};
          button.ondrop=e=>{
            e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));
            if(!Number.isInteger(from)||from<0||all.checked)return;
            modify((list,i,j,k)=>{if(list[k])list.splice(Math.max(0,k+pos-from),0,...list.splice(k,1))},from);
            slot=pos;loadRule();refresh();
          };
          root.append(button);
        });
      }));
    }
    dataEl('rule-copy').onclick=()=>{
      const id=crypto.randomUUID();
      if(!stackOf(draft.rows[a][b])[slot])return;
      modify((list,i,j,k)=>{if(list[k])list.splice(k+1,0,{...list[k],id,disabled:true})});
      slot++;loadRule();refresh();
    };
    dataEl('rule-move').onclick=()=>{
      const match=address.value.trim().toUpperCase().match(/^([A-Z]{1,2})([1-9]\d?)(?::([A-Z]{1,2})([1-9]\d?))?$/);
      const col=str=>draft.w.findIndex((_,i)=>letter(i)===str);
      const entry=stackOf(draft.rows[a][b])[slot];
      if(!entry)return;
      const target=match&&[+match[2]-1,col(match[1]),+(match[4]||match[2])-1,col(match[3]||match[1])];
      if(!target||target[1]<0||target[2]<target[0]||target[3]<target[1]||target[2]>=draft.h.length){
        address.setCustomValidity('Confira o intervalo da tabela.');address.reportValidity();return;
      }
      const old=[a,b];
      if(entry.id)for(const line of draft.rows)for(const v of line)setStack(v,stackOf(v).filter(r=>r.id!==entry.id));
      else modify((list,i,j,k)=>list.splice(k,1));
      [a,b,d,f]=target;indices=null;slot=0;
      modify((list,i,j)=>{
        const next={...entry};
        if(next.op==='formula'){const tmp={};replicate(tmp,{text:entry.value,calc:true},i-old[0],j-old[1]);next.value=tmp.text}
        list.unshift(next);
      },-1);
      loadRule();refresh();
    };
    function loadRule(){
      const list=stackOf(draft.rows[a][b]);
      index.replaceChildren();
      list.forEach((item,k)=>index.add(new Option((k+1)+' · '+(extraOps[item.op]||comparisons[item.op]),k)));
      if(slot>=list.length){slot=list.length;index.add(new Option('Nova regra',slot))}
      index.value=String(slot);
      const item=list[slot];
      group=item?.id||crypto.randomUUID();
      RuleTools.setup(item?.op||'',item);
      address.setCustomValidity('');address.value=ref(a,b)+':'+ref(d,f);
      dataEl('rule-range').textContent='Seleção original · '+ref(a,b)+(a===d&&b===f?'':' até '+ref(d,f));
      listRules();
      dataEl('rule-op').value=item?.op||'';
      dataEl('rule-value').value=item?.value||'';
      dataEl('rule-upper').value=item?.upper||'';
      dataEl('rule-color').value=hex(item?.color)?item.color:'#236449';
      ruleChanged=false;
    }
    function modify(fn,source=slot){
      const anchor=stackOf(draft.rows[a][b])[source];
      for(let i=a;i<=d;i++)for(let j=indices?.keys?0:b;j<=f;j++){
        if(indices?.keys&&!indices.keys.has(i*limit+j))continue;
        if(indices&&(!indices.rows.includes(i)||!indices.cols.includes(j)))continue;
        const cell=draft.rows[i][j],list=stackOf(cell);
        const at=anchor?.id?list.findIndex(r=>r.id===anchor.id):source;
        if(at<0)continue;
        fn(list,i,j,at,!!anchor);setStack(cell,list);
      }
    }
    dataEl('rule-add').onclick=()=>{slot=stackOf(draft.rows[a][b]).length;loadRule();refresh()};
    for(const delta of [-1,1])dataEl(delta<0?'rule-up':'rule-down').onclick=()=>{
      const dest=slot+delta;
      if(dest<0||Math.max(slot,dest)>=stackOf(draft.rows[a][b]).length)return;
      modify((list,i,j,k)=>{if(list[k]&&list[k+delta])[list[k],list[k+delta]]=[list[k+delta],list[k]]});
      slot=dest;loadRule();refresh();
    };
    loadRule();
    const changes=[];
    const keyField=dataEl('dup-key');
    keyField.replaceChildren(new Option('Linha inteira','all'));
    draft.w.forEach((_,j)=>keyField.add(new Option('Coluna '+letter(j),j)));
    dataEl('freeze-head').checked=!!draft.freeze;
    dataEl('freeze-head').disabled=!draft.header;
    dataEl('dup-info').textContent='Mantém a primeira ocorrência e exclui as demais linhas ao aplicar.';
    function visibility(){
      for(const [key,axis] of [['rows',draft.h],['cols',draft.w]]){
        const host=dataEl('visible-'+key);host.replaceChildren();
        if(!Array.isArray(view[key]))view[key]=[];
        axis.forEach((_,i)=>{
          const label=document.createElement('label'),check=document.createElement('input');
          check.type='checkbox';check.checked=!view[key].includes(i);
          check.oninput=()=>{
            if(!check.checked&&view[key].length>=axis.length-1){check.checked=true;return}
            view[key]=view[key].filter(k=>k!==i);
            if(!check.checked)view[key].push(i);
          };
          label.append(check,key==='rows'?'Linha '+(i+1):'Coluna '+letter(i));host.append(label);
        });
      }
    }
    visibility();
    dataEl('dedup').onclick=()=>{
      const raw=calculate(draft.rows,null,true),seen=new Set(),remove=[];
      raw.forEach((line,i)=>{
        if(!i&&draft.header)return;
        const vals=keyField.value==='all'?line:[line[+keyField.value]];
        const key=JSON.stringify(vals.map(x=>typeof x==='string'?x.trim().toUpperCase():x));
        if(seen.has(key))remove.push(i);else seen.add(key);
      });
      for(const i of remove.reverse()){
        changeAxis(draft,true,i,true);
        changes.push([true,i,true]);
      }
      visibility();refresh();
      dataEl('dup-info').textContent=remove.length+' linha(s) a remover. Cancele para descartar.';
      if(remove.length){dataEl('rule-tab').disabled=true;dataEl('link-tab').disabled=true}
    };
    const dest=dataEl('link-to');
    dest.replaceChildren(new Option('Novo indicador','new'));
    for(const item of Object.values(nodes)){
      if(item.sheet||item.type==='junction'||item.portal||item.tasks)continue;
      dest.add(new Option((item.cellLink?'↗ ':'')+(item.text||item.title||item.id).slice(0,32)+' · '+item.id,item.id));
    }
    dataEl('link-from').textContent='Origem · '+ref(a,b)+' · '+values[a][b];
    function loadLink(){
      const link=nodes[dest.value]?.cellLink;
      dataEl('link-style').value=link?.style||'value';
      dataEl('link-max').value=link?.max||100;
      dataEl('link-label').value=link?.label||'';
      dataEl('unlink').disabled=!link;
    }
    loadLink();
    dataEl('unlink').onclick=()=>{
      const item=nodes[dest.value];if(!item)return;
      saveUndo();delete item.cellLink;dataDialog.close();renderNode(item.id);scheduleDraft();
    };
    function loadColumn(){
      editing=+viewColumn.value;
      const filter=view.filters.find(x=>x.col===editing);
      scopeChosen=!!filter;
      if(filter)filterScope=filter.solo?'cells':'rows';
      else if(editing===-1)filterScope='cells';
      const sample=editing<0?null:draft.rows.slice(draft.header?1:0).map(row=>row[editing]).find(v=>v.text.trim());
      const preferred=!sample?'Células':sample.numberFormat==='date'||dateTerm.test(sample.text)?'Datas':
        typeof GridMath.cellValue(sample)==='number'||sample.calc?'Números':'Texto';
      const picker=dataEl('view-op');
      const groups=[...picker.querySelectorAll('optgroup')];
      for(const label of ['Comparação',preferred,'Texto','Números','Datas','Células'].filter((v,i,list)=>list.indexOf(v)===i))
        picker.append(groups.find(g=>g.label===label));
      dataEl('view-op').value=filter?.op||'';
      dataEl('view-value').value=filter?.value||'';
    }
    function loadOrder(){
      const col=+sortColumn.value;
      const current=single?(pending.get(col)||columnOrders(draft).find(o=>o.col===col)):view.order;
      orderField.querySelector('[value="rank"]')?.remove();
      if(current?.rank&&current.col===+sortColumn.value){
        orderField.add(new Option('Posições mantidas','rank'));
        orderField.value='rank';
        return;
      }
      orderField.value=current?.col===+sortColumn.value?current.dir:'';
    }
    function removeFilter(col){
      view.filters=view.filters.filter(f=>f.col!==col);
      if(col===editing)loadColumn();
      refresh();
    }
    function renderFilters(incomplete){
      const list=dataEl('filter-list');
      list.replaceChildren();
      for(const f of view.filters){
        const group=document.createElement('span');
        const edit=document.createElement('button'),remove=document.createElement('button');
        const label=filterName(f.col)+' · '+filterOps[f.op]+(noValue.includes(f.op)?'':' '+f.value);
        edit.textContent=label+(f.solo?' · células':'');
        edit.title=edit.textContent;
        edit.setAttribute('aria-pressed',String(f.col===editing));
        edit.onclick=()=>{viewColumn.value=String(f.col);loadColumn();refresh()};
        remove.textContent='×';
        remove.setAttribute('aria-label','Remover '+label);
        remove.onclick=()=>removeFilter(f.col);
        group.append(edit,remove);list.append(group);
      }
      const multiple=view.filters.filter(f=>!f.solo).length>1;
      dataEl('combine-label').hidden=!multiple;
      if(multiple)view.combine=combine.value;
      else if(!incomplete){delete view.combine;combine.value='and'}
      dataEl('filter-add').disabled=!view.filters.some(f=>f.col===editing)||view.filters.length>draft.w.length;
      dataEl('filter-clear').disabled=!dataEl('view-op').value;
      dataEl('filter-clear').hidden=!dataEl('view-op').value;
      dataEl('filter-add').hidden=dataEl('filter-add').disabled;
      for(const key of ['cells','rows'])dataEl('filter-'+key).setAttribute('aria-pressed',String(key===filterScope));
      const all=editing===-1;
      dataEl('scope-tip').textContent=filterScope==='cells'
        ?all?'Só aparecem os valores que atendem à condição.':'Oculta os outros valores de '+letter(editing)+' e mantém as demais colunas.'
        :all?'Se uma célula corresponder, a linha toda aparece.':'Mostra a linha completa quando '+letter(editing)+' atende à condição.';
    }
    dataEl('filter-add').onclick=()=>{
      const free=[...viewColumn.options].find(o=>!view.filters.some(f=>f.col===+o.value));
      if(free){viewColumn.value=free.value;loadColumn();refresh();viewColumn.focus()}
    };
    dataEl('filter-clear').onclick=()=>removeFilter(editing);
    const totalButton=dataEl('visible-total');
    totalButton.onclick=()=>{
      if(Number.isInteger(view.total))delete view.total;
      else view.total=+viewColumn.value;
      refresh();
    };
    dataEl('order-reset').onclick=()=>{
      storeOrders(draft);view.order=null;baseOrder=null;pending.clear();loadOrder();refresh();
    };
    function refresh(){
      const col=+viewColumn.value;
      const op=dataEl(mode+'-op')?.value||'';
      const input=dataEl(mode+'-value')||dataEl('view-value');
      input.disabled=!op||noValue.includes(op);
      dataEl('rule-upper').hidden=op!=='between';
      dataEl('rule-color').parentElement.hidden=['heat','scale','icons'].includes(op)||CellPresets.scales.has(op)||CellPresets.icons.has(op);
      dataEl('rule-value').hidden=noValue.includes(op);
      if(mode==='rule')input.placeholder=op==='formula'?'=A1>10':op==='between'?'De':'Valor ou texto';
      const value=op==='display'?input.value:input.value.trim();
      const upper=dataEl('rule-upper').value.trim();
      const options=RuleTools.read();
      const cuts=Object.keys(options).filter(k=>/^v\d+$/.test(k)).map(k=>options[k]);
      const badCuts=mode==='rule'&&cuts.some((v,i)=>(i&&v<=cuts[i-1])||(options.unit!=='number'&&(v<0||v>100)));
      const dateOp=dateOps.includes(op);
      const invalidNumber=mode==='view'&&value&&inequalities.includes(op)&&typeof criterion(value)!=='number';
      const invalidDate=mode==='view'&&value&&(dateOp||(['gt','lt','ge','le','eq','ne'].includes(op)&&dateTerm.test(value)))&&
        (!dateTerm.test(value)||typeof criterion(value)!=='number');
      if(mode==='view'){
        input.placeholder=dateOp?'DD/MM/AAAA':op==='display'?'Exatamente como aparece':op==='contains'?'Trecho do texto':'Valor ou texto';
      }
      const incomplete=invalidDate||invalidNumber||badCuts||(['top','bottom'].includes(op)&&(!Number.isInteger(+value)||+value<1))||(!input.disabled&&!value)||(op==='formula'&&!value.startsWith('='))||
        (op==='between'&&(!upper||typeof criterion(value)!=='number'||typeof criterion(upper)!=='number'||criterion(value)>criterion(upper)));
      dataEl('data-save').disabled=incomplete;
      if(mode==='view'){
        const index=view.filters.findIndex(x=>x.col===col);
        if(op&&!incomplete)view.filters[index<0?view.filters.length:index]={op,value,col,solo:filterScope==='cells'};
        else if(index>=0)view.filters.splice(index,1);
        renderFilters(incomplete);
      }else if(mode==='rule'&&ruleChanged&&!incomplete){
        modify((list,i,j,k,exists)=>{
          if(!op){if(exists)list.splice(k,1);return}
          const item={op,value,upper,id:group,...options,custom:true,color:dataEl('rule-color').value};
          if(op==='formula'){
            const tmp={};replicate(tmp,{calc:true,text:value},i-a,j-b);item.value=tmp.text;
          }
          list.splice(k,exists?1:0,item);
        });
        index.selectedOptions[0].textContent=(slot+1)+' · '+(extraOps[op]||comparisons[op]||'Sem destaque');
        ruleChanged=false;listRules();
      }
      only.textContent='Só coluna '+letter(+sortColumn.value);
      dataEl('movement-note').hidden=!single&&!columnOrders(draft).length;
      dataEl('movement-note').textContent=single?'Move células e ajusta referências relativas. Pode separar registros. Ctrl+Z desfaz após aplicar.':'Limpar a ordem visual mantém as células já movidas. Use Ctrl+Z para desfazer o movimento.';
      only.setAttribute('aria-pressed',String(single));
      whole.setAttribute('aria-pressed',String(!single));
      dataEl('filter-input').hidden=!dataEl('view-op').value||noValue.includes(dataEl('view-op').value);
      dataEl('view-info').textContent=[[...pending.values()].map(o=>letter(o.col)+(o.dir==='asc'?' ↑':' ↓')).join(', '),view.order?.rank?'Posições mantidas':view.order?'Ordem em '+letter(view.order.col):''].filter(Boolean).join(' · ');
      dataEl('order-reset').hidden=!view.order&&!pending.size&&!columnOrders(draft).length;
      if(!dataEl('view-info').textContent&&columnOrders(draft).length)
        dataEl('view-info').textContent=columnOrders(draft).map(o=>letter(o.col)+(o.dir==='asc'?' ↑':' ↓')).join(', ');
      const shown=result();
      const preview=sheetValues(shown);
      const projection=project(shown,preview.results,null,preview.raw);
      const count=projection.indices.length;
      dataEl('data-count').textContent=(count-Number(draft.header===true&&!view.rows?.includes(0)))+' de '+(draft.h.length-Number(draft.header===true))+' linhas';
      if(mode!=='view')dataEl('data-note').textContent=badCuts?'Use limites crescentes. Percentuais e percentis vão de 0 a 100.':mode==='link'?'O vínculo acompanha o valor da célula. Cada destino aceita um vínculo.':mode==='organize'?'A grade de edição mantém os dados ocultos.':incomplete?(op==='formula'?'Comece por = e use a primeira célula como base.':op==='between'?'Informe os dois limites em ordem crescente.':'Informe um valor.'):mode==='rule'?'A primeira regra válida tem prioridade. Use + para adicionar outra.':'';
      if(mode==='view'){
        const local=view.filters.find(f=>f.col===col&&f.solo);
        const data=projection.indices.filter(i=>!draft.header||i!==0);
        const cols=col===-1?projection.visibleCols:[col];
        const total=data.length*cols.length;
        const found=local?cols.reduce((n,j)=>n+data.filter(i=>!projection.masked.has(i*limit+j)).length,0):0;
        if(local)dataEl('data-count').textContent=found+' de '+total+' células';
        dataEl('data-note').textContent=invalidDate?'Use uma data válida em DD/MM/AAAA.':invalidNumber?'Informe um número ou uma data válida.':incomplete?'Informe um valor.':
          !data.length||local&&!found?'Sem resultados. Ajuste ou limpe o filtro.':
          !op?'Escolha uma condição para filtrar.':
          op==='display'?'Compara o texto exatamente como aparece.':
          !local?'As células em verde atendem à condição selecionada.':'';
        const raw=preview.raw;
        const pinned=Number.isInteger(view.total);
        totalButton.setAttribute('aria-pressed',String(pinned));
        totalButton.textContent=visibleSum(shown,raw,projection.indices,projection.visibleCols,projection.masked,pinned?view.total:col)+(pinned?' · Desafixar':' · Fixar no quadro');
      }
      const scale=Math.min(360/sum(draft.w),150/sum(draft.h));
      previewData.width=Math.ceil(sum(draft.w)*scale*2);
      previewData.height=Math.ceil(sum(draft.h)*scale*2);
      previewData.style.width=previewData.width/2+'px';
      const highlight=mode==='view'?view.filters.find(f=>f.col===col&&!f.solo):null;
      paint(previewData.getContext('2d'),shown,0,0,previewData.width,previewData.height,2,{...preview,projection,highlight});
    }
    function tab(next){
      mode=next;
      dataEl('visible-total').hidden=mode!=='view';
      for(const key of ['view','rule','organize','link']){
        dataEl(key+'-settings').hidden=key!==mode;
        dataEl(key+'-tab').setAttribute('aria-pressed',String(key===mode));
      }
      dataEl('data-clear').hidden=!['view','rule'].includes(mode);
      dataEl('data-save').textContent=mode==='link'?'Vincular':'Aplicar';
      dataEl('data-back').textContent='Cancelar';
      dataEl('data-clear').textContent=mode==='view'?'Limpar Filtros':'Remover destaque';
      refresh();
    }
    dataDialog.onkeydown=e=>e.stopPropagation();
    dataEl('organize-tab').disabled=!!draft.spans.length;
    dataEl('rule-tab').disabled=false;
    dataEl('link-tab').disabled=!n;
    dataEl('link-tab').title=n?'Vincular célula':'Abra pelo botão ⇅ no quadro';
    dataEl('organize-tab').onclick=()=>tab('organize');
    dataEl('link-tab').onclick=()=>tab('link');
    dataEl('view-tab').disabled=!!draft.spans.length;
    dataEl('view-tab').onclick=()=>tab('view');
    dataEl('rule-tab').onclick=()=>tab('rule');
    dataDialog.oninput=e=>{
      if(e.target===address){address.setCustomValidity('');return}
      if(e.target===all){
        if(!all.checked){[a,b,d,f]=box;indices=originalIndices;slot=0;loadRule();refresh()}
        listRules();return;
      }
      if(e.target===dataEl('rule-op'))RuleTools.setup(e.target.value);
      if(e.target===index){slot=+index.value;loadRule()}
      else if(mode==='rule')ruleChanged=true;
      if(e.target===dest)loadLink();
      if(e.target===dataEl('freeze-head'))draft.freeze=e.target.checked;
      if(e.target===viewColumn){
        // Switching to an occupied column edits its existing condition.
        // Otherwise move the current condition, unless Add started a blank one.
        const next=+viewColumn.value;
        if(view.filters.some(f=>f.col===next))loadColumn();
        else{
          const previous=view.filters.find(f=>f.col===editing);
          if(previous)previous.col=next;
          else if(!scopeChosen)filterScope=next===-1||scope==='column'||(!scope&&columnSelection(box))?'cells':'rows';
          editing=next;
        }
      }
      if(e.target===sortColumn)loadOrder();
      if(e.target===orderField)changeOrder();
      refresh();
    };
    dataEl('data-clear').onclick=()=>{
      if(mode==='view'){
        view.filters=[];loadColumn();
      }
      else{modify((list,i,j,k)=>list.splice(k,1));slot=0;loadRule()}
      refresh();
    };
    dataEl('data-back').onclick=()=>dataDialog.close();
    dataEl('data-save').onclick=()=>{
      if(pending.size){
        const sorted=result();
        draft.rows=sorted.rows;
        storeOrders(draft,columnOrders(sorted));
        view.order=sorted.view.order;
      }
      if(view.order&&!view.order.rank&&view.order!==baseOrder)storeOrders(draft);
      if(view.filters.filter(f=>!f.solo).length<2)delete view.combine;
      if(!hasView(draft))delete draft.view;
      dataDialog.close();
      if(mode==='link'){
        applyGrid(n,draft,changes);
        const id=dest.value==='new'?createNode(n.x+n.w+35,n.y,'Indicador','','#24262e','#414450','#65dca2',false,true):dest.value;
        const item=nodes[id];
        if(dest.value==='new')item.w=200;
        item.cellLink={source:n.id,row:a,col:b,style:dataEl('link-style').value,max:Math.max(.01,+dataEl('link-max').value||100),label:dataEl('link-label').value};
        renderNode(id);scheduleDraft();return;
      }
      if(!n){
        pendingAxes.push(...changes);r=Math.min(r,draft.h.length-1);endR=Math.min(endR,draft.h.length-1);
      }
      applyGrid(n,draft,changes);
      if(n){
        const el=document.getElementById(n.id),canvas=el.querySelector('.sheet-preview');
        if(scope==='column'&&mode==='view'&&filterScope==='cells'&&+viewColumn.value>=0&&selectVisibleColumn(el,n,canvas,+viewColumn.value))return;
        if(canvas.layout)resumeView(n,a,b);else edit(el,n,canvas,Math.min(a,draft.h.length-1),Math.min(b,draft.w.length-1));
      }
    };
    if(initial==='link'&&style)dataEl('link-style').value=style;
    sortColumn.value=String(scope==='badge'&&view.order?view.order.col:(keyColumn??b));
    if(scope==='badge'){
      single=!view.order&&view.filters[0]?.col>=0&&!!view.filters[0].solo;
      if(!view.order&&view.filters[0]?.col>=0)sortColumn.value=String(view.filters[0].col);
    }
    loadColumn();loadOrder();tab(initial||(draft.spans.length?'rule':'view'));dataDialog.showModal();
  }
  function paint(ctx,t,x,y,w,h,scale=1,cached,previous){
    if(!cached&&(hasView(t)||t.columnOrders||t.columnOrder||t.rows.some(row=>row.some(v=>v.rule))))cached=sheetValues(t);
    const errors=cached?.errors||new Map(),results=cached?.results||calculate(t.rows,errors);
    // Defer filtering and resorting until the current edit is committed.
    const pinned=live?.canvas===ctx.canvas?ctx.canvas.layout?.rows:null;
    const fullHeight=sum(t.h);
    const highlight=cached?.highlight;
    const accent=highlight&&getComputedStyle(ctx.canvas).getPropertyValue('--accent').trim();
    const {indices,grid,raw,masked,hit}=cached?.projection??project(t,results,pinned,cached?.raw);
    if(ctx.canvas.classList.contains('sheet-preview')){
      ctx.canvas.totalLabel=hasView(t)&&Number.isInteger(t.view.total)
        ?visibleSum(t,raw,indices,t.w.map((_,j)=>j).filter(j=>!t.view.cols?.includes(j)),masked,t.view.total):'';
      ctx.canvas.viewRows=indices;
      ctx.canvas.masked=masked;
      // A column-only sort moves cells once. Stop highlighting it if edits break the order.
      const slots=indices.filter(i=>!t.header||i!==0);
      ctx.canvas.sortedColumns=columnOrders(t).filter(order=>{
        const compare=compareRows(raw,order);
        return slots.filter(i=>!masked.has(i*limit+order.col)).every((i,k,list)=>!k||compare(list[k-1],i)<=0);
      });
    }
    const rules=ruleContext(t,raw);
    t=grid;
    const sx=w/scale/sum(t.w),sy=h/scale/fullHeight;
    if(ctx.canvas.classList.contains('sheet-preview'))ctx.canvas.sheetErrors=errors;
    // Quantize shared edges once, including zero-width filtered columns.
    const edges=(sizes,ratio)=>{
      let total=0;
      return [0,...sizes.map(size=>Math.floor((total+=size)*ratio*scale+1e-7)/scale)];
    };
    const xs=edges(t.w,sx),ys=edges(t.h,sy);
    const right=xs.at(-1),bottom=ys.at(-1);
    // On consecutive keystrokes compare every displayed value, including
    // dependent formulas. Clear whole device pixels before clipping corners.
    let changed;
    if(previous){
      changed=new Set();
      each(t,(v,i,j,k,l)=>{
        if(results[i][j]===previous.results[i][j]&&errors.get(v)===previous.errors.get(v))return;
        changed.add(i*limit+j);
        ctx.clearRect(Math.round(xs[j]*scale),Math.round(ys[i]*scale),
          Math.round((xs[l]-xs[j])*scale),Math.round((ys[k]-ys[i])*scale));
      });
      if(!changed.size)return;
    }
    ctx.save();
    ctx.beginPath();ctx.roundRect(x,y,w,h,8*scale);ctx.clip();
    if(!indices.length){
      ctx.fillStyle='#24262e';ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#bec4d5';ctx.textAlign='center';ctx.font=12*scale+'px Poppins';
      ctx.fillText('Sem resultados',x+w/2,y+h/2,w);ctx.restore();return;
    }
    ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.textBaseline='middle';
    each(t,(v,i,j,k,l)=>{
      if(changed&&!changed.has(i*limit+j))return;
      const x=xs[j],y=ys[i];
      let w=xs[l]-x,h=ys[k]-y;
      if(!w)return;
      const source=indices[i];
      const hidden=masked.has(source*limit+j);
      const p=hidden?appearance(t,v,i):conditional(appearance(t,v,i),v,raw?.[source][j],results[source][j],rules);
      ctx.fillStyle=p.color;ctx.fillRect(x,y,w,h);
      if(p.progress){
        ctx.save();ctx.globalAlpha=.65;
        const left=x+w*p.start,right=left+w*p.progress;
        if(p.gradient){
          const gradient=ctx.createLinearGradient(left,y,right,y);
          gradient.addColorStop(0,p.barColor);gradient.addColorStop(1,p.barColor+'33');ctx.fillStyle=gradient;
        }else ctx.fillStyle=p.barColor;
        ctx.fillRect(left,y,right-left,h);ctx.restore();
      }
      if(p.zero!=null){ctx.fillStyle='#b7bfce';ctx.fillRect(x+w*p.zero,y,1,h)}
      // Shared edges receive half the width from each side. Outer corners
      // follow the same arc as the clipping path, including merged cells.
      const custom=hex(v.border),unit=Math.min(w/4,h/4,custom?1:.5);
      const left=x===0,top=y===0,end=xs[l]===right,base=ys[k]===bottom;
      const radius=Math.min(8,w/2,h/2);
      const radii=[left&&top,top&&end,end&&base,base&&left].map(c=>c?radius:0);
      const dx=left?2*unit:unit,dy=top?2*unit:unit;
      ctx.fillStyle=custom?v.border:'#777e923e';
      ctx.beginPath();ctx.rect(x,y,w,h);
      ctx.roundRect(x+dx,y+dy,w-dx-(end?2*unit:unit),h-dy-(base?2*unit:unit),
        radii.map(r=>Math.max(0,r-2*unit)));
      ctx.fill('evenodd');
      if(highlight&&!hidden&&(!t.header||source!==0)&&(highlight.col===-1||highlight.col===j)&&hit(source,j,highlight)){
        ctx.save();
        ctx.fillStyle=ctx.strokeStyle=accent;
        ctx.globalAlpha=.22;ctx.fillRect(x,y,w,h);
        ctx.globalAlpha=1;ctx.lineWidth=1.5;ctx.strokeRect(x+1,y+1,w-2,h-2);
        ctx.restore();
      }
      if(hidden){
        ctx.fillStyle='#94a0b51c';ctx.fillRect(x+1,y+1,w-2,h-2);
        return;
      }
      if(errors.has(v)){
        ctx.fillStyle='#ff706e';ctx.beginPath();
        ctx.moveTo(x+w-2,y+2);ctx.lineTo(x+w-11,y+2);ctx.lineTo(x+w-2,y+11);ctx.fill();
      }
      const result=(p.icon?p.icon+' ':'')+results[source][j];
      if(!result)return;
      ctx.save();ctx.beginPath();ctx.rect(x+2,y+1,Math.max(0,w-4),Math.max(0,h-2));ctx.clip();
      if(p.symbol){
        const side=Math.max(0,Math.min(17,h-4,w*.38));
        CellPresets.draw(ctx,p.symbol.key,p.symbol.index,x+4,y+(h-side)/2,side);
        if(p.only){ctx.restore();return}
        ctx.translate(side+3,0);w-=side+3;
        ctx.beginPath();ctx.rect(x,y,Math.max(0,w),h);ctx.clip();
      }
      const size=p.fontSize*(p.script ? .75 : 1);
      ctx.font=(p.italic?'italic ':'')+(p.bold?'700 ':'400 ')+size+'px '+p.fontFamily;
      ctx.letterSpacing=p.letterSpacing+'px';
      const lines=textLines(ctx,result,v.wrap?w-18:null);
      const leading=size*p.lineHeight;
      lines.forEach((line,index)=>{
      const length=v.align!=='left'||p.highlight||p.underline||p.strike?ctx.measureText(line).width:0;
      const left=x+(v.align==='left'?7:v.align==='right'?w-7-length:(w-length)/2);
      const pad=Math.min(h/2,size*.6+3);
      const offset=p.verticalAlign==='top'?index:p.verticalAlign==='bottom'?index-lines.length+1:index-(lines.length-1)/2;
      const mid=y+offset*leading+(p.verticalAlign==='top'?pad:p.verticalAlign==='bottom'?h-pad:h/2)+(p.script==='sub'?size*.3:p.script==='super'?-size*.3:0);
      if(p.highlight){ctx.fillStyle=p.highlight;ctx.fillRect(left,mid-size*.6,length,size*1.2)}
      ctx.fillStyle=p.fontColor;ctx.textAlign='left';ctx.fillText(line,left,mid);
      if(p.underline)ctx.fillRect(left,mid+size*.48,length,1);
      if(p.strike)ctx.fillRect(left,mid,length,1);
      });
      ctx.restore();
    });
    if(t.header&&indices.length===1&&indices[0]===0&&fullHeight>t.h[0]){
      const space=h/scale-bottom;
      ctx.fillStyle='#bec4d5';ctx.font=Math.min(12,space*.7)+'px Poppins';ctx.textAlign='center';
      if(space>0)ctx.fillText('Sem resultados',w/(2*scale),bottom+Math.min(20,space/2),Math.max(1,w/scale-8));
    }
    ctx.restore();
  }
  function redraw(canvas,n,cached,typing=false){
    if(!canvas)return;
    const w=canvas.clientWidth||n.w,h=canvas.clientHeight||n.h;
    const t=n.sheet,ratio=Math.min(2,4096/w,4096/h);
    // Only input events within the same edit can reuse pixels. Rules, filters
    // and very small cells can change the appearance of otherwise equal values.
    const partial=typing&&live?.canvas===canvas&&!canvas.layout&&!t.spans.length&&
      !t.rows.some(row=>row.some(v=>v.rule))&&
      Math.min(...t.w)*w/sum(t.w)>=12&&Math.min(...t.h)*h/sum(t.h)>=12;
    const previous=partial&&canvas.paintedWidth===w&&canvas.paintedHeight===h&&live.lastPaint;
    if(live?.canvas===canvas)live.lastPaint=partial?cached:null;
    canvas.paintedWidth=w;canvas.paintedHeight=h;
    if(!previous){
      canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
    }
    paint(canvas.getContext('2d'),t,0,0,w*ratio,h*ratio,ratio,cached,previous);
    if(!canvas.parentElement?.classList.contains("axis-dragging"))visibleAxes(canvas,n);
    const activeValues=live?.n.sheet===n.sheet?cached:undefined;
    if(live?.canvas===canvas&&live.v.rule)decorate(live.field,current(activeValues));
    if(live?.canvas===canvas&&live.box)summarize(false,activeValues);
    if(live?.canvas===canvas)markError(live.field,canvas.sheetErrors.get(n.sheet.rows[live.a][live.b]));
  }
  function current(cached){
    if(live){
      const {n,v,a,b}=live;
      const p=appearance(n.sheet,v,a);
      if(!v.rule)return p;
      const {raw,results}=cached||sheetValues(n.sheet);
      return conditional(p,v,raw[a][b],results[a][b],ruleContext(n.sheet,raw));
    }
    const n=selectedNodeIds.size===1&&nodes[[...selectedNodeIds][0]];
    return n?.sheet&&document.getElementById(n.id)?.querySelector(".sheet-preview")?appearance(n.sheet,n.sheet.rows[0][0],0):null;
  }
  function sync(){
    const p=current();
    if(!p)return;
    if(live){
      decorate(live.field,p);
      const field=live.field;
      let lines=field.value.split('\n').length;
      if(p.wrap){
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.font=getComputedStyle(field).font;
        ctx.letterSpacing=p.letterSpacing+'px';
        lines=textLines(ctx,field.value,field.clientWidth-14).length;
      }
      const pad=Math.max(0,field.clientHeight-lines*p.fontSize*p.lineHeight-4);
      live.field.style.paddingBottom=p.verticalAlign==='top'?pad+'px':'0px';
      live.field.style.paddingTop=(p.verticalAlign==='bottom'?pad:p.verticalAlign==='middle'?pad/2:0)+'px';
    }
    syncWrap();syncTextControls(p);syncItalic();syncAlignment();
    cpSetSwatch('node-bg-color',p.color);
    cpSetSwatch('node-border-color',p.border||'#41434e');
  }
  // Draw a temporary view without changing the Tree, undo stack or autosave.
  let previewNode=null;
  function preview(key,value){
    if(value==null){
      if(previewNode){
        const n=previewNode;
        previewNode=null;
        redraw(document.getElementById(n.id)?.querySelector('.sheet-preview'),n);
        if(live?.n===n)decorate(live.field,current());
      }
      return !!current();
    }
    if(!current())return false;
    const n=live?.n||nodes[[...selectedNodeIds][0]],t=n.sheet;
    const box=live&&(live.box||[live.a,live.b,live.a,live.b]);
    const sheet={...t,rows:t.rows.map((row,i)=>row.map((v,j)=>
      box&&!inSelection(box,i,j)?v:{...v,[key]:value}))};
    previewNode=n;
    redraw(document.getElementById(n.id).querySelector('.sheet-preview'),{...n,sheet});
    if(live)decorate(live.field,appearance(sheet,sheet.rows[live.a][live.b],live.a));
    return true;
  }
  function format(patch,record=true){
    if(!current())return false;
    const n=live?.n||nodes[[...selectedNodeIds][0]];
    previewNode=null;
    if(record)saveUndo();
    const cells=live?.box?selectedRows().flat():live?[live.v]:n.sheet.rows.flat();
    for(const v of cells){
      for(const key of ['bold','italic','underline','strike','fontSize','fontFamily','fontColor','letterSpacing','lineHeight','highlight','script','verticalAlign','border'])
        if(key in patch)v[key]=patch[key];
      if(patch.transform&&!v.calc)v.text=patch.transform(v.text);
      if(hex(patch.color))v.bg=patch.color;
      if(patch.textAlign)v.align=patch.textAlign;
    }
    if(live&&patch.transform&&!live.v.calc){
      live.field.value=formula.value=live.v.text;
      showReferences(false);
    }
    redraw(document.getElementById(n.id).querySelector('.sheet-preview'),n);
    sync();scheduleDraft();return true;
  }
  const bar=document.querySelector('#cell-bar'), formula=bar.querySelector('textarea');
  let live=null;
  function releaseCell(){
    if(document.activeElement===formula)formula.blur();
    formula.readOnly=false;
    closeQuick();
    // Commit deferred controls while the original cell range is still active.
    if(live)bar.dispatchEvent(new Event('sheet-before-finish'));
    if(previewNode)preview(null,null);
    if(!live)return;
    closeFx();
    clearRemote();
    live.el.querySelectorAll('.ref-box').forEach(el=>el.remove());
    colorFormula([]);
    live.el.querySelectorAll('.sheet-axis .current').forEach(label=>label.classList.remove('current'));
    live.el.querySelector('.fill-grip')?.remove();
    contextual.hidePopover();live.el.querySelectorAll('.extra-pick').forEach(e=>e.remove());
    live.overlay?.remove();
    live.field.remove();
    const {canvas,n}=live;
    live=null;summary.textContent="";
    if(canvas.layout&&canvas.isConnected&&nodes[n.id]===n)redraw(canvas,n);
  }
  function finish(){
    if(!live)return;
    releaseCell();
    bar.hidden=true;syncWrap();
  }
  document.addEventListener('mousedown',e=>{
    if(e.target.closest('#cell-actions,.axis-filter,.sheet-select-all'))return;
    if(live&&e.target===live.canvas&&currentTool==='select'&&!e.altKey)return;
    if(live&&e.target!==live.field&&!e.target.closest('#number-menu,#btn-delete,#context-row,#cp-popup,#type-menu,.alignment-options,#size-options'))finish();
  },true);
  for(const name of ['mousedown','click','dblclick','copy','cut','paste'])bar.addEventListener(name,e=>e.stopPropagation());
  function locate(axis,pos){
    let total=0;
    for(let i=0;i<axis.length;i++)if((total+=axis[i])>pos)return i;
    return axis.length-1;
  }
  // Keep masked positions in rectangular selections without exposing their contents.
  function visibleCell(t,i,j){
    return live?.n.sheet===t&&live.canvas.masked?.has(i*limit+j)?cell():t.rows[i][j];
  }
  function selectedRows(){
    const {n,box}=live;
    if(live.multi)return [[...live.multi].map(id=>visibleCell(n.sheet,Math.floor(id/limit),id%limit))];
    if(live.indices)return live.indices.rows.map(i=>live.indices.cols.map(j=>visibleCell(n.sheet,i,j)));
    const [i,j,k,l]=box;
    return n.sheet.rows.slice(i,k+1).map(row=>row.slice(j,l+1));
  }
  function corners(t,y,x,endY,endX){
    if(live?.n.sheet===t&&live.canvas.layout){
      const {rows,cols}=live.canvas.layout;
      const ys=live.indices?.rows||[y,endY],xs=live.indices?.cols||[x,endX];
      const top=ys.includes(rows[0]),bottom=ys.includes(rows.at(-1));
      const left=xs.includes(cols[0]),right=xs.includes(cols.at(-1));
      return [top&&left,top&&right,bottom&&right,bottom&&left].map(c=>c?'8px':'0').join(' ');
    }
    const bottom=endY===t.h.length-1,right=endX===t.w.length-1;
    return [!y&&!x,!y&&right,bottom&&right,bottom&&!x].map(edge=>edge?'8px':'0').join(' ');
  }
  function expandMerged(t,box){
    // Include merged cells in full, even when the drag crosses just one edge.
    let expand=true;
    while(expand){
      expand=false;
      for(const span of t.spans){
        if(!overlaps(span,box))continue;
        const next=box.map((x,k)=>k<2?Math.min(x,span[k]):Math.max(x,span[k]));
        if(next.some((x,k)=>x!==box[k])){box=next;expand=true}
      }
    }
    return box;
  }
  function selectRange(i,j,axis){
    if(live.multi){live.el.querySelectorAll('.extra-pick').forEach(v=>v.remove());live.multi=live.indices=null}
    live.axis=axis;live.end=[i,j];
    const {a,b,n,el}=live,t=n.sheet;
    let box=[Math.min(a,i),Math.min(b,j),Math.max(a,i),Math.max(b,j)];
    if(live.canvas.layout){
      const {rows,cols}=live.canvas.layout;
      const ys=between(rows,a,i),xs=between(cols,b,j);
      if(!ys.length||!xs.length)return;
      live.indices={rows:ys,cols:xs};
      box=[Math.min(...ys),xs[0],Math.max(...ys),xs.at(-1)];
    }
    box=expandMerged(t,box);
    const [y,x,endY,endX]=box;
    live.box=box;syncWrap();
    const overlay=live.overlay??=document.createElement('div');
    overlay.className='sheet-range';
    if(!overlay.isConnected)el.append(overlay);
    Object.assign(overlay.style,{
      borderRadius:corners(t,y,x,endY,endX),
      left:100*sum(t.w.slice(0,x))/sum(t.w)+'%',top:100*sum(t.h.slice(0,y))/sum(t.h)+'%',
      width:100*sum(t.w.slice(x,endX+1))/sum(t.w)+'%',height:100*sum(t.h.slice(y,endY+1))/sum(t.h)+'%'
    });
    if(live.canvas.layout)placeVisible(overlay,live.canvas.layout,a,b,i,j);
    fillHandle(false);
    bar.querySelector('b').textContent=ref(y,x)+':'+ref(endY,endX);
  }
  // Keep quoted text out of both highlighting and F4, including unfinished strings.
  const palette=['#74baff','#ffae70','#d0a1ff','#ff87ac','#68e0dc','#efdc71'];
  function references(value){
    if(!value.startsWith('=')||value.length>4096)return [];
    const pattern=/"(?:[^"]|"")*(?:"|$)|[\p{L}_][\p{L}\d_]*\s*!|(?<![\p{L}\d_.$])\$?[a-z]{1,2}\$?[1-9]\d*(?:\s*:\s*\$?[a-z]{1,2}\$?[1-9]\d*)?(?![\p{L}\d_.$(])/giu;
    const colors=new Map(),refs=[];
    for(const m of value.matchAll(pattern)){
      if(m[0].endsWith('!')||m[0].startsWith('"'))continue;
      const external=value.slice(0,m.index).match(/([\p{L}_][\p{L}\d_]*)\s*!\s*$/u)?.[1];
      const key=(external?.toUpperCase()||'')+'!'+m[0].replace(/[$\s]/g,'').toUpperCase();
      if(!colors.has(key))colors.set(key,palette[colors.size%palette.length]);
      const points=m[0].split(/\s*:\s*/).map(token=>{
        const [,col,name,row,num]=token.match(/(\$?)([a-z]+)(\$?)(\d+)/i);
        const j=[...name.toUpperCase()].reduce((v,ch)=>26*v+ch.charCodeAt(0)-64,0)-1;
        return {i:+num-1,j,col,row};
      });
      refs.push({external,start:m.index,end:m.index+m[0].length,points,color:colors.get(key),key});
    }
    return refs;
  }
  const addressOf=({i,j,col,row})=>col+letter(j)+row+(i+1);
  function replaceReference(input,source,token,points){
    const text=points.map(addressOf).join(':');
    const before=source.slice(0,token.start);
    input.value=before+text+source.slice(token.end);
    const pos=before.length+text.length;
    input.setSelectionRange(pos,pos);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function plainTextCell(){
    return (dialog.open?s?.rows[r]?.[c]:live?.v)?.numberFormat==='text';
  }
  function lockReference(e){
    if(plainTextCell())return false;
    if(e.key!=='F4'||e.isComposing)return false;
    const input=e.target;
    const token=references(input.value).find(t=>input.selectionEnd>=t.start&&input.selectionStart<=t.end);
    if(!token)return false;
    e.preventDefault();
    const {col,row}=token.points[0];
    const cycle=['00','11','01','10'];
    const current=String(col.length)+row.length;
    const [x,y]=[...cycle[(cycle.indexOf(current)+1)%4]].map(bit=>bit==='1'?'$':'');
    replaceReference(input,input.value,token,token.points.map(p=>({...p,col:x,row:y})));
    return true;
  }
  function mirror(input){
    const layer=document.createElement('span');
    layer.className='ref-text';layer.setAttribute('aria-hidden','true');
    input.after(layer);
    input.onscroll=()=>{layer.scrollLeft=input.scrollLeft;layer.scrollTop=input.scrollTop};
    return refs=>{
      layer.replaceChildren();
      input.classList.toggle('ref-colored',!!refs.length);
      if(!refs.length)return;
      Object.assign(layer.style,{left:input.offsetLeft+'px',top:input.offsetTop+'px',
        width:input.offsetWidth+'px',height:input.offsetHeight+'px',font:getComputedStyle(input).font});
      let pos=0;
      for(const t of refs){
        const span=document.createElement('span');
        span.style.color=t.color;
        span.textContent=input.value.slice(t.start,t.end);
        layer.append(input.value.slice(pos,t.start),span);pos=t.end;
      }
      layer.append(input.value.slice(pos));input.onscroll();
    };
  }
  function dragReference(e,input,token,t,surface,resize){
    if(e.button!==0)return;
    e.preventDefault();e.stopPropagation();
    const source=input.value,position=gridPoint(surface,t,live?.n);
    const [a,b=a]=token.points;
    const [startY,startX]=position(e);
    const ri=Math.min(a.i,b.i),cj=Math.min(a.j,b.j);
    const originY=sum(t.h.slice(0,ri))+t.h[ri]/2,originX=sum(t.w.slice(0,cj))+t.w[cj]/2;
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    function move(ev){
      if(!input.isConnected||document.activeElement!==input)return stop();
      const [y,x]=position(ev);
      const i=locate(t.h,resize?y:originY+y-startY),j=locate(t.w,resize?x:originX+x-startX);
      let points;
      if(resize){
        const first={...a,i:Math.min(a.i,b.i),j:Math.min(a.j,b.j)};
        const last={...b,i:Math.max(first.i,i),j:Math.max(first.j,j)};
        points=first.i===last.i&&first.j===last.j?[first]:[first,last];
      }else{
        const di=clamp(i-ri,-Math.min(a.i,b.i),t.h.length-1-Math.max(a.i,b.i));
        const dj=clamp(j-cj,-Math.min(a.j,b.j),t.w.length-1-Math.max(a.j,b.j));
        points=token.points.map(p=>({...p,i:p.i+di,j:p.j+dj}));
      }
      const next=source.slice(0,token.start)+points.map(addressOf).join(':')+source.slice(token.end);
      if(input.value!==next)replaceReference(input,source,token,points);
    }
    function stop(){
      window.removeEventListener('pointermove',move);
      for(const name of ['pointerup','pointercancel','blur'])window.removeEventListener(name,stop);
    }
    window.addEventListener('pointermove',move);
    for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,stop);
  }
  function clearRemote(){
    document.querySelectorAll('.remote-ref').forEach(box=>box.remove());
  }
  function showReferences(full){
    if(!full)clearRemote();
    const host=full?area:live?.el;
    if(!host)return;
    const t=full?s:live.n.sheet,barInput=full?entry:formula;
    const refs=plainTextCell()?[]:references(barInput.value);
    (full?colorEntry:colorFormula)(refs);
    host.querySelectorAll('.ref-box').forEach(el=>el.remove());
    const input=document.activeElement;
    if(full?input!==entry&&!area.contains(input):!live.editing||input!==formula&&input!==live.field)return;
    const seen=new Set();
    for(const token of refs){
      const [a,b=a]=token.points;
      const remote=token.external&&named().find(n=>n.sheet.name.toUpperCase()===token.external.toUpperCase());
      const dest=token.external?(!full&&remote&&document.getElementById(remote.id)):host;
      const t=remote?remote.sheet:full?s:live.n.sheet;

      if(!dest||seen.has(token.key)||Math.max(a.i,b.i)>=t.h.length||Math.max(a.j,b.j)>=t.w.length)continue;
      seen.add(token.key);
      const i=Math.min(a.i,b.i),j=Math.min(a.j,b.j);
      const h=sum(t.h.slice(i,Math.max(a.i,b.i)+1)),w=sum(t.w.slice(j,Math.max(a.j,b.j)+1));
      const top=sum(t.h.slice(0,i)),left=sum(t.w.slice(0,j));
      const box=document.createElement('span');
      box.className='ref-box';
      Object.assign(box.style,{color:token.color,
        top:full?28+top+'px':100*top/sum(t.h)+'%',left:full?34+left+'px':100*left/sum(t.w)+'%',
        width:full?w+'px':100*w/sum(t.w)+'%',height:full?h+'px':100*h/sum(t.h)+'%'});
      const layout=!full&&dest.querySelector('.sheet-preview')?.layout;
      if(layout){
        if(!placeVisible(box,layout,a.i,a.j,b.i,b.j))continue;
        if(token.external)box.classList.add('remote-ref');
        dest.append(box);continue;
      }
      if(token.external){
        box.classList.add('remote-ref');
        dest.append(box);
        continue;
      }
      for(const kind of ['move','resize']){
        const handle=document.createElement('span');
        handle.className='ref-'+kind;
        handle.title=kind==='move'?'Mover referência':'Redimensionar intervalo';
        handle.onpointerdown=e=>dragReference(e,input,token,t,full?area:live.canvas,kind==='resize');
        box.append(handle);
      }
      host.append(box);
    }
  }
  // Only take over the next click when the caret expects an operand.
  function referenceWriter(input,start,name=""){
    if(plainTextCell())return;
    const before=input.value.slice(0,input.selectionStart);
    const after=input.value.slice(input.selectionEnd);
    const qualifier=before.match(/([\p{L}_][\p{L}\d_]*)\s*!\s*$/u)?.[0];
    const base=qualifier?before.slice(0,-qualifier.length):before;
    if(qualifier&&!name)return;
    if(!before.startsWith('=')||!/[=+\-*/^&(;:<>]\s*$/.test(base)||before.split('"').length%2===0)return;
    return ([i,j])=>{
      const [a,b]=start;
      const first=ref(Math.min(a,i),Math.min(b,j));
      const last=ref(Math.max(a,i),Math.max(b,j));
      const prefix=base+(name?name+"!":"")+first+(first===last?'':':'+last);
      if(input.value===prefix+after)return;
      input.value=prefix+after;
      input.setSelectionRange(prefix.length,prefix.length);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    };
  }
  // Keep focus on the formula. Each arrow replaces only the operand being picked.
  const arrowSteps={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
  let keyPick;
  function stopKeyPick(){keyPick=null}
  document.addEventListener('focusout',stopKeyPick,true);
  document.addEventListener('pointerdown',stopKeyPick,true);
  document.addEventListener('input',stopKeyPick,true);
  function formulaArrows(e,full){
    const input=e.target;
    if(!(input instanceof HTMLTextAreaElement)||input.readOnly||e.isComposing||e.altKey)return false;
    if(!input.value.startsWith('=')||plainTextCell()||(!full&&!live.editing))return false;
    const table=full?s:live.n.sheet;
    const origin=full?[r,c]:[live.a,live.b];
    const current=keyPick?.input===input&&keyPick.table===table&&keyPick.value===input.value&&
      keyPick.pos===input.selectionStart&&input.selectionStart===input.selectionEnd?keyPick:null;
    if(!Object.hasOwn(arrowSteps,e.key)){
      if(current&&['Enter','Tab'].includes(e.key)&&current.pos===input.value.length){
        const expression=input.value.replace(/"(?:[^"]|"")*"/g,'');
        const missing=expression.split('(').length-expression.split(')').length;
        if(missing>0){
          input.setRangeText(')'.repeat(missing),current.pos,current.pos,'end');
          input.dispatchEvent(new Event('input',{bubbles:true}));
        }
      }
      if(!['Shift','Control','Meta'].includes(e.key))stopKeyPick();
      return false;
    }
    const anchor=current?.anchor||origin.slice();
    const write=current?.write||referenceWriter(input,anchor);
    if(!write)return false;
    e.preventDefault();
    const grid=full?{rows:table.h.map((_,i)=>i),cols:table.w.map((_,i)=>i)}:visibleGrid(live.canvas,table);
    const [di,dj]=arrowSteps[e.key],from=current?.end||origin;
    let y=grid.rows.indexOf(from[0]),x=grid.cols.indexOf(from[1]);
    if(y<0||x<0)return true;
    function step(){
      while(grid.rows[y+di]!=null&&grid.cols[x+dj]!=null){
        y+=di;x+=dj;
        const i=grid.rows[y],j=grid.cols[x];
        const span=table.spans.find(a=>inside(a,i,j));
        const point=span?span.slice(0,2):[i,j];
        if(point[0]!==from[0]||point[1]!==from[1])return point;
      }
    }
    let end=step();
    if(!end)return true;
    if(e.ctrlKey||e.metaKey){
      const filled=([i,j])=>!!table.rows[i][j].text.trim();
      const continuous=filled(from)&&filled(end);
      while(continuous||!filled(end)){
        const next=step();
        if(!next||continuous&&!filled(next))break;
        end=next;
      }
    }
    if(!current||!e.shiftKey)[anchor[0],anchor[1]]=end;
    write(end);
    keyPick={input,table,anchor,end,write,value:input.value,pos:input.selectionStart};
    if(full)area.querySelector('textarea[data-i="'+end[0]+'"][data-j="'+end[1]+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    return true;
  }
  function beginEdit(){
    const {field,v}=live;
    if(field.readOnly)return;
    live.editing=live.explicit=true;
    field.classList.remove('cell-selected');
    field.value=v.text;
    field.focus({preventScroll:true});showReferences(false);
    field.setSelectionRange(field.value.length,field.value.length);
  }
  function replicate(dest,source,di,dj){
    if(source.external)source={...source,text:dest.numberFormat==='text'?source.text:GridMath.brazilian(source.text)};
    if(!source.calc){
      dest.text=source.text;delete dest.calc;
      if(source.literalType)dest.literalType=source.literalType;else delete dest.literalType;
      return;
    }
    let value=source.text;
    if(di||dj){
      for(const token of references(value).reverse()){
        const points=token.points.map(p=>({...p,i:p.i+(p.row?0:di),j:p.j+(p.col?0:dj)}));
        const adjusted=points.some(p=>p.i<0||p.j<0||p.i>=limit||p.j>=limit)?'#REF!':points.map(addressOf).join(':');
        value=value.slice(0,token.start)+adjusted+value.slice(token.end);
      }
    }
    GridMath.set(dest,value);
  }
  function fillCells(rows,box,a,b){
    const source=rows[a][b];
    rows.forEach((row,i)=>row.forEach((v,j)=>{
      if(inSelection(box,i,j)&&v!==source)replicate(v,source,i-a,j-b);
    }));
  }
  function fillBlock(){
    if(!live.changed)saveUndo();
    const {v,n,canvas}=live;
    fillCells(n.sheet.rows,live.box,live.a,live.b);
    redraw(canvas,n);scheduleDraft();finish();
  }
  // Selection coordinates always refer to original rows, even in a projected view.
  function visibleGrid(canvas,t){
    return canvas.layout||{rows:t.h.map((_,i)=>i),cols:t.w.map((_,j)=>j),h:t.h,w:t.w};
  }
  function extendTo(i,j,add=false,end=null){
    if(i==null||j==null)return;
    if(!add){selectRange(i,j);return}
    const {n,canvas,a,b,el}=live,layout=visibleGrid(canvas,n.sheet);
    if(n.sheet.spans.length)return notice(n,'Separe as células mescladas para selecionar áreas distintas.');
    const keys=new Set(live.multi||[]);
    if(!live.multi){
      const box=live.box||[a,b,a,b];
      for(const y of layout.rows)for(const x of layout.cols)if(inSelection(box,y,x))keys.add(y*limit+x);
    }
    const key=i*limit+j;
    if(end&&(end[0]!==i||end[1]!==j)){
      const y=layout.rows.indexOf(i),z=layout.rows.indexOf(end[0]);
      for(const row of layout.rows.slice(Math.min(y,z),Math.max(y,z)+1))
        for(const col of layout.cols)if(col>=Math.min(j,end[1])&&col<=Math.max(j,end[1]))keys.add(row*limit+col);
    }else if(keys.has(key)&&key!==a*limit+b)keys.delete(key);else keys.add(key);
    live.overlay?.remove();live.el.querySelectorAll('.extra-pick,.fill-grip').forEach(v=>v.remove());
    const rows=layout.rows.filter(y=>layout.cols.some(x=>keys.has(y*limit+x)));
    const cols=layout.cols.filter(x=>rows.some(y=>keys.has(y*limit+x)));
    live.axis=undefined;live.multi=keys;live.indices={rows,cols,keys};
    live.box=[Math.min(...rows),cols[0],Math.max(...rows),cols.at(-1)];
    for(const id of keys){
      const overlay=document.createElement('div');
      overlay.className='sheet-range extra-pick';
      placeVisible(overlay,layout,Math.floor(id/limit),id%limit);el.append(overlay);
    }
    bar.querySelector('b').textContent=keys.size+' cél.';summarize(false);syncWrap();
  }
  const contextual=document.createElement('div');
  contextual.id='cell-actions';contextual.popover='auto';document.body.append(contextual);
  contextual.onmousedown=e=>{e.preventDefault();e.stopPropagation()};
  contextual.onclick=e=>e.stopPropagation();
  contextual.oncontextmenu=e=>e.preventDefault();
  let copiedBlock,paintStyle;
  function captureBlock(t,rows,cols,cut,event){
    const values=calculate(t.rows,null,true);
    const block={cut,rows,cols,token:crypto.randomUUID(),tree:activeProject?.id,refs:bindings(),
      cells:rows.map(y=>cols.map(x=>structuredClone(visibleCell(t,y,x)))),
      values:rows.map(y=>cols.map(x=>live?.n.sheet===t&&live.canvas.masked?.has(y*limit+x)?null:values[y][x]))};
    copiedBlock=block;
    const write=e=>{
      e.preventDefault();e.stopPropagation();
      const cells=block.cells.map(row=>row.map(({text,calc,literalType})=>({text,calc:!!calc,literalType})));
      e.clipboardData.setData('text/plain',tabText(cells));
      e.clipboardData.setData(gridMime,JSON.stringify({a:Math.min(...rows),b:Math.min(...cols),
        origin:{rows,cols},rows:cells,cut,token:block.token}));
    };
    if(event)write(event);
    else{
      // Use the same native clipboard event as Ctrl+C, including custom MIME.
      document.addEventListener('copy',write,true);
      try{
        if(!document.execCommand('copy'))navigator.clipboard?.writeText(tabText(block.cells)).catch(()=>{});
      }finally{document.removeEventListener('copy',write,true)}
    }
    if(cut)for(const y of rows)for(const x of cols){
      if(visibleCell(t,y,x)===t.rows[y][x])GridMath.set(t.rows[y][x],'');
    }
  }
  function transferSelection(rows,cols,cut,event){
    const {n,canvas,a,b}=live;
    if(cut)saveUndo();
    captureBlock(n.sheet,rows,cols,cut,event);
    if(cut){
      redraw(canvas,n);edit(canvas.parentElement,n,canvas,a,b);scheduleDraft();
    }
  }
  function resolveBlock(cells,source){
    const local=source?.tree&&source.tree===activeProject?.id;
    remapRows(cells,local?currentNames(source.refs):new Map(),true);
    return cells;
  }
  function pickStyle(v){
    const copy=structuredClone(v);
    for(const key of ['text','calc','literalType','rule','otherRules'])delete copy[key];
    return copy;
  }
  function brush(v,style){
    for(const key of Object.keys(pickStyle(v)))delete v[key];
    Object.assign(v,structuredClone(style));
  }
  function contextCell(e,n,canvas){
    if(currentTool!=='select')return;
    e.preventDefault();e.stopPropagation();
    if(live?.n!==n){clearSelection();selectNode(n.id)}
    const [i,j]=e.target===canvas?hit(canvas,n.sheet,e.offsetX,e.offsetY):[live?.a,live?.b];
    if(i==null||j==null)return;
    if(live?.n!==n||!inSelection(live.box||[live.a,live.b,live.a,live.b],i,j))edit(canvas.parentElement,n,canvas,i,j);
    const {a,b,box,indices}=live,t=n.sheet,layout=visibleGrid(canvas,t);
    const rows=indices?.rows||layout.rows.filter(y=>!box?y===a:y>=box[0]&&y<=box[2]);
    const cols=indices?.cols||layout.cols.filter(x=>!box?x===b:x>=box[1]&&x<=box[3]);
    const visit=fn=>{for(const y of rows)for(const x of cols)if(!canvas.masked?.has(y*limit+x)&&(!box||inSelection(box,y,x)))fn(y,x)};
    contextual.replaceChildren();
    const command=(title,fn,disabled=false)=>{
      const btn=document.createElement('button');btn.type='button';btn.textContent=title;
      btn.disabled=disabled;if(disabled)btn.title='Selecione uma área contínua ou copie um intervalo primeiro.';
      btn.onclick=()=>{contextual.hidePopover();if(live?.n===n)fn()};contextual.append(btn);
    };
    function commit(next,changes=[]){
      applyGrid(n,next,changes);
      const el=document.getElementById(n.id);
      edit(el,n,el.querySelector('.sheet-preview'),Math.min(a,next.h.length-1),Math.min(b,next.w.length-1));
    }
    function copy(cut){
      transferSelection(rows,cols,cut);
    }
    command('Copiar',()=>copy(false),!!live.multi);
    command('Recortar',()=>copy(true),!!live.multi);
    command('Copiar estilo',copyStyle);
    command('Colar estilo',()=>putStyle(),!copiedStyle?.text);
    if(!copiedStyle?.text)contextual.lastElementChild.title='Copie primeiro um estilo de texto ou célula.';
    for(const mode of ['Tudo','Valores','Fórmulas','Estilo']){
      command('Colar · '+mode,()=>{
        const next=structuredClone(t),clip=copiedBlock;
        const cells=resolveBlock(structuredClone(clip.cells),clip);
        const ys=box?rows:layout.rows.slice(layout.rows.indexOf(a),layout.rows.indexOf(a)+clip.rows.length);
        const xs=box?cols:layout.cols.slice(layout.cols.indexOf(b),layout.cols.indexOf(b)+clip.cols.length);
        if(ys.length%clip.rows.length||xs.length%clip.cols.length)return notice(n,'O bloco não cabe na seleção visível.');
        ys.forEach((y,u)=>xs.forEach((x,v)=>{
          if(canvas.masked?.has(y*limit+x))return;
          const r=u%clip.rows.length,c=v%clip.cols.length,src=cells[r][c],dest=next.rows[y][x];
          if(mode==='Estilo'||mode==='Tudo')brush(dest,pickStyle(src));
          if(mode==='Valores'){
            GridMath.setLiteral(dest,clip.values[r][c]);
          }
          if(mode==='Tudo'||(mode==='Fórmulas'&&src.calc))replicate(dest,src,clip.cut?0:y-clip.rows[r],clip.cut?0:x-clip.cols[c]);
        }));
        if(JSON.stringify(next)!==JSON.stringify(t))commit(next);
      },!copiedBlock||!!live.multi||!!t.spans.length);
    }
    command('Pincel de estilo',()=>{paintStyle=pickStyle(live.v);summary.textContent='Clique no destino · Esc cancela'});
    command('Limpar conteúdo',()=>{const next=structuredClone(t);visit((y,x)=>GridMath.set(next.rows[y][x],''));commit(next)});
    command('Ajustar dimensões',()=>{
      const next=structuredClone(t);
      next.w=fitAxis(t,false,null,n).map((v,i)=>v?Math.max(48,v):t.w[i]);next.h=fitAxis(next,true,null,n).map((v,i)=>v?Math.max(28,v):t.h[i]);
      commit(next);
    });
    command('Mesclar / separar',()=>mergeButton.click(),!!live.multi||mergeButton.disabled||hasView(t));
    for(const row of [true,false]){
      const pos=row?i:j;
      for(const remove of [false,true])command((remove?'Excluir ':'Inserir ')+(row?'linha ':'coluna ')+(remove?'':row?'abaixo':'à direita'),()=>{
        const at=pos+Number(!remove),next=structuredClone(t);
        const error=changeAxis(next,row,at,remove,pos);
        if(error)return notice(n,error);
        commit(next,[[row,at,remove]]);
      });
    }
    for(const [key,label] of [['asc','Ordenar ↑'],['desc','Ordenar ↓'],['view','Filtrar'],['organize','Organizar'],['rule','Destaques'],['chart','Criar gráfico']]){
      const btn=quick.querySelector('[data-quick='+key+']');
      command(label,()=>btn.click(),btn.disabled);
    }
    command('Editar tabela',advanced);
    contextual.showPopover();
    contextual.style.left=Math.max(4,Math.min(e.clientX,innerWidth-contextual.offsetWidth-6))+'px';
    contextual.style.top=Math.max(4,Math.min(e.clientY,innerHeight-contextual.offsetHeight-6))+'px';
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&paintStyle){paintStyle=null;summary.textContent=''}},true);
  function bindRange(surface,canvas,el,n){
    let start,write,dragging;
    const point=e=>{
      const t=n.sheet;
      const x=e.offsetX+(surface===canvas?0:surface.offsetLeft+surface.clientLeft);
      const y=e.offsetY+(surface===canvas?0:surface.offsetTop+surface.clientTop);
      return hit(canvas,t,x,y);
    };
    surface.oncontextmenu=e=>contextCell(e,n,canvas);
    surface.onmousedown=e=>{if(e.button===2)e.stopPropagation()};
    surface.onpointerdown=e=>{
      if(e.button===0&&currentTool==='select'&&(paintStyle||live?.n===n&&!live.editing&&(e.shiftKey||e.ctrlKey||e.metaKey))){
        e.preventDefault();e.stopPropagation();start=null;
        const [y,x]=point(e);
        if(y==null||x==null)return;
        if(paintStyle){
          saveUndo();brush(n.sheet.rows[y][x],paintStyle);paintStyle=null;
          redraw(canvas,n);edit(el,n,canvas,y,x);scheduleDraft();return;
        }
        if(e.ctrlKey||e.metaKey){
          let last=[y,x];
          const tmp=document.createElement('div');tmp.className='sheet-range';el.append(tmp);
          dragSheet(e,ev=>{
            const next=point(ev);
            if(next.some(v=>v==null))return;
            last=next;
            placeVisible(tmp,visibleGrid(canvas,n.sheet),y,x,...last);
          },ok=>{tmp.remove();if(ok&&live?.n===n)extendTo(y,x,true,last)});
        }else extendTo(y,x);
        return;
      }
      if(e.button!==0||currentTool!=='select'||e.shiftKey||e.altKey)return;
      dragging=false;
      start=point(e);
      if(start.includes(undefined)){start=null;return}
      write=null;
      if(surface===canvas&&live?.editing){
        const input=document.activeElement;
        if(input===formula||input===live.field){
          const external=live.n!==n;
          write=referenceWriter(input,start,external?n.sheet.name||'':"");
          if(write&&external&&!n.sheet.name){
            e.preventDefault();e.stopPropagation();
            notice(live.n,'Dê um nome à tabela de origem em Editar tabela.');
            write=()=>{};return;
          }
        }
        if(write){
          e.preventDefault();e.stopPropagation();
          surface.setPointerCapture(e.pointerId);
          write(start);return;
        }
      }
      if(surface!==canvas&&live?.editing){start=null;return}
      if(surface===live?.field&&live.box){
        live.el.querySelectorAll('.extra-pick').forEach(v=>v.remove());
        live.multi=live.end=live.indices=live.axis=live.box=undefined;
        live.overlay?.remove();
        el.querySelectorAll('.sheet-axis .current').forEach(item=>item.classList.remove('current'));
        el.querySelector('.sheet-cols').children[canvas.layout?canvas.layout.cols.indexOf(live.b):live.b].classList.add('current');
        el.querySelector('.sheet-rows').children[canvas.layout?canvas.layout.rows.indexOf(live.a):live.a].classList.add('current');
        bar.querySelector('b').textContent=ref(live.a,live.b);
        fillHandle(false);
      }
      surface.setPointerCapture(e.pointerId);
    };
    surface.onpointermove=e=>{
      if(!start||!(e.buttons&1))return;
      const [i,j]=point(e);
      if(i==null||j==null)return;
      if(write)return write([i,j]);
      if(!dragging){
        if(i===start[0]&&j===start[1])return;
        if(surface===canvas||live?.n!==n)edit(el,n,canvas,...start);
        dragging=true;
      }
      selectRange(i,j);
      live?.field.focus({preventScroll:true});
    };
    surface.onlostpointercapture=()=>{start=null};
    surface.addEventListener('click',e=>{
      if(write){e.stopImmediatePropagation();write=null}
    },true);
  }
  function edit(el,n,canvas,i,j){
    releaseCell();
    const t=n.sheet;
    if(canvas.layout){
      const {rows,cols}=canvas.layout;
      if(!rows.length||!cols.length){bar.hidden=true;syncWrap();return}
      if(!rows.includes(i)){
        i=rows.find(k=>!t.header||k!==0);
        if(i===undefined){bar.hidden=true;syncWrap();return}
      }
      if(!cols.includes(j))j=cols[0];
    }
    const [a,b,d,f]=t.spans.find(span=>inside(span,i,j))||[i,j,i,j];
    const v=canvas.masked?.has(a*limit+b)?cell():t.rows[a][b],field=document.createElement('textarea');
    const masked=canvas.masked?.has(a*limit+b)===true;
    field.readOnly=formula.readOnly=masked;
    const w=sum(t.w),h=sum(t.h);
    const address=ref(a,b);
    live={field,n,el,canvas,a,b,v,original:v.text,wasFormula:v.calc,originalType:v.literalType,changed:false};
    if(bar.hidden)bar.hidden=false;
    el.querySelector('.sheet-cols').children[canvas.layout?canvas.layout.cols.indexOf(b):b].classList.add('current');
    el.querySelector('.sheet-rows').children[canvas.layout?canvas.layout.rows.indexOf(a):a].classList.add('current');
    bar.querySelector('b').textContent=address;
    formula.value=v.text;
    field.value=v.calc||v.numberFormat?calculate(t.rows)[a][b]:v.text;
    formula.placeholder=masked?'Valor filtrado · '+address:'Conteúdo de '+address;
    field.className='cell-editor cell-selected';
    field.setAttribute('aria-label','Célula '+address);
    Object.assign(field.style,{
      borderRadius:corners(t,a,b,d,f),
      left:100*sum(t.w.slice(0,b))/w+'%',top:100*sum(t.h.slice(0,a))/h+'%',
      width:100*sum(t.w.slice(b,f+1))/w+'%',height:100*sum(t.h.slice(a,d+1))/h+'%',
      background:background(t,v,a),color:ink(background(t,v,a)),textAlign:v.align,
      fontWeight:t.header&&a===0?'600':'400'
    });
    if(canvas.layout)placeVisible(field,canvas.layout,a,b);
    el.append(field);sync();fillHandle(false);
    markError(field,canvas.sheetErrors?.get(v));
    bindRange(field,canvas,el,n);
    field.oncopy=field.oncut=e=>{
      if(!live||live.editing&&!live.box)return;
      if(live.multi){e.preventDefault();return}
      const box=live.box||[a,b,a,b];
      const span=(start,end)=>Array.from({length:end-start+1},(_,k)=>start+k);
      transferSelection(live.indices?.rows||span(box[0],box[2]),live.indices?.cols||span(box[1],box[3]),e.type==='cut',e);
    };
    field.oninput=update;
    field.onkeydown=keys;
    field.onpaste=pasteGrid;
    for(const name of ['mousedown','click','copy','cut'])field.addEventListener(name,e=>e.stopPropagation());
    field.onmousedown=e=>{
      if(!live.editing)e.preventDefault();
      else if(field.value!==live.v.text)field.value=live.v.text;
    };
    field.ondblclick=e=>{e.stopPropagation();beginEdit()};
    field.onclick=e=>{if(e.detail===2)beginEdit()};
    field.focus({preventScroll:true});field.select();showReferences(false);
  }
  // Canonicalize only newly typed Brazilian thousands, never stored decimals.
  function typeValue(v,value){
    if(v.numberFormat!=='text')value=GridMath.brazilian(value);
    GridMath.set(v,value);
  }
  function update(e){
    if(!live)return;
    live.editing=true;
    live.field.classList.remove("cell-selected");
    const {n,v,field,canvas}=live;
    if(!live.changed){
      live.cancelHistory=editorHistory.recordCancelable(_snapshotNow());
      live.changed=true;
    }
    typeValue(v,e.target.value);
    (e.target===field?formula:field).value=v.text;
    const values=sheetValues(n.sheet);
    showReferences(false);redraw(canvas,n,values,true);
    if(!live.box)summarize(false,values);
    scheduleDraft();
  }
  function moveCell(di,dj){
    const {n,el,canvas,a,b}=live,t=n.sheet;
    if(canvas.layout){
      const {rows,cols}=canvas.layout;
      let y=rows.indexOf(a)+di,x=cols.indexOf(b)+dj;
      if(x===cols.length){x=0;y++}
      if(x<0){x=cols.length-1;y--}
      edit(el,n,canvas,rows[y]??a,cols[x]);return;
    }
    for(let i=a+di,j=b+dj;i>=0&&i<t.h.length;i+=di,j+=dj){
      if(j>=t.w.length){i++;j=0}
      if(j<0){i--;j=t.w.length-1}
      if(i<0||i>=t.h.length)break;
      const match=t.spans.find(span=>inside(span,i,j));
      if(match&&match[0]===a&&match[1]===b)continue;
      edit(el,n,canvas,i,j);return;
    }
    finish();
  }
  function deleteSelection(){
    if(!live)return false;
    const {n,axis,box}=live;
    if(nodes[n.id]!==n)return true;
    if(axis!==undefined&&!live.editing){
      const next=structuredClone(n.sheet);
      const changes=live.indices?[...(axis?live.indices.rows:live.indices.cols)].sort((a,b)=>b-a).map(i=>[axis,i,true])
        :axisChanges(axis,box[axis?0:1],box[axis?2:3],true);
      let error;
      for(const [,index] of changes)if((error=removeAxes(next,axis,index,index)))break;
      if(error){
        live.field.setCustomValidity(error);
        live.field.reportValidity();
        live.field.setCustomValidity('');
        return true;
      }
      applyGrid(n,next,changes);
      // A repeated Delete must never fall through to the table object.
      clearSelection();
      return true;
    }
    saveUndo();
    for(const v of box&&!live.editing?selectedRows().flat():[live.v])GridMath.set(v,'');
    live.field.value=formula.value='';
    live.original='';live.changed=false;live.wasFormula=false;
    showReferences(false);redraw(live.canvas,n);scheduleDraft();
    return true;
  }
  function selectAllButton(action){
    const button=document.createElement('button');
    button.type='button';
    button.className='sheet-select-all';
    button.title='Selecionar tabela inteira';
    button.setAttribute('aria-label',button.title);
    button.onmousedown=e=>{e.preventDefault();e.stopPropagation()};
    button.onclick=e=>{e.stopPropagation();action()};
    return button;
  }
  function selectWholeTable(el,n,canvas){
    if(currentTool!=='select'||nodes[n.id]!==n)return;
    const key=live?.n===n?(live.sortKey??live.b):null;
    if(live?.n!==n){clearSelection();selectNode(n.id)}
    const {rows,cols}=visibleGrid(canvas,n.sheet);
    if(!rows.length||!cols.length)return;
    edit(el,n,canvas,rows[0],cols[0]);
    if(!live)return;
    const grid=visibleGrid(canvas,n.sheet);
    live.sortKey=grid.cols.includes(key)?key:grid.cols[0];
    selectRange(grid.rows.at(-1),grid.cols.at(-1));
  }
  function keys(e){
    e.stopPropagation();
    if(!live||e.isComposing)return;
    if(formulaArrows(e,false))return;
    if(live.field.readOnly&&!live.box&&e.key==='F2'){e.preventDefault();return}
    if(!live.editing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){
      e.preventDefault();
      selectWholeTable(live.el,live.n,live.canvas);
      return;
    }
    if(!live.editing&&(e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault();finish();
      if(e.shiftKey||e.key.toLowerCase()==='y')redo();else undo();
      return;
    }
    if(e.shiftKey&&!live.editing&&e.key.startsWith('Arrow')){
      e.preventDefault();
      const {rows,cols}=visibleGrid(live.canvas,live.n.sheet),[i,j]=live.end||[live.a,live.b];
      extendTo(rows[rows.indexOf(i)+Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')],cols[cols.indexOf(j)+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')]);return;
    }
    if(live.multi&&(e.ctrlKey||e.metaKey)&&['c','v','d','r'].includes(e.key.toLowerCase())){
      e.preventDefault();notice(live.n,'Para copiar ou preencher, selecione uma área contínua.');return;
    }
    if(fillShortcut(e,false)||lockReference(e))return;
    if(e.key==='F2'){e.preventDefault();beginEdit();return}
    if(e.key==='Enter'&&e.altKey){
      e.preventDefault();
      if(!live.editing)beginEdit();
      e.target.setRangeText('\n',e.target.selectionStart,e.target.selectionEnd,'end');
      update(e);return;
    }
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&live.box){
      e.preventDefault();fillBlock();return;
    }
    if(!live.editing&&e.target===live.field&&
      ((e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)||['Delete','Backspace'].includes(e.key)))live.field.select();
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&['C','V'].includes(e.key.toUpperCase())){
      e.preventDefault();
      if(e.key.toUpperCase()==='C')copyStyle();else putStyle();
      return;
    }
    if((e.ctrlKey||e.metaKey)&&['b','i','u'].includes(e.key.toLowerCase())){
      e.preventDefault();
      const key={b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()];
      format({[key]:!current()[key]});return;
    }
    const step=e.shiftKey?-1:1;
    if(!live.editing&&['Delete','Backspace'].includes(e.key)){
      e.preventDefault();deleteSelection();return;
    }
    if(e.key==='Escape'){
      e.preventDefault();
      if(live.changed){
        live.cancelHistory?.();
        live.v.text=live.original;
        if(live.originalType)live.v.literalType=live.originalType;else delete live.v.literalType;
        if(live.wasFormula)live.v.calc=true;else delete live.v.calc;
        redraw(live.canvas,live.n);scheduleDraft();
      }
      finish();return;
    }
    if(e.key==='Enter'||e.key==='Tab'){
      e.preventDefault();
      moveCell(e.key==='Enter'?step:0,e.key==='Tab'?step:0);
      return;
    }
    if(e.target===formula||e.shiftKey||e.ctrlKey||e.metaKey)return;
    const moves={ArrowDown:[1,0],ArrowUp:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
    if(!Object.hasOwn(moves,e.key))return;
    if(live.editing&&live.explicit)return;
    e.preventDefault();moveCell(...moves[e.key]);
  }
  function pasteGrid(e){
    e.stopPropagation();
    if(!live)return;
    if(live.multi){e.preventDefault();return}
    const {n,a,b,box}=live;
    const clip=readGrid(e,!!box);
    if(!clip)return;
    if(!box&&live.editing&&clip.rows.length===1&&clip.rows[0].length===1)return;
    e.preventDefault();
    const t=structuredClone(n.sheet);
    const error=insertValues(t,box||[a,b,a,b],clip,live.canvas.layout);
    if(error){formula.setCustomValidity(error);formula.reportValidity();formula.setCustomValidity('');return}
    saveUndo();finish();
    if(t.w.length!==n.sheet.w.length)n.w*=sum(t.w)/sum(n.sheet.w);
    if(t.h.length!==n.sheet.h.length)n.h*=sum(t.h)/sum(n.sheet.h);
    n.sheet=t;renderNode(n.id);syncFrames();renderWires();scheduleDraft();
    resumeView(n,a,b);
  }
  function advanced(){
    const {n,a,b,box,axis}=live;
    const pick=live.indices;
    const gaps=box&&pick&&(live.multi||pick.rows.length!==box[2]-box[0]+1||pick.cols.length!==box[3]-box[1]+1);
    finish();open(n,a,b);
    if(gaps){msg.textContent='Seleção descontínua · somente '+ref(a,b)+' está ativa na grade original.';return}
    if(box){[r,c,endR,endC]=box;highlight(axis)}
  }
  formula.onfocus=()=>{if(live){live.editing=true;showReferences(false)}};
  formula.oninput=update;
  formula.onkeydown=keys;
  formula.onpaste=pasteGrid;
  bar.querySelector('[data-more]').onclick=advanced;
  document.querySelector('#cell-data').onclick=()=>{
    if(!live)return;
    const {n,a,b,box}=live;
    const selection=box||[a,b,a,b];
    const {indices,sortKey}=live;
    const columnFilter=singleColumnAxis();
    finish();configure(n,selection,null,null,indices,columnFilter?'column':null,sortKey??b);
  };
  document.querySelector('#grid-data').onclick=()=>{if(!projected.hidden)draw();configure(null,range())};
  const wrapButton=document.querySelector('[data-wrap]');
  function wrapTarget(){
    if(!current())return null;
    const n=live?.n||nodes[[...selectedNodeIds][0]];
    const cells=live?(live.box?selectedRows().flat():[live.v]):n.sheet.rows.flat();
    const count=cells.filter(v=>v.wrap).length;
    return {n,cells,state:count===cells.length?'true':count?'mixed':'false'};
  }
  const numberButton=document.querySelector('#number-button'),numberMenu=document.querySelector('#number-menu');
  const numericFormats=['number','BRL','USD','EUR','percent'];
  function syncNumbers(cells){
    numberButton.hidden=!cells;
    if(!cells){numberMenu.hidePopover();return}
    const first=cells[0],fmt=first.numberFormat||'auto';
    const same=cells.every(v=>(v.numberFormat||'auto')===fmt);
    for(const item of numberMenu.querySelectorAll('[data-fmt]'))
      item.setAttribute('aria-pressed',String(same&&fmt===item.dataset.fmt));
    const digits=first.decimals??2;
    const grouped=first.grouping!==false&&numericFormats.includes(fmt);
    numberMenu.querySelector('[data-group]').setAttribute('aria-pressed',String(grouped));
    numberMenu.querySelector('output').textContent=digits+(digits===1?' decimal':' decimais');
    for(const item of numberMenu.querySelectorAll('[data-step]'))
      item.disabled=+item.dataset.step>0?digits>=12:digits<=0;
  }
  numberMenu.addEventListener('toggle',()=>numberButton.setAttribute('aria-expanded',String(numberMenu.matches(':popover-open'))));
  numberMenu.onbeforetoggle=e=>{
    if(e.newState!=='open')return;
    const rect=numberButton.getBoundingClientRect();
    numberMenu.style.left=Math.max(6,Math.min(innerWidth-258,rect.left-105))+'px';
    const above=rect.top>innerHeight-rect.bottom;
    numberMenu.style.top=above?'auto':rect.bottom+6+'px';
    numberMenu.style.bottom=above?innerHeight-rect.top+6+'px':'auto';
    numberMenu.style.maxHeight=Math.max(100,(above?rect.top:innerHeight-rect.bottom)-14)+'px';
  };
  numberButton.onmousedown=numberMenu.onmousedown=e=>e.preventDefault();
  numberMenu.onclick=e=>{
    const button=e.target.closest('button'),target=wrapTarget();
    if(!button||!target)return;
    const {cells,n}=target,{fmt,step}=button.dataset;
    const first=cells[0],group=first.grouping===false||!numericFormats.includes(first.numberFormat);
    saveUndo();
    for(const v of cells){
      if(fmt){
        v.numberFormat=fmt;
        if(!numericFormats.includes(fmt)){delete v.decimals;delete v.grouping}
      }else{
        if(!numericFormats.includes(v.numberFormat))v.numberFormat='number';
        if(step)v.decimals=Math.min(12,Math.max(0,(v.decimals??2)+Number(step)));
        else v.grouping=group;
      }
    }
    const canvas=document.getElementById(n.id).querySelector('.sheet-preview');
    redraw(canvas,n);
    if(live){
      live.field.value=calculate(n.sheet.rows)[live.a][live.b];
      live.editing=live.explicit=false;
      live.field.classList.add('cell-selected');
      live.changed=false;live.original=live.v.text;live.wasFormula=live.v.calc;live.originalType=live.v.literalType;
      closeFx();showReferences(false);
    }
    sync();scheduleDraft();
    if(fmt)numberMenu.hidePopover();
  };
  const mergeButton=document.querySelector('#merge-cells');
  function mergeTarget(n){
    const t=n.sheet;
    const box=live?live.box||[live.a,live.b,live.a,live.b]:[0,0,t.h.length-1,t.w.length-1];
    const split=t.spans.some(span=>overlaps(span,box));
    return {box,split,disabled:!split&&box[0]===box[2]&&box[1]===box[3]};
  }
  mergeButton.onmousedown=e=>e.preventDefault();
  mergeButton.onclick=()=>{
    const target=wrapTarget();
    if(!target)return;
    const {n}=target,{box,split,disabled}=mergeTarget(n);
    if(hasView(n.sheet))return notice(n,"Limpe a visão antes de mesclar.");
    if(disabled)return;
    const editing=!!live;
    releaseCell();
    saveUndo();
    if(split)n.sheet.spans=n.sheet.spans.filter(span=>!overlaps(span,box));
    else n.sheet.spans.push(box.slice());
    const el=document.getElementById(n.id),canvas=el.querySelector('.sheet-preview');
    redraw(canvas,n);
    if(editing){
      edit(el,n,canvas,box[0],box[1]);
      if(split)selectRange(box[2],box[3]);
    }
    syncWrap();scheduleDraft();
  };
  // Quick commands share the editor's projection, renderer and undo path.
  const quick=document.createElement('div'),gallery=document.createElement('div');
  quick.id='sheet-quick';quick.hidden=true;
  quick.setAttribute('role','group');quick.setAttribute('aria-label','Atalhos da tabela');
  document.querySelector('#context-bar').prepend(quick);
  gallery.id='quick-gallery';gallery.popover='manual';
  quick.append(gallery);
  const quickIcons={
    chart:'M3 3v18h19M7 17V9h2v8zm5 0V4h2v13zm5 0v-5h2v5z',
    asc:'M5 19V4m-4 4 4-4 4 4M12 5h3m-3 5h6m-6 5h9',
    desc:'M5 4v15m-4-4 4 4 4-4M12 5h9m-9 5h6m-6 5h3',
    view:'M2 4h20l-8 9v6l-4 2v-8Z',
    rule:'M3 4h18v16H3zM3 10h18M9 4v16m6-16v16M3 15h18',
    organize:'M3 4h18v16H3zM3 9h18M9 9v11m3-8h6m-6 4h6',
    link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'
  };
  let quickOwner,previewLayer;
  function clearQuickPreview(){
    previewLayer?.remove();previewLayer=null;
    quickOwner?.el.classList.remove('quick-previewing');
    quickOwner=null;
  }
  function closeQuick(){
    clearQuickPreview();
    gallery.hidePopover();
    quick.querySelectorAll('[aria-expanded]').forEach(btn=>btn.setAttribute('aria-expanded','false'));
  }
  function quickDraft(action){
    const {n,a,b,box}=live,t=structuredClone(n.sheet);
    const [y,x,k,l]=box||[a,b,a,b];
    const view=t.view??={filters:[]};
    if(action==='asc'||action==='desc'){
      const order={col:live.sortKey??b,dir:action};
      if(singleColumnAxis()){
        if(!hasView(t))delete t.view;
        return sortColumns(t,[order]);
      }
      storeOrders(t);
      view.order=order;
    }
    else if(action==='original')delete view.order;
    else if(action==='clear'){view.filters=[];delete view.combine}
    else if(action==='clearOrder'){delete view.order;storeOrders(t)}
    else if(action==='clearColumn'){
      view.filters=view.filters.filter(f=>f.col!==b);
      storeOrders(t,columnOrders(t).filter(o=>o.col!==b));
    }
    else if(action==='freeze')t.freeze=!t.freeze;
    else if(action==='reveal'){delete view.rows;delete view.cols}
    else if(action==='row'||action==='col'){
      const row=action==='row',key=row?'rows':'cols';
      const hidden=new Set(view[key]);
      if(box&&live.indices)for(const i of row?live.indices.rows:live.indices.cols)hidden.add(i);
      else for(let i=row?y:x;i<=(row?k:l);i++)hidden.add(i);
      view[key]=[...hidden];
    }else if(typeof action==='object'){
      view.filters=view.filters.filter(f=>f.col!==b);
      if(action.op)view.filters.push({...action,col:b});
    }else{
      const id=crypto.randomUUID();
      for(let i=y;i<=k;i++)for(let j=x;j<=l;j++){
        if(box&&!inSelection(box,i,j))continue;
        const v=t.rows[i][j],rules=stackOf(v);
        if(action==='resetRules')rules.length=0;
        else if(action==='remove')rules.shift();
        else{
          const color=action==='duplicate'?'#924546':action==='empty'?'#855c25':'#279672';
          setStack(v,[{id,op:action,color,value:''},...rules.filter(r=>r.op!==action||r.custom||r.disabled||r.color!==color)]);continue;
        }
        setStack(v,rules);
      }
    }
    if(!hasView(t))delete t.view;
    return t;
  }
  function previewQuick(action,label){
    clearQuickPreview();
    if(!live)return;
    const {canvas,el}=live,t=quickDraft(action);
    const layer=document.createElement('canvas');
    layer.className='quick-layer';layer.width=canvas.width;layer.height=canvas.height;
    paint(layer.getContext('2d'),t,0,0,layer.width,layer.height,layer.width/canvas.clientWidth);
    quickOwner=live;previewLayer=layer;
    el.append(layer);el.classList.add('quick-previewing');
    layer.dataset.caption=label;
  }
  function runQuick(action){
    if(!live)return;
    const {n,a,b,box,axis,end,multi,sortKey}=live;
    const restoreColumn=singleColumnAxis();
    const next=quickDraft(action);
    closeQuick();applyGrid(n,next);
    const el=document.getElementById(n.id),canvas=el.querySelector('.sheet-preview');
    if(restoreColumn&&selectVisibleColumn(el,n,canvas,b))return;
    if(canvas.layout)resumeView(n,a,b);
    else edit(el,n,canvas,a,b);
    if(live&&multi)return;
    if(live&&box&&live.a===a&&live.b===b){
      live.sortKey=sortKey;
      const [y,x,k,l]=box;
      selectRange(end?.[0]??(a===y?k:y),end?.[1]??(b===x?l:x),axis);
    }
  }
  function showQuick(trigger,kind){
    const wasOpen=trigger.getAttribute('aria-expanded')==='true';
    closeQuick();
    if((wasOpen&&gallery.dataset.kind===kind)||!live)return;
    const {n,a,b,box}=live,t=n.sheet;
    const [y,x,k,l]=box||[a,b,a,b];
    const rangeName=ref(y,x)+(box?'–'+ref(k,l):'');
    gallery.replaceChildren();gallery.dataset.kind=kind;
    const heading=document.createElement('strong'),items=document.createElement('div');
    const previousFilter=t.view?.filters.find(f=>f.col===b);
    let quickSolo=previousFilter?!!previousFilter.solo:singleColumnAxis();
    heading.textContent=trigger.title+' · '+(kind==='view'?letter(b):rangeName);
    items.className='quick-options';gallery.append(heading,items);
    function option(action,title,sample='',disabled=false){
      const button=document.createElement('button');
      button.type='button';button.disabled=disabled;
      button.dataset.action=typeof action==='string'?action:'value';
      if(sample){
        const icon=document.createElement('span');icon.className='quick-sample';
        icon.setAttribute('aria-hidden','true');icon.textContent=sample;button.append(icon);
      }
      button.append(title);
      if(action==='sets'||action==='scales'){
        button.onclick=()=>showQuick(trigger,action);
        items.append(button);return;
      }
      const scoped=()=>kind==='view'&&action.op?{...action,solo:quickSolo}:action;
      button.onmouseenter=button.onfocus=()=>{if(!disabled)previewQuick(scoped(),title)};
      button.onmouseleave=button.onblur=clearQuickPreview;
      button.onclick=()=>runQuick(scoped());items.append(button);
    }
    function more(title,tab=kind,style){
      const btn=document.createElement('button');
      btn.type='button';btn.className='quick-more';btn.textContent=title+'  ›';
      btn.onclick=()=>{
        const {indices}=live;
        const scope=kind==='view'?(quickSolo?'column':'table'):singleColumnAxis()?'column':null;
        closeQuick();finish();configure(n,[y,x,k,l],tab,style,indices,scope);
      };
      gallery.append(btn);
      return btn;
    }
    if(kind==='scales'||kind==='sets'){
      const scales=kind==='scales';
      const back=document.createElement('button');
      back.type='button';back.textContent='‹  '+(scales?'Escalas de cores':'Conjuntos de ícones')+' · '+rangeName;
      back.onclick=()=>showQuick(trigger,'rule');
      heading.replaceWith(back);
      let group;
      for(const [key,preset] of scales?CellPresets.scales:CellPresets.icons){
        if(preset.group!==group){
          group=preset.group;
          const section=document.createElement('strong');section.textContent=group;items.append(section);
        }
        option(key,'');
        const btn=items.lastElementChild;
        btn.title=preset.name;btn.setAttribute('aria-label',preset.name);
        btn.append(CellPresets.sample(key));
      }
      more('Mais regras','rule');
    }else if(kind==='rule'){
      option('heat','Temperatura',' ');
      option('scales','Escalas de cores ›',' ');
      option('bars','Barras de dados',' ');
      option('sets','Conjuntos de ícones ›','');
      items.lastElementChild.prepend(CellPresets.sample('arrows3'));
      option('duplicate','Duplicados','12  12');
      option('empty','Vazios','□');
      more('Condições, fórmulas e prioridades');
      if(t.rows.slice(y,k+1).some(row=>row.slice(x,l+1).some(v=>v.rule))){
        option('remove','Remover primeira regra');
        option('resetRules','Limpar regras da seleção');
      }
    }else if(kind==='view'){
      const group=document.createElement('div');
      group.className='quick-filter-scope';
      group.setAttribute('role','group');group.setAttribute('aria-label','Aplicar filtro em');
      for(const [value,text] of [[true,'Só '+letter(b)],[false,'Linhas inteiras']]){
        const choice=document.createElement('button');
        choice.type='button';choice.textContent=text;
        choice.setAttribute('aria-pressed',String(quickSolo===value));
        choice.onclick=()=>{
          quickSolo=value;
          for(const button of group.children)button.setAttribute('aria-pressed',String(button===choice));
        };
        group.append(choice);
      }
      items.before(group);
      if(columnOrders(t).some(o=>o.col===b)||t.view?.filters.some(f=>f.col===b))
        option('clearColumn','Limpar só '+letter(b));
      option({},'Todos os valores');
      const values=calculate(t.rows),seen=new Set();
      for(const row of values.slice(t.header?1:0)){
        const value=row[b];
        if(seen.has(value))continue;
        seen.add(value);option(value?{op:'display',value}:{op:'empty',value:''},value||'(Vazias)');
      }
      if(t.view?.filters.length)option('clear','Limpar Filtros');
      if(t.view?.order||columnOrders(t).length)option('clearOrder','Limpar ordenação');
      more('Filtro por condição');
    }else if(kind==='organize'){
      const view=t.view||{};
      option('row','Ocultar linhas','↕',new Set([...(view.rows||[]),...t.h.map((_,i)=>i).slice(y,k+1)]).size>=t.h.length);
      option('col','Ocultar colunas','↔',new Set([...(view.cols||[]),...t.w.map((_,i)=>i).slice(x,l+1)]).size>=t.w.length);
      if(view.rows?.length||view.cols?.length)option('reveal','Reexibir tudo','◉');
      option('freeze',t.freeze?'Desafixar cabeçalho':'Fixar cabeçalho no editor','▔',!t.header);
      more('Revisar e remover duplicatas');
    }else{
      const value=calculate(t.rows)[y][x]||'—';
      const raw=calculate(t.rows,null,true)[y][x];
      const ratio=typeof raw==='number'?Math.max(0,Math.min(1,raw/100)):0;
      for(const [style,title] of [['value','Valor'],['meter','Progresso'],['signal','Semáforo']]){
        const btn=more(title,'link',style),sample=document.createElement('span');
        sample.className='link-sample';
        sample.textContent=(style==='signal'?'● ':'')+value;
        if(style==='signal')sample.style.color=ratio>=1?'#6be0a8':ratio>=.5?'#ffcb64':'#ff817d';
        if(style==='meter')sample.style.background='linear-gradient(90deg,#24684e '+ratio*100+'%,#30333e 0)';
        btn.prepend(sample);
      }
      const note=document.createElement('small');
      note.textContent='Prévia com meta 100 · clique para ajustar';
      gallery.append(note);
    }
    trigger.setAttribute('aria-expanded','true');
    gallery.showPopover();
    const rect=trigger.getBoundingClientRect();
    const top=rect.bottom+9,grid=live.canvas.getBoundingClientRect();
    gallery.style.maxHeight=Math.max(90,innerHeight-top-6)+'px';
    const width=gallery.offsetWidth;
    let left=Math.max(5,Math.min(innerWidth-width-5,rect.left));
    if(top+gallery.offsetHeight>grid.top&&left<grid.right&&left+width>grid.left){
      const sides=[grid.left-width-12,grid.right+12].filter(x=>x>=5&&x+width<=innerWidth-5);
      if(sides.length)left=sides.sort((a,b)=>Math.abs(a-left)-Math.abs(b-left))[0];
    }
    gallery.style.left=left+'px';gallery.style.top=top+'px';
  }
  for(const [key,title] of Object.entries({asc:'Ordenar crescente',desc:'Ordenar decrescente',view:'Filtrar coluna',rule:'Destaques',organize:'Organizar',link:'Vincular célula',chart:'Criar gráfico'})){
    const btn=document.createElement('button');btn.type='button';
    btn.title=title;btn.setAttribute('aria-label',title);btn.dataset.quick=key;
    btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+quickIcons[key]+'"/></svg>';
    if(key==='chart'){
      btn.onclick=()=>{
        if(!live)return;
        const {n,box}=live;
        const range=box&&(box[0]!==box[2]||box[1]!==box[3])?box:null;
        finish();TreeCharts.open(n,range);
      };
    }else if(key==='asc'||key==='desc'){
      btn.onmouseenter=btn.onfocus=()=>{if(!btn.disabled&&!gallery.matches(':popover-open'))previewQuick(key,btn.title)};
      btn.onmouseleave=btn.onblur=clearQuickPreview;
      btn.onclick=()=>runQuick(key);
    }else{
      btn.setAttribute('aria-expanded','false');
      btn.onclick=()=>showQuick(btn,key);
    }
    quick.append(btn);
  }
  quick.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation()});
  quick.addEventListener('click',e=>e.stopPropagation());
  document.addEventListener('pointerdown',e=>{if(!quick.contains(e.target))closeQuick()},true);
  document.addEventListener('keydown',e=>{
    if(!gallery.matches(':popover-open')&&!quickOwner)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeQuick();live?.field.focus({preventScroll:true})}
    else if(!quick.contains(e.target)&&e.key!=='Tab')closeQuick();
  },true);
  window.addEventListener('resize',closeQuick);
  // Keep the original controls and their listeners when space is limited.
  const tools=quick.parentElement,formatGroups=[...tools.querySelectorAll(':scope > .tb-format,:scope > #node-alignment,:scope > .tb-node')];
  const formatPanel=document.createElement('div'),formatToggle=document.createElement('button');
  formatPanel.id='sheet-format-panel';
  formatToggle.id='sheet-format-toggle';formatToggle.type='button';
  formatToggle.className='tb-group';formatToggle.textContent='Aa';
  formatToggle.title='Formatação da tabela';
  formatToggle.setAttribute('aria-label',formatToggle.title);
  formatToggle.setAttribute('aria-controls',formatPanel.id);
  function showFormats(open){
    formatPanel.hidden=!open;
    formatToggle.setAttribute('aria-expanded',String(open));
    if(open){
      const row=tools.parentElement.getBoundingClientRect();
      formatPanel.style.left=Math.max(0,Math.min(tools.getBoundingClientRect().left-row.left,row.width-formatPanel.offsetWidth))+'px';
    }
  }
  formatToggle.onmousedown=e=>e.preventDefault();
  formatToggle.onclick=()=>showFormats(formatPanel.hidden);
  document.addEventListener('pointerdown',e=>{
    if(!formatPanel.hidden&&!formatPanel.contains(e.target)&&e.target!==formatToggle&&
       !e.target.closest('#number-menu,#type-menu,#cp-popup,.alignment-options,#size-options'))showFormats(false);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!formatPanel.hidden&&!document.querySelector(':popover-open')){
      e.preventDefault();e.stopImmediatePropagation();showFormats(false);live?.field.focus({preventScroll:true});
    }
  },true);
  const narrow=matchMedia('(max-width:1199px)');
  function fitToolbar(){
    const compact=!!live&&narrow.matches;
    if(compact!==formatPanel.isConnected){
      showFormats(false);
      if(compact){
        formatGroups[0].before(formatToggle,formatPanel);
        formatPanel.append(...formatGroups);
      }else{
        formatPanel.before(...formatGroups);
        formatPanel.remove();formatToggle.remove();
      }
    }
  }
  showFormats(false);
  window.addEventListener('resize',()=>{showFormats(false);fitToolbar()});
  function syncQuick(){
    fitToolbar();
    quick.hidden=!live;
    if(!live)return;
    const {n,b}=live,t=n.sheet;
    for(const btn of quick.querySelectorAll('[data-quick]')){
      const key=btn.dataset.quick;
      if(key==='asc'||key==='desc'){
        const scope=singleColumnAxis()?'só coluna '+letter(b)+' · move células e ajusta fórmulas · Ctrl+Z desfaz':'tabela por '+letter(live.sortKey??b);
        btn.title=(key==='asc'?'Crescente · ':'Decrescente · ')+scope;
        btn.setAttribute('aria-label',btn.title);
      }
      btn.disabled=!!live.multi&&key!=='rule'||!!t.spans.length&&!['link','rule','chart'].includes(key);
      btn.classList.toggle('on',key==='view'?!!t.view?.filters.some(f=>f.col===b):key==='rule'?!!live.v.rule:
        key==='organize'?!!(t.freeze||t.view?.rows?.length||t.view?.cols?.length):!t.view?.order?.rank&&key===t.view?.order?.dir&&b===t.view.order.col);
    }
  }
  function syncWrap(){
    syncQuick();
    const target=wrapTarget();
    syncNumbers(target?.cells);
    mergeButton.hidden=!target;
    if(target){
      const {split,disabled}=mergeTarget(target.n);
      mergeButton.disabled=disabled||!!live?.multi;
      mergeButton.dataset.tip=split?'Separar células':'Mesclar células';
      mergeButton.setAttribute('aria-label',mergeButton.dataset.tip);
      mergeButton.classList.toggle('active',split);
    }
    wrapButton.hidden=!target;
    wrapButton.setAttribute('aria-pressed',target?.state||'false');
  }
  wrapButton.onmousedown=e=>e.preventDefault();
  wrapButton.onclick=()=>{
    const target=wrapTarget();
    if(!target)return;
    const {n,state}=target,enabled=state!=='true';
    const selection=live;
    const {a,b,box,axis}=selection||{};
    const next=structuredClone(n.sheet);
    const [y,x,d,f]=selection?(box||[a,b,a,b]):[0,0,next.h.length-1,next.w.length-1];
    for(let i=y;i<=d;i++)for(let j=x;j<=f;j++)next.rows[i][j].wrap=enabled;
    if(enabled){
      const heights=fitAxis(next,true,null,n);
      for(let i=y;i<=d;i++)next.h[i]=Math.max(next.h[i],heights[i]);
    }
    applyGrid(n,next);
    if(!selection){syncWrap();return}
    const el=document.getElementById(n.id);
    edit(el,n,el.querySelector('.sheet-preview'),a,b);
    if(box)selectRange(a===y?d:y,b===x?f:x,axis);
  };
  bar.querySelector('[data-done]').onclick=finish;

  // Map pointer positions into sheet units, including rotated or mirrored tables.
  function gridPoint(surface,t,n){
    if(surface===area)return ev=>{
      const rect=area.getBoundingClientRect();
      return [ev.clientY-rect.top+area.scrollTop-29,ev.clientX-rect.left+area.scrollLeft-35];
    };
    const rect=surface.getBoundingClientRect(),angle=(n.angle||0)*Math.PI/180;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const {clientWidth,clientHeight}=surface;
    const scale=rect.width/(Math.abs(cos)*clientWidth+Math.abs(sin)*clientHeight);
    return ev=>{
      const dx=ev.clientX-rect.left-rect.width/2,dy=ev.clientY-rect.top-rect.height/2;
      return [(.5+(dy*cos-dx*sin)/(scale*clientHeight)*(n.flipY?-1:1))*(t.fullHeight||sum(t.h)),
        (.5+(dx*cos+dy*sin)/(scale*clientWidth)*(n.flipX?-1:1))*sum(t.w)];
    };
  }
  function dragSheet(e,move,done){
    e.preventDefault();e.stopPropagation();
    const handle=e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    function end(ev){
      if(ev.type==='keydown'&&ev.key!=='Escape')return;
      if(ev.type==='keydown'){ev.preventDefault();ev.stopPropagation()}
      handle.removeEventListener('pointermove',move);
      for(const name of ['pointerup','lostpointercapture','pointercancel'])handle.removeEventListener(name,end);
      window.removeEventListener('keydown',end,true);
      window.removeEventListener('blur',end);
      if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
      done(ev.type==='pointerup'&&handle.isConnected);
    }
    handle.addEventListener('pointermove',move);
    for(const name of ['pointerup','lostpointercapture','pointercancel'])handle.addEventListener(name,end);
    window.addEventListener('keydown',end,true);
    window.addEventListener('blur',end);
  }
  function applyGrid(n,t,changes=[],layout){
    if(!n){s=t;draw();showSample();return}
    finish();saveUndo();
    shiftLinks(n,t,changes);
    const extent=(axis,visible)=>visible?.length?sum(visible.map(i=>axis[i])):sum(axis);
    n.w*=extent(t.w,layout?.cols)/extent(n.sheet.w,layout?.cols);
    n.h*=sum(t.h)/sum(n.sheet.h);
    n.sheet=t;
    renderNode(n.id);renderWires();syncFrames();scheduleDraft();
  }
  function fitAxis(t,row,index,n,values=calculate(t.rows)){
    const ctx=document.createElement('canvas').getContext('2d');
    const layout=n&&document.getElementById(n.id)?.querySelector('.sheet-preview')?.layout;
    const displayed=layout||t;
    const ratio=n?(row?sum(t.h)/(n.h-2):sum(displayed.w)/(n.w-2)):1;
    const sizes=(row?t.h:t.w).map(()=>0);
    each(t,(v,i,j,k,l)=>{
      if(layout&&(!layout.rows.includes(i)||!layout.cols.includes(j)))return;
      const pos=row?i:j;
      if(index!==null&&pos!==index)return;
      if(row?k!==i+1:l!==j+1)return;
      let required=sizes[pos];
      const p=appearance(t,v,i);
      ctx.font=(p.italic?'italic ':'')+(p.bold?'700 ':'400 ')+p.fontSize+'px '+p.fontFamily;
      ctx.letterSpacing=p.letterSpacing+'px';
      const available=sum(t.w.slice(j,l))*(n?(n.w-2)/sum(displayed.w):1)-18;
      const lines=textLines(ctx,values[i][j],row&&v.wrap?available:null);
      if(row)required=Math.max(required,lines.length*p.fontSize*p.lineHeight+12);
      else for(const line of lines)required=Math.max(required,ctx.measureText(line).width+22);
      sizes[pos]=required;
    });
    return index===null?sizes.map(v=>Math.ceil(v*ratio)):Math.ceil(sizes[index]*ratio);
  }
  function axisSizer(label,row,index,n,projection){
    const grip=document.createElement('i');
    grip.className='axis-sizer '+(row?'size-row':'size-col');
    grip.title='Arraste para redimensionar · Duplo clique para ajustar ao conteúdo';
    label.append(grip);
    const canUse=()=>!n||currentTool==='select'&&nodes[n.id]===n;
    const clamp=value=>Math.max(row?28:48,Math.round(value));
    const key=row?'h':'w';
    grip.title+=' · Shift para ajustar todas as '+(row?'linhas':'colunas');
    const layout=projection;
    function commit(t,sizes){
      if(sizes.every((size,i)=>size===t[key][i]))return;
      const next=structuredClone(t);
      next[key]=sizes;
      const selected=live&&live.n===n?[live.a,live.b]:null;
      applyGrid(n,next,[],layout);
      if(layout&&selected)resumeView(n,...selected);
    }
    grip.ondblclick=e=>{
      e.preventDefault();e.stopPropagation();
      if(!canUse())return;
      const t=n?n.sheet:s;
      if(e.shiftKey){
        const targets=layout&&(row?layout.rows:layout.cols);
        return commit(t,fitAxis(t,row,null,n).map((size,i)=>targets&&!targets.includes(i)?t[key][i]:clamp(size)));
      }
      const sizes=t[key].slice();
      sizes[index]=clamp(fitAxis(t,row,index,n));
      commit(t,sizes);
    };
    grip.onpointerdown=e=>{
      if(e.button!==0||!canUse())return;
      const surface=n?label.closest('.node').querySelector('.sheet-preview'):area;
      const t=n?n.sheet:s,axis=row?t.h:t.w,dim=row?0:1;
      const visible=layout?(row?layout.rows:layout.cols):axis.map((_,i)=>i);
      const count=visible.indexOf(index)+1;
      const total=sizes=>row?sum(sizes):sum(visible.map(i=>sizes[i]));
      const position=n?gridPoint(surface,layout||t,n):ev=>[ev.clientY,ev.clientX];
      const start=position(e)[dim];
      let value=axis[index];
      const host=n?surface.closest('.node'):area;
      const prop=row?'height':'width',all=e.shiftKey;
      const labels=n&&all?[...label.parentElement.children]:null;
      const prefix=sum(visible.slice(0,count).map(i=>axis[i]));
      function resizeVisible(sizes){
        if(all)for(const i of visible)sizes[i]=value;
        else sizes[index]=value;
      }
      function grow(sizes){
        if(labels)labels.forEach((item,i)=>item.style.flexGrow=sizes[visible[i]]);
        else label.style.flexGrow=sizes[index];
      }
      const grid=row?'gridTemplateRows':'gridTemplateColumns';
      const original=host.style[n?prop:grid];
      const preview={...t,[key]:axis.slice()};
      let frame=0,shown=null,cached,moved=false;
      function renderSize(){
        frame=0;
        if(shown===value)return;
        shown=value;
        host.classList.add('axis-dragging');
        resizeVisible(preview[key]);
        if(!n){
          area.style[grid]=(row?'28px ':'34px ')+preview[key].map(v=>v+'px').join(' ');
          return;
        }
        // Keep the saved sheet unchanged until release. Formulas are independent of geometry.
        cached??=sheetValues(t);
        host.style[prop]=n[key]*total(preview[key])/total(axis)+'px';
        grow(preview[key]);
        if(layout&&row)label.parentElement.style.height=100*sum(visible.map(i=>preview.h[i]))/sum(preview.h)+'%';
        redraw(surface,{...n,sheet:preview},cached);
      }
      dragSheet(e,ev=>{
        const delta=position(ev)[dim]-start;
        if(!moved&&Math.abs(delta)<1)return;
        moved=true;
        // The dragged boundary spans all preceding cells when sizes are equal.
        value=clamp(all?(prefix+delta)/count:axis[index]+delta);
        grip.dataset.px=value+' px';
        if(!frame)frame=requestAnimationFrame(renderSize);
      },ok=>{
        cancelAnimationFrame(frame);
        delete grip.dataset.px;
        host.classList.remove('axis-dragging');
        host.style[n?prop:grid]=original;
        if(n){
          grow(axis);
          if(layout&&row)label.parentElement.style.height=100*sum(layout.h)/layout.fullHeight+'%';
          if(cached&&(!ok||value===axis[index]))redraw(surface,n,cached);
        }
        if(ok&&moved){
          const sizes=axis.slice();
          resizeVisible(sizes);
          commit(t,sizes);
        }
      });
    };
  }

  const errorText={'#N/D':'PROCX não encontrou a chave. Confira a busca ou informe uma alternativa.','#DIV/0!':'Divisão por zero · verifique se o divisor está vazio ou vale zero','#CIRC!':'Referência circular · remova a dependência da própria célula','#REF!':'Referência fora da tabela · confira o nome da origem e os limites do intervalo',
    '#VALOR!':'Valor inválido · confira o formato e os argumentos da função','#NOME?':'Função desconhecida · consulte a lista fx','#NÚM!':'Número inválido',
    '#LIMITE!':'Limite de cálculo excedido · divida a fórmula em intervalos menores','#ERRO!':'Confira a sintaxe da fórmula · use ; entre argumentos e feche aspas e parênteses'};
  function markError(field,code){
    field.classList.toggle('formula-error',!!code);
    field.title=errorText[code]||'';
    field.setAttribute('aria-invalid',String(!!code));
  }
  function notice(n,text){
    if(!n){msg.textContent=text;return}
    formula.setCustomValidity(text);formula.reportValidity();formula.setCustomValidity('');
  }
  function autoSum(full){
    if(!full&&!live)return;
    if(!full&&live.canvas.masked?.has(live.a*limit+live.b)&&!live.box)return notice(live.n,'Selecione uma célula visível.');
    if(!full&&live.multi)return notice(live.n,'Selecione uma área contínua.');
    const n=full?null:live.n,t=structuredClone(full?s:n.sheet);
    let [a,b,d,f]=full?range():live.box||[live.a,live.b,live.a,live.b];
    const layout=n&&live.canvas.layout;
    let grid=t.rows;
    if(layout){
      const {rows,cols}=layout;
      const pick=live.indices||{rows:[live.a],cols:[live.b]};
      a=rows.indexOf(pick.rows[0]);b=cols.indexOf(pick.cols[0]);
      d=a+pick.rows.length-1;f=b+pick.cols.length-1;
      grid=rows.map(i=>cols.map(j=>t.rows[i][j]));
    }
    let y=d,x=f;
    if(a===d&&b===f&&!grid[a][b].text){
      const values=calculate(t.rows,null,true);
      const numeric=(i,j)=>!(layout&&live.canvas.masked.has(layout.rows[i]*limit+layout.cols[j]))&&typeof values[layout?layout.rows[i]:i]?.[layout?layout.cols[j]:j]==='number';
      if(numeric(a-1,b)){
        d--;while(numeric(a-1,b))a--;
      }else if(numeric(a,b-1)){
        f--;while(numeric(a,b-1))b--;
      }else return notice(n,'Selecione os valores ou uma célula vazia logo abaixo ou à direita deles.');
    }else{
      const horizontal=a===d&&b!==f;
      if(horizontal){if(grid[a][f].text)x++;else f--}
      else {x=b;if(d>a&&b===f&&!grid[d][b].text)d--;else y++}
    }
    let args=ref(a,b)+':'+ref(d,f);
    if(layout){
      const {rows,cols}=layout;
      const terms=[];
      // Coalesce adjacent rows and columns without spanning filtered holes.
      const runs=new Map();
      for(const i of rows.slice(a,d+1).sort((u,v)=>u-v)){
        for(let j=b;j<=f;j++){
          if(live.canvas.masked.has(i*limit+cols[j]))continue;
          const start=cols[j];
          while(j<f&&cols[j+1]===cols[j]+1&&!live.canvas.masked.has(i*limit+cols[j+1]))j++;
          const key=start+'-'+cols[j],last=runs.get(key);
          if(last&&last.end===i-1)last.end=i;
          else{
            const run={first:i,end:i,start,right:cols[j]};
            terms.push(run);runs.set(key,run);
          }
        }
      }
      if(!terms.length)return notice(n,'A seleção não tem células visíveis.');
      if(terms.reduce((k,v)=>k+(v.first===v.end&&v.start===v.right?2:4),2)>512)
        return notice(n,'Muitos intervalos separados. Reduza a seleção ou ajuste o filtro.');
      args=terms.map(({first,end,start,right})=>ref(first,start)+(first===end&&start===right?'':':'+ref(end,right))).join(';');
      if(args.length>4088)return notice(n,'Selecione menos células para a AutoSoma.');
      y=rows[y]??t.h.length;x=cols[x]??t.w.length;
    }
    if(y>=limit||x>=limit)return notice(n,'Sem espaço para o total na tabela.');
    if(layout&&live.canvas.masked.has(y*limit+x))return notice(n,'Destino oculto pelo filtro. Escolha uma célula visível.');
    if(t.rows[y]?.[x]?.text)return notice(n,'A célula '+ref(y,x)+' já tem conteúdo. Escolha um destino vazio.');
    if(t.spans.some(span=>inside(span,y,x)))return notice(n,'Escolha um destino sem mescla.');
    if(y===t.h.length){t.h.push(36);t.rows.push(t.w.map(cell))}
    if(x===t.w.length){t.w.push(120);t.rows.forEach(line=>line.push(cell()))}
    if(t.rows[y][x].numberFormat==='text')return notice(n,'Troque o formato do total para Número antes de somar.');
    GridMath.set(t.rows[y][x],'=SOMA('+args+')');
    if(full){r=endR=y;c=endC=x}
    applyGrid(n,t);
    if(n){
      const el=document.getElementById(n.id);
      edit(el,n,el.querySelector('.sheet-preview'),y,x);
    }else area.querySelector('.anchor').focus();
  }
  function addSum(input,full){
    const btn=document.createElement('button');
    btn.type='button';btn.className='auto-sum';btn.textContent='Σ';
    btn.title='AutoSoma';btn.setAttribute('aria-label',btn.title);
    btn.onmousedown=e=>e.preventDefault();
    btn.onclick=e=>{e.preventDefault();autoSum(full)};
    input.parentElement.prepend(btn);
  }

  function placeBox(el,t,[a,b,d,f],full,corner=false){
    const top=sum(t.h.slice(0,corner?d+1:a)),left=sum(t.w.slice(0,corner?f+1:b));
    const x=v=>full?v+'px':100*v/sum(t.w)+'%';
    const y=v=>full?v+'px':100*v/(t.fullHeight||sum(t.h))+'%';
    el.style.top=y(top+(full?28:0));el.style.left=x(left+(full?34:0));
    if(!corner){
      el.style.width=x(sum(t.w.slice(b,f+1)));el.style.height=y(sum(t.h.slice(a,d+1)));
    }
  }
  const cycles=[
    'domingo segunda-feira terça-feira quarta-feira quinta-feira sexta-feira sábado',
    'domingo segunda terça quarta quinta sexta sábado','dom seg ter qua qui sex sáb',
    'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro',
    'jan fev mar abr mai jun jul ago set out nov dez'
  ].map(names=>names.split(' '));
  const mod=(x,n)=>(x%n+n)%n;
  function sequence(cells){
    if(cells.some(v=>v.calc||!v.text.trim()))return;
    const strings=cells.map(v=>v.text.trim()),first=strings[0];
    function progression(nums,format,period=0){
      const step=nums.length===1?1:nums[1]-nums[0];
      const at=k=>period?mod(nums[0]+step*k,period):nums[0]+step*k;
      if(nums.some((x,k)=>!Number.isFinite(x)||Math.abs(x-at(k))>1e-9))return;
      return k=>format(at(k));
    }
    const lower=strings.map(x=>x.toLowerCase());
    for(const names of cycles){
      const nums=lower.map(x=>names.indexOf(x));
      if(nums.includes(-1))continue;
      const next=progression(nums,i=>{
        const word=names[i];
        return first===first.toUpperCase()?word.toUpperCase():first===lower[0]?word:word[0].toUpperCase()+word.slice(1);
      },names.length);
      if(next)return next;
    }
    const date=/^(?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})$/;
    if(strings.every(x=>date.test(x))){
      const days=calculate([cells],null,true)[0];
      return progression(days,day=>{
        const dt=new Date((day-25569)*86400000);
        return first.includes('/')?dt.toLocaleDateString('pt-BR',{timeZone:'UTC'}):dt.toISOString().slice(0,10);
      });
    }
    if(strings.every(x=>/^[+-]?\d+(?:[.,]\d+)?%?$/.test(x)&&x.endsWith('%')===first.endsWith('%'))){
      if(cells.some(v=>v.numberFormat==='text'))return;
      const nums=strings.map(x=>Number(x.replace(',','.').replace('%','')));
      return progression(nums,x=>String(+x.toPrecision(15)).replace('.',first.includes('.')?'.':',')+(first.endsWith('%')?'%':''));
    }
    const parts=strings.map(x=>/^(.*?\D)(\d+)$/.exec(x));
    if(parts.every(m=>m&&m[1]===parts[0][1])&&/\p{L}/u.test(parts[0][1])){
      const width=parts[0][2].startsWith('0')?parts[0][2].length:1;
      return progression(parts.map(m=>+m[2]),x=>parts[0][1]+String(x).padStart(width,'0'));
    }
  }
  function fillPlan(t,box,vertical,copy){
    const [a,b,d,f]=box,patterns=new Map();
    return (dest,i,j)=>{
      const u=a+mod(i-a,d-a+1),v=b+mod(j-b,f-b+1);
      const lane=vertical?j:i;
      if(!copy&&!patterns.has(lane)){
        const cells=vertical?t.rows.slice(a,d+1).map(line=>line[j]):t.rows[i].slice(b,f+1);
        patterns.set(lane,sequence(cells));
      }
      const next=patterns.get(lane);
      if(next)GridMath.set(dest,next(vertical?i-a:j-b));
      else if(t.positions)replicate(dest,t.rows[u][v],t.positions.rows[i]-t.positions.rows[u],t.positions.cols[j]-t.positions.cols[v]);
      else replicate(dest,t.rows[u][v],i-u,j-v);
      return !!next;
    };
  }
  function commitFill(n,t,box,target,plan){
    if(t.spans.some(span=>overlaps(span,target)))return notice(n,'Separe as células mescladas antes de preencher.');
    const next=structuredClone(t.positions?n.sheet:t);
    for(let i=target[0];i<=target[2];i++)for(let j=target[1];j<=target[3];j++){
      if(t.positions&&live.canvas.masked.has(t.positions.rows[i]*limit+t.positions.cols[j]))continue;
      if(!inside(box,i,j))plan(t.positions?next.rows[t.positions.rows[i]][t.positions.cols[j]]:next.rows[i][j],i,j);
    }
    if(t.positions)target=target.map((k,i)=>(i%2?t.positions.cols:t.positions.rows)[k]);
    if(!n)[r,c,endR,endC]=target;
    applyGrid(n,next);
    if(n){
      const el=document.getElementById(n.id);
      edit(el,n,el.querySelector('.sheet-preview'),target[0],target[1]);
      selectRange(target[2],target[3]);
    }else{
      area.querySelector('.anchor').focus({preventScroll:true});
      [r,c,endR,endC]=target;highlight();
    }
  }
  function fillShortcut(e,full){
    if(e.isComposing||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||!['d','r'].includes(e.key.toLowerCase()))return false;
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return true;
    const n=full?null:live.n,t=full?s:n.sheet;
    const vertical=e.key.toLowerCase()==='d';
    const [a,b,d,f]=full?range():live.box||[live.a,live.b,live.a,live.b];
    if(n&&live.canvas.layout){
      const {rows,cols}=live.canvas.layout;
      const start=rows.indexOf(live.a),left=cols.indexOf(live.b);
      const sourceRow=vertical&&a===d?rows[start-1]:live.indices?.rows[0]??live.a;
      const sourceCol=!vertical&&b===f?cols[left-1]:live.indices?.cols[0]??live.b;
      if(sourceRow===undefined||sourceCol===undefined)return true;
      const next=structuredClone(t);
      for(let i=a;i<=d;i++)for(let j=b;j<=f;j++){
        if(live.box&&!inSelection(live.box,i,j))continue;
        const y=vertical?sourceRow:i,x=vertical?j:sourceCol;
        if(i!==y||j!==x)replicate(next.rows[i][j],t.rows[y][x],i-y,j-x);
      }
      applyGrid(n,next);resumeView(n,a,b);return true;
    }
    const y=vertical&&a===d?a-1:a,x=!vertical&&b===f?b-1:b;
    if(x<0||y<0)return true;
    const source=vertical?[y,b,y,f]:[a,x,d,x];
    commitFill(n,t,source,[y,x,d,f],fillPlan(t,source,vertical,true));
    return true;
  }
  const summary=document.createElement('span');
  summary.className='selection-stats';
  summary.setAttribute('role','status');
  document.body.append(summary);
  function summarize(full,cached){
    const output=full?msg:summary;
    const box=full?range():live?.box;
    if(!box||box[0]===box[2]&&box[1]===box[3]){
      const t=full?s:live.n.sheet,i=full?r:live.a,j=full?c:live.b;
      const v=full?t.rows[i][j]:live.v;
      if(v.calc){
        const errors=cached?.errors||new Map(),value=(cached?.results||calculate(t.rows,errors))[i][j];
        output.textContent=errorText[errors.get(v)]||'Resultado · '+value;
      }else if(v.numberFormat==='text'&&typeof criterion(v.text)==='number')output.textContent='Número armazenado como texto · use o formato Número para calcular';
      else if(!full||output.textContent.startsWith('Resultado')||output.textContent.startsWith('Número armazenado')||Object.values(errorText).includes(output.textContent))output.textContent='';
      return;
    }
    const t=full?s:live.n.sheet;
    const values=cached?.raw||calculate(t.rows,null,true),numbers=[];
    let count=0;
    each(t,(v,i,j)=>{
      if(!inSelection(box,i,j)||!v.text)return;
      count++;
      if(typeof values[i][j]==='number')numbers.push(values[i][j]);
    });
    const fmt=x=>x.toLocaleString('pt-BR',{maximumSignificantDigits:12});
    const total=sum(numbers);
    output.textContent='Qtd. '+count+(numbers.length?' · Soma '+fmt(total)+' · Média '+fmt(total/numbers.length)+
      ' · Mín. '+fmt(Math.min(...numbers))+' · Máx. '+fmt(Math.max(...numbers)):'');
  }
  function fillHandle(full){
    summarize(full);
    const n=full?null:live.n,host=full?area:live.el;
    let t=full?s:n.sheet,box=full?range():live.box||[live.a,live.b,live.a,live.b];
    host.querySelector('.fill-grip')?.remove();
    if(t.spans.some(span=>overlaps(span,box)))return;
    const positions=n&&live.canvas.layout;
    if(positions){
      const {rows,cols,h,w}=positions;
      const selection=live.indices||{rows:[live.a],cols:[live.b]};
      const y=rows.indexOf(selection.rows[0]),x=cols.indexOf(selection.cols[0]);
      if(x<0||y<0)return;
      box=[y,x,y+selection.rows.length-1,x+selection.cols.length-1];
      t={positions,fullHeight:positions.fullHeight,h,w,spans:[],rows:rows.map(i=>cols.map(j=>visibleCell(n.sheet,i,j)))};
    }
    const [a,b,d,f]=box;
    const grip=document.createElement('span');
    grip.className='fill-grip';grip.title='Arraste para continuar · Ctrl para copiar · Duplo clique para preencher abaixo · Esc cancela';
    placeBox(grip,t,box,full,true);
    host.append(grip);
    grip.ondblclick=e=>{
      e.stopPropagation();e.preventDefault();
      if(n&&currentTool!=='select')return;
      let end=d;
      for(const j of [b-1,f+1]){
        let i=d;
        while(t.rows[i+1]?.[j]?.text)i++;
        end=Math.max(end,i);
      }
      if(end===d)return notice(n,'Sem dados adjacentes abaixo da seleção.');
      commitFill(n,t,box,[a,b,end,f],fillPlan(t,box,true,e.ctrlKey||e.metaKey));
    };
    grip.onpointerdown=e=>{
      if(e.button!==0||n&&currentTool!=='select')return;
      const point=gridPoint(full?area:live.canvas,t,n);
      const preview=document.createElement('span'),tip=document.createElement('span');
      preview.className='fill-preview';preview.hidden=true;host.append(preview);
      tip.className='fill-tip';tip.hidden=true;(full?dialog:document.body).append(tip);
      let target=null,plan,mode;
      dragSheet(e,ev=>{
        const [y,x]=point(ev),i=locate(t.h,y),j=locate(t.w,x);
        const dy=Math.max(a-i,i-d,0),dx=Math.max(b-j,j-f,0);
        const vertical=dy>=dx,copy=ev.ctrlKey||ev.metaKey;
        target=dy===0&&dx===0?null:vertical?[Math.min(a,i),b,Math.max(d,i),f]:[a,Math.min(b,j),d,Math.max(f,j)];
        preview.hidden=tip.hidden=!target;
        if(!target)return;
        placeBox(preview,t,target,full);
        const key=vertical+'-'+copy;
        if(mode!==key){plan=fillPlan(t,box,vertical,copy);mode=key}
        const sample={},series=plan(sample,vertical?i:d,vertical?f:j);
        tip.textContent=(series?'Série · ':'Copiar · ')+(sample.text||'Vazio');
        tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-6,ev.clientX+14))+'px';
        tip.style.top=Math.max(4,ev.clientY-38)+'px';
      },ok=>{
        preview.remove();tip.remove();
        if(ok&&target)commitFill(n,t,box,target,plan);
      });
    };
  }
  let dialogAxis;
  function selectVisibleColumn(el,n,canvas,col){
    const {rows,cols}=visibleGrid(canvas,n.sheet);
    if(!rows.length||!cols.includes(col))return false;
    edit(el,n,canvas,rows[0],col);
    if(!live||live.n!==n)return false;
    selectRange(visibleGrid(canvas,n.sheet).rows.at(-1),col,false);
    el.querySelectorAll('.sheet-rows .current').forEach(item=>item.classList.remove('current'));
    return true;
  }
  function singleColumnAxis(){
    return live.axis===false&&live.box?.[1]===live.box?.[3];
  }
  function axisContext(e,label,row,index,n){
    e.preventDefault();e.stopPropagation();
    if(n&&(currentTool!=='select'||nodes[n.id]!==n||n.locked))return;
    const table=n?n.sheet:s;
    const menu=document.createElement('div'),button=document.createElement('button');
    menu.className='sheet-axis-menu';
    menu.popover='auto';
    button.type='button';
    button.innerHTML=PalmUI.icon('trash');
    button.append(row?'Deletar linha '+(index+1):'Deletar coluna '+letter(index));
    const axis=row?table.h:table.w;
    if(axis.length===1){
      button.disabled=true;
      button.title='Mantenha pelo menos uma linha e uma coluna na tabela.';
    }
    menu.append(button);
    (n?document.body:dialog).append(menu);
    menu.ontoggle=event=>{if(event.newState==='closed')menu.remove()};
    menu.onkeydown=event=>event.stopPropagation();
    button.onclick=()=>{
      menu.hidePopover();
      // Use the source index captured by the header, even in a sorted view.
      if(!label.isConnected||(n?nodes[n.id]!==n||n.sheet!==table||n.locked:s!==table))return;
      if(!n)return resize(row,true,index);
      const next=structuredClone(table);
      const error=removeAxes(next,row,index,index);
      if(error){PalmUI.notice(error);return}
      applyGrid(n,next,axisChanges(row,index,index,true));
      resumeView(n,row?index:0,row?0:index);
    };
    menu.showPopover();
    menu.style.left=Math.max(4,Math.min(e.clientX,innerWidth-menu.offsetWidth-6))+'px';
    menu.style.top=Math.max(4,Math.min(e.clientY,innerHeight-menu.offsetHeight-6))+'px';
    button.focus({preventScroll:true});
  }
  function bindAxis(label,row,index,n=null){
    label.oncontextmenu=e=>axisContext(e,label,row,index,n);
    label.title='Clique para selecionar '+(row?'a linha '+(index+1):'a coluna '+letter(index))+' · Arraste para selecionar várias';
    label.style.cursor='pointer';
    label.style.touchAction='none';
    label.ondblclick=e=>e.stopPropagation();
    label.onpointerdown=e=>{
      if(e.button!==0||e.target.closest('button,.axis-sizer,.axis-filter'))return;
      if(n&&(currentTool!=='select'||nodes[n.id]!==n))return;
      if(e.shiftKey)return label.querySelector('.axis-sizer').onpointerdown(e);
      const el=n?label.closest('.node'):area;
      const surface=n?el.querySelector('.sheet-preview'):area;
      const t=n?n.sheet:s,axis=row?t.h:t.w;
      const layout=surface.layout;
      if(layout&&!layout.rows.length)return;
      const point=gridPoint(surface,layout||t,n);
      let last=-1;
      function select(end){
        if(end===last)return;
        last=end;
        if(n&&!row&&index===end&&!t.spans.length)return selectVisibleColumn(el,n,surface,index);
        if(layout){
          const {rows,cols}=layout;
          const indices=row?rows:cols;
          const pick=between(indices,index,end);
          edit(el,n,surface,row?pick[0]:rows[0],row?cols[0]:pick[0]);
          selectRange(row?pick.at(-1):rows.at(-1),row?cols.at(-1):pick.at(-1),row);
          const labels=el.querySelector(row?'.sheet-rows':'.sheet-cols').children;
          indices.forEach((v,k)=>labels[k].classList.toggle('current',pick.includes(v)));
          return;
        }
        const lo=Math.min(index,end),hi=Math.max(index,end);
        const box=expandMerged(t,row?[lo,0,hi,t.w.length-1]:[0,lo,t.h.length-1,hi]);
        if(n){
          edit(el,n,surface,box[0],box[1]);
          selectRange(box[2],box[3],row);
          el.querySelectorAll('.sheet-axis .current').forEach(item=>item.classList.remove('current'));
          const labels=el.querySelector(row?'.sheet-rows':'.sheet-cols').children;
          for(let k=box[row?0:1];k<=box[row?2:3];k++)labels[k].classList.add('current');
        }else{
          area.querySelector('textarea[data-i="'+box[0]+'"][data-j="'+box[1]+'"]').focus({preventScroll:true});
          [r,c,endR,endC]=box;
          highlight(row);
        }
      }
      if(n&&live?.n!==n){clearSelection();selectNode(n.id)}
      select(index);
      dragSheet(e,ev=>{
        const k=locate(layout?(row?layout.h:layout.w):axis,point(ev)[row?0:1]);
        select(layout?(row?layout.rows:layout.cols)[k]:k);
      },ok=>{
        if(!ok&&label.isConnected)select(index);
      });
    };
  }
  function mountAxes(el,n,layout){
    const t=n.sheet;
    for(const row of [false,true]){
      const axis=row?t.h:t.w;
      const strip=document.createElement('div');
      strip.className='sheet-axis '+(row?'sheet-rows':'sheet-cols');
      if(row&&layout)strip.style.height=100*sum(layout.h)/layout.fullHeight+'%';
      strip.onmousedown=e=>{e.stopPropagation();e.preventDefault()};
      strip.ondblclick=e=>e.stopPropagation();
      const indices=layout?(row?layout.rows:layout.cols):axis.map((_,i)=>i);
      indices.forEach(index=>{
        const size=axis[index];
        const name=row?String(index+1):letter(index);
        const label=document.createElement('span');
        label.textContent=name;
        bindAxis(label,row,index,n);
        axisSizer(label,row,index,n,layout);
        label.style.flex=size+' 1 0';
        const add=document.createElement('button');
        add.type='button';add.className='axis-add';
        const title=row?'Adicionar linha abaixo de '+name:'Adicionar coluna à direita de '+name;
        add.setAttribute('aria-label',title);
        add.title=axis.length>=limit?'Limite de 50':title+(row?' · Shift para inserir acima':' · Shift para inserir à esquerda');
        add.disabled=axis.length>=limit;
        add.onclick=e=>{
          e.stopPropagation();
          if(currentTool!=='select'||nodes[n.id]!==n)return;
          const at=index+(e.shiftKey?0:1);
          const next=structuredClone(n.sheet);
          const error=changeAxis(next,row,at,false,index);
          if(error){PalmUI.notice(error);return}
          finish();saveUndo();
          shiftLinks(n,next,[[row,at,false]]);
          if(row)n.h*=sum(next.h)/sum(t.h);
          else n.w*=sum(next.w)/sum(t.w);
          n.sheet=next;
          clearSelection();renderNode(n.id);selectNode(n.id);
          renderWires();syncFrames();scheduleDraft();
          if(layout)resumeView(n,row?at:layout.rows[0],row?layout.cols[0]:at);
        };
        if(!row&&!t.spans.length){
          const filter=document.createElement('i');
          filter.className='axis-filter';filter.dataset.column=index;
          filter.title='Filtrar '+name;filter.setAttribute('role','button');filter.setAttribute('aria-label',filter.title);
          filter.onmousedown=e=>{e.preventDefault();e.stopPropagation()};
          filter.onclick=e=>{
            e.stopPropagation();if(currentTool!=='select')return;
            if(!layout?.rows.length&&layout){configure(n,[0,index,0,index],'view',null,null,'column');return}
            if(live?.n!==n){clearSelection();selectNode(n.id)}
            if(!selectVisibleColumn(el,n,el.querySelector('.sheet-preview'),index))return;
            quick.querySelector('[data-quick=view]').click();
          };
          label.append(filter);
        }
        label.append(add);strip.append(label);
      });
      el.append(strip);
    }
  }
  // Addresses stay in source coordinates. Only hit testing and screen geometry
  // use the visible order, including skipped rows and hidden columns.
  function layoutFor(t,indices){
    const cols=t.w.map((_,j)=>j).filter(j=>!t.view.cols?.includes(j));
    return {rows:indices,cols,fullHeight:sum(t.h),h:indices.map(i=>t.h[i]),w:cols.map(j=>t.w[j])};
  }
  function hit(canvas,t,x,y){
    const layout=canvas.layout||t;
    const offset=y*(layout.fullHeight||sum(layout.h))/canvas.clientHeight;
    if(canvas.layout&&offset>=sum(layout.h))return [undefined,undefined];
    const i=locate(layout.h,offset);
    const j=locate(layout.w,x*sum(layout.w)/canvas.clientWidth);
    return canvas.layout?[layout.rows[i],layout.cols[j]]:[i,j];
  }
  function placeVisible(field,layout,i,j,k=i,l=j){
    const y=layout.rows.indexOf(i),x=layout.cols.indexOf(j);
    const endY=layout.rows.indexOf(k),endX=layout.cols.indexOf(l);
    if(Math.min(x,y,endX,endY)<0)return false;
    const top=Math.min(y,endY),left=Math.min(x,endX);
    Object.assign(field.style,{
      top:100*sum(layout.h.slice(0,top))/layout.fullHeight+'%',
      left:100*sum(layout.w.slice(0,left))/sum(layout.w)+'%',
      height:100*sum(layout.h.slice(top,Math.max(y,endY)+1))/layout.fullHeight+'%',
      width:100*sum(layout.w.slice(left,Math.max(x,endX)+1))/sum(layout.w)+'%'
    });
    return true;
  }
  // Keep display order separate from physical formula coordinates.
  function between(axis,start,end){
    const a=axis.indexOf(start),b=axis.indexOf(end);
    return Math.min(a,b)<0?[]:axis.slice(Math.min(a,b),Math.max(a,b)+1);
  }
  function inSelection(box,i,j){
    if(live?.box===box&&live?.canvas.masked?.has(i*limit+j))return false;
    const view=live?.box===box&&live.indices;
    if(view?.keys)return view.keys.has(i*limit+j);
    return view?view.rows.includes(i)&&view.cols.includes(j):inside(box,i,j);
  }
  function visibleAxes(canvas,n){
    const t=n.sheet,el=canvas.parentElement;
    if(!el)return;
    const view=hasView(t)?t.view:null;
    const order=view?.order&&!view.order.rank?view.order:null;
    const solos=canvas.sortedColumns||[];
    const filters=view?.filters||[];
    const arrow=item=>item.dir==='asc'?'↑':'↓';
    let rebuilt=false;
    if(view){
      const layout=canvas.layout=layoutFor(t,canvas.viewRows);
      const badge=el.querySelector('.view-badge');
      if(badge){
        const count=layout.rows.length-Number(t.header&&layout.rows.includes(0));
        const parts=[];
        const global=filters.filter(f=>!f.solo);
        if(global.length)parts.push('Filtro '+global.map(f=>filterName(f.col)).join(view.combine==='or'?' OU ':', ')+' · '+count+'/'+(t.h.length-Number(t.header)));
        for(const f of filters.filter(f=>f.solo)){
          if(f.col===-1){parts.push('Filtro de células · todas as colunas');continue}
          const hidden=layout.rows.filter(i=>canvas.masked.has(i*limit+f.col)).length;
          parts.push('Só '+letter(f.col)+' · '+(count-hidden)+'/'+count);
        }
        if(order)parts.push('Tabela '+letter(order.col)+arrow(order));
        if(canvas.totalLabel)parts.push(canvas.totalLabel);
        if(!parts.length)parts.push(view.order?.rank?'Posições mantidas':'Dados ocultos');
        const hidden=t.h.length*t.w.length-layout.rows.length*layout.cols.length+canvas.masked.size;
        if(hidden)parts.push(hidden===1?'1 célula oculta':hidden+' células ocultas');
        const caption=parts.join(' · ');
        if(badge.textContent!==caption){
          badge.textContent=caption;
          badge.title=caption+' — Editar filtros e ordenação';
          badge.setAttribute('aria-label',badge.title);
        }
      }
      const signature=JSON.stringify(layout);
      if(canvas.axisSignature!==signature){
        canvas.axisSignature=signature;
        el.querySelectorAll('.sheet-axis').forEach(axis=>axis.remove());
        mountAxes(el,n,layout);
        rebuilt=true;
      }
    }
    const status=JSON.stringify([filters.map(f=>[f.col,f.solo]),order?.col,order?.dir,solos.map(o=>[o.col,o.dir])]);
    if(!rebuilt&&status===canvas.filterStatus)return;
    canvas.filterStatus=status;
    for(const icon of el.querySelectorAll('.axis-filter')){
      const j=+icon.dataset.column,name=letter(j),labels=[];
      if(filters.some(f=>f.col===j||f.col===-1))labels.push((filters.some(f=>(f.col===j||f.col===-1)&&f.solo)?'Filtro só em ':'Filtro ativo em ')+name);
      if(order?.col===j)labels.push('Tabela por '+name+arrow(order));
      const solo=solos.find(o=>o.col===j);
      if(solo)labels.push('Só coluna '+name+arrow(solo));
      icon.classList.toggle('applied',!!labels.length);
      icon.title=labels.join(' · ')||'Filtrar '+name;
      icon.setAttribute('aria-label',icon.title);
    }
  }
  function resumeView(n,i,j){
    const el=document.getElementById(n.id),canvas=el?.querySelector('.sheet-preview');
    if(!canvas?.layout)return;
    const {rows,cols}=canvas.layout;
    if(!rows.length||!cols.length)return;
    const first=rows.find(k=>!n.sheet.header||k!==0);
    if(first===undefined)return;
    edit(el,n,canvas,rows.includes(i)?i:first,cols.includes(j)?j:cols[0]);
  }
  function mount(el,n,cache){
    for(const item of el.querySelectorAll('.node-body,.node-header,.node-green-bar'))item.style.display='none';
    const canvas=document.createElement('canvas');
    canvas.className='sheet-preview';canvas.title=(n.sheet.name?n.sheet.name+' · ':'')+'Clique para digitar · Arraste para selecionar · Duplo clique para editar';
    let down;
    const viewed=hasView(n.sheet);
    bindRange(canvas,canvas,el,n);
    canvas.onmousedown=e=>{
      down=null;
      if(e.button===2){e.stopPropagation();return}
      if(e.button!==0||currentTool!=='select'||e.shiftKey||e.altKey)return;
      e.stopPropagation();e.preventDefault();
      if(live?.n!==n){clearSelection();selectNode(n.id)}
      down=[e.clientX,e.clientY];
    };
    const grip=document.createElement('div');
    grip.className='sheet-grip';
    grip.title='Arraste para mover a tabela';
    grip.setAttribute('aria-label',grip.title);
    const selectAll=selectAllButton(()=>selectWholeTable(el,n,canvas));
    selectAll.title+=' (Ctrl+A)';
    el.append(grip,selectAll);
    if(!viewed)mountAxes(el,n);
    else{
      const badge=document.createElement('button');
      badge.className='view-badge';badge.title='Editar filtros e ordenação';

      badge.onmousedown=e=>e.stopPropagation();
      badge.onclick=e=>{e.stopPropagation();configure(n,[0,0,0,0],null,null,null,'badge')};
      el.append(badge);
    }
    canvas.onclick=e=>{
      if(!down||e.ctrlKey||e.metaKey||currentTool!=='select'||e.shiftKey||e.altKey||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
      const t=n.sheet;
      const [i,j]=hit(canvas,t,e.offsetX,e.offsetY);
      if(i!==undefined&&j!==undefined)edit(el,n,canvas,i,j);
    };

    canvas.ondblclick=e=>{e.stopPropagation();if(live?.n===n)beginEdit()};
    const help=canvas.title;
    canvas.onmouseleave=TreeCharts.unmark;
    canvas.onmousemove=e=>{
      const t=n.sheet;
      const [i,j]=hit(canvas,t,e.offsetX,e.offsetY);
      if(i===undefined||j===undefined)return;
      if(!e.buttons)TreeCharts.fromCell(n.id,i,j);
      canvas.title=errorText[canvas.sheetErrors?.get(t.rows[i][j])]||help;
    };
    el.prepend(canvas);
    redraw(canvas,n,cache?sheetValues(n.sheet,cache):undefined);
    el.sheetObserver?.disconnect();
    el.sheetObserver=new ResizeObserver(()=>{
      if(canvas.clientWidth!==canvas.paintedWidth||canvas.clientHeight!==canvas.paintedHeight)redraw(canvas,n);
    });
    el.sheetObserver.observe(canvas);
    // Formatting can rebuild the node while its cell is still active.
    if(live?.n===n){
      live.canvas=canvas;
      if(canvas.layout)placeVisible(live.field,canvas.layout,live.a,live.b);
      el.append(live.field);
    }
  }
  const proof=dialog.querySelector('details'),sample=proof.querySelector('canvas');
  function showSample(){
    if(!proof.open||!dialog.open)return;
    const w=target&&sum(target.sheet.w)===sum(s.w)?target.w:sum(s.w);
    const h=target&&sum(target.sheet.h)===sum(s.h)?target.h:sum(s.h);
    const scale=Math.min(1,(proof.clientWidth-4)/w,160/h);
    sample.width=Math.ceil(w*scale*2);sample.height=Math.ceil(h*scale*2);
    sample.style.width=w*scale+'px';
    paint(sample.getContext('2d'),s,0,0,w*scale*2,h*scale*2,scale*2);
  }
  proof.ontoggle=showSample;
  dialog.addEventListener('input',showSample);
  let dialogWrite;
  document.addEventListener('mouseup',()=>dialogWrite=null);
  const entry=dialog.querySelector('#sheet-entry textarea');
  const functions=[
    ['SOMA','valor; …','Soma valores ou intervalos'],
    ['MÉDIA','valor; …','Calcula a média aritmética'],
    ['MÁXIMO','valor; …','Retorna o maior número'],
    ['MÍNIMO','valor; …','Retorna o menor número'],
    ['CONT.NÚM','valor; …','Conta valores numéricos'],
    ['CONT.VALORES','valor; …','Conta células preenchidas'],
    ['CONT.SE','intervalo; critério','Conta valores que atendem ao critério'],
    ['SOMASE','intervalo; critério; [soma]','Soma valores que atendem ao critério'],
    ['SE','teste; se_sim; [se_não]','Escolhe um valor conforme a condição'],
    ['SEERRO','expressão; alternativa','Substitui um resultado com erro'],
    ['ARRED','número; casas','Arredonda para o número de casas decimais'],
    ['PROCX','busca; chaves; resultados; [alternativa]','Busca exata em outra coluna ou linha'],
    ['MÉDIASE','intervalo; critério; [valores]','Calcula a média por condição'],
    ['MED','valor; …','Calcula a mediana'],
    ['PRODUTO','valor; …','Multiplica os números'],
    ['ABS','número','Retorna o valor absoluto'],
    ['E','teste; …','Todos os testes verdadeiros'],
    ['OU','teste; …','Algum teste verdadeiro'],
    ['NÃO','teste','Inverte um valor lógico'],
    ['HOJE','','Retorna a data atual']
  ];
  const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase();
  const examples={
    SOMA:'A1:A5',MEDIA:'B1:B5',MAXIMO:'A1:A5',MINIMO:'A1:A5','CONT.NUM':'A1:A5',
    'CONT.VALORES':'A1:A5','CONT.SE':'A1:A5;">0"',SOMASE:'A1:A5;"Pago";B1:B5',
    SE:'A1>=7;"Sim";"Não"',SEERRO:'A1/B1;0',ARRED:'3,145;2',PROCX:'D1;A1:A5;B1:B5;"Ausente"',
    MEDIASE:'A1:A5;">0"',MED:'1;3;9',PRODUTO:'A1;B1',ABS:'-5',E:'A1>0;B1>0',
    OU:'A1>0;B1>0',NAO:'A1=0',HOJE:''
  };
  function argumentAt(source){
    const stack=[];
    for(const [token,name] of source.matchAll(/"(?:[^"]|"")*(?:"|$)|([\p{L}.]*)\s*\(|[;)]/gu)){
      if(token.startsWith('"'))continue;
      if(token===')')stack.pop();
      else if(token===';'){if(stack.length)stack.at(-1).index++}
      else stack.push({name:fold(name),index:0});
    }
    return stack.at(-1);
  }
  function setupFx(input,host){
    const button=document.createElement('button'),list=document.createElement('div');
    const id=input.parentElement.id+'-functions';
    button.type='button';button.className='fx-toggle';button.textContent='fx';
    button.title='Inserir função';button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-controls',id);button.setAttribute('aria-expanded','false');
    input.parentElement.prepend(button);
    list.id=id;list.className='fx-list';list.popover='manual';
    list.setAttribute('role','listbox');list.setAttribute('aria-label','Funções');
    host.append(list);
    let editor,active=0;
    const expand=document.createElement('button'),tip=document.createElement('div');
    expand.type='button';expand.className='fx-expand';expand.textContent='⤢';
    expand.title='Expandir ou recolher fórmula';expand.setAttribute('aria-label',expand.title);
    expand.setAttribute('aria-expanded','false');
    expand.onmousedown=e=>e.preventDefault();
    expand.onclick=e=>{
      e.preventDefault();e.stopPropagation();
      const on=input.parentElement.classList.toggle('fx-wide');
      expand.setAttribute('aria-expanded',String(on));
      input.focus({preventScroll:true});
      requestAnimationFrame(guide);
    };
    input.after(expand);
    tip.className='fx-guide';tip.popover='manual';tip.setAttribute('role','status');host.append(tip);
    function guide(){
      const field=document.activeElement;
      tip.hidePopover();
      if(editor||!owns(field)||plainTextCell()||!field.value.startsWith('='))return;
      const ctx=argumentAt(field.value.slice(0,field.selectionStart));
      const fn=ctx&&functions.find(([name])=>fold(name)===ctx.name);
      if(!fn||!fn[1])return;
      tip.replaceChildren(fn[0]+'(');
      const args=fn[1].split('; ');
      args.forEach((arg,i)=>{
        const part=document.createElement(i===Math.min(ctx.index,args.length-1)?'strong':'span');
        part.textContent=arg;if(i)tip.append('; ');tip.append(part);
      });
      tip.append(')');
      const rect=input.getBoundingClientRect();
      tip.showPopover();
      tip.style.left=Math.max(4,Math.min(rect.left,innerWidth-tip.offsetWidth-5))+'px';
      tip.style.top=(rect.top>tip.offsetHeight+6?rect.top-tip.offsetHeight-5:rect.bottom+5)+'px';
    }
    for(const event of ['input','focusin','focusout','selectionchange','keyup','click'])
      document.addEventListener(event,e=>{
        if(owns(e.target)||tip.matches(':popover-open'))requestAnimationFrame(guide);
      },true);
    dialog.addEventListener('close',()=>tip.hidePopover());
    function close(){
      if(!editor)return;
      list.hidePopover();
      button.setAttribute('aria-expanded','false');
      editor.removeAttribute('aria-activedescendant');
      editor.removeAttribute('aria-controls');
      editor=null;
    }
    function select(index){
      const items=list.children;
      active=(index+items.length)%items.length;
      for(const item of items)item.setAttribute('aria-selected',String(item===items[active]));
      editor.setAttribute('aria-activedescendant',items[active].id);
      items[active].scrollIntoView({block:'nearest'});
    }
    function suggest(field,manual=false){
      close();
      if(plainTextCell())return;
      const value=field.value,from=field.selectionStart,to=field.selectionEnd;
      const before=value.slice(0,from);
      const match=value.startsWith('=')&&before.split('"').length%2===1&&
        before.match(/(?:^=|[+*/^&(;=<>-])\s*([\p{L}_.][\p{L}_.\d]*)$/u);
      if(!manual&&(!match||from!==to))return;
      const prefix=match?fold(match[1]):'';
      const filtered=functions.filter(([name])=>fold(name).startsWith(prefix));
      if(match){
        const tables=named().filter(n=>n!==(host===bar?live?.n:target)&&fold(n.sheet.name).startsWith(prefix));
        for(const n of tables)filtered.push([n.sheet.name,'','Tabela · '+n.sheet.h.length+' × '+n.sheet.w.length,true]);
        if(!filtered.length)filtered.push(...functions.filter(([name,,desc])=>fold(name+' '+desc).includes(prefix)));
      }
      const choices=manual&&!filtered.length?functions:filtered;
      if(!choices.length)return;
      editor=field;
      list.replaceChildren();
      function insert(name,isTable){
        close();
        let start=from,end=to,argument='',leading='';
        if(match){
          start-=match[1].length;
          end+=value.slice(end).match(/^[\p{L}_.\d]*/u)[0].length;
        }else if(!value.startsWith('=')){
          start=0;end=value.length;leading='=';
          argument=/^[+-]?\d+(?:[.,]\d+)?$/.test(value)?value:value?'"'+value.replaceAll('"','""')+'"':'';
        }else if(from!==to){
          start=Math.max(1,from);argument=value.slice(start,end);
        }else if(!/[=+*/^&(;<>-]\s*$/.test(before)){
          start=1;end=value.length;argument=value.slice(1);
        }
        if(isTable){
          field.focus({preventScroll:true});
          field.setRangeText(name+'!',start,end+(value[end]==='!'?1:0),'end');
          field.dispatchEvent(new Event('input',{bubbles:true}));return;
        }
        // A zero-argument function cannot wrap an existing expression.
        if(name==='HOJE'&&argument){
          start=end=value.length;
          leading=value.startsWith('=')?'+':'='+argument+'+';
          if(!value.startsWith('='))start=0;
          argument='';
        }
        const existing=match&&value[end]==='(';
        const open=leading+name+'(';
        const replacement=existing?name:open+(name==='HOJE'?'':argument)+')';
        field.focus({preventScroll:true});
        field.setRangeText(replacement,start,end,'end');
        const pos=start+(existing?name.length+1:name==='HOJE'||argument?replacement.length:open.length);
        field.setSelectionRange(pos,pos);
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      for(const [name,args,description,isTable] of choices){
        const item=document.createElement('div'),label=document.createElement('strong'),help=document.createElement('small');
        item.id=id+'-'+list.childElementCount;item.setAttribute('role','option');
        label.textContent=name;help.textContent=description;
        item.append(label,isTable?'!':'('+args+')',help);
        if(!isTable){
          const sample=document.createElement('code');
          sample.textContent='='+name+'('+examples[fold(name)]+')';
          item.append(sample);
        }
        item.onmousedown=e=>e.preventDefault();
        item.onclick=e=>{e.stopPropagation();insert(name,isTable)};
        list.append(item);
      }
      const rect=input.getBoundingClientRect();
      list.showPopover();
      const above=innerHeight-rect.bottom<200&&rect.top>innerHeight-rect.bottom;
      list.style.maxHeight=Math.min(260,(above?rect.top:innerHeight-rect.bottom)-12)+'px';
      list.style.left=Math.max(4,Math.min(rect.left,innerWidth-list.offsetWidth-6))+'px';
      list.style.top=(above?rect.top-list.offsetHeight-5:rect.bottom+5)+'px';
      list.scrollTop=0;
      button.setAttribute('aria-expanded','true');
      field.setAttribute('aria-controls',id);
      select(0);
    }
    const owns=field=>field instanceof HTMLTextAreaElement&&(field===input||(host===bar?field===live?.field:area.contains(field)&&field.tagName==='TEXTAREA'));
    button.onmousedown=e=>e.preventDefault();
    button.onclick=e=>{
      e.preventDefault();
      if(editor){close();return}
      const current=document.activeElement;
      if(owns(current)&&current!==input&&current.value===input.value)
        input.setSelectionRange(current.selectionStart,current.selectionEnd);
      input.focus({preventScroll:true});suggest(input,true);
    };
    document.addEventListener('input',e=>{
      if(owns(e.target)&&!e.isComposing)suggest(e.target);
    });
    document.addEventListener('keydown',e=>{
      if(e.isComposing||!owns(e.target))return;
      if(e.key===')'&&e.target.value.slice(0,e.target.selectionStart).split('"').length%2===1&&e.target.value.startsWith('=')&&e.target.selectionStart===e.target.selectionEnd&&e.target.value[e.target.selectionStart]===')'){
        const next=e.target.selectionStart+1;
        e.preventDefault();e.stopPropagation();e.target.setSelectionRange(next,next);return;
      }
      if(e.target!==editor)return;
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey){close();return}
      if(!['ArrowUp','ArrowDown','Tab','Enter','Escape'].includes(e.key)){
        if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))close();
        return;
      }
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape')close();
      else if(e.key==='ArrowDown'||e.key==='ArrowUp')select(active+(e.key==='ArrowDown'?1:-1));
      else list.children[active].click();
    },true);
    document.addEventListener('pointerdown',e=>{
      if(!list.contains(e.target)&&e.target!==button)close();
    },true);
    document.addEventListener('focusout',e=>{if(e.target===editor)close()});
    dialog.addEventListener('scroll',close);
    window.addEventListener('resize',close);
    dialog.addEventListener('close',close);
    return close;
  }
  const closeFx=setupFx(formula,bar);
  setupFx(entry,dialog);
  addSum(formula,false);addSum(entry,true);
  const colorFormula=mirror(formula),colorEntry=mirror(entry);
  new ResizeObserver(()=>{if(live)showReferences(false)}).observe(formula);
  new ResizeObserver(()=>{if(dialog.open)showReferences(true)}).observe(entry);
  entry.onfocus=()=>showReferences(true);
  entry.oninput=()=>{
    typeValue(s.rows[r][c],entry.value);
    refreshResults();
  };
  // Keep structural operations in the source grid. Projected fields edit
  // the original cell by address, even when two visible rows are not adjacent.
  const modeSwitch=dialog.querySelector('#grid-mode');
  const projected=document.createElement('section');
  projected.id='grid-projected';
  projected.hidden=true;

  function switchGrid(current){
    current=current&&hasView(s);
    dialog.classList.toggle('projected',current);
    projected.hidden=!current;
    modeSwitch.children[0].setAttribute('aria-pressed',String(!current));
    modeSwitch.children[1].setAttribute('aria-pressed',String(current));
    projected.replaceChildren();
    if(!current){projected.remove();return}
    area.after(projected);
    const values=calculate(s.rows),{indices,visibleCols,masked}=project(s,values);
    const fields=[];
    projected.style.gridTemplateColumns='34px '+visibleCols.map(j=>s.w[j]+'px').join(' ');
    projected.style.gridTemplateRows='28px '+indices.map(i=>s.h[i]+'px').join(' ');
    const label=text=>{
      const el=document.createElement('div');
      el.textContent=text;projected.append(el);
    };
    label('');
    visibleCols.forEach(j=>label(letter(j)));
    for(const i of indices){
      label(i+1);
      for(const j of visibleCols){
        const v=s.rows[i][j],field=document.createElement('textarea');
        projected.append(field);
        field.setAttribute('aria-label',ref(i,j));
        decorate(field,appearance(s,v,i));
        if(masked.has(i*limit+j)){field.disabled=true;field.title='Valor filtrado';continue}
        fields.push({field,i,j});
        field.value=values[i][j];
        field.onfocus=()=>{
          r=endR=i;c=endC=j;field.value=v.text;
          dialog.querySelector('#grid-ref').textContent=ref(i,j);
        };
        field.oninput=()=>{
          typeValue(v,field.value);
          const errors=new Map(),results=calculate(s.rows,errors);
          for(const item of fields){
            const {field:other,i:y,j:x}=item;
            if(other!==field)other.value=results[y][x];
            markError(other,errors.get(s.rows[y][x]));
          }
          msg.textContent=errorText[errors.get(v)]||'Resultado · '+results[i][j]+' · Enter atualiza a visão';
        };
        field.onpaste=e=>{
          if(/[\t\n]/.test(e.clipboardData.getData('text/plain'))){
            e.preventDefault();msg.textContent='Para colar um intervalo, selecione Dados originais.';
          }
        };
        field.onblur=()=>{field.value=calculate(s.rows)[i][j]};
        field.onkeydown=e=>{
          if(e.key!=='Enter'||e.altKey)return;
          e.preventDefault();
          const next=indices[indices.indexOf(i)+1];
          switchGrid(true);
          const find=y=>projected.querySelector('textarea[aria-label="'+ref(y,j)+'"]:enabled');
          ((next!=null&&find(next))||find(i)||projected.querySelector('textarea:enabled')||modeSwitch.children[0]).focus();
        };
      }
    }
    msg.textContent=indices.some(i=>!s.header||i!==0)?'Edite uma célula · Enter atualiza filtros e ordem · Para editar intervalos, use Dados originais':'Nenhuma linha visível. Ajuste os filtros em Dados.';
  }
  modeSwitch.children[0].onclick=()=>draw();
  modeSwitch.children[1].onclick=()=>switchGrid(true);
  function open(n,i=0,j=0){
    pendingAxes=[];target=n;
    nameField.value=n?.sheet.name||"";
    readId++;
    dialog.querySelector('#sheet-title').textContent=n?'Editar tabela':'Nova tabela';
    dialog.querySelector('[data-op=apply]').textContent=n?'Aplicar':'Criar tabela';
    s=n?structuredClone(n.sheet):{rows:Array.from({length:3},()=>Array.from({length:3},cell)),w:[162,162,162],h:[40,36,36],header:true,spans:[]};
    r=endR=i;c=endC=j;
    draw();dialog.showModal();showSample();area.querySelector('.anchor').focus();
  }
  function highlight(axis){
    dialogAxis=axis;
    for(const row of [true,false]){
      const button=dialog.querySelector(row?'[data-op=delrow]':'[data-op=delcol]');
      const count=axis===row?(row?endR-r:endC-c)+1:1;
      button.textContent=count>1?'− '+count:'−';
      button.title=count>1?'Remover '+count+(row?' linhas':' colunas'):row?'Remover linha':'Remover coluna';
      button.setAttribute('aria-label',button.title);
    }
    area.querySelectorAll('div.current').forEach(el=>el.classList.remove('current'));
    if(axis!==undefined){
      const labels=area.querySelectorAll(axis?'.line':'.column');
      const offset=axis?0:1;
      for(let k=(axis?r:c);k<=(axis?endR:endC);k++)labels[k+offset].classList.add('current');
    }
    dialog.querySelector('#grid-data').setAttribute('aria-pressed',String(hasView(s)));
    msg.textContent=hasView(s)?'Visão ativa · você está editando a ordem original.':'Arraste para selecionar · Tab e Enter para navegar';
    fillHandle(true);
    const [a,b,d,e]=range();
    dialog.querySelector('#grid-ref').textContent=ref(a,b)+(a===d&&b===e?'':'–'+ref(d,e));
    dialog.querySelector('#grid-size').textContent=s.h.length+' × '+s.w.length;
    dialog.querySelector('[data-op=header]').setAttribute('aria-pressed',String(!!s.header));
    const v=s.rows[r][c];
    entry.value=v.text;entry.previousElementSibling.textContent=ref(r,c);showReferences(true);
    width.value=s.w[c];height.value=s.h[r];color.value=v.bg;align.value=v.align;
    const box=range();
    for(const el of area.querySelectorAll('textarea')){
      el.classList.toggle('marked',inside(box,+el.dataset.i,+el.dataset.j));
      el.classList.toggle('anchor',+el.dataset.i===r&&+el.dataset.j===c);
    }
  }
  function refreshResults(){
    const cached=sheetValues(s);
    summarize(true,cached);
    showReferences(true);
    const {errors,results:values,raw}=cached;
    const rules=s.rows.some(row=>row.some(v=>v.rule))?ruleContext(s,raw):null;
    for(const field of area.querySelectorAll('textarea')){
      const i=+field.dataset.i,j=+field.dataset.j;
      const cell=s.rows[i][j];
      if(cell.rule)decorate(field,conditional(appearance(s,cell,i),cell,raw[i][j],values[i][j],rules));
      markError(field,errors.get(cell));
      if(field!==document.activeElement)field.value=values[i][j];
    }
  }
  function draw(axis){
    modeSwitch.hidden=!hasView(s);
    switchGrid(false);
    area.classList.toggle("freeze-head",!!s.freeze&&s.header);
    area.replaceChildren();
    area.style.gridTemplateColumns="34px "+s.w.map(v=>v+'px').join(' ');
    area.style.gridTemplateRows="28px "+s.h.map(v=>v+'px').join(' ');
    function heading(i,j,text){
      const el=document.createElement('div');
      el.className=i<0?'column':'line';
      el.style.gridArea=(i+2)+' / '+(j+2);
      el.textContent=text;
      if(i<0&&j<0)el.append(selectAllButton(()=>{
        area.querySelector('textarea').focus({preventScroll:true});
        r=c=0;endR=s.h.length-1;endC=s.w.length-1;
        highlight();
      }));
      if(i>=0||j>=0)bindAxis(el,i>=0,Math.max(i,j));
      if(i>=0||j>=0)axisSizer(el,i>=0,Math.max(i,j),null);
      area.append(el);
    }
    heading(-1,-1,'');
    s.w.forEach((_,j)=>heading(-1,j,letter(j)));
    s.h.forEach((_,i)=>heading(i,-1,i+1));
    each(s,(v,i,j,k,l)=>{
      const el=document.createElement('textarea');
      el.dataset.i=i;el.dataset.j=j;
      el.setAttribute('aria-label','Linha '+(i+1)+' coluna '+(j+1));
      el.style.gridArea=[i+2,j+2,k+2,l+2].join('/');
      decorate(el,appearance(s,v,i));
      el.oninput=()=>{
        if(dialogAxis!==undefined){endR=r;endC=c;highlight()}
        typeValue(v,el.value);
        entry.value=el.value;refreshResults();
      };
      el.onblur=()=>{if(el.isConnected)el.value=calculate(s.rows)[i]?.[j]??""};
      el.onfocus=()=>{if(el.value!==v.text)el.value=v.text;r=endR=i;c=endC=j;highlight()};
      el.onmouseenter=e=>{
        if(dialogWrite&&e.buttons===1){dialogWrite([i,j]);return}
        if(e.buttons===1&&area.contains(document.activeElement)){
          endR=i;endC=j;highlight();
        }
      };
      el.onmousedown=e=>{
        const input=document.activeElement;
        if(input!==el&&(input===entry||area.contains(input))&&e.button===0){
          dialogWrite=referenceWriter(input,[i,j]);
          if(dialogWrite){e.preventDefault();dialogWrite([i,j]);return}
        }
        if(e.shiftKey){e.preventDefault();endR=i;endC=j;highlight()}
        else if(document.activeElement===el)el.onfocus();
      };
      area.append(el);
    });
    highlight(axis);refreshResults();showSample();
  }
  function style(key,value){
    const box=range();
    s.rows.forEach((row,i)=>row.forEach((v,j)=>{if(inside(box,i,j))v[key]=value}));
    draw(dialogAxis);
  }
  color.oninput=()=>style('bg',color.value);
  for(const control of [width,height])control.oninput=()=>{
    if(!control.value||!control.checkValidity())return;
    if(control===width)s.w[c]=+width.value;
    else s.h[r]=+height.value;
    area.style.gridTemplateColumns='34px '+s.w.map(v=>v+'px').join(' ');
    area.style.gridTemplateRows='28px '+s.h.map(v=>v+'px').join(' ');
  };
  align.onchange=()=>style('align',align.value);
  width.onchange=()=>{if(width.value&&width.checkValidity())s.w[c]=+width.value;draw()};
  height.onchange=()=>{if(height.value&&height.checkValidity())s.h[r]=+height.value;draw()};
  function emptyLike(source){
    const copy=structuredClone(source);
    GridMath.set(copy,'');
    return copy;
  }
  // Stage editor operations until Apply so Cancel never touches another table.
  let pendingAxes=[];
  function shiftCells(rows,...args){
    GridMath.shift(rows,...args);
    for(const row of rows)for(const cell of row)for(const rule of stackOf(cell)){
      if(rule.op!=='formula')continue;
      const proxy={text:String(rule.value),calc:true};
      GridMath.shift([[proxy]],...args);rule.value=proxy.text;
    }
  }
  function shiftLinks(node,grid,changes){
    if(node&&changes.length)for(const item of Object.values(nodes)){
      if(item.chart?.source===node.id)TreeCharts.shift(item.chart,changes);
      const link=item.cellLink;
      if(link?.source!==node.id)continue;
      for(const [row,at,remove] of changes){
        const key=row?'row':'col';
        if(remove&&link[key]===at)link[key]=-1;
        else if(link[key]>=at)link[key]+=remove?-1:1;
      }
    }
    const name=node?.sheet.name;
    if(!name||!changes.length)return;
    for(const other of Object.values(nodes)){
      const sheet=other===node?grid:other.sheet;
      if(valid(sheet))for(const args of changes)shiftCells(sheet.rows,...args,name);
    }
  }
  function axisChanges(row,start,end,remove){
    return remove?Array.from({length:end-start+1},(_,i)=>[row,end-i,true]):[[row,start+1,false]];
  }
  function changeAxis(s,row,at,remove,source=at-1){
    const axis=row?s.h:s.w,index=row?0:1;
    if(remove?axis.length===1:axis.length>=limit)return 'Limite de 1 a 50 por dimensão.';
    if(s.spans.some(a=>a[index]<=at&&a[index+2]>=at&&(remove||a[index]<at)))
      return 'Separe as células afetadas primeiro.';
    for(const a of s.spans)if(a[index]>=at){a[index]+=remove?-1:1;a[index+2]+=remove?-1:1}
    if(!row)storeOrders(s,columnOrders(s).filter(o=>!remove||o.col!==at)
      .map(o=>({...o,col:o.col>=at?o.col+(remove?-1:1):o.col})));
    if(s.view&&!validView(s))delete s.view;
    if(s.view){
      if(row&&s.view.order)delete s.view.order.rank;
      const key=row?'rows':'cols';
      s.view[key]=(s.view[key]||[]).filter(i=>!remove||i!==at).map(i=>i>=at?i+(remove?-1:1):i);
      if(s.view[key].length>=axis.length+(remove?-1:1))s.view[key]=[];
    }
    if(!row&&s.view){
      const keep=item=>{
        if(remove&&item.col===at)return false;
        if(item.col>=at)item.col+=remove?-1:1;
        return true;
      };
      if(remove&&s.view.total===at)delete s.view.total;
      else if(s.view.total>=at)s.view.total+=remove?-1:1;
      s.view.filters=s.view.filters.filter(keep);
      if(s.view.order&&!keep(s.view.order))s.view.order=null;
      if(!hasView(s))delete s.view;
    }
    shiftCells(s.rows,row,at,remove);
    axis.splice(at,+remove,...remove?[]:[axis[source]]);
    if(row)s.rows.splice(at,+remove,...remove?[]:[s.rows[source].map(emptyLike)]);
    else for(const line of s.rows)line.splice(at,+remove,...remove?[]:[emptyLike(line[source])]);
  }
  function removeAxes(next,row,start,end){
    if(end-start+1>=(row?next.h:next.w).length)
      return 'Mantenha pelo menos uma linha e uma coluna na tabela.';
    for(let k=end;k>=start;k--){
      const error=changeAxis(next,row,k,true);
      if(error)return error;
    }
  }
  function resize(row,remove,index){
    const batch=index==null&&remove&&dialogAxis===row;
    const start=index??(row?r:c),end=batch?(row?endR:endC):start;
    const next=structuredClone(s);
    const error=remove?removeAxes(next,row,start,end):changeAxis(next,row,start+1,false);
    if(error){msg.textContent=error;return}
    pendingAxes.push(...axisChanges(row,start,end,remove));
    s=next;
    r=endR=Math.min(row?start:r,s.h.length-1);c=endC=Math.min(row?c:start,s.w.length-1);
    draw();
  }
  const picker=document.querySelector('#csv-file'),review=document.querySelector('#csv-review');
  const separator=review.querySelector('#csv-delimiter'),destination=review.querySelector('#csv-mode');
  const sampleGrid=review.querySelector('#csv-sample'),status=review.querySelector('#csv-status');
  const headerCheck=review.querySelector('input'),confirmFile=review.querySelector('#csv-confirm');
  let fileText='',pendingGrid=null,readId=0;
  function detectSeparator(text){
    const counts=new Map([[';',0],[',',0],['\t',0]]);
    let quoted=false;
    for(const ch of text){
      if(ch==='"')quoted=!quoted;
      if(!quoted&&ch==='\n')break;
      if(!quoted&&counts.has(ch))counts.set(ch,counts.get(ch)+1);
    }
    return [...counts].sort((a,b)=>b[1]-a[1])[0][0];
  }
  function parseCSV(text,sep){
    const rows=[];
    let row=[],value='',quoted=false,closed=false;
    for(let i=0;i<=text.length;i++){
      const ch=text[i];
      if(quoted){
        if(ch===undefined)throw Error('Há um campo com aspas abertas. Confira o arquivo.');
        if(ch!=='"')value+=ch;
        else if(text[i+1]==='"'){value+='"';i++}
        else{quoted=false;closed=true}
      }else if(ch===sep||ch==='\n'||ch===undefined){
        if(ch===undefined&&!value&&!row.length&&!closed)break;
        row.push(value);value='';closed=false;
        if(row.length>limit)throw Error('O arquivo excede o limite de 50 colunas.');
        if(ch!==sep){
          rows.push(row);row=[];
          if(rows.length>limit)throw Error('O arquivo excede o limite de 50 linhas.');
        }
      }else if(closed){
        if(!/\s/.test(ch))throw Error('Confira as aspas ou escolha outro separador.');
      }else if(ch==='"'&&!value)quoted=true;
      else value+=ch;
    }
    if(!rows.some(line=>line.some(v=>v.trim())))throw Error('O arquivo está vazio.');
    return rows;
  }
  function previewFile(){
    pendingGrid=null;confirmFile.disabled=true;sampleGrid.replaceChildren();
    const replace=destination.value==='replace';
    review.querySelector('#csv-heading').hidden=!replace;
    const note=review.querySelector('#csv-note');
    note.textContent='';
    try{
      const sep=separator.value==='tab'?'\t':separator.value||detectSeparator(fileText);
      const rows=parseCSV(fileText,sep),w=Math.max(...rows.map(line=>line.length));
      const table=document.createElement('table');
      for(const line of rows){
        const tr=table.insertRow();
        for(let j=0;j<w;j++)tr.insertCell().textContent=line[j]??'';
      }
      sampleGrid.append(table);
      sampleGrid.classList.toggle('heading',replace&&headerCheck.checked);
      const h=rows.length;
      const next=replace?{header:headerCheck.checked,spans:[],w:Array(w).fill(162),h:Array(h).fill(36),
        rows:rows.map(()=>Array.from({length:w},cell))}:structuredClone(s);
      if(replace&&next.header)next.h[0]=40;
      const y=replace?0:r,x=replace?0:c;
      const clip={rows:rows.map(line=>Array.from({length:w},(_,j)=>({text:line[j]??'',calc:false})))};
      const error=insertValues(next,[y,x,y,x],clip);
      if(error)throw Error(error.replace('A colagem','A importação').replace('colar','importar'));
      status.classList.remove('error');
      status.textContent=h+' × '+w+' · '+({';':'Ponto e vírgula',',':'Vírgula','\t':'Tabulação'})[sep];
      note.textContent=(replace?'Substitui toda a tabela':('Sobrescreve '+ref(y,x)+' até '+ref(y+h-1,x+w-1)))+
        ' no editor. Confirme no quadro com “'+dialog.querySelector('[data-op=apply]').textContent+'”.';
      pendingGrid=next;confirmFile.disabled=false;
    }catch(error){status.classList.add('error');status.textContent=error.message}
  }
  async function readCSV(file){
    if(!file)return;
    const id=++readId;
    try{
      if(!/\.(csv|tsv)$/i.test(file.name))throw Error('No Excel, use Salvar como → CSV UTF-8.');
      if(file.size>5*1024*1024)throw Error('Escolha um CSV de até 5 MB.');
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(id!==readId||!dialog.open)return;
      let text;
      if(bytes[0]===255&&bytes[1]===254)text=new TextDecoder('utf-16le').decode(bytes);
      else try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
      catch{text=new TextDecoder('windows-1252').decode(bytes)}
      if(text.includes('\0'))throw Error('Exporte a planilha como CSV UTF-8.');
      fileText=text.replace(/\r\n?/g,'\n');
      const hint=/^sep=([;,\t])\n/i.exec(fileText);
      if(hint)fileText=fileText.slice(hint[0].length);
      separator.value=hint?(hint[1]==='\t'?'tab':hint[1]):file.name.toLowerCase().endsWith('.tsv')?'tab':'';
      destination.options[1].textContent='A partir de '+ref(r,c);
      destination.value=target||s.rows.some(line=>line.some(v=>v.text))?'insert':'replace';
      headerCheck.checked=true;
      review.querySelector('#csv-name').textContent=file.name;
      previewFile();if(!review.open)review.showModal();
    }catch(error){
      if(review.open)review.close();
      msg.textContent=error.message;
    }
  }
  dialog.querySelector('#csv-open').onclick=review.querySelector('#csv-again').onclick=()=>picker.click();
  picker.onchange=()=>{readCSV(picker.files[0]);picker.value=''};
  for(const control of [separator,destination,headerCheck])control.onchange=previewFile;
  review.querySelector('#csv-back').onclick=()=>review.close();
  review.onkeydown=e=>e.stopPropagation();
  review.onclose=()=>{readId++;pendingGrid=null;fileText='';sampleGrid.replaceChildren()};
  confirmFile.onclick=()=>{
    if(!pendingGrid)return;
    const replace=destination.value==='replace';
    s=pendingGrid;
    if(replace){pendingAxes=[];r=c=0}
    endR=r;endC=c;
    review.close();draw();showSample();
    if(replace)area.scrollTo(0,0);
    area.querySelector('.anchor').focus();
  };
  dialog.ondragover=e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();e.stopPropagation();dialog.classList.add('csv-hover');
  };
  dialog.ondragleave=e=>{if(!dialog.contains(e.relatedTarget))dialog.classList.remove('csv-hover')};
  dialog.ondrop=e=>{
    if(!e.dataTransfer.files.length)return;
    e.preventDefault();e.stopPropagation();dialog.classList.remove('csv-hover');
    readCSV(e.dataTransfer.files[0]);
  };
  function csv(){
    const textRows=calculate(s.rows);
    const {indices,masked}=project(s,textRows);
    const data=indices.map(i=>textRows[i].map((v,j)=>masked.has(i*limit+j)?'':v).filter((_,j)=>!s.view?.cols?.includes(j)).map(text=>{
      const safe=/^\s*[=+@-]/.test(text)&&!/^[-+]\d+([.,]\d+)?$/.test(text)?"'"+text:text;
      return '"'+safe.replaceAll('"','""')+'"';
    }).join(',')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff',data],{type:'text/csv;charset=utf-8'}));
    a.download='tabela.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  dialog.oncopy=dialog.oncut=e=>{
    e.stopPropagation();
    if(!area.contains(e.target))return;
    if(r===endR&&c===endC&&e.target.selectionStart!==e.target.selectionEnd)return;
    const [top,left,bottom,right]=range();
    const axis=(first,last)=>Array.from({length:last-first+1},(_,i)=>first+i);
    captureBlock(s,axis(top,bottom),axis(left,right),e.type==='cut',e);
    if(e.type==='cut'){draw();area.querySelector('textarea.anchor')?.focus()}
  };
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if((e.target===entry||area.contains(e.target)||e.target===dialog)&&(formulaArrows(e,true)||fillShortcut(e,true)||lockReference(e)))return;
    if(e.altKey&&e.key==='Enter'&&(e.target===entry||area.contains(e.target))){
      e.preventDefault();
      e.target.setRangeText('\n',e.target.selectionStart,e.target.selectionEnd,'end');
      e.target.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    if(e.target===entry&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
      e.preventDefault();fillCells(s.rows,range(),r,c);draw();return;
    }
    if(e.target===entry&&e.key==='Enter')area.querySelector('.anchor').focus();
    else if(!area.contains(e.target)||e.isComposing)return;
    const step=e.shiftKey?-1:1;
    if(e.key==='Delete'&&dialogAxis!==undefined){
      e.preventDefault();resize(dialogAxis,true);return;
    }
    if(e.key==='Delete'&&(r!==endR||c!==endC)){
      e.preventDefault();
      const box=range();
      s.rows.forEach((row,i)=>row.forEach((v,j)=>{if(inside(box,i,j))GridMath.set(v,'')}));
      draw();return;
    }
    if(e.key==='F2'){e.preventDefault();e.target.setSelectionRange(e.target.value.length,e.target.value.length);return}
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
      e.preventDefault();
      fillCells(s.rows,range(),r,c);
      draw();return;
    }
    if(e.key==='Tab'){
      const cells=Array.from(area.querySelectorAll('textarea'));
      const next=cells[cells.indexOf(e.target)+step];
      if(next){e.preventDefault();next.focus();next.select()}
      return;
    }
    const moves={Enter:[step,0],ArrowDown:[1,0],ArrowUp:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
    if(!Object.hasOwn(moves,e.key))return;
    if(e.key==='ArrowLeft'&&e.target.selectionStart>0||e.key==='ArrowRight'&&e.target.selectionEnd<e.target.value.length)return;
    e.preventDefault();
    const [di,dj]=moves[e.key];
    for(let i=r+di,j=c+dj;i>=0&&i<s.h.length&&j>=0&&j<s.w.length;i+=di,j+=dj){
      const span=s.spans.find(a=>inside(a,i,j));
      const [y,x]=span||[i,j];
      if(y===r&&x===c)continue;
      const next=area.querySelector('textarea[data-i="'+y+'"][data-j="'+x+'"]');
      if(next){next.focus();next.select()}
      break;
    }
  };
  dialog.onpaste=e=>{
    e.stopPropagation();
    if(!area.contains(e.target)&&e.target!==entry)return;
    const block=r!==endR||c!==endC;
    const clip=readGrid(e,block);
    if(!clip||e.target===entry&&!block&&clip.rows.length===1&&clip.rows[0].length===1)return;
    e.preventDefault();
    const error=insertValues(s,range(),clip);
    if(error)return msg.textContent=error;
    draw();area.querySelector('textarea.anchor')?.focus();
  };
  const gridMime='application/x-palmtree-cells';
  const tabText=rows=>rows.map(row=>row.map(v=>v.text).join('\t')).join('\n');
  function readGrid(e,block){
    const data=e.clipboardData;
    const plain=data.getData('text/plain').replace(/\r\n?/g,'\n');
    const internal=data.getData(gridMime);
    if(internal){
      try{
        const {a,b,rows,origin,cut,token}=JSON.parse(internal);
        const validAxis=(axis,size)=>Array.isArray(axis)&&axis.length===size&&axis.every(i=>Number.isInteger(i)&&i>=0&&i<limit);
        if([a,b].every(n=>Number.isInteger(n)&&n>=0&&n<limit)&&
          Array.isArray(rows)&&rows.length&&rows.length+a<=limit&&
          rows.every(row=>Array.isArray(row)&&row.length&&row.length===rows[0].length&&row.length+b<=limit&&
            row.every(v=>typeof v?.text==='string'&&typeof v.calc==='boolean'))&&tabText(rows)===plain)
        {
          const source=token&&token===copiedBlock?.token?copiedBlock:null;
          const cells=rows.map(row=>row.map(({text,calc,literalType})=>({
            text,calc,literalType:['string','boolean'].includes(literalType)?literalType:undefined
          })));
          return {a,b,rows:resolveBlock(cells,source),cut:cut===true,
            origin:validAxis(origin?.rows,rows.length)&&validAxis(origin?.cols,rows[0].length)?origin:null};
        }
      }catch{ /* Fall back to the visible clipboard text. */ }
    }
    const raw=plain.replace(/\n$/,'');
    if(!block&&!/[\t\n]/.test(raw)||!plain)return;
    const rows=raw.split('\n').map(line=>line.split('\t').map(text=>({text,calc:text.startsWith('='),external:true})));
    return {rows};
  }
  function insertValues(t,[a,b,d,f],clip,layout){
    const {rows}=clip;
    const height=rows.length,width=Math.max(...rows.map(row=>row.length));
    const block=d>a||f>b;
    const selection=layout&&block&&live?.indices;
    const h=selection?selection.rows.length:block?d-a+1:height,w=selection?selection.cols.length:block?f-b+1:width;
    if(layout){
      const top=selection?layout.rows.indexOf(selection.rows[0]):Math.min(layout.rows.indexOf(a),layout.rows.indexOf(d));
      const left=layout.cols.indexOf(b);
      if(top<0||left<0||top+h>layout.rows.length||left+w>layout.cols.length)
        return 'A colagem ultrapassa as células visíveis. Ajuste o filtro ou o intervalo.';
      if(h%height||w%width)return 'Selecione um intervalo múltiplo do bloco copiado.';
      for(let i=0;i<h;i++)for(let j=0;j<w;j++){
        const y=i%height,x=j%width,source=rows[y][x];
        const row=layout.rows[top+i],col=layout.cols[left+j];
        if(live?.canvas.masked?.has(row*limit+col))continue;
        // Plain TSV has no source coordinates. Preserve its literal references.
        const di=clip.a==null?i-y:row-(clip.origin?.rows[y]??clip.a+y);
        const dj=clip.b==null?j-x:col-(clip.origin?.cols[x]??clip.b+x);
        if(source)replicate(t.rows[row][col],source,clip.cut?0:di,clip.cut?0:dj);
      }
      return;
    }
    if(a+h>limit||b+w>limit)return 'A colagem excede 50 × 50.';
    if(h%height||w%width)return 'Selecione uma célula ou um intervalo múltiplo do bloco copiado.';
    if(t.spans.some(span=>overlaps(span,[a,b,a+h-1,b+w-1])))return 'Separe as células antes de colar.';
    while(t.w.length<b+w){t.w.push(120);t.rows.forEach(row=>row.push(cell()))}
    while(t.h.length<a+h){t.h.push(36);t.rows.push(t.w.map(cell))}
    for(let i=0;i<h;i++)for(let j=0;j<w;j++){
      const y=i%height,x=j%width,source=rows[y][x];
      if(!source)continue;
      const originY=clip.a??a,originX=clip.b??b;
      replicate(t.rows[a+i][b+j],source,clip.cut?0:a+i-(clip.origin?.rows[y]??originY+y),clip.cut?0:b+j-(clip.origin?.cols[x]??originX+x));
    }
  }
  dialog.onclick=e=>{
    const op=e.target.dataset.op;
    if(!op)return;
    if(op==='header'){s.header=!s.header;draw();return}
    if(op==='cancel')return dialog.close();
    if(op==='csv')return csv();
    if(op==='merge'){
      if(hasView(s))return msg.textContent='Limpe a visão em Dados antes de mesclar.';
      const box=range();
      if(r===endR&&c===endC)return msg.textContent='Selecione mais células com Shift + clique.';
      if(s.spans.some(a=>overlaps(a,box)))return msg.textContent='Separe as células antes de mesclar.';
      s.spans.push(box);r=endR=box[0];c=endC=box[1];draw();
    }else if(op==='split'){
      s.spans=s.spans.filter(a=>!overlaps(a,range()));draw();
    }else if(op==='apply'){
      const name=nameField.value.trim();
      if((name||target?.sheet.name)&&!/^[\p{L}_][\p{L}\d_]{0,39}$/u.test(name))
        return msg.textContent='Use letras, números e _ sem espaços. Comece por uma letra ou _.';
      if(name&&named().some(n=>n!==target&&n.sheet.name.toUpperCase()===name.toUpperCase()))
        return msg.textContent='Esse nome já existe nesta Tree.';
      s.name=name;
      if(!valid(s))return msg.textContent='Confira as dimensões da tabela.';
      const w=target&&sum(target.sheet.w)===sum(s.w)?target.w:sum(s.w),h=target&&sum(target.sheet.h)===sum(s.h)?target.h:sum(s.h);
      const p=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
      if(target)saveUndo();
      const id=target?.id||createNode(p.x-w/2,p.y-h/2,'Tabela');
      shiftLinks(target,s,pendingAxes);
      renameLinks(target?.sheet.name,name);
      Object.assign(nodes[id],{sheet:s,w,h});
      dialog.close();
      if(dialog.contains(document.activeElement)||bar.contains(document.activeElement))document.activeElement.blur();
      clearSelection();renderNode(id);selectNode(id);renderWires();syncFrames();scheduleDraft();
      resumeView(nodes[id],r,c);
    }else resize(op.endsWith('row'),op.startsWith('del'));
  };
  document.querySelector('#new-table').onclick=()=>open(null);
  function chartGrid(t,cache=new Map()){
    if(cache.has(t))return cache.get(t);
    if(!valid(t))return;
    let {results:text,raw}=sheetValues(t,cache);
    const view=project(t,text,null,raw);
    // Mask chart data without changing the values of linked cells or formulas.
    if(view.masked.size){
      text=text.map(row=>row.slice());raw=raw.map(row=>row.slice());
      for(const key of view.masked){
        const i=Math.floor(key/limit),j=key%limit;
        text[i][j]='';raw[i][j]=null;
      }
    }
    const grid={text,raw,rows:view.indices,cols:view.visibleCols};
    cache.set(t,grid);
    return grid;
  }
  function markLinked(id,i,j){
    const el=document.getElementById(id),canvas=el?.querySelector('.sheet-preview'),t=nodes[id]?.sheet;
    if(!canvas||!t)return;
    const marker=document.createElement('i');marker.className='linked-cell';
    if(placeVisible(marker,visibleGrid(canvas,t),i,j))el.append(marker);
  }
  return {bindings,remapCopies,markLinked,chartGrid,displayLink,paintLink,resetLinks,refreshLinks,flushLinks,valid,paint,mount,finish,deleteSelection,syncWrap,current,format,preview};
})();
