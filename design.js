// Shared, local UI primitives. Icon paths are internal constants, never document data.
const PalmUI=(()=>{
  const paths={
    branch:'M2 12h4c6 0 4-7 10-7h1M6 12c6 0 4 7 10 7h1M22 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    settings:"M4 6h5m4 0h7M4 12h10m4 0h2M4 18h3m4 0h9M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    copy:'M9 9h12v12H9zM15 6V3H3v12h3',
    history:'M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v5l4 2',
    close:'M6 6l12 12M18 6 6 18',check:'M4 12l5 5L20 6',
    undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6M20 11H10q-7 0-7 8',
    pencil:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
    flip:'M12 2v3m0 4v2m0 4v2m0 4v1M8 5 3 8v9l5 2zM16 5l5 3v9l-5 2z',
    rotate:'M21 10a9 9 0 1 0-2 8M21 4v6h-6',
    center:'M12 2v5m0 10v5M2 12h5m10 0h5M12 5a7 7 0 1 0 .01 0M12 11v2',
    width:'M2 5v14M22 5v14M5 12h14M9 8l-4 4 4 4m6-8 4 4-4 4',
    height:'M5 2h14M5 22h14M12 5v14M8 9l4-4 4 4M8 15l4 4 4-4',
    vertical:'M14 3v18M4 12h6M7 9v6M18 4v3m0 4v3m0 4v2',
    horizontal:'M3 14h18M12 4v6M9 7h6M4 18h3m4 0h3m4 0h2',
    up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',
    sort:'M7 20V4L3 8M7 4l4 4m6-4v16l4-4m-4 4-4-4',
    tasks:'M3 6l2 2 4-4m2 2h10M3 16l2 2 4-4m2 2h10',
    layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    grip:'M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1',
    image:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.5',
    chart:'M3 20h18M6 16v-4m6 4V6m6 10V9M10 2h4',
    table:'M3 4h18v16H3zM3 10h18M9 10v10M3 15h18',
    frame:'M7 3v18M17 3v18M3 7h18M3 17h18',
    card:'M5 3h14v18H5zM9 12l3-4 3 4-3 4z',
    text:'M4 7V4h16v3M12 4v16M9 20h6',
    shape:'M12 2l10 10-10 10L2 12z',node:'M3 4h18v16H3zM3 9h18',
    wire:'M3 17h5q4 0 4-5t4-5h5m-4-4 4 4-4 4',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    more:'M5 12h.1M12 12h.1M19 12h.1',
    warning:'M12 3 2 21h20zM12 10v4m0 3v.1',info:'M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.1',
    cover:'M5 3h14v18H5zM2 8h20M2 16h20M8 13l3-3 4 4',
    contain:'M4 2h16v20H4zM7 8h10v8H7z',
    fill:'M4 2h16v20H4zM4 17l6-7 4 5 3-3 3 4M15 7h.1',
    page:'M5 2h10l4 4v16H5zM14 2v6h5',folder:'M3 5h7l2 3h9v12H3z',
    download:'M12 3v12l5-5m-5 5-5-5M3 15v5h18v-5',
    select:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M9 9l10 4-5 1-1 5z',
    marker:'M6 14 16 4l4 4-10 10H6zM5 17l-2 3h6l1-2M13 7l4 4',
    gel:'M3 16C7 15 8 5 13 7s2 13 8 6',
    fountain:'M3 18Q10 0 16 9L21 16Q14 5 3 18Z',
    brush:'M2 18C8 13 12 1 21 7C13 8 10 19 2 18Z'
  };
  function icon(key){
    const filled=['brush','fountain'].includes(key);
    const weight=['grip','more'].includes(key)?3.5:key==='gel'?2.4:1.75;
    return '<svg class="palm-icon" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
  }
  function replace(b,key,label){
    if(!b)return;
    b.innerHTML=icon(key);
    b.title=label;
    b.setAttribute('aria-label',label);
  }
  function ask(message,mode='info',initial=''){
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog');
      dialog.className='palm-dialog';
      const danger=/^(Excluir|Limpar)/.test(message),edit=mode==='edit';
      dialog.innerHTML='<form method="dialog"><header>'+icon(edit?'pencil':danger?'warning':'info')+'<strong id="palm-heading"></strong></header><p id="palm-message"></p><input aria-labelledby="palm-message"><footer><button type="button">Cancelar</button><button type="submit"></button></footer></form>';
      const [cancel,ok]=dialog.querySelectorAll('button'),field=dialog.querySelector('input');
      dialog.setAttribute('aria-labelledby','palm-heading');
      dialog.setAttribute('aria-describedby','palm-message');
      dialog.querySelector('strong').textContent=edit?'Editar':danger?'Confirmar ação':mode==='info'?'Palm Tree':'Confirmar';
      dialog.querySelector('p').textContent=message;
      field.hidden=!edit;field.value=initial||'';
      cancel.hidden=mode==='info';cancel.onclick=()=>dialog.close();
      ok.value='yes';ok.textContent=edit?'Aplicar':danger?message.split(' ')[0]:mode==='info'?'Entendi':'Confirmar';
      dialog.classList.toggle('is-danger',danger);
      dialog.onkeydown=e=>e.stopPropagation();
      dialog.onclose=()=>{
        const yes=dialog.returnValue==='yes';
        dialog.remove();
        resolve(edit?(yes?field.value:null):yes);
      };
      document.body.append(dialog);dialog.showModal();
      if(edit){field.focus();field.select()}else (danger?cancel:ok).focus();
    });
  }
  return {icon,replace,notice:msg=>ask(msg),confirm:msg=>ask(msg,'confirm'),prompt:(msg,value)=>ask(msg,'edit',value)};
})();

