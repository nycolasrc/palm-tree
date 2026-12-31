// Expressions are parsed into lazy functions. No user input is executed as JS.
const GridMath=(()=>{
  const fail=(code='#ERRO!')=>{throw new Error(code)};
  const finite=x=>Number.isFinite(x)?x:fail('#NÚM!');
  const numeric=/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)%?$/;
  function literal(x){
    if(typeof x!=='string'||!numeric.test(x.trim()))return x;
    const s=x.trim();
    return finite(Number(s.replace(',','.').replace('%',''))/(s.endsWith('%')?100:1));
  }
  const num=x=>x==null||x===''?0:typeof x==='boolean'?+x:typeof literal(x)==='number'?literal(x):fail('#VALOR!');
  const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000+25569;
  const text=x=>typeof x==='boolean'?(x?'VERDADEIRO':'FALSO'):typeof x==='number'?String(+x.toPrecision(15)).replace('.',','):String(x??'');
  const priority=new Map([['=',1],['<>',1],['<',1],['>',1],['<=',1],['>=',1],['&',2],['+',3],['-',3],['*',4],['/',4],['^',5]]);
  const typeRank=x=>typeof x==='number'?0:typeof x==='string'?1:2;
  function binary(op,a,b){
    if(Array.isArray(a)||Array.isArray(b))fail('#VALOR!');
    if(op==='&'){
      const value=text(a)+text(b);
      return value.length<=32767?value:fail('#VALOR!');
    }
    if(priority.get(op)===1){
      const blank=typeof a==='string'||typeof b==='string'?'':0;
      const norm=x=>typeof x==='string'?x.toUpperCase():typeof x==='number'?+x.toPrecision(15):x??blank;
      a=norm(a);b=norm(b);
      // Keep text distinct from numbers without JavaScript's implicit conversion.
      if(typeof a!==typeof b){
        a=typeRank(a);b=typeRank(b);
      }
      return {'=':a===b,'<>':a!==b,'<':a<b,'>':a>b,'<=':a<=b,'>=':a>=b}[op];
    }
    a=num(a);b=num(b);
    switch(op){
      case '+':return finite(a+b);
      case '-':return finite(a-b);
      case '*':return finite(a*b);
      case '/':return b===0?fail('#DIV/0!'):finite(a/b);
      case '^':return finite(a**b);
    }
    fail();
  }
  function logical(value){
    if(Array.isArray(value))fail('#VALOR!');
    if(typeof value==='string'){
      const word=value.trim().toUpperCase();
      if(word==='FALSO'||word==='VERDADEIRO')return word==='VERDADEIRO';
    }
    return num(value)!==0;
  }
  function call(name,args){
    const arg=i=>args[i]();
    // Only read a return cell when the lookup or criterion selects its row.
    const readers=i=>args[i].range?.()??[args[i]];
    const count=(min,max=min)=>{if(args.length<min||args.length>max)fail('#VALOR!')};
    if(name==='SE'){count(2,3);return logical(arg(0))?arg(1):args.length===3?arg(2):false}
    if(name==='SEERRO'){
      count(2);
      try{return arg(0)}catch(e){if(e.message==='#CIRC!'||e.message==='#LIMITE!')throw e;return arg(1)}
    }
    if(name==='HOJE'){count(0);return day(new Date())}
    if(name==='PROCX'){
      count(3,4);
      const key=arg(0),keys=[arg(1)].flat(),results=readers(2);
      if(keys.length!==results.length)fail('#VALOR!');
      const i=keys.findIndex(x=>binary('=',x,key));
      return i>=0?results[i]():args[3]?arg(3):fail('#N/D');
    }
    if(name==='ABS'){count(1);return Math.abs(num(arg(0)))}
    if(name==='NAO'){count(1);return !logical(arg(0))}
    if(name==='ARRED'){
      count(2);
      const x=num(arg(0)),digits=Math.trunc(num(arg(1)));
      if(Math.abs(digits)>100)fail('#NÚM!');
      // Shift the decimal exponent without multiplying a binary half-cent.
      const shift=(value,n)=>{
        const [base,exp]=String(value).split('e');
        return Number(base+'e'+(Number(exp||0)+n));
      };
      const scaled=shift(Math.abs(x),digits);
      if(scaled>=Number.MAX_SAFE_INTEGER)return x;
      return finite(Math.sign(x)*shift(Math.round(scaled),-digits));
    }
    if(name==='CONT.SE'||name==='SOMASE'||name==='MEDIASE'){
      count(2,name==='CONT.SE'?2:3);
      const values=[arg(0)].flat(),criteria=arg(1);
      const [,op,raw]=/^(<>|>=|<=|>|<|=)?(.*)$/s.exec(text(criteria));
      const expected=literal(raw),amounts=args[2]?readers(2):null;
      if(amounts&&values.length!==amounts.length)fail('#VALOR!');
      let matches=0;
      const result=finite(values.reduce((total,x,i)=>{
        if(typeof expected==='number'&&typeof x!=='number'&&op!=='<>')return total;
        if(!binary(op||'=',x??'',expected))return total;
        if(name==='CONT.SE')return total+1;
        const amount=amounts?amounts[i]():x;
        if(typeof amount!=='number')return total;
        matches++;
        return total+amount;
      },0));
      return name==='MEDIASE'?(matches?result/matches:fail('#DIV/0!')):result;
    }
    count(1,255);
    const values=args.flatMap(fn=>{
      if(name==='CONT.NUM'&&fn.range)return fn.range().map(read=>{
        try{return read()}catch(e){
          if(!['#DIV/0!','#NÚM!','#VALOR!','#N/D','#NOME?','#ERRO!'].includes(e.message))throw e;
          return null;
        }
      });
      const value=fn();
      return ['SOMA','MEDIA','MINIMO','MAXIMO','MED','PRODUTO'].includes(name)&&fn.quoted?num(value):value;
    }),nums=values.filter(x=>typeof x==='number');
    const total=()=>finite(nums.reduce((x,y)=>x+y,0));
    switch(name){
      case 'E':return values.every(logical);
      case 'OU':return values.some(logical);
      case 'PRODUTO':return nums.length?finite(nums.reduce((x,y)=>x*y,1)):0;
      case 'MED':{
        if(!nums.length)fail('#NÚM!');
        nums.sort((a,b)=>a-b);
        const mid=Math.floor(nums.length/2);
        return nums.length%2?nums[mid]:finite((nums[mid-1]+nums[mid])/2);
      }
      case 'SOMA':return total();
      case 'MEDIA':return nums.length?total()/nums.length:fail('#DIV/0!');
      case 'MAXIMO':return nums.length?Math.max(...nums):0;
      case 'MINIMO':return nums.length?Math.min(...nums):0;
      case 'CONT.NUM':return nums.length;
      case 'CONT.VALORES':return values.filter(v=>v!==null).length;
      default:fail('#NOME?');
    }
  }
  const address=/^\$?([A-Z]{1,2})\$?([1-9]\d*)$/;
  function parse(source,read){
    if(source.length>4096)fail('#LIMITE!');
    const tokens=source.slice(1).match(/"(?:[^"]|"")*"|#REF!|(?:\d+(?:[.,]\d*)?|[.,]\d+)|[$_\p{L}][._$\p{L}\d]*|<>|<=|>=|\S/gu)||[];
    if(tokens.length>512)fail('#LIMITE!');
    let pos=0;
    const eat=t=>tokens[pos]===t&&++pos;
    const require=t=>eat(t)||fail();
    function coord(t){
      const m=address.exec(t?.toUpperCase()||'');
      if(!m)fail();
      return [+m[2]-1,[...m[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1];
    }
    function primary(){
      const t=tokens[pos++];
      if(!t)fail();
      if(t==='('){const result=expression();require(')');return result}
      if(t==='+'||t==='-'){const next=primary();return ()=>num(next())*(t==='-'?-1:1)}
      if(t.startsWith('"')&&t.length>1)return Object.assign(()=>t.slice(1,-1).replaceAll('""','"'),{quoted:true});
      const sheet=eat('!')?t:null;
      if(sheet||address.test(t.toUpperCase())){
        const [i,j]=coord(sheet?tokens[pos++]:t);
        if(!eat(':'))return ()=>read(i,j,sheet);
        const [k,l]=coord(tokens[pos++]);
        const range=()=>{
          if(Math.max(i,j,k,l)>=50)fail('#REF!');
          const result=[];
          for(let r=Math.min(i,k);r<=Math.max(i,k);r++)
            for(let c=Math.min(j,l);c<=Math.max(j,l);c++)result.push(()=>read(r,c,sheet));
          return result;
        };
        return Object.assign(()=>range().map(get=>get()),{range});
      }
      if(numeric.test(t))return ()=>literal(t);
      if(t==='#REF!')return ()=>fail('#REF!');
      const name=t.toUpperCase().normalize('NFD').replace(/\p{M}/gu,'');
      if(name==='VERDADEIRO'||name==='FALSO')return ()=>name==='VERDADEIRO';
      if(!eat('('))fail('#NOME?');
      const args=[];
      if(!eat(')')){
        do{args.push(expression())}while(eat(';'));
        require(')');
      }
      return ()=>call(name,args);
    }
    function expression(min=1){
      let left=primary();
      while(eat('%')){const prev=left;left=()=>num(prev())/100}
      while(priority.get(tokens[pos])>=min){
        const op=tokens[pos++],prev=left,right=expression(priority.get(op)+1);
        left=()=>binary(op,prev(),right());
      }
      return left;
    }
    const result=expression();
    if(pos!==tokens.length)fail();
    return result();
  }
  // Keep calculations in native units. Only the final display pass rounds values.
  const formatters=new Map();
  const automatic=new Intl.NumberFormat('pt-BR',{maximumSignificantDigits:15});
  const money=['BRL','USD','EUR'];
  function setLiteral(v,value){
    delete v.calc;
    delete v.literalType;
    if(typeof value==='number'){
      // Expand scientific notation so the decimal stays editable in pt-BR.
      const [base,exp]=String(Math.abs(value)).split('e');
      const digits=base.replace('.','');
      const point=base.split('.')[0].length+Number(exp||0);
      const decimal=point<=0?'0,'+'0'.repeat(-point)+digits:
        point>=digits.length?digits.padEnd(point,'0'):digits.slice(0,point)+','+digits.slice(point);
      v.text=(value<0?'-':'')+decimal;
    }else{
      v.text=text(value);
      if(value!=null)v.literalType=typeof value;
    }
  }
  function cellValue(v){
    if(v.literalType==='string')return v.text;
    if(v.literalType==='boolean'&&/^(VERDADEIRO|FALSO)$/.test(v.text))return v.text==='VERDADEIRO';
    if(!v.text)return null;
    if(v.numberFormat==='text')return v.text;
    let input=v.text.trim();
    const date=/^(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))$/.exec(input);
    if(date){
      const y=+(date[1]||date[6]),m=+(date[2]||date[5]),d=+(date[3]||date[4]);
      const dt=new Date(Date.UTC(y,m-1,d));
      return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dt.getTime()/86400000+25569:v.text;
    }
    const time=/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(input);
    if(time)return (+time[1]*3600+ +time[2]*60+Number(time[3]||0))/86400;
    input=input.replace(/^(R\$|US\$|€)\s*/,'');
    if(/^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?%?$/.test(input)&&
      (input.includes(',')||input.split('.').length>2||input!==v.text.trim()))input=input.replaceAll('.','');
    return numeric.test(input)?literal(input):v.text;
  }
  function display(v,value){
    const fmt=v.numberFormat;
    const formula=v.calc&&v.text.startsWith('=')&&fmt!=='text';
    const original=formula?text(value??0):v.text;
    if(!fmt||fmt==='auto'){
      if(formula&&/^=\s*hoje\s*\(\s*\)\s*$/i.test(v.text))return new Date().toLocaleDateString('pt-BR');
      if(fmt==='auto'&&typeof value==='number'&&(formula||numeric.test(v.text.trim())&&!/^[+-]?0\d|%$/.test(v.text.trim())))
        return automatic.format(value);
      return original;
    }
    if(typeof value!=='number')return original;
    if(fmt==='date'){
      const dt=new Date((Math.floor(value)-25569)*86400000);
      return Number.isFinite(dt.getTime())?dt.toLocaleDateString('pt-BR',{timeZone:'UTC'}):original;
    }
    if(fmt==='time'){
      const seconds=Math.round(((value%1+1)%1)*86400)%86400;
      return new Date(seconds*1000).toISOString().slice(11,seconds%60?19:16);
    }
    if(!money.includes(fmt)&&fmt!=='percent'&&fmt!=='number')return original;
    const digits=Number.isInteger(v.decimals)?Math.min(12,Math.max(0,v.decimals)):2;
    const group=v.grouping!==false,key=[fmt,digits,group].join('/');
    if(!formatters.has(key)){
      const opts={minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:group};
      if(fmt==='percent')opts.style='percent';
      if(money.includes(fmt))Object.assign(opts,{style:'currency',currency:fmt});
      formatters.set(key,new Intl.NumberFormat('pt-BR',opts));
    }
    return formatters.get(key).format(value);
  }
  function calculate(rows,errors,raw=false,resolve,checker=false){
    const cache=new Map(),active=new Set();
    let budget=250000;
    function read(i,j,grid=rows){
      if(--budget<0||active.size>200)fail('#LIMITE!');
      const v=grid?.[i]?.[j];
      if(!v)fail('#REF!');
      if(active.has(v))fail('#CIRC!');
      if(cache.has(v)){
        const value=cache.get(v);
        if(value instanceof Error)throw value;
        return value;
      }
      active.add(v);
      try{
        const value=v.calc&&v.numberFormat!=='text'&&v.text.startsWith('=')?parse(v.text,(r,c,name)=>read(r,c,name?(resolve?.(name)??null):grid)):cellValue(v);
        if(Array.isArray(value))fail('#VALOR!');
        cache.set(v,value);
        return value;
      }catch(e){cache.set(v,e);throw e}
      finally{active.delete(v)}
    }
    if(checker)return source=>{
      try{
        const result=parse(source,(r,c,name)=>read(r,c,name?(resolve?.(name)??null):rows));
        return result===true||typeof result==='number'&&result!==0;
      }catch{return false}
    };
    // One evaluation supplies both chart numbers and formatted cell labels.
    // Preserve the text-only path for unformatted literals, including oversized numbers.
    const numbers=raw==='both'?rows.map(()=>[]):null;
    const results=rows.map((row,i)=>row.map((v,j)=>{
      const plain=!v.calc&&!v.numberFormat;
      if(!raw&&plain)return v.text;
      try{
        const value=read(i,j);
        if(!numbers)return raw?value:display(v,value);
        numbers[i][j]=value;
        return plain?v.text:display(v,value);
      }catch(e){
        const code=e.message.startsWith('#')?e.message:'#LIMITE!';
        if(numbers){
          if(!(j in numbers[i]))numbers[i][j]=code;
          if(plain)return v.text;
        }
        errors?.set(v,code);
        return code;
      }
    }));
    if(!numbers)return results;
    // Plain literals normally cost no reads in text mode. At the safety limit
    // reproduce that budget independently instead of changing displayed errors.
    if(budget<0){
      errors?.clear();
      return {raw:numbers,results:calculate(rows,errors,false,resolve)};
    }
    return {raw:numbers,results};
  }
  // Only normalize new input. Existing Trees may use a decimal point.
  function brazilian(value){
    if(!value.startsWith('='))return /^[+-]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?%?$/.test(value.trim())?value.replaceAll('.',''):value;
    return value.replace(/"(?:[^"]|"")*(?:"|$)|(?<![\p{L}\d_.,])[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?(?![\p{L}\d_.,])/gu,
      token=>token.startsWith('"')?token:token.replaceAll('.',''));
  }
  function set(v,value){
    if(v.text!==value)delete v.literalType;
    v.text=value;
    if(v.numberFormat!=='text'&&value.startsWith('='))v.calc=true;else delete v.calc;
  }
  // Structural edits move absolute and relative addresses alike. Skip quoted text.
  function shift(rows,isRow,at,remove,sheet=""){
    const idx=isRow?1:0;
    const pattern=/"(?:[^"]|"")*"|[\p{L}_][\p{L}\d_]*\s*!\s*\$?[A-Z]{1,2}\$?\d+(?:\s*:\s*\$?[A-Z]{1,2}\$?\d+)?|\$?[A-Z]{1,2}\$?[1-9]\d*(?:\s*:\s*\$?[A-Z]{1,2}\$?[1-9]\d*)?/giu;
    function decode(value){
      const [,col,letters,row,index]=/^(\$?)([A-Z]+)(\$?)(\d+)$/.exec(value.toUpperCase());
      return [[...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1,+index-1,col,row];
    }
    function encode([x,y,col,row]){
      let name='';
      for(let n=x+1;n>0;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;
      return col+name+row+(y+1);
    }
    for(const line of rows)for(const v of line){
      if(!v.calc||v.text.length>4096)continue;
      v.text=v.text.replace(pattern,token=>{
        if(token.startsWith('"'))return token;
        const prefix=token.match(/^[^!]+!\s*/u)?.[0]||'';
        if(prefix.trimEnd().slice(0,-1).trim().toUpperCase()!==sheet.toUpperCase())return token;
        const points=token.slice(prefix.length).trim().split(/\s*:\s*/).map(decode);
        const positions=points.map(p=>p[idx]);
        if(remove&&positions.every(x=>x===at))return '#REF!';
        for(const p of points){
          if(remove){
            if(p[idx]>at||p[idx]===at&&Math.min(...positions)<at)p[idx]--;
          }else if(p[idx]>=at)p[idx]++;
        }
        return prefix+points.map(encode).join(':');
      });
    }
  }
  return {calculate,set,setLiteral,shift,cellValue,brazilian,typeRank};
})();
