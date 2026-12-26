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
    list.innerHTML='<div class="task-meter"><progress aria-label="Progresso"></progress><span></span><button title="Nova tarefa" aria-label="Nova tarefa">+</button></div>';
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
      row.innerHTML='<span draggable="true" title="Arrastar para reordenar">⠿</span><input type="checkbox" aria-label="Concluir tarefa"><textarea rows="1" class="task-label" placeholder="Tarefa" aria-label="Tarefa"></textarea><button title="Excluir tarefa" aria-label="Excluir tarefa">×</button>';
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
  function paint(ctx,n,el,x,y,w,h,scale){
    const list=el.querySelector('.task-list');
    if(!list||!valid(n))return;
    ctx.save();poseCanvas(ctx,n,x+w/2,y+h/2);ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.fillStyle=getComputedStyle(list).color;ctx.font='12px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
    function position(item){
      let a=0,b=0;
      while(item&&item!==el){a+=item.offsetLeft;b+=item.offsetTop;item=item.offsetParent}
      return [a,b+10];
    }
    ctx.fillText(list.querySelector('span').textContent,...position(list));
    list.querySelectorAll('.task-row').forEach((row,i)=>{
      const task=n.tasks[i];
      ctx.fillText((task.done?'☑ ':'☐ ')+task.text,...position(row),row.offsetWidth);
    });
    ctx.restore();
  }
  return {mount,paint};
})();
