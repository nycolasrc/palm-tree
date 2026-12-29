(()=>{
  const panel=document.querySelector('#parts'), list=panel.querySelector('section');
  const form=panel.querySelector('form'), name=form.querySelector('input'), status=panel.querySelector('output');
  const mime='application/x-palm-component';
  let dragging=null,request=0;
  const scope=panel.querySelector('select');
  scope.onchange=()=>{status.textContent='';refresh().catch(failure)};
  // A separate store keeps large image selections out of the editor's draft.
  async function storage(action,key){
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('palm-components',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('parts',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('parts',action==='getAll'?'readonly':'readwrite');
        const store=tx.objectStore('parts');
        const req=action==='getAll'?store.getAll():store[action](key);
        tx.oncomplete=()=>resolve(req.result);
        tx.onabort=()=>reject(tx.error);
      });
    }finally{db.close()}
  }
  function failure(){status.textContent='Não foi possível acessar os modelos. Confira o espaço disponível.'}
  function insert(part,event){
    const box=canvasWrap.getBoundingClientRect();
    const p=screenToWorld(event?event.clientX-box.left:box.width/2,event?event.clientY-box.top:box.height/2);
    const previous=clipboard;
    try{
      clipboard={...part.data,bindings:part.data.bindings??[],treeId:part.treeId??null};
      pasteClipboard(false,0,{x:p.x-part.x,y:p.y-part.y});
      panel.hidePopover();
    }finally{clipboard=previous}
  }
  async function refresh(){
    const token=++request,treeId=activeProject?.id;
    const all=await storage('getAll');
    if(token!==request||treeId!==activeProject?.id||!panel.matches(':popover-open'))return;
    const items=scope.value==='all'?all:all.filter(item=>treeId&&item.treeId===treeId);
    list.replaceChildren();
    for(const part of items.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))){
      const row=document.createElement('article'), btn=document.createElement('button');
      const del=document.createElement('button'), canvas=document.createElement('canvas');
      btn.append(canvas,part.name);
      btn.draggable=true;
      btn.onclick=()=>insert(part);
      btn.ondragstart=e=>{
        dragging=part;
        e.dataTransfer.setData(mime,part.id);
        e.dataTransfer.effectAllowed='copy';
      };
      btn.ondragend=()=>dragging=null;
      del.textContent='×';
      del.setAttribute('aria-label','Excluir '+part.name);
      del.onclick=async()=>{
        if(!await PalmUI.confirm('Excluir o modelo “'+part.name+'”? As cópias nas Trees serão mantidas.'))return;
        try{await storage('delete',part.id);await refresh()}catch{failure()}
      };
      row.append(btn,del);
      list.append(row);
      const {nodes,images,strokes,wires}=part.data;
      drawMiniature(canvas,{nodes,bgImages:images,pencilDrawings:strokes,wires,layers:part.layers}).catch(()=>canvas.hidden=true);
    }
  }
  const help=document.getElementById('parts-help'),tips=document.getElementById('parts-tips');
  function showTips(open){
    tips.hidden=!open;
    help.setAttribute('aria-expanded',String(open));
  }
  help.onclick=()=>showTips(tips.hidden);
  panel.onbeforetoggle=e=>{
    if(e.newState!=='open')return;
    showTips(false);
    scope.value='tree';name.value='';status.textContent='';
  };
  panel.ontoggle=e=>{
    if(e.newState==='open')refresh().catch(failure);
    else list.replaceChildren();
  };
  panel.onkeydown=e=>e.stopPropagation();
  panel.onpaste=e=>e.stopPropagation();
  form.onsubmit=async e=>{
    e.preventDefault();
    const label=name.value.trim();
    if(!label){name.focus();return}
    const previous=clipboard;
    let data;
    try{clipboard=null;copySelected();data=clipboard}finally{clipboard=previous}
    if(!data){status.textContent='Selecione itens no quadro antes de salvar.';return}
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    function include({x,y,w=0,h=0}){
      left=Math.min(left,x);top=Math.min(top,y);
      right=Math.max(right,x+w);bottom=Math.max(bottom,y+h);
    }
    for(const item of [...data.nodes,...data.images,...data.strokes])include(itemRect(item));
    for(const wire of data.wires)if(wire.free)anchors(wire).forEach(include);
    if(!Number.isFinite(left+top+right+bottom))return;
    try{
      if(!activeProject)return failure();
      await storage('put',{treeId:activeProject.id,name:label,id:crypto.randomUUID(),data,layers:structuredClone(layers),x:(left+right)/2,y:(top+bottom)/2});
      name.value='';
      status.textContent='Modelo salvo neste navegador.';
      await refresh();
    }catch{failure()}
  };
  canvasWrap.addEventListener('dragover',e=>{if(dragging)e.preventDefault()});
  canvasWrap.addEventListener('drop',e=>{
    if(!dragging||dragging.id!==e.dataTransfer.getData(mime))return;
    e.preventDefault();
    insert(dragging,e);
    dragging=null;
  });
})();
