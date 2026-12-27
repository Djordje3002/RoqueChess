'use strict'

const $=(s,p=document)=>p.querySelector(s)
const $$=(s,p=document)=>[...p.querySelectorAll(s)]
const clip=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>clip(x)**2*(3-2*clip(x))
const ease=x=>1-(1-clip(x))**4
const wrap=x=>((x%6)+6)%6
const svg=(id,cls='icon')=>`<svg aria-hidden="true" class="${cls}"><use href="#${id}"/></svg>`
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const small=matchMedia('(max-width:900px) and (min-height:561px), (max-width:539px)')
const stage=$('.stage'),world=$('#world'),flat=$('#flat'),hero=$('.hero')
const groups=['collection','movement','openings']
const swatches=$$('.swatches button'),nav=$('nav'),links=$$('nav a')
const deck=$('.study'),theater=$('.openings'),selector=$('.selector')
const tour=$('#tour'),full=$('#fullscreen'),burger=$('#mobileNav')
const partsButton=$('#parts'),wordLayer=$('#word')
const ids=repertoire.map(d=>d.id)
function populate(parent,html){
  $(parent).innerHTML=repertoire.map(html).join('')
  return [...$(parent).children]
}
const hues=populate('.backdrops',d=>`<div class="hue" style="background:radial-gradient(ellipse 73% 78% at 53% 42%,${d.tint[0]},${d.tint[1]} 55%,${d.tint[2]} 104%)"></div>`)
const words=populate('#word',d=>`<div class="title">${[...d.name].map(c=>'<span>'+c.toUpperCase()+'</span>').join('')}</div>`)
const choices=populate('.pieces',d=>`<button aria-label="Select ${d.name}" title="${d.name}">${svg(d.id,'silhouette')}</button>`)
const scales=[],letters=words.map(el=>[...el.children])
let studio
try{studio=createStudio(world,ids)}catch(err){console.warn('Using the illustrated view',err)}
world.addEventListener('webglcontextlost',e=>{e.preventDefault();useFlat()})
world.addEventListener('webglcontextrestored',()=>location.reload())
function useFlat(){
  studio=null;world.style.display='none';flat.hidden=false
  $('.drag-label').style.display='none'
  partsButton.hidden=true
  $('.orbit-hint').style.display='none'
  $('.callouts').replaceChildren()
}
if(!studio)useFlat()
let seed=2397
const rand=()=>(seed=seed*16807%2147483647)/2147483647
$('.dust').innerHTML=Array.from({length:62},()=>{
  const n=rand()*2.5+.8
  return `<i style="width:${n}px;height:${n}px;left:${rand()*100}%;top:${rand()*108}%;opacity:${.17+rand()*.64};--duration:${6+rand()*11}s;--delay:-${rand()*16}s"></i>`
}).join('')
function reveal(el,ms=560){
  if(reduced.matches)return
  el.getAnimations().forEach(a=>a.cancel())
  el.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:ms,easing:'cubic-bezier(.19,1,.22,1)'})
}
const zeroes=()=>ids.map(()=>0)
const state={
  light:window.THREE?new THREE.Color():null,materials:[1,0,0],angles:zeroes(),
  position:0,velocity:0,spin:0,px:0,py:0,focus:0,opening:0,time:0,intro:0,
  compact:small.matches,from:0,spots:[],hover:-1,travel:0,move:{x:0,z:0,lift:0,tilt:0},
  actors:[],highlight:[],turn:0,split:0,sheen:0,annotate:false,quiet:false,trail:null,land:1
}
let active=-1,chapter=-1,destination=0,drag=null,auto=false,tourTime=0,angular=0,mouseX=0,mouseY=0
let height=0,width=0,scrollPos=-1,initAt=null,prevAt=0,renderAgain=true
let finish=0,finishStep=1,previousFinish=state.materials,spinStart=0,spinDir=1
let jumping=null,promoted=false,studyMotion=1
let inspection=false,seam=0,glint=1,entered=false
const tourDuration=5.85
function inspect(value){
  inspection=value
  partsButton.setAttribute('aria-pressed',String(value))
  $('span',partsButton).textContent=value?'Assemble':'View parts'
  renderAgain=true
}
function toggleParts(){
  if(!studio||chapter!==0)return
  if(auto)play(false)
  entered=true
  inspect(!inspection)
}
partsButton.onclick=toggleParts
function assemblyTick(dt,elapsed,quiet){
  if(auto&&!quiet){
    // Pause between the two beats so even the smallest part is legible.
    const target=tourTime>1.09&&tourTime<3.82
    if(target!==inspection)inspect(target)
  }
  const was=seam
  seam=quiet?Number(inspection):clip(seam+(inspection?1:-1)*dt/.99)
  if(was>0&&seam===0)glint=0
  glint=clip(glint+dt*1.36)
  const arrival=entered||quiet?0:1-smooth((elapsed-.34)/1.35)
  state.split=studio?Math.max(smooth(seam),arrival):0
  state.annotate=inspection||seam>0
  state.sheen=quiet?0:Math.max(glint<1?glint:0,elapsed<2.28&&!entered?clip((elapsed-1.42)/.86):0)
  state.quiet=quiet
  wordLayer.style.setProperty('--dim',1-.91*state.split)
}
const frames=lines.map(buildFrames)
let line=0,ply=0,reached=0,running=false,delay=0,flipped=false,turnTarget=0,speed=1
const xOf=q=>q%8-3.5,zOf=q=>3.5-(q>>3)
function resize(){
  const oldHeight=height
  width=stage.clientWidth;height=stage.clientHeight
  state.compact=small.matches
  if(oldHeight && oldHeight!==height && chapter>=0){
    window.scrollTo({top:[0,1.22,2.55][chapter]*height,behavior:'instant'})
  }
  const box=$('#word')
  words.forEach((word,i)=>{
    word.style.width='max-content'
    word.style.left='50%'
    const w=letters[i].reduce((sum,ch)=>sum+ch.offsetWidth,0)
    const capWidth=Math.min(box.clientWidth,height*1.51)
    const capHeight=Math.min(box.clientHeight,width*(state.compact ? .305 : .251))
    scales[i]=[capWidth/w,capHeight/139]
  })
  studio?.resize(width,height)
  scrollPos=-1;renderAgain=true
}
function play(on){
  auto=on && chapter===0
  tourTime=0
  $('span',tour).textContent=auto?'Pause tour':'Play tour'
  $('use',tour).setAttribute('href',auto?'#pause':'#play')
  tour.setAttribute('aria-pressed',String(auto))
  tour.style.setProperty('--time',0)
}
function select(next,fromTour=false){
  if(!fromTour)play(false)
  entered=true
  if(chapter===1 && next!==destination){
    const name=promoted?'queen':ids[active]
    state.departing={name,x:state.move.x,z:state.move.z,angle:name==='knight'?.47:name==='king'?-.3:.24}
    studyMotion=0;spinDir=Math.sign(next-destination)
  }
  destination=next
  if(reduced.matches||chapter===1){
    state.position=destination
    state.velocity=0
    changePiece(wrap(destination))
  }
  renderAgain=true
}
function selectId(i){select(destination+wrap(i-destination+3)-3)}
function changePiece(n){
  if(active===n)return
  const d=repertoire[n]
  active=n;angular=0
  $('h1').textContent=d.name
  $('#number').textContent='0'+(n+1)
  $('.index i').style.transform='scaleX('+((n+1)/6)+')'
  $('#description').textContent=d.info
  choices.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)))
  reveal($('#description'));reveal($('#number'))
  if(chapter===1)reveal($('#movement-title'))
  resetPiece()
}
function showDestinations(){
  const {from}=state
  const type=promoted?'queen':ids[active]
  const piece=promoted?repertoire[1]:repertoire[active]
  $('#movement-title').textContent='The '+piece.name
  $('.instructions').textContent=promoted?'Your pawn reached the eighth rank and became a queen. Try sliding along a rank, file or diagonal.':piece.detail
  $('#value').textContent=piece.value
  state.spots=movesFor(type,from)
  state.hover=-1
  $('#square').textContent=algebraic(from)+'  /  '+state.spots.length+(state.spots.length===1?' move':' moves')
  $('#demo').innerHTML=svg('play')+'Animate move'
  $('#demo').disabled=false
  $('.accessible').innerHTML=state.spots.map(q=>`<button data-q="${q}" aria-label="Move to ${algebraic(q)}">${algebraic(q)}</button>`).join('')
  renderAgain=true
}
function resetPiece(){
  jumping=null;promoted=false
  state.trail=null;state.land=1
  state.from=indexOfSquare(repertoire[active].file)
  state.move={x:xOf(state.from),z:zOf(state.from),lift:0,tilt:0}
  state.travel=0
  $('#move-report').textContent=''
  showDestinations()
}
function leap(to){
  if(jumping||!state.spots.includes(to))return
  const from=state.from
  const dx=xOf(to)-xOf(from),dz=zOf(to)-zOf(from)
  const type=promoted?'queen':ids[active]
  const yaw=Math.atan2(dz,-dx)-.47
  jumping={from,to,elapsed:0,type,dx,dz,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw))}
  state.trail={from,to}
  state.land=0
  $('#demo').disabled=true
  state.hover=-1
  renderAgain=true
}
function animateMove(dt){
  if(!jumping){
    state.land=reduced.matches?1:clip(state.land+dt*1.82)
    if(state.land===1)state.trail=null
    return
  }
  const {from,to,type,dx,dz,yaw}=jumping
  const horse=type==='knight'
  jumping.elapsed+=dt
  const seconds=horse?1.24:.68+.077*Math.hypot(dx,dz)
  const u=reduced.matches?1:clip(jumping.elapsed/seconds)
  const k=smooth(u), arc=4*k*(1-k)
  state.travel=arc
  const heightByType={king:.30,queen:.16,rook:.115,pawn:.43,knight:1.55,bishop:.29}
  state.move={
    x:mix(xOf(from),xOf(to),k),
    z:mix(zOf(from),zOf(to),k),
    lift:arc*heightByType[type],
    yaw:horse?yaw*smooth(u/.32)*(1-smooth((u-.69)/.31)):0,
    tilt:(horse ? .233 : .068)*Math.sin(k*2*Math.PI)*Math.sign(-dx||dz)
  }
  if(u>=1){
    state.from=to;jumping=null
    const promotion=ids[active]==='pawn' && to>=56 && !promoted
    if(promotion){
      state.departing={name:'pawn',x:xOf(to),z:zOf(to),angle:.24}
      promoted=true;studyMotion=0
      reveal($('#movement-title'))
    }
    state.travel=0
    if(reduced.matches){state.land=1;state.trail=null}
    $('#move-report').textContent=algebraic(from)+' → '+algebraic(to)+(promotion?' · Promoted to queen':'')
    showDestinations()
  }
}
// Piece identities stay fixed throughout each opening, even across a capture.
$('#line-title').innerHTML=lines.map((entry,i)=>`<option value="${i}">${entry.title}</option>`).join('')
function updateControls(){
  const end=frames[line].length-1
  $('#play-line').innerHTML=svg(running?'pause':ply===end?'reset':'play')+(running?'Pause':ply===end?'Replay':'Play line')
  $('#step-back').disabled=ply===0
  $('#step').disabled=ply===end
  $$('#score button').forEach((b,i)=>i===ply-1?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'))
}
function loadLine(n){
  line=n;running=false;ply=reached=delay=0
  $('#line-info').textContent=lines[n].text
  const names=lines[n].notation.split(' ')
  $('#score').innerHTML=names.map((name,i)=>
    (i%2===0?'<span>'+(i/2+1)+'.':'')+
    `<button data-ply="${i+1}" aria-label="Move ${i+1}, ${name}">${name}</button>`+
    (i%2?'</span>':'')).join('')
  updateControls()
  renderAgain=true
}
function setPly(n,stop=true){
  if(stop)running=false
  ply=clip(n,0,frames[line].length-1)
  if(reduced.matches)reached=ply
  delay=0;updateControls();renderAgain=true
}
function openingTick(dt){
  dt*=speed
  if(running && chapter===2 && Math.abs(reached-ply)<.001){
    delay+=dt
    if(delay>.6){
      if(ply===frames[line].length-1){running=false;updateControls()}
      else setPly(ply+1,false)
    }
  }
  const delta=ply-reached
  reached+=Math.sign(delta)*Math.min(Math.abs(delta),dt*(Math.abs(delta)>1.1?5:1.35))
  const base=Math.floor(reached),next=Math.ceil(reached),portion=smooth(reached-base)
  const first=frames[line][base],second=frames[line][next]
  const last=lines[line].moves.split(' ')[next-1]
  state.highlight=last?[indexOfSquare(last),indexOfSquare(last.slice(2))]:[]
  state.actors=first.map((p,i)=>{
    let a=p.q,b=second[i].q
    if(a<0)return null
    let size=1
    if(b<0){size=1-smooth((portion-.35)/.59);b=a}
    // Castle with the rook arcing behind the king. The path is reversible.
    const castle=p.name==='rook'&&Math.abs(b-a)===2
    const swing=a===b?0:Math.sin(Math.PI*portion)
    return {name:p.name,x:mix(xOf(a),xOf(b),portion),
      z:mix(zOf(a),zOf(b),portion)+(castle?swing*(i<16?1:-1)*.97:0),
      lift:swing*(p.name==='knight'?1.46:castle?.86:.35),tilt:swing*.079*Math.sign(b-a),size}
  })
}
// Navigation flies the same camera path as scrolling. Any direct input can
// interrupt a flight, including a touch or mouse wheel in the opposite direction.
let flight=null,scrollIdle=0,touching=false
function go(ch){
  closeNav()
  const start=scrollY,target=[0,1.22,2.55][ch]*height
  if(reduced.matches){
    flight=null
    window.scrollTo({top:target,behavior:'instant'})
    return
  }
  flight={start,target,t:0,duration:.48+.85*Math.abs(target-start)/height}
}
function fly(dt){
  flight.t=clip(flight.t+dt/flight.duration)
  const {t,start,target}=flight
  window.scrollTo({top:mix(start,target,smooth(t)),behavior:'instant'})
  if(t===1)flight=null
}
function interrupt(){flight=null;scrollIdle=0}
for(const event of ['wheel','pointerdown','touchstart','resize','keydown'])
  window.addEventListener(event,interrupt,{passive:true})
for(const event of ['touchstart','touchend','touchcancel'])
  window.addEventListener(event,e=>{touching=e.touches.length>0},{passive:true})
function settle(dt,scrolling){
  if(scrolling||drag||touching||flight||reduced.matches){scrollIdle=0;return}
  const between=(state.focus>0&&state.focus<1)||(state.opening>0&&state.opening<1)
  if(between && (scrollIdle+=dt)>.28){
    go(chapter)
    scrollIdle=0
  }
}
function setChapter(id){
  if(id===chapter)return
  chapter=id
  links.forEach((link,i)=>i===chapter?link.setAttribute('aria-current','page'):link.removeAttribute('aria-current'))
  if(id!==0){
    entered=true
    inspect(false)
    if(auto)play(false)
    destination=Math.round(state.position);state.position=destination;state.velocity=0
    changePiece(wrap(destination))
  }
  drag=null
  if(id!==2&&running){running=false;updateControls()}
  tour.style.display=id!==0?'none':''
  world.style.cursor=id===1?'default':'grab'
  state.hover=-1
}
function scrollStage(){
  const p=scrollY/height
  const f=smooth((p-.035)/.985),o=smooth((p-1.45)/.94)
  setChapter(f<.55?0:o<.48?1:2)
  state.focus=reduced.matches?+(f>=.55):f
  state.opening=reduced.matches?+(o>=.48):o
  const fog=state.focus, next=state.opening
  stage.style.setProperty('--p',fog)
  stage.style.setProperty('--o',next)
  function show(el,opacity,offset){
    const amount=clip(opacity)
    el.inert=amount<.05
    el.style.opacity=amount
    if(offset!==undefined)el.style.transform=`translateY(calc(-50% + ${offset}px))`
  }
  hero.inert=fog>.32
  show(selector,1-next*3.5)
  show(deck,(fog-.56)*2.26-next*3.6,(1-fog)*134-next*89)
  show(theater,(next-.49)*2.1,(1-next)*113)
  show($('.opening-foot'),(next-.63)*2.85)
  show($('.study-hint'),(fog-.72)*3.58-next*5)
  if(fog<.52)state.hover=-1
  scrollPos=scrollY
}
function drawLetters(){
  const intro=state.intro,p=state.position
  stage.style.setProperty('--intro',intro)
  words.forEach((word,i)=>{
    const d=wrap(i-p+3)-3,a=Math.abs(d)
    hues[i].style.opacity=a>=1?0:(d<=0?1:1-d)
    hues[i].style.zIndex=d<=0?0:1
    const visible=a<.79 && state.focus<.57
    word.style.visibility=visible?'visible':'hidden'
    if(!visible)return
    const [sx,sy]=scales[i]
    word.style.transform=`translateX(-50%) translate(${d*width*.175-state.px*8}px,${-state.py*6}px) scale(${sx},${sy})`
    word.style.opacity=clip(1.33-a*2.38)
    letters[i].forEach((c,k)=>{
      const part=clip(intro*(1.5-.09*k))
      c.style.transform=`translateY(${(1-part)*62+d*a*(k%2?31:-40)}%) rotate(${d*7}deg)`
      c.style.opacity=part
    })
  })
  $('.floor i').style.transform=`scaleX(${1+Math.abs(state.velocity)*.08}) translateX(${state.px*3}%)`
}
function drawFlat(){
  const gray=['#211a18','#fff2dc','#cf9541'][finish]
  if(state.focus<.6){
    const n=ids[active]
    flat.innerHTML=`<button class="flat-model" aria-label="Explore ${n}" style="left:50%;top:${state.compact?39.1:45}%;color:${gray};transform:rotate(-12deg);height:min(66svh,95vw);width:min(53svh,76vw)"><svg style="width:100%;height:100%"><use href="#${n}"/></svg></button>`
    return
  }
  const compact=state.compact
  const places=Array.from({length:64},(_,i)=>{
    const q=flipped&&chapter===2?63-(i^56):i^56
    const piece=chapter===2?frames[line][Math.round(reached)].findIndex(p=>p.q===q):-1
    const model=chapter===2?frames[line][Math.round(reached)][piece]?.name:q===state.from?(promoted?'queen':ids[active]):null
    const allowed=chapter===1&&state.spots.includes(q)
    const color=chapter===1?gray:(piece<16?'#fff2dc':'#211a18')
    return `<button class="${allowed?'target':''}" data-q="${q}" aria-label="${algebraic(q)}" style="color:${color};background:${(i%8+(i>>3))%2?'#674936':'#c6a781'}">${model?svg(model,'silhouette'):''}</button>`
  })
  flat.innerHTML=`<div class="flat-board" style="left:${compact?50:33}%;top:${compact?33:49}%;width:${compact?'min(84vw,41svh)':'min(50vw,73svh)'}">${places.join('')}</div>`
}
function frame(now){
  const dt=clip((now-prevAt)/1000,0,.05)
  prevAt=now
  if(initAt===null)initAt=now
  const quiet=reduced.matches
  if(flight)fly(dt)
  const scrolling=scrollPos!==scrollY
  if(scrolling)scrollStage()
  settle(dt,scrolling)
  const oldPosition=state.position
  if(auto){
    tourTime+=dt
    if(tourTime>=tourDuration){tourTime=0;select(destination+1,true)}
    tour.style.setProperty('--time',tourTime/tourDuration)
  }
  if(!drag&&chapter===0){
    const gap=state.position-destination
    if(Math.abs(gap)<.0001&&Math.abs(state.velocity)<.002){state.position=destination;state.velocity=0}
    else{
      const k=6.88,ex=Math.exp(-k*dt),v=state.velocity+k*gap
      state.position=destination+(gap+v*dt)*ex
      state.velocity=(state.velocity-k*v*dt)*ex
    }
    state.angles[active]+=angular*dt
    angular*=Math.exp(-3.6*dt)
  }
  changePiece(wrap(Math.round(state.position)))
  const moving=scrolling||oldPosition!==state.position||jumping||running||
    (state.opening>0&&reached!==ply)||studyMotion<1||finishStep<1||Math.abs(state.turn-turnTarget)>.001
  if((!quiet && (chapter<2 || Math.abs(state.px-mouseX)>.001 || Math.abs(state.py-mouseY)>.001)) || renderAgain || moving || auto){
    if(!quiet)state.time+=dt
    const elapsed=(now-initAt)/1000
    state.intro=quiet?1:ease(elapsed/1.86)
    assemblyTick(dt,elapsed,quiet)
    state.px+=((quiet?0:mouseX)-state.px)*(1-Math.exp(-5.2*dt))
    state.py+=((quiet?0:mouseY)-state.py)*(1-Math.exp(-5.2*dt))
    if(finishStep<1){
      finishStep=quiet?1:clip(finishStep+dt*1.13)
      const blend=smooth((finishStep-.19)/.59)
      state.materials=previousFinish.map((v,i)=>mix(v,Number(i===finish),blend))
    }
    state.spin=mix(spinStart,Math.PI*2,smooth(finishStep))
    animateMove(dt)
    studyMotion=quiet?1:clip(studyMotion+dt*1.09)
    if(studyMotion===1)state.departing=null
    state.swap=studyMotion
    state.spin+=spinDir*smooth(studyMotion)*Math.PI*2
    state.promoted=promoted
    state.turn=quiet?turnTarget:mix(state.turn,turnTarget,1-Math.exp(-(drag?.mode==='orbit'?16:6)*dt))
    if(state.opening===0)state.turn=turnTarget=Math.atan2(Math.sin(turnTarget),Math.cos(turnTarget))
    if(state.light)state.light.lerp(lightColors[active],quiet?1:1-Math.exp(-9*dt))
    if(state.opening>0)openingTick(dt)
    if(state.focus<.99 || scrolling || renderAgain)drawLetters()
    if(studio){
      // The pawn promotes to the queen model only in the board study.
      const isQueen=promoted && state.focus>.96
      const lifted=state.focus>.98 && studyMotion<1
      if(isQueen||lifted){
        const move={...state.move,lift:state.move.lift+.79*Math.sin(Math.PI*studyMotion)}
        studio.render({...state,move,position:isQueen?1:state.position})
      }else studio.render(state)
    }
    else if(renderAgain||scrolling||moving)drawFlat()
    renderAgain=false
  }
  requestAnimationFrame(frame)
}

// Direct manipulation. On touch, swiping empty space and the outer
// pieces changes the selection, while grabbing the center turns it.
function point(evt){
  const bounds=world.getBoundingClientRect()
  return {x:evt.clientX,y:evt.clientY,px:clip((evt.clientX-bounds.left)/width*2-1,-1,1),py:clip((evt.clientY-bounds.top)/height*2-1,-1,1)}
}
world.addEventListener('pointerdown',evt=>{
  if(!evt.isPrimary||evt.button!==0||!studio)return
  closeNav()
  const {x,y}=point(evt)
  const piece=chapter===0?studio.pickPiece(x,y):-1
  if(auto)play(false)
  entered=true
  drag={x,y,id:evt.pointerId,origin:state.position,angle:state.angles[active],piece,turn:state.turn,
    mode:chapter===2?'orbit':chapter===1?'board':piece===active?'spin':'slide',moving:false,last:x,when:evt.timeStamp}
  state.velocity=0
  angular=0
  world.setPointerCapture(evt.pointerId)
})
stage.addEventListener('pointermove',evt=>{
  const {x,y,px,py}=point(evt)
  if(evt.pointerType==='mouse'){mouseX=px;mouseY=py}
  if(!studio)return
  if(!drag&&chapter===1 && evt.target===world && !jumping){
    const q=studio.pickSquare(x,y)
    state.hover=state.spots.includes(q)?q:-1
    renderAgain=true
    world.style.cursor=state.hover>=0?'pointer':'default'
    return
  }
  if(!drag||drag.id!==evt.pointerId)return
  if(!drag.moving&&Math.hypot(x-drag.x,y-drag.y)<5)return
  drag.moving=true
  if(drag.mode==='orbit'){
    turnTarget=drag.turn-(x-drag.x)/Math.min(width,height)*Math.PI*1.55
    flipped=Math.cos(turnTarget)<0
  }
  if(drag.mode==='spin'){
    const factor=6.2/Math.min(width*.48,height*.5)
    angular=clip((x-drag.last)*factor/Math.max(.016,(evt.timeStamp-drag.when)/1000),-10,10)
    state.angles[active]=drag.angle+(x-drag.x)*factor
    drag.last=x;drag.when=evt.timeStamp
  }
  if(drag.mode==='slide'){
    state.position=drag.origin-(x-drag.x)/(width*(state.compact ? .72 : .41))
  }
  renderAgain=true
})
function release(evt,cancelled=false){
  if(!drag||drag.id!==evt.pointerId)return
  const action=drag
  drag=null
  if(action.mode==='orbit')return
  if(cancelled){angular=0;select(Math.round(state.position));return}
  if(action.mode==='board'){
    if(!action.moving)leap(studio.pickSquare(evt.clientX,evt.clientY))
  }else if(!action.moving){
    if(action.piece===active)angular=7.4
    else if(action.piece>=0)selectId(action.piece)
    else select(destination+(action.x>width*.5?1:-1))
  }else if(action.mode==='slide'){
    select(Math.round(state.position+Math.sign(state.position-action.origin)*.33))
  }else if(evt.timeStamp-action.when>95||reduced.matches)angular=0
}
world.addEventListener('pointerup',e=>release(e))
world.addEventListener('pointercancel',e=>release(e,true))
world.addEventListener('lostpointercapture',e=>release(e,true))
stage.addEventListener('pointerleave',()=>{mouseX=mouseY=0;state.hover=-1;renderAgain=true})
let wheelTime=-Infinity
world.addEventListener('wheel',e=>{
  if(chapter!==0||e.ctrlKey||!e.deltaX||Math.abs(e.deltaX)<Math.abs(e.deltaY)*1.5)return
  e.preventDefault()
  if(e.timeStamp-wheelTime>230)select(destination+Math.sign(e.deltaX))
  wheelTime=e.timeStamp
},{passive:false})

$('.selector .next').onclick=()=>select(destination+1)
$('.selector .back').onclick=()=>select(destination-1)
choices.forEach((b,i)=>b.onclick=()=>selectId(i))
swatches.forEach((b,i)=>b.onclick=()=>{
  if(i===finish)return
  play(false)
  previousFinish=state.materials
  spinStart=state.spin%(2*Math.PI)
  finish=i
  finishStep=0
  swatches.forEach((s,j)=>s.setAttribute('aria-pressed',String(i===j)))
  $('.finish-label strong').textContent=b.title
  renderAgain=true
})
tour.onclick=()=>{
  play(!auto)
  if(auto){inspect(false);select(destination+1,true)}
}
if(!document.fullscreenEnabled && !document.webkitFullscreenEnabled)full.hidden=true
else{
  function fullUI(){
    const on=!!(document.fullscreenElement||document.webkitFullscreenElement)
    full.innerHTML=svg(on?'shrink':'expand')
    full.setAttribute('aria-label',on?'Exit full screen':'Enter full screen')
    resize()
  }
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)
        await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
      else {
        const el=document.documentElement
        await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
      }
    }catch(error){full.hidden=true}
  }
  document.addEventListener('fullscreenchange',fullUI)
  document.addEventListener('webkitfullscreenchange',fullUI)
}
function closeNav(){
  nav.classList.remove('open')
  burger.setAttribute('aria-expanded','false')
  burger.setAttribute('aria-label','Open navigation')
}
burger.onclick=()=>{
  if(nav.classList.contains('open'))closeNav()
  else{
    nav.classList.add('open')
    burger.setAttribute('aria-expanded','true')
    burger.setAttribute('aria-label','Close navigation')
  }
}
$$('a[href^="#"]').forEach(a=>a.onclick=e=>{
  e.preventDefault()
  go(groups.indexOf(a.hash.slice(1)))
})
$('#demo').onclick=()=>{
  const q=indexOfSquare(repertoire[active].demo)
  leap(state.spots.includes(q)?q:state.spots[Math.floor(Math.random()*state.spots.length)])
}
$('#undo').onclick=()=>{resetPiece();studyMotion=0}
document.addEventListener('click',e=>{
  const q=e.target.closest('[data-q]')
  if(q&&chapter===1)leap(Number(q.dataset.q))
  if(e.target.closest('.flat-model'))go(1)
})
$('#line-title').onchange=e=>loadLine(Number(e.target.value))
$('#score').onclick=e=>{if(e.target.dataset.ply)setPly(Number(e.target.dataset.ply))}
$('#step-back').onclick=()=>setPly(ply-1)
$('#step').onclick=()=>setPly(ply+1)
$('#play-line').onclick=()=>{
  if(ply===frames[line].length-1 && !running){reached=ply=0}
  running=!running
  delay=.6
  renderAgain=true
  updateControls()
}
$('#flip').onclick=()=>{
  flipped=!flipped
  const target=flipped?Math.PI:0
  turnTarget=target+Math.round((state.turn-target)/(2*Math.PI))*2*Math.PI
  renderAgain=true
}
$('#speed').onclick=()=>{
  speed=speed===1?1.5:speed===1.5?.5:1
  $('#speed').textContent=speed+'×'
  $('#speed').setAttribute('aria-label','Playback speed '+speed+'×. Click to change')
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeNav()
  if(e.metaKey||e.altKey||e.ctrlKey||e.target.matches('select,input,textarea'))return
  if(e.key.toLowerCase()==='e'&&!e.repeat)toggleParts()
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    const n=e.key==='ArrowRight'?1:-1
    if(chapter===2)setPly(ply+n)
    else select(destination+n)
  }
})
window.addEventListener('resize',resize)
reduced.addEventListener('change',()=>{angular=0;renderAgain=true;resize()})
document.fonts.ready.then(resize)
const lightColors=state.light?repertoire.map(item=>new THREE.Color(item.tint[1])):[]
changePiece(0)
loadLine(0)
resize()
scrollStage()
requestAnimationFrame(frame)