document.addEventListener('DOMContentLoaded',()=>{
  const by=id=>document.getElementById(id);
  const {icon,replace}=PalmUI;
  for(const [id,key,label] of [
    ['marker-toggle','marker','Marca-texto · Shift para reta'],
    ['pen-style-gel','gel','Gel · traço uniforme'],['pen-style-fountain','fountain','Caneta-tinteiro · início espesso'],
    ['pen-style-brush','brush','Pincel · ponta afilada'],['pencil-undo-stroke','undo'],['pencil-redo-stroke','redo'],
    ['flip-card','flip'],['card-undo','undo'],['card-draw','pencil'],['photo-turn','rotate','Girar 90°'],
    ['photo-center','center','Centralizar'],['guide-x','vertical'],['guide-y','horizontal'],
    ['guide-clear','close','Limpar guias'],['prec-close','close','Fechar precisão'],['close-layers','close','Fechar camadas'],
    ['new-layer','plus','Nova camada'],['lib-close','close','Voltar ao editor']
  ]){
    const b=by(id);
    if(b)replace(b,key,label||b.title);
  }
  for(const [id,key] of [['prec-w','width'],['prec-h','height']]){
    const input=by(id);
    input.parentElement.firstChild.remove();
    input.parentElement.insertAdjacentHTML('afterbegin',icon(key));
    input.parentElement.title=input.ariaLabel;
  }
  replace(document.getElementById('photo-remove'),'trash','Remover imagem desta face');
  for(const b of document.querySelectorAll('#photo-editor [data-fit]')){
    const names={cover:'Preencher',contain:'Inteira',fill:'Exata'};
    const title=b.title;
    replace(b,b.dataset.fit,names[b.dataset.fit]);
    b.title=names[b.dataset.fit]+' · '+title;
  }
  for(const [op,key,name] of [['row','plus','Linha'],['col','plus','Coluna'],['delrow','minus','Remover linha'],['delcol','minus','Remover coluna']]){
    const b=document.querySelector('#sheet [data-op="'+op+'"]');
    replace(b,key,key==='plus'?'Adicionar '+name.toLowerCase():name);
    if(key==='plus')b.append(name);
  }
  by('grid-data').innerHTML=icon('sort')+'Dados';
  for(const b of document.querySelectorAll('button[aria-label]')){
    if(b.textContent.trim()==='×'&&!b.children.length)replace(b,'close',b.ariaLabel);
  }
  for(const input of document.querySelectorAll('#more-actions input[type=checkbox],#smart-guides,#freeze-head')){
    input.classList.add('palm-switch');
  }
  const help=document.querySelector('#precision-panel > small:last-child');
  if(help){
    const details=document.createElement('details');
    details.innerHTML='<summary>Atalhos e dicas</summary>';
    help.replaceWith(details);details.append(help);
  }
  const menu=by('figure-menu');
  const groups=[
    ['Básicas',['rect','ellipse','triangle','diamond','star','heart']],
    ['Geométricas',['pentagon','hexagon','octagon','polygon']],
    ['Setas',['leftArrow','upArrow','downArrow','rightArrow']],
    ['Fluxogramas e símbolos',['terminal','data','documentShape','database','speech','cloud']]
  ];
  const recent=document.createElement('section');
  menu.prepend(recent);recent.className='shape-set';
  const shapes=new Map([...menu.querySelectorAll('[data-figure]')].map(b=>[b.dataset.figure,b]));
  function recents(){
    recent.replaceChildren();
    let keys=[];
    try{keys=JSON.parse(localStorage.getItem('palm.lastShapes')||'[]').filter(k=>shapes.has(k)).slice(0,6)}catch{keys=[]}
    recent.hidden=!keys.length;
    if(!keys.length)return;
    recent.innerHTML='<span>Recentes</span>';
    for(const key of keys){
      const original=shapes.get(key),b=original.cloneNode(true);
      b.removeAttribute('data-figure');b.setAttribute('aria-label','Recente · '+original.title);b.onclick=()=>original.click();
      recent.append(b);
    }
  }
  for(const [title,keys] of groups){
    const group=document.createElement('section');group.className='shape-set';
    const label=document.createElement('span');label.textContent=title;group.append(label);
    for(const key of keys){
      const b=shapes.get(key);if(!b)continue;
      b.title=figures[key][0];b.setAttribute('aria-label',b.title);
      b.replaceChildren(b.querySelector('svg'));
      b.addEventListener('click',()=>{
        try{
          const list=JSON.parse(localStorage.getItem('palm.lastShapes')||'[]');
          localStorage.setItem('palm.lastShapes',JSON.stringify([key,...list.filter(k=>k!==key)].slice(0,6)));
        }catch{}
      });
      group.append(b);
    }
    menu.append(group);
  }
  shapeLook.setup(menu);
  menu.addEventListener('beforetoggle',e=>{if(e.newState==='open')recents()});
});
