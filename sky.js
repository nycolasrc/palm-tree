// Decorative pixel sky. Nothing here belongs to the Tree or its exports.
(()=>{
  const root=document.documentElement
  const board=document.getElementById('canvas-wrap')
  const library=document.getElementById('library')
  const sky=document.createElement('canvas')
  sky.id='pixel-sky'
  sky.setAttribute('aria-hidden','true')
  const ctx=sky.getContext('2d')
  if(!ctx)return

  // Rasterize each globe once. The front arc crosses the lit hemisphere.
  const palettes=[
    ['15182f','292953','495084','547e9d','66b3b2','a3e5ca','edffdf'],
    ['241830','4b294b','824159','ba6259','e49363','ffd08b','fff4cb'],
    ['171733','2f295c','4c478a','7b71ba','b494dc','ecc4ed','fff1f6']
  ]
  function globe(kind){
    const sprite=document.createElement('canvas')
    sprite.width=104
    sprite.height=72
    const g=sprite.getContext('2d')
    const colors=palettes[kind]
    const r=[24,18,21][kind]
    function dot(x,y,i){
      g.fillStyle='#'+colors[Math.max(0,Math.min(6,Math.floor(i)))]
      g.fillRect(52+x,36+y,1,1)
    }
    for(let y=-35;y<=35;y++)for(let x=-51;x<=51;x++){
      const u=(x*.954-y*.3)/r,v=(x*.3+y*.954)/r
      const d=u*u+v*v
      const ring=Math.hypot(u,v*4.6)
      const grain=((x*37+y*59+x*y*13)&15)/16
      if(kind!==1&&ring>1.24&&ring<2.07&&(v>0||d>1)){
        if(ring>1.77&&ring<1.86)continue
        dot(x,y,(ring>2?5:ring<1.36?2:3.7)+Math.sin(ring*42)+grain-(v<0?1:0))
      }else if(d<=1){
        const z=Math.sqrt(1-d)
        const light=.48*z-.56*u-.65*v
        const lat=v+.13*z+.022*Math.sin(14*u+5*v)+.013*Math.sin(27*u-8*v)
        let band=.53*Math.sin(lat*26)+.3*Math.sin(lat*59)
        if(kind===1){
          for(const [a,b,size] of [[-.38,-.4,.22],[.24,-.1,.31],[-.23,.42,.15],[.52,-.54,.1],[-.65,.05,.08]]){
            const dist=Math.hypot(u-a,v-b)/size
            if(dist<1)band=dist>.78?.65:-1.1
          }
        }
        const rim=d>.90?(light>0?1.4:.85):0
        dot(x,y,1.55+4*light+band+grain*.75+rim)
      }
    }
    return sprite
  }

  let timer,stars=[],planet,meteor,width,height,elapsed=0,last=0
  const random=Math.random
  const sprites=[]
  function resize(){
    width=sky.width=Math.ceil(sky.clientWidth/2)
    height=sky.height=Math.ceil(sky.clientHeight/2)
    stars=Array.from({length:Math.min(160,Math.ceil(width*height/3300))},()=>({
      x:Math.floor(random()*width),y:Math.floor(random()*height),
      phase:random()*6.28,speed:1+random()*1.8,big:random()<.25
    }))
  }
  function star(x,y,power,big){
    ctx.globalAlpha=power
    ctx.fillStyle='#efffff'
    ctx.fillRect(x,y,1,1)
    if(!big)return
    ctx.fillStyle='#a1ffe1'
    for(let i=1;i<=3;i++){
      ctx.globalAlpha=power**3*(1-i/4)
      ctx.fillRect(x,y-i,1,1)
      ctx.fillRect(x,y+i,1,1)
      if(i<3){
        ctx.fillRect(x-i,y,1,1)
        ctx.fillRect(x+i,y,1,1)
      }
    }
  }
  function frame(){
    const now=performance.now()
    elapsed+=Math.min(120,now-last)/1000
    last=now
    ctx.clearRect(0,0,width,height)
    for(const s of stars)star(s.x,s.y,.1+.9*(.5+.5*Math.sin(s.phase+elapsed*s.speed))**2,s.big)
    const t=(elapsed-planet.start)/planet.duration
    if(t>=1){
      planet={kind:(planet.kind+1)%3,start:elapsed+45+random()*50,duration:30+random()*12,y:random()<.5?.21:.76}
    }else if(t>=0){
      const sprite=sprites[planet.kind]??=globe(planet.kind)
      const size=width<300?68:104
      ctx.imageSmoothingEnabled=false
      ctx.globalAlpha=.83
      ctx.drawImage(sprite,Math.round(width-(width+size)*t),Math.round(height*(planet.y+.105*t)-size*.35),size,Math.round(size*.692))
    }
    const age=elapsed-meteor.start
    if(age>1.2){
      meteor={start:elapsed+6+random()*10,x:.47+random()*.49,y:random()*.52}
    }else if(age>=0){
      const x=Math.round(width*meteor.x-age*Math.min(200,width*.45))
      const y=Math.round(height*meteor.y+age*Math.min(height*.33,99))
      const power=Math.min(1,age*6,(1.2-age)*3)
      for(let i=1;i<=52;i++){
        ctx.globalAlpha=power*(1-i/53)**2
        ctx.fillStyle=i<9?'#d9fff6':i<26?'#77eeba':'#65b7ed'
        const dy=Math.round(i*Math.min(height*.33,99)/Math.min(200,width*.45))
        ctx.fillRect(x+i,y-dy,1,i<12?2:1)
        if(i%7===0)ctx.fillRect(x+i,y-dy+3,1,1)
      }
      star(x,y,power,true)
    }
  }
  const observer=new ResizeObserver(resize)
  function sync(){
    const visible=root.dataset.theme==='space'&&!root.classList.contains('motion-off')&&
      (library.open||!board.classList.contains('has-wallpaper'))
    if(!visible||document.hidden){
      clearInterval(timer)
      timer=null
      observer.disconnect()
      sky.remove()
      if(!visible)planet=null
      return
    }
    const host=library.open?document.body:board
    if(sky.parentNode!==host){
      if(library.open)host.append(sky)
      else host.insertBefore(sky,document.getElementById('grid-canvas'))
      resize()
      observer.observe(sky)
    }
    if(timer)return
    if(!planet){
      elapsed=0
      planet={kind:0,start:-5,duration:38,y:.19}
      meteor={start:2,x:.66,y:.13}
    }
    last=performance.now()
    frame()
    timer=setInterval(frame,66)
  }
  const changes=new MutationObserver(sync)
  for(const el of [root,board,library])changes.observe(el,{attributes:true,attributeFilter:['class','open','data-theme']})
  document.addEventListener('visibilitychange',sync)
  sync()
})()
