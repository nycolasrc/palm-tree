// Local, reversible suggestion pass. Only the reviewed outline enters the Tree.
(()=>{
  const by=id=>document.getElementById(id);
  const dialog=by('seed'), draft=dialog.querySelector('textarea'), list=by('seed-list');
  const next=by('seed-next'), back=by('seed-back'), status=dialog.querySelector('[role=status]');
  const link=by('seed-link'), check=link.querySelector('input');
  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const themes=[
    ['Perguntas',/^(e se|como|por que)\b/],
    ['Desafios',/\b(risco|problema|desafio|dificul|balance|obstacul|duvida)/],
    ['Divulgação',/\b(divulg|marketing|publico|jogador|cliente|redes sociais|venda|campanha)/],
    ['Identidade visual',/\b(visual|arte|cor(es)?\b|design|logo|estilo|tipografia|ilustra)/],
    ['Universo',/\b(mundo|medieval|cenario|historia|universo|personage|fantasia)/],
    ['Mecânicas',/\b(mecanic|aposta|evolu|criatura|regra|combate|economia|habilidade)/],
    ['Recursos',/\b(custo|orcamento|dinheiro|invest|equipe|materia|recurso|preco)/],
    ['Planejamento',/\b(prazo|tempo|cronograma|data|etapa|planeja|tarefa|meta|entrega)/]
  ];
  function outline(text){
    const parts=text.split(/\n+|[;•]+|[,.!?](?=\s)|\s+(?:e|mas)\s+(?=(?:em como|como|com|sem|preciso|quero|a|o|os|as)\b)/i)
      .map(s=>s.trim().replace(/^[-*]\s+/,'' )).filter(Boolean);
    if(!parts.length||parts.length>40)return;
    const topic=parts.shift().replace(/^(?:quero|vamos) (?:fazer|criar|montar) (?:uma? )?/i,'').trim();
    const groups=new Map();
    for(const idea of parts){
      const label=themes.find(([,pattern])=>pattern.test(fold(idea)))?.[0]||'Outras ideias';
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(idea);
    }
    return {topic:topic||text.trim(),groups};
  }
  function suggest(text){
    const selected=selectedNodeIds.size===1&&nodes[[...selectedNodeIds][0]];
    const words=new Set(fold(text).match(/[a-z]{5,}/g));
    let best,score=0;
    for(const n of Object.values(nodes)){
      if(n.type!=='node'||n.sheet||n.chart||n.figure||n.locked||!visibleNode(n))continue;
      if(n===selected)return n;
      const tokens=new Set(fold((n.text||'')+' '+(n.showTitle?n.title:'')).match(/[a-z]{5,}/g));
      const hits=[...tokens].filter(w=>words.has(w)).length;
      if(hits>score){best=n;score=hits}
    }
    return best;
  }
  function field(value,kind,label){
    const input=document.createElement('input');
    input.className=kind;input.value=value;input.setAttribute('aria-label',label);
    list.append(input);
    return input;
  }
  let root,branches,parent;
  function review(){
    const plan=outline(draft.value);
    if(!plan){status.textContent='Use entre 1 e 40 ideias por vez.';return}
    list.replaceChildren();
    root=field(plan.topic,'topic','Tema central');
    branches=[];
    for(const [name,ideas] of plan.groups){
      const title=(ideas.length>1||plan.groups.size>1)&&name!=='Outras ideias'?field(name,'branch','Nome do ramo'):null;
      branches.push({title,items:ideas.map((s,i)=>field(s,title?'leaf':'idea',name+' '+(i+1)))});
    }
    parent=suggest(draft.value);
    check.checked=false;link.hidden=!parent;
    if(parent)link.querySelector('span').textContent='Conectar a “'+(parent.text||parent.title||parent.id).slice(0,55)+'”';
    stage(true);
    list.scrollTop=0;
  }
  function stage(reviewing){
    by('seed-write').hidden=reviewing;by('seed-review').hidden=!reviewing;
    back.textContent=reviewing?'Voltar':'Cancelar';
    next.textContent=reviewing?'Germinar':'Organizar';
    status.textContent='';
    const target=reviewing?root:draft;
    next.disabled=!target.value.trim();
    target.focus();
  }
  function plant(){
    if(!visibleNode({layer:activeLayer})){status.textContent='Ative uma camada visível para criar o mapa.';return}
    const anchor=check.checked&&parent&&nodes[parent.id]===parent?parent:null;
    const tree={text:root.value.trim(),children:[]};
    for(const {title,items} of branches){
      const children=items.map(i=>i.value.trim()).filter(Boolean).map(text=>({text,children:[]}));
      const label=title?.value.trim();
      const repeated=children.length===1&&fold(children[0].text).replace(/[.!?]+$/,'')===fold(label||'');
      if(label&&children.length&&!repeated)tree.children.push({text:label,children});
      else tree.children.push(...children);
    }
    const boxes=allItems().filter(visibleNode).map(itemRect);
    const cw=canvasWrap.clientWidth,ch=canvasWrap.clientHeight;
    const cx=(cw/2-viewX)/viewScale,cy=(ch/2-viewY)/viewScale;
    const start=anchor?itemRect(anchor):null;
    const created=[];
    let height=0,width=0;
    dialog.close();
    saveUndo();clearSelection();
    function build(part,depth,from){
      const id=createNode(cx,cy,null,part.text,undefined,undefined,depth===0?'#65d6ab':undefined,false,true);
      const n=nodes[id];n.w=200;renderNode(id);
      const h=Math.max(72,itemRect(n).h);
      const top=height;
      if(from)wires.push({id:wireIdCounter++,from:from.id,fromSide:orientedSide(from,'right',true),to:id,toSide:'left',direction:'end'});
      for(const child of part.children)build(child,depth+1,n);
      height=Math.max(height,top+h+36);
      width=Math.max(width,depth*300+200);
      created.push({n,x:depth*300,y:(top+height-36-h)/2});
      return n;
    }
    const main=build(tree,0,anchor);
    const x=start?start.x+start.w+100:cx-width/2;
    let y=(start?start.y+start.h/2:cy)-height/2;
    for(const box of boxes.sort((a,b)=>a.y-b.y)){
      if(x+width>box.x-32&&x<box.x+box.w+32&&y+height>box.y-32&&y<box.y+box.h+32)y=box.y+box.h+32;
    }
    for(const pos of created){
      pos.n.x=x+pos.x;pos.n.y=y+pos.y;renderNode(pos.n.id);
    }
    viewScale=Math.max(.1,Math.min(1,cw/(width+100),Math.max(100,ch-140)/height));
    viewX=cw/2-(x+width/2)*viewScale;viewY=ch/2+25-(y+height/2)*viewScale;
    applyTransform();selectNode(main.id);renderWires();updateStatus();scheduleDraft();
    draft.value='';list.replaceChildren();branches=root=parent=null;
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    by('elements-menu').hidePopover();
    dialog.classList.add('palm-dialog');
    dialog.showModal();stage(false);
  }
  dialog.onclose=()=>{if(!dialog.open)dialog.classList.remove('palm-dialog')};
  by('germinate').onclick=open;
  by('germinate').title='Germinar · Alt+G';
  dialog.oninput=()=>{next.disabled=!(by('seed-write').hidden?root:draft).value.trim();status.textContent=''};
  by('seed-prompts').onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    draft.value+=(draft.value?'\n':'')+e.target.textContent.replace(/[?…]/,'')+' ';
    draft.focus();dialog.oninput();
  };
  back.onclick=()=>by('seed-write').hidden?stage(false):dialog.close();
  next.onclick=()=>by('seed-write').hidden?plant():review();
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();next.click()}
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey&&e.code==='KeyG'&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.target.closest('input,textarea,select,[contenteditable=true],dialog')){
      e.preventDefault();e.stopImmediatePropagation();open();
    }
  },true);
})();
