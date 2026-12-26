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
  function mount(el,n){
    for(const item of el.querySelectorAll('.node-body,.node-header,.node-green-bar'))item.style.display='none';
    const canvas=document.createElement('canvas');
    canvas.className='sheet-preview';canvas.title='Dois cliques para editar a tabela';
    canvas.width=Math.min(4096,sum(n.sheet.w)*2);canvas.height=Math.min(4096,sum(n.sheet.h)*2);
    paint(canvas.getContext('2d'),n.sheet,0,0,canvas.width,canvas.height);
    canvas.ondblclick=e=>{e.stopPropagation();open(n)};
    el.prepend(canvas);
  }
  function open(n){
    target=n;
    s=n?structuredClone(n.sheet):{rows:Array.from({length:3},()=>Array.from({length:3},cell)),w:[162,162,162],h:[40,36,36],header:true,spans:[]};
    r=c=endR=endC=0;
    draw();dialog.showModal();area.querySelector('input').focus();
  }
  function highlight(){
    msg.textContent='Arraste para selecionar · Tab e Enter para navegar';
    const [a,b,d,e]=range();
    dialog.querySelector('#grid-ref').textContent=ref(a,b)+(a===d&&b===e?'':'–'+ref(d,e));
    dialog.querySelector('#grid-size').textContent=s.h.length+' × '+s.w.length;
    dialog.querySelector('[data-op=header]').setAttribute('aria-pressed',String(!!s.header));
    const v=s.rows[r][c];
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
      el.value=v.text;el.oninput=()=>v.text=el.value;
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
    if(!area.contains(e.target)||e.isComposing)return;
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
    if(!area.contains(e.target)||!/[\t\n]/.test(raw))return;
    e.preventDefault();
    const rows=raw.split('\n').map(line=>line.split('\t'));
    const h=r+rows.length,w=c+rows.reduce((max,row)=>Math.max(max,row.length),0);
    if(h>limit||w>limit)return msg.textContent='A colagem excede 50 × 50.';
    if(s.spans.some(a=>overlaps(a,[r,c,h-1,w-1])))return msg.textContent='Separe as células antes de colar.';
    while(s.w.length<w){s.w.push(120);s.rows.forEach(row=>row.push(cell()))}
    while(s.h.length<h){s.h.push(36);s.rows.push(s.w.map(cell))}
    rows.forEach((row,i)=>row.forEach((text,j)=>s.rows[r+i][c+j].text=text));
    draw();area.querySelector('input.anchor')?.focus();
  };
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
  return {valid,paint,mount};
})();
