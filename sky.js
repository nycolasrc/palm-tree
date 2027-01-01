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

  let timer,stars=[],planet,width,height,elapsed=0,last=0
  const random=Math.random
  const sprites=[]
  function resize(){
    const scale=Math.min(.5,960/Math.max(sky.clientWidth,sky.clientHeight,1))
    const w=Math.ceil(sky.clientWidth*scale),h=Math.ceil(sky.clientHeight*scale)
    if(!w||!h||w===width&&h===height)return
    width=sky.width=w
    height=sky.height=h
    stars=Array.from({length:Math.min(260,Math.ceil(width*height/1700))},()=>({
      x:Math.floor(random()*width),y:Math.floor(random()*height),
      phase:random()*6.28,speed:1+random()*1.8,big:random()<.25
    }))
  }
  // Cache the cross at 64 brightness levels, including the nonlinear halo.
  let atlas
  function starAtlas(){
    const sheet=document.createElement('canvas')
    sheet.width=64*5
    sheet.height=7
    const brush=sheet.getContext('2d')
    for(let level=0;level<64;level++){
      const x=level*5+2,power=level/63
      brush.globalAlpha=power
      brush.fillStyle='#efffff'
      brush.fillRect(x,3,1,1)
      brush.fillStyle='#d7e8ff'
      for(let i=1;i<=3;i++){
        brush.globalAlpha=power**3*(1-i/4)
        brush.fillRect(x,3-i,1,1)
        brush.fillRect(x,3+i,1,1)
        if(i<3){
          brush.fillRect(x-i,3,1,1)
          brush.fillRect(x+i,3,1,1)
        }
      }
    }
    return sheet
  }
  function frame(){
    const now=performance.now()
    elapsed+=Math.min(230,now-last)/1000
    last=now
    ctx.clearRect(0,0,width,height)
    ctx.fillStyle='#efffff'
    ctx.imageSmoothingEnabled=false
    for(const s of stars){
      const power=.1+.9*(.5+.5*Math.sin(s.phase+elapsed*s.speed))**2
      if(s.big){
        ctx.globalAlpha=1
        ctx.drawImage(atlas??=starAtlas(),Math.round(power*63)*5,0,5,7,s.x-2,s.y-3,5,7)
      }else{
        ctx.globalAlpha=power
        ctx.fillRect(s.x,s.y,1,1)
      }
    }
    const t=(elapsed-planet.start)/planet.duration
    if(t>=1){
      planet={kind:(planet.kind+1)%3,start:elapsed+45+random()*50,duration:30+random()*12,y:random()<.5?.21:.76}
    }else if(t>=0){
      const sprite=sprites[planet.kind]??=globe(planet.kind)
      const size=width<300?68:104
      ctx.globalAlpha=.83
      ctx.drawImage(sprite,Math.round(width-(width+size)*t),Math.round(height*(planet.y+.105*t)-size*.35),size,Math.round(size*.692))
    }
  }
  const observer=new ResizeObserver(()=>{if(active===sky)resize()})
  // A small field of merging light pools, interpolated by the compositor.
  // The work per frame stays bounded even on a 4K canvas.
  const lamp=document.createElement('canvas')
  lamp.id='glass-lamp'
  lamp.setAttribute('aria-hidden','true')
  const light=lamp.getContext('2d')
  const pools=[
    [.08,.50,.49,.22,.16,0],[.24,.45,.45,.12,.23,1.3],
    [.16,.53,.55,.08,.32,3],[.49,.64,.53,.18,.13,4.7],
    [.83,.56,.46,.24,.15,3.9],[.94,.46,.51,.13,.21,2.8],
    [.74,.48,.50,.09,.26,5.5]
  ]
  let pixels,field,aspect,lampTime=0
  function sizeLamp(){
    const w=lamp.clientWidth,h=lamp.clientHeight
    if(!w||!h)return
    const scale=80/Math.max(w,h)
    const cols=Math.max(1,Math.round(w*scale)),rows=Math.max(1,Math.round(h*scale))
    if(pixels&&pixels.width===cols&&pixels.height===rows)return
    lamp.width=cols
    lamp.height=rows
    for(const pool of pools)pool[10]=new Float32Array(cols)
    field=new Float32Array(cols)
    aspect=lamp.width/lamp.height
    pixels=light.createImageData(lamp.width,lamp.height)
  }
  function flow(){
    const now=performance.now()
    lampTime+=Math.min(230,now-last)*.001
    last=now
    if(!pixels)return
    const {width:w,height:h,data}=pixels
    for(const pool of pools){
      const [x,y,travel,r,speed,phase]=pool
      const t=lampTime*speed+phase
      pool[6]=x+.069*Math.sin(t*1.31+phase)
      pool[7]=y+travel*Math.sin(t)
      pool[8]=(r*(1+.12*Math.cos(2*t)))**2
      pool[9]=1+.25*Math.sin(t*2)
      // Cache horizontal distances once per column, vertical once per row.
      for(let x=0;x<w;x++){
        const dx=(x/w-pool[6])*aspect
        pool[10][x]=dx*dx
      }
    }
    for(let j=0,i=0;j<h;j++){
      field.fill(0)
      for(const pool of pools){
        const dy=(j/h-pool[7])*pool[9]
        const base=.014+dy*dy,radius=pool[8],horizontal=pool[10]
        for(let x=0;x<w;x++)field[x]+=radius/(horizontal[x]+base)
      }
      for(let x=0;x<w;x++){
        const f=field[x]
        const v=Math.min(1,Math.max(0,(f-.42)/1.05))
        const glow=v*v*(3-2*v)*.72+.28*f/(1+f)
        data[i++]=31
        data[i++]=151+30*glow
        data[i++]=151-16*glow
        data[i++]=glow*64
      }
    }
    light.putImageData(pixels,0,0)
  }
  const lampObserver=new ResizeObserver(()=>{if(active===lamp)sizeLamp()})
  const motion=document.getElementById('background-motion')
  const key='palm-background-motion'
  try{motion.checked=localStorage.getItem(key)!=='off'}catch{}
  motion.onchange=()=>{
    try{localStorage.setItem(key,motion.checked?'on':'off')}catch{}
    sync()
  }
  window.addEventListener('storage',event=>{
    if(event.key!==key)return
    motion.checked=event.newValue!=='off'
    sync()
  })
  let active=null
  // Leave the last frame on screen during input. No per-event timer churn.
  let idleJob=0,quietUntil=0,dragging=false
  function stop(){
    clearTimeout(timer)
    if(idleJob)cancelIdleCallback(idleJob)
    idleJob=0
  }
  function canPaint(){
    return active&&!document.hidden&&document.hasFocus()&&!dragging
  }
  function schedule(){
    if(!canPaint())return
    const interval=library.open?200:active===lamp?125:90
    timer=setTimeout(()=>{
      if(performance.now()<quietUntil)return schedule()
      if(window.requestIdleCallback)idleJob=requestIdleCallback(paint)
      else paint()
    },Math.max(interval,quietUntil-performance.now()))
  }
  function paint(deadline){
    idleJob=0
    if(!canPaint())return
    if(performance.now()>=quietUntil&&(!deadline||deadline.timeRemaining()>2)){
      if(active===lamp)flow()
      else frame()
    }
    schedule()
  }
  function postpone(){
    if(active)quietUntil=performance.now()+450
  }
  function resume(){
    stop()
    dragging=false
    postpone()
    schedule()
  }
  const passive={passive:true,capture:true}
  window.addEventListener('wheel',postpone,passive)
  window.addEventListener('keydown',postpone,passive)
  window.addEventListener('pointerdown',()=>{
    dragging=true
    stop()
  },passive)
  for(const event of ['pointerup','pointercancel','dragend','drop'])
    window.addEventListener(event,resume,passive)
  window.addEventListener('blur',stop)
  window.addEventListener('focus',resume)

  const opaque=matchMedia('(prefers-reduced-transparency: reduce)')
  opaque.addEventListener('change',sync)
  function sync(){
    const theme=root.dataset.theme
    const enabled=motion.checked&&!root.classList.contains('motion-off')&&!document.hidden&&
      (library.open?!opaque.matches:!board.classList.contains('has-wallpaper'))
    const layer=!enabled?null:theme==='glass'&&light?lamp:theme==='space'?sky:null
    const host=library.open?document.body:board
    if(active&&active===layer&&active.parentNode===host)return
    stop()
    observer.disconnect()
    lampObserver.disconnect()
    active?.remove()
    active=layer
    if(theme!=='space')planet=null
    if(layer!==sky&&width&&!document.hidden){
      sky.width=width=height=0
      stars=[]
    }
    if(layer!==lamp&&pixels){
      lamp.width=0
      pixels=field=null
    }
    if(!layer)return
    if(library.open)host.append(layer)
    else host.insertBefore(layer,document.getElementById('grid-canvas'))
    last=performance.now()
    if(layer===lamp){
      sizeLamp()
      lampObserver.observe(lamp)
      flow()
      schedule()
      return
    }
    resize()
    observer.observe(sky)
    if(!planet){
      elapsed=0
      planet={kind:0,start:-5,duration:38,y:.19}
    }
    last=performance.now()
    frame()
    schedule()
  }
  const changes=new MutationObserver(sync)
  for(const el of [root,board,library])changes.observe(el,{attributes:true,attributeFilter:['class','open','data-theme']})
  document.addEventListener('visibilitychange',sync)
  sync()
})()
