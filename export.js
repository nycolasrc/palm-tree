// Export both formats from the same renderer. Never allocate a Tree-sized canvas.
(() => {
  const status=document.createElement('dialog');
  status.id='export-progress';
  document.body.append(status);
  status.onkeydown=e=>e.stopPropagation();
  function tile(area,x,y,width,height) {
    if (!status.open) throw new DOMException('Cancelado','AbortError');
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    renderExportTile(canvas,area.x+x/area.scale,area.y+y/area.scale,area.scale);
    const rgba=canvas.getContext('2d').getImageData(0,0,width,height).data;
    canvas.width=canvas.height=0;
    return rgba;
  }

  // PNG uses network byte order and a CRC over the type and data of each chunk.
  const uint32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
  const ascii=s=>new TextEncoder().encode(s);
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  function chunk(type,data) {
    const tag=ascii(type);
    let crc=0xffffffff;
    for(const bytes of [tag,data]) for(const b of bytes) crc=(crc>>>8)^crcTable[(crc^b)&255];
    return new Blob([uint32(data.length),tag,data,uint32(~crc)]);
  }
  async function png(area) {
    const {width,height}=area;
    const header=new Uint8Array([...uint32(width),...uint32(height),8,6,0,0,0]);
    const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header)];
    const compressor=new CompressionStream('deflate');
    const writer=compressor.writable.getWriter();
    const reading=compressor.readable.pipeTo(new WritableStream({
      write(bytes){parts.push(chunk('IDAT',bytes))}
    }));
    const rows=Math.max(1,Math.min(4096,Math.floor(4000000/width)));
    try {
      for(let y=0;y<height;y+=rows){
        const h=Math.min(rows,height-y);
        // Each scanline starts with filter 0. Stitch wide tiles before compression.
        const strip=new Uint8Array((4*width+1)*h);
        for(let x=0;x<width;x+=4096){
          const w=Math.min(4096,width-x);
          const pixels=tile(area,x,y,w,h);
          for(let row=0;row<h;row++)
            strip.set(pixels.subarray(row*w*4,(row+1)*w*4),row*(4*width+1)+1+x*4);
        }
        await writer.write(strip);
        status.textContent='Exportando PNG · '+Math.round(100*(y+h)/height)+'%';
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    } finally {
      await writer.close();
      await reading;
    }
    parts.push(chunk('IEND',new Uint8Array()));
    return new Blob(parts,{type:'image/png'});
  }

  // Lossless RGB PDF pages with shared dimensions, in reading order.
  async function pdf(area) {
    const {width,height}=area;
    const side=Math.max(3200,1600*area.scale);
    const cols=Math.ceil(width/side),rows=Math.ceil(height/side);
    const w=Math.ceil(width/cols), h=Math.ceil(height/rows);
    const objects=['','<< /Type /Catalog /Pages 2 0 R >>',''];
    const kids=[];
    for(let row=0;row<rows;row++) for(let col=0;col<cols;col++){
      status.textContent='Exportando PDF · '+(kids.length+1)+' / '+(rows*cols);
      const rgba=tile(area,col*w,row*h,w,h);
      const rgb=new Uint8Array(w*h*3);
      for(let i=0,j=0;i<rgba.length;i+=4){
        rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];
      }
      const compressed=await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).blob();
      const id=objects.length;
      const pw=+(w*.75/area.scale).toFixed(5),ph=+(h*.75/area.scale).toFixed(5);
      kids.push(id+' 0 R');
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
      objects.push(new Blob([`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.size} >>\nstream\n`,compressed,'\nendstream']));
      const draw=`q ${pw} 0 0 ${ph} 0 0 cm /Im Do Q\n`;
      objects.push(`<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
    }
    objects[2]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    const parts=[new Blob(['%PDF-1.4\n%âãÏÓ\n'])];
    let offset=parts[0].size;
    const xref=['0000000000 65535 f '];
    for(let i=1;i<objects.length;i++){
      xref.push(String(offset).padStart(10,'0')+' 00000 n ');
      const obj=new Blob([i+' 0 obj\n',objects[i],'\nendobj\n']);
      parts.push(obj);
      offset+=obj.size;
    }
    parts.push(`xref\n0 ${objects.length}\n${xref.join('\n')}\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
    return new Blob(parts,{type:'application/pdf'});
  }
  async function run(format) {
    const b=treeBounds();
    if(!b)return PalmUI.notice('A Tree está vazia.');
    const w=b.maxX-b.minX+120,h=b.maxY-b.minY+120;
    const scale=Math.min(3,Math.sqrt(200000000/(w*h)),1000000/Math.max(w,h));
    if(!Number.isFinite(scale)||scale<=0)return PalmUI.notice('Dimensões inválidas.');
    if(scale<3 && !await PalmUI.confirm('Esta Tree excede o limite de exportação em 3×. Exportar em resolução reduzida?'))return;
    const area={x:b.minX-60,y:b.minY-60,width:Math.ceil(w*scale),height:Math.ceil(h*scale),scale};
    status.textContent='Preparando exportação…';
    status.showModal();
    try {
      await prepareExportAssets();
      const blob=await (format==='png'?png(area):pdf(area));
      if(!status.open)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=treeName+'.'+format;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    } catch(err) {
      if(err.name!=='AbortError')PalmUI.notice('Não foi possível exportar. '+err.message);
    } finally {releaseExportAssets();status.close()}
  }
  for(const format of ['png','pdf']) document.getElementById('btn-export-'+format).onclick=()=>run(format);
})();
