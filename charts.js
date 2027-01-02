// Linked charts store original coordinates. Projection and formula evaluation belong to Sheets.
const TreeCharts=(()=>{
  const defaults=['#64d9ae','#87afff','#ffc478','#c7a0fc','#f88fa4','#6ee1ed'];
  const types={columns:'Colunas',line:'Linhas',ring:'Rosca',bars:'Barras',pie:'Pizza',area:'Área',stack:'Empilhado',percent:'100%',combo:'Combinado',scatter:'Dispersão'};
  const exactNumber=new Intl.NumberFormat('pt-BR',{maximumSignificantDigits:17});
  const exact=(point,j)=>exactNumber.format(point.values[j]);
  const number=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3,notation:'compact'});
  const panel=document.createElement('dialog');
  panel.id='chart-editor';
  panel.innerHTML=`<form>
    <header><strong>Gráfico</strong><button type="button" aria-label="Fechar">×</button></header>
    <nav></nav>
    <canvas width="880" height="540" role="img"></canvas>
    <input maxlength="80" aria-label="Título do gráfico" placeholder="Título do gráfico">
    <div class="chart-tabs" role="group" aria-label="Configurar gráfico">
      <button type="button" data-chart-tab="data">Dados</button>
      <button type="button" data-chart-tab="look">Aparência</button>
      <button type="button" data-chart-tab="values">Valores</button>
    </div>
    <div id="chart-settings">
      <section data-view="data">
        <div id="chart-detection">
          <button type="button" id="chart-auto" title="Detectar rótulos e cabeçalhos pelo intervalo">Auto</button>
          <label><input type="checkbox"> Rótulos <span></span></label>
          <label><input type="checkbox"> Cabeçalho <span></span></label>
        </div>
        <label>Intervalo<input id="chart-range" placeholder="Tabela inteira · A1:C8"></label>
        <label><input id="chart-transpose" type="checkbox"> Inverter linhas e colunas</label>
        <div id="chart-series"></div>
      </section>
      <section data-view="look" hidden>
        <div id="chart-colors"></div>
        <div id="chart-palettes"></div>
        <label>Legenda<select id="chart-legend"><option value="top">Acima / direita</option><option value="bottom">Abaixo / esquerda</option><option value="none">Oculta</option></select></label>
        <label>Eixo<input type="number" step="any" id="chart-min" placeholder="Mínimo"><input type="number" step="any" id="chart-max" placeholder="Máximo"></label>
      </section>
      <section data-view="values" hidden>
        <label><input type="checkbox" id="chart-values"> Rótulos de dados</label>
        <label><input type="checkbox" id="chart-exact"> Valores exatos no gráfico</label>
        <p>Em pizza, rosca e empilhado de 100%, os rótulos mostram porcentagens. Ative valores exatos para ver os números de origem.</p>
      </section>
    </div>
    <footer><small></small><button type="submit">Inserir</button></footer>
  </form>`;
  document.body.append(panel);
  const find=s=>panel.querySelector(s);
  function chartTab(key){
    for(const b of panel.querySelectorAll('[data-chart-tab]'))b.setAttribute('aria-pressed',String(b.dataset.chartTab===key));
    for(const section of panel.querySelectorAll('[data-view]'))section.hidden=section.dataset.view!==key;
    find('#chart-settings').scrollTop=0;
  }
  for(const b of panel.querySelectorAll('[data-chart-tab]'))b.onclick=()=>chartTab(b.dataset.chartTab);
  const [title,labels,header]=panel.querySelectorAll('input');
  const icons={
    pie:'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8z',
    bars:'M3 4h13v3H3zM3 11h18v3H3zM3 18h10v3H3z',
    area:'M2 20V14l7-7 5 4 8-8v17z',stack:'M4 20V8h6v12zM4 13h6M14 20V3h6v17zM14 10h6',
    percent:'M4 20V4h6v16zM4 14h6M14 20V4h6v16zM14 9h6',
    scatter:'M4 14h2v2H4zM9 8h2v2H9zM13 13h2v2h-2zM18 4h2v2h-2z',
    combo:'M3 20v-6h4v6zm7 0V9h4v11zm7 0v-9h4v9zM2 10l9-6 7 2 4-4',
    columns:'M4 19V9h3v10zm7 0V3h3v16zm7 0v-6h3v6z',line:'M2 18l7-9 5 4 8-10',ring:'M12 3a9 9 0 1 0 9 9h-9zM15 2v7h7a9 9 0 0 0-7-7z'};
  for(const [key,label] of Object.entries(types)){
    const button=document.createElement('button');
    button.type='button';button.dataset.type=key;
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(icons[key]||icons.columns)+'"/></svg>'+label;
    find('nav').append(button);
  }
  find('header button').onclick=()=>panel.close();
  panel.addEventListener('keydown',e=>e.stopPropagation());

  function layout(grid,config){
    const transpose=!!config.transpose;
    const flip=matrix=>matrix[0].map((_,j)=>matrix.map(row=>row[j]));
    const raw=transpose?flip(grid.raw):grid.raw,text=transpose?flip(grid.text):grid.text;
    const rows=transpose?grid.cols:grid.rows,cols=transpose?grid.rows:grid.cols;
    const range=config.range||[0,0,49,49];
    const [a,b,d,f]=transpose?[range[1],range[0],range[3],range[2]]:range;
    return {raw,text,rows,cols,a,b,d,f,transpose};
  }
  function detect(grid,config){
    const {raw,text,rows,cols,a,b,d,f,transpose}=layout(grid,config);
    const xs=cols.filter(j=>j>=b&&j<=f);
    const body=rows.filter(i=>i>a&&i<=d);
    const number=(i,j)=>Number.isFinite(raw[i][j]);
    const filled=(i,j)=>!!text[i]?.[j]?.trim();
    const metrics=xs.filter(j=>body.some(i=>number(i,j)));
    // A numeric first observation is data, even when the table has a styled header.
    const header=metrics.some(j=>filled(a,j)&&!number(a,j))&&
      !metrics.some(j=>number(a,j));
    const ys=rows.filter(i=>i>=a+Number(header)&&i<=d);
    const values=ys.filter(i=>filled(i,b));
    const key=header?text[a][b].trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''):'';
    const category=/^(ano|mes|dia|data|semana|trimestre|periodo|hora|id|codigo|categoria|produto|nome|item|year|month|date|x)$/.test(key);
    const years=values.length>=2&&values.every(i=>Number.isInteger(raw[i][b])&&raw[i][b]>=1900&&raw[i][b]<=2100);
    const other=xs.some(j=>j!==b&&ys.some(i=>number(i,j)));
    const labels=xs.includes(b)&&other&&values.length>0&&(config.type==='scatter'||category||
      (years&&!key)||values.every(i=>!number(i,b)));
    return {header,labels};
  }
  function data(config,cache){
    if(config.range!=null&&(!Array.isArray(config.range)||config.range.length!==4||!config.range.every(Number.isInteger)))
      return {error:'Intervalo inválido'};
    const source=nodes[config.source];
    if(!source?.sheet)return {error:'Tabela de origem indisponível'};
    const grid=Sheets.chartGrid(source.sheet,cache);
    if(!grid)return {error:'Tabela inválida'};
    const {raw,text,rows,cols,a,b,d,f,transpose}=layout(grid,config);
    const ys=rows.filter(i=>i>=a&&i<=d&&!(config.header&&i===a));
    const numericCols=raw[0].map((_,j)=>j).filter(j=>j>=b+Number(!!config.labels)&&j<=f&&
      raw.some((line,i)=>i>=a+Number(!!config.header)&&i<=d&&Number.isFinite(line[j])));
    const name=j=>config.aliases?.[j]||(config.header&&text[a]?.[j])||'Série '+(numericCols.indexOf(j)+1);
    const available=numericCols.map(j=>({j,name:name(j),hidden:!cols.includes(j)}));
    const fail=error=>({error,available});
    const round=['ring','pie'].includes(config.type);
    const order=Array.isArray(config.order)?config.order:numericCols;
    const active=order.filter(j=>numericCols.includes(j));
    const chosen=round?[config.metric??active.find(j=>cols.includes(j))]:active;
    if(round&&chosen[0]!=null&&!cols.includes(chosen[0]))return fail('Série oculta · reexiba a coluna ou escolha outra série');
    const series=chosen.filter(j=>cols.includes(j)&&ys.some(i=>Number.isFinite(raw[i][j])));
    if(!series.length)return fail('Selecione dados numéricos visíveis');
    const names=series.map(name);
    const points=ys.map(i=>({
      row:i,label:config.labels?text[i][b]||String(i+1):String(i+1),
      values:series.map(j=>Number.isFinite(raw[i][j])?raw[i][j]:null),
      display:series.map(j=>text[i][j]),
      cells:series.map(j=>transpose?[j,i]:[i,j])
    })).filter(p=>p.values.some(v=>v!==null));
    if(round&&(points.some(p=>p.values[0]<0)||!points.some(p=>p.values[0]>0)))
      return fail('Use valores não negativos com total positivo');
    if(config.type==='scatter'&&(!config.labels||points.some(p=>!Number.isFinite(raw[p.row][b]))))
      return fail('Use números na primeira coluna e ative os rótulos');
    if(config.type==='scatter')for(const p of points)p.x=raw[p.row][b];
    if(config.type==='percent'&&points.some(p=>p.values.some(v=>v<0)))return fail('Use valores não negativos para empilhar em 100%');
    if(config.min!=null&&config.max!=null&&config.max<=config.min)return fail('O máximo deve ser maior que o mínimo');
    const numericRows=raw.map((_,i)=>i).filter(i=>i>=a+Number(!!config.header)&&i<=d&&Number.isFinite(raw[i][series[0]]));
    const entries=round?points.map(p=>({key:(transpose?'c':'r')+p.row,name:p.label,rank:numericRows.indexOf(p.row)})):
      series.map((j,i)=>({key:(transpose?'r':'c')+j,name:names[i],rank:numericCols.indexOf(j)}));
    return {names,points,entries,available,series,round};
  }
  // Spread extra hues around the wheel while keeping the original six colors.
  for(let i=defaults.length;i<50;i++){
    const h=i*137.508/60;
    const channels=[0,4,2].map(offset=>{
      const k=(offset+h)%6;
      return Math.round(255*(.65-.3*Math.max(-1,Math.min(k-1,3-k,1))));
    });
    defaults.push('#'+channels.map(c=>c.toString(16).padStart(2,'0')).join(''));
  }
  function colorOf(config,entry,style){
    return config.colors?.[entry.key]??(entry.rank===0&&style?.bar||defaults[entry.rank%defaults.length]);
  }
  const first=document.getElementById('node-bar-color');
  const buttons=[first];
  for(let i=2;i<=6;i++){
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
  const shortcut=document.createElement('button');
  shortcut.type='button';shortcut.className='tb-btn';shortcut.id='chart-tools';
  shortcut.title='Editar dados e aparência';shortcut.setAttribute('aria-label',shortcut.title);
  shortcut.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6h20M2 12h20M2 18h20"/><path stroke-width="4" d="M7 3v6M16 9v6M9 15v6"/></svg>';
  shortcut.style.display='none';buttons.at(-1).parentElement.after(shortcut);
  const valuesButton=document.createElement('button');
  valuesButton.type='button';
  valuesButton.id='chart-show-values';
  valuesButton.className='tb-btn';
  valuesButton.innerHTML=PalmUI.icon('chart');
  valuesButton.title='Mostrar ou ocultar valores exatos';
  valuesButton.setAttribute('aria-label',valuesButton.title);
  valuesButton.style.display='none';
  shortcut.before(valuesButton);
  valuesButton.onclick=()=>{
    const n=nodes[[...selectedNodeIds][0]];
    if(!n?.chart)return;
    saveUndo();
    n.chart.exact=!n.chart.exact;
    n.chart.values=n.chart.exact;
    render(document.getElementById(n.id).querySelector('.tree-chart'),n.chart,undefined,n);
    scheduleDraft();
  };
  shortcut.onclick=()=>{
    const item=nodes[[...selectedNodeIds][0]];
    if(!item?.chart)return;
    open(null,null,item);chartTab('data');find('#chart-range').focus();
  };
  function syncButtons(n){
    valuesButton.setAttribute('aria-pressed',String(!!n?.chart?.exact));
    valuesButton.style.display=shortcut.style.display=n?.chart?'flex':'none';
    const entries=entriesOf(n);
    buttons.forEach((btn,i)=>{
      const entry=entries?.[i];
      if(i)btn.parentElement.style.display=entry?'flex':'none';
      if(!entry&&i)return;
      const name=['pie','ring'].includes(n?.chart?.type)?'Fatia':'Série';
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
      const len=style.highlight||style.underline||style.strike?Math.min(width,ctx.measureText(text).width):0;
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
    if(model.error){ctx.canvas.hits=[];label(model.error,220,145,400,'#ffc478',13,'center');finish();return}
    const {names,points}=model;
    const interactive=ctx.canvas.classList.contains('tree-chart');
    if(interactive)ctx.canvas.hits=[];
    const matrix=interactive&&ctx.getTransform();
    function hit(p,j,x,y,width,height,test){
      if(!interactive)return;
      const [i,k]=p.cells[j];
      const pos=matrix.transformPoint({x,y});
      ctx.canvas.hits.push({i,k,series:model.round?points.indexOf(p):j,
        point:p,index:j,x:pos.x,y:pos.y,w:width*matrix.a,h:height*matrix.d,
        test:test?((x,y)=>test(matrix.inverse().transformPoint({x,y}))):null});
    }
    const dot=(x,y,r,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    const valueText=(p,j)=>config.exact?exact(p,j):p.display[j];
    const legend=config.legend||'top',show=config.values??(names.length===1&&points.length<=8);
    if(model.round){
      const total=points.reduce((sum,p)=>sum+p.values[0],0);
      let start=-Math.PI/2;
      const pie=config.type==='pie',cx=legend==='none'?220:legend==='bottom'?316:121;
      const lx=cx>220?20:242;
      points.forEach((p,i)=>{
        const begin=start,end=start+2*Math.PI*p.values[0]/total,mid=(begin+end)/2;
        ctx.beginPath();
        if(pie)ctx.moveTo(cx,150);
        ctx.arc(cx,150,pie?92:78,begin,end);
        if(pie){ctx.fillStyle=palette[i];ctx.fill()}
        else{ctx.strokeStyle=palette[i];ctx.lineWidth=28;ctx.stroke()}
        const percent=Math.round(p.values[0]*1000/total)/10+'%';
        if(config.values&&end-begin>.29)label(config.exact?exact(p,0):percent,cx+Math.cos(mid)*(pie?62:78),154+Math.sin(mid)*(pie?62:78),40,'#161b26',10,'center');
        const x=cx+Math.cos(mid)*78,y=150+Math.sin(mid)*78;
        hit(p,0,x-6,y-6,12,12,pt=>{
          const r=Math.hypot(pt.x-cx,pt.y-150);
          let angle=Math.atan2(pt.y-150,pt.x-cx);
          if(angle< -Math.PI/2)angle+=2*Math.PI;
          return r<=92&&(pie||r>=64)&&angle>=begin&&angle<end;
        });
        start=end;
        if(i<8&&legend!=='none'){
          dot(lx,64+23*i,4,palette[i]);label(p.label,lx+10,68+23*i,106);
          label(config.exact?exact(p,0):percent,lx+179,68+23*i,55,'#eef1ff',11,'right');
        }
      });
      if(points.length>8&&legend!=='none')label('+'+(points.length-8)+' categorias',lx,252,180);
      if(!pie){
        label(config.exact?exactNumber.format(total):number.format(total),cx,151,107,'#fff',19,'center');
        label(names[0],cx,171,98,'#b6bcd0',11,'center');
      }
    }else{
      const type=config.type,stack=type==='stack'||type==='percent',horizontal=type==='bars';
      // Reserve up to three rows. All series remain available in the editor.
      const slots=names.length>12?[...names.slice(0,11),'+'+(names.length-11)]:names;
      const columns=Math.ceil(slots.length/Math.ceil(slots.length/4));
      const extra=(Math.ceil(slots.length/columns)-1)*16;
      if(legend!=='none')slots.forEach((name,i)=>{
        const x=22+i%columns*405/columns,y=(legend==='bottom'?255-extra:50)+Math.floor(i/columns)*16;
        if(i<11||names.length<=12)dot(x,y,4,palette[i]);
        label(name,x+10,y+4,405/columns-20);
      });
      const top=legend==='top'?76+extra:56,bottom=legend==='bottom'?216-extra:227,H=bottom-top;
      const totals=points.map(p=>[p.values.reduce((s,v)=>s+Math.min(0,v),0),p.values.reduce((s,v)=>s+Math.max(0,v),0)]);
      const values=stack?totals.flat():points.flatMap(p=>p.values).filter(Number.isFinite);
      const lo=type==='percent'?0:config.min??Math.min(0,...values);
      const high=type==='percent'?100:config.max??Math.max(0,...values);
      const hi=high>lo?high:lo+1;
      const ratio=v=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
      const py=v=>bottom-ratio(v)*H,step=365/points.length;
      const xx=points.map(p=>p.x),xmin=Math.min(...xx),xmax=Math.max(...xx);
      const px=i=>type==='scatter'?64+(xmax===xmin ? .5:(xx[i]-xmin)/(xmax-xmin))*350:57+(i+.5)*step;
      for(let k=0;k<=4;k++){
        const v=lo+(hi-lo)*k/4,txt=number.format(v)+(type==='percent'?'%':'');
        if(horizontal){
          label(txt,80+82*k,bottom+17,47,'#adb3c7',10,'center');
          ctx.fillStyle='#353847';ctx.fillRect(80+82*k,top,1,H);
        }else{
          label(txt,49,py(v)+4,42,'#adb3c7',10,'right');
          ctx.fillStyle='#353847';ctx.fillRect(57,py(v),365,1);
          if(type==='scatter')label(number.format(xmin+(xmax-xmin)*k/4),64+87.5*k,bottom+19,60,'#bdc3d8',10,'center');
        }
      }
      const stride=Math.ceil(points.length/7);
      points.forEach((p,i)=>{
        if(i%stride||type==='scatter')return;
        if(horizontal)label(p.label,73,top+(i+.5)*H/points.length+3,62,'#bdc3d8',10,'right');
        else label(p.label,px(i),bottom+18,Math.min(75,step*stride-3),'#bdc3d8',10,'center');
      });
      const accum=points.map(()=>[0,0]);
      names.forEach((_,j)=>{
        const color=palette[j],bw=step*.76/(stack?1:names.length);
        let prev;
        points.forEach((p,i)=>{
          let v=p.values[j];
          if(v===null){prev=null;return}
          if(type==='percent')v=100*v/(totals[i][1]||1);
          const sign=Number(v>=0),base=stack?accum[i][sign]:0;
          if(stack)accum[i][sign]+=v;
          let x=px(i),y=py(base+v);
          if(horizontal){
            const height=H/points.length*.77/names.length;
            const left=80+328*Math.min(ratio(0),ratio(v)),width=328*Math.abs(ratio(v)-ratio(0));
            y=top+(i+.12)*H/points.length+j*height;
            ctx.fillStyle=color;ctx.fillRect(left,y,width,height*.9);
            hit(p,j,left,y,Math.max(width,4),height);
            if(show){
              const outside=left+width<342;
              label(valueText(p,j),left+width+(outside?4:-4),y+height/2+3,64,outside?'#fff':'#151924',10,outside?'left':'right');
            }
            return;
          }
          if(['line','area','scatter'].includes(type)||type==='combo'&&j===names.length-1){
            if(prev&&type!=='scatter'){
              ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(x,y);
              ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.stroke();
              if(type==='area'){
                ctx.lineTo(x,py(0));ctx.lineTo(prev[0],py(0));ctx.closePath();
                ctx.save();ctx.globalAlpha=.27;ctx.fillStyle=color;ctx.fill();ctx.restore();
              }
            }
            dot(x,y,3.6,color);prev=[x,y];hit(p,j,x-7,y-7,14,14);
          }else{
            const width=Math.min(46,bw*.91),height=Math.abs(y-py(base));
            if(!stack)x+=(j-(names.length-1)/2)*bw;
            ctx.fillStyle=color;ctx.beginPath();
            ctx.roundRect(x-width/2,Math.min(y,py(base)),width,height,stack?0:3);ctx.fill();
            hit(p,j,x-width/2,Math.min(y,py(base)),width,Math.max(height,3));
          }
          if(show){
            const text=type==='percent'&&!config.exact?Math.round(v)+'%':valueText(p,j);
            const ty=stack?(y+py(base))/2+3:y-6;
            label(text,x,ty,Math.max(8,bw-1),stack?'#151924':'#e5e8f4',10,'center');
          }
        });
      });
    }
    finish();
  }
  function render(canvas,config,cache,style,dataOnly=false){
    const model=data(config,cache);
    // Re-evaluate dependencies first. An edit outside a chart's range may still
    // change its formulas, labels or filter. Skip painting only an identical model.
    if(dataOnly&&canvas.chartModel&&JSON.stringify(canvas.chartModel)===JSON.stringify(model))return canvas.chartModel;
    canvas.chartModel=model;
    if(style?.id&&selectedNodeIds.size===1&&selectedNodeIds.has(style.id)&&canvas.classList.contains('tree-chart'))syncButtons(style);
    draw(canvas.getContext('2d'),config,model,0,0,canvas.width,canvas.height,style);
    const summary=model.error||model.points.map(p=>p.label+' · '+p.display.join(' / ')).join('\n');
    canvas.setAttribute('aria-label',(config.title||types[config.type])+' · '+summary);
    canvas.removeAttribute('title');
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
    const address=find('#chart-range'),seriesBox=find('#chart-series'),legend=find('#chart-legend');
    const palettes=[defaults,['#6cc8fd','#5465ff','#ad92ff','#ff8bc7','#fada88'],['#8ce2af','#2eaa95','#f1b662','#f47e60','#c56586']];
    const sheet=nodes[draft.source]?.sheet;
    const name=j=>(j>=26?'A':'')+String.fromCharCode(65+j%26);
    const addressOf=(i,j)=>name(j)+(i+1);
    const initial=draft.range;
    address.value=initial?addressOf(initial[0],initial[1])+':'+addressOf(initial[2],initial[3]):'';
    find('#chart-transpose').checked=!!draft.transpose;
    find('#chart-values').checked=draft.values??false;
    legend.value=draft.legend||'top';
    for(const key of ['min','max'])find('#chart-'+key).value=draft[key]??'';
    const cache=new Map();
    function resetSeries(){delete draft.metric;delete draft.order;delete draft.aliases}
    function seriesControls(model){
      const scroll=seriesBox.scrollTop;
      seriesBox.replaceChildren();
      const ring=['ring','pie'].includes(draft.type);
      const options=model.available||[];
      const rows=draft.order||options.filter(s=>!s.hidden).map(s=>s.j);
      if(ring){
        const select=document.createElement('select');select.setAttribute('aria-label','Série do gráfico');
        options.forEach(s=>select.add(new Option(s.name+(s.hidden?' · oculta':''),s.j)));
        select.value=String(draft.metric??model.series?.[0]);
        select.oninput=e=>{e.stopPropagation();draft.metric=+select.value;refresh()};
        seriesBox.append(select);
      }else{
        const ordered=[...options].sort((a,b)=>(rows.includes(a.j)?rows.indexOf(a.j):99)-(rows.includes(b.j)?rows.indexOf(b.j):99));
        for(const opt of ordered){
          const row=document.createElement('div'),check=document.createElement('input'),alias=document.createElement('input');
          check.type='checkbox';check.checked=rows.includes(opt.j);
          check.disabled=opt.hidden;
          check.title=opt.hidden?'Coluna oculta':'Mostrar série';
          check.oninput=e=>{
            e.stopPropagation();
            draft.order=check.checked?[...rows,opt.j]:rows.filter(j=>j!==opt.j);refresh();
          };
          alias.value=opt.name;alias.maxLength=40;alias.setAttribute('aria-label','Nome da série '+opt.name);
          alias.oninput=e=>{
            e.stopPropagation();(draft.aliases??={})[opt.j]=alias.value;
            render(find('canvas'),draft,cache,item||defaultText);
          };
          row.append(check,alias);
          for(const delta of [-1,1]){
            const button=document.createElement('button'),at=rows.indexOf(opt.j);
            button.type='button';PalmUI.replace(button,delta<0?'up':'down',delta<0?'Subir série':'Descer série');
            button.disabled=!check.checked||at+delta<0||at+delta>=rows.length;
            button.onclick=()=>{
              const order=rows.slice();
              [order[at],order[at+delta]]=[order[at+delta],order[at]];
              draft.order=order;refresh();
            };
            row.append(button);
          }
          seriesBox.append(row);
        }
        seriesBox.scrollTop=scroll;
      }
    }
    find('#chart-palettes').replaceChildren();
    palettes.forEach((list,i)=>{
      const btn=document.createElement('button');btn.type='button';btn.title='Paleta '+(i+1);
      btn.style.background='linear-gradient(90deg,'+list.slice(0,6).join(',')+')';
      function recolor(){
        const colors={...draft.colors};
        find('canvas').chartModel.entries?.forEach((e,k)=>colors[e.key]=list[k%list.length]);
        return colors;
      }
      btn.onmouseenter=()=>render(find('canvas'),{...draft,colors:recolor()},cache,item||defaultText);
      btn.onmouseleave=()=>render(find('canvas'),draft,cache,item||defaultText);
      btn.onclick=()=>{draft.colors=recolor();refresh()};
      find('#chart-palettes').append(btn);
    });
    function readControls(){
      draft.transpose=find('#chart-transpose').checked;
      draft.legend=legend.value;
      for(const key of ['min','max']){
        const input=find('#chart-'+key);
        if(input.value==='')delete draft[key];else draft[key]=input.valueAsNumber;
      }
      if(!address.value.trim()){draft.range=null;return true}
      const m=address.value.trim().toUpperCase().match(/^([A-Z]{1,2})([1-9]\d?):([A-Z]{1,2})([1-9]\d?)$/);
      if(!m||!sheet)return false;
      const col=str=>sheet.w.findIndex((_,j)=>name(j)===str);
      const [a,b,d,f]=[+m[2]-1,col(m[1]),+m[4]-1,col(m[3])];
      if(b<0||d<a||f<b||d>=sheet.h.length)return false;
      draft.range=[a,b,d,f];return true;
    }
    let automatic=!item;
    const auto=find('#chart-auto');
    auto.onclick=()=>{automatic=true;refresh()};
    function refresh(){
      if(!readControls()){submit.disabled=true;find('small').textContent='Intervalo inválido · use A1:C8';return}
      const grid=sheet&&Sheets.chartGrid(sheet,cache);
      if(grid&&automatic){
        const guess=detect(grid,draft);
        if(guess.labels!==draft.labels||guess.header!==draft.header)resetSeries();
        labels.checked=guess.labels;header.checked=guess.header;
      }
      auto.setAttribute('aria-pressed',String(automatic));
      labels.parentElement.querySelector('span').textContent=draft.transpose?'1ª linha':'1ª coluna';
      header.parentElement.querySelector('span').textContent=draft.transpose?'1ª coluna':'1ª linha';
      Object.assign(draft,{title:title.value.trim(),labels:labels.checked,header:header.checked});
      for(const btn of panel.querySelectorAll('nav button'))btn.setAttribute('aria-pressed',String(btn.dataset.type===draft.type));
      const model=render(find('canvas'),draft,cache,item||defaultText);
      seriesControls(model);
      if(model.round&&draft.metric==null)draft.metric=model.series[0];
      find('#chart-exact').checked=!!draft.exact;
      find('#chart-values').checked=draft.values??(model.round?false:model.names?.length===1&&model.points?.length<=8);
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
      find('small').textContent=model.error|| (model.round?model.names[0]:model.names.length+(model.names.length===1?' série':' séries'))+' · '+model.points.length+(model.points.length===1?' categoria':' categorias');
    }
    for(const btn of panel.querySelectorAll('nav button')){
      btn.onmouseenter=()=>render(find('canvas'),{...draft,type:btn.dataset.type},cache,item||defaultText);
      btn.onmouseleave=()=>render(find('canvas'),draft,cache,item||defaultText);
    }
    find('nav').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn){draft.type=btn.dataset.type;refresh()}
    };
    panel.oninput=e=>{
      if(e.target===labels||e.target===header)automatic=false;
      if([address,labels,header,find('#chart-transpose')].includes(e.target))resetSeries();
      if(e.target===find('#chart-values')||e.target===find('#chart-exact')){
        draft.values=e.target.checked;
        draft.exact=e.target.id==='chart-exact'&&draft.values;
      }
      refresh();
    };
    chartTab('data');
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
  const tip=document.createElement('div');
  tip.id='chart-hover';tip.hidden=true;document.body.append(tip);
  let hovered;
  function unmark(){
    hovered=null;
    tip.hidden=true;
    document.querySelectorAll('.chart-point,.linked-cell').forEach(el=>el.remove());
  }
  function highlight(canvas,hit){
    const marker=document.createElement('i');marker.className='chart-point';
    marker.style.left=(hit.x+hit.w/2)/canvas.width*100+'%';
    marker.style.top=(hit.y+hit.h/2)/canvas.height*100+'%';
    canvas.parentElement.append(marker);
  }
  function fromCell(id,i,j){
    if(hovered?.id===id&&hovered.i===i&&hovered.j===j)return;
    unmark();hovered={id,i,j};
    for(const canvas of document.querySelectorAll('.tree-chart')){
      if(nodes[canvas.parentElement.id]?.chart?.source!==id)continue;
      const hit=canvas.hits?.find(h=>h.i===i&&h.k===j);
      if(hit)highlight(canvas,hit);
    }
  }
  function bindPlot(canvas,n){
    const pick=e=>{
      const x=e.offsetX*canvas.width/canvas.clientWidth,y=e.offsetY*canvas.height/canvas.clientHeight;
      return canvas.hits?.findLast(h=>h.test?h.test(x,y):x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);
    };
    canvas.onmousemove=e=>{
      if(e.buttons||currentTool!=='select')return;
      const hit=pick(e);unmark();if(!hit)return;
      const {point,index}=hit;
      const heading=document.createElement('strong');
      heading.textContent=point.label;
      tip.replaceChildren(heading);
      canvas.chartModel.names.forEach((name,j)=>{
        if(point.values[j]===null)return;
        const row=document.createElement('div'),value=document.createElement('b');
        const raw=exact(point,j),formatted=point.display[j];
        value.textContent=formatted&&formatted!==raw?formatted+' ('+raw+')':raw;
        row.append(name,value);
        if(index===j)row.className='current';
        tip.append(row);
      });
      tip.hidden=false;
      tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-6,e.clientX+14))+'px';
      tip.style.top=Math.max(4,e.clientY-tip.offsetHeight-10)+'px';
      Sheets.markLinked(n.chart.source,hit.i,hit.k);
      highlight(canvas,hit);
    };
    canvas.onmouseleave=unmark;
    canvas.onmousedown=unmark;
    canvas.onclick=e=>{
      if(e.detail!==1||currentTool!=='select')return;
      const hit=pick(e);
      if(!hit)return;
      canvas.onmousemove(e);
      const button=buttons[hit.series];
      if(button)button.animate([{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:300});
    };
    canvas.ondblclick=e=>{
      e.stopPropagation();if(currentTool!=='select')return;
      const hit=pick(e);unmark();open(null,null,n);
      if(hit){chartTab('look');find('#chart-colors').children[hit.series]?.querySelector('input').focus()}
      else title.focus();
    };
  }
  function mount(el,n,cache){
    const canvas=document.createElement('canvas');
    canvas.className='tree-chart';canvas.width=880;canvas.height=540;canvas.setAttribute('role','img');
    bindPlot(canvas,n);
    el.append(canvas);render(canvas,n.chart,cache,n);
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
    for(const [row,at,remove] of changes){
      if(row!==!!config.transpose)continue;
      const move=i=>remove&&i===at?-1:i>=at?i+(remove?-1:1):i;
      if(config.metric!=null)config.metric=move(config.metric);
      if(Array.isArray(config.order))config.order=config.order.map(move).filter(i=>i>=0);
      if(config.aliases)config.aliases=Object.fromEntries(Object.entries(config.aliases).map(([k,v])=>[move(+k),v]).filter(([k])=>k>=0));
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
  return {mount,open,shift,render,resize,preview,fromCell,unmark,syncButtons,setColor,previewColor,typeName:key=>types[key],paint:(ctx,n,...rect)=>draw(ctx,n.chart,data(n.chart),...rect,n)};
})();
