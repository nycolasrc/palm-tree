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
    ['Roteiro',/\b(roteiro|passeio|visitar|trilha|excursao)\b/],
    ['Logística',/\b(transporte|voo|passagem|hospedagem|hotel|reserva)\b/],
    ['Estudos',/\b(estudar|revisar|exercicios|aulas|pesquisar|leituras)\b/],
    ['Recursos',/\b(custo|orcamento|dinheiro|invest|equipe|materia|recurso|preco)/],
    ['Planejamento',/\b(prazo|tempo|cronograma|data|etapa|planeja|tarefa|meta|entrega)/]
  ];
  const lines=by('seed-lines'),clear=by('seed-clear');
  const limit=80, maxLength=8000;
  const clean=s=>s.trim().replace(/^(?:[-*•]|\d+[.)]|#{1,6})\s+/,'').trim();
  function splitIdeas(line){
    if(lines.checked||/^https?:\/\//i.test(line))return [line];
    return line.split(/[;•]+|,(?=\s)|(?<=[.!?])\s+|\s+(?:e|mas)\s+(?=(?:em como|como|com|sem|preciso|quero|a|o|os|as)\b)/i)
      .map(clean).filter(Boolean);
  }
  function outline(text){
    const rawLines=text.split(/\r?\n/).filter(line=>clean(line));
    const rows=rawLines.map(clean);
    if(!rows.length)return;
    const heading=rows.shift();
    const inline=!lines.checked&&heading.match(/^([^:]{1,55}):\s+(.+)$/);
    const first=inline?[inline[1],...splitIdeas(inline[2])]:splitIdeas(heading);
    if(!lines.checked&&rows.length&&first[0]?.endsWith(':'))first[0]=first[0].slice(0,-1).trim();
    const raw=first.shift();
    if(!raw)return;
    const topic=lines.checked?raw:raw.replace(/^(?:quero|vamos) (?:fazer|criar|montar) (?:uma? )?/i,'').trim()||raw;
    const groups=new Map();
    function add(idea,name){
      const label=name||themes.find(([,pattern])=>pattern.test(fold(idea)))?.[0]||'';
      const key=fold(label);
      if(!groups.has(key))groups.set(key,{title:label||null,items:[],explicit:false});
      const group=groups.get(key);
      if(name)group.explicit=true;
      group.items.push(idea);
    }
    first.forEach(idea=>add(idea));
    let section='';
    for(const [index,row] of rows.entries()){
      const original=rawLines[index+1];
      const following=rawLines[index+2]||'';
      const bullet=/^\s*(?:[-*•]|\d+[.)])\s+/;
      const heading=/^\s*#{2,6}\s+/;
      const label=row.replace(/^\*\*(.+?)\*\*$/,'$1').replace(/:$/,'').trim();
      const isHeading=heading.test(original)||row.endsWith(':')||/^\*\*.+\*\*$/.test(row)||
        (!bullet.test(original)&&bullet.test(following));
      if(!lines.checked&&isHeading&&following&&label&&label.length<=55&&!label.includes(':')){
        if(section&&!groups.has(fold(section)))add(section);
        section=label;
        continue;
      }
      const match=lines.checked?null:row.match(/^([^:]{1,55}):\s+(.+)$/);
      if(match){
        if(section&&!groups.has(fold(section)))add(section);
        section='';
      }
      for(const idea of splitIdeas(match?match[2]:row))add(idea,match?.[1].trim()||section);
    }
    const groupsList=[...groups.values()];
    if(groupsList.reduce((n,g)=>n+g.items.length,1)>limit)return;
    if(groups.size===1&&!groupsList[0].explicit&&groupsList[0].items.length===1)groupsList[0].title=null;
    return {topic,groups:groupsList};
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
  let root,branches,parent,plan,source,key;
  const memory=new Map();
  const signature=()=>JSON.stringify([draft.value,lines.checked]);
  function save(){
    const data={text:draft.value,lines:lines.checked,plan,source,review:by('seed-write').hidden};
    memory.set(key,data);
    try{
      if(data.text||data.lines)sessionStorage.setItem(key,JSON.stringify(data));
      else sessionStorage.removeItem(key);
    }catch{status.textContent='Rascunho disponível apenas até recarregar.'}
  }
  function restore(){
    key='palm:germinar:'+ (activeProject?.id||'local');
    let data=memory.get(key);
    try{data??=JSON.parse(sessionStorage.getItem(key))}catch{}
    draft.value=data?.text||'';lines.checked=!!data?.lines;
    plan=data?.plan;source=data?.source;
    if(data?.review&&plan&&source===signature())review();
    else stage(false);
  }
  function count(){return plan.groups.reduce((n,g)=>n+g.items.length,1)}
  const preview=by('seed-preview'),dedupe=by('seed-dedupe');
  let previous;
  function showPreview(){
    by('seed-example').hidden=!!draft.value.trim();
    const tree=draft.value.length<=maxLength&&(plan&&source===signature()?plan:outline(draft.value));
    preview.replaceChildren();
    preview.hidden=!tree;
    if(!tree)return;
    const row=(tag,text)=>{
      const el=document.createElement(tag);
      el.textContent=el.title=text;
      preview.append(el);
    };
    row('strong',tree.topic);
    for(const group of tree.groups){
      const ideas=group.items.filter(Boolean);
      if(ideas.length)row('div',(group.title?group.title+' → ':'')+ideas.join(' · '));
    }
  }
  dedupe.onclick=()=>{
    if(previous){plan=previous;previous=null}
    else{
      previous=structuredClone(plan);
      for(const [i,g] of plan.groups.entries()){
        g.items=g.items.filter((_,j)=>!branches[i].items[j].classList.contains('duplicate'));
      }
      plan.groups=plan.groups.filter(g=>g.items.length);
    }
    redraw(null,null,true);
  };
  function update(){
    const editing=by('seed-write').hidden;
    const length=draft.value.length;
    by('seed-count').textContent=length+' / 8.000';
    clear.hidden=editing||!length;
    status.textContent='';
    if(editing){
      const seen=new Set();
      let duplicates=0,total=0;
      for(const group of branches){
        for(const item of group.items){
          const value=fold(item.value.trim()).replace(/\s+/g,' ');
          const repeated=!!value&&seen.has(value);
          item.classList.toggle('duplicate',repeated);
          item.title=repeated?'Ideia repetida · será mantida':'';
          if(value){seen.add(value);total++}
          if(repeated)duplicates++;
        }
      }
      dedupe.hidden=!previous&&!duplicates;
      dedupe.textContent=previous?'Desfazer limpeza':'Remover repetições ('+duplicates+')';
      by('seed-total').textContent=total+(total===1?' ideia':' ideias');
      if(duplicates)status.textContent='Repetições destacadas em amarelo · '+duplicates;
      by('seed-add').disabled=by('seed-group').disabled=count()>=limit||plan.groups.length>=limit;
      next.disabled=!root.value.trim();
    }else{
      showPreview();
      next.disabled=!draft.value.trim()||length>maxLength;
      if(length>maxLength)status.textContent='Divida o texto em partes de até 8.000 caracteres.';
      else if(plan&&source!==signature())status.textContent='Organizar novamente substituirá a revisão anterior.';
    }
  }
  function field(value,kind,label,change){
    const row=document.createElement('div'),input=document.createElement('input');
    row.className='seed-row '+kind+'-row';
    input.className=kind;input.value=value;input.setAttribute('aria-label',label);
    input.oninput=()=>change(input.value);
    row.append(input);list.append(row);
    return input;
  }
  function actionMenu(input,group,index){
    const menu=document.createElement('select');
    const isGroup=index===null;
    const items=isGroup?plan.groups:group.items;
    const pos=isGroup?plan.groups.indexOf(group):index;
    menu.title=isGroup?'Organizar ramo':'Mover ou excluir ideia';
    menu.setAttribute('aria-label',menu.title);
    menu.add(new Option('•••',''));
    if(isGroup&&count()<limit)menu.add(new Option('Adicionar ideia','add'));
    if(pos>0)menu.add(new Option('Subir','up'));
    if(pos<items.length-1)menu.add(new Option('Descer','down'));
    if(!isGroup){
      if(group.title!==null)menu.add(new Option('Ligar ao tema','root'));
      plan.groups.forEach((g,i)=>{
        if(g!==group&&g.title!==null)menu.add(new Option('Mover para '+(g.title||'ramo sem nome'),String(i)));
      });
    }
    menu.add(new Option(isGroup?'Desagrupar':'Excluir ideia','remove'));
    input.parentElement.append(menu);
    menu.onchange=()=>{
      const op=menu.value;
      if(!op)return;
      let target=group,at=index;
      if(op==='up'||op==='down'){
        const dest=pos+(op==='up'?-1:1);
        items.splice(dest,0,items.splice(pos,1)[0]);
        if(!isGroup)at=dest;
      }else if(op==='add'){
        at=group.items.push('')-1;
      }else if(op==='remove'){
        if(isGroup)group.title=null;
        else items.splice(pos,1);
        at=null;
      }else{
        target=op==='root'?direct():plan.groups[Number(op)];
        at=target.items.push(items.splice(pos,1)[0])-1;
      }
      redraw(target,at);
    };
  }
  function direct(){
    let group=plan.groups.find(g=>g.title===null);
    if(!group){group={title:null,items:[]};plan.groups.push(group)}
    return group;
  }
  function redraw(target,at,keepUndo=false){
    if(!keepUndo)previous=null;
    plan.groups=plan.groups.filter(g=>g.title!==null||g.items.length);
    list.replaceChildren();
    root=field(plan.topic,'topic','Tema central',v=>plan.topic=v);
    branches=plan.groups.map(group=>{
      const title=group.title===null?null:field(group.title,'branch','Nome do ramo',v=>group.title=v);
      if(title){
        actionMenu(title,group,null);
        title.oninput=()=>{
          group.title=title.value;
          const index=plan.groups.indexOf(group);
          for(const option of list.querySelectorAll('option[value="'+index+'"]')){
            option.textContent='Mover para '+(title.value||'ramo sem nome');
          }
        };
      }
      const items=group.items.map((s,i)=>{
        const input=field(s,title?'leaf':'idea',(group.title||'Ideia')+' '+(i+1),v=>group.items[i]=v);
        actionMenu(input,group,i);
        return input;
      });
      return {title,items};
    });
    update();save();
    if(target){
      const row=branches[plan.groups.indexOf(target)];
      const focus=row?.items[at]||row?.title||root;
      focus.focus();focus.select();
    }
  }
  by('seed-add').onclick=()=>{
    const group=direct();
    redraw(group,group.items.push('')-1);
  };
  by('seed-group').onclick=()=>{
    const group={title:'Novo ramo',items:['']};
    plan.groups.push(group);redraw(group,null);
  };
  function review(){
    if(!plan||source!==signature()){
      const fresh=outline(draft.value);
      if(!fresh){status.textContent='Use entre 1 e 80 ideias. Experimente “Uma ideia por linha”.';return}
      plan=fresh;source=signature();
    }
    parent=suggest(draft.value);
    check.checked=false;link.hidden=!parent;
    if(parent)link.querySelector('span').textContent='Conectar a “'+(parent.text||parent.title||parent.id).slice(0,55)+'”';
    by('seed-write').hidden=true;
    redraw();stage(true);
    list.scrollTop=0;
  }
  function stage(reviewing){
    previous=null;
    by('seed-write').hidden=reviewing;by('seed-review').hidden=!reviewing;
    back.textContent=reviewing?'Voltar':'Fechar';
    next.textContent=reviewing?'Germinar':'Organizar';
    update();save();
    (reviewing?root:draft).focus();
  }
  clear.onclick=async()=>{
    if(!await PalmUI.confirm('Limpar o rascunho e a revisão desta Tree?'))return;
    draft.value='';plan=source=null;lines.checked=false;stage(false);
  };
  function plant(){
    if(!visibleNode({layer:activeLayer})){status.textContent='Ative uma camada visível para criar o mapa.';return}
    const anchor=check.checked&&parent&&nodes[parent.id]===parent?parent:null;
    const tree={text:root.value.trim(),children:[]};
    for(const {title,items} of branches){
      const children=items.map(i=>i.value.trim()).filter(Boolean).map(text=>({text,children:[]}));
      const label=title?.value.trim();
      const repeated=children.length===1&&fold(children[0].text).replace(/[.!?]+$/,'')===fold(label||'');
      if(!children.length)continue;
      if(label&&!repeated)tree.children.push({text:label,children});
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
      const n=nodes[id];
      if(part.children.length)n.foldBranch=false;
      n.w=200;renderNode(id);
      const h=Math.max(72,itemRect(n).h);
      const top=height;
      if(from)wires.push({id:wireIdCounter++,from:from.id,fromSide:orientedSide(from,'right',true),to:id,toSide:'left',direction:'end',...creationPrefs.line()});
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
    draft.value='';list.replaceChildren();branches=root=parent=plan=source=null;
    lines.checked=false;save();memory.delete(key);
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    by('elements-menu').hidePopover();
    dialog.classList.add('palm-dialog');
    dialog.showModal();restore();
  }
  dialog.onclose=()=>{if(!dialog.open)dialog.classList.remove('palm-dialog')};
  by('germinate').onclick=open;
  by('germinate').title='Germinar · Alt+G';
  dialog.oninput=()=>{previous=null;update();save()};
  by('seed-prompts').onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    if(e.target.id==='seed-example'){
      draft.value='Viagem de férias\nRoteiro: praia, trilha\nLogística: passagens, hotel\nOrçamento: transporte, alimentação';
      draft.focus();draft.select();dialog.oninput();return;
    }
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
