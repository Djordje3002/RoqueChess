'use strict'

// A small studio environment evaluated from the view-space reflection vector.
// The visible softboxes move across the lathed profiles as the pieces turn.
const pieceVertex = `
  attribute float finish;
  varying vec3 N, V, P;
  varying float surface;
  void main(){
    vec4 point = modelViewMatrix*vec4(position,1.);
    N = normalMatrix*normal;
    V = -point.xyz;
    P = position;
    surface = finish;
    gl_Position=projectionMatrix*point;
  }`
const pieceFragment = `
  varying vec3 N,V,P;
  varying float surface;
  uniform float sideBlur,clock,sheen;
  uniform vec3 bounce,finishMix;
  uniform sampler2D noiseMap;
  float softbox(vec3 dir,vec2 center,vec2 size,float softness){
    vec2 uv=vec2(atan(dir.x,dir.z),asin(clamp(dir.y,-1.,1.)));
    vec2 d=abs(uv-center)-size;
    return 1.-smoothstep(-softness,softness,length(max(d,0.))+min(max(d.x,d.y),0.));
  }
  void main(){
    if(surface>2.5 && P.y>1.035 && abs(P.x+.176+.71*(P.y-1.375))<.066)discard;
    vec3 n=normalize(N),v=normalize(V);
    if(!gl_FrontFacing)n=-n;
    float up=clamp(n.y*.5+.5,0.,1.);
    float grain=texture2D(noiseMap,vec2(P.x*.43+P.z*.37+sin(P.y*3.)*.027,P.y*1.6)).r;
    float streak=texture2D(noiseMap,vec2(P.x*.58-P.z*.37,P.y*13.+grain*.11)).r;
    float fine=texture2D(noiseMap,gl_FragCoord.xy/256.).r-.5;
    float glint=sin(P.y*308.+grain*4.)*.004;
    vec3 r=reflect(-v,n);
    float fres=pow(1.-max(dot(n,v),0.),3.);
    float f=sideBlur*.13+abs(fine)*.012;
    float key=softbox(r,vec2(-1.13+clock,.46),vec2(.27,.92),.195+f);
    float keyEdge=softbox(r,vec2(-1.55+clock,.56),vec2(.036,.86),.065+f);
    float rim=softbox(r,vec2(2.06,.3),vec2(.22,1.04),.23+f);
    float fill=softbox(r,vec2(.72+clock,.82),vec2(.39,.52),.47+f);
    float strip=softbox(r,vec2(-2.27,.38),vec2(.056,1.32),.087+f);
    float hair=softbox(r,vec2(1.50,.18),vec2(.033,.94),.048+f);
    float ceiling=smoothstep(.78,1.,r.y);
    float floorLight=smoothstep(.22,.93,-r.y);
    float K=clamp(dot(n,normalize(vec3(-.64,.77,.48))),0.,1.);
    vec3 spec=vec3(1.,.94,.85)*(.56*key+.63*keyEdge+.88*strip+.22*fill+.73*ceiling)
      +(.53*vec3(1.,.81,.55)+bounce*.47)*(rim*.91+hair*.70)+fres*vec3(.34,.26,.19);
    vec3 base=vec3(.023,.018,.018)+vec3(.114,.099,.084)*pow(K,2.)+bounce*(.037+.105*floorLight+.052*fres);
    base+=vec3(.064,.055,.051)*smoothstep(.22,.97,up);
    base+=vec3((grain-.5)*.045+glint+(streak-.5)*.02);
    vec3 ebony=base+spec*(.42+.55*fres+.13*(grain-.5));
    vec3 body=vec3(1.,.924,.775)*(.35+K*.54+up*.135+grain*.04);
    vec3 ivory=body+spec*.29+bounce*(1.-K)*.09+glint;
    float sky=.12+.29*up+.29*K+.21*floorLight;
    vec3 brass=vec3(1.,.65,.276)*(sky+.115*(grain-.5)+.072*(streak-.5))+
      vec3(1.,.81,.53)*spec+vec3(.13,.069,.012)*sin(r.y*9.)+glint;
    brass+=vec3(.28,.225,.16)*smoothstep(.47,.95,spec.r);
    vec3 color=ebony*finishMix.x+ivory*finishMix.y+brass*finishMix.z;
    if(surface>.5 && surface<2.5)color=surface<1.5?brass:vec3(.049,.035,.024)+fine*.03;
    if(!gl_FrontFacing && surface>2.5)color*=.11;
    // A narrow reflection runs up the moulding when the last section seats.
    float stripe=(P.y+P.x*.38)-mix(-3.,3.,sheen);
    color+=vec3(1.,.79,.47)*exp(-stripe*stripe*6.)*(.13+.31*fres)*sin(sheen*3.14159);
    color+=fine*.032;
    gl_FragColor=vec4(color,1.);
  }`

