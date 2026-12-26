const Sheets=(()=>{
  const dialog=document.querySelector('#sheet'), area=dialog.querySelector('section'), msg=dialog.querySelector('output');
  const [color,width,height]=dialog.querySelectorAll('input'), align=dialog.querySelector('select');
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const cell=()=>({text:'',bg:'#24262e',align:'left'});
  const hex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
  const limit=50;
  let s,target,r,c,endR,endC;
  function valid(t){
    const axis=(a,min,max)=>Array.isArray(a)&&a.length&&a.length<=limit&&a.every(v=>Number.isInteger(v)&&v>=min&&v<=max);
    return t&&axis(t.w,48,480)&&axis(t.h,28,240)&&Array.isArray(t.rows)&&t.rows.length===t.h.length&&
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
  function paint(ctx,t,x,y,w,h){
    ctx.save();ctx.translate(x,y);ctx.scale(w/sum(t.w),h/sum(t.h));
    ctx.font='14px sans-serif';ctx.textBaseline='middle';
    each(t,(v,i,j,k,l)=>{
      const x=sum(t.w.slice(0,j)),y=sum(t.h.slice(0,i)),w=sum(t.w.slice(j,l)),h=sum(t.h.slice(i,k));
      ctx.font=(t.header&&i===0?'600 ':'')+'13px Poppins,sans-serif';ctx.fillStyle=background(t,v,i);ctx.fillRect(x,y,w,h);ctx.strokeStyle='#777e923e';ctx.strokeRect(x,y,w,h);
      ctx.fillStyle=ink(background(t,v,i));ctx.textAlign=v.align;
      ctx.fillText(v.text,x+(v.align==='left'?7:v.align==='right'?w-7:w/2),y+h/2,w-14);
    });
    ctx.restore();
  }
  const bar=document.querySelector('#cell-bar'), formula=bar.querySelector('input');
  let live=null;
  function finish(){
    if(!live)return;
    live.field.remove();
    live=null;
    bar.hidden=true;
  }
  document.addEventListener('mousedown',e=>{
    if(live&&e.target!==live.field&&!e.target.closest('#context-row,#cp-popup'))finish();
  },true);
  for(const name of ['mousedown','click','dblclick','copy','cut','paste'])bar.addEventListener(name,e=>e.stopPropagation());
  function locate(axis,pos){
    let total=0;
    for(let i=0;i<axis.length;i++)if((total+=axis[i])>pos)return i;
    return axis.length-1;
  }
  function edit(el,n,canvas,i,j){
    finish();
    const t=n.sheet;
    const [a,b,d,f]=t.spans.find(span=>inside(span,i,j))||[i,j,i,j];
    const v=t.rows[a][b],field=document.createElement('input');
    const w=sum(t.w),h=sum(t.h);
    const address=ref(a,b);
    live={field,n,el,canvas,a,b,v,original:v.text,changed:false};
    bar.hidden=false;
    bar.querySelector('b').textContent=address;
    formula.value=field.value=v.text;
    formula.placeholder='Conteúdo de '+address;
    field.className='cell-editor';
    field.setAttribute('aria-label','Célula '+address);
    Object.assign(field.style,{
      left:100*sum(t.w.slice(0,b))/w+'%',top:100*sum(t.h.slice(0,a))/h+'%',
      width:100*sum(t.w.slice(b,f+1))/w+'%',height:100*sum(t.h.slice(a,d+1))/h+'%',
      background:background(t,v,a),color:ink(background(t,v,a)),textAlign:v.align,
      fontWeight:t.header&&a===0?'600':'400'
    });
    el.append(field);
    field.oninput=update;
    field.onkeydown=keys;
    field.onpaste=pasteGrid;
    for(const name of ['mousedown','click','copy','cut'])field.addEventListener(name,e=>e.stopPropagation());
    field.ondblclick=e=>{e.stopPropagation();advanced()};
    field.focus({preventScroll:true});field.select();
  }
  function update(e){
    if(!live)return;
    const {n,v,field,canvas}=live;
    if(!live.changed){saveUndo();live.changed=true}
    v.text=e.target.value;
    (e.target===field?formula:field).value=v.text;
    paint(canvas.getContext('2d'),n.sheet,0,0,canvas.width,canvas.height);
    scheduleDraft();
  }
  function moveCell(di,dj){
    const {n,el,canvas,a,b}=live,t=n.sheet;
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
  function keys(e){
    e.stopPropagation();
    if(!live||e.isComposing)return;
    const step=e.shiftKey?-1:1;
    if(e.key==='Escape'){
      e.preventDefault();
      if(live.changed){formula.value=live.original;update({target:formula})}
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
    if(e.key==='ArrowLeft'&&e.target.selectionStart>0||e.key==='ArrowRight'&&e.target.selectionEnd<e.target.value.length)return;
    e.preventDefault();moveCell(...moves[e.key]);
  }
  function pasteGrid(e){
    e.stopPropagation();
    const raw=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n').replace(/\n$/,'');
    if(!live||!/[\t\n]/.test(raw))return;
    e.preventDefault();
    const {n,a,b}=live,t=structuredClone(n.sheet);
    const error=insertValues(t,a,b,raw);
    if(error){formula.setCustomValidity(error);formula.reportValidity();formula.setCustomValidity('');return}
    saveUndo();finish();
    if(t.w.length!==n.sheet.w.length)n.w=sum(t.w);
    if(t.h.length!==n.sheet.h.length)n.h=sum(t.h);
    n.sheet=t;renderNode(n.id);syncFrames();renderWires();scheduleDraft();
  }
  function advanced(){
    const {n,a,b}=live;
    finish();open(n,a,b);
  }
  formula.oninput=update;
  formula.onkeydown=keys;
  formula.onpaste=pasteGrid;
  bar.querySelector('[data-more]').onclick=advanced;
  bar.querySelector('[data-done]').onclick=finish;

  function mount(el,n){
    for(const item of el.querySelectorAll('.node-body,.node-header,.node-green-bar'))item.style.display='none';
    const canvas=document.createElement('canvas');
    canvas.className='sheet-preview';canvas.title='Clique para digitar · Arraste para mover · Duplo clique para formatar';
    let down;
    canvas.onmousedown=e=>{down=[e.clientX,e.clientY]};
    canvas.onclick=e=>{
      if(!down||currentTool!=='select'||e.shiftKey||e.altKey||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
      const t=n.sheet;
      edit(el,n,canvas,locate(t.h,e.offsetY*sum(t.h)/canvas.clientHeight),locate(t.w,e.offsetX*sum(t.w)/canvas.clientWidth));
    };
    canvas.width=Math.min(4096,sum(n.sheet.w)*2);canvas.height=Math.min(4096,sum(n.sheet.h)*2);
    paint(canvas.getContext('2d'),n.sheet,0,0,canvas.width,canvas.height);
    canvas.ondblclick=e=>e.stopPropagation();
    el.prepend(canvas);
    // Formatting can rebuild the node while its cell is still active.
    if(live?.n===n){
      live.canvas=canvas;
      el.append(live.field);
    }
  }
  const entry=dialog.querySelector('#sheet-entry input');
  entry.oninput=()=>{
    s.rows[r][c].text=entry.value;
    area.querySelector('.anchor').value=entry.value;
  };
  function open(n,i=0,j=0){
    target=n;
    s=n?structuredClone(n.sheet):{rows:Array.from({length:3},()=>Array.from({length:3},cell)),w:[162,162,162],h:[40,36,36],header:true,spans:[]};
    r=endR=i;c=endC=j;
    draw();dialog.showModal();area.querySelector('.anchor').focus();
  }
  function highlight(){
    msg.textContent='Arraste para selecionar · Tab e Enter para navegar';
    const [a,b,d,e]=range();
    dialog.querySelector('#grid-ref').textContent=ref(a,b)+(a===d&&b===e?'':'–'+ref(d,e));
    dialog.querySelector('#grid-size').textContent=s.h.length+' × '+s.w.length;
    dialog.querySelector('[data-op=header]').setAttribute('aria-pressed',String(!!s.header));
    const v=s.rows[r][c];
    entry.value=v.text;entry.previousElementSibling.textContent=ref(r,c);
    width.value=s.w[c];height.value=s.h[r];color.value=v.bg;align.value=v.align;
    const box=range();
    for(const el of area.querySelectorAll('input')){
      el.classList.toggle('marked',inside(box,+el.dataset.i,+el.dataset.j));
      el.classList.toggle('anchor',+el.dataset.i===r&&+el.dataset.j===c);
    }
  }
  function draw(){
    area.replaceChildren();
    area.style.gridTemplateColumns="34px "+s.w.map(v=>v+'px').join(' ');
    area.style.gridTemplateRows="28px "+s.h.map(v=>v+'px').join(' ');
    function heading(i,j,text){
      const el=document.createElement('div');
      el.className=i<0?'column':'line';
      el.style.gridArea=(i+2)+' / '+(j+2);
      el.textContent=text;
      area.append(el);
    }
    heading(-1,-1,'');
    s.w.forEach((_,j)=>heading(-1,j,letter(j)));
    s.h.forEach((_,i)=>heading(i,-1,i+1));
    each(s,(v,i,j,k,l)=>{
      const el=document.createElement('input');
      el.dataset.i=i;el.dataset.j=j;
      el.setAttribute('aria-label','Linha '+(i+1)+' coluna '+(j+1));
      el.style.gridArea=[i+2,j+2,k+2,l+2].join('/');
      el.style.background=background(s,v,i);el.style.color=ink(background(s,v,i));
      if(s.header&&i===0)el.style.fontWeight=600;el.style.textAlign=v.align;
      el.value=v.text;el.oninput=()=>entry.value=v.text=el.value;
      el.onfocus=()=>{r=endR=i;c=endC=j;highlight()};
      el.onmouseenter=e=>{
        if(e.buttons===1&&area.contains(document.activeElement)){
          endR=i;endC=j;highlight();
        }
      };
      el.onmousedown=e=>{
        if(e.shiftKey){e.preventDefault();endR=i;endC=j;highlight()}
        else if(document.activeElement===el)el.onfocus();
      };
      area.append(el);
    });
    highlight();
  }
  function style(key,value){
    const box=range();
    s.rows.forEach((row,i)=>row.forEach((v,j)=>{if(inside(box,i,j))v[key]=value}));
    draw();
  }
  color.onchange=()=>style('bg',color.value);
  align.onchange=()=>style('align',align.value);
  width.onchange=()=>{if(width.value&&width.checkValidity())s.w[c]=+width.value;draw()};
  height.onchange=()=>{if(height.value&&height.checkValidity())s.h[r]=+height.value;draw()};
  function resize(row,remove){
    const axis=row?s.h:s.w, pos=row?r:c, index=row?0:1;
    if(remove?axis.length===1:axis.length===limit)return msg.textContent='Limite de 1 a 50 por dimensão.';
    const at=remove?pos:pos+1;
    if(s.spans.some(a=>a[index]<=at&&a[index+2]>=at&&(remove||a[index]<at)))
      return msg.textContent='Separe as células afetadas primeiro.';
    for(const a of s.spans)if(a[index]>=at){a[index]+=remove?-1:1;a[index+2]+=remove?-1:1}
    axis.splice(at,+remove,...remove?[]:[row?36:120]);
    if(row)s.rows.splice(at,+remove,...remove?[]:[s.w.map(cell)]);
    else for(const line of s.rows)line.splice(at,+remove,...remove?[]:[cell()]);
    r=endR=Math.min(r,s.h.length-1);c=endC=Math.min(c,s.w.length-1);
    draw();
  }
  function csv(){
    const data=s.rows.map(row=>row.map(({text})=>{
      const safe=/^\s*[=+@-]/.test(text)&&!/^[-+]\d+([.,]\d+)?$/.test(text)?"'"+text:text;
      return '"'+safe.replaceAll('"','""')+'"';
    }).join(',')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff',data],{type:'text/csv;charset=utf-8'}));
    a.download='tabela.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  dialog.oncopy=e=>{
    e.stopPropagation();
    if(!area.contains(e.target)||r===endR&&c===endC)return;
    e.preventDefault();
    const [a,b,d,f]=range();
    e.clipboardData.setData('text/plain',s.rows.slice(a,d+1).map(row=>row.slice(b,f+1).map(v=>v.text).join('\t')).join('\n'));
  };
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.target===entry&&e.key==='Enter')area.querySelector('.anchor').focus();
    else if(!area.contains(e.target)||e.isComposing)return;
    const step=e.shiftKey?-1:1;
    if(e.key==='Tab'){
      const cells=Array.from(area.querySelectorAll('input'));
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
      const next=area.querySelector('input[data-i="'+y+'"][data-j="'+x+'"]');
      if(next){next.focus();next.select()}
      break;
    }
  };
  dialog.onpaste=e=>{
    e.stopPropagation();
    const raw=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n').replace(/\n$/,'');
    if((!area.contains(e.target)&&e.target!==entry)||!/[\t\n]/.test(raw))return;
    e.preventDefault();
    const error=insertValues(s,r,c,raw);
    if(error)return msg.textContent=error;
      draw();area.querySelector('input.anchor')?.focus();
  };
  function insertValues(s,r,c,raw){
    const rows=raw.split('\n').map(line=>line.split('\t'));
    const h=r+rows.length,w=c+rows.reduce((max,row)=>Math.max(max,row.length),0);
    if(h>limit||w>limit)return 'A colagem excede 50 × 50.';
    if(s.spans.some(a=>overlaps(a,[r,c,h-1,w-1])))return 'Separe as células antes de colar.';
    while(s.w.length<w){s.w.push(120);s.rows.forEach(row=>row.push(cell()))}
    while(s.h.length<h){s.h.push(36);s.rows.push(s.w.map(cell))}
    rows.forEach((row,i)=>row.forEach((text,j)=>s.rows[r+i][c+j].text=text));
  }
  dialog.onclick=e=>{
    const op=e.target.dataset.op;
    if(!op)return;
    if(op==='header'){s.header=!s.header;draw();return}
    if(op==='cancel')return dialog.close();
    if(op==='csv')return csv();
    if(op==='merge'){
      const box=range();
      if(r===endR&&c===endC)return msg.textContent='Selecione mais células com Shift + clique.';
      if(s.spans.some(a=>overlaps(a,box)))return msg.textContent='Separe as células antes de mesclar.';
      s.spans.push(box);r=endR=box[0];c=endC=box[1];draw();
    }else if(op==='split'){
      s.spans=s.spans.filter(a=>!overlaps(a,range()));draw();
    }else if(op==='apply'){
      const w=sum(s.w),h=sum(s.h);
      const p=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
      if(target)saveUndo();
      const id=target?.id||createNode(p.x-w/2,p.y-h/2,'Tabela');
      Object.assign(nodes[id],{sheet:s,w,h});
      dialog.close();clearSelection();renderNode(id);selectNode(id);renderWires();syncFrames();scheduleDraft();
    }else resize(op.endsWith('row'),op.startsWith('del'));
  };
  document.querySelector('#new-table').onclick=()=>open(null);
  return {valid,paint,mount,finish};
})();
