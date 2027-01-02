// Text remains canonical. Runs use DOM UTF-16 offsets and never store markup.
const newTexts=new WeakSet();
const typeEl=id=>document.getElementById(id);
const typeDefaults={bold:false,italic:false,underline:false,strike:false,highlight:'',script:'',url:'',letterSpacing:0,lineHeight:1.5};
const typeKeys=[...Object.keys(typeDefaults),'fontSize','fontFamily','fontColor'];
let typeStore={};
try { typeStore=JSON.parse(localStorage.getItem('palm.styles.14'))||{}; } catch {}
// URLs belong to individual objects, including in profiles from v0.15.0.
for(const prefs of Object.values(typeStore)){
  if(prefs && typeof prefs==='object' && typeof prefs.url==='string')delete prefs.url;
}
// Only explicit tool settings and named presets are reusable.
const preferenceKeys=new Set(['ui','favorites','palettes','pencil','laser','marker']);
function toolPrefs(kind){return preferenceKeys.has(kind)?typeStore[kind]||{}:{}}
function rememberTool(kind,patch){
  if(!preferenceKeys.has(kind))return;
  typeStore[kind]={...toolPrefs(kind),...patch};
  try { localStorage.setItem('palm.styles.14',JSON.stringify(typeStore)); } catch {}
}
function wireStyle(w){return {direction:w.direction,route:w.route,dashed:w.dashed,width:w.width,color:w.color}}
function fieldOf(el){return el?.closest?.('.node-text,.node-title')}
function richSelection(caret=false){
  const sel=getSelection();
  const r=textRange?.range || (sel.rangeCount && sel.getRangeAt(0));
  if(!r || (!caret && r.collapsed))return;
  const field=fieldOf(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement);
  if(!field?.isConnected || !field.contains(r.endContainer) || (!textRange && !field.isContentEditable))return;
  const n=nodes[field.closest('.node').id];
  if(!n || !selectedNodeIds.has(n.id))return;
  const before=document.createRange();
  before.selectNodeContents(field);
  before.setEnd(r.startContainer,r.startOffset);
  const start=before.toString().length;
  return {field,n,key:field.dataset.key,start,end:start+r.toString().length,r};
}
function restoreOffsets(field,a,b,detached=false){
  const walker=document.createTreeWalker(field,NodeFilter.SHOW_TEXT);
  const r=document.createRange();
  r.selectNodeContents(field);
  for(let t=walker.nextNode();t;t=walker.nextNode()){
    if(a>=0 && a<=t.length) r.setStart(t,a);
    if(b<=t.length){r.setEnd(t,b);break}
    a-=t.length;b-=t.length;
  }
  const sel=getSelection();
  if(detached)return r;
  sel.removeAllRanges();sel.addRange(r);
}
function validLink(url){return typeof url==='string' && /^https?:\/\//i.test(url)}
function typeCSS(el,s){
  const css=el.style;
  if(s.fontFamily)css.fontFamily=s.fontFamily;
  if(s.fontSize)css.fontSize=Number(s.fontSize)+'px';
  if(s.fontColor)css.color=s.fontColor;
  if(s.bold!=null)css.fontWeight=s.bold?'700':'400';
  if(s.italic!=null)css.fontStyle=s.italic?'italic':'normal';
  css.textDecoration=[s.underline||validLink(s.url)?'underline':'',s.strike?'line-through':''].join(' ').trim()||'none';
  css.backgroundColor=s.highlight||'';
  css.lineHeight=s.lineHeight||'';
  css.letterSpacing=s.letterSpacing?s.letterSpacing+'px':'';
  css.verticalAlign=['super','sub'].includes(s.script)?s.script:'';
  if(s.script)css.fontSize=s.fontSize?s.fontSize*.75+'px':'75%';
  if(validLink(s.url)){el.dataset.url=s.url;el.title='Ctrl + clique para abrir '+s.url}
  else {delete el.dataset.url;el.removeAttribute('title')}
}
function runs(n,key){
  const list=n[key+'Runs'];
  return Array.isArray(list)?list.filter(r=>r?.style && Number.isInteger(r.start) && r.start>=0 && Number.isInteger(r.end) && r.end>r.start && r.end<=n[key]?.length):[];
}
function paintField(field,n,key){
  typeCSS(field,{...defaultText,...n});
  if(key==='text'&&staged(n.figure))return stageLabels(field,n);
  const str=n[key]||'';
  const parts=runs(n,key);
  field.textContent='';
  let pos=0;
  for(const part of parts){
    if(part.start<pos)continue;
    if(part.start>pos)field.append(str.slice(pos,part.start));
    const span=document.createElement('span');
    typeCSS(span,part.style);
    span.textContent=str.slice(part.start,part.end);
    field.append(span);
    pos=part.end;
  }
  if(pos<str.length)field.append(str.slice(pos));
}
function bindRich(field,n,key){
  field.dataset.key=key;
  field.contentEditable='plaintext-only';
  paintField(field,n,key);
  field.addEventListener('compositionend',()=>updateRich(field,n));
  field.addEventListener('beforeinput',()=>{field.insertion=richSelection(true)?.start});
  field.addEventListener('blur',()=>setTimeout(()=>{
    if(!newTexts.has(n)||n.text.trim()||nodes[n.id]!==n||textRange?.field===field||field===document.activeElement)return;
    if(wires.some(w=>w.from===n.id||w.to===n.id))return;
    delete nodes[n.id];selectedNodeIds.delete(n.id);
    typeEl(n.id)?.remove();updateStatus();scheduleDraft();
  },0));
}
function marks(n,key){
  const result=Array(n[key]?.length||0).fill(null);
  for(const r of runs(n,key))result.fill(r.style,r.start,r.end);
  return result;
}
function pack(n,key,array){
  const list=[];
  let prev='';
  array.forEach((style,i)=>{
    const code=style && Object.keys(style).length?JSON.stringify(style):'';
    if(code && code===prev)list.at(-1).end++;
    else if(code)list.push({start:i,end:i+1,style});
    prev=code;
  });
  if(list.length)n[key+'Runs']=list;
  else delete n[key+'Runs'];
}
function updateRich(field,n,event){
  const key=field.dataset.key, old=n[key]||'', next=field.textContent;
  if(next.trim())newTexts.delete(n);
  if(n[key+'Runs'] || field.pasted){
    let a=0,b=0;
    while(a<old.length && old[a]===next[a] && a!==(field.pasted?.at??field.insertion))a++;
    while(b<Math.min(old.length,next.length)-a && old.at(-1-b)===next.at(-1-b))b++;
    const array=marks(n,key), count=next.length-a-b;
    const inserted=field.pasted?.styles.length===count?field.pasted.styles:Array(count).fill(array[a<old.length-b?a:Math.max(0,a-1)]);
    pack(n,key,array.slice(0,a).concat(inserted,array.slice(old.length-b)));
    field.pasted=null;
  }
  n[key]=next;
  if(!event?.isComposing && (n[key+'Runs'] || field.querySelector('span'))){
    const sel=richSelection(true);
    paintField(field,n,key);
    if(sel?.field===field)restoreOffsets(field,sel.start,sel.end);
  }
}
function richValue(key,fallback){
  if(Sheets.current())return Sheets.current()[key]??fallback;
  const s=richSelection();
  return s ? marks(s.n,s.key)[s.start]?.[key]??s.n[key]??false : fallback;
}
function refreshType(n){
  const el=typeEl(n.id);
  el.querySelectorAll('.node-title,.node-text').forEach(f=>paintField(f,n,f.dataset.key));
  if(n.autoWidth)fitFreeText(el,n);
}
function changeRich(patch,clear=false){
  if(Sheets.format(patch))return;
  const s=richSelection();
  const targets=s?[s.n]:[...selectedNodeIds].map(id=>nodes[id]).filter(n=>n&&n.type!=='junction');
  if(!targets.length)return;
  saveUndo();
  resumeText();
  const caret=s||richSelection(true);
  for(const n of targets){
    if(s){
      const array=marks(n,s.key);
      for(let i=s.start;i<s.end;i++)array[i]=clear?null:{...array[i],...patch};
      pack(n,s.key,array);
    }else{
      Object.assign(n,patch);
      for(const key of ['text','title']){
        if(clear)delete n[key+'Runs'];
        else for(const r of runs(n,key))for(const k in patch)delete r.style[k];
      }
    }
    refreshType(n);
  }
  if(caret){caret.field.afterStyle=true;restoreOffsets(caret.field,caret.start,caret.end)}
  syncTextControls({...targets[0],...(s?marks(s.n,s.key)[s.start]:{})});
  renderWires();scheduleDraft();
}
function typeToggle(k){
  changeRich({[k]:!richValue(k,nodes[[...selectedNodeIds][0]]?.[k])});
}
function transformWords(op){
  if(Sheets.current()){
    const prefix=op==='bullet'?'• ':'1. ';
    Sheets.format({transform:text=>op==='upper'?text.toLocaleUpperCase():op==='lower'?text.toLocaleLowerCase():
      text.startsWith(prefix)?text.slice(prefix.length):prefix+text});
    return;
  }
  const s=richSelection()||richSelection(true);
  const n=s?.n||nodes[[...selectedNodeIds][0]];
  if(!n)return;
  if(n.chart){
    saveUndo();
    const title=n.chart.title||TreeCharts.typeName(n.chart.type);
    const prefix=op==='bullet'?'• ':'1. ';
    n.title=n.chart.title=op==='upper'?title.toLocaleUpperCase():op==='lower'?title.toLocaleLowerCase():
      title.startsWith(prefix)?title.slice(prefix.length):prefix+title;
    renderNode(n.id);scheduleDraft();return;
  }
  const key=s?.key||'text', str=n[key]||'', array=marks(n,key);
  let a=s && s.end>s.start?s.start:0,b=s && s.end>s.start?s.end:str.length;
  const list=['bullet','number'].includes(op);
  if(list){
    a=str.lastIndexOf('\n',a-1)+1;
    const end=str.indexOf('\n',b);
    b=end<0?str.length:end;
  }
  let output='',result=array.slice(0,a),pos=a;
  const lines=str.slice(a,b).split('\n');
  const pattern=op==='bullet'?/^• /:/^\d+\. /;
  const remove=lines.every(line=>pattern.test(line));
  lines.forEach((line,i)=>{
    if(i){output+='\n';result.push(array[pos++])}
    if(list){
      const old=line.match(/^(?:•|\d+\.) /)?.[0]||'';
      const prefix=remove?'':op==='bullet'?'• ':(i+1)+'. ';
      output+=prefix;result.push(...Array(prefix.length).fill(null));
      pos+=old.length;line=line.slice(old.length);
    }
    for(const c of line){
      const value=list?c:op==='upper'?c.toLocaleUpperCase():c.toLocaleLowerCase();
      output+=value;result.push(...Array(value.length).fill(array[pos]));pos+=c.length;
    }
  });
  saveUndo();resumeText();
  n[key]=str.slice(0,a)+output+str.slice(b);
  pack(n,key,result.concat(array.slice(b)));refreshType(n);
  if(s)restoreOffsets(s.field,a,a+output.length);
  renderWires();scheduleDraft();
}

let copiedStyle,styleBrush=false;
function getStyle(source){
  const range=richSelection(),s=source&&range?.n!==source?null:range;
  const n=source||s?.n||nodes[[...selectedNodeIds][0]];
  if(!n){
    const w=wires.find(w=>selectedWireIds.has(w.id));
    if(w)return {wire:wireStyle(w)};
    return;
  }
  const src={...defaultText,...typeDefaults,...n,...Sheets.current(),...(s?marks(n,s.key)[s.start]:{})};
  const text=Object.fromEntries(typeKeys.map(k=>[k,src[k]]));
  delete text.url;
  const box={textOutline:outlineWidth(n.textOutline),textShadow:!!n.textShadow,textAlign:horizontalAlignment(n),verticalAlign:verticalAlignment(n)};
  if(n.figure!=='text')Object.assign(box,{color:n.color,border:n.border,bar:n.bar,headerColor:n.headerColor});
  if(Sheets.current())Object.assign(box,{border:src.border,color:src.color,textAlign:src.textAlign,verticalAlign:src.verticalAlign});
  const style={text,box};
  if(n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure))
    style.outline={gradient:n.gradient,edgeWidth:n.edgeWidth,edgeDash:n.edgeDash,cornerRound:n.cornerRound};
  return style;
}
function putStyle(style=copiedStyle){
  if(!style)return;
  if(style.text&&Sheets.format({...style.text,...style.box}))return;
  if(style.wire){
    const targets=wires.filter(w=>selectedWireIds.has(w.id));
    if(!targets.length)return;
    saveUndo();
    targets.forEach(w=>Object.assign(w,style.wire));
    renderWires();syncWireTools();scheduleDraft();
  }else if(richSelection())changeRich(style.text);
  else if(selectedNodeIds.size){
    saveUndo();
    for(const id of selectedNodeIds){
      const n=nodes[id];
      if(!n||n.type==='junction')continue;
      Object.assign(n,style.text,style.box);
      if(style.outline&&n.figure&&n.figure!=='text'&&!iconKinds.has(n.figure)){
        if(style.outline.gradient&&!['sticky','card'].includes(n.figure))n.gradient=structuredClone(style.outline.gradient);
        else delete n.gradient;
        n.edgeWidth=style.outline.edgeWidth;
        n.edgeDash=style.outline.edgeDash;
        if(n.figure!=='sticky'&&/^M[0-9 .LHV]+Z$/.test(figures[n.figure][1]))
          n.cornerRound=style.outline.cornerRound;
      }
      if(style.text.fontFamily)for(const key of ['text','title']){
        const links=runs(n,key).filter(r=>validLink(r.style.url))
          .map(({start,end,style})=>({start,end,style:{url:style.url}}));
        if(links.length)n[key+'Runs']=links;
        else delete n[key+'Runs'];
      }
      renderNode(id);markNode(id);
      syncTextControls(n);
    }
    updateNodeColorPickers();updateStatus();renderWires();scheduleDraft();
  }
}
function cancelBrush(){styleBrush=false;document.body.classList.remove('style-brush')}
function copyStyle(){copiedStyle=getStyle()}
function styleContext(item,wireId){
  const wire=wireId==null?null:wires.find(w=>w.id===wireId);
  const copy=typeEl('ctx-copy-style'),paste=typeEl('ctx-paste-style');
  copy.hidden=paste.hidden=!wire&&(!item||item.type==='junction');
  paste.disabled=wire?!copiedStyle?.wire:!copiedStyle?.text;
  copy.onclick=()=>{
    copiedStyle=wire?{wire:wireStyle(wire)}:getStyle(item);
    hideCtxMenu();
  };
  paste.onclick=()=>{hideCtxMenu();putStyle()};
  for(const b of [copy,paste])b.onmousedown=e=>e.preventDefault();
}
function alignType(value){typeEl('align-textAlign')?.parentElement.querySelector('button[value="'+value+'"]')?.click()}
const typeCommands={
  underline:['Sublinhado',['Ctrl+U'],()=>typeToggle('underline')],
  strike:['Tachado',['Ctrl+Shift+X'],()=>typeToggle('strike')],
  copyStyle:['Copiar estilo',['Ctrl+Shift+C'],copyStyle],
  pasteStyle:['Colar estilo',['Ctrl+Shift+V'],()=>putStyle()],
  leftText:['Alinhar à esquerda',['Ctrl+Shift+L'],()=>alignType('left')],
  centerText:['Centralizar texto',['Ctrl+Shift+E'],()=>alignType('center')],
  rightText:['Alinhar à direita',['Ctrl+Shift+R'],()=>alignType('right')],
  numbered:['Lista numerada',['Ctrl+Shift+7'],()=>transformWords('number')],
  bullets:['Lista com marcadores',['Ctrl+Shift+8'],()=>transformWords('bullet')]
};
document.addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  const url=e.target.closest('[data-url]')?.dataset.url;
  if((e.ctrlKey||e.metaKey)&&validLink(url)){
    e.preventDefault();e.stopImmediatePropagation();window.open(url,'_blank','noopener,noreferrer');return;
  }
  if(!styleBrush)return;
  cancelBrush();
  const node=e.target.closest('.node');
  if(!node)return;
  e.preventDefault();e.stopImmediatePropagation();
  clearSelection();selectNode(node.id);putStyle();
},true);

