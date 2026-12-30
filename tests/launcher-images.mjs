import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
try{
  const p=await browser.newPage()
  await p.route('https://**',r=>r.abort())
  await p.addInitScript(()=>{
    const get=IDBObjectStore.prototype.get
    window.readImages=0
    IDBObjectStore.prototype.get=function(key){
      if(String(key).startsWith('images:'))window.readImages++
      return get.call(this,key)
    }
  })
  await p.goto((process.env.PALM_URL||'http://localhost:3000')+'/?launcher=1')
  await p.waitForSelector('#lib-items .lib-name')
  await p.evaluate(async()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const ctx=canvas.getContext('2d'),img=ctx.createImageData(512,512)
    for(let i=0;i<img.data.length;i+=4){
      img.data[i]=Math.random()*255;img.data[i+1]=Math.random()*255;img.data[i+2]=Math.random()*255;img.data[i+3]=255
    }
    ctx.putImageData(img,0,0)
    const src=canvas.toDataURL()
    const tree=JSON.parse(initialTree)
    tree.bgImages=[{id:'img1',src:0,x:0,y:0,w:100,h:100,layer:'base',opacity:100}]
    tree.bgImageCounter=2
    const data=JSON.stringify(tree)
    for(let i=0;i<32;i++){
      const record={...makeTree('Arte '+i,data),assetCount:1}
      await PalmCore.commitProject(draftDB,record,0,i===0,false,[src])
    }
  })
  for(let i=0;i<4;i++){
    await p.reload()
    await p.waitForSelector('#lib-items .lib-name')
    console.log(await p.evaluate(async()=>{
      const home=Math.round(performance.now()),banks=window.readImages
      document.querySelector('.palm-current .lib-name').click()
      while(library.open)await new Promise(requestAnimationFrame)
      if(treeName!=='Arte 0'||!bgImages[0].src.startsWith('data:image/png'))throw Error('image missing')
      return {home,banks,total:Math.round(performance.now()),opened:window.readImages}
    }))
  }
}finally{await browser.close()}
