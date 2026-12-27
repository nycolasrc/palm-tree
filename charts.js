// Linked charts store original coordinates. Projection and formula evaluation belong to Sheets.
const TreeCharts=(()=>{
  const defaults=['#64d9ae','#87afff','#ffc478','#c7a0fc','#f88fa4','#6ee1ed'];
  const types={columns:'Colunas',line:'Linhas',ring:'Rosca'};
  const number=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3,notation:'compact'});
  const panel=document.createElement('dialog');
  panel.id='chart-editor';
  panel.innerHTML=`<form>
    <header><strong>Gráfico</strong><button type="button" aria-label="Fechar">×</button></header>
    <nav></nav>
    <canvas width="880" height="540" role="img"></canvas>
    <div id="chart-colors"></div>
    <input maxlength="80" aria-label="Título do gráfico" placeholder="Título do gráfico">
    <label><input type="checkbox"> Primeira coluna como rótulo</label>
    <label><input type="checkbox"> Primeira linha como cabeçalho</label>
    <footer><small></small><button type="submit">Inserir</button></footer>
  </form>`;
  document.body.append(panel);
  const find=s=>panel.querySelector(s);
  const [title,labels,header]=panel.querySelectorAll('input');
  const icons={columns:'M4 19V9h3v10zm7 0V3h3v16zm7 0v-6h3v6z',line:'M2 18l7-9 5 4 8-10',ring:'M12 3a9 9 0 1 0 9 9h-9zM15 2v7h7a9 9 0 0 0-7-7z'};
  for(const [key,label] of Object.entries(types)){
    const button=document.createElement('button');
    button.type='button';button.dataset.type=key;
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'+label;
    find('nav').append(button);
  }
  find('header button').onclick=()=>panel.close();
  panel.addEventListener('keydown',e=>e.stopPropagation());

  function data(config,cache){
    if(config.range!=null&&(!Array.isArray(config.range)||config.range.length!==4||!config.range.every(Number.isInteger)))
      return {error:'Intervalo inválido'};
    const source=nodes[config.source];
    if(!source?.sheet)return {error:'Tabela de origem indisponível'};
    const grid=Sheets.chartGrid(source.sheet,cache);
    if(!grid)return {error:'Tabela inválida'};
    const {raw,text,rows,cols}=grid;
    const [a,b,d,f]=config.range||[0,0,49,49];
    const ys=rows.filter(i=>i>=a&&i<=d&&!(config.header&&i===a));
    const xs=cols.filter(j=>j>=b&&j<=f&&!(config.labels&&j===b));
    const series=xs.filter(j=>ys.some(i=>Number.isFinite(raw[i][j]))).slice(0,config.type==='ring'?1:4);
    if(!series.length)return {error:'Selecione dados numéricos visíveis'};
    const names=series.map(j=>config.header&&text[a]?.[j]||'Série '+(xs.indexOf(j)+1));
    const points=ys.map(i=>({
      row:i,label:config.labels?text[i][b]||String(i+1):String(i+1),
      values:series.map(j=>Number.isFinite(raw[i][j])?raw[i][j]:null),
      display:series.map(j=>text[i][j])
    })).filter(p=>p.values.some(v=>v!==null));
    if(config.type==='ring'&&(points.some(p=>p.values[0]<0)||!points.some(p=>p.values[0]>0)))
      return {error:'A rosca requer valores positivos, sem negativos'};
    // Stable source coordinates keep colors attached across sorting and filtering.
    const numericCols=raw[0].map((_,j)=>j).filter(j=>j>=b+Number(config.labels)&&j<=f&&
      raw.some((line,i)=>i>=a+Number(config.header)&&i<=d&&Number.isFinite(line[j])));
    const numericRows=raw.map((_,i)=>i).filter(i=>i>=a+Number(config.header)&&i<=d&&Number.isFinite(raw[i][series[0]]));
    const entries=config.type==='ring'?points.map(p=>({key:'r'+p.row,name:p.label,rank:numericRows.indexOf(p.row)})):
      series.map((j,i)=>({key:'c'+j,name:names[i],rank:numericCols.indexOf(j)}));
    return {names,points,entries};
  }
  function colorOf(config,entry,style){
    return config.colors?.[entry.key]??(entry.rank===0&&style?.bar||defaults[entry.rank%defaults.length]);
  }
  const first=document.getElementById('node-bar-color');
  const buttons=[first];
  for(let i=2;i<=4;i++){
    const box=first.parentElement.cloneNode(true),btn=box.querySelector('.cp-swatch');
    btn.id='chart-color-'+i;
    box.style.display='none';
    buttons.at(-1).parentElement.after(box);
    buttons.push(btn);
    btn.addEventListener('cp-change',e=>setColor(nodes[[...selectedNodeIds][0]],i-1,e.detail));
  }
  function entriesOf(n){
    return n?.chart&&document.getElementById(n.id)?.querySelector('.tree-chart')?.chartModel?.entries;
  }
  function syncButtons(n){
    const entries=entriesOf(n);
    buttons.forEach((btn,i)=>{
      const entry=entries?.[i];
      if(i)btn.parentElement.style.display=entry?'flex':'none';
      if(!entry&&i)return;
      const name=n?.chart?.type==='ring'?'Fatia':'Série';
      btn.previousElementSibling.textContent=entry?name+' '+(i+1):'Barra';
      btn.title=entry?name+' '+(i+1)+' · '+entry.name:'Cor da Barra';
      btn.setAttribute('aria-label',btn.title);
      if(entry){
        btn.dataset.value=colorOf(n.chart,entry,n);
        btn.style.background=btn.dataset.value;
      }
    });
  }
  function setColor(n,index,color){
    const entry=entriesOf(n)?.[index];
    if(!entry)return;
    (n.chart.colors??={})[entry.key]=color;
    const canvas=document.getElementById(n.id).querySelector('.tree-chart');
    render(canvas,n.chart,undefined,n);scheduleDraft();
  }
  function previewColor(btn,color){
    const index=buttons.indexOf(btn);
    if(index<0)return;
    for(const id of selectedNodeIds){
      const n=nodes[id],entry=entriesOf(n)?.[index];
      if(!entry)continue;
      const canvas=document.getElementById(id).querySelector('.tree-chart');
      const config=color==null?n.chart:{...n.chart,colors:{...n.chart.colors,[entry.key]:color}};
      draw(canvas.getContext('2d'),config,canvas.chartModel,0,0,canvas.width,canvas.height,n);
    }
  }
  function draw(ctx,config,model,x,y,w,h,style={}){
    if(ctx.canvas.classList.contains("tree-chart")||ctx.canvas===find("canvas"))ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(x,y);ctx.scale(w/440,h/270);
    const palette=model.entries?.map(entry=>colorOf(config,entry,style));
    const frame=new Path2D();
    const unit=ctx.canvas===find('canvas')?1:440/Math.max(1,style.w||440);
    frame.roundRect(0,0,440,270,8*unit);
    ctx.clip(frame);
    ctx.fillStyle=style.color||'#20212c';ctx.fillRect(0,0,440,270);
    ctx.save();
    function finish(){
      ctx.restore();
      ctx.strokeStyle=style.border||'#3b4052';ctx.lineWidth=2*unit;ctx.stroke(frame);
      ctx.restore();
    }
    const base=Math.max(6,Number(style.fontSize)||12);
    const label=(value,x,y,width,color='#b6bcd0',size=11,align='left',heading=false)=>{
      const text=String(value).slice(0,80);
      const px=Math.min(heading?34:17,base*size/12)*(style.script ? .75 : 1);
      ctx.save();
      ctx.font=(style.italic?'italic ':'')+(style.bold?'700 ':'500 ')+px+'px '+(style.fontFamily||'Poppins,sans-serif');
      ctx.letterSpacing=(Number(style.letterSpacing)||0)+'px';
      ctx.textAlign=align;
      const len=Math.min(width,ctx.measureText(text).width);
      const left=x-(align==='right'?len:align==='center'?len/2:0);
      y+=style.script==='super'?-3:style.script?3:0;
      if(style.highlight){ctx.fillStyle=style.highlight;ctx.fillRect(left,y-px,len,px*1.25)}
      ctx.fillStyle=style.fontColor||color;ctx.fillText(text,x,y,width);
      if(style.underline)ctx.fillRect(left,y+2,len,1);
      if(style.strike)ctx.fillRect(left,y-px*.32,len,1);
      ctx.restore();
    };
    if(!config.hideTitle){
      const align=style.textAlign||'left';
      const band=Math.max(38,Math.min(56,base*1.25+15))+((style.lineHeight||1.5)-1.5)*8;
      const bottom=style.verticalAlign==='bottom';
      const top=bottom?270-band:0;
      if(style.headerColor){ctx.fillStyle=style.headerColor;ctx.fillRect(0,top,440,band)}
      const offset=style.verticalAlign==='middle'?band/2+Math.min(34,base*1.25)*.35:band-10;
      label(config.title||types[config.type],align==='center'?220:align==='right'?422:18,top+offset,404,'#f1f3fa',15,align,true);
      ctx.translate(0,bottom?0:band);ctx.scale(1,(270-band)/232);ctx.translate(0,-38);
    }else{ctx.scale(1,270/232);ctx.translate(0,-38)}
    if(model.error){label(model.error,220,145,400,'#ffc478',13,'center');finish();return}
    const {names,points}=model;
    const dot=(x,y,r,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    if(config.type==='ring'){
      const total=points.reduce((sum,p)=>sum+p.values[0],0);
      let start=-Math.PI/2;
      points.forEach((p,i)=>{
        const end=start+2*Math.PI*p.values[0]/total;
        ctx.strokeStyle=palette[i];ctx.lineWidth=28;
        ctx.beginPath();ctx.arc(121,150,78,start,end);ctx.stroke();
        start=end;
        if(i<8){
          dot(242,64+23*i,4,palette[i]);
          label(p.label,252,68+23*i,106);
          label(Math.round(p.values[0]*1000/total)/10+'%',421,68+23*i,55,'#eef1ff',11,'right');
        }
      });
      if(points.length>8)label('+'+(points.length-8)+' categorias',242,252,180);
      label(number.format(total),121,151,107,'#fff',19,'center');
      label(names[0],121,171,98,'#b6bcd0',11,'center');
    }else{
      names.forEach((name,i)=>{
        const x=22+i*405/names.length;
        dot(x,50,4,palette[i]);label(name,x+10,54,405/names.length-20);
      });
      const values=points.flatMap(p=>p.values).filter(Number.isFinite);
      const lo=Math.min(0,...values),hi=Math.max(0,...values)||(!lo?1:0);
      const py=v=>227-(v-lo)*151/(hi-lo),step=365/points.length;
      const px=i=>57+(i+.5)*step;
      for(let k=0;k<=4;k++){
        const v=lo+(hi-lo)*k/4;
        label(number.format(v),49,py(v)+4,42,'#adb3c7',10,'right');
        ctx.fillStyle='#353847';ctx.fillRect(57,py(v),365,1);
      }
      ctx.fillStyle='#656b82';ctx.fillRect(57,py(0),365,1);
      points.forEach((p,i)=>{
        if(i%Math.ceil(points.length/7)===0)label(p.label,px(i),250,Math.min(75,step*Math.ceil(points.length/7)-3),'#bdc3d8',10,'center');
      });
      names.forEach((_,j)=>{
        const color=palette[j],bw=step*.76/names.length;
        let prev;
        points.forEach((p,i)=>{
          const v=p.values[j];
          if(v===null){prev=null;return}
          const x=px(i),y=py(v);
          if(config.type==='line'){
            if(prev){
              ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(x,y);
              ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.stroke();
            }
            dot(x,y,3.6,color);prev=[x,y];
          }else{
            const width=Math.min(46,bw*.91);
            ctx.fillStyle=color;ctx.beginPath();
            ctx.roundRect(x+(j-(names.length-1)/2)*bw-width/2,Math.min(y,py(0)),width,Math.abs(y-py(0)),3);
            ctx.fill();
          }
          if(names.length===1&&points.length<=8)label(p.display[j],x,y-6,step-3,'#e5e8f4',10,'center');
        });
      });
    }
    finish();
  }
  function render(canvas,config,cache,style){
    const model=data(config,cache);
    canvas.chartModel=model;
    if(style?.id&&selectedNodeIds.size===1&&selectedNodeIds.has(style.id)&&canvas.classList.contains('tree-chart'))syncButtons(style);
    draw(canvas.getContext('2d'),config,model,0,0,canvas.width,canvas.height,style);
    const summary=model.error||model.points.map(p=>p.label+' · '+p.display.join(' / ')).join('\n');
    canvas.setAttribute('aria-label',(config.title||types[config.type])+' · '+summary);
    canvas.title=summary+'\nDuplo clique para editar';
    return model;
  }
  function open(source,range,item){
    const draft=item?structuredClone(item.chart):{
      source:source.id,range,type:'columns',title:source.sheet.name||'',
      labels:(range?range[3]>range[1]:source.sheet.w.length>1),
      header:!!source.sheet.header&&(!range||range[0]===0)
    };
    title.value=draft.title;labels.checked=draft.labels;header.checked=draft.header;
    const submit=find('[type=submit]');
    submit.textContent=item?'Salvar':'Inserir';
    function refresh(){
      Object.assign(draft,{title:title.value.trim(),labels:labels.checked,header:header.checked});
      for(const btn of panel.querySelectorAll('nav button'))btn.setAttribute('aria-pressed',String(btn.dataset.type===draft.type));
      const model=render(find('canvas'),draft,undefined,item||defaultText);
      const colors=find('#chart-colors');
      colors.replaceChildren();
      for(const entry of model.entries||[]){
        const label=document.createElement('label'),input=document.createElement('input');
        input.type='color';input.value=colorOf(draft,entry,item);
        input.oninput=e=>{
          e.stopPropagation();
          (draft.colors??={})[entry.key]=input.value;
          render(find('canvas'),draft,undefined,item||defaultText);
        };
        label.title=entry.name;
        label.append(input,entry.name);
        colors.append(label);
      }
      submit.disabled=!!model.error;
      find('small').textContent=model.error|| (draft.type==='ring'?'Primeira série numérica':'Até 4 séries')+' · '+model.points.length+' categorias';
    }
    find('nav').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn){draft.type=btn.dataset.type;refresh()}
    };
    panel.oninput=refresh;
    find('form').onsubmit=e=>{
      e.preventDefault();
      if(submit.disabled)return;
      panel.close();saveUndo();
      const below=!item&&document.getElementById(source.id).getBoundingClientRect().right+472*viewScale>innerWidth;
      const id=item?.id||createNode(below?source.x+(source.w-440)/2:source.x+source.w+32,below?source.y+source.h+32:source.y,'Gráfico','','#20212c','#3b4052','#64d9ae',false,true);
      const node=nodes[id];
      if(!item)Object.assign(node,{w:440,h:270});
      node.chart=draft;node.title=draft.title||types[draft.type];
      clearSelection();renderNode(id);selectNode(id);renderWires();syncFrames();scheduleDraft();
    };
    refresh();panel.showModal();
  }
  function mount(el,n){
    const canvas=document.createElement('canvas');
    canvas.className='tree-chart';canvas.width=880;canvas.height=540;canvas.setAttribute('role','img');
    canvas.ondblclick=e=>{e.stopPropagation();if(currentTool==='select')open(null,null,n)};
    el.append(canvas);render(canvas,n.chart,undefined,n);
  }
  function shift(config,changes){
    if(config.colors)for(const [row,at,remove] of changes){
      const shifted={};
      for(const [key,color] of Object.entries(config.colors)){
        const i=Number(key.slice(1));
        if(key[0]!== (row?'r':'c')||i<at)shifted[key]=color;
        else if(!remove||i!==at)shifted[key[0]+(i+(remove?-1:1))]=color;
      }
      config.colors=shifted;
    }
    if(!Array.isArray(config.range))return;
    const r=config.range;
    for(const [row,at,remove] of changes){
      const i=row?0:1;
      if(at<r[i]||(!remove&&at===r[i]))r[i]+=remove?-1:1;
      if(at<=r[i+2])r[i+2]+=remove?-1:1;
    }
  }
  function resize(el,n){
    const canvas=el.querySelector('.tree-chart');
    if(canvas?.chartModel)draw(canvas.getContext('2d'),n.chart,canvas.chartModel,0,0,canvas.width,canvas.height,n);
  }
  function preview(key,value){
    for(const id of selectedNodeIds){
      const n=nodes[id];
      if(!n?.chart)continue;
      const canvas=document.getElementById(id)?.querySelector('.tree-chart');
      if(canvas?.chartModel)draw(canvas.getContext("2d"),n.chart,canvas.chartModel,0,0,canvas.width,canvas.height,value==null?n:{...n,[key]:value});
    }
  }
  return {mount,open,shift,render,resize,preview,syncButtons,setColor,previewColor,typeName:key=>types[key],paint:(ctx,n,...rect)=>draw(ctx,n.chart,data(n.chart),...rect,n)};
})();