// Keep external paste plain. Only accept our own in-memory formatting.
let lastRichCopy;
document.addEventListener('copy',e=>{
  const s=richSelection();
  if(!s||!s.field.isContentEditable)return;
  const str=s.n[s.key].slice(s.start,s.end);
  lastRichCopy={str,styles:marks(s.n,s.key).slice(s.start,s.end)};
  e.clipboardData.setData('text/plain',str);
  e.clipboardData.setData('application/x-palm-text','1');
  e.preventDefault();
});
document.addEventListener('paste',e=>{
  const s=richSelection(true);
  if(toolPrefs('ui').plain || !s?.field.isContentEditable || !lastRichCopy || !e.clipboardData.getData('application/x-palm-text'))return;
  if(e.clipboardData.getData('text/plain')!==lastRichCopy.str)return;
  e.preventDefault();
  s.field.pasted={at:s.start,styles:lastRichCopy.styles};
  document.execCommand('insertText',false,lastRichCopy.str);
},true);

function installTypography(){
  const menu=document.createElement('div'),mini=document.createElement('div');
  menu.id='type-menu';menu.popover='auto';mini.id='type-mini';mini.hidden=true;
  document.body.append(menu,mini);
  menu.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open')return;
    const r=typeEl('type-toggle').getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(innerWidth-308,r.left-140))+'px';
    menu.style.top=r.bottom+6+'px';
  });
  function button(parent,label,title,action){
    const btn=document.createElement('button');
    btn.textContent=label;btn.title=title;btn.setAttribute('aria-label',title);
    btn.onclick=action;parent.append(btn);return btn;
  }
  const actions=[
    ['B','Negrito',()=>typeToggle('bold')],['I','Itálico',()=>typeToggle('italic')],
    ['U','Sublinhado',()=>typeToggle('underline')],['S','Tachado',()=>typeToggle('strike')],
    ['A▰','Realçar',()=>changeRich({highlight:richValue('highlight',nodes[[...selectedNodeIds][0]]?.highlight)?'':'#c391304d'})],
    ['T×','Limpar formatação',()=>changeRich({...typeDefaults,...defaultText},true)]
  ];
  for(const row of [menu,mini])for(const args of actions)button(row,...args);
  for(const [label,key] of [['x²','super'],['x₂','sub']])button(menu,label,key==='super'?'Sobrescrito':'Subscrito',()=>{
    changeRich({script:richValue('script',nodes[[...selectedNodeIds][0]]?.script)===key?'':key});
  });
  for(const [label,key,title] of [['AA','upper','Maiúsculas'],['aa','lower','Minúsculas'],['1.','number','Lista numerada'],['•','bullet','Lista com marcadores']])
    button(menu,label,title,()=>transformWords(key));
  for(const [key,title,values] of [['lineHeight','Entrelinhas',[1,1.2,1.5,1.8,2,2.5]],['letterSpacing','Letras (px)',[-1,0,1,2,3,4,6]]]){
    const label=document.createElement('label'),select=document.createElement('select');
    label.append(title,select);menu.append(label);
    for(const x of values)select.add(new Option(x,x));
    select.onchange=()=>changeRich({[key]:+select.value});
    menu.addEventListener('beforetoggle',()=>select.value=richValue(key,nodes[[...selectedNodeIds][0]]?.[key]??typeDefaults[key]));
  }
  function tool(label,fn){
    const btn=button(menu,label,label,fn);btn.className='type-tool';
  }
  tool('Link web',async()=>{
    const saved=richSelection();
    const url=await PalmUI.prompt('Endereço https ou http. Deixe vazio para remover.',richValue('url',''));
    if(saved?.field.isConnected)textRange={field:saved.field,range:restoreOffsets(saved.field,saved.start,saved.end,true)};
    if(url===null){resumeText();return}
    if(url===''||validLink(url))changeRich({url});
    else {resumeText();PalmUI.notice('Use um endereço iniciado por https:// ou http://.')}
  });
  tool('Ajuste automático',()=>{
    const targets=[...selectedNodeIds].map(id=>nodes[id]).filter(n=>n.figure==='text');
    if(!targets.length)return;
    saveUndo();for(const n of targets){n.autoWidth=true;refreshType(n)}
    renderWires();scheduleDraft();
  });
  tool('Pincel de estilo',()=>{
    copyStyle();if(!copiedStyle?.text)return;
    styleBrush=true;document.body.classList.add('style-brush');menu.hidePopover();
  });
  const floating=button(menu,'','Barra flutuante',()=>{
    rememberTool('ui',{mini:!toolPrefs('ui').mini});syncMini();
  });
  floating.className='type-tool';
  function syncMini(){
    floating.textContent='Barra flutuante '+(toolPrefs('ui').mini?'✓':'−');
    const s=toolPrefs('ui').mini && richSelection();
    mini.hidden=!s||menu.matches(':popover-open');
    if(mini.hidden)return;
    const r=s.r.getBoundingClientRect();
    mini.style.left=Math.max(4,Math.min(innerWidth-mini.offsetWidth-4,r.left))+'px';
    mini.style.top=(r.top<100?r.bottom+6:r.top-46)+'px';
  }
  document.addEventListener('selectionchange',()=>{
    syncMini();
    if(textRange || !fieldOf(document.activeElement))return;
    const s=richSelection(true);
    if(!s)return;
    const part=s.start===s.end?null:runs(s.n,s.key).find(r=>r.start<=s.start && r.end>s.start);
    const style={...s.n,...part?.style};
    syncTextControls(style);
    italicButton.classList.toggle('active',!!style.italic);
    italicButton.setAttribute('aria-pressed',String(!!style.italic));
  });
  menu.addEventListener('toggle',syncMini);
  const plain=button(menu,'','Colar só texto com Ctrl+V',()=>{
    rememberTool('ui',{plain:!toolPrefs('ui').plain});syncPlain();
  });
  plain.className='type-tool';
  function syncPlain(){plain.textContent='Colar só texto '+(toolPrefs('ui').plain?'✓':'−')}
  syncPlain();
  tool('Limpar cópia',()=>{copiedStyle=null;cancelBrush()});
  for(const [kind,title] of [['favorites','Estilo'],['palettes','Paleta']]){
    const select=document.createElement('select');
    select.setAttribute('aria-label',title);
    const reload=()=>{
      select.replaceChildren(new Option(kind==='favorites'?'Estilos salvos':'Paletas salvas',''));
      for(const name of Object.keys(toolPrefs(kind)))select.add(new Option(name,name));
    };
    reload();menu.append(select);
    select.onchange=()=>{if(select.value)putStyle(toolPrefs(kind)[select.value]);select.selectedIndex=0};
    tool('+ '+title,async()=>{
      const style=getStyle();
      if(!style?.text)return;
      const name=(await PalmUI.prompt('Nome para salvar neste navegador'))?.trim();
      if(!name)return;
      if(kind==='palettes'){
        delete style.outline;
        style.text={fontColor:style.text.fontColor};
        delete style.box.textAlign;delete style.box.verticalAlign;
      }
      rememberTool(kind,{[name]:style});reload();
    });
  }
  for(const kind of ['pencil','laser']){
    const swatch=typeEl(kind+'-color');
    if(toolPrefs(kind).color){
      cpSetSwatch(swatch.id,toolPrefs(kind).color);
      swatch.dispatchEvent(new CustomEvent('cp-change',{detail:toolPrefs(kind).color}));
    }
    swatch.addEventListener('cp-change',e=>rememberTool(kind,{color:e.detail}));
  }
  const pen=toolPrefs('pencil'),size=typeEl('pencil-size');
  if(pen.size){size.value=pen.size;size.dispatchEvent(new Event('input'))}
  if(pen.style)typeEl('pen-style-'+pen.style)?.click();
  size.addEventListener('input',()=>rememberTool('pencil',{size:size.value}));
  for(const btn of document.querySelectorAll('.pen-style-btn'))btn.addEventListener('click',()=>rememberTool('pencil',{style:pencilStyle}));
}
document.addEventListener('DOMContentLoaded',installTypography);

