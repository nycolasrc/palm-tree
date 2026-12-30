import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
try{
  const p=await browser.newPage()
  await p.route('https://**',r=>r.abort())
  await p.goto((process.env.PALM_URL||'http://localhost:3000')+'/?launcher=1')
  await p.waitForSelector('#lib-items .lib-name')
  await p.evaluate(async()=>{
    const state=JSON.parse(initialTree)
    for(let i=1;i<=1000;i++){
      const id='n'+i
      state.nodes[id]={...state.nodes.n1,id,x:i%20*250,y:Math.floor(i/20)*160}
      if(i%20&&i>1)state.wires.push({id:i,from:'n'+(i-1),to:id,fromSide:'right',toSide:'left'})
    }
    state.nodeIdCounter=1001;state.wireIdCounter=1001
    for(let i=0;i<30;i++)await commitProject(makeTree('Teste '+i,i?initialTree:JSON.stringify(state)),0,i===0)
  })
  for(let i=0;i<3;i++){
    await p.reload()
    await p.waitForSelector('#lib-items .lib-name')
    console.log(await p.evaluate(async()=>{
      const home=Math.round(performance.now()),cards=document.querySelectorAll('#lib-items article').length
      document.querySelector('.palm-current .lib-name').click()
      while(library.open)await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      return {home,cards,total:Math.round(performance.now()),nodes:Object.keys(nodes).length}
    }))
  }
}finally{await browser.close()}
