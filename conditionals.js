// Preset IDs are stored with the rule. Arrays run from the lowest to the highest value.
const CellPresets=(()=>{
  const scales=new Map(),icons=new Map();
  const colors={Verde:'#63be7b',Amarelo:'#ffeb84',Vermelho:'#f8696b',Branco:'#ffffff',Azul:'#5a8ac6'};
  for(const key of ['Verde Amarelo Vermelho','Vermelho Amarelo Verde','Verde Branco Vermelho','Vermelho Branco Verde','Azul Branco Vermelho','Vermelho Branco Azul','Branco Vermelho','Vermelho Branco','Verde Branco','Branco Verde','Verde Amarelo','Amarelo Verde']){
    const names=key.split(' ');
    const code=names.map(n=>n.slice(0,4)).join('');
    const stops=names.reverse().map(n=>[1,3,5].map(i=>parseInt(colors[n].slice(i,i+2),16)));
    scales.set('scale'+code,{name:key.replaceAll(' ',' · '),stops});
  }
  const green='#55b594',yellow='#f6bd58',red='#e95b37',gray='#92969e',white='#f5f6fc',blue='#5798dd';
  const traffic=[red,yellow,green];
  function add(key,group,name,kind,tones){
    icons.set(key,{group,name,kind,tones});
  }
  const direction='Direcionais',shape='Formas',indicator='Indicadores',rating='Classificações';
  for(const count of [3,4,5]){
    const tones=count===3?traffic:count===4?[red,yellow,yellow,green]:[red,yellow,yellow,yellow,green];
    add('arrows'+count,direction,count+' setas coloridas','arrow',tones);
    add('gray'+count,direction,count+' setas cinza','arrow',tones.map(()=>gray));
    if(count===3)add('triangles',direction,'Triângulos','triangle',traffic);
  }
  add('lights',shape,'Semáforos','circle',traffic);
  add('framed',shape,'Semáforos com moldura','frame',traffic);
  add('shapes',shape,'Losango, triângulo e círculo','shape',traffic);
  add('lights4',shape,'Quatro semáforos','circle',['#50515b',...traffic]);
  add('shades',shape,'Vermelho a preto','circle',['#45454b','#aaaab0','#ffbdae',red]);
  add('badges',indicator,'Símbolos com círculo','badge',traffic);
  add('marks',indicator,'Símbolos','mark',traffic);
  add('flags',indicator,'Bandeiras','flag',traffic);
  add('stars',rating,'Estrelas','star',[yellow,yellow,yellow]);
  add('bars4',rating,'Quatro níveis','bars',Array(4).fill(blue));
  add('quarters',rating,'Círculos em quartos','pie',Array(5).fill(white));
  add('bars5',rating,'Cinco níveis','bars',Array(5).fill(blue));
  add('boxes',rating,'Quadrados','box',Array(5).fill(blue));
  function shade(stops,ratio){
    const pos=ratio*(stops.length-1),k=Math.min(stops.length-2,Math.floor(pos));
    return '#'+stops[k].map((c,i)=>Math.round(c+(stops[k+1][i]-c)*(pos-k)).toString(16).padStart(2,'0')).join('');
  }
  function draw(ctx,key,index,x,y,size){
    const {kind,tones}=icons.get(key),color=tones[index],n=tones.length;
    ctx.save();ctx.translate(x+size/2,y+size/2);ctx.scale(size/20,size/20);
    ctx.lineWidth=1;ctx.lineJoin='round';ctx.lineCap='round';
    const path=(d,c=color)=>{ctx.fillStyle=c;ctx.fill(new Path2D(d))};
    const circle=(c,r=9)=>{
      ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();
      ctx.strokeStyle='#16182045';ctx.stroke();
    };
    if(kind==='arrow'){
      ctx.rotate(([180,135,90,45,0])[(n===3?[0,2,4]:n===4?[0,1,3,4]:[0,1,2,3,4])[index]]*Math.PI/180);
      path('M-2 9V-2L-8 4V-2L0-10L8-2V4L2-2V9Z');
    }else if(kind==='triangle'){
      if(!index)ctx.rotate(Math.PI);
      path(index===1?'M-9-2H9V2H-9Z':'M-9 5L0-6L9 5Z');
    }else if(kind==='frame'){
      path('M-9-9H9V9H-9Z','#484b55');circle(color,7);
    }else if(kind==='shape'&&index!==2){
      path(index?'M-9 8L0-9L9 8Z':'M0-10L10 0L0 10L-10 0Z');
    }else if(kind==='flag'){
      path('M-7-9H-5V9H-7Z',gray);path('M-5-9L9-4L-5 1Z');
    }else if(kind==='badge'||kind==='mark'){
      if(kind==='badge'){circle(color);ctx.scale(.7,.7)}
      path(['M-8-5L-5-8L0-3L5-8L8-5L3 0L8 5L5 8L0 3L-5 8L-8 5L-3 0Z','M-2-9H2L1 3H-1ZM-2 5H2V9H-2Z','M-9 0L-6-3L-2 2L6-8L9-5L-2 8Z'][index],kind==='badge'?white:color);
    }else if(kind==='star'){
      const star='M0-10L3-3L10-3L5 2L6 9L0 5L-6 9L-5 2L-10-3L-3-3Z';
      path(star,white);ctx.beginPath();ctx.rect(-10,-10,10*index,20);ctx.clip();path(star);
    }else if(kind==='pie'){
      circle(white);
      if(index){ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,9,-Math.PI/2,(index-1)*Math.PI/2);ctx.fillStyle='#494b54';ctx.fill()}
    }else if(kind==='box'||kind==='bars'){
      for(let i=0;i<4;i++){
        ctx.fillStyle=i<index+(n===4?1:0)?color:'#aaadb7';
        if(kind==='box')ctx.fillRect((i%2)*9-8.5,Math.floor(i/2)*9-8.5,8,8);
        else ctx.fillRect(-9+i*4.6,5-i*4,3.6,4+i*4);
      }
    }else circle(color);
    ctx.restore();
  }
  const urls=new Map();
  function url({key,index}){
    const id=key+':'+index;
    if(!urls.has(id)){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=40;
      draw(canvas.getContext('2d'),key,index,0,0,40);urls.set(id,canvas.toDataURL());
    }
    return urls.get(id);
  }
  function sample(key){
    const canvas=document.createElement('canvas'),set=icons.get(key);
    const w=set?set.tones.length*21:48,h=set?18:42;
    canvas.width=w*2;canvas.height=h*2;canvas.style.width=w+'px';canvas.style.height=h+'px';
    const ctx=canvas.getContext('2d');ctx.scale(2,2);
    if(set)set.tones.forEach((_,i)=>draw(ctx,key,set.tones.length-1-i,i*21,0,18));
    else for(let i=0;i<7;i++){
      ctx.fillStyle=shade(scales.get(key).stops,1-i/6);ctx.fillRect(0,i*6,w,5);
      ctx.fillStyle='#191c2766';ctx.fillRect(28+(i%3)*3,i*6+2,14-(i%3)*3,1);
    }
    return canvas;
  }
  return {icons,scales,shade,draw,url,sample};
})();