// Measure runs off the transformed board so camera zoom and rotation are
// applied only once by the PNG/PDF renderer. Group graphemes on the same line.
function exportRich(ctx,el,n,key,x,y,scale){
  if(!(n.photo||n[key+'Runs']||n.underline||n.strike||n.highlight||n.script||n.lineHeight||n.letterSpacing||n.url))return false;
  const field=el.querySelector('.node-'+key);
  if(!field)return false;
  const clone=field.cloneNode(true),base=getComputedStyle(field);
  for(const k of ['font','fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','whiteSpace','wordBreak','overflowWrap','textAlign','color','padding','boxSizing'])
    clone.style[k]=base[k];
  Object.assign(clone.style,{position:'fixed',left:'0',top:'0',visibility:'hidden',width:field.offsetWidth+'px',margin:0,transform:'none'});
  document.body.append(clone);
  ctx.save();
  try{
    ctx.translate(x,y);ctx.scale(scale,scale);
    for(let p=field;p && p!==el;p=p.offsetParent)ctx.translate(p.offsetLeft+(p.offsetParent?.clientLeft||0),p.offsetTop+(p.offsetParent?.clientTop||0));
    const origin=clone.getBoundingClientRect(),walker=document.createTreeWalker(clone,NodeFilter.SHOW_TEXT);
    const range=document.createRange(),segments=new Intl.Segmenter();
    ctx.textAlign='left';ctx.textBaseline='middle';
    for(let t=walker.nextNode();t;t=walker.nextNode()){
      const c=getComputedStyle(t.parentElement);
      ctx.font=c.fontStyle+' '+c.fontWeight+' '+c.fontSize+' '+c.fontFamily;
      ctx.letterSpacing=c.letterSpacing==='normal'?'0px':c.letterSpacing;
      let line='',box,right;
      function flush(){
        if(!line)return;
        const l=box.left-origin.left,top=box.top-origin.top,w=right-box.left,h=box.height;
        ctx.fillStyle=c.backgroundColor;ctx.fillRect(l,top,w,h);
        ctx.fillStyle=c.color;paintLetters(ctx,n,1,line,l,top+h/2);
        const decoration=base.textDecorationLine+' '+c.textDecorationLine;
        if(decoration.includes('underline'))ctx.fillRect(l,top+h*.86,w,Math.max(1,h/22));
        if(decoration.includes('line-through'))ctx.fillRect(l,top+h*.52,w,Math.max(1,h/22));
        line='';
      }
      for(const {segment,index} of segments.segment(t.data)){
        range.setStart(t,index);range.setEnd(t,index+segment.length);
        const r=range.getBoundingClientRect();
        if(segment==='\n'||r.top!==box?.top)flush();
        if(segment==='\n')continue;
        if(!line)box=r;
        right=r.right;line+=segment;
      }
      flush();
    }
  }finally{clone.remove();ctx.restore()}
  return true;
}

// Previews use a disposable model and keep selections even in the hex/size inputs.
function previewRich(key,value){
  const s=richSelection();
  if(!s)return false;
  const model={...s.n};
  if(value!=null){
    const array=marks(model,s.key);
    for(let i=s.start;i<s.end;i++)array[i]={...array[i],[key]:value};
    pack(model,s.key,array);
  }
  paintField(s.field,model,s.key);
  if(model.autoWidth)fitFreeText(typeEl(model.id),model);
  if(textRange){
    textRange.range=restoreOffsets(s.field,s.start,s.end,true);
  }else restoreOffsets(s.field,s.start,s.end);
  return true;
}