function createStudio(canvas,order){
  const T=window.THREE
  if(!T || !canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'}))return null
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setClearColor(0,0)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.1,130)
  const models=carvePieces(T), minis=carvePieces(T,0)
  const pick=new T.Raycaster()
  const center=new T.Vector3()
  const PI=Math.PI, tau=PI*2
  let seed=814269
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const noise=new T.DataTexture(Uint8Array.from({length:65536},()=>random()*255),256,256,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.minFilter=noise.magFilter=T.LinearFilter; noise.needsUpdate=true
  function shader(id=0) {
    return new T.ShaderMaterial({
      uniforms:{finishMix:{value:new T.Vector3(1-id,id,0)},bounce:{value:new T.Color(1,.26,.11)},sideBlur:{value:0},clock:{value:0},sheen:{value:0},noiseMap:{value:noise}},
      vertexShader:pieceVertex,fragmentShader:pieceFragment,side:T.DoubleSide,
      transparent:false
    })
  }
  const hero=order.map((name,i)=>{
    const group=new T.Group()
    group.material=shader()
    const data=models[name]
    group.whole=new T.Mesh(data.geometry,group.material)
    group.add(group.whole)
    group.modules=data.sections.map(part=>{
      const mesh=new T.Mesh(part.geometry,group.material)
      group.add(mesh)
      return mesh
    })
    group.userData.index=i
    scene.add(group)
    return group
  })
  const study=hero.map(model=>model.material.uniforms)
  const outgoing=new T.Mesh(models.king.geometry,hero[0].material)
  const clamp=x=>Math.max(0,Math.min(x,1))
  const ramp=x=>clamp(x)**2*(3-2*clamp(x))
  // Give every joint its own start time. Reversing this function closes
  // the lower joints first while keeping the assembly centered.
  function separate(group,model,amount){
    const open=amount>.0001
    group.whole.visible=!open
    const count=group.modules.length
    const stride=model.h*.68/(count-1)
    let spread=0
    for(let i=0;i<count;i++){
      const part=group.modules[i]
      part.visible=open
      if(!open)continue
      const phase=ramp((amount-.29*(count-1-i)/(count-1))/.71)
      // Wide parts near the foot need extra clearance in perspective.
      if(i)spread+=Math.max(stride,i===1?.76:i===2?.61:.51)*phase
      part.position.y=spread
      part.rotation.y=(i%2===0?1:-1)*Math.sin(phase*PI)*.72
    }
    if(open)for(const part of group.modules)part.position.y-=spread*.5
    return spread
  }
  const labels=document.querySelector('.callouts')
  const anchor=new T.Vector3()
  let annotated=-1
  function annotate(index,opacity){
    const group=hero[index],model=models[order[index]]
    if(opacity<.002){
      if(annotated>=0){labels.replaceChildren();annotated=-1}
      return
    }
    if(annotated!==index){
      labels.innerHTML=model.sections.map((part,j)=>
        '<div class="part-label '+(j%2?'right':'left')+'"><i></i>'+part.label+'</div>').join('')
      annotated=index
    }
    group.modules.forEach((mesh,j)=>{
      const label=labels.children[j]
      const fade=ramp(opacity*1.37-.37*(group.modules.length-j-1)/(group.modules.length-1))
      anchor.set(0,model.sections[j].center,0).applyMatrix4(mesh.matrixWorld).project(camera)
      const radius=[.89,1,.72,.81,.82,.78][j]
      const pad=height*camera.projectionMatrix.elements[5]*.5*group.scale.x*radius/camera.position.length()
      const inset=Math.min(width*(j<=1?.236:.198),pad+Math.min(width*.024,height*.04))
      const x=(anchor.x+1)*.5*width+(j%2?1:-1)*(inset+10*(1-fade))
      const y=(1-anchor.y)*height*.5
      label.style.transform='translate3d('+x+'px,'+y+'px,0)'
      label.style.opacity=fade
    })
  }
  scene.add(outgoing)
  const deck=new T.Group()
  scene.add(deck)
  function tex(w,h,paint){
    const cv=document.createElement('canvas')
    cv.width=w;cv.height=h
    paint(cv.getContext('2d'),w,h)
    const map=new T.CanvasTexture(cv)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    return map
  }
  const surface=tex(1536,1536,(c,w)=>{
    c.fillStyle='#261913';c.fillRect(0,0,w,w)
    const unit=w/8.64, inset=.32*unit
    for(let j=0;j<8;j++) for(let i=0;i<8;i++){
      const x=inset+i*unit,y=inset+j*unit
      const light=(i+j)%2===0
      c.fillStyle=light?'#cfb18a':'#594033'
      c.fillRect(x,y,unit+1,unit+1)
      c.save(); c.beginPath(); c.rect(x,y,unit,unit);c.clip()
      c.translate(x+unit/2,y+unit/2);c.rotate((random()-.5)*.16+(light?0:PI/2))
      for(let k=0;k<260;k++){
        const b=(random()-.5)*unit*1.2
        c.strokeStyle=random()<.61?'#1e10080c':'#fff3d614'
        c.lineWidth=random()*2.3
        c.beginPath();c.moveTo(-unit,b)
        c.bezierCurveTo(-unit*.12,b+random()*6,unit*.2,b-8,unit,b-11);c.stroke()
      }
      c.restore()
    }
    c.lineWidth=1.8;c.strokeStyle='#bc9257'
    for(const d of [7,inset-3])c.strokeRect(d,d,w-2*d,w-2*d)
    c.fillStyle='#f7d499';c.textAlign='center';c.textBaseline='middle';c.font='500 24px Georgia'
    for(let i=0;i<8;i++){
      const a=inset+(i+.5)*unit
      c.fillText('abcdefgh'[i],a,w-inset/2)
      c.fillText(8-i,inset/2,a)
    }
    const g=c.createLinearGradient(0,0,w,w*.35)
    g.addColorStop(0,'#ffedc825');g.addColorStop(1,'#14050229');c.fillStyle=g;c.fillRect(0,0,w,w)
  })
  function flat(mesh,x,y,z,rotated=true){
    if(rotated)mesh.rotation.x=-PI/2
    mesh.position.set(x,y,z)
    return mesh
  }
  function box(w,h,y,color){
    const m=new T.Mesh(new T.BoxGeometry(w,h,w),new T.MeshBasicMaterial({color}))
    m.position.y=y;deck.add(m)
  }
  box(8.64,.155,-.082,'#382118');box(8.66,.026,-.169,'#bb8c52');box(8.63,.17,-.263,'#251511')
  box(8.45,.064,-.371,'#140c0a')
  const plane=new T.PlaneGeometry(1,1)
  const board=flat(new T.Mesh(plane,new T.MeshBasicMaterial({map:surface})),0,.003,0)
  board.scale.set(8.64,8.64,1);deck.add(board)
  const penumbra=tex(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#020000fa');g.addColorStop(.33,'#090403ba');g.addColorStop(.69,'#05020036');g.addColorStop(1,'#00000000')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  function shadow(parent){
    const mesh=flat(new T.Mesh(plane,new T.MeshBasicMaterial({map:penumbra,transparent:true,depthWrite:false})),0,.018,0)
    parent.add(mesh)
    return mesh
  }
  const under=shadow(deck)
  under.position.set(.23,-.58,.35);under.scale.set(14,12,1)
  const movingShadow=shadow(deck)
  // Two strips can describe any straight move or either leg of a knight jump.
  const path=Array.from({length:2},()=>{
    const m=flat(new T.Mesh(plane,new T.MeshBasicMaterial({
      color:0xffe298,transparent:true,depthWrite:false
    })),0,.034,0)
    deck.add(m)
    return m
  })
  const wave=flat(new T.Mesh(new T.RingGeometry(.46,.489,72),new T.MeshBasicMaterial({
    color:0xffe4a7,transparent:true,depthWrite:false
  })),0,.036,0)
  deck.add(wave)
  function trace(a,b,alpha){
    path[0].visible=path[1].visible=false
    if(alpha<=0||a<0||b<0)return
    const x=a%8-3.5,z=3.5-(a>>3)
    const dx=b%8-a%8,dz=(a>>3)-(b>>3)
    function segment(m,sx,sz,dx,dz){
      m.visible=true
      m.position.set(sx+dx*.5,.034,sz+dz*.5)
      m.scale.set(Math.hypot(dx,dz)+.034,.048,1)
      m.rotation.z=Math.atan2(-dz,dx)
      m.material.opacity=alpha
    }
    if(Math.abs(dx*dz)===2){
      const longX=Math.abs(dx)===2
      const u=longX?dx:0,v=longX?0:dz
      segment(path[0],x,z,u,v)
      segment(path[1],x+u,z+v,dx-u,dz-v)
    }else segment(path[0],x,z,dx,dz)
  }
  const discs=new T.Group()
  deck.add(discs)
  const marks=Array.from({length:32},()=>{
    const group=new T.Group()
    const gold=new T.MeshBasicMaterial({color:0xffde94,transparent:true,depthWrite:false})
    const inside=new T.MeshBasicMaterial({color:0xfff0c9,transparent:true,depthWrite:false})
    group.add(flat(new T.Mesh(new T.RingGeometry(.221,.244,40),gold),0,.02,0))
    group.add(flat(new T.Mesh(new T.CircleGeometry(.116,32),inside),0,.022,0))
    discs.add(group);return group
  })
  const glow=Array.from({length:2},(_,i)=>{
    const mat=new T.MeshBasicMaterial({color:i?'#ffe681':'#ffbd47',transparent:true,opacity:.54,depthWrite:false})
    const square=flat(new T.Mesh(plane,mat),0,.012,0)
    deck.add(square);return square
  })
  const team=[shader(1),shader(0)]
  const army=Array.from({length:32},(_,i)=>{
    const piece=new T.Mesh(minis.pawn.geometry,team[i<16?0:1])
    deck.add(piece)
    return {piece,shade:shadow(deck)}
  })
  const sizes={king:.479,queen:.5,rook:.45,bishop:.449,knight:.435,pawn:.374}
  let width=1,height=1,aspect=1
  function resize(w,h){
    width=w;height=h;aspect=w/h
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3850000/(w*h))))
    renderer.setSize(w,h,false)
  }
  function project(x,y){
    const b=canvas.getBoundingClientRect()
    pick.setFromCamera({x:(x-b.left)/width*2-1,y:1-(y-b.top)/height*2},camera)
  }
  function pickSquare(x,y) {
    project(x,y)
    const hit=pick.intersectObject(board,false)[0]
    if(!hit)return -1
    const file=Math.floor((hit.uv.x-.5)*8.64+4), rank=Math.floor((hit.uv.y-.5)*8.64+4)
    return file>=0&&file<8&&rank>=0&&rank<8?rank*8+file:-1
  }
  function pickPiece(x,y){
    project(x,y)
    const surfaces=hero.filter(m=>m.visible).flatMap(g=>g.whole.visible?[g.whole]:g.modules)
    const hit=pick.intersectObjects(surfaces,false)[0]
    return hit?hit.object.parent.userData.index:-1
  }
  function paintBoard(state){
    const {time,focus,opening,travel,spots,hover,move,actors}=state
    deck.visible=focus>.001
    if(!deck.visible)return
    const enter=1-focus, dim=1-opening
    deck.position.set(0,-enter*6.8,0)
    deck.rotation.y=enter*.77
    deck.scale.setScalar(.77+.23*focus)
    const {trail,land}=state
    const target=trail?trail.to:hover
    const ink=trail?1-ramp(land):.86
    trace(trail?trail.from:state.from,target,ink*dim*focus)
    wave.visible=!!trail && land>0 && land<1 && dim>.01
    if(wave.visible){
      wave.position.set(move.x,.036,move.z)
      wave.scale.setScalar(.89+1.35*(1-(1-land)**3))
      wave.material.opacity=dim*(1-land)**2
    }
    discs.visible=opening<.99 && !travel
    if(discs.visible)marks.forEach((m,i)=>{
      const q=spots[i]; m.visible=q!==undefined
      if(!m.visible)return
      const selected=q===hover
      const pulse=Math.sin(time*3.2+i*.3)
      m.position.set((q%8)-3.5,0,3.5-(q>>3))
      const bloom=ramp((land-.009*i)/.64)*ramp((state.swap-.4)/.6)
      m.scale.setScalar((selected?1.38:.86+pulse*.1)*dim*focus*bloom)
      m.children[0].material.opacity=selected?1:.86
      m.children[1].material.opacity=selected?1:.7
    })
    movingShadow.visible=opening<.999
    movingShadow.position.set(move.x+.055,.026,move.z+.058)
    movingShadow.scale.setScalar(1.32+move.lift*.66)
    movingShadow.material.opacity=.84*dim*(1-move.lift*.66)*focus
    glow.forEach((g,i)=>{
      const sq=opening>.5?state.highlight[i]:(i===0?state.from:target)
      g.visible=sq!==undefined && sq>=0
      if(g.visible)g.position.set(sq%8-3.5,.012,3.5-(sq>>3))
    })
    army.forEach(({piece,shade},i)=>{
      const data=actors[i],delay=(i%8)*.033+(i<16?0:.13)
      const f=Math.max(0,Math.min(1,(opening-delay)*1.62))
      piece.visible=shade.visible=!!data && f>.001 && data.size>.001
      if(!piece.visible)return
      const s=sizes[data.name]*f*data.size, {geometry,h}=minis[data.name]
      piece.geometry=geometry
      piece.position.set(data.x,.008+h*s*.5+data.lift+Math.sin(PI*f)*.59,data.z)
      piece.scale.setScalar(s)
      piece.rotation.y=data.name==='knight'?(i<16?-1:1)*1.11:.19
      piece.rotation.z=data.tilt
      shade.position.set(data.x+.056,.023,data.z+.059)
      shade.scale.setScalar(s*2.68)
      shade.material.opacity=.84*f*(1-data.lift*.63)
    })
  }
  const mix=(a,b,t)=>a*(1-t)+b*t
  function carouselRipple(s,distance,energy,focus){
    if(s.quiet || focus>.6)return 0
    const pulse=Math.sin(PI*Math.min(1,distance))
    return pulse*(.22+.2*Math.abs(energy))*(1-ramp(focus*2))
  }
  function render(s){
    const {time,intro,position,angles,focus,opening,turn,velocity,px,py,move,spin,materials}=s
    const compact=s.compact
    const exploded=s.split*(1-ramp(focus*2.5))
    const energy=Math.tanh(velocity*.3)
    const hSpan=compact?Math.max(9.13,4.33/aspect):Math.max(7.12,5.65/aspect)
    // Leave room for the front corner of the board and for the taller back rank.
    const boardFit=compact?Math.max(10.97/aspect,21.8):Math.max(12.52,10.82/(aspect*.55))
    const orbit=turn*opening
    const bSpan=boardFit*(1+.31*Math.abs(Math.sin(2*orbit))-.055*s.travel)
    const scale=mix(hSpan,bSpan,focus)
    const altitude=mix(.088+py*.059+exploded*.079,1.034-opening*.30-.087*s.travel,focus)+.12*Math.sin(focus*PI)
    const theta=focus*(-.13+.13*opening+orbit+px*.028+s.travel*.117)
    const radius=scale/(2*Math.tan(14*PI/180))
    const cx=mix(.5,compact?.5:.312,focus)
    const cy=mix(compact?.39:.435,compact?.323:.47,focus)
    camera.position.set(Math.sin(theta)*Math.cos(altitude)*radius,Math.sin(altitude)*radius,Math.cos(theta)*Math.cos(altitude)*radius)
    camera.lookAt(center)
    camera.setViewOffset(width,height,(.5-cx)*width,(.5-cy)*height,width,height)
    camera.updateProjectionMatrix()
    paintBoard(s)
    const exchange=s.departing && s.swap<1 && focus>.98
    outgoing.visible=!!exchange && s.swap<.46
    if(outgoing.visible){
      const {name,x,z,angle}=s.departing
      const t=s.swap/.46, shrink=.5+.5*Math.cos(PI*t)
      const size=sizes[name]*shrink*(1-opening)
      outgoing.geometry=models[name].geometry
      outgoing.material=hero[order.indexOf(name)].material
      outgoing.position.set(x,.023+size*models[name].h/2+1.18*(1-shrink),z)
      outgoing.scale.setScalar(size)
      outgoing.rotation.y=angle+(1-shrink)*PI
    }
    hero.forEach((mesh,i)=>{
      const d=((i-position+63)%6+6)%6-3
      const a=Math.abs(d), outer=Math.min(1,a)
      const side=(1-Math.cos(outer*PI))*.5
      const data=models[order[i]], base=sizes[order[i]]
      const arrive=exchange?Math.max(0,(s.swap-.29)/.71):1
      const show=(1-opening)*(.5-.5*Math.cos(PI*arrive))
      mesh.visible=a<1.72 && show>.001 && (focus<.6 || a<.5)
      if(!mesh.visible)return
      const lateral=(compact?.51:.474)*aspect*hSpan
      const x=d*lateral*(1+side*(.14+exploded*.62)+focus*3.5)
      const float=Math.sin(time*1.24+i*2)*.064
      const y=float+side*.42+py*.087+Math.sin(PI*outer)*.54
      const stack=exploded*(1-ramp((a-.08)*1.55))
      const ripple=carouselRipple(s,a,energy,focus)
      const gap=separate(mesh,data,Math.max(ripple,stack))
      const scaleH=4.46/(data.h+gap)*(1-side*(compact?.56:.526))
      const size=mix(scaleH,base,focus)*show
      mesh.scale.setScalar(size)
      mesh.position.set(x+mix(px*.13,move.x,focus),mix(y+(1-intro)*3.6,move.lift+size*data.h/2+.023,focus)+1.7*Math.sin(focus*PI),-side*1.8+focus*move.z)
      const face=order[i]==='knight'?.47:order[i]==='king'?-.3:.24
      mesh.rotation.order='ZXY'
      const pose=face+angles[i]+px*.34+Math.sin(time*.62)*.175+(1-intro)*3.42+d*2.15
      const lean=-.196+.032*Math.sin(time+.9)-px*.072+d*.45-energy*.21+(1-intro)*.68
      mesh.rotation.y=mix(pose,face+(move.yaw||0),focus)+spin+focus*tau+Math.sin(stack*PI)*.85
      mesh.rotation.x=mix(-.069+py*.15+side*.31+(1-intro)*.35,-.01,stack)*(1-focus)
      mesh.rotation.z=mix(mix(lean,-.026-px*.027,stack),move.tilt,focus)
      const u=study[i]
      u.finishMix.value.fromArray(materials)
      u.bounce.value.copy(s.light)
      u.clock.value=px*.185+Math.sin(time*.75)*.095
      u.sideBlur.value=side
      u.sheen.value=s.sheen*(1-side)*(1-focus)
    })
    renderer.render(scene,camera)
    const nearest=Math.round(position)
    const fade=ramp((exploded-.62)/.38)*(1-ramp(Math.abs(nearest-position)*4))
    annotate(((nearest%6)+6)%6,s.annotate?fade:0)
  }
  return {resize,render,pickPiece,pickSquare}
}
