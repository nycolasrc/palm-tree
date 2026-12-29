const Tasks=(()=>{
  const eligible=n=>n&&!n.sheet&&(n.figure==='sticky'||(!n.figure&&n.type!=='junction'));
  const valid=n=>eligible(n)&&Array.isArray(n.tasks)&&n.tasks.every(t=>t&&typeof t.text==='string'&&typeof t.done==='boolean');
  function refresh(n,focus){
    renderNode(n.id);
    if(focus!=null)document.getElementById(n.id).querySelectorAll('.task-label')[focus]?.focus();
    syncFrames();renderWires();scheduleDraft();
  }
  function add(n,index,record=true){
    if(record)saveUndo();
    if(!valid(n))n.tasks=[];
    const next=index??n.tasks.length;
    n.tasks.splice(next,0,{text:'',done:false});
    refresh(n,next);
  }
  document.getElementById('add-task').onclick=()=>{
    let n=selectedNodeIds.size===1&&nodes[[...selectedNodeIds][0]];
    const create=!eligible(n);
    if(create){
      const p=screenToWorld(canvasWrap.clientWidth/2,canvasWrap.clientHeight/2);
      n=nodes[createNode(p.x-110,p.y-50,'Checklist')];
      n.w=220;
      clearSelection();selectNode(n.id);
    }
    add(n,null,!create);
  };
  function mount(el,n){
    if(!valid(n)||!n.tasks.length)return;
    if(!n.figure){
      el.style.minHeight=n.h?n.h+'px':'';
      el.style.height='auto';
    }
    const list=document.createElement('div');
    list.className='task-list';
    el.querySelector('.node-body').append(list);
    for(const name of ['mousedown','dblclick','click','paste','copy','cut'])list.addEventListener(name,e=>e.stopPropagation());
    list.onmousedown=()=>{
      if(!selectedNodeIds.has(n.id)){clearSelection();selectNode(n.id)}
    };
    list.innerHTML='<div class="task-meter"><progress aria-label="Progresso"></progress><span></span><button title="Nova tarefa" aria-label="Nova tarefa"></button></div>';
    list.querySelector('button').onclick=()=>add(n);
    const meter=list.querySelector('progress');
    function count(){
      meter.max=n.tasks.length;meter.value=n.tasks.filter(t=>t.done).length;
      list.querySelector('span').textContent=meter.value+'/'+meter.max;
    }
    count();
    let source=null;
    n.tasks.forEach((task,i)=>{
      const row=document.createElement('div');
      row.className='task-row';
      row.innerHTML='<span draggable="true" title="Arrastar para reordenar"></span><input type="checkbox" aria-label="Concluir tarefa"><textarea rows="1" class="task-label" placeholder="Tarefa" aria-label="Tarefa"></textarea><button title="Excluir tarefa" aria-label="Excluir tarefa"></button>';
      list.append(row);
      const [grip,box,label,del]=row.children;
      box.checked=task.done;
      box.onchange=()=>{saveUndo();task.done=box.checked;count();scheduleDraft()};
      label.value=task.text;
      let editing=false;
      label.onfocus=()=>editing=false;
      label.oninput=()=>{
        if(!editing)saveUndo();
        editing=true;task.text=label.value;renderWires();scheduleDraft();
      };
      label.onkeydown=e=>{
        e.stopPropagation();
        if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();add(n,i+1)}
        if(e.key==='Escape')label.blur();
      };
      del.onclick=()=>{
        saveUndo();n.tasks.splice(i,1);
        if(!n.tasks.length){delete n.tasks;el.style.minHeight=''}
        refresh(n);
      };
      grip.ondragstart=e=>{
        source=i;e.dataTransfer.effectAllowed='move';
        e.dataTransfer.setData('application/x-palm-task',String(i));
      };
      grip.ondragend=()=>source=null;
      row.ondragover=e=>{if(source!==null){e.preventDefault();row.classList.add('task-over')}};
      row.ondragleave=()=>row.classList.remove('task-over');
      row.ondrop=e=>{
        row.classList.remove('task-over');
        if(source===null)return;
        e.preventDefault();e.stopPropagation();
        if(source===i)return;
        saveUndo();n.tasks.splice(i,0,n.tasks.splice(source,1)[0]);refresh(n);
      };
    });
  }
  function paint(ctx,n,el,x,y,w,h,scale,region,ox,oy,zoom){
    const list=el.querySelector('.task-list');
    if(!list||!valid(n))return;
    ctx.save();
    if(region){
      ctx.beginPath();ctx.rect(ox+region.x*zoom,oy+region.y*zoom,region.width*zoom,region.height*zoom);ctx.clip();
    }
    poseCanvas(ctx,n,x+w/2,y+h/2);
    ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.textAlign='left';ctx.textBaseline='middle';
    const ink=getComputedStyle(list).color;
    const accent=getComputedStyle(list).getPropertyValue('--accent').trim();
    function position(item){
      let a=0,b=0;
      while(item&&item!==el){a+=item.offsetLeft;b+=item.offsetTop;item=item.offsetParent}
      return [a,b];
    }
    const bar=list.querySelector('progress'),count=list.querySelector('.task-meter span');
    const [bx,by]=position(bar),[cx,cy]=position(count);
    ctx.fillStyle=ink;ctx.globalAlpha=.15;
    ctx.fillRect(bx,by,bar.offsetWidth,bar.offsetHeight);
    ctx.globalAlpha=1;ctx.fillStyle=accent;
    ctx.fillRect(bx,by,bar.offsetWidth*bar.value/bar.max,bar.offsetHeight);
    ctx.fillStyle=ink;ctx.font='500 10px Poppins,sans-serif';
    ctx.fillText(count.textContent,cx,cy+count.offsetHeight/2);
    list.querySelectorAll('.task-row').forEach((row,i)=>{
      const task=n.tasks[i],field=row.querySelector('textarea'),box=row.querySelector('input');
      const [left,top]=position(field),[a,b]=position(box),style=getComputedStyle(field);
      const lineHeight=parseFloat(style.lineHeight)||18;
      ctx.save();
      ctx.strokeStyle=task.done?accent:ink;
      ctx.lineWidth=1.4;
      ctx.strokeRect(a+1,b+1,13,13);
      if(task.done){
        ctx.fillStyle=accent;ctx.fillRect(a+1,b+1,13,13);
        ctx.strokeStyle='#153528';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(a+4,b+7);ctx.lineTo(a+7,b+10);ctx.lineTo(a+12,b+4);ctx.stroke();
        ctx.globalAlpha=.57;
      }
      ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      ctx.fillStyle=ink;
      let y=top+lineHeight/2;
      function draw(text){
        ctx.fillText(text,left,y);
        if(task.done)ctx.fillRect(left,y,ctx.measureText(text).width,1);
        y+=lineHeight;
      }
      for(const paragraph of task.text.split(/\r?\n/)){
        let line='';
        for(const word of paragraph.match(/\s+|\S+/gu)||[]){
          if(line&&word.trim()&&ctx.measureText(line+word).width>field.clientWidth){
            draw(line.trimEnd());line='';
          }
          for(const ch of word){
            if(line&&ch.trim()&&ctx.measureText(line+ch).width>field.clientWidth){draw(line);line=''}
            line+=ch;
          }
        }
        draw(line.trimEnd());
      }
      ctx.restore();
    });
    ctx.restore();
  }
  return {mount,paint};
})();
