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
  uniform float sideBlur,clock;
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
      uniforms:{finishMix:{value:new T.Vector3(1-id,id,0)},bounce:{value:new T.Color(1,.26,.11)},sideBlur:{value:0},clock:{value:0},noiseMap:{value:noise}},
      vertexShader:pieceVertex,fragmentShader:pieceFragment,side:T.DoubleSide,
      transparent:false
    })
  }
  const hero=order.map((name)=>{
    const mesh=new T.Mesh(models[name].geometry,shader())
    scene.add(mesh)
    return mesh
  })
  const study=hero.map(model=>model.material.uniforms)
  const outgoing=new T.Mesh(models.king.geometry,shader())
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
    const hit=pick.intersectObjects(hero.filter(m=>m.visible),false)[0]
    return hit?hero.indexOf(hit.object):-1
  }
  function paintBoard(state){
    const {time,focus,opening,travel,spots,hover,move,actors}=state
    deck.visible=focus>.001
    if(!deck.visible)return
    const enter=1-focus, dim=1-opening
    deck.position.set(0,-enter*6.8,0)
    deck.rotation.y=enter*.77+travel*.09
    deck.scale.setScalar(.77+.23*focus)
    discs.visible=opening<.99 && !travel
    if(discs.visible)marks.forEach((m,i)=>{
      const q=spots[i]; m.visible=q!==undefined
      if(!m.visible)return
      const selected=q===hover
      const pulse=Math.sin(time*3.2+i*.3)
      m.position.set((q%8)-3.5,0,3.5-(q>>3))
      m.scale.setScalar((selected?1.38:.86+pulse*.1)*dim*focus)
      m.children[0].material.opacity=selected?1:.86
      m.children[1].material.opacity=selected?1:.7
    })
    movingShadow.visible=opening<.999
    movingShadow.position.set(move.x+.055,.026,move.z+.058)
    movingShadow.scale.setScalar(1.32+move.lift*.66)
    movingShadow.material.opacity=.84*dim*(1-move.lift*.66)*focus
    glow.forEach((g,i)=>{
      const sq=opening>.5?state.highlight[i]:(i===0?state.from:hover)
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
  function render(s){
    const {time,intro,position,angles,focus,opening,turn,velocity,px,py,move,spin,materials}=s
    const compact=s.compact
    const hSpan=compact?Math.max(9.13,4.33/aspect):Math.max(7.12,5.65/aspect)
    // Leave room for the front corner of the board and for the taller back rank.
    const boardFit=compact?Math.max(10.97/aspect,21.8):Math.max(12.52,10.82/(aspect*.55))
    const orbit=turn*opening
    const bSpan=boardFit*(1+.20*Math.sin(orbit))
    const scale=mix(hSpan,bSpan,focus)
    const altitude=mix(.088+py*.059,1.034-opening*.301,focus)+.12*Math.sin(focus*PI)
    const theta=focus*(-.13+.13*opening+orbit+px*.028)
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
      const x=d*lateral*(1+side*.14+focus*3.5)
      const float=Math.sin(time*1.24+i*2)*.064
      const y=float+side*.42+py*.087+Math.sin(PI*outer)*.54
      const scaleH=4.46/data.h*(1-side*(compact?.56:.526))
      const size=mix(scaleH,base,focus)*show
      mesh.scale.setScalar(size)
      mesh.position.set(x+mix(px*.13,move.x,focus),mix(y+(1-intro)*3.6,move.lift+size*data.h/2+.023,focus)+1.7*Math.sin(focus*PI),-side*1.8+focus*move.z)
      const face=order[i]==='knight'?.47:order[i]==='king'?-.3:.24
      mesh.rotation.order='ZXY'
      mesh.rotation.y=mix(face+angles[i]+px*.34+Math.sin(time*.62)*.175+(1-intro)*3.42+d*2.15,face,focus)+spin+focus*tau
      mesh.rotation.x=mix(-.069+py*.181+side*.31+(1-intro)*.35,0,focus)
      mesh.rotation.z=mix(-.196+.032*Math.sin(time+.9)+px*-.072+d*.45-velocity*.062+(1-intro)*.68,move.tilt,focus)
      const u=study[i]
      u.finishMix.value.fromArray(materials)
      u.bounce.value.copy(s.light)
      u.clock.value=px*.185+Math.sin(time*.75)*.095
      u.sideBlur.value=side
    })
    renderer.render(scene,camera)
  }
  return {resize,render,pickPiece,pickSquare}
}
