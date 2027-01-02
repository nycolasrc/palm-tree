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
  const clean=s=>s.trim().replace(/^(?:[-*+•]|\d+[.)]|#{1,6})\s+/,'').trim();
  function splitIdeas(line){
    if(lines.checked||/^https?:\/\//i.test(line))return [line];
    return line.split(/[;•]+|,(?=\s)|(?<=[.!?])\s+|\s+(?:e|mas)\s+(?=(?:em como|como|com|sem|preciso|quero|a|o|os|as)\b)/i)
      .map(clean).filter(Boolean);
  }
  // Advanced syntax is opt-in via structure. Keep free prose on the original classifier.
  function hierarchy(text){
    const rows=text.split(/\r?\n/).map((line,i)=>{
      const value=line.trim();
      const marker=value.match(/^(#{1,6}(?!#)|[-*+•]|\d+[.)])(?:\s+|(?=\p{L})|$)/u)?.[1];
      const heading=marker?.startsWith('#')?marker.length:0;
      const label=(marker?value.slice(marker.length).trim():value)
        .replace(/^\[[ xX]\]\s+/,'').replace(/^\*\*(.+?)\*\*$/,'$1');
      return {label,marker,heading,bullet:!!marker&&!heading,line:i+1,
        indent:line.match(/^\s*/)[0].replaceAll('\t','  ').length};
    }).filter(r=>r.label);
    if(!rows.some(r=>r.marker||r.indent>rows[0].indent||
      /:\s*[^:]+:\s*[^/]|\([^)]*[,;]|\)\s*,/.test(r.label)||
      (/[()]/.test(r.label)&&!/^https?:/.test(r.label)&&!/^\d+\)/.test(r.label))))return;
    let total=0,at;
    function fail(reason){throw new SyntaxError('Linha '+at+' · '+reason)}
    function make(value){
      if(!value.trim())fail('Falta o nome de uma ideia.');
      if(++total>limit)fail('Use até 80 ideias.');
      return {text:value.trim(),children:[]};
    }
    // A colon owns the remaining siblings up to the enclosing closing parenthesis.
    function parse(value){
      let pos=0;
      function sequence(){
        const result=[];
        while(pos<value.length){
          let start=pos;
          while(pos<value.length){
            const c=value[pos];
            if(c==='('||c===')'||c===';'||
              (c===','&&!(/\d/.test(value[pos-1])&&/\d/.test(value[pos+1])))||
              (c===':'&&value[pos+1]!=='/'&&!/\d/.test(value[pos+1])))break;
            pos++;
          }
          const n=make(value.slice(start,pos));
          result.push(n);
          if(value[pos]===':'){
            pos++;
            if(value.slice(pos).trim())n.children=sequence();
            return result;
          }
          if(value[pos]==='('){
            pos++;
            n.children=sequence();
            if(value[pos]!==')')fail('Falta fechar o parêntese “)”.');
            pos++;
          }
          while(/\s/.test(value[pos]||''))pos++;
          if(pos===value.length||value[pos]===')')break;
          if(!',;'.includes(value[pos]))fail('Separe as ideias com vírgula.');
          pos++;
          if(pos===value.length)fail('Falta uma ideia depois do separador.');
        }
        return result;
      }
      const parts=sequence();
      if(pos!==value.length)fail('Parêntese “)” sem abertura.');
      return parts;
    }
    const stack=[],headers=[];
    // A pasted list has no explicit topic. Keep its first item beside its peers.
    let tree=rows[0].bullet&&rows.length>1?make('Lista'):null;
    let section;
    for(const [index,row] of rows.entries()){
      at=row.line;
      const next=rows[index+1];
      const group=!row.marker&&!row.indent&&
        (row.label.endsWith(':')||next?.bullet&&!next.indent);
      const literal=row.marker&&!/[():]/.test(row.label);
      const parts=literal||/^https?:\/\//i.test(row.label)?[make(row.label)]:parse(row.label.replace(/\.$/,''));
      const item=parts.at(-1);
      if(row.marker){
        parts[0].marker=row.marker;
        if(row.heading)parts[0].heading=row.heading;
      }
      if(!tree){
        tree=parts.shift();tree.children.push(...parts);
        continue;
      }
      if(row.heading||group){
        stack.length=0;section=null;
        const level=row.heading||2;
        while(headers.length&&headers.at(-1).heading>=level)headers.pop();
      }
      while(stack.length&&stack.at(-1).indent>=row.indent)stack.pop();
      if(!row.bullet&&!stack.length)section=null;
      const parent=stack.at(-1)?.item||section||headers.at(-1)?.item||tree;
      parent.children.push(...parts);
      if(row.heading)headers.push({...row,item});
      else{
        if(!row.bullet&&!stack.length)section=item;
        stack.push({...row,item});
      }
    }
    return {deep:tree};
  }

  function renderBranch(parent,node){
    const el=document.createElement(node.children.length?'details':'span');
    if(node.children.length){
      el.open=true;
      const label=document.createElement('summary');
      label.textContent=node.text;el.append(label);
      node.children.forEach(child=>renderBranch(el,child));
    }else el.textContent=node.text;
    if(node.marker){
      const label=node.children.length?el.firstElementChild:el;
      label.dataset.marker=node.marker;
      if(node.heading)label.dataset.heading=node.heading;
    }
    parent.append(el);
  }
  // Only merge identical subtrees under the same parent. Never discard distinct descendants.
  function scanSiblings(node,remove=false){
    let repeats=0;
    const seen=new Set();
    const kept=[];
    for(const child of node.children){
      const key=fold(JSON.stringify(child,(key,value)=>key==='marker'?undefined:value));
      if(seen.has(key)){repeats++;if(remove)continue}
      seen.add(key);
      kept.push(child);
      repeats+=scanSiblings(child,remove);
    }
    if(remove)node.children=kept;
    return repeats;
  }
  function reviewTree(target,keepUndo=false){
    if(!keepUndo)previous=null;
    list.replaceChildren();
    branches=[];
    function visit(node,parent,depth){
      const input=field(node.text,!parent?'topic':node.children.length?'branch':'leaf',
        parent&&!node.children.length?parent.text+' '+(parent.children.indexOf(node)+1):parent?'Nível '+depth+' · '+node.text:'Tema central',v=>node.text=v);
      input.parentElement.style.marginLeft=Math.min(depth*12,96)+'px';
      if(!parent)root=input;
      const menu=document.createElement('select');
      menu.setAttribute('aria-label','Ações de '+node.text);
      menu.add(new Option('⋯',''));
      menu.add(new Option('Adicionar subnó','child'));
      const siblings=parent?.children,i=siblings?.indexOf(node);
      if(parent){
        if(i)menu.add(new Option('Subir','up'));
        if(i<siblings.length-1)menu.add(new Option('Descer','down'));
        menu.add(new Option(node.children.length?'Desagrupar':'Excluir ideia','remove'));
      }
      menu.onchange=()=>{
        const op=menu.value;
        if(op==='child'){appendChild(node);menu.value='';return}
        if(!op)return;
        if(op==='remove')siblings.splice(i,1,...node.children);
        else{siblings.splice(i,1);siblings.splice(i+(op==='up'?-1:1),0,node)}
        reviewTree(op==='remove'?parent:node);
      };
      input.parentElement.append(menu);
      if(target===node){input.focus();input.select()}
      node.children.forEach(child=>visit(child,node,depth+1));
    }
    visit(plan.deep,null,0);
    update();save();
  }
  function appendChild(parent,branch=false){
    if(list.children.length+(branch?2:1)>limit){status.textContent='Use até 80 ideias.';return}
    const node={text:branch?'Novo ramo':'Nova ideia',children:[]};
    if(branch)node.children.push({text:'Nova ideia',children:[]});
    parent.children.push(node);reviewTree(node);
  }
  function outline(text){
    if(!lines.checked){
      try{
        const nested=hierarchy(text);
        if(nested)return nested;
      }catch(e){
        if(!(e instanceof SyntaxError))throw e;
        return {error:e.message};
      }
    }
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
    const top=preview.scrollTop;
    const closed=[...preview.querySelectorAll('details')].map(node=>node.open?null:node.firstElementChild.textContent);
    preview.replaceChildren();
    preview.dataset.hint=draft.value.trim()?'Revise o texto para visualizar os ramos.':'Escreva suas ideias ou use “Ver exemplo”.';
    draft.setAttribute('aria-invalid',String(!!tree?.error));
    if(tree?.error){status.textContent=tree.error;return}
    if(!tree)return;
    if(tree.deep)renderBranch(preview,tree.deep);
    else renderGroups(tree);
    preview.querySelectorAll('details').forEach((node,i)=>{
      if(closed[i]===node.firstElementChild.textContent)node.open=false;
    });
    preview.scrollTop=top;
  }
  function renderGroups(tree){
    const row=(tag,text)=>{
      const el=document.createElement(tag);
      el.textContent=el.title=text;
      preview.append(el);
    };
    row('strong',tree.topic);
    for(const group of tree.groups){
      const ideas=group.items.filter(Boolean);
      if(!ideas.length)continue;
      if(group.title){
        const part=document.createElement('details');
        part.open=true;
        const title=document.createElement('summary');
        title.textContent=group.title;
        part.append(title,document.createTextNode(' → '+ideas.join(' · ')));
        preview.append(part);
      }else row('div',ideas.join(' · '));
    }
  }
  dedupe.onclick=()=>{
    if(plan.deep){
      if(previous){plan=previous;previous=null}
      else{
        previous=structuredClone(plan);
        scanSiblings(plan.deep,true);
      }
      reviewTree(null,true);return;
    }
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
    showPreview();
    if(editing&&plan.deep){
      const size=list.children.length;
      const repeats=scanSiblings(plan.deep);
      dedupe.hidden=!previous&&!repeats;
      dedupe.textContent=previous?'Desfazer limpeza':'Remover repetições ('+repeats+')';
      by('seed-total').textContent=size+' nós';
      by('seed-add').disabled=size>=limit;
      by('seed-group').disabled=size>=limit-1;
      next.disabled=[...list.querySelectorAll('input')].some(el=>!el.value.trim());
      if(next.disabled)status.textContent='Preencha os nomes vazios antes de germinar.';
      return;
    }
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
      next.disabled=draft.getAttribute("aria-invalid")==="true"||!draft.value.trim()||length>maxLength;
      if(lines.checked&&/^\s*(?:#{1,6}|[-*+•]|\d+[.)])\s+/m.test(draft.value))status.textContent='Desmarque “Uma ideia por linha” para visualizar títulos e listas.';
      if(length>maxLength)status.textContent='Divida o texto em partes de até 8.000 caracteres.';
      else if(!status.textContent&&plan&&source!==signature())status.textContent='Organizar novamente substituirá a revisão anterior.';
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
    if(plan.deep)return appendChild(plan.deep);
    const group=direct();
    redraw(group,group.items.push('')-1);
  };
  by('seed-group').onclick=()=>{
    if(plan.deep)return appendChild(plan.deep,true);
    const group={title:'Novo ramo',items:['']};
    plan.groups.push(group);redraw(group,null);
  };
  function review(){
    if(!plan||source!==signature()){
      const fresh=outline(draft.value);
      if(fresh?.error){status.textContent=fresh.error;return}
      if(!fresh){status.textContent='Use entre 1 e 80 ideias. Experimente “Uma ideia por linha”.';return}
      plan=fresh;source=signature();
    }
    parent=suggest(draft.value);
    check.checked=false;link.hidden=!parent;
    if(parent)link.querySelector('span').textContent='Conectar a “'+(parent.text||parent.title||parent.id).slice(0,55)+'”';
    by('seed-write').hidden=true;
    if(plan.deep)reviewTree();else redraw();
    stage(true);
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
    const tree=plan.deep||{text:root.value.trim(),children:[]};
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
      if(part.heading){
        n.bold=true;
        n.fontSize=Math.min(512,n.fontSize+Math.max(0,8-2*part.heading));
      }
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
    preview.replaceChildren();
    dialog.showModal();restore();
  }
  dialog.onclose=()=>{if(!dialog.open)dialog.classList.remove('palm-dialog')};
  by('germinate').onclick=open;
  by('germinate').title='Germinar · Alt+G';
  dialog.oninput=()=>{previous=null;update();save()};
  by('seed-prompts').onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    if(e.target.id==='seed-example'){
      draft.value=legend.querySelector('pre').textContent;
      draft.focus();draft.select();dialog.oninput();return;
    }
    draft.value+=(draft.value?'\n':'')+e.target.textContent.replace(/[?…]/,'')+' ';
    draft.focus();dialog.oninput();
  };
  back.onclick=()=>by('seed-write').hidden?stage(false):dialog.close();
  next.onclick=()=>by('seed-write').hidden?plant():review();
  const legend=by('seed-legend');
  const guides=legend.querySelectorAll('button[aria-controls]');
  for(const guide of guides)guide.onclick=()=>{
    for(const button of guides){
      button.setAttribute('aria-pressed',String(button===guide));
      by(button.getAttribute('aria-controls')).hidden=button!==guide;
    }
    const sample=legend.querySelector('.seed-tree');
    if(!by('seed-demo').hidden&&!sample.childElementCount){
      renderBranch(sample,hierarchy(legend.querySelector('pre').textContent).deep);
    }
  };
  by('seed-help').onclick=()=>{
    legend.hidden=!legend.hidden;
    by('seed-help').setAttribute('aria-expanded',String(!legend.hidden));
  };
  draft.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const start=draft.selectionStart,end=draft.selectionEnd;
    const line=draft.value.slice(0,start).lastIndexOf('\n')+1;
    const indent=draft.value.slice(line).match(/^[ \t]*/)[0];
    if(e.key==='Tab'&&(!e.shiftKey||indent)){
      e.preventDefault();
      const remove=e.shiftKey?(indent.startsWith('  ')?2:1):0;
      draft.setRangeText(remove?'':'  ',line,line+remove,'preserve');
      if(start===line&&!remove)draft.setSelectionRange(start+2,end+2);
    }else if(e.key==='Enter'&&indent){
      e.preventDefault();draft.setRangeText('\n'+indent,start,end,'end');
    }else return;
    dialog.oninput();
  };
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
